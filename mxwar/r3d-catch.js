/* MOTOCROSS WAR 3D - A LANDING THAT CATCHES THE FLIGHT (the physicist of jumps, 2026-12-28). VIEW ONLY: the picture's own course, the ground it draws and its bikes ride; the race's course, its places, times and falls are not touched.
   Where the flight the race gives a jump comes down far steeper than the ground it meets (High Point's triple at 383.5 m: the field falls 1.4 s and meets a slope of 11 degrees while it drops at 33, 5.7 m/s square to the dirt; Ironman's
   table at 593 m: into the flat valley between two rollers), a real track builder would have piled a landing there. catchAll(c), once, after the view's course is shaped (race3d.js shapeOf): under the end of such a flight it raises a straight
   landing ramp that lies just under the flight and a little flatter than it, so the bike meets it at nearly its own angle, rounded at its top (over which the flight passes) and at its foot (where it runs into the ground that was there).
   A jump stays a jump: the flight keeps at least 0.7 of its length. Dirt is only added, never dug out; never on a take-off, a whoop, the start road or another jump's flight; at most HMAX high; and a ramp is only built when the flights of the field, from SPD of the race's speed, each fitted to the place
   on it the ramp was built for (r3d-leap.js leapAim sends a good jumper there: q.ct) within r3d-jumps.js flightOf's bounds, come down softer on it than on the ground that was there, and those the race lands on a table's deck (a first lap's
   slow ones, a third of the field at times) come off it no harder than they did. Only jumps of 10 m and more, and only the traced outdoor ones. A tyre meets the dirt here as race3d.js wheelGround's does. */
