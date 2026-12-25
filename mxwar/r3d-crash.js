/* MOTOCROSS WAR 3D — THE CRASH KINDS (fix46d, the CEO: "there needs to be variations for when a rider crashes"). Pure functions, no THREE, no DOM: the solo page and the Party TV
   both draw their crashes from this one file (race3d.js crashPose), and the tests and the 500-race statistic load it in node.
   What it decides (never the engine's numbers: the hold, the place and the time of a crash stay the time model's; only HOW the fall is drawn):
   - choose(f): the KIND of the fall, from facts the view has (where on the track: whoops / a jump's landing / a corner / the braking zone before one / a straight; the speed;
     the severity = how much the lost war cost (the card gap: "a worse card falls harder", read back from the hold's length); who is round him (a collision); the first-turn bunch),
     with a deterministic tie-break from stable ids (race key, seat, lap): the same crash looks the same on a second TV and in a replay. Never Math.random.
       lowside  a corner: the bike goes out from under him; rider and bike slide to the outside of the berm
       highside a fast corner: the rear steps out and flings him over the top
       bars     braking into a corner / a straight: over the bars, one flip, onto his back
       case     a jump's landing: cased it, the bike cartwheels, he is thrown ahead and tumbles
       whoops   in the whoops: the bike pitches into the next bump, he face-plants and slides
       tangle   a collision in the pack / the first turn: clipped from the side, spun round and flung
       tip      a slow drop in a rut or a hairpin (mild remount crashes)
   - build(): the fall as a table (the rider: a small rigid-body integration with ground contact, so a flip lands and rolls and settles by itself) + closed forms for the bike;
     layout(): the whole sequence on the hold's clock (fall, lie, get up, walk, check the bike, lift it, mount), however long the hold is; sample(): one instant of it.
   Rider body frame (poseBody): origin the hip, +Y up the spine, +X the chest's front, +Z right; Euler order YXZ here (pitch about the body's Z first, then a roll about the travel axis,
   then the heading): lying face down = pitch -PI/2, on his back = pitch +PI/2, on his side = a roll of +-PI/2 on top of that. Bike frame: +X forward, +Y up, +Z right, order YZX. */
const PI=Math.PI, TAU=2*PI, G=9.8;
const clamp=(x,a,b)=>x<a?a:x>b?b:x, sst=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); }, lerp=(a,b,t)=>a+(b-a)*t;
export const KINDS=["lowside","highside","bars","case","whoops","tangle","tip","slam"];   /* (slam, brief 98: over-jumped, down flat and hard: the bike bottoms, bucks and throws him over the front. Only a fall with that reason: choose() never picks it) */
export const NAMES={lowside:"lowside",highside:"highside",bars:"over the bars",case:"case on a jump",whoops:"whoops crash",tangle:"collision",tip:"tip-over",slam:"flat landing"};
/* brief 98: THE FALL THAT FITS THE REASON (causes.js; the model's: race.js whyFall). why = the reason, sev 0..1, v (m/s), h = a stable number 0..1 */
export function kindOf(why,sev,v,h){
  switch(why){
    case "over": return "slam";
    case "short": return "case";
    case "nose": return "bars";
    case "crook": return "highside";
    case "whoops": return "whoops";
    case "swap": return h<0.55||sev>0.6?"highside":"whoops";
    case "rut": return v<9&&sev<0.45?"tip":h<0.25?"lowside":"bars";   /* (the front wheel stops in it and he goes on: mostly over the bars; the front washing out is what "too fast" looks like) */
    case "hot": return sev>0.62||h<0.22?"highside":"lowside";
    case "contact": return "tangle"; }
  return null; }

/* a stable number in [0,1) from the race, the seat and the lap (FNV-1a): the same crash on every screen */
export function hash01(key,seat,lap,salt){
  let h=2166136261>>>0; const s=String(key||"")+"|"+(seat|0)+"|"+(lap|0)+"|"+(salt||0);
  for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; }
  h^=h>>>13; h=Math.imul(h,0x5bd1e995)>>>0; h^=h>>>15; return (h>>>0)/4294967296;
}
/* how hard the fall: 0 (a soft drop: a won-by-a-point war) .. 1 (the worst card gap), read back from the model's hold: hold = C * p * sqrt(E) * (CG0 + CG1 * dv / 12).
   holdMs: the hold, tm: the time model's race (tm.P, tm.p, tm.E); null when unknown */
export function sevFromHold(holdMs,tm){
  try{ const P=tm.P, base=P.C*tm.p*Math.sqrt(tm.E), x=(holdMs/1000)/base; if(!isFinite(x)||!(base>0)) return null; return clamp((x-P.CG0)/P.CG1,0,1); }catch(e){ return null; }
}

/* ---------------- where on the track: the facts of the spot (Course = MX.Course, C = the built course, s = the loop position where he goes down) ---------------- */
export function terrain(Course,C,s,tmp){
  const o=tmp||{}, f={whoops:false,jump:false,jumpPast:-1,big:false,rhythm:false,corner:false,tight:false,kc:0,brake:false,tag:"",sand:false};
  const feats=C.feats||[];
  for(let q=0;q<feats.length;q++){ const ft=feats[q], d=Course.wrap(C,s-(ft.from-4)), len=(ft.to-ft.from)+4;
    if(ft.k==="whoops"&&d<len+2) f.whoops=true;
    else if(ft.k==="rhythm"&&d<len+22){ f.jump=true; f.rhythm=true; f.jumpPast=Math.max(0,d-4-(ft.to-ft.from)); f.big=f.big||!!ft.combo; }
    else if((ft.k==="jump"||ft.k==="step")&&d<len+26){ f.jump=true; f.jumpPast=Math.max(0,d-4-(ft.to-ft.from)); f.big=f.big||!!ft.big||(ft.h||0)>2.6; }
    else if(ft.k==="sand"&&d<len) f.sand=true; }
  let kc=0, kb=0;
  for(const ds of [-6,0,6,12,18]){ const k=Course.frame(C,s+ds,o).k||0; if(Math.abs(k)>Math.abs(kc)) kc=k; }
  const k0=Math.abs(Course.frame(C,s,o).k||0); f.tag=Course.frame(C,s,o).tag||"";
  for(const ds of [10,16,22,30,38,46]){ const k=Course.frame(C,s+ds,o).k||0; if(Math.abs(k)>Math.abs(kb)) kb=k; }
  f.kc=kc; f.corner=Math.abs(kc)>=1/46; f.tight=Math.abs(kc)>=1/17; f.brake=!f.corner&&k0<1/90&&Math.abs(kb)>=1/30;
  return f;
}

