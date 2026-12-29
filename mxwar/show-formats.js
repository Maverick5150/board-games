/* MOTOCROSS WAR - THE FORMATS OF THE SHOWS (MXWar.ShowFormats; 2026-12-28). ES5 (the Fire TV WebView). Nothing of the race is written and no random draw is made (G.rs is never touched).
   The owner, 2026-12-28: "the pre-game show and the post-game show still need work. They're too short. Every show should be different ... Adam and Eric need to call the race as they
   see it ... Cameraman needs to do better." So a long show is no longer one programme in four orders: it is built in one of several FORMATS, chosen by what is TRUE that day (the most
   important fact wins), never the same one twice in a row and never more than twice in ten rounds (localStorage mxw_showfmt1). A format decides the opening picture, the first sentence
   (the first turn of its first card), the order of the parts, the place of the interview and the ending.
     pre(G, P, info)   race-show.js pre: the parts of the pre-game (P) in the order of the day's format -> segs (with segs.len and segs.spare) or null
     post(G, P, info)  race-show.js post: the plays of the race and the cards of the post-game in the order of the day's format -> segs or null
     short(G, segs, kind, info)  a show between two races: its own order (never the last one's) and its length (60 to 120 s)
     shots(k, hi, one) the shots of one play (r3d-show.js and the node tool): 2 to 4 shots from different places, [{a, b, slow, sa, sb, role}] in ms round the moment
     wall(k, hi, one)  the seconds a play is on the screen (its shots added up)
     last(kind)        what the last show of that kind was (the phones' line, the node tool)
   Every sentence is a recorded line the announcer chooses (announce.js showTurns); this file only says WHAT is shown and talked about, in which order. The formats' own opening
   sentences (OPEN) are said only when every one of them has its recording (none has yet: they are on the list for the next recording). */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.ShowFormats) return;
function hs(s){ var h=2166136261; s=String(s); for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h; }
function copy(o){ var c={}, k; for(k in o) c[k]=o[k]; return c; }
function nm(G,id){ var R=G&&G.riders&&G.riders[id]; return R?R.name:""; }
function last1(G,id){ var n=nm(G,id); return n?n.split(" ").slice(-1)[0]:""; }
function ord(n){ var s=["th","st","nd","rd"], v=n%100; return n+(s[(v-20)%10]||s[v]||s[0]); }

/* ---------------- the memory of the formats: the last twelve of each kind, with the round they were for (a show asked again for the same round, after a reload, keeps its format) ---------------- */
var MEMK="mxw_showfmt1";
function mem(){ try{ var s=g.localStorage&&g.localStorage.getItem(MEMK), o=s?JSON.parse(s):null; if(o&&o.v===1){ o.pre=o.pre||[]; o.post=o.post||[]; o.spre=o.spre||[]; o.spost=o.spost||[]; return o; } }catch(e){} return { v:1, pre:[], post:[], spre:[], spost:[], corner:null }; }
function memSave(o){ try{ if(g.localStorage) g.localStorage.setItem(MEMK,JSON.stringify(o)); }catch(e){} }
var LAST={ pre:null, post:null, spre:null, spost:null };
/* choose among the formats whose fact holds: the strongest fact wins; never the format of the last show of this kind, never one used twice in the nine before (ten rounds) */
function choose(list,cands,key,seed){
  var M=mem(), L=M[list]||[], lastE=L.length?L[L.length-1]:null, i;
  if(lastE&&lastE.k===key){ for(i=0;i<cands.length;i++) if(cands[i].id===lastE.f) return cands[i]; }   /* (the same show again: a reload in the middle of it) */
  var prev=lastE&&lastE.k!==key?lastE.f:null, back=L.filter(function(x){ return x.k!==key; }).slice(-9), cnt={};
  back.forEach(function(x){ cnt[x.f]=(cnt[x.f]|0)+1; });
  var ok=cands.filter(function(c){ return c.id!==prev&&(cnt[c.id]|0)<2; });
  if(!ok.length) ok=cands.filter(function(c){ return c.id!==prev; });
  if(!ok.length) ok=cands.slice();
  ok.sort(function(a,b){ return (b.s-a.s)||((hs(seed+"|"+a.id)%97)-(hs(seed+"|"+b.id)%97)); });
  var c=ok[0]; if(!c) return null;
  L=L.filter(function(x){ return x.k!==key; }); L.push({ f:c.id, k:key }); if(L.length>12) L=L.slice(-12); M[list]=L; memSave(M);
  return c;
}

/* ---------------- the formats' own opening sentences (said only when every line has its recording: announce.js show_conv, the same door as race-show.js CONV) ---------------- */
var OPEN={
  "pre-arrival":[["C","Welcome in. The people are here, the bikes are warm, and the gate is ready."],["A","And every rider on that line thinks today is his day."]],
  "pre-track":[["C","Before anybody rides, let's look at the part of the track that decides this race."],["A","Get this part right, and the rest of the lap takes care of itself."]],
  "pre-rivals":[["C","Two men in this race don't like each other, and it shows."],["A","When those two are close on the track, nobody gives an inch."]],
  "pre-title":[["C","Today is about the championship. Every point counts from here."],["A","The math is simple now. Ride your race, and let the others do the worrying."]],
  "pre-comeback":[["C","One rider is here to put his last race behind him."],["A","A bad day stays with you. The only cure is a good one."]],
  "pre-home":[["C","Our rider from the couch is on the gate today, and that's where we start."],["A","Every rider out here started somewhere. Today is one more step."]],
  "pre-form":[["C","One rider comes in on a roll, and everybody in the pits knows it."],["A","When you're winning, the bike feels lighter. That's real."]],
  "post-flag":[["C","Let's start where it ended, at the flag, and work our way back."],["A","Some races are decided on the last lap, some long before. Let's see which one this was."]],
  "post-order":[["C","From the drop of the gate to the checkered flag, here's how it happened."],["A","Every race tells a story. This one had a few chapters."]],
  "post-three":[["C","Three riders on the podium, and three very different races."],["A","Each of them had to fight for that spot in his own way."]],
  "post-fall":[["C","One fall changed this whole race. We start right there."],["A","In this sport one mistake moves everybody else up."]],
  "post-unseen":[["C","The live picture missed one of the best fights of the race. Here it is."],["A","That's the thing about a big field. Not everything makes the live picture."]],
  "post-home":[["C","First, our rider from the couch. The best moment, and the one to forget."],["A","You learn more from the bad moment than from the good one."]],
  "post-wire":[["C","Out front from start to finish. Let's look at how he did it."],["A","Leading every lap sounds easy. It never is."]],
  "post-back":[["C","He was buried in the pack after the first lap, and he still won. Let's watch how."],["A","One rider at a time. That's how you come through a field."]],
  "corner":[["C","Remember the part of the track we showed you before the race? Here's what happened there."],["A","Just like we said. That's where this race was won and lost."]],
  "youbest":[["C","Here's the best moment of the race for our rider from the couch."]],
  "youworst":[["A","And here's the one to forget. It happens to everybody."]]
};
/* 2026-12-29: ADAM AND ERIC TALK about a part of the track, the bikes, the crowd, the gate, while the show before the race flies over it (before: Eric alone, one general sentence after the other).
   Each talk is recorded in one piece with both men and is only used when all its turns are there; each one comes back after eight rounds at the earliest. */
