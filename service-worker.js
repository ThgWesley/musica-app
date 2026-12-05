const CACHE_NAME = 'musica-v11'; // subiu de v2 -> força atualizar quem já instalou a v2
const IMG_CACHE = 'musica-img-v1';
const ASSETS = [
    './',
    './index.html',
    './css/style.css',
    './js/storage.js',
    './js/api.js',
    './js/offline.js',
    './js/player.js',
    './js/ui.js',
    './js/app.js',
    './manifest.json',
    './icons/icon-192.png',
    './icons/icon-512.png'
];

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)));
    self.skipWaiting();
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(keys.filter(k => k !== CACHE_NAME && k !== IMG_CACHE).map(k => caches.delete(k)))
        )
    );
    self.clients.claim();
});

self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    // Capas (ytimg / i.ytimg): cache com stale-while-revalidate, limitado.
    // Áudio e API continuam direto pela rede — áudio é pesado demais pra cachear.
    if (url.hostname.includes('ytimg.com') || url.hostname.includes('ytimg')) {
        event.respondWith(
            caches.open(IMG_CACHE).then(async cache => {
                const hit = await cache.match(req);
                const net = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => hit);
                return hit || net;
            })
        );
        return;
    }
    if (url.origin !== location.origin) return;
    event.respondWith(caches.match(req).then(res => res || fetch(req)));
});
