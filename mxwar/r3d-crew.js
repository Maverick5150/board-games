/* MOTOCROSS WAR 3D - THE PEOPLE WHO WORK BESIDE THE TRACK (brief 93, the CEO 2026-12-23: "Everything must move"): the starter with his flags, the marshal at a fall, the flag marshals at their posts, photographers, the
   mechanics with their pit boards. Every one is a real little figure of ten joints: he turns to watch the riders, shifts his weight, waves with a real arm, steps back from a bike that comes close, crouches
   (a photographer follows them through his lens), holds the board up as the pack comes by, runs to a fallen rider and waves the others round him. Nobody moves in step with another.
   ONE draw call for all of them, their flags, cameras and boards (an instanced mesh; the vertex shader bends the joints; about 330 triangles a man on the Fire TV, those out of the picture are not drawn). The figures
   replace the old starter and marshal of r3d-world.js (eight draw calls when both showed). No Math.random, nothing allocated per frame. ES module (three.js r160).
   createCrew(C, look, q, {ground(x, z) -> {y, in}}) -> {mesh, frame(dt, tw, T, RST, cam), flagman({marshal}) -> {grp, wave(t, amp), setTex(tex)} (the API of flaggerBuild), stats()} */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {lin,clamp,sstep,rngf} from "./r3d-util.js";
import {inTheWay} from "./r3d-props.js";
import {gateFolk} from "./r3d-gatecrew.js";   /* the people at the gate (the audit of the start) */
import {crewBody,crewMat,dress,HIP,FOOTZ} from "./r3d-crew-body.js";
import {CARDS,createCards,cardCell} from "./r3d-crew-cards.js";   /* the eight of them as photo cards, nearer than 15 m (package 9) */   /* the figure, its sheet of cloth and skin, its shader (package 9) */
const MXG=(typeof window!=="undefined"?window:globalThis).MXWar, CO=()=>MXG.Course, PI=Math.PI, TAU=PI*2;
const FARB=46, FLAGS={yellow:1,white:2,green:3,checkered:4,red:5,blue:6}, CAMERA=10, BOARD=11;

/* (the figure, its cloth and skin sheet and its shader: r3d-crew-body.js) */

/* ---------------- who stands where ---------------- */
const VEST=["#c9541c","#c9541c","#a89a2c"], SHIRT=["#1d2a4a","#3a3d46","#7a1f24","#e8e6e0","#22543a","#5a4a86"];
/* how much the ground at (x, z) rises under him, 0.4 m to every side of his feet; more than 0.40 m (27 degrees) is too steep: the sides of the jumps are walls, nobody stands there, nobody is sent there (ground() answers with one and the same object: its number is taken at once) */
const FEET=[0.4,0,-0.4,0,0,0.4,0,-0.4], STEEP=0.40;
function rise(ground,x,z){ let a=ground(x,z).y, b=a; for(let k=0;k<8;k+=2){ const y=ground(x+FEET[k],z+FEET[k+1]).y; if(y<a) a=y; else if(y>b) b=y; } return b-a; }
function steep(ground,x,z){ return rise(ground,x,z)>STEEP; }
function posts(C,look,q,ground,avoid,exit){
  const Co=CO(), o={}, L=C.L, out=[], R=rngf(4177+Math.round(L)), outd=C.kind==="outdoor", add=(k,x,z,th,extra)=>{ out.push(Object.assign({k,x,z,th},extra||{})); };
  /* a free place beside the lane at s: `off` metres outside its edge, clear of every other lane by `room`, nobody within 7 m, ground to stand on */
  const place=(s,offs,room,near,sep)=>{ for(const off of offs) for(const sd of near||[1,-1]){ const f=Co.frame(C,s,o), lat=sd*(f.hw+off), x=f.x-Math.sin(f.th)*lat, z=f.z+Math.cos(f.th)*lat, F=C.layout&&C.layout.floor; if(F&&!outd&&(x<F[0]+0.6||x>F[1]-0.6||z<F[2]+0.6||z>F[3]-0.6)) continue; const g=ground(x,z); if(-g.in<room||C.exit&&C.exit.near(x,z)<(outd?4.2:3.4)) continue; if(out.some(p=>Math.hypot(p.x-x,p.z-z)<(sep||7))||(avoid||[]).some(p=>Math.hypot(p.x-x,p.z-z)<(p.hw||0)+2.6)||steep(ground,x,z)) continue; return {x,z,th:Math.atan2(-Math.cos(f.th)*sd,Math.sin(f.th)*sd),s,sd}; } return null; };
  const n=outd?10:7; for(let i=0;i<n;i++){ for(let q2=0;q2<8;q2++){ const s=L*((i+0.35)/n)+q2*3.5, p=place(s,[1.35,1.8],1.05); if(p){ add("post",p.x,p.z,p.th,{s:p.s,sd:p.sd}); break; } } }
  const J=C.feats.filter(f=>f.k==="jump"||f.k==="step"||f.k==="rhythm").sort((a,b)=>(b.big?1:0)-(a.big?1:0)||(b.h||0)-(a.h||0)); let np=0; for(const f of J){ if(np>=(outd?5:4)) break; for(const ds of [f.to-2,f.to+4,(f.from+f.to)/2]){ const p=place(ds,[2.0,2.6,1.6],1.4); if(p){ add("photo",p.x,p.z,p.th,{s:p.s,sd:p.sd}); np++; break; } } }

  /* (2026-12-27) PEOPLE IN TWOS AND THREES: the track crew with rakes and shovels, security with folded arms, medics, photographers side by side: one stands where there is room beside the lane, the others a step along it */
  { const kinds=outd?["crew3","photo2","sec2","med2","crew2","photo1","crew3","sec2","med2"]:["crew3","photo2","sec2","med2","crew2","photo1"],   /* (package 9: one photographer alone: a figure less in the busiest pictures) */ ng=kinds.length, TOOL=[12,13,0,12,13]; let ti=0;
    for(let i=0;i<ng;i++){ const kd=kinds[i], n=+kd.slice(-1), base=kd.slice(0,-1); let p0=null;
      for(let q2=0;q2<10&&!p0;q2++){ const s=L*((i+0.62)/ng)+q2*5.5; p0=place(s,base==="photo"?[2.2,2.8]:[1.9,2.5,3.2],1.5,null,4.5); }
      if(!p0) continue; const sd=p0.sd, dl=base==="crew"?1.5:1.05;
      for(let j=0;j<n;j++){ let p=j?place(p0.s+j*dl*(j%2?1:-1),[1.9,2.5,3.2],1.5,[sd],0.8):p0; if(!p) continue;
        const o=base==="crew"?{it:TOOL[ti++%5]}:base==="photo"?{it:CAMERA}:{it:0}; add(base,p.x,p.z,p.th,Object.assign({s:p.s,sd:p.sd,g:base},o)); } } }
  { let nb=0; for(let s=18;s<70&&nb<0;s+=5.5){ const p=place(s,[1.5,2.0],1.2); if(p){ add("board",p.x,p.z,p.th,{s:p.s,sd:p.sd}); nb++; } } }
  /* number 13: the marshal at the way out (r3d-exitgate.js): beside the mouth, on the side they do not come from, clear of their way and of every lane, on level ground, not right before the lens that looks at them */
  if(exit){ const g=exit.gate, l=exit.lane, c=Math.cos(g.th), s=Math.sin(g.th), P=exit.P, m=P[Math.max(0,Math.round(exit.kind==="tunnel"?(exit.L-14)/0.5:g.i-8))], from=Math.sign(-(m.x-g.x)*s+(m.z-g.z)*c)||1, LE=exit.lenses||[]; let b=null;
    for(const far of [3.5,0]) for(const sd of [-from,from]) for(const [a,w] of l?[[0.4,3.3],[-0.4,3.5],[1.2,3.4],[2.2,3.4]]:[[-1.15,3.35],[-1.7,3.3],[-0.75,3.7],[-0.8,4.3],[-1.6,4.3],[-0.8,5.2],[-1.8,5.2]]){ if(b) break; const x=g.x+c*a-s*w*sd, z=g.z+s*a+c*w*sd; if(ground(x,z).in>-0.35||exit.near(x,z)<1.7||LE[0]&&Math.hypot(LE[0].x-x,LE[0].z-z)<far||far&&steep(ground,x,z)) continue; b={x,z,sd}; }
    if(b) add("usher",b.x,b.z,Math.atan2(m.z-b.z,m.x-b.x),{sd:b.sd}); }
  const KC={crew:["#c9541c","#a89a2c","#3a3d46","#22543a","#c9541c","#7a1f24"],sec:["#a89a2c","#a89a2c","#9c9428"],med:["#8e2f27","#8e2f27","#a9a79f"],photo:["#c9541c","#1d2a4a","#3a3d46","#a89a2c","#7a1f24","#e8e6e0","#22543a"]};
  try{ for(const d of gateFolk(C,Co,ground,steep)) add(d.k,d.x,d.z,d.th,{s:0,sd:d.sd,fc:d.fc}); }catch(e){}
  /* (2026-12-27) no two neighbours alike: each man's colour, build, pose and stance differ from the one placed before him (a group of two or three stands within a few metres) */
  let lc=-1, lb=0, lv=0; out.forEach((p,i)=>{ const L2=KC[p.k]?KC[p.k].length:SHIRT.length; let ci=(R()*L2)|0; if(ci===lc) ci=(ci+1)%L2; lc=ci; p.jk=p.fc||p.k==="photo"?1:0; p.c=lin(p.fc||(p.k==="usher"?VEST[i%2?2:0]:p.k==="post"?VEST[i%3]:p.k==="crew"?VEST[i%2?0:2]:KC[p.k]?KC[p.k][ci]:SHIRT[ci])); p.tr=p.k==="post"||p.k==="usher"?0:R()<0.45?1:0; p.ph=R()*TAU; p.w=0.7+0.7*R(); p.sc=1; p.sk=(R()*45)|0;
    p.b=(lb+1+((R()*3)|0))%4; lb=p.b; p.pv=(lv+1+((R()*5)|0))%6; lv=p.pv; p.wt=(i%2?1:-1)*(0.45+0.55*R()); p.kn=0; });
  /* (package 9) what each one wears and which of the twelve faces is his: nobody within 10 m has the same face, cap or pose as another */
  out.forEach((p,i)=>{ const near=out.filter((o,j)=>j<i&&Math.hypot(o.x-p.x,o.z-p.z)<10); p.lk=dress(p.fc?"team":p.k,R,near.map(o=>o.lk)); if(p.fc||p.k==="med") p.jk=1; else if(p.k==="photo") p.jk=0;
    /* (repair 12 a) one of the eight on the card sheet, if one of his kind is not already within 10 m: he wears that man's face and clothes and stands as he does on the card (so that the card and the figure are one man) */
    p.cd=-1; if(!p.fc){ const own=near.map(o=>o.cd), pvs=near.map(o=>o.pv), cs=[]; CARDS.forEach((c,ci)=>{ if(c.k===p.k&&(p.k!=="crew"||p.it===12)&&own.indexOf(ci)<0) cs.push(ci); });
      if(cs.length){ const ci=cs[(R()*cs.length)|0], c=CARDS[ci]; let j=p.k==="photo"?0:(R()*2)|0; if(p.k!=="photo"&&c.poses[j].pv>=0&&pvs.indexOf(c.poses[j].pv)>=0) j=1-j;
        p.cd=ci; p.cj=j; p.c=lin(c.c); p.lk=c.lk; p.b=c.b; p.jk=c.jk; p.tr=0; p.sk=0; p.wt=c.poses[j].w; if(p.k==="photo") p.ph=p.ph%PI;   /* (on his card he kneels on the right knee) */ if(c.poses[j].pv>=0) p.pv=c.poses[j].pv; } }
    const FOLD=k=>k==="sec"||k==="med"||k==="crew"||k==="usher"; if(FOLD(p.k)&&p.cd<0){ const used=near.map(o=>FOLD(o.k)?o.pv:-1); for(let t=0;t<6&&used.indexOf(p.pv)>=0;t++) p.pv=(p.pv+1)%6; } }); return out; }
