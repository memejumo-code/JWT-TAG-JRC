/* The JWT shell: member card, collapsible side, phone drawer, greeting and the theme's verse. */
(()=>{
 const $=i=>document.getElementById(i),side=document.querySelector(".side"),bar=document.querySelector(".topbar");if(!side||!bar)return;
 const inStudio=document.body.classList.contains("studio"),up=inStudio?"../":"",ico=n=>`<svg class="ico" aria-hidden="true"><use href="${up}assets/icons/jwt-icons.svg#${n}"/></svg>`,esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 const LINKS=[["member-dashboard.html#mine","mypage","My dashboard"],["messages.html","bell","Messages"],["my-service.html","plan","My service"],...(()=>{try{const b=JSON.parse(localStorage.getItem("jwt_me")||"{}").key==="super_admin";return[...(localStorage.jwt_office||b?[["leaders.html","leader","Leaders"]]:[]),...(localStorage.jwt_media||b?[["media.html","project","Media"]]:[]),...(localStorage.jwt_room||localStorage.jwt_overseer||b?[["overseers.html","shield","Overseers"]]:[])]}catch{return[]}})(),["personal-rehearsal.html","rehearse","My practice"],["song-book.html","music","Song Book"],["song-proposals.html","queue","Song proposals"],["service-day.html","live","Service Day"],["tuner.html","pitch","Tuner and key finder"]],HELP=[["training.html","train","Training"],["guide.html","notes","User guide"],["assistant.html","arrange","JWT Assistant"],["join.html","members","Invite to JWT Hub"],["support.html","chat","Contact Super Admin"],["about.html","shield","About, rules and privacy"]];
 const row=l=>`<a class="item" href="${up}${l[0]}" title="${l[2]}">${ico(l[1])}<span>${l[2]}</span>${l[0]==="support.html"?"<i data-help-dot hidden></i>":l[0]==="messages.html"?"<i data-msg-dot hidden></i>":""}</a>`,links=LINKS.map(row).join(""),help=HELP.map(row).join("");
 const card=()=>{const m=window.JWTMember||{name:"JWT member",role:"",teams:[]},ini=m.name.split(/[\s@.]+/).filter(Boolean).slice(0,2).map(w=>w[0].toUpperCase()).join("");const more=[m.part,...(m.teams||[])].filter(Boolean).map(t=>String(t).replace(/[_-]/g," ")).join(", ");
  return`<span class="face" aria-hidden="true">${m.photo?`<img alt="" referrerpolicy="no-referrer" src="${esc(m.photo)}">`:esc(ini)}</span><span class="who-is"><b>${esc(m.name)}</b><small>${esc(m.role)}</small>${more?`<small>${esc(more)}</small>`:""}</span>`};

 /* side panel */
 const me=document.createElement("a");me.className="member";me.href=up+"member-dashboard.html#mine";me.title="Open my dashboard";
 const mine=document.createElement("div");mine.className="mine";mine.innerHTML='<div class="side-label">My ministry</div>'+links+'<div class="side-label">Help</div>'+help;
 const foot=side.querySelector(".side-foot"),out=document.createElement("div");out.className="side-end";out.innerHTML=`<button type="button" data-do="theme" title="Theme and lettering">${ico("palette")}<span>Theme</span></button><button type="button" data-do="update" title="Check for updates">${ico("download")}<span>Check for updates</span></button>${window.JWTAndroid?.lockOpen?`<button type="button" data-do="lock" title="App lock">${ico("key")}<span>App lock</span></button>`:""}<button type="button" data-do="out" title="Sign out">${ico("signout")}<span>Sign out</span></button><button type="button" data-do="fold" title="Collapse the panel" aria-expanded="true">${ico("collapse")}<span>Collapse</span></button>`;
 const brand=side.querySelector(".side-brand");brand.after(me);[...side.querySelectorAll(":scope>button,:scope>a.item")].forEach(b=>{const t=[...b.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim());t.forEach(n=>{const s=document.createElement("span");s.textContent=n.textContent.trim();b.title=s.textContent;n.replaceWith(s)})});
 foot?foot.before(mine,out):side.append(mine,out);
 /* ---------- the menu in sections ---------- */
 /* one section is open at a time, so everything fits at its full size. Folded, each section keeps its own icon in the same row */
 {const HEAD={main:[inStudio?"Studio":"JWT",inStudio?"studio":"menu"],"Other workspaces":["Other workspaces","layers"],"My ministry":["My ministry","mypage"],Help:["Help","ear"],app:["App and account","settings"]},G=[];
  const group=(key,items,cls)=>{const g=document.createElement("div"),h=document.createElement("div"),b=document.createElement("div"),[t,i]=HEAD[key]||[key,"layers"];g.className="sg "+(cls||"");g.dataset.key=key;h.className="sg-head";h.title=t;h.setAttribute("role","button");h.tabIndex=0;h.innerHTML=ico(i)+"<span>"+esc(t)+'</span><i aria-hidden="true"></i>';b.className="sg-body";const box=document.createElement("div");box.append(...items);b.append(box);g.append(h,b);
   const go=()=>open(g.classList.contains("open")?null:g,true);h.onclick=go;h.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();go()}};G.push(g);return g};
  const open=(g,keep)=>{G.forEach(x=>{const on=x===g;x.classList.toggle("open",on);x.firstChild.setAttribute("aria-expanded",String(on));x.lastChild.inert=!on&&matchMedia("(min-width:1000px)").matches});if(keep)try{localStorage["jwt_menu_"+(inStudio?"studio":"home")]=g?.dataset.key||""}catch{}};
  let key="main",list=[];const runs=[];for(let e=me.nextElementSibling;e&&e!==mine;e=e.nextElementSibling){if(e.matches(".side-label")){runs.push([key,list]);key=e.textContent.trim();list=[];}else list.push(e)}runs.push([key,list]);
  runs.forEach(([k,l])=>{if(l.length)mine.before(group(k,l))});side.querySelectorAll(":scope>.side-label").forEach(e=>e.remove());
  let k2="",l2=[];const put=()=>{if(l2.length)mine.before(group(k2,l2,"mine"))};[...mine.children].forEach(e=>{if(e.matches(".side-label")){put();k2=e.textContent.trim();l2=[]}else l2.push(e)});put();mine.remove();
  const last=group("app",[...out.children],"side-end");out.replaceWith(last);
  const lit=()=>G.find(g=>g.querySelector(".active"));let want=null;try{want=localStorage["jwt_menu_"+(inStudio?"studio":"home")]}catch{}open(G.find(g=>g.dataset.key===want)||lit()||G[0]);
  /* another part of the page was opened from elsewhere: show where that is */
  let was=side.querySelector(".active");new MutationObserver(()=>{const a=side.querySelector(".active");if(a&&a!==was){was=a;open(lit())}}).observe(side,{subtree:true,attributes:true,attributeFilter:["class"]});
  matchMedia("(min-width:1000px)").addEventListener("change",()=>open(G.find(g=>g.classList.contains("open"))||null))}
 /* ---------- end of the sections ---------- */
 /* the panel folds to icons by itself. It opens when the pointer or the keyboard comes to it, moves the page aside, and folds again afterwards. The button keeps it open */
 const big=matchMedia("(min-width:1000px)"),B=document.body.classList;let pinned=false,timer=0,touch=false;try{pinned=localStorage.jwt_menu==="pin"}catch{}
 /* the panel is drawn open and shut like a curtain: its edge follows the pointer first and the rest swings after it, while the page moves with it */
 const NARROW=82,WIDE=262;let run=null,at=0,py=innerHeight/2;side.addEventListener("pointermove",e=>py=e.clientY,{passive:true});
 const movers=()=>[...document.body.children].filter(e=>e.matches("main,.topbar,footer,.bell-panel,.wrap"));
 const curtain=(open,done)=>{const b=document.body,calm=matchMedia("(prefers-reduced-motion:reduce)").matches;if(run){at=run.now();run.stop()}else at=open?0:1;if(calm||!side.animate){side.style.width="";b.style.removeProperty("--side");done();return}
  const from=at,to=open?1:0,h=innerHeight,F=[],M=[],K=16,N=24,TIME=420,LAG=.4,ease=t=>1-(1-t)**3,part=t=>ease(Math.max(0,Math.min(1,t/(1-LAG)))),px=v=>NARROW+(WIDE-NARROW)*v,rest=px(to);
  for(let n=0;n<=N;n++){const t=n/N,P=["0px 0px"];for(let k=0;k<=K;k++){const y=h*k/K,lag=LAG*Math.min(1,Math.abs(y-py)/h*1.35);P.push(px(from+(to-from)*part(t-lag)).toFixed(1)+"px "+y.toFixed(0)+"px")}P.push("0px "+h+"px");F.push({clipPath:`polygon(${P.join(",")})`});
   /* opening, the page goes ahead of the curtain; closing, it follows the last of it. They never cross */
   M.push({transform:`translateX(${(px(from+(to-from)*part(t-(open?0:LAG)))-rest).toFixed(1)}px)`})}
  window.JWTMenuMoves=true;b.classList.add("menu-moves");side.style.transition="none";side.style.width=WIDE+"px";b.style.setProperty("--side",rest+"px");void b.offsetWidth;
  const o={duration:TIME,fill:"both"},a=side.animate(F,o),L=movers().map(e=>e.animate(M,o)),t0=document.timeline.currentTime;[a,...L].forEach(x=>x.startTime=t0);
  const stop=()=>{a.onfinish=null;a.cancel();L.forEach(x=>x.cancel())};run={stop,now:()=>from+(to-from)*part((a.currentTime||0)/TIME)};
  a.onfinish=()=>{done();stop();run=null;side.style.width="";b.style.removeProperty("--side");b.classList.remove("menu-moves");window.JWTMenuMoves=false;dispatchEvent(new Event("jwt:menu"));requestAnimationFrame(()=>side.style.transition="")}};
 let shutNow=true;const peek=on=>{const f=big.matches&&!pinned&&!on;if(f===shutNow&&(run||B.contains("folded")===f))return;const first=!B.contains("jwt-ready");shutNow=f;if(first||!big.matches){B.toggle("folded",f);return}if(f)curtain(false,()=>B.toggle("folded",shutNow));else{B.remove("folded");curtain(true,()=>B.toggle("folded",shutNow))}};setTimeout(()=>B.add("jwt-ready"),600);const soon=(on,ms)=>{clearTimeout(timer);timer=setTimeout(()=>peek(on),ms)};
 const pin=on=>{pinned=on;B.toggle("rail",big.matches&&!on);const b=side.querySelector("[data-do=fold]");b.innerHTML=ico(on?"collapse":"expand")+"<span>"+(on?"Hide by itself":"Keep open")+"</span>";b.title=on?"Let the panel hide by itself":"Keep the panel open";b.setAttribute("aria-pressed",String(on));b.removeAttribute("aria-expanded");try{localStorage.jwt_menu=on?"pin":"auto";localStorage.jwt_side="open"}catch{}peek(false)};pin(pinned);
 big.addEventListener("change",()=>pin(pinned));
 side.addEventListener("pointerenter",e=>{touch=e.pointerType!=="mouse";if(!touch)soon(true,170)});side.addEventListener("pointerleave",e=>{if(e.pointerType==="mouse"&&!side.contains(document.activeElement?.matches(":focus-visible")?document.activeElement:null))soon(false,260)});
 side.addEventListener("focusin",e=>{if(e.target.matches(":focus-visible"))soon(true,0)});side.addEventListener("focusout",e=>{if(!side.contains(e.relatedTarget)&&!side.matches(":hover"))soon(false,120)});
 /* on a touch screen the first tap opens the panel, the next one chooses */
 side.addEventListener("click",e=>{if(touch&&B.contains("folded")){e.preventDefault();e.stopImmediatePropagation();peek(true)}},true);document.addEventListener("pointerdown",e=>{if(e.pointerType!=="mouse"&&!side.contains(e.target))peek(false)});

 /* phone drawer */
 const d=document.createElement("aside");d.className="drawer";d.setAttribute("aria-label","My JWT");d.inert=true;d.innerHTML=`<a class="member" href="${up}member-dashboard.html#mine"></a><nav>${links}<a class="item" href="${up}music-director/music-studio.html">${ico("wave")}<span>Music Studio</span></a>${help}</nav><div class="side-end"><button type="button" data-do="theme">${ico("palette")}<span>Theme and lettering</span></button><button type="button" data-do="update">${ico("download")}<span>Check for updates</span></button>${window.JWTAndroid?.lockOpen?`<button type="button" data-do="lock">${ico("key")}<span>App lock</span></button>`:""}<button type="button" data-do="out">${ico("signout")}<span>Sign out</span></button></div><p class="drawer-foot">Jerusalem Worship Team<br>TAG Jerusalem Revival Centre</p>`;
 const veil=document.createElement("div");veil.className="drawer-veil";document.body.append(veil,d);
 const open=document.createElement("button");open.type="button";open.className="icon-btn my-btn";open.setAttribute("aria-label","My account and menu");open.setAttribute("aria-expanded","false");bar.prepend(open);
 const drawer=on=>{d.inert=!on;d.style.transform="";document.body.classList.toggle("drawer-open",on);open.setAttribute("aria-expanded",String(on));if(on)d.querySelector("a").focus({preventScroll:true});else if(d.contains(document.activeElement))open.focus()};
 open.onclick=()=>drawer(true);veil.onclick=()=>drawer(false);addEventListener("keydown",e=>{if(e.key==="Escape"&&!d.inert)drawer(false)});
 /* drag it closed, or pull it in from the left edge */
 let t=null;addEventListener("touchstart",e=>{const x=e.touches[0].clientX,y=e.touches[0].clientY;if(innerWidth>999)return;if(!d.inert)t={x,y,open:true};else if(x<22&&x>4)t={x,y,open:false}},{passive:true});
 addEventListener("touchmove",e=>{if(!t)return;const dx=e.touches[0].clientX-t.x,dy=e.touches[0].clientY-t.y,w=d.offsetWidth;if(!t.on){if(Math.abs(dx)<8)return;if(Math.abs(dy)>Math.abs(dx)){t=null;return}t.on=true;d.classList.add("dragging")}t.dx=dx;const p=Math.max(-w,Math.min(0,(t.open?0:-w)+dx));d.style.transform=`translateX(${p}px)`;veil.style.opacity=1+p/w;veil.style.visibility="visible"},{passive:true});
 addEventListener("touchend",()=>{if(!t?.on){t=null;return}d.classList.remove("dragging");veil.style.opacity=veil.style.visibility="";const go=t.open?t.dx>-70:t.dx>70;t=null;drawer(go)});

 const act=e=>{const b=e.target.closest("[data-do]");if(!b)return;const k=b.dataset.do;if(k==="fold")pin(!pinned);else if(k==="update"){drawer(false);window.JWTCheckUpdate?.()}else if(k==="lock"){drawer(false);window.JWTAndroid.lockOpen()}else if(k==="theme"){drawer(false);e.stopPropagation();bar.querySelector("[data-atmosphere]").click()}else if(confirm("Sign out of JWT on this device?"))$("jwtSignOut").click()};
 side.addEventListener("click",act);d.addEventListener("click",act);

 const greet=()=>{const h=new Date().getHours(),m=window.JWTMember,first=m?m.name.split(/[\s@]/)[0]:"",x=h<12?"Good morning":h<17?"Good afternoon":"Good evening",dt=new Date(),xmas=dt.getMonth()===11&&dt.getDate()>23&&dt.getDate()<27;const e=$("hello");if(e)e.textContent=(xmas?"Merry Christmas":x)+(first?", "+first:"")};
 const verse=()=>{const v=window.JWTVerse?.(),e=$("themeVerse");if(e&&v)e.innerHTML=`<p>${esc(v[0])}</p><cite>${esc(v[1])}</cite>`};
 const paint=()=>{me.innerHTML=card();d.querySelector(".member").innerHTML=card();open.innerHTML=card().replace(/<span class="who-is">.*$/s,"");greet()};
 addEventListener("jwt:member",paint);addEventListener("jwt:theme",verse);paint();verse();
})();
