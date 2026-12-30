/* The projector desk in the new look, on a computer. Left: the order and the settings. Centre: the wall, always free for writing. Right: the church screen with its controls. Below: what the menu opens beside the slides, in a row that is made higher or lower with the gold line, and the menu bar. */
(()=>{
const c=document.getElementById("console"),q=new URLSearchParams(location.search);if(!c||!window.JWTLook?.isNew||q.get("screen")||q.get("stage"))return;c.classList.add("new-desk");
const $=s=>document.querySelector(s),wide=matchMedia("(min-width:1081px)"),T=(e,s)=>window.JWTLang?.now==="sw"?s:e,ico=n=>`<svg class="ico" aria-hidden="true"><use href="../assets/icons/jwt-icons.svg#${n}"/></svg>`,make=(t,o)=>Object.assign(document.createElement(t),o);
const D=$(".desk"),O=$(".out"),W=$("#writer");
/* the message for the singers, always at hand */
const f=make("form",{className:"desk-msg",innerHTML:`<input id="deskMsg" maxlength="160" autocomplete="off" aria-label="${T("Message only the singers see","Ujumbe wa waimbaji pekee")}" placeholder="${T("Message only the singers see","Ujumbe wa waimbaji pekee")}"><button type="submit">${T("Show","Onyesha")}</button>`});O.append(f);
f.onsubmit=e=>{e.preventDefault();const v=f.querySelector("input").value.trim(),b=f.querySelector("button");$("#stageText").value=f.dataset.on?"":v;$("#stageSend").click();if(f.dataset.on||!v){delete f.dataset.on;f.querySelector("input").value="";b.textContent=T("Show","Onyesha")}else{f.dataset.on=1;b.textContent=T("Take away","Ondoa")}};
const t=make("time",{id:"deskClock"});$(".bar .now").after(t);const tick=()=>{t.textContent=new Date().toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"})};tick();setInterval(tick,5e3);

/* ---------- the menu bar at the bottom, and the settings on the left ---------- */
const MENU=[["write","edit",T("Write","Andika")],["songs","music",T("Songs","Nyimbo")],["bible","bible",T("Bible","Biblia")],["media","image",T("Pictures","Picha")],["docs","notes",T("Documents","Faili")],["teach","teacher",T("Bible school","Shule ya Biblia")],["packs","download",T("Hymns","Tenzi")],["text","bell",T("Messages","Matangazo")],["urgent","alert",T("Urgent","Haraka")]];
const SET=[["theme","palette",T("Themes","Mandhari")],["look","type",T("Fonts and size","Herufi na ukubwa")],["back","image",T("Background","Picha ya nyuma")],["screens","screen",T("Computer and projector","Kompyuta na projekta")],["stage","voice",T("Screen for singers","Skrini ya waimbaji")],["more","tools",T("More features","Zana zaidi")]];
const SHORT={theme:T("Themes","Mandhari"),look:T("Fonts","Herufi"),back:T("Background","Picha"),screens:T("Projector","Projekta"),stage:T("Singers","Waimbaji"),more:T("More","Zaidi")};const btn=([k,i,n])=>`<button type="button" data-w="${k}" title="${n}">${ico(i)}<span data-s="${SHORT[k]||n}">${n}</span></button>`;
const menu=make("nav",{id:"deskMenu",innerHTML:MENU.map(btn).join("")});menu.setAttribute("aria-label",T("What to open","Fungua nini"));D.append(menu);
const set=make("div",{id:"deskSet",innerHTML:`<h2>${T("Settings","Mipangilio")}</h2>`+SET.map(btn).join("")});$(".schedule").append(set);
const teach=make("div",{id:"teach",className:"wall-page"}),more=make("div",{id:"features",className:"wall-page"});const urgent=make("div",{id:"urgent",className:"wall-page"});D.append(teach,more,urgent);
const HEAD={songs:T("Songs","Nyimbo"),bible:T("Bible","Biblia"),media:T("Pictures","Picha"),docs:T("Documents","Faili"),packs:T("Hymns and Bibles","Tenzi na Biblia"),text:T("Messages and countdown","Matangazo na saa"),look:T("Fonts and size","Herufi na ukubwa")};
const head=make("div",{id:"wallHead",innerHTML:`<h2></h2><button type="button" class="btn small" data-w="write">${T("Close","Funga")}</button>`});$(".resources").prepend(head);
let wall="";
const go=(k,quiet)=>{if(k==="theme")return $("[data-atmosphere]")?.click();if(k==="screens")return window.JWTDesk?.screens();if(k==="stage")return $("#openStage").click();
 const back=k==="back";if(back)k="media";wall=k;c.dataset.wall=k;if(HEAD[k]){head.firstElementChild.textContent=back?T("Background","Picha ya nyuma"):HEAD[k];if(!quiet&&document.querySelector(`[data-tab="${k}"]`)?.getAttribute("aria-pressed")!=="true"||k==="bible"||k==="docs"||k==="packs"){inside=true;$(`[data-tab="${k}"]`).click();inside=false}}
 for(const b of document.querySelectorAll("#deskMenu [data-w],#deskSet [data-w]"))b.setAttribute("aria-pressed",String(b.dataset.w===(back?"back":k)));
 if(k==="media"){back?delete c.dataset.own:c.dataset.own="1";$("#tab-media").scrollTop=0}
 if(k==="write"&&W.hidden&&!$("#wText").value&&!$("#wTitle").value)draft();fit();dispatchEvent(new CustomEvent("jwt:wall",{detail:k}));
 if(!quiet&&wide.matches)({songs:$("#songSearch"),bible:$("#bibleRef"),write:$("#wText"),urgent:$("#tickText")})[k]?.focus({preventScroll:true})};
window.JWTWall={go,get now(){return wall},get wide(){return wide.matches}};let inside=false;const draft=()=>{$("#writeSong").click();document.activeElement?.blur()};
c.addEventListener("click",e=>{const b=e.target.closest("[data-w]");if(b)go(b.dataset.w===(document.querySelector("#tab-media:not([hidden])")&&wall==="media"&&!c.dataset.own?"back":wall)&&b.dataset.w!=="write"?"write":b.dataset.w)});
/* the other parts of the desk open a page of the wall in their own way */
document.addEventListener("click",e=>{const b=e.target.closest?.("[data-tab]");if(b&&!inside&&wall!==b.dataset.tab)setTimeout(()=>go(b.dataset.tab,1));else if(e.target.closest?.("#openFonts"))setTimeout(()=>go("look",1))});
/* files dropped on the desk open their page */
D.addEventListener("drop",()=>setTimeout(()=>{const n=$('[data-tab][aria-pressed="true"]')?.dataset.tab;if(n&&wall!==n)go(n,1)},30));
$("#wText").placeholder=T("Write here. An announcement, a prayer, a verse or a song.\n\nLeave an empty line, and a new slide begins. Then press Show now.\n\nWith a title it is kept as a song. Without a title it is only shown.","Andika hapa. Tangazo, sala, mstari au wimbo.\n\nAcha mstari mtupu, slaidi mpya inaanza. Kisha bonyeza Show now.\n\nUkiweka jina, unabaki kama wimbo. Bila jina unaonyeshwa tu.");
$("#wTitle").placeholder=T("Title, only when you want to keep it","Jina, ukitaka kuuhifadhi");
$("#writer .col-head h2").textContent=T("Write","Andika");const clear=make("button",{type:"button",id:"wClear",className:"btn small",textContent:T("Clear the wall","Futa ukuta")});$("#wClose").before(clear);
clear.onclick=()=>{const V=[$("#wTitle"),$("#wAuthor"),$("#wText")],was=V.map(x=>x.value);if(!was.some(Boolean))return;const put=L=>{V.forEach((x,i)=>x.value=L[i]);V[2].dispatchEvent(new Event("input",{bubbles:true}))};put(["","",""]);const say=$("#wSay");say.innerHTML=`<button type="button" class="btn small">${T("Bring the words back","Rudisha maneno")}</button>`;say.firstChild.onclick=()=>{put(was);say.textContent=""};V[2].focus()};

/* ---------- sizes. The church screen is as large as its place allows, the slides fill their row. The gold bar is dragged ---------- */
const KEY="jwt_desk_split",bar=make("div",{id:"deskSplit",tabIndex:0,title:T("Drag up for larger slides, down for a larger screen. Press twice for the usual size.","Buruta juu kukuza slaidi, chini kukuza skrini. Bonyeza mara mbili kurudisha.")});for(const[k,v]of[["role","separator"],["aria-orientation","horizontal"],["aria-label",T("Size of the slides","Ukubwa wa slaidi")]])bar.setAttribute(k,v);D.append(bar);
/* two heights are kept: with the slides alone, and with a page of the menu open */
const P={};for(const k of["","_open"])try{P[k]=parseFloat(localStorage.getItem(KEY+k))||0}catch{P[k]=0}const open=()=>wall&&wall!=="write"?"_open":"";
const keep=()=>{const k=open();try{P[k]?localStorage.setItem(KEY+k,P[k].toFixed(3)):localStorage.removeItem(KEY+k)}catch{}},high=e=>e&&e.offsetParent?e.offsetHeight:0,px=(k,v)=>{const s=Math.round(v)+"px";if(c.style.getPropertyValue(k)!==s){c.style.setProperty(k,s);document.body.style.setProperty(k,s)}};let row=0,most=0,least=0;
const fit=()=>{if(!wide.matches)return;const all=D.clientHeight,low=all<690;c.classList.toggle("low",low);const H=all-menu.offsetHeight;if(H<240)return;
 const side=high(O.querySelector(".col-head"))+high($(".layers"))+high($(".turn"))+high(f)+(low?3*7+16:4*9+24);const op=open(),part=P[op];least=op?low?150:178:low?128:150;most=Math.max(least,H-side-(op?low?96:112:130));row=Math.min(most,Math.max(least,part?part*H:op?H*(low?.43:.37):low?172:Math.min(260,H*.29)));px("--row",row);
 const top=H-row,w=c.clientWidth,left=low?204:216,want=(top-side)*16/9+32,right=Math.min(Math.max(352,want),Math.min(700,(w-left)*.5));px("--right",right);px("--mon",Math.max(op&&low?84:110,Math.min(top-side,(right-32)*9/16)));
 c.classList.toggle("tight",top<(low?345:372));pair();px("--card",Math.max(112,(row-high($("#slidesView .col-head"))-(low?52:62))*16/9))};
/* the slides stand beside the opened page only when something is chosen */
const pair=()=>{const on=!$("#previewSlides>.none")||!!document.querySelector("#earCard:not([hidden])");if(on===("pair" in c.dataset))return;on?c.dataset.pair="1":delete c.dataset.pair;c.style.setProperty("--pan",on?"66%":"100%")};new MutationObserver(pair).observe($("#previewSlides"),{childList:true});addEventListener("jwt:card",pair);
/* the wheel of the mouse moves these rows sideways */
for(const id of["songList","bibleList","docList","packList","previewSlides"]){const e=document.getElementById(id);e.addEventListener("wheel",v=>{if(!wide.matches||v.ctrlKey||Math.abs(v.deltaY)<=Math.abs(v.deltaX)||e.scrollWidth<=e.clientWidth+2)return;const n=v.target.closest("#bibleList button");if(n&&n.scrollHeight>n.clientHeight+2&&(v.deltaY>0?n.scrollTop+n.clientHeight<n.scrollHeight-1:n.scrollTop>0))return;v.preventDefault();e.scrollLeft+=v.deltaY},{passive:false})}
const to=y=>{const r=D.getBoundingClientRect(),H=r.height-menu.offsetHeight;P[open()]=Math.min(most,Math.max(least,r.bottom-menu.offsetHeight-y))/H;fit()};
bar.onpointerdown=e=>{if(e.button)return;e.preventDefault();bar.setPointerCapture(e.pointerId);bar.classList.add("held")};bar.onpointermove=e=>{if(bar.classList.contains("held"))to(e.clientY)};bar.onpointerup=bar.onpointercancel=()=>{if(bar.classList.contains("held")){bar.classList.remove("held");keep()}};
bar.ondblclick=()=>{P[open()]=0;fit();keep()};bar.onkeydown=e=>{const d={ArrowUp:14,ArrowDown:-14}[e.key];if(!d)return;e.preventDefault();e.stopPropagation();P[open()]=Math.min(most,Math.max(least,row+d))/(D.clientHeight-menu.offsetHeight);fit();keep()};
const watch=new ResizeObserver(()=>requestAnimationFrame(fit));[D,$(".turn"),$(".layers"),$("#slidesView .col-head")].forEach(x=>watch.observe(x));wide.addEventListener("change",fit);
/* on a phone the lists stand below the desk, on a computer they are pages of the wall */
const R=$(".resources"),begin=()=>{if(wide.matches!==(R.parentNode===D))(wide.matches?D:c).append(R);if(wide.matches){if(!wall)go("write",1);c.classList.remove("simple")}else if(wall){wall="";delete c.dataset.wall;$("#wClose").click()}fit()};wide.addEventListener("change",begin);begin();import("./jwt-desk-tools.js").then(m=>m.tools({teach,more,go,T,ico,make})).catch(e=>console.error(e));
})();
