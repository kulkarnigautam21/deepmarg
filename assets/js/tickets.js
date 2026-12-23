/* ==========================================================================
   Deepmarg — Faults & Tickets page.
   Key figures · status flow · list and board views · single & bulk actions ·
   ticket detail with SLA clock, timeline, comments and photo proof ·
   new ticket with duplicate check · job sheets · export · performance.
   All rules live in tickets-store.js; this file only draws and collects input.
   ========================================================================== */
(function () {
  "use strict";
  const C = window.DM_CONFIG, D = window.DMDevices, R = window.DMAssets, T = window.DMTickets, Shell = window.DMShell, $ = DM.$, $$ = DM.$$;
  const session = Shell.guard(); if (!session) return;

  /* ---------------- Words (EN / हिं) ---------------- */
  Object.assign(DM.dict.en, {
    kSub: "Every fault, from detection to verified repair", kActivity: "Activity", kExport: "Export", kNew: "New ticket", kTickets: "Tickets", kList: "List", kBoard: "Board",
    kSearchPh: "Search ticket, asset, pole, road, crew", kClear: "Clear filters", kReset: "Reset demo changes",
    kTrend: "Raised and resolved, last 14 days", kTop: "Most common faults", k30: "Last 30 days", kCrews: "Crew workload", kRepeat: "Repeat failures", kRepeatHint: "Same asset, 4 or more tickets in 30 days",
    kFoot: "Demo tickets for the devices on the Live Map; past tickets and penalty rates are samples. Changes are saved in this browser.",
    kOpen: "Open", kBreached: "SLA breached", kRisk: "Due soon", kUnassigned: "Unassigned", kVerify: "To verify", kSla: "Repaired within SLA",
    sNew: "New", sAssigned: "Assigned", sProgress: "In progress", sHold: "On hold", sResolved: "Resolved", sClosed: "Closed", sAllOpen: "All open", sAll: "All",
    vCritical: "Critical", vMajor: "Major", vMinor: "Minor", oTelemetry: "Telemetry", oCitizen: "Citizen", oPatrol: "Night patrol", oManual: "Operator",
    kAnySev: "Any priority", kAnySla: "Any SLA", kAnyType: "Any type", kAnyCode: "Any fault", kAnyCrew: "Any crew", kAnySrc: "Any source", kNoMatch: "No tickets match these filters",
    qDark: "Many lights affected", qLate: "Overdue by more than 24 h", qSpares: "Awaiting spares", qCitizen: "Citizen complaints", qRepeat: "Repeat failures", qReopened: "Reopened",
    kDetails: "Details", kTimeline: "Timeline", kPhotos: "Photos", kAsset: "Asset", kRaised: "Raised", kResolvedL: "Resolved"
  });
  Object.assign(DM.dict.hi, {
    kSub: "हर खराबी — पहचान से सत्यापित मरम्मत तक", kActivity: "गतिविधि", kExport: "निर्यात", kNew: "नया टिकट", kTickets: "टिकट", kList: "सूची", kBoard: "बोर्ड",
    kSearchPh: "टिकट, परिसंपत्ति, पोल, सड़क, टीम खोजें", kClear: "फ़िल्टर हटाएँ", kReset: "डेमो बदलाव रीसेट करें",
    kTrend: "दर्ज और हल, पिछले 14 दिन", kTop: "सबसे आम खराबियाँ", k30: "पिछले 30 दिन", kCrews: "टीम का कार्यभार", kRepeat: "बार-बार खराबी", kRepeatHint: "एक ही परिसंपत्ति, 30 दिन में 4 या अधिक टिकट",
    kFoot: "लाइव मानचित्र के उपकरणों के डेमो टिकट; पुराने टिकट और जुर्माना दरें नमूना हैं। बदलाव इसी ब्राउज़र में सहेजे जाते हैं।",
    kOpen: "खुले", kBreached: "SLA उल्लंघन", kRisk: "समय सीमा निकट", kUnassigned: "बिना टीम", kVerify: "सत्यापन बाकी", kSla: "SLA के भीतर मरम्मत",
    sNew: "नया", sAssigned: "सौंपा गया", sProgress: "कार्य जारी", sHold: "रुका हुआ", sResolved: "हल", sClosed: "बंद", sAllOpen: "सभी खुले", sAll: "सभी",
    vCritical: "गंभीर", vMajor: "प्रमुख", vMinor: "सामान्य", oTelemetry: "टेलीमेट्री", oCitizen: "नागरिक", oPatrol: "रात्रि गश्त", oManual: "ऑपरेटर",
    kAnySev: "कोई भी प्राथमिकता", kAnySla: "कोई भी SLA", kAnyType: "कोई भी प्रकार", kAnyCode: "कोई भी खराबी", kAnyCrew: "कोई भी टीम", kAnySrc: "कोई भी स्रोत", kNoMatch: "इन फ़िल्टरों से कोई टिकट नहीं मिला",
    qDark: "कई लाइटें प्रभावित", qLate: "24 घंटे से अधिक देरी", qSpares: "पुर्ज़ों की प्रतीक्षा", qCitizen: "नागरिक शिकायतें", qRepeat: "बार-बार खराबी", qReopened: "फिर से खुले",
    kDetails: "विवरण", kTimeline: "घटनाक्रम", kPhotos: "फ़ोटो", kAsset: "परिसंपत्ति", kRaised: "दर्ज", kResolvedL: "हल"
  });

  /* Standard symbols (same as the Live Map) */
  const SPRITE = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">
    <symbol id="m-ac" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.6" fill="currentColor" style="stroke:var(--ring,#fff)" stroke-width="2"/><path d="M7.4 7.4l9.2 9.2M16.6 7.4l-9.2 9.2" style="stroke:var(--ink)" stroke-width="2.2" stroke-linecap="round"/></symbol>
    <symbol id="m-solar" viewBox="0 0 24 24"><rect x="2.5" y="1.2" width="19" height="6.2" rx="1.2" fill="currentColor" style="stroke:var(--ring,#fff)" stroke-width="1.6"/><path d="M8.8 1.6v5.4M15.2 1.6v5.4M3 4.3h18" style="stroke:var(--ink)" stroke-width="1.1"/><path d="M12 7.6v2" style="stroke:var(--ring,#fff)" stroke-width="2.4"/><circle cx="12" cy="15.8" r="6.8" fill="currentColor" style="stroke:var(--ring,#fff)" stroke-width="2"/><path d="M8.9 12.7l6.2 6.2M15.1 12.7l-6.2 6.2" style="stroke:var(--ink)" stroke-width="1.9" stroke-linecap="round"/></symbol>
    <symbol id="m-ccms" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="3" fill="currentColor" style="stroke:var(--ring,#fff)" stroke-width="2"/><path d="M21 3.4 3.4 21H18a3 3 0 0 0 3-3z" style="fill:var(--ink)" opacity=".9"/></symbol>
  </svg>`;
  const sym = (a, cls = "") => `<span class="sym ${a.life === "installed" && a.s && a.s.status ? "s-" + a.s.status : "s-store"} ${cls}" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#m-${a.type}"/></svg></span>`;

  /* ---------------- Helpers ---------------- */
  const H = 3600e3, DAY = 864e5, esc = DM.esc, t = DM.t;
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const stName = (s) => t("s" + cap(s)), sevName = (s) => t("v" + cap(s)), srcName = (s) => t("o" + cap(s));
  const typeName = (x) => t({ ac: "tAc", solar: "tSolar", ccms: "tCcms" }[x]);
  const cityName = (id) => { const c = Shell.cityById[id]; return c ? Shell.cityName(c) : id; };
  const loc = () => (DM.lang === "hi" ? "hi-IN" : "en-IN");
  const fdt = (ms) => (ms ? new Intl.DateTimeFormat(loc(), { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: DM.TZ }).format(ms) : "—");
  const dur = (ms) => { const m = Math.max(0, Math.round(Math.abs(ms) / 60000)); return m < 60 ? m + " min" : m < 2880 ? `${Math.floor(m / 60)} h${m < 600 && m % 60 ? ` ${m % 60} min` : ""}` : Math.round(m / 1440) + " days"; };
  const rs = (n) => "₹" + DM.int(n || 0);
  const crewShort = (c) => (st.city === "all" ? c : c.replace(/ ·.*/, ""));
  const sevBadge = (s) => `<span class="sv sv-${s}">${DM.icon(s === "minor" ? "info" : "alert", "icon xs")}${sevName(s)}</span>`;
  const stBadge = (s) => `<span class="lb k-${s}"><i></i>${stName(s)}</span>`;
  function slaText(tk) {
    const s = T.sla(tk);
    return { ok: `${dur(s.left)} left`, risk: `${dur(s.left)} left`, breached: `${dur(s.left)} overdue`, paused: `Paused · ${dur(s.left)} ${s.left < 0 ? "overdue" : "left"}`, met: "Within SLA", missed: `${dur(s.left)} late`, na: "—" }[s.cls];
  }
  const slaBadge = (tk) => { const s = T.sla(tk), ic = { ok: "timer", risk: "timer", breached: "alert", paused: "clock", met: "check", missed: "alert", na: "" }[s.cls]; return `<span class="sla x-${s.cls}">${ic ? DM.icon(ic, "icon xs") : ""}${slaText(tk)}</span>`; };
  const place = (a) => (a.type === "ac" && a.pole ? `${a.road} · ${a.pole}` : a.site || a.road || a.store || "—");
  const maskPhone = (p) => (p ? "••••••" + p.slice(-4) : "");
  const extras = (tk) => { const n = T.affected(tk), rp = T.repeats(tk.asset), e = T.escLevel(tk); return (n ? `<span class="chip tiny bad">${n} lights dark</span>` : "") + (T.isOpen(tk) && e ? `<span class="chip tiny warn" title="Escalated to ${T.ESC[e]}">L${e}</span>` : "") + (tk.complaints > 1 ? `<span class="chip tiny">${tk.complaints} complaints</span>` : "") + (rp >= T.REPEAT ? `<span class="chip tiny" title="${rp} tickets on this asset in 30 days">${rp}× in 30 d</span>` : "") + (tk.reopened ? `<span class="chip tiny">Reopened</span>` : ""); };

  /* ---------------- State (mirrored to the URL) ---------------- */
  const U = new URLSearchParams(location.search);
  const st = {
    city: Shell.getCity(), status: U.get("status") || "open", sev: U.get("sev") || "", sla: U.get("sla") || "", type: U.get("type") || "", code: U.get("code") || "", crew: U.get("crew") || "",
    src: U.get("src") || "", q: U.get("q") || "", qv: U.get("qv") || "", sort: { k: "sla", dir: 1 }, page: 1, per: 25, sel: new Set(), view: localStorage.getItem("dm_tkview") === "board" ? "board" : "list"
  };
  const QV = {
    dark: { k: "qDark", test: (x) => T.affected(x) > 1 },
    late: { k: "qLate", test: (x) => T.isOpen(x) && T.sla(x).left < -DAY },
    spares: { k: "qSpares", test: (x) => x.status === "hold" && x.hold === "spares" },
    citizen: { k: "qCitizen", test: (x) => x.source === "citizen" || x.complaints > 0 },
    repeat: { k: "qRepeat", test: (x) => T.repeats(x.asset) >= T.REPEAT },
    reopened: { k: "qReopened", test: (x) => x.reopened > 0 }
  };
  const SLAS = [["breached", "SLA breached"], ["risk", "Due soon"], ["ok", "On time"], ["paused", "Clock paused"], ["met", "Repaired within SLA"], ["missed", "Repaired late"]];
  if (!["open", "all", ...T.STATUS].includes(st.status)) st.status = "open";
  if (!QV[st.qv]) st.qv = "";
  function syncUrl(id) {
    const p = new URLSearchParams();
    if (st.status !== "open") p.set("status", st.status);
    ["sev", "sla", "type", "code", "crew", "src", "q", "qv"].forEach((k) => st[k] && p.set(k, st[k]));
    if (id) p.set("id", id);
    history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : ""));
  }
  const inCity = () => (st.city === "all" ? T.list : T.list.filter((x) => x.city === st.city));
  const statusHit = (x) => st.status === "all" || (st.status === "open" ? T.isOpen(x) : x.status === st.status);
  function match(items, ignoreStatus) {
    const q = st.q.trim().toLowerCase(), v = QV[st.qv];
    return items.filter((x) => {
      if (!ignoreStatus && !statusHit(x)) return false;
      if ((st.sev && x.sev !== st.sev) || (st.type && x.type !== st.type) || (st.code && x.code !== st.code) || (st.crew && x.crew !== st.crew) || (st.src && x.source !== st.src)) return false;
      if (st.sla && T.sla(x).cls !== st.sla) return false;
      if (v && !v.test(x)) return false;
      if (!q) return true;
      const a = T.assetOf(x) || {};
      return [x.id, x.asset, x.label, x.crew, x.caller, x.desc, a.road, a.pole, a.site, a.ccms].some((f) => f && String(f).toLowerCase().includes(q));
    });
  }
  const slaKey = (x) => (T.isOpen(x) ? T.sla(x).left : 1e15 - (x.resolvedAt || 0));
  const COLS = [
    { k: "id", h: "Ticket", v: (x) => x.created, html: (x) => `<span class="tkc"><b>${x.id}</b><small>${srcName(x.source)} · ${dur(Date.now() - x.created)} ago</small></span>` },
    { k: "label", h: "Fault · asset", v: (x) => x.label, html: (x) => { const a = T.assetOf(x); return `<span class="idc">${sym(a)}<span class="tk-fault"><b title="${esc(x.label)}">${esc(x.label)}</b><small>${x.asset}</small></span></span>`; } },
    { k: "sev", h: "Priority", v: (x) => T.SEVS.indexOf(x.sev), html: (x) => sevBadge(x.sev) },
    { k: "status", h: "Status", v: (x) => T.STATUS.indexOf(x.status), html: (x) => `<span class="tkc">${stBadge(x.status)}${x.status === "hold" ? `<small>${esc(T.holdOf(x.hold).label)}</small>` : x.cancelled ? `<small>${esc(x.cancelled)}</small>` : ""}</span>` },
    { k: "sla", h: "SLA", v: slaKey, html: slaBadge },
    { k: "loc", h: "Location · crew", v: (x) => cityName(x.city) + place(T.assetOf(x)), html: (x) => { const p = place(T.assetOf(x)); return `<span class="tkc"><span class="ell" title="${esc(p)}">${esc(p)}</span><small>${esc(cityName(x.city))} · ${x.crew ? esc(x.crew.replace(/ ·.*/, "")) : `<span class="bad">Unassigned</span>`}</small></span>`; } },
    { k: "flags", h: "Notes", v: (x) => -T.affected(x) - T.escLevel(x) / 10, html: (x) => `<span class="flags">${extras(x) || "—"}</span>` }
  ];
  function filtered() {
    const out = match(inCity()), col = COLS.find((c) => c.k === st.sort.k), dir = st.sort.dir, keys = new Map(out.map((x) => [x, col.v(x)]));
    return out.sort((x, y) => { const a = keys.get(x), b = keys.get(y); return (a < b ? -1 : a > b ? 1 : x.id < y.id ? -1 : 1) * dir; });
  }

  /* ======================================================================
     Key figures, status flow, filters
     ====================================================================== */
  function renderKpis() {
    const k = T.kpis(inCity());
    const card = (key, n, tone, sub, on) => `<button class="tk-kpi ${tone}" data-kpi="${key}" aria-pressed="${on}"><span class="tk-kl">${t({ open: "kOpen", breached: "kBreached", risk: "kRisk", unassigned: "kUnassigned", verify: "kVerify", met: "kSla" }[key])}</span><b class="tnum">${n}</b><small>${sub}</small></button>`;
    const only = (o) => ["status", "sla", "sev", "type", "code", "crew", "src", "q", "qv"].every((x) => st[x] === (o[x] || (x === "status" ? "open" : "")));
    $("#kpis").innerHTML =
      card("open", DM.int(k.open), "", `${k.critical} critical · ${DM.int(k.dark)} lights dark`, only({})) +
      card("breached", DM.int(k.breached), k.breached ? "t-bad" : "", `Est. penalty ${DM.rupees(k.penalty)}`, only({ sla: "breached" })) +
      card("risk", DM.int(k.risk), k.risk ? "t-warn" : "", "Under 25% of time left", only({ sla: "risk" })) +
      card("unassigned", DM.int(k.unassigned), k.unassigned ? "t-warn" : "", "Need a crew", only({ status: "new" })) +
      card("verify", DM.int(k.verify), "", "Repaired, not yet closed", only({ status: "resolved" })) +
      card("met", k.sla == null ? "—" : DM.num(k.sla, 1) + "%", "", k.mttr == null ? "No repairs yet" : `Average repair ${DM.num(k.mttr, 1)} h · 30 days`, only({ status: "all", sla: "missed" }));
    $("#tkTotal").textContent = `${DM.int(k.raised24)} raised, ${DM.int(k.fixed24)} resolved in 24 h${st.city === "all" ? "" : " · " + cityName(st.city)}`;
    $("#navFaults").textContent = k.open;
    $("#bellCount").textContent = k.breached > 99 ? "99+" : k.breached; $("#bellCount").dataset.count = k.breached;
    $("#bellBtn").title = $("#bellBtn").ariaLabel = `${k.breached} tickets past their SLA`;

    const quiet = T.silent(st.city), el = $("#silent"); el.hidden = !quiet.length;
    if (quiet.length) el.innerHTML = `${DM.icon("wifi", "icon icon-sm")}<span><b>${DM.int(quiet.length)} silent device${quiet.length > 1 ? "s" : ""}</b> with no ticket. Longest: ${dur(Date.now() - quiet[0].offline)}.</span><button class="btn btn-ghost btn-sm" type="button" data-act="silent">Review</button>`;
  }
  function renderFlow() {
    const items = match(inCity(), true), n = Object.fromEntries(T.STATUS.map((s) => [s, 0])); items.forEach((x) => n[x.status]++);
    const open = T.OPEN.reduce((a, s) => a + n[s], 0);
    const b = (k, label, c) => `<button type="button" class="fl k-${k}" data-status="${k}" aria-pressed="${st.status === k}"><i></i>${label}<b class="tnum">${DM.int(c)}</b></button>`;
    $("#flow").innerHTML = b("open", t("sAllOpen"), open) + T.STATUS.map((s) => b(s, stName(s), n[s])).join("") + b("all", t("sAll"), items.length);
    $("#flow").hidden = st.view === "board";
  }
  function renderFilters() {
    const opt = (v, l, cur) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(l)}</option>`;
    const base = inCity();
    const fill = (id, any, opts, cur) => ($("#" + id).innerHTML = opt("", t(any), cur) + opts.map(([v, l]) => opt(v, l, cur)).join(""));
    fill("fSev", "kAnySev", T.SEVS.map((s) => [s, sevName(s)]), st.sev);
    fill("fSla", "kAnySla", SLAS, st.sla);
    fill("fType", "kAnyType", R.CATS.map((c) => [c, typeName(c)]), st.type);
    const codes = new Map(); base.forEach((x) => { if (!st.type || x.type === st.type) codes.set(x.code, x.label); });
    if (st.code && !codes.has(st.code)) st.code = "";
    fill("fCode", "kAnyCode", [...codes].sort((a, b) => (a[1] < b[1] ? -1 : 1)), st.code);
    const crews = [...new Set(base.map((x) => x.crew).filter(Boolean))].sort();
    if (st.crew && !crews.includes(st.crew)) st.crew = "";
    fill("fCrew", "kAnyCrew", crews.map((c) => [c, crewShort(c)]), st.crew);
    fill("fSrc", "kAnySrc", T.SOURCES.map((s) => [s, srcName(s)]), st.src);
    if (document.activeElement !== $("#q")) $("#q").value = st.q;
    $("#clearBtn").hidden = !(st.sev || st.sla || st.type || st.code || st.crew || st.src || st.q || st.qv);
    const pool = base.filter(statusHit);
    $("#quick").innerHTML = Object.entries(QV).map(([k, v]) => { const n = pool.filter(v.test).length; return n || st.qv === k ? `<button type="button" class="fchip-x" data-qv="${k}" aria-pressed="${st.qv === k}">${t(v.k)} <b class="tnum">${DM.int(n)}</b></button>` : ""; }).join("");
  }

  /* ======================================================================
     List (table on wide screens, cards on phones) and board
     ====================================================================== */
  let rows = [];
  const ck = (x) => `<input type="checkbox" data-ck="${x.id}" ${st.sel.has(x.id) ? "checked" : ""} aria-label="Select ${x.id}">`;
  const nextBtn = (x) => { const n = T.NEXT[x.status]; return `<button type="button" class="btn btn-ghost btn-sm" data-do="${n}" data-id="${x.id}">${T.ACTIONS[n].label}</button>`; };
  function renderList() {
    const board = st.view === "board", mobile = matchMedia("(max-width: 1300px)").matches;
    $$("#viewSeg button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.view === st.view));
    $("#tableWrap").hidden = board || mobile; $("#cardList").hidden = board || !mobile; $("#board").hidden = !board; $("#pager").hidden = board;
    if (board) { renderBoard(); return; }
    rows = filtered();
    const pages = Math.max(1, Math.ceil(rows.length / st.per)); st.page = Math.min(st.page, pages);
    const slice = rows.slice((st.page - 1) * st.per, st.page * st.per);
    $("#regCount").textContent = `· ${DM.int(rows.length)}`;
    if (!rows.length) {
      const empty = `<div class="empty">${DM.icon("check", "icon icon-lg")}<p>${t("kNoMatch")}</p><button class="btn btn-ghost btn-sm" type="button" data-act="clear">${t("kClear")}</button></div>`;
      $("#tableWrap").innerHTML = empty; $("#cardList").innerHTML = `<li>${empty}</li>`;
    } else if (mobile) {
      $("#cardList").innerHTML = slice.map((x) => { const a = T.assetOf(x); return `<li class="acard tcard sev-${x.sev} ${st.sel.has(x.id) ? "sel" : ""}" data-row="${x.id}"><label class="ck">${ck(x)}</label>
        <div class="ac-body"><div class="ac-top">${sym(a)}<b title="${esc(x.label)}">${esc(x.label)}</b></div>
          <div class="ac-badges">${sevBadge(x.sev)} ${stBadge(x.status)} ${slaBadge(x)}</div>
          <div class="ac-loc subtle">${esc(cityName(x.city))} · ${esc(place(a))}</div>
          <div class="ac-meta subtle">${x.id} · ${x.asset} · ${x.crew ? esc(crewShort(x.crew)) : `<span class="bad">Unassigned</span>`}</div>
          <div class="tc-foot"><span class="flags">${extras(x)}</span>${nextBtn(x)}</div></div>
        <button class="icon-btn sm" type="button" data-open="${x.id}" aria-label="Open ${x.id}">${DM.icon("chevron", "icon icon-sm rot")}</button></li>`; }).join("");
    } else {
      $("#tableWrap").innerHTML = `<table class="table reg-table tk-table"><thead><tr><th class="ck"><input type="checkbox" id="ckAll" ${slice.every((x) => st.sel.has(x.id)) ? "checked" : ""} aria-label="Select all on this page"></th>
        ${COLS.map((c) => `<th data-sort="${c.k}" ${st.sort.k === c.k ? `aria-sort="${st.sort.dir > 0 ? "ascending" : "descending"}"` : ""} tabindex="0">${c.h}</th>`).join("")}<th class="act"><span class="sr-only">Next step</span></th></tr></thead><tbody>
        ${slice.map((x) => `<tr data-row="${x.id}" class="sev-${x.sev} ${st.sel.has(x.id) ? "sel" : ""}"><td class="ck">${ck(x)}</td>${COLS.map((c) => `<td>${c.html(x)}</td>`).join("")}<td class="act">${nextBtn(x)}</td></tr>`).join("")}</tbody></table>`;
    }
    const from = rows.length ? (st.page - 1) * st.per + 1 : 0, to = Math.min(rows.length, st.page * st.per);
    const pg = (p, l, off, name) => `<button class="icon-btn sm" type="button" data-page="${p}" ${off ? "disabled" : ""} aria-label="${name}">${l}</button>`;
    $("#pager").innerHTML = `<span class="subtle tnum">${DM.int(from)}–${DM.int(to)} of ${DM.int(rows.length)}</span><span class="pg">${pg(st.page - 1, "‹", st.page === 1, "Previous page")}<span class="tnum pg-n">${st.page} / ${pages}</span>${pg(st.page + 1, "›", st.page === pages, "Next page")}</span>`;
    renderSel();
  }
  const BOARD = ["new", "assigned", "progress", "hold", "resolved"], PER_COL = 20;
  function renderBoard() {
    const items = match(inCity(), true).filter((x) => x.status !== "closed");
    rows = items; $("#regCount").textContent = `· ${DM.int(items.length)}`;
    const keep = $("#board").scrollLeft, tops = Object.fromEntries($$(".bcol").map((c) => [c.dataset.col, c.querySelector("ul").scrollTop]));
    $("#board").innerHTML = BOARD.map((s) => {
      const col = items.filter((x) => x.status === s).map((x) => [slaKey(x), x]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
      return `<section class="bcol k-${s}" data-col="${s}" aria-label="${stName(s)}"><header><span class="lb k-${s}"><i></i>${stName(s)}</span><b class="tnum">${DM.int(col.length)}</b></header><ul>
        ${col.slice(0, PER_COL).map((x) => { const a = T.assetOf(x); return `<li class="bcard sev-${x.sev}" draggable="true" data-row="${x.id}"><button type="button" class="bc-open" data-open="${x.id}">${sym(a)}<span>${esc(x.label)}</span></button>
          <small class="subtle">${x.asset} · ${esc(st.city === "all" ? cityName(x.city) : place(a))}</small>
          <div class="bc-b">${sevBadge(x.sev)}${slaBadge(x)}</div>${extras(x) ? `<div class="flags">${extras(x)}</div>` : ""}
          <div class="bc-f"><small>${x.crew ? esc(crewShort(x.crew)) : `<span class="bad">Unassigned</span>`}</small>${nextBtn(x)}</div></li>`; }).join("") || `<li class="bnone subtle">None</li>`}
        ${col.length > PER_COL ? `<li><button type="button" class="btn-link" data-more="${s}">See all ${DM.int(col.length)} in the list</button></li>` : ""}</ul></section>`;
    }).join("");
    $("#board").scrollLeft = keep; $$(".bcol").forEach((c) => { c.querySelector("ul").scrollTop = tops[c.dataset.col] || 0; });
    renderSel();
  }

  const BULK = [["assign", "users"], ["start", "wrench"], ["hold", "clock"], ["resume", "undo"], ["resolve", "check"], ["close", "shield"], ["priority", "alert"], ["escalate", "up"], ["cancel", "trash"]];
  function renderSel() {
    [...st.sel].forEach((id) => { if (!T.byId(id)) st.sel.delete(id); });
    const n = st.view === "board" ? 0 : st.sel.size, slice = rows.slice((st.page - 1) * st.per, st.page * st.per), b = $("#selBanner");
    const page = n && slice.length && slice.every((x) => st.sel.has(x.id)), all = n && rows.length && rows.every((x) => st.sel.has(x.id));
    b.hidden = !(page && rows.length > slice.length);
    if (!b.hidden) b.innerHTML = all ? `All ${DM.int(rows.length)} matching tickets are selected. <button class="btn-link" type="button" data-act="selnone">Clear selection</button>` : `All ${slice.length} on this page are selected. <button class="btn-link" type="button" data-act="selall">Select all ${DM.int(rows.length)} matching</button>`;
    $("#bulkBar").hidden = !n; document.body.classList.toggle("has-bulk", !!n); if (!n) return;
    $("#bulkN").innerHTML = `<b class="tnum">${DM.int(n)}</b> selected`;
    const sel = [...st.sel].map(T.byId);
    $("#bulkActions").innerHTML = BULK.map(([a, ic]) => { const ok = sel.filter((x) => !T.eligible(a, x)).length, l = T.ACTIONS[a].label; return ok ? `<button class="bbtn" type="button" data-bulk="${a}" title="${l}: ${ok} of ${n}" aria-label="${l} (${ok} of ${n})">${DM.icon(ic, "icon icon-sm")}<span>${l}</span>${ok !== n ? `<em class="tnum">${DM.int(ok)}</em>` : ""}</button>` : ""; }).join("") +
      `<span class="bsep"></span><button class="bbtn" type="button" data-bulk="sheets" title="Print job sheets" aria-label="Print job sheets">${DM.icon("printer", "icon icon-sm")}<span>Job sheets</span></button><button class="bbtn" type="button" data-bulk="export" title="Export CSV" aria-label="Export CSV">${DM.icon("download", "icon icon-sm")}<span>Export</span></button>`;
  }

  /* ======================================================================
     Performance
     ====================================================================== */
  function renderPerf() {
    const items = inCity(), now = new Date();
    const dayOf = (ms) => Math.floor((ms + 5.5 * H) / DAY), today = dayOf(+now), days = Array.from({ length: 14 }, (_, i) => ({ d: today - 13 + i, a: 0, b: 0 }));
    items.forEach((x) => { const i = dayOf(x.created) - days[0].d; if (days[i]) days[i].a++; if (x.resolvedAt && !x.cancelled) { const j = dayOf(x.resolvedAt) - days[0].d; if (days[j]) days[j].b++; } });
    const top = Math.max(4, ...days.map((d) => Math.max(d.a, d.b))), step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find((s) => top / s <= 4) || 1000, max = Math.ceil(top / step) * step;
    const fd = (d, o) => new Intl.DateTimeFormat(loc(), { timeZone: "UTC", ...o }).format(d.d * DAY);
    $("#trLegend").innerHTML = `<span><i class="c1"></i>${t("kRaised")}</span><span><i class="c2"></i>${t("kResolvedL")}</span>`;
    $("#trend").innerHTML = `<div class="tr-plot" role="img" aria-label="Tickets raised and resolved per day for 14 days. Raised ${days.reduce((s, d) => s + d.a, 0)}, resolved ${days.reduce((s, d) => s + d.b, 0)}.">
      ${Array.from({ length: max / step + 1 }, (_, i) => `<span class="tr-g" style="bottom:${(i * step / max) * 100}%"><em>${i * step}</em></span>`).join("")}
      <div class="tr-days">${days.map((d) => `<div class="tr-d" tabindex="0"><i class="c1" style="height:${(d.a / max) * 100}%"></i><i class="c2" style="height:${(d.b / max) * 100}%"></i><span class="tr-tip"><b>${fd(d, { day: "numeric", month: "short" })}</b>${t("kRaised")} ${d.a}<br>${t("kResolvedL")} ${d.b}</span></div>`).join("")}</div></div>
      <div class="tr-x" aria-hidden="true">${days.map((d) => `<span>${fd(d, { day: "numeric" })}</span>`).join("")}</div>`;

    const m = new Map(), from = Date.now() - 30 * DAY;
    items.forEach((x) => { if (x.created > from && !x.cancelled) { const e = m.get(x.code) || { code: x.code, label: x.label, n: 0 }; e.n++; m.set(x.code, e); } });
    const f = [...m.values()].sort((a, b) => b.n - a.n).slice(0, 7), fm = f.length ? f[0].n : 1;
    $("#topFaults").innerHTML = f.map((x) => `<li><button type="button" data-code="${x.code}"><span>${esc(x.label)}</span><b class="tnum">${DM.int(x.n)}</b><i><em style="width:${(x.n / fm) * 100}%"></em></i></button></li>`).join("") || `<li class="subtle">No faults</li>`;

    const cr = T.crewLoad(st.city).sort((a, b) => b.breached - a.breached || b.open - a.open), show = cr.slice(0, 8);
    $("#cwHint").textContent = cr.length > show.length ? `Top ${show.length} of ${cr.length} by overdue tickets` : "";
    $("#crews").innerHTML = `<table class="crew-t"><thead><tr><th>Crew</th><th class="num">Open</th><th class="num">Overdue</th><th class="num">Fixed, 30 d</th><th class="num">In SLA</th><th class="num">Avg. repair</th></tr></thead><tbody>${show.map((c) => `<tr><th scope="row"><button type="button" class="lnk" data-crew="${esc(c.crew)}">${esc(crewShort(c.crew))}</button></th>
      <td class="num">${c.open}</td><td class="num ${c.breached ? "bad" : ""}">${c.breached}</td><td class="num">${c.done}</td><td class="num">${c.done ? DM.num((c.met / c.done) * 100, 0) + "%" : "—"}</td><td class="num">${c.done ? DM.num(c.hrs / c.done, 1) + " h" : "—"}</td></tr>`).join("")}</tbody></table>`;

    const seen = new Set(), rp = [];
    items.forEach((x) => { if (!seen.has(x.asset)) { seen.add(x.asset); const n = T.repeats(x.asset); if (n >= T.REPEAT) rp.push({ id: x.asset, n }); } });
    rp.sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : 1));
    $("#repeats").innerHTML = rp.slice(0, 7).map((x) => { const a = R.byId(x.id); return `<li><button type="button" data-asset="${x.id}">${sym(a)}<span><b>${x.id}</b><small>${esc(cityName(a.city))} · ${esc(place(a))}</small></span><b class="tnum">${x.n}×</b></button></li>`; }).join("") || `<li class="subtle">None in the last 30 days</li>`;
  }

  /* ======================================================================
     Ticket detail
     ====================================================================== */
  let dwId = null, dwTab = "details";
  const kv = (pairs) => `<dl class="kv">${pairs.filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
  function openDrawer(id, tab) {
    if (!T.byId(id)) return; dwId = id; dwTab = tab || "details"; renderDrawer();
    if (!$("#drawer").open) $("#drawer").showModal(); syncUrl(id);
  }
  /* What the device itself says now — the evidence for closing a ticket */
  function telemetry(x) {
    const a = T.assetOf(x), h = R.health(a);
    if (x.code === "CHECK" || !h) return { ok: null, text: h ? `Device reports ${h === "working" ? "normal" : h === "faulty" ? "a fault" : "no communication"}` : "No live readings (asset is not installed)" };
    const up = T.upstream(x.asset);
    return h === "working" ? { ok: true, text: "Device reports normal" } : { ok: false, text: up ? `Still without supply because of ${up.id} at ${up.asset}` : h === "faulty" ? "Device still reports a fault" : "Device is not communicating" };
  }
  function renderDrawer() {
    const x = T.byId(dwId); if (!x) { $("#drawer").close(); return; }
    const a = T.assetOf(x), s = T.sla(x), n = T.affected(x), up = T.isOpen(x) ? T.upstream(x.asset) : null, lvl = T.escLevel(x), tel = telemetry(x), next = T.NEXT[x.status], pen = T.penalty(x), ph = T.photos(x.id);
    const others = Object.keys(T.ACTIONS).filter((k) => k !== next && !T.eligible(k, x));
    let body = "";
    if (dwTab === "details") {
      body = `<div class="sla-box x-${s.cls}"><div><span>${slaBadge(x)}</span><small>${s.cls === "na" ? "Cancelled" : T.isOpen(x) ? `Due ${fdt(x.due)} · ${T.SLA_H[x.sev]} h target` : `Resolved ${fdt(x.resolvedAt)} · due ${fdt(x.due)}`}</small></div><div class="sla-bar"><i style="width:${s.pct}%"></i></div></div>` +
        kv([
          ["Fault", `${esc(x.label)} ${sevBadge(x.sev)}`],
          ["Asset", `<a href="assets.html?id=${encodeURIComponent(x.asset)}">${x.asset}</a> · ${typeName(x.type)}`],
          ["Location", `${esc(place(a))} · ${esc(cityName(x.city))}${a.ward ? ` · Ward ${a.ward}` : ""}`],
          x.type === "ac" && a.ccms ? ["Fed from", `${a.ccms} · feeder ${a.feeder} · phase ${a.phase}`] : null,
          ["Crew", x.crew ? esc(x.crew) : `<span class="bad">Unassigned</span>`],
          x.status === "hold" ? ["On hold", `${esc(T.holdOf(x.hold).label)} since ${fdt(x.holdSince)}${T.holdOf(x.hold).pauses ? " · SLA clock stopped" : " · SLA clock still running"}`] : null,
          ["Source", srcName(x.source) + (x.complaints ? ` · ${x.complaints} complaint${x.complaints > 1 ? "s" : ""}` : "")],
          x.caller || x.phone ? ["Reported by", `${esc(x.caller || "—")}${x.phone ? ` · <span class="mono">${maskPhone(x.phone)}</span>` : ""}`] : null,
          x.desc ? ["Description", esc(x.desc)] : null,
          ["Detected · raised", `${fdt(x.since)} · ${fdt(x.created)}`],
          lvl && T.isOpen(x) ? ["Escalation", `Level ${lvl} — ${T.ESC[lvl]}`] : null,
          pen ? ["Estimated penalty", `${rs(pen)} <span class="subtle">(sample rate ${rs((C.business.slaPenaltyPerHour || {})[x.sev])} per late hour)</span>`] : null,
          x.cause && !T.isOpen(x) ? ["Cause · repair", `${esc(x.cause)} · ${esc(x.fix)}${x.parts ? ` · parts: ${esc(x.parts)}` : ""}`] : null,
          x.cancelled ? ["Cancelled", esc(x.cancelled) + (x.dup ? ` · <button class="lnk" type="button" data-open="${esc(x.dup)}">${esc(x.dup)}</button>` : "")] : null,
          ["Telemetry now", `<span class="${tel.ok === false ? "bad" : tel.ok ? "good" : ""}">${esc(tel.text)}</span>`]
        ]);
    } else if (dwTab === "timeline") {
      body = `<form id="cmForm" class="cm"><label class="fld"><span>Add a comment</span><textarea id="cmText" rows="2" maxlength="500" required></textarea></label><button class="btn btn-ghost btn-sm">Add comment</button></form>
        <ol class="tl">${x.ev.slice().sort((p, q) => q.ts - p.ts).map((e) => `<li class="e-${e.kind}"><span class="tl-dot"></span><div><b>${esc(e.text)}</b><small class="subtle">${fdt(e.ts)} · ${esc(e.by)}</small></div></li>`).join("")}</ol>`;
    } else if (dwTab === "photos") {
      body = `<p class="small subtle">Photo proof of the repair, up to ${T.MAX_PHOTOS}. Photos are reduced in size and lose their GPS data before saving.</p>
        ${ph.length < T.MAX_PHOTOS ? `<div class="ph-add">${["Before", "After"].map((k) => `<label class="file-drop"><input type="file" accept="image/*" data-photo="${k}">${DM.icon("upload")}<span>${k} photo</span></label>`).join("")}</div>` : ""}
        <div class="ph-grid">${ph.map((p, i) => `<figure><img src="${p.url}" alt="${esc(p.tag)} photo for ${x.id}"><figcaption><b>${esc(p.tag)}</b> ${fdt(p.ts)}<button class="btn-link" type="button" data-rmphoto="${i}">Remove</button></figcaption></figure>`).join("") || `<p class="subtle">No photos yet</p>`}</div>`;
    } else {
      const past = T.forAsset(x.asset);
      body = `<a class="conn-card" href="assets.html?id=${encodeURIComponent(x.asset)}">${sym(a)}<span><b>${x.asset}</b><small>${esc(a.make)} ${esc(a.model)} · ${esc(R.lifeLabel(a.life))}</small></span></a>
        ${kv([["Warranty", ({ ok: "In warranty", soon: "Ends within 90 days", expired: "Out of warranty", na: "—" })[R.warrantyState(a)] + (a.warranty ? ` · ${new Intl.DateTimeFormat(loc(), { day: "2-digit", month: "short", year: "numeric", timeZone: DM.TZ }).format(a.warranty)}` : "")], ["Serial no.", `<span class="mono">${esc(a.serial)}</span>`], ["Tickets, 30 days", String(T.repeats(x.asset))]])}
        <p class="small subtle">All tickets on this asset</p><ul class="past">${past.map((p) => `<li><button type="button" class="conn-card" data-open="${p.id}"><span class="lb k-${p.status}"><i></i></span><span><b>${esc(p.label)}</b><small>${p.id} · ${fdt(p.created)} · ${stName(p.status)}</small></span></button></li>`).join("")}</ul>`;
    }
    const top = $("#drawer").scrollTop;
    DM.fill($("#drawer"), `<div class="dw-in"><header class="dw-head">${sym(a, "lg")}<div class="dw-title"><h2 id="dwTitle">${x.id}</h2><p class="subtle">${esc(x.label)} · ${x.asset}</p><div class="dw-badges">${stBadge(x.status)}${sevBadge(x.sev)}${extras(x)}</div></div>
        <button class="icon-btn" type="button" data-act="dwclose" aria-label="Close">${DM.icon("close")}</button></header>
      ${n > 0 ? `<div class="dw-alert">${DM.icon("alert", "icon icon-sm")}<span><b>${n} lights have no supply</b> until this panel is repaired. They don't need tickets of their own.</span></div>` : ""}
      ${up ? `<div class="dw-alert">${DM.icon("alert", "icon icon-sm")}<span>The panel feeding this light is also faulty: <button class="lnk" type="button" data-open="${up.id}">${up.id}</button>. Repair that first.</span></div>` : ""}
      <div class="dw-quick"><button class="btn btn-primary btn-sm" type="button" data-one="${next}">${T.ACTIONS[next].label}</button>
        ${a.lat ? `<a class="btn btn-ghost btn-sm" href="map.html?d=${encodeURIComponent(x.asset)}">${DM.icon("map", "icon icon-sm")}Map</a><a class="btn btn-ghost btn-sm" href="https://www.google.com/maps/dir/?api=1&destination=${a.lat.toFixed(6)},${a.lng.toFixed(6)}" target="_blank" rel="noopener noreferrer">${DM.icon("nav", "icon icon-sm")}Navigate</a>` : ""}
        <a class="btn btn-ghost btn-sm" href="https://wa.me/?text=${encodeURIComponent(jobText(x))}" target="_blank" rel="noopener noreferrer">${DM.icon("phone", "icon icon-sm")}WhatsApp</a>
        <button class="btn btn-ghost btn-sm" type="button" data-act="sheet">${DM.icon("printer", "icon icon-sm")}Job sheet</button></div>
      ${others.length ? `<div class="dw-acts tk-acts">${others.map((k) => `<button class="bbtn" type="button" data-one="${k}">${T.ACTIONS[k].label}</button>`).join("")}</div>` : ""}
      <div class="dw-tabs" role="tablist">${[["details", "kDetails"], ["timeline", "kTimeline"], ["photos", "kPhotos"], ["asset", "kAsset"]].map(([k, l]) => `<button type="button" role="tab" aria-selected="${dwTab === k}" data-tab="${k}">${t(l)}${k === "photos" && ph.length ? ` (${ph.length})` : ""}</button>`).join("")}</div>
      <div class="dw-body" role="tabpanel">${body}</div></div>`);
    $("#drawer").scrollTop = top;
  }
  /* Message for the crew. Never contains the complainant's name or number. */
  function jobText(x) {
    const a = T.assetOf(x);
    return [`${x.id} (${x.sev})`, x.label, `${typeName(x.type)} ${x.asset}`, `${place(a)}, ${cityName(x.city)}`, T.isOpen(x) ? `Repair by ${fdt(x.due)}` : statusLine(x), a.lat ? `https://www.google.com/maps/search/?api=1&query=${a.lat.toFixed(6)},${a.lng.toFixed(6)}` : ""].filter(Boolean).join("\n");
  }
  const statusLine = (x) => T.statusLabel(x.status);
  function addPhoto(file, tag) {
    const id = dwId; if (!file) return;
    if (!/^image\//.test(file.type) || file.size > 25e6) { DM.toast({ title: "Photo not added", body: "Choose an image smaller than 25 MB.", type: "warn" }); return; }
    const url = URL.createObjectURL(file), img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); DM.toast({ title: "Photo not added", body: "This image format can't be read here. Use JPG or PNG.", type: "warn" }); };
    img.onload = () => {
      const k = Math.min(1, 800 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      const r = T.addPhoto(id, c.toDataURL("image/jpeg", 0.65), tag);
      if (r === "ok") DM.toast({ title: `${tag} photo added`, body: id, type: "good", timeout: 2500 });
      else DM.toast({ title: "Photo not added", body: r === "max" ? `Up to ${T.MAX_PHOTOS} photos per ticket.` : "This browser's storage is full. Remove some photos first.", type: "warn" });
      refresh();
    };
    img.src = url;
  }

  /* ======================================================================
     Dialogs
     ====================================================================== */
  const modal = () => $("#modal"), closeModal = () => modal().open && modal().close();
  const mHead = (title, sub) => `<header class="md-head"><div><h2 id="mdTitle">${title}</h2>${sub ? `<p class="subtle small">${sub}</p>` : ""}</div><button class="icon-btn" type="button" data-act="mdclose" aria-label="Close">${DM.icon("close")}</button></header>`;
  function openModal(html, wide) {
    const m = modal(); m.className = "modal" + (wide ? " wide" : ""); DM.fill(m, html); if (!m.open) m.showModal();
    const f = m.querySelector(".md-body select, .md-body input:not([type=file]), .md-body textarea, .md-body .btn-primary"); if (f) f.focus();
  }
  const sel = (id, label, opts, cur) => `<label class="fld"><span>${label}</span><select id="${id}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  const foot = (label, off) => `<p class="error-text" id="actErr" role="alert"></p><footer class="md-foot"><button type="button" class="btn btn-ghost" data-act="mdclose">Cancel</button><button type="submit" class="btn btn-primary" ${off ? "disabled" : ""}>${label}</button></footer>`;
  const crewOpts = (cityId) => { const load = Object.fromEntries(T.crewLoad(cityId).map((c) => [c.crew, c])); return R.crewsFor(cityId).map((c) => [c, `${c.replace(/ ·.*/, "")} · ${load[c].open} open${load[c].breached ? `, ${load[c].breached} overdue` : ""}`]); };

  let pending = null;
  function openAction(action, ids) {
    const items = ids.map(T.byId).filter(Boolean), ok = [], skip = {};
    items.forEach((x) => { const why = T.eligible(action, x); if (why) (skip[why] = skip[why] || []).push(x.id); else ok.push(x); });
    pending = { action, ids: ok.map((x) => x.id) };
    const one = ok.length === 1 ? ok[0] : null, cities = [...new Set(ok.map((x) => x.city))], A = T.ACTIONS[action];
    if ((action === "start" || action === "resume") && ok.length && ok.length === items.length) { run({}); return; }       // nothing to ask
    let f = "";
    if (action === "assign") {
      const crews = cities.length === 1 ? crewOpts(cities[0]) : R.crewsFor(C.cities[0].id).map((c) => [c, c.replace(/ ·.*/, "") + " in each city"]);
      f = sel("pCrew", "Crew", [["auto", one ? `Zone crew (${(T.assetOf(one).crew || crews[0][0]).replace(/ ·.*/, "")})` : "Zone crew for each asset"], ...crews], "auto");
    } else if (action === "hold") f = sel("pReason", "Reason", T.HOLD.map((h) => [h.k, h.label + (h.pauses ? " — SLA clock stops" : "")]));
    else if (action === "resolve") {
      const codes = [...new Set(ok.map((x) => x.code))], causes = [...new Set(codes.flatMap((c) => T.fixFor(c)[0]))];
      f = sel("pCause", "Cause found", [...causes, "Other (explain in note)"].map((c) => [c, c])) + `<label class="fld"><span>Repair done *</span><input id="pFix" maxlength="160" value="${codes.length === 1 ? esc(T.fixFor(codes[0])[1]) : ""}"></label><label class="fld"><span>Parts used (optional)</span><input id="pParts" maxlength="160" placeholder="LED driver 70 W × 1"></label>`;
    } else if (action === "close") {
      const bad = ok.map((x) => [x, telemetry(x)]).filter(([, r]) => r.ok === false), noPhoto = ok.filter((x) => !T.photos(x.id).length).length;
      f = `<div class="ver"><p class="${bad.length ? "bad" : "good"}">${DM.icon(bad.length ? "alert" : "check", "icon icon-sm")}${bad.length ? `${DM.int(bad.length)} of ${DM.int(ok.length)} not confirmed by telemetry` : one ? esc(telemetry(one).text) : "Telemetry shows no open fault on any of these devices"}</p>${bad.length ? `<ul>${bad.slice(0, 6).map(([x, r]) => `<li>${x.asset}: ${esc(r.text)}</li>`).join("")}</ul>` : ""}${one && one.cause ? `<p>${esc(one.cause)} — ${esc(one.fix)}</p>` : ""}${noPhoto ? `<p class="subtle">${one ? "No photo proof attached" : `${DM.int(noPhoto)} without photo proof`}</p>` : ""}</div>
        ${bad.length ? `<label class="check"><input type="checkbox" id="pConfirm"> Close anyway. I have verified the repair another way.</label>` : ""}`;
    } else if (action === "reopen") f = sel("pReason", "Reason", ["Fault came back", "Repair not done properly", "Light still not working", "Closed by mistake"].map((r) => [r, r])) + `<p class="hint">The SLA clock starts again and the asset shows as faulty.</p>`;
    else if (action === "priority") f = sel("pSev", "Priority", T.SEVS.map((s) => [s, `${sevName(s)} · repair within ${T.SLA_H[s]} h of being raised`]), one ? one.sev : "major");
    else if (action === "escalate") f = one ? `<p>This goes to the <b>${T.ESC[T.escLevel(one) + 1]}</b>.</p>` : `<p>Each ticket moves up one level: ${T.ESC.slice(1).join(" → ")}.</p>`;
    else if (action === "cancel") f = sel("pReason", "Reason", T.CANCEL.map((r) => [r, r])) + (one ? `<label class="fld" id="dupBox" hidden><span>Duplicate of *</span><input id="pDup" placeholder="TKT-PUN-4101"></label>` : "") + `<p class="hint">Cancelled tickets don't count in SLA results, and the asset stops showing as faulty.</p>`;
    f += `<label class="fld"><span>Note (optional)</span><textarea id="pNote" rows="2" maxlength="300"></textarea></label>`;
    const sk = Object.entries(skip), nSk = sk.reduce((n, [, v]) => n + v.length, 0);
    openModal(`${mHead(A.label, one && items.length === 1 ? `${one.id} · ${esc(one.label)}` : `${DM.int(ok.length)} of ${DM.int(items.length)} selected tickets`)}<form class="md-body" id="actForm" novalidate>${ok.length ? f : ""}
      ${nSk ? `<details class="skip" ${ok.length ? "" : "open"}><summary>${DM.int(nSk)} will be skipped</summary><ul>${sk.map(([why, v]) => `<li><b>${v.length}</b> ${esc(why)} <span class="subtle mono">${v.slice(0, 5).join(", ")}${v.length > 5 ? "…" : ""}</span></li>`).join("")}</ul></details>` : ""}
      ${foot(A.label + (ok.length > 1 ? ` · ${DM.int(ok.length)}` : ""), !ok.length)}</form>`);
    if (action === "cancel" && one) $("#pReason").addEventListener("change", (e) => { $("#dupBox").hidden = e.target.value !== "Duplicate ticket"; });
  }
  function submitAction(e) {
    e.preventDefault(); if (!pending) return;
    const v = (id) => { const el = $("#" + id); return el ? el.value.trim() : ""; }, err = (m) => { $("#actErr").textContent = m; };
    const a = pending.action, p = { crew: v("pCrew"), reason: v("pReason"), cause: v("pCause"), fix: v("pFix"), parts: v("pParts"), sev: v("pSev"), note: v("pNote") };
    if (a === "resolve" && !p.fix) return err("Say what repair was done.");
    if (a === "resolve" && p.cause.startsWith("Other") && !p.note) return err("Explain the cause in the note.");
    if (a === "close" && $("#pConfirm") && !$("#pConfirm").checked) return err("Tick the confirmation, or leave the ticket open until the device reports normal.");
    if (a === "cancel" && p.reason === "Duplicate ticket" && pending.ids.length === 1) { p.dup = v("pDup").toUpperCase(); if (!T.byId(p.dup) || p.dup === pending.ids[0]) return err("Enter the number of the other ticket."); }
    closeModal(); run(p);
  }
  const saveWarn = (ok) => { if (!ok) DM.toast({ title: "Not saved in this browser", body: "Storage is full or blocked, so this change is lost when you reload.", type: "bad", timeout: 9000 }); };
  function run(p) {
    const { action, ids } = pending, r = T.act(action, ids, p); pending = null;
    r.done.forEach((id) => st.sel.delete(id)); refresh();
    if (!r.batch) { DM.toast({ title: "Nothing changed", body: r.skipped[0] ? `${r.skipped[0].id} ${r.skipped[0].why}` : "", type: "warn" }); return; }
    DM.toast({ title: `${(action === "assign" && r.done.length === 1 ? "Assigned to " + T.byId(r.done[0]).crew : r.batch.text)}${r.done.length > 1 ? ` · ${DM.int(r.done.length)} tickets` : ""}`, html: true, type: "good", timeout: 8000, body: `${r.skipped.length ? `${DM.int(r.skipped.length)} skipped · ` : r.done.length === 1 ? r.done[0] + " · " : ""}<button class="btn-link" type="button" data-undo="${r.batch.bid}">Undo</button>` });
    saveWarn(r.saved);
  }

  /* ---------- New ticket ---------- */
  function openNew(assetId) {
    let pick = null, hits = [], hi = -1;
    openModal(`${mHead("New ticket", "Pick the asset, then describe the problem.")}<form class="md-body" id="newForm" novalidate autocomplete="off">
      <div class="fld pick"><label for="nQ">Asset *</label><input id="nQ" role="combobox" aria-expanded="false" aria-controls="nList" aria-autocomplete="list" placeholder="Type an asset ID, pole number or road" spellcheck="false"><ul id="nList" role="listbox" hidden></ul></div>
      <div id="nAsset"></div>
      <div id="nRest" class="md-sub" hidden><div class="fld-row">${sel("nCode", "Problem *", [])}${sel("nSev", "Priority", T.SEVS.map((s) => [s, `${sevName(s)} · ${T.SLA_H[s]} h`]))}</div>
        <div class="fld-row">${sel("nSrc", "Reported by", [["manual", "Control room"], ["citizen", "Citizen"], ["patrol", "Night patrol"]])}${sel("nCrew", "Crew", [])}</div>
        <div class="fld-row" id="nCaller" hidden><label class="fld"><span>Name (optional)</span><input id="nName" maxlength="80"></label><label class="fld"><span>Mobile (optional)</span><input id="nPhone" inputmode="numeric" maxlength="14" placeholder="10 digits"></label></div>
        <label class="fld"><span>Details (optional)</span><textarea id="nDesc" rows="2" maxlength="400" placeholder="Landmark, what was seen"></textarea></label></div>
      ${foot("Raise ticket", true)}</form>`);
    const q = $("#nQ"), ul = $("#nList"), go = $("#newForm .btn-primary");
    const show = (o) => { ul.hidden = !o; q.setAttribute("aria-expanded", o); };
    const choose = (a) => {
      pick = a; q.value = a.id; show(false); $("#actErr").textContent = "";
      const open = T.openFor(a.id), up = T.upstream(a.id);
      $("#nAsset").innerHTML = `<div class="conn-card">${sym(a)}<span><b>${typeName(a.type)}</b><small>${esc(place(a))} · ${esc(cityName(a.city))}</small></span></div>` +
        (open ? `<div class="dw-alert">${DM.icon("alert", "icon icon-sm")}<span><b>Already reported:</b> <button class="lnk" type="button" data-goto="${open.id}">${open.id}</button>, ${esc(open.label.toLowerCase())}. Add a comment there instead of a second ticket.</span></div>` :
          up ? `<div class="dw-alert">${DM.icon("alert", "icon icon-sm")}<span>This light has no supply because of <button class="lnk" type="button" data-goto="${up.id}">${up.id}</button> at its panel. Raise a ticket only for a separate problem.</span></div>` : "");
      $("#nRest").hidden = !!open; go.disabled = !!open; if (open) return;
      const cat = T.catalog(a.type); $("#nCode").innerHTML = cat.map((c) => `<option value="${c.code}">${esc(c.label)}</option>`).join("");
      $("#nCode").value = a.offline ? "NOCOMM" : cat[0].code; $("#nSev").value = cat.find((c) => c.code === $("#nCode").value).sev;
      $("#nCrew").innerHTML = [["", "Assign later"], ["auto", `Zone crew (${(a.crew || "Crew A").replace(/ ·.*/, "")})`], ...crewOpts(a.city)].map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join(""); $("#nCrew").value = "auto";
    };
    const paint = () => { ul.innerHTML = hits.map((a, i) => `<li role="option" id="nh${i}" aria-selected="${i === hi}" data-pick="${a.id}">${sym(a, "xs")}<span><b>${a.id}</b><small>${esc(place(a))} · ${esc(cityName(a.city))}</small></span></li>`).join("") || `<li class="subtle">No installed asset found</li>`; q.setAttribute("aria-activedescendant", hi >= 0 ? "nh" + hi : ""); show(true); };
    q.addEventListener("input", () => {
      pick = null; go.disabled = true; $("#nRest").hidden = true; $("#nAsset").innerHTML = ""; hi = -1;
      const s = q.value.trim().toLowerCase(); if (s.length < 2) return show(false);
      const pool = R.list.filter((a) => a.life === "installed" && [a.id, a.pole, a.road, a.site].some((f) => f && f.toLowerCase().includes(s)));
      hits = pool.sort((a, b) => (b.city === st.city) - (a.city === st.city)).slice(0, 7); paint();
    });
    q.addEventListener("keydown", (e) => {
      if (ul.hidden) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (hits.length) { hi = (hi + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length; paint(); } }
      else if (e.key === "Enter") { e.preventDefault(); if (hits.length) choose(hits[Math.max(0, hi)]); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); show(false); }
    });
    q.addEventListener("blur", () => setTimeout(() => show(false), 160));
    ul.addEventListener("mousedown", (e) => { const li = e.target.closest("[data-pick]"); if (li) { e.preventDefault(); choose(R.byId(li.dataset.pick)); } });
    $("#nCode").addEventListener("change", (e) => { const c = T.catalog(pick.type).find((x) => x.code === e.target.value); if (c) $("#nSev").value = c.sev; });
    $("#nSrc").addEventListener("change", (e) => { $("#nCaller").hidden = e.target.value !== "citizen"; });
    $("#newForm").addEventListener("submit", (e) => {
      e.preventDefault(); if (!pick) { $("#actErr").textContent = "Pick an asset from the list."; return; }
      const cit = $("#nSrc").value === "citizen", phone = cit ? $("#nPhone").value.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "") : "";
      if (phone && !/^[6-9]\d{9}$/.test(phone)) { $("#actErr").textContent = "Enter a 10-digit mobile number, or leave it empty."; return; }
      const r = T.create({ asset: pick.id, code: $("#nCode").value, sev: $("#nSev").value, source: $("#nSrc").value, crew: $("#nCrew").value, desc: $("#nDesc").value.trim(), caller: cit ? $("#nName").value.trim() : "", phone });
      if (r.error) { $("#actErr").textContent = r.error; return; }
      closeModal(); refresh(); openDrawer(r.ticket.id);
      DM.toast({ title: "Ticket raised", body: r.ticket.id, type: "good" }); saveWarn(r.saved);
    });
    if (assetId && R.byId(assetId) && R.byId(assetId).life === "installed") choose(R.byId(assetId));
  }

  /* ---------- Silent devices ---------- */
  function openSilent() {
    const ds = T.silent(st.city), shown = ds.slice(0, 200);
    openModal(`${mHead("Silent devices without a ticket", "Not communicating since the time shown. The light may still be working.")}<form class="md-body" id="silForm">
      <label class="check"><input type="checkbox" id="silAll" checked> Select all ${DM.int(shown.length)}</label>
      <ul class="sil-list">${shown.map((d) => `<li><label><input type="checkbox" value="${d.id}" checked>${sym(d)}<span><b>${d.id}</b><small>${esc(place(d))} · ${esc(cityName(d.city))}</small></span><em>${dur(Date.now() - d.offline)}</em></label></li>`).join("")}</ul>
      <label class="check"><input type="checkbox" id="silCrew" checked> Assign each to its zone crew</label>${foot("Raise tickets")}</form>`, true);
    const boxes = () => $$(".sil-list input"), upd = () => { const n = boxes().filter((b) => b.checked).length, g = $("#silForm .btn-primary"); g.disabled = !n; g.textContent = `Raise ${DM.int(n)} ticket${n === 1 ? "" : "s"}`; $("#silAll").checked = n === boxes().length; };
    $("#silForm").addEventListener("change", (e) => { if (e.target.id === "silAll") boxes().forEach((b) => (b.checked = e.target.checked)); upd(); }); upd();
    $("#silForm").addEventListener("submit", (e) => {
      e.preventDefault(); const r = T.createMany(boxes().filter((b) => b.checked).map((b) => ({ asset: b.value, code: "NOCOMM", source: "telemetry", crew: $("#silCrew").checked ? "auto" : "" })));
      closeModal(); refresh(); if (!r.batch) return;
      DM.toast({ title: `${DM.int(r.made.length)} ticket${r.made.length === 1 ? "" : "s"} raised`, html: true, body: `<button class="btn-link" type="button" data-undo="${r.batch.bid}">Undo</button>`, type: "good", timeout: 8000 }); saveWarn(r.saved);
    });
  }
  function openLog() {
    const log = T.log();
    openModal(`${mHead("Activity", "Changes made to tickets in this browser, newest first.")}<div class="md-body"><ul class="log">${log.map((b) => `<li class="${b.undone ? "undone" : ""}"><div><b>${esc(b.text)}</b>${b.items.length > 1 ? ` <span class="subtle">· ${DM.int(b.items.length)} tickets</span>` : ""}${b.note ? `<p class="small">${esc(b.note)}</p>` : ""}<small class="subtle">${fdt(b.ts)} · ${esc(b.user)} · <span class="mono">${b.items.slice(0, 3).map((i) => i.id).join(", ")}${b.items.length > 3 ? "…" : ""}</span></small></div>
      ${b.undone ? `<span class="chip tiny">undone</span>` : b.noUndo ? "" : `<button class="btn btn-ghost btn-sm" type="button" data-undo="${b.bid}">${DM.icon("undo", "icon icon-sm")}Undo</button>`}</li>`).join("") || `<li class="subtle">No changes yet</li>`}</ul></div>`, true);
  }

  /* ---------- Export & job sheets ---------- */
  function exportCsv(items) {
    const cell = (v) => { let s = v == null ? "" : String(v); if (/^[=+\-@\t]/.test(s) && isNaN(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };     // typed text can't run as an Excel formula
    const iso = (ms) => (ms ? new Date(ms + 5.5 * H).toISOString().slice(0, 16).replace("T", " ") : "");
    const cols = ["ticket", "status", "priority", "fault", "asset_id", "asset_type", "city", "location", "ward", "zone", "crew", "source", "complaints", "reported_mobile", "detected_ist", "raised_ist", "due_ist", "resolved_ist", "closed_ist", "sla", "repair_hours", "escalation_level", "lights_affected", "cause", "repair", "parts", "cancelled", "est_penalty_inr", "description"];
    const lines = [cols.join(",")].concat(items.map((x) => { const a = T.assetOf(x); return [x.id, x.status, x.sev, x.label, x.asset, x.type, cityName(x.city), place(a), a.ward, a.zone, x.crew, x.source, x.complaints || 0, maskPhone(x.phone), iso(x.since), iso(x.created), iso(x.due), iso(x.resolvedAt), iso(x.closedAt), T.sla(x).cls, x.resolvedAt ? ((x.resolvedAt - x.slaStart - (x.paused || 0)) / H).toFixed(1) : "", T.escLevel(x), T.affected(x), x.cause, x.fix, x.parts, x.cancelled, T.penalty(x), x.desc].map(cell).join(","); }));
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" })); a.download = `deepmarg-tickets-${iso(Date.now()).slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    DM.toast({ title: "Export ready", body: `${DM.int(items.length)} tickets`, type: "good" });
  }
  function printSheets(items) {
    if (items.length > 100) { DM.toast({ title: "Too many job sheets", body: "Print up to 100 at a time.", type: "warn" }); return; }
    $("#printArea").innerHTML = items.map((x) => { const a = T.assetOf(x), row = (k, v) => `<tr><th>${k}</th><td>${v}</td></tr>`; return `<section class="sheet"><header><b>DEEPMARG</b><span>Repair job sheet · ${esc(C.company.name)}</span></header><h1>${x.id}</h1><table>
      ${row("Fault", `${esc(x.label)} (${x.sev})`)}${row("Asset", `${x.asset} · ${esc(typeName(x.type))} · ${a.type === "ccms" ? a.kva + " kVA" : a.watt + " W"}`)}${row("Location", `${esc(place(a))}, ${esc(cityName(x.city))}${a.ward ? ` · Ward ${a.ward}, Zone ${a.zone}` : ""}`)}${a.lat ? row("GPS", `${a.lat.toFixed(6)}, ${a.lng.toFixed(6)}`) : ""}${a.type === "ac" ? row("Supply", `${a.ccms} · feeder ${a.feeder} · phase ${a.phase}`) : ""}${row("Crew", esc(x.crew || "Unassigned"))}${row("Raised", fdt(x.created))}${row("Repair by", fdt(x.due))}${x.desc ? row("Details", esc(x.desc)) : ""}${row("Likely causes", T.fixFor(x.code)[0].map(esc).join("; "))}</table>
      <h2>Safety</h2><ul class="box"><li>Supply isolated and tagged</li><li>Absence of voltage tested</li><li>Helmet, gloves and harness worn</li><li>Traffic cones placed</li></ul>
      <h2>Work done</h2><table class="fill">${["Cause found", "Repair done", "Parts used", "Arrived / finished"].map((k) => row(k, "")).join("")}</table><div class="sign"><span>Technician</span><span>Supervisor</span></div></section>`; }).join("");
    document.body.classList.add("printing"); setTimeout(() => window.print(), 60);
  }

  /* ======================================================================
     Render all & events
     ====================================================================== */
  function refresh() { renderKpis(); renderFilters(); renderFlow(); renderList(); renderPerf(); if ($("#drawer").open) renderDrawer(); }
  function setF(o, scroll) { Object.assign(st, o); st.page = 1; syncUrl(); renderKpis(); renderFilters(); renderFlow(); renderList(); if (scroll) $("#register").scrollIntoView({ behavior: "smooth", block: "start" }); }
  const NONE = { status: "open", sev: "", sla: "", type: "", code: "", crew: "", src: "", q: "", qv: "" };
  const toList = () => { st.view = "list"; localStorage.setItem("dm_tkview", "list"); };

  function bind() {
    Shell.bind({
      onCity: (id) => { st.city = id; st.page = 1; st.sel.clear(); st.crew = ""; syncUrl(); refresh(); Shell.renderAstroStrip(new Date(), st.city); },
      onLang: () => { Shell.renderAstroStrip(new Date(), st.city); refresh(); }
    });
    $("#kpis").addEventListener("click", (e) => { const b = e.target.closest("[data-kpi]"); if (!b) return; toList(); setF({ ...NONE, ...{ open: {}, breached: { sla: "breached" }, risk: { sla: "risk" }, unassigned: { status: "new" }, verify: { status: "resolved" }, met: { status: "all", sla: "missed" } }[b.dataset.kpi] }); });
    $("#bellBtn").addEventListener("click", () => { toList(); setF({ ...NONE, sla: "breached" }, true); });
    $("#silent").addEventListener("click", (e) => { if (e.target.closest("[data-act]")) openSilent(); });
    $("#flow").addEventListener("click", (e) => { const b = e.target.closest("[data-status]"); if (b) setF({ status: b.dataset.status }); });
    $("#quick").addEventListener("click", (e) => { const b = e.target.closest("[data-qv]"); if (b) setF({ qv: st.qv === b.dataset.qv ? "" : b.dataset.qv }); });
    $("#viewSeg").addEventListener("click", (e) => { const b = e.target.closest("[data-view]"); if (!b) return; st.view = b.dataset.view; localStorage.setItem("dm_tkview", st.view); renderFlow(); renderList(); });
    Object.entries({ fSev: "sev", fSla: "sla", fType: "type", fCode: "code", fCrew: "crew", fSrc: "src" }).forEach(([id, k]) => $("#" + id).addEventListener("change", (e) => setF({ [k]: e.target.value })));
    let qT; $("#q").addEventListener("input", (e) => { clearTimeout(qT); qT = setTimeout(() => setF({ q: e.target.value.trim() }), 180); });
    const clear = () => { $("#q").value = ""; setF({ ...NONE, status: st.status }); }; $("#clearBtn").addEventListener("click", clear);

    const reg = $("#register");
    reg.addEventListener("click", (e) => {
      const th = e.target.closest("th[data-sort]"); if (th) { const k = th.dataset.sort; st.sort = { k, dir: st.sort.k === k ? -st.sort.dir : 1 }; renderList(); return; }
      if (e.target.closest("input, label.ck, .ck")) return;
      const c = (s) => e.target.closest(s); let b;
      if ((b = c("[data-page]"))) { st.page = +b.dataset.page; renderList(); reg.scrollIntoView({ block: "start" }); }
      else if ((b = c("[data-act]"))) { if (b.dataset.act === "selall") rows.forEach((x) => st.sel.add(x.id)); else if (b.dataset.act === "selnone") st.sel.clear(); else if (b.dataset.act === "clear") return clear(); renderList(); }
      else if ((b = c("[data-bulk]"))) { const ids = [...st.sel], k = b.dataset.bulk; if (k === "export") exportCsv(ids.map(T.byId).filter(Boolean)); else if (k === "sheets") printSheets(ids.map(T.byId).filter(Boolean)); else openAction(k, ids); }
      else if (c("#bulkClear")) { st.sel.clear(); renderList(); }
      else if ((b = c("[data-do]"))) openAction(b.dataset.do, [b.dataset.id]);
      else if ((b = c("[data-more]"))) { toList(); setF({ status: b.dataset.more }); }
      else if ((b = c("[data-open]") || (!c("button, a, select") && c("[data-row]")))) openDrawer(b.dataset.open || b.dataset.row);
    });
    reg.addEventListener("keydown", (e) => { const th = e.target.closest("th[data-sort]"); if (th && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); th.click(); } });
    reg.addEventListener("change", (e) => {
      const set = (id, on) => (on ? st.sel.add(id) : st.sel.delete(id));
      if (e.target.id === "ckAll") { rows.slice((st.page - 1) * st.per, st.page * st.per).forEach((x) => set(x.id, e.target.checked)); renderList(); return; }
      const id = e.target.dataset.ck; if (!id) return;
      set(id, e.target.checked); e.target.closest("[data-row]").classList.toggle("sel", e.target.checked); renderSel(); if ($("#ckAll")) $("#ckAll").checked = $$("#tableWrap [data-ck]").every((x) => x.checked);
    });

    /* Board: dragging a card to a column opens the step that leads there */
    const bd = $("#board"); let drag = null;
    const stepTo = (x, col) => (col === x.status ? null : col === "assigned" ? (x.status === "new" ? "assign" : x.status === "resolved" ? "reopen" : null) : col === "progress" ? { new: "assign", assigned: "start", hold: "resume", resolved: "reopen" }[x.status] : col === "hold" ? "hold" : col === "resolved" ? "resolve" : null);
    bd.addEventListener("dragstart", (e) => { const li = e.target.closest(".bcard"); if (!li) return; drag = li.dataset.row; e.dataTransfer.setData("text/plain", drag); e.dataTransfer.effectAllowed = "move"; li.classList.add("dragging"); });
    bd.addEventListener("dragend", () => { drag = null; $$(".dragging, .drop", bd).forEach((x) => x.classList.remove("dragging", "drop")); });
    bd.addEventListener("dragover", (e) => { const col = e.target.closest(".bcol"); $$(".drop", bd).forEach((x) => x !== col && x.classList.remove("drop")); if (col && drag && stepTo(T.byId(drag), col.dataset.col)) { e.preventDefault(); col.classList.add("drop"); } });
    bd.addEventListener("drop", (e) => { const col = e.target.closest(".bcol"), x = T.byId(drag); if (!col || !x) return; e.preventDefault(); const a = stepTo(x, col.dataset.col); drag = null; if (a) openAction(a, [x.id]); });

    /* Performance panels lead back to the list */
    $("#topFaults").addEventListener("click", (e) => { const b = e.target.closest("[data-code]"); if (b) { toList(); setF({ ...NONE, status: "all", code: b.dataset.code }, true); } });
    $("#crews").addEventListener("click", (e) => { const b = e.target.closest("[data-crew]"); if (b) { toList(); setF({ ...NONE, crew: b.dataset.crew }, true); } });
    $("#repeats").addEventListener("click", (e) => { const b = e.target.closest("[data-asset]"); if (b) openDrawer(T.forAsset(b.dataset.asset)[0].id, "asset"); });

    const dw = $("#drawer");
    dw.addEventListener("click", (e) => {
      if (e.target === dw) { dw.close(); return; }
      const c = (s) => e.target.closest(s); let b;
      if ((b = c("[data-tab]"))) { dwTab = b.dataset.tab; renderDrawer(); }
      else if ((b = c("[data-open]"))) openDrawer(b.dataset.open);
      else if ((b = c("[data-one]"))) openAction(b.dataset.one, [dwId]);
      else if ((b = c("[data-rmphoto]"))) { T.removePhoto(dwId, +b.dataset.rmphoto); refresh(); }
      else if ((b = c("[data-act]"))) { if (b.dataset.act === "dwclose") dw.close(); else if (b.dataset.act === "sheet") printSheets([T.byId(dwId)]); }
    });
    dw.addEventListener("change", (e) => { if (e.target.dataset.photo) addPhoto(e.target.files[0], e.target.dataset.photo); });
    dw.addEventListener("submit", (e) => { e.preventDefault(); const v = $("#cmText").value; if (!v.trim()) return; saveWarn(T.comment(dwId, v)); refresh(); });
    dw.addEventListener("close", () => { dwId = null; syncUrl(); });

    const m = modal();
    m.addEventListener("click", (e) => { const g = e.target.closest("[data-goto]"); if (g) { closeModal(); openDrawer(g.dataset.goto, "timeline"); return; } if (e.target.closest("[data-act=mdclose]")) closeModal(); });
    m.addEventListener("submit", (e) => { if (e.target.id === "actForm") submitAction(e); });
    document.addEventListener("click", (e) => {
      const u = e.target.closest("[data-undo]"); if (!u) return; const r = T.undo(u.dataset.undo);
      refresh(); if (m.open) openLog(); DM.toast(r === true ? { title: "Undone", type: "info", timeout: 2500 } : { title: "Can't undo", body: r, type: "warn" });
    });
    $("#newBtn").addEventListener("click", () => openNew()); $("#logBtn").addEventListener("click", openLog);
    $("#exportBtn").addEventListener("click", () => exportCsv(st.sel.size && st.view === "list" ? [...st.sel].map(T.byId) : rows));
    $("#resetBtn").addEventListener("click", () => { if (!T.changedCount()) DM.toast({ title: "Nothing to reset", type: "info" }); else if (confirm("Discard all ticket changes and photos saved in this browser?")) { T.reset(); location.reload(); } });
    addEventListener("afterprint", () => { document.body.classList.remove("printing"); $("#printArea").innerHTML = ""; });
    matchMedia("(max-width: 1300px)").addEventListener("change", renderList);
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.body.insertAdjacentHTML("afterbegin", SPRITE);
    DM.applyI18n(); Shell.renderStatic(); $("#fVer").textContent = C.platform.version; Shell.renderAstroStrip(new Date(), st.city);
    bind(); const openId = U.get("id"), newFor = U.get("new"); refresh();
    if (openId) { if (T.byId(openId)) openDrawer(openId); else DM.toast({ title: "Ticket not found", body: openId, type: "warn" }); }
    if (newFor !== null) { syncUrl(); openNew(newFor); }

    setInterval(() => {                       // SLA clocks and live telemetry (demo). Never redraws under the user's hands.
      D.tick(new Date(), 0.02);
      if (modal().open || document.body.classList.contains("printing") || $(".dragging")) return;
      renderKpis(); renderPerf();
      const f = document.activeElement, busy = f && f.closest && (f.closest("#register") || f.closest("#drawer"));
      if (!st.sel.size && !(busy && f.closest("#register"))) { renderFilters(); renderFlow(); renderList(); }
      if ($("#drawer").open && !/TEXTAREA|INPUT/.test(f ? f.tagName : "") && !($("#cmText") && $("#cmText").value)) renderDrawer();
    }, 15000);
    let last = Math.floor(Date.now() / 60000);
    setInterval(() => { const n = Math.floor(Date.now() / 60000); if (n !== last) { last = n; Shell.renderAstroStrip(new Date(), st.city); } }, 5000);
  });
})();
