/* MOTOCROSS WAR 3D - TWO RIDERS COME TO BLOWS AND SECURITY PULLS THEM APART (number 11 of the list; brief 97; the CEO, 2026-12-23: "sometimes they could even fist fight and security will have to break them up"). VIEW ONLY:
   which two, and whether at all, is fights.js (the race's own record); the race, its places and its results are never read or changed here. Everything is made up by the game; nobody is hurt (gloves against helmets and chest
   protectors, most of it misses), no kicking, nothing used as a weapon.
   2026-12-27 (N4, the CEO: "Fights have to be more aggressive than that. They should be able to take off their helmets and start beating each other up, showing blood"): the fight is now an ICE-HOCKEY FIGHT: the script is a
   seeded PLAN (r3d-fight-plan.js: six courses, never the same twice, 25 to 40 s): a shove, chest to chest, the goggles and the helmets come off (chin strap, both hands, over the head, thrown down; one is swung once and dropped, never used to
   hit with; one is pulled off by the other man), a fist fight with jersey grabs, hooks, straight punches and body shots that LAND (the head snaps, the body turns, a step back, the knees give), a takedown and a few punches on the ground,
   then security: they are pushed off once, then pull the men apart from behind. After a punch to a bare head a nose, lip or brow bleeds (r3d-fight-props.js draws the bare heads, the blood and the helmets on the ground). No gore, nobody
   knocked out or badly hurt. Fists never move faster than 8.8 m/s (a wind-up, a strike over 0.15 s, a follow-through, tired arms late).
   WHAT YOU SEE (about 20 s on the scene's own clock, T): 0 to 1.2 both stop and step off their bikes, the bikes go down on their sides; 1.2 to 3 they walk up to each other, pointing; 3.3 a shove, the other staggers back
   two steps; 4 he comes back and grabs a fistful of jersey; 4.7 to 7 four or five wild swings (most miss, one clips a helmet), they turn in a half circle, tired arms; 5 to 7 three men in plain bright vests and a marshal run in
   from the way out; 7 they are wrapped up from behind and pulled apart (the one who started it a little further, he fights it), the marshal steps between them, both still point and shout; 12 on they are walked off in
   different directions (one to the way out), the vests hold their arms; the picture ends when they are gone.
   HOW THE BODIES MOVE: the same body as the get-up (r3d-getup.js body(): the drawn joints J of crashsim.js: two-bone arms and legs, the knees and elbows bend one way only, never into the dirt). Feet are PLANTED: a boot stays where it is
   set down and is lifted and set down somewhere else only when the hips have gone further than a step (the controller below), so nothing slides; the hips are never higher than the legs can carry them; the hands are springs
   that follow targets in the world (the other man's collar, his chest, past his helmet), critically damped, so a swing has its wind-up and its follow-through and nothing is a snap; a shove or a hit is a push on the other man's
   chest and head that comes back. The other man's body is what the hands aim at: a hand is never aimed through a body.
   PLACES (o.place): "exit" (after the flag, where they roll home; two men further apart than 7 m walk to the middle first), "infield" (right after a fall of both: they get up where they lay, their bikes stay down there, and they walk to a
   spot off every lane (o.rest, findSpot() below), at most 16 m), "pits" (standing about, bikes on their stands behind them; o.rest = where). The scene's clock starts at -pre (the walk to the spot); the script below is from 0.
   THE SECURITY: 2 to 4 men in plain bright vests and a marshal run in from the edge of the place (the way out when there is one): at most 29 m at 4.8 m/s, so the last is there after 4 to 7 s (never faster than a man can run).
   THE SCENE: begin(o) = {a, b: indexes of the riders in the view, st: who starts it, J0a, J0b: their drawn joints on the bike (or null), bikes: [{x, z, h}, {x, z, h}], gate: {x, z}, seed, place, rest: {x, z}, nsec}. frame(dt) once a frame (before the riders are
   posed): advances the scene, poses everybody; joints(i) / bike(i) give the rider i's J (56 numbers, in the world) and his bike's matrix (16, column-major) while the scene has him; sec() the security people for r3d-crew.js aid().
   Nothing is allocated per frame (every scratch array is made once). ES module, no THREE. */
import {NJ,mixJ} from "./crashsim.js";
import {_C as C,_body as body} from "./r3d-getup.js";
import {makePlan} from "./r3d-fight-plan.js";
const PI=Math.PI, TAU=PI*2, clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, sst=(a,b,x)=>{ const t=clamp((x-a)/((b-a)||1e-9),0,1); return t*t*(3-2*t); };
const wrap=a=>{ while(a>PI) a-=TAU; while(a<-PI) a+=TAU; return a; };
export const TEND=21.5;   /* (the old fixed length; the plan's own tEnd, 25 to 40 s, is the scene's length now: scene().tEnd) */
const HMAX=8.8, HSTR=11;  /* the fastest a fist may travel (m/s): 11 in the strike itself */

/* ---------------- critically damped follower (closed form: stable at any frame time) ---------------- */
function cd(P,i,t,w,dt){ const e=Math.exp(-w*dt), d=P.x[i]-t, q=(P.v[i]+w*d)*dt; P.x[i]=t+(d+q)*e; P.v[i]=(P.v[i]-w*q)*e; }

/* ---------------- one man ---------------- */
function newMan(i){ return { i, P:{world:{gy:null},mem:null,mev:null,memT:null,G:null}, J:new Float64Array(NJ), Js:new Float64Array(NJ), J0:null, has:false,
  x:0,z:0,h:0,hc:0,hd:0,hp:0,lean:0.1,crouch:0,lead:0, vx:0,vz:0, y:0,
  f:[{x:0,z:0,h:0,sx:0,sz:0,sh:0,tx:0,tz:0,th:0,u:-1,dur:0.3},{x:0,z:0,h:0,sx:0,sz:0,sh:0,tx:0,tz:0,th:0,u:-1,dur:0.3}],
  hand:[{x:new Float64Array(3),v:new Float64Array(3),t:new Float64Array(3),p:new Float64Array(3),w:12,pole:new Float64Array(3),dir:new Float64Array(3)},{x:new Float64Array(3),v:new Float64Array(3),t:new Float64Array(3),p:new Float64Array(3),w:12,pole:new Float64Array(3),dir:new Float64Array(3)}],
  kick:0,kickT:-9,kx:0,kz:0,twist:0,hurt:0,hy:0,hq:0,push:0,tir:0, bike:{x:0,z:0,h:0,roll:0,y:0,m:new Float64Array(16)} }; }

/* scratch (made once) */
const V3=new Float64Array(3), SC=new Float64Array(3), RS=new Float64Array(2);

