/* MOTOCROSS WAR - THE TALK OF THE SHOWS (MXWar.ShowTalk; N5, 2026-12-27). Pure, no DOM, no random draw of the race (G.rs is never touched), ES5 (the Fire TV WebView).
   The shows are a CONVERSATION of Adam and Eric over the pictures (the CEO: "both Adam and Eric talking about the race"). This module
     spec(seg, n, kind, tNow)   what the booth asks of the announcer for a segment (it was booth.js showSpec; now shared, so the solo page, the Party TV and the node tool say the same)
   Everything said is a recorded line chosen by announce.js (ann.show): this module only says WHAT to talk about (the turns of a segment: seg.talk = [{sub, who}]) and never writes a word.
   Node: module.exports = MXWar.ShowTalk; browser: window.MXWar.ShowTalk (load after show.js, before announce.js). */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.ShowTalk) return;
function showOrd(s){ if(/fastest in qualifying/.test(String(s||""))) return 1; var m=/(\d+)(?:st|nd|rd|th)/.exec(String(s||"")); return m?+m[1]:0; }
function showNext(txt){ txt=String(txt||""); if(/last chance|lcq/i.test(txt)) return "lcq"; if(/semi/i.test(txt)) return "semi"; if(/heat/i.test(txt)) return "heat"; if(/moto/i.test(txt)) return "moto"; if(/main/i.test(txt)) return "main"; return "none"; }
function last(){ try{ return MX.Show&&MX.Show.last?MX.Show.last():null; }catch(e){ return null; } }
/* N5: "the finish was tight" is said only when the WINNER'S margin was under a second (a near-clip 4th place does not make the finish tight) */
function winTight(K){ try{ var w=K&&K.rows; return !!(w&&w.length>1&&w[0].laps===w[1].laps&&(w[1].t-w[0].t)<1000); }catch(e){ return false; } }

