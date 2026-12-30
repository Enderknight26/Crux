/* Home-screen app: only does anything when Crux is on a web page, not opened from a folder. */
(function (root) {
  'use strict';
  const C = root.Crux, web = /^https?:$/.test(location.protocol), ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), home = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  C.install = {
    home, ios,
    tip: () => !web || home || !(ios || /Android/.test(ua)) ? '' : `<div class="card"><h3>Put Crux on your home screen first</h3><p class="small" style="margin:0">${ios ? 'Tap the Share button in Safari, then <b>Add to Home Screen</b>. Always open it from there, because the home-screen app keeps its own progress.' : 'Open your browser’s menu, then tap <b>Add to Home screen</b> or <b>Install app</b>.'}</p></div>`
  };
  if (!web) return;
  const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.appendChild(l);
  if ('serviceWorker' in navigator && root.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (home && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})(window);
