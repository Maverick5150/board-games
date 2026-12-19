/* GUESS WHO (a yes/no character deduction game) - pure rules engine (no DOM). Node: module.exports = GuessWho.Engine; browser: window.GuessWho.Engine.
   Rules: BG_audit/games/guesswho/RULES.md (researched 2026-12-18; source keys HB96 HB18 WIK NIC are listed there). The game idea is old and not protected, but "Guess Who?" is a
   Hasbro trademark and its 24 faces and names are Hasbro's: this engine uses an ORIGINAL cast of 24 invented characters (a FIXED roster, below); the UI says "Guess Who";
   the page must not copy a manufacturer's art, name styling or text.
   Versions (both documented completely in RULES.md):
     classic       24 faces, each player has one secret face (dealt from the seed, two different faces); players take turns; on a turn you EITHER ask one yes/no question from
                   the menu (the ENGINE answers truthfully for the opponent's secret: nobody can lie or mis-answer) and then flip down faces, OR guess the opponent's secret; a
                   right guess wins, a WRONG guess LOSES. [Hasbro 1996 and 2018 sheets]
     championship  the same game repeated: every game won is a point, the first to win five (House 3 or 7) is the champion [Hasbro sheets: Championship Play].
   House rows (default = the Hasbro rule): first (the players decide / the youngest / alternate / the loser / a coin toss), pick (dealt / chosen by the player), cast (24 / 20 / 16
   faces), ask (the menu / any two menu questions joined by and / or), wrong (a wrong guess loses / loses a turn), limit (questions per player), flips (you flip / the engine flips),
   gender (any time / not before your third turn [HB18]), target (games to win the series).
   State G is plain JSON (saves + Party); G.v is the save-shape version; G.sd is the seed given to newGame; the RNG state is G.rs (mulberry32): it draws the coin toss and the dealt
   secrets, nothing else is random.
   THE ROSTER: ROSTER[id] (id 0..23, alphabetical by name) = {id, name, gender, hair, style, eyes, glasses, hat, beard, moustache, rosy, earrings, bignose, freckles, skin, face}; ATTRS is
   the vocabulary (attribute -> values, which are askable). BOARDS[24|20|16] = the face ids of a cast; CASTMASK[n] = the same as a 24-bit mask (bit i = face i).
   QUESTIONS[k] = {k, attr, val, text, clause, mask}: the 21 menu questions; mask = the faces that answer yes (24 bits). A question a move carries is {attr, val} (val is a string, or true
   for a yes/no attribute) or, with House ask:"pair", {op:"and"|"or", a:{attr,val}, b:{attr,val}} (two different menu questions).
   G.cast = the face ids of this game; G.sec[s] = seat s's secret (-1 before it exists); G.pk[s] = 1 once seat s has picked (pick:"choose"); G.qlog = [{s, q, ans, n, m}] the PUBLIC
   questions and answers of this game (m = the yes-mask, n = that seat's question number); G.gl = [{s, id, ok}] the guesses; G.fl[s] = the faces seat s has flipped down (PRIVATE
   bookkeeping, ascending ids); G.wg[s] = faces seat s guessed wrongly (public); G.skip[s] = 1 when seat s loses its next turn (wrong: skip); G.qn[s], G.tn[s] = questions / turns
   this game; G.ph = "pick" | "ask" | "flip" | "over"; G.cur = the seat that acts (G.first before the first question); G.tot = games won (championship), G.gn = game number,
   G.hist = the finished games [{n, winner, why, secrets, asked, first}].
   Moves (apply(G, m) -> {ok, msg, ev}; anything odd, stray fields included, is refused and changes nothing):
     {t:"pick", s, id}      pick:"choose": your secret (both seats at once, in secret)
     {t:"ask", s, q}        ask one question; the answer comes back in the event; with flips:"hand" the same seat then flips, with "auto" the turn is over
     {t:"flip", s, ids}     after an answer (flips:"hand"): the faces you turn down (any faces you have not flipped, possibly none: validated against nothing, as in the physical game); ends the turn
     {t:"guess", s, id}     instead of asking: name the opponent's secret
   Events (in order, for a page or a Party TV to animate): picked {s}, asked {s,q,ans,n,text}, flipped {s,ids,auto?}, guessed {s,id,ok}, skip {s} (that seat misses its turn),
   turn {s,ph:"pick"|"ask"|"flip"}, game {n,winner,why,secrets,tot} (championship: a game of the series ended, both secrets are shown), newgame {n,first}, over {winner,why,secrets,tot}.
   The last event of a running game is {e:"turn"}; a finished game ends with exactly one {e:"over"}.
   Hidden information: snapshot(G, seat) shows that seat its own secret and its own flips; for the other seat only the public log (questions, answers, guesses, the faces it guessed wrongly)
   and what that log implies (the candidate lists, which anybody can compute); the other seat's secret and flips never leave the engine until the game is over (the TV, seat -1, sees no
   secret). G.sec, G.fl and G.rs never appear in a snapshot.
   Party: need(G) / turnOf(G) say who acts (both seats while secrets are chosen); a quiet seat plays defaultMove(G, s) (a sound greedy question, a guess when one face is left; hard /
   expert seats ask the Brain when brain.js is loaded); everything needed to resume a game is in G (JSON.stringify(G) and back continues identically). */
