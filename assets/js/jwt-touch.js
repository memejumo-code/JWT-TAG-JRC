/* Touch feel for every JWT page: press, light under the finger, soft tick on Android, sections that rise in. */
(()=>{
 const reduce=matchMedia("(prefers-reduced-motion:reduce)"),coarse=matchMedia("(pointer:coarse)"),
  PRESS="button,a.door,a.tool,a.tile,a.btn,.btn,.icon-btn,.rnd,summary,.track .art,.side a.item",
  SKIP=".piano,.jwt-coverflow__stage,.jwt-drum-grid,.slides,#screen,.wave,.jwt-album__grip,[disabled]";
 let down=null,sx=0,sy=0;
 const up=()=>{if(!down)return;const d=down;down=null;d.classList.remove("is-down");setTimeout(()=>{if(d!==down)d.classList.remove("jwt-press")},460)};
 function shine(el,x,y){const r=el.getBoundingClientRect();if(r.width*r.height>innerWidth*innerHeight*.5)return;const s=document.createElement("span"),i=document.createElement("i"),far=Math.hypot(Math.max(x-r.left,r.right-x),Math.max(y-r.top,r.bottom-y)),cs=getComputedStyle(el);
  s.className="jwt-shine";s.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:${cs.borderRadius}`;const gold=getComputedStyle(document.body).getPropertyValue("--gold").trim(),probe=document.createElement("i");probe.style.color=gold;document.body.append(probe);if(getComputedStyle(probe).color===cs.backgroundColor)s.style.setProperty("--shine","#fff");probe.remove();
  i.style.cssText=`left:${x-r.left}px;top:${y-r.top}px;--d:${far*2.3}px`;s.append(i);(el.closest("dialog")||document.body).append(s);i.onanimationend=()=>s.remove();setTimeout(()=>s.remove(),1000)}
 addEventListener("pointerdown",e=>{if(e.button||!(e.target instanceof Element))return;const el=e.target.closest(PRESS);if(!el||el.closest(SKIP))return;up();sx=e.clientX;sy=e.clientY;if(!reduce.matches){const r=el.getBoundingClientRect();
   /* large cards move less than small buttons, so both travel the same few pixels */
   el.style.setProperty("--press",Math.max(.92,1-7/Math.max(r.width,60)).toFixed(4));el.classList.add("jwt-press");void el.offsetWidth;el.classList.add("is-down");down=el;shine(el,sx,sy)}},{passive:true});
 addEventListener("pointermove",e=>{if(down&&Math.hypot(e.clientX-sx,e.clientY-sy)>12)up()},{passive:true});
 ["pointerup","pointercancel","blur","pagehide"].forEach(n=>addEventListener(n,up,{passive:true}));
 addEventListener("click",e=>{if(coarse.matches&&!reduce.matches&&e.target instanceof Element&&e.target.closest(PRESS)&&!e.target.closest(SKIP))try{navigator.vibrate?.(7)}catch{}},{passive:true});
 /* a section opened inside a page rises in the same way a new page does */
 if(!reduce.matches){const seen=new WeakMap(),watch=n=>{const on=n.offsetParent!==null&&!n.hidden;if(on&&seen.get(n)===false){n.classList.remove("jwt-enter");void n.offsetWidth;n.classList.add("jwt-enter");n.addEventListener("animationend",()=>n.classList.remove("jwt-enter"),{once:true})}seen.set(n,on)},S=[...document.querySelectorAll("main>section,main>.page,.view,.tab,#jwtPianoLyrics>*")];S.forEach(n=>seen.set(n,n.offsetParent!==null));const mo=new MutationObserver(r=>new Set(r.map(x=>x.target)).forEach(watch));S.forEach(n=>mo.observe(n,{attributes:true,attributeFilter:["class","hidden"]}))}
})();
