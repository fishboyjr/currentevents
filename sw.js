/* Offline support: app files come from the network when it is there (so updates show at once)
   and from the saved copy when offline. Recordings are saved once and played from the cache. */
var CACHE = "currentevents-v3";
var AUDIO_CACHE = "currentevents-audio";
var FILES = [
  "./", "index.html", "css/app.css", "manifest.webmanifest",
  "js/data/questions.js", "js/data/audio.js", "js/store.js", "js/sound.js", "js/speak.js", "js/engine.js", "js/app.js",
  "fonts/nunito-latin.woff2", "fonts/patrickhand-latin.woff2",
  "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png"
];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES.map(function (f) { return new Request(f, { cache: "reload" }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE && k !== AUDIO_CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  // Recordings never change (their names come from the text), so keep them once fetched, in
  // their own cache that survives app updates, and play them offline after the first time.
  if (new URL(e.request.url).pathname.indexOf("/audio/") >= 0) {
    e.respondWith(caches.open(AUDIO_CACHE).then(function (c) {
      return c.match(e.request).then(function (hit) {
        return hit || fetch(e.request).then(function (res) { if (res.ok && res.status === 200) c.put(e.request, res.clone()); return res; });
      });
    }));
    return;
  }
  // Everything else: the newest copy from the network, so an update shows at once;
  // the saved copy when offline.
  e.respondWith(caches.open(CACHE).then(function (c) {
    return fetch(e.request, { cache: "no-cache" }).then(function (res) { if (res.ok) c.put(e.request, res.clone()); return res; })
      .catch(function () { return c.match(e.request, { ignoreSearch: true }).then(function (hit) { return hit || Response.error(); }); });
  }));
});
