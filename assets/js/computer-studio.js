import {auth,db} from "../../firebase-config.js";
import {onAuthStateChanged,signOut} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {doc,getDoc} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import {getFunctions,httpsCallable} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js";
const functions=getFunctions(undefined,"africa-south1");
const publishProjectorProgrammeCall=httpsCallable(functions,"publishProjectorProgramme");
const $=id=>document.getElementById(id);let KEY="jwt_computer_studio_v1_unverified";
const programmeStorageKey=()=> "jwt_computer_studio_programmes_"+(user?.uid||"unverified");
function updateConnectionState(){
 const online=navigator.onLine;
 const node=$("connectionState");
 if(!node)return;
 node.textContent=online?"Network available":"Offline · local work only";
 node.classList.toggle("offline",!online);
}
window.addEventListener("online",updateConnectionState);
window.addEventListener("offline",updateConnectionState);
updateConnectionState();
let profile=null,user=null,songs=[],programme=[],slides=[],selectedSlide=0,cover=null,selectedSong=null;
let authGeneration=0;
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const write=()=>localStorage.setItem(KEY,JSON.stringify({programme,slides,updatedAt:new Date().toISOString()}));
function allowedRole(p){return ["member","music_director","admin","super_admin"].includes(String(p.role||"member").toLowerCase())}
function showView(name){document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="view-"+name));document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b.dataset.view===name));if(name==="preview")renderPreview()}
document.querySelectorAll(".nav").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
$("signOut").addEventListener("click",async()=>{
 const button=$("signOut");
 if(button.disabled)return;
 button.disabled=true;
 button.textContent="Signing out…";
 try{
  await signOut(auth);
  location.replace("../login.html");
 }catch(error){
  button.disabled=false;
  button.textContent="Sign out";
  const notice=$("authNotice");
  notice.hidden=false;
  notice.textContent="Sign out could not be completed: "+(error?.message||"Please try again.");
 }
});
$("openProjector").addEventListener("click",()=>window.open("projector.html","JWTProjection","popup=yes,width=1200,height=800"));
function loadSongs(){const merged=new Map();for(const source of [read("jwt_songs_v1",[]),read("jwt02_songs",[])]){if(!Array.isArray(source))continue;for(const song of source){if(!song||typeof song!=="object")continue;const id=String(song.id??song.songId??song.title??"").trim();if(!id)continue;merged.set(id,{...(merged.get(id)||{}),...song,id:song.id??id});}}songs=[...merged.entries()].map(([id,song])=>({...song,_id:id,title:song.title||song.name||"Untitled song"}));renderCovers()}
function renderCovers(){const q=$("songSearch").value.toLowerCase();const items=songs.filter(s=>(s.title+" "+(s.artist||"")+" "+(s.key||"")).toLowerCase().includes(q));if(cover){cover.destroy();cover=null}cover=window.JWT?.createCoverFlow({root:$("songCoverFlow"),items,getTitle:s=>s.title,getMeta:s=>[s.key||"",s.bpm?s.bpm+" BPM":""].filter(Boolean).join(" · "),onSelect:s=>{selectedSong=s;$("songDetails").textContent=[s.title,s.artist||"",s.key?"Key "+s.key:"",s.bpm?s.bpm+" BPM":""].filter(Boolean).join(" · ")+" — "+(s.lyrics?"Lyrics available":"Song details available") ;$("addSong").disabled=false},emptyText:"No songs found in the locally available library."})}
$("songSearch").addEventListener("input",renderCovers);$("refreshLibrary").addEventListener("click",loadSongs);
function autoSlides(song){const raw=String(song.lyrics||song.content||song.text||"").replace(/\r/g,"").split("\n");const chunks=[];let block=[];for(const line of raw){if(!line.trim()){if(block.length)chunks.push(block),block=[];continue}block.push(line.trim());if(block.length>=4){chunks.push(block);block=[]}}if(block.length)chunks.push(block);return (chunks.length?chunks:[[song.title]]).map((lines,i)=>({id:crypto.randomUUID(),title:song.title+(chunks.length>1?" · "+(i+1):""),lines:lines.join("\n"),align:"center",style:"emerald",auto:true,sourceSongId:song._id}))}
function addSong(song){programme.push({id:crypto.randomUUID(),type:"song",title:song.title,songId:song._id,song});slides.push(...autoSlides(song));renderProgramme();write()}
$("addSong").addEventListener("click",()=>{if(selectedSong){addSong(selectedSong);$("programmeStatus").textContent=selectedSong.title+" added with auto-generated slides."}});
function renderProgramme(){
 const root=$("programmeList");root.replaceChildren();
 if(!programme.length){const empty=document.createElement("div");empty.className="programme-empty";empty.innerHTML="<strong>Your service sequence is waiting.</strong><span>Add songs from the worship library, then arrange the order here.</span>";root.append(empty);return}
 programme.forEach((item,i)=>{
  const row=document.createElement("article");row.className="programme-item programme-track";row.draggable=true;row.dataset.index=String(i);
  const handle=document.createElement("span");handle.className="programme-grip";handle.textContent="⠿";handle.title="Drag to reorder";handle.setAttribute("aria-hidden","true");
  const number=document.createElement("span");number.className="programme-number";number.textContent=String(i+1).padStart(2,"0");
  const info=document.createElement("div");info.className="programme-track-info";
  const strong=document.createElement("strong"),small=document.createElement("small");
  strong.textContent=item.title||"Untitled segment";small.textContent=item.type==="song"?"Worship song · "+(item.song?.key?"Key "+item.song.key:"Key not set"):String(item.type||"Service segment");
  info.append(strong,small);
  const controls=document.createElement("div");controls.className="programme-track-controls";
  const up=document.createElement("button");up.type="button";up.textContent="↑";up.title="Move earlier";up.disabled=i===0;up.addEventListener("click",()=>moveProgrammeItem(i,i-1));
  const down=document.createElement("button");down.type="button";down.textContent="↓";down.title="Move later";down.disabled=i===programme.length-1;down.addEventListener("click",()=>moveProgrammeItem(i,i+1));
  const remove=document.createElement("button");remove.type="button";remove.textContent="Remove";remove.addEventListener("click",()=>{programme.splice(i,1);slides=slides.filter(s=>s.sourceSongId!==item.songId);if(selectedSlide>=slides.length)selectedSlide=Math.max(0,slides.length-1);renderProgramme();renderSlideList();renderPreview();write()});
  controls.append(up,down,remove);row.append(handle,number,info,controls);
  row.addEventListener("dragstart",e=>{e.dataTransfer.setData("text/plain",String(i));e.dataTransfer.effectAllowed="move";row.classList.add("dragging")});
  row.addEventListener("dragend",()=>row.classList.remove("dragging"));
  row.addEventListener("dragover",e=>{e.preventDefault();e.dataTransfer.dropEffect="move";row.classList.add("drop-target")});
  row.addEventListener("dragleave",()=>row.classList.remove("drop-target"));
  row.addEventListener("drop",e=>{e.preventDefault();row.classList.remove("drop-target");const from=Number(e.dataTransfer.getData("text/plain"));if(Number.isInteger(from)&&from!==i)moveProgrammeItem(from,i)});
  root.append(row);
 });
}
function moveProgrammeItem(from,to){if(from<0||to<0||from>=programme.length||to>=programme.length||from===to)return;const [item]=programme.splice(from,1);programme.splice(to,0,item);renderProgramme();write()}
function renderSlideList(){
 const root=$("slideList");root.replaceChildren();
 const count=$("slideCount");if(count)count.textContent=slides.length+" slide"+(slides.length===1?"":"s");
 if(!slides.length){const empty=document.createElement("div");empty.className="slide-empty";empty.textContent="Your slide thumbnails will appear here.";root.append(empty);renderPreview();return}
 slides.forEach((s,i)=>{
  const b=document.createElement("button");b.type="button";b.className="slide-item"+(i===selectedSlide?" selected":"");b.setAttribute("aria-label","Edit slide "+(i+1)+": "+(s.title||"Untitled slide"));
  const thumb=document.createElement("span");thumb.className="slide-thumb "+(s.style||"emerald");
  const thumbTitle=document.createElement("strong");thumbTitle.textContent=s.title||"Untitled slide";
  const thumbText=document.createElement("small");thumbText.textContent=String(s.lines||"Add slide text").slice(0,75);
  thumb.append(thumbTitle,thumbText);
  const meta=document.createElement("span");meta.className="slide-thumb-meta";meta.textContent=String(i+1).padStart(2,"0")+" · "+(s.auto?"AUTO":"CUSTOM");
  b.append(thumb,meta);b.addEventListener("click",()=>selectSlide(i));root.append(b)
 });
}

