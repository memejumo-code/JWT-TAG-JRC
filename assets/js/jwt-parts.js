/* Parts of a song: voices, drums, bass and the rest, separated on this computer. Nothing is uploaded.
   JWTParts.setup({audio,button,toast,track,original}) joins it to the player. JWTParts.reset() when another song opens. JWTParts.forget(id) when one is deleted.
   Best quality: SCNet by starrytong, MIT licence, ONNX file by audiojs. Quick: Spleeter 4 stems by Deezer, MIT licence, copyright 2019 Deezer SA. Runner: ONNX Runtime Web by Microsoft, MIT licence. */
window.JWTParts=(()=>{
 const RUNNER={id:"runner",url:"https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort-wasm-simd-threaded.wasm",sha:"4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d",size:14848852},
  CHIP={id:"runner-gpu",url:"https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort-wasm-simd-threaded.asyncify.wasm",sha:"ca319e9539cd0f1e291cf56074760121eaf39650f5dbf84b6e52c07f4b2944ec",size:28747738},
  /* step: how far one piece is from the next; they melt into each other where they meet */
  WAYS={quick:{file:{id:"quick",url:"https://raw.githubusercontent.com/memejumo-code/JWT-TAG-JRC/da71348/downloads/jwt-parts-quick.part",pieces:11,sha:"b89f9fb332392035cfa70518d85f539c16568badbbf9b41299d822b0ccde3483",size:39487524},long:523264,step:479164},
   best:{file:{id:"scnet",url:"https://huggingface.co/audiojs/scnet/resolve/e71bcdb42bce1d62b7fae25ba90fcbcf90f73f46/scnet.int8.onnx",sha:"98228931494151762a1c4ab1ec7899a894b1f81fd4a509921a9d2f9bacc50845",size:12900277},long:485100,step:363825}},
  ORT="https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/",WORKER=new URL("jwt-parts-worker.js",document.currentScript.src).href,
  RATE=44100,MAX=600,
  /* the order in which the model gives them */
  KEYS=["drums","bass","rest","voices"],SHOW=["voices","drums","bass","rest"],NAME={voices:"Voices",drums:"Drums",bass:"Bass",rest:"The rest"},NOTE={voices:"Lead and backing together",drums:"Drum kit and percussion",bass:"Bass guitar or bass keys",rest:"Keys, guitar, strings and others"},
  QUICK=[["Full song",[1,1,1,1]],["Without voices",[0,1,1,1]],["Voices only",[1,0,0,0]],["Without drums",[1,0,1,1]],["Without bass",[1,1,0,1]],["Without the rest",[1,1,1,0]]],
  css=`
.jp{width:min(620px,94vw);max-height:92dvh;overflow:auto;padding:24px;border:1px solid var(--line,#4c6f64);border-radius:20px;background:rgb(var(--deep,6 17 12));color:var(--ink,#f4f1e8);font:16px/1.5 var(--ui,Inter,sans-serif)}.jp::backdrop{background:rgba(0,0,0,.45)}.jp h2{margin:0 0 6px;font-size:24px}.jp p{margin:0 0 14px;color:var(--muted,#c5d0ca);font-size:14.5px}.jp [hidden]{display:none!important}
.jp button{min-height:44px;padding:0 15px;border:1px solid var(--line,#4c6f64);border-radius:999px;background:rgba(255,255,255,.06);color:inherit;font:600 14.5px var(--ui,Inter,sans-serif);cursor:pointer}.jp button.go,.jp button[aria-pressed=true]{border-color:transparent;background:var(--gold,#e8c37b);color:var(--on-gold,#10231d)}.jp button:focus-visible,.jp input:focus-visible{outline:2px solid var(--gold,#e8c37b);outline-offset:2px}
.jp .quick{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}.jp .row{display:grid;grid-template-columns:150px auto auto 1fr 46px;align-items:center;gap:10px;padding:11px 0;border-top:1px solid color-mix(in srgb,var(--line,#4c6f64) 60%,transparent)}.jp .row b{display:block}.jp .row small{display:block;color:var(--muted,#c5d0ca);font-size:12.5px;line-height:1.35}.jp .row input{width:100%;accent-color:var(--gold,#e8c37b)}.jp .row output{font-variant-numeric:tabular-nums;text-align:right;font-size:13.5px}.jp .row.off b,.jp .row.off output{opacity:.5}
.jp progress{width:100%;height:10px;margin:4px 0 8px;accent-color:var(--gold,#e8c37b)}.jp .acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.jp .acts .sp{flex:1}`;
 const can=()=>!window.JWTAndroid&&matchMedia("(hover:hover) and (pointer:fine)").matches&&typeof Worker==="function"&&typeof WebAssembly==="object"&&!!window.indexedDB&&!!crypto.subtle;
 let X=null,d=null,job=null,have=null,vol={},mixing=0,timer=0,isMixed=false,dbp=null;
 const db=()=>dbp||=new Promise((ok,no)=>{const r=indexedDB.open("jwt_parts_v1",1);r.onupgradeneeded=()=>{r.result.createObjectStore("files",{keyPath:"id"});r.result.createObjectStore("parts",{keyPath:"id"})};r.onsuccess=()=>ok(r.result);r.onerror=()=>{dbp=null;no(r.error)}});
 const act=(s,mode,f)=>db().then(D=>new Promise((ok,no)=>{const t=D.transaction(s,mode),q=f(t.objectStore(s));t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>no(t.error||Error("storage"))}));
 const get=(s,id)=>act(s,"readonly",o=>o.get(id)).catch(()=>null),put=(s,v)=>act(s,"readwrite",o=>o.put(v)),del=(s,id)=>act(s,"readwrite",o=>o.delete(id)).catch(()=>{});
 /* finished pieces wait here, so a page that was closed or put to sleep can carry on */
 const piece=(id,k)=>"~"+id+"~"+k,range=id=>IDBKeyRange.bound("~"+id+"~","~"+id+"~\uffff"),sweep=id=>act("parts","readwrite",o=>o.delete(range(id))).catch(()=>{}),saved=id=>act("parts","readonly",o=>o.getAllKeys(range(id))).catch(()=>[]);
 const $=q=>d.querySelector(q),mins=s=>s<50?"less than a minute":s<90?"about a minute":"about "+Math.round(s/60)+" minutes";
 class Stop extends Error{}

 /* ---------- what it needs, kept on this computer after the first time ---------- */
 async function needs(J,F){const out=[],all=F.reduce((a,f)=>a+f.size,0),mb=v=>(v/1e6).toFixed(0);let before=0;
  for(const f of F){const k=await get("files",f.id);if(k?.sha===f.sha){out.push(k.data);before+=f.size;continue}
   const box=new Uint8Array(f.size);let n=0;
   for(let q=0;q<(f.pieces||1);q++){const r=await fetch(f.url+(f.pieces?String(q).padStart(2,"0"):""),{signal:J.abort.signal});if(!r.ok)throw Error("download "+r.status);const rd=r.body.getReader();for(;;){const{done,value}=await rd.read();if(done)break;if(n+value.length>f.size)throw Error("size");box.set(value,n);n+=value.length;J.say(`Downloading, ${mb(before+n)} of ${mb(all)} MB. Only the first time.`,(before+n)/all*.3)}}
   const h=[...new Uint8Array(await crypto.subtle.digest("SHA-256",box))].map(b=>b.toString(16).padStart(2,"0")).join("");if(h!==f.sha)throw Error("check");
   await put("files",{id:f.id,sha:f.sha,data:box.buffer}).catch(()=>{});out.push(box.buffer);before+=f.size}return out}

 /* ---------- separating ---------- */
 async function separate(track,way){const W=WAYS[way],L=W.long,STEP=W.step,FADE=L-STEP,J=job={id:track.id,title:track.title,abort:new AbortController(),crew:[],text:"",part:0,say(t,p){J.text=t;if(p!=null)J.part=p;if(d?.open)draw()}};label();
  /* the graphics chip is several times faster for the quick way; where it is missing or fails, the processor does the work */
  let gpu=false;try{if(way==="quick"&&localStorage.jwt_parts_chip!=="no"){const a=await navigator.gpu?.requestAdapter();gpu=!!a&&!(a.info?.isFallbackAdapter??a.isFallbackAdapter)}}catch{}
  let awake=null,again=false;try{awake=await navigator.wakeLock?.request("screen")}catch{}
  const live=()=>{if(J.abort.signal.aborted)throw new Stop};
  try{J.say("Getting ready",0);const src=await X.original(track.id);if(!src)throw Error("no recording");const[bytes,wasm]=await needs(J,[W.file,gpu?CHIP:RUNNER]);live();const base=J.part;
   J.say("Reading the song",base);const buf=await new OfflineAudioContext(2,1,RATE).decodeAudioData(await src.arrayBuffer());live();
   const n=buf.length;if(n/RATE>MAX)throw Error("long");const l=buf.getChannelData(0),r=buf.numberOfChannels>1?buf.getChannelData(1):l;
   let m=0,sd=1;if(way==="best"){let v=0;for(let i=0;i<n;i++)m+=(l[i]+r[i])/2;m/=n;for(let i=0;i<n;i++)v+=((l[i]+r[i])/2-m)**2;sd=Math.sqrt(v/Math.max(1,n-1))+1e-8}
   /* pieces of 11 or 12 seconds. Each one melts into the next where they meet */
   const at=[0];while(at.at(-1)+L<n)at.push(Math.min(at.at(-1)+STEP,Math.max(0,n-L)));
   const cut=(x,s)=>{const o=new Float32Array(L),k=Math.min(L,n-s);for(let i=0;i<k;i++)o[i]=(x[s+i]-m)/sd;return o};
   /* how much of piece k is heard at sample i; the pieces always add up to one */
   const weight=(k,i)=>{let w=1;if(k>0){const o=at[k-1]+L-at[k];if(i<o)w=o>FADE?(i<o-FADE?0:(i-(o-FADE)+.5)/FADE):(i+.5)/o}if(k<at.length-1){const o=at[k]+L-at[k+1],j=i-(L-o);if(j>=0)w=Math.min(w,1-(o>FADE?(j<o-FADE?0:(j-(o-FADE)+.5)/FADE):(j+.5)/o))}return w};
   const parts=KEYS.map(()=>new Int16Array(n*2)),cores=navigator.hardwareConcurrency||2,mem=navigator.deviceMemory||4;
   const clip=v=>v>32767?32767:v<-32768?-32768:v,shape=(k,p)=>{const c=Math.min(L,n-at[k]),out=new Int16Array(c*8);for(let i=0;i<c;i++){const w=weight(k,i)*sd*32767;for(let q=0;q<8;q++)out[(q>>1)*c*2+i*2+(q&1)]=clip(p[q][i]*w)}return out};
   const add=(k,p)=>{const s=at[k]*2,c=p.length/4;for(let q=0;q<4;q++){const o=parts[q],b=q*c;for(let i=0;i<c;i++)o[s+i]=clip(o[s+i]+p[b+i])}};
   const ready=new Set;for(const key of await saved(track.id)){const k=Number(key.split("~").pop()),x=await get("parts",key);if(x?.n===n&&x.way===way&&k<at.length){add(k,new Int16Array(await x.data.arrayBuffer()));ready.add(k)}}live();
   const todo=at.map((_,k)=>k).filter(k=>!ready.has(k)),total=at.length,size=gpu?1:Math.max(1,Math.min(4,Math.max(1,todo.length),Math.floor(cores/2),Math.floor(mem/2)));
   let done=0,t0=0;const word=()=>{const left=done?(performance.now()-t0)/done*(todo.length-done)/1000:0;J.say(done?`Separating the parts, ${mins(left)} left`:"Separating the parts. The time will show soon",base+(.98-base)*(ready.size+done)/total)};
   if(todo.length)await new Promise((ok,no)=>{let alive=0;const fail=e=>no(e);J.abort.signal.addEventListener("abort",()=>no(new Stop));
    const start=first=>{const w=new Worker(WORKER,{type:"module"});let mine=-1;J.crew.push(w);alive++;
     /* a helper that cannot start, often for lack of memory, is left out as long as another one works */
     const lost=e=>{w.terminate();alive--;if(mine>=0)wait.unshift(mine);if(alive<=0||first)fail(Error(e));else if(idle.length)idle.pop()()};
     const feed=()=>{const k=wait.length?wait.shift():-1;if(k<0){mine=-1;idle.push(feed);return}mine=k;const a=cut(l,at[k]),b=cut(r,at[k]);w.postMessage({i:k,l:a,r:b},[a.buffer,b.buffer])};
     w.onerror=e=>lost(e.message||"worker");w.onmessage=({data:x})=>{if(x.error)return lost(x.error);if(x.ready){if(first){t0=performance.now();for(let i=1;i<size;i++)start(false)}feed();return}const p=shape(x.i,x.parts);add(x.i,p);put("parts",{id:piece(track.id,x.i),n,way,data:new Blob([p])}).catch(()=>{});done++;word();if(done===todo.length)return ok();feed()};
     w.postMessage({model:bytes,wasm,ort:ORT,quick:way==="quick",gpu})};
    const wait=[...todo],idle=[];J.say("Starting. The time will show soon",base);start(true)});
   J.say("Keeping the parts on this computer",.99);const rec={id:track.id,n,way,at:Date.now(),parts:parts.map(p=>new Blob([p]))};let kept=true;await sweep(track.id);await put("parts",rec).catch(()=>kept=false);
   job=null;if(X.track()?.id===track.id){have={id:rec.id,n,way,parts};vol=fresh()}
   X.toast(kept?`The parts of ${track.title} are ready`:"The parts are ready, but there is no space to keep them for next time");
  }catch(e){job=null;J.abort.abort();if(gpu&&!(e instanceof Stop)&&!/fetch|download|network|size|check|long|recording/i.test(String(e.message))){console.warn("parts, chip",e);try{localStorage.jwt_parts_chip="no"}catch{}again=true}else if(!(e instanceof Stop)){console.warn("parts",e);const t=String(e.message);problem=t==="long"?"This song is longer than 10 minutes. Choose a shorter recording.":/fetch|download|network|import|size|check/i.test(t)?"The download did not finish. Check your internet and try again.":/memory|alloc|abort|OOM/i.test(t)?"This computer does not have enough free memory. Close other programs and try again.":"The parts could not be separated on this computer. Try again, or use a shorter recording.";if(!d?.open)X.toast(problem)}}
  finally{J.crew.forEach(w=>w.terminate());awake?.release?.().catch(()=>{});label();if(d?.open)draw()}if(again)return separate(track,way)}
 let problem="";

 /* ---------- hearing the parts ---------- */
 const fresh=()=>({voices:1,drums:1,bass:1,rest:1}),full=()=>SHOW.every(k=>vol[k]===1);
 async function load(){const t=X.track();if(!t||have?.id===t.id)return!!have;have=null;const r=await get("parts",t.id);if(!r||X.track()?.id!==t.id)return false;const parts=await Promise.all(r.parts.map(async b=>new Int16Array(await b.arrayBuffer())));if(X.track()?.id!==t.id)return false;have={id:r.id,n:r.n,way:r.way,parts};vol=fresh();return true}
 function wav(){const n=have.n*2,o=new Int16Array(22+n),h=new DataView(o.buffer),s=(p,t)=>[...t].forEach((c,i)=>h.setUint8(p+i,c.charCodeAt(0)));s(0,"RIFF");h.setUint32(4,36+n*2,true);s(8,"WAVEfmt ");h.setUint32(16,16,true);h.setUint16(20,1,true);h.setUint16(22,2,true);h.setUint32(24,RATE,true);h.setUint32(28,RATE*4,true);h.setUint16(32,4,true);h.setUint16(34,16,true);s(36,"data");h.setUint32(40,n*2,true);
  const on=KEYS.map((k,i)=>[have.parts[i],vol[k]]).filter(x=>x[1]>0);
  for(let i=0;i<n;i++){let v=0;for(const[p,g]of on)v+=p[i]*g;o[i+22]=v>32767?32767:v<-32768?-32768:v}return new Blob([o],{type:"audio/wav"})}
 /* the player keeps its place, speed and loop: only the sound under it changes */
 async function apply(){const me=++mixing,t=X.track(),A=X.audio;if(!t||have?.id!==t.id)return;if(full()&&!isMixed)return;const blob=full()?await X.original(t.id):wav();if(me!==mixing||X.track()?.id!==t.id||!blob)return;
  const url=URL.createObjectURL(blob),was=!A.paused,sp=A.playbackRate,old=A.dataset.url,to=A.currentTime;isMixed=!full();A.dataset.url=url;A.src=url;A.playbackRate=sp;A.preservesPitch=true;
  await new Promise(r=>{A.addEventListener("loadedmetadata",r,{once:true});A.addEventListener("error",r,{once:true});setTimeout(r,4000)});if(A.dataset.url!==url)return;A.currentTime=to;A.playbackRate=sp;if(was)A.play().catch(()=>{});if(old)URL.revokeObjectURL(old);label()}
 const later=()=>{clearTimeout(timer);timer=setTimeout(apply,140)};

 /* ---------- the panel ---------- */
 function make(){const s=document.createElement("style");s.textContent=css;document.head.append(s);d=document.createElement("dialog");d.className="jp";d.setAttribute("aria-labelledby","jpHead");
  d.innerHTML=`<h2 id="jpHead">Parts of the song</h2><p class="about" role="status" aria-live="polite"></p>
  <div class="work" hidden><progress max="1" value="0" aria-label="Progress"></progress><p class="step"></p></div>
  <div class="desk" hidden><div class="quick">${QUICK.map(([n],i)=>`<button type="button" data-q="${i}">${n}</button>`).join("")}</div>${SHOW.map(k=>`<div class="row" data-k="${k}"><span><b>${NAME[k]}</b><small>${NOTE[k]}</small></span><button type="button" data-on aria-pressed="true" aria-label="${NAME[k]} on or off">On</button><button type="button" data-solo aria-label="Hear only ${NAME[k].toLowerCase()}">Alone</button><input type="range" min="0" max="100" value="100" aria-label="Volume of ${NAME[k].toLowerCase()}"><output>100%</output></div>`).join("")}</div>
  <div class="acts"><button type="button" class="go" data-a="start">Separate quickly</button><button type="button" data-a="best">Best quality, slow</button><button type="button" data-a="stop" hidden>Stop</button><button type="button" data-a="save" hidden>Save this mix</button><button type="button" data-a="drop" hidden>Remove the parts</button><span class="sp"></span><button type="button" data-a="close">Close</button></div>`;
  document.body.append(d);
  d.onclick=e=>{const b=e.target.closest("button");if(!b)return;const a=b.dataset.a,row=b.closest(".row")?.dataset.k;
   if(a==="close")d.close();else if(a==="start"||a==="best"){problem="";const t=X.track();if(!t||job)return;vol=fresh();const go=isMixed?apply():Promise.resolve();go.then(()=>separate(t,a==="best"?"best":"quick"))}else if(a==="stop")job?.abort.abort();
   else if(a==="save"){const u=URL.createObjectURL(wav()),x=document.createElement("a");x.href=u;x.download=X.track().title.replace(/[\\/:*?"<>|]/g," ")+" mix.wav";x.click();setTimeout(()=>URL.revokeObjectURL(u),6e4)}
   else if(a==="drop"){vol=fresh();const id=have.id;apply().then(()=>{have=null;del("parts",id);draw();label()})}
   else if(b.dataset.q){const q=QUICK[b.dataset.q][1];SHOW.forEach((k,i)=>vol[k]=q[i]);draw();later()}
   else if(row&&"on"in b.dataset){vol[row]=vol[row]?0:1;draw();later()}
   else if(row){const alone=SHOW.every(k=>k===row?vol[k]>0:!vol[k]);SHOW.forEach(k=>vol[k]=alone||k===row?1:0);draw();later()}};
  d.oninput=e=>{const k=e.target.closest(".row")?.dataset.k;if(!k)return;vol[k]=e.target.value/100;draw(true);later()}}
 function draw(drag){const t=X.track(),mine=job&&job.id===t?.id,ready=have&&have.id===t?.id,show=(q,v)=>$(q).hidden=!v,low=(navigator.deviceMemory||8)<4;
  show(".work",job);show(".desk",ready&&!mine);show("[data-a=start]",!job&&!ready);show("[data-a=best]",!job&&(!ready||have.way==="quick"));$("[data-a=best]").textContent=ready?"Do it again in best quality, slow":"Best quality, slow";show("[data-a=stop]",job);show("[data-a=save]",ready&&!mine);show("[data-a=drop]",ready&&!mine);
  $(".about").textContent=job?(mine?"You can close this window and keep playing the song. Keep JWT open in front until it finishes. If it closes, open Parts again and it continues from there.":`Working on ${job.title}. One song at a time.`):problem||(ready?"Turn a part off to play or sing it yourself, or hear it alone to learn it. A little of the other parts can still be heard.":"JWT can separate this song into four parts: voices, drums, bass, and the rest such as keys and guitar. It happens on this computer and nothing is uploaded. Quick is good for practice. Best quality is cleaner but can take several times longer, so start it when you do not need the computer. The first time also downloads up to 68 MB."+(low?" This computer has little memory, so it may not manage.":""));
  if(job){$("progress").value=job.part;$(".step").textContent=job.text}
  if(ready)d.querySelectorAll(".row").forEach(r=>{const k=r.dataset.k,v=vol[k],on=r.querySelector("[data-on]"),solo=SHOW.every(x=>x===k?vol[x]>0:!vol[x]);r.classList.toggle("off",!v);on.setAttribute("aria-pressed",String(v>0));on.textContent=v?"On":"Off";r.querySelector("[data-solo]").setAttribute("aria-pressed",String(solo));r.querySelector("output").textContent=Math.round(v*100)+"%";const i=r.querySelector("input");if(!(drag&&i===document.activeElement))i.value=v*100});
  if(ready)d.querySelectorAll("[data-q]").forEach(b=>b.setAttribute("aria-pressed",String(QUICK[b.dataset.q][1].every((v,i)=>vol[SHOW[i]]===v))))}
 /* A phone is too small to separate a song. It gets a simple way that needs no download and no internet: in most recordings the singer stands
    in the middle, so what is the same on both sides is taken down, or only that is kept. It makes the voices softer or stronger, not gone. */
 let G=null,lite=0,ld=null;const LITE=[["As it is","Kama ulivyo"],["Voices softer","Sauti ndogo"],["Voices stronger","Sauti kubwa"]],sw=()=>window.JWTLang?.now==="sw"?1:0;
 function wire(k){const A=X.audio;if(!G){if(!k)return;const C=window.AudioContext||window.webkitAudioContext,c=new C(),src=c.createMediaElementSource(A),sp=c.createChannelSplitter(2),g=v=>{const n=c.createGain();n.gain.value=v;return n},f=(t,h)=>{const n=c.createBiquadFilter();n.type=t;n.frequency.value=h;return n},out=[g(1),g(0),g(0)],minus=g(-1),half=[g(.5),g(.5)],low=f("lowpass",140),hi=f("highpass",170),top=f("lowpass",5200),up=g(1.5);
   src.connect(out[0]);src.connect(sp);sp.connect(out[1],0);sp.connect(minus,1);minus.connect(out[1]);sp.connect(half[0],0);sp.connect(half[1],1);half.forEach(h=>{h.connect(low);h.connect(hi)});low.connect(out[1]);hi.connect(top);top.connect(up);up.connect(out[2]);out.forEach(o=>o.connect(c.destination));G={c,out}}
  G.c.resume?.();lite=k;G.out.forEach((o,i)=>o.gain.setTargetAtTime(i===k?1:0,G.c.currentTime,.03));label()}
 function liteBox(){if(!ld){const s=document.createElement("style");s.textContent=css;document.head.append(s);ld=document.createElement("dialog");ld.className="jp";document.body.append(ld);ld.onclick=e=>{const b=e.target.closest("button");if(e.target===ld||b&&"x"in b.dataset)return ld.close();if(b?.dataset.m){wire(+b.dataset.m);liteBox()}}}
  const w=sw();ld.innerHTML="<h2>"+(w?"Sauti za waimbaji":"The voices")+'</h2><p>'+(w?"Kwenye simu JWT inaweza kufanya sauti ziwe ndogo au kubwa. Haihitaji intaneti. Sauti hazipotei kabisa, na baadhi ya rekodi hazibadiliki. Kwenye kompyuta, Parts inatenganisha sauti, ngoma, besi na vingine.":"On a phone JWT can make the voices softer or stronger. It needs no internet. They do not go away completely, and some recordings do not change. On a computer, Parts separates voices, drums, bass and the rest.")+'</p><div class="quick">'+LITE.map((t,i)=>'<button type="button" data-m="'+i+'" aria-pressed="'+(lite===i)+'">'+t[w]+"</button>").join("")+'</div><div class="acts"><button type="button" class="go" data-x>'+(w?"Tayari":"Done")+"</button></div>";if(!ld.open)ld.showModal()}
 function label(){if(!X)return;const b=X.button,t=X.track();b.hidden=!t?.hasAudio;b.setAttribute("aria-pressed",String(can()?isMixed:!!lite));b.querySelector("span").textContent=!can()?sw()?"Sauti":"Voices":job?"Separating":"Parts"}
 return{can,
  setup(x){X=x;x.button.onclick=async()=>{if(!can())return liteBox();if(!d)make();await load();problem="";draw();d.showModal()};addEventListener("beforeunload",e=>{if(job)e.preventDefault()});label()},
  reset(){if(lite)wire(0);mixing++;clearTimeout(timer);have=null;isMixed=false;vol=fresh();problem="";if(d?.open)d.close();label()},
  /* everything the quick way needs, so it can work later without internet */
  files:async()=>{let gpu=false;try{if(localStorage.jwt_parts_chip!=="no"){const a=await navigator.gpu?.requestAdapter();gpu=!!a&&!(a.info?.isFallbackAdapter??a.isFallbackAdapter)}}catch{}return[WAYS.quick.file,RUNNER,...(gpu?[CHIP]:[])]},
  async size(){return Math.round((await this.files()).reduce((n,f)=>n+f.size,0)/1e6)},
  async ready(){if(!can())return null;for(const f of await this.files())if((await get("files",f.id))?.sha!==f.sha)return false;const c=await caches.open("jwt-extra-v1");return!!await c.match(ORT+"ort.wasm.min.mjs")},
  async prepare(say){await needs({abort:new AbortController(),say:(t,p)=>say(t,Math.min(.95,(p||0)/.3))},await this.files());const c=await caches.open("jwt-extra-v1");for(const m of["ort.wasm.min.mjs","ort.webgpu.min.mjs","ort-wasm-simd-threaded.mjs","ort-wasm-simd-threaded.asyncify.mjs"])if(!await c.match(ORT+m))await c.add(ORT+m);say("Song separation is saved.",1)},
  forget(id){if(job?.id===id)job.abort.abort();if(can()){del("parts",id);sweep(id)}}};
})();
