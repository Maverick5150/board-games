/* MOTOCROSS WAR 3D - THE PEOPLE ON AND BESIDE THE PODIUM (2026-12-27, the owner: "team people at the podium ... the trophy girl is a normal grown woman in a team jacket"). VIEW ONLY: nothing here is
   read by the model. r3d-podium.js show() -> podiumCrew(grp, sp, lo, gl, seed): one instanced mesh of the crew's own body (r3d-iv-crew.js, one draw call, six people), in the stage's own places
   (x across, z toward the lens, the deck 0.30 high; gl(x, z) the ground there):
     on the deck beside the third's block: the woman who handed the winner his trophy, in his team's jacket: her hands still out to him, then she claps, then stands with her hands together,
       looking at him and at the people;
     on the deck beside the second's block: a man of the winner's team, filming him with his phone;
     below the stage's front corners, two of each other team in their team's colours (the second's on the left, the third's on the right): one claps, one films, one has his arms up, one points at his man.
   P.frame(t) once a frame (t: seconds since the podium began); P.mesh (its geometry goes with the stage's: r3d-podium.js disposes it; its material is put in the stage's list). Nothing allocated per frame;
   no Math.random (seeded by the round).
   PAID FOR HERE: while the podium is on, the track crew (r3d-crew.js: the marshals at their posts, two to four of them in the podium's picture, behind the stage, and their far pictures) is taken out of
   the picture (render layer 30) and put back by P.restore() when the podium goes: their draw call (or two) for this one, 2 300 to 4 600 of these 6 800 triangles on the TV. */