(function(g){
"use strict";
var GW=g.GuessWho=g.GuessWho||{};
var VER=1, MINP=2, MAXP=2;
var FIRSTS=["seat0","youngest","alternate","loser","random"], PICKS=["deal","choose"], CASTS=[24,20,16], ASKS=["menu","pair"], WRONGS=["lose","skip"], LIMITS=[0,10,15,20], FLIPS=["hand","auto"], GENDERS=["any","third"], TARGETS=[3,5,7];
var WHYS=["","guess","wrong","series"];
function hasOwn(o,k){ return Object.prototype.hasOwnProperty.call(o,k); }
function intIn(x,lo,hi){ return typeof x==="number"&&x===Math.floor(x)&&x>=lo&&x<=hi&&!(x===0&&1/x<0); }
function seatOk(s){ return s===0||s===1?!(s===0&&1/s<0):false; }

/* ---------------- the cast: ORIGINAL characters (invented names and attribute combinations); a fixed table ---------------- */
var ATTRS={
  gender:{values:["female","male"],ask:["female"]},
  hair:{values:["black","brown","blonde","red","white","bald"],ask:["black","brown","blonde","red","white","bald"]},
  style:{values:["short","long","curly","none"],ask:["short","long","curly"]},
  eyes:{values:["brown","blue","green"],ask:["brown","blue","green"]},
  glasses:{values:[true,false],ask:[true],bool:true},
  hat:{values:[true,false],ask:[true],bool:true},
  beard:{values:[true,false],ask:[true],bool:true},
  moustache:{values:[true,false],ask:[true],bool:true},
  rosy:{values:[true,false],ask:[true],bool:true},
  earrings:{values:[true,false],ask:[true],bool:true},
  bignose:{values:[true,false],ask:[true],bool:true},
  freckles:{values:[true,false],ask:[true],bool:true},
  skin:{values:["pale","tan","brown","dark"],ask:[]},
  face:{values:["round","oval","square"],ask:[]}
};
var ATTR_ORDER=["gender","hair","style","eyes","glasses","hat","beard","moustache","rosy","earrings","bignose","freckles","skin","face"];
var BOOLS=["glasses","hat","beard","moustache","rosy","earrings","bignose","freckles"];
/* name, gender, hair, style, eyes, accessories (space separated yes-attributes), skin, face */
var ROWS=[
  ["Ada","female","white","curly","brown","glasses","brown","round"],
  ["Bram","male","bald","none","blue","hat moustache bignose","tan","oval"],
  ["Cleo","female","blonde","short","brown","hat rosy bignose","brown","square"],
  ["Dov","male","red","curly","green","freckles","tan","oval"],
  ["Edda","female","black","long","blue","hat earrings","pale","square"],
  ["Finn","male","brown","curly","green","beard earrings","dark","round"],
  ["Greta","female","black","curly","blue","glasses","dark","square"],
  ["Hugo","male","white","short","green","","pale","oval"],
  ["Ines","female","white","long","brown","rosy earrings","brown","square"],
  ["Jonas","male","blonde","long","brown","moustache rosy","pale","square"],
  ["Kira","female","black","short","blue","glasses freckles","pale","round"],
  ["Lars","male","red","long","brown","beard","tan","square"],
  ["Mina","female","brown","short","green","freckles","pale","oval"],
  ["Nils","male","red","curly","brown","","dark","round"],
  ["Orla","female","brown","short","green","glasses rosy","pale","round"],
  ["Pablo","male","bald","none","green","bignose","tan","square"],
  ["Quin","male","black","short","blue","hat beard moustache rosy","dark","oval"],
  ["Rosa","female","black","short","brown","","tan","square"],
  ["Soren","male","brown","long","green","freckles","brown","round"],
  ["Tess","female","brown","short","brown","earrings","brown","round"],
  ["Ulla","female","brown","long","blue","bignose","tan","oval"],
  ["Vik","male","bald","none","blue","glasses","pale","oval"],
  ["Wes","male","blonde","short","blue","beard moustache","brown","oval"],
  ["Yaro","male","blonde","long","brown","hat moustache bignose","pale","round"]
];
var ROSTER=ROWS.map(function(r,i){
  var o={id:i,name:r[0],gender:r[1],hair:r[2],style:r[3],eyes:r[4]}, fl=r[5]?r[5].split(" "):[];
  BOOLS.forEach(function(b){ o[b]=fl.indexOf(b)>=0; });
  o.skin=r[6]; o.face=r[7];
  return Object.freeze(o);
});
Object.freeze(ROSTER);
var NAMES=ROSTER.map(function(c){ return c.name; });
/* the boards: 24 = every face; 20 = the "travel" size [WIK]; 16 = a House quick board (subsets chosen so every askable value keeps 2..(n-3) faces and no two questions coincide) */
var BOARDS={24:[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23],20:[1,2,3,4,5,6,7,8,9,11,12,13,14,16,17,18,19,20,21,22],16:[0,1,2,4,6,7,9,10,11,13,15,16,17,18,19,22]};
var FULL=0xFFFFFF;
function maskOf(ids){ var m=0, i; for(i=0;i<ids.length;i++) m|=1<<ids[i]; return m; }
var CASTMASK={24:maskOf(BOARDS[24]),20:maskOf(BOARDS[20]),16:maskOf(BOARDS[16])};
function pop(x){ x=x-((x>>1)&0x55555555); x=(x&0x33333333)+((x>>2)&0x33333333); x=(x+(x>>4))&0x0f0f0f0f; return Math.imul(x,0x01010101)>>>24; }
function bits(m){ var out=[], i; for(i=0;i<24;i++) if((m>>i)&1) out.push(i); return out; }
function has(m,i){ return ((m>>i)&1)===1; }

/* ---------------- the question menu ---------------- */
var PHRASE={
  hair:function(v){ return v==="bald"?["Is your person bald?","is bald"]:["Does your person have "+v+" hair?","has "+v+" hair"]; },
  style:function(v){ return ["Does your person have "+v+" hair?","has "+v+" hair"]; },
  eyes:function(v){ return ["Does your person have "+v+" eyes?","has "+v+" eyes"]; },
  gender:function(){ return ["Is your person a woman?","is a woman"]; },
  glasses:function(){ return ["Does your person wear glasses?","wears glasses"]; },
  hat:function(){ return ["Does your person wear a hat?","wears a hat"]; },
  beard:function(){ return ["Does your person have a beard?","has a beard"]; },
  moustache:function(){ return ["Does your person have a moustache?","has a moustache"]; },
  rosy:function(){ return ["Does your person have rosy cheeks?","has rosy cheeks"]; },
  earrings:function(){ return ["Does your person wear earrings?","wears earrings"]; },
  bignose:function(){ return ["Does your person have a big nose?","has a big nose"]; },
  freckles:function(){ return ["Does your person have freckles?","has freckles"]; }
};
var QUESTIONS=[];
ATTR_ORDER.forEach(function(a){
  ATTRS[a].ask.forEach(function(v){
    var ph=PHRASE[a](v), m=0, i;
    for(i=0;i<24;i++) if(ROSTER[i][a]===v) m|=1<<i;
    QUESTIONS.push(Object.freeze({k:QUESTIONS.length,attr:a,val:v,text:ph[0],clause:ph[1],mask:m}));
  });
});
Object.freeze(QUESTIONS);
function qIndex(attr,val){ var i, q; for(i=0;i<QUESTIONS.length;i++){ q=QUESTIONS[i]; if(q.attr===attr&&q.val===val) return i; } return -1; }
function plainKeys(x,allowed){
  if(!x||typeof x!=="object"||Array.isArray(x)) return false;
  var key, own, i;
  for(key in x) if(!hasOwn(x,key)||!hasOwn(allowed,key)) return false;
  own=Object.getOwnPropertyNames(x); for(i=0;i<own.length;i++) if(!hasOwn(allowed,own[i])) return false;
  if(Object.getOwnPropertySymbols(x).length) return false;
  return true;
}
function plainList(a,max){
  if(!Array.isArray(a)||a.length>max) return false;
  if(Object.getOwnPropertyNames(a).length!==a.length+1) return false;
  if(Object.getOwnPropertySymbols(a).length) return false;
  for(var i=0;i<a.length;i++) if(!hasOwn(a,i)) return false;
  return true;
}
var KEYS_Q={attr:1,val:1}, KEYS_PAIR={op:1,a:1,b:1};
/* a question as a move carries it -> {ok, key, mask, text, gender, q (a clean copy), kind} or {ok:false, msg}; o = the game's options (pair needs ask:"pair") */
function qParse(o,q){
  var i, a, b, k1, k2;
  if(!q||typeof q!=="object"||Array.isArray(q)) return {ok:false,msg:"No question."};
  if(hasOwn(q,"op")){
    if(!o||o.ask!=="pair") return {ok:false,msg:"Only single questions from the menu are allowed here."};
    if(!plainKeys(q,KEYS_PAIR)||!hasOwn(q,"a")||!hasOwn(q,"b")) return {ok:false,msg:"A combined question needs op, a and b."};
    if(q.op!=="and"&&q.op!=="or") return {ok:false,msg:"A combined question joins with and / or."};
    if(!plainKeys(q.a,KEYS_Q)||!plainKeys(q.b,KEYS_Q)) return {ok:false,msg:"Each part must be {attr, val}."};
    k1=hasOwn(q.a,"attr")&&hasOwn(q.a,"val")?qIndex(q.a.attr,q.a.val):-1; k2=hasOwn(q.b,"attr")&&hasOwn(q.b,"val")?qIndex(q.b.attr,q.b.val):-1;
    if(k1<0||k2<0) return {ok:false,msg:"That question is not on the menu."};
    if(k1===k2) return {ok:false,msg:"A combined question needs two different questions."};
    a=QUESTIONS[k1]; b=QUESTIONS[k2];
    return {ok:true,kind:"pair",key:q.op+"|"+Math.min(k1,k2)+"|"+Math.max(k1,k2),mask:q.op==="and"?(a.mask&b.mask):(a.mask|b.mask),
      text:"Is it true that your person "+a.clause+" "+q.op+" "+b.clause+"?",gender:a.attr==="gender"||b.attr==="gender",
      q:{op:q.op,a:{attr:a.attr,val:a.val},b:{attr:b.attr,val:b.val}}};
  }
  if(!plainKeys(q,KEYS_Q)||!hasOwn(q,"attr")||!hasOwn(q,"val")) return {ok:false,msg:"A question needs exactly attr and val."};
  if(typeof q.attr!=="string"||!hasOwn(ATTRS,q.attr)) return {ok:false,msg:"Unknown attribute."};
  i=qIndex(q.attr,q.val); if(i<0) return {ok:false,msg:"That question is not on the menu."};
  a=QUESTIONS[i];
  return {ok:true,kind:"menu",key:String(i),mask:a.mask,text:a.text,gender:a.attr==="gender",q:{attr:a.attr,val:a.val}};
}
function questionText(q){ var r=qParse({ask:"pair"},q); return r.ok?r.text:""; }
/* does the opponent's secret (a face id) answer yes to this question? */
function answerFor(o,q,secret){ var r=qParse(o,q); if(!r.ok||!intIn(secret,0,23)) return null; return has(r.mask,secret); }

/* ---------------- RNG (mulberry32, state in G.rs) ---------------- */
function rnd(G){ var t=(G.rs=(G.rs+0x6D2B79F5)>>>0); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }
function rint(G,n){ return Math.floor(rnd(G)*n); }
function mix(a,b){ var h=Math.imul((a|0)^0x9e3779b9,0x85ebca6b); h^=h>>>13; h=Math.imul(h^(b|0),0xc2b2ae35); h^=h>>>16; h=Math.imul(h,0x27d4eb2f); h^=h>>>15; return h>>>0; }
function stream(seed){ var a=seed>>>0; return function(){ a=(a+0x6D2B79F5)>>>0; var t=Math.imul(a^(a>>>15),a|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; }

/* ---------------- options / versions ---------------- */
function defaultOpts(){
  return {
    version:"classic",
    first:"seat0",      // seat0 = the players decide (the first seat) | youngest (HB96, HB18) | alternate | loser | random (House)
    youngest:-1,        // the seat of the youngest human when first = "youngest"
    pick:"deal",        // deal = each player takes a random mystery card, two different faces [HB96 HB18] | choose = each player secretly chooses (House)
    cast:24,            // 24 faces [HB96 HB18 WIK] | 20 (the travel size [WIK]) | 16 (House: a quick board)
    ask:"menu",         // menu = the engine's 21 questions | pair = also any two menu questions joined by and / or (House; the physical game lets you word any yes/no question)
    wrong:"lose",       // lose = a wrong guess loses [HB96 HB18] | skip = House: a wrong guess only costs your next turn
    limit:0,            // House: questions per player (0 = no limit); when they are used you may only guess
    flips:"hand",       // hand = you flip your own faces [HB96 HB18] | auto = House: the engine flips what the answer rules out
    gender:"any",       // any | third = no question about male / female before your third turn [HB18 "added challenge"]
    target:5            // championship: games to win the series [HB96 HB18: five] | 3 | 7 (House)
  };
}
function mergeOpts(o){ var d=defaultOpts(), k; for(k in (o||{})) if(o[k]!==undefined&&hasOwn(d,k)&&hasOwn(o,k)) d[k]=o[k]; return d; }
var VERSIONS=[
  {id:"classic",name:"Classic",tag:"24 faces - ask or guess - a wrong guess loses",
    desc:"Each player has one secret face. Take turns: ask one yes or no question about the other player's face (the answer is always true), then flip down the faces it rules out, or, instead of asking, guess who it is. A right guess wins, a wrong guess loses, so be sure.",
    opts:{},lock:["target"]},
  {id:"championship",name:"Championship",tag:"a series - first to win five games",
    desc:"The same game played again and again: one point for every game you win, and the first player to win five games is the champion. The player who did not start the last game starts the next.",
    opts:{},lock:[]}
];
/* [key, label, type, choices, house (1 = tag "House"), versions it applies to (null = all), minimum players, needs (a key that must be on), tag text] */
var HOUSE=[
  ["first","Who starts","choice",[["seat0","Player 1 (the players decide)"],["youngest","The youngest player (Hasbro sheets)"],["alternate","Take turns starting (House)"],["loser","The loser starts (House)"],["random","A coin toss (House)"]],0,null,0,null,"Published, plus House choices"],
  ["pick","Secret faces","choice",[["deal","Dealt at random: two different faces (standard)"],["choose","Each player secretly chooses (House)"]],0,null,0,null,"Published, plus a House choice"],
  ["cast","Faces on the board","choice",[[24,"24 faces (standard)"],[20,"20 faces (the travel size)"],[16,"16 faces (a quick board, House)"]],0,null,0,null,"Published sizes, plus a House size"],
  ["ask","What you may ask","choice",[["menu","The menu of 21 questions (standard here)"],["pair","The menu, or any two questions joined by and / or (House)"]],1,null,0,null,"House"],
  ["wrong","A wrong guess","choice",[["lose","Loses the game (standard)"],["skip","Only costs your next turn (House)"]],1,null,0,null,"House"],
  ["limit","Questions each","choice",[[0,"No limit (standard)"],[10,"10 questions, then you must guess"],[15,"15 questions, then you must guess"],[20,"20 questions, then you must guess"]],1,null,0,null,"House"],
  ["flips","Flipping faces","choice",[["hand","You flip your own faces (standard)"],["auto","The game flips them for you (House)"]],1,null,0,null,"House"],
  ["gender","Male or female question","choice",[["any","Any time (standard)"],["third","Not before your third turn (Hasbro 2018 challenge)"]],0,null,0,null,"Published"],
  ["target","Games to win the series","choice",[[5,"5 games (standard)"],[3,"3 games (House)"],[7,"7 games (House)"]],0,["championship"],0,null,"Published, plus House choices"]
];
var HDESC={
  first:"The sheets say the younger player goes first (2018: the youngest). House: take turns starting, the loser of the last game starts, or a coin toss. The player who asks first has an edge.",
  pick:"Hasbro: shuffle the mystery cards and each player takes one at random. House: each player chooses their own secret face (both may choose the same one).",
  cast:"Hasbro: 24 faces. Travel editions have 20 [Wikipedia]. 16 is a House quick board: the same rules with fewer faces.",
  ask:"In the physical game you may word any yes or no question. Here the questions are a menu of 21 (the answer is worked out by the game, so nobody can answer wrongly). House: you may also join any two of them with and / or.",
  wrong:"Hasbro: if your guess is wrong, you lose. House: a wrong guess only costs your next turn (and that face is out for you).",
  limit:"House, like Twenty Questions: when you have asked your questions you may only guess.",
  flips:"Hasbro: after the answer you flip down the faces you can rule out. You may flip any faces you like, even a wrong one. House: the game flips exactly the faces the answer rules out.",
  gender:"The 2018 Hasbro sheet suggests, for an added challenge, not asking whether the person is male or female until the third turn.",
  target:"Hasbro: slide the score keeper up one point for every game you win; the first to win five games is the champion."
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
function houseRows(version,n,o){ var out=[]; HOUSE.forEach(function(h){ if(houseFor(h,version,n,o)) out.push(h); }); return out; }
function maxPlayers(){ return MAXP; }
/* makes every combination of options legal (locked keys, rules that do not apply to the Version go back to their default) */
function normalize(o,n){
  var v=versionOf(o.version); if(!v){ o.version="classic"; v=VERSIONS[0]; }
  var d=defaultOpts();
  if(FIRSTS.indexOf(o.first)<0) o.first="seat0";
  var y=Math.floor(+o.youngest); o.youngest=(o.first==="youngest"&&y>=0&&y<2)?y:-1;
  if(o.first==="youngest"&&o.youngest<0) o.first="seat0";                 // nobody picked: the first seat (the players decide)
  if(PICKS.indexOf(o.pick)<0) o.pick="deal";
  o.cast=(+o.cast===20)?20:(+o.cast===16)?16:24;
  if(ASKS.indexOf(o.ask)<0) o.ask="menu";
  if(WRONGS.indexOf(o.wrong)<0) o.wrong="lose";
  o.limit=LIMITS.indexOf(+o.limit)>=0?+o.limit:0;
  if(FLIPS.indexOf(o.flips)<0) o.flips="hand";
  if(GENDERS.indexOf(o.gender)<0) o.gender="any";
  o.target=TARGETS.indexOf(+o.target)>=0?+o.target:5;
  (v.lock||[]).forEach(function(key){ o[key]=d[key]; });
  return o;
}
function describe(o){
  var s=(o.version==="championship"?"Championship (first to "+o.target+")":"Classic")+", "+o.cast+" faces";
  if(o.pick==="choose") s+=", chosen secrets";
  if(o.ask==="pair") s+=", combined questions";
  if(o.wrong==="skip") s+=", a wrong guess costs a turn";
  if(o.limit) s+=", "+o.limit+" questions each";
  if(o.flips==="auto") s+=", automatic flips";
  if(o.gender==="third") s+=", no gender question before turn 3";
  return s;
}

/* ---------------- helpers ---------------- */
function newStats(){ return {asked:0,guesses:0,wrong:0,turns:0,flips:0,gw:0,games:0}; }
function log(G,t,k,s){ if(G.nolog) return; G.log.push({t:t,k:k||"",s:s==null?-1:s,n:G.turns}); if(G.log.length>60) G.log.splice(0,G.log.length-60); }
function nm(G,s){ return G.players[s].name; }
function fail(msg){ return {ok:false,msg:msg,ev:[]}; }
function castMask(G){ return CASTMASK[G.o.cast]; }
function needList(G){
  if(G.over) return [];
  if(G.ph==="pick"){ var a=[]; if(!G.pk[0]) a.push(0); if(!G.pk[1]) a.push(1); return a; }
  return [G.cur];
}
function turnOf(G){ var n=needList(G); return n.length?n[0]:-1; }
function clone(G){ var c=JSON.parse(JSON.stringify(G)); c.ai=null; return c; }
/* what the PUBLIC log lets anybody conclude about seat s's opponent's secret: the faces that agree with every answer seat s has been given (and with s's wrong guesses): a 24-bit mask */
function candMask(G,s){
  var m=castMask(G), i, e;
  for(i=0;i<G.qlog.length;i++){ e=G.qlog[i]; if(e.s===s) m&=e.ans?e.m:~e.m; }
  for(i=0;i<G.wg[s].length;i++) m&=~(1<<G.wg[s][i]);
  return m&FULL;
}
function cands(G,s){ return bits(candMask(G,s)); }
function asksLeft(G,s){ return G.o.limit?Math.max(0,G.o.limit-G.qn[s]):-1; }       // -1 = no limit
function genderBlocked(G,s,pq){ return G.o.gender==="third"&&pq.gender&&G.tn[s]<2; }
function asked(G,s,key){ var i; for(i=0;i<G.qlog.length;i++) if(G.qlog[i].s===s&&G.qlog[i].key===key) return true; return false; }

/* ---------------- who starts ---------------- */
function pickFirst(G,o,prev){
  var f=o.first, w=0, rule="decide", rounds=[];
  if(f==="youngest"&&G.players[o.youngest]&&G.players[o.youngest].human){ w=o.youngest; rule="youngest"; }
  else if(f==="alternate"){ w=prev&&(prev.first===0||prev.first===1)?1-prev.first:0; rule="alternate"; }
  else if(f==="loser"){ rule="loser"; if(prev&&(prev.winner===0||prev.winner===1)) w=1-prev.winner; else if(prev&&(prev.first===0||prev.first===1)) w=1-prev.first; }
  else if(f==="random"){ var a=rint(G,2); w=a; rule="random"; rounds=[{who:[0,1],vals:a===0?[2,1]:[1,2],top:2}]; }
  else if(f==="youngest") o.first="seat0";      // the named youngest is not a human here: the players decide
  G.first=w; G.fp={rule:rule,winner:w,rounds:rounds};
}
function firstPlayer(G){
  var f=G.fp||{rule:"decide",winner:0,rounds:[]};
  var why={decide:"The players decide who starts: the first seat goes first, then you take turns.",
    youngest:"The youngest player goes first, then you take turns.",
    alternate:"The player who did not start last game starts, then you take turns.",
    loser:"House rule: the loser of the last game starts, then you take turns.",
    random:"A coin toss decides who starts, then you take turns."}[f.rule]||"";
  return {rule:f.rule,mode:f.rule==="random"?"coin":"none",winner:f.winner,rounds:(f.rounds||[]).map(function(r){ return {who:r.who.slice(),vals:r.vals.slice(),top:r.top}; }),why:why};
}

/* ---------------- a game (and the next game of a series) ---------------- */
/* sets up the per-game state; draws the secrets from the seeded RNG when they are dealt (two different faces) */
function startGame(G){
  var cast=G.cast, n=cast.length;
  G.sec=[-1,-1]; G.pk=[0,0]; G.qlog=[]; G.gl=[]; G.fl=[[],[]]; G.wg=[[],[]]; G.skip=[0,0]; G.qn=[0,0]; G.tn=[0,0]; G.last=null;
  if(G.o.pick==="deal"){
    var a=rint(G,n), b=rint(G,n-1); if(b>=a) b++;
    G.sec=[cast[a],cast[b]]; G.pk=[1,1]; G.ph="ask"; G.cur=G.first;
  } else { G.ph="pick"; G.cur=G.first; }
}
/* newGame(opts, players, seed, prev): players = [{name, human, skill, color}] x 2; prev = {first, winner} of the last game (for the House starters).
   The page passes a seed; without one the clock seeds the game (there is no Math.random in the engine). */
function newGame(opts,players,seed,prev){
  var n=(players||[]).length; if(n!==2) throw new Error("Guess Who is for exactly 2 players.");
  var o=normalize(mergeOpts(opts),n);
  var sd=(seed==null?(Date.now()^0x5bd1e995):seed)>>>0;
  var G={v:VER,id:"guesswho",o:o,n:2,sd:sd,rs:mix(sd,0x47575F31),cast:BOARDS[o.cast].slice(),
    players:players.map(function(p,k){ return {name:String((p&&p.name)||("Player "+(k+1))),human:!!(p&&p.human),skill:(p&&p.skill)||null,color:(p&&p.color!=null)?String(p.color):null,st:newStats()}; }),
    ph:"ask",cur:0,first:0,fp:null,turns:0,ply:0,gn:1,tot:[0,0],hist:[],over:false,winner:-1,why:"",
    sec:[-1,-1],pk:[0,0],qlog:[],gl:[],fl:[[],[]],wg:[[],[]],skip:[0,0],qn:[0,0],tn:[0,0],last:null,log:[]};
  pickFirst(G,o,prev);
  startGame(G);
  log(G,G.fp.rule==="random"?nm(G,G.first)+" wins the toss and starts.":G.fp.rule==="decide"?nm(G,G.first)+" starts.":nm(G,G.first)+" starts ("+G.fp.rule+").","first",G.first);
  return G;
}

/* ---------------- legal moves ---------------- */
/* pick: one {t:"pick",s,id} per face of the board. ask: one {t:"ask",s,q:{attr,val}} per menu question not asked yet (none when the limit is used up or the gender rule bars it),
   plus, with ask:"pair", ONE descriptor {t:"ask",s,free:true,pair:true,ops:["and","or"],from:[{attr,val}..]} = "join two different questions of from" (not an appliable move);
   then one {t:"guess",s,id} per face not yet guessed wrongly by this seat. flip: ONE descriptor {t:"flip",s,free:true,up:[faces not flipped],suggest:[the up faces the answers rule out]}
   = "choose any of up" (not an appliable move; {t:"flip",s,ids:suggest} is). */
function legal(G,s){
  var L=[], i, q, left, k;
  if(!G||G.over||!seatOk(s)) return L;
  if(G.ph==="pick"){
    if(G.pk[s]) return L;
    for(i=0;i<G.cast.length;i++) L.push({t:"pick",s:s,id:G.cast[i]});
    return L;
  }
  if(s!==G.cur) return L;
  if(G.ph==="flip"){
    var up=G.cast.filter(function(id){ return G.fl[s].indexOf(id)<0; }), cm=candMask(G,s);
    return [{t:"flip",s:s,free:true,up:up,suggest:up.filter(function(id){ return !has(cm,id); })}];
  }
  if(G.ph!=="ask") return L;
  left=asksLeft(G,s);
  if(left!==0){
    for(k=0;k<QUESTIONS.length;k++){
      q=QUESTIONS[k];
      if(asked(G,s,String(k))) continue;
      if(G.o.gender==="third"&&q.attr==="gender"&&G.tn[s]<2) continue;
      L.push({t:"ask",s:s,q:{attr:q.attr,val:q.val}});
    }
    if(G.o.ask==="pair") L.push({t:"ask",s:s,free:true,pair:true,ops:["and","or"],from:QUESTIONS.filter(function(x){ return !(G.o.gender==="third"&&x.attr==="gender"&&G.tn[s]<2); }).map(function(x){ return {attr:x.attr,val:x.val}; })});
  }
  for(i=0;i<G.cast.length;i++) if(G.wg[s].indexOf(G.cast[i])<0) L.push({t:"guess",s:s,id:G.cast[i]});
  return L;
}

/* ---------------- the move ---------------- */
var MOVEKEYS={pick:{t:1,s:1,id:1},ask:{t:1,s:1,q:1},flip:{t:1,s:1,ids:1},guess:{t:1,s:1,id:1}};
function secretsOut(G){ return [G.sec[0],G.sec[1]]; }
function endOver(G,ev,winner,why){
  G.over=true; G.ph="over"; G.winner=winner; G.why=why;
  ev.push({e:"over",winner:winner,why:why,secrets:secretsOut(G),tot:G.tot.slice()});
  log(G,nm(G,winner)+(why==="series"?" wins the series "+G.tot[winner]+" to "+G.tot[1-winner]+".":why==="wrong"?" wins: the other guess was wrong.":" wins."),"win",winner);
}
/* a game ended (winner by why = "guess" | "wrong"): classic ends the match; championship scores it and starts the next game or ends the series */
function endGame(G,ev,winner,why){
  var secrets=secretsOut(G);
  G.hist.push({n:G.gn,winner:winner,why:why,secrets:secrets,asked:G.qn.slice(),first:G.first});
  G.players[winner].st.gw++; G.players[0].st.games++; G.players[1].st.games++;
  if(G.o.version!=="championship"){ G.tot[winner]++; endOver(G,ev,winner,why); return; }
  G.tot[winner]++;
  ev.push({e:"game",n:G.gn,winner:winner,why:why,secrets:secrets,tot:G.tot.slice()});
  log(G,nm(G,winner)+" wins game "+G.gn+" ("+G.tot[0]+" - "+G.tot[1]+").","game",winner);
  if(G.tot[winner]>=G.o.target){ endOver(G,ev,winner,"series"); return; }
  G.gn++; G.first=1-G.first; G.fp={rule:"alternate",winner:G.first,rounds:[]};
  startGame(G);
  ev.push({e:"newgame",n:G.gn,first:G.first});
  log(G,"Game "+G.gn+": "+nm(G,G.first)+" starts.","first",G.first);
  ev.push({e:"turn",s:G.cur,ph:G.ph});
}
/* the turn passes to the other seat; a seat that lost its turn (wrong: skip) is passed over */
function endTurn(G,ev){
  var t=1-G.cur, guard=0;
  while(G.skip[t]&&guard<6){ G.skip[t]=0; ev.push({e:"skip",s:t}); log(G,nm(G,t)+" misses a turn.","skip",t); t=1-t; guard++; }
  G.cur=t; G.ph="ask";
  ev.push({e:"turn",s:t,ph:"ask"});
}
function apply(G,m){
  if(!G||typeof G!=="object"||G.v!==VER) return fail("No game.");
  if(G.over) return fail("The game is over.");
  if(!m||typeof m!=="object"||Array.isArray(m)) return fail("No move.");
  var t=m.t;
  if(typeof t!=="string"||!hasOwn(MOVEKEYS,t)) return fail("Unknown move.");
  if(!plainKeys(m,MOVEKEYS[t])) return fail("Unexpected field in the move.");
  var s=m.s; if(!seatOk(s)) return fail("No such player.");
  var ev=[], st=G.players[s].st, i, id, cm;
  if(t==="pick"){
    if(G.ph!=="pick") return fail("The secret faces are already chosen.");
    if(G.pk[s]) return fail("You have already chosen.");
    id=m.id; if(!hasOwn(m,"id")||!intIn(id,0,23)||!has(castMask(G),id)) return fail("That face is not on the board.");
    G.sec[s]=id; G.pk[s]=1; G.ply++;
    ev.push({e:"picked",s:s}); log(G,nm(G,s)+" has chosen a secret face.","picked",s);
    if(G.pk[0]&&G.pk[1]){ G.ph="ask"; G.cur=G.first; ev.push({e:"turn",s:G.cur,ph:"ask"}); log(G,nm(G,G.cur)+" asks first.","turn",G.cur); }
    else ev.push({e:"turn",s:G.pk[0]?1:0,ph:"pick"});
    return {ok:true,ev:ev};
  }
  if(G.ph==="pick") return fail("Both players must choose their secret face first.");
  if(s!==G.cur) return fail("It's "+nm(G,G.cur)+"'s turn.");
  if(t==="flip"){
    if(G.ph!=="flip") return fail("Nothing to flip now.");
    var ids=m.ids; if(!hasOwn(m,"ids")||!plainList(ids,24)) return fail("Flip a list of faces (it may be empty).");
    var seen={}, cmk=castMask(G);
    for(i=0;i<ids.length;i++){
      id=ids[i];
      if(!intIn(id,0,23)||!has(cmk,id)) return fail("That face is not on the board.");
      if(G.fl[s].indexOf(id)>=0) return fail(NAMES[id]+" is already flipped down.");
      if(seen[id]) return fail(NAMES[id]+" is in the list twice.");
      seen[id]=1;
    }
    var add=ids.slice().sort(function(a,b){ return a-b; });
    G.fl[s]=G.fl[s].concat(add).sort(function(a,b){ return a-b; }); st.flips+=add.length; G.ply++;
    ev.push({e:"flipped",s:s,ids:add});
    endTurn(G,ev);
    return {ok:true,ev:ev};
  }
  if(G.ph!=="ask") return fail("Flip your faces first.");
  if(t==="ask"){
    if(!hasOwn(m,"q")) return fail("No question.");
    if(asksLeft(G,s)===0) return fail("You have asked all your questions: guess.");
    var pq=qParse(G.o,m.q); if(!pq.ok) return fail(pq.msg);
    if(genderBlocked(G,s,pq)) return fail("No question about male or female before your third turn.");
    if(asked(G,s,pq.key)) return fail("You have already asked that.");
    var yes=has(pq.mask,G.sec[1-s]);
    G.qn[s]++; G.tn[s]++; G.turns++; G.ply++; st.asked++; st.turns++;
    G.qlog.push({s:s,q:pq.q,ans:yes,n:G.qn[s],m:pq.mask,key:pq.key});
    G.last={s:s,t:"ask",q:pq.q,ans:yes,n:G.qn[s],text:pq.text};
    ev.push({e:"asked",s:s,q:JSON.parse(JSON.stringify(pq.q)),ans:yes,n:G.qn[s],text:pq.text});
    log(G,nm(G,s)+" asks: "+pq.text+" "+(yes?"Yes.":"No."),"ask",s);
    if(G.o.flips==="auto"){
      cm=candMask(G,s); var out=G.cast.filter(function(x){ return !has(cm,x)&&G.fl[s].indexOf(x)<0; });
      G.fl[s]=G.fl[s].concat(out).sort(function(a,b){ return a-b; }); st.flips+=out.length;
      ev.push({e:"flipped",s:s,ids:out,auto:true});
      endTurn(G,ev);
    } else { G.ph="flip"; ev.push({e:"turn",s:s,ph:"flip"}); }
    return {ok:true,ev:ev};
  }
  /* guess */
  id=m.id; if(!hasOwn(m,"id")||!intIn(id,0,23)||!has(castMask(G),id)) return fail("That face is not on the board.");
  if(G.wg[s].indexOf(id)>=0) return fail("You have already guessed "+NAMES[id]+" wrongly.");
  var ok=(id===G.sec[1-s]);
  G.tn[s]++; G.turns++; G.ply++; st.turns++; st.guesses++;
  G.gl.push({s:s,id:id,ok:ok}); G.last={s:s,t:"guess",id:id,ok:ok};
  ev.push({e:"guessed",s:s,id:id,ok:ok});
  log(G,nm(G,s)+" guesses "+NAMES[id]+": "+(ok?"right.":"wrong."),"guess",s);
  if(ok){ endGame(G,ev,s,"guess"); return {ok:true,ev:ev}; }
  st.wrong++;
  if(G.o.wrong==="lose"){ endGame(G,ev,1-s,"wrong"); return {ok:true,ev:ev}; }
  G.wg[s].push(id); G.wg[s].sort(function(a,b){ return a-b; });
  if(G.fl[s].indexOf(id)<0){ G.fl[s].push(id); G.fl[s].sort(function(a,b){ return a-b; }); }
  G.skip[s]=1;
  endTurn(G,ev);
  return {ok:true,ev:ev};
}

/* ---------------- a sound default move (a quiet or away seat, Auto-play) ----------------
   Pick: a seeded face. Ask: the question that splits the faces the answers still allow closest to half (ties by the game's seed); guess when one face is left, when no question is
   left to ask, or when all the questions are used up. Flip: what the answers rule out. Never touches G.rs; reads only what the seat may see. */
function defaultMove(G,s,opt){
  if(s==null) s=turnOf(G);
  if(G.over||!seatOk(s)) return null;
  var p=G.players[s];
  if(!(opt&&opt.plain)&&GW.Brain&&GW.Brain.decide&&p&&(p.skill==="hard"||p.skill==="expert")){
    try{ var bm=GW.Brain.decide(G,s); if(bm&&moveOk(G,bm)) return bm; }catch(e){}
  }
  if(G.ph==="pick"){
    if(G.pk[s]) return null;
    return {t:"pick",s:s,id:G.cast[mix(mix(G.rs>>>0,G.gn*2+s),0x7777)%G.cast.length]};
  }
  if(s!==G.cur) return null;
  var cm=candMask(G,s), ids=bits(cm);
  if(G.ph==="flip"){
    var up=G.cast.filter(function(id){ return G.fl[s].indexOf(id)<0&&!has(cm,id); });
    return {t:"flip",s:s,ids:up};
  }
  if(G.ph!=="ask") return null;
  var tie=mix(mix(G.rs>>>0,G.turns*2+s),0x5151), best=null, bs=1e9, bt=-1, k, q, y, sc, tb;
  if(ids.length>1&&asksLeft(G,s)!==0){
    for(k=0;k<QUESTIONS.length;k++){
      q=QUESTIONS[k];
      if(asked(G,s,String(k))) continue;
      if(G.o.gender==="third"&&q.attr==="gender"&&G.tn[s]<2) continue;
      y=pop(q.mask&cm); if(y===0||y===ids.length) continue;
      sc=Math.abs(2*y-ids.length); tb=mix(tie,k);
      if(sc<bs||(sc===bs&&tb>bt)){ bs=sc; best=q; bt=tb; }
    }
  }
  if(best) return {t:"ask",s:s,q:{attr:best.attr,val:best.val}};
  var pool=ids.length?ids:G.cast.filter(function(id){ return G.wg[s].indexOf(id)<0; });
  return {t:"guess",s:s,id:pool[mix(tie,0x99)%pool.length]};
}
/* would this move be accepted now? (a dry run on a copy; the engine is the one judge of a move) */
function moveOk(G,m){ var C=clone(G); return apply(C,m).ok; }

/* ---------------- standings: winner first (place 1), the other place 2 ---------------- */
function standings(G){
  var rows=G.players.map(function(p,s){
    var st=p.st;
    return {s:s,name:p.name,human:p.human,color:p.color,wins:G.tot[s],left:pop(candMask(G,s)),asked:st.asked,guesses:st.guesses,wrong:st.wrong,turns:st.turns,
      win:G.over&&G.winner===s,place:0};
  });
  rows.sort(function(a,b){
    if(G.over&&a.win!==b.win) return a.win?-1:1;
    if(!G.over){ if(b.wins!==a.wins) return b.wins-a.wins; if(a.left!==b.left) return a.left-b.left; }
    return a.s-b.s;
  });
  rows.forEach(function(r,i){ r.place=i+1; });
  return rows;
}

/* ---------------- snapshot (Party phones; seat -1 = the TV) ---------------- */
function copy(x){ return JSON.parse(JSON.stringify(x)); }
function snapshot(G,seat){
  var me=(seat===0||seat===1)?seat:-1, o=G.o, cm=[candMask(G,0),candMask(G,1)], over=G.over, foe=me>=0?1-me:-1;
  var snap={v:G.v,id:"guesswho",o:copy(o),n:2,me:me,cast:G.cast.slice(),size:G.cast.length,
    players:G.players.map(function(p,i){ return {s:i,name:p.name,human:p.human,color:p.color,skill:p.skill,picked:!!G.pk[i],st:copy(p.st)}; }),
    ph:G.ph,cur:G.cur,firstSeat:G.first,need:needList(G),first:firstPlayer(G),turns:G.turns,ply:G.ply,gn:G.gn,tot:G.tot.slice(),target:o.version==="championship"?o.target:1,
    hist:copy(G.hist),qlog:G.qlog.map(function(e){ return {s:e.s,q:copy(e.q),ans:e.ans,n:e.n,text:questionText(e.q)}; }),glog:copy(G.gl),
    wrong:[G.wg[0].slice(),G.wg[1].slice()],skip:G.skip.slice(),asked:G.qn.slice(),tn:G.tn.slice(),
    left:[pop(cm[0]),pop(cm[1])],
    cand:me>=0?{mine:bits(cm[me]),foe:bits(cm[foe])}:null,
    mine:me>=0?{secret:G.sec[me]>=0?G.sec[me]:null,picked:!!G.pk[me],down:G.fl[me].slice(),up:G.cast.filter(function(id){ return G.fl[me].indexOf(id)<0; }),
      suggest:G.cast.filter(function(id){ return G.fl[me].indexOf(id)<0&&!has(cm[me],id); }),seed:mix(G.sd,0xA11CE+me)>>>16}:null,   // seed: 16 bits of a hash of the seed, for the brain's own stream (mix() is invertible, so the whole hash must never leave: with it a phone could recover G.sd and re-deal both secrets)
    asksLeft:(G.ph==="ask"&&!over)?asksLeft(G,G.cur):-1,
    reveal:over?{secrets:secretsOut(G),down:[G.fl[0].slice(),G.fl[1].slice()]}:null,
    last:G.last?copy(G.last):null,over:over,winner:G.winner,why:G.why,
    standings:standings(G),log:G.log.slice(-8).map(function(e){ return e.t; }),
    legal:me>=0?legal(G,me):[],yourTurn:me>=0&&!over&&needList(G).indexOf(me)>=0};
  return snap;
}

/* ---------------- invariants (tests, fuzz): [] = fine ---------------- */
function check(G){
  var err=[], o=G.o, s, i, cmk, n, e;
  if(G.v!==VER) err.push("save version");
  if(G.n!==2||!G.players||G.players.length!==2||!G.players[0]||!G.players[1]||!G.players[0].st||!G.players[1].st){ err.push("player count"); return err; }
  if(!versionOf(o.version)){ err.push("version"); return err; }
  if(CASTMASK[o.cast]==null){ err.push("cast "+o.cast); return err; }
  cmk=CASTMASK[o.cast]; n=o.cast;
  if(JSON.stringify(G.cast)!==JSON.stringify(BOARDS[o.cast])) err.push("cast ids");
  if(["pick","ask","flip","over"].indexOf(G.ph)<0) err.push("phase "+G.ph);
  if(WHYS.indexOf(G.why)<0) err.push("bad why "+G.why);
  if(G.first!==0&&G.first!==1) err.push("bad first");
  if(G.cur!==0&&G.cur!==1) err.push("bad cur");
  if(!Array.isArray(G.sec)||G.sec.length!==2||!Array.isArray(G.pk)||!Array.isArray(G.fl)||!Array.isArray(G.wg)||!Array.isArray(G.skip)||!Array.isArray(G.qn)||!Array.isArray(G.tn)||!Array.isArray(G.tot)){ err.push("shape"); return err; }
  for(s=0;s<2;s++){
    var sec=G.sec[s];
    if(G.pk[s]!==0&&G.pk[s]!==1) err.push("pk "+s);
    if(G.pk[s]){ if(!intIn(sec,0,23)||!has(cmk,sec)) err.push("secret "+s+" = "+sec); } else if(sec!==-1) err.push("a secret without a pick");
    var f=G.fl[s], j; for(j=0;j<f.length;j++){ if(!intIn(f[j],0,23)||!has(cmk,f[j])) err.push("flip id "+f[j]); if(j&&f[j]<=f[j-1]) err.push("flips not ascending"); }
    var w=G.wg[s]; for(j=0;j<w.length;j++){ if(!intIn(w[j],0,23)||!has(cmk,w[j])) err.push("wrong id "+w[j]); if(j&&w[j]<=w[j-1]) err.push("wrong not ascending"); if(w[j]===G.sec[1-s]) err.push("a wrong guess that is the secret"); if(f.indexOf(w[j])<0) err.push("a wrong guess is not flipped"); }
    if(G.skip[s]!==0&&G.skip[s]!==1) err.push("skip "+s);
    if(G.skip[s]&&G.o.wrong!=="skip") err.push("a skip without the rule");
    var p=G.players[s]; if(!p||typeof p.name!=="string") err.push("player "+s);
  }
  if(G.pk[0]&&G.pk[1]&&o.pick==="deal"&&G.sec[0]===G.sec[1]) err.push("dealt the same face twice");
  var cnt=[0,0], tn=[0,0], gcnt=[0,0], wr=[0,0];
  for(i=0;i<G.qlog.length;i++){
    e=G.qlog[i]; if(e.s!==0&&e.s!==1){ err.push("qlog seat"); continue; }
    var pq=qParse(o,e.q);
    if(!pq.ok){ err.push("qlog question "+pq.msg); continue; }
    if(pq.mask!==e.m||pq.key!==e.key) err.push("qlog mask");
    cnt[e.s]++; if(e.n!==cnt[e.s]) err.push("qlog number");
    if(G.pk[1-e.s]&&e.ans!==has(e.m,G.sec[1-e.s])) err.push("a false answer in the log");
    for(var i2=0;i2<i;i2++) if(G.qlog[i2].s===e.s&&G.qlog[i2].key===e.key) err.push("a repeated question");
    if(o.limit&&cnt[e.s]>o.limit) err.push("past the question limit");
  }
  for(s=0;s<2;s++){ if(cnt[s]!==G.qn[s]) err.push("question count of seat "+s); }
  for(i=0;i<G.gl.length;i++){ gcnt[G.gl[i].s]++; if(!G.gl[i].ok) wr[G.gl[i].s]++; }
  for(s=0;s<2;s++){ tn[s]=G.qn[s]+gcnt[s]; if(tn[s]!==G.tn[s]) err.push("turn count of seat "+s+" "+tn[s]+" vs "+G.tn[s]); }
  if(o.wrong==="skip") for(s=0;s<2;s++) if(wr[s]!==G.wg[s].length) err.push("wrong guesses of seat "+s);
  /* the secret is always among the faces the answers allow (truthful answers) */
  for(s=0;s<2;s++) if(G.pk[1-s]&&!G.over&&!has(candMask(G,s),G.sec[1-s])) err.push("the secret of seat "+(1-s)+" was ruled out");
  /* the aggregates over the series */
  var totHist=[0,0]; G.hist.forEach(function(h){ if(h.winner===0||h.winner===1) totHist[h.winner]++; else err.push("hist winner"); });
  if(totHist[0]!==G.tot[0]||totHist[1]!==G.tot[1]) err.push("tot "+G.tot+" vs hist "+totHist);
  if(G.gn!==(G.over?G.hist.length:G.hist.length+1)) err.push("game number "+G.gn+" with "+G.hist.length+" finished");
  if(o.version==="championship"){ if(Math.max(G.tot[0],G.tot[1])>o.target) err.push("past the target"); if(!G.over&&Math.max(G.tot[0],G.tot[1])>=o.target) err.push("target reached but the series goes on"); }
  else if(G.gn!==1) err.push("a second game in a single game");
  var st0=G.players[0].st, st1=G.players[1].st;
  if(st0.gw+st1.gw!==G.hist.length) err.push("games won "+(st0.gw+st1.gw)+" vs "+G.hist.length);
  if(G.over){
    if(G.ph!=="over") err.push("over but phase "+G.ph);
    if(G.winner!==0&&G.winner!==1) err.push("bad winner "+G.winner);
    else {
      if(G.why==="series"){ if(o.version!=="championship"||G.tot[G.winner]!==o.target) err.push("a series win below the target"); }
      else if(o.version==="championship") err.push("a championship over without the series");
      if(!G.hist.length||G.hist[G.hist.length-1].winner!==G.winner) err.push("the last game's winner is not the winner");
    }
    if(!G.why) err.push("over without a reason");
  } else {
    if(G.ph==="over") err.push("phase over but the game goes on");
    if(G.winner!==-1) err.push("winner in a running game");
    if(G.why!=="") err.push("a reason in a running game");
    if(G.ph==="pick"){ if(o.pick!=="choose") err.push("pick phase without the rule"); if(G.pk[0]&&G.pk[1]) err.push("both picked but the phase is pick"); if(G.qlog.length||G.gl.length) err.push("questions before the picks"); }
    else { if(!G.pk[0]||!G.pk[1]) err.push("playing without both secrets"); if(!legal(G,G.cur).length) err.push("the seat to act has no legal move"); }
    if(G.ph==="flip"){ if(!G.qlog.length||G.qlog[G.qlog.length-1].s!==G.cur) err.push("flip phase without an answer to flip on"); if(o.flips!=="hand") err.push("flip phase with auto flips"); }
  }
  if(G.log.length>60) err.push("log too long");
  if(G.hist.length>13) err.push("hist too long");
  return err;
}

/* ---------------- tests only: put secrets / flips by hand (see rules_test.js) ---------------- */
/* _setSecrets(G, [a, b]): both secrets (both picked); the game continues in the ask phase for G.cur (or x.cur); the question log is cleared */
function _setSecrets(G,sec,x){
  x=x||{};
  G.sec=[sec[0],sec[1]]; G.pk=[1,1]; G.ph="ask"; if(x.cur!=null) G.cur=x.cur;
  G.qlog=[]; G.gl=[]; G.fl=[[],[]]; G.wg=[[],[]]; G.skip=[0,0]; G.qn=[0,0]; G.tn=[0,0];
  return G;
}

GW.Engine={VER:VER,MINP:MINP,MAXP:MAXP,WHYS:WHYS,ROSTER:ROSTER,NAMES:NAMES,ATTRS:ATTRS,ATTR_ORDER:ATTR_ORDER,BOOLS:BOOLS,BOARDS:BOARDS,CASTMASK:CASTMASK,QUESTIONS:QUESTIONS,FULL:FULL,
  VERSIONS:VERSIONS,HOUSE:HOUSE,HDESC:HDESC,houseFor:houseFor,houseRows:houseRows,
  defaultOpts:defaultOpts,mergeOpts:mergeOpts,versionOf:versionOf,versionOpts:versionOpts,normalize:normalize,maxPlayers:maxPlayers,describe:describe,
  newGame:newGame,legal:legal,apply:apply,need:needList,turnOf:turnOf,defaultMove:defaultMove,firstPlayer:firstPlayer,standings:standings,snapshot:snapshot,check:check,
  qParse:qParse,qIndex:qIndex,questionText:questionText,answerFor:answerFor,candMask:candMask,cands:cands,asksLeft:asksLeft,pop:pop,bits:bits,maskOf:maskOf,
  moveOk:moveOk,clone:clone,_setSecrets:_setSecrets,_rnd:rnd,_mix:mix,_stream:stream};
if(typeof module!=="undefined"&&module.exports) module.exports=GW.Engine;
/* browsers: bring in the brain right after this file (the page and the Party pages all load engine.js); a failed load = computers still play (defaultMove) */
if(typeof document!=="undefined"&&document.currentScript&&document.currentScript.src&&document.readyState==="loading"&&!GW.Brain){
  try{ document.write('<script src="'+document.currentScript.src.replace(/engine\.js(\?.*)?$/,"brain.js")+'"><\/script>'); }catch(e){}
}
})(typeof window!=="undefined"?window:globalThis);
