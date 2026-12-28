/* MOTOCROSS WAR — one race = one game of War (pure, no DOM). Node: module.exports = MXWar.Race; browser: window.MXWar.Race.
   The CEO (2026-10-16): "each game of war should represent each race"; a heat / semi / LCQ is a set number of battles, the Main Event a long
   race (first about 200 battles; the CEO's ~16:55 update: Main 40; v2 (~18:30): Main 80 by default, round.js LEN; one battle = one LAP), then
   whoever has the most cards; the holeshot = the winner of the first battle; a starting gate. v2: every lap's cards are kept for the battle
   board (G.lastLap: the card each rider turned, the war cards [down, up] per war, the winner and the pot) and a short lap log (G.laps, 12).
   War's rules are PORTED from war/engine.js (read-only; the War builder's commit "war: three down, the fourth decides; aces wild (the CEO's
   rules)"), the parts that make sense in a race: Three-card War by default (3 face down, the 4th up decides; Classic = 1 down), only the
   riders tied for the top card go to war (the CEO's rule; House row off = everyone joins, Pagat), a tie on the deciding card is a double war
   between the tied riders, Rule A (your last card plays for the war; House Rule B = too few cards and you are out), a deadlock when every
   tied rider is out of cards (their cards are set aside), the cards that don't divide evenly go to the winner of the first war (Dummies),
   won cards go to the bottom in a random order, deuces / aces / jokers wild (House; "wild counts as" top or an Ace). Not in a race: Peace,
   Hand War, Tod und Leben, Drunkard, Război and the 2-player-only rows (prisoners, joker steal, colour deal...): a race is everyone at once.
   Cards: ids as in war/engine.js: 0..51 = suit*13 + (rank-2), 52/53 = jokers (rank 15), deck k = k*54 + id. Decks are SCALED to the gate:
   o.cards cards per rider (26 = half a deck each, as in a 2-player game; 13 / 52 for a shorter / longer race), decks = ceil(riders*cards/52).
   2..40 riders. A race ends at the flag (o.len battles; a battle in progress, wars included, finishes first) or when one rider holds every card.
   Finishing order (standings): riders still in by cards held (most first); equal cards: the higher card in the last battle (a photo
   finish; "who got there first" can't separate them: every rider still in plays every battle, so every count changes every battle),
   then the gate order. Riders who ran out are behind, the last one out ahead of
   the earlier ones (same battle: more cards going into that battle, then the higher last card, then the gate). Every rider has their own
   place 1..N (the CEO's rule: never a shared place).
   Play is simultaneous: every human rider in G.need turns a card ({t:"flip",s}); the computer riders never block. step(G) resolves the next
   phase for everyone still pending (auto play, sims, a quiet Party phone). A race starts in phase "gate": {t:"drop"} drops the gate.
   State G is plain JSON (G.rs = the seedable RNG), so a race saves and continues exactly. snapshot(G, seat) = the public view (no packet
   contents: in War nobody sees a face-down card, not even its owner).
   mxcrash (the CEO, 2026-10-16 20:06; BG_audit/games/mxwar/CRASH-CONTRACT.md): a lost DOUBLE war = a crash and a remount, a lost TRIPLE war
   (or deeper) = a crash OUT (DNF, classified behind the finishers; the remaining cards go to the war's winner); every crash raises a yellow
   flag for the next lap (G.yellow): see crash().
   mxtime (the CEO, 2026-10-17: "the cards decide REAL lap times"): when a race is built with a time-model info (newRace's 4th argument) G.tm
   (mxwar/time.js, MXWar.Time) turns every battle into a lap: endBattle calls MX.Time.lap(G) right after the battle, standings(G) is then the
   order of RACE TIMES (the same rows as before plus laps, t, gap, gs, int; the old cards order stays as chest(G)), and finish(G) takes the
   classification from the model. War itself (the pot, the wars, G.rs, the House rules) is untouched; a race without G.tm (an old save) runs
   exactly as before.
   mxbeat (the CEO, 2026-10-19: "Every 10 seconds, there needs to be a card flip"; BG_audit/sprint/mxact/ACTION-PLAN-v3.md, the reference v3/war3.js):
   a race built with tminfo.beat (G.o.beat = 10000 ms) is a BEAT race: every 10 s of race clock every rider still racing turns a card (G.battle counts
   BEATS); the battle is fought on TABLES of up to 4 riders within reach of each other on the track (MXWar.Beat.tables; the gate = one table, its
   winner the holeshot) with every House rule per table, and a rider on his own CHASES the rider just ahead (MXWar.Beat.chases: time, no cards); a whole
   battle is decided at once (War has no decisions: a war is part of its beat); 52 cards per rider whatever the House row says; the flag comes from
   the time model (the last rider in: G.tm.done). The drop ({t:"drop"}) fights the gate's battle in the same act: the riders leave as the gate drops
   (the CEO's addendum). THE GATE-DROP PILE-UP (the addendum, 2026-10-19 ~13:20): on the gate-drop battle only, every rider whose card is the lowest
   card of the deck (lowestVal: the 2s; the 3s when deuces are wild ...; a wild card never) goes down in the bunch and remounts (a crash with pile = 1;
   one crash even if he also lost a double war at the gate). A person's flip in a beat race only LOCKS his card ({t:"flip"} marks it); step(G, {clock})
   turns every card at the lock. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Race) return;
var VER=1, MINR=2, MAXR=40;
/* the decks' worth of cards each rider is dealt in a race of fast hands (the old beat: 1 deck = 52). A stack is a random walk (a hand moves a rider's stack by -1 or up to +3 and more in a war):
   with 52 cards a 5-minute race of 1.25 s hands put 12% of the riders out of cards; the cards needed grow with the square root of the hands, so K = 2.3 x sqrt(hands / 326), 3 to 6 decks
   (measured: 5 min = 326 hands: 0 of 570 riders out of cards at 3 decks; 20 min SX main about 4; a 30 min moto about 5) */
function dealDecks(info,hand){
  var B=BM(), f=B&&B.fmtOf?B.fmtOf(info):null, p=+info.p||55, secs=f?f.min*60+(f.plus+1)*p:(+info.L||10)*p, H=secs*1000/hand;
  return Math.max(3,Math.min(6,Math.ceil(2.3*Math.sqrt(H/326))));
}
var SUITS=["S","H","D","C"], SYM={S:"♠",H:"♥",D:"♦",C:"♣",J:""};
var RNAME={11:"Jack",12:"Queen",13:"King",14:"Ace",15:"Joker"}, SNAME={S:"Spades",H:"Hearts",D:"Diamonds",C:"Clubs"};

/* ---------------- cards (as war/engine.js) ---------------- */
function base(id){ return id%54; }
function copyOf(id){ return (id/54)|0; }
function isJoker(id){ return id%54>=52; }
function rank(id){ id%=54; return id>=52?15:2+id%13; }
function suit(id){ id%=54; return id>=52?"J":SUITS[(id/13)|0]; }
function isRed(id){ id%=54; if(id>=52) return id===52; var s=(id/13)|0; return s===1||s===2; }
function rankLabel(r){ return r===15?"Joker":r===14?"A":r===13?"K":r===12?"Q":r===11?"J":String(r); }
function shortName(id){ return isJoker(id)?"Joker":rankLabel(rank(id))+SYM[suit(id)]; }
function cardName(id){ if(isJoker(id)) return isRed(id)?"Red Joker":"Black Joker"; var r=rank(id); return (RNAME[r]||String(r))+" of "+SNAME[suit(id)]; }
function plural(r){ return r===15?"Jokers":r===6?"6s":(RNAME[r]?RNAME[r]+"s":r+"s"); }

/* ---------------- RNG (mulberry32 in G.rs, as war/engine.js) ---------------- */
function rnd(G){ var t=(G.rs=(G.rs+0x6D2B79F5)>>>0); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }
function rint(G,n){ return Math.floor(rnd(G)*n); }
function shuffle(G,a){ for(var i=a.length-1;i>0;i--){ var j=rint(G,i+1), t=a[i]; a[i]=a[j]; a[j]=t; } return a; }

/* ---------------- options ---------------- */
function defaultOpts(){
  return {
    version:"three",   // the CEO's War: Three-card War, 3 down and the 4th up decides
    down:3,            // face-down cards in a war (set by the Version; noDown = 0)
    onlyTied:true,     // the CEO's rule: only the riders tied for the top card fight the war (off = everyone joins, Pagat)
    outLoses:false,    // House (Rule B): too few cards to complete a war = you are out. Off = Rule A: your last card plays for the war
    noDown:false,      // House: no face-down card in a war (19th-century Bataille)
    deucesWild:false,  // House: every 2 is wild
    acesWild:false,    // House (the CEO): every Ace is wild
    jokersWild:false,  // House: 2 jokers join every deck and they are wild
    wildAs:"top",      // a wild card is: top (beats every card that isn't wild) | ace (counts as an Ace)
    cards:26,          // cards per rider (13 | 26 | 52): the decks scale with the gate. A season passes "auto" (the House row's default) and season.js
                       // turns it into 52 for a stadium race of more than 16 laps, else 26 (time.js cardsFor); here "auto" is read as 26
    len:30,            // battles ("laps") to the flag
    rank:null,         // "cards" = the CEO's rule (2026-12-20): the places of a beat race are the order of the cards held (beat.js rankOn); null = the old way (race times)
    form:false,        // the OLD House "Real form" (TASK.md): riders with an edge (entrant.edge 1..2, the season gave it to the real top 10 of that year)
                       // swap their lowest card for a better one from a rider with no edge, once per edge point after the deal. Kept for the saves made
                       // with it on (an old form:true keeps these edges); the Menu's row is now "Real riders' strength" (real, below)
    falls:null,        // brief 110: "old" (tests only) = the many falls of the races made before 2026-12-24; anything else = few falls that cost (beat.js FEW)
    fg:"off",          // "Fast gate start" (brief 91, the CEO 2026-12-23: the riders go quick off the gate, no delay): off | on. The bunch is tight at turn 1 (beat.js FG_K1: the back riders are not held back for seconds on the straight, the stagger is carried through lap 1); absent / off = the start of before. The game's own default for a NEW season is "on" (a race or season saved before has no key = Off = it replays exactly as it did)
    real:"off"         // "Real riders' strength" (brief 65/77, the CEO 2026-12-22): off | light | real (Realistic) | strong. Absent / off = every rider equal
                       // (a race or season saved before keeps its meaning; the game's own default for a NEW season is "real"): see realEdge
  };
}
/* REAL RIDERS' STRENGTH (brief 65/77; BG_audit/games/mxwar/fix18). The CEO (2026-12-22): "The riders that finished the best that year ... should be the ones competing to
   win ... it's still left up to the cards ... I don't want it to be impossible for the people playing to win." Every entrant carries a rating rt (0..1, season.js
   ratingOf: the real year's final place, points per start and wins; the people at a good top-10 rider's level). After the deal, a rider rated above the gate's
   9th best (the line) holds MORE cards, a rider rated below it FEWER (Tu / Td: share of a pile per unit of rating above / below the line; U: the most a rider
   gains, so a dominant champion is not unbeatable; F: the most a rider gives; the cards given that the riders above do not take are set aside, out of play).
   Only the NUMBER of cards changes (no card's value: a better deck was tried and made the stars crash far less than the rest, fix18 cal8-11): the cards still
   decide every hand, the crashes come from the cards exactly as before
   (the lowest card at the gate, a lost double / triple war), and the bikes reach the order of the stacks by pace (beat.js, ONE TRUTH). A star holds a bigger
   stack, so he usually ends up at the front; he can still lose his stack in wars, crash, or be beaten. No random number is drawn (the piles are already shuffled),
   only + - * / and round: the TV, the phones and a replay agree. A race is built with it only when o.real is light / real / strong (its own flag, saved with the race). */
