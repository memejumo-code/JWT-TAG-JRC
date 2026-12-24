/* Quiet touch for every JWT page. A button only dims while it is held; nothing is drawn over the page,
   nothing shakes, and a finger that is scrolling presses nothing. */
(()=>{
 const PRESS="button,a.door,a.tool,a.tile,a.btn,.btn,.icon-btn,.rnd,summary,.track .art,.side a.item",SKIP=".piano,.jwt-coverflow__stage,.jwt-drum-grid,.slides,#screen,.wave,.jwt-album__grip,[disabled]";
 let el=null,wait=0,x=0,y=0;
 const up=()=>{clearTimeout(wait);if(el)el.classList.remove("is-down");el=null};
 addEventListener("pointerdown",e=>{up();if(e.button||!(e.target instanceof Element))return;const b=e.target.closest(PRESS);if(!b||b.closest(SKIP))return;x=e.clientX;y=e.clientY;wait=setTimeout(()=>{el=b;b.classList.add("is-down")},e.pointerType==="touch"?70:0)},{passive:true});
 addEventListener("pointermove",e=>{if(Math.hypot(e.clientX-x,e.clientY-y)>8)up()},{passive:true});
 ["pointerup","pointercancel","blur","pagehide"].forEach(n=>addEventListener(n,up,{passive:true}));addEventListener("scroll",up,{passive:true,capture:true});
})();
