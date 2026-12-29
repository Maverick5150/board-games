/* MOTOCROSS WAR - THE LONG SHOWS (MXWar.RaceShow; 2026-12-28). ES5 (the Fire TV WebView). Nothing of the race is written and no random draw is made (G.rs is never touched).
   The owner: "the pregame show should be about 5 minutes long, and the postgame show should also be around 5 minutes long ... both Adam and Eric talking about the race,
   and the interview should be like 30 seconds long and to a minute" (highlights, close finishes the camera missed, interviews in between, smooth cuts, different every race).
     pre(G, segs, info)    show-talk.js: the pre-game of a round as a programme: the place, a lap of the track from the air with its hard spots (Eric on each), the season, the men to watch
                           (each in his own picture), the bikes, the fans, the qualifying, the picks, the rivals, the stakes; the order of the parts changes from round to round
     post(G, segs, info)   show-talk.js: the post-game after a round's last race: the highlights in two halves with the start again from another camera between them, the result, the
                           winner's interview, a conversation of the two men when the race gave one (the recorded pairs), the second man's interview, the points, the wrap
     seg(V, G, api, sg, el, kind, rl) -> true when this file puts the pictures of the segment on (show-ui.js asks as each segment goes on; rl: the reel has the screen)
     reel(G, kind, sg, used) show-ui.js THE REEL: the play under a card of this show (a man through the hard spot of a stop, the talk's moment, the man a sentence names) or null
     reelOn(sg)            show-ui.js: the reel has taken the screen of this card (the card's own pictures stop)
     line(line)            booth.js, as a show's line starts: the man it names is the reel's next play (on a card of the show's own pictures: his picture, the fans, the bikes)
     off(V)                the show is over or skipped: the pictures, the timer and the interview parts end
   Every sentence is a recorded line that announce.js chooses (showTurns): this file says WHAT is talked about and WHAT is shown, never the words, and a turn with nothing true
   to say is dropped. The conversations of tonight's recordings (CONV) are said only when every one of their lines has its clip. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.RaceShow) return;
function hs(s){ var h=2166136261; s=String(s); for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h; }
function T(a){ var o=[]; (a||[]).forEach(function(x){ if(x) o.push(typeof x==="string"?{sub:x}:x); }); return o; }
function act(tag,big,small,cam,talk,o){ var s={ k:"spot", ms:9000, min:4000, tag:tag, big:big, small:small||"", ids:[], cam:cam, talk:T(talk), act:1, rs:1 }; if(o) for(var k in o) s[k]=o[k]; return s; }
var MEMK="mxw_rshow1";
function mem(){ try{ var s=g.localStorage&&g.localStorage.getItem(MEMK), o=s?JSON.parse(s):null; if(o&&o.v===1){ o.pat=o.pat||[]; o.conv=o.conv||[]; return o; } }catch(e){} return { v:1, pat:[], conv:[] }; }
function memSave(o){ try{ if(g.localStorage) g.localStorage.setItem(MEMK,JSON.stringify(o)); }catch(e){} }

/* ---------------- tonight's conversations (the lead's words; recorded as "C|text" for Adam and "A|text" for Eric) ----------------
   A conversation is said when its race fact holds, in this order of importance, at most two in a show and never the same one again in the next four shows;
   it is said up to the first line that has no recording (two lines at least). */
var CONV=[
  { g:"close", L:[["C","What a finish! He could hear the second man all the way to the flag."],["A","And the winner never let up. One slip in the last corners and that win is gone."],["C","So was that nerve, Eric, or just speed?"],["A","Both. Anybody can be fast. Staying smooth with a man on your rear fender is the hard part."]] },
  { g:"wire", L:[["C","He led every lap. His back wheel is all they ever saw of him."],["A","That's the hardest way to win, Adam. No one to chase, no one to follow, just you and the clock."],["C","And the whole field knows it from the first turn."],["A","Right. Get out front clean, and the race is half won."]] },
  { g:"back", L:[["C","He was stuck in the pack after the first lap, and he still won. How?"],["A","Patience. He passed one man at a time and never forced it."],["C","That takes a lot of nerve in a pack that tight."],["A","It does. And legs. Everybody else was getting tired by then, and he wasn't."]] },
  { g:"youup", L:[["C","Our rider from the couch hit the ground and got right back on."],["A","That's what you want to see. Most races are over right there. Not this one."],["C","Is the bike okay after a fall like that?"],["A","If it starts and the bars are straight, you go. No questions."]] },
  { g:"youtop", L:[["C","Our rider from the couch finished in the top five! That's a real result."],["A","It is. In a field this deep, every spot is earned. Nobody gives you anything."],["C","And it never looked like luck."],["A","Not once. That was real racing, corner after corner."]] },
  { g:"youlow", L:[["C","A tough one for our rider from the couch."],["A","It happens. Get stuck in the pack, and you're riding in everybody else's dirt."],["C","Can that turn around next week?"],["A","Sure. One clean race and it's a different story. You see it all the time."]] },
  { g:"lastpass", L:[["C","A pass on the last lap! That's what I call a statement."],["A","It's now or never, and he picked now. One lap, no second chance."],["C","Was it risky?"],["A","Very. Go in too deep and you both end up on the ground. He judged it just right."]] },
  { g:"out", L:[["C","A rider didn't finish. He went down, and that was the end of his race."],["A","That's the hard side of this sport. One mistake and a whole week of work is over."],["C","We hope he is okay."],["A","Every time. And we hope to see him back on the gate soon."]] }
];
var EVW={ show_conv:[] }, META={ show_conv:{ p:"N", t:"T1", ttl:12 } };
CONV.forEach(function(c){ c.L.forEach(function(l,i){ EVW.show_conv.push(l[0]+"|cv-"+c.g+"-"+i+"|"+l[1]); }); });
var ADDED=false;
function words(){ if(ADDED) return; try{ if(MX.Words&&MX.Words.add){ MX.Words.add(EVW,META); ADDED=true; } }catch(e){} }
words();
function recorded(role,text){ try{ var B=MX.BoothClips; return !!(B&&B.has&&B.has(role,text)); }catch(e){ return false; } }

