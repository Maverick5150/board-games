/* BATTLESHIP - pure rules engine (no DOM). Node: module.exports = Battleship.Engine; browser: window.Battleship.Engine.
   Rules: BG_audit/games/battleship/RULES.md (researched 2026-12-18; source keys HB90 HB02 WIK DG ABT are listed there). "Battleship" is the name of a
   pencil-and-paper game (Salvo, 1931, Starex; Russian officers before World War I are said to have played it) that Milton Bradley made a pegboard game of in
   1967; the rules are old and not protected. The UI says "Battleship"; ship names are plain generic ones (Carrier 5, Battleship 4, Cruiser 3, Submarine 3,
   Destroyer 2); the page must not copy a manufacturer's art, name styling or text.
   Versions (both documented completely in RULES.md):
     classic  a 10 x 10 grid, five ships (5, 4, 3, 3, 2) hidden by each player, ships in straight lines (horizontal or vertical, never diagonal, never off the
              grid, never on one another; they MAY touch), players take turns to call one shot at the other grid; the answer is miss, hit, or hit-and-sunk (a
              sunk ship is named); the first to sink the whole enemy fleet wins.
     salvo    the same, but every turn you call as many shots as you still have ships afloat (5 at the start), all at once; then the answer to every shot is
              given in order; every ship you lose costs you one shot per salvo (the Hasbro "Salvo" variation).
   House rows (default = the Hasbro rules): who fires first, grid size (10 or 8), fleet (five ships / the four-ship paper game / three ships), ships may touch,
   what the answers say (hit names the ship / only a sinking names it / only hit or miss), a hit gives another shot (classic), shots per salvo (one per ship
   afloat / fixed).
   State G is plain JSON (saves + Party); G.v is the save-shape version; G.sd is the public game id (the seed given to newGame); the RNG state is G.rs
   (mulberry32): it draws the coin toss and the computer's / quiet seat's default fleet; nothing else is random.
   BOARD: size x size cells, cell index i = r * size + c, r = row 0..size-1 (top to bottom, letters A.. on the board), c = column 0..size-1 (numbers 1.. on the board);
   coord(r, c) gives the board name ("D4" = row D, column 4, Hasbro's order).
   G.fleet[s] = seat s's ships once placed (null before): [{id,len,r,c,d:"h"|"v",cells:[i...],hit:[0/1...],hits,sunk}] in fleet order (a ship lies from (r,c) to
   the right for "h" and downward for "v"). G.sg[s] = the shots seat s has fired at the OTHER seat: size*size numbers, 0 not shot, 1 miss, 2 hit.
   G.ph = "place" | "fire" | "over"; G.cur = the seat that fires (G.first before the first shot); G.turns = shot turns played.
   Moves (apply(G, m) -> {ok, msg, ev}; anything odd, stray fields included, is refused and changes nothing):
     {t:"place", s, fleet:[{ship, r, c, dir}, ...]}   the whole fleet in one move (every ship of the fleet exactly once, in any order): inside the grid, no overlap,
                                                      and the no-touch row when it is on. Both seats place at once (before any shot); one placement each.
     {t:"fire", s, r, c}                              classic: call one shot (an unshot cell of the other grid)
     {t:"fire", s, shots:[[r,c], ...]}                salvo: exactly shotsFor(G,s) = min(ships afloat (or the fixed count), unshot cells) DIFFERENT unshot cells
   Events (in order, for a page or a Party TV to animate): placed {s}, salvo {s,n} (salvo: the volley is called), shot {s,r,c,res:"miss"|"hit"|"sunk",ship?}
   (s = the shooter; ship = the ship hit when it is a sinking, or any hit when the rows say hits name the ship), sunk {s,of,ship,cells:[[r,c]..]} (s = the sinker,
   of = the owner; the sunk ship's cells become public; never in "only hit or miss"), again {s} (a hit gives another shot), turn {s,ph} (the seat that acts next:
   ph "place" while a seat still has to place, "fire" otherwise), over {winner,why:"fleet"}. The last event of a running game is {e:"turn"}; a finished game ends
   with exactly one {e:"over"}.
   Hidden information: snapshot(G, seat) shows that seat its own ships (and the damage), and for both grids only the PUBLIC shot results; the other seat's ship
   positions never leave the engine until the game is over (the TV, seat -1, sees no fleet). G.fleet, G.rs never appear in a snapshot.
   Party: need(G) / turnOf(G) say who acts (both seats while ships are being placed); a quiet seat plays defaultMove(G, s) (a random fleet, then a sound
   hunt-and-target shot; hard / expert seats ask the Brain when brain.js is loaded); everything needed to resume a game is in G (JSON.stringify(G) and back
   continues identically). */
