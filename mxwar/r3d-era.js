/* MOTOCROSS WAR 3D - THE PERIODS: what tells the year at a glance. One small table for the whole package "the old years look like their time": which period a season belongs to and what a maker's bikes looked like in that year.
   period(year): 0 = 1974 to 1979, 1 = 1980 to 1985, 2 = 1986 to 1991, 3 = 1992 to 1999, 4 = 2000 to 2009, 5 = 2010 to 2019, 6 = 2020 and later (today: nothing in this package may change a picture of period 6).
   dressList(list, year): the riders of a race (r3d-riders.js createRiders) with the colours of their maker in THAT year (the yellow Yamahas of the seventies, white from 1985, blue from 1996) and the small things a maker chose: the frame's paint, the
   seat's cover, rims, engine, fenders of another colour than the tank, which of the four printed designs. View only: the race model never sees any of it; the riders' names, numbers and makes stay what they are.
   SOURCES: photographs and catalogues of those years as a fan remembers them; where a maker changed something in the middle of a season the next season carries it. No maker's mark, no sponsor. No THREE import here. */
export function period(year){ const y=year|0; return y<=0||y>=2020?6:y>=2010?5:y>=2000?4:y>=1992?3:y>=1986?2:y>=1980?1:0; }
export const PERIODS=["1974-79","1980-85","1986-91","1992-99","2000-09","2010-19","2020-"];

/* THE PALETTE of the small parts (an index of four bits a part, r3d-bike.js; 0 = the team's own colour, 4 = gold; for a fender 4 = the accent colour) */
export const PAL=["#ffffff","#17181c","#e4e1d8","#a4a8af","#b98a2f","#b01a19","#1d4aa0","#3f9433","#e6b50d","#d4601b","#5d6066","#c4c8ce","#5b2c8f","#17868d","#cf2f7c","#7a4a26"];
const P={team:0,black:1,white:2,alloy:3,gold:4,red:5,blue:6,green:7,yellow:8,orange:9,grey:10,chrome:11,purple:12,teal:13,pink:14,tan:15};

/* the makes by their colour on today's boxes (art.js MK: the picture gets a colour, not a name) */
const MAKE={"#d62828":"Honda","#1f4fc4":"Yamaha","#57b947":"Kawasaki","#f2cf1d":"Suzuki","#ff7a1a":"KTM","#f2f4f8":"Husqvarna","#a8101c":"GasGas","#e6dcc0":"Maico","#7d1f1f":"CZ","#a8adb5":"Bultaco","#26292e":"Can-Am","#c3102a":"Beta","#ef7d22":"Penton",
  "#1b1b1e":"Triumph","#121214":"Harley","#c8101e":"Ducati","#2c5d9c":"ATK","#d9262e":"Montesa","#8cc63f":"Cannondale","#1f6f5c":"Greeves","#3a3a44":"","#b01c2e":"Cagiva","#55555f":"Islo","#222226":"AJS","#6b6f7a":""};
export const makeOf=hex=>MAKE[String(hex||"").toLowerCase()]||"";

