/* EGYPTIAN WAR (Egyptian Ratscrew) — pure rules engine (no DOM). Node: module.exports = Egyptian.Engine; browser: window.Egyptian.Engine.
   Rules: BG_audit/games/egyptian/RULES.md (researched 2026-10-16; source keys in brackets are listed there). There is NO official rule sheet:
   Egyptian Ratscrew is a folk game. The default ("Standard") is the core every source shares [BIC; WIK; WB; BC; RP]: Double + Sandwich, a
   false slap burns 1 card, slapping back in when you are out of cards. Pagat's rules page [PAG -> OXY], Bicycle's page [BIC], Bataille Corse
   [BC] and the ancestor Beggar-my-neighbour [PAGB] are Versions; every other rule is a House toggle (default off).
   Cards are integers as in war/engine.js: 0..51 = suit*13 + (rank-2), suits S H D C, ranks 2..14 (Ace = 14); 52 = red joker, 53 = black
   joker; the card of deck k is k*54 + that id, so base(id) = id % 54. For the slap rules an Ace counts as 1 (Tens [BIC]) and runs use A as
   1 or 14 (Q-K-A-2 only with "around the corner").
   A stack's index 0 is its TOP card. The centre pile G.pile is bottom -> top; its first G.pd cards are burned (dead, face down, never part of
   a pattern [WIK]); G.pby[i] is the seat that played live card i. A won pile goes under the winner's stack in order [WIK; WB].
   Moves (apply(G, m) -> {ok, msg, ev}; anything odd, stray fields included, is refused and changes nothing):
     {t:"play", s}               turn your top card onto the pile (only the seat in need(G))
     {t:"collect", s}            take a pile you have won by a challenge (the page gives a short slap window first; slaps still win it)
     {t:"takeover", s, yes}      House "Next player takes over" only
     {t:"slap", s, ms}           ms = time since the current top card landed (optional, default 0)
     {t:"slaps", v:[{s, ms}..]}  several slaps of one arbitration window: the earliest valid slap wins (exact ties: the first player clockwise
                                 after the top card's player), every slap with no pattern showing is false, slaps on a pile that was just
                                 taken (within LATE ms of the winning slap) are ignored
     {t:"clock", ms}             the page's clock for the House time limit (adds ms of play time)
   Real-time is the page's job: it stamps slaps and passes them here; the engine is turn-based and pure, so Party Mode can drive it.
   State G is plain JSON (saves + Party); G.v is the save-shape version; the RNG state is G.rs (mulberry32, seedable).
   G.kq[s] is the PUBLIC record of seat s's stack: the card id where everyone watched it collected (piles go under a stack face down in the
   order they lay face up), -1 where nobody saw it (the deal, burned cards). Only brains read it (memory by skill); snapshots leave it out,
   because nobody may look at any stack, their own included [BIC; WIK]. snapshot(G, seat) = the public table (counts only). */
