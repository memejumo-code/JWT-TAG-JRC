/* Added in front of jwt-theme.js inside the Android app only. It joins the pages to the phone:
   saving files, printing, the counting voice, keeping the screen on, bar colours and the back button. */
(()=>{const A=window.JWTAndroid;if(!A)return;document.documentElement.classList.add("jwt-android");
/* pages come from the APK, so no service worker is needed */
try{Object.defineProperty(navigator,"serviceWorker",{value:{register:()=>new Promise(()=>{}),ready:new Promise(()=>{}),controller:null,addEventListener(){},getRegistrations:async()=>[]},configurable:true})}catch{}
/* tell the app that its pages opened well, or it returns to the packed ones */
addEventListener("load",()=>setTimeout(()=>{if(window.JWTVerse)A.updateOk?.()},1500));
/* files made by the app go to Downloads, JWT Worship */
const save=async(a)=>{const name=a.download||"JWT file",r=await fetch(a.href),b=await r.blob(),u=new Uint8Array(await b.arrayBuffer());let s="";for(let i=0;i<u.length;i+=32766)s+=btoa(String.fromCharCode.apply(null,u.subarray(i,i+32766)));A.saveFile(name,b.type||"",s)};
const isFile=a=>a&&a.hasAttribute("download")&&/^(blob:|data:)/.test(a.href);
const click=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){return isFile(this)?void save(this):click.call(this)};
document.addEventListener("click",e=>{const a=e.target.closest?.("a[download]");if(isFile(a)){e.preventDefault();save(a)}},true);
window.print=()=>A.print(document.title);
/* the web view has no speech of its own: use the phone's voice, Kiswahili when it is installed */
if(!("speechSynthesis"in window)){
 window.SpeechSynthesisUtterance=function(t){this.text=t;this.lang="en-US";this.rate=this.pitch=this.volume=1};
 const known=()=>[["en-US","English"],["sw-TZ","Kiswahili"]].filter(([l])=>A.canSpeak(l)).map(([lang,name])=>({lang,name,localService:true,default:lang==="en-US",voiceURI:lang}));
 window.speechSynthesis={speaking:false,pending:false,paused:false,getVoices:known,speak:u=>A.speak(String(u.text),u.voice?.lang||u.lang||"en-US",u.rate,u.pitch,u.volume),cancel:()=>A.hush(),pause(){},resume(){},addEventListener(){},removeEventListener(){}};
}
try{Object.defineProperty(navigator,"wakeLock",{configurable:true,value:{request:async()=>{A.keepAwake(true);const l={released:false,release:async()=>{l.released=true;A.keepAwake(false)},addEventListener(){}};return l}}})}catch{}
const bars=()=>{const c=document.querySelector('meta[name="theme-color"]')?.content;if(!/^#[0-9a-f]{6}$/i.test(c||""))return;const n=parseInt(c.slice(1),16);A.bars(c,(n>>16)*.3+(n>>8&255)*.59+(n&255)*.11>150)};
addEventListener("jwt:theme",()=>setTimeout(bars));addEventListener("pageshow",bars);
/* back: close what is open, then return to Home, then leave the page */
window.JWTBack=()=>{const d=[...document.querySelectorAll("dialog[open]")].pop();if(d){d.close();return true}
 const open=()=>document.querySelectorAll('#jwtBellPanel:not([hidden]),.drawer:not([inert]),.atmos.open,.jwt-sheet,[role="dialog"]:not([hidden]):not([inert])').length,was=open();
 if(was){(document.activeElement||document.body).dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true,cancelable:true}));if(open()<was)return true}
 const p=document.querySelector(".side [data-page].active");if(p&&p.dataset.page!=="home"&&typeof window.show==="function"){window.show("home");return true}return false};
/* Google blocks its own sign in window inside apps, so say so plainly instead of failing */
addEventListener("DOMContentLoaded",()=>{const g=document.getElementById("googleBtn");if(!g)return;const p=document.createElement("p");p.className="muted";p.style.cssText="font-size:13px;line-height:1.5;margin:10px 0 0";p.textContent="In the app, sign in with your email and password. If you normally use Google, type the same email and tap Send password reset email to set one.";g.replaceWith(p)});
})();
