/* Shared theme registry, atmosphere gallery and still-water motion.
   Load in <head>: the theme is applied before the first paint. */
(()=>{
 const THEMES=[
  ["emerald","Emerald Sanctuary","Rainforest chapel","#06110c",1],
  ["forest-mist","Forest Mist","Green fog, blue haze","#11201b",1],
  ["golden-hour","Golden Hour","Evening sun rays","#191006",1],
  ["mono","Monochrome","Silver print","#0c0c0c",1],
  ["sunset","Sunset Amber","Coast at dusk","#181118",0],
  ["blue","Ocean Glass","Moon on the lagoon","#04111f",0],
  ["violet","Violet Dusk","Plum evening sky","#150b24",0],
  ["rose","Rose Quartz","Dawn on still water","#28141e",0],
  ["dark","Midnight","Stars and lamplight","#05090f",0],
  ["light","Light Linen","Bright, quiet morning","#fdf9f0",0],
  /* the faith collection: one symbol, one scripture, one light */
  ["redemption","Redemption","The cross and the blood, Ephesians 1:7","#1a0406",0,"ember"],
  ["holiness","White Robe","Washed and made white, Revelation 7:14","#f6f4ef",0],
  ["spirit","Holy Spirit","Descending like a dove, Matthew 3:16","#0a1722",0,"light"],
  ["fire","Holy Fire","Tongues of fire, Acts 2:3","#190903",0,"ember"],
  ["crown","King of Kings","The crown, Revelation 19:16","#170b1f",0,"gold"],
  ["sword","Living Word","Sharper than a two-edged sword, Hebrews 4:12","#0c1117",0],
  ["victory","Faithful and True","The white horse, Revelation 19:11","#1c1718",0],
  ["christmas","Emmanuel","Christmas, the star over the manger, Matthew 1:23","#070f19",0,"snow"]];
 /* King James Version */
 const VERSE={"emerald": ["He leadeth me beside the still waters.", "Psalm 23:2"], "forest-mist": ["Then shall all the trees of the wood rejoice.", "Psalm 96:12"], "golden-hour": ["From the rising of the sun unto the going down of the same the Lord's name is to be praised.", "Psalm 113:3"], "mono": ["Be still, and know that I am God.", "Psalm 46:10"], "sunset": ["Thou makest the outgoings of the morning and evening to rejoice.", "Psalm 65:8"], "blue": ["When thou passest through the waters, I will be with thee.", "Isaiah 43:2"], "violet": ["The lifting up of my hands as the evening sacrifice.", "Psalm 141:2"], "rose": ["They are new every morning: great is thy faithfulness.", "Lamentations 3:23"], "dark": ["The heavens declare the glory of God.", "Psalm 19:1"], "light": ["This is the day which the Lord hath made; we will rejoice and be glad in it.", "Psalm 118:24"], "redemption": ["In whom we have redemption through his blood.", "Ephesians 1:7"], "holiness": ["They have washed their robes, and made them white in the blood of the Lamb.", "Revelation 7:14"], "spirit": ["He saw the Spirit of God descending like a dove.", "Matthew 3:16"], "fire": ["There appeared unto them cloven tongues like as of fire.", "Acts 2:3"], "crown": ["King of Kings, and Lord of Lords.", "Revelation 19:16"], "sword": ["The word of God is quick, and powerful, and sharper than any twoedged sword.", "Hebrews 4:12"], "victory": ["Behold a white horse; and he that sat upon him was called Faithful and True.", "Revelation 19:11"], "christmas": ["They shall call his name Emmanuel, which being interpreted is, God with us.", "Matthew 1:23"]};
 const FAITH=10;window.JWTThemes=THEMES.map(t=>({id:t[0],title:t[1],meta:t[2],faith:THEMES.indexOf(t)>=FAITH,verse:VERSE[t[0]]}));
 window.JWTVerse=()=>VERSE[read()[0]];
 const LETTERS=[["auto","With the theme",""],["playfair","Playfair","JWT Editorial"],["cinzel","Cinzel","JWT Cinzel"],["cormorant","Cormorant","JWT Cormorant"],["fraunces","Fraunces","JWT Fraunces"],["marcellus","Marcellus","JWT Marcellus"],["lora","Lora","JWT Lora"],["bodoni","Bodoni","JWT Bodoni"],["josefin","Josefin","JWT Josefin"],["vibes","Great Vibes","JWT Vibes"]];
 const letters=()=>{let l="auto";try{l=localStorage.getItem("jwt_letters")||"auto"}catch{}if(l==="auto")delete root.dataset.letters;else root.dataset.letters=l;document.querySelectorAll("[data-letter]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.letter===l)))};
 const root=document.documentElement,base=new URL("..",document.currentScript.src).href;
 const read=()=>{let t=null;try{t=localStorage.getItem("jwt_theme")}catch{}return THEMES.find(x=>x[0]===t)||THEMES[0]};
 let water=null;
 function apply(){
  const t=read();if(root.dataset.theme===t[0]&&apply.done===!!document.body)return;
  root.dataset.theme=t[0];dispatchEvent(new CustomEvent("jwt:theme",{detail:{id:t[0],title:t[1],verse:VERSE[t[0]]}}));
  const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=t[3];
  if(!document.body)return;
  apply.done=true;
  THEMES.forEach(x=>document.body.classList.toggle("theme-"+x[0],x===t));
  document.querySelectorAll("#studioTheme,#themePicker").forEach(s=>{s.value=t[0]});
  document.querySelectorAll(".atmos-tile").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.id===t[0])));
  if(water)water(t);
 }
 function choose(id){try{localStorage.setItem("jwt_theme",id)}catch{}root.dataset.theme="";apply()}
 apply();letters();
 addEventListener("storage",e=>{if(e.key==="jwt_theme")apply();if(e.key==="jwt_letters")letters()});

 function gallery(){
  let openers=[...document.querySelectorAll("[data-atmosphere]")];
  if(!openers.length&&document.body.hasAttribute("data-atmosphere-button")){
   const f=document.createElement("button");f.type="button";f.className="atmos-fab";
   f.innerHTML='<svg aria-hidden="true"><use href="'+base+'icons/jwt-icons.svg#palette"/></svg>Theme';document.body.append(f);openers=[f];
  }
  if(!openers.length)return;
  const p=document.createElement("section");p.className="atmos";p.setAttribute("aria-label","Choose a theme");
  p.innerHTML='<div class="atmos-head"><h2>Choose your sanctuary</h2><button type="button" class="atmos-close">Done</button></div><h3 class="atmos-sec">Faith</h3><div class="atmos-list">'+[...(new Date().getMonth()===11||new Date().getMonth()===0&&new Date().getDate()<7?[THEMES[THEMES.length-1],...THEMES.slice(FAITH,-1)]:THEMES.slice(FAITH)),0,...THEMES.slice(0,FAITH)].map(t=>t===0?`</div><h3 class="atmos-sec">Nature</h3><div class="atmos-list">`:`<button type="button" class="atmos-tile" data-id="${t[0]}" aria-pressed="false"><img alt="" loading="lazy" width="320" height="179" src="${base}img/scenes/${t[0]}-thumb.webp"><b>${t[1]}</b><span>${t[2]}</span></button>`).join("")+'</div><h3 class="atmos-sec">Lettering</h3><div class="atmos-letters">'+LETTERS.map(l=>`<button type="button" data-letter="${l[0]}" style="font-family:'${l[2]}',${l[2]?"serif":"var(--editorial)"}">Hallelujah<small>${l[1]}</small></button>`).join("")+"</div>";
  document.body.append(p);let from=null;
  const close=()=>{p.classList.remove("open");if(from)from.focus();from=null};
  openers.forEach(o=>o.addEventListener("click",e=>{e.stopPropagation();from=o;p.classList.add("open");(p.querySelector("[aria-pressed=true]")||p.querySelector(".atmos-tile")).focus({preventScroll:true})}));
  p.addEventListener("click",e=>{const t=e.target.closest(".atmos-tile");if(t)choose(t.dataset.id);const l=e.target.closest("[data-letter]");if(l){try{localStorage.setItem("jwt_letters",l.dataset.letter)}catch{}letters()}});letters();
  p.querySelector(".atmos-close").addEventListener("click",close);
  addEventListener("keydown",e=>{if(e.key==="Escape"&&p.classList.contains("open"))close()});
  document.addEventListener("click",e=>{if(p.classList.contains("open")&&!p.contains(e.target))close()});
 }

 /* Moves only the water below the shoreline. The photograph stays sharp above it.
    Skipped for reduced motion, data saver, or when WebGL is unavailable. */
 function startWater(){
  if(!document.body.hasAttribute("data-water")||matchMedia("(prefers-reduced-motion:reduce)").matches||navigator.connection?.saveData)return;
  const c=document.createElement("canvas");c.id="jwtWater";c.setAttribute("aria-hidden","true");
  const gl=c.getContext("webgl",{premultipliedAlpha:true,antialias:false,powerPreference:"low-power",failIfMajorPerformanceCaveat:true});if(!gl)return;
  const sh=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s},pr=gl.createProgram();
  gl.attachShader(pr,sh(gl.VERTEX_SHADER,"attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}"));
  gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,`precision highp float;varying vec2 v;uniform sampler2D s;uniform vec4 m;uniform float t,w,a0;uniform vec3 r[6];
   void main(){vec2 u=v*m.xy+m.zw;float d=(u.y-w)/(1.-w);if(d<=0.){gl_FragColor=vec4(0.);return;}
   float k=1./(d+.09),a=smoothstep(0.,.5,d);
   float x=sin(k*26.+t*1.1+u.x*7.)*.5+sin(k*41.-t*1.5+u.x*17.)*.3+sin(u.x*46.+k*13.+t*.8)*.2;
   float z=0.;for(int i=0;i<6;i++){float g=r[i].z;if(g>=0.&&g<3.5){float e=length(vec2((u.x-r[i].x)*a0,(u.y-r[i].y)*(1.7+k*.12)));z+=sin((e-g*.16)*150.)*exp(-pow((e-g*.16)*17.,2.))*exp(-g*1.25)*(1.-exp(-g*9.));}}
   x+=z*2.6;
   vec2 q=u+vec2(x*.0042,x*.0026)*a;q.y=max(q.y,w+.002);
   vec3 c=texture2D(s,q).rgb;c+=c*x*.07*a;c+=vec3(1.,.96,.9)*max(z,0.)*.10*a;float o=smoothstep(.02,.16,d);gl_FragColor=vec4(c*o,o);}`));
  gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return;gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.bindAttribLocation(pr,0,"p");gl.vertexAttribPointer(gl.getAttribLocation(pr,"p"),2,gl.FLOAT,false,0,0);
  const U=n=>gl.getUniformLocation(pr,n),uM=U("m"),uT=U("t"),uW=U("w"),uA=U("a0"),uR=U("r");
  const rings=new Float32Array(18).fill(-1);let ringAt=0,map=null;
  /* a finger on the scene disturbs the real water */
  addEventListener("pointerdown",e=>{if(!map||e.target.closest("dialog,.atmos,.jwt-album"))return;const x=e.clientX/innerWidth*map[0]+map[2],y=e.clientY/innerHeight*map[1]+map[3];if(y<map[4]+.01)return;rings.set([x,y,performance.now()/1000],ringAt*3);ringAt=(ringAt+1)%6},{passive:true});
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR]].forEach(x=>gl.texParameteri(gl.TEXTURE_2D,...x));
  let img=null,forest=1,focus=.78,last=0,token=0;
  const size=()=>{const r=Math.min(devicePixelRatio||1,1.5);c.width=innerWidth*r;c.height=innerHeight*r;gl.viewport(0,0,c.width,c.height)};
  size();addEventListener("resize",size);document.body.prepend(c);
  const frame=now=>{requestAnimationFrame(frame);if(!img||document.hidden||now-last<33)return;last=now;
   const box=innerWidth/innerHeight,ph=img.width/img.height,fx=forest?.84:focus;let sx=1,sy=1;if(box<ph)sx=box/ph;else sy=ph/box;
   const wl=forest?.61:.585,now_=now/1000;map=[sx,sy,(1-sx)*fx,(1-sy)*.5,wl];gl.uniform4f(uM,sx,sy,map[2],map[3]);gl.uniform1f(uA,img.width/img.height);gl.uniform3fv(uR,rings.map((v,i)=>i%3===2?(v<0?-1:now_-v):v));gl.uniform1f(uT,now/1000);gl.uniform1f(uW,forest?.61:.585);gl.drawArrays(gl.TRIANGLES,0,3)};
  water=t=>{rings.fill(-1);const id=++token,i=new Image();img=null;gl.clear(gl.COLOR_BUFFER_BIT);i.onload=()=>{if(id!==token)return;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,i);img=i;forest=t[4];focus=THEMES.indexOf(t)>=FAITH?.88:.78};i.src=base+"img/scenes/"+t[0]+".webp"};
  water(read());requestAnimationFrame(frame);
 }
 /* Christmas only: mistletoe hangs from the top of the page and the snow falls from under it */
 let sprig=null;
 function mistletoe(){
  const on=document.documentElement.dataset.theme==="christmas"&&document.body.hasAttribute("data-water");
  if(on&&!sprig){sprig=document.createElement("img");sprig.id="jwtMistletoe";sprig.alt="";sprig.setAttribute("aria-hidden","true");sprig.src=base+"img/mistletoe.svg";document.body.append(sprig)}
  if(!sprig)return;sprig.hidden=!on;
  /* on phones it hangs from whatever bar is at the top, so the bar never cuts it */
  if(on&&innerWidth<=700&&!document.body.classList.contains("home")){const bar=[...document.querySelectorAll("nav,header")].filter(n=>getComputedStyle(n).position!=="static").map(n=>n.getBoundingClientRect()).filter(r=>r.height&&r.height<180&&r.top<170&&r.width>innerWidth*.6).sort((a,b)=>b.bottom-a.bottom)[0];sprig.style.top=bar?bar.bottom+scrollY+"px":""}else sprig.style.top="";
 }
 /* embers, gold dust, motes of light or snow: a few points on one small canvas */
 function motes(){
  if(!document.body.hasAttribute("data-water"))return;
  mistletoe();addEventListener("jwt:theme",mistletoe);document.addEventListener("click",()=>setTimeout(mistletoe,30));
  if(matchMedia("(prefers-reduced-motion:reduce)").matches||navigator.connection?.saveData)return;
  const c=document.createElement("canvas"),x=c.getContext("2d");c.id="jwtMotes";c.setAttribute("aria-hidden","true");document.body.prepend(c);let P=[],kind="",last=0;
  const C={ember:[255,132,48],gold:[255,214,130],light:[226,242,255],snow:[255,255,255]},size=()=>{c.width=innerWidth;c.height=innerHeight};size();addEventListener("resize",size);
  const flake=document.createElement("canvas");flake.width=flake.height=32;{const f=flake.getContext("2d"),g=f.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,"rgba(255,255,255,1)");g.addColorStop(.38,"rgba(255,255,255,.92)");g.addColorStop(.7,"rgba(244,250,255,.28)");g.addColorStop(1,"rgba(235,245,255,0)");f.fillStyle=g;f.fillRect(0,0,32,32)}
  /* snow has depth: small far flakes drift slowly, large near ones fall faster. A third start under the mistletoe. */
  const snow=any=>{const z=Math.random()**1.7,b=sprig&&!sprig.hidden?sprig.getBoundingClientRect():null,under=b&&b.width&&b.bottom>0&&Math.random()<.34;
   return{z,x:under?b.left+b.width*(.08+Math.random()*.84):Math.random()*innerWidth*1.1-innerWidth*.05,y:under?b.top+b.height*(.45+Math.random()*.4)+(any?Math.random()**1.5*innerHeight*.8:0):any?Math.random()*innerHeight:-12,r:1.5+z*4.6,v:20+z*48,s:7+z*16,w:Math.random()*6.3,a:.5+z*.45,in:any||!under?1:0}};
  const born=(k,any)=>k==="snow"?snow(any):({x:innerWidth*(k==="light"?.35+Math.random()*.65:.62+Math.random()*.34),y:k==="light"?(any?Math.random()*.6:-.02)*innerHeight:innerHeight*(any?Math.random()*.6:.55),r:.6+Math.random()*(k==="light"?2.2:1.5),v:(k==="light"?7:-16)*(.5+Math.random()),w:Math.random()*6.3,l:any?Math.random():0,d:7+Math.random()*7});
  const frame=now=>{requestAnimationFrame(frame);const k=read()[5]||"";if(document.hidden||now-last<(k==="snow"?15:33))return;const dt=Math.min(.1,(now-last)/1000);last=now;if(k!==kind){kind=k;P=k?Array.from({length:k==="snow"?Math.round(Math.min(150,60+innerWidth/14)):k==="ember"?26:18},()=>born(k,1)):[]}x.clearRect(0,0,c.width,c.height);if(!k)return;
   if(k==="snow"){const wind=Math.sin(now/9000)*9;for(let i=0;i<P.length;i++){const p=P[i];p.y+=p.v*dt;p.x+=(Math.sin(now/1500+p.w)*p.s+wind*(.4+p.z))*dt;p.in=Math.min(1,p.in+dt*1.6);if(p.y>innerHeight+12){P[i]=snow();continue}x.globalAlpha=p.a*p.in*Math.min(1,(innerHeight+12-p.y)/90);const d=p.r*2.6;x.drawImage(flake,p.x-d/2,p.y-d/2,d,d)}x.globalAlpha=1;return}
   for(let i=0;i<P.length;i++){const p=P[i];p.l+=dt/p.d;if(p.l>=1){P[i]=born(k);continue}p.y+=p.v*dt;p.x+=Math.sin(now/1700+p.w)*9*dt;const a=Math.sin(p.l*Math.PI)*(.45+.35*Math.sin(now/260+p.w*3)*(k==="ember"?1:.35));x.beginPath();x.arc(p.x,p.y,p.r,0,6.3);x.fillStyle="rgba("+C[k]+","+Math.max(0,a)+")";x.shadowBlur=9;x.shadowColor="rgb("+C[k]+")";x.fill()}};requestAnimationFrame(frame);
 }
 const ready=()=>{gallery();apply.done=false;apply();startWater();motes();
  if(!document.documentElement.classList.contains("screen-mode")){const t=document.createElement("script");t.src=base+"js/jwt-touch.js";document.head.append(t);const p=document.createElement("script");p.src=base+"js/jwt-phone.js";document.head.append(p);const l=document.createElement("link");l.rel="stylesheet";l.href=base+"css/jwt-phone.css";document.head.append(l);const u=document.createElement("script");u.src=base+"js/jwt-update.js";document.head.append(u);const k=document.createElement("link");k.rel="stylesheet";k.href=base+"css/jwt-update.css";document.head.append(k)}
  /* older pages change jwt_theme from their own controls */
  document.addEventListener("change",()=>setTimeout(apply));document.addEventListener("click",()=>setTimeout(apply));};
 document.readyState==="loading"?addEventListener("DOMContentLoaded",ready):ready();
})();
