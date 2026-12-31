/* v0.6: public, same-origin app shell only. Never cache user photography. */
const CACHE='sekai-no-ima-static-v06';
const SHELL=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
const root=new URL('./',self.registration.scope);
const allowed=new Set(SHELL.map(p=>new URL(p,root).href));
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(p=>new Request(new URL(p,root),{cache:'reload'})))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('sekai-no-ima-static-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET'||!allowed.has(req.url))return;
 e.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  try{const response=await fetch(req);if(response.ok)await cache.put(req,response.clone()).catch(()=>{});return response;}
  catch{const cached=await cache.match(req);return cached||Response.error();}
 })());
});
