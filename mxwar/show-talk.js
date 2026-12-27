/* MOTOCROSS WAR - THE TALK OF THE SHOWS (MXWar.ShowTalk; N5, 2026-12-27). Pure, no DOM, no random draw of the race (G.rs is never touched), ES5 (the Fire TV WebView).
   The shows are a CONVERSATION of Adam and Eric over the pictures (the CEO: "both Adam and Eric talking about the race"). This module
     spec(seg, n, kind, tNow)   what the booth asks of the announcer for a segment (it was booth.js showSpec; now shared, so the solo page, the Party TV and the node tool say the same)
   Everything said is a recorded line chosen by announce.js (ann.show): this module only says WHAT to talk about (the turns of a segment: seg.talk = [{sub, who}]) and never writes a word.
   Node: module.exports = MXWar.ShowTalk; browser: window.MXWar.ShowTalk (load after show.js, before announce.js). */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.ShowTalk) return;
function showOrd(s){ var m=/(\d+)(?:st|nd|rd|th)/.exec(String(s||"")); return m?+m[1]:0; }
function showNext(txt){ txt=String(txt||""); if(/last chance|lcq/i.test(txt)) return "lcq"; if(/semi/i.test(txt)) return "semi"; if(/heat/i.test(txt)) return "heat"; if(/moto/i.test(txt)) return "moto"; if(/main/i.test(txt)) return "main"; return "none"; }
function last(){ try{ return MX.Show&&MX.Show.last?MX.Show.last():null; }catch(e){ return null; } }

/* the announcer's spec of one segment: {ph, k, ms, now, ...facts}; null = nothing is said over it */
function spec(seg,n,kind,tNow){
  var pre=kind==="pre", sp={ph:pre?"pre":"post",ms:seg.ms,now:tNow}, m=seg.m||null, ids=seg.ids||[], K=last(), Mx=K&&K.moments?K.moments:[];
  if(seg.talk) sp.talk=seg.talk;
  if(pre&&seg.back&&seg.k==="clip"&&m){ sp.ph="post"; pre=false; }   /* (a clip of the look back is told like the post-race show's) */
  else if(pre&&seg.back&&seg.k==="photo") return null;
  if(pre){
    if(seg.k==="title"){ sp.k=seg.ph==="game"?"game_open":seg.ph==="back"?"back":seg.ph==="fwd"?"forward":n>1?"open":"title"; }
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
  if(seg.k==="title"){ sp.k="open"; sp.unseen=Mx.some(function(x){ return (x.k==="finish"||x.k==="near")&&!x.seen; }); sp.close=Mx.some(function(x){ return (x.k==="finish"||x.k==="near")&&x.gap!=null&&x.gap<0.5; }); return sp; }
  if(seg.k==="clip"&&m){
    var mk=m.k==="near"?"finish":(m.k==="form"||m.k==="battle"||m.k==="lastlap")?"pass":m.k, plain=mk=="pass"&&m.k!=="pass"; sp.k=mk; sp.a=m.a; sp.d=m.k==="form"?-1:m.d;   /* (E2: the winner's form, a battle and the start of the last lap are told with the pass's plain lines only: no place, no "moves up") */ if(seg.lt){ if(seg.lt.id) sp.aId=seg.lt.id; if(seg.lt.id2) sp.dId=seg.lt.id2; }   /* (the names said are the names on the lower third: the ids of the shown record, never the announcer's own seat map) */ sp.place=plain?0:m.place; sp.gap=m.gap; sp.seen=!!m.seen; sp.m={};
    if(mk==="fall"){ sp.why=m.cause; sp.out=!!m.out; sp.up=!m.out; }
    if(mk==="lead"||mk==="pass"){ sp.ll=!!m.late; sp.sector=m.sector; }
    if(mk==="lead"){ var lastLead=null; for(var i=0;i<Mx.length;i++) if(Mx[i].k==="lead") lastLead=Mx[i]; sp.win=!!(lastLead===m&&K&&K.rows&&K.rows[0]&&K.rows[0].s===m.a); }
    if(mk==="finish"&&m.k==="near"&&m.cut) sp.spot=true;
    if(seg.title) sp.first={ ph:"post", k:"open", unseen:Mx.some(function(x){ return (x.k==="finish"||x.k==="near")&&!x.seen; }), close:Mx.some(function(x){ return (x.k==="finish"||x.k==="near")&&x.gap!=null&&x.gap<0.5; }), ms:seg.ms, now:tNow };
    return sp;
  }
  if(seg.k==="points"){ sp.k="points"; var rw=seg.rows||[]; if(rw[0]) sp.redId=rw[0].id; if(rw[1]) sp.secondId=rw[1].id; return sp; }
  if(seg.k==="next"){ sp.k="next"; sp.next=showNext(seg.names?"Through to the Main":(seg.nk||seg.big)); return sp; }
  if(seg.talk){ sp.k="talk"; return sp; }
  return null;
}

MX.ShowTalk={ spec:spec };
if(typeof module!=="undefined"&&module.exports) module.exports=MX.ShowTalk;
})(typeof window!=="undefined"?window:typeof globalThis!=="undefined"?globalThis:this);