import {createIvCrew,dress,lin} from "./r3d-iv-crew.js";
import {fitLook} from "./r3d-crew-body.js";
const PI=Math.PI, DECK=0.30;
const sst=(a,b,x)=>{ const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); };
function rng(s){ let a=s>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
/* a team's top: the team's colour all over, its sleeves long and of the garment (the polo's cloth: the work jacket is a hi-vis one with silver bands), dark trousers; the look's face and cap kept */
const jacket=(lk,R)=>[lk[0],2+4*(R()<0.5?2:0)+16*3+128*(R()<0.5?1:0)+256*((R()*8)|0)];
export function podiumCrew(grp,sp,lo,gl,seed){
  const R=rng(9137+((seed|0)*131)), C=createIvCrew(!!lo,8), M=[], col=k=>lin((sp.riders[k]||sp.riders[0]).color||"#3a3d46");
  C.mesh.name="mx-podium-crew"; grp.add(C.mesh);
  const put=(o,act,face)=>{ const p=C.add(o); p.act=act; p.face=face; p.ph=R()*6.28; M.push(p); return p; };
  /* the woman with the trophy's team: a woman's shape (8 .. 11), her own face and hair */
  { const sh=8+((R()*4)|0), b=((R()*4)|0)+4*sh, lk=fitLook(jacket(dress("team",R,[]),R),b,R,[]);
    put({x:3.15,y:DECK,z:0.55,th:2.81,c:col(0),lk,b,jk:1,wt:0.6},"trophy",[0,0]); }
  { const lk=jacket(dress("team",R,[M[0].lk]),R); put({x:-3.15,y:DECK,z:0.55,th:0.34,c:col(0),lk,b:1+4*((R()*2)|0),jk:1,wt:-0.5,item:14},"film",[0,0]); }
  const below=[[-4.2,2.25,1,"clap"],[-4.75,1.55,1,"film"],[4.2,2.25,2,"up"],[4.75,1.55,2,"point"]];
  for(const [x,z,k,a] of below){ const bx=k===1?-1.72:1.72, th=Math.atan2(-z,bx-x), lk=jacket(dress("team",R,M.map(p=>p.lk)),R);
    put({x,y:gl(x,z),z,th,c:col(k),lk,b:(R()*4)|0,jk:1,wt:(R()-0.5)*1.4,item:a==="film"?14:0},a,[bx,k]); }
  /* where each one looks: his man on his block (the winner's people at the winner) */
  const BLKH=[1.10,0.76,0.50];
  for(const p of M){ const k=p.face[1]|0, bx=p.act==="trophy"||p.act==="film"&&p.y>=DECK-0.01&&p.x<0?0:p.face[0], bz=0.05, by=DECK+BLKH[k]+1.45, dx=bx-p.x, dz=bz-p.z;
    p.lyaw=Math.atan2(dz,dx)-p.th; while(p.lyaw>PI) p.lyaw-=2*PI; while(p.lyaw<-PI) p.lyaw+=2*PI; p.lpit=Math.atan2(by-(p.y+1.62),Math.hypot(dx,dz)); }
  const E=(a,b,k)=>a+(b-a)*Math.min(1,k);
  function frame(t,dt){ dt=Math.max(0,Math.min(0.1,dt||0.016)); const k6=dt*6;
    for(const p of M){ const tw=Math.max(-0.8,Math.min(0.8,p.lyaw*0.55)), hy=Math.max(-1.1,Math.min(1.1,p.lyaw-tw)); let aP=0.10,aA=0.10,aE=0.30,aT=0,bP=0.10,bA=0.10,bE=0.30,bT=0,lean=0.02, hyT=hy, hpT=p.lpit;
      if(p.act==="trophy"){ const give=1-sst(0.4,1.1,t), clap=sst(0.9,1.3,t)*(1-sst(5.6,6.2,t)), c=Math.max(0,Math.sin(t*11.5+p.ph));
        if(give>0.01){ aP=1.05; aA=-0.05; aE=0.55; bP=1.05; bA=-0.05; bE=0.55; lean=0.06; }
        else if(clap>0.01){ aP=0.70; bP=0.70; aE=1.0; bE=1.0; aA=-0.18+0.20*c*clap; bA=aA; aT=0.6; bT=0.6; }
        else { aP=0.30; aA=-0.10; aE=1.20; aT=0.9; bP=0.30; bA=-0.10; bE=1.20; bT=0.9; }   /* (her hands together in front of her) */
        if(t>6.4){ const u=Math.sin(t*0.6+p.ph); hyT=hy*(u>0?1:0.2)+(u>0?0:-0.25); } }   /* (then she looks at the people now and then) */
      else if(p.act==="film"){ aP=1.15+0.02*Math.sin(t*1.7+p.ph); aA=-0.40; aE=1.17; hpT=p.lpit*0.6; }
      else if(p.act==="clap"){ const c=Math.max(0,Math.sin(t*12.5+p.ph)), on=0.5+0.5*Math.sin(t*0.9+p.ph)>0.25?1:0; if(on){ aP=0.70; bP=0.70; aE=1.0; bE=1.0; aA=-0.18+0.20*c; bA=aA; aT=0.6; bT=0.6; } }
      else if(p.act==="up"){ const s=Math.sin(t*5.2+p.ph), up=sst(0.6,1.2,t)*(1-sst(7.0,7.6,t)); aP=0.10+(2.75+0.12*s-0.10)*up; bP=0.10+(2.75-0.12*s-0.10)*up; aA=0.10+0.25*up; bA=0.10+0.25*up; aE=0.30-0.05*up; bE=0.30-0.05*up; lean=0.02-0.06*up; hpT=p.lpit+0.15*up; }
      else if(p.act==="point"){ const u=(t+p.ph)%5.5; if(u<2.6){ aP=1.55; aA=0.10; aE=0.10; bP=-0.10; bA=0.62; bE=1.55; bT=1.57; } else { const c=Math.max(0,Math.sin(t*12.5+p.ph)); aP=0.70; bP=0.70; aE=1.0; bE=1.0; aA=-0.18+0.20*c; bA=aA; aT=0.6; bT=0.6; } }
      p.aP=E(p.aP,aP,k6*1.6); p.aA=E(p.aA,aA,k6*1.6); p.aE=E(p.aE,aE,k6*1.6); p.aT=E(p.aT,aT,k6); p.bP=E(p.bP,bP,k6*1.6); p.bA=E(p.bA,bA,k6*1.6); p.bE=E(p.bE,bE,k6*1.6); p.bT=E(p.bT,bT,k6);
      p.lean=E(p.lean,lean,k6); p.tw=E(p.tw,tw,dt*3); p.hy=E(p.hy,hyT,dt*3.5); p.hp=E(p.hp,hpT,dt*3); }
    C.frame(t); }
  const OFF=[]; { const sc=grp.parent; if(sc) for(const nm of ["mx-crew","mx-crew-cards"]){ const o=sc.getObjectByName(nm); if(o&&o!==C.mesh){ OFF.push([o,o.layers.mask]); o.layers.set(30); } } }
  function restore(){ for(const [o,m] of OFF) o.layers.mask=m; OFF.length=0; }
  frame(0,1); return {mesh:C.mesh,frame,restore,people:M}; }
