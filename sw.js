/* Offline-Cache für die App-Dateien. Familiendaten werden NICHT hier gespeichert. */
const CACHE="essen-v22";
const SHELL=["./","index.html","sync.js","bon.js","uebungen.js","schaetzen.js","supabase.js","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==location.origin)return; // Supabase & Schriften: direkt ans Netz
  // Netz zuerst (damit Updates ankommen), sonst Cache
  // Bei schlechtem Empfang nach 3 s den gespeicherten Stand nehmen, das Netz aktualisiert den Cache im Hintergrund
  const cached=()=>caches.match(e.request,{ignoreSearch:true});
  const netz=fetch(e.request,{cache:"no-cache"}).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c))}return r});
  const frist=new Promise(res=>setTimeout(()=>cached().then(r=>{if(r)res(r)}),3000));
  e.respondWith(Promise.race([netz,frist]).catch(()=>cached().then(r=>r||caches.match("index.html"))));
  e.waitUntil(netz.catch(()=>{}));
});
