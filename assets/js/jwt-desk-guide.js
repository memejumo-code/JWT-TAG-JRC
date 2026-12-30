/* The projector desk, one step at a time.
   Simple view keeps only what a service needs, More tools brings the rest. "How?" in each section points at the real buttons, and goes on by itself when they are pressed. */
(()=>{
const $=s=>document.querySelector(s),con=$("#console");if(!con||new URLSearchParams(location.search).get("screen")||new URLSearchParams(location.search).get("stage"))return;
const keep=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch{return null}};
const tab=n=>()=>$('[data-tab="'+n+'"]').click(),cur=()=>$('[data-tab][aria-pressed="true"]')?.dataset.tab||"songs";
/* [where, what to do, press: the step is done when it is pressed] */
const G={
 start:{name:"First time: from cable to screen",open:tab("songs"),steps:[
  ["#connect","Plug in the projector or TV, then press here and follow the three steps. A green dot means it is connected."],
  ["#songSearch","Type the name of a song, or a few words you hear being sung."],
  ["#songList","Tap the song.",1],
  ["#previewSlides","These are its slides. Tap one, and the church sees it.",1],
  ["#liveMon","This picture is what the church sees now."],
  ["#next","Press here for the next slide. The right arrow key or a clicker does the same.",1],
  ["#blank","Black hides everything, for prayer or preaching. Press it again to bring the words back."],
  [".resources nav","Songs, Bible and pictures are here. In each section, press How? to learn that section."],
  ["#earPill button","For the sermon: JWT listens, and a verse that the preacher names comes up by itself, in Kiswahili or English."],
  ["#deskMenu [data-w=urgent]","For an urgent notice: a car at the gate, a child to fetch. The words move along the bottom of the church screen."],
  ["#deskMenu","This bar opens the rest: writing, songs, Bible, pictures, documents and Bible school. What you press opens below as one row across the whole screen. Turn the mouse wheel to go along the row. Press it again to close it. Drag the small gold line to make the bar higher."],
  ["#deskSet","Here are the settings: themes, fonts, background and more features."]]},
 schedule:{name:"Service order",open:tab("songs"),steps:[
  ["#serviceMenu","Press Service to open a service that is already planned, or to save this one."],
  ["#songList .plus, #songList","To add a song yourself, press + beside it.",1],
  ["#scheduleList","Tap an item to see its slides. The arrows move it up or down, and × takes it out."],
  ["#next","During the service, Next slide goes through the item. The N key starts the next item."]]},
 slides:{name:"Slides",steps:[
  ["#previewSlides","The slides of the chosen song or passage. Tap one to show it. The one with the gold frame is on the screen."],
  ["#addToOrder","Press here to keep this item in the service order."],
  ["#orderParts","Set how it is sung, for example the chorus after every verse."],
  ["#editSlide","Correct a word on this slide. The official song stays as it is."]]},
 out:{name:"On the screen",steps:[
  ["#liveMon","What the church sees now."],
  ["#next","Next slide. The small arrow beside it goes back."],
  ["#blank","Black hides everything. Press again to bring it back."],
  ["#clearText","No words leaves only the picture."],
  ["#clearBg","No picture leaves only the words."],
  ["#logo","Logo shows the JWT name, good before and after the service."],
  ["#stopShow","Stop takes the words off when you finish. It can also close the screen."],
  ["#openFonts","Fonts opens the letters and their size."],
  [".up-next","What comes when you press Next slide."]]},
 songs:{name:"Songs",open:tab("songs"),steps:[
  ["#songSearch","Type a title, a hymn number, or any line of the song."],
  ["#songList","Tap a song to see its slides above. Press + to put it in the service order."],
  ["#songFrom","Choose which songs to see: the JWT library, a hymn book, or yours."],
  ["#writeSong","If the song is not here, press this and write it."]]},
 writer:{name:"Write a song",steps:[
  ["#wTitle","Write the title when you want to keep it. A notice needs no title."],
  ["#wText","Type or paste the words. Leave an empty line, and a new slide begins. Without a title it is a notice."],
  [".w-tools","Press Verse or Chorus to mark a part. Beti and Kiitikio are understood too."],
  ["#wShow","Show now puts it on the screen at once."],
  ["#wOrder","Or save it and add it to the service order."]]},
 bible:{name:"Bible",open:tab("bible"),steps:[
  ["#bGet","The first time, press here with internet. After that the Bible works without internet."],
  ["#bibleRef:enabled","Type a passage, such as Yohana 3:16, and press Enter. A few words of a verse work too."],
  ["#bibleVer","Choose the Bible: Kiswahili or English."],
  ["#bibleTwo","Choose a second one to show both languages together."],
  ["#bibleList [data-v], #bibleList:not(:empty)","Tap a verse, and the church sees it. Next slide goes on to the next verse."]]},
 media:{name:"Pictures",open:tab("media"),steps:[
  ["#presets","Tap a picture to put it behind the words."],
  ["#chooseFiles","Add your own picture or video from this computer or a USB stick."],
  ["#asSlides","Tick this first if the picture itself must be shown, for example a poster."],
  ["#bgItem","Tick this to change the picture for the chosen song only."]]},
 packs:{name:"Hymns and Bibles",open:tab("packs"),steps:[
  ["#packList","Press Download beside a hymn book or Bible. Do it once with internet, before the service."],
  ["#bringSongs","If your church has a song book in a file, open it here."],
  ["#sharePack","This makes one file of your own songs, to share by Bluetooth or USB."]]},
 text:{name:"Messages",open:tab("text"),steps:[
  ["#annText","Write an announcement. An empty line begins a new slide."],
  ["#annAdd","Press Make slides, then tap the slide above to show it."],
  ["#cdMin","For a countdown, write the minutes and press Make countdown."],
  ["#alertText","A short message over the song, for example about a car. It goes away after 20 seconds."],
  ["#stageText","A message that only the singers see, on the stage display."]]},
 docs:{name:"PowerPoint, PDF and Word",open:tab("docs"),steps:[
  ["#docOpen","Press here and choose the file. You can also drop it on this desk."],
  ["#docList","The file stays here. Press Open to put it in the order, then tap a slide to show it."],
  ["#docSay","Moving parts inside PowerPoint do not move here. Each slide is shown complete."]]},
 look:{name:"Fonts and size",open:tab("look"),steps:[
  [".size","The small A makes the words smaller, the large A makes them larger. The screen changes at once."],
  ["#fontList","Tap a font. The words on the screen change to it."],
  [".quick-looks","A ready look sets the font, the size and the place together."],
  ["#perSlide","Fewer lines on a slide are easier to read."],
  ["#dim","Darken the picture if the words are hard to see."]]},
 remote:{name:"Remote",open:tab("remote"),steps:[
  ["#remoteStatus","Here you see whether the Music Director's phone can control this desk. This waits for the JWT server."],
  ["#pairingCodeButton","When it is ready, press here and type the code on the phone."]]},
 connect:{name:"Connect the screen",steps:[
  ["#connect","Plug in the cable, then press here.","go"],
  ["#howTo","On Windows, hold the Windows key, press P and choose Extend."],
  ["#screensMap","The second screen appears here in gold. Tap it, and the slides open there."],
  ["#testPic","Press Test picture. If the circle is round and the frame is complete, the screen is right."],
  ["#winShow","If it does not appear, open it in a window, drag the window to the other screen and tap it once."]]}};
/* ---- simple view ---- */
const more=document.createElement("button");more.type="button";more.id="moreTools";
const paintMore=()=>{const s=keep("jwt_desk_more")!=="1";con.classList.toggle("simple",s);more.textContent=s?"More tools":"Fewer tools";more.setAttribute("aria-expanded",String(!s));if(s&&["text","remote"].includes(cur()))tab("songs")()};
more.onclick=()=>{keep("jwt_desk_more",con.classList.contains("simple")?"1":"0");paintMore()};
/* ---- the card that points ---- */
let g=null,at=0,on=null,L=[];
const card=document.createElement("div");card.id="coach";card.setAttribute("role","dialog");card.setAttribute("aria-label","Guide");card.hidden=true;
const seen=s=>[...document.querySelectorAll(s)].find(e=>(window.JWTDeskPage?.of(e),e.offsetParent)&&e.getClientRects().length&&!e.closest("dialog:not([open])"));
const host=()=>$("dialog[open]")||document.body;
function place(){if(card.hidden||!on)return;if(!on.isConnected||!on.offsetParent){on=seen(L[at][0]);if(!on)return;on.classList.add("coached")}
 const r=on.getBoundingClientRect(),w=card.offsetWidth,h=card.offsetHeight,W=innerWidth,H=innerHeight,m=14;let x=Math.min(Math.max(m,r.left+r.width/2-w/2),W-w-m),y;
 if(r.bottom+h+m*2<H)y=r.bottom+m;else if(r.top-h-m*2>0)y=r.top-h-m;else{y=Math.min(Math.max(m,r.top+r.height/2-h/2),H-h-m);x=r.right+w+m*2<W?r.right+m:r.left-w-m*2>0?r.left-w-m:W-w-m}
 card.style.left=x+"px";card.style.top=y+"px"}
function step(i,d=1){on?.classList.remove("coached");on=null;while(L[i]&&!(on=seen(L[i][0])))i+=d;if(!L[i])return d<0?step(0):stop(true);at=i;
 const T=L.length;if(card.parentNode!==host())host().append(card);card.hidden=false;
 card.innerHTML='<b></b><p></p><div><small>Step '+(i+1)+" of "+T+'</small><button type="button" data-c="x">Close</button>'+(i?'<button type="button" data-c="-">Back</button>':"")+'<button type="button" class="go" data-c="+">'+(i===T-1?"Done":"Next")+"</button></div>";card.children[0].textContent=g.name;card.children[1].textContent=L[i][1];
 on.classList.add("coached");on.scrollIntoView({block:"nearest"});place();card.querySelector(".go").focus({preventScroll:true})}
function start(k){stop();g=G[k];if(!g)return;g.open?.();if($("#writer")?.hidden===false&&k!=="writer")$("#wClose").click();setTimeout(()=>{L=g.steps.filter(s=>k==="start"||k==="connect"||seen(s[0]));step(0)},k==="bible"?450:60)}
function stop(){on?.classList.remove("coached");on=null;card.hidden=true;L=[]}
card.onclick=e=>{const c=e.target.dataset.c;if(!c)return;e.preventDefault();if(c==="+"&&L[at][2]==="go"){on.click();return}c==="x"?stop():step(at+(c==="+"?1:-1),c==="+"?1:-1)};
addEventListener("click",e=>{if(card.hidden||!on||card.contains(e.target)||!L[at]?.[2]||!on.contains(e.target))return;const i=at;setTimeout(()=>{if(!card.hidden&&at===i)step(i+1)},500)},true);
addEventListener("keydown",e=>{if(card.hidden)return;if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();stop()}},true);
addEventListener("resize",place);addEventListener("scroll",place,true);setInterval(place,600);
/* ---- a How? button in every section ---- */
const how=(k,say)=>{const b=document.createElement("button");b.type="button";b.className="how";b.textContent="How?";b.setAttribute("aria-label",say);b.onclick=()=>start(typeof k==="function"?k():k);return b};
$(".schedule .col-head h2").after(how("schedule","How to use the service order"));$("#previewTitle").after(how("slides","How to use the slides"));$(".out .col-head h2").after(how("out","How to use the screen buttons"));$("#writer .col-head h2").after(how("writer","How to write a song"));$("#connectBox .col-head h2").after(how("connect","How to connect the screen"));
const nav=$(".resources nav"),H=how(cur,"How to use this section");H.classList.add("tabhow");$("#keysOpen").before(H,more);
const list=document.createElement("dialog");list.id="guideBox";list.innerHTML='<form method="dialog"><div class="col-head"><h2>Show me how</h2><button class="btn small" value="no">Close</button></div><p class="fine">Choose what you want to do. JWT points at each button in turn.</p><div class="g-list">'+Object.keys(G).map(k=>'<button value="'+k+'"'+(k==="start"?' class="first"':"")+(["text","remote"].includes(k)?' data-full':"")+">"+G[k].name+"</button>").join("")+"</div></form>";document.body.append(list);
list.addEventListener("close",()=>{const k=list.returnValue;list.returnValue="";if(!G[k])return;window.JWTDeskGuide(k)});
const gb=document.createElement("button");gb.type="button";gb.className="btn";gb.id="guideOpen";gb.textContent="Show me how";gb.onclick=()=>{stop();list.returnValue="";list.showModal()};$("#connect").before(gb);
paintMore();window.JWTDeskGuide=k=>{if(["text","look","remote"].includes(k)&&con.classList.contains("simple"))more.click();if(k==="writer"&&$("#writer").hidden)$("#writeSong").click();start(k)};
/* the first visit offers the short tour once, and never over a running service */
if(!keep("jwt_desk_seen"))setTimeout(()=>{keep("jwt_desk_seen","1");if($("dialog[open]")||!$("#writer").hidden||$("#scheduleList .pick")||$(".is-live"))return;gb.classList.add("calls");gb.addEventListener("click",()=>gb.classList.remove("calls"),{once:true})},1200);
})();
/* The desk on a phone: four pages instead of one long one. Next slide stays at the bottom of all of them */
(()=>{const c=document.getElementById("console");if(!c||document.documentElement.classList.contains("screen-mode"))return;
 const P=[["find","Songs"],["slides","Slides"],["order","Order"],["screen","Screen"]],n=document.createElement("nav");n.id="deskPages";n.setAttribute("aria-label","Pages of the desk");n.innerHTML=P.map(([k,t])=>'<button type="button" data-pg="'+k+'">'+t+"</button>").join("");c.querySelector(".bar").after(n);
 const phone=matchMedia("(max-width:760px)");let now="";const go=k=>{if(k===now)return;now=c.dataset.pg=k;n.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.pg===k)))};
 n.onclick=e=>{const b=e.target.closest("[data-pg]");if(b)go(b.dataset.pg)};go("find");
 const home=e=>e.closest(".resources")?"find":e.closest(".work")?"slides":e.closest(".schedule")?"order":e.closest(".out")&&!e.closest(".turn")?"screen":"";
 window.JWTDeskPage={go,of(e){if(phone.matches){const k=home(e);if(k)go(k)}}};
 /* a chosen song shows its slides, a chosen verse or picture is already on the screen */
 c.addEventListener("click",e=>{if(!phone.matches)return;if(e.target.closest("#songList [data-id]:not(.plus),#scheduleList .pick,#writeSong,#annAdd,#cdAdd,#verseAdd"))setTimeout(()=>go("slides"));else if(e.target.closest(".live-mon,#slideStatus"))go("screen")});
 const w=document.getElementById("wClose");w?.addEventListener("click",()=>{if(phone.matches)go("find")})})();
