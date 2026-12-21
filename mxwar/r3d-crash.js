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
export const KINDS=["lowside","highside","bars","case","whoops","tangle","tip"];
export const NAMES={lowside:"lowside",highside:"highside",bars:"over the bars",case:"case on a jump",whoops:"whoops crash",tangle:"collision",tip:"tip-over"};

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
  const T=f.terr||{}, sev=clamp(f.sev==null?0.4:f.sev,0,1), v=f.v||10, fast=clamp((v-7)/9,0,1), w={lowside:0,highside:0,bars:0,case:0,whoops:0,tangle:0,tip:0};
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
  a.push([0.55,1.02,0.45],[0.55,1.02,-0.45],[-0.2,0.88,0],[0.62,0.9,0],[-0.85,0.72,0],[0,0.28,0]); return a; })();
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
  whoops:{vx:0.85,vy:2.4,vz:0.05,wr:0,wp:-3.6,wy:0,mu:1.0,e:0.12,il:0.5,damp:2.2,lies:["down"],y0:1.1,d:[2.2,0.5]},
  tangle:{vx:0.7,vy:1.9,vz:0.4,wr:-2.6,wp:-2.0,wy:3.2,mu:0.9,e:0.18,il:0.55,damp:2.0,lies:["down","sideL","back"],y0:1.1,d:[2.2,2.0]},
  tip:{vx:0.55,vy:0.5,vz:0.20,wr:2.2,wp:0.5,wy:0,mu:0.6,e:0.05,il:1,damp:3.0,lies:["sideL","back"],y0:1.0,d:[-0.9,1.0]}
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
    default: roll=rd*1.25*sst(0,0.38,t); yaw=side*0.9*(1-Math.exp(-t*2.2));
  }
  roll*=bk;   /* a bike that ends nearly upright (leaning on its stand against the berm) instead of flat on its side */
  return {roll:roll,pitch:pitch,yaw:yaw,hop:hop};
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
    rx0:slideEnd-0.1, rz0:latEnd-side*0.7, rx1:slideEnd, rz1:latEnd, ex:0, ez:0};
  P.ex=P.rdd+1.2; P.rpi=P.rpi-TAU*Math.round(P.rpi/TAU); P.rro=P.rro-TAU*Math.round(P.rro/TAU); P.ryw=P.ryw-TAU*Math.round(P.ryw/TAU);
  P.ez=clamp(-side*(hw+4.5),-hw-6,hw+6)-lat0;   /* the way off the track: away from the bike's side (relative to where he went down) */
  return P;
}

/* ---------------- the whole sequence on the hold's clock ---------------- */
/* three ways to get up and go on, by how hard it was: fast (bounces up, jogs to the bike), normal, slow (lies still, holds a shoulder, limps) */
const STY={fast:{lie:0.25,rise:0.85,sp:2.6,lift:0.8,mount:0.6,fr:[0.2,0.8],hold:0},normal:{lie:0.7,rise:1.5,sp:1.6,lift:0.95,mount:0.75,fr:[0.5,0.5],hold:0},slow:{lie:1.6,rise:2.6,sp:0.95,lift:1.1,mount:0.9,fr:[0.85,0.15],hold:1}};
export function styleOf(ck,sev,out){ if(ck==="tip"||(ck==="lowside"&&sev<0.45)||(ck==="whoops"&&sev<0.3)||(ck==="bars"&&sev<0.25)) return "fast"; if(sev>0.7||ck==="case"||ck==="highside"||(out&&sev>0.55)) return "slow"; return "normal"; }
/* knots (s from the fall): t1 lie ends, t2 on his feet, t3 at the bike, t4 the bike is up, t5 started, t6 on it, t7 settled; down = the hold's length (remount) or Infinity (out: t1 lie ends, t2 up, t3 off the track) */
export function layout(P,down,out){
  const nm=styleOf(P.ck,P.sev,out), st=STY[nm], rest=P.X.rest, key=down+"|"+out;
  if(P._lk===key) return P._l;
  const L={st:st,name:nm,rest:rest,ck:P.ck};
  if(out){ const sev=P.sev, dist=Math.hypot(P.ex-P.rdd,P.ez-P.rll); let lie=0.3+0.9*sev, rise=1.0+0.6*sev, walk=Math.min(3.0,dist/(1.4+1.4*(1-sev))+0.6);
    /* the director's crash shot lasts about 7.6 s: he is up and off the track (or on his way) inside it: the whole sequence is squeezed to 7.2 s from the fall */
    { const tot=lie+rise+walk, av=Math.max(2.4,7.2-rest); if(tot>av){ const k=Math.max(0.5,av/tot); lie*=k; rise*=k; walk=Math.max(1.4,walk*k); } }
    L.t1=rest+lie; L.t2=L.t1+rise; L.t3=L.t2+walk; L.t4=L.t5=L.t6=L.t7=L.t3; L.end=1e9; }
  else {
    const dist=Math.hypot(P.rx0-P.rdd,P.rz0-P.rll)+0.4, walk=Math.max(0.6,dist/st.sp), fixed=st.lie+st.rise+walk+st.lift+st.mount+0.25, avail=down-rest;
    let k=1, slack=0; if(avail>=fixed) slack=avail-fixed; else k=Math.max(0.25,avail/fixed);
    L.t1=rest+st.lie*k+slack*st.fr[0]; L.t2=L.t1+st.rise*k; L.t3=L.t2+walk*k; L.t4=L.t3+st.lift*k; L.t5=L.t4+slack*st.fr[1]; L.t6=L.t5+st.mount*k; L.t7=L.t6+0.25*k; L.end=down;
  }
  P._lk=key; P._l=L; return L;
}
const _s={b:{},r:{}};
const angD=(a,b)=>{ let d=b-a; while(d>PI) d-=TAU; while(d<-PI) d+=TAU; return d; };
/* sample the sequence at t. Returns a reused object {b: the bike {dd, lat (from the crash spot), roll, pitch, yaw, hop, lift}, r: the rider {mode "body"|"ride", dd, lat, hy (the hip's target height over the dirt),
   roll, pitch, face (heading off the track's, toward +lat), spread, walk, phase, stand, reach, hold, prop, kick, air}} */
