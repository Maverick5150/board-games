/* MOTOCROSS WAR 3D - THE LINE THROUGH EVERY TURN (point T, the CEO, 2026-12-26: "how the riders make the turns. Each one is different. They can really cut inside. Although cutting inside they would have to slow down for physics ... every race is
   different. Everything's different"). VIEW ONLY: where a rider is ALONG the track, his place, his time and every result stay the model's; this says only where ACROSS the track he rides. Before, everybody aimed at one line in every turn (0.36 of the half
   width to the outside, half a metre by rider). On the inside he covers less ground in the same time, so he really is slower there and quicker round the outside (race3d.js: his own path's speed feeds the lean, the brakes, the engine, the dirt).
   THE SEVEN WAYS THROUGH A TURN (u = across the track: +1 = the tightest inside there is, -1 = the top of the berm; at the way in, at two places in the turn, on the way out):
     M main    the deep rut everybody uses                                  B berm    wide in, high on the berm all the way round, gas on
     R middle  the rut inside of it                                         I inside  tight round the marker, slow, short, the bike turned on its rear wheel
     C cut     wide in, and cut under the man ahead on the way out          S square  late in, deep, the bike squared off, straight out
     D dive    up the inside on the brakes, across his nose, out wide
   WHO TAKES WHICH: his own favourite for this turn (who he is: r3d-riding.js, aggression, smoothness, corners; what the turn offers: how tight, how long, how high its berm), kept most laps with small changes; behind a man the line that man does not take; with
   a man on his rear wheel he closes the inside; on the last lap he dives. When the race's model lets him by in this turn the pass is ridden as one: up the inside and out in front of him, round the outside of a man who sits inside, or cut under him at the end.
   Seeded by race, rider, lap and turn. Decided once a turn, on the way in; no allocation in a normal frame. The follower in race3d.js (its limits on speed and force across the track) rides the line, the passing solver keeps the bikes apart. */
import {clamp,sstep} from "./r3d-util.js";
import {styleOf,digit} from "./r3d-riding.js";
import {shiftOf} from "./r3d-lean.js"; import {ahead as moundAhead,far as moundFar} from "./r3d-mound.js";
const LOOK=2.7, LEAD=0.36, RATE=2.15, RATE_S=1.45;   /* how long before a turn the way through it is picked (s: the race knows its next 4 s); the follower's lag (s); how fast a planned line may cross the track (m/s): in a turn, on a straight */
/*            way in  turn1  at   turn2  at    out */
const WAY={ M:[-0.32,-0.38,0.35,-0.36,0.70,-0.30], R:[-0.05, 0.08,0.35, 0.06,0.70,-0.10], B:[-0.55,-0.88,0.38,-0.90,0.72,-0.72], I:[0.20,0.86,0.40,0.84,0.66,0.25],
            C:[-0.80,-0.72,0.36, 0.35,0.78, 0.62], S:[-0.50,-0.66,0.42, 0.22,0.74, 0.12], D:[0.55,0.82,0.30,0.10,0.70,-0.62],
            /* number 16 (a race whose model rides the lines, tm.rc.v===2): O round the outside, high on the berm, gas on, he is out ahead; N the dive that is given up (in beside him, then back in line); W a mistake: wide in the turn */
            O:[-0.60,-0.84,0.38,-0.88,0.72,-0.40], N:[0.40,0.78,0.30,0.00,0.62,-0.35], W:[-0.35,-0.95,0.36,-1.00,0.70,-0.85] };
const TRY=["whoops","triple","gas","inside","under","wide","outside"];   /* the kinds of racecraft.js (index = KIND): the picture needs the last four */
const SEP_IN=2.0, SEP_OUT=2.3;   /* two bikes side by side in a turn: the gap between their lines (m) */
const KS=["M","R","B","I","C","S"], W=new Float64Array(6);

/* the turns of a course (once a course) */
/* THE LINE AT THE END OF LAP 1 (the motion audit, 2026-12-27): lap 1 maps race distance to the loop with the start's own length (course.js atD), lap 2 on from the loop's zero; on a stadium the two did not meet: the whole field hopped
   12 to 19 cm forward in ONE picture as every rider crossed the line (a speed of 30 m/s for a sixtieth of a second, at 18). The gap is closed once, softly, over the last 90 m of lap 1: drawn only (the model's places, times and the saved races
   stay as they are; at most a fifth of a metre over ninety, 0.2 % of the speed). seamS(C, D, s, onStart) -> the loop position to draw */
export function seamS(C,D,s,onStart){
  if(onStart||!(C.D1>0)||D>=C.D1||D<C.D1-90) return s;
  let e=C.sE; if(e==null){ const L=C.L, end=(C.join||0)+(C.D1-(C.Ls||0))*(C.k1||1); e=((L-end)%L+L)%L; if(e>L/2) e-=L; C.sE=Math.abs(e)<1?e:0; e=C.sE; }
  if(!e) return s; const u=clamp((D-(C.D1-90))/90,0,1); return s+e*u*u*(3-2*u); }
