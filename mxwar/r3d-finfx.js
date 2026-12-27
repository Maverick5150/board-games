/* MOTOCROSS WAR 3D - THE FIRE, THE SMOKE, THE SPARKS AND THE PAPER AT THE FINISH (the owner, 2026-12-23: "The camera should show the riders crossing the checkered flag with the fire coming out and the crowd up";
   the art director, 2026-12-27: the fire must look like a photograph of fire, the paper must tumble and stay lying on the dirt). VIEW ONLY: the model never reads this file; everything is a function of the finish's own clock
   (t = seconds from the winner's flag, r3d-finish.js) and of numbers seeded by the race, so a replay of the finish and the TV show the same.
   WHAT IS DRAWN
     ONE instanced draw call (the "fire" mesh, about 300 quads): the flame of every jet (a FLIPBOOK of a small 3D fluid simulation of a gas jet, art/fx-fire-jet.webp, the Fire TV art/fx-fire-jet-lo.webp: 48 pictures 128 x 256, 24 a second: the valve open
       1.2 s, the cap rolling into soot, the column torn off from the foot, the cloud rising; R = light, G = soot, B = colour temperature) on three layers a jet (a new burst while the last one still smokes), its glow in the
       air, its light on the dirt and on the arch's banner, the steel box it comes out of, the sparks of the fountains (gerbs) beside the arch, the phones' flashes in the stands and, outdoors, the coloured smoke of the
       winner's team drifting off with the wind.
     ONE instanced draw call (the "paper" mesh): gold and silver strips shot up by two cannons at the arch's feet: they slow in the air, tumble and curl, flash in the lamps, and lie where they land (the ground's height is
       found once, when they are made) for the rest of the race.
     On the better screens (not the Fire TV) two point lights at the jets at the line light the riders, the bikes, the arch and the dirt orange from their side while they burn (intensity 0 otherwise; added before the
       race's shaders are made, so nothing is compiled during a race).
   WHAT HAPPENS (plan(): seeded by the race): a heat, a semi, a qualifier, an LCQ: only the flag. A main or a moto in a stadium of 1990 on: the jets for the winner (each jet its own height 4 to 7 m, its own length
     0.6 to 1.2 s, its own picture, flipped or not) and for the next two riders home, the paper, the fountains; a title race (the season's last round, a title won) more of all. Outdoors in the day: no fire: smoke in the
     colours of the winner's team (and of the second's) from flares at the fence, air horns. Before 1990: no fire, no paper: the flagman jumps out onto the track with the flag (r3d-finish.js).
   createFinFx({view, cams, scene, lo}) -> X: place(jets, bulbs, fin) (once a world), plan(p) (once a finish), frame(t, dt, home, on) (once a frame), hide(), lit(), info().
   Fire TV budget: the two meshes together are 2 draw calls and at most about 2,400 triangles, drawn only while something of them is on (and in the picture: their bounding spheres). Nothing is allocated per frame. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {clamp,sstep,pfbm,rngf} from "./r3d-util.js";
const GL=typeof window!=="undefined"?window:globalThis;
const PI=Math.PI, TAU=PI*2;
const NJ=4, NLAY=3, NL=NJ*NLAY, NSP=72, NG=4, NFL=40, NPL=3, NPUFF=34, PUFF_DT=0.19;   /* jets, layers a jet, sparks a fountain, fountains, phone flashes, smoke plumes, puffs a plume */
const FPS=24, NF=48, F_OPEN=28, T_CLOSE=1.2, T_END=(NF-1)/FPS;          /* the flipbook: 48 pictures at 24 a second; the valve of the simulation closes at 1.2 s (picture 28.8) */
const FW=4.0, FH=8.0;                                                    /* what a picture covers: 4 m across, 8 m up, the nozzle at its foot */
const SMOKE=2.6;                                                         /* seconds the last picture's cloud drifts on after the simulation (thinning: gone in about two) */

/* ---------------- the flipbook (loaded once, when the first world with a finish is built) ---------------- */
const ATLS=[{tex:null,ok:false,bad:false},{tex:null,ok:false,bad:false}];   /* [the full sheet 1024 x 1536 (0.8 MB), the Fire TV's half-size one 512 x 768 (0.25 MB)] */
function fireTex(lo){
  const ATL=ATLS[lo?1:0]; if(ATL.tex) return ATL; const t=new THREE.Texture(); t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.name="mx-fire-jet"; ATL.tex=t;
  if(typeof Image!=="undefined"){ const im=new Image(); im.onload=()=>{ t.image=im; t.needsUpdate=true; ATL.ok=true; }; im.onerror=()=>{ ATL.bad=true; }; im.src=new URL(lo?"./art/fx-fire-jet-lo.webp":"./art/fx-fire-jet.webp",import.meta.url).href; }
  return ATL; }
let NOISE=null;
function noiseTex(){ if(NOISE) return NOISE; const n=96, d=new Uint8Array(n*n*4); for(let j=0;j<n;j++) for(let i=0;i<n;i++){ const u=i/n*6, v=j/n*6, k=(j*n+i)*4; d[k]=clamp(pfbm(u,v,6,3)*255,0,255); d[k+1]=clamp(pfbm(u*2+3,v*2+7,12,2)*255,0,255); d[k+2]=clamp(pfbm(u*4+11,v*4+5,24,2)*255,0,255); d[k+3]=255; }
  const t=new THREE.DataTexture(d,n,n,THREE.RGBAFormat); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.needsUpdate=true; t.name="mx-fire-noise"; NOISE=t; return t; }

/* the puffs of the coloured smoke (made once, no file): four lumpy clouds, 128 px each in a 2 x 2 sheet; rgb = the surface's normal (so the sun lights one side and leaves the other in shade), a = how thick */
let SMK=null;
function smokeTex(){ if(SMK) return SMK; const N=128, W=N*2, d=new Uint8Array(W*W*4), h=new Float32Array(N*N), dn=new Float32Array(N*N);
  for(let vq=0;vq<4;vq++){ const ox=(vq%2)*N, oy=(vq>>1)*N, sd=3.7+vq*11.3;
    for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const x=(i+0.5)/N*2-1, y=(j+0.5)/N*2-1, w=pfbm(x*1.5+sd,y*1.5+sd*0.4,4,3), w2=pfbm(x*2.6+sd*0.6,y*2.6-sd,6,2), r=Math.hypot(x,y)*(0.62+0.56*w+0.22*w2), g=Math.exp(-r*r*3.4)*(1-sstep(0.80,1.0,Math.hypot(x,y))), bl=1-Math.abs(pfbm(x*4.0+sd*1.7,y*4.0+sd,12,3)*2-1);   /* (a soft round cloud with no edge, billows inside it, the outline frayed) */
      dn[j*N+i]=g*(0.55+0.45*bl)*(0.75+0.5*w); h[j*N+i]=0.40*g+0.12*bl*g; }
    for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const H=(a,b)=>h[Math.min(N-1,Math.max(0,b))*N+Math.min(N-1,Math.max(0,a))], gx=(H(i+1,j)-H(i-1,j))*N*0.5, gy=(H(i,j+1)-H(i,j-1))*N*0.5;
      let nx=-gx*0.70, ny=-gy*0.70, nz=1; const l=Math.hypot(nx,ny,nz); nx/=l; ny/=l; nz/=l; const a=clamp(dn[j*N+i]*1.15,0,1), k=((oy+j)*W+ox+i)*4;
      d[k]=(nx*0.5+0.5)*255; d[k+1]=(ny*0.5+0.5)*255; d[k+2]=(nz*0.5+0.5)*255; d[k+3]=a*255; } }
  const t=new THREE.DataTexture(d,W,W,THREE.RGBAFormat); t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.needsUpdate=true; t.name="mx-smoke-puffs"; SMK=t; return t; }