var REAL={ light:{Tu:0.5,Td:1.5,F:0.25,U:0.2,K:9,aside:1}, real:{Tu:1.0,Td:3.0,F:0.5,U:0.4,K:9,aside:1}, strong:{Tu:1.6,Td:4.5,F:0.6,U:0.7,K:9,aside:1} };
var REAL_IDS=["off","light","real","strong"];
var VERSIONS=[
  {id:"three",name:"Three-card War",tag:"3 down, the 4th decides",opts:{down:3}},
  {id:"classic",name:"Classic War",tag:"1 down, 1 up",opts:{down:1}}
];
/* [key, label, type, choices, house (1 = tag "House")] */
var HOUSE=[
  ["onlyTied","Only the tied riders go to war","bool",null,0],
  ["outLoses","Out of cards in a war = you're out","bool",null,1],
  ["noDown","No face-down cards in a war","bool",null,1],
  ["deucesWild","Deuces are wild","bool",null,1],
  ["acesWild","Aces are wild","bool",null,1],
  ["jokersWild","Jokers are wild","bool",null,1],
  ["wildAs","Wild cards count as","choice",[["top","Higher than every card"],["ace","An Ace"]],1],
  ["real","Real riders' strength","choice",[["off","Off (every rider equal)"],["light","Light"],["real","Realistic"],["strong","Strong"]],1],
  ["fg","Fast gate start","choice",[["off","Off (the old start)"],["on","On"]],1]
  /* (mxbeat: the "Cards per rider" row left the sheet: a beat race deals 52 cards per rider whatever it says; options.cards stays in saves for the per-lap races) */
];
function mergeOpts(o){ var d=defaultOpts(); for(var k in (o||{})) if(o[k]!==undefined&&d.hasOwnProperty(k)) d[k]=o[k]; return d; }
function versionOf(id){ for(var i=0;i<VERSIONS.length;i++) if(VERSIONS[i].id===id) return VERSIONS[i]; return null; }
function normalize(o,n){
  var v=versionOf(o.version); if(!v){ o.version="three"; v=VERSIONS[0]; }
  o.down=v.opts.down;
  ["onlyTied","outLoses","noDown","deucesWild","acesWild","jokersWild","form"].forEach(function(k){ o[k]=!!o[k]; });
  if(o.noDown) o.down=0;
  if(o.falls!=="old") delete o.falls;   /* (no key at all: an ordinary race) */
  if(o.fg!=="on") delete o.fg;   /* (brief 91: off / unknown: no key at all, so a race with it off is exactly the race of before) */
  if(REAL_IDS.indexOf(o.real)<1) delete o.real;   /* (off / unknown: no key at all, so a race with it off is exactly the race of before) */
  o.wildAs=(o.wildAs==="ace"&&!o.acesWild)?"ace":"top";   // as war/engine.js: with Aces wild, "counts as an Ace" means nothing
  o.cards=+o.cards; if(o.cards!==13&&o.cards!==52) o.cards=26;
  o.len=Math.max(1,Math.min(2000,Math.floor(+o.len||30)));
  if(n<3) o.onlyTied=false;
  o.nd=Math.max(1,Math.ceil((n||2)*o.cards/52));
  return o;
}
function buildDeck(o){
  var d=[], k, i;
  for(k=0;k<o.nd;k++){ for(i=0;i<52;i++) d.push(k*54+i); if(o.jokersWild){ d.push(k*54+52); d.push(k*54+53); } }
  return d;
}

/* ---------------- comparing cards (war/engine.js winnersOf, without the Versions a race doesn't use) ---------------- */
function anyWild(o){ return !!(o.deucesWild||o.jokersWild||o.acesWild); }
function isWild(G,id){ var o=G.o||G; if(!anyWild(o)) return false; var b=id%54; return b>=52?!!o.jokersWild:((!!o.deucesWild&&b%13===0)||(!!o.acesWild&&b%13===12)); }
function val(G,id){ if(isWild(G,id)) return G.o.wildAs==="ace"?14:100; return rank(id); }
function winnersOf(G,ids){
  var i, w=[], best=-1;
  for(i=0;i<ids.length;i++){ var v=val(G,ids[i]); if(v>best){ best=v; w=[i]; } else if(v===best) w.push(i); }
  return w;
}
/* can any card in this game beat card c? (a deadlock test: the tied riders who are out of cards can never break their tie) */
function canBeat(G,c){
  var v=val(G,c), o=G.o, b;
  for(b=0;b<54;b++){ if(b>=52&&!o.jokersWild) continue; if(val(G,b)>v) return true; }
  return false;
}

/* ---------------- holdings ---------------- */
function total(G,s){ return G.r[s].pk.length; }
function canPlay(G,s){ var p=G.r[s]; return !p.out&&p.pk.length>0; }
function log(G,t,k){ G.log.push({t:t,k:k||"",b:G.battle}); if(G.log.length>40) G.log.splice(0,G.log.length-40); }
function nm(G,s){ return G.r[s].name; }
function names(G,arr){ var a=arr.map(function(s){ return nm(G,s); }); if(a.length>4) return a.slice(0,3).join(", ")+" and "+(a.length-3)+" more"; return a.length<=2?a.join(" and "):a.slice(0,-1).join(", ")+" and "+a[a.length-1]; }

/* mxtime: the time model (mxwar/time.js), read lazily so the two files may load in either order */
function TM(){ return MX.Time||(typeof require==="function"?require("./time.js"):null); }

/* ---------------- a new race ----------------
   entrants: [{id, name, human}] in GATE order (the gate pick: index 0 picks first). seed: 32-bit int (the season draws it). */
function newRace(opts,entrants,seed,tminfo){
  var n=(entrants||[]).length; if(n<MINR||n>MAXR) throw new Error("A race is for 2 to 40 riders.");
  var o=normalize(mergeOpts(opts),n), bt=!!(tminfo&&tminfo.beat);
  /* mxbeat: a beat race deals 52 cards per rider whatever the House row says (13 / 26 run riders out of cards in a race of 45-230 battles); the row's
     value is kept (o.house); o.pileup === false (tests only, never the game) leaves out the CEO's gate-drop pile-up */
  if(bt){ o.house=opts&&opts.cards!=null?opts.cards:"auto"; o.cards=52; o.nd=Math.max(1,Math.ceil(n*52/52)); o.beat=10000; o.deal=1; if(opts&&opts.pileup===false) o.pileup=false;
    o.rank=opts&&opts.rank==="time"?null:opts&&opts.rank==="cards"?"cards":"pace";   /* brief 70 (the CEO 2026-12-22, ONE TRUTH): a new race is "pace": the track is the order, the cards set the pace (beat.js paceOn); "cards" (a saved race, tests) keeps the old table */
    o.beat=tminfo.hand>0?+tminfo.hand:(BM()?BM().HAND_MS:10000);
    if(o.beat<10000){ var K=tminfo.decks>0?tminfo.decks|0:dealDecks(tminfo,o.beat); o.deal=K; o.nd=Math.max(1,n*K); } }   /* (a hand a tenth as long means about ten times the hands: a rider is dealt enough decks' worth that the stacks last the race) */   /* the fast hands (the CEO, 2026-12-20: "card flips very fast"): the beat's length (ms of race clock; MXWar.Beat.HAND_MS); a race built before has 10000 */   /* the CEO (2026-12-20): "it's the highest card wins": a new beat race ranks by cards held (a save made before keeps no o.rank = the race times; tests may ask rank:"time") */
  else o.rank=null;
  var G={v:VER,id:"mxrace",o:o,n:n,rs:(seed==null?Math.floor(Math.random()*4294967296):seed)>>>0,
    r:entrants.map(function(e,i){ var p={id:e&&e.id!=null?e.id:i,name:String((e&&e.name)||("Rider "+(i+1))),human:!!(e&&e.human),edge:o.form?Math.max(0,Math.min(2,(e&&e.edge)|0)):0,pk:[],out:false,outAt:-1,outN:0,bn:0,lc:0,crashes:0,dnf:null}; if(bt) p.fin=false; return p; }),
    kitty:[],aside:[],tb:[],cur:{},part:[],bpart:[],warN:0,down:0,wars:0,phase:"gate",battle:0,need:[],pick:{},
    hs:-1,over:false,why:"",res:null,last:null,yellow:null,
    st:{won:[],led:[],wars:0,chain:0,pot:0,leader:-1,changes:0,crashes:0},log:[]};
  if(bt){ G.st.d2=0; G.st.d3=0; G.st.tables=0; G.st.lone=0; G.st.pile=0; G.flips=[]; if(o.beat<10000) G.cs=G.rs; }   /* (cs: the race's own seed, the root of the stable hashes of the fast hands: a fall's length, whether a lost war falls) */
  for(var i=0;i<n;i++){ G.st.won.push(0); G.st.led.push(0); }
  var deck=shuffle(G,buildDeck(o)), per=Math.floor(deck.length/n);
  for(i=0;i<per*n;i++) G.r[i%n].pk.push(deck[i]);
  for(;i<deck.length;i++) G.kitty.push(deck[i]);
  if(o.real){ for(i=0;i<n;i++){ var e1=entrants[i], rt=e1&&+e1.rt>0?+e1.rt:0; G.r[i].rt=rt>1?1:Math.round(rt*1000)/1000; } realEdge(G); }
  else if(o.form) formEdge(G);
  if(tminfo){ var TM0=TM(); if(TM0) TM0.init(G,tminfo); }   /* mxtime: the lap times of this race (info: series, year, kind, L, p, fl, b), right after the deal */
  log(G,n+" riders behind the gate: "+deck.length+" cards ("+o.nd+(o.nd>1?" decks":" deck")+"), "+per+" each.","gate");
  if(G.kitty.length) log(G,G.kitty.length+" left-over card"+(G.kitty.length>1?"s go":" goes")+" to the winner of the first war.","gate");
  return G;
}

/* House "Real form": each edge point swaps the rider's lowest card with a random higher card of a random rider who has no edge */
function formEdge(G){
  var pool=[], s, k;
  for(s=0;s<G.n;s++) if(!G.r[s].edge) pool.push(s);
  if(!pool.length) return;
  for(s=0;s<G.n;s++) for(k=0;k<G.r[s].edge;k++){
    var me=G.r[s].pk, lo=0, i; for(i=1;i<me.length;i++) if(val(G,me[i])<val(G,me[lo])) lo=i;
    var them=G.r[pool[rint(G,pool.length)]].pk, j=rint(G,them.length);
    if(val(G,them[j])>val(G,me[lo])){ var t=me[lo]; me[lo]=them[j]; them[j]=t; }
  }
}

