const key='holestats-v3'
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(['./','index.html','app.js','style.css','model.js','catalog.js','campos-es.json','icons.js','chart.js','excel.js','192.png','512.png','manifest.webmanifest','golf.svg','500.woff2','700.woff2','800.woff2','licenses.txt'])).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('holestats-')&&k!==key).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET')e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request)))
})
