/* More to play in the Workshop, in groups: progressions, runs and riffs, drop chords, and the styles of church and the band.
   One step is: beats, right hand | left hand = chord number. Everything is written in C and moves with the key. */
(()=>{
"use strict";
const D=window.JWTWorkshop.D,PC={C:0,D:2,E:4,F:5,G:7,A:9,B:11},midi=t=>[...t.matchAll(/([A-G])([#b]?)(-?\d)/g)].map(m=>PC[m[1]]+(m[2]==="#"?1:m[2]==="b"?-1:0)+12*(+m[3]+1));
const K=s=>s.split(";").map(x=>{const m=/^\s*([\d.]+)\s*([^|=]*)(?:\|([^=]*))?(?:=(.*))?$/.exec(x),r=midi(m[2]),l=midi(m[3]||"");return[+m[1],r.length?r.map(n=>n-60):0,l.length?l.map(n=>n-48):0,(m[4]||"").trim()]});
const L=(s,base)=>s.split(";").map(x=>{const m=/^\s*([\d.]+)\s*([^=]*)(?:=(.*))?$/.exec(x),n=midi(m[2]).map(v=>v-base);return[+m[1],0,n.length?n:0,(m[3]||"").trim()]});
const G=(room,grp,list)=>list.forEach(d=>(D[room]??=[]).push({key:0,grp,...d}));
/* what was here before gets its group too */
const set=(room,m)=>{for(const g in m)m[g].forEach(id=>{const d=D[room].find(x=>x.id===id);if(d)d.grp=g})};
const A="Progressions",R="Runs and riffs",P="Drop chords",S="Styles",F="First steps";
set("keys",{[A]:["flow","walk","736","251","dim"],[R]:["run"]});set("bass",{[F]:["root","pocket","chrom"],[R]:["walk","fill"]});set("guitar",{[F]:["strum","soft","six"],[R]:["penta"],[S]:["sebene"]});set("drums",{[F]:["worship","build","six","praise"],[S]:["sebene","shuffle"]});

G("keys",A,[
 {id:"to4",name:"Gospel, on the way to the 4",goal:"The 1 becomes a 7 and pulls you to the 4. Then climb home.",bpm:72,steps:K("2 E4G4C5|C3=1;2 G4Bb4C5|E3=1 7/3;2 A4C5F5|F3=4;2 A4C5Eb5|F#3=#4 dim;2 G4C5E5|G3=1/5;2 G4C#5E5|A2=6 7;2 F#4C5E5|D3=2 9;2 F4B4E5|G2=5 13")},
 {id:"jazz3625",name:"Jazz, the 3 6 2 5 1",goal:"Four steps home. Only one or two fingers move each time.",bpm:84,steps:K("2 D4G4B4|E3=3m7;2 C#4G4Bb4|A2=6 7b9;2 C4F4A4E5|D3=2m9;2 B3F4A4E5|G2=5 13;4 B3E4G4D5|C3=1 maj9")},
 {id:"backdoor",name:"The sad 4 and the back door",goal:"The 4 turns minor, then a chord from outside brings you home.",bpm:66,steps:K("2 A3C4E4|F2=4 maj7;2 Ab3C4D4|F2=4m6;2 Ab3C4D4F4|Bb2=b7 9;2 G3B3D4E4|C3=1 maj9")},
 {id:"tritone",name:"Home from half a step above",goal:"In place of the 5, play the b2. It sounds rich, use it once.",bpm:70,steps:K("2 C4F4A4E5|D3=2m9;2 B3F4Ab4Eb5|C#3=b2 9;4 B3E4G4D5|C3=1 maj9")},
 {id:"minor",name:"A minor gospel road",goal:"Dark and strong, for songs of the cross.",bpm:64,steps:K("2 G4B4C5E5|A2=6m9;2 F4A4C5E5|D3=2m9;2 F4G#4D5|E3=3 7b9;2 E4G4C5|A2=6m7")}]);
G("keys",R,[
 {id:"blues",name:"A blues run down",goal:"Six notes over one chord. Let the thumb pass under on F.",bpm:66,steps:K("0.5 C5|C3=1 7;0.5 Bb4;0.5 G4;0.5 Gb4;0.5 F4;0.5 Eb4;1 C4;2 E4G4Bb4;2 A3C4F4|F3=4")},
 {id:"crush",name:"The crushed note",goal:"Slide from E flat to E with one finger, then answer on top.",bpm:76,steps:K("0.25 Eb4|C3=1;0.75 E4C5;0.5 G4;0.5 A4;1 G4C5;1 E4G4C5;0.25 G#4|F3=4;0.75 A4F5;0.5 C5;0.5 D5;2 A4C5F5")},
 {id:"thirds",name:"Climb in thirds",goal:"Two notes that walk together, good between the singer's lines.",bpm:72,steps:K("0.5 E4G4|C3=1;0.5 F4A4;0.5 G4B4;0.5 A4C5;2 E4G4C5;0.5 A4C5|F3=4;0.5 G4B4;0.5 F4A4;0.5 E4G4;2 F4A4C5")},
 {id:"sixths",name:"Come down in sixths",goal:"Sweet and open. Keep both notes equally loud.",bpm:66,steps:K("1 G4E5|C3=1;1 F4D5;1 E4C5;1 D4B4;1 C4A4|A2=6m;1 B3G4;2 A3F4|F2=4")},
 {id:"shoutriff",name:"Shout riff",goal:"Short and tight. The rests make it dance.",bpm:112,steps:K("0.75 E4G4Bb4|C3=1 7;0.25;0.5 F4A4C5=4/1;0.5 E4G4Bb4=1 7;1;0.5 C4Eb4;0.5 E4G4;0.75 E4G4Bb4|C3=1 7;0.25;0.5 F4A4C5=4/1;0.5 E4G4Bb4=1 7;2")}]);
G("keys",P,[
 {id:"drop2",name:"Drop 2, the 2 5 1",goal:"Take the second note from the top and play it an octave lower with the left hand.",bpm:66,steps:K("4 D4F4C5|D2A2=2m7;4 D4F4B4|G2G3=5 7;4 C4E4B4|C3G3=1 maj7;4 C#4E4A4|A2G3=6 7")},
 {id:"half",name:"Chords that drop by half steps",goal:"The left hand falls one key at a time, the right hand follows.",bpm:66,steps:K("2 A4C5E5|F3=4 maj7;2 G4B4D5|E3=3m7;2 F#4A4C5|Eb3=b3 dim;2 F4A4C5|D3=2m7;2 F4Ab4C5|Db3=b2 maj7;4 E4G4B4|C3=1 maj7")},
 {id:"open",name:"Wide drops for ballads",goal:"Root and fifth below, the colour on top. Leave the middle empty.",bpm:58,steps:K("4 E4B4D5|C2G2=1 maj9;4 D4G4D5|B1G2=5/7;4 G4C5E5|A1E2=6m7;4 A4C5E5|F2C3=4 maj7")},
 {id:"dropline",name:"A melody in drop 2",goal:"The top note sings C, D, E, G. The dropped note moves with it.",bpm:60,steps:K("2 E4G4C5|C3B3=1 maj7;2 F4A4D5|D3C4=2m7;2 G4B4E5|E3D4=3m7;2 A4C5G5|F3E4=4 maj9")}]);
G("keys",S,[
 {id:"praise",name:"Fast praise",goal:"Left hand on the beat, right hand between. Stay light.",bpm:116,steps:K(["C3=1:E4G4C5","F2=4:F4A4C5","G2=5:D4G4B4","F2=4:F4A4C5"].map(x=>{const[l,r]=x.split(":"),[n,q]=l.split("=");return"0.5 |"+n+"="+q+";0.5 "+r+";0.5 |"+n+";0.5 "+r}).join(";"))},
 {id:"waltz",name:"Gospel waltz",goal:"Low, high, high. It rocks like a cradle.",bpm:132,steps:K("1 |C3=1;1 E4G4C5;1 E4G4C5;1 |E3=1 7/3;1 G4Bb4C5;1 G4Bb4C5;1 |F3=4;1 F4A4C5;1 F4A4C5;1 |G2=1/5;1 E4G4C5;1 E4G4C5")},
 {id:"hymn",name:"A hymn in four parts",goal:"Every finger is a singer. Join the notes and breathe at the end.",bpm:72,steps:K("1 E4G4C5|C3G3=1;1 D4G4B4|B2G3=5/7;1 E4A4C5|A2A3=6m;1 E4G4C5|E3C4=1/3;1 F4A4C5|F3C4=4;1 E4G4C5|G3C4=1/5;1 D4F4B4|G2G3=5 7;1 E4G4C5|C3G3=1")},
 {id:"swing",name:"Jazz, light swing",goal:"Long, short, silence. Leave room for the bass player.",bpm:112,steps:K("1.66 C4F4A4E5|D3=2m9;0.34 C4F4A4E5;2;1.66 B3F4A4E5|G2=5 13;0.34 B3F4A4E5;2;1.66 B3E4G4D5|C3=1 maj9;0.34 B3E4G4D5;2;1.66 C#4G4Bb4|A2=6 7b9;0.34 C#4G4Bb4;2")},
 {id:"soul",name:"Slow soul and R and B",goal:"Rich chords, played late and soft.",bpm:62,steps:K("2 A3C4E4G4|F2=4 maj9;2 G#3D4G4|E2=3 7#9;2 G3B3C4E4|A2=6m9;1 F3A3Bb3D4|G2=5m9;1 E4G4Bb4|C3=1 7")},
 {id:"reggae",name:"Reggae",goal:"Nothing on the beat. Short chords in between.",bpm:76,steps:K("1 |C3=1;0.4 E4G4C5;0.6;1;0.4 E4G4C5;0.6;1 |F2=4;0.4 F4A4C5;0.6;1;0.4 F4A4C5;0.6".replace(/;1;/g,";1 ;"))},
 {id:"seb",name:"Sebene keys",goal:"A small song that turns around while the dance goes on.",bpm:112,steps:K("0.5 E4C5|C3=1;0.5 G4;0.5 C5;0.5 E4C5;0.5 F4C5|F3=4;0.5 A4;0.5 C5;0.5 F4C5;0.5 F4B4|G3=5 7;0.5 G4;0.5 B4;0.5 F4B4;0.5 F4C5|F3=4;0.5 A4;0.5 C5;0.5 A4")}]);

const E1=24+12;/* the bass is written from C2 */
G("bass",R,[
 {id:"boogie",name:"Shout bass",goal:"Up the chord and down again. Small steps with the hand, big smile.",bpm:132,steps:L("0.5 C2=1 7;0.5 C2;0.5 E2;0.5 E2;0.5 G2;0.5 G2;0.5 A2;0.5 A2;0.5 Bb2;0.5 Bb2;0.5 A2;0.5 A2;0.5 G2;0.5 G2;0.5 E2;0.5 E2",E1)},
 {id:"pent",name:"Run in five notes",goal:"Down from the octave. Land softly on the 4.",bpm:70,steps:L("1.5 C2=1;0.5 G2;0.25 C3=run;0.25 A2;0.25 G2;0.25 E2;0.25 D2;0.25 E2;0.5 C2;1.5 F2=4;0.5 C3;2 F2",E1)},
 {id:"up6",name:"Walk up to the 6",goal:"1, 2, 3, then the 4, and past it to the 6.",bpm:74,steps:L("2 C2=1;1 D2;1 E2;2 F2=4;1 G2=5;1 G#2;4 A2=6m",E1)}]);
G("bass",S,[
 {id:"swing",name:"Jazz walk, 2 5 1 6",goal:"One note on every beat. The last note leans into the next chord.",bpm:120,steps:L("1 D2=2m7;1 F2;1 A2;1 Ab2;1 G2=5 7;1 B2;1 D3;1 Db3;1 C3=1 maj7;1 B2;1 G2;1 E2;1 A2=6 7;1 G2;1 E2;1 Eb2",E1)},
 {id:"reggae",name:"Reggae",goal:"The first beat is empty. Heavy and round.",bpm:76,steps:L("1 =1;0.5 C2;0.5 C2;1 E2;1 G2;1 =4;0.5 F2;0.5 F2;1 A2;1 C3",E1)},
 {id:"praise",name:"Fast praise",goal:"Even notes, no holes. The kick is your friend.",bpm:120,steps:L("0.5 C2=1;0.5 C2;0.5 C2;0.5 C2;0.5 F2=4;0.5 F2;0.5 F2;0.5 F2;0.5 G2=5;0.5 G2;0.5 G2;0.5 G2;0.5 F2=4;0.5 F2;0.5 E2;0.5 D2",E1)},
 {id:"seb",name:"Sebene bass",goal:"Jump to the octave and dance. The low note answers the drum.",bpm:116,steps:L("0.5 C2=1;0.5 G2;0.5 C3;0.5 G2;0.5 F2=4;0.5 A2;0.5 C3;0.5 A2;0.5 G2=5;0.5 B2;0.5 D3;0.5 B2;0.5 F2=4;0.5 A2;0.5 C3;0.5 D2",E1)},
 {id:"funk",name:"Funky gospel",goal:"Hit the one, then talk with the snare. Mute between the notes.",bpm:92,steps:L("0.75 C2=1 7;0.25 C3;0.5 =rest;0.5 Bb2;0.25 G2;0.25 Bb2;0.5 C3;0.5 =rest;0.5 C2;0.75 C2;0.25 C3;0.5 =rest;0.5 Eb2;0.5 E2;0.5 G2;1 Bb2",E1)},
 {id:"waltz",name:"Gospel waltz",goal:"One long note, then two that lead on.",bpm:132,steps:L("2 C2=1;1 G2;2 E2=1 7/3;1 G2;2 F2=4;1 A2;2 G2=1/5;1 E2",E1)}]);

const sh={Dm7:[-1,5,7,5,6,5],G7:[3,-1,3,4,3,-1],Cmaj7:[-1,3,5,4,5,-1],A7:[5,-1,5,6,5,-1]};
G("guitar",A,[
 {id:"251",name:"Jazz 2 5 1 6, drop 2 shapes",goal:"Four strings only. Move the hand, keep the shape small.",bpm:88,strum:"D..D....",chords:["Dm7","G7","Cmaj7","A7"],shapes:sh},
 {id:"gospel",name:"Gospel, 1 to 4 and home",goal:"The C becomes C7 and wants the F.",bpm:76,strum:"D.DU.UDU",chords:["C","C7","F","G7"],shapes:{C7:[-1,3,2,3,1,0],G7:[3,2,0,0,0,1]}},
 {id:"minor",name:"A minor song",goal:"Let the open strings ring.",bpm:70,strum:"D...D.DU",chords:["Am7","Dm7","Em","Am7"],shapes:{Am7:[-1,0,2,0,1,0],Dm7:[-1,-1,0,2,1,1]}}]);
G("guitar",R,[
 {id:"arp",name:"Pick the chords",goal:"Hold the chord and pick one string at a time. Let all of them ring.",bpm:66,line:"0.5 C3=1;0.5 G3;0.5 C4;0.5 E4;0.5 G4;0.5 E4;0.5 C4;0.5 G3;0.5 A2=6m;0.5 E3;0.5 A3;0.5 C4;0.5 E4;0.5 C4;0.5 A3;0.5 E3"},
 {id:"blues",name:"Blues run",goal:"Push the third note a little, as if it cries.",bpm:72,line:"0.5 C5=1 7;0.5 Bb4;0.5 G4;0.5 Gb4;0.5 F4;0.5 Eb4;1 C4;0.5 Eb4;0.5 F4;0.5 G4;0.5 Bb4;2 C5=stay"},
 {id:"highlife",name:"Highlife line",goal:"Bright and round. It walks around the singer.",bpm:104,line:"0.5 E4=1;0.5 G4;0.5 C5;0.5 G4;0.5 F4=4;0.5 A4;0.5 C5;0.5 A4;0.5 D4=5;0.5 G4;0.5 B4;0.5 G4;0.5 E4=1;0.5 D4;0.5 C4;0.5 D4"}]);
D.guitar.forEach(d=>{if(d.line)d.steps=L(d.line,48).map(([q,,n,s])=>[q,n,0,s])});
G("guitar",S,[
 {id:"reggae",name:"Reggae",goal:"Up strokes only, very short. Lift the left hand to stop them.",bpm:76,strum:"..U...U.",chords:["C","F","G","F"]},
 {id:"praise",name:"Fast praise",goal:"The hand goes down and up all the time, it only skips strings.",bpm:120,key:7,strum:"D.DUDUDU",chords:["G","C","D","C"]},
 {id:"waltz",name:"Gospel waltz, in six",goal:"Down, and two light ones.",bpm:58,key:7,strum:"D.DUDU",chords:["G","G7","C","D"],six:true,shapes:{G7:[3,2,0,0,0,1]}},
 {id:"soul",name:"Slow soul",goal:"High strings, late and soft.",bpm:64,strum:"..D...DU",chords:["Fmaj7","Em7","Am7","C"],shapes:{Fmaj7:[-1,-1,3,2,1,0],Am7:[-1,0,2,0,1,0]}}]);

G("drums",S,[
 {id:"swing",name:"Jazz swing",goal:"The ride tells the story. Hi hat on 2 and 4, everything else whispers.",bpm:120,n:12,g:{d:"x..x.xx..x.x",h:"...x.....x..",s:"........x...",k:"x..........."}},
 {id:"shout",name:"Shout, double time",goal:"Kick, snare, kick, snare. Fast feet, calm shoulders.",bpm:132,n:16,g:{h:"x.x.x.x.x.x.x.x.",s:"..x...x...x...x.",k:"x...x...x...x..."}},
 {id:"reggae",name:"Reggae, one drop",goal:"The first beat is empty. Kick and stick fall together on 3.",bpm:76,n:16,g:{h:"x.x.x.x.x.x.x.x.",r:"........x.......",k:"........x......."}},
 {id:"rnb",name:"Slow soul and R and B",goal:"Hi hat even and quiet, snare deep, kick a little late.",bpm:66,n:16,g:{h:"x.xxx.x.x.xxx.x.",s:"....x.......x...",k:"x......x..x....."}},
 {id:"funk",name:"Funky gospel",goal:"The soft snare notes make it move. Play them half as loud.",bpm:92,n:16,g:{h:"x.x.x.x.x.x.x.x.",s:"....x..x.x..x...",k:"x.x.......x..x.."}},
 {id:"afro",name:"African praise in 6/8",goal:"Hear two beats and three beats at the same time.",bpm:96,n:12,g:{h:"x.x.xx.x.x.x",r:"x..x..x..x..",k:"x.....x....."}},
 {id:"waltz",name:"Gospel waltz",goal:"One, two, three. The brush of the hi hat never stops.",bpm:120,n:12,g:{d:"x..x.xx..x.x",r:"...x.x...x.x",k:"x.....x....."}}]);
G("drums","Fills",[
 {id:"fill1",name:"Fill into the chorus",goal:"Three beats of time, one beat of fill. Come back on 1.",bpm:80,n:16,g:{h:"x.x.x.x.x.x.....",s:"....x.......xx..",f:"..............xx",k:"x.......x......."}},
 {id:"fill2",name:"Triplets around the drums",goal:"Snare, floor tom, kick. Slowly, then let it roll.",bpm:76,n:12,g:{s:"x..x..x..x..",f:".x..x..x..x.",k:"..x..x..x..x"}}]);
/* the groups stand in this order */
const O=[F,A,R,P,S,"Fills"];for(const r in D)if(D[r].some(d=>d.grp))D[r]=O.flatMap(g=>D[r].filter(d=>d.grp===g)).concat(D[r].filter(d=>!O.includes(d.grp)));
})();
