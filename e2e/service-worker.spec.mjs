import { expect, test } from '@playwright/test';

/**
 * What the service worker keeps is what a returning visitor is served offline,
 * so its two rules deserve a browser test of their own:
 *
 *  - only a successful navigation may become the cached copy of a page, or a 404
 *    is later served as if it were the page itself;
 *  - a page is keyed by its path alone, or every cache-busting query string adds
 *    another cache entry for the same page.
 *
 * js/pwa.js deliberately skips registration on 127.0.0.1, so the test registers
 * the worker itself: the rules under test live in sw.js, whoever registers it.
 */

const CACHE_PREFIX = 'sokeriquest-';

/** This app's shell cache entries, as { path, search }. */
function readCache(page) {
  return page.evaluate(async (prefix) => {
    const entries = [];
    for (const key of (await caches.keys()).filter((name) => name.startsWith(prefix))) {
      const cache = await caches.open(key);
      for (const request of await cache.keys()) {
        const url = new URL(request.url);
        entries.push({ cache: key, path: url.pathname, search: url.search });
      }
    }
    return entries;
  }, CACHE_PREFIX);
}

/** Loads the shell and waits until the worker controls the page. */
async function activateWorker(page) {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('./sw.js');
    await navigator.serviceWorker.ready;
  });
  // skipWaiting + clients.claim hand this page a controller without a reload
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
}

test('a 404 is never cached as the offline copy of a route', async ({ page }) => {
  await activateWorker(page);

  const missing = `/never-a-page-${Date.now().toString(36)}.html`;
  const response = await page.goto(missing);
  expect(response?.status()).toBe(404);

  // a page outside the precache is stored on navigation; once this one is there,
  // the 404 response above has been handled as well and had its chance to be kept
  await page.goto('/worksheets/dawn.html?from=service-worker-test');
  await expect
    .poll(async () => (await readCache(page)).some((entry) => entry.path === '/worksheets/dawn.html'))
    .toBe(true);

  const cached = await readCache(page);
  expect(cached.filter((entry) => entry.path === missing)).toEqual([]);
  // and the fix must not stop real pages being cached: the shell is still there
  expect(cached.some((entry) => entry.path === '/')).toBe(true);
});

test('a cache-busting query string does not duplicate the page key', async ({ page }) => {
  await activateWorker(page);

  await page.goto('/game.html?from=first-visit');
  await page.goto('/game.html?from=second-visit');
  await expect
    .poll(async () => (await readCache(page)).filter((entry) => entry.path === '/game.html').length)
    .toBe(1);

  const cached = await readCache(page);
  expect(cached.filter((entry) => entry.path === '/game.html').map((entry) => entry.search)).toEqual(['']);
  // nothing in the shell cache is keyed with a query string
  expect(cached.filter((entry) => entry.search !== '')).toEqual([]);
});
