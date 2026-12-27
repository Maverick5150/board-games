/* Scattergories - the computer REFEREE and the SPELL HELPER (brief 45). One file for every place the game runs: the solo page, the Party TV host and the
   Party phones (index.html, firestick/index.html, firestick/play.html). Needs engine.js (+ bank.js); research.js is optional (without it nothing is
   looked up online and the offline kind check is off). Pure logic, no DOM, no timers except the lookup cap.

   THE REFEREE (house rule judge:"ref", the default; "vote" and "auto" are unchanged). The engine's evaluate() scratches (0 points, reason, by "Referee"):
     - a wrong first letter, a word the same player wrote twice (plurals, and close spellings when "Same answer means" is Close spelling), two players with
       the same answer (both scratch, the reason names the other player) - all in engine.js;
     - from this file, through G.refRuling[slot/player/k]: clearly made-up letters, and an answer that clearly does not fit its category.
   It prefers NOT to scratch: an answer is accepted when this category's list has it, when it shares a real word with the category, or when nothing says
   it is wrong. A scratch needs real evidence: (offline) the word is on the game's lists only under categories of a completely different kind (an animal
   list answer typed for a piece of furniture), (online) Wikipedia/Wiktionary/Datamuse say it is another kind of thing, or none of them has the word at
   all (and it is not a near-miss of a word the game knows). Online lookups run all at once with a total cap of 6 s and are cached per answer+category.
   THE SPELL HELPER: suggest() (chips under the box), autoFix() (one clear typo fixed when the player leaves the box), usedMarks() (the live "already used"). */
