/* Pages in place of long scrolling, for phones and computers. A long page is divided into short ones with a name, and a long list is turned like a book. */
(()=>{
if(!window.JWTLook?.isNew)return;const start=()=>{
const file=location.pathname.split("/").pop()||"index.html",$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],T=(e,s)=>window.JWTLang?.now==="sw"?s:e,B=document.body,calm=matchMedia("(prefers-reduced-motion:reduce)").matches;
const slide=(e,d)=>{if(!calm&&d&&e?.animate)e.animate([{transform:`translateX(${d*46}px)`,opacity:0},{transform:"none",opacity:1}],{duration:230,easing:"cubic-bezier(.2,.85,.25,1)"})};
const swipe=(el,go)=>{let x=0,y=0,on=false;el.addEventListener("touchstart",e=>{const t=e.touches[0];on=e.touches.length===1&&!e.target.closest("input,select,textarea,[contenteditable],.st-arc");x=t.clientX;y=t.clientY},{passive:true});el.addEventListener("touchend",e=>{if(!on)return;const t=e.changedTouches[0],dx=t.clientX-x,dy=t.clientY-y;if(Math.abs(dx)>70&&Math.abs(dy)<45)go(dx<0?1:-1)},{passive:true})};

/* ---------- 1. a page with names at the top. parts: [key, name, selectors, addresses] ---------- */
function tabs(before,parts){
 if(!before)return;const all=new Map;parts=parts.filter(p=>{const L=p[2].flatMap(s=>$$(s));L.forEach(e=>all.set(e,[...(all.get(e)||[]),p[0]]));return L.length});if(parts.length<2)return;
 const n=document.createElement("nav");n.className="pg-tabs";n.setAttribute("aria-label",T("Parts of this page","Sehemu za ukurasa huu"));n.innerHTML=parts.map(([k,t])=>`<button type="button" data-pg="${k}">${t}</button>`).join("");before.before(n);const key="jwt_pg:"+file;let now="";
 const go=(k,d=0)=>{if(!parts.some(p=>p[0]===k))k=parts[0][0];now=k;B.dataset.page=k;all.forEach((L,e)=>e.classList.toggle("pg-off",!L.includes(k)));n.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.pg===k)));try{sessionStorage.setItem(key,k)}catch{}dispatchEvent(new Event("jwt:pages"));if(d){scrollTo(0,0);all.forEach((L,e)=>L.includes(k)&&slide(e,d))}};
 const at=()=>{const h=location.hash;return h&&parts.find(p=>(p[3]||[]).some(x=>h===x||x.endsWith("=")&&h.startsWith(x)))?.[0]},idx=()=>parts.findIndex(p=>p[0]===now);
 n.onclick=e=>{const b=e.target.closest("[data-pg]");if(b&&b.dataset.pg!==now)go(b.dataset.pg,parts.findIndex(p=>p[0]===b.dataset.pg)>idx()?1:-1)};
 addEventListener("hashchange",()=>{const k=at();if(k)go(k)});let s="";try{s=sessionStorage.getItem(key)}catch{}go(at()||s||parts[0][0]);window.JWTPart=go;B.classList.add("paged")}

/* ---------- 2. a long list, as many as fit the screen ---------- */
function pager(list,{each}={}){
 if(!list||list.dataset.pages)return;list.dataset.pages="1";B.classList.add("paged");const bar=document.createElement("nav");bar.className="pg-bar";bar.hidden=true;bar.setAttribute("aria-label",T("Pages of the list","Kurasa za orodha"));bar.innerHTML=`<button type="button" data-to="-1">${T("Back","Nyuma")}</button><label><span class="pg-say"></span><select aria-label="${T("Go to page","Nenda ukurasa")}"></select></label><button type="button" data-to="1">${T("Next","Mbele")}</button>`;list.after(bar);
 let at=0,P=[],first="",busy=false,due=0;const sel=bar.querySelector("select"),items=()=>[...list.children].filter(e=>!e.hidden&&!e.matches(".pg-tabs,script,style"));
 const show=d=>{busy=true;items().forEach((e,i)=>e.classList.toggle("pg-off",P.length>1&&!(i>=P[at][0]&&i<P[at][1])));bar.hidden=P.length<2;if(P.length>1){bar.querySelector(".pg-say").textContent=T(`${at+1} of ${P.length}`,`${at+1} kati ya ${P.length}`);sel.replaceChildren(...P.map((p,i)=>new Option(each?.()&&items()[p[0]].querySelector("h2,h3")?.textContent.trim()||(i+1)+". "+(items()[p[0]].querySelector("b,h3,strong")?.textContent.trim().slice(0,34)||T("Page","Ukurasa")),i)));sel.value=at;bar.querySelector('[data-to="-1"]').disabled=!at;bar.querySelector('[data-to="1"]').disabled=at===P.length-1}if(d){const y=list.getBoundingClientRect().top;if(y<60)scrollBy(0,y-90);slide(list,d)}setTimeout(()=>{busy=false})};
 const plan=()=>{if(!list.offsetWidth||!list.offsetParent)return;const L=items(),one=L[0]?.textContent||"";if(one!==first){first=one;at=0}busy=true;L.forEach(e=>e.classList.remove("pg-off"));list.classList.add("pg-measure");const top=list.getBoundingClientRect().top+scrollY,foot=$$(".jwt-bar,.member-bar,#jwtBar,nav[data-bar],.bottom-bar").concat($$("body>nav")).filter(e=>getComputedStyle(e).position==="fixed"&&e.offsetWidth>innerWidth*.8&&e.getBoundingClientRect().bottom>innerHeight-30).reduce((n,e)=>Math.max(n,e.offsetHeight),0),room=Math.max(innerHeight-top-foot-96,innerHeight*.4);P=[];let a=0,y0=null;const base=list.getBoundingClientRect().top;
  L.forEach((e,i)=>{const r=e.getBoundingClientRect();if(y0===null)y0=r.top;if(i>a&&(each?.()||r.bottom-y0>room&&r.top>y0+2)){P.push([a,i]);a=i;y0=r.top}});if(L.length)P.push([a,L.length]);list.classList.remove("pg-measure");at=Math.min(at,Math.max(0,P.length-1));show(0)};
 const soon=()=>{if(busy)return;clearTimeout(due);due=setTimeout(plan,40)};const turn=d=>{const n=at+d;if(n<0||n>=P.length)return;at=n;show(d)};
 bar.onclick=e=>{const b=e.target.closest("[data-to]");if(b)turn(+b.dataset.to)};sel.onchange=()=>{const n=+sel.value,d=n>at?1:-1;at=n;show(d)};swipe(list,turn);
 new MutationObserver(soon).observe(list,{childList:true});new ResizeObserver(soon).observe(list.parentElement);["resize","jwt:pages","jwt:full","load"].forEach(n=>addEventListener(n,soon));plan();[500,1500,3000].forEach(t=>setTimeout(soon,t));
 list.pageTo=e=>{const i=items().indexOf(e),n=P.findIndex(p=>i>=p[0]&&i<p[1]);if(n>=0&&n!==at){at=n;show(0)}}}

