const CACHE_NAME = 'sweet-city-1999-vfinal-6';
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './branch-26.jpg',
  './branch-18.jpg',
  './branch-31.jpg',
  './logo.png'
];
const CACHE_FIRST_ASSETS = [
  'branch-26.jpg',
  'branch-18.jpg',
  'branch-31.jpg',
  'logo.png'
];

function isNetworkOnlyUrl(url) {
  const href = String(url.href || "").toLowerCase();
  const host = String(url.hostname || "").toLowerCase();
  return (
    href.includes("script.google.com") ||
    host === "script.google.com" ||
    host.endsWith(".script.google.com") ||
    host === "script.googleusercontent.com" ||
    host.endsWith(".script.googleusercontent.com")
  );
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        PRECACHE_ASSETS.map((assetUrl) => cache.add(assetUrl))
      );
    })
  );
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
  if (request.cache === "only-if-cached" && request.mode !== "same-origin") {
    return;
  }

  let url;
  try {
    url = new URL(request.url);
  } catch (err) {
    return;
  }

  // تمرير أي طلب يخص script.google.com للشبكة مباشرة بدون كاش
  if (isNetworkOnlyUrl(url)) {
    return;
  }

  if (url.origin !== self.location.origin) {
    return;
  }

  const pathname = String(url.pathname || "");
  if (pathname.endsWith("/admin-sc99.html") || pathname === "admin-sc99.html" || pathname.endsWith("/admin.html") || pathname === "admin.html") {
    return;
  }
  const isPageRequest =
    request.mode === "navigate" ||
    pathname.endsWith("/") ||
    pathname.endsWith("/index.html") ||
    pathname === "index.html";

  // Network-First مع تجاوز كاش GitHub Pages المؤقت للصفحات
  if (isPageRequest) {
    event.respondWith(
      fetch(event.request, { cache: "no-store" })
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
          const fallbackPage = await caches.match("./index.html");
          if (fallbackPage) {
            return fallbackPage;
          }
          throw new Error("Network and cache unavailable");
        })
    );
    return;
  }

  // Cache-First لصور الفروع والشعار للفتح الفوري
  const isCacheFirstAsset = CACHE_FIRST_ASSETS.some(
    (name) => pathname.endsWith("/" + name) || pathname === name
  );
  if (isCacheFirstAsset) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.ok && networkResponse.type === "basic") {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone).catch(() => {});
            });
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // Network-First لباقي الملفات المحلية الثابتة مثل manifest.json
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
        throw new Error("Network and cache unavailable");
      })
  );
});
