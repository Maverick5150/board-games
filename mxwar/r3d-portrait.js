/* MOTOCROSS WAR 3D - THE RIDER'S PORTRAIT (number 19): a picture of one man on his bike in his gear, made by the game's own 3D rider and bike (r3d-riders.js: his name, his number, his colours, his own posture by his traits, rig.sty) for the rider card.
   VIEW ONLY. It has a little renderer, a scene and a light rig of its own, draws ONE picture and gives everything back (the card shows the picture; nothing runs while the card is open). The race view is never touched.
   portrait({name,num,color,accent,year,dev,bike}, w, h, o) -> Promise<canvas> (or null when the device cannot do it). One at a time (a second call waits for the first); the finished pictures are kept (a card opened again at once).
   o.pose "turn" (default: leaning into a left-hander, standing, a little roost) | "whoops" | "air" | "stand". Plain allocation once per picture, nothing per frame (there is no frame). */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {createRiders,poseRider,commit} from "./r3d-riders.js";
const THREE=THREE_NS;
const KEEP=new Map(); let CHAIN=Promise.resolve();
function ok(){ try{ const c=document.createElement("canvas"); return !!(window.WebGL2RenderingContext&&c.getContext("webgl2")); }catch(e){ return false; } }
function key(s,w,h,o){ return [s.name,s.num,s.color,s.accent,s.year||0,(s.dev||[]).join(","),w,h,(o&&o.pose)||"turn",(o&&o.az)||0,(o&&o.seq)?"seq"+((o.seq.id)||""):""].join("|"); }
export function supported(){ return ok(); }
export function portrait(spec,w,h,o){
  o=o||{}; const k=key(spec,w,h,o); if(KEEP.has(k)) return Promise.resolve(KEEP.get(k));
  const run=()=>new Promise(res=>{ setTimeout(()=>{ let c=null; try{ c=draw(spec,w,h,o); }catch(e){ c=null; if(window.console) console.warn("portrait: "+e); } if(c&&!o.seq){ KEEP.set(k,c); if(KEEP.size>24) KEEP.delete(KEEP.keys().next().value); } res(c); },30); });
  CHAIN=CHAIN.then(run,run); return CHAIN;
}
function draw(S,w,h,o){
  if(!ok()) return null;
  const cv=document.createElement("canvas"); cv.width=w; cv.height=h;
  const rr=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true,preserveDrawingBuffer:true,powerPreference:"high-performance"});
  rr.setPixelRatio(1); rr.setSize(w,h,false); rr.outputColorSpace=THREE.SRGBColorSpace; rr.toneMapping=THREE.ACESFilmicToneMapping; rr.toneMappingExposure=1.15; rr.setClearColor(0x000000,0);
  const scene=new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xcfdcff,0x6a4a30,1.25));
  const key=new THREE.DirectionalLight(0xfff0dc,3.4); key.position.set(-5,8,6); scene.add(key);
  const rim=new THREE.DirectionalLight(0xffd9b0,2.2); rim.position.set(6,4,-7); scene.add(rim);
  const fill=new THREE.DirectionalLight(0x9fb6ff,0.9); fill.position.set(6,2,6); scene.add(fill);
  /* the dirt: a flat disc that fades into nothing (the card's own background shows round it) */
  const gc=document.createElement("canvas"); gc.width=gc.height=128; { const x=gc.getContext("2d"), g=x.createRadialGradient(64,64,6,64,64,64); g.addColorStop(0,"rgba(74,52,34,1)"); g.addColorStop(0.55,"rgba(66,46,30,0.85)"); g.addColorStop(1,"rgba(40,30,22,0)"); x.fillStyle=g; x.fillRect(0,0,128,128); }
  const gt=new THREE.CanvasTexture(gc), gm=new THREE.Mesh(new THREE.PlaneGeometry(14,14).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:gt,transparent:true,depthWrite:false})); gm.position.y=-0.01; scene.add(gm);
  const list=[{s:0,color:S.color||"#d0201c",accent:S.accent||"#f2f2f6",num:S.num||"1",name:S.name||"",dev:S.dev||null,red:false,me:false}];
  const R=createRiders(list,{year:S.year||2025,lo:false,texMax:2048,riderHi:1,riderHiMax:1,bikeLod:null}); scene.add(R.grp);
  const pose=o.pose||"turn", B=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler(0,0,0,"YZX"), P=new THREE.Vector3(0,0,0), ONE=new THREE.Vector3(1,1,1);
  const st={i:0,seat:0,me:false,red:false,visible:true,x:0,y:0,z:0,th:0,yaw:0,pitch:0,lean:0,v:15,acc:0,throttle:0.5,slip:0,roost:0,lat:0,s:0,D:0,onStart:false,k:0,tag:"",sand:0,gate:false,air:false,landed:false,impact:0,hAir:0,gF:0,gR:0,tF:0,tR:0,gy:0,compF:0.1,compR:0.2,spinF:0,spinR:0,stand:1,dab:0,crouch:0.1,rev:0,gl:0,whoop:0,mud:0.08,lodD:0,lodCut:true,crash:null,body:null,limbs:null};
  let roll=0.0, pz=0, yaw=0;
  if(pose==="turn"){ st.k=-0.035; roll=-0.62; st.lean=roll; st.stand=0.55; st.crouch=0.28; st.acc=1.2; st.dab=0; yaw=0; }
  else if(pose==="whoops"){ st.whoop=1; st.stand=1; st.crouch=0.2; st.compF=0.2; st.compR=0.5; pz=0.04; }
  else if(pose==="air"){ st.air=true; st.stand=1; st.crouch=0; pz=0.16; st.compF=0; st.compR=0; st.hAir=1.4; P.y=1.1; }
  else { st.stand=1; st.crouch=0.12; }
  e.set(roll,yaw,pz,"YZX"); q.setFromEuler(e); B.compose(P,q,ONE);
  const cam=new THREE.PerspectiveCamera(o.fov||26,w/h,0.2,60), az=(o.az!=null?o.az:0.62), d=o.dist||(w/h>2.1?4.1:4.7), tg=new THREE.Vector3(0.0,(o.ty!=null?o.ty:0.92)+P.y*0.8,0);
  cam.position.set(Math.cos(az)*d,(o.cy!=null?o.cy:0.95)+P.y*0.5,Math.sin(az)*d);   /* (o.ty / o.cy: where the lens looks and stands, for a face close-up) */ cam.lookAt(tg); cam.updateMatrixWorld();
  const NF=o.seq?Math.max(1,o.frames|0||6):1, out=document.createElement("canvas"); out.width=w*NF; out.height=h; const ox=out.getContext("2d");
  if(!o.seq){
    /* settle the springs the way a few frames of riding do (his posture is a chain of damped springs: 60 steps of 1/60 s) */
    R.dt=1/60; for(let i=0;i<70;i++){ st.v=15; R.t+=1/60; R.U.uTime.value=R.t; poseRider(R,0,B,st); commit(R,null,1/60,h); }
    poseRider(R,0,B,st); commit(R,cam,0,h); R.M.tag.visible=false; rr.render(scene,cam); ox.drawImage(cv,0,0);
  } else {
    /* a strip (tests, and the pictures of a style): the same scripted turn, whoops or jump for everybody, one frame every 1/6 of its length; seq(t) -> {roll,pz,py,pitch,k,stand,crouch,whoop,air,compF,compR,acc} */
    const total=o.seq.len||2.4, dt=1/60; let nxt=0, taken=0; R.dt=dt;
    for(let t=-1.2,i=0;taken<NF;t+=dt,i++){   /* (1.2 s of the run-in settles the springs) */
      const u=Math.max(0,t)/total, a=o.seq.at(u,t);
      st.k=a.k||0; st.lean=a.roll||0; st.stand=a.stand!=null?a.stand:1; st.crouch=a.crouch||0; st.whoop=a.whoop||0; st.air=!!a.air; st.compF=a.compF||0; st.compR=a.compR||0; st.acc=a.acc||0; st.v=a.v||15; st.hAir=a.air?1.2:0; st.impact=a.impact||0; st.landed=!!a.landed;
      P.set(0,a.py||0,0); e.set(a.roll||0,0,a.pitch||0,"YZX"); q.setFromEuler(e); B.compose(P,q,ONE); R.t+=dt; R.U.uTime.value=R.t; poseRider(R,0,B,st); commit(R,cam,dt,h);
      if(t>=nxt*total/(NF-1+1e-9)-1e-6&&t>=0&&taken<NF){ nxt++; const tgY=0.92+(a.py||0)*0.7; cam.position.y=0.95+(a.py||0)*0.4; tg.y=tgY; cam.lookAt(tg); cam.updateMatrixWorld(); commit(R,cam,0,h); R.M.tag.visible=false; rr.render(scene,cam); ox.drawImage(cv,taken*w,0); taken++; }
    }
  }
  scene.traverse(n=>{ if(n.geometry) n.geometry.dispose(); const m=n.material; if(m){ (Array.isArray(m)?m:[m]).forEach(x=>{ for(const kk in x){ const v=x[kk]; if(v&&v.isTexture) v.dispose(); } x.dispose(); }); } });
  try{ R.boneTex.dispose(); }catch(x){} rr.dispose(); try{ rr.forceContextLoss(); }catch(x){}
  return out;
}
