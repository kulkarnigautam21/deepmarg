/* ==========================================================================
   Deepmarg — astronomical engine (offline, no API)
   Sun times from the standard solar-position equations (accuracy ~±1 min,
   good enough for astro-timer street-light switching), moon phase from the
   mean synodic month.
   ========================================================================== */
(function () {
  "use strict";
  const rad = Math.PI / 180, DAY = 86400000, J1970 = 2440588, J2000 = 2451545;
  const toJulian = (d) => d.valueOf() / DAY - 0.5 + J1970;
  const fromJulian = (j) => new Date((j + 0.5 - J1970) * DAY);
  const toDays = (d) => toJulian(d) - J2000;
  const e = rad * 23.4397;                       // obliquity of the Earth
  const J0 = 0.0009;

  const meanAnomaly = (d) => rad * (357.5291 + 0.98560028 * d);
  const eclipticLng = (M) => {
    const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    return M + C + rad * 102.9372 + Math.PI;
  };
  const declination = (l) => Math.asin(Math.sin(e) * Math.sin(l));
  const rightAscension = (l) => Math.atan2(Math.sin(l) * Math.cos(e), Math.cos(l));
  const julianCycle = (d, lw) => Math.round(d - J0 - lw / (2 * Math.PI));
  const approxTransit = (Ht, lw, n) => J0 + (Ht + lw) / (2 * Math.PI) + n;
  const solarTransitJ = (ds, M, L) => J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const hourAngle = (h, phi, dec) => Math.acos((Math.sin(h) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec)));

  /** Sun event times for the calendar day containing `date` (computed around local noon). */
  function sunTimes(date, lat, lng) {
    const lw = rad * -lng, phi = rad * lat, d = toDays(date);
    const n = julianCycle(d, lw), ds = approxTransit(0, lw, n);
    const M = meanAnomaly(ds), L = eclipticLng(M), dec = declination(L);
    const Jnoon = solarTransitJ(ds, M, L);
    const out = { solarNoon: fromJulian(Jnoon) };
    [[-0.833, "sunrise", "sunset"], [-6, "civilDawn", "civilDusk"], [-12, "nauticalDawn", "nauticalDusk"]]
      .forEach(([deg, rise, set]) => {
        const w = hourAngle(deg * rad, phi, dec);
        const Jset = solarTransitJ(approxTransit(w, lw, n), M, L);
        out[set] = fromJulian(Jset);
        out[rise] = fromJulian(Jnoon - (Jset - Jnoon));
      });
    return out;
  }

  /** Sun altitude (degrees) at a moment — used for the sky-path arc. */
  function sunAltitude(date, lat, lng) {
    const lw = rad * -lng, phi = rad * lat, d = toDays(date);
    const M = meanAnomaly(d), L = eclipticLng(M), dec = declination(L), ra = rightAscension(L);
    const H = rad * (280.16 + 360.9856235 * d) - lw - ra;
    return Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) / rad;
  }

  /** Moon phase: 0 = new, .25 = first quarter, .5 = full, .75 = last quarter */
  function moonPhase(date) {
    const synodic = 29.530588853, ref = 2451550.1;   // reference new moon (6 Jan 2000)
    let p = ((toJulian(date) - ref) / synodic) % 1; if (p < 0) p += 1;
    const illum = (1 - Math.cos(2 * Math.PI * p)) / 2;
    const names = [
      ["New Moon", "अमावस्या"], ["Waxing Crescent", "शुक्ल पक्ष"], ["First Quarter", "शुक्ल अष्टमी"], ["Waxing Gibbous", "शुक्ल पक्ष"],
      ["Full Moon", "पूर्णिमा"], ["Waning Gibbous", "कृष्ण पक्ष"], ["Last Quarter", "कृष्ण अष्टमी"], ["Waning Crescent", "कृष्ण पक्ष"]
    ];
    const idx = Math.floor((p * 8) + 0.5) % 8;
    return { phase: p, illumination: illum, age: p * synodic, name: names[idx][0], nameHi: names[idx][1] };
  }

  /** SVG markup for the moon with the correct lit fraction (northern-hemisphere view). */
  function moonSVG(phase, size = 22) {
    const r = 10, cx = 12, cy = 12;
    const rx = Math.abs(Math.cos(2 * Math.PI * phase)) * r;
    const waxing = phase < 0.5;
    const outer = waxing ? 1 : 0;
    const term = waxing ? (phase < 0.25 ? 0 : 1) : (phase < 0.75 ? 0 : 1);
    const lit = `M${cx} ${cy - r} A${r} ${r} 0 0 ${outer} ${cx} ${cy + r} A${rx.toFixed(2)} ${r} 0 0 ${term} ${cx} ${cy - r}Z`;
    return `<svg class="moon-svg" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="var(--moon-dark, #2b3557)" stroke="var(--moon-ring, rgba(255,255,255,.25))" stroke-width=".8"/>
      <path d="${lit}" fill="var(--moon-lit, #fdf3d8)"/></svg>`;
  }

  /** Street-light schedule derived from the sun (astro timer). */
  /* 12:00 IST of the IST calendar day containing `date` (IST = UTC+5:30, no DST) */
  const IST = 5.5 * 3600000;
  const istNoon = (date) => new Date(Math.floor((date.getTime() + IST) / DAY) * DAY + 6.5 * 3600000);

  function lightSchedule(date, lat, lng, cfg) {
    const noon = istNoon(date);
    const t = sunTimes(noon, lat, lng);
    const on = new Date(t.sunset.getTime() + cfg.onOffsetMin * 60000);
    const offNext = new Date(sunTimes(new Date(noon.getTime() + DAY), lat, lng).sunrise.getTime() + cfg.offOffsetMin * 60000);
    const offToday = new Date(t.sunrise.getTime() + cfg.offOffsetMin * 60000);
    const now = date.getTime();
    const isNight = now < offToday.getTime() || now >= on.getTime();
    return { ...t, lightsOn: on, lightsOff: now < offToday.getTime() ? offToday : offNext, lightsOffToday: offToday, isNight,
             burnHours: (offNext - on) / 3600000, dayLength: (t.sunset - t.sunrise) / 3600000 };
  }

  window.DMAstro = { sunTimes, sunAltitude, moonPhase, moonSVG, lightSchedule };
})();
