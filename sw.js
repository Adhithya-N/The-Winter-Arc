// Cache only public app files. Records, credentials and AI answers stay out of Cache Storage.
const cacheName='winter-arc-shell-v9'
const files=["/", "/app.js", "/core.js", "/art.js", "/legends.js", "/portraits.js", "/style.css", "/manifest.webmanifest", "/arc-192.png", "/arc-512.png", "/arc-180.png", "/portrait-rock-lee.jpg", "/portrait-itachi.jpg", "/portrait-naruto.jpg", "/portrait-hashirama.jpg", "/portrait-might-guy.jpg", "/portrait-madara.jpg", "/portrait-ali.jpg", "/portrait-goggins.jpg", "/portrait-dhoni.jpg", "/portrait-jordan.jpg", "/portrait-khabib.jpg", "/portrait-arnold.jpg", "/portrait-ratan-tata.jpg", "/portrait-thomas-shelby.jpg", "/portrait-vijay.jpg", "/portrait-rajinikanth.jpg", "/portrait-ajith.jpg", "/portrait-bruce-lee.jpg", "/portrait-mike-tyson.jpg", "/portrait-john-cena.jpg", "/portrait-ronaldo.jpg", "/portrait-kohli.jpg", "/portrait-messi.jpg", "/portrait-kakashi.jpg", "/portrait-levi.jpg", "/portrait-mikasa.jpg", "/portrait-eren.jpg", "/portrait-batman.jpg", "/portrait-john-wick.jpg"]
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
