/* CHECKERS (draughts) - pure rules engine (no DOM). Node: module.exports = Checkers.Engine; browser: window.Checkers.Engine.
   Rules: BG_audit/games/checkers/RULES.md (researched 2026-12-17; the source keys are listed there and the evidence is in BG_audit/games/checkers/sources/).
   "Checkers" / "draughts" is a family of old diagonal-capture games; none of the names or rules is protected.
   Rule sheets read: WCDF Rules of Draughts (the English-draughts rules the ACF uses), FMJD Official Rules of draughts-64 (Russian and Brazilian), the Russian
   Draughts Federation rules (shashki.ru: Turkish strike examples, draw counters), APCA pool checkers rules, Wikipedia (English, Russian, Brazilian, American Pool).
   Versions (every one documented completely in RULES.md):
     english    8x8, 12 men a side. Men step and jump FORWARD only, kings step one square any way, a jump is compulsory, you may choose any jump (no majority rule),
                a started chain must be finished, a man that reaches the far row is crowned and the move ENDS, captured men leave after the whole move.
                The Dark (Red / Black) side moves first. A player who cannot move loses. Draws: the same position a third time, 40 moves each with no man advanced and no capture (WCDF 1.32).
     russian    8x8. Men also jump backward, kings fly, a jump is compulsory with a free choice of route (no majority rule), a man that reaches the far row in the middle of a jump
                becomes a king and goes on jumping as a king, captured men stay on the board until the move is over (Turkish strike: they cannot be jumped twice and still block).
                White moves first. Draws: third repetition, 15 moves each of kings only, the endgame counters of the FMJD / Russian federation sheet.
     brazilian  Russian board and kings, but the move that takes the most pieces is compulsory (International rules on 8x8) and a man that reaches the far row in the middle
                of a jump goes on as a MAN (crowned only if the move ends there). White moves first.
   Not built (RULES.md says why): International draughts 10x10 (the engine's geometry is general; not built or tested in this stage), Pool checkers as a named Version (its sheet
   has only player-called counts), huffing (the opponent removes the piece that missed a jump), Spanish / Italian / Czech / Turkish draughts.
   House rows (default off, the Version's own rule is the default): who starts, which colour moves first, capture compulsory or optional, a blocked player loses or draws, men capture
   backward, kings fly, majority rule, what a man does when it reaches the far row in the middle of a jump, the third-repetition draw, the official draw counters.
   State G is plain JSON (saves + Party); G.v is the save-shape version; the RNG state is G.rs (mulberry32): it only draws a random starter.
   BOARD: one flat array G.b of N = W*W/2 piece codes (W = 8 -> N = 32), indexed by sq = 0 .. N-1 in the STANDARD NUMBERING ORDER: the standard square number of sq is sq+1.
     Numbering (English / Brazilian / International notation; the same on the Russian board): row by row from the top of a board that has White (Light) at the bottom, left to right
     within a row: 1 = b8, 2 = d8, 3 = f8, 4 = h8, 5 = a7, 6 = c7, 7 = e7, 8 = g7, 9 = b6 ... 29 = a1, 30 = c1, 31 = e1, 32 = g1. The playable squares are the dark ones: a1 is dark.
     Square a1 is the single corner of White's side; the long diagonal (the "main road") is 4-8-11-15-18-22-25-29 = h8 to a1.
     Algebraic name of sq: letters a..h for the file (left to right from White's side) + the rank 1..8 from White's side (E.sqName(W, sq)); E.sqNum(sq) = sq + 1.
   PIECE CODES: 0 empty, 1 Light man, 2 Dark man, 3 Light king, 4 Dark king. colour = (p-1)&1 (0 = Light, 1 = Dark), king = p >= 3.
   COLOURS: Light = White (bottom of the board, starts on squares 21-32, moves toward square 1 = UP the board). Dark = Black, called Red in English draughts (top, starts on 1-12, moves DOWN).
     G.col[seat] = the colour of a seat. The seat that moves first (G.first) takes the Version's first colour (English: Dark, Russian / Brazilian: Light; House "starts" swaps it);
     the other seat the other colour. With "Who starts: Player 1" seat 0 is the first mover, so seat 0 is Dark in English and Light in Russian / Brazilian.
   MOVES (apply(G, m) -> {ok, msg, ev}; anything odd, stray fields included, is refused and changes nothing):
     {t:"move", s, path:[sq0, sq1, ..., sqk]}   sq0 = the square the piece starts on, then every square it lands on: one more square for a step, one per jump for a capture chain.
       A step has two squares (a flying king's step may cover several empty squares; only the landing square is in the path). A jump chain lists every landing square, so two routes that end on the
       same square have different paths. The path must be a COMPLETE legal move: a prefix of a chain, or a chain that stops early, is refused.
   LEGAL LIST: legal(G, s) -> [{t:"move", s, path:[...]}] in a fixed order (by start square, then direction). When a capture is compulsory every entry is a capture. Entries are
     exactly the shape apply() takes. E.moveInfo(G, m) -> {from, to, caps:[sq], pieces:[code], hops:[leg index], crowned, kingSq, kingHop, cap:boolean, text} for the page.
   EVENTS (in order, for a page or a Party TV to animate): move {s,from,to,path,n (pieces taken),king (crowned at the end)}, capture {s,sq,piece,hop} (one per piece taken, in jump order; hop = the
     leg of the path that took it, 0 = the first jump), king {s,sq,hop} (the man was crowned; hop = the leg after which it became a king, the last leg when it was at the end), win {s,why}, draw {why},
     turn {s}, over {winner,why}. The last event of a running game is {e:"turn"}; a finished game ends with exactly one {e:"over"} (win/draw before it).
   Perfect information: snapshot(G, seat) is the whole table + that seat's legal moves (seat -1 = the TV).
   Party: need(G) / turnOf(G) say who acts; a quiet seat plays defaultMove(G, s) (a 2-ply look; hard / expert seats ask the Brain when brain.js is loaded); everything needed to resume a game
   is in G (JSON.stringify(G) and back continues identically). */
