/* TRASH (also called Garbage; the card game) - pure rules engine (no DOM). Node: module.exports = Trash.Engine; browser: window.Trash.Engine.
   Rules: BG_audit/games/trash/RULES.md (researched 2026-12-18; source keys PAG BIC OGR CRP PSY PPG WHH WDW MPL LHJ BBT PWR are listed there). Trash is a folk children's game with no official rule sheet:
   the overlap of the sheets is the default and every other reading is a House row (HOUSE below). Not the dice game "Garbage", not "Trash" as a name for the discard pile.
   Versions (both documented completely in RULES.md):
     classic  Classic Trash: Jacks are wild, Queens and Kings end the turn.
     kings    Kings wild: Kings are wild, Jacks and Queens end the turn (MPL, LHJ, WDW, BBT, Pagat's variation).
   Every player has a layout of face-down cards in rows of five (10 at first): slot 0 is the Ace slot, slot 1 the Two ... slot 9 the Ten. A turn: draw the top card of the stock or the top card of the discard
   pile, put it face up in its own slot (the face-down card there is turned up and becomes the card in your hand, which you place the same way) until you hold a card you cannot place (a Queen or King, or a
   number whose slot is already right); that card goes on the discard pile and the turn passes. A wild card goes on any face-down slot, and a number card may replace a wild card that sits in its slot
   (the wild card is then placed on another face-down slot). The first player to turn every slot face up wins the round; the winner plays the next round with one card fewer (slots Ace to Nine ...). A player
   who completes a layout of ONE card (an Ace or a wild card) wins the game.
   State G is plain JSON (saves + Party); G.v is the save-shape version; the RNG state is G.rs (mulberry32): every shuffle (the draw for the first player, each deal, a reshuffled stock) comes from it, so a seed
   plus the move list replays the whole game and JSON.stringify(G) and back continues identically.
   CARDS: id = copy*54 + base, base 0..51 = suit*13 + (rank-2), suits S H D C (0..3), ranks 2..14 (Ace = 14); base 52 and 53 are the two Jokers of a deck copy (rank 0, suit 4; only with o.jokers "on").
     (the same id -> face mapping as crazy8s/engine.js and golf/engine.js, so one card-art module serves all three)
   G.sz[s] = the size of seat s's layout this round (10 .. 1); G.grid[s] = its slots {card:id, up:true|false} (slot i takes rank i+1; row floor(i/5), column i%5; a face-down card is in G.grid but never in a snapshot)
   G.stock (top = last), G.discard (face-up pile, top = last), G.held = the card the seat to act holds (-1 = none; it is face up and public), G.from = "stock" | "discard" | "" (where the turn's first card came from)
   G.round = the round being played (1-based), G.ph = "draw" | "place" | "between" | "over", G.cur = the seat to act, G.first = the seat that plays first this round, G.dealer = the seat before it, G.nx = the seat that
   plays first NEXT round and sends the {t:"deal"} move, G.out = the seat that first completed its layout this round (-1 = nobody yet), G.win = every seat that completed it (in order), G.xl[s] = extra turns seat s
   still has after G.out (House "lastTurn"), G.turns = turns played this round, G.chain = cards placed in the current turn, G.wins[s] = rounds won, G.stamp[s] = the round in which seat s reached its size,
   G.hist = the winners of every finished round, G.rd = the last round's result (public once it is over): {round,why,out,win,sz,nsz,grids,turns,over}.
   Moves (apply(G, m) -> {ok, msg, ev}; anything odd, stray fields included, is refused and changes nothing):
     {t:"draw", s, from}       from = "stock" | "discard"
     {t:"place", s, slot}      the card in hand goes face up on slot (a number card: only its own slot; a wild card: any face-down slot); the card that was there is now in your hand
     {t:"discard", s}          only when the card in hand cannot be placed: it goes on the discard pile and the turn passes
     {t:"deal", s}             between rounds: seat G.nx (the next first player) deals the next round
   Events (in order, for a page or a Party TV to animate; every card id is the real one; every card is public the moment it is drawn or turned up):
     deal {round,first,dealer,sz,nd}, start {card} (House: the first discard turned up), draw {s,from,card,pub}, place {s,slot,card,revealed,was:"down"|"wild"} (revealed = the card now in your hand: the one that was face down
     in the slot, now turned up, or the wild card you replaced), reshuffle {n}, discard {s,card,end} (end = true: the card in hand when a layout was completed), out {s,final} (the first seat to complete; final = extra turns
     the others still have), done {s} (another seat completed during extra turns), reveal {s,cards:[{i,card}],correct} (House "reveal": the face-down cards turned up at the end of a round), roundover {round,why,win,sz,nsz,out},
     over {winner,winners,places:[{s,place,score}]}, turn {s}.
     The last event of a running game is a turn (or the roundover of ph "between"); a finished game ends with exactly one over.
   Hidden information: the ONLY hidden things are the face-down cards (of every seat, the seat's own included) and the order of the stock. snapshot(G, seat) shows everything else (it is the same for every seat except
   me, legal and yourTurn); the face-down cards, the stock order and the RNG never leave the engine (the round's end does not reveal them unless House "reveal" turns them up; the next deal reshuffles every card).
   Party: dealSeq(G[, first]) lists the seat that receives each dealt card, in order (the deal animation; between rounds use dealSeq(G, G.nx));
   need(G) / turnOf(G) say who acts; forced(G,s) = the only legal move (most steps of a turn are forced: a page may play them after a short pause); a quiet seat plays defaultMove(G, s) (a sound plain move;
   hard / expert seats ask the Brain when brain.js is loaded); everything needed to resume a game is in G. */
