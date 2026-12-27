/* Familie Hausch · Essen – Login, Synchronisierung und Offline-Speicher.
   Stellt der App dieselbe Datenbank-Schnittstelle bereit wie die Claude-Artifact-Version
   (collection/doc/onSnapshot/set/update/delete/add), gespeichert in Supabase-Tabelle public.docs. */
(function(){
"use strict";
const SB_URL="https://jvhylogxxmvyeobdjvxq.supabase.co";
const SB_KEY="sb_publishable_zStyDLZ0GJMeLjP9dUNKww_R7-xxilO"; // öffentlicher Schlüssel – Schutz über Row Level Security
const APP_URL=location.origin+location.pathname;
const sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
window.famSB=sb;

/* ---------- lokaler Spiegel ---------- */
const Store={map:new Map(),subs:new Set(),fromCache:true};
const K=(c,i)=>c+"/"+i;
let Outbox=[];
try{Outbox=JSON.parse(localStorage.getItem("fam-outbox")||"[]")}catch(e){Outbox=[]}
function saveOutbox(){try{localStorage.setItem("fam-outbox",JSON.stringify(Outbox))}catch(e){}}
function loadCache(){try{JSON.parse(localStorage.getItem("fam-cache")||"[]").forEach(r=>Store.map.set(K(r.coll,r.id),r))}catch(e){} Outbox.forEach(applyLocal)}
let saveT=null;
function saveCache(){clearTimeout(saveT);saveT=setTimeout(()=>{try{localStorage.setItem("fam-cache",JSON.stringify([...Store.map.values()]))}catch(e){}},500)}
let emitT=null;
function emit(){clearTimeout(emitT);emitT=setTimeout(()=>{Store.subs.forEach(s=>{try{s.fire()}catch(e){console.error(e)}});saveCache()},16)}
function applyLocal(op){if(op.op==="set")Store.map.set(K(op.coll,op.id),{coll:op.coll,id:op.id,data:op.data});else Store.map.delete(K(op.coll,op.id))}
const clone=o=>JSON.parse(JSON.stringify(o));
const isObj=v=>v&&typeof v==="object"&&!Array.isArray(v);
function deepMerge(a,b){for(const k of Object.keys(b)){if(isObj(b[k])&&isObj(a[k]))a[k]=deepMerge(a[k],b[k]);else a[k]=b[k]}return a}
function newId(){return (crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2)).replace(/-/g,"").slice(0,20)}
function meta(){return {fromCache:Store.fromCache,hasPendingWrites:Outbox.length>0}}
function docSnap(r,id){return {id,exists:!!r,data:()=>r?clone(r.data):undefined,metadata:meta()}}
function qSnap(rows){const docs=rows.map(r=>docSnap(r,r.id));return {docs,size:docs.length,empty:!docs.length,docChanges:()=>[],metadata:meta()}}

function setSync(t,err){const s=document.getElementById("status");if(s){s.textContent=t;s.className="status"+(err?" err":"")}}
let UID=null;
const isPriv=c=>c.startsWith("mein_");
let writeSeq=0,retryT=null;
// Nur echte Ablehnungen (z. B. fehlende Rechte) sind endgültig. Serverfehler, Pausen, abgelaufene Anmeldung und Zeitüberschreitungen werden später erneut gesendet.
const endgueltig=st=>st>=400&&st<500&&![401,408,425,429].includes(st);
function spaeterErneut(){clearTimeout(retryT);retryT=setTimeout(()=>{if(window.famStarted)flush()},30000)}
const isNetErr=e=>!navigator.onLine||/fetch|network|load failed|timeout/i.test(String(e&&(e.message||e)));

let flushing=false;
async function flush(){
  if(flushing)return;flushing=true;
  try{
    while(Outbox.length){
      const op=Outbox[0];let res;
      try{
        if(isPriv(op.coll)){if(!UID)throw new Error("network: keine Sitzung");res=op.op==="set"?await sb.from("privat_docs").upsert({user_id:UID,coll:op.coll,id:op.id,data:op.data},{onConflict:"user_id,coll,id"}):await sb.from("privat_docs").delete().eq("coll",op.coll).eq("id",op.id)}
        else res=op.op==="set"?await sb.from("docs").upsert({coll:op.coll,id:op.id,data:op.data}):await sb.from("docs").delete().eq("coll",op.coll).eq("id",op.id)}
      catch(e){res={error:e}}
      if(res.error){
        if(isNetErr(res.error)){setSync("Offline – wird nachgesendet",true);spaeterErneut();break}
        if(!endgueltig(res.status)){if(res.status===401)sb.auth.refreshSession().catch(()=>{});setSync("Server nicht erreichbar – wird nachgesendet",true);spaeterErneut();break}
        Outbox.shift();saveOutbox();setSync("Nicht gespeichert: "+(res.error.message||res.error),true);await loadAll().catch(()=>{});continue;
      }
      Outbox.shift();saveOutbox();
    }
    if(!Outbox.length&&!Store.fromCache)setSync("Synchron");
  }finally{flushing=false}
}
async function write(op){op.data=op.data===undefined?undefined:clone(op.data);writeSeq++;applyLocal(op);emit();Outbox.push(op);saveOutbox();flush()}

async function loadAll(){
  const seq=writeSeq;let all=[],from=0;
  for(;;){const {data,error}=await sb.from("docs").select("coll,id,data").range(from,from+999);if(error)throw error;all=all.concat(data);if(data.length<1000)break;from+=1000}
  from=0;
  for(;;){const {data,error}=await sb.from("privat_docs").select("coll,id,data").range(from,from+999);if(error)throw error;all=all.concat(data);if(data.length<1000)break;from+=1000}
  if(seq!==writeSeq)return loadAll(); // während des Ladens wurde etwas eingetragen: Stand ist veraltet, neu laden
  Store.map=new Map(all.map(r=>[K(r.coll,r.id),r]));Outbox.forEach(applyLocal);Store.fromCache=false;emit();
  if(!Outbox.length)setSync("Synchron");
}

function query(coll,o){o=o||{};return {
  where(){return query(coll,o)},
  orderBy(f,dir){return query(coll,Object.assign({},o,{order:f,dir:dir||"asc"}))},
  limit(n){return query(coll,Object.assign({},o,{limit:n}))},
  _rows(){let rows=[...Store.map.values()].filter(r=>r.coll===coll);
    if(o.order){const f=o.order,d=o.dir==="desc"?-1:1;rows.sort((a,b)=>{const x=a.data[f],y=b.data[f];if(x==null&&y==null)return 0;if(x==null)return 1;if(y==null)return -1;return (x<y?-1:x>y?1:0)*d})}
    else rows.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
    return o.limit?rows.slice(0,o.limit):rows},
  async get(){return qSnap(this._rows())},
  onSnapshot(next){const self=this,s={fire:()=>next(qSnap(self._rows()))};Store.subs.add(s);setTimeout(s.fire,0);return ()=>Store.subs.delete(s)}
}}
function docRef(coll,id){return {id,path:coll+"/"+id,
  async get(){return docSnap(Store.map.get(K(coll,id)),id)},
  async set(data){await write({op:"set",coll,id,data})},
  async update(data){const cur=Store.map.get(K(coll,id));if(!cur)throw {code:"invalid_argument",message:"Eintrag nicht gefunden"};await write({op:"set",coll,id,data:deepMerge(clone(cur.data),clone(data))})},
  async delete(){await write({op:"delete",coll,id})},
  onSnapshot(next){const s={fire:()=>next(docSnap(Store.map.get(K(coll,id)),id))};Store.subs.add(s);setTimeout(s.fire,0);return ()=>Store.subs.delete(s)}
}}
const DB={
  collection(c){return Object.assign(query(c),{path:c,doc:id=>docRef(c,id||newId()),add:async data=>{const r=docRef(c,newId());await r.set(data);return r}})},
  doc(p){const i=p.indexOf("/");return docRef(p.slice(0,i),p.slice(i+1))}
};

let live=null;
function startLive(){
  if(live)return;
  live=sb.channel("docs-live").on("postgres_changes",{event:"*",schema:"public",table:"docs"},p=>{
    if(p.eventType==="DELETE"){if(p.old&&p.old.coll)Store.map.delete(K(p.old.coll,p.old.id))}
    else if(p.new&&p.new.coll){Store.map.set(K(p.new.coll,p.new.id),{coll:p.new.coll,id:p.new.id,data:p.new.data})}
    emit();
  }).subscribe();
  sb.channel("privat-live").on("postgres_changes",{event:"*",schema:"public",table:"privat_docs"},p=>{
    if(p.eventType==="DELETE"){if(p.old&&p.old.coll&&p.old.user_id===UID)Store.map.delete(K(p.old.coll,p.old.id))}
    else if(p.new&&p.new.coll&&p.new.user_id===UID){Store.map.set(K(p.new.coll,p.new.id),{coll:p.new.coll,id:p.new.id,data:p.new.data})}
    emit();
  }).subscribe();
}
function refresh(){loadAll().then(flush).catch(e=>setSync(isNetErr(e)?"Offline – zeigt gespeicherten Stand":"Laden fehlgeschlagen",true))}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&window.famStarted)refresh()});
window.addEventListener("online",()=>{if(window.famStarted)refresh()});

