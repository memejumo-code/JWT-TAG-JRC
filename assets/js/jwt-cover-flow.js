/* JWT album view. Covers follow the finger, glide with their own weight and settle on a spring.
   Tapping the front cover lifts it into a full song page; pull down to put it back. */
(function(global){
'use strict';
const base=new URL('../',document.currentScript.src).href,reduce=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
/* artwork and the light it throws on the stage */
const ART=[['emerald','#3f7a5c'],['forest-mist','#7d9c90'],['golden-hour','#c98a3c'],['sunset','#c8775a'],['blue','#3f7da6'],['violet','#7f5aa8'],['rose','#c98b98'],['dark','#3d5680'],['mono','#8b8b88'],['redemption','#b3261e'],['holiness','#c9c0ae'],['spirit','#6f9fbd'],['fire','#d0601c'],['crown','#8c4a92'],['sword','#75889a'],['victory','#c79a72'],['christmas','#3f6488']];
/* covers of the newer themes: shown for the theme itself, never handed to a song */
const EXTRA=[['glory','#c98a3c'],['newsong','#3f9c78'],['living','#2b8f94'],['heavens','#6a5a9a'],['rain','#4d6f8c'],['incense','#a8663a'],['clouds','#c8906a'],['kilimanjaro','#b5705a'],['serengeti','#d0601c'],['zanzibar','#2f9aa8'],['woodland','#5f9a7c'],['palmshore','#d9783c'],['amber','#c8682a'],['kitenge','#b3401e'],['praise','#8a3fb0'],['goldstage','#c98a3c'],['bluestage','#2f8fc0'],['citylights','#b0504a'],['night','#444444'],['slate','#5c6b7c'],['clean','#8fa0aa'],['sand','#b89a70']];
const hash=s=>{let h=2166136261;s=String(s);for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}h^=h>>>13;h=Math.imul(h,0x5bd1e995);return(h^h>>>15)>>>0};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* a title keeps its cover for good, and songs met one after another never share one */
let KEEP={};try{KEEP=JSON.parse(localStorage.getItem('jwt_cover_art')||'{}')}catch{}const recent=[];let saveT;
function pick(title){if(KEEP[title]&&ART.some(a=>a[0]===KEEP[title]))return KEEP[title];let k=hash(title)%ART.length;while(recent.includes(ART[k][0]))k=(k+5)%ART.length;KEEP[title]=ART[k][0];recent.push(ART[k][0]);if(recent.length>5)recent.shift();clearTimeout(saveT);saveT=setTimeout(()=>{try{localStorage.setItem('jwt_cover_art',JSON.stringify(KEEP))}catch{}},400);return KEEP[title]}
function art(title,id){const h=hash(title),k=id==='light'?'mono':id||pick(String(title)),a=ART.find(x=>x[0]===k)||EXTRA.find(x=>x[0]===k)||ART[0];return{url:base+'img/covers/'+a[0]+'.webp',color:a[1],layout:(h>>>8)%4,id:a[0]}}
/* a small square cover for lists */
function coverThumb(title){return'<span class="jwt-thumb" aria-hidden="true" style="background-image:url('+art(title).url+')"></span>'}
const face=(title,meta,id)=>{const a=art(title,id);return'<span class="jwt-cover" data-layout="'+a.layout+'" style="background-image:url('+a.url+')"><span class="jwt-cover__title" style="--len:'+Math.min(40,Math.max(...String(title).split(/\s+/).map(w=>w.length),String(title).length/3.2)).toFixed(1)+'">'+esc(title)+'</span>'+(meta?'<span class="jwt-cover__meta">'+esc(meta)+'</span>':'')+'</span>'};
const buzz=ms=>{try{if(matchMedia('(pointer:coarse)').matches)navigator.vibrate?.(ms)}catch{}};

function createCoverFlow(options){
 const root=options.root;if(!root)throw new Error('JWT Cover Flow requires a root element.');
 let items=Array.isArray(options.items)?options.items.slice():[];
 const artOf=i=>options.getArt?options.getArt(i):'';const titleOf=i=>String(options.getTitle?options.getTitle(i):i?.title||'Untitled'),metaOf=i=>String(options.getMeta?options.getMeta(i):i?.meta||'').split(' · ').map(x=>x.trim()).filter(x=>x&&x!=='BPM').join(', ');
 let pos=Math.max(0,Math.min(Number(options.startIndex)||0,Math.max(0,items.length-1))),target=pos,vel=0,raf=0,last=0,settled=Math.round(pos),drag=null,sheet=null;
 const wrap=document.createElement('div');wrap.className='jwt-coverflow';
 wrap.innerHTML='<div class="jwt-coverflow__stage" role="group" aria-roledescription="carousel" aria-label="Album view"><div class="jwt-coverflow__glow"></div><div class="jwt-coverflow__track"></div></div><div class="jwt-coverflow__caption" aria-live="polite"><strong></strong><span></span></div><div class="jwt-coverflow__controls"><button type="button" aria-label="Previous album">‹</button><input class="jwt-coverflow__scrub" type="range" min="0" step="1" aria-label="Move through the albums"><button type="button" aria-label="Next album">›</button></div>';
 const stage=wrap.querySelector('.jwt-coverflow__stage'),glow=wrap.querySelector('.jwt-coverflow__glow'),track=wrap.querySelector('.jwt-coverflow__track'),[prev,next]=wrap.querySelectorAll('.jwt-coverflow__controls button'),scrub=wrap.querySelector('.jwt-coverflow__scrub'),cap=wrap.querySelector('.jwt-coverflow__caption');
 root.replaceChildren(wrap);const cards=new Map();
 const clamp=v=>Math.max(0,Math.min(items.length-1,v));
 function card(i){const b=document.createElement('button');b.type='button';b.className='jwt-coverflow__card';b.dataset.index=i;const t=titleOf(items[i]);b.setAttribute('aria-label',t);b.innerHTML='<span class="jwt-coverflow__face">'+face(t,'',artOf(items[i]))+'</span><span class="jwt-coverflow__mirror" aria-hidden="true">'+face(t,'',artOf(items[i]))+'</span>';
  b.addEventListener('click',e=>{e.preventDefault();if(drag?.moved||stage.dataset.dragged)return;const k=Number(b.dataset.index);if(k!==Math.round(target)){go(k);return}buzz(12);if(options.onOpen||options.sheet)openSheet(k,b);else options.onSelect?.(items[k],k)});track.append(b);return b}
 function layout(){
  if(!items.length)return;const w=stage.clientWidth||360,size=Math.min(w*.62,300,(stage.clientHeight||380)*.74),gap=size*.46;stage.style.setProperty('--size',size+'px');
  const lo=Math.max(0,Math.floor(pos)-5),hi=Math.min(items.length-1,Math.ceil(pos)+5),keep=new Set();
  for(let i=lo;i<=hi;i++){keep.add(i);let c=cards.get(i);if(!c){c=card(i);cards.set(i,c)}
   const d=i-pos,a=Math.abs(d),near=Math.min(1,a),s=Math.sign(d);
   /* the front cover lifts toward you; the rest lean away like records in a crate */
   const x=s*(near*size*.70+Math.max(0,a-1)*gap),z=-near*size*.62-Math.max(0,a-1)*size*.16,ry=-s*near*52+vel*-1.1*(1-near),lift=(1-near)*-size*.03;
   c.style.transform='translate3d(calc(-50% + '+x.toFixed(1)+'px),'+lift.toFixed(1)+'px,'+z.toFixed(1)+'px) rotateY('+Math.max(-64,Math.min(64,ry)).toFixed(2)+'deg)';
   c.style.zIndex=String(100-Math.round(a*10));c.style.setProperty('--dim',Math.min(.62,near*.34+Math.max(0,a-1)*.12).toFixed(2));c.style.opacity=a>4?Math.max(0,5-a):1;c.tabIndex=i===settled?0:-1;c.setAttribute('aria-current',String(i===settled))}
  for(const[i,c]of cards)if(!keep.has(i)){c.remove();cards.delete(i)}
  const k=Math.round(pos);if(k!==layout.k){layout.k=k;const it=items[k],t=titleOf(it);cap.firstChild.textContent=t;cap.lastChild.textContent=metaOf(it);glow.style.background='radial-gradient(ellipse at 50% 46%,'+art(t,artOf(it)).color+',transparent 66%)';scrub.value=k;scrub.setAttribute('aria-valuetext',t);prev.disabled=k<=0;next.disabled=k>=items.length-1;if(drag)buzz(5)}
 }
 function step(now){raf=0;let left=Math.min(.3,Math.max(.004,(now-last)/1000||.016));last=now;
  if(!drag){/* critically soft spring: quick to leave, gentle to land */while(left>0){const dt=Math.min(.008,left);left-=dt;vel+=((target-pos)*170-vel*21)*dt;pos+=vel*dt}if(Math.abs(target-pos)<.0006&&Math.abs(vel)<.004){pos=target;vel=0;layout();if(settled!==target){settled=target;layout();buzz(8);options.onSelect?.(items[target],target)}return}}
  layout();tick()}
 function tick(){if(!raf){raf=requestAnimationFrame(step)}}
 function go(i,notify=true){if(!items.length)return;target=clamp(i);if(!notify)settled=target;if(reduce()){pos=target;vel=0;const ch=settled!==target;settled=target;layout.k=-1;layout();if(notify&&ch)options.onSelect?.(items[target],target);return}last=performance.now();tick()}
 function reset(){cancelAnimationFrame(raf);raf=0;cards.forEach(c=>c.remove());cards.clear();layout.k=-1;vel=0;target=pos=settled=Math.max(0,Math.min(Math.round(target),items.length-1));track.querySelector('.jwt-coverflow__empty')?.remove();wrap.classList.toggle('is-empty',!items.length);scrub.max=Math.max(0,items.length-1);
  if(!items.length){const e=document.createElement('div');e.className='jwt-coverflow__empty';e.textContent=options.emptyText||'Nothing to display yet.';track.append(e);glow.style.background='none';cap.firstChild.textContent=cap.lastChild.textContent=''}else layout()}

 /* finger, mouse and trackpad */
 stage.addEventListener('pointerdown',e=>{if(!items.length||e.button)return;delete stage.dataset.dragged;drag={id:e.pointerId,x:e.clientX,y:e.clientY,p:pos,t:e.timeStamp,lx:e.clientX,v:0,moved:false,size:parseFloat(stage.style.getPropertyValue('--size'))*.62};});
 stage.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved){if(Math.abs(dx)<7)return;if(Math.abs(dy)>Math.abs(dx)){drag=null;return}drag.moved=true;stage.dataset.dragged=1;try{stage.setPointerCapture(e.pointerId)}catch{}}
  let p=drag.p-dx/drag.size;const end=clamp(p);if(p!==end)p=end+(p-end)*.32;const dt=Math.max(1,e.timeStamp-drag.t);drag.v=.7*drag.v+.3*(-(e.clientX-drag.lx)/drag.size/dt*1000);drag.t=e.timeStamp;drag.lx=e.clientX;pos=p;vel=drag.v*.35;last=performance.now();layout()});
 const release=e=>{if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;if(d.moved){if(e.timeStamp-d.t>90)d.v=0;vel=d.v;go(Math.round(pos+Math.max(-4,Math.min(4,d.v*.20))));setTimeout(()=>delete stage.dataset.dragged,60)}};
 stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);
 let wheel=0;stage.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)<=Math.abs(e.deltaY))return;e.preventDefault();wheel+=e.deltaX;if(Math.abs(wheel)>50){go(Math.round(target)+Math.sign(wheel));wheel=0}},{passive:false});
 prev.onclick=()=>go(Math.round(target)-1);next.onclick=()=>go(Math.round(target)+1);scrub.oninput=()=>go(Number(scrub.value));
 stage.addEventListener('keydown',e=>{const k={ArrowLeft:target-1,ArrowRight:target+1,Home:0,End:items.length-1}[e.key];if(k===undefined)return;e.preventDefault();e.stopPropagation();go(Math.round(k));setTimeout(()=>cards.get(Math.round(target))?.focus({preventScroll:true}),260)});

 /* ---------- the song page ---------- */
 function openSheet(i,from){if(sheet)return;const it=items[i],t=titleOf(it),a=art(t,artOf(it)),info=options.sheet?options.sheet(it):{},lines=String(info.lyrics??it.lyrics??'').split(/\r?\n/).filter((l,k,z)=>l.trim()||z[k-1]?.trim());
  const el=document.createElement('div');el.className='jwt-album';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label',t);el.style.setProperty('--tint',a.color);
  el.innerHTML='<div class="jwt-album__bg" style="background-image:url('+a.url+')"></div><div class="jwt-album__page"><button type="button" class="jwt-album__grip" aria-label="Close song page"><i></i></button><div class="jwt-album__art">'+face(t,'',artOf(it))+'</div><div class="jwt-album__body"><h2>'+esc(t)+'</h2><p class="jwt-album__by">'+esc(info.by||metaOf(it))+'</p>'+(info.facts?.length?'<dl>'+info.facts.map(f=>'<div><dt>'+esc(f[0])+'</dt><dd>'+esc(f[1])+'</dd></div>').join('')+'</dl>':'')+'<div class="jwt-album__acts">'+(options.onOpen?'<button type="button" class="jwt-album__go">'+esc(options.openLabel||'Open')+'</button>':'')+'</div><div class="jwt-album__lyrics">'+(lines.length?lines.map(l=>/^\s*\[.+\]\s*$/.test(l)?'<h3>'+esc(l.replace(/[\[\]]/g,'').trim())+'</h3>':'<p>'+(esc(l)||'&nbsp;')+'</p>').join(''):'<p class="none">'+esc(info.empty||'No words have been added to this song yet.')+'</p>')+'</div></div></div>';
  document.body.append(el);sheet=el;const page=el.querySelector('.jwt-album__page'),big=el.querySelector('.jwt-album__art .jwt-cover'),src=from.querySelector('.jwt-cover'),overflow=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden';
  const ghost=()=>{const s=src.getBoundingClientRect(),b=big.getBoundingClientRect();return'translate('+(s.left+s.width/2-b.left-b.width/2)+'px,'+(s.top+s.height/2-b.top-b.height/2)+'px) scale('+s.width/b.width+')'},SP='cubic-bezier(.2,.9,.24,1)',quick=reduce();
  /* the same cover travels: the crate copy hides while the page copy grows out of its place */
  src.style.visibility='hidden';if(!quick){big.animate([{transform:ghost()},{transform:'none'}],{duration:560,easing:'cubic-bezier(.22,1.18,.32,1)'});el.querySelector('.jwt-album__bg').animate([{opacity:0},{opacity:1}],{duration:380});[...el.querySelector('.jwt-album__body').children].forEach((c,k)=>c.animate([{opacity:0,transform:'translateY(26px)'},{opacity:1,transform:'none'}],{duration:480,delay:110+k*55,easing:SP,fill:'backwards'}))}
  let closing=false;const close=()=>{if(closing)return;closing=true;const end=()=>{el.remove();src.style.visibility='';document.documentElement.style.overflow=overflow;sheet=null;removeEventListener('keydown',key,true);cards.get(settled)?.focus({preventScroll:true})};if(quick)return end();page.scrollTop=0;const now=getComputedStyle(page).transform;page.style.transform='';const g=ghost();el.querySelector('.jwt-album__bg').animate([{opacity:getComputedStyle(el.querySelector('.jwt-album__bg')).opacity},{opacity:0}],{duration:300,fill:'forwards'});el.querySelector('.jwt-album__body').animate([{opacity:1},{opacity:0}],{duration:140,fill:'forwards'});el.querySelector('.jwt-album__grip').style.opacity=0;big.animate([{transform:now==='none'?'none':now},{transform:g}],{duration:400,easing:SP,fill:'forwards'}).onfinish=end};
  const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}else if(e.key==='Tab'){const f=[...el.querySelectorAll('button')],k=f.indexOf(document.activeElement);e.preventDefault();f[(k+(e.shiftKey?-1:1)+f.length)%f.length].focus()}};addEventListener('keydown',key,true);
  const grip=el.querySelector('.jwt-album__grip');grip.onclick=close;grip.focus({preventScroll:true});const goB=el.querySelector('.jwt-album__go');if(goB)goB.onclick=()=>{const q=quick?0:180;close();setTimeout(()=>options.onOpen(it,i),q)};
  /* pull down to close */
  let pull=null;page.addEventListener('touchstart',e=>{pull=page.scrollTop<=0?{y:e.touches[0].clientY,x:e.touches[0].clientX,on:false,t:e.timeStamp}:null},{passive:true});
  page.addEventListener('touchmove',e=>{if(!pull||closing)return;const dy=e.touches[0].clientY-pull.y,dx=e.touches[0].clientX-pull.x;if(!pull.on){if(dy<8||Math.abs(dx)>dy){if(dy<0)pull=null;return}pull.on=true}e.preventDefault();pull.d=dy;const k=Math.min(1,dy/500);page.style.transform='translateY('+dy*.72+'px) scale('+(1-k*.14)+')';el.querySelector('.jwt-album__bg').style.opacity=1-k*.7},{passive:false});
  page.addEventListener('touchend',e=>{if(!pull?.on)return;const d=pull.d,v=d/(e.timeStamp-pull.t);pull=null;if(d>130||v>.7){buzz(8);close()}else{page.animate([{transform:page.style.transform},{transform:'none'}],{duration:420,easing:'cubic-bezier(.2,1.3,.3,1)'});page.style.transform='';el.querySelector('.jwt-album__bg').style.opacity=''}});
 }
 reset();const obs=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>{if(items.length)layout()}):null;obs?.observe(stage);
 return{select(i){go(i,false)},setItems(n){items=Array.isArray(n)?n.slice():[];reset()},getIndex(){return Math.max(0,Math.round(target))},destroy(){obs?.disconnect();cancelAnimationFrame(raf);root.replaceChildren()}};
}
global.JWT=global.JWT||{};Object.assign(global.JWT,{createCoverFlow,coverThumb,coverArt:art});
})(window);
