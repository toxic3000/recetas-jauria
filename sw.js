// Guarda la app en el teléfono para que abra sin internet. Versión 0245196eca
const CACHE='jauria-0245196eca',LECTOR='lector-tesseract-7',OIDO='oido-whisper-base-2',LIBC='libs-0283fd3b',BASE=["./", "index.html", "manifest.webmanifest", "icono-180.png", "icono-192.png", "icono-512.png", "icono-mask.png"],LIBS=["lib/mammoth/1.6.0/mammoth.browser.min.js", "lib/pdf.js/3.11.174/pdf.min.js", "lib/pdf.js/3.11.174/pdf.worker.min.js", "lib/jspdf/4.2.1/jspdf.umd.min.js"];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(BASE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(k=>k!==CACHE&&k!==LECTOR&&k!==OIDO&&k!==LIBC&&k!=='compartido').map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
// lo que solo sirve para archivos y PDF se guarda después de abrir, y no se vuelve a bajar con cada versión
self.addEventListener('message',e=>{if(e.data==='libs')e.waitUntil(caches.open(LIBC).then(async c=>{for(const u of LIBS)if(!await c.match(u))await c.add(u).catch(()=>{})}))});
// «Compartir» desde otra app: lo que mandan se guarda un momento y la app lo abre
async function recibe(q){
  try{const f=await q.formData(),c=await caches.open('compartido'),t=[f.get('text'),f.get('url')].filter(x=>typeof x==='string'&&x).join('\n')||f.get('title')||'';for(const k of await c.keys())await c.delete(k);
    if(t)await c.put('compartido/texto',new Response(t));let n=0;for(const a of f.getAll('archivos').slice(0,6))if(a&&a.size)await c.put('compartido/'+(n++)+'-'+(a.name||'archivo').replace(/[^\w.-]+/g,'_').slice(-40),new Response(a,{headers:{'Content-Type':a.type}}))}catch{}
  return Response.redirect('./?compartido=1',303);
}
self.addEventListener('fetch',e=>{
  if(e.request.method==='POST'&&new URL(e.request.url).origin===location.origin&&new URL(e.request.url).pathname.endsWith('/compartir'))return e.respondWith(recibe(e.request));
  const q=e.request;if(q.method!=='GET'||new URL(q.url).origin!==location.origin)return;
  // los precios siempre se piden a internet; la app guarda los suyos aparte
  if(new URL(q.url).pathname.endsWith('/precios.json'))return;
  // primero lo guardado (abre al instante y sin internet); si hay internet, se actualiza para la próxima
  // el lector de fotos va aparte: pesa mucho y no cambia con cada versión, así sigue sirviendo sin internet
  e.respondWith(caches.open(q.url.includes('/lib/tesseract/')?LECTOR:q.url.includes('/lib/voz/')?OIDO:q.url.includes('/lib/')?LIBC:CACHE).then(async c=>{
    const ya=await c.match(q,{ignoreSearch:true})||(q.mode==='navigate'?await c.match('index.html'):null);
    const red=fetch(q).then(r=>{const t=r.headers.get('etag');if(r.ok&&!(ya&&t&&t===ya.headers.get('etag')))c.put(q.mode==='navigate'?'./':q,r.clone());return r}).catch(()=>null);
    return ya||await red||new Response('Sin internet',{status:503});
  }));
});
