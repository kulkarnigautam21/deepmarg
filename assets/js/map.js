/* ==========================================================================
   Deepmarg — Live Map
   Standard symbols (shape = device type, colour = live status), clustering,
   hover cards tailored to Technician / Authority / Citizen, circuit tracing
   (CCMS ↔ lamps, coloured by R/Y/B phase), fault work-list, search and
   shareable deep links (map.html?d=<device id>).
   ========================================================================== */
(function () {
  "use strict";
  const C = window.DM_CONFIG, B = C.business, Shell = window.DMShell, D = window.DMDevices, $ = DM.$, $$ = DM.$$;
  const session = Shell.guard();
  if (!session) return;

  const CITY_ZOOM = 11;                  // below this: one bubble per city
  /* Greedy clustering keeps every drawn item at least R px from every other one, and items are
     sized so two neighbours can never overlap: symbols ≤ 26 px, clusters ≤ R px across. */
  const clusterRadius = (z) => (z < 17 ? 44 : 24);
  const TYPES = { ac: "tAc", solar: "tSolar", ccms: "tCcms" };
  const STATUSES = ["on", "dim", "off", "fault", "nocomm"];
  const ST_KEY = { on: "onState", dim: "dimmed", off: "offState", fault: "fault", nocomm: "noComm" };
  const ST_ICON = { on: "lightOn", dim: "moon", off: "lightOff", fault: "alert", nocomm: "wifi" };
  const SEV_RANK = { critical: 0, major: 1, minor: 2 };
  const FIT = { t: 64, r: 66, b: 34, l: 34 };   // keeps fitted content clear of the hint (top-left) and tools (right)

  const state = {
    city: Shell.getCity(),
    types: { ac: true, solar: true, ccms: true },
    statuses: { on: true, dim: true, off: true, fault: true, nocomm: true },
    view: ["tech", "auth", "citizen"].includes(localStorage.getItem("dm_mapview")) ? localStorage.getItem("dm_mapview") : "tech",
    hover: null,          // target under the mouse: device id | "cg:<n>" (city group) | "cl:<n>" (cluster)
    pinned: null,         // device id pinned by click / search / deep link
    me: null              // my location
  };
  let eng = null, wiresEl = null, marksEl = null, visible = [], clusters = [], hideTimer = 0, pendingPin = null;

  /* ---------------- Standard symbols ----------------
     AC street light  : IEC 60617 lamp symbol (circle with a cross)
     Solar light      : the same lamp under a PV-module bar
     CCMS panel       : distribution-board symbol (square, half filled)  */
  const SPRITE = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">
    <symbol id="m-ac" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.6" fill="currentColor" style="stroke:var(--ring,#fff)" stroke-width="2"/><path d="M7.4 7.4l9.2 9.2M16.6 7.4l-9.2 9.2" style="stroke:var(--ink)" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="none"/></symbol>
    <symbol id="m-solar" viewBox="0 0 24 24"><rect x="2.5" y="1.2" width="19" height="6.2" rx="1.2" fill="currentColor" style="stroke:var(--ring,#fff)" stroke-width="1.6"/><path d="M8.8 1.6v5.4M15.2 1.6v5.4M3 4.3h18" style="stroke:var(--ink)" stroke-width="1.1" stroke-dasharray="none"/><path d="M12 7.6v2" style="stroke:var(--ring,#fff)" stroke-width="2.4"/><circle cx="12" cy="15.8" r="6.8" fill="currentColor" style="stroke:var(--ring,#fff)" stroke-width="2"/><path d="M8.9 12.7l6.2 6.2M15.1 12.7l-6.2 6.2" style="stroke:var(--ink)" stroke-width="1.9" stroke-linecap="round" stroke-dasharray="none"/></symbol>
    <symbol id="m-ccms" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="3" fill="currentColor" style="stroke:var(--ring,#fff)" stroke-width="2"/><path d="M21 3.4 3.4 21H18a3 3 0 0 0 3-3z" style="fill:var(--ink)" opacity=".9"/></symbol>
  </svg>`;
  const sym = (type, status, cls = "") => `<span class="sym s-${status} t-${type} ${cls}" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#m-${type}"/></svg></span>`;

  /* ---------------- Formatting helpers ---------------- */
  const tr = (k, v = {}) => DM.t(k).replace(/\{(\w+)\}/g, (_, x) => v[x]);
  const dur = (ms) => {
    ms = Math.abs(ms); const m = Math.round(ms / 60000);
    if (m < 1) return "<1 min"; if (m < 60) return m + " min";
    const h = Math.floor(m / 60); if (h < 48) return h + " h " + String(m % 60).padStart(2, "0") + " min";
    return Math.round(h / 24) + " days";
  };
  const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? Math.max(1, Math.round(s)) + " s ago" : dur(Date.now() - t) + " ago"; };
  const dateFmt = (t) => new Intl.DateTimeFormat(DM.lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: DM.TZ }).format(t);
  const clockFmt = (t) => {
    const d = new Date(t), today = new Date();
    const sameDay = d.toLocaleDateString("en-IN", { timeZone: DM.TZ }) === today.toLocaleDateString("en-IN", { timeZone: DM.TZ });
    return DM.time(d) + (sameDay ? "" : ", " + new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: DM.TZ }).format(d));
  };
  const cityOf = (d) => Shell.cityById[d.city];
  const isDark = () => document.documentElement.dataset.theme !== "light";
  const fixed = (n, d = 1) => DM.num(n, d);

  function statusLabel(d) {
    const s = d.s, st = s.status;
    if (st === "on") return DM.t("onState") + " · 100%";
    if (st === "dim") return DM.t("dimmed") + " · " + s.level + "%";
    if (st === "off") return DM.t("offState") + (d.type === "ccms" ? "" : " · scheduled");
    if (st === "fault") return DM.t("fault");
    return DM.t("noComm") + " · " + dur(Date.now() - s.lastComm);
  }
  const pill = (d) => `<span class="spill s-${d.s.status}">${DM.icon(ST_ICON[d.s.status], "icon icon-sm")}${DM.esc(statusLabel(d))}</span>`;
  function sla(f) {
    const left = f.due - Date.now();
    return left >= 0 ? { cls: left < 2 * 3600e3 ? "warn" : "ok", txt: "due in " + dur(left), short: dur(left) }
                     : { cls: "bad", txt: "overdue by " + dur(left), short: "−" + dur(left) };
  }
  const row = (k, v) => `<div class="dc-row"><span>${k}</span><b>${v}</b></div>`;
  const bar = (pct, cls = "") => `<span class="dc-bar ${cls}"><i style="width:${DM.clamp(pct, 0, 100)}%"></i></span>`;
  const phaseDot = (p) => `<i class="ph ph-${p}" title="${p} phase"></i>${p}`;

  /* ======================================================================
     Map rendering
     ====================================================================== */
  function devicesInView() {
    const b = eng.getBounds(), pl = (b.n - b.s) * 0.3, pg = (b.e - b.w) * 0.3, out = [];
    for (const c of C.cities) {
      if (c.lat < b.s - 0.12 || c.lat > b.n + 0.12 || c.lng < b.w - 0.12 || c.lng > b.e + 0.12) continue;
      for (const d of D.forCity(c.id)) {
        if (!state.types[d.type] || !state.statuses[d.s.status]) continue;
        if (d.lat < b.s - pl || d.lat > b.n + pl || d.lng < b.w - pg || d.lng > b.e + pg) continue;
        out.push(d);
      }
    }
    return out;
  }

  function clusterize(pts, R) {
    const grid = new Map(), key = (x, y) => x + ":" + y;
    pts.forEach((o) => { o.gx = Math.floor(o.p.x / R); o.gy = Math.floor(o.p.y / R); o.used = false; const k = key(o.gx, o.gy); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(o); });
    const singles = [], groups = [];
    for (const o of pts) {
      if (o.used) continue;
      o.used = true; const members = [o];
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const cell = grid.get(key(o.gx + dx, o.gy + dy)); if (!cell) continue;
        for (const q of cell) { if (q.used) continue; const ex = q.p.x - o.p.x, ey = q.p.y - o.p.y; if (ex * ex + ey * ey <= R * R) { q.used = true; members.push(q); } }
      }
      if (members.length === 1) singles.push(o); else { members.seed = o; groups.push(members); }
    }
    return { singles, groups };
  }

  const tx = (p) => `transform:translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
  function markerHtml(o) {
    const d = o.d, st = d.s.status;
    return `<div class="mk t-${d.type} s-${st}${d.fault && d.fault.isNew ? " new" : ""}" data-id="${d.id}" style="${tx(o.p)}"><svg viewBox="0 0 24 24"><use href="#m-${d.type}"/></svg>${st === "fault" ? '<i class="mk-badge">!</i>' : ""}</div>`;
  }
  function countStatus(list) { const c = { on: 0, dim: 0, off: 0, fault: 0, nocomm: 0 }; list.forEach((d) => c[d.s.status]++); return c; }
  function ringStops(c, total) {
    let acc = 0; const parts = [];
    ["fault", "nocomm", "on", "dim", "off"].forEach((k) => { if (!c[k]) return; const a = acc, b = acc + (c[k] / total) * 100; parts.push(`var(--st-${k}) ${a.toFixed(2)}% ${b.toFixed(2)}%`); acc = b; });
    return `conic-gradient(${parts.join(",")})`;
  }
  function clusterHtml(g, i) {
    const n = g.length, c = countStatus(g.map((o) => o.d)), R = clusterRadius(eng.getZoom());
    const sz = R < 40 ? 24 : Math.round(Math.min(R - 4, 30 + Math.log2(n) * 2.2));
    const panel = g.some((o) => o.d.type === "ccms");
    return `<div class="cl" data-cl="${i}" style="${tx(g.seed.p)};--sz:${sz}px;--ringbg:${ringStops(c, n)}"><span>${n > 999 ? (n / 1000).toFixed(1) + "k" : n}</span>${c.fault ? `<b>${c.fault}</b>` : ""}${panel ? '<em class="cl-p" title="Includes a CCMS panel"></em>' : ""}</div>`;
  }
  /* One bubble per city; cities whose bubbles would touch are merged ("MUM +1") so nothing overlaps */
  let cityGroups = [];
  function cityBubbles() {
    const items = C.cities.slice().sort((a, b) => b.lamps - a.lamps).map((c) => ({ c, p: eng.project(c.lat, c.lng), sz: Math.round(44 + (c.lamps / 52400) * 22) }));
    cityGroups = [];
    items.forEach((it) => {
      const g = cityGroups.find((g) => Math.hypot(g.p.x - it.p.x, g.p.y - it.p.y) < g.sz / 2 + it.sz / 2 + 8);
      if (g) g.cities.push(it.c); else cityGroups.push({ p: it.p, sz: it.sz, cities: [it.c] });
    });
    return cityGroups.map((g, i) => {
      const s = { on: 0, dim: 0, off: 0, fault: 0, nocomm: 0 }; let total = 0, lamps = 0;
      g.cities.forEach((c) => { const x = D.citySummary(c.id); STATUSES.forEach((k) => (s[k] += x[k])); total += x.ac + x.solar + x.ccms; lamps += c.lamps; });
      const lead = g.cities[0], more = g.cities.length - 1, sel = g.cities.some((c) => c.id === state.city);
      return `<div class="cb${sel ? " sel" : ""}" data-cg="${i}" style="${tx(g.p)};--sz:${g.sz}px;--ringbg:${ringStops(s, total)}"><span><b>${lead.code}${more ? " +" + more : ""}</b><small>${DM.num(lamps / 1000, 1)}k</small></span>${s.fault ? `<i>${s.fault}</i>` : ""}</div>`;
    }).join("");
  }
  const groupBounds = (cities) => {
    let s = 90, w = 180, n = -90, e = -180;
    cities.forEach((c) => { const b = cityBounds(c.id); s = Math.min(s, b.s); n = Math.max(n, b.n); w = Math.min(w, b.w); e = Math.max(e, b.e); });
    return { s, w, n, e };
  };

  function render() {
    if (!eng) return;
    const z = eng.getZoom();
    let html = "";
    clusters = [];
    if (z < CITY_ZOOM) { visible = []; html = cityBubbles(); }
    else {
      visible = devicesInView();
      // CCMS panels and faults seed clusters first, so they stay visible as single symbols longest
      const rank = (d) => (d.type === "ccms" ? 0 : d.s.status === "fault" ? 1 : 2);
      const pts = visible.map((d) => ({ d, p: eng.project(d.lat, d.lng) })).sort((a, b) => rank(a.d) - rank(b.d));
      const { singles, groups } = clusterize(pts, clusterRadius(z));
      clusters = groups;
      html = singles.map(markerHtml).join("") + groups.map(clusterHtml).join("");
    }
    marksEl.innerHTML = html;
    if (state.me) marksEl.insertAdjacentHTML("beforeend", `<div class="me" style="${tx(eng.project(state.me.lat, state.me.lng))}"></div>`);
    $("#mapHint").hidden = z >= CITY_ZOOM;
    $("#mapHint").textContent = DM.t("zoomHint");
    drawWires(); highlight(); renderSide(); positionCard();
  }

  /* Circuit tracing: the feeder cable runs panel → pole → pole along each road.
     Hover a CCMS: all its feeders. Hover a lamp: the cable path from its panel to that pole.
     The small dot at each pole is the phase (R / Y / B) feeding that lamp. */
  function focusTarget() { return state.hover && !state.hover.includes(":") ? state.hover : state.pinned; }
  function drawWires() {
    const id = focusTarget(), d = id && D.byId(id);
    if (!d || eng.getZoom() < CITY_ZOOM || d.type === "solar") { wiresEl.innerHTML = ""; return; }
    const panel = d.type === "ccms" ? d : D.byId(d.ccms);
    const feeders = {};
    panel.lamps.map(D.byId).forEach((l) => { if (d.type === "ccms" || (l.feeder === d.feeder && l.seq <= d.seq)) (feeders[l.feeder] = feeders[l.feeder] || []).push(l); });
    const pp = eng.project(panel.lat, panel.lng), f1 = (n) => n.toFixed(1);
    let out = "", dots = "";
    Object.values(feeders).forEach((ls) => {
      ls.sort((a, b) => a.seq - b.seq);
      const pts = [pp].concat(ls.map((l) => eng.project(l.lat, l.lng)));
      out += `<polyline class="feeder" points="${pts.map((q) => f1(q.x) + "," + f1(q.y)).join(" ")}"/>`;
      ls.forEach((l, i) => { const q = pts[i + 1]; dots += `<circle class="phd w-${l.phase}" cx="${f1(q.x + 10)}" cy="${f1(q.y + 10)}" r="3.6"/>`; });
    });
    wiresEl.innerHTML = out + dots;
  }
  function highlight() {
    $$(".mk.hl, .mk.rel", marksEl).forEach((m) => m.classList.remove("hl", "rel"));
    const id = focusTarget(), d = id && D.byId(id);
    eng.layer.classList.toggle("focusing", !!(d && d.type === "ccms"));
    if (!d) return;
    const el = marksEl.querySelector(`[data-id="${d.id}"]`); if (el) el.classList.add("hl");
    const rel = d.type === "ccms" ? d.lamps : d.type === "ac" ? [d.ccms] : [];
    rel.forEach((r) => { const m = marksEl.querySelector(`[data-id="${r}"]`); if (m) m.classList.add("rel"); });
  }

  /* ======================================================================
     Hover / pinned card
     ====================================================================== */
  const card = () => $("#dcard");
  const sheetMode = () => matchMedia("(hover: none)").matches || $("#mapWrap").clientWidth < 560;
  function cardTarget() { return state.hover || state.pinned; }

  function openCard(target, pin) {
    clearTimeout(hideTimer);
    if (pin) { state.pinned = target; state.hover = null; setUrl(target); }
    else state.hover = target;
    renderCard(); drawWires(); highlight();
    if (pin && sheetMode()) keepVisibleAboveSheet(target);
  }
  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { state.hover = null; renderCard(); drawWires(); highlight(); }, 200);
  }
  function closeCard() { state.pinned = null; state.hover = null; setUrl(null); renderCard(); drawWires(); highlight(); }
  function setUrl(id) {
    const u = new URL(location.href);
    if (id && D.byId(id)) u.searchParams.set("d", id); else u.searchParams.delete("d");
    history.replaceState(null, "", u);
  }

  function renderCard() {
    const el = card(), t = cardTarget();
    if (!t) { el.hidden = true; el.innerHTML = ""; return; }
    let html = "";
    if (t.startsWith("cg:")) { const g = cityGroups[+t.slice(3)]; if (!g) { el.hidden = true; return; } html = g.cities.length === 1 ? cityCard(g.cities[0]) : groupCard(g.cities); }
    else if (t.startsWith("cl:")) { const g = clusters[+t.slice(3)]; if (!g) { el.hidden = true; return; } html = clusterCard(g); }
    else { const d = D.byId(t); if (!d) { el.hidden = true; return; } html = deviceCard(d); }
    el.innerHTML = html;
    el.hidden = false;
    el.dataset.mode = t === state.pinned ? "pin" : "hover";
    el.setAttribute("role", t === state.pinned ? "dialog" : "tooltip");
    el.setAttribute("aria-label", t === state.pinned ? "Device details" : "");
    positionCard();
  }

  function anchorOf(t) {
    if (t.startsWith("cg:")) { const g = cityGroups[+t.slice(3)]; return g && { lat: g.cities[0].lat, lng: g.cities[0].lng }; }
    if (t.startsWith("cl:")) { const g = clusters[+t.slice(3)]; return g && { lat: g.seed.d.lat, lng: g.seed.d.lng }; }
    const d = D.byId(t); return d && { lat: d.lat, lng: d.lng };
  }

  /* Places the card next to its marker without ever covering it: above, below, right or left.
     If no side has room for the full card, it is shrunk into the roomiest side and scrolls inside. */
  function positionCard() {
    const el = card(), t = cardTarget();
    if (!t || el.hidden || !eng) return;
    const sheet = sheetMode();
    el.classList.toggle("sheet", sheet);
    el.style.maxHeight = el.style.width = "";
    if (sheet) { el.style.left = el.style.top = ""; return; }
    const a = anchorOf(t); if (!a) return;
    const p = eng.toContainer(a.lat, a.lng), wrap = $("#mapWrap"), W = wrap.clientWidth, H = wrap.clientHeight;
    const w = el.offsetWidth, h = el.offsetHeight, g = 20, m = 8;
    const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const room = { top: p.y - g - m, bottom: H - p.y - g - m, right: W - p.x - g - m, left: p.x - g - m };
    const place = {
      top: (hh) => ({ x: cl(p.x - w / 2, m, W - w - m), y: p.y - g - hh }),
      bottom: () => ({ x: cl(p.x - w / 2, m, W - w - m), y: p.y + g }),
      right: (hh, ww) => ({ x: p.x + g, y: cl(p.y - hh / 2, m, H - hh - m) }),
      left: (hh, ww) => ({ x: p.x - g - ww, y: cl(p.y - hh / 2, m, H - hh - m) })
    };
    let pos = null, side = ["top", "bottom", "right", "left"].find((k) => (k === "top" || k === "bottom" ? room[k] >= h && w <= W - 2 * m : room[k] >= w && h <= H - 2 * m));
    if (side) pos = place[side](h, w);
    else {
      const v = room.top >= room.bottom ? "top" : "bottom", hz = room.right >= room.left ? "right" : "left";
      const vArea = Math.min(h, room[v]) * Math.min(w, W - 2 * m), hArea = Math.min(w, room[hz]) * Math.min(h, H - 2 * m);
      if (room[hz] >= 240 && hArea >= vArea) {
        const ww = Math.min(w, room[hz]), hh = Math.min(h, H - 2 * m);
        el.style.width = ww + "px"; el.style.maxHeight = hh + "px"; side = hz; pos = place[hz](el.offsetHeight, ww);
      } else {
        const hh = Math.max(120, room[v]);
        el.style.maxHeight = hh + "px"; side = v; pos = place[v](el.offsetHeight, w);
      }
    }
    el.style.left = Math.round(pos.x) + "px"; el.style.top = Math.round(pos.y) + "px";
    el.dataset.side = side;
    const offscreen = p.x < -20 || p.y < -20 || p.x > W + 20 || p.y > H + 20;
    el.classList.toggle("away", offscreen && t !== state.pinned);
  }

  /* Phones: bring the map into view and slide the map so the chosen marker sits above the sheet */
  function keepVisibleAboveSheet(id) {
    const d = D.byId(id); if (!d) return;
    const wrap = $("#mapWrap"), wr = wrap.getBoundingClientRect();
    if (wr.top < 0 || wr.top > innerHeight * 0.25) window.scrollTo({ top: window.scrollY + wr.top - 8 });
    requestAnimationFrame(() => {
      const r = wrap.getBoundingClientRect(), p = eng.toContainer(d.lat, d.lng);
      const sheetTop = innerHeight - card().offsetHeight;
      const visTop = Math.max(r.top, 0) + 40, visBottom = Math.min(r.bottom, sheetTop) - 30;
      const y = r.top + p.y, x = r.left + p.x, target = (visTop + visBottom) / 2;
      if (y < visTop || y > visBottom || x < r.left + 30 || x > r.right - 30) eng.panBy(x - (r.left + r.width / 2), y - target);
    });
  }

  /* ---------- Card bodies ---------- */
  const closeBtn = () => `<button class="dc-x" data-act="close" aria-label="Close">${DM.icon("close", "icon icon-sm")}</button>`;
  function head(d, title, sub) {
    const showX = d && (state.pinned === d.id || sheetMode());
    return `<header class="dc-head">${d ? sym(d.type, d.s.status, "lg") : ""}<div class="dc-title"><b>${title}</b><span>${sub}</span></div>${showX ? closeBtn() : ""}</header>`;
  }
  const place = (d) => DM.esc(`${d.road} · Ward ${d.ward} · Zone ${d.zone} · ${Shell.cityName(cityOf(d))}`);

  function faultBlock(d, f) {
    if (!f) {
      const t = DMTickets.openFor(d.id);                    // a report or no-comm ticket: telemetry itself shows no fault
      return row("Fault status", `<span class="okx">${DM.icon("check", "icon icon-sm")} No fault</span>`) + (t ? row("Ticket", `<a href="tickets.html?id=${t.id}">${t.id}</a> · ${DM.esc(t.crew || "Unassigned")}<small>${DM.esc(t.label)}</small>`) : "");
    }
    const s = sla(f), sev = `<span class="sev ${f.sev}">${f.sev}</span>`;
    return row("Fault status", `${sev} ${DM.esc(f.label)}<small>${f.derived ? "Cause is upstream at the panel" : "Since " + clockFmt(f.since) + " (" + dur(Date.now() - f.since) + ")"}</small>`) +
      (f.ticket ? row("Ticket", `<a href="tickets.html?id=${f.ticket}">${f.ticket}</a> · ${DM.esc(f.crew)}<small>${DM.esc(f.state)}</small>`) : "") +
      row("Repair SLA", `<span class="slat ${s.cls}">${D.SLA_H[f.sev]} h · ${s.txt}</span>`);
  }

  function deviceCard(d) {
    const f = D.effectiveFault(d), v = state.view, s = d.s, c = cityOf(d);
    const typeName = DM.t(TYPES[d.type]);
    let body = "", acts = "";
    const nav = `<a class="dc-btn" href="https://www.google.com/maps/dir/?api=1&destination=${d.lat.toFixed(6)},${d.lng.toFixed(6)}" target="_blank" rel="noopener">${DM.icon("nav", "icon icon-sm")}Navigate</a>`;
    const copyLink = `<button class="dc-btn" data-act="link">${DM.icon("link", "icon icon-sm")}${DM.t("cShare")}</button>`;

    if (v === "citizen") {
      const onAt = DM.time(DMAstro.lightSchedule(new Date(), c.lat, c.lng, C.astro).lightsOn);
      let msg, cls = d.s.status;
      if (d.type === "ccms") msg = tr("cPanel", { n: d.lamps.length, w: s.working });
      else if (s.status === "on") msg = DM.t("cWorking");
      else if (s.status === "dim") msg = DM.t("cDimmed");
      else if (s.status === "off") msg = tr("cOffDay", { t: onAt });
      else if (s.status === "nocomm") msg = DM.t("cNoComm");
      else msg = f && f.isNew ? DM.t("cBrokenNew") : DM.t("cBroken");
      let sub = "";
      if (s.status === "fault" && f && f.due) sub = f.due < Date.now() ? DM.t("cOverdue") : tr("cFixBy", { t: clockFmt(f.due) });
      if (d.type === "solar") sub += (sub ? "<br>" : "") + tr("cSolar", { p: Math.round(s.soc) });
      const saved = Math.max(0, (s.legacyKwh || 0) - (s.kwh || 0));
      body = `<div class="dc-cit s-${cls}">${DM.icon(ST_ICON[s.status])}<div><b>${DM.esc(msg)}</b>${sub ? `<small>${sub}</small>` : ""}</div></div>` +
        `<div class="dc-rows">` +
        row(DM.t("cWhere"), place(d)) +
        row(d.type === "ccms" ? DM.t("cPanelId") : DM.t("cId"), `<span class="mono">${d.id}</span>`) +
        (saved > 0.05 ? row(DM.t("cSaved"), `${fixed(saved, 1)} kWh <small>${tr("cFan", { h: Math.round((saved * 1000) / 75) })}</small>`) : "") +
        row(DM.t("cHelpline"), DM.esc(C.support.helpline)) + `</div>`;
      acts = `<button class="dc-btn primary" data-act="report">${DM.icon("megaphone", "icon icon-sm")}${DM.t("cReport")}</button>${copyLink}`;
      return head(d, typeName, place(d)) + body + `<div class="dc-acts">${acts}</div>`;
    }

    if (v === "auth") {
      const saved = Math.max(0, (s.legacyKwh || 0) - (s.kwh || 0));
      const inWarranty = d.warranty > Date.now();
      let rows = row("Present status", pill(d));
      if (d.type === "ccms") {
        const n = d.lamps.length, avail = (s.working / n) * 100;
        rows += row("Lamps working", `${s.working} / ${n} · ${fixed(avail, 1)}% ${bar(avail, avail >= B.targets.uptime ? "good" : "warn")}`);
        rows += row("Faults on circuit", `${s.counts.fault} lamp(s)${s.counts.nocomm ? " · " + s.counts.nocomm + " not reporting" : ""}`);
      } else {
        rows += row("Availability (30 d)", `${fixed(d.uptime30, 2)}% <small>target ≥ ${B.targets.uptime}%</small>${bar(d.uptime30 - 90 > 0 ? (d.uptime30 - 90) * 10 : 0, d.uptime30 >= B.targets.uptime ? "good" : "warn")}`);
      }
      rows += faultBlock(d, f);
      if (f && !f.derived && f.due < Date.now()) rows += row("Penalty exposure", `${DM.rupees(Math.ceil((Date.now() - f.due) / 864e5) * (d.type === "ccms" ? 100 * d.lamps.length : 100))} <small>demo rate ₹100 / lamp / day overdue</small>`);
      rows += row("Energy today", `${fixed(s.kwh, d.type === "ccms" ? 1 : 2)} kWh <small>vs ${fixed(s.legacyKwh, d.type === "ccms" ? 1 : 2)} kWh conventional</small>`);
      rows += row("Saved today", `${DM.rupees(saved * B.tariffPerKWh)} · ${fixed(saved * B.gridCO2KgPerKWh, 2)} kg CO₂`);
      rows += row("Asset", `Installed ${dateFmt(d.installed)} <small>${inWarranty ? "In warranty till " + dateFmt(d.warranty) + " — repairs at vendor cost" : "Warranty ended " + dateFmt(d.warranty)}</small>`);
      acts = (f && !f.derived && f.due < Date.now() ? `<button class="dc-btn primary" data-act="escalate">${DM.icon("alert", "icon icon-sm")}Escalate</button>` : "") + nav + copyLink;
      return head(d, d.id, place(d)) + `<div class="dc-rows">${rows}</div><div class="dc-acts">${acts}</div>`;
    }

    /* Technician */
    let rows = "";
    if (d.type === "ac") {
      const panel = D.byId(d.ccms);
      rows += row("Pole no.", d.pole);
      rows += row("Associated CCMS", `<button class="lnk" data-go="${panel.id}">${panel.id}</button> · ${phaseDot(d.phase)} phase`);
      rows += row("Fixture", `LED ${d.watt} W <small>replaced ${d.legacyWatt} W HPSV</small>`);
      rows += row("Present status", pill(d));
      rows += faultBlock(d, f);
      rows += row("Electrical (live)", s.level ? `${fixed(s.v, 0)} V · ${fixed(s.i, 2)} A · PF ${fixed(s.pf, 2)} · ${fixed(s.w, 0)} W` : `<span class="subtle">No load (lamp off)</span>`);
      rows += row("Energy today", fixed(s.kwh, 2) + " kWh");
      rows += row("Burning hours", `${DM.int(s.burnHrs)} h <small>${fixed(s.lifeUsed, 0)}% of 50,000 h LED life</small>${bar(s.lifeUsed, s.lifeUsed > 80 ? "warn" : "")}`);
      rows += row("Last communication", `${ago(s.lastComm)} <small>${d.node} → ${panel.id} (${panel.net})</small>`);
    } else if (d.type === "solar") {
      rows += row("Site", DM.esc(d.site));
      rows += row("Associated CCMS", `<span class="subtle">None — stand-alone</span> <small>Gateway ${d.gateway} · ${d.comm}</small>`);
      rows += row("Fixture", `LED ${d.watt} W · PV ${d.pvWp} Wp · ${d.batAh} Ah LiFePO₄`);
      rows += row("Present status", pill(d));
      rows += faultBlock(d, f);
      rows += row("Battery", `${Math.round(s.soc)}% <small>health ${d.batHealth}% · ≈ ${fixed(Math.max(0, s.autonomy), 1)} nights backup</small>${bar(s.soc, s.soc < 25 ? "bad" : s.soc < 50 ? "warn" : "good")}`);
      rows += row("Solar charging", s.pvW > 0.5 ? `${fixed(s.pvW, 0)} W now · ${fixed(s.genWh, 0)} Wh today` : `<span class="subtle">Not charging (no sun)</span> · ${fixed(s.genWh, 0)} Wh today`);
      rows += row("Energy today", fixed(s.kwh, 2) + " kWh");
      rows += row("Last communication", `${ago(s.lastComm)} <small>${d.comm} via ${d.gateway}</small>`);
    } else {
      const sc = DMAstro.lightSchedule(new Date(), c.lat, c.lng, C.astro);
      const cnt = s.counts;
      rows += row("Lamps connected", `${d.lamps.length} <small>${cnt.on + cnt.dim} on · ${cnt.off} off · ${cnt.fault} fault · ${cnt.nocomm} no comm</small>`);
      rows += row("Present status", pill(d));
      rows += faultBlock(d, f);
      rows += row("Contactor", `${s.contactor ? "ON" : "OFF"} <small>${d.mode} · ON ${DM.time(sc.lightsOn)} / OFF ${DM.time(sc.lightsOff)}</small>`);
      rows += row("Voltage R/Y/B", ["R", "Y", "B"].map((p) => `${phaseDot(p)} ${fixed(s["v" + p], 0)}`).join(" &nbsp;") + " V");
      rows += row("Current R/Y/B", ["R", "Y", "B"].map((p) => `${phaseDot(p)} ${fixed(s["i" + p], 1)}`).join(" &nbsp;") + " A");
      rows += row("Load", s.contactor ? `${fixed(s.kw, 2)} kW · PF ${fixed(s.pf, 2)} <small>of ${d.kva} kVA</small>` : `<span class="subtle">Off</span> <small>${d.kva} kVA panel</small>`);
      rows += row("Energy today", fixed(s.kwh, 1) + " kWh");
      rows += row("Door / earth leakage", `${s.door === "OPEN" ? '<span class="slat bad">OPEN</span>' : "Closed"} · ${fixed(s.earth, 0)} mA <small>trip limit 30 mA</small>`);
      rows += row("Network", `${d.net} · ${d.rssi} dBm <small>last sync ${ago(s.lastComm)} · ${d.firmware}</small>`);
    }
    rows += row("Maintenance", `Last visit ${dateFmt(d.lastMaint)} <small>${d.warranty > Date.now() ? "Warranty till " + dateFmt(d.warranty) : "Out of warranty"}</small>`);
    rows += row("Coordinates", `<span class="mono">${d.lat.toFixed(6)}, ${d.lng.toFixed(6)}</span>`);
    acts = nav + `<button class="dc-btn" data-act="copy">${DM.icon("copy", "icon icon-sm")}Copy ID</button>` + copyLink +
      (d.type === "ac" ? `<button class="dc-btn" data-go="${d.ccms}">${sym("ccms", "off", "xs")}Open CCMS</button>` : "") +
      (f || DMTickets.openFor(d.id) ? "" : `<button class="dc-btn" data-act="ticket">${DM.icon("ticket", "icon icon-sm")}Raise ticket</button>`);
    return head(d, d.id, place(d)) + `<div class="dc-rows">${rows}</div><div class="dc-acts">${acts}</div>`;
  }

  function clusterCard(g) {
    const ds = g.map((o) => o.d), c = countStatus(ds), t = { ac: 0, solar: 0, ccms: 0 };
    ds.forEach((d) => t[d.type]++);
    return `<header class="dc-head"><div class="dc-title"><b>${ds.length} devices</b><span>${DM.esc(ds[0].road)} area · click to zoom in</span></div></header>
      <div class="dc-mini">${Object.keys(t).filter((k) => t[k]).map((k) => `<span>${sym(k, "off", "sm")}${t[k]} ${DM.t(TYPES[k])}</span>`).join("")}</div>
      <div class="dc-mini">${STATUSES.filter((k) => c[k]).map((k) => `<span><i class="dot s-${k}"></i>${c[k]} ${DM.t(ST_KEY[k])}</span>`).join("")}</div>`;
  }
  function groupCard(cities) {
    return `<header class="dc-head"><div class="dc-title"><b>${cities.length} cities</b><span>Close together at this zoom · click to zoom in</span></div></header>
      <div class="dc-rows">${cities.map((c) => { const s = D.citySummary(c.id); return row(`${c.code} · ${DM.esc(Shell.cityName(c))}`, `${DM.int(c.lamps)} lights${s.fault ? ` · <span class="slat bad">${s.fault} faults</span>` : ""}`); }).join("")}</div>`;
  }
  function cityCard(city) {
    const s = D.citySummary(city.id), total = s.ac + s.solar + s.ccms;
    return `<header class="dc-head"><div class="dc-title"><b>${DM.esc(city.name)} <span class="hi">${city.hi}</span></b><span>${city.state} · click to open the city</span></div></header>
      <div class="dc-rows">${row("Street lights", DM.int(city.lamps) + " <small>in contract</small>")}${row("CCMS panels", DM.int(city.panels))}${row("Plotted (demo)", `${DM.int(total)} devices`)}${row("Open faults", s.fault ? `<span class="slat bad">${s.fault}</span>` : "0")}${row("Not reporting", s.nocomm)}</div>`;
  }

  /* ======================================================================
     Side panel: summary + fault work-list
     ====================================================================== */
  function renderSide() {
    const z = eng ? eng.getZoom() : 0, list = z < CITY_ZOOM ? D.all.filter((d) => state.types[d.type]) : visible;
    const c = countStatus(list), t = { ac: 0, solar: 0, ccms: 0 };
    list.forEach((d) => t[d.type]++);
    $("#sideSum").innerHTML = `<div class="ss-h"><span class="subtle">${DM.t("inView")}</span><b>${DM.int(list.length)}</b></div>
      <div class="ss-grid">${STATUSES.map((k) => `<span class="ss s-${k}"><i class="dot s-${k}"></i>${DM.t(ST_KEY[k])}<b>${DM.int(c[k])}</b></span>`).join("")}</div>`;
    updateChipCounts(list);

    // faults: lamps fed by a faulty panel are grouped under the panel's own fault
    const items = list.filter((d) => d.s.status === "fault" && D.effectiveFault(d) && !D.effectiveFault(d).derived)
      .map((d) => ({ d, f: D.effectiveFault(d) }))
      .sort((a, b) => SEV_RANK[a.f.sev] - SEV_RANK[b.f.sev] || a.f.due - b.f.due);
    $("#faultCount").textContent = items.length ? "(" + items.length + ")" : "";
    const bell = $("#bellCount"); bell.textContent = items.length > 99 ? "99+" : items.length; bell.dataset.count = items.length;
    $("#faultList").innerHTML = items.length ? items.slice(0, 120).map(({ d, f }) => {
      const s = sla(f), affected = d.type === "ccms" && (f.code === "TRIP" || f.code === "EARTH" || f.code === "PHASE") ? ` · affects ${d.lamps.filter((id) => D.byId(id).s.derived).length} lamps` : "";
      return `<li><button class="fi${state.pinned === d.id ? " sel" : ""}" data-go="${d.id}">${sym(d.type, "fault")}<span class="fi-t"><b>${d.id}</b><span>${DM.esc(f.label)}${affected}</span><small>${DM.esc(d.road)} · ${Shell.cityName(cityOf(d))} · ${dur(Date.now() - f.since)} ago</small></span><span class="fi-r"><span class="sev ${f.sev}">${f.sev}</span><span class="slat ${s.cls}">${s.short}</span></span></button></li>`;
    }).join("") : `<li class="empty">${DM.icon("check")}<span>${DM.t("noFaultsHere")}</span></li>`;
  }

  /* ======================================================================
     Toolbar: filters, view mode, search, legend
     ====================================================================== */
  function buildChips() {
    $("#typeChips").innerHTML = Object.keys(TYPES).map((k) =>
      `<button class="fchip" data-type="${k}" aria-pressed="${state.types[k]}">${sym(k, "on", "sm")}<span>${DM.t(TYPES[k])}</span><span class="n" data-n="${k}"></span></button>`).join("");
    $("#statusChips").innerHTML = STATUSES.map((k) =>
      `<button class="fchip" data-status="${k}" aria-pressed="${state.statuses[k]}"><i class="dot s-${k}"></i><span>${DM.t(ST_KEY[k])}</span></button>`).join("");
    $$("#viewSeg button").forEach((b) => b.setAttribute("aria-checked", b.dataset.view === state.view));
  }
  function updateChipCounts(list) {
    const t = { ac: 0, solar: 0, ccms: 0 };
    (eng && eng.getZoom() < CITY_ZOOM ? D.all : list).forEach((d) => t[d.type]++);
    Object.keys(t).forEach((k) => { const n = $(`[data-n="${k}"]`); if (n) n.textContent = DM.int(t[k]); });
  }
  function buildLegend() {
    $("#legendBox").innerHTML = `
      <div class="lg-h"><b>${DM.t("legend")}</b><button class="dc-x" id="lgClose" aria-label="Hide legend">${DM.icon("close", "icon icon-sm")}</button></div>
      <p class="lg-t">${DM.t("lgShape")}</p>
      <ul><li>${sym("ac", "on", "sm")}<span>${DM.t("tAc")} <small>IEC 60617 lamp</small></span></li>
          <li>${sym("solar", "on", "sm")}<span>${DM.t("tSolar")} <small>lamp + PV module</small></span></li>
          <li>${sym("ccms", "on", "sm")}<span>${DM.t("tCcms")} <small>distribution board</small></span></li></ul>
      <p class="lg-t">${DM.t("lgColour")}</p>
      <ul class="lg-st">${STATUSES.map((k) => `<li><i class="dot s-${k}"></i>${DM.t(ST_KEY[k])}</li>`).join("")}</ul>
      <p class="lg-t">Circuit — hover a CCMS or lamp</p>
      <ul><li><i class="wire"></i><span>Feeder cable, pole to pole</span></li></ul>
      <ul class="lg-st lg-ph"><li><i class="dot ph-R"></i>R</li><li><i class="dot ph-Y"></i>Y</li><li><i class="dot ph-B"></i>B phase</li></ul>`;
    $("#lgClose").addEventListener("click", () => setLegend(false));
  }
  function setLegend(open) {
    $("#legendBox").hidden = !open; $("#lgBtn").setAttribute("aria-expanded", open);
    localStorage.setItem("dm_maplegend", open ? "1" : "0");
  }

  let suggIdx = -1, suggItems = [];
  function renderSugg(q) {
    const ul = $("#searchList"), inp = $("#mapSearch");
    suggItems = D.search(q, 8); suggIdx = -1;
    if (!suggItems.length) {
      const typed = q.trim().length >= 2;
      ul.innerHTML = typed ? `<li class="none">No match</li>` : "";
      ul.hidden = !typed; inp.setAttribute("aria-expanded", String(typed));
      return;
    }
    ul.innerHTML = suggItems.map((d, i) => `<li role="option" id="sg${i}" data-go="${d.id}">${sym(d.type, d.s.status, "sm")}<span><b>${d.id}</b><small>${DM.esc(d.road)} · ${Shell.cityName(cityOf(d))}${d.fault ? " · " + d.fault.ticket : ""}</small></span></li>`).join("");
    ul.hidden = false; inp.setAttribute("aria-expanded", "true");
  }

  /* ======================================================================
     Navigation helpers
     ====================================================================== */
  function cityBounds(id) {
    const ds = D.forCity(id); let s = 90, w = 180, n = -90, e = -180;
    ds.forEach((d) => { s = Math.min(s, d.lat); n = Math.max(n, d.lat); w = Math.min(w, d.lng); e = Math.max(e, d.lng); });
    return { s, w, n, e };
  }
  function fitSelection() { if (state.city === "all") eng.fitBounds(groupBounds(C.cities), FIT); else eng.fitBounds(cityBounds(state.city), FIT); }
  function selectCity(id, fly = true) {
    state.city = id; Shell.setCity(id);
    Shell.renderAstroStrip(new Date(), id);
    if (fly) fitSelection();
  }
  function focusDevice(id) {
    const d = D.byId(id); if (!d) return;
    if (state.city !== d.city) selectCity(d.city, false);
    if (!state.types[d.type]) { state.types[d.type] = true; buildChips(); }
    if (!state.statuses[d.s.status]) { state.statuses[d.s.status] = true; buildChips(); }
    pendingPin = id;
    const z = Math.max(18, eng.getZoom());
    eng.setView(d.lat, d.lng, z);
    setTimeout(() => { if (pendingPin === id) { pendingPin = null; render(); openCard(id, true); } }, 1100);
  }

  /* ======================================================================
     Events
     ====================================================================== */
  function bindLayer() {
    const layer = eng.layer;
    layer.addEventListener("pointerover", (e) => {
      if (e.pointerType !== "mouse") return;
      const t = e.target.closest(".mk, .cl, .cb"); if (!t) return;
      const target = t.dataset.id || (t.dataset.cl != null ? "cl:" + t.dataset.cl : "cg:" + t.dataset.cg);
      if (state.hover === target) { clearTimeout(hideTimer); return; }
      openCard(target, false);
    });
    layer.addEventListener("pointerout", (e) => {
      if (e.pointerType !== "mouse") return;
      const t = e.target.closest(".mk, .cl, .cb"); if (!t || (e.relatedTarget && t.contains(e.relatedTarget))) return;
      scheduleHide();
    });
    layer.addEventListener("click", (e) => {
      const t = e.target.closest(".mk, .cl, .cb"); if (!t) return;
      e.stopPropagation();
      if (t.dataset.id) openCard(t.dataset.id, true);
      else if (t.dataset.cl != null) {
        const g = clusters[+t.dataset.cl]; if (!g) return;
        let s = 90, w = 180, n = -90, ea = -180;
        g.forEach((o) => { s = Math.min(s, o.d.lat); n = Math.max(n, o.d.lat); w = Math.min(w, o.d.lng); ea = Math.max(ea, o.d.lng); });
        state.hover = null; renderCard();
        if (n - s < 0.0004 && ea - w < 0.0004) eng.setView((s + n) / 2, (w + ea) / 2, eng.getZoom() + 2);
        else eng.fitBounds({ s, w, n, e: ea }, FIT);
      } else if (t.dataset.cg != null) {
        const g = cityGroups[+t.dataset.cg]; if (!g) return;
        state.hover = null; renderCard();
        if (g.cities.length === 1) selectCity(g.cities[0].id); else eng.fitBounds(groupBounds(g.cities), FIT);
      }
    });
  }

  function bindUI() {
    const el = card();
    el.addEventListener("pointerenter", () => clearTimeout(hideTimer));
    el.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && state.hover) scheduleHide(); });
    el.addEventListener("click", (e) => {
      const go = e.target.closest("[data-go]"); if (go) { focusDevice(go.dataset.go); return; }
      const a = e.target.closest("[data-act]"); if (!a) return;
      const id = state.pinned || state.hover, d = D.byId(id);
      const act = a.dataset.act;
      if (act === "close") closeCard();
      else if (act === "copy" && d) copy(d.id, "Device ID copied");
      else if (act === "link" && d) { const u = new URL(location.href); u.search = "?d=" + d.id; copy(u.href, "Link copied — opens this device"); }
      else if (act === "report" && d) {
        const r = DMTickets.report(d.id);
        DM.toast(r.error ? { title: r.error, type: "warn" } : { title: DM.t("reportedOk"), body: `${r.ticket.id} · ${d.id}`, type: "good", timeout: 6000 });
      }
      else if (act === "ticket" && d) location.href = "tickets.html?new=" + encodeURIComponent(d.id);
      else if (act === "escalate" && d) {
        const t = DMTickets.openFor(d.id), r = t && DMTickets.act("escalate", [t.id], { note: "From the Live Map" });
        DM.toast(r && r.done.length ? { title: `Escalated to the ${DMTickets.ESC[t.esc]}`, body: `${t.id} · ${d.id}`, type: "warn" } : { title: "Not escalated", body: t ? `${t.id} ${r.skipped[0].why}` : "No open ticket on this device", type: "info" });
      }
    });

    $("#faultList").addEventListener("click", (e) => { const b = e.target.closest("[data-go]"); if (b) focusDevice(b.dataset.go); });
    $("#typeChips").addEventListener("click", (e) => { const b = e.target.closest("[data-type]"); if (!b) return; state.types[b.dataset.type] = !state.types[b.dataset.type]; b.setAttribute("aria-pressed", state.types[b.dataset.type]); render(); });
    $("#statusChips").addEventListener("click", (e) => { const b = e.target.closest("[data-status]"); if (!b) return; state.statuses[b.dataset.status] = !state.statuses[b.dataset.status]; b.setAttribute("aria-pressed", state.statuses[b.dataset.status]); render(); });
    $("#viewSeg").addEventListener("click", (e) => {
      const b = e.target.closest("[data-view]"); if (!b) return;
      state.view = b.dataset.view; localStorage.setItem("dm_mapview", state.view);
      $$("#viewSeg button").forEach((x) => x.setAttribute("aria-checked", x === b)); renderCard();
    });

    const inp = $("#mapSearch"), ul = $("#searchList");
    inp.addEventListener("input", () => renderSugg(inp.value));
    inp.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault(); if (!suggItems.length) return;
        suggIdx = (suggIdx + (e.key === "ArrowDown" ? 1 : -1) + suggItems.length) % suggItems.length;
        $$("li", ul).forEach((li, i) => li.classList.toggle("act", i === suggIdx));
        inp.setAttribute("aria-activedescendant", "sg" + suggIdx);
      } else if (e.key === "Enter") {
        const d = suggItems[Math.max(0, suggIdx)]; if (d) { ul.hidden = true; inp.blur(); focusDevice(d.id); }
      } else if (e.key === "Escape") { ul.hidden = true; }
    });
    ul.addEventListener("mousedown", (e) => { const li = e.target.closest("[data-go]"); if (li) { e.preventDefault(); ul.hidden = true; inp.value = li.dataset.go; focusDevice(li.dataset.go); } });
    inp.addEventListener("blur", () => setTimeout(() => (ul.hidden = true), 150));

    $("#fitBtn").addEventListener("click", fitSelection);
    $("#lgBtn").addEventListener("click", () => setLegend($("#legendBox").hidden));
    $("#locBtn").addEventListener("click", () => {
      if (!navigator.geolocation) return DM.toast({ title: "Location not available", type: "warn" });
      navigator.geolocation.getCurrentPosition(
        (p) => { state.me = { lat: p.coords.latitude, lng: p.coords.longitude }; eng.setView(state.me.lat, state.me.lng, 16); render(); },
        () => DM.toast({ title: "Location not shared", body: "Allow location access in the browser to centre the map on you.", type: "warn" }),
        { enableHighAccuracy: true, timeout: 10000 });
    });
    $("#satBtn").addEventListener("click", () => {
      const on = $("#satBtn").getAttribute("aria-pressed") !== "true";
      $("#satBtn").setAttribute("aria-pressed", on); eng.satellite && eng.satellite(on);
    });
    $("#fsBtn").addEventListener("click", () => {
      const w = $("#mapWrap");
      if (document.fullscreenElement) document.exitFullscreen(); else if (w.requestFullscreen) w.requestFullscreen();
    });
    document.addEventListener("fullscreenchange", () => {
      $("#fsBtn use").setAttribute("href", document.fullscreenElement ? "#i-shrink" : "#i-expand");
      setTimeout(() => { eng.resize(); render(); }, 120);
    });
    $("#bellBtn").addEventListener("click", () => {
      const side = $(".map-side"); side.scrollIntoView({ behavior: "smooth", block: "nearest" });
      side.animate([{ boxShadow: "0 0 0 3px var(--primary)" }, { boxShadow: "0 0 0 0 transparent" }], 1400);
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && (state.pinned || state.hover)) closeCard(); });
    document.addEventListener("dm:theme", () => eng && eng.setTheme(isDark()));
    let rz; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { if (eng) { eng.resize(); positionCard(); } }, 80); }).observe($("#mapWrap"));
  }

  async function copy(text, msg) {
    try { await navigator.clipboard.writeText(text); DM.toast({ title: msg, body: text, type: "good", timeout: 2500 }); }
    catch { DM.toast({ title: "Copy this", body: text, type: "info", timeout: 6000 }); }
  }

  /* ======================================================================
     Boot
     ====================================================================== */
  async function initMap() {
    const deep = new URLSearchParams(location.search).get("d"), dd = deep && D.byId(deep);
    if (dd && state.city !== "all" && state.city !== dd.city) state.city = dd.city;
    const start = dd ? { lat: dd.lat, lng: dd.lng, zoom: 18 } : state.city === "all" ? { lat: 22.6, lng: 79.5, zoom: 5 } : { lat: Shell.cityById[state.city].lat, lng: Shell.cityById[state.city].lng, zoom: 13 };
    try {
      eng = await DMMap.create($("#map"), { ...start, dark: isDark() });
    } catch (err) {
      $("#mapLoading").innerHTML = `${DM.icon("alert")} Map could not load (${DM.esc(err.message)}). Check the internet connection.`;
      return;
    }
    $("#mapLoading").remove();
    $("#engineChip").innerHTML = DM.icon("map", "icon icon-sm") + eng.label;
    if (eng.fellBack) DM.toast({ title: "Using OpenStreetMap", body: "Google Maps could not load (" + eng.fellBack + ").", type: "warn", timeout: 6000 });
    $("#satBtn").hidden = !eng.satellite;
    eng.layer.innerHTML = `<svg class="wires" width="1" height="1" aria-hidden="true"></svg><div class="mks"></div>`;
    wiresEl = eng.layer.querySelector(".wires"); marksEl = eng.layer.querySelector(".mks");
    bindLayer();
    eng.on("redraw", render);
    eng.on("moveend", () => { render(); if (pendingPin) { const id = pendingPin; pendingPin = null; openCard(id, true); } });
    eng.on("move", positionCard);
    eng.on("movestart", () => { if (state.hover) { state.hover = null; renderCard(); } });
    eng.on("click", () => { if (state.pinned || state.hover) closeCard(); });
    document.addEventListener("dm:map-auth-failed", () => DM.toast({ title: "Google Maps key rejected", body: "Check the key and its allowed websites in Google Cloud. Set maps.provider to \"osm\" to use the free map.", type: "bad", timeout: 9000 }));
    if (!dd) fitSelection();
    render();
    if (dd) setTimeout(() => openCard(dd.id, true), 250);
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.body.insertAdjacentHTML("afterbegin", SPRITE);
    DM.applyI18n();
    Shell.renderStatic();
    $("#fVer").textContent = C.platform.version;
    Shell.renderAstroStrip(new Date(), state.city);
    buildChips(); buildLegend();
    setLegend(localStorage.getItem("dm_maplegend") ? localStorage.getItem("dm_maplegend") === "1" : innerWidth > 900);
    Shell.bind({
      onCity: (id) => selectCity(id),
      onLang: () => { buildChips(); buildLegend(); setLegend(!$("#legendBox").hidden); Shell.renderAstroStrip(new Date(), state.city); render(); renderCard(); }
    });
    bindUI();
    $("#synced").textContent = DM.time(new Date());
    initMap();

    setInterval(() => {                     // live telemetry (demo)
      D.tick(new Date());
      if (eng) { render(); if (cardTarget()) renderCard(); }
      $("#synced").textContent = DM.time(new Date());
    }, 5000);
    let lastMin = Math.floor(Date.now() / 60000);
    setInterval(() => { const m = Math.floor(Date.now() / 60000); if (m !== lastMin) { lastMin = m; Shell.renderAstroStrip(new Date(), state.city); } }, 5000);
  });
})();
