/* CRAZY EIGHTS - pure rules engine (no DOM). Node: module.exports = Crazy8s.Engine; browser: window.Crazy8s.Engine.
   Rules: BG_audit/games/crazy8s/RULES.md (researched 2026-12-17; source keys PAG BIC WIK BRI VAN JH DGD LG are listed there). Crazy Eights is a folk
   game of the "Eights" family (the ancestor of Uno); the rules are old and not protected; there is no official rule sheet, so every choice the sheets
   disagree on is an option (HOUSE rows below).
   Versions (both documented completely in RULES.md):
     classic  52 cards (two decks from 6 players), 5 cards each (7 for two players), the top of the stock starts the discard pile (an 8 is buried and
              another card turned), play a card of the same suit or rank as the top of the discard pile, an 8 is wild and names the suit, draw
              until you can play, the stock is reshuffled when it runs out, first out wins the round and collects the points left in the others'
              hands (8 = 50, K Q J 10 = 10, A = 1, others their number); first to 50 points a player wins the match.
     power    Classic plus Pagat's special cards: a Queen makes the next player miss a turn, an Ace reverses the direction (no effect with two), a Two
              makes the next player play another Two or draw two for every Two in the run; the effect of a last card is ignored.
   House rows (default = the rule most sheets share): cards dealt, decks, draw rule (until you can / one / up to three / up to five), must play when
   you can, no reshuffle (old book rule: players pass, a blocked game ends the round), the first card is an 8 (bury / the dealer names the suit),
   going out on an 8 (and on a power card), Twos stack, scoring (winner collects / penalty points), play to (one round / 50 a player / 100 / 200),
   next dealer (passes left / the winner).
   State G is plain JSON (saves + Party); G.v is the save-shape version; the RNG state is G.rs (mulberry32): it shuffles, buries, draws the dealer.
   CARDS: id 0..51 = suit*13 + (rank-2), suits S H D C (0..3), ranks 2..14 (Ace = 14). Deck copy k (two decks) adds k*54: base = id%54.
   G.h[s] = seat s's hand (append only: a drawn card goes to the END of the hand), G.stock (top = last), G.pile (discards, top = last),
   G.sx = the suit in force (the top card's suit, or the suit an 8 named), G.dir = +1 / -1, G.cur = the seat to act, G.ph = "play" | "name" | "between" | "over",
   G.pend = cards the next player must draw unless a Two answers (power + stack), G.dn = cards the seat to act has drawn this turn, G.vol = that first draw
   was voluntary, G.dc = the last card it drew. G.tot = match scores, G.round, G.dealer, G.nx (the next dealer), G.rd = the last round's result (public once the round is over),
   G.hx = the PUBLIC history of the round for card counting: {k:"p",s,c,x} a play (x = the suit an 8 named, else -1), {k:"d",s,f,sx,r} a one-card draw
   (f = 1 when the seat had no card it could play: it had no card of suit sx, rank r, or an 8, then), {k:"x",s,n} penalty cards, {k:"s",s} a pass.
   Moves (apply(G, m) -> {ok, msg, ev}; anything odd, stray fields included, is refused and changes nothing):
     {t:"play", s, c}        play card c (an id from your hand); an 8 also carries x, the suit it names (0..3): {t:"play", s, c, x}
     {t:"draw", s}           draw one card (a Two's penalty: every card you owe, and your turn ends)
     {t:"pass", s}           the turn ends (only when you may not or cannot do anything else, or after a voluntary draw)
     {t:"name", s, x}        the dealer names the suit of a starter 8 (House rule "The first card is an 8: the dealer names the suit")
     {t:"deal", s}           between rounds: the next dealer deals the next round (a match of several rounds)
   Events (in order, for a page or a Party TV to animate): deal {round,dealer,first,per}, bury {id}, start {id}, play {s,c,n}, suit {s,x} (the suit an 8 named),
   draw {s,n:1,forced,dn} (the card is the last one in the hand), penalty {s,n,asked} (a Two's cards; n < asked when the stock ran dry), pend {s,n}, reshuffle {n},
   skip {s,by}, reverse {dir,none}, last {s} (one card left), pass {s}, out {s}, blocked {why}, roundover {round,why,winner,winners,vals,pts,tot},
   over {winner,winners,why}, turn {s}. The last event of a running game is {k:"turn"} (or "name" / "between"); a finished match ends with exactly one {k:"over"}.
   Hidden information: snapshot(G, seat) holds that seat's hand and only COUNTS for the others (seat -1 = the TV: no hand); the stock's order, the RNG and
   the other hands never leave the engine (a finished round reveals the hands in rd, as the table does when it counts the points).
   Party: need(G) / turnOf(G) say who acts; a quiet seat plays defaultMove(G, s) (a sound plain move; hard / expert seats ask the Brain when brain.js
   is loaded); everything needed to resume a game is in G (JSON.stringify(G) and back continues identically). */
