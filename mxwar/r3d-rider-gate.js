/* MOTOCROSS WAR 3D - THE MEN AT THE GATE (package 4, 2026-12-27; the audit: "every rider holds his arms straight out like a scarecrow", "20 men at the start: not two alike").
   VIEW ONLY: nothing here moves a bike, a clock or a result. What was wrong: twenty men in one pose, both arms bent like brackets, all looking ahead, their boots on the pegs of a bike that stands still (or a foot that hung a hand
   over the dirt: it was the cornering leg's).
   WHAT MEN DO THERE, and what is drawn: they sit on the bike and WAIT, each his own way and changing it every six to twelve seconds: upright with the hands on the bars, a hand on the thigh, both hands on the thighs, leaning back on long
   arms, an arm hanging, already down over the bars, the head bowed; now and then one looks at his neighbour, up at the board, down at the gate, pushes his goggles straight, stretches his neck, rolls his shoulders, nods, rocks on the bike.
   One foot or both stand on the DIRT, on their toes (the seat is high: the heel comes up as far as the leg needs it). When the engines rev (st.rev) everybody comes down over the bars, elbows up, eyes on the gate. At the drop the boots
   stay where they stood for a blink, trail behind the bike and come up onto the pegs, left and right not together.
   Everything is seeded by the rider and his place in the row (no Math.random); springs ease it; nothing is allocated in a frame.
   newGateLife(i, name) -> the state (rig.gl); gateStep(rig, st, dt, v, snap) once a frame while he waits and until his boots are up: fills the smooth numbers r3d-rider-pose.js reads; gateFeet(...) puts his boots.
   GATE.who = the rider the programme introduces now (r3d-pregate.js): he looks into the lens and nods. ES module; no three.js. */
const clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, sst=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
import {gateNow} from "./r3d-gatesteel.js";   /* (the gate team: the starter's board, for the last seconds below) */
/* (the gate team, 2026-12-27: on the revs every man comes DOWN over the bars as on television: he sits forward (px), his arms bent short (lo: the shoulder 0.21 m from the grips' line, it was 0.355: the reach kept him upright),
   the elbows up and out (ed), the chest over the bars, the eyes on the gate. off, rv: the test bench's switches; rv >= 0 holds every man's revs there) */
export const GATE={who:-1,off:false,lo:0.21,px:0.02,ed:-0.08,rv:-1};
/* the smooth numbers (rig.gl.C, [value, speed] pairs) */
export const GC={TP:0,PX:1,PY:2,ROLL:3,YAW:4,HY:5,HP:6,HR:7,TL:8,TR:9,GG:10,HANG:11,ED:12,EB:13,HG:14,SHU:15,N:16};
/* the ways to wait: torso forward (rad), hips forward (m), hips down (m), left hand on the thigh, right hand on the thigh, left arm hanging, elbows lower (m), elbows closer to him (0..1), where he looks (rad under the horizon), how much he sits up straight from
   the hips (0 a slumped back .. 1), how often (weights) */
const K=[
  [0.20,-0.020,0.000,0,0,0, 0.045,0.90,0.10,0.15,0.22],   /* 0 upright, the hands on the bars */
  [0.62, 0.005,0.005,0,0,0,-0.005,0.00,0.26,0.60,0.17],   /* 1 down over the bars already */
  [0.20,-0.015,0.005,1,0,0, 0.040,0.80,0.08,0.10,0.20],   /* 2 the left hand on the thigh */
  [0.13,-0.030,0.010,1,1,0, 0.030,0.40,0.04,0.05,0.11],   /* 3 both hands on the thighs */
  [0.04,-0.065,0.005,0,0,0, 0.045,0.90,0.06,0.10,0.11],   /* 4 leaning back on long arms */
  [0.72, 0.000,0.010,0,0,0, 0.020,0.40,0.95,0.30,0.07],   /* 5 the head bowed over the bars */
  [0.22,-0.010,0.005,0,0,1, 0.040,0.80,0.12,0.10,0.12]];  /* 6 the left arm hanging */
/* the little things: 0 nothing, 1 / 2 a look at the neighbour on the left / right, 3 up at the board, 4 down at the gate, 5 the goggles pushed straight, 6 the neck stretched to both sides, 7 two nods, 8 the shoulders rolled, 9 rocking on the bike,
   10 a lean over to the neighbour, talking; how long (s) and how often */
