/* ==========================================================================
   Deepmarg — reactive command-centre dashboard
   A tiny store (state → subscribers) drives every widget. Live data is
   simulated here; swap `simulateTick()` for a WebSocket / MQTT feed later.
   ========================================================================== */
(function () {
  "use strict";
  const C = window.DM_CONFIG, B = C.business, T = B.targets, A = window.DMAstro;
  const $ = DM.$, $$ = DM.$$;

  /* ---------------- Auth guard ---------------- */
  const session = DM.session.get();
  if (!session) { location.replace("index.html?expired=1"); return; }

  /* ---------------- Utilities ---------------- */
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const rand = mulberry32(20261219), rr = (a, b) => a + (b - a) * rand();
  const overlap = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c));
  const cityById = Object.fromEntries(C.cities.map((c) => [c.id, c]));
  const cityName = (c) => (DM.lang === "hi" ? c.hi : c.name);

  function createStore(state) {
    const subs = new Set();
    return {
      get: () => state,
      set(patch) { state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) }; subs.forEach((f) => f(state)); },
      subscribe(f) { subs.add(f); return () => subs.delete(f); }
    };
  }

  /* ---------------- Simulated per-city telemetry ---------------- */
  const HIST = 24;
  const live = {};
  C.cities.forEach((c) => {
    const m = {
      uptime: rr(96.6, 99.6), burn: rr(97.6, 99.8), faults: Math.round(c.lamps * rr(0.0025, 0.008)),
      mttr: rr(9, 31), network: rr(95.2, 99.6), dayBurn: Math.round(rr(0, c.lamps * 0.0007)), hist: {}
    };
    ["uptime", "burn", "faults", "mttr", "network", "dayBurn"].forEach((k) => {
      const arr = []; let v = m[k];
      for (let i = 0; i < HIST; i++) { arr.unshift(v); v = drift(k, v, c, 2.2); }
      m.hist[k] = arr;
    });
    const fullNight = c.lamps * (B.legacyWattsPerLamp - B.ledWattsPerLamp * 0.86) / 1000 * 12.2;
    m.savedDaily = Array.from({ length: 14 }, () => fullNight * rr(0.93, 1.04));
    live[c.id] = m;
  });

  function drift(k, v, c, mult = 1) {
    switch (k) {
      case "uptime": return DM.clamp(v + rr(-0.12, 0.12) * mult, 94.5, 99.95);
      case "burn": return DM.clamp(v + rr(-0.1, 0.1) * mult, 95.5, 99.98);
      case "network": return DM.clamp(v + rr(-0.15, 0.15) * mult, 92, 99.9);
      case "mttr": return DM.clamp(v + rr(-0.6, 0.6) * mult, 5, 44);
      case "faults": return Math.max(0, Math.round(v + rr(-c.lamps * 0.00015, c.lamps * 0.00015) * mult));
      case "dayBurn": return Math.max(0, Math.round(v + rr(-2, 2) * mult));
    }
    return v;
  }

  /* ---------------- Energy model (astro-driven) ---------------- */
  function profile(c, now) {
    const s = A.lightSchedule(now, c.lat, c.lng, C.astro);
    const offH = DM.istHour(s.lightsOffToday), onH = DM.istHour(s.lightsOn), avail = live[c.id].uptime / 100;
    const base = [], act = [];
    for (let h = 0; h < 24; h++) {
      const dark = overlap(h, h + 1, 0, offH) + overlap(h, h + 1, onH, 24);
      const dim = h >= 23 || h < 5 ? 1 - B.midnightDimPercent / 100 : 1;
      base.push(c.lamps * B.legacyWattsPerLamp / 1000 * dark * avail);
      act.push(c.lamps * B.ledWattsPerLamp / 1000 * dark * dim * avail);
    }
    return { base, act, offH, onH, sched: s };
  }
  function savedSoFar(p, nowH) {
    let s = 0;
    for (let h = 0; h < 24; h++) s += (p.base[h] - p.act[h]) * DM.clamp(nowH - h, 0, 1);
    return s;
  }

  /* ---------------- Aggregation for the current selection ---------------- */
  function selectionCities(sel) { return sel === "all" ? C.cities : [cityById[sel]]; }
  function astroCity(sel) { return sel === "all" ? cityById[C.astro.defaultCityId] : cityById[sel]; }

  function aggregate(sel, now) {
    const cs = selectionCities(sel), nowH = DM.istHour(now);
    const lamps = cs.reduce((a, c) => a + c.lamps, 0), panels = cs.reduce((a, c) => a + c.panels, 0);
    const wAvg = (k, w = "lamps") => cs.reduce((a, c) => a + live[c.id][k] * c[w], 0) / cs.reduce((a, c) => a + c[w], 0);
    const sum = (k) => cs.reduce((a, c) => a + live[c.id][k], 0);
    const histW = (k, w = "lamps") => Array.from({ length: HIST }, (_, i) => cs.reduce((a, c) => a + live[c.id].hist[k][i] * c[w], 0) / cs.reduce((a, c) => a + c[w], 0));
    const histS = (k) => Array.from({ length: HIST }, (_, i) => cs.reduce((a, c) => a + live[c.id].hist[k][i], 0));

    const base = new Array(24).fill(0), act = new Array(24).fill(0);
    let saved = 0;
    cs.forEach((c) => {
      const p = profile(c, now);
      for (let h = 0; h < 24; h++) { base[h] += p.base[h]; act[h] += p.act[h]; }
      saved += savedSoFar(p, nowH);
      live[c.id].savedToday = savedSoFar(p, nowH);
    });
    const savedDayProj = base.reduce((a, v, i) => a + v - act[i], 0);
    const daily = Array.from({ length: 14 }, (_, i) => cs.reduce((a, c) => a + live[c.id].savedDaily[i], 0));
    const avg14 = daily.reduce((a, v) => a + v, 0) / daily.length;
    const faults = sum("faults"), mttr = wAvg("mttr");

    return {
      sel, lamps, panels, nowH,
      uptime: wAvg("uptime"), burn: wAvg("burn"), network: wAvg("network", "panels"),
      faults, mttr, dayBurn: sum("dayBurn"),
      saved, savedDayProj, avg14, co2: saved * B.gridCO2KgPerKWh / 1000,
      base, act,
      hist: {
        uptime: histW("uptime"), burn: histW("burn"), network: histW("network", "panels"), mttr: histW("mttr"),
        faults: histS("faults"), dayBurn: histS("dayBurn"), saved: daily, co2: daily.map((d) => d * B.gridCO2KgPerKWh / 1000)
      },
      split: { critical: Math.round(faults * 0.08), major: Math.round(faults * 0.27), minor: faults - Math.round(faults * 0.08) - Math.round(faults * 0.27) },
      slaBreach: Math.round(faults * (mttr > T.mttrHours ? 0.12 : 0.04))
    };
  }

  /* ---------------- KRA definitions ---------------- */
  const pctFmt = (d) => (v) => DM.num(v, d);
  const energyUnit = (kwh) => (kwh >= 1e5 ? ["MWh", kwh / 1000, 1] : ["kWh", kwh, 0]);
  const KRAS = [
    { id: "uptime", t: "uptime", icon: "shield", k: "#22d3b6", higher: true,
      value: (a) => [a.uptime, "%", 2], status: (a) => (a.uptime >= T.uptime ? "good" : a.uptime >= T.uptime - 1.5 ? "warn" : "bad"),
      bar: (a) => ({ pct: (a.uptime - 90) / 10, mark: (T.uptime - 90) / 10, l: DM.t("target") + " ≥ " + T.uptime + "%", r: "90–100%" }),
      more: (a) => [["Working lamps", DM.int(a.lamps * a.uptime / 100)], ["Not working", DM.int(a.lamps * (1 - a.uptime / 100))], ["SLA penalty exposure", a.uptime >= T.uptime ? "None" : DM.rupees(a.lamps * (T.uptime - a.uptime) / 100 * 45)]] },
    { id: "saved", t: "energySaved", icon: "bolt", k: "#ffb020", higher: true,
      value: (a) => { const [u, v, d] = energyUnit(a.saved); return [v, u, d]; },
      delta: (a) => ((a.savedDayProj - a.avg14) / a.avg14) * 100, deltaLbl: "vs 14-day avg",
      status: (a) => (a.savedDayProj >= a.avg14 * 0.97 ? "good" : "warn"),
      bar: (a) => ({ pct: a.saved / a.savedDayProj, mark: null, l: "Progress to projected day", r: (([u, v, d]) => DM.num(v, d) + " " + u)(energyUnit(a.savedDayProj)) }),
      more: (a) => [["Money saved today", DM.rupees(a.saved * B.tariffPerKWh)], ["Projected full day", DM.rupees(a.savedDayProj * B.tariffPerKWh)], ["Saving vs conventional", DM.num((1 - a.act.reduce((x, y) => x + y, 0) / a.base.reduce((x, y) => x + y, 0)) * 100, 1) + "%"]] },
    { id: "burn", t: "burn", icon: "sunset", k: "#4c8dff", higher: true,
      value: (a) => [a.burn, "%", 2], status: (a) => (a.burn >= T.burnCompliance ? "good" : a.burn >= T.burnCompliance - 1.5 ? "warn" : "bad"),
      bar: (a) => ({ pct: (a.burn - 90) / 10, mark: (T.burnCompliance - 90) / 10, l: DM.t("target") + " ≥ " + T.burnCompliance + "%", r: "90–100%" }),
      more: (a) => [["Switched late (> 15 min)", DM.int(a.lamps * (1 - a.burn / 100) * 0.6)], ["Switched early", DM.int(a.lamps * (1 - a.burn / 100) * 0.4)], ["Schedule source", "Astro timer · ±10 min"]] },
    { id: "faults", t: "openFaults", icon: "alert", k: "#ff6b6b", higher: false,
      value: (a) => [a.faults, "", 0], status: (a) => (a.faults <= a.lamps * 0.004 ? "good" : a.faults <= a.lamps * 0.007 ? "warn" : "bad"),
      bar: (a) => ({ pct: a.faults / (a.lamps * 0.01), mark: 0.4, l: "Threshold 0.4% of lamps", r: DM.int(a.lamps * 0.004) }),
      more: (a) => [["<i class='sw' style='background:var(--bad)'></i>Critical", DM.int(a.split.critical)], ["<i class='sw' style='background:var(--serious)'></i>Major", DM.int(a.split.major)], ["<i class='sw' style='background:var(--warn)'></i>Minor", DM.int(a.split.minor)], ["SLA breached", DM.int(a.slaBreach)]] },
    { id: "mttr", t: "mttr", icon: "timer", k: "#9887ef", higher: false,
      value: (a) => [a.mttr, "h", 1], status: (a) => (a.mttr <= T.mttrHours ? "good" : a.mttr <= T.mttrHours * 1.25 ? "warn" : "bad"),
      bar: (a) => ({ pct: a.mttr / 48, mark: T.mttrHours / 48, l: DM.t("target") + " ≤ " + T.mttrHours + "h", r: "0–48h" }),
      more: (a) => [["Fastest city", fastest("mttr", a.sel, true)], ["Slowest city", fastest("mttr", a.sel, false)], ["Crews on field", DM.int(Math.max(2, a.faults / 38))]] },
    { id: "co2", t: "co2", icon: "leaf", k: "#3ddc84", higher: true,
      value: (a) => [a.co2, "t", 1], delta: (a) => ((a.savedDayProj - a.avg14) / a.avg14) * 100, deltaLbl: "vs 14-day avg",
      status: () => "good",
      bar: (a) => ({ pct: a.saved / a.savedDayProj, mark: null, l: "Projected today", r: DM.num(a.savedDayProj * B.gridCO2KgPerKWh / 1000, 1) + " t" }),
      more: (a) => [["Equivalent trees (annual)", DM.int(a.co2 * 1000 / 21)], ["Month to date (est.)", DM.num(a.avg14 * 19 * B.gridCO2KgPerKWh / 1000, 0) + " t"], ["Grid factor", B.gridCO2KgPerKWh + " kg/kWh"]] },
    { id: "network", t: "network", icon: "wifi", k: "#38bdf8", higher: true,
      value: (a) => [a.network, "%", 2], status: (a) => (a.network >= T.network ? "good" : a.network >= T.network - 2 ? "warn" : "bad"),
      bar: (a) => ({ pct: (a.network - 90) / 10, mark: (T.network - 90) / 10, l: DM.t("target") + " ≥ " + T.network + "%", r: "90–100%" }),
      more: (a) => [["Panels online", DM.int(a.panels * a.network / 100) + " / " + DM.int(a.panels)], ["Offline panels", DM.int(a.panels * (1 - a.network / 100))], ["Avg. latency", DM.int(180 + (100 - a.network) * 60) + " ms"]] },
    { id: "dayBurn", t: "dayBurn", icon: "sun", k: "#ff8a4c", higher: false,
      value: (a) => [a.dayBurn, "", 0], status: (a) => (a.dayBurn <= a.lamps * 0.0002 ? "good" : a.dayBurn <= a.lamps * 0.0005 ? "warn" : "bad"),
      bar: (a) => ({ pct: a.dayBurn / (a.lamps * 0.001), mark: 0.2, l: DM.t("target") + " 0", r: "Alert > " + DM.int(a.lamps * 0.0002) }),
      more: (a) => [["Energy wasted / day", DM.int(a.dayBurn * B.ledWattsPerLamp / 1000 * 11) + " kWh"], ["Cost / month", DM.rupees(a.dayBurn * B.ledWattsPerLamp / 1000 * 11 * 30 * B.tariffPerKWh)], ["Worst city", fastest("dayBurn", a.sel, false)]] }
  ];
  function fastest(k, sel, min) {
    const cs = selectionCities(sel);
    if (cs.length === 1) return cityName(cs[0]);
    const c = cs.slice().sort((x, y) => (min ? 1 : -1) * (live[x.id][k] - live[y.id][k]))[0];
    return cityName(c) + " · " + (k === "mttr" ? DM.num(live[c.id][k], 1) + "h" : DM.int(live[c.id][k]));
  }
  const statusInfo = { good: ["good", "check", "On target"], warn: ["warn", "alert", "Watch"], bad: ["bad", "alert", "Breach"] };

  /* ---------------- Store ---------------- */
  const store = createStore({
    city: localStorage.getItem("dm_city") || "all",
    now: new Date(), tick: 0, alerts: [], sort: { k: "lamps", dir: -1 }
  });

  /* ======================================================================
     Rendering
     ====================================================================== */
  function renderStatic() {
    $("#companyName").textContent = C.company.name;
    $("#companySub").textContent = C.company.subtitle;
    $("#companyBadge").textContent = C.company.short;
    $("#company").title = C.company.name;
    $("#userBtn").textContent = session.name.split(" ").map((s) => s[0]).join("").slice(0, 2);
    $("#uName").textContent = session.name;
    $("#uRole").textContent = session.role;
    $("#greetName").textContent = session.name.split(" ")[0];
    $("#fVer").textContent = C.platform.version;
    $("#sbFoot").textContent = C.platform.version;
    $("#energyLegend").innerHTML =
      `<span><i style="background:var(--series-1)"></i>LED actual</span><span><i class="dash"></i>Conventional baseline</span><span><i style="background:color-mix(in srgb,var(--info) 18%,transparent)"></i>${DM.t("nightHrs")}</span>`;
    $("#panelLegend").innerHTML =
      `<span><i style="background:var(--good)"></i>Online</span><span><i style="background:var(--warn)"></i>Degraded</span><span><i style="background:var(--bad)"></i>Tripped</span><span><i style="background:var(--text-3)"></i>No comm</span>`;
    renderCitySelect();
    buildKras();
  }

  function renderCitySelect() {
    const sel = $("#citySel"), cur = store.get().city;
    sel.innerHTML = `<option value="all">${DM.t("allCities")} (${C.cities.length})</option>` +
      C.cities.map((c) => `<option value="${c.id}">${DM.esc(cityName(c))}</option>`).join("");
    sel.value = cur;
  }

  /* ---- KRA cards ---- */
  function buildKras() {
    $("#kraGrid").innerHTML = KRAS.map((k, i) => `
      <article class="kra" tabindex="0" data-id="${k.id}" style="--k:${k.k};animation-delay:${i * 60}ms" aria-describedby="more-${k.id}">
        <div class="kra-head">
          <span class="kra-ic">${DM.icon(k.icon)}</span>
          <h3 class="kra-title" data-i18n="${k.t}">${DM.t(k.t)}</h3>
          <span class="chip st"></span>
        </div>
        <div class="kra-value"><span class="v tnum">–</span><span class="u"></span><span class="delta"></span></div>
        <svg class="spark" viewBox="0 0 200 42" preserveAspectRatio="none" aria-hidden="true"><path class="area"/><path class="line" vector-effect="non-scaling-stroke"/></svg>
        <div class="target"><div class="row"><span class="tl"></span><span class="tr tnum"></span></div><div class="bar"><span class="fill"></span><span class="mark"></span></div></div>
        <div class="kra-more" id="more-${k.id}"></div>
      </article>`).join("");
    $$(".kra").forEach((el) => {
      el.addEventListener("click", () => { if (!matchMedia("(hover: hover)").matches) el.classList.toggle("open"); });
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.classList.toggle("open"); } });
    });
  }

  function sparkPaths(arr) {
    const min = Math.min(...arr), max = Math.max(...arr), span = max - min || 1;
    const pts = arr.map((v, i) => [(i / (arr.length - 1)) * 200, 38 - ((v - min) / span) * 32]);
    const line = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
    return { line, area: line + "L200 42L0 42Z" };
  }

  function renderKras(a) {
    KRAS.forEach((k) => {
      const el = $(`.kra[data-id="${k.id}"]`); if (!el) return;
      const [v, unit, d] = k.value(a);
      DM.countTo(el.querySelector(".v"), v, (x) => DM.num(x, d));
      el.querySelector(".u").textContent = unit;

      // delta vs first point of history (or custom)
      const h = a.hist[k.id];
      let dv = k.delta ? k.delta(a) : (h[0] ? ((v - h[0]) / Math.abs(h[0] || 1)) * 100 : 0);
      if (!isFinite(dv)) dv = 0;
      const up = dv >= 0, good = k.higher ? up : !up;
      const dEl = el.querySelector(".delta");
      dEl.className = "delta " + (Math.abs(dv) < 0.05 ? "" : good ? "good" : "bad");
      dEl.innerHTML = DM.icon(up ? "up" : "down") + DM.num(Math.abs(dv), 1) + "%";
      dEl.title = k.deltaLbl || "vs 24 readings ago";

      const sp = sparkPaths(h);
      el.querySelector(".spark .line").setAttribute("d", sp.line);
      el.querySelector(".spark .area").setAttribute("d", sp.area);

      const st = statusInfo[k.status(a)];
      const chip = el.querySelector(".st");
      chip.className = "chip st " + st[0];
      chip.innerHTML = DM.icon(st[1], "icon icon-sm") + st[2];

      const b = k.bar(a);
      el.querySelector(".fill").style.width = DM.clamp(b.pct, 0, 1) * 100 + "%";
      const mk = el.querySelector(".mark");
      mk.style.display = b.mark == null ? "none" : "";
      if (b.mark != null) mk.style.left = DM.clamp(b.mark, 0, 1) * 100 + "%";
      el.querySelector(".tl").textContent = b.l;
      el.querySelector(".tr").textContent = b.r;

      el.querySelector(".kra-more").innerHTML = k.more(a).map(([l, val]) => `<div class="kv"><span>${l}</span><b>${DM.esc(val)}</b></div>`).join("");
    });
  }

  /* ---- Astro strip (header) & astro card ---- */
  function renderAstro(now, sel) {
    const c = astroCity(sel), s = A.lightSchedule(now, c.lat, c.lng, C.astro), m = A.moonPhase(now);
    const where = cityName(c);
    const items = [
      ["a-rise", "sunrise", DM.icon("sunrise"), DM.time(s.sunrise), `${DM.t("sunrise")} · ${where}`],
      ["a-set", "sunset", DM.icon("sunset"), DM.time(s.sunset), `${DM.t("sunset")} · ${where}`],
      ["a-on" + (!s.isNight ? " now" : ""), "lightsOn", DM.icon("lightOn"), DM.time(s.lightsOn), `${DM.t("lightsOn")} · sunset +${C.astro.onOffsetMin} min`],
      ["a-off" + (s.isNight ? " now" : ""), "lightsOff", DM.icon("lightOff"), DM.time(s.lightsOff), `${DM.t("lightsOff")} · sunrise ${C.astro.offOffsetMin} min`],
      ["a-moon", "moon", A.moonSVG(m.phase, 20), Math.round(m.illumination * 100) + "%", `${DM.lang === "hi" ? m.nameHi : m.name} · ${Math.round(m.illumination * 100)}% illuminated`]
    ];
    $("#astroStrip").innerHTML = items.map(([cls, lbl, ic, val, tip]) =>
      `<div class="astro-item ${cls}" title="${DM.esc(tip)}" tabindex="0" aria-label="${DM.esc(DM.t(lbl) + " " + val)}">
        <span class="a-ic">${ic}</span><span class="a-txt"><span class="a-lbl">${DM.t(lbl)}</span><span class="a-val">${val}</span></span></div>`).join("");

    // Astro card: sky path
    $("#astroCity").innerHTML = DM.icon("pin", "icon icon-sm") + DM.esc(where);
    const f = (now - s.sunrise) / (s.sunset - s.sunrise), day = f >= 0 && f <= 1;
    const X0 = 24, X1 = 296, HY = 112, PEAK = 86;
    const pt = (t) => [X0 + (X1 - X0) * t, HY - PEAK * Math.sin(Math.PI * t)];
    let path = "", done = "";
    for (let i = 0; i <= 40; i++) { const [x, y] = pt(i / 40); path += (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1); }
    if (day) for (let i = 0; i <= 40; i++) { const [x, y] = pt((i / 40) * f); done += (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1); }
    const [sx, sy] = pt(DM.clamp(f, 0, 1));
    const body = day
      ? `<circle class="sunball" cx="${sx}" cy="${sy}" r="9"/>`
      : `<g transform="translate(148 26)">${A.moonSVG(m.phase, 26).replace("<svg", '<svg x="0" y="0"')}</g>
         <text x="160" y="70" text-anchor="middle" style="fill:var(--primary);font-weight:700">${DM.t("lightsOn")} · ${DM.time(s.lightsOn)} → ${DM.time(s.lightsOff)}</text>`;
    const stat = (ic, k, v) => `<div class="astro-stat"><span>${ic}${DM.t(k)}</span><b>${v}</b></div>`;
    const hm = (h) => Math.floor(h) + "h " + String(Math.round((h % 1) * 60)).padStart(2, "0") + "m";
    $("#astroCard").innerHTML = `
      <svg class="sky" viewBox="0 -22 320 158" role="img" aria-label="Sun path for ${DM.esc(where)}">
        <path class="path" d="${path}"/>${done ? `<path class="path-done" d="${done}"/>` : ""}
        <line class="horizon" x1="8" x2="312" y1="${HY}" y2="${HY}"/>
        <text x="${X0}" y="130" text-anchor="middle">${DM.time(s.sunrise)}</text>
        <text x="${X1}" y="130" text-anchor="middle">${DM.time(s.sunset)}</text>
        <text x="160" y="${HY - PEAK - 18}" text-anchor="middle">${day ? DM.t("solarNoon") + " " + DM.time(s.solarNoon) : ""}</text>
        ${body}
      </svg>
      <div class="astro-stats">
        ${stat(DM.icon("sunrise"), "civilDawn", DM.time(s.civilDawn))}
        ${stat(DM.icon("sunrise"), "sunrise", DM.time(s.sunrise))}
        ${stat(DM.icon("sun"), "solarNoon", DM.time(s.solarNoon))}
        ${stat(DM.icon("sunset"), "sunset", DM.time(s.sunset))}
        ${stat(DM.icon("sunset"), "civilDusk", DM.time(s.civilDusk))}
        ${stat(DM.icon("clock"), "dayLength", hm(s.dayLength))}
        ${stat(DM.icon("lightOn"), "lightsOn", DM.time(s.lightsOn))}
        ${stat(DM.icon("lightOff"), "lightsOff", DM.time(s.lightsOff))}
        ${stat(A.moonSVG(m.phase, 14), "moon", (DM.lang === "hi" ? m.nameHi : m.name) + " · " + Math.round(m.illumination * 100) + "%")}
      </div>`;
    $("#nightChip").innerHTML = s.isNight
      ? DM.icon("moon", "icon icon-sm") + DM.t("nightHrs")
      : DM.icon("sun", "icon icon-sm") + "Daylight";
    return s;
  }

  /* ---- Energy chart ---- */
  function renderEnergy(a, sel) {
    const host = $("#energyChart"), W = Math.max(280, host.clientWidth), H = Math.max(200, host.clientHeight);
    const m = { l: 52, r: 12, t: 12, b: 26 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
    const max = Math.max(...a.base) * 1.12 || 1;
    const x = (h) => m.l + (h / 24) * iw, y = (v) => m.t + ih - (v / max) * ih;
    const c = astroCity(sel), p = profile(c, store.get().now);
    const fmtY = (v) => (v >= 1000 ? DM.num(v / 1000, v >= 10000 ? 0 : 1) + " MWh" : DM.int(v) + " kWh");

    let g = "";
    for (let i = 0; i <= 4; i++) { const v = (max / 4) * i; g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/>`; }
    let ax = "";
    for (let i = 0; i <= 4; i++) { const v = (max / 4) * i; ax += `<text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${i ? fmtY(v) : "0"}</text>`; }
    // fewer, shorter hour labels on narrow screens so they never collide (~40px per "HH:00" label)
    const step = iw >= 480 ? 3 : iw >= 260 ? 6 : 12, short = iw < 300;
    for (let h = 0; h <= 24; h += step) {
      const anchor = h === 0 ? "start" : h === 24 ? "end" : "middle";
      ax += `<text x="${x(h)}" y="${H - 6}" text-anchor="${anchor}">${String(h % 24).padStart(2, "0")}${short ? "h" : ":00"}</text>`;
    }

    const pts = (arr) => arr.map((v, h) => [x(h + 0.5), y(v)]);
    const toPath = (ps) => ps.map((q, i) => (i ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1)).join("");
    const nowH = a.nowH, cut = Math.min(24, Math.floor(nowH - 0.5) + 1);
    const actPts = pts(a.act), basePts = pts(a.base);
    const past = actPts.slice(0, Math.max(1, cut + 1)), future = actPts.slice(Math.max(0, cut));
    const areaPath = past.length > 1 ? toPath(past) + `L${past[past.length - 1][0]} ${y(0)}L${past[0][0]} ${y(0)}Z` : "";

    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Hourly energy today: LED actual versus conventional baseline">
      <rect class="night" x="${x(0)}" y="${m.t}" width="${x(p.offH) - x(0)}" height="${ih}"/>
      <rect class="night" x="${x(p.onH)}" y="${m.t}" width="${x(24) - x(p.onH)}" height="${ih}"/>
      <g class="grid">${g}</g><g class="axis">${ax}</g>
      <path class="s-base" d="${toPath(basePts)}"/>
      ${areaPath ? `<path class="s-actual-area" d="${areaPath}"/>` : ""}
      <path class="s-actual" d="${toPath(past)}"/>
      <path class="s-actual" d="${toPath(future)}" style="opacity:.35;stroke-dasharray:2 4"/>
      <line class="now-line" x1="${x(nowH)}" x2="${x(nowH)}" y1="${m.t}" y2="${m.t + ih}"/>
      <text x="${nowH > 20 ? x(nowH) - 4 : x(nowH) + 4}" y="${m.t + 10}" text-anchor="${nowH > 20 ? "end" : "start"}" style="fill:var(--primary);font-size:11px;font-weight:700">Now</text>
      <g class="hover" style="display:none"><line class="cross" y1="${m.t}" y2="${m.t + ih}"/><circle class="dot d1" r="5" fill="var(--series-1)"/><circle class="dot d2" r="5" fill="var(--series-2)"/></g>
      <rect class="hit" x="${m.l}" y="${m.t}" width="${iw}" height="${ih}" fill="transparent"/>
    </svg>`;

    const svg = host.querySelector("svg"), hov = svg.querySelector(".hover");
    svg.querySelector(".hit").addEventListener("mousemove", (e) => {
      const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) * (W / r.width);
      const h = DM.clamp(Math.floor(((px - m.l) / iw) * 24), 0, 23);
      hov.style.display = "";
      hov.querySelector(".cross").setAttribute("x1", x(h + 0.5)); hov.querySelector(".cross").setAttribute("x2", x(h + 0.5));
      hov.querySelector(".d1").setAttribute("cx", x(h + 0.5)); hov.querySelector(".d1").setAttribute("cy", y(a.act[h]));
      hov.querySelector(".d2").setAttribute("cx", x(h + 0.5)); hov.querySelector(".d2").setAttribute("cy", y(a.base[h]));
      showTip(`<b>${String(h).padStart(2, "0")}:00 – ${String(h + 1).padStart(2, "0")}:00</b>
        <div class="t-row"><span><i style="background:var(--series-1)"></i> LED actual</span><b>${fmtY(a.act[h])}</b></div>
        <div class="t-row"><span><i style="background:var(--series-2)"></i> Baseline</span><b>${fmtY(a.base[h])}</b></div>
        <div class="t-row"><span>Saved</span><b>${fmtY(a.base[h] - a.act[h])} · ${DM.rupees((a.base[h] - a.act[h]) * B.tariffPerKWh)}</b></div>`, e.clientX, e.clientY);
    });
    svg.querySelector(".hit").addEventListener("mouseleave", () => { hov.style.display = "none"; hideTip(); });

    const totAct = a.act.reduce((s, v) => s + v, 0), totBase = a.base.reduce((s, v) => s + v, 0);
    $("#energyFoot").textContent = `Projected today: ${fmtY(totAct)} consumed vs ${fmtY(totBase)} conventional · ${DM.num((1 - totAct / totBase) * 100, 1)}% saved · ${B.midnightDimPercent}% dimming 23:00–05:00` +
      (sel === "all" ? ` · burning window shown for ${cityName(c)}` : "");
  }

  /* ---- Lamp status donut ---- */
  function renderDonut(a, sched) {
    const fault = a.faults, noComm = Math.round(a.lamps * (100 - a.network) / 100 * 0.5);
    const working = a.lamps - fault - noComm, h = a.nowH;
    let on, dim, off;
    if (sched.isNight) { dim = h >= 23 || h < 5 ? Math.round(working * 0.92) : 0; on = working - dim; off = 0; }
    else { on = a.dayBurn; dim = 0; off = working - on; }
    const segs = [
      ["onState", on, "var(--primary)"], ["dimmed", dim, "var(--series-1)"], ["offState", off, "var(--text-3)"],
      ["fault", fault, "var(--bad)"], ["noComm", noComm, "#9887ef"]
    ];
    const R = 52, CIRC = 2 * Math.PI * R, GAP = 2;
    let acc = 0, arcs = "";
    segs.forEach(([k, v, col]) => {
      if (v <= 0) return;
      const len = (v / a.lamps) * CIRC, vis = Math.max(0.5, len - GAP);
      arcs += `<circle class="seg" data-k="${k}" data-v="${v}" cx="70" cy="70" r="${R}" stroke="${col}" stroke-dasharray="${vis} ${CIRC - vis}" stroke-dashoffset="${-acc}" transform="rotate(-90 70 70)"/>`;
      acc += len;
    });
    $("#donut").innerHTML = `
      <svg class="donut" viewBox="0 0 140 140" role="img" aria-label="Lamp status distribution">
        <circle cx="70" cy="70" r="${R}" fill="none" stroke="var(--surface-3)" stroke-width="16"/>${arcs}
        <text class="c-val" x="70" y="70" text-anchor="middle">${a.lamps >= 1e5 ? DM.num(a.lamps / 1e5, 2) + "L" : DM.int(a.lamps)}</text>
        <text class="c-lbl" x="70" y="91" text-anchor="middle">lamps</text>
      </svg>
      <ul class="d-legend">${segs.map(([k, v, col]) => `<li><i style="background:${col}"></i><span>${DM.t(k)}</span><b>${DM.int(v)}</b><small>${DM.num((v / a.lamps) * 100, 1)}%</small></li>`).join("")}</ul>`;
    $$("#donut .seg").forEach((s) => {
      s.addEventListener("mousemove", (e) => showTip(`<b>${DM.t(s.dataset.k)}</b><br>${DM.int(+s.dataset.v)} lamps · ${DM.num((s.dataset.v / a.lamps) * 100, 1)}%`, e.clientX, e.clientY));
      s.addEventListener("mouseleave", hideTip);
    });
  }

  /* ---- CCMS panel grid ---- */
  let gridSeed = {};
  function renderPanelGrid(a, sel) {
    const cs = selectionCities(sel), maxCells = 144;
    const cells = [];
    cs.forEach((c) => {
      const share = Math.max(1, Math.round((c.panels / a.panels) * Math.min(maxCells, a.panels)));
      const r = mulberry32(c.lamps + (gridSeed[c.id] || 0));
      for (let i = 0; i < share && cells.length < maxCells; i++) {
        const x = r(), net = live[c.id].network / 100;
        const st = x > net ? "off" : x > net - 0.025 ? "warn" : x > net - 0.035 ? "bad" : "";
        cells.push({ c, i, st, lamps: Math.round(c.lamps / c.panels), v: Math.round(228 + r() * 14) });
      }
    });
    $("#panelGrid").innerHTML = cells.map((d, n) =>
      `<span class="cell ${d.st}" data-n="${n}"></span>`).join("");
    $("#panelGrid").setAttribute("aria-label", `${cells.length} CCMS panels: ${cells.filter((d) => !d.st).length} online`);
    $("#panelGridCount").textContent = cells.length < a.panels ? `${cells.length} of ${DM.int(a.panels)} shown` : `${DM.int(a.panels)} panels`;
    $("#panelGrid").onmousemove = (e) => {
      const n = e.target.dataset && e.target.dataset.n; if (n == null) return hideTip();
      const d = cells[n], lbl = { "": "Online", warn: "Degraded", bad: "Tripped", off: "No communication" }[d.st];
      showTip(`<b>${d.c.code}-CCMS-${String(d.i + 1).padStart(4, "0")}</b><br>${DM.esc(cityName(d.c))} · ${lbl}<br>${d.lamps} lamps · ${d.st === "off" ? "—" : d.v + " V"}`, e.clientX, e.clientY);
    };
    $("#panelGrid").onmouseleave = hideTip;
  }

  /* ---- Alerts ---- */
  const ALERT_TYPES = [
    ["critical", "alert", "Feeder tripped — {n} lamps dark"], ["critical", "plug", "Suspected cable theft / tamper"],
    ["major", "wifi", "CCMS panel offline"], ["major", "sun", "Day-burning detected on {n} lamps"],
    ["minor", "pole", "Lamp failure reported"], ["minor", "bolt", "Over-voltage {v} V on feeder"],
    ["ok", "check", "Fault restored — {n} lamps back ON"]
  ];
  let alertId = 0;
  function makeAlert(ageMin = 0) {
    const t = ALERT_TYPES[Math.floor(rand() * ALERT_TYPES.length)], c = C.cities[Math.floor(rand() * C.cities.length)];
    return {
      id: ++alertId, sev: t[0], icon: t[1], city: c.id,
      title: t[2].replace("{n}", Math.round(rr(4, 60))).replace("{v}", Math.round(rr(254, 271))),
      ref: `${c.code}-ZN${String(Math.ceil(rr(1, 12))).padStart(2, "0")}-P${Math.round(rr(1000, 9999))}`,
      ts: Date.now() - ageMin * 60000, unread: ageMin < 30
    };
  }
  const ago = (ts) => { const s = Math.round((Date.now() - ts) / 1000); return s < 60 ? "just now" : s < 3600 ? Math.round(s / 60) + " min ago" : Math.round(s / 3600) + " h ago"; };
  let renderedAlertIds = new Set();
  function renderAlerts(st) {
    const list = st.alerts.filter((x) => st.city === "all" || x.city === st.city).slice(0, 25);
    $("#alerts").innerHTML = list.length ? list.map((x) => `
      <li class="alert ${x.sev} ${x.unread ? "unread" : ""} ${renderedAlertIds.size && !renderedAlertIds.has(x.id) ? "new" : ""}" data-id="${x.id}" tabindex="0">
        <span class="s-ic">${DM.icon(x.icon)}</span>
        <div><div class="a-title">${DM.esc(x.title)}</div><div class="a-meta">${DM.esc(cityName(cityById[x.city]))} · ${x.ref}</div></div>
        <span class="a-time">${ago(x.ts)}</span>
      </li>`).join("") : `<li class="subtle" style="padding:20px;text-align:center">No alerts for this city</li>`;
    renderedAlertIds = new Set(st.alerts.map((x) => x.id));
    const unread = st.alerts.filter((x) => x.unread).length;
    const b = $("#bellCount"); b.textContent = unread > 99 ? "99+" : unread; b.dataset.count = unread;
  }

  /* ---- City table ---- */
  function renderTable(st) {
    const rows = C.cities.map((c) => {
      const m = live[c.id];
      const worst = [m.uptime >= T.uptime, m.burn >= T.burnCompliance, m.mttr <= T.mttrHours, m.network >= T.network].filter((ok) => !ok).length;
      return { c, name: cityName(c), lamps: c.lamps, uptime: m.uptime, burn: m.burn, saved: m.savedToday || 0, faults: m.faults, mttr: m.mttr, network: m.network, worst };
    });
    const { k, dir } = st.sort;
    rows.sort((x, y) => (typeof x[k] === "string" ? x[k].localeCompare(y[k]) : x[k] - y[k]) * dir);
    const bar = (v, t) => `<span class="mini-bar"><i style="width:${DM.clamp((v - 90) * 10, 0, 100)}%;background:${v >= t ? "var(--good)" : "var(--warn)"}"></i></span>`;
    $("#cityTable tbody").innerHTML = rows.map((r) => {
      const s = r.worst === 0 ? ["good", "check", "Healthy"] : r.worst === 1 ? ["warn", "alert", "Watch"] : ["bad", "alert", "At risk"];
      return `<tr data-id="${r.c.id}" class="${st.city === r.c.id ? "sel" : ""}" tabindex="0">
        <td><span class="city-cell"><span class="code">${r.c.code}</span>${DM.esc(r.c.name)} <span class="hi">${r.c.hi}</span></span></td>
        <td class="num" data-label="Lamps">${DM.int(r.lamps)}</td>
        <td class="num" data-label="Uptime">${DM.num(r.uptime, 2)}%${bar(r.uptime, T.uptime)}</td>
        <td class="num" data-label="Burn">${DM.num(r.burn, 2)}%</td>
        <td class="num" data-label="Saved">${DM.num(r.saved / 1000, 1)} MWh</td>
        <td class="num" data-label="Faults">${DM.int(r.faults)}</td>
        <td class="num" data-label="MTTR">${DM.num(r.mttr, 1)} h</td>
        <td class="num" data-label="Network">${DM.num(r.network, 1)}%</td>
        <td><span class="chip ${s[0]}">${DM.icon(s[1], "icon icon-sm")}${s[2]}</span></td>
      </tr>`;
    }).join("");
    $$("#cityTable th[data-k]").forEach((th) => th.setAttribute("aria-sort", th.dataset.k === k ? (dir > 0 ? "ascending" : "descending") : "none"));
  }

  /* ---- Tooltip ---- */
  const tip = () => $("#tip");
  function showTip(html, cx, cy) {
    const t = tip(); t.innerHTML = html; t.hidden = false;
    const r = t.getBoundingClientRect();
    let x = cx + 14, y = cy + 14;
    if (x + r.width > innerWidth - 8) x = cx - r.width - 14;
    if (y + r.height > innerHeight - 8) y = cy - r.height - 14;
    t.style.left = x + "px"; t.style.top = y + "px";
  }
  function hideTip() { tip().hidden = true; }

  /* ---- Header text ---- */
  function renderHeader(now) {
    const h = DM.istHour(now);
    $("#greet").textContent = DM.t(h >= 5 && h < 12 ? "gm" : h >= 12 && h < 17 ? "ga" : h >= 17 && h < 21 ? "ge" : "gn");
    $("#today").textContent = DM.dateLong(now);
    const tot = C.cities.reduce((a, c) => a + live[c.id].faults, 0);
    $("#navFaults").textContent = tot > 999 ? (tot / 1000).toFixed(1) + "k" : tot;
  }

  /* ======================================================================
     Reactive wiring
     ====================================================================== */
  let lastAstroMinute = -1, sched = null;
  function renderAll(st) {
    const a = aggregate(st.city, st.now);
    renderHeader(st.now);
    sched = renderAstro(st.now, st.city);
    renderKras(a);
    renderEnergy(a, st.city);
    renderDonut(a, sched);
    renderPanelGrid(a, st.city);
    renderAlerts(st);
    renderTable(st);
    $("#synced").textContent = DM.time(st.now);
    lastAstroMinute = Math.floor(st.now / 60000);
  }

  function simulateTick() {
    C.cities.forEach((c) => {
      const m = live[c.id];
      ["uptime", "burn", "faults", "mttr", "network", "dayBurn"].forEach((k) => {
        m[k] = drift(k, m[k], c);
        m.hist[k].push(m[k]); if (m.hist[k].length > HIST) m.hist[k].shift();
      });
    });
    C.cities.forEach((c) => { if (rand() < 0.15) gridSeed[c.id] = (gridSeed[c.id] || 0) + 1; });
    const st = store.get();
    let alerts = st.alerts;
    if (rand() < 0.35) {
      const al = makeAlert(0);
      alerts = [al, ...alerts].slice(0, 40);
      if (al.sev === "critical") DM.toast({ title: al.title, body: `${cityName(cityById[al.city])} · ${al.ref}`, type: "bad", timeout: 6000 });
    }
    store.set({ now: new Date(), tick: st.tick + 1, alerts });
  }

  function bindEvents() {
    $("#citySel").addEventListener("change", (e) => { localStorage.setItem("dm_city", e.target.value); store.set({ city: e.target.value }); });
    $("#langBtn").addEventListener("click", () => { DM.toggleLang(); renderStatic(); renderAll(store.get()); });
    $("#themeBtn").addEventListener("click", DM.toggleTheme);
    $("#bellBtn").addEventListener("click", () => { $(".alerts-panel").scrollIntoView({ behavior: "smooth", block: "center" }); $(".alerts-panel").animate([{ boxShadow: "0 0 0 3px var(--primary)" }, { boxShadow: "0 0 0 0 transparent" }], 1400); });
    $("#ackBtn").addEventListener("click", () => store.set((s) => ({ alerts: s.alerts.map((x) => ({ ...x, unread: false })) })));
    $("#alerts").addEventListener("click", (e) => {
      const li = e.target.closest(".alert"); if (!li) return;
      store.set((s) => ({ alerts: s.alerts.map((x) => (x.id === +li.dataset.id ? { ...x, unread: false } : x)) }));
    });
    $("#cityTable thead").addEventListener("click", (e) => {
      const th = e.target.closest("th[data-k]"); if (!th) return;
      store.set((s) => ({ sort: { k: th.dataset.k, dir: s.sort.k === th.dataset.k ? -s.sort.dir : -1 } }));
    });
    const pickRow = (tr) => { if (!tr) return; const id = store.get().city === tr.dataset.id ? "all" : tr.dataset.id; $("#citySel").value = id; localStorage.setItem("dm_city", id); store.set({ city: id }); window.scrollTo({ top: 0, behavior: "smooth" }); };
    $("#cityTable tbody").addEventListener("click", (e) => pickRow(e.target.closest("tr")));
    $("#cityTable tbody").addEventListener("keydown", (e) => { if (e.key === "Enter") pickRow(e.target.closest("tr")); });

    // user menu
    const menu = $("#userMenu"), ub = $("#userBtn");
    ub.addEventListener("click", (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; ub.setAttribute("aria-expanded", !menu.hidden); });
    document.addEventListener("click", (e) => { if (!menu.contains(e.target)) { menu.hidden = true; ub.setAttribute("aria-expanded", "false"); } });
    $("#logoutBtn").addEventListener("click", () => { DM.session.clear(); location.replace("index.html"); });

    // sidebar (mobile)
    const sb = $("#sidebar"), scrim = $("#scrim"), nb = $("#navBtn");
    const setNav = (open) => { sb.classList.toggle("open", open); scrim.hidden = !open; nb.setAttribute("aria-expanded", open); };
    nb.addEventListener("click", () => setNav(!sb.classList.contains("open")));
    scrim.addEventListener("click", () => setNav(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") { setNav(false); menu.hidden = true; $$(".kra.open").forEach((k) => k.classList.remove("open")); } });

    $$("[data-soon]").forEach((el) => el.addEventListener("click", (e) => {
      e.preventDefault(); menu.hidden = true;
      DM.toast({ title: el.textContent.trim(), body: DM.t("soon"), type: "info", timeout: 2500 });
    }));

    // keep sticky offsets right whatever the top bar height
    new ResizeObserver(() => document.documentElement.style.setProperty("--topbar-h", $(".topbar").offsetHeight + "px")).observe($(".topbar"));
    // re-draw the chart on resize
    let rz; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => renderEnergy(aggregate(store.get().city, store.get().now), store.get().city), 120); }).observe($("#energyChart"));

    // idle session handling
    let lastTouch = 0;
    ["pointermove", "keydown", "click", "scroll", "touchstart"].forEach((ev) => addEventListener(ev, () => {
      if (Date.now() - lastTouch > 15000) { lastTouch = Date.now(); DM.session.touch(); }
    }, { passive: true }));
    setInterval(() => { if (!DM.session.get()) location.replace("index.html?expired=1"); }, 30000);
  }

  /* ---------------- Boot ---------------- */
  document.addEventListener("DOMContentLoaded", () => {
    DM.applyI18n();
    renderStatic();
    store.set({ alerts: Array.from({ length: 8 }, (_, i) => makeAlert(3 + i * 11 + Math.round(rr(0, 8)))) });
    store.subscribe(renderAll);
    bindEvents();
    renderAll(store.get());

    // clock (1 s) + astro refresh each minute
    setInterval(() => {
      const now = new Date();
      $("#clock").textContent = DM.timeSec(now);
      if (Math.floor(now / 60000) !== lastAstroMinute) { sched = renderAstro(now, store.get().city); lastAstroMinute = Math.floor(now / 60000); }
    }, 1000);
    $("#clock").textContent = DM.timeSec(new Date());
    // live telemetry (4 s)
    setInterval(simulateTick, 4000);
  });
})();
