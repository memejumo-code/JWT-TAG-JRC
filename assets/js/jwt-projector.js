/* JWT projector desk: service order, preview, live screen and stage display.
   The projected image stays plain: only the chosen background and the words. */
"use strict";
/* Firebase is only for the phone remote. The desk and every screen keep working without internet. */
let onAuthStateChanged,collection,doc,getDoc,onSnapshot,orderBy,query,where,auth,db,createPairingCodeCall,acknowledgeCommandCall,getProjectorProgrammeCall;
async function loadCloud(){const v="https://www.gstatic.com/firebasejs/10.14.1/";const[a,f,n,c]=await Promise.all([import(v+"firebase-auth.js"),import(v+"firebase-firestore.js"),import(v+"firebase-functions.js"),import("../../firebase-config.js")]);({onAuthStateChanged}=a);({collection,doc,getDoc,onSnapshot,orderBy,query,where}=f);({auth,db}=c);const fn=n.getFunctions(undefined,"africa-south1");createPairingCodeCall=n.httpsCallable(fn,"createProjectorPairingCode");acknowledgeCommandCall=n.httpsCallable(fn,"acknowledgeProjectorCommand");getProjectorProgrammeCall=n.httpsCallable(fn,"getProjectorProgramme")}
const $=id=>document.getElementById(id),Q=new URLSearchParams(location.search);
const screenMode=Q.get("screen")==="1",stageMode=Q.get("stage")==="1",monitorMode=Q.get("monitor")||"";
const channel=("BroadcastChannel" in window)?new BroadcastChannel("jwt_projector_v1"):null;
const DB_NAME="jwt_projector_media_v1",STORE="media",ORDER_KEY="jwt_projector_schedule_v1",LOOK_KEY="jwt_projector_look_v1";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>"i"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const readLocal=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};

/* ---------- pictures and videos kept on this computer ---------- */
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE,{keyPath:"id"})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function media(mode,f){const d=await openDB();return new Promise((resolve,reject)=>{const tx=d.transaction(STORE,mode),q=f(tx.objectStore(STORE));tx.oncomplete=()=>resolve(q.result);tx.onerror=tx.onabort=()=>reject(tx.error)})}

