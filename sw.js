/* Offline shell. Pages go network-first so a new version is picked up at once;
   everything else is cache-first because the assets are content-stable. */

// bump on release: the cache name is the version
const CACHE = 'sokeriquest-v34';

// A page is cached under its path alone: cache-busting query strings (?v=2,
// ?shared=1) must not create separate entries for the same page.
const pageKey = (req) => {
  const url = new URL(req.url);
  url.search = '';
  url.hash = '';
  return url.href;
};

const SHELL = [
  './',
  './index.html',
  './game.html',
  './trainer.html',
  './accuracy.html',
  './privacy.html',
  './css/style.css',
  './css/landing.css',
  './manifest.webmanifest',
  './icon.svg',
  './js/main.js',
  './js/ui.js',
  './js/game.js',
  './js/model.js',
  './js/data.js',
  './js/scenarios-extra.js',
  './js/daily.js',
  './js/week.js',
  './js/cgm.js',
  './js/chart.js',
  './js/review.js',
  './js/reference.js',
  './js/share.js',
  './js/metrics.js', './js/lessons.js', './js/careless.js', './js/variants.js', './js/uncertainty.js', './js/blind.js', './js/carbs.js', './js/skills.js', './js/protocol.js',
  './js/difficulty.js',
  './js/history.js',
  './js/resume.js',
  './js/agp.js',
  './js/quiz.js',
  './js/counterfactual.js',
  './js/trainer.js',
  './js/pwa.js',
  './js/landing.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** True for the app code: the unhashed scripts and stylesheets in SHELL. */
const codePath = (req) => {
  const { pathname } = new URL(req.url);
  return pathname.includes('/js/') || pathname.includes('/css/');
};

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // Only a real page may become the offline copy for this route: a 404
          // or an error page served later from the cache would look like the page.
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(pageKey(req), copy));
          }
          return res;
        })
        .catch(() => caches.match(pageKey(req)).then((hit) => hit || caches.match('./game.html'))),
    );
    return;
  }

  // The scripts and stylesheets are not fingerprinted, so a cached copy would
  // run one release behind the HTML that asks for it. They are fetched fresh on
  // every load and only read from the cache when the network is gone.
  if (codePath(req)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || Response.error())),
    );
    return;
  }

  // stale-while-revalidate: instant from cache, refreshed in the background, so a
  // release lands on the next load without leaving anyone on old code forever
  event.respondWith(
    caches.match(req).then((hit) => {
      const fresh = fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || fresh;
    }),
  );
});