const A_T=[1.6,2.2,2.2,2.4,2.0,2.0,3.0,1.2,1.7,2.6,3.2], A_W=[0.20,0.13,0.13,0.07,0.08,0.10,0.07,0.05,0.06,0.05,0.06];
const h1=(s,k)=>{ const x=Math.sin(s*12.9898+k*78.233)*43758.5453; return x-Math.floor(x); };
const pick=(W,at,u)=>{ let a=0, i=0; for(;i<W.length-1;i++){ a+=at<0?W[i]:W[i][at]; if(u<a) break; } return i; };
export function newGateLife(i,name){ let s=i*7.31+3; const n=String(name||""); for(let k=0;k<n.length;k++) s=(s*31+n.charCodeAt(k))%9973;
  return {i,seed:s,race:0,live:false,t:0,rd:0,C:new Float64Array(GC.N*2),k:0,kq:0,kT:0,a:0,aq:0,aT:0,aD:1,side:0,has:false,br:0,
    f:[0,0],fx:[0,0],fz:[0,0],lift:[0.1,0.1],toe:[0,0],hF:[0,0],moved:0,kn:new Float64Array(6),sh:new Float64Array(3),knOk:false,gT:0,s:0,u:0.5,away:false,stg:"",stT:0,lk:-1}; }