var SPOT={
  "whoops-1":[["C","Look at the size of those whoops. Where do you even put your eyes?"], ["A","At the far end. Look down at the one under you, and you're already late."], ["C","Eyes up. Got it."]],
  "whoops-2":[["C","Skim them, or jump them?"], ["A","Skim, as long as they're fresh. Once they get cupped out, half the field starts jumping."], ["C","And the other half?"], ["A","Hangs on and hopes."]],
  "whoops-3":[["C","Everybody loves this part. Everybody in the seats, I mean."], ["A","Yeah, nobody on a bike does. Your legs burn, your arms burn, and the back end does whatever it wants."]],
  "rhythm-1":[["C","So many ways through a rhythm section. Which one's right?"], ["A","The one you can do every lap. Doing it fast once doesn't win you anything."], ["C","Somebody always finds a quicker one, though."], ["A","Always. And a lap later, everybody's copying it."]],
  "rhythm-2":[["C","Do they count the jumps in there?"], ["A","No, it's more like a tune in your head. Play one wrong note, and the whole thing falls apart."]],
  "rhythm-3":[["C","What does a mistake cost in here?"], ["A","Not one jump. All the ones behind it, too."], ["C","That's expensive."]],
  "triple-1":[["C","How do you know you've got enough speed for that triple?"], ["A","The turn before it tells you. Bad exit, you don't go."], ["C","And if you go anyway?"], ["A","Then you land short, and you remember it for a week."]],
  "triple-2":[["C","That's a lot of air, from the lip to the landing."], ["A","And it's the calmest second of the whole lap. No bumps, nobody next to you. Then you land."]],
  "triple-3":[["C","First lap, everybody side by side. Do you still jump it?"], ["A","If the guy next to you does, you do. That's how it works."], ["C","That's not very comforting."], ["A","It's not supposed to be."]],
  "tabletop-1":[["C","The tabletop looks like the friendly one."], ["A","It is. Come up short, and you just land on top."], ["C","So where's the time in it?"], ["A","Staying low. You can't push the bike forward while it's hanging in the air."]],
  "tabletop-2":[["C","Somebody's going to throw a big whip off this one."], ["A","In practice, sure. In the race, you want those wheels back on the ground."], ["C","You're no fun, Eric."], ["A","I've heard that."]],
  "tabletop-3":[["C","Why do so many passes start right here?"], ["A","Because one guy floats it, and the other one stays low. The low one gets to the corner first."]],
  "big-jump-1":[["C","That thing looks even bigger in person."], ["A","It does. The first time you roll up to it, your stomach knows before you do."], ["C","And the tenth time?"], ["A","You stop thinking about it. That's when it bites."]],
  "big-jump-2":[["C","What do they see from up there?"], ["A","The landing. Only the landing. The view is for the people in the seats."]],
  "big-jump-3":[["C","How much of that jump is courage?"], ["A","The first time? All of it. After that, it's just throttle and timing."], ["C","Just, he says."]],
  "sand-1":[["C","And then there's the sand."], ["A","Sit back, stay on the gas, and don't you dare stop."], ["C","What happens if you stop?"], ["A","You dig a hole, and everybody rides right past it."]],
  "sand-2":[["C","The lines in there change every single lap."], ["A","That's the fun of it. The good line on lap one is a trench by lap five."]],
  "sand-3":[["C","Some riders look lost in the sand."], ["A","Because they fight it. Let the bike wiggle, and keep driving. It's harder than it sounds."]],
  "berm-1":[["C","Inside or outside in this corner?"], ["A","Inside is shorter. Outside keeps your speed. Ask me again on lap five, when they're both ruined."]],
  "berm-2":[["C","That berm is going to take a beating."], ["A","It'll hold for a while. Then somebody blows a hole in it, and the next guy finds out the hard way."], ["C","Ouch."]],
  "berm-3":[["C","This is where somebody gets moved over, isn't it?"], ["A","If you leave the door open in here? Yeah. And nobody's going to knock first."]],
  "finish-1":[["C","And over the finish line jump, the whole place lets you know."], ["A","You hear it right through the helmet. Even over the engine."], ["C","Does it help?"], ["A","On the last lap? Oh, it helps."]],
  "finish-2":[["C","One more corner, one more jump, and that's a lap."], ["A","Sounds easy. Now do it over and over, with somebody breathing down your neck."]],
  "finish-3":[["C","This is the last thing they see before the flag."], ["A","And the worst place to look over your shoulder. People have lost races right here doing that."]],
  "hill-1":[["C","That hill doesn't look so steep on television."], ["A","They never do. Stand at the bottom of it once, and then tell me it's not steep."]],
  "hill-2":[["C","Going up is one thing. What about coming back down?"], ["A","That's the scary half. Weight back, easy on the front brake, and let it roll."], ["C","Let it roll, he says."]],
  "start-1":[["C","How much of this gets decided right here at the gate?"], ["A","More than anybody wants to admit. Get out front, and you see the track. Get buried, and all you see is dirt."]],
  "start-2":[["C","What goes through your head right before that gate drops?"], ["A","Nothing. If you're thinking, you're late."], ["C","Nothing at all?"], ["A","The sound of your engine, maybe. That's it."]],
  "start-3":[["C","Inside gate, outside gate. Does it really matter?"], ["A","Ask the guy who gets pinched off in the first turn. He'll tell you."], ["C","I'd take the middle."], ["A","Everybody says that."]],
  "bikes-1":[["C","What's the first thing you'd check on one of these bikes?"], ["A","The suspension. Everybody talks about the engine, but the suspension keeps you on the track."]],
  "bikes-2":[["C","How much work goes into one of these between races?"], ["A","A lot more than you see. Tires, filter, chain, every bolt checked twice. Nobody wants to lose a race to a loose bolt."]],
  "bikes-3":[["C","Would you like to take one of these for a lap?"], ["A","One lap, sure. Then I'd like to sit down for about a week."]],
  "fans-1":[["C","Look at all these people. Somebody saved up all year for that seat."], ["A","And somebody's kid is about to see a real race for the first time. I love that."]],
  "fans-2":[["C","Can the riders hear them?"], ["A","In the air, when you're off the gas? You hear all of it."]],
  "fans-3":[["C","What's louder, the bikes or the people?"], ["A","The bikes. But it's closer than you'd think."]] };
