/* MOTOCROSS WAR 3D - THE PODIUM (2026-12-27, the owner: "a real stage with steps, a backdrop with plain words of the game, bottles that spray, three men with trophies and number plates, people below, evening or floodlight.
   Riders' names and numbers right"). VIEW ONLY: nothing here is read by the model; it is built when the round's podium comes and taken away when it goes.
   WHAT IS DRAWN (three draw calls, about 3,000 triangles; one canvas texture of 1024 x 512 for every word and number on it):
     the stage: a black deck with a step along its front, the three blocks (2nd on the left, 1st in the middle, 3rd on the right as the people see them) with their big numbers, each man's name and number under his, his own front number
       plate leaning at its foot; the backdrop behind: the round, the venue, the race in plain words (never a company's mark), a truss over it with six lamps;
     the three men (one mesh; the arms bend in its vertex shader): boots, pants and jersey in their team's colours, gloves, a cap and sunglasses (no invented face: at this distance under a cap a head is a head), the trophy
       in the left hand (gold, silver, bronze), the bottle in the right;
     the air (one instanced mesh): the champagne (drops thrown from each bottle's mouth, falling in arcs; each catches the lamps now and then), a shower of gold paper over the stage, the people below (backs to the lens, some
       phones up and flashing) and the lamps' glow.
   WHAT HAPPENS (seconds from show): the winner lifts his trophy over his head (0.6), the paper comes down (1.0), the three shake their bottles and spray (2.0 to 7.5): the winner at the crowd and at the two beside him,
     they at him. The lens stands among the people, 11 m out at a photographer's height, and comes slowly in.
   createPodium({view, cams, scene}) -> P: show(G, res) (the season and the round's result: game.js / the Party TV), hide(), frame(dt), on, info(). */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {clamp,sstep,rngf,canvas,tex,clearDist} from "./r3d-util.js";
import {podiumCrew} from "./r3d-podium-crew.js";   /* (2026-12-27: the trophy woman and the team people, as real people: r3d-podium-crew.js) */
const GL=typeof window!=="undefined"?window:globalThis;
const PI=Math.PI;
const BLK=[{x:-1.72,h:0.76,w:1.66},{x:0,h:1.10,w:1.70},{x:1.72,h:0.50,w:1.66}];   /* the blocks of 2nd, 1st, 3rd (stage-local x, height, width); the deck is 0.30 high */
const DECK=0.30, DW=7.4, DD=3.4, BZ=-2.05;                                       /* the deck's height, width, depth; the backdrop's place */
const ORDER=[1,0,2];                                                             /* block of place k (0 = the winner) */
const SH=1.40, UA=0.29, FA=0.27;                                                 /* a man: shoulder height, upper arm, forearm (m) */

/* ---------------- the words and numbers: one canvas (1024 x 512) ----------------
   rows: backdrop (0..256), the three block faces (256..384), the three plates and the three chest numbers (384..512) */
function paintAtlas(spec){
  const c=canvas(1024,512), x=c.getContext("2d");
  /* the backdrop: deep blue, lighter in the middle where the lamps fall, the words: the round and the place up top, the race and the season, the venue repeated small along its foot */
  let g=x.createLinearGradient(0,0,0,256); g.addColorStop(0,"#081024"); g.addColorStop(0.5,"#10224a"); g.addColorStop(1,"#091431"); x.fillStyle=g; x.fillRect(0,0,1024,256);
  const rg=x.createRadialGradient(512,150,20,512,150,560); rg.addColorStop(0,"rgba(120,150,220,0.22)"); rg.addColorStop(1,"rgba(120,150,220,0)"); x.fillStyle=rg; x.fillRect(0,0,1024,256);
  x.textAlign="center"; x.textBaseline="middle"; const f=(w,s)=>w+" "+s+"px 'Arial Narrow', Arial, Helvetica, sans-serif";
  x.fillStyle="#f2c14e"; x.fillRect(0,70,1024,3); x.fillRect(0,226,1024,3);
  x.fillStyle="#ffffff"; x.font=f("bold",44); x.fillText(spec.top,512,34); x.fillStyle="#cfd8ea"; x.font=f("bold",24); x.fillText(spec.sub,512,92);
  x.font=f("bold",17); x.fillStyle="rgba(220,228,245,0.42)"; { const w=x.measureText(spec.small).width+70; for(let X=w/2-((w*7)%1024)/2;X<1024;X+=w) x.fillText(spec.small,X,242); }
  x.font=f("bold",19); x.fillStyle="rgba(220,228,245,0.16)"; { const w=x.measureText(spec.small).width+90; let r=0; for(let Y=128;Y<=206;Y+=39,r++) for(let X=(r%2)*w/2;X<1024+w;X+=w) x.fillText(spec.small,X,Y); }
  /* the block faces: a big number, the man's name and number under it */
  const met=["#f2c14e","#d9dde6","#d08a4f"];
  for(let k=0;k<3;k++){ const X=k*341, r=spec.riders[k]; x.fillStyle="#101114"; x.fillRect(X,256,341,128); x.fillStyle=met[k]; x.fillRect(X,256,341,5); x.fillRect(X,379,341,5);
    x.font=f("bold",76); x.fillText(String(k+1),X+170,306); if(r){ x.fillStyle="#f4f4f6"; x.font=f("bold",24); x.fillText(fitName(x,r.name,320,f),X+170,356); } }
  /* the plates (white, the number in black, edged in his colour) and the chest numbers (his number on his jersey colour) */
  for(let k=0;k<3;k++){ const r=spec.riders[k]; if(!r) continue; const X=k*170, Y=384;
    x.fillStyle=r.color; roundRect(x,X+4,Y+4,162,120,26); x.fill(); x.fillStyle="#f6f6f2"; roundRect(x,X+12,Y+12,146,104,20); x.fill(); x.fillStyle="#111114"; x.font=f("bold",String(r.num).length>2?68:84); x.fillText(String(r.num),X+85,Y+68);
    const X2=512+k*170; x.fillStyle=r.color; x.fillRect(X2,Y,170,128); x.fillStyle=r.ink; x.font=f("bold",String(r.num).length>2?74:92); x.fillText(String(r.num),X2+85,Y+68); }
  x.fillStyle="#ffffff"; x.fillRect(1016,504,8,8);   /* (a white texel: everything without words) */
  return c; }
