/* MOTOCROSS WAR 3D - THE LOOKS OF A YEAR, the small things (owner: era looks). What the walls, the crowd, the crew and the show carry of a season that the bikes' tables (r3d-era.js,
   r3d-era-bike.js, r3d-era-livery.js) and the old-days table (r3d-olddays.js) do not:
     clothWords(year)   the words on the cloths hung on the stadium wall (r3d-stadium-bake.js wallTex): no slang before its time, never a war word, no company's name
     sendWord(year)     the slang of the boards: "flat out" before 2012, "send it" after ("full send" is a company's name)
     phonesUp(year)     whether a fan may hold up a phone (from 2008, as the stands do: r3d-people.js)
     eraPyro(P)         the opening show's flames and the darkened house only from 2008 (r3d-cams.js wraps createPyro with it)
     feathersUp(year)   feather flags on the floor only from 2000 (r3d-world.js)
     eraCrew(list,year) no hi-vis vest with its bands and no hard hat before 2000: shirts, polos and work jackets of the time (r3d-crew.js)
     gearWords(era)     the words printed on the jerseys, the trousers and the bikes' side panels, by the gear's era (r3d-gear.js)
     banWords(year)     the tall banners' words (r3d-stadium-art.js propsTex): the class of the time, no slang before its time
     canopyUp()         pop-up canopies in the paddock camp only from 1988 (the instant shelter came in 1983) (r3d-camp.js)
     siteUp(kind,year)  the furniture beside an outdoor track (r3d-site.js): pop-up tents from 1988, the medics' quad from 1985, the lamp towers from 1990
   Nothing random here, nothing the race model sees: what a saved race does is not changed. */
import {OLD} from "./r3d-olddays.js";
const since=(y,from)=>!(y>0)||y>=from;   /* (no year: today) */
const yNow=()=>OLD.cur().year|0;
export function clothWords(year){ return since(year|0,2012)?["SEND IT","BIG AIR","HOLESHOT","WHOOPS","GATE DROP","FLAT OUT","RACE DAY","MAIN EVENT"]:["FLAT OUT","BIG AIR","HOLESHOT","WHOOPS","SUPERCROSS","MAIN EVENT","RACE DAY","GATE DROP"]; }
export const phonesUp=year=>since(year|0,2008);
export const sendWord=year=>since(year|0,2012)?"SEND IT":"FLAT OUT";
/* the show of the house lights going down and the flame jets beside the gate belongs to the series of today; an older night opens with the house lights up and no fire.
   The same object r3d-pyro.js makes, with the same calls; in an older season set() does nothing (the riders are still introduced: r3d-pregate.js) */
export function eraPyro(P){ if(!P) return P; let on=false; return {set(g,h,k,d){ if(since(yNow(),2008)){ P.set(g,h,k,d); on=true; } }, end(){ if(on){ P.end(); on=false; } }}; }
export const feathersUp=year=>since(year|0,2000);
/* the crew of an older season: the vest with its silver bands (top 0) becomes a polo or a work jacket, the hard hat (cap 3) a cap; the colours those of plain shirts. A man who wears a card's
   clothes (r3d-crew.js CARDS) keeps them unless they are a vest: then he wears his own (his card is not used) */
const OLDTOP=["#e8e6e0","#7a1f24","#1d2a4a","#b8a47a","#5d7fa8","#3a3d46","#8a2a1c"], CREWK={post:1,usher:1,crew:1,sec:1,starter:1};
export function eraCrew(list,year,toLin){ if(since(year|0,2000)||!list) return list;
  list.forEach((p,i)=>{ if(!p||!p.lk||!CREWK[p.k]) return; let a=p.lk[0], b=p.lk[1]; const top=b%4, cap=Math.floor(a/16)%4;
    if(top!==0&&cap!==3) return; if(p.cd>=0){ if(top!==0) return; p.cd=-1; }
    if(top===0){ b+=i%3?2:3; p.jk=1; p.c=toLin(OLDTOP[(i*5+3)%OLDTOP.length]); }
    if(cap===3) a-=16*3;
    p.lk=[a,b]; });
  return list; }
/* the words on the gear: era 0 = until 1985 (plain knits and leathers: no slang), 1 = 1986 to 1995, 2 = from 1996. Twelve words each (r3d-gear.js reads them by index) */
const GW=[["MOTOCROSS","RACING","TEAM","CROSS","SPEED","MX","PRO","TROPHY","RACE","SCRAMBLES","MOTO","GP"],
  ["HOLESHOT","RACE DAY","MOTOCROSS","SUPERCROSS","WHOOPS","BERM","THROTTLE","RED DIRT","SCRUB","RACING","MX","PRO"],
  ["HOLESHOT","BIG AIR","FLAT OUT","MOTOCROSS","RACE DAY","ROOST CO","PINNED","SCRUB","WHOOPS","BERM","THROTTLE","RED DIRT"]];   /* (the tester: "GATE 13" on a helmet read as the rider's gate beside the TV's "Gate 3", as in r3d-gear.js) */
export const gearWords=era=>GW[era|0]||GW[2];
/* the tall banners: the class on the first (the 250 two-strokes until 2002, "SX" while the four-strokes joined them, 450 from 2009), the slang on the second; set: which atlas */
export function banWords(year){ const y=year|0, cg=since(y,2009)?2:since(y,2003)?1:0, sg=since(y,2012)?2:since(y,1990)?1:0;
  return {cls:["250","SX","450"][cg],a:["HOLE","BIG","SEND"][sg],b:["SHOT","AIR","IT"][sg],set:cg*3+sg}; }
export const banNow=()=>banWords(yNow());
export const canopyUp=()=>since(yNow(),1988);
/* the open-face helmet of the 1970s (r3d-rider-model.js addHelmet, when the old-days table says open): below the goggles the shell is painted as his bare jaw and cheeks
   (the front of the shell is already set back behind the face), the face takes more of the light, the chin bar is a mouth guard: a plate in front of the mouth that juts less */
export const openJaw=(dx,dy,dz)=>dx>0.34&&dy<-0.17;
export const openSkin=S=>[S[0]*0.46,S[1]*0.44,S[2]*0.42];
export const openGuard={jut:0.022,ru:0.007,rv:0.020,lit:1.45};
/* the furniture of an outdoor race day by its kind (r3d-site.js plan): what came later stays away from the older years */
const SITE={tent:1988,quad:1985,gen:1990};
export const siteUp=(kind,year)=>since(year|0,SITE[kind]||0);
