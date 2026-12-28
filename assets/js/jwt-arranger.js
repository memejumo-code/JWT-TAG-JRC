/* JWT arranger: puts mixed notes (lyrics, chords, keys, parts, cues) in their proper places.
   Works on the device without internet. It never invents words: every line it receives is
   either placed or listed under "unplaced" for the Music Director to decide. */
globalThis.JWTArranger=(function(){
"use strict";
const CHORD=/^[A-G](?:#|b)?(?:maj|min|dim|aug|sus|add|m|M|\+|°|ø)?\d{0,2}(?:(?:sus|add|maj|b|#|no)\d{1,2})*(?:\/[A-G](?:#|b)?)?$/;
const plain=s=>String(s).replace(/♯/g,"#").replace(/♭/g,"b");
const isChord=t=>CHORD.test(plain(t));
const words=s=>String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").match(/[\p{L}\p{N}']+/gu)||[];
const same=s=>words(s).join(" ");

/* section names in English and Kiswahili. "loose" words also appear in songs, so they need a colon, brackets or a line of their own */
const LABELS=[
 [/^(?:final|last)\s+chorus|^(?:kiitikio|korasi)\s+(?:cha|ya)\s+mwisho/i,"Final Chorus"],
 [/^pre[\s-]*chorus/i,"Pre-Chorus"],
 [/^(?:chorus|kiitikio|korasi|pambio|refrain)/i,"Chorus"],
 [/^(?:verse|ubeti|beti|stanza)/i,"Verse"],
 [/^(?:interlude|instrumental|turnaround)/i,"Interlude"],
 [/^(?:bridge|daraja)/i,"Bridge"],
 [/^vamp/i,"Vamp"],
 [/^(?:intro|introduction|utangulizi)/i,"Intro"],
 [/^outro/i,"Outro"],
 [/^(?:mwanzo)/i,"Intro",1],[/^(?:ending|mwisho|end)/i,"Outro",1],[/^tag/i,"Vamp",1]
];
const SHORT={i:"Intro",v:"Verse",pc:"Pre-Chorus",c:"Chorus",ch:"Chorus",b:"Bridge",br:"Bridge",o:"Outro",fc:"Final Chorus",int:"Interlude",vp:"Vamp"};
const DYN=/^(?:soft|softly|quiet|quietly|gentle|gently|build|builds|building|full|strong|loud|big|slow|slowly|fast|peak|low|high|medium|restrained|resolve|taratibu|polepole|pole|nguvu|kwa)$/i;
const FILL=/^(?:band|and|the|very|only|all|in|with|then|up|down|to|na|ya|sana|start|end|a|voices|acapella|cappella)$/i;

const PARTS=[
 ["vocals","vocals?|singers?|backing(?: vocals?)?|lead vocals?|harmony|harmonies|choir|soprano|alto|tenor|waimbaji|kwaya|sauti"],
 ["keys","keys|keyboards?(?: \\d)?|piano|pads?|organ|strings|kinanda"],
 ["guitar","(?:lead |rhythm |acoustic |electric )?guitars?|gitaa"],
 ["bass","bass(?: guitar)?|besi"],
 ["drums","drums?|drummer|percussion|cajon|shaker|ngoma"]
];
const PART_COLON=PARTS.map(([k,r])=>[k,new RegExp("^(?:"+r+")(?:\\s+(?:part|arrangement))?\\s*[:=\\u2013-]\\s*(.+)$","i")]);
const SAFE={vocals:"vocals|backing vocals?|soprano|alto|tenor",keys:"keys|keyboards?|piano|pads?|organ|kinanda",guitar:"(?:lead |rhythm |acoustic |electric )?guitars?|gitaa",bass:"bass(?: guitar)?|besi",drums:"drums?|drummer|percussion|cajon"};
const DOES=/\b(?:enters?|starts?|stops?|plays?|waits?|joins?|only|solo|groove|pattern|fills?|holds?|drops?|out|comes? in|anza|aanze|waanze|ingia|aingie|waingie|apige|wapige|asimame|asubiri)\b/i;

const num=s=>{const m=String(s).match(/\d+/);return m?Number(m[0]):0};

function heading(raw){
 const boxed=/^\s*[\[(].+[\])]\s*:?\s*$/.test(raw);
 const line=raw.trim().replace(/^[\[(*#\s]+/,"").replace(/[\])*]+(?=\s*:?\s*$)/,"").trim();
 for(const [re,name,loose] of LABELS){
  const m=line.match(re);if(!m)continue;
  let rest=line.slice(m[0].length),n=0;
  const d=rest.match(/^\s*(?:ya|wa|la|cha)?\s*(\d{1,2})(?![\d/])/i);if(d){n=Number(d[1]);rest=rest.slice(d[0].length)}
  if(/^[\p{L}\p{N}']/u.test(rest))return null; /* part of a longer word */
  rest=rest.replace(/^\s+chords?(?=\s*[:=])/i,"");
  const mark=rest.match(/^\s*[\])]*\s*[:\u2013=-]+\s*/),x2=/^\s*\(?[x×]\s*\d\)?\s*$/i;
  const body=(mark?rest.slice(mark[0].length):rest).trim();
  const full=name==="Verse"||name==="Bridge"&&n?name+(n?" "+n:""):name;
  if(!body)return{name:full,rest:""};
  if(x2.test(body))return{name:full,rest:"",cue:"Repeat "+body.replace(/[()]/g,"")};
  if(loose&&!mark&&!boxed)return null;
  if(mark)return{name:full,rest:body};
  const toks=body.replace(/^chords?\s*/i,"").split(/[\s|,]+/).filter(Boolean);
  if(toks.length&&toks.every(isChord))return{name:full,rest:body};
  if(toks.every(t=>DYN.test(t)||FILL.test(t))&&toks.some(t=>DYN.test(t)))return{name:full,rest:body};
  if(/^(?:key|ufunguo)\b/i.test(body))return{name:full,rest:body};
  return null;
 }
 return null;
}

const KEY=/\b(?:key|ufunguo|funguo|scale)\b\s*(?:of|ya|wa|is|ni)?\s*[:=\u2013-]?\s*([A-Ga-g])(?:\s*(#|b|♯|♭|sharp|flat)(?![a-z]))?(?:\s*(major|minor|maj|min|m)\b)?(?![\p{L}#])/iu;
const BPM=/\b(?:tempo|bpm|speed)\b\s*(?:is|ni|ya)?\s*[:=\u2013-]?\s*(\d{2,3})(?:\s*bpm)?\b|\b(\d{2,3})\s*bpm\b/i;
const TIME=/\b(?:time(?: signature)?\s*[:=]?\s*)?([2346912]{1,2}\/[48])\b(?:\s*time)?/i;
const keyOf=m=>{let a=(m[2]||"").toLowerCase();a=a==="sharp"||a==="♯"||a==="#"?"#":a?"b":"";return{name:m[1].toUpperCase()+a,minor:/^m(?!a)/i.test(m[3]||"")}};

function chordTokens(line){
 const out=[],re=/\S+/g;let m,bars=/\|/.test(line);
 while((m=re.exec(plain(line)))){const t=m[0].replace(/^[|(,]+|[|),.]+$/g,"");if(!t||/^(?:[-\u2013%|/]+|[x×]\d)$/i.test(t))continue;
  const bits=t.split(/[-\u2013|,]/).filter(Boolean);if(!bits.every(isChord))return null;
  bits.forEach((b,i)=>out.push({name:b,pos:m.index+(i?t.indexOf(b,i):0)}))}
 return out.length?{list:out,bars}:null;
}
/* chord sheets as people write them: amin, emin7 and D/f# become Am, Em7 and D/F#; "G / C G / D" is three bars, "|C / |G" is two.
   The chords keep their place above the words. "REPEAT CHORUS" becomes the order of the song */
const fixChord=t=>{const m=/^([A-Ga-g])(#|b)?(min|mi|-)?([^/]*)(?:\/([A-Ga-g])(#|b)?)?$/.exec(plain(t));if(!m||/[a-g]/.test(m[1])&&!m[3])return t;const c=m[1].toUpperCase()+(m[2]||"")+(m[3]?"m":"")+m[4]+(m[5]?"/"+m[5].toUpperCase()+(m[6]||""):"");return CHORD.test(c)?c:t};
function chartRow(raw){
 let s=raw.replace(/[‖]|\[\]|\[\||\|\]|\|\|/g,"|"),tail="";const e=s.match(/^(.*\S)\s*\(([^()]{2,40})\)\s*$/);if(e&&!isChord(e[2].trim())&&!/^[x×]\s*\d$|^\d\s*[x×]$/i.test(e[2].trim())){s=e[1];tail=e[2].trim()}
 const bars=s.includes("|");if(!bars&&/(^|\s)\/|\/(\s|$)/.test(s))s=s.replace(/\/(?=\s|$)|(^|\s)\//g,(a,b)=>(b||"")+"|");else if(bars)s=s.replace(/(^|[\s|])\/(?=[\s|]|$)/g,"$1 ");
 let ok=0;const out=s.replace(/[^\s|]+/g,t=>{if(/^[-\u2013%]+$|^[x×]\d$/i.test(t))return t;const c=fixChord(t);if(isChord(c)){ok++;return c.padEnd(t.length)}ok=-99;return t});
 return ok>0?{row:out.replace(/\s+$/,""),tail}:null;
}
function chart(text){
 const L=String(text||"").replace(/\r/g,"").split("\n"),out=[],order=[];let again=false;
 /* a name in capitals, then the writers, then "6/8 - 147 BPM" or the first part */
 const top=L.map((l,i)=>[l.trim(),i]).filter(x=>x[0]).slice(0,6),stop=top.findIndex(([l],i)=>i&&(/\d\s*[cb]pm$/i.test(l)||heading(l)));
 if(stop>0&&stop<5&&/\p{Lu}{2}/u.test(top[0][0])&&!/\p{Ll}|:/u.test(top[0][0])&&!heading(top[0][0])&&!chartRow(top[0][0])&&top.slice(1,stop).every(([l])=>!/[:|\[]/.test(l)&&!chartRow(l))){L[top[0][1]]="Title: "+top[0][0];top.slice(1,stop).forEach(([l,i],n)=>{L[i]=n?"":"Artist: "+top.slice(1,stop).map(x=>x[0]).join(" ")})}
 L.forEach(l=>{const c=l.trim()&&chartRow(l);if(c){out.push(c.row);if(c.tail)out.push("("+c.tail+")");return}
  const r=/^\s*\[?(?:repeat|rudia)\s+([^\]x×]{3,24}?)\]?\s*(?:[x×]\s*(\d))?\s*$/i.exec(l),h=heading(r?"["+r[1]+"]":l);if(r&&h){again=true;for(let i=0;i<Math.min(6,Number(r[2])||1);i++)order.push(h.name);out.push("");return}
  if(h&&/^\s*[\[(]/.test(l)||h&&!h.rest)order.push(h.name);out.push(l.replace(/\bCPM\b/g,"BPM"))});
 return{text:out.join("\n"),order:again&&order.length>1&&!L.some(l=>/^\s*(?:order|song map|structure|mpangilio)\s*[:=]/i.test(l))?order:null};
}
/* "[G]Bwana ni [D]mwema" into words and chords with their places */
function splitInline(line){
 const chords=[];let text="",last=0;const re=/\[([^\]]{1,12})\]/g;let m;
 while((m=re.exec(line))){const n=plain(m[1].trim());if(!isChord(n))continue;text+=line.slice(last,m.index);chords.push({name:n,pos:text.length});last=m.index+m[0].length}
 return{text:text+line.slice(last),chords};
}
const joinInline=l=>{let o="",at=0;[...(l.chords||[])].sort((a,b)=>a.pos-b.pos).forEach(c=>{const p=Math.max(at,Math.min(c.pos,l.text.length));o+=l.text.slice(at,p)+"["+c.name+"]";at=p});return o+l.text.slice(at)};

function flowOf(text){
 const out=[];
 for(const raw of text.split(/\s*(?:,|>|→|\u2013|\s-\s|\s-|-\s|\||;)\s*|\s+(?=(?:v\d|c\b|b\b|pc\b))/i)){
  const t=raw.trim().replace(/[.]+$/,"");if(!t)continue;
  const x=t.match(/\s*[x×]\s*(\d)$/i),b=x?t.slice(0,x.index).trim():t,times=x?Math.min(6,Number(x[1])):1;
  let name=null;const s=b.match(/^([a-z]{1,3})\s*(\d*)$/i);
  if(s&&SHORT[s[1].toLowerCase()]){name=SHORT[s[1].toLowerCase()];if(name==="Verse"&&s[2])name+=" "+s[2]}
  else{const h=heading("["+b+"]");if(h)name=h.name}
  if(!name)return null;
  for(let i=0;i<times;i++)out.push(name);
 }
 return out.length>1?out:null;
}
const RANK={Intro:0,"Pre-Chorus":15,Chorus:20,Interlude:45,Bridge:50,Vamp:60,"Final Chorus":70,Outro:80};
const rank=n=>/^Verse/.test(n)?(num(n)<2?10:28+num(n)):/^Bridge \d/.test(n)?50+num(n)/10:RANK[n]??40;

const SW=new Set("na wa ya ni kwa bwana mungu yesu wewe mimi sisi nina wangu yako yake katika moyo sifa roho utukufu milele neema baba mwana asante tunakuabudu nakupenda wema mwema leo daima hakuna kama".split(" "));
const EN=new Set("the and of you i my your is in to we lord god jesus holy praise love heart king glory for all me his with are be will sing worship our".split(" "));

function arrange(input){
 const sheet=chart(input),src=(sheet.text+(sheet.order?"\nOrder: "+sheet.order.join(", "):"")).replace(/\r/g,"").replace(/\u00a0/g," ").split("\n");
 const d={title:"",artist:"",key:"",minor:false,bpm:"",time:"",language:"",category:"",sections:[],parts:{vocals:"",keys:"",guitar:"",bass:"",drums:"",other:""},flow:null,unplaced:[],checks:[],engine:"built-in"};
 const add=(k,t)=>{d.parts[k]=(d.parts[k]?d.parts[k]+"\n":"")+t.trim()};
 const sec=(name,guess)=>{let s=d.sections.find(x=>x.name===name);if(!s){s={name,lines:[],chords:"",dynamics:"",groove:"",purpose:"",mdCue:"",guess:!!guess};d.sections.push(s)}return s};
 const nextVerse=()=>{let n=1;while(d.sections.some(s=>s.name==="Verse "+n))n++;return"Verse "+n};
 const cue=(s,t)=>{s.mdCue=(s.mdCue?s.mdCue+" ":"")+t.trim()};
 const progression=(s,list)=>{const t=list.map(c=>c.name).join(" | ");s.chords=s.chords?s.chords+" | "+t:t};
 let cur=null,wait=null,blank=true,loose=null;
 const stanzas=[]; /* words with no heading */
 const flush=()=>{if(wait){if(cur)progression(cur,wait.list);else d.unplaced.push(wait.raw.trim());wait=null}};
 const setKey=k=>{if(!d.key){d.key=k.name;d.minor=k.minor}else if(d.key!==k.name)d.checks.push("Two keys were given, "+d.key+" and "+k.name+". "+d.key+" was used.")};
 const next=i=>{for(let j=i+1;j<src.length;j++)if(src[j].trim())return src[j];return""};
 const lyric=(raw)=>{
  const l=splitInline(raw.replace(/^\s*[•*]\s+/,"").replace(/\s+$/,""));const lead=l.text.length-l.text.trimStart().length;
  l.text=l.text.trimStart();l.chords.forEach(c=>c.pos=Math.max(0,c.pos-lead));
  let prog=null;
  if(wait){const row=wait.raw,spaced=/\S\s{2,}\S/.test(row.trim())||/^\s/.test(row)||wait.list.length===1;
   if(wait.bars||(!spaced&&wait.list.length>1&&l.text.length>row.trim().length*1.6))prog=wait.list;
   else wait.list.forEach(c=>l.chords.push({name:c.name,pos:Math.max(0,Math.min(c.pos-lead,l.text.length))}));
   wait=null}
  if(cur&&blank&&cur.lines.length>=2&&!cur.guess)cur=null;
  if(cur&&!cur.guess){if(prog)progression(cur,prog);cur.lines.push(l);return}
  cur=null;if(!loose||blank){loose={lines:[],prog:[]};stanzas.push(loose)}
  if(prog)loose.prog.push(...prog);loose.lines.push(l);
 };
 for(let i=0;i<src.length;i++){
  const raw=src[i],line=raw.trim();
  if(!line){flush();blank=true;continue}
  let m;
  /* named details */
  if((m=line.match(/^\{?\s*(?:title|song(?: title| name)?|wimbo|jina(?: la wimbo)?)\s*[:=]\s*([^}]+)\}?$/i))&&!d.title){d.title=m[1].trim();continue}
  if((m=line.match(/^\{?\s*(?:artist|singer|composer|by|source|mwimbaji|mtunzi)\s*[:=]\s*([^}]+)\}?$/i))){d.artist=m[1].trim();continue}
  if((m=line.match(/^(?:category|aina)\s*[:=]\s*(worship|praise|hymn|communion|offering|special|kuabudu|sifa|other)\b/i))){d.category={kuabudu:"Worship",sifa:"Praise"}[m[1].toLowerCase()]||m[1][0].toUpperCase()+m[1].slice(1).toLowerCase();continue}
  if((m=line.match(/^(?:language|lugha)\s*[:=]\s*(\p{L}+)/iu))){d.language=/^(?:ki)?swahili/i.test(m[1])?"Swahili":/^(?:english|kiingereza)/i.test(m[1])?"English":"Other";continue}
  if((m=line.match(/^(?:order|structure|flow|roadmap|song order|mpangilio)\s*[:=\u2013-]\s*(.+)$/i))){const f=flowOf(m[1]);if(f){d.flow=f;continue}add("other",line);continue}
  if((m=line.match(/^(?:md|cue|cues|notes?|nb|instructions?|maelezo|angalizo)\s*[:=\u2013-]\s*(.+)$/i))){add("other",m[1]);continue}
  /* a section name, possibly with something after it */
  const h=heading(raw);
  if(h){flush();let name=h.name;if(name==="Verse")name=nextVerse();cur=sec(name);loose=null;blank=false;if(h.cue)cue(cur,h.cue);
   if(h.rest){const r=h.rest.replace(/^chords?\s*[:=]?\s*/i,""),c=chordTokens(r),k=r.match(KEY),w=words(r);
    if(c)progression(cur,c.list);
    else if(k&&k.index===0&&w.length<=4)cue(cur,"Change to key "+keyOf(k).name+(keyOf(k).minor?" minor":"")+".");
    else if(w.every(t=>DYN.test(t)||FILL.test(t))&&w.some(t=>DYN.test(t)))cur.dynamics=r;
    else lyric(r)}
   continue}
  /* who plays what */
  const p=PART_COLON.find(x=>x[1].test(line));
  if(p){const said=line.match(p[1])[1],who=line.slice(0,line.length-said.length).replace(/[\s:=\u2013-]+$/,"");add(p[0],/^(?:vocals?|keys|guitars?|bass|drums?|gitaa|besi|kinanda|ngoma|sauti)$/i.test(who)?said:who+": "+said);continue}
  const does=Object.keys(SAFE).filter(k=>new RegExp("^(?:the\\s+)?(?:"+SAFE[k]+")\\b|\\b(?:and|na|with|,)\\s+(?:"+SAFE[k]+")\\b","i").test(line));
  if(does.length&&DOES.test(line)&&new RegExp("^(?:the\\s+)?(?:"+Object.values(SAFE).join("|")+")\\b","i").test(line)){does.forEach(k=>add(k,line));continue}
  /* key, tempo and time on a line of their own */
  if(/\b(?:key change|change key|modulat\w*|transpose|badili(?:sha)? (?:key|ufunguo))\b/i.test(line)){add("other",line);continue}
  let left=line;const k=left.match(KEY);if(k)left=left.replace(k[0]," ");const b=left.match(BPM);if(b)left=left.replace(b[0]," ");const t=left.match(TIME);if(t&&(k||b||/time/i.test(line)||left.trim()===t[0].trim()))left=left.replace(t[0]," ");
  if((k||b||t)&&!words(left).filter(w=>!/^(?:and|na|at|in|the|song|wimbo|time|tempo|ni|major|minor|about|around|kama)$/.test(w)).length){
   if(k)setKey(keyOf(k));if(b&&!d.bpm)d.bpm=String(b[1]||b[2]);if(t)d.time=t[1];continue}
  if(/^(?:repeat|rudia)\b/i.test(line)&&/(?:chorus|verse|bridge|kiitikio|korasi|pambio|ubeti|daraja|[x×]\s*\d)/i.test(line)){add("other",line);continue}
  /* chords */
  const c=chordTokens(raw.replace(/^\s*chords?\s*[:=]\s*/i,""));
  if(c){flush();wait={...c,raw:raw.replace(/^\s*chords?\s*[:=]\s*/i,"")};blank=false;continue}
  /* a first short line on its own is the title */
  if(!d.title&&!d.sections.length&&!stanzas.length&&words(line).length<=8&&!/\[[A-G]/.test(line)){
   const n=next(i),after=src[i+1]!==undefined&&!src[i+1].trim(),nt=n.trim();
   if(n&&(after||heading(n)||KEY.test(nt)||BPM.test(nt))){d.title=line.replace(/^["'“]|["'”]$/g,"").replace(/[:.]$/,"");d.checks.push("The title was taken from the first line.");continue}}
  lyric(raw);blank=false;
 }
 flush();
 /* one loose line at the very top is the title */
 if(!d.title&&stanzas.length&&stanzas[0].lines.length===1&&!stanzas[0].lines[0].chords.length&&(stanzas.length>1||d.sections.some(s=>s.lines.length))&&src.find(l=>l.trim()).trim()===stanzas[0].lines[0].text){d.title=stanzas.shift().lines[0].text;d.checks.push("The title was taken from the first line.")}
 /* words with no heading: a repeated group is the chorus, the others are verses in order */
 const seen=new Map();stanzas.forEach(s=>{const k=same(s.lines.map(l=>l.text).join(" "));seen.set(k,(seen.get(k)||0)+1)});
 const chorusKnown=()=>d.sections.find(s=>s.name==="Chorus"),done=new Set();let guessed=0;
 stanzas.forEach(s=>{const k=same(s.lines.map(l=>l.text).join(" "));if(done.has(k))return;done.add(k);
  const old=d.sections.find(x=>x.lines.length&&same(x.lines.map(l=>l.text).join(" "))===k);if(old)return;
  const name=seen.get(k)>1&&!chorusKnown()?"Chorus":d.sections.find(x=>/^Verse \d/.test(x.name)&&!x.lines.length)?.name||nextVerse();
  const x=sec(name,true);x.guess=true;x.lines=s.lines;if(s.prog.length)progression(x,s.prog);guessed++});
 if(guessed)d.checks.push(guessed===1?"One group of words had no heading. Check the name given to it.":guessed+" groups of words had no heading. Check the names given to them.");
 return finish(d,input);
}

/* shared by the built-in arranger and the AI: order, summaries and an honest check of what is missing */
function finish(d,input){
 d.sections=d.sections.filter(s=>s.lines.length||s.chords||s.dynamics||s.mdCue);
 if(d.flow){const f=d.flow,at=n=>{const i=f.indexOf(n);return i<0?999+rank(n):i};d.sections.sort((a,b)=>at(a.name)-at(b.name));
  const miss=[...new Set(f.filter(n=>!d.sections.some(s=>s.name===n)))];if(miss.length)d.checks.push("The song order names "+miss.join(", ")+", but no words or chords were given for "+(miss.length>1?"them.":"it."))}
 else d.sections.sort((a,b)=>rank(a.name)-rank(b.name));
 d.sections.forEach(s=>{if(!s.chords){const row=s.lines.map(l=>[...l.chords].sort((a,b)=>a.pos-b.pos).map(c=>c.name).join(" ")).filter(Boolean);s.chords=row.join(" | ")}});
 if(!d.language){let sw=0,en=0;d.sections.forEach(s=>s.lines.forEach(l=>words(l.text).forEach(w=>{if(SW.has(w))sw++;if(EN.has(w))en++})));if(sw||en)d.language=sw>=en?"Swahili":"English"}
 if(!d.title)d.checks.push("No title was found.");
 if(!d.key)d.checks.push("No key was found. Choose it before saving.");
 if(!d.bpm)d.checks.push("No tempo was found.");
 if(d.minor)d.checks.push("The key is "+d.key+" minor. The forms list the note only, so the word minor is kept in the notes.");
 return d;
}

/* compare what came in with what came out, word by word */
function compare(input,d){
 const bag={},give=t=>words(t).forEach(w=>bag[w]=(bag[w]||0)+1);
 [d.title,d.artist,d.key,d.bpm,d.time,...Object.values(d.parts),...(d.unplaced||[])].forEach(x=>give(x||""));
 d.sections.forEach(s=>{give(s.name);[s.chords,s.dynamics,s.groove,s.mdCue,s.purpose].forEach(x=>give(x||""));s.lines.forEach(l=>{give(l.text);l.chords.forEach(c=>give(c.name))})});
 const src={};words(input+"\n"+String(input).split("\n").map(l=>splitInline(l).text).join("\n")).forEach(w=>src[w]=(src[w]||0)+1);
 const missing=String(input).split("\n").filter(l=>{const w=words(l).filter(x=>x.length>2&&!/^\d+$/.test(x));if(/^(?:order|structure|flow|roadmap|song order|mpangilio|language|lugha|category|aina)\s*[:=\u2013-]/i.test(l.trim())||KEY.test(l)||BPM.test(l))return false;const p=PART_COLON.find(x=>x[1].test(l.trim()));if(p)return words(l.trim().match(p[1])[1]).some(x=>x.length>2&&!bag[x]);return w.length>1&&!heading(l)&&w.filter(x=>!bag[x]).length>=Math.max(1,w.length/2)}).map(l=>l.trim());
 const added=[];d.sections.forEach(s=>s.lines.forEach(l=>{const w=words(l.text);if(w.some(x=>!src[x]))added.push(l.text)}));
 return{missing,added};
}

const lyricsText=d=>d.sections.filter(s=>s.lines.length).map(s=>"["+s.name+"]\n"+s.lines.map(l=>l.text).join("\n")).join("\n\n");
/* the shape the official song library uses: line number and letter position for each chord */
function toSong(d){
 const rows=[],chords=[];
 d.sections.filter(s=>s.lines.length).forEach((s,i)=>{if(i)rows.push("");rows.push("["+s.name+"]");s.lines.forEach(l=>{l.chords.forEach(c=>chords.push({line:rows.length,pos:Math.min(c.pos,l.text.length),name:c.name}));rows.push(l.text)})});
 const notes=[];if(d.minor)notes.push("Key: "+d.key+" minor");if(d.time)notes.push("Time: "+d.time);if(d.flow)notes.push("Order: "+d.flow.join(", "));
 d.sections.forEach(s=>{const x=[s.chords&&!s.lines.some(l=>l.chords.length)?"chords "+s.chords:"",s.dynamics,s.groove,s.mdCue].filter(Boolean);if(x.length)notes.push(s.name+": "+x.join(". "))});
 [["vocals","Vocals"],["keys","Keyboard"],["guitar","Guitar"],["bass","Bass"],["drums","Drums"],["other","MD"]].forEach(([k,n])=>{if(d.parts[k])notes.push(n+": "+d.parts[k].replace(/\n/g,"; "))});
 return{title:d.title,artist:d.artist,key:d.key,bpm:d.bpm,language:d.language,category:d.category,lyrics:rows.join("\n"),chords,notes:notes.join("\n")};
}
function toArrangement(d){
 const pick=s=>({name:s.name,chords:s.chords||"",groove:s.groove||"",dynamics:s.dynamics||"",purpose:s.purpose||"",mdCue:s.mdCue||""});
 const list=d.flow?[...d.flow.map(n=>d.sections.find(s=>s.name===n)).filter(Boolean),...d.sections.filter(s=>!d.flow.includes(s.name))]:d.sections;
 const other=[d.time?"Time: "+d.time:"",d.minor?"Key: "+d.key+" minor":"",d.parts.other].filter(Boolean).join("\n");
 return{title:d.title,key:d.key,tempo:d.bpm,...d.parts,other,sections:list.map(pick)};
}
return{arrange,finish,compare,toSong,toArrangement,lyricsText,splitInline,joinInline,isChord,heading,words,flowOf,chart,chartRow,fixChord};
})();
