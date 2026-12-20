const CACHE_NAME = "fridgeflow-v2";
const SHELL = [
  "./", "./index.html", "./styles.css", "./src/app.js", "./src/core.mjs",
  "./src/data.mjs", "./assets/mark.svg", "./manifest.webmanifest", "./service-worker.js",
].map((path) => new URL(path, self.registration.scope).href);

async function installShell() {
  const cache = await caches.open(CACHE_NAME);
  // A new Cache Storage name alone does not bypass a fresh HTTP cache entry.
  await cache.addAll(SHELL.map((url) => new Request(url, { cache: "reload" })));
  await self.skipWaiting();
}

self.addEventListener("install", (event) => {
  event.waitUntil(installShell());
});

self.addEventListener("activate", (event) => {
  // Cache Storage is shared with other apps on this origin.
  event.waitUntil(caches.delete("fridgeflow-v1").then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (request.mode === "navigate") url.search = "";
  if (!SHELL.includes(url.href)) return;

  event.respondWith(caches.match(url.href, { cacheName: CACHE_NAME })
    .then((cached) => cached ?? fetch(request)));
});