/* Real riders' strength (see REAL). THE LINE: the rating of the gate's K-th best rider (9th: the top-10 line; people included; in a small gate the best of its first half). A rider above it is dealt
   Tu x (his rating - the line) more of a pile (U at most), a rider below it Td x (the line - his rating) less (F at most). The cards a rider gives are the last ones
   of his pile and the cards a rider gets go to the end of his: the piles were dealt from a shuffled deck, so no draw is needed. What the riders below give and
   the riders above may take are rarely equal: the smaller of the two moves (the givers give less, or the takers take less, in proportion), and the cards taken
   but not wanted are set aside (out of play, as a dead heat's: a big gate of back-markers does not hand a star a mountain of cards). Largest remainder, seat
   order on ties. */
function realEdge(G){
  var P=REAL[G.o.real]; if(!P) return;
  var n=G.n, s, k, per=G.r[0].pk.length, want=[], give=[], pool=[], tot=0, up=0, dn=0, srt=[];
  for(s=0;s<n;s++) srt.push(G.r[s].rt);
  srt.sort(function(a,b){ return b-a; });
  var ref=srt[Math.max(0,Math.min(P.K,Math.round(0.45*n))-1)];   /* (the line: the K-th best of the gate, or under half a small gate) */
  for(s=0;s<n;s++){ var e=G.r[s].rt-ref, d=e>0?P.Tu*e:P.Td*e; d=d<-P.F?-P.F:d>P.U?P.U:d; want.push(d>0?d:0); give.push(d<0?-d:0); if(d>0) up+=d; else dn-=d; }
  if(!(up>0)||!(dn>0)) return;
  var kg=P.aside?1:(up<dn?up/dn:1), ku=up>dn?dn/up:1;   /* (aside: the givers always give their share; else only what the takers want) */
  for(s=0;s<n;s++){ var g=Math.round(per*give[s]*kg); for(k=0;k<g;k++) pool.push(G.r[s].pk.pop()); }
  tot=pool.length; if(!tot) return;
  var use=Math.min(tot,Math.round(per*up*ku)), got=[], rem=[], left=use;
  for(s=0;s<n;s++){ var q=use*want[s]/up, f=Math.floor(q); got.push(f); rem.push(q-f); left-=f; }
  while(left>0){ var b=-1; for(s=0;s<n;s++) if(want[s]>0&&rem[s]>=0&&(b<0||rem[s]>rem[b])) b=s; if(b<0) break; got[b]++; rem[b]=-1; left--; }
  var j=0; for(s=0;s<n;s++) for(k=0;k<got[s]&&j<tot;k++) G.r[s].pk.push(pool[j++]);
  while(j<tot) G.aside.push(pool[j++]);
}

/* ---------------- moves ---------------- */
function fail(msg){ return {ok:false,msg:msg,ev:[]}; }
function onlyKeys(m,keys){ for(var k in m) if(keys.indexOf(k)<0) return false; return true; }
function needList(G){ return G.over?[]:G.need.filter(function(s){ return !G.pick[s]; }); }
function legal(G,s){
  if(G.over) return [];
  if(G.phase==="gate") return [{t:"drop"}];
  return G.need.indexOf(s)>=0&&!G.pick[s]?[{t:"flip",s:s}]:[];
}
function apply(G,m){
  if(!G||G.over) return fail("The race is over.");
  if(!m||typeof m!=="object") return fail("No move.");
  var ev=[];
  if(G.phase==="gate"){
    if(m.t!=="drop"||!onlyKeys(m,["t","s"])) return fail("The gate hasn't dropped yet.");
    dropGate(G,ev);
    if(isBeat(G)) beatNow(G,ev,null);   /* mxbeat (the CEO's addendum): the riders leave as the gate drops: the gate's battle is fought in the same act, every card turned */
    return {ok:true,ev:ev};
  }
  if(m.t!=="flip"||!onlyKeys(m,["t","s"])) return fail("Turn up your card.");
  var s=+m.s; if(!G.r[s]) return fail("No such rider.");
  if(G.need.indexOf(s)<0||G.pick[s]) return fail(nm(G,s)+" has nothing to do now.");
  G.pick[s]=1; ev.push({e:"acted",s:s});
  if(isBeat(G)) return {ok:true,ev:ev};   /* mxbeat: an early flip LOCKS his card for the beat; the battle comes at the lock (step) */
  if(allActed(G)) resolve(G,ev);
  return {ok:true,ev:ev};
}
function allActed(G){ for(var i=0;i<G.need.length;i++) if(!G.pick[G.need[i]]) return false; return true; }
/* everyone still pending acts (computers never wait; a human on Auto or a quiet Party phone) and the phase resolves.
   mxbeat: opt = {clock: [seats whose shot clock ran out]} (the page's / the TV's record; nothing in the race depends on it) */
function step(G,opt){
  var ev=[]; if(!G||G.over) return ev;
  if(G.phase==="gate"){ dropGate(G,ev); if(isBeat(G)) beatNow(G,ev,null); return ev; }
  if(isBeat(G)){ beatNow(G,ev,opt||null); return ev; }
  G.need.forEach(function(s){ if(!G.pick[s]){ G.pick[s]=1; ev.push({e:"acted",s:s,auto:true}); } });
  resolve(G,ev); return ev;
}
/* a whole battle (wars included) */
function battle(G){ var ev=[], b=G.battle, k=0; if(G.phase==="gate"){ dropGate(G,ev); if(isBeat(G)){ beatNow(G,ev,null); return ev; } } while(!G.over&&G.battle===b&&k++<10000) ev=ev.concat(step(G)); return ev; }
function run(G){ var k=0; while(!G.over&&k++<1e6) step(G); return G; }
function defaultMove(G,s){ var L=legal(G,s); return L.length?L[0]:null; }

function dropGate(G,ev){
  ev.push({e:"gate",n:G.n,order:G.r.map(function(p,i){ return i; })});
  log(G,"The gate drops!","gate");
  startBattle(G);
}
function startBattle(G){
  G.phase="flip"; G.pick={}; G.warN=0; G.down=0; G.tb=[]; G.cur={}; G.part=[]; G.bpart=[];
  if(G.yellow&&G.yellow.lap<G.battle+1) G.yellow=null;   /* the yellow flag flies for the lap after the crash, then it's gone */
  G.need=[]; for(var s=0;s<G.n;s++) if(G.r[s].human&&canPlay(G,s)) G.need.push(s);
}
function resolve(G,ev){ if(G.phase==="flip") reveal(G,ev); else if(G.phase==="war") warFlip(G,ev); }

/* every card turns at once */
function reveal(G,ev){
  var cards=[]; G.part=[]; G.tb=[]; G.cur={}; G.warN=0;
  G.lap={b:G.battle+1,c:{},w:{}};   /* v2 battle board: the card every rider turned this lap, and the war cards */
  for(var s=0;s<G.n;s++){ var p=G.r[s]; if(!canPlay(G,s)) continue; p.bn=p.pk.length; var c=p.pk.shift(); G.part.push(s); G.tb.push({s:s,c:c,up:true,w:0}); G.cur[s]=c; G.lap.c[s]=c; cards.push({s:s,c:c}); }
  G.bpart=G.part.slice(); G.pick={}; G.need=[];
  ev.push({e:"reveal",w:0,b:G.battle+1,cards:cards});
  settle(G,ev);
}
function settle(G,ev){
  var o=G.o, part=G.part, ids=part.map(function(s){ return G.cur[s]; }), best=winnersOf(G,ids).map(function(i){ return part[i]; });
  if(best.length===1) return win(G,best[0],ev,true);
  var fighters=o.onlyTied?best:part.slice();
  /* war/engine.js: every tied rider out of cards = their last cards stay up and can never break the tie: a deadlock when no other fighter can
     lay a card or no card beats theirs (the cards are set aside, the battle ends; riders with no cards are out) */
  if(best.every(function(s){ return total(G,s)===0; })){
    var rest=fighters.filter(function(s){ return best.indexOf(s)<0&&total(G,s)>0; });
    if(!rest.length||!canBeat(G,G.cur[best[0]])) return deadlock(G,best,ev);
  }
  if(!fighters.some(function(s){ return total(G,s)>0; })) return deadlock(G,best,ev);
  startWar(G,fighters,best,ev);
}
function tieWord(G,best){
  var nat=best.filter(function(s){ return !isWild(G,G.cur[s]); }), wl=best.length-nat.length;
  if(!nat.length) return "wild cards";
  return plural(rank(G.cur[nat[0]]))+(wl?" and "+(wl>1?wl+" wild cards":"a wild card"):"");
}
function warWord(n){ return n<=1?"War!":n<=5?["Double","Triple","Quadruple","Quintuple"][n-2]+" war!":"War number "+n+"!"; }
function startWar(G,fighters,best,ev){
  var o=G.o, k=o.down; G.warN++; G.wars++; G.st.wars++;
  if(o.outLoses){
    var shortS=fighters.filter(function(s){ return total(G,s)<k+1; });
    if(shortS.length){
      shortS.forEach(function(s){ var p=G.r[s]; p.pk.forEach(function(c){ G.tb.push({s:s,c:c,up:false,w:G.warN}); }); p.pk=[]; });
      ev.push({e:"short",seats:shortS});
      log(G,names(G,shortS)+(shortS.length>1?" don't":" doesn't")+" have enough cards for the war: out.","out");
      var rest=fighters.filter(function(s){ return shortS.indexOf(s)<0; });
      if(!rest.length){ potAside(G,"short"); return endBattle(G,-1,ev); }
      if(rest.length===1) return win(G,rest[0],ev);
      fighters=rest;
    }
  }
  G.part=fighters; G.down=k; G.phase="war"; G.pick={};
  G.need=fighters.filter(function(s){ return G.r[s].human&&total(G,s)>0; });
  ev.push({e:"war",n:G.warN,seats:fighters.slice(),tied:best.slice(),down:k});
  log(G,warWord(G.warN)+" "+names(G,best)+" tie with "+tieWord(G,best)+".","war");
}
function warFlip(G,ev){
  var k=G.down, laid=[];
  G.part.forEach(function(s){
    var p=G.r[s], a=p.pk.length, nd=0, up=G.cur[s], held=true;
    if(a>0){
      nd=Math.min(k,a-1);
      for(var i=0;i<nd;i++){ G.tb.push({s:s,c:p.pk.shift(),up:false,w:G.warN}); }
      up=p.pk.shift(); G.tb.push({s:s,c:up,up:true,w:G.warN}); G.cur[s]=up; held=false;
    }
    laid.push({s:s,down:nd,c:up,held:held});
    if(G.lap){ (G.lap.w[s]=G.lap.w[s]||[]).push([nd,held?null:up]); }
  });
  G.pick={}; G.need=[];
  ev.push({e:"reveal",w:G.warN,cards:laid});
  settle(G,ev);
}
function potAside(G,how){
  var pot=G.tb.map(function(e){ return e.c; });
  pot.forEach(function(c){ G.aside.push(c); });
  G.last={b:G.battle+1,w:-1,n:pot.length,war:G.warN,how:how};
  G.tb=[]; return pot.length;
}
function deadlock(G,tied,ev){
  var n=potAside(G,"deadlock");
  ev.push({e:"deadlock",seats:tied.slice(),n:n});
  log(G,names(G,tied)+" tie with their last cards: "+n+" cards are set aside.","tie");
  return endBattle(G,-1,ev);
}
/* race realism, second pass: a race made with tm.rc.r2 gives the holeshot to the rider who is really first into turn 1 (racecraft.js holeshot); any other race: the winner of the table */
function hsOf(G,w){ var C=G.tm&&G.tm.rc; return C&&C.r2&&MX.Craft?MX.Craft.holeshot(G,w):w; }
function win(G,w,ev,fought){
  var war=G.warN>0, pot=G.tb.map(function(e){ return e.c; }), kit=0;
  if(war&&G.kitty.length){ kit=G.kitty.length; G.kitty.forEach(function(c){ pot.push(c); }); G.kitty=[]; ev.push({e:"kitty",s:w,n:kit}); }
  shuffle(G,pot);
  var p=G.r[w]; pot.forEach(function(c){ p.pk.push(c); });
  G.st.won[w]++; if(G.warN>G.st.chain) G.st.chain=G.warN; if(pot.length>G.st.pot) G.st.pot=pot.length;
  G.last={b:G.battle+1,w:w,n:pot.length,war:G.warN,how:"win",c:G.cur[w]};
  ev.push({e:"win",s:w,n:pot.length,war:G.warN,c:G.cur[w]});
  if(G.hs<0){ var hw=hsOf(G,w); G.hs=hw; ev.push({e:"holeshot",s:hw,b:G.battle+1}); log(G,"Holeshot: "+nm(G,hw)+"!","holeshot"); }
  else log(G,nm(G,w)+(war?" wins the war":" wins")+" with "+shortName(G.cur[w])+(isWild(G,G.cur[w])?" (wild)":"")+" and takes "+pot.length+" cards.",war?"war":"win");
  G.tb=[];
  if(fought&&G.warN>=2) crash(G,w,ev);
  endBattle(G,w,ev);
}
/* CRASHES (the CEO, 2026-10-16 20:06; BG_audit/games/mxwar/CRASH-CONTRACT.md): when a war of depth 2 (a double war) is decided, every
   rider who fought in it and did not win it crashes and REMOUNTS (they race on; their cards follow War's normal outcome); depth 3 or more
   (a triple war ...): every rider who fought in it and did not win it crashes OUT (DNF for the rest of the race; their remaining cards go
   to the war's winner). Every crash raises a YELLOW FLAG for the next lap at the crash's place on the lap (sector 0..1, drawn here so
   every renderer agrees): no passing in that section for that lap (the renderer holds the order there; the engine records it in
   G.yellow). A war that ends without its deciding cards (House Rule B: the others were short) or a deadlock is not a crash. */
