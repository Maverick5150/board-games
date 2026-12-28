/* MOTOCROSS WAR - booth-memory.js (number 41): what Adam and Eric have SAID over races, rounds, seasons and app starts, and the SHAPE of tonight's race.
   Loaded by mxwar/index.html (solo) and the Party TV (registry.js), the same code; announce.js asks it in render() (recorded mode only) and tells it in emit2().
   - a race counter that goes on for ever; every spoken UNIT (the phrases between "~" of announce-rec.js; a name-only unit is not counted) remembers the race it was last heard in.
     A line made of units NOT heard for 8 races or more is free; units heard in the last 5 races are used only when nothing else is true; in ONE race no phrase twice
     (exceptions: places, gaps, "In second.", the officials' start ritual). Weights, never a dead end: the caller of announce.js orders its candidates by order() and only
     talk (priority F) may give way, so a real event is always called.
   - the FIRST TWO WORDS of a line: not the opening of one of the last 6 lines of that voice, not more than 3 times a race (openBad()).
   - every race has its own SHAPE drawn once at the gate from the race key and this memory (which subjects they like tonight, how much Eric talks, how the order is told, how a
     line hands over, busy or calm, how often it is quiet); the draw may not repeat the last three shapes.
   Store: localStorage "bg_mxwar_said", at most 64 KB: {n: races so far, u: "hhhhhRR,..." (5 characters of unit hash, race number in base 36), sh: the last shapes}. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.BoothMemory) return;
var KEY="bg_mxwar_said", MAXB=64000, KEEP=90, FREE=8, RECENT=5;   /* (2026-12-27: a unit is remembered for 90 races, a whole season and more, not 12: the longest ago is said first all season long) */
var st={n:0,u:{},sh:[]}, cur={key:null,units:{},opens:{},last:{C:[],A:[]},shape:null,lines:0}, dirty=0, store=true;
function ls(){ try{ return g.localStorage||null; }catch(e){ return null; } }
function fnv(s){ var h=0x811c9dc5; s=String(s); for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,0x01000193)>>>0; } return h>>>0; }
function h5(s){ var x=(fnv(s)%60466176).toString(36); return ("00000"+x).slice(-5); }
function load(){
  var L=ls(), raw=null; st={n:0,u:{},sh:[]}; if(!L) return;
  try{ raw=L.getItem(KEY); }catch(e){}
  if(!raw) return;
  try{ var j=JSON.parse(raw); st.n=+j.n||0; st.sh=Array.isArray(j.sh)?j.sh.slice(-3):[]; String(j.u||"").split(",").forEach(function(p){ if(p.length>5){ var r=parseInt(p.slice(5),36); if(r>=0) st.u[p.slice(0,5)]=r; } }); }catch(e){ st={n:0,u:{},sh:[]}; }
}
function save(){
  dirty=0; var L=ls(); if(!L||!store) return;
  var keys=Object.keys(st.u).filter(function(k){ return st.n-st.u[k]<=KEEP; });
  keys.sort(function(a,b){ return st.u[b]-st.u[a]; });
  var s="", j=null;
  for(;;){ s=keys.map(function(k){ return k+st.u[k].toString(36); }).join(","); j=JSON.stringify({n:st.n,sh:st.sh,u:s}); if(j.length<=MAXB||!keys.length) break; keys.length=Math.floor(keys.length*0.9); }
  try{ L.setItem(KEY,j); }catch(e){}
}
function norm(u){ return String(u).toLowerCase().replace(/[!?.,;:"⁠]/g,"").replace(/\s+/g," ").trim(); }
/* a unit that is only a rider's name or a slot: not counted. A one-word phrase IS counted ("Leads.", "Wins.", "Victory!", "Holeshot!"): (2026-12-27) it was not, so a line made of
   names and one word looked never heard and was said FIRST, every race (a season: "Leads." twice in a race in one race of three, "Wins." in every rundown). A word with a comma
   is a name or a lead-in ("Eric,", "Now,"): not counted */
function nameOnly(u){ var t=String(u).trim(); if(/^\{[^}]*\}[!,.?]?$/.test(t)) return true; var w=t.replace(/[!,.?]+$/,"").split(/\s+/); return w.length<=1&&/,$/.test(t); }
/* exempt: places, gaps, ranks, the officials' ritual and the single words that must be said again and again */
var EXEMPT=/^(in|that's|finishes|finished|takes|takes it|up to|down to|now in|is in|and in) ?(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\{place\}|\{p\d?\})\b|\{(place|gap|gapS|atCity|leftN|n|lap|laps|t|tm|rn|race|pos|mins|secs|minutes|seconds)\}|^(one|two|three|four|five|ten) (lap|laps|minutes?|seconds?)|seconds? (back|behind|ahead|clear)|^(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)[.!]?$|^(thirty|twenty|ten|five) seconds|^(here we go|any moment now|the board turns|here it comes|board's sideways)/i;
var EXEV={board_30:1,board_sideways:1,engines:1,gate_drop:1,lineup_gate:1,line_go:1,line_end:1,line_wide:1,holeshot:1,laps_to_go:1,white_flag:1,checkered:1,photo_finish:1,time_up:1,clock:1};
var UC={};   /* template -> unit list */
function unitsOf(role,text){
  var k=role+"|"+text, c=UC[k]; if(c) return c; c=[];
  String(text).split("~").forEach(function(u){ u=u.trim(); if(!u||nameOnly(u)) return; c.push({k:role+"|"+norm(u),ex:EXEMPT.test(u.replace(/^\W+/,""))}); });
  return (UC[k]=c);
}
/* the age (races) of a unit; 99 when never heard */
function age(k){ var r=st.u[h5(k)]; return r==null?99:st.n-r; }
/* tier of one line (the templates' units): 0 free, 1 heard 6 to 7 races ago, 3 heard in the last 5 races, 4 heard in this race. score: bigger is worse */
function rate(ev,role,text){
  var us=unitsOf(role,text), tier=0, sum=0, n=0, mn=99, rc=0, exev=!!EXEV[ev];
  for(var i=0;i<us.length;i++){ var u=us[i], a=age(u.k), t=0;
    if(!u.ex&&!exev){ var a0=cur.units[u.k]?0:a; if(a0<mn) mn=a0; if(a0<=RECENT) rc++; }
    if(cur.units[u.k]&&!u.ex&&!exev) t=4;
    else if(a<=0) t=u.ex||exev?0:3;           /* heard in this very race (counted above unless exempt) */
    else if(a<=RECENT) t=u.ex||exev?0:3;
    else if(a<FREE) t=u.ex||exev?0:1;   /* (2026-12-28) a place or a call that must be made is never held back, so one heard 6 races ago is not put behind one heard last race */
    if(t>tier) tier=t; sum+=Math.min(a,99); n++; }
  return {tier:tier,age:n?sum/n:60,mn:mn,rc:rc};
}
/* (2026-12-28) how many races ago the line's freshest-heard phrase was heard (0 this race, 99 never): of two lines heard lately the one heard longest ago is said first */
function ageOf(ev,role,text){ return rate(ev,role,text).mn; }
function recentOf(ev,role,text){ return rate(ev,role,text).rc; }   /* how many of its phrases were heard in this race and the last 5 */
/* the candidates (templates, as render() has them) in the order the memory wants: free first, the longest ago first; a stable order inside equal ones */
function order(ev,role,tries){
  var arr=tries.map(function(tp,i){ var r=rate(ev,role,tp.text); return {tp:tp,i:i,t:r.tier,a:r.age,c:r.rc}; });
  arr.sort(function(x,y){ return x.t-y.t||x.c-y.c||Math.min(y.a,99)-Math.min(x.a,99)||x.i-y.i; });   /* (2026-12-28) of two lines heard lately, the one with fewer phrases heard lately */   /* free first; the longest ago first; the booth's own order (least recently used, a little chance) inside equal ones */
  return arr.map(function(x){ return x.tp; });
}
function tierOf(ev,role,text){ return rate(ev,role,text).tier; }
function open2(text){ var w=norm(text).split(" "); return w.slice(0,2).join(" "); }
function openBad(role,text){
  var o=open2(text); if(!o||o.indexOf(" ")<0) return false;
  var L=cur.last[role]||[]; if(L.indexOf(o)>=0) return true;
  var k=role+"|"+o; return (cur.opens[k]|0)>=3;
}
/* the line was SPOKEN */
function said(ev,role,tplText,text){
  var us=unitsOf(role,tplText); us.forEach(function(u){ cur.units[u.k]=(cur.units[u.k]|0)+1; st.u[h5(u.k)]=st.n; });
  var o=open2(text); if(o){ var L=cur.last[role]=cur.last[role]||[]; L.push(o); if(L.length>6) L.shift(); var k=role+"|"+o; cur.opens[k]=(cur.opens[k]|0)+1; }
  cur.lines++; if(++dirty>=12) save();
}
/* ---------------- the shape of a race ---------------- */
var SUBJ=["battle","leader","top5","you","laps","history","recap","crash","colour","points","venue","season","pack","stats"];
var STYLE=["top3","five","gap","fight"];
function rng(seed){ var s=(seed>>>0)||1; return function(){ s=(s+0x6D2B79F5)>>>0; var t=s; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; }
function drawShape(key){
  var base=fnv(key+"|"+st.n), best=null;
  for(var tr=0;tr<40;tr++){
    var R=rng(base+tr*7919), liked=[], pool=SUBJ.slice();
    var nl=2+Math.floor(R()*2);
    while(liked.length<nl){ var j=Math.floor(R()*pool.length); liked.push(pool.splice(j,1)[0]); }
    var style=STYLE[Math.floor(R()*4)], eric=0.30+R()*0.20, hand=0.2+R()*0.7, gapK=0.8+R()*0.4, quiet=0.03+R()*0.09, calm=gapK>1.05;
    var id=liked.slice().sort().join("+")+"|"+style+"|"+(calm?"calm":"busy");
    var sh={id:id,liked:liked,style:style,eric:Math.round(eric*100)/100,hand:Math.round(hand*100)/100,gapK:Math.round(gapK*100)/100,quiet:Math.round(quiet*100)/100,calm:calm};
    if(!best) best=sh;
    var ok=true; for(var i=0;i<st.sh.length;i++){ var p=st.sh[i].split("|"), q=id.split("|"); if(p[0]===q[0]||(p[1]===q[1]&&p[2]===q[2])) ok=false; }
    if(ok){ best=sh; break; }
  }
  return best;
}
/* a race begins (the booth knows its key): the counter goes on, the shape is drawn once */
function begin(key){
  if(key==null) return cur.shape; if(cur.key===key) return cur.shape;
  cur={key:key,units:{},opens:{},last:{C:[],A:[]},shape:null,lines:0};
  st.n++; cur.shape=drawShape(key); st.sh.push(cur.shape.id); if(st.sh.length>3) st.sh.shift(); save();
  return cur.shape;
}
function shape(){ return cur.shape; }
/* the weights the shape gives a talk topic (the topics of announce.js TOPICS) */
function topicW(k){
  var s=cur.shape; if(!s) return 1; var w=1;
  if(s.liked.indexOf(k)>=0) w*=1.7; else w*=0.85;
  if(s.style==="top3"&&k==="top5") w*=0.8; else if(s.style==="five"&&k==="top5") w*=1.6; else if(s.style==="gap"&&(k==="leader"||k==="laps")) w*=1.4; else if(s.style==="fight"&&k==="battle") w*=1.25; else if(s.style==="fight"&&k==="top5") w*=0.5;
  return w;
}
function reset(){ UC={}; cur={key:null,units:{},opens:{},last:{C:[],A:[]},shape:null,lines:0}; st={n:0,u:{},sh:[]}; dirty=0; }
MX.BoothMemory={ on:true, begin:begin, shape:shape, order:order, tierOf:tierOf, ageOf:ageOf, recentOf:recentOf, openBad:openBad, said:said, topicW:topicW, save:save, load:load, reset:reset, races:function(){ return st.n; }, noStore:function(b){ store=!b; }, state:function(){ return st; }, cur:function(){ return cur; } };
load();
if(typeof module!=="undefined"&&module.exports) module.exports=MX.BoothMemory;
})(typeof window!=="undefined"?window:globalThis);
