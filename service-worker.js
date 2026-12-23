const CACHE_NAME = "fridgeflow-v3";
const SHELL = ["./", "./index.html", "./styles.css", "./src/app.js", "./src/core.mjs", "./src/data.mjs", "./src/i18n.mjs", "./assets/mark.svg", "./manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("fridgeflow-") && key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;
  const entry = new URL("./", self.location.href).href;
  const path = event.request.url.split("?")[0];
  const shell = path === entry || path === entry + "index.html";
  event.respondWith(caches.match(event.request, { ignoreSearch: shell }).then((cached) => cached || fetch(event.request).then((response) => {
    if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(event.request, response.clone()));
    return response;
  })));
});
