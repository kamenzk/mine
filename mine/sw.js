"use strict";

const CACHE = "mine-v1";
const SCOPE = self.registration.scope;
const INDEX = new URL("./index.html", SCOPE);
const ROOT = new URL(SCOPE).pathname;
const SHELL = ["./index.html", "./storage.js?v=0.9.0-beta", "./sw.js", "./manifest.webmanifest"];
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
    await Promise.all(names.filter(name => name.startsWith("mine-v") && name !== CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function networkFirst(request) {
  const abort = new AbortController(), timer = setTimeout(() => abort.abort(), 2000);
  try {
    const response = await fetch(request, { signal: abort.signal, cache: "no-cache" });
    if (response.ok) {
      // Таймаут должен покрывать и чтение HTML, а не только получение заголовков.
      await response.clone().arrayBuffer();
      return response;
    }
  } catch (_) { /* Оффлайн или истёк таймаут. */ }
  finally { clearTimeout(timer); }
  // Используем HTML из той же установки, что и закэшированные ресурсы.
  return (await (await caches.open(CACHE)).match(INDEX.href)) || Response.error();
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE), cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type === "basic") await cache.put(request, response.clone()).catch(() => {});
  return response;
}

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(SCOPE)) return;
  if (request.mode === "navigate") {
    const path = new URL(request.url).pathname;
    if (path === ROOT || path === INDEX.pathname) event.respondWith(networkFirst(request));
  } else {
    event.respondWith(cacheFirst(request));
  }
});
