/* JWT Cover Flow — persistent-card 3D album carousel */
(function(global){
'use strict';
function createCoverFlow(options){
 const root=options.root;if(!root)throw new Error('JWT Cover Flow requires a root element.');
 let items=Array.isArray(options.items)?options.items.slice():[];
 let active=Math.max(0,Math.min(Number(options.startIndex)||0,Math.max(0,items.length-1)));
 const titleOf=item=>String(options.getTitle?options.getTitle(item):item?.title||'Untitled');
 const metaOf=item=>String(options.getMeta?options.getMeta(item):item?.meta||'');
 const wrap=document.createElement('div');wrap.className='jwt-coverflow';
 const stage=document.createElement('div');stage.className='jwt-coverflow__stage';stage.setAttribute('aria-label','Cover Flow album carousel');
 const track=document.createElement('div');track.className='jwt-coverflow__track';stage.append(track);
 const controls=document.createElement('div');controls.className='jwt-coverflow__controls';
 const prev=document.createElement('button');prev.type='button';prev.textContent='‹';prev.setAttribute('aria-label','Previous album');
 const position=document.createElement('span');position.className='jwt-coverflow__position';position.setAttribute('aria-live','polite');
 const next=document.createElement('button');next.type='button';next.textContent='›';next.setAttribute('aria-label','Next album');
 controls.append(prev,position,next);wrap.append(stage,controls);root.replaceChildren(wrap);
 const palette=[['#285c4b','#102a24'],['#365a79','#14283e'],['#80613a','#302116'],['#694b70','#261b34'],['#42656a','#172c30'],['#755044','#30201d'],['#59633e','#202819']];
 const cards=new Map();let firstRender=true;let raf=0;
 const hash=s=>{let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return Math.abs(h);};
 function makeCard(index){
  const item=items[index],title=titleOf(item),colors=palette[hash(title)%palette.length];
  const card=document.createElement('button');card.type='button';card.className='jwt-coverflow__card jwt-coverflow__entering';
  card.style.setProperty('--cover-a',colors[0]);card.style.setProperty('--cover-b',colors[1]);
  const art=document.createElement('span');art.className='jwt-coverflow__art';art.setAttribute('aria-hidden','true');
  const mark=document.createElement('span');mark.className='jwt-coverflow__monogram';mark.textContent='JWT · WORSHIP';
  const titleNode=document.createElement('span');titleNode.className='jwt-coverflow__title';titleNode.textContent=title;
  const meta=metaOf(item),detail=document.createElement('span');detail.className='jwt-coverflow__meta';detail.textContent=meta;detail.hidden=!meta;
  const count=document.createElement('span');count.className='jwt-coverflow__index';
  card.append(art,mark,titleNode,detail,count);
  card.addEventListener('click',()=>select(Number(card.dataset.index),true));
  card.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();select(Number(card.dataset.index),true);}});
  return card;
 }
 function select(index,notify=true){
  if(!items.length)return;
  active=(index%items.length+items.length)%items.length;render();
  if(notify&&typeof options.onSelect==='function')options.onSelect(items[active],active);
 }
 function render(){
  if(!items.length){
   cards.forEach(card=>card.remove());cards.clear();
   const empty=document.createElement('div');empty.className='jwt-coverflow__empty';empty.textContent=options.emptyText||'Nothing to display yet.';track.replaceChildren(empty);
   position.textContent='0 / 0';prev.disabled=next.disabled=true;return;
  }
  track.querySelector('.jwt-coverflow__empty')?.remove();
  prev.disabled=next.disabled=items.length<2;
  const visible=Math.min(3,Math.floor((items.length-1)/2)),wanted=new Set();
  for(let distance=-visible;distance<=visible;distance++){
   const index=(active+distance+items.length)%items.length;wanted.add(index);
   let card=cards.get(index);
   if(!card){card=makeCard(index);cards.set(index,card);track.append(card);}
   const title=titleOf(items[index]),meta=metaOf(items[index]);
   card.dataset.index=String(index);card.setAttribute('aria-current',distance===0?'true':'false');
   card.setAttribute('aria-label',title);card.tabIndex=distance===0?0:-1;
   card.querySelector('.jwt-coverflow__title').textContent=title;
   const detail=card.querySelector('.jwt-coverflow__meta');detail.textContent=meta;detail.hidden=!meta;
   card.querySelector('.jwt-coverflow__index').textContent=String(index+1).padStart(2,'0');
   const spacing=Math.min(178,Math.max(112,(stage.clientWidth||360)*.37));
   const rotate=distance===0?0:distance<0?58:-58;
   const scale=distance===0?1:Math.max(.68,1-Math.abs(distance)*.105);
   const depth=distance===0?70:-Math.abs(distance)*92;
   card.style.transform='translate(-50%,-50%) translateX('+distance*spacing+'px) translateZ('+depth+'px) rotateY('+rotate+'deg) scale('+scale+')';
   card.style.opacity=distance===0?'1':String(Math.max(.06,.78-Math.abs(distance)*.23));
   card.style.filter=distance===0?'none':'blur('+Math.max(0,Math.abs(distance)-1)*1.1+'px) saturate(.72)';
   card.style.zIndex=String(20-Math.abs(distance));card.style.pointerEvents=Math.abs(distance)>2?'none':'auto';
  }
  for(const [index,card] of cards){if(!wanted.has(index)){card.remove();cards.delete(index);}}
  position.textContent=String(active+1).padStart(2,'0')+' / '+String(items.length).padStart(2,'0');
  if(raf)cancelAnimationFrame(raf);
  raf=requestAnimationFrame(()=>{track.querySelectorAll('.jwt-coverflow__entering').forEach(card=>card.classList.remove('jwt-coverflow__entering'));});
  firstRender=false;
 }
 prev.addEventListener('click',()=>select(active-1));next.addEventListener('click',()=>select(active+1));
 wrap.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'){event.preventDefault();select(active-1);}if(event.key==='ArrowRight'){event.preventDefault();select(active+1);}if(event.key==='Home'){event.preventDefault();select(0);}if(event.key==='End'){event.preventDefault();select(items.length-1);}});
 let pointer=null;
 stage.addEventListener('pointerdown',event=>{if(event.button!==0&&event.pointerType==='mouse')return;pointer={id:event.pointerId,x:event.clientX,y:event.clientY};try{stage.setPointerCapture(event.pointerId);}catch(_){}});
 stage.addEventListener('pointerup',event=>{if(!pointer||event.pointerId!==pointer.id)return;const dx=event.clientX-pointer.x,dy=event.clientY-pointer.y;pointer=null;try{if(stage.hasPointerCapture(event.pointerId))stage.releasePointerCapture(event.pointerId);}catch(_){}if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.15)select(active+(dx<0?1:-1));});
 stage.addEventListener('pointercancel',()=>{pointer=null;});stage.addEventListener('lostpointercapture',()=>{pointer=null;});
 render();
 const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>render()):null;if(observer)observer.observe(stage);else global.addEventListener('resize',render);
 return {select(index){select(index,false);},setItems(nextItems){items=Array.isArray(nextItems)?nextItems.slice():[];active=Math.min(active,Math.max(0,items.length-1));cards.forEach(card=>card.remove());cards.clear();render();},getIndex(){return active;},destroy(){if(observer)observer.disconnect();else global.removeEventListener('resize',render);if(raf)cancelAnimationFrame(raf);root.replaceChildren();}};
}
global.JWT=global.JWT||{};global.JWT.createCoverFlow=createCoverFlow;
})(window);