function crash(G,w,ev){
  var depth=G.warN, kind=depth>=3?"out":"remount", lap=G.battle+1, losers=G.part.filter(function(s){ return s!==w; });
  if(!losers.length) return;
  var sector=Math.round((0.12+0.76*rnd(G))*1000)/1000, gain=[];
  if(G.lap) G.lap.cr=(G.lap.cr||[]);
  losers.forEach(function(s){
    var p=G.r[s]; p.crashes=(p.crashes|0)+1; G.st.crashes=(G.st.crashes|0)+1;
    ev.push({e:"crash",s:s,lap:lap,kind:kind,depth:depth,by:w});
    if(G.lap) G.lap.cr.push({s:s,kind:kind});
    if(kind==="out"){
      p.outN=p.pk.length; p.pk.forEach(function(c){ gain.push(c); }); p.pk=[];
      p.out=true; p.outAt=lap; p.dnf={lap:lap,why:"crash",sector:sector};
    }
  });
  log(G,(kind==="out"?"Crash! "+names(G,losers)+(losers.length>1?" lose the ":" loses the ")+warWord(depth).replace("!","").toLowerCase()+" and crash"+(losers.length>1?"":"es")+" out":"Crash! "+names(G,losers)+(losers.length>1?" lose the double war and go down: they remount":" loses the double war and goes down: remounts"))+".","crash");
  if(gain.length){ shuffle(G,gain); gain.forEach(function(c){ G.r[w].pk.push(c); }); ev.push({e:"crashCards",s:w,n:gain.length}); }
  G.yellow={lap:lap+1,sector:sector,s:losers.slice()};
  losers.forEach(function(s){ ev.push({e:"yellow",lap:lap+1,s:s,sector:sector}); });
  log(G,"Yellow flag: no passing there next lap.","yellow");
  if(kind==="out") losers.forEach(function(s){ ev.push({e:"dnf",s:s,lap:lap,why:"crash"}); });
}
function endBattle(G,w,ev){
  var P=G.r, s;
  G.battle++;
  /* the lap just run, for the battle board and the lap log (plain JSON; a save from before v2 simply has none yet) */
  var L0=G.last||{}, lap=G.lap||{b:G.battle,c:{},w:{}};
  lap.b=G.battle; lap.win=w; lap.n=w>=0?(L0.n|0):0; lap.war=G.warN|0; lap.how=w>=0?"win":(L0.how||"deadlock"); lap.wc=w>=0&&G.cur[w]!=null?G.cur[w]:null; lap.aside=w<0?(L0.n|0):0;
  G.lastLap=lap; G.lap=null;
  if(!G.laps) G.laps=[];
  G.laps.push({b:lap.b,win:w,n:lap.n,war:lap.war,c:lap.wc,aside:lap.aside,cr:lap.cr?lap.cr.length:0}); if(G.laps.length>12) G.laps.splice(0,G.laps.length-12);
  G.bpart.forEach(function(x){ var c=G.cur[x]; if(c!=null) P[x].lc=val(G,c); });
  G.tb=[]; G.cur={}; G.part=[]; G.pick={}; G.need=[]; G.warN=0; G.down=0;
  var outs=[];
  for(s=0;s<G.n;s++){ var p=P[s]; if(p.out) continue; if(p.pk.length===0){ p.out=true; p.outAt=G.battle; p.outN=p.bn; p.dnf={lap:G.battle,why:"cards"}; outs.push(s); } }
  if(outs.length){ ev.push({e:"out",seats:outs,b:G.battle}); log(G,names(G,outs)+(outs.length>1?" are":" is")+" out of cards.","out");
    outs.forEach(function(x){ ev.push({e:"dnf",s:x,lap:G.battle,why:"cards"}); }); }
  G.bpart=[];
  if(G.tm){ var TM1=TM(); if(TM1) TM1.lap(G); }   /* mxtime: this battle is one lap: every rider's lap time, before the running order is read */
  var L=standings(G), lead=L[0].s; G.st.led[lead]++;
  if(lead!==G.st.leader){ if(G.st.leader>=0){ G.st.changes++; ev.push({e:"lead",s:lead,from:G.st.leader}); } G.st.leader=lead; }
  var alive=0; for(s=0;s<G.n;s++) if(!P[s].out) alive++;
  if(alive<=1) return finish(G,alive?"all":"deadlock",ev);
  if(G.battle>=G.o.len) return finish(G,"flag",ev);
  startBattle(G); ev.push({e:"next",b:G.battle+1});
}
function finish(G,why,ev){
  G.over=true; G.phase="over"; G.why=why; G.need=[]; G.pick={};
  var TM2=G.tm?TM():null;
  if(TM2) TM2.complete(G);   /* mxtime: a War that ended before the flag (every other rider out): the survivors ride the laps that are left */
  var L=standings(G); G.res=TM2?TM2.result(G).order:L.map(function(r){ return r.id; });
  ev.push({e:"flag",why:why,b:G.battle,order:L.map(function(r){ return r.s; })});
  log(G,why==="all"?nm(G,L[0].s)+" has every card: the race is over.":"Checkered flag! "+nm(G,L[0].s)+" wins"+(TM2?"":" with "+L[0].count+" cards")+".","flag");
}

/* ================= mxbeat: THE BEAT MODE OF WAR (the reference BG_audit/sprint/mxact/v3/war3.js, v3.1; ACTION-PLAN-v3.md step 1) =================
   A beat race (G.o.beat): every 10 s every rider still racing turns a card; the tables (MXWar.Beat.tables: up to 4 riders within reach on the track, the
   gate = one table) each play the CEO's War with every House rule (the top card takes the table's cards; a tie for it is a war of the tied riders, 3
   down and the 4th decides, Rule A / Rule B; a lost double war = crash and remount, a lost triple war or deeper = crash out, his cards to the war's
   winner; a deadlock sets the table's cards aside; the kitty goes to the first war winner); a rider on his own chases the rider just ahead (time, not
   cards). A whole battle at once, wars included; the model writes the beat's 10 s right after (MXWar.Beat.beat). The arithmetic and the order of every
   card move are the reference's (a Party phone and the TV compute the same race). */
function BM(){ return MX.Beat||(typeof require==="function"?require("./beat.js"):null); }
function isBeat(G){ return !!(G&&G.o&&G.o.beat); }
function canPlayB(G,s){ var p=G.r[s]; return !p.out&&!p.fin&&p.pk.length>0; }
/* RANK BY CARDS: once the flag has fallen (the leader's last line) the last hand has been dealt: the stacks are final, nobody turns another card (the riders still
   on the track ride in); the order of the cards at that hand is the classification */
