"use strict";

const CACHE = "mine-v24";
const SCOPE = self.registration.scope;
const INDEX = new URL("./index.html", SCOPE);
const VERSION_PATH = new URL("./version.json", SCOPE).pathname;
const ROOT = new URL(SCOPE).pathname;
const SHELL = [
  "./index.html", "./styles.css", "./styles-progression.css",
  "./bootstrap.js", "./i18n.js", "./platform.js", "./storage.js", "./audio.js", "./config.js",
  "./render.js", "./game.js", "./skills.js", "./meta.js",
  "./ui.js", "./tutorial.js", "./ui-debug.js", "./self-check-progression.js",
  "./self-check.js", "./main.js", "./expedition.js", "./sw.js", "./manifest.webmanifest", "./version.json"
];
const ICONS = ["./icon-192.png", "./icon-512.png"];
const freshRequest = path => new Request(new URL(path, SCOPE), { cache: "reload" });

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL.map(freshRequest));
    // Приложение должно работать даже до первого запуска генератора иконок.
    await Promise.allSettled(ICONS.map(path => cache.add(freshRequest(path))));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith("mine-") && name !== CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
});

async function networkFirst(request) {
  if (self.navigator.onLine !== false) {
    const abort = new AbortController(), timer = setTimeout(() => abort.abort(), 6000);
    try {
      const response = await fetch(request, { signal: abort.signal, cache: "no-cache" });
      if (response.ok) {
        // Таймаут должен покрывать и чтение HTML, а не только получение заголовков.
        await response.clone().arrayBuffer();
        return response;
      }
    } catch (_) { /* Оффлайн или истёк таймаут. */ }
    finally { clearTimeout(timer); }
  }
  return (await (await caches.open(CACHE)).match(INDEX.href)) || Response.error();
}

function staleWhileRevalidate(event) {
  const { request } = event;
  const cache = caches.open(CACHE);
  const network = fetch(request, { cache: "no-cache" });
  event.waitUntil(network.then(response => {
    if (response.ok && response.type === "basic") {
      const copy = response.clone();
      return cache.then(cache => cache.put(request, copy));
    }
  }).catch(() => {}));
  return cache.then(cache => cache.match(request)).then(cached => cached || network);
}

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(SCOPE)) return;
  const path = new URL(request.url).pathname;
  if (path === VERSION_PATH || path === "/sdk.js") return;
  if (request.mode === "navigate") {
    if (path === ROOT || path === INDEX.pathname) event.respondWith(networkFirst(request));
  } else {
    event.respondWith(staleWhileRevalidate(event));
  }
});
