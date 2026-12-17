/* CONNECT 4 - pure rules engine (no DOM). Node: module.exports = Connect4.Engine; browser: window.Connect4.Engine.
   Rules: BG_audit/games/connect4/RULES.md (researched 2026-12-06; source keys in brackets are listed there). Connect Four is a Milton Bradley /
   Hasbro product (1974, Howard Wexler and Ned Strongin); the name is a Hasbro trademark, the rules are not protected. The page must not copy
   Hasbro art. Rule sheets read: HAS20, HAS09, HAS08 (primary), Wikipedia raw wikitext (WIK), John Tromp's solved-game page (TRO).
   Versions (every one documented completely):
     Classic    7 columns x 6 rows, 21 discs each, drop a disc, four in a row (across, up, diagonal) wins, a full grid is a draw [HAS20; WIK].
     PopOut     Classic, and on your turn you may drop a disc OR pop one of your own discs out of the BOTTOM row (the discs above fall one
                space); a pop that makes four for both players is won by the player whose turn it is [HAS09]; a pop that makes four only for
                the opponent is the opponent's win (the obvious reading, D6).
     Pop 10     the grid is filled a row at a time, then each player pops their own bottom discs: a disc that is part of a four is KEPT and the
                player pops again; any other disc goes back in another column (not its own) and the turn passes; first to keep 10 wins [HAS09; HAS08].
     5-in-a-Row 9 columns x 6 rows: two "slider" columns of already-played discs (fixed, they count in lines) beside the 7 playable columns;
                five in a row wins [HAS09; WIK]. House row "PopOut too" is the sheet's own "Combining games" idea.
   House rows (default off): who starts (alternate / loser / random), a pie (swap) rule, board 6x5 / 8x7 / 9x7, connect 3 / 5 / 6, repeated
   positions and a ply cap for the pop games (our addition: no sheet says anything), Pop 10 target 5 / 15, Pop 10 starting with a full grid.
   State G is plain JSON (saves + Party); G.v is the save-shape version; the RNG state is G.rs (mulberry32): it only draws a random starter
   and the House full-grid start. Columns: G.col[c] is column c, left to right, BOTTOM FIRST, each entry the owner seat (0 or 1); a column is a
   stack, so nothing can float. G.q = each seat's supply of discs (21 and 21; the starter gets the odd disc on a big board), G.hand = discs still
   in hand (a popped disc returns to its owner's hand), G.kept = Pop 10 keepers, G.hold = the Pop 10 disc in the air, G.mv = the public move
   list (seat * 1000 + code: c drop, 100 + c pop, 200 + c put-back, 300 swap), G.seen = repeated-position counts.
   Moves (apply(G, m) -> {ok, msg, ev}; anything odd, stray fields included, is refused and changes nothing):
     {t:"drop", s, c}     drop a disc into column c (also the Pop 10 put-back of the popped disc and the Pop 10 fill)
     {t:"pop", s, c}      pop your own bottom disc of column c (PopOut, Pop 10)
     {t:"swap", s}        House pie rule: the second player, on its first turn, takes over the first player's position
   Events (in order, for a page or a Party TV to animate): drop {s,c,r}, pop {s,c,fell:[{c,from,to,s}]}, keep {s,n,c}, put {s,c,r}, swap {s,cells},
   pass {s}, win {s,cells,lines,both,why}, draw {why}, turn {s}, over {winner,why}.
   Perfect information: snapshot(G, seat) is the whole public table + that seat's legal moves (seat -1 = the TV); the RNG never leaves the engine.
   Party: need(G) / turnOf(G) say who acts; a quiet seat plays defaultMove(G, s) (a sound tactical move; for hard / expert seats it asks the
   Brain when brain.js is loaded); everything needed to resume a game is in G (JSON.stringify(G) and back continues identically). */
