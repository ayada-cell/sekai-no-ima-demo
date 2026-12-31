/* v0.7: cache public app shell and the versioned detector assets only. Never cache photos. */
const CACHE='sekai-no-ima-static-v07';
const SHELL=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
const MODELS=['./privacy-worker-v07.js','./privacy-cv-v07.js','./privacy-front-v07.xml','./privacy-profile-v07.xml','./privacy-plate-v07.xml'];
const root=new URL('./',self.registration.scope);
const shellURLs=new Set(SHELL.map(p=>new URL(p,root).href));
const modelURLs=new Set(MODELS.map(p=>new URL(p,root).href));
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(p=>new Request(new URL(p,root),{cache:'reload'})))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('sekai-no-ima-static-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET'||(!shellURLs.has(req.url)&&!modelURLs.has(req.url)))return;
 e.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  if(modelURLs.has(req.url)){const existing=await cache.match(req);if(existing)return existing;}
  try{const response=await fetch(req);if(response.ok)await cache.put(req,response.clone()).catch(()=>{});return response;}
  catch{const cached=await cache.match(req);return cached||Response.error();}
 })());
});