(function(g){
"use strict";
var CK=g.Checkers=g.Checkers||{};
var VER=1, MINP=2, MAXP=2, CAP=800;
var FIRSTS=["seat0","youngest","alternate","loser","random"];
var STARTS=["official","swap"], CAPTURES=["must","optional"], STUCKS=["loses","draws"], CROWNS=["stop","king","man"], REPS=[3,"off"], COUNTERS=["official","off"];
var WHYS=["","captured","blocked","repeat","moves40","kings","lone","road","balance","cap","stuck"];
var BOARDW={english:8,russian:8,brazilian:8};

/* ---------------- RNG (mulberry32, state in G.rs) ---------------- */
function rnd(G){ var t=(G.rs=(G.rs+0x6D2B79F5)>>>0); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }
function rint(G,n){ return Math.floor(rnd(G)*n); }

/* ---------------- options / versions ---------------- */
function defaultOpts(){
  return {
    version:"english",
    first:"seat0",      // seat0 = the players decide (Player 1 moves first) | youngest | alternate | loser | random: WHICH SEAT moves first (and so takes the first colour)
    youngest:-1,        // the seat of the youngest human when first = "youngest"
    starts:"official",  // official = the Version's colour moves first (English: Dark / Red; Russian, Brazilian: Light / White) | swap = the other colour moves first
    capture:"must",     // must = a jump is compulsory (all published rules) | optional = you may step instead of jumping (a house rule; a started chain is still finished)
    stuck:"loses",      // loses = a player who cannot move loses (published) | draws = a blocked player (one that still has pieces) draws
    back:false,         // men jump backward too (Russian, Brazilian, Pool; not English)
    fly:false,          // kings move and jump any distance (Russian, Brazilian, Pool; not English)
    maj:false,          // the chain that takes the most pieces is compulsory (Brazilian, International; not English or Russian)
    crown:"stop",       // a man that reaches the far row in the middle of a jump: stop = the move ends, crowned (English) | king = becomes a king and jumps on (Russian) | man = jumps on as a man, crowned only if the move ends there (Brazilian)
    reps:3,             // 3 = the same position (same side to move) a third time is a draw (published) | off
    counters:"official" // official = the Version's draw counters (English: 40 moves each; Russian / Brazilian: kings only 15 moves, endgame counters) | off
  };
}
function mergeOpts(o){ var d=defaultOpts(), k; for(k in (o||{})) if(o[k]!==undefined&&Object.prototype.hasOwnProperty.call(d,k)) d[k]=o[k]; return d; }
var VERSIONS=[
  {id:"english",name:"English draughts",tag:"8 x 8 - men go forward - kings step one square",
    desc:"American checkers. Twelve men a side on an 8 x 8 board. Men step and jump forward only; a king steps one square and jumps in any direction. A jump is compulsory and a chain must be finished, but you may choose any jump. Reach the far row and you are crowned, and your move ends. Dark moves first. A player who cannot move loses; a position three times or 40 moves each with no man advanced and nothing captured is a draw.",
    opts:{starts:"official",capture:"must",stuck:"loses",back:false,fly:false,maj:false,crown:"stop",reps:3,counters:"official"},lock:[]},
  {id:"russian",name:"Russian draughts",tag:"8 x 8 - men jump backward - flying kings",
    desc:"Shashki. Twelve men a side. Men step forward but jump backward as well; a king flies any distance and jumps from afar, landing on any empty square behind the piece. A jump is compulsory with a free choice of route. A man that reaches the far row in the middle of a jump becomes a king and goes on jumping. Captured men are lifted only when the move is over. White moves first. A player who cannot move loses.",
    opts:{starts:"official",capture:"must",stuck:"loses",back:true,fly:true,maj:false,crown:"king",reps:3,counters:"official"},lock:[]},
  {id:"brazilian",name:"Brazilian draughts",tag:"8 x 8 - flying kings - take the most pieces",
    desc:"International rules on the 8 x 8 board. Men jump backward, kings fly, and you must take the route that captures the most pieces. A man that reaches the far row in the middle of a jump goes on jumping as a man and is crowned only if its move ends there. White moves first. A player who cannot move loses.",
    opts:{starts:"official",capture:"must",stuck:"loses",back:true,fly:true,maj:true,crown:"man",reps:3,counters:"official"},lock:[]}
];
/* [key, label, type, choices, house (1 = tag "House"), versions it applies to (null = all), minimum players, needs (a key that must be on), tag text] */
var HOUSE=[
  ["first","Who starts","choice",[["seat0","Player 1 (the players decide)"],["youngest","The youngest player"],["alternate","Take turns starting (House)"],["loser","The loser starts (House)"],["random","A coin toss (WCDF: random selection)"]],0,null,0,null,"Published, plus House choices"],
  ["starts","The colour that moves first","choice",[["official","The Version's own (English: Dark / Red; Russian, Brazilian: White)"],["swap","The other colour (House)"]],1,null,0,null,"House"],
  ["capture","Jumps","choice",[["must","Compulsory (all published rules)"],["optional","Optional: you may step instead (House)"]],1,null,0,null,"House"],
  ["stuck","A player who cannot move","choice",[["loses","Loses (all published rules)"],["draws","Draws when blocked (House)"]],1,null,0,null,"House"],
  ["back","Men jump backward","bool",null,0,null,0,null,"Published variants (Russian, Brazilian, Pool checkers)"],
  ["fly","Kings fly (any distance)","bool",null,0,null,0,null,"Published variants (Russian, Brazilian, Pool checkers)"],
  ["maj","You must take the most pieces","bool",null,0,null,0,null,"Published (Brazilian, International)"],
  ["crown","A man that reaches the far row in the middle of a jump","choice",[["stop","Is crowned and its move ends (English)"],["king","Becomes a king and jumps on (Russian)"],["man","Jumps on as a man; crowned only if the move ends there (Brazilian, Pool checkers)"]],0,null,0,null,"Published variants"],
  ["reps","The same position a third time","choice",[[3,"Is a draw (WCDF, FMJD)"],["off","Nothing happens"]],0,null,0,null,"Published"],
  ["counters","Draw counters","choice",[["official","The Version's own (40 moves each in English; kings-only and endgame counters in Russian / Brazilian)"],["off","Off"]],0,null,0,null,"Published"]
];
var HDESC={
  first:"WCDF rule 1.12: the players decide by random selection (a coin toss, or a piece in a closed hand) who plays which colour; the colour that moves first is fixed by the rules. The seat that starts takes that colour. House: take turns starting, or the loser of the last game starts.",
  starts:"English draughts: the Dark (Red or Black) men move first (WCDF 1.13, ACF). Russian and Brazilian draughts: White moves first (FMJD). 'The other colour' swaps that: a house rule.",
  capture:"Every published rule sheet makes jumping compulsory (WCDF 1.20, FMJD 4.2). Some family games let you decline a jump; here a player may then step instead, but a chain that has been started is finished. Huffing (the opponent removing the piece that missed a jump) is not built.",
  stuck:"Every published rule sheet: the player who cannot move, because every piece is blocked or has been captured, loses (WCDF 1.30, FMJD 7.1). House: a player who still has pieces but is blocked draws; a player with no pieces still loses.",
  back:"English draughts: men go and jump forward only. Russian, Brazilian, International and American Pool: men jump backward as well.",
  fly:"English draughts: a king moves and jumps one square. Russian, Brazilian, International and Pool: a flying king moves any number of empty squares and jumps a piece from a distance, landing on any empty square behind it.",
  maj:"English and Russian: any jump chain may be chosen. Brazilian and International: the chain that captures the most pieces (kings count as one) is compulsory; if two chains tie either may be played.",
  crown:"English: the move ends when a man reaches the far row (WCDF 1.19). Russian: the man becomes a king and jumps on as a king (FMJD 4.14). Brazilian and Pool: it jumps on as a man and is crowned only if its move ends on the far row (FMJD 5.2, APCA rule 23).",
  reps:"WCDF 1.32.1 and FMJD 8.2: the same position with the same player to move for the third time (not necessarily in a row) is a draw. Here it is declared automatically.",
  counters:"English (WCDF 1.32.2): a draw when neither player has advanced a man or removed a piece in their own previous 40 moves. Russian and Brazilian (FMJD 8.3-8.7, shashki.ru): 15 moves each of kings only; three or more pieces against a lone king not caught in 15 moves (5 when it holds the main road and the three are all they have); kings on both sides and no capture or crowning for 5 / 30 / 60 moves in endings of 2-3 / 4-5 / 6-7 pieces."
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
/* makes every combination of options legal (values that mean nothing go back to the default) */
function normalize(o,n){
  var v=versionOf(o.version); if(!v){ o.version="english"; v=VERSIONS[0]; }
  var d=defaultOpts(), vo=v.opts;
  if(FIRSTS.indexOf(o.first)<0) o.first="seat0";
  var y=Math.floor(+o.youngest); o.youngest=(o.first==="youngest"&&y>=0&&y<2)?y:-1;
  if(o.first==="youngest"&&o.youngest<0) o.first="seat0";
  if(STARTS.indexOf(o.starts)<0) o.starts="official";
  if(CAPTURES.indexOf(o.capture)<0) o.capture="must";
  if(STUCKS.indexOf(o.stuck)<0) o.stuck="loses";
  o.back=(o.back===undefined||o.back===null)?vo.back:!!o.back;
  o.fly=(o.fly===undefined||o.fly===null)?vo.fly:!!o.fly;
  o.maj=(o.maj===undefined||o.maj===null)?vo.maj:!!o.maj;
  if(CROWNS.indexOf(o.crown)<0) o.crown=vo.crown;
  if(REPS.indexOf(o.reps)<0) o.reps=3;
  if(COUNTERS.indexOf(o.counters)<0) o.counters="official";
  return o;
}
function describe(o){
  var v=versionOf(o.version)||VERSIONS[0], vo=v.opts, t=v.name, x=[];
  if(o.starts!==vo.starts) x.push("the other colour moves first");
  if(o.capture==="optional") x.push("jumps are optional");
  if(o.stuck==="draws") x.push("a blocked player draws");
  if(o.back!==vo.back) x.push(o.back?"men jump backward":"men jump forward only");
  if(o.fly!==vo.fly) x.push(o.fly?"flying kings":"kings step one square");
  if(o.maj!==vo.maj) x.push(o.maj?"take the most pieces":"any jump may be chosen");
  if(o.crown!==vo.crown) x.push("crowning: "+o.crown);
  if(o.reps==="off") x.push("no repetition draw");
  if(o.counters==="off") x.push("no draw counters");
  return x.length?t+", "+x.join(", "):t;
}

/* ---------------- geometry ---------------- */
var GEO={}, DX=[1,-1,-1,1], DY=[1,1,-1,-1], LET="abcdefghij";
function geoFor(W){
  if(GEO[W]) return GEO[W];
  var N=W*W/2, per=W/2, X=new Int8Array(N), Y=new Int8Array(N), at=new Int8Array(W*W), NB=[], names=[], sq=0, row, j, r, d, i, x, y;
  for(i=0;i<W*W;i++) at[i]=-1;
  for(row=0;row<W;row++){ r=W-1-row; for(j=0;j<per;j++){ X[sq]=2*j+(r%2); Y[sq]=r; at[r*W+X[sq]]=sq; names.push(LET.charAt(X[sq])+(r+1)); sq++; } }
  for(d=0;d<4;d++){
    var a=new Int8Array(N);
    for(i=0;i<N;i++){ x=X[i]+DX[d]; y=Y[i]+DY[d]; a[i]=(x<0||y<0||x>=W||y>=W)?-1:at[y*W+x]; }
    NB.push(a);
  }
  return GEO[W]={W:W,N:N,per:per,X:X,Y:Y,at:at,NB:NB,names:names};
}
function sqName(W,sq){ var G=geoFor(W); return (sq>=0&&sq<G.N)?G.names[sq]:""; }
function sqNum(sq){ return sq+1; }
function sqFromName(W,name){ var G=geoFor(W), i; for(i=0;i<G.N;i++) if(G.names[i]===name) return i; return -1; }
function geometry(o){
  var W=BOARDW[o.version]||8, G=geoFor(W), x=[], y=[], i;
  for(i=0;i<G.N;i++){ x.push(G.X[i]); y.push(G.Y[i]); }
  return {W:W,N:G.N,names:G.names.slice(),x:x,y:y};
}

/* ---------------- the rules core on a typed board (the engine, the brain and the tests all use it) ---------------- */
var CFGS={};
/* the compiled rule set for options o */
function cfgFor(o){
  var key=[o.version,o.back?1:0,o.fly?1:0,o.maj?1:0,o.crown,o.capture,o.stuck,o.reps,o.counters].join("|"), c=CFGS[key];
  if(c) return c;
  var W=BOARDW[o.version]||8, geo=geoFor(W), N=geo.N, men=W===8?12:20, promo=[new Uint8Array(N),new Uint8Array(N)], i;
  for(i=0;i<geo.per;i++){ promo[0][i]=1; promo[1][N-1-i]=1; }
  var fam=(o.counters==="official")?(o.version==="english"?1:2):0;
  c=CFGS[key]={version:o.version,W:W,N:N,geo:geo,NB:geo.NB,X:geo.X,Y:geo.Y,men:men,SL:men+3,back:!!o.back,fly:!!o.fly,maj:!!o.maj,crown:CROWNS.indexOf(o.crown),
    must:o.capture==="must",stuckLoses:o.stuck==="loses",reps:o.reps===3?3:0,fam:fam,promo:promo};
  c.fwd=[new Int8Array([0,1]),new Int8Array([2,3])];
  c.cdir=[c.back?new Int8Array([0,1,2,3]):c.fwd[0],c.back?new Int8Array([0,1,2,3]):c.fwd[1]];
  return c;
}
function cfgOf(G){ return cfgFor(G.o); }
function startBoard(cf){
  var b=new Int8Array(cf.N), i;
  for(i=0;i<cf.men;i++){ b[i]=2; b[cf.N-1-i]=1; }
  return b;
}
function colourOf(p){ return (p-1)&1; }

/* ---- move generation. A move is a slot of cf.SL numbers in a buffer: [len, kind, sq0, sq1, ..., sq(len-1)]; len = squares in the path, kind 1 = a jump chain, 0 = a step. ---- */
var S_b=null,S_c=0,S_cf=null,S_buf=null,S_n=0,S_cap=0,S_max=0,S_ovf=false,S_maj=false,S_fly=false,S_crown=0,S_promo=null,S_dirs=null,S_SL=0,S_NB=null;
var PA=new Int8Array(64), CAPF=new Uint8Array(128);
function rec(depth){
  var L=depth+1, off, i;
  if(S_maj){ if(L<S_max) return; if(L>S_max){ S_max=L; S_n=0; } }
  if(S_n>=S_cap){ S_ovf=true; return; }
  off=S_n*S_SL; S_buf[off]=L; S_buf[off+1]=1;
  for(i=0;i<L;i++) S_buf[off+2+i]=PA[i];
  S_n++;
}
var LAND=new Int8Array(64*12), CONT=new Uint8Array(64*12);
/* true when a king standing on sq could jump something (the pieces already taken in this move stay on the board and cannot be jumped again) */
function kingCan(sq){
  var b=S_b, c=S_c, nb=S_NB, d, t, pt, l;
  for(d=0;d<4;d++){
    t=nb[d][sq];
    if(S_fly) while(t>=0&&b[t]===0) t=nb[d][t];
    if(t<0) continue;
    pt=b[t];
    if(pt===0||((pt-1)&1)===c||CAPF[t]) continue;
    l=nb[d][t];
    if(l>=0&&b[l]===0) return true;
  }
  return false;
}
function dfs(sq,king,depth){
  var b=S_b, c=S_c, nb=S_NB, found=false, d, di, t, l, pt, dirs=S_dirs, nl, any, x, i, base;
  if(king){
    for(d=0;d<4;d++){
      t=nb[d][sq];
      if(S_fly) while(t>=0&&b[t]===0) t=nb[d][t];
      if(t<0) continue;
      pt=b[t];
      if(pt===0||((pt-1)&1)===c||CAPF[t]) continue;
      l=nb[d][t];
      if(l<0||b[l]!==0) continue;
      found=true; CAPF[t]=1;
      if(!S_fly){ PA[depth+1]=l; dfs(l,true,depth+1); }
      else {
        // a flying king may land on any empty square behind the piece; if it can go on jumping from some of them it must land on one of those
        base=depth*12; nl=0; any=false;
        for(x=l;x>=0&&b[x]===0;x=nb[d][x]){ LAND[base+nl]=x; CONT[base+nl]=kingCan(x)?1:0; if(CONT[base+nl]) any=true; nl++; }
        for(i=0;i<nl;i++){ if(any&&!CONT[base+i]) continue; PA[depth+1]=LAND[base+i]; dfs(LAND[base+i],true,depth+1); }
      }
      CAPF[t]=0;
    }
  } else {
    for(di=0;di<dirs.length;di++){
      d=dirs[di]; t=nb[d][sq]; if(t<0) continue;
      pt=b[t]; if(pt===0||((pt-1)&1)===c||CAPF[t]) continue;
      l=nb[d][t]; if(l<0||b[l]!==0) continue;
      found=true; CAPF[t]=1; PA[depth+1]=l;
      if(S_promo[l]){
        if(S_crown===0) rec(depth+1);
        else if(S_crown===1) dfs(l,true,depth+1);
        else dfs(l,false,depth+1);
      } else dfs(l,false,depth+1);
      CAPF[t]=0;
    }
  }
  if(!found&&depth>0) rec(depth);
}
function addStep(a,z){
  if(S_n>=S_cap){ S_ovf=true; return; }
  var off=S_n*S_SL; S_buf[off]=2; S_buf[off+1]=0; S_buf[off+2]=a; S_buf[off+3]=z; S_n++;
}
/* fills buf with the legal moves of colour c on board b (the board is left as it was); returns the number of moves; cap = most moves the buffer holds (gen.ovf is set if it was too small) */
function gen(cf,b,c,buf,cap){
  var N=cf.N, nb=cf.NB, sq, p, d, t, di, fwd;
  S_b=b; S_c=c; S_buf=buf; S_n=0; S_cap=cap; S_max=0; S_ovf=false; S_maj=cf.maj; S_fly=cf.fly; S_crown=cf.crown; S_promo=cf.promo[c]; S_dirs=cf.cdir[c]; S_SL=cf.SL; S_NB=nb;
  for(sq=0;sq<N;sq++){
    p=b[sq]; if(p===0||((p-1)&1)!==c) continue;
    b[sq]=0; PA[0]=sq; dfs(sq,p>=3,0); b[sq]=p;
  }
  if(!(cf.must&&S_n>0)){
    fwd=cf.fwd[c];
    for(sq=0;sq<N;sq++){
      p=b[sq]; if(p===0||((p-1)&1)!==c) continue;
      if(p<3){ for(di=0;di<2;di++){ t=nb[fwd[di]][sq]; if(t>=0&&b[t]===0) addStep(sq,t); } }
      else for(d=0;d<4;d++){ t=nb[d][sq]; while(t>=0&&b[t]===0){ addStep(sq,t); if(!cf.fly) break; t=nb[d][t]; } }
    }
  }
  gen.ovf=S_ovf;
  return S_n;
}
gen.ovf=false;
var BIGBUF=new Int8Array(3000*30);
/* the legal moves as plain arrays of squares (for the API; never truncated) */
function genPaths(cf,b,c){
  var tb=typed(b), n=gen(cf,tb,c,BIGBUF,3000), out=[], i, k, off, L, a;
  if(gen.ovf) throw new Error("too many moves");
  for(i=0;i<n;i++){ off=i*cf.SL; L=BIGBUF[off]; a=[]; for(k=0;k<L;k++) a.push(BIGBUF[off+2+k]); out.push(a); }
  return out;
}
function newRes(){ return {nc:0,cs:new Int8Array(32),cp:new Int8Array(32),ch:new Int8Array(32),crowned:false,kingSq:-1,kingHop:-1,from:0,to:0,man:false,c:0,piece:0,len:0}; }
/* plays the move in slot off of buf on board b (mutates b); r receives what happened */
function play(cf,b,buf,off,r){
  var len=buf[off], kind=buf[off+1], from=buf[off+2], to=buf[off+1+len], p=b[from], c=(p-1)&1, nb=cf.NB, X=cf.X, Y=cf.Y, nc=0, i, a, z, d, t, crowned=false, kingHop=-1;
  b[from]=0; r.from=from; r.to=to; r.man=p<3; r.c=c; r.piece=p; r.len=len;
  if(kind===1){
    for(i=1;i<len;i++){
      a=buf[off+1+i]; z=buf[off+2+i];
      d=(X[z]>X[a])?(Y[z]>Y[a]?0:3):(Y[z]>Y[a]?1:2);
      t=nb[d][a];
      while(t!==z){ if(b[t]!==0){ r.cs[nc]=t; r.cp[nc]=b[t]; r.ch[nc]=i-1; nc++; b[t]=0; } t=nb[d][t]; }
    }
  }
  if(p<3){
    var pr=cf.promo[c];
    if(cf.crown===1&&kind===1){ for(i=1;i<len;i++) if(pr[buf[off+2+i]]){ crowned=true; kingHop=i-1; break; } }
    else if(pr[to]){ crowned=true; kingHop=len-2; }
  }
  b[to]=crowned?p+2:p;
  r.nc=nc; r.crowned=crowned; r.kingHop=kingHop; r.kingSq=crowned?buf[off+2+kingHop+1]:-1;
  return nc;
}
function countsOf(b,N,out){   // out = [pieces0, kings0, pieces1, kings1]
  var i, p; out[0]=out[1]=out[2]=out[3]=0;
  for(i=0;i<N;i++){ p=b[i]; if(p){ out[((p-1)&1)*2]++; if(p>=3) out[((p-1)&1)*2+1]++; } }
}
var CNT=[0,0,0,0];
/* the draw counters after a move. dc = [plies since a man moved or a piece was taken, plies since a piece was taken or a man crowned, strong colour of the lone-king count (-1 none), the strong side's moves
   in it, the strong side's moves in the main-road count (-1 none)]. Returns 0 or a WHYS index (4 moves40, 5 kings, 6 lone, 7 road, 8 balance). b = the board AFTER the move, mover = its colour. */
function dstep(cf,dc,b,mover,man,cap,crowned){
  if(man||cap) dc[0]=0; else dc[0]++;
  if(cap||crowned) dc[1]=0; else dc[1]++;
  if(cf.fam===0) return 0;
  if(cf.fam===1) return dc[0]>=80?4:0;
  var p0, p1, k0, k1, S, O, ps, pk, on, why=0, t;
  countsOf(b,cf.N,CNT); p0=CNT[0]; k0=CNT[1]; p1=CNT[2]; k1=CNT[3];
  // a lone king against three or more pieces
  S=-1;
  if(p1===1&&k1===1&&p0>=3) S=0; else if(p0===1&&k0===1&&p1>=3) S=1;
  if(S<0){ dc[2]=-1; dc[3]=0; }
  else {
    if(dc[2]!==S){ dc[2]=S; dc[3]=0; } else if(mover===S) dc[3]++;
    if(dc[3]>=15) why=6;
  }
  // exactly three pieces against a lone king on the main road (the long diagonal)
  on=false;
  if(S>=0){
    ps=S===0?p0:p1;
    if(ps===3){ var lk=-1, i, N=cf.N, o=1-S; for(i=0;i<N;i++){ t=b[i]; if(t&&((t-1)&1)===o){ lk=i; break; } } if(lk>=0&&cf.X[lk]===cf.Y[lk]) on=true; }
  }
  if(!on) dc[4]=-1;
  else if(dc[4]<0) dc[4]=0;
  else if(mover===S) dc[4]++;
  if(!why&&dc[4]>=5) why=7;
  // kings on both sides and the balance of pieces has not changed
  if(!why&&k0>0&&k1>0){ t=p0+p1; if(t<=7){ var lim=(t<=3?5:t<=5?30:60)*2; if(dc[1]>=lim) why=8; } }
  if(!why&&dc[0]>=30) why=5;
  return why;
}

/* the draw counters of a position that was set up without a move (tests, Party previews): a lone-king correlation that already stands counts from now */
function dsetup(cf,dc,b){
  dc[0]=0; dc[1]=0; dc[2]=-1; dc[3]=0; dc[4]=-1;
  if(cf.fam!==2) return;
  countsOf(b,cf.N,CNT); var p0=CNT[0], k0=CNT[1], p1=CNT[2], k1=CNT[3], S=-1, i, lk=-1, t;
  if(p1===1&&k1===1&&p0>=3) S=0; else if(p0===1&&k0===1&&p1>=3) S=1;
  if(S<0) return;
  dc[2]=S;
  if((S===0?p0:p1)===3){ for(i=0;i<cf.N;i++){ t=b[i]; if(t&&((t-1)&1)===1-S){ lk=i; break; } } if(lk>=0&&cf.X[lk]===cf.Y[lk]) dc[4]=0; }
}
/* ---------------- helpers ---------------- */
function newStats(){ return {moves:0,jumps:0,caps:0,kings:0,longest:0}; }
function log(G,t,k,s){ G.log.push({t:t,k:k||"",s:s==null?-1:s,n:G.ply}); if(G.log.length>60) G.log.splice(0,G.log.length-60); }
function nm(G,s){ return G.players[s].name; }
function fail(msg){ return {ok:false,msg:msg,ev:[]}; }
function needList(G){ return G.over?[]:[G.cur]; }
function turnOf(G){ return G.over?-1:G.cur; }
function colorNames(version){ return version==="english"?["White","Red"]:["White","Black"]; }
function typed(arr){ var b=new Int8Array(arr.length), i; for(i=0;i<arr.length;i++) b[i]=arr[i]; return b; }
function clone(G){
  var c={}, k;
  for(k in G){ if(k==="ai"||k==="log"||k==="seen"||k==="b"||k==="players"||k==="mv"||k==="o"||k==="fp"||k==="col"||k==="dc"||k==="lost"||k==="last") continue; c[k]=G[k]; }
  c.b=G.b.slice(); c.mv=G.mv.map(function(p){ return p.slice(); }); c.o={}; for(k in G.o) c.o[k]=G.o[k];
  c.col=G.col.slice(); c.dc=G.dc.slice(); c.lost=G.lost.slice();
  c.fp=G.fp?{rule:G.fp.rule,winner:G.fp.winner,rounds:G.fp.rounds.slice()}:null;
  c.players=G.players.map(function(p){ var q={}, st={}, kk; for(kk in p) q[kk]=p[kk]; for(kk in p.st) st[kk]=p.st[kk]; q.st=st; return q; });
  c.seen={}; for(k in G.seen) c.seen[k]=G.seen[k];
  c.log=[]; c.last=G.last?JSON.parse(JSON.stringify(G.last)):null;
  return c;
}
function posKey(b,next){ var s="", i; for(i=0;i<b.length;i++) s+=b[i]; return s+"|"+next; }

/* ---------------- who goes first ---------------- */
function pickFirst(G,o,prev){
  var f=o.first, w=0, rule="decide", rounds=[];
  if(f==="youngest"&&G.players[o.youngest]&&G.players[o.youngest].human){ w=o.youngest; rule="youngest"; }
  else if(f==="alternate"){ w=prev&&(prev.first===0||prev.first===1)?1-prev.first:0; rule="alternate"; }
  else if(f==="loser"){ rule="loser"; if(prev&&(prev.winner===0||prev.winner===1)) w=1-prev.winner; else if(prev&&(prev.first===0||prev.first===1)) w=1-prev.first; }
  else if(f==="random"){ var a=rint(G,2); w=a; rule="random"; rounds=[{who:[0,1],vals:a===0?[2,1]:[1,2],top:2}]; }
  else if(f==="youngest") o.first="seat0";
  G.first=w; G.fp={rule:rule,winner:w,rounds:rounds};
}
function firstPlayer(G){
  var f=G.fp||{rule:"decide",winner:0,rounds:[]};
  var why={decide:"The players decide who starts: the first seat goes first, then you take turns.",
    youngest:"The youngest player goes first, then you take turns.",
    alternate:"House rule: the player who did not start last game starts, then you take turns.",
    loser:"House rule: the loser of the last game starts, then you take turns.",
    random:"A coin toss decides who starts, then you take turns."}[f.rule]||"";
  var cn=colorNames(G.o.version);
  return {rule:f.rule,mode:f.rule==="random"?"coin":"none",winner:f.winner,rounds:(f.rounds||[]).map(function(r){ return {who:r.who.slice(),vals:r.vals.slice(),top:r.top}; }),
    why:why+" "+cn[G.col[f.winner]]+" moves first.",colour:G.col[f.winner],colours:cn};
}

/* ---------------- a new game ---------------- */
/* newGame(opts, players, seed, prev): players = [{name, human, skill, color}] x 2; prev = {first, winner} of the last game (for the House starters) */
function newGame(opts,players,seed,prev){
  var n=(players||[]).length; if(n!==2) throw new Error("Checkers is for exactly 2 players.");
  var o=normalize(mergeOpts(opts),n), cf=cfgFor(o), sd=(seed==null?Math.floor(Math.random()*4294967296):seed)>>>0, i;
  var G={v:VER,id:"checkers",o:o,n:2,rs:sd,sd:sd,
    players:players.map(function(p,k){ return {name:String((p&&p.name)||("Player "+(k+1))),human:!!(p&&p.human),skill:(p&&p.skill)||null,color:(p&&p.color!=null)?String(p.color):null,st:newStats()}; }),
    W:cf.W,N:cf.N,men:cf.men,b:[],col:[0,1],cur:0,first:0,fp:null,ply:0,over:false,winner:-1,why:"",last:null,seen:{},mv:[],dc:[0,0,-1,0,-1],lost:[0,0],log:[]};
  var sb=startBoard(cf); for(i=0;i<cf.N;i++) G.b.push(sb[i]);
  pickFirst(G,o,prev);
  var fc=((o.version==='english')?1:0)^((o.starts==='swap')?1:0); G.col[G.first]=fc; G.col[1-G.first]=1-fc;
  G.cur=G.first;
  G.seen[posKey(G.b,G.col[G.cur])]=1;
  var cn=colorNames(o.version);
  log(G,G.fp.rule==="random"?nm(G,G.first)+" wins the toss and starts as "+cn[G.col[G.first]]+".":nm(G,G.first)+" starts as "+cn[G.col[G.first]]+(G.fp.rule==="decide"?".":" ("+G.fp.rule+")."),"first",G.first);
  return G;
}

/* ---------------- legal moves ---------------- */
function colourToMove(G){ return G.col[G.cur]; }
function legalPaths(G,s){
  if(!G||G.over||(s!==0&&s!==1)||s!==G.cur) return [];
  return genPaths(cfgOf(G),G.b,G.col[s]);
}
function legal(G,s){ return legalPaths(G,s).map(function(p){ return {t:"move",s:s,path:p}; }); }
/* what a legal path does (from the position G; the board is not changed) */
function moveInfo(G,m){
  var cf=cfgOf(G), path=m.path, len=path.length, b=typed(G.b), buf=new Int8Array(cf.SL+2), i, r=newRes(), cap;
  buf[0]=len; cap=isJump(cf,G.b,path); buf[1]=cap?1:0;
  for(i=0;i<len;i++) buf[2+i]=path[i];
  play(cf,b,buf,0,r);
  var caps=[], pieces=[], hops=[];
  for(i=0;i<r.nc;i++){ caps.push(r.cs[i]); pieces.push(r.cp[i]); hops.push(r.ch[i]); }
  return {from:path[0],to:path[len-1],caps:caps,pieces:pieces,hops:hops,crowned:r.crowned,kingSq:r.kingSq,kingHop:r.kingHop,cap:cap,text:moveText(G.o,path,cap)};
}
function moveText(o,path,cap){
  var W=BOARDW[o.version]||8, letters=(o.version==="russian"||o.version==="brazilian"), i, a=[];
  for(i=0;i<path.length;i++) a.push(letters?sqName(W,path[i]):String(path[i]+1));
  return a.join(cap?(letters?":":"x"):"-");
}
/* which squares have a piece that can move, and the next squares of a partly entered path: the page's helpers */
function movable(L){ var out=[], i; for(i=0;i<L.length;i++) if(out.indexOf(L[i].path[0])<0) out.push(L[i].path[0]); return out; }
function nextSquares(L,prefix){
  var out=[], done=false, i, k, ok, p;
  for(i=0;i<L.length;i++){
    p=L[i].path; if(p.length<prefix.length) continue; ok=true;
    for(k=0;k<prefix.length;k++) if(p[k]!==prefix[k]){ ok=false; break; }
    if(!ok) continue;
    if(p.length===prefix.length) done=true; else if(out.indexOf(p[prefix.length])<0) out.push(p[prefix.length]);
  }
  return {next:out,done:done};
}

/* ---------------- the move ---------------- */
function samePath(a,b){ if(a.length!==b.length) return false; for(var i=0;i<a.length;i++) if(a[i]!==b[i]) return false; return true; }
function startsWith(p,pre){ if(p.length<pre.length) return false; for(var i=0;i<pre.length;i++) if(p[i]!==pre[i]) return false; return true; }
function winnerEnd(G,ev,why,w){
  G.over=true; G.why=WHYS[why]; G.winner=w;
  if(w>=0){ ev.push({e:"win",s:w,why:G.why}); log(G,nm(G,w)+" wins.","win",w); }
  else { ev.push({e:"draw",why:G.why}); log(G,"A draw.","draw"); }
  ev.push({e:"over",winner:G.winner,why:G.why});
}
function apply(G,m){
  if(!G||typeof G!=="object"||G.v!==VER) return fail("No game.");
  if(G.over) return fail("The game is over.");
  if(!m||typeof m!=="object"||Array.isArray(m)) return fail("No move.");
  var key;
  if(m.t!=="move") return fail("Pick a piece and a square to move to.");
  for(key in m) if(!Object.prototype.hasOwnProperty.call(m,key)||(key!=="t"&&key!=="s"&&key!=="path")) return fail("Unexpected '"+key+"' in the move.");   // own keys only, and only the allowed ones
  var s=m.s; if((s!==0&&s!==1)||(s===0&&1/s<0)) return fail("No such player.");
  if(s!==G.cur) return fail("It's "+nm(G,G.cur)+"'s turn.");
  var cf=cfgOf(G), path=m.path, N=cf.N, i;
  if(!Array.isArray(path)||path.length<2||path.length>cf.men+1) return fail("A move is a path of squares.");
  for(i=0;i<path.length;i++){ var q=path[i]; if(typeof q!=="number"||q!==Math.floor(q)||q<0||q>=N||(q===0&&1/q<0)) return fail("No such square."); }
  var c=G.col[s], L=genPaths(cf,G.b,c), found=-1, k;
  for(k=0;k<L.length;k++) if(samePath(L[k],path)){ found=k; break; }
  if(found<0){
    var pc=G.b[path[0]];
    if(!pc) return fail("There is no piece on that square.");
    if(((pc-1)&1)!==c) return fail("That is not your piece.");
    var anyCap=false; for(k=0;k<L.length;k++) if(L[k].length>2||isJump(cf,G.b,L[k])){ anyCap=true; break; }
    for(k=0;k<L.length;k++) if(L[k].length>path.length&&startsWith(L[k],path)) return fail("You must keep jumping: a chain of jumps has to be finished.");
    if(cf.maj&&anyCap){
      var cf2=cfgFor(withMaj(G.o)), L2=genPaths(cf2,G.b,c);
      for(k=0;k<L2.length;k++) if(samePath(L2[k],path)) return fail("You must take the most pieces you can.");
    }
    if(cf.must&&anyCap) return fail("A jump is compulsory: you must capture.");
    return fail("That is not a legal move.");
  }
  var tb=typed(G.b), buf=new Int8Array(cf.SL+2), r=newRes(), ev=[], st=G.players[s].st, cap;
  buf[0]=path.length; for(i=0;i<path.length;i++) buf[2+i]=path[i];
  cap=isJump(cf,G.b,path); buf[1]=cap?1:0;
  var man=G.b[path[0]]<3;
  play(cf,tb,buf,0,r);
  for(i=0;i<N;i++) G.b[i]=tb[i];
  G.ply++; G.mv.push(path.slice()); st.moves++;
  if(r.nc){ st.jumps++; st.caps+=r.nc; if(r.nc>st.longest) st.longest=r.nc; G.lost[1-c]+=r.nc; }
  if(r.crowned) st.kings++;
  var from=path[0], to=path[path.length-1];
  ev.push({e:"move",s:s,from:from,to:to,path:path.slice(),n:r.nc,king:r.crowned&&r.kingHop===path.length-2});
  for(i=0;i<r.nc;i++) ev.push({e:"capture",s:s,sq:r.cs[i],piece:r.cp[i],hop:r.ch[i]});
  if(r.crowned) ev.push({e:"king",s:s,sq:r.kingSq,hop:r.kingHop});
  var pcs=[], cs=[]; for(i=0;i<r.nc;i++){ pcs.push(r.cp[i]); cs.push(r.cs[i]); }
  G.last={s:s,from:from,to:to,path:path.slice(),caps:cs,pieces:pcs,crowned:r.crowned,kingSq:r.kingSq,kind:cap?"jump":"step",ply:G.ply};
  var txt=moveText(G.o,path,cap);
  log(G,nm(G,s)+" plays "+txt+(r.nc?" and takes "+r.nc+" piece"+(r.nc===1?"":"s"):"")+(r.crowned?" and is crowned":"")+".",cap?"jump":"step",s);
  // after the move
  var next=1-s, nc=G.col[next];
  if(man||r.nc) G.seen={};
  var why=dstep(cf,G.dc,tb,c,man,r.nc>0,r.crowned);
  var key2=posKey(G.b,nc), c2=(G.seen[key2]||0)+1; G.seen[key2]=c2;
  G.cur=next;
  var nmoves=gen(cf,tb,nc,BIGBUF,3000);
  if(nmoves===0){
    var cnt=[0,0,0,0]; countsOf(tb,N,cnt); var none=cnt[nc*2]===0;
    if(!none&&!cf.stuckLoses){ log(G,nm(G,next)+" is blocked: a draw.","stuck",next); winnerEnd(G,ev,10,-1); return {ok:true,ev:ev}; }
    log(G,nm(G,next)+(none?" has no pieces left.":" cannot move."),"stuck",next);
    winnerEnd(G,ev,none?1:2,s); return {ok:true,ev:ev};
  }
  if(why){ log(G,"The game is drawn ("+drawText(why)+").","draw"); winnerEnd(G,ev,why,-1); return {ok:true,ev:ev}; }
  if(cf.reps&&c2>=cf.reps){ log(G,"The same position for the third time: a draw.","draw"); winnerEnd(G,ev,3,-1); return {ok:true,ev:ev}; }
  if(G.ply>=CAP){ log(G,"The game is called after "+CAP+" moves.","cap"); winnerEnd(G,ev,9,-1); return {ok:true,ev:ev}; }
  ev.push({e:"turn",s:G.cur});
  return {ok:true,ev:ev};
}
function withMaj(o){ var x={}, k; for(k in o) x[k]=o[k]; x.maj=false; return x; }
function drawText(why){
  return {4:"40 moves each with no man advanced and no piece taken",5:"15 moves each of kings only",6:"the lone king was not caught in 15 moves",7:"the lone king on the main road was not caught in 5 moves",8:"the pieces have not changed for too long",3:"the same position three times",9:"the move limit",10:"blocked"}[why]||"";
}
/* true when the path takes at least one piece (a path of two squares is a jump when a piece lies between them) */
function isJump(cf,b,path){
  if(path.length>2) return true;
  var a=path[0], z=path[1], X=cf.X, Y=cf.Y, d=(X[z]>X[a])?(Y[z]>Y[a]?0:3):(Y[z]>Y[a]?1:2), t=cf.NB[d][a];
  while(t>=0&&t!==z){ if(b[t]!==0) return true; t=cf.NB[d][t]; }
  return false;
}

/* ---------------- a sound default move (a quiet or away seat, Auto-play) ----------------
   Hard / expert seats ask the Brain when brain.js is loaded (opt.plain forces the plain move). Otherwise: a 2-ply look at material and advancement (kings 1.6 men), the first of equal moves.
   Deterministic, never touches G.rs. */
function plainEval(cf,b,c){
  var N=cf.N, i, p, v=0, pc, y, W=cf.W;
  for(i=0;i<N;i++){ p=b[i]; if(!p) continue; pc=(p-1)&1;
    if(p>=3) v+=(pc===c?160:-160);
    else { y=cf.Y[i]; var adv=pc===0?y:(W-1-y); v+=(pc===c?1:-1)*(100+3*adv); }
  }
  return v;
}
function defaultMove(G,s,opt){
  if(s==null) s=G.cur;
  var L=legal(G,s); if(!L.length) return null;
  var p=G.players[s];
  if(!(opt&&opt.plain)&&CK.Brain&&CK.Brain.decide&&p&&(p.skill==="hard"||p.skill==="expert")){
    try{ var bm=CK.Brain.decide(G,s); if(bm&&L.some(function(x){ return samePath(x.path,bm.path); })) return bm; }catch(e){}
  }
  var cf=cfgOf(G), c=G.col[s], best=null, bs=-1e18, buf=new Int8Array(cf.SL*400), b2=new Int8Array(cf.N), r=newRes(), mi, i, a, pth, v, n2, worst, k, off, sl=new Int8Array(cf.SL+2), b3=new Int8Array(cf.N), r3=newRes(), j;
  for(mi=0;mi<L.length;mi++){
    pth=L[mi].path; sl[0]=pth.length; sl[1]=isJump(cf,G.b,pth)?1:0; for(i=0;i<pth.length;i++) sl[2+i]=pth[i];
    for(i=0;i<cf.N;i++) b2[i]=G.b[i];
    play(cf,b2,sl,0,r);
    n2=gen(cf,b2,1-c,buf,400);
    if(n2===0){ v=100000; }
    else {
      worst=1e9;
      for(k=0;k<n2;k++){ off=k*cf.SL; for(j=0;j<cf.N;j++) b3[j]=b2[j]; play(cf,b3,buf,off,r3); a=plainEval(cf,b3,c); if(a<worst) worst=a; }
      v=worst;
    }
    if(v>bs){ bs=v; best=L[mi]; }
  }
  return best||L[0];
}

/* ---------------- standings: winner first, every player their own place 1..N (a draw: both rows say draw) ---------------- */
function pieceCounts(G){
  var r=[{men:0,kings:0},{men:0,kings:0}], i, p;
  for(i=0;i<G.b.length;i++){ p=G.b[i]; if(p){ if(p>=3) r[(p-1)&1].kings++; else r[(p-1)&1].men++; } }
  return r;
}
function standings(G){
  var pc=pieceCounts(G);
  var rows=G.players.map(function(p,s){
    var c=G.col[s];
    return {s:s,name:p.name,human:p.human,color:p.color,colour:c,men:pc[c].men,kings:pc[c].kings,pieces:pc[c].men+pc[c].kings,caps:p.st.caps,kingsMade:p.st.kings,longest:p.st.longest,
      win:G.over&&G.winner===s,draw:G.over&&G.winner<0,place:0};
  });
  rows.sort(function(a,b){
    if(G.over&&G.winner>=0&&a.win!==b.win) return a.win?-1:1;
    if(!G.over){ var va=a.men+a.kings*1.6, vb=b.men+b.kings*1.6; if(vb!==va) return vb-va; }
    return a.s-b.s;
  });
  rows.forEach(function(r,i){ r.place=i+1; });
  return rows;
}

/* ---------------- snapshot (Party phones; seat -1 = the TV): the whole public table + that seat's moves ---------------- */
function snapshot(G,seat){
  var me=(seat===0||seat===1)?seat:-1, cf=cfgOf(G), L=me>=0?legal(G,me):[], i, k;
  var seen={}, anyJump=false; for(k in G.seen) seen[k]=G.seen[k];
  for(i=0;i<L.length;i++) if(L[i].path.length>2||isJump(cf,G.b,L[i].path)){ anyJump=true; break; }
  return {v:G.v,id:"checkers",o:JSON.parse(JSON.stringify(G.o)),n:2,me:me,W:G.W,N:G.N,men:G.men,b:G.b.slice(),col:G.col.slice(),colours:colorNames(G.o.version),names:cf.geo.names.slice(),
    players:G.players.map(function(p,j){ return {s:j,name:p.name,human:p.human,color:p.color,skill:p.skill,colour:G.col[j],st:(function(o){ var z={}, kk; for(kk in o) z[kk]=o[kk]; return z; })(p.st)}; }),
    cur:G.cur,colourToMove:G.col[G.cur],firstSeat:G.first,need:needList(G),first:firstPlayer(G),ply:G.ply,lost:G.lost.slice(),dc:G.dc.slice(),seen:seen,sd:G.sd,
    last:G.last?JSON.parse(JSON.stringify(G.last)):null,over:G.over,winner:G.winner,why:G.why,
    standings:standings(G),log:G.log.slice(-8).map(function(e){ return e.t; }),
    legal:L,movable:movable(L),canJump:anyJump,mustJump:cf.must&&anyJump,yourTurn:me>=0&&!G.over&&G.cur===me};
}

/* ---------------- invariants (tests, fuzz): [] = fine ---------------- */
function check(G){
  var err=[], o=G.o, s, i, p, cf, v, pc=[0,0], tot;
  if(G.v!==VER) err.push("save version");
  if(G.n!==2||!G.players||G.players.length!==2) err.push("player count");
  v=versionOf(o.version); if(!v){ err.push("version"); return err; }
  cf=cfgOf(G);
  if(G.W!==cf.W||G.N!==cf.N||G.men!==cf.men) err.push("board size");
  if(!Array.isArray(G.b)||G.b.length!==cf.N){ err.push("board length"); return err; }
  for(i=0;i<G.b.length;i++){
    p=G.b[i];
    if(typeof p!=="number"||p!==Math.floor(p)||p<0||p>4){ err.push("cell "+i+" holds "+p); continue; }
    if(p){ pc[(p-1)&1]++; if(p<3&&cf.promo[(p-1)&1][i]) err.push("a man stands on its own crowning row at "+i); }
  }
  if(!Array.isArray(G.col)||G.col.length!==2||G.col[0]+G.col[1]!==1) err.push("colours "+JSON.stringify(G.col));
  if(!Array.isArray(G.lost)||G.lost.length!==2) err.push("lost");
  else for(s=0;s<2;s++){ if(pc[s]+G.lost[s]!==cf.men) err.push("colour "+s+" has "+pc[s]+" pieces and lost "+G.lost[s]+" of "+cf.men); if(pc[s]>cf.men) err.push("too many pieces of colour "+s); }
  if(G.mv.length!==G.ply) err.push("move list "+G.mv.length+" vs ply "+G.ply);
  if(!Array.isArray(G.dc)||G.dc.length!==5) err.push("draw counters");
  if(WHYS.indexOf(G.why)<0) err.push("bad why "+G.why);
  if(G.ply>CAP) err.push("past the move cap");
  if(G.over){
    if(G.winner!==-1&&G.winner!==0&&G.winner!==1) err.push("bad winner "+G.winner);
    if(!G.why) err.push("over without a reason");
    if(G.winner>=0&&G.why!=="captured"&&G.why!=="blocked") err.push("a win by "+G.why);
    if(G.winner<0&&(G.why==="captured"||G.why==="blocked")) err.push("a draw by "+G.why);
    if(G.why==="captured"){ var lc=G.col[1-G.winner]; if(pc[lc]!==0) err.push("captured but the loser has pieces"); }
    if(G.why==="blocked"){ var lc2=G.col[1-G.winner]; if(pc[lc2]===0) err.push("blocked but the loser has no pieces"); }
    if(G.why==="repeat"&&cf.reps===0) err.push("repeat draw with the rule off");
    if(G.why==="moves40"&&cf.fam!==1) err.push("40-move draw without the English counter");
    if((G.why==="kings"||G.why==="lone"||G.why==="road"||G.why==="balance")&&cf.fam!==2) err.push("a Russian counter draw without the counter");
  } else {
    if(G.cur!==0&&G.cur!==1) err.push("bad cur");
    else {
      if(genPaths(cf,G.b,G.col[G.cur]).length===0) err.push("the turn rests on seat "+G.cur+" who cannot move");
      var k, key; for(key in G.seen) if(G.seen[key]<1||(cf.reps&&G.seen[key]>=cf.reps)) err.push("repeat count "+G.seen[key]);
    }
    if(G.ply>=CAP) err.push("running at the move cap");
    if(cf.fam===1&&G.dc[0]>=80) err.push("the 40-move counter is full but the game goes on");
  }
  for(s=0;s<2;s++){ var q=G.players[s]; if(!q||typeof q.name!=="string") err.push("player "+s); }
  if(!G.over&&G.log&&G.log.length>60) err.push("log length");
  tot=0; return err;
}

/* ---------------- test helper: set the board from an array of N codes; the move list and the counters restart ----------------
   x = {cur: the seat to move}; the pieces lost follow from the board (men - pieces) */
function _setBoard(G,b,x){
  x=x||{}; var cf=cfgOf(G), i, pc=[0,0], p;
  if(!Array.isArray(b)||b.length!==cf.N) throw new Error("board needs "+cf.N+" cells");
  for(i=0;i<b.length;i++){ p=b[i]; if(p!==0&&p!==1&&p!==2&&p!==3&&p!==4) throw new Error("bad cell"); if(p) pc[(p-1)&1]++; }
  G.b=b.slice(); G.lost=[Math.max(0,cf.men-pc[0]),Math.max(0,cf.men-pc[1])];
  if(x.cur!=null) G.cur=x.cur;
  G.over=false; G.winner=-1; G.why="";
  G.mv=[]; G.ply=0; G.last=null; G.dc=[0,0,-1,0,-1]; dsetup(cf,G.dc,typed(G.b)); G.seen={}; G.seen[posKey(G.b,G.col[G.cur])]=1;
  return G;
}

CK.Engine={VER:VER,MINP:MINP,MAXP:MAXP,CAP:CAP,WHYS:WHYS,
  VERSIONS:VERSIONS,HOUSE:HOUSE,HDESC:HDESC,houseFor:houseFor,houseRows:houseRows,
  defaultOpts:defaultOpts,mergeOpts:mergeOpts,versionOf:versionOf,versionOpts:versionOpts,normalize:normalize,maxPlayers:maxPlayers,describe:describe,
  newGame:newGame,legal:legal,legalPaths:legalPaths,apply:apply,need:needList,turnOf:turnOf,defaultMove:defaultMove,firstPlayer:firstPlayer,standings:standings,snapshot:snapshot,check:check,
  moveInfo:moveInfo,moveText:moveText,movable:movable,nextSquares:nextSquares,colorNames:colorNames,geometry:geometry,sqName:sqName,sqNum:sqNum,sqFromName:sqFromName,
  cfgFor:cfgFor,cfgOf:cfgOf,geoFor:geoFor,startBoard:startBoard,gen:gen,genPaths:genPaths,play:play,newRes:newRes,dstep:dstep,countsOf:countsOf,posKey:posKey,isJump:isJump,
  pieceCounts:pieceCounts,clone:clone,_setBoard:_setBoard,_rnd:rnd};
if(typeof module!=="undefined"&&module.exports) module.exports=CK.Engine;
/* browsers: bring in the brain right after this file (the page and the Party pages all load engine.js); a failed load = computers still play (defaultMove) */
if(typeof document!=="undefined"&&document.currentScript&&document.currentScript.src&&document.readyState==="loading"&&!CK.Brain){
  try{ document.write('<script src="'+document.currentScript.src.replace(/engine\.js(\?.*)?$/,"brain.js")+'"><\/script>'); }catch(e){}
}
})(typeof window!=="undefined"?window:globalThis);
