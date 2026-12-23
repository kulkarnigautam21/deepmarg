/* ==========================================================================
   Deepmarg — Assets page: the register every module reads from.
   Categories (AC light / Solar light / CCMS) · lifecycle pipeline ·
   store stock & reorder · needs-attention views · searchable register with
   single & bulk actions · asset detail with connections & history ·
   CSV import (validated) / export · printable Code-39 labels · audit + undo.
   ========================================================================== */
(function () {
  "use strict";
  const C = window.DM_CONFIG, D = window.DMDevices, R = window.DMAssets, T = window.DMTickets, Shell = window.DMShell, $ = DM.$, $$ = DM.$$;
  const session = Shell.guard(); if (!session) return;

  /* ---------------- Words (EN / हिं) ---------------- */
  Object.assign(DM.dict.en, {
    aSub: "Asset register — every light and panel, installed or in store", aActivity: "Activity", aImport: "Import", aExport: "Export",
    aLifecycle: "Lifecycle", aPipeHint: "Click a stage to filter the register", aStock: "Store stock", aStockHint: "Free stock against reorder level",
    aQuick: "Needs attention", aRegister: "Asset register", aColumns: "Columns", aSearchPh: "Search ID, serial, pole, road, CCMS, crew, PO",
    aClear: "Clear filters", aReset: "Reset demo changes", aFoot: "Demo register: installed devices match the Live Map; store stock is sample data. Changes are saved in this browser.",
    aAll: "All assets", lInstore: "In store", lAllocated: "Allocated", lInstalled: "Installed", lRepair: "Under repair", lScrapped: "Scrapped",
    hWorking: "Working", hFaulty: "Faulty", hNocomm: "No comm", aValue: "Asset value", aTotal: "Total", aSelected: "selected",
    aAnyLife: "Any lifecycle", aAnyHealth: "Any health", aAnyWarranty: "Any warranty", aAnyZone: "Any zone", aAnyMake: "Any make",
    wOk: "In warranty", wSoon: "Ends ≤ 90 days", wExpired: "Out of warranty", aNoMatch: "No assets match these filters",
    qvFaulty: "Faulty installed assets", qvNocomm: "Not communicating", qvWSoon: "Warranty ends in 90 days", qvWExp: "Out of warranty (in use)",
    qvIdle: "Idle in store > 180 days", qvStuck: "Allocated > 7 days, not installed", qvRma: "Repairs pending > 15 days", qvBattery: "Solar battery health < 80%",
    aLow: "Low", aOk: "OK", aReorder: "reorder at", aFree: "free", aStore: "Store", aAwaiting: "Issued, awaiting install",
    aOverview: "Overview", aTech: "Technical", aConn: "Connections", aHistory: "History", aViewMap: "View on map", aCopyId: "Copy ID", aLabel: "Print label",
    aRows: "Rows", aOf: "of", aCharts: "Assets at a glance", aChartHint: "Click any part of a chart to filter the register",
    pCat: "By category", pLife: "By lifecycle", pHealth: "Health of installed assets", pWarranty: "Warranty", pByCity: "Assets by city", pByZone: "Assets by zone", pNoZone: "In store / no zone", pWorking: "working"
  });
  Object.assign(DM.dict.hi, {
    aSub: "परिसंपत्ति रजिस्टर — हर लाइट और पैनल, लगा हुआ या भंडार में", aActivity: "गतिविधि", aImport: "आयात", aExport: "निर्यात",
    aLifecycle: "जीवन-चक्र", aPipeHint: "रजिस्टर छाँटने के लिए किसी चरण पर क्लिक करें", aStock: "भंडार स्टॉक", aStockHint: "पुनःऑर्डर स्तर के सापेक्ष उपलब्ध स्टॉक",
    aQuick: "ध्यान दें", aRegister: "परिसंपत्ति रजिस्टर", aColumns: "कॉलम", aSearchPh: "ID, सीरियल, पोल, सड़क, CCMS, टीम, PO खोजें",
    aClear: "फ़िल्टर हटाएँ", aReset: "डेमो बदलाव रीसेट करें", aFoot: "डेमो रजिस्टर: लगे उपकरण लाइव मानचित्र से मेल खाते हैं; भंडार नमूना डेटा है। बदलाव इसी ब्राउज़र में सहेजे जाते हैं।",
    aAll: "सभी परिसंपत्तियाँ", lInstore: "भंडार में", lAllocated: "आवंटित", lInstalled: "स्थापित", lRepair: "मरम्मत में", lScrapped: "रद्द",
    hWorking: "चालू", hFaulty: "खराब", hNocomm: "संपर्क नहीं", aValue: "परिसंपत्ति मूल्य", aTotal: "कुल", aSelected: "चयनित",
    aAnyLife: "कोई भी चरण", aAnyHealth: "कोई भी स्थिति", aAnyWarranty: "कोई भी वारंटी", aAnyZone: "कोई भी ज़ोन", aAnyMake: "कोई भी निर्माता",
    wOk: "वारंटी में", wSoon: "≤ 90 दिन में समाप्त", wExpired: "वारंटी समाप्त", aNoMatch: "इन फ़िल्टरों से कोई परिसंपत्ति नहीं मिली",
    qvFaulty: "खराब स्थापित परिसंपत्तियाँ", qvNocomm: "संपर्क नहीं हो रहा", qvWSoon: "90 दिन में वारंटी समाप्त", qvWExp: "वारंटी समाप्त (उपयोग में)",
    qvIdle: "180 दिन से भंडार में पड़े", qvStuck: "7 दिन से आवंटित, लगे नहीं", qvRma: "15 दिन से मरम्मत लंबित", qvBattery: "सोलर बैटरी स्वास्थ्य < 80%",
    aLow: "कम", aOk: "ठीक", aReorder: "पुनःऑर्डर", aFree: "उपलब्ध", aStore: "भंडार", aAwaiting: "जारी, लगना बाकी",
    aOverview: "सारांश", aTech: "तकनीकी", aConn: "कनेक्शन", aHistory: "इतिहास", aViewMap: "मानचित्र पर देखें", aCopyId: "ID कॉपी करें", aLabel: "लेबल प्रिंट करें",
    aRows: "पंक्तियाँ", aOf: "में से", aCharts: "एक नज़र में परिसंपत्तियाँ", aChartHint: "रजिस्टर छाँटने के लिए चार्ट के किसी भाग पर क्लिक करें",
    pCat: "श्रेणी के अनुसार", pLife: "जीवन-चक्र के अनुसार", pHealth: "स्थापित परिसंपत्तियों की स्थिति", pWarranty: "वारंटी", pByCity: "शहर के अनुसार परिसंपत्तियाँ", pByZone: "ज़ोन के अनुसार परिसंपत्तियाँ", pNoZone: "भंडार में / ज़ोन नहीं", pWorking: "चालू"
  });

  /* Standard symbols (same as the Live Map) */
  const SPRITE = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">
    <symbol id="m-ac" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.6" fill="currentColor" style="stroke:var(--ring,#fff)" stroke-width="2"/><path d="M7.4 7.4l9.2 9.2M16.6 7.4l-9.2 9.2" style="stroke:var(--ink)" stroke-width="2.2" stroke-linecap="round"/></symbol>
    <symbol id="m-solar" viewBox="0 0 24 24"><rect x="2.5" y="1.2" width="19" height="6.2" rx="1.2" fill="currentColor" style="stroke:var(--ring,#fff)" stroke-width="1.6"/><path d="M8.8 1.6v5.4M15.2 1.6v5.4M3 4.3h18" style="stroke:var(--ink)" stroke-width="1.1"/><path d="M12 7.6v2" style="stroke:var(--ring,#fff)" stroke-width="2.4"/><circle cx="12" cy="15.8" r="6.8" fill="currentColor" style="stroke:var(--ring,#fff)" stroke-width="2"/><path d="M8.9 12.7l6.2 6.2M15.1 12.7l-6.2 6.2" style="stroke:var(--ink)" stroke-width="1.9" stroke-linecap="round"/></symbol>
    <symbol id="m-ccms" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="3" fill="currentColor" style="stroke:var(--ring,#fff)" stroke-width="2"/><path d="M21 3.4 3.4 21H18a3 3 0 0 0 3-3z" style="fill:var(--ink)" opacity=".9"/></symbol>
  </svg>`;
  const symCls = (a) => a.life === "installed" && a.s && a.s.status ? "s-" + a.s.status : "s-store";
  const sym = (a, cls = "") => `<span class="sym ${symCls(a)} ${cls}" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#m-${a.type}"/></svg></span>`;
  const symT = (type, cls = "") => `<span class="sym s-on ${cls}" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#m-${type}"/></svg></span>`;

  /* ---------------- Helpers ---------------- */
  const DAY = 864e5, esc = DM.esc, t = DM.t;
  const CATS = R.CATS, LIFE = R.LIFE;
  const catName = (c) => t({ ac: "tAc", solar: "tSolar", ccms: "tCcms", all: "aAll" }[c]);
  const lifeName = (l) => t({ instore: "lInstore", allocated: "lAllocated", installed: "lInstalled", repair: "lRepair", scrapped: "lScrapped" }[l]);
  const healthName = (h) => t({ working: "hWorking", faulty: "hFaulty", nocomm: "hNocomm" }[h]);
  const cityName = (id) => { const c = Shell.cityById[id]; return c ? Shell.cityName(c) : id; };
  const fdate = (ms) => (ms ? new Intl.DateTimeFormat(DM.lang === "hi" ? "hi-IN" : "en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: DM.TZ }).format(ms) : "—");
  const fdt = (ms) => new Intl.DateTimeFormat(DM.lang === "hi" ? "hi-IN" : "en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: DM.TZ }).format(ms);
  const ago = (ms) => { const d = Math.floor((Date.now() - ms) / DAY); return d < 1 ? "today" : d === 1 ? "1 day" : d < 60 ? d + " days" : Math.round(d / 30.4) + " months"; };
  const rating = (a) => (a.type === "ccms" ? `${a.kva} kVA` : `${a.watt} W`);
  const rs = (n) => "₹" + DM.int(n || 0);
  const lifeBadge = (l) => `<span class="lb l-${l}"><i></i>${lifeName(l)}</span>`;
  const healthBadge = (a) => { const h = R.health(a); return h ? `<span class="hb h-${h}">${h === "working" ? DM.icon("check", "icon xs") : DM.icon("alert", "icon xs")}${healthName(h)}</span>` : `<span class="subtle">—</span>`; };
  const wBadge = (a) => { const w = R.warrantyState(a); if (w === "na") return "—"; return `<span class="wb w-${w}" title="${t(w === "ok" ? "wOk" : w === "soon" ? "wSoon" : "wExpired")}">${fdate(a.warranty)}</span>`; };
  function whereOf(a) {
    if (a.life === "installed") return a.type === "ac" ? `${a.road} · ${a.pole}` : a.type === "solar" ? a.site : `${a.road} · Ward ${a.ward}`;
    if (a.life === "allocated") return `${a.crew || "—"}`;
    if (a.life === "repair") return `${a.repairAt || "Workshop"} · ${a.rma || ""}`;
    if (a.life === "scrapped") return a.reason || "—";
    return `${a.store.replace(" Central Store", "")} store · ${a.bin || ""}`;
  }

  /* ---------------- State (mirrored to the URL) ---------------- */
  const U = new URLSearchParams(location.search);
  const COLS_KEY = "dm_assetcols";
  const st = {
    city: Shell.getCity(), cat: U.get("cat") || "all", life: U.get("life") || "", health: U.get("health") || "", warranty: U.get("w") || "",
    zone: U.get("zone") || "", make: U.get("make") || "", q: U.get("q") || "", qv: U.get("qv") || "",
    sort: { k: "id", dir: 1 }, page: 1, per: +(localStorage.getItem("dm_assetper") || 25), sel: new Set(), mobile: false
  };
  if (!["all", ...CATS].includes(st.cat)) st.cat = "all";
  function syncUrl(openId) {
    const p = new URLSearchParams();
    if (st.cat !== "all") p.set("cat", st.cat);
    [["life", st.life], ["health", st.health], ["w", st.warranty], ["zone", st.zone], ["make", st.make], ["q", st.q], ["qv", st.qv], ["id", openId]].forEach(([k, v]) => v && p.set(k, v));
    history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : ""));
  }

  /* ---------------- Quick views ---------------- */
  const now = () => Date.now();
  const QV = {
    faulty:  { k: "qvFaulty",  icon: "alert",   test: (a) => R.health(a) === "faulty", tone: "bad" },
    nocomm:  { k: "qvNocomm",  icon: "wifi",    test: (a) => R.health(a) === "nocomm", tone: "warn" },
    wsoon:   { k: "qvWSoon",   icon: "shield",  test: (a) => a.life !== "scrapped" && R.warrantyState(a) === "soon", tone: "warn" },
    wexp:    { k: "qvWExp",    icon: "shield",  test: (a) => a.life === "installed" && R.warrantyState(a) === "expired", tone: "bad" },
    idle:    { k: "qvIdle",    icon: "box",     test: (a) => a.life === "instore" && now() - a.received > 180 * DAY, tone: "info" },
    stuck:   { k: "qvStuck",   icon: "truck",   test: (a) => a.life === "allocated" && now() - (a.allocatedAt || now()) > 7 * DAY, tone: "warn" },
    rma:     { k: "qvRma",     icon: "wrench",  test: (a) => a.life === "repair" && now() - (a.repairSince || now()) > 15 * DAY, tone: "warn" },
    battery: { k: "qvBattery", icon: "battery", test: (a) => a.type === "solar" && a.life === "installed" && a.batHealth < 80, tone: "info" }
  };

  /* ---------------- Columns ---------------- */
  const COLS = [
    { k: "id", h: "Asset ID", always: true, v: (a) => a.id, html: (a) => `<span class="idc">${sym(a)}<span><b>${a.id}</b><small>${esc(a.model)}</small></span></span>` },
    { k: "type", h: "Category", v: (a) => a.type, html: (a) => catName(a.type), def: false },
    { k: "life", h: "Lifecycle", v: (a) => LIFE.indexOf(a.life), html: (a) => lifeBadge(a.life) },
    { k: "health", h: "Health", v: (a) => ({ faulty: 0, nocomm: 1, working: 2 }[R.health(a)] ?? 3), html: healthBadge },
    { k: "city", h: "City", v: (a) => cityName(a.city), html: (a) => esc(cityName(a.city)) },
    { k: "loc", h: "Location / holder", v: whereOf, html: (a) => `<span class="ell" title="${esc(whereOf(a))}">${esc(whereOf(a))}</span>` },
    { k: "ccms", h: "CCMS · feeder", v: (a) => a.ccms || "", html: (a) => (a.type === "ac" && a.ccms && a.life === "installed" ? `<button class="lnk" data-open="${a.ccms}">${a.ccms}</button> · F${a.feeder}` : a.type === "ccms" && a.life === "installed" ? `${(a.lamps || []).length} lights` : "—") },
    { k: "rating", h: "Rating", num: true, v: (a) => a.watt || a.kva * 1000, html: rating },
    { k: "make", h: "Make", v: (a) => a.make, html: (a) => esc(a.make) },
    { k: "serial", h: "Serial no.", v: (a) => a.serial, html: (a) => `<span class="mono">${esc(a.serial)}</span>`, def: false },
    { k: "po", h: "PO / batch", v: (a) => a.po, html: (a) => `<span class="mono">${esc(a.po)}</span>`, def: false },
    { k: "crew", h: "Crew", v: (a) => a.crew || "", html: (a) => esc(a.crew || "—") },
    { k: "ward", h: "Ward · zone", v: (a) => (a.ward || 0) + (a.zone || 0) / 10, html: (a) => (a.ward ? `W${a.ward} · Z${a.zone}` : "—"), def: false },
    { k: "warranty", h: "Warranty until", v: (a) => a.warranty || 0, html: wBadge },
    { k: "date", h: "Installed / received", v: (a) => (a.life === "installed" ? a.installed : a.received) || 0, html: (a) => fdate(a.life === "installed" ? a.installed : a.received), def: false },
    { k: "value", h: "Value", num: true, v: (a) => a.cost || 0, html: (a) => rs(a.cost) }
  ];
  let colOn;
  try { colOn = JSON.parse(localStorage.getItem(COLS_KEY) || "null"); } catch (e) { colOn = null; }
  if (!colOn) colOn = Object.fromEntries(COLS.map((c) => [c.k, c.def !== false]));
  const visCols = () => COLS.filter((c) => c.always || colOn[c.k]).filter((c) => !(c.k === "ccms" && st.cat === "solar") && !(c.k === "type" && st.cat !== "all"));

  /* ---------------- Data views ---------------- */
  const inCity = () => (st.city === "all" ? R.list : R.list.filter((a) => a.city === st.city));
  const inCat = (items) => (st.cat === "all" ? items : items.filter((a) => a.type === st.cat));
  function matchQ(a, q) {
    return a.id.toLowerCase().includes(q) || (a.serial && a.serial.toLowerCase().includes(q)) || (a.pole && a.pole.toLowerCase().includes(q)) ||
      (a.road && a.road.toLowerCase().includes(q)) || (a.ccms && a.ccms.toLowerCase().includes(q)) || (a.crew && a.crew.toLowerCase().includes(q)) ||
      (a.po && a.po.toLowerCase().includes(q)) || (a.make && a.make.toLowerCase().includes(q)) || (a.rma && a.rma.toLowerCase().includes(q));
  }
  function filtered() {
    const q = st.qv ? QV[st.qv] : null, s = st.q.trim().toLowerCase();
    let out = inCat(inCity()).filter((a) =>
      (!st.life || a.life === st.life) &&
      (!st.health || R.health(a) === st.health) &&
      (!st.warranty || (a.life !== "scrapped" && R.warrantyState(a) === st.warranty)) &&
      (!st.zone || String(a.zone) === st.zone) &&
      (!st.make || a.make === st.make) &&
      (!q || q.test(a)) &&
      (!s || matchQ(a, s)));
    const col = COLS.find((c) => c.k === st.sort.k) || COLS[0], dir = st.sort.dir;
    out.sort((x, y) => { const a = col.v(x), b = col.v(y); return (a < b ? -1 : a > b ? 1 : x.id < y.id ? -1 : 1) * dir; });
    return out;
  }

  /* ======================================================================
     Category cards
     ====================================================================== */
  function renderCats() {
    const base = inCity();
    const cards = ["all", ...CATS].map((c) => {
      const items = c === "all" ? base : base.filter((a) => a.type === c), s = R.summary(items);
      const live = s.installed || 1, upPct = (s.working / live) * 100;
      const seg = LIFE.map((l) => s[l] ? `<i class="l-${l}" style="flex:${s[l]}" title="${lifeName(l)}: ${DM.int(s[l])}"></i>` : "").join("");
      return `<button class="cat ${c === st.cat ? "on" : ""}" role="tab" aria-selected="${c === st.cat}" data-cat="${c}">
        <span class="cat-head">${c === "all" ? `<span class="cat-all">${CATS.map((x) => symT(x, "xs")).join("")}</span>` : symT(c, "lg")}<span class="cat-name">${catName(c)}</span></span>
        <span class="cat-total"><b class="tnum">${DM.int(s.total)}</b><span class="subtle">${t("aTotal").toLowerCase()}</span></span>
        <span class="stack" aria-hidden="true">${seg}</span>
        <span class="cat-lines">
          <span><span class="lb l-installed"><i></i>${t("lInstalled")}</span><b class="tnum">${DM.int(s.installed)}</b></span>
          <span><span class="lb l-instore"><i></i>${t("lInstore")}</span><b class="tnum">${DM.int(s.instore)}</b></span>
          <span><span class="subtle">${t("hWorking")}</span><b class="tnum ${upPct < 97 ? "bad" : "good"}">${s.installed ? DM.num(upPct, 1) + "%" : "—"}</b></span>
          <span><span class="subtle">${t("aValue")}</span><b class="tnum">${DM.rupees(s.value).replace(" ", "\u00a0")}</b></span>
        </span>
      </button>`;
    });
    $("#catGrid").innerHTML = cards.join("");
  }

  /* ======================================================================
     Charts: four pies and a comparison by city (or by zone inside one city)
     ====================================================================== */
  function pie(key, title, parts, cur) {
    const total = parts.reduce((n, p) => n + p.n, 0), R0 = 46, CIRC = 2 * Math.PI * R0;
    const pct = (n) => { const v = total ? (n / total) * 100 : 0; return (v > 0 && v < 0.1 ? "<0.1" : DM.num(v, 1)) + "%"; };
    let at = 0;
    const arcs = parts.map((p) => {
      if (!p.n) return "";
      const len = (p.n / total) * CIRC, gap = p.n === total ? 0 : 2, start = at; at += len;
      return `<circle class="arc" data-pk="${key}" data-pv="${p.v}" data-lbl="${esc(p.l)}" data-n="${DM.int(p.n)}" data-pct="${pct(p.n)}" cx="60" cy="60" r="${R0}" style="stroke:${p.c}" stroke-dasharray="${Math.max(1.2, len - gap)} ${CIRC}" stroke-dashoffset="${-start}"/>`;
    }).join("");
    return `<figure class="pie ${cur && cur !== "all" ? "has-cur" : ""}" data-total="${DM.int(total)}">
      <figcaption>${title}</figcaption>
      <div class="pie-g"><svg viewBox="0 0 120 120" role="img" aria-label="${esc(title)}: ${esc(parts.map((p) => `${p.l} ${p.n}`).join(", "))}"><circle class="ring" cx="60" cy="60" r="${R0}"/><g transform="rotate(-90 60 60)">${arcs}</g></svg>
        <div class="pie-c" aria-hidden="true"><b class="tnum">${DM.int(total)}</b><small>${t("aTotal")}</small></div></div>
      <ul>${parts.map((p) => `<li><button type="button" data-pk="${key}" data-pv="${p.v}" aria-pressed="${cur === p.v}" ${p.n ? "" : "disabled"}><i style="background:${p.c}"></i><span>${esc(p.l)}</span><b class="tnum">${DM.int(p.n)}</b><em class="tnum">${pct(p.n)}</em></button></li>`).join("")}</ul></figure>`;
  }
  const CAT_C = { ac: "var(--c-ac)", solar: "var(--c-solar)", ccms: "var(--c-ccms)" };
  function renderCharts(live) {
    const box = $(".viz-panel");
    if (live && (box.matches(":hover") || box.contains(document.activeElement))) return;      // don't redraw while it is being read
    const all = inCity(), items = inCat(all), s = R.summary(items), w = { ok: 0, soon: 0, expired: 0 };
    items.forEach((a) => { if (a.life !== "scrapped") { const k = R.warrantyState(a); if (k in w) w[k]++; } });
    $("#vizScope").textContent = "· " + (st.city === "all" ? t("allCities") : cityName(st.city)) + (st.cat === "all" ? "" : " · " + catName(st.cat));
    $("#pies").innerHTML =
      pie("cat", t("pCat"), CATS.map((c) => ({ v: c, l: catName(c), n: all.filter((a) => a.type === c).length, c: CAT_C[c] })), st.cat) +
      pie("life", t("pLife"), LIFE.map((l) => ({ v: l, l: lifeName(l), n: s[l], c: `var(--l-${l})` })), st.life) +
      pie("health", t("pHealth"), [["working", "var(--good)"], ["faulty", "var(--bad)"], ["nocomm", "var(--st-nocomm)"]].map(([h, c]) => ({ v: h, l: healthName(h), n: s[h], c })), st.health) +
      pie("warranty", t("pWarranty"), [["ok", "wOk", "var(--good)"], ["soon", "wSoon", "var(--warn)"], ["expired", "wExpired", "var(--bad)"]].map(([v, k, c]) => ({ v, l: t(k), n: w[v], c })), st.warranty);

    const byCity = st.city === "all";
    const groups = byCity ? C.cities.map((c) => ({ v: c.id, l: cityName(c.id), x: items.filter((a) => a.city === c.id) }))
      : [1, 2, 3, 4, 5, 6].map((z) => ({ v: String(z), l: "Zone " + z, x: items.filter((a) => a.zone === z) })).concat({ v: "", l: t("pNoZone"), x: items.filter((a) => !a.zone) });
    const max = Math.max(1, ...groups.map((g) => g.x.length)), cats = st.cat === "all" ? CATS : [st.cat];
    $("#areaChart").innerHTML = `<div class="ar-head"><h4>${t(byCity ? "pByCity" : "pByZone")}</h4><span class="ar-leg">${cats.map((c) => `<span><i style="background:${CAT_C[c]}"></i>${catName(c)}</span>`).join("")}</span></div>
      <ul class="ar-rows">${groups.map((g) => {
        const q = R.summary(g.x), n = cats.map((c) => [c, g.x.filter((a) => a.type === c).length]).filter((p) => p[1]), up = q.installed ? (q.working / q.installed) * 100 : null;
        return `<li><button type="button" data-area="${g.v}" ${g.v && g.x.length ? "" : "disabled"} aria-pressed="${!byCity && !!g.v && st.zone === g.v}" title="${esc(g.l)}: ${n.map(([c, k]) => `${catName(c)} ${DM.int(k)}`).join(", ") || 0}">
          <span class="ar-l">${esc(g.l)}</span><span class="ar-bar"><span style="width:${(g.x.length / max) * 100}%">${n.map(([c, k]) => `<i style="flex:${k};background:${CAT_C[c]}"></i>`).join("")}</span></span>
          <b class="tnum">${DM.int(g.x.length)}</b><em class="tnum">${up == null ? "—" : `${DM.num(up, 1)}% ${t("pWorking")}`}</em></button></li>`;
      }).join("")}</ul>`;
  }

  /* ======================================================================
     Lifecycle pipeline
     ====================================================================== */
  function renderPipe() {
    const s = R.summary(inCat(inCity()));
    $("#pipe").innerHTML = LIFE.map((l) => {
      const sub = l === "installed"
        ? `<span class="pipe-sub">${["working", "faulty", "nocomm"].map((h) => `<button class="hpill h-${h} ${st.health === h ? "on" : ""}" data-health="${h}" title="${healthName(h)}">${healthName(h)} <b class="tnum">${DM.int(s[h])}</b></button>`).join("")}</span>`
        : `<span class="pipe-sub subtle">${{ instore: t("aFree"), allocated: t("aAwaiting"), repair: "RMA / workshop", scrapped: "written off" }[l]}</span>`;
      return `<li class="stage l-${l} ${st.life === l ? "on" : ""}">
        <button class="stage-btn" data-life="${l}" aria-pressed="${st.life === l}"><span class="lb l-${l}"><i></i>${lifeName(l)}</span><b class="tnum">${DM.int(s[l])}</b></button>
        ${sub}</li>`;
    }).join("");
  }

  /* ======================================================================
     Store stock & quick views
     ====================================================================== */
  function renderStock() {
    const rows = R.stock(st.city), cats = st.cat === "all" ? CATS : [st.cat];
    let low = 0;
    const cell = (row, c) => {
      const x = row[c]; if (x.low) low++;
      const pct = Math.min(100, (x.free / Math.max(1, x.reorder * 2)) * 100);
      return `<td><button class="sc ${x.low ? "low" : ""}" data-stock="${row.city.id}|${c}" title="${t("aReorder")} ${x.reorder}">
        <span class="sc-n tnum">${DM.int(x.free)}</span>
        <span class="sc-bar"><i style="width:${pct}%"></i><em style="left:${Math.min(100, 50)}%"></em></span>
        <span class="sc-tag">${x.low ? `<span class="chip bad tiny">${t("aLow")}</span>` : `<span class="subtle">/ ${x.reorder}</span>`}</span></button></td>`;
    };
    $("#stock").innerHTML = `<table class="stock-t"><thead><tr><th>${t("aStore")}</th>${cats.map((c) => `<th>${symT(c, "xs")} ${catName(c)}</th>`).join("")}<th class="num" title="${t("aAwaiting")}">${t("lAllocated")}</th></tr></thead><tbody>
      ${rows.map((row) => `<tr><th scope="row">${esc(cityName(row.city.id))}</th>${cats.map((c) => cell(row, c)).join("")}<td class="num tnum">${DM.int(cats.reduce((n, c) => n + row[c].alloc, 0))}</td></tr>`).join("")}
    </tbody></table>`;
    $("#lowCount").textContent = low ? `· ${low} ${t("aLow").toLowerCase()}` : "";
    $("#lowCount").className = "count" + (low ? " bad" : "");
  }
  function renderQuick() {
    const items = inCat(inCity());
    $("#quickViews").innerHTML = Object.entries(QV).map(([k, q]) => {
      const n = items.reduce((m, a) => m + (q.test(a) ? 1 : 0), 0);
      return `<li><button class="qv-b tone-${q.tone} ${st.qv === k ? "on" : ""} ${n ? "" : "zero"}" data-qv="${k}" aria-pressed="${st.qv === k}">
        ${DM.icon(q.icon, "icon icon-sm")}<span>${t(q.k)}</span><b class="tnum">${DM.int(n)}</b></button></li>`;
    }).join("");
  }

  /* ======================================================================
     Filters
     ====================================================================== */
  function renderFilters() {
    const opt = (v, l, cur) => `<option value="${v}" ${v === cur ? "selected" : ""}>${esc(l)}</option>`;
    $("#fLife").innerHTML = opt("", t("aAnyLife"), st.life) + LIFE.map((l) => opt(l, lifeName(l), st.life)).join("");
    $("#fHealth").innerHTML = opt("", t("aAnyHealth"), st.health) + ["working", "faulty", "nocomm"].map((h) => opt(h, healthName(h), st.health)).join("");
    $("#fWarranty").innerHTML = opt("", t("aAnyWarranty"), st.warranty) + [["ok", "wOk"], ["soon", "wSoon"], ["expired", "wExpired"]].map(([v, k]) => opt(v, t(k), st.warranty)).join("");
    $("#fZone").innerHTML = opt("", t("aAnyZone"), st.zone) + [1, 2, 3, 4, 5, 6].map((z) => opt(String(z), "Zone " + z, st.zone)).join("");
    const makes = [...new Set(inCat(inCity()).map((a) => a.make))].sort();
    if (st.make && !makes.includes(st.make)) st.make = "";
    $("#fMake").innerHTML = opt("", t("aAnyMake"), st.make) + makes.map((m) => opt(m, m, st.make)).join("");
    $("#q").value = st.q;
    const chips = [];
    if (st.cat !== "all") chips.push(["cat", catName(st.cat)]);
    if (st.life) chips.push(["life", lifeName(st.life)]);
    if (st.health) chips.push(["health", healthName(st.health)]);
    if (st.warranty) chips.push(["warranty", t({ ok: "wOk", soon: "wSoon", expired: "wExpired" }[st.warranty])]);
    if (st.zone) chips.push(["zone", "Zone " + st.zone]);
    if (st.make) chips.push(["make", st.make]);
    if (st.qv) chips.push(["qv", t(QV[st.qv].k)]);
    if (st.q) chips.push(["q", `“${st.q}”`]);
    $("#activeFilters").innerHTML = chips.map(([k, l]) => `<button class="fchip-x" data-unset="${k}">${esc(l)} ${DM.icon("close", "icon xs")}</button>`).join("");
    $("#clearBtn").hidden = !chips.length;
  }

  /* ======================================================================
     Register (table on wide screens, cards on phones)
     ====================================================================== */
  let rows = [];
  function renderRegister() {
    rows = filtered();
    const pages = Math.max(1, Math.ceil(rows.length / st.per));
    st.page = Math.min(st.page, pages);
    const slice = rows.slice((st.page - 1) * st.per, st.page * st.per);
    $("#regCount").textContent = `· ${DM.int(rows.length)}`;
    st.mobile = matchMedia("(max-width: 960px)").matches;
    $("#tableWrap").hidden = st.mobile; $("#cardList").hidden = !st.mobile;

    if (!rows.length) {
      const empty = `<div class="empty">${DM.icon("search", "icon icon-lg")}<p>${t("aNoMatch")}</p><button class="btn btn-ghost btn-sm" data-act="clear">${t("aClear")}</button></div>`;
      $("#tableWrap").innerHTML = empty; $("#cardList").innerHTML = `<li>${empty}</li>`;
    } else if (st.mobile) {
      $("#cardList").innerHTML = slice.map((a) => `<li class="acard ${st.sel.has(a.id) ? "sel" : ""}" data-row="${a.id}">
        <label class="ck"><input type="checkbox" data-ck="${a.id}" ${st.sel.has(a.id) ? "checked" : ""} aria-label="Select ${a.id}"></label>
        <div class="ac-body">
          <div class="ac-top">${sym(a)}<b>${a.id}</b><span class="ac-r">${rating(a)}</span></div>
          <div class="ac-badges">${lifeBadge(a.life)} ${R.health(a) ? healthBadge(a) : ""}</div>
          <div class="ac-loc subtle">${esc(cityName(a.city))} · ${esc(whereOf(a))}</div>
          <div class="ac-meta subtle">${esc(a.make)} · ${esc(a.crew || "—")} · ${wBadge(a)}</div>
        </div>
        <button class="icon-btn sm" data-open="${a.id}" aria-label="Open ${a.id}">${DM.icon("chevron", "icon icon-sm rot")}</button></li>`).join("");
    } else {
      const cols = visCols();
      const allOnPage = slice.length && slice.every((a) => st.sel.has(a.id));
      $("#tableWrap").innerHTML = `<table class="table reg-table"><thead><tr>
        <th class="ck"><input type="checkbox" id="ckAll" ${allOnPage ? "checked" : ""} aria-label="Select all on this page"></th>
        ${cols.map((c) => `<th data-sort="${c.k}" class="${c.num ? "num" : ""}" ${st.sort.k === c.k ? `aria-sort="${st.sort.dir > 0 ? "ascending" : "descending"}"` : ""} tabindex="0">${c.h}</th>`).join("")}
        <th class="act"><span class="sr-only">Open</span></th></tr></thead><tbody>
        ${slice.map((a) => `<tr data-row="${a.id}" class="${st.sel.has(a.id) ? "sel" : ""}">
          <td class="ck"><input type="checkbox" data-ck="${a.id}" ${st.sel.has(a.id) ? "checked" : ""} aria-label="Select ${a.id}"></td>
          ${cols.map((c) => `<td class="${c.num ? "num" : ""} c-${c.k}">${c.html(a)}</td>`).join("")}
          <td class="act"><button class="icon-btn sm" data-open="${a.id}" aria-label="Open ${a.id}">${DM.icon("chevron", "icon icon-sm rot")}</button></td></tr>`).join("")}
      </tbody></table>`;
    }

    // pager
    const from = rows.length ? (st.page - 1) * st.per + 1 : 0, to = Math.min(rows.length, st.page * st.per);
    $("#pager").innerHTML = `<label class="per">${t("aRows")} <select id="perSel">${[25, 50, 100].map((n) => `<option ${n === st.per ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <span class="subtle tnum">${DM.int(from)}–${DM.int(to)} ${t("aOf")} ${DM.int(rows.length)}</span>
      <span class="pg">
        <button class="icon-btn sm" data-page="1" ${st.page === 1 ? "disabled" : ""} aria-label="First page">«</button>
        <button class="icon-btn sm" data-page="${st.page - 1}" ${st.page === 1 ? "disabled" : ""} aria-label="Previous page">‹</button>
        <span class="tnum pg-n">${st.page} / ${pages}</span>
        <button class="icon-btn sm" data-page="${st.page + 1}" ${st.page === pages ? "disabled" : ""} aria-label="Next page">›</button>
        <button class="icon-btn sm" data-page="${pages}" ${st.page === pages ? "disabled" : ""} aria-label="Last page">»</button>
      </span>`;
    renderSelection();
  }

  /* ---------------- Selection & bulk bar ---------------- */
  function renderSelection() {
    const n = st.sel.size, slice = rows.slice((st.page - 1) * st.per, st.page * st.per);
    const allPage = slice.length && slice.every((a) => st.sel.has(a.id));
    const allRows = rows.length && rows.every((a) => st.sel.has(a.id));
    const b = $("#selBanner");
    if (allRows && rows.length > slice.length) { b.hidden = false; b.innerHTML = `All <b>${DM.int(rows.length)}</b> matching assets are selected. <button class="btn-link" data-act="selnone">Clear selection</button>`; }
    else if (allPage && rows.length > slice.length) { b.hidden = false; b.innerHTML = `All ${slice.length} on this page are selected. <button class="btn-link" data-act="selall">Select all ${DM.int(rows.length)} matching</button>`; }
    else b.hidden = true;

    const bar = $("#bulkBar");
    bar.hidden = !n;
    document.body.classList.toggle("has-bulk", !!n);
    if (!n) return;
    $("#bulkN").innerHTML = `<b class="tnum">${DM.int(n)}</b> ${t("aSelected")}`;
    const sel = [...st.sel].map(R.byId).filter(Boolean);
    const btn = (action, icon, label) => {
      const ok = sel.filter((a) => !R.eligible(action, a)).length;
      return `<button class="bbtn" data-bulk="${action}" ${ok ? "" : "disabled"} title="${label}: ${ok} of ${n} eligible" aria-label="${label} (${ok} of ${n} eligible)">${DM.icon(icon, "icon icon-sm")}<span>${label}</span>${ok !== n && ok ? `<em class="tnum">${DM.int(ok)}</em>` : ""}</button>`;
    };
    $("#bulkActions").innerHTML =
      btn("issue", "truck", "Issue") + btn("install", "pole", "Install") + btn("assignCrew", "users", "Crew") + btn("remap", "swap", "Move CCMS") +
      btn("ward", "pin", "Ward / zone") + btn("repair", "wrench", "Repair") + btn("toStore", "box", "To store") + btn("scrap", "trash", "Scrap") +
      `<span class="bsep"></span><button class="bbtn" data-bulk="export" title="Export CSV" aria-label="Export CSV">${DM.icon("download", "icon icon-sm")}<span>Export</span></button>
       <button class="bbtn" data-bulk="labels" title="Print labels" aria-label="Print labels">${DM.icon("tag", "icon icon-sm")}<span>Labels</span></button>`;
  }
  function toggleSel(id, on) { if (on) st.sel.add(id); else st.sel.delete(id); }

  /* ======================================================================
     Detail drawer
     ====================================================================== */
  let dwId = null, dwTab = "overview";
  function openDrawer(id, tab) {
    const a = R.byId(id); if (!a) return;
    dwId = id; if (tab) dwTab = tab;
    renderDrawer();
    const dw = $("#drawer");
    if (!dw.open) dw.showModal();
    syncUrl(id);
  }
  function kv(pairs) { return `<dl class="kv">${pairs.filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`; }
  function renderDrawer() {
    const a = R.byId(dwId); if (!a) return;
    const s = a.s || {}, live = a.life === "installed", f = live ? D.effectiveFault(a) : null;
    const acts = Object.keys(R.ACTIONS).filter((k) => !R.eligible(k, a));
    const head = `<header class="dw-head">
        ${sym(a, "lg")}
        <div class="dw-title"><h2 id="dwTitle">${a.id}</h2><p class="subtle">${catName(a.type)} · ${esc(a.make)} ${esc(a.model)} · ${esc(cityName(a.city))}</p>
          <div class="dw-badges">${lifeBadge(a.life)} ${R.health(a) ? healthBadge(a) : ""} ${a.imported ? `<span class="chip tiny">Imported</span>` : ""}</div></div>
        <button class="icon-btn" data-act="dwclose" aria-label="Close">${DM.icon("close")}</button>
      </header>
      ${f ? `<div class="dw-alert">${DM.icon("alert", "icon icon-sm")}<span><b>${esc(f.label)}</b>${f.ticket ? ` · <a href="tickets.html?id=${f.ticket}">${f.ticket}</a> · ${esc(f.crew)} · ${esc(f.state || "")}` : ""}</span></div>` : ""}
      <div class="dw-quick">
        ${live ? `<a class="btn btn-ghost btn-sm" href="map.html?d=${encodeURIComponent(a.id)}">${DM.icon("map", "icon icon-sm")}${t("aViewMap")}</a>` : ""}
        ${live && !T.openFor(a.id) ? `<a class="btn btn-ghost btn-sm" href="tickets.html?new=${encodeURIComponent(a.id)}">${DM.icon("ticket", "icon icon-sm")}Raise ticket</a>` : ""}
        <button class="btn btn-ghost btn-sm" data-act="copy">${DM.icon("copy", "icon icon-sm")}${t("aCopyId")}</button>
        <button class="btn btn-ghost btn-sm" data-act="label1">${DM.icon("tag", "icon icon-sm")}${t("aLabel")}</button>
      </div>
      ${acts.length ? `<div class="dw-acts">${acts.map((k) => `<button class="bbtn" data-one="${k}">${R.ACTIONS[k].label}</button>`).join("")}</div>` : ""}
      <div class="dw-tabs" role="tablist">${[["overview", "aOverview"], ["tech", "aTech"], ["conn", "aConn"], ["history", "aHistory"]].map(([k, l]) =>
        `<button role="tab" aria-selected="${dwTab === k}" data-tab="${k}">${t(l)}</button>`).join("")}</div>`;
    let body = "";
    if (dwTab === "overview") {
      const w = R.warrantyState(a);
      body = kv([
        ["Category", catName(a.type)], ["Lifecycle", lifeBadge(a.life)],
        ["Location / holder", esc(whereOf(a))],
        a.ward ? ["Ward · zone", `Ward ${a.ward} · Zone ${a.zone}`] : null,
        ["Maintenance crew", esc(a.crew || "—")],
        ["Make · model", `${esc(a.make)} · ${esc(a.model)}`], ["Serial no.", `<span class="mono">${esc(a.serial)}</span>`],
        ["PO / batch", `<span class="mono">${esc(a.po)}</span>`], ["Value", rs(a.cost)],
        ["Received", `${fdate(a.received)} <span class="subtle">(${ago(a.received)} ago)</span>`],
        live ? ["Installed", `${fdate(a.installed)} <span class="subtle">(${ago(a.installed)} ago)</span>`] : null,
        ["Warranty until", `${fdate(a.warranty)} · <span class="wb w-${w}">${t(w === "ok" ? "wOk" : w === "soon" ? "wSoon" : "wExpired")}</span>`],
        a.life === "repair" ? ["Repair", `${esc(a.reason)} · ${esc(a.repairAt)} · ${a.rma} · since ${fdate(a.repairSince)}`] : null,
        a.life === "scrapped" ? ["Scrapped", `${esc(a.reason)} · ${fdate(a.scrappedAt)} · ${esc(a.approver || "")}`] : null,
        a.life === "instore" ? ["Store · bin", `${esc(a.store)} · ${esc(a.bin || "—")}`] : null,
        live && a.lat ? ["GPS", `<span class="mono">${a.lat.toFixed(5)}, ${a.lng.toFixed(5)}</span>`] : null
      ]);
    } else if (dwTab === "tech") {
      if (a.type === "ac") body = kv([
        ["Rated power", `${a.watt} W LED <span class="subtle">(replaces ${a.legacyWatt} W conventional)</span>`],
        live ? ["Pole · feeder · phase", `${a.pole} · Feeder ${a.feeder} · <span class="ph ph-${a.phase}">${a.phase}</span>`] : null,
        live ? ["Controller", esc(a.node || "RF mesh node")] : null,
        live ? ["Now", s.level ? `${s.level}% · ${DM.num(s.v, 0)} V · ${DM.num(s.i, 2)} A · ${DM.num(s.w, 0)} W · PF ${DM.num(s.pf, 2)}` : "Off"] : null,
        live ? ["Energy today", `${DM.num(s.kwh, 2)} kWh <span class="subtle">(conventional ${DM.num(s.legacyKwh, 2)})</span>`] : null,
        live ? ["Burning hours", `${DM.int(s.burnHrs)} h · ${DM.num(s.lifeUsed, 1)}% of 50,000 h life`] : null,
        live ? ["Availability (30 days)", DM.num(a.uptime30, 2) + "%"] : null
      ]);
      else if (a.type === "solar") body = kv([
        ["LED · PV module", `${a.watt} W · ${a.pvWp} Wp`], ["Battery", `${a.batAh} Ah LiFePO₄ · health ${a.batHealth}%`],
        live ? ["Charge now", `${DM.num(s.soc, 0)}% · ${DM.num(s.autonomy, 1)} nights autonomy`] : null,
        live ? ["Solar today", `${DM.num(s.genWh, 0)} Wh generated · ${DM.num(s.pvW, 0)} W now`] : null,
        live ? ["Gateway", `${esc(a.gateway)} · ${esc(a.comm)}`] : null,
        live ? ["Availability (30 days)", DM.num(a.uptime30, 2) + "%"] : null
      ]);
      else body = kv([
        ["Capacity", `${a.kva} kVA`], live ? ["Mode", esc(a.mode)] : null, live ? ["Network", `${esc(a.net)} · RSSI ${a.rssi} dBm · ${esc(a.firmware)}`] : null,
        live ? ["Contactor", s.contactor ? "ON" : "OFF"] : null,
        live ? ["Voltage R / Y / B", `${DM.num(s.vR, 0)} / ${DM.num(s.vY, 0)} / ${DM.num(s.vB, 0)} V`] : null,
        live ? ["Current R / Y / B", `${DM.num(s.iR, 1)} / ${DM.num(s.iY, 1)} / ${DM.num(s.iB, 1)} A`] : null,
        live ? ["Load now", `${DM.num(s.kw, 2)} kW of ${a.kva} kVA · ${DM.num((s.kw / (a.kva * 0.9)) * 100, 0)}% loaded`] : null,
        live ? ["Energy today", `${DM.num(s.kwh, 1)} kWh`] : null,
        live ? ["Door · earth leakage", `${s.door} · ${DM.num(s.earth, 0)} mA`] : null
      ]);
      if (!live) body += `<p class="subtle small">Live readings appear once the asset is installed and reporting.</p>`;
    } else if (dwTab === "conn") {
      if (a.type === "ac" && live) {
        const p = R.byId(a.ccms), same = p.lamps.map(R.byId).filter((l) => l && l.feeder === a.feeder).sort((x, y) => x.seq - y.seq);
        body = `<p class="small subtle">Supplied by</p><button class="conn-card" data-open="${p.id}">${sym(p)}<span><b>${p.id}</b><small>${esc(p.road)} · ${p.kva} kVA · ${p.lamps.length} lights</small></span>${lifeBadge(p.life)}</button>
          <p class="small subtle">Feeder ${a.feeder} — pole order from the panel</p>
          <ol class="chain">${same.map((l) => `<li><button class="lchip ${l.id === a.id ? "me" : ""}" data-open="${l.id}" title="${l.id}">${sym(l, "xs")}${l.pole.split("/")[1]}</button></li>`).join("")}</ol>`;
      } else if (a.type === "ccms" && live) {
        const ls = a.lamps.map(R.byId).filter(Boolean), byF = {};
        ls.forEach((l) => (byF[l.feeder] = byF[l.feeder] || []).push(l));
        const c = (s.counts || {});
        body = `<p class="small">${ls.length} lights · <span class="good">${DM.int(s.working || 0)} working</span> · ${DM.int(c.fault || 0)} faulty · ${DM.int(c.nocomm || 0)} no comm</p>` +
          Object.keys(byF).sort().map((fn) => `<p class="small subtle">Feeder ${fn} · ${byF[fn].length} lights</p><ol class="chain">${byF[fn].sort((x, y) => x.seq - y.seq).map((l) =>
            `<li><button class="lchip" data-open="${l.id}" title="${l.id}">${sym(l, "xs")}${l.pole.split("/")[1]}</button></li>`).join("")}</ol>`).join("") +
          `<p class="small subtle">Select these lights in the register: <button class="btn-link" data-act="selfeeder">select all ${ls.length}</button></p>`;
      } else if (a.type === "solar" && live) {
        const peers = R.list.filter((x) => x.type === "solar" && x.life === "installed" && x.gateway === a.gateway);
        body = `<p class="small subtle">${esc(a.site)} · gateway ${esc(a.gateway)} (${esc(a.comm)})</p><ol class="chain">${peers.map((l) =>
          `<li><button class="lchip ${l.id === a.id ? "me" : ""}" data-open="${l.id}" title="${l.id}">${sym(l, "xs")}${l.id.slice(-3)}</button></li>`).join("")}</ol>`;
      } else body = `<p class="subtle">Connections appear once the asset is installed. ${a.life === "instore" ? "Issue it to a crew, then mark it installed." : ""}</p>`;
    } else {
      const ev = R.history(a);
      body = `<ol class="tl">${ev.map((e) => `<li class="k-${e.kind} ${e.undone ? "undone" : ""}"><span class="tl-dot"></span><div><b>${esc(e.what)}</b>${e.undone ? ` <span class="chip tiny">undone</span>` : ""}<small class="subtle">${fdt(e.ts)} · ${esc(e.by || "")}</small></div></li>`).join("") || `<li class="subtle">No history yet</li>`}</ol>`;
    }
    DM.fill($("#drawer"), `<div class="dw-in">${head}<div class="dw-body" role="tabpanel">${body}</div></div>`);
  }
  function closeDrawer() { const dw = $("#drawer"); if (dw.open) dw.close(); dwId = null; syncUrl(); }

  /* ======================================================================
     Action dialog (one asset or many)
     ====================================================================== */
  const modal = () => $("#modal");
  function openModal(html, wide) {
    const m = modal(); m.className = "modal" + (wide ? " wide" : ""); DM.fill(m, html);
    if (!m.open) m.showModal();
    const first = m.querySelector("select, input, textarea, button.btn-primary"); if (first) first.focus();
  }
  const closeModal = () => { if (modal().open) modal().close(); };
  const mHead = (title, sub) => `<header class="md-head"><div><h2 id="mdTitle">${title}</h2>${sub ? `<p class="subtle small">${sub}</p>` : ""}</div><button class="icon-btn" data-act="mdclose" aria-label="Close">${DM.icon("close")}</button></header>`;

  let pending = null;
  function openAction(action, ids) {
    const A = R.ACTIONS[action], items = ids.map(R.byId).filter(Boolean);
    const ok = [], skip = {};
    items.forEach((a) => { const why = R.eligible(action, a); if (why) (skip[why] = skip[why] || []).push(a.id); else ok.push(a); });
    const cities = [...new Set(ok.map((a) => a.city))], types = [...new Set(ok.map((a) => a.type))];
    const one = cities.length === 1 ? cities[0] : null;
    pending = { action, ids: ok.map((a) => a.id), one, types };
    const crews = R.crewsFor(one || C.cities[0].id).map((c) => c.replace(/ ·.*/, ""));
    const sel = (id, label, opts, req) => `<label class="fld"><span>${label}${req ? " *" : ""}</span><select id="${id}" ${req ? "required" : ""}>${opts.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("")}</select></label>`;
    let fields = "", blocked = "";
    const needOne = action === "install" || action === "remap";
    if (needOne && !one && ok.length) blocked = "Pick assets from one city at a time for this action — they are wired to panels and sites in that city.";
    if (action === "assignCrew" || action === "issue") fields += sel("pCrew", "Crew", crews.map((c) => [c + " · X", c]), true);
    if ((action === "install" && types.includes("ac")) || action === "remap") {
      const panels = one ? R.list.filter((p) => p.type === "ccms" && p.life === "installed" && p.city === one) : [];
      fields += sel("pCcms", "CCMS panel", panels.map((p) => [p.id, `${p.id} · ${p.road} · ${p.lamps.length} lights · ${p.kva} kVA`]), true);
      fields += sel("pFeeder", "Feeder", [["1", "Feeder 1"], ["2", "Feeder 2"], ["3", "Feeder 3"], ["4", "Feeder 4 (new)"]], true);
      fields += `<p class="hint" id="loadHint"></p>`;
    }
    if (action === "install" && types.includes("solar")) {
      const sites = one ? [...new Map(R.list.filter((x) => x.type === "solar" && x.life === "installed" && x.city === one).map((x) => [x.gateway, x])).values()] : [];
      fields += sel("pSite", "Solar site", sites.map((x) => [x.id, `${x.site} · ${x.gateway}`]), true);
    }
    if ((action === "install" && types.includes("ccms")) || action === "ward") {
      fields += `<div class="fld-row"><label class="fld"><span>Ward *</span><input id="pWard" type="number" min="1" max="200" value="12" required></label>
        <label class="fld"><span>Zone *</span><select id="pZone">${[1, 2, 3, 4, 5, 6].map((z) => `<option>${z}</option>`).join("")}</select></label></div>`;
    }
    if (action === "repair") {
      const reasons = { ac: ["LED driver failure", "Water ingress", "Lens / housing damage", "Surge damage"], solar: ["Charge controller failure", "Battery not holding charge", "PV module cracked"], ccms: ["Contactor / MCB failure", "Modem / SIM failure", "Meter failure"] };
      const all = [...new Set(types.flatMap((x) => reasons[x]))].concat(["Other"]);
      fields += sel("pReason", "Fault reason", all.map((r) => [r, r]), true) + sel("pVendor", "Send to", R.REPAIR_VENDORS.map((v) => [v, v]), true);
    }
    if (action === "scrap") {
      fields += sel("pReason", "Reason", R.SCRAP_REASONS.map((r) => [r, r]), true);
      fields += `<label class="check"><input type="checkbox" id="pConfirm"> I confirm these ${ok.length} assets are written off (recorded with my name as approver)</label>`;
    }
    fields += `<label class="fld"><span>Note (optional)</span><textarea id="pNote" rows="2" maxlength="300" placeholder="Work order, gate pass, remarks…"></textarea></label>`;
    const skipped = Object.entries(skip);
    const skipHtml = skipped.length ? `<details class="skip"><summary>${DM.int(skipped.reduce((n, [, v]) => n + v.length, 0))} will be skipped</summary><ul>${skipped.map(([why, ids]) =>
      `<li><b>${ids.length}</b> ${why} <span class="subtle mono">${ids.slice(0, 6).join(", ")}${ids.length > 6 ? "…" : ""}</span></li>`).join("")}</ul></details>` : "";
    openModal(`${mHead(A.label, `${DM.int(ok.length)} of ${DM.int(items.length)} selected assets ${ok.length === 1 ? "is" : "are"} eligible`)}
      <form class="md-body" id="actForm" novalidate>
        ${blocked ? `<p class="error-text">${DM.icon("alert", "icon icon-sm")} ${blocked}</p>` : fields}
        ${skipHtml}
        <p class="error-text" id="actErr" role="alert"></p>
        <footer class="md-foot"><button type="button" class="btn btn-ghost" data-act="mdclose">Cancel</button>
          <button type="submit" class="btn btn-primary" ${!ok.length || blocked ? "disabled" : ""}>${A.label} · ${DM.int(ok.length)}</button></footer>
      </form>`);
    const cc = $("#pCcms");
    if (cc) {
      const hint = () => {
        const p = R.byId(cc.value); if (!p) return;
        const addW = ok.reduce((n, a) => n + (a.watt || 0), 0), nowW = p.lamps.reduce((n, id) => n + ((R.byId(id) || {}).watt || 0), 0);
        const pct = ((nowW + addW) / (p.kva * 900)) * 100;
        const far = action === "remap" ? ok.filter((a) => a.lat && Math.hypot((a.lat - p.lat) * 111, (a.lng - p.lng) * 105) > 1.5).length : 0;
        $("#loadHint").innerHTML = `Connected load after this: ${DM.num((nowW + addW) / 1000, 2)} kW of ${p.kva} kVA (${DM.num(pct, 0)}%)` +
          (pct > 80 ? ` · <span class="bad">over 80% — consider another panel</span>` : "") + (far ? ` · <span class="bad">${far} light(s) are more than 1.5 km from this panel</span>` : "");
      };
      cc.addEventListener("change", hint); hint();
    }
  }
  function submitAction(e) {
    e.preventDefault();
    const p = pending; if (!p) return;
    const v = (id) => { const el = $("#" + id); return el ? el.value : ""; };
    if (p.action === "scrap" && !$("#pConfirm").checked) { $("#actErr").textContent = "Tick the confirmation to write these assets off."; return; }
    if ($("#pWard") && !(+v("pWard") >= 1)) { $("#actErr").textContent = "Enter a ward number."; return; }
    const params = { crew: v("pCrew"), ccms: v("pCcms"), feeder: v("pFeeder"), ward: v("pWard"), zone: v("pZone"), reason: v("pReason"), vendor: v("pVendor"), note: v("pNote").trim() };
    if (p.action === "install" && p.types.includes("solar")) params.peers = { [p.one]: v("pSite") };
    const res = R.act(p.action, p.ids, params);
    if (res.done.length) res.done.forEach((id) => st.sel.delete(id));   // done items leave the selection; skipped ones stay for a retry
    closeModal();
    afterChange();
    if (res.batch) {
      DM.toast({ title: `${R.ACTIONS[p.action].label} — ${DM.int(res.done.length)} done`, html: true, type: "good", timeout: 9000,
        body: `${res.skipped.length ? DM.int(res.skipped.length) + " skipped · " : ""}<button class="btn-link" data-undo="${res.batch.bid}">Undo</button>` });
    } else DM.toast({ title: "Nothing changed", body: res.skipped.length ? `${res.skipped.length} skipped: ${res.skipped[0].why}` : "", type: "warn" });
  }

  /* ======================================================================
     Import (CSV) / Export / Labels / Activity
     ====================================================================== */
  function parseCSV(text) {
    const out = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === ",") { row.push(cell); cell = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((c) => c.trim() !== "")) out.push(row); row = []; }
      else cell += ch;
    }
    row.push(cell); if (row.some((c) => c.trim() !== "")) out.push(row);
    if (!out.length) return [];
    const head = out[0].map((h) => h.trim().toLowerCase());
    return out.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] == null ? "" : r[i]])));
  }
  const csvCell = (v) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  function download(name, text) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function exportCsv(items) {
    const cols = ["asset_id", "category", "lifecycle", "health", "city", "location_or_holder", "ccms", "feeder", "pole", "phase", "rating", "make", "model", "serial", "po", "crew",
      "ward", "zone", "latitude", "longitude", "received", "installed", "warranty_until", "warranty_state", "value_inr"];
    const iso = (ms) => (ms ? new Date(ms).toISOString().slice(0, 10) : "");
    const lines = [cols.join(",")].concat(items.map((a) => [a.id, a.type, a.life, R.health(a) || "", cityName(a.city), whereOf(a), a.ccms || "", a.feeder || "", a.pole || "", a.phase || "",
      rating(a), a.make, a.model, a.serial, a.po, a.crew || "", a.ward || "", a.zone || "", a.lat ? a.lat.toFixed(6) : "", a.lng ? a.lng.toFixed(6) : "",
      iso(a.received), a.life === "installed" ? iso(a.installed) : "", iso(a.warranty), R.warrantyState(a), a.cost || 0].map(csvCell).join(",")));
    download(`deepmarg-assets-${new Date().toISOString().slice(0, 10)}.csv`, lines.join("\r\n"));
    DM.toast({ title: "Export ready", body: `${DM.int(items.length)} assets · CSV opens in Excel`, type: "good" });
  }

  function openImport() {
    openModal(`${mHead("Import assets (CSV)", "Receive new stock into a city store. Each row is validated before anything is added.")}
      <div class="md-body">
        <ol class="steps small">
          <li>Download the template and fill one row per asset. <button class="btn-link" data-act="tpl">Download template</button></li>
          <li>Required: <span class="mono">${R.IMPORT_COLS.slice(0, 7).join(", ")}</span>. type = ac, solar or ccms; city_code = ${C.cities.map((c) => c.code).join(", ")}.</li>
          <li>Pick the file (or paste its text below), check the preview, then import the valid rows.</li>
        </ol>
        <label class="file-drop"><input type="file" id="impFile" accept=".csv,text/csv">${DM.icon("upload", "icon")}<span>Choose a CSV file</span></label>
        <label class="fld"><span>…or paste CSV text</span><textarea id="impText" rows="4" class="mono" placeholder="${R.IMPORT_COLS.join(",")}"></textarea></label>
        <div id="impPreview"></div>
        <footer class="md-foot"><button type="button" class="btn btn-ghost" data-act="mdclose">Cancel</button><button type="button" class="btn btn-primary" id="impGo" disabled>Import</button></footer>
      </div>`, true);
    let checked = [];
    const preview = (text) => {
      const rowsIn = parseCSV(text);
      checked = R.validate(rowsIn);
      const good = checked.filter((x) => !x.errs.length);
      $("#impPreview").innerHTML = !rowsIn.length ? `<p class="error-text">No rows found — the first line must be the header.</p>` :
        `<p class="small"><b class="good">${good.length} ready</b> · <b class="${good.length < checked.length ? "bad" : "subtle"}">${checked.length - good.length} with errors</b> (rows with errors are not imported)</p>
        <div class="table-wrap imp-t"><table class="table"><thead><tr><th>Line</th><th>asset_id</th><th>type</th><th>city</th><th>Check</th></tr></thead><tbody>
        ${checked.slice(0, 200).map((x) => `<tr class="${x.errs.length ? "bad-row" : ""}"><td>${x.line}</td><td class="mono">${esc(x.id || "—")}</td><td>${esc(x.type)}</td><td>${esc(x.code)}</td>
          <td>${x.errs.length ? `<span class="bad">${esc(x.errs.join("; "))}</span>` : `<span class="good">OK</span>`}</td></tr>`).join("")}</tbody></table></div>`;
      $("#impGo").disabled = !good.length;
      $("#impGo").textContent = good.length ? `Import ${good.length} into store` : "Import";
    };
    $("#impFile").addEventListener("change", (e) => {
      const f = e.target.files[0]; if (!f) return;
      if (f.size > 5e6) { $("#impPreview").innerHTML = `<p class="error-text">File is larger than 5 MB — split it into smaller files.</p>`; return; }
      f.text().then((txt) => { $("#impText").value = txt.slice(0, 200000); preview(txt); });
    });
    $("#impText").addEventListener("input", (e) => preview(e.target.value));
    $("#impGo").addEventListener("click", () => {
      const n = R.importRows(checked.filter((x) => !x.errs.length));
      closeModal(); afterChange();
      DM.toast({ title: `${DM.int(n)} assets received into store`, body: "Find them under In store", type: "good" });
    });
  }
  function template() {
    const code = (Shell.cityById[st.city] || C.cities[0]).code;
    download("deepmarg-asset-import-template.csv", [R.IMPORT_COLS.join(","),
      `${code}-SL-950001,ac,${code},Prakash LED,PL-SL-70W,PL00001234,70,PO/${code}/2026/0901,3350,5`,
      `${code}-SSL-95001,solar,${code},SuryaKiran,SK-AIO-30W,SK00004567,30,PO/${code}/2026/0902,21600,5`,
      `${code}-CCMS-9501,ccms,${code},GridSense,GS-CCMS-15K,GS00007890,15,PO/${code}/2026/0903,101000,7`].join("\r\n"));
  }

  /* Code 39 barcode — readable by any handheld barcode scanner */
  const C39 = { "0": "000110100", "1": "100100001", "2": "001100001", "3": "101100000", "4": "000110001", "5": "100110000", "6": "001110000", "7": "000100101", "8": "100100100", "9": "001100100",
    A: "100001001", B: "001001001", C: "101001000", D: "000011001", E: "100011000", F: "001011000", G: "000001101", H: "100001100", I: "001001100", J: "000011100", K: "100000011", L: "001000011",
    M: "101000010", N: "000010011", O: "100010010", P: "001010010", Q: "000000111", R: "100000110", S: "001000110", T: "000010110", U: "110000001", V: "011000001", W: "111000000", X: "010010001",
    Y: "110010000", Z: "011010000", "-": "010000101", ".": "110000100", " ": "011000100", "*": "010010100" };
  function code39(text) {
    let x = 0, bars = "";
    ("*" + text.toUpperCase() + "*").split("").forEach((ch) => {
      const p = C39[ch]; if (!p) return;
      for (let i = 0; i < 9; i++) { const w = p[i] === "1" ? 3 : 1; if (i % 2 === 0) bars += `<rect x="${x}" y="0" width="${w}" height="40"/>`; x += w; }
      x += 1;
    });
    return `<svg class="bc" viewBox="0 0 ${x} 40" preserveAspectRatio="none" role="img" aria-label="Barcode ${esc(text)}">${bars}</svg>`;
  }
  function printLabels(items) {
    if (items.length > 600) { DM.toast({ title: "Too many labels", body: "Print up to 600 at a time — narrow the selection.", type: "warn" }); return; }
    $("#printArea").innerHTML = `<div class="labels">${items.map((a) => `<div class="label">
      <div class="lb-top"><b>DEEPMARG</b><span>${esc(C.company.name)} · ${esc(cityName(a.city))}</span></div>
      <div class="lb-id">${a.id}</div>${code39(a.id)}
      <div class="lb-meta">${esc(catName(a.type))} · ${rating(a)} · ${esc(a.make)} · S/N ${esc(a.serial)}</div></div>`).join("")}</div>`;
    document.body.classList.add("printing");
    setTimeout(() => window.print(), 60);
  }

  function openLog() {
    const log = R.log();
    openModal(`${mHead("Activity", "Every change made on this register, newest first. Undo restores the previous values.")}
      <div class="md-body"><ul class="log">${log.length ? log.map((b) => `<li class="${b.undone ? "undone" : ""}">
        <div><b>${esc(b.text)}</b> <span class="subtle">· ${DM.int(b.items.length)} asset${b.items.length > 1 ? "s" : ""}</span>${b.note ? `<p class="small">${esc(b.note)}</p>` : ""}
          <small class="subtle">${fdt(b.ts)} · ${esc(b.user)} · <span class="mono">${b.items.slice(0, 4).map((i) => i.id).join(", ")}${b.items.length > 4 ? "…" : ""}</span></small></div>
        ${b.undone ? `<span class="chip tiny">undone</span>` : b.noUndo ? "" : `<button class="btn btn-ghost btn-sm" data-undo="${b.bid}">${DM.icon("undo", "icon icon-sm")}Undo</button>`}
      </li>`).join("") : `<li class="subtle">No changes yet. Assign, move, repair or import assets and they appear here.</li>`}</ul></div>`, true);
  }

  /* ======================================================================
     Render all & events
     ====================================================================== */
  function renderAll() {
    $("#regTotal").textContent = `${DM.int(inCity().length)} ${DM.lang === "hi" ? "परिसंपत्तियाँ" : "assets"}${st.city === "all" ? "" : " · " + cityName(st.city)}`;
    renderCats(); renderCharts(); renderPipe(); renderStock(); renderQuick(); renderFilters(); renderRegister();
    const late = T.kpis(st.city === "all" ? T.list : T.list.filter((x) => x.city === st.city)).breached, bc = $("#bellCount");
    bc.textContent = late > 99 ? "99+" : late; bc.dataset.count = late; $("#bellBtn").title = `${late} tickets past their SLA`;
  }
  function afterChange() {
    const live = new Set(R.list.map((a) => a.id));
    [...st.sel].forEach((id) => { if (!live.has(id)) st.sel.delete(id); });
    renderAll();
    if ($("#drawer").open) renderDrawer();
  }
  function setF(k, v) { st[k] = v; st.page = 1; syncUrl(); renderAll(); }

  function bind() {
    Shell.bind({
      onCity: (id) => { st.city = id; st.page = 1; st.sel.clear(); renderAll(); },
      onLang: () => { Shell.renderAstroStrip(new Date(), st.city); renderAll(); if ($("#drawer").open) renderDrawer(); }
    });

    $("#catGrid").addEventListener("click", (e) => { const b = e.target.closest("[data-cat]"); if (b) setF("cat", b.dataset.cat); });
    $("#catGrid").addEventListener("keydown", (e) => {
      if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      const tabs = $$("[data-cat]"), i = tabs.indexOf(document.activeElement); if (i < 0) return;
      const n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length]; n.focus(); setF("cat", n.dataset.cat); $(`[data-cat="${n.dataset.cat}"]`).focus();
    });
    // charts: hover or focus shows the slice in the middle, a click filters
    const pies = $("#pies");
    const peek = (e) => {
      $$(".pie", pies).forEach((p) => { p.classList.remove("peek"); $(".pie-c", p).innerHTML = `<b class="tnum">${p.dataset.total}</b><small>${t("aTotal")}</small>`; $$(".arc.hot", p).forEach((a) => a.classList.remove("hot")); });
      const h = e && e.target.closest("[data-pk]"); if (!h || h.disabled) return;
      const p = h.closest(".pie"), arc = $(`.arc[data-pv="${h.dataset.pv}"]`, p); if (!arc) return;
      p.classList.add("peek"); arc.classList.add("hot"); $(".pie-c", p).innerHTML = `<b class="tnum">${arc.dataset.pct}</b><small>${esc(arc.dataset.lbl)}</small>`;
    };
    pies.addEventListener("pointerover", peek); pies.addEventListener("focusin", peek);
    pies.addEventListener("pointerleave", () => peek()); pies.addEventListener("focusout", () => peek());
    pies.addEventListener("click", (e) => {
      const b = e.target.closest("[data-pk]"); if (!b) return;
      const k = b.dataset.pk, v = b.dataset.pv, off = st[k] === v;
      if (k === "life") st.health = ""; if (k === "health") st.life = "";
      setF(k, off ? (k === "cat" ? "all" : "") : v);
      const again = $(`button[data-pk="${k}"][data-pv="${v}"]`, pies); if (again) again.focus({ preventScroll: true });
    });
    $("#areaChart").addEventListener("click", (e) => {
      const b = e.target.closest("[data-area]"); if (!b) return;
      if (st.city === "all") { st.city = b.dataset.area; Shell.setCity(st.city); st.sel.clear(); Shell.renderAstroStrip(new Date(), st.city); setF("page", 1); }
      else setF("zone", st.zone === b.dataset.area ? "" : b.dataset.area);
    });
    $("#pipe").addEventListener("click", (e) => {
      const h = e.target.closest("[data-health]"); if (h) { st.life = ""; setF("health", st.health === h.dataset.health ? "" : h.dataset.health); return; }
      const b = e.target.closest("[data-life]"); if (b) { st.health = ""; setF("life", st.life === b.dataset.life ? "" : b.dataset.life); }
    });
    $("#stock").addEventListener("click", (e) => {
      const b = e.target.closest("[data-stock]"); if (!b) return;
      const [city, cat] = b.dataset.stock.split("|");
      if (st.city !== city) { st.city = city; Shell.setCity(city); }
      Object.assign(st, { cat, life: "instore", health: "", qv: "" }); setF("page", 1);
      $("#register").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("#quickViews").addEventListener("click", (e) => { const b = e.target.closest("[data-qv]"); if (b) { setF("qv", st.qv === b.dataset.qv ? "" : b.dataset.qv); $("#register").scrollIntoView({ behavior: "smooth", block: "start" }); } });

    const sels = { fLife: "life", fHealth: "health", fWarranty: "warranty", fZone: "zone", fMake: "make" };
    Object.entries(sels).forEach(([id, k]) => $("#" + id).addEventListener("change", (e) => setF(k, e.target.value)));
    let qT; $("#q").addEventListener("input", (e) => { clearTimeout(qT); qT = setTimeout(() => setF("q", e.target.value.trim()), 180); });
    $("#activeFilters").addEventListener("click", (e) => { const b = e.target.closest("[data-unset]"); if (b) setF(b.dataset.unset, b.dataset.unset === "cat" ? "all" : ""); });
    const clearAll = () => { Object.assign(st, { cat: "all", life: "", health: "", warranty: "", zone: "", make: "", qv: "", q: "" }); setF("page", 1); };
    $("#clearBtn").addEventListener("click", clearAll);

    // columns menu
    const cm = $("#colMenu");
    $("#colBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      cm.innerHTML = COLS.filter((c) => !c.always).map((c) => `<label class="check"><input type="checkbox" data-col="${c.k}" ${colOn[c.k] ? "checked" : ""}> ${c.h}</label>`).join("");
      cm.hidden = !cm.hidden; $("#colBtn").setAttribute("aria-expanded", !cm.hidden);
    });
    cm.addEventListener("change", (e) => { const k = e.target.dataset.col; colOn[k] = e.target.checked; localStorage.setItem(COLS_KEY, JSON.stringify(colOn)); renderRegister(); });
    cm.addEventListener("click", (e) => e.stopPropagation());
    document.addEventListener("click", () => { cm.hidden = true; $("#colBtn").setAttribute("aria-expanded", "false"); });

    // register: sort, select, open
    const reg = $("#register");
    reg.addEventListener("click", (e) => {
      const th = e.target.closest("th[data-sort]");
      if (th) { const k = th.dataset.sort; st.sort = { k, dir: st.sort.k === k ? -st.sort.dir : 1 }; renderRegister(); return; }
      if (e.target.closest("input[type=checkbox], label.ck")) return;
      const pg = e.target.closest("[data-page]"); if (pg) { st.page = +pg.dataset.page; renderRegister(); $("#register").scrollIntoView({ block: "start" }); return; }
      const act = e.target.closest("[data-act]");
      if (act && act.dataset.act === "selall") { rows.forEach((a) => st.sel.add(a.id)); renderRegister(); return; }
      if (act && act.dataset.act === "selnone") { st.sel.clear(); renderRegister(); return; }
      if (act && act.dataset.act === "clear") { clearAll(); return; }
      const bulk = e.target.closest("[data-bulk]");
      if (bulk) {
        const ids = [...st.sel], k = bulk.dataset.bulk;
        if (k === "export") exportCsv(ids.map(R.byId).filter(Boolean));
        else if (k === "labels") printLabels(ids.map(R.byId).filter(Boolean));
        else openAction(k, ids);
        return;
      }
      if (e.target.closest("#bulkClear")) { st.sel.clear(); renderRegister(); return; }
      const op = e.target.closest("[data-open]"); if (op) { openDrawer(op.dataset.open); return; }
      const tr = e.target.closest("[data-row]"); if (tr && !e.target.closest("a, button, select")) openDrawer(tr.dataset.row);
    });
    reg.addEventListener("keydown", (e) => {
      const th = e.target.closest("th[data-sort]"); if (th && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); th.click(); }
    });
    reg.addEventListener("change", (e) => {
      if (e.target.id === "ckAll") { rows.slice((st.page - 1) * st.per, st.page * st.per).forEach((a) => toggleSel(a.id, e.target.checked)); renderRegister(); return; }
      if (e.target.id === "perSel") { st.per = +e.target.value; localStorage.setItem("dm_assetper", st.per); st.page = 1; renderRegister(); return; }
      const ck = e.target.dataset.ck; if (ck) { toggleSel(ck, e.target.checked); e.target.closest("[data-row]").classList.toggle("sel", e.target.checked); renderSelection(); const all = $("#ckAll"); if (all) all.checked = rows.slice((st.page - 1) * st.per, st.page * st.per).every((a) => st.sel.has(a.id)); }
    });

    // drawer
    const dw = $("#drawer");
    dw.addEventListener("click", (e) => {
      if (e.target === dw) { closeDrawer(); return; }                       // click on the backdrop
      const tab = e.target.closest("[data-tab]"); if (tab) { dwTab = tab.dataset.tab; renderDrawer(); return; }
      const op = e.target.closest("[data-open]"); if (op) { openDrawer(op.dataset.open); return; }
      const one = e.target.closest("[data-one]"); if (one) { openAction(one.dataset.one, [dwId]); return; }
      const act = e.target.closest("[data-act]"); if (!act) return;
      if (act.dataset.act === "dwclose") closeDrawer();
      else if (act.dataset.act === "copy") { navigator.clipboard && navigator.clipboard.writeText(dwId); DM.toast({ title: "Copied", body: dwId, type: "good", timeout: 2000 }); }
      else if (act.dataset.act === "label1") printLabels([R.byId(dwId)]);
      else if (act.dataset.act === "selfeeder") { const p = R.byId(dwId); st.sel = new Set(p.lamps); closeDrawer(); Object.assign(st, { cat: "ac", q: p.id, life: "", health: "", qv: "" }); setF("page", 1); $("#register").scrollIntoView({ block: "start" }); }
    });
    dw.addEventListener("close", () => { dwId = null; syncUrl(); });

    // modal
    const m = modal();
    m.addEventListener("click", (e) => {
      if (e.target === m) { closeModal(); return; }
      const act = e.target.closest("[data-act]"); if (!act) return;
      if (act.dataset.act === "mdclose") closeModal();
      else if (act.dataset.act === "tpl") template();
    });
    m.addEventListener("submit", (e) => { if (e.target.id === "actForm") submitAction(e); });
    document.addEventListener("click", (e) => {
      const u = e.target.closest("[data-undo]"); if (!u) return;
      if (R.undo(u.dataset.undo)) { afterChange(); DM.toast({ title: "Undone", body: "Previous values restored", type: "info" }); if (m.open) openLog(); }
    });

    $("#bellBtn").addEventListener("click", () => { location.href = "tickets.html?sla=breached"; });
    $("#importBtn").addEventListener("click", openImport);
    $("#exportBtn").addEventListener("click", () => exportCsv(st.sel.size ? [...st.sel].map(R.byId).filter(Boolean) : rows));
    $("#logBtn").addEventListener("click", openLog);
    $("#resetBtn").addEventListener("click", () => {
      if (!R.changedCount()) { DM.toast({ title: "Nothing to reset", type: "info" }); return; }
      if (confirm("Discard all demo changes made on this register in this browser?")) { R.reset(); location.reload(); }
    });
    addEventListener("afterprint", () => { document.body.classList.remove("printing"); $("#printArea").innerHTML = ""; });

    let wasMobile = matchMedia("(max-width: 960px)").matches;
    matchMedia("(max-width: 960px)").addEventListener("change", (e) => { if (e.matches !== wasMobile) { wasMobile = e.matches; renderRegister(); } });
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.body.insertAdjacentHTML("afterbegin", SPRITE);
    DM.applyI18n();
    Shell.renderStatic();
    $("#fVer").textContent = C.platform.version;
    Shell.renderAstroStrip(new Date(), st.city);
    bind();
    renderAll();
    const openId = U.get("id"); if (openId && R.byId(openId)) openDrawer(openId);

    setInterval(() => {                       // live telemetry (demo): health and readings move
      if (modal().open) return;
      D.tick(new Date());
      renderCats(); renderCharts(true); renderPipe(); renderQuick();
      if (!st.sel.size && document.activeElement && !document.activeElement.closest("#register")) renderRegister();
      if ($("#drawer").open) renderDrawer();
    }, 15000);
    let lastMin = Math.floor(Date.now() / 60000);
    setInterval(() => { const m = Math.floor(Date.now() / 60000); if (m !== lastMin) { lastMin = m; Shell.renderAstroStrip(new Date(), st.city); } }, 5000);
  });
})();
