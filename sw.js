// Cache only public app files. Records, credentials and AI answers stay out of Cache Storage.
const cacheName='winter-arc-shell-v1'
const files=['/','/app.js','/core.js','/art.js','/style.css','/manifest.webmanifest','/arc-192.png','/arc-512.png','/arc-180.png']
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files)))
})
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('winter-arc-shell-')&&k!==cacheName).map(k=>caches.delete(k)))))
})
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(event.request.method!=='GET'||url.origin!==location.origin||!files.includes(url.pathname))return
 event.respondWith(fetch(event.request).catch(()=>caches.match(url.pathname)))
})
