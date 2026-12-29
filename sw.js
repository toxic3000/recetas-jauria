const HUELLA='ca3537dfbca1c3d537f53287aeaa9268b654bedefd58922ad4708c4f56eedc71';
// Guarda la app en el teléfono para que abra sin internet. Versión f5a20aeea9
const CACHE='jauria-f5a20aeea9',LECTOR='lector-tesseract-7',OIDO='oido-whisper-base-2',LIBC='libs-0283fd3b',BASE=["./", "index.html", "manifest.webmanifest", "icono-32.png", "icono-180.png", "icono-192.png"],LIBS=["lib/mammoth/1.6.0/mammoth.browser.min.js", "lib/pdf.js/3.11.174/pdf.min.js", "lib/pdf.js/3.11.174/pdf.worker.min.js", "lib/jspdf/4.2.1/jspdf.umd.min.js"];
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
// «Compartir» desde otra app: lo que mandan espera aquí y la app pregunta antes de abrirlo.
// Cualquier página puede mandar algo a esta entrada y no hay forma segura de saber cuál fue: por eso cada envío va en su propio apartado, no borra a los que esperan y nada se guarda sin permiso
const ESPERAN=6;
async function recibe(q){
  let como='1';
  try{const f=await q.formData(),c=await caches.open('compartido'),t=[f.get('text'),f.get('url')].filter(x=>typeof x==='string'&&x).join('\n')||f.get('title')||'',fs=f.getAll('archivos').slice(0,13).filter(a=>a&&a.size);
    const hay=new Set((await c.keys()).filter(k=>!/\/compartido\/u[\w-]+\//.test(new URL(k.url).pathname)).map(k=>(new URL(k.url).pathname.match(/\/compartido\/(e[\w-]+)\//)||[])[1]||''));
    // con la fila llena, lo último que llegó tiene un lugar aparte: así lo que usted acaba de mandar no se pierde. Solo cede ese lugar a otro más nuevo
    let l='compartido/e';if(hay.size>=ESPERAN){como='lleno';l='compartido/u';for(const k of await c.keys())if(/\/compartido\/u[\w-]+\//.test(new URL(k.url).pathname))await c.delete(k)}
    {l+=Date.now()+'-'+Math.random().toString(36).slice(2,8)+'/';
      if(t)await c.put(l+'texto',new Response(t));let n=0;for(const a of fs)await c.put(l+(n++)+'-'+(a.name||'archivo').replace(/[^\w.-]+/g,'_').slice(-40),new Response(a,{headers:{'Content-Type':a.type}}))}}catch{}
  return Response.redirect('./?compartido='+como,303);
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