import {BIKE} from "./r3d-bike-model.js";
const G=9.81, GL=typeof window!=="undefined"?window:globalThis, Co=()=>GL.MXWar&&GL.MXWar.Course, clamp=(x,a,b)=>x<a?a:x>b?b:x;
const SLOW=1.9, SPD=[0.82,0.88,0.94,1,1.06], SP3=[0.84,0.94,1.04], HMAX=2.2, GAIN=0.72, FRONT=0.42, DECK=0.2, RK=1.6, RF=3.2, H=0.1, AFT=2.0, AMAX=14;   /* m/s square to the dirt below which a landing is left as it is; the field's speeds at the lip, of the race's own over the flight (a first lap's pack comes slower); m of dirt at most (and never more than 0.7 of the flight's height over the old landing); how much softer the ramp must be; the ramp's front over a gap and on a table; m of rounding at its top and (at least) its foot; m between the points it is planned on; m of straight ramp after the rear tyre's touch (the bike's length and some); m/s2 at most that the bend at the ramp's foot pushes a bike up with at the jump's speed (a tighter one throws it off again) */
const KNOLL=[[0.05,5],[0.1,4]], DLS=[0.02,0.05,0.08], PRE=1.0, TYRE=0.25, TOP=5, VR=[0.8,0.9], XS=[0.3,0.55], WRING=[-0.24,-0.12,0,0.12,0.24], WRDROP=WRING.map(d=>BIKE.WR-Math.sqrt(BIKE.WR*BIKE.WR-d*d));   /* a ramp may also rise gently from the deck (tangent) and round its top wide (m), so one who rolls the deck rides over it; how much flatter (tangent) than the flight the ramp lies where it meets it, over what the flight's own bend asks for (it must pass PRE m of straight ramp before it); m of straight ramp before the rear tyre's touch; m a tyre's round bottom keeps off the ramp's top; how many of the best are looked at again; the speeds (of the race's) and the places (of the jump's length) of those the race lands on a deck, who roll on; race3d.js wheelGround's tyre: its five points and how far each lies above the tyre's bottom */
/* the flight a rider at speed v flies to come down at u on ground Gr (r3d-jumps.js flightOf: the angle that reaches u within its bounds, raised over what lies before the landing's top), and where it really comes down, how hard (m/s square to the dirt) */
function fit(Gr,Rg,M,ya,tan,v,u,x0){
  const at=x=>{ const f=x/H, i=Math.floor(f); if(i<0) return Gr[0]; if(i>=M) return Gr[M]; return Gr[i]+(Gr[i+1]-Gr[i])*(f-i); }, rg=x=>{ const f=x/H, i=Math.floor(f); if(i<0) return Rg[0]; if(i>=M) return Rg[M]; return Rg[i]+(Rg[i+1]-Rg[i])*(f-i); }, k=G/(2*v*v);
  let e=u, n=0; while(e>Math.max(2,u-9)&&(at(e)-at(e-0.5))/0.5<-0.06&&n++<60) e-=0.25;   /* (the landing's top, as race3d.js landOf finds it) */
  let tn=clamp((at(u)-ya)/u+G*u/(2*v*v),tan-0.11,tan+0.10); const ed=e>1?Math.min(e,u-0.1):u-1.4;
  for(let x=2;x<ed;x+=0.5){ const q=(at(x)+Math.min(0.10,0.02*x,Math.max(0,0.06*(u-0.6-x)))-ya)/x+G*x/(2*v*v); if(q>tn&&q<tan+0.22) tn=q; }
  if(e>1&&u>e-0.3){ const q=(at(ed)+Math.min(0.05,Math.max(0,0.06*(u-0.6-ed)))-ya)/ed+G*ed/(2*v*v); if(q>tn&&q<tan+0.22) tn=q; }
  let x=Math.max(1.4,x0), h0=ya+tn*x-k*x*x-rg(x); for(;x<M*H-0.3;x+=0.1){ const h1=ya+tn*(x+0.1)-k*(x+0.1)*(x+0.1)-rg(x+0.1); if(h1<=0){ x+=h0>0?0.1*h0/(h0-h1):0; break; } h0=h1; }
  const s=(rg(x+0.2)-rg(x-0.2))/0.4, py=tn-2*k*x; return {x:x,n:v*Math.max(0,s-py)/Math.sqrt(1+s*s),face:s>0.05};
}
function ring(Gr,Rg,M,j0,j1){ const a=Math.max(0,j0==null?0:j0-3), b=Math.min(M,j1==null?M:j1+3); for(let j=a;j<=b;j++){ let m=-1e9; for(let i=0;i<5;i++){ const f=j+WRING[i]/H, n=Math.floor(f), y=(n<0?Gr[0]:n>=M?Gr[M]:Gr[n]+(Gr[n+1]-Gr[n])*(f-n))-WRDROP[i]; if(y>m) m=y; } Rg[j]=m; } return Rg; }   /* (the dirt a round tyre stands on at each point: race3d.js wheelGround's five points across its bottom, each as far down as the tyre's curve is there) */
/* a rider the race does not send all the way (he lands on the deck, or takes the short way, and rolls on): on the ground at xs at v, off it wherever its bend drops away faster than he falls, and back; the hardest he comes down (m/s square to the dirt) */
function roll(Rg,M,xs,v,xe){
  const at=x=>{ const f=x/H, i=Math.floor(f); if(i<0) return Rg[0]; if(i>=M) return Rg[M]; return Rg[i]+(Rg[i+1]-Rg[i])*(f-i); }, k=G/(2*v*v); let x=xs, worst=0, n=0;
  while(x<xe&&n++<600){ const y=at(x), p=(at(x+0.1)-at(x-0.1))/0.2;
    if(at(x+0.2)>=y+p*0.2-k*0.04-0.003){ x+=0.1; continue; }   /* (on the ground) */
    let t=x+0.1; for(;t<M*H-0.3;t+=0.1){ if(y+p*(t-x)-k*(t-x)*(t-x)<=at(t)) break; }
    const sl=(at(t+0.2)-at(t-0.2))/0.4, py=p-2*k*(t-x), m=v*Math.max(0,sl-py)/Math.sqrt(1+sl*sl); if(m>worst) worst=m; x=t+0.1; }
  return worst;
}
function score(Gr,Rg,M,ya,tan,v0,u,x0,sp){ sp=sp||SPD; let sm=0, mx=0, fc=0; for(const f of sp){ const r=fit(Gr,Rg,M,ya,tan,v0*f,u,x0); sm+=r.n; if(r.n>mx) mx=r.n; if(r.face) fc++; } return {mean:sm/sp.length,max:mx,face:fc}; }
export function catchAll(c){
  const K=Co(); if(!K||!c||!c.arcs||!c.arcs.length||!c.F||!c.N) return 0; const out=c._catch=[];
  try{
    const ds=c.ds, N=c.N, L=c.L, rate=c.rate||1, F=c.F, ix=s=>((Math.round(s/ds)%N)+N)%N, wr=s=>((s%L)+L)%L, A=c.arcs.slice().sort((p,q)=>p.a-q.a);
    const bad=[];   /* where no dirt goes: the run up to every other lip, every other flight, the whoops, the lap's seam and the start road's join */
    for(const f of c.feats||[]) if(f.k==="whoops") bad.push([f.from-3,f.to+3]); bad.push([L-4,L+4],[-4,4]); if(c.join!=null) bad.push([c.join-6,c.join+6]);
    const free=(q,s0,s1)=>{ for(const b of bad) for(let o=-L;o<=L;o+=L) if(s1>b[0]+o&&s0<b[1]+o) return false; for(const p of A) if(p!==q) for(let o=-L;o<=L;o+=L) if(s1>p.a-7+o&&s0<p.b+1+o) return false; return true; };
    for(const q of A){
      const d=q.b-q.a, v0=q.vx*rate; if(!q.real||!(d>=10)||!(v0>5)) continue;   /* (under 10 m a landing has no room for a ramp: it only moves the touch a metre or two and throws the bike off the next top; a stadium's jumps are built by r3d-jumps.js itself, landings and all: only a traced outdoor jump gets dirt) */
      const M=Math.ceil((d+14)/H), G0=new Float64Array(M+1); for(let j=0;j<=M;j++) G0[j]=K.ground(c,wr(q.a+j*H),0);
      const k=G/(2*v0*v0), at0=x=>{ const f=x/H, i=clamp(Math.floor(f),0,M-1); return G0[i]+(G0[i+1]-G0[i])*(f-i); };
      let crest=1; for(let x=0.5;x<d*0.5;x+=H){ if(at0(x+H)<at0(x)-1e-4){ crest=x; break; } }   /* the lip's own top: no dirt before it, and the flight is looked at from there on */
      const ya=G0[0], tan=q.tan!=null?q.tan:0.3, x0=crest+0.5, R0=ring(G0,new Float64Array(M+1),M), s0=score(G0,R0,M,ya,tan,v0,d,x0); if(s0.mean<SLOW) continue;
      const tn0=clamp((at0(d)-ya)/d+G*d/(2*v0*v0),tan-0.11,tan+0.10);
      const xe=Math.min(M*H-1,d+12), RS=[]; if(q.kind==="table"||q.kind==="stepup") for(const u of XS){ const xs=u*d; if(xs>=x0+1&&at0(xs)>=ya-1) for(const f of VR) RS.push([xs,v0*f,roll(R0,M,xs,v0*f,xe)]); }   /* (who lands on a table's deck or a step-up's top and rolls on, and how he comes down off the old ground; over a double's gap the race sends next to nobody short) */
      const fronts=q.kind==="table"?[[DECK,RK],[FRONT,RK],...KNOLL]:[[FRONT,RK],...KNOLL], hmax=clamp(0.7*(ya+tn0*tn0/(4*k)-at0(d)),0.8,HMAX), G1=new Float64Array(M+1), R1=new Float64Array(M+1), why={f:0,s:0,c:0,h:0,b:0,r:0}, top=[]; let best=null;
      const make=(xT,dl0,fr,sp,lim)=>{   /* one ramp: its rear tyre's touch at xT, dl0 flatter than the flight there, the front it rises with; how well the field lands on it at speeds sp (or null: it does not fit) */
        const front=fr[0], dl=dl0+k*PRE, yT=ya+tn0*xT-k*xT*xT-0.02, sR=tn0-2*k*xT+dl, r=fr[1]/2, xK=xT-PRE-r, yK=yT+sR*(xK-xT);
        const line=x=>x>=xK+r?yK+sR*(x-xK):x<=xK-r?yK+front*(x-xK):yK+front*(x-xK)+(sR-front)*(x-xK+r)*(x-xK+r)/(4*r);
        let xF=-1; for(let x=xT;x<xT+14;x+=H) if(line(x)<=at0(x)){ xF=x; break; } if(xF<0){ why.f++; return null; }
        const sg=(at0(xF+0.3)-at0(xF-0.3))/0.6; if(!(sR<sg-0.05)){ why.s++; return null; } const rf=clamp(v0*v0*(sg-sR)/AMAX,RF,10), ke=Math.max(0.04,(sg-sR)*rf/2); if(xF-rf/2<xT+AFT){ why.f++; return null; }
        let mx=0, j0=M, j1=0, cut=false;
        G1.set(G0); for(let j=0,je=Math.min(M,Math.ceil((xF+rf)/H));j<=je;j++){ const x=j*H, p=G0[j]; let f=0; if(x<xF+rf){ const m=line(x), hh=Math.max(ke-Math.abs(p-m),0)/ke; f=Math.max(p,m)+hh*hh*ke/4-p; if(f<0.004) f=0; if(x<=x0&&f>0.01) cut=true; if(x<=x0) f=0; } G1[j]=p+f; if(f>0){ if(f>mx) mx=f; if(j<j0) j0=j; j1=j; } }
        if(cut){ why.c++; return null; } if(!(mx>0.03)||mx>hmax){ why.h++; return null; } if(!free(q,q.a+j0*H-0.5,q.a+j1*H+0.5)){ why.b++; return null; }
        R1.set(R0); ring(G1,R1,M,j0,j1); const sc=score(G1,R1,M,ya,tan,v0,xT,x0,sp), cost=sc.mean+0.25*sc.max+0.35*mx+0.5*sc.face; if(cost>=lim) return null;
        const r1=RS.map(r=>roll(R1,M,r[0],r[1],xe)); for(let i=0;i<RS.length;i++) if(r1[i]>Math.max(RS[i][2],2.5)+0.3){ why.r++; return null; }   /* (and the ramp must not throw one who rolls the deck off its top onto flat dirt: Fox Raceway's table at 639 m threw 16 of them 9 m onto the flat) */
        return {r1:r1,cost:cost,sc:sc,xT:xT,dl0:dl0,fr:fr,dl:dl,sR:sR,xK:xK,xF:xF,rf:rf,mx:mx,j0:j0,j1:j1,G:G1};
      };
      const lo=Math.max(x0+3,0.7*d,d-6);   /* looked for every half metre at three of the field's speeds; the few best again a quarter metre either side, at all five */
      for(let xT=lo;xT<=d+0.01;xT+=0.5) for(const dl0 of DLS) for(const fr of fronts){ const t=make(xT,dl0,fr,SP3,top.length<TOP?1e9:top[top.length-1].cost); if(t&&(top.length<TOP||t.cost<top[top.length-1].cost)){ t.G=t.G.slice(); if(top.length>=TOP) top.pop(); top.push(t); top.sort((p,q)=>p.cost-q.cost); } }
      for(const t of top) for(const o of [-0.25,0,0.25]){ const xT=t.xT+o; if(xT<lo-1e-6||xT>d+0.01) continue; const u=make(xT,t.dl0,t.fr,SPD,best?best.cost:1e9); if(u&&(!best||u.cost<best.cost)){ u.G=u.G.slice(); best=u; } }
      if(!best||best.sc.mean>GAIN*s0.mean||best.sc.max>s0.max+0.3||best.sc.face>s0.face){ out.push({a:+q.a.toFixed(1),kind:q.kind,v:+v0.toFixed(1),n0:+s0.mean.toFixed(2),skip:best?+best.sc.mean.toFixed(2):-1,why:why}); continue; }
      /* into the course: what the ramp adds, at each of the course's own points (they lie every ds m; the ground between two is a straight line) */
      for(let s=q.a+best.j0*H-ds;s<=q.a+best.j1*H+ds;s+=ds){ const i=ix(s), x=wr(i*ds-q.a), f=x/H, j=Math.floor(f); if(j<0||j>=M) continue; const add=(best.G[j]-G0[j])+((best.G[j+1]-G0[j+1])-(best.G[j]-G0[j]))*(f-j); if(add>0) F[i]+=add; }
      q.jl=null; { const g=u=>K.ground(c,wr(q.a+u),0); let e=d, n=0; while(e>Math.max(2,d-9)&&(g(e)-g(e-0.5))/0.5<-0.06&&n++<60) e-=0.25; q.edge=e; }
      q.ct={x:best.xT,lo:best.xK+best.fr[1]/2+TYRE,hi:best.xF-best.rf/2};   /* where on the ramp a good jumper's rear tyre comes down (r3d-leap.js leapAim), and its straight part */
      out.push({fr:best.fr,r0:RS.map(r=>+r[2].toFixed(2)),r1:best.r1.map(x=>+x.toFixed(2)),a:+q.a.toFixed(1),kind:q.kind,v:+v0.toFixed(1),n0:+s0.mean.toFixed(2),n1:+best.sc.mean.toFixed(2),max0:+s0.max.toFixed(2),max1:+best.sc.max.toFixed(2),xT:best.xT,d:+d.toFixed(1),dl:best.dl,sR:+best.sR.toFixed(2),xK:+best.xK.toFixed(1),xF:+best.xF.toFixed(1),h:+best.mx.toFixed(2),from:+(q.a+best.j0*H).toFixed(1),to:+(q.a+best.j1*H).toFixed(1)});
    }
  }catch(e){ if(typeof console!=="undefined") console.warn("mxwar: the landings",e); }
  return out.length;
}
