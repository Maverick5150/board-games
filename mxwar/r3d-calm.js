/* r3d-calm.js — THE CALM CAMERAMAN (the owner, 2026-12-28 04:42: "And Adam and Eric need to call the race as they see it. And they need the cameraman there just all over the
   fucking place. Cameraman needs to do better. There needs to be an upgrade with that for the TV camera"; earlier: "There's a lot of times the announcers are talking about something and
   the cameraman's way off", "Keep zooming in, zooming out, zooming in, zooming out", "If theres a major pass or battle happening the same time someone crashes, dont focus on the crash all
   the time theres always instant replay", "I want to be mesmerized as they're riding", "I love your camera angle better. Your camera angle kicks ass").
   The places, the heights and the lenses of the director's cameras (r3d-cams.js) stay as they are: what changes is how restless they were. Measured on six whole races (11 to 14 cuts a
   minute, half the shots under 4.5 s, the picture going back to the rider it had just left within 20 s three times a minute, the booth's lines cutting the picture to whoever they named):
     STAY    no shot under 5 s (but the start, a fall, the last lap and the finish); a normal racing shot is held 9 to 14 s; a fight is held until it is decided and 2 s more; no cut while
             the rider is in the air or in the middle of a pass; never A, B and back to A within 20 s
     STORY   the director chooses what the picture is about, 4 to 8 s ahead (the race model knows the next pass): the booth talks about what the picture shows; a line about a rider who is
             not in the picture waits until the camera has gone to him (the camera first, the voice a second later) or is left out; the standings and the gaps go over any picture
     HAND    the lens turns like a hand on a fluid head, not a spring: its turning speed changes smoothly (the jerk is bounded), the bike's wobble never reaches the picture, the rider
             sits a third in from the edge he comes from with room ahead of him
     ZOOM    6 % a second at most, one way a shot
   Nothing here touches the race: the cameras only look. Nothing is allocated per frame. */

export const CALM={
  MIN:5.0,                 /* no shot under 5 s (exempt: the gate, the start, a fall, the line at the finish, the shows) */
  STAY:{chase:[10,15],behind:[9,14],act:[7.5,11],turn:[7,10.5],jump:[6.5,10],track:[7,11],bcast:[6,9],onboard:[6,9],wide:[6,9],heli:[9,13],story:[9,14]},   /* (a moving camera holds; a lens beside the track as long as he rides through its picture) */
  LAST:5.0,                /* the last lap: a shot may go at 5 s */
  ABA:20,                  /* no A, B, A within 20 s */
  TAIL:2.0,                /* a fight: held until decided and 2 s more */
  ZOOM:0.06,               /* the lens: 6 % of its focal length a second at most */
  VOICE:0.9,               /* the voice begins this long after the cut it asked for */
  COMFORT:9.0,             /* past its shortest hold a shot runs this long (or to its longest) unless it has gone weak or a real story comes */
  ZDEAD:0.03               /* the lens holds still until a change of 3 % is wanted; then it goes one way */
};

/* the riders a shot is about: its subject and the one it is with */
export function shotRiders(s,o){ o=o||[]; o.length=0; if(!s) return o; if(s.subj!=null&&s.subj>=0) o.push(s.subj); if(s.victim!=null&&s.victim>=0&&o.indexOf(s.victim)<0) o.push(s.victim); return o; }
const meet=(a,b)=>{ for(let i=0;i<a.length;i++) if(b.indexOf(a[i])>=0) return true; return false; };
/* a wide picture: the high shot of the pack, the crane, the stadium's wide, the helicopter */
export const isWide=s=>!!s&&(s.type==="wide"||s.type==="heli"||s.type==="bcast"||s.style==="blimp");