/* 2026-12-26 (after a fall): THE AIDS: the marshals and medics who come to a man whose race is over (r3d-after.js menOf says where each of them is and what he does at this moment of the race): their poses. aid(k, colour, x, y, z, heading, speed, metres walked, since, what, his number, the clock) -> the figure */
const NAID=12, AIDC={m:lin("#c9541c"),d:lin("#b4b6b0"),s:lin("#a89a2c")};   /* (s: number 11, security in plain bright vests) */
function aidPose(p,col,x,y,z,h,v,g,since,act,ph,t){ p.x=x; p.y=y; p.z=z; p.th=h; p.c=AIDC[col]||AIDC.m; p.lk=p.lks?p.lks[col]||p.lks.m:p.lk; p.jk=col==="d"?1:0; p.tr=0; p.side=0; p.ph=ph; p.v=v; p.gait=g*(v>2.5?2.7:3.9); p.item=0; p.fl=0; p.hp=-0.2; const s=Math.sin(p.gait)*Math.min(1,v/2), a=Math.sin(t*2.3+ph), b=Math.sin(t*1.7+2*ph), w=sstep(0,0.6,since), run=clamp((v-1.2)/3,0,1);
  let aP=0.10+0.04*a, aA=0.10, aE=0.30, bP=0.10-0.04*a, bA=0.10, bE=0.30, lean=0.04, cr=0, hy=0.35*Math.sin(t*0.4+ph), tw=0;
  if(act==="go"){ lean=0.06+0.18*run; aP=s*0.9; bP=-s*0.9; aE=bE=0.4+0.95*run; hy=0; }
  else if(act==="push"){ lean=0.42; aP=1.30; bP=1.30; aE=bE=0.30; aA=bA=0.02; hy=0; p.hp=0.1; }
  else if(act==="bars"){ lean=0.24; aP=0.95; aE=0.45; aA=-0.10; bP=1.15; bE=0.25; bA=-0.05; hy=0; }
  else if(act==="lift"){ const u=0.5+0.5*Math.cos(Math.min(PI,since*1.35)); lean=0.18+0.55*u*w; cr=0.42*u*w; aP=0.9+0.3*u; bP=0.9+0.3*u; aE=bE=0.2; hy=0; p.hp=-0.35; }
  else if(act==="ready"){ lean=0.14; aP=0.75+0.1*a; bP=0.7-0.1*a; aE=bE=0.6; hy=0; }
  else if(act==="kneel"){ cr=0.80*w; lean=0.34*w; aP=0.85+0.14*a; aE=0.55+0.2*b; bP=0.70+0.16*b; bE=0.70+0.18*a; aA=bA=0.02; hy=0.12*b; p.hp=-0.45; }
  else if(act==="help"){ cr=0.16; lean=0.34; aP=1.0; bP=1.0; aE=bE=0.35; hy=0; p.hp=-0.3; }
  else if(act==="esc0"||act==="esc1"){ lean=0.08; const inR=act==="esc0"; if(inR){ aP=0.55; aA=0.55; aE=0.65; bP=1.0; bE=1.2; } else { bP=0.55; bA=0.55; bE=0.65; aP=1.0; aE=1.2; } hy=inR?0.4:-0.4; }
  else if(act==="wrap"){ lean=0.30; aP=bP=1.15; aA=bA=-0.20; aE=bE=0.55; hy=0; p.hp=-0.1; }   /* (number 11: both arms round the man from behind) */
  else if(act==="pull"){ lean=-0.20; aP=bP=1.05; aA=bA=-0.15; aE=bE=0.50; hy=0; p.hp=-0.1; cr=0.10; }
  else if(act==="hold"){ lean=-0.06; aP=0.85; bP=0.80; aA=bA=-0.10; aE=bE=0.55; hy=0.25*Math.sin(t*0.9+ph); }
  else if(act==="block"){ lean=0.05; aP=1.20; bP=1.20; aA=bA=0.55; aE=bE=0.20; hy=0.3*Math.sin(t*1.3+ph); }   /* (the marshal between them, arms out) */
  else if(act==="lead"){ lean=0.0; aP=0.70; bP=0.55; aA=bA=-0.05; aE=bE=0.60; hy=0.2*Math.sin(t*0.7+ph); }
  else if(act==="flag"){ aP=0.62; aE=1.35; aA=0.18; bP=0.25; hy=0.55*Math.sin(t*0.5+ph); p.item=FLAGS.yellow; p.fl=0.5; if(since<26){ const q=t*4.6+ph; aP=2.55+0.12*Math.sin(q*0.5); aA=0.18+0.7*Math.sin(q); aE=0.25+0.18*Math.sin(q+0.8); p.fl=1.1; } }
  p.lean=lean; p.cr=cr; p.aP=aP; p.aA=aA; p.aE=aE; p.bP=bP; p.bA=bA; p.bE=bE; p.hy=hy; p.tw=tw; p.aT=0; p.bT=0; }