/* ---------------- the race facts of the conversations ---------------- */
function TM(){ return MX.Time; }
function order(R,t){ var T0=TM(), o=[], p=[], i; for(i=0;i<R.n;i++){ p[i]=T0.progressAt(R,i,t); o.push(i); } o.sort(function(a,b){ return (p[b]-p[a])||(a-b); }); return o; }
function facts(G,Kp){
  var f={}, R=Kp&&Kp.R, T0=TM(); if(!R||!T0||!R.tm) return f;
  var rows=Kp.rows; try{ rows=rows||T0.standings(R); }catch(e){ return f; } if(!rows||!rows.length) return f;
  var w=rows[0], s2=rows[1], tm=R.tm, n=rows.length, hum={}, i, k;
  (G.humans||[]).forEach(function(h){ hum[h]=1; });
  f.winner=w.s; f.close=!!(s2&&!w.dnf&&s2.laps===w.laps&&(s2.t-w.t)<1500);
  var laps=w.laps|0; f.wire=laps>=2; f.back=false; f.tl=null;
  for(k=1;k<=laps;k++){ var tk=null; try{ tk=T0.timeAt(R,w.s,k); }catch(e){ tk=null; } if(tk==null||!(tk>0)){ f.wire=false; continue; } var o=order(R,tk-20), pl=o.indexOf(w.s)+1; if(pl!==1) f.wire=false; if(k===1&&pl>=8) f.back=true; if(k===laps-1) f.tl=tk; }
  if(tm.hs>=0&&tm.hs!==w.s) f.wire=false;   /* (2026-12-29: somebody else was first into turn one: the show has just shown how the winner went by him; "his back wheel is all they ever saw of him" is not true then) */
  var hsx=-1; for(i=0;i<R.n;i++) if(R.r[i]&&hum[R.r[i].id]){ hsx=i; break; }
  if(hsx>=0){ var Rm=tm.r[hsx], row=null; for(i=0;i<rows.length;i++) if(rows[i].s===hsx){ row=rows[i]; row.place=i+1; break; }
    f.you=hsx; f.youUp=!!(Rm&&Rm.hold&&Rm.hold.some(function(h){ return !(Rm.dnf&&Rm.dnf.why==="crash"&&Rm.dnf.t<=h[1]+50); }));
    if(row){ f.youTop=!row.dnf&&row.place<=5; f.youPod=!row.dnf&&row.place<=3; f.youLow=row.dnf||row.place>n*2/3; } }
  var M=Kp.moments||[]; f.lastPass=null; if(f.tl!=null) M.forEach(function(m){ if((m.k==="pass"||m.k==="lead")&&m.tm>=f.tl&&m.tm<=w.t+300&&(!f.lastPass||m.place<f.lastPass.place)) f.lastPass=m; });
  f.out=null; for(i=0;i<R.n;i++){ var r=tm.r[i]; if(r&&r.dnf&&r.dnf.why==="crash"){ f.out=i; break; } }
  f.fall=null; M.forEach(function(m){ if(m.k==="fall"&&m.out&&!f.fall) f.fall=m; });
  return f;
}
/* the conversations this race can have (in the lead's order), each with the moment its pictures show */
function convs(G,Kp){
  var f=facts(G,Kp), M=Kp&&Kp.moments||[], out=[], used={}, Mm=mem();
  Mm.conv.slice(-4).forEach(function(a){ (a||[]).forEach(function(x){ used[x]=1; }); });
  function mOf(fn){ for(var i=M.length-1;i>=0;i--) if(fn(M[i])) return M[i]; return null; }
  var want={ close:f.close, wire:f.wire, back:f.back&&!f.wire, youup:f.youUp, youtop:f.youTop&&!f.youPod, youlow:f.youLow&&!f.youTop, lastpass:!!f.lastPass, out:f.out!=null };
  CONV.forEach(function(c){ if(!want[c.g]||used[c.g]||out.length>=2) return;
    var n=0; for(var i=0;i<c.L.length;i++){ if(!recorded(c.L[i][0],c.L[i][1])) break; n++; } if(n<2) return;
    var m=null; if(c.g==="close"||c.g==="wire"||c.g==="back") m=mOf(function(x){ return x.a===f.winner&&(x.k==="pass"||x.k==="lead"||x.k==="holeshot"); })||mOf(function(x){ return x.k==="finish"||x.k==="win"; });
    else if(c.g==="youup") m=mOf(function(x){ return x.k==="fall"&&x.a===f.you; }); else if(c.g==="youtop"||c.g==="youlow") m=mOf(function(x){ return x.a===f.you||x.d===f.you; });
    else if(c.g==="lastpass") m=f.lastPass; else if(c.g==="out") m=f.fall||mOf(function(x){ return x.k==="fall"&&x.a===f.out; });
    out.push({ g:c.g, n:n, m:m, L:c.L.slice(0,n) }); });
  return out;
}

/* ---------------- the track: the hard spots the lap from the air stops at (the 3D view publishes them: r3d-preshow.js MXWar.PreShowView) ---------------- */
var SECN={ whoops:"The whoops", rhythm:"The rhythm section", triple:"The triple", tabletop:"The tabletop", "big-jump":"The big jump", sand:"The sand", berm:"The berm", start:"The start", finish:"The finish line" };
function typeOf(f){ var nm=String(f.name||""); if(f.k==="whoops") return "whoops"; if(f.k==="rhythm") return "rhythm"; if(f.k==="sand") return "sand";
  if(f.k==="jump"){ if(/triple/i.test(nm)) return "triple"; if(f.table) return "tabletop"; if(f.big) return "big-jump"; } return null; }
/* the hills of the real outdoor places that have a name (places.js: at = the share of the lap where the leader reaches it) */
var HILL={ bc_henry:"Henry Hill", rb_leap:"LaRocco's Leap", wa_hill:"Horsepower Hill", sc_mount:"Mount Martin", gh_helen:"Mount Saint Helen" };
function placeFacts(G,venue){ var Pl=MX.Places, key=null; try{ key=Pl&&Pl.forVenue(venue); }catch(e){ key=null; } if(!key) return []; try{ return (Pl.facts(key,G.year)||[]).slice(); }catch(e){ return []; } }
function spotT(type,ri,year){ try{ var F=MX.ShowFormats; return F&&F.spot?F.spot(type,ri,year):[]; }catch(e){ return []; } }
function stops(max,hills){
  var P=MX.PreShowView, F=null; try{ F=P&&P.feats?P.feats():null; }catch(e){ F=null; } if(!F||!F.list||!F.L) return [];
  var out=[], seen={}; F.list.forEach(function(f){ var ty=typeOf(f); if(!ty||seen[ty]) return; seen[ty]=1; var nm=String(f.name||"")||SECN[ty]; if(/^the (double|step-up|rollers)$/i.test(nm)) nm=SECN[ty]; out.push({ type:ty, name:nm, s0:f.from-34, from:f.from, to:f.to }); });
  if(F.berm!=null&&!seen.berm) out.push({ type:"berm", name:SECN.berm, s0:F.berm-38, from:F.berm-6, to:F.berm+6 });
  if(!out.some(function(x){ return x.from>F.L-150; })) out.push({ type:"finish", name:SECN.finish, s0:F.L-110, from:F.L-60, to:F.L });   /* (the last stop of the lap: the finish line jump in front of the crowd) */
  (hills||[]).forEach(function(h){ var s=((h.at[0]+h.at[1])/2)*F.L; out=out.filter(function(x){ return Math.abs(x.from-s)>90; }); out.push({ type:"hill", name:h.name, s0:s-30, from:s, to:s+40, fact:h.id }); });
  var two={}; if(out.length<6) F.list.forEach(function(f){ var ty=typeOf(f); if(!ty||two[ty]||out.length>=6) return; if(out.some(function(x){ return Math.abs(x.from-f.from)<220; })) return; two[ty]=1; out.push({ type:ty, name:"Another "+SECN[ty].replace(/^The /,""), s0:f.from-34, from:f.from, to:f.to }); });   /* (a short list of hard spots: a second one of a kind far from the first; a stop with nothing left to say about it is skipped) */
  out.sort(function(a,b){ return a.from-b.from; }); max=max||8;
  while(out.length>max){ var j=out.length-1; while(j>=0&&out[j].fact) j--; if(j<0) break; out.splice(j,1); }
  return out;
}

