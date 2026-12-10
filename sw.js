const CACHE_NAME = 'sweet-city-1999-vfinal';
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './logo.png',
  './branch-26.jpg'
];

function isNetworkOnlyHostname(hostname) {
  const host = String(hostname || "").toLowerCase();
  return (
    host === "script.google.com" ||
    host.endsWith(".script.google.com") ||
    host === "script.googleusercontent.com" ||
    host.endsWith(".script.googleusercontent.com")
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        PRECACHE_ASSETS.map((assetUrl) => cache.add(assetUrl))
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (!request || request.method !== "GET") {
    return;
  }

  let url;
  try {
    url = new URL(request.url);
  } catch (err) {
    return;
  }

  // Network-Only strictly for Google Apps Script APIs (never poison cache with stale prices/branch states)
  if (isNetworkOnlyHostname(url.hostname)) {
    return;
  }

  // Only handle http/https same-origin local site assets with Network-First
  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.ok && networkResponse.type === "basic") {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseClone).catch(() => {});
          });
        }
        return networkResponse;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) {
          return cached;
        }
        if (request.mode === "navigate") {
          const fallbackPage = await caches.match("./index.html");
          if (fallbackPage) {
            return fallbackPage;
          }
        }
        throw new Error("Network and cache unavailable");
      })
  );
});
