const CACHE_NAME = "sweet-city-1999-v4";

const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./logo.png",
  "./branch-26.jpg",
  "./branch-18.jpg",
  "./branch-31.jpg"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        PRECACHE_ASSETS.map((asset) =>
          cache.add(new Request(asset, { cache: "reload" })).catch(() => null)
        )
      )
    )
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((oldName) => caches.delete(oldName))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const reqUrl = request.url || "";

  let parsedUrl = null;
  try {
    parsedUrl = new URL(reqUrl);
  } catch (e) {
    return;
  }

  const lowerHref = parsedUrl.href.toLowerCase();
  const isStrictNetworkOnly =
    request.method !== "GET" ||
    parsedUrl.hostname.endsWith("script.google.com") ||
    parsedUrl.hostname.endsWith("script.googleusercontent.com") ||
    lowerHref.includes("admin");

  // Network-Only صارم: لا يتم تخزين أو قراءة الكاش نهائياً للوحة التحكم أو طلبات Apps Script
  if (isStrictNetworkOnly) {
    event.respondWith(fetch(request));
    return;
  }

  if (parsedUrl.origin === self.location.origin) {
    const isHtmlDoc =
      request.mode === "navigate" ||
      parsedUrl.pathname === "/" ||
      parsedUrl.pathname.endsWith("/index.html");

    // Network-First لصفحة HTML لضمان تحديث الواجهة فورياً، وStale-While-Revalidate لباقي الملفات في كسر من الثانية
    if (isHtmlDoc) {
      event.respondWith(
        fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.ok) {
              const responseClone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(request, responseClone).catch(() => {});
              });
            }
            return networkResponse;
          })
          .catch(() =>
            caches.match(request).then((cachedResponse) => {
              if (cachedResponse) return cachedResponse;
              return caches.match("./index.html").then((idx) => idx || caches.match("./"));
            })
          )
      );
      return;
    }

    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const networkFetch = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.ok) {
              const responseClone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(request, responseClone).catch(() => {});
              });
            }
            return networkResponse;
          })
          .catch(() => cachedResponse || Response.error());

        return cachedResponse || networkFetch;
      })
    );
  }
});
