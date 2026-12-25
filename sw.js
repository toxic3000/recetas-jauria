const HUELLA='02745c4dbf956824bb65b807151abfc11ec19276ae20ad1a619115a48c79ce1a';
// Guarda la app en el teléfono para que abra sin internet. Versión 1f7d1247cf
const CACHE='jauria-1f7d1247cf',LECTOR='lector-tesseract-7',OIDO='oido-whisper-base-2',LIBC='libs-0283fd3b',BASE=["./", "index.html", "manifest.webmanifest", "icono-32.png", "icono-180.png", "icono-192.png"],LIBS=["lib/mammoth/1.6.0/mammoth.browser.min.js", "lib/pdf.js/3.11.174/pdf.min.js", "lib/pdf.js/3.11.174/pdf.worker.min.js", "lib/jspdf/4.2.1/jspdf.umd.min.js"];
const esApp=async r=>r.ok&&(t=>t.includes('recetas-jauria')&&t.trimEnd().endsWith('</html>'))(await r.clone().text());
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(async c=>{
  // primero la copia que el teléfono acaba de bajar al abrir, sin pedir nada a internet; si no está o no es exactamente esta versión, se baja
  const trae=async o=>{const r=await fetch(new Request('./',o));if(!await esApp(r))throw Error('no es la app');
    if([...new Uint8Array(await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('')!==HUELLA)throw Error('todavía no llega esta versión');return r}; // se intenta otra vez después
  const r=await trae({cache:'only-if-cached',mode:'same-origin'}).catch(()=>trae({cache:'reload'}));
  await c.addAll(BASE.filter(u=>u!=='./'&&u!=='index.html').map(u=>new Request(u,{cache:'no-cache'})));await c.put('./',r);
}).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(k=>k!==CACHE&&k!==LECTOR&&k!==OIDO&&k!==LIBC&&k!=='compartido').map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
// lo que solo sirve para archivos y PDF se guarda después de abrir, y no se vuelve a bajar con cada versión.
// La primera vez solo lo de hacer PDF; los lectores de Word y PDF, desde la segunda vez que abre o al usarlos
self.addEventListener('message',e=>{if(e.data==='libs'||e.data==='pdf')e.waitUntil(caches.open(LIBC).then(async c=>{for(const u of e.data==='pdf'?LIBS.filter(x=>x.includes('/jspdf/')):LIBS)if(!await c.match(u))await c.add(u).catch(()=>{})}))});
// «Compartir» desde otra app: lo que mandan se guarda un momento y la app lo abre
async function recibe(q){
  try{const f=await q.formData(),c=await caches.open('compartido'),t=[f.get('text'),f.get('url')].filter(x=>typeof x==='string'&&x).join('\n')||f.get('title')||'';for(const k of await c.keys())await c.delete(k);
    if(t)await c.put('compartido/texto',new Response(t));let n=0;for(const a of f.getAll('archivos').slice(0,13))if(a&&a.size)await c.put('compartido/'+(n++)+'-'+(a.name||'archivo').replace(/[^\w.-]+/g,'_').slice(-40),new Response(a,{headers:{'Content-Type':a.type}}))}catch{}
  return Response.redirect('./?compartido=1',303);
}
self.addEventListener('fetch',e=>{
  if(e.request.method==='POST'&&new URL(e.request.url).origin===location.origin&&new URL(e.request.url).pathname.endsWith('/compartir'))return e.respondWith(recibe(e.request));
  const q=e.request;if(q.method!=='GET'||new URL(q.url).origin!==location.origin)return;
  // los precios siempre se piden a internet; la app guarda los suyos aparte
  if(new URL(q.url).pathname.endsWith('/precios.json'))return;
  // primero lo guardado: abre al instante y sin internet
  // el lector de fotos va aparte: pesa mucho y no cambia con cada versión, así sigue sirviendo sin internet
  e.respondWith(caches.open(q.url.includes('/lib/tesseract/')?LECTOR:q.url.includes('/lib/voz/')?OIDO:q.url.includes('/lib/')?LIBC:CACHE).then(async c=>{
    if(q.cache==='reload'){const f=await fetch(q).catch(()=>null);if(f)return f} // «Arreglar» pide la app de verdad
    const nav=q.mode==='navigate'||/\/(index\.html)?$/.test(new URL(q.url).pathname),ya=await c.match(nav?'./':q,{ignoreSearch:true});
    if(ya)return ya; // lo nuevo llega completo con cada versión (install); aquí no se gasta internet
    const r=await fetch(q).catch(()=>null);
    if(r&&r.ok&&(!nav||await esApp(r))){const k=r.clone();e.waitUntil(c.put(nav?'./':q,k).catch(()=>{}))}
    return r||new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><p style="font:22px system-ui;padding:40px 24px">Ahora no hay internet y el recetario todavía no estaba guardado en este teléfono. Conéctese y ábralo otra vez; sus recetas no se borran.</p>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}});
  }));
});