function frozenB(G){ return !!(G.o&&(G.o.rank==="cards"||G.o.rank==="pace")&&G.tm&&G.tm.flag!=null&&G.tm.k>0); }
function startBeat(G){ G.phase="flip"; G.pick={}; G.need=[]; if(frozenB(G)) return; for(var s=0;s<G.n;s++) if(G.r[s].human&&canPlayB(G,s)) G.need.push(s); }
/* the lowest value a card of this race's deck can have under the House rules (the gate-drop pile-up): the 2s; the 3s with deuces wild; a wild card never */
function lowestVal(G){ var o=G.o, lo=Infinity; for(var b=0;b<54;b++){ if(b>=52&&!o.jokersWild) continue; if(isWild(G,b)) continue; var v=val(G,b); if(v<lo) lo=v; } return lo; }
/* the beat: every pending person turns his card (Auto, or his shot clock ran out: opt.clock), the record of who flipped himself, then the battle */
function beatNow(G,ev,opt){
  var b=G.battle+1, clock=opt&&opt.clock?opt.clock:[], gate=b===1, own=[], ck=[];
  G.need.forEach(function(s){
    if(G.pick[s]){ if(!gate){ own.push(s); G.r[s].own=(G.r[s].own|0)+1; } return; }
    G.pick[s]=1; var e={e:"acted",s:s,auto:true};
    if(gate) e.gate=true;
    else { G.r[s].auto=(G.r[s].auto|0)+1; if(clock.indexOf(s)>=0){ e.clock=true; ck.push(s); if(G.r[s].aon==null) G.r[s].aon=b; } }
    ev.push(e);
  });
  if(!gate){ if(!G.flips) G.flips=[]; G.flips.push({k:b,own:own,clock:ck}); if(G.flips.length>12) G.flips.shift(); }   /* (the record: who flipped himself, whose shot clock ran out; G.fl is the race's first lap) */
  beatBattle(G,ev);
}
function beatBattle(G,ev){
  var B=BM(), b=G.battle+1;
  G.lap={b:b,c:{},w:{},tabs:[],cr:[]};
  var live=[], cards=[], s; for(s=0;s<G.n;s++) if(canPlayB(G,s)) live.push(s);
  if(frozenB(G)){   /* the flag has fallen: no hand, every rider still on the track rides alone (as complete() does) */
    var tabs0=live.map(function(x){ return { s:[x], win:x, alone:1, war:0 }; });
    G.lap.tabs=tabs0; G.lap.ch={}; ev.push({e:"reveal",w:0,b:b,cards:[]});
    endBeat(G,ev); return;
  }
  live.forEach(function(x){ var p=G.r[x]; p.bn=p.pk.length; var c=p.pk.shift(); G.cur[x]=c; G.lap.c[x]=c; cards.push({s:x,c:c}); });
  ev.push({e:"reveal",w:0,b:b,cards:cards});
  /* the tables: the gate (battle 1) is one table; else the packs on the track (the time model) */
  var tabs=b===1||!B||!G.tm?[live.slice()]:B.tables(G,live);
  /* the chases: every rider alone at his table (and riding) plays his card against the rider directly ahead of him ({chaser: target}): time, never cards */
  G.lap.ch=b>1&&B&&G.tm?B.chases(G,live,tabs):{};
  tabs.forEach(function(seats,ti){ settleTable(G,seats,ti,ev); });
  if(b===1&&G.o.pileup!==false) pileUp(G,live,ev);
  if(fewOn(G)) fewSolo(G,ev);
  endBeat(G,ev);
}
function winnersOfSeats(G,seats){ var best=-1, w=[]; seats.forEach(function(s){ var v=val(G,G.cur[s]); if(v>best){ best=v; w=[s]; } else if(v===best) w.push(s); }); return w; }
/* the winner takes the table's pot (the kitty with the first war won) */
function takePot(G,w,pot,depth,tab,ti,ev){
  if(depth>0&&G.kitty.length){ G.kitty.forEach(function(c){ pot.push(c); }); ev.push({e:"kitty",s:w,n:G.kitty.length}); G.kitty=[]; }
  shuffle(G,pot); pot.forEach(function(c){ G.r[w].pk.push(c); });
  G.st.won[w]++; if(G.hs<0){ var hw=hsOf(G,w); G.hs=hw; ev.push({e:"holeshot",s:hw,b:G.battle+1}); log(G,"Holeshot: "+nm(G,hw)+"!","holeshot"); }
  if(depth>G.st.chain) G.st.chain=depth; if(pot.length>G.st.pot) G.st.pot=pot.length;
  tab.win=w; tab.war=depth; tab.n=pot.length; tab.wc=G.cur[w];
  ev.push({e:"win",s:w,n:pot.length,war:depth,c:G.cur[w],tab:ti});
}
/* one table's War (settle / startWar / warFlip / win / crash, per table): the top card takes the pot; a tie = a war of the tied riders (House "only the
   tied" off: everyone at the table), 3 down (the Version / noDown) and the next up, Rule A (the last card plays) or House Rule B (short = out, his cards
   to the pot; a war that ends without its deciding cards is no crash); a lost double war = remount, triple or deeper = crash out; deadlocks */
function settleTable(G,seats,ti,ev){
  var tab={s:seats.slice(),win:-1,war:0,n:0,wc:null}; G.lap.tabs.push(tab);
  if(seats.length===1){ var s1=seats[0]; G.r[s1].pk.push(G.cur[s1]); tab.win=s1; tab.alone=1; tab.wc=G.cur[s1]; G.st.lone++; return; }
  G.st.tables++;
  var pot=seats.map(function(s){ return G.cur[s]; }), onlyTied=G.o.onlyTied!==false&&seats.length>=3;   /* (a battle of 2 has no "only the tied") */
  var part=seats.slice(), depth=0;
  function dead(best){ pot.forEach(function(c){ G.aside.push(c); }); tab.win=-1; tab.war=depth; tab.dead=1; ev.push({e:"deadlock",seats:best.slice(),n:pot.length,tab:ti}); }
  for(var guard=0;guard<60;guard++){
    var best=winnersOfSeats(G,part);
    if(best.length===1){ var w=best[0]; takePot(G,w,pot,depth,tab,ti,ev); if(depth>=2) crashB(G,w,part,depth,ti,ev); return; }
    var fighters=onlyTied?best:part.slice();
    if(best.every(function(s){ return G.r[s].pk.length===0; })){ var rest=fighters.filter(function(s){ return best.indexOf(s)<0&&G.r[s].pk.length>0; }); if(!rest.length||!canBeat(G,G.cur[best[0]])){ dead(best); return; } }
    if(!fighters.some(function(s){ return G.r[s].pk.length>0; })){ dead(best); return; }
    depth++; G.wars++; G.st.wars++;
    if(G.o.outLoses){   /* House Rule B: too few cards to complete the war = out (his cards go into the pot) */
      var k=G.o.down, shortS=fighters.filter(function(s){ return G.r[s].pk.length<k+1; });
      if(shortS.length){
        shortS.forEach(function(s){ var p=G.r[s]; p.pk.forEach(function(c){ pot.push(c); }); p.pk=[]; });
        ev.push({e:"short",seats:shortS.slice(),tab:ti});
        var rest2=fighters.filter(function(s){ return shortS.indexOf(s)<0; });
        if(!rest2.length){ pot.forEach(function(c){ G.aside.push(c); }); tab.win=-1; tab.war=depth; tab.dead=1; return; }
        if(rest2.length===1){ takePot(G,rest2[0],pot,depth,tab,ti,ev); return; }   /* (no crash: the war ended without its deciding cards) */
        fighters=rest2;
      }
    }
    ev.push({e:"war",n:depth,seats:fighters.slice(),tied:best.slice(),down:G.o.down,tab:ti});
    part=fighters; var laid=[];
    part.forEach(function(s){
      var p=G.r[s], a=p.pk.length, nd=0, up=G.cur[s], held=true;
      if(a>0){ nd=Math.min(G.o.down,a-1); for(var i=0;i<nd;i++) pot.push(p.pk.shift()); up=p.pk.shift(); pot.push(up); G.cur[s]=up; held=false; }
      laid.push({s:s,down:nd,c:up,held:held});
      (G.lap.w[s]=G.lap.w[s]||[]).push([nd,held?null:up]);
    });
    ev.push({e:"reveal",w:depth,cards:laid,tab:ti});
  }
  dead(best);   /* (60 wars and still no winner: the pot is set aside, as a deadlock's, not dropped) */
}
/* the fast hands: a lost double / triple war falls on a share of the hands (tm.P.crq: a hand is a tenth of the old beat, so the falls per race stay about as they were), chosen by a stable hash of
   the race, the hand, the seat and the depth (never G.rs: the cards stay as they were dealt) */
function fallsOn(G,s,depth){ var tm=G.tm, q=tm&&tm.P&&tm.P.crq!=null?tm.P.crq:1; if(q>=1) return true; var BT=BM(); return BT.hu(G.cs,G.battle+1,s,100+depth)<q; }
/* ---------------- FEW FALLS THAT COST (brief 110, the CEO 2026-12-24; beat.js FEW) ----------------
   A race with tm.P.few has its falls planned (tm.fp). A fall in a fight takes the loser of a double war (or deeper) at a table once one is due; a rider's own mistake, or a fight's fall that found no
   fight in CW hands, takes anyone who is riding. The weights: hardly ever the leader, seldom a front runner, a weaker rider more than a star, almost never a man who has fallen already. A stable hash
   (never G.rs): the TV, the phones, a replay and a simmed race agree. A rider who is out takes his cards with him (they used to go to the rider who beat him: a back-marker could win on a star's pile). */
