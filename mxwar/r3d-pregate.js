/* MOTOCROSS WAR 3D - BEFORE THE DROP (the audit of the start, 2026-12-27: "the same still picture from behind for 23 seconds: no walk along the gate, no faces, no crowd").
   The gate's own cameras of the wait: the director's start shot (r3d-cams.js rigStart: behind the field, all of it in the picture) is kept for the first seconds and for the last ones; between them a broadcast:
   the place (the stands or the fence people over the line), a slow walk along the front of the row, one face behind goggles, the row seen from its end, the front wheels at the bar.
   Pure placing: eye and aim from where the riders really stand, no random (the picks come from the number of riders), nothing allocated in a frame. Nothing of the race changes.
   createPreGate(env) -> {rig(dt) -> true when it placed the camera, back() -> true once on the frame the plain start shot takes over again, reset()}
   env: {view, E, T, RG, shot(), cut(), terrainAt(x,z,y), safeCam(p,clr), free()} (E, T the camera's eye and aim, RG its lens request; free() = the rectangle the page leaves free)
   ES module; no three.js needed (E and T are vectors with set()). */
import {GATE} from "./r3d-rider-gate.js";   /* (package 4: the rider who is introduced looks into the lens) */
const PI=Math.PI, clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,k)=>a+(b-a)*k, ss=k=>k*k*(3-2*k);
/* the plan, seconds into the wait: [from, to, kind, which] (kind: 0 the plain shot, 1 the place, 2 the walk, 3 a face, 4 the row from its end, 5 the front wheels, 6 the walk back, 8 THE OPENING SHOW (the house lights go down,
   the flames fire beside the gate: r3d-pyro.js), 9 THE INTRODUCTION of rider number `which`: his face, his name and number in the corner). Five riders are introduced one after the other (four to six by the size of the field), each
   for 2.5 seconds; the rest is as it was. The first riders to be introduced and the side of the lens change from race to race (the field's size and the count of the gate). */
/* number 14 (one programme before the race): no lot, no place, no walk (the pre-game show says the place); after the opening (flames) the riders are introduced (4 on the first race of the day, 2 on every other), then the row and the wheels, then the plain shot */
/* outdoors (out): no flames, no dark house; before the first race of the day the flight and the show have shown the place and the riders: only the row and the wheels; before the others two riders are introduced */
function planOf(n,cnt,first,out){ if(out){ const O=[[0,1.5,0]]; let u=1.5; if(!first) for(let j=0;j<2;j++){ O.push([u,u+2.5,9,j]); u+=2.5; } O.push([u,u+3.4,4],[u+3.4,u+6.2,5],[u+6.2,1e9,0]); return O; }
  const P=[[0,1.5,0],[1.5,6.1,8]]; let t=6.1; const m=first?(n>=9?4:3):2; for(let j=0;j<m;j++){ P.push([t,t+2.5,9,j]); t+=2.5; } P.push([t,t+3.4,4],[t+3.4,t+6.4,5],[t+6.4,1e9,0]); return P; }
