/* MOTOCROSS WAR 3D - THE PODIUM (2026-12-27, the owner: "a real stage with steps, a backdrop with plain words of the game, bottles that spray, three men with trophies and number plates, people below, evening or floodlight.
   Riders' names and numbers right"; "Stop making people look like blocks"). VIEW ONLY: nothing here is read by the model; it is built when the round's podium comes and taken away when it goes.
   WHAT IS DRAWN (four draw calls; one canvas texture of 1024 x 512 for every word and number on it):
     the stage: a black deck with a step along its front, the three blocks (2nd on the left, 1st in the middle, 3rd on the right as the people see them) with their big numbers, each man's name and number under his, his own front number
       plate leaning at its foot; the backdrop behind: the round, the venue, the race in plain words (never a company's mark), a truss over it with six lamps;
     the three men and the people in front (r3d-podium-men.js: one skinned mesh): the riders in the gear they raced in, the number on the chest, cap and sunglasses, the trophy (gold, silver, bronze) and the bottle;
       their weight on their legs; a loose crowd between the stage and the lens, backs to it, phones up with their screens lit, some clapping, a fist up;
     the air (one instanced mesh): the champagne (drops thrown from each bottle's mouth, falling in arcs; each catches the lamps now and then), a shower of gold paper over the stage, a phone's flash now and then,
       the lamps' glow, a soft shadow under each man.
   WHAT HAPPENS (seconds from show): the trophies go up one after the other (the winner's from 0.6), the paper comes down, the bottles are shaken (2.5) and sprayed (3.2 to 6.5): the winner at the people and at the two beside him,
     they at him; the winner drinks. The stadium near the stage is on its feet. The lens stands on a riser behind the people, 15 m out, and zooms in slowly; the picture runs while the podium stands (race3d.js VIEW.wake).
   createPodium({view, cams, scene}) -> P: show(G, res) (the season and the round's result: game.js / the Party TV), hide(), frame(dt), on, info(). */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {clamp,sstep,rngf,canvas,tex,clearDist} from "./r3d-util.js";
import {createMen} from "./r3d-podium-men.js";
const GL=typeof window!=="undefined"?window:globalThis;
const PI=Math.PI;
const BLK=[{x:-1.72,h:0.76,w:1.66},{x:0,h:1.10,w:1.70},{x:1.72,h:0.50,w:1.66}];   /* the blocks of 2nd, 1st, 3rd (stage-local x, height, width); the deck is 0.30 high */
const DECK=0.30, DW=7.4, DD=3.4, BZ=-2.05;                                       /* the deck's height, width, depth; the backdrop's place */
const ORDER=[1,0,2];                                                             /* block of place k (0 = the winner) */

/* ---------------- the words and numbers: one canvas (1024 x 512) ----------------
   rows: backdrop (0..256), the three block faces (256..384), the three plates and the three chest numbers (384..512: on nothing, the jersey shows through) */
