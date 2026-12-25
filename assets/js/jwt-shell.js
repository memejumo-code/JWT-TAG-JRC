/* The JWT shell: member card, collapsible side, phone drawer, greeting and the theme's verse. */
(()=>{
 const $=i=>document.getElementById(i),side=document.querySelector(".side"),bar=document.querySelector(".topbar");if(!side||!bar)return;
 const inStudio=document.body.classList.contains("studio"),up=inStudio?"../":"",ico=n=>`<svg class="ico" aria-hidden="true"><use href="${up}assets/icons/jwt-icons.svg#${n}"/></svg>`,esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 const LINKS=[["member-dashboard.html","mypage","My dashboard"],["personal-rehearsal.html","rehearse","My practice"],["song-proposals.html","queue","Song proposals"],["points.html","points","My points"],["voice-development.html","voice","My voice"]],HELP=[["guide.html","notes","User guide"],["assistant.html","arrange","JWT Assistant"]];
 const row=l=>`<a class="item" href="${up}${l[0]}" title="${l[2]}">${ico(l[1])}<span>${l[2]}</span></a>`,links=LINKS.map(row).join(""),help=HELP.map(row).join("");
 const card=()=>{const m=window.JWTMember||{name:"JWT member",role:"",teams:[]},ini=m.name.split(/[\s@.]+/).filter(Boolean).slice(0,2).map(w=>w[0].toUpperCase()).join("");const more=[m.part,...(m.teams||[])].filter(Boolean).map(t=>String(t).replace(/[_-]/g," ")).join(", ");
  return`<span class="face" aria-hidden="true">${m.photo?`<img alt="" referrerpolicy="no-referrer" src="${esc(m.photo)}">`:esc(ini)}</span><span class="who-is"><b>${esc(m.name)}</b><small>${esc(m.role)}</small>${more?`<small>${esc(more)}</small>`:""}</span>`};

 /* side panel */
 const me=document.createElement("a");me.className="member";me.href=up+"member-dashboard.html";me.title="Open my dashboard";
 const mine=document.createElement("div");mine.className="mine";mine.innerHTML='<div class="side-label">My ministry</div>'+links+'<div class="side-label">Help</div>'+help;
 const foot=side.querySelector(".side-foot"),out=document.createElement("div");out.className="side-end";out.innerHTML=`<button type="button" data-do="theme" title="Theme and lettering">${ico("palette")}<span>Theme</span></button><button type="button" data-do="update" title="Check for updates">${ico("download")}<span>Check for updates</span></button>${window.JWTAndroid?.lockOpen?`<button type="button" data-do="lock" title="App lock">${ico("key")}<span>App lock</span></button>`:""}<button type="button" data-do="out" title="Sign out">${ico("signout")}<span>Sign out</span></button><button type="button" data-do="fold" title="Collapse the panel" aria-expanded="true">${ico("collapse")}<span>Collapse</span></button>`;
 const brand=side.querySelector(".side-brand");brand.after(me);[...side.querySelectorAll(":scope>button,:scope>a.item")].forEach(b=>{const t=[...b.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim());t.forEach(n=>{const s=document.createElement("span");s.textContent=n.textContent.trim();b.title=s.textContent;n.replaceWith(s)})});
 foot?foot.before(mine,out):side.append(mine,out);
 const fold=on=>{document.body.classList.toggle("folded",on);const b=out.querySelector("[data-do=fold]");b.innerHTML=ico(on?"expand":"collapse")+"<span>"+(on?"Expand":"Collapse")+"</span>";b.title=on?"Expand the panel":"Collapse the panel";b.setAttribute("aria-expanded",String(!on));try{localStorage.jwt_side=on?"folded":"open"}catch{}};
 let folded=false;try{folded=localStorage.jwt_side==="folded"}catch{}fold(folded);

 /* phone drawer */
 const d=document.createElement("aside");d.className="drawer";d.setAttribute("aria-label","My JWT");d.inert=true;d.innerHTML=`<a class="member" href="${up}member-dashboard.html"></a><nav>${links}<a class="item" href="${up}music-director/music-studio.html">${ico("wave")}<span>Music Studio</span></a>${help}</nav><div class="side-end"><button type="button" data-do="theme">${ico("palette")}<span>Theme and lettering</span></button><button type="button" data-do="update">${ico("download")}<span>Check for updates</span></button>${window.JWTAndroid?.lockOpen?`<button type="button" data-do="lock">${ico("key")}<span>App lock</span></button>`:""}<button type="button" data-do="out">${ico("signout")}<span>Sign out</span></button></div><p class="drawer-foot">Jerusalem Worship Team<br>TAG Jerusalem Revival Centre</p>`;
 const veil=document.createElement("div");veil.className="drawer-veil";document.body.append(veil,d);
 const open=document.createElement("button");open.type="button";open.className="icon-btn my-btn";open.setAttribute("aria-label","My account and menu");open.setAttribute("aria-expanded","false");bar.prepend(open);
 const drawer=on=>{d.inert=!on;d.style.transform="";document.body.classList.toggle("drawer-open",on);open.setAttribute("aria-expanded",String(on));if(on)d.querySelector("a").focus({preventScroll:true});else if(d.contains(document.activeElement))open.focus()};
 open.onclick=()=>drawer(true);veil.onclick=()=>drawer(false);addEventListener("keydown",e=>{if(e.key==="Escape"&&!d.inert)drawer(false)});
 /* drag it closed, or pull it in from the left edge */
 let t=null;addEventListener("touchstart",e=>{const x=e.touches[0].clientX,y=e.touches[0].clientY;if(innerWidth>999)return;if(!d.inert)t={x,y,open:true};else if(x<22&&x>4)t={x,y,open:false}},{passive:true});
 addEventListener("touchmove",e=>{if(!t)return;const dx=e.touches[0].clientX-t.x,dy=e.touches[0].clientY-t.y,w=d.offsetWidth;if(!t.on){if(Math.abs(dx)<8)return;if(Math.abs(dy)>Math.abs(dx)){t=null;return}t.on=true;d.classList.add("dragging")}t.dx=dx;const p=Math.max(-w,Math.min(0,(t.open?0:-w)+dx));d.style.transform=`translateX(${p}px)`;veil.style.opacity=1+p/w;veil.style.visibility="visible"},{passive:true});
 addEventListener("touchend",()=>{if(!t?.on){t=null;return}d.classList.remove("dragging");veil.style.opacity=veil.style.visibility="";const go=t.open?t.dx>-70:t.dx>70;t=null;drawer(go)});

 const act=e=>{const b=e.target.closest("[data-do]");if(!b)return;const k=b.dataset.do;if(k==="fold")fold(!document.body.classList.contains("folded"));else if(k==="update"){drawer(false);window.JWTCheckUpdate?.()}else if(k==="lock"){drawer(false);window.JWTAndroid.lockOpen()}else if(k==="theme"){drawer(false);e.stopPropagation();bar.querySelector("[data-atmosphere]").click()}else if(confirm("Sign out of JWT on this device?"))$("jwtSignOut").click()};
 side.addEventListener("click",act);d.addEventListener("click",act);

 const greet=()=>{const h=new Date().getHours(),m=window.JWTMember,first=m?m.name.split(/[\s@]/)[0]:"",x=h<12?"Good morning":h<17?"Good afternoon":"Good evening",dt=new Date(),xmas=dt.getMonth()===11&&dt.getDate()>23&&dt.getDate()<27;const e=$("hello");if(e)e.textContent=(xmas?"Merry Christmas":x)+(first?", "+first:"")};
 const verse=()=>{const v=window.JWTVerse?.(),e=$("themeVerse");if(e&&v)e.innerHTML=`<p>${esc(v[0])}</p><cite>${esc(v[1])}</cite>`};
 const paint=()=>{me.innerHTML=card();d.querySelector(".member").innerHTML=card();open.innerHTML=card().replace(/<span class="who-is">.*$/s,"");greet()};
 addEventListener("jwt:member",paint);addEventListener("jwt:theme",verse);paint();verse();
})();
