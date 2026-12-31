const CACHE_NAME = 'kampus-patileri-v74.0';
const TRUSTED_CACHE_HOSTS = new Set([
  self.location.hostname,
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'cdnjs.cloudflare.com',
  'unpkg.com',
  'tile.openstreetmap.org'
]);
const urlsToCache = [
  './',
  './index.html',
  './theme-init.js',
  './style.css',
  './cats-data.js',
  './feeding-guide-data.js',
  './buhay-data.js',
  './main.js',
  './manifest.json',
  './icon-logo.png'
];

self.addEventListener('install', event => {
  self.skipWaiting(); // Yeni versiyonu beklemeden hemen kur
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(urlsToCache))
  );
});

// Eski Önbellekleri Temizle
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(
        names.filter(name => name !== CACHE_NAME).map(name => caches.delete(name))
      ))
      .then(() => self.clients.claim()) // Kontrolü anında ele al
  );
});

// NETWORK FIRST (Önce İnternet, Çalışmazsa Önbellek)
self.addEventListener('fetch', event => {
  const request = event.request;

  // Yalnızca http(s) GET istekleri ve güvenilir kaynaklar önbelleğe alınabilir
  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') return;
  if (request.method !== 'GET' || !request.url.startsWith('http')) return;
  let reqHost = '';
  try { reqHost = new URL(request.url).hostname; } catch { return; }
  const canCache = TRUSTED_CACHE_HOSTS.has(reqHost) || reqHost.endsWith('.tile.openstreetmap.org');
  // Güvenilir önbellek listesi dışındaki 3. parti isteklere müdahale etme
  if (!canCache) return;

  event.respondWith(
    fetch(request)
      .then(response => {
        if (canCache && response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(async () => {
        // İnternet yoksa önbellekten sun (?v=... sorgu parametresini yok say)
        const cached = await caches.match(request, { ignoreSearch: true });
        if (cached) return cached;
        if (request.mode === 'navigate') {
          const page = await caches.match('./index.html');
          if (page) return page;
        }
        return Response.error();
      })
  );
});