/* ---------------- the choice ----------------
   f = {out: a crash out, sev 0..1, v: his riding speed (m/s), terr: terrain(), pack: riders within reach (count), first: the first-turn bunch, h: hash01 in [0,1)} */
export function choose(f){
  const T=f.terr||{}, sev=clamp(f.sev==null?0.4:f.sev,0,1), v=f.v||10, fast=clamp((v-7)/9,0,1), w={lowside:0,highside:0,bars:0,case:0,whoops:0,tangle:0,tip:0,slam:0};
  if(T.whoops){ w.whoops+=6; w.bars+=0.7; }
  if(T.jump){ w.case+=(T.rhythm?3.2:4.2)*(0.55+0.6*fast)*(T.jumpPast<14?1:0.55); w.bars+=1.6; w.whoops+=T.rhythm?0.4:0; }
  if(T.corner&&!T.whoops){ const c=T.tight?1.25:1; w.lowside+=3.4*c*(1.2-sev); w.highside+=2.7*c*(0.25+sev)*(0.45+0.7*fast); w.tip+=(T.tight||v<8.5)&&sev<0.4?3.2*(1-sev*2):0.3; w.bars+=T.jump?0:0.5; }
  if(T.brake&&!T.whoops&&!T.jump){ w.bars+=3.4*(0.4+0.8*fast); w.lowside+=0.9; w.tip+=0.5*(1-sev); }
  if(!T.corner&&!T.brake&&!T.whoops&&!T.jump){ w.bars+=2.1*(0.4+0.8*fast); w.lowside+=1.3; w.tip+=1.8*(1-sev)*(1.2-fast); w.highside+=0.4*sev; w.case+=0.3; }
  if(T.sand){ w.tip+=1.5; w.lowside+=0.6; }
  const n=f.pack|0; if(n>=1) w.tangle+=f.first?7+2*Math.min(n,4):(n>=3?4.5+n:1.0+1.7*n);
  if(f.first){ w.tangle+=3; w.lowside*=0.3; w.highside*=0.2; w.case*=0.2; w.whoops*=0.4; w.tip*=0.5; }
  if(f.out){ w.tip*=0.12; w.highside*=1.5; w.case*=1.4; w.bars*=1.25; w.tangle*=0.9; }
  let tot=0; for(const k of KINDS) tot+=w[k];
  if(!(tot>0)) return "bars";
  let x=clamp(f.h==null?0.5:f.h,0,0.999999)*tot;
  for(const k of KINDS){ if(x<w[k]) return k; x-=w[k]; }
  return "bars";
}

/* ---------------- the rider's fall: a small rigid-body integration ----------------
   body points (hip origin) for the lowest point, so a flip, a slide on his back and a face-plant all rest ON the dirt */
const RP=[[0.05,0.80,0],[0.14,0.66,0],[0.14,0.30,0],[0,0.52,0.22],[0,0.52,-0.22],[-0.12,0.02,0],[-0.06,-0.90,0.14],[-0.06,-0.90,-0.14],[0.10,-0.45,0.15],[0.10,-0.45,-0.15]];
export function riderYmin(roll,pitch){ const cp=Math.cos(pitch), sp=Math.sin(pitch), cr=Math.cos(roll), sr=Math.sin(roll); let m=1e9; for(let i=0;i<RP.length;i++){ const p=RP[i], y=cr*(sp*p[0]+cp*p[1])-sr*p[2]; if(y<m) m=y; } return m; }
/* the bike: a wheel is a disc (hub 0.74 m fore and aft, radius 0.34, a tyre 0.05 wide), the bars, the seat, the fenders, the engine's bottom */
const BPTS=(function(){ const a=[]; for(const hx of [0.74,-0.74]) for(let q=0;q<4;q++){ const ph=q*PI/2; for(const zz of [0.05,-0.05]) a.push([hx+0.34*Math.cos(ph),0.34+0.34*Math.sin(ph),zz]); }
  a.push([0.22,1.22,0.42],[0.22,1.22,-0.42],[0.31,1.24,0],[-0.2,0.957,0],[0.62,0.985,0],[0.985,0.82,0],[-1.035,1.03,0],[0,0.33,0]); return a; })();   /* (brief 116: the new bike's bars, seat, fenders and skid plate: r3d-bike-model.js) */
export function bikeYmin(roll,pitch){ const cp=Math.cos(pitch), sp=Math.sin(pitch), cr=Math.cos(roll), sr=Math.sin(roll); let m=1e9; for(let i=0;i<BPTS.length;i++){ const p=BPTS[i], y=sp*p[0]+cp*(cr*p[1]-sr*p[2]); if(y<m) m=y; } return m; }

/* fix12 (brief 54, crashes that look real): the bike's slide is a braking run from the rider's real speed v0 (m/s, up to 18) at a deceleration a (m/s^2, 2.6..9.5; 7.5 = the old script):
   it lasts ts = v0 / a and covers v0^2 / (2 a), and drifts sideways at 0.9 m/s up to lm (1.6 m, up to 2.4 m for a long slide: a fallen pair never blocks the whole width). The view picks a so the bike stops ON the model's crash point. */
