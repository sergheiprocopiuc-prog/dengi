// Кэш оболочки приложения — чтобы открывалось мгновенно, даже без сети
const CACHE = 'dengi-v158';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png','./logo.png','./fonts/manrope-cyrillic-wght-normal.woff2','./fonts/manrope-latin-wght-normal.woff2','./fonts/wix-madefor-text-cyrillic-wght-normal.woff2','./fonts/wix-madefor-text-latin-wght-normal.woff2','./fonts/wix-madefor-display-cyrillic-wght-normal.woff2','./fonts/wix-madefor-display-latin-wght-normal.woff2','./img/orb2.webp','./img/hive2.jpg','./fonts/playfair-display-cyrillic-500-italic.woff2','./img/3d/wallet.webp','./img/3d/pie.webp','./img/3d/calendar.webp','./img/3d/piggy.webp','./img/3d/swap.webp','./img/3d/globe.webp','./img/3d/bulb.webp','./img/3d/shield.webp','./img/3d/gear.webp','./img/3d/rings.webp','./img/3d/mic.webp','./img/3d/receipt.webp','./img/3d/notebook.webp','./img/3d/support.webp','./img/3d/advisor.webp','./img/mark.webp','./img/appicon.webp','./favicon.png','./img/hive.mp4','./img/hive.jpg','./img/tex.jpg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (/\/img\/(onb\/.+|orb2|hive2)\.mp4$/.test(new URL(req.url).pathname)) return;   // ролики знакомства — напрямую из сети (Safari просит их кусками)
  const isPage = req.mode === 'navigate' || /\/(index\.html)?(\?.*)?$/.test(new URL(req.url).pathname + new URL(req.url).search);
  if (isPage) {
    // страница — сначала из сети (свежая версия сразу), без сети — из кэша
    e.respondWith(fetch(req.url, { cache: 'no-store', credentials: 'same-origin' }).then(r => { if (r.ok) caches.open(CACHE).then(c => c.put('./index.html', r.clone())); return r; })
      .catch(() => caches.match('./index.html', { ignoreSearch: true }).then(r => r || caches.match('./', { ignoreSearch: true }))));
    return;
  }
  // картинки, шрифты — сразу из кэша, в фоне обновляем
  e.respondWith(caches.open(CACHE).then(async c => {
    const cached = await c.match(req, { ignoreSearch: true });
    const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => cached);
    return cached || net;
  }));
});

// Уведомления: комментарий советника приходит баннером. Открытому приложению тоже передаём — чтобы сразу показать в ленте
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { try { d = { b: e.data.text() }; } catch (__) { } }
  const title = d.t || 'Sota';
  const opts = { body: d.b || 'Новое сообщение от советника', tag: d.tag || 'sota', icon: './icon-192.png', badge: './icon-192.png', data: { u: d.u || './?open=adv' }, timestamp: Date.now() };
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(cl => { cl.forEach(c => { try { c.postMessage({ type: 'push', d: d }); } catch (_) { } }); })
    .catch(() => { })
    .then(() => self.registration.showNotification(title, opts)));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.u) || './?open=adv', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cl => {
    for (const c of cl) { if ('focus' in c) { try { c.postMessage({ type: 'openAdv' }); } catch (_) { } return c.focus(); } }
    return self.clients.openWindow ? self.clients.openWindow(url) : null;
  }));
});
