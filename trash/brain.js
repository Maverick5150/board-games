/* TRASH - the computer players' brain. Loaded by engine.js in the browser (or require()d in tests after engine.js).
   Every decision is made from snapshot(G, seat) ONLY: every face-up card of every layout, the whole discard pile, the card this seat holds, how many cards are left in the stock, the turn.
   Nothing hidden is ever read (brain_test.js proves it: changing the face-down cards of every seat (this one's too), the stock order and the RNG never changes a decision).
   Nobody in Trash ever knows a face-down card, so the unknown cards are exchangeable: the pool of unseen cards (every card of the decks minus the face-up cards, the discard pile and the card in hand)
   is spread at random over the stock and the face-down slots, and the brain counts it exactly (a Jack and a dead card are counted by kind).
   Trash is nearly a game of pure luck (Pagat: "essentially a game of pure luck"): placing is compulsory, so a player's only decisions are the pile to draw from and the face-down slot a wild card goes on.
   Skills differ in KNOWLEDGE (RULES.md):
     easy    ignores what is face up: it takes the top of the discard pile whenever that card is a number card, whether or not the slot is still open (a wasted turn when it is not), draws the
             stock otherwise, and puts a wild card on a random face-down slot; a random legal move now and then.
     medium  takes the discard pile only when the card fits a face-down slot (or is wild), never to replace a wild card; a wild card goes on the first (lowest) face-down slot.
     hard    counts the unseen cards exactly: takes the discard pile whenever the card can be placed (also to replace a wild card in its slot), and puts a wild card on the face-down slot whose number
             is the rarest among the unseen cards (the Ace if all four are gone).
     expert  the hard choice, then determinised Monte Carlo for a wild card: the unseen cards sampled into the face-down slots and the stock (common random numbers for every candidate slot), each slot
             played out by the plain rule to the end of the layout, the slot with the fewest turns to finish wins when the sampled worlds say it is better than the hard slot. A budget of simulated
             steps (never the clock) bounds the work.
   Per AI-TASK.md every computer seat has its own brain, plain data in G.ai.b[seat] (saved with the game): a temperament (balanced / bold / reserved: it only breaks ties and picks the lines it says),
   a mood from the layout sizes, light learning across games in localStorage 'bg_ai_trash' (versioned, bounded, try/catch: which temperament wins on this device; a corrupt store never breaks a game),
   a sanity filter (never an illegal move) and short lines. Each brain has its own RNG (b.r): it never touches the game's G.rs. */
