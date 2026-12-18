// El oído del recetario: escribe lo que se dijo, aquí en el teléfono (Whisper base), sin internet y sin mandar la voz a nadie.
// Solo usa el motor ONNX Runtime; lo demás de Whisper (oír, decidir cada palabra y escribirla) está aquí mismo.
import*as ort from'./ort.wasm.bundle.min.mjs';
const aqui=u=>new URL(u,import.meta.url).href,M='modelos/whisper-base/';
ort.env.wasm.wasmPaths={wasm:aqui('./ort-wasm-simd-threaded.wasm')};ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;

// ---- bajar (la primera vez) con aviso de cuánto va
const bajado={};
async function baja(f){
  const r=await fetch(aqui(f));if(!r.ok)throw Error('no se pudo bajar '+f);
  if(!r.body){const b=new Uint8Array(await r.arrayBuffer());bajado[f]=b.length;avisa();return b}
  const rd=r.body.getReader(),ps=[];let n=0;
  for(;;){const{done,value}=await rd.read();if(done)break;ps.push(value);n+=value.length;bajado[f]=n;avisa()}
  avisa(1);const b=new Uint8Array(n);let i=0;for(const p of ps){b.set(p,i);i+=p.length}return b;
}
let ultimo=0;function avisa(ya){const t=Date.now();if(!ya&&t-ultimo<300)return;ultimo=t;postMessage({t:'baja',f:'todo',l:Object.values(bajado).reduce((a,b)=>a+b,0)})}

// ---- cargar el modelo una sola vez
let listo=null;
const carga=()=>listo||=(async()=>{
  const[enc,dec,tok,gen]=await Promise.all([baja(M+'onnx/encoder_model_quantized.onnx'),baja(M+'onnx/decoder_model_merged_quantized.onnx'),baja(M+'tokenizer.json'),baja(M+'generation_config.json')]);
  const op={executionProviders:['wasm'],graphOptimizationLevel:'all'};
  const E=await ort.InferenceSession.create(enc,op),D=await ort.InferenceSession.create(dec,op);
  const td=new TextDecoder(),T=JSON.parse(td.decode(tok)),G=JSON.parse(td.decode(gen));
  const deId=[];for(const[k,v]of Object.entries(T.model.vocab))deId[v]=k;for(const a of T.added_tokens||[])deId[a.id]=a.content;
  return{E,D,deId,G};
})().catch(e=>{listo=null;throw e});

// ---- de sonido a "espectro" (lo que Whisper sabe oír): 80 bandas, 3000 cuadritos por cada 30 segundos
const NF=400,HOP=160,NB=201,NM=80,NT=3000,MUESTRAS=480000;
const VENT=Float32Array.from({length:NF},(_,i)=>0.5-0.5*Math.cos(2*Math.PI*i/NF));
const COS=new Float32Array(NB*NF),SIN=new Float32Array(NB*NF);
for(let k=0;k<NB;k++)for(let n=0;n<NF;n++){const a=2*Math.PI*k*n/NF;COS[k*NF+n]=Math.cos(a);SIN[k*NF+n]=-Math.sin(a)}
const hz2mel=f=>f<1000?3*f/200:15+Math.log(f/1000)*27/Math.log(6.4),mel2hz=m=>m<15?200*m/3:1000*Math.exp(Math.log(6.4)*(m-15)/27);
const FILT=(()=>{const lo=hz2mel(0),hi=hz2mel(8000),hz=Array.from({length:NM+2},(_,i)=>mel2hz(lo+(hi-lo)*i/(NM+1))),F=new Float32Array(NM*NB);
  for(let m=0;m<NM;m++){const en=2/(hz[m+2]-hz[m]);for(let k=0;k<NB;k++){const f=k*8000/(NB-1),a=(f-hz[m])/(hz[m+1]-hz[m]),b=(hz[m+2]-f)/(hz[m+2]-hz[m+1]);F[m*NB+k]=Math.max(0,Math.min(a,b))*en}}return F})();
function espectro(a){
  const x=new Float32Array(MUESTRAS);x.set(a.subarray(0,MUESTRAS));
  const P=NF/2,L=MUESTRAS+NF,pad=new Float32Array(L);pad.set(x,P);
  for(let i=0;i<P;i++){pad[P-1-i]=x[i+1];pad[P+MUESTRAS+i]=x[MUESTRAS-2-i]}
  const out=new Float32Array(NM*NT),fr=new Float32Array(NF),pw=new Float32Array(NB);let mx=-Infinity;
  for(let t=0;t<NT;t++){
    const o=t*HOP;for(let n=0;n<NF;n++)fr[n]=pad[o+n]*VENT[n];
    for(let k=0;k<NB;k++){let re=0,im=0;const b=k*NF;for(let n=0;n<NF;n++){re+=fr[n]*COS[b+n];im+=fr[n]*SIN[b+n]}pw[k]=re*re+im*im}
    for(let m=0;m<NM;m++){let s=0;const b=m*NB;for(let k=0;k<NB;k++)s+=FILT[b+k]*pw[k];const v=Math.log10(Math.max(s,1e-10));out[m*NT+t]=v;if(v>mx)mx=v}
  }
  for(let i=0;i<out.length;i++)out[i]=(Math.max(out[i],mx-8)+4)/4;
  return out;
}