function roundRect(x,a,b,w,h,r){ x.beginPath(); x.moveTo(a+r,b); x.arcTo(a+w,b,a+w,b+h,r); x.arcTo(a+w,b+h,a,b+h,r); x.arcTo(a,b+h,a,b,r); x.arcTo(a,b,a+w,b,r); x.closePath(); }
function fitName(x,n,w,f){ let s=String(n||"").toUpperCase(); x.font=f("bold",24); if(x.measureText(s).width<=w) return s; const p=s.split(" "); if(p.length>1){ s=p[0][0]+". "+p.slice(1).join(" "); if(x.measureText(s).width<=w) return s; } while(s.length>4&&x.measureText(s+".").width>w) s=s.slice(0,-1); return s+"."; }
const WHITE=[1020/1024,1-508/512];

/* ---------------- geometry helpers: positions, normals, colours, uvs, and a joint (0 legs, 1 body, 2/3 right upper/fore arm, 4/5 left, 6 head) and a figure number ---------------- */
function Geo(){ const G={P:[],N:[],C:[],U:[],J:[],I:[]};
  G.v=(x,y,z,nx,ny,nz,c,u,v,j,f)=>{ const l=Math.hypot(nx,ny,nz)||1; G.P.push(x,y,z); G.N.push(nx/l,ny/l,nz/l); G.C.push(c[0],c[1],c[2]); G.U.push(u==null?WHITE[0]:u,v==null?WHITE[1]:v); G.J.push(j||0,f||0); return G.P.length/3-1; };
  /* a box (x0..x1, y0..y1, z0..z1); uv: [u0, v0, u1, v1] for its +z face */
  G.box=(x0,x1,y0,y1,z0,z1,c,j,f,uv)=>{ const F=[[0,0,1],[0,0,-1],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0]];
    for(const n of F){ const b=G.P.length/3, q=[]; for(let i=0;i<4;i++){ const a=i&1?1:0, d=i&2?1:0; let x, y, z;
        if(n[2]){ x=n[2]>0?(a?x1:x0):(a?x0:x1); y=d?y1:y0; z=n[2]>0?z1:z0; } else if(n[0]){ z=n[0]>0?(a?z0:z1):(a?z1:z0); y=d?y1:y0; x=n[0]>0?x1:x0; } else { x=a?x1:x0; z=n[1]>0?(d?z0:z1):(d?z1:z0); y=n[1]>0?y1:y0; }
        const t=n[2]>0&&uv; q.push(G.v(x,y,z,n[0],n[1],n[2],t?[1,1,1]:c,t?uv[0]+(uv[2]-uv[0])*a:null,t?uv[1]+(uv[3]-uv[1])*d:null,j,f)); }
      G.I.push(q[0],q[1],q[3],q[0],q[3],q[2]); } };
  /* a tube up the y axis (y0 -> y1, radius r0 -> r1, squashed in z by kz), n sides */
  G.tube=(x,z,y0,y1,r0,r1,c,j,f,n,kz,cap)=>{ n=n||8; kz=kz||1; const b=G.P.length/3; for(let q=0;q<2;q++) for(let i=0;i<n;i++){ const a=i/n*PI*2, r=q?r1:r0; G.v(x+Math.cos(a)*r,q?y1:y0,z+Math.sin(a)*r*kz,Math.cos(a),(r0-r1)/Math.max(0.05,Math.abs(y1-y0)),Math.sin(a)/kz,c,null,null,j,f); }
    for(let i=0;i<n;i++){ const a=b+i, d=b+(i+1)%n; if(y1>y0) G.I.push(a,a+n,d,d,a+n,d+n); else G.I.push(a,d,a+n,d,d+n,a+n); }
    if(cap){ const m=G.v(x,y1,z,0,y1>y0?1:-1,0,c,null,null,j,f); for(let i=0;i<n;i++) G.I.push(m,b+n+(y1>y0?(i+1)%n:i),b+n+(y1>y0?i:(i+1)%n)); } };
  /* a lathe up the y axis: rings [y, r] */
  G.lathe=(x,z,R,c,j,f,n)=>{ n=n||10; const b=G.P.length/3; R.forEach((r,k)=>{ const dy=(R[Math.min(k+1,R.length-1)][0]-R[Math.max(k-1,0)][0])||1, dr=(R[Math.min(k+1,R.length-1)][1]-R[Math.max(k-1,0)][1]); for(let i=0;i<n;i++){ const a=i/n*PI*2; G.v(x+Math.cos(a)*r[1],r[0],z+Math.sin(a)*r[1],Math.cos(a)*dy,-dr,Math.sin(a)*dy,c,null,null,j,f); } });
    for(let k=0;k<R.length-1;k++) for(let i=0;i<n;i++){ const a=b+k*n+i, d=b+k*n+(i+1)%n; G.I.push(a,a+n,d,d,a+n,d+n); } };
  /* a sphere (rx, ry, rz), the lower part cut at yc (-1..1) */
  G.ball=(x,y,z,rx,ry,rz,c,j,f,n,y0,y1)=>{ n=n||8; const m=Math.max(3,n>>1), b=G.P.length/3, A0=y0==null?0:Math.acos(clamp(y1==null?1:y1,-1,1)), A1=y0==null?PI:Math.acos(clamp(y0,-1,1)); for(let q=0;q<=m;q++){ const t=A0+(A1-A0)*q/m, st=Math.sin(t), ct=Math.cos(t); for(let i=0;i<n;i++){ const a=i/n*PI*2; G.v(x+Math.cos(a)*st*rx,y+ct*ry,z+Math.sin(a)*st*rz,Math.cos(a)*st/rx,ct/ry,Math.sin(a)*st/rz,c,null,null,j,f); } }
    for(let q=0;q<m;q++) for(let i=0;i<n;i++){ const a=b+q*n+i, d=b+q*n+(i+1)%n; G.I.push(a,d,a+n,d,d+n,a+n); } };
  G.build=withJ=>{ const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(G.P,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(G.N,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(G.C,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(G.U,2)); if(withJ) g.setAttribute("aJ",new THREE.Float32BufferAttribute(G.J,2)); g.setIndex(G.I); return g; };
  return G; }
const hexL=h=>{ const c=new THREE.Color(h); return [c.r,c.g,c.b]; }, shade=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];