(function(g){
"use strict";
var C8=g.Crazy8s=g.Crazy8s||{};
var VER=1, MINP=2, MAXP=8, CAP=3000, ROUNDCAP=40, HXMAX=600;
var SUITS=["S","H","D","C"], SYM={S:"♠",H:"♥",D:"♦",C:"♣"};
var RNAME={11:"Jack",12:"Queen",13:"King",14:"Ace"}, SNAME={S:"Spades",H:"Hearts",D:"Diamonds",C:"Clubs"};
var DRAWS=["until","one","three","five"], STARTS=["bury","apply"], SCORINGS=["winner","penalty"], DEALERS=["left","winner"];
var TARGETS=["round","50n",100,200], WHYS=["","out","blocked","cap"];
function hasOwn(o,k){ return Object.prototype.hasOwnProperty.call(o,k); }

/* ---------------- cards ---------------- */
function base(id){ return id%54; }
function copyOf(id){ return (id/54)|0; }
function rank(id){ return 2+(id%54)%13; }                 // 2..14 (Ace = 14)
function rank1(id){ var r=rank(id); return r===14?1:r; }   // Ace low (the draw for the deal)
function suitIx(id){ return ((id%54)/13)|0; }
function suit(id){ return SUITS[suitIx(id)]; }
function points(id){ var r=rank(id); return r===8?50:(r>=10&&r<=13)?10:r===14?1:r; }
function rankLabel(r){ return r===14?"A":r===13?"K":r===12?"Q":r===11?"J":String(r); }
function cardName(id){ var r=rank(id); return (RNAME[r]||String(r))+" of "+SNAME[suit(id)]; }
function shortName(id){ return rankLabel(rank(id))+SYM[suit(id)]; }
function suitName(x){ return SNAME[SUITS[x]]||"?"; }
/* tests and previews: the id of rank "A","K","Q","J","T" or 2..10 in suit "S","H","D","C" (deck copy k) */
function cid(r,s,k){ var rr=typeof r==="number"?r:({A:14,K:13,Q:12,J:11,T:10}[String(r).toUpperCase()]||+r), si=typeof s==="number"?s:SUITS.indexOf(String(s||"S").toUpperCase());
  return (k||0)*54+si*13+(rr-2); }

/* ---------------- RNG (mulberry32, state in G.rs) ---------------- */
function rnd(G){ var t=(G.rs=(G.rs+0x6D2B79F5)>>>0); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }
function rint(G,n){ return Math.floor(rnd(G)*n); }
function shuffle(G,a){ for(var i=a.length-1;i>0;i--){ var j=Math.floor(rnd(G)*(i+1)), t=a[i]; a[i]=a[j]; a[j]=t; } return a; }

/* ---------------- options / versions ---------------- */
function defaultOpts(){
  return {
    version:"classic",
    deal:"auto",        // auto = 7 for two players, 5 for more [PAG WIK BIC JH]; 5 | 6 | 7 | 8 (House: some begin with eight [PAG])
    decks:"auto",       // auto = one deck, two from 6 players [WIK PAG VAN]; 1 | 2
    draw:"until",       // until = draw until you can play [BIC WIK BRI PAG JH] | one = draw one card [SWI MAU JH] | three [VAN JH DGD] | five [WIK BGA]
    mustPlay:false,     // true = you may only draw when you cannot play [PAG "some people play that"]; false = you may always draw [BIC WIK PAG]
    reshuffle:true,     // true = the discards (but the top card) become the stock [PAG WIK JH]; false = the old book rule: players pass, a blocked game ends the round [PAG JH BRI]
    start:"bury",       // the first card is an 8: bury = bury it, turn another [BIC BRI DGD VAN JH] | apply = it is treated as played by the dealer, who names the suit [PAG]
    eightOut:true,      // you may go out on an 8 [PAG BIC WIK JH classic]; false = an 8 cannot be your last card [VAN, France / Brazil: JH]
    powerOut:true,      // power: you may go out on a Two / Queen / Ace (its effect is ignored) [PAG DGD]; false = you cannot [VAN SWI MAU]
    stack:true,         // power: Twos stack: the next player plays another Two or draws two for each Two [PAG JH]; false = the next player just draws two and misses the turn
    scoring:"winner",   // winner = the winner collects the points in the others' hands [BIC BRI WIK JH] | penalty = everyone adds their own hand, lowest total wins [DGD LG JH]
    target:"50n",       // round = one round | 50n = 50 points a player (100 for two ... 400 for eight) [WIK JH] | 100 | 200 [DGD LG]
    dealer:"left"       // the next dealer: left = the deal passes left [DGD JH] | winner (House)
  };
}
function mergeOpts(o){ var d=defaultOpts(), k; for(k in (o||{})) if(o[k]!==undefined&&hasOwn(d,k)&&hasOwn(o,k)) d[k]=o[k]; return d; }
var VERSIONS=[
  {id:"classic",name:"Classic Crazy Eights",tag:"match the suit or the rank - 8s are wild",
    desc:"Get rid of all your cards first. Play a card of the same suit or the same rank as the top of the discard pile. An 8 can go on anything and its player names the suit. If you cannot play, draw cards until you can. The player who goes out collects the points left in the other hands (8 = 50, K Q J 10 = 10, Ace = 1, other cards their number). First to 50 points a player wins the match.",
    opts:{},lock:["powerOut","stack"]},
  {id:"power",name:"Power cards",tag:"Queen skips - Ace reverses - Two makes you draw",
    desc:"Classic Crazy Eights with the three special cards most tables add. A Queen makes the next player miss a turn. An Ace reverses the direction of play (it does nothing with two players). A Two makes the next player play another Two or draw two cards, and Twos stack: draw two for every Two in the run. The cards you draw cannot be played that turn. If your last card is a special card its effect is ignored.",
    opts:{},lock:[]}
];
/* [key, label, type, choices, house (1 = tag "House"), versions it applies to (null = all), minimum players, needs (a key that must be on), tag text] */
var HOUSE=[
  ["deal","Cards dealt to each player","choice",[["auto","7 for two players, 5 for more (standard)"],[5,"5"],[6,"6"],[7,"7"],[8,"8"]],0,null,0,null,"Published variants"],
  ["decks","Decks of cards","choice",[["auto","One deck, two from 6 players (standard)"],[1,"One deck"],[2,"Two decks"]],0,null,0,null,"Published"],
  ["draw","When you cannot play","choice",[["until","Draw until you can play (standard)"],["one","Draw one card, then play it or pass"],["three","Draw up to three cards"],["five","Draw up to five cards"]],0,null,0,null,"Published variants"],
  ["mustPlay","You must play when you can (no drawing instead)","bool",null,0,null,0,null,"Published variant"],
  ["reshuffle","When the stock runs out, shuffle the discards into a new stock","bool",null,0,null,0,null,"Published (off = the old book rule)"],
  ["start","The first card turned up is an 8","choice",[["bury","Bury it and turn another (standard)"],["apply","The dealer treats it as played and names the suit"]],0,null,0,null,"Published variants"],
  ["eightOut","You may go out on an 8","bool",null,0,null,0,null,"Published variant"],
  ["powerOut","You may go out on a Two, Queen or Ace (its effect is ignored)","bool",null,0,["power"],0,null,"Published variant"],
  ["stack","Twos stack (play another Two or draw two for each Two)","bool",null,0,["power"],0,null,"Published variant"],
  ["scoring","Scoring","choice",[["winner","The winner collects the points in the other hands (standard)"],["penalty","Penalty points: each player adds their own hand, the lowest total wins"]],0,null,0,null,"Published variants"],
  ["target","Play to","choice",[["round","One round"],["50n","50 points a player (standard)"],[100,"100 points"],[200,"200 points"]],0,null,0,null,"Published"],
  ["dealer","Who deals the next round","choice",[["left","The deal passes to the left (standard)"],["winner","The winner of the round deals"]],1,null,0,null,"House"]
];
var HDESC={
  deal:"Pagat, Wikipedia and Bicycle deal 5 cards each, 7 with two players. Some groups deal 8 (Pagat), 6 or 8 (Dice Game Depot). Never so many that fewer than 8 cards are left to draw.",
  decks:"One 52-card deck, or two shuffled together (104 cards) when there are a lot of players: Wikipedia says more than five. With two decks every card appears twice and a copy of the card on top matches it in suit and rank.",
  draw:"Standard rule books: draw until you can play. Most tables today (and Switch / Mau-Mau): draw one card and play it if you can. A halfway house: up to three (Vandatta, Joker House). Wikipedia names five as the other limit. Whatever the limit, a player with nothing to play and nothing left to draw simply passes.",
  mustPlay:"Pagat: in the normal game you may always use your turn to draw a card, even when you could play (for instance to keep an 8). Some people only allow drawing when you cannot play. A voluntary draw is one card.",
  reshuffle:"Pagat, Wikipedia and Joker House shuffle the discards (but the top card) into a new stock. The older book rule does not: play goes on without drawing, a player who cannot play passes, and if nobody can play the round is blocked and ends at once.",
  start:"Bicycle, Britannica, Dice Game Depot and Vandatta bury an 8 turned up first in the stock and turn another card. Pagat: it counts as played by the dealer, who looks at their hand and names the suit; the first player must follow it or play an 8. Power cards turned up first work the same way in the Power Version.",
  eightOut:"Most rule sheets allow you to finish with an 8. Some tables (France, Brazil) and the Swedish game Vandatta do not: if your last card is an 8 you have to draw instead.",
  powerOut:"Pagat: if the last card is a special card its effect is ignored and the round ends. Some tables do not allow going out on a Two, Queen or Ace.",
  stack:"Pagat: a Two makes the next player play another Two or draw two cards for every Two in the run. Some tables do not allow answering: the next player just draws two and misses the turn.",
  scoring:"Bicycle, Britannica and Wikipedia: the player who goes out scores the points left in the other hands. Dice Game Depot and LITE Games: the winner scores nothing, everyone else adds the points left in their own hand, and the lowest total wins. A blocked round (nobody can play): the player with the lowest hand scores the difference with each opponent (Parlett).",
  target:"Wikipedia and Joker House: 50 points for each player (100 for two, 150 for three, 200 for four ...). Dice Game Depot and LITE: 100. Penalty scoring ends the match when somebody reaches the figure and the lowest total wins.",
  dealer:"Dice Game Depot and Joker House: the deal passes to the left after each hand. House: the player who won the round deals the next one."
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
/* the rows the setup page should show for this version, player count and options */
function houseRows(version,n,o){ var out=[]; HOUSE.forEach(function(h){ if(houseFor(h,version,n,o)) out.push(h); }); return out; }
function maxPlayers(){ return MAXP; }
function deckCount(o,n){ var d=+o.decks; return (d===1||d===2)?d:((n||2)>=6?2:1); }
function dealCount(o,n){
  var per=o.deal==="auto"?(n===2?7:5):Math.floor(+o.deal), cap=Math.floor((52*deckCount(o,n)-9)/n);   // at least 8 cards stay in the stock after the starter
  return Math.max(1,Math.min(per,cap));
}
/* makes every combination of options legal (locked keys, rules that do not apply to the Version go back to their default) */
function normalize(o,n){
  var v=versionOf(o.version); if(!v){ o.version="classic"; v=VERSIONS[0]; }
  var d=defaultOpts();
  if(o.deal!=="auto"){ var dl=Math.floor(+o.deal); o.deal=(dl>=3&&dl<=10)?dl:"auto"; }
  var dk=+o.decks; o.decks=(dk===1||dk===2)?dk:"auto";
  if(DRAWS.indexOf(o.draw)<0) o.draw="until";
  if(STARTS.indexOf(o.start)<0) o.start="bury";
  if(SCORINGS.indexOf(o.scoring)<0) o.scoring="winner";
  if(DEALERS.indexOf(o.dealer)<0) o.dealer="left";
  if(TARGETS.indexOf(o.target)<0){ var tg=+o.target; o.target=(tg===100||tg===200)?tg:"50n"; }
  ["mustPlay","reshuffle","eightOut","powerOut","stack"].forEach(function(k){ o[k]=!!o[k]; });
  (v.lock||[]).forEach(function(key){ o[key]=d[key]; });
  if(n&&o.deal!=="auto"){ var cap=Math.floor((52*deckCount(o,n)-9)/n); if(o.deal>cap) o.deal=Math.max(3,cap); }
  return o;
}
function targetOf(o,n){ return o.target==="round"?0:o.target==="50n"?50*n:+o.target; }
function drawLimit(o){ return o.draw==="one"?1:o.draw==="three"?3:o.draw==="five"?5:1e9; }
function describe(o,n){
  var s=(o.version==="power"?"Power cards":"Classic")+", "+dealCount(o,n||2)+" cards each";
  if(o.draw!=="until") s+=", draw "+({one:"one card",three:"up to three",five:"up to five"}[o.draw]);
  if(o.mustPlay) s+=", must play";
  if(!o.reshuffle) s+=", no reshuffle";
  if(o.start==="apply") s+=", a first 8 is played by the dealer";
  if(!o.eightOut) s+=", not out on an 8";
  if(o.version==="power"){ if(!o.powerOut) s+=", not out on a power card"; if(!o.stack) s+=", Twos do not stack"; }
  s+=o.scoring==="penalty"?", penalty points":"";
  s+=o.target==="round"?", one round":", to "+targetOf(o,n||2);
  if(o.dealer==="winner") s+=", the winner deals";
  return s;
}

/* ---------------- helpers ---------------- */
function newStats(){ return {rounds:0,plays:0,eights:0,drawn:0,penalty:0,passes:0,longest:0,run:0}; }
function log(G,t,k,s){ if(G.nolog) return; G.log.push({t:t,k:k||"",s:s==null?-1:s,n:G.turns}); if(G.log.length>60) G.log.splice(0,G.log.length-60); }
function nm(G,s){ return G.players[s].name; }
function fail(msg){ return {ok:false,msg:msg,ev:[]}; }
function mod(a,n){ return ((a%n)+n)%n; }
function stepSeat(G,s,k){ return mod(s+G.dir*k,G.n); }
function seatOk(G,s){ return typeof s==="number"&&s===Math.floor(s)&&s>=0&&s<G.n&&!(s===0&&1/s<0); }
function intIn(x,lo,hi){ return typeof x==="number"&&x===Math.floor(x)&&x>=lo&&x<=hi&&!(x===0&&1/x<0); }
function isPower(G){ return G.o.version==="power"; }
function topOf(G){ return G.pile[G.pile.length-1]; }
function handValue(G,s){ var t=0, h=G.h[s], i; for(i=0;i<h.length;i++) t+=points(h[i]); return t; }
function needList(G){
  if(G.over) return [];
  if(G.ph==="between") return [G.nx];
  if(G.ph==="name") return [G.dealer];
  return [G.cur];
}
function turnOf(G){ var n=needList(G); return n.length?n[0]:-1; }
function clone(G){
  var c={}, k;
  for(k in G){ if(k==="ai"||k==="log"||k==="players"||k==="o"||k==="h"||k==="stock"||k==="pile"||k==="hx"||k==="tot"||k==="rd"||k==="fp"||k==="aside") continue; c[k]=G[k]; }
  c.o={}; for(k in G.o) c.o[k]=G.o[k];
  c.h=G.h.map(function(a){ return a.slice(); }); c.stock=G.stock.slice(); c.pile=G.pile.slice(); c.hx=G.hx.slice(); c.tot=G.tot.slice();
  c.players=G.players.map(function(p){ var q={}, st={}, kk; for(kk in p) q[kk]=p[kk]; for(kk in p.st) st[kk]=p.st[kk]; q.st=st; return q; });
  c.rd=G.rd?JSON.parse(JSON.stringify(G.rd)):null; c.fp=G.fp?JSON.parse(JSON.stringify(G.fp)):null; c.aside=G.aside?G.aside.slice():undefined;
  if(c.aside===undefined) delete c.aside;
  c.log=[]; c.ai=null; c.nolog=true;
  return c;
}

/* ---------------- who deals and who goes first (RULES.md D9) ----------------
   Everyone turns a card; the LOWEST deals (Ace low, ties draw again) [the card-table convention, as in Egyptian War]. The player to the dealer's left plays
   first [all sources]. The deal then passes to the left [DGD JH] (House: the winner deals). The rounds use the BGUI.firstPlayer.resolve shape. */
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
    :rule==="winner"?"House rule: the winner of the last round deals. The player to the dealer's left plays first."
    :"The deal passes to the left. The player to the dealer's left plays first.";
  return {rule:rule,mode:rule==="low"?"card":"none",rounds:f.rounds||[],winner:f.dealer,dealer:f.dealer,first:f.first,rank:"low",
    title:rule==="low"?"Draw a card for the deal":rule==="winner"?"The winner deals":"The deal passes to the left",
    result:{title:d+(d==="You"?" deal":" deals"),sub:(rule==="low"?"The lowest card deals. ":"")+p+(p==="You"?" play first.":" plays first.")},why:why,version:G.o.version};
}
/* the deal: one card at a time, clockwise, starting at the dealer's left [BIC PAG] -> the seat of each card in deal order */
function dealSeq(G){ var a=[], t=G.n*G.per; for(var k=0;k<t;k++) a.push((G.dealer+1+k)%G.n); return a; }

/* ---------------- rules on plain state (the engine, the brain and the tests all use these) ---------------- */
function canDraw(G){ return G.stock.length>0||(G.o.reshuffle&&G.pile.length>1); }
/* may a card id be played by a seat holding hs cards, in the position G (the turn restrictions of this turn are NOT applied) */
function canPlay(G,id,hs){
  var o=G.o, r=rank(id), pw=o.version==="power";
  if(G.pend>0){ if(r!==2) return false; return !(hs===1&&!o.powerOut); }
  if(hs===1){ if(r===8) return !!o.eightOut; if(pw&&!o.powerOut&&(r===2||r===12||r===14)) return false; }
  if(r===8) return true;
  return suitIx(id)===G.sx||r===rank(topOf(G));
}
/* the card ids seat s may play right now (a draw rule of "one" limits it to the card just drawn) */
function playsNow(G,s){
  var h=G.h[s], out=[], i, hs=h.length, one=G.dn>0&&G.o.draw==="one";
  for(i=0;i<hs;i++){ if(one&&h[i]!==G.dc) continue; if(canPlay(G,h[i],hs)) out.push(h[i]); }
  return out;
}
function anyPlay(G,s){ var h=G.h[s], i; for(i=0;i<h.length;i++) if(canPlay(G,h[i],h.length)) return true; return false; }
function drawOK(G,s){
  if(!canDraw(G)) return false;
  if(G.pend>0) return true;
  var pl=playsNow(G,s).length;
  if(G.dn===0) return pl===0||!G.o.mustPlay;
  return pl===0&&!G.vol&&G.dn<drawLimit(G.o);
}
function passOK(G,s){
  if(G.pend>0) return !canDraw(G);
  var pl=playsNow(G,s).length;
  if(G.dn===0) return pl===0&&!canDraw(G);
  if(G.vol||G.o.draw==="one") return true;
  if(drawLimit(G.o)<1e9&&G.dn>=drawLimit(G.o)) return true;
  return pl===0&&!canDraw(G);
}
/* nobody can play and nothing can be drawn: the round is blocked [PAG BRI] */
function blocked(G){
  if(G.pend>0||canDraw(G)) return false;
  for(var s=0;s<G.n;s++) if(anyPlay(G,s)) return false;
  return true;
}

/* ---------------- a round ---------------- */
function isSpecialStart(G,id){ var r=rank(id); return r===8||(isPower(G)&&(r===2||r===12||r===14)); }
/* an effect of the card c played by seat s (never the card that empties a hand): returns the seat that acts next */
function effect(G,s,c,ev){
  var r=rank(c), k=1, o=G.o, t;
  if(isPower(G)){
    if(r===14){
      if(G.n>2){ G.dir=-G.dir; ev.push({k:"reverse",dir:G.dir}); log(G,"The direction reverses.","reverse"); }
      else ev.push({k:"reverse",dir:G.dir,none:true});
    } else if(r===12){
      t=stepSeat(G,s,1); k=2; ev.push({k:"skip",s:t,by:s}); log(G,nm(G,t)+" misses a turn.","skip",t);
    } else if(r===2){
      t=stepSeat(G,s,1);
      if(o.stack){ G.pend+=2; ev.push({k:"pend",s:t,n:G.pend}); }
      else { drawN(G,t,2,ev); k=2; ev.push({k:"skip",s:t,by:s}); }
    }
  }
  return stepSeat(G,s,k);
}
/* a card from the stock into seat s's hand (reshuffling the discards when the stock is empty); -1 = nothing to draw */
function drawOne(G,s,ev){
  if(!G.stock.length){
    if(!(G.o.reshuffle&&G.pile.length>1)) return -1;
    var top=G.pile.pop(), rest=G.pile; G.pile=[top]; G.stock=shuffle(G,rest);
    ev.push({k:"reshuffle",n:G.stock.length}); log(G,"The stock is out: the discards are shuffled into a new stock.","reshuffle");
  }
  var id=G.stock.pop(); G.h[s].push(id); return id;
}
/* n penalty cards for seat t (as many as there are) */
function drawN(G,t,n,ev){
  var got=0;
  while(got<n&&drawOne(G,t,ev)>=0) got++;
  G.players[t].st.penalty+=got; G.players[t].st.run=0;
  G.hx.push({k:"x",s:t,n:got}); if(G.hx.length>HXMAX) G.hx.splice(0,G.hx.length-HXMAX);
  ev.push({k:"penalty",s:t,n:got,asked:n});
  log(G,nm(G,t)+" draws "+got+" card"+(got===1?"":"s")+(got<n?" (all there are)":"")+".","penalty",t);
  return got;
}
function startRound(G,ev,dealer){
  var n=G.n, i, k, dk=[], id, seq, burs=[];
  G.round++; G.dealer=dealer; G.rd=null; G.winner=-1; delete G.aside;
  for(k=0;k<G.nd;k++) for(i=0;i<52;i++) dk.push(k*54+i);
  shuffle(G,dk);
  G.stock=dk; G.pile=[]; G.h=[]; for(i=0;i<n;i++) G.h.push([]);
  seq=dealSeq(G); for(i=0;i<seq.length;i++) G.h[seq[i]].push(G.stock.pop());
  for(;;){
    id=G.stock.pop();
    if(G.o.start==="bury"&&isSpecialStart(G,id)){ G.stock.splice(1+rint(G,G.stock.length-1),0,id); burs.push(id); continue; }   // buried in the stock, never on top
    break;
  }
  G.pile=[id]; G.sx=suitIx(id); G.dir=1; G.pend=0; G.dn=0; G.vol=false; G.dc=-1; G.turns=0; G.hx=[]; G.bur=burs.length;
  G.players.forEach(function(p){ p.st.run=0; });
  G.ph="play"; G.cur=stepSeat(G,dealer,1); G.first=G.cur;
  ev.push({k:"deal",round:G.round,dealer:dealer,first:G.cur,per:G.per});
  burs.forEach(function(b){ ev.push({k:"bury",id:b}); });
  ev.push({k:"start",id:id});
  var you=nm(G,dealer)==="You";   // "You deal ... and turn up", never "You deals"
  log(G,"Round "+G.round+": "+nm(G,dealer)+(you?" deal ":" deals ")+G.per+" cards each and "+(you?"turn":"turns")+" up the "+shortName(id)+".","deal",dealer);
  if(G.o.start==="apply"&&isSpecialStart(G,id)){
    if(rank(id)===8){ G.ph="name"; log(G,nm(G,dealer)+" names the suit for the 8.","name",dealer); }
    else { G.cur=effect(G,dealer,id,ev); G.first=G.cur; }
  }
  G.fp={rule:G.round===1?G.fp0.rule:(G.o.dealer==="winner"?"winner":"pass"),dealer:dealer,first:G.first,rounds:G.round===1?G.fp0.rounds:[]};
}
function endTurn(G,s,next,ev){
  G.cur=next; G.dn=0; G.vol=false; G.dc=-1;
  if(G.turns>=CAP){ finishRound(G,"cap",-1,ev); return; }
  if(blocked(G)){ ev.push({k:"blocked",why:G.o.reshuffle?"stock":"noreshuffle"}); log(G,"Nobody can play and there is nothing left to draw: the round is blocked.","blocked"); finishRound(G,"blocked",-1,ev); return; }
  ev.push({k:"turn",s:G.cur});
}
function matchWinners(G){
  var best=null, w=[], s, win=G.o.scoring==="winner";
  for(s=0;s<G.n;s++){ var t=G.tot[s]; if(best===null||(win?t>best:t<best)) best=t; }
  for(s=0;s<G.n;s++) if(G.tot[s]===best) w.push(s);
  return w;
}
function finishRound(G,why,out,ev){
  var n=G.n, vals=[], pts=[], s, min=1e9, winners=[], sum=0, rw, o=G.o;
  for(s=0;s<n;s++){ vals.push(handValue(G,s)); if(vals[s]<min) min=vals[s]; }
  for(s=0;s<n;s++){ if(vals[s]===min) winners.push(s); sum+=vals[s]-min; }
  if(why==="out") winners=[out];
  rw=winners[0]; for(s=1;s<winners.length;s++) if(G.h[winners[s]].length<G.h[rw].length) rw=winners[s];
  for(s=0;s<n;s++) pts.push(o.scoring==="winner"?(winners.indexOf(s)>=0?sum:0):vals[s]-min);
  for(s=0;s<n;s++){ G.tot[s]+=pts[s]; }
  winners.forEach(function(w){ G.players[w].st.rounds++; });
  G.rw=rw; G.ph="between"; G.dn=0; G.vol=false; G.dc=-1; G.pend=0;
  G.rd={round:G.round,why:why,winner:rw,winners:winners.slice(),vals:vals,pts:pts,tot:G.tot.slice(),hands:G.h.map(function(a){ return a.slice(); }),dealer:G.dealer};
  ev.push({k:"roundover",round:G.round,why:why,winner:rw,winners:winners.slice(),vals:vals.slice(),pts:pts.slice(),tot:G.tot.slice()});
  log(G,(why==="out"?nm(G,rw)+" goes out":winners.map(function(w){ return nm(G,w); }).join(" and ")+" hold"+(winners.length===1?"s":"")+" the lowest hand")+" and "+(o.scoring==="winner"?"scores "+sum+" point"+(sum===1?"":"s"):"the others add their hands")+".","round",rw);
  /* the match */
  var T=targetOf(o,n), over=false, ws, mwhy="";
  if(o.target==="round"){ over=true; ws=winners.slice(); mwhy="round"; }
  else {
    var reached=false; for(s=0;s<n;s++) if(G.tot[s]>=T) reached=true;
    ws=matchWinners(G);
    if(reached&&(ws.length===1||G.round>=ROUNDCAP)){ over=true; mwhy="target"; }
    else if(G.round>=ROUNDCAP){ over=true; mwhy="cap"; }
  }
  G.nx=o.dealer==="winner"?rw:(G.dealer+1)%n;
  if(over){
    G.over=true; G.ph="over"; G.winners=ws; G.winner=ws[0]; G.why=mwhy;
    ev.push({k:"over",winner:G.winner,winners:ws.slice(),why:mwhy});
    log(G,ws.map(function(w){ return nm(G,w); }).join(" and ")+(ws.length===1?" wins":" win")+" the match.","win",G.winner);
  }
}

/* ---------------- a new game ---------------- */
/* players: [{name, human, skill, color}], 2..8; prev: {dealer} of the last match (Play again: the deal passes to the left, no draw) */
function newGame(opts,players,seed,prev){
  var n=(players||[]).length; if(n<MINP||n>MAXP) throw new Error("Crazy Eights is for 2 to 8 players.");
  var o=normalize(mergeOpts(opts),n), nd=deckCount(o,n), i;
  var G={v:VER,id:"crazy8s",o:o,n:n,rs:(seed==null?Math.floor(Math.random()*4294967296):seed)>>>0,nd:nd,total:52*nd,per:dealCount(o,n),
    players:players.map(function(p,k){ return {name:String((p&&p.name)||("Player "+(k+1))),human:!!(p&&p.human),skill:(p&&p.skill)||null,color:(p&&p.color!=null)?String(p.color):null,st:newStats()}; }),
    h:[],stock:[],pile:[],sx:0,dir:1,cur:0,first:0,ph:"play",dn:0,vol:false,dc:-1,pend:0,bur:0,turns:0,
    dealer:0,nx:0,round:0,tot:[],rd:null,rw:-1,fp:null,fp0:null,over:false,winner:-1,winners:[],why:"",hx:[],log:[],ai:null};
  for(i=0;i<n;i++) G.tot.push(0);
  var dealer;
  if(prev&&prev.dealer!=null&&+prev.dealer>=0){ dealer=(Math.floor(+prev.dealer)+1)%n; G.fp0={rule:"pass",rounds:[]}; }
  else { var dr=drawForDeal(G); dealer=dr.low; G.fp0={rule:"low",rounds:dr.rounds}; }
  startRound(G,[],dealer);
  return G;
}

/* ---------------- legal moves ---------------- */
function legal(G,s){
  var L=[], i, x, pl;
  if(!G||G.over||!seatOk(G,s)||needList(G).indexOf(s)<0) return L;
  if(G.ph==="between") return [{t:"deal",s:s}];
  if(G.ph==="name"){ for(x=0;x<4;x++) L.push({t:"name",s:s,x:x}); return L; }
  pl=playsNow(G,s);
  for(i=0;i<pl.length;i++){
    if(rank(pl[i])===8) for(x=0;x<4;x++) L.push({t:"play",s:s,c:pl[i],x:x});
    else L.push({t:"play",s:s,c:pl[i]});
  }
  if(drawOK(G,s)) L.push({t:"draw",s:s});
  if(passOK(G,s)) L.push({t:"pass",s:s});
  return L;
}

/* ---------------- the move ---------------- */
var KEYS={play:{t:1,s:1,c:1,x:1},draw:{t:1,s:1},pass:{t:1,s:1},name:{t:1,s:1,x:1},deal:{t:1,s:1}};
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
  if(needList(G).indexOf(s)<0) return fail(G.ph==="between"?"It's "+nm(G,G.nx)+"'s deal.":"It's "+nm(G,needList(G)[0])+"'s turn.");
  var ev=[], st=G.players[s].st, h=G.h[s], c, x, r, ix;
  if(t==="deal"){
    if(G.ph!=="between") return fail("The round is not over.");
    startRound(G,ev,G.nx);
    if(G.ph==="name") ev.push({k:"name",s:G.dealer}); else ev.push({k:"turn",s:G.cur});
    return {ok:true,ev:ev};
  }
  if(G.ph==="between") return fail("The round is over: deal the next one.");
  if(t==="name"){
    if(G.ph!=="name") return fail("Nothing to name.");
    x=m.x; if(!intIn(x,0,3)) return fail("Name one of the four suits.");
    G.sx=x; G.ph="play"; G.cur=stepSeat(G,G.dealer,1); G.first=G.cur; G.fp.first=G.cur;
    ev.push({k:"suit",s:s,x:x}); log(G,nm(G,s)+" names "+suitName(x)+".","suit",s);
    ev.push({k:"turn",s:G.cur});
    return {ok:true,ev:ev};
  }
  if(G.ph!=="play") return fail("The dealer must name the suit first.");
  if(t==="play"){
    c=m.c; if(typeof c!=="number"||c!==Math.floor(c)||(c===0&&1/c<0)) return fail("No such card.");
    ix=h.indexOf(c); if(ix<0) return fail("You don't hold that card.");
    r=rank(c);
    if(r===8){ if(!hasOwn(m,"x")||!intIn(m.x,0,3)) return fail("Name a suit for the 8."); x=m.x; }
    else if(hasOwn(m,"x")) return fail("Only an 8 names a suit.");
    if(playsNow(G,s).indexOf(c)<0){
      if(G.pend>0) return fail("You must play a Two or draw "+G.pend+".");
      if(G.dn>0&&G.o.draw==="one"&&c!==G.dc) return fail("After drawing you may only play the card you drew.");
      if(h.length===1&&r===8&&!G.o.eightOut) return fail("You can't go out on an 8.");
      if(h.length===1&&isPower(G)&&!G.o.powerOut&&(r===2||r===12||r===14)) return fail("You can't go out on a power card.");
      return fail("That card doesn't match: play the suit "+suitName(G.sx)+" or a "+rankLabel(rank(topOf(G)))+".");
    }
    h.splice(ix,1); G.pile.push(c); G.turns++;
    G.sx=r===8?x:suitIx(c);
    st.plays++; st.run++; if(st.run>st.longest) st.longest=st.run; if(r===8) st.eights++;
    G.hx.push({k:"p",s:s,c:c,x:r===8?x:-1}); if(G.hx.length>HXMAX) G.hx.splice(0,G.hx.length-HXMAX);
    ev.push({k:"play",s:s,c:c,n:h.length});
    log(G,nm(G,s)+" plays "+shortName(c)+(r===8?" and names "+suitName(x):"")+".","play",s);
    if(r===8) ev.push({k:"suit",s:s,x:x});
    if(!h.length){ ev.push({k:"out",s:s}); finishRound(G,"out",s,ev); return {ok:true,ev:ev}; }     // the effect of a last card is ignored [PAG]
    if(h.length===1){ ev.push({k:"last",s:s}); log(G,nm(G,s)+" has one card left.","last",s); }
    endTurn(G,s,effect(G,s,c,ev),ev);
    return {ok:true,ev:ev};
  }
  if(t==="draw"){
    if(!drawOK(G,s)){
      if(!canDraw(G)) return fail("There is nothing left to draw.");
      if(G.dn===0&&G.o.mustPlay&&playsNow(G,s).length) return fail("You must play a card when you can.");
      return fail("You can't draw now.");
    }
    G.turns++;
    if(G.pend>0){
      var asked=G.pend; G.pend=0;
      drawN(G,s,asked,ev);
      endTurn(G,s,stepSeat(G,s,1),ev);
      return {ok:true,ev:ev};
    }
    var forced=playsNow(G,s).length===0, top=topOf(G), id=drawOne(G,s,ev);
    if(G.dn===0) G.vol=!forced;
    G.dn++; G.dc=id; st.drawn++; st.run=0;
    G.hx.push({k:"d",s:s,f:forced?1:0,sx:G.sx,r:rank(top)}); if(G.hx.length>HXMAX) G.hx.splice(0,G.hx.length-HXMAX);
    ev.push({k:"draw",s:s,n:1,forced:forced,dn:G.dn});
    log(G,nm(G,s)+" draws a card.","draw",s);
    if(blocked(G)){ ev.push({k:"blocked",why:G.o.reshuffle?"stock":"noreshuffle"}); log(G,"Nobody can play and there is nothing left to draw: the round is blocked.","blocked"); finishRound(G,"blocked",-1,ev); return {ok:true,ev:ev}; }
    if(G.turns>=CAP){ finishRound(G,"cap",-1,ev); return {ok:true,ev:ev}; }     // a long run of draws counts toward the cap as well
    ev.push({k:"turn",s:s});
    return {ok:true,ev:ev};
  }
  /* pass */
  if(!passOK(G,s)){
    if(G.pend>0) return fail("You must play a Two or draw "+G.pend+".");
    if(playsNow(G,s).length) return fail("You can play a card (or draw).");
    return fail("You must draw a card.");
  }
  G.turns++; st.passes++; st.run=0; G.pend=0;
  G.hx.push({k:"s",s:s}); if(G.hx.length>HXMAX) G.hx.splice(0,G.hx.length-HXMAX);
  ev.push({k:"pass",s:s}); log(G,nm(G,s)+" passes.","pass",s);
  endTurn(G,s,stepSeat(G,s,1),ev);
  return {ok:true,ev:ev};
}

/* ---------------- a sound plain move (a quiet or away seat, Auto-play) ----------------
   Hard / expert seats ask the Brain when brain.js is loaded (opt.plain forces the plain move). Otherwise: dump the dearest card you can, keep 8s
   for last, name the suit you hold most of. Deterministic, never touches G.rs. */
function suitCounts(G,s,skip){
  var cnt=[0,0,0,0], h=G.h[s], i; for(i=0;i<h.length;i++) if(h[i]!==skip&&rank(h[i])!==8) cnt[suitIx(h[i])]++;
  return cnt;
}
function bestSuit(cnt,prefer){ var b=prefer, i; for(i=0;i<4;i++) if(cnt[i]>cnt[b]) b=i; return b; }
function defaultMove(G,s,opt){
  if(s==null) s=turnOf(G);
  var L=legal(G,s); if(!L.length) return null;
  var p=G.players[s];
  if(!(opt&&opt.plain)&&C8.Brain&&C8.Brain.decide&&p&&(p.skill==="hard"||p.skill==="expert")){
    try{ var bm=C8.Brain.decide(G,s); if(bm&&L.some(function(q){ return q.t===bm.t&&q.c===bm.c&&q.x===bm.x; })) return bm; }catch(e){}
  }
  var first=L[0];
  if(first.t==="deal") return first;
  if(first.t==="name") return {t:"name",s:s,x:bestSuit(suitCounts(G,s,-1),G.sx)};
  var best=null, bv=-1e9, i, q, v, r, cnt;
  for(i=0;i<L.length;i++){
    q=L[i]; if(q.t!=="play") continue;
    r=rank(q.c);
    if(G.h[s].length===1) return q.x!=null?{t:"play",s:s,c:q.c,x:G.sx}:q;
    if(r===8){ v=-1000; cnt=suitCounts(G,s,q.c); if(q.x!==bestSuit(cnt,G.sx)) continue; }
    else if(r===2&&G.pend>0) v=500;
    else v=points(q.c)*10+suitCounts(G,s,-1)[suitIx(q.c)];
    if(v>bv){ bv=v; best=q; }
  }
  if(best) return best;
  for(i=0;i<L.length;i++) if(L[i].t==="draw") return L[i];
  for(i=0;i<L.length;i++) if(L[i].t==="pass") return L[i];
  return L[0];
}

/* ---------------- standings: places by match score; ties share a place ---------------- */
function standings(G){
  var win=G.o.scoring==="winner";
  var rows=G.players.map(function(p,s){
    return {s:s,name:p.name,human:p.human,color:p.color,score:G.tot[s],cards:G.h[s].length,rounds:p.st.rounds,drawn:p.st.drawn,eights:p.st.eights,longest:p.st.longest,
      win:G.over&&G.winners.indexOf(s)>=0,place:0};
  });
  rows.sort(function(a,b){
    if(a.score!==b.score) return win?b.score-a.score:a.score-b.score;
    if(a.win!==b.win) return a.win?-1:1;
    return a.s-b.s;
  });
  rows.forEach(function(r,i){ r.place=(i>0&&r.score===rows[i-1].score)?rows[i-1].place:i+1; });
  return rows;
}

/* ---------------- snapshot (Party phones; seat -1 = the TV): your hand and only COUNTS of the others' ---------------- */
function snapshot(G,seat){
  var me=(typeof seat==="number"&&seat>=0&&seat<G.n)?seat:-1;
  var inRound=G.ph==="play"||G.ph==="name";
  var rd=null;
  if(G.rd){ rd=JSON.parse(JSON.stringify(G.rd)); if(inRound) rd.hands=null; }
  return {v:G.v,id:"crazy8s",o:JSON.parse(JSON.stringify(G.o)),n:G.n,me:me,nd:G.nd,total:G.total,per:G.per,round:G.round,dealer:G.dealer,
    players:G.players.map(function(p,s){ return {s:s,name:p.name,human:p.human,color:p.color,skill:p.skill,count:G.h[s].length,tot:G.tot[s],st:JSON.parse(JSON.stringify(p.st))}; }),
    hand:me>=0?G.h[me].slice():[],pile:G.pile.slice(),top:topOf(G),sx:G.sx,dir:G.dir,stockN:G.stock.length,pend:G.pend,dn:G.dn,vol:G.vol,dc:(me>=0&&G.cur===me&&G.ph==="play")?G.dc:-1,
    cur:G.cur,ph:G.ph,need:needList(G),first:firstPlayer(G),firstSeat:G.first,bur:G.bur,turns:G.turns,tot:G.tot.slice(),target:targetOf(G.o,G.n),
    hx:JSON.parse(JSON.stringify(G.hx)),rd:rd,over:G.over,winner:G.winner,winners:G.winners.slice(),why:G.why,standings:standings(G),
    log:G.log.slice(-8).map(function(e){ return e.t; }),legal:me>=0?legal(G,me):[],yourTurn:me>=0&&needList(G)[0]===me};
}

/* ---------------- invariants (tests, fuzz): [] = fine ---------------- */
function check(G){
  var err=[], o=G.o, s, i, all, seen={};
  if(G.v!==VER) err.push("save version");
  if(!G.players||G.n!==G.players.length||G.n<MINP||G.n>MAXP) err.push("player count "+G.n);
  if(!versionOf(o.version)){ err.push("version"); return err; }
  if(!Array.isArray(G.h)||G.h.length!==G.n){ err.push("hands"); return err; }
  all=[].concat.apply([],G.h).concat(G.stock,G.pile,G.aside||[]);
  if(all.length!==G.total) err.push("card count "+all.length+" of "+G.total);
  all.forEach(function(id){
    var ok=typeof id==="number"&&id===Math.floor(id)&&id>=0&&copyOf(id)<G.nd&&id%54<52;
    if(!ok) err.push("bad card "+id); else { if(seen[id]) err.push("card twice "+id); seen[id]=1; }
  });
  if(!(G.pile.length>=1)) err.push("empty pile");
  if(!(G.sx>=0&&G.sx<=3&&G.sx===Math.floor(G.sx))) err.push("suit in force "+G.sx);
  if(G.pile.length&&rank(topOf(G))!==8&&!(G.ph==="name")&&G.sx!==suitIx(topOf(G))) err.push("suit in force "+G.sx+" vs the top card "+shortName(topOf(G)));
  if(G.dir!==1&&G.dir!==-1) err.push("dir "+G.dir);
  if(!(G.pend>=0&&G.pend%2===0)||(G.pend>0&&(o.version!=="power"||!o.stack))) err.push("pend "+G.pend);
  if(!(G.dn>=0)||(G.dn===0&&(G.vol||G.dc!==-1))) err.push("turn draw state "+G.dn+"/"+G.vol+"/"+G.dc);
  if(G.dn>0&&G.h[G.cur].indexOf(G.dc)<0) err.push("drawn card not in the hand");
  if(WHYS.indexOf(G.rd?G.rd.why:"")<0) err.push("round why");
  if(G.tot.length!==G.n) err.push("totals length");
  G.tot.forEach(function(t,k){ if(typeof t!=="number"||t<0||t!==Math.floor(t)) err.push("total "+k+" = "+t); });
  if(G.hx.length>HXMAX) err.push("history too long");
  if(G.nolog!==true&&G.log.length>60) err.push("log too long");
  if(G.ph==="play"||G.ph==="name"){
    if(G.over) err.push("over in play");
    for(s=0;s<G.n;s++) if(!G.h[s].length) err.push("seat "+s+" has no cards in a running round");
    if(G.ph==="play"){
      if(!seatOk(G,G.cur)) err.push("bad cur");
      else if(!legal(G,G.cur).length) err.push("the turn rests on seat "+G.cur+" who has no move");
      if(blocked(G)) err.push("blocked but the round goes on");
      if(G.turns>CAP) err.push("past the cap");
    }
    if(G.ph==="name"&&!(o.start==="apply"&&rank(topOf(G))===8)) err.push("name phase without a starter 8");
  } else if(G.ph==="between"){
    if(G.over||!G.rd) err.push("between without a result"); if(!seatOk(G,G.nx)) err.push("bad next dealer");
  } else if(G.ph==="over"){
    if(!G.over||!G.winners.length||G.winners.indexOf(G.winner)<0) err.push("over without a winner");
    if(["round","target","cap"].indexOf(G.why)<0) err.push("over why "+G.why);
  } else err.push("phase "+G.ph);
  if(G.over&&G.ph!=="over") err.push("over but phase "+G.ph);
  if(G.rd){
    var tp=0; G.rd.pts.forEach(function(p){ tp+=p; });
    if(G.rd.winners.length<1) err.push("round without a winner");
    if(o.scoring==="winner"&&G.rd.why==="out"&&tp!==G.rd.vals.reduce(function(a,b){ return a+b; },0)) err.push("points "+tp+" vs the hands");
  }
  for(s=0;s<G.n;s++){ var p=G.players[s]; if(!p||typeof p.name!=="string") err.push("player "+s); }
  return err;
}

/* ---------------- tests only ----------------
   _rig(G, {h:[[ids]...], pile:[ids bottom first], stock:[ids top LAST], sx, cur, dir, pend, dn, vol, dc, tot}) sets the table; every card not named goes to G.aside
   (test-only, counted by check()). */
function rig(G,r){
  var used={}, all=[], s, k;
  for(s=0;s<G.n;s++) all=all.concat(G.h[s]); all=all.concat(G.stock,G.pile,G.aside||[]);
  G.h=r.h.map(function(a){ a.forEach(function(id){ used[id]=1; }); return a.slice(); });
  G.pile=(r.pile||[]).slice(); G.pile.forEach(function(id){ used[id]=1; });
  G.stock=(r.stock||[]).slice(); G.stock.forEach(function(id){ used[id]=1; });
  G.aside=all.filter(function(id){ return !used[id]; });
  G.sx=r.sx!=null?r.sx:(G.pile.length?suitIx(topOf(G)):0);
  G.cur=r.cur!=null?r.cur:0; G.dir=r.dir||1; G.pend=r.pend||0; G.dn=r.dn||0; G.vol=!!r.vol; G.dc=r.dc!=null?r.dc:-1;
  G.ph=r.ph||"play"; G.over=false; G.winner=-1; G.winners=[]; G.why=""; G.hx=[]; G.turns=0; G.rd=null;
  if(r.tot) G.tot=r.tot.slice();
  if(r.dealer!=null){ G.dealer=r.dealer; }
  if(r.nx!=null) G.nx=r.nx;
  for(k=0;k<G.n;k++) G.players[k].st.run=0;
  return G;
}

C8.Engine={VER:VER,MINP:MINP,MAXP:MAXP,CAP:CAP,ROUNDCAP:ROUNDCAP,WHYS:WHYS,SUITS:SUITS,SYM:SYM,
  VERSIONS:VERSIONS,HOUSE:HOUSE,HDESC:HDESC,houseFor:houseFor,houseRows:houseRows,
  defaultOpts:defaultOpts,mergeOpts:mergeOpts,versionOf:versionOf,versionOpts:versionOpts,normalize:normalize,maxPlayers:maxPlayers,describe:describe,
  deckCount:deckCount,dealCount:dealCount,targetOf:targetOf,drawLimit:drawLimit,
  base:base,copyOf:copyOf,rank:rank,rank1:rank1,suitIx:suitIx,suit:suit,points:points,rankLabel:rankLabel,cardName:cardName,shortName:shortName,suitName:suitName,cid:cid,
  newGame:newGame,legal:legal,apply:apply,need:needList,turnOf:turnOf,defaultMove:defaultMove,firstPlayer:firstPlayer,dealSeq:dealSeq,standings:standings,snapshot:snapshot,check:check,
  canPlay:canPlay,playsNow:playsNow,canDraw:canDraw,drawOK:drawOK,passOK:passOK,blocked:blocked,handValue:handValue,stepSeat:stepSeat,topOf:topOf,clone:clone,
  _rig:rig,_rnd:rnd,_shuffle:shuffle};
if(typeof module!=="undefined"&&module.exports) module.exports=C8.Engine;
/* browsers: bring in the brain right after this file (the page and the Party pages all load engine.js); a failed load = computers still play (defaultMove) */
if(typeof document!=="undefined"&&document.currentScript&&document.currentScript.src&&document.readyState==="loading"&&!C8.Brain){
  try{ document.write('<script src="'+document.currentScript.src.replace(/engine\.js(\?.*)?$/,"brain.js")+'"><\/script>'); }catch(e){}
}
})(typeof window!=="undefined"?window:globalThis);
