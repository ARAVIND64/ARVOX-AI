"use strict";
const CACHE_NAME = "arvox-online-standard-2.0.0";
const APP_FILES = ["./", "./index.html", "./style.css", "./script.js", "./ai-config.js", "./ai-engine.js", "./manifest.json", "./assets/arvox-logo.png", "./assets/icon-192.png", "./assets/icon-512.png"];
const SHELL = new Set(APP_FILES.map(path => new URL(path, self.registration.scope).href));
self.addEventListener("install", event => {
    event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES.map(path => new Request(new URL(path,self.registration.scope), {cache:"reload"})))));
});
self.addEventListener("activate", event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("arvox-online-") && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
    const req = event.request;
    const url = new URL(req.url);
    if (req.method !== "GET" || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
    const clean = new URL(url); clean.search = ""; clean.hash = "";
    if (!SHELL.has(clean.href)) return;
    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
            const response = await fetch(req);
            if (response.ok) { try { await cache.put(clean.href,response.clone()); } catch (_) {} return response; }
            return (await cache.match(clean.href)) || response;
        } catch (_) { return (await cache.match(clean.href)) || Response.error(); }
    })());
});
