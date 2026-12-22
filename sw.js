// Guarda la app en el teléfono para que abra sin internet. Versión f997dcdf96
const CACHE='jauria-f997dcdf96',LECTOR='lector-tesseract-7',OIDO='oido-whisper-base-2',BASE=["./", "index.html", "manifest.webmanifest", "icono-180.png", "icono-192.png", "icono-512.png", "icono-mask.png"],LIBS=["lib/mammoth/1.6.0/mammoth.browser.min.js", "lib/pdf.js/3.11.174/pdf.min.js", "lib/pdf.js/3.11.174/pdf.worker.min.js", "lib/jspdf/4.2.1/jspdf.umd.min.js"];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(BASE.map(u=>new Request(u,{cache:'reload'}))).then(()=>c.addAll(LIBS).catch(()=>{}))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(k=>k!==CACHE&&k!==LECTOR&&k!==OIDO).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const q=e.request;if(q.method!=='GET'||new URL(q.url).origin!==location.origin)return;
  // los precios siempre se piden a internet; la app guarda los suyos aparte
  if(new URL(q.url).pathname.endsWith('/precios.json'))return;
  // primero lo guardado (abre al instante y sin internet); si hay internet, se actualiza para la próxima
  // el lector de fotos va aparte: pesa mucho y no cambia con cada versión, así sigue sirviendo sin internet
  e.respondWith(caches.open(q.url.includes('/lib/tesseract/')?LECTOR:q.url.includes('/lib/voz/')?OIDO:CACHE).then(async c=>{
    const ya=await c.match(q,{ignoreSearch:true})||(q.mode==='navigate'?await c.match('index.html'):null);
    const red=fetch(q).then(r=>{if(r.ok)c.put(q,r.clone());return r}).catch(()=>null);
    return ya||await red||new Response('Sin internet',{status:503});
  }));
});
