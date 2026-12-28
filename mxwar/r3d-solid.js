/* MOTOCROSS WAR 3D - THE BIKES ARE SOLID (N1, the CEO, 2026-12-27: "the riders shouldn't be able to go through other riders ... physics is the #1 important thing in this game. Physics and motion. The natural flow of things"). VIEW ONLY: who is
   where at which time stays the model's; this says only that two bikes never stand in the same place in the picture.
   A bike with its rider is a body 2.36 m long and 0.80 m wide with round ends (the bars are the widest part). Once a picture, after the riders have been moved along the track and across it and before they are drawn, every two of them who are
   near each other are asked how far their bodies are from each other (as they really stand: turned in a bend, drifting, in the air):
   - they come closer only as fast as two riders can still stop it (6 m/s2 of the way between them): the last half metre is closed gently, at zero they ride beside each other or wheel to wheel, never further;
   - what is too fast is taken out where it belongs: along the track only the man who comes from behind gives way (he shuts the gas: his setback grows, race3d.js, past its cap if it must; made up again afterwards at the plan's own pace), nobody
     is ever pushed forwards; across the track both give, half each, inside the track's edges, a slow bike slowly (it cannot step aside: at 2 m/s one metre to the side turned it 45 degrees, its wheel into the next man). A man who is a wheel to one side slides past the wheel ahead of him instead of standing behind it: the way out is where the bodies point;
   - bars that touch: a small knock, both bikes shake for a moment (r.wb, race3d.js), then they go on.
   In the air the same, gentler: the straight line he flies (r3d-air.js r.fl) is moved over as a whole.
   Not asked: a man who is down (they ride round him: race3d.js), two who are about to fall over each other (brief 98: r.ct), the way out after the flag, the gate and the first two seconds (r3d-apart.js).
   ES module; nothing allocated in a frame (the arrays grow once with the field); every rate is per second: the same ride at 60 and at 20 pictures a second. */
import {clamp} from "./r3d-util.js";
const HA=0.78, RH=0.40, TH=2*RH;     /* half the body's straight part, its half width; two bodies touch at 0.80 m side by side, at 2.36 m wheel to wheel */
const AN=6, BR=14, BRD=30;           /* m/s2: how two riders stop closing; the hardest a man behind brakes for it; when they are already inside each other (over the ground: on the inside of a hairpin a metre of ground is two of the road's middle, and the brakes were half as good there: High Point, 30 cm into the man ahead) */
const VL=2.2, AL=12;                 /* m/s, m/s2: across the track */
const TOP=1.15;                      /* m: a leaned bike reaches over with its rider's shoulders: so much further for every radian the one leans more towards the other than the other leans away (the same room as in the plan of the start: r3d-zip.js) */