const ac=(x,p,v,w,dt)=>{ const n=Math.max(1,Math.ceil(dt/0.0083)), h=dt/n; let a=x[p], b=x[p+1]; for(let k=0;k<n;k++){ b+=(w*w*(v-a)-2*w*b)*h; a+=b*h; } x[p]=a; x[p+1]=b; };
const T=new Float64Array(GC.N);   /* the frame's targets */
export function gateStep(rig,st,dt,v,snap){
  const g=rig.gl, gate=!!st.gate, C=g.C; if(GATE.off) return null;
  if(!gate&&!g.live) return null;
  if(gate&&(!g.live||snap||g.away)){ g.live=true; g.away=false; g.knOk=false; g.t=0; g.rd=0; g.moved=0; g.race=Math.round((st.lat||0)*37); const s=g.seed+g.race*1.37; g.s=s; g.u=h1(s,29); g.kq=0; g.aq=0; g.k=pick(K,10,(g.i*0.6180339+h1(g.race+5,3)*0.25)%1); g.kT=3+7*h1(s,1); g.a=0; g.aT=0.4+4.5*h1(s,2); g.aD=1;
    /* which foot: the bike leans to it (race3d.js gateFoot: st.dab); a man whose bike stands upright has both on the ground */
    const d=st.dab||0; g.side=Math.abs(d)>0.05?(d>0?1:-1):0; for(let j=0;j<2;j++){ g.f[j]=g.side===0||(g.side>0?j===1:j===0)?1:0; g.fx[j]=lerp(-0.25,-0.09,h1(s,20+j)); g.fz[j]=lerp(0.27,0.33,h1(s,22+j)); g.lift[j]=0.07+0.16*h1(s,24+j)+(g.side===0&&j===(h1(s,26)<0.5?0:1)?0.10:0); }
    snap=true; }
  if(gate&&(st.rev||0)<0.02){ const d=st.dab||0, sd=Math.abs(d)>0.05?(d>0?1:-1):0; if(sd!==g.side&&g.t<0.5){ g.side=sd; for(let j=0;j<2;j++) g.f[j]=sd===0||(sd>0?j===1:j===0)?1:0; } }
  g.gT=gate?0:rig.wk.gT; if(dt>0) g.t+=dt; const s=g.s, rev=gate?(GATE.rv>=0?GATE.rv:st.rev||0):1, intro=gate&&GATE.who===g.i;
  const rdT=gate?sst(0.01,0.30+0.35*h1(s,30),rev):1; g.rd+=(rdT-g.rd)*Math.min(1,Math.max(0,dt)*9); if(snap) g.rd=rdT; const rd=g.rd;
  /* THE LAST SECONDS (the gate team, 2026-12-27; the owner: "the minute before the start must look like TV ... a last look to the side"): when the 30-second board goes up every hand goes back to the bars, each man at his own
     moment within three seconds; when it turns sideways he settles, takes ONE last look to the side (to the neighbour he picks, 0.8 - 1.3 s) and from then his eyes stay down on the gate. The board is r3d-gatesteel.js's (gateNow) */
  const stg=gate?((gateNow()||{}).now||""):""; if(stg!==g.stg){ g.stg=stg; g.stT=0; g.lk=stg==="side"?0.15+1.1*h1(s,51):-1; } if(dt>0) g.stT+=dt;
  const side=gate&&dt>0&&rev<0.02&&stg==="side";
  if(side){ if(g.a&&(g.aT-=dt)<=0) g.a=0; if(g.lk>=0&&g.stT>=g.lk){ g.a=h1(s,52)<0.5?1:2; g.aD=g.aT=0.8+0.5*h1(s,53); g.lk=-1; g.aq++; } else if(g.lk<0&&!g.a){ g.a=4; g.aD=g.aT=5; g.aq++; } }
  /* the next way to wait, the next little thing */
  if(gate&&dt>0&&rev<0.02&&!side){
    if((g.kT-=dt)<=0){ g.kq++; let k=pick(K,10,h1(s+g.kq*3.1,4)); if(k===g.k) k=(k+1+Math.floor(5*h1(s+g.kq,5)))%K.length; g.k=k; g.kT=6+7*h1(s+g.kq,6); }
    if((g.aT-=dt)<=0){ g.aq++; if(g.a){ g.a=0; g.aD=1; g.aT=1.2+4.2*h1(s+g.aq,7); } else { g.a=pick(A_W,-1,h1(s+g.aq*1.7,8)); if(g.a===5&&(K[g.k][3]||K[g.k][5])&&h1(s+g.aq,9)<0.5) g.a=4; g.aD=g.aT=A_T[g.a]*(0.85+0.4*h1(s+g.aq,10)); } } }
  if(gate&&(stg==="board"||stg==="side")){ const q0=K[g.k]; if((q0[3]||q0[4]||q0[5])&&g.stT>0.3+2.6*h1(s,50)) g.k=h1(s,54)<0.6?0:1; if(g.kT<1) g.kT=1; }   /* (hands back on the bars, each at his own moment) */
  const q=K[g.k], sp=k=>h1(s+g.kq*0.77,40+k)-0.5, lo=1-rd;   /* (sp: this man's own version of it) */
  T[GC.TP]=q[0]+0.14*sp(0); T[GC.PX]=q[1]+0.05*sp(1); T[GC.PY]=-q[2]; T[GC.ROLL]=0.07*sp(2)+0.02*g.side; T[GC.YAW]=0.16*sp(3); T[GC.HY]=0.5*sp(4); T[GC.HP]=q[8]+0.16*sp(5); T[GC.HR]=0.16*sp(6); T[GC.TL]=q[3]; T[GC.TR]=q[4]; T[GC.GG]=0; T[GC.HANG]=q[5];
  T[GC.ED]=q[6]+0.03*sp(7); T[GC.EB]=q[7]+0.4*sp(8); T[GC.HG]=q[9]; T[GC.SHU]=0;
  if(intro){ T[GC.TP]=0.30+0.08*sp(0); T[GC.HY]=0.05*sp(4); T[GC.HP]=0.02; T[GC.HR]=0.05*sp(6); T[GC.YAW]=0; T[GC.TL]=T[GC.TR]=T[GC.HANG]=0; const n=sst(0.9,1.1,g.br)*(1-sst(1.5,1.8,g.br)); T[GC.HP]+=0.22*n*Math.abs(Math.sin((g.br-0.95)*6.2)); g.br+=Math.max(0,dt); g.a=0; g.aT=Math.max(g.aT,0.8); }
  else g.br=0;
  if(g.a&&g.aD>0){ const u=clamp(1-g.aT/g.aD,0,1), e=sst(0,0.16,u)*(1-sst(0.80,0.98,u)), tt=u*g.aD, m=h1(s+g.aq,11), r=m<0.5?1:-1;
    switch(g.a){
      case 1: T[GC.HY]=lerp(T[GC.HY],0.80+0.30*m,e); T[GC.YAW]+=0.10*e; T[GC.HP]=lerp(T[GC.HP],0.05,e); break;
      case 2: T[GC.HY]=lerp(T[GC.HY],-0.80-0.30*m,e); T[GC.YAW]-=0.10*e; T[GC.HP]=lerp(T[GC.HP],0.05,e); break;
      case 3: T[GC.HY]=lerp(T[GC.HY],r*0.35,e); T[GC.HP]=lerp(T[GC.HP],-0.30-0.12*m,e); T[GC.TP]-=0.06*e; break;
      case 4: T[GC.HP]=lerp(T[GC.HP],0.62+0.2*m,e); T[GC.HY]=lerp(T[GC.HY],r*0.12,e); T[GC.TP]+=0.10*e; break;
      case 5: T[GC.GG]=e; T[GC.HP]=lerp(T[GC.HP],0.22,e); T[GC.TP]=lerp(T[GC.TP],0.28,e*0.7); T[GC.HR]+=0.05*Math.sin(tt*9)*e; break;
      case 6: T[GC.HR]=lerp(T[GC.HR],r*(u<0.5?0.42:-0.42),e*(1-0.0*u)); T[GC.HY]=lerp(T[GC.HY],0,e); break;
      case 7: T[GC.HP]+=0.24*e*Math.abs(Math.sin(tt*5.6)); break;
      case 8: T[GC.SHU]=0.035*e*Math.sin(tt*4.2); T[GC.TP]-=0.05*e; break;
      case 9: T[GC.PX]+=0.045*e*Math.sin(tt*5.4); T[GC.TP]+=0.07*e*Math.sin(tt*5.4+0.5); break;
      case 10: T[GC.HY]=lerp(T[GC.HY],r*0.95,e); T[GC.ROLL]-=r*0.10*e; T[GC.YAW]+=r*0.14*e; T[GC.HP]=lerp(T[GC.HP],0.10+0.05*Math.sin(tt*7),e); break; } }
  if(lo<1){ for(let k=0;k<GC.N;k++) if(k!==GC.TP) T[k]*=lo; T[GC.HY]+=rd*0.22*(h1(s,31)-0.5); T[GC.HP]+=rd*(0.34+0.16*(h1(s,32)-0.5)); T[GC.HR]+=rd*0.10*(h1(s,33)-0.5); T[GC.ROLL]+=rd*0.05*(h1(s,34)-0.5); T[GC.YAW]+=rd*0.08*(h1(s,35)-0.5); T[GC.PX]+=rd*(0.05*(h1(s,36)-0.5)+GATE.px); T[GC.EB]+=rd*0.35*(h1(s,37)-0.5); T[GC.ED]+=rd*GATE.ed; }
  /* breathing: a breath every three to four seconds, the chest out and the shoulders up a little */
  { const b=Math.sin(g.t*(1.65+0.5*h1(s,38))+h1(s,39)*6.28); T[GC.SHU]+=0.0045*b; T[GC.TP]-=0.010*b; }
  if(!gate){ const f=1-sst(0,0.5,rig.wk.gT); for(let k=0;k<FADE.length;k++) T[FADE[k]]*=f; }   /* (after the drop what is left of it goes into the launch's own stance) */
  if(snap||!(dt>=0)){ for(let k=0;k<GC.N;k++){ C[k*2]=T[k]; C[k*2+1]=0; } }
  else if(dt>0){ const w=rd>0.02?9.5:5.6, wh=rd>0.02?11:6.4; for(let k=0;k<GC.N;k++) ac(C,k*2,T[k],k>=GC.HY&&k<=GC.HR?wh+1.5*(1-rd):k===GC.TL||k===GC.TR||k===GC.GG||k===GC.HANG?wh:w,dt); }
  if(!gate&&g.f[0]<=0&&g.f[1]<=0&&rig.wk.gT>0.9){ g.live=false; g.away=true; }
  return g; }
