/* MOTOCROSS WAR 3D - THE FINISH LINE (number 12 of the CEO's list of 27, brief 83; the CEO, 2026-12-23: "The camera should show the riders crossing the checkered flag with the fire coming out and the crowd up.
   The first place rider should do a trick and the camera should show an action shot"). VIEW ONLY: the order, the times and the results are the model's; everything here happens to the picture, on the race clock.
   WHAT HAPPENS (seconds from the winner's flag; the view knows the winner and his time about 4 s before the line, tm.flag / tm.win):
     -2.6  THE CROSSING SHOT: a low lens beyond the line looks back at the winner coming; from 1.5 s before the line on the picture holds him AND the flagger's checkered flag (rigCross); the fire jets either side shoot up, the stands are on their
           feet, cameras flash. (The solo TV page takes its timing table out of the picture for this shot: o.onShot.)
     0     he crosses; where the track flies him over the line (the finish-line jump) he lets go of the bars or lays the bike over right there, between the fires (his body only: his way and his time are the model's until the flag). The
           field behind him is seen for a second or two (every rider home gets his own burst of fire for the first 9 s).
     then  THE WINNER'S RIDE when his jump is more than about 2.6 s away: a lens rides along before him and looks back at his face, his raised fist, the stands.
     then  THE TRICK (plan(): the best jump at most 7.2 s after the line: whip, nac-nac, heel clicker, superman, no hands, by its air time and height, seeded by race and rider; a wheelie with a fist up on a plain straight where the jumps
           are small or far) and THE ACTION SHOT: a long lens beside it, the flight itself in slow motion (his own time only, never more than the gap to the rider behind him allows), held until he has landed and rolls out. After a trick right
           behind the line the riding lens shows him once more. Then the director has the picture again: about 8 to 13 s in all.
   The camera shows it in the Director mode; with a camera of his own choice (Chase, Onboard ...) a person keeps his rider, unless his rider is the winner. The fire, the crowd and the trick happen either way.
   The results come when they always did (the pages wait for the last rider on the race clock, not for this).
   THE HAND-OVER for what the riders do after the race (number 13, brief 86): after(i, ...) below is every rider's drawn progress past his own flag, and nothing else moves him; F.tl = the race time (ms) at which the winner's trick is over
   (null: not yet), F.on = the show has the picture (VIEW.show); from then on he is an ordinary rider who cools down.
   createFinish({view, cams, riders, scene, tm, walk, key, motion, lo, onShot}) -> F: reset(), clock(ct), after(...), time(i), att(i, r), hold(i, B, roll, yaw, pz), lift(i, a, dt), state(i, r, st), frame(dt, tw), hot(), info(). Nothing is allocated per frame. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {clamp,sstep,clearDist,pfbm,rngf} from "./r3d-util.js";
import {BIKE} from "./r3d-bike.js";
import {lineRig,nextIn} from "./r3d-linecam.js";   /* the action camera at the line */
import {TRK} from "./r3d-rider-pose.js";
import {createJoy,airPose,airBike} from "./r3d-joy.js";   /* number 31: every winner his own way */
const GL=typeof window!=="undefined"?window:globalThis;
const PI=Math.PI, R2D=180/PI, G=9.81, lerp=(a,b,t)=>a+(b-a)*t;
const COOL=0.55, ROLL=2.6;   /* the pace a rider rolls on with after his flag (the share of the race's lap pace the view always used) and the seconds he takes to come down to it (it was one frame) */
const T_IN=-2.6;             /* the crossing shot begins (s from the flag) */

/* ================ THE FIRE: one instanced draw call: the flames (two sheets a jet, turned to the lens, a flow of noise in the fragment shader), their glow, sparks, the jets' boxes, and the flash bulbs in the stands. No light, no texture
   file; on the Fire TV too: about 210 triangles, drawn only during the show ================ */
const NJ=4, NSP=13, NFL=40;
function noiseTex(){ const n=96, d=new Uint8Array(n*n*4); for(let j=0;j<n;j++) for(let i=0;i<n;i++){ const u=i/n*6, v=j/n*6, k=(j*n+i)*4; d[k]=clamp(pfbm(u,v,6,3)*255,0,255); d[k+1]=clamp(pfbm(u*2+3,v*2+7,12,2)*255,0,255); d[k+2]=0; d[k+3]=255; }
  const t=new THREE.DataTexture(d,n,n,THREE.RGBAFormat); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.needsUpdate=true; t.name="mx-fire"; return t; }
function fireMesh(){
  const n=NJ*(2+1+NSP+2)+NFL, g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-1,0,0, 1,0,0, 1,1,0, -1,1,0]),3)); g.setIndex([0,1,2,0,2,3]);
  const A=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4), B=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4); g.setAttribute("aA",A); g.setAttribute("aB",B); g.instanceCount=n;
  const J=[]; for(let i=0;i<NJ;i++) J.push(new THREE.Vector4(0,0,0,0));
  const U={uN:{value:noiseTex()},uT:{value:0},uJ:{value:J},uFl:{value:0},uHdr:{value:1.0}};
  const m=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
    vertexShader:`attribute vec4 aA; attribute vec4 aB; uniform vec4 uJ[${NJ}]; uniform float uT; uniform float uFl; varying vec3 vU; varying vec4 vJ; varying float vK;
float h1(float n){ return fract(sin(n)*43758.5453); }
void main(){ float k=aA.w, s=aB.z; vec4 J=(k<3.5||k>4.5)?uJ[int(aB.w+0.5)]:vec4(0.0); vec3 p=aA.xyz, R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); bool off=false;
  vU=vec3(position.xy,s); vJ=J; vK=k;
  if(k<0.5){ vec3 r=normalize(vec3(R.x,0.0,R.z)); p+=r*(position.x*aB.x); p.y+=position.y*aB.y; off=J.x<0.004; }               /* a sheet of flame, upright */
  else if(k<1.5){ p.y+=aB.y*0.42*J.x; p+=(R*position.x+U*(position.y*2.0-1.0))*aB.x*(0.55+0.45*J.x); off=J.z<0.01; }              /* the glow round it */
  else if(k<2.5){ float per=0.75+0.5*h1(s), q=uT/per+h1(s*3.1), c=floor(q), t=(q-c)*per, a=h1(s*7.7+c)*6.283, v=1.2+2.3*h1(s*5.3+c*1.7), w=7.0+5.5*h1(s*9.1+c*2.3), dr=1.0-0.18*t;   /* a spark: thrown out of the flame, falls back in an arc */
    vec3 vel=vec3(cos(a)*v,w-9.81*t,sin(a)*v); p+=vec3(cos(a)*v*t,w*t*dr-4.9*t*t+0.8,sin(a)*v*t); vec3 e=normalize((viewMatrix*vec4(vel,0.0)).xyz+vec3(0.0001)); vec3 al=R*e.x+U*e.y, ac=R*(-e.y)+U*e.x; float z=clamp(t/per,0.0,1.0);
    p+=al*((position.y-0.5)*aB.y)+ac*(position.x*aB.x); vU.z=1.0-z; off=J.z<0.25||p.y<aA.y-0.2; }
  else if(k<3.5){ vec3 r=normalize(vec3(R.x,0.0,R.z)); p+=r*(position.x*aB.x); p.y+=position.y*aB.y; off=J.w<0.5; }              /* the box it comes out of */
  else if(k>4.5){ p.y+=0.1; p.x+=position.x*aB.x; p.z+=(position.y*2.0-1.0)*aB.x; off=J.z<0.01; }   /* the light of the fire on the dirt */
  else { float q=uT*1.9+h1(s)*31.0, c=floor(q), t=q-c; float on=step(1.0-0.30*uFl,h1(s*3.7+c*1.3))*(1.0-smoothstep(0.0,0.16,t)); off=on<0.02; p+=(R*position.x+U*(position.y*2.0-1.0))*aB.x*(0.7+0.6*on); vU.z=on; }   /* a flash bulb */
  if(off) p=vec3(0.0,-900.0,0.0); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }`,
    fragmentShader:`uniform sampler2D uN; uniform float uT; uniform float uHdr; varying vec3 vU; varying vec4 vJ; varying float vK;
#include <common>
void main(){ vec3 col=vec3(0.0); float f=0.0, a=0.0;
  if(vK<0.5){ float x=vU.x, y=vU.y, s=vU.z, H=max(vJ.x,0.02), q=y/H;
    vec2 n0=texture2D(uN,vec2(x*0.16+s,y*0.62-uT*1.05+s*3.1)).rg, n1=texture2D(uN,vec2(x*0.42+s*1.7+n0.x*0.10,y*1.55-uT*2.15)).rg;
    float sw=(n0.x-0.5)*0.95*smoothstep(0.04,0.65,y)+(n1.y-0.5)*0.30*smoothstep(0.08,0.5,y), w=mix(0.085,0.66,pow(smoothstep(0.0,0.72,q),0.70))*(1.0-0.45*smoothstep(0.72,1.1,q));
    float d=1.0-abs(x+sw)/max(w,0.02); d-=1.35*smoothstep(0.50,1.12,q); d-=(n1.x-0.36)*1.55*smoothstep(0.03,0.40,q); d*=smoothstep(vJ.y-0.03,vJ.y+0.12,y);
    f=smoothstep(0.0,0.30,d); float g=d+0.30*(1.0-q)-0.22*n1.y, hot=smoothstep(0.52,1.06,g);
    col=mix(vec3(0.42,0.030,0.004),vec3(0.98,0.20,0.016),smoothstep(0.0,0.42,g)); col=mix(col,vec3(1.0,0.46,0.055),smoothstep(0.34,0.72,g)); col=mix(col,vec3(1.0,0.80,0.36),hot); col*=1.0+0.75*hot; f*=vJ.z; a=f*mix(0.86,0.66,hot); }
  else if(vK<1.5){ float r=length(vec2(vU.x,vU.y*2.0-1.0)); f=pow(max(0.0,1.0-r),2.2)*0.34*vJ.z; col=vec3(1.0,0.40,0.08); a=0.0; }
  else if(vK<2.5){ f=(1.0-abs(vU.x))*smoothstep(0.0,0.25,vU.y)*(0.35+0.65*vU.z); col=mix(vec3(1.0,0.32,0.05),vec3(1.0,0.82,0.45),vU.z)*1.6; a=f*0.5; }
  else if(vK<3.5){ f=1.0; a=1.0; float e=step(0.86,vU.y); col=mix(vec3(0.018,0.019,0.023),vec3(0.060,0.062,0.070),e)+vec3(0.10,0.035,0.006)*vJ.z*e; }
  else if(vK>4.5){ float r=length(vec2(vU.x,vU.y*2.0-1.0)); f=pow(max(0.0,1.0-r),2.0)*0.40*vJ.z*(0.88+0.12*sin(uT*23.0+vU.z*9.0)); col=vec3(1.0,0.40,0.09); a=0.0; }
  else { float r=length(vec2(vU.x,vU.y*2.0-1.0)), st=max(0.0,1.0-abs(vU.x*(vU.y*2.0-1.0))*26.0)*max(0.0,1.0-r); f=clamp(pow(max(0.0,1.0-r),3.0)*1.6+st*0.55,0.0,1.0)*vU.z; col=vec3(1.0,0.97,0.92)*1.8; a=f*0.4; }
  if(f<0.004) discard;
  gl_FragColor=vec4(col*uHdr,1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*f,a); }`});
  const me=new THREE.Mesh(g,m); me.name="mx-finish-fire"; me.frustumCulled=false; me.matrixAutoUpdate=false; me.renderOrder=6; me.visible=false; return {me,U,A,B,J,n}; }

