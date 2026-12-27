/* MOTOCROSS WAR 3D - THE LOOKS OF A YEAR (owner: era looks). What a season's picture wears that the old-days table (r3d-olddays.js, era(year)) does not carry itself:
     1. THE PLATES (plateCol, redOf): the class colours of the time. AMA rules: the Open / 500 cc class rode yellow plates with black numerals (outdoors 1974 to 1993, its last year), the
        250 cc and today's premier class white with black; the red plate is a thing of 2000 and later: before that nobody wore one. 2000-2006 supercross gave it to the reigning champion
        (the number 1), the outdoor series to the points leader; 2007-2011 both series gave it to the champion; from 2012 the points leader wears it in both (game.js shows the same years).
     2. TWO-STROKES AND FOUR-STROKES (twoOf, ERA_VS): every bike a two-stroke until 2001, half the field in 2002-2003 (the same riders whose engines the sound plays as two-strokes:
        mxsound.js twoOf), four-strokes from 2004. The expansion chamber is built into every bike of those years (r3d-olddays.js dressPipe, part mark ctl 8); the bike's vertex shader
        folds it away on a four-stroke (one bit per bike in the colour uniform: no extra draw call, no extra part).
     3. THE OLD FORK (fork, forkSteer, forkSlide, forkFar): right-way-up forks until 1988 (the first upside-down forks on production bikes came in 1989): thin chrome stanchions held by the
        clamps, fat natural-alloy sliders that carry the axle and slide up them, no plastic guards; the low front fender on the sliders over the tyre until 1976 (fenderLow); no caliper with a drum.
     4. THE FRAME (sparOf): round steel tubes before 1990, oval steel through 1996, the beam of today after.
     5. THE FAR BIKE (farOld): the same facts in the few triangles of the far bike (it is most of the field on the TV): round tank, twin shocks, the chamber.
   Pure data, small builders that take THREE and the model's helpers from their caller (K), as r3d-olddays.js does. Nothing here touches the race model: saved races ride as before. */
import {OLD,dressTank} from "./r3d-olddays.js";
import {lin} from "./r3d-util.js";

let Y=0, MXS=false;
/* the race on the screen (race3d.js setRace): its year and series */
export function eraRace(o){ Y=(o&&o.year)|0; MXS=/^mx/i.test(String(o&&o.series||"")); }
const yr=()=>Y||OLD.cur().year||0;

/* ---------------- 1. THE PLATES ---------------- */
const YELLOW={bg:"#d2a91c",fg:"#141416"};   /* (toned as the white plate is: #c8c4ba, no glow on the TV) */
export function plateCol(){ const y=yr(); return MXS&&y>=1974&&y<=1993?YELLOW:null; }
export function redOf(red,one){ const y=yr(); if(!y||y>=2012) return !!red; if(y<2000) return false; if(MXS&&y<=2006) return !!red; return !!one; }
export const isOne=R=>parseInt(R&&R.num,10)===1;

/* ---------------- 2. TWO-STROKES ---------------- */
export function twoP(){ const y=yr(); return y>0?(y<=2001?1:y<=2003?0.5:0):0; }
export function twoOf(i){ const P=twoP(); return P>=1?1:((((i*0.7548776662+0.2)%1)<P)?1:0); }
export const PIPE_CTL=8;
/* (the bike's vertex shader: bkCt = the part's mark, the bike's colour uniform w carries 256 for a two-stroke) */
export const ERA_VS="\nif(bkCt>7.5&&bkCt<8.5&&uBkC[int(instanceColor.r)].w<255.5) transformed=vec3(0.0);";

/* ---------------- 3. THE OLD FORK ---------------- */
const KM=(hex,mt,rg,ao)=>({c:lin(hex),mt:mt,rg:rg,tint:0,ao:ao==null?1:ao,kind:0});
const CHROME=KM("#d4d7dc",0.96,0.12), ALLOY=KM("#a9acb1",0.82,0.44), CAPM=KM("#8f9298",0.88,0.30);
/* null = the inverted fork of today; else the stanchion's and the slider's radius (m), the slider's top (m up the fork from the axle) */
export function fork(){ const E=OLD.cur(); if(!E.cfork) return null; return E.year<=1979?{rs:0.0180,rl:0.0255,top:0.33}:{rs:0.0200,rl:0.0275,top:0.34}; }
export function lowFender(){ return !!OLD.cur().lowF; }
const seg=(d,TV)=>d>=2?14:d===1&&!TV?8:6;
/* the steer group: the stanchions from inside the slider (s 0.20) through both clamps, their caps, the bottom clamp's grip */
export function forkSteer(K,B,d,TV){ const F=fork(), {rod,withMat,forkPt,FRK}=K, sg=seg(d,TV), zf=0.105;
  for(const sd of [-1,1]){ const z=sd*zf;
    B.add(rod(forkPt(0.20).setZ(z),forkPt(FRK.UP1).setZ(z),F.rs,F.rs,sg,d<2),withMat(CHROME,{ao:1}));
    if(d>=1) B.add(rod(forkPt(FRK.UP1-0.004).setZ(z),forkPt(FRK.UP1+0.014).setZ(z),F.rs+0.0025,F.rs+0.0015,sg),withMat(CAPM,{ao:0.9}));
    if(d>=2) B.add(rod(forkPt(FRK.LO-0.020).setZ(z),forkPt(FRK.LO+0.022).setZ(z),F.rs+0.011,F.rs+0.011,sg),withMat(K.MAT.anod,{ao:0.9})); }
}
/* the fork group (one leg, sd = side): the slider, a little fatter at the axle, and the dust wiper at its top */
export function forkSlide(K,B,d,TV,sd,zf){ const F=fork(), {rod,withMat,forkPt}=K, sg=seg(d,TV), z=sd*zf;
  B.add(rod(forkPt(-0.035).setZ(z),forkPt(F.top).setZ(z),F.rl*1.07,F.rl,sg,false),withMat(ALLOY,{ao:0.95}));
  if(d>=1) B.add(rod(forkPt(F.top-0.004).setZ(z),forkPt(F.top+0.020).setZ(z),F.rs+0.0065,F.rs+0.0035,sg),withMat(K.MAT.black,{ao:0.85}));
}
/* the low front fender (to 1976): a band in the team colour 4 cm over the tyre, from 45 degrees in front of the top to the axle's height behind, riding with the wheel; an outer face, an inner
   one and a lip turned down on each side (what the eye reads as a fender from the side) */
