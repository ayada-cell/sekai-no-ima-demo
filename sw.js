/* 世界のいま v0.10. Cache only public, explicitly listed static assets. */
const BUILD=10;
const CACHE='sekai-no-ima-static-v10';
const MODEL_CACHE='sekai-no-ima-models-public';
const root=new URL('./',self.registration.scope);
const urlFor=p=>new URL(p,root).href;
const SHELL=['./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
const MODELS=['./privacy-worker-v07.js','./privacy-cv-v07.js','./privacy-front-v07.xml','./privacy-profile-v07.xml','./privacy-plate-v07.xml','./privacy-worker-v08.js','./privacy-lbp-v08.xml'];
const SHELL_URLS=new Set(SHELL.map(urlFor)),MODEL_URLS=new Set(MODELS.map(urlFor));
const indexURL=urlFor('./index.html'),rootURL=urlFor('./');
const MARKER='<meta name="app-build" content="'+BUILD+'">';
async function verifiedIndex(response){return response.ok&&(await response.clone().text()).includes(MARKER);}
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  const response=await fetch(new Request(indexURL,{cache:'reload'}));
  if(!await verifiedIndex(response))throw Error('page and worker versions differ');
  await cache.put(indexURL,response.clone());await cache.put(rootURL,response.clone());
  await cache.addAll(SHELL.map(p=>new Request(urlFor(p),{cache:'reload'})));
 })());
});
// Existing app pages decide when it is safe to switch workers.
self.addEventListener('message',event=>{if(event.data?.type==='ACTIVATE_UPDATE')event.waitUntil(self.skipWaiting());});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const target=await caches.open(MODEL_CACHE);
  const keys=await caches.keys();
  // Reuse the old public models without downloading them again.
  for(const key of keys){if(!key.startsWith('sekai-no-ima-static-')||key===CACHE)continue;try{const old=await caches.open(key);for(const url of MODEL_URLS){if(await target.match(url))continue;const cached=await old.match(url);if(cached)await target.put(url,cached);}}catch(e){}}
  await Promise.all(keys.filter(k=>k.startsWith('sekai-no-ima-static-')&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 const u=new URL(req.url);if(u.origin!==root.origin)return;
 // Version manifest and cache-busted verification requests are always network-only.
 if(u.pathname===new URL('./app-version.json',root).pathname||u.searchParams.has('release_check'))return;
 const navigation=req.mode==='navigate'&&(u.pathname===root.pathname||u.pathname===new URL('./index.html',root).pathname);
 if(navigation){event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const response=await fetch(req,{cache:'no-store'});if(response.ok){if(await verifiedIndex(response)){await cache.put(rootURL,response.clone()).catch(()=>{});await cache.put(indexURL,response.clone()).catch(()=>{});}return response;}throw Error('network page unavailable');}catch(e){return await cache.match(indexURL)||Response.error();}})());return;}
 if(MODEL_URLS.has(req.url)){event.respondWith((async()=>{const cache=await caches.open(MODEL_CACHE);const existing=await cache.match(req.url);if(existing)return existing;const response=await fetch(req);if(response.ok)await cache.put(req.url,response.clone()).catch(()=>{});return response;})());return;}
 if(SHELL_URLS.has(req.url)){event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const response=await fetch(req);if(response.ok)await cache.put(req.url,response.clone()).catch(()=>{});return response;}catch(e){return await cache.match(req.url)||Response.error();}})());}
});