function paintAtlas(spec,wear){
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
  /* the plates (white, the number in black, edged in his colour) and the chest numbers (the colours his gear prints them in, r3d-gear.js) */
  for(let k=0;k<3;k++){ const r=spec.riders[k]; if(!r) continue; const X=k*170, Y=384;
    x.fillStyle=r.color; roundRect(x,X+4,Y+4,162,120,26); x.fill(); x.fillStyle="#f6f6f2"; roundRect(x,X+12,Y+12,146,104,20); x.fill(); x.fillStyle="#111114"; x.font=f("bold",String(r.num).length>2?68:84); x.fillText(String(r.num),X+85,Y+68);
    const X2=512+k*170, nm=wear&&wear[k]&&wear[k].num||{fill:r.ink,edge:r.color}, ns=String(r.num); x.clearRect(X2,Y,170,128); x.font=f("bold",ns.length>2?78:98); x.lineJoin="round"; x.lineWidth=9; x.strokeStyle=nm.edge; x.strokeText(ns,X2+85,Y+70); x.fillStyle=nm.fill; x.fillText(ns,X2+85,Y+70); }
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
    const px=b.x+(k===0?-0.52:k===1?0.56:-0.56), pz=0.98; } /* (2026-12-28: no number plate at the foot of his block any more: it stood in front of the first letters of his name; his number is on his shirt) */
  /* the backdrop on its feet, and the truss over it */
  G.box(-4.3,4.3,0.25,4.45,BZ-0.06,BZ,[1,1,1],0,0,U(0,0,0,1024,256)); G.box(-4.3,4.3,0,0.25,BZ-0.06,BZ,deck,0,0);
  for(const x of [-4.4,4.4]){ G.box(x-0.09,x+0.09,0,5.2,BZ-0.25,BZ-0.07,steel,0,0); }
  G.box(-4.5,4.5,5.02,5.2,BZ-0.25,BZ-0.07,steel,0,0); G.box(-4.5,4.5,5.02,5.2,BZ+0.55,BZ+0.73,steel,0,0); for(const x of [-4.4,-2.2,0,2.2,4.4]) G.box(x-0.04,x+0.04,5.02,5.2,BZ-0.07,BZ+0.55,steel,0,0);
  for(let i=0;i<6;i++){ const x=-3.6+i*1.44; G.box(x-0.13,x+0.13,4.72,5.02,BZ+0.48,BZ+0.80,hexL("#0c0c0e"),0,0); }
  return G.build(false); }

/* ---------------- the air: drops, paper, flashes, lamps, shadows (one instanced mesh) ---------------- */
const ND_HI=720, ND_LO=360, NCF=180, NLMP=6, NX=1;
function airMesh(lo,nph){
  const nd=lo?ND_LO:ND_HI, n=nd+NCF+nph+NLMP*2+NX+3, g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-1,0,0, 1,0,0, 1,1,0, -1,1,0]),3)); g.setIndex([0,1,2,0,2,3]);
  const A=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4), B=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4); A.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aA",A); g.setAttribute("aB",B); g.instanceCount=n; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),40);
  const U={uT:{value:0},uLit:{value:1}};
  const m=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
    vertexShader:`attribute vec4 aA; attribute vec4 aB; uniform float uT; varying vec3 vU; varying float vK; varying vec2 vS; varying float vF;
float h1(float n){ return fract(sin(n)*43758.5453); }
void main(){ float k=aB.w; mat3 mT=transpose(mat3(modelMatrix)); vec3 p=aA.xyz, R=mT*vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), U=mT*vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); bool off=false; vU=vec3(position.xy,0.0); vK=k; vS=vec2(aB.z,0.0); vF=1.0;   /* (all in the stage's own space) */
  if(k<0.5){ /* a drop: aA = place, its age in .w; aB = velocity; one in three is foam (a soft puff that grows as it goes) */ vec3 v=aB.xyz; float sp=length(v); off=aA.w<0.0; vS=vec2(h1(aA.x*13.1+aA.z*7.7),aA.w);
    if(fract(float(gl_InstanceID)*0.6180339)<0.10){ vU.z=1.0; p+=(R*position.x+U*(position.y*2.0-1.0))*(0.010+0.024*clamp(aA.w*1.3,0.0,1.0)); vF=smoothstep(3.0,6.0,-(modelViewMatrix*vec4(aA.xyz,1.0)).z); }   /* (foam near the lens fades: no blobs over the picture) */
    else { vec3 e=normalize((modelViewMatrix*vec4(v,0.0)).xyz+vec3(0.0001)); vec3 al=R*e.x+U*e.y, ac=R*(-e.y)+U*e.x; float L=clamp(sp*0.036,0.03,0.42); p+=al*((position.y-0.5)*L)+ac*(position.x*0.011); } }
  else if(k<1.5){ /* a piece of paper: falls from aA (start time in aB.x), fluttering, turning */ float t=uT-aB.x, s=aB.z; off=t<0.0; float y=aA.y-t*(0.9+0.5*h1(s)); off=off||y<aA.w; p=vec3(aA.x+sin(t*2.1+s*9.0)*0.35,y,aA.z+cos(t*1.7+s*5.0)*0.35);
    float a=t*(5.0+4.0*h1(s*3.0))+s*6.0; vec3 ax=normalize(vec3(cos(a),sin(a*0.7),sin(a))); vec3 by=normalize(cross(ax,vec3(0.3,1.0,0.2))); p+=ax*(position.x*0.03)+by*((position.y-0.5)*0.06); vS=vec2(dot(normalize(cross(ax,by)),normalize((inverse(modelMatrix)*vec4(cameraPosition,1.0)).xyz-p)),s); }
  else if(k<3.5){ /* a phone's flash (aA: the phone, written every frame; aA.w < 0: none) now and then */ float q=uT*0.7+h1(aB.z)*9.0, c=floor(q), t=q-c, fl=step(0.76,h1(aB.z*3.7+c))*(1.0-smoothstep(0.0,0.16,t)); off=aA.w<0.0||fl<0.01; p+=(R*position.x+U*(position.y-0.5))*(0.30*fl); vS=vec2(fl,aB.z); }
  else if(k<4.5){ /* a lamp's glow */ p+=(R*position.x+U*(position.y*2.0-1.0))*aB.x; vS=vec2(aB.y,0.0); }
  else { /* a man's shadow on his block: flat, aB.x by aB.y */ p+=vec3(position.x*aB.x,0.0,(position.y*2.0-1.0)*aB.y); vS=vec2(aB.z,0.0); }
  if(off) p=vec3(0.0,-900.0,0.0); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
    fragmentShader:`uniform float uT; uniform float uLit; varying vec3 vU; varying float vK; varying vec2 vS; varying float vF;
