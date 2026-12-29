/* MOTOCROSS WAR 3D - THE INTERVIEW, A REAL TV INTERVIEW (number 15, rebuilt by E3 2026-12-27; the CEO: "the interview process is horrible ... make it look like a real race interview").
   View only: the model, the lap times and the saved races are never touched, nothing here uses the model's random draw (every choice is a hash of the rider's id and the race).
   WHAT IS ON THE STAGE: the rider STANDS beside his bike (the game's own rider, drawn from his joints with his boots planted: r3d-iv-man.js), helmet and tinted goggles on, no face is ever drawn; the reporter (a whole person, hair, jacket, a plain black
   microphone with a cube head) stands close to the lens' side, a mechanic or a team mate, crew who walk by and fans who wave behind a fence stand and move behind him; the set differs every time (8 set-ups: the finish line, the podium steps, beside the transporter, the
   fence with the fans, the team's tent, his bike with the mechanic, the start straight, walking and talking), with the stands or the hill soft behind (the game's own depth of field on the big tiers, the page's soft layer on the others).
   WHAT HE DOES: he breathes hard and it calms down; his hands are springs (wind-up and follow-through), one hand explains the pass, two the jump, a shrug, a look back at the track, a nod, a drink from a bottle, a hand to the helmet; the hand
   beats and the head follow the loudness and the pauses of his recorded voice (the level of the clip's own samples: V.interviewSay(level, ...)).
   THE CAMERA: shoulder high, chest to helmet, he stands in the right third and looks past the reporter's shoulder (the reporter's back and arm fill the left edge); a hand-held breath; a second angle (the reaction, from the other side, tighter) and a wide one of the set.
   createInterview(env) -> I: I.start(spec), I.stop(), I.on, I.i, I.J (his joints for poseRider), I.bikeM, I.ext[] ({i, J, bikeM}: team mates posed the same way), I.step(dt, T, level, talking, tone, ask, key), I.camera(shot, u) -> {eye, target, fov}.
   env = {THREE, scene, gy(x, z)}. The set is made once in start() (about 6,000 triangles, 12 draw calls) and taken out by stop(). */
