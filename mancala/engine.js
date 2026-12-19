/* MANCALA - pure rules engine (no DOM). Node: module.exports = Mancala.Engine; browser: window.Mancala.Engine.
   Rules: BG_audit/games/mancala/RULES.md (researched 2026-12-16; source keys are listed there). "Mancala" is a family of old sowing games; Kalah (William
   Champion, patented 1952) is the one sold as "Mancala" in the West and Oware (West Africa) is the best known African member. The names are old and
   the rules are not protected; the page must not copy a manufacturer's art.
   Rule sheets read: Smithsonian store / Wood Expressions, Big Game Hunters 3510, Regal Games 7400-A (Kalah as sold); Wikipedia and Mancala World
   (Kalah, Oware, Awari); Irving/Donkers/Uiterwijk "Solving Kalah" (ICGA J. 23(3), 2000); Romein & Bal on Awari; PlayStrategy and Brettspielnetz (Oware).
   Versions (every one documented completely):
     Kalah   6 houses a side + a store each, 4 seeds a house, sow counter-clockwise into your own store but never the opponent's, the last seed in
             your store gives another turn, the last seed in an empty house of yours captures the opposite house (if it has seeds), the game ends
             when one side is empty and each player keeps the seeds left on their own side.
     Oware   (Abapa) 6 houses a side, no stores, 4 seeds a house, sow counter-clockwise, the starting house is skipped, the last seed that brings an
             opponent house to 2 or 3 captures it and the houses before it that are also 2 or 3, a grand slam captures nothing, you must feed an empty
             opponent, 25 captured seeds win, 24 each is a draw.
   Not built (RULES.md says why): Ayo(ayo), Congkak, Bao, Oh-Wah-Ree as a named Version (Oware's House rows reach it: Grand slam = captures, Feeding = off).
   House rows (default off): who starts (default: each player draws a card, the high card starts, a tie draws again; or Player 1, youngest, take turns, loser, coin), pie (swap) rule, houses 4..8, seeds 3..6, capture even if the opposite house is empty or never, who takes the
   seeds when a side is empty, ends when the player to move has no seeds; Oware: five grand slam treatments, feeding on/off, cycle handling, few-seeds end.
   State G is plain JSON (saves + Party); G.v is the save-shape version; the RNG state is G.rs (mulberry32): it only draws the starter (the card draw or a coin toss).
   BOARD: one flat array G.b of 2P+2 counts (P = houses a side), in SOWING ORDER (counter-clockwise = increasing index, wrapping):
     b[0 .. P-1]       seat 0's houses, left to right as seat 0 sees them (house p of seat 0 is index p)
     b[P]              seat 0's store (Kalah: the store; Oware: the seeds seat 0 has captured)  - to seat 0's right
     b[P+1 .. 2P]      seat 1's houses, left to right as seat 1 sees them (house p of seat 1 is index P+1+p)
     b[2P+1]           seat 1's store                                                            - to seat 1's right
   The house opposite index i (0 <= i < P or P+1 <= i <= 2P) is 2P-i. On a table the two players face each other: seat 0 sits at the bottom, so seat
   1's houses run right to left on seat 0's screen and seat 1's store is at the LEFT end. Sowing runs along the bottom row left to right, into seat 0's
   store at the right end, then along the top row right to left, then (Kalah: seat 1's store is skipped) back to the bottom row's left end.
   G.mv = the public move list (seat * 1000 + house p, 100 = swap). G.mc = moves each seat has made. G.seen = Oware repeated-position counts.
   Moves (apply(G, m) -> {ok, msg, ev}; anything odd, stray fields included, is refused and changes nothing):
     {t:"sow", s, p}      lift every seed of your house p (0 = your leftmost) and sow them
     {t:"swap", s}        House pie rule (Kalah): the second player, on its first turn, takes over the first player's side
   Events (in order, for a page or a Party TV to animate): sow {s,p,i,n,path:[index..],last}, capture {s,cells:[index..],n,last}, forfeit {s,cells,n}
   (Oware grand slam that captures nothing), extra {s} (Kalah: only when the same player really moves again; a last seed in the store that ends the game gives no extra), swap {s}, sweep {to:[n0,n1],cells:[index..]} (seeds swept into the stores at the end),
   win {s,why}, draw {why}, turn {s}, over {winner,why}. The last event of a running game is {e:"turn"}; a finished game ends with exactly one {e:"over"}.
   Perfect information: snapshot(G, seat) is the whole table + that seat's legal moves (seat -1 = the TV); the RNG never leaves the engine.
   Party: need(G) / turnOf(G) say who acts; a quiet seat plays defaultMove(G, s) (a sound 2-ply move; hard / expert seats ask the Brain when brain.js
   is loaded); everything needed to resume a game is in G (JSON.stringify(G) and back continues identically). */
