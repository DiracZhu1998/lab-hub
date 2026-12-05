/* Lab Hub service worker — offline shell only.
 *
 * Deliberate limits:
 *  - Only same-origin GET requests are touched. Sync traffic to the Cloudflare
 *    Worker is cross-origin and is never intercepted, never cached.
 *  - Nothing with a query string is cached.
 *  - No lab data ever passes through here. Data lives in the local data file
 *    and in localStorage, not in the HTTP cache.
 *  - Navigations are network-first, so a redeploy reaches people on their next
 *    online visit even if this file has not changed.
 */
var VERSION = 'labhub-20261205-104129';
var CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) { return c.addAll(CORE); }).catch(function () { })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === VERSION ? Promise.resolve() : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (e) {
  if (e.data === 'labhub:skip-waiting') self.skipWaiting();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (x) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.search) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put('./index.html', copy); }).catch(function () { });
        }
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (hit) {
          return hit || caches.match('./') || Response.error();
        });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) {
        fetch(req).then(function (res) {
          if (res && res.ok && res.type === 'basic') {
            caches.open(VERSION).then(function (c) { c.put(req, res); }).catch(function () { });
          }
        }).catch(function () { });
        return hit;
      }
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put(req, copy); }).catch(function () { });
        }
        return res;
      });
    })
  );
});
