/* Living scenes. Each one is drawn by the phone itself, softly and at a low size, behind the page.
   It rests when the app is not in view, when the phone asks for less motion or data, and when the member turns motion off. */
(()=>{
 const HEAD=`precision highp float;uniform vec2 r;uniform float t;
 float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 float f4(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
 float ray(vec2 d,float a,float w){float x=atan(d.x,-d.y)-a;return exp(-x*x/w);}
 vec3 beams(vec2 p,vec3 A,vec3 B,vec3 C){vec3 c=vec3(0.);float haze=.55+.75*f4(p*2.2+vec2(t*.05,-t*.03));
  for(int i=0;i<7;i++){float k=float(i),sw=sin(t*(.13+.02*k)+k*1.7)*.34;vec2 o=vec2(-1.05+k*.35,.62),d=p-o;float L=length(d);float b=ray(d,sw,.0042+.002*L)*exp(-L*.72);
   vec3 q=mod(k,3.)<.5?A:mod(k,3.)<1.5?B:C;c+=q*b*haze*1.05;c+=q*exp(-L*L*420.)*.9;}
  float fl=smoothstep(-.28,-.5,p.y);c+=mix(A,B,.5+.5*sin(p.x*2.+t*.1))*fl*.13*haze;return c;}
 `;
 const S={
 glory:`vec3 scene(vec2 u,vec2 p){vec2 o=vec2(.42,.62),d=p-o;float a=atan(d.x,-d.y),L=length(d);
  float k=n(vec2(a*7.+t*.05,t*.06))*.55+n(vec2(a*17.-t*.07,3.+t*.05))*.45;k=smoothstep(.28,.95,k);
  vec3 c=mix(vec3(.055,.03,.012),vec3(.22,.12,.035),exp(-L*1.1));c+=vec3(1.,.74,.36)*k*exp(-L*1.35)*.95;c+=vec3(1.,.9,.66)*exp(-L*L*7.)*.85;
  c*=.78+.4*f4(p*1.7+vec2(t*.02,t*.03));return c;}`,
 newsong:`vec3 scene(vec2 u,vec2 p){vec3 c=mix(vec3(.012,.03,.05),vec3(.02,.05,.09),u.y);vec2 g=floor(u*r/r.y*170.);float s=h(g);c+=step(.9955,s)*(.35+.4*sin(t*.8+s*900.))*u.y;
  for(int i=0;i<3;i++){float k=float(i),x=p.x*1.25+k*.9,w=f4(vec2(x*1.1+t*.035,k*4.+t*.022));float y=u.y-(.34+.15*k+.34*(w-.45));float fold=.45+.75*n(vec2(x*13.+w*9.,t*.13+k));
   float b=smoothstep(-.015,.03,y)*exp(-max(y,0.)*(4.6-k*.6))*fold;c+=b*mix(vec3(.12,.95,.55),vec3(.55,.28,.95),clamp(y*2.6+k*.22,0.,1.))*(.62-.1*k);}
  float m=.13+.07*f4(vec2(p.x*2.1+4.,1.));c=mix(vec3(.006,.013,.02),c,smoothstep(m-.004,m+.006,u.y));return c;}`,
 living:`vec3 scene(vec2 u,vec2 p){float d=1.-u.y,z=.62+d*.55;vec2 q=mod(vec2(p.x/z,p.y/z*1.5)*4.4,6.2832)-250.,i=q;float c=1.,T=t*.34+23.;for(int k=0;k<4;k++){float s=T*(1.-3.5/float(k+1));i=q+vec2(cos(s-i.x)+sin(s+i.y),sin(s-i.y)+cos(s+i.x));c+=1./length(vec2(q.x/(sin(i.x+s)*200.),q.y/(cos(i.y+s)*200.)));}
  c=1.17-pow(c/4.,1.4);c=clamp(pow(abs(c),8.),0.,1.);vec3 b=mix(vec3(.005,.085,.125),vec3(.03,.36,.40),u.y*u.y+.08);float a=.35+.8*f4(p*1.2+t*.025);b+=vec3(.55,.95,.88)*c*.42*a;
  b+=vec3(.5,.95,.88)*(ray(p-vec2(.4,1.),-.25+.05*sin(t*.2),.02)+.7*ray(p-vec2(.4,1.),.12+.04*sin(t*.17+2.),.012)+.6*ray(p-vec2(.4,1.),-.62,.016))*.15;return b;}`,
 heavens:`vec3 scene(vec2 u,vec2 p){float a=.5;vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*p;q.x+=t*.0035;float band=exp(-q.y*q.y*9.),d=f4(q*3.2),e=f4(q*7.+9.);
  vec3 c=mix(vec3(.012,.016,.045),vec3(.03,.03,.09),u.y);c+=band*(vec3(.30,.24,.46)*d*1.0+vec3(.5,.34,.3)*pow(d,3.)*1.5)*(1.-.75*smoothstep(.45,.75,e));
  for(int i=0;i<3;i++){float k=float(i),s=70.+k*60.;vec2 z=q*s,g=floor(z),f=fract(z)-.5;float v=h(g+k*31.);vec2 o=(vec2(h(g+3.),h(g+7.))-.5)*.6;float on=step(.93-band*.09,v);c+=on*exp(-dot(f-o,f-o)*(46.-k*8.))*(.55+.45*sin(t*(.6+v*1.5)+v*600.))*mix(vec3(.75,.85,1.),vec3(1.,.86,.66),h(g+11.))*(1.1-.25*k);}
  float T=t/11.,K=floor(T),F=fract(T)*9.;if(F<1.){vec2 A=vec2(-.5+h(vec2(K,2.))*1.0,.46-h(vec2(K,5.))*.2),D=normalize(vec2(-.8,-.42)),w=p-A-D*F*.8;float l=dot(w,-D),m=abs(dot(w,vec2(-D.y,D.x)));c+=smoothstep(0.,.02,l)*exp(-l*9.)*exp(-m*m*90000.)*sin(F*3.14)*1.3;}
  float m=.10+.10*f4(vec2(p.x*1.7+2.,3.));return mix(vec3(.006,.008,.02),c,smoothstep(m-.003,m+.005,u.y));}`,
 rain:`vec3 scene(vec2 u,vec2 p){vec3 c=mix(vec3(.02,.035,.055),vec3(.045,.075,.11),u.y);for(int i=0;i<9;i++){float k=float(i);vec2 o=vec2(-1.+k*.25+.07*sin(k*5.),-.22+.34*h(vec2(k,3.)));float R=.045+.05*h(vec2(k,9.)),d=length(p-o);float b=smoothstep(R,R-.012,d)*(.75+.25*smoothstep(R*.55,R,d));c+=b*(mod(k,3.)<.5?vec3(1.,.62,.24):mod(k,3.)<1.5?vec3(.28,.6,.9):vec3(.95,.8,.55))*(.34+.06*sin(t*.4+k*2.));}
  for(int i=0;i<3;i++){float k=float(i),s=26.+k*20.;vec2 z=vec2((p.x+p.y*.06)*s,p.y*(1.5+k*.4)+t*(1.55-.3*k)+h(vec2(floor((p.x+p.y*.06)*s),k))*9.);float v=h(floor(z)+k*17.),x=fract(z.x)-.5,y=fract(z.y);c+=step(.52,v)*exp(-x*x*90.)*smoothstep(0.,.12,y)*smoothstep(.55,.12,y)*vec3(.62,.78,.9)*(.24-.05*k);}
  return c*(.95+.3*f4(p*1.4+t*.02));}`,
 incense:`vec3 scene(vec2 u,vec2 p){vec2 q=p*1.25-vec2(.2,t*.045);float a=f4(q*1.3),b=f4(q*1.7+vec2(a*2.1,a*1.6-t*.02)),c=f4(q*2.1+vec2(b*2.4,-b*1.9)+3.);float s=smoothstep(.34,.86,c*.62+b*.5);
  float L=length(p-vec2(.5,-.42));vec3 v=mix(vec3(.045,.028,.035),vec3(.12,.06,.05),exp(-L*1.4));v+=mix(vec3(.42,.30,.36),vec3(1.,.66,.34),exp(-L*1.9))*s*(.30+.95*exp(-L*1.2));v+=vec3(1.,.55,.2)*exp(-L*L*30.)*.5*(.9+.1*sin(t*2.3));return v;}`,
 clouds:`vec3 scene(vec2 u,vec2 p){vec3 c=mix(vec3(.96,.62,.42),vec3(.13,.19,.36),smoothstep(.36,.96,u.y));float L=length(p-vec2(.45,.02));c+=vec3(1.,.72,.42)*exp(-L*3.2)*.65;
  for(int i=0;i<4;i++){float k=float(i),y=.50-k*.125;vec2 q=vec2(p.x*(1.5-.18*k)+t*(.008+.006*k)+k*5.,k*3.);float e=y+.16*(f4(q*1.9)-.42)+.03*(n(q*11.)-.5);float m=smoothstep(e+.012,e-.012,u.y),d=clamp((e-u.y)*4.6,0.,1.);
   vec3 z=mix(mix(vec3(1.,.78,.6),vec3(.62,.44,.52),d),vec3(.17,.17,.30),k*.27);z*=.86+.28*f4(vec2(p.x*3.+t*.02+k,u.y*8.));c=mix(c,z,m);}return c*.9;}`,
 praise:`vec3 scene(vec2 u,vec2 p){return vec3(.016,.012,.04)+beams(p,vec3(.25,.42,1.),vec3(.95,.22,.72),vec3(.45,.25,1.));}`,
 goldstage:`vec3 scene(vec2 u,vec2 p){return vec3(.035,.02,.008)+beams(p,vec3(1.,.68,.26),vec3(1.,.86,.58),vec3(.95,.45,.14));}`,
 bluestage:`vec3 scene(vec2 u,vec2 p){return vec3(.006,.022,.045)+beams(p,vec3(.12,.62,1.),vec3(.62,.9,1.),vec3(.1,.85,.8));}`,
 citylights:`vec3 scene(vec2 u,vec2 p){vec3 c=mix(vec3(.05,.03,.05),vec3(.015,.018,.045),u.y);for(int i=0;i<34;i++){float k=float(i),a=h(vec2(k,1.7)),b=h(vec2(k,8.1)),z=h(vec2(k,4.4));vec2 o=vec2((a-.5)*2.3+sin(t*.05+k)*.03,-.46+b*b*.85+sin(t*.07+k*2.)*.02);float R=.022+z*.075,d=length(p-o);float g=smoothstep(R,R*.86,d)*(.6+.4*smoothstep(R*.5,R*.9,d));vec3 q=z<.4?vec3(1.,.63,.25):z<.7?vec3(1.,.36,.3):z<.87?vec3(.35,.62,1.):vec3(1.,.88,.66);c+=q*g*(.26+.34*a)*(.8+.2*sin(t*.5+k*3.));c+=q*exp(-d*d*60.)*.035;}return c;}`
 };
 const VERT="attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}",MAIN="\nvoid main(){vec2 u=gl_FragCoord.xy/r,p=(gl_FragCoord.xy-.5*r)/r.y;if(r.x<r.y)p=p*.86+vec2(.3,0.);vec3 c=scene(u,p);c=c/(1.+max(c-1.,0.)*.7);c+=(h(gl_FragCoord.xy+fract(t))-.5)/200.;gl_FragColor=vec4(c,1.);}";
 function make(canvas,src){const gl=canvas.getContext("webgl",{alpha:false,antialias:false,depth:false,powerPreference:"low-power",preserveDrawingBuffer:!!window.JWTStill});if(!gl)return null;
  const sh=(k,s)=>{const x=gl.createShader(k);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x};
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);
  const vs=sh(gl.VERTEX_SHADER,VERT);let pr,R,T;
  const use=body=>{const q=gl.createProgram();gl.attachShader(q,vs);gl.attachShader(q,sh(gl.FRAGMENT_SHADER,HEAD+body+MAIN));gl.bindAttribLocation(q,0,"p");gl.linkProgram(q);if(!gl.getProgramParameter(q,gl.LINK_STATUS))throw Error("link");gl.useProgram(q);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);if(pr)gl.deleteProgram(pr);pr=q;R=gl.getUniformLocation(q,"r");T=gl.getUniformLocation(q,"t")};
  use(src);return{use,draw(t){gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(R,canvas.width,canvas.height);gl.uniform1f(T,t);gl.drawArrays(gl.TRIANGLES,0,3)},lost:()=>gl.isContextLost()}}
 window.JWTLive={scenes:S,make};if(window.JWTStill)return;

 const still=matchMedia("(prefers-reduced-motion:reduce)");let c=null,E=null,kind="",raf=0,last=0,scale=1,slow=0,seen=0;
 const small=()=>Math.min(innerWidth,innerHeight)<620,allowed=()=>!still.matches&&!navigator.connection?.saveData&&window.JWTMotion?.()!==false;
 const size=()=>{if(!c)return;const long=Math.max(innerWidth,innerHeight),k=Math.min(1,(small()?460:880)/long)*scale;c.width=Math.max(2,Math.round(innerWidth*k));c.height=Math.max(2,Math.round(innerHeight*k))};
 const stop=()=>{cancelAnimationFrame(raf);clearTimeout(raf);raf=0;if(c)c.classList.remove("on")};
 /* a phone that cannot keep up first gets a smaller picture, then the still one */
 const wait=ms=>setTimeout(()=>{raf=requestAnimationFrame(frame)},ms-12);
 function frame(now){raf=wait(document.hidden?500:small()?62:33);if(document.hidden||window.JWTRest?.()){last=now;return}const gap=now-last;last=now;const a=performance.now();E.draw(40+now/1000%3000);const cost=Math.max(performance.now()-a,gap>140&&gap<1000?60:0);seen++;slow=slow*.9+(cost>26?1:0)*.1;if(seen>25&&slow>.6){slow=0;seen=0;if(scale>.6){scale*=.6;size()}else{kind="";stop()}}}
 function set(){const k=document.documentElement.dataset.live||"";if(!k||!S[k]||!allowed()){kind="";stop();return}if(k===kind)return;kind=k;
  try{if(!c){c=document.createElement("canvas");c.id="jwtLive";c.setAttribute("aria-hidden","true");document.body.prepend(c);size();addEventListener("resize",size);E=make(c,S[k]);if(!E)throw 0;c.addEventListener("webglcontextlost",()=>{stop();kind="";c.remove();c=null})}else E.use(S[k]);seen=0;slow=0;scale=1;size();E.draw(40);c.classList.add("on");if(!raf)raf=requestAnimationFrame(frame)}catch(e){kind="";stop()}}
 addEventListener("jwt:theme",()=>setTimeout(set));addEventListener("jwt:motion",set);still.addEventListener?.("change",set);set();
})();
