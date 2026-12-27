/* MOTOCROSS WAR 3D - AFTER THE FALL (the CEO, 2026-12-26: "I just saw one of the rider crash. And then they cut back to him later, and he's just standing there looking at the crowd. What would happen in real life?"). View only, pure numbers: no THREE, no DOM.
   A rider whose race is over has a story of his own, a function of the race's time alone: every cut back to him, a second screen and a replay see the same moment of it. Three stories, by how hard it was, who he is and a stable number:
     push  he goes to his bike, picks it up, and he and a marshal get it off the track; he lays it down behind the edge, and then it comes out: bent over with his hands on his knees, a hand thrown down, a kick at the dirt, both hands on the helmet; in the end he sits
           down beside it and watches the others go by;
     hurt  he walks off bent, holding what hurts, sits down behind the edge; a medic crouches beside him; a marshal takes the bike away;
     down  he stays down, tries to get up once and gives it up; two medics kneel by him; after half a minute he gets up and walks off between them. Never graphic: nobody is carried.
   The body is r3d-getup.js's (contacts: boots that stay where they are set down, hands that hold what they hold); the people who come are figures of r3d-crew.js (aids): their poses are written here.
   makeStory(P, CR, env) once, when he lies still; sampleStory(St, t, m) every frame -> the same object as r3d-crash.js sample(); menOf(St, t, put) -> who else is there. */
import {NJ,mixJ} from "./crashsim.js";
import {planWalk,walkAt,endStance,planLift,liftOf,liftAt,riseAt,STANCE,_C as C,_body as body} from "./r3d-getup.js";
const PI=Math.PI, D=PI/180, clamp=(x,a,b)=>x<a?a:x>b?b:x, sst=(a,b,x)=>{ const t=clamp((x-a)/((b-a)||1e-9),0,1); return t*t*(3-2*t); }, lerp=(a,b,t)=>a+(b-a)*t;
const angW=a=>{ a=(a+PI)%(2*PI); if(a<0) a+=2*PI; return a-PI; };

/* ---------------- how a man stands, bends, sits: 40 numbers in his own frame (ahead, up from the dirt, to the right; degrees), over two boots that stay where they are ----------------
   0..2 the hips; 3 their lean, 4 the chest's lean, 5 its turn, 6 the head's turn, 7 its nod; 8..10 / 11..13 the hands; 14..16 / 17..19 the elbows' ways; 20..22 / 23..25 the hands' ways; 26..28 / 29..31 the boots lifted off their place; 32, 33 their toes down; 34..36 / 37..39 the knees' ways */
const ST=[0,0.945,0, 2,5,0,0,10, 0.07,0.92,-0.275, 0.07,0.92,0.275, -0.92,-0.10,-0.30, -0.92,-0.10,0.30, 0.18,-0.98,0, 0.18,-0.98,0, 0,0,0, 0,0,0, 0,0, 1,0.02,-0.10, 1,0.02,0.10];
const pose=o=>{ const p=ST.slice(); if(o.hip) p.splice(0,3,...o.hip); if(o.ang) p.splice(3,5,...o.ang); if(o.L) p.splice(8,3,...o.L); if(o.R) p.splice(11,3,...o.R); if(o.both){ const [f,u,r]=o.both; p.splice(8,6,f,u,-r,f,u,r); } if(o.elb){ const [f,u,r]=o.elb; p.splice(14,6,f,u,-r,f,u,r); } if(o.eL) p.splice(14,3,...o.eL); if(o.eR) p.splice(17,3,...o.eR);
  if(o.way){ const [f,u,r]=o.way; p.splice(20,6,f,u,-r,f,u,r); } if(o.wL) p.splice(20,3,...o.wL); if(o.wR) p.splice(23,3,...o.wR); if(o.fL) p.splice(26,3,...o.fL); if(o.fR) p.splice(29,3,...o.fR); if(o.toe) p.splice(32,2,...o.toe); if(o.kn){ const [f,u,r]=o.kn; p.splice(34,6,f,u,-r,f,u,r); } return p; };
const KNEES=pose({hip:[-0.20,0.80,0],ang:[36,64,0,0,46],both:[0.15,0.545,0.17],elb:[-0.5,0.15,0.9],way:[0.35,-0.75,-0.25]}), KNEES2=pose({hip:[-0.19,0.82,0],ang:[33,55,6,-14,22],both:[0.15,0.55,0.17],elb:[-0.5,0.15,0.9],way:[0.35,-0.75,-0.25]}),
  HIPS=pose({ang:[1,4,8,-20,14],both:[0.03,1.01,0.195],elb:[-0.45,0.05,1],way:[0.35,-0.45,-0.8]}), HIPS2=pose({ang:[3,12,-12,24,30],both:[0.03,1.00,0.195],elb:[-0.45,0.05,1],way:[0.35,-0.45,-0.8]}),
  HEAD=pose({ang:[-2,2,0,0,24],both:[0.05,1.71,0.165],elb:[0.55,0.10,0.9],way:[-0.25,0.35,-0.9]}), HEAD2=pose({hip:[-0.05,0.93,0],ang:[8,24,-8,10,38],both:[0.23,1.62,0.155],elb:[0.45,-0.1,0.9],way:[-0.2,0.35,-0.9]}),
  GOG=pose({ang:[1,8,-6,0,14],R:[0.225,1.60,0.075],eR:[0.35,-0.45,0.85],wR:[-0.35,0.35,-0.85]}), GOG2=pose({ang:[-1,2,-6,0,2],R:[0.155,1.77,0.07],eR:[0.45,-0.15,0.9],wR:[-0.6,0.4,-0.6]}),
  UP=pose({hip:[0,0.94,0],ang:[0,-4,22,-10,6],R:[-0.05,1.76,0.42],eR:[-0.3,-0.3,0.9],wR:[-0.2,0.9,0.2]}), DOWN=pose({hip:[-0.05,0.90,0],ang:[10,30,-22,14,34],R:[0.42,0.80,0.24],eR:[-0.6,0.1,0.7],wR:[0.5,-0.8,0]}),
  KB=pose({hip:[-0.03,0.925,-0.05],ang:[2,10,-12,8,28],both:[0.0,0.95,0.36],fR:[-0.30,0.17,0],toe:[0,42]}), KF=pose({hip:[-0.05,0.915,-0.05],ang:[-3,14,14,-6,32],L:[0.22,0.98,-0.34],R:[-0.18,0.98,0.38],fR:[0.44,0.13,0],toe:[0,-14]}),
  LOW=pose({hip:[-0.36,0.48,0],ang:[30,46,10,-8,20],L:[0.10,0.60,-0.20],R:[-0.50,0.11,0.30],eR:[-0.9,0.2,0.4],wR:[-0.2,-0.95,0.2],kn:[1,0.3,0.22]}),
  SIT=pose({hip:[-0.55,0.155,0],ang:[-12,26,0,0,30],both:[-0.10,0.475,0.12],elb:[-0.15,-0.55,0.8],way:[0.65,-0.7,-0.25],kn:[0.7,0.7,0.30]}), SIT2=pose({hip:[-0.55,0.155,0],ang:[-6,40,0,0,52],both:[-0.02,0.70,0.10],elb:[0.3,-0.75,0.7],way:[-0.1,0.8,-0.3],kn:[0.7,0.7,0.30]}),
  SIT3=pose({hip:[-0.56,0.155,0],ang:[-24,-14,10,-24,2],L:[-0.14,0.48,-0.14],R:[-0.80,0.09,0.34],eL:[-0.15,-0.55,-0.8],eR:[-0.7,0.3,0.6],wL:[0.65,-0.7,0.25],wR:[-0.4,-0.9,0.2],kn:[0.7,0.7,0.30]});