(function(g){
"use strict";
var EG=g.Egyptian=g.Egyptian||{};
var VER=1, MINP=2, MAXP=8, LATE=400, CAP=20000;
var SUITS=["S","H","D","C"], SYM={S:"♠",H:"♥",D:"♦",C:"♣"};
var RNAME={11:"Jack",12:"Queen",13:"King",14:"Ace"}, SNAME={S:"Spades",H:"Hearts",D:"Diamonds",C:"Clubs"};

/* ---------------- cards ---------------- */
function base(id){ return id%54; }
function copyOf(id){ return (id/54)|0; }
function isJoker(id){ return id%54>=52; }
function rank(id){ id%=54; return id>=52?15:2+id%13; }            // 2..14, 15 = joker
function rank1(id){ var r=rank(id); return r===14?1:r; }           // A = 1 (Tens, the draw for the deal)
function suitIx(id){ id%=54; return id>=52?-1:(id/13)|0; }
function suit(id){ var k=suitIx(id); return k<0?"J":SUITS[k]; }
function isRed(id){ id%=54; if(id>=52) return id===52; var s=(id/13)|0; return s===1||s===2; }
function rankLabel(r){ return r===15?"Joker":r===14?"A":r===13?"K":r===12?"Q":r===11?"J":String(r); }
function cardName(id){ if(isJoker(id)) return isRed(id)?"Red Joker":"Black Joker"; var r=rank(id); return (RNAME[r]||String(r))+" of "+SNAME[suit(id)]; }
function shortName(id){ return isJoker(id)?"Joker":rankLabel(rank(id))+SYM[suit(id)]; }
/* tests and previews: the id of rank "A","K".."2","JK" in suit "S".."C" (deck copy k) */
function cid(r,s,k){ k=k||0; if(r==="JK"||r==="Joker") return k*54+(s==="B"||s==="S"||s==="C"?53:52);
  var rr={A:14,K:13,Q:12,J:11}[r]||+r; return k*54+SUITS.indexOf(s||"S")*13+(rr-2); }

/* ---------------- RNG (mulberry32, state in G.rs) ---------------- */
function rnd(G){ var t=(G.rs=(G.rs+0x6D2B79F5)>>>0); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }
function shuffle(G,a){ for(var i=a.length-1;i>0;i--){ var j=Math.floor(rnd(G)*(i+1)), t=a[i]; a[i]=a[j]; a[j]=t; } return a; }

/* ---------------- options / versions ---------------- */
var SLAPKEYS=["topBottom","tens","tensBetween","jokers","run4","runWrap","marriage","divorce","run3","hoagie","ratscrew","flush"];
var WILDKEYS=["wild2","wildA","wildJ"];
function defaultOpts(){
  return {
    version:"standard",
    slaps:true,        // false = Beggar-my-neighbour (no slapping at all) [PAGB]
    double:true,       // two cards of one rank on top (5, 5) [all sources]
    sandwich:true,     // the top card matches the third card down (5, 7, 5) [BIC; WIK; WB; BC; RP]
    triple:false,      // Pagat classic: slapping three of a kind (only after an unslapped pair) wins the game at once [OXY]
    topBottom:false,   // House: the top card matches the first live card of this pile [BIC; WIK; WB]
    tens:false,        // House: two adjacent cards add up to 10, Ace = 1 [BIC; WIK; WB; BC2]
    tensBetween:false, // House (with Tens): also with a J, Q or K between them (A, K, 9) [BIC]
    jokers:false,      // House: adds 2 jokers a deck; a joker can always be slapped [BIC; OXY; DEN]
    run4:false,        // House: four cards up or down in rank [BIC; OXY; WIK]
    runWrap:false,     // House (with a run rule): runs go around the corner (Q-K-A-2) [BIC; OXY]
    marriage:false,    // House: a K and a Q next to each other, either order [BIC]
    divorce:false,     // House: a K and a Q with one card between [WB]
    run3:false,        // House: three cards up or down in rank [WB; BC]
    hoagie:false,      // House: a pair with two cards between [WIK; WB]
    ratscrew:false,    // House: a 6 and a 9 next to each other [WIK]
    flush:false,       // House: three cards of one suit in a row [WIK; WB]
    wild2:false,       // House (the CEO's request): every 2 is wild for slaps (stands for any card)
    wildA:false,       // House (the CEO's request): every Ace is wild for slaps; it still challenges with 4 chances
    wildJ:false,       // House (the CEO's request; [WB] "jokers as wildcards"): adds 2 jokers a deck, wild for slaps
    jokerChal:false,   // House: a joker is a challenge card with 5 chances [WB]; adds 2 jokers a deck
    tenStopsJack:false,// House: a 10 turned right after a Jack answers it [WB]
    kjSwap:false,      // House: Kings 1 chance, Jacks 3 [WIK]
    jokerReverse:false,// House: a joker reverses the order of play [WIK]; adds 2 jokers a deck
    burn2:false,       // a false slap burns 2 cards (Bicycle: "one or two" = an official option; House elsewhere [BC])
    rising:false,      // House: each false slap burns one more card than the last; back to the start when you win a pile [WB]
    pileToLast:false,  // Pagat classic: a false slap gives the pile to the player who last played (to the one before, if it was your own
                       // card); a player with no cards who slaps wrongly is ignored [OXY]
    fiveOut:false,     // Pagat classic: a player who slaps wrongly on more than five cards in a row is out [OXY]
    out3:false,        // Bataille Corse: a player's third false slap puts them out; their cards go under the pile [BC2]
    noSlapIn:false,    // House: out of cards = out (no slapping back in) [WB; OGR]
    strikes3:false,    // House: a player with no cards who slaps wrongly gets a strike; at 3 they are out (instead of at once) [WIK]
    lastChance:false,  // House: when one player has won every card they turn 3 more so the others can slap back in [WIK]
    takeover:false,    // House: if the challenged player runs out mid-challenge, the next player may finish the chances [WIK; DEN]
    timeLimit:0,       // House (this table's rule; no ERS source): minutes; then the most cards wins (0 = off)
    decks:0            // 0 = auto (1 deck; 2 decks for 6-8 players, Bataille Corse: for 4-5 too), or 1 / 2 [RP; BC; WIK]
  };
}
function mergeOpts(o){ var d=defaultOpts(); for(var k in (o||{})) if(o[k]!==undefined&&d.hasOwnProperty(k)) d[k]=o[k]; return d; }
var NOT_OFFICIAL="There is no official rule sheet for Egyptian War. These are the rules most families play.";
var VERSIONS=[
  {id:"standard",name:"Standard",tag:"Double + Sandwich · burn 1 · slap back in",first:"dealer",deck2At:6,
    desc:"The rules every source shares. Slap a Double (5, 5) or a Sandwich (5, 7, 5) to win the pile. A wrong slap burns one card under the pile. Out of cards? You can still slap back in. "+NOT_OFFICIAL,
    opts:{},lock:["slaps","double","sandwich","triple","fiveOut","out3"]},
  {id:"pagat",name:"Pagat classic",tag:"Pairs only · a wrong slap gives the pile away",first:"dealer",deck2At:6,
    desc:"The page Pagat links to (Oxymoron's Ratscrew rules). Only pairs slap. A triple slapped wins the whole game. A wrong slap gives the pile to the player who last played. Wrong slaps on more than five cards in a row put you out. Four in a row (around the corner too) is its optional extra.",
    opts:{sandwich:false,triple:true,pileToLast:true,fiveOut:true},lock:["slaps","double","sandwich","triple","pileToLast","fiveOut","out3","rising","burn2","strikes3"]},
  {id:"bicycle",name:"Bicycle",tag:"Seven slap rules · jokers in",first:"dealer",deck2At:6,
    desc:"The rules on Bicycle's own page (the US Playing Card Company): Double, Sandwich, Top-Bottom, Tens, Jokers, Four in a row and Marriage. Two jokers are added. A wrong slap burns one card, or two if you agree.",
    opts:{jokers:true,topBottom:true,tens:true,tensBetween:true,run4:true,runWrap:true,marriage:true},
    lock:["slaps","double","sandwich","triple","fiveOut","out3","jokers","topBottom","tens","tensBetween","run4","runWrap","marriage"]},
  {id:"corse",name:"Bataille Corse",tag:"France · three wrong slaps and you are out",first:"straws",deck2At:4,
    desc:"The French game of the same family. Doublet and sandwich (tartine). Two decks from 4 players. The player who draws the lowest card starts (the rules say the youngest starts, or draw straws). Your third wrong slap puts you out.",
    opts:{out3:true},lock:["slaps","double","sandwich","triple","fiveOut","out3"]},
  {id:"beggar",name:"Beggar-my-neighbour",tag:"The ancestor · no slapping",first:"dealer",deck2At:6,
    desc:"The 19th-century game Egyptian War grew from: the same face-card challenges, but nobody slaps. Pure luck, and it can run long.",
    opts:{slaps:false,double:false,sandwich:false},lock:["slaps","double","sandwich","triple","pileToLast","fiveOut","out3"]}
];
var SLAPV=["standard","pagat","bicycle","corse"], ALLV=null;
/* [key, label, type, choices, house (0 = official option, 1 = House), versions it applies to (null = all), minimum players, needs ("a|b" = any), tag] */
var HOUSE=[
  ["topBottom","Top-Bottom","bool",null,1,["standard","pagat","corse"],0,null,"House"],
  ["tens","Tens: two cards add up to 10","bool",null,1,["standard","pagat","corse"],0,null,"House"],
  ["tensBetween","Tens with a J, Q or K between","bool",null,1,["standard","pagat","corse"],0,"tens","House"],
  ["marriage","Marriage: a King and a Queen","bool",null,1,["standard","pagat","corse"],0,null,"House"],
  ["divorce","Divorce: King, any card, Queen","bool",null,1,SLAPV,0,null,"House"],
  ["run4","Four in a row","bool",null,1,["standard","pagat","corse"],0,null,"House"],
  ["run3","Run of three","bool",null,1,SLAPV,0,null,"House"],
  ["runWrap","Runs go around the corner","bool",null,1,["standard","pagat","corse"],0,"run4|run3","House"],
  ["hoagie","Hoagie: a pair with two cards between","bool",null,1,SLAPV,0,null,"House"],
  ["ratscrew","Ratscrew: a 6 and a 9","bool",null,1,SLAPV,0,null,"House"],
  ["flush","Flush: three of one suit","bool",null,1,SLAPV,0,null,"House"],
  ["jokers","Jokers: slap a joker","bool",null,1,["standard","pagat","corse"],0,null,"House"],
  ["wild2","Deuces are wild","bool",null,1,SLAPV,0,null,"House"],
  ["wildA","Aces are wild","bool",null,1,SLAPV,0,null,"House"],
  ["wildJ","Jokers are wild","bool",null,1,SLAPV,0,null,"House"],
  ["jokerChal","Jokers challenge: 5 chances","bool",null,1,null,0,null,"House"],
  ["kjSwap","Kings 1 chance, Jacks 3","bool",null,1,null,0,null,"House"],
  ["tenStopsJack","A 10 stops a Jack","bool",null,1,null,0,null,"House"],
  ["jokerReverse","A joker reverses the order","bool",null,1,null,3,null,"House"],
  ["burn2","Burn 2 cards for a wrong slap","bool",null,0,["bicycle"],0,null,"Official option"],
  ["burn2","Burn 2 cards for a wrong slap","bool",null,1,["standard","corse"],0,null,"House"],
  ["rising","Rising burns","bool",null,1,["standard","bicycle","corse"],0,null,"House"],
  ["pileToLast","Wrong slap: the pile goes to the last player","bool",null,1,["standard","bicycle","corse"],0,null,"House"],
  ["noSlapIn","No slapping back in","bool",null,1,SLAPV,0,null,"House"],
  ["strikes3","Three strikes when out of cards","bool",null,1,["standard","bicycle","corse"],0,null,"House"],
  ["lastChance","Last chance: 3 more cards","bool",null,1,SLAPV,0,null,"House"],
  ["takeover","Next player takes over","bool",null,1,null,3,null,"House"],
  ["timeLimit","Time limit","choice",[0,5,10,15,20,30],1,null,0,null,"House"],
  ["decks","Decks","choice",[0,1,2],1,null,0,null,"House"]
];
var HDESC={
  topBottom:"Slap when the top card has the same rank as the first card of this pile.",
  tens:"Slap when two cards in a row add up to 10. An Ace counts as 1 (3 and 7, A and 9, 5 and 5).",
  tensBetween:"Tens also counts with a Jack, Queen or King between the two cards (A, K, 9).",
  marriage:"Slap when a King and a Queen are next to each other, either order.",
  divorce:"Slap when a King and a Queen have one card between them.",
  run4:"Slap four cards in a row up or down in rank (5, 6, 7, 8 or 10, J, Q, K).",
  run3:"Slap three cards in a row up or down in rank (4, 5, 6).",
  runWrap:"Runs may go around the corner: Q, K, A, 2.",
  hoagie:"Slap a pair with two cards between them (8, 3, J, 8).",
  ratscrew:"Slap a 6 and a 9 next to each other.",
  flush:"Slap three cards of one suit in a row.",
  jokers:"Two jokers are added to each deck. Slap a joker the moment it is turned.",
  wild2:"Every 2 stands for any card in the slap rules: a 2 on any card is a Double. Lots more slaps.",
  wildA:"Every Ace stands for any card in the slap rules. An Ace still challenges with 4 chances. Lots more slaps.",
  wildJ:"Two jokers are added to each deck, and they stand for any card in the slap rules. A joker is not a challenge card. Lots more slaps.",
  jokerChal:"Two jokers are added to each deck. A joker is a challenge card with 5 chances.",
  kjSwap:"A King gives 1 chance and a Jack 3 (Queens 2 and Aces 4 as usual).",
  tenStopsJack:"A 10 turned as the first answer to a Jack stops the challenge, and play goes on.",
  jokerReverse:"Two jokers are added to each deck. A joker turns the order of play around.",
  burn2:"A wrong slap puts 2 cards from your stack under the pile instead of 1.",
  rising:"Each wrong slap burns one more card than your last one. Winning a pile starts you over.",
  pileToLast:"A wrong slap gives the pile to the player who last played a card (to the one before, if you slapped your own card). Out of cards? Your wrong slaps are ignored.",
  noSlapIn:"Out of cards means out of the game: no slapping back in. Shorter games, no comebacks.",
  strikes3:"Out of cards and you slap wrongly: a strike. At 3 strikes you are out (instead of out at once).",
  lastChance:"When one player has won every card, they turn 3 more cards so the others get one more chance to slap back in.",
  takeover:"If the challenged player runs out of cards with chances left, the next player may finish the chances or let the challenger take the pile.",
  timeLimit:"Play stops after this many minutes, and the most cards wins. Our table's rule: no source has one.",
  decks:"Auto: one deck, two decks for 6 or more players (Bataille Corse: 4 or more)."
};
function needOk(h,o){ if(!h[7]||!o) return true; var ks=h[7].split("|"); for(var i=0;i<ks.length;i++) if(o[ks[i]]) return true; return false; }
function houseFor(h,version,n,o){
  if(h[5]&&h[5].indexOf(version)<0) return false;
  if(h[6]&&n&&n<h[6]) return false;
  if(!needOk(h,o)) return false;
  if(version==="beggar"&&(SLAPKEYS.indexOf(h[0])>=0||WILDKEYS.indexOf(h[0])>=0)) return false;
  return true;
}
function houseRows(version,n,o){ return HOUSE.filter(function(h){ return houseFor(h,version,n,o); }); }
function versionOf(id){ for(var i=0;i<VERSIONS.length;i++) if(VERSIONS[i].id===id) return VERSIONS[i]; return null; }
function versionOpts(id,extra){
  var v=versionOf(id)||VERSIONS[0], o={version:v.id}, k;
  for(k in v.opts) o[k]=v.opts[k];
  for(k in (extra||{})) if(k!=="version") o[k]=extra[k];
  return mergeOpts(o);
}
function maxPlayers(){ return MAXP; }
function normalize(o,n){
  var v=versionOf(o.version); if(!v){ o.version=VERSIONS[0].id; v=VERSIONS[0]; }
  var d=defaultOpts(), k;
  for(k in d) if(typeof d[k]==="boolean") o[k]=!!o[k];
  (v.lock||[]).forEach(function(key){ o[key]=v.opts.hasOwnProperty(key)?v.opts[key]:d[key]; });
  if(!o.slaps){ SLAPKEYS.concat(WILDKEYS).forEach(function(key){ o[key]=false; }); o.double=o.sandwich=o.triple=false;
    o.pileToLast=o.fiveOut=o.out3=o.noSlapIn=o.strikes3=o.lastChance=o.burn2=o.rising=false; }
  if(!o.tens) o.tensBetween=false;
  if(!o.run4&&!o.run3) o.runWrap=false;
  if(o.version==="pagat"&&(o.run4||o.run3)) o.runWrap=true;      // [OXY]: "or even sequences that go around the corner"
  if(o.noSlapIn) o.strikes3=false;                                 // nobody without cards can slap: strikes are moot
  if(n&&n<3){ o.jokerReverse=false; o.takeover=false; }            // with 2 players the order cannot turn, and the "next player" is the challenger
  var tl=+o.timeLimit; o.timeLimit=[0,5,10,15,20,30].indexOf(tl)>=0?tl:0;
  var dk=+o.decks; o.decks=(dk===1||dk===2)?dk:0;
  return o;
}
function deckCount(o,n){ var v=versionOf(o.version)||VERSIONS[0]; return o.decks||(n>=v.deck2At?2:1); }
/* a setup line for big tables: with slapping back in and evenly matched hands, 6-8 players can run long (RULES.md 5; measured with the
   real brains: median about 7,000 card plays at 6 players). The Time limit is the escape; the page shows this line, it changes nothing. */
function lengthNote(o,n){ if(!o||!o.slaps||o.timeLimit||n<6) return ""; return "Big tables can play for a long time. A Time limit (House) keeps it to an evening."; }
function jokersIn(o){ return !!(o.jokers||o.wildJ||o.jokerChal||o.jokerReverse); }
function totalCards(o,n){ return deckCount(o,n)*(52+(jokersIn(o)?2:0)); }

/* ---------------- the slap patterns (RULES.md 2 + 4 + 4b) ----------------
   Each card becomes a rank mask (bits 1..13, A = bit 1; a non-wild joker = bit 14) and a suit mask; a wild card stands for any card
   ("may be used to represent any other playing card" [WILD]): every rank bit and every suit. Patterns are judged only on the live cards of
   this pile, always ending in the top card. A wild card alone on a one-card pile is not a slap (no pattern has formed). */
var ALLR=0x3FFE, JBIT=1<<14;
function isWild(o,id){ if(isJoker(id)) return !!o.wildJ; var r=rank(id); return (o.wild2&&r===2)||(o.wildA&&r===14); }
function mOf(o,id,w){ if(w&&isWild(o,id)) return ALLR; return isJoker(id)?JBIT:1<<rank1(id); }
function sOf(o,id,w){ if(w&&isWild(o,id)) return 15; return isJoker(id)?0:1<<suitIx(id); }
function tenComp(m){ var c=0; for(var r=1;r<=9;r++) if(m&(1<<r)) c|=1<<(10-r); return c; }
var KB=1<<13, QB=1<<12, JQK=(1<<11)|(1<<12)|(1<<13);
function kq(a,b){ return ((a&KB)&&(b&QB))||((a&QB)&&(b&KB)); }
function runOk(ms,wrap){
  var k=ms.length, dir, v0, i, ok;
  for(dir=-1;dir<=1;dir+=2){
    if(wrap){ for(v0=0;v0<13;v0++){ ok=true; for(i=0;i<k&&ok;i++){ var t=((v0+dir*i)%13+13)%13+1; if(!(ms[i]&(1<<t))) ok=false; } if(ok) return true; } }
    else for(v0=1;v0<=14;v0++){ var end=v0+dir*(k-1); if(end<1||end>14) continue; ok=true;
      for(i=0;i<k&&ok;i++){ var t2=v0+dir*i; if(t2===14) t2=1; if(!(ms[i]&(1<<t2))) ok=false; } if(ok) return true; }
  }
  return false;
}
var PATS=["joker","triple","double","sandwich","topBottom","tens","marriage","divorce","run4","run3","hoagie","ratscrew","flush"];
var PNAME={joker:"Joker",triple:"Triple",double:"Double",sandwich:"Sandwich",topBottom:"Top-Bottom",tens:"Tens",marriage:"Marriage",divorce:"Divorce",
  run4:"Four in a row",run3:"Run of three",hoagie:"Hoagie",ratscrew:"Ratscrew",flush:"Flush"};
var RARE={topBottom:1,tens:1,marriage:1,divorce:1,run4:1,run3:1,hoagie:1,ratscrew:1,flush:1};
/* does pattern k hold on live cards L (bottom -> top)? returns the indices of the cards that make it, or null */
function holds(o,L,k,w){
  var n=L.length; if(!n) return null;
  var t=n-1, M=function(i){ return mOf(o,L[i],w); };
  switch(k){
    case "joker": return o.jokers&&isJoker(L[t])?[t]:null;
    case "triple": return o.triple&&n>=3&&(M(t)&M(t-1)&M(t-2))?[t-2,t-1,t]:null;
    case "double": return o.double&&n>=2&&(M(t)&M(t-1))?[t-1,t]:null;
    case "sandwich": return o.sandwich&&n>=3&&(M(t)&M(t-2))?[t-2,t]:null;
    case "topBottom": return o.topBottom&&n>=3&&(M(t)&M(0))?[0,t]:null;
    case "tens":
      if(!o.tens||n<2) return null;
      if(tenComp(M(t))&M(t-1)) return [t-1,t];
      if(o.tensBetween&&n>=3&&(M(t-1)&JQK)&&(tenComp(M(t))&M(t-2))) return [t-2,t-1,t];
      return null;
    case "marriage": return o.marriage&&n>=2&&kq(M(t),M(t-1))?[t-1,t]:null;
    case "divorce": return o.divorce&&n>=3&&kq(M(t),M(t-2))?[t-2,t]:null;
    case "run4": return o.run4&&n>=4&&runOk([M(t-3),M(t-2),M(t-1),M(t)],o.runWrap)?[t-3,t-2,t-1,t]:null;
    case "run3": return o.run3&&n>=3&&runOk([M(t-2),M(t-1),M(t)],o.runWrap)?[t-2,t-1,t]:null;
    case "hoagie": return o.hoagie&&n>=4&&(M(t)&M(t-3))?[t-3,t]:null;
    case "ratscrew": { if(!o.ratscrew||n<2) return null; var a=M(t), b=M(t-1), B6=1<<6, B9=1<<9;
      return (((a&B6)&&(b&B9))||((a&B9)&&(b&B6)))?[t-1,t]:null; }
    case "flush": { if(!o.flush||n<3) return null; var s=sOf(o,L[t],w)&sOf(o,L[t-1],w)&sOf(o,L[t-2],w); return s?[t-2,t-1,t]:null; }
  }
  return null;
}
/* the pattern showing on live cards L: {k, name, idx, ids, wild, wilds, rare, all} or null */
function patternOf(o,L){
  if(!o.slaps||!L||!L.length) return null;
  var first=null, all=[];
  for(var i=0;i<PATS.length;i++){ var idx=holds(o,L,PATS[i],true); if(idx){ all.push(PATS[i]); if(!first) first={k:PATS[i],idx:idx}; } }
  if(!first) return null;
  var natural=!!holds(o,L,first.k,false), ids=first.idx.map(function(i){ return L[i]; });
  var wilds=natural?[]:ids.filter(function(id){ return isWild(o,id); });
  return {k:first.k,name:PNAME[first.k],idx:first.idx,ids:ids,wild:!natural,wilds:wilds,rare:!!(RARE[first.k]||!natural||(first.k==="tens"&&first.idx.length===3)),all:all};
}
function live(G){ return G.pile.slice(G.pd); }
function pattern(G){ return patternOf(G.o,live(G)); }
function patternWith(G,id){ var L=live(G); L.push(id); return patternOf(G.o,L); }
function patText(p){ if(!p) return ""; return p.name+(p.wild&&p.wilds.length?" ("+p.wilds.map(shortName).join(", ")+" wild)":""); }

/* ---------------- challenge cards: J 1, Q 2, K 3, A 4 [BIC; WIK; OXY; PAGB] ---------------- */
function chances(o,id){
  if(isJoker(id)) return o.jokerChal?5:0;
  var r=rank(id);
  if(r===11) return o.kjSwap?3:1;
  if(r===12) return 2;
  if(r===13) return o.kjSwap?1:3;
  if(r===14) return 4;
  return 0;
}

/* ---------------- log / helpers ---------------- */
function log(G,t,k,s){ G.log.push({t:t,k:k||"",s:s==null?-1:s,n:G.plays}); if(G.log.length>60) G.log.splice(0,G.log.length-60); }
function nm(G,s){ return G.players[s].name; }
function fail(msg){ return {ok:false,msg:msg,ev:[]}; }
function newStats(){ return {plays:0,slaps:0,falses:0,piles:0,chal:0,cards:0,fastest:0,most:0,burned:0,late:0}; }
function cnt(G,s){ return G.h[s].length; }
/* the moment seat s's card count last changed (standings: on equal counts, who got there first keeps the higher place) */
function touch(G,s){ G.seq=(G.seq||0)+1; G.players[s].at=G.seq; }
function holders(G){ var a=[]; for(var s=0;s<G.n;s++) if(G.h[s].length) a.push(s); return a; }
function mod(a,n){ return ((a%n)+n)%n; }
/* the next seat in the direction of play that has cards, after s (s itself if only s has cards); -1 if nobody has cards */
function nextWith(G,s){ for(var k=1;k<=G.n;k++){ var j=mod(s+G.dir*k,G.n); if(G.h[j].length) return j; } return -1; }
function topBy(G){ return G.pby.length?G.pby[G.pby.length-1]:-1; }
/* nobody holds a card (every card is in the pile, no challenge pending): the last player to turn a card who is still in takes it (our
   reading: no source covers it; it only happens in a natural endgame) */
function lastIn(G){ for(var i=G.pby.length-1;i>=0;i--) if(!G.players[G.pby[i]].out) return G.pby[i]; for(var s=0;s<G.n;s++) if(!G.players[s].out) return s; return 0; }

/* ---------------- who goes first (RULES.md 2, "Who goes first") ----------------
   "Starting to the left of the dealer" [BIC; OXY; WIK; DEN]. No ERS source says how the dealer is chosen; the card-table convention is to
   draw cards and the LOWEST deals (Ace low), ties draw again [CP]. Play again: the deal passes to the left [CP]. Bataille Corse: "the
   youngest starts, or the group draws straws" [BC]: computers have no age, so the draw stands for the straws: the lowest card starts.
   The rounds use the BGUI.firstPlayer.resolve shape; "top" = the tied LOWEST cards (the page shows them with rank v => -rank1(v)). */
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
  var f=G.fp, v=versionOf(G.o.version)||VERSIONS[0], d=nm(G,f.dealer), p=nm(G,f.first);
  var straws=f.rule==="straws";
  return {rule:f.rule,mode:f.rule==="pass"?"none":"card",rounds:f.rounds||[],winner:straws?f.first:f.dealer,dealer:f.dealer,first:f.first,
    rank:"low",
    title:f.rule==="pass"?"The deal passes to the left":straws?"Lowest card starts":"Lowest card deals",
    result:f.rule==="pass"?{title:d+" deals",sub:p+" plays first"}:straws?{title:p+" starts",sub:d+" deals"}:{title:d+" deals",sub:p+" plays first"},
    why:f.rule==="pass"?"Play again: the deal passes to the left. The player to the dealer's left plays first."
      :straws?"Bataille Corse: the youngest starts, or the players draw straws. Here everyone turns a card and the lowest starts (Ace is low; ties draw again)."
      :"Everyone turns a card. The lowest card deals (Ace is low; ties draw again). The player to the dealer's left plays first.",
    version:v.id};
}
/* the deal: one card at a time, clockwise, starting at the dealer's left [BIC; DEN; WB] -> the seat of each card in deal order */
function dealSeq(G){ var a=[], t=G.total; for(var k=0;k<t;k++) a.push((G.fp.dealer+1+k)%G.n); return a; }

/* ---------------- a new game ---------------- */
/* players: [{name, human, skill, color}], 2..8; prev: {dealer} of the last game (Play again: the deal passes left, no draw) */
function newGame(opts,players,seed,prev){
  var n=(players||[]).length; if(n<MINP||n>MAXP) throw new Error("Egyptian War is for 2 to 8 players.");
  var o=normalize(mergeOpts(opts),n), v=versionOf(o.version);
  var G={v:VER,id:"egyptian",o:o,n:n,rs:(seed==null?Math.floor(Math.random()*4294967296):seed)>>>0,nd:deckCount(o,n),jk:jokersIn(o),total:0,
    players:players.map(function(p,i){ return {name:String((p&&p.name)||("Player "+(i+1))),human:!!(p&&p.human),skill:(p&&p.skill)||null,
      color:(p&&p.color!=null)?String(p.color):null,out:false,why:"",strikes:0,at:0,falses:0,rb:0,fck:-9,frun:0,place:0,st:newStats()}; }),
    h:[],kq:[],pile:[],pd:0,pdk:[],pby:[],ck:0,sl:[],won:null,chal:null,col:null,to:-1,turn:0,dir:1,phase:"play",plays:0,ms:0,
    lc:0,lcDone:false,outOrder:[],seq:0,fp:null,over:false,winner:-1,winners:[],why:"",slog:[],
    stats:{plays:0,slaps:0,falses:0,piles:0,chal:0,biggest:0,longest:0,fastest:0,late:0,burned:0},log:[],ai:null};
  var dk=[], c, k;
  for(c=0;c<G.nd;c++){ for(k=0;k<52;k++) dk.push(c*54+k); if(G.jk){ dk.push(c*54+52); dk.push(c*54+53); } }
  G.total=dk.length;
  if(prev&&prev.dealer!=null&&+prev.dealer>=0){
    var dl=(Math.floor(+prev.dealer)+1)%n;
    G.fp={rule:"pass",dealer:dl,first:(dl+1)%n,rounds:[]};
  } else {
    var dr=drawForDeal(G);
    if(v.first==="straws") G.fp={rule:"straws",first:dr.low,dealer:mod(dr.low-1,n),rounds:dr.rounds};
    else G.fp={rule:"low",dealer:dr.low,first:(dr.low+1)%n,rounds:dr.rounds};
  }
  shuffle(G,dk);                                                   // shuffle well [BIC]
  for(k=0;k<n;k++){ G.h.push([]); G.kq.push([]); }
  dealSeq(G).forEach(function(s,i){ G.h[s].unshift(dk[i]); G.kq[s].push(-1); });   // each card dealt onto the stack, face down, unseen
  G.turn=G.fp.first;
  G.players.forEach(function(p,s){ p.st.most=G.h[s].length; });
  log(G,nm(G,G.fp.dealer)+" deals. "+nm(G,G.fp.first)+" plays first.","first",G.fp.first);
  return G;
}

/* ---------------- moving cards ---------------- */
/* the whole pile (burned cards included) goes face down under s's stack, in order [WIK; WB] */
function take(G,s,ev,why,pat){
  var n=G.pile.length, known=G.pdk.concat(G.pile.slice(G.pd));
  for(var i=0;i<n;i++){ G.h[s].push(G.pile[i]); G.kq[s].push(known[i]); }
  var p=G.players[s]; touch(G,s);
  if(n>G.stats.biggest) G.stats.biggest=n;
  p.st.piles++; p.st.cards+=n; p.rb=0;
  if(G.h[s].length>p.st.most) p.st.most=G.h[s].length;
  if(why==="challenge") { p.st.chal++; G.stats.chal++; }
  G.stats.piles++;
  G.pile=[]; G.pd=0; G.pdk=[]; G.pby=[]; G.chal=null; G.col=null; G.to=-1; G.phase="play"; G.turn=s;
  ev.push({k:"take",s:s,n:n,why:why,pat:pat?{k:pat.k,name:pat.name,wild:pat.wild}:null});
}
/* a burn: the top card of s's stack goes face down under the pile (dead) [BIC; WIK] */
function burn(G,s,k,ev){
  var ids=[];
  for(var i=0;i<k&&G.h[s].length;i++){ var id=G.h[s].shift(), kv=G.kq[s].shift(); G.pile.unshift(id); G.pdk.unshift(kv); G.pd++; ids.push(id); }
  if(ids.length) touch(G,s);
  G.players[s].st.burned+=ids.length; G.stats.burned+=ids.length;
  return ids;
}
/* out for good: Bataille Corse / Pagat outs carry cards: they go under the pile, dead */
function putOut(G,s,why,ev){
  var p=G.players[s]; if(p.out) return;
  var k=G.h[s].length, ids=k?burn(G,s,k,ev):[];
  p.out=true; p.why=why; G.outOrder.push(s);
  if(G.chal&&G.chal.s===s){ G.chal=null; ev.push({k:"void",s:s}); }                 // a challenge by a player who is out is void
  if(G.phase==="collect"&&G.col&&G.col.s===s){ G.col=null; G.phase="play"; G.turn=s; }   // settle() passes the turn on
  ev.push({k:"out",s:s,why:why,ids:ids});
  log(G,nm(G,s)+(why==="strikes"?" has 3 strikes and is out.":why==="five"?" slapped wrongly too many times in a row and is out.":why==="three"?" made a third wrong slap and is out.":" slapped wrongly with no cards and is out."),"out",s);
}
function canSlap(G,s){
  if(G.over||!G.o.slaps) return false;
  var p=G.players[s]; if(!p||p.out) return false;
  if(G.o.noSlapIn&&!G.h[s].length) return false;
  return true;
}
function eligibleNow(G,s){ return canSlap(G,s)&&G.sl.indexOf(s)<0; }

/* ---------------- after every move: keep the turn on a seat that can act; find the end ---------------- */
function settle(G,ev){
  if(G.over) return;
  var H=holders(G);
  if(H.length>=2){ G.lc=0; G.lcDone=false; }
  if(G.phase==="play"&&G.lc===0){
    if(G.turn<0||!G.h[G.turn].length){
      if(G.chal&&G.chal.left>0&&G.turn>=0&&G.chal.s!==G.turn){
        /* the challenged player ran out of cards with chances left: the challenger takes the pile [WIK; DEN]; House: the next may take over */
        var nx=nextWith(G,G.turn);
        if(G.o.takeover&&nx>=0&&nx!==G.chal.s){ G.phase="takeover"; G.to=nx; ev.push({k:"ask",s:nx,left:G.chal.left,by:G.chal.s}); }
        else { G.phase="collect"; G.col={s:G.chal.s,why:"challenge"}; ev.push({k:"failed",s:G.chal.s,by:G.turn,ranOut:true}); }
      } else if(G.chal&&G.chal.s===G.turn&&G.chal.left>0){
        G.phase="collect"; G.col={s:G.chal.s,why:"challenge"}; ev.push({k:"failed",s:G.chal.s,by:G.turn,ranOut:true});
      } else {
        var nx2=G.turn>=0?nextWith(G,G.turn):(H.length?H[0]:-1);
        if(nx2>=0) G.turn=nx2;
        else if(G.pile.length){ G.phase="collect"; G.col={s:lastIn(G),why:"nocards"}; ev.push({k:"nocards",s:G.col.s}); }
      }
    }
  } else if(G.phase==="play"&&G.lc>0&&(G.turn<0||!G.h[G.turn].length)){
    G.lc=0; G.phase="collect"; G.col={s:topBy(G)>=0?topBy(G):H[0],why:"last"};
  }
  if(G.phase==="takeover"&&(G.to<0||!G.h[G.to].length)){ G.phase="collect"; G.col={s:G.chal.s,why:"challenge"}; G.to=-1; ev.push({k:"failed",s:G.chal.s,ranOut:true}); }
  var inn=[]; for(var q=0;q<G.n;q++) if(!G.players[q].out) inn.push(q);
  if(inn.length===1){ if(G.pile.length) take(G,inn[0],ev,"rest",null); return over(G,[inn[0]],"all",ev); }   // everyone else is out
  H=holders(G);
  if(H.length===1&&G.phase==="play"){
    var h=H[0], others=false;
    for(var s=0;s<G.n;s++) if(s!==h&&canSlap(G,s)) others=true;
    if(!G.pile.length){
      if(G.o.lastChance&&!G.lcDone&&others){ G.lcDone=true; G.lc=3; G.turn=h; G.chal=null; ev.push({k:"lastChance",s:h,n:3}); log(G,"Last chance! "+nm(G,h)+" turns 3 more cards.","last",h); }
      else if(!G.lc) return over(G,[h],"all",ev);
    } else if(!others&&(!G.chal||G.chal.s===h)){
      /* nobody else can ever win a card back (no slapping, or everyone else is out): the last holder takes the pile and the game */
      take(G,h,ev,"rest",null); return over(G,[h],"all",ev);
    }
  }
  if(G.phase==="collect"&&!G.pile.length){ G.phase="play"; G.turn=G.col?G.col.s:G.turn; G.col=null; settle(G,ev); }
}
function over(G,ws,why,ev){
  G.over=true; G.phase="over"; G.why=why; G.winners=ws.slice(); G.winner=ws[0]; G.chal=null; G.col=null; G.to=-1; G.lc=0;
  var st=standings(G); st.forEach(function(r){ G.players[r.s].place=r.place; });
  ev.push({k:"over",winner:G.winner,winners:ws.slice(),why:why});
  log(G,why==="time"?"Time! "+nm(G,ws[0])+" wins with the most cards."
    :why==="cap"?"The table calls it: "+nm(G,ws[0])+" has the most cards and wins."
    :why==="triple"?nm(G,ws[0])+" slapped a triple and wins the game!":nm(G,ws[0])+" has every card and wins!","over",ws[0]);
}
/* time limit / safety stop: the most cards wins; equal counts go to who got there first (every player has their own place, the CEO's rule) */
function mostCards(G){ var st=standings(G); return [st[0].s]; }

/* ---------------- the move API ---------------- */
function needList(G){
  if(G.over) return [];
  if(G.phase==="collect") return [G.col.s];
  if(G.phase==="takeover") return [G.to];
  return [G.turn];
}
function legal(G,s){
  var L=[]; if(G.over||!G.players[s]) return L;
  var nd=needList(G)[0];
  if(nd===s){
    if(G.phase==="play") L.push({t:"play",s:s});
    else if(G.phase==="collect") L.push({t:"collect",s:s});
    else if(G.phase==="takeover"){ L.push({t:"takeover",s:s,yes:true}); L.push({t:"takeover",s:s,yes:false}); }
  }
  if(eligibleNow(G,s)) L.push({t:"slap",s:s,ms:0});
  return L;
}
function defaultMove(G,s){
  if(s==null) s=needList(G)[0];
  var L=legal(G,s);
  for(var i=0;i<L.length;i++){ if(L[i].t==="takeover"&&L[i].yes) continue; if(L[i].t!=="slap") return L[i]; }
  return null;
}
var KEYS={play:["t","s"],collect:["t","s"],takeover:["t","s","yes"],slap:["t","s","ms"],slaps:["t","v"],clock:["t","ms"]};
function okKeys(m,allowed){ for(var k in m) if(m.hasOwnProperty(k)&&allowed.indexOf(k)<0) return false; return true; }
function seatOk(G,s){ return typeof s==="number"&&s===Math.floor(s)&&s>=0&&s<G.n; }
function msOk(ms){ return ms===undefined||(typeof ms==="number"&&isFinite(ms)&&ms>=0&&ms<=1e7); }
function apply(G,m){
  if(!m||typeof m!=="object"||!KEYS[m.t]) return fail("Unknown move.");
  if(!okKeys(m,KEYS[m.t])) return fail("Unexpected field in the move.");
  if(G.over) return fail("The game is over.");
  var ev=[];
  switch(m.t){
    case "play":
      if(!seatOk(G,m.s)) return fail("No such player.");
      if(G.phase!=="play"||G.turn!==m.s) return fail("It is not your turn to play.");
      if(!G.h[m.s].length) return fail("No cards to play.");
      play(G,m.s,ev); break;
    case "collect":
      if(!seatOk(G,m.s)) return fail("No such player.");
      if(G.phase!=="collect"||G.col.s!==m.s) return fail("Nothing to collect.");
      var why=G.col.why, n=G.pile.length;
      take(G,m.s,ev,why==="challenge"?"challenge":why,null);
      log(G,nm(G,m.s)+(why==="challenge"?" wins the challenge and takes "+n+" cards.":why==="last"?" keeps the last "+n+" cards.":" takes the last "+n+" cards."),"take",m.s);
      settle(G,ev); break;
    case "takeover":
      if(!seatOk(G,m.s)) return fail("No such player.");
      if(G.phase!=="takeover"||G.to!==m.s) return fail("No challenge to take over.");
      if(typeof m.yes!=="boolean") return fail("Say yes or no.");
      if(m.yes){ G.phase="play"; G.turn=m.s; G.to=-1; ev.push({k:"takeover",s:m.s,yes:true,left:G.chal.left}); log(G,nm(G,m.s)+" takes over the challenge ("+G.chal.left+" left).","takeover",m.s); }
      else { G.phase="collect"; G.col={s:G.chal.s,why:"challenge"}; G.to=-1; ev.push({k:"takeover",s:m.s,yes:false}); ev.push({k:"failed",s:G.chal.s}); log(G,nm(G,m.s)+" lets "+nm(G,G.chal.s)+" have the pile.","takeover",m.s); }
      settle(G,ev); break;
    case "slap":
      if(!seatOk(G,m.s)) return fail("No such player.");
      if(!msOk(m.ms)) return fail("Bad slap time.");
      if(!eligibleNow(G,m.s)) return fail(canSlap(G,m.s)?"One slap per card.":"You cannot slap now.");
      slaps(G,[{s:m.s,ms:m.ms||0}],ev); break;
    case "slaps":
      if(!Array.isArray(m.v)||!m.v.length||m.v.length>MAXP) return fail("No slaps.");
      var seen={};
      for(var i=0;i<m.v.length;i++){ var x=m.v[i];
        if(!x||typeof x!=="object"||!okKeys(x,["s","ms"])||!seatOk(G,x.s)||!msOk(x.ms)) return fail("Bad slap.");
        if(seen[x.s]||!eligibleNow(G,x.s)) return fail("A player in this window cannot slap."); seen[x.s]=1; }
      slaps(G,m.v.map(function(x){ return {s:x.s,ms:x.ms||0}; }),ev); break;
    case "clock":
      if(typeof m.ms!=="number"||!isFinite(m.ms)||m.ms<=0||m.ms>600000) return fail("Bad clock.");
      G.ms+=m.ms;
      if(G.o.timeLimit&&G.ms>=G.o.timeLimit*60000) over(G,mostCards(G),"time",ev);
      break;
  }
  if(!G.over&&G.plays>=CAP) over(G,mostCards(G),"cap",ev);
  return {ok:true,msg:"",ev:ev};
}

/* a card is turned: number cards pass the turn, J/Q/K/A start or answer a challenge [BIC; WIK; OXY; WB] */
function play(G,s,ev){
  var id=G.h[s].shift(); G.kq[s].shift(); touch(G,s);
  G.pile.push(id); G.pby.push(s); G.ck++; G.plays++; G.stats.plays++; G.sl=[]; G.won=null;
  var p=G.players[s]; p.st.plays++;
  var e={k:"play",s:s,id:id,ck:G.ck,n:G.pile.length}; ev.push(e);
  if(G.lc>0){                                       // House last chance: the holder turns 3 more cards; no challenges
    G.lc--; if(G.lc===0){ G.phase="collect"; G.col={s:s,why:"last"}; }
  } else {
    var ch=chances(G.o,id);
    if(G.chal&&G.o.tenStopsJack&&rank(id)===10&&rank(G.chal.id)===11&&G.chal.used===0){
      ev.push({k:"stop",s:s,by:G.chal.s}); log(G,nm(G,s)+"'s 10 stops the Jack.","stop",s);
      G.chal=null; G.turn=nextWith(G,s);
    } else if(ch>0){
      if(G.chal){ ev.push({k:"answered",s:s,by:G.chal.s}); if(G.chal.used+1>G.stats.longest) G.stats.longest=G.chal.used+1; }
      if(G.o.jokerReverse&&isJoker(id)){ G.dir=-G.dir; ev.push({k:"reverse",dir:G.dir}); }
      G.chal={s:s,id:id,n:ch,left:ch,used:0};
      G.turn=nextWith(G,s);
      ev.push({k:"challenge",s:s,id:id,n:ch,to:G.turn});
    } else if(G.chal){
      G.chal.left--; G.chal.used++;
      ev.push({k:"chance",s:s,left:G.chal.left,by:G.chal.s});
      if(G.chal.left===0){ G.phase="collect"; G.col={s:G.chal.s,why:"challenge"}; ev.push({k:"failed",s:G.chal.s,by:s}); }
    } else {
      if(G.o.jokerReverse&&isJoker(id)){ G.dir=-G.dir; ev.push({k:"reverse",dir:G.dir}); }
      G.turn=nextWith(G,s);
    }
  }
  var pat=pattern(G); if(pat) e.pat={k:pat.k,name:pat.name,wild:pat.wild,idx:pat.idx};
  if(!G.h[s].length) ev.push({k:"empty",s:s});
  settle(G,ev);
}

/* one arbitration window of slaps (RULES.md 2 "Slapping" and "False slaps"; 7 "Engine contract") */
function slaps(G,list,ev){
  var by=topBy(G), n=G.n;
  list=list.slice().sort(function(a,b){ if(a.ms!==b.ms) return a.ms-b.ms;
    var da=mod(a.s-by-1,n), db=mod(b.s-by-1,n); return by<0?a.s-b.s:da-db; });   // exact tie: the first player clockwise after the card's player
  var pat=pattern(G), won=false;
  for(var i=0;i<list.length;i++){
    var x=list[i], s=x.s, p=G.players[s];
    if(G.over) break;
    if(!canSlap(G,s)||G.sl.indexOf(s)>=0) continue;     // e.g. put out earlier in this window
    G.sl.push(s);
    if(pat&&!won){
      won=true; slapWin(G,s,x.ms,pat,ev);
    } else if(won||(G.won&&!G.pile.length&&x.ms<=G.won.ms+LATE)){
      /* a hand that lands on the hand that won: not a false slap [WIK; WB "hands landing on hands"], just too late */
      p.st.late++; G.stats.late++; G.slog.push({s:s,ms:x.ms,r:2,ck:G.ck}); ev.push({k:"late",s:s,ms:x.ms});
    } else {
      falseSlap(G,s,x.ms,ev);
    }
  }
  if(G.slog.length>60) G.slog.splice(0,G.slog.length-60);
  settle(G,ev);
}
function slapWin(G,s,ms,pat,ev){
  var p=G.players[s], n=G.pile.length;
  p.st.slaps++; G.stats.slaps++;
  if(!p.st.fastest||ms<p.st.fastest) p.st.fastest=ms;
  if(!G.stats.fastest||ms<G.stats.fastest) G.stats.fastest=ms;
  G.slog.push({s:s,ms:ms,r:1,ck:G.ck});
  ev.push({k:"slap",s:s,ms:ms,ok:true,pat:{k:pat.k,name:pat.name,wild:pat.wild,wilds:pat.wilds,idx:pat.idx},n:n,back:!G.h[s].length});
  log(G,nm(G,s)+": "+patText(pat)+"! Takes "+n+(n===1?" card.":" cards.")+(!G.h[s].length?" Back in the game!":""),"slap",s);
  take(G,s,ev,"slap",pat);
  G.won={s:s,ms:ms,ck:G.ck};
  if(pat.k==="triple"&&G.o.triple) over(G,[s],"triple",ev);
}
function falseSlap(G,s,ms,ev){
  var p=G.players[s], o=G.o, had=G.h[s].length;
  p.st.falses++; p.falses++; G.stats.falses++;
  G.slog.push({s:s,ms:ms,r:0,ck:G.ck});
  if(o.fiveOut){ if(p.fck===G.ck-1) p.frun++; else if(p.fck!==G.ck) p.frun=1; p.fck=G.ck; }
  if(o.pileToLast){
    /* Pagat classic [OXY]: the player who most recently played picks up the pile; if you slapped your own card, the player before you */
    if(!had){ ev.push({k:"false",s:s,ms:ms,ignored:true,ids:[]}); log(G,nm(G,s)+" slaps wrongly (out of cards: ignored).","false",s); }
    else {
      var last=topBy(G), to=-1;
      if(G.pile.length&&last>=0){
        to=last;
        if(last===s){ to=-1; for(var k=1;k<G.n;k++){ var j=mod(s-G.dir*k,G.n); if(!G.players[j].out){ to=j; break; } } }
      }
      if(to>=0&&!G.players[to].out){
        var n=G.pile.length;
        ev.push({k:"false",s:s,ms:ms,to:to,ids:[]});
        log(G,nm(G,s)+" slaps wrongly: "+nm(G,to)+" picks up "+n+" cards.","false",s);
        take(G,to,ev,"penalty",null);
      } else { ev.push({k:"false",s:s,ms:ms,ids:[]}); log(G,nm(G,s)+" slaps wrongly.","false",s); }
    }
    if(had&&o.out3&&p.falses>=3) putOut(G,s,"three",ev);
    if(o.fiveOut&&p.frun>5) putOut(G,s,"five",ev);
    return;
  }
  if(!had){
    /* out of cards and a wrong slap: out for good [DEN; BIC]; House three strikes [WIK] */
    if(o.strikes3){ p.strikes++; ev.push({k:"false",s:s,ms:ms,strike:p.strikes,ids:[]}); log(G,nm(G,s)+" slaps wrongly: strike "+p.strikes+".","false",s);
      if(p.strikes>=3) putOut(G,s,"strikes",ev); }
    else { ev.push({k:"false",s:s,ms:ms,ids:[]}); putOut(G,s,"false",ev); }
  } else {
    var k2=(o.burn2?2:1)+(o.rising?p.rb:0);
    var ids=burn(G,s,k2,ev); if(o.rising) p.rb++;
    ev.push({k:"false",s:s,ms:ms,ids:ids,n:ids.length});
    log(G,nm(G,s)+" slaps wrongly and burns "+ids.length+(ids.length===1?" card.":" cards."),"false",s);
    if(o.out3&&p.falses>=3) putOut(G,s,"three",ev);
  }
  if(o.fiveOut&&p.frun>5) putOut(G,s,"five",ev);
}

/* ---------------- standings: leader first ----------------
   Cards held, most first. Players who are out rank below everyone still in, the last one out highest (RULES.md 2 "End of game"). A
   player with no cards who may still slap in ranks above those who are out. EVERY PLAYER HAS THEIR OWN PLACE, 1 TO N (the CEO, 2026-10-16):
   equal card counts (only possible with the time limit or the safety stop, or at 0 cards) go to who got there first (the earlier change of
   count), and at 0 cards to who ran out last; then seat order. The winner is always first. */
function standings(G){
  var rows=G.players.map(function(p,s){ return {s:s,name:p.name,human:p.human,color:p.color,cards:G.h[s].length,out:p.out,
    canSlapIn:!p.out&&!G.h[s].length&&canSlap(G,s),strikes:p.strikes,win:G.winners.indexOf(s)>=0,place:0,
    outAt:p.out?G.outOrder.indexOf(s):-1}; });
  rows.sort(function(a,b){
    if(a.win!==b.win) return a.win?-1:1;
    if(a.out!==b.out) return a.out?1:-1;
    if(a.out&&b.out) return b.outAt-a.outAt;
    if(b.cards!==a.cards) return b.cards-a.cards;
    var pa=G.players[a.s].at||0, pb=G.players[b.s].at||0;
    if(pa!==pb) return a.cards>0?pa-pb:pb-pa;
    return a.s-b.s;
  });
  rows.forEach(function(r,i){ r.place=i+1; });
  return rows;
}

/* ---------------- snapshot (Party phones; seat -1 = the TV): nothing about any stack's order, only counts ---------------- */
function snapshot(G,seat){
  var me=seat>=0&&G.players[seat]?seat:-1, L=live(G);
  return {v:G.v,id:"egyptian",o:JSON.parse(JSON.stringify(G.o)),n:G.n,me:me,nd:G.nd,total:G.total,
    players:G.players.map(function(p,s){ return {s:s,name:p.name,human:p.human,color:p.color,count:G.h[s].length,out:p.out,why:p.why,strikes:p.strikes,
      canSlap:canSlap(G,s),place:p.place,st:JSON.parse(JSON.stringify(p.st))}; }),
    pile:L.slice(),by:G.pby.slice(),dead:G.pd,first:L.length?L[0]:null,ck:G.ck,
    chal:G.chal?{s:G.chal.s,id:G.chal.id,n:G.chal.n,left:G.chal.left,to:G.phase==="play"?G.turn:-1}:null,
    col:G.col?{s:G.col.s,why:G.col.why}:null,to:G.to,turn:G.turn,dir:G.dir,phase:G.phase,need:needList(G),lc:G.lc,
    plays:G.plays,ms:G.ms,timeLimit:G.o.timeLimit,fp:firstPlayer(G),stats:JSON.parse(JSON.stringify(G.stats)),standings:standings(G),
    over:G.over,winner:G.winner,winners:G.winners.slice(),why:G.why,log:G.log.slice(-8).map(function(e){ return e.t; }),
    legal:me>=0?legal(G,me):[],slapped:me>=0&&G.sl.indexOf(me)>=0,yourTurn:me>=0&&needList(G)[0]===me};
}

/* ---------------- invariants (tests, fuzz): [] = fine ---------------- */
function check(G){
  var err=[], o=G.o, s, i;
  if(G.v!==VER) err.push("save version");
  if(G.n!==G.players.length||G.n<MINP||G.n>MAXP) err.push("player count "+G.n);
  if(G.h.length!==G.n||G.kq.length!==G.n) err.push("stacks");
  var all=[].concat.apply([],G.h).concat(G.pile,G.aside||[]), seen={};
  if(all.length!==G.total) err.push("card count "+all.length+" of "+G.total);
  all.forEach(function(id){
    var ok=typeof id==="number"&&id===Math.floor(id)&&id>=0&&copyOf(id)<G.nd&&(base(id)<52||G.jk);
    if(!ok) err.push("bad card "+id); else if(seen[id]) err.push("card twice "+id); seen[id]=1; });
  for(s=0;s<G.n;s++){
    if(G.kq[s].length!==G.h[s].length) err.push("kq length "+s);
    for(i=0;i<G.kq[s].length;i++) if(G.kq[s][i]!==-1&&G.kq[s][i]!==G.h[s][i]){ err.push("kq wrong "+s+"/"+i); break; }
    var p=G.players[s];
    if(p.out&&G.h[s].length) err.push("out seat "+s+" holds cards");
    if(o.strikes3&&p.strikes>3) err.push("strikes "+s);
  }
  if(!(G.pd>=0&&G.pd<=G.pile.length)) err.push("dead count");
  if(G.pdk.length!==G.pd) err.push("pdk length");
  for(i=0;i<G.pd;i++) if(G.pdk[i]!==-1&&G.pdk[i]!==G.pile[i]) err.push("pdk wrong "+i);
  if(G.pby.length!==G.pile.length-G.pd) err.push("pby length");
  G.pby.forEach(function(x){ if(!seatOk(G,x)) err.push("pby seat "+x); });
  if(G.dir!==1&&G.dir!==-1) err.push("dir");
  if(G.chal){ if(!seatOk(G,G.chal.s)||!(G.chal.left>=0&&G.chal.left<=5)||G.chal.left+G.chal.used!==G.chal.n||!chances(o,G.chal.id)) err.push("chal "+JSON.stringify(G.chal));
    if(G.pile.length===G.pd) err.push("challenge with no live cards"); }
  if(G.over){
    if(G.phase!=="over") err.push("over but phase "+G.phase);
    if(!G.winners.length||G.winners.indexOf(G.winner)<0) err.push("over without a winner");
    if(G.why==="all"&&(holders(G).length!==1||G.pile.length||holders(G)[0]!==G.winner)) err.push("over 'all' but cards are spread");
  } else {
    if(G.phase==="play"){ if(!seatOk(G,G.turn)||!G.h[G.turn].length) err.push("turn with seat "+G.turn+" without cards"); if(G.col) err.push("col in play"); }
    else if(G.phase==="collect"){ if(!G.col||!seatOk(G,G.col.s)||G.players[G.col.s].out) err.push("collect without a seat"); if(!G.pile.length) err.push("collect an empty pile"); }
    else if(G.phase==="takeover"){ if(!o.takeover||!seatOk(G,G.to)||!G.h[G.to].length||!G.chal) err.push("bad takeover"); }
    else err.push("bad phase "+G.phase);
    if(holders(G).length===1&&!G.pile.length&&G.lc===0) err.push("one holder, empty pile, not over");
    if(!holders(G).length&&G.phase!=="collect") err.push("nobody holds cards");
    if(G.lc<0||G.lc>3) err.push("lc "+G.lc);
  }
  if(!o.slaps&&(G.stats.slaps||G.stats.falses)) err.push("slaps in a no-slap version");
  return err;
}

/* ---------------- tests only ----------------
   _rig(G, {h:[[ids top first]...], pile:[ids bottom first], pd, by:[seats], turn, chal}) sets the table; every card not named goes to
   G.aside (test-only, counted by check()). Public memory (kq) becomes "unseen". */
function rig(G,r){
  var used={}, all=[], k, s;
  for(s=0;s<G.n;s++) all=all.concat(G.h[s]); all=all.concat(G.pile,G.aside||[]);
  G.h=r.h.map(function(a){ a.forEach(function(id){ used[id]=1; }); return a.slice(); });
  G.kq=G.h.map(function(a){ return a.map(function(){ return -1; }); });
  G.pile=(r.pile||[]).slice(); G.pile.forEach(function(id){ used[id]=1; });
  G.pd=r.pd||0; G.pdk=[]; for(k=0;k<G.pd;k++) G.pdk.push(-1);
  G.pby=r.by?r.by.slice():G.pile.slice(G.pd).map(function(){ return 0; });
  G.aside=all.filter(function(id){ return !used[id]; });
  if(r.turn!=null) G.turn=r.turn;
  G.chal=r.chal||null; G.col=null; G.phase=r.phase||"play"; if(r.col) G.col=r.col; G.sl=[]; G.won=null; G.lc=0; G.lcDone=false;
  return G;
}

EG.Engine={VER:VER,MINP:MINP,MAXP:MAXP,LATE:LATE,CAP:CAP,SUITS:SUITS,PATS:PATS,PNAME:PNAME,RARE:RARE,
  VERSIONS:VERSIONS,HOUSE:HOUSE,HDESC:HDESC,NOT_OFFICIAL:NOT_OFFICIAL,houseFor:houseFor,houseRows:houseRows,
  defaultOpts:defaultOpts,mergeOpts:mergeOpts,versionOf:versionOf,versionOpts:versionOpts,normalize:normalize,maxPlayers:maxPlayers,
  deckCount:deckCount,jokersIn:jokersIn,lengthNote:lengthNote,totalCards:totalCards,
  base:base,copyOf:copyOf,isJoker:isJoker,rank:rank,rank1:rank1,suit:suit,isRed:isRed,rankLabel:rankLabel,cardName:cardName,shortName:shortName,cid:cid,
  isWild:isWild,chances:chances,patternOf:patternOf,pattern:pattern,patternWith:patternWith,patText:patText,live:live,
  newGame:newGame,legal:legal,apply:apply,need:needList,defaultMove:defaultMove,canSlap:canSlap,canSlapNow:eligibleNow,
  firstPlayer:firstPlayer,dealSeq:dealSeq,standings:standings,snapshot:snapshot,check:check,nextWith:nextWith,holders:holders,
  _rig:rig,_rnd:rnd};
if(typeof module!=="undefined"&&module.exports) module.exports=EG.Engine;
/* browsers: bring in the brain right after this file (the page and the Party pages all load engine.js); a failed load = computers still play */
if(typeof document!=="undefined"&&document.currentScript&&document.currentScript.src&&document.readyState==="loading"&&!EG.Brain){
  try{ document.write('<script src="'+document.currentScript.src.replace(/engine\.js(\?.*)?$/,"brain.js")+'"><\/script>'); }catch(e){}
}
})(typeof window!=="undefined"?window:globalThis);
