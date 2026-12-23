/* ==========================================================================
   Deepmarg — asset register (the backbone every other module reads from).

   Every asset has one lifecycle state:
     instore   → received into a city store (GRN), not yet issued
     allocated → issued from store to a crew for installation
     installed → on a pole / site, live on the map (health comes from telemetry)
     repair    → with the workshop or vendor (RMA)
     scrapped  → written off (reason + approver recorded)

   Installed assets are the live devices from devices.js, enriched with
   register data (make, model, serial, PO, cost, maintenance crew).
   Store stock is generated per city. Changes made on the Assets page are
   stored in this browser (localStorage) with a full audit trail and undo,
   and are applied on every page — so the Live Map follows the register.

   ► Real data later: load the register from the asset-management API and
     send act() / importRows() to it instead of localStorage.
   ========================================================================== */
(function () {
  "use strict";
  const C = window.DM_CONFIG, D = window.DMDevices;
  const KEY = "dm_assets_v1";
  const DAY = 864e5, YEAR = 365.25 * DAY;

  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const hash = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const pad = (n, w) => String(n).padStart(w, "0");
  const cityById = Object.fromEntries(C.cities.map((c) => [c.id, c]));
  const cityByCode = Object.fromEntries(C.cities.map((c) => [c.code, c]));

  const CATS = ["ac", "solar", "ccms"];
  const LIFE = ["instore", "allocated", "installed", "repair", "scrapped"];
  /* Fictional makes — demo only */
  const MAKES = {     // [make, model prefix, warranty years]
    ac: [["Prakash LED", "PL-SL", 5], ["Ujjwal Lighting", "UJ-Street", 5], ["LumiTech India", "LT-RX", 3], ["Deep Jyoti", "DJ-Road", 4]],
    solar: [["SuryaKiran", "SK-AIO", 5], ["Ravi Solar", "RS-Kit", 3], ["Prakash LED", "PL-Solar", 5]],
    ccms: [["GridSense", "GS-CCMS", 7], ["Nagar Controls", "NC-Feeder", 5], ["Volt Automation", "VA-Panel", 5]]
  };
  const COST = { ac: (w) => 1800 + w * 22, solar: (w) => 9000 + w * 420, ccms: (k) => 62000 + k * 2600 };
  const REPAIR_VENDORS = ["OEM service centre", "City workshop", "Vendor RMA desk"];
  const SCRAP_REASONS = ["Physically damaged (accident)", "Beyond economical repair", "Burnt driver / water ingress", "Obsolete model"];
  const RACKS = "ABCDEFGH";

  function crewsFor(cityId) {
    const code = cityById[cityId] ? cityById[cityId].code : "";
    return ["Crew A", "Crew B", "Crew C", "Crew D", "Crew E"].map((c) => `${c} · ${code}`);
  }
  function storeOf(cityId) { const c = cityById[cityId]; return c ? `${c.name} Central Store` : "Central Store"; }

  /* ---------------- Build the register ---------------- */
  const list = [], byId = Object.create(null);
  const enrich = (a, r, base) => {
    const [make, model, wy] = MAKES[a.type][Math.floor(r() * MAKES[a.type].length)];
    a.make = make; a.wYears = wy;
    a.model = `${model}-${a.type === "ccms" ? a.kva + "K" : a.watt + "W"}`;
    a.serial = `${make.split(" ").map((w) => w[0]).join("")}${pad(Math.floor(r() * 1e8), 8)}`;
    const yr = new Date(base).getFullYear();
    a.po = `PO/${cityById[a.city].code}/${yr}/${pad(100 + Math.floor(r() * 800), 4)}`;
    a.cost = Math.round((a.type === "ccms" ? COST.ccms(a.kva) : COST[a.type](a.watt)) / 50) * 50;
    a.received = base - (5 + r() * 40) * DAY;
  };

  // installed = live devices
  D.all.forEach((d) => {
    const r = mulberry32(hash(d.id));
    d.life = "installed";
    enrich(d, r, d.installed);
    d.warranty = d.installed + d.wYears * YEAR;         // warranty term depends on the make
    d.crew = crewsFor(d.city)[(d.zone - 1) % 5];
    d.store = storeOf(d.city);
    list.push(d); byId[d.id] = d;
  });

  // store stock, per city (deterministic)
  C.cities.forEach((city) => {
    const r = mulberry32(hash(city.id + "-store-v1")), now = Date.now();
    const devs = D.forCity(city.id);
    const n = { ac: devs.filter((d) => d.type === "ac").length, solar: devs.filter((d) => d.type === "solar").length };
    const plan = { ac: Math.round(n.ac * (0.045 + r() * 0.03)), solar: 4 + Math.floor(r() * 7), ccms: 2 + Math.floor(r() * 3) };
    const seq = { ac: 900000, solar: 90000, ccms: 9000 };
    const crews = crewsFor(city.id);
    CATS.forEach((type) => {
      for (let i = 0; i < plan[type]; i++) {
        const x = r();
        const life = x < 0.66 ? "instore" : x < 0.78 ? "allocated" : x < 0.92 ? "repair" : "scrapped";
        const id = type === "ac" ? `${city.code}-SL-${pad(++seq.ac, 6)}` : type === "solar" ? `${city.code}-SSL-${pad(++seq.solar, 5)}` : `${city.code}-CCMS-${pad(++seq.ccms, 4)}`;
        const a = { id, type, city: city.id, life, store: storeOf(city.id), zone: null, ward: null, s: null };
        if (type === "ac") { a.watt = [45, 70, 70, 90, 120][Math.floor(r() * 5)]; a.legacyWatt = a.watt <= 45 ? 100 : a.watt <= 70 ? 150 : 250; }
        if (type === "solar") { a.watt = [20, 30, 30, 40][Math.floor(r() * 4)]; a.legacyWatt = a.watt * 2.2; a.pvWp = a.watt * 3; a.batAh = a.watt <= 20 ? 40 : a.watt <= 30 ? 60 : 80; a.batHealth = 100; }
        if (type === "ccms") { a.kva = [10, 15, 20, 25][Math.floor(r() * 4)]; a.lamps = []; }
        const age = life === "instore" ? r() * 200 : life === "allocated" ? r() * 30 : life === "repair" ? 200 + r() * 900 : 400 + r() * 1200;
        enrich(a, r, now - age * DAY);
        a.received = now - age * DAY;
        a.warranty = a.received + a.wYears * YEAR;
        a.bin = `Rack ${RACKS[Math.floor(r() * 8)]}-${1 + Math.floor(r() * 12)}`;
        if (life === "allocated") { a.crew = crews[Math.floor(r() * 5)]; a.allocatedAt = now - r() * 6 * DAY; a.zone = 1 + Math.floor(r() * 6); a.ward = 1 + Math.floor(r() * 64); }
        if (life === "repair") { a.rma = `RMA-${city.code}-${pad(200 + i, 4)}`; a.repairAt = REPAIR_VENDORS[Math.floor(r() * 3)]; a.repairSince = now - r() * 25 * DAY; a.reason = type === "ac" ? "LED driver failure" : type === "solar" ? "Charge controller failure" : "Contactor / MCB failure"; }
        if (life === "scrapped") { a.reason = SCRAP_REASONS[Math.floor(r() * SCRAP_REASONS.length)]; a.scrappedAt = now - r() * 200 * DAY; a.approver = "City Engineer"; }
        // snapshot of the generated past, for the history timeline
        a.gen = { alloc: a.allocatedAt && { ts: a.allocatedAt, crew: a.crew }, repair: a.repairSince && { ts: a.repairSince, reason: a.reason, rma: a.rma, at: a.repairAt },
          scrap: a.scrappedAt && { ts: a.scrappedAt, reason: a.reason, approver: a.approver } };
        list.push(a); byId[id] = a;
      }
    });
  });

  /* ---------------- Persisted changes (this browser) ---------------- */
  let state = { ov: {}, added: [], log: [] };
  try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s && s.ov) state = s; } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn("Asset register not saved", e); } };

  // devices on the live map follow the register
  function liveList(a) { return D.forCity(a.city); }
  function detachFromMap(a) {
    const arr = liveList(a); let i = arr.indexOf(a); if (i >= 0) arr.splice(i, 1);
    i = D.all.indexOf(a); if (i >= 0) D.all.splice(i, 1);
    if (a.type === "ac" && a.ccms && byId[a.ccms] && byId[a.ccms].lamps) { const L = byId[a.ccms].lamps; const j = L.indexOf(a.id); if (j >= 0) L.splice(j, 1); }
  }
  function attachToMap(a) {
    if (a.lat == null) return;
    if (!a.s) a.s = {};                                  // live readings slot
    D.add(a);
    const arr = liveList(a); if (!arr.includes(a)) arr.push(a);
    if (!D.all.includes(a)) D.all.push(a);
    if (a.type === "ac" && a.ccms && byId[a.ccms] && byId[a.ccms].lamps && !byId[a.ccms].lamps.includes(a.id)) byId[a.ccms].lamps.push(a.id);
  }
  // make a store item ready to be a live device
  function placeNear(a, anchor, r) {
    const ang = r() * 2 * Math.PI, dist = 36 + r() * 40;
    a.lat = anchor.lat + (Math.cos(ang) * dist) / 111320;
    a.lng = anchor.lng + (Math.sin(ang) * dist) / (111320 * Math.cos((anchor.lat * Math.PI) / 180));
  }
  function prepareLive(a, p) {
    const r = mulberry32(hash(a.id + "-live")), now = Date.now();
    a.s = a.s || {}; a.installed = now; a.viaRegister = true; a.lastMaint = now; a.uptime30 = 100; a.burnHrsBase = 0; a.fault = null; a.offline = null;
    if (a.type === "ac") {
      const panel = byId[p.ccms];
      a.ccms = panel.id; a.zone = panel.zone; a.ward = panel.ward; a.road = panel.road;
      const fs = panel.lamps.map((id) => byId[id]).filter(Boolean);
      a.feeder = p.feeder || 1;
      a.seq = 1 + Math.max(0, ...fs.filter((l) => l.feeder === a.feeder).map((l) => l.seq));
      a.phase = "RYB"[(a.seq - 1) % 3];
      a.pole = `P-${panel.id.slice(-3)}/${pad((a.feeder - 1) * 20 + a.seq, 2)}`;
      a.node = "RF mesh node";
      const last = fs.filter((l) => l.feeder === a.feeder).sort((x, y) => y.seq - x.seq)[0] || panel;
      placeNear(a, last, r);
    } else if (a.type === "solar") {
      const peer = byId[p.peer];
      Object.assign(a, { site: peer.site, road: peer.site, gateway: peer.gateway, comm: peer.comm, zone: peer.zone, ward: peer.ward,
        s0: 60, charge: 9, discharge: 3 });
      placeNear(a, peer, r);
    } else {
      const c = cityById[a.city];
      const ang = r() * 2 * Math.PI, dist = 800 + r() * 2500;
      a.lat = c.lat + (Math.cos(ang) * dist) / 111320; a.lng = c.lng + (Math.sin(ang) * dist) / (111320 * Math.cos((c.lat * Math.PI) / 180));
      Object.assign(a, { zone: p.zone || 1, ward: p.ward || 1, road: p.road || "New installation", mode: "Astro timer", net: "4G", rssi: -70, firmware: "CCMS-FW 3.8" });
      a.lamps = a.lamps || [];
    }
  }

  function applyPatch(a, patch) {
    const wasLive = a.life === "installed";
    Object.assign(a, patch);
    const isLive = a.life === "installed";
    if (wasLive && !isLive) detachFromMap(a);
    if (!wasLive && isLive) attachToMap(a);
  }
  // replay stored state on load
  state.added.forEach((a) => { if (!byId[a.id]) { list.push(a); byId[a.id] = a; } });
  Object.entries(state.ov).forEach(([id, patch]) => {
    const a = byId[id]; if (!a) return;
    try {
    // an AC lamp moved to another panel: take it off the old panel's list first
    if (a.type === "ac" && patch.ccms && a.ccms && patch.ccms !== a.ccms && byId[a.ccms] && byId[a.ccms].lamps) {
      const L = byId[a.ccms].lamps, j = L.indexOf(a.id); if (j >= 0) L.splice(j, 1);
    }
    applyPatch(a, patch);
    if (patch.viaRegister) { a.fault = null; a.offline = null; }      // freshly installed units start healthy
    if (a.life === "installed") attachToMap(a);
    } catch (e) { console.warn("Skipped a stored change for " + id, e); }
  });
  try { D.evaluate(new Date()); } catch (e) { console.warn("Live status refresh failed", e); }

  /* ---------------- Queries ---------------- */
  function health(a) {
    if (a.life !== "installed" || !a.s || !a.s.status) return null;
    return a.s.status === "fault" ? "faulty" : a.s.status === "nocomm" ? "nocomm" : "working";
  }
  function warrantyState(a, now = Date.now()) {
    if (!a.warranty) return "na";
    const d = (a.warranty - now) / DAY;
    return d < 0 ? "expired" : d <= 90 ? "soon" : "ok";
  }
  function summary(items) {
    const s = { total: 0, value: 0, instore: 0, allocated: 0, installed: 0, repair: 0, scrapped: 0, working: 0, faulty: 0, nocomm: 0, wSoon: 0, wExpired: 0 };
    const now = Date.now();
    for (const a of items) {
      s.total++; s[a.life]++; if (a.life !== "scrapped") s.value += a.cost || 0;
      const h = health(a); if (h) s[h]++;
      if (a.life !== "scrapped") { const w = warrantyState(a, now); if (w === "soon") s.wSoon++; else if (w === "expired") s.wExpired++; }
    }
    return s;
  }
  /* Store stock with reorder levels (≈ 2% of installed lights, min 10; solar min 4; CCMS min 2) */
  function stock(cityId) {
    const cities = cityId === "all" ? C.cities : [cityById[cityId]];
    return cities.map((c) => {
      const items = list.filter((a) => a.city === c.id);
      const row = { city: c, store: storeOf(c.id) };
      CATS.forEach((t) => {
        const inst = items.filter((a) => a.type === t && a.life === "installed").length;
        const free = items.filter((a) => a.type === t && a.life === "instore").length;
        const reorder = t === "ac" ? Math.max(10, Math.round(inst * 0.02)) : t === "solar" ? 4 : 2;
        row[t] = { free, reorder, low: free < reorder, alloc: items.filter((a) => a.type === t && a.life === "allocated").length };
      });
      return row;
    });
  }
  function history(a) {
    const ev = [];
    if (a.received) ev.push({ ts: a.received, what: "Received into store (GRN)", by: a.store, kind: "store" });
    if (a.installed && !a.viaRegister && !a.gen) ev.push({ ts: a.installed, what: `Installed${a.pole ? " on pole " + a.pole : ""}`, by: a.crew || "", kind: "install" });
    if (a.lastMaint && !a.viaRegister && !a.gen && a.lastMaint > (a.installed || 0) + DAY) ev.push({ ts: a.lastMaint, what: "Preventive maintenance visit", by: a.crew || "", kind: "maint" });
    if (window.DMTickets) DMTickets.forAsset(a.id).forEach((t) => {
      ev.push({ ts: t.created, what: `Ticket ${t.id}: ${t.label}`, by: t.crew || "Unassigned", kind: "fault" });
      if (t.resolvedAt) ev.push({ ts: t.resolvedAt, what: t.cancelled ? `Ticket ${t.id} cancelled — ${t.cancelled}` : `Repaired: ${t.fix} (${t.id})`, by: t.crew || "", kind: "maint" });
    });
    else if (a.fault && a.life === "installed") ev.push({ ts: a.fault.since, what: `Fault: ${a.fault.label} (${a.fault.ticket})`, by: a.fault.crew, kind: "fault" });
    const g = a.gen || {};
    if (g.alloc) ev.push({ ts: g.alloc.ts, what: `Issued to ${g.alloc.crew} for installation`, by: a.store, kind: "alloc" });
    if (g.repair) ev.push({ ts: g.repair.ts, what: `Sent for repair — ${g.repair.reason} (${g.repair.rma})`, by: g.repair.at, kind: "repair" });
    if (g.scrap) ev.push({ ts: g.scrap.ts, what: `Scrapped — ${g.scrap.reason}`, by: `Approved by ${g.scrap.approver}`, kind: "scrap" });
    state.log.forEach((b) => b.items.forEach((it) => { if (it.id === a.id) ev.push({ ts: b.ts, what: b.text + (b.note ? ` — ${b.note}` : ""), by: b.user, kind: b.action, undone: b.undone }); }));
    return ev.sort((x, y) => y.ts - x.ts);
  }

  /* ---------------- Actions (single or bulk) ----------------
     Each action says which lifecycle states it applies to; ineligible
     assets in a bulk selection are skipped with a reason, never forced. */
  const ACTIONS = {
    assignCrew:   { label: "Assign maintenance crew", from: ["installed", "allocated"], needs: ["crew"] },
    issue:        { label: "Issue from store to crew", from: ["instore"], needs: ["crew"] },
    install:      { label: "Mark as installed", from: ["allocated", "instore"], needs: ["target"] },
    remap:        { label: "Move to another CCMS / feeder", from: ["installed"], types: ["ac"], needs: ["ccms"] },
    ward:         { label: "Change ward / zone", from: ["installed", "allocated"], needs: ["ward"] },
    repair:       { label: "Send for repair", from: ["installed", "instore", "allocated"], needs: ["reason"] },
    toStore:      { label: "Return to store", from: ["installed", "allocated", "repair"], needs: [] },
    scrap:        { label: "Scrap / write off", from: ["instore", "repair", "installed"], needs: ["reason"] }
  };
  function eligible(action, a) {
    const A = ACTIONS[action];
    if (!A.from.includes(a.life)) return `is ${lifeLabel(a.life).toLowerCase()}`;
    if (A.types && !A.types.includes(a.type)) return "is not an AC street light";
    if (a.type === "ccms" && (action === "toStore" || action === "repair" || action === "scrap") && a.life === "installed") {
      const live = (a.lamps || []).length; if (live) return `still feeds ${live} lights — move them first`;
    }
    return null;
  }
  function lifeLabel(l) { return { instore: "In store", allocated: "Allocated", installed: "Installed", repair: "Under repair", scrapped: "Scrapped" }[l] || l; }

  function act(action, ids, p = {}) {
    const user = (DM.session.get() || {}).name || "User";
    const done = [], skipped = [], items = [];
    const now = Date.now();
    ids.forEach((id) => {
      const a = byId[id]; if (!a) return;
      const why = eligible(action, a);
      if (why) { skipped.push({ id, why }); return; }
      if (action === "install" && a.type === "ac" && (!p.ccms || byId[p.ccms].city !== a.city)) { skipped.push({ id, why: "needs a CCMS panel in the same city" }); return; }
      if (action === "install" && a.type === "solar" && !(p.peers && p.peers[a.city])) { skipped.push({ id, why: "no solar site in its city" }); return; }
      if (action === "remap" && byId[p.ccms].city !== a.city) { skipped.push({ id, why: "panel is in another city" }); return; }
      const before = {}, patch = {};
      const set = (k, v) => { before[k] = a[k] === undefined ? null : a[k]; patch[k] = v; };
      switch (action) {
        case "assignCrew": set("crew", p.crew.replace(/·.*$/, "· " + cityById[a.city].code)); break;
        case "issue": set("life", "allocated"); set("crew", p.crew.replace(/·.*$/, "· " + cityById[a.city].code)); set("allocatedAt", now); break;
        case "ward": if (p.ward) set("ward", +p.ward); if (p.zone) set("zone", +p.zone); break;
        case "repair": set("life", "repair"); set("reason", p.reason); set("repairAt", p.vendor || REPAIR_VENDORS[0]); set("repairSince", now);
          set("rma", `RMA-${cityById[a.city].code}-${String(now).slice(-5)}`); break;
        case "toStore": set("life", "instore"); set("crew", null); set("bin", "Returns bay"); break;
        case "scrap": set("life", "scrapped"); set("reason", p.reason); set("scrappedAt", now); set("approver", user); break;
        case "remap": {
          const target = byId[p.ccms];
          ["ccms", "feeder", "seq", "phase", "pole", "lat", "lng", "zone", "ward", "road"].forEach((k) => (before[k] = a[k] === undefined ? null : a[k]));
          detachFromMap(a);
          const keep = {};                                 // re-wiring a light doesn't fix it or reset its age
          ["installed", "viaRegister", "lastMaint", "uptime30", "burnHrsBase", "fault", "offline"].forEach((k) => (keep[k] = a[k]));
          prepareLive(a, { ccms: target.id, feeder: +p.feeder || 1 });
          Object.assign(a, keep);
          ["ccms", "feeder", "seq", "phase", "pole", "lat", "lng", "zone", "ward", "road"].forEach((k) => (patch[k] = a[k]));
          attachToMap(a);
          break;
        }
        case "install": {
          const keys = ["life", "ccms", "feeder", "seq", "phase", "pole", "lat", "lng", "zone", "ward", "road", "site", "gateway", "comm", "installed", "viaRegister", "lastMaint", "uptime30", "burnHrsBase", "crew", "node", "mode", "net", "rssi", "firmware", "s0", "charge", "discharge"];
          keys.forEach((k) => (before[k] = a[k] === undefined ? null : a[k]));
          prepareLive(a, a.type === "ac" ? { ccms: p.ccms, feeder: +p.feeder || 1 } : a.type === "solar" ? { peer: p.peers[a.city] } : { ward: p.ward, zone: p.zone });
          a.crew = a.crew || crewsFor(a.city)[((a.zone || 1) - 1) % 5];
          a.life = "installed";
          keys.forEach((k) => (patch[k] = a[k] === undefined ? null : a[k]));
          attachToMap(a);
          break;
        }
      }
      if (action !== "remap" && action !== "install") applyPatch(a, patch);
      state.ov[id] = Object.assign(state.ov[id] || {}, patch);
      items.push({ id, before, after: patch });
      done.push(id);
    });
    let batch = null;
    if (items.length) {
      const text = { assignCrew: `Maintenance crew set to ${p.crew}`, issue: `Issued to ${p.crew}`, install: "Installed" + (p.ccms ? ` on ${p.ccms}` : ""),
        remap: `Moved to ${p.ccms} · feeder ${p.feeder || 1}`, ward: `Ward / zone changed${p.ward ? " to ward " + p.ward : ""}${p.zone ? ", zone " + p.zone : ""}`,
        repair: `Sent for repair — ${p.reason}`, toStore: "Returned to store", scrap: `Scrapped — ${p.reason}` }[action];
      batch = { bid: "B" + now.toString(36), ts: now, user, action, text, note: p.note || "", items };
      state.log.unshift(batch);
      state.log = state.log.slice(0, 400);
      save();
      D.evaluate(new Date());
    }
    return { done, skipped, batch };
  }

  function undo(bid) {
    const b = state.log.find((x) => x.bid === bid); if (!b || b.undone) return false;
    b.items.slice().reverse().forEach(({ id, before }) => {
      const a = byId[id]; if (!a) return;
      const wasLive = a.life === "installed";
      if (wasLive) detachFromMap(a);
      Object.assign(a, before);
      if (a.life === "installed") attachToMap(a);
      const ov = state.ov[id] || {};
      Object.keys(before).forEach((k) => { ov[k] = before[k]; });
      state.ov[id] = ov;
    });
    b.undone = true; save(); D.evaluate(new Date());
    return true;
  }

  /* ---------------- Bulk import (CSV rows → new store stock) ---------------- */
  const IMPORT_COLS = ["asset_id", "type", "city_code", "make", "model", "serial", "watt_or_kva", "po", "cost", "warranty_years"];
  function validate(rows) {
    const seen = new Set(), out = [];
    rows.forEach((r, i) => {
      const errs = [], v = (k) => String(r[k] == null ? "" : r[k]).trim();
      const id = v("asset_id").toUpperCase(), type = v("type").toLowerCase(), code = v("city_code").toUpperCase();
      if (!id) errs.push("asset_id missing"); else if (byId[id]) errs.push("asset_id already exists"); else if (seen.has(id)) errs.push("duplicate in file");
      if (!CATS.includes(type)) errs.push("type must be ac, solar or ccms");
      if (!cityByCode[code]) errs.push("unknown city_code");
      const size = +v("watt_or_kva");
      if (!(size > 0)) errs.push("watt_or_kva must be a number");
      if (!v("serial")) errs.push("serial missing");
      const cost = v("cost") === "" ? NaN : +v("cost"); if (v("cost") !== "" && !(cost >= 0)) errs.push("cost must be a number");
      seen.add(id);
      out.push({ line: i + 2, raw: r, id, type, code, size, cost, errs });
    });
    return out;
  }
  function importRows(valid) {
    const now = Date.now(), user = (DM.session.get() || {}).name || "User", items = [];
    valid.forEach((x) => {
      const city = cityByCode[x.code], r = x.raw;
      const a = { id: x.id, type: x.type, city: city.id, life: "instore", store: storeOf(city.id), zone: null, ward: null, s: null,
        make: String(r.make || "—").trim(), model: String(r.model || "—").trim(), serial: String(r.serial).trim(), po: String(r.po || "—").trim(),
        cost: isNaN(x.cost) ? 0 : x.cost, received: now, bin: "Inward bay", imported: true };
      a.warranty = now + (+r.warranty_years > 0 ? +r.warranty_years : x.type === "ccms" ? 7 : 5) * YEAR;
      if (x.type === "ccms") { a.kva = x.size; a.lamps = []; } else { a.watt = x.size; a.legacyWatt = x.size * 2; }
      if (x.type === "solar") { a.pvWp = x.size * 3; a.batAh = 60; a.batHealth = 100; a.legacyWatt = x.size * 2.2; }
      list.push(a); byId[a.id] = a; state.added.push(a);
      items.push({ id: a.id, before: { life: null }, after: { life: "instore" } });
    });
    if (items.length) {
      state.log.unshift({ bid: "B" + now.toString(36), ts: now, user, action: "import", text: "Received into store (bulk import)", items, noUndo: true });
      save();
    }
    return items.length;
  }

  function reset() { localStorage.removeItem(KEY); }

  window.DMAssets = {
    list, byId: (id) => byId[id], CATS, LIFE, ACTIONS, IMPORT_COLS, REPAIR_VENDORS, SCRAP_REASONS,
    health, warrantyState, summary, stock, history, eligible, act, undo, validate, importRows, reset,
    crewsFor, storeOf, lifeLabel, log: () => state.log, changedCount: () => Object.keys(state.ov).length + state.added.length
  };
})();
