/* MOTOCROSS WAR 3D - THE INTERVIEW (number 15, rebuilt 2026-12-26 on the lead's order: "the rider keeps his helmet and goggles on and sits on his own bike, engine off, in the finish area right after the race").
   View only: the model, the lap times and the saved races are never touched. No invented face is ever drawn: the man is the game's own near rider on the game's own bike (race3d.js poses them with the ordinary poseRider), seated, one boot down.
   What this file does: (1) what he does while he talks (a seeded timeline of the game's own gestures: the head turned to the reporter, nods, a shake, a look down at the bars, a fist, a thumb, a hand to the helmet), (2) the two TV cameras (a chest-up 3/4 shot
   from the reporter's side at eye level with a very small handheld sway, and a lower, wider one with the bike and the rider full), (3) the reporter: only a hand with a microphone, a jacket sleeve that always runs out of the picture, a plain black microphone
   with a round foam head and a small collar; the microphone comes in under his chin when he answers and goes out toward the reporter when the reporter asks.
   createInterview(env) -> I: I.start(spec), I.stop(), I.on, I.i, I.pose(st, dt, level, talking, tone, ask) (sets the rider's pose inputs on his state), I.late(bones, base) (once, after the bones are written: places the microphone), I.camera(shot, u) -> {eye,target,fov}.
   env = {THREE, scene, NB, BN}; nothing here allocates in a frame; the stage is made once in start() (about 300 triangles, 11 draw calls) and taken out again by stop(). */
