/* Set theme before first paint (kept as a file so the site can use a strict Content-Security-Policy) */
document.documentElement.dataset.theme = localStorage.getItem("dm_theme") ||
  (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