function fewOn(G){ return !!(G.tm&&G.tm.P&&G.tm.P.few); }
var FEW_W=[0.12,0.3,0.3,0.5,0.5,0.5,0.8,0.8,0.8,0.8];
function fewWeight(G,s,k){ var p=G.r[s]; return (k<FEW_W.length?FEW_W[k]:1)*(p.crashes>0?0.04:1)*(G.o.real&&p.rt!=null?1.25-0.65*p.rt:1); }
function fallNow(G,s,kind,depth,by,ti,v,ev,cz){
  var p=G.r[s], e={e:"crash",s:s,kind:kind,depth:depth,by:by,tab:ti}, c={s:s,kind:kind,depth:depth,by:by,tab:ti,v:v}; p.crashes++; G.st.crashes++; if(by<0) e.solo=1; ev.push(e);
  if(cz){ e.why=c.why=cz.why; e.o=c.o=cz.o; c.xf=cz.xf; c.xs=cz.xs; if(cz.o>=0) delete e.solo;
    if(cz.dl&&G.tm.ro&&MX.Rough){ e.dl=c.dl=cz.dl; var Bm=BM(), S1=Bm.winAt(G.tm,G.tm.k+1);   /* number 10: a take-out (rough.js): the record, with its gesture */
      if(cz.dl===1) MX.Rough.note(G,"take",cz.o,s,1,S1,Bm.xAt(G,cz.o,S1)); else { var LL=G.tm.ro.L; for(var li=LL.length-1;li>=0;li--) if(LL[li][1]==="take"&&LL[li][2]===s&&LL[li][3]===cz.o){ LL[li][4]=2; break; } } } }
  G.lap.cr.push(c);
  var om=by>=0?by:cz&&cz.why==="contact"&&cz.o>=0?cz.o:-1; if(om>=0&&G.tm.rv) (G.tm.rf||(G.tm.rf=[])).push([G.battle+1,s,om,kind==="out"?1:0]);   /* (brief 95 B: who went down fighting whom, for the rivalries: rivals.js falls; since every fall has a reason (brief 98) that is a contact with a rider who really is beside him) */
  if(kind==="out"){ p.outN=p.pk.length; p.pk.forEach(function(c){ G.aside.push(c); }); p.pk=[]; p.out=true; p.outAt=G.battle+1; p.dnf={lap:G.battle+1,why:"crash"}; }
  log(G,"Crash! "+nm(G,s)+(cz?" "+CZ().told(cz.why,cz.o>=0?nm(G,cz.o):"")+(kind==="out"?" and crashes out.":", goes down and remounts."):kind==="out"?" crashes out.":" goes down and remounts."),"crash");
}
function fewOrder(G,seats){ var B=BM(), t=B.winAt(G.tm,G.tm.k+1); return B.orderAt(G,t,seats); }
function fewFight(G,w,losers,depth,ti,ev){
  if(G.tm.hz) return;   /* (brief 98: a fall with a reason does not ask the cards: whyFall) */
  var B=BM(), b=G.battle+1, e=B.fallDue(G,b); if(!e||e[3]||b<3) return;
  var live=[], s; for(s=0;s<G.n;s++) if(!G.r[s].out&&!G.r[s].fin) live.push(s);
  var ord=fewOrder(G,live), t0=B.winAt(G.tm,G.tm.k+1), cand=losers.filter(function(x){ return B.stateAt(G,x,t0)==="run"; }).sort(function(a,c){ return B.hu(G.cs,b,a,311)-B.hu(G.cs,b,c,311)||a-c; });
  for(var i=0;i<cand.length;i++){ if(B.hu(G.cs,b,cand[i],312)>=fewWeight(G,cand[i],ord.indexOf(cand[i]))) continue;
    e[4]=b; fallNow(G,cand[i],e[1]?"out":"remount",depth,w,ti,e[2],ev);
    var c2=cand[i+1]; if(c2!=null&&!G.r[c2].crashes&&B.hu(G.cs,b,c2,313)<B.FEW.two){ var e2=G.tm.fp.filter(function(q){ return !q[4]; })[0]; if(e2){ e2[4]=b; fallNow(G,c2,e2[1]?"out":"remount",depth,w,ti,e2[2],ev); } }   /* (two men down in one fight: the second is the next fall of the plan) */
    return; }
}
function fewSolo(G,ev){
  if(G.tm.hz&&CZ()){ whyFall(G,ev); return; }
  var B=BM(), b=G.battle+1, e=B.fallDue(G,b); if(!e||b<3||(!e[3]&&b<e[0]+B.FEW.CW)) return;
  var t0=B.winAt(G.tm,G.tm.k+1), run=[], s, sum=0, w=[]; for(s=0;s<G.n;s++) if(!G.r[s].out&&!G.r[s].fin&&B.stateAt(G,s,t0)==="run"&&!G.lap.cr.some(function(c){ return c.s===s; })) run.push(s);
  if(run.length<3) return;
  fewOrder(G,run).forEach(function(x,k){ var q=fewWeight(G,x,k); w.push([x,q]); sum+=q; });
  var u=B.hu(G.cs,b,e[0],314)*sum; for(var i=0;i<w.length;i++){ u-=w[i][1]; if(u<0||i===w.length-1){ e[4]=b; fallNow(G,w[i][0],e[1]?"out":"remount",0,-1,-1,e[2],ev); return; } }
}
/* ---------------- EVERY FALL HAS A REASON (brief 98, the CEO: "For a rider to crash there had to be a reason ...") ----------------
   The plan (tm.fp) says from which hand a fall is due, how hard it is and whether it is a rider's own mistake; the course says where one can happen (tm.hz: causes.js places()). A hand is 1.25 s, the field is spread round the lap: the fall
   takes the rider who is AT such a place in this hand, by the weights a fall always had (fewWeight). A mistake of his own waits up to WT hands for the reason that is wanted (FEW.why: the mix), then takes any other; a fall in a fight waits
   up to CW hands for two riders who really are side by side in a turn or its braking zone (never more than about 4 m to make up), now and then both go down. xs = where the bike lies still (the model's crash point), xf = where the fall
   starts, a slide before it. THE FALL IS ARMED FEW.ARM HANDS AHEAD (tm.pf: [seat, why, xs, xf, other, out, how hard, the plan's number, the hand it was armed]) and happens in the hand he gets to xs: the picture has the seconds it needs for the take-off,
   the flight and the slide (a hand is decided only 4 s before it is ridden). Stable hashes only. */
function CZ(){ return MX.Causes||(typeof require==="function"?require("./causes.js"):null); }
function whyAt(G,s,mask,t0,x0,v,d0,d1,b,C){   /* the places with one of the causes in mask that rider s can come to rest at in this hand: [[xs, xf, the causes there], ...] */
  var hz=G.tm.hz, U=C.U, out=[], lo=x0+v*d0, hi=x0+v*d1, n0=Math.floor(x0/U)+1, n, i;
  for(n=Math.max(1,n0-1);n<=n0+1;n++) for(i=0;i<hz.length;i++){ var e=hz[i]; if(!(e[0]&mask)) continue; var c=C.xOf(e,3,n); if(c==null||c>hi) continue; var d=C.xOf(e,4,n); if(d<lo) continue;
    var a=Math.max(lo,c), z=Math.min(hi,d); if(z<a) continue; var xs=a+(z-a)*(0.25+0.5*BM().hu(G.cs,b,s,331)), xa=C.xOf(e,1,n), xb=C.xOf(e,2,n), xf=xs-((c-xa)+(d-xb))/2; out.push([xs,xf<xa?xa:xf>xb?xb:xf,e[0]&mask]); }
  return out; }
/* the armed falls whose rider gets to his place in this hand happen now */
function whyRun(G,ev){
  var B=BM(), tm=G.tm, L=tm.pf; if(!L||!L.length) return; var b=G.battle+1, S=B.winAt(tm,tm.k+1), dH=B.winLen(tm,b), U=1e5, keep=[];
  L.forEach(function(p){ var s=p[0], e=tm.fp[p[7]], x=B.xAt(G,s,S), v=(x-B.xAt(G,s,S-800))/800;
    if(G.r[s].out||G.r[s].fin||B.stateAt(G,s,S)!=="run"||!(v>1e-9)||b>p[8]+9){ if(e){ e[4]=0; e[0]=Math.max(e[0],b); } return; }   /* (out of cards, in, or held up for long: the fall is due again, for somebody else) */
    if(p[2]>x+v*(dH-60)){ keep.push(p); return; }
    var why=p[1], o=p[4];
    if(why==="contact"&&o>=0){ var t=S+(p[3]-x)/v, xo=B.xAt(G,o,Math.min(S,t)), vo=(B.xAt(G,o,S)-B.xAt(G,o,S-800))/800, d=p[3]-(t>S?xo+vo*(t-S):xo); d-=U*Math.round(d/U); if(B.stateAt(G,o,Math.min(S,t))!=="run"||Math.abs(d/v)>650){ why="hot"; o=-1; } }   /* (the two have come apart meanwhile: he went into the turn too fast) */
    if(e){ e[4]=b; e[5]=why; } fallNow(G,s,p[5]?"out":"remount",0,-1,-1,p[6],ev,{why:why,o:o,xs:p[2],xf:p[3],dl:why==="contact"&&o>=0?(p[9]|0):0}); });
  tm.pf=keep; }