export function createFinish(o){
  const V=o.view, CAMS=o.cams, Co=()=>GL.MXWar.Course, V3=THREE.Vector3;
  let S=null, FL=null, placed=null, prime=0;
  const ri=[], tA={}, tB={}, ATT={roll:0,yaw:0,pz:0,on:false}, TK={k:"",w:0,e:0,cs:1,t:0,fist:0}, q1=new THREE.Quaternion(), q2=new THREE.Quaternion(), a1=new V3(), a2=new V3(), a3=new V3();
  const rsW=()=>S&&S.w>=0?V.rs[S.w]:null, ctS=()=>S?(S.ct-S.tf)/1000:-99;
  const JOY=createJoy({view:V,key:o.key,rc:o.rc||(()=>null),race:o.race||(()=>null),season:o.season||(()=>null)});   /* number 31: what he does, and why (r3d-joy.js) */

  /* ---------------- the place of the fire: two jets at the line, two 9 m before it, at the lane's edges (never on another lane, never under the flagger) ---------------- */
  function place(){
    const w=V.world, C=V.C; if(!w||!C) return; if(!FL){ FL=fireMesh(); o.scene.add(FL.me); } if(placed===w) return; placed=w;
    const A=FL.A.array, B=FL.B.array, R=rngf(717), K=Co(), fin=w.fin, hf=w.ctx&&w.ctx.hf; let k=0; const add=(x,y,z,kind,bx,by,s,j)=>{ A[k*4]=x; A[k*4+1]=y; A[k*4+2]=z; A[k*4+3]=kind; B[k*4]=bx; B[k*4+1]=by; B[k*4+2]=s; B[k*4+3]=j; k++; };
    FL.jets=[];
    for(let j=0;j<NJ;j++){ const sd=j%2?1:-1, at=j<2?-1.6:-10.5, big=j<2?1:0.86; let f=null, l=0, x=0, z=0, ok=false;
      for(const da of [0,-1.6,-3.2,-5]) for(const off of [0.75,1.3,1.9]){ if(ok) break; f=K.frame(C,K.wrap(C,at+da),{}); l=sd*(f.hw+off); x=f.x-Math.sin(f.th)*l; z=f.z+Math.cos(f.th)*l; ok=clearDist(C,x,z)>0.45&&(sd!==fin.side||at+da<-1.2); }
      const edge=K.ground(C,K.wrap(C,at),sd*f.hw), y=Math.max(edge+((f.y||0)-(C.kind==="stadium"?0.3:0.55)-edge)*sstep(0,1,(Math.abs(l)-f.hw)/2.2),hf?hf(x,z):-1e9,C.kind==="stadium"?-0.16:-1e9);
      FL.jets.push({x,y,z,ok}); const gone=ok?0:-950;
      add(x,y+0.34+gone,z,0,1.75*big,7.6*big,0.13+j*0.271,j); add(x,y+0.34+gone,z,0,1.20*big,6.0*big,0.61+j*0.177,j); add(x,y+0.4+gone,z,1,5.6*big,6.4*big,0,j); for(let q=0;q<NSP;q++) add(x,y+0.4+gone,z,2,0.026+R()*0.02,0.24+R()*0.22,1+j*17+q*1.37+R(),j); add(x,y-0.12+gone,z,3,0.27,0.48,0,j); add(x,y+0.12+gone,z,5,6.5*big,0,0.31*j,j); }
    /* the flash bulbs: heads in the stands round the line (a stadium's own seats), or along the fence outdoors (none on the speedway infield: nobody stands there) */
    const by=w.ctx&&w.ctx.bowlY, f0=K.frame(C,0,{}); let t=C.kind==="hybrid"?900:0; const n0=k; for(;k<n0+NFL&&t<900;t++){ let x, y, z; if(by){ const a=R()*6.283, r=16+R()*66; x=f0.x+Math.cos(a)*r; z=f0.z+Math.sin(a)*r; const b=by(x,z); if(!b||!(b.d>0.6&&b.d<27)) continue; y=b.y+1.25; } else { const f=K.frame(C,K.wrap(C,(R()-0.45)*70),{}), l=(R()<0.5?-1:1)*(f.hw+4.5+R()*9); x=f.x-Math.sin(f.th)*l; z=f.z+Math.cos(f.th)*l; if(clearDist(C,x,z)<2.5) continue; y=(hf?hf(x,z):f.y||0)+1.65; } add(x,y,z,4,by?0.85:0.42,1,R()*97,0); }
    for(;k<FL.n;k++) A[k*4+1]=-950;
    FL.A.needsUpdate=FL.B.needsUpdate=true; prime=2; }
  /* the bursts: [seconds from the flag, how long]; front = the pair at the line, back = the pair before it. Every rider home in the first 9 s gets one of the line's */
  const FRONT=[[-1.75,0.55],[-0.35,1.75]], BACK=[[-2.35,0.60],[-0.85,0.95],[0.75,0.60]];
  const burst=(t,b,J)=>{ const u=t-b[0]; if(u<0||u>b[1]+0.62) return; const up=sstep(0,0.17,u), out=sstep(b[1],b[1]+0.62,u), x=up*(1+0.10*Math.sin(t*23+b[0]*7)*(1-out)); if(x*(1-out*0.4)>J.x) J.x=Math.min(1.05,x*(1-0.12*out)); J.y=out>0&&J.z<0.02?out*0.75:Math.min(J.y,out*0.75); J.z=Math.max(J.z,up*(1-out*out)); };
  function fire(t){
    const J=FL.J; let any=false; for(let j=0;j<NJ;j++){ const q=J[j]; q.x=0; q.y=1; q.z=0; q.w=1; const L=j<2?FRONT:BACK; for(let b=0;b<L.length;b++) burst(t,L[b],q); if(j<2) for(let b=0;b<S.home.length;b++) burst(t,S.home[b],q); if(q.z<=0) q.y=0; if(q.x>0.01) any=true; } return any; }

  /* the sound of the jets: the winner's big one, the smaller ones round it, one for each of the first few riders behind him */
  function roar(t){ const F=GL.MXWar&&GL.MXWar.Sfx; if(!F||!F.fire){ S.rn=99; return; } if(S.rn==null) S.rn=0; const L=ROAR, h=S.home; while(S.rn<L.length&&t>=L[S.rn][0]){ if(t<L[S.rn][0]+0.4) try{ F.fire(L[S.rn][1]); }catch(e){} S.rn++; } if(S.hn==null) S.hn=0; while(S.hn<h.length&&t>=h[S.hn][0]){ if(S.hn<4&&t>1.9&&t<h[S.hn][0]+0.4) try{ F.fire(0); }catch(e){} S.hn++; } }
  const ROAR=[[-2.35,0],[-1.75,0],[-0.85,0],[-0.35,1]];

  /* ---------------- the plan: made once, about 4 s before the flag ---------------- */
  const bigFlag=k=>{ const f=V.flagger; if(f&&f.flag&&f.flag.scale.x!==k){ f.flag.scale.set(k,k,1); f.flag.position.y+=(k>1?-1:1)*0.11; } };   /* (the checkered flag is a man's height across while it falls: it reads on a TV) */
  function reset(){ S=null; JOY.reset(); told(""); ri.length=0; bigFlag(1); if(FL) FL.me.visible=false; if(V.world&&V.C&&o.motion()!=="off") try{ place(); }catch(e){ FL=FL&&FL.jets?FL:null; } }
  const told=n=>{ if(o.onShot&&n!==last){ last=n; o.onShot(n); } }; let last="";   /* the shot that is on now ("finish", "winner", "trick", ""), for the page */
  function begin(tm,ct){
    const w=V.rs.findIndex(r=>r.seat===tm.win), t=(ct-tm.flag)/1000; S={tm,tf:tm.flag,ct,w,seat:tm.win,late:w<0||t>0.9||o.motion()==="off",lo:o.motion()!=="full",DL:Co().lapStartD(V.C,tm.L+1),x:null,lct:ct,q:1,wq:0.42,tl:null,tk:null,p:null,cur:null,pd:false,px:0,enc:false,home:[],job:null,fp:null,on:false,ph:0,shot:"",end:0,t0:0,air:false,X:0,lift:0,fist:0,log:null};
    TK.w=TK.e=TK.fist=0; ATT.on=false; if(!S.late){ JOY.begin(S,tm); S.job=plan(tm); } }   /* (nothing is left of a trick that a Skip cut short in the race before) */
  /* the search for the two lenses looks through 64 to 144 places: 2 of them a frame, 4 from 3.6 s before the flag on (all in one frame it was a tenth of a second on a stick, outdoors); whatever is left at 2.75 s before the flag at once */
  function work(t){ try{ for(let n=t>-2.75?1e4:t>-3.6?4:2;n-->0;) if(S.job.next().done){ S.job=null; break; } }catch(e){ S.job=null; S.late=true; if(GL.console) console.warn("mxwar: the finish",e); } return !S.job&&!S.late; }
  /* a point of a rider's way (race distance D, lateral lat), h over the bike's ground point: in a jump's arc the arc */
  function way(D,lat,h,out){ const C=V.C, K=Co(), l=K.atD(C,Math.max(0,D),tA), f=l.onStart?K.startFrame(C,Math.max(0,D),tB):K.frame(C,l.s,tB); let y=l.onStart?(f.y||0):K.ground(C,l.s,lat); const th=f.th, x=f.x, z=f.z; if(!l.onStart){ const a=K.airAt(C,l.s); if(a&&a.y>y) y=a.y; } return out.set(x-Math.sin(th)*lat,y+h,z+Math.cos(th)*lat); }
  function* plan(tm){
    const C=V.C, K=Co(), r=rsW(), lat=clamp(r.lat||0,-2.5,2.5), h=K.hash(o.key()+"|"+S.seat+"|finish"), FK=GL.__mxTrick;   /* (__mxTrick: the tests ask for one) */
    const back=A=>A.a>C.L-70?A.a-C.L:A.a, t0=K.tOfD(C,S.DL), due=d=>K.tOfD(C,S.DL+Math.max(0,d))-t0;   /* (due: the seconds from the line to a point d metres on: the show is about 8 to 12 s long) */
    const clear=A=>{ let c=9; for(let q=3;q<=7;q++){ const x=(A.b-A.a)*q/10; c=Math.min(c,A.ya+x*A.tan-G*x*x/(2*A.vx*A.vx)-K.ground(C,K.wrap(C,A.a+x),lat)); } return c; };   /* how far the flight clears the dirt */
    /* the finish-line jump: a flight that carries him over the line: a trick there too, between the fires (his way and his time are the model's until the flag: the body and the bike's attitude only) */
    for(const A of C.arcs){ const d=back(A), len=A.b-A.a, t=len/A.vx; if(!(d<-5&&d>-32&&d+len>-3&&t>=0.8)) continue; const c=clear(A); if(c>=0.30&&!S.p){ const k=FK||JOY.over(t,c); if(k) S.p={k,D:S.DL+d,len,t,clr:c,A,air:true,cs:1}; } }   /* (number 31: often he just jumps it) */
    S.c1=yield* pickCross(lat); if(S.p&&S.c1) S.p.cs=S.c1.cs;
    /* the jumps after the line: long in the air, high, soon */
    let best=null, bs=-1e9, far=null;
    for(const A of C.arcs){ let d=A.a; if(d>C.L-3) d-=C.L; const len=A.b-A.a, t=len/A.vx, tt=t<0.70?99:due(d); if(tt>8.3) continue;
      if(C.arcs.some(B=>B!==A&&back(B)<d&&back(B)+(B.b-B.a)+(B.kind==="rhythm"?1.2:3.8)>d)) continue;   /* (the jump before it may carry him right onto this one's lip: RedBud's finish table) */
      const clr=clear(A), low=clr<0.55; if(low&&t<0.74) continue; const sc=Math.min(t,1.5)+0.30*clamp(clr/2,0,1)-0.10*Math.max(0,tt-1.5)-(d<5&&t<1?0.2:0)-(low?0.1:0), q={A,d,len,t,clr,sc};
      if(tt>7.2){ if(!far||sc>far.sc) far=q; } else if(sc>bs){ bs=sc; best=q; } }
    /* a wheelie with a fist up: a plain straight of 12 m or more, soon (better than a small hop, worse than a real jump) */
    let L=[], wide=false; const flat=(k,dy,mn)=>{ for(let d=2;d<=92;d+=3){ const tt=due(d); if(tt>7) break; if(tt<1.12) continue; let m=0; for(;m<=(wide?44:22);m+=2){ const s=K.wrap(C,d+m), f=K.frame(C,s,tB); if(f.tag||Math.abs(f.k)>=k||K.airAt(C,s)||Math.abs(K.ground(C,K.wrap(C,s+2),lat)-K.ground(C,s,lat))>=dy) break; } if(m>=mn){ const len=Math.min(21,m-1); L.push({d,len,m:m-1,sc:0.78-0.10*Math.max(0,tt-1.5)-(21-len)*0.02}); } } L.sort((a,b)=>b.sc-a.sc); };
    flat(1/38,0.24,13); if(!best&&!L.length){ flat(1/25,0.40,10); if(!L.length) best=far; }   /* (nothing on this track: a gentle bend or a slope will do, then a far jump) */
    /* number 31: the jump, a wheelie (which of four), a stop, or nothing at all: his choice (r3d-joy.js), among what this track has right there */
    const st=stops(); let md=FK?best?"air":"wheel":JOY.mode({air:best?{t:best.t,c:best.clr}:null,wheel:L.length>0,stop:st.length>0}); let wt=null, tr0=3;
    if(md==="stop"&&st.length){ const sd=way0(); JOY.stop(); JOY.side=-sd; for(const d of st){ const was=S.tk, wc=S.c2, D=S.DL+d, hw=K.frame(C,K.wrap(C,d),tB).hw; S.tk={k:"stop",D,len:3,t:9,clr:0,A:null,air:false,dx:d}; S.c2=yield* pickSide(-sd*Math.max(0,hw-1.6)); if(was&&(!S.c2||wc&&wc.s>=S.c2.s)){ S.tk=was; S.c2=wc; } if(S.c2&&S.c2.s>5.2&&S.c2.ln<0.2||--tr0<=0) break; }
      if(S.c2&&S.c2.ln>0.3) S.c2=null; if(!S.c2) S.ride=true; }   /* (another lane runs between every lens and that place: the riders on it would fill the picture for five seconds: then the lens that rides before him stops with him) */
    if(S.tk);
    else if(md==="air"&&best){ S.tk={k:FK||JOY.air(best.t,best.clr),D:S.DL+best.d,len:best.len,t:best.t,clr:best.clr,A:best.A,air:true}; }
    else if(md==="wheel"&&L.length){ const kn=JOY.wheel(); wt=JOY.WHEEL[kn]; if(kn==="long"){ const L0=L; L=[]; wide=true; flat(1/38,0.24,24); if(L.length) L.forEach(q=>{ q.sc=q.m*0.02-0.10*Math.max(0,due(q.d)-1.5); }); else L=L0; L.sort((a,b)=>b.sc-a.sc); } }
    if(wt) for(let i=0,tr=0,ld=-99;i<L.length&&tr<3&&!(S.c2&&S.c2.s>4.8);i++){ const q=L[i]; if(Math.abs(q.d-ld)<6) continue; ld=q.d; tr++; const was=S.tk, wc=S.c2; S.tk={k:"wheelie",D:S.DL+q.d,len:Math.min(wt.len,q.m),up:wt.up,t:1.7,clr:0,A:null,air:false}; S.c2=yield* pickSide(lat); if(was&&(!S.c2||wc&&wc.s>=S.c2.s)){ S.tk=was; S.c2=wc; } }   /* (the place where the lens sees him best) */
    if(!S.tk) S.tk={k:"fist",D:S.DL+Math.max(10,K.dOfT(C,t0+1)-S.DL),len:36,t:1.2,clr:0,A:null,air:false};
    if(!S.c2&&!S.ride) S.c2=yield* pickSide(lat); S.tk.cs=S.c2?S.c2.cs:1; S.cur=S.tk; if(S.tk.k==="fist") S.calm=true; JOY.commit(); bigFlag(1.5); }
  /* number 31: where he can stop: metres after the line, the first ones first: 10 m of road before it (he rolls there already) and 4 m behind it without a jump, level enough to stand on; and the side he pulls over to is the one the way out is NOT on */
  const way0=()=>V.exit&&V.exit.place?V.exit.place.side:-(V.C.finSide||1)||1;
  function stops(){ const C=V.C, K=Co(), L=[], ok=d=>{ const s=K.wrap(C,d), f=K.frame(C,s,tB); if(f.tag||Math.abs(f.k)>1/16||K.airAt(C,s)) return false; const l=way0()*-Math.max(0,f.hw-1.6), g=K.ground(C,s,l); return Math.abs(K.ground(C,K.wrap(C,s+2),l)-g)<0.30; }, flat=d=>{ const s=K.wrap(C,d), f=K.frame(C,s,tB), l=way0()*-Math.max(0,f.hw-1.6), g=K.ground(C,s,l); return f.hw>=2.6&&Math.abs(f.k)<1/30&&Math.abs(K.ground(C,K.wrap(C,s+1.6),l)-g)<0.13&&Math.abs(K.ground(C,K.wrap(C,s-1.6),l)-g)<0.13&&Math.abs(K.ground(C,s,l+way0()*1.6)-g)<0.14; };
    let run=0; const v0=K.vAt(C,0)*(C.rate||1)*1.06, x0=C.arcs.reduce((m,A)=>{ const d=A.a>C.L-60?A.a-C.L:A.a; return d<=0&&d+(A.b-A.a)>m?d+(A.b-A.a):m; },0), br=x0+v0*v0/7.2+3; for(let d=2;d<=80;d+=2){ run=ok(d)?run+2:0; if(run>=14&&d-4>=Math.max(20,br)&&flat(d-4)&&(!L.length||d-4-L[L.length-1]>=8)) L.push(d-4); if(L.length>=4) break; } return L; }
  /* the crossing: beyond the line, low, just outside the lane, looking back up the road: it must see the winner's last 28 metres, the line and the flagger's flag (S.fp: the middle of what the cloth sweeps over, 2.35 m over his boards; FR: half of it),
     and hold the two of them in one picture when he crosses (over: the degrees of lens it takes, more than 32 make him small) */
  const FR=1.0, over=(q,p,b)=>{ const F=S.fp, dp=Math.hypot(p.x-q.x,p.z-q.z), df=Math.hypot(F.x-q.x,F.z-q.z), ap=yaw(p.x,p.z,q,b), af=yaw(F.x,F.z,q,b), v=Math.atan2(F.y+FR-q.y,df)-Math.atan2(p.y-1.1-q.y,dp), h=Math.abs(ap-af)+Math.atan(1.6/dp)+Math.atan(FR/df); return Math.max(0,Math.max(v*1.32,vOfH(h*1.08))*R2D-32); };
  const post=(q,p,x,z,rad,top)=>{ const dx=p.x-q.x, dz=p.z-q.z, L2=dx*dx+dz*dz||1, t=clamp(((x-q.x)*dx+(z-q.z)*dz)/L2,0,1); return t<0.97&&Math.hypot(q.x+dx*t-x,q.z+dz*t-z)<rad&&q.y+(p.y-q.y)*t<top; };
  const stand=(q,p)=>{ const f=V.world.fin.flagAt, g=V.gate; if(post(q,p,f.x,f.z,1.35,f.y+1.9)) return true; if(!g||!g.grp||!g.gw||V.C.kind!=="outdoor") return false; const w=g.gw/2+1.1, s=Math.sin(g.th)*w, c=Math.cos(g.th)*w; return post(q,p,g.x-s,g.z+c,0.9,(g.y||0)+7)||post(q,p,g.x+s,g.z-c,0.9,(g.y||0)+7); };   /* (the flagger's stand and, outdoors, the start gate's two posts in the line of sight (in a stadium its steel is down while they race); the arch's legs: CAMS.sees) */
  const seesW=(q,P,W)=>{ let s=0; for(let i=0;i<P.length;i++) if(!stand(q,P[i])&&CAMS.sees(q,P[i],0.12)) s+=W[i]; return s; };
  /* how high a lens must stand at a place cd metres clear of the nearest lane, and what that costs: beside a lane it looks over the riders, over a lane it hangs well above them (a real track's floor is packed) */
  const minH=cd=>cd>=0.95?0:cd>=0.35?1.8:4.2, tight=cd=>cd>=0.95?0:cd>=0.35?0.5:1.6;
  function* pickCross(lat){
    const C=V.C, K=Co(), f=K.frame(C,0,{}), c=Math.cos(f.th), n=Math.sin(f.th), fin=V.world.fin, fa=fin.flagAt, D=S.DL, P=[], W=[]; S.fp={x:fa.x-c*fin.side*1.2,y:fa.y+2.35,z:fa.z-n*fin.side*1.2}; let best=null, bs=-1e9, all=0; for(let i=0;i<14;i++){ const d=-27+i*2.3, w=0.45+0.65*sstep(-24,-5,d); P.push(way(D+d,lat,1.1,new V3())); W.push(w); all+=w; }
    for(const fw of [7.5,9.5,6,12,15]) for(const sd of [-fin.side,fin.side]) for(const off of [1.15,1.8,2.8,4.5]){ const l=sd*(f.hw+off), p=CAMS.inFloor({x:f.x+c*fw-n*l,z:f.z+n*fw+c*l}), cd=clearDist(C,p.x,p.z)-0.1; const g0=CAMS.terrainAt(p.x,p.z,f.y);
      for(const h of [0.95,1.5,2.4,3.6,4.8]){ if(h<minH(cd)) continue; const q=CAMS.safeCam(new V3(p.x,g0+h,p.z),0.6), s=seesW(q,P,W)/all, v=9*s+(CAMS.sees(q,S.fp,0.1)?1.5:0)-over(q,P[11],Math.atan2(f.z-q.z,f.x-q.x))*0.05-(q.y-g0)*0.34-Math.abs(fw-7.5)*0.16-off*0.22-tight(cd)+(sd===-fin.side?0.45:0)-Math.max(0,1.1-(q.y-(f.y||0)))*0.5; if(v>bs){ bs=v; best={x:q.x,y:q.y,z:q.z,s,cs:sd}; } if(s>0.985) break; } yield; }
    if(best){ best.from=0; for(let i=11;i>=0&&!stand(best,P[i])&&CAMS.sees(best,P[i],0.12);i--) best.from=27-i*2.3;   /* (how far before the line he comes in sight for good: at RedBud behind the lip of the last jump, 7 m) */
      best.fx=c; best.fz=n; best.lx=f.x; best.lz=f.z; best.ly=f.y||0; best.hw=f.hw; } return best; }
  /* the action shot: beside the flight (or the wheelie), a long lens a little under him */
  function* pickSide(lat){
    const C=V.C, K=Co(), k=S.tk, L=k.len, mid=k.D+L*0.5, l=K.atD(C,mid,{}), f=K.frame(C,l.s,{}), P=[0,0.25,0.5,0.75,1].map(u=>way(k.D+L*u,lat,1.2,new V3())), W=[1,1.3,1.6,1.4,1.2]; P.push(way(k.D+L+6,lat,1.1,new V3()),way(k.D-4,lat,1.1,new V3()),way(k.D-9,lat,1.1,new V3())); W.push(0.6,0.55,0.35); let best=null, bs=-1e9;
    const yw=P[2].y-0.85, lf=f.hw+2.6, fence=(q,la,x0,z0)=>{ const A=Math.abs(la), sg=la<0?-1:1; if(C.kind==="stadium"||A<lf+0.2) return 0; const t=(A-lf)/(A-lat*sg), y=q.y+(yw-q.y)*t-CAMS.terrainAt(x0-Math.sin(f.th)*sg*lf,z0+Math.cos(f.th)*sg*lf,f.y||0); return clamp((1.3-y)/0.4,0,1)*2.4; };   /* (outdoors: does a fence, 1.25 m high, hide his wheels?) */
    const lanes=p=>{ let c=0; for(let i=1;i<4;i++){ const dx=P[i].x-p.x, dz=P[i].z-p.z, d=Math.hypot(dx,dz); for(let u=1;u<d-f.hw-1.2;u+=1.4) if(clearDist(C,p.x+dx*u/d,p.z+dz*u/d)<0.2){ c++; break; } } return c/3; };   /* (does another lane run between the lens and him? Its riders would pass through the picture three times as big as he is) */
    for(const al of [1.5,4.5,-2.5,8]) for(const sd of [1,-1]) for(const ds of [9.5,11.5,8,14,17.5]){ const a=f.hw+ds-lat*sd, x0=f.x+Math.cos(f.th)*al, z0=f.z+Math.sin(f.th)*al, la=lat+sd*ds, p=CAMS.inFloor({x:x0-Math.sin(f.th)*la,z:z0+Math.cos(f.th)*la}), dd=Math.hypot(p.x-P[2].x,p.z-P[2].z); if(dd<6.2||a<0) continue; const cd=clearDist(C,p.x,p.z), g0=CAMS.terrainAt(p.x,p.z,f.y); let ln=-1;
      for(const h of [1.1,1.9,3.0,4.4]){ if(h<minH(cd)) continue; const q=CAMS.safeCam(new V3(p.x,g0+h,p.z),0.7), s=seesW(q,P,W), fe=fence(q,la,x0,z0), v=s*1.3+(k.k==="stop"?(sd*lat>0?1.6:0):sd<0&&!k.air?0.5:0)-fe-tight(cd)-(q.y-g0)*0.22-Math.abs(dd-11)*0.075-Math.abs(al-1.5)*0.04; if(v<=bs) continue; if(ln<0) ln=lanes(p); const lw=k.k==="stop"?3.5:0.9; if(v-lw*ln>bs){ bs=v-lw*ln; best={x:q.x,y:q.y,z:q.z,s,ln,cs:sd,d:dd,fx:Math.cos(f.th),fz:Math.sin(f.th)}; } if(s>7.9&&fe<0.1&&cd>=0.95) break; } yield; }
    return best; }

  /* ---------------- the clock: once a frame, before the riders are placed ---------------- */
  function clock(ct){
    const tm=o.tm(); if(!tm) return; if(S&&(S.tm!==tm||ct<S.ct-3000)) reset();
    if(!S){ if(tm.flag==null||!(tm.win>=0)||ct<tm.flag-4600) return; begin(tm,ct); }
    S.dct=ct-S.ct; S.ct=ct; if(S.late) return; const t=ctS(), r=rsW(); if(S.job&&!work(t)) return;
    /* the riders home behind him: a burst each */
    if(t>0&&t<9.2&&S.home.length<14) for(let i=0;i<V.rs.length;i++){ const Rm=tm.r[V.rs[i].seat]; if(i===S.w||!Rm||!Rm.fin||V.rs[i].homeB===S) continue; const b=(Rm.fin.t-S.tf)/1000; if(b>0.9&&t>b-0.35){ V.rs[i].homeB=S; if(b<9) S.home.push([b-0.25,0.42]); } }
    if(V.dir) V.dir.home(S,t,HM);   /* (number 38: a fight behind him, or a person, at the line: r3d-director.js) */
    if(!r||r.gone||r.crash){ if(S.on) stop("gone"); return; }
    direct(t,r); }
  /* past his own flag: where rider i is drawn, in laps (pr = the model's own number, laps + the old cool-down: untouched). Everybody comes down from his race pace to the cool-down pace in 2.6 s; the winner stays on the gas to the trick */
  function after(i,r,Rm,ct,tm,laps){
    if(ri[i]==null){ const W=o.walk(); ri[i]=clamp(W?(o.tau(laps)-o.tau(W.at(r.seat,Rm.fin.t-250)))/0.25:1,0.6,2)/V.C.Tlap; }   /* (his pace over the last quarter of a second before his flag, in the course's own time) */
    const u=Math.max(0,(ct-Rm.fin.t)/1000), rc=COOL/tm.p, r1=Math.max(rc,ri[i]);
    if(S&&!S.late&&i===S.w){ const C=V.C, K=Co(), d=ct-S.lct, D0=Math.max(0,r.D||0); S.lct=ct; if(S.x==null) S.f0=clamp((r.vi||0)/Math.max(4,K.vOfD(C,D0)),0.7,2)/C.Tlap; const rw=lerp(S.f0,clamp(ri[i]*C.Tlap,0.9,1.08)/C.Tlap,sstep(0,1.3,u));   /* (from the speed he is drawn with to a good race pace: nothing steps at the line) */
      if(S.x==null){ S.x=1+(K.tOfD(C,Math.max(C.D1||0,r.D||0))-C.T1)/C.Tlap-tm.L+S.f0*clamp(S.dct,0,100)/1000; r.sb=0; r.sbv=0; r.Dl=r.D; return tm.L+S.x; }   /* (from where he is drawn: his setback in the pack becomes a part of his way, nothing steps) */
      if(d<0||d>1500){ S.x=rw*Math.min(u,4)+rc*Math.max(0,u-4); if(S.tl==null) S.tl=ct; if(S.on) stop("jump"); return tm.L+S.x; }
      const e=S.tl==null?0:sstep(0.5,3.4,(ct-S.tl)/1000); const f=(rw+(rc-rw)*e)*S.q; S.x+=f*d/1000; if(r.air) r.vAir=f*C.Tlap*K.vOfD(C,Math.max(0,r.D||0)); return tm.L+S.x; }   /* (vAir: in the flight the pack's spacing leaves him alone: his setback stays what it was at the lip) */
    const z=Math.min(1,u/ROLL); return laps+rc*u+(r1-rc)*ROLL*(z-z*z*z+z*z*z*z/2); }

  /* ---------------- the trick on his clock: where he is in the flight (X 0..1), how slow his time runs, how far the trick is out (e) ---------------- */
  const wl=()=>BIKE.WB;
  function gapS(r){ let g=9; for(let i=0;i<V.rs.length;i++){ const q=V.rs[i]; if(q===r||q.gone||q.crash||!q.pos) continue; const L=V.C.L, d=(r.D||0)-(q.D||0), m=d-L*Math.floor(d/L); if(m<60) g=Math.min(g,m/Math.max(6,r.v||8)); } return g; }
  const share=(k,r,D)=>{ const J=r.jF||r.jR, len=k.air&&J&&J.d>0&&J.A===k.A?J.d:k.len; return (D-(k.D-wl()/2))/(len+(k.air?wl():0)); };   /* where in a trick's stretch he is: 0 the lip, 1 the landing */
  const secTo=(to,D)=>{ const K=Co(), C=V.C; return K.tOfD(C,Math.max(0,to))-K.tOfD(C,Math.max(0,D)); };   /* the seconds of the course from D to a point */
  const ease=(X,k)=>sstep(0.05,0.36,X)*(1-sstep(k==="whip"?0.58:0.64,k==="whip"?0.90:0.92,X));   /* how far out the trick is */
  function direct(t,r){
    const k=S.tk, D=r.D||0; let q=1; TK.w=0; S.X=0; S.cur=k;
    if(k&&k.k==="stop"&&S.tl==null&&t>0.12&&!r.air&&!r.onStart){ S.tl=S.ct; S.q=1; JOY.halt(k.dx); }   /* (number 31: he shuts the gas; r3d-exit.js rolls him to his place at the side) */
    if(k&&k.k==="fist"&&S.tl==null&&t>0.12&&!r.air&&!r.onStart){ S.tl=S.ct; S.q=1; }   /* (number 31: nothing more to show: he shuts the gas right here, as most winners do, and rolls: r3d-exit.js) */
    if(S.p&&!S.pd){ const X=share(S.p,r,D); S.px=X; if(X>=1||t>1.6){ S.pd=true; TK.e=0; } else if(X>=0){ S.cur=S.p; TK.e=ease(X,S.p.k); TK.w=1; } }   /* over the line */
    if(!(TK.w>0)&&k&&S.tl==null&&(t>=0||k.air&&k.D<S.DL)){ const X=share(k,r,D); S.X=X;
      if(X>=0&&!S.go&&k.k!=="stop"){ S.go=true; if(k.air){ const g=gapS(r), loss=clamp(g-0.8,0.2,9); S.wq=clamp(k.t/(k.t+loss/0.72),0.42,0.85); } else S.wq=k.k==="fist"?1:k.len>22?0.88:0.74; if(S.lo) S.wq=1; }
      if(X>=0&&X<1&&k.k!=="stop"){ if(t>=0) q=1-(1-S.wq)*sstep(0.02,0.18,X)*(1-sstep(0.80,0.98,X)); TK.e=ease(X,k.k); TK.w=1; }
      else if(X>=1){ S.tl=S.ct; TK.e=0; if(k.k==="stop") JOY.giveUp(); }
      if(S.tl==null&&t>14) S.tl=S.ct; }   /* (never waits for ever) */
    { const m=clamp(S.dct,0,100)*0.006; S.q=t<0?1:S.q+clamp(q-S.q,-m,m); }   /* (his time never changes in one frame) */
    /* number 31: his hands and his head on the way, in the wheelie and after it: r3d-joy.js (it was a pumping fist, always) */
    const ta=S.tl!=null?(S.ct-S.tl)/1000:-1, tj=k&&S.tl==null?k.k==="fist"?9:secTo(k.D,D)-(k.k==="stop"?1.6:0):0; if(!r.ex){ const c=CTX; c.fin=true; c.t=t; c.calm=lipIn(r); c.lean=Math.abs(r.lean||0); c.air=!!r.air; c.ta=ta; c.tj=tj; c.X=S.X; c.wheel=!!k&&k.k==="wheelie"; c.u=0; c.v=r.v||0; JOY.tick(clamp(S.dct,0,200)/1000,c); }
    show(t,r); }
  const CTX={fin:true,t:0,calm:9,lean:0,air:false,ta:-1,tj:0,X:0,wheel:false,u:0,v:0};
  /* the seconds of road before the next lip as he rides now */
  function lipIn(r){ const C=V.C, K=Co(), s=r.s||0; let m=99; for(let q=0;q<C.arcs.length;q++){ let d=K.wrap(C,C.arcs[q].a-s)-wl()/2; if(d>C.L-1.5) d=0; if(d<m) m=d; } if(r.onStart) return 0; return m/Math.max(4,r.v||8); }
  const time=i=>S&&i===S.w&&!S.late?S.q:1;

  /* the bike's own part of the trick (roll + = to the right, yaw + = the nose to the left): a whip lies down toward the lens and its tail swings out; the others only tip a little */
  function att(i,r){ const c=S&&S.cur; if(!c||S.late||i!==S.w||!(TK.w>0)||!c.air) return null; const k=c.k, e=TK.e, s=c.cs; r.whS=0; ATT.on=true;
    if(k==="whip"){ const b=clamp((c.t-0.6)/0.5,0.76,1)*clamp(c.clr/1.1,0.80,1); ATT.roll=s*1.08*b*e; ATT.yaw=-s*0.62*b*e; ATT.pz=0.05*e; }
    else if(k==="nac"){ ATT.roll=-s*0.30*e; ATT.yaw=-s*0.20*e; ATT.pz=0.02*e; }
    else if(k==="superman"){ ATT.roll=s*0.06*e; ATT.yaw=0; ATT.pz=-0.10*e; }
    else if(k==="heel"){ ATT.roll=0; ATT.yaw=0; ATT.pz=0.10*e; }
    else if(!airBike(k,ATT,e,s,c)){ ATT.roll=s*0.10*e; ATT.yaw=0; ATT.pz=0.07*e; }
    return ATT; }
  /* a bike in the air turns about its own middle (0.72 m up), not about the ground under it */
  function hold(i,B,roll,yaw,pz){ if(!S||i!==S.w||!ATT.on) return; ATT.on=false; if(!(TK.e>0.001)) return; const c=0.72, e=B.elements; a1.set(e[4]*c,e[5]*c,e[6]*c); q1.setFromEuler(EU.set(roll-ATT.roll,yaw-ATT.yaw,pz-ATT.pz,"YZX")); a2.set(0,c,0).applyQuaternion(q1); e[12]+=a2.x-a1.x; e[13]+=a2.y-a1.y; e[14]+=a2.z-a1.z; }
  const EU=new THREE.Euler(0,0,0,"YZX");
  /* the wheelie: the front wheel's angle (rad) over what the bike does by itself */
  function lift(i,a,dt){ if(!S||S.late||i!==S.w) return a; const on=S.tk&&S.tk.k==="wheelie"&&S.tl==null&&S.go&&S.X>0&&S.X<1, T=on?(S.tk.up||0.62)*sstep(0,0.26,S.X)*(1-sstep(0.72,1,S.X))+0.03*Math.sin(S.ct*0.011):0; S.lift+=(T-S.lift)*Math.min(1,dt*9); return Math.max(a,S.lift); }
  /* the state the pose reads: the trick, the bars, no tear-off now */
  function state(i,r,st){ if(!S||S.late||!S.cur||i!==S.w||ctS()<-0.2&&!(TK.w>0)){ st.trk=null; return; } const c=S.cur, f=S.fist, tr=TK.w>0&&c.air&&TK.e>0.001; if(!tr&&f<0.002){ st.trk=null; return; }
    TK.k=tr?c.k:"fist"; TK.cs=c.cs; TK.t=S.ct/1000; TK.fist=f; TK.a=tr?TK.e:0; st.trk=TK; st.toOK=false; st.toHold=false; if(tr&&(c.k==="whip"||c.k==="whipbig")) st.steer=clamp((st.steer||0)+c.cs*0.30*TK.e,-BIKE.STEER_MAX,BIKE.STEER_MAX); }

  /* ---------------- the pictures ---------------- */
  const mayShow=()=>V.mode==="race"&&!(V.fight&&V.fight.on&&V.fight.T>-3)&&(CAMS.mode()==="auto"||V.clip||V.meSeats.indexOf(S.seat)>=0);   /* (number 11: a fight after the flag has the picture; number 14: a clip of the winner shows it whatever camera the person chose) */
  const own=()=>!!(S&&S.on&&mayShow()), eye=c=>new V3(c.x,c.y,c.z);
  function cut(name,spec){ S.shot=name; told(name); S.t0=S.ct; (S.log||(S.log=[])).push([+ctS().toFixed(2),name]); CAMS.setShot(Object.assign({subj:S.w,pri:99,min:1e9,max:1e9,own,why:name,reason:"the finish"},spec)); }
  function stop(why){ if(!S||!S.on) return; S.on=false; S.shot=""; told(""); (S.log||(S.log=[])).push([+ctS().toFixed(2),"end "+(why||"")]); CAMS.pickShot(true); }
  function show(t,r){ JOY.seen=S.on?(S.shot==="winner"||S.shot==="trick"&&S.go)&&S.ct-S.t0>250:S.done||t>1; show1(t,r); }
  const HM={told,eye:c=>eye(c)};
  function show1(t,r){
    if(V.dir&&V.dir.on){ S.hm=true; S.bl=0; return; }
    if(S.hm){ S.hm=false; if(S.on&&!S.done){ S.done=true; stop("home"); return; } if(S.on&&!S.done){ if(t>12.5||S.tl!=null&&!JOY.holding()&&S.ct-S.tl>7000){ S.done=true; stop("home"); return; } if(S.c2&&seen(r)&&(JOY.holding()||S.tl==null&&S.go)) cut("trick",{type:"show",max:6,cam:eye(S.c2),rig:rigSide}); else { S.rs=rideSide(r); S.enc=S.tl!=null; cut("winner",{type:"show",rig:rigRide}); } return; } }   /* (number 38: they are across: back to the winner, where he is now) */
    if(S.done||t<T_IN) return; if(!S.on){ if(S.c1&&t<0.7&&mayShow()&&t>=T_IN){ S.on=true; cut("finish",{type:"show",max:5,cam:eye(S.c1),rig:rigCross}); } else if(t>0.7) S.done=true; return; }
    if(!mayShow()){ S.done=true; stop("camera"); return; }
    /* number 31: a lens that rides along may come to a bank or a bridge the man goes round slowly: a fifth of a second blind is enough */
    if(S.shot==="winner"&&r.pos){ const c=V.cam.position; S.bl=CAMS.sees({x:c.x,y:c.y,z:c.z},r.pos,0.02)?0:(S.bl||0)+clamp(S.dct,0,100); if(S.bl>200&&S.ct-S.t0>300&&S.tl!=null){ if(JOY.holding()&&S.c2){ S.bl=0; cut("trick",{type:"show",max:6,cam:eye(S.c2),rig:rigSide}); return; } S.done=true; stop("blind"); return; } }
    if(JOY.holding()&&S.shot==="trick"&&t<24) return;   /* (number 31: he has stopped, or is about to: the lens stays with him until he rides off) */
    if(S.shot==="finish"){ if(t>1.6) told(""); if(t>2.2&&nextIn(V)>4.2){ S.done=true; stop("line"); } return; }   /* (the CEO, 2026-12-26: the lens stays at the line for everybody who comes; nobody rides along with the winner) */
    const k=S.tk, jh=JOY.holding(), tj=k.k==="stop"?jh&&!JOY.standing?(k.D-(r.D||0))/Math.max(4,r.v||8):0:S.tl==null?secTo(k.D,r.D||0):-1, past=(r.D||0)-S.DL;
    if(S.shot==="finish"&&past>0){ const near=S.go||k.k==="stop"&&t>0.9&&tj<1.9&&seen(r)||(k.k==="stop"?false:k.air?(tj<0.45&&past<3?tj<0.05:tj<0.9&&seen(r)):t>0.9&&tj<0.35&&k.k!=="fist"); if(near){ if(S.c2) cut("trick",{type:"show",max:6,cam:eye(S.c2),rig:rigSide}); else { S.rs=rideSide(r); cut("winner",{type:"show",rig:rigRide}); } } else if(t>(S.home.length&&!JOY.way?2.0:0.95)){ if(tj>(k.k==="stop"?1.9:2.6)||k.k==="fist"||S.ride){ S.rs=rideSide(r); cut("winner",{type:"show",rig:rigRide}); } else if(S.c2&&seen(r)) cut("trick",{type:"show",max:6,cam:eye(S.c2),rig:rigSide}); } }   /* (a cut is never shorter than a second and a half) */
    else if(S.shot==="winner"&&S.c2&&(S.tl==null&&(S.go||tj<1.1&&seen(r))||k.k==="stop"&&jh&&S.ct-S.t0>1200&&tj<1.5&&seen(r))) cut("trick",{type:"show",max:6,cam:eye(S.c2),rig:rigSide});
    const ta=S.tl!=null?(S.ct-S.tl)/1000:-1; if(S.shot==="trick"&&ta>(k.k==="stop"?0.9:1.1)&&(t<4.4||t<8.5&&JOY.more||JOY.acting==="after")&&k.k!=="stop"&&!r.air){ S.rs=rideSide(r); S.enc=true; cut("winner",{type:"show",rig:rigRide}); }   /* (a trick right behind the line: once more his face, his fist, the stands) */
    else if(ta>=0&&!jh&&!(JOY.acting==="after"&&ta<5.2)&&(S.enc?(S.ct-S.t0)/1000>2.4:S.shot==="winner"?(S.ct-S.t0)/1000>(JOY.more?4:2.4):ta>1.35)){ S.done=true; stop("done"); }
    else if(t>(k.k==="stop"?24:15)){ S.done=true; stop("time"); } }
  const seen=r=>!!(S.c2&&r.pos&&CAMS.sees(S.c2,r.pos,0.05)&&CAMS.sees(S.c2,way((r.D||0)+3.5,clamp(r.lat||0,-3,3),1.1,a3),0.05));   /* (a jump's own face hides him until he is near the lip: the cut waits for him) */
  const K1={x:0,y:0,z:0,f:0,py:0,vy:0,on:false};   /* the lens' own followers */
  const fol=(x,to,tau,dt)=>x+(to-x)*(1-Math.exp(-dt/tau)), asp=()=>V.W/Math.max(1,V.H), fovOf=(h,w,d)=>2*Math.atan(Math.max(h/2,w/2/asp())/Math.max(1,d))*R2D;
  /* the crossing's frame, in angles from the lens (across: 0 = the middle of the line): the winner from his wheels to his helmet; from 2 s before the line on (w) the flagger's flag comes in at the other side of the picture and is all there 0.9 s before
     it: he rides through the checkered flag into the lens, the fires either side, the banner and the stands over him; when he is past (z) the line and the flag stay for the riders behind him */
  const yaw=(x,z,E,b)=>{ const a=Math.atan2(z-E.z,x-E.x)-b; return a>PI?a-2*PI:a<-PI?a+2*PI:a; }, vOfH=h=>2*Math.atan(Math.tan(clamp(h,0.02,2.6)/2)/asp()), hOfV=v=>2*Math.atan(Math.tan(v/2)*asp());
  function rigCross(dt,snap,E,T,RG,sh){ lineRig(V,S.c1,dt,snap,E,T,RG,rsW()); }
  function rigCross0(dt,snap,E,T,RG,sh){
    const c=S.c1, q=S.fp, r=rsW(), dl=S.DL-(r.D||0), u=sstep(0,1,(sh.t||0)/4.6), p=r.pos?r.pos:a3.set(c.lx,c.ly+1,c.lz); E.set(c.x-c.fx*0.9*u,c.y+0.25*u,c.z-c.fz*0.9*u);
    const b=Math.atan2(c.lz-E.z,c.lx-E.x), dL=Math.hypot(c.lx-E.x,c.lz-E.z), w=c.from<15?1:sstep(-2,-0.9,ctS()), z=sstep(-1.5,-7,dl), ld=(r.v||0)*0.08, px=p.x+Math.cos(r.th||0)*ld, pz=p.z+Math.sin(r.th||0)*ld, vy=snap||!(dt>0)?0:clamp((p.y-K1.py)/dt,-9,9), py=p.y+(K1.vy=snap?0:fol(K1.vy,vy,0.10,dt))*0.11, dR=Math.max(2,Math.hypot(px-E.x,pz-E.z)), dF=Math.hypot(q.x-E.x,q.z-E.z), ar=yaw(px,pz,E,b), af=yaw(q.x,q.z,E,b), hr=Math.atan(1.6/dR), hf=Math.atan(FR/dF), hl=Math.atan(3.2/dL), ef=Math.atan2(q.y+FR-E.y,dF), er=Math.atan2(py+0.95-E.y,dR); K1.py=p.y;
    const pd=0.12*w*(1-z)*Math.abs(ar-af), A0=lerp(lerp(ar-hr,Math.min(ar-hr,af-hf),w),Math.min(-hl,af-hf),z)-(ar<af?pd:0), A1=lerp(lerp(ar+hr,Math.max(ar+hr,af+hf),w),Math.max(hl,af+hf),z)+(ar<af?0:pd), e0=lerp(Math.atan2(py-1.05-E.y,dR),Math.atan2(c.ly-0.4-E.y,dL),z), e1=lerp(lerp(er,Math.max(er,ef),w),ef,z);
    const v=clamp(Math.max(vOfH((A1-A0)*1.08),(e1-e0)*1.32,lerp(fovOf(4.6,8,dR)/R2D,0,z)),0.28,1.06), lim=Math.max(0,hOfV(v)/2-hr*1.15), am=(A0+A1)/2, ay=b+lerp(clamp(am,ar-lim,ar+lim),am,z), ep=Math.max(e0+lerp(0.42,0.37,w)*v,e1-0.37*v), ax=E.x+Math.cos(ay)*dL, az=E.z+Math.sin(ay)*dL, yy=E.y+Math.tan(ep)*dL, want=v*R2D;   /* (his wheels an eighth of the picture over its foot, the rest over him) */
    if(snap||!K1.on){ K1.x=ax; K1.y=yy; K1.z=az; K1.f=want; K1.on=true; } else if(dt>0){ const k=lerp(0.08,0.20,z); K1.x=fol(K1.x,ax,k,dt); K1.y=fol(K1.y,yy,k+0.03,dt); K1.z=fol(K1.z,az,k,dt); K1.f=fol(K1.f,want,k+0.05,dt); }
    T.set(K1.x,K1.y,K1.z); RG.fov=clamp(K1.f,14,62); RG.roll=0; RG.near=0.4; RG.clr=0.7; RG.follow=true; }
  /* on the way to a far jump: a lens rides along AHEAD metres before him, beside his line, and looks back: his face, the fist, the stands behind him. It stays on the side of the trick's lens (he never turns round on the screen), over the dirt, and
     rises over a slower rider who comes between them */
  const AHEAD=4.7, BESIDE=3.0, K2={y:0,up:0,l:0};
  const eyeAt=(D,lat,sd,q)=>{ const l=K1l(D), hw=l+0.9; way(D+AHEAD,clamp(lat+sd*BESIDE,-hw,hw),1.45,q); CAMS.inFloor(q); return q; }, K1l=D=>{ const C=V.C, K=Co(), a=K.atD(C,Math.max(0,D+AHEAD),tA); return a.onStart?5:K.frame(C,a.s,tB).hw; };
  function rideSide(r){ const lat=clamp(r.lat||0,-2.5,2.5), D=r.D||0; let best=-1, bs=-1e9; for(const sd of [-1,1]){ let s=(sd<0?0.4:0)+(S.c2&&S.c2.cs===sd?1.2:0); for(let i=0;i<8;i++){ way(D+i*5,lat,1.15,a1); eyeAt(D+i*5,lat,sd,a2); CAMS.safeWith(a2,0.55,a1.y); s+=(CAMS.sees(a2,a1,0.05)&&!stand(a2,a1)?1:-1.2)-Math.max(0,a2.y-a1.y-0.9)*0.45; } if(s>bs){ bs=s; best=sd; } } return best; }
  function rigRide(dt,snap,E,T,RG,sh){
    const r=rsW(), p=r.pos; if(!p) return; const fresh=snap||sh.k9!==2, D=r.D||0; if(fresh){ sh.k9=2; K2.l=clamp(r.lat||0,-3,3); K2.up=0; } else if(dt>0) K2.l=fol(K2.l,clamp(r.lat||0,-3,3),0.25,dt);
    eyeAt(D,K2.l,S.rs,a2); let up=0; for(let i=0;i<V.rs.length;i++){ const q=V.rs[i]; if(q===r||q.gone||!q.pos) continue; const ex=p.x-a2.x, ez=p.z-a2.z, L2=ex*ex+ez*ez||1, u=clamp(((q.pos.x-a2.x)*ex+(q.pos.z-a2.z)*ez)/L2,0,0.8), d=Math.hypot(a2.x+ex*u-q.pos.x,a2.z+ez*u-q.pos.z), k=clamp((2.6-d)/1.2,0,1)*(1-u); if(k>up) up=k; }
    K2.up=fresh?up:fol(K2.up,up,up>K2.up?0.12:0.5,dt); a3.copy(a2); CAMS.safeWith(a3,0.55,p.y);   /* (number 13, part B: under a bridge with him, not up on it) */ const yT=Math.max(a2.y,a3.y,p.y+0.2)+1.7*K2.up; K2.y=fresh?yT:fol(K2.y,yT,yT>K2.y?0.10:0.30,dt); E.set(a2.x,Math.max(K2.y,a2.y-0.75),a2.z);
    const d=Math.max(2.5,Math.hypot(p.x-E.x,p.y-E.y,p.z-E.z)), want=fovOf(3.9,4.3,d), ay=p.y+0.22; if(fresh||!K1.on){ K1.x=p.x; K1.y=ay; K1.z=p.z; K1.f=want*1.06; K1.on=true; } else if(dt>0){ const v=(r.v||0)*0.05, th=r.th||0; K1.x=fol(K1.x,p.x+Math.cos(th)*v,0.05,dt); K1.y=fol(K1.y,ay,0.09,dt); K1.z=fol(K1.z,p.z+Math.sin(th)*v,0.05,dt); K1.f=fol(K1.f,want,0.35,dt); }
    T.set(K1.x,K1.y,K1.z); RG.fov=clamp(K1.f,20,62); RG.roll=0; RG.near=0.3; RG.clr=0.5; RG.follow=true; }
  function rigSide(dt,snap,E,T,RG,sh){
    const c=S.c2, r=rsW(), p=r.pos; if(!p) return; const X=S.tk.k==="stop"&&S.tl!=null?0.4:S.X, u=sstep(0,1,(sh.t||0)/5), th=r.th||0, fx=Math.cos(th), fz=Math.sin(th), wl=S.tk.k==="wheelie", up=wl?-0.06:0; E.set(c.x+c.fx*0.8*u,c.y+0.2*u,c.z+c.fz*0.8*u);
    const go=(S.tl==null||S.tk.k==="stop"&&JOY.holding())&&X>0&&X<1, lead=S.tk.k==="superman"?-0.25:0.18, ax=p.x+fx*lead, az=p.z+fz*lead, ay=p.y+0.12+up, d=Math.max(3,Math.hypot(ax-E.x,ay-E.y,az-E.z)), h=go?lerp(4.5,wl||S.tk.k==="superman"?3.9:3.45,sstep(0.1,0.5,X)):4.7, want=fovOf(h,h*1.15,d);
    if(snap||!K1.on||sh.k9!==1){ sh.k9=1; K1.x=ax; K1.y=ay; K1.z=az; K1.f=want; K1.on=true; } else if(dt>0){ const v=(r.v||0)*S.q*0.07; K1.x=fol(K1.x,ax+fx*v,0.07,dt); K1.y=fol(K1.y,ay,0.07,dt); K1.z=fol(K1.z,az+fz*v,0.07,dt); K1.f=fol(K1.f,want,0.22,dt); }
    T.set(K1.x,K1.y,K1.z); RG.fov=clamp(K1.f,9,60); RG.roll=0; RG.near=0.4; RG.clr=0.7; RG.follow=true; }

  /* once a frame, after the riders: the fire and the flashes */
  function frame(dt,tw){ if(!FL) return; if(V.mode==="gate"||prime>0){ if(V.mode!=="gate") prime--; else prime=Math.min(prime,1); FL.me.visible=true; for(let j=0;j<NJ;j++) FL.J[j].set(0,0,0,0); FL.U.uFl.value=0; return; }   /* (at the gate, with nothing to see: the shader is ready long before it is needed) */
    const t=ctS(), on=!!S&&!S.late&&!S.lo&&t>-2.9&&t<11.5&&V.mode==="race"; if(!on){ if(FL.me.visible) FL.me.visible=false; return; }
    FL.me.visible=true; FL.U.uT.value=(S.ct/1000)%600; fire(t); if(dt>0) roar(t); FL.U.uFl.value=t>-1.2?1-sstep(6,11,t):0; }
  const hot=()=>!!(S&&!S.late&&ctS()>-1.9);

  /* ---------------- the rider's part of the trick (r3d-rider-pose.js calls it with the pelvis P, its frame Rp and the targets o, all in the bike's frame; +X forward, +Y up, +Z right) ---------------- */
  const m1=new Float64Array(9), m2=new Float64Array(9), m3=new Float64Array(9);
  const mm=(A,B,O)=>{ for(let r=0;r<3;r++) for(let c=0;c<3;c++) O[r*3+c]=A[r*3]*B[c]+A[r*3+1]*B[3+c]+A[r*3+2]*B[6+c]; };
  function pelvis(Rp,pitch,roll,yaw){ let c=Math.cos(-pitch), s=Math.sin(-pitch); m1[0]=c; m1[1]=-s; m1[2]=0; m1[3]=s; m1[4]=c; m1[5]=0; m1[6]=0; m1[7]=0; m1[8]=1; c=Math.cos(roll); s=Math.sin(roll); m2[0]=1; m2[1]=0; m2[2]=0; m2[3]=0; m2[4]=c; m2[5]=-s; m2[6]=0; m2[7]=s; m2[8]=c; mm(m2,m1,m3); c=Math.cos(yaw); s=Math.sin(yaw); m1[0]=c; m1[1]=0; m1[2]=s; m1[3]=0; m1[4]=1; m1[5]=0; m1[6]=-s; m1[7]=0; m1[8]=c; mm(m1,m3,Rp); }
  const bez=(a,b,c,e)=>(1-e)*(1-e)*a+2*e*(1-e)*b+e*e*c;
  function foot(o,L,e,bx,by,bz,x,y,z){ const i=L?0:3; o.foot[i]=bez(o.foot[i],bx,x,e); o.foot[i+1]=bez(o.foot[i+1],by,y,e); o.foot[i+2]=bez(o.foot[i+2],bz,z,e); }
  function hand(o,L,e,x,y,z,px,py,pz){ const i=L?0:1, k=i*3; o.rel[i]=e; o.relT[k]=x; o.relT[k+1]=y; o.relT[k+2]=z; o.relP[k]=px; o.relP[k+1]=py; o.relP[k+2]=pz; }
  const PQ={pp:0,pr:0,py:0};
  TRK.fn=function(P,Rp,o,k){
    const e=k.a, f=k.fist*(1-e), cs=k.cs; let pp=o.pitch*(o.pvS||0.28), pr=o.roll*0.30, py=0;
    if(e>0.0005){ o.trk=e;
      if(k.k==="superman"){ P[0]=lerp(P[0],-0.68,e); P[1]=lerp(P[1],1.60,e); P[2]=lerp(P[2],0,e); pp=lerp(pp,1.22,e); pr*=1-e; o.pitch=lerp(o.pitch,0.26,e); o.roll*=1-e; o.hpitch=lerp(o.hpitch,-1.02,e);
        foot(o,true,e,-0.80,0.98,-0.62,-1.50,1.70,-0.10); foot(o,false,e,-0.80,0.98,0.62,-1.50,1.70,0.10); o.kneeAim*=1-e; o.kneeB=0.9*e; o.kneeU=-0.9*e; o.toe[0]=lerp(o.toe[0],1.15,e); o.toe[1]=lerp(o.toe[1],1.15,e); }
      else if(k.k==="heel"){ P[0]=lerp(P[0],-0.20,e); P[1]=lerp(P[1],1.14,e); P[2]=lerp(P[2],0,e); pp=lerp(pp,-0.30,e); pr*=1-e; o.pitch=lerp(o.pitch,0.12,e); o.roll*=1-0.7*e; o.hpitch=lerp(o.hpitch,0.14,e);
        const c=1-0.05*Math.sin(clamp((e-0.8)*5,0,1)*PI); foot(o,true,e,0.36,1.02,-0.92,0.50,1.50,-0.075*c); foot(o,false,e,0.36,1.02,0.92,0.50,1.50,0.075*c); o.kneeAim*=1-e; o.kneeOut=lerp(o.kneeOut,1.5,e); o.kneeB=0.55*e; o.kneeU=0.35*e; o.toe[0]=lerp(o.toe[0],-0.55,e); o.toe[1]=lerp(o.toe[1],-0.55,e); o.toeOut=lerp(o.toeOut,0.1,e); }
      else if(k.k==="nohand"){ P[0]=lerp(P[0],-0.33,e); P[1]=lerp(P[1],1.11,e); P[2]=lerp(P[2],0,e); pp=lerp(pp,-0.16,e); pr*=1-e; o.pitch=lerp(o.pitch,-0.26,e); o.roll*=1-0.6*e; o.hpitch=lerp(o.hpitch,0.02,e);
        hand(o,true,e,-0.52,1.98,-0.60,-0.3,0.1,-1); hand(o,false,e,-0.40,2.00,0.60,-0.3,0.1,1); o.kneeAim=lerp(o.kneeAim,1,e); }
      else if(k.k==="nac"){ const L=cs>0, s=cs; P[0]=lerp(P[0],-0.36,e); P[1]=lerp(P[1],1.26,e); P[2]=lerp(P[2],s*0.17,e); pp=lerp(pp,0.62,e); pr=lerp(pr,-s*0.32,e); py=s*0.75*e; o.pitch=lerp(o.pitch,0.72,e); o.roll=lerp(o.roll,s*0.22,e); o.hpitch=lerp(o.hpitch,-0.85,e); o.hyaw=lerp(o.hyaw,-s*0.55,e); o.yaw=lerp(o.yaw,-s*0.45,e);
        foot(o,L,e,-1.20,2.00,-s*0.42,-0.86,1.04,s*0.72); const j=L?0:1; o.kneeAim=lerp(o.kneeAim,0.25,e); o.kneeB=0.5*e; o.toe[j]=lerp(o.toe[j],0.75,e); }
      else { PQ.pp=pp; PQ.pr=pr; PQ.py=py; airPose(k.k,P,o,e,cs,PQ); pp=PQ.pp; pr=PQ.pr; py=PQ.py; }   /* number 31: one hand, both feet, can-can ... */
      pelvis(Rp,pp,pr,py); }
    if(f>0.002){ /* the fist in the air (the left hand: the right one stays on the gas) */
      const b=Math.sin(k.t*17)*0.055; o.pitch=lerp(o.pitch,0.34,f*0.75); P[1]+=0.03*f; pp=lerp(pp,0.10,f*0.7); pelvis(Rp,pp,pr,py); o.hpitch=lerp(o.hpitch,-0.30,f); o.hyaw=lerp(o.hyaw,0.30*-cs,f*0.8); const up=0.585+b; hand(o,true,f,0.04+b*0.4,up*o.uy,up*o.uz-0.07,-0.30,-0.1,-1); o.relS[0]=1; } };

  const takes=()=>{ const tm=o.tm(); return !!tm&&tm.v===4&&o.motion()!=="off"&&!(S&&S.late)&&!!placed; };   /* the winner's crossing will be this show's picture (v 4: the race that knows its flag ahead; an old saved race of an earlier kind keeps the director's line shot) */
  return {get on(){ return !!(S&&S.on); },takes,keeps:i=>!!(S&&!S.late&&i===S.w&&S.tl==null),get tl(){ return S?S.tl:null; },joy:JOY,reset,clock,after,time,att,hold,lift,state,frame,hot,
    info:()=>S?{on:S.on?S.shot:"",late:S.late,t:+ctS().toFixed(2),seat:S.seat,k:S.tk?S.tk.k:"",p:S.p?S.p.k+" "+(S.p.D-S.DL).toFixed(0)+" m "+S.p.t.toFixed(2)+" s":"",px:+S.px.toFixed(2),d:S.tk?+(S.tk.D-S.DL).toFixed(1):null,air:S.tk?+S.tk.t.toFixed(2):0,clr:S.tk?+S.tk.clr.toFixed(2):0,wq:+S.wq.toFixed(2),X:+S.X.toFixed(2),e:+(TK.w>0?TK.e:0).toFixed(2),fist:+S.fist.toFixed(2),tl:S.tl!=null?+((S.tl-S.tf)/1000).toFixed(2):null,c1:S.c1?{s:+S.c1.s.toFixed(2),h:+(S.c1.y-S.c1.ly).toFixed(1),from:+S.c1.from.toFixed(0)}:null,c2:S.c2?{s:+S.c2.s.toFixed(1),d:+S.c2.d.toFixed(1),cs:S.c2.cs,ln:+S.c2.ln.toFixed(1)}:null,home:S.home.length,joy:JOY.info(),jets:FL&&FL.jets?FL.jets.filter(j=>j.ok).length:0,log:S.log}:null};
}
