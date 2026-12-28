/* Motocross War: WHICH ENGINE EACH MAN RIDES (MXWar.Eng). A plain script: it works in the page and in node, it touches no DOM and no audio.
   Eng.of(D, riderIndexOrName, {date, round}) -> {cc, strokes, model, sure, how}
     D        a season's data (MXWarData["sx-2004"], a small-class season: tier 2, cc 125 / 250); the rows of D.riders may carry `eng`: "125-2" "250-2" "500-2" "250-4" "400-4" "426-4" "450-4" (cc, strokes; any other size as it was, e.g. "400-2")
     date     the day of the race ("2004-01-03"); round: its number (D.rounds[n-1].date is used when no date is given)
     cc, strokes   the engine; model   the name of the bike where a fact names it (else null); sure   true = a row or a named, dated fact (two sources or an official sheet, or one clear source)
     how      "row" (the season's row), "fact" (FACTS below: a man, a year, a day), "rule" (the class rule of the year: nobody named, so the class's usual engine; sure is false)
   ORDER: a dated fact that covers the day (a man on a four-stroke for ONE race, Doug Henry at Las Vegas 1997) -> the row of the season -> a fact for the whole season -> the class rule of the year. The rule never invents a four-stroke before 2001;
   from 2004 to 2006 the premier field changed man by man: the rule there is what most of the rows of that season ride (or, with no rows, the year's usual bike).
   THE FACTS (BG_audit\games\mxwar\class2\engines.json, every line with its sources there): nothing here is guessed; a line with sure:false says so.
   Eng.kind("426-4") -> the sound's family: "125-2" "250-2" "500-2" "250-4" "400-4" "450-4". */