const FADE=[GC.ROLL,GC.YAW,GC.HY,GC.HP,GC.HR,GC.PX,GC.PY,GC.EB,GC.ED,GC.SHU];
export const gv=(g,k)=>g.C[k*2];
/* the sole under the ankle for a boot turned down by a (rad): how high the ankle stands when the lowest of heel, ball and toe touches (the toe sinks a centimetre and a half into the dirt) */
const soleH=a=>{ const s=Math.sin(a), c=Math.cos(a); return Math.max(0.083*c-0.078*s,0.083*c+0.100*s,0.066*c+0.200*s-0.015); };
/* the boots: o.foot / o.toe of the pose (bike frame), H[j] = the hip joints (x, y, z), U = the bike's world matrix (its elements 1, 5, 9 = the world's up in the bike's frame) and h0 = the dirt under the wheels over the bike's origin (m, world); v the bike's speed */
export function gateFeet(g,o,HL,HR,U,h0,v,dt,gate,gT){
  if(!gate) g.moved+=Math.max(0,dt)*Math.max(0,v);
  const lm=lerp(0.8464,0.80,g.rd), l2=lm*lm;   /* (on the revs the bike shakes under him by 5 cm: his knees are bent more and take it up) */
  for(let j=0;j<2;j++){ let w=g.f[j]; if(w<=0) continue; const s=j?1:-1, f=j*3, H=j?HR:HL;
    if(!gate&&gT>=g.lift[j]){ w=g.f[j]=Math.max(0,w-Math.max(0,dt)/0.42); if(w<=0) continue; }
    const back=gate?0:Math.min(0.26,g.moved), x=g.fx[j]-back, z=s*g.fz[j], yg=(h0-U[1]*x-U[9]*z)/(U[5]||1);
    /* the heel comes up until the leg reaches: about 150 degrees at the knee */
    let a=0.06; for(let k=0;k<9;k++){ const y=yg+soleH(a), dx=x-H[0], dy=y-H[1], dz=z-H[2]; if(dx*dx+dy*dy+dz*dz<l2) break; a+=0.085; }
    if(dt>0&&g.hF[j]>0) a=g.toe[j]+clamp(a-g.toe[j],-3*dt,3*dt); g.toe[j]=a; g.hF[j]=1;
    const y=yg+soleH(a), e=sst(0,1,w), eu=sst(0.05,1,w), ez=sst(0,0.45,w);   /* (up first, then in over the peg) */
    o.foot[f]=lerp(o.foot[f],x,e); o.foot[f+1]=lerp(o.foot[f+1],y,eu); o.foot[f+2]=lerp(o.foot[f+2],z,ez); o.toe[j]=lerp(o.toe[j],a,e); o.kg[j]=ez; }
  if(gate) g.moved=0; }
