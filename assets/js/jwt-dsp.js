/* JWT music analysis engine. Runs in a Web Worker, entirely on the device.
   Results are estimates for the Music Director to review, not certainties. */
"use strict";
const NAMES=["C","C#","D","Eb","E","F","F#","G","Ab","A","Bb","B"];
function fftPlan(n){const c=new Float32Array(n/2),s=new Float32Array(n/2),r=new Uint32Array(n),b=Math.log2(n);
 for(let i=0;i<n/2;i++){c[i]=Math.cos(2*Math.PI*i/n);s[i]=Math.sin(2*Math.PI*i/n)}
 for(let i=0;i<n;i++){let x=i,y=0;for(let j=0;j<b;j++){y=y<<1|x&1;x>>=1}r[i]=y}
 return (re,im)=>{for(let i=0;i<n;i++){const j=r[i];if(j>i){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
  for(let z=2;z<=n;z<<=1){const h=z>>1,st=n/z;for(let i=0;i<n;i+=z)for(let j=0,k=0;j<h;j++,k+=st){const a=i+j,d=a+h,x=re[d]*c[k]+im[d]*s[k],y=im[d]*c[k]-re[d]*s[k];re[d]=re[a]-x;im[d]=im[a]-y;re[a]+=x;im[a]+=y}}}}
const hann=n=>Float32Array.from({length:n},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/n));
const median=a=>{const b=Array.from(a).sort((x,y)=>x-y);return b.length?b[b.length>>1]:0};
const mod=(a,n)=>((a%n)+n)%n;
/* two real signals per transform */
function stft(a,b,N,hop,cb,prog){const f=fftPlan(N),w=hann(N),re=new Float32Array(N),im=new Float32Array(N),A=new Float32Array(N/2),B=new Float32Array(N/2),T=Math.max(1,Math.floor((a.length-1)/hop)+1);
 for(let t=0;t<T;t++){const o=t*hop-N/2;for(let i=0;i<N;i++){const k=o+i,z=w[i];re[i]=k>=0&&k<a.length?a[k]*z:0;im[i]=k>=0&&k<b.length?b[k]*z:0}
  f(re,im);for(let k=1;k<N/2;k++){const j=N-k,xr=(re[k]+re[j])/2,xi=(im[k]-im[j])/2,yr=(im[k]+im[j])/2,yi=(re[j]-re[k])/2;A[k]=Math.hypot(xr,xi);B[k]=Math.hypot(yr,yi)}
  cb(t,A,B);if(prog&&t%200===0)prog(t/T)}return T}

const MAJ=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],MIN=[6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
function corr(a,b){let ma=0,mb=0,n=a.length;for(let i=0;i<n;i++){ma+=a[i];mb+=b[i]}ma/=n;mb/=n;let p=0,x=0,y=0;for(let i=0;i<n;i++){p+=(a[i]-ma)*(b[i]-mb);x+=(a[i]-ma)**2;y+=(b[i]-mb)**2}return p/Math.sqrt(x*y||1)}
function keyFrom(chroma,tonic){const r=[];for(let k=0;k<12;k++){const c=Array.from({length:12},(_,i)=>chroma[(i+k)%12]);
  r.push({tonic:k,mode:"major",s:corr(c,MAJ)+(tonic?tonic[k]*.35:0)},{tonic:k,mode:"minor",s:corr(c,MIN)+(tonic?tonic[k]*.35:0)})}
 r.sort((a,b)=>b.s-a.s);const e=r.map(x=>Math.exp(x.s*9)),z=e.reduce((a,b)=>a+b,0);
 return r.slice(0,4).map((x,i)=>({tonic:x.tonic,mode:x.mode,name:NAMES[x.tonic]+" "+x.mode,confidence:Math.round(e[i]/z*100)}))}

const QUAL={"":[0,4,7],m:[0,3,7],"7":[0,4,7,10],maj7:[0,4,7,11],m7:[0,3,7,10],sus4:[0,5,7],dim:[0,3,6]};
const CH=[];for(const q in QUAL)for(let r=0;r<12;r++){const v=new Float32Array(12);QUAL[q].forEach((i,n)=>v[(r+i)%12]=n===3?.62:1);const l=Math.hypot(...v);CH.push({r,q,v:v.map(x=>x/l)})}
function chords(beatC,beatB,key){const n=beatC.length,M=CH.length;if(!n)return[];const sc=key.mode==="major"?[0,2,4,5,7,9,11]:[0,2,3,5,7,8,10,11],
  prior=CH.map(c=>{const out=QUAL[c.q].filter(i=>!sc.includes(mod(c.r+i-key.tonic,12))).length;return -out*.045-(c.q===""||c.q==="m"?0:c.q==="dim"?.075:.035)});
 let d=new Float32Array(M),bp=[];
 for(let t=0;t<n;t++){const l=Math.hypot(...beatC[t])||1,bl=Math.hypot(...beatB[t])||1,e=new Float32Array(M);let best=0;
  for(let j=0;j<M;j++){let s=0;for(let i=0;i<12;i++)s+=beatC[t][i]/l*CH[j].v[i];e[j]=(s+prior[j]+.13*beatB[t][CH[j].r]/bl)*7;if(d[j]>d[best])best=j}
  const nd=new Float32Array(M),b=new Uint8Array(M);const sw=d[best]-(t%2?.95:.6);for(let j=0;j<M;j++){if(d[j]>=sw){nd[j]=d[j]+e[j];b[j]=j}else{nd[j]=sw+e[j];b[j]=best}}
  const z=Math.max(...nd);for(let j=0;j<M;j++)nd[j]-=z;d=nd;bp.push(b)}
 let j=d.indexOf(Math.max(...d));const p=new Array(n);for(let t=n-1;t>=0;t--){p[t]=j;j=bp[t][j]}
 return p.map(i=>CH[i])}
function label(c,bass,flat){const nm=i=>flat?["C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"][i]:["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"][i];return nm(c.r)+c.q+(bass!=null&&bass!==c.r?"/"+nm(bass):"")}

/* Steady pitch tracker for one voice or one instrument (YIN) */
function yinTrack(x,sr,hop,prog){const W=1024,max=Math.floor(sr/65),min=Math.floor(sr/1050),T=Math.floor(x.length/hop),f0=new Float32Array(T),cf=new Float32Array(T),d=new Float32Array(max+2);
 let pk=0;for(let i=0;i<x.length;i+=7)pk=Math.max(pk,Math.abs(x[i]));const gate=Math.max(.004,pk*.035);
 for(let t=0;t<T;t++){const o=t*hop-W/2|0;if(o<0||o+W+max>=x.length)continue;let e=0;for(let i=0;i<W;i+=2)e+=x[o+i]**2;if(Math.sqrt(e/(W/2))<gate)continue;
  let run=0,best=-1;d[0]=1;for(let l=1;l<=max;l++){let s=0;for(let i=0;i<W;i+=2){const z=x[o+i]-x[o+i+l];s+=z*z}run+=s;d[l]=s*l/(run||1)}
  for(let l=min;l<max;l++)if(d[l]<.16){while(l+1<max&&d[l+1]<d[l])l++;best=l;break}
  if(best<0){let m=1;for(let l=min;l<max;l++)if(d[l]<m){m=d[l];best=l}if(m>.32)continue}
  const a=d[best-1],b=d[best],c=d[best+1],q=(a-c)/(2*(a-2*b+c)||1);f0[t]=sr/(best+(Math.abs(q)<1?q:0));cf[t]=1-b;if(prog&&t%300===0)prog(t/T)}
 return{f0,cf}}
/* Lead line from a full mix: harmonic salience on the centre of the stereo image */
function salienceTrack(sal,T,lo,nb,step,vocalFloor){const d=new Float32Array(nb),bp=[],f0=new Float32Array(T),cf=new Float32Array(T);let prev=new Float32Array(nb),R=Math.round(1.6/step);
 for(let t=0;t<T;t++){const s=sal[t],nd=new Float32Array(nb),b=new Int16Array(nb);let mx=0;for(let i=0;i<nb;i++)mx=Math.max(mx,s[i]);
  for(let i=0;i<nb;i++){let bv=-1e9,bi=i;for(let k=Math.max(0,i-R);k<=Math.min(nb-1,i+R);k++){const v=prev[k]-Math.abs(k-i)*.035;if(v>bv){bv=v;bi=k}}nd[i]=bv+(mx?s[i]/mx:0);b[i]=bi}
  const m=Math.max(...nd);for(let i=0;i<nb;i++)nd[i]-=m;prev=nd;bp.push(b)}
 let i=prev.indexOf(Math.max(...prev));const v=[];for(let t=T-1;t>=0;t--){f0[t]=lo+i*step;v[t]=sal[t][i];i=bp[t][i]}
 const th=median(v)*vocalFloor;for(let t=0;t<T;t++){cf[t]=v[t]>th?1:0;f0[t]=cf[t]?440*2**((f0[t]-69)/12):0}return{f0,cf,v}}
function segment(f0,cf,fps,onset,minDur){const T=f0.length,m=new Float32Array(T);for(let t=0;t<T;t++)m[t]=f0[t]?69+12*Math.log2(f0[t]/440):NaN;
 const s=new Float32Array(T);for(let t=0;t<T;t++){const w=[];for(let k=-3;k<=3;k++)if(!isNaN(m[t+k])&&m[t+k]!==undefined)w.push(m[t+k]);s[t]=w.length>=3?median(w):NaN}
 const out=[];let st=-1,cur=0,acc=[];const end=t=>{if(st>=0&&(t-st)/fps>=minDur){const md=median(acc);out.push({start:st/fps,end:t/fps,midi:Math.round(md),cents:Math.round((md-Math.round(md))*100)})}st=-1;acc=[]};
 for(let t=0;t<T;t++){const x=s[t];if(isNaN(x)){let gap=0;while(t+gap<T&&isNaN(s[t+gap])&&gap<5)gap++;if(gap>=5||t+gap>=T)end(t);continue}
  if(st<0){st=t;cur=x;acc=[x];continue}
  let hold=0;for(let k=0;k<4;k++)if(Math.abs((s[t+k]??x)-median(acc))>.65)hold++;
  if(hold===4||(onset&&onset[t]&&(t-st)/fps>.13)){end(t);st=t;acc=[x]}else acc.push(x)}
 end(T);return out.filter(n=>n.midi>=24&&n.midi<=100)}

let LS=null;
function loudInit(sr,ch){const bq=(b,a)=>({b,a,s:Array.from({length:ch},()=>[0,0])});
 let f=1681.974450955533,G=3.999843853973347,Q=.7071752369554196,K=Math.tan(Math.PI*f/sr),V=10**(G/20),Vb=V**.4996667741545416,a0=1+K/Q+K*K;
 const p=bq([(V+Vb*K/Q+K*K)/a0,2*(K*K-V)/a0,(V-Vb*K/Q+K*K)/a0],[2*(K*K-1)/a0,(1-K/Q+K*K)/a0]);
 f=38.13547087602444;Q=.5003270373238773;K=Math.tan(Math.PI*f/sr);a0=1+K/Q+K*K;const h=bq([1,-2,1],[2*(K*K-1)/a0,(1-K/Q+K*K)/a0]);
 LS={sr,ch,p,h,hop:Math.round(sr/10),acc:0,n:0,blocks:[],peak:0,over:0,total:0,clips:[],run:0,ss:0,dd:0,lr:0,ll:0,rr:0}}
function loudPush(chs){const S=LS,n=chs[0].length;for(let i=0;i<n;i++){for(let c=0;c<S.ch;c++){const x=chs[c][i],ax=Math.abs(x);if(ax>S.peak)S.peak=ax;
   if(ax>=.9999){S.over++;S.run++;if(S.run===3){const t=(S.total+i)/S.sr,l=S.clips[S.clips.length-1];if(l&&t-l.end<1.5){l.end=t;l.count++}else S.clips.push({start:t,end:t,count:1})}}else if(c===0)S.run=0;
   let y=x;for(const q of[S.p,S.h]){const z=q.s[c],o=q.b[0]*y+z[0];z[0]=q.b[1]*y-q.a[0]*o+z[1];z[1]=q.b[2]*y-q.a[1]*o;y=o}S.acc+=y*y}
  if(S.ch>1){const l=chs[0][i],r=chs[1][i];S.lr+=l*r;S.ll+=l*l;S.rr+=r*r}
  if(++S.n===S.hop){S.blocks.push(S.acc/S.hop);S.acc=0;S.n=0}}S.total+=n}
function loudEnd(){const S=LS,b=S.blocks,L=p=>-.691+10*Math.log10(p||1e-12),win=k=>{const o=[];for(let i=0;i+k<=b.length;i++){let s=0;for(let j=0;j<k;j++)s+=b[i+j];o.push(s/k)}return o};
 const m=win(4),a=m.filter(p=>L(p)>-70),avg=x=>x.reduce((s,v)=>s+v,0)/(x.length||1),g=L(avg(a))-10,I=L(avg(a.filter(p=>L(p)>g))),st=win(30),stL=st.map(L).filter(x=>x>Math.max(-70,I-20)).sort((x,y)=>x-y),q=p=>stL[Math.floor((stL.length-1)*p)]??I;
 const series=[];for(let i=0;i<st.length;i+=5)series.push(+L(st[i]).toFixed(1));
 return{lufs:+I.toFixed(1),range:+(q(.95)-q(.1)).toFixed(1),peakDb:+(20*Math.log10(S.peak||1e-9)).toFixed(1),overPct:+(S.over/(S.total*S.ch)*100).toFixed(3),clips:S.clips.slice(0,60),series,seriesStep:.5,correlation:S.ch>1?+(S.lr/Math.sqrt(S.ll*S.rr||1)).toFixed(3):1}}

function analyse(Lc,Rc,sr,mode,say){const n=Lc.length,mid=new Float32Array(n),side=new Float32Array(n);for(let i=0;i<n;i++){mid[i]=(Lc[i]+Rc[i])/2;side[i]=(Lc[i]-Rc[i])/2}
 const N=4096,hop=512,fps=sr/hop,bin=sr/N,half=N/2,stereo=(()=>{let a=0,b=0;for(let i=0;i<n;i+=5){a+=mid[i]**2;b+=side[i]**2}return b/(a||1)>.002})();
 /* tuning */
 const chr=[],bas=[],sal=[],LO=48,step=.25,NB=Math.round((84-LO)/step),map=[];for(let k=0;k<half;k++)map[k]=k?69+12*Math.log2(k*bin/440):-99;
 const Hs=[];for(let i=0;i<NB;i++){const f=440*2**((LO+i*step-69)/12),h=[];for(let q=1;q<=8;q++){const x=f*q/bin;if(x<half-2)h.push([x,.82**(q-1)])}Hs.push(h)}
 const bl=[];for(let i=0;i<28;i++){const f=440*2**((28+i-69)/12);bl.push([1,2,3].map(q=>f*q/bin))}const bassS=[];
 const hist=new Float32Array(100),peaks=[];say(.04,"Listening to the harmony");
 const T=stft(mid,side,N,hop,(t,A,B)=>{const X=new Float32Array(half);let mx=0;for(let k=2;k<half;k++){X[k]=Math.sqrt(A[k]);if(A[k]>mx)mx=A[k]}
   const pk=[],lo=Math.floor(60/bin),hi=Math.min(half-3,Math.floor(2200/bin));for(let k=lo;k<hi;k++){const a=A[k];if(a>A[k-1]&&a>=A[k+1]&&a>mx*.006){let e=0;for(let z=-9;z<=9;z++)e+=A[k+z]||0;if(a<e/19*1.7)continue;const q=(A[k-1]-A[k+1])/(2*(A[k-1]-2*a+A[k+1])||1),m=69+12*Math.log2((k+q)*bin/440);pk.push([m,Math.sqrt(a)]);if(m>48)hist[Math.floor(mod(m*100+50,100))]+=a}}
   peaks.push(pk);
   if(mode==="mix"){const C=X;if(stereo)for(let k=2;k<half;k++)C[k]=Math.sqrt(Math.max(0,A[k]-1.15*B[k]));const s=new Float32Array(NB);for(let i=0;i<NB;i++){let v=0;for(const[x,w]of Hs[i]){const k=x|0,r=x-k;v+=w*(C[k]*(1-r)+C[k+1]*r)}s[i]=v}
    /* suppress octave below a stronger line, favour the sung register */
    for(let i=0;i<NB;i++){const m=LO+i*step;s[i]*=m<53?.8:m>76?.88:1}sal.push(s)}
   const b=new Float32Array(28);for(let i=0;i<28;i++){let v=0;bl[i].forEach((x,q)=>{const k=Math.round(x);v+=Math.max(A[k-1],A[k],A[k+1])*[1,.6,.3][q]});b[i]=v}bassS.push(b)},p=>say(.04+p*.42,"Listening to the harmony"));
 let bi=0;for(let i=0;i<100;i++){let s=0;for(let k=-6;k<=6;k++)s+=hist[mod(i+k,100)];if(!i||s>hist.best){hist.best=s;bi=i}}const tune=(bi-50)/100;
 for(const pk of peaks){const c=new Float32Array(12),b=new Float32Array(12);for(const[m,a]of pk){const x=m-tune,r=Math.round(x),w=Math.exp(-(((x-r)/.22)**2));if(m>43)c[mod(r,12)]+=a*w*(m<76?1:.55);if(m<55)b[mod(r,12)]+=a*w}chr.push(c);bas.push(b)}
 /* rhythm */
 say(.48,"Finding the beat");const Nr=1024,hr=256,fr=sr/hr,flux=[],kick=[],snare=[],hat=[];let P=new Float32Array(Nr/2);const kb=Math.round(130/(sr/Nr)),s1=Math.round(180/(sr/Nr)),s2=Math.round(3500/(sr/Nr)),h1=Math.round(6500/(sr/Nr));
 stft(mid,side,Nr,hr,(t,A)=>{let f=0,k=0,s=0,h=0;for(let i=1;i<Nr/2;i++){const x=Math.log1p(40*A[i]),d=Math.max(0,x-P[i]);f+=d;if(i<=kb)k+=d;else if(i>s1&&i<s2)s+=d;else if(i>h1)h+=d;P[i]=x}flux.push(f);kick.push(k);snare.push(s);hat.push(h)});
 const sm=x=>{const o=new Float32Array(x.length);let r=0,w=Math.round(fr*.4),q=[];for(let i=0;i<x.length;i++){let a=0,c=0;for(let j=Math.max(0,i-w);j<Math.min(x.length,i+w);j+=3){a+=x[j];c++}o[i]=Math.max(0,x[i]-a/c)}const sd=Math.sqrt(o.reduce((s,v)=>s+v*v,0)/o.length)||1;return o.map(v=>v/sd)};
 const on=sm(flux);let bestS=-1,per=fr*60/90;const ac=l=>{let s=0;for(let i=0;i+l<on.length;i++)s+=on[i]*on[i+l];return s/(on.length-l)};
 const lag0=Math.floor(fr*60/190),lag1=Math.ceil(fr*60/45),AC=[];for(let l=0;l<=lag1*2+2;l++)AC[l]=l>=lag0/2&&l<on.length?ac(l):0;
 for(let l=lag0;l<=lag1;l+=.25){const g=x=>{const a=x|0;return AC[a]*(1-x+a)+(AC[a+1]||0)*(x-a)},bpm=fr*60/l,s=(g(l)+.5*g(l*2)+.25*g(l/2))*Math.exp(-.5*(Math.log2(bpm/96)/.75)**2);if(s>bestS){bestS=s;per=l}}
 const sc=new Float32Array(on.length),pb=new Int32Array(on.length).fill(-1);for(let i=0;i<on.length;i++){let b=-1e9,bi=-1;for(let j=Math.round(i-per*1.9);j<=Math.round(i-per*.55);j++){if(j<0)continue;const v=sc[j]-90*Math.log2((i-j)/per)**2/4;if(v>b){b=v;bi=j}}sc[i]=on[i]+(bi>=0&&b>0?b:0);pb[i]=bi>=0&&b>0?bi:-1}
 let e=on.length-1;for(let i=Math.max(0,on.length-Math.round(per*1.5));i<on.length;i++)if(sc[i]>sc[e])e=i;let beats=[];while(e>=0){beats.push(e/fr);e=pb[e]}beats.reverse();
 const steps=beats.slice(1).map((b,i)=>b-beats[i]);let bpm=beats.length>4?60/median(steps):fr*60/per;const strength=bestS;
 /* steady grid tempo, more exact than the median */
 if(beats.length>16){let sx=0,sy=0,sxy=0,sxx=0,k=beats.length;beats.forEach((b,i)=>{sx+=i;sy+=b;sxy+=i*b;sxx+=i*i});bpm=60/((k*sxy-sx*sy)/(k*sxx-sx*sx))}
 while(beats.length&&beats[0]>60/bpm*1.02)beats.unshift(beats[0]-60/bpm);while(beats.length&&beats[beats.length-1]+60/bpm<n/sr)beats.push(beats[beats.length-1]+60/bpm);
 if(beats.length<2){beats=[];for(let t=0;t<n/sr;t+=60/90)beats.push(t);bpm=90}
 /* chords */
 say(.58,"Naming the chords");const bc=[],bb=[],bassNote=[];for(let i=0;i<beats.length;i++){const a=Math.max(0,Math.floor((beats[i]+.03)*fps)),z=Math.max(a+1,Math.min(chr.length,Math.floor(((beats[i+1]??n/sr))*fps))),c=new Float32Array(12),b=new Float32Array(12),bs=new Float32Array(28);for(let t=a;t<z&&t<chr.length;t++){for(let k=0;k<12;k++){c[k]+=chr[t][k];b[k]+=bas[t][k]}for(let k=0;k<28;k++)bs[k]+=bassS[t][k]}bc.push(c);bb.push(b);let q=0;for(let k=1;k<28;k++)if(bs[k]>bs[q]*1.08)q=k;bassNote.push(28+q)}
 const tot=new Float32Array(12);bc.forEach(c=>{const m=Math.max(...c)||1;for(let i=0;i<12;i++)tot[i]+=c[i]/m});let key=keyFrom(tot);
 let path=chords(bc,bb,key[0]);const ton=new Float32Array(12);path.forEach((c,i)=>{ton[c.r]+=1+(i<4||i>path.length-5?1.5:0)});const tm=Math.max(...ton)||1;key=keyFrom(tot,ton.map(x=>x/tm));path=chords(bc,bb,key[0]);
 const flat=[5,10,3,8,1].includes(key[0].mode==="major"?key[0].tonic:(key[0].tonic+3)%12);
 /* bar line: where chords change and the kick lands */
 const chg=path.map((c,i)=>i&&(c.r!==path[i-1].r||c.q!==path[i-1].q)?1:0),kS=sm(kick),sS=sm(snare),hS=sm(hat),at=(x,t)=>{let m=0,i=Math.round(t*fr);for(let k=-2;k<=3;k++)m=Math.max(m,x[i+k]||0);return m};let meter=4,phase=0,bs=-1;
 for(const m of[4,3])for(let p=0;p<m;p++){let c=0,k=0,cnt=0;for(let i=p;i<beats.length;i+=m){c+=chg[i];k+=at(kS,beats[i]);cnt++}let all=chg.reduce((a,b)=>a+b,0)||1;const s=c/all*(m===3?.8:1)+.05*k/cnt;if(s>bs+1e-6){bs=s;meter=m;phase=p}}
 const segs=[];path.forEach((c,i)=>{const cn=QUAL[c.q].slice(0,3).map(x=>(x+c.r)%12),b=mod(bassNote[i],12),nm=label(c,cn.includes(b)?b:null,flat),l=segs[segs.length-1],end=beats[i+1]??n/sr;if(l&&l.root===c.r&&l.q===c.q){l.end=end;l.bass.push(b)}else segs.push({start:beats[i],end,root:c.r,q:c.q,bass:[b],beat:i,c})});
 segs.forEach(s=>{const v={};s.bass.forEach(b=>v[b]=(v[b]||0)+1);const b=+Object.keys(v).sort((x,y)=>v[y]-v[x])[0],cn=QUAL[s.q].slice(1,3).map(x=>(x+s.root)%12);s.name=label(s.c,cn.includes(b)&&v[b]/s.bass.length>.6?b:null,flat);delete s.c;delete s.bass});
 /* melody */
 say(.7,mode==="solo"?"Following the voice":"Following the lead line");let tr;const frames=Math.ceil(n/hop);
 if(mode==="solo")tr=yinTrack(mid,sr,hop,p=>say(.7+p*.2,"Following the voice"));else tr=salienceTrack(sal,T,LO,NB,step,.62);
 const os=new Uint8Array(tr.f0.length);for(let i=2;i<on.length-2;i++)if(on[i]>2.2&&on[i]>=on[i-1]&&on[i]>on[i+1]){const t=Math.round(i/fr*fps),z=tr.v;if(t<os.length&&(!z||Math.max(z[t+1]||0,z[t+2]||0,z[t+3]||0)>1.18*Math.min(z[t-1]??1e9,z[t-2]??1e9,z[t-3]??1e9)))os[t]=1}
 if(mode==="solo"){/* a syllable starts where the breath or a consonant dips the level */os.fill(0);const E=new Float32Array(os.length);for(let t=0;t<E.length;t++){let e=0;for(let i=t*hop-256;i<t*hop+256;i+=2)e+=(mid[i]||0)**2;E[t]=Math.sqrt(e/256)}
  for(let t=4;t<E.length-6;t++){if(E[t]>E[t-1]||E[t]>=E[t+1])continue;let a=0,b=0;for(let k=1;k<=7;k++){a=Math.max(a,E[t-k]||0);b=Math.max(b,E[t+k]||0)}if(E[t]<.5*Math.min(a,b))os[t+1]=1}}
 let notes=segment(tr.f0,tr.cf,fps,os,mode==="solo"?.09:.12);notes.forEach(x=>{x.midi=Math.round(x.midi+x.cents/100-tune)});
 const mel=new Float32Array(12);notes.forEach(x=>mel[mod(x.midi,12)]+=x.end-x.start);if(mode==="solo"&&notes.length){const t=new Float32Array(12);t[mod(notes[notes.length-1].midi,12)]+=1;t[mod(notes[0].midi,12)]+=.4;key=keyFrom(mel,t)}
 if(mode==="solo"&&notes.length){/* one voice has no chords of its own: suggest one simple chord a bar that carries the tune */
  meter=4;const nb=t=>{let q=0;beats.forEach((x,i)=>{if(Math.abs(x-t)<Math.abs(beats[q]-t))q=i});return q};const k0=key[0],min=k0.mode==="minor";phase=nb(notes[0].start)%meter;segs.length=0;bassNote.fill(0);
  const fam=(min?[[0,"m",.3],[5,"m",.12],[7,"m",.1],[8,"",.14],[3,"",.14],[10,"",.1]]:[[0,"",.3],[5,"",.16],[7,"",.18],[9,"m",.12],[2,"m",.05]]).map(([r,q,w])=>({r:(k0.tonic+r)%12,q,w}));let prev=null;const start=phase-(phase&&nb(notes[0].start)<phase?meter:0);
  for(let b=Math.max(0,start);b<beats.length;b+=meter){const t0=beats[b],t1=beats[b+meter]??n/sr,h=new Float32Array(12);let any=0;notes.forEach(x=>{const o=Math.min(x.end,t1)-Math.max(x.start,t0);if(o>0){any+=o;h[mod(x.midi,12)]+=o*(Math.abs(x.start-t0)<.2?1.7:1)}});if(!any)continue;const last=!notes.some(x=>x.start>t1);let best=null;for(const c of fam){const tn=QUAL[c.q].map(z=>(z+c.r)%12);let v=c.w*any*.6-(prev===c?.08*any:0)+((!segs.length||last)&&c===fam[0]?any*.5:0);for(let z=0;z<12;z++)v+=h[z]*(tn.includes(z)?1:-.25);if(!best||v>best.v)best={c,v}}prev=best.c;for(let z=b;z<Math.min(b+meter,bassNote.length);z++)bassNote[z]=36+mod(best.c.r-36,12);segs.push({start:t0,end:t1,root:best.c.r,q:best.c.q,beat:b,name:label(best.c,null,flat)})}}
 /* bass line per beat, drum pattern folded over one bar */
 const bass=[];bassNote.forEach((m,i)=>{if(!m)return;const l=bass[bass.length-1];if(l&&l.midi===m)l.end=beats[i+1]??n/sr;else bass.push({start:beats[i],end:beats[i+1]??n/sr,midi:m})});
 const st=meter*4,D={kick:Array(st).fill(0),snare:Array(st).fill(0),hat:Array(st).fill(0)};let bars=0;for(let i=phase;i+meter<beats.length;i+=meter){bars++;for(let k=0;k<st;k++){const b=i+(k>>2),t=beats[b]+(beats[b+1]-beats[b])*(k%4)/4;D.kick[k]+=at(kS,t)>2?1:0;D.snare[k]+=at(sS,t)>2.2?1:0;D.hat[k]+=at(hS,t)>1.4?1:0}}
 for(const k in D)D[k]=D[k].map(v=>bars&&v/bars>.45?1:0);
 /* sections: where the harmony/energy repeats changes shape */
 const sections=(()=>{const bn=Math.floor((beats.length-phase)/meter);if(bn<8)return[];const F=[];for(let i=0;i<bn;i++){const v=new Float32Array(13),b0=phase+i*meter;for(let k=0;k<meter;k++){const c=bc[b0+k],z=Math.hypot(...c)||1;for(let q=0;q<12;q++)v[q]+=c[q]/z/meter}let e=0,x0=Math.floor(beats[b0]*sr),x1=Math.min(n,Math.floor((beats[b0+meter]??n/sr)*sr));for(let j=x0;j<x1;j+=8)e+=mid[j]**2;v[12]=Math.sqrt(e/((x1-x0)/8||1));F.push(v)}
  const em=Math.max(...F.map(v=>v[12]))||1;F.forEach(v=>v[12]=v[12]/em*1.1);const sim=(a,b)=>{let p=0,x=0,y=0;for(let i=0;i<13;i++){p+=a[i]*b[i];x+=a[i]**2;y+=b[i]**2}return p/Math.sqrt(x*y||1)-Math.abs(a[12]-b[12])*.5};
  const K=4,nov=F.map((_,i)=>{let s=0;for(let a=-K;a<K;a++)for(let b=-K;b<K;b++){const x=F[i+a],y=F[i+b];if(x&&y)s+=((a<0)===(b<0)?1:-1)*sim(x,y)}return i<2||i>bn-2?0:s});
  const sorted=[...nov].sort((x,y)=>y-x),th=(sorted[0]||0)*.32,cut=[0];nov.map((v,i)=>[v,i]).filter(([v,i])=>v>th&&v>=(nov[i-1]||0)&&v>=(nov[i+1]||0)).sort((x,y)=>y[0]-x[0]).forEach(([v,i])=>{if(cut.every(c=>Math.abs(c-i)>=4)&&bn-i>=3)cut.push(i)});cut.sort((x,y)=>x-y);
  const S=cut.map((c,i)=>{const z=cut[i+1]??bn,v=new Float32Array(13);for(let k=c;k<z;k++)for(let q=0;q<13;q++)v[q]+=F[k][q]/(z-c);return{bar:c,bars:z-c,v}}),G=[];S.forEach(s=>{const g=G.find(g=>sim(g[0].v,s.v)>.94);if(g)g.push(s);else G.push([s]);});
  const rep=G.filter(g=>g.length>1),en=g=>g.reduce((a,s)=>a+s.v[12],0)/g.length,ch=(rep.length?rep:G).slice().sort((a,b)=>en(b)-en(a))[0];let verse=0,part=0;
  return S.map((s,i)=>{const g=G.find(g=>g.includes(s));let name;if(i===0&&s.bars<=8&&S.length>2&&g!==ch)name="Intro";else if(g===ch)name="Chorus";else if(i===S.length-1&&s.v[12]<.55)name="Outro";else if(g.length>1||verse===0)name="Verse "+(++verse);else name=part++?"Interlude":"Bridge";return{t:i?+beats[phase+s.bar*meter].toFixed(2):0,name}})})();
 const drift=[];for(let i=0;i+16<beats.length;i+=16)drift.push({t:beats[i],bpm:+(60*16/(beats[i+16]-beats[i])).toFixed(1)});
 say(.97,"Writing it down");return{bpm:Math.round(bpm*10)/10,meter,phase,beats,key,tuning:Math.round(tune*100),chords:segs,notes,bass,sections,drums:D,drift,flat,stereo,duration:n/sr,mode,beatStrength:+strength.toFixed(2)}}

if(typeof self!=="undefined"&&typeof window==="undefined"&&typeof module==="undefined")self.onmessage=e=>{const m=e.data;try{
  if(m.type==="loud-start")loudInit(m.sr,m.ch);else if(m.type==="loud")loudPush(m.chs);else if(m.type==="loud-end")postMessage({type:"loudness",data:loudEnd()});
  else if(m.type==="analyse")postMessage({type:"result",data:analyse(m.L,m.R,m.sr,m.mode,(p,t)=>postMessage({type:"progress",p,t}))})}
 catch(err){postMessage({type:"error",message:err.message})}};
if(typeof module!=="undefined")module.exports={analyse,loudInit,loudPush,loudEnd,keyFrom};
