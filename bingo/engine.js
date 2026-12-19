/* BINGO - pure rules engine (no DOM). Node: module.exports = Bingo.Engine; browser: window.Bingo.Engine.
   Rules: BG_audit/games/bingo/RULES.md (researched 2026-12-18; source keys WA WB WC PRS EM MC AG WH90 BR WH75 HMC RB are listed there). Bingo is a folk and commercial game with no single rule sheet:
   the sheets agree on the cards and the call and differ on the claim procedure, so every disagreement is a House row (HOUSE below).
   Versions (both documented completely in RULES.md):
     us75  75-ball American Bingo: a 5x5 card, columns B 1-15, I 16-30, N 31-45 (the centre is a FREE space), G 46-60, O 61-75; the default pattern is any line (row, column or either diagonal).
     uk90  90-ball British Bingo: tickets of 3 rows x 9 columns, 5 numbers a row (15 a ticket), columns 1-9, 10-19 ... 80-90, tickets come in strips of six that hold every number once; three prizes on the
           same sequence of calls: one line, two lines (on one ticket), full house (a House row may add four corners first, or play the full house alone).
   One caller's sequence for the whole table: the bag is shuffled at the start of a round (G.bag, top = last) and every ball comes out of it. Every seat has 1 to 4 cards (uk90: 1 to 6 tickets) and daubs (marks)
   the called numbers ITSELF: a human may daub a wrong number or miss a call. A claim "Bingo!" is checked against the numbers actually CALLED (G.cs), never against the daubs (RULES.md D1).
   State G is plain JSON (saves + Party); G.v is the save-shape version; the RNG state is G.rs (mulberry32): the cards, every strip and every bag order come from it, so a seed plus the move list replays a whole
   game and JSON.stringify(G) and back continues with the same next ball.
   G.M = the highest number (75 | 90); G.cards[s][k] = card k of seat s: 25 numbers (us75: index = row*5 + column; 0 = the free space) or 27 squares (uk90: index = row*9 + column; 0 = a blank);
   G.db[s][k] = that card's daubs (0 | 1 per square; the free space is 1 from the start; a blank square is never daubed); G.bag = the balls still to come (top = last; NEVER in a snapshot);
   G.calls = the numbers called so far, in order; G.cs[n] = 1 when n was called (derived, kept for speed); G.round, G.ph = "play" | "between" | "over";
   G.stages = the pattern keys of this round (us75: one; uk90: line, two, house ...), G.sg = the stage being played, G.pat = G.stages[G.sg];
   G.cw = the CLAIM WINDOW: null, or {at, win:[{s,card}]} once a valid claim was made on call number `at` (House ties "all": it stays open until the host sends {t:"close"} so that every valid claim on the same
   call wins; "first" closes it at once); G.pen[s] = the number of calls (G.calls.length) at which seat s may claim again (a false claim); G.pts[s], G.wins[s] = points and stages won, G.stamp[s] = who got there first,
   G.hist = every stage won {round,stage,pat,win:[{s,card}],at,pts}; G.rd = the last round's result {round,why,win,stages,calls} (public once the round is over); G.seq = moves applied.
   Moves (apply(G, m) -> {ok, msg, ev}; anything odd, stray fields included, is refused and changes nothing; s = -1 is the host / the table):
     {t:"call", s[, n]}          draw the next ball (any seat or the host). n (optional) = the number of balls the sender has seen: a stale or repeated call is refused (idempotent). Refused while a claim window
                                 is open and when the bag is empty.
     {t:"daub", s, card, cell}   mark a numbered square (a called OR an uncalled number: allowed always, harmless). Refused on the free space, a blank, and a square already daubed.
     {t:"claim", s, card}        "Bingo!" on that card: a valid claim joins the claim window; an invalid one is a FALSE CLAIM (the House penalty); one after the round ended is refused; a claim that was
                                 complete before the last call is "late" only in House late:"last" (then claim{ok:false,why:"late"}, no penalty).
     {t:"close", s:-1}           the host closes the claim window (the winners are decided), or - the bag empty and nobody claimed - ends the round with no winner.
     {t:"deal", s}               between rounds (any seat or the host): the next round starts.
   Events (in order, for a page or a Party TV; every number is public the moment it is called; the cards are NOT in any event except a WON card, which the caller reads out): deal {round,stages,pat,per,M},
     call {n,letter,count,left}, daub {s,card,cell,n,ok,auto?} (ok = the number had been called), claim {s,card,ok,why?,pat} (why: "pattern" | "late"), falseclaim {s,card,pen} (pen = calls until it may claim again),
     win {s,card,pat,stage,pts,nums}, stageover {round,stage,pat,win,pts,next}, roundover {round,why,win,stages,calls}, over {winner,winners,places:[{s,place,score}]}, turn {s:-1,ph}.
     The last event of a running game is a turn; a finished game ends with exactly one over.
   Hidden information: the ONLY hidden things are the other seats' cards and daubs, the order of the bag and the RNG. snapshot(G, seat) holds that seat's own cards and daubs and everyone's public facts (the called
   numbers, the claim window's seats, the lock-outs, the scores). Seat -1 = the TV sees no card.
   Party: need(G) = [-1] (the host acts: call / close / deal); every seat may daub and claim at any time; a quiet seat plays defaultMove(G, s) (a flawless daub-and-claim for a seat with no skill; a computer seat asks
   Brain.decide when brain.js is loaded); defaultMove(G, -1) is the host's next move; everything needed to resume a game is in G. */
