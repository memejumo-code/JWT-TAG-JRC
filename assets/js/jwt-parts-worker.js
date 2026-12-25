/* Separates one piece of a song, 11 or 12 seconds, into drums, bass, the rest and voices. Runs beside the page, on this computer.
   Best quality: SCNet by starrytong (MIT), ONNX file by audiojs (MIT). Quick: Spleeter 4 stems by Deezer (MIT), copyright 2019 Deezer SA.
   Runner: ONNX Runtime Web (MIT). */
const N=4096,HOP=1024,BINS=2049,T=476,L=485100,S=1/Math.sqrt(N);
const cos=new Float64Array(N/2),sin=new Float64Array(N/2),rev=new Uint16Array(N);
for(let i=0;i<N/2;i++){cos[i]=Math.cos(2*Math.PI*i/N);sin[i]=Math.sin(2*Math.PI*i/N)}
for(let i=0,b=12;i<N;i++){let r=0;for(let k=0;k<b;k++)r|=(i>>k&1)<<(b-1-k);rev[i]=r}
/* complex FFT in place, d is -1 forward and 1 back */
function fft(re,im,d){for(let i=0;i<N;i++){const j=rev[i];if(j>i){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
 for(let h=1,st=N/2;h<N;h*=2,st/=2)for(let k=0;k<h;k++){const c=cos[k*st],s=d*sin[k*st];for(let a=k;a<N;a+=2*h){const b=a+h,x=re[b]*c-im[b]*s,y=re[b]*s+im[b]*c;re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y}}}
const P=(T-1)*HOP,mirror=i=>i<0?-i:i>=P?2*(P-1)-i:i,env=new Float32Array(P+N),fr=new Float64Array(N),fi=new Float64Array(N);
for(let m=0;m<T;m++)for(let i=0;i<N;i++)env[m*HOP+i]++;
let ort,session,quick;
/* both channels travel through one transform: left as the real part, right as the imaginary part */
function spectrum(l,r){const z=new Float32Array(4*BINS*T),at=(x,i)=>{i=mirror(i);return i<L?x[i]:0};
 for(let m=0;m<T;m++){const o=m*HOP-N/2;for(let i=0;i<N;i++){fr[i]=at(l,o+i);fi[i]=at(r,o+i)}fft(fr,fi,-1);
  for(let f=0;f<BINS;f++){const g=(N-f)%N,k=f*T+m,h=.5*S;z[k]=(fr[f]+fr[g])*h;z[k+BINS*T]=(fi[f]-fi[g])*h;z[k+2*BINS*T]=(fi[f]+fi[g])*h;z[k+3*BINS*T]=(fr[g]-fr[f])*h}}return z}
function sound(z,b){const l=new Float32Array(L),r=new Float32Array(L),ol=new Float32Array(P+N),or=new Float32Array(P+N),q=BINS*T,h=1/(S*N);
 for(let m=0;m<T;m++){for(let f=0;f<BINS;f++){const k=b+f*T+m,a=z[k],c=f&&f<N/2?z[k+q]:0,d=z[k+2*q],e=f&&f<N/2?z[k+3*q]:0;fr[f]=a-e;fi[f]=c+d;if(f&&f<N/2){fr[N-f]=a+e;fi[N-f]=d-c}}
  fft(fr,fi,1);const o=m*HOP;for(let i=0;i<N;i++){ol[o+i]+=fr[i];or[o+i]+=fi[i]}}
 for(let i=0,j=N/2;i<L;i++,j++){l[i]=ol[j]*h/env[j];r[i]=or[j]*h/env[j]}return[l,r]}
/* ---------- quick: the model says how much of every tone belongs to each part, and the song itself is divided by that ---------- */
const QT=512,QF=1024,QL=(QT-1)*HOP,win=new Float64Array(N),env2=new Float32Array(QL+N);
for(let i=0;i<N;i++)win[i]=.5-.5*Math.cos(2*Math.PI*i/N);for(let m=0;m<QT;m++)for(let i=0;i<N;i++)env2[m*HOP+i]+=win[i]*win[i];
async function quickParts(l,r){const Z=new Float32Array(QT*BINS*4),mag=new Float32Array(2*QT*QF),at=i=>i<0?-i:i>=QL?2*(QL-1)-i:i;
 for(let m=0;m<QT;m++){const o=m*HOP-N/2;for(let i=0;i<N;i++){const j=at(o+i);fr[i]=l[j]*win[i];fi[i]=r[j]*win[i]}fft(fr,fi,-1);
  for(let f=0,k=m*BINS*4;f<BINS;f++,k+=4){const g=(N-f)%N,a=(fr[f]+fr[g])/2,b=(fi[f]-fi[g])/2,c=(fi[f]+fi[g])/2,d=(fr[g]-fr[f])/2;Z[k]=a;Z[k+1]=b;Z[k+2]=c;Z[k+3]=d;if(f<QF){mag[m*QF+f]=Math.sqrt(a*a+b*b);mag[(QT+m)*QF+f]=Math.sqrt(c*c+d*d)}}}
 const out=await session.run({mag:new ort.Tensor("float32",mag,[1,2,QT,QF])}),M=out.mask.data,parts=[];
 /* the four shares of a tone must add up to the whole tone, otherwise the graphics chip made a mistake */
 for(let i=5003;i<QT*QF*2;i+=20011){const a=M[i]+M[i+2*QT*QF]+M[i+4*QT*QF]+M[i+6*QT*QF];if(!(Math.abs(a-1)<.05)&&a>.001)throw Error("bad shares")}
 for(const s of[1,2,3,0]){const L2=new Float32Array(QL),R2=new Float32Array(QL),ol=new Float32Array(QL+N),or=new Float32Array(QL+N),b=s*2*QT*QF;
  for(let m=0;m<QT;m++){const p=b+m*QF,q=p+QT*QF;let hl=0,hr=0;for(let f=0;f<QF;f++){hl+=M[p+f];hr+=M[q+f]}hl/=QF;hr/=QF;
   for(let f=0,k=m*BINS*4;f<BINS;f++,k+=4){const u=f<QF?M[p+f]:hl,v=f<QF?M[q+f]:hr,mid=f&&f<N/2,a=Z[k]*u,c=mid?Z[k+1]*u:0,d=Z[k+2]*v,e=mid?Z[k+3]*v:0;fr[f]=a-e;fi[f]=c+d;if(mid){fr[N-f]=a+e;fi[N-f]=d-c}}
   fft(fr,fi,1);const o=m*HOP;for(let i=0;i<N;i++){ol[o+i]+=fr[i]*win[i];or[o+i]+=fi[i]*win[i]}}
  for(let i=0,j=N/2;i<QL;i++,j++){const w=env2[j]*N;L2[i]=ol[j]/w;R2[i]=or[j]/w}parts.push(L2,R2)}
 out.mask.dispose?.();return parts}
onmessage=async({data:d})=>{try{
 if(d.model){quick=d.quick;ort=await import(d.ort+(d.gpu?"ort.webgpu.min.mjs":"ort.wasm.min.mjs"));ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=d.ort;ort.env.wasm.wasmBinary=d.wasm;session=await ort.InferenceSession.create(d.model,{executionProviders:[d.gpu?"webgpu":"wasm"],enableMemPattern:false});postMessage({ready:true});return}
 let parts=[];if(quick)parts=await quickParts(d.l,d.r);else{const spec=new ort.Tensor("float32",spectrum(d.l,d.r),[1,4,BINS,T]),out=await session.run({mix_spec:spec}),o=out.stems_spec??Object.values(out)[0],z=o.data;
 for(let s=0;s<4;s++)parts.push(...sound(z,s*4*BINS*T));o.dispose?.()}
 let e=0;for(const x of parts)for(let i=0;i<x.length;i+=997)e+=x[i];if(!Number.isFinite(e))throw Error("bad numbers");
 postMessage({i:d.i,parts},parts.map(x=>x.buffer))
}catch(e){postMessage({error:String(e?.message||e)})}};