/* THE FIRST TURN (race3d.js calls it once a frame for a rider who is still on the start's own piece of road): twenty men went through it leaning 25 to 40 degrees with both boots on the pegs (the race's own leg-out rule waits for the lap to begin), and
   the first ones to reach the lap threw a leg out at the EXIT for half a second. Now about six in ten put the inside boot out as they tip the bike in, one after the other, none into a bike beside him, and at the end of the start the race's rule takes the
   leg over as it is. View only: r.dab, r.dabH, r.dSide, r.dOn, r.dX are the picture's numbers (r3d-rider-pose.js draws them); no speed, line or clock reads them. */
export function startLeg(r,rs,dt,inAir){
  const q=r.sLeg||(r.sLeg={x:0,on:false,t:0,w:0,off:0,b:0}), ld=r.lean||0, al=Math.abs(ld), sd=ld<0?-1:1, k=r.fr&&r.fr.k||0, v=r.v||0, n=(r.seat|0)*1.618+(r.k|0)*0.37;
  const turn=al>0.34&&Math.abs(k)>0.045&&(k<0)===(ld<0)&&v>3.5&&!inAir&&(r.stand||0)<0.45;
  let blk=0; if(turn||q.x!==0){ const s1=q.on?q.sd:sd; for(let j=0;j<rs.length;j++){ const o=rs[j]; if(o===r||o.gone||o.crash||!o.init) continue; const dD=o.D-r.D; if(dD>-1.2&&dD<1.3){ const dl=((o.lat||0)-(r.lat||0))*s1; if(dl>0.2&&dl<1.35){ blk=1; break; } } } }
  if(dt>0){ q.b+=(blk-q.b)*Math.min(1,dt*10);
  if(!q.on){ if(turn&&!blk&&h1(n,51)<0.62){ if((q.w+=dt)>0.32*h1(n,52)){ q.on=true; q.sd=sd; q.t=0; q.off=0; } } else q.w=0; }
  else { q.t+=dt; if(sd!==q.sd||v<2.5||inAir||q.t>0.5&&al<0.24) q.off+=dt; else q.off=0; if(q.off>0.10) q.on=false; }
  const tg=q.on?q.sd*(0.80+0.20*h1(n,53))*(1-0.75*q.b):0, m=dt*(Math.abs(tg)>Math.abs(q.x)&&tg*q.x>=0?2.8:2.6); q.x+=clamp(tg-q.x,-m,m); }
  r.dab=q.x; r.dabH=(r.dabH||0)+((q.on?0.35:0)-(r.dabH||0))*Math.min(1,dt*6); r.gFt=null;
  if(q.on){ r.dOn=1; r.dSide=q.sd; r.dT=Math.max(0.5,q.t); r.dX=0; r.dLow=0; } else { r.dOn=0; r.dX=al>0.2?sd:0; } }