/* the stage (one mesh): the deck, the step, the blocks with their faces, the plates at their feet, the backdrop and its truss with the lamps' cans */
function stageGeo(){
  const G=Geo(), blk=hexL("#17181c"), trim=hexL("#2b2d33"), steel=hexL("#3a3d46"), deck=hexL("#0d0e11"), U=(r,x0,y0,x1,y1)=>[x0/1024,1-y1/512,x1/1024,1-y0/512];
  G.box(-DW/2,DW/2,0,DECK,-DD/2,DD/2,deck,0,0); G.box(-DW/2+0.2,DW/2-0.2,0,0.15,DD/2,DD/2+0.32,trim,0,0);   /* the deck and its front step */
  G.box(-DW/2,DW/2,DECK-0.035,DECK-0.005,DD/2,DD/2+0.012,[2.4,2.1,1.6],0,0); for(let k=0;k<3;k++){ const b=BLK[ORDER[k]], m=k===0?[1.6,1.1,0.3]:k===1?[1.3,1.35,1.45]:[1.3,0.75,0.4]; G.box(b.x-b.w/2,b.x+b.w/2,DECK+b.h-0.03,DECK+b.h,0.72,0.735,m,0,0); }   /* (a lit edge along the deck, a metal edge on each block) */
  for(let k=0;k<3;k++){ const b=BLK[ORDER[k]]; G.box(b.x-b.w/2,b.x+b.w/2,DECK,DECK+b.h,-0.72,0.72,blk,0,0,U(0,k*341,256,k*341+341,384));   /* (the face: the number, the name) */
    if(b.h>0.6) G.box(b.x-0.45,b.x+0.45,DECK,DECK+b.h*0.5,-1.15,-0.72,trim,0,0);   /* the step up at its back */
    const px=b.x+(k===0?-0.52:k===1?0.56:-0.56), pz=0.98; { const g0=G.P.length/3; G.box(px-0.21,px+0.21,DECK+0.02,DECK+0.36,pz-0.012,pz+0.012,[1,1,1],0,0,U(0,k*170,384,k*170+170,512)); for(let i=g0;i<G.P.length/3;i++){ const y=G.P[i*3+1]-DECK, z=G.P[i*3+2]; G.P[i*3+2]=z-y*0.30; } } }   /* his plate, leaning back */
  /* the backdrop on its feet, and the truss over it */
  G.box(-4.3,4.3,0.25,4.45,BZ-0.06,BZ,[1,1,1],0,0,U(0,0,0,1024,256)); G.box(-4.3,4.3,0,0.25,BZ-0.06,BZ,deck,0,0);
  for(const x of [-4.4,4.4]){ G.box(x-0.09,x+0.09,0,5.2,BZ-0.25,BZ-0.07,steel,0,0); }
  G.box(-4.5,4.5,5.02,5.2,BZ-0.25,BZ-0.07,steel,0,0); G.box(-4.5,4.5,5.02,5.2,BZ+0.55,BZ+0.73,steel,0,0); for(const x of [-4.4,-2.2,0,2.2,4.4]) G.box(x-0.04,x+0.04,5.02,5.2,BZ-0.07,BZ+0.55,steel,0,0);
  for(let i=0;i<6;i++){ const x=-3.6+i*1.44; G.box(x-0.13,x+0.13,4.72,5.02,BZ+0.48,BZ+0.80,hexL("#0c0c0e"),0,0); }
  return G.build(false); }

