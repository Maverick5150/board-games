/* MOTOCROSS WAR 3D - NO MOUND WITHOUT A REASON (point J, 2026-12-26; the CEO: "I'm still seeing riders hitting the jumps unnaturally. It's like they ride up and down real quick over the first one").
   VIEW ONLY, part of the view's own course (r3d-jumps.js shapeCourse calls it once, before the ramps and landings get their shape). What the audit of all 705 courses found, a bike thrown up and down again in 0.3 to 0.6 s:
     - THE FINISH-LINE JUMP, the first one of every lap: on some 90 real maps a box a man's height high and four metres long that nobody FLEW: at 70 km/h the bike was thrown up its wall and down its back;
     - the last mound of a lane, pressed flat to 0.3 m but only five metres long: the bike bobbed over it in a quarter of a second;
     - single mounds on a straight that no flight belonged to;
     - the way down from the on-off (the step): its edge had been cut to a wall of 1.5 m with a tiny ramp at the bottom of it.
   THE RULE: at race speed a mound is a take-off, a landing, or lies under a flight. So: a mound that stands alone and has the room becomes a real jump, a table one flies in 0.7 to 1 second; one that has no room is taken away; a rider goes down from the step in one drop onto a slope.
   leaps(c, A, h) -> the new list of flights. h = {at, put, rate, tt, turn, hop, stop}: r3d-jumps.js's own readers. The line, the lips and the touches that were there keep their moment. */
import {clamp,sstep} from "./r3d-util.js";
const G=9.81;
export function leaps(c,A,h){
  const N=c.N, L=c.L, ds=c.ds, at=h.at, put=h.put, K=(typeof window!=="undefined"?window:globalThis).MXWar.Course, v=k=>c.v[((k%N)+N)%N]*h.rate, W=x=>K.wrap(c,x), feats=c.feats||[], keepFeat=s=>feats.some(f=>(f.k==="rollers"||f.k==="step"||f.k==="whoops")&&W(s-f.from+1)<f.to-f.from+2), base=k=>c.y[((k%N)+N)%N], n0=A.length; c.settled={made:0,gone:0};
  /* the mounds: runs of raised dirt; the one the finish line lies on is read across the line (indices under 0) */
  const R=[]; let s0=0; if(at(0)>=0.06){ s0=0; while(s0<N/4&&at(s0)>=0.06) s0++; let a=0; while(-a<N/4&&at(a-1)>=0.06) a--; R.push([a,s0-1]); } for(let k=s0;k<N+(R.length?R[0][0]:0);){ if(at(k)<0.06){ k++; continue; } let b=k; while(b+1<N&&at(b+1)>=0.06) b++; R.push([k,b]); k=b+1; }
  const used=(a,b)=>A.some(q=>{ const la=W(q.a-a*ds+0.6), w=(b-a)*ds+1.2; return la<w||W(q.b-a*ds+0.6)<w||W(a*ds-q.a)<q.b-q.a; }); const free=R.filter(r=>!used(r[0],r[1])&&!keepFeat((r[0]+r[1])/2*ds));
  const add=[]; for(let i=0;i<free.length;i++){ let r=free[i], a=r[0], b=r[1], H=0, l=a; for(let k=a;k<=b;k++) if(at(k)>H) H=at(k); while(l<b&&at(l)<H-0.06) l++; const seam=a<=2||(b+2)*ds>L-3&&b>=N-3, wipe=()=>{ for(let k=a;k<=b;k++) put(k,0); c.settled.gone++; }; let brk=false; for(let k=a-2;k<=b+2;k++) if(Math.abs(base(k)-base(k+1))>0.09||Math.abs(base(k)-base(k+2))>0.12) brk=true; if(brk) continue;   /* (a bridge: its own dirt) */
    const V=v(l); if(!seam&&(H<0.55||V<9.5)||H<0.3){ wipe(); continue; }
    /* the lip: where its top begins; beside the finish line within a metre of it */
    if(seam&&Math.abs(l*ds)<2) l=Math.round(clamp(l*ds,-1,1)/ds); const la=l*ds;
    let pre=0; while(pre<10/ds&&at(a-1-pre)<0.05) pre++; const room=pre*ds+(l-a)*ds;
    /* how far he can fly: 0.92 s of air (the bigger mound a little more), as much as the ground behind it gives: a landing slope and four metres of flat before the next mound, a corner or the whoops */
    let fr=0; const max=30/ds; for(;fr<max;fr++){ const k=b+1+fr; if(at(k)>=0.05&&!free.some(q=>q!==r&&k>=q[0]&&k<=q[1]&&at(k)<1.3&&(k-l)*ds<16)||h.hop(W(k*ds))||h.turn(W(la),W(k*ds))>0.22||h.stop(W(k*ds))&&!(Math.abs(k*ds)<4||Math.abs(k*ds-L)<4)||Math.abs(base(k)-base(l))>0.5) break; }
    const end=b+fr, Ld=5.2, T=0.84+0.10*clamp((H-0.8)/0.8,0,1)+0.10*((K.hash(c.name+"|settle|"+l)>>>0)%100)/100, d=Math.min(V*T,seam?19:22,(end-l)*ds-Ld+1.2-4), Ta=d/V;
    if(Ta<0.64||room<4){ wipe(); continue; }
    const w=G*d/(2*V*V)-0.02, top=G*d*d/(8*V*V), h1=clamp(Math.min(Math.max(H,Math.min(1.35,top*0.9)),w*clamp(room-0.3,1.8,10)/2.05+0.12),0.45,1.7); const e=l+Math.round((d-1.0)/ds), f=e+Math.round(Ld/ds);
    for(let k=a;k<l;k++) put(k,at(k)*h1/H); for(let k=l;k<=e;k++) put(k,h1); for(let k=e+1;k<=Math.max(f,b);k++) put(k,Math.max(0,h1*(1-sstep(0,1,(k-e)/(f-e))))); for(const q of free) if(q!==r&&q[0]>l&&q[0]<=f+2){ q.gone=1; for(let k=Math.max(q[0],f+1);k<=q[1];k++) put(k,0); }
    const s=W(la); add.push({a:s,b:s+d,kind:"table",vx:V/h.rate,tan:0.3,seam:seam?1:0,made:1}); c.settled.made++; while(i+1<free.length&&free[i+1].gone) i++; }
  /* the step down: he rolls to the edge of the top and drops off it onto a slope: the flight ends where that takes him */
  for(const q of A) if(q.kind==="drop"){ const il=Math.round(q.a/ds), V=Math.max(6,v(il)), H=at(il); if(H>0.5){ const e=il+Math.round(0.5/ds), n=Math.round(2*(V*V/G*(0.1+Math.sqrt(0.01+G*H/(V*V)))-0.5)/ds);   /* (so long that he comes down half way along it, where it is steepest) */ let z=il; while(z<il+30/ds&&at(z)>0.05) z++; for(let k=il;k<=Math.max(z,e+n);k++) put(k,k<=e?H:Math.max(0,H*(1-sstep(0,1,(k-e)/n)))); let x=2, m=0.10; for(;x<14;x+=0.1) if(x*m-G*x*x/(2*V*V)<=at(il+Math.round(x/ds))-H+base(il+Math.round(x/ds))-base(il)) break; q.b=q.a+x; q.drop1=1; } }
  return add.length?A.concat(add).sort((x,y)=>x.a-y.a):A; }
