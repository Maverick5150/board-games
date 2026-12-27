/* MOTOCROSS WAR 3D - THE INTERVIEW (number 15; the package "the programme before and after the race, as a picture", 2026-12-27: as television shows it ten minutes after a race).
   View only: the model, the lap times and the saved races are never touched. No invented face is ever drawn: the man keeps his own helmet and goggles on (a towel round his neck),
   he is the game's own near rider, drawn with the ordinary poseRider from the world joints this file writes (st.J, as a fall or a get-up is drawn).
   What this file does: (1) he STANDS in front of his team's awning (r3d-pits.js: the truck, the awning in his colours, his bike on a stand with his number, a mechanic at work, people walking
   by), the weight on one leg, breathing after the race, his hands talking with his words, his head nodding with his voice, looking at the reporter and now and then into the lens;
   (2) the two TV cameras, exactly as they were (a chest-up 3/4 shot from the reporter's side at eye level with a very small handheld sway, and a lower, wider one);
   (3) the reporter: only a hand with the microphone (a round foam head and a cube with the plain letters MXW) and a jacket sleeve that runs out of the picture; it comes in under his chin
   when he answers and goes out toward the reporter when the reporter asks.
   createInterview(env) -> I: I.start(spec), I.stop(), I.on, I.i, I.pose(st, dt, level, talking, tone, ask) (writes his joints and the bike's place), I.late(bones, base, wide) (once,
   after the bones are written: the microphone, the towel), I.camera(shot, u) -> {eye, target, fov}.
   env = {THREE, scene, NB, BN}; the set, the microphone and the towel are made once and kept; nothing here allocates in a frame. Draw calls: the set's 5, the microphone 1, the towel 1. */
