/* Motocross War - words-class.js: the announcers' lines for the smaller class (125 / Lites / 250), East and West, the four-stroke and the five hundreds. Written by the lead (class2\words-class2.json,
   recorded 2026-12-28, kept letter for letter); Adam (C), Eric (A). A line is chosen only where its recording is in the booth index (the usual rule).
   The tags that start with kc_ are answered by MXWar.ClassWords.ok (announce.js eligible()): the class of the season, the region, the engines of the field (MXWar.Eng, only where it says sure) and the man in the picture.
   Gate lines (kc_cap): at most two a race, and the same one never twice in a season. The premier class hears only its "big" and four-stroke lines. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{}; if(!MX.Words||MX.ClassWords) return;
var EV={
 "lineup_gate":[
  "C|kc_cl125 kc_cap|The one twenty-fives are on the gate!",
  "A|kc_cl125 kc_cap|Listen to those little engines scream. That's the one twenty-five class.",
  "C|kc_cl125 sx kc_cap|One twenty-five supercross! Here we go!",
  "A|kc_cl125 sx kc_cap|These riders are young, they're hungry, and they're all on one twenty-fives.",
  "C|kc_cl125 mx moto1 kc_cap|The one twenty-five Nationals! Moto one!",
  "C|kc_cl125 mx moto2 kc_cap|One twenty-fives, moto two!",
  "C|kc_clLites kc_cap|The Lites class is on the gate!",
  "A|kc_clLites kc_cap|The Lites class. Smaller bikes, bigger risks.",
  "C|kc_clLites sx kc_cap|Lites supercross! Here we go!",
  "C|kc_clLites mx moto1 kc_cap|Lites motocross! Moto one!",
  "C|kc_clLites mx moto2 kc_cap|The Lites class, moto two!",
  "C|kc_cl250 kc_cap|The two-fifty class is on the gate!",
  "A|kc_cl250 kc_cap|The two-fifty class. Nobody out here saves anything for later.",
  "C|kc_cl250 sx kc_cap|Two-fifty supercross! Here we go!",
  "A|kc_cl250 sx kc_small kc_cap|Every one of these riders wants a ride in the big class. Tonight they can earn it.",
  "C|kc_cl250 mx moto1 kc_cap|The two-fifty Nationals! Moto one!",
  "C|kc_cl250 mx moto2 kc_cap|Two-fifties, moto two!",
  "C|kc_E kc_cap|This is the East championship!",
  "A|kc_E kc_cap|East coast riders tonight. The West crowns its own champion.",
  "C|kc_W kc_cap|This is the West championship!",
  "A|kc_W kc_cap|West coast riders tonight. The East crowns its own champion.",
  "C|kc_E first kc_cap|The East opens tonight!",
  "C|kc_W first kc_cap|The West opens tonight!",
  "C|kc_shoot kc_cap|East against West tonight!",
  "A|kc_shoot kc_cap|Two championships, one gate. This is the showdown everybody waits for.",
  "A|kc_shoot kc_cap|They've raced on different coasts all season. Tonight we find out who's faster.",
  "A|kc_cl125 kc_y2005 kc_cap|This is the last season they call it the one twenty-five class. Next year it's Lites.",
  "A|kc_clLites kc_y2006 first kc_cap|New year, new name. The one twenty-five class is now the Lites class.",
  "A|kc_big kc_mix kc_cap|Four-strokes and two-strokes in the same race. Listen to the difference.",
  "A|kc_few2 kc_cap|Look at this gate. The two-strokes are almost gone.",
  "A|kc_big kc_all2 kc_250 kc_cap|Two-fifty two-strokes, a full gate of them. That's the sound of supercross.",
  "C|kc_big kc_500 kc_cap|The five hundreds are on the gate!",
  "A|kc_big kc_500 kc_cap|Nobody rides a five hundred. You just hang on.",
  "A|kc_big kc_500 kc_cap|Listen to those five hundreds. You feel that in your chest."],
 "color_bike":[
  "A|kc_cl125|On a one twenty-five you never let off. The moment you do, you're done.",
  "A|kc_cl125|There's no power to save you on a one twenty-five. It's all momentum.",
  "A|kc_cl125|They keep it pinned all the way around. On a one twenty-five they have to.",
  "A|kc_cl125|You make one mistake on a one twenty-five, it takes half a lap to get your speed back.",
  "C|kc_cl125|Flat out, all the way! That's how you ride a one twenty-five!",
  "A|kc_small|This class is where you find out who's coming next.",
  "A|kc_small|Remember these names. You'll see them in the big class soon.",
  "A|kc_small|A win here changes a young rider's whole life.",
  "C|kc_one4|Listen to that! That's the four-stroke!",
  "A|kc_one4|One four-stroke against a gate full of two-strokes.",
  "A|kc_one4|That bike sounds like nothing else out there.",
  "A|kc_one4|It doesn't scream, it thumps. And look how it drives out of the corner.",
  "A|kc_one4|The four-stroke is heavier in the air, but it hooks up like nothing else.",
  "A|kc_one4|Everybody in the pits has been looking at that four-stroke.",
  "A|kc_cl125 kc_mix|Four-strokes and two-strokes on the same gate. Listen to the difference.",
  "A|kc_cl125 kc_mix kc_man4|He's on the two-fifty four-stroke. Hear how deep that sounds next to the one twenty-fives.",
  "A|kc_few2 kc_man2|He still rides the two-stroke. Listen to that thing sing.",
  "A|kc_big kc_y2002-2005 kc_man450|That's the four-fifty. More power than anybody needs, and he uses all of it."],
 "season_champion":[
  "C|kc_cl125 kc_E|Your one twenty-five East champion!",
  "C|kc_cl125 kc_W|Your one twenty-five West champion!",
  "C|kc_clLites kc_E|Your Lites East champion!",
  "C|kc_clLites kc_W|Your Lites West champion!",
  "C|kc_cl250 kc_E|Your two-fifty East champion!",
  "C|kc_cl250 kc_W|Your two-fifty West champion!",
  "C|kc_cl125 mx|Your one twenty-five National champion!",
  "C|kc_clLites mx|Your Lites National champion!",
  "C|kc_cl250 mx|Your two-fifty National champion!",
  "A|kc_small|That's the kind of title that gets you a ride in the big class."],
 "lead_change":[
  "C|kc_one4 kc_lead|The four-stroke leads!"],
 "holeshot":[
  "C|kc_one4 kc_hole|The four-stroke gets the jump!"],
 "winner_line":[
  "C|kc_one4 kc_win kc_firstever|A four-stroke wins it! That has never happened before!",
  "A|kc_one4 kc_win kc_firstever sx|We'll talk about this night for years. A four-stroke beat them all.",
  "C|kc_one4 kc_win|The four-stroke wins it!"]
};
var MINE={}; Object.keys(EV).forEach(function(k){ EV[k].forEach(function(s){ MINE[s.split("|").slice(2).join("|")]=1; }); });
var cache={};   /* race key -> engines of the field */
function eng(Gs,name,date){ try{ var D=g.MXWarData&&g.MXWarData[Gs.sid]; if(!MX.Eng||!D||!name) return null; return MX.Eng.of(D,name,{date:date})||null; }catch(e){ return null; } }
function field(A,Gs,date){
  var key=Gs.sid+"|"+date, c=cache[key]; if(c) return c; var ids=A.rmap||[], n=0, k2=0, k4=0, sure=0;
  ids.forEach(function(id){ var R=Gs.riders&&Gs.riders[id]; if(!R) return; n++; var e=eng(Gs,R.name,date); if(e&&e.sure&&(e.strokes===2||e.strokes===4)){ sure++; if(e.strokes===2) k2++; else k4++; } });
  c={n:n,sure:sure,k2:k2,k4:k4,ok:n>0&&sure>=n*0.7}; cache[key]=c; return c;
}
function man(A,Gs,ctx,date,focus){
  var id=ctx&&ctx.facts&&ctx.facts.rid; if(id==null&&focus) id=focus(); if(id==null) return null; var R=Gs.riders&&Gs.riders[id]; if(!R) return null;
  var e=eng(Gs,R.name,date); return e&&e.sure?e:null;
}
var CLS=/^125/, LITES=/^Lites/i, TWO50=/^250/;
function ok(tag,ctx,Gs,A,focus){
  if(!Gs) return false; var k=tag.slice(3), rc=(A.race&&A.race.rc)||null, cal=(rc&&rc.cal)||(Gs.cal&&Gs.cal[Math.min(Gs.ri,Gs.cal.length-1)])||{}, date=String(cal.date||""), cls=String(Gs.cls||""), m, f, e, ev=ctx&&ctx.facts&&ctx.facts.ev;
  switch(k){
    case "cap": return true;
    case "cl125": return !!Gs.tier&&CLS.test(cls);
    case "clLites": return !!Gs.tier&&LITES.test(cls);
    case "cl250": return !!Gs.tier&&TWO50.test(cls);
    case "small": return !!Gs.tier&&Gs.k!=="m";
    case "big": return !Gs.tier;
    case "E": return Gs.k==="e";
    case "W": return Gs.k==="w";
    case "shoot": return !!(cal&&cal.sd);
    case "500": return !Gs.tier&&/^500/.test(cls);
    case "250": return !Gs.tier&&TWO50.test(cls);
    case "lead": return ev==="lead_change";
    case "hole": return ev==="holeshot";
    case "win": return ev==="winner_line";
    case "firstever": if(Gs.series!=="sx"||!date||date>="1997-05-17") return false; return !(Gs.results||[]).some(function(r){ return (r.races||[]).some(function(x){ return x.kind==="main"&&x.res&&x.res[0]!=null&&(function(){ var R=Gs.riders[x.res[0]], q=R&&eng(Gs,R.name,r.date||date); return q&&q.strokes===4; })(); }); });
    case "all2": f=field(A,Gs,date); return f.ok&&f.k4===0;
    case "mix": f=field(A,Gs,date); return f.ok&&f.k2>=f.sure*0.25&&f.k4>=f.sure*0.25;
    case "few2": f=field(A,Gs,date); return f.ok&&f.k2>=f.sure*0.03&&f.k2<=f.sure*0.2&&f.k4>0;
    case "one4": f=field(A,Gs,date); if(!f.ok||f.k4<1||f.k4>3||f.k2<f.sure-f.k4) return false; e=man(A,Gs,ctx,date,focus); return !!e&&e.strokes===4;
    case "man4": e=man(A,Gs,ctx,date,focus); return !!e&&e.strokes===4&&e.cc===250;
    case "man2": e=man(A,Gs,ctx,date,focus); return !!e&&e.strokes===2;
    case "man450": e=man(A,Gs,ctx,date,focus); return !!e&&e.strokes===4&&e.cc===450;
  }
  if((m=/^y(\d{4})(?:-(\d{4}))?$/.exec(k))) return Gs.year>=+m[1]&&Gs.year<=+(m[2]||m[1]);
  return false;
}
var said={}, perRace={};   /* season id -> {text:1}; race key -> gate lines said */
function can(text,Gs,race,tags){ if(!MINE[text]) return true; var s=said[Gs&&Gs.sid]; if(s&&s[text]) return false; return !(tags&&tags.indexOf("kc_cap")>=0&&race&&(perRace[race.key]|0)>=2); }
function note(text,Gs,race,tags){ if(!MINE[text]||!Gs) return; (said[Gs.sid]=said[Gs.sid]||{})[text]=1; if(tags&&tags.indexOf("kc_cap")>=0&&race) perRace[race.key]=(perRace[race.key]|0)+1; }
MX.ClassWords={ok:ok,can:can,note:note,mine:function(t){ return !!MINE[t]; },lines:EV};
MX.Words.add(EV,{lineup_gate:{p:"I",t:"T3",w:[1,0],ttl:25},color_bike:{p:"F",t:"T0",w:[0,1],ttl:15}});
})(typeof window!=="undefined"?window:globalThis);