/* THE FLIGHT HAS ITS WAY FREE: one flight in five came down three to five metres past its landing, on the next lip: the mounds under it and the top of its own landing stood higher than the flight it was built for, so the rider had to be thrown over them. The ramp and the
   landing decide the flight; what stands higher than it is taken down to a hand's width and more under his wheels */
export function clearWay(A,h){ const G=9.81, ds=h.ds; for(const q of A){ if(q.kind==="stepup"||q.drop1) continue; const w=h.need(q.a,q.b), d=q.b-q.a, ya=h.g(q.a), i=Math.round(q.a/ds), v2=2*w.v*w.v; for(let x=1.5;x<d-0.2;x+=ds){ const k=i+Math.round(x/ds), u=k*ds-q.a, lim=ya+u*w.t-G*u*u/v2-Math.min(0.30,0.05+0.05*u,0.08*Math.max(0,d-0.9-u))-h.base(k); if(h.at(k)>lim) h.put(k,Math.max(0,lim)); }
    /* and behind the touch the slope lies a little across his path, so that he comes down there and does not slide along over it for another three metres, into the next ramp */
    for(let x=d;x<d+4.6;x+=ds){ const k=i+Math.ceil(x/ds), u=k*ds-q.a, o=h.at(k), y=ya+u*w.t-G*u*u/v2+0.07*(u-d)-h.base(k), z=o+(y-o)*(1-sstep(1.0,4.5,u-d)); if(y<=0||o>=y||h.at(k+1)>o+1e-3) break; h.put(k,z); } } }