export const A_DEF=7.5, V_MAX=18;
export function slideInfo(v0,a){ const v=clamp(v0||6,3,V_MAX), aa=clamp(a||A_DEF,2.6,9.5), ts=v/aa, end=v*v/(2*aa); return {v0:v,a:aa,ts:ts,end:end,lm:clamp(1.6+0.025*Math.max(0,end-7),1.6,2.4)}; }
const DT=1/60, TMAX=5.2;
const wrapTo=(a,t)=>t+TAU*Math.round((a-t)/TAU);
/* the lies he can end in: [pitch, roll] */
const LIE={down:[-PI/2,0],back:[PI/2,0],sideB:[PI/2,0.0],sideL:[-PI/2,PI/2*0.9],sideR:[-PI/2,-PI/2*0.9]};
function nearestLie(pitch,roll,cands){ let b=null, bd=1e9; for(const c of cands){ const dp=wrapTo(pitch,c[0])-pitch, dr=wrapTo(roll,c[1])-roll, d=dp*dp+dr*dr*0.6; if(d<bd){ bd=d; b=c; } } return b; }
function simRider(q){
  const n=Math.ceil(TMAX/DT)+1, T=new Float32Array(n*8);
  let x=0,z=0,y=q.y0,vx=q.vx,vy=q.vy,vz=q.vz,roll=0,pitch=0,yaw=0,wr=q.wr,wp=q.wp,wy=q.wy,lie=null,rest=-1,calm=0,hit=false,gnd=false;
  for(let i=0;i<n;i++){
    const o=i*8, ym0=riderYmin(roll,pitch); T[o]=x; T[o+1]=z; T[o+2]=y; T[o+3]=roll; T[o+4]=pitch; T[o+5]=yaw; T[o+6]=(y+ym0)>0.18?1:0;
    const sp=Math.hypot(vx,vz); T[o+7]=sp;
    vy-=G*DT; x+=vx*DT; z+=vz*DT; y+=vy*DT; roll+=wr*DT; pitch+=wp*DT; yaw+=wy*DT;
    const ym=riderYmin(roll,pitch);
    if(y+ym<=0.02||(gnd&&vy<=0.9&&y+ym<0.14)){   /* on the dirt (or skimming it: a slide hugs the ground as he turns over) */
      y=0.02-ym; if(vy<0){ if(!hit&&vy<-1.5){ hit=true; vx*=q.il; vz*=q.il; wr*=0.7; wp*=0.7; } vy=-vy*q.e; if(vy<0.9) vy=0; } gnd=vy<=0.9;
      const s2=Math.hypot(vx,vz), dec=q.mu*G*DT; if(s2>dec){ const k=(s2-dec)/s2; vx*=k; vz*=k; } else { vx=vz=0; }
      const dm=Math.exp(-DT*q.damp); wr*=dm; wp*=dm; wy*=Math.exp(-DT*2.5);
      if(s2<q.settle){ if(!lie) lie=nearestLie(pitch,roll,q.lies);
        const tp=wrapTo(pitch,lie[0]), tr=wrapTo(roll,lie[1]); wp+=(70*(tp-pitch)-2*8.4*wp)*DT; wr+=(70*(tr-roll)-2*8.4*wr)*DT;
        if(Math.abs(tp-pitch)<0.03&&Math.abs(tr-roll)<0.03&&s2<0.2) calm++; else calm=0;
        if(calm>12&&rest<0) rest=i*DT; }
    } else gnd=false;
  }
  if(rest<0) rest=TMAX-0.3;
  return {T:T,n:n,rest:rest,lie:lie};
}
function atT(T,n,t,k){ const f=clamp(t/DT,0,n-1), i=Math.min(n-2,Math.floor(f)), u=f-i; return T[i*8+k]*(1-u)+T[(i+1)*8+k]*u; }

/* ---------------- the fall of each kind: the launch of the rider and the shape of the bike's fall ----------------
   o = {v0 (the crash script's slide speed, m/s), side (+1 right / -1 left: the way the bike goes), k (the corner's curvature, signed), nb (the neighbour's side, collision), sev, out, h} */
const SPEC={   /* vx: his launch speed along the track in v0 (the slide speed), vy up, vz sideways (m/s per v0), wr / wp: roll / pitch rates (rad/s), il: what is left of the speed at the first hard landing, d: where he comes to rest past the bike's end (m: along, across) */
  lowside:{vx:0.85,vy:0.7,vz:0.10,wr:1.6,wp:2.4,wy:0.0,mu:0.75,e:0.10,il:0.9,damp:2.2,lies:["back","sideB"],y0:1.0,d:[1.4,0.5]},
  highside:{vx:0.8,vy:4.0,vz:0.22,wr:6.0,wp:-1.2,wy:0.4,mu:0.9,e:0.22,il:0.5,damp:1.8,lies:["down","back","sideL"],y0:1.2,d:[2.8,2.4]},
  bars:{vx:1.0,vy:3.0,vz:0.04,wr:0,wp:-6.4,wy:0,mu:0.9,e:0.2,il:0.5,damp:1.6,lies:["back","down"],y0:1.15,d:[3.2,0.7]},
  case:{vx:1.0,vy:5.0,vz:0.10,wr:2.6,wp:-4.6,wy:0.6,mu:0.9,e:0.25,il:0.45,damp:1.4,lies:["down","back","sideL"],y0:1.3,d:[4.6,1.3]},
  whoops:{vx:0.85,vy:2.8,vz:0.05,wr:0,wp:-5.6,wy:0,mu:1.0,e:0.12,il:0.5,damp:1.6,lies:["back"],y0:1.1,d:[2.2,0.5]},   /* (brief 98: over the front onto his back; with half the turn (-3.6) he slid along standing on his head for two seconds) */
  tangle:{vx:0.7,vy:1.9,vz:0.4,wr:-2.6,wp:-2.0,wy:3.2,mu:0.9,e:0.18,il:0.55,damp:2.0,lies:["down","sideL","back"],y0:1.1,d:[2.2,2.0]},
  tip:{vx:0.55,vy:0.5,vz:0.20,wr:2.2,wp:0.5,wy:0,mu:0.6,e:0.05,il:1,damp:3.0,lies:["sideL","back"],y0:1.0,d:[-0.9,1.0]},
  slam:{vx:1.0,vy:3.4,vz:0.07,wr:1.2,wp:-5.4,wy:0.3,mu:0.95,e:0.24,il:0.5,damp:1.6,lies:["back","down"],y0:0.95,d:[3.8,1.1]}
};
/* the bike's own fall (closed forms of the time t, the slide time ts): rotations (roll toward rd, pitch, yaw toward side) and a hop (m) */
function bikeFall(ck,t,ts,side,rd,v0,bk){
  let roll=0,pitch=0,yaw=0,hop=0;
  switch(ck){
    case "lowside": roll=rd*1.42*sst(0,0.26,t); yaw=side*0.55*(1-Math.exp(-t*2.0)); break;
    case "highside": roll=rd*1.4*sst(0.30,0.80,t); yaw=side*0.7*sst(0.05,0.6,t); hop=0.35*Math.max(0,Math.sin(clamp(t/0.7,0,1)*PI)); pitch=0.25*Math.sin(clamp(t/0.5,0,1)*PI); break;
    case "bars": { const a=sst(0,0.30,t), b=sst(0.42,0.95,t); pitch=-1.0*a*(1-b); roll=rd*1.38*sst(0.5,1.0,t); yaw=side*0.5*sst(0.3,1.2,t); hop=0.2*a*(1-b); break; }
    case "case": { const u=clamp(t/1.15,0,1); pitch=-TAU*sst(0.0,1.15,t); roll=rd*1.35*sst(1.0,1.6,t)+rd*0.8*Math.sin(u*PI); yaw=side*0.6*sst(0.2,1.4,t); hop=1.4*Math.max(0,Math.sin(u*PI)); break; }
    case "whoops": pitch=-0.75*sst(0,0.28,t)*(1-sst(0.32,0.7,t)); roll=rd*1.38*sst(0.45,1.0,t); yaw=side*0.9*sst(0.2,1.1,t); hop=0.25*Math.max(0,Math.sin(clamp(t/0.6,0,1)*PI)); break;
    case "tangle": roll=rd*1.34*sst(0.18,0.75,t); yaw=side*1.25*sst(0.0,0.9,t); hop=0.18*Math.max(0,Math.sin(clamp(t/0.5,0,1)*PI)); break;
    case "tip": roll=rd*1.42*sst(0,1.0,t); yaw=side*0.3*sst(0,1.2,t); break;
    case "slam": { const u=clamp((t-0.07)/0.72,0,1); hop=0.62*Math.max(0,Math.sin(u*PI)); pitch=-0.95*sst(0.07,0.42,t)*(1-sst(0.62,1.05,t)); roll=rd*1.38*sst(0.42,1.05,t); yaw=side*0.8*sst(0.12,1.1,t); break; }   /* flat on both wheels, bottomed: the back bucks up, the nose digs in, over on its side */
    default: roll=rd*1.25*sst(0,0.38,t); yaw=side*0.9*(1-Math.exp(-t*2.2));
  }
  roll*=bk;   /* a bike that ends nearly upright (leaning on its stand against the berm) instead of flat on its side */
  return {roll:roll,pitch:pitch,yaw:yaw,hop:hop};
}