import {pitsOf,viewOf,SET} from "./r3d-pits.js";
const PI=Math.PI;
const SKIN=[[0.93,0.76,0.62],[0.86,0.66,0.50],[0.78,0.57,0.42],[0.66,0.46,0.32],[0.52,0.35,0.24],[0.96,0.80,0.68]];
function hash(s){ let h=2166136261; s=String(s); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
const clamp=(x,a,b)=>x<a?a:x>b?b:x, sst=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
/* ---------------- small world maths on plain arrays (quaternions x, y, z, w) ---------------- */
function qset(o,i,x,y,z,w){ o[i]=x; o[i+1]=y; o[i+2]=z; o[i+3]=w; }
function qmul(a,ai,b,bi,o,oi){ const ax=a[ai],ay=a[ai+1],az=a[ai+2],aw=a[ai+3],bx=b[bi],by=b[bi+1],bz=b[bi+2],bw=b[bi+3]; o[oi]=aw*bx+ax*bw+ay*bz-az*by; o[oi+1]=aw*by-ax*bz+ay*bw+az*bx; o[oi+2]=aw*bz+ax*by-ay*bx+az*bw; o[oi+3]=aw*bw-ax*bx-ay*by-az*bz; }
function qrot(q,qi,x,y,z,o,oi){ const qx=q[qi],qy=q[qi+1],qz=q[qi+2],qw=q[qi+3], ix=qw*x+qy*z-qz*y, iy=qw*y+qz*x-qx*z, iz=qw*z+qx*y-qy*x, iw=-qx*x-qy*y-qz*z; o[oi]=ix*qw+iw*-qx+iy*-qz-iz*-qy; o[oi+1]=iy*qw+iw*-qy+iz*-qx-ix*-qz; o[oi+2]=iz*qw+iw*-qz+ix*-qy-iy*-qx; }
function qslerpHalf(a,ai,b,bi,o,oi){ let x=a[ai]+b[bi], y=a[ai+1]+b[bi+1], z=a[ai+2]+b[bi+2], w=a[ai+3]+b[bi+3]; if(a[ai]*b[bi]+a[ai+1]*b[bi+1]+a[ai+2]*b[bi+2]+a[ai+3]*b[bi+3]<0){ x=a[ai]-b[bi]; y=a[ai+1]-b[bi+1]; z=a[ai+2]-b[bi+2]; w=a[ai+3]-b[bi+3]; } const l=1/(Math.sqrt(x*x+y*y+z*z+w*w)||1); o[oi]=x*l; o[oi+1]=y*l; o[oi+2]=z*l; o[oi+3]=w*l; }
/* a body's turn: facing yaw th (rest +x turned th about +y: forward = (cos th, -sin th)), then pitch p about its right (+ = leans back), then roll r about its forward (+ = the top to his right) */
const QT=new Float64Array(16);
function bodyQ(o,oi,th,p,r){ qset(QT,0,0,Math.sin(th/2),0,Math.cos(th/2)); qset(QT,4,0,0,Math.sin(p/2),Math.cos(p/2)); qset(QT,8,Math.sin(r/2),0,0,Math.cos(r/2)); qmul(QT,0,QT,4,QT,12); qmul(QT,12,QT,8,o,oi); }
/* two bones from S to T (lengths a, b), the middle joint toward the hint n: -> M (the middle) and E (the end, T pulled in if out of reach) */
const IKV=new Float64Array(12);
function ik2(S,si,T,ti,a,b,nx,ny,nz,M,mi,E,ei){ let dx=T[ti]-S[si], dy=T[ti+1]-S[si+1], dz=T[ti+2]-S[si+2]; let d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6; const ux=dx/d, uy=dy/d, uz=dz/d, dd=clamp(d,Math.abs(a-b)+0.01,a+b-0.002);
  const x=(a*a-b*b+dd*dd)/(2*dd), y=Math.sqrt(Math.max(0,a*a-x*x)); let px=nx-ux*(nx*ux+ny*uy+nz*uz), py=ny-uy*(nx*ux+ny*uy+nz*uz), pz=nz-uz*(nx*ux+ny*uy+nz*uz); const pl=Math.sqrt(px*px+py*py+pz*pz)||1; px/=pl; py/=pl; pz/=pl;
  M[mi]=S[si]+ux*x+px*y; M[mi+1]=S[si+1]+uy*x+py*y; M[mi+2]=S[si+2]+uz*x+pz*y; E[ei]=S[si]+ux*dd; E[ei+1]=S[si+1]+uy*dd; E[ei+2]=S[si+2]+uz*dd; }
export function createInterview(env){
  const THREE=env.THREE, scene=env.scene, BH=env.BN?env.BN.HEAD:4, BC=2;
  const I={on:false,i:-1,level:0,talk:0,ask:0,fx:1,fz:0,yaw:0,x:0,y:0,z:0,roll:0}; let spec=null, t=0, micG=null, micM=null, towel=null, tone=0, camSide=1, PITS=null, lastSt=null, seed=1;
  const _v=new THREE.Vector3(), _d=new THREE.Vector3(), _r=new THREE.Vector3(), _u=new THREE.Vector3(), _w=new THREE.Vector3(), _up=new THREE.Vector3(0,1,0), _x=new THREE.Vector3(1,0,0), _xx=new THREE.Vector3(1,0,0), _m=new THREE.Matrix4(), _y2=new THREE.Vector3(), _z2=new THREE.Vector3(), _mb=new THREE.Matrix4();
  const out={eye:[0,0,0],target:[0,0,0],fov:30}; I.out=out;
  let ex=0, ey=0, ez=0, tx=0, ty=0, tz=0;   /* the camera of this frame */
  /* where things stand (the world): the rider's spot, his facing, the reporter's head, the bike */
  const SP={x:0,y:0,z:0,cx:1,cz:0,rx:0,rz:1,fx:0,fz:0,rpx:0,rpy:0,rpz:0,bx:0,by:0,bz:0,byaw:0};
  const loc=(lx,lz,o,k)=>{ o[k]=spec.x+SP.rx*lx+SP.cx*lz; o[k+1]=spec.z+SP.rz*lx+SP.cz*lz; };
  const L2=[0,0];
  /* ---------------- the reporter's microphone (one piece): local +x runs from its head back to the hand and on along the sleeve ---------------- */
  function buildMic(sp){ if(micG) return; const P=PITS, sk=SKIN[(sp.reporterSkin!=null?sp.reporterSkin:1)%SKIN.length], at=(x,y,z,rx,ry,rz,sx,sy,sz)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0)),new THREE.Vector3(sx||1,sy||1,sz||1));
    const C=P.uv("CUBE"), face=i=>{ const w=(C[2]-C[0])/4; return [C[0]+w*i,C[1],C[0]+w*(i+1),C[3]]; }, red=[0.80,0.10,0.12], foam=[0.10,0.105,0.12], black=[0.05,0.05,0.06], silver=[0.62,0.64,0.68], skin=sk, cuff=[0.88,0.90,0.94], sleeve=[0.16,0.18,0.22];
    const L=[], cs=0.064, cx=0.052;
    L.push([new THREE.SphereGeometry(0.036,16,12),at(-0.036,0,0),foam]); L.push([new THREE.CylinderGeometry(0.0225,0.0195,0.014,14),at(0.004,0,0,0,0,PI/2),silver]);
    /* the cube: four faces with MXW (its letters stand upright when the head is up: their up is -x), two red ends */
    { const fz=new THREE.PlaneGeometry(cs,cs).rotateZ(PI/2); L.push([fz.clone().translate(0,0,cs/2),at(cx,0,0),[1,1,1],face(0)]); L.push([fz.clone().rotateX(PI).translate(0,0,-cs/2),at(cx,0,0),[1,1,1],face(1)]); L.push([fz.clone().rotateX(-PI/2).translate(0,cs/2,0),at(cx,0,0),[1,1,1],face(2)]); L.push([fz.clone().rotateX(PI/2).translate(0,-cs/2,0),at(cx,0,0),[1,1,1],face(3)]); fz.dispose();
      L.push([new THREE.PlaneGeometry(cs,cs).rotateY(-PI/2),at(cx-cs/2,0,0),red]); L.push([new THREE.PlaneGeometry(cs,cs).rotateY(PI/2),at(cx+cs/2,0,0),red]); }
    L.push([new THREE.CylinderGeometry(0.0165,0.0145,0.17,12),at(0.165,0,0,0,0,PI/2),black]);
    L.push([new THREE.SphereGeometry(1,12,9),at(0.175,-0.012,0,0,0,0,0.052,0.030,0.040),skin]);
    for(let k=0;k<4;k++) L.push([new THREE.TorusGeometry(0.0245,0.0078,6,10,PI*1.15),at(0.112+k*0.0215,0,0,0.3,PI/2,0),skin]);
    L.push([new THREE.CapsuleGeometry(0.0095,0.045,3,6),at(0.132,0.027,0.012,0,0,PI/2),skin]);
    L.push([new THREE.CylinderGeometry(0.034,0.038,0.10,12),at(0.26,0,0,0,0,PI/2),skin]); L.push([new THREE.CylinderGeometry(0.047,0.047,0.045,16),at(0.325,0,0,0,0,PI/2),cuff]); L.push([new THREE.CylinderGeometry(0.046,0.056,0.55,16),at(0.62,0,0,0,0,PI/2),sleeve]); L.push([new THREE.SphereGeometry(0.06,14,10),at(0.90,-0.01,0),sleeve]); L.push([new THREE.CylinderGeometry(0.058,0.064,0.36,14),at(0.97,-0.17,0.02,0,0,0.39),sleeve]);   /* (his elbow, and the upper arm going down to a shoulder out of the picture) */
    micG=new THREE.Group(); micG.name="mx-iv-mic"; micG.frustumCulled=false; micM=new THREE.Mesh(P.merge(L),P.mat); micM.frustumCulled=false; micM.name="mx-iv-mic-mesh"; micG.add(micM); }
  /* ---------------- the towel round his neck: in the rest pose's frame (the chest's bone carries it) ---------------- */
  function buildTowel(){ if(towel) return; const P=PITS, at=(x,y,z,rx,ry,rz,sx,sy,sz)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0,"YXZ")),new THREE.Vector3(sx||1,sy||1,sz||1)), wh=[0.90,0.91,0.93], T=P.uv("TEAM");
    const L=[]; L.push([new THREE.TorusGeometry(0.112,0.030,7,18).rotateX(PI/2),at(-0.004,0.508,0,0,0,0.10,1.0,1.0,1.12),wh]);
    for(const s of [-1,1]){ L.push([new THREE.BoxGeometry(0.030,0.20,0.10),at(0.118,0.405,s*0.078,0,0,0.20),wh]); L.push([new THREE.BoxGeometry(0.032,0.026,0.102),at(0.134,0.33,s*0.078,0,0,0.20),[1,1,1],T]); }
    towel=new THREE.Mesh(P.merge(L),P.mat); towel.name="mx-iv-towel"; towel.frustumCulled=false; towel.matrixAutoUpdate=false; }
  /* ---------------- start / stop ---------------- */
  I.start=function(sp){ I.stop(); spec=sp; I.i=sp.i; t=0; I.level=0; I.talk=0; I.ask=0; tone=0; seed=hash(sp.id+"|iv");
    const cx=sp.cx, cz=sp.cz, h=hash(sp.id+"|side"); camSide=sp.side!=null?sp.side:((h&1)?1:-1); SP.cx=cx; SP.cz=cz; SP.rx=cz; SP.rz=-cx;
    /* his spot: left of the stage point, so that the close shot has him in its right third (the lens is as it was); he faces the reporter beside the lens */
    loc(SET.rider.x,SET.rider.z,L2,0); SP.x=L2[0]; SP.z=L2[1]; SP.y=sp.y; loc(SET.reporter.x,SET.reporter.z,L2,0); SP.rpx=L2[0]; SP.rpz=L2[1]; SP.rpy=sp.y+1.62;
    { const dx=SP.rpx-SP.x, dz=SP.rpz-SP.z, l=Math.hypot(dx,dz)||1; SP.fx=dx/l; SP.fz=dz/l; }
    /* his bike on its stand behind him, its right side and its number toward the lens */
    { const B=SET.bike; loc(B.x,B.z,L2,0); SP.bx=L2[0]; SP.bz=L2[1]; SP.by=sp.y+B.lift; const fx=SP.rx*Math.cos(B.a)+SP.cx*Math.sin(B.a), fz=SP.rz*Math.cos(B.a)+SP.cz*Math.sin(B.a); I.fx=fx; I.fz=fz; SP.byaw=-Math.atan2(fz,fx); }
    I.x=SP.bx; I.y=SP.by; I.z=SP.bz; I.yaw=SP.byaw; I.roll=0;
    /* the set: built after the race in slices (r3d-show.js warms it), here only what is left; dressed in his colours */
    PITS=pitsOf(THREE); const V=viewOf(); PITS.need(V); const L=V&&V.list&&V.list[sp.i]||{}; PITS.dress({col:sp.col||L.color||(sp.cap!=null?"#"+(sp.cap>>>0).toString(16).padStart(6,"0"):"#c8102e"),acc:sp.acc||L.accent||"#ffffff",num:sp.num!=null?sp.num:L.num,name:sp.name||L.name||""});
    PITS.place(sp.x,sp.y,sp.z,cx,cz); if(PITS.mood) PITS.mood(sp.mood||(String(sp.id||"").indexOf("pre|")===0?"am":"pm")); PITS.show(true,scene); buildMic(sp); buildTowel(); micG.userData.pitsKeep=true; towel.userData.pitsKeep=true; scene.add(micG); scene.add(towel); micG.visible=true; towel.visible=false; I.on=true; };
  I.stop=function(){ if(micG&&micG.parent) micG.parent.remove(micG); if(towel&&towel.parent) towel.parent.remove(towel); if(PITS&&PITS.on) PITS.show(false); if(lastSt){ lastSt.J=null; lastSt.steer=undefined; lastSt=null; } I.on=false; I.i=-1; };
  /* ---------------- what he does ---------------- */
  /* tone: 0 plain, 1 glad, 2 down, 3 telling a move, 4 shrugging; ask: 1 while the reporter asks */
  const J=new Float64Array(56), W=new Float64Array(64);
  const HS={yaw:0,pitch:0,init:false,gl:0,glT:4,wgt:1,wT:9,wTo:1,arm:[0,0],b:0,hp:0,hpT:5,hpTo:0};
  const ARM=new Float64Array(12);
  I.pose=function(st,dt,level,talking,toneIn,ask){ if(!I.on) return; dt=Math.min(dt||0,0.1); t+=dt; lastSt=st;
    if(spec.quiet){ level=0; talking=false; ask=0; }
    I.level+=(clamp(level||0,0,1)-I.level)*Math.min(1,dt*18); I.talk+=((talking?1:0)-I.talk)*Math.min(1,dt*4); I.ask+=((ask?1:0)-I.ask)*Math.min(1,dt*(ask?3.2:2.6)); if(toneIn!=null) tone=toneIn|0;
    const fx=SP.fx, fz=SP.fz, rx=-fz, rz=fx, gy=SP.y, lv=I.level, tk=I.talk, ak=I.ask;
    /* the weight goes from one leg to the other every 8 to 14 s (seeded), slowly */
    if(t>=HS.wT){ HS.wTo=-HS.wTo; HS.wT=t+8+((hash(seed+"|w"+Math.floor(t))>>>5)%60)/10; } HS.wgt+=(HS.wTo-HS.wgt)*Math.min(1,dt*1.6); const w=HS.wgt;
    if(t>=HS.hpT){ HS.hpTo=HS.hpTo>0.5?0:1; HS.hpT=t+(HS.hpTo?6:9)+((hash(seed+"|h"+Math.floor(t))>>>7)%70)/10; } HS.hp+=(HS.hpTo-HS.hp)*Math.min(1,dt*1.8);   /* (his left hand: on the hip a while, then hanging again) */
    /* breathing after the race: fast at first, slower after a minute */
    const bf=0.55-0.22*sst(0,70,t), bA=(1-0.4*sst(0,70,t))*(1-0.45*tk); HS.b+=dt*bf*2*PI; const br=Math.sin(HS.b)*bA;
    const sway=0.006*Math.sin(t*0.53+1)+0.004*Math.sin(t*0.91);
    /* the pelvis: over the standing leg, the other hip down */
    const th=Math.atan2(-fz,fx);
    J[0]=SP.x+rx*(0.066*w+sway)+fx*0.005; J[2]=SP.z+rz*(0.066*w+sway)+fz*0.005; J[1]=gy+0.940-0.014*Math.abs(w);
    bodyQ(J,3,th+0.10*w,-0.035,-0.085*w);
    /* the chest: the shoulders tip the other way, it breathes, it turns a little more to the reporter, it moves with his words */
    const talkTw=tk*(0.05*Math.sin(t*1.7)+0.03*Math.sin(t*3.1))*(tone===3?1.6:1);
    bodyQ(J,10,th+0.04*w+0.06+talkTw,-0.02+0.014*br+0.02*ak,0.048*w+0.01*Math.sin(t*0.8));
    qslerpHalf(J,3,J,10,W,0); qrot(J,3,0,0.10,0,W,4); qrot(W,0,0,0.16,0,W,7); J[7]=J[0]+W[4]+W[7]; J[8]=J[1]+W[5]+W[8]+0.004*br; J[9]=J[2]+W[6]+W[9];
    /* the head: at the reporter's face, now and then a look into the lens while he talks; it nods with his voice */
    qrot(J,10,0.008,0.27+0.08,0,W,10); const hx=J[7]+W[10], hy=J[8]+W[11]+0.06, hz=J[9]+W[12];
    if(tk>0.5&&ak<0.3){ if(t>HS.glT){ HS.gl=HS.gl>0.5?0:1; HS.glT=t+(HS.gl?1.1+((seed>>>3)%5)/10:5.5+((hash(seed+"|g"+Math.floor(t))>>>6)%45)/10); } } else { HS.gl=0; HS.glT=Math.max(HS.glT,t+2.5); }
    let lx=SP.rpx, ly=SP.rpy, lz=SP.rpz; if(HS.gl>0.5){ lx=ex; ly=ey; lz=ez; }
    if(spec.quiet){ /* (no reporter: behind a table after the race he looks at his bike, along the pits, down to catch his breath) */ const q=Math.floor(t/3.6+((seed>>>5)%7))%4; if(q===0){ lx=SP.bx; ly=SP.y+0.9; lz=SP.bz; } else if(q===1){ lx=SP.x-SP.rx*4+SP.cx*1.5; ly=SP.y+1.5; lz=SP.z-SP.rz*4+SP.cz*1.5; } else if(q===2){ lx=hx+SP.fx*1.2; ly=SP.y+0.3; lz=hz+SP.fz*1.2; } else { lx=SP.x+SP.rx*3+SP.cx*2.5; ly=SP.y+1.6; lz=SP.z+SP.rz*3+SP.cz*2.5; } }
    const dX=lx-hx, dY=ly-hy, dZ=lz-hz, hd=Math.hypot(dX,dZ)||1; let yw=Math.atan2(-dZ,dX), pt=Math.atan2(dY,hd); const chY=th+0.04*w+0.06; let dyaw=yw-chY; while(dyaw>PI) dyaw-=2*PI; while(dyaw<-PI) dyaw+=2*PI; dyaw=clamp(dyaw,-0.85,0.85); yw=chY+dyaw;
    if(!HS.init){ HS.yaw=yw; HS.pitch=pt; HS.init=true; } { let d=yw-HS.yaw; while(d>PI) d-=2*PI; while(d<-PI) d+=2*PI; HS.yaw+=d*Math.min(1,dt*(HS.gl?5:3.2)); HS.pitch+=(pt-HS.pitch)*Math.min(1,dt*3); }
    const nod=-0.045*lv*(0.55+0.45*Math.sin(t*7.3))-0.02*tk*Math.sin(t*2.3)+(ak>0.3?-0.05*sst(0,1,Math.sin(t*1.6)):0), tilt=0.05*Math.sin(t*0.7)+(tone===4?0.08*tk:0)+(tone===2?-0.03:0);
    bodyQ(J,14,HS.yaw+0.03*Math.sin(t*1.3)*tk,clamp(HS.pitch,-0.35,0.3)-0.04+nod,tilt);
    /* the legs: the standing foot under him, the other a little ahead and out, its knee loose */
    for(let s=0;s<2;s++){ const sg=s?1:-1, stand=(w*sg)>0?1:0, k=36+s*10, hip=W, wl=Math.abs(w);
      qrot(J,3,0,-0.03,0.095*sg,W,16); W[19]=J[0]+W[16]; W[20]=J[1]+W[17]; W[21]=J[2]+W[18];
      const fwd=stand?-0.03:0.09+0.12*wl, out=stand?0.105:0.175, ay=gy+(stand?0.045:0.050+0.040*wl);
      W[22]=SP.x+rx*sg*out+fx*fwd; W[23]=ay; W[24]=SP.z+rz*sg*out+fz*fwd;
      ik2(W,19,W,22,0.43,0.45,fx+rx*sg*0.15,0.05,fz+rz*sg*0.15,J,k,J,k+3);
      bodyQ(J,k+6,th+sg*-0.16+(stand?0:sg*-0.05),stand?0:-0.10*wl,0); }
    /* the arms: his right hand talks (it is on the open side of the picture), his left rests on his hip; while the reporter asks both rest */
    for(let s=0;s<2;s++){ const sg=s?1:-1, k=18+s*9; qrot(J,10,0,0.23,0.215*sg,W,26); const Sx=J[7]+W[26], Sy=J[8]+W[27], Sz=J[9]+W[28]; W[29]=Sx; W[30]=Sy; W[31]=Sz;
      const talkArm=s===1&&tk>0.05, gw=s===1?clamp(tk*(1-ak),0,1):0;
      /* resting: the left on the hip, the right hanging */
      let wx, wy, wz, nx, ny, nz, dx, dy, dz;
      if(s===0){ const h=HS.hp*HS.hp*(3-2*HS.hp); wx=J[0]+rx*-0.235+fx*-0.02; wy=J[1]+0.035; wz=J[2]+rz*-0.235+fz*-0.02; nx=-rx*1.0-fx*0.55; ny=-0.15; nz=-rz*1.0-fz*0.55; dx=fx*0.35; dy=-1; dz=fz*0.35;
        const hx_=Sx-rx*0.035+fx*0.06, hy_=Sy-0.53, hz_=Sz-rz*0.035+fz*0.06; wx=hx_+(wx-hx_)*h; wy=hy_+(wy-hy_)*h; wz=hz_+(wz-hz_)*h; nx=(-fx*0.35-rx*0.35)+(nx+fx*0.35+rx*0.35)*h; ny=ny*h; nz=(-fz*0.35-rz*0.35)+(nz+fz*0.35+rz*0.35)*h; dx=fx*(0.15+0.20*h); dz=fz*(0.15+0.20*h); }
      else { wx=Sx+rx*0.035+fx*0.07; wy=Sy-0.53; wz=Sz+rz*0.035+fz*0.07; nx=-fx*0.35+rx*0.35; ny=0; nz=-fz*0.35+rz*0.35; dx=fx*0.15; dy=-1; dz=fz*0.15; }
      if(gw>0){ /* talking: the hand in front of his stomach, beats with his voice, a sweep when he tells a move, higher when glad, palms up for a shrug */
        const amp=tone===3?0.11:tone===1?0.07:tone===2?0.035:0.055, up=tone===1?0.06:tone===2?-0.04:0, bt=0.045*lv*Math.sin(t*8.1+1.3), sw=amp*Math.sin(t*1.25+0.4)+0.025*Math.sin(t*2.7);
        const gx=J[7]+fx*0.30+rx*(0.12+sw)+0, gyv=J[8]-0.02+up+bt+0.03*Math.sin(t*1.9), gz=J[9]+fz*0.30+rz*(0.12+sw);
        const e=gw*gw*(3-2*gw); wx+=(gx-wx)*e; wy+=(gyv-wy)*e; wz+=(gz-wz)*e; nx+=(-rx*0.2-fx*0.2-nx)*e; ny+=(-1-ny)*e; nz+=(-rz*0.2-fz*0.2-nz)*e; dx+=(fx*0.8+rx*0.15-dx)*e; dy+=(0.35-dy)*e; dz+=(fz*0.8+rz*0.15-dz)*e; }
      if(s===0&&tone===4&&tk>0.5&&ak<0.3){ /* a shrug: the left hand comes off the hip, palm up */ const e=sst(0.5,1,tk)*(0.5+0.5*Math.sin(t*0.9)); const gx=J[7]+fx*0.26-rx*0.22, gyv=J[8]-0.06, gz=J[9]+fz*0.26-rz*0.22; wx+=(gx-wx)*e; wy+=(gyv-wy)*e; wz+=(gz-wz)*e; }
      W[32]=wx; W[33]=wy; W[34]=wz; ik2(W,29,W,32,0.29,0.27,nx,ny,nz,J,k,J,k+3);
      const dl=1/(Math.hypot(dx,dy,dz)||1); J[k+6]=dx*dl; J[k+7]=dy*dl; J[k+8]=dz*dl; }
    /* the rider's state: drawn from these joints; the bike stands on its stand, engine off, the bars turned a little */
    st.v=0; st.vw=0; st.acc=0; st.k=0; st.stand=0; st.crouch=0; st.lean=0; st.pitch=0; st.air=false; st.gate=false; st.trk=null; st.kk=0; st.J=J; st.body=null; st.hide=false; st.slo=0; st.whoop=0; st.tl=null; st.rev=0;
    st.dab=0; st.throttle=0; st.slip=0; st.roost=0; st.spinF=0; st.spinR=0; st.compF=0; st.compR=0; st.steer=0.32; st.mud=spec.mud!=null?spec.mud:0.62; st.lodD=1; st.lodCut=true; st.toOK=false;
    I.x=SP.bx; I.y=SP.by; I.z=SP.bz; I.yaw=SP.byaw; I.roll=0;
    if(PITS){ const V=viewOf(); if(PITS.foot) PITS.foot((J[39]+J[49])*0.5,(J[41]+J[51])*0.5,0.58); PITS.frame(dt,V&&V.cam||null); } };
  /* ---------------- the cameras ---------------- */
  I.camera=function(shot,u){ if(!I.on) return null; const sp=spec, wide=shot==="wide"; I.isWide=wide; const  dist=(wide?3.9:2.75)-0.10*clamp(u||0,0,1), cx=sp.cx, cz=sp.cz, sw=t;
    const hy=sp.y+(wide?0.95:1.36), eyeH=sp.y+(wide?0.80:1.46);
    /* a very small handheld sway: a few millimetres and a tenth of a degree, two slow waves each */
    const sx=0.006*Math.sin(sw*1.31)+0.004*Math.sin(sw*2.9+1), sy=0.005*Math.sin(sw*1.07+2)+0.003*Math.sin(sw*2.3), lx=0.007*Math.sin(sw*0.9+0.5), ly=0.005*Math.sin(sw*1.6);
    const off=wide?0:0.80, ox=-cz*off, oz=cx*off;   /* the close shot: he stands in the right third, the reporter's arm comes in from the lower right corner */
    ex=sp.x+cx*dist+sx+ox; ez=sp.z+cz*dist+sy+oz; ey=eyeH+sy;
    tx=sp.x+lx+ox; ty=hy+ly; tz=sp.z+oz;
    out.eye[0]=ex; out.eye[1]=ey; out.eye[2]=ez; out.target[0]=tx; out.target[1]=ty; out.target[2]=tz; out.fov=wide?36:27; return out; };
  /* ---------------- after the bones are written: the microphone, the towel ---------------- */
  I.late=function(bones,base,wide){ if(!I.on||!micG) return; const k=base+BH*12;
    _m.set(bones[k],bones[k+1],bones[k+2],bones[k+3], bones[k+4],bones[k+5],bones[k+6],bones[k+7], bones[k+8],bones[k+9],bones[k+10],bones[k+11], 0,0,0,1);
    _v.set(0.135,0.742-0.075,0).applyMatrix4(_m);   /* the front of his chin bar */
    _x.set(bones[k],bones[k+4],bones[k+8]).normalize(); micG.visible=!wide&&!spec.quiet; if(PITS&&PITS.rep) PITS.rep(wide,I.ask>0.5,!!spec.quiet);   /* (his head's forward; the reporter stands in the wide shot) */
    /* the lens' own axes: where is right, up and toward the lens */
    _d.set(tx-ex,ty-ey,tz-ez).normalize(); _r.crossVectors(_d,_up).normalize(); _u.crossVectors(_r,_d).normalize();
    /* the microphone's head: 10 cm in front of the chin bar and a little below the mouth, it follows his head */
    const wob=0.004*Math.sin(t*2.1)+0.003*Math.sin(t*5.3), go=clamp(I.ask,0,1);
    const mx=_v.x+_x.x*0.10+_u.x*(-0.025+wob), my=_v.y+_x.y*0.10+_u.y*(-0.025+wob), mz=_v.z+_x.z*0.10+_u.z*(-0.025+wob);
    _w.set(_r.x*0.85-_u.x*0.55-_d.x*0.25, _r.y*0.85-_u.y*0.55-_d.y*0.25, _r.z*0.85-_u.z*0.55-_d.z*0.25).normalize();   /* the line of the forearm, from the microphone out and down to the elbow */
    const e=go*go*(3-2*go), L=1.6*e;   /* asking: the microphone goes out along its own line toward the reporter */
    micG.position.set(mx+_w.x*L,my+_w.y*L,mz+_w.z*L); { const dd=_up.dot(_w); _y2.set(_up.x-_w.x*dd,_up.y-_w.y*dd,_up.z-_w.z*dd).normalize(); _z2.crossVectors(_w,_y2); _mb.makeBasis(_w,_y2,_z2); micG.quaternion.setFromRotationMatrix(_mb); }   /* (the arm's own up stays up: the elbow drops below it) */
    /* the towel rides on his chest's bone */ if(towel){ const c=base+BC*12; towel.matrix.set(bones[c],bones[c+1],bones[c+2],bones[c+3], bones[c+4],bones[c+5],bones[c+6],bones[c+7], bones[c+8],bones[c+9],bones[c+10],bones[c+11], 0,0,0,1); towel.matrixWorldNeedsUpdate=true; towel.visible=true; }
    /* (the view draws a soft shadow and focuses its lens at I.x, I.z: from here on that is HIM, not the bike; the shadow goes under the floor, his own lies on the set) */
    I.x=SP.x; I.z=SP.z; I.y=SP.y-0.35; };
  return I;
}
