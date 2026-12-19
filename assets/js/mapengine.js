/* ==========================================================================
   Deepmarg — map engine adapter.
   One small interface over two providers so the Live Map page never cares
   which one is underneath:
     • Google Maps  — used when DM_CONFIG.maps.googleApiKey is set
     • OpenStreetMap (Leaflet + OSM tiles) — free, no key; also the fallback
   Device symbols, clusters and hover cards are Deepmarg's own HTML drawn in a
   layer that moves with the map, so they look identical on both.
   ========================================================================== */
(function () {
  "use strict";

  const LEAFLET = {
    css: "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css", cssSri: "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=",
    js: "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js", jsSri: "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="
  };

  function loadTag(tag, attrs) {
    return new Promise((resolve, reject) => {
      const el = document.createElement(tag);
      Object.assign(el, attrs);
      el.onload = resolve;
      el.onerror = () => reject(new Error("Could not load " + (attrs.src || attrs.href)));
      document.head.appendChild(el);
    });
  }
  function emitter() {
    const h = {};
    return { on(e, f) { (h[e] = h[e] || []).push(f); }, emit(e, ...a) { (h[e] || []).forEach((f) => f(...a)); } };
  }
  const pads = (p) => (typeof p === "number" ? { t: p, r: p, b: p, l: p } : p);
  function makeLayer() { const d = document.createElement("div"); d.className = "dm-layer"; return d; }

  /* ---------------- OpenStreetMap via Leaflet ---------------- */
  async function osm(el, o) {
    if (!window.L) {
      await Promise.all([
        loadTag("link", { rel: "stylesheet", href: LEAFLET.css, integrity: LEAFLET.cssSri, crossOrigin: "" }),
        loadTag("script", { src: LEAFLET.js, integrity: LEAFLET.jsSri, crossOrigin: "" })
      ]);
    }
    const L = window.L, ev = emitter();
    const map = L.map(el, { zoomControl: false, minZoom: 4, maxZoom: 20, zoomSnap: 0.5, wheelPxPerZoomLevel: 90, worldCopyJump: false })
      .setView([o.lat, o.lng], o.zoom);
    L.control.zoom({ position: "bottomright" }).addTo(map);
    map.attributionControl.setPrefix(false);

    /* OpenStreetMap standard tiles (free, attribution required). Dark theme = CSS filter on the tile pane. */
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxNativeZoom: 19, maxZoom: 20,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
    }).addTo(map);
    function setTheme(dark) { el.classList.toggle("map-dark", !!dark); }
    setTheme(o.dark);

    const pane = map.createPane("dm");
    pane.style.zIndex = 450;
    const layer = makeLayer();
    pane.appendChild(layer);
    map.on("zoomstart", () => layer.classList.add("zooming"));
    map.on("zoomend viewreset resize", () => { ev.emit("redraw"); layer.classList.remove("zooming"); });
    map.on("move", () => ev.emit("move"));
    map.on("movestart", () => ev.emit("movestart"));
    map.on("moveend", () => ev.emit("moveend"));
    map.on("click", () => ev.emit("click"));

    return {
      name: "osm", label: "OpenStreetMap", layer, on: ev.on,
      project: (lat, lng) => map.latLngToLayerPoint([lat, lng]),
      toContainer: (lat, lng) => map.latLngToContainerPoint([lat, lng]),
      getZoom: () => map.getZoom(),
      getBounds: () => { const b = map.getBounds(); return { s: b.getSouth(), w: b.getWest(), n: b.getNorth(), e: b.getEast() }; },
      setView: (lat, lng, z, animate = true) => (animate ? map.flyTo([lat, lng], z, { duration: 0.8 }) : map.setView([lat, lng], z)),
      fitBounds: (b, pad = 48) => { const P = pads(pad); map.flyToBounds([[b.s, b.w], [b.n, b.e]], { paddingTopLeft: [P.l, P.t], paddingBottomRight: [P.r, P.b], duration: 0.8 }); },
      panBy: (dx, dy) => map.panBy([dx, dy]),
      setTheme, resize: () => map.invalidateSize(),
      size: () => { const s = map.getSize(); return { w: s.x, h: s.y }; },
      satellite: null, destroy: () => map.remove()
    };
  }

  /* ---------------- Google Maps ---------------- */
  const NIGHT = [
    { elementType: "geometry", stylers: [{ color: "#0f1830" }] },
    { elementType: "labels.text.fill", stylers: [{ color: "#8a97b8" }] },
    { elementType: "labels.text.stroke", stylers: [{ color: "#0b1120" }] },
    { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#2a3a63" }] },
    { featureType: "poi", stylers: [{ visibility: "off" }] },
    { featureType: "road", elementType: "geometry", stylers: [{ color: "#1d2a4a" }] },
    { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#0f1830" }] },
    { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#2b3c66" }] },
    { featureType: "transit", stylers: [{ visibility: "off" }] },
    { featureType: "water", elementType: "geometry", stylers: [{ color: "#071022" }] }
  ];
  const DAY = [{ featureType: "poi.business", stylers: [{ visibility: "off" }] }, { featureType: "transit", elementType: "labels.icon", stylers: [{ visibility: "off" }] }];

  function loadGoogle(key) {
    if (window.google && google.maps && google.maps.importLibrary) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Google Maps took too long to load")), 15000);
      window.__dmGmapsReady = () => { clearTimeout(timer); resolve(); };
      window.gm_authFailure = () => document.dispatchEvent(new CustomEvent("dm:map-auth-failed"));
      const s = document.createElement("script");
      s.src = "https://maps.googleapis.com/maps/api/js?" + (key ? "key=" + encodeURIComponent(key) + "&" : "") + "v=weekly&loading=async&callback=__dmGmapsReady";
      s.async = true;
      s.onerror = () => { clearTimeout(timer); reject(new Error("Google Maps script blocked or offline")); };
      document.head.appendChild(s);
    });
  }

  async function gmaps(el, o) {
    await loadGoogle(o.key);
    const { Map, OverlayView } = await google.maps.importLibrary("maps");
    const ev = emitter();
    const map = new Map(el, {
      center: { lat: o.lat, lng: o.lng }, zoom: o.zoom, minZoom: 4, maxZoom: 21,
      disableDefaultUI: true, zoomControl: true, zoomControlOptions: { position: google.maps.ControlPosition.RIGHT_BOTTOM },
      clickableIcons: false, gestureHandling: "greedy", styles: o.dark ? NIGHT : DAY, backgroundColor: o.dark ? "#0b1120" : "#eef1f6"
    });
    const layer = makeLayer();
    let lastZ = null, lastP = null, ref = new google.maps.LatLng(o.lat, o.lng);
    class DeviceOverlay extends OverlayView {
      onAdd() { this.getPanes().overlayMouseTarget.appendChild(layer); }
      draw() {               // called on zoom and on pan; re-project only when pixel space changed
        const z = map.getZoom(), p = this.getProjection().fromLatLngToDivPixel(ref);
        if (z !== lastZ || !lastP || Math.abs(p.x - lastP.x) > 0.5 || Math.abs(p.y - lastP.y) > 0.5) {
          lastZ = z; lastP = p;
          ev.emit("redraw");
        }
        ev.emit("move");
      }
      onRemove() { layer.remove(); }
    }
    const ov = new DeviceOverlay();
    ov.setMap(map);
    await new Promise((r) => google.maps.event.addListenerOnce(map, "idle", r));
    map.addListener("idle", () => { layer.classList.remove("zooming"); ev.emit("moveend"); });
    map.addListener("dragstart", () => ev.emit("movestart"));
    map.addListener("bounds_changed", () => ev.emit("move"));
    map.addListener("click", () => ev.emit("click"));
    const LL = (lat, lng) => new google.maps.LatLng(lat, lng);

    return {
      name: "google", label: "Google Maps", layer, on: ev.on,
      project: (lat, lng) => ov.getProjection().fromLatLngToDivPixel(LL(lat, lng)),
      toContainer: (lat, lng) => ov.getProjection().fromLatLngToContainerPixel(LL(lat, lng)),
      getZoom: () => map.getZoom(),
      getBounds: () => { const b = map.getBounds(), ne = b.getNorthEast(), sw = b.getSouthWest(); return { s: sw.lat(), w: sw.lng(), n: ne.lat(), e: ne.lng() }; },
      setView: (lat, lng, z, animate = true) => { if (animate) { map.panTo({ lat, lng }); map.setZoom(z); } else { map.setCenter({ lat, lng }); map.setZoom(z); } },
      fitBounds: (b, pad = 48) => { const P = pads(pad); map.fitBounds({ south: b.s, west: b.w, north: b.n, east: b.e }, { top: P.t, right: P.r, bottom: P.b, left: P.l }); },
      panBy: (dx, dy) => map.panBy(dx, dy),
      setTheme: (dark) => map.setOptions({ styles: dark ? NIGHT : DAY, backgroundColor: dark ? "#0b1120" : "#eef1f6" }),
      resize: () => {}, size: () => ({ w: el.clientWidth, h: el.clientHeight }),
      satellite: (on) => map.setMapTypeId(on ? "hybrid" : "roadmap"),
      destroy: () => { ov.setMap(null); el.innerHTML = ""; }
    };
  }

  /* ---------------- Factory with automatic fallback ---------------- */
  window.DMMap = {
    async create(el, o) {
      const cfg = (window.DM_CONFIG && DM_CONFIG.maps) || {};
      const forced = new URLSearchParams(location.search).get("map");
      let want = forced || cfg.provider || "auto";
      if (want === "auto") want = cfg.googleApiKey ? "google" : "osm";
      if (want === "google") {
        try { return await gmaps(el, { ...o, key: cfg.googleApiKey }); }
        catch (err) {
          console.warn("[Deepmarg] Google Maps unavailable, using OpenStreetMap:", err.message);
          el.innerHTML = "";
          const eng = await osm(el, o); eng.fellBack = err.message; return eng;
        }
      }
      return osm(el, o);
    }
  };
})();