(function(g){
"use strict";
var BS=g.Battleship=g.Battleship||{};
var VER=1, MINP=2, MAXP=2;
var FIRSTS=["seat0","random","alternate","loser"], SIZES=[10,8], FLEETS=["classic","four","three"], TOUCHES=["yes","no"], ANNOUNCES=["sunk","named","plain"], VOLLEYS=["ships","fixed"];
var WHYS=["","fleet"];
var SHIPS={
  carrier:{id:"carrier",name:"Carrier",len:5},
  battleship:{id:"battleship",name:"Battleship",len:4},
  cruiser:{id:"cruiser",name:"Cruiser",len:3},
  submarine:{id:"submarine",name:"Submarine",len:3},
  destroyer:{id:"destroyer",name:"Destroyer",len:2}
};
var FLEETSHIPS={
  classic:["carrier","battleship","cruiser","submarine","destroyer"],
  four:["carrier","battleship","cruiser","destroyer"],
  three:["battleship","cruiser","destroyer"]
};
function hasOwn(o,k){ return Object.prototype.hasOwnProperty.call(o,k); }
function intIn(x,lo,hi){ return typeof x==="number"&&x===Math.floor(x)&&x>=lo&&x<=hi&&!(x===0&&1/x<0); }
function seatOk(s){ return s===0||s===1?!(s===0&&1/s<0):false; }

/* ---------------- RNG (mulberry32, state in G.rs) ---------------- */
function rnd(G){ var t=(G.rs=(G.rs+0x6D2B79F5)>>>0); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }
function rint(G,n){ return Math.floor(rnd(G)*n); }
function mix(a,b){ var h=Math.imul((a|0)^0x9e3779b9,0x85ebca6b); h^=h>>>13; h=Math.imul(h^(b|0),0xc2b2ae35); h^=h>>>16; h=Math.imul(h,0x27d4eb2f); h^=h>>>15; return h>>>0; }
/* a stand-alone seeded stream (not G's): used by randomFleet and tests */
function stream(seed){ var a=seed>>>0; return function(){ a=(a+0x6D2B79F5)>>>0; var t=Math.imul(a^(a>>>15),a|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; }

/* ---------------- options / versions ---------------- */
function defaultOpts(){
  return {
    version:"classic",
    first:"seat0",      // seat0 = the players decide (the first seat) [HB90] | random (a coin toss) | alternate | loser (House)
    size:10,            // 10 = the grid of the Hasbro game [HB90 WIK DG] | 8 (House: a smaller, quicker grid; Game Boy edition is 8 x 8 [WIK])
    fleet:"classic",    // classic = Carrier 5, Battleship 4, Cruiser 3, Submarine 3, Destroyer 2 [HB90 HB02 WIK DG] | four = 5, 4, 3, 2 (the paper game Salvo [ABT]) | three = 4, 3, 2 (House)
    touch:"yes",        // yes = ships may touch [HB90 DG: nothing forbids it] | no = no two ships touch, not even at a corner (House: the usual paper-game rule)
    announce:"sunk",    // sunk = a hit says "hit", a sinking names the ship [DG "full game rules"] | named = every hit names the ship [HB90 HB02 WIK] | plain = only hit or miss, a sinking is not announced [WIK variant]
    again:false,        // classic, House: a hit gives another shot
    volley:"ships"      // salvo: ships = one shot for every ship you still have afloat [HB90 HB02] | fixed = as many as the fleet started with, all game [WIK variants]
  };
}
function mergeOpts(o){ var d=defaultOpts(), k; for(k in (o||{})) if(o[k]!==undefined&&hasOwn(d,k)&&hasOwn(o,k)) d[k]=o[k]; return d; }
var VERSIONS=[
  {id:"classic",name:"Classic",tag:"10 x 10 - five ships - one shot a turn",
    desc:"Hide your fleet on your own grid: a Carrier (5 squares), a Battleship (4), a Cruiser (3), a Submarine (3) and a Destroyer (2), each in a straight line. Then take turns to call one shot at a square of your opponent's grid. You are told miss, hit, or hit and sunk (and which ship). The first to sink the whole enemy fleet wins.",
    opts:{},lock:["volley"]},
  {id:"salvo",name:"Salvo",tag:"a volley of shots - one fewer for every ship lost",
    desc:"The same fleets and grids, but on your turn you call as many shots as you have ships still afloat (five at the start), all at once, and then the answer to every shot is given. Every ship you lose costs you one shot in your next volley, so a fleet that is falling apart shoots less.",
    opts:{},lock:["again"]}
];
/* [key, label, type, choices, house (1 = tag "House"), versions it applies to (null = all), minimum players, needs (a key that must be on), tag text] */
var HOUSE=[
  ["first","Who fires first","choice",[["seat0","Player 1 (the players decide)"],["random","A coin toss"],["alternate","Take turns starting (House)"],["loser","The loser starts (House)"]],0,null,0,null,"Published, plus House choices"],
  ["size","Grid size","choice",[[10,"10 x 10 (standard)"],[8,"8 x 8 (smaller, quicker)"]],1,null,0,null,"House"],
  ["fleet","Fleet","choice",[["classic","Five ships: 5, 4, 3, 3, 2 (standard)"],["four","Four ships: 5, 4, 3, 2 (the paper game)"],["three","Three ships: 4, 3, 2 (a quick game)"]],0,null,0,null,"Published, plus a House choice"],
  ["touch","Ships may touch","choice",[["yes","Yes: only overlapping is forbidden (standard)"],["no","No: ships may not touch, not even at a corner"]],1,null,0,null,"House"],
  ["announce","What the answers say","choice",[["sunk","A hit says 'hit'; a sinking names the ship"],["named","Every hit names the ship that was hit (Hasbro sheets)"],["plain","Only hit or miss; a sinking is not announced"]],0,null,0,null,"Published variants"],
  ["again","A hit gives another shot","bool",null,1,["classic"],0,null,"House"],
  ["volley","Shots in a volley","choice",[["ships","One for every ship you still have afloat (standard)"],["fixed","As many as your fleet started with, all game"]],0,["salvo"],0,null,"Published variants"]
];
var HDESC={
  first:"The Hasbro sheets say 'decide who will go first'. A coin toss decides when you are not sure; House: take turns starting, or the loser of the last game starts. The player who fires first has a small edge.",
  size:"Hasbro's grid is 10 x 10. 8 x 8 is the size of a small handheld edition; the ships are the same, so the game is quicker and the fleet is easier to find.",
  fleet:"Hasbro (1990, 2002): Carrier 5, Battleship 4, Cruiser (Destroyer) 3, Submarine 3, Destroyer (Patrol Boat) 2. The paper game Salvo is described with four ships (5, 4, 3, 2). Three ships (4, 3, 2) is a House quick game.",
  touch:"Nothing in the Hasbro sheets forbids ships touching (some players use it to confuse a hunter). The paper game is often played with a no-touch rule: House.",
  announce:"Hasbro: a hit names the ship that was hit, and the owner announces a sinking. Many digital versions (and the strategy analyses) only say 'hit' and name a ship when it sinks. A published variant lets a player decline to announce a sinking, so only hit or miss is said.",
  again:"A House rule of many tables: when a shot hits, you shoot again. It makes a lucky start much stronger.",
  volley:"Hasbro: the number of shots equals the ships you still have afloat. Other published variants: a fixed five shots all game. Here fixed means as many as your fleet started with."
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
  o.size=(+o.size===8)?8:10;
  if(FLEETS.indexOf(o.fleet)<0) o.fleet="classic";
  if(TOUCHES.indexOf(o.touch)<0) o.touch="yes";
  if(ANNOUNCES.indexOf(o.announce)<0) o.announce="sunk";
  o.again=!!o.again;
  if(VOLLEYS.indexOf(o.volley)<0) o.volley="ships";
  (v.lock||[]).forEach(function(key){ o[key]=d[key]; });
  return o;
}
function describe(o){
  var s=(o.version==="salvo"?"Salvo":"Classic")+", "+o.size+" x "+o.size+", "+FLEETSHIPS[o.fleet].length+" ships";
  if(o.touch==="no") s+=", no touching";
  if(o.announce==="named") s+=", hits name the ship"; else if(o.announce==="plain") s+=", hit or miss only";
  if(o.again) s+=", a hit shoots again";
  if(o.version==="salvo"&&o.volley==="fixed") s+=", fixed volley";
  return s;
}

/* ---------------- ships and placements ---------------- */
function fleetIds(o){ return FLEETSHIPS[o.fleet]||FLEETSHIPS.classic; }
function shipDefs(o){ return fleetIds(o).map(function(id){ return {id:id,name:SHIPS[id].name,len:SHIPS[id].len}; }); }
function coord(r,c){ return String.fromCharCode(65+r)+(c+1); }
var PLC={};
/* every placement of a ship of length len on a size x size grid: {n, cells:Int16Array(n*len), r, c, d (0 = h, 1 = v)}; there are 2 * size * (size - len + 1) of them */
function placements(size,len){
  var key=size+"/"+len, p=PLC[key]; if(p) return p;
  var n=2*size*(size-len+1), cells=new Int16Array(n*len), R=new Int8Array(n), C=new Int8Array(n), D=new Uint8Array(n), k=0, d, r, c, j;
  for(d=0;d<2;d++) for(r=0;r<size;r++) for(c=0;c<size;c++){
    if(d===0?c+len>size:r+len>size) continue;
    R[k]=r; C[k]=c; D[k]=d;
    for(j=0;j<len;j++) cells[k*len+j]=d===0?r*size+c+j:(r+j)*size+c;
    k++;
  }
  p=PLC[key]={n:n,cells:cells,r:R,c:C,d:D,len:len,size:size};
  return p;
}
/* the cells of one ship: array of indices, or null when it leaves the grid */
function shipCells(size,len,r,c,d){
  var out=[], j;
  if(d==="h"){ if(c+len>size) return null; for(j=0;j<len;j++) out.push(r*size+c+j); }
  else { if(r+len>size) return null; for(j=0;j<len;j++) out.push((r+j)*size+c); }
  return out;
}
/* do two cell lists touch (share a side or a corner), or overlap? occ[] holds ship number + 1 per cell */
function touchesOther(size,occ,cells,me){
  var i, k, r, c, dr, dc, rr, cc, v;
  for(i=0;i<cells.length;i++){
    r=Math.floor(cells[i]/size); c=cells[i]%size;
    for(dr=-1;dr<=1;dr++) for(dc=-1;dc<=1;dc++){
      if(!dr&&!dc) continue;
      rr=r+dr; cc=c+dc; if(rr<0||cc<0||rr>=size||cc>=size) continue;
      v=occ[rr*size+cc]; if(v&&v!==me) return true;
    }
  }
  return false;
}
/* the keys of a plain object, nothing else: own enumerable or hidden, no symbols, no inherited fields */
function plainKeys(x,allowed){
  if(!x||typeof x!=="object"||Array.isArray(x)) return false;
  var key, own, i;
  for(key in x) if(!hasOwn(x,key)||!hasOwn(allowed,key)) return false;
  own=Object.getOwnPropertyNames(x); for(i=0;i<own.length;i++) if(!hasOwn(allowed,own[i])) return false;
  if(Object.getOwnPropertySymbols(x).length) return false;
  return true;
}
/* a plain array of exactly n items (no holes, no extra properties) */
function plainArray(a,n){
  if(!Array.isArray(a)||a.length!==n) return false;
  if(Object.getOwnPropertyNames(a).length!==n+1) return false;
  if(Object.getOwnPropertySymbols(a).length) return false;
  for(var i=0;i<n;i++) if(!hasOwn(a,i)) return false;
  return true;
}
var SHIPKEYS={ship:1,r:1,c:1,dir:1};
/* validate a whole fleet for options o: {ok:true, ships:[{id,len,r,c,d,cells,hit,hits,sunk}] in fleet order} or {ok:false, msg} */
function readFleet(o,fleet){
  var ids=fleetIds(o), size=o.size, n=ids.length, i, it, id, seen={}, by={}, ships=[], occ=[], k, cells, sh;
  if(!plainArray(fleet,n)) return {ok:false,msg:"Place all "+n+" ships."};
  for(i=0;i<size*size;i++) occ.push(0);
  for(i=0;i<n;i++){
    it=fleet[i];
    if(!plainKeys(it,SHIPKEYS)) return {ok:false,msg:"A ship needs exactly ship, r, c and dir."};
    id=it.ship;
    if(typeof id!=="string"||!hasOwn(SHIPS,id)||ids.indexOf(id)<0) return {ok:false,msg:"That ship is not in this fleet."};
    if(seen[id]) return {ok:false,msg:"The "+SHIPS[id].name+" is placed twice."};
    seen[id]=1;
    if(it.dir!=="h"&&it.dir!=="v") return {ok:false,msg:"A ship lies horizontally (h) or vertically (v)."};
    if(!intIn(it.r,0,size-1)||!intIn(it.c,0,size-1)) return {ok:false,msg:"That square is not on the grid."};
    by[id]=it;
  }
  for(i=0;i<n;i++){
    id=ids[i]; it=by[id]; if(!it) return {ok:false,msg:"The "+SHIPS[id].name+" is missing."};
    cells=shipCells(size,SHIPS[id].len,it.r,it.c,it.dir);
    if(!cells) return {ok:false,msg:"The "+SHIPS[id].name+" does not fit on the grid there."};
    for(k=0;k<cells.length;k++){ if(occ[cells[k]]) return {ok:false,msg:"The "+SHIPS[id].name+" overlaps the "+SHIPS[ids[occ[cells[k]]-1]].name+"."}; }
    for(k=0;k<cells.length;k++) occ[cells[k]]=i+1;
    sh={id:id,len:SHIPS[id].len,r:it.r,c:it.c,d:it.dir,cells:cells,hit:[],hits:0,sunk:false};
    for(k=0;k<cells.length;k++) sh.hit.push(0);
    ships.push(sh);
  }
  if(o.touch==="no") for(i=0;i<ships.length;i++) if(touchesOther(size,occ,ships[i].cells,i+1)) return {ok:false,msg:"Ships may not touch each other (the no-touch rule is on)."};
  return {ok:true,ships:ships};
}
/* a fleet in the shape of the place move: [{ship,r,c,dir}] from ships */
function fleetMove(ships){ return ships.map(function(sh){ return {ship:sh.id,r:sh.r,c:sh.c,dir:sh.d}; }); }

/* a random fleet. src = a number (a seed) or a game (then the seed is made from G.rs and the seat opts.s: G.rs is NOT advanced, so asking twice gives the same fleet).
   opts: {s, size, fleet (key) or ids, touch ("yes"|"no"), weight(len, r, c, dir) -> number > 0 (a bias: the placement is picked among the valid ones with this weight)}.
   Without a weight the fleet is uniform over all legal fleets (every ship's placement drawn from ALL its placements, the whole fleet redrawn when two ships clash:
   rejection sampling); when that gives up (no-touch on a small grid) or a weight is given, ships are placed longest first, each among the placements that still fit
   (randomly, with the weight), restarting when stuck; the last resort is an exhaustive search, so a fleet that exists is always found. Returns the fleet in the shape of the
   place move, or null when no legal fleet exists. */
function randomFleet(src,opts){
  opts=opts||{};
  var seed, size, ids, noTouch, rf;
  if(src&&typeof src==="object"){
    var o=src.o||{}; seed=mix(src.rs>>>0,0x5000+(opts.s|0));
    size=opts.size||o.size||10; ids=opts.ids||fleetIds({fleet:opts.fleet||o.fleet}); noTouch=(opts.touch||o.touch)==="no";
  } else {
    seed=(+src||0)>>>0; size=opts.size===8?8:(opts.size||10); ids=opts.ids||fleetIds({fleet:opts.fleet||"classic"}); noTouch=opts.touch==="no";
  }
  rf=stream(seed);
  var n=ids.length, lens=ids.map(function(id){ return SHIPS[id].len; }), PLS=lens.map(function(L){ return placements(size,L); }), N=size*size, occ=new Int8Array(N), att, i, k, j, ok, pk, order=[];
  function fits(p,k2,noOcc){
    var L=p.len, base=k2*L, q, ci, r, c, dr, dc, rr, cc;
    for(q=0;q<L;q++){
      ci=p.cells[base+q]; if(occ[ci]) return false;
      if(noTouch){
        r=(ci/size)|0; c=ci%size;
        for(dr=-1;dr<=1;dr++) for(dc=-1;dc<=1;dc++){ rr=r+dr; cc=c+dc; if(rr<0||cc<0||rr>=size||cc>=size) continue; if(occ[rr*size+cc]) return false; }
      }
    }
    return true;
  }
  function put(p,k2,v){ for(var q=0;q<p.len;q++) occ[p.cells[k2*p.len+q]]=v; }
  function out(pick){ return ids.map(function(id,ix){ var p=PLS[ix], k2=pick[ix]; return {ship:id,r:p.r[k2],c:p.c[k2],dir:p.d[k2]===0?"h":"v"}; }); }
  var pick=new Array(n);
  /* stage 1: uniform rejection sampling */
  if(!opts.weight){
    for(att=0;att<400;att++){
      for(i=0;i<N;i++) occ[i]=0;
      ok=true;
      for(i=0;i<n&&ok;i++){ pk=Math.floor(rf()*PLS[i].n); if(fits(PLS[i],pk)){ put(PLS[i],pk,i+1); pick[i]=pk; } else ok=false; }
      if(ok) return out(pick);
    }
  }
  /* stage 2: longest first, among the placements that still fit */
  for(i=0;i<n;i++) order.push(i); order.sort(function(a,b){ return lens[b]-lens[a]||a-b; });
  for(att=0;att<300;att++){
    for(i=0;i<N;i++) occ[i]=0;
    ok=true;
    for(j=0;j<n&&ok;j++){
      i=order[j]; var P=PLS[i], cand=[], ws=[], tot=0, w;
      for(k=0;k<P.n;k++) if(fits(P,k)){ w=opts.weight?+opts.weight(lens[i],P.r[k],P.c[k],P.d[k]===0?"h":"v"):1; if(!(w>0)) w=1e-9; cand.push(k); ws.push(w); tot+=w; }
      if(!cand.length){ ok=false; break; }
      var x=rf()*tot, z=0; while(z<cand.length-1&&x>=ws[z]){ x-=ws[z]; z++; }
      pick[i]=cand[z]; put(P,cand[z],i+1);
    }
    if(ok) return out(pick);
  }
  /* stage 3: exhaustive, fixed order (a fleet that exists is always found) */
  for(i=0;i<N;i++) occ[i]=0;
  function dfs(j2){
    if(j2===n) return true;
    var ix=order[j2], P=PLS[ix], kk;
    for(kk=0;kk<P.n;kk++) if(fits(P,kk)){ pick[ix]=kk; put(P,kk,ix+1); if(dfs(j2+1)) return true; put(P,kk,0); }
    return false;
  }
  return dfs(0)?out(pick):null;
}

/* ---------------- helpers ---------------- */
function newStats(){ return {shots:0,hits:0,misses:0,sunk:0,turns:0,run:0,best:0,volleys:0}; }
function log(G,t,k,s){ if(G.nolog) return; G.log.push({t:t,k:k||"",s:s==null?-1:s,n:G.turns}); if(G.log.length>60) G.log.splice(0,G.log.length-60); }
function nm(G,s){ return G.players[s].name; }
function fail(msg){ return {ok:false,msg:msg,ev:[]}; }
function needList(G){
  if(G.over) return [];
  if(G.ph==="place"){ var a=[]; if(!G.fleet[0]) a.push(0); if(!G.fleet[1]) a.push(1); return a; }
  return [G.cur];
}
function turnOf(G){ var n=needList(G); return n.length?n[0]:-1; }
function afloat(G,s){ var f=G.fleet[s], c=0, i; if(!f) return 0; for(i=0;i<f.length;i++) if(!f[i].sunk) c++; return c; }
function freeCells(G,s){ var c=0, i, a=G.sg[s]; for(i=0;i<a.length;i++) if(!a[i]) c++; return c; }
/* the number of shots seat s calls on its turn */
function shotsFor(G,s){
  if(G.o.version!=="salvo") return 1;
  var n=G.o.volley==="fixed"?G.ids.length:afloat(G,s), f=freeCells(G,s);
  return Math.max(0,Math.min(n,f));
}
function clone(G){ var c=JSON.parse(JSON.stringify(G)); c.ai=null; return c; }

/* ---------------- who fires first ---------------- */
function pickFirst(G,o,prev){
  var f=o.first, w=0, rule="decide", rounds=[];
  if(f==="alternate"){ w=prev&&(prev.first===0||prev.first===1)?1-prev.first:0; rule="alternate"; }
  else if(f==="loser"){ rule="loser"; if(prev&&(prev.winner===0||prev.winner===1)) w=1-prev.winner; else if(prev&&(prev.first===0||prev.first===1)) w=1-prev.first; }
  else if(f==="random"){ var a=rint(G,2); w=a; rule="random"; rounds=[{who:[0,1],vals:a===0?[2,1]:[1,2],top:2}]; }
  G.first=w; G.fp={rule:rule,winner:w,rounds:rounds};
}
function firstPlayer(G){
  var f=G.fp||{rule:"decide",winner:0,rounds:[]};
  var why={decide:"The players decide who fires first: the first seat goes first, then you take turns.",
    alternate:"House rule: the player who did not fire first last game fires first, then you take turns.",
    loser:"House rule: the loser of the last game fires first, then you take turns.",
    random:"A coin toss decides who fires first, then you take turns."}[f.rule]||"";
  return {rule:f.rule,mode:f.rule==="random"?"coin":"none",winner:f.winner,rounds:(f.rounds||[]).map(function(r){ return {who:r.who.slice(),vals:r.vals.slice(),top:r.top}; }),why:why};
}

/* ---------------- a new game ---------------- */
/* newGame(opts, players, seed, prev): players = [{name, human, skill, color}] x 2; prev = {first, winner} of the last game (for the House starters).
   The page passes a seed; without one the clock seeds the game (there is no Math.random in the engine). */
function newGame(opts,players,seed,prev){
  var n=(players||[]).length; if(n!==2) throw new Error("Battleship is for exactly 2 players.");
  var o=normalize(mergeOpts(opts),n), ids=fleetIds(o), i, N=o.size*o.size;
  var sd=(seed==null?(Date.now()^0x5bd1e995):seed)>>>0;
  var G={v:VER,id:"battleship",o:o,n:2,sd:sd,rs:mix(sd,0x42415454),size:o.size,ids:ids.slice(),
    players:players.map(function(p,k){ return {name:String((p&&p.name)||("Player "+(k+1))),human:!!(p&&p.human),skill:(p&&p.skill)||null,color:(p&&p.color!=null)?String(p.color):null,st:newStats()}; }),
    ph:"place",cur:0,first:0,fp:null,turns:0,ply:0,over:false,winner:-1,why:"",last:null,fleet:[null,null],sg:[[],[]],log:[]};
  for(i=0;i<N;i++){ G.sg[0].push(0); G.sg[1].push(0); }
  pickFirst(G,o,prev);
  G.cur=G.first;
  log(G,G.fp.rule==="random"?nm(G,G.first)+" wins the toss and fires first.":G.fp.rule==="decide"?nm(G,G.first)+" fires first.":nm(G,G.first)+" fires first ("+G.fp.rule+").","first",G.first);
  return G;
}

/* ---------------- what everybody may know of a grid: the shots fired at seat t ---------------- */
/* {g: per cell 0 none | 1 miss | 2 hit | 3 hit on a ship that sank (its cells are public), nm: per cell the fleet number (1..) of the ship a public hit belongs to, else 0}.
   "named": every hit names its ship; "sunk": a sunk ship's cells name it; "plain": nothing is named and nothing is announced as sunk. */
function publicGrid(G,t){
  var N=G.size*G.size, src=G.sg[1-t], gg=new Array(N), nmm=new Array(N), i, f=G.fleet[t], k, sh, a=G.o.announce;
  for(i=0;i<N;i++){ gg[i]=src[i]; nmm[i]=0; }
  if(f&&a!=="plain"){
    for(k=0;k<f.length;k++){ sh=f[k];
      for(i=0;i<sh.cells.length;i++){
        if(sh.hit[i]){
          if(sh.sunk){ gg[sh.cells[i]]=3; nmm[sh.cells[i]]=k+1; }
          else if(a==="named") nmm[sh.cells[i]]=k+1;
        }
      }
    }
  }
  return {g:gg,nm:nmm};
}
/* the ships of seat t that everybody knows are sunk: [{ship,len,cells:[[r,c]],at}] (empty in "plain") */
function publicSunk(G,t){
  var out=[], f=G.fleet[t], k, sh, size=G.size;
  if(!f||G.o.announce==="plain") return out;
  for(k=0;k<f.length;k++){ sh=f[k]; if(sh.sunk) out.push({ship:sh.id,name:SHIPS[sh.id].name,len:sh.len,at:k,cells:sh.cells.map(function(i){ return [Math.floor(i/size),i%size]; })}); }
  return out;
}

/* ---------------- legal moves ---------------- */
/* place phase: ONE descriptor (not an appliable move): {t:"place", s, free:true, size, ships:[{ship,name,len}], touch} = "any fleet that fits: build {t:"place", s, fleet:[{ship,r,c,dir}]};
   Engine.randomFleet(G, {s}) gives one". Fire, classic: one {t:"fire",s,r,c} per cell not yet shot. Fire, salvo: ONE descriptor {t:"fire", s, free:true, k, cells:[[r,c]..]}
   = "choose exactly k different cells of cells" (shotsFor(G, s) = k). */
function legal(G,s){
  var L=[], size, r, c, a, cells;
  if(!G||G.over||!seatOk(s)) return L;
  size=G.size;
  if(G.ph==="place"){
    if(G.fleet[s]) return L;
    return [{t:"place",s:s,free:true,size:size,ships:shipDefs(G.o).map(function(d){ return {ship:d.id,name:d.name,len:d.len}; }),touch:G.o.touch}];
  }
  if(G.ph!=="fire"||s!==G.cur) return L;
  a=G.sg[s];
  if(G.o.version==="salvo"){
    cells=[]; for(r=0;r<size;r++) for(c=0;c<size;c++) if(!a[r*size+c]) cells.push([r,c]);
    return cells.length?[{t:"fire",s:s,free:true,k:shotsFor(G,s),cells:cells}]:[];
  }
  for(r=0;r<size;r++) for(c=0;c<size;c++) if(!a[r*size+c]) L.push({t:"fire",s:s,r:r,c:c});
  return L;
}

/* ---------------- the move ---------------- */
var KEYS_PLACE={t:1,s:1,fleet:1}, KEYS_FIRE1={t:1,s:1,r:1,c:1}, KEYS_FIREN={t:1,s:1,shots:1};
function resName(G,res,ship){ return res==="miss"?"miss":res==="sunk"?"hit and sunk the "+SHIPS[ship].name:(ship?"hit the "+SHIPS[ship].name:"hit"); }
function fireAt(G,s,idx,ev){
  var t=1-s, size=G.size, fl=G.fleet[t], st=G.players[s].st, r=Math.floor(idx/size), c=idx%size, k, sh=null, j=-1, ci, res, e, sunkNow=false;
  for(k=0;k<fl.length&&!sh;k++){ ci=fl[k].cells.indexOf(idx); if(ci>=0){ sh=fl[k]; j=ci; } }
  st.shots++;
  if(!sh){ G.sg[s][idx]=1; st.misses++; st.run=0; ev.push({e:"shot",s:s,r:r,c:c,res:"miss"}); return {res:"miss",r:r,c:c,ship:null,hit:false}; }
  G.sg[s][idx]=2; sh.hit[j]=1; sh.hits++; st.hits++; st.run++; if(st.run>st.best) st.best=st.run;
  if(sh.hits===sh.len){ sh.sunk=true; st.sunk++; sunkNow=true; }
  res=(sunkNow&&G.o.announce!=="plain")?"sunk":"hit";
  e={e:"shot",s:s,r:r,c:c,res:res};
  if(res==="sunk"||(res==="hit"&&G.o.announce==="named")) e.ship=sh.id;
  ev.push(e);
  if(res==="sunk") ev.push({e:"sunk",s:s,of:t,ship:sh.id,cells:sh.cells.map(function(i){ return [Math.floor(i/size),i%size]; })});
  return {res:res,r:r,c:c,ship:e.ship||null,hit:true,sunk:sunkNow};
}
function endOver(G,ev,winner){
  G.over=true; G.ph="over"; G.winner=winner; G.why="fleet";
  ev.push({e:"over",winner:winner,why:"fleet"});
  log(G,nm(G,winner)+" has sunk the whole fleet and wins.","win",winner);
}
function apply(G,m){
  if(!G||typeof G!=="object"||G.v!==VER) return fail("No game.");
  if(G.over) return fail("The game is over.");
  if(!m||typeof m!=="object"||Array.isArray(m)) return fail("No move.");
  var t=m.t;
  if(typeof t!=="string"||(t!=="place"&&t!=="fire")) return fail("Unknown move.");
  var allowed=t==="place"?KEYS_PLACE:(G.o.version==="salvo"?KEYS_FIREN:KEYS_FIRE1);
  if(!plainKeys(m,allowed)) return fail("Unexpected field in the move.");
  var s=m.s; if(!seatOk(s)) return fail("No such player.");
  var ev=[], size=G.size, st=G.players[s].st, i;
  if(t==="place"){
    if(G.ph!=="place") return fail("The ships are already placed.");
    if(G.fleet[s]) return fail("You have already placed your ships.");
    if(!hasOwn(m,"fleet")) return fail("No fleet.");
    var rf=readFleet(G.o,m.fleet); if(!rf.ok) return fail(rf.msg);
    G.fleet[s]=rf.ships; G.ply++;
    ev.push({e:"placed",s:s}); log(G,nm(G,s)+" has placed a fleet.","placed",s);
    var nd=needList(G);
    if(!nd.length){ G.ph="fire"; G.cur=G.first; ev.push({e:"turn",s:G.cur,ph:"fire"}); log(G,nm(G,G.cur)+" fires first.","turn",G.cur); }
    else ev.push({e:"turn",s:nd[0],ph:"place"});
    return {ok:true,ev:ev};
  }
  /* fire */
  if(G.ph!=="fire") return fail("Both players must place their ships first.");
  if(s!==G.cur) return fail("It's "+nm(G,G.cur)+"'s turn.");
  var salvo=G.o.version==="salvo", cells=[], k;
  if(!salvo){
    if(!hasOwn(m,"r")||!hasOwn(m,"c")||!intIn(m.r,0,size-1)||!intIn(m.c,0,size-1)) return fail("That square is not on the grid.");
    if(G.sg[s][m.r*size+m.c]) return fail("You have already shot at "+coord(m.r,m.c)+".");
    cells=[m.r*size+m.c];
  } else {
    k=shotsFor(G,s);
    if(!hasOwn(m,"shots")||!plainArray(m.shots,k)) return fail("Call exactly "+k+" shot"+(k===1?"":"s")+".");
    var used={};
    for(i=0;i<k;i++){
      var p=m.shots[i];
      if(!plainArray(p,2)||!intIn(p[0],0,size-1)||!intIn(p[1],0,size-1)) return fail("Shot "+(i+1)+" is not a square of the grid.");
      var ix=p[0]*size+p[1];
      if(G.sg[s][ix]) return fail("You have already shot at "+coord(p[0],p[1])+".");
      if(used[ix]) return fail("You called "+coord(p[0],p[1])+" twice.");
      used[ix]=1; cells.push(ix);
    }
  }
  /* resolve */
  var results=[], hits=0, sunkNames=[], anyHit=false, res, again=false;
  G.turns++; st.turns++; G.ply++;
  if(salvo){ st.volleys++; ev.push({e:"salvo",s:s,n:cells.length}); }
  for(i=0;i<cells.length;i++){
    res=fireAt(G,s,cells[i],ev); results.push({r:res.r,c:res.c,res:res.res,ship:res.ship});
    if(res.hit){ hits++; anyHit=true; }
    if(res.res==="sunk") sunkNames.push(res.ship);
  }
  G.last={s:s,shots:results,ply:G.ply,turn:G.turns};
  if(!salvo){
    var r0=results[0];
    log(G,nm(G,s)+" fires at "+coord(r0.r,r0.c)+": "+resName(G,r0.res,r0.ship)+".","shot",s);
  } else {
    log(G,nm(G,s)+" fires a volley of "+cells.length+": "+hits+" hit"+(hits===1?"":"s")+(sunkNames.length?", sinking the "+sunkNames.map(function(x){ return SHIPS[x].name; }).join(" and the "):"")+".","shot",s);
  }
  if(afloat(G,1-s)===0){ endOver(G,ev,s); return {ok:true,ev:ev}; }
  if(!salvo&&G.o.again&&anyHit&&freeCells(G,s)>0){ again=true; ev.push({e:"again",s:s}); log(G,nm(G,s)+" hit and shoots again.","again",s); }
  G.cur=again?s:1-s;
  ev.push({e:"turn",s:G.cur,ph:"fire"});
  return {ok:true,ev:ev};
}

/* ---------------- a sound default move (a quiet or away seat, Auto-play) ----------------
   Place: a random fleet from the game's seed (Engine.randomFleet(G,{s}); hard / expert seats ask the Brain). Fire: hunt and target from the PUBLIC information only: finish
   a ship that has been hit (extend a line of hits first), else the checkerboard, else any square; ties by the game's seed. Never touches G.rs. */
function defaultMove(G,s,opt){
  if(s==null) s=turnOf(G);
  if(G.over||!seatOk(s)) return null;
  var p=G.players[s];
  if(!(opt&&opt.plain)&&BS.Brain&&BS.Brain.decide&&p&&(p.skill==="hard"||p.skill==="expert")){
    try{ var bm=BS.Brain.decide(G,s); if(bm&&moveOk(G,bm)) return bm; }catch(e){}
  }
  if(G.ph==="place"){
    if(G.fleet[s]) return null;
    var f=randomFleet(G,{s:s}); return f?{t:"place",s:s,fleet:f}:null;
  }
  if(G.ph!=="fire"||s!==G.cur) return null;
  var size=G.size, N=size*size, pg=publicGrid(G,1-s), a=pg.g, k=shotsFor(G,s), picks=[], taken={}, i, j, r, c;
  var tie=mix(mix(G.rs>>>0,G.turns*2+s),0x7777);
  function score(ix){
    r=Math.floor(ix/size); c=ix%size;
    var sc=0, nb=[[r-1,c],[r+1,c],[r,c-1],[r,c+1]], q, x, y, pend=0;
    for(q=0;q<4;q++){ x=nb[q][0]; y=nb[q][1]; if(x<0||y<0||x>=size||y>=size) continue; var v=a[x*size+y]; if(v===2||taken[x*size+y]===2) pend++; }
    if(pend){
      sc=100+pend*10;
      /* a line of hits continues: the cell beyond two hits in a row */
      var dd=[[1,0],[-1,0],[0,1],[0,-1]];
      for(q=0;q<4;q++){ x=r+dd[q][0]; y=c+dd[q][1]; var x2=r+2*dd[q][0], y2=c+2*dd[q][1]; if(x<0||y<0||x>=size||y>=size||x2<0||y2<0||x2>=size||y2>=size) continue;
        if(a[x*size+y]===2&&a[x2*size+y2]===2) sc+=30; }
    } else if((r+c)%2===0) sc=10;
    return sc;
  }
  for(j=0;j<k;j++){
    var best=-1, bs=-1, tiebreak, cand=0;
    for(i=0;i<N;i++){ if(a[i]||taken[i]) continue; var sc=score(i); tiebreak=mix(tie,i+j*131);
      if(sc>bs||(sc===bs&&tiebreak>cand)){ bs=sc; best=i; cand=tiebreak; } }
    if(best<0) break;
    picks.push(best); taken[best]=1;
  }
  if(!picks.length) return null;
  if(G.o.version==="salvo") return {t:"fire",s:s,shots:picks.map(function(ix){ return [Math.floor(ix/size),ix%size]; })};
  return {t:"fire",s:s,r:Math.floor(picks[0]/size),c:picks[0]%size};
}
/* would this move be accepted now? (a dry run on a copy; the engine is the one judge of a move) */
function moveOk(G,m){ var C=clone(G); return apply(C,m).ok; }

/* ---------------- standings: winner first (place 1), the loser place 2 ---------------- */
function standings(G){
  var rows=G.players.map(function(p,s){
    var st=p.st;
    return {s:s,name:p.name,human:p.human,color:p.color,afloat:afloat(G,s),shots:st.shots,hits:st.hits,misses:st.misses,sunk:st.sunk,turns:st.turns,acc:st.shots?st.hits/st.shots:0,best:st.best,
      win:G.over&&G.winner===s,place:0};
  });
  rows.sort(function(a,b){
    if(G.over&&a.win!==b.win) return a.win?-1:1;
    if(!G.over){ if(b.afloat!==a.afloat) return b.afloat-a.afloat; if(b.sunk!==a.sunk) return b.sunk-a.sunk; if(b.hits!==a.hits) return b.hits-a.hits; }
    return a.s-b.s;
  });
  rows.forEach(function(r,i){ r.place=i+1; });
  return rows;
}

/* ---------------- snapshot (Party phones; seat -1 = the TV): public shot results for both grids + that seat's own ships ---------------- */
function shipView(G,sh,k){
  var size=G.size;
  return {id:sh.id,name:SHIPS[sh.id].name,len:sh.len,at:k,r:sh.r,c:sh.c,dir:sh.d,sunk:sh.sunk,
    cells:sh.cells.map(function(i){ return [Math.floor(i/size),i%size]; }),
    hits:sh.cells.filter(function(i,q){ return sh.hit[q]; }).map(function(i){ return [Math.floor(i/size),i%size]; })};
}
function fleetView(G,s){ return G.fleet[s]?G.fleet[s].map(function(sh,k){ return shipView(G,sh,k); }):null; }
function snapshot(G,seat){
  var me=(seat===0||seat===1)?seat:-1, size=G.size, o=G.o, pg=[publicGrid(G,0),publicGrid(G,1)], foe=me>=0?1-me:-1;
  var ids=G.ids, defs=shipDefs(o);
  function sideInfo(t){
    var sunk=publicSunk(G,t), known=o.announce!=="plain", left=null, af=-1;
    if(known){ left=ids.filter(function(id,k){ return !(G.fleet[t]&&G.fleet[t][k]&&G.fleet[t][k].sunk); }); af=left.length; }
    else if(o.version==="salvo"&&G.fleet[t]){ af=afloat(G,t); }   // the size of their volley is public
    return {afloat:af,left:left,sunk:sunk,placed:!!G.fleet[t]};
  }
  var snap={v:G.v,id:"battleship",o:JSON.parse(JSON.stringify(o)),n:2,me:me,size:size,ships:defs,
    players:G.players.map(function(p,i){ return {s:i,name:p.name,human:p.human,color:p.color,skill:p.skill,placed:!!G.fleet[i],st:(function(q){ var z={}, k; for(k in q) z[k]=q[k]; return z; })(p.st)}; }),
    ph:G.ph,cur:G.cur,firstSeat:G.first,need:needList(G),first:firstPlayer(G),turns:G.turns,ply:G.ply,
    grids:[pg[0].g,pg[1].g],named:[pg[0].nm,pg[1].nm],side:[sideInfo(0),sideInfo(1)],
    k:(G.ph==="fire"&&!G.over)?shotsFor(G,G.cur):0,
    mine:me>=0?{ships:fleetView(G,me),afloat:G.fleet[me]?afloat(G,me):0,placed:!!G.fleet[me],seed:mix(G.sd,0xA11CE+me)}:null,   // seed: this seat's own placement / brain seed (not G.sd, not G.rs)
    foe:me>=0?sideInfo(foe):null,
    fleets:G.over?[fleetView(G,0),fleetView(G,1)]:null,
    last:G.last?JSON.parse(JSON.stringify(G.last)):null,over:G.over,winner:G.winner,why:G.why,
    standings:standings(G),log:G.log.slice(-8).map(function(e){ return e.t; }),
    legal:me>=0?legal(G,me):[],yourTurn:me>=0&&!G.over&&needList(G).indexOf(me)>=0};
  return snap;
}

/* ---------------- invariants (tests, fuzz): [] = fine ---------------- */
function check(G){
  var err=[], o=G.o, s, i, k, size=G.size, N=size*size, ids;
  if(G.v!==VER) err.push("save version");
  if(G.n!==2||!G.players||G.players.length!==2) err.push("player count");
  if(!versionOf(o.version)){ err.push("version"); return err; }
  if(o.size!==size||(size!==10&&size!==8)) err.push("size "+size+" vs "+o.size);
  ids=fleetIds(o); if(JSON.stringify(G.ids)!==JSON.stringify(ids)) err.push("fleet ids");
  if(["place","fire","over"].indexOf(G.ph)<0) err.push("phase "+G.ph);
  if(WHYS.indexOf(G.why)<0) err.push("bad why "+G.why);
  if(!Array.isArray(G.sg)||G.sg.length!==2||G.sg[0].length!==N||G.sg[1].length!==N){ err.push("shot grids"); return err; }
  if(!Array.isArray(G.fleet)||G.fleet.length!==2){ err.push("fleets"); return err; }
  var totShots=[0,0], totHits=[0,0];
  for(s=0;s<2;s++) for(i=0;i<N;i++){ var v=G.sg[s][i]; if(v!==0&&v!==1&&v!==2) err.push("shot cell "+v); else if(v) totShots[s]++; if(v===2) totHits[s]++; }
  for(s=0;s<2;s++){
    var fl=G.fleet[s];
    if(fl){
      if(fl.length!==ids.length){ err.push("fleet "+s+" has "+fl.length+" ships"); continue; }
      var rf=readFleet(o,fleetMove(fl)); if(!rf.ok) err.push("fleet "+s+" illegal: "+rf.msg);
      var occ={}, hc=0;
      for(k=0;k<fl.length;k++){
        var sh=fl[k]; if(sh.id!==ids[k]||sh.len!==SHIPS[sh.id].len) err.push("ship "+k+" of seat "+s);
        var h=0; sh.cells.forEach(function(ci,q){ if(occ[ci]) err.push("cell used twice"); occ[ci]=1; if(sh.hit[q]){ h++; if(G.sg[1-s][ci]!==2) err.push("a ship cell marked hit but the shot grid says "+G.sg[1-s][ci]); } else if(G.sg[1-s][ci]===2) err.push("a hit on the grid that the ship does not know"); });
        if(h!==sh.hits) err.push("hit count of ship "+k+" of seat "+s);
        if(sh.sunk!==(h===sh.len)) err.push("sunk flag of ship "+k+" of seat "+s);
        hc+=h;
      }
      if(hc!==totHits[1-s]) err.push("hits "+hc+" vs the shot grid "+totHits[1-s]);
      for(i=0;i<N;i++) if(G.sg[1-s][i]===1&&occ[i]) err.push("a miss on a ship cell");
    } else {
      for(i=0;i<N;i++) if(G.sg[1-s][i]) err.push("a shot at a grid that has no fleet");
    }
  }
  if(G.ph==="place"){
    if(G.turns!==0||totShots[0]||totShots[1]) err.push("shots before the fleets are placed");
    if(G.fleet[0]&&G.fleet[1]) err.push("both placed but the phase is place");
  } else {
    if(!G.fleet[0]||!G.fleet[1]) err.push("firing without both fleets");
  }
  var shotCount=G.players[0].st.shots+G.players[1].st.shots;
  if(shotCount!==totShots[0]+totShots[1]) err.push("shots counted "+shotCount+" vs grids "+(totShots[0]+totShots[1]));
  for(s=0;s<2;s++){ var p=G.players[s]; if(!p||typeof p.name!=="string") err.push("player "+s); else if(p.st.hits+p.st.misses!==p.st.shots||p.st.hits!==totHits[s]) err.push("stats of seat "+s); }
  if(G.turns!==G.players[0].st.turns+G.players[1].st.turns) err.push("turn count");
  if(G.over){
    if(G.ph!=="over") err.push("over but phase "+G.ph);
    if(G.winner!==0&&G.winner!==1) err.push("bad winner "+G.winner);
    else { if(afloat(G,1-G.winner)!==0) err.push("winner without a sunk fleet"); if(afloat(G,G.winner)===0) err.push("both fleets sunk"); }
    if(G.why!=="fleet") err.push("over without a reason");
  } else {
    if(G.ph==="over") err.push("phase over but the game goes on");
    if(G.winner!==-1) err.push("winner in a running game");
    if(G.ph==="fire"){
      if(G.cur!==0&&G.cur!==1) err.push("bad cur");
      if(afloat(G,0)===0||afloat(G,1)===0) err.push("a fleet is sunk but the game goes on");
      if((G.cur===0||G.cur===1)&&freeCells(G,G.cur)===0) err.push("the seat to fire has no square left");
    }
  }
  if(G.first!==0&&G.first!==1) err.push("bad first");
  if(G.log.length>60) err.push("log too long");
  return err;
}

/* ---------------- tests only: put fleets by hand (clears nothing else), see rules_test.js ---------------- */
/* _setFleets(G, [fleet0, fleet1], x): each fleet in the shape of the place move (or null); phase becomes fire when both are given. x = {cur} */
function _setFleets(G,fleets,x){
  x=x||{}; var s, ph;
  for(s=0;s<2;s++){
    if(fleets[s]){ var rf=readFleet(G.o,fleets[s]); if(!rf.ok) throw new Error("fleet "+s+": "+rf.msg); G.fleet[s]=rf.ships; } else G.fleet[s]=null;
  }
  ph=(G.fleet[0]&&G.fleet[1])?"fire":"place"; G.ph=ph; if(x.cur!=null) G.cur=x.cur;
  return G;
}

BS.Engine={VER:VER,MINP:MINP,MAXP:MAXP,WHYS:WHYS,SHIPS:SHIPS,FLEETS:FLEETSHIPS,
  VERSIONS:VERSIONS,HOUSE:HOUSE,HDESC:HDESC,houseFor:houseFor,houseRows:houseRows,
  defaultOpts:defaultOpts,mergeOpts:mergeOpts,versionOf:versionOf,versionOpts:versionOpts,normalize:normalize,maxPlayers:maxPlayers,describe:describe,
  newGame:newGame,legal:legal,apply:apply,need:needList,turnOf:turnOf,defaultMove:defaultMove,firstPlayer:firstPlayer,standings:standings,snapshot:snapshot,check:check,
  fleetIds:fleetIds,shipDefs:shipDefs,coord:coord,placements:placements,shipCells:shipCells,readFleet:readFleet,fleetMove:fleetMove,randomFleet:randomFleet,
  shotsFor:shotsFor,afloat:afloat,freeCells:freeCells,publicGrid:publicGrid,publicSunk:publicSunk,moveOk:moveOk,clone:clone,
  _setFleets:_setFleets,_rnd:rnd,_mix:mix,_stream:stream};
if(typeof module!=="undefined"&&module.exports) module.exports=BS.Engine;
/* browsers: bring in the brain right after this file (the page and the Party pages all load engine.js); a failed load = computers still play (defaultMove) */
if(typeof document!=="undefined"&&document.currentScript&&document.currentScript.src&&document.readyState==="loading"&&!BS.Brain){
  try{ document.write('<script src="'+document.currentScript.src.replace(/engine\.js(\?.*)?$/,"brain.js")+'"><\/script>'); }catch(e){}
}
})(typeof window!=="undefined"?window:globalThis);
