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
/* the desk itself is what opens. The song list comes only when it is asked for, and never over the live screen */
open(false);
new MutationObserver((m,o)=>{if($("#scheduleList [data-a]")||$("#previewSlides .card")){if(!$(".resources").contains(document.activeElement))open(false);o.disconnect()}}).observe($(".desk"),{childList:true,subtree:true});
})();