(function(g){
"use strict";
var E={};
/* t: 1 premier class, 2 the smaller class; s: series "sx" | "mx" | "smx" | "*"; f / to: the first and the last day it holds (ISO, both included), absent = the whole season; reg: "E" | "W" (the smaller supercross class) */
var FACTS=[
  {n:"Doug Henry",    t:1,s:"mx",y:1997,f:"1997-03-02",to:"1997-05-11",e:"400-4",m:"Yamaha YZM400F (works prototype)",sure:true, w:"the first three nationals of 1997 (Gainesville, Rancho Cordova, San Bernardino): Racer X, Cycle News; the bike was then put away after his injury"},
  {n:"Doug Henry",    t:1,s:"sx",y:1997,f:"1997-05-17",to:"1997-05-17",e:"400-4",m:"Yamaha YZM400F (works prototype)",sure:true, w:"Las Vegas, the finale: the bike's first and only supercross start (Racer X, Yamaha Off-road Mania)"},
  {n:"Doug Henry",    t:1,s:"mx",y:1998,e:"400-4",m:"Yamaha YZ400F",sure:true, w:"the first production four-stroke; Doug Henry won the 1998 250 national title on it"},
  {n:"Doug Henry",    t:1,s:"sx",y:1998,e:"400-4",m:"Yamaha YZ400F",sure:false,w:"which rounds is not documented; one source says he rode it in supercross too"},
  {n:"Doug Henry",    t:1,s:"mx",y:1999,e:"400-4",m:"Yamaha YZ400F",sure:true, w:"his partial farewell schedule"},
  {n:"Jimmy Button",  t:1,s:"mx",y:1999,e:"400-4",m:"Yamaha YZ400F",sure:true, w:"Washougal 1999 and the season"},
  {n:"Jimmy Button",  t:1,s:"sx",y:1999,f:"1999-01-09",e:"400-4",m:"Yamaha YZ400F",sure:false,w:"from Anaheim in January 1999; the other rounds are not documented"},
  {n:"Nathan Ramsey", t:1,s:"sx",y:2002,f:"2002-04-13",e:"450-4",m:"Honda CRF450R",sure:true, w:"Pontiac, 2002-04-13: the first supercross win of the CRF450R"},
  {n:"Tim Ferry",     t:1,s:"sx",y:2002,e:"426-4",m:"Yamaha YZ426F",sure:false,w:"Cycle News Yamaha preview 2002"},
  {n:"Tim Ferry",     t:1,s:"sx",y:2003,e:"450-4",m:"Yamaha YZ450F",sure:false,w:"a 2003 source; the official sheets of 2003 name the make only"},
  {n:"Larry Ward",    t:1,s:"sx",y:2003,f:"2003-05-03",e:"450-4",m:"Honda CRF450R",sure:false,w:"Las Vegas 2003 (Cycle News)"},
  {n:"Larry Ward",    t:1,s:"mx",y:2003,e:"450-4",m:"Honda CRF450R",sure:true, w:"Glen Helen opener 2003: Windham and Ward on the CRF450R (Cycle News)"},
  {n:"Kevin Windham", t:1,s:"mx",y:2003,e:"450-4",m:"Honda CRF450R",sure:true, w:"Glen Helen opener 2003 (Cycle News)"},
  {n:"Ricky Carmichael",t:1,s:"sx",y:2003,f:"2003-05-03",to:"2003-05-03",e:"250-2",m:"Honda CR250R",sure:true, w:"Las Vegas 2003: the champion on the two-stroke (Cycle News)"},
  {n:"Chad Reed",     t:1,s:"sx",y:2005,f:"2005-05-07",to:"2005-05-07",e:"250-2",m:"Yamaha YZ250",sure:true, w:"the last supercross win on a two-stroke, Las Vegas 2005-05-07 (two Racer X pieces)"},
  /* the smaller class (tier 2): the first men on a 250 four-stroke in the 125 class (2001: the YZ250F) */
  {n:"Ernesto Fonseca",t:2,s:"sx",y:2001,reg:"W",f:"2001-01-06",e:"250-4",m:"Yamaha YZ250F",sure:true, w:"Anaheim 1, 2001-01-06: the YZ250F's supercross debut; West champion on it"},
  {n:"Larry Ward",    t:2,s:"mx",y:2001,f:"2001-07-01",e:"250-4",m:"Yamaha YZ250F",sure:true, w:"RedBud, 2001-07-01"},
  {n:"Chad Reed",     t:2,s:"sx",y:2002,reg:"E",e:"250-4",m:"Yamaha YZ250F",sure:true, w:"East champion 2002"},
  {n:"Chad Reed",     t:2,s:"mx",y:2002,e:"250-4",m:"Yamaha YZ250F",sure:true, w:"second in the 125 points 2002"},
  {n:"Brock Sellards",t:2,s:"sx",y:2003,reg:"E",e:"250-4",m:"Yamaha YZ250F",sure:true, w:"3rd in the East 2003"},
  {n:"Kyle Preston",  t:2,s:"sx",y:2005,reg:"E",f:"2005-04-09",to:"2005-04-09",e:"125-2",m:"Suzuki RM125",sure:true, w:"Pontiac 2005-04-09 (official lap sheet): a two-stroke in the East"}
];
/* the usual premier engine of the years nobody is named (a two-stroke up to 2003; 2004 and 2005 the field splits, then the rows decide) */
function parse(code){
  var m=/^(\d{2,3})-([24])$/.exec(code||""); if(!m) return null;
  return {cc:+m[1],strokes:+m[2]};
}
E.parse=parse;
/* the sound's family of an engine: the two-strokes by size, the four-strokes by size */
E.kind=function(code){
  var p=typeof code==="string"?parse(code):code; if(!p) return "250-4";
  if(p.strokes===2) return p.cc<=150?"125-2":(p.cc<=330?"250-2":"500-2");
  return p.cc<=330?"250-4":(p.cc<=435?"400-4":"450-4");
};
function lower(s){ return String(s||"").toLowerCase(); }
function tierOf(D){ return D&&D.tier===2?2:1; }
function dayOf(D,o){
  if(o&&o.date) return String(o.date).slice(0,10);
  var r=o&&o.round>0&&D&&D.rounds&&D.rounds[o.round-1]; return r&&r.date?String(r.date).slice(0,10):"";
}
function seriesOf(D){ return D&&D.series==="smx"?"smx":(D&&D.series==="mx"?"mx":"sx"); }
function rowOf(D,who){
  var rs=D&&D.riders||[], i, n;
  if(typeof who==="number") return rs[who]||null;
  n=lower(who); for(i=0;i<rs.length;i++) if(lower(rs[i].name)===n) return rs[i];
  return null;
}
function factFor(D,name,day,dated){
  var n=lower(name), i, F, t=tierOf(D), s=seriesOf(D), y=D&&D.year|0, reg=D&&D.region||null, hit=null;
  for(i=0;i<FACTS.length;i++){ F=FACTS[i];
    if(lower(F.n)!==n||F.t!==t||F.y!==y||(F.s!=="*"&&F.s!==s)) continue;
    if(F.reg&&reg&&F.reg!==reg) continue;
    if(F.f||F.to){ if(dated&&!(day&&(!F.f||day>=F.f)&&(!F.to||day<=F.to))) continue; if(!dated) continue; }   /* a fact for some days only holds for a day that is given and inside it */
    else if(dated) continue;   /* the dated pass looks only at dated facts, the season pass only at whole-season ones */
    hit=F; break; }
  return hit;
}
/* the class rule: the usual engine of this class in this year; share = the fraction of the season's rows that ride a four-stroke (from the rows' `eng`), when there are enough */
function ruleOf(D){
  var y=D&&D.year|0, t=tierOf(D), s=seriesOf(D), cc=D&&D.cc|0, rs=D&&D.riders||[], i, p, four=0, tot=0, premier;
  for(i=0;i<rs.length;i++){ p=parse(rs[i].eng); if(p){ tot++; if(p.strokes===4) four++; } }
  if(t===2){
    if(cc===250&&y<1994) return {cc:250,strokes:2};   /* the 250 class beside the 500 (mx-YYYY-m, 1972 to 1993) */
    if(y<=2003) return {cc:125,strokes:2};
    if(tot>=8) return four*2>=tot?{cc:250,strokes:4}:{cc:125,strokes:2};
    return {cc:250,strokes:4};   /* 2004 on: the 250 four-stroke (11 of the 15 men of the Anaheim 2004 heat, the whole 2005 shootout) */
  }
  premier=(s==="mx"&&y<=1993)?500:(y>=2006?450:250);
  if(y<=2003) return {cc:premier,strokes:2};
  if(y<=2005){
    if(tot>=8) return four*2>=tot?{cc:450,strokes:4}:{cc:250,strokes:2};
    return y===2004?{cc:250,strokes:2}:{cc:450,strokes:4};
  }
  return {cc:450,strokes:4};
}
E.rule=function(D){ var r=ruleOf(D); return {cc:r.cc,strokes:r.strokes}; };
/* (class2: now and then a sheet lists a man of the smaller class with the bike of his other class, "KTM 450 SX-F" in a 250 race: an engine the class does not allow is not the one he rode there, the rule of the class decides) */
function fits(D,p){ if(!D||!D.tier) return true; var y=D.year|0; if((D.cc|0)===250&&y<1994) return p.cc===250&&p.strokes===2; return p.strokes===2?p.cc===125:(p.cc===250&&y>=2001); }
E.of=function(D,who,o){
  var day=dayOf(D,o), name=typeof who==="number"?(D&&D.riders&&D.riders[who]?D.riders[who].name:""):who, row=rowOf(D,who), p, F, r;
  F=day?factFor(D,name,day,true):null;
  if(F){ p=parse(F.e); return {cc:p.cc,strokes:p.strokes,model:F.m||null,sure:!!F.sure,how:"fact"}; }
  p=row?parse(row.eng):null; if(p&&!fits(D,p)) p=null;
  if(p) return {cc:p.cc,strokes:p.strokes,model:row.model||null,sure:true,how:"row"};
  F=factFor(D,name,day,false);
  if(F){ p=parse(F.e); return {cc:p.cc,strokes:p.strokes,model:F.m||null,sure:!!F.sure,how:"fact"}; }
  r=ruleOf(D);
  return {cc:r.cc,strokes:r.strokes,model:null,sure:false,how:"rule"};
};
/* the whole field of a race, in the order of `names`: the sound's families (what race3d.js hands to the engine sounds) */
E.field=function(D,names,o){ var out=[], i; for(i=0;i<names.length;i++) out.push(E.of(D,names[i],o)); return out; };
E.code=function(e){ return e.cc+"-"+e.strokes; };
E.FACTS=FACTS;
/* the label of an old archive model for a PREMIER row, 1996 to 2007 (the insert script and the test): a model name -> "cc-strokes", with the archive's wrong labels caught by the class rule of the year */
E.fromModel=function(model,year){
  var m=String(model||""), y=year|0, mm;
  if(!m) return null;
  if(/^KTM 250 SX-F/i.test(m)) return y<2005?"250-2":"250-4";            /* the KTM 250 SX-F began in 2005: the sheets of 2004 say "KTM 250" (a two-stroke) */
  if(/CRF450|YZ450|RM-?Z450|KX450|KTM 450|KTM 4[0-9]{2}\b/i.test(m)) return "450-4";
  if(/CRF250|KX250F|RM-?Z250|YZ250F|250 SX-F/i.test(m)) return y>=2001?"250-4":null;
  if(/CRF\s*$/i.test(m)||/^Honda CR$/i.test(m)) return /CRF/i.test(m)?null:"250-2";   /* "Honda CR" is a two-stroke; a bare "Honda CRF" has no size: the rule decides */
  if(/CR250|YZ250|KX250|RM250|CR\s*250/i.test(m)) return "250-2";
  if(/CR500|KX500|RM500|YZ490/i.test(m)) return "500-2";
  if(/125/.test(m)) return "125-2";
  return null;
};
g.MXWar=g.MXWar||{}; g.MXWar.Eng=E;
if(typeof module!=="undefined"&&module.exports) module.exports=E;
})(typeof window!=="undefined"?window:globalThis);