const SQUAT=pose({hip:[-0.25,0.37,0],ang:[24,40,0,0,20],both:[0.30,0.44,0.07],elb:[-0.1,-0.35,0.9],way:[0.6,-0.75,-0.2],fL:[-0.02,0.05,0],fR:[-0.02,0.05,0],toe:[24,24],kn:[1,0.25,0.42]}), SQUAT2=pose({hip:[-0.25,0.37,0],ang:[22,34,8,-12,38],both:[0.24,0.46,0.10],elb:[-0.1,-0.35,0.9],way:[0.5,-0.8,-0.2],fL:[-0.02,0.05,0],fR:[-0.02,0.05,0],toe:[24,24],kn:[1,0.25,0.42]}),
  SITB=pose({hip:[-0.57,0.155,0],ang:[-40,-52,0,0,-30],L:[-1.02,0.10,-0.30],R:[-1.02,0.10,0.30],elb:[-0.6,0.1,0.8],way:[-0.3,-0.9,0.1],kn:[0.7,0.7,0.30]}), FLAT=pose({hip:[-0.60,0.13,0],ang:[-82,-86,0,0,-78],both:[-1.24,0.27,0.17],elb:[0.25,0.55,0.8],way:[-0.7,0.2,-0.7],kn:[0.7,0.7,0.25]}), SIT4=pose({hip:[-0.54,0.155,0],ang:[-4,34,0,12,36],both:[-0.02,0.34,0.05],elb:[-0.3,-0.4,0.9],way:[0.3,-0.5,-0.8],kn:[0.7,0.7,0.12]});
/* he holds the arm that hurts (s: -1 left, +1 right): standing and sitting */
const holdP=(b,s)=>{ const p=b.slice(), sit=b[1]<0.4, y=sit?0.60:1.14, f=sit?-0.36:0.05, a=s>0?11:8, c=s>0?8:11; p[a]=f+0.17; p[a+1]=y-0.10; p[a+2]=s*0.10; p[c]=f+0.17; p[c+1]=y+0.05; p[c+2]=s*0.17; const e=s>0?17:14, g=s>0?14:17; p[e]=-0.5; p[e+1]=-0.75; p[e+2]=s*0.45; p[g]=0.15; p[g+1]=-0.5; p[g+2]=-s*0.85; const w=s>0?23:20, v=s>0?20:23; p[w]=0.6; p[w+1]=0.1; p[w+2]=-s*0.75; p[v]=0.2; p[v+1]=0.1; p[v+2]=s*0.95; p[4]+=sit?6:14; p[7]+=8; return p; };
/* he crouches on one knee over something (the medics do it their own way) */
const _p=new Float64Array(40);
function stanceAt(Q,F,K,t,J){   /* F = {x, z, h, f: [[x, y, z, heading], ...]}, K = [[from when, a pose, how long he takes to it], ...] */
  let i=0; while(i<K.length-1&&t>=K[i+1][0]) i++; const a=i>0?K[i-1][1]:K[0][1], b=K[i][1], w=i>0?sst(K[i][0],K[i][0]+K[i][2],t):1; for(let k=0;k<40;k++) _p[k]=a[k]+(b[k]-a[k])*w;
  const p=_p, c=Math.cos(F.h), s=Math.sin(F.h), g=Q.world.gy(F.x,F.z), X=(f,r)=>F.x+f*c-r*s, Z=(f,r)=>F.z+f*s+r*c, br=Math.sin(t*F.br+F.ph)*(1.2+2.6*Math.exp(-Math.max(0,t-F.t0)/16)), y=clamp(Math.sin(t*0.31+F.ph)+0.6*Math.sin(t*0.73+2.1*F.ph),-1,1);
  C[0]=X(p[0],p[2]+0.012*Math.sin(t*0.9+F.ph)); C[1]=g+p[1]; C[2]=Z(p[0],p[2]+0.012*Math.sin(t*0.9+F.ph)); C[3]=F.h+p[5]*0.4*D; C[4]=p[3]*D; C[5]=0; C[6]=F.h+p[5]*D; C[7]=(p[4]-br)*D; C[8]=0; C[9]=F.h+(p[6]+F.lk*y)*D; C[10]=(p[7]-0.5*br)*D; C[11]=0;
  for(let q=0;q<2;q++){ const h=8+q*3, e=14+q*3, w2=20+q*3, o=12+q*3; const up=p[1]>0.4?p[h+1]:p[h+1]; C[o]=X(p[h],p[h+2]); C[o+1]=g+up+(p[h+1]>0.7&&p[1]>0.7?0.006*br:0); C[o+2]=Z(p[h],p[h+2]); const d=(k,j)=>{ C[k]=p[j]*c-p[j+2]*s; C[k+1]=p[j+1]; C[k+2]=p[j]*s+p[j+2]*c; }; d(18+q*3,e); d(24+q*3,w2); d(36+q*3,34+q*3);
    const f=F.f[q], u=26+q*3; C[30+q*3]=f[0]+p[u]*c-p[u+2]*s; C[31+q*3]=f[1]+p[u+1]; C[32+q*3]=f[2]+p[u]*s+p[u+2]*c; C[42+q*2]=f[3]; C[43+q*2]=p[32+q]*D; }
  body(Q,J,t); return J; }