/* ---------------- 1. the pre-game ---------------- */
var PATS=[["L","S","W","B","Q","J","R","F"],["S","L","W","F","Q","R","J","B"],["L","W","S","B","J","Q","R","F"],["S","W","L","F","R","Q","J","B"]];
function pre(G,segs,info){
  info=info||{}; words();
  var ri=info.ri|0, c=G.cal&&G.cal[ri]||{}, city=c.city||c.venue||"", venue=info.venue||c.venue||city, seed=(G.year||"")+"|"+ri+"|"+(G.sid||G.series||"")+"|rs";
  var ti=-1, ie=-1, g0=-1, i; for(i=0;i<segs.length;i++){ if(ti<0&&segs[i].k==="title"&&segs[i].ph==="game") ti=i; if(g0<0&&segs[i].ph==="game") g0=i; if(segs[i].endGame) ie=i; }
  if(ti<0&&info.flown&&g0>=0) ti=g0-1;   /* (outdoors the flight over the place opened the day: no title card, the show starts with its first card) */
  else if(ti<0) return false;
  if(ie<=ti) return false;
  PREF={ flown:!!info.flown }; if(ti>=0&&segs[ti].k==="title"&&segs[ti].ph==="game") segs[ti].ms=Math.min(+segs[ti].ms||6000,3500);   /* (the title is the opener: the welcome follows at once, never six quiet seconds when its own line was heard lately) */
  var head=segs.slice(0,ti+1), game=segs.slice(ti+1,ie+1), rest=segs.slice(ie+1), byTag={}, riders=[], shown={};
  game.forEach(function(s){ s.endGame=false; s.rs=1; byTag[s.tag]=s; if(s.cam==="rider"&&s.ids&&s.ids[0]){ riders.push(s); shown[s.ids[0]]=1; } });
  var race=info.race||G.race, inRace={}; if(race&&race.r) race.r.forEach(function(p){ inRace[p.id]=1; });
  /* P: the place (the welcome, then what this place has seen) */
  var P=byTag["THE PLACE"]||act("THE PLACE",venue||"The track",city,"venue",[]); P.cam="venue"; P.scene=P.scene||"high";
  var pf=placeFacts(G,c.venue||venue), hills=[], opens=[]; pf.forEach(function(f){ if(f.at&&HILL[f.id]) hills.push({ id:f.id, at:f.at, name:HILL[f.id] }); else if(f.open&&!f.only) opens.push(f); });
  var o1=opens.length?opens[hs(seed+"|pl")%opens.length]:null, pfT=o1?[{ sub:"pfact", id:o1.id, role:"C", alt:{ sub:"pfact", id:o1.id, role:"A" } },{ sub:"pfact", id:o1.id, role:"A", fol:1, np:1 }]:[];
  P.talk=T(["open_c",{sub:"open_a",fol:1},"venue_lastHere","venue_mostHere","venue_countHere","venue_earlierHere","venue_firstHere","venue_newHere"].concat(pfT)); P.min=7000; P.ms=Math.max(P.ms||0,9000); P.act=1; P.rs=1;
  /* L: a lap from the air: one stop at each hard spot, Eric on how it is ridden, Adam leading the way at every other one */
  var L=[], usedT={}, sp=[], st=stops(8,hills.slice(0,1));
  st.forEach(function(x,j){ var tk=[]; if(x.fact){ tk.push({ sub:"pfact", id:x.fact, role:"C", key:1, alt:{ sub:"pfact", id:x.fact, role:"A" } }); tk.push({ sub:"pfact", id:x.fact, role:"A", fol:1, np:1 }); var hl=spotT("hill",ri,G.year); if(hl.length) tk=tk.concat(hl); else tk.push({ sub:"tech", sec:"hill" }); }
    else if(!usedT[x.type]&&(sp=spotT(x.type,ri,G.year)).length){ usedT[x.type]=1; tk=sp.slice(); }   /* (2026-12-29: the two of them talk about this spot) */
    else { if(j%2===0) tk.push({sub:"bridge"}); tk.push({ sub:"tech", sec:x.type, key:1, alt:j%2===0?null:{sub:"bridge"} }); tk.push({sub:"tech",sec:"any"}); }   /* (no word left on how this spot is ridden: the picture of it with its name carries the stop, with one line) */   /* (a stop whose hard spot has no line free is not flown: the card would name it in silence) */
    L.push(act("THE TRACK",x.name,"A lap of "+(venue||city)+" \u00b7 "+(j+1)+" of "+st.length,"venue",tk,{ scene:"lap", sec:x, min:10500, ms:11000, max:24000, ride:1 })); });   /* (ride: a man of the field rides through the spot from the first frame, show-ui.js: never an empty track) */
  /* S: the season (the round-one card "opens the season" carries it) */
  var S=byTag["THE CROWD"]||act("THE SEASON","The story so far","What the season has been","venue",[]); S.cam=S.cam==="crowd"?"venue":S.cam; S.scene=S.scene||"air";
  S.talk=T([{sub:"gstory",role:"C"},{sub:"gstory",role:"A",fol:1},"story_lead","story_second","series_defending","career","series_defendingIn","series_mostTitles","series_nth","series_firstChamp","story_second#2"]); S.min=6000; S.act=1; S.rs=1;
  /* W: the men to watch, each in his own picture: the spot's own line, then Eric on his past */
  var W=[]; riders.forEach(function(s){ var id=s.ids[0], tg=String(s.tag||""), kk=tg==="FASTEST IN QUALIFYING"?"pole":tg==="YOUR RIDER"?"you":"lead", qm=/(\d+)(?:st|nd|rd|th)/.exec(String(s.small||"")), t0={ sub:"pre_"+kk, aId:id, lead:tg==="POINTS LEADER"?"red":"form", qplace:/fastest in qualifying/.test(String(s.small||""))?1:qm?+qm[1]:0 };
    s.talk=T([t0,{ sub:"hist", id:id, alt:{ sub:"pre_"+kk, role:"A", fol:1, aId:id, lead:t0.lead } }]); s.min=7000; s.act=1; s.rs=1; s.ms=Math.max(s.ms||0,8000); W.push(s); });
  var Q=G.ql&&G.ql[ri]; if(Q&&Q.best&&!shown[Q.best]&&inRace[Q.best]&&G.riders[Q.best]){ var qb=act("FASTEST IN QUALIFYING",G.riders[Q.best].name,"Fastest of "+(Q.n||"the")+" riders","rider",[{sub:"pre_pole",aId:Q.best},{sub:"hist",id:Q.best}],{ ids:[Q.best], plate:G.riders[Q.best].plate, min:7000 }); W.push(qb); shown[Q.best]=1; }
  var more=[]; if(race&&race.r) race.r.forEach(function(p){ var R=G.riders[p.id]; if(R&&!shown[p.id]&&!p.human&&R.kind!=="human") more.push({ id:p.id, n:/^\d+$/.test(String(R.plate))?+R.plate:999 }); });
  more.sort(function(a,b){ return a.n-b.n; }); if(more.length>9){ var off=(ri*7)%more.length; more=more.slice(off).concat(more.slice(0,off)); }   /* (another part of the field every round: the history of the same nine men is told by round three) */
  more.slice(0,9).forEach(function(x){ var R=G.riders[x.id]; W.push(act("ONE TO WATCH",R.name,R.bike&&R.bike!=="Privateer"?R.bike:"",'rider',[{ sub:"pre_lead", aId:x.id, lead:"form", any:1, ask:1, alt:{ sub:"bridge" } },{ sub:"hist", id:x.id, any:1 }],{ ids:[x.id], plate:R.plate, min:7000 })); shown[x.id]=1; });
  /* B: the bikes; F: the fans; Q: the qualifying; J: the picks; R: the rivals; K: the stakes */
  var B=[act("THE BIKES","The machines","Built for "+(city||"this track"),"venue",(spotT("bikes",ri,G.year).length?spotT("bikes",ri,G.year):[{sub:"bridge"},{sub:"bike"}]).concat([{sub:"bike"}]),{ min:7000 })];   /* (2026-12-28: riders ride under the talk of the bikes from the first frame: never a bike without its rider on the screen) */
  var F=[act("THE FANS",city||"The crowd","In the stands today","crowd",spotT("fans",ri,G.year).length?spotT("fans",ri,G.year):[{sub:"crowd",role:"C"},{sub:"crowd",role:"A"},{sub:"crowd",role:"C"}],{ min:6500, venue:1 })];
  var J=[], fp=byTag["THE PICKS"], gp=[{sub:"gpicks",role:"C"},{sub:"gpicks",role:"A",fol:1}]; if(fp){ fp.talk=T(gp); fp.act=1; fp.rs=1; fp.min=4000; J.push(fp); }   /* (the people's picks first, then the booth's own) */
  J.push(act("THE PICKS","The picks","Adam and Eric","gate",(fp?[]:gp).concat(["wes_pick","analyst_pick","career#2"]),{ min:3000 }));
  var Rv=[]; if(byTag.RIVALS&&byTag.RIVALS.ids&&byTag.RIVALS.ids.length===2){ var rv=byTag.RIVALS; rv.talk=T([{ sub:"pre_rival", aId:rv.ids[0], dId:rv.ids[1] },{ sub:"pre_rival", role:"A", fol:1, aId:rv.ids[0], dId:rv.ids[1] }]); rv.act=1; rv.rs=1; rv.min=6000; Rv.push(rv); }
  var K=act("THE STAKES",info.label||"The first race","What is at stake","gate",[{sub:"stakes",role:"C"},{sub:"stakes",role:"A",fol:1}],{ min:6500 });
  var K2=act("AT THE GATE",info.label||"The first race","The gate drops soon","gate",[{sub:"go",role:"C"}].concat(spotT("start",ri,G.year).length?spotT("start",ri,G.year):[{sub:"tech",sec:"start"}]).concat([{sub:"title"},{sub:"go",role:"A",fol:1}]),{ min:7000 });   /* (the riders at the gate, live, to the end of the show: show-ui.js keeps the gate's picture) */
  /* 2026-12-28 (show-formats.js): the day's FORMAT puts these parts in its own order (its own opening picture, first sentence and ending); the four old orders are what is left without it */
  var spareC=more.slice(9,15).map(function(x){ var R=G.riders[x.id]; return act("ONE TO WATCH",R.name,R.bike&&R.bike!=="Privateer"?R.bike:"","rider",[{ sub:"pre_lead", aId:x.id, lead:"form", any:1, ask:1, alt:{ sub:"bridge" } },{ sub:"hist", id:x.id, any:1 }],{ ids:[x.id], plate:R.plate, min:6000 }); });
  var fo=null; try{ fo=MX.ShowFormats&&MX.ShowFormats.pre?MX.ShowFormats.pre(G,{ head:head, P:P, L:L, S:S, W:W, B:B, F:F, J:J, Rv:Rv, K:K, K2:K2, game:game, mk:act, ri:ri, race:race, venue:venue, city:city, flown:!!info.flown, spare:spareC },info):null; }catch(e){ fo=null; }
  var out;
  if(fo&&fo.length){ out=fo; }
  else { var parts={ L:L, S:[S], W:W, B:B, F:F, Q:[], J:J, R:Rv }, Mm=mem(), pi=hs(seed)%PATS.length; if(Mm.pat.length&&Mm.pat[Mm.pat.length-1]===pi) pi=(pi+1)%PATS.length;
  Mm.pat.push(pi); if(Mm.pat.length>6) Mm.pat.shift(); memSave(Mm);
  out=head.concat([P]); PATS[pi].forEach(function(k){ (parts[k]||[]).forEach(function(s){ if(out.indexOf(s)<0) out.push(s); }); });
  game.forEach(function(s){ if(out.indexOf(s)<0&&s.tag!=="THE PLACE"&&s.tag!=="THE CROWD"&&!(L.length&&s.tag==="THE TRACK")) out.push(s); });   /* (a card of the day this plan does not know keeps its place before the stakes) */
  out.push(K); }   /* (no "stay right there" in the middle of it: the race's own title line closes the pre-game, at the gate: K2 is the last card of all) */
  /* the race's own part after the pre-game: the lap from the air was the track's picture, the men of the pre-game are not shown twice */
  rest=rest.filter(function(s){ if(L.length&&s.tag==="THE TRACK"&&s.cam==="venue") return false; if(s.tag==="AT THE GATE"&&!s.talk) return false; if(s.cam==="rider"&&s.ids&&s.ids[0]&&shown[s.ids[0]]) return false; return true; });
  var len=out.len, spr=out.spare, spAt=out.spareAt, fmt=out.fmt;
  out=out.concat(rest); out.push(K2); segs.length=0; out.forEach(function(s){ segs.push(s); });
  if(len){ segs.len=len; segs.spare=spr||[]; segs.spareAt=spAt||null; segs.fmt=fmt; }
  PREF.order=out.concat(spr||[]); PREF.spare=more.slice(15).map(function(x){ return x.id; }); PREF.stops=st;
  return true;
}

