/* Song proposals: members propose, an assigned teacher or the Music Director approves,
   and only then can the song be added to a service. The database rules enforce the same steps. */
import{auth,db,myProfile}from"../../firebase-config.js";
import{onAuthStateChanged}from"https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import{collection,doc,getDoc,getDocs,query,where,orderBy,limit,onSnapshot,addDoc,setDoc,updateDoc,deleteDoc,serverTimestamp}from"https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
const $=i=>document.getElementById(i),$$=s=>[...document.querySelectorAll(s)],esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const STATE={pending:"Waiting for approval",checked:"A teacher agreed. The Music Director answers next",approved:"Approved, waiting to be added to a service",added:"In the service",declined:"Not this time"};
let me=null,name="",lead=false,reviewer=false,kind="library",library=[],mine=[],all=[],assigned={teacherUids:[],teacherNames:[]},adding=null,stopAll=null,tab="";
const day=d=>{const t=/^\d{4}-\d\d-\d\d$/.test(d||"")?new Date(d+"T00:00:00"):null;return t?t.toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short",year:"numeric"}):""};
const when=t=>t?.toDate?t.toDate().toLocaleDateString("en-GB",{day:"numeric",month:"short"}):"just now";
const say=(t,keep)=>{const s=$("say");s.textContent=t;s.hidden=!t;clearTimeout(say.t);if(t&&!keep)say.t=setTimeout(()=>s.hidden=true,9000)};
const why=e=>e?.code==="permission-denied"?"JWT did not allow this. Ask the Music Director to check your access.":e?.code==="unavailable"?"There is no internet. Try again when you are connected.":"This did not work: "+(e?.message||"unknown error");
function open(t){tab=t;$$("[data-page]").forEach(s=>s.hidden=s.dataset.page!==t);$$("[data-tab]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.tab===t)));if(t==="who")people()}
$("tabs").onclick=e=>{const b=e.target.closest("[data-tab]");if(b){say("");open(b.dataset.tab)}};

/* one song */
function card(p,view){
 const s=library.find(x=>x.id===p.songId),words=p.lyrics||(typeof s?.lyrics==="string"?s.lyrics:""),own=p.memberUid===me.uid,may=reviewer&&(lead||!own);
 const facts=[p.artist,p.language,p.key&&"Key "+p.key,p.songId?"In the JWT library":"New song"].filter(Boolean).join(" · ");
 let h='<article class="box song-card" data-id="'+esc(p.id)+'"><h2>'+esc(p.title)+'</h2><p class="by muted">'+esc(facts)+"</p>";
 h+='<p class="state '+esc(p.status)+'">'+esc(STATE[p.status]||p.status)+(p.status==="added"&&p.serviceTitle?": "+esc(p.serviceTitle)+(p.serviceOn?", "+esc(day(p.serviceOn)):""):"")+"</p>";
 h+='<p class="by muted">'+(p.waits?"Saved on this device, it is sent when there is internet. Written ":view==="mine"?"Sent ":"Proposed by "+esc(p.memberName)+", ")+esc(when(p.createdAt))+(p.serviceDate?", for "+esc(day(p.serviceDate)):"")+"</p>";
 if(p.reason)h+='<p class="why">'+esc(p.reason)+"</p>";
 if(p.reviewNote)h+='<p class="why"><b>'+esc(p.reviewedByName||"Reviewer")+":</b> "+esc(p.reviewNote)+"</p>";
 else if(view!=="mine"&&p.reviewedByName)h+='<p class="by muted">Decided by '+esc(p.reviewedByName)+"</p>";
 if(words)h+="<details><summary>Read the words</summary><pre>"+esc(words)+"</pre></details>";
 const link=/^https:\/\//.test(p.link||"")?'<a class="btn" href="'+esc(p.link)+'">Listen</a>':"";
 let b="";
 if(view==="mine"){if(p.status==="pending")b='<button type="button" data-do="withdraw">Withdraw</button>'}
 else if(p.dayId&&["pending","checked"].includes(p.status))b='<a class="btn" href="teacher-workspace.html#songs">Answer on the Teachers page</a>';
 else if(!may)h+='<p class="muted">This is your own song, so someone else must decide.</p>';
 else if(p.status==="pending"){h+='<label for="n-'+esc(p.id)+'">Note to the member</label><input id="n-'+esc(p.id)+'" data-note maxlength="500" autocomplete="off">';b='<button type="button" class="primary" data-do="approved">Approve</button><button type="button" data-do="declined">Not this time</button>'}
 else if(p.status==="approved")b='<button type="button" class="primary" data-do="add">Add to a service</button><button type="button" data-do="declined">Not this time</button>';
 else if(p.status==="added")b='<button type="button" data-do="approved">Mark as not in a service</button>';
 else b='<button type="button" data-do="approved">Approve after all</button>';
 return h+(link||b?'<div class="help-row">'+b+link+"</div>":"")+"</article>"}
const none=t=>'<p class="box muted">'+esc(t)+"</p>",list=(h,a,view,empty)=>{
 /* keep a half written note when the list refreshes */
 const kept={},on=document.activeElement?.id;h.querySelectorAll("[data-note]").forEach(i=>kept[i.id]=i.value);const opened=[...h.querySelectorAll("details[open]")].map(d=>d.closest("[data-id]").dataset.id);
 h.innerHTML=a.length?a.map(p=>card(p,view)).join(""):none(empty);h.querySelectorAll("[data-note]").forEach(i=>{if(kept[i.id])i.value=kept[i.id];if(i.id===on)i.focus()});opened.forEach(i=>h.querySelector('[data-id="'+CSS.escape(i)+'"] details')?.setAttribute("open",""))};
const time=p=>p.createdAt?.toMillis?.()??Date.now();
function paint(){
 list($("listMine"),[...mine].sort((a,b)=>time(b)-time(a)),"mine","You have not proposed a song yet.");
 const by=(...s)=>all.filter(p=>s.includes(p.status)),w=by("pending","checked").sort((a,b)=>(a.serviceDate||"9").localeCompare(b.serviceDate||"9")||time(a)-time(b)),r=by("approved").sort((a,b)=>(a.serviceDate||"9").localeCompare(b.serviceDate||"9"));
 list($("listReview"),w,"review","No songs are waiting for you.");list($("listReady"),r,"review","No approved songs are waiting to be added.");list($("listDone"),by("added","declined").sort((a,b)=>time(b)-time(a)).slice(0,60),"review","Nothing has been decided yet.");
 const n={pending:w.length,approved:r.length,mine:mine.filter(p=>p.status==="pending").length};$$("[data-n]").forEach(b=>b.textContent=n[b.dataset.n]||"")}

/* decisions */
$("app").addEventListener("click",async e=>{const b=e.target.closest("[data-do]");if(!b)return;const c=b.closest("[data-id]"),p=[...all,...mine].find(x=>x.id===c.dataset.id),k=b.dataset.do;if(!p)return;
 if(k==="add"){askService(p);return}
 if(k==="withdraw"){if(!confirm("Withdraw "+p.title+"?"))return;try{await deleteDoc(doc(db,"songProposals",p.id));say(p.title+" was withdrawn.")}catch(x){say(why(x),true)}return}
 b.disabled=true;const note=c.querySelector("[data-note]");
 try{await decide(p,{status:k,...(note?{reviewNote:note.value.trim()}:{}),...(p.status==="added"?{serviceTitle:"",serviceOn:""}:{})});
  say(k==="approved"?(p.status==="added"?p.title+" is back under Ready to add. Remove it from the service in the planner too.":p.title+" is approved. Add it to a service under Ready to add."):p.title+" was marked not this time.")}
 catch(x){b.disabled=false;say(why(x),true)}});
const decide=async(p,v)=>{await updateDoc(doc(db,"songProposals",p.id),{...v,reviewedBy:me.uid,reviewedByName:name,reviewedAt:serverTimestamp()});
 /* the person who proposed it hears the answer */
 const T={approved:["Your song was approved",p.title+" waits to be added to a service."],added:["Your song is in a service",p.title+" is in "+(v.serviceTitle||"a service")+(v.serviceOn?", "+day(v.serviceOn):"")+"."],declined:["Not this time",p.title+" was not chosen now."]}[v.status];
 if(T&&p.memberUid&&p.memberUid!==me.uid)import("./jwt-notice.js").then(n=>n.toOne(p.memberUid,{kind:"song",title:T[0],text:T[1]+(v.reviewNote?"\n"+v.reviewNote:""),href:"song-proposals.html#mine"})).catch(()=>{})};

/* add an approved song to a service saved on this device */
const read=k=>{try{const v=JSON.parse(localStorage.getItem(k)||"[]");return Array.isArray(v)?v:[]}catch{return[]}};
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
function nextSunday(){const d=new Date();d.setDate(d.getDate()+((7-d.getDay())%7||7));return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)}
function askService(p){adding=p;$("addWhat").textContent=p.title;const S=$("service"),P=read("jwt02_programmes").filter(x=>x?.id&&(!x.date||x.date>=today())).sort((a,b)=>(a.date||"9").localeCompare(b.date||"9"));
 S.innerHTML=P.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.title)+(x.date?", "+esc(day(x.date)):"")+"</option>").join("")+'<option value="">A new service</option>';
 const fit=P.find(x=>p.serviceDate&&x.date===p.serviceDate);S.value=fit?fit.id:p.serviceDate?"":P[0]?.id??"";$("sDate").value=p.serviceDate||nextSunday();pickService();$("adder").showModal()}
