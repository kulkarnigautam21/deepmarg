/* ==========================================================================
   Deepmarg — shared runtime: theme, language (EN / हिं), toasts, formatting,
   session handling. Works from file:// with no server.
   ========================================================================== */
(function () {
  "use strict";
  const C = window.DM_CONFIG;
  const DM = (window.DM = window.DM || {});

  /* ---------------- i18n ---------------- */
  DM.dict = {
    en: {
      signIn: "Sign in", welcome: "Welcome back", signInSub: "Sign in to your city operations console",
      username: "Username", usernamePh: "Enter your username", password: "Password", passwordPh: "Enter your password",
      remember: "Remember this device for 30 days", forgot: "Forgot password?", continue: "Continue",
      capsOn: "Caps Lock is on", twoStep: "Two-step verification", otpSub: "Enter the 6-digit code sent to",
      otpSubApp: "Enter the 6-digit code from your authenticator app", viaSms: "SMS OTP", viaApp: "Authenticator",
      verify: "Verify & sign in", resend: "Resend code", resendIn: "Resend in", back: "Back",
      codeExpires: "Code expires in", verified: "Verified", redirecting: "Taking you to your command centre…",
      secureNote: "Protected by two-factor authentication", demoCreds: "Demo credentials",
      heroTitle: "Every street, lit right.", heroSub: "One command centre for every smart street light across your cities — astro-scheduled, energy-optimised and fault-aware in real time.",
      f1: "Astronomical ON/OFF scheduling for every city", f2: "Live fault detection with SLA-based ticketing", f3: "Energy, ₹ savings & CO₂ tracked per feeder",
      dashboard: "Dashboard", liveMap: "Live Map", assets: "Assets", faults: "Faults & Tickets", energy: "Energy",
      schedules: "Schedules", reports: "Reports", settings: "Settings", logout: "Log out", profile: "Profile",
      allCities: "All cities", sunrise: "Sunrise", sunset: "Sunset", lightsOn: "Lights ON", lightsOff: "Lights OFF", moon: "Moon",
      gm: "Good morning", ga: "Good afternoon", ge: "Good evening", gn: "Good night",
      kraTitle: "Key Result Areas", kraSub: "Live performance against contractual SLAs",
      uptime: "Lamp Availability", energySaved: "Energy Saved Today", burn: "Burning-Hour Compliance",
      openFaults: "Open Faults", mttr: "Mean Time to Repair", co2: "CO₂ Avoided Today", network: "Network Health", dayBurn: "Day-Burning Lamps",
      target: "Target", energyProfile: "Energy profile — today", lampStatus: "Lamp status — now",
      cityPerf: "City performance", liveAlerts: "Live alerts", astroClock: "Astronomical clock", panelGrid: "CCMS panel health",
      live: "Live", syncedAt: "Synced", soon: "This module is part of the next build.",
      onState: "ON", dimmed: "Dimmed", offState: "OFF", fault: "Fault", noComm: "No comm",
      dayLength: "Day length", civilDusk: "Civil dusk", civilDawn: "Civil dawn", solarNoon: "Solar noon", nightHrs: "Burning window",
      ack: "Acknowledge all", sessionExpired: "Session expired. Please sign in again.",
      mapSub: "Every light, panel and fault — plotted by GPS", searchPh: "Search device ID, pole, road or ticket",
      tAc: "AC street light", tSolar: "Solar street light", tCcms: "CCMS panel",
      viewAs: "View as", vTech: "Technician", vAuth: "Authority", vCitizen: "Citizen",
      legend: "Legend", lgShape: "Device type — shape", lgColour: "Status — colour", faultList: "Faults in view", noFaultsHere: "No open faults in this area",
      fitCity: "Fit to city", locate: "My location", fullscreen: "Full screen", satellite: "Satellite", inView: "In view",
      zoomHint: "Zoom in or pick a city to see individual lights",
      cWorking: "Working normally", cDimmed: "Working — dimmed late at night to save energy",
      cOffDay: "Off for daytime — switches on automatically at {t}", cBroken: "Not working — repair team assigned",
      cBrokenNew: "Not working — reported, a team will be assigned shortly", cFixBy: "Expected to be fixed by {t}",
      cNoComm: "We can't reach this light right now — it may still be working", cSolar: "Runs on solar power · battery {p}% full",
      cPanel: "Control panel powering {n} street lights · {w} working", cId: "Light ID (quote this when you complain)",
      cPanelId: "Panel ID", cWhere: "Location", cSaved: "Energy saved today", cReport: "Report a problem", cHelpline: "Helpline",
      cShare: "Copy link", reportedOk: "Complaint registered", cOverdue: "Repair is overdue — escalated to the city engineer", cFan: "≈ a ceiling fan running for {h} hours", customer: "Customer", deployFor: "Deployment for"
    },
    hi: {
      signIn: "साइन इन", welcome: "पुनः स्वागत है", signInSub: "अपने शहर संचालन कंसोल में साइन इन करें",
      username: "उपयोगकर्ता नाम", usernamePh: "अपना उपयोगकर्ता नाम दर्ज करें", password: "पासवर्ड", passwordPh: "अपना पासवर्ड दर्ज करें",
      remember: "इस डिवाइस को 30 दिनों तक याद रखें", forgot: "पासवर्ड भूल गए?", continue: "आगे बढ़ें",
      capsOn: "कैप्स लॉक चालू है", twoStep: "दो-चरणीय सत्यापन", otpSub: "भेजा गया 6 अंकों का कोड दर्ज करें",
      otpSubApp: "ऑथेंटिकेटर ऐप से 6 अंकों का कोड दर्ज करें", viaSms: "SMS OTP", viaApp: "ऑथेंटिकेटर",
      verify: "सत्यापित करें", resend: "कोड दोबारा भेजें", resendIn: "दोबारा भेजें", back: "वापस",
      codeExpires: "कोड की वैधता", verified: "सत्यापित", redirecting: "आपको कमांड सेंटर ले जा रहे हैं…",
      secureNote: "दो-चरणीय प्रमाणीकरण द्वारा सुरक्षित", demoCreds: "डेमो क्रेडेंशियल",
      heroTitle: "हर सड़क, सही रोशनी।", heroSub: "आपके सभी शहरों की हर स्मार्ट स्ट्रीट लाइट के लिए एक कमांड सेंटर — खगोलीय समय-सारिणी, ऊर्जा-अनुकूलित और रियल-टाइम खराबी पहचान।",
      f1: "हर शहर के लिए खगोलीय चालू/बंद समय-सारिणी", f2: "SLA आधारित टिकटिंग के साथ लाइव खराबी पहचान", f3: "हर फीडर पर ऊर्जा, ₹ बचत और CO₂ ट्रैकिंग",
      dashboard: "डैशबोर्ड", liveMap: "लाइव मानचित्र", assets: "परिसंपत्तियाँ", faults: "खराबी और टिकट", energy: "ऊर्जा",
      schedules: "समय-सारिणी", reports: "रिपोर्ट", settings: "सेटिंग्स", logout: "लॉग आउट", profile: "प्रोफ़ाइल",
      allCities: "सभी शहर", sunrise: "सूर्योदय", sunset: "सूर्यास्त", lightsOn: "लाइट चालू", lightsOff: "लाइट बंद", moon: "चंद्रमा",
      gm: "सुप्रभात", ga: "नमस्कार", ge: "शुभ संध्या", gn: "शुभ रात्रि",
      kraTitle: "मुख्य परिणाम क्षेत्र", kraSub: "अनुबंधित SLA के सापेक्ष लाइव प्रदर्शन",
      uptime: "लैंप उपलब्धता", energySaved: "आज की ऊर्जा बचत", burn: "प्रज्वलन-समय अनुपालन",
      openFaults: "खुली खराबियाँ", mttr: "औसत मरम्मत समय", co2: "आज CO₂ में कमी", network: "नेटवर्क स्वास्थ्य", dayBurn: "दिन में जलते लैंप",
      target: "लक्ष्य", energyProfile: "ऊर्जा प्रोफ़ाइल — आज", lampStatus: "लैंप स्थिति — अभी",
      cityPerf: "शहर-वार प्रदर्शन", liveAlerts: "लाइव अलर्ट", astroClock: "खगोलीय घड़ी", panelGrid: "CCMS पैनल स्वास्थ्य",
      live: "लाइव", syncedAt: "सिंक", soon: "यह मॉड्यूल अगले संस्करण में आएगा।",
      onState: "चालू", dimmed: "मंद", offState: "बंद", fault: "खराब", noComm: "संपर्क नहीं",
      dayLength: "दिन की अवधि", civilDusk: "सांध्य प्रकाश", civilDawn: "उषा काल", solarNoon: "मध्याह्न", nightHrs: "प्रज्वलन अवधि",
      ack: "सभी स्वीकारें", sessionExpired: "सत्र समाप्त। कृपया फिर से साइन इन करें।",
      mapSub: "हर लाइट, पैनल और खराबी — GPS के अनुसार मानचित्र पर", searchPh: "डिवाइस ID, पोल, सड़क या टिकट खोजें",
      tAc: "AC स्ट्रीट लाइट", tSolar: "सोलर स्ट्रीट लाइट", tCcms: "CCMS पैनल",
      viewAs: "दृश्य", vTech: "तकनीशियन", vAuth: "अधिकारी", vCitizen: "नागरिक",
      legend: "संकेत", lgShape: "डिवाइस प्रकार — आकार", lgColour: "स्थिति — रंग", faultList: "इस क्षेत्र की खराबियाँ", noFaultsHere: "इस क्षेत्र में कोई खुली खराबी नहीं",
      fitCity: "पूरा शहर देखें", locate: "मेरा स्थान", fullscreen: "पूर्ण स्क्रीन", satellite: "उपग्रह", inView: "दिख रहे",
      zoomHint: "अलग-अलग लाइटें देखने के लिए ज़ूम करें या शहर चुनें",
      cWorking: "सामान्य रूप से चालू", cDimmed: "चालू — ऊर्जा बचाने के लिए देर रात मंद",
      cOffDay: "दिन के समय बंद — {t} बजे अपने आप चालू होगी", cBroken: "काम नहीं कर रही — मरम्मत टीम नियुक्त",
      cBrokenNew: "काम नहीं कर रही — शिकायत दर्ज, जल्द टीम नियुक्त होगी", cFixBy: "{t} तक ठीक होने की संभावना",
      cNoComm: "इस लाइट से अभी संपर्क नहीं हो पा रहा — यह चालू हो सकती है", cSolar: "सौर ऊर्जा से चलती है · बैटरी {p}% भरी",
      cPanel: "{n} स्ट्रीट लाइटों को बिजली देने वाला पैनल · {w} चालू", cId: "लाइट ID (शिकायत में यह बताएँ)",
      cPanelId: "पैनल ID", cWhere: "स्थान", cSaved: "आज बचाई गई ऊर्जा", cReport: "समस्या बताएँ", cHelpline: "हेल्पलाइन",
      cShare: "लिंक कॉपी करें", reportedOk: "शिकायत दर्ज हुई", cOverdue: "मरम्मत में देरी — नगर अभियंता को भेजा गया", cFan: "≈ छत का पंखा {h} घंटे चलाने जितनी", customer: "ग्राहक", deployFor: "परियोजना —"
    }
  };

  DM.lang = localStorage.getItem("dm_lang") || "en";
  DM.t = (k) => (DM.dict[DM.lang] && DM.dict[DM.lang][k]) || DM.dict.en[k] || k;

  DM.applyI18n = function (root) {
    root = root || document;
    document.documentElement.lang = DM.lang;
    root.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = DM.t(el.dataset.i18n)));
    root.querySelectorAll("[data-i18n-ph]").forEach((el) => (el.placeholder = DM.t(el.dataset.i18nPh)));
    root.querySelectorAll("[data-i18n-label]").forEach((el) => el.setAttribute("aria-label", DM.t(el.dataset.i18nLabel)));
    root.querySelectorAll("[data-i18n-title]").forEach((el) => (el.title = DM.t(el.dataset.i18nTitle)));
    document.querySelectorAll("[data-lang-label]").forEach((el) => (el.textContent = DM.lang === "en" ? "हिं" : "EN"));
  };
  DM.toggleLang = function () {
    DM.lang = DM.lang === "en" ? "hi" : "en";
    localStorage.setItem("dm_lang", DM.lang);
    DM.applyI18n();
    document.dispatchEvent(new CustomEvent("dm:lang"));
  };

  /* ---------------- Theme ---------------- */
  DM.toggleTheme = function () {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("dm_theme", next);
    document.dispatchEvent(new CustomEvent("dm:theme"));
  };

  /* ---------------- Toasts ---------------- */
  DM.toast = function ({ title, body = "", type = "info", timeout = 4500, html = false }) {
    let stack = document.querySelector(".toast-stack");
    if (!stack) {
      stack = document.createElement("div");
      stack.className = "toast-stack";
      stack.setAttribute("role", "status");
      stack.setAttribute("aria-live", "polite");
    }
    // an open dialog blocks everything outside it, so toasts (and their Undo) go inside
    const host = Array.from(document.querySelectorAll("dialog[open]")).pop() || document.body;
    if (stack.parentNode !== host) host.appendChild(stack);
    const el = document.createElement("div");
    el.className = "toast " + type;
    const wrap = document.createElement("div");
    const t = document.createElement("div"); t.className = "toast-title"; t.textContent = title;
    const b = document.createElement("div"); b.className = "toast-body";
    if (html) b.innerHTML = body; else b.textContent = body;
    wrap.append(t, b);
    el.append(wrap);
    stack.appendChild(el);
    const close = () => { el.classList.add("leaving"); setTimeout(() => el.remove(), 300); };
    el.addEventListener("click", close);
    if (timeout) setTimeout(close, timeout);
    return close;
  };

  document.addEventListener("close", (e) => {
    const s = e.target.querySelector && e.target.querySelector(".toast-stack"); if (s) document.body.appendChild(s);
  }, true);
  /* Replace a dialog's content without losing the toasts shown in it */
  DM.fill = function (el, html) { const s = el.querySelector(".toast-stack"); el.innerHTML = html; if (s) el.appendChild(s); };

  /* ---------------- Formatting (Indian locale, IST) ---------------- */
  const nf = new Intl.NumberFormat("en-IN");
  DM.num = (n, d = 0) => new Intl.NumberFormat("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
  DM.int = (n) => nf.format(Math.round(n));
  DM.rupees = function (n) {               // ₹ with lakh / crore short form
    if (n >= 1e7) return "₹" + DM.num(n / 1e7, 2) + " Cr";
    if (n >= 1e5) return "₹" + DM.num(n / 1e5, 2) + " L";
    return "₹" + DM.int(n);
  };
  DM.TZ = "Asia/Kolkata";
  const tf = new Intl.DateTimeFormat("en-IN", { timeZone: DM.TZ, hour: "2-digit", minute: "2-digit", hour12: false });
  const tfs = new Intl.DateTimeFormat("en-IN", { timeZone: DM.TZ, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  DM.time = (d) => (d && !isNaN(d) ? tf.format(d) : "--:--");
  DM.timeSec = (d) => tfs.format(d);
  DM.dateLong = (d) => new Intl.DateTimeFormat(DM.lang === "hi" ? "hi-IN" : "en-IN",
    { timeZone: DM.TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);
  /* Hour (decimal) of a Date in IST — IST has no DST so a fixed +5:30 is exact */
  DM.istHour = (d) => ((d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600 + 5.5) % 24);

  /* ---------------- Session (demo; sessionStorage) ---------------- */
  const KEY = "dm_session";
  DM.session = {
    create(user, remember) {
      const s = { user: user.username, name: user.name, role: user.role, issued: Date.now(), last: Date.now(), remember: !!remember };
      sessionStorage.setItem(KEY, JSON.stringify(s));
      return s;
    },
    get() {
      try {
        const s = JSON.parse(sessionStorage.getItem(KEY));
        if (!s) return null;
        if (Date.now() - s.last > C.security.sessionIdleMinutes * 60000) { sessionStorage.removeItem(KEY); return null; }
        return s;
      } catch { return null; }
    },
    touch() {
      const s = DM.session.get();
      if (s) { s.last = Date.now(); sessionStorage.setItem(KEY, JSON.stringify(s)); }
    },
    clear() { sessionStorage.removeItem(KEY); }
  };

  /* ---------------- Misc helpers ---------------- */
  DM.$ = (s, r = document) => r.querySelector(s);
  DM.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  DM.icon = (id, cls = "icon") => `<svg class="${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  DM.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  DM.clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* Animate a number inside an element from its previous value */
  DM.countTo = function (el, to, fmt, ms = 700) {
    const from = parseFloat(el.dataset.val || to);
    el.dataset.val = to;
    if (from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = fmt(to); return; }
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
})();
