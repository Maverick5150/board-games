/* EGYPTIAN WAR — the computer players' brain. Loaded by engine.js in the browser (or require()d in tests after engine.js).
   Honest scope (RULES.md 6): nobody may look at their cards, so turning a card is never a choice. The real decisions are WHEN and WHETHER
   to slap, and that is mostly reflex. So a computer here is mostly a pair of hands with human-like reaction times, plus a few real choices:
     1. Slap or not, and how fast (every card, every player, on or off turn). Reaction times are drawn from an ex-Gaussian (a normal plus an
        exponential tail: real reaction times are "skewed to the right" [MC]), with a floor ("never instant"), by skill:
          Easy   median ~1000 ms (floor 650), misses 25% of Doubles/Sandwiches and 45% of rare patterns, 2% false slaps a card;
          Normal median ~610 ms  (floor 450), misses 8% / 20%, 0.7% false slaps;
          Hard   median ~470 ms  (floor 345), misses 2% / 8%, 0.3% false slaps (mostly look-alikes: 6-9, J-Q, neighbours).
        (RULES.md proposed 650 / 430 ms; tuned by tournament.js against simulated people, because memory already makes Hard quicker.)
        Rare patterns (Tens with a card between, runs, Top-Bottom, Marriage, wild-card patterns ...) take longer to spot.
        A person (about 380 ms + a tap) beats Normal more often than not; Hard beats most people (tournament.js proves both).
     2. A risk slap [WIK] (Hard only, rarely: bold brains on a big pile, at most once in 25 cards; the tournament found it neutral): slap the next card before it is seen, betting it
        makes a pattern. Decided BEFORE the card lands (pre()), priced by the chance of a pattern among the unseen cards, the pile, the
        burn, and how fast the opponents have been winning slaps.
     3. Memory: a pile goes under its winner's stack in the order everyone watched, so a good memory knows cards to come. Normal remembers
        its own collected piles (30% of the time), Hard everyone's (30%). A remembered card that will make a pattern is slapped the moment it
        lands (still never under the floor); a remembered dud is never risk-slapped. Hard also burns on purpose: on the last chance of a
        challenge, when it remembers a number card on top and a face card under it (a deliberate false slap [WIK]).
     4. Next player takes over (House): take over a failed challenge when the pile is worth it and its stack is face-rich (from memory).
     5. Out of cards: keep slapping (a valid slap brings you back), but only on clear patterns: a false slap would put you out.
   Per AI-TASK.md every computer seat has its own brain, plain data in G.ai.b[seat] (saved with the game): a temperament (balanced / bold /
   reserved), a mood from the card counts (far behind = bold: about 8% faster, risk slaps, 1.5x the false slaps; far ahead = reserved: 8%
   slower, no risk slaps, lets a small pile with no face cards go; the temperament nudges the thresholds), an in-game opponent model (each
   opponent's winning-slap times and false slaps, read from the public slap record G.slog: it prices risk slaps; it never speeds the brain
   up past its floor, so the skill levels stay honest), light learning across games in localStorage 'bg_ai_egyptian' (versioned, bounded,
   try/catch: the risk-slap margin per temperament drifts toward what paid off), a sanity filter (never slap a one-card pile unless a joker
   rule makes it a slap, never risk-slap with fewer cards than the burn or when out of cards, never faster than the floor) and short lines.
   Brains read only public things: the pile, the counts, the slap record and G.kq (what everyone watched being collected). Every decision is
   far under 50 ms (a pattern check per unseen card at most). Each brain has its own RNG (b.r): it never touches the game's G.rs. */
