/* Two looks of the pages: the new one, and the older one that stays as a choice in the themes */
(()=>{let l="new";try{l=["older","simple"].includes(localStorage.jwt_look)?localStorage.jwt_look:"new"}catch{}/* Simple uses the new look with one colour in place of the picture, and its own home page */const fresh=l!=="older",up=new URL("../../",document.currentScript.src).href,H=document.documentElement;H.dataset.look=fresh?"new":l;if(l==="simple")H.dataset.simple="";window.JWTLook={now:l,isNew:fresh,simple:l==="simple",set(v){try{localStorage.jwt_look=v}catch{}if(v==="simple")location.href=up+"simple.html";else if(/\/simple\.html$/.test(location.pathname))location.href=up+"index.html";else location.reload()}};for(const n of["jwt-leaves.js","jwt-tube.js"]){const v=document.createElement("script");v.src=new URL(n,document.currentScript.src).href;v.async=false;document.head.append(v)}if(fresh){const c=document.createElement("link");c.rel="stylesheet";c.href=new URL("../css/jwt-look.css",document.currentScript.src).href;document.head.append(c);const j=document.createElement("script");j.src=new URL("jwt-pages.js",document.currentScript.src).href;j.async=false;document.head.append(j)}addEventListener("click",e=>{const b=e.target.closest?.("[data-look-pick]");if(b&&b.dataset.lookPick!==l)JWTLook.set(b.dataset.lookPick)})})();
/* The one menu of JWT. Every page takes its left menu, its drawer and its links from here, so that nothing stands in two places */
(()=>{const get=k=>{try{return localStorage.getItem(k)}catch{return null}},obj=k=>{try{return JSON.parse(get(k)||"null")}catch{return null}};if(get("jwt_me"))document.documentElement.dataset.in="";
 window.JWTMenu=()=>{const me=window.JWTMember||obj("jwt_me")||{},key=me.key||String(me.role||"").toLowerCase().replace(/ /g,"_"),boss=key==="super_admin",lead=boss||key==="admin"||key==="music_director",md=key==="music_director",home=obj("jwt_home")||{},teams=(me.teams||[]).map(t=>String(t).toLowerCase().replace(/ /g,"_")),only=get("jwt_overseer")==="only",office=boss||!!get("jwt_office"),teach=lead||!!home.teacher,keeper=key==="team_admin",M="music-director/";
  const start=[[lead?"index.html":only?"overseers.html":"member-dashboard.html","home","Home"],["messages.html","bell","Messages"]],G=[["mine","My JWT","mypage",[...(lead?[["member-dashboard.html#mine","monitor","My dashboard"]]:[]),["my-service.html","plan","My service"],["personal-rehearsal.html","rehearse","My practice"],...(lead||keeper||get("jwt_away_open")?[["away.html","hide","Days I am away"]]:[]),["alarms.html","clock","My alarms"],["outfits.html","wear","What we wear"],...(office?[]:[["treasury.html","purse","Team Fund"]])]],
   ["plan","Plan a service","plan",[["song-proposals.html","queue","Service Songs"],...(lead?[[M+"song-room.html","wave","Song Room"]]:[]),...(teach?[["session.html","score","Session"]]:[]),["service-day.html","live","Service Day"]]],
   ["music","Songs and music","piano",[["song-book.html","music","Song Book"],["new-songs.html","play","New songs"],[M+"music-studio.html","wave","Music Studio"],["training.html","train","Training"],["bible-library.html","bible","Bible library"],["tuner.html","pitch","Tuner"]]],
   ["lead","Leading","points",[...(office?[["leaders.html","leader","Leaders"],["treasury.html","purse","Treasurer's book"]]:lead?[["leaders.html#offices","leader","Levels"]]:[]),...(teach?[["teacher-workspace.html","teacher","Teachers"]]:[]),...(lead?[["film-ideas.html","screen","Ideas from films"],[M+"studio.html","studio","Musician's Studio"]]:[]),...(lead||teams.some(t=>/projector|media/.test(t))?[[M+"projector.html","project","Projector desk"],[M+"remote-control.html","remote","Phone control"]]:[]),...(get("jwt_media")||boss||keeper?[["media.html","screen","Media"]]:[]),...(boss||md||teams.includes("sound_engineer")?[["sound-review.html","volume","Sound and review"]]:[]),...(!only&&(get("jwt_room")||get("jwt_overseer")||lead)?[["overseers.html","shield","Overseers"]]:[]),...(home.leader?[["ministry-leader.html","members","My team"]]:[])]],
   ["admin","People and records","layers",lead?[boss?["super-admin.html","members","People and levels"]:[M+"members.html","members","Members"],[M+"song-library.html","edit","Song Library"],[M+"audit.html","audit","Activity record"],...(boss?[["support.html","chat","Support"]]:[])]:keeper?[[M+"members.html","members","Members"],[M+"audit.html","audit","Activity record"]]:[]]].filter(g=>g[3].length);
  const own=obj("jwt_accounts");return{start,groups:G,end:[...(own?.length>1?[["settings.html#me","transfer","Switch account"]]:[]),["guide.html","notes","User guide"],["settings.html","settings","Settings"]],flat:G.reduce((n,g)=>n+g[3].length,0)<15,name:me.name||"",role:me.role||"",lead,boss}};
 const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 /* the menu as links. More than fourteen links stand in sections, and one section is open at a time */
 JWTMenu.html=(base,here,cls="")=>{const m=JWTMenu(),ico=n=>'<svg class="ico" aria-hidden="true"><use href="'+base+"assets/icons/jwt-icons.svg#"+n+'"/></svg>',hash=here+location.hash,all=[...m.start,...m.groups.flatMap(g=>g[3]),...m.end],at=(all.find(l=>l[0]===hash)||all.find(l=>l[0]===here)||all.find(l=>l[0].split("#")[0]===here))?.[0];
  const row=l=>'<a class="'+cls+'" href="'+base+l[0]+'"'+(l[0]===at?' aria-current="page"':"")+(l[0]==="settings.html"?" data-upd":"")+' title="'+l[2]+'">'+ico(l[1])+"<span>"+l[2]+"</span>"+(l[0]==="support.html"?"<i data-help-dot hidden></i>":l[0]==="messages.html"?"<i data-msg-dot hidden></i>":"")+"</a>";
  let open="";try{open=sessionStorage.jwt_mg||""}catch{}const mine=m.groups.find(g=>g[3].some(l=>l[0]===at))?.[0]||(m.groups.some(g=>g[0]===open)?open:"mine");
  return m.start.map(row).join("")+"<hr>"+m.groups.map((g,i)=>m.flat?(i?"<hr>":"")+g[3].map(row).join(""):'<div class="mg" data-key="'+g[0]+'"'+(g[0]===mine?" data-open":"")+'><button type="button" class="mg-h" aria-expanded="'+(g[0]===mine)+'" title="'+esc(g[1])+'">'+ico(g[2])+"<span>"+g[1]+"</span><b></b></button><div class=\"mg-b\">"+g[3].map(row).join("")+"</div></div>").join("")+"<hr>"+m.end.map(row).join("")};
 addEventListener("click",e=>{const h=e.target.closest?.(".mg-h");if(!h)return;const g=h.parentElement,on=!g.hasAttribute("data-open");g.parentElement.querySelectorAll(".mg").forEach(x=>{const y=x===g&&on;x.toggleAttribute("data-open",y);x.firstChild.setAttribute("aria-expanded",String(y))});try{sessionStorage.jwt_mg=on?g.dataset.key:""}catch{}});
})();
/* The language of the app on this device: English, or Kiswahili from jwt-lang-sw.js */
(()=>{let now="en";try{now=localStorage.jwt_lang||"en"}catch{}window.JWTLang={now,locale:now==="sw"?"sw-TZ":"en-GB",set(l){try{localStorage.jwt_lang=l}catch{}location.reload()}};addEventListener("click",e=>{const b=e.target.closest?.("[data-lang]");if(b&&b.dataset.lang!==now)JWTLang.set(b.dataset.lang)});if(now!=="sw")document.documentElement.dataset.l="en";else document.documentElement.dataset.l="sw";if(now==="sw"){document.documentElement.lang="sw";const s=document.createElement("script");s.src=new URL("jwt-lang-sw.js",document.currentScript.src).href;s.async=false;document.head.append(s)}})();
/* Pages open out of the thing that was pressed and close back into it, like a folder on a Mac. This part must run before the page is first drawn. */
(()=>{const K="jwt_go",read=()=>{try{return JSON.parse(sessionStorage.getItem(K)||"{}")}catch{return{}}},path=u=>{try{return new URL(u,location.href).pathname}catch{return""}};
 addEventListener("click",e=>{if(!(e.target instanceof Element)||!e.isTrusted)return;const b=e.target.closest("a,button,summary,[role=button]")||e.target,i=b.querySelector?.(".ico,img")||b,r=i.getBoundingClientRect(),m=read(),p={x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)};window.JWTPressed=p;m.last={...p,t:Date.now(),close:!!b.closest(".jn-home,.jn[aria-label=Back],a[aria-label=Home]")};const a=b.closest("a[href]");m.at=m.at||{};if(a&&!m.last.close)m.at[path(a.href)]=p;try{sessionStorage.setItem(K,JSON.stringify(m))}catch{}},true);
 /* closing: the page narrows like a curtain drawn to one side and slips into the place it came from, as a Mac window does when it is put away */
 const soft=t=>t<.5?2*t*t:1-(2-2*t)**2/2,frames=(w,h,p)=>{const up=p.y<h/2,F=[],N=22,K=20,r=16;for(let n=0;n<=N;n++){const t=n/N,a=soft(Math.min(1,t/.5)),b=Math.max(0,(t-.3)/.7)**1.7,far=up?h:0,d=(p.y-far)*b,near=up?p.y*a:h-(h-p.y)*a,L=[],Q=[];for(let k=0;k<=K;k++){const y=near+(far+d-near)*k/K,u=Math.min(1,Math.abs(y-p.y)/Math.max(1,Math.abs(far-p.y))),c=a*(1-soft(u));L.push(`${((p.x-r)*c).toFixed(1)}px ${(y-d).toFixed(1)}px`);Q.unshift(`${(w-(w-p.x-r)*c).toFixed(1)}px ${(y-d).toFixed(1)}px`)}F.push({clipPath:`polygon(${L.concat(Q).join(",")})`,transform:`translateY(${d.toFixed(1)}px)`,opacity:n===N?0:1})}return F};
 window.JWTCurtain={play(close,p){const R=document.documentElement;if(close)R.animate(frames(innerWidth,innerHeight,p),{duration:460,fill:"both",pseudoElement:"::view-transition-old(root)"});else{R.style.setProperty("--go-x",p.x+"px");R.style.setProperty("--go-y",p.y+"px")}}};
 addEventListener("pagereveal",e=>{const v=e.viewTransition;if(!v)return;const m=read(),n=window.navigation?.activation,l=m.last&&Date.now()-m.last.t<9e3?m.last:null,back=n?.navigationType==="traverse"&&n.from&&n.entry.index<n.from.index,R=document.documentElement;let go="",p=null;
  if(back||l?.close){go="close";p=m.at?.[path(n?.from?.url||"")]}else if(l&&n?.navigationType!=="reload"&&n?.navigationType!=="traverse"){go="open";p=l}if(!go)return;
  p=p||{x:innerWidth/2,y:innerHeight/2};R.dataset.go=go;R.style.setProperty("--go-x",p.x+"px");R.style.setProperty("--go-y",p.y+"px");if(go==="close")v.ready.then(()=>JWTCurtain.play(true,p)).catch(()=>{});v.finished.finally(()=>{delete R.dataset.go})})})();