/* ---------------- the three men (one mesh) ---------------- */
function menGeo(sp){
  const G=Geo();
  for(let k=0;k<3;k++){ const r=sp.riders[k]; if(!r) continue; const f=k, jer=hexL(r.color), pan=shade(hexL(r.accent==="#f2f2f6"?r.color:r.accent),0.9), dark=hexL("#141418"), boot=hexL(r.boot), glove=hexL("#1b1c20"), skin=[0.42,0.30,0.24], cap=hexL(r.cap), met=k===0?[1.0,0.74,0.22]:k===1?[0.80,0.82,0.86]:[0.78,0.47,0.24];
    /* boots, legs, the pants' seat */
    for(const s of [-1,1]){ G.box(s*0.115-0.06,s*0.115+0.06,0,0.34,-0.09,0.17,boot,0,f); G.box(s*0.115-0.062,s*0.115+0.062,0,0.035,-0.095,0.175,dark,0,f); G.tube(s*0.112,0,0.30,0.88,0.078,0.092,pan,0,f,8,1); G.tube(s*0.112,0.035,0.50,0.62,0.088,0.088,shade(pan,0.8),0,f,8,1); }
    G.tube(0,0,0.84,1.02,0.175,0.18,pan,1,f,10,0.72);
    /* the jersey, his number on the chest, the collar, the shoulders */
    const acc=hexL(r.accent); G.tube(0,0,1.00,1.44,0.168,0.205,jer,1,f,10,0.66); G.tube(0,0,1.44,1.49,0.205,0.08,jer,1,f,10,0.66,false); G.tube(0,0,1.47,1.50,0.075,0.070,acc,1,f,10,0.9); G.tube(0,0,1.00,1.06,0.170,0.172,acc,1,f,10,0.66);
    { const u0=(512+k*170+30)/1024, u1=(512+k*170+140)/1024, v0=1-(384+116)/512, v1=1-(384+16)/512; G.box(-0.115,0.115,1.16,1.38,0.12,0.132,[1,1,1],1,f,[u0,v0,u1,v1]); }
    for(const s of [-1,1]) G.ball(s*0.205,1.405,0,0.07,0.07,0.07,jer,1,f,8);
    G.tube(0,0,1.47,1.56,0.052,0.05,skin,6,f,8,1);
    /* the head: a head under a cap and sunglasses */
    G.ball(0,1.632,0.008,0.090,0.112,0.100,skin,6,f,10); G.ball(0,1.682,0,0.101,0.076,0.108,cap,6,f,10,0.02,1); G.box(-0.084,0.084,1.678,1.690,0.06,0.205,cap,6,f); G.box(-0.084,0.084,1.674,1.680,0.06,0.205,shade(cap,0.35),6,f);
    G.box(-0.088,0.088,1.622,1.655,0.072,0.106,hexL("#050506"),6,f); G.box(-0.092,0.092,1.640,1.648,-0.05,0.10,hexL("#050506"),6,f);   /* (the brim, its dark underside, the sunglasses and their arms) */
    /* the arms (right: joints 2, 3 at x -0.215; left: 4, 5 at +0.215), the gloves, the bottle (right) and the trophy (left) along the forearm, out of the fist */
    for(const s of [-1,1]){ const x=-s*0.215, ju=s<0?4:2, jf=ju+1; G.tube(x,0,SH,SH-UA,0.056,0.048,jer,ju,f,8,1); G.tube(x,0,SH-UA,SH-UA-FA+0.07,0.048,0.042,jer,jf,f,8,1); G.tube(x,0,SH-UA-FA+0.07,SH-UA-FA,0.043,0.040,acc,jf,f,8,1); G.box(x-0.042,x+0.042,SH-UA-FA-0.095,SH-UA-FA+0.005,-0.045,0.045,glove,jf,f);
      const y0=SH-UA-FA-0.06;
      if(s>0){ /* the bottle, its neck down out of his fist (when he sprays, the fist is up and the bottle points out along the arm) */ const gl=hexL("#0f2a1a"), foil=hexL("#c9a23a"); G.tube(x,0,y0+0.10,y0-0.10,0.040,0.040,gl,jf,f,8,1,true); G.tube(x,0,y0-0.10,y0-0.16,0.040,0.017,gl,jf,f,8,1); G.tube(x,0,y0-0.16,y0-0.23,0.017,0.016,foil,jf,f,6,1,true); }
      else { /* the trophy, its foot in his fist */ G.tube(x,0,y0+0.03,y0-0.06,0.05,0.04,hexL("#2a1c12"),jf,f,8,1,true); G.lathe(x,0,[[y0-0.06,0.020],[y0-0.16,0.018],[y0-0.19,0.045],[y0-0.30,0.080],[y0-0.40,0.098],[y0-0.43,0.104],[y0-0.425,0.09]],met,jf,f,12); G.ball(x,y0-0.42,0,0.09,0.012,0.09,shade(met,0.6),jf,f,10); for(const q of [-1,1]) G.box(x+q*0.10-0.012,x+q*0.10+0.012,y0-0.36,y0-0.22,-0.008,0.008,met,jf,f); } } }
  return G.build(true); }
const MEN_VS=`attribute vec2 aJ; uniform vec4 uPA[6]; uniform vec4 uPO[3]; uniform vec4 uPY[3];
vec3 rx(vec3 v,float a){ float c=cos(a), s=sin(a); return vec3(v.x,v.y*c-v.z*s,v.y*s+v.z*c); }
vec3 rz(vec3 v,float a){ float c=cos(a), s=sin(a); return vec3(v.x*c-v.y*s,v.x*s+v.y*c,v.z); }
vec3 ry(vec3 v,float a){ float c=cos(a), s=sin(a); return vec3(v.x*c+v.z*s,v.y,-v.x*s+v.z*c); }
void podBend(inout vec3 p,inout vec3 n){ float j=floor(aJ.x+0.5); int f=int(aJ.y+0.5); vec4 Y=uPY[f];
  if(j>1.5&&j<5.5){ bool L=j>3.5; vec4 A=uPA[f*2+(L?1:0)]; float sx=L?0.215:-0.215; vec3 S=vec3(sx,${SH.toFixed(2)},0.0), E=vec3(sx,${(SH-UA).toFixed(2)},0.0);
    if(j==3.0||j==5.0){ p=E+rx(p-E,-A.z); n=rx(n,-A.z); }
    p=S+rx(p-S,-A.x); n=rx(n,-A.x); float ab=L?A.y:-A.y; p=S+rz(p-S,ab); n=rz(n,ab); }
  if(j>0.5){ p=ry(p,Y.y); n=ry(n,Y.y); }
  p=ry(p,Y.x); n=ry(n,Y.x); p+=uPO[f].xyz; }`;