/* ---------------- the bike on its wheels, and as it is laid down: its matrix from a place, a heading and a lean ---------------- */
const _q=new Float64Array(4);
function bikeSet(St,x,z,h,roll,m,b,lie){ const gy=St.gy, c=Math.cos(h), s=Math.sin(h), g0=gy(x,z), a=gy(x+0.74*c,z+0.74*s), e=gy(x-0.74*c,z-0.74*s), gf=(a-e)/1.48, gr=(gy(x-0.5*s,z+0.5*c)-gy(x+0.5*s,z-0.5*c)), p=Math.atan(gf); St.CR.turnYZX(_q,0,roll+Math.atan(gr)*Math.min(1,Math.abs(roll)*0.7),-h,p); let y=(a+e)/2; const X=_q[0], Y=_q[1], Z=_q[2], W=_q[3];
  if(Math.abs(roll)>0.02||lie){ let t=-1e9; const N=St.CR.DOWN; for(let i=0;i<N.length;i++){ const d=N[i], tx=2*(Y*d[2]-Z*d[1]), ty=2*(Z*d[0]-X*d[2]), tz=2*(X*d[1]-Y*d[0]), rx=d[0]+W*tx+Y*tz-Z*ty, ry=d[1]+W*ty+Z*tx-X*tz, rz=d[2]+W*tz+X*ty-Y*tx, q=g0+gf*(rx*c+rz*s)+gr*(-rx*s+rz*c)+d[3]-ry; if(q>t) t=q; } y=lerp(y,t,sst(0,0.25,Math.abs(roll))); }   /* (its lowest corner on the dirt, taken as a plane there) */
  m[0]=1-2*(Y*Y+Z*Z); m[1]=2*(X*Y+W*Z); m[2]=2*(X*Z-W*Y); m[3]=0; m[4]=2*(X*Y-W*Z); m[5]=1-2*(X*X+Z*Z); m[6]=2*(Y*Z+W*X); m[7]=0; m[8]=2*(X*Z+W*Y); m[9]=2*(Y*Z-W*X); m[10]=1-2*(X*X+Y*Y); m[11]=0; m[12]=x; m[13]=y; m[14]=z; m[15]=1; if(b){ b.gy=g0; b.th=h; b.roll=roll; } return m; }
/* the way it is pushed: a gentle curve from where it stands to where it is laid down */
function curve(x0,z0,h0,x1,z1,h1){ const d=Math.hypot(x1-x0,z1-z0), k=d*1.05, a=[Math.cos(h0)*k,Math.sin(h0)*k], b=[Math.cos(h1)*k,Math.sin(h1)*k], P=[], S=[0]; for(let i=0;i<=30;i++){ const t=i/30, t2=t*t, t3=t2*t, q0=2*t3-3*t2+1, q1=t3-2*t2+t, q2=-2*t3+3*t2, q3=t3-t2; P.push([q0*x0+q1*a[0]+q2*x1+q3*b[0],q0*z0+q1*a[1]+q2*z1+q3*b[1]]); if(i) S.push(S[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1])); }
  const H=P.map((p,i)=>i===0?h0:i===30?h1:Math.atan2(P[i+1][1]-P[i-1][1],P[i+1][0]-P[i-1][0])); return {P,S,H,len:S[30]}; }
const _c=[0,0,0];
function onCurve(K,s){ let i=1; while(i<30&&s>K.S[i]) i++; const u=clamp((s-K.S[i-1])/((K.S[i]-K.S[i-1])||1e-6),0,1); _c[0]=lerp(K.P[i-1][0],K.P[i][0],u); _c[1]=lerp(K.P[i-1][1],K.P[i][1],u); _c[2]=K.H[i-1]+angW(K.H[i]-K.H[i-1])*u; return _c; }
const trap=(u,a)=>{ u=clamp(u,0,1); const v=1/(1-a); return u<a?v*u*u/(2*a):u>1-a?1-v*(1-u)*(1-u)/(2*a):v*(u-a/2); };

/* ---------------- where to: a place behind the edge of the lane for the bike (and one for him), out of every other lane, on ground a man can stand on, not through a block ---------------- */
const _o={px:0,py:0,pz:0,th:0}, _n={px:0,py:0,pz:0,th:0};
function place(E,x0,z0,o){ let best=null; const st=E.map(x0,z0,_o), sx=st.px, sz=st.pz, sy=E.gy(sx,sz);
  for(const sd of [1,-1]) for(const off of o.off) for(const ds of o.ds){ const la=sd*(E.hw+off)-E.lat0, c0=Math.abs(la-z0)+0.25*Math.abs(ds-o.d0)+0.3*off; if(best&&c0>=best.c||o.side&&sd!==o.side) continue; const q=E.map(x0+ds,la,_n), x=q.px, z=q.pz, th=q.th; if(E.free(x,z)>-Math.min(1.25,off-0.05)) continue; if(o.not&&Math.hypot(x-o.not[0],z-o.not[1])<o.notR) continue;
    let bad=0, hy=sy, sl=0; const n=Math.max(4,Math.ceil(Math.hypot(x-sx,z-sz)/0.5)), y1=E.gy(x,z); for(let k=1;k<=n;k++){ const u=k/n, X=lerp(sx,x,u), Z=lerp(sz,z,u), y=E.gy(X,Z); sl=Math.max(sl,Math.abs(y-hy)/(Math.hypot(x-sx,z-sz)/n)); hy=y; if(E.near(X,Z,0.55)) bad++; } if(sl>0.95&&!o.any) continue; const tilt=Math.max(Math.abs(E.gy(x+0.6,z)-y1),Math.abs(E.gy(x,z+0.6)-y1),Math.abs(E.gy(x-0.6,z)-y1),Math.abs(E.gy(x,z-0.6)-y1)); if(tilt>0.42) continue;
    const c=c0+0.9*Math.min(3,bad)+(E.near(x,z,1.0)?1.5:0)+4*tilt+2.5*Math.max(0,sl-0.4)+(E.folk(x,z)?3:0); if(!best||c<best.c) best={c,x,z,th,sd,dd:x0+ds,la,y:y1}; }
  return best; }

