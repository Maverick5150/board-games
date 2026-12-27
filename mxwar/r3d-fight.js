/* MOTOCROSS WAR 3D - TWO RIDERS COME TO BLOWS AND SECURITY PULLS THEM APART (number 11 of the list; brief 97; the CEO, 2026-12-23: "sometimes they could even fist fight and security will have to break them up"). VIEW ONLY:
   which two, and whether at all, is fights.js (the race's own record); the race, its places and its results are never read or changed here. Everything is made up by the game; nobody is hurt (gloves against helmets and chest
   protectors, most of it misses), no blood, no kicking, nothing used as a weapon.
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
const PI=Math.PI, TAU=PI*2, clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, sst=(a,b,x)=>{ const t=clamp((x-a)/((b-a)||1e-9),0,1); return t*t*(3-2*t); };
const wrap=a=>{ while(a>PI) a-=TAU; while(a<-PI) a+=TAU; return a; };
export const TEND=21.5;   /* the scene's own length (s): the last man walks out of the picture */

/* ---------------- critically damped follower (closed form: stable at any frame time) ---------------- */
function cd(P,i,t,w,dt){ const e=Math.exp(-w*dt), d=P.x[i]-t, q=(P.v[i]+w*d)*dt; P.x[i]=t+(d+q)*e; P.v[i]=(P.v[i]-w*q)*e; }

/* ---------------- one man ---------------- */
function newMan(i){ return { i, P:{world:{gy:null},mem:null,mev:null,memT:null,G:null}, J:new Float64Array(NJ), Js:new Float64Array(NJ), J0:null, has:false,
  x:0,z:0,h:0,hc:0,hd:0,hp:0,lean:0.1,crouch:0,lead:0, vx:0,vz:0, y:0,
  f:[{x:0,z:0,h:0,sx:0,sz:0,sh:0,tx:0,tz:0,th:0,u:-1,dur:0.3},{x:0,z:0,h:0,sx:0,sz:0,sh:0,tx:0,tz:0,th:0,u:-1,dur:0.3}],
  hand:[{x:new Float64Array(3),v:new Float64Array(3),t:new Float64Array(3),w:12,pole:new Float64Array(3),dir:new Float64Array(3)},{x:new Float64Array(3),v:new Float64Array(3),t:new Float64Array(3),w:12,pole:new Float64Array(3),dir:new Float64Array(3)}],
  kick:0,kickT:-9,kx:0,kz:0,twist:0,hurt:0, bike:{x:0,z:0,h:0,roll:0,y:0,m:new Float64Array(16)} }; }

/* scratch (made once) */
const V3=new Float64Array(3), SC=new Float64Array(3), RS=new Float64Array(2);