/* ---------------- brief 100 (fix round 1): HOW HE GOES TO THE BIKE ----------------
   The lying bike's outline in the track's frame (its wheels, engine, seat and bars rolled and yawed as the view draws them), and the walk to a spot on its LEFT (the side a rider mounts from; the kick lever is on the right):
   straight when that is clear, else round the front wheel (or the back one), never through the bike. The spot is where the bike's own frame says (a distance from its middle line that is the lying bike's reach plus 0.40 m,
   closing to 0.70 m as the bike stands up), so a bike that lies with its bars to the left is lifted from the bars' side at a safe distance. FPT: the bike's points in its own frame (x forward, y up, z right). */
const FPT=(function(){ const a=[]; for(const x of [0.71,-0.70]) for(let k=0;k<12;k++){ const ph=k/12*TAU; a.push([x+0.33*Math.cos(ph),0.34+0.33*Math.sin(ph),0]); }
  for(let x=-0.3;x<=0.35;x+=0.13) for(let y=0.35;y<=0.95;y+=0.12) for(const z of [-0.12,0.12]) a.push([x,y,z]);
  for(const z of [-0.4,-0.25,-0.1,0.1,0.25,0.4]) a.push([0.22,1.22,z]); for(let x=-0.95;x<-0.3;x+=0.12) a.push([x,1.00,0]); return a; })();
/* how far the bike's left reaches (negative z, in its own frame) when it is rolled by `roll` (the bars' end, the seat's left edge, the front wheel's rim): enough for the walk and the lift */
const zLeft=roll=>{ const sr=Math.sin(roll), cr=Math.cos(roll); return Math.min(sr*1.22-cr*0.4, sr*0.95-cr*0.12, sr*0.67-cr*0.05); };
const SPOT_X=-0.10, SPOT_Z=0.70, SPOT_GAP=0.40;
const zlOf=roll=>Math.max(SPOT_Z,SPOT_GAP-zLeft(roll));
const angW=a=>{ a=(a+PI)%TAU; if(a<0) a+=TAU; return a-PI; };
function plen(c){ let L=0; for(let i=1;i<c.length;i++) L+=Math.hypot(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1]); return L; }
function pathOf(P){
  if(P.path) return P.path;
  const f=bikeFall(P.ck,6,P.ts,P.side,P.rd,P.v0,P.bk), cy=Math.cos(f.yaw), sy=Math.sin(f.yaw), bd=P.v0*P.ts-0.5*P.a*P.ts*P.ts, bl=P.latEnd, cr=Math.cos(f.roll), sr=Math.sin(f.roll);
  const toT=(x,z)=>[bd+x*cy+z*sy, bl-x*sy+z*cy], pts=[];
  for(const q of FPT){ const zr=sr*q[1]+cr*q[2]; const p=toT(q[0],zr); pts.push(p); }
  const zl=zlOf(f.roll), R0=[P.rdd,P.rll], S=toT(SPOT_X,-zl), dx=R0[0]-bd, dz=R0[1]-bl, rz=dx*sy+dz*cy;
  const xr=dx*cy-dz*sy, A1=toT(1.9,-zl), B1=toT(-1.9,-zl), A0=toT(Math.max(1.9,xr+0.3),rz), B0=toT(Math.min(-1.9,xr-0.3),rz);
  const cand=[[R0,S],[R0,A1,S],[R0,B1,S],[R0,A0,A1,S],[R0,B0,B1,S]];
  const clear=c=>{ let m=1e9, run=0; const L=plen(c); for(let i=1;i<c.length;i++){ const a=c[i-1], b=c[i], sl=Math.hypot(b[0]-a[0],b[1]-a[1]); const n=Math.max(1,Math.ceil(sl/0.1));
      for(let k=0;k<=n;k++){ const u=k/n, x=a[0]+(b[0]-a[0])*u, y=a[1]+(b[1]-a[1])*u; if(run+sl*u<0.5) continue;   /* (he may start close: he fell beside it) */
        for(let j=0;j<pts.length;j++){ const d=Math.hypot(x-pts[j][0],y-pts[j][1]); if(d<m) m=d; } }
      run+=sl; } return m; };
  const turn=c=>{ let m=0; for(let i=2;i<c.length;i++){ const h0=Math.atan2(c[i-1][1]-c[i-2][1],c[i-1][0]-c[i-2][0]), h1=Math.atan2(c[i][1]-c[i-1][1],c[i][0]-c[i-1][0]); m=Math.max(m,Math.abs(angW(h1-h0))); } return m; };   /* (a walk that doubles back on itself is never chosen while a gentler way is clear) */
  let best=null, bestL=1e9, any=null, anyC=-1e9;
  for(const c of cand){ const L=plen(c)+(turn(c)>2.0?50:0), cl=clear(c); if(cl>=SPOT_GAP-0.02){ if(L<bestL){ bestL=L; best=c; } } else if(cl>anyC){ anyC=cl; any=c; } }
  const c=best||any, v=[], cum=[0]; for(let i=0;i<c.length;i++){ if(i&&Math.hypot(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1])<1e-4) continue; v.push(c[i]); }
  for(let i=1;i<v.length;i++) cum.push(cum[i-1]+Math.hypot(v[i][0]-v[i-1][0],v[i][1]-v[i-1][1]));
  if(v.length<2){ v.push([v[0][0]+0.01,v[0][1]]); cum.push(0.01); }
  const hd=[]; for(let i=1;i<v.length;i++) hd.push(Math.atan2(v[i][1]-v[i-1][1],v[i][0]-v[i-1][0]));
  P.path={v:v,cum:cum,len:cum[cum.length-1],hd:hd,clear:best?1:0};
  return P.path;
}
/* where he is on the walk, s metres from the start: fills o.dd, o.lat and returns the heading of the stretch he is on */
function pathAt(pa,s,o){
  s=clamp(s,0,pa.len); let i=1; while(i<pa.v.length-1&&s>pa.cum[i]) i++;
  const a=pa.v[i-1], b=pa.v[i], sl=Math.max(1e-6,pa.cum[i]-pa.cum[i-1]), u=clamp((s-pa.cum[i-1])/sl,0,1); o.dd=a[0]+(b[0]-a[0])*u; o.lat=a[1]+(b[1]-a[1])*u;
  return pa.hd[i-1];
}
/* build the crash: c = the crash record (c.ck, c.v0, c.side, c.kind "remount"|"out", c.sev, c.kc the corner's curvature (signed), c.nb the neighbour's side, c.hw the track's half width);
   returns the plan: the rider's table, the bike's end, where he stands by the bike and where he goes when out */