/* ---------------- the story ---------------- */
export function makeStory(P,CR,E){ const g=storySteps(P,CR,E); let r; do r=g.next(); while(!r.done); return r.value; }
/* the same in steps, one a picture (the planning takes a few hundredths of a second on a small box): the first gives the story with its way up (St.L), the last one says that the rest is there (St.done), or null: no place for him, he walks off as he always did */
export function* storySteps(P,CR,E){
  const h=E.h, sev=P.sev, x=0.30*sev+0.70*h("kind")+({tip:-0.15,lowside:-0.08,highside:0.04,case:0.05,slam:0.05}[P.ck]||0), inj=E.inj&&E.inj.out?E.inj.sev|0:0, kind=E.force||(inj>=3||x>0.80?"down":x>0.56||inj>=2?"hurt":"push"), St={P,CR,E,kind,hurt:inj>=3,gy:E.gy,seg:[],men:[],room:[],bk:null,t0:0,b7:{},Jb:new Float64Array(NJ)}, Wd={gy:E.gy}, agg=E.agg||5;
  const Qn=()=>({world:Wd,G:null,W:null}), stance=(x,z,hd)=>({x,z,h:hd,f:[-1,1].map(s=>{ const X=x-Math.sin(hd)*0.125*s, Z=z+Math.cos(hd)*0.125*s; return [X,E.gy(X,Z)+0.09,Z,hd+0.09*s]; }),br:2.2+0.5*h("br"),ph:6*h("ph"),lk:16+14*h("lk"),t0:0}), gOf=F=>({st:[F.x,F.z,F.h],feet:F.f.map(f=>[f[0],f[1],f[2]]),fh:F.f.map(f=>f[3]),fe:F.f.map(f=>f[3])}), endOf=F=>({f:F.f.map(f=>[f[0],f[2]]),h:F.h});
  const add=(t0,t1,run)=>{ St.seg.push({t0,t1,run}); return t1; };
  const lastFeet=W=>[0,1].map(f=>{ const s=W.sw.filter(q=>q[0]===f).pop(); return [s[1],s[2],s[3],s[4]]; });
  const walkTo=(F0,F1,t0,sp,o)=>{ const Q=Qn(); Q.G=gOf(F0); const d=Math.hypot(F1.x-F0.x,F1.z-F0.z), T=Math.max(1.1,d/sp+0.7); planWalk(Q,[[F0.x,F0.z],...(o.via||[]),[F1.x,F1.z]],endOf(F1),{t0,t1:t0+T,step:o.step||0.6,jog:o.jog||0,bend:o.bend||0,b0:0.35,hurt:o.hurt||{arm:0,leg:0},mod:o.mod||null}); return add(t0,t0+T,(t,J)=>walkAt(Q,t,J,false)); };
  const poses=(F,t0,K)=>{ const Q=Qn(); F.t0=t0; const t1=K.t1; return add(t0,t1,(t,J)=>stanceAt(Q,F,K,t,J)); };
  /* what he does then: a chain of [pose, how long he takes to it, how long he stays in it] from t0 on; it ends upright */
  const chain=(F,t0,list)=>{ const K=[[t0-1,ST,0.1]]; let t=t0; for(const [p,a,b] of list){ K.push([t,p,a]); t+=a+b; } K.t1=t; poses(F,t0,K); return t; };
  const face=(x,z,dd)=>{ const q=E.map(dd,-E.lat0,_n); return Math.atan2(q.pz-z,q.px-x); };   /* (towards the middle of the lane) */
  St.agg=agg; St.tGone=1e9; const lay=(x,z,hd,t0,man)=>{ /* the bike is laid on its left side, where he stands: the lift the other way round */ const tv=t0+1.9, R=-1.32, bm=(t,m)=>bikeSet(St,x,z,hd,R*(1-liftOf(clamp((t-t0)/1.9,0,1))),m,null,1); St.layB={x,z,h:hd,t0,t1:tv,R}; if(!man) return null; const Q=Qn(), m=new Float64Array(16), zl=CR.zlOf(R), end=endStance(Q,bm,t0,zl); Q.away=0;
    const cx=(end.f[0][0]+end.f[1][0])/2, cz=(end.f[0][1]+end.f[1][1])/2, F=stance(cx,cz,end.h); F.f=end.f.map((f,i)=>[f[0],E.gy(f[0],f[1])+0.09,f[1],end.h+(i?0.09:-0.09)]); Q.G=gOf(F); planWalk(Q,[[cx,cz],[cx+0.01,cz]],end,{t0:t0-3,t1:t0-2,step:0.5,jog:0,hurt:{arm:0,leg:0}}); planLift(Q,bm,t0,tv,zl); const lf=lastFeet(Q.W); return {Q,F,feet:lf,t0,tv}; };
  /* the bike's way off: from where it stands at t0 (a matrix) to its place */
  const pushB=(m0,t0,G)=>{ const x0=m0[12], z0=m0[14], h0=Math.atan2(m0[2],m0[0]), h1=G.th+G.sd*(G.hd||1.0), K=curve(x0,z0,h0,G.x,G.z,h1), T=K.len/0.92+0.9; St.push={K,t0,t1:t0+T}; return St.push; };
  if(kind==="push"){ St.L=CR.layout(P,P.rest+8.6+3*sev,false); St.tA=St.L.t4; } else { const L0=CR.layout(P,1e9,true), L=St.L=Object.assign({},L0); if(kind==="down"){ L.t1=P.rest+(inj>=3?44+8*(inj-3)+18*h("tu"):20+14*h("tu")); L.t2=L.t1+3.3+(P.rx||0); L.t3=L.w1=L.t2+99; } St.tA=L.t2; }
  yield St;
  const spotB=place(E,P.slideEnd,P.latEnd,{off:[1.9,2.3,2.8,1.6],ds:[2.2,3.2,4.4,6,1.4],d0:2.6})||place(E,P.slideEnd,P.latEnd,{off:[1.7,2.4],ds:[3,8,12,-4],d0:3,any:1});
  if(!spotB) return null;   /* (nowhere to go: the old way) */
  yield St;
  const spotR=(b,dd)=>place(E,dd,b.la,{off:[1.9,2.4,3.0,1.6],ds:[2.6,3.4,-2.6,4.4,-3.6],d0:2.6,not:[b.x,b.z],notR:1.9,side:b.sd})||null;
  const m=new Float64Array(16);
  /* the marshals and medics come along the shoulder, from down the track */
  const gate=(G,far,sg)=>{ const a=[]; for(let k=2.5;k<=far;k+=2.5){ const q=E.map(G.dd+k*sg,E.out?G.sd*(E.hw+0.78)-E.lat0:G.la,_n);   /* (outdoors along the inside of the fence) */ if(E.free(q.px,q.pz)>-0.7) break; if(Math.abs(E.gy(q.px,q.pz)-(a.length?a[a.length-1][2]:G.y))>1.2) break; a.push([q.px,q.pz,E.gy(q.px,q.pz)]); } return a.reverse(); };
  const man=(col,k)=>{ const M={col,ph:h("m"+k)*6,w:[]}; St.men.push(M); return M; }, come=(M,G,t1,sg)=>{ let a=gate(G,15,sg); const b=gate(G,15,-sg); if(b.length>a.length+1) a=b; let L=0; const q=[...a,[G.x,G.z]]; for(let i=1;i<q.length;i++) L+=Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]); let t=t1-L/4.3; q.forEach((p,i)=>{ if(i) t+=Math.hypot(p[0]-q[i-1][0],p[1]-q[i-1][1])/4.3; M.w.push({t:t,x:p[0],z:p[1]}); }); };
  const at=(M,t,x,z,act,lx,lz,till)=>{ M.w.push({t,x,z,act,lx,lz,till:till||t}); }, go=(M,x,z,v)=>{ const w=M.w[M.w.length-1]; return (w.till||w.t)+Math.hypot(x-w.x,z-w.z)/(v||1.5)+0.15; };
  const sideOf=(x,z,hd,f,r)=>[x+Math.cos(hd)*f-Math.sin(hd)*r,z+Math.sin(hd)*f+Math.cos(hd)*r];
  /* where a marshal stands with his flag: behind the bike, not on a block */
  const stand=(hd,L)=>{ let b=null; for(const [f,r] of L){ const q=sideOf(spotB.x,spotB.z,hd,f,r), c=(E.near(q[0],q[1],0.45)?2:0)+(E.free(q[0],q[1])>-1.1?1.5:0)+(Math.abs(E.gy(q[0],q[1])-spotB.y)>0.5?2:0); if(!b||c<b[2]-1e-6) b=[q[0],q[1],c]; } return b; };
  /* sits down and watches: until the marshals clear the place */
  const walkOff=(F,G,t,Ms)=>{ /* after a minute he has seen enough: he gets up and goes, behind the edge, with whoever is with him; out of the picture then */ let a=gate(G,17,1), b=gate(G,17,-1); const sg=b.length>a.length?-1:1; if(sg<0) a=b; if(a.length<2){ St.tGone=Math.min(St.tGone,t+12); return [F,t]; } a=a.slice().reverse(); const q=a[a.length-1], F2=stance(q[0],q[1],face(q[0],q[1],G.dd+sg*2.5*a.length)); const t1=walkTo(F,F2,t,1.15,{bend:12*D,step:0.6,via:a.slice(0,-1).map(p=>[p[0],p[1]])});
    for(const M of Ms||[]){ const w=M.w[M.w.length-1]; w.till=t+0.8; let x=w.x, z=w.z, tt=t+0.8; a.forEach((p,i)=>{ const h2=Math.atan2(p[1]-z,p[0]-x), X=p[0]-Math.cos(h2)*0.9, Z=p[1]-Math.sin(h2)*0.9; tt=Math.max(tt+Math.hypot(X-x,Z-z)/1.6,t+(t1-t)*(i+1)/a.length+0.2); M.w.push({t:tt,x:X,z:Z}); x=X; z=Z; }); const e=M.w[M.w.length-1]; e.act="stand"; e.lx=F2.x; e.lz=F2.z; e.till=1e9; } St.tGone=Math.min(St.tGone,t1-3); return [F2,t1]; };
  const rest1=function*(F,t,hold,G,Ms){ St.Fr=F; const tl=Math.max(t+16,58+34*h("lv")), ty=hold?0:h("rest"), H=p=>hold?holdP(p,hold):p; St.tGone=1e9; let i=0; const u=()=>h("s"+(++i));
    if(ty<0.55){ const L=[[LOW,0.8,0.05],[H(SIT),0.75,3+3*u()]], K=hold?[H(SIT),H(SIT),SIT2]:ty<0.18?[SITB,FLAT,SITB,SIT4]:ty<0.36?[SIT,SIT2,SIT3]:[SIT4,SIT2,SIT,SIT3]; let s=t+1.6+L[1][2], k=0; if(!hold&&ty>=0.18&&ty<0.36) L[1][0]=SIT2; while(s<tl){ const p=K[(k+(u()*2|0))%K.length], d=3.5+5*u(); L.push([p,p===FLAT||p===SITB?1.3:1.0,d]); s+=d+1.1; k++; } if(L[L.length-1][0]===FLAT) L.push([SITB,1.2,0.3]); L.push([H(SIT),0.9,0.3],[LOW,0.7,0.05],[ST,0.75,0.15]); t=chain(F,t,L); }
    else if(ty<0.78){ const L=[[SQUAT,0.9,4+3*u()]]; let s=t+6; while(s<tl){ const p=[SQUAT2,SQUAT,KNEES,SQUAT][(u()*4)|0], d=3+4*u(); L.push([p,0.8,d]); s+=d+0.8; } L.push([ST,0.8,0.15]); t=chain(F,t,L); }
    else { /* he cannot sit still: a few steps up and down behind the edge */ let F2=null; for(const k of [2.6,-2.6,2.0,-2.0]){ const q=E.map(G.dd+k,G.la,_n), X=q.px, Z=q.pz; if(E.free(X,Z)>-1.2||Math.abs(E.gy(X,Z)-G.y)>0.5||E.near(X,Z,0.5)||Math.hypot(X-spotB.x,Z-spotB.z)<1.7) continue; F2=stance(X,Z,face(X,Z,G.dd+k)); St.room.push([X,Z,1.6]); break; } let A=F, home=true;
      while(t<tl){ const p=[HIPS,KNEES,HEAD2,HIPS2,KNEES2][(u()*5)|0]; t=chain(A,t,[[p,0.7,2.2+3*u()],...(u()<0.3?[[UP,0.3,0.06],[DOWN,0.2,0.5]]:[]),[ST,0.55,0.1]]); if(F2){ const B=home?F2:F, n=stance(B.x,B.z,B.h); t=walkTo(A,n,t,1.05,{bend:9*D,step:0.55}); A=n; home=!home; } yield St; } F=A; }
    yield St; if(E.out) St.tGone=t; else [F,t]=walkOff(F,G,t,Ms); yield St; const L=[]; for(let q=0;q<16;q++) L.push([[HIPS,KNEES2,HIPS2,ST][(u()*4)|0],0.8,4+5*u()]); chain(F,t,L); };
  const rest0=(F,t,hold)=>{ const H=p=>hold?holdP(p,hold):p, L=[[LOW,0.8,0.05],[H(SIT),0.75,3+3*h("s0")]]; for(let i=0;i<22;i++){ const u=h("s"+i), k=hold?[H(SIT),H(SIT),SIT2]:[SIT,SIT2,SIT3]; L.push([k[(u*3)|0],1.0,4+6*h("q"+i)]); } chain(F,t,L); };
  /* ---- a marshal (two for the harder ones) deals with the bike by himself: he lifts it, pushes it off, lays it down ---- */
  const crewBike=(tA)=>{ CR.bikeMat(P,CR.bikeState(P,{end:0,t3:1e8,t4:1e8+1},P.B.rest+1,St.b7),P.B.rest+1,m); const bx=m[12], bz=m[14]; const M=man("m",1); come(M,spotB,tA,1); St.lift={t3:tA+1.4,t4:tA+3.6}; const L2=St.L2={end:0,t3:St.lift.t3,t4:St.lift.t4}; CR.bikeMat(P,CR.bikeState(P,L2,L2.t4,St.b7),L2.t4,m); const hd=Math.atan2(m[2],m[0]), s1=sideOf(bx,bz,hd,-0.15,-0.80); at(M,go(M,s1[0],s1[1],3.6),s1[0],s1[1],"lift",bx,bz,L2.t4+0.3);
    const B=pushB(m,L2.t4+0.5,spotB), e=onCurve(B.K,B.K.len), hE=e[2]; M.with={t0:B.t0,t1:B.t1,f:-0.22,r:-0.62,act:"bars"}; const s2=sideOf(spotB.x,spotB.z,hE,-0.22,-0.62); lay(spotB.x,spotB.z,hE,B.t1+0.3,false); at(M,B.t1,s2[0],s2[1],"lift",spotB.x,spotB.z,B.t1+2.4); const s3=stand(hE,[[1.3,-1.7],[-1.6,-1.6],[1.7,1.3],[-1.6,1.4],[2.3,-0.6],[-2.3,-0.4]]); at(M,go(M,s3[0],s3[1]),s3[0],s3[1],"flag",0,0,1e9); M.end={dd:spotB.dd}; return M; };
  if(kind==="push"){
    const L=St.L; CR.sample(P,L,L.t4-1e-3,m); if(!P.W) return null; CR.bikeMat(P,CR.bikeState(P,L,L.t4,St.b7),L.t4,m); const feet=lastFeet(P.W), F0=stance((feet[0][0]+feet[1][0])/2,(feet[0][2]+feet[1][2])/2,(feet[0][3]+feet[1][3])/2); F0.f=feet;
    const B=pushB(m,L.t4+0.35,spotB), K=B.K, e=onCurve(K,K.len), hE=e[2], Y=lay(spotB.x,spotB.z,hE,B.t1+0.25,true), F1=stance((Y.feet[0][0]+Y.feet[1][0])/2,(Y.feet[0][2]+Y.feet[1][2])/2,(Y.feet[0][3]+Y.feet[1][3])/2); F1.f=Y.feet;
    /* he pushes it: his way beside it, both hands on it */
    { const Q=Qn(), pts=[[F0.x,F0.z]], GR=P.gripL||[0.22,1.22,-0.36], mb=new Float64Array(16); Q.G=gOf(F0); for(let i=4;i<=26;i+=2){ const c=onCurve(K,K.len*i/30), s=sideOf(c[0],c[1],c[2],-0.16,-0.60); pts.push(s); } pts.push([F1.x,F1.z]);
      planWalk(Q,pts,endOf(F1),{t0:L.t4+0.1,t1:B.t1+0.1,step:0.52,jog:0,bend:0,hurt:{arm:0,leg:0},mod:(C,t,x,z,hd,g)=>{ bikeOf(St,t,mb); const w=1; C[4]+=9*D; C[7]+=17*D; C[10]+=8*D; const c=Math.cos(hd), s=Math.sin(hd); C[0]-=c*0.05; C[2]-=s*0.05; for(let q=0;q<2;q++){ const p=q?[-0.30,0.975,-0.07]:GR, k=12+q*3; C[k]=mb[0]*p[0]+mb[4]*p[1]+mb[8]*p[2]+mb[12]; C[k+1]=mb[1]*p[0]+mb[5]*p[1]+mb[9]*p[2]+mb[13]+0.03; C[k+2]=mb[2]*p[0]+mb[6]*p[1]+mb[10]*p[2]+mb[14]; const e=18+q*3, sg=q?1:-1; C[e]=-0.45*c-s*sg*0.6; C[e+1]=0.25; C[e+2]=-0.45*s+c*sg*0.6; } }});
      add(L.t4,Y.t0,(t,J)=>walkAt(Q,t,J,false)); }
    yield St;
    add(Y.t0,Y.tv+0.15,(t,J)=>{ const tq=clamp(Y.t0+Y.tv-t,Y.t0,Y.tv); return liftAt(Y.Q,tq,bikeOf(St,t,mL),J); }); const mL=new Float64Array(16);
    /* then it comes out: what he does by his nature */
    let F=Y.F, t=Y.tv+0.15; const n=(h("n")*4)|0, wild=agg+3*(h("wild")-0.5)>5.4;
    const KN=[[KNEES,0.7,2.2+2*h("k")],[KNEES2,0.8,1.5],[KNEES,0.6,1+2*h("k2")]], TH=[[UP,0.30,0.06],[DOWN,0.20,0.5],[HIPS2,0.55,1.2]], HD=[[HEAD,0.55,1.4+h("hd")],[HEAD2,0.6,1.5]], GO=[[GOG,0.45,0.25],[GOG2,0.4,0.25]], KI=[[KB,0.35,0.05],[KF,0.18,0.25],[HIPS2,0.55,1.4]];
    const re=wild?(n===0?[...TH,...KI,...HD]:n===1?[...HD,...TH]:n===2?[...KI,...KN]:[...TH,...KN]):(n===0?[...KN,...GO]:n===1?[...HD,...KN]:n===2?[...GO,[HIPS2,0.5,2.2],...KN]:[...KN,...HD]); re.push([ST,0.5,0.1]);
    /* first two or three steps away from it, round to the track */
    const G=spotR(spotB,spotB.dd); if(G){ const f2=stance(G.x,G.z,face(G.x,G.z,G.dd)); t=chain(F,t,[...re.slice(0,wild?3:1),[ST,0.45,0.05]]); t=walkTo(F,f2,t,1.15,{bend:10*D}); F=f2; t=chain(F,t,[...re.slice(wild?3:1)]); } else t=chain(F,t,re);
    yield St; yield* rest1(F,t,0,G||spotB); yield St;
    St.look=L.t4-0.3;
    /* a marshal helps: at the tail while it is pushed */
    { const M=man("m",1); come(M,spotB,Math.max(P.rest+2.6,L.t3-0.6),1); const hd=B.K.H[0], a=sideOf(m[12],m[14],hd,-1.35,0.25); at(M,Math.max(go(M,a[0],a[1],3.4),0),a[0],a[1],"ready",m[12],m[14],0); const w=M.w[M.w.length-1]; if(w.t<B.t0+1.2){ w.till=Math.max(w.t,B.t0); M.with={t0:Math.max(w.t,B.t0),t1:B.t1,f:-1.30,r:0.12,act:"push"}; const s2=sideOf(spotB.x,spotB.z,hE,-1.30,0.12); at(M,B.t1,s2[0],s2[1],"ready",spotB.x,spotB.z,B.t1+1.8); } const s3=stand(hE,[[-1.5,1.4],[1.6,1.4],[-2.2,-0.3],[2.3,0.6],[-1.8,2.4]]); at(M,go(M,s3[0],s3[1]),s3[0],s3[1],"flag",0,0,1e9); M.end={dd:spotB.dd}; }
  } else {
    const L=St.L, hurt={arm:sev>0.45||h("arm")<0.5?P.hurt.arm:0,leg:h("leg")<0.5?P.hurt.leg:0}, G0=P.G, F0={x:G0.st[0],z:G0.st[1],h:G0.st[2],f:G0.feet.map((f,i)=>[f[0],f[1],f[2],G0.fh[i]]),br:2.4,ph:1,lk:18,t0:0};
    const G=place(E,P.rdd,P.rll,{off:[1.9,2.4,3.0,1.6],ds:[1.0,2.4,3.6,-1.2,5.2],d0:1.2,not:[spotB.x,spotB.z],notR:2.6})||place(E,P.rdd,P.rll,{off:[1.7,2.4],ds:[3,7,12,-5],d0:3,any:1,not:[spotB.x,spotB.z],notR:2.0}); if(!G) return null;
    yield St; const F1=stance(G.x,G.z,face(G.x,G.z,G.dd)), sup=kind==="down"; let mod=null; const arm=sup?0:hurt.arm||(hurt.leg?0:1);
    if(sup) mod=(C,t,x,z,hd,g)=>{ const w=sst(L.t2,L.t2+0.8,t)*(1-sst(St.tR-0.9,St.tR,t)), c=Math.cos(hd), s=Math.sin(hd); C[7]+=10*D; C[10]+=16*D; for(let q=0;q<2;q++){ const sg=q?1:-1, k=12+q*3; C[k]=lerp(C[k],x+c*0.10-s*0.50*sg,w); C[k+1]=lerp(C[k+1],g+1.44,w); C[k+2]=lerp(C[k+2],z+s*0.10+c*0.50*sg,w); const e=18+q*3; C[e+1]=lerp(C[e+1],-0.6,w); } };
    let t=St.tR=L.t2+Math.max(1.1,Math.hypot(F1.x-F0.x,F1.z-F0.z)/(sup?0.75:1.0)+0.7); yield St; t=walkTo(F0,F1,L.t2,sup?0.75:1.0,{bend:(sup?6:15)*D,step:sup?0.42:0.5,hurt:sup?{arm:0,leg:hurt.leg||1}:{arm,leg:hurt.leg},mod});
    if(!sup) t=chain(F1,t,[[holdP(KNEES2,arm||1).map((v,i)=>i<8?lerp(KNEES2[i],ST[i],0.45):v),0.7,1.4+1.6*h("a")],[ST,0.6,0.1]]); yield St; const tS=t;
    /* the medics */
    const px=P.Jw[0], pz=P.Jw[2], cx=(P.Jw[0]+P.Jw[7])/2, cz=(P.Jw[2]+P.Jw[9])/2, ax=Math.atan2(P.Jw[9]-P.Jw[2],P.Jw[7]-P.Jw[0]);
    if(sup) for(let k=0;k<2;k++){ const M=man("d",3+k), sg=k?1:-1, tin=P.rest+4.6+1.5*k; come(M,G,tin,k?-1:1); const s=sideOf(cx,cz,ax,k?0.30:-0.05,0.78*sg); at(M,go(M,s[0],s[1],3.6),s[0],s[1],"kneel",cx,cz,L.t1+0.6); const a=sideOf(F0.x,F0.z,F0.h,0,0.62*sg); at(M,Math.max(go(M,a[0],a[1]),L.t2-0.7),a[0],a[1],"help",F0.x,F0.z,L.t2+0.1); M.esc={t0:L.t2+0.1,t1:t,r:0.60*sg}; const b=sideOf(F1.x,F1.z,F1.h,k?0.25:-0.1,0.72*sg); at(M,t,b[0],b[1],"help",F1.x,F1.z,t+0.5); at(M,t+0.9,b[0],b[1],k?"stand":"kneel",F1.x,F1.z,1e9); }
    else { const M=man("d",3), tin=Math.max(St.tR+1.2,P.rest+7); come(M,G,tin,-1); const b=sideOf(F1.x,F1.z,F1.h,0.10,arm>0?0.80:-0.80); at(M,go(M,b[0],b[1],2.4),b[0],b[1],"kneel",F1.x-0.4*Math.cos(F1.h),F1.z-0.4*Math.sin(F1.h),1e9); }
    yield St; crewBike(P.rest+(sup?6.5:3.4)+1.5*h("mb")); yield St; if(sup){ St.Fr=F1; rest0(F1,tS,0); St.tGone=tS+24; } else yield* rest1(F1,tS,arm,G,St.men.slice(0,1)); St.look=sup?P.rest+11.5:tS-1.2; }
  St.room.push([spotB.x,spotB.z,2.6]); for(const M of St.men) if(M.end){ const w=M.w[M.w.length-1]; St.room.push([w.x,w.z,1.2]); } if(St.Fr) St.room.push([St.Fr.x,St.Fr.z,1.9]);
  St.done=true; for(const M of St.men){ M.w.sort((a,b)=>a.t-b.t); } return St; }

