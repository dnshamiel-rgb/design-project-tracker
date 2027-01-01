/* Keeps the Kit page itself available without internet. Covers only /kit/, never the tracker. */
const C="kit-1",F=["./","store.js","qrcode.js","pdf.js","pdf.worker.js"];
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("kit-")&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||!u.href.startsWith(self.registration.scope)||u.pathname.endsWith("ping.txt"))return;
 // other apps on this address can clear the shared cache, so opening the Kit online puts back anything missing
 if(e.request.mode==="navigate")e.waitUntil(caches.open(C).then(async c=>{for(const f of F)if(!await c.match(f))await c.add(f).catch(()=>{})}));
 e.respondWith(caches.open(C).then(async c=>{const hit=await c.match(e.request,{ignoreSearch:true}),net=fetch(e.request).then(r=>{if(r.ok)c.put(u.origin+u.pathname,r.clone());return r});if(hit){e.waitUntil(net.catch(()=>{}));return hit}return net}))});