const PI=Math.PI;
const SKIN=[[0.93,0.76,0.62],[0.86,0.66,0.50],[0.78,0.57,0.42],[0.66,0.46,0.32],[0.52,0.35,0.24],[0.96,0.80,0.68]];
function hash(s){ let h=2166136261; s=String(s); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
const clamp=(x,a,b)=>x<a?a:x>b?b:x, sst=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
/* the gestures (the game's own, r3d-rider-pose.js gesture() and r3d-joy.js): number, how big, how long (s) */
const G_LOOK=4, GE={ nod:[26,0.55,2.4], shake:[27,0.7,2.4], down:[5,0.9,2.6], punch:[20,1.0,1.7], thumb:[31,0.7,1.9], helmet:[23,0.8,1.9], chest:[36,0.9,1.8], fist:[2,0.9,1.9], track:[4,0.8,1.5,-1] };
const BY_TONE={ 0:["nod","helmet","track","thumb","nod"], 1:["punch","thumb","nod","chest"], 2:["down","shake","down","helmet"], 3:["thumb","track","nod","helmet"], 4:["shake","nod","helmet","thumb"] };
export function createInterview(env){
  const THREE=env.THREE, scene=env.scene, BH=env.BN?env.BN.HEAD:4;
  const I={on:false,i:-1,level:0,talk:0,ask:0,fx:1,fz:0,yaw:0,x:0,y:0,z:0,roll:0}; let spec=null, t=0, own=[], grp=null, micG=null, ges={k:0,e:0,t:0,s:1,rx:0,hon:0}, cur=null, curT=0, curD=0, nextG=0, gi=0, tone=0, dabS=1, camSide=1, flip=1;
  const _v=new THREE.Vector3(), _d=new THREE.Vector3(), _r=new THREE.Vector3(), _u=new THREE.Vector3(), _w=new THREE.Vector3(), _up=new THREE.Vector3(0,1,0), _x=new THREE.Vector3(1,0,0), _xx=new THREE.Vector3(1,0,0), _m=new THREE.Matrix4();
  const out={eye:[0,0,0],target:[0,0,0],fov:30}; I.out=out;
  let ex=0, ey=0, ez=0, tx=0, ty=0, tz=0;   /* the camera of this frame */
  const mat=(c,o)=>{ const m=new THREE.MeshLambertMaterial(Object.assign({color:c},o||{})); own.push(m); return m; };
  const geo=g=>{ own.push(g); return g; };
  function mesh(g,m,par){ const o=new THREE.Mesh(g,m); o.frustumCulled=false; (par||micG).add(o); return o; }
  /* ---------------- the reporter's hand: local +x runs from the microphone's head back to the hand and on along the sleeve (out of the picture) ---------------- */
  function build(sp){
    const sk=SKIN[(sp.reporterSkin!=null?sp.reporterSkin:1)%SKIN.length], skc=new THREE.Color(sk[0],sk[1],sk[2]);
    grp=new THREE.Group(); grp.frustumCulled=false; micG=new THREE.Group(); micG.frustumCulled=false; grp.add(micG);
    const black=mat(0x0e0f12), foam=mat(0x1b1c20), silver=mat(0x8c9098), skin=mat(skc.getHex()), sleeve=mat(0x2a2d33), cuff=mat(0xd9dde6);
    const head=mesh(geo(new THREE.SphereGeometry(0.036,14,10)),foam); head.position.x=-0.036;                                   /* the round foam head */
    const collar=mesh(geo(new THREE.CylinderGeometry(0.0225,0.0195,0.014,12)),silver); collar.rotation.z=PI/2; collar.position.x=0.004;   /* a small plain collar */
    const handle=mesh(geo(new THREE.CylinderGeometry(0.0165,0.0145,0.19,10)),black); handle.rotation.z=PI/2; handle.position.x=0.108;
    /* the hand: a palm, four fingers round the handle, a thumb along it */
    const palm=mesh(geo(new THREE.SphereGeometry(1,10,8)),skin); palm.scale.set(0.052,0.030,0.040); palm.position.set(0.150,-0.012,0.0);
    for(let k=0;k<4;k++){ const f=mesh(geo(new THREE.TorusGeometry(0.0245,0.0078,6,10,PI*1.15)),skin); f.rotation.y=PI/2; f.rotation.x=0.3; f.position.x=0.078+k*0.0215; }
    const th=mesh(geo(new THREE.CapsuleGeometry(0.0095,0.045,3,6)),skin); th.rotation.z=PI/2; th.position.set(0.104,0.027,0.012);
    const wrist=mesh(geo(new THREE.CylinderGeometry(0.034,0.038,0.10,12)),skin); wrist.rotation.z=PI/2; wrist.position.x=0.235;
    const cf=mesh(geo(new THREE.CylinderGeometry(0.047,0.047,0.045,16)),cuff); cf.rotation.z=PI/2; cf.position.x=0.30;             /* a shirt cuff, then the jacket's sleeve */
    const arm=mesh(geo(new THREE.CylinderGeometry(0.046,0.056,0.55,16)),sleeve); arm.rotation.z=PI/2; arm.position.x=0.325+0.275;      /* the forearm and more: it runs out of the picture at both angles */
    scene.add(grp); }
  /* ---------------- start / stop ---------------- */
  I.start=function(sp){ I.stop(); spec=sp; I.i=sp.i; I.x=sp.x; I.y=sp.y; I.z=sp.z; t=0; I.level=0; I.talk=0; I.ask=0; cur=null; curT=0; nextG=1.2; gi=hash(sp.id+"|g")%97; tone=0;
    const cx=sp.cx, cz=sp.cz, h=hash(sp.id+"|side"); camSide=sp.side!=null?sp.side:((h&1)?1:-1); dabS=sp.dab!=null?sp.dab:1; I.roll=0.09*dabS*(sp.leanSign!=null?sp.leanSign:1);
    /* the bike points 52 degrees off the line to the lens: the camera sees his front and his near side */
    const a=0.58*camSide, ca=Math.cos(a), sa=Math.sin(a); I.fx=cx*ca-cz*sa; I.fz=cx*sa+cz*ca; I.yaw=-Math.atan2(I.fz,I.fx);
    ges.k=G_LOOK; ges.e=0; ges.t=0; ges.s=camSide*(sp.look!=null?sp.look:1); build(sp); I.on=true; };
  I.stop=function(){ if(grp){ scene.remove(grp); } for(const o of own){ try{ o.dispose(); }catch(e){} } own.length=0; grp=null; micG=null; I.on=false; I.i=-1; ges.e=0; };
  /* ---------------- what he does ---------------- */
  /* tone: 0 plain, 1 glad, 2 down, 3 telling a move, 4 shrugging; ask: 1 while the reporter asks */
  I.pose=function(st,dt,level,talking,toneIn,ask){ if(!I.on) return; t+=dt;
    I.level+=(clamp(level||0,0,1)-I.level)*Math.min(1,dt*18); I.talk+=((talking?1:0)-I.talk)*Math.min(1,dt*6); I.ask+=((ask?1:0)-I.ask)*Math.min(1,dt*(ask?3.2:2.6)); if(toneIn!=null) tone=toneIn|0;
    /* a gesture every few seconds while he talks, none while he listens; between them he looks at the reporter */
    if(I.ask>0.3&&cur){ cur=null; ges.k=G_LOOK; ges.t=0; ges.e=0; nextG=t+1.2; }
    if(!cur){ if(I.talk>0.5&&I.ask<0.3&&t>=nextG){ const L=BY_TONE[tone]||BY_TONE[0]; let g=GE[L[gi%L.length]]; if(!I.isWide&&g[0]!==26&&g[0]!==27&&g[0]!==5&&g[0]!==4) g=GE.nod;   /* the close shot keeps 8 % above the helmet: nothing goes up (a raised fist only in the wide shot, after a win) */ gi=(gi*7+3+((hash(spec.id+"|"+Math.floor(t))>>>3)%5))>>>0; cur=g; curT=0; curD=g[2]; ges.k=g[0]; ges.t=0; flip=g[3]||1; } }
    if(cur){ curT+=dt; ges.t=curT; const u=curT/curD; ges.e=u<0.18?sst(0,0.18,u):1-sst(0.72,1,u); if(curT>=curD){ cur=null; nextG=t+1.6+((hash(spec.id+"|n"+Math.floor(t))>>>4)%30)/10; ges.k=G_LOOK; ges.t=0; ges.e=0; } }
    else { ges.k=G_LOOK; ges.t+=dt; const tg=I.ask>0.3?0.78:0.62, d=tg-ges.e; ges.e+=clamp(d,-dt*1.1,dt*1.1); }
    ges.s=-camSide*(spec.look!=null?spec.look:1)*(I.ask>0.3?1.0:0.6);
    st.v=0; st.vw=0; st.acc=0; st.k=0; st.stand=0; st.crouch=0; st.lean=0; st.pitch=0; st.air=false; st.gate=false; st.trk=null; st.kk=0; st.J=null; st.body=null; st.hide=false; st.slo=0; st.whoop=0; st.tl=null; st.rev=0;
    st.dab=dabS*0.95; st.throttle=0; st.slip=0; st.roost=0; st.spinF=0; st.spinR=0; st.compF=0.012; st.compR=0.016; st.mud=spec.mud!=null?spec.mud:0.62; st.lodD=1; st.lodCut=true; st.ges=ges; st.toOK=false; };
  /* ---------------- the cameras ---------------- */
  I.camera=function(shot,u){ if(!I.on) return null; const sp=spec, wide=shot==="wide"; I.isWide=wide; const  dist=(wide?3.9:2.75)-0.10*clamp(u||0,0,1), cx=sp.cx, cz=sp.cz, sw=t;
    const hy=sp.y+(wide?0.95:1.36), eyeH=sp.y+(wide?0.80:1.46);
    /* a very small handheld sway: a few millimetres and a tenth of a degree, two slow waves each */
    const sx=0.006*Math.sin(sw*1.31)+0.004*Math.sin(sw*2.9+1), sy=0.005*Math.sin(sw*1.07+2)+0.003*Math.sin(sw*2.3), lx=0.007*Math.sin(sw*0.9+0.5), ly=0.005*Math.sin(sw*1.6);
    const off=wide?0:0.80, ox=-cz*off, oz=cx*off;   /* the close shot: he stands in the right third, the reporter's arm comes in from the lower right corner */
    ex=sp.x+cx*dist+sx+ox; ez=sp.z+cz*dist+sy+oz; ey=eyeH+sy;
    tx=sp.x+lx+ox; ty=hy+ly; tz=sp.z+oz;
    out.eye[0]=ex; out.eye[1]=ey; out.eye[2]=ez; out.target[0]=tx; out.target[1]=ty; out.target[2]=tz; out.fov=wide?36:27; return out; };
  /* ---------------- after the bones are written: the microphone ---------------- */
  const hcR=[0.020,0.742,0];
  I.late=function(bones,base,wide){ if(!I.on||!micG) return; const k=base+BH*12;
    _m.set(bones[k],bones[k+1],bones[k+2],bones[k+3], bones[k+4],bones[k+5],bones[k+6],bones[k+7], bones[k+8],bones[k+9],bones[k+10],bones[k+11], 0,0,0,1);
    _v.set(0.135,0.742-0.075,0).applyMatrix4(_m);   /* the front of his chin bar */
    _x.set(bones[k],bones[k+4],bones[k+8]).normalize(); micG.visible=!wide;   /* (his head's forward) */
    /* the lens' own axes: where is right, up and toward the lens */
    _d.set(tx-ex,ty-ey,tz-ez).normalize(); _r.crossVectors(_d,_up).normalize(); _u.crossVectors(_r,_d).normalize();
    /* the microphone's head: 10 cm in front of the chin bar and a little below the mouth, it follows his head */
    const wob=0.004*Math.sin(t*2.1)+0.003*Math.sin(t*5.3), go=clamp(I.ask,0,1);
    const mx=_v.x+_x.x*0.10+_u.x*(-0.025+wob), my=_v.y+_x.y*0.10+_u.y*(-0.025+wob), mz=_v.z+_x.z*0.10+_u.z*(-0.025+wob);
    _w.set(_r.x*0.93-_u.x*0.30-_d.x*0.20, _r.y*0.93-_u.y*0.30-_d.y*0.20, _r.z*0.93-_u.z*0.30-_d.z*0.20).normalize();   /* the line of the arm, from the microphone out */
    const e=go*go*(3-2*go), L=1.6*e;   /* asking: the microphone goes out along its own line toward the reporter */
    micG.position.set(mx+_w.x*L,my+_w.y*L,mz+_w.z*L); micG.quaternion.setFromUnitVectors(_xx,_w); };
  return I;
}