export function sample(P,L,t){
  const X=P.X, rest=L.rest, ts=P.ts, tt=Math.min(t,ts), b=_s.b, r=_s.r, out=L.end>=1e8;
  const bf=bikeFall(P.ck,t,ts,P.side,P.rd,P.v0,P.bk);
  b.dd=P.v0*tt-0.5*P.a*tt*tt; b.lat=clamp(P.lat0+P.side*Math.min(P.lm,0.9*tt),-P.bl,P.bl)-P.lat0;
  const lift=out?0:sst(L.t3,L.t4,t); b.lift=lift;
  b.roll=bf.roll*(1-lift); b.yaw=bf.yaw*(1-lift*0.8); b.pitch=bf.pitch*(1-lift); b.hop=bf.hop*(1-lift); b.pitchFall=bf.pitch;
  r.air=0; r.spread=0; r.walk=0; r.phase=0; r.stand=0; r.reach=0; r.hold=0; r.prop=0; r.kick=0; r.mode="body"; r.face=0; r.roll=0; r.pitch=0; r.rise=0;
  const sty=L.st;
  if(t<=rest){ const f=Math.min(t,TMAX);
    r.dd=atT(X.T,X.n,f,0); r.lat=atT(X.T,X.n,f,1); r.hy=atT(X.T,X.n,f,2); r.roll=atT(X.T,X.n,f,3); r.pitch=atT(X.T,X.n,f,4); r.face=atT(X.T,X.n,f,5); r.air=atT(X.T,X.n,f,6);
    r.spread=r.air>0.5?0.8:1.0; if(t>rest-0.5) r.spread=lerp(r.spread,0.7,sst(rest-0.5,rest,t)); r.pitch0=r.pitch; }
  else {
    r.dd=P.rdd; r.lat=P.rll; r.roll=P.rro; r.pitch=P.rpi; r.face=P.ryw; r.spread=0.7; r.hy=P.rhy;
    const fw=out?Math.atan2(P.ez-P.rll,Math.max(0.5,P.ex-P.rdd)):Math.atan2(P.rz0-P.rll,P.rx0-P.rdd);
    if(t<L.t1){ r.hold=sty.hold?sst(rest+0.3,rest+1.1,t):0; }
    else if(t<L.t2){ const u=sst(L.t1,L.t2,t); r.roll=P.rro*(1-u); r.pitch=P.rpi*(1-u); r.spread=0.7*(1-u); r.stand=u; r.prop=Math.sin(u*PI)*0.95; r.hold=sty.hold?1-u*0.35:0;
      r.hy=lerp(P.rhy,0.96,u); r.face=lerp(P.ryw,fw,u*u); r.rise=u; }
    else {
      r.roll=0; r.pitch=0; r.stand=1; r.spread=0; r.hy=0.96; r.rise=1;
      if(out){ const u=sst(L.t2,L.t3,t); r.dd=lerp(P.rdd,P.ex,u); r.lat=lerp(P.rll,P.ez,u); r.walk=t<L.t3?1:0; r.phase=t*(sty.hold?5.5:8); r.hold=sty.hold?(t<L.t3?0.85:0.5):0; { const u2=sst(L.t3+0.1,L.t3+0.9,t); r.face=t<L.t3?fw:Math.atan2(P.side*u2,1-u2*0.9); } r.walkOut=1; }
      else if(t<L.t3){ const u=sst(L.t2,L.t3,t); r.dd=lerp(P.rdd,P.rx0,u); r.lat=lerp(P.rll,P.rz0,u); r.walk=1; r.phase=t*(sty.sp>2?10:8); r.hold=sty.hold?0.7:0; r.face=fw; }
      else { r.dd=P.rx0; r.lat=P.rz0; const fb=-P.rdir*1.0;   /* facing the bike */
        r.face=fb;
        if(t<L.t4){ r.reach=sst(L.t3,L.t3+0.4,t); r.hold=sty.hold?0.4*(1-sst(L.t3,L.t3+0.8,t)):0; }
        else if(t<L.t5){ r.reach=0.55; const ph=(t-L.t4)/1.7, f=ph-Math.floor(ph); r.kick=f<0.45?Math.sin(f/0.45*PI):0; }
        else if(t<L.t6){ const u=sst(L.t5,L.t6,t); r.reach=0.55*(1-u); r.dd=lerp(P.rx0,P.rx1,u); r.lat=lerp(P.rz0,P.rz1,u); r.face=lerp(fb,0,u); }
        else r.mode="ride"; }
    }
  }
  return _s;
}