(function(g){
"use strict";
var C4=g.Connect4=g.Connect4||{};
var VER=1, MINP=2, MAXP=2, CAP=500;
var SIZES={"7x6":[7,6],"6x5":[6,5],"8x7":[8,7],"9x7":[9,7],"9x6":[9,6]};
var VSIZES={classic:["7x6","6x5","8x7","9x7"],popout:["7x6","6x5","8x7","9x7"],pop10:["7x6"],five:["9x6"]};
var SLIDER=[[0,1,0,1,0,1],[1,0,1,0,1,0]];   // the two 5-in-a-Row sliders, bottom first, seat 0 = yellow (RULES.md 2.3)
var DIRS=[[1,0],[0,1],[1,1],[1,-1]];
var FIRSTS=["seat0","youngest","alternate","loser","random"];
var PHASES=["play","fill","pop","put","over"];
var WHYS=["","four","keep","full","stuck","repeat","cap"];

/* ---------------- RNG (mulberry32, state in G.rs) ---------------- */
function rnd(G){ var t=(G.rs=(G.rs+0x6D2B79F5)>>>0); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }
function rint(G,n){ return Math.floor(rnd(G)*n); }

/* ---------------- options / versions ---------------- */
function defaultOpts(){
  return {
    version:"classic",
    first:"seat0",      // seat0 = the players decide (published; seat 1 starts) | youngest (2018+ sheets) | alternate | loser | random (House)
    youngest:-1,        // the seat of the youngest human when first = "youngest"
    swap:false,         // House: the pie rule
    pop:false,          // PopOut / Pop 10 pop; 5-in-a-Row: the published "combining games" idea
    size:"7x6",         // 7x6 (published) | 6x5 | 8x7 | 9x7 (House); 5-in-a-Row is 9x6
    k:4,                // discs in a row to win: 4 (published) | 3 | 5 | 6 (House); 5-in-a-Row is 5
    rep:"three",        // pop games: three = the third time a position occurs is a draw | off (only the ply cap ends a cycle)
    target:10,          // Pop 10: discs to keep (10 published; 5 and 15 House)
    fill:"turns"        // Pop 10: take turns filling the grid (published) | auto (House: start with a full, randomly filled grid)
  };
}
function mergeOpts(o){ var d=defaultOpts(), k; for(k in (o||{})) if(o[k]!==undefined&&d.hasOwnProperty(k)) d[k]=o[k]; return d; }
var VERSIONS=[
  {id:"classic",name:"Classic",tag:"7 x 6 grid - four in a row",
    desc:"The original: drop a disc into any column; it falls to the lowest empty space. First to line up four of your colour, across, up or on a diagonal, wins. A full grid is a draw.",
    opts:{pop:false,size:"7x6",k:4},lock:["pop","target","fill"]},
  {id:"popout",name:"PopOut",tag:"drop a disc or pop your own from the bottom",
    desc:"Classic, but on your turn you may either drop a disc in or pop one of your own discs out of the bottom row; the discs above fall one space. If a pop makes four for both players, the player whose turn it is wins.",
    opts:{pop:true,size:"7x6",k:4},lock:["pop","target","fill"]},
  {id:"pop10",name:"Pop 10",tag:"a full grid - keep 10 discs",
    desc:"Start with a full grid. Pop one of your own bottom discs: if it was part of a four, keep it and pop again; if not, put it back in another column and the turn passes. First to keep 10 discs wins.",
    opts:{pop:true,size:"7x6",k:4,target:10,swap:false},lock:["pop","size","k","swap"]},
  {id:"five",name:"5-in-a-Row",tag:"9 x 6 grid - five in a row",
    desc:"A wider grid: two sliders of already-played discs sit beside the 7 playable columns and count in lines. Line up five of your colour, across, up or diagonally, to win.",
    opts:{size:"9x6",k:5},lock:["size","k","target","fill"]}
];
/* [key, label, type, choices, house (1 = tag "House"), versions it applies to (null = all), minimum players, needs (a key that must be on), tag text] */
var HOUSE=[
  ["first","Who starts","choice",[["seat0","Player 1 (the players decide)"],["youngest","The youngest player (2018 and later sheets)"],["alternate","Take turns starting (House)"],["loser","The loser starts (House)"],["random","A coin toss (House)"]],0,null,0,null,"Published, plus House choices"],
  ["swap","Swap rule: the second player may take over the first disc","bool",null,1,["classic","popout","five"],0,null,"House"],
  ["pop","PopOut too (pop your own bottom discs)","bool",null,0,["five"],0,null,"Published (the sheet's Combining games)"],
  ["size","Grid size","choice",[["7x6","7 x 6 (official)"],["6x5","6 x 5"],["8x7","8 x 7"],["9x7","9 x 7"]],1,["classic","popout"],0,null,"House"],
  ["k","Discs in a row to win","choice",[[4,"4 (official)"],[3,"3"],[5,"5"],[6,"6"]],1,["classic","popout"],0,null,"House"],
  ["rep","Repeated position","choice",[["three","The third repeat is a draw"],["off","Off (a 500-move limit ends a cycle)"]],1,["popout","pop10","five"],0,"pop","House"],
  ["target","Discs to keep to win","choice",[[10,"10 (official)"],[5,"5"],[15,"15"]],1,["pop10"],0,null,"House"],
  ["fill","Starting the grid","choice",[["turns","Take turns filling it (official)"],["auto","Start with a full grid (House)"]],1,["pop10"],0,null,"House"]
];
var HDESC={
  first:"The published sheets say the players decide, or (2018 and later) the youngest starts. House: take turns starting, the loser of the last game starts, or a coin toss.",
  swap:"A fairness rule of our own: after the first disc is dropped, the second player may take over that position (and the first player's colour) instead of moving. It answers the fact that the first player wins Classic by starting in the middle.",
  pop:"The 2009 sheet says you can combine the games, for example PopOut with 5-in-a-Row. The slider discs stay fixed; the seven middle columns pop.",
  size:"The official grid is 7 x 6. Wikipedia lists 6 x 5, 8 x 7 and 9 x 7 as common house sizes.",
  k:"The official game is four in a row. Three is a very fast game, five and six need a lot of room.",
  rep:"PopOut and Pop 10 can go in circles. No sheet says what then: our rule is that the third time the same position occurs with the same player to move, the game is a draw.",
  target:"Pop 10 is played to 10 discs on the published sheets. 5 is a quicker game, 15 a longer one.",
  fill:"Published: if the grid is empty, take turns dropping discs a row at a time until it is full. House: the computer fills the grid for you (a stored game), so you can start popping at once."
};
function versionOf(id){ for(var i=0;i<VERSIONS.length;i++) if(VERSIONS[i].id===id) return VERSIONS[i]; return null; }
function versionOpts(id,extra){
  var v=versionOf(id)||VERSIONS[0], o={version:v.id}, k;
  for(k in v.opts) o[k]=v.opts[k];
  for(k in (extra||{})) if(k!=="version") o[k]=extra[k];
  return mergeOpts(o);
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
/* makes every combination of options legal (locked keys, a size that fits the Version, rules that need each other) */
function normalize(o,n){
  var v=versionOf(o.version); if(!v){ o.version="classic"; v=VERSIONS[0]; }
  var d=defaultOpts(), id=o.version;
  o.swap=!!o.swap;
  if(FIRSTS.indexOf(o.first)<0) o.first="seat0";
  var y=Math.floor(+o.youngest); o.youngest=(o.first==="youngest"&&y>=0&&y<2)?y:-1;
  if(o.first==="youngest"&&o.youngest<0) o.first="seat0";                 // nobody picked: the first seat (the players decide)
  o.pop=id==="classic"?false:id==="five"?!!o.pop:true;
  if(VSIZES[id].indexOf(o.size)<0) o.size=VSIZES[id][0];
  o.k=+o.k; if(id==="five") o.k=5; else if(id==="pop10") o.k=4; else if([3,4,5,6].indexOf(o.k)<0) o.k=4;
  if(id==="pop10"){ o.swap=false; o.target=[5,10,15].indexOf(+o.target)>=0?+o.target:10; if(o.fill!=="auto") o.fill="turns"; }
  else { o.target=d.target; o.fill=d.fill; }
  o.rep=(o.pop&&o.rep==="off")?"off":"three";
  return o;
}
function describe(o){
  var sz=SIZES[o.size]||SIZES["7x6"], t=sz[0]+" x "+sz[1]+" grid";
  if(o.version==="pop10") return t+", keep "+o.target+" discs";
  return t+", "+(["","","","three","four","five","six"][o.k]||o.k)+" in a row"+(o.pop?", pop allowed":"");
}

/* ---------------- the grid ---------------- */
function newStats(){ return {drops:0,pops:0,keeps:0,puts:0,swaps:0,passes:0}; }
function isFixed(G,c){ return G.fix.indexOf(c)>=0; }
function at(G,c,r){ if(c<0||c>=G.W||r<0||r>=G.H) return -1; var v=G.col[c][r]; return v===0||v===1?v:-1; }
function columnFull(G,c){ return !G.col[c]||G.col[c].length>=G.H; }
/* the row a disc dropped into column c would land on, or -1 (no such column or it is full) */
function dropRow(G,c){ return (c>=0&&c<G.W&&c===Math.floor(c)&&G.col[c].length<G.H)?G.col[c].length:-1; }
function allFull(G){ for(var c=0;c<G.W;c++) if(G.col[c].length<G.H) return false; return true; }
/* the grid as rows, the TOP row first; each entry the owner seat or -1 */
function toRows(G){ var rows=[], r, c, a; for(r=G.H-1;r>=0;r--){ a=[]; for(c=0;c<G.W;c++) a.push(at(G,c,r)); rows.push(a); } return rows; }
function discs(G,s){ var n=0, c, r; for(c=0;c<G.W;c++){ if(isFixed(G,c)) continue; for(r=0;r<G.col[c].length;r++) if(G.col[c][r]===s) n++; } return n; }
/* the runs (>= k) through cell (c, r) owned by seat s: [[[c,r]..]..], one per direction */
function runsThrough(G,c,r,s){
  var out=[], d, x, y, cells;
  for(d=0;d<4;d++){
    var dx=DIRS[d][0], dy=DIRS[d][1]; cells=[[c,r]];
    x=c+dx; y=r+dy; while(at(G,x,y)===s){ cells.push([x,y]); x+=dx; y+=dy; }
    x=c-dx; y=r-dy; while(at(G,x,y)===s){ cells.unshift([x,y]); x-=dx; y-=dy; }
    if(cells.length>=G.k) out.push(cells);
  }
  return out;
}
/* every maximal run of k or more on the grid: [{s, cells}] (for the page: highlight; for the brain and the tests) */
function findLines(G,seat){
  var out=[], c, r, d, s, x, y;
  for(c=0;c<G.W;c++) for(r=0;r<G.col[c].length;r++){
    s=G.col[c][r]; if(seat!=null&&s!==seat) continue;
    for(d=0;d<4;d++){
      var dx=DIRS[d][0], dy=DIRS[d][1];
      if(at(G,c-dx,r-dy)===s) continue;
      var cells=[[c,r]]; x=c+dx; y=r+dy; while(at(G,x,y)===s){ cells.push([x,y]); x+=dx; y+=dy; }
      if(cells.length>=G.k) out.push({s:s,cells:cells});
    }
  }
  return out;
}
/* the lines on the grid now (a finished game: the lines that won it) */
function winLines(G){ return G.over&&G.lines&&G.lines.length?G.lines.map(function(l){ return l.map(function(p){ return p.slice(); }); }):findLines(G).map(function(l){ return l.cells; }); }
function longestRun(G,s){
  var best=0, c, r, d, x, y;
  for(c=0;c<G.W;c++) for(r=0;r<G.col[c].length;r++){
    if(G.col[c][r]!==s) continue;
    for(d=0;d<4;d++){ var dx=DIRS[d][0], dy=DIRS[d][1]; if(at(G,c-dx,r-dy)===s) continue; var n=1; x=c+dx; y=r+dy; while(at(G,x,y)===s){ n++; x+=dx; y+=dy; } if(n>best) best=n; }
  }
  return best;
}
/* the columns where seat s would complete a line by dropping a disc now (drop moves only) */
function winCols(G,s){
  var out=[], c, r;
  for(c=0;c<G.W;c++){ r=G.col[c].length; if(r>=G.H) continue; G.col[c].push(s); if(runsThrough(G,c,r,s).length) out.push(c); G.col[c].pop(); }
  return out;
}

/* ---------------- helpers ---------------- */
function log(G,t,k,s){ G.log.push({t:t,k:k||"",s:s==null?-1:s,n:G.ply}); if(G.log.length>60) G.log.splice(0,G.log.length-60); }
function nm(G,s){ return G.players[s].name; }
function fail(msg){ return {ok:false,msg:msg,ev:[]}; }
function popCapable(G){ return !!G.o.pop; }
function needList(G){ return G.over?[]:[G.cur]; }
function turnOf(G){ return G.over?-1:G.cur; }
function clone(G){
  var c={}, k;
  for(k in G){ if(k==="ai"||k==="log"||k==="seen"||k==="col"||k==="players"||k==="stats") continue; c[k]=G[k]; }
  c.col=G.col.map(function(a){ return a.slice(); });
  c.q=G.q.slice(); c.hand=G.hand.slice(); c.kept=G.kept.slice(); c.mv=G.mv.slice(); c.hold=G.hold?{c:G.hold.c}:null;
  c.players=G.players.map(function(p){ var q={}, st={}, kk; for(kk in p) q[kk]=p[kk]; for(kk in p.st) st[kk]=p.st[kk]; q.st=st; return q; });   // st is a flat counter record
  c.seen={}; c.log=[]; c.stats=G.stats;
  return c;
}

/* ---------------- who goes first (RULES.md D3) ---------------- */
function pickFirst(G,o,prev){
  var f=o.first, w=0, rule="decide", rounds=[];
  if(f==="youngest"&&G.players[o.youngest]&&G.players[o.youngest].human){ w=o.youngest; rule="youngest"; }
  else if(f==="alternate"){ w=prev&&(prev.first===0||prev.first===1)?1-prev.first:0; rule="alternate"; }
  else if(f==="loser"){ rule="loser"; if(prev&&(prev.winner===0||prev.winner===1)) w=1-prev.winner; else if(prev&&(prev.first===0||prev.first===1)) w=1-prev.first; }
  else if(f==="random"){ var a=rint(G,2); w=a; rule="random"; rounds=[{who:[0,1],vals:a===0?[2,1]:[1,2],top:2}]; }
  else if(f==="youngest") o.first="seat0";   // the named youngest is not a human here: the players decide
  G.first=w; G.fp={rule:rule,winner:w,rounds:rounds};
}
function firstPlayer(G){
  var f=G.fp||{rule:"decide",winner:0,rounds:[]};
  var why={decide:"The players decide who starts: the first seat goes first, then you take turns.",
    youngest:"The 2018 and later sheets say the youngest player goes first, then you take turns.",
    alternate:"House rule: the player who did not start last game starts, then you take turns.",
    loser:"House rule: the loser of the last game starts, then you take turns.",
    random:"House rule: a coin toss decides who starts, then you take turns."}[f.rule]||"";
  return {rule:f.rule,mode:f.rule==="random"?"coin":"none",winner:f.winner,rounds:(f.rounds||[]).map(function(r){ return {who:r.who.slice(),vals:r.vals.slice(),top:r.top}; }),why:why};
}

/* ---------------- a new game ---------------- */
/* newGame(opts, players, seed, prev): players = [{name, human, skill, color}] x 2; prev = {first, winner} of the last game (for the House starters) */
function newGame(opts,players,seed,prev){
  var n=(players||[]).length; if(n!==2) throw new Error("Connect 4 is for exactly 2 players.");
  var o=normalize(mergeOpts(opts),n), sz=SIZES[o.size], W=sz[0], H=sz[1], c, r, cells=W*H;
  var G={v:VER,id:"connect4",o:o,n:2,rs:(seed==null?Math.floor(Math.random()*4294967296):seed)>>>0,
    players:players.map(function(p,i){ return {name:String((p&&p.name)||("Player "+(i+1))),human:!!(p&&p.human),skill:(p&&p.skill)||null,color:(p&&p.color!=null)?String(p.color):null,st:newStats()}; }),
    W:W,H:H,k:o.k,col:[],fix:[],q:[0,0],hand:[0,0],kept:[0,0],hold:null,cur:0,first:0,fp:null,phase:"play",ply:0,over:false,winner:-1,why:"",
    lines:[],last:null,seen:{},mv:[],swapped:false,log:[],stats:{}};
  for(c=0;c<W;c++) G.col.push([]);
  if(o.version==="five"){ G.fix=[0,W-1]; for(r=0;r<H;r++){ G.col[0].push(SLIDER[0][r]); G.col[W-1].push(SLIDER[1][r]); } cells=(W-2)*H; }
  pickFirst(G,o,prev);
  G.q[G.first]=Math.ceil(cells/2); G.q[1-G.first]=Math.floor(cells/2); G.hand=G.q.slice();
  G.cur=G.first;
  log(G,G.fp.rule==="random"?nm(G,G.first)+" wins the toss and starts.":G.fp.rule==="decide"?nm(G,G.first)+" starts.":nm(G,G.first)+" starts ("+G.fp.rule+").","first",G.first);
  if(o.version==="pop10"){
    G.phase="fill";
    if(o.fill==="auto"){ autoFill(G); log(G,"The grid is full. "+nm(G,G.cur)+" pops first.","fill",G.cur); }
  }
  return G;
}
/* House full-grid start: the computer drops the 42 discs a row at a time, alternating, at random (the RNG G.rs) */
function autoFill(G){
  var s=G.cur, cols, c;
  while(G.phase==="fill"){
    cols=dropCols(G); c=cols[rint(G,cols.length)];
    G.col[c].push(s); G.hand[s]--; G.ply++; G.mv.push(s*1000+c); G.players[s].st.drops++;
    s=1-s; G.cur=s;
    if(allFull(G)) G.phase="pop";
  }
  G.last=null;
}

/* ---------------- legal moves ---------------- */
function dropCols(G){
  var out=[], c, h, minh=1e9, ph=G.phase;
  if(ph==="fill"){
    for(c=0;c<G.W;c++){ h=G.col[c].length; if(h<G.H&&h<minh) minh=h; }
    for(c=0;c<G.W;c++) if(G.col[c].length===minh&&minh<G.H) out.push(c);
    return out;
  }
  if(ph==="put"){
    for(c=0;c<G.W;c++) if(G.col[c].length<G.H&&c!==G.hold.c) out.push(c);
    if(!out.length&&G.col[G.hold.c].length<G.H) out.push(G.hold.c);   // the only open column (the first pops on a full grid)
    return out;
  }
  if(ph==="play"){
    if(G.hand[G.cur]<=0) return out;
    for(c=0;c<G.W;c++) if(G.col[c].length<G.H&&!isFixed(G,c)) out.push(c);
  }
  return out;
}
function canPop(G,c,s){ return !isFixed(G,c)&&G.col[c].length>0&&G.col[c][0]===s; }
function canSwap(G,s){ return !!(G.o.swap&&!G.over&&!G.swapped&&G.phase==="play"&&G.ply===1&&s===G.cur&&s!==G.first); }
function legal(G,s){
  var L=[], c;
  if(!G||G.over||(s!==0&&s!==1)||s!==G.cur) return L;
  dropCols(G).forEach(function(col){ L.push({t:"drop",s:s,c:col}); });
  if((G.phase==="play"&&G.o.pop)||G.phase==="pop") for(c=0;c<G.W;c++) if(canPop(G,c,s)) L.push({t:"pop",s:s,c:c});
  if(canSwap(G,s)) L.push({t:"swap",s:s});
  return L;
}

/* ---------------- the move ---------------- */
function posKey(G){ var a=[], c; for(c=0;c<G.W;c++) a.push(G.col[c].join("")); return a.join("/")+"|"+G.cur+G.phase.charAt(0)+(G.hold?G.hold.c:"")+G.kept.join(""); }
function endOver(G,ev,winner,why){
  G.over=true; G.phase="over"; G.winner=winner; G.why=why; G.hold=null;
  if(winner<0) ev.push({e:"draw",why:why});
  ev.push({e:"over",winner:winner,why:why});
}
function win(G,s,lines,ev,why,both,others){
  G.lines=lines.map(function(l){ return l.map(function(p){ return p.slice(); }); });
  var cells=[], seen={}; lines.forEach(function(l){ l.forEach(function(p){ var k=p[0]+","+p[1]; if(!seen[k]){ seen[k]=1; cells.push(p.slice()); } }); });
  var we={e:"win",s:s,cells:cells,lines:G.lines.map(function(l){ return l.map(function(p){ return p.slice(); }); }),both:!!both,why:why};
  if(both&&others) we.others=others.map(function(l){ return l.map(function(p){ return p.slice(); }); });   // the loser's own four, made by the same pop
  ev.push(we);
  log(G,nm(G,s)+(why==="four"?" connects "+(["","","","three","four","five","six"][G.k]||G.k)+" and wins!":why==="keep"?" keeps "+G.kept[s]+" discs and wins!":" wins."),"win",s);
  endOver(G,ev,s,why);
}
/* after a move: who acts next. keep = the mover pops again (a Pop 10 keeper). A seat that cannot act passes; if neither can, the game ends. */
function settle(G,ev,mover,keep){
  var next=keep?mover:1-mover;
  G.cur=next;
  if(!legal(G,G.cur).length){
    var alt=1-next; G.cur=alt;
    if(!legal(G,G.cur).length) return endStuck(G,ev);
    G.players[next].st.passes++; ev.push({e:"pass",s:next}); log(G,nm(G,next)+" has nothing to do and passes.","pass",next);
  }
  if(popCapable(G)&&(G.phase==="play"||G.phase==="pop")){
    if(G.ply>=CAP) return endByCount(G,ev,"cap");
    if(G.o.rep==="three"){ var key=posKey(G), n=(G.seen[key]||0)+1; G.seen[key]=n; if(n>=3){ log(G,"The same position for the third time: a draw.","draw"); return endOver(G,ev,-1,"repeat"); } }
  }
  ev.push({e:"turn",s:G.cur});
}
function endStuck(G,ev){
  if(G.o.version==="pop10") return endByCount(G,ev,"stuck");
  var full=allFull(G); log(G,full?"The grid is full: a draw.":"Neither player can move: a draw.","draw");
  endOver(G,ev,-1,full?"full":"stuck");
}
/* Pop 10 (and a PopOut cap): the table calls it. Pop 10: more kept discs wins; equal = a draw. PopOut / 5-in-a-Row: a draw. */
function endByCount(G,ev,why){
  if(G.o.version==="pop10"&&G.kept[0]!==G.kept[1]){
    var w=G.kept[0]>G.kept[1]?0:1;
    ev.push({e:"win",s:w,cells:[],lines:[],both:false,why:why}); log(G,nm(G,w)+" has kept more discs and wins.","win",w); return endOver(G,ev,w,why);
  }
  log(G,"The game is called a draw.","draw"); endOver(G,ev,-1,why);
}
function apply(G,m){
  if(!G||typeof G!=="object"||G.v!==VER) return fail("No game.");
  if(G.over) return fail("The game is over.");
  if(!m||typeof m!=="object"||Array.isArray(m)) return fail("No move.");
  var t=m.t, key, ok=(t==="drop"||t==="pop")?{t:1,s:1,c:1}:t==="swap"?{t:1,s:1}:null;
  if(!ok) return fail("Drop a disc"+(G.o.pop?", pop one":"")+".");
  for(key in m) if(!Object.prototype.hasOwnProperty.call(ok,key)) return fail("Unexpected '"+key+"' in the move.");   // own keys only: "constructor", "toString", "__proto__" are stray too
  var s=m.s; if((s!==0&&s!==1)||(s===0&&1/s<0)) return fail("No such player.");
  if(s!==G.cur) return fail("It's "+nm(G,G.cur)+"'s turn.");
  var c=m.c;
  if(t!=="swap"&&(typeof c!=="number"||c!==Math.floor(c)||c<0||c>=G.W||(c===0&&1/c<0))) return fail("No such column.");
  var L=legal(G,s), i, found=false;
  for(i=0;i<L.length;i++) if(L[i].t===t&&L[i].c===c){ found=true; break; }
  if(!found){
    if(t==="swap") return fail("You can only swap on your first turn, and only with the swap rule on.");
    if(t==="drop"){
      if(G.phase==="pop") return fail("Pop one of your own discs from the bottom row.");
      if(G.phase==="fill"&&G.col[c].length<G.H) return fail("Fill the grid one row at a time.");
      if(G.phase==="put"&&G.hold&&G.hold.c===c&&G.col[c].length<G.H) return fail("Put the disc back into a different column.");
      if(G.col[c].length>=G.H) return fail("That column is full.");
      if(G.hand[s]<=0) return fail("You have no discs left to drop: pop one.");
      return fail("You can't drop there.");
    }
    if(!G.o.pop) return fail("This game has no popping.");
    if(G.phase!=="play"&&G.phase!=="pop") return fail("Put the popped disc back first.");
    if(isFixed(G,c)) return fail("The slider columns are fixed.");
    if(!G.col[c].length) return fail("That column is empty.");
    return fail("You can only pop one of your own discs from the bottom row.");
  }
  var ev=[], o=G.o, ph=G.phase, st=G.players[s].st, r, runs;
  if(t==="drop"){
    var put=ph==="put"; r=G.col[c].length;
    G.col[c].push(s); if(!put) G.hand[s]--;
    G.ply++; G.mv.push(s*1000+(put?200:0)+c);
    ev.push(put?{e:"put",s:s,c:c,r:r}:{e:"drop",s:s,c:c,r:r});
    G.last={s:s,kind:put?"put":"drop",c:c,r:r,ply:G.ply};
    if(put) st.puts++; else st.drops++;
    log(G,nm(G,s)+(put?" puts the disc back in column ":" drops a disc in column ")+(c+1)+".",put?"put":"drop",s);
    if(put){ G.hold=null; G.phase="pop"; settle(G,ev,s,false); }
    else if(ph==="fill"){ if(allFull(G)) G.phase="pop"; settle(G,ev,s,false); }
    else {
      runs=runsThrough(G,c,r,s);
      if(runs.length) win(G,s,runs,ev,"four",false); else settle(G,ev,s,false);
    }
  } else if(t==="pop"){
    var keeper=ph==="pop"&&runsThrough(G,c,0,s).length>0, fell=[], rr;
    G.col[c].shift();
    for(rr=0;rr<G.col[c].length;rr++) fell.push({c:c,from:rr+1,to:rr,s:G.col[c][rr]});
    G.ply++; G.mv.push(s*1000+100+c); st.pops++;
    ev.push({e:"pop",s:s,c:c,fell:fell});
    G.last={s:s,kind:"pop",c:c,r:0,ply:G.ply};
    log(G,nm(G,s)+" pops a disc out of column "+(c+1)+".","pop",s);
    if(ph==="pop"){
      if(keeper){
        G.kept[s]++; st.keeps++; ev.push({e:"keep",s:s,n:G.kept[s],c:c}); log(G,nm(G,s)+" keeps it ("+G.kept[s]+" of "+o.target+").","keep",s);
        if(G.kept[s]>=o.target){ ev.push({e:"win",s:s,cells:[],lines:[],both:false,why:"keep"}); log(G,nm(G,s)+" keeps "+G.kept[s]+" discs and wins!","win",s); endOver(G,ev,s,"keep"); }
        else settle(G,ev,s,true);
      } else { G.hold={c:c}; G.phase="put"; ev.push({e:"turn",s:s}); }   // not part of a four: back into the top of the grid (the same seat acts again; the turn event tells the table so)
    } else {
      G.hand[s]++;                                // a popped disc returns to its owner
      var all=findLines(G), mine=all.filter(function(l){ return l.s===s; }), theirs=all.filter(function(l){ return l.s!==s; });
      if(mine.length) win(G,s,mine.map(function(l){ return l.cells; }),ev,"four",theirs.length>0,theirs.map(function(l){ return l.cells; }));   // a double: the mover wins [HAS09]
      else if(theirs.length) win(G,1-s,theirs.map(function(l){ return l.cells; }),ev,"four",false);
      else settle(G,ev,s,false);
    }
  } else {   // swap (House pie rule): every disc changes owner, the supplies change places, the starter plays on as the other colour
    var cl=[], cc, r2;
    for(cc=0;cc<G.W;cc++) for(r2=0;r2<G.col[cc].length;r2++){ G.col[cc][r2]=1-G.col[cc][r2]; cl.push([cc,r2]); }
    G.q.reverse(); G.hand.reverse(); G.swapped=true; G.ply++; G.mv.push(s*1000+300); st.swaps++;
    ev.push({e:"swap",s:s,cells:cl});
    G.last={s:s,kind:"swap",c:-1,r:-1,ply:G.ply};
    log(G,nm(G,s)+" swaps: takes over the first disc and its colour.","swap",s);
    settle(G,ev,s,false);
  }
  return {ok:true,ev:ev};
}

/* ---------------- a sound default move (a quiet or away seat, Auto-play) ----------------
   Hard / expert seats ask the Brain when brain.js is loaded (opt.plain forces the tactical move). Otherwise: win now; else never allow an
   immediate loss; else Pop 10 keepers, then the centre. Deterministic, never touches G.rs. */
function centreBonus(G,c){ return -Math.abs(c-(G.W-1)/2); }
function defaultMove(G,s,opt){
  if(s==null) s=G.cur;
  var L=legal(G,s); if(!L.length) return null;
  var p=G.players[s];
  if(!(opt&&opt.plain)&&C4.Brain&&C4.Brain.decide&&p&&(p.skill==="hard"||p.skill==="expert")){
    try{ var bm=C4.Brain.decide(G,s); if(bm&&L.some(function(x){ return x.t===bm.t&&x.c===bm.c; })) return bm; }catch(e){}
  }
  var best=null, bs=-1e18;
  L.forEach(function(m){
    var sc=0;
    if(m.t==="swap"){ var fc=G.mv.length?G.mv[0]%1000:0; sc=Math.abs(fc-(G.W-1)/2)<=1?2000:-2000; }
    else {
      var H1=clone(G), r1=apply(H1,m);
      if(!r1.ok) return;
      if(H1.over) sc=H1.winner===s?1e6:H1.winner<0?0:-1e6;
      else {
        if(H1.cur!==s){   // can the opponent win at once?
          var o2=H1.cur, L2=legal(H1,o2), j;
          for(j=0;j<L2.length;j++){ var H2=clone(H1); apply(H2,L2[j]); if(H2.over&&H2.winner===o2){ sc-=1e5; break; } }
        }
        if(H1.kept[s]>G.kept[s]) sc+=500;
        sc+=winCols(H1,s).length*30;
      }
      sc+=centreBonus(G,m.c)*4; if(m.t==="pop"&&G.phase==="play") sc-=3;
    }
    if(sc>bs){ bs=sc; best=m; }
  });
  return best||L[0];
}

/* ---------------- standings: winner first, every player their own place 1..N ---------------- */
function standings(G){
  var rows=G.players.map(function(p,s){
    return {s:s,name:p.name,human:p.human,color:p.color,kept:G.kept[s],discs:discs(G,s),best:longestRun(G,s),
      win:G.over&&G.winner===s,draw:G.over&&G.winner<0,place:0};
  });
  rows.sort(function(a,b){
    if(G.over&&G.winner>=0&&a.win!==b.win) return a.win?-1:1;
    if(!G.over||G.winner>=0){ if(b.kept!==a.kept) return b.kept-a.kept; if(!G.over&&b.best!==a.best) return b.best-a.best; }
    return a.s-b.s;
  });
  rows.forEach(function(r,i){ r.place=i+1; });
  return rows;
}

/* ---------------- snapshot (Party phones; seat -1 = the TV): the whole public table + that seat's moves; the RNG stays out ---------------- */
function snapshot(G,seat){
  var me=(seat===0||seat===1)?seat:-1;
  return {v:G.v,id:"connect4",o:JSON.parse(JSON.stringify(G.o)),n:2,me:me,W:G.W,H:G.H,k:G.k,fix:G.fix.slice(),
    col:G.col.map(function(a){ return a.slice(); }),rows:toRows(G),hand:G.hand.slice(),q:G.q.slice(),kept:G.kept.slice(),hold:G.hold?{c:G.hold.c}:null,
    players:G.players.map(function(p,i){ return {s:i,name:p.name,human:p.human,color:p.color,skill:p.skill,st:(function(o){ var z={}, k; for(k in o) z[k]=o[k]; return z; })(p.st)}; }),
    cur:G.cur,firstSeat:G.first,phase:G.phase,need:needList(G),first:firstPlayer(G),ply:G.ply,swapped:G.swapped,
    last:G.last?JSON.parse(JSON.stringify(G.last)):null,over:G.over,winner:G.winner,why:G.why,lines:G.lines.map(function(l){ return l.map(function(p){ return p.slice(); }); }),
    standings:standings(G),log:G.log.slice(-8).map(function(e){ return e.t; }),
    legal:me>=0?legal(G,me):[],yourTurn:me>=0&&!G.over&&G.cur===me,canSwap:me>=0&&canSwap(G,me),
    threats:(G.over||G.phase==="pop"||G.phase==="put"||G.phase==="fill")?[[],[]]:[winCols(G,0),winCols(G,1)]};
}

/* ---------------- invariants (tests, fuzz): [] = fine ---------------- */
function check(G){
  var err=[], o=G.o, s, c, r, v;
  if(G.v!==VER) err.push("save version");
  if(G.n!==2||!G.players||G.players.length!==2) err.push("player count");
  var sz=SIZES[o.size];
  if(!sz||sz[0]!==G.W||sz[1]!==G.H) err.push("grid size "+G.W+"x"+G.H+" vs "+o.size);
  if(G.k!==o.k) err.push("k "+G.k+" vs "+o.k);
  if(!G.col||G.col.length!==G.W) { err.push("column count"); return err; }
  var fixWant=o.version==="five"?[0,G.W-1]:[];
  if(JSON.stringify(G.fix)!==JSON.stringify(fixWant)) err.push("fixed columns "+JSON.stringify(G.fix));
  var on=[0,0], cells=0;
  for(c=0;c<G.W;c++){
    var a=G.col[c];
    if(!Array.isArray(a)||a.length>G.H){ err.push("column "+c+" length"); continue; }
    for(r=0;r<a.length;r++){ v=a[r]; if(v!==0&&v!==1) err.push("cell "+c+","+r+" holds "+v+" (a gap or a stray value: nothing may float)"); else if(!isFixed(G,c)) on[v]++; }
    if(isFixed(G,c)){
      if(a.length!==G.H) err.push("slider column "+c+" is not full");
      for(r=0;r<G.H;r++){ var want=SLIDER[c===0?0:1][r]^(G.swapped?1:0); if(a[r]!==want) err.push("slider disc "+c+","+r+" moved"); }
    } else cells+=G.H;
  }
  if(!(Array.isArray(G.hand)&&G.hand.length===2&&Array.isArray(G.q)&&G.q.length===2&&Array.isArray(G.kept)&&G.kept.length===2)) { err.push("supply arrays"); return err; }
  if(G.q[0]+G.q[1]!==cells) err.push("supply "+G.q+" vs "+cells+" cells");
  for(s=0;s<2;s++){
    if(G.hand[s]<0) err.push("negative hand "+s);
    var air=(G.hold&&G.cur===s)?1:0;
    if(G.hand[s]+on[s]+G.kept[s]+air!==G.q[s]) err.push("discs of seat "+s+": hand "+G.hand[s]+" + board "+on[s]+" + kept "+G.kept[s]+" + air "+air+" != "+G.q[s]);
    if(G.kept[s]&&o.version!=="pop10") err.push("kept discs outside Pop 10");
  }
  if(PHASES.indexOf(G.phase)<0) err.push("bad phase "+G.phase);
  if(WHYS.indexOf(G.why)<0) err.push("bad why "+G.why);
  if(G.mv.length!==G.ply) err.push("move list "+G.mv.length+" vs ply "+G.ply);
  var lines=findLines(G);
  if(G.over){
    if(G.phase!=="over") err.push("over but phase "+G.phase);
    if(G.winner!==-1&&G.winner!==0&&G.winner!==1) err.push("bad winner "+G.winner);
    if(!G.why) err.push("over without a reason");
    if(G.winner>=0&&G.why==="four"){
      var ok=G.lines.length>0&&G.lines.every(function(l){ return l.length>=G.k&&l.every(function(p){ return at(G,p[0],p[1])===G.winner; }); });
      if(!ok) err.push("the winning lines are not on the grid");
    }
    if(G.winner>=0&&G.why==="keep"&&G.kept[G.winner]<o.target) err.push("won by keeping without the target");
    if(G.winner<0&&G.why==="four") err.push("a draw by four");
    if(G.hold) err.push("a disc in the air after the game");
  } else {
    if(G.phase==="over") err.push("phase over but not over");
    if(G.cur!==0&&G.cur!==1) err.push("bad cur");
    if(o.version!=="pop10"&&lines.length) err.push("an unclaimed winner: "+lines.length+" line(s) on the grid");
    if(G.phase==="fill"&&(o.version!=="pop10"||allFull(G))) err.push("fill phase outside Pop 10 or on a full grid");
    if(G.phase==="fill"){ var mn=99, mx=0; for(c=0;c<G.W;c++){ mn=Math.min(mn,G.col[c].length); mx=Math.max(mx,G.col[c].length); } if(mx-mn>1) err.push("fill is not row by row"); }
    if((G.phase==="pop"||G.phase==="put")&&o.version!=="pop10") err.push("pop phase outside Pop 10");
    if(G.phase==="pop"&&!allFull(G)&&G.ply<G.q[0]+G.q[1]) err.push("popping before the grid was full");
    if((G.phase==="put")!==!!G.hold) err.push("hold vs phase "+G.phase);
    if(G.hold&&!(G.hold.c>=0&&G.hold.c<G.W)) err.push("bad hold");
    if(o.version==="pop10"&&(G.kept[0]>=o.target||G.kept[1]>=o.target)) err.push("target reached but not over");
    if(!legal(G,G.cur).length) err.push("the turn rests on seat "+G.cur+" who cannot act");
    for(var k in G.seen) if(G.seen[k]>=3||G.seen[k]<1) err.push("repeat count "+G.seen[k]);
    if(popCapable(G)&&G.ply>CAP) err.push("past the ply cap");
  }
  for(s=0;s<2;s++){ var p=G.players[s]; if(!p||typeof p.name!=="string") err.push("player "+s); }
  return err;
}

/* ---------------- test helper: set the grid from column strings (bottom first, "0"/"1" per disc); the supplies follow ----------------
   Keeps check() honest: throws when a seat would hold more discs than its supply. Clears the repeat record and the move list (a rigged start). */
function _setBoard(G,cols,x){
  x=x||{}; var c, r, on=[0,0];
  for(c=0;c<G.W;c++){
    if(isFixed(G,c)){ continue; }
    var str=String(cols[c]||""); if(str.length>G.H) throw new Error("column "+c+" too tall");
    G.col[c]=[]; for(r=0;r<str.length;r++) G.col[c].push(+str.charAt(r));
  }
  for(c=0;c<G.W;c++){ if(isFixed(G,c)) continue; for(r=0;r<G.col[c].length;r++) on[G.col[c][r]]++; }
  var kept=x.kept||[0,0], s;
  for(s=0;s<2;s++){ G.kept[s]=kept[s]; G.hand[s]=G.q[s]-on[s]-kept[s]; if(G.hand[s]<0) throw new Error("seat "+s+" has more discs than its supply"); }
  if(x.cur!=null) G.cur=x.cur;
  if(x.phase) G.phase=x.phase;
  G.hold=x.hold?{c:x.hold.c}:null;
  G.mv=[]; for(c=0;c<on[0]+on[1];c++) G.mv.push(0); G.ply=G.mv.length; G.seen={}; G.last=null;
  return G;
}

C4.Engine={VER:VER,MINP:MINP,MAXP:MAXP,CAP:CAP,SIZES:SIZES,SLIDER:SLIDER,
  VERSIONS:VERSIONS,HOUSE:HOUSE,HDESC:HDESC,houseFor:houseFor,houseRows:houseRows,
  defaultOpts:defaultOpts,mergeOpts:mergeOpts,versionOf:versionOf,versionOpts:versionOpts,normalize:normalize,maxPlayers:maxPlayers,describe:describe,
  newGame:newGame,legal:legal,apply:apply,need:needList,turnOf:turnOf,defaultMove:defaultMove,firstPlayer:firstPlayer,standings:standings,snapshot:snapshot,check:check,
  winLines:winLines,findLines:findLines,runsThrough:runsThrough,winCols:winCols,columnFull:columnFull,dropRow:dropRow,toRows:toRows,longestRun:longestRun,
  at:at,discs:discs,allFull:allFull,clone:clone,isFixed:isFixed,canPop:canPop,canSwap:canSwap,_setBoard:_setBoard,_rnd:rnd};
if(typeof module!=="undefined"&&module.exports) module.exports=C4.Engine;
/* browsers: bring in the brain right after this file (the page and the Party pages all load engine.js); a failed load = computers still play (defaultMove) */
if(typeof document!=="undefined"&&document.currentScript&&document.currentScript.src&&document.readyState==="loading"&&!C4.Brain){
  try{ document.write('<script src="'+document.currentScript.src.replace(/engine\.js(\?.*)?$/,"brain.js")+'"><\/script>'); }catch(e){}
}
})(typeof window!=="undefined"?window:globalThis);
