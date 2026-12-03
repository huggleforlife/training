const CACHE = 'training-60-65-v4-7-0';
const ROOT = self.registration.scope;
const SHELL = new URL('index.html',ROOT).href;
const REQUIRED = ['index.html','manifest.webmanifest','training.css','legacy.js','catalog.js','training.js','poses.js','app.js'];
const ICONS = ['icon-180.png','icon-192.png','icon-512.png'];

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(REQUIRED.map(path => new Request(new URL(path,ROOT),{cache:'reload'})));
  await Promise.allSettled(ICONS.map(async path => {
    const url = new URL(path,ROOT).href;
    const existing = await caches.match(url);
    if (existing) await cache.put(url,existing);
    else await cache.add(new Request(url,{cache:'reload'}));
  }));
})()));

self.addEventListener('message', event => {
  if (event.data?.type === 'ACTIVATE') event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys();
  await Promise.all(names.filter(name => name.startsWith('training-60-65-') && name !== CACHE).map(name => caches.delete(name)));
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(ROOT)) return;
  const url = new URL(request.url);
  const path = url.href.slice(ROOT.length).split(/[?#]/)[0];
  if (request.mode === 'navigate' && (path === '' || path === 'index.html')) {
    event.respondWith(caches.open(CACHE).then(async cache => await cache.match(SHELL) || fetch(request)));
  } else if (REQUIRED.includes(path) || ICONS.includes(path)) {
    event.respondWith(caches.open(CACHE).then(async cache => await cache.match(url.href) || fetch(request)));
  }
});