/* Shared theme registry, atmosphere gallery and still-water motion.
   Load in <head>: the theme is applied before the first paint. */
(()=>{
 const THEMES=[
  ["emerald","Emerald Sanctuary","Rainforest chapel","#06110c",1],
  ["forest-mist","Forest Mist","Green fog, blue haze","#11201b",1],
  ["golden-hour","Golden Hour","Evening sun rays","#191006",1],
  ["mono","Monochrome","Silver print","#0c0c0c",1],
  ["sunset","Sunset Amber","Coast at dusk","#181118",0],
  ["blue","Ocean Glass","Moon on the lagoon","#04111f",0],
  ["violet","Violet Dusk","Plum evening sky","#150b24",0],
  ["rose","Rose Quartz","Dawn on still water","#28141e",0],
  ["dark","Midnight","Stars and lamplight","#05090f",0],
  ["light","Light Linen","Bright, quiet morning","#fdf9f0",0],
  /* the faith collection: one symbol, one scripture, one light */
  ["redemption","Redemption","The cross and the blood, Ephesians 1:7","#1a0406",0,"ember"],
  ["holiness","White Robe","Washed and made white, Revelation 7:14","#f6f4ef",0],
  ["spirit","Holy Spirit","Descending like a dove, Matthew 3:16","#0a1722",0,"light"],
  ["fire","Holy Fire","Tongues of fire, Acts 2:3","#190903",0,"ember"],
  ["crown","King of Kings","The crown, Revelation 19:16","#170b1f",0,"gold"],
  ["sword","Living Word","Sharper than a two-edged sword, Hebrews 4:12","#0c1117",0],
  ["victory","Faithful and True","The white horse, Revelation 19:11","#1c1718",0],
  ["christmas","Emmanuel","Christmas, the star over the manger, Matthew 1:23","#070f19",0,"snow"],
  /* id, name, line, bar colour, forest picture, motes, category, living scene */
  ["glory", "Glory", "Moving light from above, Psalm 104:31", "#140b04", 0, "gold", "live", "glory"],
  ["newsong", "New Song", "Dancing night sky, Psalm 40:3", "#050d14", 0, "", "live", "newsong"],
  ["living", "Living Water", "Rivers that never rest, John 7:38", "#04202a", 0, "", "live", "living"],
  ["heavens", "Thy Heavens", "Drifting stars, Psalm 8:3", "#080a18", 0, "", "live", "heavens"],
  ["rain", "Latter Rain", "Rain on the city, Joel 2:23", "#07101a", 0, "", "live", "rain"],
  ["incense", "Incense", "Rising prayers, Revelation 8:4", "#120b0b", 0, "ember", "live", "incense"],
  ["clouds", "Above the Clouds", "Slow clouds at dawn, Psalm 108:4", "#1c1a2c", 0, "", "live", "clouds"],
  ["kilimanjaro", "Kilimanjaro", "Snow at sunrise, Psalm 121:1", "#191420", 0, "", "africa", ""],
  ["serengeti", "Serengeti", "Acacia at sunset, Psalm 50:10", "#1f0a07", 0, "ember", "africa", ""],
  ["zanzibar", "Zanzibar", "Dhow on the sea, Psalm 95:5", "#042733", 0, "", "africa", ""],
  ["kitenge", "Kitenge", "Pattern of praise, Psalm 150:4", "#190d0d", 0, "", "africa", ""],
  ["praise", "Praise Night", "Blue and pink lights, Psalm 150:6", "#090716", 0, "", "stage", "praise"],
  ["goldstage", "Golden Stage", "Warm lights, Psalm 100:4", "#150c05", 0, "", "stage", "goldstage"],
  ["bluestage", "Blue Stage", "Cool lights, Psalm 47:1", "#04111d", 0, "", "stage", "bluestage"],
  ["citylights", "Light of the World", "City lights, Matthew 5:14", "#0c0912", 0, "", "stage", "citylights"],
  ["night", "Pure Night", "Black, easy on the battery", "#000000", 0, "", "simple", ""],
  ["slate", "Slate", "Plain grey blue", "#14181d", 0, "", "simple", ""],
  ["clean", "Clean Page", "Plain white, clear in the sun", "#f7f9fa", 0, "", "simple", ""],
  ["woodland", "Morning Forest", "Sunlight through the firs, Isaiah 55:12", "#0a1a15", 0, "gold", "nature", ""],
  ["palmshore", "Palm Shore", "Sunset on the sand, Psalm 92:12", "#1c0e10", 0, "", "nature", ""],
  ["amber", "Amber Glass", "Warm light in dark glass, 2 Samuel 22:29", "#0b0807", 0, "ember", "nature", ""],
  ["sand", "Sand", "Soft warm paper", "#f5ecdf", 0, "", "simple", ""]];
 /* King James Version */
 const VERSE={"emerald": ["He leadeth me beside the still waters.", "Psalm 23:2"], "forest-mist": ["Then shall all the trees of the wood rejoice.", "Psalm 96:12"], "golden-hour": ["From the rising of the sun unto the going down of the same the Lord's name is to be praised.", "Psalm 113:3"], "mono": ["Be still, and know that I am God.", "Psalm 46:10"], "sunset": ["Thou makest the outgoings of the morning and evening to rejoice.", "Psalm 65:8"], "blue": ["When thou passest through the waters, I will be with thee.", "Isaiah 43:2"], "violet": ["The lifting up of my hands as the evening sacrifice.", "Psalm 141:2"], "rose": ["They are new every morning: great is thy faithfulness.", "Lamentations 3:23"], "dark": ["The heavens declare the glory of God.", "Psalm 19:1"], "light": ["This is the day which the Lord hath made; we will rejoice and be glad in it.", "Psalm 118:24"], "redemption": ["In whom we have redemption through his blood.", "Ephesians 1:7"], "holiness": ["They have washed their robes, and made them white in the blood of the Lamb.", "Revelation 7:14"], "spirit": ["He saw the Spirit of God descending like a dove.", "Matthew 3:16"], "fire": ["There appeared unto them cloven tongues like as of fire.", "Acts 2:3"], "crown": ["King of Kings, and Lord of Lords.", "Revelation 19:16"], "sword": ["The word of God is quick, and powerful, and sharper than any twoedged sword.", "Hebrews 4:12"], "victory": ["Behold a white horse; and he that sat upon him was called Faithful and True.", "Revelation 19:11"], "christmas": ["They shall call his name Emmanuel, which being interpreted is, God with us.", "Matthew 1:23"], "glory": ["The glory of the Lord shall endure for ever.", "Psalm 104:31"], "newsong": ["He hath put a new song in my mouth, even praise unto our God.", "Psalm 40:3"], "living": ["Out of his belly shall flow rivers of living water.", "John 7:38"], "heavens": ["When I consider thy heavens, the work of thy fingers.", "Psalm 8:3"], "rain": ["He will cause to come down for you the rain.", "Joel 2:23"], "incense": ["The smoke of the incense, which came with the prayers of the saints, ascended up before God.", "Revelation 8:4"], "clouds": ["Thy truth reacheth unto the clouds.", "Psalm 108:4"], "kilimanjaro": ["I will lift up mine eyes unto the hills, from whence cometh my help.", "Psalm 121:1"], "serengeti": ["Every beast of the forest is mine, and the cattle upon a thousand hills.", "Psalm 50:10"], "woodland": ["All the trees of the field shall clap their hands.", "Isaiah 55:12"], "palmshore": ["The righteous shall flourish like the palm tree.", "Psalm 92:12"], "amber": ["Thou art my lamp, O Lord: and the Lord will lighten my darkness.", "2 Samuel 22:29"], "zanzibar": ["The sea is his, and he made it.", "Psalm 95:5"], "kitenge": ["Praise him with the timbrel and dance.", "Psalm 150:4"], "praise": ["Let every thing that hath breath praise the Lord.", "Psalm 150:6"], "goldstage": ["Enter into his gates with thanksgiving, and into his courts with praise.", "Psalm 100:4"], "bluestage": ["O clap your hands, all ye people; shout unto God with the voice of triumph.", "Psalm 47:1"], "citylights": ["Ye are the light of the world.", "Matthew 5:14"], "night": ["I will both lay me down in peace, and sleep.", "Psalm 4:8"], "slate": ["The Lord is my rock, and my fortress, and my deliverer.", "Psalm 18:2"], "clean": ["Create in me a clean heart, O God.", "Psalm 51:10"], "sand": ["The grass withereth, the flower fadeth: but the word of our God shall stand for ever.", "Isaiah 40:8"]};
 const FAITH=10;THEMES.forEach((t,i)=>{if(!t[6])t[6]=i>=FAITH?"faith":"nature"});
 /* each category has its own picture family and its own interface */
 const CATS=[["live","Live","flow"],["faith","Faith","sanctuary"],["africa","Africa","carved"],["stage","Stage","stage"],["nature","Nature","glass"],["simple","Simple","paper"]];
 const UIS=[["auto","With the theme","Changes with the category"],["sanctuary","Sanctuary","Gold line, soft corners"],["glass","Glass","Clear cards"],["flow","Flow","Round and light"],["carved","Carved","Square, with a woven edge"],["stage","Stage","Lit outlines"],["paper","Paper","Solid and plain"]];
 const store=(k,d)=>{try{return localStorage.getItem(k)||d}catch{return d}},keep=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
 window.JWTThemeGroups=CATS.map(c=>({id:c[0],title:c[1]}));/* jwt-lite: a phone with little memory or few cores, or one that saves data, gets the same pages without moving pictures, blur and heavy shadows */
 const LITE=(()=>{const n=navigator,small=Math.min(screen.width,screen.height)<=600,droid=/Android/.test(n.userAgent);return small&&(store("jwt_slow","")==="1"||droid&&((n.deviceMemory||4)<=4||(n.hardwareConcurrency||4)<=4)||n.connection?.saveData===true||/(^|-)(2g|3g)$/.test(n.connection?.effectiveType||""))})(),SMALL=Math.min(screen.width,screen.height)<=600;document.documentElement.classList.toggle("lite",LITE);
 const scene=()=>{if(SMALL&&root.dataset.theme)root.style.setProperty("--scene",`url(${base}img/scenes/${root.dataset.theme}-m.webp)`)};addEventListener("jwt:theme",scene);
 /* on an Android phone the moving pictures wait until the member asks for them under Theme */
 const DROID=SMALL&&/Android/.test(navigator.userAgent);window.JWTMotion=()=>!window.JWTLook?.simple&&store("jwt_motion",LITE||DROID?"off":"on")!=="off";
 /* nothing of the moving pictures is loaded before they are wanted */
 const moving=f=>{if(window.JWTMotion())return f();let done=0;addEventListener("click",()=>setTimeout(()=>{if(!done&&window.JWTMotion()){done=1;f()}},60))};
 /* a phone that draws slowly gets the light pages from then on */
 if(SMALL&&!LITE)addEventListener("load",()=>setTimeout(()=>{let n=0,a=0;const f=t=>{if(document.hidden)return;a=a||t;n++;if(t-a<1500)return requestAnimationFrame(f);if(n/((t-a)/1000)<38){keep("jwt_slow","1");document.documentElement.classList.add("lite")}};requestAnimationFrame(f)},3500));
 window.JWTThemes=THEMES.map(t=>({id:t[0],title:t[1],meta:t[2],cat:t[6],live:!!t[7],faith:t[6]==="faith",verse:VERSE[t[0]]}));
 window.JWTVerse=()=>VERSE[read()[0]];
 const LETTERS=[["auto","With the theme",""],["playfair","Playfair","JWT Editorial"],["cinzel","Cinzel","JWT Cinzel"],["cormorant","Cormorant","JWT Cormorant"],["fraunces","Fraunces","JWT Fraunces"],["marcellus","Marcellus","JWT Marcellus"],["lora","Lora","JWT Lora"],["bodoni","Bodoni","JWT Bodoni"],["josefin","Josefin","JWT Josefin"],["vibes","Great Vibes","JWT Vibes"]];
 const letters=()=>{let l="auto";try{l=localStorage.getItem("jwt_letters")||"auto"}catch{}if(l==="auto")delete root.dataset.letters;else root.dataset.letters=l;document.querySelectorAll("[data-letter]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.letter===l)))};
 const root=document.documentElement,base=new URL("..",document.currentScript.src).href;
 const read=()=>{let t=null;try{t=localStorage.getItem("jwt_theme")}catch{}return THEMES.find(x=>x[0]===t)||THEMES[0]};
 let water=null;
 /* the moving background waits while a finger is on the screen, so that the tap or scroll comes first */
 const phone=()=>Math.min(innerWidth,innerHeight)<600;let calm=0;const rest=ms=>()=>{calm=performance.now()+ms};
 [["touchstart",700],["touchmove",500],["scroll",350],["click",600]].forEach(([n,ms])=>addEventListener(n,rest(ms),{passive:true,capture:true}));window.JWTRest=()=>performance.now()<calm;
 /* sleep between pictures; asking the screen 60 times a second only to wait keeps a phone busy */
 const later=(f,ms)=>ms<25?requestAnimationFrame(f):setTimeout(()=>requestAnimationFrame(f),ms-12);
 /* the interface follows the category unless the member chose one */
 function style(){const own=store("jwt_ui","auto"),t=read();root.dataset.ui=UIS.some(u=>u[0]===own&&own!=="auto")?own:CATS.find(c=>c[0]===t[6])[2];document.querySelectorAll("[data-ui-pick]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.uiPick===own)));document.querySelectorAll("[data-motion]").forEach(b=>b.setAttribute("aria-pressed",String((b.dataset.motion==="on")===window.JWTMotion())))}
 function apply(){
  const t=read();if(root.dataset.theme===t[0]&&apply.done===!!document.body)return;
  root.dataset.theme=t[0];root.dataset.group=t[6];if(t[7])root.dataset.live=t[7];else delete root.dataset.live;style();dispatchEvent(new CustomEvent("jwt:theme",{detail:{id:t[0],title:t[1],verse:VERSE[t[0]]}}));
  const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=t[3];
  if(!document.body)return;
  apply.done=true;
  THEMES.forEach(x=>document.body.classList.toggle("theme-"+x[0],x===t));
  document.querySelectorAll("#studioTheme,#themePicker").forEach(s=>{s.value=t[0]});
  document.querySelectorAll(".atmos-tile").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.id===t[0])));
  if(water)water(t);
 }
 function choose(id){try{localStorage.setItem("jwt_theme",id)}catch{}root.dataset.theme="";apply()}
 apply();letters();
 addEventListener("storage",e=>{if(e.key==="jwt_theme")apply();if(e.key==="jwt_ui")style();if(e.key==="jwt_letters")letters()});

 function gallery(){
  let openers=[...document.querySelectorAll("[data-atmosphere]")];
  if(!openers.length&&document.body.hasAttribute("data-atmosphere-button")&&!store("jwt_me","")){
   const f=document.createElement("button");f.type="button";f.className="atmos-fab";
   f.innerHTML='<svg aria-hidden="true"><use href="'+base+'icons/jwt-icons.svg#palette"/></svg>Theme';document.body.append(f);openers=[f];
  }
  /* it is built when it is opened for the first time: from Settings, or by the button of a person who is not signed in */
  let go=null;const open=(t,o)=>{go||=build();go(t,o)};window.JWTTheme={open,now:()=>{const t=read();return{id:t[0],title:t[1],picture:base+"img/scenes/"+t[0]+"-thumb.webp"}}};
  openers.forEach(o=>o.addEventListener("click",e=>{e.stopPropagation();open("",o)}));
  const build=()=>{
  const p=document.createElement("section"),veil=document.createElement("div"),xmas=new Date().getMonth()===11||new Date().getMonth()===0&&new Date().getDate()<7;p.className="atmos";p.setAttribute("aria-label","Choose a theme");veil.className="atmos-veil";
  const tile=t=>`<button type="button" class="atmos-tile" data-id="${t[0]}" aria-pressed="false"><span class="atmos-pic"><img alt="" loading="lazy" width="320" height="179" src="${base}img/scenes/${t[0]}-thumb.webp">${t[7]?"<i>Live</i>":""}</span><b>${t[1]}</b><span>${t[2]}</span></button>`;
  const list=c=>{let L=THEMES.filter(t=>t[6]===c);if(c==="faith"&&xmas)L=[...L.filter(t=>t[0]==="christmas"),...L.filter(t=>t[0]!=="christmas")];return L};
  const up=new URL("../",base).href;
  /* the quiet page for those who do not want many things stands above the plain colours */
  const easy='<div class="atmos-simple"><h3>Simple</h3><p>For everyone who does not want many things. One quiet page: bring songs, see the next service and who serves, the songs, the news and your teachers.</p><button type="button" data-look-pick="'+(window.JWTLook?.simple?"new":"simple")+'">'+(window.JWTLook?.simple?"Go back to the full look":"Use Simple")+"</button><p>"+(window.JWTLook?.simple?"You use Simple now. The colour follows the theme that you choose.":"You can change back here at any time.")+"</p></div>";
  p.innerHTML='<div class="atmos-head"><h2>Choose your sanctuary</h2><button type="button" class="atmos-close">Done</button></div><div class="atmos-tabs" role="tablist">'+[...CATS.filter(c=>c[0]==="simple"),...CATS.filter(c=>c[0]!=="simple"),["style","Style"]].map(c=>`<button type="button" role="tab" data-cat="${c[0]}" aria-selected="false">${c[1]}</button>`).join("")+'</div><div class="atmos-body">'+CATS.map(c=>`<div data-pane="${c[0]}" hidden>${c[0]==="simple"?easy:""}<div class="atmos-list">${list(c[0]).map(tile).join("")}</div></div>`).join("")+'<div data-pane="style" hidden><h3 class="atmos-sec">Look of the pages</h3><div class="atmos-two">'+[["new","New look"],["simple","Simple"],["older","Older look"]].map(([k,t])=>`<button type="button" data-look-pick="${k}" aria-pressed="${window.JWTLook?.now===k}">${t}</button>`).join("")+'</div><h3 class="atmos-sec">Interface</h3><div class="atmos-uis">'+UIS.map(u=>`<button type="button" data-ui-pick="${u[0]}"><i class="ui-${u[0]}"></i><span><b>${u[1]}</b><small>${u[2]}</small></span></button>`).join("")+'</div><h3 class="atmos-sec">Moving background</h3><div class="atmos-two"><button type="button" data-motion="on">On</button><button type="button" data-motion="off">Off, still picture</button></div><h3 class="atmos-sec">Lettering</h3><div class="atmos-letters">'+LETTERS.map(l=>`<button type="button" data-letter="${l[0]}" style="font-family:'${l[2]}',${l[2]?"serif":"var(--editorial)"}">Hallelujah<small>${l[1]}</small></button>`).join("")+"</div></div></div>"+'<nav class="atmos-turn" hidden aria-label="Parts of the themes"><button type="button" data-turn="-1">Back</button><span role="status"></span><button type="button" data-turn="1">Next</button></nav>';
  document.body.append(veil,p);let from=null;const tabs=p.querySelector(".atmos-tabs");
  /* a full window is turned like a book, it is not scrolled. Who chose List for long lists keeps the scrolling */
  const body=p.querySelector(".atmos-body"),turn=p.querySelector(".atmos-turn");let U=[],leaf=0,seen=0;
  const paint=()=>{U.forEach((g,i)=>g.forEach(e=>e.classList.toggle("atmos-off",i!==leaf)));turn.children[1].textContent=leaf+1+" of "+U.length;turn.children[0].disabled=!leaf;turn.children[2].disabled=leaf>=U.length-1;body.scrollTop=0};
  const book=()=>{p.querySelectorAll(".atmos-off").forEach(e=>e.classList.remove("atmos-off"));U=[];turn.hidden=true;body.style.height="";const pane=[...p.querySelectorAll("[data-pane]")].find(x=>!x.hidden);if(!pane||store("jwt_lists","")!=="pages"||body.scrollHeight<=body.clientHeight+3)return;
   turn.hidden=false;const high=body.clientHeight-10,rows=[];
   (pane.querySelector(".atmos-list,.atmos-uis")?[...pane.children]:[]).forEach(e=>{if(e.matches(".atmos-list,.atmos-uis,.atmos-letters")){let y=-99,r=null;[...e.children].forEach(k=>{const t=k.getBoundingClientRect();if(Math.abs(t.top-y)>4){y=t.top;rows.push(r=[])}r.push(k)})}else rows.push([e])});
   let top=0,g=null;rows.forEach((r,i)=>{const a=r[0].getBoundingClientRect().top,z=Math.max(...r.map(e=>e.getBoundingClientRect().bottom)),title=r[0].matches("h3")&&rows[i+1],end=title?Math.max(...rows[i+1].map(e=>e.getBoundingClientRect().bottom)):z;if(!g||end-top>high){g=[];U.push(g);top=a}g.push(...r)});
   if(U.length<2){U=[];turn.hidden=true;return}body.style.height=body.clientHeight+"px";const me=p.querySelector(".atmos-tile[aria-pressed=true]"),n=U.findIndex(x=>x.includes(me));leaf=n<0?0:n;paint()};
  turn.onclick=e=>{const b=e.target.closest("[data-turn]");if(!b)return;leaf=Math.max(0,Math.min(U.length-1,leaf+ +b.dataset.turn));paint()};
  addEventListener("resize",()=>{clearTimeout(seen);seen=setTimeout(()=>p.classList.contains("open")&&book(),150)});
  const tab=c=>{p.querySelectorAll("[data-pane]").forEach(x=>x.hidden=x.dataset.pane!==c);p.querySelectorAll("[data-cat]").forEach(x=>x.setAttribute("aria-selected",String(x.dataset.cat===c)));p.querySelector(".atmos-body").scrollTop=0;const b=p.querySelector(`[data-cat="${c}"]`);tabs.scrollLeft=b.offsetLeft-(tabs.clientWidth-b.offsetWidth)/2;book()};
  const shown=on=>{p.classList.toggle("open",on);veil.classList.toggle("open",on);document.documentElement.classList.toggle("atmos-on",on)};
  const close=()=>{shown(false);if(from)from.focus({preventScroll:true});from=null};
  p.addEventListener("click",e=>{const q=x=>e.target.closest(x),t=q(".atmos-tile"),c=q("[data-cat]"),l=q("[data-letter]"),u=q("[data-ui-pick]"),m=q("[data-motion]");if(c)tab(c.dataset.cat);if(t)choose(t.dataset.id);if(l){keep("jwt_letters",l.dataset.letter);letters()}if(u){keep("jwt_ui",u.dataset.uiPick);style()}if(m){keep("jwt_motion",m.dataset.motion);style();dispatchEvent(new Event("jwt:motion"))}});letters();style();
  tabs.addEventListener("wheel",e=>{if(tabs.scrollWidth>tabs.clientWidth+4){e.preventDefault();tabs.scrollLeft+=e.deltaY||e.deltaX}},{passive:false});
  p.querySelector(".atmos-close").addEventListener("click",close);
  /* a tap beside the panel only closes it, it does not press what lies under it */
  veil.addEventListener("click",e=>{e.stopPropagation();close()});window.JWTCloseTheme=()=>p.classList.contains("open")&&(close(),true);
  addEventListener("keydown",e=>{if(e.key==="Escape"&&p.classList.contains("open"))close()});
  root.dataset.theme="";apply();
  return(t,o)=>{from=o||null;void p.offsetWidth;tab(t||read()[6]);shown(true);(p.querySelector("[data-pane]:not([hidden]) .atmos-tile[aria-pressed=true]")||p.querySelector(".atmos-close")).focus({preventScroll:true})}};
 }

 /* Moves only the water below the shoreline. The photograph stays sharp above it.
    Skipped for reduced motion, data saver, or when WebGL is unavailable. */
 function startWater(){
  if(!document.body.hasAttribute("data-water")||matchMedia("(prefers-reduced-motion:reduce)").matches||navigator.connection?.saveData)return;
  const c=document.createElement("canvas");c.id="jwtWater";c.setAttribute("aria-hidden","true");
  const gl=c.getContext("webgl",{premultipliedAlpha:true,antialias:false,powerPreference:"low-power",failIfMajorPerformanceCaveat:true});if(!gl)return;
  const sh=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s},pr=gl.createProgram();
  gl.attachShader(pr,sh(gl.VERTEX_SHADER,"attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}"));
  gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,`precision highp float;varying vec2 v;uniform sampler2D s;uniform vec4 m;uniform float t,w,a0;uniform vec3 r[6];
   void main(){vec2 u=v*m.xy+m.zw;float d=(u.y-w)/(1.-w);if(d<=0.){gl_FragColor=vec4(0.);return;}
   float k=1./(d+.09),a=smoothstep(0.,.5,d);
   float x=sin(k*26.+t*1.1+u.x*7.)*.5+sin(k*41.-t*1.5+u.x*17.)*.3+sin(u.x*46.+k*13.+t*.8)*.2;
   float z=0.;for(int i=0;i<6;i++){float g=r[i].z;if(g>=0.&&g<3.5){float e=length(vec2((u.x-r[i].x)*a0,(u.y-r[i].y)*(1.7+k*.12)));z+=0.*e;}}
   x+=z*2.6;
   vec2 q=u+vec2(x*.0042,x*.0026)*a;q.y=max(q.y,w+.002);
   vec3 c=texture2D(s,q).rgb;c+=c*x*.07*a;c+=vec3(1.,.96,.9)*max(z,0.)*.10*a;float o=smoothstep(.02,.16,d);gl_FragColor=vec4(c*o,o);}`));
  gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return;gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.bindAttribLocation(pr,0,"p");gl.vertexAttribPointer(gl.getAttribLocation(pr,"p"),2,gl.FLOAT,false,0,0);
  const U=n=>gl.getUniformLocation(pr,n),uM=U("m"),uT=U("t"),uW=U("w"),uA=U("a0"),uR=U("r");
  const rings=new Float32Array(18).fill(-1);let ringAt=0,map=null;
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR]].forEach(x=>gl.texParameteri(gl.TEXTURE_2D,...x));
  let img=null,forest=1,focus=.78,last=0,token=0;
  const size=()=>{const r=Math.min(devicePixelRatio||1,1.5);c.width=innerWidth*r;c.height=innerHeight*r;gl.viewport(0,0,c.width,c.height)};
  size();addEventListener("resize",size);document.body.prepend(c);
  const frame=now=>{later(frame,!img||document.hidden||!window.JWTMotion()?500:phone()?62:33);if(!img||document.hidden||window.JWTRest())return;last=now;if(!window.JWTMotion()){c.hidden=true;return}c.hidden=false;
   const box=innerWidth/innerHeight,ph=img.width/img.height,fx=forest?.84:focus;let sx=1,sy=1;if(box<ph)sx=box/ph;else sy=ph/box;
   const wl=forest?.61:.585,now_=now/1000;map=[sx,sy,(1-sx)*fx,(1-sy)*.5,wl];gl.uniform4f(uM,sx,sy,map[2],map[3]);gl.uniform1f(uA,img.width/img.height);gl.uniform3fv(uR,rings.map((v,i)=>i%3===2?(v<0?-1:now_-v):v));gl.uniform1f(uT,now/1000);gl.uniform1f(uW,forest?.61:.585);gl.drawArrays(gl.TRIANGLES,0,3)};
  water=t=>{rings.fill(-1);const id=++token,i=new Image();img=null;gl.clear(gl.COLOR_BUFFER_BIT);if(t[6]!=="nature"&&t[6]!=="faith")return;i.onload=()=>{if(id!==token)return;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,i);img=i;forest=t[4];focus=t[6]==="faith"?.88:.78};i.src=base+"img/scenes/"+t[0]+(SMALL?"-m":"")+".webp"};
  water(read());requestAnimationFrame(frame);
 }
 /* Christmas only: mistletoe hangs from the top of the page and the snow falls from under it */
 let sprig=null;
 function mistletoe(){
  const on=document.documentElement.dataset.theme==="christmas"&&document.body.hasAttribute("data-water");
  if(on&&!sprig){sprig=document.createElement("img");sprig.id="jwtMistletoe";sprig.alt="";sprig.setAttribute("aria-hidden","true");sprig.src=base+"img/mistletoe.svg";document.body.append(sprig)}
  if(!sprig)return;sprig.hidden=!on;
  /* on phones it hangs from whatever bar is at the top, so the bar never cuts it */
  if(on&&innerWidth<=700&&!document.body.classList.contains("home")){const bar=[...document.querySelectorAll("nav,header")].filter(n=>getComputedStyle(n).position!=="static").map(n=>n.getBoundingClientRect()).filter(r=>r.height&&r.height<180&&r.top<170&&r.width>innerWidth*.6).sort((a,b)=>b.bottom-a.bottom)[0];sprig.style.top=bar?bar.bottom+scrollY+"px":""}else sprig.style.top="";
 }
 /* embers, gold dust, motes of light or snow: a few points on one small canvas */
 function motes(){
  if(!document.body.hasAttribute("data-water"))return;
  mistletoe();addEventListener("jwt:theme",mistletoe);document.addEventListener("click",()=>setTimeout(mistletoe,30));
  if(matchMedia("(prefers-reduced-motion:reduce)").matches||navigator.connection?.saveData)return;
  const c=document.createElement("canvas"),x=c.getContext("2d");c.id="jwtMotes";c.setAttribute("aria-hidden","true");document.body.prepend(c);let P=[],kind="",last=0;
  const C={ember:[255,132,48],gold:[255,214,130],light:[226,242,255],snow:[255,255,255]},size=()=>{c.width=innerWidth;c.height=innerHeight};size();addEventListener("resize",size);
  const flake=document.createElement("canvas");flake.width=flake.height=32;{const f=flake.getContext("2d"),g=f.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,"rgba(255,255,255,1)");g.addColorStop(.38,"rgba(255,255,255,.92)");g.addColorStop(.7,"rgba(244,250,255,.28)");g.addColorStop(1,"rgba(235,245,255,0)");f.fillStyle=g;f.fillRect(0,0,32,32)}
  /* snow has depth: small far flakes drift slowly, large near ones fall faster. A third start under the mistletoe. */
  const snow=any=>{const z=Math.random()**1.7,b=sprig&&!sprig.hidden?sprig.getBoundingClientRect():null,under=b&&b.width&&b.bottom>0&&Math.random()<.34;
   return{z,x:under?b.left+b.width*(.08+Math.random()*.84):Math.random()*innerWidth*1.1-innerWidth*.05,y:under?b.top+b.height*(.45+Math.random()*.4)+(any?Math.random()**1.5*innerHeight*.8:0):any?Math.random()*innerHeight:-12,r:1.5+z*4.6,v:20+z*48,s:7+z*16,w:Math.random()*6.3,a:.5+z*.45,in:any||!under?1:0}};
  const born=(k,any)=>k==="snow"?snow(any):({x:innerWidth*(k==="light"?.35+Math.random()*.65:.62+Math.random()*.34),y:k==="light"?(any?Math.random()*.6:-.02)*innerHeight:innerHeight*(any?Math.random()*.6:.55),r:.6+Math.random()*(k==="light"?2.2:1.5),v:(k==="light"?7:-16)*(.5+Math.random()),w:Math.random()*6.3,l:any?Math.random():0,d:7+Math.random()*7});
  const frame=now=>{const k=window.JWTMotion()&&read()[5]||"";later(frame,!k||document.hidden?500:phone()?(k==="snow"?32:62):k==="snow"?15:33);if(document.hidden||window.JWTRest())return;const dt=Math.min(.1,(now-last)/1000);last=now;if(k!==kind){kind=k;P=k?Array.from({length:k==="snow"?Math.round(Math.min(150,60+innerWidth/14)):k==="ember"?26:18},()=>born(k,1)):[]}x.clearRect(0,0,c.width,c.height);if(!k)return;
   if(k==="snow"){const wind=Math.sin(now/9000)*9;for(let i=0;i<P.length;i++){const p=P[i];p.y+=p.v*dt;p.x+=(Math.sin(now/1500+p.w)*p.s+wind*(.4+p.z))*dt;p.in=Math.min(1,p.in+dt*1.6);if(p.y>innerHeight+12){P[i]=snow();continue}x.globalAlpha=p.a*p.in*Math.min(1,(innerHeight+12-p.y)/90);const d=p.r*2.6;x.drawImage(flake,p.x-d/2,p.y-d/2,d,d)}x.globalAlpha=1;return}
   for(let i=0;i<P.length;i++){const p=P[i];p.l+=dt/p.d;if(p.l>=1){P[i]=born(k);continue}p.y+=p.v*dt;p.x+=Math.sin(now/1700+p.w)*9*dt;const a=Math.sin(p.l*Math.PI)*(.45+.35*Math.sin(now/260+p.w*3)*(k==="ember"?1:.35));x.beginPath();x.arc(p.x,p.y,p.r,0,6.3);x.fillStyle="rgba("+C[k]+","+Math.max(0,a)+")";x.shadowBlur=phone()?0:9;x.shadowColor="rgb("+C[k]+")";x.fill()}};requestAnimationFrame(frame);
 }
 {const n=document.createElement("link");n.rel="stylesheet";n.href=base+"css/jwt-nav.css";document.head.append(n);const j=document.createElement("script");j.src=base+"js/jwt-nav.js";j.async=false;document.head.append(j);const i=document.createElement("script");i.src=base+"js/jwt-install.js";i.async=false;document.head.append(i)}
 const ready=()=>{gallery();apply.done=false;apply();moving(startWater);moving(motes);
  if(!document.documentElement.classList.contains("screen-mode")){const v=document.createElement("script");v.src=base+"js/jwt-live.js";document.head.append(v);const t=document.createElement("script");t.src=base+"js/jwt-touch.js";document.head.append(t);const ak=document.createElement("script");ak.src=base+"js/jwt-ask.js";document.head.append(ak);const w=document.createElement("script");w.src=base+"js/jwt-full.js";document.head.append(w);const p=document.createElement("script");p.src=base+"js/jwt-phone.js";document.head.append(p);const l=document.createElement("link");l.rel="stylesheet";l.href=base+"css/jwt-phone.css";document.head.append(l);const u=document.createElement("script");u.src=base+"js/jwt-update.js";document.head.append(u);const k=document.createElement("link");k.rel="stylesheet";k.href=base+"css/jwt-update.css";document.head.append(k)}
  /* older pages change jwt_theme from their own controls */
  document.addEventListener("change",()=>setTimeout(apply));document.addEventListener("click",()=>setTimeout(apply));};
 document.readyState==="loading"?addEventListener("DOMContentLoaded",ready):ready();
})();