/* ---------------- the air: drops, paper, people, phones, lamps (one instanced mesh) ---------------- */
const ND_HI=720, ND_LO=360, NCF=180, NPP=46, NLMP=6, NX=1;
function airMesh(lo){
  const nd=lo?ND_LO:ND_HI, n=nd+NCF+NPP*2+NLMP*2+NX, g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-1,0,0, 1,0,0, 1,1,0, -1,1,0]),3)); g.setIndex([0,1,2,0,2,3]);
  const A=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4), B=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4); A.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aA",A); g.setAttribute("aB",B); g.instanceCount=n; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),40);
  const U={uT:{value:0},uLit:{value:1}};
  const m=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
    vertexShader:`attribute vec4 aA; attribute vec4 aB; uniform float uT; varying vec3 vU; varying float vK; varying vec2 vS;
float h1(float n){ return fract(sin(n)*43758.5453); }
void main(){ float k=aB.w; vec3 p=aA.xyz, R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]), rh=normalize(vec3(R.x,0.0,R.z)); bool off=false; vU=vec3(position.xy,0.0); vK=k; vS=vec2(aB.z,0.0);
  if(k<0.5){ /* a drop: aA = place, its age in .w; aB = velocity */ vec3 v=aB.xyz; float sp=length(v); off=aA.w<0.0; vec3 e=normalize((viewMatrix*vec4(v,0.0)).xyz+vec3(0.0001)); vec3 al=R*e.x+U*e.y, ac=R*(-e.y)+U*e.x;
    float L=clamp(sp*0.028,0.02,0.30); p+=al*((position.y-0.5)*L)+ac*(position.x*0.0085); vS=vec2(h1(aA.x*13.1+aA.z*7.7),aA.w); }
  else if(k<1.5){ /* a piece of paper: falls from aA (start time in aB.x), fluttering, turning */ float t=uT-aB.x, s=aB.z; off=t<0.0; float y=aA.y-t*(0.9+0.5*h1(s)); off=off||y<aA.w; p=vec3(aA.x+sin(t*2.1+s*9.0)*0.35,y,aA.z+cos(t*1.7+s*5.0)*0.35);
    float a=t*(5.0+4.0*h1(s*3.0))+s*6.0; vec3 ax=normalize(vec3(cos(a),sin(a*0.7),sin(a))); vec3 by=normalize(cross(ax,vec3(0.3,1.0,0.2))); p+=ax*(position.x*0.03)+by*((position.y-0.5)*0.06); vS=vec2(dot(normalize(cross(ax,by)),normalize(cameraPosition-p)),s); }
  else if(k<2.5){ /* a man below, his back to the lens: aB.x = how tall, aB.y = arm up (phone) */ p+=rh*(position.x*0.30)+vec3(0.0,position.y*aB.x,0.0); vS=vec2(aB.y,aB.z); }
  else if(k<3.5){ /* a phone over his head (lit), now and then its flash */ float q=uT*0.7+h1(aB.z)*9.0, c=floor(q), t=q-c, fl=step(0.80,h1(aB.z*3.7+c))*(1.0-smoothstep(0.0,0.12,t)); p+=(R*position.x+U*(position.y-0.5))*(0.045+0.25*fl); vS=vec2(fl,aB.z); }
  else { /* a lamp's glow */ p+=(R*position.x+U*(position.y*2.0-1.0))*aB.x; vS=vec2(aB.y,0.0); }
  if(off) p=vec3(0.0,-900.0,0.0); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }`,
    fragmentShader:`uniform float uT; uniform float uLit; varying vec3 vU; varying float vK; varying vec2 vS;
#include <common>
void main(){ vec3 col=vec3(0.0); float f=0.0, a=0.0;
  if(vK<0.5){ float w=1.0-abs(vU.x), e=smoothstep(0.0,0.3,vU.y)*smoothstep(1.0,0.6,vU.y), tw=step(0.88,fract(vS.x*7.0+uT*3.0)); f=w*e*(1.0-smoothstep(0.7,1.25,vS.y)); col=mix(vec3(0.95,0.90,0.70)*0.9,vec3(1.0,0.98,0.92)*4.0,tw); a=f*0.45; }
  else if(vK<1.5){ float s=abs(vS.x); f=1.0; vec3 base=fract(vS.y*3.7)<0.65?vec3(0.95,0.68,0.24):vec3(0.86,0.87,0.90); col=base*(0.35+0.75*s)+base*pow(s,24.0)*3.0; a=1.0; }
  else if(vK<2.5){ float x=vU.x, y=vU.y, hd=length(vec2(x*0.30/0.115,(y-0.93)*1.75/0.115*0.55)), body=step(abs(x),mix(0.92,0.70,smoothstep(0.55,0.80,y)))*step(y,0.84)*(1.0-step(0.84,y)), arm=vS.x>0.5?step(abs(x-0.55),0.13)*step(0.70,y)*step(y,1.0):0.0;
    f=max(max(body,1.0-step(1.0,hd)),arm); float rim=smoothstep(0.55,0.95,abs(x))*0.5+0.2*smoothstep(0.86,1.0,y); col=vec3(0.016,0.016,0.020)+vec3(0.55,0.46,0.36)*rim*uLit*0.35; a=f; }
  else if(vK<3.5){ float r=max(abs(vU.x),abs(vU.y-0.5)*2.0); f=(1.0-smoothstep(0.55,1.0,r))*(0.6+0.4*vS.x)+vS.x*pow(max(0.0,1.0-length(vec2(vU.x,vU.y*2.0-1.0))),3.0); col=mix(vec3(0.55,0.70,1.0)*1.4,vec3(1.0,0.98,0.95)*3.0,vS.x); a=0.0; }
  else { float r=length(vec2(vU.x,vU.y*2.0-1.0)); f=pow(max(0.0,1.0-r),2.4)*vS.x; col=vec3(1.0,0.93,0.80)*2.0; a=0.0; }
  if(f<0.004) discard;
  gl_FragColor=vec4(col,1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*(vK>0.5&&vK<2.5?1.0:f),vK>0.5&&vK<2.5?a:a); }`});
  const me=new THREE.Mesh(g,m); me.name="mx-podium-air"; me.frustumCulled=false; me.renderOrder=7; return {me,U,A,B,n,nd,g}; }

