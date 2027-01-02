const CACHE_NAME = 'classe-unique-v6';
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './style.css',
    './script.js',
    './manifest.json'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS_TO_CACHE))
    );
    self.skipWaiting();
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(
                keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
            )
        )
    );
    self.clients.claim();
});

self.addEventListener('fetch', event => {
    const req = event.request;
    const url = req.url || '';

    // Ne jamais mettre en cache Firebase ni les requêtes non-GET
    if (req.method !== 'GET' || url.includes('firebase') || url.includes('gstatic.com')) {
        return;
    }

    // Stratégie network-first pour toujours récupérer la dernière version
    event.respondWith(
        fetch(req)
            .then(networkResp => {
                if (networkResp && networkResp.status === 200) {
                    const copy = networkResp.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
                }
                return networkResp;
            })
            .catch(() => caches.match(req))
    );
});
