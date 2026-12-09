/* TGeo service worker — ใช้งานออฟไลน์ */
var V = 'tgeo-physical-2026.12.09c3', SHELL = ['./', 'index.html', 'css/app.css', 'js/config.js', 'js/api.js', 'js/app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(V).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('tgeo-physical-') === 0 && k !== V; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
function put(req, res) { if (res && (res.ok || res.type === 'opaque')) { var c = res.clone(); caches.open(V).then(function (ca) { ca.put(req, c); }); } return res; }
self.addEventListener('fetch', function (e) {
  var r = e.request; if (r.method !== 'GET') return;
  var u = new URL(r.url);
  if (/script\.google(usercontent)?\.com/.test(u.host)) return;
  var same = u.origin === location.origin, stat = same && /\/(img|demo)\//.test(u.pathname) || /fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com/.test(u.host);
  if (stat) { e.respondWith(caches.match(r, { ignoreSearch: same }).then(function (m) { return m || fetch(r).then(function (res) { return put(r, res); }); })); return; }
  if (!same) return;
  e.respondWith(fetch(r).then(function (res) { return put(r, res); }, function () {
    return caches.match(r, { ignoreSearch: true }).then(function (m) { return m || (r.mode === 'navigate' ? caches.match('index.html') : Response.error()); });
  }));
});
