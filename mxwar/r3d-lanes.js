/* MOTOCROSS WAR 3D - THE LANES (N1, the CEO, 2026-12-27: "The riders need to stop ... they'll zigzag ... No, they just got to keep moving forward ... they got to stop zigzagging and go straight and move forward"). VIEW ONLY: who is
   where at which time stays the model's; this says only how far beside his own line (r3d-lines.js) a rider rides because somebody else is there. It takes the place of the old passing solver on the lap (race3d.js passLine: every picture new,
   out to a gap when he was held up, back again 1.6 s later without a pass); passLine stays for the men who lie on the track.
   - THE LANE HE HOLDS = his own line + r.le. r.le only changes when somebody needs the room, and it never goes back by itself: he keeps his lane until his next line is laid (LN: from where he is then, r.le = 0). So a man moves aside once
     and rides straight on.
   - WHO NEEDS ROOM. The model knows the next four seconds (its hands are turned 4 s ahead): two riders who are, or will be, less than a bike's length from each other along the track within the next 3 s (one of them by the clock goes past the
     other, or sits on his wheel) are TOGETHER. Everybody else rides his own line; a man who follows at a bike's length and more stays behind in his lane.
   - WHERE they need it: at the place where they meet (their two lines are asked there, not here: two who are three metres apart and whose lines part anyway leave each other alone).
   - WHICH SIDE is asked once, when two come together: beside him already = the side he is on; else the side their two lines lead to where they meet; else the side with the shorter way and the more room, everybody round them counted. Kept as
     long as the two are together.
   - THE LANES, all of them at once: (right one) - (left one) >= 1.1 m (down to 0.85 m when the track is full), the least movement from the lanes they hold (each pair pushed apart just as far as it needs, the man behind makes the room, two men
     level half each), inside the track's edges. No threshold flickers: the pairs have a hysteresis, a release moves nobody.
   In the air nobody steers: a rider in flight counts with the straight line he flies and the place where he lands. No allocation in a normal frame. */
import {clamp} from "./r3d-util.js";
import {carry} from "./r3d-lines.js";
const ST=500, NK=16;            /* the grid of the look ahead: every half second of the race's clock */
const W=1.1, WF=0.85;           /* line to line (m): two bikes side by side; when the track is full */
const ENG=2.2, REL=3.2;         /* together from here to there (m along the track) */

