/* MOTOCROSS WAR 3D - THE FINISH LINE (number 12 of the CEO's list of 27, brief 83; the CEO, 2026-12-23: "The camera should show the riders crossing the checkered flag with the fire coming out and the crowd up.
   The first place rider should do a trick and the camera should show an action shot"). VIEW ONLY: the order, the times and the results are the model's; everything here happens to the picture, on the race clock.
   WHAT HAPPENS (seconds from the winner's flag; the view knows the winner and his time about 4 s before the line, tm.flag / tm.win):
     -2.6  THE PLANTED LENS (the CEO, 2026-12-26 and 27: "you shouldn't be following the first place guy after. You just have to set up ... an action camera near the finish line"; "you don't get to see the full bike trick at the
           finish line. Keep zooming in, zooming out"): it stands beside the place where they land from the finish-line jump (pickLine()), looks back at the line, the banner, the flag and the fires, never zooms and never leaves
           (r3d-linecam.js). The solo TV page takes its timing table out of the picture for this shot: o.onShot.
     then  THE TRICK over that jump, all of it, from the lip to the landing (stage(): the flight over the line, or the one right behind it; what he does: r3d-joy.js). Where a track has no jump there: a wheelie over the line on a flat straight,
           or his hands off the bars as he crosses. His body only: his way and his time are the model's until the flag.
     then  everybody behind him, over the same jump, into the same lens (every rider home gets his own burst of fire for the first 9 s), until nobody is due; what the winner does further on is his own business (r3d-exit.js, r3d-joy.js).
   The camera shows it in the Director mode; with a camera of his own choice (Chase, Onboard ...) a person keeps his rider, unless his rider is the winner. The fire, the crowd and the trick happen either way.
   The results come when they always did (the pages wait for the last rider on the race clock, not for this).
   THE HAND-OVER for what the riders do after the race (number 13, brief 86): after(i, ...) below is every rider's drawn progress past his own flag, and nothing else moves him; F.tl = the race time (ms) at which the winner's trick is over
   (null: not yet), F.on = the show has the picture (VIEW.show); from then on he is an ordinary rider who cools down.
   createFinish({view, cams, riders, scene, tm, walk, key, motion, lo, onShot}) -> F: reset(), clock(ct), after(...), time(i), att(i, r), hold(i, B, roll, yaw, pz), lift(i, a, dt), state(i, r, st), frame(dt, tw), hot(), info(). Nothing is allocated per frame. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {clamp,sstep,clearDist,pfbm,rngf} from "./r3d-util.js";
import {BIKE} from "./r3d-bike.js";
import {lineRig,nextIn,nextMan,due,canSee,who,fovOf,emptyFor} from "./r3d-linecam.js";   /* the action camera at the line */
import {flightOf} from "./r3d-jumps.js";   /* N8: the flight he really has */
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
    const w=V.rs.findIndex(r=>r.seat===tm.win), t=(ct-tm.flag)/1000; S={tm,tf:tm.flag,ct,w,seat:tm.win,late:w<0||t>0.9||o.motion()==="off",lo:o.motion()!=="full",DL:Co().lapStartD(V.C,tm.L+1),x:null,lct:ct,q:1,tl:null,tk:null,p:null,cur:null,pd:false,px:0,go:false,st:null,c1:null,aT:null,hm:false,home:[],job:null,fp:null,on:false,ph:0,shot:"",end:0,t0:0,air:false,X:0,lift:0,fist:0,log:null};
    TK.w=TK.e=TK.fist=0; ATT.on=false; if(!S.late){ JOY.begin(S,tm); S.job=plan(tm); } }   /* (nothing is left of a trick that a Skip cut short in the race before) */
  /* the search for the two lenses looks through 64 to 144 places: 2 of them a frame, 4 from 3.6 s before the flag on (all in one frame it was a tenth of a second on a stick, outdoors); whatever is left at 2.75 s before the flag at once */
  function work(t){ try{ for(let n=t>-2.75?1e4:t>-3.6?4:2;n-->0;) if(S.job.next().done){ S.job=null; break; } }catch(e){ S.job=null; S.late=true; if(GL.console) console.warn("mxwar: the finish",e); } return !S.job&&!S.late; }
  /* a point of a rider's way (race distance D, lateral lat), h over the bike's ground point: in a jump's arc the arc */
  function way(D,lat,h,out){ const C=V.C, K=Co(), l=K.atD(C,Math.max(0,D),tA), f=l.onStart?K.startFrame(C,Math.max(0,D),tB):K.frame(C,l.s,tB); let y=l.onStart?(f.y||0):K.ground(C,l.s,lat); const th=f.th, x=f.x, z=f.z; if(!l.onStart){ const a=K.airAt(C,l.s); if(a&&a.y>y) y=a.y; const P=S&&S.pf, x=P?D-P.D0:-1; if(P&&x>=0&&x<=P.d) y=P.ya+x*P.tan-G*x*x/(2*P.v*P.v); } return out.set(x-Math.sin(th)*lat,y+h,z+Math.cos(th)*lat); }
  /* the stage: the flight at the line he does his trick in: over the line, or right behind it (its lip at most 14 m after it): d the lip, e the landing (metres from the line, negative: before it), t its seconds, clr how far it clears the dirt.
     The highest and longest wins, one that carries him over the line before all others */
  const back=A=>A.a>V.C.L-70?A.a-V.C.L:A.a;
  /* N8: the flight he REALLY has over A (jumpArc in race3d.js): the schedule's speed at the lip in his own ratio to it, inside the jump's limits, through the same flightOf: it is longer than the ramp's design where he comes faster (High Point: 21 m for 11) */
  function predict(A,lat,r){ const C=V.C, K=Co(), rt=C.rate||1, d=back(A), Dl=Math.max(0,S.DL+d), vs=Math.max(1,K.vOfD(C,Dl)), q=r&&r.pos?clamp((r.vi>0?r.vi:r.v||0)/Math.max(1,K.vOfD(C,Math.max(0,r.D||0))),0.55,1.35):1, v=clamp(clamp(K.vOfD(C,Dl+2.5)/vs,0.85,1.18)*vs*q,0.55*A.vx*rt,1.2*A.vx*rt); let p=null; try{ p=flightOf(C,A,lat,v,A.b-A.a,0,0.99,1.01); }catch(e){ p=null; }
    return p&&p.d>1&&p.v>1&&isFinite(p.d)&&isFinite(p.tan)?p:{d:A.b-A.a,tan:A.tan,v:A.vx,ya:A.ya}; }
  function clear(A,P,lat){ const C=V.C, K=Co(); let c=9; for(let q=3;q<=7;q++){ const x=P.d*q/10; c=Math.min(c,P.ya+x*P.tan-G*x*x/(2*P.v*P.v)-K.ground(C,K.wrap(C,A.a+x),lat)); } return c; }
  function stage(lat,r){ const C=V.C; let best=null, bs=-1e9;
    for(const A of C.arcs){ const d=back(A), len=A.b-A.a, t=len/A.vx, e=d+len; if(!(d>-34&&d<14.5&&e>-4&&t>=0.62)) continue; const c=clear(A,{d:len,ya:A.ya,tan:A.tan,v:A.vx},lat); if(c<0.25) continue; const P=predict(A,lat,r);   /* (whether there is a flight and what he does in it stay the ramp's: where he really comes down is P) */
      if(C.arcs.some(B=>B!==A&&back(B)<d&&back(B)+(B.b-B.a)>d-1)) continue;   /* (the jump before it may carry him right onto this one's lip: RedBud's finish table) */
      const sc=0.6*Math.min(t,1.5)+0.25*Math.min(1,c/2)+(d<0&&e>0?0.55:d>=0?0.5-0.022*d:0.25); if(sc>bs){ bs=sc; best={A,d,e:d+P.d,len:P.d,t,clr:c,pf:P}; } }
    return best; }
  /* m metres of flat, straight road from d on (metres from the line) */
  const flat=(d,m,lat)=>{ const C=V.C, K=Co(); for(let q=0;q<=m;q+=2){ const s=K.wrap(C,d+q), f=K.frame(C,s,tB); if(f.tag||Math.abs(f.k)>=1/30||K.airAt(C,s)||Math.abs(K.ground(C,K.wrap(C,s+2),lat)-K.ground(C,s,lat))>=0.26) return false; } return true; };
  function* plan(tm){
    const C=V.C, r=rsW(), lat=clamp(r.lat||0,-2.5,2.5), FK=GL.__mxTrick, st=stage(lat,r), Z=stops();   /* (__mxTrick: the tests ask for one) */
    S.pf=st?{D0:S.DL+st.d,d:st.len,ya:st.pf.ya,tan:st.pf.tan,v:st.pf.v}:null;
    if(st){ const k=FK||JOY.over(st.t,st.clr); if(k) S.p={k,D:S.DL+st.d,len:st.len,t:st.t,clr:st.clr,A:st.A,air:true,cs:1}; }
    /* no jump there: a wheelie over the line, from 14 m before it, when he has the time and the road is flat; or what his hands do as he crosses (JOY.way) */
    let g=null; if(!st) for(const d of [-14,-10,-17,-6]) if(!g&&flat(d,17,lat)) g={d,len:flat(d,23,lat)?22:16};
    const md=FK&&!st?"wheel":JOY.mode({air:null,wheel:!!g&&JOY.gap>1.2,stop:Z.length>0});
    if(md==="wheel"&&g){ const w=JOY.WHEEL[JOY.wheel()]; S.tk={k:"wheelie",D:S.DL+g.d,len:Math.min(Math.max(w.len,15),g.len),up:w.up,t:1.7,clr:0,A:null,air:false}; }
    else if(md==="stop"&&Z.length){ JOY.stop(); JOY.side=-way0(); S.tk={k:"stop",D:S.DL+Z[0],len:3,t:9,clr:0,A:null,air:false,dx:Z[0]}; }
    else S.tk={k:"fist",D:S.DL+10,len:36,t:1.2,clr:0,A:null,air:false};
    const Q=st||(S.tk.k==="wheelie"?{d:g.d+3,e:g.d+S.tk.len-1,low:true}:{d:-7,e:5,low:true}); S.st=Q; S.c1=yield* pickLine(lat,Q); if(!S.c1) S.c1=yield* pickCross(lat);
    S.tk.cs=S.c1?S.c1.cs:1; if(S.p) S.p.cs=S.tk.cs; S.cur=S.tk; JOY.commit(); bigFlag(1.5); VS.fill(0); VA.fill(0); if(S.c1){ S.c1.vs=VS; S.c1.va=VA; S.c1.wi=S.w; } }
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
  /* the planted lens: beside or beyond the place where they land, low, so that he flies at it. It must see him come, take off, fly and land (sight lines past the dirt, the arch, the flagger's stand, the fires); he is seen from ahead and a little from the
     side, big at the top of his flight, no other lane runs through the picture; the one angle it keeps follows from the nearest point of his flight (r3d-linecam.js fovOf()) */
  function* pickLine(lat,st){
    const C=V.C, K=Co(), fin=V.world.fin, fa=fin.flagAt, f0=K.frame(C,0,{}), c0=Math.cos(f0.th), n0=Math.sin(f0.th), lip=st.d, land=st.e, rw0=rsW(), vpk=clamp(st.pf?st.pf.v:(rw0&&rw0.v)||11,8,45), P=[], W=[], add=(d,h,w)=>{ P.push(way(S.DL+d,lat,h,new V3())); W.push(w); };
    S.fp={x:fa.x-c0*fin.side*1.2,y:fa.y+2.35,z:fa.z-n0*fin.side*1.2}; const lw=st.low&&!st.A?2:1; for(const q of [22,16,11,7,3.5]) add(lip-q,1.1,(q>12?0.35:0.7)*lw);   /* (no jump: the way in is all there is to see before the line, and the next men come along it: at Budds Creek the lens saw it only from 10 m before the line, and each of them was hidden for 1.7 s) */ const n=P.length; for(let q=0;q<=5;q++) add(lip+(land-lip)*q/5,1.2,1.5); add(land+3,1.1,0.7);
    const all=W.reduce((a,b)=>a+b,0), M=P[n+2], N=P[n+5], ml=Math.hypot(N.x-P[n].x,N.z-P[n].z)||1, ux=(N.x-P[n].x)/ml, uz=(N.z-P[n].z)/ml, rd=lip>=0?lip/2:land<=0?land:0, R=way(S.DL+rd,lat,0,new V3()), H=way(S.DL+land+2.5,lat,1.1,new V3()), fl=K.frame(C,K.wrap(C,land),{}), ct=Math.cos(fl.th), sn=Math.sin(fl.th), lf=fl.hw+2.6;
    const lanes=p=>{ let c=0; for(let q=n;q<n+6;q++){ const dx=P[q].x-p.x, dz=P[q].z-p.z, d=Math.hypot(dx,dz); for(let u=1;u<d-fl.hw-1.2;u+=1.4) if(clearDist(C,p.x+dx*u/d,p.z+dz*u/d)<0.2){ c++; break; } } return c/6; };   /* (does another lane run between the lens and him? Its riders would pass through the picture three times as big as he is) */
    const jet=q=>{ let c=0; if(!FL||!FL.jets) return 0; for(let i=n;i<n+6;i++) for(const j of FL.jets) if(j.ok&&post(q,P[i],j.x,j.z,0.95,j.y+6)){ c++; break; } return c/6; };
    const pl=[]; for(const al of [5,8,2,11,14,-1.5]) for(const sd of [1,-1]) for(const off of [1.5,3,5,7.5,10.5]) pl.push([al,sd*(fl.hw+off),sd,off]); for(const al of [13,17,21]) for(const l of [0,3,-3]) pl.push([al,l,l<0?-1:1,-1]);   /* (the last ones: straight ahead of him, where the road turns away behind the landing) */
    /* N8: how fast the lens must turn at the worst moment of the shot (rad/s): his speed across the line of sight over the distance, along the whole way from 22 m before the lip to past the landing */
    const turnRate=p=>{ let m=0; for(let q=0;q<P.length;q++){ const dx=P[q].x-p.x, dz=P[q].z-p.z, d=Math.max(2,Math.hypot(dx,dz)), k=(dx*ct+dz*sn)/d; m=Math.max(m,vpk*Math.sqrt(Math.max(0,1-k*k))/d); } return m; };
    /* N8 step 2: every metre of his way from 8 m before the line... of the lip to 4 m past the landing, at three heights: a leg, a board or a flame before him close to the line rules the place out, elsewhere it costs */
    const DP=[], DN=[]; for(let d=Math.min(lip,0)-8;d<=Math.max(land,0)+4;d++) for(const h of [0.5,1.2,1.9]){ DP.push(way(S.DL+d,lat,h,new V3())); DN.push(Math.abs(d)<=3); }
    const dense=q=>{ let hid=0, bad=false; for(let i=0;i<DP.length;i++){ let h=stand(q,DP[i])||!CAMS.sees(q,DP[i],0.12); if(!h&&DN[i]&&FL&&FL.jets) for(const j of FL.jets) if(j.ok&&post(q,DP[i],j.x,j.z,0.95,j.y+6)){ h=true; break; } if(h){ hid++; if(DN[i]) bad=true; } } return (hid/DP.length)*3+(bad?4:0); };
    let best=null, bs=-1e9;
    for(const [al,l,sd,off] of pl){ const p=CAMS.inFloor({x:fl.x+ct*al-sn*l,z:fl.z+sn*al+ct*l}); let dn=1e9; for(let q=n;q<n+6;q++) dn=Math.min(dn,Math.hypot(P[q].x-p.x,P[q].z-p.z)); if(dn<5.2||dn>20) continue; const cd=clearDist(C,p.x,p.z)-0.1; if(off<0&&cd<0.95) continue;
      const dm=Math.hypot(p.x-M.x,p.z-M.z), cs=((p.x-M.x)*ux+(p.z-M.z)*uz)/dm, dl=Math.hypot(p.x-N.x,p.z-N.z), rate=turnRate(p), g0=CAMS.terrainAt(p.x,p.z,fl.y), A=Math.abs(l); if(cs<0.05) continue; let ln=-1;
      const base=1.7*Math.exp(-Math.pow((cs-0.78)/0.32,2))-Math.max(0,dm/dn-1.5)*0.9-Math.abs(dn-8)*0.09-Math.max(0,rate-1.5)*1.5-tight(cd)+(sd===-fin.side?0.3:0);
      for(const h of [1.0,1.6,2.4,3.6,5.0]){ if(h<minH(cd)) continue; const q=CAMS.safeCam(new V3(p.x,g0+h,p.z),0.6), s=seesW(q,P,W)/all; let v=base+9*s-(q.y-g0)*0.20; if(v<=bs) continue;
        if(C.kind!=="stadium"&&A>lf+0.2){ const t=(A-lf)/Math.max(0.5,A-lat*(l<0?-1:1)), y=q.y+(M.y-0.85-q.y)*t-CAMS.terrainAt(fl.x-sn*(l<0?-1:1)*lf,fl.z+ct*(l<0?-1:1)*lf,fl.y||0); v-=clamp((1.3-y)/0.4,0,1)*2.4; }   /* (outdoors: does a fence, 1.25 m high, hide his wheels?) */
        if(CAMS.sees(q,S.fp,0.1)) v+=0.6; v-=1.1*jet(q); if(v<=bs) continue; if(ln<0) ln=lanes(p); v-=1.3*ln; if(v>bs) v-=dense(q); if(v>bs){ bs=v; best={x:q.x,y:q.y,z:q.z,s,cs:sd,dn:Math.min.apply(null,P.slice(n,n+6).map(w=>Math.hypot(w.x-q.x,w.y-q.y,w.z-q.z))),al,off,ln,cv:cs,rate,h:q.y-g0}; } if(s>0.985) break; } yield; }
    if(!best||best.s<0.45) return null;
    const b=Math.atan2(R.z-best.z,R.x-best.x), hd=yaw(H.x,H.z,best,b); best.lx=R.x; best.lz=R.z; best.ly=R.y; best.fx=c0; best.fz=n0; best.hw=f0.hw; best.bh=st.low?3.7:4.2; best.bw=st.low?4.2:4.6; if(st.low&&!st.A&&S.tk.k!=="wheelie"){ const L0=way(S.DL,lat,1.0,a1), dL=Math.hypot(L0.x-best.x,L0.y-best.y,L0.z-best.z), k=Math.min(1,4.2*best.dn/(best.bh*Math.max(1,dL))); best.bh*=k; best.bw*=k; best.kL=+k.toFixed(2); }   /* (no jump: he fills more than a third of the picture's height as he crosses the line, the nearest he comes is beyond it; 1.7 m of man and bike in 4.2 m: he is seldom just where he was planned to cross, at Unadilla a third of a metre off made it 0.31) */ best.lip=lip; best.land=land; best.as=hd<0?-1:1; best.ah=Math.abs(hd);
    let e1=land+1.5; for(let d=land+1.5;d<=land+9;d+=0.5){ const p=way(S.DL+d,lat,1.1,a1); if(Math.abs(yaw(p.x,p.z,best,b)-hd)>0.42||Math.hypot(p.x-best.x,p.z-best.z)<2.6) break; e1=d; } best.pts=[]; for(const d of [-18,-12,-6,0,6,12]) for(const l2 of [-1.8,0,1.8]){ const p=way(S.DL+d,clamp(lat+l2,-3,3),1.0,a1); best.pts.push(p.x,p.y,p.z); } best.e1=e1; best.e2=land+1.5;
    /* N8: from how far before the lip he can be seen, for good, and the lens may turn to him: the shot begins there (not before 2.6 s) */
    { const as0=asp(), fv=fovOf(best,as0), hv0=fv/R2D/2, hh0=Math.atan(Math.tan(hv0)*as0), qs=[22,16,11,7,3.5]; let sg=0; for(let i=n-1;i>=0;i--){ const y=yaw(P[i].x,P[i].z,best,b); if(stand(best,P[i])||!CAMS.sees(best,P[i],0.12)||!(best.as>0?y<=best.ah+hh0*0.8:y>=-best.ah-hh0*0.8)) break; sg=qs[i]; } best.sight=sg; best.free=sg>0; }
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
  const share=(k,r,D)=>{ const J=r.jF||r.jR, len=k.air&&J&&J.d>0&&J.A===k.A?J.d:k.len; return (D-(k.D-wl()/2))/(len+(k.air?wl():0)); };   /* where in a trick's stretch he is: 0 the lip, 1 the landing */
  const secTo=(to,D)=>{ const K=Co(), C=V.C; return K.tOfD(C,Math.max(0,to))-K.tOfD(C,Math.max(0,D)); };   /* the seconds of the course from D to a point */
  const ease=(X,k)=>sstep(0.05,0.36,X)*(1-sstep(k==="whip"?0.58:0.64,k==="whip"?0.90:0.92,X));   /* how far out the trick is */
  function direct(t,r){
    const k=S.tk, D=r.D||0; TK.w=0; S.X=0; S.cur=k;
    const pe=!!S.p&&!S.pd;   /* (the flight at the line is still before him) */
    if(k&&k.k==="stop"&&S.tl==null&&!pe&&t>0.12&&!r.air&&!r.onStart){ S.tl=S.ct; S.q=1; JOY.halt(k.dx); }   /* (number 31: he shuts the gas; r3d-exit.js rolls him to his place at the side) */
    if(k&&k.k==="fist"&&S.tl==null&&!pe&&t>0.12&&!r.air&&!r.onStart){ S.tl=S.ct; S.q=1; }   /* (number 31: nothing more to show: he shuts the gas right here, as most winners do, and rolls: r3d-exit.js) */
    if(S.p&&!S.pd){ const X=share(S.p,r,D); S.px=X; if(X>=1||t>4.5){ S.pd=true; TK.e=0; } else if(X>=0){ S.cur=S.p; TK.e=ease(X,S.p.k); TK.w=1; } }   /* over the line */
    if(!(TK.w>0)&&!pe&&k&&S.tl==null&&(t>=0||k.D<S.DL)){ const X=share(k,r,D); S.X=X;
      if(X>=0&&k.k!=="stop") S.go=true;
      if(X>=0&&X<1&&k.k!=="stop"){ TK.e=ease(X,k.k); TK.w=1; }
      else if(X>=1&&t>0){ S.tl=S.ct; TK.e=0; if(k.k==="stop") JOY.giveUp(); }   /* (no slow motion any more: the lens stands still and others ride in the same picture; the replays have it) */
      if(S.tl==null&&t>14) S.tl=S.ct; }   /* (never waits for ever) */
    /* number 31: his hands and his head on the way, in the wheelie and after it: r3d-joy.js (it was a pumping fist, always) */
    const ta=S.tl!=null?(S.ct-S.tl)/1000:-1, tj=pe?secTo(S.p.D,D):k&&S.tl==null?k.k==="fist"?9:secTo(k.D,D)-(k.k==="stop"?1.6:0):0; if(!r.ex){ const c=CTX; c.fin=true; c.t=t; c.calm=lipIn(r); c.lean=Math.abs(r.lean||0); c.air=!!r.air; c.ta=ta; c.tj=tj; c.X=S.X; c.wheel=!!k&&k.k==="wheelie"; c.u=0; c.v=r.v||0; c.open=!S.p&&!!k&&k.k!=="wheelie"&&JOY.gap>0.6; c.lo=!S.p&&!!S.st&&!!S.st.low&&!S.st.A&&!!S.c1&&!!k&&k.k!=="wheelie"; c.tE=c.lo?((nextIn(V)<2?Math.min(S.c1.e1,S.c1.land+3):S.c1.e1)-(D-S.DL))/Math.max(4,r.v||0):0; JOY.tick(clamp(S.dct,0,200)/1000,c); }   /* (tE: seconds until the lens lets him go) */
    show(t,r); }
  const CTX={fin:true,t:0,calm:9,lean:0,air:false,ta:-1,tj:0,X:0,wheel:false,u:0,v:0,open:false,lo:false,tE:0};
  /* the seconds of road before the next lip as he rides now */
  function lipIn(r){ const C=V.C, K=Co(), s=r.s||0; let m=99; for(let q=0;q<C.arcs.length;q++){ let d=K.wrap(C,C.arcs[q].a-s)-wl()/2; if(d>C.L-1.5) d=0; if(d<m) m=d; } if(r.onStart) return 0; return m/Math.max(4,r.v||8); }
  const time=i=>S&&i===S.w&&!S.late?S.q:1;

  /* the bike's own part of the trick (roll + = to the right, yaw + = the nose to the left): a whip lies down toward the lens and its tail swings out; the others only tip a little */
  function att(i,r){ const c=S&&S.cur; if(!c||S.late||i!==S.w||!(TK.w>0)||!c.air) return null; const k=c.k, e=TK.e, s=c.cs; r.whS=0; ATT.on=true;
    if(k==="whip"){ const b=clamp(0.56+(c.t-0.62)*1.1,0.56,1)*clamp(0.84+c.clr*0.25,0.84,1); ATT.roll=s*1.08*b*e; ATT.yaw=-s*0.62*b*e; ATT.pz=0.05*e; }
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
  function stop(why,nx){ if(!S||!S.on) return; S.on=false; S.shot=""; told(""); (S.log||(S.log=[])).push([+ctS().toFixed(2),"end "+(why||"")]);
    const r=nx>=0?V.rs[nx]:null; if(r&&r.pos&&!r.gone&&!r.crash&&nx!==S.w) CAMS.setShot({type:"chase",subj:nx,pri:8.6,min:2.5,max:60,why:"next",reason:"the next man home"}); else CAMS.pickShot(true); }   /* (nx: while the lens waits, the picture rides with the next man home: there is always a man in it) */
  /* what he does at the line is over, and he has landed and rolled out: seconds since then (-1: not yet) */
  const acted=t=>{ if(S.p&&!S.pd||S.tk.k==="wheelie"&&S.tl==null||t<0.7) return -1; if(S.aT==null) S.aT=S.ct; return (S.ct-S.aT)/1000; };
  function show(t,r){ const w=S.on?who():-1, sh=CAMS.shot; JOY.seen=S.on?w===S.w:S.done||t>1; if(w>=0&&sh&&sh.own===own) sh.subj=w; show1(t,r); }   /* (the lens says whom it is on: the focus is on him) */
  const HM={told,eye:c=>eye(c),hold:t=>!!(S&&S.on&&!S.done&&t<4.6&&!(acted(t)>0.7)),line:()=>!!(S&&!S.done&&(S.on||S.rest))};   /* (line: the whole wave is this lens': the director does not take the line over, r3d-director.js) */
  /* THE LENS' EYES (r3d-linecam.js pick()): which riders it really sees from where it stands, past the dirt, the hills and the arch (a post of the flagger's stand hides a piece of a man, not the man); five a frame, all of them when the shot begins */
  const VS=new Uint8Array(64), VA=new Uint8Array(64), LE=new V3(), LP=new V3(), LQ=new V3(); let vsK=0;
  function look(c,all){ const rs=V.rs, n=Math.min(VS.length,rs.length); if(!c||!n) return; LE.set(c.x,c.y,c.z); for(let q=all?n:5;q-->0;){ const i=vsK=(vsK+1)%n, r=rs[i]; let s=0; if(r&&r.pos&&!r.gone){ LP.set(r.pos.x,r.pos.y+0.9,r.pos.z); const d=Math.hypot(LP.x-LE.x,LP.z-LE.z); if(d>1.5&&d<200) s=CAMS.sees(LE,LP,0.12)?1:0; } VS[i]=s;
    let k=s; if(s&&S){ const dl=S.DL-(r.D||0); if(dl>3&&dl<60){ const D=r.D||0, la=r.lat||0; k=CAMS.sees(LE,way(D+Math.min(6,dl-1),la,0.9,LQ),0.12)&&CAMS.sees(LE,way(D+Math.min(12,dl-1),la,0.9,LQ),0.12)?1:0; } } VA[i]=k; } }   /* (VA: he stays in sight on his way to the line: at Daytona the face of the finish jump hid the next man for 1.2 s, and the lens had already left the one before him to wait for him) */
  const shot0=()=>{ S.on=true; look(S.c1,true); cut("finish",{type:"show",max:5,cam:eye(S.c1),pts:S.c1.pts,rig:rigCross}); };
  /* ONE SHOT FOR THE WHOLE WAVE (the CEO, 2026-12-26: "they also have to show all the other guys coming up over the finish line"; 2026-12-27: "Keep zooming in, zooming out"): from the winner until nobody comes any more the picture
     is this lens', and no other camera cuts in (no other look at the line, no story, nobody riding along with the winner: V.lineKeep). It lets the picture go only when it has had nobody in it for 0.35 s and nobody is due within 2.6 s,
     or nobody is due within 20 s; meanwhile the picture rides with the next man home, and the lens comes back 2.4 s before he is at the line. */
  function show1(t,r){
    if(V.dir&&V.dir.on){ S.hm=true; return; }
    if(S.hm){ S.hm=false; if(S.on&&!S.done){ S.done=true; stop("home"); } return; }   /* (number 38: they are across) */
    if(S.done||t<T_IN) return; if(S.c1&&(S.on||S.rest)) look(S.c1,false);
    if(!S.on){ if(S.rest){ const k=nextMan(V), q=k>=0?V.rs[k]:null, d=q?due(V,q):1e9; if(t<40&&d<=2.4&&(t-S.rT>=2&&canSee(V,S.c1,k)||d<=0.8)&&mayShow()) shot0(); else if(t>=40) S.done=true; return; }   /* (N8 step 2: the lens went back to the director because nobody was in its picture: it comes back when the next man is due and it can have him in its picture, at Anaheim he was out of its reach for 0.9 s; never after less than 2 s, a flash of 1.2 s was two cuts for nothing) */
      if(S.c1&&t<0.7&&mayShow()){ if(!ready(r)) return; refit(r); shot0(); } else if(t>0.7) S.done=true; return; }
    if(!mayShow()){ S.done=true; stop("camera"); return; }
    const a=acted(t), nd=nextIn(V), em=emptyFor(); if(a>0.9) told("");
    if(t>40){ S.done=true; stop("line"); } else if(t>0.8&&em>0.2&&nd>2.6&&(a>0.2||t>3)){ S.rest=true; S.rT=t; stop("empty",nd<=20?nextMan(V):-1); } else if(t>2.2&&(a>1.3||t>7)&&nd>20){ S.rest=true; S.rT=t; stop("line"); } }   /* (the CEO, 2026-12-26: the lens stays at the line for everybody who comes; nobody rides along with the winner; 2026-12-27: and not before his trick is over) */
  /* the cameras ask (r3d-cams.js) whether a shot may cut in: not while the wave is this lens' (no other look at the line, nobody riding along with the winner: the CEO, 2026-12-26: "I said you shouldn't be following the first place guy after") */
  V.lineKeep=c=>!!(c&&S&&!S.late&&!S.done&&(S.on||S.rest)&&(c.type==="line"||c.subj===S.w&&c.type!=="show"));
  /* N8: the shot begins when he can be seen (c1.sight: metres before the lip), never later than 0.6 s before he leaves it; and at its first frame the lens' one distance is worked out again from the line he is on now */
  const ready=r=>{ const c=S.c1; if(!c||c.sight==null||!S.st) return true;
    if(!S.st.A){ if(!S.st.low||S.tk.k==="wheelie"||!r.pos) return true; const hh=Math.atan(Math.tan(fovOf(c,asp())/R2D/2)*asp()), ya=yaw(r.pos.x,r.pos.z,c,Math.atan2(c.lz-c.z,c.lx-c.x)); LE.set(c.x,c.y,c.z); LP.set(r.pos.x,r.pos.y+0.9,r.pos.z);
      return Math.abs(ya)<=0.35+hh*0.8&&CAMS.sees(LE,LP,0.12)||(S.DL-(r.D||0))/Math.max(8,r.v||0)<=1.0; }   /* (no jump: when the lens can have him in its picture; at Thunder Valley it stood 1.2 s at the line with nobody in it) */
    const dl=S.DL+S.st.d-(r.D||0), tl=dl/Math.max(8,r.v||0); if(dl<=c.sight) return true; if(tl>0.6) return false; if(tl<=0.2||!r.pos) return true;
    LE.set(c.x,c.y,c.z); LP.set(r.pos.x,r.pos.y+0.9,r.pos.z); return CAMS.sees(LE,LP,0.12); };   /* (over a jump the lens may not see the way to the lip: it waits until it sees him, never later than 0.2 s before he leaves it; at Ironman the first 0.35 s of the shot showed the take-off face with nobody on it) */
  function refit(r){ const c=S.c1; if(!c||c.dn==null||!S.st||!S.st.A) return; const lat=clamp(r.lat||0,-2.5,2.5); let dn=1e9; for(let q=0;q<=5;q++){ const p=way(S.DL+c.lip+(c.land-c.lip)*q/5,lat,1.2,a1); dn=Math.min(dn,Math.hypot(p.x-c.x,p.y-c.y,p.z-c.z)); } c.dn0=c.dn; c.dn=Math.max(3.2,Math.min(c.dn,dn)); }
  /* N8: the real flight is known once he is in it: the lens' limits grow softly to it (never a jump, never a zoom) */
  function grow(c,r,dt,snap){ const A=S.st&&S.st.A, J=r.jF||r.jR; if(!A||!J||J.A!==A||!(J.d>0)) return; const k=snap?1:1-Math.exp(-Math.max(0,dt)/0.25), land=S.st.d+J.d; if(land>c.land){ const n=c.land+(land-c.land)*k; c.e1+=n-c.land; c.e2+=n-c.land; c.land=n; }
    const H=way(S.DL+land+2.5,clamp(r.lat||0,-2.5,2.5),1.1,a2), hd=yaw(H.x,H.z,c,Math.atan2(c.lz-c.z,c.lx-c.x)); if(Math.abs(hd)>c.ah&&(hd<0?-1:1)===c.as) c.ah+=(Math.abs(hd)-c.ah)*k; }
  const asp=()=>V.W/Math.max(1,V.H);
  const yaw=(x,z,E,b)=>{ const a=Math.atan2(z-E.z,x-E.x)-b; return a>PI?a-2*PI:a<-PI?a+2*PI:a; }, vOfH=h=>2*Math.atan(Math.tan(clamp(h,0.02,2.6)/2)/asp());
  function rigCross(dt,snap,E,T,RG,sh){ const r=rsW(); if(r&&S.c1) grow(S.c1,r,dt,snap); lineRig(V,S.c1,dt,snap,E,T,RG,rsW()); }

  /* once a frame, after the riders: the fire and the flashes */
  function frame(dt,tw){ if(!FL) return; if(V.mode==="gate"||prime>0){ if(V.mode!=="gate") prime--; else prime=Math.min(prime,1); FL.me.visible=true; for(let j=0;j<NJ;j++) FL.J[j].set(0,0,0,0); FL.U.uFl.value=0; return; }   /* (at the gate, with nothing to see: the shader is ready long before it is needed) */
    const t=ctS(), on=!!S&&!S.late&&!S.lo&&t>-2.9&&t<11.5&&V.mode==="race"&&!(V.year>0&&V.year<1990); if(!on){   /* (no fire at the line before 1990, as at the gate: r3d-pregate.js) */ if(FL.me.visible) FL.me.visible=false; return; }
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
    const e=k.a, f=k.fist*(1-e), cs=k.cs; let pp=o.pitch*0.28, pr=o.roll*0.30, py=0;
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
    info:()=>S?{on:S.on?S.shot:"",late:S.late,t:+ctS().toFixed(2),seat:S.seat,k:S.tk?S.tk.k:"",p:S.p?S.p.k+" "+(S.p.D-S.DL).toFixed(0)+" m "+S.p.t.toFixed(2)+" s":"",px:+S.px.toFixed(2),d:S.tk?+(S.tk.D-S.DL).toFixed(1):null,air:S.tk?+S.tk.t.toFixed(2):0,clr:S.tk?+S.tk.clr.toFixed(2):0,X:+S.X.toFixed(2),e:+(TK.w>0?TK.e:0).toFixed(2),fist:+S.fist.toFixed(2),tl:S.tl!=null?+((S.tl-S.tf)/1000).toFixed(2):null,pf:S.pf?{d:+S.pf.d.toFixed(1),v:+S.pf.v.toFixed(1),real:(()=>{ const r=rsW(), J=r&&(r.jF||r.jR); return J&&J.d>0?[+J.d.toFixed(1),+J.v.toFixed(1)]:null; })()}:null,st:S.st?{lip:+S.st.d.toFixed(1),land:+S.st.e.toFixed(1),t:S.st.t?+S.st.t.toFixed(2):0,clr:S.st.clr?+S.st.clr.toFixed(2):0}:null,who:S.on?who():-1,w:S.w,c1:S.c1?{x:+S.c1.x.toFixed(2),y:+S.c1.y.toFixed(2),z:+S.c1.z.toFixed(2),lx:+S.c1.lx.toFixed(2),lz:+S.c1.lz.toFixed(2),as:S.c1.as,fov:+fovOf(S.c1,asp()).toFixed(1),s:+S.c1.s.toFixed(2),h:+(S.c1.h||S.c1.y-S.c1.ly).toFixed(1),dn:+(S.c1.dn||0).toFixed(1),al:S.c1.al,off:S.c1.off,ln:+(S.c1.ln||0).toFixed(2),cv:+(S.c1.cv||0).toFixed(2),rate:+(S.c1.rate||0).toFixed(2),e1:S.c1.e1,ah:+(S.c1.ah||0).toFixed(2),sight:S.c1.sight,kL:S.c1.kL,dn0:S.c1.dn0}:null,home:S.home.length,em:+emptyFor().toFixed(2),cx:GL.__mxVS?[+CTX.calm.toFixed(2),+CTX.tE.toFixed(2),CTX.air?1:0,CTX.open?1:0,+CTX.t.toFixed(2)]:undefined,vs:GL.__mxVS?Array.prototype.join.call(VS,""):undefined,joy:JOY.info(),jets:FL&&FL.jets?FL.jets.filter(j=>j.ok).length:0,log:S.log}:null};
}
