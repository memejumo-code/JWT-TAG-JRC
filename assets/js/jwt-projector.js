/* JWT projector desk: service order, preview, live screen and stage display.
   The projected image stays plain: only the chosen background and the words. */
"use strict";
/* Firebase is only for the phone remote. The desk and every screen keep working without internet. */
let onAuthStateChanged,collection,doc,getDoc,getDocs,onSnapshot,orderBy,query,where,auth,db,createPairingCodeCall,acknowledgeCommandCall,getProjectorProgrammeCall,myProfile;
async function loadCloud(){const v="https://www.gstatic.com/firebasejs/10.14.1/";const[a,f,n,c]=await Promise.all([import(v+"firebase-auth.js"),import(v+"firebase-firestore.js"),import(v+"firebase-functions.js"),import("../../firebase-config.js")]);({onAuthStateChanged}=a);({collection,doc,getDoc,getDocs,onSnapshot,orderBy,query,where}=f);({auth,db,myProfile}=c);const fn=n.getFunctions(undefined,"africa-south1");createPairingCodeCall=n.httpsCallable(fn,"createProjectorPairingCode");acknowledgeCommandCall=n.httpsCallable(fn,"acknowledgeProjectorCommand");getProjectorProgrammeCall=n.httpsCallable(fn,"getProjectorProgramme")}
const $=id=>document.getElementById(id),Q=new URLSearchParams(location.search);
const screenMode=Q.get("screen")==="1",stageMode=Q.get("stage")==="1",monitorMode=Q.get("monitor")||"",castMode=Q.get("cast")==="1";
const channel=("BroadcastChannel" in window)?new BroadcastChannel("jwt_projector_v1"):null;
const DB_NAME="jwt_projector_media_v1",STORE="media",ORDER_KEY="jwt_projector_schedule_v1",LOOK_KEY="jwt_projector_look_v1";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>"i"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const readLocal=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};

/* ---------- pictures and videos kept on this computer ---------- */
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE,{keyPath:"id"})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function media(mode,f){const d=await openDB();return new Promise((resolve,reject)=>{const tx=d.transaction(STORE,mode),q=f(tx.objectStore(STORE));tx.oncomplete=()=>resolve(q.result);tx.onerror=tx.onabort=()=>reject(tx.error)})}

/* ================= SCREEN ================= */
const castPics=new Map;let frontBg="A",bgKey="",shown="",cdTimer=null,alertTimer=null,mediaUrl=null;
async function paintBackground(d){
 const key=(d.whole?"w:":"")+(d.mediaId?"m:"+d.mediaId:"p:"+(d.preset||"emerald")),video=$("videoBackground");
 $("shade").style.opacity=Math.max(0,Math.min(85,Number(d.dim)||0))/100;
 const f="brightness("+(Number(d.brightness)||100)+"%)";$("bgA").style.filter=$("bgB").style.filter=video.style.filter=f;
 video.loop=d.loop!==false;video.muted=monitorMode?true:d.muted!==false;video.classList.toggle("whole",!!d.whole);
 if(key===bgKey)return;bgKey=key;
 const back=frontBg==="A"?"B":"A",el=$("bg"+back);el.className="bg"+(d.whole?" whole":"");el.style.backgroundImage="";let isVideo=false;
 if(d.mediaId){try{const rec=castMode?castPics.get(d.mediaId)&&{type:"image/",url:castPics.get(d.mediaId)}:await media("readonly",s=>s.get(d.mediaId));if(key!==bgKey)return;if(rec?.url)el.style.backgroundImage='url("'+rec.url+'")';else if(rec?.blob){const old=mediaUrl;mediaUrl=URL.createObjectURL(rec.blob);if(old)setTimeout(()=>URL.revokeObjectURL(old),1500);if(rec.type.startsWith("video/")){isVideo=true;video.src=mediaUrl;video.play().catch(()=>{video.muted=true;video.play().catch(()=>{})})}else el.style.backgroundImage='url("'+mediaUrl+'")'}else el.classList.add("preset-plain")}catch(e){console.warn("Media could not be loaded",e);el.classList.add("preset-plain")}}
 else if(String(d.preset).startsWith("scene-"))el.style.backgroundImage="url(../assets/img/scenes/"+encodeURIComponent(d.preset.slice(6))+".webp)";
 else el.classList.add("preset-"+(d.preset||"emerald"));
 video.style.opacity=isVideo?1:0;if(!isVideo){video.pause();video.removeAttribute("src")}
 el.style.opacity=isVideo?0:1;$("bg"+frontBg).style.opacity=0;frontBg=back;
}
function fit(d){const c=$("screenContent"),W=innerWidth,H=innerHeight,tall=H>W*1.1,lower=d.layout==="lower",maxH=H*(tk?.86:1)*(lower?.34:.84)*(1-(Number(d.edge)||0)/50),unit=tall?W/800:Math.min(W/1280,H/720);let size=(Number(d.fontSize)||48)*unit*(lower?.8:1.36);const L=$("screenLyrics");for(let i=0;i<40;i++){c.style.fontSize=size+"px";if(c.scrollHeight<=maxH&&L.scrollWidth<=L.clientWidth+1)break;size*=.95}}
function draw(d){
 if(!d||d.hello)return;if(stageMode)return drawStage(d);
 const s=$("screen");s.classList.toggle("is-test",!!d.test);if(d.test)$("testSize").textContent=innerWidth+" × "+innerHeight;s.dataset.ink=d.ink||"white";s.classList.toggle("caps",!!d.caps);s.classList.toggle("outline",!!d.line);s.classList.toggle("thick",!!d.thick);s.dataset.gap=d.gap||"normal";s.style.setProperty("--edge",(Number(d.edge)||0)+"%");
 if(d.alert!==undefined){clearTimeout(alertTimer);const a=$("screenAlert"),left=(d.alertUntil||0)-Date.now();a.textContent=d.alert||"";a.classList.toggle("on",!!d.alert&&left>0);if(d.alert&&left>0)alertTimer=setTimeout(()=>a.classList.remove("on"),left)}
 if(d.banner!==undefined){const b=$("screenBanner");if(d.banner){b.children[0].textContent=d.banner.a||"";b.children[1].textContent=d.banner.b||""}b.classList.toggle("on",!!d.banner)}
 if(d.verse!==undefined)drawVerse(d.verse);
 if(d.ticker!==undefined&&(d.ticker||tk))ticker(d.ticker);
 s.classList.toggle("is-black",!!d.blank);s.classList.toggle("is-clear",!!d.clear||!!d.backgroundOnly);s.classList.toggle("is-logo",!!d.logo||!d.ready);
 paintBackground(d);if(!d.ready){shown="";$("screenLyrics").textContent="";$("screenTitle").textContent="";$("screenSection").textContent="";return}
 s.dataset.layout=d.layout||"center";s.dataset.face=d.face||"clear";s.dataset.kind=d.kind||"song";
 const lines=Array.isArray(d.lines)?d.lines:[],sig=JSON.stringify([d.caps,d.edge,d.mediaId&&d.whole?d.mediaId:"",d.title,d.section,lines,d.countdown,d.chordNotes,d.showTitle,d.layout]);
 const c=$("screenContent");if(sig!==shown){shown=sig;
  $("screenTitle").textContent=d.showTitle||d.kind==="bible"||d.kind==="text"?d.kind==="bible"&&d.reference?"":d.title||"":"";
  $("screenSection").textContent=d.kind==="bible"?(d.reference||d.section||""):d.kind==="lesson"&&lines[0]?.text!==d.section?d.section||"":"";
  $("screenLyrics").innerHTML=d.countdown?'<div class="cd-text">'+esc(d.countdown.text)+'</div><div class="cd-num"></div>':lines.map(l=>{const ch=Array.isArray(l.chords)&&l.chords.length?'<div class="chords">'+chordLine(l.chords,String(l.text||""))+"</div>":"";return'<div class="line">'+ch+"<div>"+(esc(l.text)||"&nbsp;")+"</div>"+(l.tr?'<div class="tr">'+esc(l.tr)+"</div>":"")+"</div>"}).join("")+(d.chordNotes?'<div class="chord-notes">'+esc(d.chordNotes)+"</div>":"");
  c.classList.remove("go-fade","go-rise");if(d.transition!=="cut"&&!monitorMode){void c.offsetWidth;c.classList.add(d.transition==="rise"?"go-rise":"go-fade")}
  clearInterval(cdTimer);if(d.countdown){const t=()=>{const s=Math.max(0,Math.ceil((d.countdown.until-Date.now())/1000)),n=c.querySelector(".cd-num");if(n)n.textContent=(s>=3600?Math.floor(s/3600)+":"+String(Math.floor(s%3600/60)).padStart(2,"0"):Math.floor(s/60))+":"+String(s%60).padStart(2,"0")};t();cdTimer=setInterval(t,250)}}
 fit(d);lastData=d;
}
/* a verse that comes up over the slide, large enough to read and never larger than its place */
let tk=null,tkM=null;function ticker(t){tk=t;$("screen").classList.toggle("has-ticker",!!t);(tkM??=import("./jwt-ticker.js")).then(m=>m.paint(tk,$("screenTicker"),id=>{if(monitorMode)parent.postMessage({tickerDone:id},location.origin);tk=null})).catch(()=>{})}
let vSig="",vNow=null;function drawVerse(v){const b=$("screenVerse");vNow=v;b.classList.toggle("on",!!v);if(!v){vSig="";return}const sig=JSON.stringify([v.ref,v.text,v.tr,v.full,innerWidth,innerHeight]);if(sig===vSig)return;vSig=sig;b.classList.toggle("full",!!v.full);b.children[0].textContent=v.ref||"";b.children[1].textContent=v.text||"";b.children[2].textContent=v.tr||"";b.children[2].hidden=!v.tr;const max=innerHeight*(v.full?.86:.6);let f=Math.min(innerHeight*(v.full?.1:.068),innerWidth*.06);for(let i=0;i<40;i++){b.style.fontSize=f+"px";const h=v.full?b.children[1].offsetHeight+b.children[2].offsetHeight+b.children[0].offsetHeight*1.6:b.offsetHeight;if(h<=max&&b.scrollWidth<=b.clientWidth+1)break;f*=.95}}
let lastData=null;document.fonts?.addEventListener?.("loadingdone",()=>{if(screenMode&&lastData)fit(lastData)});
/* chords sit over the letter they belong to: invisible lyric text keeps the spacing true at any size */
function chordLine(ch,text){let out="",at=0;ch.forEach(c=>{const p=Math.min(c.pos,text.length);out+='<span class="ghost">'+esc(text.slice(at,p))+'</span><b>'+esc(c.name)+"</b>";at=p});return out}
let stageData=null;
function drawStage(d){if(d.ready!==undefined)stageData=d;const x=stageData||{};$("stTitle").textContent=[x.title,x.section].filter(Boolean).join(", ");const put=(h,l,ch)=>h.innerHTML=(l||[]).map(q=>"<p>"+(ch&&q.chords?.length?'<span class="stc">'+q.chords.map(c=>esc(c.name)).join("   ")+"</span>":"")+esc(q.text)+"</p>").join("");$("stNow").classList.toggle("notes",!!x.notes);if(x.notes)$("stNow").innerHTML=String(x.notes).split("\n").map(t=>"<p>"+(esc(t)||"&nbsp;")+"</p>").join("");else put($("stNow"),x.stageLines||x.lines,true);put($("stNext"),x.nextLines);$("stNow").classList.toggle("off",!!(x.blank||x.clear||x.logo));if(x.stageMessage!==undefined){$("stMsg").textContent=x.stageMessage;$("stMsg").hidden=!x.stageMessage}
 const n=$("stNow");let s=innerWidth*.062;for(let i=0;i<30;i++){n.style.fontSize=s+"px";if(n.scrollHeight<=n.clientHeight+2)break;s*=.94}}
