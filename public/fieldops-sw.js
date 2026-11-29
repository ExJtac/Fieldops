/* Opt-in app shell only. Operational API responses and evidence are never cached here. */
const SCOPE = new URL(self.registration.scope).pathname;
const CACHE = "fieldops-shell-v1-" + SCOPE;
let preparing;
function prepareShell() {
  if (preparing) return preparing;
  preparing = (async () => {
    const cache = await caches.open(CACHE);
    const signal = AbortSignal.timeout(15000);
    const response = await fetch(SCOPE, { cache: "reload", signal });
    if (
      !response.ok ||
      !response.headers.get("content-type")?.includes("text/html")
    )
      throw new Error("Cannot cache app shell");
    const html = await response.clone().text();
    const assets = new Map();
    const load = async (path) => {
      const url = new URL(path, self.location.origin);
      if (
        url.origin !== self.location.origin ||
        !url.pathname.startsWith(SCOPE + "assets/")
      )
        throw new Error("App asset is outside this installation");
      if (assets.has(url.href)) return assets.get(url.href).clone();
      const res =
        (await cache.match(url.href)) ||
        (await fetch(url.href, { cache: "reload", signal }));
      if (!res.ok || res.headers.get("content-type")?.includes("text/html"))
        throw new Error("Cannot cache required app asset");
      assets.set(url.href, res.clone());
      return res;
    };
    const paths = [
      ...html.matchAll(/(?:src|href)="([^"?]*\/assets\/[^"?]+)"/g),
    ].map((m) => m[1]);
    if (!paths.length) throw new Error("App shell has no production assets");
    for (const path of paths) {
      const res = await load(path);
      if (new URL(path, self.location.origin).pathname.endsWith(".css")) {
        const css = await res.text();
        for (const match of css.matchAll(
          /url\((?:["']?)([^)"']+)(?:["']?)\)/g,
        )) {
          const font = new URL(match[1], new URL(path, self.location.origin));
          if (
            font.origin === self.location.origin &&
            font.pathname.startsWith(SCOPE + "assets/")
          )
            await load(font.href);
        }
      }
    }
    // Publish the HTML last: a failed download or cache write leaves the prior shell usable.
    for (const [path, asset] of assets) await cache.put(path, asset);
    await cache.put(SCOPE, response.clone());
    return response;
  })().finally(() => {
    preparing = undefined;
  });
  return preparing;
}
self.addEventListener("install", (event) =>
  event.waitUntil(prepareShell().then(() => self.skipWaiting())),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("message", (event) => {
  if (event.data?.type !== "PREPARE_OFFLINE_SHELL") return;
  event.waitUntil(
    prepareShell().then(
      async (response) => {
        const html = await response.clone().text();
        const version = html.match(
          /<meta name="fieldops-version" content="([^"]+)"/,
        )?.[1];
        event.ports[0]?.postMessage({ ok: true, version });
      },
      () =>
        event.ports[0]?.postMessage({
          ok: false,
          error:
            "Could not refresh offline app files. Reconnect and try again; your existing kit is retained.",
        }),
    ),
  );
});
self.addEventListener("fetch", (event) => {
  const u = new URL(event.request.url);
  if (event.request.method !== "GET" || u.origin !== self.location.origin)
    return;
  if (u.pathname === SCOPE && event.request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        try {
          return (await prepareShell()).clone();
        } catch {
          // Includes HTTP 5xx and interrupted upgrades, not only a disconnected network.
          return (await cache.match(SCOPE)) || Response.error();
        }
      })(),
    );
  } else if (u.pathname.startsWith(SCOPE + "assets/")) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const cached = await cache.match(event.request);
        if (cached) return cached;
        // Navigation preparation commits complete asset sets; do not cache arbitrary requests.
        return fetch(event.request);
      })(),
    );
  }
});