/* from this year on: [year, the plastics, the second colour, frame, seat, rims, engine, fenders, printed design (0 a band, 1 blocks, 2 stripes, 3 a wedge)] */
const T={
  Honda:[[0,"#c0201b","#e9e4d6",P.alloy,P.black,P.alloy,P.alloy,0,2],[1978,"#c81d1a","#ece8dc",P.red,P.black,P.alloy,P.alloy,0,3],[1981,"#cc1d1b","#f0ede4",P.red,P.black,P.gold,P.black,0,3],[1984,"#cf1f1d","#ece9e2",P.red,P.blue,P.gold,P.black,0,3],[1986,"#d2201e","#eceae4",P.red,P.blue,P.alloy,P.black,0,3],
    [1992,"#d8231f","#6a34a0",P.red,P.purple,P.alloy,P.alloy,0,2],[1995,"#d2211f","#efece6",P.red,P.black,P.alloy,P.alloy,0,0],[1997,"#d2211f","#f0eee8",P.alloy,P.black,P.alloy,P.alloy,0,0],[2000,"#d42422","#f2f0ea",P.alloy,P.black,P.alloy,P.alloy,0,0],[2010,"#d62828","#f2f2f6",P.alloy,P.black,P.black,P.alloy,0,0]],
  Yamaha:[[0,"#e7e3d8","#b81f1b",P.black,P.black,P.alloy,P.alloy,0,2],[1975,"#eeb008","#16171a",P.black,P.black,P.alloy,P.alloy,0,1],[1978,"#f0b207","#16171a",P.black,P.black,P.gold,P.alloy,0,1],[1980,"#f1b408","#17181b",P.black,P.black,P.gold,P.black,0,1],[1985,"#e9e7df","#c41f1c",P.red,P.red,P.gold,P.black,0,1],
    [1989,"#ebe9e2","#c9201e",P.alloy,P.red,P.alloy,P.black,0,2],[1992,"#edebe5","#c22f84",P.alloy,P.purple,P.alloy,P.alloy,0,2],[1996,"#2350b4","#eceaf0",P.alloy,P.black,P.alloy,P.alloy,0,1],[2000,"#1f4fc4","#f0f0f4",P.alloy,P.black,P.blue,P.alloy,0,1],[2010,"#1f4fc4","#f2f2f6",P.alloy,P.black,P.black,P.alloy,0,1]],
  Suzuki:[[0,"#efc215","#1b2b5c",P.black,P.black,P.alloy,P.alloy,0,2],[1978,"#f1c514","#17181b",P.black,P.black,P.alloy,P.black,0,2],[1981,"#f2ca17","#20489c",P.blue,P.black,P.gold,P.black,0,2],[1984,"#f3cd18","#2150ac",P.white,P.blue,P.gold,P.black,0,2],[1988,"#f4d01a","#2455b4",P.white,P.blue,P.alloy,P.black,0,2],
    [1992,"#f4d41b","#5a35a4",P.blue,P.blue,P.alloy,P.alloy,0,3],[1996,"#f3d01c","#1d1e22",P.black,P.blue,P.alloy,P.alloy,0,3],[2000,"#f3cf1c","#1b1c20",P.black,P.black,P.alloy,P.alloy,0,3],[2010,"#f2cf1d","#16161c",P.alloy,P.black,P.black,P.alloy,0,3]],
  Kawasaki:[[0,"#4fa53a","#ece8dc",P.black,P.black,P.alloy,P.black,0,0],[1980,"#50ab3b","#ece9de",P.green,P.black,P.alloy,P.black,0,0],[1985,"#52b03d","#ebe9e2",P.green,P.blue,P.alloy,P.black,0,3],[1989,"#54b43f","#2246a4",P.black,P.blue,P.alloy,P.alloy,0,3],[1992,"#56b841","#5c2e96",P.black,P.purple,P.alloy,P.alloy,0,1],
    [1996,"#56b843","#17181c",P.black,P.black,P.alloy,P.alloy,0,3],[2000,"#57b945","#17181c",P.black,P.black,P.alloy,P.alloy,0,3],[2010,"#57b947","#16161c",P.alloy,P.black,P.black,P.alloy,0,3]],
  KTM:[[0,"#c4431c","#ece7da",P.black,P.black,P.alloy,P.alloy,2,2],[1980,"#bf231d","#ece9de",P.black,P.black,P.gold,P.alloy,2,2],[1984,"#e8e6de","#bb231f",P.blue,P.blue,P.alloy,P.alloy,0,2],[1989,"#ebe9e2","#7a2f8e",P.white,P.purple,P.alloy,P.alloy,0,1],[1996,"#ea6a16","#4a2a86",P.black,P.purple,P.alloy,P.alloy,0,3],
    [1999,"#ee6f17","#1a1b1f",P.black,P.black,P.alloy,P.alloy,0,3],[2006,"#f27318","#1a1b1f",P.orange,P.black,P.black,P.alloy,0,3],[2010,"#ff7a1a","#16161c",P.orange,P.black,P.black,P.alloy,0,3]],
  Husqvarna:[[0,"#a71f1b","#c4c7cc",P.alloy,P.black,P.alloy,P.alloy,2,0],[1979,"#b5211d","#ece8dc",P.black,P.black,P.alloy,P.alloy,2,0],[1983,"#e9e6dc","#1f4a9c",P.alloy,P.blue,P.gold,P.alloy,0,2],[1992,"#eae8e0","#1f4aa2",P.black,P.blue,P.alloy,P.alloy,0,2],[2000,"#eceae4","#c8242a",P.black,P.black,P.alloy,P.alloy,0,2],[2014,"#f2f4f8","#183a8c",P.blue,P.black,P.black,P.alloy,0,2]],
  Maico:[[0,"#dfc774","#1d1e22",P.black,P.black,P.alloy,P.alloy,2,2],[1977,"#b3241c","#ece6d6",P.black,P.black,P.alloy,P.alloy,2,0],[1980,"#bd241c","#efe9da",P.black,P.black,P.gold,P.alloy,0,0]],
  CZ:[[0,"#9b211c","#d2cbb4",P.black,P.black,P.alloy,P.alloy,3,0]],
  Bultaco:[[0,"#b2301c","#dcd7c8",P.black,P.black,P.alloy,P.alloy,3,0],[1976,"#274f96","#e6e2d6",P.black,P.black,P.alloy,P.alloy,2,0]],
  Montesa:[[0,"#b9211c","#e6e2d6",P.black,P.black,P.alloy,P.alloy,3,2]],
  "Can-Am":[[0,"#1b1c20","#e6b80f",P.black,P.black,P.alloy,P.black,4,2],[1980,"#d9601c","#1b1c20",P.black,P.black,P.alloy,P.black,1,2]],
  Penton:[[0,"#cf5f1c","#ece6d6",P.black,P.black,P.alloy,P.alloy,1,0]],
  Harley:[[0,"#1a1a1d","#d9661c",P.black,P.black,P.alloy,P.alloy,4,2]],
  ATK:[[0,"#e8e6de","#2c5d9c",P.blue,P.blue,P.alloy,P.alloy,0,2]],
  Cagiva:[[0,"#b81f24","#ece9de",P.black,P.black,P.alloy,P.alloy,0,2]],
  Cannondale:[[0,"#1f57b4","#e8c21a",P.alloy,P.black,P.black,P.alloy,0,2]],
  Greeves:[[0,"#2a5e9c","#d9d4c4",P.blue,P.black,P.alloy,P.alloy,3,0]], AJS:[[0,"#1d1e22","#c9a24a",P.black,P.black,P.alloy,P.alloy,3,2]], Triumph:[[0,"#1d1e22","#d8d4c8",P.black,P.black,P.alloy,P.alloy,3,2]], Ducati:[[0,"#b91f1c","#e6e2d6",P.black,P.black,P.alloy,P.alloy,2,0]], Islo:[[0,"#d1a21c","#1d1e22",P.black,P.black,P.alloy,P.alloy,3,2]]
};
/* a bike whose maker no source gives: a plain tank in one of the quiet colours a private rider's bike had, by his name */
const PLAIN=[["#d9d3c2","#1d1e22"],["#1f3f77","#d8d4c8"],["#23252a","#cfcabc"],["#8f2620","#ddd7c6"],["#b8bcc2","#1d1e22"]];
const hash=s=>{ let h=2166136261; s=String(s||""); for(let i=0;i<s.length;i++) h=Math.imul(h^s.charCodeAt(i),16777619)>>>0; return h>>>0; };