/* the bike at t (from the moment it is somebody's): lifted by the marshal, pushed, laid down */
function bikeOf(St,t,m,b){ const B=St.push, Y=St.layB, P=St.P, CR=St.CR;
  if(!B||t<B.t0){ if(St.L2&&t>=St.L2.t3){ CR.bikeMat(P,CR.bikeState(P,St.L2,t,St.b7),t,m); return m; } if(St.kind==="push"&&t>=St.L.t4){ CR.bikeMat(P,CR.bikeState(P,St.L,St.L.t4,St.b7),t,m); return m; } CR.bikeMat(P,CR.bikeState(P,St.far||(St.far={end:1e9}),t,St.b7),t,m); return m; }
  if(t<Y.t0){ const c=onCurve(B.K,B.K.len*trap((t-B.t0)/(B.t1-B.t0),0.16)); return bikeSet(St,c[0],c[1],c[2],-0.05*sst(B.t0,B.t0+0.4,t)*(1-sst(B.t1-0.3,B.t1,t)),m,b); }
  if(t>=Y.t1&&St.bk){ for(let k=0;k<16;k++) m[k]=St.bk[k]; if(b){ b.gy=St.bk.gy; b.th=Y.h; b.roll=Y.R; } return m; }
  bikeSet(St,Y.x,Y.z,Y.h,Y.R*(1-liftOf(clamp(1-(t-Y.t0)/(Y.t1-Y.t0),0,1))),m,b||St.tb||(St.tb={}),1); if(t>=Y.t1){ St.bk=Float64Array.from(m); St.bk.gy=(b||St.tb).gy; } return m; }

