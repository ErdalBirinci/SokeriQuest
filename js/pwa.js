/* Install and offline support. A service worker needs http(s): opening the files
   directly from disk still works, it just has no offline cache. */

const DEV_HOSTS = ['127.0.0.1', 'localhost'];

if ('serviceWorker' in navigator && location.protocol.startsWith('http')
  && !DEV_HOSTS.includes(location.hostname)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* offline support is optional; the game runs without it */
    });
  });
}
