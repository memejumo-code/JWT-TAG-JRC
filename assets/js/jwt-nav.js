/* The same way back on every page: a back arrow and the home icon. It also opens the main pages at once for a
   member this device already knows, while the sign in is checked behind it, and offers the practice pages in two views. */
(()=>{
 const js=document.currentScript,base=new URL("../../",js.src).href,here=location.href.split(/[?#]/)[0].slice(base.length)||"index.html",md=here.startsWith("music-director/"),file=here.split("/").pop();
 const get=k=>{try{return localStorage.getItem(k)}catch{return null}},set=(k,v)=>{try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}};
 const LEAD=["admin","music_director","super_admin"];let me=null;try{me=JSON.parse(get("jwt_me")||"null")}catch{}
 const lead=()=>!!me&&LEAD.includes(me.key);

 /* a member's home is the member page. The planner and other parts of the first page still open by their own links */
 if(here==="member-dashboard.html"&&get("jwt_overseer")==="only"&&!location.hash&&!/[?&]/.test(location.search))location.replace(base+"overseers.html");
 const member=()=>!!me&&!lead();if(here==="index.html"&&member()&&!location.hash)location.replace(base+"member-dashboard.html");
 addEventListener("jwt:member",()=>setTimeout(()=>{if(here==="index.html"&&member()&&!location.hash)location.replace(base+"member-dashboard.html")}));
 /* in the Simple look the quiet page is the home. A leader still reaches the desk by its own link, index.html#desk */
 const simple=!!window.JWTLook?.simple&&get("jwt_overseer")!=="only";if(simple&&["index.html","member-dashboard.html"].includes(here)&&!location.hash&&!location.search&&get("jwt_me"))location.replace(base+"simple.html");
 /* on the day of a service the homes offer Service Day, or open it once when the member asked for that under Theme */
 const HOMES=["index.html","member-dashboard.html","simple.html","media.html","my-service.html"].includes(here);if(HOMES&&get("jwt_me")&&!window.opener){let D=[];try{D=JSON.parse(get("jwt_sun")||"{}").days||[]}catch{}const n=new Date(),t=new Date(n-n.getTimezoneOffset()*6e4).toISOString().slice(0,10);if(D.some(d=>d.date===t)){let was="1";try{was=sessionStorage.jwt_sday_seen}catch{}if(get("jwt_sday_auto")==="1"&&!was)location.replace(base+"service-day.html");
  const put=()=>{if(document.querySelector(".sday-bar"))return;const a=document.createElement("a"),sw=window.JWTLang?.now==="sw";a.className="sday-bar";a.href=base+"service-day.html";a.innerHTML="<b>"+(sw?"Leo ni siku ya ibada":"Today is the service")+"</b><span>"+(sw?"Fungua Siku ya Ibada":"Open Service Day")+"</span>";(document.querySelector("main")||document.body).prepend(a)};document.readyState==="loading"?addEventListener("DOMContentLoaded",put):put()}}
 /* ---------- phone view or computer view ---------- */
 const VIEWS=["music-studio.html","personal-rehearsal.html","general-rehearsal.html","arrangement-desks.html"].includes(file),small=Math.min(screen.width,screen.height)<=600;
 const wide=()=>get("jwt_view")==="computer",meta=()=>document.querySelector('meta[name="viewport"]');
 const fit=()=>{const m=meta();if(m&&VIEWS&&small)m.content=wide()?"width=1024,initial-scale="+((matchMedia("(orientation:landscape)").matches?Math.max:Math.min)(screen.width,screen.height)/1024).toFixed(3):"width=device-width,initial-scale=1,viewport-fit=cover";document.documentElement.classList.toggle("jwt-wide",VIEWS&&small&&wide())};fit();

 /* ---------- open at once for the member of this device; the rules of the database still guard every record ---------- */
 const early=()=>{const b=document.body;if(!me||!b.classList.contains("jwt-auth-pending"))return;const ok=here==="index.html"||here==="member-dashboard.html"&&!lead()||here==="music-director/studio.html"&&lead();if(!ok)return;
  if(!window.JWTMember)window.JWTMember=me;document.querySelectorAll("[data-for]").forEach(e=>{const r=e.dataset.for.split(" ");e.hidden=!(r.includes(me.key)||r.includes("member")&&!lead())});
  const l=document.getElementById("jwtAccountLabel")||document.getElementById("accountLabel");if(l)l.textContent=me.name+", "+me.role;b.classList.remove("jwt-auth-pending");dispatchEvent(new Event("jwt:member"))};
 addEventListener("jwt:member",()=>{const m=window.JWTMember;if(!m||m===me)return;me={...m,key:String(m.role||"member").toLowerCase().replace(/ /g,"_")};set("jwt_me",JSON.stringify(me))});
 const FLAGS=["jwt_office","jwt_media","jwt_overseer","jwt_room"];window.JWTForgetMember=()=>{set("jwt_me",null);FLAGS.forEach(k=>set(k,null))};
 /* the next person on this device starts without the pages of the last one */
 addEventListener("click",e=>{if(e.target.closest?.("#signOut,#jwtSignOut"))setTimeout(()=>{if(!e.defaultPrevented)FLAGS.forEach(k=>set(k,null))})});

 /* ---------- back and home ---------- */
 const NONE=["index.html","simple.html","service-day.html","login.html","register.html","app-signin.html","projector-login.html","music-director/projector.html","music-director/song-room.html"];
 const up=()=>simple&&!lead()?"simple.html":["member-dashboard.html","guide.html","assistant.html","song-proposals.html","song-book.html","bible-library.html","super-admin.html","music-director/studio.html"].includes(here)?"index.html":md&&lead()?"music-director/studio.html":lead()?"index.html":"member-dashboard.html";
 const shell=()=>{try{return parent!==self&&parent.JWTShell||window.JWTShell}catch{return window.JWTShell}};
 const back=()=>{if(window.JWTPageBack?.())return;const s=shell();if(s&&(s.full()||s!==window.JWTShell||s.deep?.())){s.back(base+up());return}const r=document.referrer,home=u=>{try{sessionStorage.jwt_return=new URL(u).pathname}catch{}};home(base+up());if(history.length>1&&r.startsWith(base)&&!/(login|register|app-signin)\.html/.test(r)&&r.split(/[?#]/)[0]!==location.href.split(/[?#]/)[0]){home(r);history.back()}else location.href=base+up()};
 const ico=n=>'<svg class="ico" aria-hidden="true"><use href="'+base+"assets/icons/jwt-icons.svg#"+n+'"/></svg>';
 const btn=(tag,n,label,cls)=>{const e=document.createElement(tag);if(tag==="button")e.type="button";e.className="jn "+(cls||"");e.setAttribute("aria-label",label);e.title=label;e.innerHTML=ico(n);return e};
 function bar(){
  if(NONE.includes(here)||document.documentElement.classList.contains("screen-mode")||window.opener)return;
  const studio=here==="music-director/studio.html",b=btn("button","back","Back"),h=btn("a","home","Home","jn-home");b.onclick=back;h.href=base+(simple?"simple.html":member()?"member-dashboard.html":"index.html");
  let v=null;if(VIEWS&&small){v=btn("button",wide()?"phone":"screen","","jn-view");const t=wide()?"Phone view":"Computer view";v.setAttribute("aria-label",t);v.title=t;v.insertAdjacentHTML("beforeend","<span>"+t+"</span>");v.onclick=()=>{set("jwt_view",wide()?"phone":"computer");location.reload()}}
  if(studio){const a=document.querySelector('.topbar a[href="../index.html"]');if(a){a.classList.add("jn-gold")}return}
  if(file==="music-studio.html"){const a=document.querySelector(".bar>a.rnd");b.classList.add("rnd");h.classList.add("rnd");a.replaceWith(b,h);if(v){v.classList.add("rnd");document.querySelector(".bar [data-atmosphere]").before(v)}return}
  /* the old text links to the same places go away */
  const OLD=/^(←\s*)?(jwt home|home|dashboard|member dashboard|back to (studio|member dashboard)|studio|music director studio)$/i;
  document.querySelectorAll("a,button").forEach(e=>{if(e.closest(".side,.drawer,nav.side-label,.me-bar")||e.matches(".tile,.door,.tool"))return;if(OLD.test(e.textContent.trim())){const p=e.parentElement;e.hidden=true;e.style.setProperty("display","none","important");if(p.tagName==="P"&&p.childElementCount===1)p.hidden=true}});
  const row=document.createElement("nav");row.className="jwt-nav";row.setAttribute("aria-label","Back and home");if(!(here==="member-dashboard.html"&&!lead()))row.append(b,h);const gap=document.createElement("span");gap.className="jn-gap";row.append(gap);if(v)row.append(v);
  /* who is signed in and Sign out move up beside them */
  const top=document.querySelector("#jwtAccountBar,#account:not(span),.help-bar,header.topbar,header.top,.top,header");
  if(top){const out=top.querySelector("#signOut,#jwtSignOut");["#jwtAccountLabel","#accountLabel","#accountName","#who","#account"].some(q=>{const w=top.matches(q)&&top.tagName!=="SPAN"?null:top.querySelector(q);if(w){w.classList.add("jn-who");gap.after(w);return true}});
   const lock=top.querySelector("#appLock");if(lock)row.append(lock);if(out){out.classList.add("jn-out");out.innerHTML=ico("signout");out.setAttribute("aria-label","Sign out");out.title="Sign out";row.append(out);out.addEventListener("click",e=>{if(!confirm("Sign out of JWT on this device?")){e.stopImmediatePropagation();e.preventDefault()}},true)}
   top.classList.add("jn-old");if(![...top.querySelectorAll("a,button,span,select,h1,strong,.brand")].some(e=>e.style.display!=="none"&&!e.hidden))top.classList.add("jn-empty")}
  document.body.prepend(row);document.body.classList.add("has-nav");
 }

 /* the members' bar at the bottom of a phone */
 const BAR=[["member-dashboard.html","home","Home"],["song-book.html","music","Songs"],["music-director/music-studio.html","wave","Studio"],["training.html","train","Training"],["personal-rehearsal.html","rehearse","Practise"]],NEW=[["member-dashboard.html","home","Home"],["song-book.html","music","Songs"],["personal-rehearsal.html","wave","Practise"],["my-service.html","plan","My service"],["training.html","train","Training"]],bottom=()=>{if(lead()||!me||document.querySelector(".me-bar")||window.opener||!["member-dashboard.html","song-book.html","my-service.html","song-proposals.html","training.html","personal-rehearsal.html","points.html","tuner.html","general-rehearsal.html","guide.html","bible-library.html","offline.html"].includes(here))return;const n=document.createElement("nav");n.className="me-bar";n.setAttribute("aria-label","Main pages");n.innerHTML=(simple?[["simple.html","home","Home"],["simple.html#songs","music","Songs"],["simple.html#news","bell","News"],["simple.html#teachers","teacher","Teachers"]]:window.JWTLook?.isNew?NEW:BAR).map(([h,i,t])=>`<a href="${base+h}"${h===here?' aria-current="page"':""}>${ico(i)}${t}</a>`).join("");document.body.append(n);document.body.classList.add("has-bar")};
 document.body?bottom():0;addEventListener("DOMContentLoaded",bottom);addEventListener("load",bottom);addEventListener("jwt:member",bottom);
 /* say it when there is no internet, once and quietly */
 const line=()=>{let e=document.querySelector(".off-line");if(navigator.onLine){e?.remove();return}if(!e&&document.body&&!window.opener){e=document.createElement("p");e.className="off-line";e.setAttribute("role","status");e.textContent="No internet. JWT still works.";document.body.append(e);setTimeout(()=>e.remove(),4500)}};addEventListener("offline",line);addEventListener("online",line);addEventListener("load",line);
 /* what is needed without internet is kept by itself, when the page is quiet */
 const ready=()=>{if(window.opener||!get("jwt_me")||["login.html","register.html","app-signin.html","projector-login.html"].includes(here)||document.documentElement.classList.contains("screen-mode")||(()=>{try{return parent!==self}catch{return true}})())return;const go=()=>window.JWTOffline?.auto?.();if(window.JWTOffline)return go();const s=document.createElement("script");s.src=base+"assets/js/jwt-offline.js";s.onload=go;document.head.append(s)};
 const soon=()=>setTimeout(ready,9000);document.readyState==="complete"?soon():addEventListener("load",soon);addEventListener("online",()=>setTimeout(ready,4000));
 /* the small menu on the left of the members' pages */
 {const s=document.createElement("script");s.src=base+"assets/js/jwt-rail.js";document.head.append(s)}
 /* where you were on each page */
 const place=()=>{const s=document.createElement("script");s.src=base+"assets/js/jwt-place.js";document.head.append(s)};if(document.readyState==="complete")place();else addEventListener("load",place);
 /* on a computer the theme button stands beside the others at the top, so it covers nothing and needs no empty space below the page */
 const lift=()=>{const g=document.querySelector(".jwt-nav .jn-gap"),f=document.querySelector("body>.atmos-fab,.jn-old [data-atmosphere]");if(f&&g&&matchMedia("(min-width:1000px)").matches){if(!f.matches(".atmos-fab"))f.innerHTML=ico("palette");f.classList.add("jn","jn-theme");f.title="Theme";f.setAttribute("aria-label","Theme");g.after(f)}};addEventListener("load",()=>{lift();setTimeout(lift,600);setTimeout(lift,2500)});
 /* ---------- a tap on a link answers at once ---------- */
 addEventListener("click",e=>{const a=e.target.closest?.("a[href]");if(!a||e.defaultPrevented||a.target||a.hasAttribute("download")||!a.href.startsWith(base)||a.href.split("#")[0]===location.href.split("#")[0])return;document.documentElement.classList.add("jwt-going")});
 addEventListener("pageshow",()=>document.documentElement.classList.remove("jwt-going"));

 /* ---------- full screen, on a computer or tablet. A browser leaves it when a page opens, so the first tap or key on the next page brings it back ---------- */
 /* a computer starts in full screen by itself, at the first press, because a browser allows it only then. F or Escape leaves it until JWT is opened again */
 const FULL="jwt_full",desktop=()=>matchMedia("(hover:hover) and (pointer:fine)").matches&&here!=="music-director/projector.html",wants=v=>{try{if(v===undefined){const s=sessionStorage.getItem(FULL);return s===null?desktop():s==="1"}sessionStorage.setItem(FULL,v?"1":"0")}catch{return false}};
 function full(){if(!document.fullscreenEnabled||window.JWTAndroid||window.opener||Math.min(screen.width,screen.height)<=600||["login.html","register.html","app-signin.html","projector-login.html"].includes(here)||document.documentElement.classList.contains("screen-mode"))return;
  const root=document.documentElement,host=()=>shell()?.host||document,on=()=>!!host().fullscreenElement,b=btn("button","full","Full screen","jn-full"),theme=document.querySelector(".topbar [data-atmosphere],.bar [data-atmosphere]"),paint=()=>{const t=on()?"Leave full screen (F)":"Full screen (F)";b.innerHTML=ico(on()?"collapse":"full");b.title=t;b.setAttribute("aria-label",t)};
  if(theme){b.className=theme.matches(".rnd")?"jn rnd jn-full":"icon-btn jn-full";theme.before(b)}else{const n=document.querySelector(".jwt-nav");if(!n)return;(n.querySelector("#appLock,.jn-out")?.before(b),b.isConnected)||n.append(b)}
  const enter=()=>host().documentElement.requestFullscreen({navigationUI:"hide"}).catch(()=>{});let shown=on();paint();addEventListener("jwt:full",paint);
  const turn=()=>{if(on()){wants(false);host().exitFullscreen()}else{wants(true);enter()}};b.onclick=turn;
  /* the key F, but never while someone writes */
  addEventListener("keydown",e=>{if((e.key==="f"||e.key==="F")&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest?.("input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]),textarea,select,[contenteditable]:not([contenteditable=false])")){e.preventDefault();e.stopImmediatePropagation();turn()}},true);
  const hint=()=>{try{if(!on()||sessionStorage.jwt_full_told)return;sessionStorage.jwt_full_told="1"}catch{return}const p=document.createElement("p");p.setAttribute("role","status");p.textContent="Press F to leave full screen";p.style.cssText="position:fixed;left:50%;bottom:92px;transform:translateX(-50%);z-index:2147480400;margin:0;padding:12px 20px;border-radius:14px;background:#f7f3e9;color:#14241d;font:600 15.5px/1.4 Inter,system-ui,sans-serif;box-shadow:0 12px 40px #000a";document.body.append(p);setTimeout(()=>p.remove(),4500)};document.addEventListener("fullscreenchange",()=>setTimeout(hint,700));
  /* Escape means the person wants it off; leaving because another page opens does not */
  document.addEventListener("fullscreenchange",()=>{if(shown&&!document.fullscreenElement)setTimeout(()=>{if(!document.fullscreenElement)wants(false)},400);shown=on();paint()});
  if(wants()&&!on()){const again=e=>{if(/^(Escape|f|F|Tab|Shift|Control|Alt|Meta)$/.test(e.key||"")||e.target.closest?.(".jn-full"))return;off();if(wants()&&!on())enter()},off=()=>{removeEventListener("pointerup",again,true);removeEventListener("keydown",again,true)};addEventListener("pointerup",again,true);addEventListener("keydown",again,true)}}

 {const f=document.createElement("script");f.src=base+"assets/js/jwt-find.js";f.async=false;document.head.append(f)}
 /* known members see their page as soon as it is drawn; nobody waits on an empty page */
 const first=()=>{if(here==="index.html"&&!me){let s="1";try{s=sessionStorage.jwt_gate;sessionStorage.jwt_gate="1"}catch{}if(!s)return void location.replace(base+"login.html")}if(lead())document.body.dataset.lead="1";early();
  if(document.body.classList.contains("jwt-auth-pending"))setTimeout(()=>{if(!document.body.classList.contains("jwt-auth-pending"))return;const d=document.createElement("div"),w=window.JWTLang?.now==="sw";d.className="jwt-wait";d.innerHTML='<button type="button">'+(w?"Jaribu tena":"Try again")+'</button><a href="'+base+'login.html">'+(w?"Ingia":"Sign in")+"</a>";d.firstChild.onclick=()=>location.reload();document.documentElement.append(d);new MutationObserver((m,o)=>{if(!document.body.classList.contains("jwt-auth-pending")){d.remove();o.disconnect()}}).observe(document.body,{attributes:true,attributeFilter:["class"]})},12000)};
 document.readyState==="loading"?document.addEventListener("readystatechange",first,{once:true}):first();
 const go=()=>{early();bar();full()};document.readyState==="loading"?addEventListener("DOMContentLoaded",go,{once:true}):go();
})();
/* In the computer view on a phone everything is small, so the way back to the phone view is a large button that is always there */
(()=>{let v="";try{v=localStorage.getItem("jwt_view")}catch{}if(v!=="computer"||!document.documentElement.classList.contains("jwt-wide"))return;const put=()=>{if(document.getElementById("phoneView"))return;const b=document.createElement("button");b.type="button";b.id="phoneView";b.textContent="Back to phone view";b.onclick=()=>{try{localStorage.setItem("jwt_view","phone")}catch{}location.reload()};document.body.append(b);const V=window.visualViewport,fit=()=>{const w=V?V.width:innerWidth,k=Math.max(.5,w/Math.min(screen.width,screen.height));b.style.setProperty("--k",k.toFixed(3));b.style.left=((V?V.pageLeft:scrollX)+w/2)+"px";b.style.top=((V?V.pageTop:scrollY)+(V?V.height:innerHeight)-b.offsetHeight-14*k)+"px"};fit();setTimeout(fit,400);["resize","scroll"].forEach(n=>{addEventListener(n,fit,{passive:true});V?.addEventListener(n,fit,{passive:true})});document.body.classList.add("has-phoneview")};document.body?put():addEventListener("DOMContentLoaded",put)})();
/* Signing out without internet would lock the person out until there is internet again */
addEventListener("click",e=>{if(navigator.onLine||!e.isTrusted&&!e.target.closest)return;const b=e.target.closest?.("#signOut,#jwtSignOut");if(b&&!confirm("There is no internet now. If you sign out, you cannot sign in again until there is internet.\n\nSign out anyway?")){e.preventDefault();e.stopImmediatePropagation()}},true);
/* Contact the Super Admin: on every page, in the menus, and with #contact in the address */
(()=>{const js=[...document.scripts].find(s=>/jwt-nav\.js/.test(s.src));if(!js)return;const base=new URL("../../",js.src).href,here=location.href.split(/[?#]/)[0].slice(base.length)||"index.html",get=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
 if(["login.html","register.html","app-signin.html","projector-login.html"].includes(here)||document.documentElement.classList.contains("screen-mode")||window.opener||/[?&](screen|stage)=1/.test(location.search))return;try{if(parent!==self)return}catch{return}
 let mod=null;const load=()=>mod||=import(base+"assets/js/jwt-help.js").catch(()=>{mod=null}),open=()=>load().then(m=>m?m.openHelp():alert("Connect to the internet once, then open Contact Super Admin."));window.JWTContact=open;
 if(!get("jwt_welcome_any"))try{localStorage.setItem("jwt_welcome_try",(get("jwt_welcome_try")||0)+1)}catch{}
 const boss=()=>get("jwt_me")?.key==="super_admin",dot='<i data-help-dot hidden></i>';
 const put=()=>{if(!get("jwt_me")||here==="support.html")return;const row=document.querySelector(".jwt-nav");if(row&&!row.querySelector(".jn-help")){const b=document.createElement("button");b.type="button";b.className="jn jn-help";b.title=boss()?"Support":"Contact Super Admin";b.setAttribute("aria-label",b.title);b.innerHTML='<svg class="ico" aria-hidden="true"><use href="'+base+'assets/icons/jwt-icons.svg#chat"/></svg>'+dot;b.onclick=open;const g=row.querySelector(".jn-gap");g?g.after(b):row.append(b)}
  if(row&&!row.querySelector(".jn-msg")&&here!=="messages.html"){const b=document.createElement("a");b.className="jn jn-msg";b.href=base+"messages.html";b.title="Messages";b.setAttribute("aria-label","Messages");b.innerHTML='<svg class="ico" aria-hidden="true"><use href="'+base+'assets/icons/jwt-icons.svg#bell"/></svg><i data-msg-dot hidden></i>';const h=row.querySelector(".jn-help"),g=row.querySelector(".jn-gap");(h||g)?(h||g).after(b):row.append(b)}
  const bell=document.getElementById("jwtBell");if(!row&&bell&&!document.querySelector(".jn-help")){const b=document.createElement("button");b.type="button";b.className="icon-btn jn-help";b.title=boss()?"Support":"Contact Super Admin";b.setAttribute("aria-label",b.title);b.innerHTML='<svg class="ico" aria-hidden="true"><use href="'+base+'assets/icons/jwt-icons.svg#chat"/></svg>'+dot;b.onclick=open;bell.before(b)}
  document.querySelectorAll('[href$="support.html"].item span').forEach(e=>{if(boss()&&e.textContent!=="Support")e.textContent="Support"})};
 addEventListener("click",e=>{const a=e.target.closest?.('a[href$="support.html"]');if(a&&!boss()){e.preventDefault();e.stopImmediatePropagation();document.body.classList.remove("drawer-open");open()}},true);
 const start=()=>{put();if(!get("jwt_me"))return;if(get("jwt_share")||location.hash==="#contact")load().then(m=>{if(location.hash==="#contact")m?.openHelp()});else setTimeout(()=>navigator.onLine&&load(),get("jwt_welcome_any")||get("jwt_welcome_try")>4?3000:400)};
 document.readyState==="complete"?start():addEventListener("load",()=>setTimeout(start,50));addEventListener("jwt:member",()=>setTimeout(put,50))})();