if(screenMode){
 $("console").remove();$("screen").hidden=stageMode;$("stageView").hidden=!stageMode;
 if(monitorMode)addEventListener("message",e=>{if(e.origin===location.origin&&e.source===parent)draw(e.data)});
 else if(castMode){navigator.presentation?.receiver?.connectionList.then(l=>{const pics={},on=c=>{c.onmessage=e=>{const m=JSON.parse(e.data);if(m.castPic){const p=pics[m.castPic]??=[];p[m.i]=m.t;if(p.filter(Boolean).length===m.n){castPics.set(m.castPic,p.join(""));delete pics[m.castPic];if(lastData?.mediaId===m.castPic){bgKey="";paintBackground(lastData)}}}else draw(m)};c.send(JSON.stringify({hello:1}))};l.connections.forEach(on);l.onconnectionavailable=e=>on(e.connection)})}
 else if(channel){let say=null;channel.onmessage=e=>{const a=e.data?.ask;if(a){if(!stageMode){if(a==="desk")say?.();else if(a==="close")window.close();else if(a==="fill"&&!document.fullscreenElement)document.documentElement.requestFullscreen?.().catch(()=>{})}return}if(e.data?.here||e.data?.gone)return;draw(e.data)};channel.postMessage({hello:1});
  /* the desk is told that this screen is here and whether it is full */
  if(!stageMode){say=()=>channel.postMessage({here:1,full:!!document.fullscreenElement||innerWidth>=screen.width&&innerHeight>=screen.height});say();setInterval(say,2000);document.addEventListener("fullscreenchange",say);addEventListener("resize",say);addEventListener("pagehide",()=>channel.postMessage({gone:1}))}}
 addEventListener("message",e=>{if(e.data?.jwtFill&&e.origin===location.origin&&!document.fullscreenElement)document.documentElement.requestFullscreen?.({navigationUI:"hide"}).catch(()=>{})});
 addEventListener("resize",()=>{if(stageMode)drawStage({});else{if(lastData)fit(lastData);if(vNow)drawVerse(vNow);if(tk)ticker(tk)}});
 if(stageMode){$("stMsg").hidden=true;const t=()=>{$("stClock").textContent=new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});const s=stageData?.startedAt?Math.floor((Date.now()-stageData.startedAt)/1000):0;$("stTimer").textContent=s?"On screen "+Math.floor(s/60)+":"+String(s%60).padStart(2,"0"):""};t();setInterval(t,1000)}
 else draw({ready:false,preset:"scene-emerald",dim:35});
 if(!monitorMode){document.body.addEventListener("click",()=>{if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>{})});
  if("wakeLock" in navigator){const w=()=>navigator.wakeLock.request("screen").catch(()=>{});w();document.addEventListener("visibilitychange",()=>{if(!document.hidden)w()})}
  addEventListener("keydown",e=>{if(["ArrowRight"," ","PageDown","ArrowLeft","PageUp"].includes(e.key)){e.preventDefault();channel?.postMessage({hello:1,move:["ArrowLeft","PageUp"].includes(e.key)?-1:1})}else if(e.key.toLowerCase()==="b")channel?.postMessage({hello:1,black:1})})}
}else desk();

/* ================= DESK ================= */
function desk(){
const P=window.JWTPacks;
let songs=[],packs=[],schedule=readLocal(ORDER_KEY,[]),pv=null,pvIndex=0,live=null,liveIndex=0,startedAt=0,loopTimer=null,screenWindow=null,stageWindow=null,mayEdit=false;
const look={preset:"scene-emerald",mediaId:null,fontSize:"48",face:"clear",layout:"center",transition:"fade",perSlide:"4",chords:false,title:false,tr:true,dim:"35",brightness:"100",loop:true,mute:true,ink:"white",caps:false,line:false,thick:false,gap:"normal",edge:"0",quick:true,auto:true,bible:"",bible2:"",...readLocal(LOOK_KEY,{})};
let black=false,clear=false,logo=false,noBg=false,test=false,alertText="",alertUntil=0,stageMessage="",banner=null,verse=null,moving=null;
/* What is on the screen is remembered, so a desk that is reloaded, left or opened twice carries on and never wipes the words */
const ME=uid(),LIVE_KEY="jwt_projector_live_v1";let hold=true,loaded=false;
const state=()=>({at:Date.now(),live,liveIndex,black,clear,logo,noBg,test,startedAt,stageMessage,alertText,alertUntil,banner,verse,ticker:moving});
function take(s){if(!s||typeof s!=="object")return;live=s.live?schedule.find(x=>x.id===s.live.id)||s.live:null;liveIndex=Number(s.liveIndex)||0;black=!!s.black;clear=!!s.clear;logo=!!s.logo;noBg=!!s.noBg;test=!!s.test;startedAt=s.startedAt||0;stageMessage=s.stageMessage||"";alertText=s.alertText||"";alertUntil=s.alertUntil||0;banner=s.banner||null;verse=s.verse&&(!s.verse.until||s.verse.until>Date.now())?s.verse:null;moving=s.ticker||null;clearInterval(loopTimer);if(live&&(!pv||pv.id===live.id)){pv=live;pvIndex=liveIndex}}
function carryOn(){if(!hold){send();return}const s=readLocal(LIVE_KEY,null);if(s?.live&&(connected()?Date.now()-s.at<432e5:Date.now()-s.at<6e5)){take(s);if(live&&!slidesOf(live).length)live=null;else runLoop()}send();paintSlides();renderSchedule()}
let remoteSessionUnsubscribe=null,remoteCommandsUnsubscribe=null,remoteSessionId=null,remoteExpiryTimer=null,processedRemoteCommands=new Set(),remoteCommandQueue=Promise.resolve(),currentServerProgrammeId=null,serverProgrammeRequest=0,desiredServerProgrammeId=null;
if(!Array.isArray(schedule))schedule=[];
const saveSchedule=()=>{try{localStorage.setItem(ORDER_KEY,JSON.stringify(schedule.filter(x=>x.id!=="server")))}catch{note("This computer is out of storage, the order was not saved")}},saveLook=()=>{try{localStorage.setItem(LOOK_KEY,JSON.stringify(look))}catch{}};
const note=t=>{$("status").textContent=t};
const toLines=t=>String(t||"").split(/\r?\n/).map((text,index)=>({text,index})).filter(l=>l.text.trim());

/* ---------- songs: the JWT library, hymn packages, and songs written here ---------- */
function mergeSongLibraries(primary,legacy){const merged=[],pos=new Map();for(const s of [...legacy,...primary]){if(!s||typeof s!=="object")continue;const id=s.id==null?"":String(s.id);if(id&&pos.has(id))merged[pos.get(id)]={...merged[pos.get(id)],...s};else{if(id)pos.set(id,merged.length);merged.push(s)}}return merged}
/* a programme handed over by publishing expires after 12 hours */
function isPublished(p){if(p?.status!=="approved"||!p.id||!p.publishedByUid)return false;const a=Number(p.publishedAt),b=Number(p.expiresAt);return Number.isFinite(a)&&Number.isFinite(b)&&a>0&&a<=Date.now()+6e4&&b>Date.now()&&b>a&&b-a<=432e5}
/* a playlist approved in service planning on this device stays available until its date has passed */
function isPlanned(p){const d=new Date();const today=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");return p?.status==="approved"&&p.id&&!p.publishedByUid&&Array.isArray(p.songIds)&&(!p.date||p.date>=today)}
const programmes=()=>readLocal("jwt02_programmes",[]).filter?.(p=>isPublished(p)||isPlanned(p))||[],KEPT="jwt_desk_services_v1",kept=()=>{const v=readLocal(KEPT,[]);return Array.isArray(v)?v:[]};
/* services made earlier in Computer Studio */
const older=()=>{const out=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith("jwt_computer_studio_programmes_"))readLocal(k,[]).forEach?.(p=>Array.isArray(p.slides)&&p.slides.length&&out.push({...p,id:"cs:"+p.id}))}}catch{}return out};
function loadSongs(){const arr=k=>{const v=readLocal(k,[]);return Array.isArray(v)?v:[]};songs=[...mergeSongLibraries(arr("jwt02_songs"),arr("jwt_songs_v1")).map(s=>({...s,from:"jwt"})),...P.mine.all().map(s=>({...s,from:"mine"})),...packs.flatMap(p=>p.songs.map((s,i)=>({...s,id:p.id+":"+(s.n||i+1),from:p.id,artist:s.author,hymnNumber:s.n})))];
 const F=$("songFrom"),v=F.value;F.innerHTML='<option value="">All songs</option><option value="jwt">JWT library</option><option value="mine">Written here</option>'+packs.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+"</option>").join("");F.value=[...F.options].some(o=>o.value===v)?v:"";fillServices();renderSongs()}
async function loadPacks(){packs=(await P.have()).packs;loadSongs();paintPacks()}
/* parts of a song in the order in which they are sung */
function partsOf(song){const S=[];let cur={heading:"",lines:[]};String(song?.lyrics||"").split(/\r?\n/).forEach((line,index)=>{const m=line.match(/^\s*\[(.+)\]\s*$/);if(m){if(cur.lines.length)S.push(cur);cur={heading:m[1],lines:[],head:true}}else if(line.trim())cur.lines.push({text:line,index});else if(cur.lines.length){S.push(cur);cur={heading:cur.heading,lines:[]}}});if(cur.lines.length||!S.length)S.push(cur);return S}
function makeSlides(song,order){let sections=partsOf(song);const want=order===undefined?song.order:order;if(Array.isArray(want)&&want.length){const by=h=>sections.filter(s=>s.heading.toLowerCase()===String(h).toLowerCase()),L=want.flatMap(by);if(L.length)sections=L}
 const tr=String(song.translation||"").split(/\r?\n/),max=Number(look.perSlide),out=[];sections.forEach(s=>{const L=s.lines.map(l=>({...l,...(tr[l.index]?.trim()?{tr:tr[l.index]}:{})})),words=l=>l.text.trim().split(/\s+/).length;if(!L.length)return out.push({heading:s.heading,lines:[]});
  /* the lines of a part are shared evenly, so no slide is left with one lonely line */
  let n=Math.ceil(L.length/max);while(n<L.length&&L.reduce((a,l)=>a+words(l),0)/n>44)n++;for(let i=0,at=0;i<n;i++){const c=Math.ceil((L.length-at)/(n-i));out.push({heading:s.heading,lines:L.slice(at,at+c)});at+=c}});return out}
function chordRow(song,i,text){const c=song?.chords;return Array.isArray(c)?c.filter(x=>x&&Number(x.line)===i&&x.name).map(x=>({pos:Math.max(0,Math.min(Number(x.pos)||0,text.length)),name:String(x.name)})).sort((a,b)=>a.pos-b.pos):[]}
const songItem=s=>({id:uid(),type:"song",title:s.title||"Untitled song",songId:s.id==null?null:String(s.id)});
const songOf=it=>it?.songId!=null?songs.find(s=>String(s.id)===it.songId):null;
const slidesOf=it=>!it?[]:it.slides||(it.type==="song"?(songOf(it)?makeSlides(songOf(it),it.order):[]):[]);
/* only official songs are kept for the Music Director; hymns from a package and songs written here are free to change */
const locked=it=>it?.type==="programme"||it?.type==="song"&&songOf(it)?.from==="jwt";

/* what the teacher or preacher reads. Only this desk and the stage display show it, never the church screen */
const notesOf=(it,i)=>String(it?.notes?.[i]??slidesOf(it)[i]?.note??"");
async function setNote(it,i,t){if(!it)return;(it.notes??={})[i]=t;saveSchedule();if(live?.id===it.id&&i===liveIndex)send();if(it.deck)try{const k=await media("readonly",s=>s.get(it.deck));if(k){(k.notes??={})[i]=t;await media("readwrite",s=>s.put(k));const m=decks.find(x=>x.id===k.id);if(m)m.notes=k.notes}}catch{}}

/* ---------- output ---------- */
function payload(it,i,o={}){const S=slidesOf(it),s=S[i],bg=it?.bg||look,song=songOf(it),full=!!s?.media,lines=(s?.lines||[]).map(l=>({text:l.text,chords:chordRow(song,l.index,l.text),tr:l.tr}));
 const base={preset:o.noBg&&!full?"plain":bg.preset||(bg.mediaId?"":"plain"),mediaId:full?s.media:o.noBg?null:bg.mediaId||null,whole:full,dim:full?0:Number(look.dim),brightness:full?100:Number(look.brightness),loop:full?false:look.loop,muted:full?false:look.mute,fontSize:Number(look.fontSize),face:look.face,transition:look.transition,ink:look.ink,caps:!!look.caps,line:!!look.line,thick:!!look.thick,gap:look.gap,edge:Number(look.edge)||0,test:!!o.test,blank:!!o.black,clear:!!o.clear,logo:!!o.logo,alert:o.alert||"",alertUntil:o.alertUntil||0,theme:localStorage.getItem("jwt_theme")||"emerald"};
 if(!s)return{...base,ready:false};const nx=after(it,i);
 return{...base,ready:true,kind:it.type,title:it.title,section:full?"":s.heading||"",reference:it.type==="bible"?s.heading||it.title:"",countdown:s.countdown||null,layout:s.align==="left"?"left":look.layout,showTitle:look.title,
  lines:lines.map(l=>({text:l.text,chords:look.chords?l.chords:[],...(look.tr&&l.tr?{tr:l.tr}:{})})),chordNotes:look.chords&&typeof song?.chords==="string"?song.chords.trim():"",stageLines:lines,nextLines:nx?slidesOf(nx[0])[nx[1]]?.lines?.slice(0,3)||[]:[]}}
