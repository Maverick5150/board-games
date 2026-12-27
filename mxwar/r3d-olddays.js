/* MOTOCROSS WAR 3D - THE OLD SEASONS (1972 to 1999): a race of 1978 looks and rides like 1978, not like 2025 in brown.
   One small table of facts per year (era(year)) and the pieces that read it. Nothing here touches the race model: places, times and saved races stay the engine's (the picture's own course, bikes and riders only).
   WHAT IT DOES
     1. THE TRACK (layout(L, year)): the picture's own copy of a template layout, made the size of its time: the longest flight is capped by the year (nobody clears 22 m before the late eighties, a double of 11 to 13 m in 1974-76),
        no triple before the mid-eighties, the faces lower, the rhythm lane rolled or doubled, the whoops small and a little wider apart, the turns flat (berms low). Researched tracks (traced from the maps) are left as they are.
     2. THE BIKE (bikeOf(year), dress*): twin shocks and short travel before 1981, an air-cooled finned cylinder and a round tank without radiators and shrouds, drum brakes (front before 1982, rear before 1985), a round front plate; the model
        files (r3d-bike-model.js, r3d-rider-model.js) read bikeOf() and call the builders here with their own helpers (K), so no brand shape and no new material is needed.
     3. THE RIDER (open-face helmets before 1981), RIDING (ride(year): how much he stands, scrubs, whips).
     4. THE PLACE (place(year)): no video screen in the bowl before 1998, plain rope and snow fence, fewer banners.
   SOURCES (own knowledge of the sport's history, the project's own research files and the facts a fan knows; every year's numbers are round on purpose):
     bikes: the 1974-1980 production machines were twin-shock (Yamaha's mono-shock came to the works in 1973-74 and the whole range in 1975 to 1976 on the YZ, kept out here for the look of the season: every rider on one bike family per year); the single-shock
     linkages that made 10 to 12 inches of travel (Honda Pro-Link, Suzuki Full Floater, Kawasaki Uni-Trak, Yamaha Monocross) arrived in 1981-82; water cooling spread through 1983 to 1986; rear disc brakes 1984-86; open-face helmets with a peak
     and a mouth guard were the rule until about 1980 (full-face chin bars after); supercross: 1974 the Los Angeles Coliseum, 1975-76 the Astrodome and Daytona, the Kingdome from 1976, the first triples in the late eighties; video boards in the stadiums in the middle nineties.
   Pure data and small functions: no THREE import here (the geometry builders get THREE from their caller). */
const clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t;
const TAB={};
/* the facts of a year: the table walks in steps so that two neighbouring years never look the same, and nothing is a switch on one day of the year */
export function era(year){
  const y=year|0; if(!(y>0)) return NOW; if(TAB[y]) return TAB[y];
  const o=Object.assign({},NOW,{year:y});
  if(y>=2000){ o.pipe=y<=2003; TAB[y]=o; return o; }   /* (2000-2003: the two-strokes of the last years, r3d-era.js twoOf: half the field in 2002-2003) */
  o.old=true;
  /* the longest flight the picture lets a bike fly (m, lip to touch): the stadium's big double of 1974 to the triples of the nineties */
  o.flight=y<=1976?14:y<=1979?15:y<=1981?16:y<=1983?17.5:y<=1985?19.5:y<=1987?21:y<=1989?22.5:y<=1993?24:y<=1996?25:26;
  o.hk=clamp(o.flight/25,0.5,1);                                 /* how high the faces and the rhythm mounds stand compared with today's */
  o.triple=y>=1986; o.rhythmMax=y<=1981?1:y<=1989?2:3;           /* the biggest way a rhythm lane's mounds are taken: 1 = rolled over, 2 = doubles, 3 = triples */
  o.whoopH=y<=1981?0.42:y<=1985?0.52:y<=1989?0.62:y<=1993?0.70:0.75; o.whoopSp=y<=1985?5.0:y<=1993?4.6:4.2;
  o.berm=y<=1979?0.45:y<=1985?0.8:y<=1991?1.05:y<=1996?1.3:1.5;  /* flat turns: the dirt was ridden where it lay */
  o.vtop=y<=1979?12.8:y<=1985?13.8:y<=1991?14.8:y<=1996?15.3:15.5; o.acc=y<=1979?0.50:y<=1985?0.58:y<=1991?0.64:y<=1996?0.69:0.72;
  /* the bike */
  o.twin=y<=1980; o.travel=y<=1974?0.12:y<=1977?0.16:y<=1980?0.19:y<=1981?0.24:y<=1984?0.27:y<=1989?0.29:0.30; o.sag=o.travel*0.33;
  o.air=y<=1981; o.drumF=y<=1983; o.drumR=y<=1986; o.roundPlate=y<=1984; o.roundTank=y<=1981; o.longSeat=y<=1986; o.pipe=y<=2003;
  o.cfork=y<=1988; o.lowF=y<=1976; o.tube=y<=1989?2:y<=1996?1:0;   /* (r3d-era.js: the right-way-up fork to 1988, the low front fender to 1976, steel tubes for the frame: round to 1989, oval to 1996) */
  o.open=y<=1980; o.mouth=y<=1980;                              /* open-face helmet, peak and mouth guard */
  /* the style (r3d-style.js carries the man; this is the time): how much he stands, how rarely he scrubs, when a whip is ridden at all */
  o.stand=y<=1979?0.45:y<=1985?0.62:y<=1991?0.8:0.95; o.scrub=y<=1989?0:y<=1994?0.35:y<=1997?0.7:1; o.whip=y<=1989?0:y<=1993?0.3:y<=1996?0.6:1; o.feet=y<=1985?1:y<=1992?0.7:0.5;
  /* the finish line tricks: heel-clickers in the seventies, no-footers in the early nineties (ridden over the last jump, only the winner, only in a stadium or on a straight) */
  o.heel=y>=1976&&y<=1989; o.nofoot=y>=1989&&y<=1999;
  /* the place */
  o.wall=y>=1998; o.bales=y<=1995; o.rope=y<=1977; o.snow=y<=1985; o.banner=y<=1979?0.35:y<=1986?0.55:y<=1992?0.75:y<=1997?0.9:1;
  TAB[y]=o; return o;
}
const NOW={year:0,old:false,flight:99,hk:1,triple:true,rhythmMax:3,whoopH:0.75,whoopSp:4.2,berm:1.5,vtop:15.5,acc:0.72,twin:false,travel:0.30,sag:0.10,air:false,drumF:false,drumR:false,roundPlate:false,roundTank:false,longSeat:false,pipe:false,cfork:false,lowF:false,tube:0,open:false,mouth:false,
  stand:1,scrub:1,whip:1,feet:0.5,heel:false,nofoot:false,wall:true,bales:false,rope:false,snow:false,banner:1};
let CUR=NOW;
/* the era of the race on the screen (race3d.js setRace) and a tag for the geometry caches (a bike built for 1978 is not the bike of 2025) */
export const OLD={
  set(year){ CUR=era(year); return OLD.tag(); },
  cur(){ return CUR; },
  tag(){ return CUR.old?"o"+(CUR.twin?"t":"m")+(CUR.air?"a":"w")+(CUR.drumF?"f":"d")+(CUR.drumR?"r":"d")+(CUR.open?"h":"f")+(CUR.roundTank?"k":"p")+(CUR.longSeat?"s":"n")+(CUR.cfork?"c":"u")+(CUR.lowF?"l":"")+CUR.tube:(CUR.pipe?"p":""); },
  era:era
};

