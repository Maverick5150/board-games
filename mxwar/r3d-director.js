/* MOTOCROSS WAR 3D - THE TV DIRECTOR (number 38; the user, 2026-12-26: "It was that transfer spot, and they didn't show it ... all the attention's on him, but they also have to show all the other guys coming up over the finish line ...
   pan to it and then go back to Emig" and "the instant replays don't have to be right away, but the camera needs to show all the action ... wait for a boring moment of the race, then we pan back to it while it's still relevant").
   VIEW ONLY: the order, the times and the results are the model's; nothing here is saved.
     1 THE LINE AFTER THE WINNER (home()): the model knows every rider's time at the line a few seconds ahead. A fight for a place that means something (the last transfer spot, a person at home, the podium, rivals, the top five, then any
       photo finish) gets the picture at the line from 1.8 s before the first of them until they are across; then back to the winner (r3d-finish.js goes on with him) or to the men who ride home. A person at home is always shown when he crosses.
     2 WHAT THE PICTURE MISSED: order() reports every pass that means something, saw() keeps who was in the picture in the last seconds, missed() tells the replays (r3d-cams.js, the kept clips) whether a moment was on it; life() / stale() say
       how long a missed moment is still news, calm() when the race is quiet enough to go back to it.
     3 THE LAST LAPS (late()): the fight for the transfer spot or with a person in it, once, when the leader is safe.
   createDirector({view, cams, tm, season}) -> D. Nothing is allocated per frame but at a decision (five times a second at most). */
import {clamp,sstep} from "./r3d-util.js";
import {lineRig,nextIn} from "./r3d-linecam.js";
const GL=typeof window!=="undefined"?window:globalThis, PI=Math.PI, R2D=180/PI, lerp=(a,b,t)=>a+(b-a)*t;
const FIGHT=1.6;   /* two riders within this many seconds of each other at the line are fighting */
const LEAD=1.8, TAIL=0.75;   /* the picture at the line begins and ends (s before the first, after the last) */