(function(g){
"use strict";
var TR=g.Trash=g.Trash||{};
var VER=1, MINP=2, MAXP=6, CAP=600, RCAP=150, COLS=5, FULL=10;
var SUITS=["S","H","D","C"], SYM={S:"♠",H:"♥",D:"♦",C:"♣"};
var RNAME={11:"Jack",12:"Queen",13:"King",14:"Ace"}, SNAME={S:"Spades",H:"Hearts",D:"Diamonds",C:"Clubs"};
var WILDS=["auto","face"], JOKERS=["off","on"], TAKES=["on","off"], STARTS=["none","turn"], LASTS=["none","one","three"], REVEALS=["off","on"], NEXTS=["winner","left"], SHRINKS=["winner","losers"], LENGTHS=["full","six","d5","d10","d20"];
var WHYS=["","out","cap","stock"], GWHYS=["","full","length","cap"];
function hasOwn(o,k){ return Object.prototype.hasOwnProperty.call(o,k); }

/* ---------------- cards ---------------- */
function base(id){ return id%54; }
function copyOf(id){ return (id/54)|0; }
function isJoker(id){ return id%54>=52; }
function rank(id){ var b=id%54; return b>=52?0:2+b%13; }              // 2..14 (Ace = 14), 0 = a Joker
function rank1(id){ var r=rank(id); return r===14?1:r; }               // Ace low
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
/* the slot rank of a card: 1 (Ace) .. 10, 0 = Jack, Queen, King, Joker (never a number card) */
function pipOf(id){ var b=id%54; if(b>=52) return 0; var r=2+b%13; return r===14?1:(r<=10?r:0); }
var WT={};
function wildTable(o){
  var key=o.version+"|"+o.wild+"|"+o.jokers, t=WT[key];
  if(t) return t;
  t=[]; var b, r, w;
  for(b=0;b<54;b++){
    if(b>=52) w=o.jokers==="on";
    else { r=2+b%13; w=o.wild==="face"?(r>=11&&r<=13):(o.version==="kings"?r===13:r===11); }
    t.push(w);
  }
  WT[key]=t; return t;
}
function isWild(o,id){ return wildTable(o)[id%54]; }

/* ---------------- RNG (mulberry32, state in G.rs) ---------------- */
function rnd(G){ var t=(G.rs=(G.rs+0x6D2B79F5)>>>0); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }
function rint(G,n){ return Math.floor(rnd(G)*n); }
function shuffle(G,a){ for(var i=a.length-1;i>0;i--){ var j=Math.floor(rnd(G)*(i+1)), t=a[i]; a[i]=a[j]; a[j]=t; } return a; }

/* ---------------- options / versions ---------------- */
function defaultOpts(){
  return {
    version:"classic",
    wild:"auto",        // the Version's wild card (Jack in Classic, King in Kings wild) [all] | face = Jack, Queen and King all wild [PAG CRP]
    jokers:"off",       // off [BIC OGR PAG CRP] | on = two wild Jokers a deck [PAG CRP WHH]
    decks:"auto",       // auto = 1 deck for 2 players, 2 for 3-4, 3 for 5-6 [BIC OGR PAG CRP] | 1 | 2 | 3
    take:"on",          // the top of the discard pile may be drawn [BIC OGR PAG PPG] | off = stock only (House)
    start:"none",       // no first discard: the first player draws from the stock [BIC OGR PAG CRP] | turn = the top of the stock starts the discard pile [PSY PPG LHJ PWR]
    lastTurn:"none",    // the round ends when a layout is complete [BIC OGR PAG CRP PSY PPG] | one = everyone else plays one more turn [PWR MPL WDW] | three [PAG Inge M, two players]
    reveal:"off",       // the other layouts stay face down [all] | on = turned up; an all-correct layout also reduces [PAG Inge M, WHH]
    next:"winner",      // the winner of a round plays first in the next [BIC OGR PAG CRP] | left = the first turn rotates clockwise [PAG]
    shrink:"winner",    // the winner plays the next round with one card fewer [all sources] | losers = everybody else does (House: the brief's reading, in no source)
    length:"full",      // play until a player wins at one card [BIC OGR PAG CRP] | six = first to reduce to six cards wins [OGR PAG] | d5 d10 d20 = a fixed number of rounds, fewest cards wins [PAG; five is House]
    reshuffle:true      // the stock runs out: the discards but the top card become the stock [BIC OGR PAG] | false = the round ends with no winner (House)
  };
}
function mergeOpts(o){ var d=defaultOpts(), k; for(k in (o||{})) if(o[k]!==undefined&&hasOwn(d,k)&&hasOwn(o,k)) d[k]=o[k]; return d; }
var VERSIONS=[
  {id:"classic",name:"Classic Trash",tag:"Jacks wild - Queens and Kings end your turn",
    desc:"Be the first to turn all your cards face up, Ace to Ten, in order. Your cards start face down in two rows of five: the top left is the Ace slot, the next the Two, and so on to the Ten. On your turn draw the top of the stock or the top of the discard pile. A card from Ace to Ten goes face up in its own slot; the face-down card that was there is turned up and goes in ITS slot, and so on until you turn up a card that cannot go (a Queen, a King, or a number whose slot is already right): put it on the discard pile and the turn passes. A Jack is wild: it goes on any face-down slot, and a number card may replace a Jack in its slot (move the Jack to another face-down slot). The winner of a round plays the next one with one card fewer (Ace to Nine, then Ace to Eight ...) and plays first. Whoever wins a round with just the Ace slot left wins the game.",
    opts:{},lock:[]},
  {id:"kings",name:"Kings wild",tag:"Kings wild - Jacks and Queens end your turn",
    desc:"Trash with the wild card changed: the King is wild and fits any face-down slot, while Jacks and Queens are trash and end your turn (some families play it this way). Everything else is as in Classic Trash: ten face-down cards, Ace to Ten, chain the cards you turn up, the winner of a round plays the next with one card fewer, and whoever wins a round with just the Ace slot left wins the game.",
    opts:{},lock:[]}
];
/* [key, label, type, choices, house (1 = tag "House"), versions it applies to (null = all), minimum players, needs (a key that must be on), tag text] */
var HOUSE=[
  ["wild","Wild cards","choice",[["auto","The Version's wild card (standard)"],["face","Jack, Queen and King are all wild"]],0,null,0,null,"Published variant"],
  ["jokers","Jokers","choice",[["off","No jokers (standard)"],["on","Two wild jokers a deck"]],0,null,0,null,"Published variant"],
  ["decks","Decks of cards","choice",[["auto","One deck for 2 players, two for 3-4, three for 5-6 (standard)"],[1,"One deck"],[2,"Two decks"],[3,"Three decks"]],0,null,0,null,"Published"],
  ["take","Drawing from the discard pile","choice",[["on","You may take the top of the discard pile (standard)"],["off","Stock only"]],1,null,0,null,"House"],
  ["start","The first discard","choice",[["none","Nothing is turned up: the first player draws from the stock (standard)"],["turn","The top card of the stock is turned up to start the discard pile"]],0,null,0,null,"Published variant"],
  ["lastTurn","When a player completes a layout","choice",[["none","The round ends at once (standard)"],["one","Everyone else plays one more turn"],["three","Everyone else plays three more turns"]],0,null,0,null,"Published variants"],
  ["reveal","At the end of a round","choice",[["off","The other layouts stay face down (standard)"],["on","The others turn their cards up; a layout that is all correct also reduces"]],0,null,0,null,"Published variant"],
  ["next","Who plays first in the next round","choice",[["winner","The winner of the last round (standard)"],["left","The turn to start rotates clockwise"]],0,null,0,null,"Published variant"],
  ["shrink","Whose layout shrinks","choice",[["winner","The winner of a round plays the next one with a card fewer (standard)"],["losers","Everybody except the winner plays the next round with a card fewer"]],1,null,0,null,"House"],
  ["length","Length of the game","choice",[["full","Play until a player wins at one card (standard)"],["six","The first to reduce to six cards wins"],["d5","Five rounds, the fewest cards wins"],["d10","Ten rounds, the fewest cards wins"],["d20","Twenty rounds, the fewest cards wins"]],0,null,0,null,"Six cards and fixed rounds are published; five rounds is House"],
  ["reshuffle","When the stock runs out, shuffle the discards into a new stock","bool",null,0,null,0,null,"Published (off = the round ends with no winner)"]
];
var HDESC={
  wild:"Bicycle, Pagat and CardRules+: Jacks are wild (Classic). Some play Kings wild instead (Version 2). Pagat and CardRules+ also describe all picture cards wild: then only numbers whose slot is right, or numbers beyond your layout, end the turn.",
  jokers:"Pagat, CardRules+ and wikiHow: some add two Jokers a deck as extra wild cards.",
  decks:"Bicycle, Official Game Rules, Pagat and CardRules+: one deck for two players, two decks for three or four, three for five or six. wikiHow and What Do We Do All Day use one deck up to three players. With fewer decks than the deal needs the engine adds one.",
  take:"Every sheet lets a later turn start with the top card of the discard pile. House: stock only.",
  start:"Bicycle, Official Game Rules, Pagat and CardRules+: the first player draws from the stock and the discard pile starts empty. PlayParty, PsyCat, LittleHaloJ: the top card of the stock is turned up to start it.",
  lastTurn:"Bicycle, Pagat and CardRules+: the first player to finish wins at once. PlayWithRules, MPL Games and What Do We Do All Day: everyone else gets one last turn to tie (everyone who finishes then reduces). Pagat (Inge M, two players): three free draws for the loser.",
  reveal:"Pagat (Inge M) and wikiHow: at the end of a round the others turn their face-down cards up; a player whose cards are all in the right slots also reduces for the next deal.",
  next:"Bicycle, Pagat and CardRules+: the winner of a hand plays first in the next. Pagat: some rotate the turn clockwise instead.",
  shrink:"Every sheet (Bicycle, Pagat, Official Game Rules, PsyCat, CardRules+, wikiHow): the WINNER of the round has one card fewer next round. House: everybody else has one card fewer.",
  length:"Bicycle and Pagat: the game goes on until a player wins a round holding only the Ace slot. Official Game Rules and Pagat: a shorter game ends when a player first reduces to a set number of cards (six); or a fixed number of deals, then the smallest layout wins.",
  reshuffle:"Bicycle and Pagat: when the stock runs out the discards, except the top card, are shuffled into a new stock. Off: the round ends with no winner (House)."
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
function houseRows(version,n,o){
  var out=[];
  HOUSE.forEach(function(h){ if(houseFor(h,version,n,o)) out.push(h); });
  return out;
}
function maxPlayers(){ return MAXP; }
function perDeck(o){ return 52+(o.jokers==="on"?2:0); }
/* the decks used: the option (auto: 2 players 1, 3-4 players 2, 5-6 players 3), but never fewer than the deal needs (a stock of at least 12 cards after a full deal) */
function deckCount(o,n){
  n=n||2; var d=+o.decks, nd=(d===1||d===2||d===3)?d:(n<=2?1:n<=4?2:3), need=n*FULL+12;
  while(nd*perDeck(o)<need&&nd<5) nd++;
  return nd;
}
function dealCount(o,n){ return (n||2)*FULL; }
/* makes every combination of options legal */
function normalize(o,n){
  var v=versionOf(o.version); if(!v){ o.version="classic"; v=VERSIONS[0]; }
  var d=defaultOpts();
  if(WILDS.indexOf(o.wild)<0) o.wild="auto";
  if(JOKERS.indexOf(o.jokers)<0) o.jokers="off";
  if(TAKES.indexOf(o.take)<0) o.take="on";
  if(STARTS.indexOf(o.start)<0) o.start="none";
  if(LASTS.indexOf(o.lastTurn)<0) o.lastTurn="none";
  if(REVEALS.indexOf(o.reveal)<0) o.reveal="off";
  if(NEXTS.indexOf(o.next)<0) o.next="winner";
  if(SHRINKS.indexOf(o.shrink)<0) o.shrink="winner";
  if(LENGTHS.indexOf(o.length)<0) o.length="full";
  o.reshuffle=!!o.reshuffle;
  var dk=+o.decks; o.decks=(dk===1||dk===2||dk===3)?dk:"auto";
  (v.lock||[]).forEach(function(key){ o[key]=d[key]; });
  if(n){ var nd=deckCount(o,n); if(o.decks!=="auto"&&o.decks<nd) o.decks=nd; }
  return o;
}
function wildName(o){ return o.wild==="face"?"Jack, Queen and King":(o.version==="kings"?"King":"Jack"); }
function describe(o,n){
  var v=versionOf(o.version)||VERSIONS[0], s=v.name+", "+wildName(o)+" wild";
  if(o.jokers==="on") s+=", jokers";
  if(o.length!=="full") s+=", "+({six:"first to six cards",d5:"five rounds",d10:"ten rounds",d20:"twenty rounds"})[o.length];
  if(o.take==="off") s+=", stock only";
  if(o.start==="turn") s+=", a first discard is turned up";
  if(o.lastTurn!=="none") s+=", everyone else plays "+(o.lastTurn==="one"?"one more turn":"three more turns");
  if(o.reveal==="on") s+=", layouts are turned up at the end";
  if(o.next==="left") s+=", the first turn rotates";
  if(o.shrink==="losers") s+=", the others shrink";
  if(!o.reshuffle) s+=", the round ends when the stock runs out";
  return s+(n?", "+deckCount(o,n)+(deckCount(o,n)===1?" deck":" decks"):"");
}

/* ---------------- helpers ---------------- */
function newStats(){ return {rounds:0,wins:0,outs:0,turns:0,placed:0,wilds:0,longest:0,fromStock:0,fromDiscard:0,discards:0}; }
function log(G,t,k,s){ G.log.push({t:t,k:k||"",s:s==null?-1:s,n:G.turns}); if(G.log.length>60) G.log.splice(0,G.log.length-60); }
function nm(G,s){ return G.players[s].name; }
function fail(msg){ return {ok:false,msg:msg,ev:[]}; }
function mod(a,n){ return ((a%n)+n)%n; }
function seatOk(G,s){ return typeof s==="number"&&s===Math.floor(s)&&s>=0&&s<G.n&&!(s===0&&1/s<0); }
function intIn(x,lo,hi){ return typeof x==="number"&&x===Math.floor(x)&&x>=lo&&x<=hi&&!(x===0&&1/x<0); }
function topOf(G){ return G.discard.length?G.discard[G.discard.length-1]:-1; }
function allUp(G,s){ var a=G.grid[s], i; for(i=0;i<a.length;i++) if(!a[i].up) return false; return true; }
function downCount(G,s){ var c=0, a=G.grid[s], i; for(i=0;i<a.length;i++) if(!a[i].up) c++; return c; }
function needList(G){
  if(G.over) return [];
  if(G.ph==="between") return [G.nx];
  return [G.cur];
}
function turnOf(G){ var n=needList(G); return n.length?n[0]:-1; }
function sumXl(G){ var t=0, i; for(i=0;i<G.n;i++) t+=G.xl[i]; return t; }
/* the slots of seat s's layout a card may be put on: [] = the card cannot be placed (it must be discarded) */
function placeSlots(G,s,card){
  var a=G.grid[s], i, L=[], p;
  if(isWild(G.o,card)){ for(i=0;i<a.length;i++) if(!a[i].up) L.push(i); return L; }
  p=pipOf(card);
  if(p>=1&&p<=a.length){ i=p-1; if(!a[i].up||isWild(G.o,a[i].card)) L.push(i); }
  return L;
}
function canPlace(G,s,card){ return placeSlots(G,s,card).length>0; }
function canStock(G){ return G.stock.length>0||(G.o.reshuffle&&G.discard.length>1); }
function canTake(G){ return G.o.take==="on"&&G.discard.length>0; }
function clone(G){
  var c={}, k;
  for(k in G){ if(k==="ai"||k==="log"||k==="players"||k==="o"||k==="grid"||k==="stock"||k==="discard"||k==="sz"||k==="win"||k==="xl"||k==="wins"||k==="stamp"||k==="hist"||k==="rd"||k==="fp"||k==="fp0"||k==="aside"||k==="winners") continue; c[k]=G[k]; }
  c.o={}; for(k in G.o) c.o[k]=G.o[k];
  c.grid=G.grid.map(function(a){ return a.map(function(x){ return {card:x.card,up:x.up}; }); });
  c.stock=G.stock.slice(); c.discard=G.discard.slice(); c.sz=G.sz.slice(); c.win=G.win.slice(); c.xl=G.xl.slice(); c.wins=G.wins.slice(); c.stamp=G.stamp.slice(); c.winners=G.winners.slice();
  c.hist=G.hist.map(function(a){ return a.slice(); });
  c.players=G.players.map(function(p){ var q={}, st={}, kk; for(kk in p) q[kk]=p[kk]; for(kk in p.st) st[kk]=p.st[kk]; q.st=st; return q; });
  c.rd=G.rd?JSON.parse(JSON.stringify(G.rd)):null; c.fp=G.fp?JSON.parse(JSON.stringify(G.fp)):null; c.fp0=null;
  if(G.aside) c.aside=G.aside.slice();
  c.log=[]; c.ai=null; c.nolog=true;
  return c;
}

/* ---------------- who plays first (RULES.md D6) ----------------
   Round 1: everyone turns a card; the HIGHEST plays first (Ace high; ties between the best cards draw again) [no source says: the card-table convention, as Crazy 8s / Golf]. After that the winner of
   the last round plays first [BIC OGR PAG CRP] (House: the turn rotates clockwise). The rounds use the BGUI.firstPlayer.resolve shape (as crazy8s and golf). */
function drawForFirst(G){
  var deck=[], i; for(i=0;i<52;i++) deck.push(i); shuffle(G,deck);
  var list=[], rounds=[], at=0;
  for(i=0;i<G.n;i++) list.push(i);
  for(var r=0;r<12;r++){
    var vals={}, best=-1, top=[];
    list.forEach(function(p){ var id=deck[at++%52]; vals[p]=id; var k=rank(id); if(k>best){ best=k; top=[p]; } else if(k===best) top.push(p); });
    rounds.push({who:list.slice(),vals:vals,top:top.slice()});
    if(top.length===1) return {first:top[0],rounds:rounds};
    list=top;
  }
  return {first:list[0],rounds:rounds};
}
function firstPlayer(G){
  var f=G.fp, p=nm(G,f.first), rule=f.rule;
  var why=rule==="high"?"Everyone turns a card. The highest card plays first (Ace is high; ties draw again)."
    :rule==="winner"?"The winner of the last round plays first."
    :rule==="left"?"The turn to start passes to the left."
    :"The first turn passes to the left.";
  return {rule:rule,mode:rule==="high"?"card":"none",rounds:JSON.parse(JSON.stringify(f.rounds||[])),winner:f.first,dealer:f.dealer,first:f.first,rank:"high",
    title:rule==="high"?"Highest card plays first":rule==="winner"?"The winner plays first":"The first turn passes to the left",
    result:{title:p+" plays first",sub:rule==="high"?"highest card":rule==="winner"?"won the last round":"the turn passes to the left"},why:why,version:G.o.version};
}

/* ---------------- a round ---------------- */
/* the seats that receive the cards of a deal, in order (a page animates the deal from this; the same shape as golf/crazy8s dealSeq): one card at a time round the table starting with the first player,
   layer by layer, a seat dropping out once its layout is full. dealSeq(G) = the deal of the round being played (G.first, G.sz); dealSeq(G, first) = the same sizes from another first seat */
function dealSeq(G,first){
  var n=G.n, a=[], k, i, sd, mx=0; if(first==null) first=G.first;
  for(i=0;i<n;i++) if(G.sz[i]>mx) mx=G.sz[i];
  for(k=0;k<mx;k++) for(i=0;i<n;i++){ sd=(first+i)%n; if(k<G.sz[sd]) a.push(sd); }
  return a;
}
function startRound(G,ev,first,rule){
  var n=G.n, o=G.o, i, k, dk=[], seq;
  G.round++; G.rd=null; delete G.aside;
  for(k=0;k<G.nd;k++){ for(i=0;i<52;i++) dk.push(k*54+i); if(o.jokers==="on"){ dk.push(k*54+52); dk.push(k*54+53); } }
  shuffle(G,dk);
  G.stock=dk; G.discard=[]; G.grid=[]; for(i=0;i<n;i++) G.grid.push([]);
  seq=dealSeq(G,first); for(k=0;k<seq.length;k++) G.grid[seq[k]].push({card:G.stock.pop(),up:false});
  if(o.start==="turn") G.discard.push(G.stock.pop());
  G.held=-1; G.from=""; G.out=-1; G.win=[]; G.xl=[]; for(i=0;i<n;i++) G.xl.push(0);
  G.turns=0; G.chain=0; G.cur=first; G.first=first; G.dealer=mod(first-1,n); G.ph="draw";
  G.fp={rule:G.round===1?G.fp0.rule:rule,dealer:G.dealer,first:first,rounds:G.round===1?G.fp0.rounds:[]};
  ev.push({k:"deal",round:G.round,first:first,dealer:G.dealer,sz:G.sz.slice(),nd:G.nd});
  if(o.start==="turn") ev.push({k:"start",card:topOf(G)});
  if(!G.nolog) log(G,"Round "+G.round+": "+nm(G,first)+" plays first"+(o.start==="turn"?"; the "+shortName(topOf(G))+" starts the discard pile.":"."),"deal",first);
  ev.push({k:"turn",s:G.cur});
}
/* a card from the stock (reshuffling the discards but the top card when the stock is empty): the card id, or -1 */
function takeStock(G,ev){
  if(!G.stock.length){
    if(!(G.o.reshuffle&&G.discard.length>1)) return -1;
    var top=G.discard.pop(), rest=G.discard; G.discard=[top]; G.stock=shuffle(G,rest);
    ev.push({k:"reshuffle",n:G.stock.length}); if(!G.nolog) log(G,"The stock is out: the discards are shuffled into a new stock.","reshuffle");
  }
  return G.stock.pop();
}
/* the standings: places 1..N, all different (RULES.md D15): the game winner(s) in the order they completed, then the smaller layout, then more rounds won, then the earlier round it was reached in, then the seat */
function standings(G){
  var rows=G.players.map(function(p,s){
    var wi=(G.over&&G.why==="full")?G.winners.indexOf(s):-1;
    return {s:s,name:p.name,human:p.human,color:p.color,score:G.sz[s],size:G.sz[s],wins:G.wins[s],rounds:p.st.rounds,stamp:G.stamp[s],win:G.over&&G.winners.indexOf(s)>=0,place:0,k:wi<0?99:wi};
  });
  rows.sort(function(a,b){
    if(a.k!==b.k) return a.k-b.k;
    if(a.size!==b.size) return a.size-b.size;
    if(a.wins!==b.wins) return b.wins-a.wins;
    if(a.stamp!==b.stamp) return a.stamp-b.stamp;
    return a.s-b.s;
  });
  rows.forEach(function(r,i){ r.place=i+1; delete r.k; });
  return rows;
}
function fitsSlot(G,i,card){ return isWild(G.o,card)||pipOf(card)===i+1; }
function finishRound(G,why,ev){
  var n=G.n, o=G.o, s, i, before=G.sz.slice(), a, rev, okAll, r;
  if(why==="out"&&o.reveal==="on"){
    for(s=0;s<n;s++){
      if(G.win.indexOf(s)>=0) continue;
      a=G.grid[s]; rev=[]; okAll=true;
      for(i=0;i<a.length;i++) if(!a[i].up){ rev.push({i:i,card:a[i].card}); if(!fitsSlot(G,i,a[i].card)) okAll=false; }
      if(rev.length){ for(i=0;i<rev.length;i++) a[rev[i].i].up=true; ev.push({k:"reveal",s:s,cards:rev,correct:okAll}); }
      if(okAll){ G.win.push(s); G.xl[s]=0; if(!G.nolog) log(G,nm(G,s)+" has every card in the right slot.","right",s); }
    }
  }
  var win=G.win.slice(), full=[], over=false, gwhy="", mn=99;
  G.hist.push(win.slice());
  for(s=0;s<n;s++) G.players[s].st.rounds++;
  win.forEach(function(w){ G.wins[w]++; G.players[w].st.wins++; });
  if(G.out>=0) G.players[G.out].st.outs++;
  if(win.length){
    win.forEach(function(w){ if(G.sz[w]===1) full.push(w); });
    if(full.length){ over=true; gwhy="full"; }
    else if(o.shrink==="winner") win.forEach(function(w){ G.sz[w]--; G.stamp[w]=G.round; });
    else for(s=0;s<n;s++) if(win.indexOf(s)<0&&G.sz[s]>1){ G.sz[s]--; G.stamp[s]=G.round; }
  }
  if(!over){
    for(s=0;s<n;s++) if(G.sz[s]<mn) mn=G.sz[s];
    if(o.length==="six"&&mn<=6){ over=true; gwhy="length"; }
    else if(o.length.charAt(0)==="d"&&G.round>=(+o.length.slice(1))){ over=true; gwhy="length"; }
    else if(G.round>=RCAP){ over=true; gwhy="cap"; }
  }
  G.rd={round:G.round,why:why,out:G.out,win:win,sz:before,nsz:G.sz.slice(),grids:G.grid.map(function(x){ return x.map(function(c){ return {up:c.up,card:c.up?c.card:-1}; }); }),turns:G.turns,over:over};
  G.ph="between"; G.held=-1; G.from=""; G.chain=0;
  ev.push({k:"roundover",round:G.round,why:why,win:win.slice(),sz:before.slice(),nsz:G.sz.slice(),out:G.out});
  if(!G.nolog) log(G,win.length?"Round "+G.round+" is over: "+win.map(function(w){ return nm(G,w); }).join(" and ")+(win.length>1?" complete":" completes")+" the layout.":"Round "+G.round+" is over with no winner.","roundover",win.length?win[0]:-1);
  G.nx=(o.next==="winner"&&G.out>=0)?G.out:(G.first+1)%n;
  if(over){
    G.over=true; G.ph="over"; G.why=gwhy;
    if(gwhy==="full"){ G.winners=full.slice(); }
    else { var st0=standings(G), b=st0[0]; G.winners=st0.filter(function(r2){ return r2.size===b.size&&r2.wins===b.wins&&r2.stamp===b.stamp; }).map(function(r2){ return r2.s; }); }
    G.winner=G.winners[0];
    var sd=standings(G);
    ev.push({k:"over",winner:G.winner,winners:G.winners.slice(),places:sd.map(function(r2){ return {s:r2.s,place:r2.place,score:r2.score}; })});
    if(!G.nolog) log(G,G.winners.map(function(w){ return nm(G,w); }).join(" and ")+(G.winners.length===1?" wins":" win")+" the game.","win",G.winner);
  }
}
/* the turn of seat s is over: who is next, or the round ends */
function endTurn(G,s,ev){
  var n=G.n, k, t, nxt=-1;
  G.turns++; G.players[s].st.turns++; if(G.chain>G.players[s].st.longest) G.players[s].st.longest=G.chain;
  G.chain=0; G.held=-1; G.from=""; G.ph="draw";
  if(G.out>=0){
    if(G.win.indexOf(s)<0&&G.xl[s]>0) G.xl[s]--;
    for(k=1;k<=n;k++){ t=(s+k)%n; if(G.win.indexOf(t)<0&&G.xl[t]>0){ nxt=t; break; } }
    if(nxt<0){ finishRound(G,"out",ev); return; }
  } else nxt=(s+1)%n;
  if(G.turns>=CAP){ finishRound(G,G.out>=0?"out":"cap",ev); return; }
  if(!canStock(G)&&!canTake(G)){ finishRound(G,G.out>=0?"out":"stock",ev); return; }
  G.cur=nxt; ev.push({k:"turn",s:G.cur});
}
/* seat s has just turned its last slot face up */
function complete(G,s,ev){
  var first=G.out<0, i;
  G.win.push(s); G.xl[s]=0;
  if(first){
    G.out=s; var t=G.o.lastTurn==="one"?1:G.o.lastTurn==="three"?3:0;
    for(i=0;i<G.n;i++) G.xl[i]=(i===s||G.win.indexOf(i)>=0)?0:t;
    ev.push({k:"out",s:s,final:sumXl(G)});
    if(!G.nolog) log(G,nm(G,s)+" has every card face up"+(t?": everyone else plays "+(t===1?"one more turn.":"three more turns."):"."),"out",s);
  } else {
    ev.push({k:"done",s:s});
    if(!G.nolog) log(G,nm(G,s)+" has every card face up too.","done",s);
  }
}

/* ---------------- a new game ---------------- */
/* players: [{name, human, skill, color}], 2..6; prev: {first} of the last game (Play again: the first turn passes to the left, no draw) */
function newGame(opts,players,seed,prev){
  var n=(players||[]).length; if(n<MINP||n>MAXP) throw new Error("Trash is for 2 to 6 players.");
  var o=normalize(mergeOpts(opts),n), nd=deckCount(o,n), i;
  var G={v:VER,id:"trash",o:o,n:n,rs:(seed==null?Math.floor(Math.random()*4294967296):seed)>>>0,nd:nd,total:nd*perDeck(o),cols:COLS,
    players:players.map(function(p,k){ return {name:String((p&&p.name)||("Player "+(k+1))),human:!!(p&&p.human),skill:(p&&p.skill)||null,color:(p&&p.color!=null)?String(p.color):null,st:newStats()}; }),
    sz:[],grid:[],stock:[],discard:[],held:-1,from:"",round:0,ph:"draw",cur:0,first:0,dealer:0,nx:0,out:-1,win:[],xl:[],turns:0,chain:0,wins:[],stamp:[],hist:[],rd:null,fp:null,fp0:null,
    over:false,winner:-1,winners:[],why:"",log:[],ai:null};
  for(i=0;i<n;i++){ G.sz.push(FULL); G.wins.push(0); G.stamp.push(0); }
  var first, pf=(prev&&prev.first!=null)?prev.first:(prev&&prev.dealer!=null?prev.dealer+1:null);
  if(pf!=null&&+pf>=0){ first=(Math.floor(+pf)+1)%n; G.fp0={rule:"left",rounds:[]}; }
  else { var dr=drawForFirst(G); first=dr.first; G.fp0={rule:"high",rounds:dr.rounds}; }
  startRound(G,[],first,"left");
  return G;
}

/* ---------------- legal moves ---------------- */
function legal(G,s){
  var L=[], sl, i;
  if(!G||G.over||!seatOk(G,s)||needList(G).indexOf(s)<0) return L;
  if(G.ph==="between") return [{t:"deal",s:s}];
  if(G.ph==="draw"){
    if(canStock(G)) L.push({t:"draw",s:s,from:"stock"});
    if(canTake(G)) L.push({t:"draw",s:s,from:"discard"});
    return L;
  }
  sl=placeSlots(G,s,G.held);
  if(!sl.length) return [{t:"discard",s:s}];
  for(i=0;i<sl.length;i++) L.push({t:"place",s:s,slot:sl[i]});
  return L;
}
/* the only legal move when there is exactly one (a page plays these for the player after a short pause), else null */
function forced(G,s){ var L=legal(G,s); return L.length===1?L[0]:null; }

/* ---------------- the move ---------------- */
var KEYS={draw:{t:1,s:1,from:1},place:{t:1,s:1,slot:1},discard:{t:1,s:1},deal:{t:1,s:1}};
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
  if(needList(G).indexOf(s)<0) return fail(G.ph==="between"?"It's "+nm(G,G.nx)+"'s deal.":"It's "+nm(G,G.cur)+"'s turn.");
  var ev=[], st=G.players[s].st, a=G.grid[s], c, i;
  if(t==="deal"){
    if(G.ph!=="between") return fail("The round is not over.");
    startRound(G,ev,G.nx,G.o.next==="winner"&&G.out>=0?"winner":"left");
    return {ok:true,ev:ev};
  }
  if(G.ph==="between") return fail("The round is over: deal the next one.");
  if(t==="draw"){
    if(G.ph!=="draw") return fail("You have already drawn.");
    var from=m.from;
    if(from!=="stock"&&from!=="discard") return fail("Draw from the stock or the discard pile.");
    if(from==="stock"){
      if(!canStock(G)) return fail("The stock is empty.");
      c=takeStock(G,ev); st.fromStock++;
    } else {
      if(G.o.take!=="on") return fail("You may only draw from the stock.");
      if(!G.discard.length) return fail("The discard pile is empty.");
      c=G.discard.pop(); st.fromDiscard++;
    }
    G.held=c; G.from=from; G.ph="place"; G.chain=0;
    ev.push({k:"draw",s:s,from:from,card:c,pub:true});
    if(!G.nolog) log(G,nm(G,s)+(from==="stock"?" draws the "+shortName(c)+" from the stock.":" takes the "+shortName(c)+" from the discard pile."),"draw",s);
    ev.push({k:"turn",s:s});
    return {ok:true,ev:ev};
  }
  if(G.ph!=="place") return fail("Draw a card first.");
  if(t==="discard"){
    if(canPlace(G,s,G.held)) return fail("That card can be placed: you must place it.");
    c=G.held; G.discard.push(c); st.discards++;
    ev.push({k:"discard",s:s,card:c,end:false});
    if(!G.nolog) log(G,nm(G,s)+" discards the "+shortName(c)+".","discard",s);
    endTurn(G,s,ev);
    return {ok:true,ev:ev};
  }
  /* place */
  var slot=m.slot; if(!intIn(slot,0,a.length-1)) return fail("No such slot.");
  if(placeSlots(G,s,G.held).indexOf(slot)<0) return fail(isWild(G.o,G.held)?"Put the wild card on a face-down slot.":"That card does not go in that slot.");
  var cell=a[slot], was=cell.up?"wild":"down", old=cell.card, nw=G.held, wl=isWild(G.o,nw);
  cell.card=nw; cell.up=true; G.held=old; G.chain++; st.placed++; if(wl) st.wilds++;
  ev.push({k:"place",s:s,slot:slot,card:nw,revealed:old,was:was});
  if(!G.nolog) log(G,nm(G,s)+" puts the "+shortName(nw)+" on slot "+(slot+1)+(was==="down"?" and turns up the "+shortName(old)+".":", replacing the "+shortName(old)+"."),"place",s);
  if(allUp(G,s)){
    G.discard.push(old); G.held=-1; ev.push({k:"discard",s:s,card:old,end:true});
    complete(G,s,ev);
    endTurn(G,s,ev);
    return {ok:true,ev:ev};
  }
  ev.push({k:"turn",s:s});
  return {ok:true,ev:ev};
}

/* ---------------- a sound plain move (a quiet or away seat, Auto-play) ----------------
   Hard / expert seats ask the Brain when brain.js is loaded (opt.plain forces the plain move). Otherwise a small rule that reads only what the seat can see: take the top of the discard pile when it can be
   placed, else draw from the stock; a wild card goes on the first face-down slot. Deterministic, never touches G.rs. */
function defaultMove(G,s,opt){
  if(s==null) s=turnOf(G);
  var L=legal(G,s); if(!L.length) return null;
  var p=G.players[s];
  if(!(opt&&opt.plain)&&TR.Brain&&TR.Brain.decide&&p&&(p.skill==="hard"||p.skill==="expert")){
    try{ var bm=TR.Brain.decide(G,s); if(bm&&L.some(function(q){ return q.t===bm.t&&q.slot===bm.slot&&q.from===bm.from; })) return bm; }catch(e){}
  }
  var first=L[0], i;
  if(first.t==="deal"||first.t==="discard"||G.ph==="place") return first;
  var top=topOf(G), want=top>=0&&canTake(G)&&canPlace(G,s,top);
  for(i=0;i<L.length;i++) if(L[i].t==="draw"&&((L[i].from==="discard")===want)) return L[i];
  return first;
}

/* ---------------- snapshot (Party phones; seat -1 = the TV): the face-up cards of everyone, never a face-down card ---------------- */
function snapshot(G,seat){
  var me=(typeof seat==="number"&&seat===Math.floor(seat)&&seat>=0&&seat<G.n)?seat+0:-1;   // only a whole seat number is a seat; anything else is the TV (-1)
  var rd=G.rd?JSON.parse(JSON.stringify(G.rd)):null;
  return {v:G.v,id:"trash",o:JSON.parse(JSON.stringify(G.o)),n:G.n,me:me,nd:G.nd,total:G.total,cols:G.cols,
    round:G.round,dealer:G.dealer,sz:G.sz.slice(),wins:G.wins.slice(),stamp:G.stamp.slice(),
    players:G.players.map(function(p,s){ var up=0, i; for(i=0;i<G.grid[s].length;i++) if(G.grid[s][i].up) up++; return {s:s,name:p.name,human:p.human,color:p.color,skill:p.skill,size:G.sz[s],up:up,down:G.grid[s].length-up,wins:G.wins[s],st:JSON.parse(JSON.stringify(p.st))}; }),
    grids:G.grid.map(function(a){ return a.map(function(x){ return {up:x.up,card:x.up?x.card:-1}; }); }),
    discard:G.discard.slice(),top:topOf(G),stockN:G.stock.length,
    held:G.held,from:G.ph==="place"?G.from:"",placing:G.ph==="place",chain:G.chain,
    cur:G.cur,ph:G.ph,need:needList(G),first:firstPlayer(G),firstSeat:G.first,nx:G.nx,out:G.out,win:G.win.slice(),xl:G.xl.slice(),left:sumXl(G),final:G.out>=0,turns:G.turns,
    hist:G.hist.map(function(a){ return a.slice(); }),rd:rd,over:G.over,winner:G.winner,winners:G.winners.slice(),why:G.why,standings:standings(G),
    log:G.log.slice(-8).map(function(e){ return e.t; }),legal:me>=0?legal(G,me):[],yourTurn:me>=0&&needList(G).indexOf(me)>=0};
}

/* ---------------- invariants (tests, fuzz): [] = fine ---------------- */
function check(G){
  var err=[], o=G.o, s, i, all, seen={}, play=(G.ph==="draw"||G.ph==="place");
  if(G.v!==VER) err.push("save version");
  if(!G.players||G.n!==G.players.length||G.n<MINP||G.n>MAXP) err.push("player count "+G.n);
  if(!versionOf(o.version)){ err.push("version"); return err; }
  if(!Array.isArray(G.grid)||G.grid.length!==G.n){ err.push("grids"); return err; }
  var szOf=(G.ph==="between"||G.ph==="over")&&G.rd?G.rd.sz:G.sz;
  for(s=0;s<G.n;s++){
    if(!(G.sz[s]>=1&&G.sz[s]<=FULL&&G.sz[s]===Math.floor(G.sz[s]))) err.push("size "+s+" "+G.sz[s]);
    if(G.grid[s].length!==szOf[s]) err.push("seat "+s+" has "+G.grid[s].length+" slots, size "+szOf[s]);
  }
  all=[]; G.grid.forEach(function(a){ a.forEach(function(x){ all.push(x.card); }); });
  all=all.concat(G.stock,G.discard,G.aside||[]); if(G.held>=0) all.push(G.held);
  if(all.length!==G.total) err.push("card count "+all.length+" of "+G.total);
  all.forEach(function(id){
    var b=id%54, ok=typeof id==="number"&&id===Math.floor(id)&&id>=0&&copyOf(id)<G.nd&&(b<52||(b<54&&o.jokers==="on"));
    if(!ok) err.push("bad card "+id); else { if(seen[id]) err.push("card twice "+id); seen[id]=1; }
  });
  G.grid.forEach(function(a,k){ a.forEach(function(x,j){ if(typeof x.up!=="boolean") err.push("slot up flag "+k+"/"+j); }); });
  if(G.wins.length!==G.n||G.stamp.length!==G.n||G.xl.length!==G.n) err.push("per-seat arrays");
  /* the sizes follow from the history of the rounds */
  var losses=[]; for(s=0;s<G.n;s++) losses.push(0);
  G.hist.forEach(function(w){ if(w.length) for(s=0;s<G.n;s++) if(w.indexOf(s)<0) losses[s]++; });
  for(s=0;s<G.n;s++){
    var cnt=0; G.hist.forEach(function(w){ if(w.indexOf(s)>=0) cnt++; });
    if(cnt!==G.wins[s]) err.push("wins "+s+" "+G.wins[s]+" vs the history "+cnt);
    var want=o.shrink==="winner"?Math.max(1,FULL-G.wins[s]):Math.max(1,FULL-losses[s]);
    if(G.over&&G.why==="full"&&G.winners.indexOf(s)>=0){ /* the winner completed at size one: it stays one */ }
    if(G.sz[s]!==want&&!(G.over&&G.why==="full")) err.push("size "+s+" is "+G.sz[s]+", the history says "+want);
    if(G.stamp[s]>G.round) err.push("stamp "+s);
  }
  if(G.hist.length!==(play?G.round-1:G.round)) err.push("rounds played "+G.hist.length+" at round "+G.round+" ph "+G.ph);
  if(WHYS.indexOf(G.rd?G.rd.why:"")<0) err.push("round why");
  if(GWHYS.indexOf(G.why)<0) err.push("game why");
  if(G.log&&G.nolog!==true&&G.log.length>60) err.push("log too long");
  if(G.round>RCAP) err.push("past the round cap");
  if(play){
    if(G.over) err.push("over in play");
    if(!seatOk(G,G.cur)) err.push("bad cur");
    else if(!legal(G,G.cur).length) err.push("the turn rests on seat "+G.cur+" who has no move");
    if(G.ph==="place"&&(G.held<0||(G.from!=="stock"&&G.from!=="discard"))) err.push("place without a card in hand");
    if(G.ph==="draw"&&(G.held!==-1||G.from!=="")) err.push("draw with a card in hand");
    if(G.turns>CAP) err.push("past the cap");
    for(s=0;s<G.n;s++){
      var up=allUp(G,s), inw=G.win.indexOf(s)>=0;
      if(up!==inw) err.push("seat "+s+(up?" is all face up but not in the winners":" is in the winners with face-down cards"));
      if(G.xl[s]<0||G.xl[s]>3) err.push("xl "+s+" "+G.xl[s]);
      if(inw&&G.xl[s]!==0) err.push("a winner with turns left");
    }
    if(G.out<0){ if(G.win.length) err.push("winners without out"); if(sumXl(G)) err.push("turns left without out"); }
    else { if(G.win[0]!==G.out) err.push("out is not the first winner"); if(G.o.lastTurn==="none") err.push("out in play with lastTurn none"); }
    if(G.out>=0&&G.win.indexOf(G.cur)>=0) err.push("a winner is to act");
    if(G.out>=0&&G.xl[G.cur]<=0) err.push("the seat to act has no turn left");
    if(G.chain<0||G.chain>FULL*3) err.push("chain "+G.chain);
  } else if(G.ph==="between"){
    if(G.over||!G.rd) err.push("between without a result"); if(!seatOk(G,G.nx)) err.push("bad next first player");
    if(G.held!==-1) err.push("a card in hand between rounds");
  } else if(G.ph==="over"){
    if(!G.over||!G.winners.length||G.winners.indexOf(G.winner)<0) err.push("over without a winner");
    if(G.held!==-1) err.push("a card in hand at the end");
  } else err.push("phase "+G.ph);
  if(G.over&&G.ph!=="over") err.push("over but phase "+G.ph);
  if(G.rd){
    if(!Array.isArray(G.rd.win)) err.push("rd win");
    if(G.rd.why==="out"&&!G.rd.win.length) err.push("round out without a winner");
    if(G.rd.why!=="out"&&G.rd.win.length) err.push("winner without out");
  }
  for(s=0;s<G.n;s++){ var p=G.players[s]; if(!p||typeof p.name!=="string") err.push("player "+s); }
  return err;
}

/* ---------------- tests only ----------------
   _rig(G, {grid:[[ids]...] or [[{card,up}]...], up:[[bool...]...], stock:[ids top LAST], discard:[ids bottom first], held, from, ph, cur, first, out, win, xl, round, wins, stamp, sz, hist, nx, turns, chain}) sets the table;
   every card not named goes to G.aside (test-only, counted by check()). A grid entry that is a number is a face-down card unless r.up says otherwise; the sizes follow the grid lengths. */
function rig(G,r){
  var used={}, all=[], s, i;
  G.grid.forEach(function(a){ a.forEach(function(x){ all.push(x.card); }); }); all=all.concat(G.stock,G.discard,G.aside||[]); if(G.held>=0) all.push(G.held);
  G.grid=r.grid.map(function(a,sd){ return a.map(function(x,j){
    var card=typeof x==="number"?x:x.card, up=typeof x==="number"?!!(r.up&&r.up[sd]&&r.up[sd][j]):!!x.up; used[card]=1; return {card:card,up:up}; }); });
  G.discard=(r.discard||[]).slice(); G.discard.forEach(function(id){ used[id]=1; });
  G.stock=(r.stock||[]).slice(); G.stock.forEach(function(id){ used[id]=1; });
  G.held=r.held!=null?r.held:-1; if(G.held>=0) used[G.held]=1;
  G.aside=all.filter(function(id){ return !used[id]; });
  G.from=r.from||""; G.ph=r.ph||"draw"; G.cur=r.cur!=null?r.cur:0; G.first=r.first!=null?r.first:G.cur; G.dealer=mod(G.first-1,G.n);
  G.out=r.out!=null?r.out:-1; G.win=r.win?r.win.slice():(G.out>=0?[G.out]:[]);
  G.xl=r.xl?r.xl.slice():G.grid.map(function(){ return 0; });
  G.over=false; G.winner=-1; G.winners=[]; G.why=""; G.turns=r.turns||0; G.chain=r.chain||0; G.rd=null;
  G.sz=r.sz?r.sz.slice():G.grid.map(function(a){ return a.length; });
  if(r.round!=null) G.round=r.round;
  if(r.wins) G.wins=r.wins.slice();
  if(r.stamp) G.stamp=r.stamp.slice();
  if(r.hist) G.hist=r.hist.map(function(h){ return h.slice(); }); else { G.hist=[]; for(i=0;i<G.round-1;i++) G.hist.push([]); }
  if(r.nx!=null) G.nx=r.nx;
  return G;
}

TR.Engine={VER:VER,MINP:MINP,MAXP:MAXP,CAP:CAP,RCAP:RCAP,COLS:COLS,FULL:FULL,WHYS:WHYS,GWHYS:GWHYS,SUITS:SUITS,SYM:SYM,
  VERSIONS:VERSIONS,HOUSE:HOUSE,HDESC:HDESC,houseFor:houseFor,houseRows:houseRows,
  defaultOpts:defaultOpts,mergeOpts:mergeOpts,versionOf:versionOf,versionOpts:versionOpts,normalize:normalize,maxPlayers:maxPlayers,describe:describe,
  deckCount:deckCount,dealCount:dealCount,
  base:base,copyOf:copyOf,rank:rank,rank1:rank1,suitIx:suitIx,suit:suit,isJoker:isJoker,rankLabel:rankLabel,cardName:cardName,shortName:shortName,cid:cid,pipOf:pipOf,isWild:isWild,wildName:wildName,
  newGame:newGame,legal:legal,forced:forced,apply:apply,need:needList,turnOf:turnOf,defaultMove:defaultMove,firstPlayer:firstPlayer,dealSeq:dealSeq,standings:standings,snapshot:snapshot,check:check,
  placeSlots:placeSlots,canPlace:canPlace,canStock:canStock,canTake:canTake,topOf:topOf,clone:clone,allUp:allUp,downCount:downCount,sumXl:sumXl,
  _rig:rig,_rnd:rnd,_shuffle:shuffle};
if(typeof module!=="undefined"&&module.exports) module.exports=TR.Engine;
/* browsers: bring in the brain right after this file (the page and the Party pages all load engine.js); a failed load = computers still play (defaultMove) */
if(typeof document!=="undefined"&&document.currentScript&&document.currentScript.src&&document.readyState==="loading"&&!TR.Brain){
  try{ document.write('<script src="'+document.currentScript.src.replace(/engine\.js(\?.*)?$/,"brain.js")+'"><\/script>'); }catch(e){}
}
})(typeof window!=="undefined"?window:globalThis);