/* ---------- 3. which pages ---------- */
const W={
 "super-admin.html"(){const S=[...document.querySelectorAll("main>section.panel")],id=(e,n)=>{if(e)e.dataset.part=n};id(S[0],"ask");id(S[1],"ver");id(S[2],"all");id(S[3],"log");
  tabs($(".stats"),[["people",T("People","Watu"),['[data-part=all]',".stats"],["#p=","#people"]],["ask",T("Requests","Maombi"),['[data-part=ask]'],["#requests"]],["ver",T("App updates","Masasisho"),['[data-part=ver]'],["#versions"]],["log",T("Activity","Matukio"),['[data-part=log]']],["go",T("Other pages","Kurasa nyingine"),[".sa-tiles"]]]);pager($("#people"));pager($("#auditList"))},
 "members.html"(){const S=[...document.querySelectorAll("main>section.panel")];S.forEach((e,i)=>e.dataset.part=i);tabs(S[0],[["new",T("Waiting","Wanaosubiri"),["[data-part='0']","[data-part='1']"],["#requests"]],["all",T("Active members","Wanachama hai"),["[data-part='2']"],["#p="]]]);pager($("#pendingList"));pager($("#activeList"))},
 "teacher-management.html"(){pager($("#members"));pager($("#admins"))},
 "studio.html"(){tabs($(".hero"),[["today",T("Today","Leo"),[".hero",".md-member-alert"]],["tools",T("All tools","Zana zote"),["#home>.shelf"]]])},
 "teacher-workspace.html"(){["people","roll","songs","know","lessons","groups","later"].forEach(i=>pager(document.getElementById(i)))},"media.html"(){["news","problems"].forEach(i=>pager(document.getElementById(i)))},"overseers.html"(){["leaders","members","prayers"].forEach(i=>pager(document.getElementById(i)))},"leaders.html"(){["roll","book","tasks","meets","media"].forEach(i=>pager(document.getElementById(i)))},
 "audit.html"(){pager($("#records"))},"song-library.html"(){pager($("#list"))},"guide.html"(){pager($("#topics"),{each:()=>innerWidth>760})},
 "song-proposals.html"(){["listReview","listReady","alerts","listDone","listMine"].forEach(i=>pager(document.getElementById(i)))},
 "offline.html"(){tabs($("main>.lead"),[["now",T("This device","Kifaa hiki"),["main>.lead","main>.ready"]],["what",T("What works where","Nini kinafanya kazi wapi"),["main>.tt","main>table"]]])},
 "member-dashboard.html"(){B.classList.add("paged");pager($("#songList"));$("#homePages")?.addEventListener("click",()=>dispatchEvent(new Event("jwt:pages")))},
 "index.html"(){if(!$("#home"))return;const wait=setInterval(()=>{if(!$(".today"))return;clearInterval(wait);tabs($(".today"),[["today",T("Today","Leo"),[".today",".today>header","#tdWait",".td-main","#tdNext","#tdNew","#tdLog"]],["team",T("The team","Timu"),[".today",".td-main",".td-stage","#tdCard"]],["doors",T("All pages","Kurasa zote"),["#home>.shelf"]]])},60);setTimeout(()=>clearInterval(wait),2e4)}};
if(file==="song-book.html")pager($("#list"));W[file]?.()};
document.readyState==="loading"?document.addEventListener("readystatechange",start,{once:true}):start();
})();
