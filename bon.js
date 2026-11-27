/* Kassenbons: Foto verkleinern, auf dem Gerät zwischenspeichern (IndexedDB),
   Text auf dem Gerät erkennen (Tesseract, Dateien liegen in ocr/), Eckdaten vorschlagen.
   Die Zuordnung der Positionen zu Kategorien übernimmt später Claude. */
(function(){
"use strict";
const DBN="fam-bons",ST="q";
function idb(){return new Promise((res,rej)=>{const r=indexedDB.open(DBN,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(ST))r.result.createObjectStore(ST,{keyPath:"id"})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
async function tx(mode,fn){const d=await idb();return new Promise((res,rej)=>{const t=d.transaction(ST,mode);const out=fn(t.objectStore(ST));t.oncomplete=()=>res(out&&out.result!==undefined?out.result:undefined);t.onerror=()=>rej(t.error)})}
const put=item=>tx("readwrite",s=>s.put(item));
const del=id=>tx("readwrite",s=>s.delete(id));
async function all(){const d=await idb();return new Promise((res,rej)=>{const r=d.transaction(ST,"readonly").objectStore(ST).getAll();r.onsuccess=()=>res((r.result||[]).sort((a,b)=>a.erstellt<b.erstellt?-1:1));r.onerror=()=>rej(r.error)})}

async function shrink(file){
  const bmp=await createImageBitmap(file);
  const sc=Math.min(1,1800/Math.max(bmp.width,bmp.height));
  const c=document.createElement("canvas");c.width=Math.round(bmp.width*sc);c.height=Math.round(bmp.height*sc);
  const g=c.getContext("2d");g.drawImage(bmp,0,0,c.width,c.height);
  const im=g.getImageData(0,0,c.width,c.height),p=im.data;
  for(let i=0;i<p.length;i+=4){let y=0.299*p[i]+0.587*p[i+1]+0.114*p[i+2];y=Math.max(0,Math.min(255,(y-128)*1.35+128));p[i]=p[i+1]=p[i+2]=y}
  g.putImageData(im,0,0);
  return await new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error("Bild nicht lesbar")),"image/jpeg",0.88));
}

let loading=null;
function loadTess(){
  if(window.Tesseract)return Promise.resolve();
  if(!loading)loading=new Promise((res,rej)=>{const s=document.createElement("script");s.src="ocr/tesseract.min.js";s.onload=res;s.onerror=()=>{loading=null;rej(new Error("Texterkennung konnte nicht geladen werden"))};document.head.appendChild(s)});
  return loading;
}
async function ocr(blob,onProgress){
  await loadTess();
  const base=new URL("ocr/",location.href).href;
  const w=await window.Tesseract.createWorker("deu",1,{workerPath:base+"worker.min.js",corePath:base+"core/",langPath:base+"lang",gzip:true,
    logger:m=>{if(onProgress&&m&&m.status==="recognizing text")onProgress(Math.round((m.progress||0)*100))}});
  try{const {data}=await w.recognize(blob);return data.text||""}finally{await w.terminate()}
}

const num=s=>Number(String(s).replace(/\s/g,"").replace(",","."));
function parse(text){
  const t=String(text||""),lines=t.split(/\r?\n/).map(l=>l.trim()).filter(Boolean),low=t.toLowerCase();
  const markt=/edeka/.test(low)?"Edeka":/aldi/.test(low)?"Aldi":/kaufland/.test(low)?"Kaufland":/lidl/.test(low)?"Lidl":/rewe/.test(low)?"Rewe":/\bdm\b|drogerie/.test(low)?"dm":"";
  let summe=null;
  const key=/(summe|zu zahlen|zu zahl|gesamtbetrag|gesamt|total|betrag)/i, amt=/(-?\d{1,4}[.,]\d{2})(?!\d)/g;
  for(const l of lines){if(key.test(l)&&!/mwst|netto|steuer|rabatt|pfand/i.test(l)){const m=l.match(amt);if(m){summe=num(m[m.length-1]);break}}}
  if(summe==null){let best=0;for(const l of lines){if(/mwst|netto|steuer|gegeben|rückgeld|rueckgeld|zurück/i.test(l))continue;for(const m of l.matchAll(amt)){const v=num(m[1]);if(v>best&&v<2000)best=v}}if(best>0)summe=best}
  let datum="";const d=t.match(/(\d{1,2})\.(\d{1,2})\.(\d{2,4})/);
  if(d){let y=d[3].length===2?"20"+d[3]:d[3];const dd=d[1].padStart(2,"0"),mm=d[2].padStart(2,"0");if(+mm>=1&&+mm<=12&&+dd>=1&&+dd<=31)datum=y+"-"+mm+"-"+dd}
  return {markt,summe,datum};
}
window.famBon={put,del,all,shrink,ocr,parse};
})();