(function(g){
"use strict";
var BG=g.Bingo=g.Bingo||{};
var VER=1, MINP=2, MAXP=8, LETTERS="BINGO";
var VERS=["us75","uk90"], PATS=["line","corners","blackout","x","t","frame","stamp","z"], MIX=["line","corners","x","frame","blackout"];
var UKST=["lines","house","corners"], RANGES=["std","tens"], TIES=["all","first"], LATES=["ok","last"], PENS=[0,3,10,"round"], ROUNDS=[1,3,5,10], WHYS=["","win","empty"], GWHYS=["","rounds","empty"];
var ROUNDPEN=1000000000;
function hasOwn(o,k){ return Object.prototype.hasOwnProperty.call(o,k); }

/* ---------------- RNG (mulberry32, state in G.rs) ---------------- */
function rnd(G){ var t=(G.rs=(G.rs+0x6D2B79F5)>>>0); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }
function rint(G,n){ return Math.floor(rnd(G)*n); }
function shuffle(G,a){ for(var i=a.length-1;i>0;i--){ var j=Math.floor(rnd(G)*(i+1)), t=a[i]; a[i]=a[j]; a[j]=t; } return a; }

/* ---------------- patterns: masks over the squares of a card ---------------- */
function buildMasks(){
  var m={}, r, c, a, L=[];
  for(r=0;r<5;r++){ a=[]; for(c=0;c<5;c++) a.push(r*5+c); L.push(a); }
  for(c=0;c<5;c++){ a=[]; for(r=0;r<5;r++) a.push(r*5+c); L.push(a); }
  L.push([0,6,12,18,24]); L.push([4,8,12,16,20]);
  m.line=L;
  m.corners=[[0,4,20,24]];
  a=[]; for(r=0;r<25;r++) a.push(r); m.blackout=[a];
  m.x=[[0,4,6,8,12,16,18,20,24]];
  m.t=[[0,1,2,3,4,7,12,17,22]];
  m.frame=[[0,1,2,3,4,5,9,10,14,15,19,20,21,22,23,24]];
  m.stamp=[[3,4,8,9]];
  m.z=[[0,1,2,3,4,8,12,16,20,21,22,23,24]];
  return m;
}
var M75=buildMasks();
var PNAME={line:"Any line",corners:"Four corners",blackout:"Blackout",x:"Letter X",t:"Letter T",frame:"Picture frame",stamp:"Postage stamp",z:"Letter Z",two:"Two lines",house:"Full house",mix:"A different pattern each game"};
var PDESC={line:"A row, a column or either diagonal.",corners:"The four corner squares.",blackout:"Every square on the card.",x:"Both diagonals.",t:"The top row and the middle column.",
  frame:"The sixteen squares round the edge.",stamp:"The 2x2 block in the top right corner.",z:"The top row, the bottom row and the diagonal between them.",
  two:"Every number of two rows of one ticket.",house:"All fifteen numbers of one ticket."};
/* the masks of a ticket depend on where its numbers sit */
function ticketMasks(pat,card){
  var rows=[[],[],[]], r, c, i, a, b;
  for(r=0;r<3;r++) for(c=0;c<9;c++){ i=r*9+c; if(card[i]>0) rows[r].push(i); }
  if(pat==="line") return rows;
  if(pat==="two") return [rows[0].concat(rows[1]),rows[0].concat(rows[2]),rows[1].concat(rows[2])];
  if(pat==="house") return [rows[0].concat(rows[1],rows[2])];
  if(pat==="corners"){ a=rows[0]; b=rows[2]; return [[a[0],a[a.length-1],b[0],b[b.length-1]]]; }
  return [];
}
function masksOf(o,pat,card){ return o.version==="uk90"?ticketMasks(pat,card):(M75[pat]||M75.line); }
/* marks: 1 per square that counts as called (the free space and blanks count: no mask holds a blank); skip = a number to treat as not called (the "last number" rule) */
function marksOf(card,cs,skip){ var mk=new Array(card.length), i, v; for(i=0;i<card.length;i++){ v=card[i]; mk[i]=v===0?1:((v!==skip&&cs[v])?1:0); } return mk; }
function doneIn(masks,mk){ var m, i, ok; for(m=0;m<masks.length;m++){ ok=true; for(i=0;i<masks[m].length;i++) if(!mk[masks[m][i]]){ ok=false; break; } if(ok) return true; } return false; }
function leftIn(masks,mk){ var m, i, c, best=99; for(m=0;m<masks.length;m++){ c=0; for(i=0;i<masks[m].length;i++) if(!mk[masks[m][i]]) c++; if(c<best) best=c; } return best===99?0:best; }
/* the pure checks (a page or a brain passes its own marks: called flags for the rule, its daubs for its belief) */
function patternDone(o,pat,card,mk){ return doneIn(masksOf(o,pat,card),mk); }
function patternLeft(o,pat,card,mk){ return leftIn(masksOf(o,pat,card),mk); }
function patternCells(o,pat,card){ var ms=masksOf(o,pat,card), seen={}, out=[], m, i; for(m=0;m<ms.length;m++) for(i=0;i<ms[m].length;i++) if(!seen[ms[m][i]]){ seen[ms[m][i]]=1; out.push(ms[m][i]); } return out.sort(function(a,b){ return a-b; }); }
function patternName(key){ return PNAME[key]||key; }
function pointsOf(o,pat){ if(o.version!=="uk90") return 1; return pat==="house"?3:pat==="two"?2:1; }
function patternFor(o,round){ return o.pattern==="mix"?MIX[(round-1)%MIX.length]:o.pattern; }
function stageList(o,round){
  if(o.version==="uk90") return o.stages==="house"?["house"]:o.stages==="corners"?["corners","line","two","house"]:["line","two","house"];
  return [patternFor(o,round||1)];
}
function maxNum(o){ return o.version==="uk90"?90:75; }
function letterOf(n,o){ return (o&&o.version==="uk90")?"":LETTERS.charAt(Math.max(0,Math.min(4,Math.ceil(n/15)-1))); }
function labelOf(n,o){ var l=letterOf(n,o); return l?l+"-"+n:String(n); }
function colRanges(o){
  var a=[], c;
  if(o.ranges==="tens") for(c=0;c<9;c++) a.push([c*10+1,c*10+10]);
  else for(c=0;c<9;c++) a.push([c===0?1:c*10,c===8?90:c*10+9]);
  return a;
}
/* the column of a number on a card: us75 0..4, uk90 0..8 */
function colOf(o,n){
  if(o.version!=="uk90") return Math.ceil(n/15)-1;
  var rg=colRanges(o), c; for(c=0;c<9;c++) if(n>=rg[c][0]&&n<=rg[c][1]) return c;
  return -1;
}

/* ---------------- cards: 75-ball card, 90-ball strip ---------------- */
function genCard75(G){
  var o=G.o, card=new Array(25), c, r, pool, k;
  for(c=0;c<5;c++){
    pool=[]; for(k=1;k<=15;k++) pool.push(c*15+k);
    shuffle(G,pool);
    for(r=0;r<5;r++) card[r*5+c]=(c===2&&r===2&&o.free==="on")?0:pool.pop();
  }
  return card;
}
var VECS=null;
function vecs(){
  if(VECS) return VECS;
  var out=[], v=[0,0,0,0,0,0,0,0,0];
  (function rec(i,sum){ if(i===9){ if(sum===6) out.push(v.slice()); return; } for(var x=0;x<=2&&sum+x<=6;x++){ v[i]=x; rec(i+1,sum+x); } v[i]=0; })(0,0);
  VECS=out; return out;
}
/* the rows of one ticket: a 3x9 matrix of 0/1 with the column sums cnt[c] (1..3) and every row sum 5; null when the greedy fill fails (the caller retries) */
function rowsFor(G,cnt){
  var cap=[5,5,5], M=[[],[],[]], cols=[], c, i, r, ro;
  for(c=0;c<9;c++){ cols.push(c); M[0][c]=0; M[1][c]=0; M[2][c]=0; }
  shuffle(G,cols);
  for(i=0;i<9;i++){
    c=cols[i]; ro=[0,1,2]; shuffle(G,ro);
    ro.sort(function(a,b){ return cap[b]-cap[a]; });
    for(r=0;r<cnt[c];r++){ if(cap[ro[r]]<=0) return null; M[ro[r]][c]=1; cap[ro[r]]--; }
  }
  if(cap[0]||cap[1]||cap[2]) return null;
  return M;
}
/* a strip of six tickets: every number 1..90 exactly once, 5 numbers a row, 1 to 3 a column of a ticket, ascending down a column */
function genStrip(G){
  var rg=colRanges(G.o), V=vecs(), R=[], pick=[], c, t, tries, left;
  for(c=0;c<9;c++) R.push(rg[c][1]-rg[c][0]+1-6);
  function dfs(t0){
    if(t0===6) return true;
    var start=rint(G,V.length), k, v, ok, c2, lf=5-t0;
    for(k=0;k<V.length;k++){
      v=V[(start+k)%V.length]; ok=true;
      for(c2=0;c2<9;c2++){ var rem=R[c2]-v[c2]; if(rem<0||rem>2*lf){ ok=false; break; } }
      if(!ok) continue;
      for(c2=0;c2<9;c2++) R[c2]-=v[c2];
      pick[t0]=v;
      if(dfs(t0+1)) return true;
      for(c2=0;c2<9;c2++) R[c2]+=v[c2];
    }
    return false;
  }
  if(!dfs(0)) throw new Error("no strip");
  var tk=[], cnt=[], mat=[];
  for(t=0;t<6;t++){
    cnt[t]=[]; for(c=0;c<9;c++) cnt[t][c]=1+pick[t][c];
    mat[t]=null; for(tries=0;tries<200&&!mat[t];tries++) mat[t]=rowsFor(G,cnt[t]);
    if(!mat[t]) throw new Error("no ticket");
    tk[t]=new Array(27); for(c=0;c<27;c++) tk[t][c]=0;
  }
  for(c=0;c<9;c++){
    var pool=[], n; for(n=rg[c][0];n<=rg[c][1];n++) pool.push(n);
    shuffle(G,pool);
    for(t=0;t<6;t++){
      var mine=[], r; for(r=0;r<cnt[t][c];r++) mine.push(pool.pop());
      mine.sort(function(a,b){ return a-b; });
      var j=0; for(r=0;r<3;r++) if(mat[t][r][c]) tk[t][r*9+c]=mine[j++];
    }
  }
  return shuffle(G,tk);                                              // the order of the six tickets is random too: every ticket then holds every number with the same chance
}
/* why a card is not valid for this Version ("" = fine); used by check() and the tests */
function cardErr(o,card){
  var i, c, r, seen={}, v, cnt, rg;
  if(!Array.isArray(card)) return "not an array";
  if(o.version==="uk90"){
    if(card.length!==27) return "ticket length "+card.length;
    rg=colRanges(o);
    for(r=0;r<3;r++){ cnt=0; for(c=0;c<9;c++){ v=card[r*9+c]; if(v!==0){ cnt++; if(!(v>=rg[c][0]&&v<=rg[c][1]&&v===Math.floor(v))) return "number "+v+" in column "+c; if(seen[v]) return "twice "+v; seen[v]=1; } } if(cnt!==5) return "row "+r+" has "+cnt; }
    for(c=0;c<9;c++){ cnt=0; var prev=0; for(r=0;r<3;r++){ v=card[r*9+c]; if(v!==0){ cnt++; if(v<=prev) return "column "+c+" not ascending"; prev=v; } } if(cnt<1||cnt>3) return "column "+c+" has "+cnt; }
    return "";
  }
  if(card.length!==25) return "card length "+card.length;
  for(c=0;c<5;c++) for(r=0;r<5;r++){
    v=card[r*5+c];
    if(c===2&&r===2&&o.free==="on"){ if(v!==0) return "the centre is not free"; continue; }
    if(!(typeof v==="number"&&v===Math.floor(v)&&v>=c*15+1&&v<=c*15+15)) return "number "+v+" in column "+c;
    if(seen[v]) return "twice "+v; seen[v]=1;
  }
  return "";
}
function freshDaubs(o,card){ var d=new Array(card.length), i; for(i=0;i<card.length;i++) d[i]=(o.version!=="uk90"&&card[i]===0)?1:0; return d; }

/* ---------------- options / versions ---------------- */
function defaultOpts(){
  return {
    version:"us75",
    per:1,             // cards (tickets) per player: 1 | 2 | 3 | 4 (uk90 up to 6: a full strip) [EM WA WB]
    auto:"off",        // off [the game is about attention] | on = the engine daubs every called number for the HUMAN seats (House; online rooms do: WH90)
    free:"on",         // us75: the centre square is free [all] | off = it holds a number
    pattern:"line",    // us75: line [WA PRS MC EM] | corners [WA] | blackout [WA PRS] | x | t | frame [PRS] | stamp [WA] | z [PRS] | mix = a different one each game (House)
    stages:"lines",    // uk90: lines = line, two lines, full house [WB WH90 BR] | house = full house only [WB: National Bingo Game] | corners = four corners first [WB]
    ranges:"std",      // uk90: columns 1-9, 10-19 ... 80-90 [WB WC BR] | tens = 1-10, 11-20 ... 81-90 [WH90]
    ties:"all",        // all = every valid claim on the same call wins [EM AG] | first = the first valid claim wins at once [MC]
    late:"ok",         // ok = a claim is valid while the pattern is complete [AG 1.1.10] | last = the last number called must complete it [WB BR]
    penalty:3,         // a false claim: the seat may not claim for this many calls (House); 0 = nothing [AG] | 10 | "round" = out of the claims for this round [MC]
    rounds:1,          // games in the series: 1 | 3 | 5 | 10 [WA]
    fresh:false        // false = the same cards all series, the markers are cleared [WA] | true = new cards every game (House)
  };
}
function mergeOpts(o){ var d=defaultOpts(), k; for(k in (o||{})) if(o[k]!==undefined&&hasOwn(d,k)&&hasOwn(o,k)) d[k]=o[k]; return d; }
var VERSIONS=[
  {id:"us75",name:"75-ball Bingo",tag:"B-I-N-G-O · 5x5 card · free centre · a line wins",
    desc:"Every card is a 5x5 grid under the letters B I N G O: B has numbers 1-15, I 16-30, N 31-45, G 46-60, O 61-75, with a FREE square in the middle. The caller draws numbered balls one at a time and everybody marks the number on their own card with a dauber. The first player to fill a whole row, column or diagonal shouts \"Bingo!\"; the caller checks it against the numbers really called. Call it too early and you lose the right to claim for a few calls. Other patterns (four corners, a letter X or T, the picture frame, blackout) are set in the rules.",
    opts:{},lock:["stages","ranges"]},
  {id:"uk90",name:"90-ball Bingo",tag:"British bingo · tickets of 3 rows · line, two lines, full house",
    desc:"British bingo (housie): a ticket has 3 rows and 9 columns with five numbers in each row (15 in all) from 1 to 90; six tickets make a strip that holds every number once. Three prizes are played one after the other on the same calls: the first player to complete one row shouts for a LINE, then the first to complete two rows of one ticket wins TWO LINES, and the first to complete all 15 numbers of a ticket wins the FULL HOUSE. Claim as soon as a pattern is complete.",
    opts:{},lock:["free","pattern"]}
];
/* [key, label, type, choices, house (1 = tag "House"), versions it applies to (null = all), minimum players, needs (a key that must be on), tag text] */
var HOUSE=[
  ["per","Cards each","choice",[[1,"1 card (standard)"],[2,"2 cards"],[3,"3 cards"],[4,"4 cards"]],0,["us75"],0,null,"Published"],
  ["per","Tickets each","choice",[[1,"1 ticket (standard)"],[2,"2 tickets"],[3,"3 tickets"],[4,"4 tickets"],[5,"5 tickets"],[6,"A full strip of 6"]],0,["uk90"],0,null,"Published"],
  ["auto","Daubing","choice",[["off","You mark your own numbers (standard)"],["on","Auto-daub: the game marks the called numbers for the players"]],1,null,0,null,"House (for young players)"],
  ["free","Centre square","choice",[["on","Free space (standard)"],["off","The centre holds a number"]],0,["us75"],0,null,"Published variant"],
  ["pattern","Pattern to win","choice",[["line","Any line: a row, a column or a diagonal (standard)"],["corners","Four corners"],["x","Letter X"],["t","Letter T"],["frame","Picture frame"],["stamp","Postage stamp"],["z","Letter Z"],["blackout","Blackout: the whole card"],["mix","A different pattern each game"]],0,["us75"],0,null,"Published patterns"],
  ["stages","Prizes","choice",[["lines","Line, two lines, full house (standard)"],["house","Full house only"],["corners","Four corners, then line, two lines, full house"]],0,["uk90"],0,null,"Published variants"],
  ["ranges","Ticket columns","choice",[["std","1-9, 10-19 ... 80-90 (standard)"],["tens","1-10, 11-20 ... 81-90"]],0,["uk90"],0,null,"Published variants"],
  ["ties","When two players call Bingo on the same number","choice",[["all","They both win (standard)"],["first","The first claim wins"]],0,null,0,null,"Published"],
  ["late","Claiming late","choice",[["ok","A complete card can be claimed later (standard)"],["last","The last number called must finish the pattern"]],0,null,0,null,"Published variants"],
  ["penalty","A false Bingo","choice",[[3,"No claims for 3 calls"],[0,"Nothing happens"],[10,"No claims for 10 calls"],["round","No more claims this game"]],1,null,0,null,"House"],
  ["rounds","Games in a series","choice",[[1,"One game"],[3,"3 games"],[5,"5 games"],[10,"10 games"]],0,null,0,null,"Published"],
  ["fresh","New cards for every game","bool",null,1,null,0,null,"House"]
];
var HDESC={
  per:"Wikipedia and East Meadow: players often play several cards; more cards give more chances and more to keep track of. In 90-ball a full strip of six tickets holds every number once (Wikipedia, Bingo Rental).",
  auto:"William Hill (online rooms): daubing is automatic by default. House: the game marks every called number on the human players' cards; the computers keep their own skill.",
  free:"Every source gives the 75-ball card a free centre square; without it the centre holds a number of the N column.",
  pattern:"Pressman: a line, the whole card, the outer border, a T or a Z. Wikipedia: four corners, the postage stamp (the 2x2 block in the top right corner), blackout. The letter X is both diagonals.",
  stages:"Wikipedia: in the UK a line game is usually followed directly by two lines and a full house, or only a full house (the National Bingo Game); some halls start with four corners.",
  ranges:"Wikipedia and Bingo Rental: the first column holds 1-9, the second 10-19 ... the last 80-90. William Hill: 1-10, 11-20 ... 81-90.",
  ties:"East Meadow and the Alberta rules: everyone who calls Bingo on the same number wins. The Mason County office game gives it to the first claim.",
  late:"Alberta (AGLC): a player may declare a pattern completed on an earlier call. Wikipedia (British) and Bingo Rental: the last number called must be in the winning pattern, and you must shout before the next number.",
  penalty:"The sources only say a false claim is not a win and the game goes on (Alberta: it is re-opened); a hall may disqualify the player (Mason County). House: a short lock-out so that claiming on every call costs something.",
  rounds:"Wikipedia: after a win the players clear their markers and play again, usually for a different pattern.",
  fresh:"Halls use the same cards for a session and clear the markers. House: every game gets new cards."
};
function versionOf(id){ for(var i=0;i<VERSIONS.length;i++) if(VERSIONS[i].id===id) return VERSIONS[i]; return null; }
function versionOpts(id,extra){
  var v=versionOf(id)||VERSIONS[0], o={version:v.id}, k;
  for(k in v.opts) o[k]=v.opts[k];
  for(k in (extra||{})) if(k!=="version") o[k]=extra[k];
  return normalize(mergeOpts(o));
}
function houseFor(h,version,n,o){
  if(h[5]&&h[5].indexOf(version)<0) return false;
  if(h[6]&&n&&n<h[6]) return false;
  if(h[7]&&o&&!o[h[7]]) return false;
  return true;
}
function houseRows(version,n,o){ var out=[]; HOUSE.forEach(function(h){ if(houseFor(h,version,n,o)) out.push(h); }); return out; }
function maxPlayers(){ return MAXP; }
function maxPer(o){ return o&&o.version==="uk90"?6:4; }
/* makes every combination of options legal */
function normalize(o,n){
  var v=versionOf(o.version); if(!v){ o.version="us75"; v=VERSIONS[0]; }
  var d=defaultOpts();
  var pr=+o.per; o.per=(pr===Math.floor(pr)&&pr>=1&&pr<=maxPer(o))?pr:(pr>maxPer(o)&&pr<=6?maxPer(o):1);
  if(o.auto!=="on") o.auto="off";
  if(o.free!=="off") o.free="on";
  if(PATS.indexOf(o.pattern)<0&&o.pattern!=="mix") o.pattern="line";
  if(UKST.indexOf(o.stages)<0) o.stages="lines";
  if(RANGES.indexOf(o.ranges)<0) o.ranges="std";
  if(TIES.indexOf(o.ties)<0) o.ties="all";
  if(LATES.indexOf(o.late)<0) o.late="ok";
  if(PENS.indexOf(o.penalty)<0) o.penalty=3;
  if(ROUNDS.indexOf(o.rounds)<0) o.rounds=1;
  o.fresh=o.fresh===true;
  (v.lock||[]).forEach(function(key){ o[key]=d[key]; });
  return o;
}
function describe(o,n){
  var v=versionOf(o.version)||VERSIONS[0], s=v.name;
  if(o.version==="uk90"){ s+=", "+(o.stages==="house"?"full house only":o.stages==="corners"?"four corners, line, two lines, full house":"line, two lines, full house"); if(o.ranges==="tens") s+=", columns of ten"; }
  else { s+=", "+(o.pattern==="mix"?"a different pattern each game":patternName(o.pattern).toLowerCase()); if(o.free==="off") s+=", no free space"; }
  if(o.per>1) s+=", "+o.per+(o.version==="uk90"?" tickets":" cards")+" each";
  if(o.auto==="on") s+=", auto-daub";
  if(o.ties==="first") s+=", the first claim wins";
  if(o.late==="last") s+=", claim on the winning number";
  s+=", "+(o.penalty==="round"?"a false Bingo ends your claims":o.penalty===0?"no penalty for a false Bingo":"a false Bingo costs "+o.penalty+" calls");
  if(o.rounds>1) s+=", "+o.rounds+" games";
  if(o.fresh) s+=", new cards each game";
  return s;
}

/* ---------------- helpers ---------------- */
function newStats(){ return {rounds:0,wins:0,daubs:0,wrong:0,claims:0,falses:0,lates:0,firsts:0}; }
function log(G,t,k,s){ G.log.push({t:t,k:k||"",s:s==null?-1:s,n:G.calls.length}); if(G.log.length>60) G.log.splice(0,G.log.length-60); }
function nm(G,s){ return s<0?"The caller":G.players[s].name; }
function fail(msg){ return {ok:false,msg:msg,ev:[]}; }
function seatOk(G,s){ return typeof s==="number"&&s===Math.floor(s)&&s>=0&&s<G.n&&!(s===0&&1/s<0); }
function hostOk(s){ return s===-1; }
function intIn(x,lo,hi){ return typeof x==="number"&&x===Math.floor(x)&&x>=lo&&x<=hi&&!(x===0&&1/x<0); }
function needList(G){ return G.over?[]:[-1]; }
function turnOf(G){ return G.over?-1:-1; }
function lastCall(G){ return G.calls.length?G.calls[G.calls.length-1]:0; }
function tkOf(G,s){ return G.players[s]; }
/* the verdict on a claim: {ok, why} why = "pattern" (not complete against the called list) | "late" (complete, but already complete before the last call: House late "last") */
function claimCheck(G,s,k){
  var card=G.cards[s][k], mk=marksOf(card,G.cs,0), masks=masksOf(G.o,G.pat,card);
  if(!doneIn(masks,mk)) return {ok:false,why:"pattern"};
  if(G.o.late==="last"&&G.calls.length){ if(doneIn(masks,marksOf(card,G.cs,lastCall(G)))) return {ok:false,why:"late"}; }
  return {ok:true,why:""};
}
/* squares of a card still to be called for the current pattern (by the called list: the truth) */
function cardLeft(G,s,k){ var card=G.cards[s][k]; return leftIn(masksOf(G.o,G.pat,card),marksOf(card,G.cs,0)); }
function seatLeft(G,s){ var best=99, k; for(k=0;k<G.cards[s].length;k++){ var l=cardLeft(G,s,k); if(l<best) best=l; } return best===99?0:best; }
function clone(G){ return JSON.parse(JSON.stringify(G)); }

/* ---------------- a round ---------------- */
function dealCards(G){
  var o=G.o, s, k, n=G.n;
  G.cards=[]; G.db=[];
  for(s=0;s<n;s++){
    var mine=[];
    if(o.version==="uk90"){ var strip=genStrip(G); for(k=0;k<o.per;k++) mine.push(strip[k]); }
    else for(k=0;k<o.per;k++) mine.push(genCard75(G));
    G.cards.push(mine); G.db.push(mine.map(function(c){ return freshDaubs(o,c); }));
  }
}
function startRound(G,ev){
  var o=G.o, s, k, i, bag=[];
  G.round++; G.rd=null; G.rstg=[]; delete G.aside;
  if(G.round===1||o.fresh||!G.cards||!G.cards.length) dealCards(G);
  else { G.db=G.cards.map(function(a){ return a.map(function(c){ return freshDaubs(o,c); }); }); }
  for(i=1;i<=G.M;i++) bag.push(i);
  G.bag=shuffle(G,bag); G.calls=[]; G.cs=[]; for(i=0;i<=G.M;i++) G.cs.push(0);
  G.stages=stageList(o,G.round); G.sg=0; G.pat=G.stages[0]; G.cw=null;
  G.pen=[]; for(s=0;s<G.n;s++) G.pen.push(0);
  G.ph="play";
  ev.push({k:"deal",round:G.round,stages:G.stages.slice(),pat:G.pat,per:o.per,M:G.M});
  if(!G.nolog) log(G,"Game "+G.round+": "+patternName(G.pat)+(G.stages.length>1?" ("+G.stages.map(patternName).join(", ")+")":"")+".","deal");
  ev.push({k:"turn",s:-1,ph:G.ph});
}
/* the standings: places 1..N, all different (points, stages won, who got there first, seat); rank = the shared place (equal points and wins share it) */
function standings(G){
  var rows=G.players.map(function(p,s){
    return {s:s,name:p.name,human:p.human,color:p.color,score:G.pts[s],wins:G.wins[s],rounds:p.st.rounds,stamp:G.stamp[s],falses:p.st.falses,
      left:(G.cards&&G.cards[s]&&G.calls&&G.pat)?seatLeft(G,s):0,win:G.over&&G.winners.indexOf(s)>=0,place:0,rank:0,tie:false};
  });
  rows.sort(function(a,b){
    if(a.score!==b.score) return b.score-a.score;
    if(a.wins!==b.wins) return b.wins-a.wins;
    if(a.stamp!==b.stamp) return a.stamp-b.stamp;
    return a.s-b.s;
  });
  rows.forEach(function(r,i){ r.place=i+1; });
  rows.forEach(function(r,i){ var j=i; while(j>0&&rows[j-1].score===r.score&&rows[j-1].wins===r.wins) j--; r.rank=j+1; });
  rows.forEach(function(r){ r.tie=rows.some(function(q){ return q!==r&&q.rank===r.rank; }); });
  return rows;
}
function finishRound(G,why,ev){
  var n=G.n, s, st=G.rstg, win=[], i, j;
  for(s=0;s<n;s++) G.players[s].st.rounds++;
  for(i=0;i<st.length;i++) for(j=0;j<st[i].win.length;j++) if(win.indexOf(st[i].win[j].s)<0) win.push(st[i].win[j].s);
  G.rd={round:G.round,why:why,win:win,stages:st.map(function(x){ return {stage:x.stage,pat:x.pat,at:x.at,pts:x.pts,win:x.win.map(function(w){ return {s:w.s,card:w.card,nums:w.nums.slice()}; })}; }),calls:G.calls.length};
  ev.push({k:"roundover",round:G.round,why:why,win:win.slice(),stages:G.rd.stages.map(function(x){ return {pat:x.pat,win:x.win.map(function(w){ return w.s; })}; }),calls:G.calls.length});
  if(!G.nolog) log(G,why==="win"?"Game "+G.round+" is over.":"Game "+G.round+" ends: all the numbers were called and nobody claimed.","roundover");
  if(G.round>=G.o.rounds){
    var sd=standings(G), top=sd[0];
    G.over=true; G.ph="over"; G.cw=null;
    if(top.score>0){ G.winners=sd.filter(function(r){ return r.score===top.score; }).map(function(r){ return r.s; }); G.winner=G.winners[0]; G.why="rounds"; }
    else { G.winners=[]; G.winner=-1; G.why="empty"; }
    ev.push({k:"over",winner:G.winner,winners:G.winners.slice(),places:sd.map(function(r){ return {s:r.s,place:r.place,score:r.score}; })});
    if(!G.nolog&&G.winners.length) log(G,G.winners.map(function(w){ return nm(G,w); }).join(" and ")+(G.winners.length===1?" wins":" win")+" the game.","win",G.winner);
  } else { G.ph="between"; ev.push({k:"turn",s:-1,ph:G.ph}); }
}
/* the claim window closes: the winners of the stage are decided */
function resolveWindow(G,ev){
  var w=G.cw.win, pat=G.pat, stg=G.sg, pts=pointsOf(G.o,pat), seats=[], i, s, rec=[];
  G.cw=null;
  for(i=0;i<w.length;i++){
    s=w[i].s; seats.push(s); G.pts[s]+=pts; G.wins[s]++; G.stamp[s]=++G.stampN; G.players[s].st.wins++; if(i===0) G.players[s].st.firsts++;
    var nums=G.cards[s][w[i].card].slice();
    rec.push({s:s,card:w[i].card,nums:nums});
    ev.push({k:"win",s:s,card:w[i].card,pat:pat,stage:stg,pts:pts,nums:nums});
  }
  G.hist.push({round:G.round,stage:stg,pat:pat,win:w.map(function(x){ return {s:x.s,card:x.card}; }),at:G.calls.length,pts:pts});
  G.rstg.push({stage:stg,pat:pat,at:G.calls.length,pts:pts,win:rec});
  var nx=stg+1<G.stages.length?G.stages[stg+1]:"";
  ev.push({k:"stageover",round:G.round,stage:stg,pat:pat,win:seats.slice(),pts:pts,next:nx});
  if(!G.nolog) log(G,seats.map(function(x){ return nm(G,x); }).join(" and ")+(seats.length>1?" win ":" wins ")+patternName(pat).toLowerCase()+".","win",seats[0]);
  if(nx){ G.sg++; G.pat=nx; ev.push({k:"turn",s:-1,ph:G.ph}); }
  else finishRound(G,"win",ev);
}

/* ---------------- a new game ---------------- */
/* players: [{name, human, skill, color}], 2..8 */
function newGame(opts,players,seed){
  var n=(players||[]).length; if(n<MINP||n>MAXP) throw new Error("Bingo is for 2 to 8 players.");
  var o=normalize(mergeOpts(opts),n), i;
  var G={v:VER,id:"bingo",o:o,n:n,rs:(seed==null?Math.floor(Math.random()*4294967296):seed)>>>0,M:maxNum(o),
    players:players.map(function(p,k){ return {name:String((p&&p.name)||("Player "+(k+1))),human:!!(p&&p.human),skill:(p&&p.skill)||null,color:(p&&p.color!=null)?String(p.color):null,st:newStats()}; }),
    cards:[],db:[],bag:[],calls:[],cs:[],round:0,ph:"play",stages:[],sg:0,pat:"line",cw:null,pen:[],pts:[],wins:[],stamp:[],stampN:0,hist:[],rstg:[],rd:null,seq:0,
    over:false,winner:-1,winners:[],why:"",log:[],ai:null};
  for(i=0;i<n;i++){ G.pts.push(0); G.wins.push(0); G.stamp.push(0); }
  startRound(G,[]);
  return G;
}
function firstPlayer(G){ return {rule:"none",mode:"none",show:"deal",rounds:[],winner:-1,first:-1,title:"The caller starts",result:{title:"Eyes down",sub:"the caller draws the first number"},why:"There is no first player: everybody plays on the caller's numbers.",version:G.o.version}; }

/* ---------------- legal moves ---------------- */
function legal(G,s){
  var L=[], k, i, c, v;
  if(!G||G.over) return L;
  if(s===-1){
    if(G.ph==="between") return [{t:"deal",s:-1}];
    if(G.ph!=="play") return L;
    if(G.cw) return [{t:"close",s:-1}];
    return G.bag.length?[{t:"call",s:-1}]:[{t:"close",s:-1}];
  }
  if(!seatOk(G,s)) return L;
  if(G.ph==="between") return [{t:"deal",s:s}];
  if(G.ph!=="play") return L;
  if(!G.cw&&G.bag.length) L.push({t:"call",s:s});
  for(k=0;k<G.cards[s].length;k++){
    c=G.cards[s][k];
    for(i=0;i<c.length;i++){ v=c[i]; if(v>0&&G.cs[v]&&!G.db[s][k][i]) L.push({t:"daub",s:s,card:k,cell:i}); }
  }
  if(!(G.pen[s]>G.calls.length)&&!(G.cw&&G.cw.win.some(function(w){ return w.s===s; })))
    for(k=0;k<G.cards[s].length;k++) L.push({t:"claim",s:s,card:k});
  return L;
}

/* ---------------- the move ---------------- */
var KEYS={call:{t:1,s:1,n:1},daub:{t:1,s:1,card:1,cell:1},claim:{t:1,s:1,card:1},close:{t:1,s:1},deal:{t:1,s:1}};
function apply(G,m){
  if(!G||typeof G!=="object"||G.v!==VER) return fail("No game.");
  if(G.over) return fail("The game is over.");
  if(!m||typeof m!=="object"||Array.isArray(m)) return fail("No move.");
  var t=m.t, key;
  if(typeof t!=="string"||!hasOwn(KEYS,t)) return fail("Unknown move.");
  for(key in m) if(!hasOwn(m,key)||!hasOwn(KEYS[t],key)) return fail("Unexpected '"+key+"' in the move.");
  var own=Object.getOwnPropertyNames(m), oi;
  for(oi=0;oi<own.length;oi++) if(!hasOwn(KEYS[t],own[oi])) return fail("Unexpected '"+own[oi]+"' in the move.");
  if(Object.getOwnPropertySymbols(m).length) return fail("Unexpected key in the move.");
  var s=m.s, ev=[], host=hostOk(s);
  if(!host&&!seatOk(G,s)) return fail("No such player.");
  if(t==="deal"){
    if(G.ph!=="between") return fail("The game is not between rounds.");
    startRound(G,ev); G.seq++;
    return {ok:true,ev:ev};
  }
  if(G.ph!=="play") return fail("The round is over: start the next one.");
  if(t==="close"){
    if(!host) return fail("Only the caller closes the claims.");
    if(G.cw){ resolveWindow(G,ev); G.seq++; if(!G.over&&G.ph==="play"&&ev[ev.length-1].k!=="turn") ev.push({k:"turn",s:-1,ph:G.ph}); return {ok:true,ev:ev}; }
    if(G.bag.length) return fail("Nothing to close: the numbers are still being called.");
    finishRound(G,"empty",ev); G.seq++;
    return {ok:true,ev:ev};
  }
  if(t==="call"){
    if(G.cw) return fail("The claims are open: close them first.");
    if(!G.bag.length) return fail("All the numbers have been called.");
    if(m.n!==undefined&&m.n!==G.calls.length) return fail("That call is stale.");
    var n=G.bag.pop(); G.calls.push(n); G.cs[n]=1; G.seq++;
    ev.push({k:"call",n:n,letter:letterOf(n,G.o),count:G.calls.length,left:G.bag.length});
    if(!G.nolog) log(G,"The caller calls "+labelOf(n,G.o)+".","call");
    if(G.o.auto==="on"){
      var q, kk, ii;
      for(q=0;q<G.n;q++) if(G.players[q].human) for(kk=0;kk<G.cards[q].length;kk++) for(ii=0;ii<G.cards[q][kk].length;ii++) if(G.cards[q][kk][ii]===n&&!G.db[q][kk][ii]){
        G.db[q][kk][ii]=1; G.players[q].st.daubs++; ev.push({k:"daub",s:q,card:kk,cell:ii,n:n,ok:true,auto:true});
      }
    }
    ev.push({k:"turn",s:-1,ph:G.ph});
    return {ok:true,ev:ev};
  }
  if(host) return fail("A seat number is needed.");
  var cards=G.cards[s], st=G.players[s].st;
  if(!intIn(m.card,0,cards.length-1)) return fail("No such card.");
  var k=m.card, card=cards[k];
  if(t==="daub"){
    if(!intIn(m.cell,0,card.length-1)) return fail("No such square.");
    var v=card[m.cell];
    if(v<=0) return fail(G.o.version==="uk90"?"That square is blank.":"The free space is already marked.");
    if(G.db[s][k][m.cell]) return fail("That square is already marked.");
    G.db[s][k][m.cell]=1; st.daubs++; G.seq++;
    var okc=!!G.cs[v]; if(!okc) st.wrong++;
    ev.push({k:"daub",s:s,card:k,cell:m.cell,n:v,ok:okc});
    ev.push({k:"turn",s:-1,ph:G.ph});
    return {ok:true,ev:ev};
  }
  /* claim */
  if(G.pen[s]>G.calls.length) return fail("You cannot claim for "+(G.pen[s]>=ROUNDPEN?"the rest of this game":(G.pen[s]-G.calls.length)+" more call"+((G.pen[s]-G.calls.length)===1?"":"s"))+".");
  if(G.cw&&G.cw.win.some(function(w){ return w.s===s; })) return fail("You have already claimed.");
  var r=claimCheck(G,s,k); st.claims++; G.seq++;
  if(r.ok){
    ev.push({k:"claim",s:s,card:k,ok:true,pat:G.pat});
    if(!G.nolog) log(G,nm(G,s)+" calls Bingo!","claim",s);
    if(!G.cw) G.cw={at:G.calls.length,win:[]};
    G.cw.win.push({s:s,card:k});
    if(G.o.ties==="first") resolveWindow(G,ev);
    if(!G.over&&(!ev.length||ev[ev.length-1].k!=="turn")) ev.push({k:"turn",s:-1,ph:G.ph});
    return {ok:true,ev:ev};
  }
  if(r.why==="late"){
    st.lates++;
    ev.push({k:"claim",s:s,card:k,ok:false,why:"late",pat:G.pat});
    if(!G.nolog) log(G,nm(G,s)+" is too late: the winning number was not the last one.","late",s);
  } else {
    st.falses++;
    var pen=G.o.penalty;
    G.pen[s]=pen==="round"?ROUNDPEN:G.calls.length+pen;
    ev.push({k:"claim",s:s,card:k,ok:false,why:"pattern",pat:G.pat});
    ev.push({k:"falseclaim",s:s,card:k,pen:pen==="round"?-1:pen});
    if(!G.nolog) log(G,nm(G,s)+" called Bingo too soon"+(pen===0?".":pen==="round"?": no more claims this game.":": no claims for "+pen+" calls."),"false",s);
  }
  ev.push({k:"turn",s:-1,ph:G.ph});
  return {ok:true,ev:ev};
}

/* ---------------- a sound plain move (a quiet or away seat, Auto-play) ----------------
   Host (s = -1 or null): the next move of the caller. A seat with a computer skill asks the Brain when brain.js is loaded (opt.plain forces the plain move); otherwise the plain move is flawless:
   daub the next called number, then claim a card that really is complete (never a false claim), else null (nothing to do now). Deterministic, never touches G.rs. */
function defaultMove(G,s,opt){
  if(s==null) s=-1;
  if(s===-1){ var H=legal(G,-1); return H.length?H[0]:null; }
  var L=legal(G,s); if(!L.length) return null;
  var p=G.players[s];
  if(!(opt&&opt.plain)&&BG.Brain&&BG.Brain.decide&&p&&(p.skill==="easy"||p.skill==="medium"||p.skill==="hard"||p.skill==="expert")){
    try{ var bm=BG.Brain.decide(G,s); if(bm===null) return null; if(bm&&L.some(function(q){ return q.t===bm.t&&q.card===bm.card&&q.cell===bm.cell; })) return bm; }catch(e){}
  }
  var i, k;
  for(i=0;i<L.length;i++) if(L[i].t==="daub") return L[i];
  for(i=0;i<L.length;i++) if(L[i].t==="claim"&&claimCheck(G,s,L[i].card).ok) return L[i];
  return null;
}

/* ---------------- snapshot (Party phones; seat -1 = the TV): public facts + that seat's own cards ---------------- */
function snapshot(G,seat){
  var me=(typeof seat==="number"&&seat===Math.floor(seat)&&seat>=0&&seat<G.n&&!(seat===0&&1/seat<0))?seat+0:-1;
  var sd=standings(G);
  sd.forEach(function(r){ if(r.s!==me) r.left=-1; });
  var mine=me>=0?G.cards[me].map(function(c){ return c.slice(); }):[], mdb=me>=0?G.db[me].map(function(d){ return d.slice(); }):[];
  return {v:G.v,id:"bingo",o:JSON.parse(JSON.stringify(G.o)),n:G.n,me:me,M:G.M,round:G.round,ph:G.ph,
    calls:G.calls.slice(),last:lastCall(G),count:G.calls.length,left:G.bag.length,
    stages:G.stages.slice(),sg:G.sg,pat:G.pat,pname:patternName(G.pat),
    cw:G.cw?{at:G.cw.at,seats:G.cw.win.map(function(w){ return w.s; })}:null,pen:G.pen.slice(),
    players:G.players.map(function(p,s){ return {s:s,name:p.name,human:p.human,color:p.color,skill:p.skill,nc:G.cards[s].length,pts:G.pts[s],wins:G.wins[s],locked:G.pen[s]>G.calls.length,st:JSON.parse(JSON.stringify(p.st))}; }),
    cards:mine,dbs:mdb,
    leftBy:me>=0?G.cards[me].map(function(c,k){ return cardLeft(G,me,k); }):[],
    need:needList(G),first:firstPlayer(G),hist:G.hist.map(function(h){ return JSON.parse(JSON.stringify(h)); }),rd:G.rd?JSON.parse(JSON.stringify(G.rd)):null,
    over:G.over,winner:G.winner,winners:G.winners.slice(),why:G.why,standings:sd,pts:G.pts.slice(),
    log:G.log.slice(-8).map(function(e){ return e.t; }),legal:me>=0?legal(G,me):[],canClaim:me>=0&&G.ph==="play"&&!(G.pen[me]>G.calls.length)&&!(G.cw&&G.cw.win.some(function(w){ return w.s===me; }))};
}

/* ---------------- invariants (tests, fuzz): [] = fine ---------------- */
function check(G){
  var err=[], o=G.o, s, k, i, n, uk;
  if(G.v!==VER) err.push("save version");
  if(!G.players||G.n!==G.players.length||G.n<MINP||G.n>MAXP) err.push("player count "+G.n);
  if(!versionOf(o.version)){ err.push("version"); return err; }
  uk=o.version==="uk90";
  if(G.M!==maxNum(o)) err.push("M "+G.M);
  if(!Array.isArray(G.cards)||G.cards.length!==G.n||!Array.isArray(G.db)||G.db.length!==G.n){ err.push("cards"); return err; }
  for(s=0;s<G.n;s++){
    if(G.cards[s].length!==o.per) err.push("seat "+s+" has "+G.cards[s].length+" cards, per "+o.per);
    var all={};
    for(k=0;k<G.cards[s].length;k++){
      var ce=cardErr(o,G.cards[s][k]); if(ce) err.push("card "+s+"/"+k+": "+ce);
      var d=G.db[s][k]; if(!Array.isArray(d)||d.length!==G.cards[s][k].length){ err.push("daubs "+s+"/"+k+" length"); continue; }
      for(i=0;i<d.length;i++){
        var cv=G.cards[s][k][i];
        if(d[i]!==0&&d[i]!==1) err.push("daub value "+s+"/"+k+"/"+i);
        if(cv===0&&d[i]!==(uk?0:1)) err.push("daub of a free or blank square "+s+"/"+k+"/"+i);
        if(cv>0){ if(uk){ if(all[cv]) err.push("ticket number "+cv+" twice in seat "+s); all[cv]=1; } }
      }
    }
    if(uk&&G.cards[s].length===6){ var c90=0; for(n=1;n<=90;n++) if(all[n]) c90++; if(c90!==90) err.push("a full strip of seat "+s+" holds "+c90+" numbers"); }
  }
  /* the balls */
  var seen={};
  if(!Array.isArray(G.bag)||!Array.isArray(G.calls)||!Array.isArray(G.cs)||G.cs.length!==G.M+1) err.push("balls");
  else {
    G.calls.concat(G.bag).forEach(function(b){ if(!(typeof b==="number"&&b===Math.floor(b)&&b>=1&&b<=G.M)) err.push("bad ball "+b); else { if(seen[b]) err.push("ball twice "+b); seen[b]=1; } });
    if(G.calls.length+G.bag.length!==G.M) err.push("balls "+(G.calls.length+G.bag.length)+" of "+G.M);
    var cc=0; for(n=1;n<=G.M;n++){ var inC=G.calls.indexOf(n)>=0?1:0; if(G.cs[n]!==inC) err.push("cs "+n); cc+=inC; }
    if(cc!==G.calls.length) err.push("calls vs cs");
  }
  if(!Array.isArray(G.pen)||G.pen.length!==G.n) err.push("pen");
  else G.pen.forEach(function(p,i2){ if(!(typeof p==="number"&&p>=0)) err.push("pen "+i2); });
  if(!Array.isArray(G.pts)||!Array.isArray(G.wins)||!Array.isArray(G.stamp)||G.pts.length!==G.n||G.wins.length!==G.n||G.stamp.length!==G.n) err.push("per-seat arrays");
  else {
    var pt=[], wn=[]; for(s=0;s<G.n;s++){ pt.push(0); wn.push(0); }
    G.hist.forEach(function(h){ h.win.forEach(function(w){ pt[w.s]+=h.pts; wn[w.s]++; }); });
    for(s=0;s<G.n;s++){ if(pt[s]!==G.pts[s]) err.push("points "+s+" "+G.pts[s]+" vs the history "+pt[s]); if(wn[s]!==G.wins[s]) err.push("wins "+s+" "+G.wins[s]+" vs the history "+wn[s]); if(G.stamp[s]>G.stampN) err.push("stamp "+s); }
  }
  if(["play","between","over"].indexOf(G.ph)<0) err.push("phase "+G.ph);
  if(G.round<1||G.round>o.rounds) err.push("round "+G.round);
  if(!Array.isArray(G.stages)||!G.stages.length||G.sg<0||G.sg>=G.stages.length||G.pat!==G.stages[G.sg]) err.push("stages");
  if(G.stages.join()!==stageList(o,G.round).join()) err.push("stage list "+G.stages.join());
  if(G.ph==="play"){
    if(G.over) err.push("over in play");
    if(G.cw){
      if(G.cw.at!==G.calls.length) err.push("claim window at "+G.cw.at+" vs "+G.calls.length);
      if(!G.cw.win.length) err.push("empty claim window");
      if(o.ties==="first") err.push("a claim window with ties first");
      var ws={}; G.cw.win.forEach(function(w){
        if(ws[w.s]) err.push("seat "+w.s+" twice in the window"); ws[w.s]=1;
        if(!seatOk(G,w.s)||!intIn(w.card,0,G.cards[w.s].length-1)) err.push("window entry");
        else if(!claimCheck(G,w.s,w.card).ok) err.push("a claim in the window is not valid");
      });
    }
  } else if(G.ph==="between"){
    if(G.over||!G.rd||G.cw) err.push("between without a result"); if(G.round>=o.rounds) err.push("between after the last round");
  } else if(G.ph==="over"){
    if(!G.over||!G.rd) err.push("over without a result"); if(G.round!==o.rounds) err.push("over at round "+G.round);
    if(GWHYS.indexOf(G.why)<=0) err.push("game why "+G.why);
    if(G.why==="rounds"&&(!G.winners.length||G.winners.indexOf(G.winner)<0)) err.push("over without a winner");
    if(G.why==="empty"&&G.winners.length) err.push("empty with winners");
  }
  if(G.over&&G.ph!=="over") err.push("over but phase "+G.ph);
  if(G.hist.length!==G.hist.reduce(function(a){ return a+1; },0)) err.push("hist");
  if(G.rd){ if(WHYS.indexOf(G.rd.why)<=0) err.push("round why"); if(G.rd.why==="win"&&!G.rd.win.length) err.push("round won by nobody"); if(G.rd.why==="empty"&&G.rd.win.length&&G.o.version!=="uk90") err.push("empty round with winners"); }
  if(G.log&&G.nolog!==true&&G.log.length>60) err.push("log too long");
  for(s=0;s<G.n;s++){ var p=G.players[s]; if(!p||typeof p.name!=="string") err.push("player "+s); }
  return err;
}

/* ---------------- tests only ----------------
   _rig(G, {cards:[[card]...] per seat (every card must be valid for the Version), calls:[numbers called so far, in order], bag:[the rest, top LAST] (default: the rest descending, so the next ball is the smallest),
   db:[[daubs]...] per seat, pat, stages, sg, pen:[...], round, ph, pts, wins, hist}) sets the table; dealt cards that are not named stay. Daubs default to the free squares only. */
function rig(G,r){
  var i, s, k, rest=[];
  if(r.cards){ G.cards=r.cards.map(function(a){ return a.map(function(c){ return c.slice(); }); }); G.db=G.cards.map(function(a){ return a.map(function(c){ return freshDaubs(G.o,c); }); }); }
  if(r.db) G.db=r.db.map(function(a){ return a.map(function(d){ return d.slice(); }); });
  if(r.round!=null) G.round=r.round;
  if(r.stages){ G.stages=r.stages.slice(); }
  if(r.sg!=null) G.sg=r.sg;
  if(r.pat){ G.stages=[r.pat]; G.sg=0; }
  G.pat=G.stages[G.sg];
  var calls=r.calls||[]; G.calls=calls.slice(); G.cs=[]; for(i=0;i<=G.M;i++) G.cs.push(0); G.calls.forEach(function(n){ G.cs[n]=1; });
  for(i=G.M;i>=1;i--) if(!G.cs[i]) rest.push(i);
  if(r.bag){ var inB={}; r.bag.forEach(function(n){ inB[n]=1; }); rest.forEach(function(n){ if(!inB[n]) throw new Error("rig: the bag misses "+n); }); G.bag=r.bag.slice(); } else G.bag=rest;
  G.cw=r.cw?JSON.parse(JSON.stringify(r.cw)):null;
  G.pen=r.pen?r.pen.slice():G.cards.map(function(){ return 0; });
  if(r.pts) G.pts=r.pts.slice();
  if(r.wins) G.wins=r.wins.slice();
  if(r.hist) G.hist=JSON.parse(JSON.stringify(r.hist));
  G.ph=r.ph||"play"; G.over=false; G.winner=-1; G.winners=[]; G.why=""; G.rd=null;
  if(G.ph==="between"||G.ph==="over"){ G.rd={round:G.round,why:"win",win:[],stages:[],calls:G.calls.length}; }
  return G;
}

BG.Engine={VER:VER,MINP:MINP,MAXP:MAXP,PATS:PATS,MIX:MIX,PENS:PENS,ROUNDS:ROUNDS,WHYS:WHYS,GWHYS:GWHYS,LETTERS:LETTERS,M75:M75,PNAME:PNAME,PDESC:PDESC,
  VERSIONS:VERSIONS,HOUSE:HOUSE,HDESC:HDESC,houseFor:houseFor,houseRows:houseRows,
  defaultOpts:defaultOpts,mergeOpts:mergeOpts,versionOf:versionOf,versionOpts:versionOpts,normalize:normalize,maxPlayers:maxPlayers,maxPer:maxPer,describe:describe,
  maxNum:maxNum,letterOf:letterOf,labelOf:labelOf,colRanges:colRanges,colOf:colOf,stageList:stageList,patternFor:patternFor,pointsOf:pointsOf,patternName:patternName,
  masksOf:masksOf,marksOf:marksOf,patternDone:patternDone,patternLeft:patternLeft,patternCells:patternCells,cardErr:cardErr,freshDaubs:freshDaubs,
  newGame:newGame,legal:legal,apply:apply,need:needList,turnOf:turnOf,defaultMove:defaultMove,firstPlayer:firstPlayer,standings:standings,snapshot:snapshot,check:check,
  claimCheck:claimCheck,cardLeft:cardLeft,seatLeft:seatLeft,lastCall:lastCall,clone:clone,
  _rig:rig,_rnd:rnd,_shuffle:shuffle,_card75:genCard75,_strip:genStrip,_vecs:vecs};
if(typeof module!=="undefined"&&module.exports) module.exports=BG.Engine;
/* browsers: bring in the brain right after this file (the page and the Party pages all load engine.js); a failed load = computers still play (defaultMove) */
if(typeof document!=="undefined"&&document.currentScript&&document.currentScript.src&&document.readyState==="loading"&&!BG.Brain){
  try{ document.write('<script src="'+document.currentScript.src.replace(/engine\.js(\?.*)?$/,"brain.js")+'"><\/script>'); }catch(e){}
}
})(typeof window!=="undefined"?window:globalThis);