import {createMan} from "./r3d-iv-man.js";
import {handsOfMan,HK_EXT,micSpot} from "./r3d-hand.js";   /* (2026-12-28: the hands that are hands: on his hip, pointing, a fist, on his chest) */
import {makeStatic} from "./r3d-iv-folk.js";
import {ivTruck} from "./r3d-iv-truck.js";   /* (2026-12-28: the team's truck) */
import {createIvCrew,dress,hex,jacket,lin,prepareFans,seatFans,POSES,CAMR,CAMS} from "./r3d-iv-fans.js";
const PI=Math.PI;
function hash(s){ let h=2166136261; s=String(s); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function rng(seed){ let a=seed>>>0||1; return ()=>{ a=(a+0x6D2B79F5)|0; let t=Math.imul(a^a>>>15,1|a); t=(t+Math.imul(t^t>>>7,61|t))^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const clamp=(x,a,b)=>x<a?a:x>b?b:x, sst=(a,b,x)=>{ const t=clamp((x-a)/((b-a)||1e-9),0,1); return t*t*(3-2*t); }, lerp=(a,b,t)=>a+(b-a)*t;
const SKINS=[[0.93,0.76,0.62],[0.86,0.66,0.50],[0.78,0.57,0.42],[0.66,0.46,0.32],[0.52,0.35,0.24],[0.96,0.80,0.68]];
const JACKETS=[0x23415f,0x5b2f2f,0x2c4a3a,0x3a3a40,0x7a6a3c,0x1d2c4a,0x4a3a58,0x6a2d1c], HAIRS=[0x2a1d14,0x15110f,0x5a4026,0x8a6a3a,0x1c1612,0x6a5a4a], TROUS=[0x23262c,0x30343b,0x4a4538,0x1f2733], TEAM_NAMES=0;
const SETUPS=["finish","podium","truck","fence","tent","bike","start","walk"];
/* what each set-up needs of the ground: where along the lap (a share of it; the finish is the end of the lap), how far from the track's middle (m, tried on both sides), the lens' height above ground */
const WHERE={ finish:[0.985,[9,11]], podium:[0.93,[10,12]], truck:[0.50,[12,16]], fence:[0.20,[9,12]], tent:[0.65,[11,15]], bike:[0.30,[8,10]], start:[0.015,[7,9]], walk:[0.40,[0,6]] };
export const WHERE_OF=(k)=>WHERE[SETUPS[k%SETUPS.length]];
export const SETUP_NAMES=SETUPS;
/* WHERE A STAGE MAY STAND (the lead, 2026-12-27). The track as a field of distances (from the edge of its dirt, 1 m cells, worked out once for a track);
   stageFit: whether the stage fits at (x, z) with the lens toward (cx, cz): he, his bike, the reporter, the mechanic, the team mates, their bikes and the lanes of the crew who walk by,
   all clear of the dirt (a tuff block's width more); in a stadium on its floor (5 m inside its edge, the lens too) with at least 16 m of floor behind him before the stands
   (people there, never a wall in his face), best 26 to 58 m. Returns a cost to add (0: good) or -1 (not here). anySteps: the best place anywhere near (x0, z0), when the set-up's own place has none */
function* fieldSteps(C){ if(C._ivTF) return C._ivTF; const N=C.N|0, M=14, cs=1.0; let x0=1e9, x1=-1e9, z0=1e9, z1=-1e9; for(let i=0;i<N;i++){ const x=C.x[i], z=C.z[i]; if(x<x0) x0=x; if(x>x1) x1=x; if(z<z0) z0=z; if(z>z1) z1=z; }
  x0-=M+4; z0-=M+4; x1+=M+4; z1+=M+4; const nx=Math.max(2,Math.ceil((x1-x0)/cs)+1), nz=Math.max(2,Math.ceil((z1-z0)/cs)+1), D=new Float32Array(nx*nz).fill(M);
  for(let i=0;i<N;i+=2){ const x=C.x[i], z=C.z[i], hw=C.hw?C.hw[i]:4, R=hw+M, j0=Math.max(0,Math.floor((z-R-z0)/cs)), j1=Math.min(nz-1,Math.ceil((z+R-z0)/cs));
    for(let j=j0;j<=j1;j++){ const dz=z0+j*cs-z, zz=dz*dz, w=Math.sqrt(Math.max(0,R*R-zz)), i0=Math.max(0,Math.floor((x-w-x0)/cs)), i1=Math.min(nx-1,Math.ceil((x+w-x0)/cs)); for(let k=i0,e=j*nx+i0;k<=i1;k++,e++){ const dx=x0+k*cs-x, d=dx*dx+zz, v=D[e]+hw; if(v>0&&d<v*v) D[e]=Math.sqrt(d)-hw; } }
    if((i&63)===0) yield; }
  return (C._ivTF={x0:x0,z0:z0,nx:nx,nz:nz,cs:cs,D:D,M:M}); }
const run=it=>{ let r; do r=it.next(); while(!r.done); return r.value; };
function trackField(C){ return C._ivTF||run(fieldSteps(C)); }
function trackDist(T,x,z){ const fx=(x-T.x0)/T.cs, fz=(z-T.z0)/T.cs; if(!(fx>=0&&fz>=0&&fx<T.nx-1&&fz<T.nz-1)) return T.M; const i=fx|0, j=fz|0, u=fx-i, v=fz-j, D=T.D, n=T.nx; return (D[j*n+i]*(1-u)+D[j*n+i+1]*u)*(1-v)+(D[(j+1)*n+i]*(1-u)+D[(j+1)*n+i+1]*u)*v; }
const FIT_PTS=[[0,0,3.0],[-2.2,1.35,2.0],[0.40,0.66,2.0],[-2.9,2.1,1.6],[-0.9,2.4,1.6],[-0.4,2.6,1.6],[-3.0,3.4,1.6],[-2.5,3.8,1.6],[-3.8,0,1.6],[-3.8,2.5,1.6],[-3.8,5.0,1.2],[-5.6,0,1.4],[-5.6,2.5,1.4],[-5.6,5.0,1.0]];
function stageFit(world,C,x,z,cx,cz){ if(!C||!C.x||!C.N) return 0; const T=trackField(C), BY=world&&world.ctx&&world.ctx.bowlY, rx=cz, rz=-cx; let pen=0;
  for(const p of FIT_PTS) for(const sb of (p[1]?[1,-1]:[1])){ const px=x+cx*p[0]+rx*p[1]*sb, pz=z+cz*p[0]+rz*p[1]*sb, d=trackDist(T,px,pz); if(d<p[2]) return -1; if(d<p[2]+1.5) pen+=(p[2]+1.5-d)*0.25; }
  if(!BY) return pen;
  const b0=BY(x,z); if(!b0||b0.d>-5) return -1; const bc=BY(x+cx*5.6,z+cz*5.6); if(!bc||bc.d>-1) return -1;
  for(const sb of [1,-1]){ const b=BY(x-cx*6+rx*8*sb,z-cz*6+rz*8*sb); if(b&&b.d>-0.5) pen+=3; }
  let L=0; for(let r=4;r<=70;r+=2){ const b=BY(x-cx*r,z-cz*r); if(b&&b.d>-0.5){ L=r; break; } } if(!L) L=70;
  if(L<16) return -1; if(L<26) pen+=(26-L)*0.15; if(L>58) pen+=(L-58)*0.05; return pen; }
/* how level the ground is for all who stand here (0: a floor): the two of them, their team mates, the mechanic, the fence behind and the lens; ground that rises behind them is a bank for the people, ground that falls away sideways put
   the fence on stairs and a rider's boots at the height of her face (outdoors, 2 m between neighbours) */
const LEV=[[0.4,0.7,1],[-0.5,2.5,1],[-1.5,3.0,1],[-2.8,2.2,1],[-3.4,0,0.8],[-3.4,4.5,0.6],[-5.6,0,0.4],[-5.6,5.0,0.25],[2.3,0,0.5],[5.4,0,0.25]];
function stageLevel(world,x,z,cx,cz,most){ const GO=world&&world.props&&world.props.ground; if(!GO||!GO.at) return 0; const h0=GO.at(x,z).y; let s=0;   /* (most: from this cost on the place has lost: the rest is not asked) */
  for(const p of LEV) for(const b of (p[1]?[p[1],-p[1]]:[0])){ const d=GO.at(x+cx*p[0]+cz*b,z+cz*p[0]-cx*b).y-h0, v=d>0&&p[0]<-3?d*0.5:Math.abs(d); if(v>0.08&&(s+=(v-0.08)*p[2])*1.5>=most) return s*1.5; } return s*1.5; }
function* anySteps(world,C,G,x0,z0,sx,sz,free){ let best=null; for(let r=0;r<=96;r+=4){ const n=r?Math.max(8,Math.round(r*0.9)):1; for(let k=0;k<n;k++){ const an=k/n*Math.PI*2+r*0.37, x=x0+Math.cos(an)*r, z=z0+Math.sin(an)*r;
    for(let ka=0;ka<8;ka++){ const a2=ka*0.7854+0.2, cx=Math.cos(a2), cz=Math.sin(a2), s0=r*0.03+0.45*(1-(cx*sx+cz*sz)); if(best&&s0>=best.sc) continue; const pen=stageFit(world,C,x,z,cx,cz); if(pen<0||best&&s0+pen>=best.sc||free&&!(free(x,z,2.0,1.4)&&free(x+cx*2.3,z+cz*2.3,0.8,1.0)&&free(x+cx*5.4,z+cz*5.4,0.8,1.0))) continue; const sc=s0+pen+stageLevel(world,x,z,cx,cz,best?best.sc-s0-pen+1e-9:1e9); if(!best||sc<best.sc) best={sc:sc,x:x,z:z,y:G?G(x,z):0,cx:cx,cz:cz}; yield; } yield; } if(best&&r>=24&&best.sc<r*0.03) break; }
  return best; }
/* THE SEARCH FOR A STAGE'S PLACE, as a row of small steps: the set's own places along the lap (E.wh: where along it, how far beside it), then the best one near them. Its cost is the heights of the ground, worked out where somebody asks
   for the first time (r3d-props.js groundOf): what needs no height is asked first, and a place that cannot win any more is left at once. race3d.js takes the steps 2 ms at a time while the last lap runs, so nothing stops at the cut to the interview.
   E: {world, C, G(x,z) height, xz(s,lat,o), free(x,z,m,r), sx, sz (the sun), pref (1: on his face, -1: behind him), wh, L}; returns {sc,x,z,y,cx,cz} or null */
export function* stageSteps(E){ const {world,C,G,xz,free,sx,sz,pref,wh,L}=E, o={}, cl=(v,a,b)=>Math.max(a,Math.min(b,v)); let best=null; yield* fieldSteps(C);
  if(G) for(const dd of [0,-9,9,-18,18,-30,30,-45,45]){ const D=cl(wh[0]*L+dd,4,L-3), far=Math.abs(dd)*0.012; for(const sg of [1,-1]) for(const lat of wh[1]){ xz(D,sg*lat,o); const px=o.px, pz=o.pz, y0=o.py; let fl=-1; if(!free(px,pz,2.0,1.4)) continue;
      for(let ka=0;ka<6;ka++){ const an=ka*1.0472+0.3, cx=Math.cos(an), cz=Math.sin(an), sun=0.45*(1-pref*(cx*sx+cz*sz)), lost=v=>best&&v>=best.sc+1e-9; if(lost(sun+far)) continue;
        let bad=false; for(const r of [1.2,2.4,3.6,5.6]) if(!bad&&!free(px+cx*r,pz+cz*r,0.8,1.0)) bad=true; if(bad||!free(px+cx*5.4+cz,pz+cz*5.4-cx,0.8,0.6)||!free(px+cx*5.4-cz,pz+cz*5.4+cx,0.8,0.6)) continue;
        const fit=stageFit(world,C,px,pz,cx,cz);   /* (clear of the dirt; in a stadium on its floor, the stands well behind him) */ if(fit<0||lost(sun+far+fit)) continue;
        if(fl<0){ fl=0; for(let a=0;a<4;a++){ const h=Math.abs(G(px+Math.cos(a*1.571)*1.8,pz+Math.sin(a*1.571)*1.8)-y0); if(h>fl) fl=h; } } if(fl>0.35) break; if(lost(sun+far+fit+fl*2)) continue;
        for(const r of [2.0,3.0]){ const h=G(px+cx*r,pz+cz*r)-y0; if(h>0.7||h<-1.2) bad=true; } if(bad) continue;
        yield; let worst=-9; for(let r=3;r<=12&&worst<=1.6;r+=3) for(let lt=-2;lt<=2;lt+=4){ const h=G(px-cx*r-cz*lt,pz-cz*r+cx*lt)-y0; if(h>worst) worst=h; } if(worst>1.6) continue;   /* (nothing high within 12 m behind him) */
        let sc=Math.max(0,worst)*0.5+fl*2+sun+far+fit; if(best&&sc>=best.sc) continue; sc+=stageLevel(world,px,pz,cx,cz,best?best.sc-sc+1e-9:1e9); if(!best||sc<best.sc) best={sc:sc,x:px,z:pz,y:y0,cx:cx,cz:cz}; } yield; } }
  if(!best||best.sc>1.6){ xz(cl(wh[0]*L,4,L-3),wh[1][0],o); const b2=yield* anySteps(world,C,G,o.px,o.pz,sx*pref,sz*pref,free); if(b2&&(!best||b2.sc<best.sc)) best=b2; }   /* (its own places are on a slope: a level one near them) */
  return best; }
export function createInterview(env){
  const THREE=env.THREE, scene=env.scene, gy0=env.gy||((x,z)=>0); const LITE=env.lite==null?!!env.lo:!!env.lite; prepareFans({lite:LITE}); const CROWD=[]; let RL=null;   /* (RL: the fence behind him: where it runs and how high the ground lies under each of its panels) */
  const I={hk:["WAIST","RELAX","hip",null,1,0],handsOf:k=>{ if(k===I.i) return I.hk; for(let q=0;q<I.ext.length;q++) if(I.ext[q].i===k) return HK_EXT; return null; },on:false,i:-1,level:0,talk:0,ask:0,J:null,bikeM:new Float64Array(16),ext:[],x:0,y:0,z:0,kind:"",guests:null,shared:false}, HER={on:false,P:new Float32Array(33)}; let spec=null, t=0, M=null, own=[], grp=null, statics=null, CR=null, bottle=null, mic=null, MECH=null, FANS=[], WALK=[], RP=null, repC=null, repS=null, LKS=[], curShot="close", setup=0, camSide=1, anchor={x:0,z:0}, E1=[1,0], RR=[0,1], gesture=null, gT=0, gD=1, gNext=2.5, gi=0, tone=0, key="", drink=0, lastLevel=0, kick=0, nodT=-9, looks=0, tLook=0, shW=0;
  const out={eye:[0,0,0],target:[0,0,0],fov:30}; I.out=out;
  const V3=()=>new THREE.Vector3(), hv=V3(), wv=V3(), rv=V3(), rq=new THREE.Quaternion();
  const wp=(a,b)=>[anchor.x+E1[0]*a+RR[0]*b*camSide, anchor.z+E1[1]*a+RR[1]*b*camSide];   /* a place in the stage's frame: a along the lens' axis (toward the camera), b to the screen's right */
  const gyF=(x,z)=>gy0(x,z);
  function mat16(o,x,y,z,h,roll){ const c=Math.cos(h), s=Math.sin(h), cr=Math.cos(roll), sr=Math.sin(roll); o[0]=c; o[1]=0; o[2]=s; o[3]=0; o[4]=-s*sr; o[5]=cr; o[6]=c*sr; o[7]=0; o[8]=-s*cr; o[9]=-sr; o[10]=c*cr; o[11]=0; o[12]=x; o[13]=y; o[14]=z; o[15]=1; }
  /* his mechanic and the team's manager (r3d-iv-people.js, given by race3d.js as I.peopleObj): behind him, left and right, watching, in his team's colour. Until they are made their places are empty; they step in at a cut (I.people()) */
  let PEO=null; const LST={ask:0,level:0,talk:0,air:0,go:0,mouth:[0,0,0],mic:[0,0,0],nod:0,lens:0,shade:false,key:"",tone:0,say:0,lips:new Float32Array(5),beat:0,left:-1,rest:0}, LIPS=globalThis.MXWar&&globalThis.MXWar.Lips, SPOT={mc:null,mg:null}, PST={rider:[0,0,0],lady:[0,0,0],talk:0,ask:0}, PSH={mesh:{visible:true,geometry:{instanceCount:2,attributes:{iP:{array:new Float32Array(8),count:2}}}}};
  I.people=function(){ const P=I.peopleObj; if(!P||!P.root||!spec||PEO===P) return; PEO=P; if(MECH) MECH.on=false; const A=PSH.mesh.geometry.attributes.iP.array, c=lin(spec.cap!=null?spec.cap:0x3366aa);
    for(let k=0;k<2;k++){ const sa=(k?SPOT.mg:SPOT.mc)||[9,k], q=wp(sa[0],sa[1]), y=gyF(q[0],q[1]), h=Math.atan2(anchor.z-q[1],anchor.x-q[0]);   /* (their places are looked for with the lenses: seatsFor; who finds none stands behind them) */ P.set(k,q[0],y,q[1],h); A[k*4]=q[0]; A[k*4+1]=y; A[k*4+2]=q[1]; A[k*4+3]=h; }
    P.team(c[0],c[1],c[2]); scene.add(P.root); P.root.visible=true; if(I.guests) I.guests.unshift(PSH); };
  /* ---------------- the set ---------------- */
  /* THE GROUND OF THE SET (the lead, 2026-12-27): footprints in the stage's frame (a along the lens' axis, b to the screen's right), the places of the team clear of the faces
     (seen from the lens of every shot, nobody's head stands right behind his or hers), and lanes for the crew who walk by where nothing stands (or a stretch to pace up and down) */
  const OCC=[];
  const toAB=(x,z)=>{ const dx=x-anchor.x, dz=z-anchor.z; return [dx*E1[0]+dz*E1[1],(dx*RR[0]+dz*RR[1])*camSide]; };
  I.wp=wp; I.toAB=toAB; I.crowd=()=>[FANS,WALK,SPOT];   /* (the test bench: places of the stage's frame in the world and back, the people behind) */
  function occBox(x,z,hx,hz,ry){ const c=Math.cos(ry), s=Math.sin(ry); let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9; for(let k=0;k<4;k++){ const u=(k&1)?hx:-hx, v=(k&2)?hz:-hz, q=toAB(x+u*c+v*s,z-u*s+v*c); if(q[0]<a0) a0=q[0]; if(q[0]>a1) a1=q[0]; if(q[1]<b0) b0=q[1]; if(q[1]>b1) b1=q[1]; } OCC.push([a0,a1,b0,b1]); }
  const occFree=(a,b,r)=>OCC.every(o=>a<=o[0]-r||a>=o[1]+r||b<=o[2]-r||b>=o[3]+r);
  function eyesOf(ra,rb){ const l=Math.hypot(ra,rb)||1, u0=ra/l, u1=rb/l; let n0=-u1, n1=u0; if(n0<0){ n0=-n0; n1=-n1; } return [[2.3,0],[1.9,-0.8],[5.4,-1.0],[ra/2+n0*2.7-u0*0.55,rb/2+n1*2.7-u1*0.55],[ra+n0*2.0+u0*0.35,rb+n1*2.0+u1*0.35]]; }   /* (close, react, wide, the two of them, her own) */
  function headsClear(a,b,EY,HD,cm){ cm=cm||0.9925; for(const e of EY) for(const h of HD){ const fa=a-e[0], fb=b-e[1], ha=h[0]-e[0], hb=h[1]-e[1], lf=Math.hypot(fa,fb), lh=Math.hypot(ha,hb); if(lf<=lh) continue; if((fa*ha+fb*hb)/(lf*lh)>cm) return false; } return true; }   /* (7 degrees; cm: the cosine of another angle) */
  function headsCos(a,b,EY,HD){ let w=-1; for(const e of EY) for(const h of HD){ const fa=a-e[0], fb=b-e[1], ha=h[0]-e[0], hb=h[1]-e[1], lf=Math.hypot(fa,fb), lh=Math.hypot(ha,hb); if(lf<=lh) continue; const c=(fa*ha+fb*hb)/(lf*lh); if(c>w) w=c; } return w; }   /* (the cosine of the smallest angle, seen from any lens, between this place and a face in front of it) */
  const clearB=(a,b,EY,HD,cm,r)=>{ let best=null, bc=9; for(let k=0;k<6;k++){ const bb=b+(k&1?-1:1)*0.75*((k+1)>>1); if(!occFree(a,bb,r==null?0.3:r)) continue; const c=headsCos(a,bb,EY,HD); if(c<=cm) return bb; if(c<bc){ bc=c; best=bb; } } return best; };   /* (the nearest free place to the side where nobody stands right behind a face; where there is none, the free one furthest from a face; null: no free place at all (nobody is put into another one)) */
  function placeOf(C,r,AV,EY,HD){ let alt=null; for(const c of C){ if(!occFree(c[0],c[1],r)||!AV.every(q=>Math.hypot(c[0]-q[0],c[1]-q[1])>r+q[2])) continue; if(!EY||headsClear(c[0],c[1],EY,HD)) return c; if(!alt) alt=c; } return alt; }
  /* where his mechanic and the team's manager stand: every free place behind him is looked at through the five lenses of the interview. It counts where they are seen whole, in the long shots of him and of the two more than in the others;
     nobody's head beside a face or between the two of them (the microphone goes there), nobody behind a fence, in a dip or on a mound, each of the two where the other one is not. In: the places taken, the men who may stand before them. Out: [mechanic, manager] or null for who finds no place */
  const SEE=[[0,0.10,0.378,3,0.13,1.46],[0,0,0.411,0.4,0.10,1.46],[0,0,0.613,0.9,0.03,1.62],[0.148,0.245,0.476,2.6,0.12,1.42],[0.40,0.66,0.378,1.2,0.13,1.47]];   /* (aim a, b; half the picture's width at 1 m; how much the shot counts; the air beside a face; how high the lens is) */
  function seatsFor(AV,MEN,EY){ const y0=gyF(anchor.x,anchor.z), HD=[[0.07,0.11,0.17,0.27,1.62],[0.47,0.72,0.13,0.22,1.66]], C=[], L=SEE.map((s,k)=>{ const e=EY[k], da=s[0]-e[0], db=s[1]-e[1], l=Math.hypot(da,db); return {e:e,d:[da/l,db/l],w:s[2],n:s[3],air:s[4],h:s[5]}; });
    const at=(l,a,b)=>{ const va=a-l.e[0], vb=b-l.e[1], z=va*l.d[0]+vb*l.d[1]; return z<0.3?null:[(va*l.d[1]-vb*l.d[0])/(z*l.w),1/(z*l.w),z]; }; for(const l of L){ l.f=HD.map(h=>at(l,h[0],h[1])); l.m=MEN.map(m=>at(l,m[0],m[1])); l.c=at(l,0.34,0.27); }   /* (c: the microphone while the rider speaks into it: it shall not hang before a face) */
    for(let a=-0.75;a>=-6.0;a-=0.25) for(let b=-4.5;b<=4.5;b+=0.25){ if(a>-1.5&&Math.abs(b)<2.4||!occFree(a,b,0.34)||OCC.some(o=>o[3]-o[2]>3.5&&o[1]>a&&o[1]<0.4&&b>o[2]&&b<o[3])||!AV.every(q=>Math.hypot(a-q[0],b-q[1])>0.34+q[2])) continue; const gp=wp(a,b), gd=gyF(gp[0],gp[1])-y0; if(gd>0.30||gd<-0.30) continue;
      const S=[]; let sc=-0.10*Math.abs(a+3.4)-0.5*Math.abs(gd), bad=0, mid=0;
      for(const l of L){ const q=at(l,a,b); let v=0; if(q&&Math.abs(q[0])-0.25*q[1]<1){ if(l.f[0]&&q[2]<l.f[0][2]+0.9) bad+=9; const s=0.25*q[1], e=0.10*q[1]; v=clamp((1-Math.abs(q[0])+s)/(2*s),0,1); if(v<0.95) v*=0.25;
          for(let k=0;k<2;k++){ const h=HD[k], f=l.f[k]; if(!f||f[2]>q[2]) continue; const g=Math.abs(q[0]-f[0]); if(g+e<h[2]*f[1]*0.55){ v=0; bad+=((1.80+gd-l.h)*f[2]<(h[4]-l.h)*q[2]?0.12:l===L[2]?0.40:1)*l.n; }   /* (right behind a head: unseen, or, on rising ground, a cap that looks out over it) */
            else if(g<h[2]*f[1]+e+l.air){ const c=(h[2]*f[1]+e+l.air-g)/(e+l.air); bad+=l.n*Math.min(1,c*c); v*=1-Math.min(1,c); } else v*=clamp((g+s-h[3]*f[1])/(2*s),0,1); }
          if(l===L[3]){ if(v>0&&(q[0]-l.f[0][0])*(q[0]-l.f[1][0])<0){ v=0; mid=0.4*l.n; } }
          { const c=1-Math.abs(q[0]-l.c[0])/(0.045*l.c[1]+0.7*e+0.005); if(c>0) sc-=0.55*l.n*Math.min(1,1.6*c); }
          for(const f of l.m){ if(!f||f[2]>q[2]) continue; v*=clamp((Math.abs(q[0]-f[0])+s-0.27*f[1])/(2*s),0,1); } }
        S.push(v,q?q[0]:9,q?0.27*q[1]:0); sc+=l.n*v; }
      C.push({p:[a,b],S:S,sc:sc-2.2*(bad+mid),mid:2.2*mid+(mid?0.6:0)});   /* (between the two in the two-shot: not the mechanic's place, but the manager may stand there, further back) */ }
    let m=null; for(const c of C) if(!m||c.sc>m.sc) m=c; if(!m||m.sc<0.4) return [null,null];
    let g=null, gs=0.2; for(const c of C){ if(Math.hypot(c.p[0]-m.p[0],c.p[1]-m.p[1])<1.1) continue; let s=c.sc+c.mid; for(let k=0;k<L.length;k++){ const v=c.S[k*3], w=m.S[k*3]; if(v>0&&w>0){ s-=0.45*L[k].n*v; if(Math.abs(c.S[k*3+1]-m.S[k*3+1])<c.S[k*3+2]+m.S[k*3+2]) s-=L[k].n; } } if(s>gs){ gs=s; g=c; } }
    return [m.p,g?g.p:null]; }
  function walkLanes(AV,low){ const blk=OCC.slice(); for(const q of AV) blk.push([q[0]-q[2],q[0]+q[2],q[1]-q[2],q[1]+q[2]]); const cand=[], M2=0.42, BW=6.5;
    for(let i=0;i<=52;i++){ const a=-2.8-i*0.1, iv=[]; for(let b=0.25-BW;b<BW;b+=0.5) if(low(a,b)) iv.push([b-0.26,b+0.26]); for(const o of blk){ if(a>o[0]-M2&&a<o[1]+M2) iv.push([o[2]-M2,o[3]+M2]); } iv.sort((x,y)=>x[0]-y[0]);
      let gap=null, cur=-BW; for(const v of iv){ if(v[1]<=cur) continue; if(v[0]>cur){ const g=[cur,Math.min(v[0],BW)]; if(!gap||g[1]-g[0]>gap[1]-gap[0]) gap=g; } cur=Math.max(cur,v[1]); if(cur>=BW) break; }
      if(cur<BW){ const g=[cur,BW]; if(!gap||g[1]-g[0]>gap[1]-gap[0]) gap=g; } if(gap&&gap[1]-gap[0]>=4) cand.push({a:a,b0:gap[0],b1:gap[1],pp:gap[1]-gap[0]<2*BW-0.01}); }
    const pick=(want,not)=>{ let best=null, bs=1e9; for(const c of cand){ if(not&&Math.abs(c.a-not.a)<1.0) continue; const sc=Math.abs(c.a-want)+(c.pp?2.5:0)+(2*BW-(c.b1-c.b0))*0.15; if(sc<bs){ bs=sc; best=c; } } return best; };
    const l0=pick(-3.8,null), l1=pick(-5.6,l0); return [l0,l1]; }
  function build(sp){
    const rnd=rng(hash(sp.id+"|"+sp.seed+"|set")), nm=SETUPS[setup], team=sp.cap!=null?sp.cap:0x3366aa, S=makeStatic();
    const rA0=[0.40,0.66], EY0=eyesOf(rA0[0],rA0[1]), HD0=[[0,0],[0.47,0.72]];   /* (the lenses from where she stands; her head is a hand toward him from her feet: measured at 0.44 to 0.48, 0.69 to 0.73) */
    { const sb=S.box, sc=S.cyl; OCC.length=0;   /* (what stands on the ground of the set, lower than a head: the walkers and the team keep out of it) */
      S.box=function(x,y,z,sx,sy,sz,c,ry){ if(y-sy/2-gyF(x,z)<1.9) occBox(x,z,sx/2,sz/2,ry||0); return sb.apply(S,arguments); };
      S.cyl=function(x,y,z,r0,r1,h){ if(y-h/2-gyF(x,z)<1.9){ const r=Math.max(r0,r1); occBox(x,z,r,r,0); } return sc.apply(S,arguments); }; }
    const P=(a,b)=>{ const q=wp(a,b); return [q[0],gyF(q[0],q[1]),q[1]]; };
    const hdg=(a0,b0,a1,b1)=>{ const p=wp(a0,b0), q=wp(a1,b1); return Math.atan2(q[1]-p[1],q[0]-p[0]); };
    const rotated=(fn)=>fn;
    /* helpers that put a thing on the ground at (a, b) turned by r (round y) */
    const boxAt=(a,b,sx,sy,sz,y0,c,r)=>{ const p=P(a,b); S.box(p[0],p[1]+y0+sy/2,p[2],sx,sy,sz,c,r||0); };
    const cylAt=(a,b,r0,r1,h,y0,c,seg)=>{ const p=P(a,b); S.cyl(p[0],p[1]+y0+h/2,p[2],r0,r1,h,c,seg||10); };
    const faceYaw=()=>-Math.atan2(E1[1],E1[0]);   /* a box's yaw so that its x-axis runs along the lens' axis */
    const yawAlong=faceYaw();
    const ad=[0x58606c,0x2d3a52,0x6a665c,0x3a4a3a,0x6a2f2f,0x2e5a7a];   /* the boards: plain colours (no marks of any company) */
    RL=null; const fence=(b0,b1,a,h)=>{ const n=Math.max(2,Math.round(Math.abs(b1-b0)/1.5)), w=Math.abs(b1-b0)/n, mid=k=>lerp(b0,b1,(k+0.5)/n); for(let k=0;k<n;k++){ const b=mid(k), c=ad[(k*3+(hash(sp.id)&7))%ad.length]; boxAt(a,b,0.06,0.62,w*0.96,0.30,c,yawAlong); cylAt(a,lerp(b0,b1,k/n),0.04,0.04,h||1.15,0,0x30343b,6); boxAt(a,b,0.07,0.06,w+0.01,(h||1.15)-0.05,0x9aa0a8,yawAlong); } OCC.push([a-0.035,a+0.035,Math.min(b0,b1),Math.max(b0,b1)]); RL={a:a,level:b=>P(a,mid(clamp(Math.floor((b-b0)/(b1-b0)*n),0,n-1)))[1]}; };   /* (every panel stands on its own ground with its own piece of the rail: who leans on it neither floats nor sinks) */
    const KINDS=["post","team","photo","crew"], face=Math.atan2(E1[1],E1[0]); let trk=null;
    CROWD.length=0; const crowd=(a,b0,b1,n,rows)=>CROWD.push(hd=>seatFans({crew:CR,heads:hd,list:FANS,rnd:rnd,a:a,b0:b0,b1:b1,n:n,rows:rows,rail:RL&&RL.a-a>0.2&&RL.a-a<1.1?RL.a:null,level:RL&&RL.level,eyes:EY0,th:face,place:P,free:occFree,block:(x,z)=>occBox(x,z,0.24,0.24,0)}));   /* (families, couples, friends, most of them at the rail: r3d-iv-fans.js; they come when it is known where the mechanic and the manager stand, so that nobody hides behind these) */
    const tyres=(a,b,n,h)=>{ h=h||0.30; for(let k=0;k<n;k++){ const y=k*h, c=k&1?0x2e2e2f:0x272728; cylAt(a,b,0.33,0.33,h-0.08,y+0.04,c,12); cylAt(a,b,0.295,0.295,0.04,y,0x18181a,12); cylAt(a,b,0.295,0.295,0.04,y+h-0.04,0x18181a,12); } cylAt(a,b,0.185,0.185,0.012,n*h-0.035,0x0a0a0b,10); };   /* (a stack of tyres: each with its tread, the rounded shoulders between them and the hole on top; plain black cylinders read as a black slab) */
    const flagPole=(a,b0,c)=>{ let b=clearB(a,b0,EY0,HD0,0.9962,0.1); if(b==null) b=b0; cylAt(a,b,0.04,0.04,6.0,0,0xcfd2d6,6); boxAt(a,b,0.02,0.9,1.4,4.6,c,yawAlong); };
    /* the ground behind him: always something at several depths (the lens makes it soft) */
    if(nm==="finish"){ fence(-6,6,-3.4,1.15); flagPole(-6,-5,0xc8372d); flagPole(-6.5,4.5,0x2d6a3c);
      const p0=wp(-4.6,-4.2), p1=wp(-4.6,4.2); const q=[p0,p1]; q.forEach((p,k)=>S.cyl(p[0],gyF(p[0],p[1])+2.6,p[1],0.12,0.12,5.2,0x2a2d33,8)); const m=wp(-4.6,0); S.box(m[0],gyF(m[0],m[1])+5.0,m[1],0.35,0.7,8.6,0x1f2128,yawAlong); for(let k=0;k<10;k++){ const b=-4.0+k*0.8, pp=wp(-4.43,b); S.box(pp[0],gyF(pp[0],pp[1])+5.0,pp[1],0.02,0.34,0.38,(k&1)?0xf2f2f2:0x111111,yawAlong); } crowd(-3.9,-5.5,5.5,9,2); }   /* (the people last: they stand clear of the gantry's legs and the flags) */
    else if(nm==="podium"){ /* (the three steps: a dark body on a foot, a rubber top with a light edge, the team's colour in front and its number: plain light boxes were one white glare under the lamps) */
      for(const [b,h,no] of [[0,0.52,1],[-2.0,0.38,2],[2.0,0.28,3]]){ const g=Math.max(P(-3.2,b)[1],P(-2.4,b)[1]), bx=(a,db,sx,sy,sz,y,c)=>{ const p=P(a,b+db); S.box(p[0],g+y+sy/2,p[2],sx,sy,sz,c,yawAlong); };   /* (one height for all parts of a step, and a foot that goes into the ground) */
        bx(-3.2,0,1.52,0.40,1.94,-0.35,0x0f1114); bx(-3.2,0,1.6,h-0.09,1.99,0.05,0x2a2e36); bx(-3.2,0,1.62,0.04,2.0,h-0.04,0x43474e); bx(-2.385,0,0.012,0.022,1.98,h-0.032,0xa9a69c);
        const q=h-0.17, y=0.085, w=q*0.52, t=q*0.19, bar=(db,yy,sb,sy)=>bx(-2.388,db,0.012,sy,sb,yy,0xb9b5a8); bx(-2.394,0,0.012,q,1.7,y,team);
        if(no===1) bar(0,y+q*0.12,t,q*0.76); else { for(const k of [0.12,0.43,0.74]) bar(0,y+q*k,w,q*0.14); bar((w-t)/2,y+q*0.5,t,q*0.3); bar(no===2?-(w-t)/2:(w-t)/2,y+q*0.18,t,q*0.3); } }
      boxAt(-4.3,0,0.1,1.25,7.0,0,0x2b3444,yawAlong); boxAt(-4.25,0,0.06,0.22,7.0,1.0,team,yawAlong);   /* (a low wall behind the steps: the people and the stands show over it) */ flagPole(-4.6,-3.6,team); flagPole(-4.6,3.6,0xd8d2c4); fence(-7,7,-5.2,1.15); crowd(-5.7,-6,6,10,2); }
    else if(nm==="truck") trk=ivTruck({S:S,boxAt:boxAt,cylAt:cylAt,wp:wp,gyF:gyF,yawAlong:yawAlong,team:team,tyres:tyres,fence:fence,lo:false});   /* (2026-12-28: the team's truck with its panels, doors, awning and paint: r3d-iv-truck.js; on the Fire TV too since 12-29: one draw call and 2,000 triangles, the new people at the fence have saved more than that) */
    else if(nm==="fence"){ fence(-5,7,-3.0,1.15); crowd(-3.5,-5,7,9,2); crowd(-5.0,-7,8,5,2);   /* (15 people: the stands behind them are full too, and every one of them costs) */ flagPole(-7,-6,team); }   /* (no dark board over their heads: the stands show) */
    else if(nm==="tent"){ const col=team, a=-4.6; for(const [da,db] of [[-1.7,-2.2],[-1.7,2.2],[1.7,-2.2],[1.7,2.2]]) cylAt(a+da,db,0.05,0.05,2.3,0,0xc2c6cc,6); const q=wp(a,0), top=gyF(q[0],q[1])+2.3; S.box(q[0],top+0.04,q[1],3.6,0.08,4.6,col,yawAlong); S.box(q[0],top+0.28,q[1],2.4,0.5,3.4,col,yawAlong); boxAt(a-1.0,0,0.9,0.9,2.4,0,0x7a7f86,yawAlong); for(const y of [0.30,0.52,0.70]) boxAt(a-0.548,0,0.012,0.016,2.3,y,0x3c4047,yawAlong); for(const b of [-0.6,0.6]) boxAt(a-0.54,b,0.03,0.025,0.30,0.79,0xc9ccd1,yawAlong); boxAt(a-1.0,0,0.92,0.035,2.42,0.90,0x2b2e33,yawAlong);   /* (a tool chest: its drawers, handles and the rubber mat on top) */
      boxAt(a-1.4,-1.6,0.5,1.1,0.8,0,0x3b3f46,yawAlong); for(const y of [0.36,0.62,0.86]) boxAt(a-1.143,-1.6,0.012,0.014,0.74,y,0x23262b,yawAlong); boxAt(a-1.0,-3.0,0.6,0.6,0.7,0,0xb83a2c,yawAlong); boxAt(a-0.695,-3.0,0.012,0.02,0.66,0.46,0x6e2219,yawAlong); boxAt(a-1.0,-3.0,0.06,0.05,0.34,0.70,0x1c1c1e,yawAlong); tyres(a+0.6,-1.8,3,0.34); fence(-8,8,-8.5,1.15); crowd(-9,-6,6,8,2); }
    else if(nm==="bike"){ boxAt(-3.2,0,0.9,0.5,5.0,0,0x2a2d33,yawAlong); boxAt(-3.0,1.6,0.6,0.5,0.9,0,0x6a5a46,yawAlong); tyres(-3.4,-2.0,2,0.26); fence(-10,10,-7.4,1.15); crowd(-7.9,-8,8,9,2); }
    else if(nm==="start"){ for(const tq of [[-3.4,-3.6,3],[-4.4,3.9,4],[-6.2,-1.4,2]]) tyres(tq[0],tq[1],tq[2]); fence(-9,9,-7.0,1.15); crowd(-7.5,-7,7,10,2); flagPole(-5,4.5,team); }
    else { flagPole(-6.4,-4,0xc8372d); fence(-10,10,-4.8,1.15); crowd(-5.3,-7,7,10,2); }
    statics=S.mesh(); statics.renderOrder=1; scene.add(statics); own.push(S); if(trk){ trk.attach(statics); own.push(trk); }
    return rnd;
  }
  /* ---------------- start / stop ---------------- */
  I.start=function(sp){ I.stop(); spec=sp; I.i=sp.i; t=0; I.level=0; I.talk=0; I.ask=0; I.to=-1; I.lips=null; I.go=I.lastGo=0; gesture=null; gT=0; gNext=3.2; tone=0; key=""; drink=0; lastLevel=0; kick=0; nodT=-9; looks=0; tLook=0; shW=0;
    setup=((sp.setup|0)%SETUPS.length+SETUPS.length)%SETUPS.length; I.kind=SETUPS[setup]; const h0=hash(sp.id+"|"+sp.seed); camSide=(sp.side!=null?sp.side:((h0&1)?1:-1));
    E1=[sp.cx,sp.cz]; RR=[sp.cz,-sp.cx]; anchor={x:sp.x,z:sp.z}; CR=createIvCrew(LITE,26); CR.far(sp.x,sp.z); scene.add(CR.mesh); CR.mesh.frustumCulled=true; CR.mesh.geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(sp.x,gyF(sp.x,sp.z)+1,sp.z),22);   /* (all of them stand within 15 m: not drawn when the lens looks away, as under a moment of the race) */ LKS=[]; FANS=[]; RP=null; curShot="close";
    { const mm=new THREE.MeshLambertMaterial({color:0x0c0c0e}), g=new THREE.Group(), h=new THREE.Mesh(new THREE.BoxGeometry(0.026,0.026,0.13),mm), c=new THREE.Mesh(new THREE.BoxGeometry(0.064,0.064,0.064),mm); h.position.z=0.065; c.position.z=0.155; g.add(h); g.add(c); g.visible=false; scene.add(g); mic=g; own.push(h.geometry,c.geometry,mm); }
    const rnd=build(sp); I.guests=[HER,CR];   /* (the people in front first: when the places of the shared shadows run out, those far behind go without) */ HER.on=false;
    /* the rider: standing, facing the reporter who stands a step towards the lens and to the screen's left (b < 0 with camSide) */
    M=createMan(gyF,h0%97); const rp=wp(0.50,0.52); M.x=anchor.x; M.z=anchor.z; M.h=Math.atan2(rp[1]-anchor.z,rp[0]-anchor.x); if(setup===7&&!I.hasLady()){ M.h=Math.atan2(RR[1]*camSide,RR[0]*camSide); } M.lean=0.25; M.crouch=0.02; M.breath=1; M.look=0; M.hand[0].w=M.hand[1].w=9; I.J=M.J; M.wide=setup===7&&!I.hasLady()?0.10:0.14; M.step(0.016,0);   /* (a stance as wide as his shoulders, not knees together) */
    /* the bike: standing on its stand behind him, or beside */
    const bp=wp(-2.2,-1.35); I.bx=bp[0]; I.bz=bp[1]; I.bh=Math.atan2(RR[1]*camSide,RR[0]*camSide)+0.25*(h0&2?1:-1); I.bike=true; mat16(I.bikeM,I.bx,gyF(I.bx,I.bz)+0.02,I.bz,I.bh,0.2);
    /* the reporter: seen only as a forearm, a hand and a plain black microphone at the edge of the close shot (a second rider-model body of the game, posed from joints: sleeve, wrist, glove), and in the wide and the reaction shot as one of the game's own men (r3d-crew-body.js) */
    const rr=wp(0.40,0.66); repS={x:rr[0],z:rr[1]}; const rh=Math.atan2(anchor.z-rr[1],anchor.x-rr[0]); LKS.push([0,0]);
    repC=null;   /* (the lead, 2026-12-27: no figure of my own; the woman reporter comes from a file and is set with I.reporterObj) */
    if(sp.rep&&sp.rep.i!=null){ const m=createMan(gyF,(h0>>5)%83); m.x=rr[0]; m.z=rr[1]; m.h=rh; m.breath=0.3; m.lean=0.18; m.step(0.016,0); const bm=new Float64Array(16); mat16(bm,rr[0],-600,rr[1],0,0); RP={i:sp.rep.i,m:m,J:m.J,bikeM:bm,bx:rr[0],bz:rr[1],bh:0}; } else RP=null;
    /* two crew who walk by behind him, back and forth */
    WALK=[];
    /* the bottle in his hand (drinking) */
    bottle=new THREE.Mesh(new THREE.CylinderGeometry(0.032,0.032,0.19,8,1),new THREE.MeshLambertMaterial({color:0x3b8fd6})); bottle.visible=false; bottle.frustumCulled=false; scene.add(bottle); own.push(bottle.geometry,bottle.material);
    /* team mates of his own team who stand and walk by (the same rider figure, from his joints) */
    const rAB=[0.40,0.66], EY=eyesOf(rAB[0],rAB[1]), HD=[[0,0],[0.47,0.72]], AV=[[0,0,0.5],[rAB[0],rAB[1],0.5],[-2.2,-1.35,1.05]], MEN=[];
    I.ext=[]; (sp.ext||[]).slice(0,2).forEach((q,k)=>{ const sa=placeOf(k?[[-0.9,2.4],[-0.7,3.7],[-2.9,2.1],[-1.9,3.5],[-3.4,0.9]]:[[-0.4,-2.6],[-1.3,-3.1],[-2.7,-2.3],[-0.3,-3.6],[-3.3,-0.9]],0.35,AV,EY,HD); if(!sa) return; AV.push([sa[0],sa[1],0.4]); MEN.push(sa);
      const sb=placeOf(k?[[-3.0,3.4],[-2.3,4.5],[-3.8,2.6],[-1.6,5.0]]:[[-2.5,-3.8],[-3.3,-3.0],[-1.6,-4.6],[-4.0,-2.2]],1.05,AV,null,null); if(sb) AV.push([sb[0],sb[1],1.05]);
      const m=createMan(gyF,(h0>>k)%89), pp=wp(sa[0],sa[1]); m.x=pp[0]; m.z=pp[1]; m.h=Math.atan2(anchor.z-pp[1],anchor.x-pp[0])+(k?0.7:-0.5); m.breath=0.35; m.step(0.016,0); const bq=sb?wp(sb[0],sb[1]):wp(-40,0); const bm=new Float64Array(16); mat16(bm,bq[0],sb?gyF(bq[0],bq[1])+0.02:-600,bq[1],Math.atan2(RR[1],RR[0])+k,0.2); I.ext.push({i:q.i,m:m,J:m.J,bikeM:bm,bx:bq[0],bz:bq[1],bh:Math.atan2(RR[1],RR[0])+k}); });
    { const s=seatsFor(AV,MEN,EY); SPOT.mc=s[0]; SPOT.mg=s[1]; for(const q of s) if(q) AV.push([q[0],q[1],0.4]); for(const c of CROWD) c(s.concat(MEN).filter(q=>q)); CROWD.length=0; }   /* (kept free before the lanes of those who walk by are found) */
    /* a mechanic of his team: behind him, 4 m or more from the lens, watching */
    const ms=SPOT.mc||[-40,0], mp=wp(ms[0],ms[1]), mh=(sp.cap!=null?sp.cap:0x3366aa); MECH=CR.add({who:6,x:mp[0],y:gyF(mp[0],mp[1]),z:mp[1],th:Math.atan2(anchor.z-mp[1],anchor.x-mp[0])+0.5,c:lin(mh),lk:dress("team",rng(h0^91),LKS.slice(-4)),b:(h0>>2)&3,jk:1,wt:-0.5,ph:(h0%11)/3,aP:-0.10,aA:0.14,aE:1.40,aT:2.20,bP:-0.10,bA:0.14,bE:1.42,bT:2.20}); MECH.on=!!I.noPeople;   /* (hands behind his back, as the crew beside the track do it: r3d-crew.js; crossed high in front they read as a sign. He only comes when the real mechanic cannot be made: while that one is being made the place stays empty, nobody is swapped for another man) */
    /* two crew who walk by behind him: on a lane where nothing stands, or up and down a free stretch of it */
    { const LN=walkLanes(AV,(a,b)=>{ const p=wp(a,b); return !!RL&&a<RL.a&&RL.level(b)-gyF(p[0],p[1])>0.13-0.055*a; });   /* (nobody walks where the ground lies so low that the rail cuts his face) */ for(let k=0;k<2;k++){ const ln=LN[k]; if(!ln) continue; const lk=dress(k?"crew":"post",rng(h0^(k+5)),LKS.slice(-4)), p=CR.add({walk:1,c:jacket(JACKETS,(h0>>>(k+3))%JACKETS.length,lk),lk:lk,b:(h0>>(k+1))&3,jk:k?0:1,ph:k*2.1}); WALK.push({p:p,a:ln.a,b0:ln.b0,b1:ln.b1,pp:ln.pp,dir:k?-1:1,ph:k*2.1,sp:0.9+0.15*k}); } }
    I.walkSet=setup===7&&!I.hasLady();   /* (with her there they stand: her figure does not walk, it would glide; the stand-in walks with him at his usual place: the tester saw him at (0.70,0.10) between the lens and the rider, his back filled the close shot) */ I.rep=RP; I.on=true; I.people(); I.step(0.016,0,0,false,0,false,""); };
  I.stop=function(){ const LD0=I.reporterObj; if(LD0&&LD0.root){ LD0.root.visible=false; if(LD0.root.parent) LD0.root.parent.remove(LD0.root); }   /* (she leaves the stage with the stage) */
    if(PEO){ PEO.root.visible=false; scene.remove(PEO.root); PEO=null; } if(statics){ scene.remove(statics); statics.geometry.dispose(); statics.material.dispose(); statics=null; } if(CR){ scene.remove(CR.mesh); CR.dispose(); CR=null; } FANS.length=0; WALK=[]; RP=null; repC=null; MECH=null; I.rep=null;
    if(mic){ scene.remove(mic); mic=null; } if(bottle){ scene.remove(bottle); bottle=null; } for(const o of own){ try{ o.dispose&&o.dispose(); }catch(e){} } own.length=0; I.guests=null; HER.on=false; I.on=false; I.i=-1; I.ext=[]; M=null; };
  /* ---------------- what he does ---------------- */
  /* the gestures (hand goals in the frame of his shoulders: forward, right, up; r = +1 his right hand) */
  const REST=[[0.03,-0.23,-0.50],[0.03,0.23,-0.50]], HIP=[[0.0,-0.31,-0.42],[0.0,0.31,-0.42]];
  const TONE_G={ 0:["nod","hip","track","nod","pass"], 1:["fist","pass","chest","nod","hip"], 2:["shrug","down","nod","hip","track"], 3:["pass","track","pass","hip","jump"], 4:["shrug","nod","hip","track"] };
  const KEY_G=[[/^(s_|start|hole)/,["track","pass","nod"]],[/^(took_lead|pass|l_pass|battle|l_push|l_out)/,["pass","pass","jump"]],[/^fall/,["down","track","shrug","nod"]],[/^(win|c_win|l_held)/,["fist","chest","nod","hip"]],[/^(dnf|l_lost|passed)/,["shrug","down","hip"]],[/^(t_whoops|t_ruts|t_rough)/,["track","shrug"]]];
  /* (the tester: no "bottle" either: he wears his helmet, and the bottle went up in front of his goggles; nobody drinks through a chin bar) */
  /* (the tester: no "wipe": the hand went to his brow, over the goggles of a helmet he wears, and hid his face for two seconds of the close shot) */
  const DUR={nod:1.6,hip:2.6,track:2.4,wipe:2.0,pass:2.4,fist:2.2,chest:2.0,bottle:3.2,shrug:2.0,down:2.4,jump:2.6,look:1.2};
  function pickGesture(){ let L=null; for(const q of KEY_G) if(q[0].test(key)){ L=q[1]; break; } if(!L||(gi&1)) L=TONE_G[tone]||TONE_G[0]; const g=L[gi%L.length]; gi=(gi*5+3+((hash(spec.id+"|"+Math.floor(t*3))>>>3)%7))>>>0; return g; }
  const _h=[0,0,0], _hd=[0,0,0], _v3=new THREE.Vector3();
  function actions(dt){ const sg=(hash(spec.id)&1)?1:-1; let lean=0.012, twist=0, look=0, pitch=0, tilt=0, g0=REST[0], g1=REST[1], w0=7, w1=7, cr=0;
    const u=gesture?clamp(gT/gD,0,1):0, e=gesture?(u<0.2?sst(0,0.2,u):1-sst(0.74,1,u)):0, wave=Math.sin(t*5.1)*0.5, k=kick*0.06;
    const G=gesture; let a=null, b=null;
    /* two goals for each hand: what the hand does in this gesture, and where it rests; the gesture's strength e blends them */
    const baseL=HIP[0], baseR=REST[1];
    let tl=baseL, tr=baseR;
    switch(G){
      case "pass": { const q=sst(0.15,0.85,u); tr=[0.30+0.26*q,0.18-0.42*q,-0.22+0.18*Math.sin(q*PI)+k]; tl=baseL; twist=0.25*e*sg; look=0.15*e; break; }
      case "jump": { const q=sst(0.1,0.8,u); tr=[0.38,0.22,-0.28+0.58*q+k]; tl=[0.38,-0.22,-0.28+0.58*q+k]; lean=-0.04*e; pitch=-0.08*e; break; }
      case "track": { tr=[0.56,0.16+0.10*sg,0.0]; tl=baseL; twist=0.55*e*sg; look=0.5*e*sg; break; }
      case "wipe": { tr=[0.20,0.04,0.30+0.03*Math.sin(t*9)]; tl=baseL; pitch=0.18*e; break; }
      case "fist": { tr=[0.24,0.24,0.14+k]; tl=baseL; lean=-0.05*e; pitch=-0.12*e; break; }   /* (the fist beside his helmet with the elbow bent, not a straight arm up over it) */
      case "chest": { tr=[0.22,0.07,-0.16+k]; tl=[0.0,-0.31,-0.40]; pitch=0.12*e; break; }
      case "shrug": { tr=[0.30,0.40,-0.30+0.05*e]; tl=[0.30,-0.40,-0.30+0.05*e]; tilt=0.07*e*sg; pitch=0.10*e; lean=-0.03*e; break; }
      case "down": { tr=[0.20,0.12,-0.45]; tl=baseL; pitch=0.35*e; look=0.2*e*sg; break; }
      case "bottle": { tr=[0.27,0.06,0.10-0.03*sst(0.3,0.5,u)]; tl=baseL; pitch=-0.18*sst(0.3,0.55,u)*(1-sst(0.7,0.9,u)); break; }
      case "nod": { pitch=0.17*Math.sin(Math.min(1,u*1.0)*PI*2)*e; tl=baseL; tr=baseR; break; }
      default: break; }
    const bL=lerp(0,1,e); g0=[lerp(HIP[0][0],tl[0],e||0), lerp(HIP[0][1],tl[1],e||0), lerp(HIP[0][2],tl[2],e||0)]; g1=[lerp(REST[1][0],tr[0],e||0), lerp(REST[1][1],tr[1],e||0), lerp(REST[1][2],tr[2],e||0)];
    if(G==="jump"||G==="shrug"||G==="chest"){ g0=[lerp(HIP[0][0],tl[0],e), lerp(HIP[0][1],tl[1],e), lerp(HIP[0][2],tl[2],e)]; }
    /* while the reporter asks: he listens, hands low, one on the hip, a nod now and then; when he has finished a thought he looks back at the track */
    const lst=I.ask>0.3; if(lst){ g0=HIP[0]; g1=[0.03,0.25,-0.50]; lean=0.012; look=0.0; if(t-nodT>4.2&&I.ask>0.8){ nodT=t; } const nu=(t-nodT)/1.1; if(nu>=0&&nu<1) pitch=0.12*Math.sin(nu*PI*2); }
    /* the first seconds: he has just raced, bent over, his hands on his thighs, then he straightens up and the breath calms down */
    const heave=1-sst(1.6,4.6,t), br=lerp(0.28,1,heave*0.9+0.1)*(1-0.35*sst(8,30,t));
    M.breath=br; const bent=1-sst(2.0,3.8,t); lean+=0.24*bent; cr=0.02*bent; pitch+=0.34*bent; if(bent>0.02){ g0=[lerp(g0[0],-0.10,bent),lerp(g0[1],-0.30,bent),lerp(g0[2],-0.41,bent)]; g1=[lerp(g1[0],-0.10,bent),lerp(g1[1],0.30,bent),lerp(g1[2],-0.41,bent)]; }   /* (his hands on his hips, his head down, the chest heaving; then he looks up to her. Bent over with the hands toward the knees it read as an ape squatting, in three looks) */   /* (the hands ON the thighs a hand above the knees, the arms straight: bent 0.70 with the hips 13 cm down, his knees are 26 cm ahead of the hips at 46 cm, his shoulders 33 cm ahead at 1.20 m; a goal 26 cm ahead of the shoulders, as before, held the hands 34 cm in front of the knees: a man riding a bike that is not there) */
    const sp=lst?0:1, wh=G?(10+4*e):7;
    if(!I.walkSet){ if(M.h0==null) M.h0=M.h; const dc=((Math.atan2(E1[1],E1[0])-M.h0+PI)%(2*PI)+2*PI)%(2*PI)-PI; M.h=M.h0+dc*0.7*bent; }   /* (bent over he looks down ahead of him, toward the lens, and turns to her as he straightens: bent toward her, his peak crossed her face) */
    M.lean+=((lean+0.0)-M.lean)*Math.min(1,dt*(bent>0.02?3:5)); M.crouch+=(cr-M.crouch)*Math.min(1,dt*6); M.twist+=(twist-M.twist)*Math.min(1,dt*5);
    /* his head: at the reporter while he is asked, at the lens a little when he is glad, away to the track on a look */
    const toRep=Math.atan2(repS.z-M.z,repS.x-M.x), dh=((toRep-M.h+PI)%(2*PI)+2*PI)%(2*PI)-PI; let tl2=(lst?0.0:0.0)+look*1+0.25*Math.sin(t*0.31+sg)*(lst?0.4:1);
    { const yw=((M.h+M.twist+tl2-toRep+PI)%(2*PI)+2*PI)%(2*PI)-PI, ex=Math.abs(yw)-0.75; if(ex>0) tl2-=Math.sign(yw)*ex*clamp(I.lastGo||0,0,1); }   /* (while she holds the microphone to him his chin turns at most 43 degrees away from her: further, her arm cannot keep it in front of his mouth; his chest and his pointing arm still turn) */
    M.look+=(((I.walkSet?clamp(dh,-0.9,0.9)*0.8:0)+tl2)-M.look)*Math.min(1,dt*4); M.pitch+=((pitch+0.04*Math.sin(t*0.7))-M.pitch)*Math.min(1,dt*7); M.tilt+=(tilt-M.tilt)*Math.min(1,dt*4);
    M.hand[0].w=wh; M.hand[1].w=wh; M.goal(0,g0[0],g0[1],g0[2]); M.goal(1,g1[0],g1[1],g1[2]); handsOfMan(I.hk,G,e,lst,bent);   /* (r3d-hand.js: what each hand does, and where it lies on him) */ void a; void b; void sp; void bL; void w0; void w1; void wave; }
  I.pose=function(){};
  /* while a moment of the race plays under his words (r3d-show.js) the whole stage steps aside: nobody of it stands frozen by the track in the race's own pictures (race3d.js calls this when the two take turns) */
  I.away=function(a){ const v=!a; if(statics) statics.visible=v; if(CR&&CR.mesh) CR.mesh.visible=v; if(PEO&&PEO.root) PEO.root.visible=v; if(a){ const LD=I.reporterObj; if(LD&&LD.root) LD.root.visible=false; if(mic) mic.visible=false; if(bottle) bottle.visible=false; } };
  /* the whole step: his body, the reporter, the others, the shadows */
  I.step=function(dt,T,level,talking,toneIn,ask,keyIn){ if(!I.on||!M) return; dt=Math.min(Math.max(dt,0),0.1); t+=dt;
    const l0=clamp(level||0,0,1), lv=talking?l0:0; I.askLv=(I.askLv||0)+((ask&&!talking?l0:0)-(I.askLv||0))*Math.min(1,dt*18);   /* (his voice moves him, hers moves her) */ kick=Math.max(0,kick-dt*5); if(lv-lastLevel>0.28&&talking) kick=1; lastLevel=lv;
    I.level+=(lv-I.level)*Math.min(1,dt*18); I.talk+=((talking?1:0)-I.talk)*Math.min(1,dt*6); I.ask+=((ask?1:0)-I.ask)*Math.min(1,dt*(ask?3.2:2.6)); if(toneIn!=null) tone=toneIn|0; if(keyIn!=null&&keyIn!==key){ key=keyIn; }
    /* the gesture: a new one on a pause or an accent while he speaks, none while he listens */
    if(I.ask>0.3&&gesture){ gesture=null; gNext=t+1.0; }
    if(!gesture){ if(I.talk>0.5&&I.ask<0.3&&t>=gNext&&t>3.4){ gesture=pickGesture(); gT=0; gD=DUR[gesture]||2.2; if(gesture==="bottle") gesture="nod";   /* (his helmet stays on: no bottle pressed against the goggles) */ } }
    else { gT+=dt; if(gT>=gD){ gesture=null; gNext=t+1.4+((hash(spec.id+"|n"+Math.floor(t))>>>4)%24)/10; } }
    M.walk=I.walkSet?0.62*(1-sst(11,14,t))*sst(2.4,3.2,t):0; if(M.walk>0.02){ anchor.x+=Math.cos(M.h)*M.walk*dt; anchor.z+=Math.sin(M.h)*M.walk*dt; }
    actions(dt); if(!M.shuffle&&t>5&&((hash(spec.id+"|sh"+Math.floor(t/7))>>>2)%4)===0&&M.walk<0.05) M.shuf(((hash(spec.id)>>>3)&1),0.12,0.05*((hash(spec.id)>>>5)&1?1:-1),t+0.2);
    M.step(dt,t); anchor.x=M.x; anchor.z=M.z; I.x=M.x; I.z=M.z; I.y=gyF(M.x,M.z); I.J=M.J;
    /* the bottle follows his right hand while he drinks */
    if(bottle){ const on=gesture==="bottle"&&gT>0.25&&gT<gD-0.35; bottle.visible=on; if(on){ M.handAt(1,_h); bottle.position.set(_h[0]+Math.cos(M.hc)*0.03,_h[1]+0.05,_h[2]+Math.sin(M.hc)*0.03); bottle.rotation.set(0,0,0); } }
    /* the reporter: the microphone comes to his mouth when he answers and goes back to the reporter's own chin when the reporter asks */
    { if(M.walk>0.02){ repS.x+=Math.cos(M.h)*M.walk*dt; repS.z+=Math.sin(M.h)*M.walk*dt; } const ry=gyF(repS.x,repS.z), hd=Math.atan2(M.z-repS.z,M.x-repS.x), ch=Math.cos(hd), sh=Math.sin(hd), told=I.to>=0, go=I.go=told?lerp(I.go||0,I.to,Math.min(1,dt*10)):clamp(I.talk*(1-I.ask),0,1);   /* (told: V.interviewMic says who speaks next, a moment before he does) */
      M.headAt(_hd); const fa=M.hc+M.look, mxw=_hd[0]+Math.cos(fa)*0.12-(Math.cos(fa)*0.04), mzw=_hd[2]+Math.sin(fa)*0.12, myw=_hd[1]-0.07;
      const dx=mxw-repS.x, dz=mzw-repS.z, lx=dx*ch+dz*sh, lz=-dx*sh+dz*ch, ly=myw-ry, SHY=1.40, ex=lx, ey=ly-SHY, ez=lz-0.20, el=Math.hypot(ex,ey,ez)||1, hx=lx-ex/el*0.22, hy=ly-ey/el*0.22, hz=lz-ez/el*0.22;
      const rc=I.repOn&&RP&&!I.reporterObj; I.lastGo=told?go:lerp(I.lastGo||0,go,Math.min(1,dt*5));
      if(RP){ const m=RP.m; m.x=repS.x; m.z=repS.z; m.h=hd; m.lean+=((0.16+0.05*go)-m.lean)*Math.min(1,dt*3); m.breath=0.25; m.look=0; m.hand[0].w=m.hand[1].w=8;
        m.goal(1,lerp(0.26,hx,go),lerp(0.02,hz,go),lerp(-0.12,hy-SHY,go)+0.006*Math.sin(t*1.7)); m.goal(0,0.05,-0.30,-0.45); m.step(dt,t); RP.J=m.J; }
      /* HER: a figure loaded from a file by the lead (I.reporterObj = {root, update(dt,t,st)?, hand?}); root faces +x; she stands at repS, turned to him */
      const LD=I.reporterObj; if(LD&&LD.root){ if(!LD.root.parent) scene.add(LD.root); LD.root.position.set(repS.x,ry,repS.z); LD.root.rotation.y=-hd; LD.root.visible=true;
        if(LD.update) try{ { const q=LST; q.ask=I.ask; q.level=I.askLv; q.talk=I.talk; q.air=key==="booth"?1:key==="lens"?2:0; q.go=I.lastGo; q.mouth[0]=mxw; q.mouth[1]=myw; q.mouth[2]=mzw; micSpot(M.J,repS.x,repS.z,q.mic);   /* (r3d-hand.js: the microphone's ball 13 cm in front of his drawn chin bar, never in it) */ q.nod=0.5+0.5*Math.sin(t*0.9); q.lens=-E1[0]*sh+E1[1]*ch; q.shade=I.shared; q.key=key; q.tone=tone; q.film=I.film||0; q.wet=I.wet||0; if(LIPS) LIPS.feed(I.lips||null,dt,q);   /* (lips.js: the shape of the sound she makes now, the strong syllable to come, his pauses) */ LD.update(dt,t,q); } }catch(e){} HER.on=!!(LD.joints&&LD.joints(HER.P)); }
      /* the microphone: on the hand of the forearm that is drawn */
      if(mic){ let hxw=0, hyw=0, hzw=0, dX=0, dY=0, dZ=0, on=true;
        if(rc){ RP.m.handAt(1,_h); hxw=_h[0]; hyw=_h[1]; hzw=_h[2]; dX=mxw-hxw; dY=myw-hyw; dZ=mzw-hzw; const dl=Math.hypot(dX,dY,dZ)||1; dX/=dl; dY/=dl; dZ/=dl; }
        else if(LD&&LD.root&&!LD.ownMic){ const g2=I.lastGo, hh=LD.hand&&LD.hand.getWorldPosition?LD.hand.getWorldPosition(_v3):null, ox=hh?hh.x:repS.x+ch*0.30-sh*0.18, oy=hh?hh.y:ry+1.22, oz=hh?hh.z:repS.z+sh*0.30+ch*0.18;
          hxw=lerp(ox,mxw-ch*0.14,g2); hyw=lerp(oy,myw-0.03,g2); hzw=lerp(oz,mzw-sh*0.14,g2); dX=mxw-hxw; dY=myw-hyw; dZ=mzw-hzw; const dl=Math.hypot(dX,dY,dZ)||1; dX/=dl; dY/=dl; dZ/=dl; }
        else on=false; mic.visible=on;   /* (a reporter with a microphone of her own in her hand: the stage's is not drawn) */ if(on){ mic.position.set(hxw+dX*0.01,hyw+dY*0.01+0.01,hzw+dZ*0.01); mic.lookAt(hxw+dX,hyw+dY+0.01,hzw+dZ); } } }
    /* the mechanic watches him, arms folded; the crew walk by; the fans wave */
    if(PEO&&PEO.update){ const q=PST; q.rider[0]=_hd[0]; q.rider[1]=_hd[1]; q.rider[2]=_hd[2]; q.lady[0]=repS.x; q.lady[1]=gyF(repS.x,repS.z)+1.54; q.lady[2]=repS.z; q.talk=I.talk; q.ask=I.ask; q.film=I.film||0; q.wet=I.wet||0; PEO.update(dt,t,q); }
    if(MECH){ MECH.hy=0.25*Math.sin(t*0.4+MECH.ph); MECH.lean=0.02*Math.sin(t*0.6+MECH.ph); }
    for(const w of WALK){ const L=w.b1-w.b0, per=L*14/12, tt=t*w.sp*0.8+w.ph+(w.dir>0?0:per*0.5); let b, dr=w.dir; if(w.pp){ const ph=(tt%(2*per))/per; dr=ph<1?1:-1; b=ph<1?w.b0+L*ph:w.b1-L*(ph-1); } else { const wrap=(tt%per)/per; b=w.dir>0?w.b0+L*wrap:w.b1-L*wrap; }
      const p=wp(w.a,b), q=w.p; q.x=p[0]; q.z=p[1]; q.y=gyF(p[0],p[1]); q.th=Math.atan2(dr>0?RR[1]*camSide:-RR[1]*camSide,dr>0?RR[0]*camSide:-RR[0]*camSide); q.v=1.4*w.sp; q.gait=t*w.sp*4.2+w.ph; const s=Math.sin(q.gait); q.aP=0.1-0.55*s; q.bP=0.1+0.55*s; q.aE=0.3; q.bE=0.3; q.hy=0.3*Math.sin(t*0.5+w.ph); }
    fans(dt);
    if(CR) CR.frame(t);
    for(const e of I.ext){ const m=e.m; m.breath=0.3+0.2*Math.sin(t*0.2); m.goal(0,0.0,-0.31,-0.42); m.goal(1,0.0,0.31,-0.42); m.look=0.3*Math.sin(t*0.23+e.i); m.step(dt,t); e.J=m.J; }
  };
  /* the people behind the fence (2026-12-28; before, one in three held both arms straight up for the whole interview): six ways to stand about, as the crew beside the track have them (r3d-crew.js), never the same
     as the man beside him; they look at the rider and now and then at each other; when he comes, and when he has finished an answer, some of them clap for a moment and one or two put a fist up */
  /* where the two who walk by go (metres behind him): past what stands there, never through the fans, a pole or a box */
  const PATHS={finish:[-5.9,-7.3],podium:[-4.75,-8.8],truck:[-3.70,-8.6],fence:[-6.9,-8.2],tent:[-3.30,-7.2],bike:[-4.15,-5.6],start:[-7.0,-9.9]};
  const STAND=POSES.map(p=>p.a), ARMS=["aP","aA","aE","aT","bP","bA","bE","bT"], AIM=new Float64Array(8);
  let joy=0, joyT=0, spoke=false;
  function fans(dt){ if(t<0.12){ joy=0; joyT=0.1; spoke=false; } if(I.talk>0.6) spoke=true; else if(spoke&&I.ask>0.5){ spoke=false; joy++; joyT=t; }
    for(const f of FANS){ const q=f.p, ph=t+f.ph, S=STAND[f.kind], r=((f.no*73+joy*151+29)%97)/97, u=((f.no*31+joy*17+7)%23)/23, d=t-joyT-0.7*u, on=d>0&&d<1.5+1.9*(1-u), clap=on&&r<(joy?0.30:0.50), fist=on&&!clap&&!f.calm&&r<(joy?0.35:0.60), oth=!clap&&!fist&&Math.sin(ph*0.31*q.w+f.no*1.7)>f.tk, g=(clap||fist?null:oth?f.t1:f.t0)||M;   /* (each has something to look at: him, her, the bike, the track, and the one beside him, with whom he talks) */
      if(f.k2>=0){ const w=clap||fist?f.kk:Math.sin(ph*0.11*q.w+f.no*2.3+1)>0.25?1:0; f.kk=t<0.12?w:f.kk<w?Math.min(w,f.kk+dt/1.3):Math.max(w,f.kk-dt/1.3); }   /* (now and then somebody changes how he stands, in his own time; at the rail he draws the arm back over it before he lets it down, and the other way round) */
      const Z=f.k2>=0?STAND[f.k2]:S, R=f.kind===6&&Z!==S, X=R?1-f.kk:f.kk, us=q.ry!=null?sst(0,0.62,X):sst(0,1,X), ue=q.ry!=null?sst(0.38,1,X):us; for(let i=0;i<8;i++){ const u=(i&3)<2?us:ue; AIM[i]=S[i]+(Z[i]-S[i])*(R?1-u:u); } AIM[0]+=0.03*Math.sin(ph*0.8); AIM[4]+=0.03*Math.sin(ph*0.7+1);
      if(f.cam){ const sh=(I.talk>0.5&&Math.sin(t*0.45+f.ph*2)>-0.3)||(on&&joy>0); for(let i=0;i<8;i++) AIM[i]=(sh?CAMS:CAMR)[i]; q.fl+=((sh?1:0)-q.fl)*Math.min(1,dt*4); }   /* (who wears the photographers' bib has a camera: it hangs in his hand at the waist, and he takes pictures while the rider talks; he does not clap) */
      else if(clap){ const c=0.20*Math.max(0,Math.sin(t*12.5+f.ph*3))-0.18; AIM[0]=AIM[4]=0.65; AIM[1]=AIM[5]=c; AIM[2]=AIM[6]=1.0; AIM[3]=AIM[7]=0.6; }
      else if(fist){ const w=Math.sin(t*7.5+f.ph); AIM[0]=1.95+0.22*w; AIM[1]=0.34; AIM[2]=1.50-0.30*w; AIM[3]=0.2; }   /* (a fist pumped with the elbow bent, at the height of the head: not a straight arm up, as if he hailed a taxi) */
      const k=t<0.12?1:Math.min(1,dt*(clap||fist?16:5)); for(let i=0;i<8;i++) q[ARMS[i]]+=(AIM[i]-q[ARMS[i]])*k;
      let see=Math.atan2(g.z-q.z,g.x-q.x)-q.th; see-=Math.round(see/(2*PI))*2*PI; const aside=f.tk<1?0:sst(0.90,0.97,Math.sin(ph*0.43*q.w+f.no)), k3=t<0.12?1:Math.min(1,dt*3.2);
      q.hy+=((clamp(see,-1.05,1.05)*0.86+0.08*Math.sin(ph*0.9)+aside*(f.no&1?0.7:-0.7))*(f.cam?1-q.fl:1)-q.hy)*k3; q.hp+=((oth?f.d1:f.d0)-q.hp)*k3; q.lean=0.02+0.02*Math.sin(ph*0.6)+(f.cam?0.16*q.fl:0); } }
  /* ---------------- the cameras ---------------- */
  I.isWide=false;
  /* the stage's own frame: a along the lens' axis (toward the camera), b to the screen's right (mirrored by camSide). A: over the reporter's shoulder, shoulder high, he stands in the right third; B: the reaction, closer, from his other side; C: the set */
  const SHOTS={ close:{a:2.3,b:0.0,eye:1.46,aimB:0.10,aimH:1.46,fov:24}, react:{a:1.9,b:-0.80,eye:1.46,aimB:0.0,aimH:1.50,fov:26}, wide:{a:5.4,b:-1.0,eye:1.62,aimB:0.0,aimH:1.15,fov:38} };
  I.aspect=1.78;
  /* the two-shot (waist up, both in three-quarter profile, he nearer and bigger) and her short close shot: only when she is there; without her the picture stays on him */
  I.hasLady=function(){ return !!(I.reporterObj&&I.reporterObj.root); };
  function pairShot(kind,u){ const bx=M?M.x:anchor.x, bz=M?M.z:anchor.z, dx=repS.x-bx, dz=repS.z-bz, dl=Math.hypot(dx,dz)||1, ux=dx/dl, uz=dz/dl; let nx=-uz, nz=ux; if(nx*E1[0]+nz*E1[1]<0){ nx=-nx; nz=-nz; }
    const mx=(bx+repS.x)/2, mz=(bz+repS.z)/2, y0=I.y, sw=t, sx=0.010*Math.sin(sw*1.31)+0.005*Math.sin(sw*2.9+1), sy=0.007*Math.sin(sw*1.07+2), asp=I.aspect||1.78, port=asp<1.2;
    if(kind==="two"){ const d=2.7, fov=port?2*Math.atan((0.64/asp)/d)*180/PI:30; out.eye[0]=mx+nx*d-ux*0.55+sx; out.eye[1]=y0+1.42+sy; out.eye[2]=mz+nz*d-uz*0.55+sx*0.6; out.target[0]=mx-ux*(port?0:0.10); out.target[1]=y0+(port?2.06-0.64/asp:1.38);   /* (an upright phone: the two heads side by side across its width, the frame's top a hand over his helmet; it was 1.9 m across, the heads 25 pixels wide, a third of it the fence and the stands) */ out.target[2]=mz-uz*(port?0:0.10); out.fov=fov; }
    else { const d=2.0, fov=port?2*Math.atan(0.47/d)*180/PI:24; out.eye[0]=repS.x+nx*d+ux*0.35+sx; out.eye[1]=y0+(port?1.5:1.47)+sy; out.eye[2]=repS.z+nz*d+uz*0.35+sx*0.6; out.target[0]=repS.x; out.target[1]=y0+(port?1.39:1.42); out.target[2]=repS.z; out.fov=fov; }   /* (on a phone held upright as on the TV: her head and shoulders down to the hips (0.92 to 1.86 m), not head to knees) */   /* (her eyes on the upper third) */
    return out; }
  I.camera=function(shot,u){ if(!I.on) return null; let nm=shot==="set"?"wide":shot; if((nm==="two"||nm==="lady")&&!I.hasLady()) nm=nm==="two"?"close":"react"; if(nm==="two"||nm==="lady"){ curShot=nm; I.repOn=false; I.isWide=false; return pairShot(nm,u); } const S=SHOTS[nm]||SHOTS.close; curShot=nm; I.repOn=false;   /* (the tester: the borrowed rider in helmet and race kit held the microphone in every close shot; without her the close shot is his alone) */ I.isWide=S===SHOTS.wide; const sw=t; u=clamp(u||0,0,1);
    /* the hand-held breath: a few millimetres and a quarter of a degree, three slow waves each */
    const sx=0.011*Math.sin(sw*1.31)+0.006*Math.sin(sw*2.9+1)+0.004*Math.sin(sw*0.43), sy=0.008*Math.sin(sw*1.07+2)+0.004*Math.sin(sw*2.3), lx=0.014*Math.sin(sw*0.9+0.5)+0.005*Math.sin(sw*2.2), ly=0.009*Math.sin(sw*1.6)+0.004*Math.sin(sw*3.1);
    const push=S===SHOTS.wide?0.0:0.14*u, bx=M?M.x:anchor.x, bz=M?M.z:anchor.z, y0=I.y;
    const ea=S.a-push, eb=S.b*camSide; let fov=S.fov, aimH=S.aimH, eyeH=S.eye;
    /* a phone held upright (the page is taller than wide): the rider's helmet and chest in the upper 60 % of the picture, his words under him; the lens widens until his shoulders fit */
    let aimB=S.aimB; if(I.aspect<1.2&&S!==SHOTS.wide){ const d=Math.hypot(S.a,S.b), rc=S===SHOTS.react, halfV=rc?0.70:0.555; fov=2*Math.atan(halfV/d)*180/PI; aimH=(rc?2.03:2.00)-halfV; eyeH=Math.min(eyeH,aimH+0.2); if(S===SHOTS.close&&I.hasLady()) aimB+=0.10; }   /* (and the close shot turns a hand toward her: her microphone in the picture, not only his back) */   /* (upright phone: his helmet with a hand's breadth over it down to the hips (0.89 to 2.00 m), as the TV frames him (it was his whole body); his reaction, seen past his shoulder, a little wider (0.63 to 2.03 m) */   /* (the tester: a hand's breadth over the helmet; at 1.90 the frame's top edge cut it) */
    out.eye[0]=bx+E1[0]*ea+RR[0]*eb+sx; out.eye[1]=y0+eyeH+sy; out.eye[2]=bz+E1[1]*ea+RR[1]*eb+sx*0.6; out.eye[1]=Math.max(out.eye[1],gyF(out.eye[0],out.eye[2])+0.5);   /* (never in the dirt: the low phone lens stood in a mound) */
    out.target[0]=bx+RR[0]*aimB*camSide+lx; out.target[1]=y0+aimH+ly; out.target[2]=bz+RR[1]*aimB*camSide+lx*0.4;
    out.fov=fov; return out; };
  return I;
}
