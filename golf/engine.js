/* GOLF (the card game) - pure rules engine (no DOM). Node: module.exports = Golf.Engine; browser: window.Golf.Engine.
   Rules: BG_audit/games/golf/RULES.md (researched 2026-12-17; source keys PAG WIK BIC PCD GR MGO are listed there). Golf is a folk game (also Polish Polka, Polish Poker):
   there is no official rule sheet, so the overlap of the sheets is the default and every other reading is a House row (HOUSE below). Not the patience "Golf", not "Crazy Golf".
   Versions (both documented completely in RULES.md):
     six   Six-card Golf: 6 cards each in two rows of three, two of them turned up at the deal, a pair of equal cards in the same column scores 0, the lowest total after nine holes wins.
     nine  Nine-card Golf (Crazy Nines): 3 x 3, three turned up at the deal, a column of THREE equal cards scores 0, two decks.
   A turn: draw the top card of the stock or the top card of the discard pile, then swap it with any one of your grid cards (the replaced card goes face up on the discard pile and the new card
   is face up in your grid) or, after a STOCK draw only, discard it (House: and turn one of your face-down cards up). A card taken from the discard pile must be swapped in. The hole ends when a
   player has every card face up; everyone else plays one more turn (House: the hole ends at once); then every card is turned up and scored. Card values: Ace 1, Two -2, 3..10 face value, Jack 10,
   Queen 10, King 0 (House rows change them); equal cards in a column cancel (D9). Lowest total wins; equal totals share the place.
   State G is plain JSON (saves + Party); G.v is the save-shape version; the RNG state is G.rs (mulberry32): every shuffle (the draw for the deal, each deal, a reshuffled stock) comes from it, so a
   seed plus the move list replays the whole game and JSON.stringify(G) and back continues identically.
   CARDS: id = copy*54 + base, base 0..51 = suit*13 + (rank-2), suits S H D C (0..3), ranks 2..14 (Ace = 14); base 52 and 53 are the two Jokers of a deck copy (rank 0, suit 4).
     (the same id -> face mapping as crazy8s/engine.js, so one card-art module serves both)
   G.grid[s] = seat s's cells (row-major: cell i is row floor(i/cols), column i%cols): {card:id, up:true|false} (a face-down card is in G.grid but never in a snapshot); G.rows, G.cols
   G.stock (top = last), G.discard (face-up pile, top = last), G.drawn = the card the seat to act holds between its draw and its place (-1 = none), G.from = "stock" | "discard" | "" (where it came from)
   G.hole = the hole being played (1-based), G.ph = "peek" | "draw" | "place" | "between" | "over", G.cur = the seat to act (peek: the first seat that still has to turn a card up),
   G.pk[s] = turn-ups seat s still has to make at the deal (simultaneous: need() lists every such seat), G.first = the seat that plays first this hole, G.dealer, G.nx = the dealer of the next hole,
   G.out = the seat that first turned every card up this hole (-1 = nobody yet), G.left = turns still to play before the hole ends (after G.out), G.turns = turns played this hole,
   G.hs[h] = the scores of hole h+1 (after the out rules), G.tot = totals, G.rd = the last hole's result (public once it is over): {hole,why,out,raw,scores,tot,grids,cancels,winners,lowest}.
   Moves (apply(G, m) -> {ok, msg, ev}; anything odd, stray fields included, is refused and changes nothing):
     {t:"peek", s, i}              deal phase: turn the face-down cell i face up (public); every seat turns o.peek cards up, in any order
     {t:"draw", s, from}           from = "stock" | "discard"
     {t:"swap", s, i}              the drawn card replaces cell i (face up or face down); the old card goes face up on the discard pile
     {t:"discard", s}              stock draw only: put the drawn card on the discard pile (House "discard": only with one face-down cell left, when a turn-up is required)
     {t:"flip", s, i}              stock draw only, House "discard": discard the drawn card AND turn the face-down cell i up
     {t:"deal", s}                 between holes: the next dealer (G.nx) deals the next hole
   Events (in order, for a page or a Party TV to animate; every card id is the real one, "pub" says whether the table may see it before the next event reveals it):
     deal {hole,dealer,first,per,peek}, start {card} (the first discard turned up), peek {s,i,card}, draw {s,from,card,pub} (pub false = a stock draw: only the drawer may see the face),
     reshuffle {n}, swap {s,i,out,in,was:"up"|"down"} (out = the card that went to the discard pile, public), discard {s,card}, flip {s,i,card}, out {s,final} (the seat that turned its last card up;
     final = turns the others still have), reveal {s,cards:[{i,card}]} (the face-down cells turned over at the end of a hole), cancel {s,col,cells,rank} (col = the column or -1),
     holeover {hole,why,scores,raw,tot,winners,out}, over {winner,winners,places:[{s,place,score}]}, turn {s}.
     The last event of a running game is a turn (or the holeover of ph "between"); a finished game ends with exactly one over.
   Hidden information: snapshot(G, seat) shows the face-up cards of everyone, the discard pile, the stock COUNT, the card the seat itself drew (and a card taken from the discard pile, which was public),
   and nothing hidden: the face-down cards (of every seat, the seat's own included), the stock order and the RNG never leave the engine (a finished hole turns every card up and reveals them in rd).
   Party: need(G) / turnOf(G) say who acts (in the peek phase every seat that still has to turn a card up); a quiet seat plays defaultMove(G, s) (a sound plain move; hard / expert seats ask the Brain when
   brain.js is loaded); everything needed to resume a game is in G. */