function pickService(){const p=read("jwt02_programmes").find(x=>x.id===$("service").value);$("newService").hidden=!!p;$("addNote").textContent=p?.status==="approved"?"This service is already approved. After this change it needs approval again in the planner.":(lead?"The service is saved on this device, in the service planner.":"The service is saved on this device only. If the Music Director plans this service, leave the song under Ready to add for them.")}
$("service").onchange=pickService;$("addNo").onclick=()=>$("adder").close();
$("addForm").onsubmit=async e=>{e.preventDefault();const p=adding,btn=$("addGo");if(!p||btn.disabled)return;btn.disabled=true;
 const before=[localStorage.getItem("jwt02_songs"),localStorage.getItem("jwt02_programmes")];
 try{
  const songs=read("jwt02_songs"),progs=read("jwt02_programmes"),same=t=>String(t||"").trim().toLowerCase();
  let s=songs.find(x=>p.songId&&String(x.id)===p.songId)||songs.find(x=>same(x.title)===same(p.title));
  if(!s){let full=library.find(x=>x.id===p.songId);if(p.songId&&!full){const d=await getDoc(doc(db,"songs",p.songId));if(d.exists())full={id:d.id,...d.data()}}
   s=full?{id:full.id,title:full.title,artist:full.artist||"",language:full.language||"",category:full.category||"Worship",key:full.key||"",bpm:full.bpm||"",lyrics:String(full.lyrics||""),chords:full.chords||""}:{id:"sp"+p.id,title:p.title,artist:p.artist||"",language:p.language||"Other",category:"Worship",key:p.key||"",bpm:"",lyrics:p.lyrics||"",chords:""};songs.push(s)}
  let g=progs.find(x=>x.id===$("service").value);
  if(!g){const t=$("sTitle").value.trim();if(!t||!$("sDate").value){$("addNote").textContent="Enter the service title and date.";return}g={id:"p"+Date.now(),title:t,date:$("sDate").value,theme:"",songIds:[],status:"draft"};progs.push(g)}
  g.songIds=Array.isArray(g.songIds)?g.songIds:[];const there=g.songIds.map(String).includes(String(s.id));if(!there){g.songIds.push(s.id);g.status="draft"}
  localStorage.setItem("jwt02_songs",JSON.stringify(songs));localStorage.setItem("jwt02_programmes",JSON.stringify(progs));
  await decide(p,{status:"added",serviceTitle:g.title.slice(0,120),serviceOn:g.date||""});
  $("adder").close();say(p.title+(there?" was already in ":" was added to ")+g.title+". Set the order and approve the service in the service planner."+(s.lyrics?"":" This song has no words yet, so add them before the service."),true)
 }catch(x){["jwt02_songs","jwt02_programmes"].forEach((k,i)=>before[i]===null?localStorage.removeItem(k):localStorage.setItem(k,before[i]));$("addNote").textContent=why(x)}
 finally{btn.disabled=false}};