Object.keys(SPOT).forEach(function(k){ OPEN["s-"+k]=SPOT[k]; });
/* the talk for a kind of spot at this round of this year ([] = none due or none recorded: the old single sentences) */
function spotTalk(type,ri,year){ var g=[], i, t; for(i=1;i<=9;i++){ if(!SPOT[type+"-"+i]) break; t=openTurns("s-"+type+"-"+i); if(t.length) g.push(t); } if(!g.length) return []; var h=0, s=String(year)+"|"+type; for(i=0;i<s.length;i++) h=(h*31+s.charCodeAt(i))%9973; var k=((ri|0)+h)%Math.max(8,g.length); return k<g.length?g[k]:[]; }
var EVW={ show_conv:[] }, META={ show_conv:{ p:"N", t:"T1", ttl:12 } };
Object.keys(OPEN).forEach(function(k){ OPEN[k].forEach(function(l,i){ EVW.show_conv.push(l[0]+"|cv-f"+k+"-"+i+"|"+l[1]); }); });
/* sentences the long shows run out of (2026-12-28): they wait for their recording (recorded bank only: never the computer voice), then they take their turn with the others */
var MORE={
  show_pre_lead:[ "C|form ask|{last}, ~tell me about him, Eric.", "C|form ask|{last}, ~what's his story?", "C|form ask|{last}, ~what do you make of him, Eric?", "C|form ask|{last}, ~you've followed him for a while, Eric.", "C|form ask|{last}, ~and what do we know about him?", "C|form ask|{last}, ~where does he fit in, Eric?" ],   /* (2026-12-29: Adam asks, Eric tells the man's story: only when there is one to tell) */
  color_technique:[ "A|sx|In a stadium the track changes every lap. The ruts get deeper, and the lines move.", "A|sx|The tight turns in here reward patience. Square it off, and drive out.", "A|sx|Indoors you can't hide a mistake. Everybody sees it, and it costs you.",
    "A|mx|Outdoors the track gets rough by the middle of the moto. Picking lines is everything.", "A|mx|On a long outdoor lap, the riders who stay loose save their arms for the end.", "A|section:whoops|Through the whoops you want the bike light, and your weight back.",
    "A|section:berm|A good berm lets you carry speed. A bad one throws you wide.", "A|section:rhythm|Rhythm sections are where the smart riders find time.", "A|section:tabletop|The tabletop is a chance to pass. Jump it short, and you lose a bike length.",
    "A|section:start|The first few seconds after the gate decide a lot of races.", "A|section:finish|Over the finish line jump, the riders can hear the crowd.", "A|section:sand|In the sand you stay on the gas and let the bike move under you." ],
  show_bridge:[ "C||Here's another moment worth a second look.", "C||Let's go back to the race for this one.", "C||Watch this closely.", "C||One more from this race.", "C||Here's another one." ],
  show_post_next:[ "C||That's all from this race. Thanks for watching with us.", "C||We'll be back for the next one. Don't go far.", "C||That's our look back. The next race is not far away." ],
  talk_venue:[ "A|countHere|The riders know this place. That helps, but the dirt is new every time.", "A|newHere|A new place means nobody has a head start. Everybody is learning today." ]
};
var ADDED=false;
function words(){ if(ADDED) return; try{ if(MX.Words&&MX.Words.add){ MX.Words.add(EVW,META); MX.Words.add(MORE,{ recOnly:1 }); ADDED=true; } }catch(e){} }
words();
function recorded(role,text){ try{ var B=MX.BoothClips; return !!(B&&B.has&&B.has(role,text)); }catch(e){ return false; } }
/* the turns of a format's opening exchange: all of them recorded, else none (a half exchange is never said) */
function openTurns(k){ var L=OPEN[k]; if(!L) return []; for(var i=0;i<L.length;i++) if(!recorded(L[i][0],L[i][1])) return []; return L.map(function(l,j){ return { sub:"conv", g:"f"+k, i:j, role:l[0] }; }); }
function lead(sg,k){ var t=openTurns(k); if(sg&&t.length){ sg.talk=t.concat(sg.talk||[]); } return sg; }

/* ---------------- THE SHOTS OF A PLAY (the owner: "they need the cameraman there just all over the place"): every play is 2 to 4 shots from truly different places, each held 2 to 5 s and cut on
   the action: the approach from a long lens outside the corner (or the crane, the deck), the contact close and low beside the track in slow motion (about 40 per cent, back to real time
   before the cut), the exit from behind the passer or head-on; a big play has a fourth look from high above. a, b: the shot's span in ms of the race clock round the moment; slow: the rate at
   the moment (1 = real time), sa..sb: where it is that slow (ramped over 0.45 s on either side); role: where the lens stands (r3d-show.js turns it into its set-ups). ---------------- */
function shots(k,hi,one){
  if(one) return [{ a:-2300, b:-250, slow:1, role:"wide" },{ a:-450, b:2050, slow:1, role:"near" }];
  switch(k){
    case "finish": case "near": return [{ a:-3300, b:-650, slow:1, role:"wide" },{ a:-900, b:900, slow:0.3, sa:-280, sb:260, role:"line" },{ a:600, b:2700, slow:1, role:"exit" }];
    case "win": return [{ a:-4200, b:-1500, slow:1, role:"wide" },{ a:-1700, b:700, slow:0.42, sa:-500, sb:150, role:"close" },{ a:500, b:3600, slow:1, role:"exit" }];
    case "holeshot": return [{ a:-3600, b:-1300, slow:1, role:"high" },{ a:-1500, b:700, slow:0.5, sa:-420, sb:300, role:"close" },{ a:500, b:2700, slow:1, role:"exit" }];
    case "fall": return [{ a:-4200, b:-1300, slow:1, role:"wide" },{ a:-1500, b:1900, slow:0.45, sa:-250, sb:850, role:"close" },{ a:1700, b:4300, slow:1, role:"high", tail:1 }];   /* (from 4.2 s before: the race view plans his fall as it did live; r3d-show.js times the shots from where it begins) */
    case "lastlap": return [{ a:-2800, b:-300, slow:1, role:"wide" },{ a:-500, b:2400, slow:1, role:"exit" }];
    case "form": return [{ a:-2600, b:-300, slow:1, role:"wide" },{ a:-500, b:2300, slow:1, role:"near" }];
  }
  var L=[{ a:-3100, b:-600, slow:1, role:"wide" },{ a:-850, b:1100, slow:0.4, sa:-330, sb:330, role:"close" },{ a:850, b:3000, slow:1, role:"exit" }];   /* a pass, the lead, a battle */
  if(hi) L.push({ a:-1800, b:1700, slow:1, role:"air" });
  return L;
}
function sst(a,b,x){ var t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); }
function shotWall(s){ if(!(s.slow<1)) return (s.b-s.a)/1000; var w=0, a=s.sa/1000, b=s.sb/1000, c; for(c=s.a;c<s.b;c+=20){ var t=c/1000, r=1-(1-s.slow)*sst(a-0.45,a,t)*(1-sst(b,b+0.45,t)); w+=0.02/r; } return w; }
function wall(k,hi,one){ var L=shots(k,hi,one), w=0; L.forEach(function(s){ w+=shotWall(s); }); return w; }

/* ---------------- the clips of a post-game ---------------- */
var TAG={ finish:"The finish", near:"Close finish", lead:"The lead", pass:"A pass", fall:"A fall", holeshot:"The start", win:"The winner", battle:"The battle", lastlap:"Last lap", form:"The winner" };
function isHi(m){ return !!m&&(m.k==="finish"||!!m.first||(m.score|0)>=90); }
function clipOf(G,Kp,m,o){
  var SH=MX.Show, lt=null; try{ lt=SH.lower(G,Kp.R,m); }catch(e){ lt=null; }
  var hi=isHi(m), sg={ k:"clip", ms:Math.round(wall(m.k,hi,false)*1000)+500, m:m, tag:TAG[m.k]||"", lt:lt, slow:true, seen:!!m.seen, title:null, hi:hi?1:0 }, k;
  if(SH.last&&Kp!==SH.last()){ sg.K=Kp; sg.back=true; }
  if(o) for(k in o) sg[k]=o[k];
  return sg; }