/* o = {apart(d), ct() ms, walk(seat, ms) -> laps + phase | null, dOf(progress) -> race distance, limit() ms: how far the race is decided, line(r, s) -> his own line at the loop's place s, race() -> what changes with a new race, riders()} */
export function createLanes(o){
  let N=0, C0=null, R0=null, F=1, KT=-1, KA=0, DG=null, KG=null, EN=null, ND=null, SD=null, ON=null, E=null, EL=null, EH=null, YK=null, CN=null, VT=null, ct0=0, NP=0, PK=null, PS=null, PH=null, PI=null, PJ=null, PW=null, PA=null, PN=null, PL=null, WX=null;
  function reset(n,C){ N=n; C0=C; R0=o.race(); DG=new Float64Array(n*NK); KG=new Int32Array(n*NK).fill(-1); EN=new Uint8Array(n*n); ND=new Uint8Array(n*n); SD=new Int8Array(n*n); ON=new Uint8Array(n); E=new Float64Array(n); VT=new Float32Array(n*n); WX=new Float32Array(n*n); EL=new Float64Array(n); EH=new Float64Array(n);
    YK=new Float64Array(n); CN=new Uint8Array(n); const m=n*(n-1)/2; PI=new Uint8Array(m); PJ=new Uint8Array(m); PW=new Float64Array(m); PA=new Float64Array(m); PN=new Uint8Array(m); PL=new Float64Array(m); PK=new Int32Array(m); PS=new Float64Array(m); PH=new Float64Array(m); }
  /* where everybody will be (race distance) at the next half seconds the race has decided: asked once each */
  function grid(rs){ const ct=o.ct(), lim=Math.min(ct+4000,o.limit()); KA=Math.ceil(ct/ST); KT=Math.min(KA+7,Math.floor(lim/ST)); if(!(ct>0)||!isFinite(KT)) KT=KA-1;
    for(let i=0;i<N;i++){ if(!ON[i]) continue; for(let k=KA;k<=KT;k++){ const q=i*NK+(k&15); if(KG[q]===k) continue; KG[q]=k; const p=o.walk(rs[i].seat,k*ST); DG[q]=p==null?NaN:o.dOf(p); } } }
  const wrap=s=>{ const L=C0.L; return ((s%L)+L)%L; };
  /* where he will be across the track at the loop's place s, without r.le (E): on his line; in flight on the straight line he flies, then on from where he lands; a man somebody else steers (the start, a fallen man ahead, he gives way): where he is sent */
  function pl(r,i,s){ const f=r.fl; if(f&&r.air){ const u=wrap(s-f.s0+4)-4; if(u<f.S) return f.l0+(f.l1-f.l0)*clamp(u/f.S,0,1); return r.lp&&r.lp.n&&!r.lab?f.l1+o.line(r,s)-o.line(r,f.s0+f.S):f.l1; }
    if(ON[i]===1&&!r.lab) return o.line(r,s); if(ON[i]===1) return r.lb; return r.latT!=null?r.latT:r.lat; }
  /* who will be round rider i when he meets j (kM: the half second they meet; before the first one: now) and where across the track (YK), 1e3 = nobody in his way */
  function round(rs,i,j,kM,sm){ const q=i*NK+(kM&15); for(let k=0;k<N;k++){ YK[k]=1e3; if(!ON[k]) continue; if(k!==i&&k!==j){ let g=kM>=KA?o.apart(DG[k*NK+(kM&15)]-DG[q]):NaN; if(!(g===g)) g=o.apart((rs[k].Dl||0)-(rs[i].Dl||0)); if(g>2.9||g<-2.9) continue; } YK[k]=pl(rs[k],k,sm)+E[k]; } }
  /* the lane i would take beside j on side s where they meet: the first gap outwards from j that takes a bike (the men on both sides give a little), and what it costs him: the way over, what the others have to give, a man beside him now he would
     have to cross, a side he has agreed on with somebody else, the edge of the track */
  let cL=0; function lane(rs,i,j,s,hw){ let c=YK[j]+s*W, bad=0;
    for(let t=0;t<7;t++){ let mv=false; for(let k=0;k<N;k++){ if(k===i||k===j||YK[k]>900) continue; if(Math.abs(c-YK[k])<0.6*W){ c=YK[k]+s*W; mv=true; } } if(!mv) break; }
    for(let k=0;k<N;k++){ if(k===i||!ON[k]) continue; const y=YK[k], g=o.apart(rs[k].D-rs[i].D), d=rs[i].lat-rs[k].lat; if(y<900){ const m=W-Math.abs(c-y); if(m>0) bad+=1.5*m; if(k!==j){ const q=i<k?i*N+k:k*N+i; if(EN[q]&&(c-y)*(i<k?SD[q]:-SD[q])<0) bad+=3; } }
      if(k!==j&&g<2.4&&g>-2.4&&(c-(y<900?y:rs[k].lat))*d<0) bad+=y<900?6:2; }
    if(c>hw+0.1) bad+=20+c-hw; else if(c<-0.1-hw) bad+=20-hw-c; const room=s>0?hw-c:c+hw; cL=clamp(c,-hw,hw); return Math.abs(c-YK[i])-0.3*clamp(room,0,2.5)+bad; }
  function side(rs,i,j,gd,sm,hw,kM,was){ const a=rs[i], b=rs[j], dl=a.lat-b.lat; if(gd>-2.7&&Math.abs(dl)>0.3) return dl>0?1:-1;
    round(rs,i,j,kM,sm); const dm=YK[i]-YK[j], l=lane(rs,i,j,-1,hw), cl=cL, r=lane(rs,i,j,1,hw), cr=cL; let s=l<=r?-1:1;
    if(was){ const x=was>0?r:l, y=was>0?l:r; if(y>x-0.8) return was; s=-was; }                                            /* (asked again because the side does not work: only for a clearly better one) */
    else if(Math.abs(dm)>0.35){ const w=dm>0?1:-1, x=w>0?r:l, y=w>0?l:r; if(x<y+1.5) s=w; }                               /* (where their lines lead, unless there is no room) */
    if(ON[i]===1){ const c=(s>0?cr:cl)-YK[i]; if(c*s>0||was) E[i]=clamp(E[i]+c,EL[i],EH[i]); } return s; }
  /* (step 10) A LEANED BIKE NEEDS MORE ROAD: how much further apart than on a straight the two ride where they meet: there each leans as the bend and his pace ask, and who leans further than the man inside of him comes over him with his shoulders (the room of r3d-solid.js over()). 1 = the lane as it is */
  function wide(rs,q,i,j,la,lb,sm,kM){ const k=C0.k[Math.round(sm/C0.ds)%C0.N]||0; if(k<0.02&&k>-0.02) return 1; const a=Math.max(KA,Math.min(kM,KT-1)), g=1000/ST; let vi=KT>KA?(DG[i*NK+((a+1)&15)]-DG[i*NK+(a&15)])*g:NaN, vj=KT>KA?(DG[j*NK+((a+1)&15)]-DG[j*NK+(a&15)])*g:NaN; if(!(vi===vi)) vi=rs[i].v||0; if(!(vj===vj)) vj=rs[j].v||0;
    const li=0.84*Math.atan(vi*vi*k*Math.max(0.3,1-k*la)/9.81), lj=0.84*Math.atan(vj*vj*k*Math.max(0.3,1-k*lb)/9.81), d=SD[q]>0?lj-li:li-lj; return clamp(((0.8+1.15*d)/Math.cos(0.5*(li+lj))+0.12)/W,1,1.45); }
  /* once a picture, before the riders are moved across the track */
  function step(rs,C){
    const n=rs.length; if(!n) return; if(n!==N||C!==C0||o.race()!==R0) reset(n,C); F++; let np=0;
    for(let i=0;i<n;i++){ const r=rs[i]; let on=0; r.lu=0; CN[i]=0; E[i]=0; if(!r.gone&&!r.crash&&!r.ex&&r.init&&r.fr){ on=!(r.fl&&r.air)&&r.lf===F-1?1:2;
        if(on===1){ E[i]=r.le; EL[i]=Math.min(0,r.l0-r.lb); EH[i]=Math.max(0,r.l1-r.lb); if(r.lnw){ r.lnw=0; for(let j=0;j<n;j++){ const q=i<j?i*n+j:j*n+i; if(EN[q]&&rs[j].D!=null&&Math.abs(o.apart(r.D-rs[j].D))>2.7){ EN[q]=0; VT[q]=0; } } } } } ON[i]=on; }
    grid(rs); const dtc=clamp(o.ct()-ct0,0,100); ct0=o.ct();
    for(let i=0;i<n;i++) for(let j=i+1;j<n;j++){ const q=i*n+j; ND[q]=0; if(!ON[i]||!ON[j]){ EN[q]=0; continue; } const a=rs[i], b=rs[j], gd=o.apart(a.D-b.D), ag=gd<0?-gd:gd; if(ag>18){ EN[q]=0; continue; }
      let g0=o.apart((a.Dl||0)-(b.Dl||0)), near=g0<0?-g0:g0, kM=near<ENG||ag<ENG?KA-1:-1; if(gd*g0<0&&ag>0.6){ near=0; if(kM<0) kM=KA; }   /* (the race has them the other way round already) */
      for(let k=KA;k<=KT;k++){ const x=DG[i*NK+(k&15)]-DG[j*NK+(k&15)]; if(!(x===x)) break; const g=o.apart(x), ab=g*g0<0&&Math.abs(g-g0)<40?0:g<0?-g:g; if(k>KA+4&&ab>0) break; if(ab<near) near=ab; if(kM<0&&ab<ENG) kM=k; g0=g; }
      if(EN[q]?near>REL&&ag>REL-0.2:near>ENG&&ag>ENG){ EN[q]=0; continue; }
      if(kM<0) continue;   /* (a bike's length apart all the way: nobody moves; the side they are on is remembered) */
      const f=gd<0||gd===0&&a.k>b.k, z=f?b:a, zi=f?j:i, sm=wrap((z.s||0)+(kM>=KA?clamp(o.apart(DG[zi*NK+(kM&15)]-(z.Dl||0)),0,70):0.36*Math.max(0,z.v||0))), hw=(C.hw[Math.round(sm/C.ds)%C.N]||4)-0.72;   /* (sm: where they meet: the place of the man ahead then) */
      if(!EN[q]){ SD[q]=f?side(rs,i,j,-ag,sm,hw,kM,0):-side(rs,j,i,-ag,sm,hw,kM,0); EN[q]=1; VT[q]=0; WX[q]=0; } else if(ag<2&&(a.lat-b.lat)*SD[q]<-0.4) SD[q]=-SD[q];   /* (level with each other nobody changes sides: where they are is where they stay. One crossed over in front of the other in a flight, and on the ground the agreed side sent both into each other: they pushed each other to a standstill, the whole tail of the field behind them) */ ND[q]=1;
      if(ag<3.2){ CN[i]++; CN[j]++; if(ag<2.4&&(a.lat-b.lat)*SD[q]<0.92){ a.lu=b.lu=1; } }
      const la=pl(a,i,sm), lb=pl(b,j,sm), s=0.5*clamp(ag/2.5,0,1); if(ON[i]===1){ EL[i]=Math.max(EL[i],Math.min(0,-hw-la)); EH[i]=Math.min(EH[i],Math.max(0,hw-la)); } if(ON[j]===1){ EL[j]=Math.max(EL[j],Math.min(0,-hw-lb)); EH[j]=Math.min(EH[j],Math.max(0,hw-lb)); }
      let d0=la-lb; if(ag<3.2){ const dn=pl(a,i,a.s||0)-pl(b,j,b.s||0); if((dn-d0)*SD[q]<0) d0+=(dn-d0)*clamp((3.2-ag)/0.8,0,1); if(ON[i]===1&&ON[j]===1){ const dt=a.lb-b.lb; if((dt-d0)*SD[q]<0) d0+=(dt-d0)*clamp((3.2-ag)/0.8,0,1); } }   /* (step 6: where they stand NOW counts as well as where they meet: in the hairpin at Columbus two lines crossed: a metre further on there was room for both, but here the man behind was sent right into the back of the man beside him, 24 cm deep; step 14: and where each of them STEERS to, a third of a second ahead of himself: on the way out of a hairpin the lines go across, the one half a length ahead was already sent to the middle and the one beside him still inwards: 58 cm between the two places where 91 were asked for) */
      PL[np]=d0; PI[np]=i; PJ[np]=j; PA[np]=ON[i]===2?0:ON[j]===2?1:gd<0?0.5+s:0.5-s; PN[np]=ag<3?1:0; const x=wide(rs,q,i,j,la,lb,sm,kM); WX[q]=WX[q]>0?WX[q]+(x-WX[q])*Math.min(1,dtc/300):x; PW[np]=SD[q]*WX[q]; PK[np]=kM; PS[np]=sm; PH[np]=hw; np++; }   /* (PA: i's share of the way: the man behind makes the room) */
    NP=np; for(let p=0;p<np;p++){ const i=PI[p], j=PJ[p], c=Math.max(CN[i],CN[j]), w=Math.min(ON[i]===1?rs[i].l1-rs[i].l0:9,ON[j]===1?rs[j].l1-rs[j].l0:9); PW[p]*=clamp(w/(c+0.6),WF,W); }
    for(let t=0;t<10;t++) for(let nr=0;nr<2;nr++){ let mv=false;   /* (the far pairs first: the ones who are beside each other have the last word) */
      for(let p=0;p<np;p++){ if(PN[p]!==nr) continue; const i=PI[p], j=PJ[p], w=PW[p], s=w<0?-1:1, v=w*s-(PL[p]+E[i]-E[j])*s; if(v<=1e-4||ON[i]===2&&ON[j]===2) continue; E[i]+=s*v*PA[p]; E[j]-=s*v*(1-PA[p]); mv=true; }
      if(mv) for(let i=0;i<n;i++) if(ON[i]===1){ if(E[i]>EH[i]) E[i]=EH[i]; else if(E[i]<EL[i]) E[i]=EL[i]; } }
    /* a side that does not work (the men there have moved, a new line, the edge of the track) while the two are not beside each other yet: asked again after a third of a second, at most once a second, and only for a clearly better one */
    for(let p=0;p<np;p++){ const i=PI[p], j=PJ[p], q=i*n+j, a=rs[i], b=rs[j], gd=o.apart(a.D-b.D), ag=gd<0?-gd:gd; if(ag<2.7){ VT[q]=Math.min(VT[q],0); continue; } const s=PW[p]<0?-1:1, v=(PL[p]+E[i]-E[j])*s; if(v>0.62){ VT[q]=Math.max(Math.min(VT[q],0),VT[q]-2*dtc); continue; }
      VT[q]+=dtc; if(VT[q]<330) continue; VT[q]=-700; const f=gd<0||gd===0&&a.k>b.k, w=f?side(rs,i,j,-ag,PS[p],PH[p],PK[p],SD[q]):-side(rs,j,i,-ag,PS[p],PH[p],PK[p],-SD[q]); SD[q]=w; }
    for(let i=0;i<n;i++) if(ON[i]===1) rs[i].le=E[i]; }
  /* his place across the track this picture: base = his own line (or a place he is sent to: the start's lanes, the side of the track for a man who gives way), ia..ib = the room there is */
  function put(r,base,ia,ib,sent){
    const P=r.lp, abs=!!(sent||!P||!P.n||r.yd&&r.yd.on||r.lz>0); if(r.le==null||!r.init) r.le=0;
    if(P&&P.nw){ P.nw=0; r.le=0; r.lnw=1; }                                                                  /* a new line, laid from where he is */
    else if(abs!==!!r.lab) r.le=abs?0:r.lat+carry(r.vl)-o.line(r,r.s);                                         /* (he gave way, or somebody did: the lane he is in now is his) */
    else if(!abs&&(r.lf<F-1||Math.abs(r.latT-r.ly0)>0.05)) r.le=r.lat+carry(r.vl)-o.line(r,r.s);               /* out of a flight, past a man on the ground, out of a touch: the same */
    r.lab=abs; r.lb=base; r.l0=ia; r.l1=ib; r.lf=F; return r.ly0=clamp(base+r.le,ia,ib); }
  /* over a jump: where he comes down (l = his own line there), clear of everybody on the whole way: a flight is a straight line, so it is asked at six moments of it who is within a bike's length then (the race's own clock) and where he will be
     across the track; on the side he is on now (or the side the two have agreed on) he keeps a bike's width from him */
  function land(C,r,s,l){ const i=r.k; if(!ND||i>=N||C!==C0||!ON[i]) return l; const S=wrap(s-r.s), v=Math.max(5,r.v||0), Tf=S/v, ct=o.ct(), all=o.riders(), l0=r.lat; if(!(S>2&&S<70)) return l;
    const dg=(k,ms)=>{ const x=ms/ST, a=Math.floor(x), q=k*NK, u=a<KA?KA:a>=KT?KT-1:a; if(KT<=KA) return NaN; return DG[q+(u&15)]+(DG[q+((u+1)&15)]-DG[q+(u&15)])*(x-u); };   /* (the race's distance of rider k at the clock's moment ms) */
    for(let t=0;t<3;t++){ let mv=false; for(let j=0;j<N;j++){ if(j===i||!ON[j]) continue; const b=all[j]; if(!b||b.crash||b.gone) continue; const g0=o.apart(b.D-r.D); if(g0>14||g0<-14) continue; const q=i<j?i*N+j:j*N+i, d0=o.apart(b.Dl-r.Dl), dn=l0-b.lat;
        const sg=ND[q]?(i<j?SD[q]:-SD[q]):dn>0?1:-1, w=ND[q]?1.0:0.86; let need=0;
        for(let k=1;k<=6;k++){ const f=k/6, ms=ct+f*Tf*1000; let g=o.apart(dg(j,ms)-dg(i,ms)); if(!(g===g)) g=d0; g+=g0-d0; if(g>2.35||g<-2.35) continue; const y=pl(b,j,wrap(r.s+f*S+g))+(b.fl&&b.air?0:b.le||0), x=w-sg*(l0+(l-l0)*f-y); if(x>0.01) need=Math.max(need,x/f); }
        if(need>0){ l+=sg*Math.min(need,2.5); mv=true; } } if(!mv) break; } return l; }
  return {step,put,land,dbg:()=>({EN:EN,ND:ND,SD:SD,E:E,DG:DG,KA:KA,KT:KT,ON:ON,N:N,NP:NP,PI:PI,PJ:PJ,PL:PL,PW:PW,PA:PA,EL:EL,EH:EH,PS:PS})}; }