(function(g){
"use strict";
var Sc=g.Scatter=g.Scatter||{}, E=Sc.Engine;
if(!E||Sc.Referee) return;
var CAP=6000, SUG_MS=1500, DM="https://api.datamuse.com/";
/* categories whose answers are names / titles / people (a spelling that looks odd may be right): the spell helper only suggests there, never auto-fixes */
var NOFIX={};"p01,p02,p03,p06,p14,p17,p18,p19,p20,p21,p22,p30,p32,g17,t01,t04,t05,t07,t09,t11,t15,t16,t19,t22,t28,p09".split(",").forEach(function(k){ NOFIX[k]=1; });

/* ---------------- the game's own knowledge (built once from bank.js) ---------------- */
var IDX=null, BYID={};
function bank(){ return g.ScatterBank||[]; }
function build(){
  if(IDX&&IDX.n===bank().length) return IDX;
  var ALL={}, HOME={}, byKey={};
  BYID={};
  bank().forEach(function(c){
    BYID[c.id]=c;
    Object.keys(c.answers||{}).forEach(function(L){
      (c.answers[L]||[]).forEach(function(raw){
        var k=E.keyOf(raw); if(!k) return;
        var l=k.charAt(0).toUpperCase(), rec=byKey[k]; if(!rec){ rec=byKey[k]={raw:raw,key:k,L:l,cats:[]}; (ALL[l]=ALL[l]||[]).push(rec); }
        if(rec.cats.indexOf(c.id)<0) rec.cats.push(c.id);
        var keys=[k].concat(E.singulars(k)); keys.forEach(function(x){ (HOME[x]=HOME[x]||[]); if(HOME[x].indexOf(c.id)<0) HOME[x].push(c.id); });
      });
    });
  });
  return (IDX={n:bank().length,ALL:ALL,HOME:HOME,byKey:byKey});
}
function catById(id){ build(); return BYID[id]||null; }
function homesOf(key){ var H=build().HOME, out=(H[key]||[]).slice(); E.singulars(key).forEach(function(s){ (H[s]||[]).forEach(function(x){ if(out.indexOf(x)<0) out.push(x); }); }); return out; }
function R(){ return Sc.Research||null; }
function kindsOf(id){ var r=R(), h=r&&r.H&&r.H[id]; return h?h[1]:"*"; }
/* kind letters -> broad groups. The category's own list is the evidence for a kind: A animal, E plant or food (G, F), L place, O thing; a name, a person or a
   title (N P T) could be anything and a "*" category takes anything, so those never conflict */
function groupsOf(k){ if(!k||k==="*"||/[NPT]/.test(k)) return null; var out={}; k.split("").forEach(function(c){ out[c==="G"||c==="F"?"E":c]=1; }); return out; }
function disjoint(a,b){ return !Object.keys(a).some(function(x){ return b[x]; }); }
/* an answer that is on the game's lists only under categories of a completely different kind than this one. Returns the home category (for the message) or null.
   A category of "things" (clothes, tools, vehicles...) is never ruled on offline: a Jaguar is a car, cotton is clothing */
function kindConflict(catId,key){
  var T=groupsOf(kindsOf(catId)); if(!T||T.O||!R()||!R().H[catId]) return null;   // only a narrow category (animals, plants and food, places) is ever ruled on offline: "a thing" can be anything (a Jaguar, an Apple)
  var homes=homesOf(key); if(!homes.length) return null;
  var first=null;
  for(var i=0;i<homes.length;i++){
    var h=homes[i]; if(h===catId) return null;
    var K=kindsOf(h); if(K==="*") continue;   // a "takes anything" list (a party, a camping trip) says nothing about the kind
    var Hg=groupsOf(K); if(!Hg||!disjoint(T,Hg)) return null;   // a name / person / title list could be anything: no conflict
    if(!first) first=h;
  }
  return first;
}

/* ---------------- the referee: local verdict (offline), then the online lookup ---------------- */
function rk(si,p,k){ return si+"/"+p+"/"+k; }
function catText(s){ return String((s&&s.label)||(s&&s.bank&&s.bank.text)||"this category"); }
/* offline, from the game's own lists and the category hints: {v:"good"} | {v:"bad",reason,detail,hard?} | {v:"unsure"} */
function local(s,raw){
  var key=E.keyOf(raw); if(!key) return {v:"good"};
  if(E.inBank(s,raw)||E.inBankAny(s,raw)) return {v:"good"};
  if(E.madeUp(raw)) return {v:"bad",reason:"doesn't look like a real word",detail:"No vowel, a jumble of letters or the same letter three times in a row.",hard:true};
  if(E.sharesCatWord(s,raw)) return {v:"good"};
  var cid=s.bank&&s.bank.id, home=cid?kindConflict(cid,key):null;
  if(home){ var hc=catById(home); return {v:"bad",reason:"doesn't fit “"+catText(s)+"”",detail:"The game's lists know “"+raw+"” as “"+(hc?hc.text:"another category")+"”, not as “"+catText(s)+"”.",soft:true}; }
  return {v:"unsure"};
}
/* every written answer, once, when the review starts: G.refRuling holds the answers that are not plainly good (the engine's evaluate() reads it) */
function prepare(G){
  var rul={}; G.refRuling=rul; G.refBusy=false;
  (G.slots||[]).forEach(function(s,si){
    G.players.forEach(function(p){
      if(!E.inPlay(G,p.id)) return;
      ((G.answers[p.id]||[])[si]||[]).forEach(function(a,k){
        var raw=String(a==null?"":a).trim(); if(!raw) return;
        var L=local(s,raw); if(L.v!=="good"){ L.key=E.keyOf(raw); L.src="lists"; rul[rk(si,p.id,k)]=L; }
      });
    });
  });
  return rul;
}
/* the ruling for one evaluate() entry, or null (accepted) - only a "bad" one scratches, and only while the entry's text is the one that was ruled on */
function verdict(G,e){ var r=G.refRuling&&G.refRuling[rk(e.slot,e.p,e.k)]; return r&&r.v==="bad"&&r.key===e.key?r:null; }

var net={fetch:null,timeout:SUG_MS}, CACHE={}, stats={lookups:0,cached:0,late:0,scratched:0};
function netOK(){
  try{ if(g.navigator&&g.navigator.onLine===false) return false; }catch(e){}
  var rz=R(); return !!((rz&&rz.net&&rz.net.fetch)||net.fetch||typeof g.fetch==="function");
}
function ckey(s,raw){ return (s.bank&&s.bank.id||s.label||"")+"|"+E.fold(raw); }
function near(raw){   // a one-word answer within a typo of a word the game knows: the benefit of the doubt (it may just be misspelled)
  var w=E.words(raw); if(w.length!==1) return false; var t=w[0], L=t.charAt(0).toUpperCase(), list=build().ALL[L]||[];
  return list.some(function(r){ return r.key.indexOf(" ")<0&&Math.abs(r.key.length-t.length)<=2&&dist(t,r.key,2)<=2; });
}
/* one answer, looked up online through research.js. Resolves {v:"good"} | {v:"bad",...} | {v:"keep"} (no usable answer: the local verdict stands) and never rejects */
function lookOne(s,raw,loc,why){
  var ck=ckey(s,raw); if(CACHE[ck]){ stats.cached++; return Promise.resolve(CACHE[ck]); }
  var rz=R(), cat=catText(s);
  var q={raw:raw,cat:{id:s.bank&&s.bank.id,text:cat},letter:s.letter,why:"fit",inHere:false,elsewhere:[],madeUp:E.madeUp(raw),startsOk:E.startsWith(raw,s.letter),trick:null,dup:null};
  return new Promise(function(resolve){
    var p; try{ p=rz.research(q); }catch(e){ resolve({v:"keep"}); return; }
    Promise.resolve(p).then(function(r){
      var out={v:"keep"};
      if(r&&!r.offline){
        if(r.v==="good") out={v:"good"};
        else if(r.v==="bad"&&r.cls) out={v:"bad",reason:"doesn't fit “"+cat+"”",detail:"It's "+(rz.CLSNAME&&rz.CLSNAME[r.cls]||"another kind of thing")+(r.cite?" ("+r.cite+")":"")+", not "+cat+".",src:"online"};
        else if(r.v==="bad"&&!r.dupOf&&E.words(raw).length===1&&raw.length>=4&&!near(raw)&&!homesOf(E.keyOf(raw)).length) out={v:"bad",reason:"isn't a real word or name",detail:"Wikipedia, the dictionary and Datamuse have no entry for it.",src:"online"};
      }
      if(out.v!=="keep"||(r&&!r.offline)) CACHE[ck]=out;   // an answer the sources could not settle is remembered too (a repeat is instant)
      resolve(out);
    },function(){ resolve({v:"keep"}); });
  });
}
/* the online part of the referee, started when the review opens: every answer the lists could not vouch for is looked up AT ONCE, with a total cap of
   `cap` ms (default 6 s). A lookup that is late is ignored (but cached for next time). G.refBusy is true while it runs. Always resolves
   {asked, done, timedOut}; offline or without research.js it resolves at once and the local verdicts stand. */
function lookup(G,opts){
  opts=opts||{}; var cap=opts.cap!=null?opts.cap:CAP, rul=G.refRuling, stat={asked:0,done:0,timedOut:false};
  if(!rul||!G.o||G.o.judge!=="ref"||!R()||!R().research||(opts.offline||!netOK())) return Promise.resolve(stat);
  G.refRuling=null; var ev=E.evaluate(G); G.refRuling=rul;   // the round as if nothing were scratched by the referee: the answers it scratched on the lists' word alone are looked up too (the sources may clear them)
  var jobs={}, ids=[];
  ev.entries.forEach(function(e){
    if(e.status!=="ok") return; var r=rul[rk(e.slot,e.p,e.k)]; if(!r||r.hard) return;   // plainly good (not listed) or already a hard scratch
    var s=G.slots[e.slot], ck=ckey(s,e.raw); if(!jobs[ck]){ jobs[ck]={s:s,raw:e.raw,keys:[]}; ids.push(ck); } jobs[ck].keys.push({k:rk(e.slot,e.p,e.k),key:e.key});
  });
  stat.asked=ids.length; if(!ids.length) return Promise.resolve(stat);
  G.refBusy=true;
  return new Promise(function(resolve){
    var pending=ids.length, closed=false, tm=null;
    function finish(to){ if(closed) return; closed=true; clearTimeout(tm); if(G.refRuling===rul) G.refBusy=false; stat.timedOut=!!to; G.refStat=stat; resolve(stat); }
    tm=setTimeout(function(){ finish(true); },cap);
    ids.forEach(function(ck){
      var j=jobs[ck];
      lookOne(j.s,j.raw).then(function(v){
        if(closed){ stats.late++; return; }
        stat.done++;
        j.keys.forEach(function(x){
          if(G.refRuling!==rul) return;
          if(v.v==="good") delete rul[x.k];
          else if(v.v==="bad"){ rul[x.k]={v:"bad",reason:v.reason,detail:v.detail,key:x.key,src:"online"}; stats.scratched++; }
        });
        if(--pending===0) finish(false);
      });
    });
  });
}

/* ---------------- the live "already used" marks (the same rule the engine scores by) ---------------- */
/* items: [{raw, s, k}] in sheet order (slot, then answer number). Returns, per item, null or {line, same:true|false} - the EARLIER line that already has the word */
function usedMarks(items,o){
  var strict=o&&o.strict||"plurals", ref=o&&o.judge==="ref", st=(!ref&&strict==="fuzzy")?"plurals":strict, keys=items.map(function(it){ return (o&&o.startRule==="must"&&it.letter&&!E.startsWith(it.raw,it.letter))?"":E.keyOf(it.raw); }), out=[];   /* a wrong-letter line is scratched, so it never makes a later line "already used" */
  for(var i=0;i<items.length;i++){
    var hit=null; if(keys[i]){ for(var j=0;j<i;j++){ if(keys[j]&&E.same(keys[j],keys[i],st)){ hit=j; break; } } }
    out.push(hit==null?null:{line:items[hit].s+1,sameLine:items[hit].s===items[i].s});
  }
  return out;
}

/* ---------------- spelling: distance, suggestions, auto-fix ---------------- */
/* Damerau-Levenshtein (optimal string alignment) with an early exit above `max` */
function dist(a,b,max){
  var m=a.length, n=b.length; if(Math.abs(m-n)>max) return max+1; if(a===b) return 0;
  var d=[], i, j, c; for(i=0;i<=m;i++){ d[i]=[i]; } for(j=1;j<=n;j++) d[0][j]=j;
  for(i=1;i<=m;i++){ var rowMin=99; for(j=1;j<=n;j++){ c=a.charAt(i-1)===b.charAt(j-1)?0:1; var v=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+c); if(i>1&&j>1&&a.charAt(i-1)===b.charAt(j-2)&&a.charAt(i-2)===b.charAt(j-1)) v=Math.min(v,d[i-2][j-2]+1); d[i][j]=v; if(v<rowMin) rowMin=v; } if(rowMin>max) return max+1; }
  return d[m][n];
}
/* how far a typo may be: nothing for very short words, 1 for 4-7 letters, 2 once the longer of the two is 8+ letters */
function maxDist(a,b){ var L=Math.max(a.length,b.length); return L>=8?2:L>=4?1:0; }
function cap1(s){ s=String(s||"").trim(); return s.charAt(0).toUpperCase()+s.slice(1); }

/* ctx: {cat: bank category id | null, letter}. typed: what is in the box. Up to `n` (3) chips: {t, k:"complete"|"fix", from:"category"|"lists"} - this category's answers
   for the letter first, then every list's, then close spellings of a word that is not an answer */
function suggest(ctx,typed,n){
  n=n||3; var t=E.fold(typed); if(t.length<2||!ctx||!ctx.letter) return [];
  var L=String(ctx.letter).toUpperCase(), I=build(), all=I.ALL[L]||[], c=ctx.cat?catById(ctx.cat):null, own=(c&&c.answers&&c.answers[L]||[]).map(function(a){ return E.keyOf(a); });
  if(t.charAt(0).toUpperCase()!==L) return [];
  var out=[], seen={};
  function add(rec,k,from){ if(out.length>=n) return; var key=rec.key; if(seen[key]||key===t||E.pluralSame(key,t)) return; for(var x in seen) if(E.pluralSame(x,key)) return; seen[key]=1; out.push({t:rec.raw,k:k,from:from}); }
  var ownRecs=own.map(function(k){ return I.byKey[k]; }).filter(Boolean);
  function pref(list,from){ list.filter(function(r){ return r.key.indexOf(t)===0; }).sort(function(a,b){ return a.key.length-b.key.length||(a.key<b.key?-1:1); }).forEach(function(r){ add(r,"complete",from); }); }
  var exact=!!I.byKey[t]||homesOf(t).length>0;   // the box already holds a whole answer the lists know: nothing to complete or fix
  if(!exact){ pref(ownRecs,"category"); pref(all,"lists"); }
  if(out.length<n&&!exact&&!E.knownWords(typed)){
    var fixes=[];
    function fx(list,from){ list.forEach(function(r){ var m=maxDist(t,r.key); if(!m||r.key.indexOf(t)===0) return; var d=dist(t,r.key,m); if(d>=1&&d<=m) fixes.push({r:r,d:d,own:from==="category"?0:1,from:from}); }); }
    fx(ownRecs,"category"); fx(all,"lists");
    fixes.sort(function(a,b){ return a.own-b.own||a.d-b.d||(a.r.key<b.r.key?-1:1); }).forEach(function(f){ add(f.r,"fix",f.from); });
  }
  return out;
}
/* one clear typo fixed when the player leaves the box. Returns {text, from} or null. Never: a known word, a name/title category, a short word, an abbreviation,
   anything with digits, a different first letter, or a word with more than one close candidate */
function autoFix(ctx,typed){
  var raw=String(typed==null?"":typed).trim(); if(!ctx||!ctx.letter||raw.length<4||/[0-9]/.test(raw)) return null;
  if(raw===raw.toUpperCase()&&/[A-Z]/.test(raw)&&raw.length<=6) return null;
  if(ctx.cat&&NOFIX[ctx.cat]) return null;
  var t=E.fold(raw), L=String(ctx.letter).toUpperCase(); if(!t||t.charAt(0).toUpperCase()!==L) return null;
  var I=build(); if(I.byKey[t]||E.knownWords(raw)) return null;
  // the candidates: this category's own answers for the letter first (the answer has to fit the category); only when none is close, every list's
  var c=ctx.cat?catById(ctx.cat):null, own=(c&&c.answers&&c.answers[L]||[]).map(function(a){ return I.byKey[E.keyOf(a)]; }).filter(Boolean);
  // the quiet fix is stricter than the chips: two edits only when a letter is missing or extra (Elefant -> Elephant) or the word is long (10+ letters); two changed letters
  // in a 8-9 letter word is not a typo (a real fruit that is not on the list, two letters from another fruit). A word from OTHER categories' lists is used only for a
  // single slip in a 6+ letter word, and only when this category has no close word at all (a short word is easily another real word)
  function close(list,mode){ var out=[]; list.forEach(function(r){ var m=maxDist(t,r.key); if(mode!=="loose"){ if(m>1&&Math.max(t.length,r.key.length)<10&&t.length===r.key.length) m=1; if(mode==="one") m=Math.min(m,1); } if(!m) return; var d=dist(t,r.key,m); if(d<1||d>m) return; if(out.some(function(x){ return E.pluralSame(x.key,r.key); })) return; out.push(r); }); return out; }
  var best=close(own);
  if(!best.length){ if(close(own,"loose").length||t.length<6) return null; best=close(I.ALL[L]||[],"one"); }
  if(best.length!==1) return null;
  return {text:best[0].raw,from:raw};
}

/* ---------------- online suggestions (Datamuse, keyless, CORS; 1.5 s; never blocks typing) ---------------- */
function getJSON(url,ms){
  var f=net.fetch||(R()&&R().net&&R().net.fetch)||(typeof g.fetch==="function"?g.fetch.bind(g):null);
  if(!f) return Promise.reject(new Error("offline"));
  return new Promise(function(res,rej){
    var ac=null; try{ ac=typeof AbortController==="function"?new AbortController():null; }catch(e){}
    var done=false, t=setTimeout(function(){ if(done) return; done=true; try{ if(ac) ac.abort(); }catch(e){} rej(new Error("timeout")); },ms||SUG_MS);
    var p; try{ p=f(url,ac?{signal:ac.signal}:{}); }catch(e){ p=Promise.reject(e); }
    Promise.resolve(p).then(function(r){ if(!r||!r.ok) throw new Error("http"); return r.json(); }).then(function(j){ if(done) return; done=true; clearTimeout(t); res(j); },function(e){ if(done) return; done=true; clearTimeout(t); rej(e); });
  });
}
var OCACHE={};
/* resolves [{t,k,from:"online"}] (completions from sug, corrections from words?sp), filtered to the letter. Never rejects. */
function onlineSuggest(ctx,typed){
  var t=String(typed||"").trim().toLowerCase(), L=String(ctx&&ctx.letter||"").toLowerCase();
  if(t.length<3||!L||t.charAt(0)!==L||!netOK()) return Promise.resolve([]);
  var ck=L+"|"+t; if(OCACHE[ck]) return Promise.resolve(OCACHE[ck]);
  var q=encodeURIComponent(t), none=function(){ return []; };
  return Promise.all([getJSON(DM+"sug?s="+q+"&max=6").then(function(j){ return j||[]; },none),getJSON(DM+"words?sp="+q+"&max=5").then(function(j){ return j||[]; },none)]).then(function(r){
    var out=[], seen={}; seen[t]=1;
    function take(list,k){ (Array.isArray(list)?list:[]).forEach(function(x){ var w=String(x&&x.word||"").toLowerCase().trim(); if(!/^[a-z][a-z' -]{1,28}$/.test(w)||w.charAt(0)!==L||seen[w]) return; seen[w]=1; out.push({t:cap1(w),k:k,from:"online"}); }); }
    take(r[0],"complete"); take(r[1],"fix");
    return (OCACHE[ck]=out.slice(0,6));
  },function(){ return []; });
}
/* the chips: the local ones first, the online ones fill what is left (a correction of a typo goes ahead of a long completion) */
function mergeChips(local,online,n){
  n=n||3; var out=local.slice(0,n), have={}; out.forEach(function(c){ have[E.keyOf(c.t)]=1; });
  (online||[]).forEach(function(c){ if(out.length>=n||have[E.keyOf(c.t)]) return; for(var x in have) if(E.pluralSame(x,E.keyOf(c.t))) return; have[E.keyOf(c.t)]=1; out.push(c); });
  return out;
}

Sc.Referee={prepare:prepare,verdict:verdict,lookup:lookup,local:local,usedMarks:usedMarks,suggest:suggest,autoFix:autoFix,onlineSuggest:onlineSuggest,mergeChips:mergeChips,dist:dist,maxDist:maxDist,
  kindConflict:kindConflict,homesOf:homesOf,catById:catById,net:net,stats:stats,NOFIX:NOFIX,CAP:CAP,
  clearCache:function(){ CACHE={}; OCACHE={}; }};
if(typeof module!=="undefined"&&module.exports) module.exports=Sc.Referee;
})(typeof window!=="undefined"?window:globalThis);
