/* ==========================================================================
   Deepmarg — demo device inventory, placed by latitude / longitude.
   Each city gets CCMS panels with AC LED lamps strung along roads, plus
   stand-alone solar street lights in parks and on the outskirts.
   Generation is deterministic (same IDs and positions on every load) so
   deep links keep working. Live status is simulated from the astro schedule.

   ► Real data later: replace generate() / evaluate() with calls to the
     vendor API and map its fields onto the same device shape.
   ========================================================================== */
(function () {
  "use strict";
  const C = window.DM_CONFIG, A = window.DMAstro, B = C.business;

  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const hash = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const pad = (n, w) => String(n).padStart(w, "0");
  const M_PER_DEG = 111320;
  const offset = (lat, lng, north, east) => [lat + north / M_PER_DEG, lng + east / (M_PER_DEG * Math.cos((lat * Math.PI) / 180))];
  const overlap = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c));

  const ROADS = ["MG Road", "Station Road", "Ring Road", "Link Road", "Nehru Marg", "Gandhi Chowk Road", "Shivaji Path", "Tilak Road",
    "Sector 4 Main Road", "Market Road", "Hospital Road", "College Road", "Temple Street", "Lake View Road", "Bypass Road",
    "Industrial Estate Road", "Ambedkar Marg", "Subhash Road", "Airport Road", "Court Road", "Canal Road", "Ganesh Peth Lane"];
  const SITES = ["City Park", "Lake Promenade", "Village Approach Road", "Bus Depot Yard", "Sports Complex", "Garden Walkway",
    "Riverfront Path", "Smart Bus Stop Cluster", "Housing Colony Lane", "Highway Underpass"];

  /* Fault catalogue — severity drives the repair SLA (hours) */
  const SLA_H = { critical: 4, major: 12, minor: 24 };
  const FAULTS = {
    ac: [
      { code: "LAMP_FAIL", label: "Lamp not glowing (no current)", sev: "minor" },
      { code: "DRIVER", label: "LED driver failure", sev: "minor" },
      { code: "DAY_BURN", label: "Day burning (ON in daylight)", sev: "major" },
      { code: "LOW_V", label: "Low supply voltage at lamp", sev: "minor" },
      { code: "CABLE", label: "Cable cut / theft suspected", sev: "critical" },
      { code: "POLE", label: "Pole damaged (reported)", sev: "major" }
    ],
    solar: [
      { code: "BAT_LOW", label: "Battery deep discharge", sev: "minor" },
      { code: "PV_CHG", label: "Panel not charging (dust / shade)", sev: "minor" },
      { code: "BAT_THEFT", label: "Battery missing — theft suspected", sev: "critical" },
      { code: "CTRL", label: "Charge controller failure", sev: "major" }
    ],
    ccms: [
      { code: "TRIP", label: "Feeder tripped (MCB / ELCB)", sev: "critical" },
      { code: "PHASE", label: "Y-phase supply failure", sev: "major" },
      { code: "DOOR", label: "Panel door open — tamper alert", sev: "major" },
      { code: "EARTH", label: "Earth leakage above limit", sev: "critical" }
    ]
  };
  const CREWS = ["Crew A", "Crew B", "Crew C", "Crew D", "Crew E"];
  const TICKET_STATES = ["Assigned", "Crew en route", "Crew on site", "Awaiting spares"];

  let ticketNo = 4100;
  function makeFault(def, r, now, ageMaxH, cityCode) {
    const since = now - r() * Math.min(ageMaxH, SLA_H[def.sev] * 1.3) * 3600e3;   // most open faults are still inside their SLA
    return {
      ...def, since, due: since + SLA_H[def.sev] * 3600e3,
      ticket: `TKT-${cityCode}-${++ticketNo}`,
      crew: `${CREWS[Math.floor(r() * CREWS.length)]} · ${cityCode}`,
      state: TICKET_STATES[Math.floor(r() * TICKET_STATES.length)]
    };
  }

  const all = [], byId = Object.create(null), byCity = Object.create(null);

  function generate(city) {
    const r = mulberry32(hash(city.id + "-v1"));
    const pick = (a) => a[Math.floor(r() * a.length)];
    const now = Date.now(), list = [];
    const yearsAgo = (min, max) => now - (min + r() * (max - min)) * 365.25 * 864e5;
    const nPanels = 26 + Math.floor(r() * 8);
    let sl = 0, ssl = 0;

    for (let p = 0; p < nPanels; p++) {
      const ang = r() * 2 * Math.PI, dist = Math.sqrt(r()) * 4200;
      const [plat, plng] = offset(city.lat, city.lng, Math.cos(ang) * dist, Math.sin(ang) * dist);
      const zone = 1 + Math.floor((ang / (2 * Math.PI)) * 6), ward = 1 + Math.floor(r() * 64);
      const installed = yearsAgo(0.5, 4.5);
      const panel = {
        id: `${city.code}-CCMS-${pad(p + 1, 4)}`, type: "ccms", city: city.id, lat: plat, lng: plng, zone, ward,
        road: pick(ROADS), lamps: [], kva: pick([10, 15, 20, 25]), mode: r() < 0.88 ? "Astro timer" : "Photocell",
        net: pick(["4G", "4G", "NB-IoT", "GPRS"]), rssi: -(62 + Math.floor(r() * 34)), firmware: "CCMS-FW 3." + Math.floor(r() * 9),
        installed, warranty: installed + 7 * 365.25 * 864e5, lastMaint: now - r() * 120 * 864e5, s: {}
      };
      if (r() < 0.045) panel.fault = makeFault(pick(FAULTS.ccms), r, now, 9, city.code);
      if (r() < 0.03) panel.offline = now - r() * 20 * 3600e3;
      list.push(panel);

      const nRoads = 2 + Math.floor(r() * 2);
      for (let k = 0; k < nRoads; k++) {
        const bearing = r() * 2 * Math.PI, n = 7 + Math.floor(r() * 11), road = pick(ROADS), spacing = 30 + r() * 10, bend = (r() - 0.5) * 0.04;
        for (let i = 1; i <= n; i++) {
          const b = bearing + i * bend, d = i * spacing + 14;   // first pole ≥ 44 m from the panel
          const [lat, lng] = offset(plat, plng, Math.cos(b) * d, Math.sin(b) * d);
          const inst = installed + r() * 90 * 864e5, watt = pick([45, 70, 70, 70, 90, 120]);
          const lamp = {
            id: `${city.code}-SL-${pad(++sl, 6)}`, type: "ac", city: city.id, lat, lng, zone, ward, road,
            pole: `P-${pad(p + 1, 3)}/${pad(k * 20 + i, 2)}`, ccms: panel.id, feeder: k + 1, seq: i, phase: "RYB"[(i - 1) % 3], watt,
            legacyWatt: watt <= 45 ? 100 : watt <= 70 ? 150 : watt <= 90 ? 250 : 250, node: "RF mesh node",
            installed: inst, warranty: inst + 5 * 365.25 * 864e5, lastMaint: now - r() * 200 * 864e5,
            burnHrsBase: Math.round(((now - inst) / 864e5) * 11.6), uptime30: 99.1 + r() * 0.9, s: {}
          };
          const x = r();
          if (x < 0.026) lamp.fault = makeFault(pick(FAULTS.ac), r, now, 30, city.code);
          else if (x < 0.036) lamp.offline = now - r() * 26 * 3600e3;
          if (lamp.fault) lamp.uptime30 -= 1.5 + r() * 4;
          panel.lamps.push(lamp.id);
          list.push(lamp);
        }
      }
    }

    const nSites = 6 + Math.floor(r() * 4);
    for (let c = 0; c < nSites; c++) {
      const ang = r() * 2 * Math.PI, dist = 2400 + r() * 3800;
      const [clat, clng] = offset(city.lat, city.lng, Math.cos(ang) * dist, Math.sin(ang) * dist);
      const site = pick(SITES), n = 8 + Math.floor(r() * 9), rad = Math.max(60, n * 7) + r() * 60, ward = 1 + Math.floor(r() * 64);   // ≥ ~40 m between poles
      const gw = `${city.code}-GW-${pad(c + 1, 3)}`, comm = pick(["LoRaWAN", "GSM"]), installed = yearsAgo(0.3, 3.5);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI, rr = rad * (0.85 + r() * 0.3);
        const [lat, lng] = offset(clat, clng, Math.cos(a) * rr, Math.sin(a) * rr);
        const watt = pick([20, 30, 30, 40]);
        const d = {
          id: `${city.code}-SSL-${pad(++ssl, 5)}`, type: "solar", city: city.id, lat, lng, zone: 1 + Math.floor((ang / (2 * Math.PI)) * 6), ward,
          road: site, site, gateway: gw, comm, watt, legacyWatt: watt * 2.2, pvWp: watt * 3, batAh: watt <= 20 ? 40 : watt <= 30 ? 60 : 80,
          batHealth: Math.round(97 - ((now - installed) / 864e5 / 365) * 6 - r() * 4),
          s0: 30 + r() * 30, charge: 7 + r() * 5, discharge: 2.6 + r() * 1.6,
          installed, warranty: installed + 5 * 365.25 * 864e5, lastMaint: now - r() * 160 * 864e5,
          burnHrsBase: Math.round(((now - installed) / 864e5) * 11.6), uptime30: 98.8 + r() * 1.2, s: {}
        };
        const x = r();
        if (x < 0.045) { d.fault = makeFault(pick(FAULTS.solar), r, now, 40, city.code); d.uptime30 -= 2 + r() * 5; }
        else if (x < 0.065) d.offline = now - r() * 30 * 3600e3;
        if (d.fault && d.fault.code === "BAT_LOW") d.s0 = 4 + r() * 6;
        if (d.fault && d.fault.code === "PV_CHG") d.charge = 0.6;
        list.push(d);
      }
    }
    list.forEach((d) => { byId[d.id] = d; all.push(d); });
    byCity[city.id] = list;
  }
  C.cities.forEach(generate);

  /* ---------------- Live status, derived from the astro schedule ---------------- */
  const istH = (d) => DM.istHour(d);
  function evaluate(now) {
    const nowMs = +now;
    C.cities.forEach((city) => {
      const s = A.lightSchedule(now, city.lat, city.lng, C.astro), h = istH(now);
      const onH = istH(s.lightsOn), offH = istH(s.lightsOffToday), riseH = istH(s.sunrise), setH = istH(s.sunset);
      const dimWin = h >= 23 || h < 5, dimF = 1 - B.midnightDimPercent / 100;
      const burned = Math.min(h, offH) + Math.max(0, h - onH);
      const dimBurned = overlap(0, h, 0, Math.min(5, offH)) + overlap(0, h, 23, 24);
      const ctx = { sched: s, night: s.isNight, dimWin, burned, dimBurned, h, riseH, setH, dayLen: s.dayLength };
      byCity[city.id].forEach((d) => { if (d.type === "ccms") evalPanel(d, ctx, nowMs); });
      byCity[city.id].forEach((d) => { if (d.type === "ac") evalLamp(d, ctx, nowMs, dimF); else if (d.type === "solar") evalSolar(d, ctx, nowMs, dimF); });
      byCity[city.id].forEach((d) => { if (d.type === "ccms") panelLoad(d, ctx); });
    });
  }

  function evalPanel(p, x, now) {
    const s = p.s, f = p.fault;
    s.contactor = x.night && !(f && (f.code === "TRIP" || f.code === "EARTH"));
    s.supplyOk = !(f && (f.code === "TRIP" || f.code === "EARTH"));
    s.door = f && f.code === "DOOR" ? "OPEN" : "Closed";
    const v = () => 229 + Math.random() * 10;
    s.vR = v(); s.vY = f && f.code === "PHASE" ? 0 : v(); s.vB = v();
    s.earth = f && f.code === "EARTH" ? 38 + Math.random() * 20 : 3 + Math.random() * 6;
    s.lastComm = p.offline ? p.offline : now - (5 + Math.random() * 50) * 1000;
    s.status = p.offline ? "nocomm" : f ? "fault" : x.night ? "on" : "off";
  }

  function evalLamp(d, x, now, dimF) {
    const s = d.s, p = byId[d.ccms], pf = p.fault;
    s.derived = null;
    if (pf && (pf.code === "TRIP" || pf.code === "EARTH")) s.derived = { ...pf, label: "No supply — " + pf.label.toLowerCase() + " at " + p.id, derived: true };
    else if (pf && pf.code === "PHASE" && d.phase === "Y") s.derived = { ...pf, label: "No supply — Y-phase failure at " + p.id, derived: true };
    const fault = d.fault || s.derived;
    const unreachable = d.offline || p.offline;
    s.lastComm = d.offline ? d.offline : p.offline ? p.offline : now - (8 + Math.random() * 110) * 1000;
    const burning = fault ? fault.code === "DAY_BURN" : x.night;
    s.status = unreachable ? "nocomm" : fault ? "fault" : x.night ? (x.dimWin ? "dim" : "on") : "off";
    s.level = s.status === "dim" ? Math.round(dimF * 100) : burning && s.status !== "nocomm" ? 100 : 0;
    s.v = s.level ? (d.phase === "R" ? p.s.vR : d.phase === "Y" ? p.s.vY : p.s.vB) - 2 - Math.random() * 4 : 0;
    s.w = s.level ? d.watt * (s.level / 100) * (0.97 + Math.random() * 0.05) : 0;
    s.pf = s.level ? 0.95 + Math.random() * 0.04 : 0;
    s.i = s.level && s.v ? s.w / (s.v * s.pf) : 0;
    const ok = !fault || fault.code === "DAY_BURN";
    s.kwh = ok ? (d.watt / 1000) * (x.burned - x.dimBurned * (1 - dimF)) : (d.watt / 1000) * Math.max(0, x.burned - (now - fault.since) / 3600e3);
    s.kwh = Math.max(0, s.kwh);
    s.legacyKwh = (d.legacyWatt / 1000) * x.burned;
    s.burnHrs = d.burnHrsBase + x.burned;
    s.lifeUsed = Math.min(100, (s.burnHrs / 50000) * 100);
  }

  function evalSolar(d, x, now, dimF) {
    const s = d.s, f = d.fault;
    let soc;
    const sinceRise = x.h - x.riseH, sinceSet = x.h >= x.setH ? x.h - x.setH : x.h + 24 - x.setH;
    if (!x.night && sinceRise >= 0 && x.h <= x.setH) soc = Math.min(100, d.s0 + sinceRise * d.charge);
    else soc = Math.max(3, Math.min(100, d.s0 + x.dayLen * d.charge) - sinceSet * d.discharge);
    if (f && f.code === "BAT_THEFT") soc = 0;
    s.soc = soc;
    const sun = !x.night && x.h > x.riseH && x.h < x.setH ? Math.sin((Math.PI * (x.h - x.riseH)) / x.dayLen) : 0;
    const pvOk = !(f && (f.code === "PV_CHG" || f.code === "CTRL" || f.code === "BAT_THEFT"));
    s.pvW = d.pvWp * 0.72 * sun * (pvOk ? 1 : 0.04);
    const elapsedSun = Math.max(0, Math.min(x.h, x.setH) - x.riseH);
    s.genWh = d.pvWp * 0.72 * (x.dayLen / Math.PI) * (1 - Math.cos((Math.PI * elapsedSun) / x.dayLen)) * (pvOk ? 1 : 0.04);
    const usableWh = (soc / 100) * d.batAh * 12.8 * 0.85 * (d.batHealth / 100);
    s.autonomy = usableWh / (d.watt * 0.8 * 11.5);
    s.lastComm = d.offline ? d.offline : now - (20 + Math.random() * 280) * 1000;
    const dark = soc < 6 && x.night;
    s.status = d.offline ? "nocomm" : f || dark ? "fault" : x.night ? (x.dimWin ? "dim" : "on") : "off";
    if (dark && !f) s.derived = { code: "BAT_EMPTY", label: "Battery empty — light switched off", sev: "minor", since: now - 3600e3, due: now + 20 * 3600e3, derived: true };
    else s.derived = null;
    s.level = s.status === "dim" ? Math.round(dimF * 100) : s.status === "on" ? 100 : 0;
    s.w = (d.watt * s.level) / 100;
    s.kwh = (d.watt / 1000) * Math.max(0, x.burned - x.dimBurned * (1 - dimF)) * (s.status === "fault" ? 0.3 : 1);
    s.legacyKwh = (d.legacyWatt / 1000) * x.burned;
    s.burnHrs = d.burnHrsBase + x.burned;
  }

  function panelLoad(p, x) {
    const s = p.s, cnt = { on: 0, dim: 0, off: 0, fault: 0, nocomm: 0 };
    const ph = { R: 0, Y: 0, B: 0 };
    let kwh = 0, legacy = 0;
    p.lamps.forEach((id) => {
      const l = byId[id]; cnt[l.s.status]++; ph[l.phase] += l.s.w || 0; kwh += l.s.kwh; legacy += l.s.legacyKwh;
    });
    s.counts = cnt; s.kwh = kwh; s.legacyKwh = legacy;
    s.pf = s.contactor ? 0.93 + Math.random() * 0.05 : 0;
    s.iR = s.vR && ph.R ? ph.R / (s.vR * (s.pf || 1)) : 0.1;
    s.iY = s.vY && ph.Y ? ph.Y / (s.vY * (s.pf || 1)) : s.vY ? 0.1 : 0;
    s.iB = s.vB && ph.B ? ph.B / (s.vB * (s.pf || 1)) : 0.1;
    s.kw = (ph.R + ph.Y + ph.B) / 1000;
    s.working = p.lamps.length - cnt.fault - cnt.nocomm;
  }

  /* ---------------- Random live events (demo) ---------------- */
  function tick(now, rate = 0.18) {
    const nowMs = +now;
    C.cities.forEach((city) => {
      const list = byCity[city.id];
      if (Math.random() < rate) {               // a new fault somewhere
        const d = list[Math.floor(Math.random() * list.length)];
        if (d.type !== "ccms" && !d.fault && !d.offline) {
          const defs = FAULTS[d.type].filter((f) => f.code !== "BAT_THEFT" && f.code !== "CABLE");
          d.fault = makeFault(defs[Math.floor(Math.random() * defs.length)], Math.random, nowMs, 0, city.code);
          d.fault.state = "New — awaiting assignment"; d.fault.isNew = true;
        }
      }
      if (Math.random() < rate) {               // a crew fixes one
        const open = list.filter((d) => d.fault && !d.fault.held && d.type !== "ccms" && nowMs - d.fault.since > 20 * 60e3);
        const d = open[Math.floor(Math.random() * open.length)];
        if (d) { d.fault = null; d.restored = nowMs; }
      }
    });
    evaluate(now);
  }

  evaluate(new Date());

  /* ---------------- Queries ---------------- */
  function effectiveFault(d) { return d.fault || d.s.derived || null; }
  function search(q, limit = 8) {
    q = q.trim().toLowerCase(); if (q.length < 2) return [];
    const out = [];
    for (const d of all) {
      const f = d.fault;
      if (d.id.toLowerCase().includes(q) || (d.pole && d.pole.toLowerCase().includes(q)) || d.road.toLowerCase().includes(q) ||
          (f && f.ticket.toLowerCase().includes(q))) { out.push(d); if (out.length >= limit) break; }
    }
    return out;
  }

  window.DMDevices = {
    all, byId: (id) => byId[id], add: (d) => { byId[d.id] = d; }, forCity: (id) => byCity[id] || [], evaluate, tick, search, effectiveFault, SLA_H, FAULTS,
    /* last ticket number used; pass a number to move it forward */
    ticketSeq: (n) => { if (n > ticketNo) ticketNo = n; return ticketNo; },
    citySummary(id) {
      const c = { on: 0, dim: 0, off: 0, fault: 0, nocomm: 0, ac: 0, solar: 0, ccms: 0 };
      (byCity[id] || []).forEach((d) => { c[d.type]++; c[d.s.status]++; });
      return c;
    }
  };
})();