export function createFight(o){
  const gyOf=o.gy, M=[newMan(0),newMan(1)], SEC=[]; for(let k=0;k<5;k++) SEC.push({x:0,z:0,h:0,v:0,g:0,act:"stand",on:false,col:"s",ph:k*1.7,sx:0,sz:0,since:0,tx:0,tz:0});
  let S=null, T=0, on=false, hold=0;
  M.forEach(m=>{ m.P.world.gy=gyOf; });

  /* ---------------- the script: the plan (r3d-fight-plan.js), in the scene's own seconds ---------------- */
  /* a man's role in the plan (0: the one who starts it): the starter of the model's record is man a unless o.st says b */
  const role=k=>S.st===1?1-k:k;
  /* the extra gap between the two men from the plan's keys (m, both men together) */
  function gapAt(t){ const K=S.plan.keys; let i=1; while(i<K.length-1&&t>K[i][0]) i++; const a=K[i-1], b=K[i]; return lerp(a[1],b[1],sst(a[0],b[0],t)); }
  /* how far down a man is on the ground (0 up, 1 down) and how far over the other man (0 .. 1): the takedown */
  function downAmt(r,t){ const g=S.plan.ground; if(!g||g.down!==r) return 0; return sst(g.t0,g.t1,t)*(1-sst(g.up,g.t2,t)); }
  function topAmt(r,t){ const g=S.plan.ground; if(!g||g.top!==r) return 0; return sst(g.t0,g.t1,t)*(1-sst(g.up-0.6,g.up+0.2,t)); }
  /* the other man's blow lands on this one: the push back (m) of the moment */
  function pushOf(r,t){ let s=0; const B=S.plan.blows; for(let n=0;n<B.length;n++){ const b=B[n]; if(b.who===r||b.land===0||b.land===3) continue; const u=t-b.t; if(u>0&&u<0.7) s+=(b.kind==="body"?0.16:b.land===1?0.40:0.30)*Math.sin(PI*u/0.7); } return s; }
  function setup(oo){
    S=oo; S.gate=oo.gate||null; T=0; on=true; hold=0; const A=oo.bikes[0], B=oo.bikes[1];
    for(let k=0;k<2;k++){ const m=M[k]; let b=oo.bikes[k]; const h=b.h, c=Math.cos(h), s=Math.sin(h); const dv=oo.place==='infield'||oo.place==='pits'?0:clamp((b.v||0)*0.55,0,6); m.b0x=b.x; m.b0z=b.z; b={x:b.x+c*dv,z:b.z+s*dv,h:h}; m.has=true; m.bike.x=b.x; m.bike.z=b.z; m.sx0=b.x; m.sz0=b.z; m.bike.h=h; m.bike.roll=0; m.bike.y=gyOf(b.x,b.z);
      /* he steps off to the left of his bike (left = -z of the bike's frame) and stands 0.62 m from its middle */
      m.sx=b.x+s*0.62; m.sz=b.z-c*0.62; m.J0=oo.J0&&oo.J0[k]||null; m.hurt=0; m.kick=0; m.twist=0; m.vx=m.vz=0; }
    /* the middle, the line between them, and where each ends up */
    let ux=M[1].sx-M[0].sx, uz=M[1].sz-M[0].sz, d=Math.hypot(ux,uz); if(d<2.4){ if(d<1e-3){ ux=1; uz=0; d=1; } const k=2.4/d; M[1].sx=M[0].sx+ux*k; M[1].sz=M[0].sz+uz*k; ux*=k; uz*=k; d=2.4; } S.ux=ux/d; S.uz=uz/d; S.d=d;
    S.ox=(M[0].sx+M[1].sx)/2; S.oz=(M[0].sz+M[1].sz)/2; S.st=oo.st===0||oo.st===1?oo.st:0; S.pre=0; S.place=oo.place||"exit";
    { const PL=S.plan=makePlan(oo.seed==null?0.37:oo.seed,{place:S.place,course:oo.course}); S.tEnd=PL.tEnd; S.tW=PL.tSep+4.1; }
    /* the infield and the pits: they stand where the scene is held (oo.rest: off every lane), walking there from where they got up; the scene's clock starts that many seconds before its own zero */
    for(let k=0;k<2;k++){ M[k].px0=M[k].sx; M[k].pz0=M[k].sz; }
    if(oo.rest){ const d=S.place==="pits"?3.0:4.4; let dd=0; for(let k=0;k<2;k++){ const m=M[k], w=Math.hypot(oo.rest.x-m.sx,oo.rest.z-m.sz); if(w>dd) dd=w; } S.d=d; S.ox=oo.rest.x; S.oz=oo.rest.z;
      M[0].sx=S.ox-S.ux*d/2; M[0].sz=S.oz-S.uz*d/2; M[1].sx=S.ox+S.ux*d/2; M[1].sz=S.oz+S.uz*d/2; S.pre=S.place!=="pits"?clamp(dd/1.8+1.0,1.6,10):0; if(S.place==="pits"){ M[0].px0=M[0].sx; M[0].pz0=M[0].sz; M[1].px0=M[1].sx; M[1].pz0=M[1].sz; }
      if(S.place==="infield"||S.place==="pits") S.drop=[-9,-9]; else S.drop=[-S.pre+1.0,-S.pre+1.25];
      if(S.place==="pits"){ for(let k=0;k<2;k++){ const m=M[k], sg=k?1:-1; m.b0x=m.sx0=M[k].sx+S.ux*sg*1.9; m.b0z=m.sz0=M[k].sz+S.uz*sg*1.9; m.bike.h=Math.atan2(S.ux,-S.uz); m.bike.x=m.sx0; m.bike.z=m.sz0; m.bike.y=gyOf(m.sx0,m.sz0); } } }
    /* who is walked where: A (the starter's side is KEY's sA: the starter is man 0) */
    S.eA=Math.atan2(S.uz,S.ux)+PI+0.75; S.eB=Math.atan2(S.uz,S.ux)-0.55;
    /* the way out: the starter is led there; the other goes the other way */
    if(oo.gate){ const gx=oo.gate.x-S.ox, gz=oo.gate.z-S.oz, ang=Math.atan2(gz,gx); S.eA=ang; S.eB=ang+PI*0.78*(wrap(ang-Math.atan2(S.uz,S.ux))>0?1:-1); }
    for(let k=0;k<2;k++){ const m=M[k], sg=k===0?-1:1; m.x=m.sx; m.z=m.sz; m.h=Math.atan2(S.uz*sg*-1,S.ux*sg*-1)+(k===0?0:0); m.hc=m.h; m.hd=m.h; m.hp=0; m.lean=0.05; m.crouch=0; m.lead=0; m.y=gyOf(m.x,m.z)+0.955; m.initF=false;
      m.hh=m.h; m.push=0; m.tir=0; m.hy=0; m.hq=0; for(const hh of m.hand){ hh.x[0]=m.x; hh.x[1]=m.y; hh.x[2]=m.z; hh.v.fill(0); hh.t.fill(0); hh.w=12; hh.pOK=0; } m.P.mem=null; m.P.mev=null; m.P.memT=null; }
    M[0].h=Math.atan2(S.uz,S.ux); M[1].h=Math.atan2(-S.uz,-S.ux); M[0].hc=M[0].hd=M[0].h; M[1].hc=M[1].hd=M[1].h;
    /* security: where they come from, when they leave, who they take */
    /* they run in from the edge of the place (the way out when there is one): at most 29 m at a real run (4.8 m/s), so the last of them is there after 4 to 7 s; nobody covers a distance in a time it cannot be run in */
    const g=oo.gate||{x:S.ox+S.uz*14,z:S.oz-S.ux*14}; let gx=g.x-S.ox, gz=g.z-S.oz; const gd=Math.hypot(gx,gz)||1; gx/=gd; gz/=gd; const D0=clamp(gd,14,29), lx=-gz, lz=gx;
    const at=[0.0,2.0,0.9,0.45,2.8], nn=oo.nsec||3; S.nsec=nn; S.arrMax=0;
    for(let k=0;k<5;k++){ const q=SEC[k]; q.on=k===3||(k===0||k===2)||(k===1&&nn>=3)||(k===4&&nn>=4); q.col=k===3?"m":"s"; const sd=(k-1.5)*0.8, D=D0+((k&1)?1.2:-0.6)+k*0.3; q.sx=S.ox+gx*D+lx*sd; q.sz=S.oz+gz*D+lz*sd; q.x=q.sx; q.z=q.sz; q.h=Math.atan2(-gz,-gx); q.v=0; q.g=0; q.act="stand"; q.since=0; q.hide=true; q.arr=S.plan.tSep-0.35+at[k]; q.t0=q.arr-(D+5)/4.8-0.5; if(q.on&&q.arr>S.arrMax) S.arrMax=q.arr; }
    hold=0; T=-S.pre; }
  const person=(k)=>M[k];
  /* where a man is at t (before the feet are set): the middle moves with nobody: the two stand at the middle's sides, turning slowly round it while they fight */
  function placeAt(t,k,out){
    const PL=S.plan, r=role(k), sg=k===0?-1:1, ux=S.ux, uz=S.uz, ta=PL.ta;
    if(t<0){ const u=sst(-S.pre,0,t), f=k===0?-S.d/2:S.d/2, m=M[k]; out[0]=lerp(m.px0,S.ox+ux*f,u); out[1]=lerp(m.pz0,S.oz+uz*f,u); return out; }
    let f;
    if(t<ta){ const f0=k===0?-S.d/2:S.d/2; f=lerp(f0,sg*0.62,sst(1.2,ta,t)); out[0]=S.ox+ux*f; out[1]=S.oz+uz*f; return out; }
    let s=0.62-0.16*sst(ta,ta+0.4,t)+gapAt(t)*0.5+M[k].push-0.7*M[1-k].push;   /* (the man who is hit steps back, the one who hit him follows) */
    const g=PL.ground; if(g){ s=lerp(s,-0.80,topAmt(r,t)); s=lerp(s,0.50,downAmt(r,t)); }   /* (the one on top stands over the other's chest, the one below lies with his hips there) */
    s=lerp(s,k?1.7:2.2,sst(PL.tSep+0.2,PL.tSep+2.4,t));
    let phi=PL.turnEnd*sst(PL.tc0,PL.tc1,t); if(g&&g.roll) phi+=1.5*sst(g.roll[0],g.roll[1],t);
    const c=Math.cos(phi), sn=Math.sin(phi); f=sg*s; out[0]=S.ox+(ux*c-uz*sn)*f; out[1]=S.oz+(ux*sn+uz*c)*f; return out; }
  const PA=new Float64Array(2);
  function rootAt(t,k,out){
    const PL=S.plan, tW=S.tW; if(t<=tW) return placeAt(t,k,out);
    /* walked off: after tW each goes his way */
    const e=k===0?S.eA:S.eB, u=t-tW, sp=1.15*sst(0,1.5,u), dist=sp*u*0.85; placeAt(tW,k,PA); out[0]=PA[0]+Math.cos(e)*dist; out[1]=PA[1]+Math.sin(e)*dist; return out; }
  /* ---------------- the feet: planted until the hips have gone a step away ---------------- */
  function restFoot(m,k,out){ const sg=k?1:-1, c=Math.cos(m.h), s=Math.sin(m.h), sd=m.strad||0, lie=m.lie||0; let half=lerp(lerp(0.17,0.22,m.lead),0.46,sd), lead=sg*-1*0.25*m.lead*(1-sd); half=lerp(half,0.26,lie); lead=lerp(lead,0.55,lie); out[0]=m.x+c*lead-s*sg*half; out[1]=m.z+s*lead+c*sg*half; return out; }
  function footStep(m,dt){
    for(let k=0;k<2;k++){ const f=m.f[k]; if(f.u>=0){ f.u+=dt/f.dur; if(f.u>=1){ f.u=-1; f.x=f.tx; f.z=f.tz; f.h=f.th; } else { const e=sst(0,1,f.u); f.x=lerp(f.sx,f.tx,e); f.z=lerp(f.sz,f.tz,e); f.h=f.sh+wrap(f.th-f.sh)*e; } } }
    if(m.f[0].u>=0||m.f[1].u>=0&&m.f[0].u>=0) return;
    /* the other boot may go once this one is half way down */
    const st0=m.f[0].u>=0?0:m.f[1].u>=0?1:-1; if(st0>=0&&m.f[st0].u<0.5) return;
    let best=-1, bd=0.24; const sp=Math.hypot(m.vx,m.vz);
    for(let k=0;k<2;k++){ if(m.f[k].u>=0) continue; restFoot(m,k,RS); const d=Math.hypot(RS[0]-m.f[k].x,RS[1]-m.f[k].z)-(k===st0?9:0); const dh=Math.abs(wrap(m.h-m.f[k].h))*0.35; if(d+dh>bd){ bd=d+dh; best=k; } }
    if(best<0) return; const f=m.f[best]; restFoot(m,best,RS); const look=Math.min(0.28,0.20*sp); const vx=sp>0.05?m.vx/sp:0, vz=sp>0.05?m.vz/sp:0;
    f.sx=f.x; f.sz=f.z; f.sh=f.h; f.tx=RS[0]+vx*look; f.tz=RS[1]+vz*look; f.th=m.h+(best?0.10:-0.10); f.u=0; f.dur=clamp(0.32-0.07*sp,0.2,0.34); }

  /* ---------------- the hands ---------------- */
  /* the shoulders' middle of man m (world), bent over by his lean */
  function shoulders(m,out){ const c=Math.cos(m.h), s=Math.sin(m.h), cc=Math.cos(m.hc), sc=Math.sin(m.hc); const fw=0.5*Math.sin(m.lean+0.03); out[0]=m.x+cc*fw; out[1]=m.y+0.5*Math.cos(m.lean+0.03); out[2]=m.z+sc*fw; void c; void s; return out; }
  function head(m,out){ const f=0.3*Math.sin(m.lean+0.05)+0.04; out[0]=m.x+Math.cos(m.hc)*(0.5*Math.sin(m.lean)+f); out[1]=m.y+0.50*Math.cos(m.lean)+0.20; out[2]=m.z+Math.sin(m.hc)*(0.5*Math.sin(m.lean)+f); return out; }
  /* a hand's goal in the frame of the man (forward, right, up from his shoulders) */
  function loc(m,f,r,u,out){ shoulders(m,SC); const c=Math.cos(m.hc), s=Math.sin(m.hc); out[0]=SC[0]+c*f-s*r; out[1]=SC[1]+u; out[2]=SC[2]+s*f+c*r; return out; }
  /* a point in the frame of the man's HEAD (forward, right, up from the head's middle), turned the way he looks */
  function hloc(m,f,r,u,out){ head(m,SC); const c=Math.cos(m.hh), s=Math.sin(m.hh); out[0]=SC[0]+c*f-s*r; out[1]=SC[1]+u; out[2]=SC[2]+s*f+c*r; return out; }
  const HEAD_=new Float64Array(3), SH2=new Float64Array(3), TMP=new Float64Array(3), TM2=new Float64Array(3), TM3=new Float64Array(3), HQ_=new Float64Array(3);
  function setHand(m,k,x,y,z,w){ const h=m.hand[k]; h.t[0]=x; h.t[1]=y; h.t[2]=z; h.w=w; }
  /* the cock position of a blow (the arm drawn back) */
  function cockOf(m,b,sg,out){ const k=b.kind; if(k==="hook") return loc(m,-0.10,sg*0.55,0.02,out); if(k==="over") return loc(m,-0.05,sg*0.34,0.30,out); if(k==="body") return loc(m,-0.02,sg*0.34,-0.40,out); if(k==="down") return loc(m,0.05,sg*0.30,0.30,out); return loc(m,0.04,sg*0.20,-0.10,out); }
  /* where the glove arrives: a landed blow on his head or body, a miss past it, a blocked one on his guard */
  /* the REAL head's middle of a man from his drawn joints (the chest's and the head's rotations, as r3d-fight-props.js has it) */
  const RQ=new Float64Array(3);
  function rotQ(J,k,x,y,z,out){ const qx=J[k],qy=J[k+1],qz=J[k+2],qw=J[k+3], tx=2*(qy*z-qz*y), ty=2*(qz*x-qx*z), tz=2*(qx*y-qy*x); out[0]=x+qw*tx+(qy*tz-qz*ty); out[1]=y+qw*ty+(qz*tx-qx*tz); out[2]=z+qw*tz+(qx*ty-qy*tx); return out; }
  function realHead(q,out){ const J=q.J; rotQ(J,10,0.008,0.27,0,RQ); let x=J[7]+RQ[0], y=J[8]+RQ[1], z=J[9]+RQ[2]; rotQ(J,14,0.010,0.212,0,RQ); out[0]=x+RQ[0]; out[1]=y+RQ[1]; out[2]=z+RQ[2]; return out; }
  const HR_=new Float64Array(3), SH3=new Float64Array(3);
  function hitOf(m,q,b,sg,fx,fz,out){
    head(q,HEAD_); shoulders(q,SH2); const rx=-fz*sg, rz=fx*sg;
    /* (the art director: the knuckles are ON the other man's cheek, jaw or brow at the hit: from the striker's shoulder to the head's real middle, 6 to 9.5 cm short of it, a hook a little round the side; the wrist is 6 cm behind the knuckles; never past the head) */
    if(b.land===1&&q.bt){ realHead(q,HR_); shoulders(m,SH3); let ux=HR_[0]-SH3[0], uy=HR_[1]-SH3[1], uz=HR_[2]-SH3[2]; const ul=Math.hypot(ux,uy,uz)||1; ux/=ul; uy/=ul; uz/=ul; const hk=b.kind==="hook", off=hk?0.075:0.118, sd=hk?0.075:0.02;
      out[0]=HR_[0]-ux*(off+0.06)+rx*sd; out[1]=HR_[1]-uy*(off+0.06)-(b.kind==="over"?0:0.01); out[2]=HR_[2]-uz*(off+0.06)+rz*sd; return out; }
    if(b.land===1){ out[0]=HEAD_[0]-fx*0.10+rx*(b.kind==="hook"?0.11:0.02); out[1]=HEAD_[1]+(b.kind==="down"?0.03:0.0); out[2]=HEAD_[2]-fz*0.10+rz*(b.kind==="hook"?0.11:0.02); }
    else if(b.land===2){ out[0]=SH2[0]-fx*0.20+rx*0.08; out[1]=SH2[1]-0.40; out[2]=SH2[2]-fz*0.20+rz*0.08; }
    else if(b.land===3){ out[0]=HEAD_[0]-fx*0.30+rx*0.05; out[1]=HEAD_[1]-0.06; out[2]=HEAD_[2]-fz*0.30+rz*0.05; }
    else { out[0]=HEAD_[0]+rx*0.46-fx*0.04; out[1]=HEAD_[1]+0.02; out[2]=HEAD_[2]+rz*0.46-fz*0.04; }
    return out; }
  function strikeLen(b){ return 0.15*(1+0.4*b.tired)+(b.kind==="hook"?0.02:0); }
  function goal(m,q,T0,dt){
    const k=m===M[0]?0:1, PL=S.plan, r=role(k), ro=1-r;
    let L=false, R=false;
    shoulders(q,SH2); head(q,HEAD_);
    const dx=q.x-m.x, dz=q.z-m.z, dd=Math.hypot(dx,dz)||1, fx=dx/dd, fz=dz/dd;   /* (towards the other man) */
    const walk=Math.hypot(m.vx,m.vz), tir=m.tir;
    /* ---- the helmets: his own (two hands at the chin strap, up and over, thrown / swung and dropped), or pulled off the other man's head ---- */
    for(let n=0;n<PL.helm.length;n++){ const h=PL.helm[n], d=h.t1-h.t0, own=h.who===r&&h.k!=="pulled", pul=h.k==="pulled"&&h.by===r; if(!own&&!pul) continue; const u=(T0-h.t0)/d; if(T0<h.t0-0.3||T0>h.t1+0.35) continue; const hT=0.46, tr=(h.tr-h.t0)/d;
      if(own){ hloc(m,0.04,0,-0.02,TM2);
        if(u<0.30){ for(let hn=0;hn<2;hn++){ const sg=hn?1:-1; hloc(m,0.07,sg*0.115,-0.14,TMP); setHand(m,hn,TMP[0],TMP[1],TMP[2],24); } }
        else if(u<hT+0.04){ for(let hn=0;hn<2;hn++){ const sg=hn?1:-1; hloc(m,-0.02,sg*0.10,0.20,TMP); setHand(m,hn,TMP[0],TMP[1],TMP[2],20); } }
        else { loc(m,0.30,-0.22,-0.18,TMP); setHand(m,0,TMP[0],TMP[1],TMP[2],14);
          if(h.k==="swing"){ if(u<0.70) loc(m,-0.25,0.50,0.30,TMP); else loc(m,0.45,-0.30,-0.10,TMP); setHand(m,1,TMP[0],TMP[1],TMP[2],u<0.70?22:46); }
          else { if(u<tr-0.10) loc(m,0.05,0.55,0.0,TMP); else loc(m,0.35,0.70,-0.20,TMP); setHand(m,1,TMP[0],TMP[1],TMP[2],u<tr-0.10?18:40); } }
        L=R=true; }
      else { /* he has the other man's helmet in both fists: two yanks down, then up and off */
        const yank=u<0.30?0.07*Math.sin(u/0.30*PI*2.0):0;
        if(u<hT+0.04){ for(let hn=0;hn<2;hn++){ const sg=hn?1:-1; head(q,HQ_); setHand(m,hn,HQ_[0]-fx*0.10+(-fz)*sg*0.14,HQ_[1]+(u<0.30?-0.02+yank:0.12*sst(0.30,hT,u)),HQ_[2]-fz*0.10+fx*sg*0.14,26); } }
        else { loc(m,0.30,-0.22,-0.18,TMP); setHand(m,0,TMP[0],TMP[1],TMP[2],14); if(u<tr-0.10) loc(m,0.20,0.55,0.0,TMP); else loc(m,0.35,0.70,-0.20,TMP); setHand(m,1,TMP[0],TMP[1],TMP[2],u<tr-0.10?18:40); }
        L=R=true; } }
    /* ---- the blows: wind-up, strike, follow-through, back to the guard ---- */
    if(!(L&&R)) for(let n=0;n<PL.blows.length;n++){ const b=PL.blows[n]; if(b.who!==r) continue; const sl=strikeLen(b), u=T0-b.t; if(u<-(sl+0.22)||u>0.62) continue; const hand=b.hand; if(hand===0&&L||hand===1&&R) continue;
      { let later=false; for(let z=n+1;z<PL.blows.length;z++){ const c=PL.blows[z]; if(c.who===r&&c.hand===hand&&T0>=c.t-strikeLen(c)-0.22){ later=true; break; } } if(later) continue; }   /* (the art director: the NEXT blow of the same hand owns the arm from its wind-up on; before this only the first punch of a run was ever struck) */ const sg=hand===0?-1:1;
      cockOf(m,b,sg,TMP); hitOf(m,q,b,sg,fx,fz,TM2);
      if(u<-sl){ setHand(m,hand,TMP[0],TMP[1],TMP[2],22); }
      else if(u<=0){ const s=sst(-sl,0,u), up=b.kind==="over"?0.20*Math.sin(PI*s):0, lat=b.kind==="hook"?0.22*Math.sin(PI*s):0; setHand(m,hand,lerp(TMP[0],TM2[0],s)+(-fz)*sg*lat,lerp(TMP[1],TM2[1],s)+up,lerp(TMP[2],TM2[2],s)+fx*sg*lat,70); }
      else if(u<0.12){ const ex=TM2[0]-TMP[0], ey=TM2[1]-TMP[1], ez=TM2[2]-TMP[2], l=Math.hypot(ex,ey,ez)||1; setHand(m,hand,TM2[0]+ex/l*0.05,TM2[1]+ey/l*0.05,TM2[2]+ez/l*0.05,40); }
      else { loc(m,0.30,sg*0.20,0.0-0.10*tir,TMP); setHand(m,hand,TMP[0],TMP[1],TMP[2],14); }
      if(hand===0) L=true; else R=true; }
    /* ---- shoves: both hands on the other man's chest ---- */
    for(let n=0;n<PL.shove.length;n++){ const w=PL.shove[n]; if(w[1]!==r) continue; const u=T0-w[0]; if(u<-0.35||u>0.55) continue; if(L||R) continue;
      for(let hnd=0;hnd<2;hnd++){ const sg=hnd?1:-1; if(u<-0.05){ loc(m,0.28,sg*0.19,-0.20,TMP); setHand(m,hnd,TMP[0],TMP[1],TMP[2],20); } else if(u<0.22){ setHand(m,hnd,q.x-fx*0.10+(-fz)*sg*0.17,SH2[1]-0.14,q.z-fz*0.10+fx*sg*0.17,36); } else { loc(m,0.30,sg*0.22,-0.18,TMP); setHand(m,hnd,TMP[0],TMP[1],TMP[2],14); } } L=R=true; }
    /* ---- the grab: a fist of the other man's jersey at his collar, held (the other hand punches) ---- */
    for(let n=0;n<PL.hold.length;n++){ const w=PL.hold[n]; if(w.who!==r||T0<w.t0||T0>w.t1) continue; const hand=w.hand, sg=hand===0?-1:1; if(hand===0?L:R) continue; const e=sst(w.t0,w.t0+0.25,T0)*(1-sst(w.t1-0.2,w.t1,T0)); loc(m,0.30,sg*0.20,-0.18,TMP);
      setHand(m,hand,lerp(TMP[0],SH2[0]-fx*0.12+(-fz)*sg*0.10,e),lerp(TMP[1],SH2[1]-0.10,e),lerp(TMP[2],SH2[2]-fz*0.12+fx*sg*0.10,e),22); if(hand===0) L=true; else R=true; }
    /* ---- pointing and shouting ---- */
    let pt=false; for(let n=0;n<PL.point.length;n++){ if(T0>=PL.point[n][0]&&T0<PL.point[n][1]) pt=true; }
    if(pt&&T0>=1.0&&T0<S.tW+1.0){ if(!R&&!(T0>PL.ta-0.1&&T0<PL.tSep-0.2)){ const pw=T0<PL.ta?0.9:0.55, wob=Math.sin(T0*7.1+k*1.3)*0.04; setHand(m,1,SH2[0]+fx*0.50*pw,SH2[1]+0.06+wob,SH2[2]+fz*0.50*pw,16); R=true; } }
    /* ---- held: the vests have an arm; the other hangs behind ---- */
    if(T0>=PL.tSep-0.3&&!L){ loc(m,-0.16,-0.30,-0.50,TMP); setHand(m,0,TMP[0],TMP[1],TMP[2],10); L=true; }
    if(T0>=S.tW+1.0&&!R){ loc(m,-0.14,0.30,-0.50,TMP); setHand(m,1,TMP[0],TMP[1],TMP[2],10); R=true; }
    /* ---- everything else: in the fight both fists are up by the chin (lower as the arms tire); open hands before it starts, hanging after the walk ---- */
    const fgt=sst(PL.ta,PL.ta+0.5,T0)*(1-sst(PL.tSep-0.4,PL.tSep+0.2,T0)); m.fg=fgt;
    let cov=0; for(let n=0;n<PL.blows.length;n++){ const b=PL.blows[n]; if(b.who===r||b.land!==1) continue; const u=T0-b.t; if(u>0.2&&u<1.15) cov=Math.max(cov,sst(0.2,0.45,u)*(1-sst(0.8,1.15,u))); }   /* (hit on the head: he covers up, both forearms before his face) */
    if(cov>0.02&&fgt>0.5){ for(let hn=0;hn<2;hn++){ if(hn===0?L:R) continue; const sg=hn?1:-1; loc(m,0.30,sg*0.17,-0.12*tir,TMP); loc(m,0.24,sg*0.07,0.13,TM3); setHand(m,hn,lerp(TMP[0],TM3[0],cov),lerp(TMP[1],TM3[1],cov),lerp(TMP[2],TM3[2],cov),16); if(hn===0) L=true; else R=true; } }
    if(!L){ if(T0<1.2||walk>0.5&&T0<PL.ta){ loc(m,0.05,-0.30,-0.46,TMP); } else if(fgt>0.5){ loc(m,0.30,-0.17,0.0-0.12*tir,TMP); } else loc(m,0.30,-0.22,-0.18,TMP); setHand(m,0,TMP[0],TMP[1],TMP[2],fgt>0.5?14:9); }
    if(!R){ if(T0<1.2||walk>0.5&&T0<PL.ta) loc(m,0.05,0.30,-0.46,TMP); else if(fgt>0.5) loc(m,0.30,0.17,0.02-0.12*tir,TMP); else loc(m,0.28,0.22,-0.18,TMP); setHand(m,1,TMP[0],TMP[1],TMP[2],fgt>0.5?14:9); }
    void dt; void ro; }

  /* ---------------- one man, one frame ---------------- */
  const RT=new Float64Array(2);
  function frameMan(m,q,dt){
    const k=m===M[0]?0:1, gy=gyOf;
    /* the hips: from the script; velocity for the feet's look ahead */
    const px=m.x, pz=m.z; rootAt(T,k,RT); m.x=RT[0]; m.z=RT[1]; if(dt>0){ const ax=(m.x-px)/dt, az=(m.z-pz)/dt; m.vx+=(ax-m.vx)*Math.min(1,dt*8); m.vz+=(az-m.vz)*Math.min(1,dt*8); }
    /* his heading: at the other man; walked off: where he walks, looking back over his shoulder */
    let want=Math.atan2(q.z-m.z,q.x-m.x), wc=want; { const r0=role(k); if(topAmt(r0,T)>0.4){ head(q,HEAD_); want=wc=Math.atan2(HEAD_[2]-m.z,HEAD_[0]-m.x); } else if(downAmt(r0,T)>0.3){ want=m.h; wc=m.hc; } } if(T<0&&Math.hypot(m.vx,m.vz)>0.5){ want=Math.atan2(m.vz,m.vx); wc=want; } const off=sst(S.tW,S.tW+1.8,T);
    if(off>0){ const e=k===0?S.eA:S.eB; wc=want; want=want+wrap(e-want)*off*0.80; }
    m.h+=wrap(want-m.h)*Math.min(1,dt*(T<3?3.2:5)); m.hc+=wrap(wc+(k===0?0.05:-0.05)-m.hc)*Math.min(1,dt*7);
    /* lean: in at the other man, back when he is shoved; the recoil of a blow */
    const PL=S.plan, r=role(k), dn=downAmt(r,T), tp=topAmt(r,T);
    const fight=sst(PL.ta-0.2,PL.ta+0.5,T)*(1-sst(PL.tSep-0.6,PL.tSep+0.3,T)), pulled=sst(PL.tSep,PL.tSep+0.9,T);
    m.tir=sst(PL.tb0,PL.tSep-1.0,T)*0.8*(1-pulled); m.push=pushOf(r,T);
    let lean=0.05+0.20*fight+0.06*Math.sin(T*2.9+k), twist=0, hy=0, hq=0, crouch=0.12*fight;
    for(let n=0;n<PL.blows.length;n++){ const w=PL.blows[n];
      if(w.who===r){ const u=T-w.t; if(u>-0.25&&u<0.5){ lean+=0.22*Math.exp(-(u*u)/0.05); twist+=(w.hand?-1:1)*0.95*Math.exp(-((u-0.05)*(u-0.05))/0.03); } }
      else if(w.land===1||w.land===2){ const u=T-w.t-0.02; if(u>0&&u<0.9){ const e=Math.exp(-u*5.2)*Math.sin(u*PI/0.9+0.5); if(w.land===2) lean+=0.28*e; else lean-=0.30*e; const sn=Math.exp(-u*7), sh=u<0.08?u/0.08:u<0.23?1:Math.exp(-(u-0.23)*6); if(w.land===1){ if(w.kind==="hook") hy+=(w.hand?1:-1)*0.80*sh; else if(w.kind==="down"){ hq+=0.25*sn; hy+=(w.hand?-1:1)*(dn>0.5?1.0:0.35)*sn; }   /* (on the dirt his face is turned 40 to 60 degrees aside at every hit) */ else { hq-=0.45*sn; hy+=0.80*sh*(w.hand?1:-1); } }   /* (the art director 4: the head 45 degrees aside within 0.08 s, held 0.15 s, then back) */ else hq+=0.15*sn; } }
      else if(w.land===3){ const u=T-w.t-0.05; if(u>0&&u<0.6) lean-=0.05*Math.exp(-u*5); }
      else { const u=T-w.t-0.12; if(u>0&&u<0.6) lean-=0.08*Math.exp(-u*5); } }
    for(let n=0;n<PL.shove.length;n++){ const w=PL.shove[n]; if(w[1]===r){ const u=T-w[0]; if(u>-0.1&&u<0.5) lean+=0.18*Math.exp(-((u-0.1)*(u-0.1))/0.03); } else { const u=T-w[0]-0.12; if(u>0&&u<0.9) lean-=0.34*Math.exp(-u*3.4)*Math.sin(u*PI/0.9+0.4); } }
    for(let n=0;n<PL.helm.length;n++){ const h=PL.helm[n]; if(h.k==="pulled"&&h.who===r){ const u=T-h.t0; if(u>0.15&&u<(h.t1-h.t0)*0.7){ const e=Math.min(1,u*4)*(1-sst(0.4*(h.t1-h.t0),0.7*(h.t1-h.t0),u)); hy+=0.30*Math.sin(u*38)*e; hq+=0.22*Math.sin(u*26)*e; lean+=0.10*Math.sin(u*26)*e; } } }
    for(let n=0;n<PL.knee.length;n++){ const w=PL.knee[n]; if(w.who!==r) continue; const u=T-w.t; if(u>0&&u<1.7){ const p=Math.sin(PI*u/1.7); crouch+=0.30*p; lean+=0.25*p; } }
    lean+=-0.10*pulled*(k===0?1:0.7)*(1-sst(PL.tSep+3.7,PL.tSep+4.7,T)); lean=lerp(lean,-1.5,dn); lean=lerp(lean,0.95,tp); crouch+=0.74*dn+0.40*tp; lean=clamp(lean,-1.6,1.1); m.dn=dn; m.strad=tp; m.lie=dn;
    { const sg2=pulled*(1-sst(S.tW-0.5,S.tW,T)); if(sg2>0){ twist+=0.55*Math.sin(T*8.5+k*2.1)*sg2; hy+=0.30*Math.sin(T*5.7+k)*sg2; lean+=0.10*Math.sin(T*7.3+k*1.7)*sg2; } }   /* (held, they still shout and fight to get loose) */
    m.lean+=(lean-m.lean)*Math.min(1,dt*14); m.twist+=(twist-m.twist)*Math.min(1,dt*18); m.hy+=(hy-m.hy)*Math.min(1,dt*30); m.hq+=(hq-m.hq)*Math.min(1,dt*30);
    m.lead=fight*0.9; m.crouch=crouch;
    /* the feet (never two at once, never while he is still on the bike) */
    if(!m.initF){ for(let f=0;f<2;f++){ restFoot(m,f,RS); const F=m.f[f]; F.x=F.sx=F.tx=RS[0]; F.z=F.sz=F.tz=RS[1]; F.h=F.sh=F.th=m.h; F.u=-1; } m.initF=true; }
    footStep(m,dt);
    /* hands: goals, then the springs */
    m.y=gy(m.x,m.z)+0.955; goal(m,q,T,dt); for(let h=0;h<2;h++){ const H=m.hand[h]; for(let c=0;c<3;c++){ cd(H,c,H.t[c],H.w,dt>0?dt:1e-4); }
      if(dt>0&&H.pOK){ const ex=H.x[0]-H.p[0], ey=H.x[1]-H.p[1], ez=H.x[2]-H.p[2], dl=Math.sqrt(ex*ex+ey*ey+ez*ez), mx=(H.w>=60?HSTR:HMAX)*dt; if(dl>mx){ const s=mx/dl; H.x[0]=H.p[0]+ex*s; H.x[1]=H.p[1]+ey*s; H.x[2]=H.p[2]+ez*s; H.v[0]*=s; H.v[1]*=s; H.v[2]*=s; } }
      H.p[0]=H.x[0]; H.p[1]=H.x[1]; H.p[2]=H.x[2]; H.pOK=1; }
    build(m,q,k);
  }
  /* the channels of his body (r3d-getup.js body()) */
  function build(m,q,k){
    const gy=gyOf, h=m.h, c=Math.cos(h), s=Math.sin(h), A=C; let t;
    for(let f=0;f<2;f++){ const F=m.f[f], sg=f?1:-1, o=30+f*3, lift=F.u>=0?0.12*Math.sin(PI*F.u):0, toe=F.u>=0?(F.u<0.4?0.55*(1-F.u/0.4):0.18*Math.sin(PI*clamp((F.u-0.4)/0.6,0,1))*-1+0.0):0;
      A[o]=F.x; A[o+1]=gy(F.x,F.z)+0.09+lift; A[o+2]=F.z; const a=lerp(h,F.h,0.5); A[36+f*3]=Math.cos(a)-Math.sin(a)*sg*0.10; A[37+f*3]=0.02; A[38+f*3]=Math.sin(a)+Math.cos(a)*sg*0.10; A[42+f*2]=F.h; A[43+f*2]=toe; }
    /* the hips ride the legs: never higher than two boots can carry them */
    let y=gy(m.x,m.z)+0.955-m.crouch-0.012*Math.abs(Math.sin(T*2.7+k))*0; for(let f=0;f<2;f++){ const sg=f?1:-1, dx=A[30+f*3]-(m.x-s*0.095*sg*-1*-1+0), dz=A[32+f*3]-(m.z+c*0.095*sg); void dx; void dz; }
    for(let f=0;f<2;f++){ const sg=f?1:-1, hx=m.x+(-s)*0.095*sg, hz=m.z+c*0.095*sg, dx=A[30+f*3]-hx, dz=A[32+f*3]-hz, d2=dx*dx+dz*dz, top=A[31+f*3]+0.03+Math.sqrt(Math.max(0.05,0.868*0.868-d2)); const q2=(top-y)/0.012; y=q2>30?y:q2<-30?top:y-0.012*Math.log(1+Math.exp(-q2)); }
    m.y=y; A[0]=m.x; A[1]=y; A[2]=m.z; A[3]=h+m.twist*0.2; A[4]=m.lean*(0.6+0.3*(m.dn||0)); A[5]=0; A[6]=m.hc+m.twist*0.8; A[7]=m.lean+0.03; A[8]=0;
    /* the head looks at the other man's face: turned in his chest's frame, a little down */
    head(q,HEAD_); const hx=HEAD_[0]-m.x, hz=HEAD_[2]-m.z, look=Math.atan2(hz,hx); const lk=clamp(wrap(look-m.hc),-1.0,1.0), pitch=clamp(Math.atan2(HEAD_[1]-(m.y+0.78),Math.hypot(hx,hz)),-0.5,0.5);
    const hHead=m.hc+(sst(2.0,3.0,T)*(1-sst(S.tW+0.6,S.tW+1.6,T))>0?lk:lk*0.3)+m.hy; m.hh=hHead; A[9]=hHead; { const hp=0.14-pitch*0.8+0.1*Math.sin(T*3.1+k)+m.hq, dn=m.dn||0; A[10]=hp+(A[7]-0.45+0.3*m.hq-hp)*dn; } A[11]=0;   /* (lying, his head rests on the dirt: its pitch follows the chest's, head down on the dirt, middle about 14 cm up) */
    shoulders(m,SC);
    for(let hn=0;hn<2;hn++){ const H=m.hand[hn], sg=hn?1:-1, o=12+hn*3; A[o]=H.x[0]; A[o+1]=H.x[1]; A[o+2]=H.x[2];
      /* the elbow points out and down, and back */ const fx=Math.cos(m.hc), fz=Math.sin(m.hc); const ox=-fz*sg, oz=fx*sg; A[18+hn*3]=ox*0.85-fx*0.30; A[19+hn*3]=-0.62; A[20+hn*3]=oz*0.85-fz*0.30;
      /* the hand: the fingers go along the arm */ let ex=H.x[0]-SC[0], ey=H.x[1]-SC[1], ez=H.x[2]-SC[2]; const el=Math.hypot(ex,ey,ez)||1; A[24+hn*3]=ex/el*0.6; A[25+hn*3]=ey/el*0.6-0.5*(1-(m.fg||0)); A[26+hn*3]=ez/el*0.6;   /* (in the fight the hand lies along the arm: a straight wrist) */ }
    t=T; body(m.P,m.J,t); m.bt=1; }

  /* ---------------- the security and the marshal ---------------- */
  const AT=new Float64Array(2);
  function attach(k,out){   /* where man k of the vests stands: behind the one he takes (0 and 1: the starter, left and right; 2 and 4: the other man); 3 is the marshal between them */
    if(k===3){ const a=M[0], b=M[1]; out[0]=(a.x+b.x)/2; out[1]=(a.z+b.z)/2; return out; }
    const m=M[k===2||k===4?1:0], c=Math.cos(m.h), s=Math.sin(m.h), side=k===0||k===2?0.30:-0.30; out[0]=m.x-c*0.50-s*side; out[1]=m.z-s*0.50+c*side; return out; }
  function stepSec(dt){
    for(let k=0;k<5;k++){ const q=SEC[k]; if(!q.on) continue; const arr=q.arr; attach(k,AT); const tgx=AT[0], tgz=AT[1];
      if(T<q.t0){ q.x=q.sx; q.z=q.sz; q.v=0; q.hide=true; q.act="stand"; continue; } q.hide=false;
      const px=q.x, pz=q.z;
      if(T<arr){ /* a real run: a short push off, then a steady pace; he slows over the last two steps */ const u=clamp((T-q.t0)/(arr-q.t0),0,1), e=u*0.82+0.18*u*u*(3-2*u), tx=tgx-(tgx-q.sx)*0, d0=Math.hypot(tgx-q.sx,tgz-q.sz); if(k===3){ q.x=lerp(q.sx,tx,e); q.z=lerp(q.sz,tgz,e); } else { /* (always from behind: first to a point 3.2 m behind the man he takes, then up to him) */ const mm=M[k===2||k===4?1:0], wx=tgx-Math.cos(mm.h)*3.2, wz=tgz-Math.sin(mm.h)*3.2, l1=Math.hypot(wx-q.sx,wz-q.sz), l2=Math.hypot(tgx-wx,tgz-wz), dd=e*(l1+l2); if(dd<l1){ const f=dd/(l1||1); q.x=q.sx+(wx-q.sx)*f; q.z=q.sz+(wz-q.sz)*f; } else { const f=(dd-l1)/(l2||1); q.x=wx+(tgx-wx)*f; q.z=wz+(tgz-wz)*f; } } const dx=q.x-px, dz=q.z-pz, d=Math.hypot(dx,dz); q.v=dt>0?Math.min(d/dt,6.2):0; if(d>1e-4){ const hh=Math.atan2(dz,dx); q.h+=wrap(hh-q.h)*Math.min(1,dt*10); } q.g+=d; q.act=q.v>1.2?"go":"ready"; void d0; }
      else { /* they have him: wrapped up from behind, then pulled back, held */ const hx=M[k===2?1:0]; let gx2=tgx, gz2=tgz; if(k===0){ const pu=T-arr; if(pu<0.9){ const pb=1.1*Math.sin(PI*clamp(pu/0.9,0,1)); gx2-=Math.cos(hx.h)*pb; gz2-=Math.sin(hx.h)*pb; } }   /* (the first man in is pushed off once, and comes back) */
        q.x+=(gx2-q.x)*Math.min(1,dt*(k===0&&T-arr<0.9?14:9)); q.z+=(gz2-q.z)*Math.min(1,dt*(k===0&&T-arr<0.9?14:9)); const dx=q.x-px, dz=q.z-pz, d=Math.hypot(dx,dz); q.v=dt>0?Math.min(d/dt,2.4):0; q.g+=(dt>0&&Math.cos(hx.h)*dx+Math.sin(hx.h)*dz<0?-d:d);
        let want=k===3?Math.atan2(M[0].z-q.z,M[0].x-q.x):hx.h; q.h+=wrap(want-q.h)*Math.min(1,dt*6); const w=T-arr; q.act=k===3?(T<S.tW+1.0?"block":"lead"):(k===0&&w<0.9)?"ready":w<(k===0?1.7:0.8)?"wrap":T<S.plan.tSep+2.3?"pull":T<S.tW+1.0?"hold":"lead"; }
      q.since=Math.max(0,T-arr); }
  }
  function sec(put){ for(let k=0;k<5;k++){ const q=SEC[k]; if(!q.on||q.hide||T>S.tEnd) continue; put(null,q.col,q.x,gyOf(q.x,q.z),q.z,q.h,q.v,q.g,q.since,q.act,q.ph,T); } }

  /* ---------------- the bikes: down on their sides, beside the men ---------------- */
  function bikeMat(m,B){
    const e=B.m, h=B.h, c=Math.cos(h), s=Math.sin(h), cr=Math.cos(B.roll), sr=Math.sin(B.roll);
    /* forward F, the bike's own up Y' = up rolled to the right, right Z' */
    e[0]=c; e[1]=0; e[2]=s; e[3]=0; e[4]=(-s)*sr; e[5]=cr; e[6]=c*sr; e[7]=0; e[8]=(-s)*cr; e[9]=-sr; e[10]=c*cr; e[11]=0; e[12]=B.x; e[13]=B.y; e[14]=B.z; e[15]=1; }
  function bikeStep(m,k,dt){ const B=m.bike, t0=S.drop[k]; const u=T-t0, rl=S.rollEnd||1.34; let roll=0; if(u>0){ const a=sst(0,0.55,u); roll=rl*a+(u>0.55?0.05*Math.exp(-(u-0.55)*7)*Math.sin((u-0.55)*17):0); } const sl=S.place==='exit'?sst(-S.pre,-S.pre+1.1,T):sst(0,1.1,T); B.x=m.b0x+(m.sx0-m.b0x)*sl; B.z=m.b0z+(m.sz0-m.b0z)*sl; B.roll=roll; B.y=gyOf(B.x,B.z)+0.02+0.08*Math.sin(roll)*0.0; bikeMat(m,B); }

  /* ---------------- the clock ---------------- */
  function frame(dt){ if(!on||!S) return; dt=Math.min(dt,0.1); if(dt>0) T+=dt; if(T>S.tEnd+2){ finish(); return; }
    if(!S.drop) S.drop=[1.0,1.25];
    const q0=M[1], q1=M[0]; if(T<1.2){ /* stepping off: the pose is blended from the bike to his stand */ }
    frameMan(M[0],q0,dt); frameMan(M[1],q1,dt); stepSec(dt);
    for(let k=0;k<2;k++){ const m=M[k]; bikeStep(m,k,dt); const u=S.pre>0?sst(0,1.5,T+S.pre-(k?0.3:0)):sst(0.0,1.15,T-(k?0.25:0)); if(m.J0&&u<1){ mixJ(m.J0,0,m.J,0,u,m.Js); } else for(let j=0;j<NJ;j++) m.Js[j]=m.J[j]; } }
  function finish(){ on=false; M[0].has=M[1].has=false; }
  function reset(){ on=false; S=null; T=0; M[0].has=M[1].has=false; }
  return { begin:setup, frame, reset, sec, finish,
    get on(){ return on; }, get T(){ return T; }, get scene(){ return S; }, has:i=>on&&S&&(M[0].has&&S.a===i||M[1].has&&S.b===i), who:i=>S?(S.a===i?0:S.b===i?1:-1):-1,
    joints:i=>S?(S.a===i?M[0].Js:S.b===i?M[1].Js:null):null, bike:i=>S?(S.a===i?M[0].bike.m:S.b===i?M[1].bike.m:null):null,
    plan:()=>S?S.plan:null, role:k=>S?role(k):k, tEnd:()=>S?S.tEnd:0, men:()=>M, mid:()=>S?{x:S.ox,z:S.oz,ux:S.ux,uz:S.uz,gate:S.gate||null}:null, secs:()=>SEC, set T(v){ T=v; } };
}

