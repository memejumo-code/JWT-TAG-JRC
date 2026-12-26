/* Packages for the projector and the Bible library: Bibles and hymn books that are downloaded once and then work without internet,
   songs written on this computer, and songs brought in from files of other programs. */
(()=>{
 const base=new URL("../../downloads/packs/",document.currentScript.src).href;
 const LIST=[
  {id:"NENO",kind:"bible",file:"bible-neno.jwtpack",name:"Neno: Biblia Takatifu",say:"Kiswahili Bible, all 66 books",size:"1.3 MB",by:"Biblica, licence CC BY-SA 4.0"},
  {id:"WEB",kind:"bible",file:"bible-web.jwtpack",name:"World English Bible",say:"English Bible, all 66 books",size:"1.2 MB",by:"Public domain"},
  {id:"hymns-en",kind:"songs",file:"hymns-english.jwtpack",name:"Old hymns, English",say:"100 hymns, from Amazing Grace to Blessed Assurance",size:"33 KB",by:"Public domain, written before 1929"}];
 const open=(name,store)=>new Promise((ok,no)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(store))r.result.createObjectStore(store,{keyPath:"id"})};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
 const act=async(name,store,mode,f)=>{const d=await open(name,store);return new Promise((ok,no)=>{const t=d.transaction(store,mode),q=f(t.objectStore(store));t.oncomplete=()=>{d.close();ok(q?.result)};t.onerror=t.onabort=()=>no(t.error||Error("storage"))})};
 const B=(m,f)=>act("jwt_bible_library_v1","translations",m,f),S=(m,f)=>act("jwt_song_packs_v1","packs",m,f);
 async function unpack(buf){const b=new Uint8Array(buf);let t;if(b[0]===31&&b[1]===139){if(typeof DecompressionStream!=="function")throw Error("Update Chrome or Edge to open packages.");t=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).text()}else t=new TextDecoder().decode(b);return JSON.parse(t.replace(/^\ufeff/,""))}
 async function keep(p){if(p?.format==="jwt-bible"&&p.books){await B("readwrite",s=>s.put({...p,installedAt:Date.now()}));return p}if(p?.format==="jwt-songs"&&Array.isArray(p.songs)){await S("readwrite",s=>s.put({...p,id:p.id||"pack-"+Date.now()}));return p}throw Error("This is not a JWT package.")}
 async function get(id,say=()=>{}){const x=LIST.find(l=>l.id===id),r=await fetch(base+x.file);if(!r.ok)throw Error("The download did not start.");const all=Number(r.headers.get("content-length"))||0,rd=r.body.getReader(),parts=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;say(all?n/all:0)}return keep(await unpack(await new Blob(parts).arrayBuffer()))}
 const have=async()=>{const[b,s]=await Promise.all([B("readonly",s=>s.getAllKeys()).catch(()=>[]),S("readonly",s=>s.getAll()).catch(()=>[])]);return{bibles:b,packs:s}};
 const remove=(kind,id)=>(kind==="bible"?B:S)("readwrite",s=>s.delete(id));

 /* ---------- the words of a song: headings in [brackets], one empty line between parts ---------- */
 const HEAD=/^\s*[\[(]?\s*(verse|chorus|refrain|bridge|pre[ -]?chorus|intro|ending|outro|tag|interlude|vamp|beti|ubeti|kiitikio|korasi|pambio|daraja|mwisho|mwanzo|stanza|strophe|v|c|b)\.?\s*(?:ya\s*)?(\d{0,2})\s*[\])]?\s*[:.]?\s*$/i;
 const NAME={v:"Verse",stanza:"Verse",strophe:"Verse",c:"Chorus",refrain:"Chorus",korasi:"Kiitikio",b:"Bridge",ubeti:"Beti",outro:"Ending"},nice=w=>NAME[w.toLowerCase()]||w[0].toUpperCase()+w.slice(1).toLowerCase();
 function tidy(t){const L=String(t||"").replace(/\r/g,"").replace(/\t/g," ").replace(/[\u00a0\u2028]/g," ").split("\n").map(l=>l.replace(/\s+$/,"").replace(/^ +/,"").replace(/ {2,}/g," "));let out=[],n=0,named=L.some(l=>HEAD.test(l)&&l.trim().length>1||/^\[.+\]$/.test(l));
  for(const l of L){const m=HEAD.exec(l);if(m&&(m[1].length>1||m[2])){if(out.length&&out.at(-1))out.push("");out.push("["+nice(m[1])+(m[2]?" "+m[2]:"")+"]");continue}
   const v=/^(\d{1,2})\s*[.):]\s+(\S.*)$/.exec(l);if(v&&(!out.length||!out.at(-1)||/^\[/.test(out.at(-1)))){if(!/^\[/.test(out.at(-1)||""))out.push("[Verse "+v[1]+"]");out.push(v[2]);named=true;continue}
   if(!l&&(!out.length||!out.at(-1)))continue;out.push(l)}
  while(out.length&&!out.at(-1))out.pop();
  if(!named){const parts=out.join("\n").split(/\n\n+/),seen={};parts.forEach(p=>seen[p]=(seen[p]||0)+1);return parts.map(p=>(seen[p]>1?"[Chorus]":"[Verse "+ ++n+"]")+"\n"+p).join("\n\n")}
  if(out.length&&!/^\[/.test(out[0]))out.unshift("[Verse 1]");
  return out.join("\n").replace(/(\[[^\]\n]+\])\n\n+/g,"$1\n")}

 /* ---------- songs from other programs ---------- */
 const xmlText=e=>{let s="";e.childNodes.forEach(n=>{if(n.nodeType===3)s+=n.nodeValue;else if(n.nodeName.toLowerCase()==="br")s+="\n";else if(!/^(chord|comment)$/i.test(n.nodeName))s+=xmlText(n)});return s};
 function fromXml(t){const d=new DOMParser().parseFromString(t,"text/xml"),q=s=>d.querySelector(s)?.textContent.trim()||"";if(d.querySelector("parsererror"))throw Error("The file is damaged.");
  if(d.querySelector("verse lines")){const NM={v:"Verse",c:"Chorus",b:"Bridge",p:"Pre chorus",i:"Intro",e:"Ending",o:"Other"},nm=k=>{const m=/^([a-z])(\d*)/i.exec(k||"v1");return(NM[m[1].toLowerCase()]||"Verse")+(m[2]?" "+m[2]:"")};return[{title:q("titles title"),author:[...d.querySelectorAll("authors author")].map(x=>x.textContent).join(", "),lyrics:[...d.querySelectorAll("verse")].map(v=>"["+nm(v.getAttribute("name"))+"]\n"+[...v.querySelectorAll("lines")].map(l=>xmlText(l).split("\n").map(x=>x.trim()).filter(Boolean).join("\n")).join("\n")).join("\n\n"),order:q("verseOrder")?q("verseOrder").split(/\s+/).map(nm):undefined}]}
  if(d.querySelector("song lyrics")){const l=q("song lyrics").split("\n").filter(x=>!/^[.;]/.test(x)).map(x=>{const m=/^\s*\[([A-Z])(\d*)\]/i.exec(x);return m?"\n["+({V:"Verse",C:"Chorus",B:"Bridge",P:"Pre chorus",T:"Tag",E:"Ending"}[m[1].toUpperCase()]||"Verse")+(m[2]?" "+m[2]:"")+"]":x.replace(/^\s?\d? ?/,"").replace(/\|\|?/g,"\n").replace(/_+/g,"")}).join("\n");return[{title:q("song title"),author:q("song author"),lyrics:l.trim()}]}
  throw Error("JWT does not know this kind of song file.")}
 function fromSng(t){const h={},L=t.replace(/\r/g,"").split("\n");let i=0;while(L[i]?.startsWith("#")){const m=/^#([^=]+)=(.*)$/.exec(L[i]);if(m)h[m[1].toLowerCase()]=m[2];i++}return[{title:h.title||"",author:h.author||"",lyrics:tidy(L.slice(i).join("\n").split(/^-{2,3}[A-Z]?\s*$/m).map(x=>x.trim()).filter(Boolean).join("\n\n"))}]}
 /* a whole book as plain text: "Na. 12 Title", "No 12 Title", "#12 Title", "12 TITLE IN CAPITALS", or a line of === between songs */
 function fromText(t,name=""){t=t.replace(/\r/g,"").replace(/^\ufeff/,"");const L=t.split("\n"),out=[];let cur=null;const start=(n,title)=>{cur={n:n?Number(n):undefined,title:(title||"").trim(),l:[]};out.push(cur)};
  const A=/^\s*(?:na|no|namba|number|nambari|tenzi|wimbo|hymn|song)\s*[.:#]?\s*(\d{1,4})\s*[.:)\-\u2013]*\s*(.*)$/i,H=/^\s*#\s*(\d{1,4})\s*[.:)\-]*\s*(.*)$/,C=/^\s*(\d{1,4})\s*[.:)\-\u2013]?\s+([^a-z]{4,})$/,R=/^\s*[=*_~]{3,}\s*$/;
  L.forEach((l,i)=>{const m=A.exec(l)||H.exec(l)||(C.exec(l)&&/[A-Z]{3}/.test(l)?C.exec(l):null);if(m)return start(m[1],m[2]);if(R.test(l))return start("","");if(!cur&&!l.trim())return;if(!cur)start("","");if(!cur.title&&l.trim()&&!HEAD.test(l)&&!/^\[/.test(l)){cur.title=l.trim().replace(/^title\s*:\s*/i,"");return}cur.l.push(l)});
  const S=out.map(s=>({n:s.n,title:s.title.replace(/\s+/g," ").slice(0,120),lyrics:tidy(s.l.join("\n"))})).filter(s=>s.title&&s.lyrics.replace(/\[[^\]]*\]/g,"").trim());if(S.length===1&&out.length===1&&!S[0].n&&name&&/^\[|\n/.test("")===false)S[0].title=S[0].title||name;return S}
 async function readFile(f){const n=f.name.toLowerCase(),nice=f.name.replace(/\.[^.]+$/,"");if(f.size>3e7)throw Error("This file is too large.");if(/\.(jwtpack|json|gz)$/.test(n)){const p=await unpack(await f.arrayBuffer());return p.format?{pack:p}:{songs:(Array.isArray(p)?p:p.songs||[]).filter(s=>s?.title&&s.lyrics).map(s=>({n:s.n||s.number,title:String(s.title),author:s.author||s.artist||"",lyrics:tidy(s.lyrics),order:s.order}))}}
  let t=await f.text();if(t.includes("\ufffd"))t=new TextDecoder("windows-1252").decode(await f.arrayBuffer());if(/^\s*<(\?xml|song)/.test(t))return{songs:fromXml(t)};if(/\.sng$/.test(n)||/^\ufeff?#(LangCount|Title|Editor|Version)=/i.test(t))return{songs:fromSng(t.replace(/^\ufeff/,""))};return{songs:fromText(t,nice)}}

 /* ---------- finding a passage: John 3:16, Yohana 3:16-18, Zab 23, 1 Kor 13 ---------- */
 const norm=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/^(iii|ii|i)\s+/,m=>m.trim().length+" ").replace(/[^a-z0-9]/g,"");
 const EXTRA={PSA:["psalm","zab","zb"],SNG:["songofsongs","wimbo"],MAT:["mt","mat","mathayo"],MRK:["mk","marko"],LUK:["lk"],JHN:["jn","yn","yoh","yohana","john"],ACT:["mdo","matendo"],ROM:["rum","warumi"],REV:["ufu","ufunuo","rev"],GEN:["mwa","mwanzo"],EXO:["kut","kutoka"],ISA:["isa","isaya"],PRO:["mit","mithali"],JAS:["yak"],HEB:["ebr","waebrania"],EPH:["efe","waefeso"],PHP:["flp","wafilipi"],GAL:["gal","wagalatia"],COL:["kol","wakolosai"],"1CO":["1kor","1wakorintho"],"2CO":["2kor","2wakorintho"],JOB:["ayu","ayubu"],DEU:["kum"],NUM:["hes"],LEV:["law","mambowalawi"],JDG:["amu"],JOS:["yos"],EZK:["eze"],JER:["yer"],ECC:["mhu"]};
 const EN={};
 function book(rec,name){const k=norm(name);if(!k)return null;const L=Object.values(rec.books),alt=b=>[norm(b.name),b.code.toLowerCase(),...(EXTRA[b.code]||[]),...(EN[b.code]?[norm(EN[b.code])]:[])];return L.find(b=>alt(b).includes(k))||L.find(b=>alt(b).some(a=>a.startsWith(k)))||null}
 function ref(rec,q){const m=/^\s*((?:[1-3i]{1,3}\s*)?[^\d:]+?)\.?\s*(\d+)?(?:\s*[:.,\s]\s*(\d+)(?:\s*[-\u2013]\s*(\d+))?)?\s*$/i.exec(q);if(!m)return null;const b=book(rec,m[1]);if(!b||!m[2]&&norm(m[1]).length<3)return null;const c=b.chapters[m[2]||1];if(!c)return m[2]?{book:b,bad:true}:null;return{book:b,chapter:Number(m[2]||1),from:m[3]?Number(m[3]):0,to:m[4]?Number(m[4]):m[3]?Number(m[3]):0}}
 function search(rec,q,max=80){const w=q.toLowerCase().split(/\s+/).filter(x=>x.length>1);if(!w.length)return[];const out=[];for(const b of Object.values(rec.books))for(const c in b.chapters)for(const v in b.chapters[c]){const t=b.chapters[c][v].toLowerCase();if(w.every(x=>t.includes(x))){out.push({book:b,chapter:Number(c),verse:Number(v),text:b.chapters[c][v]});if(out.length>=max)return out}}return out}
 window.JWTPacks={LIST,EN,get,keep,have,remove,unpack,readFile,fromText,tidy,bible:id=>B("readonly",s=>s.get(id)),ref,search,
  file:o=>new Blob([JSON.stringify(o)],{type:"application/json"}),
  mine:{all:()=>{try{const v=JSON.parse(localStorage.getItem("jwt_desk_songs_v1")||"[]");return Array.isArray(v)?v:[]}catch{return[]}},save(L){localStorage.setItem("jwt_desk_songs_v1",JSON.stringify(L))}}};
})();
