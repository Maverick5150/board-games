/* Trouble's RULES, in one file for both pages: the single-device game (trouble/index.html) and Party Mode (firestick/index.html, playTrouble).
   The two Versions, the three rule rows, rulesFor / versionName, who goes first, the extra pop after a 6, what a 1 does under "A 1 helps the others",
   and the words both pages use for those moments. Nothing here touches a board, a page or a clock, so the two sides cannot drift apart again.
   Plain ES5 (the Fire TV WebView is old). Loaded as window.TroubleRules; node can require() it too (the unit test does). The engine itself
   (legal moves, bumping, the board art) is still written on each page; only the RULES live here. */
(function(g){
"use strict";

// the rules of a game = a Version plus the changes made on the lobby / setup page. first: "highest" | "youngest"; oneExtra, roll1: booleans
var VERSIONS=[
  {id:"classic",name:"Classic",tag:"The long-time rules",desc:"The Trouble most of us grew up with: everyone pops once and the highest pop goes first, and every 6 pops again with no limit.",base:{first:"highest",oneExtra:false,roll1:false}},
  {id:"hasbro2022",name:"Hasbro 2022",tag:"Rules sheet F8254",desc:"The current Hasbro sheet: the youngest player goes first, a 6 earns only one extra pop per turn, and a 1 lets every other player bring a peg out.",base:{first:"youngest",oneExtra:true,roll1:true}}
];
// the three switches; get/set read and write one rule of a rules object as the switch's on/off
var ROWS=[
  {k:"first",title:"Youngest player goes first",on:"The youngest player takes the Player 1 seat and goes first; no first pop.",off:"Everyone pops once and the highest pop goes first. Ties pop again.",get:function(o){ return o.first==="youngest"; },set:function(o,v){ o.first=v?"youngest":"highest"; }},
  {k:"oneExtra",title:"One extra pop per turn",on:"A 6 pops again once; a 6 on that extra pop ends the turn after its move.",off:"Every 6 pops again. There is no limit on sixes in a row.",get:function(o){ return !!o.oneExtra; },set:function(o,v){ o.oneExtra=!!v; }},
  {k:"roll1",title:"A 1 helps the others",on:"A 1 cannot move. Every other player brings a peg from home onto their start space.",off:"A 1 moves a peg one space like any other pop.",get:function(o){ return !!o.roll1; },set:function(o,v){ o.roll1=!!v; }}
];

function versionOf(id){ for(var i=0;i<VERSIONS.length;i++) if(VERSIONS[i].id===id) return VERSIONS[i]; return VERSIONS[0]; }
function copy(o){ var r={}; for(var k in o) r[k]=o[k]; return r; }
// the rules of a running game: the Version's base, then the changes. Only the known rules are read; a "first" given as true / false (a lobby switch) means youngest / highest
function rulesFor(id,over){
  var o=copy(versionOf(id).base); over=over||{};
  Object.keys(over).forEach(function(k){ if(!(k in o)) return; var v=over[k]; if(k==="first"&&typeof v==="boolean") v=v?"youngest":"highest"; o[k]=v; });
  return o;
}
// the rules a game plays that differ from its Version (what a setup page keeps as its changes)
function overFor(id,rules){ var b=versionOf(id).base, over={}; Object.keys(b).forEach(function(k){ if(rules[k]!==b[k]) over[k]=rules[k]; }); return over; }
function changedCount(id,rules){ return Object.keys(overFor(id,rules)).length; }
function isCustom(id,rules){ return changedCount(id,rules)>0; }
// the Version as the record book and the lobby write it: "Classic", "Hasbro 2022", plus " · custom rules" when a rule differs from the Version
function versionName(id,rules){ var v=versionOf(id); return v.name+(isCustom(id,rules)?" · custom rules":""); }

// ---- who goes first ----
// a roll-off: everyone pops once, the highest pop goes first, the players tied for it pop again. rnd gives a number in [0,1)
function rollOff(cols,rnd){
  rnd=rnd||Math.random; var tied=cols.slice(), rounds=[];
  while(tied.length>1){
    var r=tied.map(function(c){ return [c,1+Math.floor(rnd()*6)]; }), hi=Math.max.apply(null,r.map(function(x){ return x[1]; }));
    rounds.push(r);
    tied=r.filter(function(x){ return x[1]===hi; }).map(function(x){ return x[0]; });
  }
  return {first:tied[0],rounds:rounds};
}
// the rule's answer: Hasbro 2022's youngest player is Player 1's seat (the first player of the setup page; in Party Mode the first phone in the room) - nobody pops for it;
// otherwise a roll-off. player1 = that seat's colour. Returns {kind:"youngest"|"pop", first, turn (an index into players), rounds}
function whoFirst(rules,players,player1,rnd){
  if(rules&&rules.first==="youngest"){ var i=Math.max(0,players.indexOf(player1)); return {kind:"youngest",first:players[i],turn:i,rounds:[]}; }
  var ro=rollOff(players,rnd); return {kind:"pop",first:ro.first,turn:players.indexOf(ro.first),rounds:ro.rounds};
}

// ---- the extra pop after a 6 ----
// does this 6 earn another pop? Classic: every 6, no limit. One extra pop per turn: only the first 6 of the turn (sixStreak = the 6s popped in a row this turn, this one included)
function sixAgain(rules,die,sixStreak){ return die===6&&!(rules&&rules.oneExtra&&sixStreak>1); }

// ---- "A 1 helps the others" ----
function helpsOthers(rules,die){ return !!(rules&&rules.roll1)&&die===1; }
// the 1 is popped by `color` and cannot move: every other player (in play order) with a peg at home brings one onto their start space; a peg of their own already on it blocks that player,
// anybody else's peg there is bumped home. pegs = {colour: [d|null x4]} (changed in place); occupantAt(colour, 0) = {color, peg} on that colour's start space, or null.
// Returns {out: the colours that brought a peg out, bumped: [{color, peg} sent home]}
function helpOne(players,pegs,color,occupantAt){
  var out=[], bumped=[];
  for(var i=0;i<players.length;i++){
    var c=players[i]; if(c===color) continue;
    var k=pegs[c].indexOf(null); if(k<0) continue;
    var occ=occupantAt(c,0); if(occ&&occ.color===c) continue;
    if(occ){ pegs[occ.color][occ.peg]=null; bumped.push({color:occ.color,peg:occ.peg}); }
    pegs[c][k]=0; out.push(c);
  }
  return {out:out,bumped:bumped};
}

// ---- the words ----
// Both pages say these moments the same way. `em` wraps the part a page makes bold (the solo status line); names go in already escaped for the page that shows them.
function plain(t){ return t; }
var say={
  rollAgain:function(name,human,em){ em=em||plain; return human?"Rolled a 6 — "+em("roll again!"):name+" rolls again…"; },
  noMoves:function(die,em){ em=em||plain; return "Rolled "+em(die)+" — no moves"; },
  // a 1 under "A 1 helps the others": names = who brings a peg out; who = the popper, for the others' screens ("Ann rolled 1 ..."); without it "Rolled 1 ..."
  one:function(names,em,who){ em=em||plain; return (who?who+" rolled ":"Rolled ")+em(1)+" — no move"+(names.length?"; "+names.join(", ")+(names.length===1?" brings":" bring")+" a peg out":"; nobody can bring a peg out"); },
  // the line under a move choice about the extra pop ("" = nothing to add)
  extraPop:function(rules,die,sixStreak){ return sixAgain(rules,die,sixStreak)?"A 6 pops again after this move.":die===6?"That was your extra pop: the turn ends after this move.":""; },
  // no legal move on the extra pop (the turn ends): said after "Rolled 6 - no moves"
  extraLost:function(){ return "That was your extra pop: the turn ends."; },
  first:function(name,em){ em=em||plain; return em(name+" goes first")+" — the youngest player"; }
};

var API={VERSIONS:VERSIONS,ROWS:ROWS,RULEROWS:ROWS,versionOf:versionOf,rulesFor:rulesFor,overFor:overFor,changedCount:changedCount,isCustom:isCustom,versionName:versionName,
  rollOff:rollOff,whoFirst:whoFirst,sixAgain:sixAgain,helpsOthers:helpsOthers,helpOne:helpOne,say:say};
g.TroubleRules=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