/* the moments of the kept race with the rank a show gives them (a moment the live picture showed counts less; the person at home more) */
function pool(G,Kp,ms){
  var R=Kp.R, hum={}; (G.humans||[]).forEach(function(h){ hum[h]=1; });
  var isH=function(s){ return s!=null&&s>=0&&R.r[s]&&hum[R.r[s].id]; };
  return (ms&&ms.length?ms:(Kp.moments||[])).map(function(m){ var c=copy(m), s=+m.score||0; if(m.seen&&m.k!=="finish"&&m.k!=="win"&&!m.first) s-=(m.k==="near"?60:34); if(isH(m.a)||isH(m.d)) s+=6; c.rank=s; return c; });
}
var MINGAP=4200;
function spaced(L,m){ for(var i=0;i<L.length;i++){ if(L[i]===m) return false; if(Math.abs(L[i].tm-m.tm)<MINGAP&&!(L[i].k==="fall"&&m.k==="fall"&&L[i].a!==m.a)) return false; } return true; }
/* the plays of a show: the strongest first, at most cap[k] of a kind, MINGAP apart; then smaller real ones (a pass further down, a fight) until n */
function choosePlays(P,n,taken,cap){
  var out=[], nk={}, L=P.slice().sort(function(a,b){ return (b.rank-a.rank)||(a.tm-b.tm); }), i, m; cap=cap||{ fall:3, pass:5, lead:3, battle:2, holeshot:1, lastlap:1, near:2, finish:1, win:1 };
  [0,1].forEach(function(r2){ for(i=0;i<L.length&&out.length<n;i++){ m=L[i]; if(m.k==="form"||m.k==="win"&&!m.first) continue; if(taken.indexOf(m)>=0||out.indexOf(m)>=0) continue; if(!r2&&m.rank<(m.k==="holeshot"?20:12)) continue; if((nk[m.k]|0)>=(cap[m.k]||1)+(r2?2:0)) continue; if(!spaced(taken.concat(out),m)) continue; out.push(m); nk[m.k]=(nk[m.k]|0)+1; } });
  return out;
}
function byTime(a,b){ return a.tm-b.tm; }

/* ---------------- 1. THE PRE-GAME ---------------- */
function standings(G){ try{ return MX.Season&&MX.Season.standings?MX.Season.standings(G):null; }catch(e){ return null; } }
function preFacts(G,P){
  var F={ c:[] }, ri=P.ri|0, race=P.race, inRace={}, hum=null, nR=(G.cal||[]).length, left=nR-ri, St=standings(G), res=G.results||[], lastR=res.length?res[res.length-1]:null;
  if(race&&race.r) race.r.forEach(function(p){ inRace[p.id]=1; if(hum==null&&(p.human||(G.riders[p.id]&&G.riders[p.id].kind==="human"))) hum=p.id; });
  F.inRace=inRace; F.hum=hum;
  /* the title: the last rounds of a season with the title open, or a leader who can settle it today */
  var perR=0; if(lastR&&lastR.pts) for(var id in lastR.pts) perR=Math.max(perR,+lastR.pts[id]||0); if(!perR) perR=G.series==="mx"?50:25;
  if(St&&St.length>1&&St[0].pts>0){ var gap=St[0].pts-St[1].pts, can=gap>perR*(left-1)-0.5&&gap<=perR*left; F.leader=St[0].id; F.second=St[1].id;
    if(can) F.title={ s:8, why:"can settle it today" }; else if(left<=1&&gap<=perR) F.title={ s:8, why:"the last round" }; else if(left<=3&&gap<=perR*left) F.title={ s:5.5, why:"the last rounds" }; else if(gap<=Math.max(3,perR*0.12)&&ri>=2) F.title={ s:4, why:"level at the top" }; }
  else if(ri===0) F.title={ s:2.5, why:"a new title" };
  /* the rivals: race-show.js found the pair (MX.Rivals) */
  if(P.Rv&&P.Rv.length&&P.Rv[0].ids&&P.Rv[0].ids.length===2){ var rv=P.Rv[0].ids, pts=St?St.filter(function(r){ return rv.indexOf(r.id)>=0; }):[]; F.rivals={ s:4+(pts.length===2&&pts[0].place<=5&&pts[1].place<=5?1.5:0), ids:rv.slice() }; }
  /* the comeback: a man near the top of the points whose last round went wrong (out of the top ten, or not there at all), here today */
  if(lastR&&St&&ri>0){ var cls=lastR.cls||[]; St.slice(0,8).some(function(r){ if(!inRace[r.id]||r.human) return false; var p=cls.indexOf(r.id); if(p<0||p>=10){ F.comeback={ s:4.5+(r.place<=3?1:0), id:r.id, why:p<0?"missed the last round":"was "+ord(p+1)+" last time" }; return true; } return false; }); }
  /* the form: the winner of the last round (two in a row counts more) */
  if(lastR&&lastR.winner&&inRace[lastR.winner]&&!(G.riders[lastR.winner]&&G.riders[lastR.winner].kind==="human")){ var two=res.length>1&&res[res.length-2].winner===lastR.winner; F.form={ s:3+(two?1.5:0), id:lastR.winner, why:two?"two wins in a row":"won last time" }; }
  /* the person at home */
  if(hum!=null){ var hp=St?St.filter(function(r){ return r.id===hum; })[0]:null, hl=lastR&&lastR.cls?lastR.cls.indexOf(hum):-1; F.home={ s:2.5+(hp&&hp.place<=3?2:0)+(hl>=0&&hl<3?1.5:0), id:hum }; }
  /* the track: the hard spots of the lap (r3d-preshow.js); the deciding one is the stop this format opens on */
  if(P.L&&P.L.length>=2){ var pick=null; ["whoops","rhythm","sand","triple","berm","big-jump","tabletop","hill","finish"].some(function(t){ for(var i=0;i<P.L.length;i++) if(P.L[i].sec&&P.L[i].sec.type===t){ pick=P.L[i]; return true; } return false; });
    F.track={ s:2+(ri===0?0:0.5), seg:pick||P.L[0] }; }
  F.arrival={ s:ri===0?6:(P.flown?0.8:1.5) };
  return F;
}
function preCands(F,G,byId){ var c=[]; ["title","rivals","comeback","form","home","track","arrival"].forEach(function(k){ if(!F[k]) return; if(k==="home"&&!byId[F.home.id]) return; if((k==="comeback"||k==="form")&&!(G.riders[F[k].id])) return; c.push({ id:k, s:F[k].s }); }); return c; }
/* a card about one man (his own picture, his line, then Eric on his past) */
function manCard(G,P,id,tag,small,first){ var R=G.riders[id]; if(!R) return null; var t=first?[{ sub:"pre_lead", aId:id, lead:"form", key:1, alt:{ sub:"hist", id:id } },{ sub:"hist", id:id, alt:{ sub:"pre_lead", role:"A", fol:1, aId:id, lead:"form" } }]:[{ sub:"pre_lead", aId:id, lead:"form", any:1, alt:{ sub:"bridge" } },{ sub:"hist", id:id, any:1 }];
  return P.mk(tag,R.name,small||(R.bike&&R.bike!=="Privateer"?R.bike:""),"rider",t,{ ids:[id], plate:R.plate, min:6000, ms:8500 }); }