/* the announcer's spec of one segment: {ph, k, ms, now, ...facts}; null = nothing is said over it */
function spec(seg,n,kind,tNow){
  var pre=kind==="pre", sp={ph:pre?"pre":"post",ms:seg.ms,now:tNow}, m=seg.m||null, ids=seg.ids||[], K=seg.K||last(), Mx=K&&K.moments?K.moments:[];
  if(seg.talk){ sp.talk=seg.talk; sp.k="talk"; sp.ph=pre?"pre":"post"; if(seg.rs) sp.rs=1; return sp; }   /* (rs: the long shows, race-show.js: only the turns with a line free to say are queued) */
  if(seg.say){ for(var sk in seg.say) sp[sk]=seg.say[sk]; return sp; }   /* (a clip with words of its own: the man to watch in his best play of today) */
  if(seg.dayEv&&seg.k==="title"&&pre){ sp.k="day"; sp.dayEv=seg.dayEv; if(seg.G) sp.sg=seg.G; return sp; }   /* (the look back at the other class: "Earlier tonight ...") */
  if(pre&&seg.back&&seg.k==="clip"&&m){ sp.ph="post"; pre=false; }   /* (a clip of the look back is told like the post-race show's) */
  else if(pre&&seg.back&&seg.k==="photo") return null;
  if(pre){
    if(seg.k==="title"){ if(seg.later===2) return null; sp.k=seg.ph==="game"?"game_open":seg.ph==="back"?"back":seg.ph==="fwd"?"forward":n>1&&!seg.later?"open":"title"; }   /* (later, show.js: no second welcome of the day: the race that is next, or nothing after the pre-game) */
    else if(seg.k==="spot"){
      var tg=String(seg.tag||"");
      if(tg==="POINTS LEADER"){ sp.k="lead"; sp.lead="red"; sp.aId=ids[0]; }
      else if(tg==="FASTEST IN QUALIFYING"){ sp.k="pole"; sp.aId=ids[0]; if(seg.ph==="game") sp.first={ ph:"pre", k:"game_story", ms:seg.ms, now:tNow }; }
      else if(tg==="LAST YEAR'S CHAMPION"||tg==="THE FAVOURITE"||tg==="THE CHALLENGER"){ sp.k="lead"; sp.lead="form"; sp.aId=ids[0]; }   /* (round one: the lines about the one to watch, said only when he is in the picture) */
      else if(tg==="THE PICKS"){ sp.k="game_picks"; }
      else if(tg==="LAST RACE") return null;
      else if(tg==="RIVALS"){ sp.k="rival"; sp.aId=ids[0]; sp.dId=ids[1]; }
      else if(tg==="YOUR RIDER"){ sp.k="you"; sp.aId=ids[0]; sp.qplace=showOrd(seg.small); }
      else if(tg==="AT THE GATE") sp.k="go";
      else if(seg.talk) sp.k="talk";
      else return null;
    } else if(seg.talk){ sp.k="talk"; } else return null;
    return sp;
  }
  if(seg.k==="title"){ sp.k="open"; sp.unseen=Mx.some(function(x){ return (x.k==="finish"||x.k==="near")&&!x.seen; }); sp.close=winTight(K); return sp; }
  if(seg.k==="clip"&&m){
    if(seg.G) sp.sg=seg.G;   /* (a clip of the other class: the booth names its men from that season) */
    var mk=m.k==="near"?"finish":(m.k==="form"||m.k==="battle"||m.k==="lastlap")?"pass":m.k, plain=mk=="pass"&&m.k!=="pass"; sp.k=mk; sp.a=m.a; sp.d=m.k==="form"?-1:m.d;   /* (E2: the winner's form, a battle and the start of the last lap are told with the pass's plain lines only: no place, no "moves up") */ if(seg.lt){ if(seg.lt.id) sp.aId=seg.lt.id; if(seg.lt.id2) sp.dId=seg.lt.id2; }   /* (the names said are the names on the lower third: the ids of the shown record, never the announcer's own seat map) */ sp.place=plain?0:m.place; sp.gap=m.gap; sp.seen=!!m.seen; sp.m={};
    if(mk==="fall"){ sp.why=m.cause; sp.out=!!m.out; sp.up=!m.out; }
    if(mk==="lead"||mk==="pass"){ sp.ll=!!m.late; sp.sector=m.sector; }
    if(mk==="lead"){ var lastLead=null; for(var i=0;i<Mx.length;i++) if(Mx[i].k==="lead") lastLead=Mx[i]; sp.win=!!(lastLead===m&&K&&K.rows&&K.rows[0]&&K.rows[0].s===m.a); }
    if(mk==="finish"&&m.k==="near"&&m.cut) sp.spot=true;
    sp.clip=1; sp.mk=m.k; var Rr=K&&K.R; if(sp.aId==null&&Rr&&m.a>=0&&Rr.r[m.a]) sp.aId=Rr.r[m.a].id; if(sp.dId==null&&Rr&&m.d>=0&&Rr.r[m.d]) sp.dId=Rr.r[m.d].id;
    if(m.k==="lastlap"){ sp.ldId=Rr&&m.ld>=0&&Rr.r[m.ld]?Rr.r[m.ld].id:null; sp.sdId=Rr&&m.sd>=0&&Rr.r[m.sd]?Rr.r[m.sd].id:null; sp.lgap=m.lgap; }
    if(m.t0!=null&&m.tm!=null&&!seg.again) sp.orig={ t0:m.t0, t1:m.t1, tm:m.tm, aId:sp.aId, dId:sp.dId, k:m.k, key:seg.K?seg.K.key:null };   /* N5: the original live call of this moment is said again over the clip (announce.js replayCalls) */
    if(seg.title&&seg.back) sp.first=seg.first?{ ph:"pre", k:"back", ms:seg.ms, now:tNow }:{ ph:"pre", k:"bridge", ms:seg.ms, now:tNow };
    else if(seg.title&&!seg.noOpen) sp.first={ ph:"post", k:"open", unseen:Mx.some(function(x){ return (x.k==="finish"||x.k==="near")&&!x.seen; }), close:Mx.some(function(x){ return (x.k==="finish"||x.k==="near")&&x.gap!=null&&x.gap<0.5; }), ms:seg.ms, now:tNow };   /* (noOpen: the day's format opens on the play's own call, show-formats.js) */
    if(seg.pre&&seg.pre.length) sp.first={ ph:"post", k:"talk", talk:seg.pre, rs:1, ms:seg.ms, now:tNow };   /* (the format's one line before a play: the best moment of the person at home, once recorded) */
    return sp;
  }
  if(seg.k==="points"){ sp.k="points"; var rw=seg.rows||[]; if(rw[0]) sp.redId=rw[0].id; if(rw[1]) sp.secondId=rw[1].id; return sp; }
  if(seg.dayEv&&seg.k==="next"){ sp.k="day"; sp.dayEv=seg.dayEv; return sp; }   /* (the hand-over to the big class: its lines of words-class.js) */
  if(seg.k==="next"){ sp.k="next"; sp.next=/^(Next: )?Round \d/.test(String(seg.big||""))&&!seg.names?"none":showNext(seg.nk||(seg.names?"Through to the Main":seg.big)); return sp; }
  if(seg.talk){ sp.k="talk"; return sp; }
  return null;
}