/* ---------- Anmeldung ---------- */
const PERSONEN=[["martin","Martin"],["richelle","Richelle"],["john","John"]];
const $=s=>document.querySelector(s);
function showAuth(html){const a=$("#auth");a.innerHTML=`<div class="authcard"><div class="authlogo" aria-hidden="true"></div><h1>Was essen wir?</h1><p class="mute">Familie Hausch</p>${html}<p class="mute" id="authMsg" role="status"></p></div>`;a.hidden=false;document.body.classList.add("locked")}
function hideAuth(){$("#auth").hidden=true;document.body.classList.remove("locked")}
function msg(t,err){const m=$("#authMsg");if(m){m.textContent=t;m.style.color=err?"var(--red)":""}}
function busy(form,on){form.querySelectorAll("button,input,select").forEach(e=>e.disabled=on)}
const iosHint=()=>(/iphone|ipad/i.test(navigator.userAgent)&&!navigator.standalone)?`<div class="note" style="margin-top:14px;font-size:14px">Tipp fürs iPhone: In Safari auf <b>Teilen</b> → <b>Zum Home-Bildschirm</b>. Dann startet die App wie jede andere.</div>`:"";

function loginView(){
  showAuth(`<form id="fLogin"><label for="aE">E-Mail</label><input id="aE" type="email" autocomplete="username" required>
  <label for="aP">Passwort</label><input id="aP" type="password" autocomplete="current-password" minlength="8" required>
  <div class="row" style="margin-top:16px"><button class="pri" value="in">Anmelden</button><button value="up" class="ghost">Neues Konto</button></div>
  <button type="button" class="ghost" id="aForgot" style="margin-top:8px;border:0;padding:0;min-height:36px;color:var(--mute)">Passwort vergessen?</button></form>${iosHint()}`);
  const f=$("#fLogin");
  f.onsubmit=async e=>{e.preventDefault();const mode=e.submitter&&e.submitter.value,email=$("#aE").value.trim(),password=$("#aP").value;busy(f,true);msg("");
    try{
      if(mode==="up"){const {error}=await sb.auth.signUp({email,password,options:{emailRedirectTo:APP_URL}});if(error)throw error;
        msg("Fast geschafft: Bitte den Link in der Bestätigungs-E-Mail öffnen und dich dann hier anmelden.")}
      else{const {error}=await sb.auth.signInWithPassword({email,password});if(error)throw error;await afterLogin()}
    }catch(err){msg(deutsch(err),true)}finally{busy(f,false)}};
  $("#aForgot").onclick=async()=>{const email=$("#aE").value.trim();if(!email){msg("Erst die E-Mail-Adresse eintragen.",true);return}
    const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:APP_URL});msg(error?deutsch(error):"Wenn es das Konto gibt, kommt gleich eine E-Mail zum Zurücksetzen.",!!error)};
}
function joinView(){
  showAuth(`<p>Fast fertig: Gib den <b>Familiencode</b> ein, den Martin dir gegeben hat, und wähle, wer du bist.</p>
  <form id="fJoin"><label for="jC">Familiencode</label><input id="jC" autocomplete="off" autocapitalize="characters" required placeholder="XXXX-XXXX-XXXX">
  <label for="jP">Ich bin</label><select id="jP">${PERSONEN.map(([k,n])=>`<option value="${k}">${n}</option>`).join("")}</select>
  <div class="row" style="margin-top:16px"><button class="pri">Beitreten</button><button type="button" class="ghost" id="jOut">Abmelden</button></div></form>`);
  const f=$("#fJoin");
  f.onsubmit=async e=>{e.preventDefault();busy(f,true);msg("");
    try{const {data,error}=await sb.rpc("beitreten",{p_code:$("#jC").value,p_person:$("#jP").value});if(error)throw error;
      if(!data){msg("Der Familiencode stimmt nicht.",true);return}
      try{localStorage.setItem("fam-member",$("#jP").value)}catch(e){}
      startApp();
    }catch(err){msg(deutsch(err),true)}finally{busy(f,false)}};
  $("#jOut").onclick=logout;
}
function recoveryView(){
  showAuth(`<form id="fRec"><label for="rP">Neues Passwort (mind. 8 Zeichen)</label><input id="rP" type="password" autocomplete="new-password" minlength="8" required>
  <div class="row" style="margin-top:16px"><button class="pri">Speichern</button></div></form>`);
  const f=$("#fRec");f.onsubmit=async e=>{e.preventDefault();busy(f,true);const {error}=await sb.auth.updateUser({password:$("#rP").value});busy(f,false);if(error)msg(deutsch(error),true);else afterLogin()};
}
function deutsch(e){const m=String(e&&(e.message||e));
  if(/invalid login credentials/i.test(m))return "E-Mail oder Passwort stimmt nicht.";
  if(/email not confirmed/i.test(m))return "Die E-Mail-Adresse ist noch nicht bestätigt. Bitte den Link in der E-Mail öffnen.";
  if(/already registered|already been registered/i.test(m))return "Für diese E-Mail gibt es schon ein Konto. Bitte anmelden.";
  if(/password.*(short|least|characters)/i.test(m))return "Das Passwort ist zu kurz (mindestens 8 Zeichen).";
  if(/rate limit/i.test(m))return "Zu viele Versuche. Bitte ein paar Minuten warten.";
  if(isNetErr(e))return "Keine Verbindung zum Internet.";
  return "Fehler: "+m;}

