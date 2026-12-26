(() => {
"use strict";
const DB_NAME = "jwt_bible_library_v1";
const STORE = "translations";
let TRANSLATION_ID = localStorage.getItem("jwt_bible_pick")||"NENO";
const bookName=code=>installed?.books[code]?.name||BOOKS.find(b=>b[0]===code)?.[1]||code;
const BOOKS = [
["GEN","Genesis"],["EXO","Exodus"],["LEV","Leviticus"],["NUM","Numbers"],["DEU","Deuteronomy"],
["JOS","Joshua"],["JDG","Judges"],["RUT","Ruth"],["1SA","1 Samuel"],["2SA","2 Samuel"],
["1KI","1 Kings"],["2KI","2 Kings"],["1CH","1 Chronicles"],["2CH","2 Chronicles"],["EZR","Ezra"],
["NEH","Nehemiah"],["EST","Esther"],["JOB","Job"],["PSA","Psalms"],["PRO","Proverbs"],
["ECC","Ecclesiastes"],["SNG","Song of Solomon"],["ISA","Isaiah"],["JER","Jeremiah"],["LAM","Lamentations"],
["EZK","Ezekiel"],["DAN","Daniel"],["HOS","Hosea"],["JOL","Joel"],["AMO","Amos"],["OBA","Obadiah"],
["JON","Jonah"],["MIC","Micah"],["NAM","Nahum"],["HAB","Habakkuk"],["ZEP","Zephaniah"],
["HAG","Haggai"],["ZEC","Zechariah"],["MAL","Malachi"],["MAT","Matthew"],["MRK","Mark"],
["LUK","Luke"],["JHN","John"],["ACT","Acts"],["ROM","Romans"],["1CO","1 Corinthians"],
["2CO","2 Corinthians"],["GAL","Galatians"],["EPH","Ephesians"],["PHP","Philippians"],
["COL","Colossians"],["1TH","1 Thessalonians"],["2TH","2 Thessalonians"],["1TI","1 Timothy"],
["2TI","2 Timothy"],["TIT","Titus"],["PHM","Philemon"],["HEB","Hebrews"],["JAS","James"],
["1PE","1 Peter"],["2PE","2 Peter"],["1JN","1 John"],["2JN","2 John"],["3JN","3 John"],
["JUD","Jude"],["REV","Revelation"]
];
const $ = id => document.getElementById(id);
let installed = null;
let channel = null;
try { if ("BroadcastChannel" in window) channel = new BroadcastChannel("jwt_projector_v1"); } catch {}

function openDB() {
 return new Promise((resolve,reject) => {
  const req = indexedDB.open(DB_NAME,1);
  req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE,{keyPath:"id"}); };
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
 });
}
async function savePackage(record) {
 const db=await openDB();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,"readwrite");
  tx.objectStore(STORE).put(record);
  tx.oncomplete=()=>resolve();
  tx.onerror=()=>reject(tx.error);
 });
}
async function readPackage() {
 const db=await openDB();
 return new Promise((resolve,reject)=>{
  const req=db.transaction(STORE).objectStore(STORE).get(TRANSLATION_ID);
  req.onsuccess=()=>resolve(req.result||null);
  req.onerror=()=>reject(req.error);
 });
}
async function removePackage() {
 const db=await openDB();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,"readwrite");
  tx.objectStore(STORE).delete(TRANSLATION_ID);
  tx.oncomplete=()=>resolve();
  tx.onerror=()=>reject(tx.error);
 });
}
function status(message){$("packageMessage").textContent=message;}
function decode(bytes){return new TextDecoder("utf-8").decode(bytes);}
function findEndOfCentralDirectory(view) {
 const min=Math.max(0,view.byteLength-65557);
 for(let i=view.byteLength-22;i>=min;i--) if(view.getUint32(i,true)===0x06054b50) return i;
 throw new Error("This ZIP file has no valid central directory.");
}
async function unzipEntries(buffer) {
 if(typeof DecompressionStream==="undefined") throw new Error("This browser cannot unpack the Bible archive. Update Chrome or use a newer browser.");
 const view=new DataView(buffer),end=findEndOfCentralDirectory(view);
 const count=view.getUint16(end+10,true),centralOffset=view.getUint32(end+16,true);
 const files=[];let cursor=centralOffset;
 for(let i=0;i<count;i++){
  if(view.getUint32(cursor,true)!==0x02014b50) throw new Error("The Bible ZIP directory is damaged.");
  const method=view.getUint16(cursor+10,true),compressedSize=view.getUint32(cursor+20,true);
  const nameLength=view.getUint16(cursor+28,true),extraLength=view.getUint16(cursor+30,true),commentLength=view.getUint16(cursor+32,true);
  const localOffset=view.getUint32(cursor+42,true);
  const name=decode(new Uint8Array(buffer,cursor+46,nameLength));
  cursor+=46+nameLength+extraLength+commentLength;
  if(name.endsWith("/")||!/\.(usfm|sfm|txt)$/i.test(name)) continue;
  if(view.getUint32(localOffset,true)!==0x04034b50) continue;
  const localName=view.getUint16(localOffset+26,true),localExtra=view.getUint16(localOffset+28,true);
  const start=localOffset+30+localName+localExtra;
  const compressed=new Uint8Array(buffer,start,compressedSize);
  let raw;
  if(method===0) raw=compressed;
  else if(method===8){
   const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
   raw=new Uint8Array(await new Response(stream).arrayBuffer());
  } else continue;
  files.push({name,text:decode(raw)});
 }
 return files;
}
function cleanUsfm(text) {
 return text
  .replace(/\\f\b[\s\S]*?\\f\*/g," ")
  .replace(/\\x\b[\s\S]*?\\x\*/g," ")
  .replace(/\|[^\\]*/g,"")
  .replace(/\\[a-zA-Z0-9-]+\*?/g," ")
  .replace(/[{}]/g," ")
  .replace(/\s+/g," ")
  .trim();
}
function parseUsfmBook(text) {
 const idMatch=text.match(/\\id\s+([A-Z0-9]{3})/);
 const code=idMatch?.[1];
 if(!code||!BOOKS.some(b=>b[0]===code)) return null;
 const verses={};let chapter=0,verse=null;
 const stripped=text.replace(/\\f\b[\s\S]*?\\f\*/g," ").replace(/\\x\b[\s\S]*?\\x\*/g," ").replace(/\\(?:s\d*|r|d|sp|mt\d*|mte\d*|ms\d*|mr|h|toc\d*|imt\d*|is\d*)\s+[^\r\n]*/g," ");
 const marker=/\\(c|v)\s+([0-9]+(?:-[0-9]+)?)\b/g;
 let last=0,m;
 while((m=marker.exec(stripped))){
  if(chapter&&verse!==null){
   const fragment=cleanUsfm(stripped.slice(last,m.index));
   if(fragment) verses[chapter][verse]=(verses[chapter][verse]+" "+fragment).trim();
  }
  if(m[1]==="c"){
   chapter=Number(m[2]);verse=null;
   if(!verses[chapter])verses[chapter]={};
  }else if(chapter){
   verse=Number(m[2].split("-")[0]);
   if(!verses[chapter][verse]) verses[chapter][verse]="";
  }
  last=marker.lastIndex;
 }
 if(chapter&&verse!==null){
  const fragment=cleanUsfm(stripped.slice(last));
  if(fragment) verses[chapter][verse]=(verses[chapter][verse]+" "+fragment).trim();
 }
 return {code,name:BOOKS.find(b=>b[0]===code)[1],chapters:verses};
}
function populateBooks() {
 const select=$("book");
 select.innerHTML="";
 BOOKS.forEach(([code])=>select.add(new Option(bookName(code),code)));
}
function chapterNumbers(book) {
 return Object.keys(installed.books[book]?.chapters||{}).map(Number).sort((a,b)=>a-b);
}
function populateChapters() {
 const book=$("book").value,chapters=chapterNumbers(book),select=$("chapter");
 select.innerHTML="";
 chapters.forEach(n=>select.add(new Option(String(n),String(n))));
 if(chapters.length) select.value=String(chapters[0]);
 renderPassage();
}
function getVerseRows(book,chapter) {
 const data=installed?.books?.[book]?.chapters?.[chapter]||{};
 return Object.keys(data).map(Number).sort((a,b)=>a-b).map(n=>({number:n,text:data[n]})).filter(v=>v.text);
}
function renderPassage() {
 if(!installed){$("passagePreview").textContent="Install the official WEB 66-book USFM package to read scripture offline.";return;}
 const book=$("book").value,chapter=Number($("chapter").value);
 const rows=getVerseRows(book,chapter),from=Number($("verseStart").value)||1,to=Number($("verseEnd").value)||0;
 const selected=rows.filter(v=>v.number>=from&&(!to||v.number<=to));
 const name=bookName(book);
 $("passageReference").textContent=name+" "+chapter+(to?":"+from+"–"+to:":"+from+" onward");
 $("passagePreview").innerHTML=selected.length?selected.map(v=>'<p class="verse"><sup>'+v.number+'</sup> '+escapeHtml(v.text)+'</p>').join(""):'No verses found for this selection. Check the chapter and verse range.';
 $("projectButton").disabled=!selected.length||!channel;
 $("passageStatus").textContent=selected.length+" verse(s) selected · stored on this device.";
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function importZip(file) {
 if(!file) return;
 $("importButton").disabled=true;
 try {
  status("Reading the official WEB archive…");
  const buffer=await file.arrayBuffer();
  if(buffer.byteLength>80*1024*1024) throw new Error("Archive is larger than the 80 MB safety limit.");
  const files=await unzipEntries(buffer);
  if(!files.length) throw new Error("No USFM text files were found. Please select the USFM ZIP from eBible.org, not the HTML or ePub archive.");
  const books={};
  for(const fileEntry of files){
   const book=parseUsfmBook(fileEntry.text);
   if(book) books[book.code]=book;
  }
  const present=BOOKS.filter(([code])=>books[code]).length;
  if(present!==66) throw new Error("Only "+present+" of 66 Protestant books were recognised. No package was installed. Confirm that you selected the official WEB USFM ZIP.");
  const checksum=await crypto.subtle.digest("SHA-256",buffer);
  const hash=[...new Uint8Array(checksum)].map(b=>b.toString(16).padStart(2,"0")).join("");
  const totalVerses=Object.values(books).reduce((n,b)=>n+Object.values(b.chapters).reduce((m,c)=>m+Object.keys(c).length,0),0);
  TRANSLATION_ID="WEB";
  const record={id:"WEB",name:"World English Bible Updated",abbreviation:"WEB",language:"en",canon:"Protestant 66 books",source:"eBible.org · engwebp USFM archive",sourceUrl:"https://www.ebible.org/details.php?id=engwebp",copyright:"Public domain; World English Bible is a trademark. Do not alter the text while retaining the WEB name.",checksum:hash,archiveBytes:buffer.byteLength,installedAt:Date.now(),bookCount:present,verseCount:totalVerses,books};
  await savePackage(record);
  installed=record;
  dispatchEvent(new Event("jwt:bible"));
  status("WEB installed offline · "+present+" books · "+totalVerses.toLocaleString()+" verses · SHA-256 recorded.");
  $("connectionStatus").textContent="WEB installed · offline ready";
  $("removeButton").disabled=false;
 } catch(error) {
  console.error("WEB import failed",error);
  status(error.message||"The Bible package could not be installed.");
 } finally {$("importButton").disabled=false;}
}
function sendToProjector() {
 if(!installed||!channel) return;
 const book=$("book").value,chapter=Number($("chapter").value);
 const rows=getVerseRows(book,chapter),from=Number($("verseStart").value)||1,to=Number($("verseEnd").value)||0;
 const selected=rows.filter(v=>v.number>=from&&(!to||v.number<=to));
 if(!selected.length)return;
 const name=bookName(book);
 const reference=name+" "+chapter+":"+selected[0].number+(selected.length>1?"–"+selected[selected.length-1].number:"");
 channel.postMessage({ready:true,kind:"bible",title:(installed.name||"Holy Bible"),section:reference,lines:selected.map(v=>({text:v.number+". "+v.text,chords:[]})),chordNotes:"",fontSize:42,theme:localStorage.getItem("jwt_theme")||"emerald",blank:false,preset:"emerald",mediaId:null,dim:35,brightness:100,loop:true,muted:true,backgroundOnly:false,hiddenControls:false,programmeProgress:0});
 status("Sent "+reference+" to the open JWT projector screen.");
}
async function searchText() {
 if(!installed)return;
 const term=$("searchText").value.trim().toLocaleLowerCase();
 if(!term)return;
 status("Searching…");
 const matches=[];
 for(const [code] of BOOKS){
  const book=installed.books[code],name=bookName(code);if(!book)continue;
  for(const [chapter,verses] of Object.entries(book.chapters)){
   for(const [verse,text] of Object.entries(verses)){
    if(text.toLocaleLowerCase().includes(term))matches.push({code,name,chapter,verse,text});
    if(matches.length>=100)break;
   }
   if(matches.length>=100)break;
  }
  if(matches.length>=100)break;
 }
 const box=$("searchResults");
 box.innerHTML=matches.length?matches.map(m=>'<button class="result" data-book="'+m.code+'" data-chapter="'+m.chapter+'" data-verse="'+m.verse+'"><strong>'+m.name+" "+m.chapter+":"+m.verse+'</strong><span>'+escapeHtml(m.text)+'</span></button>').join(""):"No matches found in the installed WEB text.";
 box.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{
  $("book").value=b.dataset.book;populateChapters();$("chapter").value=b.dataset.chapter;$("verseStart").value=b.dataset.verse;$("verseEnd").value=b.dataset.verse;renderPassage();box.innerHTML="";
 }));
 status(matches.length+" matching verse(s) found (maximum 100 displayed).");
}
async function init() {
 populateBooks();
 $("book").addEventListener("change",populateChapters);
 ["chapter","verseStart","verseEnd"].forEach(id=>$(id).addEventListener("change",renderPassage));
 $("importButton").addEventListener("click",()=> $("webZip").click());
 $("webZip").addEventListener("change",e=>importZip(e.target.files?.[0]));
 $("projectButton").addEventListener("click",sendToProjector);
 $("searchButton").addEventListener("click",searchText);
 $("searchText").addEventListener("keydown",e=>{if(e.key==="Enter")searchText();});
 $("removeButton").addEventListener("click",async()=>{
  if(!confirm("Remove this Bible from this device?"))return;
  await removePackage();await show();status("Removed from this device.");
 });
 /* one tap downloads, and a choice between the Bibles that are on this device */
 async function show(){const have=(await JWTPacks.have()).bibles;document.querySelectorAll("[data-pack]").forEach(b=>{b.hidden=have.includes(b.dataset.pack)});if(!have.includes(TRANSLATION_ID)&&have.length)TRANSLATION_ID=have[0];installed=have.length?await readPackage():null;
  $("version").innerHTML=(await Promise.all(have.map(id=>JWTPacks.bible(id)))).filter(Boolean).map(r=>'<option value="'+escapeHtml(r.id)+'">'+escapeHtml(r.name)+"</option>").join("");$("version").value=TRANSLATION_ID;$("version").hidden=have.length<2;
  $("readerPanel").hidden=!installed;$("downloadPanel").hidden=!!installed;$("removeButton").disabled=!installed;$("connectionStatus").textContent=installed?(installed.short||installed.abbreviation||installed.id)+" ready, also without internet":"No Bible on this device yet";
  if(installed){populateBooks();populateChapters();$("passageStatus").title=installed.licence||installed.copyright||""}}
 $("version").addEventListener("change",e=>{const at=[$("book").value,$("chapter").value];TRANSLATION_ID=e.target.value;try{localStorage.setItem("jwt_bible_pick",TRANSLATION_ID)}catch{}show().then(()=>{$("book").value=at[0];populateChapters();$("chapter").value=at[1];renderPassage()})});
 document.querySelectorAll("[data-pack]").forEach(b=>b.addEventListener("click",async()=>{const t=b.textContent;b.disabled=true;try{await JWTPacks.get(b.dataset.pack,p=>b.textContent=Math.round(p*100)+"%");TRANSLATION_ID=b.dataset.pack;await show();$("readerPanel").scrollIntoView({block:"start",behavior:"smooth"})}catch{b.textContent="Try again";setTimeout(()=>b.textContent=t,2500)}b.disabled=false}));
 addEventListener("jwt:bible",show);
 try{await show()}catch(error){status("Browser storage is unavailable. Use a current Chrome browser with site storage enabled.")}
 if(!channel){$("projectButton").disabled=true;$("projectorNotice").textContent="Projector hand-off requires a browser that supports BroadcastChannel.";}
}
init();
})();