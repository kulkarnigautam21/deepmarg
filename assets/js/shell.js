/* ==========================================================================
   Deepmarg — shared app shell used by every signed-in page:
   auth guard, top bar (company, city, astro strip, language, theme, account),
   sidebar navigation, idle-session handling.
   ========================================================================== */
(function () {
  "use strict";
  const C = window.DM_CONFIG, A = window.DMAstro, $ = DM.$, $$ = DM.$$;
  const cityById = Object.fromEntries(C.cities.map((c) => [c.id, c]));
  const cityName = (c) => (DM.lang === "hi" ? c.hi : c.name);

  const S = {
    cityById, cityName, session: null,

    /* Redirects to sign-in when there is no valid session */
    guard() {
      const s = DM.session.get();
      if (!s) { location.replace("index.html?expired=1"); return null; }
      return (S.session = s);
    },

    getCity() { const v = localStorage.getItem("dm_city"); return v && (v === "all" || cityById[v]) ? v : "all"; },
    setCity(id) { localStorage.setItem("dm_city", id); const sel = $("#citySel"); if (sel) sel.value = id; },
    astroCity(sel) { return cityById[sel] || cityById[C.astro.defaultCityId]; },

    renderStatic() {
      const s = S.session;
      $("#companyName").textContent = C.company.name;
      $("#companySub").textContent = (DM.lang === "hi" && C.company.subtitleHi) || C.company.subtitle;
      $("#companyBadge").textContent = C.company.short;
      $("#company").title = C.company.name + ", " + C.company.subtitle;
      $("#userBtn").textContent = s.name.split(" ").map((p) => p[0]).join("").slice(0, 2);
      $("#uName").textContent = s.name;
      $("#uRole").textContent = s.role;
      $("#sbFoot").textContent = C.platform.version;
      S.renderCitySelect(S.getCity());
    },

    renderCitySelect(cur) {
      const sel = $("#citySel");
      sel.innerHTML = `<option value="all">${DM.t("allCities")} (${C.cities.length})</option>` +
        C.cities.map((c) => `<option value="${c.id}">${DM.esc(cityName(c))}</option>`).join("");
      sel.value = cur;
    },

    /* Astronomical timings with symbols (header). Returns the light schedule. */
    renderAstroStrip(now, sel) {
      const c = S.astroCity(sel), s = A.lightSchedule(now, c.lat, c.lng, C.astro), m = A.moonPhase(now);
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
      return s;
    },

    closeMenus() {
      const menu = $("#userMenu"); if (menu) { menu.hidden = true; $("#userBtn").setAttribute("aria-expanded", "false"); }
      S.setNav(false);
    },
    setNav(open) {
      const sb = $("#sidebar"); if (!sb) return;
      sb.classList.toggle("open", open); $("#scrim").hidden = !open; $("#navBtn").setAttribute("aria-expanded", open);
    },

    /* Wire up the shared controls. Pages pass callbacks for what they own. */
    bind({ onCity, onLang } = {}) {
      $("#citySel").addEventListener("change", (e) => { S.setCity(e.target.value); onCity && onCity(e.target.value); });
      $("#langBtn").addEventListener("click", () => { DM.toggleLang(); S.renderStatic(); onLang && onLang(); });
      $("#themeBtn").addEventListener("click", DM.toggleTheme);

      const menu = $("#userMenu"), ub = $("#userBtn");
      ub.addEventListener("click", (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; ub.setAttribute("aria-expanded", !menu.hidden); });
      document.addEventListener("click", (e) => { if (!menu.contains(e.target)) { menu.hidden = true; ub.setAttribute("aria-expanded", "false"); } });
      $("#logoutBtn").addEventListener("click", () => { DM.session.clear(); location.replace("index.html"); });

      $("#navBtn").addEventListener("click", () => S.setNav(!$("#sidebar").classList.contains("open")));
      $("#scrim").addEventListener("click", () => S.setNav(false));
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") S.closeMenus(); });

      $$("[data-soon]").forEach((el) => el.addEventListener("click", (e) => {
        e.preventDefault(); menu.hidden = true;
        DM.toast({ title: el.textContent.trim(), body: DM.t("soon"), type: "info", timeout: 2500 });
      }));

      // keep sticky offsets right whatever the top bar height
      new ResizeObserver(() => document.documentElement.style.setProperty("--topbar-h", $(".topbar").offsetHeight + "px")).observe($(".topbar"));

      // idle session handling
      let lastTouch = 0;
      ["pointermove", "keydown", "click", "scroll", "touchstart"].forEach((ev) => addEventListener(ev, () => {
        if (Date.now() - lastTouch > 15000) { lastTouch = Date.now(); DM.session.touch(); }
      }, { passive: true }));
      setInterval(() => { if (!DM.session.get()) location.replace("index.html?expired=1"); }, 30000);
    }
  };
  window.DMShell = S;
})();