export function build(c){
  const ck=SPEC[c.ck]?c.ck:"bars", S=SPEC[ck], SI=slideInfo(c.v0,c.a), v0=SI.v0, side=c.side||1, kc=c.kc||0, sev=clamp(c.sev==null?0.4:c.sev,0,1);
  const rdir=-side;                          /* the way the rider goes sideways: away from the bike's side (the old script's; the camera and the marshal count on it) */
  const rd=ck==="lowside"?-side:side;      /* the way the bike lies: a lowside bike drops on its inside, the rest on the side they slide to */
  const sc=0.85+0.3*sev;                    /* a worse card falls harder: further and faster */
  const q={vx:S.vx*v0*(ck==="tip"?1:sc), vy:S.vy*(ck==="tip"?1:(0.8+0.4*sev)), vz:S.vz*v0*rdir, wr:S.wr*rdir, wp:S.wp, wy:S.wy*(c.nb?-c.nb:rdir), mu:S.mu, e:S.e, il:S.il, damp:S.damp, settle:3.2, y0:S.y0,
    lies:S.lies.map(k=>{ const l=LIE[k]; return k==="sideL"?[l[0],l[1]*(rdir>0?1:-1)]:l; })};
  if(ck==="tangle"&&c.nb){ q.vz=-c.nb*(2.4+1.0*sev); q.wr=c.nb*2.6; }
  if(ck==="highside"){ q.wr=S.wr*(0.9+0.3*sev)*rdir; }   /* over the high side: flung over the top, the bike the other way */
  const ts=SI.ts, slideEnd=SI.end, lat0=c.lat0||0, hw=c.hw||4, bl=c.kind==="out"?hw+1.5:hw-0.6;
  let R=simRider(q);
  /* a long slide (fix12): at 14-17 m/s the table's own friction and first-landing loss stop him in 10-14 m, and stretching that by 2x would launch him faster than the bike. Instead
     the dirt is made to carry him as far as the bike goes: friction down and the speed kept at the first landing, found by bisection on one number p (a few table runs, once per fall) */
  { const wS0=0.8+0.4*sev, ddT0=slideEnd+S.d[0]*wS0, r00=atT(R.T,R.n,R.rest,0);
    if(ck!=="tip"&&ddT0>1.3*r00){ let lo=0, hi=1, bR=null, bE=1e9;
      for(let it=0;it<6;it++){ const p=(lo+hi)/2; q.il=S.il+(0.97-S.il)*p; q.mu=S.mu*(1-0.75*p); const Rt=simRider(q), rr=atT(Rt.T,Rt.n,Rt.rest,0), e=Math.abs(rr-ddT0*0.97); if(e<bE){ bE=e; bR=Rt; } if(rr<ddT0*0.97) lo=p; else hi=p; }
      if(bR) R=bR; } }
  const latEnd=clamp(lat0+side*Math.min(SI.lm,0.9*ts),-bl,bl)-lat0;       /* the bike's lateral rest (the view clamps it to the dirt: a bike that will be ridden on stays on the track) */
  const tr=R.rest;
  /* where he comes to rest: past the bike's end by the kind's own distance (a worse card falls further): the table is stretched to land there, so no kind throws him out of the shot */
  { const w=0.8+0.4*sev, ddT=slideEnd+S.d[0]*w, rdd0=atT(R.T,R.n,tr,0), rll0=atT(R.T,R.n,tr,1), llT=rdir*S.d[1]*w;
    const kx=rdd0>0.3?clamp(ddT/rdd0,0.3,2.4):1, kz=Math.abs(rll0)>0.2?clamp(llT/rll0,0,1.5):1;
    for(let i=0;i<R.n;i++){ R.T[i*8]*=kx; if(Math.abs(rll0)>0.2&&llT*rll0>0) R.T[i*8+1]*=kz; } }
  let tg=0.07; for(let i=4;i<R.n;i++) if(R.T[i*8+6]<0.5){ tg=i*DT; break; }
  const P={ck:ck,v0:v0,a:SI.a,lm:SI.lm,side:side,rd:rd,rdir:rdir,ts:ts,slideEnd:slideEnd,latEnd:latEnd,lat0:lat0,bl:bl,sev:sev,kc:kc,X:R,out:c.kind==="out",bk:c.bk||1,fxT:[tg,tg+0.4,tg+0.85],
    rdd:atT(R.T,R.n,tr,0), rll:atT(R.T,R.n,tr,1), rhy:atT(R.T,R.n,tr,2), rpi:atT(R.T,R.n,tr,4), rro:atT(R.T,R.n,tr,3), ryw:atT(R.T,R.n,tr,5),
    rx0:slideEnd-0.1, rz0:latEnd-0.7, rx1:slideEnd, rz1:latEnd, ex:0, ez:0, kh:c.kh==null?0.5:c.kh};   /* (brief 100: he waits on the bike's LEFT, the side a rider mounts from, the kick lever is on the right; kh = a stable hash for how many kicks) */
  P.ex=P.rdd+1.2; P.rpi=P.rpi-TAU*Math.round(P.rpi/TAU); P.rro=P.rro-TAU*Math.round(P.rro/TAU); P.ryw=P.ryw-TAU*Math.round(P.ryw/TAU);
  P.ez=clamp(-side*(hw+4.5),-hw-6,hw+6)-lat0;   /* the way off the track: away from the bike's side (relative to where he went down) */
  return P;
}