/* ---------------- 2. the post-game ---------------- */
function copy(o){ var c={}; for(var k in o) c[k]=o[k]; return c; }
function post(G,segs,info){
  info=info||{}; words(); var Kp=MX.Show&&MX.Show.last&&MX.Show.last(); if(!Kp||!Kp.R) return false;
  var clips=[], pts=null, nxt=null, i; segs.forEach(function(s){ if(s.k==="clip") clips.push(s); else if(s.k==="points") pts=s; else if(s.k==="next") nxt=s; });
  var where=info.where||"", label=info.label||"The race";
  var res={ k:"title", ms:6000, min:5000, tag:"THE RESULT", big:label, small:"How it finished", eyebrow:where, ids:[], talk:T(["winner","rundown_a","rundown_c","transfers_c","transfers_a","moto_c","moto_a"]), act:1, rs:1, roll:"result" };
  var slot=!!info.slot, cv=convs(G,Kp);
  function cseg(c){ var t=c.L.map(function(l,j){ return { sub:"conv", g:c.g, i:j, role:l[0] }; }); return { k:"title", ms:9000, min:6000, tag:"THE TALK", big:label, small:where, eyebrow:"Adam and Eric", ids:[], talk:t, act:1, rs:1, conv:c.g, roll:"conv", rm:c.m }; }
  var ptsS=null; if(pts){ pts.talk=T(["overall_c","overall_a","podium_c","podium_a","fan_best","points_c","points_a","points_you","champ"]); pts.min=4000; pts.act=1; pts.rs=1; ptsS=pts; }
  else if(info.endRound) ptsS={ k:"title", ms:4500, min:2500, tag:"THE ROUND", big:label, small:"The night in the points", eyebrow:where, ids:[], talk:T(["overall_c","overall_a","podium_c","podium_a","fan_best","points_c","points_a","points_you","champ"]), act:1, rs:1 };
  var wrap={ k:"title", ms:4500, min:2500, tag:"THE WRAP", big:"The night in the season", small:"", eyebrow:where, ids:[], talk:T(["pick_good","wrap_story","pick_res","wrap_you","wrap_story#2","wrap_story#3","wrap_you#2"]), act:1, rs:1 };
  /* 2026-12-28 (show-formats.js): the day's FORMAT chooses the plays (ten and more of this race, each once) and their order, the place of the interview and the ending */
  var fo=null; try{ fo=MX.ShowFormats&&MX.ShowFormats.post?MX.ShowFormats.post(G,{ Kp:Kp, ms:info.ms, res:res, pts:ptsS, wrap:wrap, nxt:nxt, cv:cv, cseg:cseg, slot:slot },info):null; }catch(e){ fo=null; }
  if(fo&&fo.length){ segs.length=0; fo.forEach(function(s){ segs.push(s); }); segs.len=fo.len; segs.spare=fo.spare||[]; segs.spareAt=fo.spareAt||null; segs.fmt=fo.fmt; return true; }
  /* (without the formats: the old programme) */
  var fin=clips.length&&clips[clips.length-1].last?clips.pop():null, cold=clips.length&&clips[0].cold?clips.shift():null, hsc=null;
  clips.forEach(function(s){ if(s.m&&s.m.k==="holeshot") hsc=s; });
  var half=Math.max(1,Math.ceil(clips.length/2)), A=clips.slice(0,half), Bq=clips.slice(half), out=[];
  if(cold) out.push(cold); A.forEach(function(s){ out.push(s); });
  Bq.forEach(function(s){ out.push(s); });
  if(fin) out.push(fin);
  if(out.length&&!out[0].title&&segs.length&&segs[0].title) out[0].title=segs[0].title;
  out.push(res);
  if(slot) out.push({ k:"slot", slot:"interview", ms:0, min:0, max:150000, tag:"INTERVIEW", part:0, more:true });
  if(cv[0]) out.push(cseg(cv[0]));
  if(ptsS) out.push(ptsS);
  if(slot) out.push({ k:"slot", slot:"interview", ms:0, min:0, max:150000, tag:"INTERVIEW", part:1 });
  if(cv[1]) out.push(cseg(cv[1]));
  out.push(wrap);
  if(nxt) out.push(nxt);
  segs.length=0; out.forEach(function(s){ segs.push(s); });
  return true;
}

