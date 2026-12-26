/* Quiet touch for every JWT page. A button only dims while it is held; it darkens as an icon does on a Mac,
   nothing shakes, and a finger that is scrolling presses nothing. */
(()=>{
 const PRESS="button,a.door,a.tool,a.tile,a.btn,.btn,.icon-btn,.rnd,summary,.track .art,.side a.item",SKIP=".piano,.jwt-coverflow__stage,.jwt-drum-grid,.slides,#screen,.wave,.jwt-album__grip,[disabled]";
 let el=null,wait=0,x=0,y=0;
 const up=()=>{clearTimeout(wait);if(el)el.classList.remove("is-down");el=null};
 addEventListener("pointerdown",e=>{up();if(e.button||!(e.target instanceof Element))return;const b=e.target.closest(PRESS);if(!b||b.closest(SKIP))return;x=e.clientX;y=e.clientY;wait=setTimeout(()=>{el=b;b.classList.add("is-down")},e.pointerType==="touch"?70:0)},{passive:true});
 addEventListener("pointermove",e=>{if(Math.hypot(e.clientX-x,e.clientY-y)>8)up()},{passive:true});
 /* a quick tap is seen too */
 addEventListener("click",e=>{const b=e.target instanceof Element&&e.target.closest(PRESS);if(!b||b.closest(SKIP))return;b.classList.add("is-down");setTimeout(()=>b.classList.remove("is-down"),110)},{passive:true,capture:true});
 ["pointerup","pointercancel","blur","pagehide"].forEach(n=>addEventListener(n,up,{passive:true}));addEventListener("scroll",up,{passive:true,capture:true});
})();
/* Windows and pages inside a page open out of the pressed button and go back into it */
(()=>{if(matchMedia("(prefers-reduced-motion:reduce)").matches)return;const D=HTMLDialogElement.prototype,show=D.showModal;
 D.showModal=function(){const p=window.JWTPressed;if(p&&!this.open){this.style.setProperty("--mx",Math.round(p.x-innerWidth/2)+"px");this.style.setProperty("--my",Math.round(p.y-innerHeight/2)+"px")}return show.apply(this,arguments)};
 const seen=()=>[...document.querySelectorAll("main>section,.view")].filter(x=>x.offsetWidth&&x.offsetHeight);
 addEventListener("click",e=>{if(!e.isTrusted||!(e.target instanceof Element)||!e.target.closest("button,a,.tile,.door"))return;const was=new Set(seen());requestAnimationFrame(()=>{const now=seen(),add=now.filter(x=>!was.has(x)),gone=[...was].some(x=>!x.offsetWidth),p=window.JWTPressed;if(add.length!==1||!gone||!p)return;const r=add[0].getBoundingClientRect();add[0].animate([{transform:"scale(.08)",opacity:0,transformOrigin:(p.x-r.left)+"px "+(p.y-r.top)+"px"},{opacity:1,offset:.4},{transform:"none",opacity:1,transformOrigin:(p.x-r.left)+"px "+(p.y-r.top)+"px"}],{duration:300,easing:"cubic-bezier(.2,.85,.25,1)"})})},true)})();
/* A tap that comes before the page has finished loading is kept and done as soon as the page is ready,
   so no button stays silent on a slow phone or a slow line. */
(()=>{let ready=document.readyState==="complete",kept=null,stirred=0;if(ready)return;
 const mark=(b,on)=>{b.classList.toggle("is-wait",on);on?b.setAttribute("aria-busy","true"):b.removeAttribute("aria-busy")};
 const obs=new MutationObserver(L=>{if(L.some(m=>!(m.type==="attributes"&&/is-down|is-wait/.test((m.target.className?.baseVal??m.target.className)+(m.oldValue||"")))))stirred=performance.now()});
 addEventListener("click",e=>{if(ready||!e.isTrusted||!(e.target instanceof Element))return;const b=e.target.closest("button,[role=button]");if(!b||b.disabled||b.type==="submit"&&b.form||b.closest("summary,.jwt-nav,.me-bar"))return;const t=performance.now(),d=document.querySelectorAll("dialog[open]").length;if(document.body)obs.observe(document.body,{subtree:true,childList:true,attributes:true,attributeOldValue:true,attributeFilter:["class","hidden","aria-pressed","aria-expanded","open","style"]});
  setTimeout(()=>{obs.disconnect();if(ready||stirred>=t||e.defaultPrevented||document.querySelectorAll("dialog[open]").length!==d)return;if(kept)mark(kept,false);kept=b;mark(b,true)},90)},true);
 const go=()=>{if(ready)return;ready=true;const b=kept;kept=null;if(b){mark(b,false);if(b.isConnected&&!b.disabled&&b.offsetParent)b.click()}};
 document.addEventListener("DOMContentLoaded",()=>setTimeout(go,60));addEventListener("load",go)})();