export function createCrew(C,look,q,opt){
  const ground=opt.ground, PR=opt.props||null, CLAIM=new Set(), SEENAT=new Map(), lo=!!q.lo, U={uT:{value:0}}, geo=crewBody(lo), mat=crewMat(U,q), A=posts(C,look,q,ground,opt.avoid,opt.exit), MAXN=A.length+2+NAID, AT=["iP","iL","iT","iR","iQ","iC","iD","iG"], BUF=AT.map(k=>{ const a=new THREE.InstancedBufferAttribute(new Float32Array(MAXN*4),4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k,a); return a; });
  const RDY=mat.userData.RD, SHEET=mat.userData.sheet, mesh=new THREE.Mesh(geo,mat); mesh.name="mx-crew"; mesh.frustumCulled=false; geo.instanceCount=0; const PXM=13, Co=CO(), ST={drawn:0,runs:0,steps:0};
  /* a person: home, where he is now, his pose (every number is eased toward what he wants) */
  const API={ex:null};   /* (number 13: ex() -> VIEW.exit, who comes to the way out next: r3d-cams.js sets it) */
  const mk=(d,i)=>({k:d.k,x0:d.x,z0:d.z,th0:d.th,x:d.x,z:d.z,y:0,th:d.th,s:d.s||0,sd:d.sd||1,c:d.c,tr:d.tr||0,ph:d.ph||0,w:d.w||1,v:0,gait:0,cr:0,crT:0,lean:0,tw:0,hy:0,hp:0,aP:0.1,aA:0.12,aE:0.25,bP:0.1,bA:0.12,bE:0.25,fl:0,flT:0,item:d.it!=null?d.it:d.k==="photo"?CAMERA:d.k==="board"?BOARD:d.k==="post"?FLAGS.yellow:0,near:-1,nd:99,sk:d.sk|0,job:null,tx:d.x,tz:d.z,hop:0,wait:0,up:0,i:i,on:true,yG:NaN,r:d.k==="photo"||d.k==="board"?1.6:2.6,see:-1,b:d.b|0,jk:d.jk|0,pv:d.pv|0,wt:d.wt||0,kn:0,lk:d.lk||[0,0],gL:0,gR:0});
  const P=A.map(mk), F=[]; for(const p of P) p.yG=ground(p.x,p.z).y; P.forEach((p,i)=>{ p.cd=A[i].cd!=null?A[i].cd:-1; p.cj=A[i].cj|0; p.card=0; p.cv=0; });
  const CD=createCards(MAXN,1.5); mesh.add(CD.mesh); ST.cards=0;   /* (the cards: drawn with the crew, after it) */
  const AID=[], RA=rngf(9071); for(let i=0;i<NAID;i++){ const p=mk({k:"aid",x:0,z:0,th:0,c:AIDC.m},90+i); p.r=2.2; p.on=false; p.lks={m:dress("post",RA,[]),d:dress("med",RA,[]),s:dress("sec",RA,[])}; p.b=i%4; AID.push(p); } let nAid=0;
  API.aid=(M,col,x,y,z,h,v,g,since,act,ph,t)=>{ if(nAid<NAID) aidPose(AID[nAid++],col,x,y,z,h,v,g,since,act,ph,t); };   /* (said anew for every picture: race3d.js crashPose) */
  /* the starter on his stand and the marshal at a fall: race3d.js places and waves them as before */
  function flagman(o){ o=o||{}; const p=mk({k:o.marshal?"fall":"starter",x:0,z:0,th:0,c:lin(o.marshal?"#c9541c":"#2c3242"),tr:0,ph:0.4,lk:dress(o.marshal?"post":"starter",rngf(733+F.length),[]),jk:o.marshal?0:1},P.length+F.length); p.item=FLAGS[o.marshal?"yellow":"white"]; p.amp=0; p.t=0; p.side=2; const grp=new THREE.Object3D(); p.grp=grp; F.push(p); /* (flag.scale.set(k, k, 1): a bigger cloth, up to 2.8 times: r3d-finish.js, the checkered flag at the winner) */ const flag={scale:{x:1,y:1,z:1,set(x,y,z){ this.x=x; this.y=y; this.z=z; p.fs=clamp((x-1)/4,0,0.45); }},position:{x:0,y:0,z:0}};
    return {grp,arm:null,flag,wave(t,a){ p.t=t; p.amp=a; },setTex(t){ const k=t&&t.userData&&t.userData.flag; p.item=FLAGS[k]||FLAGS.red; }}; }
  const wrap=a=>{ while(a>PI) a-=TAU; while(a<-PI) a+=TAU; return a; };
  /* the legs (2026-12-27): both soles always on the ground. Walking: the lowest foot is the ground. Standing: the weight on one leg, the other a step ahead with a bent knee, both feet planted (hip height H, each knee solved to reach it). Kneeling (a photographer when the riders are near, a man at a fallen rider): the front foot flat, the other knee and toes on the dirt, not a seat on thin air */
  const REACH=h=>0.43*Math.cos(h)+0.5, LEG=(h,k)=>0.43*Math.cos(h)+0.41*Math.cos(k-h)+0.09, PLANT=(h,k,f)=>{ const v=(f-0.43*Math.cos(h)-0.09)/0.41; return v>=1?k:h+(k>=h?1:-1)*Math.acos(Math.max(-1,v)); }, FX=(h,k)=>0.43*Math.sin(h)+0.41*Math.sin(h-k);
  /* (package 9) every sole on the ground under it, not on a height worked out for his middle: the ground is asked under each foot (where the hips put it), in the figure's own measure (his build: GS across, HS up) */
  const GS=[1,0.92,1.07,1.14], HS=[1,1.04,0.97,1];
  function under(p,fx,sd){ if(p.k==="starter") return 0; const b=p.b&3, gs=GS[b], c=Math.cos(p.th), s=Math.sin(p.th), x=fx*gs, z=sd*FOOTZ*gs, d=ground(p.x+c*x-s*z,p.z+s*x+c*z).y-p.y; return d>0.3||d<-0.3?0:d/HS[b]; }   /* (the flagger on his stand, or anyone on a step: the boards under him, not the dirt below) */
  function legs(p,k,i){ const a=BUF[1].array, D=BUF[6].array, o=i*4; let hL,hR,kL,kR,H, gL=0, gR=0;
    if(p.v>0.15){ const run=clamp((p.v-1.2)/3.4,0,1), A1=0.42+0.42*run, g=p.gait, s=Math.sin(g), c=Math.cos(g), b=(0.55+0.75*run); hL=s*A1+0.12*run; hR=-s*A1+0.12*run; kL=0.12+b*Math.max(0,c); kR=0.12+b*Math.max(0,-c); gL=under(p,FX(hL,kL),-1); gR=under(p,FX(hR,kR),1); H=Math.max(LEG(hL,kL)+gL,LEG(hR,kR)+gR); }
    else { const cr=clamp(p.cr,0,0.3), h0=cr*1.62, k0=cr*2.45, sh=0.03*Math.sin(p.ph+k*0.31*p.w), w=p.wt||0, aw=Math.abs(w), kn=Math.max(p.kn||0,clamp((p.cr-0.5)/0.3,0,1)), L=w>0;
      const hS=0.03+sh+h0, kS=0.05+k0, hX=0.02+0.15*aw+h0*0.9, kX=hX+0.08+k0*0.2; hL=L?hS:hX; kL=L?kS:kX; hR=L?hX:hS; kR=L?kX:kS;
      gL=under(p,FX(hL,kL),-1); gR=under(p,FX(hR,kR),1);
      H=Math.min(LEG(L?hL:hR,L?kL:kR)+(L?gL:gR),REACH(L?hR:hL)-0.01+(L?gR:gL));
      if(kn>0.01){ /* down on one knee: the front foot flat, the back knee and its toes on the dirt (the back thigh tilts back as far as it must to put the knee on its ground) */
        const fl=p.ph<PI, hF=1.62, kF=1.35, gF=under(p,FX(hF,kF),fl?-1:1), gB=under(p,0,fl?1:-1), HK=LEG(hF,kF)+gF, hB=-Math.acos(clamp((HK-gB-0.035)/0.43,-1,1)), kB=hB+1.92;
        hL+=((fl?hF:hB)-hL)*kn; hR+=((fl?hB:hF)-hR)*kn; kL+=((fl?kF:kB)-kL)*kn; kR+=((fl?kB:kF)-kR)*kn; H+=(HK-H)*kn; if(fl){ gL=gF; gR=gB; } else { gL=gB; gR=gF; }
        const bk=clamp((kn-0.1)/0.4,0,1); kL=fl?PLANT(hL,kL,H-gL):kL+(PLANT(hL,kL,H-gL)-kL)*(1-bk); kR=fl?kR+(PLANT(hR,kR,H-gR)-kR)*(1-bk):PLANT(hR,kR,H-gR); }
      else { kL=PLANT(hL,kL,H-gL); kR=PLANT(hR,kR,H-gR); } }
    p.gL=gL; p.gR=gR; a[o]=hL; a[o+1]=hR; a[o+2]=kL; a[o+3]=kR; D[o]=HIP-H; D[o+1]=p.b|0; D[o+2]=H; D[o+3]=(p.jk|0)+(p.card===1?2:0); return (H-HIP)*HS[p.b&3]; }
  const PK=(e,t)=>Math.min(2.95,Math.max(0,e))+3*Math.round(Math.min(PI,Math.max(0,t||0))*40);   /* (the elbow's bend and its turn about the upper arm in one number: r3d-crew-body.js bendArm) */
  function write(p,i,tw){ let o=i*4, a=BUF[0].array; const dy=legs(p,tw,i); a[o]=p.x; a[o+1]=p.y+dy; a[o+2]=p.z; a[o+3]=p.th; a=BUF[2].array; a[o]=p.lean; a[o+1]=p.tw; a[o+2]=p.hy; a[o+3]=p.hp; a=BUF[3].array; a[o]=p.aP; a[o+1]=p.aA; a[o+2]=PK(p.aE,p.aT); a[o+3]=p.fl; a=BUF[4].array; a[o]=p.bP; a[o+1]=p.bA; a[o+2]=PK(p.bE,p.bT); a[o+3]=p.item+(p.fs||0); a=BUF[5].array; a[o]=p.c[0]; a[o+1]=p.c[1]; a[o+2]=p.c[2]; a[o+3]=p.tr+(p.side||0)+0.01*(p.sk|0); a=BUF[7].array; a[o]=p.lk[0]; a[o+1]=p.lk[1]; a[o+2]=p.gL; a[o+3]=p.gR; }   /* (side 2: his cloth hangs out to the side of the pole, not to the front) */
  /* can he walk from here to there without setting foot on a lane (the last metre does not count) and without climbing the side of a jump (nothing steeper than 39 degrees)? */
  function freeWay(x0,z0,x1,z1){ const d=Math.hypot(x1-x0,z1-z0), n=Math.ceil(d/0.8); let y=ground(x0,z0).y; for(let k=1;k<=n;k++){ const u=k/n, g=ground(x0+(x1-x0)*u,z0+(z1-z0)*u); if((1-u)*d>=1.0&&g.in>-0.35||Math.abs(g.y-y)>0.8*d/n) return false; y=g.y; } return true; }
  let turn=0, SEEN=new Map();
  function jobs(RST){ /* a fall: the nearest marshal who can get there runs to the edge of the lane beside him */
    for(let i=0;i<RST.length;i++){ const st=RST[i], cr=st&&st.crash; if(!cr){ if(SEEN.has(i)) SEEN.delete(i); continue; } if(SEEN.has(i)||cr.t<0.5||cr.t>5) continue; SEEN.set(i,1); let b=null; for(let g=0,lo2=0;g<2&&!b;g++){ let p=null, d=34; for(const c of P){ if(c.k!=="post"||c.job) continue; const q2=Math.hypot(cr.hx-c.x,cr.hz-c.z); if(q2<d&&q2>Math.max(2,lo2+1e-6)){ d=q2; p=c; } } if(!p) break; lo2=d; const dx=cr.hx-p.x, dz=cr.hz-p.z;   /* (the two nearest are asked) */ let u=0, x=0, z=0; for(let k=20;k>0;k--){ const w=k/20; if(ground(p.x+dx*w,p.z+dz*w).in>=-0.45) continue; x=p.x+dx*w*(1-1.1/d); z=p.z+dz*w*(1-1.1/d); if(!steep(ground,x,z)){ u=w; break; } } if(u===0||d*(1-u)>5.5||!freeWay(p.x,p.z,x,z)) continue; b=p; b.jx=x; b.jz=z; } if(b){ b.job={i:i}; b.tx=b.jx; b.tz=b.jz; b.wait=0.3; ST.runs++; } }
    for(const p of P) if(p.job){ const st=RST[p.job.i], cr=st&&st.crash; if(!cr||cr.t>16){ p.job=null; p.tx=p.x0; p.tz=p.z0; p.wait=0.8; } } }
  const E=(a,b,k)=>a+(b-a)*k;
  /* the track crew set a block that a rider has knocked out of its row back on its place: one that lies still for 14 s, outside the lanes, with no rider within 12 m: the nearest man walks to it, bends, sets it back, walks home */
  function fixer(p,dt,tw,RST){ const f=p.fx; const near=(x,z)=>{ if(RST) for(let i=0;i<RST.length;i++){ const st=RST[i]; if(st&&st.visible!==false&&Math.hypot(st.x-x,st.z-z)<12) return true; } return false; };
    if(!f){ if((turn+p.i)%24!==0||p.wait>0||p.hop>0||p.job||!RST) return; const b=PR.stray(p.x0,p.z0,26); if(b<0||CLAIM.has(b)) return; const q2=PR.pose(b), g=ground(q2.x,q2.z); if(g.in>0.9||near(q2.x,q2.z)){ SEENAT.delete(b); return; }
      if(!SEENAT.has(b)){ SEENAT.set(b,tw); return; } if(tw-SEENAT.get(b)<14) return; const dx=p.x-q2.x, dz=p.z-q2.z, l=Math.hypot(dx,dz)||1, a0=Math.atan2(dz,dx); let x=0, z=0, ok=false; for(const da of [0,0.9,-0.9,1.8,-1.8,PI]){ x=q2.x+Math.cos(a0+da)*0.95; z=q2.z+Math.sin(a0+da)*0.95; const gg=ground(x,z); if(gg.in<-0.25&&!steep(ground,x,z)&&freeWay(p.x,p.z,x,z)){ ok=true; break; } } if(!ok){ SEENAT.set(b,tw+30); return; }
      p.fx={b:b,ph:0,t:0,x:q2.x,z:q2.z}; CLAIM.add(b); p.tx=x; p.tz=z; p.wait=0; return; }
    if(near(f.x,f.z)&&f.ph===0){ CLAIM.delete(f.b); SEENAT.delete(f.b); p.fx=null; p.tx=p.x0; p.tz=p.z0; p.wait=1.5; return; }
    if(f.ph===0){ if(Math.hypot(p.tx-p.x,p.tz-p.z)<0.3){ f.ph=1; f.t=0; } }
    else { f.t+=dt; p.tx=p.x; p.tz=p.z; if(f.t>1.9){ PR.putBack(f.b); CLAIM.delete(f.b); SEENAT.delete(f.b); p.fx=null; p.tx=p.x0; p.tz=p.z0; p.wait=1.2; } } }
  function live(p,dt,tw,RST){
    if(PR&&p.k==="crew") fixer(p,dt,tw,RST);
    /* who comes by: the nearest rider, looked for every fourth frame */
    if(RST&&(turn+p.i)%4===0){ let b=-1, bd=1e9; for(let i=0;i<RST.length;i++){ const st=RST[i]; if(!st||st.visible===false) continue; const cr=st.crash, dx=(cr?cr.hx:st.x)-p.x, dz=(cr?cr.hz:st.z)-p.z; let d=dx*dx+dz*dz; if(p.job&&i===p.job.i) d*=0.04; else if(!cr){ const ap=-(dx*Math.cos(st.th)+dz*Math.sin(st.th)); if(ap<0) d*=2.2; } if(d<bd){ bd=d; b=i; } } p.near=b; p.nd=Math.sqrt(bd); }
    /* (2026-12-26, the blue flag: a man about to be lapped comes up to this post: he is shown it until he is by. The colour changes while the cloth hangs rolled) */
    if(p.k==="post"&&RST&&(turn+p.i)%4===0){ let b=-1, bd=FARB*FARB; if(!p.job) for(let i=0;i<RST.length;i++){ const st=RST[i]; if(!st||!st.blue||st.visible===false||st.crash) continue; const dx=st.x-p.x, dz=st.z-p.z, d=dx*dx+dz*dz; if(d<bd&&CO().wrap(C,p.s+2-st.s)<FARB+2){ bd=d; b=i; } } if(b>=0){ p.near=b; p.nd=Math.sqrt(bd); p.bl=1.2; } }
    if(p.bl>0) p.bl-=dt;
    if(p.k==="usher"){ const X=API.ex?API.ex():null, n2=X&&X.on?X.next():-1; if(n2>=0&&RST&&RST[n2]&&RST[n2].visible!==false){ p.near=n2; p.go=1; } else p.go=0; }   /* (who comes next is his man) */
    const st=RST&&p.near>=0?RST[p.near]:null, tx=st?(st.crash?st.crash.hx:st.x):p.x+Math.cos(p.th0)*9, tz=st?(st.crash?st.crash.hz:st.z):p.z+Math.sin(p.th0)*9, ty=st?st.y+0.9:p.y+1.4, dx=tx-p.x, dz=tz-p.z, d=Math.sqrt(dx*dx+dz*dz);
    /* walking: to a job, back home, a step back from a bike that comes too close */
    if(p.hop>0){ p.hop-=dt; if(p.hop<=0&&!p.job){ p.tx=p.x0; p.tz=p.z0; } } else if(st&&!st.crash&&!p.job&&d<2.7&&st.v>5&&Math.abs(-dx*Math.sin(st.th)+dz*Math.cos(st.th))<1.75){ p.hop=1.3+0.5*p.w; ST.steps++; const l=d||1, bx=p.x-dx/l*0.95, bz=p.z-dz/l*0.95; if(ground(bx,bz).in<-0.6&&!steep(ground,bx,bz)){ p.tx=bx; p.tz=bz; } }
    if(p.wait>0) p.wait-=dt; const wx=p.tx-p.x, wz=p.tz-p.z, wd=Math.sqrt(wx*wx+wz*wz), go=wd>0.12&&p.wait<=0, vT=go?Math.min(p.job||p.run?5.2:p.hop>0?2.6:1.5,wd*3):0; p.v=E(p.v,vT,Math.min(1,dt*6)); let face; if(p.v>0.1&&wd>1e-3){ const m=Math.min(wd,p.v*dt); p.x+=wx/wd*m; p.z+=wz/wd*m; p.gait+=m*(p.v>2.5?2.7:3.9)*(p.hop>0&&!p.job?-1:1); const g=ground(p.x,p.z).y; p.yG=p.yG!==p.yG?g:E(p.yG,g,Math.min(1,dt*12)); face=p.hop>0&&!p.job?Math.atan2(dz,dx):Math.atan2(wz,wx); } else { const a=Math.atan2(dz,dx), da=wrap(a-p.th0); face=p.job||p.run===1?a:p.th0+clamp(da,-1.15,1.15)*(d<40?1:0.3); if(p.k==="usher"&&p.go) face=a; }
    if(p.yG!==p.yG) p.yG=ground(p.x,p.z).y; p.y=p.yG; if(!p.card){ const df=wrap(face-p.th), r=(p.v>0.6?7:p.k==="photo"?3.4:2.2)*dt; p.th=wrap(p.th+clamp(df*Math.min(1,dt*7),-r,r)); }
    const hy0=p.hy, hp0=p.hp, tw0=p.tw, seen=wrap(Math.atan2(dz,dx)-p.th), k6=Math.min(1,dt*7), k3=Math.min(1,dt*3.2), idle=Math.sin(tw*0.43*p.w+p.ph), id2=Math.sin(tw*0.27*p.w+p.ph*2.1); p.hy=E(p.hy,clamp(seen,-1.15,1.15)*(d<60?0.86:0.2)+0.12*id2,k6); p.hp=E(p.hp,clamp(Math.atan2(ty-p.y-1.65,Math.max(1,d)),-0.6,0.6),k3); p.tw=E(p.tw,clamp(seen*0.32,-0.4,0.4),k3);
    const walk=p.v>0.4, sw=Math.sin(p.gait)*Math.min(1,p.v/2);
    let aP=0.10+0.05*idle, aA=0.10, aE=0.30, bP=0.08-0.05*idle, bA=0.10, bE=0.30, lean=0.03+0.02*id2, cr=0, fl=0, kn=0, aT=0, bT=0, cOK=p.cd>=0;
    if(p.k==="post"){ const fallen=!!p.job, danger=st&&(st.crash&&d<42); fl=0.55+0.25*idle; aP=0.55; aE=2.55+0.04*idle; aA=0.25; p.side=0;   /* the flag held ready, its pole upright beside his head (his face clear) */
      const blue=p.bl>0&&!fallen&&!danger&&!walk, col=blue?FLAGS.blue:FLAGS.yellow; if(p.item!==col){ if(p.fl<0.16||fallen||danger) p.item=col; else fl=-0.3; }
      if(blue&&p.item===col){ const t=tw*3.6+p.ph; aP=2.05+0.10*Math.sin(t*0.5); aA=0.30+0.62*Math.sin(t); aE=0.30+0.16*Math.sin(t+0.8); fl=1.1; bP=0.2; lean=0.12; ST.blue=(ST.blue||0)+1; }
      if(fallen&&!walk||danger&&!walk){ const t=tw*5.1+p.ph; aP=2.75+0.12*Math.sin(t*0.5); aA=0.18+0.78*Math.sin(t); aE=0.22+0.18*Math.sin(t+0.8); fl=1.15; bP=1.0+0.5*Math.sin(t*0.6+1); bA=0.55; bE=0.5; if(fallen&&wd<0.3) cr=0.16; lean=0.10; }
      else if(st&&d<9&&!walk) lean=-0.05; cOK=cOK&&!fallen&&!danger&&!blue&&p.item===FLAGS.yellow; }
    else if(p.k==="photo"){ const close=st&&d<26; cr=0.03; if(p.cd>=0){ p.cj=close?1:0; if(close&&Math.abs(wrap(face-p.th))>0.22) cOK=false; }   /* (the card shoots too, kneeling, while he already faces his man: a man to follow is the figure's) */ kn=close&&p.cd>=0?1:0; fl=close?1:0; aP=close?0.95:0.05; aE=close?2.0:0.25; aA=close?0.28:0.10; aT=close?0.5:0; bP=close?1.12:0.06; bE=close?1.72:0.40; bA=close?0.18:0.12; bT=close?0.7:0; lean=close?0.20:0.10; p.hp*=0.8; }
    else if(p.k==="board"){ if(st&&!st.crash&&d<24&&d>3) p.up=2.2; if(p.up>0) p.up-=dt; const u=p.up>0; aP=u?2.72+0.10*Math.sin(tw*3.1+p.ph):0.12; aE=u?0.20:0.22; aA=u?0.05:0.12; bP=u?0.5:0.9; bE=u?1.0:1.3; bA=0.25; lean=u?0.10:0.03; if(p.run===1&&!walk&&wd<0.4){ const t=tw*7.3+p.ph; aP=2.62+0.22*Math.sin(t); aE=0.25; bP=1.30+0.30*Math.sin(t*0.8); bA=0.10; bE=0.30; lean=0.16; } }   /* (number 31: his rider has won: r3d-joy.js sent him; the board up, a hand on his man's back) */
    else if(p.k==="usher"&&p.go&&d<46&&!walk){ cOK=false; /* the near arm sweeps from the rider to the mouth: this way, in; the other one is up and keeps them coming */ const u0=(tw*0.78+p.ph)%1, u=u0<0.62?sstep(0,0.62,u0):1-sstep(0.62,1,u0), sP=1.62*(1-u)+0.12, sA=0.16+1.28*u, sE=0.14+0.55*Math.sin(u*PI)*(u0<0.62?0.5:1), w=tw*4.4+p.ph, hP=2.35+0.35*Math.sin(w), hA=0.28+0.16*Math.sin(w*0.5), hE=0.45+0.40*Math.sin(w+0.9); if(p.sd>0){ aP=sP; aA=sA; aE=sE; bP=hP; bA=hA; bE=hE; } else { bP=sP; bA=sA; bE=sE; aP=hP; aA=hA; aE=hE; } lean=0.05+0.05*u; p.tw=E(p.tw,(p.sd>0?1:-1)*0.45*u,k6); }
    else if(p.fx&&p.fx.ph===1){ cOK=false; const u=Math.sin(Math.min(1,p.fx.t/1.9)*PI); lean=0.18+0.5*u; cr=0.45*u; aP=0.9+0.4*u; bP=0.9+0.4*u; aE=bE=0.25; aA=bA=0.02; p.hy=0; p.hp=-0.4; }   /* (bent over the block) */
    else if(p.k==="crew"||p.k==="sec"||p.k==="med"){ const rk=st&&!st.crash&&d<30, fold=p.k!=="crew"||p.item<12, hips=p.k==="med"&&p.sk%2===0;   /* (arms folded or on the hips; a rake or a shovel in one hand that is worked now and then while nobody comes) */
      if(fold){ const pv=p.pv, sw2=Math.sin(tw*0.9*p.w+p.ph*3);   /* (six ways to stand about, never the same as the man beside him) */
        if(pv===0){ aP=0.30; aA=0.12; aE=1.72; aT=1.30; bP=0.22; bA=0.10; bE=1.98; bT=1.38; }   /* arms folded */
        else if(pv===1||hips&&pv===3){ aP=-0.10; aA=0.62; aE=1.55; aT=1.57; bP=-0.10; bA=0.62; bE=1.55; bT=1.57; }   /* hands on the hips */
        else if(pv===2){ aP=0.06+0.03*sw2; aA=0.10; aE=0.30; bP=-0.10; bA=0.62; bE=1.55; bT=1.57; }   /* one hand on the hip */
        else if(pv===3){ aP=-0.10; aA=0.14; aE=1.40; aT=2.20; bP=-0.10; bA=0.14; bE=1.42; bT=2.20; }   /* hands behind the back */
        else if(pv===4){ aP=-0.04; aA=0.16; aE=0.40; aT=0.5; bP=-0.04; bA=0.16; bE=0.42; bT=0.5; }   /* hands in the pockets */
        else { aP=0.30; aA=0.12; aE=1.72; aT=1.30; bP=0.02+0.03*sw2; bA=0.12; bE=0.32; }   /* one arm across, holding the other elbow */
        lean=-0.02+0.03*idle+(pv===3?0.04:0); }
      else { const w=Math.sin(tw*0.6*p.w+p.ph), dig=w>0.55&&!rk?(w-0.55)/0.45:0, sw=Math.sin(tw*3.2+p.ph)*dig; aP=0.40+0.5*dig+0.3*sw; aE=0.35+0.5*dig; aA=0.14; bP=0.30+0.5*dig; bE=0.6+0.4*dig; bA=-0.08; lean=0.03+0.26*dig; cr=0.10*dig; if(rk&&d<14){ aP=0.15; aE=0.25; lean=0.02; } cOK=cOK&&dig===0; } }
    /* (repair 12 a) standing about as on his card: the pose of the card, settled, is drawn as the card near the lens */
    if(cOK&&(walk||p.hop>0||p.job||p.run===1)) cOK=false; if(cOK){ const Q=CARDS[p.cd].poses[p.cj]; aP=Q.a[0]; aA=Q.a[1]; aE=Q.a[2]; aT=Q.a[3]; bP=Q.b[0]; bA=Q.b[1]; bE=Q.b[2]; bT=Q.b[3]; lean=Q.t[0]; fl=Q.fl; kn=Q.kn?1:0; cr=0; p.side=Q.side||0; p.tw=E(tw0,Q.t[1],k3); p.hy=E(hy0,Q.t[2],k6); p.hp=E(hp0,Q.t[3],k3); }
    if(p.hop>0&&!p.job&&p.k!=="photo"){ bP=1.1; bA=0.7; bE=0.5; bT=0; lean=-0.16; }
    if(walk){ aT=0; bT=0; lean=p.v>2.5?0.24:0.07; bP=-sw*0.9; bE=p.v>2.5?1.35:0.4; bA=0.12; if(p.k!=="board"&&p.k!=="photo"){ aP=sw*0.8+0.2; aE=p.v>2.5?1.35:0.8; } cr=0; }
    p.aP=E(p.aP,aP,Math.min(1,dt*(fl>1?16:7))); p.aA=E(p.aA,aA,Math.min(1,dt*(fl>1?18:7))); p.aE=E(p.aE,aE,k6); p.bP=E(p.bP,bP,k6); p.bA=E(p.bA,bA,k6); p.bE=E(p.bE,bE,k6); p.lean=E(p.lean,lean,k6); p.cr=E(p.cr,cr,k3); p.kn=E(p.kn||0,kn,k3); p.fl=E(p.fl,fl,k3); p.aT=E(p.aT||0,aT,k6); p.bT=E(p.bT||0,bT,k6);
    if(cOK){ const Q=CARDS[p.cd].poses[p.cj]; p.cOK=Math.abs(p.aP-aP)+Math.abs(p.aE-aE)+Math.abs(p.bP-bP)+Math.abs(p.bE-bE)+Math.abs(p.hy-Q.t[2])+Math.abs(p.kn-kn)+Math.abs(p.lean-lean)<0.10&&p.v<0.1?1:0; } else p.cOK=0; }
  /* the starter and the marshal at a fall: they stand where race3d.js puts them and wave with its clock */
  function waveMan(p,dt,tw){ const g=p.grp, a=Math.min(1.3,p.amp), t=p.t, mar=p.k==="fall", k=Math.min(1,dt*12); p.x=mar?p.bx:g.position.x; p.y=mar?p.by:g.position.y; p.z=mar?p.bz:g.position.z; p.th=PI/2-g.rotation.y; const s=Math.sin(t*(mar?5.2:6)), c=Math.sin(t*(mar?5.2:6)+0.9);
    p.aP=E(p.aP,a>0.2?2.72+0.14*Math.sin(t*2.6):0.75,k); p.aA=E(p.aA,a>0.2?0.16+(mar?0.82:0.70)*s*a:0.16,Math.min(1,dt*20)); p.aE=E(p.aE,a>0.2?0.26+0.2*c*a:1.3,k); p.fl=0.35+0.85*Math.min(1,a*2.2); p.aT=0; p.bT=0; p.tw=0.16*s*a; p.lean=0.05+0.04*c*a; p.bP=0.25+0.18*Math.sin(t*1.3)+(mar?0.7*a:0); p.bA=mar?0.5*a:0.12; p.bE=0.5; p.hy=0.25*Math.sin(tw*0.5); p.hp=-0.05; p.v=0; p.cr=0.03; }
  /* the marshal at a fall comes running from as far as six metres outside (as far as there is room and no wall of dirt), his flag up, and waves from the edge of the lane */
  const FL=C.kind!=="outdoor"&&C.layout&&C.layout.floor||null, wall=(x,z)=>FL!==null&&(x<FL[0]+0.7||x>FL[1]-0.7||z<FL[2]+0.7||z>FL[3]-0.7), SIDE=[0,PI/4,-PI/4,PI/2,-PI/2];
  /* race3d.js names his place 1.5 m outside the edge, whatever the dirt does there (on the side of a jump he stood in it up to the waist): he stands on the nearest ground that bears a man, out along his way first, then to the sides (mostly half a metre away, between two jumps up to six; nowhere: the least steep place), no nearer to a lane than 0.8 m or than he was; and on the ground, not on a height worked out for a slope. Beside a tunnel jump ground() is the bridge above him: more than 1.5 m over or under the height of his lane does not count */
  function bears(x,z,y){ return Math.abs(ground(x,z).y-y)>1.5?9:rise(ground,x,z); }
  function foot(p,g){ let b=bears(g.x,g.z,g.y); const lim=Math.max(-0.8,ground(g.x,g.z).in+0.1); p.bx=g.x; p.bz=g.z; for(let k=0;k<80&&b>STEEP;k++){ const r=0.5+0.5*Math.floor(k/5), a=SIDE[k%5], c=Math.cos(a), s=Math.sin(a), x=g.x+(p.ux*c-p.uz*s)*r, z=g.z+(p.uz*c+p.ux*s)*r; if(ground(x,z).in>lim||wall(x,z)) continue; const h=bears(x,z,g.y); if(h<b){ b=h; p.bx=x; p.bz=z; } } p.by=b<9?ground(p.bx,p.bz).y:g.y; }
  function runIn(p,dt){ const g=p.grp.position, th=PI/2-p.grp.rotation.y, far=p.vis!==1||Math.hypot(g.x-p.gx,g.z-p.gz)>3; if(far||g.x!==p.nx||g.z!==p.nz){ p.nx=g.x; p.nz=g.z; p.ux=-Math.cos(th); p.uz=-Math.sin(th); foot(p,g); }
    if(far){ p.vis=1; p.gx=g.x; p.gz=g.z; let m=0, y0=p.by; for(let q=1;q<=6;q++){ const x=p.bx+p.ux*q, z=p.bz+p.uz*q, h=ground(x,z), y=h.y; if(h.in>-0.5||Math.abs(y-y0)>0.8||wall(x,z)) break; m=q; y0=y; } p.off=m; ST.runs+=m>1?1:0; }
    if(!(p.off>0.05)){ p.off=0; return false; } const st=Math.min(p.off,5.0*dt); p.off-=st; p.gait+=st*2.7; p.v=p.off>0.4?4.6:1.6; p.x=p.bx+p.ux*p.off; p.z=p.bz+p.uz*p.off; p.y=ground(p.x,p.z).y; p.th=Math.atan2(-p.uz,-p.ux); const s=Math.sin(p.gait); p.lean=0.26; p.aP=E(p.aP,2.35+0.2*s,Math.min(1,dt*14)); p.aA=0.25; p.aE=0.45; p.bP=-s*0.9; p.bA=0.12; p.bE=1.35; p.fl=1.1; p.aT=0; p.bT=0; p.tw=0; p.hy=0; p.hp=0; p.cr=0; return true; }
  /* who is in the picture: a ball round him with all he holds (p.r; the pole and the cloth reach 2.2 m from his shoulder, a bigger cloth further) against the four sides of the picture as the lens draws it now (its shift in the start shot too); smaller than PXM of
     720 lines or in the lens (under 2.5 m) he is not drawn. Everybody else is, two or three men on average. (Never again "at most eight, the nearest": it counted those beside the picture, and men in plain view came and went in the middle of a shot; nor 24 lines on the TV:
     there the small ones came and went with every zoom) */
  let VM=null, cX=0, cY=0, cZ=0, far2=0, kx=1, ky=1, sx=0, sy=0, nR=1, nL=1, nU=1, nD=1;
  function lens(cam){ cam.updateMatrixWorld(); VM=cam.matrixWorldInverse.elements; const M=cam.projectionMatrix.elements, f=1.75*360/PXM*M[5]; cX=cam.position.x; cY=cam.position.y; cZ=cam.position.z; far2=f*f; kx=M[0]; ky=M[5]; sx=M[8]; sy=M[9]; nR=Math.sqrt(kx*kx+(1+sx)*(1+sx)); nL=Math.sqrt(kx*kx+(1-sx)*(1-sx)); nU=Math.sqrt(ky*ky+(1+sy)*(1+sy)); nD=Math.sqrt(ky*ky+(1-sy)*(1-sy)); }
  function inPic(p){ const dx=p.x-cX, dy=p.y+1-cY, dz=p.z-cZ, d2=dx*dx+dy*dy+dz*dz; if(d2>=far2||d2<=6.3) return false; const r=p.r+3.9*(p.fs||0), y=p.y+1.3, X=VM[0]*p.x+VM[4]*y+VM[8]*p.z+VM[12], Y=VM[1]*p.x+VM[5]*y+VM[9]*p.z+VM[13], D=-(VM[2]*p.x+VM[6]*y+VM[10]*p.z+VM[14]);
    return D>-r&&kx*X-(1+sx)*D<r*nR&&-kx*X-(1-sx)*D<r*nL&&ky*Y-(1+sy)*D<r*nU&&-ky*Y-(1-sy)*D<r*nD; }
  /* (repair 12 a) nearer than 15 m (from 15.5 m once he is one) a man standing as on his card is drawn as the card: his front, his side or his back as the lens sees him, a view kept until it is 6 degrees past its edge */
  /* (and further than 25 m, from 23 m once he is one, the card alone: there his figure would be a hundred lines high at most, its seven hundred triangles paid for nothing; nearer, the figure keeps his shadow under the card) */
  function card(p,cok){ const dx=cX-p.x, dz=cZ-p.z, dh=Math.sqrt(dx*dx+dz*dz), was=p.card|0, near=dh<(was===1?15.5:14.5)&&dh>0.5, far=dh>(was===2?23:25); if(!cok||p.cOK!==1||!near&&!far){ p.card=0; return; }
    const nx=dx/dh, nz=dz/dh, c=Math.cos(p.th), s=Math.sin(p.th), lx=nx*c+nz*s, lz=-nx*s+nz*c, cv=was?p.cv:-1; let v=lx>0.707?0:lx<-0.707?2:1;
    if(cv===0&&lx>0.629||cv===2&&lx<-0.629||cv===1&&Math.abs(lx)<0.777) v=cv; p.cv=v; p.card=near?1:2; if(near) ST.near++; CD.add(p.x,p.y,p.z,p.th,cardCell(p.cd,p.cj,v),v===1&&lz<0?1:0); }
  function frame(dt,tw,T,RST,cam){ U.uT.value=tw%600; turn++; RDY.value=SHEET.userData.ok?1:0; dt=Math.min(dt,0.12); let n=0; lens(cam); CD.begin(); ST.near=0; const cok=CD.ok();
    if(dt>0&&RST) jobs(RST); for(const p of P){ if(dt>0||p.first!==1){ p.first=1; live(p,dt>0?dt:0.001,tw,RST); } p.see=p.hid!==1&&inPic(p)?1:-1; if(p.see>0){ card(p,cok); if(p.card!==2) write(p,n++,tw); } else p.card=0; }
    for(const p of F){ if(!p.grp.visible){ p.vis=0; continue; } if(p.k!=="fall"||!runIn(p,dt)) waveMan(p,dt||0.016,tw); if(inPic(p)) write(p,n++,tw); }
    for(let i=0;i<nAid;i++) if(inPic(AID[i])) write(AID[i],n++,tw); nAid=0;
    ST.cards=CD.end(); geo.instanceCount=n; mesh.visible=n>0; ST.drawn=n; if(n) for(const a of BUF){ a.clearUpdateRanges(); a.addUpdateRange(0,n*4); a.needsUpdate=true; } }
  /* at a cut: whoever stands between the lens and the riders, or right before a lens that stands still (7 m: a man's back), is left out for this whole shot (nobody pops in or out during one) */
  function clear(e,way){ let n=0; const still=!!(way&&way.n); for(const p of P){ if(p.mine===1){ p.hid=0; continue; } if(p.k==="usher"){ p.hid=(p.x-e.x)*(p.x-e.x)+(p.z-e.z)*(p.z-e.z)<6.8?1:0; n+=p.hid; continue; }   /* (number 13: he belongs in the picture of the way out: he stands on the side nobody comes from) */ p.hid=still&&(p.x-e.x)*(p.x-e.x)+(p.z-e.z)*(p.z-e.z)<49||inTheWay(e,way,p.x,p.z,p.k==="post"?0.6:0.45,p.y,p.y+(p.k==="post"||p.k==="board"?2.35:1.85))?1:0; n+=p.hid; } ST.hid=n; return n; }
  function reset(){ SEEN.clear(); CLAIM.clear(); SEENAT.clear(); for(const p of P) p.fx=null; for(const p of P){ p.hid=0; p.x=p.x0; p.z=p.z0; p.th=p.th0; p.tx=p.x0; p.tz=p.z0; p.job=null; p.hop=0; p.v=0; p.yG=ground(p.x,p.z).y; p.up=0; } }
  return Object.assign(API,{mesh,frame,flagman,reset,clear,people:P,flagmen:F,free:freeWay,stats:()=>({people:P.length,drawn:ST.drawn,cards:ST.cards,near:ST.near||0,tris:geo.userData.tris,runs:ST.runs,steps:ST.steps,hid:ST.hid||0,blue:ST.blue||0})}); }