// ---- texto de los números que escribe Whisper (letras de bytes al estilo GPT-2)
const BYTE=(()=>{const bs=[];for(let i=33;i<=126;i++)bs.push(i);for(let i=161;i<=172;i++)bs.push(i);for(let i=174;i<=255;i++)bs.push(i);
  const cs=[...bs];let n=0;for(let b=0;b<256;b++)if(!bs.includes(b)){bs.push(b);cs.push(256+n++)}const m={};bs.forEach((b,i)=>m[String.fromCharCode(cs[i])]=b);return m})();
const aTexto=(ids,deId)=>new TextDecoder().decode(Uint8Array.from([...ids.map(i=>deId[i]||'').join('')].map(c=>BYTE[c]??32)));

// ---- escribir un pedazo de hasta 30 segundos
async function pedazo(a,W){
  const{E,D,deId,G}=W,es=G.lang_to_id['<|es|>'],tr=G.task_to_id.transcribe,EOS=G.eos_token_id,quita=new Set(G.suppress_tokens),alInicio=new Set(G.begin_suppress_tokens);
  const enc=(await E.run({[E.inputNames[0]]:new ort.Tensor('float32',espectro(a),[1,NM,NT])}))[E.outputNames[0]];
  const ini=[G.decoder_start_token_id,es,tr,G.no_timestamps_token_id],sal=[],pas={};
  for(const n of D.inputNames)if(n.startsWith('past_key_values')){const d=D.inputMetadata?.find?.(x=>x.name===n);pas[n]=new ort.Tensor('float32',new Float32Array(0),[1,8,0,64])}
  let ent=ini,encKV=null;
  for(let paso=0;paso<200;paso++){
    const f={input_ids:new ort.Tensor('int64',BigInt64Array.from(ent.map(BigInt)),[1,ent.length]),encoder_hidden_states:enc,use_cache_branch:new ort.Tensor('bool',[paso>0],[1]),...pas};
    for(const k of Object.keys(f))if(!D.inputNames.includes(k))delete f[k];
    const r=await D.run(f),lg=r.logits,V=lg.dims[2],base=(lg.dims[1]-1)*V,v=lg.data;
    let mej=-1,mv=-Infinity;
    for(let i=0;i<=EOS;i++){if(quita.has(i)||(paso===0&&alInicio.has(i)))continue;if(v[base+i]>mv){mv=v[base+i];mej=i}}
    for(const n of D.outputNames)if(n.startsWith('present')){const p='past_key_values'+n.slice(7);
      if(n.includes('.encoder.')){if(paso===0)pas[p]=r[n]}else pas[p]=r[n]}
    if(mej===EOS)break;sal.push(mej);ent=[mej];
    // si se queda repitiendo lo mismo, se corta ahí
    if(sal.length>=24){const s=sal.slice(-8).join(),t=sal.slice(-16,-8).join(),u=sal.slice(-24,-16).join();if(s===t&&t===u){sal.length-=16;break}}
  }
  return aTexto(sal,deId).trim();
}
// las grabaciones largas se parten en pedazos de 30 segundos, cortando donde hay más silencio
function partes(a){
  const l=[];let i=0;const S=16000;
  while(a.length-i>30*S){let mejor=i+30*S,mn=Infinity;
    for(let j=i+24*S;j<i+30*S-S/10;j+=S/50){let e=0;for(let k=j;k<j+S/10;k++)e+=a[k]*a[k];if(e<mn){mn=e;mejor=j+S/20}}
    l.push(a.subarray(i,mejor));i=mejor}
  l.push(a.subarray(i));return l.filter(x=>x.length>S/2);
}
onmessage=async({data:d})=>{
  try{
    const W=await carga();
    if(d.t==='prepara')return postMessage({t:'listo',id:d.id});
    postMessage({t:'oye',id:d.id});
    const ps=partes(d.audio),tx=[];
    for(let i=0;i<ps.length;i++){tx.push(await pedazo(ps[i],W));postMessage({t:'oye',id:d.id,va:i+1,de:ps.length})}
    postMessage({t:'texto',id:d.id,x:tx.join(' ')});
  }catch(e){postMessage({t:'error',id:d.id,e:String(e?.message||e)})}
};
