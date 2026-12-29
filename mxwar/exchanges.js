/* MOTOCROSS WAR - ADAM AND ERIC TALK WITH EACH OTHER (2026-12-28; the owner: "the way they call the plays needs to sound more natural ... rival MXGP 26 ... be better than them").
   An EXCHANGE is three or four turns of the two men recorded together in ONE take, named nobody (exchanges-28.js: MXWar.Exchanges28 = [{id, sit, need, he, turns:[{w: "C" Adam | "A" Eric, t}]}]).
   Once recorded, the booth's index holds the clip "D|x001" like every other clip, and audio/booth/turns.json holds where each turn starts and ends in it:
   {"D|x001": [["C", "text", atMs, endMs], ["A", ...], ...]}. Until both exist nothing here is ever said, and nothing fails.
   PLAYED as ONE line of the voice queue (boothclips.js plays the clip, ui/voice.js shows it): the caption changes speaker and words at each turn's start (BGVoice.turn), the engines duck as for any line.
   CUT: when something big happens while it plays (a fall, a lead change, the white or the checkered flag) the call comes at once: the exchange ends at the end of the turn now speaking when that is 0.8 s away at most,
   else it is faded out in 0.12 s (cutAt, asked by boothclips.js stop("soft")).
   SAID ONLY (attach: the commentator, announce.js, asks it at a few places):
   - when its situation is really there at that second, on the track as the picture shows it (the order on the TRACK, not the timing tower's order of the cards), and the camera can show it;
   - as the answer to the call of that moment (after Adam's call of a pass comes the exchange about the pass), or in a quiet moment for the situations that last (a fight, a lonely leader, the ruts),
     or in place of a call whose words it says itself and that names nobody (the drop, two laps to go, the white flag);
   - when the next important call is at least the clip's length + 1 s away (a call due in the queue, the next lap's cards, the holeshot, the flag, a fall or a pass at the front the race model has ahead);
   - at most one every 25 to 40 s; never one heard in the last 10 races (its own memory, in localStorage "bg_mxwar_xch" and in the save through the commentator's state, and booth-memory.js);
     never two of the same situation in a row; a text that makes a rider a man (he, the man behind, that guy) is never said about a person at home (nobody knows who sits there).
   - The ordinary lines about the same thing wait (dropped from the queue, the talk topic counts as told).
   LOADED AHEAD: the clips of the situations the race may bring next are decoded before they are wanted, one pack at a time and only while the loader is idle; one that is not in memory is never said (no wait, no late start).
   Plain script (ES5). Solo page (index.html) and Party TV (registry.js). */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Exchanges) return;

var KEY="bg_mxwar_xch", AGE=10, GAP0=25000, GAP1=40000, CUTW=800, FADE=0.12;
var GEN=/\b(he|him|his|himself|man|guy)\b/i;   /* (one rider; "guys" and "Man, look at that" are nobody's) */
var BASE=(function(){ try{ var d=g.document, s=d&&d.currentScript&&d.currentScript.src; if(s) return s.replace(/[^\/]*$/,""); }catch(e){} return ""; })();

/* ---------------- the texts ---------------- */
var TX=null, BYSIT=null;
function clean(s){ return String(s==null?"":s).replace(/\[[a-z ]+\]\s*/gi,"").replace(/\s+/g," ").trim(); }
function texts(){
  if(TX) return TX; var L=MX.Exchanges28; if(!Array.isArray(L)||!L.length) return null;
  TX={}; BYSIT={};
  L.forEach(function(x){
    if(!x||typeof x.id!=="string"||!Array.isArray(x.turns)||!x.turns.length) return;
    var t=x.turns.map(function(u){ return {w:u&&u.w==="A"?"A":"C",t:clean(u&&u.t)}; });
    var o={id:x.id,sit:String(x.sit||""),need:String(x.need||""),turns:t,gen:!!x.he||t.some(function(u){ return GEN.test(u.t.replace(/(^|[.!?]\s+)Man,/g,"$1")); })};
    TX[o.id]=o; (BYSIT[o.sit]=BYSIT[o.sit]||[]).push(o);
  });
  return TX;
}

/* ---------------- the recordings: the clip, its turns, in memory or not ---------------- */
function BC(){ return MX.BoothClips||null; }
function BD(){ var b=BC(); return b&&b._D||null; }
function clip(id){ var D=BD(), c=D&&D.idx&&D.idx.clips; return c&&c["D|"+id]||null; }
function pieceOf(e){ var D=BD(); return D&&D.slice===true?e[0]+":"+e[1]+":"+e[2]:String(e[0]); }
function inMem(id){ var e=clip(id), D=BD(); if(!e||!D) return false; var p=D.packs[pieceOf(e)]; return !!(p&&p.state==="ready"); }
function touch(id){ var e=clip(id), D=BD(); if(!e||!D) return; var p=D.packs[pieceOf(e)]; if(p&&p.state==="ready") p.used=nowMs(); }
function nowMs(){ return g.performance&&g.performance.now?g.performance.now():Date.now(); }
var TS={idx:null,state:"",map:null};
/* turns.json: only once the index has a clip of the two of them ("D|..."); every entry is checked against its text and its clip (else that exchange is not said) */
function loadTurns(){
  var D=BD(); if(!D||!D.idx) return; if(TS.idx===D.idx) return;
  TS.idx=D.idx; TS.map=null; TS.state="none";
  var c=D.idx.clips||{}, any=false; for(var k in c){ if(k.charAt(0)==="D"&&k.charAt(1)==="|"){ any=true; break; } }
  var f=(D.opt&&D.opt.fetch)||g.fetch; if(!any||typeof f!=="function"||!texts()) return;
  var idx=D.idx; TS.state="loading";
  Promise.resolve().then(function(){ return f(D.base+"turns.json"); }).then(function(r){ if(!r||!r.ok) throw new Error("http"); return r.json(); })
    .then(function(j){ if(TS.idx!==idx) return; TS.map=valid(j,idx); TS.state="ready"; },function(){ if(TS.idx!==idx) return; TS.state="none"; });
}
function valid(j,idx){
  var T=texts(), out={}; if(!j||typeof j!=="object"||!T) return out;
  for(var k in j){
    var m=/^D\|(x\d+)$/.exec(k); if(!m) continue; var x=T[m[1]], e=idx.clips[k], a=j[k]; if(!x||!e||!Array.isArray(a)||a.length!==x.turns.length) continue;
    var ok=true, prev=0, L=[];
    for(var i=0;i<a.length;i++){ var u=a[i], w=u&&u[0], at=u&&+u[2], end=u&&+u[3];
      if(!Array.isArray(u)||(w!=="A"&&w!=="C")||w!==x.turns[i].w||!(at>=0)||!(end>at)||at<prev-60||end>e[2]+120){ ok=false; break; }
      L.push({w:w,t:clean(u[1])||x.turns[i].t,at:Math.round(at),end:Math.round(end)}); prev=end; }
    if(ok&&L.length&&L[0].at<=600) out[m[1]]=L;
  }
  return out;
}
function turnsOf(id){ return TS.map&&TS.map[id]||null; }
function usable(id){ return !!(turnsOf(id)&&clip(id)); }
function anyUsable(){ var m=TS.map; if(!m) return false; for(var k in m) if(clip(k)) return true; return false; }
function msOf(id){ var e=clip(id); return e?e[2]:0; }

/* ---------------- the memory over races ---------------- */
var MEM={n:0,u:{},last:"",k:""}, memRead=false;
function ls(){ try{ return g.localStorage||null; }catch(e){ return null; } }
function memLoad(){ if(memRead) return; memRead=true; var L=ls(); if(!L) return; try{ merge(JSON.parse(L.getItem(KEY)||"null")); }catch(e){} }
function memSave(){ var L=ls(); if(!L) return; try{ L.setItem(KEY,JSON.stringify(MEM)); }catch(e){} }
function merge(o){
  if(!o||typeof o!=="object") return; var n=+o.n||0; if(n>MEM.n) MEM.n=n;
  if(o.u&&typeof o.u==="object") for(var k in o.u){ var v=+o.u[k]; if(/^x\d+$/.test(k)&&v>=0&&!(MEM.u[k]>=v)) MEM.u[k]=v; }
  if(typeof o.last==="string"&&n>=MEM.n) MEM.last=o.last; if(typeof o.k==="string"&&n>=MEM.n) MEM.k=o.k;
}
function ageOf(id){ var v=MEM.u[id]; return v==null?99:MEM.n-v; }

/* ---------------- what is said where: the cut point (asked by boothclips.js) ---------------- */
/* t0 = the clip's start on the audio clock, now = the audio clock (s): {at, fade} */
function cutAt(line,t0,now){
  var T=line&&line.xch&&line.xch.turns; if(!T||!T.length||!(t0>=0)) return null;
  var el=(now-t0)*1000;
  for(var i=0;i<T.length;i++){ var u=T[i];
    if(el<u.at) return {at:now,fade:0.012};   /* (between two turns: nothing is speaking) */
    if(el<=u.end) return (u.end-el)<=CUTW?{at:t0+u.end/1000,fade:0.012}:{at:now,fade:FADE}; }
  return {at:now,fade:0.012};
}

