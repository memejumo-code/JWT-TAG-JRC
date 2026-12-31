/* Update notice. The publish step writes app-update.txt, the list of the site's files and the news.
   In the Android app "Update now" fetches only the changed files. In a browser it opens the newest pages.
   It never shows on the projector screen. */
(()=>{
 const page=location.pathname.split("/").pop()||"index.html";if(/^projector/.test(page)||window.opener||window.top!==window&&!(()=>{try{return parent.JWTShell}catch{return 0}})()||!location.protocol.startsWith("http"))return;
 const A=window.JWTAndroid?.checkUpdate?window.JWTAndroid:null;if(window.JWTAndroid&&!A)return;
 const base=new URL("../../",document.currentScript?.src||location.href).href,get=k=>{try{return localStorage.getItem(k)}catch{return null}},set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
 const known=["jwt_side","jwt_theme","jwt02_songs","jwt_songs_v1"].some(get),EVERY=6e5,LATER=432e5;let card=null,byHand=false,latest=null;
 const read=t=>{const o={build:"",needs:0,size:0,news:[],app:null};t.split("\n").forEach(r=>{const c=r.split("\t");if(c[0]==="build")o.build=c[1];else if(c[0]==="needs")o.needs=Number(c[1])||0;else if(c[0]==="size")o.size=Number(c[1])||0;else if(c[0]==="app"&&/^[0-9a-f]{64}$/.test(c[4]||""))o.app={code:Number(c[1])||0,version:c[2],size:Number(c[3])||0,sha:c[4]};else if(c[0]==="news")o.news.push({id:c[1],title:c[2],items:c.slice(3)})});if(!/^[0-9a-f]{12}$/.test(o.build))throw Error("The update list could not be read.");return o};
 const running=()=>A?A.build():get("jwt_build");
 const fresh=l=>{const seen=get("jwt_news");return seen===null&&!known?[]:l.news.filter(n=>n.id>(seen||"")).slice(-3).reverse()};
 const seen=l=>set("jwt_news",l.news.reduce((m,n)=>n.id>m?n.id:m,get("jwt_news")||""));
 const size=n=>n<1e6?Math.max(1,Math.round(n/1e3))+" KB":(n/1e6).toFixed(1)+" MB";
 const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};
 /* how many updates wait, for the bell and the menu. It is kept, so every page can show it at once */
 const tell=()=>{let w=null;try{w=JSON.parse(get("jwt_waiting")||"null")}catch{}if(w&&w.build===running())w=null;window.JWTWaiting=w&&{count:w.count,titles:w.titles,open:()=>check(true)};dispatchEvent(new Event("jwt:waiting"));document.querySelectorAll("[data-upd],#updateBtn").forEach(b=>{let c=b.querySelector(".upd-count");if(!w){c?.remove();return}if(!c){c=el("span","upd-count");c.style.cssText="display:inline-block;min-width:20px;height:20px;margin-left:9px;padding:0 6px;border-radius:20px;background:var(--gold,#e8c37b);color:var(--on-gold,#10231d);font:700 11.5px/20px sans-serif;text-align:center";b.append(c)}c.textContent=w.count;c.setAttribute("aria-label",w.count+(w.count===1?" update waiting":" updates waiting"))})};
 const waiting=l=>{const now=running(),n=l.news.filter(x=>x.id>(get("jwt_news")||"")),app=A&&(l.needs>A.code()||l.app&&l.app.code>A.code()),on=now&&(now!==l.build||app);if(on)set("jwt_waiting",JSON.stringify({build:l.build,count:Math.max(1,n.length),titles:(n.length?n:[{title:app?"A new JWT app is ready":"Small improvements and fixes"}]).map(x=>x.title).reverse().slice(0,6)}));else try{localStorage.removeItem("jwt_waiting")}catch{}tell()};
 function shut(){card?.remove();card=null}
 function show(title,news,note,buttons){
  shut();card=el("section","jwt-update");card.setAttribute("role","status");card.append(el("h2","",title));
  news.forEach(n=>{card.append(el("h3","",n.title));const u=el("ul");n.items.forEach(i=>u.append(el("li","",i)));card.append(u)});
  const p=el("p","jwt-update-note",note);card.append(p);const bar=el("div","jwt-update-bar");bar.hidden=true;bar.append(el("i"));card.append(bar);
  const r=el("div","jwt-update-row");buttons.forEach(([t,f,main])=>{const b=el("button",main?"main":"",t);b.type="button";b.onclick=f;r.append(b)});card.append(r);document.body.append(card)}
 const note=t=>{const p=card?.querySelector(".jwt-update-note");if(p)p.textContent=t};
 const busy=on=>card?.querySelectorAll("button").forEach(b=>b.disabled=on);
 /* not while words are on a screen or a full screen view is open */
 const quiet=()=>document.fullscreenElement||document.getElementById("present")?.classList.contains("hidden")===false;
 /* ---------- a new version of the Android app itself. From app 2.5.0 it is fetched inside JWT, and the phone shows its own window with Update ----------
    needs: JWT cannot go on with the older app, so the card stays until it is done. But nobody is shut out on the day of a service, or when the download does not work */
 const T=(e,w)=>window.JWTLang?.now==="sw"?w:e;let must=false,got=null,turns=0;/* a phone that refuses again and again does not lock its owner out */const stay=()=>must&&!today()&&++turns<4;
 const today=()=>{try{const n=new Date(),d=new Date(n-n.getTimezoneOffset()*6e4).toISOString().slice(0,10);return(JSON.parse(get("jwt_sun")||"{}").days||[]).some(x=>x.date===d)}catch{return false}};
 const pass=l=>[T("Use JWT today without it","Tumia JWT leo bila hiyo"),()=>{must=false;set("jwt_app_later",l.app.code+"|"+Date.now());shut()}];
 function appCard(l,news){const a=l.app,forced=l.needs>A.code();if(!a||a.code<=A.code())return false;const late=get("jwt_app_later")?.split("|");if(!byHand&&Number(late?.[0])===a.code&&Date.now()-late[1]<(forced?LATER:2592e5))return forced;
  must=forced;got=l;const old=A.code()<16,own=!!A.appGet&&!old,open=!forced||today();
  show(forced?T("JWT needs its new app","JWT inahitaji app yake mpya"):T("A new JWT app is ready","App mpya ya JWT iko tayari"),news,old?T("JWT has a new app. It comes beside the old one, it does not go over it. First keep this app open with internet for a minute, so that waiting messages go. Then download, size "+size(a.size)+", install it and sign in with the same account. Your account, messages and the team songs are there. Your own recordings, own films, alarms, lock and downloaded Bibles stay only in the old app. Remove the old one yourself when you no longer need them.","JWT ina app mpya. Inakaa kando ya ile ya zamani, haiifuniki. Kwanza acha app hii wazi ukiwa na intaneti kwa dakika moja, ili ujumbe unaosubiri utumwe. Kisha ipakue, ukubwa "+size(a.size)+", isakinishe na uingie kwa akaunti ile ile. Akaunti yako, ujumbe na nyimbo za timu vipo humo. Rekodi zako, filamu zako, kengele zako, kufuli na Biblia ulizopakua vinabaki kwenye app ya zamani tu. Ondoa ya zamani mwenyewe usipovihitaji tena."):own?T("It comes here, inside JWT, size "+size(a.size)+". Then your phone shows a window: press Update there. Do not remove JWT. Your work and your sign in stay.","Inakuja hapa hapa ndani ya JWT, ukubwa "+size(a.size)+". Kisha simu yako itaonyesha dirisha: bonyeza Update hapo. Usiondoe JWT. Kazi zako na kuingia kwako vinabaki."):T("Your phone downloads it one time, size "+size(a.size)+". After this one, new apps come inside JWT by themselves. Do not remove JWT, your work stays.","Simu yako itaipakua mara moja, ukubwa "+size(a.size)+". Baada ya hii, app mpya zitakuja ndani ya JWT zenyewe. Usiondoe JWT, kazi zako zinabaki."),
   [[T("Download it now","Ipakue sasa"),()=>own?bring(l):outside(l),1],...(open?[forced?pass(l):[T("Later","Baadaye"),()=>{set("jwt_app_later",a.code+"|"+Date.now());shut()}]]:[])]);if(forced)card.classList.add("must");return true}
 const row=B=>{const r=card?.querySelector(".jwt-update-row");if(!r)return;r.textContent="";B.filter(Boolean).forEach(([t,f,main])=>{const b=el("button",main?"main":"",t);b.type="button";b.onclick=f;r.append(b)})},line=n=>{const b=card?.querySelector(".jwt-update-bar");if(b){b.hidden=n<0;if(n>=0)b.querySelector("i").style.width=n+"%"}};
 function bring(l){got=l;row([]);line(0);note(T("Downloading… You can wait here.","Inapakua… Unaweza kusubiri hapa."));A.appGet(l.app.size,l.app.sha)}
 function outside(l){A.getApp();note(A.code()<16?T("1. Wait until the download is finished.  2. Pull down the top of the screen and tap JWT-Worship.apk.  3. Press Install, then Open.  4. Sign in with the same account and allow notifications.  5. In Messages press Check the ringing. Now you have two JWT icons. Use the new one.","1. Subiri upakuaji umalize.  2. Vuta chini sehemu ya juu ya skrini na uguse JWT-Worship.apk.  3. Bonyeza Install, kisha Open.  4. Ingia kwa akaunti ile ile na uruhusu taarifa.  5. Kwenye Ujumbe bonyeza Kagua mlio. Sasa una alama mbili za JWT. Tumia ile mpya."):T("1. Wait until the download is finished.  2. Pull down the top of the screen and tap JWT-Worship.apk.  3. Press Update or Install.  4. Open JWT again.","1. Subiri upakuaji umalize.  2. Vuta chini sehemu ya juu ya skrini na uguse JWT-Worship.apk.  3. Bonyeza Update au Install.  4. Fungua JWT tena."));row([[T("Download again","Pakua tena"),()=>outside(l),1],[T("Close","Funga"),shut]])}
 function appSays(t){if(!card||!got){if(!got)return;show(T("A new JWT app is ready","App mpya ya JWT iko tayari"),[],"",[]);if(must)card.classList.add("must")}const l=got,[k,...r]=t.split(" "),x=r.join(" "),again=n=>[n,()=>A.appOpen(),1];
  if(k==="at"){line(Number(x)||0);note(Number(x)>0?T("Downloading, "+x+" of 100. What has arrived is kept.","Inapakua, "+x+" kati ya 100. Kilichofika kinabaki."):T("Downloading… You can wait here.","Inapakua… Unaweza kusubiri hapa."))}
  else if(k==="allow"){line(-1);note(T("Your phone asks this one time. Switch on Allow from this source, then press Back. The window with Update comes by itself.","Simu yako inauliza mara hii moja tu. Washa Allow from this source, kisha bonyeza Rudi. Dirisha lenye Update litakuja lenyewe."));row([again(T("Go on","Endelea")),stay()?null:pass(l)])}
  else if(k==="open"){line(-1);note(T("Now press Update in the window of the phone, and when it is finished press Open.","Sasa bonyeza Update kwenye dirisha la simu, na ikimaliza bonyeza Open."));row([again(T("Show the window again","Onyesha dirisha tena")),stay()?null:pass(l)])}
  else if(k==="fail"){line(-1);if(x==="gone")return bring(l);note(x==="net"?T("The connection was cut. What has arrived is kept. Press Go on when there is internet.","Muunganisho umekatika. Kilichofika kimehifadhiwa. Bonyeza Endelea ukiwa na intaneti."):x==="window"?T("The phone did not open its window. Press Go on.","Simu haikufungua dirisha lake. Bonyeza Endelea."):x);row([[T("Go on","Endelea"),()=>x==="window"?A.appOpen():bring(l),1],pass(l)])}}
 function offer(l){
  latest=l;set("jwt_checked",String(Date.now()));waiting(l);const now=running(),news=fresh(l);
  if(A&&(l.needs>A.code()||l.app&&l.app.code>A.code()&&now===l.build)&&appCard(l,news))return;
  if(A&&l.needs>A.code()){const late=get("jwt_later")?.split("|");if(!byHand&&late?.[0]===l.build&&Date.now()-late[1]<LATER)return;show("A new JWT app is ready",news,"This change needs a new version of the app itself. Download it once and install it over this one. Your work stays.",[["Download",()=>{A.getApp();shut()},1],["Later",()=>later(l)]]);return}
  if(!now){set("jwt_build",l.build);if(news.length)show("New in JWT",news,"",[["OK",()=>{seen(l);shut()},1]]);else{seen(l);if(byHand)good()}return}
  if(now===l.build){if(news.length)show("New in JWT",news,"",[["OK",()=>{seen(l);shut()},1]]);else{seen(l);if(byHand)good()}return}
  if(A&&A.badBuild()===l.build&&!byHand)return;
  const w=get("jwt_later")?.split("|");if(!byHand&&w?.[0]===l.build&&Date.now()-w[1]<LATER)return;
  show("JWT has an update",news.length?news:[],(news.length?"":"Small improvements and fixes. ")+(A?"Size "+size(l.size)+". ":"")+"Save your work first, because this page opens again.",[["Update now",()=>go(l),1],["Later",()=>later(l)]])}
 const later=l=>{set("jwt_later",l.build+"|"+Date.now());shut()};
 const good=()=>show("JWT is up to date",[],"You have the newest version"+(A?", app "+A.version():"")+".",[["OK",shut,1]]);
 async function go(l){
  busy(true);note("Updating…");
  if(A){const b=card.querySelector(".jwt-update-bar");b.hidden=false;A.applyUpdate();return}
  try{const r=await navigator.serviceWorker?.getRegistration();if(r){const next=new Promise(f=>navigator.serviceWorker.addEventListener("controllerchange",()=>f(1),{once:true})),b=card.querySelector(".jwt-update-bar"),see=e=>{const p=e.data?.jwtUpdate;if(p>=0&&b){b.hidden=false;b.querySelector("i").style.width=p+"%"}};navigator.serviceWorker.addEventListener("message",see);await r.update();
   if(r.installing||r.waiting){const w=r.installing||r.waiting,bad=new Promise(f=>w.addEventListener("statechange",()=>w.state==="redundant"&&f(0))),ok=await Promise.race([next,bad,new Promise(f=>setTimeout(f,3e5,0))]);navigator.serviceWorker.removeEventListener("message",see);if(!ok){busy(false);if(b)b.hidden=true;note("The internet is weak, so not everything has arrived. What came is kept. Press Update now again to go on.");return}}}
   seen(l);set("jwt_build",l.build);location.reload()}catch{busy(false);note("The update did not finish. Check your internet and try again.")}}
 window.JWTUpdateReply=(what,text)=>{
  if(what==="list"){try{offer(read(text))}catch(e){if(byHand)fail(e.message)}byHand=false}
  else if(what==="progress"){const i=card?.querySelector(".jwt-update-bar i");if(i)i.style.width=text+"%"}
  else if(what==="app")appSays(text);
  else if(what==="done"){if(latest)seen(latest);let w=self;try{if(parent!==self&&parent.JWTShell)w=parent}catch{}w.location.reload()}
  else if(what==="fail"){if(card?.querySelector(".jwt-update-bar:not([hidden])")){card.querySelector(".jwt-update-bar").hidden=true;busy(false);note(text)}else if(byHand)fail(text);byHand=false}};
 const fail=t=>show("Could not check for updates",[],t,[["OK",shut,1]]);
 async function check(hand){
  if(card&&!hand)return;byHand=!!hand;if(hand)show("Checking for updates…",[],"",[]);
  if(A){A.checkUpdate();return}
  try{const r=await fetch(base+"app-update.txt?t="+Date.now(),{cache:"no-store"});if(!r.ok)throw Error("The website answered "+r.status+".");offer(read(await r.text()))}catch(e){if(hand)fail(navigator.onLine?e.message:"There is no internet. Try again when you are connected.")}byHand=false}
 window.JWTCheckUpdate=()=>check(true);addEventListener("jwt:upd",tell);
 document.readyState==="loading"?addEventListener("DOMContentLoaded",tell):tell();window.JWTShowWaiting=tell;setTimeout(tell,1500);setTimeout(tell,6000);
 const due=()=>{if(document.hidden||window.JWTResting||quiet()||card)return;if(Date.now()-Number(get("jwt_checked")||0)>EVERY||sessionStorage.jwt_open!=="1"){try{sessionStorage.jwt_open="1"}catch{}check()}};
 /* the version that really runs, asked from the store itself */
 const real=()=>new Promise(f=>{const c=!A&&navigator.serviceWorker?.controller;if(!c)return f();const m=new MessageChannel();m.port1.onmessage=e=>{const b=/-([0-9a-f]{12})$/.exec(e.data||"")?.[1];if(b&&b!==get("jwt_build")){set("jwt_build",b);tell()}f()};c.postMessage("jwtWhich",[m.port2]);setTimeout(f,1500)});
 real();setTimeout(due,3500);
 /* while an update waits, the rest of it is fetched quietly */
 if(!A)setInterval(()=>{if(!document.hidden&&navigator.onLine&&window.JWTWaiting)navigator.serviceWorker?.getRegistration().then(r=>r&&!r.installing&&r.update()).catch(()=>{})},9e4);addEventListener("visibilitychange",()=>setTimeout(due,1500));setInterval(due,3e5);
})();