(function(g){
"use strict";
var GF=g.Golf=g.Golf||{};
var VER=1, MINP=2, MAXP=8, CAP=400, HXMAX=0;
var SUITS=["S","H","D","C"], SYM={S:"♠",H:"♥",D:"♦",C:"♣"};
var RNAME={11:"Jack",12:"Queen",13:"King",14:"Ace"}, SNAME={S:"Spades",H:"Hearts",D:"Diamonds",C:"Clubs"};
var HOLES=[1,3,6,9,18], NEXTS=["left","winner","seat0"], STARTS=["turn","none"], DISCARDS=["plain","flip","choice"], LASTS=["one","none"], PAIRS=["column","anywhere","none"], LINES=["cols","rowcol","all"];
var VALUES=["standard","eights0","jacks0","ladder"], JOKERS=["off","-2","-5","0"], TWOS=["-2","+2"], OUTPEN=["none","plus10","double5","double","highest","plus2n"], OUTBON=["none","zero","minusn"];
var WHYS=["","out","cap","stock"];
function hasOwn(o,k){ return Object.prototype.hasOwnProperty.call(o,k); }

/* ---------------- cards ---------------- */
function base(id){ return id%54; }
function copyOf(id){ return (id/54)|0; }
function isJoker(id){ return id%54>=52; }
function rank(id){ var b=id%54; return b>=52?0:2+b%13; }              // 2..14 (Ace = 14), 0 = a Joker
function rank1(id){ var r=rank(id); return r===14?1:r; }               // Ace low (the draw for the deal)
function suitIx(id){ var b=id%54; return b>=52?4:(b/13)|0; }
function suit(id){ return SUITS[suitIx(id)]||"J"; }
function rankLabel(r){ return r===0?"Jo":r===14?"A":r===13?"K":r===12?"Q":r===11?"J":String(r); }
function cardName(id){ var r=rank(id); return r===0?"Joker":(RNAME[r]||String(r))+" of "+SNAME[suit(id)]; }
function shortName(id){ var r=rank(id); return r===0?"Jo":rankLabel(r)+SYM[suit(id)]; }
/* tests and previews: the id of rank "A","K","Q","J","T" or 2..10 in suit "S","H","D","C" (deck copy k); cid("JO",0,k) / cid("*",1,k) = a Joker */
function cid(r,s,k){
  if(r==="JO"||r==="*"||r==="Jo") return (k||0)*54+52+((+s)?1:0);
  var rr=typeof r==="number"?r:({A:14,K:13,Q:12,J:11,T:10}[String(r).toUpperCase()]||+r), si=typeof s==="number"?s:SUITS.indexOf(String(s||"S").toUpperCase());
  return (k||0)*54+si*13+(rr-2);
}

/* ---------------- RNG (mulberry32, state in G.rs) ---------------- */
function rnd(G){ var t=(G.rs=(G.rs+0x6D2B79F5)>>>0); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }
function rint(G,n){ return Math.floor(rnd(G)*n); }
function shuffle(G,a){ for(var i=a.length-1;i>0;i--){ var j=Math.floor(rnd(G)*(i+1)), t=a[i]; a[i]=a[j]; a[j]=t; } return a; }

/* ---------------- options / versions ---------------- */
function defaultOpts(){
  return {
    version:"six",
    holes:9,            // 9 holes [PAG BIC WIK PCD] | 18 [PAG WIK] | 1, 3, 6 (House)
    next:"left",        // who starts hole 2..: the deal passes left [PAG: the player to the dealer's left begins] | winner (House) | seat0 (House)
    start:"turn",       // the top of the stock is turned up to start the discard pile [all] | none [PAG Cactus]
    peek:"auto",        // cards turned up at the deal: auto = 2 (six) / 3 (nine) [PAG BIC WIK] | 0 [PAG Fuchs] | 2 | 3
    discard:"plain",    // a stock card you do not want: plain = just discard it [PAG BIC WIK PCD] | flip = discard it and turn a face-down card up [PAG variation, Whitnack] | choice
    lastTurn:"one",     // the last card turned up: one = everyone else plays one more turn [PAG variation, WIK, PCD, GR + the brief] | none = the hole ends at once [PAG, BIC, WIK nine-card]
    pairs:"column",     // six: equal cards that cancel: column [all] | anywhere [PAG] | none [PAG four-card]
    lines:"cols",       // nine: lines of three that cancel: cols [PAG WIK] | rowcol | all [PAG]
    values:"standard",  // card values: standard | eights0 | jacks0 | ladder (J 0, Q 12, K 13) [PAG]
    jokers:"off",       // off | -2 | -5 | 0: two per deck [PAG WIK PCD]
    twos:"-2",          // -2 [all] | +2 [PAG nine-card] (forced with jokers)
    decks:"auto",       // auto = six: 1 for 2-4 players, 2 for 5-8 [PAG WIK]; nine: 2 [PAG WIK] | 1 | 2 | 3
    outPenalty:"none",  // the player who ended the hole is not the lowest: none | plus10 | double5 | double | highest | plus2n [PAG WIK]
    outBonus:"none",    // ... is the lowest: none | zero | minusn [PAG WIK]
    reshuffle:true      // the stock runs out: the discards but the top card become the stock [PCD] | false = the hole ends [PAG Cabo]
  };
}
function mergeOpts(o){ var d=defaultOpts(), k; for(k in (o||{})) if(o[k]!==undefined&&hasOwn(d,k)&&hasOwn(o,k)) d[k]=o[k]; return d; }
var VERSIONS=[
  {id:"six",name:"Six-card Golf",tag:"six cards each - equal cards in a column cancel",rows:2,cols:3,peek:2,
    desc:"Lowest score wins, as in golf. Everyone has six cards in two rows of three, two of them face up. On your turn draw the top of the stock or the top of the discard pile and swap it for any one of your cards (a card from the discard pile must be swapped in; a stock card may be discarded instead). The hole ends when someone has every card face up and everyone else plays one more turn. Ace 1, Two minus 2, 3 to 10 face value, Jack and Queen 10, King 0, and two equal cards in the same column cancel to 0. Play nine holes; the lowest total wins.",
    opts:{},lock:["lines"]},
  {id:"nine",name:"Nine-card Golf",tag:"nine cards each - a column of three equal cards cancels",rows:3,cols:3,peek:3,
    desc:"Crazy Nines: a 3 by 3 grid, three cards face up at the start, two decks. Play as Six-card Golf, but only a whole column of THREE equal cards scores 0 (a pair does nothing). Ace 1, Two minus 2, 3 to 10 face value, Jack and Queen 10, King 0. Nine holes; the lowest total wins.",
    opts:{},lock:["pairs"]}
];
/* [key, label, type, choices, house (1 = tag "House"), versions it applies to (null = all), minimum players, needs (a key that must be on), tag text] */
var HOUSE=[
  ["holes","Holes in a game","choice",[[9,"9 holes (standard)"],[18,"18 holes (a long game)"],[6,"6 holes"],[3,"3 holes"],[1,"One hole"]],0,null,0,null,"9 and 18 are published; 6, 3 and 1 are House"],
  ["next","Who starts the next hole","choice",[["left","The deal passes to the left (standard)"],["winner","The winner of the last hole starts"],["seat0","The first seat always starts"]],1,null,0,null,"House"],
  ["start","The first discard","choice",[["turn","The top card of the stock is turned up (standard)"],["none","No card is turned up: the first player draws from the stock"]],0,null,0,null,"Published variant"],
  ["peek","Cards turned face up at the deal","choice",[["auto","Two in Six-card, three in Nine-card (standard)"],[2,"Two"],[3,"Three"],[0,"None"]],0,null,0,null,"Published variants"],
  ["discard","When you discard a stock card","choice",[["plain","Just discard it (standard)"],["flip","Discard it and turn one of your face-down cards up"],["choice","Discard it, and you may turn one face-down card up"]],0,null,0,null,"Published variants"],
  ["lastTurn","When a player turns the last card up","choice",[["one","Everyone else plays one more turn (standard)"],["none","The hole ends at once"]],0,null,0,null,"Published variants"],
  ["pairs","Which equal cards cancel","choice",[["column","Two equal cards in the same column (standard)"],["anywhere","Any two equal cards in your grid"],["none","No pairs"]],0,["six"],0,null,"Published variants"],
  ["lines","Which lines of three cancel","choice",[["cols","A column of three equal cards (standard)"],["rowcol","Any row or column of three equal cards"],["all","Any row, column or diagonal"]],0,["nine"],0,null,"Published variants"],
  ["values","Card values","choice",[["standard","Ace 1, 2 minus 2, Jack and Queen 10, King 0 (standard)"],["eights0","Eights score 0"],["jacks0","Jacks score 0"],["ladder","Jacks 0, Queens 12, Kings 13"]],0,null,0,null,"Published variants"],
  ["jokers","Jokers","choice",[["off","No jokers (standard)"],["-2","Two jokers a deck, each minus 2 (Twos score plus 2)"],["-5","Two jokers a deck, each minus 5 (Twos score plus 2)"],["0","Two jokers a deck, each 0 (Twos score plus 2)"]],0,null,0,null,"Published variants"],
  ["twos","Twos score","choice",[["-2","Minus 2 (standard)"],["+2","Plus 2"]],0,null,0,null,"Published variant"],
  ["decks","Decks of cards","choice",[["auto","Six-card: one deck up to four players, two for more. Nine-card: two (standard)"],[1,"One deck"],[2,"Two decks"],[3,"Three decks"]],0,null,0,null,"Published"],
  ["outPenalty","If the player who ended the hole is not the lowest","choice",[["none","Nothing (standard)"],["plus10","They add 10"],["double5","Their score is doubled and 5 added"],["double","Their score is doubled"],["highest","They take the highest score of the hole"],["plus2n","They add twice the number of players"]],0,null,0,null,"Published variants"],
  ["outBonus","If the player who ended the hole is the lowest","choice",[["none","Nothing (standard)"],["zero","They score 0"],["minusn","They subtract the number of players"]],0,null,0,null,"Published variants"],
  ["reshuffle","When the stock runs out, shuffle the discards into a new stock","bool",null,0,null,0,null,"Published (off = the hole ends)"]
];
var HDESC={
  holes:"Pagat, Bicycle, Wikipedia and PlayingCardDecks: nine holes, the lowest total wins. Pagat and Wikipedia: eighteen holes for a longer game. Fewer holes are House rules for a quick game.",
  next:"Nothing in the sheets says; the natural reading is that the deal passes to the left, so the player to the new dealer's left starts. House: the winner of the last hole starts, or the first seat always starts.",
  start:"Every plain Golf sheet turns the top card of the stock to start the discard pile. Pagat's Cactus (a power-card game): no card is turned up and the first player must draw from the stock.",
  peek:"Pagat, Bicycle and Wikipedia: each player turns two cards of the six face up before play (three of the nine in Nine-card Golf, some play two). Some play with none turned up. The cards turned up are seen by everybody.",
  discard:"Pagat, Bicycle, Wikipedia: a stock card you do not want is simply discarded. Pagat's variation and Eight-card Golf: you must also turn one of your face-down cards up (you may leave the last one down). A card taken from the discard pile must always be swapped in.",
  lastTurn:"Pagat: the hole ends as soon as a player's last card is face up, but many play that every other player then has one more turn (Wikipedia, PlayingCardDecks). The player who went out does not play again.",
  pairs:"Pagat, Bicycle, Wikipedia: two equal cards in the same column cancel (even two Twos). Some play that a pair anywhere in the grid cancels (three equal cards: one pair cancels), or that there are no pairs at all.",
  lines:"Pagat, Wikipedia: in Nine-card Golf a column of three equal cards scores 0 (a pair scores nothing). Some also count a row, or a diagonal. A card in several lines scores 0 once.",
  values:"Pagat lists variations of the values: Eights 0; Jacks 0; or Jacks 0, Queens 12 and Kings 13 (the King is then the worst card).",
  jokers:"Pagat, Wikipedia, PlayingCardDecks: two jokers a deck, usually minus 2 (some play minus 5 or 0); with jokers a Two scores plus 2. A joker only pairs with another joker.",
  twos:"The Two scores minus 2 (standard). Some play that it scores plus 2 (Pagat Nine-card, and always with jokers).",
  decks:"Pagat: a second pack is added with more than four players (Six-card), Nine-card Golf needs two or more decks. With fewer decks than the deal needs the engine adds one.",
  outPenalty:"Pagat and Wikipedia (the knocker's penalties): a player who ends the hole but is not the lowest adds 10, or is doubled and adds 5, or takes the highest score, or adds twice the number of players. 'Lowest' means nobody has a strictly lower score; doubling a negative score does nothing.",
  outBonus:"Pagat and Wikipedia: the player who ends the hole and has the lowest score scores 0 (a negative score is kept), or subtracts the number of players.",
  reshuffle:"PlayingCardDecks: when the stock runs out the discards, except the top card, are shuffled into a new stock. Pagat's power-card variants: the hole ends when the stock runs out; then every card is turned up and scored."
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
  if(h[0]==="twos"&&o&&o.jokers&&o.jokers!=="off") return false;       // jokers force Twos +2
  return true;
}
/* the rows the setup page should show for this version, player count and options (the Nine-card "peek" rows: two or three; Six-card: two or none) */
function houseRows(version,n,o){
  var out=[];
  HOUSE.forEach(function(h){
    if(!houseFor(h,version,n,o)) return;
    if(h[0]==="peek"&&version==="six"){ h=h.slice(); h[3]=[["auto","Two (standard)"],[0,"None"]]; }
    if(h[0]==="peek"&&version==="nine"){ h=h.slice(); h[3]=[["auto","Three (standard)"],[2,"Two"],[0,"None"]]; }
    out.push(h);
  });
  return out;
}
function maxPlayers(){ return MAXP; }
function dimsOf(o){ var v=versionOf(o.version)||VERSIONS[0]; return {rows:v.rows,cols:v.cols,cells:v.rows*v.cols}; }
function peekCount(o){ var v=versionOf(o.version)||VERSIONS[0]; return o.peek==="auto"?v.peek:Math.floor(+o.peek); }
function perDeck(o){ return 52+(o.jokers&&o.jokers!=="off"?2:0); }
/* the decks used: the option (auto: six-card 1 up to four players, else 2; nine-card 2), but never fewer than the deal needs (a stock of at least 3 cards after the deal) */
function deckCount(o,n){
  n=n||2; var d=+o.decks, nd=(d===1||d===2||d===3)?d:(o.version==="nine"?2:(n>4?2:1)), need=n*dimsOf(o).cells+3;
  while(nd*perDeck(o)<need&&nd<5) nd++;
  return nd;
}
function dealCount(o){ return dimsOf(o).cells; }
/* makes every combination of options legal (locked keys, rules that do not apply to the Version go back to their default) */
function normalize(o,n){
  var v=versionOf(o.version); if(!v){ o.version="six"; v=VERSIONS[0]; }
  var d=defaultOpts();
  var h=Math.floor(+o.holes); o.holes=HOLES.indexOf(h)>=0?h:9;
  if(NEXTS.indexOf(o.next)<0) o.next="left";
  if(STARTS.indexOf(o.start)<0) o.start="turn";
  if(DISCARDS.indexOf(o.discard)<0) o.discard="plain";
  if(LASTS.indexOf(o.lastTurn)<0) o.lastTurn="one";
  if(PAIRS.indexOf(o.pairs)<0) o.pairs="column";
  if(LINES.indexOf(o.lines)<0) o.lines="cols";
  if(VALUES.indexOf(o.values)<0) o.values="standard";
  if(JOKERS.indexOf(String(o.jokers))<0) o.jokers="off"; else o.jokers=String(o.jokers);
  if(TWOS.indexOf(String(o.twos))<0) o.twos="-2"; else o.twos=String(o.twos);
  if(o.jokers!=="off") o.twos="+2";
  if(OUTPEN.indexOf(o.outPenalty)<0) o.outPenalty="none";
  if(OUTBON.indexOf(o.outBonus)<0) o.outBonus="none";
  o.reshuffle=!!o.reshuffle;
  var dk=+o.decks; o.decks=(dk===1||dk===2||dk===3)?dk:"auto";
  if(o.peek!=="auto"){ var pk=Math.floor(+o.peek); o.peek=(pk===0||pk===2||(pk===3&&v.id==="nine"))?pk:"auto"; }
  (v.lock||[]).forEach(function(key){ o[key]=d[key]; });
  if(n){ var nd=deckCount(o,n); if(o.decks!=="auto"&&o.decks<nd) o.decks=nd; }
  return o;
}
function describe(o,n){
  var v=versionOf(o.version)||VERSIONS[0], s=v.name+", "+o.holes+(o.holes===1?" hole":" holes");
  s+=", "+peekCount(o)+" turned up";
  if(o.version==="six"&&o.pairs!=="column") s+=o.pairs==="none"?", no pairs":", pairs anywhere";
  if(o.version==="nine"&&o.lines!=="cols") s+=o.lines==="rowcol"?", rows and columns":", every line";
  if(o.discard!=="plain") s+=o.discard==="flip"?", a discard turns a card up":", a discard may turn a card up";
  if(o.lastTurn==="none") s+=", the hole ends at once";
  if(o.start==="none") s+=", no first discard";
  if(o.values!=="standard") s+=", "+({eights0:"eights 0",jacks0:"jacks 0",ladder:"jacks 0, queens 12, kings 13"})[o.values];
  if(o.jokers!=="off") s+=", jokers "+o.jokers; else if(o.twos==="+2") s+=", twos plus 2";
  if(o.next!=="left") s+=o.next==="winner"?", the winner starts":", seat 1 always starts";
  if(o.outPenalty!=="none") s+=", out penalty "+o.outPenalty;
  if(o.outBonus!=="none") s+=", out bonus "+o.outBonus;
  if(!o.reshuffle) s+=", the hole ends when the stock runs out";
  return s+(n?", "+deckCount(o,n)+(deckCount(o,n)===1?" deck":" decks"):"");
}

/* ---------------- card values and scoring ---------------- */
var VT={};
/* the score of each base card 0..53 (a cached table per set of options) */
function valTable(o){
  var key=o.values+"|"+o.twos+"|"+o.jokers, t=VT[key];
  if(t) return t;
  t=[]; var b, r, v;
  for(b=0;b<54;b++){
    if(b>=52){ v=o.jokers==="-2"?-2:o.jokers==="-5"?-5:0; }
    else {
      r=2+b%13;
      if(r===14) v=1; else if(r===2) v=(o.twos==="+2"?2:-2); else if(r===11) v=(o.values==="jacks0"||o.values==="ladder")?0:10;
      else if(r===12) v=o.values==="ladder"?12:10; else if(r===13) v=o.values==="ladder"?13:0; else if(r===8&&o.values==="eights0") v=0; else v=r;
    }
    t.push(v);
  }
  VT[key]=t; return t;
}
function cardValue(o,id){ return valTable(o)[id%54]; }
/* the lines (arrays of cell indexes) whose equal cards cancel, for these options */
var LC={};
function linesOf(o){
  var d=dimsOf(o), key=o.version+"|"+o.pairs+"|"+o.lines, L=LC[key];
  if(L) return L;
  L=[]; var R=d.rows, C=d.cols, c, r, a;
  if(o.version==="six"){ if(o.pairs==="column") for(c=0;c<C;c++){ a=[]; for(r=0;r<R;r++) a.push(r*C+c); L.push({cells:a,col:c}); } }
  else {
    for(c=0;c<C;c++){ a=[]; for(r=0;r<R;r++) a.push(r*C+c); L.push({cells:a,col:c}); }
    if(o.lines!=="cols"){ for(r=0;r<R;r++){ a=[]; for(c=0;c<C;c++) a.push(r*C+c); L.push({cells:a,col:-1}); } }
    if(o.lines==="all"){ L.push({cells:[0,4,8],col:-1}); L.push({cells:[2,4,6],col:-1}); }
  }
  LC[key]=L; return L;
}
/* score a full grid (cs = the card ids in cell order): {score, groups:[{cells,col,rank}]} - the groups are the sets of cards that cancel (each card counts once) */
function scoreCards(o,cs){
  var vt=valTable(o), n=cs.length, gone=[], groups=[], i, j, k, L, ln, r0, ok, t=0;
  for(i=0;i<n;i++) gone.push(false);
  if(o.version==="six"&&o.pairs==="anywhere"){
    var by={}; for(i=0;i<n;i++){ r0=rank(cs[i]); (by[r0]||(by[r0]=[])).push(i); }
    for(k in by){ var a=by[k]; for(j=0;j+1<a.length;j+=2){ groups.push({cells:[a[j],a[j+1]],col:-1,rank:+k}); gone[a[j]]=true; gone[a[j+1]]=true; } }
    groups.sort(function(x,y){ return x.cells[0]-y.cells[0]; });
  } else {
    L=linesOf(o);
    for(i=0;i<L.length;i++){
      ln=L[i].cells; r0=rank(cs[ln[0]]); ok=true;
      for(j=1;j<ln.length;j++) if(rank(cs[ln[j]])!==r0){ ok=false; break; }
      if(ok){ groups.push({cells:ln.slice(),col:L[i].col,rank:r0}); for(j=0;j<ln.length;j++) gone[ln[j]]=true; }
    }
  }
  for(i=0;i<n;i++) if(!gone[i]) t+=vt[cs[i]%54];
  return {score:t,groups:groups};
}
/* the out rules (D11): raw hole scores -> final hole scores. out = the seat that ended the hole (-1 = nobody: nothing changes) */
function outScores(o,raw,out){
  var n=raw.length, sc=raw.slice(), s, lowest=true, hi=-1e9, v;
  if(out<0||out>=n) return sc;
  for(s=0;s<n;s++) if(s!==out){ if(raw[s]<raw[out]) lowest=false; if(raw[s]>hi) hi=raw[s]; }
  v=raw[out];
  if(lowest){
    if(o.outBonus==="zero") v=Math.min(v,0); else if(o.outBonus==="minusn") v=v-n;
  } else {
    if(o.outPenalty==="plus10") v=v+10; else if(o.outPenalty==="double5") v=(v>0?2*v:v)+5; else if(o.outPenalty==="double") v=v>0?2*v:v;
    else if(o.outPenalty==="highest") v=Math.max(v,hi); else if(o.outPenalty==="plus2n") v=v+2*n;
  }
  sc[out]=v; return sc;
}

/* ---------------- helpers ---------------- */
function newStats(){ return {holes:0,wins:0,best:null,cancels:0,outs:0,swaps:0,discards:0,flips:0,fromStock:0,fromDiscard:0}; }
function log(G,t,k,s){ G.log.push({t:t,k:k||"",s:s==null?-1:s,n:G.turns}); if(G.log.length>60) G.log.splice(0,G.log.length-60); }
function nm(G,s){ return G.players[s].name; }
function fail(msg){ return {ok:false,msg:msg,ev:[]}; }
function mod(a,n){ return ((a%n)+n)%n; }
function seatOk(G,s){ return typeof s==="number"&&s===Math.floor(s)&&s>=0&&s<G.n&&!(s===0&&1/s<0); }
function intIn(x,lo,hi){ return typeof x==="number"&&x===Math.floor(x)&&x>=lo&&x<=hi&&!(x===0&&1/x<0); }
function topOf(G){ return G.discard.length?G.discard[G.discard.length-1]:-1; }
function downCount(G,s){ var c=0, a=G.grid[s], i; for(i=0;i<a.length;i++) if(!a[i].up) c++; return c; }
function needList(G){
  if(G.over) return [];
  if(G.ph==="between") return [G.nx];
  if(G.ph==="peek"){ var a=[], k, s; for(k=0;k<G.n;k++){ s=(G.first+k)%G.n; if(G.pk[s]>0) a.push(s); } return a; }
  return [G.cur];
}
function turnOf(G){ var n=needList(G); return n.length?n[0]:-1; }
function clone(G){
  var c={}, k;
  for(k in G){ if(k==="ai"||k==="log"||k==="players"||k==="o"||k==="grid"||k==="stock"||k==="discard"||k==="tot"||k==="hs"||k==="rd"||k==="fp"||k==="fp0"||k==="pk"||k==="aside"||k==="winners") continue; c[k]=G[k]; }
  c.o={}; for(k in G.o) c.o[k]=G.o[k];
  c.grid=G.grid.map(function(a){ return a.map(function(x){ return {card:x.card,up:x.up}; }); });
  c.stock=G.stock.slice(); c.discard=G.discard.slice(); c.tot=G.tot.slice(); c.pk=G.pk.slice(); c.winners=G.winners.slice();
  c.hs=G.hs.map(function(a){ return a.slice(); });
  c.players=G.players.map(function(p){ var q={}, st={}, kk; for(kk in p) q[kk]=p[kk]; for(kk in p.st) st[kk]=p.st[kk]; q.st=st; return q; });
  c.rd=G.rd?JSON.parse(JSON.stringify(G.rd)):null; c.fp=G.fp?JSON.parse(JSON.stringify(G.fp)):null; c.fp0=null;
  if(G.aside) c.aside=G.aside.slice();
  c.log=[]; c.ai=null; c.nolog=true;
  return c;
}

/* ---------------- who deals and who goes first (RULES.md D6) ----------------
   Everyone turns a card; the LOWEST deals (Ace low, ties draw again) [PCD, the card-table convention]. The player to the dealer's left plays first [all sources]. The deal then passes to the left
   (House: the winner starts / the first seat starts). The rounds use the BGUI.firstPlayer.resolve shape (as crazy8s). */
function drawForDeal(G){
  var deck=[], i; for(i=0;i<52;i++) deck.push(i); shuffle(G,deck);
  var list=[], rounds=[], at=0;
  for(i=0;i<G.n;i++) list.push(i);
  for(var r=0;r<12;r++){
    var vals={}, best=99, top=[];
    list.forEach(function(p){ var id=deck[at++%52]; vals[p]=id; var k=rank1(id); if(k<best){ best=k; top=[p]; } else if(k===best) top.push(p); });
    rounds.push({who:list.slice(),vals:vals,top:top.slice()});
    if(top.length===1) return {low:top[0],rounds:rounds};
    list=top;
  }
  return {low:list[0],rounds:rounds};
}
function firstPlayer(G){
  var f=G.fp, d=nm(G,f.dealer), p=nm(G,f.first), rule=f.rule;
  var why=rule==="low"?"Everyone turns a card. The lowest card deals (Ace is low; ties draw again). The player to the dealer's left plays first."
    :rule==="winner"?"House rule: the winner of the last hole starts."
    :rule==="seat0"?"House rule: the first seat always starts."
    :"The deal passes to the left. The player to the dealer's left plays first.";
  return {rule:rule,mode:rule==="low"?"card":"none",rounds:f.rounds||[],winner:f.first,dealer:f.dealer,first:f.first,rank:"low",
    title:rule==="low"?"Draw a card for the deal":rule==="winner"?"The winner starts":rule==="seat0"?"The first seat starts":"The deal passes to the left",
    result:{title:d+(d==="You"?" deal":" deals"),sub:(rule==="low"?"The lowest card deals. ":"")+p+(p==="You"?" play first.":" plays first.")},why:why,version:G.o.version};
}
/* the deal: one card at a time, clockwise, starting at the dealer's left [PAG BIC WIK] -> the seat of each card in deal order */
function dealSeq(G){ var a=[], t=G.n*G.cells; for(var k=0;k<t;k++) a.push((G.dealer+1+k)%G.n); return a; }

/* ---------------- a hole ---------------- */
function canStock(G){ return G.stock.length>0||(G.o.reshuffle&&G.discard.length>1); }
function canDiscard(G){ return G.discard.length>0; }
function startHole(G,ev,dealer,rule){
  var n=G.n, i, k, dk=[], seq, t, o=G.o;
  G.hole++; G.dealer=dealer; G.rd=null; delete G.aside;
  for(k=0;k<G.nd;k++){ for(i=0;i<52;i++) dk.push(k*54+i); if(o.jokers!=="off"){ dk.push(k*54+52); dk.push(k*54+53); } }
  shuffle(G,dk);
  G.stock=dk; G.discard=[]; G.grid=[]; for(i=0;i<n;i++) G.grid.push([]);
  seq=dealSeq(G); for(t=0;t<seq.length;t++) G.grid[seq[t]].push({card:G.stock.pop(),up:false});
  if(o.start==="turn") G.discard.push(G.stock.pop());
  G.drawn=-1; G.from=""; G.out=-1; G.left=0; G.turns=0; G.cur=(dealer+1)%n; G.first=G.cur;
  var pc=peekCount(o); G.pk=[]; for(i=0;i<n;i++) G.pk.push(pc);
  G.ph=pc>0?"peek":"draw";
  G.fp={rule:G.hole===1?G.fp0.rule:rule,dealer:dealer,first:G.first,rounds:G.hole===1?G.fp0.rounds:[]};
  ev.push({k:"deal",hole:G.hole,dealer:dealer,first:G.first,per:G.cells,peek:pc});
  if(o.start==="turn") ev.push({k:"start",card:topOf(G)});
  var you=nm(G,dealer)==="You";   // "You deal ... and turn up", never "You deals"
  if(!G.nolog) log(G,"Hole "+G.hole+": "+nm(G,dealer)+(you?" deal ":" deals ")+G.cells+" cards each"+(o.start==="turn"?(you?" and turn up the ":" and turns up the ")+shortName(topOf(G))+".":"."),"deal",dealer);
  ev.push({k:"turn",s:G.ph==="peek"?needList(G)[0]:G.cur});
}
/* a card from the stock for the seat to act (reshuffling the discards but the top card when the stock is empty): the card id, or -1 */
function takeStock(G,ev){
  if(!G.stock.length){
    if(!(G.o.reshuffle&&G.discard.length>1)) return -1;
    var top=G.discard.pop(), rest=G.discard; G.discard=[top]; G.stock=shuffle(G,rest);
    ev.push({k:"reshuffle",n:G.stock.length}); if(!G.nolog) log(G,"The stock is out: the discards are shuffled into a new stock.","reshuffle");
  }
  return G.stock.pop();
}
function allUp(G,s){ var a=G.grid[s], i; for(i=0;i<a.length;i++) if(!a[i].up) return false; return true; }
function seatCards(G,s){ return G.grid[s].map(function(x){ return x.card; }); }
function finishHole(G,why,ev){
  var n=G.n, o=G.o, s, i, raw=[], groups=[], cs, sg, sc, winners=[], low=1e9, grids=[];
  for(s=0;s<n;s++){
    var rev=[]; for(i=0;i<G.grid[s].length;i++) if(!G.grid[s][i].up){ G.grid[s][i].up=true; rev.push({i:i,card:G.grid[s][i].card}); }
    if(rev.length) ev.push({k:"reveal",s:s,cards:rev});
  }
  for(s=0;s<n;s++){ cs=seatCards(G,s); grids.push(cs); sg=scoreCards(o,cs); raw.push(sg.score); groups.push(sg.groups); }
  for(s=0;s<n;s++) groups[s].forEach(function(gr){ ev.push({k:"cancel",s:s,col:gr.col,cells:gr.cells.slice(),rank:gr.rank}); G.players[s].st.cancels++; });
  sc=outScores(o,raw,G.out);
  for(s=0;s<n;s++){ if(sc[s]<low) low=sc[s]; }
  for(s=0;s<n;s++) if(sc[s]===low) winners.push(s);
  for(s=0;s<n;s++){ var st=G.players[s].st; G.tot[s]+=sc[s]; st.holes++; if(st.best===null||sc[s]<st.best) st.best=sc[s]; }
  winners.forEach(function(w){ G.players[w].st.wins++; });
  if(G.out>=0) G.players[G.out].st.outs++;
  G.hs.push(sc.slice());
  G.ph="between"; G.drawn=-1; G.from="";
  G.rd={hole:G.hole,why:why,out:G.out,raw:raw.slice(),scores:sc.slice(),tot:G.tot.slice(),grids:grids,cancels:groups.map(function(a){ return a.map(function(x){ return {col:x.col,cells:x.cells.slice(),rank:x.rank}; }); }),winners:winners.slice(),lowest:low};
  ev.push({k:"holeover",hole:G.hole,why:why,scores:sc.slice(),raw:raw.slice(),tot:G.tot.slice(),winners:winners.slice(),out:G.out});
  if(!G.nolog) log(G,"Hole "+G.hole+" is over: "+winners.map(function(w){ return nm(G,w); }).join(" and ")+" scored the least ("+low+").","holeover",winners[0]);
  /* who deals / starts the next hole (D6) */
  var nxFirst;
  if(o.next==="winner"){ nxFirst=winners[0]; for(i=0;i<n;i++){ s=(G.first+i)%n; if(winners.indexOf(s)>=0){ nxFirst=s; break; } } }
  else if(o.next==="seat0") nxFirst=0; else nxFirst=(G.dealer+2)%n;
  G.nx=mod(nxFirst-1,n);
  if(G.hole>=o.holes){
    var best=1e18, ws=[]; for(s=0;s<n;s++) if(G.tot[s]<best) best=G.tot[s];
    for(s=0;s<n;s++) if(G.tot[s]===best) ws.push(s);
    G.over=true; G.ph="over"; G.winners=ws; G.winner=ws[0]; G.why=why;
    ev.push({k:"over",winner:G.winner,winners:ws.slice(),places:standings(G).map(function(r){ return {s:r.s,place:r.place,score:r.score}; })});
    if(!G.nolog) log(G,ws.map(function(w){ return nm(G,w); }).join(" and ")+(ws.length===1?" wins":" win")+" the game.","win",G.winner);
  }
}
function endTurn(G,s,ev){
  G.turns++;
  if(G.out>=0&&s!==G.out) G.left--;
  if(G.out>=0&&(G.o.lastTurn==="none"||G.left<=0)){ finishHole(G,"out",ev); return; }
  if(G.turns>=CAP){ finishHole(G,"cap",ev); return; }
  if(!G.o.reshuffle&&G.stock.length===0){ finishHole(G,"stock",ev); return; }
  G.cur=(s+1)%G.n; ev.push({k:"turn",s:G.cur});
}
/* seat s has just turned a card face up: did that end the grid? */
function checkOut(G,s,ev){
  if(G.out>=0||!allUp(G,s)) return;
  G.out=s; G.left=G.n-1;
  ev.push({k:"out",s:s,final:G.o.lastTurn==="none"?0:G.left});
  if(!G.nolog) log(G,nm(G,s)+" has every card face up"+(G.o.lastTurn==="none"?".":": everyone else plays one more turn."),"out",s);
}

/* ---------------- a new game ---------------- */
/* players: [{name, human, skill, color}], 2..8; prev: {dealer} of the last game (Play again: the deal passes to the left, no draw) */
function newGame(opts,players,seed,prev){
  var n=(players||[]).length; if(n<MINP||n>MAXP) throw new Error("Golf is for 2 to 8 players.");
  var o=normalize(mergeOpts(opts),n), nd=deckCount(o,n), d=dimsOf(o), i;
  var G={v:VER,id:"golf",o:o,n:n,rs:(seed==null?Math.floor(Math.random()*4294967296):seed)>>>0,nd:nd,total:nd*perDeck(o),rows:d.rows,cols:d.cols,cells:d.cells,
    players:players.map(function(p,k){ return {name:String((p&&p.name)||("Player "+(k+1))),human:!!(p&&p.human),skill:(p&&p.skill)||null,color:(p&&p.color!=null)?String(p.color):null,st:newStats()}; }),
    grid:[],stock:[],discard:[],drawn:-1,from:"",hole:0,ph:"peek",cur:0,first:0,dealer:0,nx:0,pk:[],out:-1,left:0,turns:0,hs:[],tot:[],rd:null,fp:null,fp0:null,
    over:false,winner:-1,winners:[],why:"",log:[],ai:null};
  for(i=0;i<n;i++) G.tot.push(0);
  var dealer;
  if(prev&&prev.dealer!=null&&+prev.dealer>=0){ dealer=(Math.floor(+prev.dealer)+1)%n; G.fp0={rule:"pass",rounds:[]}; }
  else { var dr=drawForDeal(G); dealer=dr.low; G.fp0={rule:"low",rounds:dr.rounds}; }
  startHole(G,[],dealer,"pass");
  return G;
}

/* ---------------- legal moves ---------------- */
function discardAllowed(G,s){ var m=G.o.discard; return m==="plain"||m==="choice"||downCount(G,s)<=1; }
function flipAllowed(G){ return G.o.discard!=="plain"; }
function legal(G,s){
  var L=[], i, a;
  if(!G||G.over||!seatOk(G,s)||needList(G).indexOf(s)<0) return L;
  if(G.ph==="between") return [{t:"deal",s:s}];
  a=G.grid[s];
  if(G.ph==="peek"){ for(i=0;i<a.length;i++) if(!a[i].up) L.push({t:"peek",s:s,i:i}); return L; }
  if(G.ph==="draw"){
    if(canStock(G)) L.push({t:"draw",s:s,from:"stock"});
    if(canDiscard(G)) L.push({t:"draw",s:s,from:"discard"});
    return L;
  }
  for(i=0;i<a.length;i++) L.push({t:"swap",s:s,i:i});
  if(G.from==="stock"){
    if(discardAllowed(G,s)) L.push({t:"discard",s:s});
    if(flipAllowed(G)) for(i=0;i<a.length;i++) if(!a[i].up) L.push({t:"flip",s:s,i:i});
  }
  return L;
}

/* ---------------- the move ---------------- */
var KEYS={peek:{t:1,s:1,i:1},draw:{t:1,s:1,from:1},swap:{t:1,s:1,i:1},discard:{t:1,s:1},flip:{t:1,s:1,i:1},deal:{t:1,s:1}};
function apply(G,m){
  if(!G||typeof G!=="object"||G.v!==VER) return fail("No game.");
  if(G.over) return fail("The game is over.");
  if(!m||typeof m!=="object"||Array.isArray(m)) return fail("No move.");
  var t=m.t, key;
  if(typeof t!=="string"||!hasOwn(KEYS,t)) return fail("Unknown move.");
  for(key in m) if(!hasOwn(m,key)||!hasOwn(KEYS[t],key)) return fail("Unexpected '"+key+"' in the move.");   // own keys only, and only the allowed ones
  var own=Object.getOwnPropertyNames(m), oi;
  for(oi=0;oi<own.length;oi++) if(!hasOwn(KEYS[t],own[oi])) return fail("Unexpected '"+own[oi]+"' in the move.");   // hidden (non-enumerable) own keys too
  if(Object.getOwnPropertySymbols(m).length) return fail("Unexpected key in the move.");
  var s=m.s; if(!seatOk(G,s)) return fail("No such player.");
  if(needList(G).indexOf(s)<0) return fail(G.ph==="between"?"It's "+nm(G,G.nx)+"'s deal.":G.ph==="peek"?"You have already turned your cards up.":"It's "+nm(G,needList(G)[0])+"'s turn.");
  var ev=[], st=G.players[s].st, a=G.grid[s], i, sl, c;
  if(t==="deal"){
    if(G.ph!=="between") return fail("The hole is not over.");
    startHole(G,ev,G.nx,G.o.next==="winner"?"winner":G.o.next==="seat0"?"seat0":"pass");
    return {ok:true,ev:ev};
  }
  if(G.ph==="between") return fail("The hole is over: deal the next one.");
  if(t==="peek"){
    if(G.ph!=="peek") return fail("The cards are already turned up.");
    i=m.i; if(!intIn(i,0,a.length-1)) return fail("No such card.");
    sl=a[i]; if(sl.up) return fail("That card is already face up.");
    sl.up=true; G.pk[s]--;
    ev.push({k:"peek",s:s,i:i,card:sl.card});
    if(!G.nolog) log(G,nm(G,s)+" turns up the "+shortName(sl.card)+".","peek",s);
    var more=needList(G);
    if(!more.length){ G.ph="draw"; G.cur=G.first; ev.push({k:"turn",s:G.cur}); } else ev.push({k:"turn",s:more[0]});
    return {ok:true,ev:ev};
  }
  if(G.ph==="peek") return fail("Turn your cards up first.");
  if(t==="draw"){
    if(G.ph!=="draw") return fail("You have already drawn.");
    var from=m.from;
    if(from!=="stock"&&from!=="discard") return fail("Draw from the stock or the discard pile.");
    if(from==="stock"){
      if(!canStock(G)) return fail("The stock is empty.");
      c=takeStock(G,ev); st.fromStock++;
    } else {
      if(!canDiscard(G)) return fail("The discard pile is empty.");
      c=G.discard.pop(); st.fromDiscard++;
    }
    G.drawn=c; G.from=from; G.ph="place";
    ev.push({k:"draw",s:s,from:from,card:c,pub:from==="discard"});
    if(!G.nolog) log(G,nm(G,s)+(from==="stock"?" draws from the stock.":" takes the "+shortName(c)+" from the discard pile."),"draw",s);
    ev.push({k:"turn",s:s});
    return {ok:true,ev:ev};
  }
  if(G.ph!=="place") return fail("Draw a card first.");
  if(t==="swap"){
    i=m.i; if(!intIn(i,0,a.length-1)) return fail("No such card.");
    sl=a[i]; var was=sl.up?"up":"down", old=sl.card, nw=G.drawn;
    sl.card=nw; sl.up=true; G.discard.push(old); G.drawn=-1; G.from=""; G.ph="draw"; st.swaps++;
    ev.push({k:"swap",s:s,i:i,out:old,"in":nw,was:was});
    if(!G.nolog) log(G,nm(G,s)+" swaps the "+shortName(nw)+" for "+(was==="up"?"the "+shortName(old):"a face-down card ("+shortName(old)+")")+".","swap",s);
    checkOut(G,s,ev);
    endTurn(G,s,ev);
    return {ok:true,ev:ev};
  }
  if(G.from!=="stock") return fail("A card taken from the discard pile must be swapped in.");
  if(t==="discard"){
    if(!discardAllowed(G,s)) return fail("You must turn one of your face-down cards up when you discard.");
    c=G.drawn; G.discard.push(c); G.drawn=-1; G.from=""; G.ph="draw"; st.discards++;
    ev.push({k:"discard",s:s,card:c});
    if(!G.nolog) log(G,nm(G,s)+" discards the "+shortName(c)+".","discard",s);
    endTurn(G,s,ev);
    return {ok:true,ev:ev};
  }
  /* flip */
  if(!flipAllowed(G)) return fail("You may only swap or discard.");
  i=m.i; if(!intIn(i,0,a.length-1)) return fail("No such card.");
  sl=a[i]; if(sl.up) return fail("Turn up one of your face-down cards.");
  c=G.drawn; G.discard.push(c); G.drawn=-1; G.from=""; G.ph="draw"; sl.up=true; st.flips++; st.discards++;
  ev.push({k:"discard",s:s,card:c}); ev.push({k:"flip",s:s,i:i,card:sl.card});
  if(!G.nolog) log(G,nm(G,s)+" discards the "+shortName(c)+" and turns up the "+shortName(sl.card)+".","flip",s);
  checkOut(G,s,ev);
  endTurn(G,s,ev);
  return {ok:true,ev:ev};
}

/* ---------------- a sound plain move (a quiet or away seat, Auto-play) ----------------
   Hard / expert seats ask the Brain when brain.js is loaded (opt.plain forces the plain move). Otherwise a small value rule that reads only what the seat can see (its face-up cards,
   the top of the discard pile, the card it drew): turn up cards in different columns, take a low discard (or one that pairs), swap a high known card or a face-down cell for a
   low card, discard high stock cards. Deterministic, never touches G.rs. */
function expectHidden(G){ return 5; }   // a plain guess of a face-down card (the mean of a deck is 5.5 with the standard values; the brain counts the cards exactly)
function bestCell(G,s,card){
  /* the cell where the card gains most: a known cell gains (its value - the new value), a hidden cell (the guess - the new value); a card that completes a column pair gains the whole column
     (six-card, pairs in a column); breaking a pair that stands loses it; null if nothing gains */
  var o=G.o, vt=valTable(o), a=G.grid[s], i, best=-1, bg=0, v=vt[card%54], C=G.cols, g, j, cur, pairCol=(o.version==="six"&&o.pairs==="column");
  for(i=0;i<a.length;i++){
    cur=a[i].up?vt[a[i].card%54]:expectHidden(G);
    g=cur-v;
    if(pairCol){
      j=(i<C)?i+C:i-C;
      if(a[j].up&&a[i].up&&rank(a[i].card)===rank(a[j].card)) g=(rank(card)===rank(a[i].card))?0:-(v+vt[a[j].card%54]);   // a pair stands: do not break it
      else if(a[j].up&&rank(a[j].card)===rank(card)) g=cur+vt[a[j].card%54];                                              // the card completes a pair
    }
    if(g>bg+1e-9){ bg=g; best=i; }
  }
  return best>=0?{i:best,g:bg}:null;
}
function defaultMove(G,s,opt){
  if(s==null) s=turnOf(G);
  var L=legal(G,s); if(!L.length) return null;
  var p=G.players[s];
  if(!(opt&&opt.plain)&&GF.Brain&&GF.Brain.decide&&p&&(p.skill==="hard"||p.skill==="expert")){
    try{ var bm=GF.Brain.decide(G,s); if(bm&&L.some(function(q){ return q.t===bm.t&&q.i===bm.i&&q.from===bm.from; })) return bm; }catch(e){}
  }
  var first=L[0], a=G.grid[s], vt=valTable(G.o), i;
  if(first.t==="deal") return first;
  if(first.t==="peek"){
    for(i=0;i<L.length;i++){ var col=L[i].i%G.cols, clash=false, j; for(j=0;j<a.length;j++) if(a[j].up&&j%G.cols===col) clash=true; if(!clash) return L[i]; }
    return first;
  }
  if(G.ph==="draw"){
    var top=topOf(G), want=false;
    if(top>=0){ var v=vt[top%54], bc=bestCell(G,s,top); want=v<=2||(bc&&bc.g>=4); }
    for(i=0;i<L.length;i++) if(L[i].t==="draw"&&((L[i].from==="discard")===want)) return L[i];
    return first;
  }
  var card=G.drawn, bc2=bestCell(G,s,card), vc=vt[card%54];
  if(G.from==="discard"){ if(bc2) return {t:"swap",s:s,i:bc2.i}; var bi=0, bv=-1e9; for(i=0;i<a.length;i++){ var cv=a[i].up?vt[a[i].card%54]:5; if(cv>bv){ bv=cv; bi=i; } } return {t:"swap",s:s,i:bi}; }
  if(bc2&&(bc2.g>=1||vc<=2)) return {t:"swap",s:s,i:bc2.i};
  for(i=0;i<L.length;i++) if(L[i].t==="discard") return L[i];
  for(i=0;i<L.length;i++) if(L[i].t==="flip") return L[i];
  if(bc2) return {t:"swap",s:s,i:bc2.i};
  return L[0];
}

/* ---------------- standings: places by the lowest total; equal totals share a place ---------------- */
function standings(G){
  var rows=G.players.map(function(p,s){
    return {s:s,name:p.name,human:p.human,color:p.color,score:G.tot[s],holes:p.st.holes,wins:p.st.wins,best:p.st.best,cancels:p.st.cancels,outs:p.st.outs,
      hole:G.hs.map(function(h){ return h[s]; }),win:G.over&&G.winners.indexOf(s)>=0,place:0};
  });
  rows.sort(function(a,b){
    if(a.score!==b.score) return a.score-b.score;
    if(a.wins!==b.wins) return b.wins-a.wins;
    return a.s-b.s;
  });
  rows.forEach(function(r,i){ r.place=(i>0&&r.score===rows[i-1].score)?rows[i-1].place:i+1; });
  return rows;
}

/* ---------------- snapshot (Party phones; seat -1 = the TV): the face-up cards of everyone, never a face-down card ---------------- */
function snapshot(G,seat){
  var me=(typeof seat==="number"&&seat>=0&&seat<G.n)?seat:-1;
  var rd=G.rd?JSON.parse(JSON.stringify(G.rd)):null;
  var placing=G.ph==="place", pubDrawn=placing&&(G.from==="discard"||G.cur===me);
  return {v:G.v,id:"golf",o:JSON.parse(JSON.stringify(G.o)),n:G.n,me:me,nd:G.nd,total:G.total,rows:G.rows,cols:G.cols,cells:G.cells,
    hole:G.hole,holes:G.o.holes,dealer:G.dealer,
    players:G.players.map(function(p,s){ var up=0, i; for(i=0;i<G.grid[s].length;i++) if(G.grid[s][i].up) up++; return {s:s,name:p.name,human:p.human,color:p.color,skill:p.skill,up:up,down:G.grid[s].length-up,tot:G.tot[s],st:JSON.parse(JSON.stringify(p.st))}; }),
    grids:G.grid.map(function(a){ return a.map(function(x){ return {up:x.up,card:x.up?x.card:-1}; }); }),
    discard:G.discard.slice(),top:topOf(G),stockN:G.stock.length,
    drawn:pubDrawn?G.drawn:-1,from:placing?G.from:"",placing:placing,
    cur:G.cur,ph:G.ph,need:needList(G),pk:G.pk.slice(),first:firstPlayer(G),firstSeat:G.first,out:G.out,left:G.left,final:G.out>=0,turns:G.turns,
    hs:G.hs.map(function(h){ return h.slice(); }),tot:G.tot.slice(),rd:rd,over:G.over,winner:G.winner,winners:G.winners.slice(),why:G.why,standings:standings(G),
    log:G.log.slice(-8).map(function(e){ return e.t; }),legal:me>=0?legal(G,me):[],yourTurn:me>=0&&needList(G).indexOf(me)>=0};
}

/* ---------------- invariants (tests, fuzz): [] = fine ---------------- */
function check(G){
  var err=[], o=G.o, s, i, all, seen={};
  if(G.v!==VER) err.push("save version");
  if(!G.players||G.n!==G.players.length||G.n<MINP||G.n>MAXP) err.push("player count "+G.n);
  if(!versionOf(o.version)){ err.push("version"); return err; }
  if(!Array.isArray(G.grid)||G.grid.length!==G.n){ err.push("grids"); return err; }
  if(G.rows*G.cols!==G.cells||G.cells!==dimsOf(o).cells) err.push("grid size");
  for(s=0;s<G.n;s++) if(G.grid[s].length!==G.cells) err.push("seat "+s+" has "+G.grid[s].length+" cells");
  all=[]; G.grid.forEach(function(a){ a.forEach(function(x){ all.push(x.card); }); });
  all=all.concat(G.stock,G.discard,G.aside||[]); if(G.drawn>=0) all.push(G.drawn);
  if(all.length!==G.total) err.push("card count "+all.length+" of "+G.total);
  all.forEach(function(id){
    var b=id%54, ok=typeof id==="number"&&id===Math.floor(id)&&id>=0&&copyOf(id)<G.nd&&(b<52||(b<54&&o.jokers!=="off"));
    if(!ok) err.push("bad card "+id); else { if(seen[id]) err.push("card twice "+id); seen[id]=1; }
  });
  G.grid.forEach(function(a,k){ a.forEach(function(x,j){ if(typeof x.up!=="boolean") err.push("slot up flag "+k+"/"+j); }); });
  if(G.tot.length!==G.n) err.push("totals length");
  var sum=[]; for(s=0;s<G.n;s++) sum.push(0);
  G.hs.forEach(function(h){ if(h.length!==G.n) err.push("hole scores length"); h.forEach(function(v,k){ if(typeof v!=="number"||v!==Math.floor(v)) err.push("hole score "+v); sum[k]+=v; }); });
  for(s=0;s<G.n;s++) if(sum[s]!==G.tot[s]) err.push("total "+s+" "+G.tot[s]+" vs the holes "+sum[s]);
  if(G.hs.length!==(G.ph==="peek"||G.ph==="draw"||G.ph==="place"?G.hole-1:G.hole)) err.push("holes played "+G.hs.length+" at hole "+G.hole+" ph "+G.ph);
  if(WHYS.indexOf(G.rd?G.rd.why:"")<0) err.push("hole why");
  if(G.log&&G.nolog!==true&&G.log.length>60) err.push("log too long");
  if(G.pk.length!==G.n) err.push("pk length");
  if(G.ph==="peek"||G.ph==="draw"||G.ph==="place"){
    if(G.over) err.push("over in play");
    if(G.ph==="peek"){
      if(!needList(G).length) err.push("peek phase with nobody to turn up");
      for(s=0;s<G.n;s++){ var up=0; G.grid[s].forEach(function(x){ if(x.up) up++; }); if(up+G.pk[s]!==peekCount(o)) err.push("peeks seat "+s+": "+up+" up and "+G.pk[s]+" to go"); }
      if(G.drawn!==-1) err.push("a drawn card in the peek phase");
    } else {
      for(s=0;s<G.n;s++) if(G.pk[s]!==0) err.push("peeks left in play");
      if(!seatOk(G,G.cur)) err.push("bad cur");
      else if(!legal(G,G.cur).length) err.push("the turn rests on seat "+G.cur+" who has no move");
      if(G.ph==="place"&&(G.drawn<0||(G.from!=="stock"&&G.from!=="discard"))) err.push("place without a drawn card");
      if(G.ph==="draw"&&(G.drawn!==-1||G.from!=="")) err.push("draw with a drawn card");
      if(G.turns>CAP) err.push("past the cap");
    }
    if(G.out>=0){
      if(!allUp(G,G.out)) err.push("out seat has face-down cards");
      if(!(G.left>=0&&G.left<=G.n-1)) err.push("left "+G.left);
      if(G.ph==="peek") err.push("out in the peek phase");
    } else {
      if(G.left!==0) err.push("left without an out seat");
      for(s=0;s<G.n;s++) if(allUp(G,s)) err.push("seat "+s+" is all face up but nobody went out");
    }
  } else if(G.ph==="between"){
    if(G.over||!G.rd) err.push("between without a result"); if(!seatOk(G,G.nx)) err.push("bad next dealer");
    for(s=0;s<G.n;s++) if(!allUp(G,s)) err.push("hole over with face-down cards");
  } else if(G.ph==="over"){
    if(!G.over||!G.winners.length||G.winners.indexOf(G.winner)<0) err.push("over without a winner");
    if(G.hole!==o.holes) err.push("over at hole "+G.hole+" of "+o.holes);
  } else err.push("phase "+G.ph);
  if(G.over&&G.ph!=="over") err.push("over but phase "+G.ph);
  if(G.rd){
    G.rd.scores.forEach(function(v,k){ if(G.hs[G.rd.hole-1]&&G.hs[G.rd.hole-1][k]!==v) err.push("rd scores vs hs"); });
    if(!G.rd.winners.length) err.push("hole without a winner");
  }
  for(s=0;s<G.n;s++){ var p=G.players[s]; if(!p||typeof p.name!=="string") err.push("player "+s); }
  return err;
}

/* ---------------- tests only ----------------
   _rig(G, {grid:[[ids]...] or [[{card,up}]...], up:[[bool...]...], stock:[ids top LAST], discard:[ids bottom first], drawn, from, ph, cur, first, out, left, hole, tot, hs, pk, nx, dealer}) sets the table;
   every card not named goes to G.aside (test-only, counted by check()). A grid entry that is a number is a face-down card unless r.up says otherwise. */
function rig(G,r){
  var used={}, all=[], s, k, i;
  G.grid.forEach(function(a){ a.forEach(function(x){ all.push(x.card); }); }); all=all.concat(G.stock,G.discard,G.aside||[]); if(G.drawn>=0) all.push(G.drawn);
  G.grid=r.grid.map(function(a,sd){ return a.map(function(x,j){
    var card=typeof x==="number"?x:x.card, up=typeof x==="number"?!!(r.up&&r.up[sd]&&r.up[sd][j]):!!x.up; used[card]=1; return {card:card,up:up}; }); });
  G.discard=(r.discard||[]).slice(); G.discard.forEach(function(id){ used[id]=1; });
  G.stock=(r.stock||[]).slice(); G.stock.forEach(function(id){ used[id]=1; });
  G.drawn=r.drawn!=null?r.drawn:-1; if(G.drawn>=0) used[G.drawn]=1;
  G.aside=all.filter(function(id){ return !used[id]; });
  G.from=r.from||""; G.ph=r.ph||"draw"; G.cur=r.cur!=null?r.cur:0; G.first=r.first!=null?r.first:G.cur;
  G.out=r.out!=null?r.out:-1; G.left=r.left||0; G.over=false; G.winner=-1; G.winners=[]; G.why=""; G.turns=r.turns||0; G.rd=null;
  G.pk=r.pk?r.pk.slice():G.grid.map(function(){ return 0; });
  if(r.hole!=null) G.hole=r.hole;
  if(r.hs) G.hs=r.hs.map(function(h){ return h.slice(); });
  if(r.tot) G.tot=r.tot.slice();
  if(r.dealer!=null) G.dealer=r.dealer;
  if(r.nx!=null) G.nx=r.nx;
  return G;
}

GF.Engine={VER:VER,MINP:MINP,MAXP:MAXP,CAP:CAP,WHYS:WHYS,SUITS:SUITS,SYM:SYM,
  VERSIONS:VERSIONS,HOUSE:HOUSE,HDESC:HDESC,houseFor:houseFor,houseRows:houseRows,
  defaultOpts:defaultOpts,mergeOpts:mergeOpts,versionOf:versionOf,versionOpts:versionOpts,normalize:normalize,maxPlayers:maxPlayers,describe:describe,
  deckCount:deckCount,dealCount:dealCount,dimsOf:dimsOf,peekCount:peekCount,linesOf:linesOf,valTable:valTable,
  base:base,copyOf:copyOf,rank:rank,rank1:rank1,suitIx:suitIx,suit:suit,isJoker:isJoker,value:cardValue,points:cardValue,rankLabel:rankLabel,cardName:cardName,shortName:shortName,cid:cid,
  scoreCards:scoreCards,outScores:outScores,
  newGame:newGame,legal:legal,apply:apply,need:needList,turnOf:turnOf,defaultMove:defaultMove,firstPlayer:firstPlayer,dealSeq:dealSeq,standings:standings,snapshot:snapshot,check:check,
  canStock:canStock,canDiscard:canDiscard,discardAllowed:discardAllowed,flipAllowed:flipAllowed,topOf:topOf,clone:clone,allUp:allUp,downCount:downCount,
  _rig:rig,_rnd:rnd,_shuffle:shuffle};
if(typeof module!=="undefined"&&module.exports) module.exports=GF.Engine;
/* browsers: bring in the brain right after this file (the page and the Party pages all load engine.js); a failed load = computers still play (defaultMove) */
if(typeof document!=="undefined"&&document.currentScript&&document.currentScript.src&&document.readyState==="loading"&&!GF.Brain){
  try{ document.write('<script src="'+document.currentScript.src.replace(/engine\.js(\?.*)?$/,"brain.js")+'"><\/script>'); }catch(e){}
}
})(typeof window!=="undefined"?window:globalThis);