/* ---------------- the caption: speaker and words at every turn ---------------- */
var hooked=null, TJ={tm:0,raf:0,go:null};
function hookVoice(){
  var V=g.BGVoice; if(!V||hooked===V||typeof V.onStart!=="function"||typeof V.onEnd!=="function") return;
  hooked=V;
  V.onStart(function(it){ var L=it&&it.line; if(!L||!L.xch) return; turnsGo(V,L); });
  V.onEnd(function(it){ var L=it&&it.line; if(!L||!L.xch) return; turnsStop(); });
}
function turnsStop(){ if(TJ.tm) clearTimeout(TJ.tm); if(TJ.raf&&g.cancelAnimationFrame) g.cancelAnimationFrame(TJ.raf); TJ.tm=0; TJ.raf=0; TJ.go=null; }
/* each turn's words go up when the AUDIO clock reaches the turn: checked by a timer and on every frame the page draws (a busy page runs its timers late; one frame late at most, never early) */
function turnsGo(V,L){
  turnsStop();
  var T=L.xch.turns, b=BC(), cx=null, t0=0, base=nowMs(), i=1;
  try{ var la=b&&b.last&&b.last(), c=b&&b._ctx&&b._ctx(); if(la&&c&&la.units&&la.units[0]===L.units[0]&&la.t0>=0){ cx=c; t0=la.t0; base=nowMs()+(la.t0-c.currentTime)*1000; } }catch(e){}
  function el(){ return cx?(cx.currentTime-t0)*1000:nowMs()-base; }
  function say(u){ try{ if(V.turn) V.turn(u.w==="A"?"b":"a",u.t); }catch(e){} }
  function step(){ if(TJ.go!==step) return; if(TJ.tm) clearTimeout(TJ.tm); if(TJ.raf&&g.cancelAnimationFrame) g.cancelAnimationFrame(TJ.raf); TJ.tm=0; TJ.raf=0; var e=el(); while(i<T.length&&e>=T[i].at){ say(T[i]); i++; } if(i>=T.length){ TJ.go=null; return; } arm(); }
  function arm(){ var w=Math.max(0,T[i].at-el()); TJ.tm=setTimeout(step,w+1); if(g.requestAnimationFrame) TJ.raf=g.requestAnimationFrame(step); }
  TJ.go=step; say(T[0]); if(T.length>1) arm(); else TJ.go=null;
}

/* ---------------- the commentator's side ---------------- */
var BIG={crash_remount:1,crash_out:1,crash_pile:1,multi_crash:1,lead_change:1,last_lap_battle:1,white_flag:1,checkered:1,photo_finish:1};
/* the calls an exchange may answer (the call first, then the two of them about it), most particular first */
var ANS={board_30:["gate_wait"],gate_drop:["first_turn","gate_drop"],holeshot:["mud_start","small_class","holeshot"],
  lead_change:["answer_back","pass_inside","pass_outside","pass_lead"],last_lap_battle:["answer_back","pass_inside","pass_outside"],
  track_pass:["answer_back","pass_inside","pass_outside","comeback","charge_begins"],pass_top:["answer_back","pass_inside","pass_outside","comeback","charge_begins"],
  big_move:["comeback","charge_begins","pass_inside","pass_outside"],line_end:["pass_try_fails","answer_back","pass_inside","pass_outside","comeback","charge_begins"],
  line_go:["pass_try_fails"],line_wide:["mistake"],
  crash_remount:["first_turn_crash","fall_leader","fall_other"],crash_out:["first_turn_crash","fall_leader","fall_other"],crash_pile:["first_turn_crash","fall_leader","fall_other"],multi_crash:["first_turn_crash","fall_leader","fall_other"],
  checkered:["finish_close","finish_alone"],photo_finish:["finish_close","finish_alone"]};
/* the texts whose first turn IS the call ("New leader! The lead just changed hands!", "Down! Somebody's down!"): never after Adam's own call of the same thing (he would say it twice);
   said in place of the call, and for a rider only when a line has named him just before (the gate, the flags and two to go name nobody) */
var SAYS={x002:1,x041:1,x080:1,x053:1,x009:1,x087:1,x021:1,x060:1,x033:1,x027:1,x086:1,x024:1,x016:1,x020:1,x007:1,x085:1,
  x006:1,x045:1,x084:1,x023:1,x062:1,x012:1,x051:1,x090:1};
/* calls an exchange may be said IN PLACE of */
var INST={gate_drop:["gate_drop"],laps_to_go:["two_to_go"],white_flag:["white_flag","white_flag_alone"],lead_change:["pass_lead"],
  crash_remount:["fall_leader","fall_other"],crash_out:["fall_leader","fall_other"],crash_pile:["first_turn_crash","fall_leader","fall_other"],multi_crash:["first_turn_crash","fall_leader","fall_other"]};   /* (never the flag's call: the winner's name comes first) */
/* the situations about one rider or two that the words do not point at ("that one", "a favorite", "somebody"): only when the last line that named anybody named him */
var WHO={bad_start:1,comeback:1,charge_begins:1,mistake:1,back_up:1,fall_other:1,fall_leader:1,answer_back:1,pass_inside:1,pass_outside:1,pass_try_fails:1,pass_lead:1,finish_close:1,finish_alone:1,white_flag:1,white_flag_alone:1};
/* families: two quiet-moment exchanges of one family are 150 s apart at least */
var FAM={quiet:"alone",stretching:"alone",lapped_traffic:"alone",white_flag_alone:"alone",rough_track:"track",whoops:"track",mud_start:"start",
  lead_early_fight:"front",fight_lead:"front",closing:"front",last_corners:"front",two_to_go:"front",white_flag:"front",
  gate_wait:"start",gate_drop:"start",first_turn:"start",holeshot:"start",small_class:"start",lap_one_wild:"start",first_turn_crash:"start",settling:"start",bad_start:"start",
  fight_pack:"pack",fight_podium:"pack",last_transfer:"pack",charge_begins:"mover",comeback:"mover",mistake:"mover",
  fall_leader:"fall",fall_other:"fall",back_up:"fall",pass_lead:"pass",pass_inside:"pass",pass_outside:"pass",answer_back:"pass",pass_try_fails:"pass",pass_rough:"pass",finish_close:"end",finish_alone:"end"};
/* an answer to the drop call is Eric's (Adam's own "they're gone" would say the call twice) */
var FIRST={gate_drop:"A"};
/* situations of a quiet moment (no call): looked at when the talk would speak */
var TALK=["last_corners","back_up","whoops","lap_one_wild","bad_start","mud_start","small_class","lead_early_fight","settling","fight_lead","closing","fight_podium","last_transfer","fight_pack","comeback","charge_begins","lapped_traffic","mistake","stretching","rough_track","quiet"];
/* what the picture is about (setStory) and the talk topic it tells */
var STORY={gate_wait:"start",gate_drop:"start",first_turn:"start",holeshot:"holeshot",first_turn_crash:"crash",mud_start:"start",small_class:"battle",lap_one_wild:"start",bad_start:"pass",settling:"battle",lead_early_fight:"battle-lead",
  fight_lead:"battle-lead",pass_lead:"lead-change",answer_back:"pass",closing:"battle-lead",quiet:"leader",mistake:"pass",white_flag:"white-flag",white_flag_alone:"white-flag",two_to_go:"battle-lead",last_corners:"last-lap",
  finish_close:"checkered",finish_alone:"checkered",fall_leader:"crash",fall_other:"crash",back_up:"crash",pass_inside:"pass",pass_outside:"pass",pass_rough:"pass",pass_try_fails:"pass",fight_podium:"battle",stretching:"runaway",
  fight_pack:"battle",comeback:"pass",charge_begins:"pass",lapped_traffic:"leader",whoops:"battle",rough_track:"leader",last_transfer:"bubble"};
var TOPIC={fight_lead:["battle","leader"],lead_early_fight:["battle","leader"],closing:["battle","leader"],two_to_go:["battle","leader"],last_corners:["battle","leader"],white_flag:["battle","leader"],fight_podium:["battle","top5"],
  fight_pack:["pack","battle"],whoops:["battle"],quiet:["leader","top5"],stretching:["leader"],white_flag_alone:["leader"],lapped_traffic:["leader"],settling:["top5"],lap_one_wild:["top5"],fall_leader:["crash"],fall_other:["crash"],
  first_turn_crash:["crash"],back_up:["crash"],rough_track:["venue"],last_transfer:["battle"],comeback:["pack"],charge_begins:["pack"],bad_start:["top5"]};
/* the queued ordinary lines about the same thing (dropped when the exchange goes on) */
var SAME={battle:/^(talk_battle|talk_leader|talk_top5|lead_battle|running_order|midpack_battle|bubble|last_lap_lead|runaway)$/,leader:/^(talk_leader|talk_top5|runaway|running_order|lead_battle)$/,
  crash:/^(talk_crash)$/,start:/^(talk_open|first_lap_order)$/,top5:/^(talk_top5|running_order|first_lap_order)$/,pack:/^(talk_battle|midpack_battle)$/};

