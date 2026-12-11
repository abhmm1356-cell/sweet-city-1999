const CACHE_NAME = 'sweet-city-1999-vfinal-7';
const TAILWIND_CDN_URL = 'https://cdn.tailwindcss.com';
const GOOGLE_FONTS_CSS_URL = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=Playfair+Display:ital,wght@0,600;0,700;1,600&display=swap';
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './branch-26.jpg',
  './branch-18.jpg',
  './branch-31.jpg',
  './logo.png'
];
const EXTERNAL_PRECACHE_ASSETS = [
  TAILWIND_CDN_URL,
  GOOGLE_FONTS_CSS_URL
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

function isExternalStyleOrFontUrl(url) {
  const host = String(url.hostname || "").toLowerCase();
  return (
    host === "cdn.tailwindcss.com" ||
    host === "fonts.googleapis.com" ||
    host === "fonts.gstatic.com"
  );
}

async function toCacheableResponse(response) {
  if (!response) return null;
  if (response.type === "opaque") return response;
  if (!response.ok) return null;
  if (response.redirected) {
    const body = await response.arrayBuffer();
    return new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers
    });
  }
  return response;
}

async function cacheExternalAsset(cache, assetUrl) {
  try {
    const corsRes = await fetch(assetUrl, { mode: "cors", credentials: "omit" });
    if (corsRes && corsRes.ok) {
      const cleanRes = await toCacheableResponse(corsRes.clone());
      if (cleanRes) {
        await cache.put(assetUrl, cleanRes);
      }
      return corsRes;
    }
  } catch (err) {}

  try {
    const opaqueRes = await fetch(new Request(assetUrl, { mode: "no-cors", credentials: "omit" }));
    if (opaqueRes && (opaqueRes.ok || opaqueRes.type === "opaque")) {
      await cache.put(assetUrl, opaqueRes.clone());
      return opaqueRes;
    }
  } catch (err) {}

  return null;
}

async function precacheStylesAndFonts(cache) {
  const results = await Promise.allSettled(
    EXTERNAL_PRECACHE_ASSETS.map(async (assetUrl) => {
      const response = await cacheExternalAsset(cache, assetUrl);
      if (assetUrl === GOOGLE_FONTS_CSS_URL && response && response.ok) {
        try {
          const cssText = await response.clone().text();
          const fontUrls = Array.from(
            new Set(cssText.match(/https:\/\/fonts\.gstatic\.com\/[^)"'\s]+/g) || [])
          );
          if (fontUrls.length > 0) {
            await Promise.allSettled(
              fontUrls.map((fontUrl) => cacheExternalAsset(cache, fontUrl))
            );
          }
        } catch (err) {}
      }
    })
  );
  return results;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled([
        ...PRECACHE_ASSETS.map((assetUrl) => cache.add(assetUrl)),
        precacheStylesAndFonts(cache)
      ]);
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

  // تقديم ملفات التنسيق والخطوط الأساسية (Tailwind CSS وGoogle Fonts) من الكاش للعمل دون إنترنت
  if (isExternalStyleOrFontUrl(url)) {
    event.respondWith(
      caches.match(request, { ignoreVary: true }).then((cachedResponse) => {
        const networkFetch = fetch(request)
          .then(async (networkResponse) => {
            const cleanRes = await toCacheableResponse(networkResponse.clone());
            if (cleanRes) {
              const cache = await caches.open(CACHE_NAME);
              await cache.put(request, cleanRes).catch(() => {});
            }
            return networkResponse;
          })
          .catch(() => null);

        if (cachedResponse) {
          if (url.hostname !== "fonts.gstatic.com") {
            event.waitUntil(networkFetch);
          }
          return cachedResponse;
        }

        return networkFetch.then((networkResponse) => {
          if (networkResponse) {
            return networkResponse;
          }
          throw new Error("External style/font unavailable offline");
        });
      })
    );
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