/* ---------------- the whole sequence on the hold's clock ---------------- */
/* three ways to get up and go on, by how hard it was: fast (bounces up, jogs to the bike), normal, slow (lies still, holds a shoulder, limps) */
const STY={fast:{lie:0.25,rise:0.85,sp:2.6,lift:0.8,mount:0.6,fr:[0.2,0.8],hold:0},normal:{lie:0.7,rise:1.5,sp:1.6,lift:0.95,mount:0.75,fr:[0.5,0.5],hold:0},slow:{lie:1.6,rise:2.6,sp:0.95,lift:1.1,mount:0.9,fr:[0.85,0.15],hold:1}};
export function styleOf(ck,sev,out){ if(ck==="tip"||(ck==="lowside"&&sev<0.45)||(ck==="whoops"&&sev<0.3)||(ck==="bars"&&sev<0.25)) return "fast"; if(sev>0.7||ck==="case"||ck==="highside"||ck==="slam"||(out&&sev>0.55)) return "slow"; return "normal"; }
/* brief 100 (the CEO: "show them kick starting the bike"): THE KICK-START on the hold's clock. After the bike is up (t4) he swings his leg over it (sw), stands astride with his left foot on the dirt and the right boot on the kick lever's foot bar (pre: he flips the bar out), then
   n strokes: prep (the hips rise on the left leg), drive (the hips drop, the boot rides the lever down: the lever's bottom is kBt), return (the lever springs back); after a failed stroke he bends over the bars and catches his breath (breath); the last stroke fires the engine (tf): a puff, the bike shivers,
   two blips, the lever is tucked in, the left foot goes to its peg, a glance over the shoulder (post), then he rides on (t6, the old riding pose) at exactly the model's moment (down). The times are the sound's too (kickInfo). Quick bounce-up falls kick once in about 1.4 s, the others take 2.2 s or more; the time is taken from the lying first, then a quicker walk, never from the hold. */