/* what comes after a slide: the next slide of the same item, or the next item that has slides */
function after(it,i){if(slidesOf(it)[i+1])return[it,i+1];let k=schedule.findIndex(x=>x.id===it?.id);if(k<0)return null;while(schedule[++k])if(slidesOf(schedule[k]).length)return[schedule[k],0];return null}
const frame=(f,d)=>{try{f.contentWindow.postMessage(d,location.origin)}catch{}};let cast=null,lastSent=null;
function send(auto){if(auto===true&&(hold||!loaded))return;hold=false;const s=state(),d=say();lastSent=d;channel?.postMessage({...d,desk:ME,state:s});castSend(d);try{localStorage.setItem(LIVE_KEY,JSON.stringify(s))}catch{}dispatchEvent(new Event("jwt:desk"))}
function say(){const d={...payload(live,liveIndex,{black,clear,logo,noBg,test,alert:alertText,alertUntil}),stageMessage,startedAt,banner,verse,ticker:moving,notes:notesOf(live,liveIndex)};frame($("liveFrame"),d);const n=slidesOf(live).length;$("slideStatus").textContent=test?"Test picture":black?"Black":logo?"Logo":live?live.title+", "+(liveIndex+1)+" of "+n:"Nothing on screen";$("blank").setAttribute("aria-pressed",black);$("clearText").setAttribute("aria-pressed",clear);$("clearBg").setAttribute("aria-pressed",noBg);$("logo").setAttribute("aria-pressed",logo);$("testPic").setAttribute("aria-pressed",test);preview();paintStop();return d}
function paintStop(){$("stopShow").hidden=!live&&!connected()}
/* the small picture shows what comes next. When slides are chosen first and shown second, it shows the chosen one */
function preview(){const n=look.quick||live&&pv?.id===live.id&&pvIndex===liveIndex?live?after(live,liveIndex):pv?[pv,pvIndex]:null:pv?[pv,pvIndex]:null,s=n&&slidesOf(n[0])[n[1]];frame($("previewFrame"),n?payload(n[0],n[1]):{...payload(null,0),ready:false});$("nextSay").textContent=s?(n[0].id===live?.id?s.heading||"Same item":n[0].title):live?"This is the last slide":"";}
const TONE=h=>/^(chorus|kiitikio|korasi|pambio)/i.test(h)?"c":/^(bridge|daraja)/i.test(h)?"b":/^(pre|intro|end|tag|mwisho|mwanzo|inter)/i.test(h)?"e":"v";
const bgOf=(it,s)=>{const b=it?.bg||look,m=s?.media||b.mediaId;return m?thumbs.get(m)?"url("+thumbs.get(m)+")":"":String(b.preset).startsWith("scene-")?"url(../assets/img/scenes/"+encodeURIComponent(b.preset.slice(6))+"-thumb.webp)":""};
function cards(host,it,S,on,act){host.innerHTML=S.map((s,i)=>'<button type="button" class="card '+(i===on.live?"is-live ":"")+(i===on.pick?"is-pick ":"")+"t-"+TONE(s.heading||"")+(s.media?" whole":"")+'" data-i="'+i+'"><span class="pic" style="background-image:'+esc(bgOf(it,s))+'"><span>'+(s.countdown?esc(s.countdown.text)+"<br><b>"+(s.countdown.minutes?s.countdown.minutes+":00":"⏱")+"</b>":s.lines.map(l=>esc(l.text)).join("<br>"))+'</span></span><span class="tag"><b>'+(i+1)+"</b>"+esc(it?.type==="bible"?(s.heading||"").replace(/^.*\s(?=\d+:)/,""):s.heading||"")+"</span></button>").join("");host.onclick=e=>{const b=e.target.closest("[data-i]");if(b)act(Number(b.dataset.i))};(host.querySelector(".is-live")||host.querySelector(".is-pick"))?.scrollIntoView({block:"nearest"})}
function paintSlides(){const S=slidesOf(pv),H=$("previewSlides");$("previewTitle").textContent=pv?pv.title:"Nothing chosen";$("goLive").disabled=!S.length;$("goLive").hidden=look.quick&&!!live&&live.id===pv?.id;$("addToOrder").disabled=!pv;$("addToOrder").hidden=!!pv&&schedule.some(x=>x.id===pv.id);const song=songOf(pv);$("orderParts").hidden=!(pv?.type==="song"&&!pv.slides&&new Set(partsOf(song).map(s=>s.heading)).size>1);paintEdit();
 if(!S.length){H.innerHTML='<p class="none">'+(pv?"This item has no words yet.":"Choose a song, a Bible passage or an item of the service. Its slides appear here, and one tap puts a slide on the screen.")+"</p>";H.onclick=null;return}
 cards(H,pv,S,{live:live?.id===pv.id?liveIndex:-1,pick:look.quick?-1:pvIndex},k=>{pvIndex=k;if(look.quick)goLive(pv,k);else{paintSlides();preview()}});H.ondblclick=()=>goLive(pv,pvIndex)}
function showPreview(it,i=0){pv=it;pvIndex=i;if(!$("writer").hidden&&!wallOpen())closeWriter();paintSlides();preview();renderSchedule();dispatchEvent(new Event("jwt:desk"))}
function goLive(it,i=0){if(!it||!slidesOf(it).length)return;const s=slidesOf(it)[i];if(s?.countdown&&s.countdown.minutes)s.countdown.until=Date.now()+s.countdown.minutes*6e4;if(live?.id!==it.id)startedAt=Date.now();live=it;liveIndex=i;black=clear=logo=test=false;if(look.quick||pv?.id===it.id){pv=it;pvIndex=i}send();paintSlides();renderSchedule();runLoop();if(!connected()&&!told){told=true;note("It is live here. Connect the screen so the church can see it.")}}
let told=false,endAt=0;
function runLoop(){clearInterval(loopTimer);const it=live;if(it?.loop)loopTimer=setInterval(()=>{const n=slidesOf(live).length;if(live?.id===it.id&&n>1&&!black)goLive(live,(liveIndex+1)%n);else if(live?.id!==it.id)clearInterval(loopTimer)},it.loop*1000)}
function move(d){if(!live){if(pv)goLive(pv,pvIndex);else note("Nothing is on the screen yet. Choose a song first.");return}const n=liveIndex+d;if(n<0){setRemoteStatus("Already at the first slide");note("This is the first slide.");return}if(n>=slidesOf(live).length){const x=after(live,liveIndex);if(x&&Date.now()-endAt<6000){endAt=0;goLive(...x);return}endAt=Date.now();setRemoteStatus("Last slide of this item. Use next song to continue.");note(x?"Last slide. Press Next again for "+x[0].title:"Last slide of the service");return}endAt=0;goLive(live,n)}
function nextItem(d){const i=schedule.findIndex(x=>x.id===live?.id);let k=i<0?(d>0?0:-1):i+d;while(schedule[k]&&!slidesOf(schedule[k]).length)k+=d;if(!schedule[k]){const t=d>0?"End of the service order":"Already at the first item";setRemoteStatus(t);note(t);return}goLive(schedule[k],0)}
function setBlank(on){black=on;if(!on){clear=logo=noBg=test=false}send()}
function toggleChords(){look.chords=!look.chords;saveLook();paintLook()}
function dropServerItem(){const had=live?.id==="server";schedule=schedule.filter(x=>x.id!=="server");if(had){live=null;liveIndex=0}renderSchedule();paintSlides();if(had)send()}

/* ---------- service order ---------- */
const KIND={song:"Song",bible:"Bible",text:"Announcement",timer:"Countdown",media:"Pictures",lesson:"Document",programme:"Service"},KICO={song:"music",bible:"bible",text:"bell",timer:"clock",media:"image",lesson:"notes",programme:"plan"},ico=n=>'<svg class="ico" aria-hidden="true"><use href="../assets/icons/jwt-icons.svg#'+n+'"/></svg>';
function renderSchedule(){$("scheduleList").innerHTML=schedule.map((x,i)=>'<li draggable="true" data-i="'+i+'" class="'+(x.id===live?.id?"is-live ":"")+(x.id===pv?.id?"is-preview":"")+'"><button type="button" class="pick" data-a="pick">'+ico(KICO[x.type]||"notes")+"<span><b>"+esc(x.title)+"</b><small>"+(x.id===live?.id?"On screen":KIND[x.type]||"Item")+(slidesOf(x).length?", "+slidesOf(x).length+(slidesOf(x).length===1?" slide":" slides"):", no words")+'</small></span></button><span class="ord"><button type="button" data-a="up" aria-label="Move '+esc(x.title)+' up">↑</button><button type="button" data-a="down" aria-label="Move '+esc(x.title)+' down">↓</button><button type="button" data-a="del" aria-label="Remove '+esc(x.title)+'">×</button></span></li>').join("")||'<li class="none">Press Service to open a planned service, or choose something below and press Add to order.</li>'}
$("scheduleList").onclick=e=>{const b=e.target.closest("[data-a]");if(!b)return;const i=Number(b.closest("li").dataset.i),a=b.dataset.a;if(a==="pick")return showPreview(schedule[i]);if(a==="del")schedule.splice(i,1);else{const k=a==="up"?i-1:i+1;if(!schedule[k])return;[schedule[i],schedule[k]]=[schedule[k],schedule[i]]}saveSchedule();renderSchedule();paintSlides()};
$("scheduleList").ondblclick=e=>{const l=e.target.closest(".pick");if(l)goLive(schedule[Number(l.closest("li").dataset.i)],0)};
let drag=-1;$("scheduleList").ondragstart=e=>{drag=Number(e.target.closest("li")?.dataset.i);e.dataTransfer.effectAllowed="move"};$("scheduleList").ondragover=e=>{if(drag>=0)e.preventDefault()};$("scheduleList").ondrop=e=>{e.preventDefault();const t=e.target.closest("li[data-i]");if(drag<0||!t)return;const[x]=schedule.splice(drag,1);schedule.splice(Number(t.dataset.i),0,x);drag=-1;saveSchedule();renderSchedule()};
const addItem=(it,quiet)=>{if(!it)return;if(schedule.some(x=>x.id===it.id))return;schedule.push(it);saveSchedule();renderSchedule();if(!quiet){paintSlides();note(it.title+" added to the order")}};
/* services: planned in JWT, kept on this computer, or carried in a file */
function fillServices(){const s=$("programmeSelect"),A=programmes(),K=kept(),O=older(),g=(t,L)=>L.length?'<optgroup label="'+t+'">'+L.map(p=>'<option value="'+esc(p.id)+'">'+esc((p.date?p.date+", ":"")+(p.title||"Service"))+"</option>").join("")+"</optgroup>":"";s.innerHTML='<option value="">Choose a service</option>'+g("Planned and approved",A)+g("Kept on this computer",K)+g("From Computer Studio",O);note(songs.length+(songs.length===1?" song":" songs")+" ready"+(A.length?", "+A.length+" planned "+(A.length===1?"service":"services"):""))}
const slidesFrom=L=>L.map(x=>({heading:String(x.title||x.heading||""),lines:toLines(x.lines),align:x.align})).filter(x=>x.lines.length||x.heading);
function bookSong(b){const same=x=>String(x.title||"").trim().toLowerCase()===String(b.title||"").trim().toLowerCase();let s=songs.find(x=>String(x.id)===String(b.id))||songs.find(same);if(!s){if(!b.lyrics){note("This song has no words yet");return}s={id:"my-"+Date.now().toString(36),title:b.title,author:b.artist||"",lyrics:P.tidy(b.lyrics)};try{P.mine.save([s,...P.mine.all()])}catch{}loadSongs()}history.replaceState(null,"",location.pathname);const old=schedule.find(x=>x.songId===String(s.id));if(!old)addItem(songItem(s),true);showPreview(old||schedule.at(-1));note(s.title+" is in the order")}
function openService(id){const p=[...programmes(),...kept(),...older()].find(x=>String(x.id)===String(id));if(!p)return false;schedule=Array.isArray(p.items)?p.items.map(x=>({...x})):Array.isArray(p.slides)&&p.slides.length?[{id:uid(),type:"programme",title:p.title||"JWT service",slides:slidesFrom(p.slides)}]:(p.songIds||[]).map(id=>songs.find(s=>String(s.id)===String(id))).filter(Boolean).map(songItem);saveSchedule();showPreview(schedule[0]||null);$("serviceName").value=p.title||"";note((p.title||"Service")+" opened, "+schedule.length+" item"+(schedule.length===1?"":"s"));return true}
$("serviceMenu").onclick=()=>{fillServices();$("serviceSay").textContent="A file carries the whole order with its words, for another computer.";$("serviceBox").showModal()};
$("programmeSelect").onchange=e=>{const v=e.target.value;if(!v)return;if(schedule.length&&!confirm("Replace the order that is open now?")){e.target.value="";return}openService(v);$("serviceBox").close()};
$("clearSchedule").onclick=()=>{if(schedule.length&&confirm("Clear the service order? What is on screen now stays.")){schedule=[];saveSchedule();renderSchedule();paintSlides()}};
$("serviceSave").onclick=()=>{const t=$("serviceName").value.trim();if(!t||!schedule.length)return $("serviceSay").textContent=schedule.length?"Write a name first.":"The order is empty.";const L=kept().filter(x=>x.title!==t);L.unshift({id:"k"+Date.now(),title:t,items:schedule.filter(x=>x.id!=="server")});try{localStorage.setItem(KEPT,JSON.stringify(L.slice(0,40)));fillServices();$("serviceSay").textContent=t+" is kept on this computer."}catch{$("serviceSay").textContent="This computer is out of storage."}};
const give=(blob,name)=>{const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name.replace(/[^\p{L}\p{N} ._-]/gu,"").trim()||"JWT";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)};
$("serviceFile").onclick=()=>{if(!schedule.length)return $("serviceSay").textContent="The order is empty.";const t=$("serviceName").value.trim()||"JWT service",used=schedule.map(songOf).filter(Boolean).map(({from,...s})=>s);give(P.file({format:"jwt-service",version:1,title:t,items:schedule,songs:used}),t+".jwtservice");$("serviceSay").textContent="Saved. Own pictures and videos are not in the file, copy them separately."};
$("serviceOpen").onclick=()=>$("serviceInput").click();
$("serviceInput").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;try{const p=await P.unpack(await f.arrayBuffer());if(p.format!=="jwt-service"||!Array.isArray(p.items))throw 0;if(schedule.length&&!confirm("Replace the order that is open now?"))return;schedule=p.items.filter(x=>x&&typeof x==="object"&&x.title).map(x=>{const s=(p.songs||[]).find(s=>String(s.id)===x.songId),it={...x,id:uid()};if(it.type==="song"&&!it.slides&&!songs.some(k=>String(k.id)===x.songId)&&s)it.slides=makeSlides(s,x.order);return it});saveSchedule();showPreview(schedule[0]||null);$("serviceName").value=p.title||"";$("serviceBox").close();note((p.title||"Service")+" opened, "+schedule.length+" items")}catch{$("serviceSay").textContent="This is not a JWT service file."}};