function pre(G,P,info){
  if(!P||!P.mk) return null; words(); info=info||{};
  var out=[], men=P.W.slice(), byId={}, stops=P.L.slice();
  men.forEach(function(s){ if(s.ids&&s.ids[0]&&!byId[s.ids[0]]) byId[s.ids[0]]=s; });
  var F=preFacts(G,P), key=(G.year||"")+"|"+(G.sid||G.series||"")+"|"+(P.ri|0)+"|pre", cand=preCands(F,G,byId), ch=choose("pre",cand,key,key); if(!ch) return null;
  var id=ch.id;
  function add(s){ if(s&&out.indexOf(s)<0) out.push(s); }
  function addAll(a){ (a||[]).forEach(add); }
  function man(rid,tag,why){ if(rid==null) return null; if(byId[rid]){ var s=byId[rid]; return s; } var s2=manCard(G,P,rid,tag,why,true); if(s2){ byId[rid]=s2; men.push(s2); } return s2; }
  var stopSeg=F.track&&F.track.seg, first=null;
  /* the running orders: what opens, what follows, what closes before the gate */
  switch(id){
    case "arrival": P.P.scene="air"; P.P.open=1; addAll(P.head); first=P.P; add(P.P); addAll(P.F); addAll(men); addAll(stops); add(P.S); addAll(P.J); addAll(P.Rv); addAll(P.B); add(P.K); break;
    case "track": first=stopSeg; first.tag="THE TRACK"; first.big=first.big||"The track"; first.small="The part of "+(P.venue||P.city||"the track")+" that decides this race"; add(first); stops.forEach(function(s){ if(s!==first) add(s); }); add(P.P); addAll(men); add(P.S); addAll(P.Rv); addAll(P.J); addAll(P.B); addAll(P.F); add(P.K); break;
    case "rivals": first=P.Rv[0]; add(first); F.rivals.ids.forEach(function(r){ add(byId[r]); }); add(P.P); addAll(stops.slice(0,4)); addAll(men); add(P.S); addAll(P.J); addAll(P.F); addAll(stops.slice(4)); addAll(P.B); add(P.K); break;
    case "title": first=P.S; first.tag="THE CHAMPIONSHIP"; first.big=F.title.why==="a new title"?"A new title starts here":"The title"; first.small=F.title.why==="a new title"?"Round 1 of "+(G.cal||[]).length:"Round "+((P.ri|0)+1)+" of "+(G.cal||[]).length+" \u00b7 "+F.title.why; if(F.leader!=null) first.ids=[F.leader]; add(first); add(man(F.leader,"POINTS LEADER","Leads the championship")); add(man(F.second,"THE CHALLENGER","Second in the points")); add(P.K); addAll(men); add(P.P); addAll(stops); addAll(P.Rv); addAll(P.J); addAll(P.F); addAll(P.B); break;
    case "comeback": first=man(F.comeback.id,"THE COMEBACK",G.riders[F.comeback.id]?F.comeback.why.charAt(0).toUpperCase()+F.comeback.why.slice(1):""); if(first){ first.tag="THE COMEBACK"; first.small=F.comeback.why.charAt(0).toUpperCase()+F.comeback.why.slice(1); } add(first); add(P.P); addAll(men); addAll(stops); add(P.S); addAll(P.J); addAll(P.Rv); addAll(P.F); addAll(P.B); add(P.K); break;
    case "home": first=byId[F.home.id]||null; if(first){ first.tag="YOUR RIDER"; } add(first); addAll(stops.slice(0,3)); addAll(men); add(P.P); addAll(stops.slice(3)); add(P.S); addAll(P.J); addAll(P.Rv); addAll(P.F); addAll(P.B); add(P.K); break;
    case "form": first=man(F.form.id,"IN FORM",F.form.why.charAt(0).toUpperCase()+F.form.why.slice(1)); if(first){ first.tag="IN FORM"; first.small=F.form.why.charAt(0).toUpperCase()+F.form.why.slice(1); } add(first); add(P.S); addAll(men); add(P.P); addAll(stops); addAll(P.Rv); addAll(P.J); addAll(P.F); addAll(P.B); add(P.K); break;
  }
  if(!first||!out.length) return null;
  first.open=1; first.eyebrow="Pre-game \u00b7 "+(P.city||P.venue||"");   /* (the show's title is on its first card: where, which round) */
  lead(first,"pre-"+id);
  (P.game||[]).forEach(function(s){ if(out.indexOf(s)<0&&s.tag!=="THE PLACE"&&s.tag!=="THE CROWD"&&!(stops.length&&s.tag==="THE TRACK")&&(P.head||[]).indexOf(s)<0) add(s); });   /* (a card of the day this plan does not know comes before the stakes) */
  var kI=out.indexOf(P.K); if(kI>=0&&kI<out.length-1&&id!=="title"){ out.splice(kI,1); out.push(P.K); }
  if(id==="title"&&out.indexOf(P.K)<0) out.push(P.K);
  /* the ending: the gate (the corner again for the lap's format: the riders will be there in a minute) */
  LAST.pre={ fmt:id, why:F[id]&&F[id].why||"", first:first.tag||"", corner:stopSeg&&stopSeg.sec?{ name:stopSeg.big, from:stopSeg.sec.from, to:stopSeg.sec.to, type:stopSeg.sec.type }:null, key:key };
  if(id==="track"&&stopSeg&&stopSeg.sec){ var M=mem(); M.corner={ k:(G.year||"")+"|"+(G.sid||G.series||"")+"|"+(P.ri|0), name:stopSeg.big, from:stopSeg.sec.from, to:stopSeg.sec.to }; memSave(M); }
  /* the length: 4:30 to 5:30; the spare cards (more men to watch, more of the lap) come in before the stakes when the talk of the cards above ran out early */
  out.len={ min:270000, max:330000 }; out.spare=(P.spare||[]).filter(function(s){ return out.indexOf(s)<0; }); out.spare.forEach(function(s){ s.opt=1; s.spare=1; }); out.spareAt=P.K;
  out.fmt=id; return out;
}