function whyFall(G,ev){
  whyRun(G,ev); if(G.tm.pv&&MX.Pile) MX.Pile.hit(G,ev,fallNow);   /* (one more goes down over the ones who lie there: pileup.js) */
  var B=BM(), C=CZ(), F=B.FEW, tm=G.tm, b=G.battle+1, e=B.fallDue(G,b), RT=tm.ro&&tm.ro.tk&&!tm.ro.tk.done?tm.ro.tk:null; if(b<3||(!e&&!RT)) return;   /* (number 10: RT = the take-out this race has planned, rough.js) */
  var S=B.winAt(tm,tm.k+1), dH=B.winLen(tm,b), U=C.U, run=[], X={}, V={}, s, AR=F.ARM*dH, pf=tm.pf||(tm.pf=[]); if(tm.flag!=null) return; for(s=0;s<G.n;s++) if(!G.r[s].out&&!G.r[s].fin&&B.stateAt(G,s,S)==="run"&&B.stateAt(G,s,S-1500)==="run"&&!(tm.pv&&MX.Pile&&MX.Pile.slow(tm.r[s],S))&&!G.lap.cr.some(function(c){ return c.s===s; })&&!pf.some(function(p){ return p[0]===s||p[4]===s; })) run.push(s);
  if(run.length<3) return;
  run.forEach(function(x){ X[x]=B.xAt(G,x,S); V[x]=Math.max(1e-9,(X[x]-B.xAt(G,x,S-800))/800); });
  var ord=fewOrder(G,run), W={}; ord.forEach(function(x,k){ W[x]=fewWeight(G,x,k); });
  function pick(L,salt){ var sum=0, i; L.forEach(function(q){ sum+=q.w; }); var u=B.hu(G.cs,b,e[0],salt)*sum; for(i=0;i<L.length;i++){ u-=L[i].w; if(u<0||i===L.length-1) return L[i]; } return null; }
  function down(q,e1,cz){ e1[4]=b; e1[5]=cz.why; pf.push([q,cz.why,Math.round(cz.xs),Math.round(cz.xf),cz.o,e1[1]?1:0,e1[2],tm.fp.indexOf(e1),b,cz.dl|0]); }
  /* where rider x is at t (ms): the past as ridden, the next hand at his speed now */
  function at(x,t){ return t<=S?B.xAt(G,x,t):X[x]+V[x]*(t-S); }
  function mates(x,p){ var t=p[1]<=X[x]?B.timeAt(G,x,p[1]/U):S+(p[1]-X[x])/V[x]; if(t==null) return null; var best=null, nk=tm.ser==="mx"?0.7:1;   /* (outdoors they ride half as fast again: the same metres are fewer ms) */
    run.forEach(function(o){ if(o===x||B.stateAt(G,o,t)!=="run") return; var d=(p[1]-at(o,t)); d-=U*Math.round(d/U); d/=V[x]; if(d>F.NA*nk||d<-F.NB*nk) return; if(!best||Math.abs(d+60)<Math.abs(best.d+60)) best={o:o,d:d,t:t}; }); return best; }
  /* number 10 (rough.js): the planned take-out: when the two really are side by side in a turn (the same places and the same closeness as any fall in a fight) the one who has had enough puts the other down; now and then he goes down too. It is a fall like any other
     (a reason: contact; its own plan entry), marked dl = 1 (the one who was taken out) / 2 (the one who did it, down as well). Only inside its window; never forced. */
  if(RT){ if(b>RT.to) RT.done=2; else if(b>=RT.from&&run.indexOf(RT.a)>=0&&run.indexOf(RT.v)>=0){
    var hit=null; [[RT.v,RT.a],[RT.a,RT.v]].some(function(pr){ return whyAt(G,pr[0],1<<C.IX.contact,S,X[pr[0]],V[pr[0]],AR+80,AR+dH-80,b,C).some(function(p){ var m=mates(pr[0],p); if(!m||m.o!==pr[1]) return false; hit={s:pr[0],p:p,m:m}; return true; }); });
    if(hit) RT.h=(RT.h|0)+1;
    if(hit&&B.hu(G.cs,b,RT.v,505)<MX.Rough.K.tkp){
      var e1=[b,RT.out,RT.hard,0,0,"",1,1], e2=[b,0,Math.round(80*RT.hard)/100,0,0,"",1,1], xv, xa;
      if(hit.s===RT.v){ xv=[hit.p[0],hit.p[1]]; var fa=at(RT.a,hit.m.t); xa=[fa+(hit.p[0]-hit.p[1])*1.06,fa]; } else { xa=[hit.p[0],hit.p[1]]; var fv=at(RT.v,hit.m.t); xv=[fv+(hit.p[0]-hit.p[1])*1.06,fv]; }
      tm.fp.push(e1); RT.done=1; down(RT.v,e1,{why:"contact",o:RT.a,xs:xv[0],xf:xv[1],dl:1});
      if(B.hu(G.cs,b,RT.a,506)<MX.Rough.K.both){ tm.fp.push(e2); down(RT.a,e2,{why:"contact",o:RT.v,xs:xa[0],xf:xa[1],dl:2}); }
      return; } } }
  if(!e) return;
  var fight=!e[3]&&(!!e[6]||B.hu(G.cs,e[0],8,337)<F.CT);
  if(fight){   /* a fall in a fight: two riders side by side */
    var L=[]; run.forEach(function(x){ whyAt(G,x,1<<C.IX.contact,S,X[x],V[x],AR+80,AR+dH-80,b,C).some(function(p){ var m=mates(x,p); if(!m) return false; var cl=1.2-Math.abs(m.d+60)/430; L.push({s:x,w:W[x]*cl*cl,p:p,m:m}); return true; }); });   /* (the nearer the two, the likelier) */
    if(L.length){ var q=pick(L,332), o=q.m.o, e2; down(q.s,e,{why:"contact",o:o,xs:q.p[0],xf:q.p[1]});
      if(!G.r[o].crashes&&(e[6]||B.hu(G.cs,b,o,333)<F.TWO*Math.min(1,2*W[o]))&&(e2=tm.fp.filter(function(z){ return !z[4]&&(!e[6]||z[6]); })[0])){ var xf=at(o,q.m.t), xs=xf+(q.p[0]-q.p[1])*1.06; down(o,e2,{why:"contact",o:q.s,xs:xs,xf:xf}); }   /* (the other man goes down too: he is the next fall of the plan) */
      return; }
    if(b<e[0]+F.CW) return; }
  /* his own mistake: the wanted reason first */
  var wear=tm.wr?C.wear(tm.wr[0]+(tm.wr[1]-tm.wr[0])*Math.min(1,S/Math.max(1,(tm.fmt?tm.fmt.min*60000+tm.p*1000:tm.L*tm.p*1000)))):0.8, all=0, seen=0, T=[], tot=0;
  tm.hz.forEach(function(h){ seen|=h[0]; });
  C.LIST.forEach(function(k,i){ if(k==="contact") return; all|=1<<i; if(!(seen&(1<<i))) return; var vk=F.vk[k], w=(F.why[k]||0)*(vk[0]+(vk[1]-vk[0])*e[2])*(e[1]&&(k==="rut"||k==="hot")?0.6:1)*(k==="rut"?Math.max(0.12,Math.min(1.3,(wear-0.18)/0.55)):1); T.push([1<<i,w,k]); tot+=w; });
  var u=B.hu(G.cs,e[0],7,334)*tot, want=0, wk="", late=b-e[0]-(fight?F.CW:0)>=F.WT; T.some(function(t){ u-=t[1]; want=t[0]; wk=t[2]; return u<0; });
  for(var pass=0;pass<(late?2:1);pass++){
    var M=pass?all&~want:want, Q=[]; run.forEach(function(x){ var P=whyAt(G,x,M,S,X[x],V[x],AR+80,AR+dH-80,b,C); if(P.length) Q.push({s:x,w:W[x],P:P}); });
    if(!Q.length) continue;
    var r=pick(Q,314), p=r.P[Math.floor(B.hu(G.cs,b,r.s,335)*r.P.length)], why=wk; if(pass){ var z=T.filter(function(t){ return p[2]&t[0]; }), zs=0; z.forEach(function(t){ zs+=t[1]; }); var u2=B.hu(G.cs,b,r.s,336)*zs; z.some(function(t){ u2-=t[1]; why=t[2]; return u2<0; }); }
    down(r.s,e,{why:why,o:-1,xs:p[0],xf:p[1]}); return; }
}
function crashB(G,w,part,depth,ti,ev){
  if(fewOn(G)){ if(depth>=3) G.st.d3++; else G.st.d2++; fewFight(G,w,part.filter(function(s){ return s!==w; }),depth,ti,ev); return; }
  var kind=depth>=3?"out":"remount", losers=part.filter(function(s){ return s!==w; }), gain=[];
  if(depth>=3) G.st.d3++; else G.st.d2++;
  losers=losers.filter(function(s){ return fallsOn(G,s,depth); });
  losers.forEach(function(s){
    var p=G.r[s]; p.crashes++; G.st.crashes++;
    ev.push({e:"crash",s:s,kind:kind,depth:depth,by:w,tab:ti});
    G.lap.cr.push({s:s,kind:kind,depth:depth,by:w,tab:ti});
    if(kind==="out"){ p.outN=p.pk.length; p.pk.forEach(function(c){ gain.push(c); }); p.pk=[]; p.out=true; p.outAt=G.battle+1; p.dnf={lap:G.battle+1,why:"crash"}; }
  });
  if(gain.length){ shuffle(G,gain); gain.forEach(function(c){ G.r[w].pk.push(c); }); ev.push({e:"crashCards",s:w,n:gain.length}); }
  if(losers.length) log(G,"Crash! "+names(G,losers)+(kind==="out"?" crash out.":" go down and remount."),"crash");
}
/* THE GATE-DROP PILE-UP (the CEO's addendum): on the gate-drop battle only, every rider whose first card is the lowest card of the deck goes down in the
   bunch and remounts (one crash: a rider already down from a gate war is not penalised twice). The model places it at the first-turn funnel. */
function pileUp(G,live,ev){
  var lo=lowestVal(G), have={}, seats=[];
  G.lap.cr.forEach(function(c){ have[c.s]=1; });
  if(fewOn(G)){   /* brief 110: the bunch goes down in the first turn only in some races (tm.pu riders, the lowest first cards) */
    if(!(G.tm.pu>0)) return; var hsW=G.lap.tabs[0]?G.lap.tabs[0].win:-1;
    seats=live.filter(function(s){ var c=G.lap.c[s]; return c!=null&&!have[s]&&!G.r[s].out&&!isWild(G,c)&&s!==hsW; }).sort(function(a,c){ return val(G,G.lap.c[a])-val(G,G.lap.c[c])||BM().hu(G.cs,1,a,315)-BM().hu(G.cs,1,c,315)||a-c; }).slice(0,G.tm.pu).sort(function(a,c){ return a-c; });
  }
  else live.forEach(function(s){ var c=G.lap.c[s]; if(c==null||have[s]||G.r[s].out||isWild(G,c)||val(G,c)!==lo) return; seats.push(s); });
  if(!seats.length) return;
  G.pile=seats.slice(); G.st.pile+=seats.length;
  ev.push({e:"pileup",seats:seats.slice(),r:lo,b:1});
  seats.forEach(function(s){ var p=G.r[s]; p.crashes++; G.st.crashes++;
    ev.push({e:"crash",s:s,kind:"remount",depth:0,by:-1,tab:0,pile:1});
    G.lap.cr.push({s:s,kind:"remount",depth:0,by:-1,tab:0,pile:1}); });
  if(G.tm&&G.tm.hz) G.lap.cr.forEach(function(c){ if(c.pile&&seats.length>1){ c.why="contact"; c.o=-1; } else if(c.pile) c.why="hot"; });   /* (brief 98: a bunch goes down over each other: who touched whom is the start's order, beat.js) */
  log(G,"Trouble in turn one: "+names(G,seats)+(seats.length>1?" go":" goes")+" down in the pack.","crash");
}
function endBeat(G,ev){
  var B=BM(), s;
  G.battle++;
  G.lastLap=G.lap; G.lap=null;
  Object.keys(G.cur).forEach(function(x){ if(G.cur[x]!=null){ G.r[x].lc2=G.r[x].lc|0; G.r[x].lc=val(G,G.cur[x]); } });   /* (lc2: the card of the hand before, the second tie-break of the cards' order) */
  G.cur={}; G.pick={}; G.need=[];
  var outs=[];
  for(s=0;s<G.n;s++){ var p=G.r[s]; if(p.out||p.fin) continue; if(p.pk.length===0){ p.out=true; p.outAt=G.battle; p.outN=p.bn; p.dnf={lap:G.battle,why:"cards"}; outs.push(s); } }
  if(outs.length){ ev.push({e:"out",seats:outs,b:G.battle}); log(G,names(G,outs)+(outs.length>1?" are":" is")+" out of cards.","out"); }
  if(B&&G.tm) B.beat(G);   /* the model writes this beat's 10 s (its events stay in G.tm.ev: the views read them on the race clock) */
  var L1=G.lastLap; if(!G.laps) G.laps=[]; G.laps.push({b:G.battle,t:L1.tabs.filter(function(x){ return !x.alone; }).length,w:L1.tabs.filter(function(x){ return x.war>0; }).length,cr:L1.cr.length,ch:L1.ch?Object.keys(L1.ch).length:0}); if(G.laps.length>12) G.laps.shift();   /* (the battle board's log) */
  var tm=G.tm;
  /* (a safety net that a sound race never reaches: a race that has run four times its length is ended where it stands, so no save can leave a race that never ends) */
  if(tm&&!tm.done&&B&&G.battle-(tm.k0|0)>=60+4*Math.max(tm.L|0,tm.Lr|0)*(+tm.p||55)/(B.dOf(tm)/1000)){ tm.done=true; if(tm.flag==null) tm.flag=B.winAt(tm,tm.k+1); }
  if(tm?tm.done:G.battle>=G.o.len){ endBeatRace(G,"flag",ev); return; }
  var alive=0; for(s=0;s<G.n;s++) if(canPlayB(G,s)) alive++;
  if(!alive&&B&&tm){ B.complete(G); endBeatRace(G,"all",ev); return; }
  startBeat(G);
}
function endBeatRace(G,why,ev){
  var B=BM(), st=G.tm&&B?B.standings(G):null;
  G.over=true; G.phase="over"; G.why=why; G.need=[]; G.pick={};
  G.res=G.tm&&B?B.result(G).order:chest(G).map(function(r){ return r.id; });
  var order=st?st.map(function(r){ return r.s; }):chest(G).map(function(r){ return r.s; });
  ev.push({e:"flag",why:why,b:G.battle,order:order});
  log(G,"Checkered flag! "+nm(G,order[0])+" wins"+(G.o.rank==="cards"?" with "+G.r[order[0]].pk.length+" cards":"")+".","flag");
}

/* ---------------- YOU vs the TOP CARD: a rider's last hand, as the panels show it (the CEO 2026-12-20: "always show your rider versus the top card, unless
   there is a war"; then the war) ----------------
   Plain JSON (it goes to the phones): { s, b (the hand's number), none (he turned no card: out, down, finished: why), c (his card), top (the table's top
   card: the best other card when he won, the winner's when he lost), topS, res "win"|"lose"|"tie"|"alone", war (0 or the depth of the war he fought in:
   a tie for the top card = a war, then won/lost), before / after (his stack before the hand and after it), tab (the seats at his table), elsewhere (a war at
   another table: {seats (the riders tied there), n}, the best-placed table's) }. Cards of a hand are G.lastLap.c; the stack before the hand is p.bn (set when
   the card turned), after = his stack now. */