/* ---------------- 3. the pictures that fit the sentences ---------------- */
var D=null, PREF=null;
function seatOf(id){ var r=D&&((D.api&&D.api.race)||(D.G&&D.G.race)); if(!r||!r.r||id==null) return -1; for(var s=0;s<r.r.length;s++) if(r.r[s].id===id) return s; return -1; }
function pen(k){ try{ return MX.Show&&MX.Show.memPen?MX.Show.memPen("pre:"+k,0,"pre"):0; }catch(e){ return 0; } }
/* the B-roll of the place: the scene used least in this show and the last shows */
function outdoors(){ var F=null; try{ F=MX.PreShowView&&MX.PreShowView.feats?MX.PreShowView.feats():null; }catch(e){ F=null; } return !!(F&&F.kind&&F.kind!=="stadium"); }
function bpic(kind){
  var out=outdoors(), L; if(kind==="crowd") L=out?[{k:"venue",scene:"high",v:0,key:"high|0",mk:"fans"},{k:"venue",scene:"high",v:1,key:"high|1",mk:"fans"}]:[{k:"crowd",v:0,key:"crowd|0",mk:"crowd"},{k:"crowd",v:1,key:"crowd|1",mk:"crowd"}];   /* (outdoors there are no stands beside the gate: the people along the fences, from above) */
  else if(kind==="crew") L=[{k:"venue",scene:"crew",v:0,key:"crew|0",mk:"crew"},{k:"venue",scene:"crew",v:1,key:"crew|1",mk:"crew"},{k:"gate",v:1,key:"gate|1",mk:"gate1"}];
  else if(kind==="gate") L=[{k:"gate",v:0,key:"gate|0",mk:"gate0"},{k:"gate",v:1,key:"gate|1",mk:"gate1"},{k:"gate",v:2,key:"gate|2",mk:"gate2"},{k:"venue",scene:"line",v:0,key:"line|0",mk:"line"}];
  else L=[{k:"venue",scene:"air",v:0,key:"air|0",mk:"air"},{k:"venue",scene:"high",v:0,key:"high|0",mk:"high"},{k:"venue",scene:"high",v:1,key:"high|1",mk:"high"},{k:"venue",scene:"line",v:1,key:"line|1",mk:"line"},{k:"venue",scene:"crowd",v:0,key:"vcrowd|0",mk:"crowd",nout:1},{k:"gate",v:2,key:"gate|2",mk:"gate2"},{k:"venue",scene:"crew",v:1,key:"crew|1",mk:"crew"}];
  var best=null, bs=1e9; L.forEach(function(p,i){ if(!fresh(p)) return; if(p.nout&&out) return; if(kind==="venue"&&kept(p,out)) return; var sc=pen(p.mk)+((hs(D.seed+"|"+D.n+"|"+p.key)%100)/100); if(sc<bs){ bs=sc; best=p; } });
  return best?copy(best):lapFill();
}
/* the shots a later card of this show is made for (the crowd for the fans, the crew for the bikes, the gate for the start): not used up before it */
function kept(p,out){ var o=PREF&&PREF.order, i=o?o.indexOf(D.seg):-1, cam=p.mk==="crowd"||out&&p.scene==="high"?"crowd":p.mk==="crew"?"crew":/^gate/.test(p.mk||"")?"gate":"", j; if(!cam||i<0) return false;
  for(j=i+1;j<o.length;j++) if(o[j].cam===cam) return true; return false; }