/* ---------------- 1. THE TRACK ---------------- */
const J=o=>JSON.parse(JSON.stringify(o));
/* layout(L, year) -> a new layout (never the picked one: it is cached by the layouts file) or L itself for a year without changes, a researched track (traced obstacles or measured ground) */
export function layout(L,year){
  const E=era(year); if(!E.old||!L||!L.features||L.shared||L.prof) return L;
  const out=J(L), outdoor=L.kind==="outdoor", fk=outdoor?1.15:1, cap=E.flight*fk, capGap=cap*0.9-1.4;
  out.berm=Math.min(out.berm||1.5,E.berm); out.vtop=Math.min(out.vtop||(outdoor?23:15.5),outdoor?E.vtop*1.45:E.vtop); out.acc=Math.min(out.acc||0.72,E.acc); out.era=E.year;
  const hk=E.hk, sc=(v,lo)=>v==null?v:v*lerp(lo,1,hk);
  out.features=out.features.map(f=>{
    if(f.k==="jump"&&!f.table){
      if(f.peak!=null){ const g=f.peak-f.lip; if(g>capGap){ const k=capGap/g, down=f.s1-f.peak; f.peak=f.lip+g*k; f.touch=f.peak+1.4; f.s1=f.peak+down; if(f.big&&cap<19) f.big=false; } }
      else if(f.gap!=null&&f.gap>capGap){ f.gap=capGap; if(f.big&&cap<19) f.big=false; }
      if(f.mid&&!E.triple){ delete f.mid; if(/triple/i.test(f.name||"")) f.name="The big double"; }
      f.h=sc(f.h||2,0.6); if(f.hl!=null) f.hl=sc(f.hl,0.65); return f; }
    if(f.k==="jump"&&f.table){ const tcap=Math.max(5,cap-9);
      if(f.end!=null){ const d=(f.end-f.lip)-tcap; if(d>0){ f.end-=d; f.s1-=d; if(f.touch!=null) f.touch-=d; } } else if(f.top>tcap) f.top=tcap;
      f.h=sc(f.h||1.7,0.6); return f; }
    if(f.k==="rhythm"&&E.rhythmMax===1){ const n=Math.max(4,(f.combo||[2,2,3]).reduce((a,b)=>a+b,0)), sp=6.4; return {k:"rollers",from:f.from,to:f.from+n*sp,n:n,h:0.34+0.1*hk,name:"The rollers"}; }   /* (before 1982 a lane of mounds was a row of bumps, ridden through) */
    if(f.k==="rhythm"){ f.h=sc(f.h||1.35,0.55); f.combo=(f.combo||[2,3,2]).map(c=>Math.min(c,E.rhythmMax)); f.sp=Math.max(f.sp||5.6,E.year<=1985?6.2:5.8); return f; }
    if(f.k==="whoops"){ f.h=outdoor?Math.min(f.h||0.5,E.whoopH*0.75):E.whoopH; f.sp=Math.max(f.sp||0,E.whoopSp); delete f.n; return f; }
    if(f.k==="step"){ f.h1=sc(f.h1||1.1,0.6); f.h2=sc(f.h2||2.1,0.5); return f; }
    if(f.k==="rollers"){ f.h=sc(f.h||0.8,0.6); return f; }
    return f; });
  return out;
}

