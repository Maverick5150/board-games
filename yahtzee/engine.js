/* YAHTZEE - pure rules engine (no DOM). Node: module.exports = Yahtzee.Engine; browser: window.Yahtzee.Engine.
   Rules: BG_audit/games/yahtzee/RULES.md (researched 2026-12-17; source keys HAS MB96 WIK VER SWY NOY DAY WMV are listed there). Yahtzee is a Milton Bradley / Hasbro
   trademark (Edwin S. Lowe, 1956); the dice-and-scorecard idea is old (Yacht, Generala) and not protected; the page must not copy Hasbro's art or logo.
   Versions (documented completely in RULES.md):
     yahtzee  Hasbro / Milton Bradley (sheets E0950 1996 and 2003): 5 dice, up to 3 rolls a turn, 13 boxes (Ones..Sixes, 3 of a Kind, 4 of a Kind, Full House 25, Small
              Straight 30, Large Straight 40, Yahtzee 50, Chance), 63 or more in the six upper boxes earns 35, every extra Yahtzee after a 50 in the Yahtzee box earns
              100 (the Yahtzee bonus), and an extra Yahtzee is a Joker under the FORCED Joker rule: the matching upper box if open, else an open lower box (Full House
              25 / Small Straight 30 / Large Straight 40 count), else a zero in an open upper box. 13 rounds. Default.
     yatzy    Scandinavian (Swedish / Norwegian / Danish / English Wikipedia): 5 dice, 3 rolls, 15 boxes (Ones..Sixes, One Pair, Two Pairs, Three of a Kind, Four of a
              Kind, Small Straight 1-5 = 15, Large Straight 2-6 = 20, Full House = sum, Chance, Yatzy 50), 63 or more earns 50, no Yahtzee bonus, no Joker. 15 rounds.
     triple   TRIPLE YAHTZEE (the CEO's rules, 2026-12-19; RULES.md section 2.3; NOT Hasbro's x1 / x2 / x3 game): THREE ordinary Yahtzee cards side by side ("columns" 0..2), every
              column worth face value (x1, no multipliers), 13 boxes each = 39 boxes, 39 rounds. Each turn the dice go into ANY open box of ANY column. Every column has its own
              upper bonus (63 or more in THAT column's six upper boxes earns 35 for that column only) and its own total; the grand total is the sum of the three column totals.
              The three Yahtzee boxes are the "3 Yahtzees": a Yahtzee rolled while a Yahtzee box is still open is an ordinary roll (50 in a Yahtzee box if you choose, or any other
              box as usual). Once ALL THREE Yahtzee boxes are filled every further Yahtzee is an EXTRA Yahtzee: +100 (written to the column the dice go in) if all three Yahtzee boxes
              hold 50, and a Joker under the FORCED Joker rule across the columns (the matching upper box in a column where it is open, you choose the column; else any open lower
              box of any column with Full House 25 / Small Straight 30 / Large Straight 40; else a zero in an open upper box of any column).
     Not built: Maxi Yahtzee / Maxi Yatzy (6 dice, 20 boxes): the editions disagree (bonus 75/50 or 84/100, full straight 21/25/30, saved rolls); see RULES.md section 3.
   House rows (default = the official rule): who goes first (roll-off / seat 0 / rotating), the Joker rule (forced / free choice / none), the Yahtzee bonus on or off, the
   upper bonus value (Version's own / 25 / 35 / 50), rolls per turn (3 / 2 / 4); Triple only: ybWhen = when the extra-Yahtzee bonus is paid ("all" three Yahtzee boxes hold 50, default
   | "any" = at least one holds 50, a 0 in another does not cancel it).
   State G is plain JSON (saves + Party); G.v is the save-shape version; the RNG state is G.rs (mulberry32): EVERY die comes from it, one die at a time, in ascending
   dice index (a roll of the dice not kept; the opening roll-off for the first player rolls seat by seat first). So the seed and the move list replay a game exactly, and
   JSON.stringify(G) and back continues with the same dice. Math.random is never used.
   G.card[s]     = {<category id>: score | null}  (null = still open), ids in display order = Engine.categories(version)
   G.up[s] upper-section sum so far, G.ub[s] upper bonus awarded (0 or the bonus), G.yb[s] number of Yahtzee bonuses (100 each), G.tot[s] the running grand total
   TRIPLE ONLY (old Versions have none of this, their saves and states are byte-for-byte what they were; the save version G.v is still 1):
     G.card[s]  = [column 0 card, column 1 card, column 2 card], each {<box id>: score | null}  (an ARRAY, not the flat object)
     G.colUp[s] = [u0,u1,u2] upper sum per column, G.colUb[s] = [b0,b1,b2] upper bonus awarded per column (0 or the bonus), G.colYb[s] = [n0,n1,n2] extra-Yahtzee bonuses credited to
                  the column the extra Yahtzee was written in, G.colTot[s] = [t0,t1,t2] column totals (boxes + that column's upper bonus + that column's Yahtzee bonuses)
     and the old numbers stay numbers: G.up[s] = sum of colUp, G.ub[s] = sum of colUb, G.yb[s] = sum of colYb (the count of bonuses), G.tot[s] = sum of colTot = the GRAND TOTAL.
   G.dice = the dice on the table (n values 1..6, all 0 until the turn's first roll), G.rolled = rolls used this turn (0..o.rolls), G.turn = the seat to act, G.round = 1..R,
   G.first = the seat that starts every round (play passes to the left: seat + 1), G.ph = "play" | "over", G.last = the box the last turn filled.
   Moves (apply(G, m) -> {ok, msg, ev}; anything odd, stray fields included, is refused and changes nothing):
     {t:"roll", s}                  the first roll of a turn: every die is rolled (keep:[] is the same move)
     {t:"roll", s, keep:[i, ...]}   a re-roll: keep = the INDEXES of the dice held back (strictly increasing, 0..n-1, not all of them); the others are rolled again
     {t:"score", s, c:"<id>"}       write the dice into the open box c (after at least one roll; the Joker rules may limit the boxes)
     {t:"score", s, c:"<id>", col}  TRIPLE ONLY: the same, in column col (an integer 0..2). col is REQUIRED in Triple and REFUSED (a stray field) in the other Versions.
   legal(G, s) lists ONE roll move per distinct kept multiset of dice values (the lowest indexes that hold each kept value), sorted by keep mask, and one score move per allowed
   open box (Triple: one per allowed (box, column) pair, box in display order, then column 0..2); apply() accepts ANY index set whose multiset is one of those (it keeps the dice
   you picked in place, so the page can show exactly which dice tumble).
   Events (in order, for a page or a Party TV to animate; every event carries k and e with the same name):
     roll {s,dice,kept,rolled,n,left}   n = roll number 1..rolls, kept / rolled = indexes held / rolled, dice = all dice after the roll
     score {s,c,pts,joker,zero,dice}    joker = the Joker rule gave the Full House / Small Straight / Large Straight its full value, zero = a 0 was entered
     yahtzeeBonus {s,pts,n}             +100 (n = bonuses so far)
     upperBonus {s,pts}                 the upper section reached 63
     TRIPLE ONLY: score, yahtzeeBonus and upperBonus also carry col (0..2: the column written in / credited; for yahtzeeBonus n = the player's bonuses so far over all columns).
     The events of the old Versions have no col field.
     turn {s,round,rolled}              the seat to act (after a roll the same seat again); the last event of a running game
     over {winner,winners,places,why}   exactly one, last, in a finished game; places = [{s,place,total}] best first, ties share a place
   Perfect information: every die and every box is public; snapshot(G, seat) is the whole table plus that seat's legal moves and box options (seat -1 = the TV).
   Party: need(G) / turnOf(G) say who acts; a quiet seat plays defaultMove(G, s) (a sound plain move; hard / expert seats ask the Brain when brain.js is loaded);
   everything needed to resume a game is in G.
   TRIPLE API for the page / Party (everything is documented in the order the page needs it):
     versionInfo(id)        {id,name,cols,rounds,dice,boxesPerColumn,boxes,boxIds,upperIds,lowerIds,columns:[{col,name,boxIds}],multipliers:[1,1,1],ub,ubAt,yb,extraYahtzee,maxScore}
                            cols = 1 for yahtzee / yatzy, 3 for triple; boxIds / upperIds / lowerIds in display order (the same ids in every column); multipliers are all 1.
     snapshot(G, seat)      the old fields, and for Triple: nCols (3; the field does not exist in old snapshots), players[i].card = [3 column cards], players[i].cols = [{col,card,up,ub,yb,tot,
                            filled,open}] per column (tot = that column's total with its bonuses), players[i].tot = the grand total; options = [{c,col,pts,joker}] the allowed (box, column)
                            cells for the seat in turn (empty otherwise); choices = the same grouped by box [{c, cols:[{col,pts,joker}]}] in display order (box order of the card);
                            potential = [{c,col,pts,joker,ok}] every open cell with what it would score now and whether the rules allow it; joker = jokerInfo(G, seat);
                            legal = the roll moves and {t:"score",s,c,col} for every allowed cell.
     jokerInfo(G, seat)     the old {five,face,bonus,mode,sub,cats}; Triple adds {cells:[{c,col}] allowed, sit, extra, yBoxes:[v0,v1,v2] (null = open), yFilled, yFifty, openY:[cols with the
                            Yahtzee box open], why: a plain-words sentence for the page}. sit = "none" (not five alike) | "open" (five alike, a Yahtzee box is open: an ordinary roll, 50 in a
                            Yahtzee box possible) | "upper" | "lower" | "zero" | "free" | "nojoker" (extra Yahtzee under the matching Joker rule). extra = all three Yahtzee boxes are filled.
     options / potential    Triple entries carry col; old entries have no col.
     standings(G) rows      Triple rows add cols:[{col,upper,bonus,lower,yb,ybPts,total,boxes}].
     houseDesc(version, key) the Version-specific help text of a House row (Triple words the Joker / bonus rows for three columns); houseRows() gives Triple its own labels. */
