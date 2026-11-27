const CACHE = 'training-60-65-v3-0-2';
const ASSETS = ['./','./index.html','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => Promise.all(ASSETS.map(a=>c.add(new Request(a,{cache:'reload'}))))).then(()=>self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('training-60-65-') && k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch', e => {
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
 if(e.request.mode==='navigate'){
 e.respondWith(fetch(e.request,{cache:'no-store'}).then(async r=>{if(r.ok){try{await (await caches.open(CACHE)).put('./index.html',r.clone())}catch(_){}return r}return (await caches.match('./index.html'))||r}).catch(async()=> (await caches.match('./index.html'))||Response.error()));return;
 }
 e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});