/* ---------------- 2. THE BIKE: pieces the model files ask for with their own helpers (K = {THREE, Builder, V, Tm, rod, sweep, blob, lathe, cyl, withMat, MAT, loft, superSec}) ---------------- */
const TAU=Math.PI*2;
/* the twin shocks of the seventies: two long dampers with chrome springs leaning forward from the swingarm to the frame behind the seat, a gas reservoir on none of them (built along +Y of a unit bone, like the mono-shock) */
export function twinShock(K,Lm){
  const {THREE,Builder,V,Tm,cyl,withMat,MAT,sweep,lathe}=K, B=new Builder(), sq=new THREE.Matrix4().makeScale(1,1/Lm,1);
  const put=(g,mat,m)=>B.add(g,K.withMat(mat,{m:m?sq.clone().multiply(m):sq.clone(),uv:"none",noGrad:true}));
  for(const z of [-0.165,0.165]){
    put(cyl(0.0185,0.0185,0.20,8),MAT.shockB,Tm(0,0.10,z)); put(cyl(0.0090,0.0090,0.20,6),MAT.steel,Tm(0,0.30,z));           /* body, rod */
    put(cyl(0.0230,0.0230,0.012,8),MAT.steel,Tm(0,0.215,z)); put(cyl(0.0230,0.0230,0.012,8),MAT.steel,Tm(0,Lm-0.04,z));      /* spring seats */
    put(cyl(0.0170,0.0170,0.030,8),MAT.steel,Tm(0,0.0,z,PI2)); put(cyl(0.0150,0.0150,0.030,8),MAT.steel,Tm(0,Lm-0.012,z,PI2));  /* the eyes */
    const y0=0.226, y1=Lm-0.052, nr=9, rb=[]; for(let k=0;k<=nr;k++) rb.push([k%2?0.0345:0.0270,y0+(y1-y0)*k/nr]);
    put(lathe(rb,8),MAT.chrome||MAT.upper,Tm(0,0,z)); }
  return B.geometry();
}
const PI2=Math.PI/2;
/* the air-cooled cylinder: a tall finned barrel and head leaning a little forward, with the fins as thin rings (it replaces the radiator's place on the bike) */
export function dressAir(K,B,d,TV){
  const {V,Tm,cyl,withMat,MAT,lathe}=K, la=0.13, c=V(0.076,0.545,0), ax=V(Math.sin(la),Math.cos(la),0);
  const nf=d>=2?9:d===1&&!TV?7:5, fin=[[0.001,0]]; for(let k=0;k<nf*2;k++){ const t=k/(nf*2-1); fin.push([k%2?0.088:0.100,t*0.205]); } fin.push([0.001,0.205]);
  const p=c.clone().addScaledVector(ax,0.045);
  B.add(lathe(fin,d>=2?16:8),withMat(MAT.cyl,{m:Tm(p.x,p.y,0,0,0,-la),uv:"none",ao:0.8}));
  B.add(lathe(fin.map(q=>[q[0]*1.05,q[1]*0.52]),d>=2?16:8),withMat(MAT.head,{m:Tm(p.x+ax.x*0.205,p.y+ax.y*0.205,0,0,0,-la),uv:"none",ao:0.8}));
}
/* a round steel tank in the team colour on the top tubes: a fat teardrop, wide at the front, a chrome cap, a knee pad of black rubber on each side */
export function dressTank(K,B,d,TV){
  const {V,Tm,blob,withMat,MAT,lathe}=K;
  B.add(blob(0.215,0.095,0.100,2.2,d>=2?8:5,d>=2?16:9),withMat(MAT.plastic,{m:Tm(0.175,0.985,0,0,0,-0.20),ao:0.95}));
  if(d>=1) B.add(lathe([[0.030,0],[0.030,0.012],[0.024,0.018],[0.001,0.018]],d>=2?12:8),withMat(MAT.cap,{m:Tm(0.215,1.082,0,0,0,-0.1),uv:"none"}));
  if(d>=2) for(const sd of [-1,1]) B.add(blob(0.075,0.050,0.014,2.5,4,8),withMat(MAT.rubber,{m:Tm(0.150,0.980,sd*0.100,0,0,-0.20),uv:"none"}));
}
/* a drum brake: a wide round hub on the right of the wheel with its torque arm (it replaces the disc) */
export function dressDrum(K,B,rear,d,TV){
  const {V,Tm,withMat,MAT,rod,lathe,Zaxis}=K, R=rear?0.118:0.108, z=rear?0.052:0.046;
  const drum=lathe([[0.020,0],[R,0],[R+0.004,0.006],[R+0.004,0.034],[R-0.012,0.040],[R-0.030,0.040],[0.030,0.026],[0.020,0.020]],d>=2?24:12); drum.applyMatrix4(Zaxis); B.add(drum,withMat(MAT.hub,{m:Tm(0,0,z-0.002),uv:"none",noGrad:true}));
  B.add(rod(V(0.0,R*0.6,z+0.040),V(rear?-0.09:0.06,R*0.6+(rear?0.07:-0.20),z+0.040),0.0085,0.0085,5),withMat(MAT.aluD,{uv:"none"}));   /* the torque arm */
}
/* the expansion chamber of a two-stroke: the header swells into a fat tapered belly on the right of the engine (it lies over the thin header of the model, which stays inside it) */
export function dressPipe(K,B,d,TV){
  const {V,withMat,MAT,sweep}=K, H=K.HDR.map(p=>V(p[0],p[1],p[2]+0.012)), rad=t=>0.0185+0.036*Math.pow(Math.sin(Math.PI*Math.min(1,Math.max(0,(t-0.08)/0.78))),1.2)+0.004*t;
  B.add(sweep(H,rad,d>=2?12:d===1&&!TV?8:6,{per:d>=2?3:1,caps:false}),withMat(MAT.exh,{ao:0.9,ctl:8}));   /* (ctl 8: folded away on a four-stroke of 2002-2003, r3d-era.js ERA_VS) */
}
/* ---------------- 3. THE RIDER and the RIDING ---------------- */
/* how a rider of this year rides: the multipliers r3d-air.js / r3d-riding.js may apply (1 = today); never a rule that moves the model */
export function ride(year){ const E=era(year); return {stand:E.stand,scrub:E.scrub,whip:E.whip,feet:E.feet,heel:E.heel,nofoot:E.nofoot}; }
/* ---------------- 4. THE PLACE ---------------- */
export function place(year){ const E=era(year); return {wall:E.wall,bales:E.bales,rope:E.rope,snow:E.snow,banner:E.banner,old:E.old}; }
/* the ad boards of the old seasons, drawn over the modern strip (8 panels of PW x PH): painted plywood in dull flat colours with one plain word each, a rope-and-stake look in the first years; fewer words the earlier the year (era().banner) */
export function boards(x,PW,PH,year,R){
  const E=era(year), W=PW*8, cols=[["#d9d2bd","#2a2a26"],["#7d1f1c","#e8e0cc"],["#1d2c4a","#e6dcc0"],["#4b5b3a","#ece6d2"],["#c9b27a","#2b2418"],["#2b2b2b","#d8d0b8"],["#a8452a","#efe6cf"],["#cfc8b4","#7a1d1d"]],
    wd=["MOTOR OIL","SUPERCROSS","MOTOCROSS","RACE DAY","TIRES","SPARK PLUGS","PITS","CHAINS"], blank=Math.round((1-E.banner)*8*0.9);   /* (plain words of the trade: no company names) */
  x.save();   /* (in the caller's frame: the tall wall texture draws the boards in its lower row; a reset here painted them into the concrete row above, where the 1980s showed the boards of today) */
  for(let k=0;k<8;k++){ const c=cols[(k*3+year)%8], x0=k*PW, plain=((k*5+year)%8)<blank;
    x.fillStyle=plain?"#b9ae93":c[0]; x.fillRect(x0,0,PW,PH);
    x.globalAlpha=0.22; x.fillStyle="#3a2e1c"; for(let i=0;i<14;i++) x.fillRect(x0,R()*PH,PW,0.8+R()*1.4); x.globalAlpha=1;   /* the plank joints and the grain */
    if(!plain){ x.fillStyle=c[1]; x.font="bold "+Math.round(PH*0.42)+"px sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText(wd[(k+year)%8],x0+PW/2,PH*0.52,PW*0.9);
      if(E.year>=1982){ x.fillRect(x0+PW*0.08,PH*0.10,PW*0.84,PH*0.06); x.fillRect(x0+PW*0.08,PH*0.84,PW*0.84,PH*0.06); } } }
  x.restore();
}
