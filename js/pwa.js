/* Install and offline support. A service worker needs http(s): opening the files
   directly from disk still works, it just has no offline cache. */

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* offline support is optional; the game runs without it */
    });
  });
}