const KSTY={fast:{sw:0.34,pre:0.0,prep:0.17,drive:0.14,ret:0.16,post:0.76,bre:0.18,kmin:1.4},normal:{sw:0.50,pre:0.25,prep:0.28,drive:0.20,ret:0.22,post:1.0,bre:0.34,kmin:2.2},slow:{sw:0.58,pre:0.35,prep:0.30,drive:0.22,ret:0.24,post:1.05,bre:0.52,kmin:2.2}};
const breathOf=(i,KS,sev)=>KS.bre*(0.4+0.9*sev)*(i>1?1.25:1);
function kTotal(n,KS,sev){ let k=KS.sw+KS.pre+KS.post; for(let i=0;i<n;i++){ k+=KS.prep+KS.drive; if(i<n-1) k+=KS.ret+breathOf(i+1,KS,sev); } return k; }
/* how many strokes: one for about half of the falls, two for about a third, three or four for the rest; harder falls and long holds more (the stable hash, never Math.random) */
let KFORCE=0; export function kickForce(n){ KFORCE=n|0; }   /* (a test rigs the number of strokes) */
export function nKicks(kh,sev,avail){ if(KFORCE>0) return KFORCE; const sc=0.72*clamp(kh,0,1)+0.14*clamp(sev,0,1)+0.14*clamp((avail-8)/30,0,1), n=sc<0.43?1:sc<0.71?2:sc<0.86?3:4; return n; }
/* knots (s from the fall): t1 lie ends, t2 on his feet, t3 at the bike, t4 the bike is up (the swing over starts), tS astride, t5 the engine fires, t6 the riding pose takes over, t7 = the hold's end; down = the hold's length (remount) or Infinity (out: t1 lie ends, t2 up, t3 off the track) */
export function layout(P,down,out){
  const nm=styleOf(P.ck,P.sev,out), st=STY[nm], rest=P.X.rest, key=down+"|"+out;
  if(P._lk===key) return P._l;
  const L={st:st,name:nm,rest:rest,ck:P.ck,kSt:[1e9,1e9,1e9,1e9],kDn:[1e9,1e9,1e9,1e9],kBt:[1e9,1e9,1e9,1e9],kRe:[1e9,1e9,1e9,1e9],n:0,tS:1e9,tf:1e9,kick:null};
  if(out){ const sev=P.sev, dist=Math.hypot(P.ex-P.rdd,P.ez-P.rll); let lie=0.3+0.9*sev, rise=1.0+0.6*sev, walk=Math.min(3.0,dist/(1.4+1.4*(1-sev))+0.6);
    /* the director's crash shot lasts about 7.6 s: he is up and off the track (or on his way) inside it: the whole sequence is squeezed to 7.2 s from the fall */
    { const tot=lie+rise+walk, av=Math.max(2.4,7.2-rest); if(tot>av){ const k=Math.max(0.5,av/tot); lie*=k; rise*=k; walk=Math.max(1.4,walk*k); } }
    L.t1=rest+lie; L.t2=L.t1+rise; L.t3=L.t2+walk; L.t4=L.t5=L.t6=L.t7=L.t3; L.end=1e9; }
  else {
    const pa=pathOf(P), dist=pa.len+0.4, walk0=Math.max(0.6,dist/Math.max(st.sp,pa.len>2.5?1.7:0)), avail=down-rest, KS=KSTY[nm], tail=0.25, sev=P.sev;
    let n=nKicks(P.kh,sev,avail); const minOther=st.lie*0.25+st.rise*0.6+walk0*0.6+st.lift*0.6+tail*0.6;
    while(n>1&&avail<minOther+kTotal(n,KS,sev)) n--;
    const Kn=kTotal(n,KS,sev), need=st.lie+st.rise+walk0+st.lift+Kn+tail;
    let lie=st.lie, rise=st.rise, walk=walk0, lift=st.lift, tl=tail, pre=KS.pre, k=1;
    if(avail>=need){ const slack=avail-need, toPre=Math.min(0.9,slack*(1-st.fr[0])*0.7); lie+=slack-toPre; pre+=toPre; }
    else { let d=need-avail, c;
      c=Math.min(d,lie*0.75); lie-=c; d-=c;
      if(d>0){ c=Math.min(d,walk*0.4); walk-=c; d-=c; }
      if(d>0){ c=Math.min(d,(rise+lift)*0.4); const w=rise/(rise+lift); rise-=c*w; lift-=c*(1-w); d-=c; }
      if(d>0){ c=Math.min(d,tl*0.4); tl-=c; d-=c; }
      if(d>0){ const tot=lie+rise+walk+lift+Kn+tl; k=Math.max(0.25,avail/tot); } }
    L.t1=rest+lie*k; L.t2=L.t1+rise*k; L.t3=L.t2+walk*k; L.t4=L.t3+lift*k;
    L.sw=KS.sw*k; L.tS=L.t4+L.sw; L.pre=pre*k; L.n=n; L.sev=sev;
    /* the strokes: kSt the prep starts, kDn the drive starts, kBt the lever hits the bottom, kRe the lever is back (the last one does not return: the engine fires) */
    let t=L.tS+L.pre; for(let i=0;i<4;i++){ if(i>=n){ L.kSt[i]=L.kDn[i]=L.kBt[i]=L.kRe[i]=1e9; continue; }
      if(i>0) t+=breathOf(i,KS,sev)*k; L.kSt[i]=t; L.kDn[i]=t+KS.prep*k; L.kBt[i]=L.kDn[i]+KS.drive*k; L.kRe[i]=L.kBt[i]+(i<n-1?KS.ret*k:0); t=L.kRe[i]; }
    L.tf=L.kBt[n-1]+0.03*k; L.t5=L.tf; L.post=KS.post*k; L.tPost=L.kBt[n-1]+L.post;
    L.t7=down; L.t6=Math.max(L.tPost,down-tl*k); L.end=down;
    L.kick={n:n,tb:L.kBt,td:L.kDn,tf:L.tf,t0:L.tS+L.pre,tr:L.t6,post:L.post,end:down};
  }
  P._lk=key; P._l=L; return L;
}
/* his heading on the walk, the corners turned over 0.36 s (the stretch's heading averaged over the time round now: a turn is never faster than 100 degrees in a third of a second) */
function pathHead(P,L,t){
  const pa=P.path, o=pathHead.o||(pathHead.o={dd:0,lat:0}), hs=pathHead.h||(pathHead.h=new Float64Array(61)), C=30;
  for(let k=0;k<61;k++){ const tk=clamp(t+(k-C)*0.014,L.t2,L.t3); hs[k]=pathAt(pa,sst(L.t2,L.t3,tk)*pa.len,o); }
  for(let k=C+1;k<61;k++) hs[k]=hs[k-1]+angW(hs[k]-hs[k-1]); for(let k=C-1;k>=0;k--) hs[k]=hs[k+1]+angW(hs[k]-hs[k+1]);
  let acc=0; for(let k=0;k<61;k++) acc+=hs[k]-hs[C];
  return hs[C]+acc/61;
}
/* the facing: along the walk, then (from just before he arrives) a turn of at least 0.45 s to the bike (at most 10 degrees a frame), then, over the last 0.4 s before the bike is up, to the bike's own heading (where the kick pose starts) */
function faceTurn(P,L,t,hw,yawNow){
  const pa=P.path, hE=pa.hd[pa.hd.length-1], d1=angW(1.0-hE), d2=angW(-yawNow-1.0), tT0=Math.max(L.t2+0.05,L.t3-0.7), Td=Math.max(0.2,Math.min(Math.max(0.55,Math.abs(d1)*0.22),L.t4-tT0-0.05));
  return hw+d1*sst(tT0,tT0+Td,t)+d2*sst(L.t4-0.4,L.t4,t);
}
/* his place by the bike (t3 on): the bike's own frame, on its left */
function spotAt(P,b,r,up){
  const zl=zlOf(b.roll), cy=Math.cos(b.yaw), sy=Math.sin(b.yaw);
  r.dd=b.dd+SPOT_X*cy-zl*sy; r.lat=b.lat-SPOT_X*sy-zl*cy;
}
const _s={b:{},r:{}};
/* the kick-start (brief 100): fills r.ksw (the swing over the bike 0..1), r.ks (the lever's stroke 0..1), r.kf (its foot bar out 0..1), r.kh (the hips above / below their rest, m), r.kb (bent over the bars, catching his breath 0..1), r.kfoot (the right boot goes from the lever to its peg),
   r.kseat (sits down), r.kleft (the left foot leaves the dirt for its peg), r.kgl (a glance over his shoulder), r.kbl (the throttle blips 0..1, for the sound and the bike's rock), r.kn (the stroke now: 1..4, 0 none) and the bike's lean, dip, pitch and rock (b.klean, b.kdip, b.kpitch, b.kroll) */
const KUP=0.015, KDN=0.025;
function kickFill(P,L,t,r,b){
  const n=L.n, tS=L.tS, tf=L.tf, pk=Math.max(0.3,L.post), sw=sst(L.t4,tS,t); r.ksw=sw;
  let s=0, kh=0, kb=0, dr=0;
  r.kn=0; r.kfoot=0; r.kleft=0; r.kseat=0; r.kgl=0; r.kbl=0;   /* (the pooled sample object is shared by every fallen rider: nothing may be left over from another rider's phase) */
  r.kf=sst(tS-0.05,tS+0.18,t);
  for(let i=0;i<n;i++){
    if(t>=L.kSt[i]&&t<L.kBt[i]){ r.kn=i+1;
      if(t<L.kDn[i]) kh=KUP*sst(L.kSt[i],L.kDn[i],t);
      else { const y=clamp((t-L.kDn[i])/(L.kBt[i]-L.kDn[i]),0,1), e=Math.pow(y,1.25); s=e; kh=KUP-(KUP+KDN)*e; dr=Math.sin(y*PI*0.5+0.0); } }
    else if(t>=L.kBt[i]&&i<n-1&&t<L.kRe[i]){ r.kn=i+1; const z=sst(L.kBt[i],L.kRe[i],t); s=1-Math.pow(z,0.6); kh=-KDN*(1-z); dr=1-z; }
    else if(i<n-1&&t>=L.kRe[i]&&t<L.kSt[i+1]){ const v=(t-L.kRe[i])/Math.max(0.05,L.kSt[i+1]-L.kRe[i]); kb=Math.sin(clamp(v,0,1)*PI); }
  }
  /* the engine fires at tf (the last stroke's bottom): the lever springs back, the boot goes to its peg, the left foot leaves the dirt, he sits down, tucks the lever in, glances back */
  if(t>=L.kBt[n-1]){ const p=clamp((t-tf)/(pk-0.03),0,1); r.kn=t<tf+0.06?n:0;
    s=t<tf?1:1-sst(tf,tf+0.16,t); kh=-KDN; dr=t<tf?1:Math.max(0,1-(t-tf)/0.2);
    r.kfoot=sst(0.15,0.45,p); r.kleft=sst(0.40,0.75,p); r.kseat=sst(0.22,0.70,p); r.kgl=sst(0.55,0.85,p);
    r.kf=Math.min(r.kf,1-sst(0.30,0.60,p)); r.kbl=Math.max(Math.exp(-Math.pow((p-0.16)/0.07,2)),Math.exp(-Math.pow((p-0.34)/0.07,2)));
    b.klean=-0.30*(1-sst(0.30,0.80,p))*sw; kh=-KDN*(1-r.kseat);
    b.kroll=0.012*Math.sin((t-tf)*90)*Math.max(0,1-p/0.14); b.kpitch=0.014*r.kbl; }
  else b.klean=-0.30*sw;
  r.ks=s; r.kh=kh; r.kb=kb; b.kdip=0.022*dr; b.kpitch-=0.012*dr;
}
const angD=(a,b)=>{ let d=b-a; while(d>PI) d-=TAU; while(d<-PI) d+=TAU; return d; };
/* sample the sequence at t. Returns a reused object {b: the bike {dd, lat (from the crash spot), roll, pitch, yaw, hop, lift}, r: the rider {mode "body"|"ride", dd, lat, hy (the hip's target height over the dirt),
   roll, pitch, face (heading off the track's, toward +lat), spread, walk, phase, stand, reach, hold, prop, kick, air}} */
