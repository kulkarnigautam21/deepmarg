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
    renderHeroStats();
    drawScene();

    $("#langBtn").addEventListener("click", () => { DM.toggleLang(); refreshOtpMsg(); updateResend(); });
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

  /* Animated night street: stars, moon, skyline, road and lamps lighting up in sequence */
  function drawScene() {
    const svg = $("#scene"), VPX = 560, VPY = 400;
    let rnd = 7; const r = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
    let h = `<defs>
      <radialGradient id="glow"><stop offset="0" stop-color="#fff3c4"/><stop offset=".35" stop-color="#ffb020" stop-opacity=".8"/><stop offset="1" stop-color="#ffb020" stop-opacity="0"/></radialGradient>
      <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd27a" stop-opacity=".55"/><stop offset="1" stop-color="#ffb020" stop-opacity="0"/></linearGradient>
      <radialGradient id="pool"><stop offset="0" stop-color="#ffb020" stop-opacity=".45"/><stop offset="1" stop-color="#ffb020" stop-opacity="0"/></radialGradient>
      <radialGradient id="moonGlow"><stop offset="0" stop-color="#fff8e1" stop-opacity=".35"/><stop offset="1" stop-color="#fff8e1" stop-opacity="0"/></radialGradient>
      <linearGradient id="road" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151a33"/><stop offset="1" stop-color="#232842"/></linearGradient>
    </defs>`;
    for (let i = 0; i < 90; i++) {
      h += `<circle class="star" cx="${(r() * 800).toFixed(1)}" cy="${(r() * 330).toFixed(1)}" r="${(r() * 1.3 + .3).toFixed(2)}" fill="#fff" opacity="${(r() * .6 + .3).toFixed(2)}" style="animation-delay:${(r() * 4).toFixed(2)}s"/>`;
    }
    h += `<circle cx="660" cy="95" r="70" fill="url(#moonGlow)"/><circle cx="660" cy="95" r="26" fill="#fdf3d8"/><circle cx="672" cy="88" r="24" fill="#0b1433" opacity=".92"/>`;
    // skyline
    let x = 0; h += `<g fill="#0a1029">`;
    while (x < 800) {
      const w = 26 + r() * 46, bh = 30 + r() * 110;
      h += `<rect x="${x.toFixed(1)}" y="${(VPY - bh).toFixed(1)}" width="${w.toFixed(1)}" height="${bh.toFixed(1)}"/>`;
      for (let k = 0; k < 4; k++) if (r() > .55) h += `<rect x="${(x + 4 + r() * (w - 10)).toFixed(1)}" y="${(VPY - bh + 6 + r() * (bh - 14)).toFixed(1)}" width="3" height="4" fill="#ffcf6b" opacity=".7"/>`;
      x += w + 2;
    }
    h += `</g>`;
    // ground + road
    h += `<rect x="0" y="${VPY}" width="800" height="${600 - VPY}" fill="#070b1a"/>`;
    h += `<polygon points="${VPX - 8},${VPY} ${VPX + 8},${VPY} 960,600 160,600" fill="url(#road)"/>`;
    for (let z = 1.2; z < 14; z *= 1.55) { // lane dashes
      const s1 = 1 / z, s2 = 1 / (z * 1.18);
      h += `<polygon points="${VPX - 3 * s2 * 2},${VPY + 200 * s2} ${VPX + 3 * s2 * 2},${VPY + 200 * s2} ${VPX + 3 * s1 * 2},${VPY + 200 * s1} ${VPX - 3 * s1 * 2},${VPY + 200 * s1}" fill="#f5d48a" opacity=".55"/>`;
    }
    // lamps (both sides), far to near
    const depths = [12, 7.5, 4.6, 2.9, 1.85, 1.2];
    let delay = 0.3;
    depths.forEach((z) => {
      const s = 1 / z, by = VPY + 200 * s, ht = 330 * s;
      [[VPX + 420 * s, -1], [VPX - 420 * s, 1]].forEach(([px, dir]) => {
        const tx = px + dir * ht * 0.28, ty = by - ht, sw = Math.max(1, 6 * s);
        h += `<g>
          <ellipse class="lamp-light" cx="${tx}" cy="${by + 4 * s}" rx="${ht * .5}" ry="${ht * .09}" fill="url(#pool)" style="animation-delay:${delay}s"/>
          <polygon class="lamp-light" points="${tx - ht * .04},${ty + 4 * s} ${tx + ht * .04},${ty + 4 * s} ${tx + ht * .38},${by} ${tx - ht * .38},${by}" fill="url(#cone)" style="animation-delay:${delay}s"/>
          <path d="M${px} ${by} V${ty + ht * .06} Q${px} ${ty} ${px + dir * ht * .06} ${ty} H${tx}" stroke="#2a3150" stroke-width="${sw}" fill="none" stroke-linecap="round"/>
          <rect x="${tx - ht * .06}" y="${ty - 2 * s}" width="${ht * .12}" height="${Math.max(2, 8 * s)}" rx="${3 * s}" fill="#39405f"/>
          <circle class="lamp-light" cx="${tx}" cy="${ty + 6 * s}" r="${ht * .13}" fill="url(#glow)" style="animation-delay:${delay}s"/>
        </g>`;
      });
      delay += 0.28;
    });
    svg.innerHTML = h;
  }
})();
