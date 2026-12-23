/* ==========================================================================
   Deepmarg — ticket engine (faults → tickets → verified repair).

   Status flow:
     new → assigned → progress ⇄ hold → resolved → closed      (reopen → assigned)

   · Every device fault from devices.js has exactly one ticket.
   · Tickets drive the devices: resolving one clears the fault on the Live Map
     and in the Assets register; reopening brings it back.
   · SLA clock: 4 h critical / 12 h major / 24 h minor. It stops only for hold
     reasons outside the contractor's control (power utility, access, weather).
   · Tickets changed by the user are kept in this browser (localStorage) with
     an activity log and undo. Untouched demo tickets are regenerated on load.

   ► Real data later: load tickets from the ticketing API and send act(),
     create() and comment() to it instead of localStorage.
   ========================================================================== */
(function () {
  "use strict";
  const C = window.DM_CONFIG, D = window.DMDevices, R = window.DMAssets;
  const KEY = "dm_tickets_v1", H = 3600e3, DAY = 864e5;
  const UNDO_KEEP = 15, LOG_KEEP = 120, MAX_PHOTOS = 4, REPEAT = 4;

  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const hash = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const cityById = Object.fromEntries(C.cities.map((c) => [c.id, c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));

  const STATUS = ["new", "assigned", "progress", "hold", "resolved", "closed"];
  const OPEN = ["new", "assigned", "progress", "hold"];
  const SEVS = ["critical", "major", "minor"];
  const SOURCES = ["telemetry", "citizen", "patrol", "manual"];
  const SLA_H = D.SLA_H;
  const statusLabel = (s) => ({ new: "New", assigned: "Assigned", progress: "In progress", hold: "On hold", resolved: "Resolved", closed: "Closed" }[s]);

  const HOLD = [      // pauses = the SLA clock stops
    { k: "spares", label: "Awaiting spares", pauses: false },
    { k: "crew", label: "Crew diverted to a higher priority", pauses: false },
    { k: "utility", label: "Power utility (DISCOM) supply outage", pauses: true },
    { k: "access", label: "Access blocked / police or road permission", pauses: true },
    { k: "weather", label: "Unsafe weather", pauses: true }
  ];
  const holdOf = (k) => HOLD.find((h) => h.k === k) || HOLD[0];
  const CANCEL = ["False alarm", "Duplicate ticket", "Raised by mistake", "Not a street-light issue"];

  /* Fault catalogue: device faults plus the ones people report */
  const extra = {
    ac: [{ code: "FLICKER", label: "Flickering light", sev: "minor" }, { code: "NOCOMM", label: "Not communicating", sev: "minor" }],
    solar: [{ code: "FLICKER", label: "Flickering light", sev: "minor" }, { code: "NOCOMM", label: "Not communicating", sev: "minor" }],
    ccms: [{ code: "NOCOMM", label: "Panel not communicating", sev: "major" }]
  };
  const CHECK = { code: "CHECK", label: "Reported problem — site check needed", sev: "minor" };
  const catalog = (type) => D.FAULTS[type].concat(extra[type], [CHECK]);
  /* code → likely causes, usual fix. Offered in the Resolve form. */
  const FIX = {
    LAMP_FAIL: [["LED module failed", "Loose connection in junction box", "Fuse / MCB blown at pole"], "LED luminaire replaced"],
    DRIVER: [["Surge damage", "Driver end of life", "Water ingress"], "LED driver replaced"],
    DAY_BURN: [["Contactor stuck closed", "Controller schedule lost", "Direct hooking of supply"], "Controller reset and schedule reloaded"],
    LOW_V: [["Undersized / joint-damaged cable", "Utility supply low", "Phase overload"], "Cable joint remade"],
    CABLE: [["Cable theft", "Cut by road digging", "Rodent damage"], "Cable section replaced and tested"],
    POLE: [["Vehicle impact", "Corrosion at base", "Storm damage"], "Pole straightened / replaced"],
    BAT_LOW: [["Battery aged", "Panel shaded", "Several cloudy days"], "Battery recharged and tested"],
    PV_CHG: [["Dust on panel", "Tree shade", "Loose MC4 connector"], "Panel cleaned / connector refitted"],
    BAT_THEFT: [["Theft", "Lock broken"], "Battery replaced, lock fitted, police informed"],
    CTRL: [["Surge damage", "Water ingress"], "Charge controller replaced"],
    TRIP: [["Overload", "Short circuit on feeder", "MCB / ELCB defective"], "Fault isolated, MCB reset"],
    PHASE: [["Utility phase missing", "Fuse blown at incomer"], "Incomer fuse replaced"],
    DOOR: [["Left open after maintenance", "Lock broken / tampering"], "Door closed and lock replaced"],
    EARTH: [["Cable insulation damaged", "Water in junction box"], "Leakage point repaired, IR test done"],
    FLICKER: [["Loose connection", "Driver failing"], "Connection tightened"],
    NOCOMM: [["SIM / network issue", "Node power lost", "Antenna damaged"], "Communication module reset"],
    CHECK: [["Confirmed and fixed on site", "Already working on arrival"], "Site inspected"]
  };
  const fixFor = (code) => FIX[code] || FIX.CHECK;

  /* ---------------- Store ---------------- */
  const list = [], byId = Object.create(null);
  const add = (t) => { if (!byId[t.id]) { list.push(t); byId[t.id] = t; } return byId[t.id]; };
  const drop = (id) => { const i = list.findIndex((t) => t.id === id); if (i >= 0) list.splice(i, 1); delete byId[id]; };
  const assetOf = (t) => R.byId(t.asset);
  const isOpen = (t) => OPEN.includes(t.status);
  const codeOf = (cityId) => cityById[cityId].code;
  const userName = () => (DM.session.get() || {}).name || "User";

  const empty = () => ({ t: {}, p: {}, log: [], seq: 0 });
  function read() {
    try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s && s.t && s.log) return Object.assign(empty(), s); } catch (e) { /* unreadable → start clean */ }
    return empty();
  }
  let state = read();
  /* Write only what changed on top of what is stored, so two open tabs don't wipe each other. */
  function save(ids, batch) {
    const s = read();
    ids.forEach((id) => { if (byId[id]) s.t[id] = byId[id]; else delete s.t[id]; if (state.p[id] && state.p[id].length) s.p[id] = state.p[id]; else delete s.p[id]; });
    if (batch) s.log.unshift(batch);
    s.seq = Math.max(s.seq, D.ticketSeq());
    s.log = s.log.slice(0, LOG_KEEP);
    s.log.forEach((b, i) => { if (i >= UNDO_KEEP) b.items.forEach((it) => delete it.before), (b.noUndo = true); });
    state = s;
    try { localStorage.setItem(KEY, JSON.stringify(s)); return true; }
    catch (e) {
      s.log.forEach((b, i) => { if (i > 0) { b.items.forEach((it) => delete it.before); b.noUndo = true; } });   // free space, keep the latest undo
      try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e2) { console.warn("Tickets not saved", e2); return false; }
    }
  }

  /* ---------------- SLA ---------------- */
  const setDue = (t) => { t.due = t.slaStart + SLA_H[t.sev] * H + (t.paused || 0); };
  function sla(t, now = Date.now()) {
    const total = SLA_H[t.sev] * H;
    if (t.status === "closed" && t.cancelled) return { cls: "na", left: 0, pct: 0 };
    if (t.resolvedAt && !isOpen(t)) return { cls: t.resolvedAt <= t.due ? "met" : "missed", left: t.due - t.resolvedAt, pct: 100 };
    const paused = t.status === "hold" && holdOf(t.hold).pauses;
    const left = t.due - (paused ? t.holdSince : now), pct = Math.max(0, Math.min(100, (1 - left / total) * 100));
    return { cls: paused ? "paused" : left < 0 ? "breached" : left < total * 0.25 ? "risk" : "ok", left, pct };
  }
  /* Escalation: automatic once overdue (L1), and when overdue by a further full SLA period (L2); or raised by hand */
  const ESC = ["", "City Engineer", "Superintending Engineer", "Commissioner's office"];
  function escLevel(t, now = Date.now()) {
    if (!isOpen(t)) return t.esc || 0;
    const s = sla(t, now), auto = s.cls !== "breached" ? 0 : -s.left > SLA_H[t.sev] * H ? 2 : 1;
    return Math.max(t.esc || 0, auto);
  }

  /* ---------------- Tickets → devices ---------------- */
  const stateText = (t) => (t.status === "new" ? "New — awaiting assignment" : t.status === "hold" ? "On hold — " + holdOf(t.hold).label.toLowerCase() : t.status === "progress" ? "Crew on site" : statusLabel(t.status));
  function syncDevice(t, touched) {
    const d = assetOf(t); if (!d || d.life !== "installed") return;
    if (isOpen(t)) {
      if (t.code === "CHECK") return;                                   // unconfirmed report: telemetry stays as it is
      if (t.code === "NOCOMM") { d.offline = d.offline || t.since; return; }
      d.fault = { code: t.code, label: t.label, sev: t.sev, since: t.since, due: t.due, ticket: t.id, crew: t.crew || "Unassigned", state: stateText(t), isNew: t.status === "new", held: !!touched || !!(d.fault && d.fault.held) };
    } else if (t.code === "NOCOMM") { d.offline = null; }
    else if (d.fault && d.fault.ticket === t.id) { d.fault = null; d.restored = t.resolvedAt || Date.now(); }
  }

  /* ---------------- Build: open tickets from live faults ---------------- */
  const ev = (ts, by, kind, text) => ({ ts, by, kind, text });
  const sourceFor = (id, code) => {
    if (code === "POLE") return "patrol";
    if (["TRIP", "PHASE", "DOOR", "EARTH", "BAT_THEFT", "CTRL"].includes(code)) return "telemetry";
    const x = hash(id) % 100; return x < 74 ? "telemetry" : x < 92 ? "citizen" : "patrol";
  };
  const srcText = { telemetry: "Raised automatically from telemetry", citizen: "Citizen complaint via helpline", patrol: "Reported by night patrol", manual: "Raised by operator" };
  function fromFault(d, initial) {
    const f = d.fault, r = mulberry32(hash(f.ticket)), src = initial ? sourceFor(f.ticket, f.code) : "telemetry";
    const t = { id: f.ticket, asset: d.id, city: d.city, type: d.type, code: f.code, label: f.label, sev: f.sev, source: src, since: f.since, created: f.since, slaStart: f.since,
      paused: 0, crew: null, status: "new", rev: 0, ev: [ev(f.since, src === "telemetry" ? "Telemetry" : src === "citizen" ? "Helpline" : "Night patrol", "create", srcText[src])] };
    if (src === "citizen") t.complaints = 1 + Math.floor(r() * 3);
    setDue(t);
    if (initial && r() > 0.16) {
      const age = Date.now() - f.since, at = f.since + Math.min(age * 0.3, (0.1 + r() * 0.8) * H);
      t.crew = f.crew; t.status = "assigned"; t.ev.push(ev(at, "Control room", "assign", `Assigned to ${f.crew}`));
      if (f.state === "Crew en route" || f.state === "Crew on site" || f.state === "Awaiting spares") { t.status = "progress"; t.ev.push(ev(at + (Date.now() - at) * 0.4, f.crew, "start", "Work started")); }
      if (f.state === "Awaiting spares") {
        t.status = "hold"; t.hold = r() < 0.7 ? "spares" : ["utility", "access"][Math.floor(r() * 2)]; t.holdSince = at + (Date.now() - at) * 0.7;
        t.ev.push(ev(t.holdSince, f.crew, "hold", "On hold — " + holdOf(t.hold).label));
      }
    }
    add(t); syncDevice(t);
    return t;
  }
  R.list.forEach((d) => { if (d.fault) fromFault(d, true); });        // includes faulty assets now away for repair

  /* ---------------- Build: the last 30 days (closed / awaiting verification) ---------------- */
  C.cities.forEach((city) => {
    const r = mulberry32(hash(city.id + "-hist-v1")), now = Date.now();
    const devs = R.list.filter((d) => d.city === city.id && d.installed && !d.viaRegister && !d.gen);   // same set whatever the register changes
    const weak = Array.from({ length: 6 }, () => devs[Math.floor(r() * devs.length)]);                    // a few assets keep failing
    const n = 500 + Math.floor(r() * 80);                                                                // in step with the number open now
    for (let i = 0; i < n; i++) {
      const d = r() < 0.03 ? weak[Math.floor(r() * weak.length)] : devs[Math.floor(r() * devs.length)];
      const defs = D.FAULTS[d.type], def = defs[Math.floor(r() * defs.length)], total = SLA_H[def.sev] * H;
      const created = now - (0.15 + r() * 29.8) * DAY, took = total * (r() < 0.9 ? 0.15 + r() * 0.8 : 1.05 + r() * 0.9), resolved = created + took;
      const crew = R.crewsFor(city.id)[Math.floor(r() * 5)], cause = fixFor(def.code)[0], ci = Math.floor(r() * cause.length), late = r();
      if (resolved > now - 0.2 * H || (now - created < 1.3 * DAY && late < 0.5)) continue;                 // that day is mostly the open tickets
      const id = `TKT-${city.code}-${3001 + i}`, src = sourceFor(id, def.code), closedAt = resolved + (1 + late * 10) * H, closed = closedAt < now;
      const t = { id, asset: d.id, city: city.id, type: d.type, code: def.code, label: def.label, sev: def.sev, source: src, since: created, created, slaStart: created, paused: 0, crew,
        status: closed ? "closed" : "resolved", resolvedAt: resolved, closedAt: closed ? closedAt : null, cause: cause[ci], fix: fixFor(def.code)[1], rev: 0,
        ev: [ev(created, src === "telemetry" ? "Telemetry" : src === "citizen" ? "Helpline" : "Night patrol", "create", srcText[src]), ev(created + took * 0.15, "Control room", "assign", `Assigned to ${crew}`),
          ev(created + took * 0.5, crew, "start", "Work started"), ev(resolved, crew, "resolve", `${cause[ci]} — ${fixFor(def.code)[1]}`)] };
      if (closed) t.ev.push(ev(closedAt, "Control room", "close", "Verified and closed"));
      setDue(t); add(t);
    }
  });

  /* ---------------- Replay what the user changed ---------------- */
  D.ticketSeq(state.seq);
  Object.values(state.t).sort((a, b) => a.created - b.created).forEach((t) => {
    if (!t || !t.id || !cityById[t.city] || !R.byId(t.asset) || !Array.isArray(t.ev)) return;
    drop(t.id); add(t);
    try { syncDevice(t, true); } catch (e) { console.warn("Skipped a stored ticket " + t.id, e); }
  });
  D.evaluate(new Date());

  /* Follow telemetry: a new fault raises a ticket; a fault that clears by itself is marked resolved, to be verified. */
  function sync() {
    D.all.forEach((d) => { if (d.fault && !byId[d.fault.ticket]) fromFault(d, false); });
    list.forEach((t) => {
      if (!isOpen(t) || t.code === "CHECK" || t.code === "NOCOMM" || state.t[t.id]) return;
      const d = assetOf(t); if (!d || d.life !== "installed" || (d.fault && d.fault.ticket === t.id)) return;
      t.status = "resolved"; t.resolvedAt = Date.now(); t.cause = "Cleared per telemetry"; t.fix = "Device reports normal"; t.auto = true;
      t.ev.push(ev(t.resolvedAt, "Telemetry", "resolve", "Fault cleared — device reports normal again"));
    });
  }
  const tick0 = D.tick;
  D.tick = (now, rate) => { tick0(now, rate); sync(); };

  /* ---------------- Queries ---------------- */
  const forAsset = (id) => list.filter((t) => t.asset === id).sort((a, b) => b.created - a.created);
  const openFor = (id) => list.find((t) => t.asset === id && isOpen(t)) || null;
  /* Lights that lose supply because of this ticket (panel faults) */
  function affected(t) {
    if (t.type !== "ccms" || !isOpen(t)) return 0;
    const p = assetOf(t); if (!p || !p.lamps) return 0;
    if (t.code === "TRIP" || t.code === "EARTH") return p.lamps.length;
    if (t.code === "PHASE") return p.lamps.filter((id) => (R.byId(id) || {}).phase === "Y").length;
    return 0;
  }
  /* A light that is dark only because its panel is faulty: point to the panel's ticket */
  function upstream(assetId) {
    const d = R.byId(assetId); if (!d || d.type !== "ac" || !d.ccms || d.life !== "installed") return null;
    const t = openFor(d.ccms); return t && ["TRIP", "EARTH", "PHASE", "NOCOMM"].includes(t.code) && (t.code !== "PHASE" || d.phase === "Y") ? t : null;
  }
  let repeatMemo = null;
  function repeats(assetId) {                     // tickets on the same asset in the last 30 days
    if (!repeatMemo || repeatMemo.n !== list.length || Date.now() - repeatMemo.at > 5000) {
      const m = Object.create(null), from = Date.now() - 30 * DAY;
      list.forEach((t) => { if (t.created > from && !t.cancelled) m[t.asset] = (m[t.asset] || 0) + 1; });
      repeatMemo = { n: list.length, at: Date.now(), m };
    }
    return repeatMemo.m[assetId] || 0;
  }
  /* Silent devices nobody has raised a ticket for */
  const silent = (cityId) => D.all.filter((d) => d.offline && (cityId === "all" || d.city === cityId) && !openFor(d.id)).sort((a, b) => a.offline - b.offline);
  function crewLoad(cityId) {
    const m = Object.create(null);
    (cityId === "all" ? C.cities.map((c) => c.id) : [cityId]).forEach((c) => R.crewsFor(c).forEach((n) => (m[n] = { crew: n, city: c, open: 0, breached: 0, done: 0, met: 0, hrs: 0 })));
    const from = Date.now() - 30 * DAY;
    list.forEach((t) => {
      const x = t.crew && m[t.crew]; if (!x) return;
      if (isOpen(t)) { x.open++; if (sla(t).cls === "breached") x.breached++; }
      else if (!t.cancelled && t.resolvedAt > from) { x.done++; if (t.resolvedAt <= t.due) x.met++; x.hrs += (t.resolvedAt - t.slaStart - (t.paused || 0)) / H; }
    });
    return Object.values(m);
  }
  function kpis(items) {
    const now = Date.now(), k = { open: 0, breached: 0, risk: 0, unassigned: 0, critical: 0, verify: 0, hold: 0, raised24: 0, fixed24: 0, done30: 0, met30: 0, mttr: 0, dark: 0, penalty: 0 };
    let hrs = 0;
    items.forEach((t) => {
      if (now - t.created < DAY) k.raised24++;
      if (isOpen(t)) {
        const s = sla(t, now); k.open++; if (s.cls === "breached") { k.breached++; k.penalty += penalty(t, now); } if (s.cls === "risk") k.risk++;
        if (t.status === "new") k.unassigned++; if (t.status === "hold") k.hold++; if (t.sev === "critical") k.critical++; k.dark += affected(t);
      } else if (!t.cancelled) {
        if (t.status === "resolved") k.verify++;
        if (now - t.resolvedAt < DAY) k.fixed24++;
        if (now - t.resolvedAt < 30 * DAY) { k.done30++; if (t.resolvedAt <= t.due) k.met30++; hrs += (t.resolvedAt - t.slaStart - (t.paused || 0)) / H; }
      }
    });
    k.sla = k.done30 ? (k.met30 / k.done30) * 100 : null; k.mttr = k.done30 ? hrs / k.done30 : null;
    return k;
  }
  /* Estimated deduction for late repair, from the rates in config.js */
  function penalty(t, now = Date.now()) {
    const rate = (C.business.slaPenaltyPerHour || {})[t.sev] || 0, end = isOpen(t) ? (t.status === "hold" && holdOf(t.hold).pauses ? t.holdSince : now) : t.resolvedAt;
    return t.cancelled || !end ? 0 : Math.max(0, Math.ceil((end - t.due) / H)) * rate;
  }

  /* ---------------- Actions (single or bulk) ---------------- */
  const ACTIONS = {
    assign:   { label: "Assign crew", from: OPEN },
    start:    { label: "Start work", from: ["assigned"] },
    hold:     { label: "Put on hold", from: ["assigned", "progress"] },
    resume:   { label: "Resume work", from: ["hold"] },
    resolve:  { label: "Mark resolved", from: ["assigned", "progress", "hold"] },
    close:    { label: "Verify & close", from: ["resolved"] },
    reopen:   { label: "Reopen", from: ["resolved", "closed"] },
    priority: { label: "Change priority", from: OPEN },
    escalate: { label: "Escalate", from: OPEN },
    cancel:   { label: "Cancel ticket", from: OPEN }
  };
  const NEXT = { new: "assign", assigned: "start", progress: "resolve", hold: "resume", resolved: "close", closed: "reopen" };
  function eligible(action, t) {
    if (!ACTIONS[action].from.includes(t.status)) return t.status === "new" && (action === "start" || action === "resolve" || action === "hold") ? "has no crew yet — assign one first" : `is ${statusLabel(t.status).toLowerCase()}`;
    if (action === "escalate" && escLevel(t) >= ESC.length - 1) return "is already at the highest level";
    if (action === "reopen") {
      const o = openFor(t.asset); if (o) return `asset already has open ticket ${o.id}`;
      const a = assetOf(t); if (!a || a.life !== "installed") return "asset is no longer installed";
    }
    return null;
  }
  function endHold(t, now) {
    if (t.status === "hold" && holdOf(t.hold).pauses) t.paused = (t.paused || 0) + (now - t.holdSince);
    t.hold = null; t.holdSince = null; setDue(t);
  }
  const bidOf = (now) => "T" + now.toString(36) + Math.floor(Math.random() * 1296).toString(36);

  function act(action, ids, p = {}) {
    const user = userName(), now = Date.now(), done = [], skipped = [], items = [];
    ids.forEach((id) => {
      const t = byId[id]; if (!t) return;
      let why = eligible(action, t);
      if (!why && action === "cancel" && p.dup === id) why = "cannot be a duplicate of itself";
      if (!why && action === "priority" && p.sev === t.sev) why = `is already ${t.sev}`;
      const crew = action === "assign" ? (p.crew === "auto" ? (assetOf(t) || {}).crew || R.crewsFor(t.city)[0] : p.crew.replace(/·.*$/, "· " + codeOf(t.city))) : null;
      if (!why && action === "assign" && crew === t.crew) why = `is already with ${crew}`;
      if (why) { skipped.push({ id, why }); return; }
      const before = clone(t), log = (text) => t.ev.push(ev(now, user, action, text + (p.note ? ` · ${p.note}` : "")));
      switch (action) {
        case "assign": log(t.crew ? `Reassigned from ${t.crew} to ${crew}` : `Assigned to ${crew}`); t.crew = crew; if (t.status === "new") t.status = "assigned"; break;
        case "start": t.status = "progress"; log("Work started — crew on site"); break;
        case "hold": t.status = "hold"; t.hold = p.reason; t.holdSince = now; log("On hold — " + holdOf(p.reason).label + (holdOf(p.reason).pauses ? " (SLA clock stopped)" : "")); break;
        case "resume": endHold(t, now); t.status = "progress"; log("Work resumed"); break;
        case "resolve": endHold(t, now); t.status = "resolved"; t.resolvedAt = now; t.cause = p.cause; t.fix = p.fix; t.parts = p.parts || ""; log(`${p.cause} — ${p.fix}${p.parts ? ` (parts: ${p.parts})` : ""}`); break;
        case "close": t.status = "closed"; t.closedAt = now; log("Verified and closed"); break;
        case "reopen": Object.assign(t, { status: t.crew ? "assigned" : "new", slaStart: now, paused: 0, resolvedAt: null, closedAt: null, cancelled: null, auto: false, reopened: (t.reopened || 0) + 1 }); setDue(t); log("Reopened — " + p.reason); break;
        case "priority": log(`Priority changed from ${t.sev} to ${p.sev}`); t.sev = p.sev; setDue(t); break;
        case "escalate": t.esc = escLevel(t, now) + 1; log("Escalated to " + ESC[t.esc]); break;
        case "cancel": endHold(t, now); t.status = "closed"; t.cancelled = p.reason; t.dup = p.dup || null; t.resolvedAt = now; t.closedAt = now; log("Cancelled — " + p.reason + (p.dup ? ` of ${p.dup}` : "")); break;
      }
      t.rev++; syncDevice(t, true);
      items.push({ id, before, rev: t.rev }); done.push(id);
    });
    if (!items.length) return { done, skipped, batch: null, saved: true };
    const text = { assign: p.crew === "auto" ? "Assigned to zone crews" : `Assigned to ${String(p.crew).replace(/ ·.*/, "")}`, start: "Work started", hold: "On hold — " + (p.reason ? holdOf(p.reason).label : ""), resume: "Work resumed",
      resolve: "Marked resolved", close: "Verified and closed", reopen: "Reopened", priority: `Priority set to ${p.sev}`, escalate: "Escalated", cancel: `Cancelled — ${p.reason}` }[action];
    const batch = { bid: bidOf(now), ts: now, user, action, text, note: p.note || "", items };
    const saved = save(done, batch); D.evaluate(new Date());
    return { done, skipped, batch, saved };
  }

  /* one ticket per asset: returns {error} when it already has an open one */
  function create(p) {
    const r = createMany([p]); return r.made.length ? { ticket: r.made[0], batch: r.batch, saved: r.saved } : { error: r.errors[0].why, open: r.errors[0].open };
  }
  function createMany(rows) {
    const now = Date.now(), user = userName(), made = [], errors = [];
    rows.forEach((p) => {
      const d = R.byId(p.asset), open = d && openFor(d.id);
      if (!d || d.life !== "installed") { errors.push({ asset: p.asset, why: "Only installed assets can have a ticket." }); return; }
      if (open) { errors.push({ asset: p.asset, open: open.id, why: `${d.id} already has open ticket ${open.id}.` }); return; }
      const def = catalog(d.type).find((f) => f.code === p.code) || CHECK, crew = !p.crew ? null : p.crew === "auto" ? d.crew : p.crew.replace(/·.*$/, "· " + codeOf(d.city));
      const t = { id: `TKT-${codeOf(d.city)}-${D.ticketSeq() + 1}`, asset: d.id, city: d.city, type: d.type, code: def.code, label: def.label, sev: SEVS.includes(p.sev) ? p.sev : def.sev, source: SOURCES.includes(p.source) ? p.source : "manual",
        since: def.code === "NOCOMM" && d.offline ? d.offline : now, created: now, slaStart: now, paused: 0, crew, status: crew ? "assigned" : "new", desc: p.desc || "", caller: p.caller || "", phone: p.phone || "", rev: 1,
        ev: [ev(now, p.source === "citizen" && p.self ? "Citizen (map)" : user, "create", srcText[p.source] || srcText.manual)] };
      D.ticketSeq(D.ticketSeq() + 1);
      if (t.source === "citizen") t.complaints = 1;
      if (crew) t.ev.push(ev(now, user, "assign", `Assigned to ${crew}`));
      setDue(t); add(t); syncDevice(t, true); made.push(t);
    });
    let batch = null, saved = true;
    if (made.length) {
      batch = { bid: bidOf(now), ts: now, user, action: "create", text: made.length === 1 ? `Ticket raised — ${made[0].label}` : `${made.length} tickets raised`, note: "", items: made.map((t) => ({ id: t.id, before: null, rev: 1 })) };
      saved = save(made.map((t) => t.id), batch); D.evaluate(new Date());
    }
    return { made, errors, batch, saved };
  }
  /* Citizen report from the map: join the open ticket if there is one, otherwise raise a site check */
  function report(assetId) {
    const t = openFor(assetId) || upstream(assetId);
    if (!t) return create({ asset: assetId, code: "CHECK", source: "citizen", self: true });
    t.complaints = (t.complaints || 0) + 1; t.rev++; t.ev.push(ev(Date.now(), "Citizen (map)", "comment", "Another citizen reported this problem"));
    syncDevice(t, true); return { ticket: t, joined: true, saved: save([t.id]) };
  }
  function comment(id, text) {
    const t = byId[id]; if (!t || !text.trim()) return false;
    t.ev.push(ev(Date.now(), userName(), "comment", text.trim().slice(0, 500))); t.rev++; syncDevice(t, true);
    return save([id]);
  }
  const photos = (id) => state.p[id] || [];
  function addPhoto(id, url, tag) {
    const t = byId[id]; if (!t) return "missing"; if (photos(id).length >= MAX_PHOTOS) return "max";
    state.p[id] = photos(id).concat({ url, tag, ts: Date.now(), by: userName() });
    t.ev.push(ev(Date.now(), userName(), "photo", `Photo added (${tag})`)); t.rev++; syncDevice(t, true);
    if (save([id])) return "ok";
    state.p[id].pop(); t.ev.pop(); save([id]); return "full";
  }
  function removePhoto(id, i) {
    const t = byId[id]; if (!t || !photos(id)[i]) return;
    state.p[id].splice(i, 1); t.ev.push(ev(Date.now(), userName(), "photo", "Photo removed")); t.rev++; save([id]);
  }

  /* Undo one batch. Refused when a ticket was changed again afterwards, so later work is never lost. */
  function undo(bid) {
    const b = state.log.find((x) => x.bid === bid); if (!b || b.undone || b.noUndo) return "This change can no longer be undone.";
    const moved = b.items.find((it) => !byId[it.id] || byId[it.id].rev !== it.rev);
    if (moved) return `${moved.id} was changed again after this. Undo the later change first.`;
    const now = Date.now(), user = userName();
    b.items.forEach(({ id, before }) => {
      const t = byId[id], d = assetOf(t);
      if (d && d.fault && d.fault.ticket === id) d.fault = null;
      if (t.code === "NOCOMM" && !before && d) d.offline = t.since;                       // still silent, just without a ticket
      drop(id);
      if (before) { before.rev = t.rev + 1; before.ev.push(ev(now, user, "undo", "Undone: " + b.text)); add(before); syncDevice(before, true); }
    });
    save(b.items.map((i) => i.id));                                   // state is now what is stored
    const lb = state.log.find((x) => x.bid === bid);
    if (lb) { lb.undone = true; lb.items.forEach((i) => delete i.before); }
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn("Undo not saved", e); }
    D.evaluate(new Date());
    return true;
  }

  window.DMTickets = {
    list, byId: (id) => byId[id], STATUS, OPEN, SEVS, SOURCES, HOLD, CANCEL, ACTIONS, NEXT, ESC, SLA_H, MAX_PHOTOS, REPEAT,
    statusLabel, holdOf, catalog, fixFor, isOpen, sla, escLevel, assetOf, forAsset, openFor, affected, upstream, repeats, silent, crewLoad, kpis, penalty,
    eligible, act, create, createMany, report, comment, photos, addPhoto, removePhoto, undo, sync,
    log: () => state.log, changedCount: () => Object.keys(state.t).length, reset: () => localStorage.removeItem(KEY)
  };
})();