export function createPodium(o){
  const V=o.view, CAMS=o.cams, Co=()=>GL.MXWar.Course, V3=THREE.Vector3;
  let S=null;
  const tA={}, tB={}, e1=new V3(), e2=new V3(), q1=new V3();
  /* where: a flat, straight piece of the track after the line (the riders have gone; a real stadium's podium stands on the floor), the stage across the lane, the lens on the side with room */
  function site(){
    const C=V.C, K=Co(); let best=null, bs=-1e9;
    for(let d=10;d<=70;d+=3){ const s=K.wrap(C,d), f=K.frame(C,s,tB); if(Math.abs(f.k)>1/45||f.tag||K.airAt(C,s)) continue; let flat=true, y=-1e9, ys=[]; for(let u=-4.5;u<=4.5;u+=1.5){ const s2=K.wrap(C,d+u); if(K.airAt(C,s2)||Math.abs(K.frame(C,s2,tA).k)>1/40){ flat=false; break; } for(const l of [-2.2,0,2.2]){ const g=K.ground(C,s2,l); ys.push(g); if(g>y) y=g; } } if(!flat) continue;
      const lo=Math.min.apply(null,ys); if(y-lo>0.9) continue;
      for(const sd of [-1,1]){ const nx=-Math.sin(f.th)*sd, nz=Math.cos(f.th)*sd, cx=f.x-nx*0.6, cz=f.z-nz*0.6, ex=cx+nx*11.5, ez=cz+nz*11.5, F=C.layout&&C.layout.floor; let sc=-(y-lo)*2-Math.abs(d-24)*0.03;
        if(C.kind==="stadium"&&F){ const ex2=cx+nx*15.5, ez2=cz+nz*15.5, bx2=cx-nx*2.4, bz2=cz-nz*2.4; if(ex2<F[0]+1.5||ex2>F[1]-1.5||ez2<F[2]+1.5||ez2>F[3]-1.5) sc-=6; if(bx2<F[0]+0.5||bx2>F[1]-0.5||bz2<F[2]+0.5||bz2>F[3]-0.5) sc-=8; }
        const bx=cx-nx*2.6, bz=cz-nz*2.6; if(clearDist(C,bx,bz)<-1&&C.kind==="stadium") sc-=0.5;
        if(CAMS&&CAMS.sees&&!CAMS.sees({x:ex,y:y+2.2,z:ez},{x:cx,y:y+2.6,z:cz},0.1)) sc-=4;
        if(sc>bs){ bs=sc; best={x:cx,y:y-0.02,z:cz,yaw:Math.atan2(nx,nz),d,sd}; } } }
    if(!best){ const f=K.frame(C,K.wrap(C,18),tB); best={x:f.x,y:K.ground(C,K.wrap(C,18),0),z:f.z,yaw:Math.atan2(-Math.sin(f.th),Math.cos(f.th)),d:18,sd:1}; }
    return best; }
  function spec(G,res){ const A=GL.MXWar&&GL.MXWar.Art, c=G.cal&&G.cal[res.ri]||{}, rk=G.round&&G.round.races||[], main=rk.length?rk[rk.length-1]:null;
    const riders=[0,1,2].map(k=>{ const id=res.cls&&res.cls[k]; const R=id!=null&&G.riders?G.riders[id]:null; if(!R) return null; const m=A&&A.mk?A.mk(R.bike):["#c8102e","#ffffff"], col=m[0], acc=col==="#f2f4f8"?"#183a8c":(m[1]==="#0b0a12"?"#16161c":"#f2f2f6");
      const lum=(()=>{ const q=new THREE.Color(col); return q.r*0.3+q.g*0.59+q.b*0.11; })(); return {name:R.name,num:R.plate!=null?R.plate:"",color:col,accent:acc,ink:lum>0.55?"#111114":"#f6f6f2",boot:lum>0.55?"#e9e9ea":"#f0f0f0",cap:k===1?"#f2f2f2":"#141418"}; });
    const place=String(c.city||c.venue||"").toUpperCase(), yr=G.year||"";
    return {riders,top:("ROUND "+(res.ri+1)+(place?"  ·  "+place:"")),sub:((G.series==="mx"?"OVERALL":"MAIN EVENT")+"  ·  "+yr+" SEASON"),small:(c.venue?String(c.venue).toUpperCase():place)}; }

  function show(G,res){
    try{ if(!V.C||!V.world||!V.scene) return 0; hide(); const sp=spec(G,res); if(!sp.riders[0]) return 0; const lo=!!(V.opts&&V.opts.lo), st=site(), grp=new THREE.Group(); grp.name="mx-podium"; grp.position.set(st.x,st.y,st.z); grp.rotation.y=st.yaw; grp.updateMatrixWorld(true);
      const map=tex(paintAtlas(sp),false); map.generateMipmaps=true; map.minFilter=THREE.LinearMipmapLinearFilter;
      const mS=new THREE.MeshLambertMaterial({map,vertexColors:true}), stage=new THREE.Mesh(stageGeo(),mS); stage.name="mx-podium-stage"; grp.add(stage);
      const UM={uPA:{value:[0,1,2,3,4,5].map(()=>new THREE.Vector4())},uPO:{value:BLK.map(()=>new THREE.Vector4())},uPY:{value:[0,1,2].map(()=>new THREE.Vector4())},uPodLit:{value:0.22}};
      for(let k=0;k<3;k++){ const b=BLK[ORDER[k]]; UM.uPO.value[k].set(b.x,DECK+b.h,0.05,0); }
      const mM=new THREE.MeshLambertMaterial({map,vertexColors:true});
      mM.onBeforeCompile=sh=>{ Object.assign(sh.uniforms,UM); sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\n"+MEN_VS).replace("#include <beginnormal_vertex>","vec3 podP=position; vec3 objectNormal=normal; podBend(podP,objectNormal);\n#ifdef USE_TANGENT\nvec3 objectTangent=vec3(tangent.xyz);\n#endif").replace("#include <begin_vertex>","vec3 transformed=podP;");
        sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform float uPodLit;").replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*uPodLit*(0.25+0.75*max(0.0,dot(normalize(vNormal),vec3(0.0,0.35,0.94))));"); };
      mM.customProgramCacheKey=()=>"mx-podium-men";
      const men=new THREE.Mesh(menGeo(sp),mM); men.name="mx-podium-men"; men.frustumCulled=false; grp.add(men);
      mS.onBeforeCompile=sh=>{ sh.uniforms.uPodLit=UM.uPodLit; sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform float uPodLit;").replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*uPodLit*(0.35+0.65*max(0.0,dot(normalize(vNormal),vec3(0.0,0.30,0.95))));"); };
      mS.customProgramCacheKey=()=>"mx-podium-stage";
      const AIR=airMesh(lo); grp.add(AIR.me);
      /* the people below, the phones, the lamps, the paper (stage-local; the drops are written every frame) */
      const R=rngf(4117+(res.ri|0)*31), Aa=AIR.A.array, Ba=AIR.B.array; let k=AIR.nd; const put=(x,y,z,w,b0,b1,b2,kind)=>{ Aa[k*4]=x; Aa[k*4+1]=y; Aa[k*4+2]=z; Aa[k*4+3]=w; Ba[k*4]=b0; Ba[k*4+1]=b1; Ba[k*4+2]=b2; Ba[k*4+3]=kind; k++; };
      for(let i=0;i<AIR.nd;i++){ Aa[i*4+1]=-900; Aa[i*4+3]=-1; Ba[i*4+3]=0; }
      for(let i=0;i<NCF;i++) put((R()-0.5)*DW*1.05,5.4+R()*3.2,(R()-0.5)*DD*1.2-0.2,DECK+0.02,1.0+R()*2.4,0,R()*97,1);
      const gl=(x,z)=>{ q1.set(x,0,z); grp.localToWorld(q1); let y=-0.16; try{ y=Math.max(CAMS.dirtTop?CAMS.dirtTop(q1.x,q1.z):-1e9,V.world.ctx&&V.world.ctx.hf?V.world.ctx.hf(q1.x,q1.z):-1e9,V.C.kind==="stadium"?-0.16:-1e9); }catch(e){} return y-st.y; };
      for(let i=0;i<NPP;i++){ const row=i%4, x=(R()-0.5)*10.5, z=DD/2+1.0+row*0.85+R()*0.4, h=1.62+R()*0.22, up=R()<0.30?1:0, y=gl(x,z); put(x,y,z,0,h,up,R()*50,2); if(up) put(x+0.17,y+h+0.32,z,0,0,0,R()*90,3); }
      for(let i=0;i<NLMP;i++){ const x=-3.6+i*1.44; put(x,4.80,BZ+0.85,0,0.55,0.85,0,4); put(x,4.80,BZ+0.85,0,1.8,0.22,0,4); }
      put(0,0.9,DD/2+0.6,0,5.2,0.10,0,4);   /* (the light the stage throws on the people in front of it) */
      AIR.A.needsUpdate=AIR.B.needsUpdate=true; AIR.g.instanceCount=k;
      V.scene.add(grp);
      S={grp,stage,men,AIR,UM,map,mats:[mS,mM,AIR.me.material],t:0,st,sp,drops:{n:0,w:0},em:[0,0,0],tip:[new V3(),new V3(),new V3()],dir:[new V3(),new V3(),new V3()],lo,R:rngf(77+(res.ri|0)),on:true,cut:false};
      try{ S.PC=podiumCrew(grp,sp,lo,gl,res.ri|0); S.mats.push(S.PC.mesh.material); }catch(e){ S.PC=null; }
      pose(0); return 7200;
    }catch(e){ if(GL.console) console.warn("mxwar: the podium",e); hide(); return 0; } }
  function hide(){ if(!S) return; try{ if(S.PC) S.PC.restore(); }catch(e){} try{ V.scene&&V.scene.remove(S.grp); S.grp.traverse(x=>{ if(x.geometry) x.geometry.dispose(); }); S.mats.forEach(m=>m.dispose()); S.map.dispose(); }catch(e){} if(S.cut&&CAMS&&CAMS.pickShot) try{ CAMS.pickShot(true); }catch(e){} S=null; }

  /* ---------------- the arms: what each man does, second by second (pitch: 0 hanging, PI/2 forward, PI up; abduction: out to his side; elbow: bent forward) ---------------- */
  const ARM=[[0,0,0],[0,0,0]];
  function arms(k,t,out){ /* k: place 0 winner, 1 second, 2 third; out[0] right (bottle), out[1] left (trophy); returns [body yaw, upper yaw, spray 0..1] */
    const d=k===0?0:k===1?0.45:0.75, up=sstep(0.6+d,1.5+d,t), sp=sstep(2.0+d,2.6+d,t)*(1-sstep(7.2,7.8,t)), sh=Math.sin(t*15+k*2)*0.07*sp;
    /* the trophy: at the chest, then (the winner, then the others) over his head and held there, a little pump */
    const raise=k===0?up:up*0.75; out[1][0]=0.75+(2.85-0.75)*raise+0.08*Math.sin(t*3.1+k)*raise; out[1][1]=0.12+0.10*raise; out[1][2]=1.75-(1.75-0.22)*raise;
    if(sp>0.01&&k>0){ out[1][0]=0.75+(out[1][0]-0.75)*(1-sp*0.6); out[1][2]=1.75-(1.75-out[1][2])*(1-sp*0.6); }   /* (the others hold the trophy lower while they spray) */
    /* the bottle: down at his side, then up and out, shaken, pointed at them */
    out[0][0]=0.25+(1.95-0.25)*sp+sh; out[0][1]=0.14+0.22*sp; out[0][2]=0.35-0.15*sp;
    const sw=k===0?0.42*Math.sin(t*0.9):k===1?0.48:-0.48; return [0,sw*sp,sp]; }
  function pose(t){ if(!S) return; for(let k=0;k<3;k++){ const r=arms(k,t,ARM), f=k; S.UM.uPA.value[f*2].set(ARM[0][0],ARM[0][1],ARM[0][2],0); S.UM.uPA.value[f*2+1].set(ARM[1][0],ARM[1][1],ARM[1][2],0); S.UM.uPY.value[f].set(r[0],r[1],0,0); S.em[k]=r[2];
      /* the bottle's mouth and its way out (the same bend as the shader: elbow, shoulder pitch, abduction, the upper body's turn, his place) */
      const A=ARM[0], sx=-0.215, b=BLK[ORDER[k]]; e1.set(0,-(FA+0.06+0.23),0); e1.set(e1.x,e1.y*Math.cos(-A[2])-e1.z*Math.sin(-A[2]),e1.y*Math.sin(-A[2])+e1.z*Math.cos(-A[2])); e1.y-=UA;   /* (from the shoulder: the forearm and the bottle, bent at the elbow) */
      rot(e1,A[0],-A[1]); e2.set(0,-1,0); e2.set(0,e2.y*Math.cos(-A[2]),e2.y*Math.sin(-A[2])); rot(e2,A[0],-A[1]); e1.x+=sx; e1.y+=SH; ryv(e1,r[1]); ryv(e2,r[1]); e1.x+=b.x; e1.y+=DECK+b.h; e1.z+=0.05;
      S.tip[k].copy(e1); S.dir[k].copy(e2).normalize(); } }
  const rot=(v,p,ab)=>{ let c=Math.cos(-p), s=Math.sin(-p); const y=v.y*c-v.z*s, z=v.y*s+v.z*c; v.y=y; v.z=z; c=Math.cos(ab); s=Math.sin(ab); const x=v.x*c-v.y*s, y2=v.x*s+v.y*c; v.x=x; v.y=y2; }, ryv=(v,a)=>{ const c=Math.cos(a), s=Math.sin(a), x=v.x*c+v.z*s, z=-v.x*s+v.z*c; v.x=x; v.z=z; };

  /* ---------------- once a frame ---------------- */
  function frame(dt){ if(!S) return; dt=clamp(dt||0,0,0.1); S.t+=dt; const t=S.t; pose(t); if(S.PC) S.PC.frame(t,dt);
    /* the drops: born at the mouths while they spray, thrown out along the bottle, falling, a little drag */
    const A=S.AIR, Aa=A.A.array, Ba=A.B.array, nd=A.nd, R=S.R, rate=S.lo?70:140;
    for(let i=0;i<nd;i++){ if(Aa[i*4+3]<0) continue; const a=Aa[i*4+3]+dt; if(a>1.3||Aa[i*4+1]<DECK-0.2){ Aa[i*4+3]=-1; Aa[i*4+1]=-900; continue; } Aa[i*4+3]=a; const dr=Math.exp(-dt*0.9); Ba[i*4]*=dr; Ba[i*4+2]*=dr; Ba[i*4+1]=Ba[i*4+1]*dr-9.81*dt; Aa[i*4]+=Ba[i*4]*dt; Aa[i*4+1]+=Ba[i*4+1]*dt; Aa[i*4+2]+=Ba[i*4+2]*dt; }
    for(let k=0;k<3;k++){ if(S.em[k]<0.5) continue; let m=rate*dt*(0.6+0.4*Math.sin(t*9+k)); S.drops.w+=m; while(S.drops.w>=1){ S.drops.w-=1; let i=-1; for(let q=0;q<nd;q++){ const j=(S.drops.n+q)%nd; if(Aa[j*4+3]<0){ i=j; break; } } if(i<0) break; S.drops.n=(i+1)%nd;
        const d=S.dir[k], sp=7.5+R()*4.5, cx=(R()-0.5)*0.22, cy=(R()-0.5)*0.22; q1.set(d.x+cx,d.y+cy,d.z+(R()-0.5)*0.22).normalize(); Aa[i*4]=S.tip[k].x; Aa[i*4+1]=S.tip[k].y; Aa[i*4+2]=S.tip[k].z; Aa[i*4+3]=R()*0.02; Ba[i*4]=q1.x*sp; Ba[i*4+1]=q1.y*sp; Ba[i*4+2]=q1.z*sp; Ba[i*4+3]=0; } }
    A.A.needsUpdate=true; A.U.uT.value=t;
    /* the picture: the lens among the people, 11 m out, slowly in */
    if(CAMS&&CAMS.setShot&&!S.cut){ S.cut=true; try{ CAMS.setShot({type:"show",subj:-1,free:true,pri:99,min:1e9,max:1e9,own:()=>!!S,why:"podium",reason:"the podium",rig}); }catch(e){} } }
  function rig(dt,snap,E,T,RG,sh){ if(!S) return; const t=S.t, u=sstep(0,9,t), z=15.5-2.2*u, y=2.15+0.1*u, x=0.45*Math.sin(t*0.21), hw=6.9-1.2*u, asp=(V.W||16)/Math.max(1,V.H||9); e1.set(x,y,z); S.grp.localToWorld(e1); E.copy(e1); e2.set(0,2.25,-0.4); S.grp.localToWorld(e2); T.copy(e2);
    RG.fov=clamp(2*Math.atan(hw/Math.max(4,z+0.4)/asp)*180/PI,14,44); RG.roll=0; RG.near=0.3; RG.clr=0; RG.follow=true; }
  return {show,hide,frame,get on(){ return !!S; },info:()=>S?{t:+S.t.toFixed(2),at:{x:+S.st.x.toFixed(1),z:+S.st.z.toFixed(1),d:S.st.d,sd:S.st.sd},riders:S.sp.riders.map(r=>r?r.name+" #"+r.num:null),drops:S.AIR.A.array.filter((v,i)=>i%4===3&&v>=0).length}:null};
}
