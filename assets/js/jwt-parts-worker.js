/* Separates one 11 second piece of a song into drums, bass, the rest and voices. Runs beside the page, on this computer.
   Model: SCNet by starrytong (MIT), ONNX file by audiojs (MIT). Runner: ONNX Runtime Web (MIT). */
const N=4096,HOP=1024,BINS=2049,T=476,L=485100,S=1/Math.sqrt(N);
const cos=new Float64Array(N/2),sin=new Float64Array(N/2),rev=new Uint16Array(N);
for(let i=0;i<N/2;i++){cos[i]=Math.cos(2*Math.PI*i/N);sin[i]=Math.sin(2*Math.PI*i/N)}
for(let i=0,b=12;i<N;i++){let r=0;for(let k=0;k<b;k++)r|=(i>>k&1)<<(b-1-k);rev[i]=r}
/* complex FFT in place, d is -1 forward and 1 back */
function fft(re,im,d){for(let i=0;i<N;i++){const j=rev[i];if(j>i){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
 for(let h=1,st=N/2;h<N;h*=2,st/=2)for(let k=0;k<h;k++){const c=cos[k*st],s=d*sin[k*st];for(let a=k;a<N;a+=2*h){const b=a+h,x=re[b]*c-im[b]*s,y=re[b]*s+im[b]*c;re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y}}}
const P=(T-1)*HOP,mirror=i=>i<0?-i:i>=P?2*(P-1)-i:i,env=new Float32Array(P+N),fr=new Float64Array(N),fi=new Float64Array(N);
for(let m=0;m<T;m++)for(let i=0;i<N;i++)env[m*HOP+i]++;
let ort,session;
/* both channels travel through one transform: left as the real part, right as the imaginary part */
function spectrum(l,r){const z=new Float32Array(4*BINS*T),at=(x,i)=>{i=mirror(i);return i<L?x[i]:0};
 for(let m=0;m<T;m++){const o=m*HOP-N/2;for(let i=0;i<N;i++){fr[i]=at(l,o+i);fi[i]=at(r,o+i)}fft(fr,fi,-1);
  for(let f=0;f<BINS;f++){const g=(N-f)%N,k=f*T+m,h=.5*S;z[k]=(fr[f]+fr[g])*h;z[k+BINS*T]=(fi[f]-fi[g])*h;z[k+2*BINS*T]=(fi[f]+fi[g])*h;z[k+3*BINS*T]=(fr[g]-fr[f])*h}}return z}
function sound(z,b){const l=new Float32Array(L),r=new Float32Array(L),ol=new Float32Array(P+N),or=new Float32Array(P+N),q=BINS*T,h=1/(S*N);
 for(let m=0;m<T;m++){for(let f=0;f<BINS;f++){const k=b+f*T+m,a=z[k],c=f&&f<N/2?z[k+q]:0,d=z[k+2*q],e=f&&f<N/2?z[k+3*q]:0;fr[f]=a-e;fi[f]=c+d;if(f&&f<N/2){fr[N-f]=a+e;fi[N-f]=d-c}}
  fft(fr,fi,1);const o=m*HOP;for(let i=0;i<N;i++){ol[o+i]+=fr[i];or[o+i]+=fi[i]}}
 for(let i=0,j=N/2;i<L;i++,j++){l[i]=ol[j]*h/env[j];r[i]=or[j]*h/env[j]}return[l,r]}
onmessage=async({data:d})=>{try{
 if(d.model){ort=await import(d.ort+"ort.wasm.min.mjs");ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=d.ort;ort.env.wasm.wasmBinary=d.wasm;session=await ort.InferenceSession.create(d.model,{executionProviders:["wasm"],enableMemPattern:false});postMessage({ready:true});return}
 const spec=new ort.Tensor("float32",spectrum(d.l,d.r),[1,4,BINS,T]),out=await session.run({mix_spec:spec}),o=out.stems_spec??Object.values(out)[0],z=o.data,parts=[];
 for(let s=0;s<4;s++)parts.push(...sound(z,s*4*BINS*T));o.dispose?.();
 let e=0;for(const x of parts)for(let i=0;i<L;i+=997)e+=x[i];if(!Number.isFinite(e))throw Error("bad numbers");
 postMessage({i:d.i,parts},parts.map(x=>x.buffer))
}catch(e){postMessage({error:String(e?.message||e)})}};
