// ==========================================
// CLASSE UNIQUE — SERVICE WORKER (sw.js)
// Compatible GitHub Pages & Firebase (classe_data)
// ==========================================

const CACHE_NAME = 'classe-unique-v4';
const ASSETS_LOCAUX = [
    './',
    './index.html',
    './style.css',
    './script.js'
];

// Installation : mise en cache initiale des fichiers statiques
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(ASSETS_LOCAUX))
            .then(() => self.skipWaiting())
    );
});

// Activation : suppression des anciens caches pour éviter les blocages
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys
                    .filter((key) => key !== CACHE_NAME)
                    .map((key) => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

// Interception des requêtes :
// - Requêtes externes / Firebase : réseau direct (jamais en cache)
// - Fichiers locaux : Network-first (toujours à jour en ligne, secours hors ligne)
self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);

    // Laisse passer Firebase, Google Fonts/SDK et toute API externe sans cache
    if (
        url.origin !== self.location.origin ||
        url.hostname.includes('firebase') ||
        url.hostname.includes('googleapis.com') ||
        url.hostname.includes('gstatic.com')
    ) {
        return;
    }

    event.respondWith(
        fetch(req)
            .then((response) => {
                if (response && response.status === 200) {
                    const clone = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
                }
                return response;
            })
            .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
    );
});
