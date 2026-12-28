// MATE Chess Game : rend le jeu installable et jouable sans Internet (PWA).
// v40-20261228204938 est remplacé à chaque Build : chaque version du jeu a sa propre réserve de fichiers,
// et l'ancienne est effacée. Avec Internet, la page vient toujours du site : jamais d'ancienne version.
var CACHE = "mate-chess-v40-20261228204938";
var V = "?v=v40-20261228204938";
var PAGE = "index.html";
// Fichiers du jeu : leur adresse change à chaque Build (?v=...).
var GAME = [
  "Build/travail-web.loader.js" + V,
  "Build/travail-web.data.unityweb" + V,
  "Build/travail-web.framework.js.unityweb" + V,
  "Build/travail-web.wasm.unityweb" + V
];
// Fichiers dont l'adresse ne change pas : toujours redemandés au site pendant l'installation.
var FIXED = [
  PAGE,
  "manifest.webmanifest",
  "icons/icone-192.png",
  "icons/icone-512.png",
  "stockfish/stockfish-19-lite-single.js",
  "stockfish/stockfish-19-lite-single.wasm"
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    // Tout ou rien : si un fichier manque, l'ancienne version reste en place.
    return c.addAll(FIXED.map(function (u) { return new Request(u, { cache: "reload" }); }))
      .then(function () { return c.addAll(GAME); });
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) {
      if (k.indexOf("mate-chess-") === 0 && k !== CACHE) return caches.delete(k);
    }));
  }).then(function () { return self.clients.claim(); }));
});

function cached(req) {
  return caches.open(CACHE).then(function (c) { return c.match(req); });
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return; // jeu en ligne : direct
  if (req.mode === "navigate") {
    // La page : d'abord le site (4 secondes au plus), sinon la réserve.
    e.respondWith(new Promise(function (resolve, reject) {
      var done = false;
      function useCache(err) {
        if (done) return;
        cached(PAGE).then(function (r) {
          if (r && !done) { done = true; resolve(r); }
          else if (!r && err && !done) { done = true; reject(err); }
        });
      }
      var timer = setTimeout(function () { useCache(null); }, 4000);
      fetch(req.url, { cache: "no-cache", credentials: "same-origin" }).then(function (r) {
        clearTimeout(timer);
        if (!r.ok) { cached(PAGE).then(function (c) { if (!done) { done = true; resolve(c || r); } }); return; }
        if (!done) { done = true; resolve(r); }
      }).catch(function (err) { clearTimeout(timer); useCache(err); });
    }));
    return;
  }
  e.respondWith(cached(req).then(function (r) { return r || fetch(req); }));
});
