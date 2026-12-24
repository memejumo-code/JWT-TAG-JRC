/* Phone layout: long groups become rows that open with a tap, and the Studio tabs slide.
   Nothing is moved or removed. On a computer the page looks as before. */
(()=>{
 const go=()=>{
 const page=location.pathname.split("/").pop()||"index.html",$$=(s,r=document)=>[...r.querySelectorAll(s)],mem="jwt_folds:"+page;
 let kept={};try{kept=JSON.parse(sessionStorage.getItem(mem)||"{}")}catch{}
 const folds=[];/* on these pages opening one group closes the one beside it, so the page stays short */
 const ONE=/^(index|studio|member-dashboard|personal-rehearsal|voice-development|points|bible-library|ministry|teacher-management|precision-pitch|general-rehearsal)\.html$/.test(page)&&innerWidth<=760;
 /* box: what opens and closes. old: the heading the row replaces on a phone */
 function fold(box,title,{open=false,old=null,note=null,badge=null}={}){
  if(!box||box.classList.contains("jf"))return;const id=folds.length+":"+title,b=document.createElement("button");b.type="button";b.className="jf-head";
  b.innerHTML='<span class="jf-t"></span><span class="jf-n"></span><i aria-hidden="true"></i>';b.firstChild.textContent=title;box.classList.add("jf");old?.classList.add("jf-old");box.prepend(b);
  const f={box,note,badge,n:b.children[1],set(on,save){box.classList.toggle("open",on);b.setAttribute("aria-expanded",String(on));if(save){kept[id]=on;try{sessionStorage.setItem(mem,JSON.stringify(kept))}catch{}}if(on)dispatchEvent(new Event("resize"))},tell(){let t="";if(badge)t=badge();else if(note)t=note();f.n.textContent=t;f.n.classList.toggle("jf-badge",!!badge&&!!t)}};
  f.set(kept[id]??open);b.onclick=()=>{const on=!box.classList.contains("open");f.set(on,true);if(on&&ONE)folds.forEach(o=>{if(o!==f&&o.box.parentElement===box.parentElement&&o.box.classList.contains("open"))o.set(false,true)});if(on)requestAnimationFrame(()=>{const r=box.getBoundingClientRect();if(r.top<70||r.top>innerHeight*.6)scrollBy({top:r.top-90,behavior:"smooth"})})};
  folds.push(f);f.tell();return f}
 const wrap=(nodes,cls="")=>{nodes=nodes.filter(Boolean);if(!nodes.length)return null;const w=document.createElement("div");w.className="jf-wrap "+cls;nodes[0].before(w);w.append(...nodes);return w};
 const tellAll=()=>folds.forEach(f=>f.tell());let due=0;const soon=()=>{clearTimeout(due);due=setTimeout(tellAll,120)};["click","input","change"].forEach(n=>addEventListener(n,soon,true));setTimeout(tellAll,1500);
 const head=b=>[...b.children].find(c=>/^H[2-4]$/.test(c.tagName))||b.querySelector("h2,h3");
 /* every matching box that has a heading; "open" lists the ones that start open */
 const all=(sel,open=[0],o={})=>$$(sel).filter(head).forEach((b,i)=>{const h=head(b);fold(b,h.textContent.replace(/^\d+\.\s*/,"").trim(),{old:h,open:open.includes(i),...o})});
 const short=e=>()=>{const v=(e?.value||"").trim().replace(/\s+/g," ");return v?(v.length>26?v.slice(0,25)+"…":v):""};
 const from=id=>{const e=document.getElementById(id),l=e&&document.querySelector('label[for="'+id+'"]');return[l,e]};

 const P={
 "studio.html"(){
  $$(".md-member-alert").forEach(a=>{const s=a.querySelector("strong"),c=a.querySelector(".count"),f=fold(a,s.firstChild.textContent.trim(),{old:s,badge:()=>c&&c.textContent.trim()!=="0"?c.textContent.trim():""});if(c)new MutationObserver(()=>{f.tell();if(c.textContent.trim()!=="0")f.set(true)}).observe(c,{childList:true,characterData:true,subtree:true})});
  all("#home .shelf>section",[0]);
  const grid=document.querySelector("#tools .grid"),tool=h=>grid?.querySelector('[href="'+h+'"]');
  [["Listen and write",["music-studio.html","musical-transcriber.html","musical-transcriber-v2.html"]],["Arrange and practise",["arrangement-desks.html","music-studio.html#practice"]],["Tune and find the key",["key-detector.html","precision-pitch.html"]]].forEach(([t,h],i)=>{const n=h.map(tool).filter(Boolean),w=wrap(n,"tool-group");if(w){grid.append(w);fold(w,t,{open:!i,note:()=>n.length+(n.length===1?" tool":" tools")})}});
  const mt=document.getElementById("jwtMetronome");if(mt){fold(wrap([mt],"mt-fold"),"Metronome",{note:()=>{const b=mt.querySelector(".mt-mid b");return b?b.textContent.trim()+" BPM":""}});
   $$(".mt-row",mt).forEach(r=>{const s=r.querySelector("span"),c=r.querySelector(".mt-chips");if(s&&c&&!c.classList.contains("mt-saved"))fold(r,s.textContent,{old:s,note:()=>$$("[aria-pressed=true]",c).map(b=>b.textContent.trim()).join(", ")})})}
  /* arrangement form */
  const A=document.getElementById("arrangements");if(A){
   const lib=A.querySelector(".panel");fold(lib,"Choose from the song library",{old:lib.querySelector("h3")});
   const d=wrap([...from("arrSong"),...from("arrKey"),...from("arrTempo")]);fold(d,"Title, key and tempo",{open:true,note:short(document.getElementById("arrSong"))});
   const w=document.getElementById("jwtArrangementWorkshop"),list=document.getElementById("jwtArrangementSections");fold(w,"Song sections",{old:w.querySelector("h3"),note:()=>{const n=list.querySelectorAll(".jwt-section-card").length;return n?n+(n===1?" section":" sections"):""}});
   [["arrVocals","Vocals"],["arrKeys","Keyboard"],["arrGuitar","Guitar"],["arrBass","Bass"],["arrDrums","Drums and percussion"],["arrOther","MD cues"]].forEach(([i,t])=>{const n=from(i);if(n[1])fold(wrap(n),t,{note:short(n[1]),old:n[0]})});
   const saved=document.getElementById("arrSavedPanel"),L=document.getElementById("arrList");if(saved)fold(saved,"Saved arrangements",{old:saved.querySelector("h3")});
   const back=document.getElementById("arrBackupPanel");if(back)fold(back,"Backup and restore",{old:back.querySelector("h3")})}
  all("#rehearsal .panel",[0]);all("#training .panel",[0]);all("#live .panel",[]);all("#settings .panel",[]);
 },
 "index.html"(){all("#home .shelf>section",[0]);all("#backup>.card",[0]);all("#songs>.card:not(#songForm)",[])},
 "member-dashboard.html"(){const tiles=document.querySelector("main>.grid"),n=document.getElementById("notifications"),c=document.getElementById("unreadCount");fold(n,"Notifications",{old:n?.querySelector(".notice-head"),open:true,badge:()=>{const v=parseInt(c?.textContent)||0;return v?String(v):""}});if(c)new MutationObserver(soon).observe(c,{childList:true,characterData:true,subtree:true});if(innerWidth<=760&&tiles&&n)n.before(tiles);all("#myProfile,#myResponsibilities,#ministryWorkspace,#songs",[])},
 "song-library.html"(){all("#editor>.panel",[]);fold(wrap(from("notes").filter(Boolean).length?[document.getElementById("notes").closest(".field")]:[]),"Arrangement and MD notes",{note:short(document.getElementById("notes"))})},
 "general-rehearsal.html"(){all("#leaderView .panel,#teacherView .panel,#memberView .panel",$$("#leaderView .panel,#teacherView .panel,#memberView .panel").map((_,i)=>i).filter(i=>i))},
 "personal-rehearsal.html"(){all("main>.panel:not(:has(h1))",[0])},
 "voice-development.html"(){all("main>.panel:not(:has(h1))",[0])},
 "points.html"(){all("main>.panel:not(:has(h1))",[1])},
 "bible-library.html"(){all("main>.grid>.panel",[1])},
 "ministry.html"(){all(".columns>.panel,main>.panel:not(.hero)",[])},
 "teacher-management.html"(){all("main>.panel",[0])},
 "musical-transcriber.html"(){all("main>.panel",[0,2])},
 "musical-transcriber-v2.html"(){all("main>.panel",[0,1,3])},
 "key-detector.html"(){all(".glass>.panel",[1])},
 "precision-pitch.html"(){all(".wrap>.card:not(:has(h1))",[])},
 "arrangement-desks.html"(){
  const b=document.querySelector("#jwtPianoLyrics .jwt-section-builder"),l=document.getElementById("jwtSectionList");if(b)fold(b,"Song sections",{old:b.querySelector(".jwt-cue-head"),note:()=>{const n=l.querySelectorAll("button").length?l.children.length:0;return n?String(n):""}});
  [["vocal-assessment",1],["pitch-trainer"],["md-rehearsal-desk",1],["live-rehearsal"],["part-viewer"],["part-sharing"],["group-rehearsal",1],["harmony-composer"]].forEach(([c,o])=>$$("#deskBody .jwt-keyboard-workstation.jwt-"+c).forEach(w=>{const h=w.querySelector(".jwt-cue-head strong,h3,strong");if(h&&!w.classList.contains("jf"))fold(w,h.textContent.trim(),{open:!!o,old:h})}));
  const J=document.getElementById("jwtPianoLyrics"),L=J?.querySelector(".jwt-live-stage"),T=J?.querySelector(".jwt-piano-toolbar");
  if(L){fold(wrap([L]),"Live music display",{open:true})}if(T){const n=[];for(let e=T;e;e=e.nextElementSibling)n.push(e);fold(wrap(n),"Piano performance view",{old:T.querySelector("h3")})}
  all("#deskBody>.panel:not(#jwtPianoLyrics)",[0,5,7]);
  /* one row for each player; the list is redrawn when a player is added or removed */
  ["jwtKeyboardDesks","jwtOtherDesks","jwtVocalDesks"].forEach(i=>{const h=document.getElementById(i);if(!h)return;const run=()=>$$(":scope>.jwt-keyboard-desk",h).forEach((c,n)=>{const role=c.querySelector("select,input");fold(c,(c.querySelector("h4")?.firstChild?.textContent||"Player "+(n+1)).trim().toLowerCase().replace(/^./,x=>x.toUpperCase()),{open:!n,note:()=>role?.value||""})});run();new MutationObserver(run).observe(h,{childList:true})});
 },
 "remote-control.html"(){all("main>.panel",[0,1,2])}
 };
 try{P[page]?.()}catch(e){console.warn("JWT phone layout",e)}
 /* long introductions show two lines; a tap shows the rest */
 if(innerWidth<=760)$$(".jwt-skin main p,.jwt-skin .card>p").forEach(p=>{if(p.id||p.children.length||p.closest("form,details,dialog,.song,.help-topic,.jf:not(.open)")||p.textContent.trim().length<120)return;p.classList.add("fold-text");p.addEventListener("click",()=>p.classList.toggle("fold-text"))});
 document.documentElement.classList.add("jf-ready");

 /* tabs that slide: bring the chosen one into view and show when there is more */
 $$(".studio .side,.home .side,.help-roles,#deskNav,nav.tabs").forEach(s=>{
  /* a mouse wheel over the tabs moves them sideways in a narrow window */
  s.addEventListener("wheel",e=>{const most=s.scrollWidth-s.clientWidth;if(most<7||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;const to=s.scrollLeft+e.deltaY;if(to<0&&s.scrollLeft<=0||to>most&&s.scrollLeft>=most-1)return;e.preventDefault();s.scrollLeft=to},{passive:false});
  const more=()=>{s.classList.toggle("more-r",s.scrollLeft+s.clientWidth<s.scrollWidth-6);s.classList.toggle("more-l",s.scrollLeft>6)};
  let was=null;const center=()=>{const a=s.querySelector("button.active,button[aria-pressed=true]");if(a===was)return;was=a;if(a&&s.scrollWidth>s.clientWidth)s.scrollTo({left:a.offsetLeft-(s.clientWidth-a.offsetWidth)/2,behavior:"smooth"});setTimeout(more,350)};
  s.addEventListener("scroll",more,{passive:true});addEventListener("resize",more);new MutationObserver(center).observe(s,{subtree:true,attributes:true,attributeFilter:["class","aria-pressed"]});
  more();center()});
 };
 document.readyState==="complete"?go():addEventListener("load",go);
})();
