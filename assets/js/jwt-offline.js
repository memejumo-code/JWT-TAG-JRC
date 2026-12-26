/* Without internet: what is ready on this device, one button to get it ready, and what still waits to be sent. */
(()=>{
 const base=new URL("../../",document.currentScript.src).href,KEEP="jwt-extra-v1",get=k=>{try{return JSON.parse(localStorage.getItem(k)||"null")}catch{return null}},put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
 /* a file picked for a proposal rests here until Music Studio opens it */
 const store=(m,f)=>new Promise((ok,no)=>{const r=indexedDB.open("jwt_drop_v1",1);r.onupgradeneeded=()=>r.result.createObjectStore("files",{autoIncrement:true});r.onerror=()=>no(r.error);r.onsuccess=()=>{const t=r.result.transaction("files",m),q=f(t.objectStore("files"));t.oncomplete=()=>{ok(q?.result);r.result.close()};t.onerror=()=>no(t.error)}});
 const drop={add:file=>store("readwrite",s=>s.add({name:file.name,type:file.type,blob:file,at:Date.now()})),take:async()=>{const L=await store("readonly",s=>s.getAll());await store("readwrite",s=>s.clear());return(L||[]).map(x=>new File([x.blob],x.name,{type:x.type}))}};
 async function state(){const S={pages:0,all:0,songs:(get("jwt_home")?.songs||[]).length,parts:null,space:null};try{const c=(await caches.keys()).find(k=>k.startsWith("jwt-app-shell"));if(c){const L=await(await caches.open(c)).keys();S.pages=L.filter(r=>/\.html$|\/$/.test(new URL(r.url).pathname)).length;S.all=L.length}}catch{}try{S.parts=await window.JWTParts?.ready?.()??null}catch{}try{const e=await navigator.storage?.estimate?.();S.space=e&&Math.round(e.usage/1e6)}catch{}return S}
 async function prepare(say,withParts){
  if(window.JWTAndroid){await auto(true);say("Ready.",1);return}
  say("Saving the pages…",.05);const r=await navigator.serviceWorker?.register(base+"sw.js");if(!r)throw Error("This browser cannot keep JWT for use without internet.");await navigator.serviceWorker.ready;await r.update().catch(()=>{});for(let i=0;i<60&&(r.installing||r.waiting);i++)await new Promise(f=>setTimeout(f,500));
  try{await navigator.storage?.persist?.()}catch{}
  const c=await caches.open(KEEP),t=document.documentElement.dataset.theme,more=["assets/img/scenes/"+t+".webp","assets/img/scenes/"+t+"-m.webp","training.html","offline.html"].map(x=>base+x);let n=0;for(const u of more){try{if(!await caches.match(u))await c.add(u)}catch{}say("Saving pictures and training…",.1+.15*++n/more.length)}
  if(withParts&&window.JWTParts?.prepare)await window.JWTParts.prepare((t,p)=>say(t,.25+.75*p));put("jwt_offline_at",Date.now());say("Ready.",1)}
 /* By itself, a while after a page has opened with internet: everything a member needs is kept, so losing the internet changes nothing. It never asks, and it never uses a phone's data bundle for the Bibles. */
 const need=(n,g)=>window[g]?Promise.resolve():new Promise(r=>{const s=document.createElement("script");s.src=base+"assets/js/"+n;s.onload=s.onerror=r;document.head.append(s)});
 async function auto(now){const me=get("jwt_me");if(!me||!navigator.onLine||!now&&Date.now()-(get("jwt_auto_at")||0)<432e5)return;put("jwt_auto_at",Date.now());
  const n=navigator.connection||{},small=Math.min(screen.width,screen.height)<=600,dear=n.saveData||n.type==="cellular"||/2g|3g/.test(n.effectiveType||"")||small&&!n.type;
  try{if(!/firefox/i.test(navigator.userAgent))await navigator.storage?.persist?.()}catch{}
  const c=await caches.open(KEEP),t=document.documentElement.dataset.theme;if(t)for(const u of["assets/img/scenes/"+t+(small?"-m":"")+".webp"].map(x=>base+x))try{if(!await caches.match(u))await c.add(u)}catch{}
  /* the approved songs, and who you are */
  try{const{auth,db}=await import(base+"firebase-config.js");await auth.authStateReady?.();const u=auth.currentUser;if(u){const F=await import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js");await Promise.all([F.getDoc(F.doc(db,"users",u.uid)),F.getDocs(F.query(F.collection(db,"songs"),F.where("status","==","approved")))])}}catch{}
  if(!dear){await need("jwt-packs.js","JWTPacks");const P=window.JWTPacks,did=get("jwt_auto_packs")||[],h=await P?.have?.();const lead=["admin","music_director","super_admin"].includes(me.key),proj=lead||(me.teams||[]).some(x=>/projector|media/i.test(x));if(h)for(const id of["NENO","WEB",...(proj?["hymns-en"]:[])]){if(did.includes(id))continue;try{if(!h.bibles.includes(id)&&!h.packs.some(p=>p.id===id))await P.get(id);did.push(id);put("jwt_auto_packs",did)}catch{break}}}
  put("jwt_offline_at",Date.now())}
 window.JWTOffline={drop,state,prepare,auto,KEEP};
})();
