const CACHE_NAME = "kalakala-offline-v1";
const CACHE_PREFIX = "kalakala-offline-";
const CACHE_URL = new URL("./", self.registration.scope);
const RANGE_PATTERN = /^bytes=(\d*)-(\d*)$/i;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const manifestUrl = new URL("offline-assets.json", CACHE_URL);
      const response = await fetch(manifestUrl, { cache: "no-cache" });
      if (!response.ok) {
        throw new Error(`Could not load offline asset list: ${response.status}`);
      }

      const assetPaths = await response.json();
      const cache = await caches.open(CACHE_NAME);
      try {
        const assetUrls = assetPaths.map(
          (path) => new URL(path, CACHE_URL).href,
        );
        for (let index = 0; index < assetUrls.length; index += 20) {
          await cache.addAll(assetUrls.slice(index, index + 20));
        }

        const indexUrl = new URL("index.html", CACHE_URL);
        const indexResponse = await cache.match(indexUrl);
        if (indexResponse) {
          await cache.put(CACHE_URL, indexResponse);
        }
      } catch (error) {
        await caches.delete(CACHE_NAME);
        throw error;
      }

      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter(
            (cacheName) =>
              cacheName.startsWith(CACHE_PREFIX) &&
              cacheName !== CACHE_NAME,
          )
          .map((cacheName) => caches.delete(cacheName)),
      );
      await self.clients.claim();
    })(),
  );
});

async function getCachedResponse(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(new Request(request.url), {
    ignoreSearch: true,
  });
  if (!cached) return undefined;

  const range = request.headers.get("range");
  if (!range) return cached;

  const match = RANGE_PATTERN.exec(range.trim());
  if (!match) return cached;

  const body = await cached.arrayBuffer();
  const size = body.byteLength;
  const start = match[1]
    ? Number(match[1])
    : Math.max(0, size - Number(match[2]));
  const end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (start >= size || start > end) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${size}` },
    });
  }

  const headers = new Headers(cached.headers);
  headers.delete("content-encoding");
  headers.set("accept-ranges", "bytes");
  headers.set("content-length", String(end - start + 1));
  headers.set("content-range", `bytes ${start}-${end}/${size}`);
  return new Response(body.slice(start, end + 1), {
    status: 206,
    statusText: "Partial Content",
    headers,
  });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const requestUrl = new URL(request.url);
  if (request.method !== "GET" || requestUrl.origin !== CACHE_URL.origin) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            try {
              await cache.put(request, response.clone());
            } catch (error) {
              console.error("Could not update the offline page cache:", error);
            }
          }
          return response;
        } catch {
          return (
            (await getCachedResponse(request)) ??
            (await getCachedResponse(new Request(CACHE_URL)))
          );
        }
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cached = await getCachedResponse(request);
      if (cached) return cached;

      const response = await fetch(request);
      if (response.ok && !request.headers.has("range")) {
        const cache = await caches.open(CACHE_NAME);
        try {
          await cache.put(request, response.clone());
        } catch (error) {
          console.error("Could not update the offline asset cache:", error);
        }
      }
      return response;
    })(),
  );
});