/* ---- the plan of the long shows: which conversation goes over which picture ---- */
function T(a){ return a.map(function(x){ return typeof x==="string"?{sub:x}:x; }); }
function scene(seed,not){ var L=["air","high","lap","crowd","crew","line"].filter(function(x){ return x!==not; }); try{ return MX.Show&&MX.Show.pickOf?MX.Show.pickOf(L,seed,"pre:"):L[0]; }catch(e){ return L[0]; } }
function act(tag,big,small,cam,sc,talk,ph){ var sg={ k:"spot", ms:Math.min(30000,Math.max(6000,talk.length*3000)), min:2500, tag:tag, big:big, small:small, ids:[], cam:cam, talk:T(talk), act:1 }; if(sc) sg.scene=sc; if(ph) sg.ph=ph; return sg; }
function find(segs,tag){ for(var i=0;i<segs.length;i++) if(segs[i].tag===tag) return i; return -1; }
/* plan("pre"|"post", G, segs, info): info = {first, endRound, kind, final, ri, label, where, slot}; returns segs (changed in place) */
function plan(kind,G,segs,info){
  info=info||{}; var seed=(G&&G.year||"")+"|"+(info.ri||0)+"|"+(info.label||"")+"|"+kind, where=info.where||"", i, sg;
  if(MX.RaceShow&&(kind==="pre"?info.first:info.endRound)){ try{ if(MX.RaceShow[kind](G,segs,info)) return segs; }catch(e){} }   /* 2026-12-28: the long pre-game and post-game of a round (race-show.js) */
  if(kind==="pre"){
    if(info.first){
      /* THE PRE-GAME SHOW (4:30 to 5:30 when the bank has the words): the place, the season, the day's qualifying, the picks, the rivalries, the gate. Every turn is a recorded line the season's own facts allow; a turn with nothing true to say is dropped. */
      var a1=act("THE PLACE",info.venue||where||"The track",where,"venue",scene(seed+"|1"),["venue_lastHere","venue_mostHere","venue_earlierHere","venue_newHere"],"game");   /* (N5: the filler about the series and its history is out: nothing in it was about this race) */
      var a2=act("THE SEASON","The story so far","What the season has been","crowd",scene(seed+"|2"),["story_lead","story_second","series_defending","career","story_second#2","series_defendingIn","series_mostTitles","story_second#3","story_second#4"],"game");
      var a7=act("THE MEN TO WATCH","Riders with a story","This season, this track","rider",scene(seed+"|7"),["place","place2","place3","place4","place5"],"game");
      var a3=act("THE QUALIFYING","Who was fast today","The sheet","gate",scene(seed+"|3"),["quali_open","quali_story","quali_story#2","quali_you","quali_story#3","quali_story#4","quali_you#2"],"game");
      var a4=act("THE PICKS","The picks","Adam and Eric","gate",scene(seed+"|4"),["wes_pick","analyst_pick","career#2"],"game");
      var a5=act("THE RIVALS","Old scores","Who has a bill to settle","venue",scene(seed+"|5"),["rival_c","rival_a"],"game");
      var ip=find(segs,"THE PLACE"), ic=find(segs,"THE CROWD");
      if(ip>=0){ segs[ip].talk=a1.talk; segs[ip].min=2500; } if(ic>=0){ segs[ic].talk=a2.talk; segs[ic].min=2500; }
      var ins=[]; if(ip<0) ins.push(a1); if(ic<0) ins.push(a2); ins.push(a7,a3,a4,a5);
      var ie=-1; for(i=0;i<segs.length;i++) if(segs[i].endGame) ie=i; if(ie<0) ie=segs.length-1;
      var pos=ie; if(ip<0&&ic<0&&segs.length&&segs[0].k==="title") { segs.splice(1,0,ins.shift()); pos++; if(ins.length&&ic<0){ segs.splice(2,0,ins.shift()); pos++; } }
      Array.prototype.splice.apply(segs,[pos,0].concat(ins));
    } else if(info.hasGate!==false){
      var ig=find(segs,"AT THE GATE"); var a6=act("THE FIELD",info.label||"Next race",where,"venue",scene(seed+"|6"),["intro_c","intro_a","place","rival_c","rival_a","quali_story","place2","quali_you","venue_lastHere"]);
      if(ig>=0) segs.splice(ig,0,a6);
    }
    return segs;
  }
  /* post: after the flag */
  var iNext=-1, iPts=-1; for(i=0;i<segs.length;i++){ if(segs[i].k==="next") iNext=i; if(segs[i].k==="points") iPts=i; }
  var res=act("THE RESULT",info.label||"The race",where,"podium",null,info.endRound?["winner","rundown_c","rundown_a","transfers_c","transfers_a","moto_c","moto_a"]:["rundown_c","rundown_a","transfers_c","transfers_a","moto_c","moto_a"]);
  res.k="title"; res.tag="THE RESULT"; res.eyebrow=where; res.big=info.label||"The result"; res.small="How it finished"; delete res.cam;
  var at=iPts>=0?iPts:(iNext>=0?iNext:segs.length);
  if(info.brief) res.talk=T(["rundown_c","rundown_a"]);   /* (the small class's short show: the result in two turns, then its winner) */
  var add=[res]; if(info.slot) add.push(info.brief?{ k:"slot", slot:"interview", ms:0, min:0, max:50000, tag:"INTERVIEW", limit:27000, brief:1 }:{ k:"slot", slot:"interview", ms:0, min:0, max:240000, tag:"INTERVIEW" });
  if(info.endRound){
    if(iPts>=0){ segs[iPts].talk=T(["champion","overall_c","overall_a","podium_c","podium_a","fan_best","points_c","points_a","points_you","champ"]); segs[iPts].min=4000; }
    else add.push({ k:"title", ms:4500, min:2500, tag:"THE ROUND", big:info.label||"The round", small:"The night in the points", eyebrow:where, ids:[], talk:T(["champion","overall_c","overall_a","podium_c","podium_a","fan_best","points_c","points_a","points_you","champ"]), act:1 });
    var wr={ k:"title", ms:4500, min:2500, tag:"THE WRAP", big:"The night in the season", small:"", eyebrow:where, ids:[], talk:T(["pick_good","wrap_story","pick_res","wrap_you","wrap_story#2","wrap_story#3","wrap_you#2"]), act:1 };
    Array.prototype.splice.apply(segs,[at,0].concat(add)); var j2=-1; for(i=0;i<segs.length;i++) if(segs[i].k==="next") j2=i; if(j2<0) j2=segs.length; segs.splice(j2,0,wr);
  } else {
    Array.prototype.splice.apply(segs,[at,0].concat(add));
  }
  return segs;
}

