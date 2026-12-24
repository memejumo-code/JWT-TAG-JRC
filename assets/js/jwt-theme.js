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
  ["light","Light Linen","Bright, quiet morning","#fdf9f0",0]];
 const root=document.documentElement,base=new URL("..",document.currentScript.src).href;
 const read=()=>{let t=null;try{t=localStorage.getItem("jwt_theme")}catch{}return THEMES.find(x=>x[0]===t)||THEMES[0]};
 let water=null;
 function apply(){
  const t=read();if(root.dataset.theme===t[0]&&apply.done===!!document.body)return;
  root.dataset.theme=t[0];
  const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=t[3];
  if(!document.body)return;
  apply.done=true;
  THEMES.forEach(x=>document.body.classList.toggle("theme-"+x[0],x===t));
  document.querySelectorAll("#studioTheme,#themePicker").forEach(s=>{s.value=t[0]});
  document.querySelectorAll(".atmos-tile").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.id===t[0])));
  if(water)water(t);
 }
 function choose(id){try{localStorage.setItem("jwt_theme",id)}catch{}root.dataset.theme="";apply()}
 apply();
 addEventListener("storage",e=>{if(e.key==="jwt_theme")apply()});

 function gallery(){
  let openers=[...document.querySelectorAll("[data-atmosphere]")];
  if(!openers.length&&document.body.hasAttribute("data-atmosphere-button")){
   const f=document.createElement("button");f.type="button";f.className="atmos-fab";
   f.innerHTML='<svg aria-hidden="true"><use href="'+base+'icons/jwt-icons.svg#palette"/></svg>Theme';document.body.append(f);openers=[f];
  }
  if(!openers.length)return;
  const p=document.createElement("section");p.className="atmos";p.setAttribute("aria-label","Choose a theme");
  p.innerHTML='<div class="atmos-head"><h2>Choose your sanctuary</h2><button type="button" class="atmos-close">Done</button></div><div class="atmos-list">'+THEMES.map(t=>`<button type="button" class="atmos-tile" data-id="${t[0]}" aria-pressed="false"><img alt="" loading="lazy" width="320" height="179" src="${base}img/scenes/${t[0]}-thumb.webp"><b>${t[1]}</b><span>${t[2]}</span></button>`).join("")+"</div>";
  document.body.append(p);let from=null;
  const close=()=>{p.classList.remove("open");if(from)from.focus();from=null};
  openers.forEach(o=>o.addEventListener("click",e=>{e.stopPropagation();from=o;p.classList.add("open");(p.querySelector("[aria-pressed=true]")||p.querySelector(".atmos-tile")).focus({preventScroll:true})}));
  p.addEventListener("click",e=>{const t=e.target.closest(".atmos-tile");if(t)choose(t.dataset.id)});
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
  gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,`precision highp float;varying vec2 v;uniform sampler2D s;uniform vec4 m;uniform float t,w;
   void main(){vec2 u=v*m.xy+m.zw;float d=(u.y-w)/(1.-w);if(d<=0.){gl_FragColor=vec4(0.);return;}
   float k=1./(d+.09),a=smoothstep(0.,.5,d);
   float x=sin(k*26.+t*1.1+u.x*7.)*.5+sin(k*41.-t*1.5+u.x*17.)*.3+sin(u.x*46.+k*13.+t*.8)*.2;
   vec2 q=u+vec2(x*.0042,x*.0026)*a;q.y=max(q.y,w+.002);
   vec3 c=texture2D(s,q).rgb;c+=c*x*.07*a;float o=smoothstep(.02,.16,d);gl_FragColor=vec4(c*o,o);}`));
  gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return;gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.bindAttribLocation(pr,0,"p");gl.vertexAttribPointer(gl.getAttribLocation(pr,"p"),2,gl.FLOAT,false,0,0);
  const U=n=>gl.getUniformLocation(pr,n),uM=U("m"),uT=U("t"),uW=U("w");
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR]].forEach(x=>gl.texParameteri(gl.TEXTURE_2D,...x));
  let img=null,forest=1,last=0,token=0;
  const size=()=>{const r=Math.min(devicePixelRatio||1,1.5);c.width=innerWidth*r;c.height=innerHeight*r;gl.viewport(0,0,c.width,c.height)};
  size();addEventListener("resize",size);document.body.prepend(c);
  const frame=now=>{requestAnimationFrame(frame);if(!img||document.hidden||now-last<33)return;last=now;
   const box=innerWidth/innerHeight,ph=img.width/img.height,fx=forest?.84:.78;let sx=1,sy=1;if(box<ph)sx=box/ph;else sy=ph/box;
   gl.uniform4f(uM,sx,sy,(1-sx)*fx,(1-sy)*.5);gl.uniform1f(uT,now/1000);gl.uniform1f(uW,forest?.61:.585);gl.drawArrays(gl.TRIANGLES,0,3)};
  water=t=>{const id=++token,i=new Image();img=null;gl.clear(gl.COLOR_BUFFER_BIT);i.onload=()=>{if(id!==token)return;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,i);img=i;forest=t[4]};i.src=base+"img/scenes/"+t[0]+".webp"};
  water(read());requestAnimationFrame(frame);
 }
 const ready=()=>{gallery();apply.done=false;apply();startWater();
  /* older pages change jwt_theme from their own controls */
  document.addEventListener("change",()=>setTimeout(apply));document.addEventListener("click",()=>setTimeout(apply));};
 document.readyState==="loading"?addEventListener("DOMContentLoaded",ready):ready();
})();