async function afterLogin(){
  const {data:{session}}=await sb.auth.getSession();if(!session)return loginView();UID=session.user.id;
  let member=null;try{member=localStorage.getItem("fam-member")}catch(e){}
  if(member)return startApp();
  const {data,error}=await sb.from("mitglieder").select("person_id").eq("user_id",session.user.id).maybeSingle();
  if(error&&isNetErr(error)){msg("Keine Verbindung zum Internet.",true);return}
  if(data){try{localStorage.setItem("fam-member",data.person_id)}catch(e){}return startApp()}
  joinView();
}
async function logout(){await sb.auth.signOut().catch(()=>{});["fam-member","fam-cache","fam-outbox"].forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});location.reload()}
window.famLogout=logout;
window.famExport=()=>{const rows=[...Store.map.values()];const blob=new Blob([JSON.stringify({app:"Hausch · Essen",stand:new Date().toISOString(),anzahl:rows.length,daten:rows},null,1)],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="familien-app-sicherung-"+new Date().toISOString().slice(0,10)+".json";document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)};
window.famWer=()=>{try{return localStorage.getItem("fam-member")||""}catch(e){return ""}};

function startApp(){
  if(window.famStarted)return;window.famStarted=true;hideAuth();
  loadCache();
  window.claude={use:async n=>n==="db"?DB:n==="user"?{can:async()=>true,isOwner:async()=>false,canEdit:async()=>true}:null};
  window.startApp();
  if(Store.map.size)emit();
  startLive();refresh();
}