const OUT={b:{},r:{},J:new Float64Array(NJ)}, TW={dd:0,lat:0}, XF=0.38;
export function sampleStory(St,t,m){ const P=St.P, CR=St.CR, E=St.E, own=St.done&&t>=St.tA; let S;
  if(!own){ S=CR.sample(P,St.L,t,m); if(St.kind==="down"&&t>P.rest+2.4&&t<St.L.t1){ /* he tries once to get up, and lies back */ const a=P.rest+2.4, u=(t-a)/3.4, q=u<1?Math.pow(Math.sin(PI*clamp(u<0.45?u/0.9:0.5+(u-0.45)/1.1,0,1)),1.4)*0.62*P.G.uA:0; const v=((t-a-9)%11)/2.6, q2=t>a+9&&v<1&&t<St.L.t1-3?Math.sin(PI*v)*Math.sin(PI*v)*0.30*P.G.uA:0; if(q+q2>0.002) riseAt(P,q+q2,S.J,t); }
    if(St.done&&St.L2&&t>=St.L2.t3-0.01){ bikeOf(St,t,m,CR.bikeAtNow); fix(St,S,m); } return S; }
  S=OUT; const J=S.J, b=S.b, r=S.r; bikeOf(St,t,m,CR.bikeAtNow); fix(St,S,m);
  let i=0; const G=St.seg; while(i<G.length-1&&t>=G[i+1].t0) i++; G[i].run(t,J); if(t-G[i].t0<XF){ const w=sst(0,XF,t-G[i].t0); if(i>0) G[i-1].run(t,St.Jb); else { const m2=St.m2||(St.m2=new Float64Array(16)), a=CR.sample(P,St.L,St.tA-1e-4,m2).J, B=St.Jb; for(let k=0;k<NJ;k++) B[k]=a[k]; } mixJ(St.Jb,0,J,0,w,J); }
  E.to(J[0],J[2],TW); r.dd=TW.dd; r.lat=TW.lat; r.hy=J[1]-E.gy(J[0],J[2]); r.mode="after"; return S; }