function selectSlide(i){selectedSlide=i;const s=slides[i];if(!s)return;$("slideHeading").value=s.title||"";$("slideText").value=s.lines||"";$("slideAlign").value=s.align||"center";$("slideStyle").value=s.style||"emerald";renderSlideList();renderPreview()}
$("applySlide").addEventListener("click",()=>{const s=slides[selectedSlide];if(!s)return;s.title=$("slideHeading").value;s.lines=$("slideText").value;s.align=$("slideAlign").value;s.style=$("slideStyle").value;s.auto=false;renderSlideList();renderPreview();write()});
$("addSlide").addEventListener("click",()=>{slides.push({id:crypto.randomUUID(),title:"New slide",lines:"",align:"center",style:"emerald",auto:false});selectSlide(slides.length-1);write()});
$("resetSlide").addEventListener("click",()=>{const s=slides[selectedSlide];if(!s)return;if(s.sourceSongId){const song=programme.find(p=>p.songId===s.sourceSongId)?.song;if(song){const generated=autoSlides(song);const idx=slides.findIndex(x=>x.sourceSongId===s.sourceSongId);slides.splice(idx,slides.filter(x=>x.sourceSongId===s.sourceSongId).length,...generated);selectedSlide=Math.max(0,idx);selectSlide(selectedSlide)}}else{$("slideHeading").value=s.title||"";$("slideText").value=s.lines||""}});
function renderPreview(){
 const s=slides[selectedSlide];
 const build=(root,canvas=false)=>{if(!root)return;root.className=(canvas?"slide-canvas":"slide-preview")+" "+(s?.style==="warm"?"warm":s?.style==="midnight"?"midnight":"");root.replaceChildren();const eyebrow=document.createElement("span");eyebrow.textContent="JWT · JERUSALEM WORSHIP TEAM";const title=document.createElement(canvas?"strong":"h2");title.textContent=s?(s.title+"\n\n"+s.lines):"Your presentation preview appears here.";title.style.textAlign=s?.align||"center";root.append(eyebrow,title)};
 build($("slidePreview"),false);build($("slideCanvas"),true);
}
$("prevSlide").addEventListener("click",()=>{if(slides.length)selectSlide((selectedSlide-1+slides.length)%slides.length)});$("nextSlide").addEventListener("click",()=>{if(slides.length)selectSlide((selectedSlide+1)%slides.length)});
document.querySelectorAll("[data-slide-step]").forEach(b=>b.addEventListener("click",()=>{if(slides.length)selectSlide((selectedSlide+Number(b.dataset.slideStep)+slides.length)%slides.length)}));
$("newProgramme").addEventListener("click",()=>{programme=[];slides=[];selectedSlide=0;$("programmeTitle").value="";renderProgramme();renderSlideList();renderPreview();write();$("programmeStatus").textContent="New programme started."});
$("saveProgramme").addEventListener("click",()=>{const data={id:"jwt-studio-"+Date.now(),title:$("programmeTitle").value||"Untitled service",date:$("programmeDate").value,programme,slides,updatedAt:new Date().toISOString()};const storageKey=programmeStorageKey(),all=read(storageKey,[]);all.unshift(data);localStorage.setItem(storageKey,JSON.stringify(all.slice(0,50)));write();$("programmeStatus").textContent="Programme saved on this device. Cloud publication remains a separate authorised action."});
$("loadProgramme").addEventListener("click",()=>{const all=read(programmeStorageKey(),[]);if(!all.length){$("programmeStatus").textContent="No saved computer-studio programmes found.";return}const p=all[0];programme=p.programme||[];slides=p.slides||[];$("programmeTitle").value=p.title||"";$("programmeDate").value=p.date||"";selectedSlide=0;renderProgramme();renderSlideList();if(slides.length)selectSlide(0);else renderPreview();$("programmeStatus").textContent="Loaded: "+p.title});
$("sendProgramme").addEventListener("click",async()=>{if(String(profile?.role||"").toLowerCase()!=="music_director"){$("programmeStatus").textContent="Only the authorised Music Director can publish a projector programme.";return}if(!navigator.onLine){$("programmeStatus").textContent="Connect to the internet before publishing to the secure projector service.";return}const title=$("programmeTitle").value.trim()||"JWT Service";const payloadSlides=slides.map(slide=>({title:String(slide.title||""),lines:String(slide.lines||""),align:String(slide.align||"center"),style:String(slide.style||"emerald")}));const button=$("sendProgramme");button.disabled=true;try{const result=await publishProjectorProgrammeCall({title,slides:payloadSlides});$("programmeStatus").textContent="Published securely to the paired projector. Programme ID: "+result.data.programmeId+". Expires in 12 hours."; }catch(error){console.error("Secure projector publication failed",error);$("programmeStatus").textContent=error.message||"Could not publish. Confirm that an authorised projector is paired."; }finally{button.disabled=false;}});
function broadcast(data){if(!("BroadcastChannel" in window))throw new Error("This browser does not support the projector communication channel.");const channel=new BroadcastChannel("jwt_projector_v1");channel.postMessage(data);channel.close()}
function projectorPayload(slide,blank=false){const lines=String(slide?.lines||"").split(/\r?\n/).filter(line=>line.trim()).map(text=>({text,chords:[]}));return {ready:true,title:$("programmeTitle").value||"JWT WORSHIP",section:slide?.title||"WORSHIP",lines,fontSize:48,theme:localStorage.getItem("jwt_theme")||"emerald",blank,preset:slide?.style==="midnight"?"night":slide?.style==="warm"?"sunrise":"emerald",mediaId:null,dim:35,brightness:100,loop:true,muted:true,backgroundOnly:false,hiddenControls:true,programmeProgress:slides.length?((selectedSlide+1)/slides.length)*100:0}}
$("goLive").addEventListener("click",()=>{const s=slides[selectedSlide];if(!s){$("outputStatus").textContent="Create or select a slide first.";return}try{broadcast(projectorPayload(s));$("outputStatus").textContent="Slide sent to the existing JWT projector channel. Confirm that the projection screen is open and displaying it."}catch(error){$("outputStatus").textContent=error.message}});
$("blackout").addEventListener("click",()=>{try{broadcast(projectorPayload(slides[selectedSlide]||{title:"JWT",lines:""},true));$("outputStatus").textContent="Black-screen command sent. Confirm on the projector display."}catch(error){$("outputStatus").textContent=error.message}});
onAuthStateChanged(auth,async current=>{const generation=++authGeneration;if(!current){user=null;profile=null;const next=encodeURIComponent("music-director/computer-studio.html");location.replace("../login.html?next="+next);return}user=current;profile=null;KEY="jwt_computer_studio_v1_"+current.uid;try{const snap=await getDoc(doc(db,"users",current.uid));if(generation!==authGeneration||auth.currentUser?.uid!==current.uid)return;if(!snap.exists()||snap.data().status!=="active")throw new Error("Your JWT membership is not active. Contact the Music Director.");profile=snap.data();if(!allowedRole(profile))throw new Error("This account does not have access to the Computer Studio.");$("accountName").textContent=profile.displayName||current.email;$("rolePill").textContent=String(profile.role||"member").replace("_"," ");document.body.classList.remove("jwt-auth-pending");$("studioMain").hidden=false;loadSongs();const saved=read(KEY,{});programme=saved.programme||[];slides=saved.slides||[];renderProgramme();renderSlideList();if(slides.length)selectSlide(0);else renderPreview();if(!["music_director","admin","super_admin"].includes(String(profile.role||"member").toLowerCase())){document.querySelectorAll("#saveProgramme,#sendProgramme,#goLive,#blackout,#openProjector").forEach(b=>b.disabled=true);$("programmeStatus").textContent="Member view: ask the Music Director to publish or operate the service presentation."}}catch(error){
 if(generation!==authGeneration||auth.currentUser?.uid!==current.uid)return;
 const code=String(error?.code||"");
 const transient=["unavailable","network-request-failed","deadline-exceeded","webchannel-connection"].some(x=>code.includes(x)) || !navigator.onLine;
 if(transient){
  document.body.classList.remove("jwt-auth-pending");
  $("authNotice").hidden=false;
  $("authNotice").textContent="JWT could not verify your membership with the server. Your signed-in session has been preserved, but Computer Studio remains locked until membership can be verified. Reconnect to the internet and reload this page. Local programme data has not been deleted.";
 }else{
  alert(error.message);
  await signOut(auth);
  location.replace("../login.html");
 }
}});