/* a place for the scene off every lane: the nearest point to (x, z) that is 3.5 m outside every lane and level (ground = props.ground.exact: {y, in}; in > 0 inside a lane); ok(x, z) adds the tests of the place (floor, props, people). Returns out {x, z} or null */
export function findSpot(ground,x,z,ok,out,rmax){
  for(let r=0;r<=(rmax||52);r+=r<8?2:4){ const n=r===0?1:Math.max(8,Math.round(r*0.9)); for(let k=0;k<n;k++){ const a=k/n*TAU+r*0.7, px=x+Math.cos(a)*r, pz=z+Math.sin(a)*r; let g=ground(px,pz); if(g.in>-3.5) continue; const y=g.y; let bad=false;
      for(let q=0;q<4&&!bad;q++){ g=ground(px+(q===0?1.6:q===1?-1.6:0),pz+(q===2?1.6:q===3?-1.6:0)); if(g.in>-2.4||Math.abs(g.y-y)>0.45) bad=true; }
      if(bad||(ok&&!ok(px,pz))) continue; out.x=px; out.z=pz; return out; } }
  return null; }

/* the drawn joints of a man on his bike (jointsOf: in the bike's frame) -> the world, by the bike's matrix e (16, column-major). out may be J itself */
const QM=new Float64Array(4);
export function toWorld(J,e,out){
  const t=e[0]+e[5]+e[10]; let x,y,z,w;
  if(t>0){ const s=Math.sqrt(t+1)*2; w=s/4; x=(e[6]-e[9])/s; y=(e[8]-e[2])/s; z=(e[1]-e[4])/s; }
  else if(e[0]>e[5]&&e[0]>e[10]){ const s=Math.sqrt(1+e[0]-e[5]-e[10])*2; w=(e[6]-e[9])/s; x=s/4; y=(e[1]+e[4])/s; z=(e[8]+e[2])/s; }
  else if(e[5]>e[10]){ const s=Math.sqrt(1+e[5]-e[0]-e[10])*2; w=(e[8]-e[2])/s; x=(e[1]+e[4])/s; y=s/4; z=(e[6]+e[9])/s; }
  else { const s=Math.sqrt(1+e[10]-e[0]-e[5])*2; w=(e[1]-e[4])/s; x=(e[8]+e[2])/s; y=(e[6]+e[9])/s; z=s/4; }
  QM[0]=x; QM[1]=y; QM[2]=z; QM[3]=w;
  const P=(k)=>{ const a=J[k], b=J[k+1], c=J[k+2]; out[k]=e[0]*a+e[4]*b+e[8]*c+e[12]; out[k+1]=e[1]*a+e[5]*b+e[9]*c+e[13]; out[k+2]=e[2]*a+e[6]*b+e[10]*c+e[14]; };
  const D=(k)=>{ const a=J[k], b=J[k+1], c=J[k+2]; out[k]=e[0]*a+e[4]*b+e[8]*c; out[k+1]=e[1]*a+e[5]*b+e[9]*c; out[k+2]=e[2]*a+e[6]*b+e[10]*c; };
  const Q=(k)=>{ const a=J[k], b=J[k+1], c=J[k+2], d=J[k+3]; out[k]=QM[3]*a+QM[0]*d+QM[1]*c-QM[2]*b; out[k+1]=QM[3]*b+QM[1]*d+QM[2]*a-QM[0]*c; out[k+2]=QM[3]*c+QM[2]*d+QM[0]*b-QM[1]*a; out[k+3]=QM[3]*d-QM[0]*a-QM[1]*b-QM[2]*c; };
  P(0); Q(3); P(7); Q(10); Q(14);
  for(let s=0;s<2;s++){ const a=18+s*9; P(a); P(a+3); D(a+6); }
  for(let s=0;s<2;s++){ const l=36+s*10; P(l); P(l+3); Q(l+6); }
  return out; }