function fix(St,S,m){ St.E.to(m[12],m[14],TW); const b=S.b; b.dd=TW.dd; b.lat=TW.lat; b.yaw=0; b.lift=0; b.kdip=0; }

/* ---------------- the people who come: put(k, colour, x, y, z, heading, speed, metres walked, act 0..1, what he does, his own number) ---------------- */
const _m16=new Float64Array(16);
export function menOf(St,t,put){ if(!St.done) return; const E=St.E; for(let k=0;k<St.men.length;k++){ const M=St.men[k], W=M.w; if(!W.length||t<W[0].t) continue; let x,z,h,v=0,g=0,act="stand",since=9;
    const Wt=M.with, Es=M.esc; if(Wt&&t>=Wt.t0&&t<Wt.t1){ const B=St.push, u=trap((t-B.t0)/(B.t1-B.t0),0.16)*B.K.len, c=onCurve(B.K,u); x=c[0]+Math.cos(c[2])*Wt.f-Math.sin(c[2])*Wt.r; z=c[1]+Math.sin(c[2])*Wt.f+Math.cos(c[2])*Wt.r; h=c[2]; v=t>B.t0&&t<B.t1?0.9:0; g=u; act=Wt.act; }
    else if(Es&&t>=Es.t0&&t<Es.t1&&St.now){ const J=St.now, hd=St.hd; x=J[0]-Math.sin(hd)*Es.r; z=J[2]+Math.cos(hd)*Es.r; h=hd; v=0.75; g=(t-Es.t0)*0.75; act="esc"+(Es.r>0?1:0); }
    else { let i=0; while(i<W.length-1&&t>=W[i+1].t) i++; const a=W[i], n=W[i+1], t0=Math.max(a.t,a.till||a.t); if(n&&t>t0){ const d=Math.hypot(n.x-a.x,n.z-a.z), u=clamp((t-t0)/Math.max(0.05,n.t-t0),0,1), e=n.act||a.act?0.5*u+0.5*u*u*(3-2*u):u; x=lerp(a.x,n.x,e); z=lerp(a.z,n.z,e); v=d<0.05?0:d/Math.max(0.05,n.t-t0); h=v>0.1?Math.atan2(n.z-a.z,n.x-a.x):0; for(let q=1;q<=i;q++) g+=Math.hypot(W[q].x-W[q-1].x,W[q].z-W[q-1].z); g+=d*e; act=v>0.1?"go":(a.act||"stand"); if(v<=0.1&&a.lx) h=Math.atan2(a.lz-z,a.lx-x); }
      else { x=a.x; z=a.z; act=a.act||"stand"; since=t-a.t; if(act==="flag"){ const q=E.map(M.end.dd,-E.lat0,_n); h=Math.atan2(q.pz-z,q.px-x); } else h=Math.atan2(a.lz-z,a.lx-x); } }
    put(M,M.col,x,E.gy(x,z),z,h,v,g,since,act,M.ph,t); } }
export {stanceAt};   /* (number 15: the interview stage poses a standing man with it) */
export const _poses={ST,KNEES,KNEES2,HIPS,HIPS2,HEAD,HEAD2,GOG,GOG2,UP,DOWN,KB,KF,LOW,SIT,SIT2,SIT3,SIT4,SITB,FLAT,SQUAT,SQUAT2,holdP};
