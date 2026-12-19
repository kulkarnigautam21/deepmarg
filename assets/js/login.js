/* ==========================================================================
   Deepmarg — login + two-factor authentication (demo / local)
   NOTE: credentials & OTP are validated in the browser ONLY for local testing.
   In production these steps must call the auth API (password hash check,
   server-generated OTP / TOTP, rate limiting, audit log).
   ========================================================================== */
(function () {
  "use strict";
  const C = window.DM_CONFIG, S = C.security, $ = DM.$, $$ = DM.$$;

  // Already signed in? go straight to the dashboard.
  if (DM.session.get()) { location.replace("dashboard.html"); return; }

  document.addEventListener("DOMContentLoaded", init);

  let otp = null, otpExpiresAt = 0, otpAttempts = 0, resendAt = 0, method = "sms", tick = null;

  function init() {
    DM.applyI18n();
    $("#yr").textContent = new Date().getFullYear();
    $("#ver").textContent = C.platform.version;
    $("#demoU").textContent = C.demoUser.username;
    $("#demoP").textContent = C.demoUser.password;
    // decoration must never stop sign-in from working
    [renderHeroStats, renderCustomer, drawScene].forEach((fn) => { try { fn(); } catch (e) { console.warn(e); } });

    $("#langBtn").addEventListener("click", () => { DM.toggleLang(); refreshOtpMsg(); updateResend(); renderCustomer(); });
    $("#themeBtn").addEventListener("click", DM.toggleTheme);

    if (new URLSearchParams(location.search).get("expired")) {
      DM.toast({ title: "Deepmarg", body: DM.t("sessionExpired"), type: "warn" });
    }

    // password show / hide
    $("#pwToggle").addEventListener("click", (e) => {
      const pw = $("#password"), show = pw.type === "password";
      pw.type = show ? "text" : "password";
      e.currentTarget.setAttribute("aria-pressed", show);
      e.currentTarget.setAttribute("aria-label", show ? "Hide password" : "Show password");
      e.currentTarget.querySelector("use").setAttribute("href", show ? "#i-eyeOff" : "#i-eye");
    });
    // caps-lock warning
    ["keydown", "keyup"].forEach((ev) => $("#password").addEventListener(ev, (e) => {
      if (e.getModifierState) $("#capsHint").hidden = !e.getModifierState("CapsLock");
    }));
    $("#forgotBtn").addEventListener("click", () =>
      DM.toast({ title: DM.t("forgot"), body: "Reset link flow will be connected to the auth service (email / SMS).", type: "info" }));

    $("#stepCreds").addEventListener("submit", onCreds);
    $("#stepOtp").addEventListener("submit", onOtp);
    $("#backBtn").addEventListener("click", () => showStep(1));
    $("#resendBtn").addEventListener("click", () => { sendOtp(true); });
    $$(".segmented [data-method]").forEach((b) => b.addEventListener("click", () => {
      method = b.dataset.method;
      $$(".segmented [data-method]").forEach((x) => x.setAttribute("aria-selected", x === b));
      refreshOtpMsg();
      $("#resendBtn").hidden = method === "app";
      if (method === "app") DM.toast({ title: "Demo authenticator", body: `Code: <span class="otp-code">${otp}</span>`, html: true, type: "sms", timeout: 9000 });
      focusBox(0);
    }));

    buildOtpBoxes();
    $("#username").focus();
    checkLockout();
  }

  /* ---------------- Step 1: credentials ---------------- */
  function onCreds(e) {
    e.preventDefault();
    if (checkLockout()) return;
    const u = $("#username"), p = $("#password"), err = $("#credErr");
    err.textContent = "";
    [u, p].forEach((i) => i.removeAttribute("aria-invalid"));
    if (!u.value.trim()) { return fail(u, "Please enter your username."); }
    if (!p.value) { return fail(p, "Please enter your password."); }

    const btn = $("#credBtn"); btn.classList.add("loading");
    setTimeout(() => {               // simulate network latency
      btn.classList.remove("loading");
      const ok = u.value.trim().toLowerCase() === C.demoUser.username && p.value === C.demoUser.password;
      if (!ok) {
        const n = +(sessionStorage.getItem("dm_fail") || 0) + 1;
        sessionStorage.setItem("dm_fail", n);
        if (n >= S.maxLoginAttempts) {
          sessionStorage.setItem("dm_lock", Date.now() + S.lockoutSeconds * 1000);
          sessionStorage.removeItem("dm_fail");
          checkLockout();
          return;
        }
        p.value = "";
        return fail(p, `Incorrect username or password. ${S.maxLoginAttempts - n} attempt(s) left.`);
      }
      sessionStorage.removeItem("dm_fail");
      showStep(2);
      sendOtp(false);
    }, 850);

    function fail(input, msg) {
      input.setAttribute("aria-invalid", "true");
      err.innerHTML = DM.icon("alert", "icon icon-sm") + DM.esc(msg);
      $("#authCard").classList.remove("shake"); void $("#authCard").offsetWidth; $("#authCard").classList.add("shake");
      input.focus();
    }
  }

  function checkLockout() {
    const until = +(sessionStorage.getItem("dm_lock") || 0);
    const btn = $("#credBtn"), err = $("#credErr");
    if (until > Date.now()) {
      btn.disabled = true;
      const upd = () => {
        const s = Math.ceil((until - Date.now()) / 1000);
        if (s <= 0) { btn.disabled = false; err.textContent = ""; sessionStorage.removeItem("dm_lock"); return; }
        err.innerHTML = DM.icon("lock", "icon icon-sm") + `Too many attempts. Try again in ${s}s.`;
        setTimeout(upd, 1000);
      };
      upd();
      return true;
    }
    return false;
  }

  /* ---------------- Step 2: OTP ---------------- */
  function genOtp() {
    const a = new Uint32Array(1); crypto.getRandomValues(a);
    return String(a[0] % 10 ** S.otpLength).padStart(S.otpLength, "0");
  }

  function sendOtp(isResend) {
    otp = genOtp();
    otpAttempts = 0;
    otpExpiresAt = Date.now() + S.otpValiditySeconds * 1000;
    resendAt = Date.now() + S.otpResendSeconds * 1000;
    clearBoxes();
    refreshOtpMsg();
    clearInterval(tick); tick = setInterval(onTick, 500); onTick();
    // Simulated SMS delivery
    setTimeout(() => DM.toast({
      title: "SMS · DEEPMG", type: "sms", timeout: 12000, html: true,
      body: `<span class="otp-code">${otp}</span><br>is your Deepmarg verification code. Valid for ${S.otpValiditySeconds / 60} min. Do not share it with anyone.`
    }), isResend ? 300 : 900);
    focusBox(0);
  }

  function refreshOtpMsg() {
    const m = $("#otpMsg"); if (!m) return;
    m.innerHTML = method === "sms"
      ? DM.esc(DM.t("otpSub")) + " <b>" + DM.esc(C.demoUser.phoneMasked) + "</b>"
      : DM.esc(DM.t("otpSubApp"));
  }

  function onTick() {
    const left = Math.max(0, otpExpiresAt - Date.now());
    const mm = String(Math.floor(left / 60000)).padStart(2, "0"), ss = String(Math.floor(left / 1000) % 60).padStart(2, "0");
    $("#otpExpiry").textContent = `${mm}:${ss}`;
    if (!left && otp) { otp = null; $("#otpErr").innerHTML = DM.icon("timer", "icon icon-sm") + "Code expired. Please request a new one."; }
    updateResend();
  }
  function updateResend() {
    const b = $("#resendBtn"), s = Math.ceil((resendAt - Date.now()) / 1000);
    if (s > 0) { b.disabled = true; b.textContent = `${DM.t("resendIn")} 0:${String(s).padStart(2, "0")}`; }
    else { b.disabled = false; b.textContent = DM.t("resend"); }
  }

  function buildOtpBoxes() {
    const fs = $("#otpBoxes");
    for (let i = 0; i < S.otpLength; i++) {
      const inp = document.createElement("input");
      // no maxLength: SMS autofill / paste inserts the whole code into one box and we spread it
      Object.assign(inp, { type: "text", inputMode: "numeric", autocomplete: i === 0 ? "one-time-code" : "off" });
      inp.setAttribute("aria-label", `Digit ${i + 1} of ${S.otpLength}`);
      inp.setAttribute("pattern", "[0-9]*");
      inp.dataset.i = i;
      inp.addEventListener("input", onBoxInput);
      inp.addEventListener("keydown", onBoxKey);
      inp.addEventListener("paste", onBoxPaste);
      inp.addEventListener("focus", () => inp.select());
      fs.appendChild(inp);
    }
  }
  const boxes = () => $$("#otpBoxes input");
  const focusBox = (i) => setTimeout(() => boxes()[i] && boxes()[i].focus(), 50);
  function clearBoxes() { boxes().forEach((b) => { b.value = ""; b.classList.remove("filled"); }); $("#otpBoxes").classList.remove("error"); $("#otpErr").textContent = ""; }

  function onBoxInput(e) {
    const b = e.target, i = +b.dataset.i;
    const digits = b.value.replace(/\D/g, "");
    if (digits.length > 1) { fillFrom(i, digits); return; }   // SMS autofill drops the whole code here
    b.value = digits;
    b.classList.toggle("filled", !!digits);
    $("#otpBoxes").classList.remove("error");
    if (digits && i < S.otpLength - 1) boxes()[i + 1].focus();
    maybeAutoSubmit();
  }
  function onBoxKey(e) {
    const i = +e.target.dataset.i, bx = boxes();
    if (e.key === "Backspace" && !e.target.value && i > 0) { bx[i - 1].focus(); bx[i - 1].value = ""; bx[i - 1].classList.remove("filled"); e.preventDefault(); }
    else if (e.key === "ArrowLeft" && i > 0) { bx[i - 1].focus(); e.preventDefault(); }
    else if (e.key === "ArrowRight" && i < bx.length - 1) { bx[i + 1].focus(); e.preventDefault(); }
  }
  function onBoxPaste(e) {
    e.preventDefault();
    fillFrom(+e.target.dataset.i, (e.clipboardData.getData("text") || "").replace(/\D/g, ""));
  }
  function fillFrom(start, digits) {
    const bx = boxes();
    for (let k = 0; k < digits.length && start + k < bx.length; k++) {
      bx[start + k].value = digits[k]; bx[start + k].classList.add("filled");
    }
    bx[Math.min(start + digits.length, bx.length - 1)].focus();
    maybeAutoSubmit();
  }
  function maybeAutoSubmit() {
    if (boxes().every((b) => b.value)) setTimeout(() => $("#stepOtp").requestSubmit(), 120);
  }

  function onOtp(e) {
    e.preventDefault();
    const code = boxes().map((b) => b.value).join(""), err = $("#otpErr");
    if (code.length < S.otpLength) { err.innerHTML = DM.icon("alert", "icon icon-sm") + "Enter all 6 digits."; return; }
    if (!otp) { err.innerHTML = DM.icon("timer", "icon icon-sm") + "Code expired. Please request a new one."; return; }
    const btn = $("#otpBtn"); btn.classList.add("loading");
    setTimeout(() => {
      btn.classList.remove("loading");
      if (code !== otp) {
        otpAttempts++;
        const left = S.maxOtpAttempts - otpAttempts;
        $("#otpBoxes").classList.add("error");
        $("#otpBoxes").classList.remove("shake"); void $("#otpBoxes").offsetWidth; $("#otpBoxes").classList.add("shake");
        if (left <= 0) {
          DM.toast({ title: "Verification failed", body: "Too many incorrect codes. Please sign in again.", type: "bad" });
          otp = null; showStep(1); $("#password").value = ""; return;
        }
        err.innerHTML = DM.icon("alert", "icon icon-sm") + `Incorrect code. ${left} attempt(s) left.`;
        clearBoxesKeepError(); return;
      }
      clearInterval(tick);
      DM.session.create(C.demoUser, $("#remember").checked);
      showStep(3);
      setTimeout(() => location.replace("dashboard.html"), 1400);
    }, 700);
  }
  function clearBoxesKeepError() { boxes().forEach((b) => { b.value = ""; b.classList.remove("filled"); }); focusBox(0); }

  function showStep(n) {
    $("#stepCreds").hidden = n !== 1;
    $("#stepOtp").hidden = n !== 2;
    $("#stepDone").hidden = n !== 3;
    $("#st1").className = n === 1 ? "active" : "done";
    $("#st2").className = n === 2 ? "active" : n === 3 ? "done" : "";
    $(".stepper .bar").classList.toggle("done", n > 1);
    $("#st1 .num").innerHTML = n > 1 ? DM.icon("check", "icon icon-sm") : "1";
    $("#st2 .num").innerHTML = n === 3 ? DM.icon("check", "icon icon-sm") : "2";
    if (n === 1) { clearInterval(tick); $("#password").focus(); }
  }

  /* ---------------- Hero ---------------- */
  function renderHeroStats() {
    const lamps = C.cities.reduce((a, c) => a + c.lamps, 0), panels = C.cities.reduce((a, c) => a + c.panels, 0);
    const stats = [
      [C.cities.length, "Cities live"],
      [(lamps / 1e5).toFixed(2) + " L", "Smart lamps"],
      [DM.int(panels), "CCMS panels"]
    ];
    $("#heroStats").innerHTML = stats.map(([v, l]) => `<div class="hero-stat"><b>${v}</b><span>${l}</span></div>`).join("");
  }

  /* Customer this deployment is prepared for */
  function renderCustomer() {
    const cu = C.customer; if (!cu) { $("#tenant").hidden = true; $(".deploy").hidden = true; return; }
    const label = cu.name + ", " + (DM.lang === "hi" && cu.countryHi ? cu.countryHi : cu.country);
    $$(".cust-name").forEach((el) => (el.textContent = label));
    $$(".cust-short").forEach((el) => (el.textContent = cu.name.slice(0, 4)));
    document.title = "Deepmarg · Sign in · " + cu.name;
  }

  /* Night street, in three independently anchored layers:
     #sky    — stars over the whole hero (no landmarks, so cropping never matters)
     .moon   — pinned inside the top-right corner (CSS), never cut by the panel edge
     #street — skyline, road and lamps in a band along the bottom; the vanishing point sits
               right of centre so the copy on the left stays on clear sky */
  function drawScene() {
    let rnd = 7; const r = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
    const f = (n) => n.toFixed(1);

    let sky = "";
    for (let i = 0; i < 140; i++) {
      sky += `<circle class="star" cx="${f(r() * 1200)}" cy="${f(r() * 620)}" r="${(r() * 1.3 + .35).toFixed(2)}" fill="#fff" opacity="${(r() * .55 + .25).toFixed(2)}" style="animation-delay:${(r() * 4).toFixed(2)}s"/>`;
    }
    $("#sky").innerHTML = sky;

    const W = 1600, H = 360, HY = 150, VPX = 1010;
    let h = `<defs>
      <radialGradient id="glow"><stop offset="0" stop-color="#fff3c4"/><stop offset=".35" stop-color="#ffb020" stop-opacity=".8"/><stop offset="1" stop-color="#ffb020" stop-opacity="0"/></radialGradient>
      <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd27a" stop-opacity=".5"/><stop offset="1" stop-color="#ffb020" stop-opacity="0"/></linearGradient>
      <radialGradient id="pool"><stop offset="0" stop-color="#ffb020" stop-opacity=".42"/><stop offset="1" stop-color="#ffb020" stop-opacity="0"/></radialGradient>
      <linearGradient id="road" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141a35"/><stop offset="1" stop-color="#252b47"/></linearGradient>
      <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb020" stop-opacity="0"/><stop offset="1" stop-color="#ffb020" stop-opacity=".10"/></linearGradient>
    </defs>`;
    // city skyline sitting on the horizon, with a faint warm glow behind it
    h += `<rect x="0" y="${HY - 90}" width="${W}" height="90" fill="url(#haze)"/>`;
    let x = -10; h += `<g fill="#0a1029">`;
    while (x < W) {
      const w = 28 + r() * 54, bh = 22 + r() * 78;
      h += `<rect x="${f(x)}" y="${f(HY - bh)}" width="${f(w)}" height="${f(bh + 1)}"/>`;
      for (let k = 0; k < 4; k++) if (r() > .55) h += `<rect x="${f(x + 4 + r() * (w - 10))}" y="${f(HY - bh + 6 + r() * (bh - 12))}" width="3" height="4" fill="#ffcf6b" opacity=".65"/>`;
      x += w + 2;
    }
    h += `</g><rect x="0" y="${HY}" width="${W}" height="${H - HY}" fill="#070b1a"/>`;
    // road in perspective + lane dashes
    const yAt = (s) => HY + (H - HY) * s;
    h += `<polygon points="${VPX - 5},${HY} ${VPX + 5},${HY} ${VPX + 520},${H} ${VPX - 520},${H}" fill="url(#road)"/>`;
    for (let z = 1.15; z < 16; z *= 1.5) {
      const s1 = 1 / z, s2 = 1 / (z * 1.2);
      h += `<polygon points="${f(VPX - 5 * s2)},${f(yAt(s2))} ${f(VPX + 5 * s2)},${f(yAt(s2))} ${f(VPX + 5 * s1)},${f(yAt(s1))} ${f(VPX - 5 * s1)},${f(yAt(s1))}" fill="#f5d48a" opacity=".5"/>`;
    }
    // lamps on both kerbs, far to near; they light up in sequence
    let delay = 0.3;
    [14, 9, 6, 4, 2.7, 1.85, 1.3].forEach((z) => {
      const s = 1 / z, by = yAt(s), ht = 250 * s;
      [[VPX + 600 * s, -1], [VPX - 600 * s, 1]].forEach(([px, dir]) => {
        const tx = px + dir * ht * 0.3, ty = by - ht, sw = Math.max(1, 6 * s);
        h += `<g>
          <ellipse class="lamp-light" cx="${f(tx)}" cy="${f(by + 3 * s)}" rx="${f(ht * .55)}" ry="${f(ht * .09)}" fill="url(#pool)" style="animation-delay:${delay}s"/>
          <polygon class="lamp-light" points="${f(tx - ht * .04)},${f(ty + 4 * s)} ${f(tx + ht * .04)},${f(ty + 4 * s)} ${f(tx + ht * .4)},${f(by)} ${f(tx - ht * .4)},${f(by)}" fill="url(#cone)" style="animation-delay:${delay}s"/>
          <path d="M${f(px)} ${f(by)} V${f(ty + ht * .06)} Q${f(px)} ${f(ty)} ${f(px + dir * ht * .06)} ${f(ty)} H${f(tx)}" stroke="#2a3150" stroke-width="${f(sw)}" fill="none" stroke-linecap="round"/>
          <rect x="${f(tx - ht * .06)}" y="${f(ty - 2 * s)}" width="${f(ht * .12)}" height="${f(Math.max(2, 8 * s))}" rx="${f(3 * s)}" fill="#39405f"/>
          <circle class="lamp-light" cx="${f(tx)}" cy="${f(ty + 6 * s)}" r="${f(ht * .14)}" fill="url(#glow)" style="animation-delay:${delay}s"/>
        </g>`;
      });
      delay += 0.24;
    });
    $("#street").innerHTML = h;
  }
})();