/* the voice-driven hold of a talk segment (show-ui.js and the node tool): it lasts until the turns are said (the announcer's queue is empty and nobody speaks), at least min, at most max */
function hold(seg){ var ms=+seg.ms||4000; return { min:seg.min!=null?seg.min:Math.min(ms,2500), max:seg.max!=null?seg.max:ms+60000 }; }
var ALLSUBS=["story_lead","story_second","career","wes_pick","analyst_pick","rival_c","rival_a","intro_c","intro_a","quali_open","quali_story","quali_story2","quali_you","place","place2","place3","place4","place5","venue_lastHere","venue_countHere","venue_firstHere","venue_mostHere","venue_earlierHere","venue_newHere","series_nth","series_firstChamp","series_defending","series_defendingIn","series_mostTitles","winner","rundown_c","rundown_a","transfers_c","transfers_a","moto_c","moto_a","overall_c","overall_a","podium_c","podium_a","fan_best","points_c","points_a","points_you","champ","champion","pick_good","pick_res","wrap_story","wrap_you"];
MX.ShowTalk={ spec:spec, hold:hold, plan:plan, ALLSUBS:ALLSUBS };
if(typeof module!=="undefined"&&module.exports) module.exports=MX.ShowTalk;
})(typeof window!=="undefined"?window:typeof globalThis!=="undefined"?globalThis:this);