#include <common>
void main(){ vec3 col=vec3(0.0); float f=0.0, a=0.0;
  if(vK<0.5){ if(vU.z>0.5){ float r=length(vec2(vU.x,vU.y*2.0-1.0)); f=pow(max(0.0,1.0-r),1.5)*(1.0-smoothstep(0.35,1.1,vS.y))*vF; col=vec3(0.95,0.93,0.85)*1.0; a=f*0.16; }
    else { float w=1.0-abs(vU.x), e=smoothstep(0.0,0.3,vU.y)*smoothstep(1.0,0.6,vU.y), tw=step(0.88,fract(vS.x*7.0+uT*3.0)); f=w*e*(1.0-smoothstep(0.7,1.25,vS.y)); col=mix(vec3(0.95,0.90,0.70)*0.9,vec3(1.0,0.98,0.92)*4.0,tw); a=f*0.45; } }
  else if(vK<1.5){ float s=abs(vS.x); f=1.0; vec3 base=fract(vS.y*3.7)<0.65?vec3(0.95,0.68,0.24):vec3(0.86,0.87,0.90); col=base*(0.35+0.75*s)+base*pow(s,24.0)*3.0; a=1.0; }
  else if(vK<3.5){ float r=length(vec2(vU.x,vU.y*2.0-1.0)); f=vS.x*(pow(max(0.0,1.0-r),3.0)+0.6*pow(max(0.0,1.0-abs(vU.y*2.0-1.0)*9.0),2.0)*max(0.0,1.0-abs(vU.x))); col=vec3(1.0,0.98,0.95)*3.0; a=0.0; }
  else if(vK<4.5){ float r=length(vec2(vU.x,vU.y*2.0-1.0)); f=pow(max(0.0,1.0-r),2.4)*vS.x; col=vec3(1.0,0.93,0.80)*1.0; a=0.0; }
  else { float r=length(vec2(vU.x,vU.y*2.0-1.0)); f=(1.0-smoothstep(0.25,1.0,r))*vS.x; col=vec3(0.0); a=f; }
  if(f<0.004) discard;
  gl_FragColor=vec4(col,1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*(vK>0.5&&vK<1.5?1.0:f),a); }`});
  const me=new THREE.Mesh(g,m); me.name="mx-podium-air"; me.frustumCulled=false; me.renderOrder=7; return {me,U,A,B,n,nd,g}; }

export function createPodium(o){
  const V=o.view, CAMS=o.cams, Co=()=>GL.MXWar.Course, V3=THREE.Vector3;
  let S=null;
  const tA={}, tB={}, e1=new V3(), e2=new V3(), q1=new V3();
  /* where: a flat, straight piece of the track after the line (the riders have gone; a real stadium's podium stands on the floor), the stage across the lane, the lens (15.5 m out) on the side with room */
  function site(){
    const C=V.C, K=Co(); let best=null, bs=-1e9;
    for(let d=10;d<=70;d+=3){ const s=K.wrap(C,d), f=K.frame(C,s,tB); if(Math.abs(f.k)>1/45||f.tag||K.airAt(C,s)) continue; let flat=true, y=-1e9, ys=[]; for(let u=-4.5;u<=4.5;u+=1.5){ const s2=K.wrap(C,d+u); if(K.airAt(C,s2)||Math.abs(K.frame(C,s2,tA).k)>1/40){ flat=false; break; } for(const l of [-2.2,0,2.2]){ const g=K.ground(C,s2,l); ys.push(g); if(g>y) y=g; } } if(!flat) continue;
      const lo=Math.min.apply(null,ys); if(y-lo>0.9) continue;
      for(const sd of [-1,1]){ const nx=-Math.sin(f.th)*sd, nz=Math.cos(f.th)*sd, cx=f.x-nx*0.6, cz=f.z-nz*0.6, ex=cx+nx*15.5, ez=cz+nz*15.5, F=C.layout&&C.layout.floor; let sc=-(y-lo)*2-Math.abs(d-24)*0.03;
        if(C.kind==="stadium"&&F){ const ex2=cx+nx*15.5, ez2=cz+nz*15.5, bx2=cx-nx*2.4, bz2=cz-nz*2.4; if(ex2<F[0]+1.5||ex2>F[1]-1.5||ez2<F[2]+1.5||ez2>F[3]-1.5) sc-=6; if(bx2<F[0]+0.5||bx2>F[1]-0.5||bz2<F[2]+0.5||bz2>F[3]-0.5) sc-=8; }
        const bx=cx-nx*2.6, bz=cz-nz*2.6; if(clearDist(C,bx,bz)<-1&&C.kind==="stadium") sc-=0.5;
        if(CAMS&&CAMS.sees&&!CAMS.sees({x:ex,y:y+2.75,z:ez},{x:cx,y:y+2.6,z:cz},0.1)) sc-=4;
        if(sc>bs){ bs=sc; best={x:cx,y:y-0.02,z:cz,yaw:Math.atan2(nx,nz),d,sd}; } } }
    if(!best){ const f=K.frame(C,K.wrap(C,18),tB); best={x:f.x,y:K.ground(C,K.wrap(C,18),0),z:f.z,yaw:Math.atan2(-Math.sin(f.th),Math.cos(f.th)),d:18,sd:1}; }
    return best; }
  function spec(G,res){ const A=GL.MXWar&&GL.MXWar.Art, c=G.cal&&G.cal[res.ri]||{}, rk=G.round&&G.round.races||[], main=rk.length?rk[rk.length-1]:null;
    const riders=[0,1,2].map(k=>{ const id=res.cls&&res.cls[k]; const R=id!=null&&G.riders?G.riders[id]:null; if(!R) return null; const m=A&&A.mk?A.mk(R.bike):["#c8102e","#ffffff"], col=m[0], acc=col==="#f2f4f8"?"#183a8c":(m[1]==="#0b0a12"?"#16161c":"#f2f2f6");
      const lum=(()=>{ const q=new THREE.Color(col); return q.r*0.3+q.g*0.59+q.b*0.11; })(); return {name:R.name,num:R.plate!=null?R.plate:"",color:col,accent:acc,ink:lum>0.55?"#111114":"#f6f6f2",boot:lum>0.55?"#e9e9ea":"#f0f0f0",cap:k===1?"#f2f2f2":"#141418"}; });
    const place=String(c.city||c.venue||"").toUpperCase(), yr=G.year||"";
    return {riders,top:("ROUND "+(res.ri+1)+(place?"  ·  "+place:"")),sub:((G.series==="mx"?"OVERALL":"MAIN EVENT")+"  ·  "+yr+" SEASON"),small:(c.venue?String(c.venue).toUpperCase():place)}; }

  function show(G,res){
    try{ if(!V.C||!V.world||!V.scene) return 0; hide(); const sp=spec(G,res); if(!sp.riders[0]) return 0; const q=V.opts||{}, lo=!!q.lo, st=site(), grp=new THREE.Group(); grp.name="mx-podium"; grp.position.set(st.x,st.y,st.z); grp.rotation.y=st.yaw; grp.updateMatrixWorld(true);
      const gl=(x,z)=>{ q1.set(x,0,z); grp.localToWorld(q1); let y=-0.16; try{ y=Math.max(CAMS.dirtTop?CAMS.dirtTop(q1.x,q1.z):-1e9,V.world.ctx&&V.world.ctx.hf?V.world.ctx.hf(q1.x,q1.z):-1e9,V.C.kind==="stadium"?-0.16:-1e9); }catch(e){} return clamp(y-st.y,-0.45,0.10); };
      /* the people in front, backs to the lens: a loose crowd 8.5 to 10.5 m out (only heads, shoulders and phones are in the picture, dark against the stage; their ground is the stage's own, never a jump beside it: clamp), new people every round */
      const R=rngf(4117+(res.ri|0)*31), fans=[], nr=lo?11:14, nf=lo?22:40;
      for(let row=0;row<4&&fans.length<nf;row++){ const z0=8.5+row*0.64; for(let i=0;i<nr&&fans.length<nf;i++){ const x=(i-(nr-1)/2)*0.63+(row&1?0.31:0)+(R()-0.5)*0.34, z=z0+(R()-0.5)*0.30; if(R()<0.12) continue; fans.push({x,y:gl(x,z),z,yaw:PI+(R()-0.5)*0.5,seed:(res.ri|0)*977+row*31+i}); } }
      /* the three on their blocks and the people: one skinned mesh (r3d-podium-men.js); the gear's atlas is the riders' own (the same size on this tier: nothing more to load) */
      const men=createMen({dark:V.C.kind==="stadium",riders:sp.riders.map(r=>r&&{name:r.name,num:r.num,color:r.color}),year:G.year,lo,gearScale:(q.texMax||2048)<=1024||lo?1:2,fans,places:[0,1,2].map(k=>{ const b=BLK[ORDER[k]]; return {x:b.x,y:DECK+b.h,z:0.05,yaw:0}; })});
      const map=tex(paintAtlas(sp,men.wear),false); map.generateMipmaps=true; map.minFilter=THREE.LinearMipmapLinearFilter; men.mat.map=map; grp.add(men.mesh);
      const UL={uPodLit:{value:0.22}}, mS=new THREE.MeshLambertMaterial({map,vertexColors:true}), stage=new THREE.Mesh(stageGeo(),mS); stage.name="mx-podium-stage"; grp.add(stage);
      mS.onBeforeCompile=sh=>{ sh.uniforms.uPodLit=UL.uPodLit; sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform float uPodLit;").replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*uPodLit*(0.35+0.65*max(0.0,dot(normalize(vNormal),vec3(0.0,0.30,0.95))));"); };
      mS.customProgramCacheKey=()=>"mx-podium-stage";
      const nph=fans.length, AIR=airMesh(lo,nph); grp.add(AIR.me);
      /* the paper, the phones' flashes (placed every frame), the lamps, the stage's spill on the people, the three shadows (the drops are written every frame) */
      const Aa=AIR.A.array, Ba=AIR.B.array; let k=AIR.nd; const put=(x,y,z,w,b0,b1,b2,kind)=>{ Aa[k*4]=x; Aa[k*4+1]=y; Aa[k*4+2]=z; Aa[k*4+3]=w; Ba[k*4]=b0; Ba[k*4+1]=b1; Ba[k*4+2]=b2; Ba[k*4+3]=kind; k++; };
      for(let i=0;i<AIR.nd;i++){ Aa[i*4+1]=-900; Aa[i*4+3]=-1; Ba[i*4+3]=0; }
      for(let i=0;i<NCF;i++) put((R()-0.5)*DW*1.05,5.4+R()*3.2,(R()-0.5)*DD*1.2-0.2,DECK+0.02,1.0+R()*2.4,0,R()*97,1);
      const ph0=k; for(let i=0;i<nph;i++) put(0,-900,0,-1,0,0,R()*90,3);
      for(let i=0;i<NLMP;i++){ const x=-3.6+i*1.44; put(x,4.80,BZ+0.85,0,0.34,0.55,0,4); put(x,4.80,BZ+0.85,0,1.2,0.10,0,4); }
      put(0,0.9,DD/2+0.6,0,5.2,0.10,0,4);
      const sh0=k; for(let i=0;i<3;i++){ const b=BLK[ORDER[i]]; put(b.x,DECK+b.h+0.006,0.05,0,0.30,0.22,sp.riders[i]?0.6:0,5); }
      AIR.A.needsUpdate=AIR.B.needsUpdate=true; AIR.g.instanceCount=k;
      V.scene.add(grp);
      /* the stadium near the stage on its feet (r3d-crowd.js: the people nearest that spot get up, point and film; only a fight uses it otherwise, and none is on after the podium comes) */
      let cf=V.world.ctx&&V.world.ctx.fight; if(cf&&!cf.on){ q1.set(0,0,4); grp.localToWorld(q1); cf.on=true; cf.x=q1.x; cf.z=q1.z; } else cf=null;
      /* the picture runs while the podium stands: the race's loop may have come to rest under the results (race3d.js VIEW.wake); it rests again when the podium goes */
      let woke=false; try{ woke=typeof V.wake==="function"?!!V.wake(true):false; }catch(e){}
      S={grp,stage,men,AIR,UL,map,mS,t:0,st,sp,drops:{n:0,w:0},em:[0,0,0],tip:[new V3(),new V3(),new V3()],dir:[new V3(),new V3(),new V3()],lo,R:rngf(77+(res.ri|0)),on:true,cut:false,ph0,sh0,nph,cf,woke};
      men.U.uPodLit.value=lo?0.46:0.40; men.frame(0); return 7200;
    }catch(e){ if(GL.console) console.warn("mxwar: the podium",e); hide(); return 0; } }
  function hide(){ if(!S) return; const s0=S; S=null;
    try{ V.scene&&V.scene.remove(s0.grp); s0.men.dispose(); s0.stage.geometry.dispose(); s0.mS.dispose(); s0.AIR.g.dispose(); s0.AIR.me.material.dispose(); s0.map.dispose(); }catch(e){}
    if(s0.cf) s0.cf.on=false; if(s0.cut&&CAMS&&CAMS.pickShot) try{ CAMS.pickShot(true); }catch(e){} if(s0.woke&&typeof V.wake==="function") try{ V.wake(false); }catch(e){} }

  /* ---------------- once a frame ---------------- */
  function frame(dt){ if(!S) return; dt=clamp(dt||0,0,0.2); S.t+=dt; const t=S.t, M=S.men; M.frame(t);
    for(let k=0;k<3;k++) S.em[k]=M.mouth(k,S.tip[k],S.dir[k]);
    /* the lamps that light the men: in front of the stage and above it, in the camera's space */
    const cam=V.cam; if(cam&&cam.matrixWorldInverse){ e1.set(0,0.75,0.66).normalize().transformDirection(S.grp.matrixWorld).transformDirection(cam.matrixWorldInverse); M.U.uKey.value.copy(e1); }
    /* the drops: born at the mouths while they spray, thrown out along the bottle, falling, a little drag */
    const A=S.AIR, Aa=A.A.array, Ba=A.B.array, nd=A.nd, R=S.R, rate=S.lo?110:200;
    for(let i=0;i<nd;i++){ if(Aa[i*4+3]<0) continue; const a=Aa[i*4+3]+dt; if(a>1.3||Aa[i*4+1]<DECK-0.2){ Aa[i*4+3]=-1; Aa[i*4+1]=-900; continue; } Aa[i*4+3]=a; const dr=Math.exp(-dt*0.9); Ba[i*4]*=dr; Ba[i*4+2]*=dr; Ba[i*4+1]=Ba[i*4+1]*dr-9.81*dt; Aa[i*4]+=Ba[i*4]*dt; Aa[i*4+1]+=Ba[i*4+1]*dt; Aa[i*4+2]+=Ba[i*4+2]*dt; }
    for(let k=0;k<3;k++){ if(S.em[k]<0.5) continue; let m=rate*dt*(0.6+0.4*Math.sin(t*9+k)); S.drops.w+=m; while(S.drops.w>=1){ S.drops.w-=1; let i=-1; for(let q=0;q<nd;q++){ const j=(S.drops.n+q)%nd; if(Aa[j*4+3]<0){ i=j; break; } } if(i<0) break; S.drops.n=(i+1)%nd;
        const d=S.dir[k], sp=6.5+R()*4.5, cx=(R()-0.5)*0.15, cy=(R()-0.5)*0.15; q1.set(d.x+cx,d.y+cy,d.z+(R()-0.5)*0.15).normalize(); Aa[i*4]=S.tip[k].x; Aa[i*4+1]=S.tip[k].y; Aa[i*4+2]=S.tip[k].z; Aa[i*4+3]=R()*0.02; Ba[i*4]=q1.x*sp; Ba[i*4+1]=q1.y*sp; Ba[i*4+2]=q1.z*sp; Ba[i*4+3]=0; } }
    /* the phones' flashes where the phones are now; the shadows under the men */
    for(let i=0;i<S.nph;i++){ const j=(S.ph0+i)*4; if(M.phone(i,q1)){ Aa[j]=q1.x; Aa[j+1]=q1.y; Aa[j+2]=q1.z; Aa[j+3]=0; } else Aa[j+3]=-1; }
    for(let k=0;k<3;k++){ const j=(S.sh0+k)*4; if(M.hips(k,q1)){ Aa[j]=q1.x; Aa[j+2]=q1.z; } }
    A.A.needsUpdate=true; A.U.uT.value=t;
    /* the picture */
    if(CAMS&&CAMS.setShot&&!S.cut){ S.cut=true; try{ CAMS.setShot({type:"show",subj:-1,free:true,pri:99,min:1e9,max:1e9,own:()=>!!S,why:"podium",reason:"the podium",rig}); }catch(e){} } }
  /* the lens: a broadcast camera on its riser behind the people, 15 m out and 2.75 m up; it hardly moves (a slow drift), it zooms in from the stage and the people to the three */
  function rig(dt,snap,E,T,RG,sh){ if(!S) return; const t=S.t, u=sstep(0.6,6.8,t), x=0.25+0.40*Math.sin(t*0.21), y=2.92+0.04*Math.sin(t*0.37), z=15.5-0.5*u, hw=6.4-2.2*u, asp=(V.W||16)/Math.max(1,V.H||9);
    e1.set(x,y,z); S.grp.localToWorld(e1); E.copy(e1); e2.set(0,2.28+0.24*u,-0.3); S.grp.localToWorld(e2); T.copy(e2);
    RG.fov=clamp(2*Math.atan(hw/Math.max(4,z+0.3)/asp)*180/PI,12,44); RG.roll=0; RG.near=0.3; RG.clr=0; RG.follow=true; }
  return {show,hide,frame,get on(){ return !!S; },info:()=>S?{t:+S.t.toFixed(2),at:{x:+S.st.x.toFixed(1),z:+S.st.z.toFixed(1),d:S.st.d,sd:S.st.sd},riders:S.sp.riders.map(r=>r?r.name+" #"+r.num:null),drops:S.AIR.A.array.filter((v,i)=>i%4===3&&v>=0).length,people:S.nph,tris:S.men.tris,woke:S.woke}:null};
}