export function turnsOf(C,Co){
  const N=C.N, ds=C.ds, L=C.L, q=i=>((i%N)+N)%N, T=[]; let i0=0; while(i0<N&&Math.abs(C.k[i0])>1/30) i0++; if(i0>=N) return T;
  for(let a=0;a<N;a++){ const k0=C.k[q(i0+a)]; if(Math.abs(k0)<=1/30) continue; const sg=k0>0?1:-1; let e=a, gap=0, turn=0, kM=0, m=0, mw=0, bk=0;
    for(let b=a;b<a+N;b++){ const k=C.k[q(i0+b)]*sg; if(k>1/30){ e=b; gap=0; } else if(k<-1/30||(gap+=ds)>3) break; const w=Math.max(0,k); turn+=w*ds; m+=w*(b-a)*ds; mw+=w; if(k>kM) kM=k; bk=Math.max(bk,C.bank[q(i0+b)]); }
    if(turn>0.35){ const s0=q(i0+a)*ds, len=(e-a)*ds; T.push({a:s0,b:Co.wrap(C,s0+len),len:len,sg:sg,turn:turn,R:1/kM,apex:mw>0?m/mw/Math.max(1,len):0.5,hw:C.hw[q(i0+((a+e)>>1))],bank:bk,pre:60,nx:60}); }
    a=e; }
  /* the last touch before it, the foot of the next jump after it */
  for(const K of T) for(const A of C.arcs||[]){ const u=Co.wrap(C,K.a-A.b); if(u<K.pre&&u<L/2) K.pre=u;
    let f=0; while(f<9&&C.F[q(Math.round((A.a-f)/ds))]>0.08) f+=0.5; let e=Co.wrap(C,A.a-K.b); if(e>L-K.len) e-=L; const d=e-Math.max(3,f)-4.5; if(d<K.nx) K.nx=Math.max(d,-0.45*K.len); }   /* (N1: a jump right at the end of the turn counts too: he is straight again before its face) */
  return T; }

/* THE BLUE FLAG (the CEO, 2026-12-26: "out of respect, the riders who are getting lapped would move over and let the leaders go"). VIEW ONLY too. A man with somebody a lap (or more) up on him coming from behind is shown the blue flag (r3d-crew.js reads st.blue), looks
   over his shoulder, leaves the racing line two or three seconds before the other one is on him, for the side where he will not go, sits up and shuts the gas for a moment, rides at the edge until he and everybody close behind him on that lap are by, then takes his
   own line again. In a turn he goes wide and leaves the inside, or stays tight when the leader rides the berm; right before a jump's face, in the air and in the whoops he holds his lane. One in eight sees it late (one in four when he fights for his own place in the
   last laps): then the leader has to find a way round him. A man on the lead lap moves over for nobody.
   r.yd = {on, by: whose, sd: the side he goes to (-1 left, 1 right), y: where to (m), blue: 0..2, late ..}; r.yl = how far behind his schedule he lets himself fall for it (m; race3d.js's speed plan): the other one is by in two or three seconds and he stays behind him */
const FARB=34, YSEP=1.95;
/* how far a man still drifts across the track before his sideways speed is gone (m): where a new line starts, where a landing leaves him (N1: no hook at the start of a line) */
/* from the place where the tyres meet the dirt to the one where the middle of the bike comes down (r3d-leap.js: half a wheelbase; on the long measured landings outdoors less; on a ramp built there, r3d-catch.js, the half again) */
export const tail=A=>A.real&&!A.ct?0.3:0.74;
export const carry=v=>clamp((v||0)*Math.abs(v||0)/5.2,-1,1);
const fA={}, fB={};

/* (number 20: how a rut of depth d (m) changes the wish for a line: a shallow clean one holds the wheels (a little keener), over ten centimetres it is a chore, and a smooth rider (cn) leaves it sooner) */
const rutF=(d,cn)=>d<0.10?1+0.35*sstep(0.01,0.05,d)*(0.5+cn):1.35*Math.exp(-(d-0.10)/0.05*(0.6+cn));