(function(g){
"use strict";
var EG=g.Egyptian, E=EG&&EG.Engine, KEY="bg_ai_egyptian", VER=1;
if(!E||EG.Brain) return;
var NOTE="Egyptian War is a game of quick hands: nobody may look at their cards, so the skill is in the slaps. Easy is slow and misses some. Normal is a bit slower than a quick person, so you can beat it. Hard is fast and sometimes remembers cards it saw collected.";
var SKILL={easy:{label:"Easy"},normal:{label:"Normal"},hard:{label:"Hard"}};
var TEMPER=["balanced","bold","reserved"];
/* reaction model per skill: ex-Gaussian mu / sigma / tau (ms), floor, extra ms for a rare pattern, miss rates, false slaps per card,
   the factor on false slaps when out of cards, memory ("own" / "all") and recall */
var TIER={
  easy:  {mu:780,sg:110,tau:300,floor:650,rare:150,missC:0.25,missR:0.45,fpc:0.02, outF:0.5, mem:null, rec:0,  ant:[0,0],    risk:false,burn:false},
  normal:{mu:490,sg:60, tau:175,floor:450,rare:100,missC:0.08,missR:0.20,fpc:0.007,outF:0.15,mem:"own",rec:0.3,ant:[60,200], risk:false,burn:false},
  hard:  {mu:390,sg:45, tau:115,floor:345,rare:60, missC:0.02,missR:0.08,fpc:0.003,outF:0.1, mem:"all",rec:0.3,ant:[40,140], risk:true, burn:true}
};
var stats={calls:0,maxMs:0,totalMs:0,over10:0,over50:0,errors:0,lastError:"",filtered:0,risk:0,known:0,burns:0};
var store=null, storeSet=false;
function getStore(){ if(storeSet) return store; try{ return g.localStorage||null; }catch(e){ return null; } }
function setStore(s){ store=s; storeSet=true; }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function now(){ try{ return (g.performance&&g.performance.now)?g.performance.now():Date.now(); }catch(e){ return Date.now(); } }

/* ---------- the per-device table (cross-game learning) ---------- */
function freshTable(){ return {v:VER,games:0,margin:[0.8,0.8,0.8],n:[0,0,0],gain:[0,0,0],wins:[0,0,0],plays:[0,0,0],rec:{fastest:0,biggest:0}}; }
function num(x,max){ x=+x; return isFinite(x)&&x>0?Math.min(max,x):0; }
function readTable(){
  var t=freshTable();
  try{
    var s=getStore(), raw=s&&s.getItem(KEY); if(!raw) return t;
    var d=JSON.parse(raw); if(!d||d.v!==VER) return t;
    t.games=Math.floor(num(d.games,1e7));
    for(var i=0;i<3;i++){
      var m=+(d.margin&&d.margin[i]); t.margin[i]=isFinite(m)?clamp(m,0.2,2.5):0.8;
      t.n[i]=Math.floor(num(d.n&&d.n[i],1e7)); var gn=+(d.gain&&d.gain[i]); t.gain[i]=isFinite(gn)?clamp(gn,-1e7,1e7):0;
      t.plays[i]=Math.floor(num(d.plays&&d.plays[i],1e7)); t.wins[i]=Math.min(t.plays[i],Math.floor(num(d.wins&&d.wins[i],1e7)));
    }
    if(d.rec){ t.rec.fastest=Math.floor(num(d.rec.fastest,1e5)); t.rec.biggest=Math.floor(num(d.rec.biggest,1e3)); }
  }catch(e){}
  return t;
}
function writeTable(t){ try{ var s=getStore(); if(s) s.setItem(KEY,JSON.stringify(t)); }catch(e){} }

/* ---------- helpers ---------- */
function hash(str){ var h=2166136261; str=String(str); for(var i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function rnd(b){ b.r=(Math.imul(b.r,1664525)+1013904223)>>>0; return b.r/4294967296; }
function pick(b,a){ return a[Math.floor(rnd(b)*a.length)]; }
function gauss(rf){ var u=rf()||1e-9, v=rf(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); }
/* an ex-Gaussian reaction time: mu + sigma*N(0,1) + an exponential tail with mean tau [MC] */
function exg(rf,mu,sg,tau){ return mu+sg*gauss(rf)-tau*Math.log(1-rf()*0.999999); }
function isCpu(G,s){ var p=G.players[s]; return !!p&&!p.human; }
function skillOf(G,s){ var k=G.players[s]&&G.players[s].skill; return k==="easy"||k==="hard"?k:"normal"; }
function brainOf(G,s){
  if(!G.ai||G.ai.v!==VER) G.ai={v:VER,b:{}};
  var b=G.ai.b[s];
  if(!b){
    var t=readTable(), h=hash(G.players[s].name+"|"+s+"|"+G.rs+"|"+G.n);
    /* the temperament: a mix per seat, leaning a little toward what has won on this device */
    var w=[1,1,1], i; for(i=0;i<3;i++) if(t.plays[i]>=10) w[i]=0.6+0.8*t.wins[i]/t.plays[i];
    var x=(h%1000)/1000*(w[0]+w[1]+w[2]), k=0; while(k<2&&x>w[k]){ x-=w[k]; k++; }
    b=G.ai.b[s]={t:k,r:(h^0x9e3779b9)>>>0,margin:t.margin[k],rk:{n:0,gain:0,pend:null},mood:"balanced",said:-1};
  }
  return b;
}
function myTier(G,s){ return TIER[skillOf(G,s)]; }
function burnCost(G,s){ var o=G.o; return (o.burn2?2:1)+(o.rising?G.players[s].rb:0); }

/* ---------- the situation: mood from the card counts ---------- */
function readMood(G,s,b){
  var inn=0, mine=G.h[s].length, total=0;
  for(var q=0;q<G.n;q++){ if(!G.players[q].out) inn++; total+=G.h[q].length; }
  total+=G.pile.length;
  var fair=total/Math.max(1,inn), share=mine/Math.max(1,fair);
  var lo=[0.5,0.7,0.4][b.t], hi=[1.6,1.9,1.4][b.t];
  b.mood=share<lo?"bold":share>hi?"reserved":"balanced";
  return b.mood;
}
/* the opponent model: each other seat's median winning-slap time and false-slap count this game (public: G.slog) */
function oppModel(G,s){
  var wins={}, fl={}, i;
  for(i=0;i<G.slog.length;i++){ var x=G.slog[i]; if(x.s===s) continue; if(x.r===1)(wins[x.s]=wins[x.s]||[]).push(x.ms); else if(x.r===0) fl[x.s]=(fl[x.s]||0)+1; }
  var fastest=Infinity;
  for(var q=0;q<G.n;q++){ if(q===s||!E.canSlap(G,q)) continue;
    var a=wins[q]; var med=a&&a.length?a.slice().sort(function(x,y){ return x-y; })[a.length>>1]:600;   // nothing seen yet: assume a quick person
    if(med<fastest) fastest=med; }
  return {fastest:fastest,falses:fl};
}
/* look-alikes make false slaps more likely: neighbours in rank, 6/9, J/Q, K/Q */
function lookAlike(G){
  var L=E.live(G), n=L.length; if(n<2) return 0.3;
  var a=E.rank(L[n-1]), c=E.rank(L[n-2]), d=Math.abs(a-c);
  if(d===1||(a===6&&c===9)||(a===9&&c===6)||(a+c===23&&d===1)) return 3;
  if(n>=3&&Math.abs(a-E.rank(L[n-3]))===1) return 1.5;
  return 0.6;
}
/* the chance that the next card turned makes a pattern, over the cards this brain has not seen on the pile (pile cards are visible) */
function pPattern(G){
  var onPile={}, L=E.live(G), i, hit=0, tot=0;
  for(i=0;i<L.length;i++) onPile[L[i]]=1;
  for(var c=0;c<G.nd;c++) for(var k=0;k<(G.jk?54:52);k++){ var id=c*54+k; if(onPile[id]) continue; tot++; if(E.patternWith(G,id)) hit++; }
  return tot?hit/tot:0;
}
/* memory: the next card of seat w, if this brain remembers it (Normal: its own stack; Hard: any) */
function recall(G,s,w,T,b,depth){
  if(!T.mem||(T.mem==="own"&&w!==s)) return -1;
  var q=G.kq[w]; if(!q||q.length<=(depth||0)) return -1;
  var id=q[depth||0]; if(id<0) return -1;
  return rnd(b)<T.rec?id:-1;
}
function timed(f){
  var t=now(), r=null;
  try{ r=f(); }catch(e){ stats.errors++; stats.lastError=String(e&&e.message||e); r=null; }
  var d=now()-t; stats.calls++; stats.totalMs+=d; if(d>stats.maxMs) stats.maxMs=d; if(d>10) stats.over10++; if(d>50) stats.over50++;
  return r;
}

/* ---------- 1. after a card lands (or the pile changes): slap? {ms, valid, why} or null ---------- */
function react(G,s){
  return timed(function(){
    if(!E.canSlapNow(G,s)) return null;
    var b=brainOf(G,s), T=myTier(G,s), mood=readMood(G,s,b), rf=function(){ return rnd(b); };
    var f=mood==="bold"?0.92:mood==="reserved"?1.08:1, L=E.live(G), out=!G.h[s].length, pat=E.pattern(G);
    if(pat){
      if(rnd(b)<(pat.rare?T.missR:T.missC)) return null;                       // did not spot it
      /* reserved and far ahead: a small pile with no challenge cards only dilutes the stack [WIK] (Hard only) */
      if(T===TIER.hard&&mood==="reserved"&&L.length<=3&&!L.some(function(id){ return E.chances(G.o,id)>0; })&&!out){ stats.filtered++; return null; }
      return {ms:Math.round(Math.max(T.floor,exg(rf,T.mu,T.sg,T.tau)*f+(pat.rare?T.rare:0))),valid:true,why:"see"};
    }
    /* Hard: a deliberate burn on the last chance of a challenge it is answering: number card on top, face card under it [WIK] */
    if(T.burn&&G.phase==="play"&&G.chal&&G.turn===s&&G.chal.left===1&&G.h[s].length>=3&&burnCost(G,s)===1&&!G.o.pileToLast&&!G.o.out3&&L.length>=4){
      var a=recall(G,s,s,T,b,0), c=recall(G,s,s,T,b,1);
      if(a>=0&&c>=0&&!E.chances(G.o,a)&&E.chances(G.o,c)>0&&!E.patternWith(G,a)){ stats.burns++; return {ms:T.floor+Math.round(rnd(b)*80),valid:false,why:"burn"}; }
    }
    /* a mistake: the sanity filter never lets a brain slap a one-card pile (no pattern can form) */
    if(L.length<2){ return null; }
    var rate=T.fpc*lookAlike(G)*(mood==="bold"?1.5:1)*(out?T.outF:1);
    if(rnd(b)<rate) return {ms:Math.round(Math.max(T.floor,exg(rf,T.mu,T.sg,T.tau)*f+T.rare)),valid:false,why:"oops"};
    return null;
  });
}

/* ---------- 2. before the next card lands: a committed slap {ms, why:"known"|"risk"} or null ---------- */
function pre(G,s){
  return timed(function(){
    if(G.phase!=="play"||!E.canSlapNow(G,s)) return null;
    var b=brainOf(G,s), T=myTier(G,s); if(!T.mem&&!T.risk) return null;
    var w=G.turn, mood=readMood(G,s,b), id=recall(G,s,w,T,b,0);
    if(id>=0){
      if(E.patternWith(G,id)){ stats.known++; return {ms:T.floor+T.ant[0]+Math.round(rnd(b)*(T.ant[1]-T.ant[0])),why:"known"}; }
      return null;                                                            // it remembers a dud: no gamble
    }
    /* a risk slap is a bold gamble [WIK], and rare: only a bold brain (by temperament or because it is far behind), only on a big pile,
       and at most once in 25 cards (the tournament found risk slaps close to neutral, and a stream of wrong slaps looks broken) */
    if(!T.risk||mood==="reserved"||(mood!=="bold"&&b.t!==1)) return null;
    if(G.pile.length<8||(b.rk.last!=null&&G.plays-b.rk.last<25)) return null;
    var cost=burnCost(G,s); if(G.h[s].length<=cost) return null;             // sanity: never gamble the last cards (or when out)
    var P=pPattern(G); if(P<=0) return null;
    var om=oppModel(G,s), my=T.floor+30;
    var win=my<om.fastest-40?0.9:my<om.fastest?0.6:0.35;
    var pile=G.pile.length+1, ev=P*win*pile-(1-P)*cost;
    var margin=b.margin*(mood==="bold"?0.6:1)+(b.t===2?0.3:0);
    if(ev<=margin) return null;
    stats.risk++; b.rk.n++; b.rk.last=G.plays; b.rk.pend={ck:G.ck+1,pile:pile,cost:cost};
    return {ms:my+Math.round(rnd(b)*40),why:"risk"};
  });
}
/* the page calls this after a committed risk slap was resolved (or the tournament does), for learning: won = took the pile */
function riskResult(G,s,won,cards){
  var b=brainOf(G,s); if(!b.rk.pend) return;
  b.rk.gain+=won?cards:-b.rk.pend.cost; b.rk.pend=null;
}

/* ---------- 3. a move the engine needs from this seat (play / collect are forced; takeover is a choice) ---------- */
function decide(G,s){
  var r=timed(function(){
    var L=E.legal(G,s), m=E.defaultMove(G,s);
    if(G.phase!=="takeover"||G.to!==s) return m;
    var b=brainOf(G,s), T=myTier(G,s), mood=readMood(G,s,b);
    if(T===TIER.easy) return {t:"takeover",s:s,yes:rnd(b)<0.5};
    var k=Math.min(G.chal.left,G.h[s].length), pf=faceShare(G), miss=1, i;
    for(i=0;i<k;i++){ var id=recall(G,s,s,T,b,i); miss*=id>=0?(E.chances(G.o,id)>0?0:1):(1-pf); }
    var hit=1-miss, pile=G.pile.length;
    var ev=hit*0.55*(pile+k)-(1-hit)*k;                                      // succeed: a new challenge of my own, won about half the time
    var yes=ev>(mood==="bold"?-1:mood==="reserved"?1:0);
    return {t:"takeover",s:s,yes:yes};
  });
  if(!r||!E.legal(G,s).some(function(x){ return x.t===r.t&&x.yes===r.yes; })) return E.defaultMove(G,s);
  return r;
}
function faceShare(G){ var per=G.jk?54:52, f=16+(G.jk&&G.o.jokerChal?2:0); return f/per; }

/* ---------- the baseline (tournament only): a plain pair of hands with a tier's reflexes; slaps every pattern it notices, makes the
   same random mistakes whether or not it has cards, never gambles or remembers, declines every takeover ---------- */
function baseReact(G,s,rf,tierName){
  if(!E.canSlapNow(G,s)) return null;
  var T=TIER[tierName||"normal"], pat=E.pattern(G), L=E.live(G);
  if(pat){ if(rf()<(pat.rare?T.missR:T.missC)) return null; return {ms:Math.round(Math.max(T.floor,exg(rf,T.mu,T.sg,T.tau)+(pat.rare?T.rare:0))),valid:true,why:"see"}; }
  if(L.length>=2&&rf()<T.fpc*lookAlike(G)) return {ms:Math.round(Math.max(T.floor,exg(rf,T.mu,T.sg,T.tau)+T.rare)),valid:false,why:"oops"};
  return null;
}
function baseline(G,s){ return E.defaultMove(G,s); }

/* ---------- pacing and talk ---------- */
/* a pause factor before this computer turns its card (x the page's Game-speed delay) */
function think(G,s){ var b=brainOf(G,s); return 0.85+rnd(b)*0.3+(G.chal?0.1:0); }
var LINES={
  slap:[["Got it!","Mine!","That one's mine."],["SLAP! Ha!","Too slow, everyone!","Did you see that?"],["Oh, I'll take that.","Quietly... mine.","Thank you."]],
  oops:[["Oops. My mistake.","Hm, that wasn't a pair.","Too quick, sorry."],["Worth a try!","Aw, so close!","I'll get the next one!"],["Oh dear. That was wrong.","My hand slipped.","Careful, careful..."]],
  risk:[["Lucky guess!","I had a feeling.","Timing!"],["Called it!","Fortune favours the bold!","Read you like a book!"],["Well, well.","A small gamble.","That worked."]],
  challenge:[["The pile is mine.","A challenge well played.","Thank you kindly."],["Couldn't answer that!","My face card wins!","All mine!"],["That worked out.","I'll take these.","Nice and steady."]],
  lose:[["You were quicker.","Nice slap!","Well spotted."],["No! I was right there!","Next one's mine!","Hmph."],["Fair enough.","Good eyes.","Next time."]],
  out:[["I'm out. Good luck!","That's me done.","Out!"],["Noooo!","Out? Already?","I'll be watching!"],["Oh well. Out.","That's the end for me.","Goodbye, cards."]],
  back:[["I'm back in!","Back in the game!","Not done yet!"],["BACK! Miss me?","Comeback time!","Here I come!"],["Back again. Good.","Still here.","A quiet return."]],
  win:[["Good game, everyone!","Every card! Good game.","That was fun!"],["Champion of the table!","All mine! Every last card!","Too quick for you all!"],["Oh, I won. Good game.","Every card... how nice.","Thank you, everyone."]]
};
function line(G,s,kind){ var set=LINES[kind]; if(!set||!isCpu(G,s)) return null; var b=brainOf(G,s); return pick(b,set[b.t]); }
/* one short line for an engine event, or null (the page shows it under the seat, then lets it expire) */
function talk(G,ev){
  if(!ev) return null;
  var s=ev.s; if(s==null||s<0||!G.players[s]||!isCpu(G,s)) return null;
  var b=brainOf(G,s);
  if(ev.k==="slap") return {s:s,t:line(G,s,ev.back?"back":"slap")};
  if(ev.k==="false"&&!ev.ignored&&rnd(b)<0.6) return {s:s,t:line(G,s,"oops")};
  if(ev.k==="out") return {s:s,t:line(G,s,"out")};
  if(ev.k==="take"&&ev.why==="challenge"&&ev.n>=8&&rnd(b)<0.6) return {s:s,t:line(G,s,"challenge")};
  if(ev.k==="over") return isCpu(G,ev.winner)?{s:ev.winner,t:line(G,ev.winner,"win")}:null;
  return null;
}

/* ---------- learning at the end of a game (guarded; old or broken data never breaks a game) ---------- */
function finish(G){
  try{
    if(!G||!G.over||!G.ai||G.ai.done) return;
    G.ai.done=true;
    var t=readTable();
    for(var s=0;s<G.n;s++){
      var b=G.ai.b[s]; if(!b||!isCpu(G,s)) continue;
      t.plays[b.t]++; if(G.winners.indexOf(s)>=0) t.wins[b.t]++;
      if(b.rk.n){ t.n[b.t]+=b.rk.n; t.gain[b.t]+=b.rk.gain;
        var avg=b.rk.gain/b.rk.n; t.margin[b.t]=clamp(t.margin[b.t]+(avg>0.3?-0.05:avg<0?0.1:0),0.2,2.5); }
    }
    if(G.stats.fastest&&(!t.rec.fastest||G.stats.fastest<t.rec.fastest)) t.rec.fastest=Math.round(G.stats.fastest);
    if(G.stats.biggest>t.rec.biggest) t.rec.biggest=G.stats.biggest;
    t.games++;
    for(var i=0;i<3;i++){ if(t.plays[i]>1000){ t.plays[i]>>=1; t.wins[i]>>=1; } if(t.n[i]>5000){ t.n[i]/=2; t.gain[i]/=2; } }
    writeTable(t);
  }catch(e){}
}
function records(){ var t=readTable(); return {games:t.games,fastest:t.rec.fastest,biggest:t.rec.biggest}; }
function hasDecisions(G){ return !!(G&&G.o&&G.o.slaps)||!!(G&&G.o&&G.o.takeover); }

EG.Brain={NOTE:NOTE,SKILL:SKILL,TEMPER:TEMPER,TIER:TIER,KEY:KEY,LINES:LINES,stats:stats,
  react:react,pre:pre,riskResult:riskResult,decide:decide,baseline:baseline,baseReact:baseReact,think:think,line:line,talk:talk,
  finish:finish,records:records,hasDecisions:hasDecisions,setStore:setStore,readTable:readTable,brainOf:brainOf,readMood:readMood,
  oppModel:oppModel,pPattern:pPattern,exg:exg,_recall:recall};
if(typeof module!=="undefined"&&module.exports) module.exports=EG.Brain;
})(typeof window!=="undefined"?window:globalThis);
