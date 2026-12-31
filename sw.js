importScripts('versione.js');
// Il nome inizia con "diario-cibo-": le altre app sullo stesso sito non vengono toccate.
const PRE='diario-cibo-',NOME=PRE+VERSIONE;
const FILE=['./','index.html','versione.js','alimenti.js','nomi.js','piano.js','acqua.js','rullo.js','sync.js','off.js','app.js','manifest.webmanifest','lib/figtree.woff2','lib/zxing.js','lib/zxing_reader.wasm','icone/180.png','icone/192.png','icone/512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(NOME).then(c=>c.addAll(FILE.map(f=>new Request(f,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(K=>Promise.all(K.filter(k=>k.startsWith(PRE)&&k!==NOME).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data==='attiva')self.skipWaiting()});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(caches.open(NOME).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