function handView(G,s){
  var L=G&&G.lastLap, p=G&&G.r&&G.r[s]; if(!L||!p) return null;
  var out={ s:s, b:L.b|0, none:false, c:null, top:null, topS:-1, res:"alone", war:0, before:p.pk.length, after:p.pk.length, tab:[], elsewhere:null };
  var c=L.c?L.c[s]:null;
  if(c==null){ out.none=true; out.why=p.out?(p.dnf&&p.dnf.why==="crash"?"crash":"cards"):frozenB(G)?"flag":G.tm&&G.tm.r&&G.tm.r[s]&&G.tm.r[s].fin?"finished":"down"; return out; }
  out.c=c; out.before=p.bn!=null?p.bn:p.pk.length+1;
  var tab=null; (L.tabs||[]).forEach(function(t){ if(t.s.indexOf(s)>=0) tab=t; });
  if(tab&&!tab.alone&&tab.s.length>1){
    out.tab=tab.s.slice();
    var mv=val(G,c), best=-1, bs=-1, mx=mv, ties=0;
    tab.s.forEach(function(x){ if(x===s||L.c[x]==null) return; var v=val(G,L.c[x]); if(v>best){ best=v; bs=x; } if(v>mx) mx=v; });
    tab.s.forEach(function(x){ if(L.c[x]!=null&&val(G,L.c[x])===mx) ties++; });
    out.topS=bs; out.top=bs>=0?L.c[bs]:null;
    if(tab.war>0&&(mv===mx&&ties>1||G.o.onlyTied===false)){ out.war=tab.war; out.res=tab.win===s?"win":"lose"; if(mv===mx&&ties>1) out.tied=true; }
    else if(tab.win===s||(mv===mx&&ties===1)) out.res="win";
    else if(tab.win<0&&tab.dead) out.res="tie";
    else out.res="lose";
    if(out.res==="lose"&&tab.win>=0){ out.topS=tab.win; out.top=L.c[tab.win]!=null?L.c[tab.win]:out.top; }
  } else if(tab&&tab.alone){ out.res="alone"; }
  /* a war at another table: the one with the best-placed rider in it (the front); fix15 (the CEO, 2026-12-21): also a war at HIS OWN table that he is not in
     (his card is not tied for the top: he has lost the table, the war is between the others) */
  var ord=null, bestRk=1e9;
  (L.tabs||[]).forEach(function(t){ if((t===tab&&out.war>0)||!(t.war>0)||t.alone) return;
    var mx2=-1; t.s.forEach(function(x){ if(L.c[x]!=null){ var v=val(G,L.c[x]); if(v>mx2) mx2=v; } });
    var tied=t.s.filter(function(x){ return L.c[x]!=null&&val(G,L.c[x])===mx2; });
    var rk=1e9; tied.forEach(function(x){ var q=0; for(var y=0;y<G.n;y++) if(y!==x&&G.r[y].pk.length>G.r[x].pk.length) q++; if(q<rk) rk=q; });
    if(rk<bestRk){ bestRk=rk; out.elsewhere={ seats:tied.slice(0,4), n:t.war }; } });
  return out;
}

/* ---------------- the running order: every rider their own place 1..N ---------------- */
/* the WAR CHEST order (the old running order, before the time model): riders still in by cards held; equal cards: the higher card in the last
   battle, then the gate order. A race with G.tm is ranked by time (standings below); the chest stays for the "cards" readouts and old saves. */
function cmp(G,a,b){
  var A=G.r[a], B=G.r[b];
  if(A.out!==B.out) return A.out?1:-1;
  if(!A.out){
    var d=B.pk.length-A.pk.length; if(d) return d;
  } else {
    if(A.outAt!==B.outAt) return B.outAt-A.outAt;   // the later out is ahead
    if(A.outN!==B.outN) return B.outN-A.outN;       // more cards going into that battle (a crash: cards held at the crash)
    var cA=!!(A.dnf&&A.dnf.why==="crash"), cB=!!(B.dnf&&B.dnf.why==="crash");
    if(cA&&cB) return a-b;                          // two crashes out in the same lap with the same cards: the gate order (the contract)
  }
  if(A.lc!==B.lc) return B.lc-A.lc;                 // photo finish: the higher card in the last battle
  return a-b;                                       // the gate order
}
function chest(G){
  var idx=[]; for(var s=0;s<G.n;s++) idx.push(s);
  idx.sort(function(a,b){ return cmp(G,a,b); });
  var top=G.r[idx[0]].pk.length;
  return idx.map(function(s,i){ var p=G.r[s]; return {s:s,id:p.id,name:p.name,human:p.human,count:p.pk.length,out:p.out,outAt:p.outAt,place:i+1,gap:p.out?null:top-p.pk.length,dnf:p.dnf||null,crashes:p.crashes|0}; });
}
/* the running order. With G.tm (mxtime) it is the order of RACE TIMES at the line: the old row (s, id, name, human, count = cards held, out, outAt,
   place, dnf, crashes) plus laps (laps ridden), t (race time at the line, ms), gap ("Leader" | "+3.412" | "+1 Lap" | "DNF"), gs (seconds behind the
   leader), int (seconds behind the rider ahead on the same lap, null if none), cgap (the old number: cards behind the card leader, null when out),
   cr (the model's crash record or null) and lastLap / bestLap (seconds). Every rider has their own place 1..N. */
function standings(G){
  var TM3=G.tm?TM():null;
  if(!TM3) return chest(G);
  var rows=TM3.standings(G), top=0, i, s;
  for(s=0;s<G.n;s++) if(G.r[s].pk.length>top) top=G.r[s].pk.length;
  return rows.map(function(r){ var p=G.r[r.s], R=G.tm.r[r.s], T=R.T, lt=T.length>1?(T[T.length-1]-T[T.length-2])/1000:(T.length?T[0]/1000:0);
    return {s:r.s,id:p.id,name:p.name,human:p.human,count:p.pk.length,out:p.out,outAt:p.outAt,place:r.place,gap:r.gap,dnf:p.dnf||null,crashes:p.crashes|0,
      laps:r.laps,t:r.t,gs:r.gs==null?null:r.gs,int:r.int==null?null:r.int,cgap:p.out?null:top-p.pk.length,cr:R.dnf||null,lastLap:lt}; });
}

/* who goes first: nobody (War is simultaneous); the opening show is the starting gate */
function firstPlayer(G){ return {rule:"none",simultaneous:true,show:"gate",why:"War has no first player: every rider turns a card at the same time. The opening show is the starting gate."}; }

/* ---------------- snapshot (Party phones; seat -1 = the TV): nothing is private in a race ---------------- */
function snapshot(G,seat){
  return {v:G.v,id:"mxrace",o:G.o,n:G.n,me:seat,phase:G.phase,battle:G.battle,len:G.o.len,need:needList(G),acted:Object.keys(G.pick).map(Number),
    riders:G.r.map(function(p,i){ return {s:i,id:p.id,name:p.name,human:p.human,out:p.out,count:p.pk.length,cur:G.cur[i]!=null?G.cur[i]:null,dnf:p.dnf||null,crashes:p.crashes|0}; }),
    yellow:G.yellow||null,
    table:G.tb.map(function(e){ return {s:e.s,w:e.w,up:e.up,c:e.up?e.c:null}; }),
    warN:G.warN,down:G.down,wars:G.wars,kitty:G.kitty.length,aside:G.aside.length,holeshot:G.hs,last:G.last,
    standings:standings(G),over:G.over,why:G.why,log:G.log.slice(-8).map(function(e){ return e.t; }),lastLap:G.lastLap||null,laps:(G.laps||[]).slice(),
    legal:seat>=0?legal(G,seat):[],
    tm:G.tm&&TM()?{k:G.tm.k,flag:G.tm.flag,start:G.tm.start,packet:TM().packet(G,G.tm.k),yz:G.tm.yz}:null};   /* mxtime: the lap just decided (T, holds, crash-outs, events), the yellow sections */
}

/* ---------------- invariants (tests, fuzz): [] = fine ---------------- */
function check(G){
  var err=[], seen={}, deck=buildDeck(G.o), s, i;
  function see(c,where){ if(seen[c]) err.push("card "+c+" twice ("+where+")"); seen[c]=1; }
  for(s=0;s<G.n;s++){ var p=G.r[s]; p.pk.forEach(function(c){ see(c,"pk"+s); }); if(p.out&&p.pk.length) err.push("out rider "+s+" holds cards"); if(!p.out&&!p.fin&&!p.pk.length&&G.phase==="flip") err.push("rider "+s+" in with no cards"); }
  G.tb.forEach(function(e){ see(e.c,"table"); }); G.kitty.forEach(function(c){ see(c,"kitty"); }); G.aside.forEach(function(c){ see(c,"aside"); });
  var cnt=Object.keys(seen).length; if(cnt!==deck.length) err.push("cards "+cnt+" != "+deck.length);
  for(i=0;i<deck.length;i++) if(!seen[deck[i]]) { err.push("missing card "+deck[i]); break; }
  if(["gate","flip","war","over"].indexOf(G.phase)<0) err.push("phase "+G.phase);
  G.need.forEach(function(x){ if(!G.r[x]||!G.r[x].human) err.push("need "+x+" is not a human rider"); });
  if(G.over){ if(!G.res||G.res.length!==G.n) err.push("no result"); else { var u={}; G.res.forEach(function(id){ if(u[id]) err.push("result twice "+id); u[id]=1; }); } }
  if(isBeat(G)){   /* mxbeat: G.battle counts beats; the model has written every beat fought (a War that ended early: complete() rides the beats that are left) */
    if(G.tm&&G.tm.v===4&&G.tm.k!==G.battle&&!(G.over&&G.why!=="flag")) err.push("the beat model is not at the war's beat ("+G.tm.k+" != "+G.battle+")");
  } else {
    if(G.battle>G.o.len) err.push("past the flag");
    if(G.tm&&G.tm.k>G.battle&&!(G.over&&G.why!=="flag")) err.push("the time model is ahead of the war ("+G.tm.k+" > "+G.battle+")");   /* (a War that ended early: complete() rides the laps that are left) */
    if(G.tm&&G.tm.k>G.tm.L) err.push("the time model rode past the flag");
  }
  for(s=0;s<G.n;s++){ var q=G.r[s]; if(q.dnf&&!q.out) err.push("dnf rider "+s+" not out"); if(q.out&&q.dnf&&q.dnf.why!=="crash"&&q.dnf.why!=="cards") err.push("dnf why "+s); }
  return err;
}

MX.Race={VER:VER,MINR:MINR,MAXR:MAXR,defaultOpts:defaultOpts,VERSIONS:VERSIONS,HOUSE:HOUSE,normalize:normalize,mergeOpts:mergeOpts,buildDeck:buildDeck,
  newRace:newRace,legal:legal,apply:apply,step:step,battle:battle,run:run,defaultMove:defaultMove,need:needList,
  standings:standings,chest:chest,snapshot:snapshot,check:check,firstPlayer:firstPlayer,winnersOf:winnersOf,isWild:isWild,val:val,
  rank:rank,suit:suit,isRed:isRed,isJoker:isJoker,base:base,copyOf:copyOf,shortName:shortName,cardName:cardName,rankLabel:rankLabel,total:total,
  isBeat:isBeat,lowestVal:lowestVal,canPlayB:canPlayB,handView:handView,REAL:REAL,REAL_IDS:REAL_IDS};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Race;
})(typeof window!=="undefined"?window:globalThis);