export function sample(P,L,t){
  const X=P.X, rest=L.rest, ts=P.ts, tt=Math.min(t,ts), b=_s.b, r=_s.r, out=L.end>=1e8;
  const bf=bikeFall(P.ck,t,ts,P.side,P.rd,P.v0,P.bk);
  b.dd=P.v0*tt-0.5*P.a*tt*tt; b.lat=clamp(P.lat0+P.side*Math.min(P.lm,0.9*tt),-P.bl,P.bl)-P.lat0;
  const lift=out?0:sst(L.t3,L.t4,t); b.lift=lift;
  b.roll=bf.roll*(1-lift); b.yaw=bf.yaw*(1-lift*0.8); b.pitch=(lift>0?bf.pitch-TAU*Math.round(bf.pitch/TAU):bf.pitch)*(1-lift);   /* (a case's whole somersault is taken out before the lift: the bike comes up without turning) */ b.hop=bf.hop*(1-lift); b.pitchFall=bf.pitch;
  r.air=0; r.spread=0; r.walk=0; r.phase=0; r.stand=0; r.reach=0; r.hold=0; r.prop=0; r.kick=0; r.mode="body"; r.face=0; r.roll=0; r.pitch=0; r.rise=0;
  r.ksw=0; r.ks=0; r.kf=0; r.kh=0; r.kb=0; r.kfoot=0; r.kseat=0; r.kleft=0; r.kgl=0; r.kbl=0; r.kn=0; b.klean=0; b.kdip=0; b.kpitch=0; b.kroll=0;
  const sty=L.st;
  if(t<=rest){ const f=Math.min(t,TMAX);
    r.dd=atT(X.T,X.n,f,0); r.lat=atT(X.T,X.n,f,1); r.hy=atT(X.T,X.n,f,2); r.roll=atT(X.T,X.n,f,3); r.pitch=atT(X.T,X.n,f,4); r.face=atT(X.T,X.n,f,5); r.air=atT(X.T,X.n,f,6);
    r.spread=r.air>0.5?0.8:1.0; if(t>rest-0.5) r.spread=lerp(r.spread,0.7,sst(rest-0.5,rest,t)); r.pitch0=r.pitch; }
  else {
    r.dd=P.rdd; r.lat=P.rll; r.roll=P.rro; r.pitch=P.rpi; r.face=P.ryw; r.spread=0.7; r.hy=P.rhy;
    const pa0=out?null:pathOf(P), fw=out?Math.atan2(P.ez-P.rll,Math.max(0.5,P.ex-P.rdd)):pa0.hd[0];
    if(t<L.t1){ r.hold=sty.hold?sst(rest+0.3,rest+1.1,t):0; }
    else if(t<L.t2){ const u=sst(L.t1,L.t2,t); r.roll=P.rro*(1-u); r.pitch=P.rpi*(1-u); r.spread=0.7*(1-u); r.stand=u; r.prop=Math.sin(u*PI)*0.95; r.hold=sty.hold?1-u*0.35:0;
      r.hy=lerp(P.rhy,0.96,u); r.face=P.ryw+angD(P.ryw,fw)*u*u; r.rise=u; }
    else {
      r.roll=0; r.pitch=0; r.stand=1; r.spread=0; r.hy=0.96; r.rise=1;
      if(out){ const u=sst(L.t2,L.t3,t); r.dd=lerp(P.rdd,P.ex,u); r.lat=lerp(P.rll,P.ez,u); r.walk=t<L.t3?1:0; r.phase=t*(sty.hold?5.5:8); r.hold=sty.hold?(t<L.t3?0.85:0.5):0; { const u2=sst(L.t3+0.1,L.t3+0.9,t); r.face=t<L.t3?fw:Math.atan2(P.side*u2,1-u2*0.9); } r.walkOut=1; }
      else if(t<L.t3){ const pa=P.path, u=sst(L.t2,L.t3,t); pathAt(pa,u*pa.len,r); const h=pathHead(P,L,t); r.walk=1; r.phase=t*(sty.sp>2?10:8); r.hold=sty.hold?0.7:0; r.face=faceTurn(P,L,t,h,b.yaw); }
      else { spotAt(P,b,r,t<L.t4?1:0);   /* (he stands on the bike's left, at its own safe distance, the bike's own frame carries him: it closes in as the bike comes up) */
        r.face=faceTurn(P,L,t,pathHead(P,L,t),b.yaw);
        if(t<L.t4){ r.reach=sst(L.t3,L.t3+0.4,t); r.hold=sty.hold?0.4*(1-sst(L.t3,L.t3+0.8,t)):0;
          { const zl1=zlOf(b.roll), t0=t-0.03, lf0=sst(L.t3,L.t4,t0), zl0=zlOf(bikeFall(P.ck,t0,P.ts,P.side,P.rd,P.v0,P.bk).roll*(1-lf0)); r.walk=0.8*clamp(Math.abs(zl1-zl0)/0.03/1.3,0,1); r.phase=t*6; } }
        else if(t<L.t6){ r.mode="kick"; kickFill(P,L,t,r,b); }
        else r.mode="ride"; }
    }
  }
  return _s;
}