(function(g){
"use strict";
var YZ=g.Yahtzee=g.Yahtzee||{};
var VER=1, MINP=1, MAXP=8, UPPER_AT=63, YB=100, FP_CAP=12;
function hasOwn(o,k){ return Object.prototype.hasOwnProperty.call(o,k); }
var seedCounter=0;

/* ---------------- RNG (mulberry32, state in G.rs): the only source of dice ---------------- */
function rnd(G){ var t=(G.rs=(G.rs+0x6D2B79F5)>>>0); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }
function die(G){ return 1+Math.floor(rnd(G)*6); }

/* ---------------- boxes (categories) and the two Versions' scorecards ---------------- */
var FACE={ones:1,twos:2,threes:3,fours:4,fives:5,sixes:6};
var UPPER=["ones","twos","threes","fours","fives","sixes"];
var NAMES={
  yahtzee:{ones:"Ones",twos:"Twos",threes:"Threes",fours:"Fours",fives:"Fives",sixes:"Sixes",k3:"Three of a Kind",k4:"Four of a Kind",fullhouse:"Full House",sstraight:"Small Straight",lstraight:"Large Straight",yahtzee:"Yahtzee",chance:"Chance"},
  yatzy:{ones:"Ones",twos:"Twos",threes:"Threes",fours:"Fours",fives:"Fives",sixes:"Sixes",pair:"One Pair",twopair:"Two Pairs",k3:"Three of a Kind",k4:"Four of a Kind",sstraight:"Small Straight",lstraight:"Large Straight",fullhouse:"Full House",chance:"Chance",yahtzee:"Yatzy"}
};
var HOW={
  yahtzee:{ones:"Total of Ones only",twos:"Total of Twos only",threes:"Total of Threes only",fours:"Total of Fours only",fives:"Total of Fives only",sixes:"Total of Sixes only",
    k3:"Total of all 5 dice (3 or more alike)",k4:"Total of all 5 dice (4 or more alike)",fullhouse:"25 (three of one number and two of another)",sstraight:"30 (a sequence of four)",lstraight:"40 (a sequence of five)",yahtzee:"50 (five alike)",chance:"Total of all 5 dice"},
  yatzy:{ones:"Total of Ones only",twos:"Total of Twos only",threes:"Total of Threes only",fours:"Total of Fours only",fives:"Total of Fives only",sixes:"Total of Sixes only",
    pair:"The two dice of the highest pair",twopair:"The four dice of two different pairs",k3:"The three dice of a three of a kind",k4:"The four dice of a four of a kind",
    sstraight:"15 (1-2-3-4-5)",lstraight:"20 (2-3-4-5-6)",fullhouse:"Total of all 5 dice (three of one number and two of another)",chance:"Total of all 5 dice",yahtzee:"50 (five alike)"}
};
var SPEC={
  yahtzee:{id:"yahtzee",dice:5,rounds:13,ub:35,order:["ones","twos","threes","fours","fives","sixes","k3","k4","fullhouse","sstraight","lstraight","yahtzee","chance"],
    /* the average each box ends with under optimal solitaire play (Verhoeff's slides, RULES.md section 6): the plain move and the Hard computer player use it as the usual
       value of a box. The Yatzy numbers below are ROUGH hand estimates (not published, not measured): they only steer the plain move and Hard's estimate. */
    par:{ones:1.88,twos:5.28,threes:8.57,fours:12.16,fives:15.69,sixes:19.19,k3:21.66,k4:13.10,fullhouse:22.59,sstraight:29.46,lstraight:32.71,yahtzee:16.87,chance:22.01}},
  yatzy:{id:"yatzy",dice:5,rounds:15,ub:50,order:["ones","twos","threes","fours","fives","sixes","pair","twopair","k3","k4","sstraight","lstraight","fullhouse","chance","yahtzee"],
    par:{ones:2.1,twos:5.4,threes:8.7,fours:12.1,fives:15.5,sixes:18.9,pair:10.4,twopair:15.1,k3:12.2,k4:7.4,sstraight:9.4,lstraight:12.4,fullhouse:15.2,chance:22.6,yahtzee:20.2}}
};
/* Triple Yahtzee: the same 13 boxes, names, texts and values as Yahtzee in each of 3 columns (x1 everywhere), 39 rounds */
NAMES.triple=NAMES.yahtzee; HOW.triple=HOW.yahtzee;
SPEC.triple={id:"triple",dice:5,rounds:39,cols:3,ub:35,order:SPEC.yahtzee.order.slice(),par:SPEC.yahtzee.par};
var TRIPLE="triple", NCOLS=3;
function isTripleV(v){ return v===TRIPLE; }
function categories(version){
  var sp=SPEC[version]||SPEC.yahtzee, nm=NAMES[sp.id], hw=HOW[sp.id];
  return sp.order.map(function(id,i){ return {id:id,name:nm[id],sec:FACE[id]?"upper":"lower",face:FACE[id]||0,ix:i,how:hw[id]}; });
}
function isUpper(id){ return !!FACE[id]; }
function catIds(version){ return (SPEC[version]||SPEC.yahtzee).order.slice(); }

function counts(d){ var c=[0,0,0,0,0,0,0], i; for(i=0;i<d.length;i++) c[d[i]]++; return c; }
function sumOf(d){ var t=0, i; for(i=0;i<d.length;i++) t+=d[i]; return t; }
function allSame(d){ var i; if(!d.length||!(d[0]>0)) return false; for(i=1;i<d.length;i++) if(d[i]!==d[0]) return false; return true; }
/* the normal score of the dice d (an array of values 1..6) in the box id of the Version (no Joker): the one place the scoring lives */
function scoreRaw(version,id,d){
  var c=counts(d), sum=sumOf(d), y=version==="yatzy", f, k, n1, n2;
  if(FACE[id]) return c[FACE[id]]*FACE[id];
  switch(id){
    case "chance": return sum;
    case "yahtzee": return allSame(d)?50:0;
    case "k3":
      if(y){ for(f=6;f>=1;f--) if(c[f]>=3) return 3*f; return 0; }
      for(f=1;f<=6;f++) if(c[f]>=3) return sum; return 0;
    case "k4":
      if(y){ for(f=6;f>=1;f--) if(c[f]>=4) return 4*f; return 0; }
      for(f=1;f<=6;f++) if(c[f]>=4) return sum; return 0;
    case "fullhouse":
      n1=0; n2=0; for(f=1;f<=6;f++){ if(c[f]===3) n1++; else if(c[f]===2) n2++; }
      return (n1===1&&n2===1)?(y?sum:25):0;
    case "sstraight":
      if(y) return (c[1]&&c[2]&&c[3]&&c[4]&&c[5])?15:0;
      return ((c[1]&&c[2]&&c[3]&&c[4])||(c[2]&&c[3]&&c[4]&&c[5])||(c[3]&&c[4]&&c[5]&&c[6]))?30:0;
    case "lstraight":
      if(y) return (c[2]&&c[3]&&c[4]&&c[5]&&c[6])?20:0;
      return ((c[1]&&c[2]&&c[3]&&c[4]&&c[5])||(c[2]&&c[3]&&c[4]&&c[5]&&c[6]))?40:0;
    case "pair": for(f=6;f>=1;f--) if(c[f]>=2) return 2*f; return 0;
    case "twopair":
      k=0; n1=0; for(f=6;f>=1;f--) if(c[f]>=2){ k++; n1+=2*f; if(k===2) return n1; }
      return 0;
  }
  return 0;
}
var JOKER_PTS={fullhouse:25,sstraight:30,lstraight:40};     // a Joker Yahtzee scores these boxes in full [HAS MB96]

/* ---------------- options / versions ---------------- */
var FIRSTS=["roll","seat0","rotate"], JOKERS=["forced","free","none"], UBS=["auto",25,35,50], ROLLSET=[2,3,4], YBWHEN=["all","any"];
function defaultOpts(){
  return {
    version:"yahtzee",
    first:"roll",       // roll = every player rolls all the dice, the highest total starts [HAS MB96] | seat0 = player 1 starts | rotate = the start passes on each game (House)
    joker:"forced",     // Yahtzee only: forced = the official Joker rule [HAS MB96] | free = free choice of box (Wikipedia, Vancura) | none = a second Yahtzee scores as the dice are
    yBonus:true,        // Yahtzee only: 100 points for each extra Yahtzee when the Yahtzee box holds 50 [HAS MB96]; false = no bonus (Verhoeff's no-bonus analysis)
    ub:"auto",          // the upper bonus: auto = the Version's own (35 Yahtzee, 50 Yatzy) | 25 | 35 | 50 [HAS WIK NOY]
    rolls:3             // rolls per turn: 3 official; 2 or 4 House (Verhoeff studies them)
  };
}
function mergeOpts(o){
  var d=defaultOpts(), k; for(k in (o||{})) if(o[k]!==undefined&&hasOwn(d,k)&&hasOwn(o,k)) d[k]=o[k];
  if(d.version===TRIPLE) d.ybWhen=(o&&hasOwn(o,"ybWhen")&&o.ybWhen!==undefined)?o.ybWhen:"all";      // the one Triple-only option exists in a Triple game's options only: the old Versions' options are unchanged
  return d;
}
var VERSIONS=[
  {id:"yahtzee",name:"Yahtzee",tag:"5 dice - 3 rolls - 13 boxes - Joker rules",
    desc:"The classic shake-and-score game. Roll five dice up to three times a turn, keeping any you like, then write the result in one of 13 boxes. Score 63 or more in the upper boxes for a 35-point bonus. Five of a kind is a Yahtzee: 50 points, and 100 more for every extra Yahtzee, which also works as a Joker. After 13 rounds the highest total wins.",
    opts:{joker:"forced",yBonus:true,ub:"auto",rolls:3},lock:[]},
  {id:"yatzy",name:"Yatzy",tag:"Scandinavian - pairs - straights of 5 - 15 boxes",
    desc:"The Scandinavian cousin. Roll five dice up to three times a turn and fill 15 boxes: Ones to Sixes, One Pair, Two Pairs, Three and Four of a Kind, Small Straight (1-5 = 15), Large Straight (2-6 = 20), Full House (all the dice), Chance and Yatzy (50). The upper section pays a 50-point bonus at 63. No bonuses for a second Yatzy and no Jokers. After 15 rounds the highest total wins.",
    opts:{joker:"none",yBonus:false,ub:"auto",rolls:3},lock:["joker","yBonus"]},
  {id:"triple",name:"Triple Yahtzee",tag:"3 cards in one game - 39 boxes - every column face value",
    desc:"Yahtzee played three times at once. Your sheet has three columns, each a full Yahtzee card at face value (no multipliers). Roll five dice up to three times a turn, then write the result in any open box of any column. Every column has its own upper bonus (63 or more in that column earns 35) and its own total, and the three Yahtzee boxes are your three Yahtzees. Once all three are filled, every extra Yahtzee is a Joker and pays 100 if all three hold 50. After 39 rounds the highest grand total wins.",
    opts:{joker:"forced",yBonus:true,ub:"auto",rolls:3,ybWhen:"all"},lock:[]}
];
/* [key, label, type, choices, house (1 = tag "House"), versions it applies to (null = all), minimum players, needs (a key that must be on), tag text] */
var HOUSE=[
  ["first","Who goes first","choice",[["roll","Everyone rolls: the highest total starts (official)"],["seat0","Player 1 starts"],["rotate","The start passes to the next player each game"]],0,null,2,null,"Official, plus House choices"],
  ["joker","A second Yahtzee","choice",[["forced","Forced Joker rule (official)"],["free","Free-choice Joker rule"],["none","No Joker: it scores as the dice are"]],0,["yahtzee","triple"],0,null,"Published variants"],
  ["yBonus","Yahtzee bonus: 100 points for each extra Yahtzee","bool",null,0,["yahtzee","triple"],0,null,"Official (off: Verhoeff's analysis)"],
  ["ybWhen","The extra Yahtzee bonus is paid when","choice",[["all","All three Yahtzee boxes hold 50 (default)"],["any","At least one Yahtzee box holds 50"]],1,["triple"],0,"yBonus","House"],
  ["ub","Upper section bonus","choice",[["auto","The Version's own: 35 Yahtzee, 50 Yatzy"],[25,"25"],[35,"35"],[50,"50"]],0,null,0,null,"Published variants"],
  ["rolls","Rolls per turn","choice",[[3,"3 (official)"],[2,"2"],[4,"4"]],1,null,0,null,"House"]
];
var HDESC={
  first:"Hasbro: to decide who goes first each player in turn rolls all five dice and the highest total goes first; play then passes to the left. The sheet does not say what happens on a tie: the tied players roll again. Or player 1 simply starts, or the start moves one seat on each game.",
  joker:"Official (Hasbro): a Yahtzee after the Yahtzee box is filled is a Joker and the boxes are forced: the matching upper box if it is open, else any open lower box (Full House 25, Small Straight 30, Large Straight 40), else a zero in an open upper box. Free choice (Wikipedia, Vancura): pick any open box, but the Joker values only apply once the matching upper box is filled. None: it scores like any other dice.",
  yBonus:"Hasbro: if you roll a Yahtzee and the Yahtzee box already holds 50 you earn a 100-point bonus (and still fill a box). Off removes the bonus (and the Joker's reward).",
  ub:"Yahtzee pays 35 for 63 or more in the upper boxes, Yatzy 50; some Yatzy sheets pay 25.",
  rolls:"The rules give three rolls a turn. Two or four are House rules.",
  ybWhen:"Triple Yahtzee only. Default: an extra Yahtzee (one rolled after all three Yahtzee boxes are filled) earns the 100-point bonus only when all three Yahtzee boxes hold 50; a 0 in any of them means no bonus. The other choice pays the bonus when at least one Yahtzee box holds 50, so a 0 in one box does not cancel it."
};
/* Triple Yahtzee words the rows that talk about \"the Yahtzee box\" for three columns */
var HDESC_TRIPLE={
  joker:"Triple Yahtzee: the three Yahtzee boxes are your three Yahtzees; a Yahtzee rolled while one of them is open is an ordinary roll. After all three are filled, every extra Yahtzee is a Joker. Forced (default): it must go in the matching upper box in a column where that box is open (you choose the column); if that box is filled in every column, in any open lower box of any column (Full House 25, Small Straight 30, Large Straight 40); if those are full too, a zero in an open upper box of any column. Free choice: any open box of any column, the Joker values only count in a column where the matching upper box is filled. None: it scores as the dice are.",
  yBonus:"Triple Yahtzee: each extra Yahtzee (one rolled after all three Yahtzee boxes are filled) earns 100 points, written in the column the dice go in, when all three Yahtzee boxes hold 50 (see the next row for the other choice). Off removes the bonus (and the Joker's reward)."
};
var ROWLABEL_TRIPLE={joker:"An extra Yahtzee (after all three Yahtzee boxes are filled)",yBonus:"Yahtzee bonus: 100 points for each extra Yahtzee"};
function houseDesc(version,key){ return (version===TRIPLE&&hasOwn(HDESC_TRIPLE,key))?HDESC_TRIPLE[key]:HDESC[key]; }
function versionOf(id){ for(var i=0;i<VERSIONS.length;i++) if(VERSIONS[i].id===id) return VERSIONS[i]; return null; }
function versionOpts(id,extra){
  var v=versionOf(id)||VERSIONS[0], o={version:v.id}, k;
  for(k in v.opts) o[k]=v.opts[k];
  for(k in (extra||{})) if(k!=="version") o[k]=extra[k];
  return normalize(mergeOpts(o),0);
}
function houseFor(h,version,n,o){
  if(h[5]&&h[5].indexOf(version)<0) return false;
  if(h[6]&&n&&n<h[6]) return false;
  if(h[7]&&o&&!o[h[7]]) return false;
  return true;
}
/* the rows the setup page should show for this version, player count and options */
function houseRows(version,n,o){
  var out=[];
  HOUSE.forEach(function(h){
    if(!houseFor(h,version,n,o)) return;
    if(version===TRIPLE&&hasOwn(ROWLABEL_TRIPLE,h[0])){ h=h.slice(); h[1]=ROWLABEL_TRIPLE[h[0]]; }       // a copy with the Triple wording: HOUSE itself never changes
    out.push(h);
  });
  return out;
}
function maxPlayers(){ return MAXP; }
/* makes every combination of options legal (locked keys, rules that do not apply to the Version go back to their default) */
function normalize(o,n){
  var v=versionOf(o.version); if(!v){ o.version="yahtzee"; v=VERSIONS[0]; }
  var d=defaultOpts();
  if(FIRSTS.indexOf(o.first)<0) o.first="roll";
  if(JOKERS.indexOf(o.joker)<0) o.joker="forced";
  o.yBonus=!!o.yBonus;
  if(UBS.indexOf(o.ub)<0) o.ub="auto";                 // only the listed values: "auto", 25, 35, 50 (numbers, not strings)
  if(ROLLSET.indexOf(o.rolls)<0) o.rolls=3;
  (v.lock||[]).forEach(function(key){ o[key]=v.opts[key]!==undefined?v.opts[key]:d[key]; });
  if(o.version==="yatzy"){ o.joker="none"; o.yBonus=false; }
  if(o.version===TRIPLE){ if(YBWHEN.indexOf(o.ybWhen)<0) o.ybWhen="all"; } else if(hasOwn(o,"ybWhen")) delete o.ybWhen;      // ybWhen exists in a Triple game's options only
  return o;
}
function ubValue(o){ return o.ub==="auto"?SPEC[o.version].ub:+o.ub; }
function describe(o,n){
  var s=(o.version==="yatzy"?"Yatzy":o.version===TRIPLE?"Triple Yahtzee":"Yahtzee")+", "+(SPEC[o.version].dice)+" dice";
  if(o.version===TRIPLE) s+=", 3 columns at face value";
  if(o.rolls!==3) s+=", "+o.rolls+" rolls";
  if(o.version==="yahtzee"||o.version===TRIPLE){
    s+=o.joker==="forced"?", forced Joker":o.joker==="free"?", free-choice Joker":", no Joker";
    if(!o.yBonus) s+=", no Yahtzee bonus"; else if(o.version===TRIPLE&&o.ybWhen==="any") s+=", bonus once any Yahtzee box holds 50";
  }
  s+=", upper bonus "+ubValue(o);
  if(n>1) s+=o.first==="roll"?", roll to start":o.first==="rotate"?", the start rotates":", player 1 starts";
  return s;
}

/* ---------------- helpers ---------------- */
function newStats(){ return {turns:0,rolls:0,yahtzees:0,jokers:0,zeros:0,bonuses:0}; }
function log(G,t,k,s){ if(G.nolog) return; G.log.push({t:t,k:k||"",s:s==null?-1:s,n:G.turns}); if(G.log.length>60) G.log.splice(0,G.log.length-60); }
function nm(G,s){ return G.players[s].name; }
function fail(msg){ return {ok:false,msg:msg,ev:[]}; }
function seatOk(G,s){ return typeof s==="number"&&s===Math.floor(s)&&s>=0&&s<G.n&&!(s===0&&1/s<0); }
function intIn(x,lo,hi){ return typeof x==="number"&&x===Math.floor(x)&&x>=lo&&x<=hi&&!(x===0&&1/x<0); }
function needList(G){ return G.over?[]:[G.turn]; }
function turnOf(G){ return G.over?-1:G.turn; }
function spec(G){ return SPEC[G.o.version]; }
function ev(k,o){ o.k=k; o.e=k; return o; }
function clone(G){
  var c={}, k;
  for(k in G){ if(k==="ai"||k==="log"||k==="players"||k==="o"||k==="card"||k==="up"||k==="ub"||k==="yb"||k==="tot"||k==="dice"||k==="fp"||k==="last"||k==="colUp"||k==="colUb"||k==="colYb"||k==="colTot") continue; c[k]=G[k]; }
  c.o={}; for(k in G.o) c.o[k]=G.o[k];
  function cp(cd){ var q={}, kk; for(kk in cd) q[kk]=cd[kk]; return q; }
  c.card=G.card.map(function(cd){ return Array.isArray(cd)?cd.map(cp):cp(cd); });
  c.up=G.up.slice(); c.ub=G.ub.slice(); c.yb=G.yb.slice(); c.tot=G.tot.slice(); c.dice=G.dice.slice();
  if(G.colUp){ c.colUp=G.colUp.map(function(a){ return a.slice(); }); c.colUb=G.colUb.map(function(a){ return a.slice(); }); c.colYb=G.colYb.map(function(a){ return a.slice(); }); c.colTot=G.colTot.map(function(a){ return a.slice(); }); }
  c.players=G.players.map(function(p){ var q={}, st={}, kk; for(kk in p) q[kk]=p[kk]; for(kk in p.st) st[kk]=p.st[kk]; q.st=st; return q; });
  c.fp=G.fp?JSON.parse(JSON.stringify(G.fp)):null; c.last=G.last?JSON.parse(JSON.stringify(G.last)):null;
  c.winners=G.winners.slice();
  c.log=[]; c.ai=null; c.nolog=true;
  return c;
}
function pos(G,s){ return (s-G.first+G.n)%G.n; }
function isTriple(G){ return G.o.version===TRIPLE; }
/* the seat's scorecards as a list of columns: [the card] for yahtzee / yatzy, [col 0, col 1, col 2] for Triple */
function cardsOf(G,s){ var c=G.card[s]; return Array.isArray(c)?c:[c]; }
function filled(G,s){ var n=0, id; cardsOf(G,s).forEach(function(cd){ for(id in cd) if(cd[id]!==null) n++; }); return n; }
/* the box ids still open (Triple: open in at least one column), display order */
function openIds(G,s){ var cs=cardsOf(G,s); return spec(G).order.filter(function(id){ return cs.some(function(cd){ return cd[id]===null; }); }); }
/* every open (box, column) cell, box in display order then column: [{c,col}] (old Versions: col 0 only; not used by their code) */
function openCells(G,s){
  var out=[], cs=cardsOf(G,s); spec(G).order.forEach(function(id){ cs.forEach(function(cd,col){ if(cd[id]===null) out.push({c:id,col:col}); }); });
  return out;
}

/* ---------------- the Joker rules on plain state (the engine, the brain and the tests all use this) ----------------
   For the dice on the table (rolled > 0) of seat s: {five, face, bonus, mode, sub, cats}
     five  = all dice alike;  face = their value
     bonus = a 100-point Yahtzee bonus is paid when the roll is written (Yahtzee box = 50, yBonus on)
     mode  = "normal" no restriction | "upper" forced Joker: the matching upper box only | "lower" forced Joker: an open lower box (Joker values on)
             | "zero" forced Joker, every lower box and the matching upper box are full: a zero in an open upper box | "free" free-choice Joker
     sub   = the Joker values apply: Full House 25, Small Straight 30, Large Straight 40
     cats  = the boxes the roll may be written in (display order) */
function diceCtx(G,s){
  if(G.o.version===TRIPLE) return diceCtxT(G,s);
  var o=G.o, sp=spec(G), card=G.card[s], d=G.dice, five=G.rolled>0&&allSame(d), open=openIds(G,s);
  var ctx={five:five,face:five?d[0]:0,bonus:false,mode:"normal",sub:false,cats:open};
  if(!five||o.version!=="yahtzee") return ctx;
  var yfilled=card.yahtzee!==null;
  ctx.bonus=!!(o.yBonus&&card.yahtzee===50);
  if(!yfilled||o.joker==="none") return ctx;
  var upBox=UPPER[d[0]-1];
  if(o.joker==="forced"){
    if(card[upBox]===null){ ctx.mode="upper"; ctx.cats=[upBox]; return ctx; }
    var low=open.filter(function(id){ return !isUpper(id); });
    if(low.length){ ctx.mode="lower"; ctx.sub=true; ctx.cats=low; return ctx; }
    ctx.mode="zero"; ctx.cats=open.filter(isUpper); return ctx;
  }
  ctx.mode="free"; ctx.sub=card[upBox]!==null; return ctx;     // free choice: the Joker values only once the matching upper box is filled
}
/* ---------------- Triple: the Yahtzee boxes and the Joker over three columns (RULES.md section 2.3) ----------------
   ctx = {five,face,bonus,mode,sub,subBy,cats,cells,sit,extra,yBoxes,yFilled,yFifty,openY}
     cells = the (box, column) pairs the roll may be written in, box in display order then column 0..2;  cats = the distinct boxes of the cells
     extra = all three Yahtzee boxes are filled (only then is a Yahtzee an EXTRA Yahtzee: bonus and Joker); while one is open a Yahtzee is an ordinary roll (sit "open")
     bonus = the 100 is paid when the roll is written (yBonus on; ybWhen "all": all three Yahtzee boxes hold 50, "any": at least one does)
     subBy[col] = the Joker values (Full House 25, Small Straight 30, Large Straight 40) apply in that column; sub = any of them
     sit = "none" | "open" | "upper" | "lower" | "zero" | "free" | "nojoker" */
function diceCtxT(G,s){
  var o=G.o, order=spec(G).order, cs=G.card[s], d=G.dice, five=G.rolled>0&&allSame(d), col;
  var yBoxes=cs.map(function(cd){ return cd.yahtzee; }), yFilled=0, yFifty=0, openY=[];
  yBoxes.forEach(function(v,c){ if(v===null) openY.push(c); else { yFilled++; if(v===50) yFifty++; } });
  var cells=[]; order.forEach(function(id){ cs.forEach(function(cd,c){ if(cd[id]===null) cells.push({c:id,col:c}); }); });
  var ctx={five:five,face:five?d[0]:0,bonus:false,mode:"normal",sub:false,subBy:[false,false,false],cats:[],cells:cells,sit:"none",extra:yFilled===NCOLS,yBoxes:yBoxes,yFilled:yFilled,yFifty:yFifty,openY:openY};
  function done(){ var seen={}; ctx.cats=[]; ctx.cells.forEach(function(x){ if(!seen[x.c]){ seen[x.c]=1; ctx.cats.push(x.c); } }); return ctx; }
  if(!five) return done();
  if(!ctx.extra){ ctx.sit="open"; return done(); }
  ctx.bonus=!!(o.yBonus&&(o.ybWhen==="any"?yFifty>=1:yFifty===NCOLS));
  if(o.joker==="none"){ ctx.sit="nojoker"; return done(); }
  var upBox=UPPER[d[0]-1];
  if(o.joker==="forced"){
    var ups=cells.filter(function(x){ return x.c===upBox; });
    if(ups.length){ ctx.mode="upper"; ctx.sit="upper"; ctx.cells=ups; return done(); }
    var low=cells.filter(function(x){ return !isUpper(x.c); });
    if(low.length){ ctx.mode="lower"; ctx.sit="lower"; ctx.sub=true; ctx.subBy=[true,true,true]; ctx.cells=low; return done(); }
    ctx.mode="zero"; ctx.sit="zero"; ctx.cells=cells.filter(function(x){ return isUpper(x.c); }); return done();
  }
  ctx.mode="free"; ctx.sit="free";                                       // free choice: any open box of any column; the Joker values only in a column whose matching upper box is filled
  for(col=0;col<NCOLS;col++) ctx.subBy[col]=cs[col][upBox]!==null;
  ctx.sub=ctx.subBy[0]||ctx.subBy[1]||ctx.subBy[2]; return done();
}
function boxScore(G,ctx,id,col){
  var sub=(col!==undefined&&ctx.subBy)?ctx.subBy[col]:ctx.sub;
  if(sub&&JOKER_PTS[id]!==undefined) return JOKER_PTS[id];
  return scoreRaw(G.o.version,id,G.dice);
}
function cellPts(G,ctx,x){ return {c:x.c,col:x.col,pts:boxScore(G,ctx,x.c,x.col),joker:!!(ctx.subBy[x.col]&&JOKER_PTS[x.c]!==undefined)}; }
/* the boxes the roll may be written in, with their points: [{c, pts, joker}] (Triple: [{c, col, pts, joker}], one per allowed cell) (does not change G) */
function options(G,seat){
  var out=[]; if(!G||G.over||!seatOk(G,seat)||seat!==G.turn||G.rolled<1) return out;
  var ctx=diceCtx(G,seat);
  if(ctx.cells){ ctx.cells.forEach(function(x){ out.push(cellPts(G,ctx,x)); }); return out; }
  ctx.cats.forEach(function(id){ out.push({c:id,pts:boxScore(G,ctx,id),joker:!!(ctx.sub&&JOKER_PTS[id]!==undefined)}); });
  return out;
}
/* every open box with what it would score now and whether the rules allow it: [{c, pts, joker, ok}] (Triple: every open cell, with col) */
function potential(G,seat){
  var out=[]; if(!G||G.over||!seatOk(G,seat)||seat!==G.turn||G.rolled<1) return out;
  var ctx=diceCtx(G,seat);
  if(ctx.cells){
    var allowed={}; ctx.cells.forEach(function(x){ allowed[x.c+"|"+x.col]=1; });
    openCells(G,seat).forEach(function(x){ var r=cellPts(G,ctx,x); r.ok=allowed[x.c+"|"+x.col]===1; out.push(r); });
    return out;
  }
  openIds(G,seat).forEach(function(id){ out.push({c:id,pts:boxScore(G,ctx,id),joker:!!(ctx.sub&&JOKER_PTS[id]!==undefined),ok:ctx.cats.indexOf(id)>=0}); });
  return out;
}
/* the plain-words sentence for a Triple roll of five alike (the page shows it) */
function colList(a){ var t=a.map(function(c){ return c+1; }); return t.length===1?"column "+t[0]:"columns "+t.slice(0,-1).join(", ")+" and "+t[t.length-1]; }
function jokerWhy(G,ctx){
  if(!ctx.five) return "";
  var nm0=NAMES[TRIPLE], face=nm0[UPPER[ctx.face-1]], y=ctx.yBoxes.map(function(v){ return v===null?"open":v; }).join(", ");
  if(!ctx.extra) return "Five alike. A Yahtzee box is still open ("+colList(ctx.openY)+"): score 50 there, or write the dice in any other box as usual. There is no Joker and no bonus until all three Yahtzee boxes are filled.";
  var head="An extra Yahtzee: all three Yahtzee boxes are filled ("+y+"). ";
  var bon=ctx.bonus?"It earns the 100-point bonus. ":(G.o.yBonus?("No bonus: "+(G.o.ybWhen==="any"?"no Yahtzee box holds 50":"a Yahtzee box holds 0")+". "):"The bonus is switched off. ");
  if(ctx.sit==="nojoker") return head+bon+"There is no Joker rule: write the dice in any open box of any column, scored as they fall.";
  if(ctx.sit==="upper"){ var uc=ctx.cells.map(function(x){ return x.col; }); return head+bon+"Joker rule: it must go in the "+face+" box, in "+(uc.length===1?colList(uc)+" (the only column where it is open).":"one of "+colList(uc)+" (your choice)."); }
  if(ctx.sit==="lower") return head+bon+"Joker rule: the "+face+" box is filled in every column, so it must go in an open lower box of any column. Full House counts 25, Small Straight 30, Large Straight 40.";
  if(ctx.sit==="zero") return head+bon+"Joker rule: the "+face+" box and every lower box are filled, so you must write a 0 in an open upper box of any column.";
  return head+bon+"Free choice: any open box of any column. Full House 25, Small Straight 30 and Large Straight 40 count in a column where the "+face+" box is already filled.";
}
function jokerInfo(G,seat){
  var tr=!!(G&&G.o&&G.o.version===TRIPLE);
  if(!G||!seatOk(G,seat)||seat!==G.turn||G.rolled<1||G.over){
    var z={five:false,face:0,bonus:false,mode:"normal",sub:false,cats:[]};
    if(tr){ z.cells=[]; z.sit="none"; z.extra=false; z.yBoxes=[null,null,null]; z.yFilled=0; z.yFifty=0; z.openY=[0,1,2]; z.why=""; }
    return z;
  }
  var c=diceCtx(G,seat), r={five:c.five,face:c.face,bonus:c.bonus,mode:c.mode,sub:c.sub,cats:c.cats.slice()};
  if(tr){ r.cells=c.cells.map(function(x){ return {c:x.c,col:x.col}; }); r.sit=c.sit; r.extra=c.extra; r.yBoxes=c.yBoxes.slice(); r.yFilled=c.yFilled; r.yFifty=c.yFifty; r.openY=c.openY.slice(); r.why=jokerWhy(G,c); }
  return r;
}

/* ---------------- who goes first (RULES.md D8) ----------------
   Hasbro: every player in turn rolls all the dice, the highest total goes first, play passes to the left [HAS MB96]. A tie (the sheet is silent) is rolled again by the tied
   players only. The rounds use the BGUI.firstPlayer shape: {who:[seats], vals:{seat:total}, dice:{seat:[dice]}, top:[seats with the highest total]}. */
function rollOff(G){
  var list=[], rounds=[], i, r, nd=spec(G).dice;
  for(i=0;i<G.n;i++) list.push(i);
  for(r=0;r<FP_CAP;r++){
    var vals={}, dice={}, best=0, top=[];
    list.forEach(function(p){ var d=[], k; for(k=0;k<nd;k++) d.push(die(G)); var t=sumOf(d); vals[p]=t; dice[p]=d; if(t>best){ best=t; top=[p]; } else if(t===best) top.push(p); });
    rounds.push({who:list.slice(),vals:vals,dice:dice,top:top.slice()});
    if(top.length===1) return {first:top[0],rounds:rounds};
    list=top;
  }
  return {first:list[0],rounds:rounds};
}
function firstPlayer(G){
  var f=G.fp, rule=f.rule, p=nm(G,f.first);
  var why=rule==="roll"?"Everyone rolls all the dice. The highest total goes first (a tie is rolled again by the tied players). Play then passes to the left."
    :rule==="rotate"?"House rule: the start passes to the next player each game."
    :rule==="solo"?"One player: you start."
    :"Player 1 starts. Play passes to the left.";
  return {rule:rule,mode:rule==="roll"?"dice":"none",rounds:f.rounds?JSON.parse(JSON.stringify(f.rounds)):[],winner:f.first,first:f.first,rank:"high",
    title:rule==="roll"?"Highest roll starts":rule==="rotate"?"The start rotates":"Player 1 starts",result:{title:p+" starts",sub:"Play passes to the left"},why:why,version:G.o.version};
}

/* one player alone: the final score against the best this player had before in this Version (null = none yet): the solo page and the Party TV say the same */
function soloWords(total,best){ return best==null?"This is the first score to beat.":total>best?"A new best score! The old one was "+best+".":total===best?"Exactly as good as the best score so far.":"The best score so far is "+best+"."; }

/* ---------------- a new game ---------------- */
/* players: [{name, human, skill, color}], 1..8; prev: {first} of the last game (House: the start rotates) */
function newGame(opts,players,seed,prev){
  var n=(players||[]).length; if(n<MINP||n>MAXP) throw new Error("Yahtzee is for 1 to 8 players.");
  var o=normalize(mergeOpts(opts),n), sp=SPEC[o.version], i;
  if(seed==null){ seedCounter=(seedCounter+1)|0; seed=(Date.now()*2654435761+seedCounter*40503)>>>0; }
  var G={v:VER,id:"yahtzee",o:o,n:n,rs:seed>>>0,seed:seed>>>0,nd:sp.dice,R:sp.rounds,
    players:players.map(function(p,k){ return {name:String((p&&p.name)||("Player "+(k+1))),human:!!(p&&p.human),skill:(p&&p.skill)||null,color:(p&&p.color!=null)?String(p.color):null,st:newStats()}; }),
    card:[],up:[],ub:[],yb:[],tot:[],dice:[],rolled:0,turn:0,round:1,first:0,fp:null,ph:"play",over:false,winner:-1,winners:[],why:"",turns:0,last:null,log:[],ai:null};
  function blank(){ var cd={}; sp.order.forEach(function(id){ cd[id]=null; }); return cd; }
  if(o.version===TRIPLE){ G.colUp=[]; G.colUb=[]; G.colYb=[]; G.colTot=[]; }
  for(i=0;i<n;i++){
    if(o.version===TRIPLE){ G.card.push([blank(),blank(),blank()]); G.colUp.push([0,0,0]); G.colUb.push([0,0,0]); G.colYb.push([0,0,0]); G.colTot.push([0,0,0]); }
    else G.card.push(blank());
    G.up.push(0); G.ub.push(0); G.yb.push(0); G.tot.push(0);
  }
  for(i=0;i<sp.dice;i++) G.dice.push(0);
  var first=0, rule="seat0", rounds=[];
  if(n===1) rule="solo";
  else if(o.first==="roll"){ var ro=rollOff(G); first=ro.first; rounds=ro.rounds; rule="roll"; }
  else if(o.first==="rotate"){ first=(prev&&prev.first!=null&&+prev.first>=0)?(Math.floor(+prev.first)+1)%n:0; rule="rotate"; }
  G.first=first; G.turn=first; G.fp={rule:rule,first:first,rounds:rounds};
  log(G,(n===1?"Solitaire game.":nm(G,first)+" starts."),"first",first);
  return G;
}

/* ---------------- legal moves ---------------- */
function maskOf(keep){ var m=0, i; for(i=0;i<keep.length;i++) m|=1<<keep[i]; return m; }
/* the signature of the kept multiset: the sorted values, as a string */
function sigOf(dice,keep){ var v=[], i; for(i=0;i<keep.length;i++) v.push(dice[keep[i]]); v.sort(); return v.join(""); }
/* every distinct kept multiset of the current dice except "all of them": the canonical index set holds the lowest indexes of each kept value */
function keepSets(dice){
  var n=dice.length, idx=[[],[],[],[],[],[],[]], v, i, out=[];
  for(i=0;i<n;i++) idx[dice[i]].push(i);
  var vals=[]; for(v=1;v<=6;v++) if(idx[v].length) vals.push(v);
  var take=[]; for(i=0;i<vals.length;i++) take.push(0);
  function rec(j){
    if(j===vals.length){ var keep=[], a, b; for(a=0;a<vals.length;a++) for(b=0;b<take[a];b++) keep.push(idx[vals[a]][b]); keep.sort(function(x,y){ return x-y; }); if(keep.length<n) out.push(keep); return; }
    var c; for(c=0;c<=idx[vals[j]].length;c++){ take[j]=c; rec(j+1); }
  }
  rec(0);
  out.sort(function(a,b){ return maskOf(a)-maskOf(b); });
  return out;
}
function legal(G,s){
  var L=[];
  if(!G||G.over||!seatOk(G,s)||s!==G.turn) return L;
  if(G.rolled===0){ L.push({t:"roll",s:s}); return L; }
  if(G.rolled<G.o.rolls) keepSets(G.dice).forEach(function(k){ L.push({t:"roll",s:s,keep:k}); });
  var ctx=diceCtx(G,s);
  if(ctx.cells) ctx.cells.forEach(function(x){ L.push({t:"score",s:s,c:x.c,col:x.col}); });       // Triple: one move per allowed (box, column) cell
  else ctx.cats.forEach(function(id){ L.push({t:"score",s:s,c:id}); });
  return L;
}

/* ---------------- the move ---------------- */
var KEYS={roll:{t:1,s:1,keep:1},score:{t:1,s:1,c:1}}, KEYS3={roll:KEYS.roll,score:{t:1,s:1,c:1,col:1}};      // KEYS3: a Triple game's moves (a score names its column)
function apply(G,m){
  if(!G||typeof G!=="object"||G.v!==VER) return fail("No game.");
  if(G.over) return fail("The game is over.");
  if(!m||typeof m!=="object"||Array.isArray(m)) return fail("No move.");
  var t=m.t, key, trip=G.o.version===TRIPLE, KS=trip?KEYS3:KEYS;
  if(typeof t!=="string"||!hasOwn(KS,t)) return fail("Unknown move.");
  for(key in m) if(!hasOwn(m,key)||!hasOwn(KS[t],key)) return fail("Unexpected '"+key+"' in the move.");   // own keys only, and only the allowed ones
  var own=Object.getOwnPropertyNames(m), oi;
  for(oi=0;oi<own.length;oi++) if(!hasOwn(KS[t],own[oi])) return fail("Unexpected '"+own[oi]+"' in the move.");   // hidden (non-enumerable) own keys too
  if(Object.getOwnPropertySymbols(m).length) return fail("Unexpected key in the move.");
  var s=m.s; if(!seatOk(G,s)) return fail("No such player.");
  if(s!==G.turn) return fail("It's "+nm(G,G.turn)+"'s turn.");
  var out=[], sp=spec(G), o=G.o, st=G.players[s].st, i;
  if(t==="roll"){
    if(G.rolled>=o.rolls) return fail("No rolls left: write the dice in a box.");
    var keep=[];
    if(hasOwn(m,"keep")){
      var kp=m.keep; if(!Array.isArray(kp)) return fail("keep must be a list of dice positions.");
      if(Object.keys(kp).length!==kp.length||Object.getOwnPropertyNames(kp).length!==kp.length+1) return fail("keep must be a plain list.");
      var prev=-1;
      for(i=0;i<kp.length;i++){
        var x=kp[i];
        if(!intIn(x,0,G.nd-1)) return fail("keep holds a bad die position.");
        if(x<=prev) return fail("keep must be in order with no repeats.");
        prev=x; keep.push(x);
      }
      if(keep.length>=G.nd) return fail("Keeping every die is not a roll: write the dice in a box.");
      if(G.rolled===0&&keep.length) return fail("The first roll rolls every die.");
    }
    var rolled=[], kept=keep.slice(), kh={};
    keep.forEach(function(k){ kh[k]=1; });
    for(i=0;i<G.nd;i++) if(!kh[i]){ G.dice[i]=die(G); rolled.push(i); }
    G.rolled++; G.turns++; st.rolls++;
    out.push(ev("roll",{s:s,dice:G.dice.slice(),kept:kept,rolled:rolled,n:G.rolled,left:o.rolls-G.rolled}));
    log(G,nm(G,s)+" rolls "+G.dice.join(" ")+".","roll",s);
    out.push(ev("turn",{s:s,round:G.round,rolled:G.rolled}));
    return {ok:true,ev:out};
  }
  /* score */
  if(G.rolled<1) return fail("Roll first.");
  var c=m.c;
  if(trip){
    /* Triple: the move names a column; the dice go into the open box c of that column */
    var col=m.col;
    if(!hasOwn(m,"col")||!intIn(col,0,NCOLS-1)) return fail("Choose a column: 0, 1 or 2.");
    var cd=G.card[s][col];
    if(typeof c!=="string"||!hasOwn(cd,c)) return fail("No such box.");
    if(cd[c]!==null) return fail("That box is already filled in column "+(col+1)+".");
    var tctx=diceCtx(G,s), allowed=false, ti;
    for(ti=0;ti<tctx.cells.length;ti++) if(tctx.cells[ti].c===c&&tctx.cells[ti].col===col){ allowed=true; break; }
    if(!allowed){
      var fn=NAMES[o.version][UPPER[tctx.face-1]];
      if(tctx.mode==="upper") return fail("Joker rule: an extra Yahtzee must go in the "+fn+" box, in "+colList(tctx.cells.map(function(x){ return x.col; }))+".");
      if(tctx.mode==="lower") return fail("Joker rule: with the "+fn+" box filled in every column, an extra Yahtzee must go in a lower box.");
      if(tctx.mode==="zero") return fail("Joker rule: every lower box is filled, so a zero goes in an open upper box.");
      return fail("You can't use that box now.");
    }
    var tpts=boxScore(G,tctx,c,col), tjoker=!!(tctx.subBy[col]&&JOKER_PTS[c]!==undefined), tup=isUpper(c), td=G.dice.slice();
    cd[c]=tpts; G.tot[s]+=tpts; G.colTot[s][col]+=tpts; if(tup){ G.up[s]+=tpts; G.colUp[s][col]+=tpts; }
    st.turns++; if(tpts===0) st.zeros++;
    if(tctx.five) st.yahtzees++;
    if(tctx.mode!=="normal") st.jokers++;
    G.last={s:s,c:c,col:col,pts:tpts,dice:td,joker:tjoker,rolled:G.rolled,round:G.round};
    out.push(ev("score",{s:s,c:c,col:col,pts:tpts,joker:tjoker,zero:tpts===0,dice:td}));
    log(G,nm(G,s)+" writes "+tpts+" in "+NAMES[o.version][c]+", column "+(col+1)+(tjoker?" (Joker)":"")+".","score",s);
    if(tctx.bonus){
      G.yb[s]++; G.colYb[s][col]++; G.tot[s]+=YB; G.colTot[s][col]+=YB; st.bonuses++;
      out.push(ev("yahtzeeBonus",{s:s,pts:YB,n:G.yb[s],col:col})); log(G,nm(G,s)+" earns a Yahtzee bonus of "+YB+" in column "+(col+1)+".","bonus",s);
    }
    if(tup&&G.colUb[s][col]===0&&G.colUp[s][col]>=UPPER_AT){
      var tbv=ubValue(o); G.colUb[s][col]=tbv; G.ub[s]+=tbv; G.tot[s]+=tbv; G.colTot[s][col]+=tbv;
      out.push(ev("upperBonus",{s:s,pts:tbv,col:col})); log(G,nm(G,s)+" earns the upper bonus of "+tbv+" in column "+(col+1)+".","upper",s);
    }
  } else {
  if(typeof c!=="string"||!hasOwn(G.card[s],c)) return fail("No such box.");
  if(G.card[s][c]!==null) return fail("That box is already filled.");
  var ctx=diceCtx(G,s);
  if(ctx.cats.indexOf(c)<0){
    if(ctx.mode==="upper") return fail("Joker rule: a second Yahtzee must go in the "+NAMES[o.version][UPPER[ctx.face-1]]+" box.");
    if(ctx.mode==="lower") return fail("Joker rule: with the "+NAMES[o.version][UPPER[ctx.face-1]]+" box filled, a second Yahtzee must go in a lower box.");
    if(ctx.mode==="zero") return fail("Joker rule: every lower box is filled, so a zero goes in an open upper box.");
    return fail("You can't use that box now.");
  }
  var pts=boxScore(G,ctx,c), joker=!!(ctx.sub&&JOKER_PTS[c]!==undefined), up=isUpper(c), d=G.dice.slice();
  G.card[s][c]=pts; G.tot[s]+=pts; if(up) G.up[s]+=pts;
  st.turns++; if(pts===0) st.zeros++;
  if(ctx.five) st.yahtzees++;
  if(ctx.mode!=="normal") st.jokers++;
  G.last={s:s,c:c,pts:pts,dice:d,joker:joker,rolled:G.rolled,round:G.round};
  out.push(ev("score",{s:s,c:c,pts:pts,joker:joker,zero:pts===0,dice:d}));
  log(G,nm(G,s)+" writes "+pts+" in "+NAMES[o.version][c]+(joker?" (Joker)":"")+".","score",s);
  if(ctx.bonus){
    G.yb[s]++; G.tot[s]+=YB; st.bonuses++;
    out.push(ev("yahtzeeBonus",{s:s,pts:YB,n:G.yb[s]})); log(G,nm(G,s)+" earns a Yahtzee bonus of "+YB+".","bonus",s);
  }
  if(up&&G.ub[s]===0&&G.up[s]>=UPPER_AT){
    var bv=ubValue(o); G.ub[s]=bv; G.tot[s]+=bv;
    out.push(ev("upperBonus",{s:s,pts:bv})); log(G,nm(G,s)+" earns the upper bonus of "+bv+".","upper",s);
  }
  }
  /* next turn */
  var lastSeat=pos(G,s)===G.n-1;
  G.rolled=0; for(i=0;i<G.nd;i++) G.dice[i]=0;
  if(lastSeat) G.round++;
  if(G.round>G.R){
    G.over=true; G.ph="over"; G.turn=s;
    var best=-1, ws=[]; for(i=0;i<G.n;i++) if(G.tot[i]>best) best=G.tot[i];
    for(i=0;i<G.n;i++) if(G.tot[i]===best) ws.push(i);
    G.winners=ws; G.winner=ws[0]; G.why="complete";
    var places=standings(G).map(function(r){ return {s:r.s,place:r.place,total:r.total}; });
    out.push(ev("over",{winner:G.winner,winners:ws.slice(),places:places,why:G.why}));
    log(G,ws.map(function(w){ return nm(G,w); }).join(" and ")+(ws.length===1?" wins":" win")+" with "+best+".","win",G.winner);
  } else {
    G.turn=(s+1)%G.n;
    out.push(ev("turn",{s:G.turn,round:G.round,rolled:0}));
  }
  return {ok:true,ev:out};
}

/* ---------------- a sound plain move (a quiet or away seat, Auto-play) ----------------
   Hard / expert seats ask the Brain when brain.js is loaded (opt.plain forces the plain move). Otherwise: roll; with rolls left keep the dice of the most common value
   unless a box already pays at least 12 over what it usually ends with; else write the dice in the box that pays most above its usual end value (zeros: the box
   that usually pays least). Deterministic, never touches G.rs. */
function plainMove(G,s){
  var L=legal(G,s); if(!L.length) return null;
  if(G.rolled===0) return L[0];
  var sp=spec(G), opts=options(G,s), best=null, bv=-1e9, i, o2, v, par=sp.par, left=G.o.rolls-G.rolled;
  for(i=0;i<opts.length;i++){
    o2=opts[i]; v=o2.pts-par[o2.c];
    if(o2.pts===0) v-=par[o2.c]*0.5;           // a zero also throws the box's usual end value away
    if(v>bv){ bv=v; best=o2; }
  }
  if(left>0&&(!best||bv<12)){
    var cnt=counts(G.dice), f, bf=0, bc=0;
    for(f=1;f<=6;f++) if(cnt[f]>=bc){ bc=cnt[f]; bf=f; }
    var keep=[]; for(i=0;i<G.nd;i++) if(G.dice[i]===bf) keep.push(i);
    if(bc>=2&&keep.length<G.nd) return {t:"roll",s:s,keep:keep};
    if(keep.length<G.nd){ keep=[]; var hi=0, hv=0; for(i=0;i<G.nd;i++) if(G.dice[i]>hv){ hv=G.dice[i]; hi=i; } if(hv>=5) keep=[hi]; return {t:"roll",s:s,keep:keep}; }
  }
  if(!best) return L[L.length-1];
  var mv={t:"score",s:s,c:best.c}; if(best.col!==undefined) mv.col=best.col;       // Triple: the column too (the first column among equal cells)
  return mv;
}
function defaultMove(G,s,opt){
  if(s==null) s=turnOf(G);
  var Lg=legal(G,s); if(!Lg.length) return null;
  var p=G.players[s];
  if(!(opt&&opt.plain)&&YZ.Brain&&YZ.Brain.decide&&p&&(p.skill==="hard"||p.skill==="expert")){
    try{ var bm=YZ.Brain.decide(G,s); if(bm&&isLegalMove(G,s,bm)) return bm; }catch(e){}
  }
  return plainMove(G,s);
}
/* is m (already shaped like a move) one of the legal moves, counting a roll by the multiset it keeps */
function isLegalMove(G,s,m){
  var Lg=legal(G,s), i, q;
  for(i=0;i<Lg.length;i++){
    q=Lg[i]; if(q.t!==m.t||q.s!==m.s) continue;
    if(m.t==="score"){ if(q.c===m.c&&q.col===m.col) return true; continue; }
    var mk=m.keep||[], qk=q.keep||[];
    if(sigOf(G.dice,mk)===sigOf(G.dice,qk)) return true;
  }
  return false;
}

/* ---------------- standings: places by grand total; ties share a place (RULES.md D7) ---------------- */
function lowerSum(G,s,col){ var t=0, id, cs=cardsOf(G,s); cs.forEach(function(cd,k){ if(col!==undefined&&k!==col) return; for(id in cd) if(!isUpper(id)&&cd[id]!==null) t+=cd[id]; }); return t; }
function standings(G){
  var rows=G.players.map(function(p,s){
    return {s:s,name:p.name,human:p.human,color:p.color,score:G.tot[s],total:G.tot[s],upper:G.up[s],bonus:G.ub[s],upperBonus:G.ub[s]>0,lower:lowerSum(G,s),yb:G.yb[s],ybPts:G.yb[s]*YB,
      boxes:filled(G,s),rolls:p.st.rolls,turns:p.st.turns,yahtzees:p.st.yahtzees,jokers:p.st.jokers,zeros:p.st.zeros,win:G.over&&G.winners.indexOf(s)>=0,place:0};
  });
  if(G.o.version===TRIPLE) rows.forEach(function(r){
    r.cols=[0,1,2].map(function(col){ var cd=G.card[r.s][col], f=0, id; for(id in cd) if(cd[id]!==null) f++;
      return {col:col,upper:G.colUp[r.s][col],bonus:G.colUb[r.s][col],lower:lowerSum(G,r.s,col),yb:G.colYb[r.s][col],ybPts:G.colYb[r.s][col]*YB,total:G.colTot[r.s][col],boxes:f}; });
  });
  rows.sort(function(a,b){ if(a.total!==b.total) return b.total-a.total; return a.s-b.s; });
  rows.forEach(function(r,i){ r.place=(i>0&&r.total===rows[i-1].total)?rows[i-1].place:i+1; });
  return rows;
}

/* ---------------- snapshot (Party phones; seat -1 = the TV): everything is public ---------------- */
function snapshot(G,seat){
  var me=(typeof seat==="number"&&seat>=0&&seat<G.n)?seat:-1, sp=spec(G), trip=G.o.version===TRIPLE;
  var mine=me>=0&&!G.over&&G.turn===me;
  var snap={v:G.v,id:"yahtzee",o:JSON.parse(JSON.stringify(G.o)),n:G.n,me:me,nd:G.nd,R:G.R,cats:categories(G.o.version),
    players:G.players.map(function(p,s){
      var q={s:s,name:p.name,human:p.human,color:p.color,skill:p.skill,tot:G.tot[s],up:G.up[s],ub:G.ub[s],yb:G.yb[s],card:JSON.parse(JSON.stringify(G.card[s])),st:JSON.parse(JSON.stringify(p.st))};
      if(trip) q.cols=[0,1,2].map(function(col){
        var cd=G.card[s][col], f=0, id; for(id in cd) if(cd[id]!==null) f++;
        return {col:col,card:JSON.parse(JSON.stringify(cd)),up:G.colUp[s][col],ub:G.colUb[s][col],yb:G.colYb[s][col],tot:G.colTot[s][col],filled:f,open:sp.order.length-f};
      });
      return q;
    }),
    dice:G.dice.slice(),rolled:G.rolled,left:G.o.rolls-G.rolled,rolls:G.o.rolls,turn:G.turn,cur:G.turn,round:G.round,firstSeat:G.first,ph:G.ph,need:needList(G),
    first:firstPlayer(G),ubVal:ubValue(G.o),ubAt:UPPER_AT,last:G.last?JSON.parse(JSON.stringify(G.last)):null,over:G.over,winner:G.winner,winners:G.winners.slice(),why:G.why,
    standings:standings(G),log:G.log.slice(-8).map(function(e){ return e.t; }),
    legal:me>=0?legal(G,me):[],options:mine?options(G,me):[],potential:mine?potential(G,me):[],joker:mine?jokerInfo(G,me):null,yourTurn:mine};
  if(trip){
    snap.nCols=NCOLS;
    snap.choices=[];                                           // the allowed cells grouped by box, in the card's box order: [{c, cols:[{col,pts,joker}]}]
    snap.options.forEach(function(x){ var g=snap.choices[snap.choices.length-1]; if(!g||g.c!==x.c){ g={c:x.c,cols:[]}; snap.choices.push(g); } g.cols.push({col:x.col,pts:x.pts,joker:x.joker}); });
  }
  return snap;
}

/* ---------------- invariants (tests, fuzz): [] = fine ---------------- */
function check(G){ try{ return checkInner(G); }catch(e){ return ["check could not run: "+String(e&&e.message||e)]; } }
function checkInner(G){
  var err=[], o=G.o, s, i, sp;
  if(G.v!==VER) err.push("save version");
  if(!versionOf(o.version)){ err.push("version"); return err; }
  sp=SPEC[o.version];
  if(!G.players||G.n!==G.players.length||G.n<MINP||G.n>MAXP) err.push("player count "+G.n);
  if(G.nd!==sp.dice||G.R!==sp.rounds) err.push("dice or rounds");
  if(G.rolled<0||G.rolled>o.rolls||G.rolled!==Math.floor(G.rolled)) err.push("rolled "+G.rolled);
  if(!Array.isArray(G.dice)||G.dice.length!==G.nd) err.push("dice length");
  else for(i=0;i<G.nd;i++){ var dv=G.dice[i]; if(G.rolled===0?dv!==0:!(dv>=1&&dv<=6&&dv===Math.floor(dv))) err.push("die "+i+" = "+dv); }
  if(G.rs!==(G.rs>>>0)) err.push("rng state");
  if(!(G.first>=0&&G.first<G.n)) err.push("first seat");
  if(!(G.round>=1&&G.round<=G.R+1)) err.push("round "+G.round);
  var allFull=true, trip=o.version===TRIPLE;
  if(trip&&!(Array.isArray(G.colUp)&&Array.isArray(G.colUb)&&Array.isArray(G.colYb)&&Array.isArray(G.colTot)&&G.colUp.length===G.n&&G.colUb.length===G.n&&G.colYb.length===G.n&&G.colTot.length===G.n)){ err.push("column totals missing"); return err; }
  if(!trip&&(G.colUp!==undefined||G.colUb!==undefined||G.colYb!==undefined||G.colTot!==undefined)) err.push("column fields in a one-card game");
  if(trip&&!(o.ybWhen==="all"||o.ybWhen==="any")) err.push("ybWhen "+o.ybWhen);
  if(!trip&&o.ybWhen!==undefined) err.push("ybWhen outside Triple");
  for(s=0;s<G.n;s++){
    if(trip){ allFull=checkSeatT(G,s,err)&&allFull; continue; }
    var cd=G.card[s], up=0, tot=0, nf=0, id, ids=Object.keys(cd);
    if(ids.length!==sp.order.length) err.push("card "+s+" has "+ids.length+" boxes");
    sp.order.forEach(function(bid){
      var v=cd[bid]; if(v===undefined){ err.push("card "+s+" lacks "+bid); return; }
      if(v===null){ allFull=false; return; }
      nf++; tot+=v;
      if(!validScore(o.version,bid,v)) err.push("seat "+s+" "+bid+" = "+v+" is not a score of that box");
      if(isUpper(bid)) up+=v;
    });
    if(G.up[s]!==up) err.push("seat "+s+" upper "+G.up[s]+" vs "+up);
    var wantUb=up>=UPPER_AT?ubValue(o):0;
    if(G.ub[s]!==wantUb) err.push("seat "+s+" upper bonus "+G.ub[s]+" vs "+wantUb);
    if(G.yb[s]<0||G.yb[s]!==Math.floor(G.yb[s])) err.push("seat "+s+" bonuses "+G.yb[s]);
    if(G.yb[s]>0&&!(o.version==="yahtzee"&&o.yBonus&&cd.yahtzee===50)) err.push("seat "+s+" has Yahtzee bonuses without a 50 in the Yahtzee box");
    if(G.tot[s]!==tot+G.ub[s]+G.yb[s]*YB) err.push("seat "+s+" total "+G.tot[s]+" vs "+(tot+G.ub[s]+G.yb[s]*YB));
    var pst=G.players[s].st; if(pst.turns!==nf) err.push("seat "+s+" turns "+pst.turns+" vs boxes "+nf);
    if(!G.over){
      var want=pos(G,s)<pos(G,G.turn)?G.round:G.round-1;
      if(nf!==want) err.push("seat "+s+" has "+nf+" boxes, wanted "+want+" in round "+G.round);
    } else if(nf!==G.R) err.push("seat "+s+" has "+nf+" boxes at the end");
  }
  if(G.over){
    if(G.ph!=="over") err.push("over but phase "+G.ph);
    if(G.rolled!==0) err.push("rolled after the end");
    if(!G.winners.length||G.winners.indexOf(G.winner)<0) err.push("over without a winner");
    var mx=Math.max.apply(null,G.tot); G.winners.forEach(function(w){ if(G.tot[w]!==mx) err.push("winner "+w+" is not top"); });
    for(s=0;s<G.n;s++) if(G.tot[s]===mx&&G.winners.indexOf(s)<0) err.push("seat "+s+" ties the top but is not a winner");
    if(G.round!==G.R+1) err.push("round at the end "+G.round);
  } else {
    if(G.ph!=="play") err.push("phase "+G.ph);
    if(!seatOk(G,G.turn)) err.push("bad turn");
    else if(!err.length&&!legal(G,G.turn).length) err.push("the turn rests on seat "+G.turn+" who has no move");
    if(G.round>G.R) err.push("past the last round but not over");
  }
  for(s=0;s<G.n;s++){ var p=G.players[s]; if(!p||typeof p.name!=="string") err.push("player "+s); }
  if(G.nolog!==true&&G.log.length>60) err.push("log too long");
  return err;
}
/* Triple: one seat's three columns (returns true when every box is filled) */
function checkSeatT(G,s,err){
  var o=G.o, sp=SPEC[TRIPLE], cs=G.card[s], col, nf=0, full=true, sumUp=0, sumUb=0, sumYb=0, sumTot=0, y50=0, yF=0, st=G.players[s]&&G.players[s].st;
  if(!Array.isArray(cs)||cs.length!==NCOLS){ err.push("seat "+s+" card is not three columns"); return false; }
  [G.colUp[s],G.colUb[s],G.colYb[s],G.colTot[s]].forEach(function(a,i){ if(!Array.isArray(a)||a.length!==NCOLS) err.push("seat "+s+" column list "+i+" has the wrong length"); });
  if(err.length) return false;
  for(col=0;col<NCOLS;col++){
    var cd=cs[col], up=0, tot=0, ids=cd&&typeof cd==="object"?Object.keys(cd):[];
    if(ids.length!==sp.order.length) err.push("seat "+s+" column "+col+" has "+ids.length+" boxes");
    sp.order.forEach(function(bid){
      var v=cd[bid]; if(v===undefined){ err.push("seat "+s+" column "+col+" lacks "+bid); return; }
      if(v===null){ full=false; return; }
      nf++; tot+=v;
      if(!validScore(o.version,bid,v)) err.push("seat "+s+" column "+col+" "+bid+" = "+v+" is not a score of that box");
      if(isUpper(bid)) up+=v;
    });
    if(cd.yahtzee!==null&&cd.yahtzee!==undefined){ yF++; if(cd.yahtzee===50) y50++; }
    if(G.colUp[s][col]!==up) err.push("seat "+s+" column "+col+" upper "+G.colUp[s][col]+" vs "+up);
    var wantUb=up>=UPPER_AT?ubValue(o):0;
    if(G.colUb[s][col]!==wantUb) err.push("seat "+s+" column "+col+" upper bonus "+G.colUb[s][col]+" vs "+wantUb);
    var yb=G.colYb[s][col]; if(yb<0||yb!==Math.floor(yb)) err.push("seat "+s+" column "+col+" bonuses "+yb);
    if(G.colTot[s][col]!==tot+G.colUb[s][col]+yb*YB) err.push("seat "+s+" column "+col+" total "+G.colTot[s][col]+" vs "+(tot+G.colUb[s][col]+yb*YB));
    sumUp+=G.colUp[s][col]; sumUb+=G.colUb[s][col]; sumYb+=yb; sumTot+=G.colTot[s][col];
  }
  if(G.up[s]!==sumUp) err.push("seat "+s+" upper "+G.up[s]+" vs the columns "+sumUp);
  if(G.ub[s]!==sumUb) err.push("seat "+s+" upper bonus "+G.ub[s]+" vs the columns "+sumUb);
  if(G.yb[s]!==sumYb) err.push("seat "+s+" bonuses "+G.yb[s]+" vs the columns "+sumYb);
  if(G.tot[s]!==sumTot) err.push("seat "+s+" total "+G.tot[s]+" vs the columns "+sumTot);
  if(sumYb>0){
    if(!o.yBonus) err.push("seat "+s+" has Yahtzee bonuses with the bonus off");
    else if(yF!==NCOLS||!(o.ybWhen==="any"?y50>=1:y50===NCOLS)) err.push("seat "+s+" has Yahtzee bonuses without the Yahtzee boxes that earn them");
    if(sumYb>nf-NCOLS) err.push("seat "+s+" has "+sumYb+" bonuses with only "+nf+" boxes filled");
  }
  if(st&&st.turns!==nf) err.push("seat "+s+" turns "+st.turns+" vs boxes "+nf);
  if(!G.over){
    var want=pos(G,s)<pos(G,G.turn)?G.round:G.round-1;
    if(nf!==want) err.push("seat "+s+" has "+nf+" boxes, wanted "+want+" in round "+G.round);
  } else if(nf!==G.R) err.push("seat "+s+" has "+nf+" boxes at the end");
  return full;
}
/* every score a box can hold in the Version (normal and Joker scoring), for check() */
var VALID={};
function validScore(version,id,v){
  var key=version+"|"+id, set=VALID[key];
  if(!set){
    set={}; var a, b, c, d, e, dice;
    for(a=1;a<=6;a++) for(b=1;b<=6;b++) for(c=1;c<=6;c++) for(d=1;d<=6;d++) for(e=1;e<=6;e++){ dice=[a,b,c,d,e]; set[scoreRaw(version,id,dice)]=1; }
    if((version==="yahtzee"||version===TRIPLE)&&JOKER_PTS[id]!==undefined) set[JOKER_PTS[id]]=1;
    VALID[key]=set;
  }
  return typeof v==="number"&&set[v]===1;
}

/* ---------------- tests only ----------------
   _rig(G, {dice:[..], rolled, turn, round, first, card:{seat:{box:score}}, yb:{seat:n}, rs}) sets the table: the named boxes are filled (the rest of a seat's card is open unless
   cardOnly is false), totals / the upper sum / the bonus are recomputed, and the round / turn are set as given (or kept). */
function rig(G,r){
  var s, k;
  if(r.first!=null) G.first=r.first;
  var trip=isTriple(G), col;
  if(r.card){
    for(s in r.card){
      s=+s;
      if(trip){          // Triple: card:{seat:[col0 boxes, col1 boxes, col2 boxes]} (or {0:..,1:..}); a plain box object means column 0 only
        var sp0=r.card[s], byCol=(Array.isArray(sp0)||(sp0&&("0" in sp0||"1" in sp0||"2" in sp0)))?sp0:{0:sp0};
        for(col=0;col<NCOLS;col++){ var cdt=G.card[s][col]; for(k in cdt) cdt[k]=null; if(byCol[col]) for(k in byCol[col]) cdt[k]=byCol[col][k]; }
      } else { var cd=G.card[s]; for(k in cd) cd[k]=null; for(k in r.card[s]) cd[k]=r.card[s][k]; }
    }
  }
  if(r.yb) for(s in r.yb){ if(trip){ var yv=r.yb[s]; G.colYb[+s]=Array.isArray(yv)?[yv[0]||0,yv[1]||0,yv[2]||0]:[+yv||0,0,0]; } else G.yb[+s]=r.yb[s]; }
  var sp=spec(G);
  for(s=0;s<G.n;s++){
    var up=0, tot=0, nf=0;
    if(trip){
      var gu=0, gb=0, gy=0, gt=0;
      for(col=0;col<NCOLS;col++){
        var cu=0, ct=0;
        sp.order.forEach(function(id){ var v=G.card[s][col][id]; if(v!==null){ nf++; ct+=v; if(isUpper(id)) cu+=v; } });
        G.colUp[s][col]=cu; G.colUb[s][col]=cu>=UPPER_AT?ubValue(G.o):0; G.colTot[s][col]=ct+G.colUb[s][col]+G.colYb[s][col]*YB;
        gu+=cu; gb+=G.colUb[s][col]; gy+=G.colYb[s][col]; gt+=G.colTot[s][col];
      }
      G.up[s]=gu; G.ub[s]=gb; G.yb[s]=gy; G.tot[s]=gt; G.players[s].st.turns=nf;
      continue;
    }
    sp.order.forEach(function(id){ var v=G.card[s][id]; if(v!==null){ nf++; tot+=v; if(isUpper(id)) up+=v; } });
    G.up[s]=up; G.ub[s]=up>=UPPER_AT?ubValue(G.o):0; G.tot[s]=tot+G.ub[s]+G.yb[s]*YB; G.players[s].st.turns=nf;
  }
  if(r.turn!=null) G.turn=r.turn;
  if(r.round!=null) G.round=r.round;
  else { var mn=99, mx=0; for(s=0;s<G.n;s++){ var f=filled(G,s); if(f<mn) mn=f; if(f>mx) mx=f; } G.round=Math.min(G.R+1,mx>mn?mx:mx+1); }
  if(r.dice){ G.dice=r.dice.slice(); G.rolled=r.rolled!=null?r.rolled:1; }
  else if(r.rolled!=null){ G.rolled=r.rolled; if(!r.rolled) for(k=0;k<G.nd;k++) G.dice[k]=0; }
  if(r.rs!=null) G.rs=r.rs>>>0;
  G.over=false; G.ph="play"; G.winner=-1; G.winners=[]; G.why="";
  return G;
}

/* the facts the page needs about a Version (cols = 1 for yahtzee / yatzy, 3 for triple) */
var MAXSCORE={yahtzee:1575,yatzy:374,triple:4725};      // yahtzee 375 + 12 x 100; yatzy 374; triple 3 x 375 + 36 x 100 (39 Yahtzees: the first three fill the Yahtzee boxes, 36 are extra)
function versionInfo(id){
  var v=versionOf(id)||VERSIONS[0], sp=SPEC[v.id], cols=sp.cols||1, ids=sp.order.slice(), c, columns=[], mult=[];
  for(c=0;c<cols;c++){ columns.push({col:c,name:cols>1?"Column "+(c+1):"Card",boxIds:ids.slice()}); mult.push(1); }
  return {id:v.id,name:v.name,cols:cols,rounds:sp.rounds,dice:sp.dice,boxesPerColumn:ids.length,boxes:ids.length*cols,boxIds:ids,
    upperIds:ids.filter(isUpper),lowerIds:ids.filter(function(x){ return !isUpper(x); }),columns:columns,multipliers:mult,ub:sp.ub,ubAt:UPPER_AT,
    yb:(v.id==="yatzy")?0:YB,extraYahtzee:v.id==="triple"?"all three Yahtzee boxes filled":v.id==="yahtzee"?"the Yahtzee box filled":"none",maxScore:MAXSCORE[v.id]};
}
YZ.Engine={soloWords:soloWords,VER:VER,MINP:MINP,MAXP:MAXP,UPPER_AT:UPPER_AT,YB:YB,SPEC:SPEC,NAMES:NAMES,FACE:FACE,UPPER:UPPER,JOKER_PTS:JOKER_PTS,
  VERSIONS:VERSIONS,HOUSE:HOUSE,HDESC:HDESC,houseFor:houseFor,houseRows:houseRows,houseDesc:houseDesc,versionInfo:versionInfo,TRIPLE:TRIPLE,NCOLS:NCOLS,
  defaultOpts:defaultOpts,mergeOpts:mergeOpts,versionOf:versionOf,versionOpts:versionOpts,normalize:normalize,maxPlayers:maxPlayers,describe:describe,ubValue:ubValue,
  categories:categories,catIds:catIds,isUpper:isUpper,score:scoreRaw,counts:counts,
  newGame:newGame,legal:legal,apply:apply,need:needList,turnOf:turnOf,defaultMove:defaultMove,firstPlayer:firstPlayer,standings:standings,snapshot:snapshot,check:check,
  options:options,potential:potential,jokerInfo:jokerInfo,keepSets:keepSets,sigOf:sigOf,isLegalMove:isLegalMove,openIds:openIds,openCells:openCells,cardsOf:cardsOf,filled:filled,lowerSum:lowerSum,clone:clone,
  _rig:rig,_rnd:rnd,_die:die};
if(typeof module!=="undefined"&&module.exports) module.exports=YZ.Engine;
/* browsers: bring in the brain right after this file (the page and the Party pages all load engine.js); a failed load = computers still play (defaultMove) */
if(typeof document!=="undefined"&&document.currentScript&&document.currentScript.src){
  YZ.brainSrc=document.currentScript.src.replace(/engine\.js(\?.*)?$/,"brain.js$1");     // brain.js loads table.js (the Expert table) from the same folder, on demand
  if(document.readyState==="loading"&&!YZ.Brain){ try{ document.write('<script src="'+YZ.brainSrc+'"><\/script>'); }catch(e){} }
}
})(typeof window!=="undefined"?window:globalThis);