/* THE DIRECTOR'S MEMORY: the live shots of the last half minute (who, from when to when), for "never A, B, A" and "a wide picture every third or fourth shot" */
/* a short look: a lens planted beside the track (the rider rides into its picture and out again) or the goggles close-up; the moving cameras and the wide picture hold */
export function isShort(s){ return !!s&&(s.type==="act"&&s.style!=="behind"||s.type==="show"&&s.style==="tear"); }
export function createMemory(){
  const H=[], CR=[];   /* {r: riders, T0, T1, wide, fall} newest last (CR: the asked shot's riders, filled again at each question: nothing new per frame) */
  return {
    push(s,T){ const n=H.length; if(n) H[n-1].T1=T; H.push({r:shotRiders(s),T0:T,T1:T,wide:isWide(s),short:isShort(s),fall:s.type==="crash"||s.why==="crash",live:true}); if(H.length>12) H.shift(); },
    clear(){ H.length=0; },
    /* would cutting to c be A, B, A? The shots that show a story (a wide picture is everybody's and is passed over; a fall is one cut to it and one back): the latest of them is B, and it is not c's;
       one before it that ended less than ABA s ago is c's */
    aba(c,T){ const cr=shotRiders(c,CR); if(!cr.length||isWide(c)) return false; let k=H.length-1; while(k>=0&&H[k].wide) k--; if(k<0) return false; const B=H[k];
      if(B.fall||meet(cr,B.r)) return false;
      for(let q=k-1;q>=0;q--){ const X=H[q]; if(X.wide||X.fall) continue; if(T-X.T1>=CALM.ABA) break; if(meet(cr,X.r)) return true; }
      return false; },
    also(i){ const e=H[H.length-1]; if(e&&e.r.indexOf(i)<0) e.r.push(i); },   /* (the shot on the screen takes another rider) */
    seen(i,T,X){ for(let q=H.length-1;q>=0;q--){ const e=H[q]; if(T-e.T1>=X) break; if(e.r.indexOf(i)>=0) return true; } return false; },   /* (was rider i in a shot that ended less than X s ago, a fall's shot too) */
    sinceWide(){ let k=0; for(let i=H.length-1;i>=0;i--){ if(H[i].wide) return k; k++; } return k; },
    last(){ return H.length?H[H.length-1]:null; },
    prev(){ return H.length>1?H[H.length-2]:null; }
  };
}

/* THE LOOK AHEAD: the race model already knows where every rider will be in the next seconds (the beat model's walker: race3d.js LIVE.walk). Twice a second the order 3 and 6 s from
   now is compared with the order now: a pair that will have changed places is a pass coming (the director goes there first). The walker's own state (w.state, h0, h1) is put back. */
export function createAhead(){
  const A={T:-1e9,n:0,seat:new Int32Array(64),p0:new Float64Array(64),p1:new Float64Array(64),p2:new Float64Array(64),idx:new Int32Array(64),soon:new Float64Array(64),pair:new Int32Array(64),lead:-1,leadAt:1e9};
  /* soon[i]: seconds until rider index i makes a pass (on pair[i], the rider index he passes); 1e9 = none in sight */
  A.scan=function(VIEW){
    const T=+VIEW.T||0; if(T-A.T<0.5&&T>=A.T) return; A.T=T; const rs=VIEW.rs, n=Math.min(64,rs.length); for(let i=0;i<n;i++){ A.soon[i]=1e9; A.pair[i]=-1; } A.lead=-1; A.leadAt=1e9;
    const W=VIEW.walk, ct=VIEW.ct; if(!W||!W.at||!(ct>=0)||VIEW.mode!=="race"||VIEW.finished) return;
    const st=W.state, h0=W.h0, h1=W.h1; let m=0;
    try{ for(let i=0;i<n;i++){ const r=rs[i]; if(!r||r.gone||r.crash||!r.pos||r.onStart||r.seat==null) continue; const p=+W.at(r.seat,ct); if(!(p>=0)) continue; A.idx[m]=i; A.p0[m]=p; A.p1[m]=+W.at(r.seat,ct+3000); A.p2[m]=+W.at(r.seat,ct+6000); m++; } }
    catch(e){ m=0; }
    W.state=st; W.h0=h0; W.h1=h1; A.n=m; if(m<2) return;
    /* the order now (insertion sort of indexes into idx order: m is at most 40) */
    const ord=A.seat; for(let k=0;k<m;k++) ord[k]=k; for(let a=1;a<m;a++){ const v=ord[a]; let b=a-1; while(b>=0&&A.p0[ord[b]]<A.p0[v]){ ord[b+1]=ord[b]; b--; } ord[b+1]=v; }
    for(let q=0;q<Math.min(m-1,14);q++){ const a=ord[q], b=ord[q+1];   /* a ahead of b now */
      let at=1e9; if(A.p1[b]>A.p1[a]+1e-5) at=3; else if(A.p2[b]>A.p2[a]+1e-5) at=6; if(at>=1e9) continue;
      const ib=A.idx[b], ia=A.idx[a]; if(at<A.soon[ib]){ A.soon[ib]=at; A.pair[ib]=ia; } if(at<A.soon[ia]){ A.soon[ia]=at; A.pair[ia]=ib; } if(q===0&&at<A.leadAt){ A.leadAt=at; A.lead=ib; } }
  };
  A.reset=function(){ A.T=-1e9; A.n=0; A.lead=-1; A.leadAt=1e9; A.soon.fill(1e9); A.pair.fill(-1); };
  return A;
}