export function createFight(o){
  const gyOf=o.gy, M=[newMan(0),newMan(1)], SEC=[]; for(let k=0;k<5;k++) SEC.push({x:0,z:0,h:0,v:0,g:0,act:"stand",on:false,col:"s",ph:k*1.7,sx:0,sz:0,since:0,tx:0,tz:0});
  let S=null, T=0, on=false, hold=0;
  M.forEach(m=>{ m.P.world.gy=gyOf; });

  /* ---------------- the script: where everybody is, from the scene's clock ---------------- */
  /* separations along the line between them (m from the middle), keyed in the scene's seconds: [t, sA, sB] */
  const KEY=[[0,0,0],[1.2,0,0],[2.9,0.62,0.60],[3.3,0.52,0.52],[3.62,0.50,0.95],[3.95,0.52,0.88],[4.45,0.47,0.48],[4.75,0.47,0.48],[5.0,0.52,0.52],[5.85,0.46,0.46],[6.3,0.52,0.52],[7.3,0.50,0.50],[9.3,2.20,1.70],[11.4,2.30,1.80],[21.5,2.30,1.80]];
  function sep(t,k){ let i=1; while(i<KEY.length-1&&t>KEY[i][0]) i++; const a=KEY[i-1], b=KEY[i], u=sst(a[0],b[0],t); return lerp(a[k],b[k],u); }
  /* swings: [t of the blow, who (0 starter, 1 other), hand (0 left, 1 right), 1 lands / 0 misses] */
  const SW=[[4.9,0,1,0],[5.35,1,0,0],[5.85,0,0,1],[6.3,1,1,0],[6.75,0,1,0]];
  const SHOVE=[[3.3,0],[3.98,1]];   /* [t, who shoves] */

  function setup(oo){
    S=oo; S.gate=oo.gate||null; T=0; on=true; hold=0; const A=oo.bikes[0], B=oo.bikes[1];
    for(let k=0;k<2;k++){ const m=M[k]; let b=oo.bikes[k]; const h=b.h, c=Math.cos(h), s=Math.sin(h); const dv=oo.place==='infield'||oo.place==='pits'?0:clamp((b.v||0)*0.55,0,6); m.b0x=b.x; m.b0z=b.z; b={x:b.x+c*dv,z:b.z+s*dv,h:h}; m.has=true; m.bike.x=b.x; m.bike.z=b.z; m.sx0=b.x; m.sz0=b.z; m.bike.h=h; m.bike.roll=0; m.bike.y=gyOf(b.x,b.z);
      /* he steps off to the left of his bike (left = -z of the bike's frame) and stands 0.62 m from its middle */
      m.sx=b.x+s*0.62; m.sz=b.z-c*0.62; m.J0=oo.J0&&oo.J0[k]||null; m.hurt=0; m.kick=0; m.twist=0; m.vx=m.vz=0; }
    /* the middle, the line between them, and where each ends up */
    let ux=M[1].sx-M[0].sx, uz=M[1].sz-M[0].sz, d=Math.hypot(ux,uz); if(d<2.4){ if(d<1e-3){ ux=1; uz=0; d=1; } const k=2.4/d; M[1].sx=M[0].sx+ux*k; M[1].sz=M[0].sz+uz*k; ux*=k; uz*=k; d=2.4; } S.ux=ux/d; S.uz=uz/d; S.d=d;
    S.ox=(M[0].sx+M[1].sx)/2; S.oz=(M[0].sz+M[1].sz)/2; S.st=oo.st===0||oo.st===1?oo.st:0; S.pre=0; S.place=oo.place||"exit";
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
      for(const hh of m.hand){ hh.x[0]=m.x; hh.x[1]=m.y; hh.x[2]=m.z; hh.v.fill(0); hh.t.fill(0); hh.w=12; } m.P.mem=null; m.P.mev=null; m.P.memT=null; }
    M[0].h=Math.atan2(S.uz,S.ux); M[1].h=Math.atan2(-S.uz,-S.ux); M[0].hc=M[0].hd=M[0].h; M[1].hc=M[1].hd=M[1].h;
    /* security: where they come from, when they leave, who they take */
    /* they run in from the edge of the place (the way out when there is one): at most 29 m at a real run (4.8 m/s), so the last of them is there after 4 to 7 s; nobody covers a distance in a time it cannot be run in */
    const g=oo.gate||{x:S.ox+S.uz*14,z:S.oz-S.ux*14}; let gx=g.x-S.ox, gz=g.z-S.oz; const gd=Math.hypot(gx,gz)||1; gx/=gd; gz/=gd; const D0=clamp(gd,14,29), lx=-gz, lz=gx;
    const at=[0.0,0.45,0.9,0.25,0.7], nn=oo.nsec||2+(Math.floor((oo.seed||0)*3)%3); S.nsec=nn; S.arrMax=0;
    for(let k=0;k<5;k++){ const q=SEC[k]; q.on=k===3||(k===0||k===2)||(k===1&&nn>=3)||(k===4&&nn>=4); q.col=k===3?"m":"s"; const sd=(k-1.5)*0.8, D=D0+((k&1)?1.2:-0.6)+k*0.3; q.sx=S.ox+gx*D+lx*sd; q.sz=S.oz+gz*D+lz*sd; q.x=q.sx; q.z=q.sz; q.h=Math.atan2(-gz,-gx); q.v=0; q.g=0; q.act="stand"; q.since=0; q.hide=true; q.t0=0.8+at[k]*(k===3?0.5:1); q.arr=q.t0+D/4.8+0.5; if(q.on&&q.arr>S.arrMax) S.arrMax=q.arr; }
    hold=0; T=-S.pre; }
  const person=(k)=>M[k];
  /* where a man is at t (before the feet are set): the middle moves with nobody: the two stand at the middle's sides, turning a half circle in the clinch */
  function rootAt(t,k,out){
    const sA=sep(t,1), sB=sep(t,2), phi=sst(4.3,7.2,t)*1.05-sst(8.0,9.4,t)*0.0;
    const sg=k===0?-1:1, s=k===0?sA:sB, c=Math.cos(phi), sn=Math.sin(phi), ux=S.ux, uz=S.uz;
    /* in the approach (before the middle is reached) they walk from where they stood; later from the middle */
    let x, z;
    if(t<0){ const u=sst(-S.pre,0,t), f=k===0?-S.d/2:S.d/2, m=M[k]; x=lerp(m.px0,S.ox+ux*f,u); z=lerp(m.pz0,S.oz+uz*f,u); }
    else if(t<2.9){ const f0=k===0?-S.d/2:S.d/2, f1=sg*s, u=sst(1.2,2.9,t), f=lerp(f0,f1,u); x=S.ox+ux*f; z=S.oz+uz*f; if(k===0){ /* he is the one who walks up: a little wide, then in */ } }
    else { const f=sg*s; x=S.ox+(ux*c-uz*sn)*f; z=S.oz+(ux*sn+uz*c)*f; }
    if(t>=2.9&&t<9.4&&k===0){ x+=ux*0.0; }
    /* walked off: after 11.4 each goes his way */
    if(t>11.4){ const e=k===0?S.eA:S.eB, u=t-11.4, sp=1.15*sst(0,1.5,u), dist=sp*u*0.85; const px=S.ox+(ux*Math.cos(sst(4.3,7.2,9.4)*1.05)-uz*Math.sin(1.05))*sg*(k===0?sep(9.4,1):sep(9.4,2)), pz=S.oz+(ux*Math.sin(1.05)+uz*Math.cos(1.05))*sg*(k===0?sep(9.4,1):sep(9.4,2)); const bx=k===0?sep(11.4,1):sep(11.4,2); x=px+Math.cos(e)*dist; z=pz+Math.sin(e)*dist; void bx; }
    out[0]=x; out[1]=z; return out; }

  /* ---------------- the feet: planted until the hips have gone a step away ---------------- */
  function restFoot(m,k,out){ const sg=k?1:-1, c=Math.cos(m.h), s=Math.sin(m.h), half=lerp(0.17,0.22,m.lead), lead=sg*-1*0.15*m.lead; out[0]=m.x+c*lead-s*sg*half; out[1]=m.z+s*lead+c*sg*half; return out; }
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
  const SW_=new Float64Array(4);
  /* the shoulders' middle of man m (world), bent over by his lean */
  function shoulders(m,out){ const c=Math.cos(m.h), s=Math.sin(m.h), cc=Math.cos(m.hc), sc=Math.sin(m.hc); const fw=0.5*Math.sin(m.lean+0.03); out[0]=m.x+cc*fw; out[1]=m.y+0.5*Math.cos(m.lean+0.03); out[2]=m.z+sc*fw; void c; void s; return out; }
  function head(m,out){ const f=0.3*Math.sin(m.lean+0.05)+0.04; out[0]=m.x+Math.cos(m.hc)*(0.5*Math.sin(m.lean)+f); out[1]=m.y+0.50*Math.cos(m.lean)+0.20; out[2]=m.z+Math.sin(m.hc)*(0.5*Math.sin(m.lean)+f); return out; }
  /* a hand's goal in the frame of the man (forward, right, up from his shoulders) */
  function loc(m,f,r,u,out){ shoulders(m,SC); const c=Math.cos(m.hc), s=Math.sin(m.hc); out[0]=SC[0]+c*f-s*r; out[1]=SC[1]+u; out[2]=SC[2]+s*f+c*r; return out; }
  const HEAD_=new Float64Array(3), SH2=new Float64Array(3), TMP=new Float64Array(3);
  function setHand(m,k,x,y,z,w){ const h=m.hand[k]; h.t[0]=x; h.t[1]=y; h.t[2]=z; h.w=w; }
  function goal(m,q,T0,dt){
    const k=m===M[0]?0:1, sgn=k===0?1:-1;   /* (man 0 is the starter in the script's own terms: the times below are his; the other man's are the mirror in time) */
    const hasT=T0; let L=false, R=false;
    shoulders(q,SH2); head(q,HEAD_);
    const dx=q.x-m.x, dz=q.z-m.z, dd=Math.hypot(dx,dz)||1, fx=dx/dd, fz=dz/dd;   /* (towards the other man) */
    /* default: the arms hang a little away from the body, loose; a hand that walks swings against its boot */
    const walk=Math.hypot(m.vx,m.vz);
    /* ---- swings ---- */
    for(let n=0;n<SW.length;n++){ const w=SW[n]; if((w[1]===0?0:1)!==k) continue; const t0=w[0]-0.30, t1=w[0]+0.55; if(T0<t0||T0>t1) continue; const hand=w[2]; if(hand===0&&L||hand===1&&R) continue;
      const u=T0-w[0]; const sg=hand===0?-1:1, h=m.hand[hand];
      if(u<-0.05){ /* cocked: back and out, the elbow high */ loc(m,-0.08,sg*0.52,0.06,TMP); setHand(m,hand,TMP[0],TMP[1],TMP[2],24); }
      else if(u<0.16){ /* thrown: round the other man's head: a miss goes past it, wide */ const e=w[3]?0:0.42, ex=HEAD_[0]+(-fz)*sg*e*-1+fx*0.0, ez=HEAD_[2]+(fx)*sg*e*-1; if(w[3]){ setHand(m,hand,HEAD_[0]-fx*0.15+(-fz)*sg*-0.10,HEAD_[1]-0.02,HEAD_[2]-fz*0.15+fx*sg*-0.10,52); } else setHand(m,hand,ex-fx*0.02,HEAD_[1]+0.02,ez-fz*0.02,52); }
      else { /* recovering to the guard */ loc(m,0.30,sg*0.20,-0.12,TMP); setHand(m,hand,TMP[0],TMP[1],TMP[2],14); }
      if(hand===0) L=true; else R=true; void h; }
    /* ---- shoves: both hands on the other man's chest ---- */
    for(let n=0;n<SHOVE.length;n++){ const w=SHOVE[n]; if(w[1]!==k) continue; const u=T0-w[0]; if(u<-0.35||u>0.55) continue; if(L||R) continue;
      for(let hnd=0;hnd<2;hnd++){ const sg=hnd?1:-1; if(u<-0.05){ loc(m,0.28,sg*0.19,-0.20,TMP); setHand(m,hnd,TMP[0],TMP[1],TMP[2],20); } else if(u<0.22){ setHand(m,hnd,q.x-fx*0.10+(-fz)*sg*0.17,SH2[1]-0.14,q.z-fz*0.10+fx*sg*0.17,36); } else { loc(m,0.30,sg*0.22,-0.18,TMP); setHand(m,hnd,TMP[0],TMP[1],TMP[2],14); } } L=R=true; }
    /* ---- the grab: a fist of the other man's jersey at his collar, held ---- */
    if(T0>=(k===0?4.2:4.55)&&T0<7.3){ const hand=k===0?0:1, sg=hand===0?-1:1; if(!(hand===0?L:R)){ setHand(m,hand,q.x-fx*0.12+(-fz)*sg*0.10,SH2[1]-0.10,q.z-fz*0.12+fx*sg*0.10,22); if(hand===0) L=true; else R=true; } }
    /* ---- pointing and shouting ---- */
    if(T0>=1.2&&T0<4.0||T0>=7.4&&T0<12.4){ const hand=1; if(!R){ const pw=T0<4?0.9:0.55, wob=Math.sin(T0*7.1+k*1.3)*0.04; loc(m,0.48,0.02+wob*0.0,0.10+wob,TMP); /* toward him: along the line to his head */ setHand(m,hand,SH2[0]+fx*0.50*pw+fx*0.0,SH2[1]+0.06+wob,SH2[2]+fz*0.50*pw,16); R=true; } }
    /* ---- held: the vests have an arm; the other hangs behind ---- */
    if(T0>=7.0&&T0<21.5&&!L){ loc(m,-0.16,-0.30,-0.50,TMP); setHand(m,0,TMP[0],TMP[1],TMP[2],10); L=true; }
    if(T0>=12.4&&!R){ loc(m,-0.14,0.30,-0.50,TMP); setHand(m,1,TMP[0],TMP[1],TMP[2],10); R=true; }
    /* ---- everything else: hands up in front of the chest, open (arms out: "what do you want") before it starts, hanging after the walk ---- */
    if(!L){ if(T0<1.2||walk>0.5&&T0<2.9){ const sw=Math.sin(m.f[0].u>=0?1:0); void sw; loc(m,0.05,-0.30,-0.46,TMP); } else loc(m,0.30,-0.22,-0.18,TMP); setHand(m,0,TMP[0],TMP[1],TMP[2],9); }
    if(!R){ if(T0<1.2||walk>0.5&&T0<2.9) loc(m,0.05,0.30,-0.46,TMP); else loc(m,0.28,0.22,-0.18,TMP); setHand(m,1,TMP[0],TMP[1],TMP[2],9); }
    void hasT; void dt; void sgn; }

  /* ---------------- one man, one frame ---------------- */
  const RT=new Float64Array(2);
  function frameMan(m,q,dt){
    const k=m===M[0]?0:1, gy=gyOf;
    /* the hips: from the script; velocity for the feet's look ahead */
    const px=m.x, pz=m.z; rootAt(T,k,RT); m.x=RT[0]; m.z=RT[1]; if(dt>0){ const ax=(m.x-px)/dt, az=(m.z-pz)/dt; m.vx+=(ax-m.vx)*Math.min(1,dt*8); m.vz+=(az-m.vz)*Math.min(1,dt*8); }
    /* his heading: at the other man; walked off: where he walks, looking back over his shoulder */
    let want=Math.atan2(q.z-m.z,q.x-m.x), wc=want; if(T<0&&Math.hypot(m.vx,m.vz)>0.5){ want=Math.atan2(m.vz,m.vx); wc=want; } const off=sst(11.4,13.2,T);
    if(off>0){ const e=k===0?S.eA:S.eB; wc=want; want=want+wrap(e-want)*off*0.80; }
    m.h+=wrap(want-m.h)*Math.min(1,dt*(T<3?3.2:5)); m.hc+=wrap(wc+(k===0?0.05:-0.05)-m.hc)*Math.min(1,dt*7);
    /* lean: in at the other man, back when he is shoved; the recoil of a blow */
    const fight=sst(2.8,3.4,T)*(1-sst(9.0,10.2,T)), pulled=sst(7.3,8.2,T);
    let lean=0.05+0.20*fight+0.06*Math.sin(T*2.9+k); let twist=0; for(let n=0;n<SW.length;n++){ const w=SW[n]; if((w[1]===0?0:1)===k){ const u=T-w[0]; if(u>-0.25&&u<0.5){ lean+=0.22*Math.exp(-(u*u)/0.05); twist+=(w[2]?-1:1)*0.55*Math.exp(-((u-0.05)*(u-0.05))/0.03); } } else { const u=T-w[0]-0.12; if(u>0&&u<0.9&&w[3]){ lean-=0.30*Math.exp(-u*5.2)*Math.sin(u*PI/0.9+0.5); } else if(u>0&&u<0.6&&!w[3]){ lean-=0.08*Math.exp(-u*5); } } }
    for(const w of SHOVE){ if(w[1]===k){ const u=T-w[0]; if(u>-0.1&&u<0.5) lean+=0.18*Math.exp(-((u-0.1)*(u-0.1))/0.03); } else { const u=T-w[0]-0.12; if(u>0&&u<0.9) lean-=0.34*Math.exp(-u*3.4)*Math.sin(u*PI/0.9+0.4); } }
    lean+=-0.10*pulled*(k===0?1:0.7)*(1-sst(11.0,12.0,T)); lean=clamp(lean,-0.45,0.62);
    m.lean+=(lean-m.lean)*Math.min(1,dt*14); m.twist+=(twist-m.twist)*Math.min(1,dt*18);
    m.lead=fight*0.9; m.crouch=0.045*fight;
    /* the feet (never two at once, never while he is still on the bike) */
    if(!m.initF){ for(let f=0;f<2;f++){ restFoot(m,f,RS); const F=m.f[f]; F.x=F.sx=F.tx=RS[0]; F.z=F.sz=F.tz=RS[1]; F.h=F.sh=F.th=m.h; F.u=-1; } m.initF=true; }
    footStep(m,dt);
    /* hands: goals, then the springs */
    m.y=gy(m.x,m.z)+0.955; goal(m,q,T,dt); for(let h=0;h<2;h++){ const H=m.hand[h]; for(let c=0;c<3;c++){ cd(H,c,H.t[c],H.w,dt>0?dt:1e-4); } }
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
    m.y=y; A[0]=m.x; A[1]=y; A[2]=m.z; A[3]=h+m.twist*0.2; A[4]=m.lean*0.6; A[5]=0; A[6]=m.hc+m.twist*0.8; A[7]=m.lean+0.03; A[8]=0;
    /* the head looks at the other man's face: turned in his chest's frame, a little down */
    head(q,HEAD_); const hx=HEAD_[0]-m.x, hz=HEAD_[2]-m.z, look=Math.atan2(hz,hx); const lk=clamp(wrap(look-m.hc),-1.0,1.0), pitch=clamp(Math.atan2(HEAD_[1]-(m.y+0.78),Math.hypot(hx,hz)),-0.5,0.5);
    const hHead=m.hc+(sst(2.0,3.0,T)*(1-sst(12.0,13.0,T))>0?lk:lk*0.3); A[9]=hHead; A[10]=0.14-pitch*0.8-0.4*(m.kick*0)+0.1*Math.sin(T*3.1+k); A[11]=0;
    shoulders(m,SC);
    for(let hn=0;hn<2;hn++){ const H=m.hand[hn], sg=hn?1:-1, o=12+hn*3; A[o]=H.x[0]; A[o+1]=H.x[1]; A[o+2]=H.x[2];
      /* the elbow points out and down, and back */ const fx=Math.cos(m.hc), fz=Math.sin(m.hc); const ox=-fz*sg, oz=fx*sg; A[18+hn*3]=ox*0.85-fx*0.30; A[19+hn*3]=-0.62; A[20+hn*3]=oz*0.85-fz*0.30;
      /* the hand: the fingers go along the arm */ let ex=H.x[0]-SC[0], ey=H.x[1]-SC[1], ez=H.x[2]-SC[2]; const el=Math.hypot(ex,ey,ez)||1; A[24+hn*3]=ex/el*0.6; A[25+hn*3]=ey/el*0.6-0.5; A[26+hn*3]=ez/el*0.6; }
    t=T; body(m.P,m.J,t); }

  /* ---------------- the security and the marshal ---------------- */
  const AT=new Float64Array(2);
  function attach(k,out){   /* where man k of the vests stands: behind the one he takes (0 and 1: the starter, left and right; 2 and 4: the other man); 3 is the marshal between them */
    if(k===3){ const a=M[0], b=M[1]; out[0]=(a.x+b.x)/2; out[1]=(a.z+b.z)/2; return out; }
    const m=M[k===2||k===4?1:0], c=Math.cos(m.h), s=Math.sin(m.h), side=k===0||k===2?0.30:-0.30; out[0]=m.x-c*0.50-s*side; out[1]=m.z-s*0.50+c*side; return out; }
  function stepSec(dt){
    for(let k=0;k<5;k++){ const q=SEC[k]; if(!q.on) continue; const arr=q.arr; attach(k,AT); const tgx=AT[0], tgz=AT[1];
      if(T<q.t0){ q.x=q.sx; q.z=q.sz; q.v=0; q.hide=true; q.act="stand"; continue; } q.hide=false;
      const px=q.x, pz=q.z;
      if(T<arr){ /* a real run: a short push off, then a steady pace; he slows over the last two steps */ const u=clamp((T-q.t0)/(arr-q.t0),0,1), e=u*0.82+0.18*u*u*(3-2*u), tx=tgx-(tgx-q.sx)*0, d0=Math.hypot(tgx-q.sx,tgz-q.sz); q.x=lerp(q.sx,tx,e); q.z=lerp(q.sz,tgz,e); const dx=q.x-px, dz=q.z-pz, d=Math.hypot(dx,dz); q.v=dt>0?Math.min(d/dt,6.2):0; if(d>1e-4){ const hh=Math.atan2(dz,dx); q.h+=wrap(hh-q.h)*Math.min(1,dt*10); } q.g+=d; q.act=q.v>1.2?"go":"ready"; void d0; }
      else { /* they have him: wrapped up from behind, then pulled back, held */ const hx=M[k===2?1:0]; q.x+=(tgx-q.x)*Math.min(1,dt*9); q.z+=(tgz-q.z)*Math.min(1,dt*9); const dx=q.x-px, dz=q.z-pz, d=Math.hypot(dx,dz); q.v=dt>0?Math.min(d/dt,2.4):0; q.g+=(dt>0&&Math.cos(hx.h)*dx+Math.sin(hx.h)*dz<0?-d:d);
        let want=k===3?Math.atan2(M[0].z-q.z,M[0].x-q.x):hx.h; q.h+=wrap(want-q.h)*Math.min(1,dt*6); const w=T-arr; q.act=k===3?(T<12.4?"block":"lead"):w<0.8?"wrap":T<9.6?"pull":T<12.4?"hold":"lead"; }
      q.since=Math.max(0,T-arr); }
  }
  function sec(put){ for(let k=0;k<5;k++){ const q=SEC[k]; if(!q.on||q.hide||T>TEND) continue; put(null,q.col,q.x,gyOf(q.x,q.z),q.z,q.h,q.v,q.g,q.since,q.act,q.ph,T); } }

  /* ---------------- the bikes: down on their sides, beside the men ---------------- */
  function bikeMat(m,B){
    const e=B.m, h=B.h, c=Math.cos(h), s=Math.sin(h), cr=Math.cos(B.roll), sr=Math.sin(B.roll);
    /* forward F, the bike's own up Y' = up rolled to the right, right Z' */
    e[0]=c; e[1]=0; e[2]=s; e[3]=0; e[4]=(-s)*sr; e[5]=cr; e[6]=c*sr; e[7]=0; e[8]=(-s)*cr; e[9]=-sr; e[10]=c*cr; e[11]=0; e[12]=B.x; e[13]=B.y; e[14]=B.z; e[15]=1; }
  function bikeStep(m,k,dt){ const B=m.bike, t0=S.drop[k]; const u=T-t0, rl=S.rollEnd||1.34; let roll=0; if(u>0){ const a=sst(0,0.55,u); roll=rl*a+(u>0.55?0.05*Math.exp(-(u-0.55)*7)*Math.sin((u-0.55)*17):0); } const sl=S.place==='exit'?sst(-S.pre,-S.pre+1.1,T):sst(0,1.1,T); B.x=m.b0x+(m.sx0-m.b0x)*sl; B.z=m.b0z+(m.sz0-m.b0z)*sl; B.roll=roll; B.y=gyOf(B.x,B.z)+0.02+0.08*Math.sin(roll)*0.0; bikeMat(m,B); }

  /* ---------------- the clock ---------------- */
  function frame(dt){ if(!on||!S) return; dt=Math.min(dt,0.1); if(dt>0) T+=dt; if(T>TEND+2){ finish(); return; }
    if(!S.drop) S.drop=[1.0,1.25];
    const q0=M[1], q1=M[0]; if(T<1.2){ /* stepping off: the pose is blended from the bike to his stand */ }
    frameMan(M[0],q0,dt); frameMan(M[1],q1,dt); stepSec(dt);
    for(let k=0;k<2;k++){ const m=M[k]; bikeStep(m,k,dt); const u=S.pre>0?sst(0,1.5,T+S.pre-(k?0.3:0)):sst(0.0,1.15,T-(k?0.25:0)); if(m.J0&&u<1){ mixJ(m.J0,0,m.J,0,u,m.Js); } else for(let j=0;j<NJ;j++) m.Js[j]=m.J[j]; } }
  function finish(){ on=false; M[0].has=M[1].has=false; }
  function reset(){ on=false; S=null; T=0; M[0].has=M[1].has=false; }
  return { begin:setup, frame, reset, sec, finish,
    get on(){ return on; }, get T(){ return T; }, get scene(){ return S; }, has:i=>on&&S&&(M[0].has&&S.a===i||M[1].has&&S.b===i), who:i=>S?(S.a===i?0:S.b===i?1:-1):-1,
    joints:i=>S?(S.a===i?M[0].Js:S.b===i?M[1].Js:null):null, bike:i=>S?(S.a===i?M[0].bike.m:S.b===i?M[1].bike.m:null):null,
    men:()=>M, mid:()=>S?{x:S.ox,z:S.oz,ux:S.ux,uz:S.uz,gate:S.gate||null}:null, secs:()=>SEC, set T(v){ T=v; } };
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