(function(g){
"use strict";
var TR=g.Trash; if(!TR&&typeof require!=="undefined"){ try{ require("./engine.js"); TR=g.Trash; }catch(e0){} }
var E=TR&&TR.Engine, KEY="bg_ai_trash", VER=1;
if(!E||TR.Brain) return;
var NOTE="Trash is mostly luck. Easy takes the pile without looking. Medium takes a card only when it fits. Hard counts every card and puts its Jack on the slot it is least likely to fill. Expert plays hundreds of imagined layouts before it picks the slot.";
var SKILL={easy:{label:"Easy"},medium:{label:"Medium"},hard:{label:"Hard"},expert:{label:"Expert"}};
var TEMPER=["balanced","bold","reserved"];
/* K = sampled worlds (at most), nodes = simulated steps per decision (a budget, never a clock) */
var TIER={easy:{K:0,nodes:0},medium:{K:0,nodes:0},hard:{K:0,nodes:0},expert:{K:240,nodes:60000}};
var scale=1, TUNE=null;
function tune(o){ TUNE=o||null; }
function setScale(f){ f=+f; scale=(isFinite(f)&&f>0)?f:1; }
var stats={calls:0,maxMs:0,totalMs:0,over10:0,over50:0,over250:0,errors:0,lastError:"",fallback:0,nodes:0,worlds:0,mc:0,over:0};
var store=null, storeSet=false;
function getStore(){ if(storeSet) return store; try{ return g.localStorage||null; }catch(e){ return null; } }
function setStore(s){ store=s; storeSet=true; }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function now(){ try{ return (g.performance&&g.performance.now)?g.performance.now():Date.now(); }catch(e){ return Date.now(); } }
var cur=null;      // the tuning of the seat being decided (G.players[s].tune: tests only)
function tv(k,d){ if(cur&&cur[k]!=null) return cur[k]; return (TUNE&&TUNE[k]!=null)?TUNE[k]:d; }

/* ---------- the per-device table (cross-game learning) ---------- */
function freshTable(){ return {v:VER,games:0,plays:[0,0,0],wins:[0,0,0],rec:{rounds:0,smallest:null,games:0}}; }
function num(x,max){ x=+x; return isFinite(x)&&x>0?Math.min(max,x):0; }
function readTable(){
  var t=freshTable();
  try{
    var s=getStore(), raw=s&&s.getItem(KEY); if(!raw) return t;
    var d=JSON.parse(raw); if(!d||typeof d!=="object"||d.v!==VER) return t;
    t.games=Math.floor(num(d.games,1e7));
    for(var i=0;i<3;i++){ t.plays[i]=Math.floor(num(d.plays&&d.plays[i],1e7)); t.wins[i]=Math.min(t.plays[i],Math.floor(num(d.wins&&d.wins[i],1e7))); }
    if(d.rec&&typeof d.rec==="object"){ t.rec.rounds=Math.floor(num(d.rec.rounds,1e7)); t.rec.games=Math.floor(num(d.rec.games,1e7)); var sm=d.rec.smallest; t.rec.smallest=(typeof sm==="number"&&isFinite(sm)&&sm>=1&&sm<=10)?Math.floor(sm):null; }
  }catch(e){}
  return t;
}
function writeTable(t){ try{ var s=getStore(); if(s) s.setItem(KEY,JSON.stringify(t)); }catch(e){} }

/* ---------- helpers ---------- */
function hash(str){ var h=2166136261; str=String(str); for(var i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function rnd(b){ b.r=(Math.imul(b.r,1664525)+1013904223)>>>0; return b.r/4294967296; }
function pick(b,a){ return a[Math.floor(rnd(b)*a.length)]; }
function rfOf(b){ return function(){ return rnd(b); }; }
function isCpu(G,s){ var p=G.players[s]; return !!p&&!p.human; }
function skillOf(G,s){ var k=G.players[s]&&G.players[s].skill; return (k==="easy"||k==="hard"||k==="expert")?k:"medium"; }
function brainOf(G,s){
  if(!G.ai||G.ai.v!==VER) G.ai={v:VER,b:{}};
  var b=G.ai.b[s];
  if(!b){
    /* the seed is made from what this seat can see (its own layout, the discard pile, the table), never from the game's RNG state G.rs */
    var sn=E.snapshot(G,s), t=readTable(), h=hash(G.players[s].name+"|"+s+"|"+G.n+"|"+sn.round+"|"+sn.dealer+"|"+sn.discard.join(",")+"|"+sn.grids.map(function(a){ return a.map(function(x){ return x.card; }).join(","); }).join("/"));
    var w=[1,1,1], i; for(i=0;i<3;i++) if(t.plays[i]>=10) w[i]=0.6+0.8*t.wins[i]/t.plays[i];
    var x=(h%1000)/1000*(w[0]+w[1]+w[2]), k=0; while(k<2&&x>w[k]){ x-=w[k]; k++; }
    b=G.ai.b[s]={t:k,r:(h^0x9e3779b9)>>>0,mood:"balanced",said:-9};
  }
  return b;
}
function timed(f){
  var t=now(), r=null;
  try{ r=f(); }catch(e){ stats.errors++; stats.lastError=String(e&&e.message||e)+" "+String(e&&e.stack||"").split("\n")[1]; r=null; }
  var d=now()-t; stats.calls++; stats.totalMs+=d; if(d>stats.maxMs) stats.maxMs=d; if(d>10) stats.over10++; if(d>50) stats.over50++; if(d>250) stats.over250++;
  return r;
}

/* ---------- what the snapshot tells (the only input) ----------
   A card is counted by its CODE: 1..10 = the number card for slot code-1 (Ace = 1), 11 = a wild card, 0 = a dead card (cannot be placed at all). */
function codeOf(o,id){ var p=E.pipOf(id); return p?p:(E.isWild(o,id)?11:0); }
function newCtx(snap,skill){
  var o=snap.o, n=snap.n, me=snap.me, c={snap:snap,o:o,n:n,me:me,skill:skill,sz:snap.sz[me],cnt:[],N:0,lay:[],down:0,top:-1,topCode:-1,held:-1,heldCode:-1}, r, s, i, a, k, nd=snap.nd, wr=0;
  for(r=11;r<=13;r++) if(E.isWild(o,E.cid(r,0,0))) wr++;
  for(k=0;k<12;k++) c.cnt.push(0);
  for(k=1;k<=10;k++) c.cnt[k]=4*nd;
  c.cnt[11]=wr*4*nd+(o.jokers==="on"?2*nd:0);
  c.cnt[0]=snap.total-c.cnt[11]-40*nd;
  for(s=0;s<n;s++){ a=snap.grids[s]; for(i=0;i<a.length;i++) if(a[i].up) c.cnt[codeOf(o,a[i].card)]--; }
  for(i=0;i<snap.discard.length;i++) c.cnt[codeOf(o,snap.discard[i])]--;
  if(snap.held>=0){ c.held=snap.held; c.heldCode=codeOf(o,snap.held); c.cnt[c.heldCode]--; }
  var N=0; for(k=0;k<12;k++){ if(c.cnt[k]<0) c.cnt[k]=0; N+=c.cnt[k]; } c.N=N;
  a=snap.grids[me]; for(i=0;i<a.length;i++){ if(!a[i].up){ c.lay.push(0); c.down++; } else c.lay.push(codeOf(o,a[i].card)===11?2:1); }
  c.top=snap.discard.length?snap.discard[snap.discard.length-1]:-1; c.topCode=c.top>=0?codeOf(o,c.top):-1;
  return c;
}
/* can a card of this code be placed on a layout (lay: 0 down, 1 up natural, 2 up wild; sz slots)? med = the medium view: a number card fits only a face-down slot */
function fits(code,lay,sz,med){
  if(code===11) { for(var i=0;i<sz;i++) if(lay[i]===0) return true; return false; }
  if(code<1||code>sz) return false;
  var l=lay[code-1]; return l===0||(!med&&l===2);
}
function pickBy(legal,f){ for(var i=0;i<legal.length;i++) if(f(legal[i])) return legal[i]; return null; }

/* ---------- decisions: easy ---------- */
function decideEasy(c,b,legal){
  var snap=c.snap, rf=rfOf(b), i;
  if(rf()<0.08) return legal[Math.floor(rf()*legal.length)];            // a random move now and then
  if(snap.ph==="draw"){
    var can=pickBy(legal,function(m){ return m.from==="discard"; }), st=pickBy(legal,function(m){ return m.from==="stock"; });
    var looks=c.topCode>=1&&c.topCode<=c.sz||c.topCode===11;            // a number card within the layout, or a wild card: it does not look at which slots are open
    if(can&&looks&&rf()<0.7) return can;
    return st||can||legal[0];
  }
  return legal[Math.floor(rf()*legal.length)];                            // a wild card: any face-down slot (a number card has one slot, so it is forced anyway)
}
/* ---------- decisions: medium ---------- */
function decideMedium(c,b,legal){
  var snap=c.snap;
  if(snap.ph==="draw"){
    var can=pickBy(legal,function(m){ return m.from==="discard"; }), st=pickBy(legal,function(m){ return m.from==="stock"; });
    if(!can) return st; if(!st) return can;
    return (c.topCode>=1&&fits(c.topCode,c.lay,c.sz,true))||(c.topCode===11&&fits(11,c.lay,c.sz,true))?can:st;
  }
  return legal[0];                                                        // the first (lowest) face-down slot; a number card has one
}
/* ---------- decisions: hard (counting) ---------- */
/* the rarest number among the unseen cards first; ties: the temperament (bold: the higher slot) */
function wildOrder(c,b,legal){
  var sc=legal.map(function(m,j){ return {m:m,j:j,u:c.cnt[m.slot+1]+(b.t===1?-m.slot*1e-3:m.slot*1e-3)}; });
  sc.sort(function(p,q){ return p.u-q.u; });
  return sc;
}
function decideHard(c,b,legal){
  var snap=c.snap;
  if(snap.ph==="draw"){
    var can=pickBy(legal,function(m){ return m.from==="discard"; }), st=pickBy(legal,function(m){ return m.from==="stock"; });
    if(!can) return st; if(!st) return can;
    return fits(c.topCode,c.lay,c.sz,false)?can:st;
  }
  return wildOrder(c,b,legal)[0].m;
}

/* ---------- expert: the hard slot, checked by sampled worlds ----------
   A lean simulation of my own layout only (opponents never touch it): the unseen cards are sampled (the first ones into my face-down slots, the next ones are the stock in order), then the seat plays its turns
   with the plain rule (a number card on its slot, a wild card on the rarest open slot, every turn a stock card) until the layout is complete. The value of a world is the number of turns used (fewer is better). */
function sampleWorld(c,rf,hid){
  var pool=[], k, i, j, x, m=0, need=c.down+Math.min(c.snap.stockN,60);
  for(k=0;k<12;k++) for(i=0;i<c.cnt[k];i++) pool.push(k);
  var L=pool.length; if(need>L) need=L;
  for(i=0;i<need;i++){ j=i+Math.floor(rf()*(L-i)); x=pool[i]; pool[i]=pool[j]; pool[j]=x; }
  hid.length=0; for(i=0;i<c.down;i++) hid.push(pool[i]);
  var stock=[]; for(i=c.down;i<need;i++) stock.push(pool[i]);
  return stock;
}
/* the turns (at most cap) a seat needs from the position lay (copied), after putting a wild card on slot slot0 (held card = the one in hand) */
function runTurns(c,hid,stock,slot0,order,lay,sz,cap,ctr){
  var L=lay.slice(), H=hid.slice(), d=0, i, di=0, sp=0, held, turns=0, k, p, tmp;
  /* hid[j] is the card of the j-th face-down slot (in slot order): map slot -> hidden card */
  var hmap=new Array(sz); for(i=0;i<sz;i++) hmap[i]=L[i]===0?H[di++]:-1;
  var downLeft=0; for(i=0;i<sz;i++) if(L[i]===0) downLeft++;
  var first=true;
  while(true){
    if(first){ held=11; first=false; k=slot0; }
    else {
      if(sp>=stock.length) return cap;
      held=stock[sp++]; turns++; ctr.n++; if(turns>cap) return cap; k=-1;
    }
    /* the chain of one turn */
    while(true){
      ctr.n++;
      if(held===11){
        if(k<0){ for(i=0;i<order.length;i++){ if(order[i]<sz&&L[order[i]]===0){ k=order[i]; break; } } if(k<0) return turns; }
        tmp=hmap[k]; L[k]=2; hmap[k]=-1; downLeft--;
        if(downLeft===0) return turns;
        held=tmp; k=-1;
      } else if(held>=1&&held<=sz&&(L[held-1]===0||L[held-1]===2)){
        p=held-1;
        if(L[p]===0){ tmp=hmap[p]; L[p]=1; hmap[p]=-1; downLeft--; if(downLeft===0) return turns; held=tmp; }
        else { L[p]=1; held=11; }                       // a number card replaces a wild card: the wild card is in hand
        k=-1;
      } else break;                                     // the card cannot be placed: the turn is over
    }
  }
}
function decideExpert(c,b,legal,T){
  var base=wildOrder(c,b,legal), hardM=base[0].m;
  if(c.snap.ph!=="place"||c.heldCode!==11||legal.length<=1) return decideHard(c,b,legal);
  var maxW=Math.max(8,Math.round(T.K*scale)), budget=Math.round(T.nodes*scale), rf=rfOf(b), hid=[], ctr={n:0}, cap=60;
  var M=Math.min(legal.length,tv("topM",6)), cand=base.slice(0,M).map(function(x){ return x.m.slot; }), hix=0;
  var order=[]; for(var q=0;q<10;q++) order.push(q); order.sort(function(p,r){ return c.cnt[p+1]-c.cnt[r+1]||p-r; });
  var vals=[], i, w, stock, v; for(i=0;i<M;i++) vals.push([]);
  for(w=0;w<maxW&&(ctr.n<budget||w<12);w++){
    stock=sampleWorld(c,rf,hid);
    for(i=0;i<M;i++){ v=runTurns(c,hid,stock,cand[i],order,c.lay,c.sz,cap,ctr); vals[i].push(-v); }
  }
  stats.nodes+=ctr.n; stats.worlds+=w; stats.mc++;
  var best=hix, bm=0, z=tv("z",1.0), m2, sd, se, d, j, nW=vals[0].length;
  for(i=1;i<M;i++){
    m2=0; for(j=0;j<nW;j++) m2+=vals[i][j]-vals[hix][j]; m2/=nW;
    sd=0; for(j=0;j<nW;j++){ d=vals[i][j]-vals[hix][j]-m2; sd+=d*d; } sd=Math.sqrt(sd/Math.max(1,nW-1)); se=sd/Math.sqrt(nW);
    if(m2>bm&&m2>z*se&&m2>tv("minGain",0.05)){ bm=m2; best=i; }
  }
  if(best!==hix) stats.over++;
  var slot=cand[best]; return pickBy(legal,function(m){ return m.slot===slot; })||hardM;
}

/* ---------- the move the engine needs from this seat ---------- */
function decide(G,s){
  cur=(G.players[s]&&G.players[s].tune&&typeof G.players[s].tune==="object")?G.players[s].tune:null;
  var r=timed(function(){
    var snap=E.snapshot(G,s), legal=snap.legal;
    if(!legal.length) return null;
    var f=legal[0];
    if(f.t==="deal"||f.t==="discard") return f;
    if(legal.length===1) return legal[0];
    var b=brainOf(G,s), skill=skillOf(G,s), c=newCtx(snap,skill);
    readMood(snap,b);
    if(skill==="easy") return decideEasy(c,b,legal);
    if(skill==="medium") return decideMedium(c,b,legal);
    if(skill==="hard") return decideHard(c,b,legal);
    return decideExpert(c,b,legal,TIER.expert);
  });
  cur=null;
  var L2=E.legal(G,s);
  if(!r||!L2.some(function(x){ return x.t===r.t&&x.slot===r.slot&&x.from===r.from; })){ stats.fallback++; return E.defaultMove(G,s,{plain:true}); }
  return clean(r);
}
function clean(m){ var o={t:m.t,s:m.s}; if(m.slot!==undefined) o.slot=m.slot; if(m.from!==undefined) o.from=m.from; return o; }
function readMood(snap,b){
  var me=snap.me, mine=snap.sz[me], mn=1e9, mx=0, s;
  for(s=0;s<snap.n;s++) if(s!==me){ if(snap.sz[s]<mn) mn=snap.sz[s]; if(snap.sz[s]>mx) mx=snap.sz[s]; }
  b.mood=(mine-mn>=3)?"bold":(mx-mine>=3)?"reserved":"balanced";
  return b.mood;
}

/* ---------- the baseline (tournament only): a uniform random legal move ---------- */
function baseline(G,s,rf){
  var L2=E.legal(G,s); if(!L2.length) return null;
  return L2[Math.floor((rf?rf():rnd(brainOf(G,s)))*L2.length)];
}

/* ---------- pacing and talk ---------- */
function think(G,s){ var b=brainOf(G,s), l=E.legal(G,s); return (l.length<=1?0.35:0.8)+rnd(b)*0.35; }
var LINES={
  jack:[["A Jack, wonderful.","A wild card!","Jack, that goes anywhere."],["A Jack! Yes!","Wild card, here we go!","Look at that Jack!"],["A Jack. Useful.","Wild. Good.","That will do nicely."]],
  chain:[["What a chain.","One after another.","That is going well."],["Chain reaction!","Keep them coming!","Boom, boom, boom!"],["A fine run of cards.","That went nicely.","Rather good."]],
  out:[["All my cards are up.","That's my last card.","I'm done."],["All up! Catch me!","Done! Beat that!","Finished!"],["I believe I'm done.","Everything is face up.","That is all of them."]],
  win:[["That round is mine.","One card fewer for me.","A good round."],["Round's mine!","Too easy!","Smaller layout for me!"],["A pleasant round.","I'll take it.","Quite good."]],
  lose:[["Well played.","You were faster.","Good round."],["Next round!","Ugh, so close!","Argh!"],["Fair enough.","On to the next.","Nicely done."]],
  match:[["Good game, everyone!","Down to one card, and done.","I win the game."],["Champion!","That's the game!","Too good!"],["Thank you, all.","The game is mine.","A pleasant game."]]
};
function line(G,s,kind){ var set=LINES[kind]; if(!set||!isCpu(G,s)) return null; var b=brainOf(G,s); return pick(b,set[b.t]); }
/* one short line for the events of a move, or null: {s,text} */
function react(G,ev){
  try{
    if(!ev||!ev.length) return null;
    var i, e, over=null, ro=null, out=null, place=null, mover=-1;
    for(i=0;i<ev.length;i++){ e=ev[i];
      if(e.k==="over") over=e; else if(e.k==="roundover") ro=e; else if(e.k==="out"&&!out) out=e; else if(e.k==="place"&&!place) place=e; }
    if(over){ var w=over.winner; if(!(w>=0)||!over.winners||!over.winners.length) return null; if(isCpu(G,w)) return {s:w,text:line(G,w,"match")}; for(var q=0;q<G.n;q++) if(q!==w&&isCpu(G,q)&&over.winners.indexOf(q)<0) return {s:q,text:line(G,q,"lose")}; return null; }
    if(ro){ var hw=ro.win[0]; if(hw!=null&&isCpu(G,hw)&&ro.win.length===1) return {s:hw,text:line(G,hw,"win")}; for(var z=0;z<G.n;z++) if(ro.win.indexOf(z)<0&&isCpu(G,z)&&rnd(brainOf(G,z))<0.3) return {s:z,text:line(G,z,"lose")}; return null; }
    mover=out?out.s:place?place.s:-1;
    if(mover>=0&&isCpu(G,mover)){
      var b=brainOf(G,mover); if(G.turns-b.said<3) return null;
      var kind=null;
      if(out&&rnd(b)<0.9) kind="out";
      else if(G.chain>=4&&rnd(b)<0.6) kind="chain";
      else if(place&&E.isWild(G.o,place.card)&&rnd(b)<0.5) kind="jack";
      if(kind){ b.said=G.turns; return {s:mover,text:line(G,mover,kind)}; }
    }
    return null;
  }catch(e2){ return null; }
}

/* ---------- learning at the end of a game (guarded; old or broken data never breaks a game) ---------- */
function finish(G){
  try{
    if(!G||!G.over||!G.ai||G.ai.done) return;
    G.ai.done=true;
    var t=readTable(), s;
    for(s=0;s<G.n;s++){
      var b=G.ai.b[s]; if(!b||!isCpu(G,s)) continue;
      t.plays[b.t]++; if(G.winners.indexOf(s)>=0) t.wins[b.t]++;
      t.rec.rounds+=G.players[s].st.rounds; if(t.rec.smallest===null||G.sz[s]<t.rec.smallest) t.rec.smallest=G.sz[s];
    }
    t.games++; t.rec.games++;
    for(var i=0;i<3;i++){ if(t.plays[i]>1000){ t.plays[i]>>=1; t.wins[i]>>=1; } }
    writeTable(t);
  }catch(e){}
}
function records(){ var t=readTable(); return {games:t.games,rounds:t.rec.rounds,smallest:t.rec.smallest}; }
function hasDecisions(){ return true; }

TR.Brain={NOTE:NOTE,SKILL:SKILL,TEMPER:TEMPER,TIER:TIER,KEY:KEY,LINES:LINES,stats:stats,
  decide:decide,baseline:baseline,think:think,react:react,line:line,finish:finish,records:records,hasDecisions:hasDecisions,setStore:setStore,setScale:setScale,tune:tune,
  readTable:readTable,brainOf:brainOf,skillOf:skillOf,
  _ctx:newCtx,_fits:fits,_sampleWorld:sampleWorld,_runTurns:runTurns,_wildOrder:wildOrder};
if(typeof module!=="undefined"&&module.exports) module.exports=TR.Brain;
})(typeof window!=="undefined"?window:globalThis);