/* ---------------- 2. THE POST-GAME ---------------- */
function homeOf(G,Kp,P){ var R=Kp.R, out=[]; (G.humans||[]).forEach(function(h){ for(var s=0;s<R.r.length;s++) if(R.r[s]&&R.r[s].id===h){ out.push({ id:h, s:s }); return; } }); return out; }
function postFacts(G,Kp,PL){
  var f={}, RF={}; try{ RF=MX.RaceShow&&MX.RaceShow.facts?MX.RaceShow.facts(G,Kp):{}; }catch(e){ RF={}; }
  var rows=Kp.rows||[], fin=rows.filter(function(r){ return !r.dnf; }); f.rf=RF; f.fin=fin;
  f.margin=fin.length>1&&fin[1].laps===fin[0].laps?(fin[1].t-fin[0].t)/1000:null;
  var bf=null; PL.forEach(function(m){ if(m.k==="fall"&&((m.place|0)<=3||m.out&&(m.place|0)<=8)&&(!bf||m.rank>bf.rank)) bf=m; }); f.fall=bf;
  var un=null; PL.forEach(function(m){ if((m.k==="battle"||m.k==="near"||m.k==="pass"||m.k==="lead")&&!m.seen&&(m.place|0)>=1&&(m.place|0)<=6&&m.rank>=40&&(!un||m.rank>un.rank)) un=m; }); f.unseen=un;
  f.three=fin.length>=3?[fin[0].s,fin[1].s,fin[2].s]:null;
  f.home=homeOf(G,Kp);
  return f;
}
function postCands(f,PL){
  var c=[{ id:"order", s:1.5 },{ id:"flag", s:2+(f.margin!=null&&f.margin<1?4:0)+(f.rf.lastPass?2.5:0) }];
  if(f.three){ var nOk=f.three.filter(function(s){ return PL.some(function(m){ return m.a===s&&m.k!=="form"; }); }).length; if(nOk>=2) c.push({ id:"three", s:2.5+(nOk===3?0.5:0) }); }
  if(f.fall) c.push({ id:"fall", s:5+((f.fall.place|0)===1?2:0) });
  if(f.unseen) c.push({ id:"unseen", s:3.5+Math.min(2,f.unseen.rank/60) });
  if(f.home.length){ var hm=PL.filter(function(m){ return f.home.some(function(h){ return m.a===h.s||m.d===h.s; }); }); if(hm.length>=2) c.push({ id:"home", s:3+(f.rf.youTop?2:0)+(f.rf.youUp?1.5:0) }); }
  if(f.rf.wire) c.push({ id:"wire", s:4.5 });
  if(f.rf.back) c.push({ id:"back", s:5.5 });
  return c;
}
/* the corner of the pre-game's lap (format "track"): the plays of the race that happened there */
function cornerPlays(G,Kp,PL,taken){
  var M=mem(), c=M.corner, key=(G.year||"")+"|"+(G.sid||G.series||"")+"|"+(Kp.ri|0), PV=MX.PreShowView, T0=MX.Time; if(!c||c.k!==key||!PV||!PV.ph||!T0) return null;
  var p0=null, p1=null; try{ p0=PV.ph(c.from-30); p1=PV.ph(c.to+15); }catch(e){ p0=null; } if(p0==null||p1==null) return null;
  var out=PL.filter(function(m){ if(m.k!=="pass"&&m.k!=="lead"&&m.k!=="fall"&&m.k!=="battle") return false; var pr=null; try{ pr=T0.progressAt(Kp.R,m.a,m.tm); }catch(e){ pr=null; } if(pr==null) return false; var f=pr-Math.floor(pr); return p1>=p0?f>=p0&&f<=p1:(f>=p0||f<=p1); });
  out.sort(function(a,b){ return b.rank-a.rank; }); var pick=[]; out.forEach(function(m){ if(pick.length<2&&spaced(taken.concat(pick),m)) pick.push(m); });
  return pick.length?{ name:c.name, L:pick.sort(byTime) }:null;
}
/* the person at home: his best moment and the one to forget (a fall, or the pass that took his place) */
function homePlays(G,Kp,PL,f,taken){
  var out=[];
  f.home.forEach(function(h){
    var best=null, worst=null;
    PL.forEach(function(m){ if(m.k==="form"||m.k==="win"&&!m.first) return; if(m.a===h.s&&m.k!=="fall"&&(!best||m.rank>best.rank)) best=m; });
    PL.forEach(function(m){ if(m===best) return; var bad=m.k==="fall"&&m.a===h.s||((m.k==="pass"||m.k==="lead")&&m.d===h.s); if(bad&&(!worst||(m.k==="fall"?m.rank+40:m.rank)>(worst.k==="fall"?worst.rank+40:worst.rank))) worst=m; });
    if(best) out.push({ h:h, m:best, best:1 }); if(worst) out.push({ h:h, m:worst, best:0 });
  });
  return out;
}
function post(G,P,info){
  if(!P||!P.Kp||!P.Kp.R) return null; words(); info=info||{};
  var Kp=P.Kp, PL=pool(G,Kp,P.ms), f=postFacts(G,Kp,PL), key=(Kp.key||"")+"|"+(Kp.ri|0)+"|post", pc=postCands(f,PL), pr=(mem().pre||[]).slice(-1)[0];
  if(pr&&pr.f==="home"&&String(pr.k).split("|")[2]===String(Kp.ri|0)) pc.forEach(function(c){ if(c.id==="home") c.s-=3; });   /* (the round began with "your rider": its post-game opens another way; the home block is in every post-game all the same) */
  var ch=choose("post",pc,key,key); if(!ch) return null;
  var id=ch.id, R=Kp.R, out=[], taken=[], label=info.label||Kp.label||"The race", where=info.where||"";
  var fm=null; PL.forEach(function(m){ if(!fm&&(m.k==="finish"||m.first)) fm=m; });
  var nears=PL.filter(function(m){ return m.k==="near"&&m.gap!=null&&m.gap<0.5&&(m.place|0)<=9; }).sort(function(a,b){ return a.gap-b.gap; }).slice(0,2);
  var hsm=null; PL.forEach(function(m){ if(m.k==="holeshot"&&!hsm) hsm=m; });
  var ll=null; PL.forEach(function(m){ if(m.k==="lastlap"&&!ll) ll=m; });
  function take(m){ if(m&&taken.indexOf(m)<0) taken.push(m); return m; }
  /* the plays with a place of their own (the finish, the close finishes, the format's own play) are never the home block's: no play is shown twice */
  var own=[fm].concat(nears); if(id==="fall"&&f.fall) own.push(f.fall); if(id==="unseen"&&f.unseen) own.push(f.unseen);
  var home=homePlays(G,Kp,PL.filter(function(m){ return own.indexOf(m)<0&&!(m.k==="win"&&fm&&Math.abs(m.tm-fm.tm)<6000&&m.a===fm.a); }),f,taken); home.forEach(function(x){ take(x.m); });
  if(fm) take(fm); nears.forEach(take);
  var corner=cornerPlays(G,Kp,PL,taken); if(corner) corner.L.forEach(take);
  var winS=f.fin.length?f.fin[0].s:-1;
  /* the plays of the body of the show: about ten of the race's own, the smaller ones when the big ones run out */
  var want=12-taken.length+(home.length?1:0); if(want<6) want=6;
  var body=[];
  if(id==="fall"&&f.fall){ take(f.fall); }
  if(id==="unseen"&&f.unseen){ take(f.unseen); }
  if(hsm&&id!=="three") take(hsm);
  if(ll&&(id==="flag"||id==="wire")) take(ll);
  if(id==="three"&&f.three){ f.three.forEach(function(s){ var mine=PL.filter(function(m){ return (m.a===s||m.k==="lead"&&m.a===s)&&m.k!=="form"&&m.k!=="win"&&taken.indexOf(m)<0; }).sort(function(a,b){ return b.rank-a.rank; }), n=0; mine.forEach(function(m){ if(n<(s===winS?3:2)&&spaced(taken,m)){ take(m); n++; } }); }); }
  if(id==="back"&&winS>=0){ PL.filter(function(m){ return (m.k==="pass"||m.k==="lead")&&m.a===winS; }).sort(function(a,b){ return b.rank-a.rank; }).slice(0,5).forEach(function(m){ if(spaced(taken,m)) take(m); }); }
  if(id==="wire"&&winS>=0){ PL.filter(function(m){ return (m.k==="pass"||m.k==="battle")&&m.a!==winS&&(m.place|0)<=5; }).sort(function(a,b){ return b.rank-a.rank; }).slice(0,4).forEach(function(m){ if(spaced(taken,m)) take(m); }); }
  /* the smaller plays (a pass further down, a fight) are in the running order in their place, each one that may go (opt): the show keeps them while it stays under its length (show-ui.js) */
  var nWant=Math.max(0,want-(taken.length-(fm?1:0)-nears.length-(corner?corner.L.length:0)-home.length)), more=choosePlays(PL,nWant+8,taken), optM=more.slice(nWant); more.forEach(take);
  var spare=choosePlays(PL,4,taken,{ fall:2, pass:4, lead:2, battle:2, holeshot:0, lastlap:0, near:1, finish:0, win:0 });   /* (for a show that still comes out short: more plays of this race, never one twice) */
  var inHome=home.map(function(x){ return x.m; }), inCorner=corner?corner.L:[];
  body=taken.filter(function(m){ return m!==fm&&nears.indexOf(m)<0&&inHome.indexOf(m)<0&&inCorner.indexOf(m)<0; });
  var cs=function(m,o){ var sg=clipOf(G,Kp,m,o); if(optM.indexOf(m)>=0&&!sg.title) sg.opt=1; return sg; };
  var winId=winS>=0&&R.r[winS]?R.r[winS].id:null, c0=G.cal&&G.cal[Kp.ri]||{}, ttl={ big:label, small:(c0.city||c0.venue||"")+(winId?" \u00b7 "+nm(G,winId)+" wins":"") };
  /* the cards of the show */
  var res=P.res, pts=P.pts, wrap=P.wrap, nxt=P.nxt, cv=P.cv||[], slot0=P.slot?{ k:"slot", slot:"interview", ms:0, min:0, max:150000, tag:"INTERVIEW", part:0, more:true }:null, slot1=P.slot?{ k:"slot", slot:"interview", ms:0, min:0, max:150000, tag:"INTERVIEW", part:1 }:null;
  var cv0=cv[0]?P.cseg(cv[0]):null, cv1=cv[1]?P.cseg(cv[1]):null;
  var homeSegs=[]; home.forEach(function(x,j){ var o={ home:1, opt:0 }; if(j===0||home[j-1].h!==x.h) o.title={ big:"Your race", small:nm(G,x.h.id) }; if(o.title) o.noOpen=1; var t=openTurns(x.best?"youbest":"youworst"); if(t.length) o.pre=t; homeSegs.push(cs(x.m,o)); });
  var cornerSegs=corner?corner.L.map(function(m,j){ return cs(m,j?{}:{ title:{ big:corner.name, small:"Where we said it would be won" }, noOpen:1, corner:1 }); }):[];
  var finSegs=[]; nears.slice().sort(byTime).forEach(function(m){ finSegs.push(cs(m)); }); if(fm) finSegs.push(cs(fm,{ last:1 }));
  function put(s){ if(s) out.push(s); }
  function putAll(a){ (a||[]).forEach(put); }
  var inOrder=body.slice().sort(byTime);
  /* the running orders: each its own opening, its own place for the interview (slot0: the winner, slot1: the others) and its own ending */
  var rev=function(L){ return L.slice().reverse(); }, mapC=function(L){ return L.map(function(m){ return cs(m); }); };
  switch(id){
    case "order":   /* the race as it happened; the interview after the result; it ends on the season */
      putAll(mapC(inOrder)); putAll(cornerSegs); putAll(finSegs); put(res); put(slot0); putAll(homeSegs); put(cv0); put(pts); put(slot1); put(cv1); put(wrap); break;
    case "flag":   /* the finish first, the winner's interview at once, then the race backwards to the start; it ends on the talk */
      putAll(rev(finSegs)); put(slot0); putAll(mapC(rev(inOrder))); putAll(cornerSegs); put(res); putAll(homeSegs); put(pts); put(slot1); put(wrap); put(cv0); put(cv1); break;
    case "three": var pod=f.three.slice().reverse(), rest3=inOrder.filter(function(m){ return f.three.indexOf(m.a)<0; });   /* third, second, the winner; the interviews after the three; it ends on the points */
      putAll(mapC(rest3.filter(function(m){ return m.tm<(inOrder[Math.floor(inOrder.length/2)]||{tm:0}).tm; })));
      pod.forEach(function(s,j){ inOrder.filter(function(m){ return m.a===s; }).forEach(function(m,q){ put(cs(m,q?{}:{ title:{ big:j===2?"The winner":(j===0?"Third":"Second"), small:nm(G,R.r[s].id) }, noOpen:1 })); }); if(s===winS) putAll(finSegs); });
      putAll(mapC(rest3.filter(function(m){ return m.tm>=(inOrder[Math.floor(inOrder.length/2)]||{tm:0}).tm; }))); put(slot0); putAll(cornerSegs); put(res); put(cv0); putAll(homeSegs); put(slot1); put(cv1); put(wrap); put(pts); break;
    case "fall": var fl=f.fall;   /* the fall first, then the race before it and after it; the interview late; it ends on the talk about the race */
      put(cs(fl,{ title:{ big:"The fall", small:"That changed "+label }, noOpen:1 })); putAll(mapC(inOrder.filter(function(m){ return m!==fl&&m.tm<fl.tm; }))); putAll(mapC(inOrder.filter(function(m){ return m!==fl&&m.tm>fl.tm; }))); putAll(cornerSegs); putAll(finSegs); put(res); putAll(homeSegs); put(pts); put(slot0); put(slot1); put(wrap); put(cv0); put(cv1); break;
    case "unseen": var un=f.unseen, oth=inOrder.filter(function(m){ return m!==un; }), half=Math.ceil(oth.length/2);   /* the fight nobody saw first; the winner's interview in the middle of the race; it ends on the season */
      put(cs(un,{ title:{ big:"Nobody saw this", small:"The live picture was somewhere else" }, noOpen:1 })); putAll(mapC(oth.slice(0,half))); put(slot0); putAll(mapC(oth.slice(half))); putAll(cornerSegs); putAll(finSegs); put(res); putAll(homeSegs); put(cv0); put(pts); put(slot1); put(cv1); put(wrap); break;
    case "home":   /* the person at home first; the race; it ends on the person at home's own talk */
      putAll(homeSegs); putAll(mapC(inOrder)); putAll(cornerSegs); putAll(finSegs); put(res); put(slot0); put(pts); put(slot1); put(wrap); put(cv0); put(cv1); break;
    case "wire": var fo=null; try{ fo=formOf(G,Kp,taken); }catch(e){ fo=null; }   /* the winner out front first, then the fights behind him; the interview right after the finish; it ends on the points */
      if(fo) put(cs(fo,{ cold:1, title:ttl, noOpen:1 })); putAll(mapC(inOrder)); putAll(finSegs); put(slot0); put(res); put(cv0); putAll(cornerSegs); putAll(homeSegs); put(slot1); put(cv1); put(wrap); put(pts); break;
    case "back":   /* the winner's way through the field; it ends on the winner's interview */
      putAll(mapC(inOrder)); putAll(finSegs); put(res); put(cv0); putAll(homeSegs); putAll(cornerSegs); put(pts); put(cv1); put(wrap); put(slot0); put(slot1); break;
  }
  put(nxt);
  if(!out.length) return null;
  /* the first play carries the show's title (where, who won) unless its format has its own; the first and the last play are the show's most beautiful shots (r3d-show.js hero) */
  var clips=out.filter(function(s){ return s.k==="clip"; }); if(!clips.length) return null;
  if(!clips[0].title){ clips[0].title=ttl; } if(id!=="order"&&id!=="three") clips[0].noOpen=1;
  clips[0].hero=1; clips[clips.length-1].hero=1;
  var ot=openTurns("post-"+id); if(ot.length) out.unshift({ k:"title", ms:6000, min:3000, tag:MX.ShowFormats.name(id).toUpperCase(), big:label, small:where, eyebrow:"Highlights", ids:winId?[winId]:[], talk:ot, act:1, rs:1, fmtOpen:1 });   /* (the format's own opening exchange, once it is recorded: a card of its own before the first play) */
  if(corner&&cornerSegs.length){ var ct=openTurns("corner"); if(ct.length){ var ci=out.indexOf(cornerSegs[0]); if(ci>=0) out.splice(ci,0,{ k:"title", ms:6000, min:3000, tag:"THE CORNER", big:corner.name, small:"From the pre-game", eyebrow:where, ids:[], talk:ct, act:1, rs:1 }); } }
  /* the length: 4:30 to 5:30 (the interview counts); the spare plays come in before the result when the show is short, a card that can go goes when it is long */
  out.len={ min:270000, max:330000 };
  out.spare=spare.sort(byTime).map(function(m){ return cs(m,{ opt:1, spare:1 }); }); out.spareAt=out.indexOf(res)>=0?res:(out.indexOf(pts)>=0?pts:null);
  out.forEach(function(s){ if(s===cv1||s===slot1) s.opt=1; });
  LAST.post={ fmt:id, key:key, plays:clips.length, home:homeSegs.length, corner:cornerSegs.length };
  out.fmt=id; return out;
}
/* the winner riding out front, at a time no other play of the show uses (the cold open of a race he led from the start) */
function formOf(G,Kp,taken){ var rows=Kp.rows||[], R=Kp.R; if(!rows.length) return null; var w=rows[0], endT=Kp.endT||w.t, fr=[0.5,0.62,0.38,0.7], i, tf, ok, j;
  for(i=0;i<fr.length;i++){ tf=Math.round(endT*fr[i]); ok=tf>9000&&tf<endT-9000; for(j=0;ok&&j<taken.length;j++) if(Math.abs(taken[j].tm-tf)<6500) ok=false; if(ok){ var lap=1; try{ lap=Math.floor(MX.Time.progressAt(R,w.s,tf))+1; }catch(e){} return { k:"form", t0:tf-2600, t1:tf+2600, tm:tf, a:w.s, d:-1, place:1, gap:null, lap:lap, why:"riding to the win", score:0, rank:0, cold:1 }; } }
  return null; }