/* the colour of the light of hot soot by its temperature (0 deep red .. 1 yellow-white), the same ramp the simulation's previews were judged with */
const RAMP=`vec3 ramp(float t){ t=clamp(t,0.0,1.0); vec3 c=mix(vec3(0.50,0.045,0.005),vec3(0.95,0.26,0.03),clamp(t/0.35,0.0,1.0)); c=mix(c,vec3(1.0,0.55,0.13),clamp((t-0.35)/0.30,0.0,1.0));
  c=mix(c,vec3(1.0,0.83,0.52),clamp((t-0.65)/0.23,0.0,1.0)); return mix(c,vec3(1.0,0.95,0.84),clamp((t-0.88)/0.12,0.0,1.0)); }`;

/* ================ THE FIRE MESH ================ */
function fireMesh(lo){
  const ATL=fireTex(lo), n=NL+NJ*3+NG*NSP+NFL+NPL*NPUFF, g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-1,0,0, 1,0,0, 1,1,0, -1,1,0]),3)); g.setIndex([0,1,2,0,2,3]);
  const A=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4), B=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4); g.setAttribute("aA",A); g.setAttribute("aB",B); g.instanceCount=n; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e5);
  const v4=k=>{ const a=[]; for(let i=0;i<k;i++) a.push(new THREE.Vector4(0,-1,1,1)); return a; };
  const U={uF:{value:ATL.tex},uN:{value:noiseTex()},uT:{value:0},uL:{value:v4(NL)},uJ:{value:v4(NJ)},uG:{value:v4(NG)},uP:{value:v4(NPL)},uPC:{value:[0,1,2].map(()=>new THREE.Vector3(0.5,0.5,0.5))},uFl:{value:0},
    uWind:{value:new THREE.Vector3(0.2,0,0.1)},uS:{value:smokeTex()},uSL:{value:new THREE.Vector3(2,2,2)},uAL:{value:new THREE.Vector3(0.4,0.4,0.45)},uAmb:{value:new THREE.Vector3(0.20,0.21,0.24)},uSunC:{value:new THREE.Vector3(1,1,1)},uSun:{value:new THREE.Vector3(0,1,0)},uHdr:{value:1.0},uOk:{value:0},uBox:{value:1}};
  const m=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
    vertexShader:`attribute vec4 aA; attribute vec4 aB; uniform vec4 uL[${NL}]; uniform vec4 uJ[${NJ}]; uniform vec4 uG[${NG}]; uniform vec4 uP[${NPL}]; uniform float uT; uniform float uFl; uniform float uOk; uniform float uBox; uniform vec3 uWind;
varying vec3 vU; varying vec4 vF; varying float vK; varying vec4 vC; varying float vL;
float h1(float n){ return fract(sin(n)*43758.5453); }
void main(){ float k=aA.w, s=aB.z; vec3 p=aA.xyz, R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]), rh=normalize(vec3(R.x,0.0,R.z)); bool off=false;
  vU=vec3(position.xy,s); vK=k; vF=vec4(0.0); vC=vec4(0.0); vL=0.0;
  if(k<0.5){ /* a flame: one burst of one jet, upright, turned to the lens; L = (start, how long the valve is open, size, flip) */
    vec4 L=uL[int(aB.w+0.5)]; float a=uT-L.x, D=L.y, sz=L.z; off=D<=0.0||a<0.0||a>D+(${T_END.toFixed(4)}-${T_CLOSE.toFixed(2)})+${SMOKE.toFixed(2)}||uOk<0.5;
    float vr=abs(L.w)-1.0, f0=9.0+floor(vr*4.0), rt=clamp((${F_OPEN}.0-f0)/max(0.3,D*${FPS}.0),0.7,1.4);   /* (each burst its own: it starts in the simulation at picture 9 to 12, past the slow bulb of the first pictures, and runs to the valve's picture in its own time) */
    float tO=f0+a*${FPS}.0*rt, tC=(${T_CLOSE.toFixed(2)}+a-D)*${FPS}.0, w=clamp((a-D)/0.10,0.0,1.0), fA, fB, m;
    float tS=tO>${F_OPEN}.0?${F_OPEN}.0-abs(mod(tO-${F_OPEN}.0+8.0,16.0)-8.0):tO;   /* (past the valve's picture the steady jet rocks between pictures 20 and 28: never a frozen flame) */
    if(a<D){ float f=tS; fA=floor(f); fB=min(fA+1.0,${F_OPEN}.0); m=f-fA; }                                       /* the valve open */
    else if(w<1.0){ fA=floor(tS+0.5); fB=floor(clamp(tC,${(T_CLOSE*FPS).toFixed(1)},${NF-1}.0)+0.5); m=w; }            /* a tenth of a second from the open flame into the closing one */
    else { float f=clamp(tC,${(T_CLOSE*FPS).toFixed(1)},${NF-1}.0); fA=floor(f); fB=min(fA+1.0,${NF-1}.0); m=f-fA; }
    float af=max(0.0,a-D-(${T_END.toFixed(4)}-${T_CLOSE.toFixed(2)})); vF=vec4(fA,fB,m,af); vC=vec4(L.w,sz,a,D); vL=uJ[int(floor((aB.w+0.5)/${NLAY}.0))].x;
    float tc=max(0.0,a-D), W=${(FW/2).toFixed(2)}*sz*(0.88+0.24*fract(vr*7.3))*(1.0+0.32*af), H=${FH.toFixed(1)}*sz*(1.0+0.20*af)*mix(0.62,1.0,smoothstep(0.0,0.10,a));   /* (the jet stands at full height within a tenth of a second) */
    p+=rh*(position.x*W+position.y*H*(fract(vr*13.7)-0.5)*0.12)+uWind*(position.y*H*0.035+(tc+af)*(0.55+0.35*af));   /* (each burst leans a little its own way) */ p.y+=position.y*H+(0.55*tc+af*(1.05-0.10*af))*sz; vU.x=position.x*sign(L.w); }
  else if(k<1.5){ /* the glow in the air round a jet */ vec4 J=uJ[int(aB.w+0.5)]; float lv=J.x; p.y+=aB.y*(0.30+0.25*lv); p+=(R*position.x+U*(position.y*2.0-1.0))*aB.x*(0.65+0.35*lv); off=lv<0.01; vC.x=lv; }
  else if(k<2.5){ /* the light of a jet on the dirt */ vec4 J=uJ[int(aB.w+0.5)]; float lv=J.x; p.y+=0.07; p.x+=position.x*aB.x; p.z+=(position.y*2.0-1.0)*aB.x; off=lv<0.01; vC.x=lv; }
  else if(k<3.5){ /* the steel box the jet comes out of */ p+=rh*(position.x*aB.x); p.y+=position.y*aB.y; off=uBox<0.5; vC.x=uJ[int(aB.w+0.5)].x; }
  else if(k<4.5){ /* a spark of a fountain: thrown up, it falls in an arc, cooling; G = (start, how long, height, on) */
    vec4 G=uG[int(aB.w+0.5)]; float per=0.95+0.55*h1(s), ph=h1(s*3.1), q=(uT-G.x)/per+ph, c=floor(q), t=(q-c)*per, born=G.x+(c-ph)*per; off=G.w<0.5||born<G.x||born>G.x+G.y||uT<G.x;
    float a2=h1(s*7.7+c)*6.283, cn=0.10+0.16*h1(s*5.3+c*1.7), v0=G.z*(0.80+0.35*h1(s*9.1+c*2.3)); vec3 vel=vec3(cos(a2)*cn*v0,v0-9.81*t,sin(a2)*cn*v0)*exp(-0.35*t);
    p+=vec3(cos(a2)*cn*v0*t,v0*t-4.9*t*t,sin(a2)*cn*v0*t)*(1.0-0.17*t); vec3 e=normalize((viewMatrix*vec4(vel,0.0)).xyz+vec3(0.0001)); vec3 al=R*e.x+U*e.y, ac=R*(-e.y)+U*e.x;
    float z=clamp(t/per,0.0,1.0), L=clamp(length(vel)*0.020,0.04,0.24); p+=al*((position.y-0.5)*L)+ac*(position.x*aB.x*0.8);   /* (a streak as long as a sixtieth of a second of its flight) */ vU.z=1.0-z; off=off||p.y<aA.y-0.3;
    if(aB.x<0.001){ off=G.w<0.5||uT<G.x||uT>G.x+G.y; p=aA.xyz+(R*position.x+U*(position.y*2.0-1.0))*(0.30+0.05*sin(uT*41.0+s))+vec3(0.0,0.18,0.0); vC.w=1.0; vU.z=1.0; } }   /* (the first of each fountain: the white glare where it pours out) */
  else if(k<5.5){ /* a phone's flash in the stands */ float q=uT*1.9+h1(s)*31.0, c=floor(q), t=q-c; float on=step(1.0-0.30*uFl,h1(s*3.7+c*1.3))*(1.0-smoothstep(0.0,0.16,t)); off=on<0.02; p+=(R*position.x+U*(position.y*2.0-1.0))*aB.x*(0.7+0.6*on); vU.z=on; }
  else { /* a puff of coloured smoke from a flare at the fence: P = (lit at, burns for, size, which colour) */
    vec4 P=uP[int(aB.w+0.5)]; float per=${(NPUFF*PUFF_DT).toFixed(2)}, ph=aB.x/${NPUFF}.0, q=(uT-P.x)/per-ph, c=floor(q), a=(q-c)*per, born=P.x+(c+ph)*per; off=P.y<=0.0||uT<P.x||born<P.x||born>P.x+P.y;
    float r1=h1(s+c*7.1), r2=h1(s*1.7+c*3.3), up=(0.55+0.35*r1)*a/(1.0+0.16*a)+0.35*a*a/(6.0+a), sz=P.z*(0.10+0.46*a/(1.0+0.30*a))*(0.8+0.4*r2);   /* (out of the flare a hand's width, after six seconds a cloud of three to four metres) */
    p+=uWind*a*(0.70+0.3*r2)*min(1.0,0.35+a*0.4)+vec3((r1-0.5)*0.35*a/(1.0+a),up+sz*0.30,(r2-0.5)*0.35*a/(1.0+a)); p+=(R*position.x+U*(position.y*2.0-1.0))*sz; vC=vec4(a,P.w,r1,sz); vU.z=s+c*0.37;
    if(aB.x<0.5){ off=P.y<=0.0||uT<P.x||uT>P.x+P.y; float fl=0.72+0.28*sin(uT*37.0+s*5.0)*sin(uT*23.0+s); p=aA.xyz+(R*position.x+U*(position.y*2.0-1.0))*0.14*fl+vec3(0.0,0.05,0.0); vC=vec4(-1.0,P.w,fl,0.14); }   /* (the first of each plume is the flare itself, burning in a hand at the fence) */
  }
  if(off) p=vec3(0.0,-900.0,0.0); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }`,
    fragmentShader:`uniform sampler2D uF; uniform sampler2D uN; uniform sampler2D uS; uniform vec3 uSL; uniform vec3 uAL; uniform vec3 uSun; uniform float uT; uniform float uHdr; uniform vec3 uAmb; uniform vec3 uSunC; uniform vec3 uPC[${NPL}]; uniform vec4 uJ[${NJ}]; varying vec3 vU; varying vec4 vF; varying float vK; varying vec4 vC; varying float vL;
#include <common>
${RAMP}
vec2 tile(float k,float u,float v){ float kk=floor(k+0.5), r=floor((kk+0.5)/8.0), c=kk-r*8.0; return vec2((c+clamp(u,0.004,0.996))/8.0,1.0-(r+1.0-clamp(v,0.003,0.997))/6.0); }   /* (k comes interpolated: 7.9999995 must still be picture 8, never column 8 of row 0: rounded first, then split) */
void main(){ vec3 col=vec3(0.0); float f=0.0, a=0.0;
  if(vK<0.5){ float u=vU.x*0.5+0.5, v=vU.y, af=vF.w, tc=max(0.0,vC.z-vC.w), kc=clamp(tc/1.1,0.0,1.0);
    vec2 nz=texture2D(uN,vec2(u*0.55+vU.z,v*0.45-uT*0.06)).rg-0.5; if(tc>0.0){ float k=min(1.0,tc*0.7); u+=nz.x*0.07*k; v+=nz.y*0.05*k; }   /* (the drifting cloud is never one still picture) */
    vec3 d=mix(texture2D(uF,tile(vF.x,u,v)).rgb,texture2D(uF,tile(vF.y,u,v)).rgb,vF.z);
    /* the valve shut: the column lets go of the nozzle and the cloud lifts off, the fire first; the cloud loses its straight sides, turns from soot to smoke lit by the lamps, and thins */
    float cut=0.50*smoothstep(0.0,0.45,tc)+0.22*tc/(tc+1.2), lift=smoothstep(cut-0.10,cut+0.14,v+nz.y*0.10), liftE=smoothstep(cut*1.25-0.06,cut*1.25+0.10,v+nz.y*0.08), side=mix(1.0,smoothstep(0.0,0.34,u)*smoothstep(1.0,0.66,u),kc*0.9);
    float dome=1.0-smoothstep(0.80,1.04,length(vec2((u-0.5)/0.48,max(0.0,v-0.45)/0.47))+nz.x*0.14);   /* (a round, ragged top: never the flat roof and the walls of the simulation's box) */
    float e0=pow(d.r,2.2)*2.2, e=(e0*0.55+e0*e0*e0*0.16)*exp(-af*4.0)*exp(-tc*3.2)*liftE*dome, A=d.g*exp(-af*1.35)*(1.0-0.30*kc)*lift*side*dome*(1.0-smoothstep(0.92,1.0,v))*smoothstep(0.0,0.03,u)*(1.0-smoothstep(0.97,1.0,u));   /* (the body a deep orange, the core white-yellow; out within a few tenths once the valve shuts) */
    if(tc>0.0){ float br=texture2D(uN,vec2(u*0.9+vU.z*1.7,v*0.8-uT*0.12)).b, ero=smoothstep(0.10,1.5,tc+af*0.8); A*=smoothstep(ero*0.85-0.14,ero*0.85+0.14,br)*(1.0-0.40*kc)*(1.0-0.70*vL*kc); }   /* (and an old cloud gives way when the jet fires again) */   /* (once the valve shuts the cloud frays into rags and thins: never a smooth grey box) */
    vec3 c=ramp(d.b)*e*uHdr, soot=mix(vec3(0.030,0.026,0.024),(uAmb*1.35+uSunC*0.05)*(0.70+0.55*smoothstep(0.35,0.95,v)),kc*0.8);   /* (soot: near black; the smoke after it lit from above by the lamps) */
    soot+=vec3(0.36,0.14,0.035)*vL*(0.20+0.45*(1.0-v))*kc;   /* (an old cloud is lit by the jet's new fire under it) */
    col=c+soot*A; a=A; f=max(A,max(c.r,c.g)*4.0); }
  else if(vK<1.5){ float r=length(vec2(vU.x,vU.y*2.0-1.0)); f=pow(max(0.0,1.0-r),2.2)*0.30*vC.x; col=vec3(1.0,0.42,0.10); a=0.0; }
  else if(vK<2.5){ float r=length(vec2(vU.x,vU.y*2.0-1.0)); f=pow(max(0.0,1.0-r),2.0)*0.58*vC.x*(0.90+0.10*sin(uT*23.0+vU.z*9.0)); col=vec3(1.0,0.43,0.11); a=0.0; }
  else if(vK<3.5){ f=1.0; a=1.0; float e=step(0.86,vU.y), sd=smoothstep(-1.0,1.0,vU.x); col=mix(vec3(0.016,0.017,0.020),vec3(0.055,0.057,0.064),e)*(0.75+0.5*sd)+vec3(0.22,0.08,0.015)*vC.x*(0.35+0.65*e); }
  else if(vK<4.5){ if(vC.w>0.5){ float r=length(vec2(vU.x,vU.y*2.0-1.0)); f=pow(max(0.0,1.0-r),2.6); col=mix(vec3(1.0,0.50,0.14),vec3(1.0,0.86,0.60),pow(max(0.0,1.0-r*2.2),2.0))*1.7; a=f*0.10; }
    else { float ht=vU.z*vU.z; f=(1.0-abs(vU.x))*smoothstep(0.0,0.30,vU.y)*(0.08+0.92*ht); col=mix(vec3(0.95,0.30,0.05),vec3(1.0,0.78,0.42),ht)*(0.9+1.5*ht); a=f*0.30; } }   /* (golden going up, a dim orange ember coming down) */   /* (golden sparks, never white rain) */
  else if(vK<5.5){ float r=length(vec2(vU.x,vU.y*2.0-1.0)), st=max(0.0,1.0-abs(vU.x*(vU.y*2.0-1.0))*26.0)*max(0.0,1.0-r); f=clamp(pow(max(0.0,1.0-r),3.0)*1.6+st*0.55,0.0,1.0)*vU.z; col=vec3(1.0,0.97,0.92)*1.8; a=f*0.4; }
  else if(vC.x<-0.5){ float r=length(vec2(vU.x,vU.y*2.0-1.0)); f=pow(max(0.0,1.0-r),2.2); vec3 tc=uPC[int(vC.y+0.5)]; col=mix(tc*1.6+vec3(0.35,0.10,0.05),vec3(1.0,0.92,0.85),pow(max(0.0,1.0-r*1.6),2.0))*(2.2+1.4*vC.z)*f; a=f*0.25; }   /* (the flare: white hot in the middle, its own colour round it) */
  else { /* a puff of the flare's smoke: its own lumpy shape, turned; lit by the sun on one side, the sky in its shade, the sun through its thin edges when it is behind; the dye pales as it spreads */
    vec2 q=vec2(vU.x,vU.y*2.0-1.0); float age=vC.x, an=vC.z*6.283+age*0.35*(vC.z-0.5), cs=cos(an), sn=sin(an); vec2 r=vec2(q.x*cs-q.y*sn,q.x*sn+q.y*cs);
    float vq=floor(fract(vU.z*3.1)*4.0); vec4 tx=texture2D(uS,vec2(mod(vq,2.0),floor(vq*0.5))*0.5+clamp(r*0.5+0.5,0.01,0.99)*0.5);
    vec3 nl=tx.rgb*2.0-1.0; nl.xy=vec2(nl.x*cs+nl.y*sn,-nl.x*sn+nl.y*cs);
    vec3 RR=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), UU=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]), FF=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]), N=normalize(RR*nl.x+UU*nl.y+FF*nl.z), L=normalize(uSun);
    float th=tx.a, A=th*0.46*(1.0-smoothstep(${(NPUFF*PUFF_DT*0.45).toFixed(2)},${(NPUFF*PUFF_DT).toFixed(2)},age))*smoothstep(0.0,0.30,age)*(1.0-0.35*smoothstep(1.0,5.0,age)), wrp=0.5+0.5*dot(N,L), dif=wrp*wrp, back=pow(max(dot(L,-FF),0.0),3.0)*(0.10+0.45*(1.0-th)*(1.0-th));   /* (the sun behind it: the thin wisps glow, the thick middle stays dark) */
    vec3 tc=uPC[int(vC.y+0.5)], lu=vec3(dot(tc,vec3(0.30,0.59,0.11))), gry=lu*0.80+vec3(0.05), dye=mix(mix(tc,lu,0.32),gry,0.45*smoothstep(1.5,7.0,age))*0.72;   /* (dye in smoke: paler than the paint) */
    float self=mix(1.0,0.38,th*th)*(0.55+0.45*vU.y)*(0.72+0.28*smoothstep(0.0,2.5,age));   /* (thick, low in each billow and young near the flare: in its own shade) */
    col=dye*(uAL*(0.70+0.30*N.y)+uSL*dif*0.85*self+uSL*back)*A; a=A; f=A; }
  if(f<0.004) discard;
  gl_FragColor=vec4(col,1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
  gl_FragColor=vec4(vK<0.5||vK>5.5?gl_FragColor.rgb:gl_FragColor.rgb*f,a); }`});
  m.defines={RAMPED:1};
  const me=new THREE.Mesh(g,m); me.name="mx-finish-fire"; me.frustumCulled=false; me.matrixAutoUpdate=false; me.renderOrder=6; me.visible=false; return {me,U,A,B,n,g,ATL}; }

