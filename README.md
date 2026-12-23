# Deepmarg (दीपमार्ग) — Smart Street Lighting Command Centre

*Deepmarg = "the path of lamps" (Sanskrit/Hindi: deep = lamp, marg = path).*
Local, dependency-free prototype: plain HTML + CSS + JavaScript. No build step, no internet needed.

## Run it

**Option A (recommended):** double-click `start.bat` (needs Python 3) → opens `http://127.0.0.1:5500`.

**Option B:** open `index.html` directly in Chrome / Edge / Firefox (should work, but the prototype was tested via Option A — use it if sign-in doesn't carry over to the dashboard).

| Demo login | |
|---|---|
| Username | `admin` |
| Password | `Admin@123` |
| OTP | shown as a simulated SMS toast (bottom-right). The "Authenticator" tab shows a demo code too. |

Change these in `assets/js/config.js` → `demoUser`.

## Go live (static hosting)

Upload the **`deepmarg-site`** folder (or `deepmarg-site.zip`). It's the site without `start.bat` and this README, and it includes:
`_headers` (Netlify security headers), `vercel.json` (Vercel headers), `.nojekyll` (GitHub Pages), `robots.txt` + `noindex` tags (keeps the demo out of Google), and `404.html`.

| Host | Steps |
|---|---|
| **Netlify** (easiest) | Sign in at app.netlify.com → **Add new site → Deploy manually** → drag the `deepmarg-site` folder in. You get `https://<name>.netlify.app`; rename it under *Site configuration → Change site name*. To update, open the site → **Deploys** → drag the folder again. |
| **Vercel** | Needs Node.js: `npm i -g vercel`, then run `vercel --prod` inside `deepmarg-site`. Or push the folder to GitHub and import the repo at vercel.com/new. |
| **GitHub Pages** | Create a repo → **Add file → Upload files** → drop the *contents* of `deepmarg-site` → **Settings → Pages → Deploy from branch → main / root**. URL: `https://<user>.github.io/<repo>/`. (The custom 404 page only styles correctly on a custom domain or a `<user>.github.io` repo.) |

Custom domain (e.g. `deepmarg.in`): add it in the host's domain settings and point your DNS (CNAME to the host). HTTPS is automatic on all three.

**Remember:** the live site still uses the demo, browser-side login. Anyone can read `config.js`. Don't put real users, passwords or city data on it until the backend is built.

## What's inside

```
deepmarg/
├─ index.html          Login + two-step verification (2FA)
├─ dashboard.html      Command-centre landing page
├─ start.bat           Local server launcher
└─ assets/
   ├─ css/base.css       Design tokens (dark + light), buttons, inputs, toasts
   ├─ css/login.css      Login layout & animated night-street hero
   ├─ css/dashboard.css  Dashboard layout, KRA hover cards, charts, responsive rules
   ├─ js/config.js       ← EDIT ME: company name, cities, targets, tariff, demo user
   ├─ js/common.js       Theme, EN/हिं language, IST & ₹ (lakh/crore) formatting, session
   ├─ js/icons.js        Inline SVG icon set
   ├─ js/astro.js        Offline sunrise/sunset/twilight/moon-phase engine
   ├─ js/login.js        Login + OTP flow
   └─ js/dashboard.js    Reactive store + all widgets + live simulation
```

### Login & 2FA
- Username/password with show/hide, Caps-Lock warning, 5-attempt lockout (60 s).
- 6-box OTP: auto-advance, backspace/arrow keys, paste & SMS autofill (`one-time-code`), 5-min expiry, 30-s resend timer, 3 wrong codes → back to sign-in.
- SMS OTP / Authenticator switch; session idle timeout (15 min) logs you out.

### Dashboard
- **Top bar:** city picker · astronomical timings with symbols (Sunrise, Sunset, Lights ON, Lights OFF, Moon phase) for the selected city · language · theme · alerts · user menu · **company name in the right corner**.
- **8 KRA widgets** (hover = lift + glow + detail drawer; tap on touch devices; Enter/Space by keyboard):
  Lamp Availability, Energy Saved Today (kWh/MWh + ₹), Burning-Hour Compliance, Open Faults, MTTR, CO₂ Avoided, Network (CCMS) Health, Day-Burning Lamps. Each shows trend sparkline, delta, SLA target bar and status (On target / Watch / Breach).
- Energy profile (LED vs conventional, burning window from astro times, hover tooltip), astronomical clock (sun path), lamp status donut (changes day/night), CCMS panel grid, live alerts feed, sortable city table (click a row to focus a city).
- Data refreshes every 4 s (simulated). Replace `simulateTick()` in `dashboard.js` with your WebSocket/MQTT/REST feed.

### Live Map (`map.html`)
- **Symbols** — shape = device type, colour = live status:
  AC street light = IEC 60617 lamp symbol (circle with a cross); solar light = the same lamp under a PV-module bar;
  CCMS panel = distribution-board symbol (square, half filled). Status colours match the dashboard (ON, Dimmed, OFF, Fault, No comm).
- **Hover** any symbol for a temporary card; **click** to pin it (on phones a tap opens a bottom sheet).
  The card never covers its own marker.
- **View as** Technician (electricals, phase, CCMS, ticket, SLA), Authority (availability, SLA, ₹ saved, penalty exposure)
  or Citizen (plain-language status, Hindi supported, "Report a problem").
- **Circuit tracing** — hover a CCMS to see its feeder cables pole-to-pole and the R/Y/B phase of every lamp.
- Clusters and city bubbles merge instead of overlapping; fault work-list sorted by severity and SLA; search by device ID,
  pole, road or ticket; shareable links (`map.html?d=PUN-SL-000106`); my location; full screen.
- **Map provider** — set in `assets/js/config.js` → `maps`:
  - `provider: "auto"` (default) uses **Google Maps** when `googleApiKey` is set, otherwise free **OpenStreetMap**.
  - Google key: Google Cloud console → enable *Maps JavaScript API* → create an API key → restrict it to
    *Websites* (your domain, e.g. `https://kulkarnigautam21.github.io/*`) and to the Maps JavaScript API. A billing account is required by Google.
  - Demo devices (~1,000 per city) come from `assets/js/devices.js`; replace it with the vendor API later (same device shape).

### Assets (`assets.html`) — the register every module reads from
- **Categories:** AC street light, Solar street light, CCMS panel (same standard symbols as the map), each with totals,
  lifecycle split, % working and asset value.
- **Charts:** pies for category, lifecycle, health and warranty, plus assets by city (by zone once a city is chosen).
  Hover for the share, click to filter the register.
- **Lifecycle:** In store → Allocated (issued to a crew) → Installed → Under repair (RMA) → Scrapped; installed assets
  also split into Working / Faulty / No comm from live telemetry. Click any stage to filter.
- **Store stock** per city against reorder levels (low-stock flags), and **Needs attention** views: faulty, not
  communicating, warranty ending / expired, idle stock, allocations not installed, overdue repairs, weak solar batteries.
- **Register:** search (ID, serial, pole, road, CCMS, crew, PO, RMA), filters, sort, column chooser, 25/50/100 rows,
  shareable URL filters; cards on phones.
- **Single & bulk actions** with eligibility checks (ineligible items are skipped with a reason): issue to crew,
  install (on a CCMS feeder / solar site / ward), assign crew, move to another CCMS (load and distance warnings),
  change ward / zone, send for repair, return to store, scrap (confirmation + approver). Every change is logged
  with user and time and can be undone (Activity).
- **Asset detail:** overview, technical / live readings, connections (panel → feeder → poles), full history; deep link
  `assets.html?id=PUN-CCMS-0001`.
- **CSV import** (template, row-by-row validation, only valid rows imported) and **CSV export** (filtered or selected).
- **Labels:** printable Code 39 barcode labels (A4, 21 per sheet, 63.5 × 38.1 mm).
- The Live Map follows the register: installing, moving or removing an asset changes the map.
- Demo: store stock is sample data; changes are kept in this browser (Reset demo changes). With a backend, `registry.js`
  `act()` / `importRows()` become API calls.

## Faults & Tickets (`tickets.html`)

Every device fault has one ticket: New → Assigned → In progress ⇄ On hold → Resolved → Closed.

- `assets/js/tickets-store.js` holds the rules (SLA, holds, escalation, actions, undo). `assets/js/tickets.js` draws the page.
- Repair targets are 4 h critical, 12 h major, 24 h minor (`SLA_H` in `devices.js`). The clock stops only for power-utility, access and weather holds.
- `business.slaPenaltyPerHour` in `config.js` holds **sample** penalty rates. Replace them with your contract's.
- Resolving a ticket clears the fault on the Live Map and in Assets; reopening brings it back.
- Changes and photos are kept in the browser (`localStorage`, key `dm_tickets_v1`). A shared backend is still needed for teams.

### Design & devices
- Dark "control-room" theme (default) + light "field-office" theme; follows OS preference first.
- Palette: night navy, *deepa* saffron-amber (brand), signal teal; status colours always paired with icon + label.
- Responsive: phone portrait/landscape, tablet, laptop, desktop, 21:9 / 4K (8 KRA cards in one row ≥ 2100 px).
- Accessibility: keyboard focus rings, skip link, ARIA labels, `prefers-reduced-motion`, print stylesheet.
- Indian context: IST clock, en-IN number grouping (3,67,163), ₹ in Lakh/Crore, Hindi UI toggle, Indian city set.

## Before production (next steps)
1. **Real auth backend** — the demo checks credentials and OTP in the browser. Move to a server: hashed passwords, server-side OTP/TOTP (RFC 6238), rate limiting, JWT/HTTP-only cookies, audit log, role-based access (State / ULB / Zone / Field engineer).
2. **Data layer** — CCMS / gateway ingestion (MQTT/DLMS), time-series DB, alarm rules engine, ticketing with SLA clocks.
3. **Compliance** — DPDP Act 2023 (personal data), CERT-In incident reporting, hosting in Indian data centres (MeitY-empanelled cloud) for municipal contracts.
4. **Modules** — Live GIS map, asset register, schedules/dimming profiles, reports (PDF/Excel), mobile app for field crews.
5. **Framework** — when the team grows, port to React/Vue + TypeScript; the CSS tokens and store pattern carry over directly.