export function createDirector(o){
  const V=o.view, CAMS=o.cams;
  let cutTm=null, CUT=[], ORD=null, SEEN=[], seenN=0, seenT=-1e9, deb=new Map(), lateDone=new Set(), H=null;

  /* the places that move on (1-based: the last one that does), from the season's own rule; a race without a cut: none */
  function cuts(){ const tm=o.tm(); if(tm===cutTm&&cutTm) return CUT; cutTm=tm; CUT=[]; try{ const G=o.season(); let c=G?G.cut:null; if(G&&c===undefined&&GL.MXWar&&GL.MXWar.Season&&GL.MXWar.Season.cuts) c=GL.MXWar.Season.cuts(G); (c&&c.lines||[]).forEach(l=>{ if(l.at>0) CUT.push(l.at); }); }catch(e){} return CUT; }
  const isMe=i=>i>=0&&V.rs[i]&&V.meSeats.indexOf(V.rs[i].seat)>=0;
  function reset(){ cutTm=null; CUT=[]; ORD=null; seenN=0; seenT=-1e9; deb.clear(); lateDone.clear(); H=null; }

  /* ================ 1 THE LINE AFTER THE WINNER ================ */
  const P=[];   /* the men who come home: {i, seat, t (s from the winner's flag), laps, known, place} */
  function arrivals(S,t){
    const tm=S.tm, rs=V.rs; P.length=0;
    for(let i=0;i<rs.length;i++){ const r=rs[i], R=tm.r[r.seat]; if(!R||R.dnf||(r.gone&&!R.fin)||(r.crash&&!R.fin)||r.mpr==null) continue; if(R.fin) P.push({i,t:(R.fin.t-S.tf)/1000,laps:R.fin.laps,known:true,place:0}); else { const L=Math.floor(r.mpr)+1; P.push({i,t:t+(L-r.mpr)*tm.p,laps:L,known:false,place:0}); } }
    P.sort((a,b)=>(b.laps-a.laps)||(a.t-b.t)); P.forEach((p,q)=>{ p.place=q+1; }); return P; }
  /* what is worth the picture at the line from now on: [{a, b (the last of them), w, m: [the riders]}] in the order they come */
  function fights(S,t){
    arrivals(S,t); const C=cuts(), out=[], add=(m,w,why)=>{ let a=1e9, b=-1e9; m.forEach(p=>{ a=Math.min(a,p.t); b=Math.max(b,p.t); }); if(b<t-1||a>t+4.5||b<0.25) return; out.push({a,b,w,why,m:m.map(p=>p.i)}); };
    for(let q=0;q<P.length;q++){ const p=P[q], n=P[q+1], same=n&&n.laps===p.laps, d=same?n.t-p.t:99, me=isMe(p.i), me2=n&&isMe(n.i);
      if(me&&p.i!==S.w) add(d<=FIGHT&&!me2?[p,n]:[p],8,"person");
      if(!n||!same||p.i===S.w&&!me2&&C.indexOf(1)<0) continue;
      if(C.indexOf(p.place)>=0){ if(d<=3) add([p,n],d<=FIGHT?10:6,"transfer"); }
      else if(d>FIGHT) continue;
      else if(me||me2) add([p,n],9,"person");
      else if(p.place<=3) add([p,n],7,"podium");
      else if(V.rivalry&&V.rivalry(V.rs[p.i].seat,V.rs[n.i].seat)>0.3) add([p,n],6,"rivals");
      else if(p.place===4&&d<=1.2) add([p,n],5,"top five");
      else if(p.place===20&&P.length>24&&d<=1.2) add([p,n],5,"points");
      else if(p.place<=14&&d<=0.6) add([p,n],3.5,"close"); }
    P.forEach(p=>{ if(p.i!==S.w) add([p],3,"home"); });   /* (everybody who comes home is seen at the line) */
    return out.sort((x,y)=>x.a-y.a); }
  const may=()=>V.mode==="race"&&!(V.fight&&V.fight.on&&V.fight.T>-3)&&CAMS.mode()==="auto", own=()=>!!(H&&H.on&&may());
  /* once a frame from r3d-finish.js (its clock), from the winner's flag on. S = its state (tm, tf, w, DL, c1 = the lens beyond the line, shot, go, on, done). True while the picture is here */
  function home(S,t,api){ const told=api.told;
    if(!S||S.late||!S.c1) return false; if(!H||H.S!==S) H={S,on:false,m:[],F:[],nT:-1e9,end:0,t0:0,log:[],first:-1};
    if(!may()){ if(H.on) off(t,"camera",told); return false; }
    if(t<0.45) return false;
    if(Math.abs(t-H.nT)>=0.2){ H.nT=t; H.F=fights(S,t); }
    const show=S.on&&!S.done, inLine=show&&S.shot==="finish";   /* (the lens at the line is on already: it simply stays) */
    let g=null, w=0, end=-1e9, wants=[]; for(const f of H.F){ if(f.b+TAIL<t) continue; if(show&&(f.w<5||f.w<8&&S.shot==="trick"&&S.go&&S.tl==null)&&!(inLine&&f.a<2.2)) continue; const lead=H.on||inLine?LEAD+2.4:f.w>=8?LEAD+0.3:LEAD; if(f.a-lead<=t){ wants.push(f); if(f.w>w){ w=f.w; g=f; } if(f.b+TAIL>end) end=f.b+TAIL; } }
    if(!H.on){ if(!g) return false; const held=show?(S.ct-S.t0)/1000:CAMS.shot?+CAMS.shot.t||0:9; if(!inLine&&held<(w>=8?0.5:1.2)&&g.a>t+0.5) return false;
      if(CAMS.replaying()){ if(w<5) return false; CAMS.replayCancel("line",true); }
      H.on=true; H.t0=t; H.k=null; H.first=g.m[0]; const sh=CAMS.shot; if(inLine&&sh&&sh.rig){ sh.rig=rig; sh.own=own; sh.subj=g.m[0]; H.soft=true; } else { H.soft=false; told(""); const c=S.c1; CAMS.setShot({type:"show",subj:g.m[0],victim:g.m[1]!=null?g.m[1]:null,pri:99,min:1e9,max:1e9,own,why:"home",reason:g.why,rig,cam:api.eye(c)}); }
      H.log.push([+t.toFixed(2),"line",g.why,g.m.map(i=>V.rs[i].seat),+g.a.toFixed(2),+g.b.toFixed(2)]); }
    else if(g){ const sh=CAMS.shot; if(sh&&sh.own===own) sh.subj=near(wants,t); const l=H.log[H.log.length-1]; if(l&&(l[2]!==g.why||l[3][0]!==V.rs[g.m[0]].seat)&&g.a>t-0.2) H.log.push([+t.toFixed(2),"stay",g.why,g.m.map(i=>V.rs[i].seat),+g.a.toFixed(2),+g.b.toFixed(2)]); }
    H.m.length=0; for(const f of wants) for(const i of f.m) if(H.m.indexOf(i)<0) H.m.push(i);
    if(!g&&t-H.t0>1.2){ off(t,"across",told); return false; }
    return true; }
  function near(W,t){ let b=-1, bt=1e9; for(const f of W) for(const i of f.m){ const p=P.find(x=>x.i===i); if(p&&p.t>t-0.3&&p.t<bt){ bt=p.t; b=i; } } return b>=0?b:CAMS.subject(); }
  function off(t,why,told){ H.on=false; H.log.push([+t.toFixed(2),"back",why]); const S=H.S; if(S.on&&!S.done) return; told(""); CAMS.pickShot(true); }
  /* the lens beyond the line looks back up the road: everybody who is fighting, from his wheels to his helmet, and the line itself as they come near it; when they are across it stays on the line for the next */
  const wr=a=>a>PI?a-2*PI:a<-PI?a+2*PI:a, K={x:0,y:0,z:0,f:0};
  function rig(dt,snap,E,T,RG,sh){ lineRig(V,H.S.c1,dt,snap&&!H.soft,E,T,RG,null); }   /* (one lens for all of it: r3d-linecam.js) */
  function rig0(dt,snap,E,T,RG,sh){
    const S=H.S, c=S.c1, t=(S.ct-S.tf)/1000, asp=V.W/Math.max(1,V.H), hOfV=v=>2*Math.atan(Math.tan(v/2)*asp), vOfH=h=>2*Math.atan(Math.tan(clamp(h,0.02,2.6)/2)/asp);
    E.set(c.x-c.fx*0.9,c.y+0.25,c.z-c.fz*0.9); const b=Math.atan2(c.lz-E.z,c.lx-E.x), dL=Math.max(3,Math.hypot(c.lx-E.x,c.lz-E.z)); let a0=9, a1=-9, e0=9, e1=-9, dn=1e9;
    for(let q=0;q<H.m.length;q++){ const i=H.m[q], r=V.rs[i], p=r&&r.pos; if(!p||r.gone) continue; const R=S.tm.r[r.seat], ti=R&&R.fin?(R.fin.t-S.tf)/1000:t+1; if(t>ti+0.30) continue; const d=Math.max(2,Math.hypot(p.x-E.x,p.z-E.z)); if(d>75) continue; const a=wr(Math.atan2(p.z-E.z,p.x-E.x)-b), h=Math.atan(1.5/d); if(Math.abs(a)>1.1) continue; a0=Math.min(a0,a-h); a1=Math.max(a1,a+h); e0=Math.min(e0,Math.atan2(p.y-1.05-E.y,d)); e1=Math.max(e1,Math.atan2(p.y+1.0-E.y,d)); dn=Math.min(dn,d); }
    const hl=Math.atan(3.0/dL), l0=Math.atan2(c.ly-0.4-E.y,dL), l1=Math.atan2(c.ly+2.6-E.y,dL), k=dn>1e8?1:0.65*sstep(dL+26,dL+5,dn);   /* (k: how much of the line is in it) */
    if(dn>1e8){ a0=-hl; a1=hl; e0=l0; e1=l1; } else { a0=lerp(a0,Math.min(a0,-hl*0.7),k); a1=lerp(a1,Math.max(a1,hl*0.7),k); e0=lerp(e0,Math.min(e0,l0),k); e1=lerp(e1,Math.max(e1,l1),k*0.6); }
    const v=clamp(Math.max(vOfH((a1-a0)*1.12),(e1-e0)*1.45),0.17,1.02), am=(a0+a1)/2, ep=(e0+e1)/2+0.05*v, ax=E.x+Math.cos(b+am)*dL, az=E.z+Math.sin(b+am)*dL, ay=E.y+Math.tan(clamp(ep,-0.9,0.7))*dL, want=v*R2D;
    if(!H.k){ H.k=K; if(!snap&&H.soft&&V.cam){ const m=V.cam.matrixWorld.elements; K.x=E.x-m[8]*dL; K.y=E.y-m[9]*dL; K.z=E.z-m[10]*dL; K.f=V.cam.fov; } else snap=true; }   /* (from the winner's crossing it goes on without a cut: the lens swings to the next ones) */
    if(snap){ K.x=ax; K.y=ay; K.z=az; K.f=want; } else if(dt>0){ const u=H.soft&&t-H.t0<1?0.26:0.14, f=1-Math.exp(-dt/u); K.x+=(ax-K.x)*f; K.y+=(ay-K.y)*f; K.z+=(az-K.z)*f; K.f+=(want-K.f)*(1-Math.exp(-dt/(u+0.08))); }
    T.set(K.x,K.y,K.z); RG.fov=clamp(K.f,9.5,60); RG.roll=0; RG.near=0.4; RG.clr=0.7; RG.follow=true; }
  /* is somebody about to be shown at the line within s seconds? (no replay is begun over him) */
  function soon(s){ if(!V.finished||!H||H.S.late) return false; const t=(H.S.ct-H.S.tf)/1000; if(H.on||nextIn(V)<2.6) return true; for(let i=0;i<P.length;i++) if(P[i].t>t&&P[i].t<t+s&&(isMe(P[i].i)||cuts().indexOf(P[i].place)>=0)) return true; return H.F.some(f=>f.w>=5&&f.a>t&&f.a<t+s); }

  /* ================ 2 WHAT THE PICTURE MISSED ================ */
  /* race3d.js, as the tower's order changes: was = the seats before, ord = the riders now. Every pass that means something becomes a moment (CAMS.rpEvent "pass"): on a person or by him, into the places that move on, into the first five, by a rival */
  function order(was,ord,lap,laps){
    const T=+V.T||0, C=cuts(); if(V.finished) return; ORD=ord; if(T<15) return; const lateL=laps>1&&lap>=Math.ceil(laps*0.6);
    for(let j=1;j<ord.length;j++){ const a=ord[j], ja=was.indexOf(a.seat), d=ord[j+1]; if(!(ja>j)||!d) continue; const jd=was.indexOf(d.seat); if(jd<0||jd>=ja) continue; if(j<=2&&lateL) continue;   /* (race3d.js has told that one: "podium") */
      const me=isMe(a.k)||isMe(d.k); let sc=me?5:0; for(const c of C) if(j<c&&ja>=c) sc=Math.max(sc,4.8); if(j<=2) sc=Math.max(sc,3.6); else if(j<=4) sc=Math.max(sc,3.2); else if(j<=9) sc=Math.max(sc,2.6); if(sc>0&&V.rivalry&&V.rivalry(a.seat,d.seat)>0.3) sc+=0.5; if(!(sc>0)) continue;
      const key=a.k<d.k?a.k*64+d.k:d.k*64+a.k; if(T-(deb.has(key)?deb.get(key):-1e9)<9) continue; deb.set(key,T); CAMS.rpEvent("pass",a.k,{by:d.seat,place:j+1,lap,sc}); } }
  /* who is in the live picture (five times a second, 8 s kept): a rider counts when he is in the frame and at least a twelfth of its height tall. o1 (index, his own sight line) = r3d-cams.js seenNow */
  const NS=40;
  function saw(cam,o1){ const T=+V.T||0; if(T<seenT){ seenN=0; } else if(T-seenT<0.2) return; seenT=T; cam.updateMatrixWorld(); const s=SEEN[seenN%NS]||(SEEN[seenN%NS]={T:0,b:new Uint8Array(64)}); seenN++; s.T=T; const m=cam.matrixWorldInverse.elements, tn=Math.tan(cam.fov*PI/360), as=cam.aspect||1.78;
    for(let i=0;i<V.rs.length&&i<64;i++){ const p=V.rs[i].pos; s.b[i]=0; if(!p||V.rs[i].gone&&!V.rs[i].crash) continue; const z=-(m[2]*p.x+m[6]*p.y+m[10]*p.z+m[14]); if(z<0.8) continue; const x=(m[0]*p.x+m[4]*p.y+m[8]*p.z+m[12])/(z*tn*as), y=(m[1]*p.x+m[5]*p.y+m[9]*p.z+m[13])/(z*tn); if(Math.abs(x)>0.96||Math.abs(y)>0.96||1.85/(2*z*tn)<0.083) continue; s.b[i]=o1&&!(o1(i)>=0.5)?0:1; } }
  /* the share of the time from t0 to t1 in which rider a (and b) was in the picture; no sample: he was not */
  function seen(a,b,t0,t1){ let n=0, k=0; for(let q=0;q<SEEN.length;q++){ const s=SEEN[q]; if(q>=seenN||s.T<t0||s.T>t1) continue; n++; if(s.b[a]&&(b<0||b==null||s.b[b])) k++; } return n?k/n:0; }
  const missed=(e,A)=>e.k==="crash"?seen(e.i,-1,e.T-0.2,e.T+1.1)<0.5:seen(A.a,A.b,A.ev-0.8,A.ev+0.7)<0.5;
  const placeOf=i=>{ if(!ORD) return -1; for(let q=0;q<ORD.length;q++) if(ORD[q].k===i) return q; return -1; };
  const byI=e=>{ const s=e.info&&e.info.by; return s==null||s<0?-1:V.rs.findIndex(r=>r.seat===s); };
  const lapS=()=>{ const tm=o.tm(); return clamp(tm&&tm.p||50,35,75); };
  /* how long a missed moment is still news (s): about a lap; a front runner's fall or a person's a lap and a half */
  const life=e=>V.finished?Math.max(70,lapS()):e.k==="crash"?(e.pile>1?1.7:isMe(e.i)||e.info&&e.info.rank>=0&&e.info.rank<5?1.5:1.1)*lapS():(e.sc>=4.5?1.1:0.8)*lapS();
  /* its story is over: the place has changed again; the fallen man has all his places back; the passed or the passer is down or out */
  function stale(e){ if(e.pile>1) return false; const i=e.i, r=V.rs[i], p=placeOf(i); if(!r) return true; if(e.k==="crash") return !isMe(i)&&(+V.T||0)-e.T>20&&!!(e.info&&e.info.rank>=0&&!r.crash&&p>=0&&p<=e.info.rank); const b=byI(e), q=placeOf(b); return p<0||q<0||p>q; }
  /* why it is not the moment to go back now ("" = it is): something is on in the live race. age = how old the moment is (s): the older, the less it takes to be called quiet, but never over a man who goes down, a pass, or two side by side */
  /* how many went down together with rider i */
  function pile(i,T0){ let n=0; const D=V.rs[i].D||0; for(const r of V.rs) if(r.crash&&Math.abs(r.crash.T-T0)<1.8&&Math.abs((r.D||0)-D)<30) n++; return n; }
  function busy(A,big,age,e){
    const rs=V.rs, T=+V.T||0; if(big&&(big.hot||age<20)) return "big:"+big.kind; const rel=age/Math.max(10,e?life(e):50), th=rel<0.22?0.8:rel<0.5?0.55:rel<0.72?0.35:0.2;
    for(let i=0;i<rs.length;i++){ const r=rs[i], c=r.crash, me=isMe(i), rk=A.rank[i]; if(c&&T-c.T<4.2&&(me||rk==null||rk<14)) return "down"; if(r.crashPlan&&!r.gone&&r.lapN>=r.crashPlan.lap){ const L=V.C.L, d=((r.crashPlan.s-(r.s||0))%L+L)%L; if(d<Math.max(6,r.v||0)*7) return "a fall ahead"; } }
    for(let q=0;q<A.list.length;q++){ const s=A.list[q]; if(s.kind==="pack") continue; const me=isMe(s.idx[0])||isMe(s.idx[1]), cut=cuts().indexOf(s.q+1)>=0; if(s.q>(rel>0.5?1:3)&&!me&&!cut) continue; if(s.swapAge<3) return "a pass"; if(s.near>1.2&&s.gT<th*(me||cut?1.15:1)) return "a fight"; if(s.gT<1.3&&s.gap<16&&A.pairs&&(A.pairs.get(s.key)||0).close>1.6) return "a pass coming"; }
    return ""; }
  /* a replay is on: must the picture go back to the live race at once? A man of the first ten or a person about to go down or down, a new leader, the first two side by side */
  function breaks(A,big){ const rs=V.rs, T=+V.T||0; for(let i=0;i<rs.length;i++){ const r=rs[i], me=isMe(i), rk=A.rank[i]; if(!me&&!(rk<10)) continue; if(r.crash&&T-r.crash.T<1) return "fall"; if(r.crashPlan&&!r.gone&&r.lapN>=r.crashPlan.lap){ const L=V.C.L, d=((r.crashPlan.s-(r.s||0))%L+L)%L; if(d<Math.max(6,r.v||0)*1.9) return "fall ahead"; } } if(big&&big.hot&&(big.kind==="lead-change"||big.kind==="battle-lead")) return big.kind; return ""; }
  /* how many missed moments a race shows, how far apart (s) and from what weight on: Sometimes the big ones, Often more */
  const limits=set=>set==="often"?{max:14,gap:14,sc:2.5}:{max:7,gap:22,sc:3.5};

  /* ================ 3 THE LAST LAPS ================ */
  /* the fight for the transfer spot or with a person in it: once each in the last lap and a half when the leader has a safe gap. Returns a story for the director's list, or null */
  function late(A){
    if(V.finished||!V.C) return null; const L=+V.lenLaps||0, li=V.leaderIdx(), r=V.rs[li]; if(!r||r.onStart||L<2) return null; const fin=V.finalLap, last=fin||V.lapNo>=L, half=last||V.lapNo===L-1&&(r.s||0)>V.C.L*0.5; if(!half) return null;
    if(last&&(V.C.L-(r.s||0))/Math.max(5,r.v||9)<7) return null;   /* (the winner is coming) */
    const at=[]; A.rank.forEach((q,i)=>{ if(q!=null) at[q]=i; }); const pr=(q,w)=>{ const i=at[q], j=at[q+1]; if(i==null||j==null||w==null) return null; const a=V.rs[i], b=V.rs[j], key=i<j?i+"/"+j:j+"/"+i; if(lateDone.has(key)||a.crash||b.crash) return null; const gap=(a.D||0)-(b.D||0), gT=gap/Math.max(6,b.v||0); if(!(gT<1.5)) return null; return {kind:"battle",idx:[i,j],key,score:w,q,gap,gT,near:3,chain:2,swapAge:99,late:true}; };
    const safe=!(at[1]!=null&&((r.D||0)-(V.rs[at[1]].D||0))/Math.max(6,V.rs[at[1]].v||0)<1.6); if(!safe) return null;
    for(const c of cuts()){ const s=pr(c-1,1.5); if(s) return s; }
    for(let q=0;q<at.length;q++) if(at[q]!=null&&isMe(at[q])){ const s=pr(q-1,1.4)||pr(q,1.4); if(s) return s; }
    return null; }
  const lateShown=k=>{ if(k&&(V.finalLap||V.lapNo>=(+V.lenLaps||0)-1)) lateDone.add(k); };

  return {reset,home,pile,get on(){ return !!(H&&H.on); },log:()=>H?H.log.slice():[],soon,order,saw,seen,missed,life,stale,busy,breaks,limits,late,lateShown,cuts,arrivals:()=>P.map(p=>({s:V.rs[p.i].seat,t:+p.t.toFixed(2),place:p.place,known:p.known}))};
}
