/* JWT Cover Flow — shared, dependency-free carousel */
(function(global){
'use strict';
function createCoverFlow(options){
const root=options.root;
if(!root)throw new Error('JWT Cover Flow requires a root element.');
let items=Array.isArray(options.items)?options.items.slice():[];
let active=Math.max(0,Math.min(Number(options.startIndex)||0,Math.max(0,items.length-1)));
const titleOf=item=>String(options.getTitle?options.getTitle(item):item?.title||'Untitled');
const metaOf=item=>String(options.getMeta?options.getMeta(item):item?.meta||'');
const wrap=document.createElement('div');wrap.className='jwt-coverflow';
const stage=document.createElement('div');stage.className='jwt-coverflow__stage';stage.setAttribute('aria-label','Cover Flow carousel');
const track=document.createElement('div');track.className='jwt-coverflow__track';stage.append(track);
const controls=document.createElement('div');controls.className='jwt-coverflow__controls';
const prev=document.createElement('button');prev.type='button';prev.textContent='←';prev.setAttribute('aria-label','Previous item');
const position=document.createElement('span');position.className='jwt-coverflow__position';position.setAttribute('aria-live','polite');
const next=document.createElement('button');next.type='button';next.textContent='→';next.setAttribute('aria-label','Next item');
controls.append(prev,position,next);wrap.append(stage,controls);root.replaceChildren(wrap);
function select(index,notify=true){
if(!items.length)return;
active=(index+items.length)%items.length;render();
if(notify&&typeof options.onSelect==='function')options.onSelect(items[active],active);
}
function render(){
track.replaceChildren();
if(!items.length){const empty=document.createElement('div');empty.className='jwt-coverflow__empty';empty.textContent=options.emptyText||'Nothing to display yet.';track.append(empty);position.textContent='0 / 0';prev.disabled=next.disabled=true;return;}
prev.disabled=next.disabled=items.length<2;
items.forEach((item,index)=>{
let distance=index-active;
if(distance>items.length/2)distance-=items.length;
if(distance< -items.length/2)distance+=items.length;
if(Math.abs(distance)>2)return;
const card=document.createElement('button');card.type='button';card.className='jwt-coverflow__card';card.dataset.distance=String(Math.abs(distance));card.setAttribute('aria-current',index===active?'true':'false');card.setAttribute('aria-label',titleOf(item));card.tabIndex=index===active?0:-1;
const title=document.createElement('span');title.className='jwt-coverflow__title';title.textContent=titleOf(item);card.append(title);
const meta=metaOf(item);if(meta){const detail=document.createElement('span');detail.className='jwt-coverflow__meta';detail.textContent=meta;card.append(detail);}
const count=document.createElement('span');count.className='jwt-coverflow__index';count.textContent=String(index+1).padStart(2,'0');card.append(count);
const rotate=distance===0?0:distance<0?58:-58;
const spacing=Math.min(118,Math.max(76,(stage.clientWidth||360)*.29));
card.style.transform='translate(-50%,-50%) translateX('+distance*spacing+'px) translateZ('+(-Math.abs(distance)*92)+'px) rotateY('+rotate+'deg) scale('+(distance===0?1:.82)+')';
card.style.opacity=String(distance===0?1:Math.abs(distance)===1?.72:.35);
card.style.zIndex=String(10-Math.abs(distance));
card.style.filter=distance===0?'none':'saturate(.7)';
card.addEventListener('click',()=>select(index,true));
card.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();select(index,true);}});
track.append(card);
});
position.textContent=(active+1)+' / '+items.length;
}
prev.addEventListener('click',()=>select(active-1));
next.addEventListener('click',()=>select(active+1));
wrap.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'){event.preventDefault();select(active-1);}if(event.key==='ArrowRight'){event.preventDefault();select(active+1);}if(event.key==='Home'){event.preventDefault();select(0);}if(event.key==='End'){event.preventDefault();select(items.length-1);}});
let pointerStart=null;
stage.addEventListener('pointerdown',event=>{if(event.button!==0&&event.pointerType==='mouse')return;pointerStart={id:event.pointerId,x:event.clientX,y:event.clientY};try{stage.setPointerCapture(event.pointerId);}catch(_){}});
stage.addEventListener('pointerup',event=>{if(!pointerStart||event.pointerId!==pointerStart.id)return;const deltaX=event.clientX-pointerStart.x;const deltaY=event.clientY-pointerStart.y;pointerStart=null;try{if(stage.hasPointerCapture(event.pointerId))stage.releasePointerCapture(event.pointerId);}catch(_){}if(Math.abs(deltaX)>48&&Math.abs(deltaX)>Math.abs(deltaY)*1.15)select(active+(deltaX<0?1:-1));});
stage.addEventListener('pointercancel',()=>{pointerStart=null;});
stage.addEventListener('lostpointercapture',()=>{pointerStart=null;});
render();
const resizeObserver=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>render()):null;
if(resizeObserver)resizeObserver.observe(stage);
else global.addEventListener('resize',render);
return {select(index){select(index,false);},setItems(nextItems){items=Array.isArray(nextItems)?nextItems.slice():[];active=Math.min(active,Math.max(0,items.length-1));render();},getIndex(){return active;},destroy(){if(resizeObserver)resizeObserver.disconnect();else global.removeEventListener('resize',render);root.replaceChildren();}};
}
global.JWT=global.JWT||{};
global.JWT.createCoverFlow=createCoverFlow;
})(window);