/* a rider of the field the show has not named, at the gate: the last picture of a card about the start when the gate's own shots are used */
function spare(){ var L=PREF&&PREF.spare||[], i; for(i=0;i<L.length;i++){ var p=riderPic(L[i]); if(p) return p; } return null; }
function riderPic(id){ var s=seatOf(id); if(s<0||D.seen["rider|"+s]) return null; var v=hs(D.seed+"|"+s)%3; return { k:"rider", seats:[s], v:v, key:"rider|"+s+"|"+v, id:id }; }
/* the footage a picture shows: every take of it (a rider's picture is his three takes; the crane over the gate ends on the line from the front): never the same footage twice in a show */
function fids(p){ if(!p||p.lap) return []; if(p.k==="rider") return ["rider|"+p.seats[0]]; if(p.k==="pair") return ["pair|"+p.seats[0]+"|"+p.seats[1],"rider|"+p.seats[1]];
  var sc=p.k==="venue"?(p.scene||"air"):p.k; if(p.k==="gate") return ["gate|"+(p.v|0)]; if(sc==="air") return ["air","line|0"]; if(sc==="line") return ["line|"+((p.v|0)%2)]; if(sc==="high") return ["high|"+(p.v|0)]; return [sc]; }
function fresh(p){ var f=fids(p); for(var i=0;i<f.length;i++) if(D.seen[f[i]]) return false; return true; }
function pairPic(a,b){ var sa=seatOf(a), sb=seatOf(b); if(sa<0||sb<0) return riderPic(sa>=0?a:b); var p={ k:"pair", seats:[sa,sb], key:"pair|"+sa+"|"+sb, id:a }; if(fresh(p)) return p; p={ k:"pair", seats:[sb,sa], key:"pair|"+sb+"|"+sa, id:b }; if(fresh(p)) return p; return riderPic(a)||riderPic(b); }
/* a flight over a stretch of the track no picture of this show has flown yet (the pictures carry the talk when the place's own shots are used up) */
function lapFill(mind){ var F=null; try{ F=MX.PreShowView&&MX.PreShowView.feats?MX.PreShowView.feats():null; }catch(e){ F=null; } var L=F&&F.L; if(!L) return null; var best=null, bd=-1, b, j;
  for(b=0;b<32;b++){ var x=(b+0.5)*L/32, d=1e9, kx=Math.round(x/30); if(D.used["lap|"+kx]) continue; for(j=0;j<D.flown.length;j++){ var dd=Math.abs(D.flown[j]-x); dd=Math.min(dd,L-dd); if(Math.round(D.flown[j]/30)===kx){ d=-1; break; } if(dd<d) d=dd; } if(d>bd){ bd=d; best=x; } }   /* (never the piece of track a picture has shown or a stop will show) */
  if(best==null||bd<(mind||32)) return null; return { k:"venue", scene:"lap", s0:best, v:0, key:"lap|"+Math.round(best/30), lap:1 }; }
function lapPic(sg,off){ var x=sg.sec; if(!x) return null; var s0=x.s0+(off||0); return { k:"venue", scene:"lap", s0:s0, v:0, key:"lap|"+Math.round(s0/30), lap:1 }; }
function play(p,sg,ms){
  var V=D.V; if(!p||!V||!V.pre) return false;
  try{ if(V.interviewState&&V.interviewState().on&&V.interviewStop) V.interviewStop(); }catch(e){}
  var sp={ k:p.k, ms:ms||p.ms||8200, seed:D.seed+"|"+D.n }; if(p.seats) sp.seats=p.seats; if(p.scene) sp.scene=p.scene; if(p.v!=null) sp.v=p.v; if(p.s0!=null) sp.s0=p.s0;
  var pr=null; try{ pr=V.pre(sp); }catch(e){ pr=null; } if(pr&&pr.then) pr.then(function(){},function(){});
  var on=false; try{ on=!!(V.preInfo&&V.preInfo()); }catch(e){ on=false; }
  try{ D.el.classList.toggle("is-3d",on); }catch(e){}
  if(!on) D.pfail=Date.now();
  if(on){ D.pfail=0; D.pic={ key:p.key, k:p.k, id:p.id||null, t:Date.now(), ms:sp.ms, lap:!!p.lap, s0:p.s0 }; D.cur=(p.seats||[]).map(function(s){ var r=(D.api&&D.api.race)||(D.G&&D.G.race); return r&&r.r&&r.r[s]?r.r[s].id:null; }).filter(function(x){ return x!=null; }); D.used[p.key]=(D.used[p.key]|0)+1; D.n++; D.log.push({ at:Date.now(), key:p.key, seg:D.si });
    fids(p).forEach(function(f){ D.seen[f]=1; }); if(p.lap&&p.s0!=null){ var ln=Math.max(70,Math.min(150,sp.ms/1000*24)); D.flown.push(p.s0,p.s0+ln/2,p.s0+ln); } }
  return on;
}
function firstPic(sg){
  if(sg.open&&sg.scene&&sg.cam==="venue"&&!sg.sec){ var op={ k:"venue", scene:sg.scene, v:0, key:sg.scene+"|0", mk:sg.scene }; if(fresh(op)) return op; }   /* (the format's own opening picture: the arrival opens from the air) */
  if(sg.sec) return lapPic(sg,0);
  if(sg.cam==="rider"&&sg.ids&&sg.ids[0]) return riderPic(sg.ids[0])||bpic("venue");
  if(sg.cam==="crowd") return bpic("crowd"); if(sg.cam==="crew") return bpic("crew"); if(sg.cam==="gate") return bpic("gate")||spare();
  return bpic("venue");
}
/* ---------------- 4. the reel under the cards (show-ui.js THE REEL plays it: riders ride under every card it can, the race itself is only read) ----------------
   reel(G, kind, sg, used) -> { K, m, key } or null (null: the show's own reel, MX.Show.reel, picks): a stop of the lap from the air: one man of today's field alone through
   that very spot on his qualifying ride (MX.Show.ride); a card of the conversation: the moment the two men talk about first; then the man each sentence names, as soon as
   the play under the card is over: his own play of today that the highlights have not shown, else his ride */