sb.auth.onAuthStateChange((ev)=>{if(ev==="PASSWORD_RECOVERY")recoveryView();if(ev==="SIGNED_OUT"&&window.famStarted)location.reload()});

async function boot(){
  if(/type=recovery/.test(location.hash))return; // onAuthStateChange zeigt das Formular
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return loginView();UID=session.user.id;
  afterLogin().catch(()=>{ // offline mit gespeicherter Sitzung
    let member=null;try{member=localStorage.getItem("fam-member")}catch(e){}
    if(member)startApp();else loginView();});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();

// Neue App-Version ohne Neustart laden: beim Zurückkehren prüfen und neu laden, sobald niemand etwas eingibt
if("serviceWorker" in navigator){
  const hatte=!!navigator.serviceWorker.controller;let neueVersion=false,reg=null;
  const frei=()=>{const a=document.activeElement;if(document.querySelector("dialog[open]")||(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)))return false;
    if([...document.querySelectorAll("#view input:not([type=date]),#view textarea")].some(e=>e.type!=="checkbox"&&e.value!==e.defaultValue))return false;
    try{return !localStorage.getItem("fam-sess")}catch(e){return true}};
  const laden=()=>{if(neueVersion&&frei()){neueVersion=false;location.reload()}};
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(!hatte)return;neueVersion=true;laden()});
  document.addEventListener("visibilitychange",()=>{laden();if(document.visibilityState==="visible"&&reg)reg.update().catch(()=>{})});
  window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).then(r=>{reg=r}).catch(()=>{}));
}
})();
