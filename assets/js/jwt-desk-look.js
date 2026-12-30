/* The projector desk in the new look, on a computer: the order, the slides and the church screen fill the desk. Songs, Bible and pictures open over it when they are needed. */
(()=>{
const c=document.getElementById("console"),q=new URLSearchParams(location.search);if(!c||!window.JWTLook?.isNew||q.get("screen")||q.get("stage"))return;c.classList.add("new-desk");
const $=s=>document.querySelector(s),wide=matchMedia("(min-width:1081px)"),T=(e,s)=>window.JWTLang?.now==="sw"?s:e,ico=n=>`<svg class="ico" aria-hidden="true"><use href="../assets/icons/jwt-icons.svg#${n}"/></svg>`;
const add=document.createElement("button");add.type="button";add.id="deskAdd";add.innerHTML=ico("plus")+T("Add song, Bible, file","Ongeza wimbo, Biblia, faili");$(".schedule").append(add);
const shut=document.createElement("button");shut.type="button";shut.id="deskShut";shut.innerHTML=ico("close")+T("Close","Funga");$(".resources nav").append(shut);
const open=v=>{c.classList.toggle("adding",v);add.setAttribute("aria-expanded",String(v))};
add.onclick=()=>{open(true);if($('[data-tab][aria-pressed="true"]')?.dataset.tab==="songs")$("#songSearch").focus()};shut.onclick=()=>{open(false);add.focus()};
document.addEventListener("click",e=>{const t=e.target.closest?.(".resources [data-tab]");if(t||e.target.closest?.("#openFonts"))open(true)});
/* a chosen song, or an item of the order, brings the slides back */
$("#songList").addEventListener("click",e=>{if(!e.target.closest(".plus")&&e.target.closest("button"))setTimeout(()=>{if($("#previewSlides .card"))open(false)},60)});
$("#scheduleList").addEventListener("click",e=>{if(e.target.closest('[data-a="pick"]'))open(false)});
addEventListener("keydown",e=>{if(e.key==="Escape"&&c.classList.contains("adding")&&wide.matches&&!document.querySelector("dialog[open]")){open(false);e.stopPropagation()}},true);
new MutationObserver(()=>{if(!$("#writer").hidden)open(false)}).observe($("#writer"),{attributes:true,attributeFilter:["hidden"]});
/* the message for the singers, always at hand */
const f=document.createElement("form");f.className="desk-msg";f.innerHTML=`<label for="deskMsg">${T("Message only the singers see","Ujumbe wa waimbaji pekee")}</label><div><input id="deskMsg" maxlength="160" autocomplete="off" placeholder="${T("Sing the chorus two times","Imbeni kiitikio mara mbili")}"><button type="submit">${T("Show","Onyesha")}</button></div>`;$(".out").append(f);
f.onsubmit=e=>{e.preventDefault();const v=f.querySelector("input").value.trim(),b=f.querySelector("button");$("#stageText").value=f.dataset.on?"":v;$("#stageSend").click();if(f.dataset.on||!v){delete f.dataset.on;f.querySelector("input").value="";b.textContent=T("Show","Onyesha")}else{f.dataset.on=1;b.textContent=T("Take away","Ondoa")}};
const t=document.createElement("time");t.id="deskClock";$(".bar .now").after(t);const tick=()=>{t.textContent=new Date().toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"})};tick();setInterval(tick,5e3);
/* the slides fill the desk down to the bottom, and the bar above them is dragged: down for a larger screen, up for larger slides. Kept on this computer */
const D=$(".desk"),O=$(".out"),S=$("#previewSlides"),KEY="jwt_desk_split",USUAL=.4,bar=document.createElement("div");bar.id="deskSplit";bar.tabIndex=0;bar.setAttribute("role","separator");bar.setAttribute("aria-orientation","horizontal");bar.setAttribute("aria-label",T("Size of the slides","Ukubwa wa slaidi"));bar.title=T("Drag to make the screen or the slides larger. Press twice for the usual size.","Buruta kukuza skrini au slaidi. Bonyeza mara mbili kurudisha.");c.append(bar);
let part=USUAL;try{const v=parseFloat(localStorage.getItem(KEY));if(v>0&&v<1)part=v}catch{}
const keep=()=>{try{part===USUAL?localStorage.removeItem(KEY):localStorage.setItem(KEY,part.toFixed(3))}catch{}},high=e=>e&&e.offsetParent?e.getBoundingClientRect().height:0,px=(k,v)=>{const t=Math.round(v)+"px";if(c.style.getPropertyValue(k)!==t)c.style.setProperty(k,t)};
const fit=()=>{if(!wide.matches||c.classList.contains("adding"))return;const H=D.clientHeight;if(H<300)return;const head=high(O.querySelector(".col-head")),msg=high(f),side=$(".layers").scrollHeight+high($(".turn"))+8,above=28+head+msg+30,least=Math.min(208,H*.38),most=Math.max(least,H-above-Math.max(side,150));
 const low=Math.min(most,Math.max(least,(!$("#writer").hidden?Math.max(part,.46):part)*H));px("--low",low);bar.setAttribute("aria-valuenow",Math.round(100*low/H));
 const w=O.clientWidth-36-$(".layers").getBoundingClientRect().width-16;px("--mon",Math.max(120,Math.min(H-low-above,w*9/16)));
 const room=low-28-high($("#slidesView .col-head"))-16-34-14;px("--card",Math.max(130,Math.min(room*16/9,S.clientWidth*.6)))};
const to=y=>{const r=D.getBoundingClientRect();part=Math.min(.9,Math.max(.1,(r.bottom-y)/r.height));fit()};
bar.onpointerdown=e=>{if(e.button)return;e.preventDefault();bar.setPointerCapture(e.pointerId);bar.classList.add("held")};bar.onpointermove=e=>{if(bar.classList.contains("held"))to(e.clientY)};bar.onpointerup=bar.onpointercancel=()=>{if(!bar.classList.contains("held"))return;bar.classList.remove("held");part=parseFloat(c.style.getPropertyValue("--low"))/D.clientHeight||part;keep()};
bar.ondblclick=()=>{part=USUAL;fit();keep()};bar.addEventListener("keydown",e=>{const d={ArrowUp:.03,ArrowDown:-.03}[e.key];if(!d)return;e.preventDefault();e.stopPropagation();part=parseFloat(c.style.getPropertyValue("--low"))/D.clientHeight+d;fit();keep()});
const watch=new ResizeObserver(()=>requestAnimationFrame(fit));[D,O,$(".turn"),$("#slidesView .col-head")].forEach(x=>watch.observe(x));wide.addEventListener("change",fit);new MutationObserver(fit).observe(c,{attributes:true,attributeFilter:["class"]});new MutationObserver(fit).observe($("#writer"),{attributes:true,attributeFilter:["hidden"]});fit();
/* the desk itself is what opens. The song list comes only when it is asked for, and never over the live screen */
open(false);
new MutationObserver((m,o)=>{if($("#scheduleList [data-a]")||$("#previewSlides .card")){if(!$(".resources").contains(document.activeElement))open(false);o.disconnect()}}).observe($(".desk"),{childList:true,subtree:true});
})();
