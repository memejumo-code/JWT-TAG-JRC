/* The JWT band: chords and their numbers, and a small band that plays them. Used by the Song Room and the Workshop. Everything sounds from the device itself, so it works without internet. */
(()=>{
"use strict";
/* ---------- chords ---------- */
const SH=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"],FL=["C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"],mod=n=>((n%12)+12)%12;
const pc=n=>{const m=/^([A-G])([#b♯♭]?)/.exec(String(n||""));if(!m)return-1;return mod({C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[1]]+(/[#♯]/.test(m[2])?1:/[b♭]/.test(m[2])?-1:0))};
const flats=(key,minor)=>[5,10,3,8,1].includes(mod(pc(key)+(minor?3:0)))||/b|♭/.test(key||""),name=(p,f)=>(f?FL:SH)[mod(p)];
const QUAL=[["maj9",[0,4,7,11,14]],["maj7",[0,4,7,11]],["M7",[0,4,7,11]],["m7b5",[0,3,6,10]],["dim7",[0,3,6,9]],["dim",[0,3,6]],["°7",[0,3,6,9]],["°",[0,3,6]],["aug",[0,4,8]],["+",[0,4,8]],["m11",[0,3,7,10,14,17]],["m9",[0,3,7,10,14]],["m7",[0,3,7,10]],["m6",[0,3,7,9]],["madd9",[0,3,7,14]],["m",[0,3,7]],["7sus4",[0,5,7,10]],["9sus4",[0,5,7,10,14]],["sus2",[0,2,7]],["sus4",[0,5,7]],["sus",[0,5,7]],["add9",[0,4,7,14]],["7#9",[0,4,7,10,15]],["7b9",[0,4,7,10,13]],["7#5",[0,4,8,10]],["13",[0,4,10,14,21]],["11",[0,5,7,10,14]],["9",[0,4,7,10,14]],["7",[0,4,7,10]],["6",[0,4,7,9]],["2",[0,2,4,7]],["5",[0,7]],["",[0,4,7]]];
function parse(s){const m=/^([A-G][#b♯♭]?)([^/]*)(?:\/([A-G][#b♯♭]?))?$/.exec(String(s||"").trim());if(!m)return null;let q=m[2].replace("min","m").replace(/^-/,"m");const hit=QUAL.find(x=>x[0]===q)||QUAL.find(x=>x[0]&&q.startsWith(x[0]))||QUAL.at(-1);return{root:pc(m[1]),q,set:hit[1],bass:m[3]?pc(m[3]):pc(m[1]),slash:!!m[3],minor:hit[1].includes(3)&&!hit[1].includes(4)}}
const move=(s,n,f)=>{const c=parse(s);return c?name(c.root+n,f)+c.q+(c.slash?"/"+name(c.bass+n,f):""):s};
const NUM=["1","b2","2","b3","3","4","#4","5","b6","6","b7","7"];
const number=(s,key,minor)=>{const c=parse(s);if(!c)return"";const k=pc(key)+(minor?3:0),d=NUM[mod(c.root-k)];return d+(c.minor?"m":"")+(/dim|°/.test(c.q)?"°":"")+(c.slash?"/"+NUM[mod(c.bass-k)]:"")};
/* the seven chords of a key, and what usually follows each of them in worship and gospel songs */
const family=(key,minor)=>{const k=pc(key)+(minor?3:0),f=flats(key,minor);return[[0,""],[2,"m"],[4,"m"],[5,""],[7,""],[9,"m"],[11,"dim"]].map(([d,q],i)=>({name:name(k+d,f)+q,deg:i+1}))};
const NEXT={1:[[5,"",""],[4,"",""],[6,"m",""],[5,"","7"],[1,"","3"]],2:[[5,"",""],[4,"",""],[1,"","3"],[5,"7sus4",""]],3:[[6,"m",""],[4,"",""],[2,"m",""]],4:[[1,"",""],[5,"",""],[2,"m",""],[1,"","3"],[4,"m",""]],5:[[1,"",""],[6,"m",""],[4,"",""],[3,"7",""]],6:[[4,"",""],[2,"m7",""],[5,"",""],[1,"","5"]],7:[[1,"",""],[3,"7",""],[6,"m",""]]},STEP=[0,0,2,4,5,7,9,11];
const next=(s,key,minor)=>{const c=parse(s),k=pc(key)+(minor?3:0),f=flats(key,minor),mk=([d,q,b])=>name(k+STEP[d],f)+q+(b?"/"+name(k+STEP[b],f):"");if(!c)return[[1,"",""],[6,"m",""],[4,"",""],[5,"",""]].map(mk);const d=mod(c.root-k),i=STEP.indexOf(d,1);return(NEXT[i<1?1:i]||NEXT[1]).map(mk).filter(x=>x!==s)};
/* the notes of a chord near the hands' last place, so the harmony moves smoothly */
function voicing(s,last,lo=53,hi=74){const c=parse(s);if(!c)return{bass:null,notes:last||[]};const p=[...new Set(c.set.map(x=>mod(c.root+x)))],use=p.length>4?p.filter(x=>x!==c.root):p,mid=last?.length?last.reduce((a,b)=>a+b)/last.length:63;let best=null;for(let inv=0;inv<use.length;inv++)for(let o=-1;o<2;o++){let n=48+o*12+use[inv];const L=[n];for(let i=1;i<use.length;i++){let x=use[(inv+i)%use.length];while(mod(n)!==x)n++;L.push(n)}if(L[0]<lo||L.at(-1)>hi)continue;const d=Math.abs(L.reduce((a,b)=>a+b)/L.length-mid);if(!best||d<best.d)best={d,L}}return{bass:36+mod(c.bass-4)+4-(mod(c.bass-4)+4>=12+4?12:0),notes:best?best.L:use.map(x=>60+x)}}

/* ---------- sound ---------- */
let ctx=null,out=null,wet=null,noise=null;
function on(){if(!ctx){ctx=new(window.AudioContext||window.webkitAudioContext)();const c=ctx.createDynamicsCompressor();c.threshold.value=-16;c.ratio.value=3.2;out=ctx.createGain();out.gain.value=.85;out.connect(c).connect(ctx.destination);
 const len=ctx.sampleRate*2.1|0,b=ctx.createBuffer(2,len,ctx.sampleRate);for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len)**3.2}const r=ctx.createConvolver();r.buffer=b;wet=ctx.createGain();wet.gain.value=.26;wet.connect(r).connect(c);
 noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const n=noise.getChannelData(0);for(let i=0;i<n.length;i++)n[i]=Math.random()*2-1}if(ctx.state==="suspended")ctx.resume();return ctx}
const hz=m=>440*2**((m-69)/12);
function voice(t,dur,vol,{a=.005,d=.3,s=.4,r=.18,cut=4000,to=0,send=.5,pan=0}={}){const g=ctx.createGain(),f=ctx.createBiquadFilter(),p=ctx.createStereoPanner?.();f.type="lowpass";f.frequency.setValueAtTime(cut,t);if(to)f.frequency.exponentialRampToValueAtTime(to,t+Math.max(.05,d));g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+a);g.gain.setTargetAtTime(vol*s,t+a,d/3);g.gain.setTargetAtTime(0,t+Math.max(a,dur),r/3);f.connect(g);let e=g;if(p){p.pan.value=pan;g.connect(p);e=p}e.connect(out);if(send){const w=ctx.createGain();w.gain.value=send;e.connect(w).connect(wet)}return{in:f,end:t+dur+r*2.4}}
const osc=(v,type,f,t,gain=1,det=0)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=f;o.detune.value=det;g.gain.value=gain;o.connect(g).connect(v.in);o.start(t);o.stop(v.end);return o};
const live=new Set;
const I={
 keys(m,t,dur,vol=.2){const v=voice(t,dur,vol,{d:1.5,s:.12,r:.3,cut:Math.min(9000,hz(m)*9),to:hz(m)*3,send:.42,pan:(m-60)/60});osc(v,"triangle",hz(m),t,.8);osc(v,"sine",hz(m)*2,t,.34);osc(v,"sine",hz(m)*3.003,t,.12);osc(v,"sine",hz(m)*1.001,t,.4)},
 pad(m,t,dur,vol=.05){const v=voice(t,dur,vol,{a:.5,d:1,s:.9,r:1.1,cut:1500,send:.9});osc(v,"sawtooth",hz(m),t,.5,-7);osc(v,"sawtooth",hz(m),t,.5,8);osc(v,"triangle",hz(m)/2,t,.4)},
 bass(m,t,dur,vol=.34){const v=voice(t,dur,vol,{a:.008,d:.5,s:.5,r:.09,cut:900,to:380,send:.04});osc(v,"triangle",hz(m),t,.9);osc(v,"sine",hz(m),t,.6);osc(v,"square",hz(m),t,.09)},
 guitar(m,t,dur,vol=.13){const v=voice(t,dur,vol,{a:.003,d:.7,s:.1,r:.16,cut:Math.min(8000,hz(m)*11),to:hz(m)*2.2,send:.35,pan:.25});osc(v,"sawtooth",hz(m),t,.34);osc(v,"triangle",hz(m),t,.8);osc(v,"square",hz(m)*2,t,.07)},
 voice(m,t,dur,vol=.13){const v=voice(t,dur,vol,{a:.07,d:.4,s:.85,r:.2,cut:1700,send:.6}),o=osc(v,"sawtooth",hz(m),t,.42),q=osc(v,"triangle",hz(m),t,.7),l=ctx.createOscillator(),g=ctx.createGain();l.frequency.value=5.2;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(dur>.6?14:0,t+.5);l.connect(g);g.connect(o.detune);g.connect(q.detune);l.start(t);l.stop(v.end)},
 kick(t,vol=.8){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(130,t);o.frequency.exponentialRampToValueAtTime(43,t+.11);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+.34);o.connect(g).connect(out);o.start(t);o.stop(t+.36)},
 hit(t,vol,type,f,q,len,send=.3){const s=ctx.createBufferSource(),b=ctx.createBiquadFilter(),g=ctx.createGain(),w=ctx.createGain();s.buffer=noise;b.type=type;b.frequency.value=f;b.Q.value=q;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);w.gain.value=send;s.connect(b).connect(g);g.connect(out);g.connect(w).connect(wet);s.start(t,Math.random()*.4,len+.05)},
 snare(t,vol=.4){I.hit(t,vol,"bandpass",2100,.7,.2);const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(230,t);o.frequency.exponentialRampToValueAtTime(150,t+.08);g.gain.setValueAtTime(vol*.7,t);g.gain.exponentialRampToValueAtTime(.001,t+.13);o.connect(g).connect(out);o.start(t);o.stop(t+.15)},
 rim(t,vol=.3){I.hit(t,vol,"bandpass",1750,7,.05,.25)},hat(t,vol=.13){I.hit(t,vol,"highpass",8200,.8,.045,.05)},open(t,vol=.13){I.hit(t,vol,"highpass",7400,.8,.28,.1)},ride(t,vol=.1){I.hit(t,vol,"bandpass",6400,2.4,.42,.2)},crash(t,vol=.26){I.hit(t,vol,"highpass",4200,.5,1.5,.6)},shaker(t,vol=.08){I.hit(t,vol,"bandpass",6900,1.5,.07,.1)},
 tom(t,vol=.5,f=120){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(f*1.5,t);o.frequency.exponentialRampToValueAtTime(f,t+.09);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+.36);o.connect(g).connect(out);g.connect(wet);o.start(t);o.stop(t+.4)},
 click(t,hi){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=hi?1700:1150;g.gain.setValueAtTime(.2,t);g.gain.exponentialRampToValueAtTime(.001,t+.05);o.connect(g).connect(out);o.start(t);o.stop(t+.06)}
};
const drum=(k,t,v)=>({k:()=>I.kick(t,v),s:()=>I.snare(t,v*.6),r:()=>I.rim(t,v*.5),h:()=>I.hat(t,v*.2),o:()=>I.open(t,v*.2),d:()=>I.ride(t,v*.17),c:()=>I.crash(t,v*.36),x:()=>I.shaker(t,v*.13),t:()=>I.tom(t,v*.6,150),f:()=>I.tom(t,v*.65,85)}[k]?.());

/* ---------- feels: 16 steps in a bar of four, 12 in 6/8 and in three. x is strong, o is soft ---------- */
const FEEL={
 worship:{name:"Slow worship",bpm:70,m:"4/4",k:"x.........x.....",s:"....x.......x...",r:"....x.......x...",h:"x.o.x.o.x.o.x.o.",bass:"x.........o.....",comp:"x.......o.......",gtr:"x...o.x.o...o.x."},
 build:{name:"Modern worship",bpm:74,m:"4/4",k:"x...x...x...x...",s:"....x.......x...",r:"....x.......x...",h:"x.x.x.x.x.x.x.x.",bass:"x.x.x.x.x.x.x.x.",comp:"x...........o...",gtr:"x.xx.xx.x.xx.xx."},
 praise:{name:"Fast praise",bpm:126,m:"4/4",k:"x.....x.x.....x.",s:"....x.......x...",r:"....x.......x...",h:"x.x.x.x.x.x.x.x.",bass:"x..x..x.x..x..x.",comp:"x..x..o.x..x..o.",gtr:"x.o.xxo.x.o.xxo."},
 sebene:{name:"Sebene, African praise",bpm:118,m:"4/4",k:"x...x...x...x...",s:"...x..x....x..x.",r:"...x..x....x..x.",h:"o.xoo.xoo.xoo.xo",bass:"x..x..x...x.x...",comp:"..x...x...x...x.",gtr:"x.xxx.xxx.xxx.xx"},
 gospel:{name:"Gospel, swung",bpm:88,m:"4/4",sw:.32,k:"x......x..x.....",s:"....x.......x..o",r:"....x.......x...",h:"x.x.x.x.x.x.x.x.",bass:"x..o..x.x..o..xo",comp:"x..o..o...x..o..",gtr:"....x.......x..."},
 six:{name:"6/8 worship",bpm:60,m:"6/8",k:"x.......o...",s:"......x.....",r:"......x.....",h:"x.o.o.x.o.o.",bass:"x.....o...o.",comp:"x.o.o.x.o.o.",gtr:"x.o.o.x.o.o."},
 hymn:{name:"Hymn, in three",bpm:92,m:"3/4",k:"x...........",s:"....o...o...",r:"....o...o...",h:"x...o...o...",bass:"x...........",comp:"x...o...o...",gtr:"x...o...o..."}};
const steps=m=>m==="4/4"?16:12,beats=m=>m==="4/4"?4:m==="6/8"?2:3,barTime=(m,bpm)=>60/bpm*beats(m);
/* everything that is still to sound stops at once, softly */
function hush(){if(!ctx||!out)return;const o=out;out=ctx.createGain();out.gain.value=.85;const c=ctx.createDynamicsCompressor();c.threshold.value=-16;c.ratio.value=3.2;out.connect(c).connect(ctx.destination);o.gain.cancelScheduledValues(ctx.currentTime);o.gain.setTargetAtTime(0,ctx.currentTime,.05);setTimeout(()=>o.disconnect(),500)}
/* bars: [{chords:[{at:0..1,name}],lane:{v,k,g,b,d} 0 to 2,energy 0..1,first,last,sec}] */
class Player{
 constructor(){this.on=false;this.timer=0;this.mute={}}
 play(bars,{bpm=72,feel="worship",m="4/4",from=0,count=false,onbar=()=>{},onend=()=>{},melody=null,loop=false}={}){on();this.stop();this.on=true;const F=FEEL[feel]||FEEL.worship,n=steps(m),T=()=>barTime(m,this.bpm||bpm);this.bpm=bpm;let i=from,t=ctx.currentTime+.09,last=null,lastBass=null;if(count){const b=beats(m)===2?6:beats(m);for(let c=0;c<b;c++)I.click(t+c*T()/b,!c);t+=T()}const tick=[];
  const bar=(x,t)=>{const L=T(),st=L/n,e=x.energy??.6,l={v:1,k:1,g:1,b:1,d:1,...x.lane};for(const k in this.mute)if(this.mute[k])l[k]=0;const at=s=>t+s*st+((F.sw&&s%2)?st*F.sw:0),C=x.chords.length?x.chords:last?[{at:0,name:last.name}]:[];
   C.forEach((c,j)=>{const a=c.at*n|0,z=(C[j+1]?.at??1)*n|0,v=voicing(c.name,last?.notes),len=(z-a)*st;last={name:c.name,notes:v.notes};
    if(l.k){v.notes.forEach((q,w)=>I.keys(q,at(a)+w*.006,len*.96,.07+.09*e*l.k/2+.02));if(l.k>1)v.notes.forEach(q=>I.pad(q,at(a),len,.012+.03*e));for(let s=a+1;s<z;s++){const h=F.comp[s%n];if(h!=="."&&h&&(l.k>1||h==="x")&&e>.3)v.notes.slice(-3).forEach(q=>I.keys(q,at(s),st*2.2,(h==="x"?.075:.045)*(.5+e)))}}
    if(l.g){for(let s=a;s<z;s++){const h=F.gtr[s%n];if(h&&h!=="."&&(l.g>1||s%4===0)){const N=v.notes.map(q=>q+(q<60?12:0));if(l.g===1)I.guitar(N[(s/2|0)%N.length],at(s),st*3,.09+.05*e);else N.forEach((q,w)=>I.guitar(q,at(s)+w*.008*(s%4?-1:1)+(s%4?.03:0),st*1.7,(h==="x"?.055:.034)*(.6+e*.7)))}}}
    if(l.b){const root=v.bass<40?v.bass:v.bass;for(let s=a;s<z;s++){const h=F.bass[s%n];if(s===a||h&&h!=="."&&l.b>1||h==="x"&&l.b){if(l.b===1&&s!==a&&s%(n/2))continue;let q=root;if(l.b>1&&h==="o")q=root+(s%8>4?7:12);let e2=s+1;while(e2<z&&!(F.bass[e2%n]&&F.bass[e2%n]!=="."&&l.b>1))e2++;I.bass(q>52?q-12:q,at(s),(e2-s)*st*.92,.2+.12*e)}}
     const nx=C[j+1]?.name||x.next;if(l.b>1&&nx&&z===n&&e>.45){const g=parse(nx);if(g){const target=36+mod(g.bass-4)+4,ap=target+(target>root?-1:1);I.bass(ap,at(n-2),st*1.7,.2)}}}
    if(l.v&&x.sing!==false){const top=v.notes;const U=l.v>1?top.slice(-3):top.slice(-1);U.forEach(q=>I.voice(q,at(a)+.03,len*.9,(l.v>1?.028:.045)*(.6+e*.7)))}});
   if(l.d){const full=l.d>1&&e>.45;for(let s=0;s<n;s++){const V=c=>c==="x"?1:.5;if(F.k[s]!=="."&&(full||s===0||l.d>1))drum("k",at(s),V(F.k[s])*(.45+.45*e));const q=(full?F.s:F.r)[s];if(q!=="."&&(l.d>1||e>.3))drum(full?"s":"r",at(s),V(q)*(.45+.5*e));if(F.h[s]!==".")drum(e>.82&&l.d>1?"d":l.d<2?"x":"h",at(s),V(F.h[s])*(.45+.55*e))}if(x.first&&l.d>1&&e>.55)drum("c",t,.7*e);if(x.last&&l.d>1&&e>.4)[["t",n-4],["t",n-3],["f",n-2],["s",n-1]].forEach(([d,s])=>drum(d,at(s),.7*e+.2))}
   melody?.(x,t,st,n)};
  const run=()=>{if(!this.on)return;while(this.on&&t<ctx.currentTime+.45){if(i>=bars.length){if(loop&&bars.length){i=0;continue}const w=(t-ctx.currentTime)*1000;this.endT=setTimeout(()=>{if(this.on){this.stop();onend()}},w+200);return}const x=bars[i];x.next=bars[i+1]?.chords[0]?.name;bar(x,t);const k=i,when=t,L=T();tick.push(setTimeout(()=>this.on&&onbar(k,L,x),Math.max(0,(when-ctx.currentTime)*1000)));t+=L;i++}this.timer=setTimeout(run,110)};this.tick=tick;run()}
 stop(){this.on=false;clearTimeout(this.timer);clearTimeout(this.endT);this.tick?.forEach(clearTimeout);if(this.tick)hush();this.tick=null}}
const strum=s=>{on();const v=voicing(s,null),t=ctx.currentTime+.02;if(!v.notes.length)return;I.bass(v.bass,t,1.1,.2);v.notes.forEach((q,i)=>I.keys(q,t+i*.012,1.4,.15))};
window.JWTBand={pc,name,flats,parse,move,number,family,next,voicing,NUM,FEEL,steps,beats,barTime,Player,strum,hush,I,drum,on,get ctx(){return ctx},hz,mod};
})();
