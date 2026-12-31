/* Search JWT: one button on every page that goes straight to any page, tool, guide, lesson or song. Works without internet. Ctrl and K opens it too */
(()=>{
const base=new URL("../../",document.currentScript.src).href,here=location.href.split(/[?#]/)[0].slice(base.length)||"index.html";
if(["login.html","register.html","app-signin.html","projector-login.html"].includes(here)||document.documentElement.classList.contains("screen-mode")||/[?&](screen|stage)=1/.test(location.search)||window.opener||window.JWTFind)return;
const read=(k,d,s=localStorage)=>{try{return JSON.parse(s.getItem(k))??d}catch{return d}},keep=(k,v,s=localStorage)=>{try{s.setItem(k,JSON.stringify(v))}catch{}};
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])),ico=n=>'<svg class="ico" aria-hidden="true"><use href="'+base+"assets/icons/jwt-icons.svg#"+n+'"/></svg>',flat=t=>String(t||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
const who=()=>{const m=read("jwt_me",{})||{},lead=["admin","music_director","super_admin"].includes(m.key),teams=(m.teams||[]).map(t=>flat(t).replace(/ /g,"_"));return{lead,away:lead||m.key==="team_admin"||!!localStorage.jwt_away_open,sound:["music_director","super_admin"].includes(m.key)||teams.includes("sound_engineer"),boss:m.key==="super_admin",proj:lead||teams.some(t=>/projector|media/.test(t)),office:m.key==="super_admin"||!!localStorage.jwt_office,media:lead||!!localStorage.jwt_media,room:lead||!!localStorage.jwt_room||!!localStorage.jwt_overseer,teach:lead||m.teacher||teams.some(t=>/teacher/.test(t)),name:m.name}};
const MD="music-director/",S=MD+"studio.html",M=MD+"music-studio.html",P=MD+"projector.html",I="index.html";
/* title, extra words, picture, page, for whom, what to press there */
const sec=n=>({press:'[data-section="'+n+'"]'}),pg=n=>({press:'[data-page="'+n+'"]'}),tb=n=>({press:'[data-tab="'+n+'"]'});
const PLACES=[
["Home","nyumbani start mwanzo",'home',"@home","all"],
["My dashboard","my roles profile name jina wasifu my part",'mypage',"member-dashboard.html#mine","lead"],
["Notifications","bell news habari taarifa changes",'bell',"index.html","lead",{press:"#jwtBell"}],
["News for me","notifications bell habari taarifa",'bell',"messages.html","member"],
["Settings","mipangilio options preferences","settings","settings.html","all"],
["Theme and colours","rangi mandhari dark light live background look appearance",'palette',"settings.html#look","all"],
["Sound, tone and ringing","mlio sauti kengele bell notification permission ruhusa arifa ring","volume","settings.html#ring","all"],
["My name and sign out","jina account akaunti logout toka profile","mypage","settings.html#me","all"],
["Check for updates","sasisha toleo version new","download","settings.html#app","all"],
["Language: Kiswahili or English","lugha kiswahili english badili swahili",'translate',"settings.html#lang","all"],
["Full screen","skrini nzima",'full',"","all",{press:".jn-full",now:1}],
["The Workshop, training","mafunzo lessons somo learn jifunze course videos films karakana",'train',"training.html","all"],
["User guide","help msaada how to mwongozo maelekezo",'notes',"guide.html","all"],
["Rehearsal: I am coming, late, or I cannot","come late way absent answer teacher mazoezi nakuja nachelewa sitaweza kuja niko njiani","rehearse","messages.html#t=reh","all"],
["Presentation of the workflow","powerpoint ppt slides present team members wasilisho hatua za kazi","notes","guide.html#show","all"],
["JWT assistant","ask question uliza swali chat msaidizi",'alert',"assistant.html","all"],
["Install JWT on this computer","install computer desktop program windows mac setup sakinisha kompyuta icon","screen","settings.html#app","all"],
["What is saved on this device","offline download use without internet bila mtandao device ready",'download',"settings.html#net","all"],
["Service Day","live service today sunday words key next song ibada leo siku ya ibada jumapili maneno","live","service-day.html","all"],
["Programme book","run sheet times order service songs chords cues print format frame chord sheet two columns muundo fremu kodi ratiba kitabu cha ibada muda","print","service-book.html","all"], ["Paste a whole programme","paste run sheet message whatsapp arrange programme bandika ratiba panga","queue","session.html#paste","lead"], ["Session for the service","arrangement voices order prepare md project programme ratiba mpangilio andaa ibada","queue","session.html","lead"],
["Song Book","hymns tenzi nyimbo kitabu cha nyimbo worship praise lyrics maneno words add import upload zip pdf word file ongeza faili",'music',"song-book.html","all"],
["My sent songs","proposals sent waiting answer mapendekezo yangu",'queue',"song-proposals.html#mine","all"],
["Service Songs to approve","review waiting approve idhinisha",'queue',"song-proposals.html","teach",tb("review")],
["Music Studio","listen key chords upload recording sikiliza",'wave',M,"all"],
["Practice room","zoezi metronome warm up scales practise mazoezi",'rehearse',M+"#practice","all"],
["Metronome","tempo bpm click beat kipimo mapigo",'metronome',M+"#practice","all"],
["Personal rehearsal","practise my part mazoezi binafsi timer",'rehearse',"personal-rehearsal.html","all"],
["My recordings","record voice sauti yangu rekodi hear myself",'voice',"training.html#room-voice/rec","all"],
["Ear training","listen intervals chords sikio masikio higher lower",'ear',"training.html#room-all/ear","all"],
["Tuner","tune guitar bass strings tuni pitch note",'pitch',"tuner.html#tune","all"],
["My range","lowest highest note voice sauti part",'voice',"tuner.html#range","all"],
["Invite people to JWT Hub","share link qr poster join register alika shiriki whatsapp",'members',"join.html","all"],
["Messages","sms news notices notification team new song habari ujumbe taarifa arifa sound","bell","messages.html","all"],
["About JWT Hub, rules and privacy","what is hub rules privacy data terms sheria kanuni faragha kuhusu","shield","about.html","all"],
["Who has not updated","version update reminder old app toleo sasisha","download","super-admin.html#versions","boss"],
["Contact Super Admin","help support chat question problem ask screen share msaada wasiliana tatizo swali uliza","chat","support.html","all"],
["Bible library","biblia scripture verse andiko neno",'bible',"bible-library.html","all"],
["Song library","songs nyimbo words lyrics maneno",'music',I+"#songs","lead",pg("songs")],
["Song library","songs nyimbo words lyrics maneno read",'music',MD+"song-library.html","member"],
["Old service planner, on this device only","planner programme playlist old",'plan',I+"#planner","lead",pg("planner")],["Plan a service, the calendar","planner programme order ibada ratiba leader day","plan","teacher-workspace.html#days","teach"],["Workflows: who does what, step by step","workflow steps guide hatua kazi team md","notes","guide.html","all"],
["Transfer songs","backup export import usb bluetooth hamisha move",'transfer',I+"#backup","lead",pg("backup")],
["Official Song Library","add edit approve new song lock ongeza wimbo",'music',MD+"song-library.html","lead"],
["Musician's Studio","tools zana",'studio',S,"lead"],
["Song Room","arrange arrangement write song words chords key transpose band parts mpangilio andika wimbo",'arrange',MD+"song-room.html","lead"],
["Arrangement desks","drums bass guitar piano keyboard score",'arrange',MD+"arrangement-desks.html","lead"],
["Lead a rehearsal","live cues follow ongoza mazoezi",'live',MD+"arrangement-desks.html#lead","lead"],
["Rehearsal notes","capture notes record andika",'notes',S,"lead",sec("rehearsal")],
["Music tools","transpose chord finder scale zana",'tools',S,"lead",sec("tools")],
["Key of a singer","find key ufunguo detector",'key',"tuner.html#key","all"],
["Members and roles","people accept approve remove watu wanachama majukumu team",'members',MD+"members.html","lead"],
["Activity record","audit who changed history kumbukumbu",'audit',MD+"audit.html","lead"],
["Requests to answer","permission approve ruhusa maombi",'shield',"super-admin.html#requests","boss"],
["Give roles to people","super admin platform console assign several majukumu",'members',"super-admin.html","boss"],
["Teachers","mwalimu teacher today students class steps",'teacher',"teacher-workspace.html","teach"],
["Plan worship leaders","calendar timetable roster ratiba kiongozi wa ibada sifa kuabudu leader day",'plan',"teacher-workspace.html#days","teach"],
["Songs from worship leaders","approve agree nyimbo",'music',"song-proposals.html#review","teach"],
["Attendance","mahudhurio present absent late register",'members',"teacher-workspace.html#team","teach"],
["Students, groups and lessons","wanafunzi darasa kundi steps rank level",'score',"teacher-workspace.html#students","teach"],
["My service","calendar worship leader my day ratiba siku yangu kuongoza","plan","my-service.html","all"],
["My steps for the service","my role worship leader bring songs answer kiongozi nafasi yangu hatua","mypage","my-service.html#mine","all"],
["Leaders","chairperson cp secretary treasurer mwenyekiti katibu mhazini viongozi","leader","leaders.html","office"],
["Meetings and minutes","kikao mkutano agenda tasks","notes","leaders.html#meet","office"],
["Team Fund","money report revenue fund mfuko wa timu totals taarifa ya fedha hazina mapato matumizi","purse","treasury.html#report","all"],
["Treasurer's book","money contribution michango hazina fedha mhazini treasurer expense offering sadaka fine faini event tukio report","purse","treasury.html","office"],
["Read songs from a picture","photo handwritten screenshot paper list picha karatasi mkono orodha nyimbo",'image',"song-proposals.html#service","all",{press:"#slPhoto"}],
["Service Songs","propose suggest pendekeza wimbo song proposals batch list whole service opening praise special hymns closing orodha nyimbo ibada tenzi sifa","plan","song-proposals.html#service","all"],
["My alarms and reminders","alarm reminder remind clock wake notification practise rehearsal service time kengele kikumbusho kumbusha saa ukumbusho","clock","alarms.html","all"],
["What we wear","sare uniform clothes costume mavazi nguo colour rangi dress suit kitenge","wear","outfits.html","all"],
["Levels","assign appoint choose teacher secretary treasurer assistant admin chairperson media ngazi teua chagua mwalimu","leader","leaders.html#offices","levels"],
["Media","projector sound camera live stream pictures duty","project","media.html","media"],
["Days I am away","travel holiday leave absent not available safari likizo sipo sitakuwepo siku kalenda","hide","away.html","away"],
["Who is away","absent team travel nani hayupo safari timu","hide","away.html#who","teach"],
["New songs of the singers","new release worship praise latest youtube paul clement zoravo rehema simfukwe nyimbo mpya waimbaji sifa kuabudu","play","new-songs.html","all"],
["Our church on YouTube","jerusalem revival center jrc kinyerezi video ibada kanisa letu mahubiri youtube","play","new-songs.html#church","all"],
["Ideas from films","film movie cinema cartoon soundtrack playback filamu sinema katuni wazo mawazo nyimbo za filamu shazam","screen","film-ideas.html","lead"],
["Check a recording","recording too loud clip break up level mixer rekodi inakwaruza kubwa mno lufs decibel","volume","sound-review.html#recording","sound"],
["Live sound: whistle, hum, the whole church","live feedback whistle spectrum equalizer hum noise level db speakers pink noise tone filimbi mvumo kelele spika sauti fundi","wave","sound-review.html#live","sound"],
["Mixer settings","gain fader eq low cut compressor channel keep save knobs mixer mipangilio chaneli allen heath zed qu sq cq usb aux","settings","sound-review.html#mixer","sound"],
["Help for the sound desk","muddy whistle feedback echo eq gain compressor mixer sound check filimbi mwangwi sauti fundi","volume","sound-review.html#help","sound"],
["Review after the service","evaluation report corrections what went well faults improve tathmini ripoti baada ya ibada makosa kuboresha","ear","sound-review.html#review","review"],
["Maracas and tambourine","shaker percussion kayamba manyanga tari many people groups mdundo","drum","training.html#room-shake","all"],
["Announcements for the screen","tangazo announcement","image","media.html#words","media"],
["Overseers","pastor elder mchungaji mzee wa kanisa room report prayer","shield","overseers.html","room"],
["Ask for prayer","prayer request maombi niombee","heart","my-service.html#team","all"],
["Our leaders and my contributions","chairperson secretary treasurer michango viongozi task","leader","my-service.html#team","all"],
["My class","lessons steps card teacher darasa somo","score","my-service.html#class","all"],
["Team leader workspace","kiongozi timu",'leader',"ministry-leader.html","lead"],
["Projector desk","screen slides present skrini maneno easyworship propresenter",'project',P,"proj"],
["Urgent notice, moving words on the screen","ticker scrolling news car child tangazo la haraka maneno yanayopita",'alert',P,"proj",{press:'[data-w="urgent"]'}],
["Message wall, colours of the chat","wallpaper background bubbles theme textra mood messenger emoji ukuta wa ujumbe rangi picha",'palette',"messages.html","all",{press:"#toWall"}],
["Verse detector, listen to the preacher","offline bila mtandao voice microphone automatic bible popup kitambua mistari sikiliza mhubiri sauti andiko",'ear',P,"proj",{press:"#earPill button"}],
["Bible school, lesson with notes","teacher notes presenter timer sermon somo shule ya biblia mwalimu maelezo",'teacher',P,"proj",{press:'[data-w="teach"]'}],
["Phone control","remote simu rimoti kuongoza clicker move slides phone projector",'remote',MD+"remote-control.html","proj"],
["Connect a TV without a cable","wireless tv wifi bluetooth cast chromecast google home mirror runinga bila waya",'screen',"guide.html#connecttv","proj"],
["Connect the projector","hdmi extend second screen tv cable unganisha",'screen',P,"proj",{press:"#connect"}],
["Write a song for the screen","lyrics slides andika",'edit',P,"proj",{press:"#writeSong"}],
["Bible verses on the screen","scripture biblia andiko slides",'bible',P,"proj",tb("bible")],
["Pictures behind the words","background video picha",'image',P,"proj",tb("media")],
["Hymns and Bibles to download","tenzi nyimbo hymnal package kitabu",'download',P,"proj",tb("packs")],
["Announcement or countdown","message tangazo timer minutes",'clock',P,"proj",{...tb("text"),more:1}],
["Open PowerPoint, PDF or Word","ppt pptx pdf docx word document bible study presentation bluetooth phone convert somo mafundisho hati wasilisho","notes",P,"proj",tb("docs")],
["Fonts and size of the words","font letters colour bigger size look herufi kubwa maandishi",'type',P,"proj",tb("look")]
].map(([t,w,i,h,f,d])=>({t,w,i,h,f,d,k:"Go to"}));
/* ---- what was asked for on the last page is pressed when this page is ready ---- */
function press(d){const end=Date.now()+12000;let more=false;(function go(){if(document.body.classList.contains("jwt-auth-pending")){if(Date.now()<end)setTimeout(go,200);return}
 if(d.guide){if(window.JWTDeskGuide)return window.JWTDeskGuide(d.guide)}
 else if(d.lesson){const e=document.querySelector('[data-id="'+d.lesson+'"]');if(e){e.open=true;return e.scrollIntoView({block:"center"})}}
 else if(!d.press){const f=document.querySelector(d.box);if(f?.offsetParent){f.value=d.fill;f.dispatchEvent(new Event("input",{bubbles:true}));return}}
 else{if(d.more&&!more&&document.querySelector("#console.simple #moreTools")){more=true;document.querySelector("#moreTools").click()}
  const e=[...document.querySelectorAll(d.press)],b=e.find(x=>x.offsetParent)||e[0];if(b&&!b.disabled&&(b.offsetParent||!d.now)){b.click();if(d.fill!=null)setTimeout(()=>{const f=document.querySelector(d.box);if(f){f.value=d.fill;f.dispatchEvent(new Event("input",{bubbles:true}))}},150);return}}
 if(Date.now()<end)setTimeout(go,200)})()}
{const w=read("jwt_find_go",null,sessionStorage);if(w){try{sessionStorage.removeItem("jwt_find_go")}catch{}if(w.page===here&&Date.now()-w.at<30000){const f=()=>setTimeout(()=>press(w.d),350);document.readyState==="complete"?f():addEventListener("load",f)}}}
/* ---- everything that can be found ---- */
let all=null,box=null,rows=[],at=0;
const script=(n,g)=>window[g]?Promise.resolve():new Promise(r=>{const s=document.createElement("script");s.src=base+"assets/js/"+n;s.onload=s.onerror=r;document.head.append(s)});
async function gather(){const w=who(),ok=f=>f==="all"||f==="member"&&!w.lead||f==="lead"&&w.lead||f==="boss"&&w.boss||f==="proj"&&w.proj||f==="teach"&&w.teach||f==="office"&&w.office||f==="levels"&&(w.lead||w.office)||f==="media"&&w.media||f==="sound"&&w.sound||f==="review"&&w.sound||f==="room"&&w.room||f==="away"&&w.away;
 let L=PLACES.filter(x=>ok(x.f)).map(x=>x.h==="@home"?{...x,h:w.lead?"index.html":"member-dashboard.html"}:x);if(!w.lead)L=L.map(x=>x.t==="My dashboard"?null:x).filter(Boolean);
 all=L;await Promise.all([script("jwt-guide-data.js","JWTGuide").then(()=>script("jwt-flows.js","JWTFlows")),script("jwt-training-data.js","JWTTraining"),script("jwt-workshop-data.js","JWTWorkshop")]);
 const may={away:w.away,all:1,member:1,md:w.lead,leader:w.lead,teacher:w.teach,projector:w.proj,sound:w.sound,review:w.sound&&w.lead};
 all=L.concat((window.JWTGuide||[]).filter(t=>may[t.who]!==undefined?may[t.who]:true).map(t=>({t:t.title,w:(t.words||"")+" "+t.group,i:t.icon,h:"guide.html#"+t.id,k:"How to"})),
  w.proj?[["start","from cable to screen first time"],["bible","bible verses"],["songs","find a song"],["writer","write a song"],["schedule","service order"],["media","pictures"],["packs","hymn books"]].map(([g,n])=>({t:"Show me on the projector desk: "+n,w:"guide step help how projector",i:"project",h:P,k:"How to",d:{guide:g}})):[],
  (window.JWTTraining?.lessons||[]).filter(l=>w.proj||l.role!=="projector_operator").map(l=>({t:l.title,w:l.goal+" "+l.role.replace(/_/g," ")+" lesson somo",i:"train",h:"training.html#"+l.id,k:"Lessons",d:{lesson:l.id}})),
  (window.JWTWorkshop?.ROOMS||[]).flatMap(r=>[{t:r.name+" room in the Workshop",w:"training practise play "+r.roles.join(" ").replace(/_/g," "),i:"train",h:"training.html#room-"+r.id,k:"Go to"},...(JWTWorkshop.D[r.id]||[]).map(d=>({t:d.name,w:d.goal+" practise drill zoezi "+r.name,i:"rehearse",h:"training.html#room-"+r.id,k:"Lessons",s:r.name})),...r.teach.flatMap(t=>(JWTWorkshop.FILMS[r.id]?.[t]||[]).map(f=>({t:f[2],w:f[3]+" video film youtube "+JWTWorkshop.T[t][0]+" "+r.name,i:"play",h:"training.html#film-"+f[0],k:"Films",s:JWTWorkshop.T[t][0]})))]),
  [...(w.lead?read("jwt02_songs",[]):[]),...read("jwt_songs_v1",[]),...(read("jwt_home",{})?.songs||[])].filter((s,i,a)=>s?.title&&a.findIndex(x=>x?.title===s.title)===i).map(s=>({t:s.title,w:[s.artist,String(s.lyrics||"").slice(0,1500)].join(" "),i:"music",k:"Songs",s:s.artist||"",...(w.lead?{h:"index.html#songs",d:{press:'[data-page="songs"]',box:"#search",fill:s.title}}:{h:MD+"song-library.html",d:{box:"#search",fill:s.title}})})));
 all.forEach(x=>{x.a=flat(x.t);x.b=flat(x.w)})}
const rank=(x,q,T)=>{if(x.a===q)return 0;if(x.a.startsWith(q))return 1;if((" "+x.a).includes(" "+q))return 2;const A=" "+x.a+" "+x.b;if(!T.every(t=>A.includes(" "+t)||t.length>3&&A.includes(t)))return 99;return T.every(t=>(" "+x.a).includes(" "+t))?3:x.k==="Go to"?4:x.b.includes(q)?5:6};
function draw(){const q=flat(box.querySelector("input").value),out=box.querySelector(".jf-list");let G=[];
 if(!q){const R=read("jwt_find_last",[]).map(t=>all.find(x=>x.t===t)).filter(Boolean).slice(0,4),w=who(),F=(w.boss?["Requests to answer","Give roles to people","Plan a service","Projector desk","Song library","The Workshop, training"]:w.lead?["Plan a service","Official Song Library","Members and roles","Song Room","Projector desk","The Workshop, training"]:w.proj?["Projector desk","Connect the projector","Hymns and Bibles to download","Song library","The Workshop, training","User guide"]:["Song library","Practice room","Service Songs","Music Studio","The Workshop, training","User guide"]).map(t=>all.find(x=>x.t===t)).filter(x=>x&&!R.includes(x));G=[["Last opened",R],["Often used",F.slice(0,R.length?5:6)]]}
 else{const T=q.split(" "),L=all.map(x=>[rank(x,q,T),x]).filter(x=>x[0]<99).sort((a,b)=>a[0]-b[0]);G=[["Go to",6],["Songs",5],["How to",5],["Lessons",4],["Films",4]].map(([k,n])=>[k,L.filter(x=>x[1].k===k).slice(0,n).map(x=>x[1])]);const best=k=>L.find(x=>x[1].k===k)?.[0]??99;G.sort((a,b)=>best(a[0])-best(b[0]))}
 rows=G.flatMap(g=>g[1]);at=0;out.innerHTML=G.filter(g=>g[1].length).map(([k,L])=>"<h3>"+k+"</h3>"+L.map(x=>'<a role="option" href="'+esc(x.h?base+x.h:"#")+'" data-n="'+rows.indexOf(x)+'">'+ico(x.i)+"<span>"+esc(x.t)+(x.s?"<small>"+esc(x.s)+"</small>":"")+"</span></a>").join("")).join("")||'<p>Nothing with these words. Try one word, in English or Kiswahili, or <a href="'+base+'assistant.html">ask the assistant</a>.</p>';mark()}
const mark=()=>{box.querySelectorAll("[data-n]").forEach(a=>a.setAttribute("aria-selected",String(+a.dataset.n===at)));box.querySelector('[data-n="'+at+'"]')?.scrollIntoView({block:"nearest"})};
function pick(e,x){keep("jwt_find_last",[x.t,...read("jwt_find_last",[]).filter(t=>t!==x.t)].slice(0,6));const page=(x.h||here).split("#")[0];if(!x.h||page===here&&x.d){e.preventDefault();box.close();setTimeout(()=>press(x.d),120);return}if(x.d)keep("jwt_find_go",{page,d:x.d,at:Date.now()},sessionStorage);if(page===here){e.preventDefault();box.close();const h="#"+x.h.split("#")[1];if(location.hash===h||!x.h.includes("#"))location.reload();else{location.hash=h;location.reload()}return}box.close()}
async function open(){if(document.querySelector("dialog[open]"))return;if(!box){box=document.createElement("dialog");box.id="jwtFind";box.setAttribute("aria-label","Search JWT");box.innerHTML='<div class="jf-top">'+ico("search")+'<input type="search" placeholder="Songs, pages, lessons, help" aria-label="Search JWT" autocomplete="off" enterkeyhint="go"><button type="button" aria-label="Close">'+ico("close")+'</button></div><div class="jf-list" role="listbox"></div>';document.body.append(box);
  box.querySelector("input").oninput=draw;box.querySelector(".jf-top button").onclick=()=>box.close();box.addEventListener("click",e=>{if(e.target===box)return box.close();const a=e.target.closest("[data-n]");if(a)pick(e,rows[+a.dataset.n])});
  box.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();at=Math.max(0,Math.min(rows.length-1,at+(e.key==="ArrowDown"?1:-1)));mark()}else if(e.key==="Enter"&&e.target.tagName==="INPUT"){e.preventDefault();box.querySelector('[data-n="'+at+'"]')?.click()}})}
 const i=box.querySelector("input");i.value="";all=null;const g=gather();draw();box.showModal();i.focus();await g;if(box.open)draw()}
window.JWTFind=open;
addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==="k"){e.preventDefault();box?.open?box.close():open()}},true);
function put(){if(document.querySelector(".jf-open"))return;const b=document.createElement("button");b.type="button";b.setAttribute("aria-label","Search JWT");b.title="Search JWT, Ctrl and K";b.innerHTML=ico("search")+"<span>Search</span>";b.onclick=open;
 const top=document.querySelector(".topbar"),bar=document.querySelector(".bar [data-atmosphere]"),gap=document.querySelector(".jwt-nav .jn-gap");
 if(gap){b.className="jn jf-open";const w=document.querySelector(".jwt-nav .jn-who");(w||gap).after(b)}else if(bar){b.className="rnd jn jf-open jf-small";bar.before(b)}else if(top){b.className="icon-btn jf-open";const w=top.querySelector(".who");w?w.after(b):top.prepend(b)}}
const ready=()=>{put();setTimeout(put,800)};document.readyState==="loading"?addEventListener("DOMContentLoaded",()=>setTimeout(ready)):setTimeout(ready);
})();
