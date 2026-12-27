/* MOTOCROSS WAR - THE RIDERS' STYLE TRAITS FOR THE MODEL (number 19, round 2). Classic ES5 twin of r3d-style.js traitsOf (the view's ES module): the very same numbers for the same man, so what is seen and what happens agree
   (racecraft.js brain() reads them: a hard, loose man tries more and falls more, a smooth one keeps a cool head). The table is r3d-riding.js's (culture\pack-riding.py): change it there and here (node test: mxwar tools styles-twin). MXWar.Styles.traits(name) -> {ag, sm, cn, wp, sc, ft, fl, bd, ins, lo, real}. Pure. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Styles) return;
var S={
 "Chad Reed":"77698548005",
 "David Bailey":"5A568536003",
 "Aaron Plessinger":"07000007800", "Bob Hannah":"A286645A007", "Brad Lackey":"70000000000", "Brian Swink":"66756555445", "Broc Glover":"59557536003", "Chase Sexton":"77667546006", "Cooper Webb":"07000008000", 
 "Damon Bradshaw":"97888786857", "Damon Huffman":"66656556555", "Danny Chandler":"A200000000A", "Darrell Shultz":"82000000808", "David Vuillemin":"70000000000", "Donnie Hansen":"00A00000000", 
 "Doug Dubach":"67566557664", "Doug Henry":"85766556957", "Dylan Ferrandis":"80008000006", "Eli Tomac":"95566549906", "Ezra Lusk":"87777657665", "Gary Jones":"06000000000", "Goat Breker":"70000000000", 
 "Greg Albertyn":"69788658794", "Haiden Deegan":"80000000000", "James Stewart":"85786A75007", "Jason Anderson":"80000080000", "Jean-Michel Bayle":"88558547674", "Jeff Emig":"76856547678", 
 "Jeff Matiasevich":"76766575555", "Jeff Stanton":"75555537664", "Jeff Ward":"67557546705", "Jeremy McGrath":"68678867683", "Jett Lawrence":"7A789759002", "Jim Pomeroy":"80000000000", "Jim Weinert":"80000000000", 
 "Jimmy Button":"85656555557", "Jimmy Ellis":"07000000000", "John Dowd":"85676548955", "Johnny O'Mara":"07008009000", "Jorge Prado":"08800000000", "Justin Barcia":"A4000000008", "Justin Brayton":"06000000000", 
 "Ken Roczen":"87688786086", "Kent Howerton":"67000000000", "Kevin Moranz":"00700000000", "Kevin Windham":"69568446005", "Larry Ward":"66756655445", "Mark Barnett":"70000000000", "Marty Smith":"08000000000", 
 "Marty Tripes":"00000003000", "Marvin Musquin":"49008000000", "Mickael Pichon":"77768676675", "Micky Dymond":"00000070003", "Mike Alessi":"00800000000", "Mike Kiedrowski":"57667548664", 
 "Mike LaRocco":"6635653A665", "Phil Lawrence":"66756555445", "Pierre Karsmakers":"70000009000", "Rick Burgett":"00000000800", "Rick Johnson":"95657556005", "Ricky Carmichael":"9689965A003", 
 "Robbie Reynard":"59667666554", "Ron Lechien":"09008000000", "Ryan Dungey":"49668528002", "Ryan Hughes":"66656556555", "Ryan Villopoto":"86679649004", "Shane McElrath":"00700000800", 
 "Steve Lamson":"78779668664", "Tony DiStefano":"70000000000", "Trey Canard":"90000000008", "Vince Friese":"90000000000", "Weston Peick":"83000000000"
};
function fnv(s){ var h=2166136261>>>0; s=String(s||""); for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; }
function dg(s,i){ if(!s) return 0; var c=s.charCodeAt(i); return c===65?10:c-48; }
function cl(x,a,b){ return x<a?a:x>b?b:x; }
var CACHE={};
/* the ERA (number 19, round 3): a man nobody wrote about rides like his time: before the nineties nobody scrubbed or whipped and the whoops were ridden seated and bouncing, today every pro does all of it. Only the numbers the table does not hold are moved by it. year 0 = no era (the old numbers) */
function eraOf(y){ return y>0?cl((y-1972)/53,0,1):1; }
function traits(name,dev,year){
  name=name||""; var yb=year>0?Math.round(year/3):0, ck=name+"|"+yb, B=CACHE[ck];
  if(!B){ var sty=S[name]||null, hm=fnv("man|"+name), q=function(n){ return ((hm>>>n)&255)/255; }, d=function(i){ return dg(sty,i); }, e=year>0?eraOf(year):1;
    B=CACHE[ck]={ag:d(0)?d(0)/10:0.30+0.5*q(3), sm:d(1)?d(1)/10:0.30+0.5*q(9), cn:d(4)?d(4)/10:(0.35+0.4*q(15))*(0.82+0.18*e), wp:d(3)?d(3)/10:0.15+(0.15+0.5*q(21))*(0.55+0.45*e), sc:d(5)?(d(5)-1)/9:q(1)*(0.12+0.88*e), wh:d(6)?(d(6)-1)/9:q(5)*(0.10+0.90*e), ft:d(7)?d(7)/10:0.3+0.5*q(11), fl:d(10)?d(10)/10:0.25+0.4*q(17), nz:q(23), real:!!sty, e:e}; }
  var T={ag:B.ag,sm:B.sm,cn:B.cn,wp:B.wp,sc:B.sc,wh:B.wh,ft:B.ft,fl:B.fl,nz:B.nz,real:B.real,e:B.e}, K=["ag","sm","cn","wp","sc","ft"];
  if(dev) for(var i=0;i<6;i++){ var v=+dev[i]||0; if(v) T[K[i]]=cl(T[K[i]]+cl(v,-0.15,0.15),0,1); }
  T.bd=cl(0.50*T.sc+0.30*T.ag+0.20*T.fl,0,1); T.ins=cl(0.5+0.55*(T.ag-T.sm)+0.5*(T.nz-0.5),0,1); T.lo=cl(0.55*(1-T.sm)+0.25*T.fl+0.20*T.ag,0,1);
  return T;
}
/* the rider card: five plain bars 0..100 (starts, corners, jumps, fitness, temper: high temper = hot) and one sentence how he rides. Pure. */
function pick(a,h){ return a[h%a.length]; }
function card(name,dev,year){
  var T=traits(name,dev,year), B={}, sty=S[name]||null, st=sty&&dg(sty,2)?dg(sty,2)/10:0.3+0.5*(((fnv("man|"+name)>>>27)&31)/31);
  var P=function(x){ return Math.round(100*cl(x,0,1)); };
  var bars=[["Starts",P(st)],["Corners",P(0.7*T.cn+0.3*T.ins)],["Jumps",P(0.5*T.sc+0.3*T.wp+0.2*T.wh)],["Fitness",P(T.ft)],["Temper",P(0.6*T.ag+0.4*(1-T.sm))]];
  var p1=T.ag-T.sm>0.18?"Rides hard and loose, the bike moves under him":T.sm-T.ag>0.18?"Smooth and tidy, the bike hardly moves under him":"Rides steady with a bit of fight";
  var p2=T.bd>0.62?"jumps low and fast, scrubbing whenever he can":T.bd<0.38?"jumps high and clean":"jumps the way the ramp asks";
  var p3=T.ins>0.62?"likes the inside line":T.ins<0.38?"likes the outside berm":"takes whichever line is open";
  var p4=T.ft>0.7?"and still goes hard at the end.":T.ft<0.35?"and fades when he is tired.":"and holds his pace to the flag.";
  return {bars:bars,line:p1+"; "+p2+", "+p3+" "+p4};
}
MX.Styles={traits:traits,card:card};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Styles;
})(typeof window!=="undefined"?window:globalThis);
