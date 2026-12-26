/* The way back leads to where you were: the section, the chosen tab, the place on the page and, inside Home and the Studio, the section before this one. */
(()=>{
 if(window.opener)return;const path=location.pathname,big=matchMedia("(min-width:1000px)"),read=()=>{try{return JSON.parse(sessionStorage.getItem("jwt_place")||"{}")}catch{return{}}};
 const framed=(()=>{try{return parent!==self&&!!parent.JWTShell}catch{return false}})(),SEC=window.openSection?"openSection":typeof window.show==="function"&&document.querySelector("nav button[data-page]")?"show":"";
 const groups=()=>[...document.querySelectorAll("nav:not(.side,.jwt-nav,.fit-bar),[role=tablist],.help-roles")],lit=b=>b.getAttribute("aria-pressed")==="true"||b.getAttribute("aria-selected")==="true";
 let sec=SEC?"home":"",stack=[],arrow=null;const start=SEC&&(document.querySelector("nav.side button.active")?.dataset),FIRST=start?.section||start?.page||"home";sec=FIRST;
 const paint=()=>{if(arrow)arrow.hidden=!stack.length};
 if(SEC){const real=window[SEC];window[SEC]=function(id,...a){if(id!==sec&&document.getElementById(id)){stack.push({id:sec,y:scrollY});if(stack.length>30)stack.shift();if(!framed)history.pushState({jwtSec:stack.length},"");sec=id}const x=real.call(this,id,...a);paint();return x};
  const pop=()=>{const p=stack.pop();if(!p)return false;sec=p.id;real.call(window,p.id);paint();requestAnimationFrame(()=>scrollTo({top:p.y,behavior:"instant"}));return true};
  addEventListener("popstate",()=>{if(stack.length)pop()});const old=window.JWTPageBack;window.JWTPageBack=()=>{if(old?.())return true;if(!stack.length)return false;if(framed)return pop();history.back();return true};
  /* the same back arrow as on the other pages, shown while there is a section to go back to */
  const bar=document.querySelector(".topbar");if(bar){arrow=document.createElement("button");arrow.type="button";arrow.className="icon-btn sec-back";arrow.setAttribute("aria-label","Back");arrow.title="Back";arrow.innerHTML='<svg class="ico" aria-hidden="true"><use href="'+(path.includes("/music-director/")?"../":"")+'assets/icons/jwt-icons.svg#back"/></svg>';arrow.onclick=()=>window.JWTPageBack();bar.prepend(arrow);paint()}}
 /* a page that is only a little too tall is drawn closer together, so it does not scroll for nothing */
 let st=0;const snug=()=>{const b=document.body,r=document.documentElement;if(!big.matches||r.classList.contains("jwt-fit")||b.matches(".music,.jwt-auth-pending"))return;b.classList.remove("snug");const o=r.scrollHeight-innerHeight;if(o>1&&o<=110){b.classList.add("snug");if(r.scrollHeight-innerHeight>1)b.classList.remove("snug")}};
 const soon=()=>{clearTimeout(st);st=setTimeout(snug,200)};addEventListener("resize",soon);soon();[900,2500].forEach(t=>setTimeout(snug,t));
 const keep=()=>{const P=read();P[path]={y:Math.round(scrollY),sec,tabs:groups().map(g=>[...g.querySelectorAll("button,[role=tab]")].findIndex(lit)),t:Date.now()};try{sessionStorage.setItem("jwt_place",JSON.stringify(P))}catch{}};
 addEventListener("pagehide",keep);
 const nav=performance.getEntriesByType("navigation")[0]?.type;let due=nav==="back_forward";try{if(sessionStorage.jwt_return===path){due=true;delete sessionStorage.jwt_return}}catch{}
 const was=read()[path];if(!due||!was||Date.now()-was.t>36e5||location.hash)return;
 let mine=true;["wheel","touchstart","keydown","pointerdown"].forEach(n=>addEventListener(n,()=>mine=false,{once:true,passive:true}));
 const ready=()=>!document.body.matches(".jwt-auth-pending"),t0=Date.now();let done=false;(function go(){if(!mine||Date.now()-t0>9000)return;if(!ready())return setTimeout(go,120);
  if(!done){done=true;if(SEC&&was.sec&&was.sec!==FIRST&&document.getElementById(was.sec))window[SEC](was.sec);groups().forEach((g,i)=>{const b=[...g.querySelectorAll("button,[role=tab]")][was.tabs?.[i]??-1];if(b&&!lit(b)&&!b.matches(".needs"))b.click()})}
  if(document.documentElement.classList.contains("jwt-fit"))return;if(document.documentElement.scrollHeight-innerHeight>=was.y-4){scrollTo({top:was.y,behavior:"instant"});if(Date.now()-t0>1500)return}setTimeout(go,180)})();
})();