/* ================ THE PAPER MESH: a strip is two quads along its length (it curls); per strip: where it is shot from (P), how (V: velocity, drag time), where and when it lands (L), what it is (S: width, length, gold or silver, seed),
   how it turns (Q: axis, spin) ================ */
function paperMesh(n){
  const g=new THREE.InstancedBufferGeometry(), pos=[], idx=[]; for(let i=0;i<3;i++) for(const x of [-1,1]) pos.push(x,i/2,0); for(let i=0;i<2;i++){ const b=i*2; idx.push(b,b+1,b+3,b,b+3,b+2); }
  g.setAttribute("position",new THREE.BufferAttribute(new Float32Array(pos),3)); g.setIndex(idx);
  const at=nm=>{ const a=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4); g.setAttribute(nm,a); return a; }, P=at("aP"), V=at("aV"), L=at("aL"), S=at("aS"), Q=at("aQ"); g.instanceCount=0;
  const U={uT:{value:0},uGL:{value:[0,0,0,0].map(()=>new THREE.Vector4(-1e4,0,0,0))},uWind:{value:new THREE.Vector3()},uSun:{value:new THREE.Vector3(0,1,0)},uSunC:{value:new THREE.Vector3(1,1,1)},uAmb:{value:new THREE.Vector3(0.2,0.2,0.22)},uFire:{value:0}};
  const m=new THREE.ShaderMaterial({uniforms:U,side:THREE.DoubleSide,fog:false,
    vertexShader:`attribute vec4 aP; attribute vec4 aV; attribute vec4 aL; attribute vec4 aS; attribute vec4 aQ; uniform float uT; uniform vec4 uGL[4]; uniform vec3 uWind; varying vec3 vN; varying vec3 vW; varying vec4 vS; varying float vOn;
mat3 rot(vec3 a,float t){ float c=cos(t), s=sin(t), C=1.0-c; return mat3(c+a.x*a.x*C, a.y*a.x*C+a.z*s, a.z*a.x*C-a.y*s,  a.x*a.y*C-a.z*s, c+a.y*a.y*C, a.z*a.y*C+a.x*s,  a.x*a.z*C+a.y*s, a.y*a.z*C-a.x*s, c+a.z*a.z*C); }
void main(){ float t=uT-uGL[int(aP.w+0.5)].x, w=aS.x, l=aS.y, sd=aS.w; vOn=1.0; vS=aS;
  vec3 x=position.x*w*0.5*vec3(1.0,0.0,0.0); float s=position.y, cu=(0.35+0.9*fract(sd*7.3))*(fract(sd*3.1)<0.5?-1.0:1.0); vec3 n0=vec3(0.0,0.0,1.0), q;
  float bend=cu*(s-0.5)*(t<aL.w?(1.0+0.6*sin(t*(3.0+2.0*fract(sd*5.7))+sd*9.0)):0.45);                /* the strip curls along its length, more while it flies */
  vec3 b=vec3(0.0,sin(bend)*l*0.5,(1.0-cos(bend))*l*0.5*sign(cu))*(1.0/max(0.2,abs(cu)))*min(1.0,abs(cu)); vec3 nb=vec3(0.0,-sin(bend),cos(bend));
  vec3 loc=x+vec3(0.0,(s-0.5)*l,0.0)+(b-vec3(0.0,(s-0.5)*l,0.0))*0.85*step(0.01,abs(cu)), nl=normalize(mix(n0,nb,0.85));
  if(t<0.0){ gl_Position=vec4(0.0,0.0,-2.0,1.0); vOn=0.0; return; }
  if(t<aL.w){ /* in the air: drag to its own fall speed, the wind, a flutter; it turns about its own axis */
    float e=exp(-t/aV.w), vt=aQ.w; vec3 vinf=vec3(uWind.x,-vt,uWind.z); vec3 pp=aP.xyz+vinf*t+(aV.xyz-vinf)*aV.w*(1.0-e);
    float fl=(1.0-e)*(0.18+0.22*fract(sd*11.0)); pp.x+=sin(t*(2.1+fract(sd*13.0))+sd*5.0)*fl; pp.z+=cos(t*(1.7+fract(sd*17.0))+sd*3.0)*fl;
    mat3 M=rot(normalize(aQ.xyz),t*(5.0+7.0*fract(sd*19.0))*(0.35+0.65*e+0.35)+sd*6.283); q=pp+M*loc; vN=M*nl; }
  else { /* down: flat on the dirt where it fell, a little curl left */ float yw=sd*6.283*7.0; mat3 M=mat3(cos(yw),0.0,-sin(yw), 0.0,1.0,0.0, sin(yw),0.0,cos(yw))*mat3(1.0,0.0,0.0, 0.0,0.0,1.0, 0.0,-1.0,0.0);
    vec3 lp=loc; lp.z=abs(lp.z)*0.5; q=aL.xyz+vec3(0.0,0.012,0.0)+M*lp; vN=M*nl; vOn=0.55; }
  vW=q; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.0); }`,
    fragmentShader:`uniform vec3 uSun; uniform vec3 uSunC; uniform vec3 uAmb; uniform float uFire; varying vec3 vN; varying vec3 vW; varying vec4 vS; varying float vOn;
#include <common>
void main(){ if(vOn<=0.0) discard; vec3 V=normalize(cameraPosition-vW), N=normalize(vN); if(dot(N,V)<0.0) N=-N; float gold=step(vS.z,0.5), hue=fract(vS.z*2.0);
  vec3 base=gold>0.5?mix(vec3(0.95,0.66,0.22),vec3(1.0,0.80,0.40),hue):mix(vec3(0.72,0.74,0.78),vec3(0.92,0.93,0.96),hue);
  vec3 L=normalize(uSun), H=normalize(L+V), H2=normalize(normalize(vec3(-V.x,0.85,-V.z))+V); float nl=max(dot(N,L),0.0), sp=pow(max(dot(N,H),0.0),60.0)*9.0+pow(max(dot(N,H2),0.0),40.0)*3.0, fr=pow(1.0-max(dot(N,V),0.0),3.0);
  vec3 col=base*(uAmb*0.55+uSunC*nl*0.45)*0.60+base*uSunC*sp*(vOn>0.9?1.0:0.55)+base*fr*0.25*uAmb+vec3(1.0,0.45,0.12)*base*uFire*0.8;   /* (foil: dark but where it catches a lamp) */
  if(vOn<0.9) col*=0.85;   /* (lying in the dirt: a little dulled) */
  gl_FragColor=vec4(col,1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
  const me=new THREE.Mesh(g,m); me.name="mx-finish-paper"; me.frustumCulled=true; me.matrixAutoUpdate=false; me.renderOrder=5; me.visible=false; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),40); return {me,U,P,V,L,S,Q,g,n}; }

/* ================ the air horns outdoors: three horns of the people at the fence, a little out of tune with one another (Web Audio, no file) ================ */
let HORN=false;
function horns(){ const S=GL.Sound; if(!S||!S.addSfx||HORN) return !!HORN; HORN=true;
  try{ S.addSfx("mxHorn",function(t,out,C){ [[0,392,1.15],[0.35,466,0.9],[0.62,349,1.35],[1.4,415,0.7]].forEach(function(h){ const o=C.createOscillator(), o2=C.createOscillator(), lp=C.createBiquadFilter(), gn=C.createGain(), t0=t+h[0], t1=t0+h[2];
    o.type="sawtooth"; o2.type="square"; o.frequency.setValueAtTime(h[1]*0.97,t0); o.frequency.linearRampToValueAtTime(h[1],t0+0.08); o2.frequency.value=h[1]*1.005; lp.type="lowpass"; lp.frequency.value=2400; lp.Q.value=2.2;
    gn.gain.setValueAtTime(0.0001,t0); gn.gain.exponentialRampToValueAtTime(0.10,t0+0.05); gn.gain.setValueAtTime(0.10,t1-0.08); gn.gain.exponentialRampToValueAtTime(0.0001,t1);
    o.connect(lp); o2.connect(lp); lp.connect(gn); gn.connect(out); o.start(t0); o2.start(t0); o.stop(t1+0.02); o2.stop(t1+0.02); }); },{pri:3}); }catch(e){} return true; }

export function createFinFx(o){
  const V=o.view, Co=()=>GL.MXWar.Course, lo=()=>!!(V.opts&&V.opts.lo);
  let FM=null, PM=null, placed=null, P=null, jets=[], legs=null, lights=null, cannons=[], gerbs=[], plumes=[], prime=0, horned=false, PL0=-1, GY=null;
  const JGN=NLAY+3, JG=new Float32Array(NJ*JGN*8), jo=new Int8Array(NJ), jd=new Float32Array(NJ), camAt=new Float32Array(3);   /* (the jets' instances as placed, their order, the lens where they were last ordered) */
  function orderJets(cam){
    for(let j=0;j<NJ;j++){ const q=jets[j]; jd[j]=q&&q.ok?(q.x-cam.x)*(q.x-cam.x)+(q.z-cam.z)*(q.z-cam.z):0; jo[j]=j; }
    for(let i=1;i<NJ;i++){ const v=jo[i]; let k=i-1; while(k>=0&&jd[jo[k]]<jd[v]){ jo[k+1]=jo[k]; k--; } jo[k+1]=v; }   /* (farthest first) */
    const A=FM.A.array, B=FM.B.array, n=JGN*4, o2=NJ*JGN*4; for(let g=0;g<NJ;g++){ const j=jo[g]; A.set(JG.subarray(j*n,j*n+n),g*n); B.set(JG.subarray(o2+j*n,o2+j*n+n),g*n); }
    FM.A.needsUpdate=true; FM.B.needsUpdate=true; camAt[0]=cam.x; camAt[1]=cam.y; camAt[2]=cam.z; }
  const tB={}, ENV={sun:0,hemi:0,fog:-1,sky:-1};
  /* ---------------- once a world: the jets (from r3d-finish.js), the phones in the stands, the arch's feet ---------------- */
  function place(J,bulbs,w){
    if(!FM){ FM=fireMesh(lo()); o.scene.add(FM.me); }
    if(!PM){ PM=paperMesh(lo()?620:1460); o.scene.add(PM.me); }
    if(!lights&&!lo()&&o.scene){ lights=[0,1].map(()=>{ const L=new THREE.PointLight(0xff8a3a,0,22,2); L.name="mx-fire-light"; o.scene.add(L); return L; }); }   /* (the better screens: two lights, dark until the jets burn) */
    placed=w; jets=J.slice(0,NJ); const A=FM.A.array, B=FM.B.array; let k=0; const add=(x,y,z,kind,b0,b1,s,sl)=>{ A[k*4]=x; A[k*4+1]=y; A[k*4+2]=z; A[k*4+3]=kind; B[k*4]=b0; B[k*4+1]=b1; B[k*4+2]=s; B[k*4+3]=sl; k++; };
    for(let j=0;j<NJ;j++){ const q=jets[j]||{x:0,y:-950,z:0,ok:false}, gone=q.ok?0:-950;   /* (each jet a group: its light on the dirt, its box, its three flames, its glow; orderJets() draws the groups far to near) */
      add(q.x,q.y+0.10+gone,q.z,2,7.5,0,0.31*j,j); add(q.x,q.y-0.12+gone,q.z,3,0.27,0.46,0,j); for(let l=0;l<NLAY;l++) add(q.x,q.y+0.30+gone,q.z,0,0,0,0.13+j*0.271+l*0.61,j*NLAY+l); add(q.x,q.y+0.4+gone,q.z,1,4.2,3.0,0,j); }
    JG.set(A.subarray(0,NJ*JGN*4),0); JG.set(B.subarray(0,NJ*JGN*4),NJ*JGN*4); camAt[0]=1e9;
    /* the arch's feet: where the cannons and the fountains stand (r3d-world.js finishBuild: legs at lat -side*(hw+2.3) and side*(hw+3.5), the line at s = 0) */
    const C=V.C, K=Co(), f=K.frame(C,0,tB), side=w.fin&&w.fin.side||C.finSide||-1, c=Math.cos(f.th), s=Math.sin(f.th), at=(a,l)=>({x:f.x+c*a-s*l,z:f.z+s*a+c*l});
    const gy=(x,z)=>{ let y=-1e9; try{ y=Math.max(o.cams.dirtTop?o.cams.dirtTop(x,z):-1e9,w.ctx&&w.ctx.hf?w.ctx.hf(x,z):-1e9,C.kind==="stadium"?-0.16:-1e9); }catch(e){} return y>-1e8?y:(f.y||0); };
    const L0=-side*(f.hw+2.3), L1=side*(f.hw+3.5); legs=[L0,L1].map(l=>{ const p=at(0,l); return {x:p.x,z:p.z,y:gy(p.x,p.z),l}; });
    cannons=[L0,L1].map(l=>{ const p=at(0.8,l-Math.sign(l)*0.4); return {x:p.x,z:p.z,y:gy(p.x,p.z)+0.9,l}; });
    gerbs=[[-1.2,L0],[-1.2,L1],[1.6,L0],[1.6,L1]].map(q=>{ const p=at(q[0],q[1]-Math.sign(q[1])*0.35); return {x:p.x,z:p.z,y:gy(p.x,p.z)+0.35}; });
    for(let g=0;g<NG;g++){ const q=gerbs[g]; for(let i=0;i<NSP;i++) add(q.x,q.y,q.z,4,i===0?0:0.016+0.012*((i*7)%5)/5,0,1+g*17.3+i*1.37,g);
      let bj=-1, bd=1e9; for(let j=0;j<NJ;j++){ const u=jets[j]; if(!u||!u.ok) continue; const d=Math.hypot(u.x-q.x,u.z-q.z); if(d<bd){ bd=d; bj=j; } } q.j=bd<6?bj:-1; }   /* (the jet whose light on the dirt the fountain shares) */
    const n0=k; for(let i=0;i<bulbs.length&&k<n0+NFL;i++){ const b=bulbs[i]; add(b.x,b.y,b.z,5,b.s,1,b.r,0); } while(k<n0+NFL) add(0,-950,0,5,0,0,0,0);
    /* the flares outdoors: at the fence beside the line, on the side away from the flagger, and one across (r3d-out-fence.js stands about 3 to 5 m out from the lane) */
    plumes=[[2.5,side*(f.hw+4.2)],[-6.0,-side*(f.hw+4.6)],[9.0,-side*(f.hw+4.4)]].map(q=>{ const p=at(q[0],q[1]); return {x:p.x,z:p.z,y:gy(p.x,p.z)+0.6}; });   /* (where they wait: sidePlumes() puts them on the far fence once the finish camera stands) */
    PL0=k; GY=gy; for(let q=0;q<NPL;q++){ const pl=plumes[q]; for(let i=0;i<NPUFF;i++) add(pl.x,pl.y,pl.z,6,i,0,q*13.7+i*0.731,q); }
    for(;k<FM.n;k++) A[k*4+1]=-950;
    FM.A.needsUpdate=FM.B.needsUpdate=true; FM.g.boundingSphere.center.set(f.x,(f.y||0)+3,f.z); FM.g.boundingSphere.radius=60; FM.me.frustumCulled=true;
    PM.g.boundingSphere.center.set(f.x,(f.y||0)+4,f.z); PM.g.boundingSphere.radius=34; PM.g.instanceCount=0; PM.me.visible=false; P=null; prime=2;
    /* the light of the venue for the smoke and the paper: the brightest of the scene's own lamps (read, never changed) */
    ENV.sun=0; ENV.hemi=0; ENV.fog=-1; ENV.sky=-1;
    try{ const F=o.scene.fog, B=o.scene.background; if(F&&F.color) ENV.fog=F.color.r*0.3+F.color.g*0.59+F.color.b*0.11; if(B&&B.isColor) ENV.sky=B.r*0.3+B.g*0.59+B.b*0.11; }catch(e){}
    try{ let best=null; o.scene.traverse(x=>{ if(x.isDirectionalLight&&x.visible&&(!best||x.intensity>best.intensity)) best=x; }); if(best){ ENV.sun=+best.intensity.toFixed(2); ENV.sunC=best.color.getHexString(); } if(best){ const d=best.position.clone().normalize(); FM.U.uSun.value.copy(d); PM.U.uSun.value.copy(d); const c=best.color; FM.U.uSunC.value.set(c.r,c.g,c.b).multiplyScalar(0.9); PM.U.uSunC.value.set(c.r,c.g,c.b).multiplyScalar(Math.min(2.5,0.35*best.intensity)); FM.U.uSL.value.set(c.r,c.g,c.b).multiplyScalar(best.intensity/PI); }
      let h=null; o.scene.traverse(x=>{ if(x.isHemisphereLight&&!h) h=x; }); if(h){ ENV.hemi=+h.intensity.toFixed(2); ENV.hemiC=h.color.getHexString(); const c=h.color, gc=h.groundColor, k2=Math.min(1.2,0.32*h.intensity); FM.U.uAL.value.set(c.r*0.7+gc.r*0.3,c.g*0.7+gc.g*0.3,c.b*0.7+gc.b*0.3).multiplyScalar(h.intensity/PI); FM.U.uAmb.value.set((c.r+gc.r)*0.5*k2,(c.g+gc.g)*0.5*k2,(c.b+gc.b)*0.5*k2); PM.U.uAmb.value.copy(FM.U.uAmb.value); } }catch(e){} }

  /* ---------------- once a finish: what happens (seeded by the race) ---------------- */
  const KIND_SMALL={heat:1,semi:1,qual:1,lcq:1,lcq2:1,dash:1};
  function plan(p){
    const C=V.C, R=rngf(p.seed>>>0||1), year=p.year||2025, outdoor=C.kind!=="stadium"&&C.kind!=="hybrid", night=!outdoor||ENV.hemi>0&&ENV.hemi<1.0, small=!!KIND_SMALL[p.kind];   /* (the day: the venue's sky light, read from the scene: 2.2 outdoors in the day, 0.5 under a roof) */
    const fire=!small&&year>=1990&&(!outdoor||night), paper=!small&&year>=1998&&(!outdoor||night||!!p.title), smoke=!small&&outdoor&&!night&&year>=1985, big=!!p.title;
    P={fire,paper,smoke,big,small,year,outdoor,bursts:[],gl:[],gerb:[],plume:[],home:0,lastH:[-9,-9],t:0,seed:p.seed,horn:outdoor&&!small&&year>=1975,cols:p.cols||[],sided:false,pick:[]};
    { const RW=rngf((p.seed^0x51ed)>>>0||1), wa=RW()*TAU, wv=outdoor?0.8+RW()*1.4:0.15+RW()*0.25; P.wind=[Math.cos(wa)*wv,0,Math.sin(wa)*wv]; FM.U.uWind.value.set(P.wind[0],0,P.wind[2]); }
    if(fire){ /* the winner's: the pair before the line as he passes it, the pair at the line as he crosses; a title race a third and a fourth */
      const ok=j=>jets[j]&&jets[j].ok, burst=(j,t0,D)=>{ if(!ok(j)) return; P.bursts.push({j,t0:t0+(R()-0.5)*0.16,D:clamp(D+(R()-0.5)*0.22,0.6,1.2),s:0.62+R()*0.30,fl:(R()<0.5?-1:1)*(1+R()*0.99)}); };
      const back=-2.05-R()*0.25, front=-0.40-R()*0.15, Df=1.0+R()*0.2; burst(2,back,0.7); burst(3,back+0.08+R()*0.1,0.7); burst(0,front,Df); burst(1,front+0.05+R()*0.12,Df-0.1+R()*0.2);   /* (the pair at the line burns while he is at it and past it) */
      const bb=front+0.15+R()*0.2; burst(2,bb,0.8); burst(3,bb+0.06+R()*0.12,0.75);   /* (the far pair again as he crosses: fire in depth behind him) */
      if(big){ const t2=front+Df+0.55+R()*0.3; burst(0,t2,0.65); burst(1,t2+0.05,0.65); burst(2,t2+0.25,0.8); burst(3,t2+0.3,0.8); burst(0,t2+1.9,1.0); burst(1,t2+1.95,1.0); }
      else if(R()<0.6){ const t2=front+Df+0.9+R()*0.5; burst(2,t2,0.6); burst(3,t2+0.06,0.6); } }
    if(paper){ P.gl.push(-0.25); if(big) P.gl.push(1.9,4.6); else if(R()<0.35) P.gl.push(2.6); }
    if(fire||paper&&!outdoor){ const n=big?NG:2; for(let g=0;g<n;g++) P.gerb.push({g:g,t0:-0.4+(g>1?1.2:0)+R()*0.2,dur:(big?3.4:2.2)+R()*0.6,h:(big?11:8.5)+R()*2}); }
    if(smoke){ const cs=P.cols; for(let q=0;q<NPL;q++){ const c=cs[q===2?1:0]||cs[0]||"#d01818"; const cc=new THREE.Color(c); P.plume.push({q,t0:-1.4-R()*0.6+q*0.35,dur:14+R()*5,sz:1.5+R()*0.5,col:c,c:[cc.r,cc.g,cc.b]}); } }
    if(PM) fill(R); return P; }
  /* the strips: from each cannon a cone up and over the lane; where each one comes down is found now (the ground's height at that place), once */
  function fill(R){
    const C=V.C, w=placed; if(!PM||!w||!P.paper||!P.gl.length){ if(PM){ PM.g.instanceCount=0; PM.me.visible=false; } return; }
    const n=Math.min(PM.n,Math.round((lo()?380:900)*(P.big?1.6:1))), wind=P.wind, K=Co(), f=K.frame(C,0,tB), ux=-Math.sin(f.th), uz=Math.cos(f.th);
    PM.U.uWind.value.set(wind[0],0,wind[2]); const gy=(x,z)=>{ let y=-1e9; try{ y=Math.max(o.cams.dirtTop?o.cams.dirtTop(x,z):-1e9,w.ctx&&w.ctx.hf?w.ctx.hf(x,z):-1e9,C.kind==="stadium"?-0.16:-1e9); }catch(e){} return y>-1e8?y:(f.y||0); };
    const a=k=>PM[k].array;
    for(let i=0;i<n;i++){ const cn=cannons[i%2], grp=Math.floor(i/n*P.gl.length+1e-6), long=R()<0.10, inw=-Math.sign(cn.l), r0=R(), flat=r0<0.28, low=!flat&&r0<0.58, sp=flat?6+R()*4:low?9+R()*6:14+R()*7, el=(flat?28+R()*22:low?56+R()*24:64+R()*22)*PI/180, az=(R()-0.5)*1.4, dx=Math.cos(el)*sp, vy=Math.sin(el)*sp;   /* (a part shot flat at the track: down on the dirt within seconds) */
      const hx=ux*inw*Math.cos(az)+Math.cos(f.th)*Math.sin(az), hz=uz*inw*Math.cos(az)+Math.sin(f.th)*Math.sin(az), tau=0.42+R()*0.30, vt=(flat?1.1:0.75)+R()*0.70, x0=cn.x+(R()-0.5)*0.7, y0=cn.y+R()*0.4, z0=cn.z+(R()-0.5)*0.7;
      const vx=hx*dx, vz=hz*dx, pos=t=>{ const e=Math.exp(-t/tau); return [x0+wind[0]*t+(vx-wind[0])*tau*(1-e), y0-vt*t+(vy+vt)*tau*(1-e), z0+wind[2]*t+(vz-wind[2])*tau*(1-e)]; };
      let tl=1, lo2=0.2, hi=40; for(let it=0;it<30;it++){ const m=(lo2+hi)/2, q=pos(m); if(q[1]>gy(q[0],q[2])+0.01) lo2=m; else hi=m; } tl=hi; const pl=pos(tl), yl=gy(pl[0],pl[2]);
      const ax=R()-0.5, ay=R()-0.5, az2=R()-0.5, al=Math.hypot(ax,ay,az2)||1;
      a("P").set([x0,y0,z0,grp],i*4); a("V").set([vx,vy,vz,tau],i*4); a("L").set([pl[0],yl,pl[2],tl],i*4); a("S").set([long?0.030:0.040+R()*0.020,long?0.20+R()*0.12:0.08+R()*0.06,R(),R()],i*4); a("Q").set([ax/al,ay/al,az2/al,vt],i*4); }
    for(const k of ["P","V","L","S","Q"]) PM[k].needsUpdate=true; PM.g.instanceCount=n;
    for(let q=0;q<4;q++) PM.U.uGL.value[q].set(q<P.gl.length?P.gl[q]:-1e4,0,0,0); }

  /* the flares: in the hands of people at the fence ACROSS the track from the finish camera (never between it and the riders), spread along it so the smoke drifts behind them */
  function sidePlumes(){
    if(PL0<0||!placed) return; const C=V.C, K=Co(), f=K.frame(C,0,tB), c=Math.cos(f.th), s=Math.sin(f.th), cam=V.cam&&V.cam.position, side=placed.fin&&placed.fin.side||C.finSide||-1;
    let cs=side; if(cam){ const l=-(cam.x-f.x)*s+(cam.z-f.z)*c; cs=l>=0?1:-1; } const far=-cs, A=FM.A.array, wv=Math.hypot(P.wind[0],P.wind[2])||1, dr=(P.seed&1)?1:-1;
    const wx0=c*dr-s*far*0.3, wz0=s*dr+c*far*0.3, wn=Math.hypot(wx0,wz0), wx=wx0/wn, wz=wz0/wn; FM.U.uWind.value.set(wx*wv,0,wz*wv);   /* (the smoke's wind along the fence and a little out: it drifts down the line, not over the riders nor into a bank) */
    /* a spot is good when the ground does not rise across the drift (smoke cut by a hillside looks painted on it); three good spots at least 6 m apart, nearest the line first */
    const tries=[3.5,-4.0,9.0,-9.5,14.5,-14.0,19.5,0.0], got=[];
    for(const a of tries){ if(got.length>=NPL) break; const l=far*(f.hw+4.5), x=f.x+c*a-s*l, z=f.z+s*a+c*l, y0=GY?GY(x,z):(f.y||0); let ok=true;
      let why=""; for(const d of [2.0,4.0,6.0]){ const y=GY?GY(x+wx*d,z+wz*d):y0; if(y>y0+1.3){ ok=false; why="bank"; break; } }
      { const y=GY?GY(x-s*far*2.5,z+c*far*2.5):y0; if(y>y0+1.6){ ok=false; why="slope"; } }   /* (nor at the foot of a bank) */
      if(ok&&cam){ const ax=x-cam.x, az=z-cam.z, bx=f.x-cam.x, bz=f.z-cam.z, cn=(ax*bx+az*bz)/((Math.hypot(ax,az)*Math.hypot(bx,bz))||1); if(cn>0.985){ ok=false; why="line"; } }   /* (never right behind the riders at the line, seen from the lens) */
      for(const g of got) if(Math.hypot(g[0]-x,g[2]-z)<6){ ok=false; why="near"; } if(ok) got.push([x,y0,z]); P.pick.push(a+(ok?"":":"+why)); }
    while(got.length<NPL){ const a=-7+got.length*9, l=far*(f.hw+4.5); got.push([f.x+c*a-s*l,GY?GY(f.x+c*a-s*l,f.z+s*a+c*l):(f.y||0),f.z+s*a+c*l]); }
    for(let q=0;q<NPL;q++){ const x=got[q][0], z=got[q][2], y=got[q][1]+2.1; for(let i=0;i<NPUFF;i++){ const k=PL0+q*NPUFF+i; A[k*4]=x; A[k*4+1]=y; A[k*4+2]=z; } }   /* (held up high in a hand, above the wall and the heads) */
    FM.A.needsUpdate=true; }
  /* ---------------- once a frame ---------------- */
  const lev=new Float32Array(NJ), cnt=new Int8Array(NJ);
  const env=(a,D)=>a<0?0:sstep(0,0.12,a)*(1-sstep(D,D+0.38,a));
  function frame(t,dt,home,on,show){
    if(!FM) return;
    if(prime>0||V.mode==="gate"){ if(V.mode!=="gate") prime--; else prime=Math.min(prime,1); FM.me.visible=true; FM.U.uOk.value=0; FM.U.uT.value=-99; for(const q of FM.U.uL.value) q.set(0,-1,1,1); for(const q of FM.U.uJ.value) q.set(0,0,0,0); for(const q of FM.U.uG.value) q.set(0,0,0,0); for(const q of FM.U.uP.value) q.set(0,-1,1,0); FM.U.uFl.value=0; FM.U.uBox.value=0;
      if(PM&&PM.g.instanceCount===0){ PM.me.visible=false; } return; }   /* (at the gate the shaders are made, long before they are needed) */
    const live=!!P&&on&&t>-3.1&&t<26;
    if(!live){ if(FM.me.visible) FM.me.visible=false; lightsOff(); if(PM) PM.me.visible=!!P&&on&&P.paper&&PM.g.instanceCount>0&&t>P.gl[0]; if(PM&&PM.me.visible) PM.U.uT.value=t; return; }
    if(P.smoke&&!P.sided&&t>-2.55){ P.sided=true; sidePlumes(); }
    FM.me.visible=true; FM.U.uOk.value=FM.ATL.ok?1:0; FM.U.uT.value=t; FM.U.uBox.value=P.fire?1:0; FM.U.uFl.value=t>-1.2?1-sstep(6,11,t):0;
    /* the riders behind him: the next two home get a burst of the pair at the line (r3d-finish.js tells who comes when) */
    if(P.fire&&home&&P.home<home.length&&P.home<2){ const h=home[P.home]; if(h[0]<9){ const R=rngf((P.seed^(P.home*7919))>>>0), t0=h[0]-0.10; for(const j of [0,1]) if(jets[j]&&jets[j].ok&&t0-P.lastH[j]>1.3){ P.bursts.push({j,t0:t0+(R()-0.5)*0.1,D:0.6+R()*0.25,s:0.55+R()*0.22,fl:(R()<0.5?-1:1)*(1+R()*0.99)}); P.lastH[j]=t0; } } P.home++; }
    /* the layers: each jet's last three bursts that have begun */
    const L=FM.U.uL.value; for(const q of L) q.set(0,-1,1,1); lev.fill(0); cnt.fill(0);
    const cam=V.cam&&V.cam.position;
    if(cam&&P.fire&&t>-3&&(cam.x-camAt[0])*(cam.x-camAt[0])+(cam.y-camAt[1])*(cam.y-camAt[1])+(cam.z-camAt[2])*(cam.z-camAt[2])>4) orderJets(cam);   /* (a new shot: the near jet's flame over the far jet's box, never the other way) */
    for(let b=P.bursts.length-1;b>=0;b--){ const u=P.bursts[b]; if(u.t0>t) continue; const j=u.j; if(cnt[j]>=NLAY) continue;
      if(!u.ck){ u.ck=1; const q=jets[j]; if(cam&&q&&Math.hypot(cam.x-q.x,cam.y-q.y-3,cam.z-q.z)<7.5) u.off=1; } if(u.off) continue;   /* (no jet fires with the lens beside it: nobody films from there) */ L[j*NLAY+cnt[j]].set(u.t0,u.D,u.s,u.fl); cnt[j]++; const e=env(t-u.t0,u.D)*(0.88+0.12*Math.sin(t*31+j*1.7)); if(e>lev[j]) lev[j]=e; }
    for(const u of P.gerb){ const q=gerbs[u.g], a=t-u.t0; if(!q||q.j<0||a<0||a>u.dur) continue; const e=0.30*sstep(0,0.15,a)*(1-sstep(u.dur-0.4,u.dur,a))*(0.85+0.15*Math.sin(t*37+u.g)); if(e>lev[q.j]) lev[q.j]=e; }   /* (a fountain lights the dirt round it too) */
    const JJ=FM.U.uJ.value; for(let j=0;j<NJ;j++) JJ[j].set(lev[j],0,0,0);
    const G=FM.U.uG.value; for(const q of G) q.set(0,0,0,0); for(const u of P.gerb) G[u.g].set(u.t0,u.dur,u.h,1);
    const PL=FM.U.uP.value; for(const q of PL) q.set(0,-1,1,0); for(const u of P.plume){ PL[u.q].set(u.t0,u.dur,u.sz,u.q); FM.U.uPC.value[u.q].set(u.c[0],u.c[1],u.c[2]); }
    if(P.horn&&!horned&&t>0.15&&t<1.5&&dt>0){ horned=true; if(horns()) try{ const S=GL.Sound, st=S&&S.state||{}; if(S&&S.sfx&&!st.sm) S.sfx("mxHorn"); }catch(e){} }
    if(PM){ PM.me.visible=P.paper&&PM.g.instanceCount>0&&t>P.gl[0]; PM.U.uT.value=t; PM.U.uFire.value=Math.max(lev[0],lev[1])*0.8; }
    if(lights){ for(let i=0;i<2;i++){ const q=jets[i], Lt=lights[i]; if(!q||!q.ok){ Lt.intensity=0; continue; } Lt.position.set(q.x,q.y+1.8,q.z); Lt.intensity=lev[i]*160; } } }
  function lightsOff(){ if(lights) for(const L of lights) if(L.intensity!==0) L.intensity=0; }
  function hide(){ if(FM) FM.me.visible=false; if(PM){ PM.me.visible=false; PM.g.instanceCount=0; } lightsOff(); P=null; horned=false; }
  return {place,plan,frame,hide,get plan0(){ return P; },lev:j=>lev[j]||0,
    info:()=>({ok:!!(FM&&FM.ATL.ok),bad:!!(FM&&FM.ATL.bad),plan:P?{fire:P.fire,paper:P.paper,smoke:P.smoke,big:P.big,small:P.small,bursts:P.bursts.length,gl:P.gl.slice(),gerb:P.gerb.length,plume:P.plume.length,pick:P.pick.join(" ")}:null,paper:PM?PM.g.instanceCount:0,vis:FM?FM.me.visible:false,lights:!!lights,env:ENV})};
}