export function createPreGate(env){
  const V=env.view, E=env.E, T=env.T, RG=env.RG, ord=[], PX=[], PZ=[];
  let bsh=null, base=0, sawShow=false, kind=-1, key=null, lastOn=false, back=false, fc=0, dirn=1, side=1, PLAN=planOf(20,0), cnt=0, pyroOn=false, introIdx=-1, lotOn=false; const PY=env.pyro||null, LOT=env.lot||null;
  /* the riders to introduce: the first ones of the field who stand at the gate (the order of the field's own list), the first one chosen by the gate's count */
  function introRider(j){ const rs=V.rs, L=[]; for(let i=0;i<rs.length;i++){ const q=rs[i]; if(q&&q.pos&&!(q.gone&&!q.crash)) L.push(i); } if(!L.length) return -1; const o=cnt%3; return L[Math.min(L.length-1,j*2+o>=L.length?j:j*2+o)]; }
  function sortRow(){ const rs=V.rs; ord.length=0; for(let i=0;i<rs.length;i++){ const q=rs[i]; if(q&&q.pos&&!(q.gone&&!q.crash)) ord.push(i); } ord.sort((a,b)=>rs[a].lat-rs[b].lat); }
  function rowAt(f,o){ const rs=V.rs, n=ord.length, g=clamp(f,0,n-1), i=Math.floor(g), j=Math.min(n-1,i+1), k=g-i, a=rs[ord[i]].pos, b=rs[ord[j]].pos; o[0]=lerp(a.x,b.x,k); o[1]=lerp(a.y,b.y,k)-1.0; o[2]=lerp(a.z,b.z,k); return o; }
  const P=[0,0,0], Q=[0,0,0];
  /* the show: flames and the dimmed house (env.pyro, r3d-pyro.js; the tester: not before 1990, as at the finish), and the name of the rider who is introduced in the corner of the picture (the page's own caption card: .mx-fly on the solo page, .mxp-fly on the TV) */
  const esc=t=>String(t==null?"":t).replace(/[&<>]/g,c=>c==="&"?"&amp;":c==="<"?"&lt;":"&gt;");
  function lotShow(on){ if(LOT&&lotOn!==on){ lotOn=on; LOT.show(on); } }
  function show(k,dim,half,who){ GATE.who=who==null?-1:who; if(PY&&!(V.year>0&&V.year<1990)){ if(k>0||dim>0){ PY.set(V.gate,half,k,dim); pyroOn=true; } else if(pyroOn){ PY.end(); pyroOn=false; } }
    if(typeof document==="undefined") return; let el=document.getElementById("mxIntro");
    if(who==null||who<0){ if(el&&introIdx!==-1){ el.classList.remove("is-on"); introIdx=-1; } return; }
    if(who===introIdx) return; const host=document.getElementById("arena")||document.getElementById("mxpMain"); if(!host) return; if(!el){ el=document.createElement("div"); el.id="mxIntro"; el.className=document.getElementById("arena")?"mx-fly":"mxp-fly"; host.appendChild(el); }
    const w=(V.list||[])[who]||{}; if(!w.name){ el.classList.remove("is-on"); return; } introIdx=who; const SL=window.MXWar&&window.MXWar.ShowLook; el.innerHTML=(SL&&w.num!=null?SL.plate(w.color,w.num):"")+"<b>"+esc(w.name)+"</b><span>"+(w.num!=null?"#"+esc(w.num):"")+"</span>"; el.classList.add("is-on"); }   /* (the programme: the plate in his colours, show-look.js) */
  /* the lens shift that puts the subject in the middle of the free part of the picture (the timing table on the left of the solo page) */
  function frame(fov,sub){ RG.outside=false; const f=env.free(), asp=Math.max(0.2,V.W/Math.max(1,V.H)); RG.fov=fov; RG.roll=0; RG.near=0.4; RG.clr=1.0; RG.follow=false; RG.sx=sub?(f.l+f.r-1):0; RG.sy=sub?(1-f.t-f.b):0; }
  function place(ex,ey,ez,tx,ty,tz){ E.set(ex,ey,ez); T.set(tx,ty,tz); }
  return {
    reset(){ kind=-1; key=null; lastOn=false; back=false; show(0,0,0,null); lotShow(false); },
    back(){ if(back){ back=false; return true; } return false; },
    held(){ return pyroOn||introIdx!==-1||lotOn; },   /* (the opening is on the screen: the camera left the gate shot, so reset() must end it) */
    rig(dt){
      const sh=env.shot(); if(bsh!==sh){ bsh=sh; base=0; sawShow=false; }
      const MXW=(typeof window!=="undefined"&&window.MXWar)||null, SU=MXW&&MXW.ShowUI, SW=MXW&&MXW.Show;
      if(V.flying||SU&&SU.active&&SU.active()){ sawShow=true; if(lastOn){ lastOn=false; back=true; } show(0,0,0,null); lotShow(false); return false; }   /* (the pre-race show is on: its own pictures; the gate's opening waits for its end) */
      if(SW&&SW.skipGate){ show(0,0,0,null); lotShow(false); return false; }   /* (a press of Skip went straight to the drop: no opening, no introductions) */
      if(sawShow){ sawShow=false; base=(sh.t||0)-1.5; }
      const t=(sh.t||0)-base;
      if(V.mode!=="gate"||V.rev||!V.gate||V.rs.length<3||t<0){ if(lastOn){ lastOn=false; back=true; } show(0,0,0,null); lotShow(false); return false; }
      if(V.flying&&V.flying()){ show(0,0,0,null); lotShow(false); return false; }   /* (the flight over the place has the picture: no card, no show under it) */
      let k=0; for(let i=0;i<PLAN.length;i++) if(t>=PLAN[i][0]&&t<PLAN[i][1]){ k=i; break; }
      const pl=PLAN[k], kd=pl[2], u=clamp((t-pl[0])/(pl[1]-pl[0]),0,1);
      if(kd===0){ if(lastOn){ lastOn=false; back=true; } kind=0; show(0,0,0,null); lotShow(false); if(LOT&&t>0.5&&t<3) LOT.prepare(); return false; }
      if(key!==sh||k!==fc){ if(key!==sh){ key=sh; cnt++; sortRow(); PLAN=planOf(ord.length,cnt,!!(SW&&SW.progFirst),!!(V.C&&V.C.kind!=="stadium")); } fc=k; kind=kd; sortRow(); const n=ord.length; dirn=(n*7+k)%2?1:-1; side=n%2?1:-1; env.cut(); }
      lastOn=true;
      const g=V.gate, th=g.th, fx=Math.cos(th), fz=Math.sin(th), rx=-fz, rz=fx, n=ord.length, rs=V.rs, aspP=V.W/Math.max(1,V.H)<1;
      if(kd===2||kd===6){   /* the slow walk: a man with a camera on his shoulder, a few metres in front of the row, about a metre a second */
        const span=Math.min(n-1,kd===6?9:7), f0=kd===6?(dirn>0?n-1-span-1:span+1):(dirn>0?1:n-2), f=f0+dirn*span*ss(u*0.5+0.5*u*u);
        rowAt(f,P); rowAt(f+dirn*0.9,Q); const hh=kd===6?2.5:1.5, d=kd===6?4.8:3.3;
        place(P[0]+fx*d+rx*dirn*0.4,P[1]+hh,P[2]+fz*d+rz*dirn*0.4, Q[0]+fx*0.5,Q[1]+(kd===6?1.2:1.5),Q[2]+fz*0.5); frame(kd===6?40:(aspP?44:37),true); }
      else if(kd===3){   /* a face behind goggles: head and shoulders, a slow push in */
        const q=Math.max(1,Math.min(n-2,Math.round(n*0.37)+((n&1)?1:0))); rowAt(q,P); const d=lerp(3.4,2.7,ss(u));
        place(P[0]+fx*d+rx*0.25,P[1]+1.62,P[2]+fz*d+rz*0.25, P[0]+fx*0.15,P[1]+1.6,P[2]+fz*0.15); frame(aspP?24:15.5,true); }
      else if(kd===4){   /* the row from its end, low, telephoto: everybody leans forward, the front wheels on the bar */
        const e=side>0?n-1:0, o=side>0?1:-1; rowAt(e,P); rowAt(side>0?n*0.35:n*0.65,Q); const m=lerp(5.4,4.6,ss(u));
        place(P[0]+fx*4.5+rx*o*m,P[1]+1.0,P[2]+fz*4.5+rz*o*m, Q[0]+fx*0.5,Q[1]+1.0,Q[2]+fz*0.5); frame(aspP?36:26,true); }
      else if(kd===5){   /* the front wheels against the bar, very low, a rider's hands on the bars above them */
        const q=Math.max(1,Math.min(n-2,Math.round(n*0.62))); rowAt(q,P); const d=lerp(3.4,2.9,ss(u));
        place(P[0]+fx*d+rx*0.7,P[1]+0.4,P[2]+fz*d+rz*0.7, P[0]+fx*0.8,P[1]+0.8,P[2]+fz*0.8); frame(aspP?36:24,true); }
      else if(kd===10){   /* THE LOT: the party outside the stadium, down its road toward the lit bowl (r3d-lot.js); no lot, the place from the floor as before */
        const fv=LOT?LOT.shot(u,E,T):0; if(fv){ lotShow(true); LOT.frame(t); frame(aspP?64:fv,false); RG.outside=true; } else { rowAt(0,P); const o=1; place(P[0]+fx*2.2+rx*o*2.6,P[1]+1.7,P[2]+fz*2.2+rz*o*2.6, P[0]+fx*(1.2)+rx*o*40,P[1]+7,P[2]+fz*(1.2)+rz*o*40); frame(aspP?58:46,false); } }
      else if(kd===8){   /* THE OPENING SHOW: the lens ahead of the row at the height of a man, looking back at it, a slow push in; the house goes dark, the flames fire either side of the row, the lights come back */
        let lo=1e9, hi=-1e9; for(let i=0;i<n;i++){ const l=rs[ord[i]].lat; if(l<lo) lo=l; if(l>hi) hi=l; } const half=Math.max(6,(hi-lo)/2+2), tt=u*(pl[1]-pl[0]), k=ss(clamp((tt-0.55)/0.5,0,1))*(1-ss(clamp((tt-3.3)/0.8,0,1))), dim=ss(clamp(tt/0.45,0,1))*(1-ss(clamp((tt-3.6)/0.9,0,1)));
        rowAt((n-1)/2,P); const d=lerp(23,19,ss(u));
        place(P[0]+fx*d,P[1]+2.0,P[2]+fz*d, P[0]+fx*5,P[1]-0.9,P[2]+fz*5); frame(aspP?60:44,false); show(k,dim,half,null); }
      else if(kd===9){   /* THE INTRODUCTION of one rider: his face, a slow push in; his name and number in the corner; the side of the lens is the rider's and the gate's */
        const which=pl[3]|0, ix=introRider(which); if(ix<0){ env.safeCam(E,1.2); return true; } const rp=V.rs[ix].pos; P[0]=rp.x; P[1]=rp.y-1.0; P[2]=rp.z; const d=lerp(3.7,2.9,ss(u)), o=((which+cnt)&1?1:-1)*0.42;
        place(P[0]+fx*d+rx*o,P[1]+1.62,P[2]+fz*d+rz*o, P[0]+fx*0.15,P[1]+1.6,P[2]+fz*0.15); frame(aspP?26:16,true); show(0,0,0,ix); }
      else if(kd===1){   /* the place: from the floor beside the row, past the helmets, over the track to the people (a slow pan) */
        rowAt(side>0?n-1:0,P); const o=side>0?1:-1, a=lerp(-0.2,0.2,ss(u));
        place(P[0]+fx*2.2+rx*o*2.6,P[1]+1.7,P[2]+fz*2.2+rz*o*2.6, P[0]+fx*(1.2+a*22)+rx*o*40,P[1]+7,P[2]+fz*(1.2+a*22)+rz*o*40); frame(aspP?58:46,false); }
      if(kd!==8&&kd!==9) show(0,0,0,null);
      if(kd!==10) lotShow(false);
      env.safeCam(E,1.2);
      return true; }
  };
}