/* ================= SCREEN ================= */
let frontBg="A",bgKey="",shown="",cdTimer=null,alertTimer=null,mediaUrl=null;
async function paintBackground(d){
 const key=d.mediaId?"m:"+d.mediaId:"p:"+(d.preset||"emerald"),video=$("videoBackground");
 $("shade").style.opacity=Math.max(0,Math.min(85,Number(d.dim)||0))/100;
 const f="brightness("+(Number(d.brightness)||100)+"%)";$("bgA").style.filter=$("bgB").style.filter=video.style.filter=f;
 video.loop=d.loop!==false;video.muted=monitorMode?true:d.muted!==false;
 if(key===bgKey)return;bgKey=key;
 const back=frontBg==="A"?"B":"A",el=$("bg"+back);el.className="bg";el.style.backgroundImage="";let isVideo=false;
 if(d.mediaId){try{const rec=await media("readonly",s=>s.get(d.mediaId));if(key!==bgKey)return;if(rec?.blob){const old=mediaUrl;mediaUrl=URL.createObjectURL(rec.blob);if(old)setTimeout(()=>URL.revokeObjectURL(old),1500);if(rec.type.startsWith("video/")){isVideo=true;video.src=mediaUrl;video.play().catch(()=>{})}else el.style.backgroundImage='url("'+mediaUrl+'")'}else el.classList.add("preset-plain")}catch(e){console.warn("Media could not be loaded",e);el.classList.add("preset-plain")}}
 else if(String(d.preset).startsWith("scene-"))el.style.backgroundImage="url(../assets/img/scenes/"+encodeURIComponent(d.preset.slice(6))+".webp)";
 else el.classList.add("preset-"+(d.preset||"emerald"));
 video.style.opacity=isVideo?1:0;if(!isVideo){video.pause();video.removeAttribute("src")}
 el.style.opacity=isVideo?0:1;$("bg"+frontBg).style.opacity=0;frontBg=back;
}
function fit(d){const c=$("screenContent"),W=innerWidth,H=innerHeight,lower=d.layout==="lower",maxH=H*(lower?.34:.84),unit=Math.min(W/1280,H/720);let size=(Number(d.fontSize)||48)*unit*(lower?.8:1.36);const L=$("screenLyrics");for(let i=0;i<40;i++){c.style.fontSize=size+"px";if(c.scrollHeight<=maxH&&L.scrollWidth<=L.clientWidth+1)break;size*=.95}}
function draw(d){
 if(!d||d.hello)return;if(stageMode)return drawStage(d);
 const s=$("screen");
 if(d.alert!==undefined){clearTimeout(alertTimer);const a=$("screenAlert"),left=(d.alertUntil||0)-Date.now();a.textContent=d.alert||"";a.classList.toggle("on",!!d.alert&&left>0);if(d.alert&&left>0)alertTimer=setTimeout(()=>a.classList.remove("on"),left)}
 s.classList.toggle("is-black",!!d.blank);s.classList.toggle("is-clear",!!d.clear||!!d.backgroundOnly);s.classList.toggle("is-logo",!!d.logo||!d.ready);
 paintBackground(d);if(!d.ready){shown="";$("screenLyrics").textContent="";$("screenTitle").textContent="";$("screenSection").textContent="";return}
 s.dataset.layout=d.layout||"center";s.dataset.face=d.face||"clear";s.dataset.kind=d.kind||"song";
 const lines=Array.isArray(d.lines)?d.lines:[],sig=JSON.stringify([d.title,d.section,lines,d.countdown,d.chordNotes,d.showTitle,d.layout,d.face]);
 const c=$("screenContent");if(sig!==shown){shown=sig;
  $("screenTitle").textContent=d.showTitle||d.kind==="bible"||d.kind==="text"?d.kind==="bible"&&d.reference?"":d.title||"":"";
  $("screenSection").textContent=d.kind==="bible"?(d.reference||d.section||""):"";
  $("screenLyrics").innerHTML=d.countdown?'<div class="cd-text">'+esc(d.countdown.text)+'</div><div class="cd-num"></div>':lines.map(l=>{const ch=Array.isArray(l.chords)&&l.chords.length?'<div class="chords">'+chordLine(l.chords,String(l.text||""))+"</div>":"";return'<div class="line">'+ch+"<div>"+(esc(l.text)||"&nbsp;")+"</div>"+(l.tr?'<div class="tr">'+esc(l.tr)+"</div>":"")+"</div>"}).join("")+(d.chordNotes?'<div class="chord-notes">'+esc(d.chordNotes)+"</div>":"");
  c.classList.remove("go-fade","go-rise");if(d.transition!=="cut"&&!monitorMode){void c.offsetWidth;c.classList.add(d.transition==="rise"?"go-rise":"go-fade")}
  clearInterval(cdTimer);if(d.countdown){const t=()=>{const s=Math.max(0,Math.ceil((d.countdown.until-Date.now())/1000)),n=c.querySelector(".cd-num");if(n)n.textContent=(s>=3600?Math.floor(s/3600)+":"+String(Math.floor(s%3600/60)).padStart(2,"0"):Math.floor(s/60))+":"+String(s%60).padStart(2,"0")};t();cdTimer=setInterval(t,250)}}
 fit(d);lastData=d;
}
let lastData=null;
/* chords sit over the letter they belong to: invisible lyric text keeps the spacing true at any size */
function chordLine(ch,text){let out="",at=0;ch.forEach(c=>{const p=Math.min(c.pos,text.length);out+='<span class="ghost">'+esc(text.slice(at,p))+'</span><b>'+esc(c.name)+"</b>";at=p});return out}
let stageData=null;
function drawStage(d){if(d.ready!==undefined)stageData=d;const x=stageData||{};$("stTitle").textContent=[x.title,x.section].filter(Boolean).join(", ");const put=(h,l,ch)=>h.innerHTML=(l||[]).map(q=>"<p>"+(ch&&q.chords?.length?'<span class="stc">'+q.chords.map(c=>esc(c.name)).join("   ")+"</span>":"")+esc(q.text)+"</p>").join("");put($("stNow"),x.stageLines||x.lines,true);put($("stNext"),x.nextLines);$("stNow").classList.toggle("off",!!(x.blank||x.clear||x.logo));if(x.stageMessage!==undefined){$("stMsg").textContent=x.stageMessage;$("stMsg").hidden=!x.stageMessage}
 const n=$("stNow");let s=innerWidth*.062;for(let i=0;i<30;i++){n.style.fontSize=s+"px";if(n.scrollHeight<=n.clientHeight+2)break;s*=.94}}
if(screenMode){
 $("console").remove();$("screen").hidden=stageMode;$("stageView").hidden=!stageMode;
 if(monitorMode)addEventListener("message",e=>{if(e.origin===location.origin&&e.source===parent)draw(e.data)});
 else if(channel){channel.onmessage=e=>draw(e.data);channel.postMessage({hello:1})}
 addEventListener("resize",()=>{if(stageMode)drawStage({});else if(lastData)fit(lastData)});
 if(stageMode){$("stMsg").hidden=true;const t=()=>{$("stClock").textContent=new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});const s=stageData?.startedAt?Math.floor((Date.now()-stageData.startedAt)/1000):0;$("stTimer").textContent=s?"On screen "+Math.floor(s/60)+":"+String(s%60).padStart(2,"0"):""};t();setInterval(t,1000)}
 else draw({ready:false,preset:"scene-emerald",dim:35});
 if(!monitorMode){document.body.addEventListener("click",()=>{if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>{})});
  if("wakeLock" in navigator){const w=()=>navigator.wakeLock.request("screen").catch(()=>{});w();document.addEventListener("visibilitychange",()=>{if(!document.hidden)w()})}
  addEventListener("keydown",e=>{if(["ArrowRight"," ","PageDown","ArrowLeft","PageUp"].includes(e.key)){e.preventDefault();channel?.postMessage({hello:1,move:["ArrowLeft","PageUp"].includes(e.key)?-1:1})}else if(e.key.toLowerCase()==="b")channel?.postMessage({hello:1,black:1})})}
}else desk();

