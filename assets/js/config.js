/* ==========================================================================
   Deepmarg — platform configuration
   Edit this file to rebrand / change demo data. No build step needed.
   ========================================================================== */
window.DM_CONFIG = {
  platform: {
    name: "Deepmarg",
    nameHi: "दीपमार्ग",
    tagline: "Smart Street Lighting Command Centre",
    taglineHi: "स्मार्ट स्ट्रीट लाइटिंग कमांड सेंटर",
    version: "v0.1 · Local prototype"
  },

  /* Customer shown in the top-right corner of the dashboard and map */
  company: {
    name: "EESL",
    short: "EESL",        // text in the badge (up to 4 letters)
    subtitle: "India",
    subtitleHi: "भारत"
  },

  /* DEMO ONLY — replace with a real auth API before any deployment */
  demoUser: {
    username: "admin",
    password: "Admin@123",
    name: "Aarav Sharma",
    role: "City Operations Head",
    phoneMasked: "+91 98XXX XX210",
    emailMasked: "a••••@company.in"
  },

  security: {
    maxLoginAttempts: 5,
    lockoutSeconds: 60,
    otpLength: 6,
    otpValiditySeconds: 300,
    otpResendSeconds: 30,
    maxOtpAttempts: 3,
    sessionIdleMinutes: 15
  },

  /* Business constants used by KRA calculations */
  business: {
    tariffPerKWh: 7.5,          // ₹ per kWh (typical municipal street-light tariff)
    gridCO2KgPerKWh: 0.71,      // CEA grid emission factor (approx.)
    legacyWattsPerLamp: 150,    // HPSV / conventional baseline
    ledWattsPerLamp: 70,        // LED retrofit
    midnightDimPercent: 30,     // dimming 23:00–05:00
    slaPenaltyPerHour: { critical: 500, major: 200, minor: 50 },   // ₹ per late hour — sample rates, set to your contract
    targets: {
      uptime: 98,               // % lamp availability (SLA)
      burnCompliance: 99,       // % lamps following astro schedule
      mttrHours: 24,            // mean time to repair
      network: 97,              // % CCMS panels communicating
      dayBurn: 0
    }
  },

  /* Live Map.
     provider: "auto" = Google Maps when googleApiKey is set, otherwise free OpenStreetMap.
     Google key: Google Cloud console → Maps JavaScript API → create a browser key and
     restrict it (HTTP referrers) to your site's domain. It is visible in the page by design. */
  maps: {
    provider: "auto",           // "auto" | "google" | "osm"
    googleApiKey: "",
    cityZoom: 14
  },

  /* Shown to citizens in the map's public view */
  support: { helpline: "1800-000-0000 (demo)" },

  /* Astronomical timer: lights ON at sunset + offset, OFF at sunrise + offset */
  astro: {
    onOffsetMin: 10,
    offOffsetMin: -10,
    defaultCityId: "pune"       // used for astro timings when "All cities" is selected
  },

  cities: [
    { id: "pune",        code: "PUN", name: "Pune",        hi: "पुणे",        state: "MH", lat: 18.5204, lng: 73.8567, lamps: 38500, panels: 412 },
    { id: "mumbai",      code: "MUM", name: "Mumbai",      hi: "मुंबई",       state: "MH", lat: 19.0760, lng: 72.8777, lamps: 52400, panels: 560 },
    { id: "delhi",       code: "DEL", name: "Delhi",       hi: "दिल्ली",      state: "DL", lat: 28.6139, lng: 77.2090, lamps: 47800, panels: 498 },
    { id: "bengaluru",   code: "BLR", name: "Bengaluru",   hi: "बेंगलुरु",     state: "KA", lat: 12.9716, lng: 77.5946, lamps: 41200, panels: 436 },
    { id: "hyderabad",   code: "HYD", name: "Hyderabad",   hi: "हैदराबाद",    state: "TS", lat: 17.3850, lng: 78.4867, lamps: 33900, panels: 351 },
    { id: "nagpur",      code: "NAG", name: "Nagpur",      hi: "नागपुर",      state: "MH", lat: 21.1458, lng: 79.0882, lamps: 18600, panels: 204 },
    { id: "lucknow",     code: "LKO", name: "Lucknow",     hi: "लखनऊ",       state: "UP", lat: 26.8467, lng: 80.9462, lamps: 21700, panels: 238 },
    { id: "ahmedabad",   code: "AMD", name: "Ahmedabad",   hi: "अहमदाबाद",    state: "GJ", lat: 23.0225, lng: 72.5714, lamps: 29400, panels: 310 },
    { id: "kolkata",     code: "KOL", name: "Kolkata",     hi: "कोलकाता",     state: "WB", lat: 22.5726, lng: 88.3639, lamps: 31800, panels: 342 },
    { id: "chennai",     code: "CHE", name: "Chennai",     hi: "चेन्नई",      state: "TN", lat: 13.0827, lng: 80.2707, lamps: 30600, panels: 327 },
    { id: "indore",      code: "IDR", name: "Indore",      hi: "इंदौर",       state: "MP", lat: 22.7196, lng: 75.8577, lamps: 16200, panels: 178 },
    { id: "bhubaneswar", code: "BBI", name: "Bhubaneswar", hi: "भुवनेश्वर",    state: "OD", lat: 20.2961, lng: 85.8245, lamps: 12900, panels: 146 }
  ]
};