/* o = {Co, walk(seat, ms) -> laps + phase | null, ct() ms, key() the race, name(k), len() laps, apart(d)} */
export function createLines(o){
  const Co=o.Co, API={off:false,noYield:false,yields:0}; let C0=null, T=[];   /* (off, noYield: tests only) */
  function byK(ord,k){ if(k>=0) for(let i=0;i<ord.length;i++) if(ord[i].k===k) return ord[i]; return null; }
  function gapAt(C,x,r,ms){ const a=o.walk(x.seat,ms), b=o.walk(r.seat,ms); if(a==null||b==null) return -1e9; const d=a-b; return (d-Math.round(d))*C.L; }   /* (how far x will be past r then, m) */
  /* who a lap up is on his way past him: 0 nobody, 1 in sight (the flag), 2 time to move over; Y.by = the nearest of them */
  function coming(C,r,ord,Y){ const ct=o.ct(); let w=0, b2=-1, g2=-1e9, b1=-1, g1=-1e9;
    for(let i=0;i<ord.length;i++){ const x=ord[i]; if(x===r||x.crash||x.gone||x.ex||x.mpr==null||x.mst!=="run"||x.mpr-r.mpr<0.5) continue; const g=o.apart(x.D-r.D); if(g>2.6||g<-FARB-12) continue;
      const soon=g>-5||g>-10&&Y.on||gapAt(C,x,r,ct+3000)>-3; if(soon){ w=2; if(g>g2){ g2=g; b2=x.k; } } else if(g>-FARB&&gapAt(C,x,r,ct+6500)>-3){ if(!w) w=1; if(g>g1){ g1=g; b1=x.k; } } }
    Y.by=b2>=0?b2:b1; return w; }
  /* ---- OVER A JUMP (N1, step 5: "the natural flow of things"). In the air nobody can steer, so the way a man flies is made on the ramp; outdoors the road often bends under a jump. Before, he was let off the lip straight down the road and then turned by five to nine degrees in one
     picture, towards the place where his line runs on the other side: the whole field jerked sideways at the same lips, lap after lap. Now he STEERS FOR IT ON THE RUN-UP, as late as a calm hand can (1.8 m/s2 across the track), until the way he has is the straight line to where he
     wants to come down (aim); at the lip land() asks for that place again and finds it straight ahead of him. ---- */
  /* the lip and the landing seen from above: U, W = from the middle of the road at s0 to the middle at s1, along and across the way at s0; D = how far the road turns under the flight */
  function chord(C,s0,s1,X){ const a=Co.frame(C,s0,fA), b=Co.frame(C,s1,fB), c=Math.cos(a.th), s=Math.sin(a.th), x=b.x-a.x, z=b.z-a.z; let D=b.th-a.th; while(D>Math.PI) D-=2*Math.PI; while(D<-Math.PI) D+=2*Math.PI; X.U=x*c+z*s; X.W=z*c-x*s; X.D=D; X.c=Math.cos(D); X.s=Math.sin(D); return X; }
  /* where he wants to come down (m beside the middle at s) when he leaves the lip l0 beside it: on his own line there (a man who gives way, or who goes by one: in the lane he is sent to), short of it by what he still drifts on after the touch, clear of the men beside him
     (o.room, r3d-lanes.js); right before a hairpin where there is room, never at the marker */
  function goal(C,r,s,l0,X,v){ const hw=C.hw[Math.round(s/C.ds)%C.N]-0.7, Y=r.yd&&r.yd.on?r.yd:null, T0=Y?Y.sd*Math.min(Y.mx,hw-0.2):r.lz>1?r.lzy:at(C,r,s)+(r.le||0); let l=T0;
    for(let q=0;q<4;q++){ const u=out(X,l0,l,v); l=(l+T0-clamp(u*Math.abs(u)/5.2,-1.8,1.8))/2; }   /* (what he drifts on is as much as it is: capped at one metre and at eleven degrees it brought the hard ones down half a metre from the edge at 3 m/s) */
    if(!Y&&!(r.lz>0)&&o.room) l=o.room(C,r,s,l);
    if(T.length){ const K=T[near(C,s)]; if(Co.wrap(C,K.a-s)<=9){ const w=clamp(K.R-3.95,0.1,9); l=K.sg>0?Math.min(l,w):Math.max(l,-w); } }
    for(let q=0;q<3;q++){ const u=out(X,l0,l,v), a=u>0?l:-l, m=a+u*u/14+0.05*Math.abs(u)-hw-0.2; if(m>0) l-=(u>0?m:-m)/1.5; }   /* (N1, step 14: whatever sends him there, he comes down where he can still stop drifting before the edge) */
    return clamp(l,-hw,hw); }
  /* how fast across the road there he comes down at l when he leaves the lip at l0 (m/s, + = to the right) */
  function out(X,l0,l,v){ return Math.tan(clamp(Math.atan2(X.W+X.c*l-l0,X.U-X.s*l)-X.D,-0.45,0.45))*v; }
  /* on the way to the ramp, once a picture: true = steer (r.av: how fast across the track he has to go at the lip, r.at: how long until then, s) */
  function aim(C,r,wb){ const v=r.v||0, as=C.arcs; if(API.off||!as||!(v>6)||!r.init||r.rem||r.air||r.roll){ r.aA=null; return false; }
    const s=r.s+wb/2; let A=null, dl=1e9; for(let i=0;i<as.length;i++){ const u=Co.wrap(C,as[i].a-s); if(u<dl){ dl=u; A=as[i]; } } const M=moundAhead(r,C,Co); if(M&&M.c-M.u<dl){ dl=Math.max(0,M.c-M.u); A=M; }   /* (N1, step 14: he did not clear this jump and will hop off its last mound: that is a flight too, and behind Columbus' whoops and at Anaheim it ends in a bend) */
    if(!A||dl>1.3*v){ r.aA=null; return false; }
    turns(C); const tl=Math.max(0.05,dl/v), vl=r.vl||0, t=o.ct(), X=r.aX||(r.aX={U:1,W:0,D:0,c:1,s:0,e:0}); if(r.aA!==A) r.aG=false;   /* (X.e, r.eS: a man who leaves the ground leaning comes down that much further to that side: r3d-lean.js) */
    if(r.aA!==A||!(Math.abs(t-r.aU)<120)&&!(r.aG&&tl<0.35)){ r.aA=A; r.aU=t; let s0,s1; if(A===M){ s0=Co.wrap(C,M.a+M.c); SH.a=s0; SH.b=s1=Co.wrap(C,s0+moundFar(C,Co,M,v)); SH.vx=v/(C.rate||1); chord(C,s0,s1,X); X.e=shiftOf(C,Co,SH); }
      else { const N=r.jN; s0=Co.wrap(C,A.a-wb/2); s1=Co.wrap(C,A.a+(N&&N.A===A&&N.lap===r.lapN&&N.dF>2?N.dF:A.b-A.a)+tail(A)); chord(C,s0,s1,X); if(A.xe==null) A.xe=shiftOf(C,Co,A); X.e=A.xe; }   /* (N.dF: where this jump of his ends, race3d.js) */
      r.aT=goal(C,r,s1,r.lat+vl*tl+X.e,X,v); }
    const w=Math.max(0.5,(r.fr?r.fr.hw:4)-0.7), vw=clamp(v*(X.W+X.c*r.aT-r.lat-X.e-vl*tl/2)/(X.U-X.s*r.aT+v*tl/2),2*(-w-r.lat)/tl-vl,2*(w-r.lat)/tl-vl);   /* (he moves over on the run-up too: that counts; never off the track) */
    if(!r.aG&&Math.abs(vw-vl)<1.8*tl&&tl>0.22) return false; r.aG=true; r.av=vw; r.at=tl; r.aZ=t; return true; }
  /* at the lip: where he comes down, straight on (but for the little that was left to steer) */
  const XL={}, SH={a:0,b:0,vx:1}; function land(C,s,d,r,l){ if(API.off||!r.init) return l; turns(C); const v=Math.max(5,r.v||0), X=chord(C,r.s,s,XL), k=clamp((r.vl||0)/v,-0.25,0.25), on=(k*X.U-X.W+r.lat+(r.eS||0))/(X.c+k*X.s), e=Math.abs(o.ct()-(r.aZ==null?-1e9:r.aZ))<200?0.02:0.05, hw=C.hw[Math.round(s/C.ds)%C.N]-0.7;
    return clamp(on+clamp(goal(C,r,s,r.lat,X,v)-on,-e*d,e*d),-hw,hw); }
  /* which side he leaves the line for */
  function side(C,r,B,ord,hw){
    for(let i=0;i<ord.length;i++){ const x=ord[i]; if(x!==r&&x.yd&&x.yd.on&&x.yd.by===B.k&&Math.abs(o.apart(x.D-r.D))<14) return x.yd.sd; }   /* (two who fight each other both give way, to the same side) */
    const v=Math.max(5,r.v||0), g=-o.apart(B.D-r.D), dl=r.lat-B.lat; if(g<4&&Math.abs(dl)>0.7) return dl>0?1:-1;   /* (he is there already: never across his nose) */
    if(T.length){ const j=near(C,r.s), K=T[j], d=Co.wrap(C,K.a-r.s), inIt=d>C.L*0.5;
      if(inIt||d<3.2*v){ if(inIt&&g<9&&Math.abs(r.lat)>0.32*hw) return r.lat>0?1:-1; const k=B.lp&&B.lp.C===C&&B.lp.for===j?B.lp.k:"", high=k!==""&&WAY[k][1]<-0.6&&WAY[k][3]<0; return high&&K.R>6?K.sg:-K.sg; } }
    if(Math.abs(dl)>0.9) return dl>0?1:-1; if(Math.abs(r.lat)>0.4) return r.lat>0?1:-1; return Co.hash(o.key()+"|side|"+r.seat+"|"+(r.lapN|0))&1?1:-1; }
  function way(C,r,ord,hw,tg){ let Y=r.yd; const t=o.ct()/1000; r.yl=0;
    if(r.mpr==null||r.mst!=="run"||r.rem||!r.init){ if(Y){ Y.on=false; Y.w=Y.blue=0; } return tg; }
    if(!Y) Y=r.yd={on:false,by:-1,sd:0,y:0,blue:0,w:0,n:r.k%7,t0:-9,off:0,late:false,seen:0,hold:null,lq:1e9,ls:-1,lt:-9,l2:false,mine:0,lb:-1,b2:-1,t1:-99,mx:9,g:{k:4,e:0,t:0,s:1,rx:0,hon:0}};
    if(++Y.n%7===0) Y.w=coming(C,r,ord,Y); Y.blue=Y.w; const B=byK(ord,Y.by), g=B?o.apart(B.D-r.D):-99;
    if(Y.w&&B&&!Y.seen){ Y.seen=1; let fight=false; if((r.lapN|0)>=o.len()-2) for(let i=0;i<ord.length;i++){ const x=ord[i]; if(x!==r&&!x.crash&&x.mpr!=null&&Math.abs(x.mpr-r.mpr)<0.5&&Math.abs(o.apart(x.D-r.D))<12) fight=true; }
      Y.late=Co.hash(o.key()+"|blue|"+r.seat+"|"+Math.round(B.mpr-r.mpr)+"|"+B.seat)%8<(fight?2:1); Y.lq=Y.late?1e9:t; Y.l2=false; }
    if(!Y.on){ if(Y.w===2&&B&&(!Y.late||g>-3.2)){ Y.on=true; Y.t0=t; Y.off=0; Y.sd=side(C,r,B,ord,hw); if(Y.late) Y.lq=t; else if(Y.ls<0&&Y.lq>1e8&&t-Y.lt>1.6) Y.lq=t+0.2; API.yields++; } else if(!Y.w) Y.seen=0; }
    else if(Y.w<2){ if(++Y.off>18&&t-Y.t0>0.9){ Y.on=false; Y.seen=0; Y.t1=t; Y.lb=Y.b2; } } else Y.off=0;
    if(Y.on){ if(B) Y.b2=Y.by; const v=Math.max(5,r.v||0), K=T.length?T[near(C,r.s)]:null; let y=Y.sd*(hw-0.85); if(K){ const d=Co.wrap(C,K.a-r.s); if(d>C.L*0.5||d<1.7*v) y=Y.sd*K.sg>0?Y.sd*clamp(Math.min(K.hw-0.75,K.R-4.1),0.3,hw-0.75):Y.sd*(K.hw-0.75); }
      Y.mx=9; for(let i=0;i<ord.length;i++){ const x=ord[i]; if(x!==r&&!x.crash&&!x.gone&&x.lat!=null&&Math.abs(o.apart(x.D-r.D))<3.4&&(x.lat-r.lat)*Y.sd>0) Y.mx=Math.min(Y.mx,Math.max(0,x.lat*Y.sd-1.2)); } if(y*Y.sd>Y.mx) y=Y.sd*Y.mx;   /* (somebody rides at that edge already: beside him, not into him) */
      const tag=r.fr?r.fr.tag:""; let hold=!!r.air||tag==="whoops"; if(!hold&&tag!=="rhythm"){ const as=C.arcs||[]; for(let i=0;i<as.length;i++) if(Co.wrap(C,as[i].a-r.s)<4.5+0.22*v){ hold=true; break; } }   /* (he holds his lane there) */
      if(hold){ if(Y.hold==null) Y.hold=r.lat+clamp((r.vl||0)*0.3,-0.6,0.6); y=Y.hold; } else Y.hold=null;
      Y.y=y; if(B&&g>-13) r.yl=clamp(o.apart(r.Dl-B.Dl)+(B.sb||0)+3.6,0,5.2); return y; }
    if(Y.lb>=0){ const X=byK(ord,Y.lb), d=X?o.apart(X.D-r.D):-9, w=X?o.apart(r.Dl-X.Dl)+(X.sb||0)+3.6:0; if(d>0.8&&d<9&&w>0&&t-Y.t1<12) r.yl=Math.min(w,5.2); else Y.lb=-1; }   /* (he is by: he stays behind him until the race's own clock has them in that order) */
    /* the one who goes by takes the free side of a man who gives way */
    r.lz=0; for(let i=0;i<ord.length;i++){ const x=ord[i], z=x.yd; if(x===r||!z||!z.on||x.crash||x.mpr==null||r.mpr-x.mpr<0.5) continue; const d=o.apart(x.D-r.D); if(d<-2.6||d>17) continue; if(z.sd>0) tg=Math.min(tg,Math.max(0.75-hw,Math.min(x.lat,z.y)-YSEP)); else tg=Math.max(tg,Math.min(hw-0.75,Math.max(x.lat,z.y)+YSEP)); r.lz=2; r.lzy=tg; }
    return tg; }
  /* what the picture shows of it: the marshals read st.blue, his head turns, he sits up (r3d-rider-pose.js gesture 4). Called once a picture, after the other hands' gestures */
  function state(r,st,dt){ const Y=r.yd; st.blue=Y&&!r.ex&&!r.crash?Y.blue:0; if(!Y||r.ex||r.crash||st.home) return; const G=Y.g, t=o.ct()/1000, calm=!r.air&&Math.abs(st.lean||0)<0.62&&!(st.whoop>0.1);
    if(dt>0) G.rx+=((Y.on&&calm?0.75:0)-G.rx)*Math.min(1,dt*3.2);
    if(Y.ls<0){ G.e=0; if(Y.blue&&calm&&t>=Y.lq){ Y.ls=t; Y.lq=1e9; const B=Y.on?Y.sd:0; G.s=(B||(r.lat>0?1:-1))>0?-1:1; } }   /* (over the shoulder on the open side) */
    if(Y.ls>=0){ const u=t-Y.ls; G.t=u; G.e=sstep(0,0.20,u)*(1-sstep(0.62,0.92,u)); if(u>0.95||u<0){ Y.ls=-1; Y.lt=t; G.e=0; if(Y.blue&&!Y.l2){ Y.l2=true; Y.lq=t+1.1; } } }
    if((G.e>0.002||G.rx>0.01)&&!st.trk){ st.ges=G; st.toOK=false; Y.mine=1; } else if(Y.mine){ Y.mine=0; if(st.ges===G) st.ges=null; } }

  /* ---- NUMBER 16: THE LINE THE MODEL CHOSE (racecraft.js, tm.rc.v===2). A try of the kind inside / outside / under / wide is the model's: who, which kind, how it ends (res 0 near miss, 1 made, 2 fall), when it started
     (t0) and when it ended (t1; open = not yet), in which turn (tn: the index in MX.Craft.turns, = the index of the turns found here; when the record has none, the turn nearest to the place x of the try). ---- */
  function rcTm(){ const tm=o.tm&&o.tm(); return tm&&tm.rc&&tm.rc.v===2?tm:null; }
  function recsOf(tm,seat){ const out=[], seen={};
    const push=(a,d,kind,res,t0,t1,tn,x)=>{ if(a!==seat&&d!==seat) return; if(kind!=="inside"&&kind!=="outside"&&kind!=="under"&&kind!=="wide") return; const key=a+"|"+d+"|"+t0; if(seen[key]) return; seen[key]=1; out.push({a:a,d:d,kind:kind,res:res|0,t0:t0,t1:t1,tn:tn,x:x}); };
    const E=tm.ev||[]; for(let i=0;i<E.length;i++){ const L=E[i].ev||[]; for(let q=0;q<L.length;q++){ const e=L[q]; if(e.e!=="try") continue; push(e.a,e.d,e.kind,e.res,e.t0!=null?e.t0:e.t,e.res===2?(e.t0!=null?e.t0:e.t)+4000:e.t,e.tn,e.x); } }
    const R=tm.r||[]; for(let a=0;a<R.length;a++){ const at=R[a]&&R[a].at; if(at) push(a,at[0],TRY[at[2]],at[3],at[4],null,at[8],at[5]); }
    return out; }
  /* the turn a try belongs to: its own tn; none given: the turn that holds its place (or lies next to it) */
  function turnOfRec(C,rec){ if(rec.tn!=null) return rec.tn; if(rec.x==null||!o.dOf) return -1; let D=0; try{ D=o.dOf(rec.x/1e5); }catch(e){ return -1; } if(!(D>=0)) return -1; let bj=-1, bd=1e9;
    for(let j=0;j<T.length;j++){ const K=T[j], u=Co.wrap(C,D-K.a), dd=u<=K.len?0:Math.min(u-K.len,C.L-u); if(dd<bd){ bd=dd; bj=j; } } return bd<30?bj:-1; }
  /* which try of the model is on in this turn for this rider, and what each of the two rides then: {k, pk, att, rec, other} or null */
  function rcPick(C,r,j,tMid){ const tm=rcTm(); if(!tm) return null; const L=recsOf(tm,r.seat); let best=null;
    for(let i=0;i<L.length;i++){ const rec=L[i], t1=rec.t1==null?rec.t0+12000:rec.t1; if(tMid<rec.t0-1500||tMid>t1+2500) continue; if(turnOfRec(C,rec)!==j) continue; if(!best||rec.t0<best.t0) best=rec; }
    if(!best) return null; const att=best.a===r.seat, R=best.res, ki=best.kind; let k, pk;
    if(ki==="inside"){ if(att){ k=R===0?"N":"D"; pk=R===0?"I":"M"; } else { k=R===0?"I":"M"; pk=R===0?"N":"D"; } }          /* (the door shut: he is on the inside himself; the door open: he leaves the inside) */
    else if(ki==="outside"){ if(att){ k="O"; pk=R===0?"M":(K0(C,j).R<14?"I":"R"); } else { k=R===0?"M":(K0(C,j).R<14?"I":"R"); pk="O"; } }   /* (he is on the inside of the man who rails round the outside) */
    else if(ki==="under"){ if(att){ k="C"; pk=R===0?"M":"S"; } else { k=R===0?"M":"S"; pk="C"; } }                           /* (he went in too deep: the other cuts under him on the way out) */
    else { if(att){ k="D"; pk="W"; } else { k="W"; pk="D"; } }                                                                /* (wide: the one who made the mistake runs wide, the other takes what it gives him) */
    return {k:k,pk:pk,att:att,rec:best,kind:ki,seat:att?best.d:best.a}; }
  function K0(C,j){ return T[j]||{R:30}; }
  function turns(C){ if(C0!==C){ C0=C; T=turnsOf(C,Co); } return T; }
  function near(C,s){ let j=-1, d=1e9; for(let i=0;i<T.length;i++){ const u=Co.wrap(C,T[i].b-s); if(u<d){ d=u; j=i; } } return j; }
  /* the target across the track (m, + = right) for a rider on the lap; base = where he would be without a plan */
  function target(C,r,ord,hw,base){ turns(C); const y=API.off?base:line(C,r,ord,hw,base); return API.noYield?y:way(C,r,ord,hw,y); }
  function line(C,r,ord,hw,base){
    if(!T.length) return base; const s=r.s, v=Math.max(5,r.v||0); let P=r.lp;
    if(!P||P.C!==C||!r.init||r.rem) P=r.lp={C:C,j:0,n:0,s0:s,D:0,u:new Float64Array(8),y:new Float64Array(8),k:"",k0:"",for:-1,hd:-1,att:0,lap:0,slip:1,rt:4,sl:0,fin:0,nw:0};
    P.j=near(C,s); const K=T[P.j];
    /* (N1, the CEO, 2026-12-27: "they got to stop zigzagging and go straight and move forward") ONE LINE FOR A STRAIGHT: the way through the next turn is picked as soon as the last one is behind him, and he rides one straight line from where he
       comes out to where he goes in (before: a lane of his own right after the turn, and 9 to 22 m before the next one across the track again). On the way in the plan is looked at once more: only a real reason changes the way (the race's own
       pass or try, a man on his wheel, the last lap, a lapped man), and a man who was moved off his line by traffic goes into the turn from the lane he holds */
    if(!r.air){ const d=Co.wrap(C,K.a-s), inIt=d>C.L*0.5, ap=Math.min(clamp(1.35*v,9,22)+LEAD*v,Math.max(1.5,K.pre-0.2)), near2=inIt||d<ap;
      if(P.for!==P.j||r.D-P.D>C.L*0.5){
        if(inIt||d<clamp(LOOK*v,16,48)){ plan(C,r,K,ord,inIt?-Co.wrap(C,s-K.a):d,v,hw,0); P.fin=near2?1:0; }
        else if(P.hd!==P.j||r.D-P.D>C.L*0.5) hold(C,r,v,hw); }   /* (a long straight: straight on in the lane he came out in, until the race has decided who is where in the next turn: then one line to its way in) */
      else if(!P.fin&&near2){ if(!inIt) plan(C,r,K,ord,d,v,hw,1); P.fin=1; } }
    if(!P.n) return base;
    return knot(P,Co.wrap(C,s-P.s0+4)-4+LEAD*v); }
  function hold(C,r,v,hw){ const P=r.lp, U=P.u, V=P.y, w=Math.max(0.5,hw-0.75); P.s0=r.s; P.D=r.D; P.hd=P.j; U[0]=0; V[0]=r.lat; U[1]=0.7*v; V[1]=clamp(r.lat+carry(r.vl),-w,w); P.n=2; P.sl=0; P.fin=0; P.nw=1; P.att=0; }
  /* the line laid down, u m on from where it was laid; its first piece on a straight (P.sl): straight, eased in and out over a few metres */
  function knot(P,u){ const U=P.u, Y=P.y; if(u<=U[0]) return Y[0]; for(let i=1;i<P.n;i++) if(u<U[i]){ const w=(u-U[i-1])/(U[i]-U[i-1]); if(i===1&&P.sl){ const e=clamp(7/U[1],0.04,0.4), k=1/(2*e*(1-e)); return Y[0]+(Y[1]-Y[0])*(w<e?w*w*k:w>1-e?1-(1-w)*(1-w)*k:(w-e/2)/(1-e)); } return Y[i-1]+(Y[i]-Y[i-1])*w*w*(3-2*w); }
    return Y[P.n-1]; }
  /* his own line at the loop's place s (no lead); a rider without one: where he is */
  function at(C,r,s){ const P=r.lp; return P&&P.C===C&&P.n?knot(P,Co.wrap(C,s-P.s0+4)-4):r.lat; }
  /* re = the second look on the way in: the way he has already is kept unless there is a reason (0: a new line) */
  function plan(C,r,K,ord,d,v,hw,re){
    const P=r.lp, off=re?Math.abs(r.lat-at(C,r,r.s)):0, k1=re&&off<0.8?P.k:"", j=P.j, lap=r.lapN|0, seat=r.seat, H=Co.hash(o.key()+"|line|"+seat+"|"+lap+"|"+j), HF=Co.hash(o.key()+"|fav|"+seat+"|"+j), q=(h,n)=>((h>>>n)&255)/255;
    const st=styleOf(o.name(r.k)), hm=Co.hash("man|"+(o.name(r.k)||seat)), ag=digit(st,0)?digit(st,0)/10:0.30+0.5*q(hm,3), sm=digit(st,1)?digit(st,1)/10:0.30+0.5*q(hm,9), cn=digit(st,4)?digit(st,4)/10:0.35+0.4*q(hm,15);
    const sg=K.sg, wO=Math.max(0.6,K.hw-0.72), wI=clamp(Math.min(K.hw-0.65,K.R-3.15),0.25,wO), u0=r.lat*sg>=0?r.lat*sg/wI:r.lat*sg/wO;
    const vr=clamp(v/Math.max(3,C.v[Math.round(r.s/C.ds)%C.N]),0.6,1.5), vAt=u=>Math.max(4,C.v[Math.round(Co.wrap(C,r.s+u)/C.ds)%C.N]*vr), tm=(a,b)=>Math.max(0,b-a)/((vAt(a)+vAt((a+b)/2)+vAt(b))/3);
    const dp=Math.max(0,d), tA=tm(0,dp), tB=tA+tm(dp,d+K.len);
    /* what the turn offers and what he likes */
    const tight=1-sstep(11,26,K.R), long=sstep(1.1,2.2,K.turn), berm=sstep(0.15,0.9,K.bank), am=Math.max(0.45,1-0.55*sstep(16,40,K.R));
    W[0]=1.15; W[1]=0.50; W[2]=(0.30+0.85*berm)*(0.45+0.95*sm); W[3]=(0.20+0.70*tight)*(0.45+0.95*ag); W[4]=0.50*long*(0.35+0.95*cn); W[5]=0.45*long*(0.35+0.5*cn+0.5*ag);
    /* who is round him: the man ahead, the man behind, how many beside him */
    let A=null, B=null, gA=1e9, gB=1e9, n=0; for(let i=0;i<ord.length;i++){ const x=ord[i]; if(x===r||x.crash||x.gone||x.ex) continue; const g=o.apart(x.D-r.D); if(Math.abs(g)<6) n++; if(g>=0&&g<gA&&!(g===0&&x.k>r.k)){ gA=g; A=x; } else if(g<0&&-g<gB){ gB=-g; B=x; } }
    const kA=A&&gA<1.1*v+3&&A.lp&&A.lp.C===C&&A.lp.for===j?A.lp.k:"", beA=!!A&&gA<4.5&&Math.abs(A.lat-r.lat)>0.45, inA=beA?(A.lat-r.lat)*sg>0:kA?WAY[kA][1]>0.3:A?A.lat*sg>0.8:false, inB=!!B&&gB<4.5&&(r.lat-B.lat)*sg>0.45;   /* (beA, inB, N1: side by side already: the side he is on counts) */
    /* the race's own truth: who comes past whom before the turn is over (0 = nobody; 1 = by its middle; 2 = by its end) */
    const swap=(x,y)=>{ if(!x||!y||x.mst==="down"||y.mst==="down") return 0; const t=o.ct(), f=(z,dt)=>o.walk(z.seat,t+dt*1000), dl=dt=>{ const a=f(x,dt), b=f(y,dt); if(a==null||b==null) return -1; const e=a-b; return e-Math.round(e); }; return dl(tA+(tB-tA)*0.55)>0?1:dl(tB+0.5)>0?2:0; };
    const over=gA<9&&A?swap(r,A):0, bL=B&&B.mpr!=null&&r.mpr!=null&&B.mpr-r.mpr>0.5, under=gB<9&&B&&!bL?swap(B,r):0, last=lap>=o.len(), e=q(H,8), free=A&&gA<26&&A.yd&&A.yd.on&&r.mpr-A.mpr>0.5?-A.yd.sd*sg:0; let k="", att=0, RP=null, CL=null;
    if(rcTm()){ RP=rcPick(C,r,j,o.ct()+500*(tA+tB));   /* (number 16: the model's own try in this turn) */
      if(!RP&&!re&&(!A||gA>14)&&(!B||gB>14)&&o.craft&&o.craft()&&o.craft().line){ try{ const w=o.craft().line(o.G(),r.seat,lap,j); if(w) CL=w[0]<0?"O":w[0]>0?(K.R<20?"I":"R"):"M"; }catch(e){ CL=null; } } }   /* (alone in the turn: the way the model gave him) */
    if(RP){ k=RP.k; att=RP.att?1:-1; }
    else if(CL){ k=CL; att=0; }
    else if(free){ att=3; k=free>0?(e<0.45?"I":e<0.80?"R":"D"):(e<0.60?"B":"M"); }   /* (a lapped man has moved over: the side he left free) */
    else if(over&&n<5){ att=1; k=inA?(over===2&&e<0.45?"C":"B"):over===1?(e<0.78?"D":"I"):(e<0.50?"C":e<0.85?"D":"I"); }   /* (he gets by in this turn: that is how) */
    else if(under&&n<5){ k=inB?(e<0.6?"I":"R"):e<0.45?"M":e<0.80?"B":"S"; att=-1; }   /* (somebody comes by: the door he leaves open) */
    else if(!re&&last&&A&&gA<0.8*v&&n<4&&e<0.30+0.5*ag){ k=inA?"C":e<0.22+0.3*ag?"D":"C"; att=2; }   /* (the last lap: he tries, whatever comes of it) */
    else if(!re&&B&&!bL&&gB<0.55*v&&n<4&&e<0.10+0.30*ag){ k=e<0.03+0.13*ag?"I":"R"; att=-2; }   /* (a man on his rear wheel: he shuts the inside) */
    else if(k1){ k=k1; att=P.att; }
    else {
      /* his favourite for this turn; behind a man the other line; in the pack the one nearest to where he is */
      let fv=0, fb=-1; for(let i=0;i<6;i++){ const x=W[i]*(0.25+q(Math.imul(HF^(i*2654435),2654435761)>>>0,11)); if(x>fb){ fb=x; fv=i; } }
      let s=0; const crowd=n>=3||re?1:n===2?0.4:0, rutAt=o.rutAt, sM=rutAt?Co.wrap(C,K.a+K.len*0.4):0; for(let i=0;i<6;i++){ const kk=KS[i], w=WAY[kk]; let x=W[i]; if(i===fv) x=x*2+0.9;
        if(rutAt){ const uu=w[1]*am, dp=rutAt(sM,uu>=0?sg*uu*wI:sg*uu*wO); if(dp>0.01) x*=rutF(dp,cn); }   /* (number 20: the dirt he reads: a clean rut is a rail, a deep or chopped one he leaves for fresh dirt, the smooth and cool ones first) */ if(kA){ const same=(w[1]>0.3)===inA&&Math.abs(w[1]-WAY[kA][1])<0.45; x*=same?0.30:1.35; }
        const need=Math.abs(w[0]*am-u0)*(wI+wO)*0.5/((d>12?RATE_S:RATE)*Math.max(0.3,tA+0.4)); x*=need>1.15?0.12:1; if(crowd) x*=Math.exp(-3.2*crowd*Math.abs((d<0?w[1]:w[0])-u0)); W[i]=x+1e-6; s+=W[i]; }
      let z=e*s, i=0; while(i<5&&(z-=W[i])>0) i++; k=KS[i]; }
    if(re&&k===P.k&&off<0.3&&Math.abs(r.le||0)<0.3) return;   /* (nothing new: the line he is on goes on) */
    /* laid down: the knots, each no further across than he can ride */
    const Y=WAY[k], a2=(k==="B"||k==="M"||k==="O"||k==="W")?Math.max(0.7,am):am, ji=RP?0:(q(H,16)-0.5)*0.24+(q(hm,20)-0.5)*0.14, lat=x=>{ x=clamp(x,-1,1); return x>=0?sg*x*wI:sg*x*wO; }, U=P.u, V=P.y; let m=0; const s1=d+K.len;
    P.s0=r.s; P.D=r.D; U[0]=0; V[0]=r.lat+(d>6?carry(r.vl):0); m=1; const y0=V[0]; let SO=null; if(RP){ if(RP.att&&RP.kind!=="under"&&WAY[RP.pk]) SO={pk:RP.pk,sg:RP.kind==="outside"||RP.rec.res===0?-1:1}; }
    else if(att===1&&A&&over&&k!=="C"&&rcTm()){ const pk=A.lp&&A.lp.C===C&&A.lp.for===j&&WAY[A.lp.k]?A.lp.k:"M"; SO={pk:pk,sg:Y[1]>0.3?1:-1}; }   /* (a pass the model makes in this turn, without a try of its own: the same room beside him) */
    const sepOn=!!SO, Yp=sepOn?WAY[SO.pk]:null, sgd=sepOn?SO.sg:1, SEP=sgd>0?SEP_IN:SEP_OUT;
    /* two bikes side by side: the man who attacks keeps SEP from the other one's line (the one he is to ride), on the inside of him or on the outside, and no more room is taken than the turn has */
    const pLat=f=>{ const a=Yp, f1=a[2], f2=a[4]; const v=f<=0?a[0]:f<f1?a[0]+(a[1]-a[0])*f/f1:f<f2?a[1]+(a[3]-a[1])*(f-f1)/(f2-f1):a[3]+(a[5]-a[3])*Math.min(1,(f-f2)/(1-f2)); return lat(v*a2); };
    const fx=(f,y)=>{ if(!sepOn) return y; const yp=pLat(f); return sgd>0?sg*Math.min(wI,Math.max(sg*y,sg*yp+SEP)):sg*Math.max(-wO,Math.min(sg*y,sg*yp-SEP)); };
    const add=(u,y,rt)=>{ const p=m-1; if(u<=U[p]+0.8) return; const mx=(rt||RATE)*tm(U[p],u); U[m]=u; V[m]=V[p]+clamp(y-V[p],-mx,mx); m++; };
    const end=Math.min(s1,d+K.len+Math.min(0,K.nx)); { const y1=fx(Y[2],lat(Y[1]*a2+ji)); let yA=fx(0,lat(Y[0]*a2+ji)); if(!SO&&d>6&&Math.abs(yA-y0)<0.8) yA=y0;   /* (N1: nobody crosses the straight for less than a bike's width: he goes in from the lane he is in) */ P.sl=d>6?1:0; const keep=re&&!RP&&!free&&!over&&!under;   /* (N1: the way in lies between where he is and where the turn takes him: across the track one way only; at the second look without a reason: from the lane he holds) */
      add(d+Math.min(1,K.len*0.05),keep?clamp(y0,-wO,wO):clamp(yA,Math.min(y0,y1),Math.max(y0,y1)),d>12?RATE_S:RATE); }
     if(d+K.len*Y[2]<end) add(d+K.len*Y[2],fx(Y[2],lat(Y[1]*a2+ji))); if(d+K.len*Y[4]<end) add(d+K.len*Y[4],fx(Y[4],lat(Y[3]*a2+ji))); const N2=T[(j+1)%T.length], w2=clamp(N2.R-3.9,0.2,9), nxt=y=>N2.sg>0?Math.min(y,w2):Math.max(y,-w2), yE=fx(1,lat(Y[5]*a2+ji)); if(end>0) add(end,Co.wrap(C,N2.a-K.b)<45?nxt(yE):yE);   /* (nobody rides on the inside of a hairpin's marker: the next turn's own room counts already on the way out of this one) */
    P.n=m; P.nw=1; P.k0=P.k; P.k=k; P.for=j; P.att=att; P.lap=lap; P.rt=k==="M"||k==="R"||k==="B"||k==="O"||k==="W"?4:3;   /* (the tightest he may turn, m: a bike turned on its back wheel at the marker needs three; the race's own angle through the turn stays, so he is slow there) */ P.slip=k==="I"||k==="S"||k==="N"?1.35:k==="C"||k==="D"?1.15:k==="B"||k==="O"?0.55:0.9;   /* (tight inside and squared off he turns the bike on its back wheel; on the berm it carries him round) */ if(API.log) API.log(r,K,P,j); }
  return Object.assign(API,{target,land,aim,state,turns,at,WAY}); }