function Kp(){ try{ return MX.Show&&MX.Show.last?MX.Show.last():null; }catch(e){ return null; } }
function rk(K,m){ try{ return MX.Show.reelKey(K,m); }catch(e){ return K.key+"|"+m.k+"|"+Math.round(m.tm/2500)+"|"+m.a; } }
function secRide(G,sg,used){
  var x=sg.sec, P=MX.PreShowView, B=MX.Beat, Kr=null; try{ Kr=MX.Show.ride?MX.Show.ride(G):null; }catch(e){ Kr=null; } if(!x||!P||!P.ph||!B||!Kr||!Kr.ready||!Kr.R||!Kr.rows) return null;
  var p0=P.ph(x.from-28), p1=P.ph(Math.max(x.to,x.from+30)+12); if(p0==null||p1==null) return null; if(p1<p0) p1+=1;
  var R=Kr.R, seats=[], Q=G.ql&&G.ql[G.ri], k, j;
  if(Q&&Q.rows) Q.rows.forEach(function(r){ R.r.forEach(function(q,s){ if(q.id===r.id&&seats.indexOf(s)<0) seats.push(s); }); }); Kr.rows.forEach(function(r){ if(seats.indexOf(r.s)<0) seats.push(r.s); });
  seats=seats.slice(0,12).map(function(s,i){ return { s:s, c:(used["man|"+s]|0)*100+((hs(sg.big+"|"+s)%7)+i) }; }).sort(function(a,b){ return a.c-b.c; });   /* (the man shown least in this show, among the fastest of the day) */
  for(j=0;j<seats.length;j++){ var s=seats[j].s, laps=0; try{ laps=Math.floor(B.progressAt(R,s,Kr.endT||0)); }catch(e){ laps=0; }
    for(k=2;k<laps;k++){ var t0=null, t1=null; try{ t0=B.timeAt(R,s,k-1+p0); t1=B.timeAt(R,s,k-1+p1); }catch(e){ t0=null; } if(t0==null||t1==null||!(t1>t0)) continue;
      t0=Math.round(t0); t1=Math.round(Math.min(t1,t0+8000)); if(t1-t0<3500) t1=t0+3500;
      var st="run"; try{ st=B.stateAt(R,s,t0)==="run"&&B.stateAt(R,s,t1)==="run"?"run":"no"; }catch(e){ st="run"; } if(st!=="run") continue;
      var m={ k:"form", t0:t0, t1:t1, tm:Math.round((t0+t1)/2), a:s, d:-1, place:0, gap:null, lap:k, why:"riding", score:0, cold:1, solo:1 }, ky=rk(Kr,m); if(used[ky]) continue;
      return { K:Kr, m:m, key:ky }; } }
  return null;
}
function reel(G,kind,sg,used){
  if(!D||!D.on||!sg||!MX.Show||!MX.Show.reel) return null; var me=sg===D.seg, q=null;
  if(kind==="pre"&&sg.sec) q=secRide(G,sg,used);
  if(!q&&me&&kind==="post"&&sg.rm&&!D.rm0){ D.rm0=1; var K=Kp(), m=sg.rm; if(K&&K.R&&m&&m.t0!=null){ var mm={}, f; for(f in m) mm[f]=m[f]; var ky=rk(K,mm); if(!used[ky]) q={ K:K, m:mm, key:ky }; } }
  while(!q&&me&&D.q&&D.q.length){ var id=D.q.shift(), u2=used;
    if(kind==="post"){ var K2=Kp(); u2={}; for(var u in used) u2[u]=used[u]; if(K2&&K2.moments) K2.moments.forEach(function(x){ var sh=false; try{ sh=MX.Show.wasShown(x); }catch(e){} if(sh) u2[rk(K2,x)]=1; }); }   /* (never the footage the highlights have just shown) */
    try{ q=MX.Show.reel(G,kind,{ ids:[id], tag:"" },u2); }catch(e){ q=null; } }
  return q;
}
function reelOn(sg,q){ if(D&&D.on&&D.seg===sg){ D.reel=true; if(q&&q.K&&q.K.R&&q.m) D.cur=idsOf(q.K.R,q.m); } }
/* ---------------- 5. THE MAN IN THE PICTURE WHILE HIS NAME IS SPOKEN (the brief: "pick play and sentence together") ----------------
   D.cur: the ids of the men the picture shows now (the play of a clip, the reel's play under a card, the pre-game's picture of one man or two). booth.js asks lineReady(line) before
   a line of a show is said: a line that names a man who is not in the picture waits (2.4 s at most) while the picture goes to him (the reel cuts to his play at once: show-ui.js
   reelNow; on a card of the pre-game's own pictures, his picture). canShow(ids): a man the picture can never show (not in any race of today, not in the field) is not named. */
function idsOf(R,m){ var o=[]; if(!R||!R.r||!m) return o; [m.a,m.d].forEach(function(s){ if(s!=null&&s>=0&&R.r[s]&&o.indexOf(R.r[s].id)<0) o.push(R.r[s].id); }); return o; }
function shown(ids){ var c=D&&D.cur||[]; return ids.length>0&&c.indexOf(ids[0])>=0; }
/* the men a sentence names in its words (the venue's and the series' talk carries no ids): today's field by name; a man of the history book who is not here cannot be in the picture, so the sentence is not said */
var NM=null, NMK="", COMMON=/^(Sun|Bell|Ward|Hart|Smith|Bailey|Henry|Johnson|Jones|Hill|Rice|Moore|Young|Long|Gray|Grant|Price|Ball|Hand|Rose|Wise|Ward)$/;
function nameMap(){ var G=D&&D.G; if(!G||!G.riders) return null; var key=(G.year||"")+"|"+(G.sid||G.series||""); if(NM&&NMK===key) return NM; NMK=key; NM={ last:{}, full:{}, hist:{} };
  for(var id in G.riders){ var n=String(G.riders[id].name||""); if(!n) continue; NM.full[n]=id; var ln=n.split(" ").slice(-1)[0]; if(ln.length>=3) (NM.last[ln]=NM.last[ln]||[]).push(id); }
  try{ var H=g.MXWarHistory; if(H&&H.p&&H.s) H.p.forEach(function(i){ var n=H.s[i]; if(!n||NM.full[n]) return; var ln=String(n).split(" ").slice(-1)[0]; if(ln.length>=4&&!NM.last[ln]) NM.hist[ln]=1; }); }catch(e){}
  return NM; }