/* propose */
$$("[data-kind]").forEach(b=>b.onclick=()=>{kind=b.dataset.kind;$$("[data-kind]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));$("fromLibrary").hidden=kind!=="library";$("newSong").hidden=kind==="library"});
$("form").onsubmit=async e=>{e.preventDefault();const lib=kind==="library",s=library.find(x=>x.id===$("song").value),title=lib?s?.title||"":$("title").value.trim();
 if(!title){say(lib?"Choose a song first.":"Enter the song title.",true);$(lib?"song":"title").focus();return}
 let link=lib?"":$("link").value.trim();if(link&&!/^https?:\/\//i.test(link))link="https://"+link;link=link.replace(/^http:/i,"https:");
 try{if(link)new URL(link)}catch{say("That link does not look right. Correct it or leave it empty.",true);$("link").focus();return}
 if(mine.some(p=>["pending","approved"].includes(p.status)&&p.title.toLowerCase()===title.toLowerCase())){say("You have already proposed "+title+". See My songs.",true);return}
 $("send").disabled=true;
 try{const job=addDoc(collection(db,"songProposals"),{memberUid:me.uid,memberName:name,songId:lib?s.id:"",title:title.slice(0,120),artist:(lib?String(s.artist||""):$("artist").value.trim()).slice(0,120),language:(lib?String(s.language||""):$("language").value).slice(0,30),key:(lib?String(s.key||""):$("key").value).slice(0,12),link,lyrics:lib?"":$("lyrics").value.trim(),reason:$("reason").value.trim(),serviceDate:$("date").value,status:"pending",createdAt:serverTimestamp()});
  /* without internet the database keeps the proposal here and sends it itself later, so nobody waits for an answer */
  const sent=await Promise.race([job.then(()=>true),new Promise(f=>setTimeout(()=>f(false),navigator.onLine?6000:60))]);if(!sent)job.catch(x=>say(title+": "+why(x),true));
  $("form").reset();$("picked").textContent="";open("mine");say(sent?title+" was sent. It is waiting for approval.":title+" is saved on this device. It is sent by itself when you open JWT with internet.",!sent)}
 catch(x){say(why(x),true)}finally{$("send").disabled=false}};

/* the Music Director chooses the teachers who may approve */
async function people(){const h=$("people");h.innerHTML='<p class="muted">Loading members…</p>';
 try{const q=await getDocs(query(collection(db,"users"),where("status","==","active"))),T=u=>Array.isArray(u.memberTypes)&&u.memberTypes.includes("teacher");
  const L=q.docs.map(d=>({id:d.id,...d.data()})).filter(u=>u.id!==me.uid&&u.role==="member"&&u.deviceType!=="projector").sort((a,b)=>T(b)-T(a)||String(a.displayName||"").localeCompare(String(b.displayName||"")));
  h.innerHTML=L.length?L.map(u=>'<label><input type="checkbox" value="'+esc(u.id)+'" data-name="'+esc(u.displayName||u.email||"JWT member")+'"'+(assigned.teacherUids.includes(u.id)?" checked":"")+"><span>"+esc(u.displayName||u.email||"JWT member")+"</span>"+(T(u)?"<small>Music teacher</small>":"")+"</label>").join(""):'<p class="muted">There are no active members to choose yet.</p>'}
 catch(x){h.innerHTML=none(why(x))}}
$("whoForm").onsubmit=async e=>{e.preventDefault();const c=$$("#people input:checked");if(c.length>20){say("Choose 20 people or fewer.",true);return}if(!$("people").querySelector("input"))return;
 try{await setDoc(doc(db,"settings","songProposals"),{teacherUids:c.map(i=>i.value),teacherNames:c.map(i=>i.dataset.name.slice(0,80)),updatedAt:serverTimestamp(),updatedBy:me.uid});say(c.length?"Saved. "+c.map(i=>i.dataset.name).join(", ")+" may now approve songs.":"Saved. Only the Music Director may approve songs.")}catch(x){say(why(x),true)}};

function access(){
 const was=reviewer;reviewer=lead||assigned.teacherUids.includes(me.uid);
 ["review","ready","done"].forEach(t=>document.querySelector('[data-tab="'+t+'"]').hidden=!reviewer);document.querySelector('[data-tab="who"]').hidden=!lead;$("toPlanner").hidden=!reviewer;
 $("lead").textContent=reviewer?"Approve the songs the team proposes, then add them to a service.":"Propose a song for a service. It is added only after it is approved.";
 $("goesTo").textContent="It goes to the Music Director"+(assigned.teacherNames.length?" and "+assigned.teacherNames.join(", "):"")+" for approval.";
 if(reviewer&&!stopAll)stopAll=onSnapshot(query(collection(db,"songProposals"),orderBy("createdAt","desc"),limit(300)),s=>{all=s.docs.map(d=>({id:d.id,...d.data()}));paint()},x=>{stopAll=null;say(why(x),true)});
 if(!reviewer&&stopAll){stopAll();stopAll=null;all=[]}
 if(!tab||(was!==reviewer&&["review","ready","done"].includes(tab)&&!reviewer))open(reviewer?"review":location.hash==="#mine"?"mine":"propose");
 paint()}

onAuthStateChanged(auth,async user=>{if(!user){location.replace("login.html");return}
 try{const s=await myProfile(user);if(!s.exists()||s.data().status!=="active")throw Error("Your JWT membership is not active.");
  me=user;const p=s.data();name=String(p.displayName||user.displayName||user.email||"JWT member").slice(0,80);lead=["music_director","admin","super_admin"].includes(String(p.role||"").toLowerCase());$("who").textContent=name;
  const a=await getDoc(doc(db,"settings","songProposals")).catch(()=>null);if(a?.exists())assigned={teacherUids:a.data().teacherUids||[],teacherNames:a.data().teacherNames||[]};
  access();$("app").hidden=false;document.body.classList.remove("jwt-auth-pending");
  onSnapshot(doc(db,"settings","songProposals"),d=>{if(!d.exists())return;const v=d.data();assigned={teacherUids:v.teacherUids||[],teacherNames:v.teacherNames||[]};access()},()=>{});
  onSnapshot(query(collection(db,"songProposals"),where("memberUid","==",user.uid)),{includeMetadataChanges:true},q=>{mine=q.docs.map(d=>({id:d.id,waits:d.metadata.hasPendingWrites,...d.data()}));paint()},x=>say(why(x),true));
  onSnapshot(query(collection(db,"songs"),where("status","==","approved")),q=>{library=q.docs.map(d=>({id:d.id,...d.data()})).sort((x,y)=>String(x.title||"").localeCompare(String(y.title||"")));const v=$("song").value;$("song").innerHTML='<option value="">'+(library.length?"Choose a song":"No songs in the library yet")+"</option>"+library.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.title||"Untitled song")+(x.key?", "+esc(x.key):"")+"</option>").join("");$("song").value=library.some(x=>x.id===v)?v:"";paint()},x=>{$("song").innerHTML='<option value="">Songs could not be loaded</option>'});
 }catch(x){$("who").textContent="Could not open this page: "+x.message;document.body.classList.remove("jwt-auth-pending")}});
/* a song file from this device, or one that came by Bluetooth. It fills in the title and waits for Music Studio; the file itself is not sent */
$("pickFile").onclick=()=>$("songFile").click();$("songFile").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;document.querySelector('[data-kind="new"]')?.click();const m=/^(.*?)\s+-\s+(.+)$/.exec(f.name.replace(/\.[^.]+$/,"").replace(/[_]+/g," ").replace(/^\d+[ .-]+/,"").trim()),t=m?m[2]:f.name.replace(/\.[^.]+$/,"").replace(/[_]+/g," ").replace(/^\d+[ .-]+/,"").trim();if(!$("title").value)$("title").value=t.slice(0,120);if(m&&!$("artist").value)$("artist").value=m[1].slice(0,120);
 try{await window.JWTOffline.drop.add(f);$("picked").innerHTML='The song is on this device. <a href="music-director/music-studio.html#drop">Open it in Music Studio</a> to find its key and chords. The file is not sent with the proposal, so add a link if others should hear it.'}catch{$("picked").textContent="The title is filled in, but this device has no room to keep the file."}};