/* order of parts */
$("orderParts").onclick=()=>{const it=pv,song=songOf(it),all=[...new Set(partsOf(song).map(s=>s.heading))],d=$("partsBox");let now=[...(it.order||song.order||partsOf(song).map(s=>s.heading).filter((h,i,a)=>h!==a[i-1]))];const paint=()=>{$("partsHave").innerHTML=all.map(h=>'<button type="button" class="t-'+TONE(h)+'" data-h="'+esc(h)+'">'+esc(h||"Words")+"</button>").join("");$("partsNow").innerHTML=now.map((h,i)=>'<button type="button" class="t-'+TONE(h)+'" data-n="'+i+'">'+esc(h||"Words")+"</button>").join("")||'<span class="fine">Tap a part above.</span>'};paint();$("partsHave").onclick=e=>{const b=e.target.closest("[data-h]");if(b){now.push(b.dataset.h);paint()}};$("partsNow").onclick=e=>{const b=e.target.closest("[data-n]");if(b){now.splice(Number(b.dataset.n),1);paint()}};d.returnValue="no";d.showModal();d.addEventListener("close",()=>{if(d.returnValue==="no")return;it.order=d.returnValue==="plain"?[]:now;saveSchedule();if(live?.id===it.id){liveIndex=Math.min(liveIndex,slidesOf(it).length-1);send()}showPreview(it,0)},{once:true})};

/* ---------- songs ---------- */
function renderSongs(){const q=$("songSearch").value.trim().toLowerCase(),F=$("songFrom").value,num=/^\d+$/.test(q),flat=t=>t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu," "),fq=flat(q).trim(),rank=s=>num&&String(s.hymnNumber||"")===q?0:flat(s.title||"").startsWith(fq)?1:flat(s.title||"").includes(fq)?2:3;
 const L=songs.filter(s=>(!F||s.from===F)&&(!q||num&&String(s.hymnNumber||"")===q||fq&&flat([s.title,s.artist,s.lyrics].join(" ")).includes(fq))).sort((a,b)=>(q?rank(a)-rank(b):0)||String(a.title).localeCompare(b.title)).slice(0,120);
 $("songList").innerHTML=L.map(s=>{const hit=fq&&!num&&String(s.lyrics||"").split(/\n/).find(l=>flat(l).includes(fq)&&!/^\[/.test(l));return'<div class="song"><button type="button" data-id="'+esc(s.id)+'"><b>'+(s.hymnNumber&&s.from!=="jwt"?'<i>'+esc(s.hymnNumber)+"</i> ":"")+esc(s.title||"Untitled song")+"</b><small>"+esc(hit||[s.artist,s.key&&"Key "+s.key,s.from==="mine"?"Written here":""].filter(Boolean).join(", "))+'</small></button><button type="button" class="plus" data-add="'+esc(s.id)+'" aria-label="Add '+esc(s.title)+' to the order">+</button></div>'}).join("")||'<p class="none">'+(q?'No song has these words. <button type="button" class="btn small" data-write>Write it</button>':songs.length?"No songs here yet.":"No songs on this computer yet. Open Hymns and Bibles for 100 old hymns, press Write a song, or open the Song Library once with internet.")+"</p>"}
$("songList").onclick=e=>{if(e.target.closest("[data-write]"))return openWriter({title:$("songSearch").value.trim()});const b=e.target.closest("[data-id],[data-add]");if(!b)return;const s=songs.find(s=>String(s.id)===(b.dataset.id??b.dataset.add));if(!s)return;if(b.dataset.add!=null)addItem(songItem(s));else showPreview(songItem(s))};$("songSearch").oninput=renderSongs;$("songFrom").onchange=renderSongs;$("refresh").onclick=loadPacks;
$("songSearch").onkeydown=e=>{if(e.key==="Enter"){$("songList").querySelector("[data-id]")?.click();e.target.blur()}};
function tab(n){document.querySelectorAll("[data-tab]").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.tab===n)));document.querySelectorAll(".tab").forEach(t=>t.hidden=t.id!=="tab-"+n);if(n==="bible")openBible();if(n==="packs")paintPacks();if(n==="docs")import("./jwt-decks.js").then(d=>navigator.onLine&&d.warm()).catch(()=>{})}
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>tab(b.dataset.tab));

