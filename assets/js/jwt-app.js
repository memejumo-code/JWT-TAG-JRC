/* Added in front of jwt-theme.js inside the Android app only. It joins the pages to the phone:
   saving files, printing, the counting voice, keeping the screen on, bar colours and the back button. */
(()=>{const A=window.JWTAndroid;if(!A)return;document.documentElement.classList.add("jwt-android");
/* pages come from the APK, so no service worker is needed */
try{Object.defineProperty(navigator,"serviceWorker",{value:{register:()=>new Promise(()=>{}),ready:new Promise(()=>{}),controller:null,addEventListener(){},getRegistrations:async()=>[]},configurable:true})}catch{}
/* tell the app that its pages opened well, or it returns to the packed ones */
addEventListener("load",()=>setTimeout(()=>{if(window.JWTVerse)A.updateOk?.()},1500));
/* files made by the app go to Downloads, JWT Hub */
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
/* only the computer view is made larger with two fingers */
addEventListener("DOMContentLoaded",()=>setTimeout(()=>{const m=document.querySelector('meta[name="viewport"]');if(m&&!/width=1024/.test(m.content)&&!/maximum-scale/.test(m.content))m.content+=",maximum-scale=1"},300));
/* a page that waits behind another one does not keep the screen on */
const held=new Set;addEventListener("jwt:rest",()=>{if(held.size)A.keepAwake(false)});addEventListener("jwt:wake",()=>A.keepAwake(held.size>0));
try{Object.defineProperty(navigator,"wakeLock",{configurable:true,value:{request:async()=>{A.keepAwake(true);const l={released:false,release:async()=>{l.released=true;held.delete(l);A.keepAwake(held.size>0)},addEventListener(){}};held.add(l);return l}}})}catch{}
const bars=()=>{const c=document.querySelector('meta[name="theme-color"]')?.content;if(!/^#[0-9a-f]{6}$/i.test(c||""))return;const n=parseInt(c.slice(1),16);A.bars(c,(n>>16)*.3+(n>>8&255)*.59+(n&255)*.11>150)};
addEventListener("jwt:theme",()=>setTimeout(bars));addEventListener("pageshow",bars);
/* app lock: offered once after signing in, then found in the menu and on My dashboard */
if(A.lockOpen)addEventListener("DOMContentLoaded",()=>{
 const b=document.getElementById("appLock");if(b){b.hidden=false;b.onclick=()=>A.lockOpen()}
 const page=location.pathname.split("/").pop()||"index.html";if(!["index.html","member-dashboard.html","studio.html","super-admin.html","ministry-leader.html"].includes(page))return;
 const get=()=>{try{return localStorage.getItem("jwt_lock_asked")}catch{return "1"}};if(get()||A.lockOn())return;
 const offer=()=>{if(get()||A.lockOn()||document.getElementById("jwtNotice"))return;try{localStorage.setItem("jwt_lock_asked","1")}catch{}
  const c=document.createElement("section");c.className="jwt-lock-offer";c.setAttribute("role","status");c.style.cssText="position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:9000;max-width:420px;margin:auto;padding:18px;border-radius:18px;background:#0f3129;color:#f4f1e8;font:15px/1.5 Inter,system-ui,sans-serif;box-shadow:0 14px 40px rgba(0,0,0,.45)";
  c.innerHTML='<b style="display:block;font-size:17px;color:#e8c37b">Open JWT with your fingerprint or a PIN</b><p style="margin:6px 0 14px;color:#d5e0da">You stay signed in, and nobody else can open JWT on this phone.</p><div style="display:flex;gap:10px"><button type="button" style="flex:1;min-height:46px;border:0!important;border-radius:12px;background:#e8c37b!important;color:#10231d!important;font:600 15px Inter,sans-serif">Set up</button><button type="button" style="flex:1;min-height:46px;border:1px solid #4c6f64;border-radius:12px;background:none;color:#f4f1e8;font:600 15px Inter,sans-serif">Not now</button></div>';
  const [yes,no]=c.querySelectorAll("button");yes.onclick=()=>{c.remove();A.lockOpen()};no.onclick=()=>c.remove();document.body.append(c)};
 let n=0;const t=setInterval(()=>{if(++n>60)clearInterval(t);if(document.body.classList.contains("jwt-auth-pending")||document.querySelector(".jwt-update"))return;clearInterval(t);offer()},1000)});
/* back: close what is open, then return to Home, then leave the page */
window.JWTBack=()=>{if(document.documentElement.classList.contains("help-open")){document.querySelector(".help-box .help-x")?.click();return true}if(window.JWTPageBack?.())return true;if(window.JWTCloseTheme?.())return true;const d=[...document.querySelectorAll("dialog[open]")].pop();if(d){d.close();return true}
 const open=()=>document.querySelectorAll('#jwtBellPanel:not([hidden]),.drawer:not([inert]),.atmos.open,.jwt-sheet,[role="dialog"]:not([hidden]):not([inert])').length,was=open();
 if(was){(document.activeElement||document.body).dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true,cancelable:true}));if(open()<was)return true}
 const p=document.querySelector(".side [data-page].active");if(p&&p.dataset.page!=="home"&&typeof window.show==="function"){window.show("home");return true}return false};
})();