function textNames(text){ var N=nameMap(), ids=[], gone=false, t=String(text||""), f; if(!N) return { ids:ids, gone:false };
  for(f in N.full) if(t.indexOf(f)>=0&&ids.indexOf(N.full[f])<0) ids.push(N.full[f]);
  t.replace(/[A-Z][a-zA-Z'\-]{2,}/g,function(w,at){ var Lw=N.last[w]; if(Lw&&Lw.length===1){ if(ids.indexOf(Lw[0])<0) ids.push(Lw[0]); } else if(!Lw&&N.hist[w]&&!(at===0&&COMMON.test(w))) gone=true; return w; });
  return { ids:ids, gone:gone }; }
function lineReady(L){
  if(!D||!D.on||!L) return true; var f=L.facts||{}, ids=(f.named||[]).filter(function(x){ return x!=null; });
  var tn=textNames(L.text); if(tn.gone) return "drop"; tn.ids.forEach(function(x){ if(ids.indexOf(x)<0) ids.push(x); });
  if(!ids.length) return true;
  if(shown(ids)) return true;
  var sg=D.seg; if(sg&&sg.k==="clip"){ var c0=D.cur||[]; return ids.some(function(x){ return c0.indexOf(x)>=0; })?true:"drop"; }   /* (a play's call names its own men: a line about other men is left over from the play before, never said over this one) */
  if(D.wantL===L.id) return false; D.wantL=L.id;
  if(!sg||sg.k==="slot") return true;
  if(D.reel||D.kind==="post"){ D.q=ids.slice(); try{ if(MX.ShowUI&&MX.ShowUI.reelNow&&MX.ShowUI.reelNow()) return false; }catch(e){} return true; }
  if(!sg.rs||!sg.talk||sg.sec) return true;
  var on=ids.filter(function(id){ return seatOf(id)>=0; }), p=null; if(on.length>=2) p=pairPic(on[0],on[1]); else if(on.length===1) p=riderPic(on[0]);
  if(p&&play(p,sg,7800)) return false;
  return true;
}
/* a man the picture can show: in today's field (the race on the gate or one of today's races) */
function canShow(ids){
  if(!ids||!ids.length) return true; var G=D&&D.G||null; if(!G) return true; var ok={};
  try{ var r=(D.api&&D.api.race)||G.race; if(r&&r.r) r.r.forEach(function(p){ ok[p.id]=1; }); }catch(e){}
  try{ (MX.Show.day?MX.Show.day(G):[]).forEach(function(Kp){ if(Kp&&Kp.R&&Kp.R.r) Kp.R.r.forEach(function(p){ ok[p.id]=1; }); }); var K0=Kp(); if(K0&&K0.R&&K0.R.r) K0.R.r.forEach(function(p){ ok[p.id]=1; }); }catch(e){}
  for(var i=0;i<ids.length;i++) if(ids[i]!=null&&!ok[ids[i]]) return false; return true;
}
function seg(V,G,api,sg,el,kind,rl){
  if(!D||!D.on||D.el!==el){ off(null,true); D={ on:true, V:V, G:G, api:api, el:el, kind:kind, used:{}, seen:{}, flown:[], seg:null, pic:null, n:0, si:-1, seed:(G&&G.year||"")+"|"+(G&&G.ri|0)+"|"+kind, conv:[], log:[], q:[] }; if(kind==="pre"&&PREF&&PREF.flown) D.seen.air=1; if(kind==="pre"&&PREF&&PREF.stops) PREF.stops.forEach(function(x){ D.flown.push(x.s0,x.s0+60,x.s0+120); D.stopK=(D.stopK||{}); D.stopK[Math.round(x.s0/30)]=x.s0; });   /* (the lap's own stops are kept for their cards) */   /* (the flight was the place from the air: not again) */ D.tm=setInterval(tick,400); }
  D.seg=sg; D.si++; D.segT=Date.now(); D.rm0=0; D.q=[]; D.reel=!!rl; D.pic=null; D.wantL=null;
  if(sg.k==="clip"&&sg.m){ var Kc=sg.K||Kp(); D.cur=Kc&&Kc.R?idsOf(Kc.R,sg.m):[]; } else if(!rl) D.cur=[];
  if(sg.conv&&D.conv.indexOf(sg.conv)<0) D.conv.push(sg.conv);
  if(kind==="pre"){ if(rl||!sg.rs||!sg.talk||!V||!V.pre||sg.k==="clip"||sg.k==="photo") return false; var fp=firstPic(sg)||lapFill(18)||spare(); return play(fp,sg,sg.sec?Math.min(12000,sg.ms||10500):fp&&fp.k==="rider"?10500:8200); }
  return false;
}
/* the pre-game's own pictures (only where the reel does not run: the place, a stop of the lap, the fans and the bikes for one flight, the gate): a new one when one is over */
function tick(){
  if(!D||!D.on||D.kind!=="pre"||D.reel) return; var sg=D.seg; if(!sg) return; var now=Date.now();
  if(!sg.rs||!sg.talk||sg.k==="clip"||sg.k==="photo") return;
  var el=D.pic?now-D.pic.t:1e9, on=null; try{ on=D.V.preInfo&&D.V.preInfo(); }catch(e){ on=null; }
  if(D.pic&&el<D.pic.ms-150&&on) return; if(!D.pic&&D.pfail&&now-D.pfail<3000) return;
  var p=null; if(sg.sec){ var o0=D.pic&&D.pic.lap?(D.pic.s0-sg.sec.s0)+150:0, q; for(var qi=0;qi<4&&!p;qi++){ q=lapPic(sg,o0+qi*60); if(q&&!(o0&&(D.used[q.key]||(D.stopK&&D.stopK[Math.round(q.s0/30)]!=null&&D.stopK[Math.round(q.s0/30)]!==sg.sec.s0)))) p=q; } if(!p) p=lapFill(32); }   /* (flying on: never onto a piece of track shown before or kept for another stop) */ else if(D.pic&&D.pic.k==="rider"&&D.pic.id) p=riderPic(D.pic.id); if(!p) p=bpic(sg.cam==="crowd"?"crowd":sg.cam==="crew"?"crew":"venue");
  play(p,sg,sg.sec?9000:7600);
}
/* booth.js, as a show's line starts: the man it names is the next play of the reel (or, on a card of the show's own pictures, his picture) */
var NL=0;   /* (the lines said in the shows: show-ui.js cuts a play over which nobody speaks) */
function line(L){
  NL++; if(!D||!D.on||!L) return; var sg=D.seg; if(!sg) return; var f=L.facts||{}, ev=String(L.ev||""), ids=(f.named||[]).slice();
  if(D.reel||D.kind==="post"){ if(ids.length) D.q=ids.slice(); return; }
  if(!sg.rs||!sg.talk||sg.sec||sg.k==="clip"||sg.k==="photo") return;
  ids=ids.filter(function(id){ return seatOf(id)>=0; });
  var p=null; if(ids.length>=2) p=pairPic(ids[0],ids[1]); else if(ids.length===1){ if(D.pic&&now0()-D.pic.t<D.pic.ms-1500) return; p=riderPic(ids[0]); }
  else if(ev==="idle_filler") p=bpic("crowd"); else if(ev==="color_bike") p=bpic("crew");
  else { if(D.pic&&now0()-D.pic.t<3800) return; p=bpic(sg.cam==="crowd"?"crowd":sg.cam==="crew"?"crew":sg.cam==="gate"?"gate":"venue"); }
  if(p) play(p,sg,7800);
}
function now0(){ return Date.now(); }
function off(V,quiet){
  var d=D; D=null; if(!d) return; d.on=false; clearInterval(d.tm);
  if(d.conv.length){ var Mm=mem(); Mm.conv.push(d.conv.slice()); if(Mm.conv.length>8) Mm.conv.shift(); memSave(Mm); }
  try{ if(MX.Interviews&&MX.Interviews.part) MX.Interviews.part(null); }catch(e){}
  LAST={ log:d.log, conv:d.conv, used:d.used };
}
var LAST=null;
MX.RaceShow={ pre:pre, post:post, seg:seg, line:line, off:off, reel:reel, reelOn:reelOn, convs:convs, facts:facts, stops:stops, CONV:CONV, words:words, lineReady:lineReady, canShow:canShow, last:function(){ return LAST; }, on:function(){ return !!(D&&D.on); }, pic:function(){ return D&&D.pic?D.pic.key:null; }, cur:function(){ return D&&D.cur?D.cur.slice():[]; }, said:function(){ return NL; }, textNames:textNames };
if(typeof module!=="undefined"&&module.exports) module.exports=MX.RaceShow;
})(typeof window!=="undefined"?window:typeof globalThis!=="undefined"?globalThis:this);