/* what the bike of this maker looked like in this year: {c, a, frame, seat, rim, eng, fend, sty} or null (today) */
export function bikeLook(hex,year,name){
  const p=period(year); if(p>=6) return null; const m=makeOf(hex); let t=T[m], r;
  if(!t){ if(m) return {make:m,c:hex,a:null,frame:P.black,seat:P.black,rim:p<5?P.alloy:P.black,eng:P.alloy,fend:0,sty:hash(m)%4};
    const q=PLAIN[hash(name+"|pl")%PLAIN.length]; return {make:"",c:p<4?q[0]:hex,a:p<4?q[1]:null,frame:p<4?P.black:P.alloy,seat:P.black,rim:p<5?P.alloy:P.black,eng:P.alloy,fend:p<1?2:0,sty:hash(name)%4}; }
  r=t[0]; for(const q of t) if(year>=q[0]) r=q;
  return {make:m,c:r[1],a:r[2],frame:r[3],seat:r[4],rim:r[5],eng:r[6],fend:r[7],sty:r[8],mono:m==="Yamaha"&&year>=1975};   /* (mono: one shock hidden under the tank while everybody else still had two) */
}
/* the race's riders in the colours of their year; today's races get their own list back, untouched. base = the colour of today's boxes (the maker's sign for everybody who asks by colour), mk = the maker */
export function dressList(list,year){
  if(period(year)>=6||!list) return list;
  return list.map(R=>{ const L=bikeLook(R.color,year,R.name||R.num); return L?Object.assign({},R,{base:R.color,mk:L.make,color:L.c,accent:L.a||R.accent,look:L}):R; });
}
/* the small parts' colours as one number (engine and fenders: the first eight of the palette) for the bike's shader (r3d-bike.js colorBike): frame, seat, rims, engine, fenders above the ten bits it already carries */
export const packLook=(L,frame)=>L?64*((frame==null?L.frame:frame)&15)+1024*((L.seat&15)+16*(L.rim&15)+256*(L.eng&7)+2048*(L.fend&7)):0;

/* the plates' colours of the class (the background and the figures): the open class outdoors ran yellow plates with black figures until it ended in 1993, the 250s white with black */
export function plateOf(year,outdoor){ const p=period(year); if(p>=6) return null; return outdoor&&(year|0)<=1993?{bg:"#dca70c",fg:"#141418"}:p<=1?{bg:"#d3cebf",fg:"#17171b"}:{bg:"#cbc8bf",fg:"#121216"}; }