export function fenderLow(K,B,d,TV){ const {THREE,withMat,MAT,FA,WR}=K, n=d>=2?16:d===1&&!TV?10:6, r=WR+0.040, hw=0.064, lip=0.024, t0=2.15, tl=2.40;
  const flip=g=>{ const ix=g.index.array; for(let i=0;i<ix.length;i+=3){ const a=ix[i+1]; ix[i+1]=ix[i+2]; ix[i+2]=a; } const N=g.attributes.normal.array; for(let i=0;i<N.length;i++) N[i]=-N[i]; return g; };
  for(const inner of [false,true]){ const g=new THREE.CylinderGeometry(r-(inner?0.003:0),r-(inner?0.003:0),hw*2,n,1,true,t0,tl); g.rotateX(Math.PI/2); g.translate(FA.x,FA.y,0); if(inner) flip(g);
    B.add(g,withMat(MAT.guard,{ao:inner?0.62:1})); }
  if(d>=1||!TV) for(const sd of [-1,1]){ const g=new THREE.RingGeometry(r-lip,r,n,1,t0-Math.PI/2,tl); if(sd<0) flip(g); g.translate(FA.x,FA.y,sd*hw); B.add(g,withMat(MAT.guard,{ao:0.85})); }
}
/* the far bike's fork: chrome stanchions, alloy sliders (no guards) */
export function forkFar(K,B){ const F=fork(), {rod,withMat,forkPt,FRK}=K, zf=0.105;
  for(const sd of [-1,1]){ const z=sd*zf; B.add(rod(forkPt(F.top-0.02).setZ(z),forkPt(FRK.UP1).setZ(z),F.rs,F.rs,4,true),withMat(CHROME)); B.add(rod(forkPt(-0.02).setZ(z),forkPt(F.top).setZ(z),F.rl*1.05,F.rl,4,true),withMat(ALLOY)); }
}

/* ---------------- 4. THE FRAME ---------------- */
/* the spar rows [x, y, z, height]: round tubes of 34 mm before 1990, oval steel (0.7 of the beam) through 1996 */
export function sparOf(S){ const t=OLD.cur().tube; if(!t) return S; return S.map(r=>[r[0],r[1],r[2],t===2?0.034:r[3]*0.7]); }
export function thinFrame(){ return !!OLD.cur().tube; }

/* ---------------- 5. THE FAR BIKE ---------------- */
export function farOld(K,B){ const E=OLD.cur(), {V,rod,withMat,MAT,sweep,BIKE}=K;
  if(E.roundTank) dressTank(K,B,0,true);
  if(E.twin) for(const z of [-0.165,0.165]) B.add(rod(BIKE.SHOCK_BOT.clone().setZ(z),BIKE.SHOCK_TOP.clone().setZ(z),0.022,0.022,4,true),withMat(MAT.steel));
  if(E.pipe&&K.HDR){ const H=[0,2,4,6,9].map(k=>K.HDR[k]).filter(Boolean).map(p=>V(p[0],p[1],p[2]+0.012)), rad=t=>0.0185+0.036*Math.pow(Math.sin(Math.PI*Math.min(1,Math.max(0,(t-0.08)/0.78))),1.2);
    B.add(sweep(H,rad,4,{per:1,caps:false}),withMat(MAT.exh,{ctl:PIPE_CTL})); }
}

/* ---------------- 6. THE WORDS ON THE WALL ---------------- */
/* the cloths hung on the stadium wall (r3d-stadium-bake.js wallTex): no slang before its time ("full send" is of the 2010s), never a war word */
export function clothWords(year){ const y=year|0; return y&&y<2012?["FLAT OUT","BIG AIR","HOLESHOT","WHOOPS","SUPERCROSS","MAIN EVENT","RACE DAY","PITS"]:["FULL SEND","BIG AIR","HOLESHOT","WHOOPS","SUPERCROSS","FLAT OUT","RACE DAY","MAIN EVENT"]; }

/* ---------------- 7. THE SILENCER ---------------- */
/* the two-stroke's small silencer of the old seasons (the model's MUF: its across scale and its length): slim and short in the seventies, slimmer than today's through the nineties */
export function mufScale(M){ if(M.SX0==null){ M.SX0=M.SX; M.SZ0=M.SZ; M.L0=M.L; } const E=OLD.cur(), k=E.old?(E.year<=1981?0.72:0.85):1;
  M.SX=M.SX0*k; M.SZ=M.SZ0*k; M.L=M.L0*(E.old&&E.year<=1981?0.80:1); }
/* phones held up in the crowd: from 2008 (r3d-people.js says the same for the stands) */
export const phonesUp=year=>!(year>0)||year>=2008;