(function(g){
"use strict";
var MC=g.Mancala=g.Mancala||{};
var VER=1, MINP=2, MAXP=2, CAP=600;
var FIRSTS=["draw","seat0","youngest","alternate","loser","random"], DRAWMAX=5;
var CAPTURES=["opp","empty","none"], SWEEPS=["owner","empty","mover","none"], ENDS=["empty","turn"];
var GRANDS=["none","illegal","awari","capture","ivory","remain"], FEEDS=["must","off"], CYCLES=["twice","three","off"];
var WHYS=["","empty","majority","stuck","cycle","cap","few","slam"];

/* ---------------- RNG (mulberry32, state in G.rs) ---------------- */
function rnd(G){ var t=(G.rs=(G.rs+0x6D2B79F5)>>>0); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }
function rint(G,n){ return Math.floor(rnd(G)*n); }

/* ---------------- options / versions ---------------- */
function defaultOpts(){
  return {
    version:"kalah",
    first:"draw",       // draw = each player draws a card, the high card starts | seat0 = the players decide | youngest | alternate | loser | random
    youngest:-1,        // the seat of the youngest human when first = "youngest"
    swap:false,         // Kalah, House: the pie rule
    pits:6,             // Kalah: houses a side (6 published; 4..8 House; 1..8 accepted for the tests of solved boards)
    seeds:4,            // Kalah: seeds in each house (4 published; 3, 5, 6 House; 1..6 accepted)
    capture:"opp",      // Kalah: opp = capture only if the opposite house has seeds | empty = also when it is empty | none
    sweep:"owner",      // Kalah: the seeds left when the game ends: owner = each takes their own side | empty = the player with the empty side | mover | none
    endwhen:"empty",    // Kalah: empty = the game ends the moment one side is empty | turn = when the player to move has no seeds
    grand:"none",       // Oware: none = legal, captures nothing | illegal | awari | capture | ivory | remain
    feed:"must",        // Oware: must = you must give an empty opponent seeds | off
    cycle:"twice",      // Oware: twice = a position that occurs a second time ends the game | three | off
    few:"off"           // Oware: off | 3 = the game ends when 3 or fewer seeds are left on the board
  };
}
function mergeOpts(o){ var d=defaultOpts(), k; for(k in (o||{})) if(o[k]!==undefined&&Object.prototype.hasOwnProperty.call(d,k)) d[k]=o[k]; return d; }
var VERSIONS=[
  {id:"kalah",name:"Kalah",tag:"6 houses - 4 seeds - extra turns and captures",
    desc:"The Mancala sold in shops. Sow your seeds counter-clockwise, one in each house, one in your own store, none in your opponent's. End in your store and you move again. End in an empty house of yours and you capture that seed and everything in the house opposite. When one side is empty the game ends and each player keeps the seeds on their own side; most seeds in the store wins.",
    opts:{pits:6,seeds:4,capture:"opp",sweep:"owner",endwhen:"empty"},lock:["grand","feed","cycle","few"]},
  {id:"oware",name:"Oware",tag:"Abapa - capture houses of 2 and 3",
    desc:"The West African game. Twelve houses, four seeds each, no stores. Sow counter-clockwise, skipping the house you started from. If your last seed makes an opponent house exactly 2 or 3 you capture it, and the houses before it that are also 2 or 3. You must give an empty opponent seeds if you can. Capture 25 to win; 24 each is a draw.",
    opts:{pits:6,seeds:4,grand:"none",feed:"must",cycle:"twice",few:"off"},lock:["pits","seeds","capture","sweep","endwhen","swap"]}
];
/* [key, label, type, choices, house (1 = tag "House"), versions it applies to (null = all), minimum players, needs (a key that must be on), tag text] */
var HOUSE=[
  ["first","Who starts","choice",[["draw","Draw a card (high card starts)"],["seat0","Player 1 (the players decide)"],["youngest","The youngest player (Regal sheet)"],["alternate","Take turns starting (House)"],["loser","The loser starts (House)"],["random","A coin toss (Smithsonian sheet)"]],0,null,0,null,"Published, plus House choices"],
  ["swap","Pie rule: the second player may swap sides after the first turn","bool",null,1,["kalah"],0,null,"House"],
  ["pits","Houses on each side","choice",[[6,"6 (standard)"],[4,"4"],[5,"5"],[7,"7"],[8,"8"]],1,["kalah"],0,null,"House"],
  ["seeds","Seeds in each house","choice",[[4,"4 (standard)"],[3,"3"],[5,"5"],[6,"6"]],1,["kalah"],0,null,"House"],
  ["capture","Capture","choice",[["opp","When the opposite house has seeds (standard)"],["empty","Even when the opposite house is empty"],["none","No captures"]],0,["kalah"],0,null,"Published variant"],
  ["sweep","When a side is empty, the seeds left go to","choice",[["owner","The player whose side they are on (standard)"],["empty","The player with the empty side"],["mover","The player who made the last move"],["none","Nobody (they are not counted)"]],0,["kalah"],0,null,"Published variant"],
  ["endwhen","The game ends","choice",[["empty","As soon as one side is empty (standard)"],["turn","When the player to move has no seeds"]],0,["kalah"],0,null,"Published variant"],
  ["grand","Grand slam (a move that would capture all your opponent's seeds)","choice",[["none","Legal, but it captures nothing (Abapa, international)"],["illegal","Not allowed"],["awari","Not allowed unless every move is one (Awari)"],["capture","It captures everything (Oh-Wah-Ree)"],["ivory","It captures if that takes you past 24 (Ivory Coast)"],["remain","It captures, and your opponent takes what is left on the board"]],0,["oware"],0,null,"Published variants"],
  ["feed","Feeding an opponent with no seeds","choice",[["must","You must feed them if you can (standard)"],["off","No obligation (Oh-Wah-Ree)"]],0,["oware"],0,null,"Published variants"],
  ["cycle","An endless cycle","choice",[["twice","A position that comes up a second time ends the game"],["three","A position that comes up a third time ends the game"],["off","Off (a 600-move limit ends it)"]],1,["oware"],0,null,"House"],
  ["few","Few seeds left","choice",[["off","Off"],[3,"The game ends when 3 or fewer seeds are left"]],0,["oware"],0,null,"Published (a school exam's rule)"]
];
var HDESC={
  first:"By default each player draws a card and the highest card starts (a tie draws again): nobody has to argue about it. The Regal sheet says the youngest player goes first, the Smithsonian sheet says toss a coin. House: Player 1 simply starts, you take turns starting, or the loser of the last game starts. Kalah is a first-player game: the first player wins the standard 6 x 4 board with best play.",
  swap:"A fairness rule of our own (it is common online): after the first player's turn the second player may take over that side instead of moving.",
  pits:"Kalah(6,4) is the standard board; 4 to 8 houses are common house sizes.",
  seeds:"Kalah is sold with 4 seeds a house; 3, 5 and 6 are common house rules.",
  capture:"The sheets and Wikipedia capture only when the opposite house has seeds. Many players (and the published solutions of Irving et al.) also capture the lone seed when it is empty. 'No captures' is a house rule of a Kalah app.",
  sweep:"The sheets: when one side is empty the player who still has seeds on their side keeps them. Variants: the player who ran out of seeds takes them, the player who made the last move takes them, or they are not counted.",
  endwhen:"The usual rule ends the game the moment one side is empty. A variant plays on until the player whose turn it is has no seeds to sow.",
  grand:"A grand slam would capture every seed your opponent has. Abapa (international): it is legal but captures nothing. Others: not allowed; not allowed unless every move is one (Awari); it captures everything (Oh-Wah-Ree); it captures if it takes you past 24 (Ivory Coast); it captures and your opponent takes the rest.",
  feed:"Standard Oware: if your opponent has no seeds you must make a move that gives them some; if you cannot, the game ends and you keep the seeds on your side. Oh-Wah-Ree does not have this rule.",
  cycle:"Oware can go round in circles. Wikipedia: the game ends when a position repeats with the same player to move, and each player keeps the seeds on their side. 'Twice' ends it at the second occurrence, 'third' at the third.",
  few:"A school exam's version of Oware ends the game when 3 seeds or fewer remain on the board; each player keeps the seeds on their side."
};
function versionOf(id){ for(var i=0;i<VERSIONS.length;i++) if(VERSIONS[i].id===id) return VERSIONS[i]; return null; }
function versionOpts(id,extra){
  var v=versionOf(id)||VERSIONS[0], o={version:v.id}, k;
  for(k in v.opts) o[k]=v.opts[k];
  for(k in (extra||{})) if(k!=="version") o[k]=extra[k];
  return normalize(mergeOpts(o),2);
}
function houseFor(h,version,n,o){
  if(h[5]&&h[5].indexOf(version)<0) return false;
  if(h[6]&&n&&n<h[6]) return false;
  if(h[7]&&o&&!o[h[7]]) return false;
  return true;
}
/* the rows the setup page should show for this version, player count and options */
function houseRows(version,n,o){
  var out=[]; HOUSE.forEach(function(h){ if(houseFor(h,version,n,o)) out.push(h); }); return out;
}
function maxPlayers(){ return MAXP; }
/* makes every combination of options legal (locked keys, rules that do not apply to the Version go back to their default) */
function normalize(o,n){
  var v=versionOf(o.version); if(!v){ o.version="kalah"; v=VERSIONS[0]; }
  var d=defaultOpts(), id=o.version;
  if(FIRSTS.indexOf(o.first)<0) o.first="draw";
  var y=Math.floor(+o.youngest); o.youngest=(o.first==="youngest"&&y>=0&&y<2)?y:-1;
  if(o.first==="youngest"&&o.youngest<0) o.first="seat0";
  if(id==="kalah"){
    o.swap=!!o.swap;
    var p=Math.floor(+o.pits), sd=Math.floor(+o.seeds);
    o.pits=(p>=1&&p<=8)?p:6; o.seeds=(sd>=1&&sd<=6)?sd:4;
    if(CAPTURES.indexOf(o.capture)<0) o.capture="opp";
    if(SWEEPS.indexOf(o.sweep)<0) o.sweep="owner";
    if(ENDS.indexOf(o.endwhen)<0) o.endwhen="empty";
    o.grand=d.grand; o.feed=d.feed; o.cycle=d.cycle; o.few=d.few;
  } else {
    o.swap=false; o.pits=6; o.seeds=4; o.capture=d.capture; o.sweep=d.sweep; o.endwhen=d.endwhen;
    if(GRANDS.indexOf(o.grand)<0) o.grand="none";
    if(FEEDS.indexOf(o.feed)<0) o.feed="must";
    if(CYCLES.indexOf(o.cycle)<0) o.cycle="twice";
    o.few=(+o.few===3)?3:"off";
  }
  return o;
}
function describe(o){
  if(o.version==="oware"){
    var t="Abapa, 6 houses, 4 seeds";
    if(o.grand!=="none") t+=", grand slam: "+o.grand;
    if(o.feed==="off") t+=", no feeding rule";
    return t;
  }
  var s=o.pits+" houses, "+o.seeds+" seeds";
  if(o.capture==="empty") s+=", captures even an empty opposite"; else if(o.capture==="none") s+=", no captures";
  if(o.swap) s+=", pie rule";
  return s;
}

/* ---------------- the core: rules on a plain array (the engine, the brain and the tests all use it) ---------------- */
var CFGS={};
/* the compiled rule set for options o on a board holding T seeds */
function cfgFor(o,T){
  var key=[o.version,o.pits,o.capture,o.sweep,o.endwhen,o.grand,o.feed,o.few,o.cycle,T].join("|"), c=CFGS[key];
  if(c) return c;
  var P=o.pits, N=2*P+2, k=o.version==="kalah", nx=[[],[]], opp=[], s, i, j;
  for(s=0;s<2;s++) for(i=0;i<N;i++){
    j=(i+1)%N;
    if(k){ if(j===(1-s)*(P+1)+P) j=(j+1)%N; }
    else { while(j===P||j===2*P+1) j=(j+1)%N; }
    nx[s].push(j);
  }
  for(i=0;i<N;i++) opp.push(i%(P+1)===P?-1:2*P-i);
  c=CFGS[key]={k:k,P:P,N:N,T:T,win:Math.floor(T/2)+1,cap:{opp:1,empty:2,none:0}[o.capture],
    sweep:SWEEPS.indexOf(o.sweep),endwhen:ENDS.indexOf(o.endwhen),grand:GRANDS.indexOf(o.grand),feed:o.feed==="must",few:o.few===3?3:0,
    cycle:o.cycle,nx:nx,opp:opp};
  return c;
}
function cfgOf(G){ return cfgFor(G.o,G.T); }
function sideSum(b,lo,P){ var t=0, i; for(i=0;i<P;i++) t+=b[lo+i]; return t; }
var SB=new Int8Array(40), SR={path:null,cells:null,n:0,last:-1,gain:0,extra:false,forfeit:false,slam:false,remain:false,capN:0}, GT=new Int8Array(40);
function newRes(rec){ return {path:rec?[]:null,cells:rec?[]:null,n:0,last:-1,gain:0,extra:false,forfeit:false,slam:false,remain:false,capN:0,forfeitN:0}; }
/* play house p of seat s on board b (mutates b: sow + capture); r receives what happened (r.path / r.cells are filled when they are arrays) */
function play(cf,b,s,p,r){
  var P=cf.P, i0=s*(P+1)+p, n=b[i0], nx=cf.nx[s], i=i0, k=cf.k, st=s*(P+1)+P, path=r.path, o, os, j, tot, cnt, opp, take, g;
  r.n=n; r.gain=0; r.extra=false; r.forfeit=false; r.slam=false; r.remain=false; r.capN=0;
  if(path) path.length=0; if(r.cells) r.cells.length=0;
  b[i0]=0;
  while(n>0){ i=nx[i]; if(i===i0&&!k) i=nx[i]; b[i]++; n--; if(path) path.push(i); }
  r.last=i;
  if(k){
    if(i===st){ r.extra=true; return; }
    if(cf.cap&&i>=s*(P+1)&&i<s*(P+1)+P&&b[i]===1){
      o=2*P-i;
      if(b[o]>0||cf.cap===2){ r.gain=b[o]+1; b[st]+=r.gain; if(r.cells){ r.cells.push(o,i); } b[o]=0; b[i]=0; r.capN=1; }
    }
    return;
  }
  os=(1-s)*(P+1);
  if(i>=os&&i<os+P&&(b[i]===2||b[i]===3)){
    tot=0; cnt=0; j=i; while(j>=os&&(b[j]===2||b[j]===3)){ tot+=b[j]; cnt++; j--; }
    opp=sideSum(b,os,P); r.slam=(tot===opp);
    take=true; g=cf.grand;
    if(r.slam){ if(g===0) take=false; else if(g===4) take=(b[st]+tot>=cf.win); }
    if(r.cells){ for(j=i;j>i-cnt;j--) r.cells.push(j); }
    if(take){ for(j=i;j>i-cnt;j--) b[j]=0; b[st]+=tot; r.gain=tot; r.capN=cnt; if(r.slam&&g===5) r.remain=true; }
    else { r.forfeit=true; r.gain=0; r.capN=0; r.forfeitN=tot; }
  }
}
/* the legal houses for seat s on board b: fills out[0..n-1] with p (ascending), returns n. Does not look at "game over". */
function gen(cf,b,s,out){
  var P=cf.P, lo=s*(P+1), c=0, p, k, olo, need, g, m, nslam, t, N=cf.N;
  for(p=0;p<P;p++) if(b[lo+p]>0) out[c++]=p;
  if(cf.k||!c) return c;
  olo=(1-s)*(P+1); need=false;
  if(cf.feed){ need=true; for(k=0;k<P;k++) if(b[olo+k]>0){ need=false; break; } }
  g=cf.grand;
  if(!need&&g!==1&&g!==2) return c;
  var okp=[], sl=[]; nslam=0;
  for(m=0;m<c;m++){
    for(t=0;t<N;t++) SB[t]=b[t];
    play(cf,SB,s,out[m],SR);
    if(need&&sideSum(SB,olo,P)===0) continue;
    okp.push(out[m]); sl.push(SR.slam); if(SR.slam) nslam++;
  }
  c=0;
  if((g===1||g===2)&&nslam>0&&(g===1||nslam<okp.length)){ for(m=0;m<okp.length;m++) if(!sl[m]) out[c++]=okp[m]; }
  else for(m=0;m<okp.length;m++) out[c++]=okp[m];
  return c;
}
/* each player takes the seeds on their own side */
function sweepOwn(cf,b){
  var P=cf.P, s, i, lo;
  for(s=0;s<2;s++){ lo=s*(P+1); for(i=0;i<P;i++){ b[lo+P]+=b[lo+i]; b[lo+i]=0; } }
}
/* after play(): does the game end? 0 = no (out.next = who moves), else the WHYS index (the board is already swept where the rules sweep).
   History rules (the Oware cycle and the move cap) are not here: the engine and the brain add them. */
function after(cf,b,s,r,out){
  var P=cf.P, next, a, c, endNow, taker, i, tot;
  if(cf.k){
    a=sideSum(b,0,P); c=sideSum(b,P+1,P); next=r.extra?s:1-s; out.next=next;
    endNow=cf.endwhen===0?(a===0||c===0):((next===0?a:c)===0);
    if(!endNow) return 0;
    if(cf.sweep===0) sweepOwn(cf,b);
    else if(cf.sweep===1||cf.sweep===2){
      taker=cf.sweep===2?s:(cf.endwhen===0?(a===0?0:1):next);
      tot=a+c; b[taker*(P+1)+P]+=tot; for(i=0;i<P;i++){ b[i]=0; b[P+1+i]=0; }
    }
    return 1;
  }
  next=1-s; out.next=next;
  if(b[s*(P+1)+P]>=cf.win) return 2;
  if(r.remain){ tot=sideSum(b,s*(P+1),P); b[next*(P+1)+P]+=tot; for(i=0;i<P;i++) b[s*(P+1)+i]=0; return 7; }
  if(gen(cf,b,next,GT)===0){ sweepOwn(cf,b); return 3; }
  if(cf.few&&sideSum(b,0,P)+sideSum(b,P+1,P)<=cf.few){ sweepOwn(cf,b); return 6; }
  return 0;
}
function posKey(b,next){ return b.join(",")+"|"+next; }

/* ---------------- helpers ---------------- */
function newStats(){ return {sows:0,caps:0,seeds:0,extras:0,longest:0,swaps:0}; }
function log(G,t,k,s){ G.log.push({t:t,k:k||"",s:s==null?-1:s,n:G.ply}); if(G.log.length>60) G.log.splice(0,G.log.length-60); }
function nm(G,s){ return G.players[s].name; }
function fail(msg){ return {ok:false,msg:msg,ev:[]}; }
function needList(G){ return G.over?[]:[G.cur]; }
function turnOf(G){ return G.over?-1:G.cur; }
function storeIdx(G,s){ return s*(G.P+1)+G.P; }
function houseIdx(G,s,p){ return s*(G.P+1)+p; }
function opposite(G,i){ return (i<0||i>2*G.P+1||i%(G.P+1)===G.P)?-1:2*G.P-i; }
function sideOf(G,s){ return sideSum(G.b,s*(G.P+1),G.P); }
function scores(G){ return [G.b[G.P],G.b[2*G.P+1]]; }
function clone(G){
  var c={}, k;
  for(k in G){ if(k==="ai"||k==="log"||k==="seen"||k==="b"||k==="players"||k==="mv"||k==="mc"||k==="o"||k==="fp") continue; c[k]=G[k]; }
  c.b=G.b.slice(); c.mv=G.mv.slice(); c.mc=G.mc.slice(); c.o={}; for(k in G.o) c.o[k]=G.o[k];
  c.fp=G.fp?{rule:G.fp.rule,winner:G.fp.winner,rounds:G.fp.rounds.slice()}:null;
  c.players=G.players.map(function(p){ var q={}, st={}, kk; for(kk in p) q[kk]=p[kk]; for(kk in p.st) st[kk]=p.st[kk]; q.st=st; return q; });
  c.seen={}; for(k in G.seen) c.seen[k]=G.seen[k];
  c.log=[]; c.last=G.last?JSON.parse(JSON.stringify(G.last)):null;
  return c;
}

/* ---------------- who goes first (RULES.md D3) ---------------- */
/* The card draw (the default): next() hands out {rank 2..14 (ace high), suit 0..3} and the HIGHEST RANK starts; the suit is for show and never ranks.
   Players who tie on the top rank draw again, among themselves only, for up to maxr rounds; if the last round still ties the lowest seat starts
   (deterministic). Returns {winner, rounds:[{who:[seats], vals:[ranks], suits:[suits], top:the top rank}]}. Pure: the engine, the tests and a page replay all use it. */
function drawFirst(next,maxr,seats){
  var who=(seats||[0,1]).slice(), rounds=[], r, k, cs, best, tops;
  for(r=0;r<maxr;r++){
    cs=who.map(function(){ return next(); }); best=0; tops=[];
    cs.forEach(function(c){ if(c.rank>best) best=c.rank; });
    who.forEach(function(s,i){ if(cs[i].rank===best) tops.push(s); });
    rounds.push({who:who.slice(),vals:cs.map(function(c){ return c.rank; }),suits:cs.map(function(c){ return c.suit; }),top:best});
    if(tops.length===1) return {winner:tops[0],rounds:rounds};
    who=tops;
  }
  return {winner:who[0],rounds:rounds};
}
function pickFirst(G,o,prev){
  var f=o.first, w=0, rule="decide", rounds=[];
  if(f==="draw"){
    var deck=[], di, dr;
    for(di=0;di<52;di++) deck.push(di);
    dr=drawFirst(function(){ var c=deck.splice(rint(G,deck.length),1)[0]; return {rank:2+c%13,suit:Math.floor(c/13)}; },DRAWMAX,[0,1]);
    w=dr.winner; rule="draw"; rounds=dr.rounds;
  }
  else if(f==="youngest"&&G.players[o.youngest]&&G.players[o.youngest].human){ w=o.youngest; rule="youngest"; }
  else if(f==="alternate"){ w=prev&&(prev.first===0||prev.first===1)?1-prev.first:0; rule="alternate"; }
  else if(f==="loser"){ rule="loser"; if(prev&&(prev.winner===0||prev.winner===1)) w=1-prev.winner; else if(prev&&(prev.first===0||prev.first===1)) w=1-prev.first; }
  else if(f==="random"){ var a=rint(G,2); w=a; rule="random"; rounds=[{who:[0,1],vals:a===0?[2,1]:[1,2],top:2}]; }
  else if(f==="youngest") o.first="seat0";
  G.first=w; G.fp={rule:rule,winner:w,rounds:rounds};
}
function firstPlayer(G){
  var f=G.fp||{rule:"decide",winner:0,rounds:[]};
  var why={draw:"The highest card starts. A tie draws again.",
    decide:"The players decide who starts: the first seat goes first, then you take turns.",
    youngest:"The youngest player goes first, then you take turns.",
    alternate:"House rule: the player who did not start last game starts, then you take turns.",
    loser:"House rule: the loser of the last game starts, then you take turns.",
    random:"A coin toss decides who starts, then you take turns."}[f.rule]||"";
  return {rule:f.rule,mode:f.rule==="random"?"coin":f.rule==="draw"?"card":"none",winner:f.winner,why:why,
    rounds:(f.rounds||[]).map(function(r){ var q={who:r.who.slice(),vals:r.vals.slice(),top:r.top}; if(r.suits) q.suits=r.suits.slice(); return q; })};
}
/* ---- the card draw as words and as the shared show (pure strings: the solo page and the Party TV both use these, so they read the same) ---- */
var RANKN=["","","2","3","4","5","6","7","8","9","10","Jack","Queen","King","Ace"], SUITN=["Spades","Hearts","Diamonds","Clubs"];
var PIPS=[   // spade, heart, diamond, club on a 24 x 24 grid
  '<path d="M12 2c4 4.5 8 7.2 8 11a4.2 4.2 0 0 1-7 3.1c.2 2 .9 3.6 2.3 4.9H8.7c1.4-1.3 2.1-2.9 2.3-4.9A4.2 4.2 0 0 1 4 13c0-3.8 4-6.5 8-11z"/>',
  '<path d="M12 21.5S3.5 16 3.5 9.8A4.8 4.8 0 0 1 12 6.9a4.8 4.8 0 0 1 8.5 2.9C20.5 16 12 21.5 12 21.5z"/>',
  '<path d="M12 1.5 20 12l-8 10.5L4 12z"/>',
  '<circle cx="12" cy="7.2" r="4.4"/><circle cx="6.6" cy="14.2" r="4.4"/><circle cx="17.4" cy="14.2" r="4.4"/><path d="M10.8 13h2.4l1.7 8.5H9.1z"/>'];
function cardName(rank){ return (rank===14||rank===8?"an ":"a ")+(RANKN[rank]||String(rank)); }
function cardLong(rank,suit){ return (RANKN[rank]||String(rank))+" of "+(SUITN[suit]||""); }
function cardRed(suit){ return suit===1||suit===2; }
/* "Mia drew a King, Max drew a 7" (the last round; names = the two display names) */
function drawLine(fp,names,all){
  if(!fp||fp.rule!=="draw"||!fp.rounds||!fp.rounds.length) return "";
  var line=function(r){ return r.who.map(function(s,i){ return names[s]+" drew "+cardName(r.vals[i]); }).join(", "); };
  if(!all) return line(fp.rounds[fp.rounds.length-1]);
  return fp.rounds.map(line).join(". Tied, so they drew again: ");
}
/* the one-line note for a banner or a result: the last round's cards, "(after a tie)" when there was one, and the rule */
function drawNote(fp,names){
  if(!fp||fp.rule!=="draw"||!fp.rounds||!fp.rounds.length) return "";
  var last=fp.rounds[fp.rounds.length-1], tied=last.vals.filter(function(v){ return v===last.top; }).length>1, w=names[fp.winner];
  return drawLine(fp,names)+(fp.rounds.length>1?" (after a tie)":"")+(tied?". Still tied, so "+w+(w==="You"?" start":" starts")+".":". The highest card starts.");
}
/* the options of BGUI.firstPlayer({mode:"card"}) for a result of firstPlayer(G): the page adds players:[{name, seat, token}] (and focus). The card faces are inline-styled
   (rank + a drawn suit pip, red suits red, spades and clubs near black) so the page needs no extra CSS. */
function cardShow(fp,names){
  var rounds=fp.rounds.map(function(r){
    var vals={}, top=[]; r.who.forEach(function(s,i){ vals[s]={rank:r.vals[i],suit:r.suits?r.suits[i]:0}; if(r.vals[i]===r.top) top.push(s); });
    return {who:r.who.slice(),vals:vals,top:top};
  });
  return {mode:"card",layout:"peek",eyebrow:"Who goes first?",title:"Draw a card for the first turn",rounds:rounds,winner:fp.winner,
    face:function(v){
      var c=cardRed(v.suit)?"#c8161d":"#1d1a2a", r=v.rank>10?RANKN[v.rank].charAt(0):String(v.rank);
      return '<span style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.2rem;width:100%;height:100%;color:'+c+';font:400 '+(r.length>1?"1.85rem":"2.2rem")+'/1 var(--font-display,Georgia,serif)" role="img" aria-label="'+cardLong(v.rank,v.suit)+'">'+r+
        '<svg viewBox="0 0 24 24" width="28" height="28" style="width:1.9rem;height:1.9rem;display:block" fill="'+c+'" aria-hidden="true">'+PIPS[v.suit]+"</svg></span>";
    },
    label:function(v){ return cardLong(v.rank,v.suit); },
    result:function(w){ return {title:names[w]+(names[w]==="You"?" go first":" goes first"),sub:drawNote(fp,names)}; }};
}

/* ---------------- a new game ---------------- */
/* newGame(opts, players, seed, prev): players = [{name, human, skill, color}] x 2; prev = {first, winner} of the last game (for the House starters) */
function newGame(opts,players,seed,prev){
  var n=(players||[]).length; if(n!==2) throw new Error("Mancala is for exactly 2 players.");
  var o=normalize(mergeOpts(opts),n), P=o.pits, S=o.seeds, i;
  var G={v:VER,id:"mancala",o:o,n:2,rs:(seed==null?Math.floor(Math.random()*4294967296):seed)>>>0,
    players:players.map(function(p,k){ return {name:String((p&&p.name)||("Player "+(k+1))),human:!!(p&&p.human),skill:(p&&p.skill)||null,color:(p&&p.color!=null)?String(p.color):null,st:newStats()}; }),
    P:P,S:S,T:2*P*S,b:[],cur:0,first:0,fp:null,ply:0,over:false,winner:-1,why:"",last:null,seen:{},mv:[],mc:[0,0],swapped:false,log:[]};
  for(i=0;i<2*P+2;i++) G.b.push(i%(P+1)===P?0:S);
  pickFirst(G,o,prev);
  G.cur=G.first;
  G.seen[posKey(G.b,G.cur)]=1;
  log(G,G.fp.rule==="random"?nm(G,G.first)+" wins the toss and starts.":G.fp.rule==="draw"?nm(G,G.first)+" wins the card draw and starts.":G.fp.rule==="decide"?nm(G,G.first)+" starts.":nm(G,G.first)+" starts ("+G.fp.rule+").","first",G.first);
  return G;
}

/* ---------------- legal moves ---------------- */
var LT=new Int8Array(40);
function canSwap(G,s){ return !!(G.o.swap&&G.o.version==="kalah"&&!G.over&&!G.swapped&&s===G.cur&&s!==G.first&&G.mc[s]===0&&G.mc[1-s]>0); }
function legalPits(G,s){
  var out=[], n, i;
  if(!G||G.over||(s!==0&&s!==1)||s!==G.cur) return out;
  n=gen(cfgOf(G),G.b,s,LT);
  for(i=0;i<n;i++) out.push(LT[i]);
  return out;
}
function legal(G,s){
  var L=[];
  legalPits(G,s).forEach(function(p){ L.push({t:"sow",s:s,p:p}); });
  if(canSwap(G,s)) L.push({t:"swap",s:s});
  return L;
}

/* ---------------- the move ---------------- */
function winnerOf(G){ var a=G.b[G.P], c=G.b[2*G.P+1]; return a>c?0:c>a?1:-1; }
function endOver(G,ev,why){
  G.over=true; G.why=WHYS[why]; G.winner=winnerOf(G);
  if(G.winner>=0){ ev.push({e:"win",s:G.winner,why:G.why}); log(G,nm(G,G.winner)+" wins "+G.b[storeIdx(G,G.winner)]+" to "+G.b[storeIdx(G,1-G.winner)]+".","win",G.winner); }
  else { ev.push({e:"draw",why:G.why}); log(G,"A draw: "+G.b[G.P]+" each.","draw"); }
  ev.push({e:"over",winner:G.winner,why:G.why});
}
function sweepEvent(G,ev,pre){
  var P=G.P, to=[G.b[P]-pre[P],G.b[2*P+1]-pre[2*P+1]], cells=[], i;
  for(i=0;i<G.b.length;i++) if(i%(P+1)!==P&&pre[i]>0&&G.b[i]===0) cells.push(i);
  if(to[0]||to[1]||cells.length) ev.push({e:"sweep",to:to,cells:cells});
  return to;
}
function apply(G,m){
  if(!G||typeof G!=="object"||G.v!==VER) return fail("No game.");
  if(G.over) return fail("The game is over.");
  if(!m||typeof m!=="object"||Array.isArray(m)) return fail("No move.");
  var t=m.t, key, ok=t==="sow"?{t:1,s:1,p:1}:t==="swap"?{t:1,s:1}:null;
  if(!ok) return fail("Pick one of your houses"+(G.o.swap?" (or swap)":"")+".");
  for(key in m) if(!Object.prototype.hasOwnProperty.call(m,key)||!Object.prototype.hasOwnProperty.call(ok,key)) return fail("Unexpected '"+key+"' in the move.");   // own keys only, and only the allowed ones
  var s=m.s; if((s!==0&&s!==1)||(s===0&&1/s<0)) return fail("No such player.");
  if(s!==G.cur) return fail("It's "+nm(G,G.cur)+"'s turn.");
  var p=m.p, ev=[], st=G.players[s].st, cf=cfgOf(G), P=G.P, b=G.b;
  if(t==="swap"){
    if(!canSwap(G,s)) return fail("You can only swap on your first turn, and only with the pie rule on.");
    var i, tmp;
    for(i=0;i<=P;i++){ tmp=b[i]; b[i]=b[P+1+i]; b[P+1+i]=tmp; }
    G.swapped=true; G.ply++; G.mv.push(s*1000+100); G.mc[s]++; st.swaps++;
    ev.push({e:"swap",s:s});
    G.last={s:s,kind:"swap",p:-1,i:-1,n:0,end:-1,gain:0,extra:false,cells:[],ply:G.ply};
    log(G,nm(G,s)+" swaps sides.","swap",s);
    G.cur=1-s; G.seen={}; G.seen[posKey(b,G.cur)]=1;
    ev.push({e:"turn",s:G.cur});
    return {ok:true,ev:ev};
  }
  if(typeof p!=="number"||p!==Math.floor(p)||p<0||p>=P||(p===0&&1/p<0)) return fail("No such house.");
  var i0=s*(P+1)+p;
  if(b[i0]<=0) return fail("That house is empty.");
  var L=legalPits(G,s), found=false, q;
  for(q=0;q<L.length;q++) if(L[q]===p){ found=true; break; }
  if(!found){
    if(!cf.k&&cf.feed&&sideSum(b,(1-s)*(P+1),P)===0) return fail("Your opponent has no seeds: you must make a move that feeds them.");
    if(!cf.k&&(cf.grand===1||cf.grand===2)) return fail("That move would capture all your opponent's seeds, which is not allowed.");
    return fail("You can't play that house.");
  }
  var r=newRes(true), out={next:0}, pre, why, owner=-1;
  play(cf,b,s,p,r);
  G.ply++; G.mv.push(s*1000+p); G.mc[s]++; st.sows++; if(r.n>st.longest) st.longest=r.n;
  ev.push({e:"sow",s:s,p:p,i:i0,n:r.n,path:r.path.slice(),last:r.last});
  G.last={s:s,kind:"sow",p:p,i:i0,n:r.n,end:r.last,gain:r.gain,extra:r.extra,cells:r.cells.slice(),ply:G.ply};
  log(G,nm(G,s)+" sows "+r.n+" seed"+(r.n===1?"":"s")+" from house "+(p+1)+".","sow",s);
  if(r.gain>0){
    st.caps++; st.seeds+=r.gain; ev.push({e:"capture",s:s,cells:r.cells.slice(),n:r.gain,last:r.last});
    log(G,nm(G,s)+" captures "+r.gain+" seed"+(r.gain===1?"":"s")+".","capture",s);
  } else if(r.forfeit){
    ev.push({e:"forfeit",s:s,cells:r.cells.slice(),n:r.forfeitN}); log(G,"A grand slam: nothing is captured.","forfeit",s);
  }
  pre=b.slice();
  why=after(cf,b,s,r,out);
  if(r.extra&&!why){ st.extras++; ev.push({e:"extra",s:s}); log(G,nm(G,s)+" ends in the store and moves again.","extra",s); }   // only when the same player really moves again
  if(why){
    G.last.extra=false;
    sweepEvent(G,ev,pre);
    if(why===3) log(G,nm(G,out.next)+" cannot move: each player keeps the seeds on their side.","stuck",out.next);
    endOver(G,ev,why);
    return {ok:true,ev:ev};
  }
  G.cur=out.next;
  if(!cf.k){
    if(r.gain>0) G.seen={};
    var key2=posKey(b,G.cur), c2=(G.seen[key2]||0)+1; G.seen[key2]=c2;
    if(cf.cycle!=="off"&&c2>=(cf.cycle==="twice"?2:3)){
      pre=b.slice(); sweepOwn(cf,b); sweepEvent(G,ev,pre); log(G,"The same position again: each player keeps the seeds on their side.","cycle");
      endOver(G,ev,4); return {ok:true,ev:ev};
    }
    if(G.ply>=CAP){ pre=b.slice(); sweepOwn(cf,b); sweepEvent(G,ev,pre); log(G,"The game is called.","cap"); endOver(G,ev,5); return {ok:true,ev:ev}; }
  }
  ev.push({e:"turn",s:G.cur});
  return {ok:true,ev:ev};
}

/* ---------------- a sound default move (a quiet or away seat, Auto-play) ----------------
   Hard / expert seats ask the Brain when brain.js is loaded (opt.plain forces the plain move). Otherwise: a 2-ply look at the score
   (store difference + half the seeds on each side), extra turns followed through. Deterministic, never touches G.rs. */
function plainVal(cf,b,s){ var P=cf.P; return (b[s*(P+1)+P]-b[(1-s)*(P+1)+P])+0.5*(sideSum(b,s*(P+1),P)-sideSum(b,(1-s)*(P+1),P)); }
function defaultMove(G,s,opt){
  if(s==null) s=G.cur;
  var L=legal(G,s); if(!L.length) return null;
  var p=G.players[s];
  if(!(opt&&opt.plain)&&MC.Brain&&MC.Brain.decide&&p&&(p.skill==="hard"||p.skill==="expert")){
    try{ var bm=MC.Brain.decide(G,s); if(bm&&L.some(function(x){ return x.t===bm.t&&x.p===bm.p; })) return bm; }catch(e){}
  }
  var cf=cfgOf(G), best=null, bs=-1e18, tmp=new Int8Array(cf.N), r=newRes(false), out={next:0}, t, w, v, mi;
  L.forEach(function(m){
    if(m.t==="swap"){   // swap when the first player's side is ahead on the plain score
      var fs=1-s, vv=plainVal(cf,G.b,fs); v=vv>1?1000+vv:-1000; if(v>bs){ bs=v; best=m; } return;
    }
    for(t=0;t<cf.N;t++) tmp[t]=G.b[t];
    play(cf,tmp,s,m.p,r); w=after(cf,tmp,s,r,out);
    if(w){ var d=tmp[s*(cf.P+1)+cf.P]-tmp[(1-s)*(cf.P+1)+cf.P]; v=d>0?1e5+d:d<0?-1e5+d:0; }
    else if(out.next===s) v=1000+plainVal(cf,tmp,s)+(r.gain?1:0);
    else {   // look at the opponent's best reply
      var mv=new Int8Array(16), n2=gen(cf,tmp,out.next,mv), worst=1e9, t2, b2=new Int8Array(cf.N), r2=newRes(false), o2={next:0}, w2, v2;
      if(!n2) worst=plainVal(cf,tmp,s);
      for(mi=0;mi<n2;mi++){
        for(t2=0;t2<cf.N;t2++) b2[t2]=tmp[t2];
        play(cf,b2,out.next,mv[mi],r2); w2=after(cf,b2,out.next,r2,o2);
        v2=plainVal(cf,b2,s); if(w2){ var dd=b2[s*(cf.P+1)+cf.P]-b2[(1-s)*(cf.P+1)+cf.P]; v2=dd>0?1e5+dd:dd<0?-1e5+dd:0; }
        else if(o2.next===out.next) v2-=1000;
        if(v2<worst) worst=v2;
      }
      v=worst;
    }
    if(v>bs){ bs=v; best=m; }
  });
  return best||L[0];
}

/* ---------------- standings: winner first, every player their own place 1..N ---------------- */
function standings(G){
  var rows=G.players.map(function(p,s){
    return {s:s,name:p.name,human:p.human,color:p.color,score:G.b[storeIdx(G,s)],side:sideOf(G,s),caps:p.st.caps,extras:p.st.extras,longest:p.st.longest,
      win:G.over&&G.winner===s,draw:G.over&&G.winner<0,place:0};
  });
  rows.sort(function(a,b){
    if(G.over&&G.winner>=0&&a.win!==b.win) return a.win?-1:1;
    if(!G.over){ if(b.score!==a.score) return b.score-a.score; if(b.side!==a.side) return b.side-a.side; }
    return a.s-b.s;
  });
  rows.forEach(function(r,i){ r.place=i+1; });
  return rows;
}

/* ---------------- snapshot (Party phones; seat -1 = the TV): the whole public table + that seat's moves; the RNG stays out ---------------- */
function snapshot(G,seat){
  var me=(seat===0||seat===1)?seat:-1, P=G.P;
  return {v:G.v,id:"mancala",o:JSON.parse(JSON.stringify(G.o)),n:2,me:me,P:P,S:G.S,T:G.T,b:G.b.slice(),
    houses:[G.b.slice(0,P),G.b.slice(P+1,2*P+1)],stores:scores(G),
    players:G.players.map(function(p,i){ return {s:i,name:p.name,human:p.human,color:p.color,skill:p.skill,st:(function(o){ var z={}, k; for(k in o) z[k]=o[k]; return z; })(p.st)}; }),
    cur:G.cur,firstSeat:G.first,need:needList(G),first:firstPlayer(G),ply:G.ply,swapped:G.swapped,
    last:G.last?JSON.parse(JSON.stringify(G.last)):null,over:G.over,winner:G.winner,why:G.why,
    standings:standings(G),log:G.log.slice(-8).map(function(e){ return e.t; }),
    legal:me>=0?legal(G,me):[],yourTurn:me>=0&&!G.over&&G.cur===me,canSwap:me>=0&&canSwap(G,me)};
}

/* ---------------- invariants (tests, fuzz): [] = fine ---------------- */
function check(G){
  var err=[], o=G.o, s, i, P=G.P, v, tot=0, cf;
  if(G.v!==VER) err.push("save version");
  if(G.n!==2||!G.players||G.players.length!==2) err.push("player count");
  if(!versionOf(o.version)) { err.push("version"); return err; }
  if(o.version==="oware"&&P!==6) err.push("oware houses "+P);
  if(o.version==="kalah"&&P!==o.pits) err.push("pits "+P+" vs "+o.pits);
  if(!Array.isArray(G.b)||G.b.length!==2*P+2){ err.push("board length"); return err; }
  for(i=0;i<G.b.length;i++){ v=G.b[i]; if(typeof v!=="number"||v<0||v!==Math.floor(v)) err.push("cell "+i+" holds "+v); else tot+=v; }
  if(tot!==G.T) err.push("seeds "+tot+" vs total "+G.T);
  if(G.mv.length!==G.ply) err.push("move list "+G.mv.length+" vs ply "+G.ply);
  if(G.mc[0]+G.mc[1]!==G.ply) err.push("move counts "+G.mc+" vs ply "+G.ply);
  if(WHYS.indexOf(G.why)<0) err.push("bad why "+G.why);
  cf=cfgOf(G);
  if(G.over){
    if(G.winner!==-1&&G.winner!==0&&G.winner!==1) err.push("bad winner "+G.winner);
    if(!G.why) err.push("over without a reason");
    if(G.winner!==winnerOf(G)) err.push("winner "+G.winner+" vs stores "+scores(G));
    if(G.why==="majority"&&!(G.b[P]>=cf.win||G.b[2*P+1]>=cf.win)) err.push("majority without 25");
    if(G.why==="empty"&&!cf.k) err.push("empty ending in Oware");
    if(cf.k&&cf.sweep!==3){ if(sideSum(G.b,0,P)||sideSum(G.b,P+1,P)) err.push("seeds left on the board after a sweep"); }
    if(!cf.k&&G.why!=="majority"&&(sideSum(G.b,0,P)||sideSum(G.b,P+1,P))) err.push("seeds left on the board after a sweep");
  } else {
    if(G.cur!==0&&G.cur!==1) err.push("bad cur");
    if(cf.k){
      if(cf.endwhen===0&&(sideSum(G.b,0,P)===0||sideSum(G.b,P+1,P)===0)) err.push("a side is empty but the game goes on");
      if(cf.endwhen===1&&sideSum(G.b,G.cur*(P+1),P)===0) err.push("the player to move has no seeds but the game goes on");
    } else {
      if(G.b[P]>=cf.win||G.b[2*P+1]>=cf.win) err.push("majority reached but not over");
      var k; for(k in G.seen) if(G.seen[k]<1||(cf.cycle!=="off"&&G.seen[k]>=(cf.cycle==="twice"?2:3))) err.push("repeat count "+G.seen[k]);
      if(G.ply>=CAP) err.push("past the move cap");
    }
    if(!legalPits(G,G.cur).length) err.push("the turn rests on seat "+G.cur+" who cannot move");
  }
  for(s=0;s<2;s++){ var p=G.players[s]; if(!p||typeof p.name!=="string") err.push("player "+s); }
  return err;
}

/* ---------------- test helper: set the board from an array (the layout above); the seed total follows ----------------
   Clears the repeat record and the move list (a rigged start). x = {cur} */
function _setBoard(G,b,x){
  x=x||{}; var P=G.P, i, tot=0;
  if(!Array.isArray(b)||b.length!==2*P+2) throw new Error("board needs "+(2*P+2)+" cells");
  for(i=0;i<b.length;i++){ if(b[i]<0||b[i]!==Math.floor(b[i])) throw new Error("bad cell"); tot+=b[i]; }
  G.b=b.slice(); G.T=tot;
  if(x.cur!=null) G.cur=x.cur;
  G.over=false; G.winner=-1; G.why="";
  G.mv=[]; G.mc=[0,0]; G.ply=0; G.last=null; G.seen={}; G.seen[posKey(G.b,G.cur)]=1; G.swapped=false;
  return G;
}

MC.Engine={VER:VER,MINP:MINP,MAXP:MAXP,CAP:CAP,WHYS:WHYS,
  VERSIONS:VERSIONS,HOUSE:HOUSE,HDESC:HDESC,houseFor:houseFor,houseRows:houseRows,
  defaultOpts:defaultOpts,mergeOpts:mergeOpts,versionOf:versionOf,versionOpts:versionOpts,normalize:normalize,maxPlayers:maxPlayers,describe:describe,
  newGame:newGame,legal:legal,legalPits:legalPits,apply:apply,need:needList,turnOf:turnOf,defaultMove:defaultMove,firstPlayer:firstPlayer,drawLine:drawLine,drawNote:drawNote,cardShow:cardShow,cardName:cardName,drawFirst:drawFirst,DRAWMAX:DRAWMAX,standings:standings,snapshot:snapshot,check:check,
  cfgFor:cfgFor,cfgOf:cfgOf,play:play,gen:gen,after:after,sweepOwn:sweepOwn,sideSum:sideSum,newRes:newRes,posKey:posKey,
  storeIdx:storeIdx,houseIdx:houseIdx,opposite:opposite,sideOf:sideOf,scores:scores,winnerOf:winnerOf,canSwap:canSwap,clone:clone,_setBoard:_setBoard,_rnd:rnd};
if(typeof module!=="undefined"&&module.exports) module.exports=MC.Engine;
/* browsers: bring in the brain right after this file (the page and the Party pages all load engine.js); a failed load = computers still play (defaultMove) */
if(typeof document!=="undefined"&&document.currentScript&&document.currentScript.src&&document.readyState==="loading"&&!MC.Brain){
  try{ document.write('<script src="'+document.currentScript.src.replace(/engine\.js(\?.*)?$/,"brain.js")+'"><\/script>'); }catch(e){}
}
})(typeof window!=="undefined"?window:globalThis);
