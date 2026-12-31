/* Service Songs: the one place where songs are brought and answered. Members bring them, a teacher or the Music Director approves,
   and an approved song goes by itself into the service on the calendar. The database rules enforce the same steps. */
import{db,onMember}from"../../firebase-config.js";
import{collection,doc,getDoc,getDocs,query,where,orderBy,limit,onSnapshot,addDoc,setDoc,deleteDoc,updateDoc,writeBatch,serverTimestamp}from"https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import*as R from"./jwt-song-rules.js";
import{serviceList,partName,ORDER,serviceName}from"./jwt-service-list.js";
import{listen,save,note as write,KINDS,title as dayTitle}from"./jwt-days.js";
import*as PUT from"./jwt-put.js";
const $=i=>document.getElementById(i),$$=s=>[...document.querySelectorAll(s)],esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const STATE={pending:"Waiting for approval",checked:"One yes is given. One more is needed",approved:"Approved, waiting for its service",added:"In the service",declined:"Not this time",withdrawn:"Taken back by the member"};
let boss=false,teacher=false,rv="",heard=false,alerts=[],me=null,name="",lead=false,reviewer=false,library=[],mine=[],all=[],assigned={teacherUids:[],teacherNames:[]},adding=null,stopAll=null,tab="";
const day=d=>{const t=/^\d{4}-\d\d-\d\d$/.test(d||"")?new Date(d+"T00:00:00"):null;return t?t.toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short",year:"numeric"}):""};
const when=t=>t?.toDate?t.toDate().toLocaleDateString("en-GB",{day:"numeric",month:"short"}):"just now";
const say=(t,keep)=>{const s=$("say");s.textContent=t;s.hidden=!t;clearTimeout(say.t);if(t&&!keep)say.t=setTimeout(()=>s.hidden=true,9000)};
const why=e=>e?.code==="permission-denied"?"JWT did not allow this. Ask the Music Director to check your access.":e?.code==="unavailable"?"There is no internet. Try again when you are connected.":"This did not work: "+(e?.message||"unknown error");
function open(t){tab=t;$$("[data-page]").forEach(s=>s.hidden=s.dataset.page!==t);$$("[data-tab]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.tab===t)));if(t==="who")people();if(t==="service")whole()}
let service=null,planned=[];const named=d=>d?serviceName(d,planned)+", "+day(d):"any service";const whole=()=>{if(me&&!service)service=serviceList($("wholeService"),{want:new URLSearchParams(location.search).get("for")||"",me:{uid:me.uid,name},library:()=>library,mine:()=>mine,done:()=>open("mine")})};addEventListener("hashchange",()=>{const t=location.hash.slice(1).replace("propose","service");if(me&&["service","mine",...(reviewer?["review","ready","done"]:[])].includes(t))open(t)});
$("tabs").onclick=e=>{const b=e.target.closest("[data-tab]");if(b){say("");open(b.dataset.tab)}};

/* who may answer, and what the next yes is: checked needs one more person, approved is the last yes */
const early=p=>!p.dayId&&!!p.serviceDate&&R.check(p.title,p.serviceDate).what==="ask",puts=()=>lead||teacher&&assigned.teacherUids.includes(me.uid),two=p=>!!p.dayId||p.status==="checked"||early(p);
const mayAnswer=p=>reviewer&&(two(p)?p.memberUid!==me.uid:(lead||assigned.teacherUids.includes(me.uid))&&(lead||p.memberUid!==me.uid));
const yes=p=>!mayAnswer(p)?"":p.status==="pending"?two(p)?"checked":"approved":p.status==="checked"&&lead&&p.checkedBy!==me.uid?"approved":"";
/* one song */
function card(p,view,row){
 const s=library.find(x=>x.id===p.songId),words=p.lyrics||(typeof s?.lyrics==="string"?s.lyrics:""),own=p.memberUid===me.uid,may=mayAnswer(p);
 const facts=[p.artist,p.language,p.key&&"Key "+p.key,p.songId?"In the JWT library":"New song"].filter(Boolean).join(" · ");
 let h=row?'<li data-id="'+esc(p.id)+'"><b>'+esc(p.title)+'</b><small>'+esc(facts)+"</small>":'<article class="box song-card" data-id="'+esc(p.id)+'"><h2>'+esc(p.title)+'</h2><p class="by muted">'+esc(facts)+(p.part?' · '+esc(partName(p.part)):"")+"</p>";
 const here=p.status==="approved"&&PUT.placed(p,planned),lost=heard&&p.status==="added"&&PUT.homeless(p,planned);if(!row||view==="mine"||p.status!=="pending")h+='<p class="state '+(here?"added":esc(p.status))+'">'+esc(here?"In the service: "+named(p.serviceDate):lost?"Approved, not in the Session yet":STATE[p.status]||p.status)+(p.status==="added"&&p.serviceTitle&&!lost?": "+esc(p.serviceTitle)+(p.serviceOn?", "+esc(day(p.serviceOn)):""):"")+"</p>";
 if(!row)h+='<p class="by muted">'+(p.waits?"Saved on this device, it is sent when there is internet. Written ":view==="mine"?"Sent ":"Proposed by "+esc(p.memberName)+", ")+esc(when(p.createdAt))+(p.serviceDate?", for "+esc(named(p.serviceDate)):"")+"</p>";
 if(p.reason)h+='<p class="why">'+esc(p.reason)+"</p>";
 if(view!=="mine"&&["pending","checked","approved"].includes(p.status)&&R.used(p.title)){const k=R.check(p.title,p.serviceDate);h+='<p class="sr-hint '+(R.stops(k)?"stop":k.what==="ask"?"ask":"note")+'">'+esc(R.words(k))+"</p>"}
 if(p.checkedByName&&p.status==="checked")h+='<p class="by muted">'+esc(p.checkedByName)+" agreed.</p>";
 if(p.reviewNote)h+='<p class="why"><b>'+esc(p.reviewedByName||"Reviewer")+":</b> "+esc(p.reviewNote)+"</p>";
 else if(view!=="mine"&&p.reviewedByName&&p.status!=="checked")h+='<p class="by muted">Decided by '+esc(p.reviewedByName)+"</p>";
 if(words)h+="<details><summary>Read the words</summary><pre>"+esc(words)+"</pre></details>";
 const link=/^https:\/\//.test(p.link||"")?'<a class="btn" href="'+esc(p.link)+'">Listen</a>':"";
 let b="";
 if(view==="mine"){if(p.status==="pending")b='<button type="button" data-do="withdraw">Take back</button>'}
 else if(p.status==="withdrawn")b="";
 else if(!may)h+='<p class="muted">'+(p.memberUid===me.uid?"This is your own song, so someone else must decide.":"The Music Director answers this one.")+"</p>";
 else if(["pending","checked"].includes(p.status)){const n=yes(p);if(!n)h+='<p class="muted">'+(p.checkedBy===me.uid?"You agreed. Another leader gives the last yes.":"The Music Director gives the last yes.")+"</p>";else if(n==="checked"&&lead)h+='<p class="muted">A teacher agrees first. If you agree in that place, another leader gives the last yes.</p>';if(!row)h+='<label for="n-'+esc(p.id)+'">Note to the member</label><input id="n-'+esc(p.id)+'" data-note maxlength="500" autocomplete="off">';b=(n?'<button type="button" class="primary" data-do="'+(n==="checked"?'checked">I agree':'approved">Approve')+"</button>":"")+'<button type="button" data-do="declined">Not this time</button>'}
 else if((p.status==="added"||here)&&!PUT.homeless(p,planned))b=puts()?'<button type="button" data-do="out">Take it out of the service</button>':"";
 else if(p.status==="approved"||p.status==="added")b=(puts()?'<button type="button" class="primary" data-do="add">Put it in a service</button>':"")+(p.status==="approved"&&(!p.dayId||lead)?'<button type="button" data-do="declined">Not this time</button>':"");
 else if(!p.dayId)b='<button type="button" data-do="approved">Approve after all</button>';
 if(boss&&view!=="mine")b+='<button type="button" class="bk-gone" data-do="gone">Delete for ever</button>';
 return h+((row&&view==="mine"?"":link)||b?'<div class="help-row">'+b+(row&&view==="mine"?"":link)+"</div>":"")+(row?"</li>":"</article>")}
/* songs that one person sent for one service stand together, one part on each card */
const heap=(a,view)=>{const G=new Map,out=[];a.forEach(p=>{if(!p.part)return out.push(p);const k=p.memberUid+p.serviceDate;if(!G.has(k)){const g={g:[]};G.set(k,g);out.push(g)}G.get(k).g.push(p)});return out.flatMap(x=>!x.g?[card(x,view)]:x.g.length===1?[card(x.g[0],view)]:[...new Set(x.g.map(p=>p.part))].sort((m,n)=>(ORDER.indexOf(m)+99)%99-(ORDER.indexOf(n)+99)%99).map(t=>{const L=x.g.filter(p=>p.part===t),p=L[0];return'<article class="box song-card sl-group"><h2>'+esc(partName(t))+'</h2><p class="by muted">'+(view==="mine"?"Your songs for ":esc(p.memberName)+", for ")+esc(named(p.serviceDate))+". "+L.length+(L.length===1?" song":" songs")+'</p><ol class="sl-rows'+(view==="mine"?" own":"")+'">'+L.map(q=>card(q,view,true)).join("")+"</ol></article>"}))};
const none=t=>'<p class="box muted">'+esc(t)+"</p>",list=(h,a,view,empty)=>{
 /* keep a half written note when the list refreshes */
 const kept={},on=document.activeElement?.id;h.querySelectorAll("[data-note]").forEach(i=>kept[i.id]=i.value);const opened=[...h.querySelectorAll("details[open]")].map(d=>d.closest("[data-id]").dataset.id);
 h.innerHTML=a.length?heap(a,view).join(""):none(empty);h.querySelectorAll("[data-note]").forEach(i=>{if(kept[i.id])i.value=kept[i.id];if(i.id===on)i.focus()});opened.forEach(i=>h.querySelector('[data-id="'+CSS.escape(i)+'"] details')?.setAttribute("open",""))};
const time=p=>p.createdAt?.toMillis?.()??Date.now();
function paint(){
 list($("listMine"),[...mine].sort((a,b)=>time(b)-time(a)),"mine","You have not sent a song yet.");
 const now=today(),by=(...s)=>all.filter(p=>s.includes(p.status)),sort=(a,b)=>(a.serviceDate||"9").localeCompare(b.serviceDate||"9")||time(a)-time(b),open=by("pending","checked").filter(p=>lead||assigned.teacherUids.includes(me.uid)||two(p)).sort(sort),r=!heard?[]:by("approved","added").filter(p=>PUT.homeless(p,planned)).sort(sort);
 /* one service at a time, with all its songs */
 const D=[...new Set(open.map(p=>p.serviceDate||"any"))];if(rv&&!D.includes(rv))rv="";const w=rv?open.filter(p=>(p.serviceDate||"any")===rv):open,can=w.filter(yes),B=$("reviewBar");B.hidden=!open.length;
 B.innerHTML=(D.length>1?'<div class="rv-days" role="group" aria-label="Services"><button type="button" data-rv="" aria-pressed="'+!rv+'">All <b class="tally">'+open.length+"</b></button>"+D.map(d=>'<button type="button" data-rv="'+d+'" aria-pressed="'+(rv===d)+'">'+esc(d==="any"?named(""):named(d))+' <b class="tally">'+open.filter(p=>(p.serviceDate||"any")===d).length+"</b></button>").join("")+"</div>":'<p>'+esc(D[0]&&D[0]!=="any"?named(D[0]):named(""))+"</p>")+(can.length>1&&(rv||D.length===1)?'<button type="button" class="primary" data-all="yes">Say yes to all '+can.length+"</button>":"");
 list($("listReview"),w,"review","No songs are waiting for you.");
 const fit=r.filter(p=>PUT.daysOf(p,planned).length),A=$("readyBar");A.hidden=!fit.length||!puts();A.innerHTML='<p>'+(fit.length===1?"1 song has its service on the calendar.":fit.length+" songs have their service on the calendar.")+'</p><button type="button" class="primary" data-all="put">'+(fit.length===1?"Put it in":"Put all "+fit.length+" in")+"</button>";
 list($("listReady"),r,"review","No approved song is waiting. They go into their service by themselves.");
 list($("listDone"),by("added","declined","withdrawn","approved").filter(p=>!r.includes(p)).sort((a,b)=>time(b)-time(a)).slice(0,60),"review","Nothing has been decided yet.");
 const n={pending:open.length,approved:r.length,mine:mine.filter(p=>p.status==="pending").length};$$("[data-n]").forEach(b=>b.textContent=n[b.dataset.n]||"")}

/* decisions */
$("app").addEventListener("click",async e=>{const b=e.target.closest("[data-do]");if(!b)return;const c=b.closest("[data-id]"),p=[...all,...mine].find(x=>x.id===c.dataset.id),k=b.dataset.do;if(!p)return;
 if(k==="add"){askService(p);return}
 if(k==="out"){const d=planned.find(x=>PUT.inDay(p,x)&&(!p.serviceDate||x.date===(p.serviceOn||p.serviceDate)))||planned.find(x=>PUT.inDay(p,x));if(!confirm("Take "+p.title+" out of the service? It goes back to the approved songs."))return;b.disabled=true;try{if(d)await PUT.out({from:p.id,title:p.title,songId:p.songId},d,{uid:me.uid,name},p);else await decide(p,{status:"approved",serviceTitle:"",serviceOn:""});say(p.title+" is out. It stands under Ready to add.")}catch(x){b.disabled=false;say(why(x),true)}paint();return}
 if(k==="withdraw"){if(!confirm("Take "+p.title+" back? It stays in the record."))return;try{await updateDoc(doc(db,"songProposals",p.id),{status:"withdrawn",withdrawnAt:serverTimestamp()});say(p.title+" was taken back.")}catch(x){say(why(x),true)}return}
 if(k==="gone"){if(!boss||!confirm("Delete "+p.title+" for ever? This cannot be undone."))return;try{await deleteDoc(doc(db,"songProposals",p.id));say(p.title+" was deleted.")}catch(x){say(why(x),true)}return}
 if(k==="approved"&&p.serviceDate&&p.status!=="added"){const c0=R.check(p.title,p.serviceDate,true);if(R.stops(c0)){say(R.words(c0),true);return}}
 b.disabled=true;const note=c.querySelector("[data-note]");
 try{await decide(p,{status:k,...(note?{reviewNote:note.value.trim()}:{}),...(p.status==="added"?{serviceTitle:"",serviceOn:""}:{})});
  if(k==="checked")return say("You agreed. Now "+(lead?"another leader":"the Music Director")+" gives the last yes.");if(k!=="approved")return say(p.title+" was marked not this time.");const t=await home([p]);say(p.title+" is approved"+(t.in.length?" and stands in "+t.where+".":". "+(t.why||"It stands under Ready to add.")),!t.in.length)}
 catch(x){b.disabled=false;say(why(x),true)}});
/* hymns that were proposed earlier are recorded too, under Nyimbo za vitabuni */
const books=P=>import("./jwt-book-songs.js").then(b=>b.record(me,P)).catch(()=>{});
const decide=async(p,v)=>{const b=writeBatch(db),who={uid:me.uid,name},d=v.status==="approved"&&p.dayId&&p.status==="checked"?planned.find(x=>x.id===p.dayId):null;b.update(doc(db,"songProposals",p.id),{...v,reviewedBy:me.uid,reviewedByName:name,reviewedAt:serverTimestamp(),...(v.status==="checked"?{checkedBy:me.uid,checkedByName:name}:{})});
 if(d)PUT.into(b,p,d,who,library);
 else if(p.status==="added"&&p.serviceOn)R.mark(b,p.title,p.serviceOn,who,true);else if(v.status==="approved"&&p.serviceDate)R.place(b,p.title,p.serviceDate,who);else if(v.status==="declined"&&p.status==="approved"&&p.serviceDate)R.free(b,p.title,p.serviceDate,who);
 await save(b.commit());p.status=v.status;
 /* the next person hears it: the leaders after a teacher agreed, and the one who brought the song after a no */
 if(v.status==="declined")tell(p,["Not this time",p.title+" was not chosen now."],v.reviewNote);
 if(v.status==="checked"&&!lead)leads().then(L=>L.forEach(u=>note(u,{kind:"song",title:"A song waits for you: "+p.title,text:p.memberName+", "+named(p.serviceDate)+". "+name+" agreed.",href:"song-proposals.html#review"})))};
const note=(u,o)=>u&&u!==me.uid?write(db,u,{uid:me.uid},o).catch(()=>{}):0,tell=(p,T,more)=>note(p.memberUid,{kind:"song",title:T[0].slice(0,80),text:T[1]+(more?"\n"+more:""),href:"song-proposals.html#mine"});
const leads=()=>getDoc(doc(db,"settings","team")).then(s=>s.data()?.leads||[],()=>[]);
/* approved songs go into their service on the calendar. Gives what went in, where, and why something did not */
async function home(L,quiet){const who={uid:me.uid,name},res={in:[],where:"",why:"",stay:[]},pick={};
 for(const p of L){let D=PUT.daysOf(p,planned);if(p.dayId&&D[0]&&PUT.inDay(p,D[0])){res.in.push(p);res.where=named(p.serviceDate);tell(p,["Your song was approved",p.title+" is in "+named(p.serviceDate)+"."]);continue}
  if(!puts()){res.stay.push(p);res.why="The Music Director puts it in the service.";tell(p,["Your song was approved",p.title+" waits for its service."]);continue}
  if(!D.length){res.stay.push(p);res.why=p.serviceDate?"There is no service on the calendar on "+day(p.serviceDate)+". Press Put it in a service, and JWT makes the day.":"It was brought for any service. Press Put it in a service and choose the day.";tell(p,["Your song was approved",p.title+" waits for its service."]);continue}
  const d=p.serviceDate in pick?pick[p.serviceDate]:pick[p.serviceDate]=await PUT.which(D);if(!d){res.stay.push(p);res.why="Choose the service under Ready to add.";continue}
  const r=await PUT.put(p,planned.find(x=>x.id===d.id)||d,who,library);if(r.stopped){res.stay.push(p);res.why=r.stopped;continue}p.status="added";p.serviceOn=d.date;p.serviceTitle=dayTitle(d);res.in.push(p);res.where=dayTitle(d)+", "+day(d.date);tell(p,["Your song is in a service",p.title+" is in "+res.where+"."])}
 paint();return res}
/* many songs with one press */
$("app").addEventListener("click",async e=>{const t=e.target.closest("[data-rv]");if(t){rv=t.dataset.rv;paint();return}const b=e.target.closest("[data-all]");if(!b||b.disabled)return;b.disabled=true;const L=b.dataset.all==="put"?all.filter(p=>PUT.homeless(p,planned)&&PUT.daysOf(p,planned).length):all.filter(p=>["pending","checked"].includes(p.status)&&(!rv||(p.serviceDate||"any")===rv)&&yes(p)),done=[],half=[],no=[],at=p=>(ORDER.indexOf(p.part)+99)%99;L.sort((a,b)=>at(a)-at(b)||time(a)-time(b));let fail="";
 try{if(b.dataset.all==="yes")for(const p of L){const k=yes(p),c=p.serviceDate?R.check(p.title,p.serviceDate,true):null;b.textContent="Song "+(done.length+half.length+no.length+1)+" of "+L.length;if(c&&R.stops(c)){no.push(p.title);continue}await decide(p,{status:k,reviewNote:""});(k==="checked"?half:done).push(p)}else done.push(...L)}catch(x){fail=why(x)}
 const h=done.length?await home(done):{in:[],stay:[]};say([h.in.length?h.in.length+(h.in.length===1?" song stands in ":" songs stand in ")+h.where+".":"",half.length?half.length+(half.length===1?" song waits":" songs wait")+" for one more yes.":"",h.stay.length?h.stay.map(p=>p.title).join(", ")+": "+h.why:"",no.length?"Still resting: "+no.join(", ")+".":"",fail].filter(Boolean).join(" "),!!(h.stay.length||no.length||fail));paint()});

/* a song without a day: choose a service of the calendar, or make a new one */
const read=k=>{try{const v=JSON.parse(localStorage.getItem(k)||"[]");return Array.isArray(v)?v:[]}catch{return[]}};
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
function nextSunday(){const d=new Date();d.setDate(d.getDate()+((7-d.getDay())%7||7));return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)}
function askService(p){adding=p;$("addWhat").textContent=p.title;$("letBox").hidden=true;$("letWhy").value="";$("addNote").textContent="";const S=$("service");
 S.innerHTML=planned.map(x=>'<option value="'+esc(x.id)+'">'+esc(day(x.date)+", "+dayTitle(x))+"</option>").join("")+(p.dayId?"":'<option value="">A new service on the calendar</option>');
 const fit=PUT.daysOf(p,planned)[0];S.value=fit?fit.id:p.serviceDate?"":planned[0]?.id??"";$("sDate").value=p.serviceDate||nextSunday();$("sDate").min=today();$("sKind").innerHTML=Object.entries(KINDS).map(([k,t])=>'<option value="'+k+'">'+esc(t)+"</option>").join("");$("sTitle").value="";pickService();$("adder").showModal()}
function pickService(){$("newService").hidden=!!$("service").value;$("ownName").hidden=$("sKind").value!=="other"}
$("service").onchange=$("sKind").onchange=pickService;$("addNo").onclick=()=>$("adder").close();
$("addForm").onsubmit=async e=>{e.preventDefault();const p=adding,btn=$("addGo"),who={uid:me.uid,name};if(!p||btn.disabled)return;btn.disabled=true;
 try{let d=planned.find(x=>x.id===$("service").value);const on=d?d.date:$("sDate").value,c1=on?R.check(p.title,on,true):null;if(!on){$("addNote").textContent="Choose the date.";return}
  if($("sKind").value==="other"&&!d&&!$("sTitle").value.trim()){$("addNote").textContent="Write the name of the service.";return}
  if(R.stops(c1)){const w=$("letWhy").value.trim();$("letBox").hidden=!lead;if(!lead||w.length<5){$("addNote").textContent=R.words(c1)+(lead?" You may let it in: write why.":" Only the Music Director or the Super Admin can let it in.");return}const b=writeBatch(db);R.letIn(b,p.title,on,w,who);await b.commit();R.teachers(who,p.title,on,w);await new Promise(f=>setTimeout(f,300))}
  if(!d){d=await PUT.newDay({date:on,kind:$("sKind").value,name:$("sTitle").value.trim().slice(0,80)},who);if(!planned.some(x=>x.id===d.id))planned.push(d)}
  const r=await PUT.put(p,d,who,library);if(r.stopped){$("addNote").textContent=r.stopped;return}
  $("adder").close();tell(p,["Your song is in a service",p.title+" is in "+dayTitle(d)+", "+day(d.date)+"."]);say(p.title+" stands in "+dayTitle(d)+", "+day(d.date)+". Prepare it in the Session.");paint()
 }catch(x){$("addNote").textContent=why(x)}finally{btn.disabled=false}};

R.watch(()=>{if(!me)return;paint();if(lead)R.catchUp({uid:me.uid,name},[...read("jwt02_programmes").filter(g=>g.status==="approved"&&g.date).map(g=>({date:g.date,titles:(g.songIds||[]).map(i=>read("jwt02_songs").find(x=>String(x.id)===String(i))?.title).filter(Boolean)})),...all.filter(p=>p.status==="added"&&p.serviceOn).map(p=>({date:p.serviceOn,titles:[p.title]}))])});
/* songs that the app stopped */
function paintAlerts(){const h=$("alerts");if(!h)return;const L=[...alerts].sort((a,b)=>(a.status==="blocked"?0:1)-(b.status==="blocked"?0:1)||(b.at?.toMillis?.()||9e15)-(a.at?.toMillis?.()||9e15)).slice(0,20),n=alerts.filter(a=>a.status==="blocked").length;$$('[data-n="stopped"]').forEach(b=>b.textContent=n||"");
 h.innerHTML=L.map(a=>'<article class="box song-card" data-alert="'+esc(a.id)+'"><h2>'+esc(a.title)+'</h2><p class="by muted">'+esc(a.memberName)+" wanted it for "+esc(day(a.date))+(a.lastOn?". It was used on "+esc(day(a.lastOn)):"")+'</p><p class="sr-hint '+(a.status==="allowed"?"good":a.status==="blocked"?"stop":"note")+'">'+(a.status==="allowed"?"Let in by "+esc(a.answeredByName)+": "+esc(a.answer):a.status==="refused"?"It rests. "+esc(a.answeredByName)+(a.answer?": "+esc(a.answer):""):a.kind==="place"?"Stopped: that service already has a repeated song.":"Stopped: the song has not rested long enough.")+"</p>"+(a.reason?'<p class="why">'+esc(a.reason)+"</p>":"")+(a.status==="blocked"?lead?'<label for="w-'+esc(a.id)+'">Why do you let it in?</label><input id="w-'+esc(a.id)+'" data-w maxlength="300" autocomplete="off" placeholder="For example: it is Easter"><div class="help-row"><button type="button" class="primary" data-let="1">Let it in once</button><button type="button" data-let="0">Let it rest</button></div>':'<p class="muted">Only the Music Director or the Super Admin can let it in.</p>':"")+"</article>").join("")||none("No song was stopped.")}
$("alerts").onclick=async e=>{const b=e.target.closest("[data-let]"),c=b?.closest("[data-alert]"),a=c&&alerts.find(x=>x.id===c.dataset.alert);if(!a)return;const w=c.querySelector("[data-w]").value.trim(),yes=b.dataset.let==="1";if(yes&&w.length<5){say("Write why you let this song in. The teachers see it.",true);c.querySelector("[data-w]").focus();return}b.disabled=true;try{await R.answer(a,yes,w,{uid:me.uid,name});say(yes?a.title+" may come in on "+day(a.date)+". "+a.memberName+" and the teachers are told.":a.memberName+" is told to choose another song.")}catch(x){b.disabled=false;say(why(x),true)}};

/* the Music Director chooses the teachers who may approve */
async function people(){const h=$("people");h.innerHTML='<p class="muted">Loading members…</p>';
 try{const q=await getDocs(query(collection(db,"users"),where("status","==","active"))),T=u=>Array.isArray(u.memberTypes)&&u.memberTypes.includes("teacher");
  const L=q.docs.map(d=>({id:d.id,...d.data()})).filter(u=>u.id!==me.uid&&u.role==="member"&&u.deviceType!=="projector").sort((a,b)=>T(b)-T(a)||String(a.displayName||"").localeCompare(String(b.displayName||"")));
  h.innerHTML=L.length?L.map(u=>'<label><input type="checkbox" value="'+esc(u.id)+'" data-name="'+esc(u.displayName||u.email||"JWT member")+'"'+(assigned.teacherUids.includes(u.id)?" checked":"")+"><span>"+esc(u.displayName||u.email||"JWT member")+"</span>"+(T(u)?"<small>Music teacher</small>":"")+"</label>").join(""):'<p class="muted">There are no active members to choose yet.</p>'}
 catch(x){h.innerHTML=none(why(x))}}
$("whoForm").onsubmit=async e=>{e.preventDefault();const c=$$("#people input:checked");if(c.length>20){say("Choose 20 people or fewer.",true);return}if(!$("people").querySelector("input"))return;
 try{await setDoc(doc(db,"settings","songProposals"),{teacherUids:c.map(i=>i.value),teacherNames:c.map(i=>i.dataset.name.slice(0,80)),updatedAt:serverTimestamp(),updatedBy:me.uid});say(c.length?"Saved. "+c.map(i=>i.dataset.name).join(", ")+" may now approve songs.":"Saved. Only the Music Director may approve songs.")}catch(x){say(why(x),true)}};

function access(){
 const was=reviewer;reviewer=lead||teacher||assigned.teacherUids.includes(me.uid);
 ["review","ready","done","stopped"].forEach(t=>document.querySelector('[data-tab="'+t+'"]').hidden=!reviewer);document.querySelector('[data-tab="who"]').hidden=!lead;$("toSession").hidden=!(lead||teacher);
 $("lead").textContent=reviewer?"Answer the songs of the team. An approved song goes into its service by itself.":"Bring one song or many for a service. Up to 4 in each part, and you send them together.";
 if(reviewer&&!stopAll)stopAll=onSnapshot(query(collection(db,"songProposals"),orderBy("createdAt","desc"),limit(300)),s=>{all=s.docs.map(d=>({id:d.id,...d.data()}));paint();books(all)},x=>{stopAll=null;say(why(x),true)});
 if(reviewer&&!access.a){access.a=1;onSnapshot(query(collection(db,"repeatAlerts"),orderBy("at","desc"),limit(60)),s=>{alerts=s.docs.map(d=>({id:d.id,...d.data()}));paintAlerts()},()=>{access.a=0})}
 if(!reviewer&&stopAll){stopAll();stopAll=null;all=[]}
 if(!tab||(was!==reviewer&&["review","ready","done","stopped"].includes(tab)&&!reviewer))open(location.hash==="#mine"?"mine":reviewer&&!["#service","#propose"].includes(location.hash)?["ready","done","stopped"].find(t=>location.hash==="#"+t)||"review":"service");
 if(!was&&reviewer&&tab==="service"&&location.hash==="#review")open("review");
 paint()}

onMember((user,s,bad)=>{if(!user){location.replace("login.html");return}
 try{if(bad)throw bad;if(!s.exists()||s.data().status!=="active")throw Error("Your JWT membership is not active.");
  me=user;const p=s.data();name=String(p.displayName||user.displayName||user.email||"JWT member").slice(0,80);boss=p.role==="super_admin";lead=["music_director","admin","super_admin"].includes(String(p.role||"").toLowerCase());$("who").textContent=name;
  /* what this device remembers shows at once: the songs, the planned services and who may approve. The newest follows */
  const box=k=>{try{return JSON.parse(localStorage.getItem(k)||"{}")||{}}catch{return{}}},r=box("jwt_reviewers");if(Array.isArray(r.teacherUids))assigned=r;if(!library.length)library=box("jwt_home").songs||[];planned=box("jwt_sun").days||[];
  rv=new URLSearchParams(location.search).get("for")||"";listen(db,today(),L=>{planned=L.map(d=>({leaderUids:[],songs:[],...d}));heard=true;paint()});try{teacher=!lead&&!!JSON.parse(localStorage.getItem("jwt_home")||"{}").teacher}catch{}access();if(!lead)getDoc(doc(db,"jwtTeachers",me.uid)).then(s=>{const t=s.data()?.status==="active";if(t!==teacher){teacher=t;access()}},()=>{});$("app").hidden=false;document.body.classList.remove("jwt-auth-pending");
  onSnapshot(doc(db,"settings","songProposals"),d=>{if(!d.exists())return;const v=d.data();assigned={teacherUids:v.teacherUids||[],teacherNames:v.teacherNames||[]};try{localStorage.setItem("jwt_reviewers",JSON.stringify(assigned))}catch{}access()},()=>{});
  onSnapshot(query(collection(db,"songProposals"),where("memberUid","==",user.uid)),{includeMetadataChanges:true},q=>{mine=q.docs.map(d=>({id:d.id,waits:d.metadata.hasPendingWrites,...d.data()}));paint();books(mine)},x=>say(why(x),true));
  onSnapshot(query(collection(db,"songs"),where("status","==","approved")),q=>{library=q.docs.map(d=>({id:d.id,...d.data()})).sort((x,y)=>String(x.title||"").localeCompare(String(y.title||"")));paint();service?.team()},()=>{});
 }catch(x){$("who").textContent="Could not open this page: "+x.message;document.body.classList.remove("jwt-auth-pending")}});
