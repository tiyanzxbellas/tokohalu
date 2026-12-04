const VERSION = "v5-static-mx7kb2sl";
const SHELL = `tokohalu-shell-${VERSION}`;
const ASSETS = `tokohalu-assets-${VERSION}`;
const ASSET_LIMIT = 80;
const BYPASS = new Set(["reload", "no-cache", "no-store"]);

const servable = (res) =>
  !!res &&
  res.ok &&
  !res.headers.has("x-tokohalu-gone") &&
  !res.headers.get("content-type")?.includes("text/html");

async function fresh(request) {
  const res = await fetch(request);
  return servable(res)
    ? res
    : fetch(request, { cache: "reload" }).catch(() => res);
}

async function cacheShell() {
  const res = await fetch("/", { cache: "no-cache" });
  if (!res.ok) throw new Error(`shell answered ${res.status}`);
  const html = await res.clone().text();
  const assets = [...new Set(html.match(/\/assets\/[^"'\s)]+/g) ?? [])];
  const cache = await caches.open(ASSETS);
  await Promise.all(
    assets.map(async (url) => {
      const asset = await fresh(url);
      if (!servable(asset)) throw new Error(`${url} answered ${asset.status}`);
      await cache.put(url, asset);
    }),
  );
  await (await caches.open(SHELL)).put("/", res);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    cacheShell()
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter(
              (n) => n.startsWith("tokohalu-") && n !== SHELL && n !== ASSETS,
            )
            .map((n) => caches.delete(n)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function trim(cache) {
  const keys = await cache.keys();
  await Promise.all(
    keys
      .slice(0, Math.max(0, keys.length - ASSET_LIMIT))
      .map((k) => cache.delete(k)),
  );
}

async function navigation(event) {
  let res;
  try {
    res = await fetch(event.request);
  } catch {
    return (await caches.match("/", { cacheName: SHELL })) ?? Response.error();
  }
  const home = new URL(event.request.url).pathname === "/";
  if (
    home &&
    res.ok &&
    !res.redirected &&
    res.headers.get("content-type")?.includes("text/html")
  ) {
    const copy = res.clone();
    event.waitUntil(caches.open(SHELL).then((cache) => cache.put("/", copy)));
  }
  return res;
}

async function cached(event, request) {
  try {
    const cache = await caches.open(ASSETS);
    const hit = await cache.match(request);
    if (servable(hit)) return hit;
    if (hit) event.waitUntil(cache.delete(request).catch(() => undefined));
  } catch {}
  return undefined;
}

async function asset(event, request) {
  const bypass = typeof request !== "string" && BYPASS.has(request.cache);
  const hit = bypass ? undefined : await cached(event, request);
  if (hit) return hit;
  const res = await fresh(request);
  if (servable(res)) {
    const copy = res.clone();
    event.waitUntil(
      caches
        .open(ASSETS)
        .then((cache) => cache.put(request, copy).then(() => trim(cache)))
        .catch(() => undefined),
    );
  }
  return res;
}

async function ranged(event) {
  const { request } = event;
  const whole = await asset(event, request.url);
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range"));
  if (!whole.ok || !range || (!range[1] && !range[2])) return whole;
  const bytes = await whole.arrayBuffer();
  const size = bytes.byteLength;
  const start = range[1]
    ? Number(range[1])
    : Math.max(0, size - Number(range[2]));
  const end =
    range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (start > end)
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${size}` },
    });
  const headers = new Headers(whole.headers);
  headers.delete("Content-Encoding");
  headers.set("Content-Length", String(end - start + 1));
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  return new Response(bytes.slice(start, end + 1), { status: 206, headers });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/")
  )
    return;
  if (request.mode === "navigate") event.respondWith(navigation(event));
  else if (url.pathname.startsWith("/assets/"))
    event.respondWith(
      request.headers.has("range") ? ranged(event) : asset(event, request),
    );
});
