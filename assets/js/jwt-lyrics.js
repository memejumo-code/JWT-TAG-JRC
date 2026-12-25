/* Find lyrics: searches LRCLIB (lrclib.net), a free lyrics library written by the public. Only the words typed in the
   search box are sent. The person chooses a version, checks it, and it goes into the lyrics box where it can be corrected.
   JWTLyrics.find({title,artist,duration,timing}) gives {title,artist,text,timed} or null. */
window.JWTLyrics=(()=>{
 const API="https://lrclib.net/api/search?",css=`
.jl{width:min(680px,94vw);max-height:92dvh;padding:22px;border:1px solid var(--line,#4c6f64);border-radius:20px;background:rgb(var(--deep,6 17 12));color:var(--ink,#f4f1e8);font:16px/1.5 var(--ui,Inter,sans-serif)}.jl::backdrop{background:rgba(0,0,0,.6)}
.jl h2{margin:0 0 4px;font-size:23px}.jl p{margin:0 0 12px;color:var(--muted,#c5d0ca);font-size:14px}
.jl form{display:flex;gap:8px;margin:0 0 12px}.jl input{flex:1;min-width:0;min-height:48px;padding:0 14px;border:1px solid var(--line,#4c6f64);border-radius:12px;background:rgba(255,255,255,.06);color:inherit;font:inherit}
.jl button{min-height:46px;padding:0 16px;border:1px solid var(--line,#4c6f64);border-radius:12px;background:rgba(255,255,255,.06);color:inherit;font:600 15px var(--ui,Inter,sans-serif);cursor:pointer}.jl button.go{border-color:transparent;background:var(--gold,#e8c37b);color:var(--on-gold,#10231d)}.jl button:focus-visible,.jl input:focus-visible{outline:2px solid var(--gold,#e8c37b);outline-offset:2px}.jl button:disabled{opacity:.5}
.jl ul{list-style:none;margin:0;padding:0;display:grid;gap:8px;max-height:46dvh;overflow:auto}.jl li button{width:100%;min-height:62px;padding:10px 14px;text-align:left;font-weight:400;line-height:1.35}.jl li b{display:block;font-size:16px}.jl li span{font-size:13.5px;color:var(--muted,#c5d0ca)}.jl li em{font-style:normal;color:var(--gold,#e8c37b)}
.jl pre{margin:0 0 12px;padding:14px 16px;max-height:44dvh;overflow:auto;border-radius:12px;background:rgba(255,255,255,.06);white-space:pre-wrap;font:15px/1.65 var(--ui,Inter,sans-serif)}
.jl .acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.jl .acts .sp{flex:1}.jl [hidden]{display:none!important}
@media(max-width:560px){.jl{padding:18px 16px}.jl .acts button{flex:1 1 44%}.jl .acts .sp{display:none}}`;
 const plain=t=>String(t||"").replace(/\r/g,"").trim(),mm=s=>Math.floor(s/60)+":"+String(Math.round(s%60)).padStart(2,"0");
 /* a file name is not a title: "01 - Way_Maker (Official Video) 320kbps" becomes "Way Maker" */
 const tidy=s=>String(s||"").replace(/_/g," ").replace(/\.(mp3|m4a|wav|ogg|aac|flac|opus|mp4)$/i,"").replace(/[([][^)\]]*(official|video|audio|lyric|live|hd|4k|remix|cover|kbps)[^)\]]*[)\]]/gi," ").replace(/\b(official|music video|lyrics? video|lyrics|\d+ ?kbps|hd|4k)\b/gi," ").replace(/^\s*\d{1,3}\s*[-.)]\s*/,"").replace(/\s*[-|–—]\s*/g," ").replace(/\s+/g," ").trim();
 /* words without times: from the plain text, or from the timed one */
 const words=r=>plain(r.plainLyrics)||plain(r.syncedLyrics).replace(/^\[\d+:\d+(\.\d+)?\]\s?/gm,"");
 const score=(r,o)=>{const n=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]/g,"").trim(),t=n(o.title);let v=0;if(t&&n(r.trackName)===t)v+=4;else if(t&&n(r.trackName).includes(t))v+=2;if(o.artist&&n(r.artistName).includes(n(o.artist)))v+=3;if(o.duration&&r.duration){const d=Math.abs(o.duration-r.duration);v+=d<3?4:d<10?1:0}if(r.syncedLyrics&&o.timing)v+=1;return v};
 let d=null;
 function make(){const s=document.createElement("style");s.textContent=css;document.head.append(s);d=document.createElement("dialog");d.className="jl";d.setAttribute("aria-labelledby","jlHead");
  d.innerHTML=`<h2 id="jlHead">Find lyrics</h2><div id="jlA"><p id="jlSay" role="status" aria-live="polite"></p><form id="jlForm"><input id="jlQ" type="search" enterkeyhint="search" autocomplete="off" aria-label="Song title and singer" placeholder="Song title and singer"><button class="go" type="submit">Search</button></form><ul id="jlList"></ul></div>
  <div id="jlB" hidden><p id="jlAbout"></p><pre id="jlText" tabindex="0"></pre><p>Check the words before you use them. They are written by the public, and they belong to the songwriters. Use them where your church has permission.<span id="jlWarn"></span></p></div>
  <div class="acts"><button type="button" id="jlBack" hidden>Other versions</button><span class="sp"></span><button type="button" id="jlClose">Close</button><button type="button" id="jlWords" hidden>Use the words</button><button type="button" class="go" id="jlTimed" hidden>Use words and timing</button></div>`;
  document.body.append(d)}
 const $=i=>d.querySelector("#"+i);
 function find(o={}){if(!d)make();return new Promise(done=>{let found=[],pick=null,out=null,ask=null;
  const say=t=>$("jlSay").textContent=t,list=()=>{$("jlA").hidden=false;$("jlB").hidden=$("jlBack").hidden=$("jlWords").hidden=$("jlTimed").hidden=true};
  const search=async()=>{const q=$("jlQ").value.trim();$("jlList").innerHTML="";if(q.length<2){say("Write the song title. The singer's name helps too.");return}
   if(!navigator.onLine){say("Connect to the internet to search.");return}
   ask?.abort();const me=ask=new AbortController(),slow=setTimeout(()=>me.abort(),20000);say("Searching…");
   try{const r=await fetch(API+new URLSearchParams({q}),{signal:me.signal});if(!r.ok)throw Error(r.status);const j=await r.json();if(me!==ask)return;const seen=new Set();
    found=(Array.isArray(j)?j:[]).filter(x=>x&&!x.instrumental&&words(x)).filter(x=>{const k=words(x).toLowerCase().replace(/\W/g,"").slice(0,400)+(x.syncedLyrics?1:0);return !seen.has(k)&&seen.add(k)}).sort((a,b)=>score(b,o)-score(a,o)).slice(0,20);
    if(!found.length){say("No lyrics found. Try a shorter title, another spelling, or add the singer's name. Some songs still need typing.");return}
    say(found.length===1?"1 version found. Tap it to read the words.":found.length+" versions found. Tap one to read the words.");
    $("jlList").replaceChildren(...found.map((x,i)=>{const li=document.createElement("li"),b=document.createElement("button"),t=document.createElement("b"),s=document.createElement("span");b.type="button";t.textContent=x.trackName||"Song";s.textContent=[x.artistName,x.duration?mm(x.duration):""].filter(Boolean).join(", ");b.append(t,s);if(x.syncedLyrics&&o.timing){const e=document.createElement("em");e.textContent=" · Follows the song";s.append(e)}b.onclick=()=>show(i);li.append(b);return li}))
   }catch(e){if(me===ask)say("The lyrics library did not answer. Check your internet and try again.")}finally{clearTimeout(slow)}};
  const show=i=>{pick=found[i];const timed=!!pick.syncedLyrics&&!!o.timing,off=o.duration&&pick.duration?Math.abs(o.duration-pick.duration):0;
   $("jlAbout").textContent=[pick.trackName,pick.artistName].filter(Boolean).join(", ")+(timed&&off>4?`. This version is ${Math.round(off)} seconds ${pick.duration>o.duration?"longer":"shorter"} than your recording, so the timing may not fit.`:"");
   $("jlWarn").textContent=o.replaces?" "+o.replaces:"";$("jlText").textContent=words(pick);$("jlA").hidden=true;$("jlB").hidden=$("jlBack").hidden=$("jlWords").hidden=false;$("jlTimed").hidden=!timed;$("jlWords").classList.toggle("go",!timed);$("jlText").scrollTop=0;(timed?$("jlTimed"):$("jlWords")).focus()};
  const use=timed=>{out={title:pick.trackName||"",artist:pick.artistName||"",timed,text:timed?plain(pick.syncedLyrics):words(pick)};d.close()};
  $("jlForm").onsubmit=e=>{e.preventDefault();search()};$("jlBack").onclick=list;$("jlClose").onclick=()=>d.close();$("jlWords").onclick=()=>use(false);$("jlTimed").onclick=()=>use(true);
  d.onclose=()=>{ask?.abort();ask=null;done(out)};
  list();$("jlList").innerHTML="";$("jlQ").value=[o.title,o.artist].map(tidy).filter(Boolean).join(" ");say("Search LRCLIB, a free lyrics library on the internet, then choose your version.");d.showModal();if($("jlQ").value)search();else $("jlQ").focus()})}
 return{find};
})();