function attach(api){
  if(!api||!api.A) return null;
  memLoad(); texts();
  var A=api.A, ST={lastAt:-1e9,gapMs:GAP0,raceKey:null,H:[],P:[],lap1:null,armT:-1e9,warmT:-1e9,warming:false,want:[],back:{},sec:null,wet:{},wetKey:"",xq:null};
  function on(){ var b=BC(); try{ return !!(api.rec()&&b&&b.on&&b.on()&&TS.state==="ready"&&anyUsable()); }catch(e){ return false; } }
  function T(){ try{ return api.T(); }catch(e){ return null; } }
  function rnd(){ return api.rnd(); }

  /* ----- the race as the picture shows it: the order on the track, the gaps on the track ----- */
  var SN=null;
  function snap(){
    var r=A.race, R=A.R, TM=T(); if(!r||!R||!R.tm||!TM||!r.gated||r.sim) return null;
    var cl=null; try{ cl=api.clock(); }catch(e){ cl=null; } if(cl==null) return null;
    if(SN&&SN.cl===cl&&SN.R===R&&SN.k===R.tm.k) return SN;
    var rows=null; try{ rows=api.rows(cl); }catch(e){ rows=null; } if(!rows||!rows.length) return null;
    var ph=[], dn=[]; rows.forEach(function(x){ if(x.dnf||x.status==="out"||x.status==="pits"||x.ft!=null) return; if(x.status==="run") ph.push(x); else if(x.status==="down") dn.push(x); });
    ph.sort(function(a,b){ return (b.pr-a.pr)||(a.place-b.place); });
    var lead=ph[0]||null, done=lead?Math.floor(lead.pr):0, Lt=null;
    try{ if(api.lapsKnown()) Lt=R.tm.Lf>0?R.tm.Lf:(!R.tm.fmt&&R.tm.L>0?R.tm.L:null); }catch(e){ Lt=null; }
    SN={cl:cl,R:R,k:R.tm.k,rows:rows,ph:ph,dn:dn,lead:lead,done:done,frac:lead?lead.pr-done:0,Lt:Lt,left:Lt!=null?Lt-done:null,gc:{},n:rows.length};
    SN.over=!!r.flagged||rows.some(function(x){ return x.ft!=null||x.status==="fin"; });   /* (the winner is across the line: no more talk about the racing) */
    /* a race on the clock ("30 minutes and two laps"): until the clock runs out the laps are not known; reckoned from the clock and the leader's pace so far */
    var fm=R.tm.fmt; if(Lt==null&&fm&&fm.min>0&&lead){ var pr0=lead.pr, avg=pr0>=0.5?cl/pr0:(R.tm.p>0?R.tm.p*1000:0); if(avg>0){ var rr=(fm.min*60000-cl)/avg, fr=pr0-Math.floor(pr0), nn=rr>=1-fr?Math.floor(rr-(1-fr))+1:0; SN.leftE=nn+1+(fm.plus|0); SN.LtE=done+SN.leftE; } }
    return SN;
  }
  function lf(S){ return S.left!=null?S.left:(S.leftE!=null?S.leftE:null); }   /* the laps left (with the one ridden now), known or reckoned from the clock */
  /* how far b is behind a on the track (s): the time since a was where b is now */
  function gapOf(S,a,b){ if(!a||!b) return null; if(a.pr<b.pr){ var x=a; a=b; b=x; } var ta=null; try{ ta=T().timeAt(A.R,a.s,b.pr); }catch(e){ ta=null; } return ta==null?null:Math.max(0,Math.round(S.cl-ta)/1000); }
  function gp(S,i){ if(i in S.gc) return S.gc[i]; var v=S.ph[i]&&S.ph[i-1]?gapOf(S,S.ph[i-1],S.ph[i]):null; S.gc[i]=v; return v; }

  /* ----- what the race has done lately (race clock, sampled four times a second): the order, the passes ----- */
  function sample(S){
    var H=ST.H, c=S.cl, last=H[H.length-1]; if(last&&c>=last.c&&c-last.c<250) return; if(last&&c<last.c-1500){ ST.H=H=[]; ST.P=[]; last=null; }
    var o=S.ph.map(function(x){ return x.s; }), gs=[]; for(var i=1;i<Math.min(17,S.ph.length);i++) gs.push(gp(S,i));
    if(last){ var pi={}; last.o.forEach(function(s,i2){ pi[s]=i2; });
      for(var a=0;a<o.length;a++) for(var b=a+1;b<o.length;b++){ var A1=pi[o[a]], B1=pi[o[b]]; if(A1!=null&&B1!=null&&A1>B1) ST.P.push({a:o[a],d:o[b],c:c,pos:a+1}); } }
    H.push({c:c,o:o,g:gs,done:S.done}); while(H.length&&c-H[0].c>75000) H.shift(); while(ST.P.length&&c-ST.P[0].c>90000) ST.P.shift();
    if(!ST.lap1&&S.done>=1) ST.lap1={all:o.slice()};
    if(!ST.at20&&c>=20000) ST.at20=o.slice();   /* (the order just after the start: who started badly) */
    if(ST.t1At==null){ var tm1=A.R&&A.R.tm; if(tm1&&tm1.t1>0&&S.lead&&S.done===0&&S.lead.pr>=tm1.t1) ST.t1At=c; }   /* (when the leader went through the first turn) */
  }
  function passesSince(c0,maxPos){ return ST.P.filter(function(p){ return p.c>=c0&&(maxPos==null||p.pos<=maxPos); }); }
  /* every sample of the last sec seconds passes fn (and they cover that time) */
  function held(S,sec,fn){ var H=ST.H, from=S.cl-sec*1000, n=0, first=null; for(var i=H.length-1;i>=0;i--){ var h=H[i]; if(h.c<from) break; if(!fn(h)) return false; n++; first=h.c; } return n>=2&&first!=null&&first<=from+Math.max(1000,sec*250); }
  function placeAt(s,c){ var H=ST.H, best=null; for(var i=H.length-1;i>=0;i--){ if(H[i].c<=c){ best=H[i]; break; } } if(!best) return null; var k=best.o.indexOf(s); return k<0?null:k+1; }
  /* the race model's own moments (racecraft tries, wide moments, falls) between two clock times */
  function evs(c0,c1,kind){ var tm=A.R&&A.R.tm, out=[]; if(!tm||!tm.ev) return out; tm.ev.forEach(function(bk){ (bk.ev||[]).forEach(function(e){ if(e&&e.e===kind&&e.t>=c0&&e.t<=c1) out.push(e); }); }); return out; }
  function fellSince(s,c0){ return evs(c0,1e12,"crash").some(function(e){ return e.s===s; }); }
  function pileNear(c0,c1){ var tm=A.R&&A.R.tm; if(!tm||!tm.ev) return false; var hit=false; tm.ev.forEach(function(bk){ (bk.ev||[]).forEach(function(e){ if(e&&(e.e==="pileup"||(e.e==="crash"&&e.pile))&&(e.t==null||(e.t>=c0&&e.t<=c1))) hit=true; }); }); return hit; }

  /* ----- the race: its kind, its class, its ground ----- */
  function sid(){ var r=A.race, G=A.G; return String((r&&(r.sid||r.cls))||(G&&(G.sid||G.id))||A.sid||""); }
  function stadium(){ var G=A.G; return !!G&&G.series!=="mx"&&!/^mx-/.test(sid()); }
  function small(){ return /^(sx|mx|smx)-\d{4}-[sewm]$/.test(sid()); }
  function heat(){ var r=A.race; return !!r&&!r.isFinal&&r.cut>0; }
  function wet(){
    var G=A.G; if(!G) return 0; var k=String(sid())+"|"+G.ri; if(typeof MX.Exchanges._wet==="function"){ try{ return +MX.Exchanges._wet(G)||0; }catch(e){ return 0; } }
    if(k in ST.wet) return ST.wet[k]==null?0:ST.wet[k];
    ST.wet[k]=null;   /* (the mood's module is a module: asked once a round, the answer comes a moment later) */
    try{ var c=G.cal&&G.cal[G.ri], yr=+G.year||+String(c&&c.date||"").slice(0,4)||0, pk=MX.Layouts&&c?MX.Layouts.pick(G.series,yr,c.n||G.ri+1,c,null,0):null, lk=pk&&pk.look;
      if(lk&&BASE&&g.document){ lk=Object.assign({},lk,{date:c.date,venue:c.venue,city:c.city,state:c.state,year:yr}); (new Function("u","return import(u)"))(BASE+"r3d-mood.js").then(function(m){ try{ var mo=m.moodOf(lk); ST.wet[k]=+(mo&&mo.wet!=null?mo.wet:lk.wet)||0; }catch(e){ ST.wet[k]=0; } },function(){ ST.wet[k]=0; }); } }catch(e){}
    return 0;
  }
  function need(x){ var n=x.need; if(!n) return true; if(n==="stadium") return stadium(); if(n==="outdoor") return !stadium(); if(n==="mud") return wet()>=0.5; if(n==="small") return small(); if(n==="heat") return heat(); return false; }
  function home(ss){ return (ss||[]).some(function(s){ try{ return api.human(s); }catch(e){ return false; } }); }
  function bigName(s){
    var id=null, R=null; try{ id=api.seat(s); R=id!=null?api.rider(id):null; }catch(e){ R=null; } if(!R) return false;
    var G=A.G, m=A.rmap||[], pts=G&&G.pts; if(pts){ var mine=+pts[id]||0, better=0, any=false; m.forEach(function(o){ var p=+pts[o]||0; if(p>0) any=true; if(o!==id&&p>mine) better++; }); if(any) return mine>0&&better<3; }
    return R.pos>0&&R.pos<=3;
  }
  function trend(S,a,b){ try{ return api.trend(a.s,b.s,S.cl,gapOf(S,a,b)); }catch(e){ return null; } }
  function whoops(){   /* where the whoops are, as share of a lap (the 3D track's sections), or null */
    var t=A.track||{}, key=t.layout||t.sectionAt; if(ST.sec&&ST.sec.key===key) return ST.sec.w; var w=null;
    try{ var F=t.layout&&t.layout.features; if(F&&F.length) F.forEach(function(f){ if(!w&&f&&f.k==="whoops"&&f.f1>f.f0) w=[f.f0,f.f1]; });
      if(!w&&typeof t.sectionAt==="function"){ var a=-1; for(var i=0;i<=200;i++){ var q=t.sectionAt(i/200), ty=q&&String(q.type||q.k||""); if(/whoop/i.test(ty)){ if(a<0) a=i/200; } else if(a>=0){ w=[a,i/200]; break; } } } }catch(e){ w=null; }
    ST.sec={key:key,w:w}; return w;
  }

  /* ===== THE SITUATIONS: each is TRUE only when this test passes at the second it would be said (c.ev = the call it answers or stands in for; c.S = the track now) ===== */
  var SIT={
    /* at the gate: the 30-second board has just been called (not at the Fast speed, whose gate is too short) */
    gate_wait:function(c){ var r=A.race; return r&&!r.gated&&c.ev==="board_30"&&api.o.speed!=="fast"?{riders:[]}:null; },
    /* the drop (in place of the drop call, or its answer): no pile-up in the first turn */
    gate_drop:function(c){ return c.ev==="gate_drop"&&!pileNear(-1,30000)?{riders:[]}:null; },
    /* after the drop call: the field has not reached turn 1 yet (the holeshot is the next call and must be far enough) */
    first_turn:function(c){ var tm=A.R&&A.R.tm, S=c.S; if(c.ev!=="gate_drop"||pileNear(-1,30000)) return null; if(S&&S.lead&&tm&&tm.t1>0&&S.lead.pr>=tm.t1*0.85) return null; return {riders:[]}; },
    /* after the holeshot call: the holeshot rider leads on the track, clear of second (0.35 s), nobody down in the turn */
    holeshot:function(c){ var S=c.S, tm=A.R&&A.R.tm; if(c.ev!=="holeshot"||!S||!S.lead||S.done>0) return null; if(tm&&tm.hs>=0&&S.lead.s!==tm.hs) return null; var g1=gp(S,1); if(g1==null||g1<0.35||pileNear(-1,S.cl+3000)||S.dn.length) return null; return {riders:[S.lead.s]}; },
    /* a fall call in the first turn: two riders or more down on the first lap, before the leader is a quarter round */
    first_turn_crash:function(c){ var S=c.S, tm=A.R&&A.R.tm; if(!S||S.done>0||!BIG[c.ev]||c.ev==="lead_change"||c.ev==="white_flag"||c.ev==="checkered"||c.ev==="photo_finish"||c.ev==="last_lap_battle") return null;
      var lim=(tm&&tm.t1>0?tm.t1:0.15)+0.12; if(S.lead&&S.lead.pr>lim+0.15) return null; var cr=evs(-1,S.cl+500,"crash"), down={}; cr.forEach(function(e){ down[e.s]=1; }); var ds=Object.keys(down).map(Number);
      if(ds.length<2&&!pileNear(-1,S.cl+500)) return null; if(S.ph.length<4) return null; return {riders:ds.slice(0,3)}; },
    /* mud: a wet day (the mood's ground 0.5 or wetter), the first lap, a pack of five within 3 s of the leader throwing it */
    mud_start:function(c){ var S=c.S; if(!S||S.done>0||!S.lead) return null; if(c.ev&&c.ev!=="holeshot") return null; var n=0; for(var i=1;i<S.ph.length&&i<12;i++){ var gg=gapOf(S,S.lead,S.ph[i]); if(gg!=null&&gg<=3) n++; } return n>=5?{riders:[S.lead.s]}:null; },
    /* the small class (125 / 250 / Lites) in its first two laps: three bikes within 1.5 s in the top six */
    small_class:function(c){ var S=c.S; if(!S||S.done>1||S.ph.length<4) return null; if(c.ev&&c.ev!=="holeshot") return null; for(var i=0;i+2<Math.min(6,S.ph.length);i++){ var gg=gapOf(S,S.ph[i],S.ph[i+2]); if(gg!=null&&gg<=1.5) return {riders:[S.ph[i].s,S.ph[i+1].s,S.ph[i+2].s]}; } return null; },
    /* the first lap, the leader through the first turn: five places or more changed hands in the top ten in the last 8 s, all of them after the first turn (2026-12-28: before it, the start straight's order is no "wild first lap") */
    lap_one_wild:function(c){ var S=c.S; if(!S||S.done>0||c.ev||ST.t1At==null) return null; var n=passesSince(Math.max(S.cl-8000,ST.t1At),10).length; return n>=5?{riders:S.ph.slice(0,4).map(function(x){ return x.s; })}:null; },
    /* a big name (top three of the points, or of the year when there are none yet) 8th or worse on the first two laps, still riding, not after a fall of his, and he was that far back after the start too */
    bad_start:function(c){ var S=c.S, r=A.race; if(!S||S.done>1||c.ev||!r||!r.hsCalled||S.ph.length<12) return null; var lim=Math.max(8,Math.round(S.ph.length/3));
      for(var i=lim-1;i<S.ph.length;i++){ var s=S.ph[i].s; if(!bigName(s)||fellSince(s,-1)) continue; var p0=ST.at20?ST.at20.indexOf(s)+1:0; if(p0>=lim) return {riders:[s]}; } return null; },
    /* laps 2 and 3: nobody passed in the top six for 12 s, every gap in the top six between 0.3 and 4 s, no fall for 15 s */
    settling:function(c){ var S=c.S; if(!S||c.ev||S.done<1||S.done>2||S.ph.length<6) return null; if(passesSince(S.cl-12000,6).length||evs(S.cl-15000,S.cl,"crash").length) return null; for(var i=1;i<6;i++){ var gg=gp(S,i); if(gg==null||gg<0.3||gg>4) return null; } return {riders:S.ph.slice(0,3).map(function(x){ return x.s; })}; },
    /* laps 1 to 3: second within 0.6 s of the leader now and within 1.0 s for 6 s, the same two, no change for the lead in that time */
    lead_early_fight:function(c){ var S=c.S; if(!S||c.ev||S.done>2||S.ph.length<2) return null; var g1=gp(S,1), a=S.ph[0].s, b=S.ph[1].s; if(g1==null||g1>0.6) return null;
      if(!held(S,6,function(h){ return h.o[0]===a&&h.o[1]===b&&h.g[0]!=null&&h.g[0]<=1.0; })) return null; return {riders:[a,b]}; },
    /* from lap 3 on, not on the last two laps: second within 0.7 s now, the same two within 1.2 s for 15 s */
    fight_lead:function(c){ var S=c.S; if(!S||c.ev||S.done<2||(lf(S)!=null&&lf(S)<3)||S.ph.length<2) return null; var g1=gp(S,1), a=S.ph[0].s, b=S.ph[1].s; if(g1==null||g1>0.7) return null;
      if(!held(S,15,function(h){ return h.o[0]===a&&h.o[1]===b&&h.g[0]!=null&&h.g[0]<=1.2; })) return null; return {riders:[a,b]}; },
    /* the answer to the call of a new leader (not the last lap's): the new leader leads on the track now, the old one did not fall */
    pass_lead:function(c){ var S=c.S, s=c.subj; if(!S||c.ev!=="lead_change"||!S.lead||(s!=null&&S.lead.s!==s)) return null; var p=passesSince(S.cl-8000,1).filter(function(x){ return x.a===S.lead.s; })[0];
      if(!p||fellSince(p.d,S.cl-8000)) return null; return {riders:[p.a,p.d]}; },
    /* a pass called, and the one passed had passed this same rider in the 45 s before */
    answer_back:function(c){ var S=c.S; if(!S) return null; var p=lastPass(c,S); if(!p) return null; var back=ST.P.some(function(x){ return x.a===p.d&&x.d===p.a&&x.c<p.c-300&&x.c>=p.c-45000; }); return back?{riders:[p.a,p.d]}:null; },
    /* the gap from second to the leader came down 0.4 s or more over the last laps at the line, and is 0.8 to 3 s now (not there yet), laps 3 to the one before the last */
    closing:function(c){ var S=c.S; if(!S||c.ev||S.done<2||(lf(S)!=null&&lf(S)<2)||S.ph.length<2) return null; var g1=gp(S,1); if(g1==null||g1<0.8||g1>3) return null; var tr=trend(S,S.ph[0],S.ph[1]); return tr&&tr.kind==="closing"?{riders:[S.ph[1].s,S.ph[0].s]}:null; },
    /* from lap 3, not near the end: the leader 2.5 s or more clear, no two of the top ten within 0.6 s, no pass in the top ten for 20 s, no fall for 20 s */
    quiet:function(c){ var S=c.S; if(!S||c.ev||S.done<2||(lf(S)!=null&&lf(S)<3)||S.ph.length<3) return null; var g1=gp(S,1); if(g1==null||g1<2.5) return null;
      for(var i=1;i<Math.min(10,S.ph.length);i++){ var gg=gp(S,i); if(gg!=null&&gg<0.6) return null; } if(passesSince(S.cl-20000,10).length||evs(S.cl-20000,S.cl,"crash").length) return null; return {riders:[S.ph[0].s]}; },
    /* a rider of the top eight ran wide or lost his line in the last 3 s (the race model's "wide"), and stayed up */
    mistake:function(c){ var S=c.S; if(!S) return null; var w=evs(S.cl-3000,S.cl+200,"wide"), top={}; S.ph.slice(0,8).forEach(function(x){ top[x.s]=1; }); for(var i=w.length-1;i>=0;i--){ var e=w[i]; if(top[e.s]&&!fellSince(e.s,e.t-500)) return {riders:[e.s]}; } return null; },
    /* the white flag (in place of its call): second within 1.0 s */
    white_flag:function(c){ var S=c.S; if(!S||c.ev!=="white_flag"||S.ph.length<2) return null; var g1=gp(S,1); return g1!=null&&g1<=1.0?{riders:[S.ph[0].s,S.ph[1].s]}:null; },
    /* the white flag (in place of its call): the leader 3 s or more clear */
    white_flag_alone:function(c){ var S=c.S; if(!S||c.ev!=="white_flag"||!S.lead) return null; var g1=gp(S,1); return g1==null||g1>=3?{riders:[S.lead.s]}:null; },
    /* two laps to go (in place of that call): second within 1.5 s */
    two_to_go:function(c){ var S=c.S, r=A.race; if(!S||c.ev!=="laps_to_go"||!r||r.len-r.lap+1!==2||S.ph.length<2) return null; var g1=gp(S,1); return g1!=null&&g1<=1.5?{riders:[S.ph[0].s,S.ph[1].s]}:null; },
    /* the last lap, the leader 70% round or more, second within 0.5 s now and within 0.8 s for 5 s, the same two */
    last_corners:function(c){ var S=c.S, r=A.race; if(!S||c.ev||!r||!(S.left===1||r.lap>=r.len)||S.frac<0.7||S.ph.length<2) return null; var g1=gp(S,1), a=S.ph[0].s, b=S.ph[1].s; if(g1==null||g1>0.5) return null;
      return held(S,5,function(h){ return h.o[0]===a&&h.o[1]===b&&h.g[0]!=null&&h.g[0]<=0.8; })?{riders:[a,b]}:null; },
    /* after the checkered call: won by 0.4 s or less */
    finish_close:function(c){ var m=margin(); return (c.ev==="checkered"||c.ev==="photo_finish")&&m&&m.d<=0.4?{riders:[m.w,m.s]}:null; },
    /* after the checkered call: won by 4 s or more */
    finish_alone:function(c){ var m=margin(); return (c.ev==="checkered"||c.ev==="photo_finish")&&m&&m.d>=4?{riders:[m.w]}:null; },
    /* a fall call: the one who went down was leading on the track just before */
    fall_leader:function(c){ var S=c.S, f=lastFall(c,S); if(!f) return null; var p=placeAt(f.s,f.t-400); return p===1?{riders:[f.s]}:null; },
    /* a fall call: a rider of the top twelve, not the leader, not in the first turn's pile, with somebody within 1.5 s behind him as he went down */
    fall_other:function(c){ var S=c.S, f=lastFall(c,S); if(!f||f.pile) return null; var p=placeAt(f.s,f.t-400); if(p==null||p<2||p>12) return null; var h=sampleAt(f.t-400); if(!h) return null; var k=h.o.indexOf(f.s); return k>=0&&k<h.g.length&&h.g[k]!=null&&h.g[k]<=1.5?{riders:[f.s]}:null; },
    /* a rider of the top fifteen who went down gets going again, now (up to 2.5 s after), with three laps or more to go */
    back_up:function(c){ var S=c.S; if(!S||c.ev||(lf(S)!=null&&lf(S)<3)) return null; var cr=evs(S.cl-20000,S.cl,"crash"); for(var i=cr.length-1;i>=0;i--){ var e=cr[i]; if(e.kind!=="remount"||!(e.up>0)||S.cl<e.up||S.cl>e.up+2500) continue; var p=placeAt(e.s,e.t-400); if(p!=null&&p<=15&&S.ph.some(function(x){ return x.s===e.s; })) return {riders:[e.s]}; } return null; },
    /* a pass called, made up the inside (the race model's kind "inside" or "under") */
    pass_inside:function(c){ var t=lastTry(c); return t&&t.res===1&&(t.kind==="inside"||t.kind==="under")?{riders:[t.a,t.d]}:null; },
    /* a pass called, made round the outside */
    pass_outside:function(c){ var t=lastTry(c); return t&&t.res===1&&t.kind==="outside"?{riders:[t.a,t.d]}:null; },
    /* they touched and both stayed up: the race model has no touching without a fall, so this is never true */
    pass_rough:function(){ return null; },
    /* the call of a try that did not come off (the model's near miss) in the top eight */
    pass_try_fails:function(c){ var S=c.S, t=lastTry(c); if(!t||t.res!==0||!S) return null; var p=placeAt(t.d,t.t); return p!=null&&p<=8?{riders:[t.a,t.d]}:null; },
    /* a final with a podium (not a single moto): third and fourth within 0.7 s now and 1.2 s for 10 s, the same two, from lap 3 */
    fight_podium:function(c){ var S=c.S, r=A.race; if(!S||c.ev||!r||!r.isFinal||r.kind==="moto"||S.done<2||S.ph.length<4) return null; var g3=gp(S,3), a=S.ph[2].s, b=S.ph[3].s; if(g3==null||g3>0.7) return null;
      return held(S,10,function(h){ return h.o[2]===a&&h.o[3]===b&&h.g[2]!=null&&h.g[2]<=1.2; })?{riders:[a,b]}:null; },
    /* the leader pulls away: 0.4 s or more over the last laps at the line, 2 s or more clear now */
    stretching:function(c){ var S=c.S; if(!S||c.ev||S.done<2||S.ph.length<2) return null; var g1=gp(S,1); if(g1==null||g1<2) return null; var tr=trend(S,S.ph[0],S.ph[1]); return tr&&tr.kind==="away"?{riders:[S.ph[0].s]}:null; },
    /* two (or three) riders from fifth to fifteenth within 0.5 s for 8 s, the same ones, while nobody fights in the top three */
    fight_pack:function(c){ var S=c.S; if(!S||c.ev||S.done<1||S.ph.length<6) return null; var g1=gp(S,1), g2=gp(S,2); if((g1!=null&&g1<=1)||(g2!=null&&g2<=1)) return null;
      for(var i=4;i<Math.min(15,S.ph.length);i++){ var gg=gp(S,i); if(gg==null||gg>0.5) continue; var a=S.ph[i-1].s, b=S.ph[i].s, k=i;
        if(held(S,8,function(h){ return h.o[k-1]===a&&h.o[k]===b&&h.g[k-1]!=null&&h.g[k-1]<=0.6; })){ var rs=[a,b], g3=gp(S,i+1); if(g3!=null&&g3<=0.5&&S.ph[i+1]) rs.push(S.ph[i+1].s); return {riders:rs}; } }
      return null; },
    /* twelfth or worse after lap 1 (or down since), six places better now and in the top twelve, a pass in the last 10 s, from lap 4 */
    comeback:function(c){ var S=c.S; if(!S||S.done<3||!ST.lap1) return null; var ps=passesSince(S.cl-10000,12); for(var i=ps.length-1;i>=0;i--){ var s=ps[i].a, p1=ST.lap1.all.indexOf(s)+1, now=placeOf(S,s); if(!now||now>12||!p1) continue; if(p1>=12&&p1-now>=6) return {riders:[s]}; } return null; },
    /* three places or more gained in the last minute, a pass in the last 8 s, in the top fifteen, laps 2 to half the race */
    charge_begins:function(c){ var S=c.S; if(!S||S.done<1||(S.Lt!=null&&S.done>S.Lt/2)) return null; var ps=passesSince(S.cl-8000,15); for(var i=ps.length-1;i>=0;i--){ var s=ps[i].a, now=placeOf(S,s), then=placeAt(s,S.cl-60000); if(now&&then&&then-now>=3) return {riders:[s]}; } return null; },
    /* a rider a lap down is just ahead of the leader on the track (he is there in 1.5 s at most: in the leader's picture), from lap 3 */
    lapped_traffic:function(c){ var S=c.S; if(!S||c.ev||S.done<2||!S.lead) return null; for(var i=1;i<S.ph.length;i++){ var x=S.ph[i], d=S.lead.pr-x.pr; if(d<0.5) continue; var k=Math.ceil(d), dx=x.pr+k-S.lead.pr; if(dx<=0||dx>0.15) continue;
      var ta=null; try{ ta=T().timeAt(A.R,S.lead.s,x.pr+k); }catch(e){ ta=null; } if(ta!=null&&ta-S.cl>=0&&ta-S.cl<=1500) return {riders:[S.lead.s]}; } return null; },
    /* a stadium: two of the top eight within 0.5 s, the first of them in the first part of the whoops now */
    whoops:function(c){ var S=c.S, w=whoops(); if(!S||c.ev||!w) return null; for(var i=1;i<Math.min(8,S.ph.length);i++){ var gg=gp(S,i); if(gg==null||gg>0.5) continue; var f=S.ph[i-1].pr-Math.floor(S.ph[i-1].pr); if(f>=w[0]&&f<=w[0]+(w[1]-w[0])*0.35) return {riders:[S.ph[i-1].s,S.ph[i].s]}; } return null; },
    /* outdoors: half the race or more done (its laps, known or reckoned from the clock), three laps or more to go, no fight for the lead (1 s) */
    rough_track:function(c){ var S=c.S; if(!S||c.ev||!S.lead||(lf(S)!=null&&lf(S)<3)) return null; var half=S.Lt!=null?S.done>=S.Lt/2:S.LtE!=null?S.done>=S.LtE/2:S.cl>=15*60000; if(!half) return null; var g1=gp(S,1); return g1==null||g1>1?{riders:[S.lead.s]}:null; },
    /* a heat or a last chance whose last spot goes to the main: the riders on it and just behind it within 1.5 s now and for 5 s, from lap 2 */
    last_transfer:function(c){ var S=c.S, r=A.race; if(!S||c.ev||!r||S.done<1) return null; var k=r.cut; if(!(k>=1)||S.ph.length<=k) return null; var a=S.ph[k-1].s, b=S.ph[k].s, gg=gp(S,k); if(gg==null||gg>1.5) return null;
      return held(S,5,function(h){ return h.o[k-1]===a&&h.o[k]===b&&h.g[k-1]!=null&&h.g[k-1]<=2; })?{riders:[a,b],toMain:r.tm>0&&r.cut===r.tm}:null; }
  };
  Object.keys(SIT).forEach(function(k){ if(/^finish_/.test(k)) return; var f=SIT[k]; SIT[k]=function(c){ return c&&c.S&&c.S.over?null:f(c); }; });   /* (2026-12-28) the winner is across the line: only the finish is talked about */
  function placeOf(S,s){ for(var i=0;i<S.ph.length;i++) if(S.ph[i].s===s) return i+1; return null; }
  function sampleAt(c){ var H=ST.H; for(var i=H.length-1;i>=0;i--) if(H[i].c<=c) return H[i]; return null; }
  function lastPass(c,S){ var s=c.subj; var ps=passesSince(S.cl-6000,12).filter(function(p){ return s==null||p.a===s; }); return ps[ps.length-1]||null; }
  function lastTry(c){ var S=c.S; if(!S) return null; var s=c.subj, ts=evs(S.cl-5000,S.cl+600,"try").filter(function(t){ return s==null||t.a===s; }); return ts[ts.length-1]||null; }
  function lastFall(c,S){ if(!S||!BIG[c.ev]||!/^(crash|multi)/.test(c.ev)) return null; var cr=evs(S.cl-7000,S.cl+500,"crash").filter(function(e){ return c.subj==null||e.s===c.subj; }); return cr[cr.length-1]||null; }
  function margin(){ var R=A.R, tm=R&&R.tm; if(!tm||!tm.r) return null; var f=[]; tm.r.forEach(function(x,s){ if(x&&x.fin&&x.fin.t>0) f.push({s:s,t:x.fin.t,l:x.fin.laps|0}); }); f.sort(function(a,b){ return (b.l-a.l)||(a.t-b.t); }); if(f.length<2||f[1].l!==f[0].l) return f.length?{w:f[0].s,s:null,d:99}:null; return {w:f[0].s,s:f[1].s,d:(f[1].t-f[0].t)/1000}; }

  /* ----- the choice: a usable exchange of that situation, in memory now, free for 10 races, whose words fit the riders ----- */
  function order(sit){
    var L=(BYSIT&&BYSIT[sit])||[], rk=String(A.race&&A.race.key||"")+"|"+MEM.n;
    return L.filter(function(x){ return usable(x.id)&&need(x)&&ageOf(x.id)>=AGE; }).sort(function(a,b){ return (ageOf(b.id)-ageOf(a.id))||(hs(rk+a.id)-hs(rk+b.id)); });
  }
  function hs(s){ var h=5381; s=String(s); for(var i=0;i<s.length;i++) h=((h<<5)+h+s.charCodeAt(i))|0; return Math.abs(h); }
  function pick(sit,riders,first,fl,mode){
    if(sit===MEM.last) return null;   /* never two of the same situation in a row */
    if(ST.sits&&ST.sits[sit]&&A.race&&A.race.gated) return null;   /* and each situation once a race */
    var L=order(sit); for(var i=0;i<L.length;i++){ var x=L[i]; if(first&&x.turns[0].w!==first) continue; if(x.gen&&home(riders)) continue; if(fl&&!fl(x)) continue;
      if(mode==="answer"&&SAYS[x.id]) continue; if(mode==="instead"&&!SAYS[x.id]) continue; if(!inMem(x.id)) continue; return x; }
    return null;
  }
  /* the riders the last lines named: the last line that named anybody, within ms (null = nobody named in that time) */
  function lastNamed(ms){ var H=A.hist||[]; for(var i=H.length-1;i>=0;i--){ var l=H[i]; if(A.now-(l.at||0)>ms) break; if(l.xch) return null; var n=(l.names||[]).map(function(x){ return x&&x.s!=null?x.s:x; }).filter(function(x){ return x!=null; }); if(n.length) return n; } return null; }
  function whoOK(sit,riders,ms){ if(!WHO[sit]||!riders||!riders.length) return true; var n=lastNamed(ms); return !!n&&riders.some(function(s){ return n.indexOf(s)>=0; }); }
  /* the next important call is at least the clip's length + 1 s after "due": the queue, the next lap's cards, the flag, and the falls and the passes at the front the model has ahead */
  function room(due,ms){
    var end=due+ms+1000, big=Infinity; try{ big=api.nextBigAt(due); }catch(e){} if(isFinite(big)&&big<end) return false;
    for(var i=0;i<A.q.length;i++){ var x=A.q[i]; if(x.xch||x.follow||x.post||x.build||x.after!=null||x.pri<2) continue; if(x.due<end&&x.exp>due) return false; }
    var r=A.race; if(r&&r.gated&&!r.hsCalled&&(r.lap|0)<=1){ var t1=r.t1At||(r.gateAt||0)+9000; if(t1>due-500&&t1<end) return false; }
    if(r&&r.flagged&&r.flagAt&&r.flagAt>due-300&&r.flagAt<end) return false;
    var S=snap(); if(S){ var c0=S.cl, c1=S.cl+(end-A.now)*rate(), top={}; S.ph.slice(0,12).forEach(function(x,k){ top[x.s]=k+1; });
      if(evs(c0+1,c1,"crash").some(function(e){ return top[e.s]; })) return false;
      if(evs(c0+1,c1,"try").some(function(e){ return e.res!==0&&top[e.d]&&top[e.d]<=3; })) return false; }
    return true;
  }
  function rate(){ var pc=null; try{ pc=api.o.clock?api.o.clock():null; }catch(e){ pc=null; } return pc&&pc.rate>0?pc.rate:1; }
  function spaced(){ return A.now-ST.lastAt>=ST.gapMs; }
  /* a race's share of the 90: about one for every three minutes of racing, 2 to 7 (each is said once in ten races: the next races must have theirs too) */
  function capOf(r){ var ms=r&&r.len>0&&r.lapS>0?r.len*r.lapS*1000:0, R=A.R, tm=R&&R.tm; if(tm&&tm.fmt&&tm.fmt.min>0) ms=tm.fmt.min*60000; if(!(ms>0)) ms=15*60000; return Math.max(2,Math.min(7,Math.round(ms/180000))); }
  /* answers to a call may take one more than the share (a call the race brings is worth more than a quiet moment) */
  function budget(kind){ if(!A.race||!A.race.gated) return true; var cap=ST.cap||3; return (ST.said|0)<(kind==="talk"?cap-1:cap+1); }
  function why(k){ var w=ST.why||(ST.why={}); w[k]=(w[k]|0)+1; return false; }
  /* the riders the picture must show: both of a fight, else the one it is about (the leader of a quiet race, the man coming through) */
  var TWO=/^(lead_early_fight|fight_lead|fight_podium|fight_pack|last_corners|last_transfer|whoops)$/;
  function picOf(riders,sit){ return (riders||[]).slice(0,TWO.test(sit||"")?2:1); }
  function camOK(riders,sit){
    var P=api.pic; if(!P) return true;
    try{ if(P.replaying&&P.replaying()) return false; if(P.crash&&P.crash()&&!/^(fall_|first_turn_crash|back_up)/.test(sit)) return false;
      riders=picOf(riders,sit); if(!riders.length) return true; var q=P.reach(riders); return q>=2||(q>0&&(!P.age||P.age()>=2.9)); }catch(e){ return true; }
  }
  /* (2026-12-28) the camera first, then the two of them: an exchange about riders the picture does not show asks for them and waits up to 3 s for the cut
     (and 0.9 s after it), as the commentator's own talk does; a fall's, the start's and the finish's take the picture they have; one said in place of a call never waits */
  function picHold(it,cut){
    var x=it.xch, P=api.pic, rs=picOf(x&&x.riders,x&&x.sit), r=A.race;
    if(!P||!rs.length||cut||!r||!r.gated||r.flagged||A.q.indexOf(it)<0||/^(fall_|first_turn|back_up|finish_|gate_|holeshot)/.test(x.sit)) return 0;
    var q=2, rp=false; try{ rp=!!(P.replaying&&P.replaying()); q=P.reach(rs); }catch(e){ return 0; }
    if(q>0&&!rp&&P.age&&P.age()>=99) return 0;   /* (no 3D picture on this screen: there is no camera to wait for; every exchange about riders waited for its cut and was dropped: none was ever heard over the drawn track) */
    if(q>=2) return it.picW&&P.age&&P.age()<0.9?1:0;
    if(!it.picW){ if(q<1||rp||typeof api.want!=="function") return -1; it.picW=A.now; it.exp=A.now+3000;
      try{ api.want({kind:STORY[x.sit]||"line",riders:rs,at:A.now,until:A.now+3000+(x.ms||msOf(x.id)),want:true,pri:it.pri}); }catch(e){} return 1; }
    return A.now<it.exp-300?1:-1;
  }

  /* ----- an exchange as a queue item ----- */
  function item(x,hit,due,ttl){
    var r=A.race, ms=msOf(x.id);
    return {id:++A.seq,ev:"exchange",role:"D",pri:2,rank:4,due:due,exp:due+ttl,ctx:null,key:null,after:null,delay:0,follow:false,race:r?r.key:null,lap:r?r.lap:0,build:false,post:false,stg:0,budget:false,
      story:STORY[x.sit]||null,subj:hit.riders||[],followP:0,ttlMs:ttl,alt:null,rc:A.race,rm:A.rmap,Rr:A.R,xch:{id:x.id,sit:x.sit,riders:hit.riders||[],ms:ms}};
  }
  function find(list,c,first,mode){
    for(var i=0;i<list.length;i++){ var sit=list[i], f=SIT[sit]; if(!f||!(BYSIT&&BYSIT[sit])) continue; var hit=null; try{ hit=f(c); }catch(e){ hit=null; if(api.o.debug) throw e; } if(!hit) continue;
      if(mode==="talk"&&FAM[sit]&&FAM[sit]===ST.fam&&A.now-ST.lastAt<150000){ why("fam:"+sit); continue; }
      if(mode!=="answer"&&!(mode==="instead"&&sit==="first_turn_crash")&&!whoOK(sit,hit.riders,mode==="instead"?8000:12000)){ why("who-"+mode+":"+sit); continue; }
      why("true-"+mode+":"+sit);   /* (an answer follows the call that named him) */
      var fl=null; if(sit==="last_transfer"&&!hit.toMain) fl=function(x){ return !/\bmain\b/i.test(x.turns.map(function(u){ return u.t; }).join(" ")); };   /* ("the last spot in the main" only where it goes to the main) */
      var x=pick(sit,hit.riders,first||(c.ev&&FIRST[sit])||null,fl,mode); if(x) return {x:x,hit:hit,sit:sit}; }
    return null;
  }

  /* ===== the commentator asks ===== */
  /* the call (role C) has just been made: the two of them about it, right after it (in place of the analyst's single line) */
  function answer(it,line){
    if(!on()||!it||!ANS[it.ev]) return false; if(!spaced()) return why("a-spaced"); if(!budget("answer")) return why("a-budget");
    var S=snap(); if(S) sample(S);
    var c={ev:it.ev,it:it,S:S,subj:it.subj&&it.subj.length?it.subj[0]:null}, f=find(ANS[it.ev],c,null,"answer"); if(!f) return why("a-none");
    var gap=f.x.turns[0].w==="C"?250:500, due=A.now+(line.est||1500)+gap, ms=msOf(f.x.id);
    if(!room(due,ms)) return why("a-room");
    if(!camOK(f.hit.riders,f.sit)&&!(it.subj&&it.subj.length)) return why("a-cam");
    var q=item(f.x,f.hit,due,2500); q.check=checker(f.sit,c); A.q.push(q); ST.xq=q;
    return true;
  }
  /* a call whose words the exchange says itself: the exchange now, in its place */
  var KIN={lead_change:/^(lead_change|last_lap_lead|last_lap_battle)$/,crash_remount:/^(crash_|multi_crash)/,crash_out:/^(crash_|multi_crash)/,crash_pile:/^(crash_|multi_crash)/,multi_crash:/^(crash_|multi_crash)/,white_flag:/^white_flag$/,laps_to_go:/^laps_to_go$/,gate_drop:/^gate_drop$/};
  function calledLately(ev,ms){ var re=KIN[ev], H=A.hist||[]; if(!re) return false; for(var i=H.length-1;i>=0;i--){ var l=H[i]; if(A.now-(l.at||0)>ms) break; if(re.test(l.ev||"")) return true; } return false; }
  function instead(it,cut){
    if(!on()||!it||!INST[it.ev]) return false; if(!spaced()) return why("i-spaced"); if(!budget("answer")) return why("i-budget");
    if(calledLately(it.ev,12000)) return why("i-said");   /* (the call of it was heard already: a second call is not replaced by "New leader!") */
    var S=snap(); if(S) sample(S);
    var c={ev:it.ev,it:it,S:S,subj:null}, f=find(INST[it.ev],c,it.ev==="gate_drop"?"C":null,"instead"); if(!f) return why("i-none");
    if(!room(A.now,msOf(f.x.id))) return why("i-room");
    var q=item(f.x,f.hit,A.now,2000);
    if(!emit(q,cut)) return false;
    A.q=A.q.filter(function(x){ return x!==it; }); try{ api.resolveAfter(it.id); }catch(e){}
    var tk=A.tk; if(tk&&tk.at&&A.race&&A.race.gated) tk.at.leader=A.now;
    if(it.ev==="white_flag"&&A.race) A.race.whiteSaid=true;
    if(f.sit==="pass_lead"&&f.hit.riders&&f.hit.riders.length){ try{ api.told(f.hit.riders[0]); }catch(e){} }   /* (the new leader was named by the line before: the commentator need not tell him again) */
    return true;
  }
  /* a quiet moment (the talk would speak now): the situations that last */
  function talk(t,roomMs){
    if(!on()) return false; if(!spaced()) return why("t-spaced"); if(!budget("talk")) return why("t-budget");
    var S=snap(); if(!S) return why("t-snap"); sample(S);
    var c={ev:null,it:null,S:S,subj:null}, f=find(TALK,c,null,"talk"); if(!f) return why("t-none");
    var ms=msOf(f.x.id); if(roomMs!=null&&roomMs<ms+1000) return why("t-roomTalk"); if(!room(A.now,ms)) return why("t-room");
    if(!camOK(f.hit.riders,f.sit)) return why("t-cam");
    var q=item(f.x,f.hit,A.now,1500); q.check=checker(f.sit,c);
    A.q.push(q); var ok=false; try{ ok=api.emit(q); }catch(e){ ok=false; } if(!ok) A.q=A.q.filter(function(x){ return x!==q; });
    return ok;
  }
  /* is it still true as it is about to be said (an answer waits for the call to end) */
  function checker(sit,c0){ return function(){ var S=snap(); if(!S&&A.race&&A.race.gated) return false; var c={ev:c0.ev,it:c0.it,S:S,subj:c0.subj}; try{ return !!SIT[sit](c); }catch(e){ return false; } }; }

  function prep(it){
    var x=it.xch, T0=x&&turnsOf(x.id); if(!T0) return null;
    return {ctx:{facts:{named:[],ev:"exchange"},slots:{},tags:{}},role:"D",out:{text:T0[0].t,say:T0[0].t,tpl:"xch "+x.id},who:"D",est:(x.ms||msOf(x.id))+60};
  }
  /* the line goes on air (from the commentator's emit) */
  function emit(it,cut){
    var x=it&&it.xch, T0=x&&turnsOf(x.id); if(!T0||!clip(x.id)||!inMem(x.id)||!on()) return false;
    if(it.check&&!it.check()) return false;
    var ph=picHold(it,cut); if(ph>0){ it.due=A.now+250; return "wait"; } if(ph<0){ why("e-unseen"); return false; }
    if(it.picW&&!room(A.now,msOf(x.id))) return why("e-room");   /* (it waited for its picture: the next important call must still be far enough) */
    var ms=msOf(x.id), last=T0[T0.length-1], lw=last.w==="A"?"b":"a", r=A.race;
    var line={id:"L"+(++A.id),who:"D",name:"",role:"D",text:T0[0].t,say:T0.map(function(u){ return u.t; }).join(" "),   /* (say: all of it, the voice's watchdog reckons the length from it; the caption shows one turn at a time) */pri:it.pri,interrupt:!!cut,ev:"exchange",tpl:"xch "+x.id,lap:r?r.lap:0,race:r?r.key:null,at:A.now,est:ms+60,
      ttl:Math.max(1000,it.exp-A.now),facts:{named:[],ev:"exchange",sit:x.sit},words:T0.map(function(u){ return u.t; }).join(" ").split(/\s+/).length,tier:"T1",lv:1,parts:null,follow:false,
      units:[x.id],unitsSay:[x.id],rec:true,names:[],xch:{id:x.id,sit:x.sit,riders:x.riders,turns:T0}};
    var b=A.booth, fin=/^finish_/.test(x.sit);
    b.cur={id:line.id,at:A.now,est:line.est,pri:it.pri,who:lw,done:false,ev:"exchange",lv:1,post:fin,stg:0,xch:x.id};
    b.until=A.now+line.est; b.run=1; b.lastWho=lw; b.lastPri=it.pri; b.lastEv="exchange"; b.homeLast={s:[],at:A.now};
    A.hist.push(line); if(A.hist.length>400) A.hist.shift();
    MEM.u[x.id]=MEM.n; MEM.last=x.sit; memSave(); (ST.sits=ST.sits||{})[x.sit]=1; ST.fam=FAM[x.sit]||"";
    try{ var bm=api.mem&&api.mem(); if(bm) bm.said("exchange","D","exchange "+x.id,""); }catch(e){}
    ST.lastAt=A.now; ST.gapMs=GAP0+rnd()*(GAP1-GAP0); if(r&&r.gated) ST.said=(ST.said|0)+1;
    /* the ordinary lines about the same thing wait: dropped, and the topic counts as told */
    var kinds=[]; (TOPIC[x.sit]||[]).forEach(function(k){ kinds.push(k); if(A.tk&&A.tk.at&&r&&r.gated) A.tk.at[k]=A.now; }); var st=STORY[x.sit]; if(st==="start") kinds.push("start"); if(st==="crash") kinds.push("crash");
    try{ api.dropQ(function(q){ if(q===it||q.xch||q.pri>=3||q.post||q.build||q.keep) return false; return kinds.some(function(k){ return SAME[k]&&SAME[k].test(q.ev||""); }); }); }catch(e){}
    try{ api.setStory(it,{story:{kind:STORY[x.sit]||"leader",riders:x.riders||[]},slots:{},facts:{named:[]},tags:{}},line); }catch(e){}
    A.q=A.q.filter(function(q){ return q!==it; }); try{ api.resolveAfter(it.id); }catch(e){}
    if(ST.xq===it) ST.xq=null;
    try{ api.say(line); }catch(e){}
    return true;
  }
  /* may a call cut the exchange that is speaking: the big moments only (the others wait the few seconds) */
  function cutOK(it){ return !!(it&&BIG[it.ev]); }

  /* ----- every tick: the race's memory, the turns file, and the clips the race may want next (decoded ahead, one at a time) ----- */
  function tick(){
    var r=A.race; if(r&&r.gated&&!r.sim&&r!==ST.rObj){ ST.rObj=r; var G=A.G, rk=sid()+"|"+(G?G.rs+"|"+(r.ri!=null?r.ri:G.ri):"")+"|"+r.key; if(rk!==ST.raceKey){   /* (once a race: after the main the season is already on its next round) */ ST.raceKey=rk; ST.H=[]; ST.P=[]; ST.lap1=null; ST.at20=null; ST.t1At=null; ST.said=0; ST.sits={}; ST.cap=capOf(r); if(MEM.k!==rk){ MEM.k=rk; MEM.n++; memSave(); } } }
    loadTurns(); hookVoice();
    if(!on()) return;
    var S=snap(); if(S) sample(S);
    var t=nowMs(); if(t-ST.armT<1500) return; ST.armT=t;
    var K=2; try{ K=BC().memory().budget>8*1048576?3:2; }catch(e){}
    var ids=[], hm=!!r&&(A.rmap||[]).some(function(id,s){ return home([s]); });
    wanted(S).forEach(function(sit){ if(ids.length>=K||sit===MEM.last) return; var L=order(sit); if(hm) L.sort(function(a,b){ return (a.gen-b.gen)||(ageOf(b.id)-ageOf(a.id)); }); if(sit==="gate_drop"&&!(r&&r.gated)) L=L.filter(function(x){ return x.turns[0].w==="C"; }); if(L[0]&&ids.indexOf(L[0].id)<0) ids.push(L[0].id); });
    ST.want=ids; ids.forEach(touch);
    if(ST.warming||t-ST.warmT<2500) return;
    var D=BD(); if(!D||D.active>0||(D.q&&D.q.length)||(D.cur&&!D.cur.started)) return;   /* (only while the loader is idle: a line that waits for its clips comes first) */
    for(var i=0;i<ids.length;i++){ if(inMem(ids[i])) continue; ST.warming=true; ST.warmT=t; var done=function(){ ST.warming=false; }; try{ BC().warm("D|"+ids[i]).then(done,done); }catch(e){ ST.warming=false; } break; }
  }
  /* the situations the race may bring next, most likely first (the race model knows the next seconds: a fall, a pass for the lead) */
  function wanted(S){
    var r=A.race, out=[]; if(!r) return out;
    if(!r.gated) return ["gate_wait","gate_drop","holeshot"];
    if(S){ var top={}; S.ph.slice(0,12).forEach(function(x,k){ top[x.s]=k+1; }); var c1=S.cl+9000*rate();
      evs(S.cl,c1,"crash").forEach(function(e){ if(top[e.s]===1) out.push("fall_leader"); else if(top[e.s]&&S.done===0) out.push("first_turn_crash"); else if(top[e.s]) out.push("fall_other"); });
      evs(S.cl,c1,"try").forEach(function(e){ if(!top[e.d]) return; if(e.res===0&&top[e.d]<=8) out.push("pass_try_fails"); if(e.res===1){ if(top[e.d]===1) out.push("pass_lead"); if(e.kind==="inside"||e.kind==="under") out.push("pass_inside"); if(e.kind==="outside") out.push("pass_outside"); } }); }
    if(!S){ out.push("holeshot","gate_drop"); return out; }
    var g1=gp(S,1);
    if(S.done===0&&!r.hsCalled) out.push("holeshot","first_turn");
    if(S.left!=null&&S.left<=3){ if(S.left>=2) out.push(g1!=null&&g1<=1.5?"two_to_go":null); out.push(g1!=null&&g1<=1?"white_flag":"white_flag_alone",g1!=null&&g1<=0.8?"last_corners":null,g1!=null&&g1<=0.8?"finish_close":"finish_alone"); }
    /* what is true on the track now: a quiet moment may come any second */
    var c={ev:null,it:null,S:S,subj:null}; for(var i=0;i<TALK.length&&out.length<6;i++){ var st=TALK[i]; if((ST.sits&&ST.sits[st])||st===MEM.last||!(BYSIT&&BYSIT[st])) continue; var h=null; try{ h=SIT[st](c); }catch(e){ h=null; } if(h) out.push(st); }
    if(S.done===0){ out.push("mud_start","small_class","lap_one_wild","bad_start","lead_early_fight"); return out; }
    if(S.left!=null&&S.left<=3) return out.filter(Boolean);
    if(S.done<=2) out.push("settling","lead_early_fight");
    if(g1!=null&&g1<=1.2) out.push("fight_lead","pass_lead","answer_back"); else if(g1!=null&&g1<=3) out.push("closing"); else out.push("quiet","stretching","lapped_traffic");
    if(heat()) out.push("last_transfer"); if(stadium()) out.push("whoops"); else out.push("rough_track");
    out.push("fight_podium","fight_pack","charge_begins","comeback","mistake","fall_other","back_up");
    return out;
  }
  function state(){ return {n:MEM.n,u:JSON.parse(JSON.stringify(MEM.u)),last:MEM.last,k:MEM.k}; }
  function restore(o){ merge(o); memSave(); }

  var me={answer:answer,instead:instead,talk:talk,prep:prep,emit:emit,cutOK:cutOK,tick:tick,state:state,restore:restore,
    _sit:SIT,_snap:snap,_ST:ST,_wanted:wanted,_room:room,_order:order};
  MX.Exchanges._live=me;   /* (the tests: the last one attached) */
  return me;
}

MX.Exchanges={attach:attach,cutAt:cutAt,texts:texts,_turns:function(){ return TS; },_mem:function(){ return MEM; },_reset:function(){ MEM={n:0,u:{},last:"",k:""}; memRead=true; TS.idx=null; TS.map=null; TS.state=""; },_wet:null};
})(typeof window!=="undefined"?window:globalThis);