/* THE HAND: the look of the lens, after the rig has said where it wants to look (E the eye, T the point to look at). The direction is followed by a hand that cannot jerk: a critically
   damped follower on its yaw and pitch, fed the rig's own turning (so it does not lag behind a rider going by), whose turning acceleration is bounded and changes smoothly; the
   bike's wobble (a few hertz) is filtered out. room: where the rider should sit across the picture (-1..1: -1 = the edge he comes from), given as the share of the half-width ahead of the
   middle that is left free in front of him; hf = the horizontal half-angle of the lens (radians). A cut (snap) puts the hand where the rig looks. */
export function createHand(){
  const H={init:false,yaw:0,pitch:0,vy:0,vp:0,ay:0,ap:0,wy:0,wp:0,py:0,pp:0,lead:0,R:10};
  const wrap=a=>{ a%=2*Math.PI; if(a>Math.PI) a-=2*Math.PI; else if(a<-Math.PI) a+=2*Math.PI; return a; };
  H.reset=function(){ H.init=false; };
  /* one frame: E, T (THREE vectors; T is changed in place), dt, snap, o = {om (rad/s), amax (rad/s2), jmax (rad/s3), wmax (rad/s, the top turning speed), fit (the whole bike, not only its middle, stays in), lead (the share of the half-width the look leads him by), hf, vf (the half-angles across and up, radians), P (the shot's own rider)} */
  H.step=function(E,T,dt,snap,o){
    const dx=T.x-E.x, dy=T.y-E.y, dz=T.z-E.z, hd=Math.sqrt(dx*dx+dz*dz)||1e-6, R=Math.sqrt(hd*hd+dy*dy)||1e-6;
    let yD=Math.atan2(dz,dx), pD=Math.atan2(dy,hd);
    /* room ahead of him: the look leads the rider by a share of the half-width, eased in and out */
    const want=o&&o.lead?o.lead:0; H.lead+= (want-H.lead)*Math.min(1,(dt>0?dt:0)/0.9); if(snap||!H.init) H.lead=want;
    if(o&&o.hf&&H.lead) yD+=Math.atan(Math.tan(o.hf)*H.lead);
    if(snap||!H.init||!(dt>0)){ H.init=true; H.yaw=yD; H.pitch=pD; H.vy=H.vp=H.ay=H.ap=0; H.wy=H.wp=0; H.py=yD; H.pp=pD; H.R=R; }
    else {
      const om=o&&o.om||5.5, am=o&&o.amax||3.2, jm=o&&o.jmax||28;
      /* the rig's own turning (feed forward), smoothed: the wobble of the bike is not followed */
      const wyRaw=wrap(yD-H.py)/dt, wpRaw=(pD-H.pp)/dt; H.py=yD; H.pp=pD; const kw=Math.min(1,dt/0.22); H.wy+=(Math.max(-3,Math.min(3,wyRaw))-H.wy)*kw; H.wp+=(Math.max(-2,Math.min(2,wpRaw))-H.wp)*kw;
      const ey=wrap(yD-H.yaw), ep=pD-H.pitch;
      let ay=om*om*ey+2*om*(H.wy-H.vy), ap=om*om*ep+2*om*(H.wp-H.vp);
      ay=Math.max(-am,Math.min(am,ay)); ap=Math.max(-am,Math.min(am,ap));
      const jl=jm*dt; ay=Math.max(H.ay-jl,Math.min(H.ay+jl,ay)); ap=Math.max(H.ap-jl,Math.min(H.ap+jl,ap)); H.ay=ay; H.ap=ap;
      H.vy+=ay*dt; H.vp+=ap*dt; if(o&&o.wmax){ const w=Math.sqrt(H.vy*H.vy+H.vp*H.vp); if(w>o.wmax){ H.vy*=o.wmax/w; H.vp*=o.wmax/w; } }   /* (a top turning speed: no whip) */
      H.yaw+=H.vy*dt; H.pitch+=H.vp*dt;
      /* the rig's aim stays in the picture: at most 80 % of the half-width, 75 % of the half-height from where the rig looks (the rider himself: below) */
      const lim=Math.max(0.05,(o&&o.hf?o.hf:0.5)*0.8), e2=wrap(yD-H.yaw), e3=pD-H.pitch, lv=Math.max(0.04,(o&&o.vf?o.vf:0.35)*0.75);
      if(e2>lim){ H.yaw=yD-lim; if(H.vy<H.wy) H.vy=H.wy; } else if(e2<-lim){ H.yaw=yD+lim; if(H.vy>H.wy) H.vy=H.wy; }
      if(e3>lv){ H.pitch=pD-lv; if(H.vp<H.wp) H.vp=H.wp; } else if(e3<-lv){ H.pitch=pD+lv; if(H.vp>H.wp) H.vp=H.wp; }
      /* and the shot's own rider (o.P) never leaves it: at most 85 % of the half-width from the middle, 90 % of the half-height (a last resort: the follow above keeps him nearer the middle) */
      if(o&&o.P){ const px=o.P.x-E.x, pz=o.P.z-E.z, py=o.P.y+0.9-E.y, ys=Math.atan2(pz,px), ps=Math.atan2(py,Math.sqrt(px*px+pz*pz)||1e-6), e4=wrap(ys-H.yaw), e5=ps-H.pitch, l4=o.fit?Math.max((o.hf||0.5)*0.45,(o.hf||0.5)*0.9-Math.atan2(1.1,Math.sqrt(px*px+pz*pz)||1)):(o.hf||0.5)*0.85, l5=(o.vf||0.35)*0.9;   /* (a lens on a stand: the whole bike inside 90 % of the half-width; the camera bike close behind him keeps its own easier limit) */
        if(e4>l4){ H.yaw=ys-l4; if(H.vy<H.wy) H.vy=H.wy; } else if(e4<-l4){ H.yaw=ys+l4; if(H.vy>H.wy) H.vy=H.wy; }
        if(e5>l5){ H.pitch=ps-l5; if(H.vp<H.wp) H.vp=H.wp; } else if(e5<-l5){ H.pitch=ps+l5; if(H.vp>H.wp) H.vp=H.wp; } }
      H.R=R; }
    const cp=Math.cos(H.pitch); T.x=E.x+Math.cos(H.yaw)*cp*R; T.z=E.z+Math.sin(H.yaw)*cp*R; T.y=E.y+Math.sin(H.pitch)*R;
    return T; };
  return H;
}

/* THE ZOOM: the lens (degrees, vertical) may change by CALM.ZOOM of its focal length a second, one way in a shot (z = {d: the way it went, last}); returns the lens to use */
export function zoomStep(z,want,dt,lost){
  if(!(dt>0)) return z.last;
  const t0=Math.tan(z.last*Math.PI/360), t1=Math.tan(want*Math.PI/360); let lr=Math.log(t1/t0); const lim=CALM.ZOOM*dt*(lost&&lr>0?6:1);   /* (lost: the shot's rider is out of the frame: the lens may widen quickly to find him, never close in quickly) */
  if(z.d===0&&Math.abs(lr)<CALM.ZDEAD) return z.last;   /* (no small settling move that would fix the way the lens may go) */
  if(lr>lim) lr=lim; else if(lr<-lim) lr=-lim;
  if(Math.abs(lr)>1e-5){ const d=lr>0?1:-1; if(z.d!==0&&d!==z.d) lr=0; else z.d=d; }
  z.last=Math.atan(t0*Math.exp(lr))*360/Math.PI; return z.last;
}