/* A BIKE STEERS BY RIDING: how fast it can move over changes with its pace (its tightest turn is about 2.2 m): at a walk hardly at all, from 5 m/s on as quickly as the rules above allow (m/s2); and the most of its own way that may go sideways (m/s) */
export const steer=v=>1+v*v/2.2, aside=v=>Math.min(2.8,0.1+0.3*v+0.08*v*v);
/* o = {apart(d), line(r) = how much of the setback the finish line has taken back (0..1)} */
export function createSolid(o){
  let N=0, F=0, LE=null, box=0, SP=null, SF=null, BT=null, X=null, Z=null, HC=null, HS=null, LC=null, LS=null, KL=null, DA=null, DL=null, MA=null, ML=null, LO=null, HI=null, WA=null, WL=null, ACT=null, PZ=null, PI=null, PJ=null, PL=null, PS=null, PD=null, PG=null, OR=null, nx=0, nz=0, T0=0;
  function size(n){ N=n; const f=()=>new Float64Array(n); SP=new Float32Array(n*n); SF=new Int32Array(n*n); BT=new Float32Array(n*n).fill(-9); X=f(); Z=f(); LE=f(); HC=f(); HS=f(); LC=f(); LS=f(); KL=f(); DA=f(); DL=f(); MA=f(); ML=f(); LO=f(); HI=f(); WA=f(); WL=f(); ACT=new Uint8Array(n); PZ=new Uint8Array(n);
    const m=n*12; PI=new Uint8Array(m); PJ=new Uint8Array(m); PL=new Float64Array(m); PS=new Float64Array(m); PD=new Float64Array(m); PG=new Float64Array(m); OR=new Uint16Array(m); }
  /* the free way between the two bodies as they stand now (below 0: inside each other), and the direction from j to i (nx, nz) */
  function sep(i,j){ const ux=HC[i], uz=HS[i], vx=HC[j], vz=HS[j], rx=X[i]-X[j], rz=Z[i]-Z[j], c=ux*vx+uz*vz, d=ux*rx+uz*rz, e=vx*rx+vz*rz, q=1-c*c;
    let s=q>1e-4?clamp((c*e-d)/q,-HA,HA):0, t=clamp(e+s*c,-HA,HA); s=clamp(t*c-d,-HA,HA); const px=rx+s*ux-t*vx, pz=rz+s*uz-t*vz, l=Math.hypot(px,pz);
    if(l>0.03){ nx=px/l; nz=pz/l; } else { const sg=rx*-LS[i]+rz*LC[i]>=0?1:-1; nx=-LS[i]*sg; nz=LC[i]*sg; }   /* (one across the other: apart sideways) */
    box=l-TH; return box-over(i,j,d); }
  /* TWO WHO LEAN beside each other need more road than their boxes: the bars of both tilt (a third more at 45 degrees), and who leans further than the man inside of him comes over him with his shoulders: 9 and 21 in Daytona's second hairpin, the one
     upright on the brakes, the other past him at twice the speed, 90 cm from wheel to wheel, his elbow 25 cm in the other's chest. Asked for two who are level (d: how far the one is ahead), for the lean of the bend only: what a push to the side leans him must not ask for more room */
  function over(i,j,d){ const g=d<0?-d:d; if(g>1.2||PZ[i]&&PZ[j]) return 0; const sd=-LS[i]*nx+LC[i]*nz, a=sd>0?LE[j]:LE[i], b=sd>0?LE[i]:LE[j], x=(TH+TOP*(a-b))/Math.cos(0.5*(a+b))-TH; return x>0?Math.min(x,0.7)*sd*sd*(g<0.55?1:(1.2-g)/0.65):0; }
  const move=(i,a,l)=>{ X[i]+=LC[i]*KL[i]*a-LS[i]*l; Z[i]+=LS[i]*KL[i]*a+LC[i]*l; };
  function give(i,g,b,k,sg){   /* rider i makes k metres of room: g = what a metre of braking gives, b = what a metre to the right gives */
    let a=-k*WA[i]*g, l=sg*k*WL[i]*b; if(a<0){ if(DA[i]+a<MA[i]) a=MA[i]-DA[i]; if(a>0) a=0; } if(l!==0){ let t=DL[i]+l; t=t>ML[i]?ML[i]:t<-ML[i]?-ML[i]:t; if(l>0?t>HI[i]:t<LO[i]) t=l>0?Math.max(DL[i],HI[i]):Math.min(DL[i],LO[i]); l=t-DL[i]; }
    if(a||l){ DA[i]+=a; DL[i]+=l; move(i,a,l); } }
  function step(rs,C,dt,T){
    const n=rs.length; if(!n) return; if(n!==N) size(n); if(!(dt>0)){ for(let i=0;i<n;i++) if(!rs[i].init){ rs[i].vS=null; F+=2; } return; }   /* (no time goes by: nobody moves. Who is put somewhere else by a cut, a clip that begins again, leaves behind who was beside him and how fast he was: he braked for them in his first picture, from 46 to 27 km/h) */
    F++; if(T<T0) BT.fill(-9); T0=T; const L=C.L;
    for(let i=0;i<n;i++){ const r=rs[i], f=r.fr; DA[i]=DL[i]=0; ACT[i]=0; if(!f||r.gone||r.crash||r.ex||r.fx||!r.init) { r.vS=null; continue; } ACT[i]=1; LE[i]=clamp(r.lean||0,-0.85,0.85); PZ[i]=r.zp?1:0;
      const c=Math.cos(f.th), s=Math.sin(f.th), h=f.th+(r.psi||0)+(r.slp||0)+(r.mYo||0)+(r.seam?r.seam.h:0), ao=(r.aoD||0)+(r.ln?r.ln.q:0); LC[i]=c; LS[i]=s; HC[i]=Math.cos(h); HS[i]=Math.sin(h); KL[i]=clamp(1-(f.k||0)*r.lat,0.4,1.7);
      X[i]=f.x-s*(r.lat+ao)+(r.seam?r.seam.x:0); Z[i]=f.z+c*(r.lat+ao)+(r.seam?r.seam.z:0); const v=(r.D-r.Dp)/dt, vp=r.vS!=null?r.vS:v, air=r.air?1:0; MA[i]=-Math.max(0,Math.min(v*0.85,v-(vp-BR/KL[i]*dt)))*dt; WA[i]=(air?0.35:1)*(1-clamp(o.line(r),0,1)); WL[i]=air?0.3:0.6;
      const vl=r.vlD||0, lm=Math.max(0.0005,(air?1.2:Math.min(VL,0.25+0.35*Math.max(0,v)*KL[i]))*dt); const vg=Math.max(0,v)*KL[i]; ML[i]=Math.min(lm,air?lm:Math.min(AL,steer(vg))*dt*dt); const own=!air&&(r.pm||r.lf!=null||r.onStart), e0=own&&r.l0!=null?r.l0:-(f.hw||4)+0.55, e1=own&&r.l1!=null?r.l1:(f.hw||4)-0.55;   /* (r.pm: past a fall his room is the free dirt beside the bodies: r3d-pile.js) */ LO[i]=Math.min(0,e0-r.lat); HI[i]=Math.max(0,e1-r.lat); if(vl!==vl) r.vlD=0; }
    let np=0; const mx=PI.length;
    for(let i=0;i<n;i++) if(ACT[i]) for(let j=i+1;j<n;j++){ if(!ACT[j]) continue; const a=rs[i], b=rs[j], dD=o.apart(a.D-b.D); if(dD>5||dD<-5) continue; const dl=a.lat-b.lat; if(dl>3.4||dl<-3.4) continue; if(a.pln&&a.pln.ok&&b.pln&&b.pln.ok) continue;   /* (two who both ride past a pile-up by their plans keep clear of each other by them: r3d-pileplan.js) */ if(a.onStart&&b.onStart&&T<2.5&&!(a.pm&&b.pm)&&!(a.zp&&b.zp)||a.ct&&a.ct.o===j||b.ct&&b.ct.o===i) continue;   /* (on the start road too, from the moment they are under way: in the first turn, a half circle of 7 m in the old stadiums, men stood inside each other) */
      const q=i*n+j, s=sep(i,j), sb=box; if(s>2.6) continue; let lo; if(SF[q]===F-1){ const p=SP[q]; lo=p>0?p-Math.min(Math.sqrt(2*AN*p),p/Math.max(dt,0.1))*dt:Math.min(p+clamp(0.3-2.4*p,0.3,1.1)*dt,0); } else lo=s>0?s:Math.min(s+0.4*dt,0);
      if(sb<-0.15){ const d=dD<0?i:j, r=rs[d], v=(r.D-r.Dp)/dt, vp=r.vS!=null?r.vS:v; MA[d]=Math.min(MA[d],-Math.max(0,Math.min(v*0.85,v-(vp-BRD/KL[d]*dt)))*dt); }
      if(np<mx){ PI[np]=i; PJ[np]=j; PL[np]=lo; PS[np]=sb; PD[np]=dD>0?a.D:b.D; PG[np]=dD; OR[np]=np; np++; } }
    if(!np){ for(let i=0;i<n;i++) if(ACT[i]) rs[i].vS=(rs[i].D-rs[i].Dp)/dt; return; }
    for(let p=1;p<np;p++){ const x=OR[p], d=PD[x]; let q=p-1; while(q>=0&&PD[OR[q]]<d){ OR[q+1]=OR[q]; q--; } OR[q+1]=x; }   /* front to back: what the man ahead gives reaches everybody behind him in the same picture */
    for(let t=0;t<6;t++){ let mv=false;
      for(let p=0;p<np;p++){ const x=OR[p], i=PI[x], j=PJ[x], v=PL[x]-sep(i,j); if(v<=0.0004) continue; mv=true;
        const ai=(LC[i]*nx+LS[i]*nz)*KL[i], aj=-(LC[j]*nx+LS[j]*nz)*KL[j], bi=-LS[i]*nx+LC[i]*nz, bj=LS[j]*nx-LC[j]*nz, g0=0.22*clamp(1+PS[x]/0.12,0,1), dg=PG[x], gi=ai<-g0?-ai*clamp((0.7-dg)/0.4,0,1):0, gj=aj<-g0?-aj*clamp((0.7+dg)/0.4,0,1):0;   /* (g: braking makes room only for the one who has the other in front of him; two who rub bars side by side make it sideways alone: the leader of the field, a man at each elbow, braked from 30 to 15 km/h for it in Daytona's first turn. Step 14: and never the one who IS ahead (dg, m): two men turned in a hairpin, the front one's tail against the other's front wheel: by the shape alone braking him made room, so the man with the free road ahead was braked to a walk by the one behind him, both stood wedged for a second and the pack stood behind them: Columbus) */
        const q=WA[i]*gi*gi+WL[i]*bi*bi+WA[j]*gj*gj+WL[j]*bj*bj; if(q<1e-3) continue; const k=v/q; give(i,gi,bi,k,1); give(j,gj,bj,k,1); }
      if(!mv) break; }
    for(let i=0;i<n;i++){ if(!ACT[i]) continue; const r=rs[i], a=DA[i], l=DL[i], f=r.fr;
      if(a<0){ r.D+=a; r.sb=(r.sb||0)-a; r.sbv=(r.sbv||0)-a/dt; if(r.P!=null) r.P+=a; if(!r.onStart) r.s=((r.s+a)%L+L)%L; f.x+=Math.cos(f.th)*a; f.z+=Math.sin(f.th)*a; if(r.air&&r.vAir!=null) r.vAir=Math.max(2,r.vAir+a/dt); }
      if(l){ r.lat+=l; r.vlD=(r.vlD||0)+l/dt; if(r.air&&r.fl){ const g=r.fl, x=-Math.sin(f.th)*l, z=Math.cos(f.th)*l; g.x0+=x; g.z0+=z; g.x1+=x; g.z1+=z; g.l0+=l; g.l1+=l; g.lw+=l; r.latT=r.lat; } else { const m=Math.max(aside(Math.max(0,(r.D-r.Dp)/dt)*KL[i]),Math.min(2.8,Math.abs(r.vl||0))); r.vl=clamp((r.vl||0)+l/dt,-m,m); } }
      r.vS=(r.D-r.Dp)/dt; }
    for(let p=0;p<np;p++){ const i=PI[p], j=PJ[p], q=i*n+j, s=sep(i,j), was=SF[q]===F-1?SP[q]:9; SP[q]=s; SF[q]=F;
      if(s<0.035&&was>=0.035&&T-BT[q]>1.6){ const a=rs[i], b=rs[j], w=Math.abs((a.vlD||0)-(b.vlD||0))+0.4*Math.abs((a.vS||0)-(b.vS||0)), side=-LS[i]*nx+LC[i]*nz; BT[q]=T; if(w>0.45&&Math.abs(side)>0.5&&T>14){ const k=clamp(0.22+0.3*w,0.25,0.8), sd=side>0?1:-1; if(!a.wb&&!a.air) a.wb={T:T,sd:sd,a:k}; if(!b.wb&&!b.air) b.wb={T:T,sd:-sd,a:k}; } } }   /* (bars touch: both shake) */
  }
  return {step,dbg:()=>({SP:SP,SF:SF,F:F,N:N})}; }