/* ---------- writing a song, with the slides beside the words ---------- */
let wId=null,wDirty=false,wTimer=0;const wSong=()=>({title:$("wTitle").value.trim()||"New song",author:$("wAuthor").value.trim(),lyrics:/\S/.test($("wText").value)?P.tidy($("wText").value):""});
const DRAFT="jwt_desk_draft_v1";
function wPaint(){const s=wSong(),S=s.lyrics?makeSlides(s,[]):[];if(S.length)cards($("wSlides"),null,S,{live:-1,pick:-1},()=>{});else $("wSlides").innerHTML='<p class="none">The slides appear here.</p>'}
function wList(){const L=P.mine.all();$("wPick").innerHTML='<option value="">New song</option>'+L.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.title)+"</option>").join("");$("wPick").value=wId||"";$("wPick").hidden=!L.length;$("wDelete").hidden=!wId}
/* on a computer the wall for writing is always open, beside what the menu opens */
const wallOpen=()=>$("console").classList.contains("new-desk")&&innerWidth>1080;
function openWriter(o={}){if((o.id||o.title)&&wallOpen()&&wDirty&&$("wText").value.trim()&&$("wText").value!==o.lyrics&&!confirm("Take away the words that stand on the wall now?"))return;const d=!o.id&&!o.title&&readLocal(DRAFT,null),s=o.id||o.title?o:d||{};wId=s.id||null;$("wTitle").value=s.title||"";$("wAuthor").value=s.author||"";$("wText").value=s.lyrics||"";$("wSay").textContent=d?"Your unfinished song is back.":"";wDirty=!!d;$("slidesView").hidden=true;$("writer").hidden=false;$("console").classList.add("writing");wList();wPaint();$(s.title?"wText":"wTitle").focus()}
function closeWriter(){$("console").classList.remove("writing");$("writer").hidden=true;$("slidesView").hidden=false;paintSlides()}
$("writeSong").onclick=()=>openWriter();$("wClose").onclick=closeWriter;$("wPick").onchange=e=>{const s=P.mine.all().find(x=>x.id===e.target.value);if(wDirty&&!confirm("Leave the changes that are not saved?")){e.target.value=wId||"";return}wDirty=false;try{localStorage.removeItem(DRAFT)}catch{}openWriter(s||{id:"",title:""})};
$("writer").onsubmit=e=>e.preventDefault();$("writer").addEventListener("input",e=>{if(e.target===$("wPick"))return;wDirty=true;clearTimeout(wTimer);wTimer=setTimeout(()=>{wPaint();try{localStorage.setItem(DRAFT,JSON.stringify({id:wId,title:$("wTitle").value,author:$("wAuthor").value,lyrics:$("wText").value}))}catch{}},160)});
document.querySelector(".w-tools").addEventListener("click",e=>{const p=e.target.dataset?.part;if(!p)return;const T=$("wText"),n=p==="Verse"?" "+(T.value.match(/^\[Verse/gim)?.length+1||1):"",a=T.value.slice(0,T.selectionStart).replace(/\s+$/,""),z=T.value.slice(T.selectionEnd).replace(/^\s+/,""),put=(a?a+"\n\n":"")+"["+p+n+"]\n";T.value=put+(z?"\n"+z:"");T.focus();T.setSelectionRange(put.length,put.length);T.dispatchEvent(new Event("input",{bubbles:true}))});
$("wTidy").onclick=()=>{$("wText").value=wSong().lyrics;$("wText").dispatchEvent(new Event("input",{bubbles:true}))};
$("wPaste").onclick=async()=>{try{const t=await navigator.clipboard.readText(),T=$("wText");T.setRangeText(t,T.selectionStart,T.selectionEnd,"end");T.dispatchEvent(new Event("input",{bubbles:true}))}catch{$("wSay").textContent="Press Ctrl and V in the box to paste."}};
function wSave(){const s=wSong();if(!s.lyrics){$("wSay").textContent="Write the words first.";return null}if(!$("wTitle").value.trim())s.title=s.lyrics.split("\n").find(l=>l&&l[0]!=="[").slice(0,60);const L=P.mine.all(),id=wId||"my-"+Date.now().toString(36),o={...L.find(x=>x.id===id),...s,id};try{P.mine.save([o,...L.filter(x=>x.id!==id)]);localStorage.removeItem(DRAFT)}catch{$("wSay").textContent="This computer is out of storage.";return null}wId=id;wDirty=false;$("wTitle").value=o.title;loadSongs();wList();$("wSay").textContent="Saved on this computer.";return songs.find(x=>x.id===id)}
$("wSave").onclick=wSave;$("wOrder").onclick=()=>{const s=wSave();if(!s)return;const old=schedule.find(x=>x.songId===s.id);if(!old)addItem(songItem(s),true);showPreview(old||schedule.at(-1));note(s.title+" is in the order")};let wall=null;$("wShow").onclick=()=>{if(!$("wTitle").value.trim()&&/\S/.test($("wText").value)){const S=makeSlides({lyrics:P.tidy($("wText").value)},[]);if(!wall||!schedule.some(x=>x.id===wall.id)&&live?.id!==wall.id)wall={id:uid(),type:"text"};Object.assign(wall,{title:S[0].lines[0]?.text.slice(0,60)||"Notice",slides:S});showPreview(wall,0);goLive(wall,0);$("wSay").textContent="It is on the screen. Give it a title if you want to keep it.";return}const s=wSave();if(s){const it=schedule.find(x=>x.songId===s.id)||songItem(s);goLive(it,0);showPreview(it,0)}};
$("wDelete").onclick=()=>{if(!wId||!confirm("Delete this song from this computer?"))return;P.mine.save(P.mine.all().filter(x=>x.id!==wId));wId=null;wDirty=false;loadSongs();openWriter({id:"",title:""})};

/* ---------- the Bible ---------- */
const bibles=new Map;let bAt=null;const bRec=async id=>{if(!id)return null;if(!bibles.has(id)){const r=await P.bible(id).catch(()=>null);if(r)bibles.set(id,r)}return bibles.get(id)||null},short=r=>r.short||r.id;
async function openBible(){const H=(await P.have()).bibles.filter(id=>id),st=$("bibleStatus"),on=H.length>0;for(const i of["bibleVer","bibleTwo","bibleBook","bibleChap"])$(i).hidden=!on;$("bibleRef").disabled=!on;if(!on){st.innerHTML='No Bible on this computer yet. It is downloaded once, then works without internet. <button type="button" class="btn small gold" id="bGet">Get the Kiswahili and English Bibles</button>';$("bibleList").innerHTML="";$("bGet").onclick=async e=>{e.target.disabled=true;try{for(const id of["NENO","WEB"])await P.get(id,p=>{st.lastChild.textContent=(id==="NENO"?"Kiswahili ":"English ")+Math.round(p*100)+"%"});openBible()}catch{st.textContent="The download did not finish. Check the internet and try again."}};return}
 const names=await Promise.all(H.map(bRec));if(!H.includes(look.bible))look.bible=H.includes("NENO")?"NENO":H[0];if(!H.includes(look.bible2)||look.bible2===look.bible)look.bible2="";$("bibleVer").innerHTML=names.map(r=>'<option value="'+esc(r.id)+'">'+esc(short(r))+"</option>").join("");$("bibleVer").value=look.bible;$("bibleTwo").innerHTML='<option value="">One language</option>'+names.filter(r=>r.id!==look.bible).map(r=>'<option value="'+esc(r.id)+'">with '+esc(short(r))+"</option>").join("");$("bibleTwo").value=look.bible2;$("bibleTwo").hidden=names.length<2;
 const r=await bRec(look.bible);$("bibleBook").innerHTML=Object.values(r.books).map(b=>'<option value="'+b.code+'">'+esc(b.name)+"</option>").join("");if(!bAt||!r.books[bAt.code])bAt={code:"JHN",ch:3,v:0};chapter()}
async function chapter(scroll=true){const r=await bRec(look.bible),b=r.books[bAt.code];if(!b)return;if(!b.chapters[bAt.ch])bAt.ch=Number(Object.keys(b.chapters)[0]);$("bibleBook").value=b.code;$("bibleChap").innerHTML=Object.keys(b.chapters).map(c=>"<option>"+c+"</option>").join("");$("bibleChap").value=bAt.ch;const C=b.chapters[bAt.ch];$("bibleStatus").textContent=b.name+" "+bAt.ch+". Tap a verse to show it. The next key goes on to the next verse.";$("bibleList").innerHTML=Object.keys(C).map(v=>'<button type="button" data-v="'+v+'"'+(Number(v)>=bAt.v&&Number(v)<=(bAt.to||bAt.v)?' class="hit"':"")+"><b>"+v+"</b> "+esc(C[v])+"</button>").join("");if(scroll)$("bibleList").querySelector(".hit")?.scrollIntoView({block:"center",inline:"center"});else $("bibleList").scrollTop=$("bibleList").scrollLeft=0}
/* each verse is a slide, and a long verse becomes two. The second Bible stands under the first in smaller letters */
async function passage(code,ch,from,to,rec){const r=rec||await bRec(look.bible),r2=await bRec(rec&&rec.id===look.bible2?look.bible:look.bible2),b=r.books[code],C=b.chapters[ch],D=r2?.books[code]?.chapters[ch],V=Object.keys(C).map(Number).filter(v=>v>=from&&v<=to),S=[];const cut=(t,n)=>{if(n<2)return[t];const w=t.split(/\s+/),out=[];let at=0;for(let i=0;i<n;i++){let end=i===n-1?w.length:Math.round(w.length*(i+1)/n);if(i<n-1)for(let k=0;k<7;k++){if(/[,;:.!?]$/.test(w[end+k-1]||"")){end+=k;break}if(/[,;:.!?]$/.test(w[end-k-1]||"")){end-=k;break}}out.push(w.slice(at,end).join(" "));at=end}return out};
 for(const v of V){const n=Math.ceil(C[v].split(/\s+/).length/(D?30:42)),A=cut(C[v],n),Z=D?.[v]?cut(D[v],n):[];A.forEach((t,i)=>S.push({heading:b.name+" "+ch+":"+v,verse:v,lines:[{text:t,index:0,...(Z[i]?{tr:Z[i]}:{})}]}))}const L=V.length;return{id:uid(),type:"bible",title:b.name+" "+ch+(L===Object.keys(C).length?"":":"+V[0]+(L>1?"-"+V.at(-1):""))+" "+short(r),slides:S}}
$("bibleList").onclick=async e=>{const b=e.target.closest("[data-v]"),g=e.target.closest("[data-go]");if(g){const[c,ch,v]=g.dataset.go.split("|");bAt={code:c,ch:Number(ch),v:Number(v)};$("bibleRef").value="";return chapter()}if(!b)return;const v=Number(b.dataset.v),range=bAt.v&&bAt.to>bAt.v&&v>=bAt.v&&v<=bAt.to,it=await passage(bAt.code,bAt.ch,range?bAt.v:1,range?bAt.to:999),i=Math.max(0,it.slides.findIndex(s=>s.verse===v));if(look.quick){goLive(it,i);showPreview(it,i)}else showPreview(it,i);$("bibleList").querySelectorAll("[data-v]").forEach(x=>x.classList.toggle("now",x===b))};
$("bibleVer").onchange=e=>{look.bible=e.target.value;saveLook();openBible()};$("bibleTwo").onchange=e=>{look.bible2=e.target.value;saveLook()};$("bibleBook").onchange=e=>{bAt={code:e.target.value,ch:1,v:0};chapter(false)};$("bibleChap").onchange=e=>{bAt={...bAt,ch:Number(e.target.value),v:0,to:0};chapter(false)};
let bTimer=0;async function find(go){const q=$("bibleRef").value.trim(),r=await bRec(look.bible);if(!r||!q)return q||chapter();const m=P.ref(r,q);if(m&&!m.bad){bAt={code:m.book.code,ch:m.chapter,v:m.from,to:m.to};await chapter();if(go){const it=await passage(m.book.code,m.chapter,m.from||1,m.from?m.to:999);if(!it.slides.length)return $("bibleStatus").textContent="Those verses were not found.";showPreview(it,0)}return}
 if(m?.bad)return $("bibleStatus").textContent=m.book.name+" does not have that chapter.";if(q.length<3)return;const L=P.search(r,q);$("bibleStatus").textContent=L.length?(L.length>=80?"The first 80 verses":L.length+(L.length===1?" verse":" verses"))+" with these words":"No passage or words like this in "+short(r)+".";$("bibleList").innerHTML=L.map(x=>'<button type="button" data-go="'+x.book.code+"|"+x.chapter+"|"+x.verse+'"><b>'+esc(x.book.name)+" "+x.chapter+":"+x.verse+"</b> "+esc(x.text)+"</button>").join("")}
$("bibleRef").oninput=()=>{clearTimeout(bTimer);bTimer=setTimeout(find,260)};$("bibleRef").onkeydown=e=>{if(e.key==="Enter"){clearTimeout(bTimer);find(true)}};
function bibleSlides(ref,verses){const out=[];let c=[],n=0;verses.forEach(v=>{const w=v.split(/\s+/).length;if(c.length&&n+w>46){out.push(c);c=[];n=0}c.push(v);n+=w});if(c.length)out.push(c);return{id:uid(),type:"bible",title:ref,slides:out.map(l=>({heading:ref,lines:l.map((text,index)=>({text,index}))}))}}
$("verseAdd").onclick=()=>{const v=toLines($("verseText").value).map(l=>l.text);if(v.length)showPreview(bibleSlides($("verseRef").value.trim()||"Bible",v))};

/* ---------- messages ---------- */
$("annAdd").onclick=()=>{const h=$("annHead").value.trim(),p=$("annText").value.split(/\n\s*\n/).map(toLines).filter(x=>x.length);if(!h&&!p.length)return;showPreview({id:uid(),type:"text",title:h||p[0][0].text,loop:Number($("annLoop").value)||0,slides:(p.length?p:[[]]).map(lines=>({heading:"",lines}))})};
$("cdAdd").onclick=()=>{const text=$("cdText").value.trim(),at=$("cdAt").value,c={text};if(at){const d=new Date();const[h,m]=at.split(":");d.setHours(+h,+m,0,0);if(d<Date.now())d.setDate(d.getDate()+1);c.until=+d}else{c.minutes=Math.max(1,Math.min(180,Number($("cdMin").value)||5));c.until=Date.now()+c.minutes*6e4}showPreview({id:uid(),type:"timer",title:text||"Countdown",slides:[{heading:"",lines:[],countdown:c}]})};
$("alertShow").onclick=()=>{alertText=$("alertText").value.trim();alertUntil=Date.now()+2e4;send()};$("alertHide").onclick=()=>{alertText="";alertUntil=0;send()};$("stageSend").onclick=()=>{stageMessage=$("stageText").value.trim();send();note(stageMessage?"Message sent to the stage":"Stage message removed")};

/* ---------- pictures and videos ---------- */
const thumbs=new Map,mediaItem=L=>({id:uid(),type:"media",title:L.length===1?L[0].name.split("/").pop().replace(/\.[^.]+$/,""):L.length+" pictures",slides:L.map(m=>({heading:m.name.split("/").pop().replace(/\.[^.]+$/,""),lines:[],media:m.id}))});let own=[];
async function refreshMedia(){try{let r=await media("readonly",s=>s.getAll());thumbs.forEach(u=>URL.revokeObjectURL(u));thumbs.clear();paintDocs(r.filter(m=>m.type==="jwt/deck"));own=r.filter(m=>m.type!=="jwt/deck");r=own.filter(m=>!m.deck);own.filter(m=>m.deck).forEach(m=>thumbs.set(m.id,URL.createObjectURL(m.blob)));$("mediaList").innerHTML="";r.forEach(m=>{const d=document.createElement("div"),u=URL.createObjectURL(m.blob),v=m.type.startsWith("video/");if(!v)thumbs.set(m.id,u);d.className="bg-own";d.innerHTML='<button type="button" class="bg-tile" data-media="'+esc(m.id)+'">'+(v?'<video src="'+u+'#t=1" muted preload="metadata"></video>':'<img alt="" loading="lazy" src="'+u+'">')+"<span>"+esc(m.name.split("/").pop())+'</span></button><button type="button" class="kill" data-kill="'+esc(m.id)+'" aria-label="Remove '+esc(m.name)+'">×</button><button type="button" class="as-slide" data-slide="'+esc(m.id)+'">'+(v?"Play it":"Show it")+"</button>";$("mediaList").append(d)});$("mediaStatus").textContent=r.length?"Kept on this computer. Show it puts the whole picture on the screen, or plays the video with its sound.":"Your own pictures and videos stay on this computer. Slides from PowerPoint can be saved as pictures and added as a folder.";markBg();paintSlides()}catch{$("mediaStatus").textContent="This browser would not open its storage."}}
async function importFiles(files){const v=[...files].filter(f=>f.type.startsWith("image/")||["video/mp4","video/webm"].includes(f.type)).sort((a,b)=>(a.webkitRelativePath||a.name).localeCompare(b.webkitRelativePath||b.name,undefined,{numeric:true}));if(!v.length){$("mediaStatus").textContent="Choose pictures, MP4 or WebM videos.";return}const put=[];let full=false;for(const f of v)try{const m={id:"m"+uid(),name:f.webkitRelativePath||f.name,type:f.type,blob:f,added:Date.now()};await media("readwrite",s=>s.put(m));put.push(m)}catch{full=true;break}await refreshMedia();if($("asSlides").checked&&put.length){const it=mediaItem(put);addItem(it,true);showPreview(it);note(it.title+" added to the order")}if(full)$("mediaStatus").textContent="Storage is full. "+put.length+" added."}
function markBg(){const b=$("bgItem").checked&&pv?.bg||look;document.querySelectorAll("[data-preset]").forEach(x=>x.setAttribute("aria-pressed",String(!b.mediaId&&x.dataset.preset===b.preset)));document.querySelectorAll("[data-media]").forEach(x=>x.setAttribute("aria-pressed",String(b.mediaId===x.dataset.media)))}
function setBg(b){noBg=false;if($("bgItem").checked&&pv){pv.bg=b;saveSchedule()}else{Object.assign(look,b);saveLook()}send();paintSlides();markBg()}
$("presets").onclick=e=>{const b=e.target.closest("[data-preset]");if(b)setBg({preset:b.dataset.preset,mediaId:null})};$("mediaList").onclick=async e=>{const k=e.target.closest("[data-kill]"),s=e.target.closest("[data-slide]"),b=e.target.closest("[data-media]");if(k){if(confirm("Remove this from this computer?")){await media("readwrite",s=>s.delete(k.dataset.kill));if(look.mediaId===k.dataset.kill)setBg({preset:"scene-emerald",mediaId:null});refreshMedia()}}else if(s){const it=mediaItem(own.filter(m=>m.id===s.dataset.slide));if(look.quick)goLive(it,0);showPreview(it)}else if(b)setBg({preset:"",mediaId:b.dataset.media})};$("bgItem").onchange=markBg;
$("chooseFiles").onclick=()=>$("mediaFiles").click();$("chooseFolder").onclick=()=>$("folderFiles").click();for(const i of["mediaFiles","folderFiles"])$(i).onchange=async e=>{await importFiles(e.target.files);e.target.value=""};

/* ---------- PowerPoint, PDF and Word ---------- */
/* the readers of files are fetched beforehand, so the first file opens without internet too */
if(!/Android|iPhone/.test(navigator.userAgent))setTimeout(()=>{if(navigator.onLine)import("./jwt-decks.js").then(d=>d.warm()).catch(()=>{})},9000);
let decks=[];const deckItem=k=>({id:uid(),type:k.words?"lesson":"media",title:k.name,deck:k.id,notes:{...k.notes},slides:JSON.parse(JSON.stringify(k.slides))});
function paintDocs(L){decks=L.sort((a,b)=>b.added-a.added);$("docList").innerHTML=decks.map(k=>{const p=k.slides.find(s=>s.media&&thumbs.get(s.media)),n=k.slides.length;return'<article class="doc" data-deck="'+esc(k.id)+'"><span class="doc-pic" data-pic="'+esc(k.slides.find(s=>s.media)?.media||"")+'">'+ico("notes")+"</span><div><b>"+esc(k.name)+"</b><small>"+esc(k.kind)+", "+n+(n===1?" slide":" slides")+'</small></div><button type="button" class="btn small gold" data-open>Open</button>'+(k.kind==="PowerPoint"?"":'<button type="button" class="btn small" data-ppt>To PowerPoint</button>')+'<button type="button" class="btn small" data-drop aria-label="Remove '+esc(k.name)+'">Remove</button></article>'}).join("");setTimeout(()=>$("docList").querySelectorAll("[data-pic]").forEach(e=>{const t=thumbs.get(e.dataset.pic);if(t){e.style.backgroundImage="url("+t+")";e.textContent=""}}))}
async function openDocs(files){const say=t=>$("docSay").textContent=t,R=await import("./jwt-decks.js").catch(()=>null);if(!R)return say("Connect to the internet once, then this works without it too.");const b=$("docOpen");b.disabled=true;let last=null;
 for(const f of files)try{say("Opening "+f.name);const d=await R.readDeck(f,t=>say(f.name+". "+t)),id="k"+uid(),ids=[];
   try{for(const p of d.pictures||[]){const m={id:"m"+uid(),name:p.label,type:p.blob.type,blob:p.blob,deck:id,added:Date.now()};await media("readwrite",s=>s.put(m));ids.push([m.id,p.label])}const slides=d.slides?d.slides.map(({pic,...s})=>pic==null?s:{...s,media:ids[pic][0]}):ids.map(([m,heading])=>({heading,lines:[],media:m}));last={id,name:d.name,type:"jwt/deck",kind:d.kind,words:!!d.slides,slides,notes:d.notes||{},added:Date.now()};await media("readwrite",s=>s.put(last))}catch(e){for(const[i]of ids)await media("readwrite",s=>s.delete(i)).catch(()=>{});throw Error("This device has no space left for this file. Remove an older one first.")}
   say(d.name+" is ready, "+last.slides.length+" slides."+(d.more?" "+d.more:""))}catch(e){last=null;say(/import|fetch|module/i.test(e?.message||"")?"Connect to the internet once, then this works without it too.":e.message||"This file could not be opened.")}
 b.disabled=false;await refreshMedia();if(last){const it=deckItem(last);addItem(it,true);showPreview(it);note(last.name+" is in the order. Tap a slide to show it.");document.querySelector('#deskPages [data-pg="slides"]')?.click();$("console").classList.remove("adding")}}
async function savePpt(k,b){const say=t=>$("docSay").textContent=t;b.disabled=true;try{const W=await import("./jwt-pptx.js"),pics=await Promise.all(k.slides.map(s=>s.media?media("readonly",x=>x.get(s.media)):null));give(await W.pptx(k,pics.map(m=>m?.blob),(i,n)=>say("Slide "+i+" of "+n)),k.name+".pptx");say(k.name+".pptx is in your Downloads."+(k.kind==="PDF"?" Each page is a picture on its own slide, so the words of the page cannot be changed, but you can add words on top.":""))}catch(e){console.error(e);say("The PowerPoint file could not be made. Close other programs and try again.")}b.disabled=false}
$("docOpen").onclick=()=>$("docFile").click();$("docFile").onchange=async e=>{const F=[...e.target.files];e.target.value="";if(F.length)await openDocs(F)};
$("docList").onclick=async e=>{const k=decks.find(x=>x.id===e.target.closest("[data-deck]")?.dataset.deck);if(!k)return;if(e.target.closest("[data-drop]")){if(!confirm("Remove "+k.name+" from this device?"))return;for(const s of k.slides)if(s.media)await media("readwrite",x=>x.delete(s.media));await media("readwrite",x=>x.delete(k.id));schedule=schedule.filter(x=>!x.slides?.some(s=>s.media&&k.slides.some(t=>t.media===s.media)));saveSchedule();renderSchedule();return refreshMedia()}if(e.target.closest("[data-ppt]"))return savePpt(k,e.target.closest("button"));const it=deckItem(k);addItem(it,true);showPreview(it);document.querySelector('#deskPages [data-pg="slides"]')?.click();$("console").classList.remove("adding")};
for(const t of["dragover","drop"])$("console").addEventListener(t,e=>{if(![...e.dataTransfer?.types||[]].includes("Files"))return;e.preventDefault();if(t==="drop"&&e.dataTransfer.files.length){const F=[...e.dataTransfer.files],D=F.filter(f=>/\.(pptx?|ppsx?|pdf|docx?|odp|odt)$/i.test(f.name)),P2=F.filter(f=>/^(image|video)\//.test(f.type));if(D.length){tab("docs");openDocs(D)}if(P2.length){tab("media");importFiles(P2)}}});

/* ---------- hymns and Bibles to download ---------- */
async function paintPacks(){const h=await P.have(),box=$("packList"),row=(x,on,mine)=>'<div class="pack'+(on?" on":"")+'"><span>'+ico(x.kind==="bible"?"bible":"music")+"</span><div><b>"+esc(x.name)+"</b><small>"+esc(x.say)+"</small><small>"+esc(x.by||"")+'</small></div><button type="button" class="btn small'+(on?"":" gold")+'" data-'+(on?"drop":"get")+'="'+esc(x.id)+'" data-kind="'+x.kind+'">'+(on?"Remove":"Download, "+x.size)+"</button></div>";
 const extra=h.packs.filter(p=>!P.LIST.some(l=>l.id===p.id)).map(p=>({id:p.id,kind:"songs",name:p.name||"Songs",say:p.songs.length+" songs",by:p.licence||"Brought in from a file"}));box.innerHTML=P.LIST.map(x=>row(x,x.kind==="bible"?h.bibles.includes(x.id):h.packs.some(p=>p.id===x.id))).join("")+extra.map(x=>row(x,true)).join("")}
$("packList").onclick=async e=>{const b=e.target.closest("[data-get],[data-drop]");if(!b)return;const say=t=>$("packSay").textContent=t;if(b.dataset.drop!=null){if(!confirm("Remove it from this computer?"))return;await P.remove(b.dataset.kind,b.dataset.drop);bibles.delete(b.dataset.drop);return loadPacks()}b.disabled=true;try{const p=await P.get(b.dataset.get,v=>b.textContent=Math.round(v*100)+"%");say(p.name+" is ready, also without internet.");await loadPacks()}catch(x){b.disabled=false;b.textContent="Try again";say(navigator.onLine?"The download did not finish. Try again.":"Connect to the internet once to download it.")}};
$("bringSongs").onclick=()=>$("songFiles").click();
$("songFiles").onchange=async e=>{const F=[...e.target.files],say=t=>$("packSay").textContent=t;e.target.value="";let all=[],got=0,bad=[];for(const f of F)try{const r=await P.readFile(f);if(r.pack){const p=await P.keep(r.pack);if(p.format==="jwt-bible")bibles.delete(p.id);got++}else if(r.songs.length)all.push(...r.songs);else bad.push(f.name)}catch{bad.push(f.name)}
 if(all.length>3){const n=F.length===1?F[0].name.replace(/\.[^.]+$/,""):"Songs "+new Date().toLocaleDateString();if(confirm("Found "+all.length+" songs.\nFirst: "+all[0].title+"\nLast: "+all.at(-1).title+"\n\nKeep them as one package called "+n+"?")){await P.keep({format:"jwt-songs",version:1,id:"file-"+Date.now().toString(36),name:n,songs:all});got++}}
 else if(all.length){P.mine.save([...all.map((s,i)=>({...s,id:"my-"+Date.now().toString(36)+i})),...P.mine.all()]);got++}
 await loadPacks();say((got?all.length?all.length+(all.length===1?" song is ready.":" songs are ready."):"The package is ready.":"")+(bad.length?" Could not read "+bad.join(", ")+".":""))};
$("sharePack").onclick=()=>{const L=P.mine.all();if(!L.length)return $("packSay").textContent="No songs were written here yet.";give(P.file({format:"jwt-songs",version:1,id:"team-"+Date.now().toString(36),name:"JWT songs written on the desk",songs:L.map(({id,...s})=>s)}),"JWT songs.jwtpack");$("packSay").textContent=L.length+" songs saved. Send the file by Bluetooth or USB, and open it here on the other computer."};

/* ---------- look ---------- */
const FIELDS=[["fontSize","fontSize"],["layout","layout"],["transition","transition"],["perSlide","perSlide"],["dim","dim"],["brightness","brightness"],["ink","ink"],["gap","gap"],["edge","edge"]],SWITCH=[["titleToggle","title"],["trToggle","tr"],["loopVideo","loop"],["muteVideo","mute"],["capsToggle","caps"],["lineToggle","line"],["thickToggle","thick"],["quickToggle","quick"]];
function paintLook(auto){for(const[id,k]of FIELDS)$(id).value=look[k];for(const[id,k]of[["chordToggle","chords"],...SWITCH])$(id).setAttribute("aria-pressed",String(!!look[k]));$("sizeSay").textContent=look.fontSize;$("console").dataset.face=look.face;for(const b of $("fontList").children)b.setAttribute("aria-pressed",String(b.dataset.font===look.face));$("autoShow").checked=!!look.auto;if(auto==="quiet")say();else send(auto)}
const newLines=()=>{if(live)liveIndex=Math.min(liveIndex,Math.max(0,slidesOf(live).length-1));if(pv)pvIndex=Math.min(pvIndex,Math.max(0,slidesOf(pv).length-1));paintSlides();if(!$("writer").hidden)wPaint()};
for(const[id,k]of FIELDS)$(id).oninput=e=>{look[k]=e.target.value;saveLook();if(k==="perSlide")newLines();paintLook()};
for(const[id,k]of SWITCH)$(id).onclick=()=>{look[k]=!look[k];saveLook();paintLook();if(k==="quick")paintSlides()};$("chordToggle").onclick=toggleChords;
const LOOKS={bold:{face:"clear",fontSize:"60",layout:"center",perSlide:"4",dim:"35",ink:"white",caps:false,line:false},calm:{face:"editorial",fontSize:"48",layout:"center",perSlide:"4",dim:"45",ink:"white",caps:false,line:false},read:{face:"clear",fontSize:"48",layout:"left",perSlide:"5",dim:"60",ink:"white",caps:false,line:false},camera:{face:"clear",fontSize:"48",layout:"lower",perSlide:"2",dim:"0",ink:"white",caps:false,line:true}};
document.querySelector(".quick-looks").onclick=e=>{const l=LOOKS[e.target.dataset?.look];if(!l)return;Object.assign(look,l);saveLook();newLines();paintLook()};
const setFont=d=>{look.fontSize=String(Math.max(24,Math.min(120,Number(look.fontSize)+d)));saveLook();paintLook()};
$("fontList").onclick=e=>{const b=e.target.closest("[data-font]");if(b){look.face=b.dataset.font;saveLook();paintLook()}};$("sizeLess").onclick=()=>setFont(-4);$("sizeMore").onclick=()=>setFont(4);
$("openFonts").onclick=()=>{document.querySelector('#deskPages [data-pg="find"]')?.click();tab("look");$("tab-look").scrollTop=0};
/* stop: the words go, or the screen closes too */
$("stopShow").onclick=()=>{$("stopClose").hidden=!connected();$("stopBox").returnValue="no";$("stopBox").showModal()};
$("stopBox").addEventListener("close",()=>{const v=$("stopBox").returnValue;$("stopBox").returnValue="";if(v!=="off"&&v!=="close")return;clearInterval(loopTimer);banner=verse=moving=null;live=null;liveIndex=0;startedAt=0;black=clear=logo=noBg=test=false;alertText="";alertUntil=0;stageMessage="";send();paintSlides();renderSchedule();if(v==="close"){try{stageWindow?.close()}catch{}stageWindow=null;armed=false;$("closeScreen").onclick();setTimeout(()=>{if(connected())note("The slide window did not close by itself. Close it on the other screen.")},2600)}note(v==="close"?"Projection stopped and the screen is closed.":"Projection stopped. The screen shows JWT.")});
/* words of an official song may only be changed by the Music Director or an admin */
/* the media leader, and a person who was chosen for the projector on a coming day, may open the desk too */
async function servesHere(uid){const d=new Date(),t=new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10),k="jwt_desk_day:"+uid;try{const o=await getDoc(doc(db,"settings","offices"));if(o.data()?.media===uid)return true;const L=await getDocs(query(collection(db,"mediaDays"),where("date",">=",t))),D=L.docs.map(x=>x.data()).filter(x=>(x.slots||[]).some(v=>v.part==="Projector"&&v.uids?.includes(uid))).map(x=>x.date).sort();try{D.length?localStorage.setItem(k,D.at(-1)):localStorage.removeItem(k)}catch{}return D.length>0}catch{try{return(localStorage.getItem(k)||"")>=t}catch{return false}}}
function paintEdit(){const b=$("editSlide");b.disabled=!pv||!slidesOf(pv).length||!!slidesOf(pv)[pvIndex]?.countdown||!!slidesOf(pv)[pvIndex]?.media;b.hidden=b.disabled;b.lastChild.textContent=mayEdit||!locked(pv)?"Edit words":"Ask the MD to edit"}
$("editSlide").onclick=()=>{if(!pv)return;if(!mayEdit&&locked(pv))return note("Song words can only be changed by the Music Director. Ask the MD to sign in here or correct the song in the library.");const own=songOf(pv);if(pv.type==="song"&&!pv.slides&&own?.from==="mine")return openWriter(own);const S=slidesOf(pv).map(s=>({...s,lines:s.lines.map(l=>({...l}))})),d=$("dlg");$("dlgText").value=S[pvIndex].lines.map(l=>l.text).join("\n");d.returnValue="no";d.showModal();d.addEventListener("close",()=>{if(d.returnValue!=="ok")return;const old=S[pvIndex].lines;S[pvIndex].lines=toLines($("dlgText").value).map((l,i)=>({...l,index:-1,...(old[i]?.tr?{tr:old[i].tr}:{})}));pv.slides=S;saveSchedule();showPreview(pv,pvIndex);if(live?.id===pv.id)send()},{once:true})};

/* ---------- connecting the screen ---------- */
/* the projection window says every few seconds that it is there and whether it fills its screen */
let seen=0,filled=false,details=null,armed=false;const connected=()=>Date.now()-seen<5200||!!cast,others=()=>details?details.screens.filter(s=>s!==details.currentScreen):[];
function paintConnect(){paintStop();const on=connected(),wait=!on&&others().length>0,b=$("connect");$("screenState").textContent=on?filled||cast?"Screen is on":"Fill the screen":wait?"Show on the second screen":"Connect the screen";b.classList.toggle("gold",!(on&&(filled||cast)));b.classList.toggle("on",on);b.classList.toggle("calls",wait||on&&!filled&&!cast);if($("connectBox").open)paintMap()}
function paintMap(){const S=details?.screens||[screen],ext=others(),me=details?.currentScreen||screen,L=Math.min(...S.map(s=>s.left||0)),T=Math.min(...S.map(s=>s.top||0)),W=Math.max(...S.map(s=>(s.left||0)+s.width))-L,H=Math.max(...S.map(s=>(s.top||0)+s.height))-T,k=Math.min(420/W,150/H);
 $("screensMap").innerHTML='<div style="width:'+W*k+"px;height:"+H*k+'px">'+S.map((s,i)=>'<button type="button" data-s="'+i+'" class="'+(s===me?"me":"other")+'" style="left:'+((s.left||0)-L)*k+"px;top:"+((s.top||0)-T)*k+"px;width:"+(s.width*k-6)+"px;height:"+(s.height*k-6)+'px"'+(s===me?" disabled":"")+"><b>"+(s===me?"This computer":connected()?"Showing here":"Show here")+"</b><small>"+esc(s===me?"You work here":(s.label||"Second screen")+", "+Math.round(s.width*(s.devicePixelRatio||1))+" × "+Math.round(s.height*(s.devicePixelRatio||1)))+"</small></button>").join("")+"</div>";
 $("connectSay").textContent=cast?"Casting to the TV.":connected()?filled?"The screen is on and full.":"The screen is on but not full yet. Press Fill the screen, or tap once on the projection itself.":ext.length?"Found a second screen. Tap it to show the slides there.":details?"Only this computer’s own screen is connected now.":screen.isExtended?"A second screen is connected, but the browser may not place windows there. Press Open in a window and drag it across, or allow Window management for JWT in the address bar.":"Allow JWT to see your screens when the browser asks, then the second screen appears here.";$("howTo").hidden=ext.length>0||connected();$("testPic").disabled=$("fillNow").disabled=$("closeScreen").disabled=!connected()}
async function look4screens(){if(details||!("getScreenDetails" in window))return details;try{details=await window.getScreenDetails();const upd=()=>{const n=others().length;if(n&&!connected()){armed=!!look.auto;note(armed?"Second screen found. Your next tap opens the projection there.":"Second screen found. Press Connect the screen.")}paintConnect()};details.addEventListener("screenschange",upd);upd()}catch{}return details}
async function openWindow(stage,target){await look4screens();const o=others(),s=target||o[stage?1:0]||(!stage&&o[0]);let f="popup=yes,width=1280,height=720";if(s)f="popup=yes,fullscreen,left="+s.left+",top="+s.top+",width="+s.width+",height="+s.height;const w=window.open(location.pathname+"?screen=1"+(stage?"&stage=1":""),stage?"JWTStage":"JWTProjection",f);if(!w)note("The browser blocked the new window. Allow pop ups for JWT in the address bar and try again.");else note(s?(stage?"Stage display":"Projection")+" opened on the second screen.":(stage?"Stage display":"Projection")+" opened. Move it to the other screen, then tap it once so it fills the screen.");armed=false;return w}
/* only a tap may fill a screen, so the desk hands its own tap over to the projection window */
function fill(){const w=screenWindow&&!screenWindow.closed?screenWindow:null;if(!w){channel?.postMessage({ask:"fill"});return false}try{w.postMessage({jwtFill:1},{targetOrigin:location.origin,delegate:"fullscreen"})}catch{w.postMessage({jwtFill:1},location.origin)}return true}
async function openScreen(target){screenWindow=await openWindow(false,target);setTimeout(paintConnect,900)}
$("connect").onclick=async()=>{if(connected()&&!filled&&!cast&&fill())return;await look4screens();if(!connected()&&others().length===1)return openScreen(others()[0]);$("connectBox").showModal();paintMap()};
$("screensMap").onclick=e=>{const b=e.target.closest("[data-s]");if(b&&details){openScreen(details.screens[b.dataset.s]);$("connectBox").close()}};
$("openStage").onclick=async()=>{stageWindow=await openWindow(true)};
/* the first tap while a second screen waits opens the projection; taps after that fill it, until it is full */
addEventListener("pointerup",e=>{if(e.target.closest?.("#connect,#connectBox,.jn-full,dialog"))return;if(armed&&!connected()&&others().length){armed=false;openScreen(others()[0])}else if(connected()&&!filled&&!cast&&screenWindow&&!screenWindow.closed&&others().length)fill()},true);
const go=u=>{const a=document.createElement("a");a.href=u;a.click()},WIN=/Windows/.test(navigator.userAgent),MAC=/Mac/.test(navigator.userAgent);$("setDisplay").hidden=!WIN&&!MAC;$("setWireless").hidden=!WIN;$("setDisplay").onclick=()=>{go(WIN?"ms-settings:display":"x-apple.systempreferences:com.apple.preference.displays");$("connectSay").textContent="Allow the browser to open Settings. "+(WIN?"Under Multiple displays choose Extend these displays.":"Turn mirroring off.")};$("setWireless").onclick=()=>{go("ms-settings-connectabledevices:devicediscovery");$("connectSay").textContent="Allow the browser to open Settings, choose the TV or projector, and set it to Extend."};
$("testPic").onclick=()=>{test=!test;send()};$("fillNow").onclick=()=>{if(!fill())$("connectSay").textContent="Tap once on the projection itself."};$("closeScreen").onclick=()=>{channel?.postMessage({ask:"close"});cast?.terminate?.();cast=null;screenWindow=null;seen=0;filled=false;paintConnect()};$("autoShow").onchange=e=>{look.auto=e.target.checked;saveLook()};
$("winShow").onclick=()=>{$("connectBox").close();openScreen()};/* this screen shows the slides itself. A tap goes on, and there is always a button that brings the desk back */
let sole=false;const mon=$("liveMon");mon.insertAdjacentHTML("beforeend",'<div class="only-ui"><button type="button" class="only-l" aria-label="Previous slide"></button><button type="button" class="only-r" aria-label="Next slide"></button><button type="button" class="only-x">Back to the desk</button></div>');
let restT=0;const wake=()=>{mon.classList.remove("rest");clearTimeout(restT);restT=setTimeout(()=>mon.classList.add("rest"),3500)};
function only(v){if(v===sole)return;sole=v;mon.classList.toggle("only",v);document.documentElement.classList.toggle("only-on",v);if(v){wake();history.pushState({...(history.state||{}),jwtOnly:1},"");mon.requestFullscreen?.().then(()=>window.screen.orientation?.lock?.("landscape")).catch(()=>{})}else{if(document.fullscreenElement===mon)document.exitFullscreen().catch(()=>{});if(history.state?.jwtOnly)history.back()}}
$("oneScreen").onclick=()=>{$("connectBox").close();only(true)};mon.querySelector(".only-x").onclick=()=>only(false);mon.querySelector(".only-l").onclick=()=>{wake();move(-1)};mon.querySelector(".only-r").onclick=()=>{wake();move(1)};
document.addEventListener("fullscreenchange",()=>{if(sole&&!document.fullscreenElement)only(false)});addEventListener("popstate",()=>{if(sole)only(false)});addEventListener("keydown",e=>{if(sole&&e.key==="Escape")only(false)},true);{const old=window.JWTPageBack;window.JWTPageBack=()=>{if(sole){only(false);return true}return!!old?.()}}
/* a TV that the browser can cast to, by cable or Wi-Fi. It shows pictures too, but not videos kept on this computer */
function castSend(d){if(!cast||cast.state!=="connected")return;try{cast.send(JSON.stringify(d));const id=d.mediaId;if(id&&!cast.sent?.has(id)){(cast.sent??=new Set).add(id);media("readonly",s=>s.get(id)).then(m=>{if(!m||!m.type.startsWith("image/")||m.blob.size>1.2e7)return;const r=new FileReader;r.onload=()=>{const t=r.result,n=Math.ceil(t.length/5e4);for(let i=0;i<n;i++)cast.send(JSON.stringify({castPic:id,i,n,t:t.slice(i*5e4,(i+1)*5e4)}))};r.readAsDataURL(m.blob)}).catch(()=>{})}}catch{}}
if("PresentationRequest" in window)try{const q=new PresentationRequest([location.pathname+"?screen=1&cast=1"]);q.getAvailability().then(a=>{const p=()=>$("castTv").hidden=!a.value;a.onchange=p;p()}).catch(()=>{$("castTv").hidden=false});$("castTv").onclick=async()=>{try{const c=await q.start();cast=c;const up=()=>{if(lastSent)castSend(lastSent)};c.onconnect=()=>{up();paintConnect()};c.onmessage=e=>{const m=JSON.parse(e.data);if(m.hello)up()};c.onclose=c.onterminate=()=>{if(cast===c)cast=null;paintConnect()};if(c.state==="connected")up();paintConnect();$("connectBox").close()}catch(e){if(e.name!=="NotAllowedError"&&e.name!=="AbortError")$("connectSay").textContent="No TV was found to cast to."}}}catch{}
setInterval(paintConnect,1500);navigator.permissions?.query({name:"window-management"}).then(p=>{if(p.state==="granted")look4screens()}).catch(()=>{});

/* ---------- buttons and keys ---------- */
$("goLive").onclick=()=>goLive(pv,pvIndex);$("addToOrder").onclick=()=>addItem(pv);$("previous").onclick=()=>move(-1);$("next").onclick=()=>move(1);$("blank").onclick=()=>{black=!black;send()};$("clearText").onclick=()=>{clear=!clear;send()};$("clearBg").onclick=()=>{noBg=!noBg;send()};$("logo").onclick=()=>{logo=!logo;send()};$("keysOpen").onclick=()=>$("keysBox").showModal();
addEventListener("keydown",e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)&&!/range|checkbox/.test(e.target.type)||document.querySelector("dialog[open]")||e.ctrlKey||e.metaKey||e.altKey||document.querySelector(".atmos.open"))return;const k=e.key.toLowerCase(),on=e.target.closest?.("button,a,summary");
 if(e.key==="Enter"&&!on)goLive(pv,pvIndex);else if(e.key===" "||["ArrowRight","PageDown"].includes(e.key)){e.preventDefault();move(1)}else if(["ArrowLeft","PageUp"].includes(e.key)){e.preventDefault();move(-1)}else if(/^[1-9]$/.test(k)){if(live)slidesOf(live)[k-1]&&goLive(live,k-1)}else if(k==="n")nextItem(1);else if(k==="p")nextItem(-1);else if(k==="b"){black=!black;send()}else if(k==="r")setBlank(false);else if(k==="t"){clear=!clear;send()}else if(k==="g"){noBg=!noBg;send()}else if(k==="l"){logo=!logo;send()}else if(k==="f"){if(!fill())$("connect").click()}else if(k==="c")toggleChords();else if(k==="/"){e.preventDefault();const t=document.querySelector(".tab:not([hidden]) input[type=search]");if(t)t.focus();else{tab("songs");$("songSearch").focus()}}else if(k==="+"||k==="=")setFont(4);else if(k==="-"||k==="_")setFont(-4);else if(k==="s"&&!$("stopShow").hidden)$("stopShow").click()});
addEventListener("keyup",e=>{if(e.key===" "&&e.target.closest?.("button"))e.preventDefault()},true);
if(channel)channel.onmessage=e=>{const d=e.data||{};if(d.here){const was=connected();seen=Date.now();filled=!!d.full;if(!was)send(true);paintConnect();return}if(d.gone){seen=0;filled=false;paintConnect();return}if(d.desk){if(d.desk!==ME){hold=false;take(d.state);lastSent=say();castSend(lastSent);paintSlides();renderSchedule()}return}if(d.ask){if(d.ask==="desk"&&!hold)send();return}if(d.hello){if(d.move)move(d.move);else if(d.black){black=!black;send()}else send(true);return}
 /* a passage or a slide sent from the Bible Library joins the desk */
 if(d.ready&&Array.isArray(d.lines)){const T=x=>JSON.stringify((x?.lines||[]).map(l=>l.text));if(lastSent?.ready&&T(d)===T(lastSent)&&!d.blank)return;const bible=d.kind==="bible";const it={id:uid(),type:bible?"bible":"text",title:bible?d.section:d.title,slides:bible?bibleSlides(d.section,d.lines.map(l=>l.text)).slides:[{heading:d.section||"",lines:d.lines.map((l,i)=>({text:l.text,index:i}))}]};if(d.blank){black=true;send()}else{goLive(it,0);showPreview(it);note((it.title||"Slide")+" received")}}};
/* for the other parts of the desk: the wall, the lesson notes, the files that arrive */
window.JWTDesk={get live(){return live},get at(){return liveIndex},get chosen(){return pv},get chosenAt(){return pvIndex},get banner(){return banner},slidesOf,notesOf,setNote,openDocs,tab,note,show:goLive,setBanner(b){banner=b;send()},get ticker(){return moving},setTicker(t){moving=t;send()},get verse(){return verse},setVerse(v){verse=v;send()},/* the Bible page opens at the verse that was heard, in the Bible of that language */
openBibleAt(id,code,ch,v,to){if(look.bible!==id){if(look.bible2===id)look.bible2=look.bible;look.bible=id}bAt={code,ch,v,to};$("bibleRef").value="";if(document.querySelector('[data-tab="bible"]').getAttribute("aria-pressed")==="true"&&(!window.JWTWall||window.JWTWall.now==="bible"))openBible();else if(window.JWTWall?.wide)window.JWTWall.go("bible",1);else tab("bible")},bible:bRec,get bibleNow(){return look.bible},get bibleTwo(){return look.bible2},connected:()=>connected(),async slidesOfPassage(id,code,ch,from,to){const r=await bRec(id),it=await passage(code,ch,1,999,r),i=Math.max(0,it.slides.findIndex(s=>s.verse===from));showPreview(it,i);goLive(it,i)},screens:async()=>{await look4screens();$("connectBox").showModal();paintMap()}};
/* the verse that the preacher names comes up by itself */
import("./jwt-ticker.js").then(m=>m.form()).catch(e=>console.error(e));import("./jwt-verse-listen.js").then(m=>m.start()).catch(e=>console.error(e));
$("previewFrame").onload=preview;$("liveFrame").onload=()=>send(true);$("previewFrame").src=location.pathname+"?screen=1&monitor=preview";$("liveFrame").src=location.pathname+"?screen=1&monitor=live";
const scale=()=>document.querySelectorAll(".monitor").forEach(m=>m.style.setProperty("--s",m.clientWidth/1280));const ro=new ResizeObserver(scale);document.querySelectorAll(".monitor").forEach(m=>ro.observe(m));scale();
addEventListener("storage",e=>{if(["jwt_songs_v1","jwt02_songs","jwt02_programmes","jwt_desk_songs_v1"].includes(e.key))loadSongs();else if(e.key===ORDER_KEY){const v=readLocal(ORDER_KEY,[]);if(Array.isArray(v)){schedule=[...schedule.filter(x=>x.id==="server"),...v];renderSchedule();paintSlides()}}else if(e.key===LOOK_KEY){Object.assign(look,readLocal(LOOK_KEY,{}));paintLook("quiet");paintSlides()}});

/* ---------- secure remote control, unchanged protocol ---------- */
function setRemoteStatus(message){const el=$("remoteStatus");if(el)el.textContent=message;}
function stopRemoteListeners(){
if(remoteExpiryTimer)clearTimeout(remoteExpiryTimer);remoteExpiryTimer=null;
if(remoteSessionUnsubscribe)remoteSessionUnsubscribe();
if(remoteCommandsUnsubscribe)remoteCommandsUnsubscribe();
remoteSessionUnsubscribe=null;remoteCommandsUnsubscribe=null;remoteSessionId=null;
}
function executeRemoteCommand(command){
switch(command){
case "PREVIOUS_SONG": nextItem(-1); break;
case "NEXT_SONG": nextItem(1); break;
case "PREVIOUS_SECTION": move(-1); break;
case "NEXT_SECTION": move(1); break;
case "TOGGLE_LYRICS_CHORDS": toggleChords(); break;
case "BLACK_SCREEN": setBlank(true); break;
case "RESUME_DISPLAY": setBlank(false); break;
default: throw new Error("Unsupported remote command");
}
}
function saveProcessedRemoteCommands(storageKey){
const recent=[...processedRemoteCommands].slice(-500);
processedRemoteCommands=new Set(recent);
try{localStorage.setItem(storageKey,JSON.stringify(recent));}
catch(error){console.warn("Could not persist projector command history",error);}
}
async function processRemoteCommand(sessionId,storageKey,commandId,command){
if(processedRemoteCommands.has(commandId)){
await acknowledgeCommandCall({sessionId,commandId}).catch(error=>console.error("Command acknowledgement retry failed",error));
return;
}
try{
executeRemoteCommand(command);
processedRemoteCommands.add(commandId);
saveProcessedRemoteCommands(storageKey);
await acknowledgeCommandCall({sessionId,commandId});
}catch(error){
console.error("Remote command failed",error);
setRemoteStatus("A remote command could not be completed. Check the projector console.");
}
}
function listenForRemoteCommands(sessionId){
if(remoteCommandsUnsubscribe)remoteCommandsUnsubscribe();
const storageKey="jwt_projector_processed_"+sessionId;
try{processedRemoteCommands=new Set(JSON.parse(localStorage.getItem(storageKey)||"[]"));}
catch{processedRemoteCommands=new Set();}
const commandsRef=collection(db,"projectorSessions",sessionId,"commands");
const q=query(commandsRef,where("status","==","pending"),orderBy("sequence","asc"));
remoteCommandsUnsubscribe=onSnapshot(q,snapshot=>{
for(const change of snapshot.docChanges()){
if(change.type!=="added")continue;
const commandId=change.doc.id,command=change.doc.data().command;
remoteCommandQueue=remoteCommandQueue.then(()=>processRemoteCommand(sessionId,storageKey,commandId,command));
}
},error=>{console.error("Remote command listener",error);setRemoteStatus("Remote command connection interrupted.");});
}
async function loadServerProgramme(sessionId,programmeId){
if(!programmeId||programmeId===currentServerProgrammeId)return;
desiredServerProgrammeId=programmeId;
const requestId=++serverProgrammeRequest;
try{
const result=await getProjectorProgrammeCall({sessionId});
if(remoteSessionId!==sessionId||requestId!==serverProgrammeRequest||desiredServerProgrammeId!==programmeId||!result.data?.found||result.data.programmeId!==programmeId)return;
currentServerProgrammeId=result.data.programmeId;
const title=String(result.data.title||"JWT Service");
const item={id:"server",type:"programme",title,slides:(Array.isArray(result.data.slides)?result.data.slides:[]).map(x=>({heading:String(x.title||"WORSHIP"),lines:toLines(x.lines),align:x.align})).filter(x=>x.lines.length||x.heading)};
schedule=schedule.filter(x=>x.id!=="server");schedule.unshift(item);saveSchedule();renderSchedule();goLive(item,0);
setRemoteStatus("Secure programme received: "+title);
}catch(error){console.error("Secure programme retrieval failed",error);setRemoteStatus("Could not retrieve the published programme from the server.");}
}
function watchProjectorSessions(uid){
const sessionsRef=collection(db,"projectorSessions");
const q=query(sessionsRef,where("projectorUid","==",uid),where("status","==","active"));
remoteSessionUnsubscribe=onSnapshot(q,snapshot=>{
if(snapshot.empty){if(remoteCommandsUnsubscribe)remoteCommandsUnsubscribe();remoteCommandsUnsubscribe=null;remoteSessionId=null;serverProgrammeRequest++;desiredServerProgrammeId=null;currentServerProgrammeId=null;dropServerItem();setRemoteStatus("Projector authenticated. Waiting for Music Director pairing.");return;}
const session=snapshot.docs[0];
const expiresAt=session.data().expiresAt?.toMillis?.()||0;
if(expiresAt&&expiresAt<=Date.now()){if(remoteCommandsUnsubscribe)remoteCommandsUnsubscribe();remoteCommandsUnsubscribe=null;remoteSessionId=null;setRemoteStatus("Remote session expired. Ask the Music Director to pair again.");return;}
if(remoteExpiryTimer)clearTimeout(remoteExpiryTimer);
if(expiresAt)remoteExpiryTimer=setTimeout(()=>{if(remoteCommandsUnsubscribe)remoteCommandsUnsubscribe();remoteCommandsUnsubscribe=null;remoteSessionId=null;setRemoteStatus("Remote session expired. Ask the Music Director to pair again.");},Math.max(0,expiresAt-Date.now()));
if(remoteSessionId!==session.id){remoteSessionId=session.id;currentServerProgrammeId=null;desiredServerProgrammeId=null;serverProgrammeRequest++;listenForRemoteCommands(remoteSessionId);}
const programmeId=String(session.data()?.currentProgrammeId||"");
if(programmeId)loadServerProgramme(session.id,programmeId);
else if(currentServerProgrammeId){serverProgrammeRequest++;desiredServerProgrammeId=null;currentServerProgrammeId=null;dropServerItem();}
setRemoteStatus("Connected to Music Director remote control.");
},error=>{console.error("Projector session listener",error);setRemoteStatus("Unable to monitor remote session.");});
}
async function generatePairingCode(){
const button=$("pairingCodeButton");button.disabled=true;
try{const result=await createPairingCodeCall({});
$("pairingCodeDisplay").textContent=result.data.code;
$("pairingExpiry").textContent="Expires at "+new Date(result.data.expiresAt).toLocaleTimeString();
setRemoteStatus("Pairing code ready. Enter it in MD Remote Control on the Music Director’s phone.");
}catch(error){console.error(error);setRemoteStatus(error.message||"Could not generate pairing code.");}
finally{button.disabled=false;}
}
function initialiseRemoteControl(){
if(screenMode)return;
$("pairingCodeButton").onclick=generatePairingCode;
onAuthStateChanged(auth,async user=>{
mayEdit=false;paintEdit();stopRemoteListeners();$("pairingCodeButton").disabled=true;$("pairingCodeDisplay").textContent="";$("pairingExpiry").textContent="";
if(!user){setRemoteStatus("Not signed in. Sign in with the authorised projector device account.");return;}
try{const profileSnap=await myProfile(user);const profile=profileSnap.data();
/* the desk belongs to the leaders and the projector team; a computer where nobody is signed in still works */
if(profile?.status==="active"&&String(profile.role||"member")==="member"&&profile.deviceType!=="projector"&&!(profile.memberTypes||[]).some(t=>["projector_operator","media"].includes(t))&&!await servesHere(user.uid)){location.replace("../member-dashboard.html");return}
mayEdit=profile?.status==="active"&&["music_director","admin","super_admin"].includes(String(profile?.role||"").toLowerCase());paintEdit();
if(!profileSnap.exists()||profile?.status!=="active"||profile?.deviceType!=="projector"){setRemoteStatus("This account is not registered as an active projector device.");return;}
$("pairingCodeButton").disabled=false;setRemoteStatus("Projector device authenticated. Generate a pairing code when ready.");watchProjectorSessions(user.uid);
}catch(error){console.error(error);setRemoteStatus("Could not verify projector device account.");}
});
}


/* a planned service may be opened straight from Home or the Planner */
const wanted=/^#service=(.+)$/.exec(location.hash)?.[1],fromBook=location.hash==="#song"?readLocal("jwt_book_show",null):null;
channel?.postMessage({ask:"desk"});const heard=new Promise(r=>setTimeout(r,450));
renderSchedule();paintLook(true);loadPacks().catch(loadSongs).then(()=>{loaded=true;if(wanted&&(!schedule.length||confirm("Open the planned service and replace the order that is open now?")))openService(decodeURIComponent(wanted));else if(fromBook)bookSong(fromBook);else if(live)paintSlides();else if(schedule[0])showPreview(schedule[0]);else paintSlides();return heard}).then(carryOn);refreshMedia();loadCloud().then(initialiseRemoteControl).catch(()=>setRemoteStatus("No internet, so the phone remote is off. The desk and the projector work normally."));
}