/* ================= DESK ================= */
function desk(){
let songs=[],schedule=readLocal(ORDER_KEY,[]),pv=null,pvIndex=0,live=null,liveIndex=0,startedAt=0,loopTimer=null,screenWindow=null,stageWindow=null,mayEdit=false;
const look={preset:"scene-emerald",mediaId:null,fontSize:"48",face:"clear",layout:"center",transition:"fade",perSlide:"5",chords:false,title:false,tr:true,dim:"35",brightness:"100",loop:true,mute:true,...readLocal(LOOK_KEY,{})};
let black=false,clear=false,logo=false,alertText="",alertUntil=0,stageMessage="";
let remoteSessionUnsubscribe=null,remoteCommandsUnsubscribe=null,remoteSessionId=null,remoteExpiryTimer=null,processedRemoteCommands=new Set(),remoteCommandQueue=Promise.resolve(),currentServerProgrammeId=null,serverProgrammeRequest=0,desiredServerProgrammeId=null;
if(!Array.isArray(schedule))schedule=[];
const saveSchedule=()=>{try{localStorage.setItem(ORDER_KEY,JSON.stringify(schedule.filter(x=>x.id!=="server")))}catch{note("This computer is out of storage, the order was not saved")}},saveLook=()=>{try{localStorage.setItem(LOOK_KEY,JSON.stringify(look))}catch{}};
const note=t=>{$("status").textContent=t};
const toLines=t=>String(t||"").split(/\r?\n/).map((text,index)=>({text,index})).filter(l=>l.text.trim());

/* songs and programmes */
function mergeSongLibraries(primary,legacy){const merged=[],pos=new Map();for(const s of [...legacy,...primary]){if(!s||typeof s!=="object")continue;const id=s.id==null?"":String(s.id);if(id&&pos.has(id))merged[pos.get(id)]={...merged[pos.get(id)],...s};else{if(id)pos.set(id,merged.length);merged.push(s)}}return merged}
/* a programme handed over by publishing expires after 12 hours */
function isPublished(p){if(p?.status!=="approved"||!p.id||!p.publishedByUid)return false;const a=Number(p.publishedAt),b=Number(p.expiresAt);return Number.isFinite(a)&&Number.isFinite(b)&&a>0&&a<=Date.now()+6e4&&b>Date.now()&&b>a&&b-a<=432e5}
/* a playlist approved in service planning on this device stays available until its date has passed */
function isPlanned(p){const d=new Date();const today=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");return p?.status==="approved"&&p.id&&!p.publishedByUid&&Array.isArray(p.songIds)&&(!p.date||p.date>=today)}
const programmes=()=>readLocal("jwt02_programmes",[]).filter?.(p=>isPublished(p)||isPlanned(p))||[];
function loadSongs(){const arr=k=>{const v=readLocal(k,[]);return Array.isArray(v)?v:[]};songs=mergeSongLibraries(arr("jwt02_songs"),arr("jwt_songs_v1"));const s=$("programmeSelect"),P=programmes();s.innerHTML='<option value="">Load an approved programme</option>';P.forEach(p=>s.add(new Option((p.date?p.date+", ":"")+(p.title||"Programme"),p.id)));note(songs.length+(songs.length===1?" song":" songs")+" and "+P.length+" approved "+(P.length===1?"programme":"programmes")+" on this computer");renderSongs()}
function makeSlides(song){const sections=[];let cur={heading:"",lines:[]};String(song.lyrics||"").split(/\r?\n/).forEach((line,index)=>{const m=line.match(/^\s*\[(.+)\]\s*$/);if(m){if(cur.lines.length)sections.push(cur);cur={heading:m[1],lines:[]}}else if(line.trim())cur.lines.push({text:line,index});else if(cur.lines.length){sections.push(cur);cur={heading:cur.heading,lines:[]}}});if(cur.lines.length||!sections.length)sections.push(cur);
 const tr=String(song.translation||"").split(/\r?\n/),max=Number(look.perSlide),out=[];sections.forEach(s=>{let c=[],w=0;const push=()=>{out.push({heading:s.heading,lines:c});c=[];w=0};s.lines.forEach(l=>{if(tr[l.index]?.trim())l.tr=tr[l.index];const n=l.text.trim().split(/\s+/).length;if(c.length&&(c.length>=max||w+n>44))push();c.push(l);w+=n});if(c.length||!s.lines.length)push()});return out}
function chordRow(song,i,text){const c=song?.chords;return Array.isArray(c)?c.filter(x=>x&&Number(x.line)===i&&x.name).map(x=>({pos:Math.max(0,Math.min(Number(x.pos)||0,text.length)),name:String(x.name)})).sort((a,b)=>a.pos-b.pos):[]}
const songItem=s=>({id:uid(),type:"song",title:s.title||"Untitled song",songId:s.id==null?null:String(s.id)});
const songOf=it=>it?.songId!=null?songs.find(s=>String(s.id)===it.songId):null;
const slidesOf=it=>!it?[]:it.slides||(it.type==="song"?(songOf(it)?makeSlides(songOf(it)):[]):[]);

/* output */
function payload(it,i,o={}){const S=slidesOf(it),s=S[i],bg=it?.bg||look,song=songOf(it),lines=(s?.lines||[]).map(l=>({text:l.text,chords:chordRow(song,l.index,l.text),tr:l.tr}));
 const base={preset:bg.preset||(bg.mediaId?"":"plain"),mediaId:bg.mediaId||null,dim:Number(look.dim),brightness:Number(look.brightness),loop:look.loop,muted:look.mute,fontSize:Number(look.fontSize),face:look.face,transition:look.transition,blank:!!o.black,clear:!!o.clear,logo:!!o.logo,alert:o.alert||"",alertUntil:o.alertUntil||0,theme:localStorage.getItem("jwt_theme")||"emerald"};
 if(!s)return{...base,ready:false};
 return{...base,ready:true,kind:it.type,title:it.title,section:s.heading||"",reference:it.type==="bible"?s.heading||it.title:"",countdown:s.countdown||null,layout:s.align==="left"?"left":look.layout,showTitle:look.title,
  lines:lines.map(l=>({text:l.text,chords:look.chords?l.chords:[],...(look.tr&&l.tr?{tr:l.tr}:{})})),chordNotes:look.chords&&typeof song?.chords==="string"?song.chords.trim():"",stageLines:lines,nextLines:(S[i+1]||slidesOf(schedule[schedule.findIndex(x=>x.id===it.id)+1])[0])?.lines?.slice(0,3)||[]}}
const frame=(f,d)=>{try{f.contentWindow.postMessage(d,location.origin)}catch{}};
function send(){const d={...payload(live,liveIndex,{black,clear,logo,alert:alertText,alertUntil}),stageMessage,startedAt};channel?.postMessage(d);frame($("liveFrame"),d);const n=slidesOf(live).length;$("slideStatus").textContent=black?"Screen is black":logo?"Logo on screen":live?live.title+", slide "+(liveIndex+1)+" of "+n:"Nothing on screen";$("blank").setAttribute("aria-pressed",black);$("clearText").setAttribute("aria-pressed",clear);$("logo").setAttribute("aria-pressed",logo)}
const preview=()=>frame($("previewFrame"),payload(pv,pvIndex));
function slideCards(host,it,on,act){const S=slidesOf(it);host.innerHTML=S.map((s,i)=>'<button type="button" data-i="'+i+'" aria-pressed="'+(i===on)+'"><b>'+(i+1)+"</b><span><small>"+esc(s.heading||"")+"</small>"+(s.countdown?esc(s.countdown.text):s.lines.slice(0,6).map(l=>esc(l.text)).join("<br>"))+"</span></button>").join("")||(it?'<p class="fine">This song has no words yet. Add them in the Song Library.</p>':"");host.onclick=e=>{const b=e.target.closest("[data-i]");if(b)act(Number(b.dataset.i))};host.querySelector('[aria-pressed=true]')?.scrollIntoView({block:"nearest"})}
function showPreview(it,i=0){pv=it;pvIndex=i;const S=slidesOf(it);$("previewTitle").textContent=it?it.title:"Nothing selected";$("goLive").disabled=!S.length;$("addToOrder").disabled=!it||schedule.some(x=>x.id===it.id);slideCards($("previewSlides"),it,i,k=>{pvIndex=k;showPreview(it,k)});$("previewSlides").ondblclick=()=>goLive(pv,pvIndex);paintEdit();preview();renderSchedule()}
function goLive(it,i=0){if(!it||!slidesOf(it).length)return;const s=slidesOf(it)[i];if(s?.countdown&&s.countdown.minutes)s.countdown.until=Date.now()+s.countdown.minutes*6e4;if(live?.id!==it.id)startedAt=Date.now();live=it;liveIndex=i;black=clear=logo=false;send();slideCards($("liveSlides"),it,i,k=>goLive(live,k));renderSchedule();const pos=schedule.findIndex(x=>x.id===it.id);$("programmeProgress").textContent=pos>=0?"Item "+(pos+1)+" of "+schedule.length:"";clearInterval(loopTimer);if(it.loop)loopTimer=setInterval(()=>{const n=slidesOf(live).length;if(live?.id===it.id&&n>1&&!black)goLive(live,(liveIndex+1)%n);else if(live?.id!==it.id)clearInterval(loopTimer)},it.loop*1000);
 if(pv?.id===it.id){const nx=i+1<slidesOf(it).length?[it,i+1]:schedule[pos+1]?[schedule[pos+1],0]:null;if(nx)showPreview(...nx)}}
function move(d){if(!live){if(pv)goLive(pv,pvIndex);return}const n=liveIndex+d;if(n<0){setRemoteStatus("Already at the first slide");return}if(n>=slidesOf(live).length){setRemoteStatus("Last slide of this item. Use next song to continue.");note("Last slide. Press N for the next item.");return}goLive(live,n)}
function nextItem(d){const i=schedule.findIndex(x=>x.id===live?.id);let k=i<0?(d>0?0:-1):i+d;while(schedule[k]&&!slidesOf(schedule[k]).length)k+=d;if(!schedule[k]){setRemoteStatus(d>0?"End of the service order":"Already at the first item");note(d>0?"End of the service order":"Already at the first item");return}goLive(schedule[k],0);const nx=schedule[k+1];if(nx)showPreview(nx,0)}
function setBlank(on){black=on;if(!on){clear=false;logo=false}send()}
function toggleChords(){look.chords=!look.chords;saveLook();paintLook()}
function dropServerItem(){const had=live?.id==="server";schedule=schedule.filter(x=>x.id!=="server");if(had){live=null;liveIndex=0;$("liveSlides").innerHTML=""}renderSchedule();send()}

/* service order */
const KIND={song:"Song",bible:"Scripture",text:"Announcement",timer:"Countdown",programme:"Published programme"};
function renderSchedule(){$("scheduleList").innerHTML=schedule.map((x,i)=>'<li draggable="true" data-i="'+i+'" class="'+(x.id===live?.id?"is-live ":"")+(x.id===pv?.id?"is-preview":"")+'"><button type="button" class="pick" data-a="pick"><b>'+esc(x.title)+"</b><small>"+(x.id===live?.id?"On screen":KIND[x.type]||"Item")+(slidesOf(x).length?", "+slidesOf(x).length+(slidesOf(x).length===1?" slide":" slides"):", no words")+'</small></button><span class="ord"><button type="button" data-a="up" aria-label="Move '+esc(x.title)+' up">↑</button><button type="button" data-a="down" aria-label="Move '+esc(x.title)+' down">↓</button><button type="button" data-a="del" aria-label="Remove '+esc(x.title)+'">×</button></span></li>').join("")||'<li class="none">Load an approved programme, or choose a song below and press Add to order.</li>'}
$("scheduleList").onclick=e=>{const b=e.target.closest("[data-a]");if(!b)return;const i=Number(b.closest("li").dataset.i),a=b.dataset.a;if(a==="pick")return showPreview(schedule[i]);if(a==="del")schedule.splice(i,1);else{const k=a==="up"?i-1:i+1;if(!schedule[k])return;[schedule[i],schedule[k]]=[schedule[k],schedule[i]]}saveSchedule();renderSchedule()};
$("scheduleList").ondblclick=e=>{const l=e.target.closest(".pick");if(l)goLive(schedule[Number(l.closest("li").dataset.i)],0)};
let drag=-1;$("scheduleList").ondragstart=e=>{drag=Number(e.target.closest("li")?.dataset.i);e.dataTransfer.effectAllowed="move"};$("scheduleList").ondragover=e=>{if(drag>=0)e.preventDefault()};$("scheduleList").ondrop=e=>{e.preventDefault();const t=e.target.closest("li[data-i]");if(drag<0||!t)return;const[x]=schedule.splice(drag,1);schedule.splice(Number(t.dataset.i),0,x);drag=-1;saveSchedule();renderSchedule()};
const addItem=it=>{if(!it)return;schedule.push(it);saveSchedule();renderSchedule();$("addToOrder").disabled=true;note(it.title+" added to the order")};
$("clearSchedule").onclick=()=>{if(schedule.length&&confirm("Clear the service order? What is on screen now stays.")){schedule=[];saveSchedule();renderSchedule()}};
$("programmeSelect").onchange=e=>{const p=programmes().find(x=>x.id===e.target.value);if(!p)return;if(schedule.length&&!confirm("Replace the current service order with "+(p.title||"this programme")+"?")){e.target.value="";return}
 schedule=Array.isArray(p.slides)&&p.slides.length?[{id:uid(),type:"programme",title:p.title||"JWT service",slides:p.slides.map(x=>({heading:String(x.title||x.heading||""),lines:toLines(x.lines),align:x.align})).filter(x=>x.lines.length||x.heading)}]:(p.songIds||[]).map(id=>songs.find(s=>String(s.id)===String(id))).filter(Boolean).map(songItem);saveSchedule();if(schedule[0])showPreview(schedule[0]);renderSchedule();note((p.title||"Programme")+" loaded, "+schedule.length+" item"+(schedule.length===1?"":"s"))};

/* resources */
function renderSongs(){const q=$("songSearch").value.trim().toLowerCase(),L=songs.filter(s=>!q||[s.title,s.artist,s.lyrics,s.hymnNumber].join(" ").toLowerCase().includes(q)).sort((a,b)=>String(a.title).localeCompare(b.title)).slice(0,120);$("songList").innerHTML=L.map(s=>{const hit=q&&String(s.lyrics||"").split(/\n/).find(l=>l.toLowerCase().includes(q));return'<button type="button" data-id="'+esc(s.id)+'"><b>'+esc(s.title||"Untitled song")+"</b><small>"+esc(hit?hit:[s.key&&"Key "+s.key,s.language,s.category].filter(Boolean).join(", "))+"</small></button>"}).join("")||'<p class="fine">'+(songs.length?"No song matches.":"No songs on this computer yet. Open the Song Library once while online.")+"</p>"}
const byId=e=>{const b=e.target.closest("[data-id]");return b&&songs.find(s=>String(s.id)===b.dataset.id)};$("songList").onclick=e=>{const s=byId(e);if(s)showPreview(songItem(s))};$("songList").ondblclick=e=>{const s=byId(e);if(s&&pv&&!schedule.some(x=>x.id===pv.id))addItem(pv)};$("songSearch").oninput=renderSongs;$("refresh").onclick=loadSongs;
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{document.querySelectorAll("[data-tab]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));document.querySelectorAll(".tab").forEach(t=>t.hidden=t.id!=="tab-"+b.dataset.tab)});
function bibleSlides(ref,verses){const out=[];let c=[],n=0;verses.forEach(v=>{const w=v.split(/\s+/).length;if(c.length&&n+w>46){out.push(c);c=[];n=0}c.push(v);n+=w});if(c.length)out.push(c);return{id:uid(),type:"bible",title:ref,slides:out.map(l=>({heading:ref,lines:l.map((text,index)=>({text,index}))}))}}
$("bibleGo").onclick=async()=>{const m=/^\s*((?:[1-3]\s*)?[A-Za-z ]+?)\.?\s*(\d+)(?:\s*[:.]\s*(\d+)(?:\s*[-–]\s*(\d+))?)?\s*$/.exec($("bibleRef").value),st=t=>$("bibleStatus").textContent=t;if(!m)return st("Write it like John 3:16 or Psalm 23");let rec=null;try{rec=await new Promise((ok,no)=>{const r=indexedDB.open("jwt_bible_library_v1",1);r.onupgradeneeded=()=>r.result.createObjectStore("translations",{keyPath:"id"});r.onsuccess=()=>{const q=r.result.transaction("translations").objectStore("translations").get("WEB");q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)};r.onerror=()=>no(r.error)})}catch{}
 if(!rec?.books)return st("The Bible is not installed on this computer yet. Open Bible Library to install it, or paste the passage below.");const key=s=>s.toLowerCase().replace(/\s+/g,"").replace(/^psalm$/,"psalms"),k=key(m[1]),b=Object.values(rec.books).find(x=>key(x.name)===k)||Object.values(rec.books).find(x=>key(x.name).startsWith(k)||x.code.toLowerCase()===k);const ch=b?.chapters?.[m[2]];if(!ch)return st("That chapter was not found");const from=Number(m[3])||1,to=m[4]?Number(m[4]):m[3]?from:999,v=Object.keys(ch).map(Number).sort((x,y)=>x-y).filter(n=>n>=from&&n<=to&&ch[n]);if(!v.length)return st("Those verses were not found");
 const ref=b.name+" "+m[2]+(m[3]?":"+v[0]+(v.length>1?"-"+v[v.length-1]:""):"");st(ref+", World English Bible");showPreview(bibleSlides(ref,v.map(n=>(v.length>1?n+" ":"")+ch[n])))};$("bibleRef").onkeydown=e=>{if(e.key==="Enter")$("bibleGo").click()};
$("verseAdd").onclick=()=>{const v=toLines($("verseText").value).map(l=>l.text);if(v.length)showPreview(bibleSlides($("verseRef").value.trim()||"Scripture",v))};
$("annAdd").onclick=()=>{const h=$("annHead").value.trim(),p=$("annText").value.split(/\n\s*\n/).map(toLines).filter(x=>x.length);if(!h&&!p.length)return;showPreview({id:uid(),type:"text",title:h||p[0][0].text,loop:Number($("annLoop").value)||0,slides:(p.length?p:[[]]).map(lines=>({heading:"",lines}))})};
$("cdAdd").onclick=()=>{const text=$("cdText").value.trim(),at=$("cdAt").value,c={text};if(at){const d=new Date();const[h,m]=at.split(":");d.setHours(+h,+m,0,0);if(d<Date.now())d.setDate(d.getDate()+1);c.until=+d}else{c.minutes=Math.max(1,Math.min(180,Number($("cdMin").value)||5));c.until=Date.now()+c.minutes*6e4}showPreview({id:uid(),type:"timer",title:text||"Countdown",slides:[{heading:"",lines:[],countdown:c}]})};
$("alertShow").onclick=()=>{alertText=$("alertText").value.trim();alertUntil=Date.now()+2e4;send()};$("alertHide").onclick=()=>{alertText="";alertUntil=0;send()};$("stageSend").onclick=()=>{stageMessage=$("stageText").value.trim();send();note(stageMessage?"Message sent to the stage":"Stage message removed")};
async function refreshMedia(){try{const r=await media("readonly",s=>s.getAll());document.querySelectorAll("#mediaList img,#mediaList video").forEach(x=>URL.revokeObjectURL(x.src));$("mediaList").innerHTML="";r.forEach(m=>{const d=document.createElement("div"),u=URL.createObjectURL(m.blob);d.className="bg-own";d.innerHTML='<button type="button" class="bg-tile" data-media="'+esc(m.id)+'">'+(m.type.startsWith("video/")?'<video src="'+u+'#t=1" muted preload="metadata"></video>':'<img alt="" src="'+u+'">')+"<span>"+esc(m.name.split("/").pop())+'</span></button><button type="button" class="kill" data-kill="'+esc(m.id)+'" aria-label="Remove '+esc(m.name)+'">×</button>';$("mediaList").append(d)});$("mediaStatus").textContent=r.length?"Kept on this computer for offline use.":"No pictures or videos added yet. They stay on this computer.";markBg()}catch{$("mediaStatus").textContent="This browser would not open its storage."}}
async function importFiles(files){const v=[...files].filter(f=>f.type.startsWith("image/")||["video/mp4","video/webm"].includes(f.type));if(!v.length){$("mediaStatus").textContent="Choose pictures, MP4 or WebM videos.";return}let n=0;for(const f of v)try{await media("readwrite",s=>s.put({id:"m"+uid(),name:f.webkitRelativePath||f.name,type:f.type,blob:f,added:Date.now()}));n++}catch{$("mediaStatus").textContent="Storage is full. "+n+" added.";break}await refreshMedia()}
function markBg(){const b=$("bgItem").checked&&pv?.bg||look;document.querySelectorAll("[data-preset]").forEach(x=>x.setAttribute("aria-pressed",String(!b.mediaId&&x.dataset.preset===b.preset)));document.querySelectorAll("[data-media]").forEach(x=>x.setAttribute("aria-pressed",String(b.mediaId===x.dataset.media)))}
function setBg(b){if($("bgItem").checked&&pv){pv.bg=b;saveSchedule();if(live?.id===pv.id)send()}else{Object.assign(look,b);saveLook();send()}preview();markBg()}
$("presets").onclick=e=>{const b=e.target.closest("[data-preset]");if(b)setBg({preset:b.dataset.preset,mediaId:null})};$("mediaList").onclick=async e=>{const k=e.target.closest("[data-kill]"),b=e.target.closest("[data-media]");if(k){if(confirm("Remove this background from this computer?")){await media("readwrite",s=>s.delete(k.dataset.kill));if(look.mediaId===k.dataset.kill)setBg({preset:"scene-emerald",mediaId:null});refreshMedia()}}else if(b)setBg({preset:"",mediaId:b.dataset.media})};$("bgItem").onchange=markBg;
$("chooseFiles").onclick=()=>$("mediaFiles").click();$("chooseFolder").onclick=()=>$("folderFiles").click();$("mediaFiles").onchange=e=>importFiles(e.target.files);$("folderFiles").onchange=e=>importFiles(e.target.files);

/* look */
function paintLook(){for(const[id,k]of[["fontSize","fontSize"],["fontFace","face"],["layout","layout"],["transition","transition"],["perSlide","perSlide"],["dim","dim"],["brightness","brightness"]])$(id).value=look[k];for(const[id,k]of[["chordToggle","chords"],["titleToggle","title"],["trToggle","tr"],["loopVideo","loop"],["muteVideo","mute"]])$(id).setAttribute("aria-pressed",String(!!look[k]));send();preview()}
for(const[id,k]of[["fontSize","fontSize"],["fontFace","face"],["layout","layout"],["transition","transition"],["perSlide","perSlide"],["dim","dim"],["brightness","brightness"]])$(id).oninput=e=>{look[k]=e.target.value;saveLook();if(k==="perSlide"){if(pv)showPreview(pv,0);if(live){liveIndex=Math.min(liveIndex,slidesOf(live).length-1);slideCards($("liveSlides"),live,liveIndex,x=>goLive(live,x))}}paintLook()};
for(const[id,k]of[["titleToggle","title"],["trToggle","tr"],["loopVideo","loop"],["muteVideo","mute"]])$(id).onclick=()=>{look[k]=!look[k];saveLook();paintLook()};$("chordToggle").onclick=toggleChords;
const setFont=d=>{look.fontSize=String(Math.max(36,Math.min(72,Number(look.fontSize)+d)));saveLook();paintLook()};
/* words on a slide may only be changed by the Music Director or an admin */
function paintEdit(){const b=$("editSlide");b.disabled=!pv||!slidesOf(pv).length||!!slidesOf(pv)[pvIndex]?.countdown;b.lastChild.textContent=mayEdit||pv&&pv.type!=="song"&&pv.type!=="programme"?"Edit words":"Ask the MD to edit"}
$("editSlide").onclick=()=>{if(!pv)return;if(!mayEdit&&(pv.type==="song"||pv.type==="programme"))return note("Song words can only be changed by the Music Director. Ask the MD to sign in here or correct the song in the library.");const S=slidesOf(pv).map(s=>({...s,lines:s.lines.map(l=>({...l}))})),d=$("dlg");$("dlgText").value=S[pvIndex].lines.map(l=>l.text).join("\n");d.returnValue="no";d.showModal();d.addEventListener("close",()=>{if(d.returnValue!=="ok")return;const old=S[pvIndex].lines;S[pvIndex].lines=toLines($("dlgText").value).map((l,i)=>({...l,index:old[i]?.text===l.text?old[i].index:-1,...(old[i]?.tr?{tr:old[i].tr}:{})}));pv.slides=S;saveSchedule();showPreview(pv,pvIndex);if(live?.id===pv.id){send();slideCards($("liveSlides"),live,liveIndex,x=>goLive(live,x))}},{once:true})};

/* windows: use the second display when the browser lets us */
async function openWindow(stage){let f="popup=yes,width=1280,height=720";try{if("getScreenDetails" in window){const d=await window.getScreenDetails(),o=d.screens.filter(s=>s!==d.currentScreen),s=o[stage?1:0]||(!stage&&o[0]);if(s)f="popup=yes,left="+s.availLeft+",top="+s.availTop+",width="+s.availWidth+",height="+s.availHeight}}catch{}const w=window.open(location.pathname+"?screen=1"+(stage?"&stage=1":""),stage?"JWTStage":"JWTProjection",f);if(!w)note("The browser blocked the new window. Allow pop ups for this site and try again.");else note(stage?"Stage display opened. Move it to the stage screen and click it once for full screen.":"Projection opened. Move it to the projector and click it once for full screen.");return w}
$("openScreen").onclick=async()=>{screenWindow=await openWindow(false)};$("openStage").onclick=async()=>{stageWindow=await openWindow(true)};
function fullscreen(){const w=screenWindow&&!screenWindow.closed?screenWindow:null;if(!w)return note("Open the projection screen first");if(w.document.fullscreenElement)w.document.exitFullscreen();else{w.focus();w.document.documentElement.requestFullscreen?.().catch(()=>note("Click once on the projection screen to make it full screen"))}}
$("fullScreen").onclick=fullscreen;$("goLive").onclick=()=>goLive(pv,pvIndex);$("addToOrder").onclick=()=>addItem(pv);$("previous").onclick=()=>move(-1);$("next").onclick=()=>move(1);$("blank").onclick=()=>{black=!black;send()};$("clearText").onclick=()=>{clear=!clear;send()};$("logo").onclick=()=>{logo=!logo;send()};$("restore").onclick=()=>setBlank(false);
addEventListener("keydown",e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||$("dlg").open||e.ctrlKey||e.metaKey||e.altKey||document.querySelector(".atmos.open"))return;const k=e.key.toLowerCase(),on=e.target.closest?.("button,a");
 if(e.key==="Enter"&&!on)goLive(pv,pvIndex);else if((e.key===" "&&!on)||["ArrowRight","PageDown"].includes(e.key)){e.preventDefault();move(1)}else if(["ArrowLeft","PageUp"].includes(e.key)){e.preventDefault();move(-1)}else if(/^[1-9]$/.test(k)){if(live)slidesOf(live)[k-1]&&goLive(live,k-1)}else if(k==="n")nextItem(1);else if(k==="p")nextItem(-1);else if(k==="b"){black=!black;send()}else if(k==="r")setBlank(false);else if(k==="t"){clear=!clear;send()}else if(k==="l"){logo=!logo;send()}else if(k==="f")fullscreen();else if(k==="c")toggleChords();else if(k==="+"||k==="=")setFont(12);else if(k==="-"||k==="_")setFont(-12)});
if(channel)channel.onmessage=e=>{const d=e.data||{};if(d.hello){if(d.move)move(d.move);else if(d.black){black=!black;send()}else send();return}
 /* scripture or a slide sent from the Bible Library or Computer Studio joins the desk */
 if(d.ready&&Array.isArray(d.lines)){const bible=d.kind==="bible";const it={id:uid(),type:bible?"bible":"text",title:bible?d.section:d.title,slides:bible?bibleSlides(d.section,d.lines.map(l=>l.text)).slides:[{heading:d.section||"",lines:d.lines.map((l,i)=>({text:l.text,index:i}))}]};if(d.blank){black=true;send()}else{goLive(it,0);note((it.title||"Slide")+" received")}}};
$("previewFrame").onload=preview;$("liveFrame").onload=send;$("previewFrame").src=location.pathname+"?screen=1&monitor=preview";$("liveFrame").src=location.pathname+"?screen=1&monitor=live";
const scale=()=>document.querySelectorAll(".monitor").forEach(m=>m.style.setProperty("--s",m.clientWidth/1280));new ResizeObserver(scale).observe(document.querySelector(".desk"));scale();
addEventListener("storage",e=>{if(["jwt_songs_v1","jwt02_songs","jwt02_programmes"].includes(e.key))loadSongs()});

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
try{const profileSnap=await getDoc(doc(db,"users",user.uid));const profile=profileSnap.data();
mayEdit=profile?.status==="active"&&["music_director","admin"].includes(String(profile?.role||"").toLowerCase());paintEdit();
if(!profileSnap.exists()||profile?.status!=="active"||profile?.deviceType!=="projector"){setRemoteStatus("This account is not registered as an active projector device.");return;}
$("pairingCodeButton").disabled=false;setRemoteStatus("Projector device authenticated. Generate a pairing code when ready.");watchProjectorSessions(user.uid);
}catch(error){console.error(error);setRemoteStatus("Could not verify projector device account.");}
});
}


loadSongs();renderSchedule();refreshMedia();paintLook();if(schedule[0])showPreview(schedule[0]);loadCloud().then(initialiseRemoteControl).catch(()=>setRemoteStatus("No internet, so the phone remote is off. The desk and the projector work normally."));
}
