/* Offline support: the app keeps working without internet once opened.
 * When you change any file, bump VERSION so phones pick up the new copy. */
const VERSION = 'dopamine-v7';
const CORE = [
  './',
  './index.html',
  './css/app.css',
  './css/play.css',
  './css/workout.css',
  './css/arcade.css',
  './css/blocks.css',
  './css/guess.css',
  './css/english.css',
  './css/farsi.css',
  './fonts/vazirmatn.woff2',
  './fonts/lalezar.ttf',
  './js/config.js',
  './js/app.js',
  './js/sudoku.js',
  './js/word-levels.js',
  './js/words.js',
  './js/moves.js',
  './js/beat.js',
  './js/workout.js',
  './js/fit.js',
  './js/sleep.js',
  './js/arcade.js',
  './js/blocks.js',
  './js/guess-words.js',
  './js/guess.js',
  './js/english-data.js',
  './js/english.js',
  './js/farsi-data.js',
  './js/farsi.js',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './media/mike/head.webp',
  './cal/workout-08.ics',
  './cal/workout-10.ics',
  './cal/workout-17.ics',
  './cal/workout-19.ics',
  './cal/sleep-2130.ics',
  './cal/sleep-2200.ics',
  './cal/sleep-2230.ics',
  './cal/sleep-2300.ics',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// iPhone asks for audio in pieces ("Range" requests); answer those from the cache too.
async function rangeFromCache(req, cached) {
  const buf = await cached.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
  const start = m && m[1] ? Number(m[1]) : 0;
  const end = m && m[2] ? Math.min(Number(m[2]), buf.byteLength - 1) : buf.byteLength - 1;
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': cached.headers.get('Content-Type') || 'audio/mp4',
      'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  if (req.headers.has('range')) {
    e.respondWith(caches.match(req.url).then((hit) => (hit ? rangeFromCache(req, hit) : fetch(req))));
    return;
  }

  // Serve from cache straight away; refresh the cache in the background when online.
  e.respondWith(
    caches.open(VERSION).then((cache) =>
      cache.match(req, { ignoreSearch: true }).then((hit) => {
        const fresh = fetch(req).then((res) => {
          if (res.ok) cache.put(req, res.clone());
          return res;
        }).catch(() => hit);
        return hit || fresh;
      })
    )
  );
});