/* ---------------- 3. THE SHOWS BETWEEN TWO RACES: 60 to 120 s, never in the order of the last one ---------------- */
function short(G,segs,kind,info){
  if(!segs||!segs.length) return segs; info=info||{};
  var M=mem(), list=kind==="pre"?"spre":"spost", L=M[list]||[], key=(G.year||"")+"|"+(G.ri|0)+"|"+(G.round?G.round.cur|0:0)+"|"+(info.label||"")+"|"+kind, lastE=L.length?L[L.length-1]:null;
  segs.len={ min:60000, max:120000 };
  if(kind!=="post"){ LAST.spre={ key:key };
    /* a show before a race that comes out short gets more plays of the races of today on this track (the latest race first; never a play it shows already) */
    try{ var DY=MX.Show.day?MX.Show.day(G):[], sp=[], seen0=[]; segs.forEach(function(s){ if(s.k==="clip"&&s.m) seen0.push(s.m); });
      DY.slice().reverse().forEach(function(Kd){ if(sp.length>=3||!Kd||!Kd.R) return; var P0=pool(G,Kd), tk=P0.filter(function(m){ return seen0.some(function(x){ return x.k===m.k&&Math.abs(x.tm-m.tm)<50&&x.a===m.a; }); });
        choosePlays(P0,3-sp.length,tk,{ fall:1, pass:2, lead:1, battle:1, holeshot:0, lastlap:0, near:1, finish:0, win:0 }).sort(byTime).forEach(function(m){ sp.push(clipOf(G,Kd,m,{ opt:1, spare:1, tag:Kd.label||TAG[m.k]||"" })); }); });
      if(sp.length){ segs.spare=sp; segs.spareAt=segs[segs.length-1]; } }catch(e){}
    return segs; }
  var clips=[], i; for(i=0;i<segs.length;i++){ if(segs[i].k==="clip") clips.push(segs[i]); }
  /* the spare plays of this race (a show that comes out short gets more of its own race before the result, never one twice) */
  var Kp=null; try{ Kp=MX.Show.last(); }catch(e){ Kp=null; }
  if(Kp&&Kp.R){ var PL=pool(G,Kp,info.ms), taken=PL.filter(function(m){ return clips.some(function(s){ return s.m&&s.m.k===m.k&&Math.abs(s.m.tm-m.tm)<50&&s.m.a===m.a; }); });
    segs.spare=choosePlays(PL,4,taken,{ fall:2, pass:4, lead:2, battle:2, holeshot:1, lastlap:0, near:1, finish:0, win:0 }).sort(byTime).map(function(m){ return clipOf(G,Kp,m,{ opt:1, spare:1 }); });
    for(i=0;i<segs.length;i++) if(segs[i].tag==="THE RESULT"||segs[i].k==="points"||segs[i].k==="next"){ segs.spareAt=segs[i]; break; } }
  if(clips.length<3) return segs;
  var fins=clips.filter(function(s){ return s.last||s.m&&(s.m.k==="finish"||s.m.k==="near"); }), rest=clips.filter(function(s){ return fins.indexOf(s)<0; });
  var ways=["order","flag","win"], prev=lastE&&lastE.k!==key?lastE.f:null, w;
  if(lastE&&lastE.k===key) w=lastE.f; else { var ok=ways.filter(function(x){ return x!==prev; }); w=ok[hs(key)%ok.length]; L=L.filter(function(x){ return x.k!==key; }); L.push({ f:w, k:key }); if(L.length>12) L=L.slice(-12); M[list]=L; memSave(M); }
  var body=null; if(w==="flag") body=fins.slice().reverse().concat(rest.slice().reverse()); else if(w==="win"){ var wc=rest.filter(function(s){ return s.m&&s.m.k==="form"; }); body=wc.concat(fins.slice(-1)).concat(rest.filter(function(s){ return wc.indexOf(s)<0; })).concat(fins.slice(0,-1)); } else body=null;
  if(body){ var t0=clips[0].title; clips.forEach(function(s){ if(s!==body[0]) s.title=null; }); body[0].title=t0||body[0].title; var j=0, out=[]; segs.forEach(function(s){ if(s.k==="clip") out.push(body[j++]); else out.push(s); }); segs.length=0; out.forEach(function(s){ segs.push(s); }); }
  LAST.spost={ key:key, fmt:w };
  return segs;
}

MX.ShowFormats={ spot:spotTalk, pre:pre, post:post, short:short, shots:shots, wall:wall, choose:choose, OPEN:OPEN, MORE:MORE, words:words, last:function(kind){ return LAST[kind]||null; }, mem:mem,
  name:function(id){ return { arrival:"The arrival", track:"The track first", rivals:"Two rivals", title:"Title day", comeback:"The comeback", home:"Your rider", form:"The man in form", order:"The race in order", flag:"From the flag back", three:"Three men, three races", fall:"The fall", unseen:"The battle nobody saw", wire:"Out front", back:"From the back" }[id]||""; } };
if(typeof module!=="undefined"&&module.exports) module.exports=MX.ShowFormats;
})(typeof window!=="undefined"?window:typeof globalThis!=="undefined"?globalThis:this);
