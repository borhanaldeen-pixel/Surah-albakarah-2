/* غيّر رقم النسخة عند تعديل أي ملف */
const V = 'bq-v1';
const T = ['Alafasy_128kbps', 'Husary_64kbps', 'Minshawy_Murattal_128kbps', 'Abdul_Basit_Murattal_64kbps'];
const FILES = ['./', 'index.html', 'home.html', 'reader.html', 'manifest.json', 'css/style.css',
  'js/storage.js', 'js/app.js', 'js/reader.js', 'js/audio.js', 'js/home.js',
  'data/baqarah.json', 'data/tafsir-muyassar.json', 'data/tafsir-saadi.json', ...T.map(t => `data/timing/${t}.json`),
  'fonts/hafs.18.woff2', 'fonts/hafs.18.ttf', 'images/banner.svg', 'images/frame.svg', 'images/icon-192.png', 'images/icon-512.png', 'images/icon-maskable.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(x => x !== V && x !== 'bq-audio').map(x => caches.delete(x)))).then(() => self.clients.claim())));

async function audio(req) {
  const hit = await (await caches.open('bq-audio')).match(req.url);
  if (!hit) return fetch(req);
  const m = /bytes=(\d+)-(\d*)/.exec(req.headers.get('range') || '');
  if (!m) return hit;
  const buf = await hit.arrayBuffer(), a = +m[1], b = m[2] ? +m[2] : buf.byteLength - 1;
  return new Response(buf.slice(a, b + 1), { status: 206, headers: { 'Content-Type': 'audio/mpeg', 'Content-Range': `bytes ${a}-${b}/${buf.byteLength}`, 'Content-Length': b - a + 1 } });
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.pathname.endsWith('.mp3')) return e.respondWith(audio(e.request));
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.openWindow('reader.html')); });
