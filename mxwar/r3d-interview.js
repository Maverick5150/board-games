/* MOTOCROSS WAR 3D - THE INTERVIEW STAGE (number 15, 2026-12-26). View only: the model, the lap times and the saved races are never touched.
   A rider after his race, in the 3D world: helmet off (a bare head with a painted face, a team cap, sweat and dirt on it), standing in front of a media wall that carries the race's name, a reporter's hand with the microphone at the edge of the picture.
   He moves a little all the time (breath, weight, the head, the hands by what he says and how his voice is), blinks, and his mouth follows what is said.
   createInterview(env) -> I: I.start(spec), I.stop(), I.on, I.frame(dt) (pose his body -> J, then place the head), I.camera(cam) -> {eye,target,fov}, I.late(rig) (once, after the riders are drawn: hides his helmet).
   env = {THREE, scene, stanceAt, poses (r3d-after.js _poses), NJ, NB, BN, bones(R)}; nothing here allocates in a frame. Everything is made once in start() from a handful of meshes (about 1,400 triangles, 12 draw calls) and taken out again by stop(). */
const PI=Math.PI, D=PI/180;
const SKIN=[[0.93,0.76,0.62],[0.86,0.66,0.50],[0.78,0.57,0.42],[0.66,0.46,0.32],[0.52,0.35,0.24],[0.96,0.80,0.68]];
const HAIR=["#1d1510","#2a1d12","#3b2a18","#56391c","#1a1a1a","#6b4a24"];
function hash(s){ let h=2166136261; s=String(s); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
export function createInterview(env){
  const THREE=env.THREE, scene=env.scene, P=env.poses, ST=P.ST;
  const I={on:false}; let G=null, spec=null, t=0, tt=0, K=null, Q=null, F=null, own=[];
  const _v=new THREE.Vector3(), _w=new THREE.Vector3(), _q=new THREE.Quaternion(), _y=new THREE.Vector3(0,1,0), _m=new THREE.Matrix4(), _hm=new THREE.Matrix4();
  const out={eye:[0,0,0],target:[0,0,0],fov:30}; I.out=out;
  const mat=(c,o)=>{ const m=new THREE.MeshLambertMaterial(Object.assign({color:c},o||{})); own.push(m); return m; };
  const basic=(o)=>{ const m=new THREE.MeshBasicMaterial(o); own.push(m); return m; };
  const geo=g=>{ own.push(g); return g; };
  /* ---------------- the faces and the wall are painted on canvases ---------------- */
  function faceTex(sk,hair,dirt,sweat,seed,brow){
    const c=document.createElement("canvas"); c.width=512; c.height=256; const x=c.getContext("2d"), rg=n=>"rgb("+Math.round(n[0]*255)+","+Math.round(n[1]*255)+","+Math.round(n[2]*255)+")", h=k=>(hash(seed+"|"+k)%1000)/1000;
    x.fillStyle=rg(sk); x.fillRect(0,0,512,256);
    const dk=[sk[0]*0.80,sk[1]*0.74,sk[2]*0.72]; let g=x.createRadialGradient(256,128,10,256,128,150); g.addColorStop(0,"rgba(255,230,210,0.18)"); g.addColorStop(1,"rgba(0,0,0,0.10)"); x.fillStyle=g; x.fillRect(0,0,512,256);
    /* the goggle line: a pale band round the eyes and a darker cheek and forehead (where the dirt got in) */
    x.fillStyle="rgba(255,240,225,0.22)"; x.beginPath(); x.ellipse(256,118,112,30,0,0,2*PI); x.fill();
    /* the brows, the eyes, the nose, the mouth */
    for(const s of [-1,1]){ const ex=256+s*29; x.fillStyle="#f4f0ea"; x.beginPath(); x.ellipse(ex,121,16,8.5,0,0,2*PI); x.fill(); x.fillStyle="#46321f"; x.beginPath(); x.arc(ex+s*-1,121,6.6,0,2*PI); x.fill(); x.fillStyle="#0c0a08"; x.beginPath(); x.arc(ex+s*-1,121,3.2,0,2*PI); x.fill(); x.fillStyle="rgba(255,255,255,0.9)"; x.beginPath(); x.arc(ex+s*-1-1.5,119.5,1.4,0,2*PI); x.fill();
      x.strokeStyle=hair; x.lineWidth=3.4; x.lineCap="round"; x.beginPath(); x.moveTo(ex-s*17,106+brow*s*0.4); x.quadraticCurveTo(ex,99-brow,ex+s*15,105+brow*0.6); x.stroke();
      x.strokeStyle="rgba(60,30,20,0.35)"; x.lineWidth=2; x.beginPath(); x.moveTo(ex-13,127); x.quadraticCurveTo(ex,131,ex+13,127); x.stroke(); }
    x.strokeStyle="rgba("+Math.round(dk[0]*255)+","+Math.round(dk[1]*255)+","+Math.round(dk[2]*255)+",0.8)"; x.lineWidth=3; x.beginPath(); x.moveTo(250,126); x.lineTo(246,150); x.quadraticCurveTo(256,157,266,150); x.lineTo(262,126); x.stroke();
    x.fillStyle="rgba(140,76,66,0.85)"; x.beginPath(); x.ellipse(256,172,17,4,0,0,2*PI); x.fill(); x.fillStyle="rgba(170,92,80,0.85)"; x.beginPath(); x.ellipse(256,179,14,4.6,0,0,2*PI); x.fill(); x.strokeStyle="rgba(80,30,28,0.7)"; x.lineWidth=1.6; x.beginPath(); x.moveTo(239,174); x.quadraticCurveTo(256,177,273,174); x.stroke();
    /* dirt: smudges and a spray under the eyes and on the forehead, more of it after a hard race */
    const n=Math.round(10+dirt*34); for(let i=0;i<n;i++){ const px=150+h("dx"+i)*212, py=(h("dy"+i)<0.55?55+h("dyy"+i)*50:120+h("dyy"+i)*80), r=3+h("dr"+i)*11; x.fillStyle="rgba("+(60+Math.round(h("c"+i)*30))+","+(42+Math.round(h("d"+i)*20))+",28,"+(0.10+0.22*dirt*h("a"+i)).toFixed(2)+")"; x.beginPath(); x.ellipse(px,py,r*1.6,r,h("ro"+i)*3,0,2*PI); x.fill(); }
    /* sweat: small bright beads */
    const ns=Math.round(8+sweat*26); for(let i=0;i<ns;i++){ const px=165+h("sx"+i)*182, py=58+h("sy"+i)*150; x.fillStyle="rgba(255,250,240,"+(0.18+0.3*h("sa"+i)).toFixed(2)+")"; x.beginPath(); x.ellipse(px,py,1.4+h("sr"+i)*2,1.2+h("sr"+i)*1.6,0,0,2*PI); x.fill(); }
    /* a day's stubble on some */
    if(h("stub")<0.4){ x.fillStyle="rgba(40,28,20,0.17)"; x.beginPath(); x.ellipse(256,190,48,26,0,0,2*PI); x.fill(); }
    const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=2; own.push(t); return t; }
  function wallTex(title,sub,col){
    const c=document.createElement("canvas"); c.width=1024; c.height=512; const x=c.getContext("2d");
    let g=x.createLinearGradient(0,0,1024,512); g.addColorStop(0,"#0d1220"); g.addColorStop(1,"#1a2a4a"); x.fillStyle=g; x.fillRect(0,0,1024,512);
    x.save(); x.globalAlpha=0.16; x.fillStyle=col||"#d8ff3d"; for(let i=-2;i<9;i++){ x.beginPath(); x.moveTo(i*150,0); x.lineTo(i*150+60,0); x.lineTo(i*150-120,512); x.lineTo(i*150-180,512); x.fill(); } x.restore();
    x.fillStyle="rgba(255,255,255,0.05)"; for(let i=0;i<14;i++) for(let j=0;j<7;j++) if((i+j)%2===0) x.fillRect(i*74+10,j*74+10,60,60);
    /* a step-and-repeat wall: the race's name over and over in rows, every second row shifted, quiet; so any part of it that the lens sees reads as a press wall */
    let fs=40, tx=String(title||"").toUpperCase(); x.textAlign="center"; x.textBaseline="middle"; x.font="900 "+fs+"px Arial Black, Impact, Arial"; while(x.measureText(tx).width>430&&fs>20){ fs-=2; x.font="900 "+fs+"px Arial Black, Impact, Arial"; }
    for(let j=0;j<8;j++) for(let i=-1;i<3;i++){ const px=i*512+(j%2?256:0)+0, py=40+j*64; x.fillStyle=(j%2?"rgba(216,255,61,0.45)":"rgba(255,255,255,0.40)"); x.fillText(tx,px,py); }
    x.font="700 22px Arial, sans-serif"; x.fillStyle="rgba(205,216,238,0.5)"; for(let j=0;j<8;j++) for(let i=-1;i<3;i++) x.fillText(String(sub||"").toUpperCase(),i*512+(j%2?0:256),70+j*64);
    const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4; own.push(t); return t; }
  /* ---------------- the stage ---------------- */
  let cuff=null, grp=null, headG=null, mouth=null, lidL=null, lidR=null, armM=null, hand=null, micG=null, cap=null, mapM=null;
  const hc=[0.020,0.742,0], HS=1.12;   /* the helmet's centre in rest space: the head sits where it did */
  function mesh(g,m,par){ const o=new THREE.Mesh(g,m); o.frustumCulled=false; (par||grp).add(o); return o; }
  function build(sp){
    const sk=SKIN[sp.skin%SKIN.length], hair=HAIR[(sp.skin*7+sp.seed)%HAIR.length], skc=new THREE.Color(sk[0],sk[1],sk[2]);
    grp=new THREE.Group(); grp.frustumCulled=false;
    /* the media wall, two wings and a low platform; the wall is unlit so it needs no light and no new shader */
    const wt=wallTex(sp.title,sp.sub,sp.accent);
    const wall=mesh(geo(new THREE.PlaneGeometry(6.4,3.2)),basic({map:wt,side:THREE.DoubleSide}));
    const wL=mesh(geo(new THREE.PlaneGeometry(2.4,3.2)),basic({map:wt,side:THREE.DoubleSide})), wR=mesh(geo(new THREE.PlaneGeometry(2.4,3.2)),basic({map:wt,side:THREE.DoubleSide}));
    const base=mesh(geo(new THREE.BoxGeometry(6.4,0.12,0.3)),mat(0x10131c)); I.parts={wall,wL,wR,base};
    const deck=mesh(geo(new THREE.BoxGeometry(3.6,0.10,3.0)),mat(0x23262e)), carpet=mesh(geo(new THREE.BoxGeometry(2.4,0.014,2.0)),mat(0x151a28));
    I.parts.deck=deck; I.parts.carpet=carpet;
    /* his head, in the rest space of the skinned body: a face, a cap, ears, hair behind, a neck */
    headG=new THREE.Group(); headG.matrixAutoUpdate=false; headG.frustumCulled=false; grp.add(headG);
    const hg=new THREE.Group(); hg.position.set(hc[0],hc[1]-0.002,hc[2]); hg.scale.setScalar(HS); headG.add(hg);
    const ft=faceTex(sk,hair,sp.dirt,sp.sweat,sp.id,sp.brow||0), skin=mat(0xffffff,{map:ft});
    const hd=new THREE.Mesh(geo(new THREE.SphereGeometry(1,20,14)),skin); hd.scale.set(0.094,0.114,0.088); hd.position.set(0,0,0); hg.add(hd);
    const hr=new THREE.Mesh(geo(new THREE.SphereGeometry(1,16,9,-0.62*PI,1.24*PI,0,2.15)),mat(hair)); hr.scale.set(0.099,0.118,0.093); hr.position.set(-0.008,+0.002,0); hg.add(hr);
    cap=new THREE.Mesh(geo(new THREE.SphereGeometry(1,16,8,0,2*PI,0,1.30)),mat(sp.cap||0xd8ff3d)); cap.scale.set(0.106,0.098,0.100); cap.position.set(-0.004,0.022,0); cap.rotation.z=0.12; hg.add(cap);
    const vis=new THREE.Mesh(geo(new THREE.CylinderGeometry(0.135,0.135,0.012,18,1,false,PI/2-0.80,1.6)),mat(sp.cap||0xd8ff3d)); vis.position.set(-0.035,0.052,0); vis.rotation.z=-0.13; hg.add(vis);
    for(const s of [-1,1]){ const e=new THREE.Mesh(geo(new THREE.SphereGeometry(1,8,6)),skin); e.scale.set(0.012,0.024,0.009); e.position.set(-0.004,-0.006,s*0.092); hg.add(e); }
    const neck=new THREE.Mesh(geo(new THREE.CylinderGeometry(0.057,0.066,0.12,12)),mat(skc.clone().multiplyScalar(0.86).getHex())); neck.position.set(-0.016,-0.118,0); hg.add(neck);
    mouth=new THREE.Mesh(geo(new THREE.SphereGeometry(1,10,6)),mat(0x3a0f10)); mouth.scale.set(0.005,0.0025,0.014); mouth.position.set(0.0885,-0.047,0); hg.add(mouth);
    lidL=new THREE.Mesh(geo(new THREE.SphereGeometry(1,8,6)),skin.clone()); own.push(lidL.material); lidL.material.map=null; lidL.material.color.copy(skc).multiplyScalar(0.96); lidL.scale.set(0.004,0.0001,0.018); lidL.position.set(0.0895,+0.012,-0.030); hg.add(lidL);
    lidR=lidL.clone(); lidR.position.z=0+0.030; hg.add(lidR);
    /* the reporter: an arm in a dark sleeve with a hand and the microphone (a foam head, a handle, a small flag) */
    micG=new THREE.Group(); grp.add(micG); const mh=new THREE.Mesh(geo(new THREE.CylinderGeometry(0.016,0.013,0.2,10)),mat(0x15171b)); mh.rotation.z=PI/2; micG.add(mh);
    const mf=new THREE.Mesh(geo(new THREE.SphereGeometry(0.036,12,8)),mat(0x2a2d36)); mf.position.x=0.115; micG.add(mf);
    const fl=new THREE.Mesh(geo(new THREE.BoxGeometry(0.052,0.052,0.052)),mat(0xe8edf6)); fl.position.set(0.0,0.035,0); micG.add(fl);
    hand=new THREE.Mesh(geo(new THREE.SphereGeometry(0.043,10,8)),mat(0xc99577)); hand.scale.set(1.2,0.9,0.95); grp.add(hand);
    cuff=new THREE.Mesh(geo(new THREE.CylinderGeometry(0.047,0.047,0.05,12)),mat(0xdfe5f0)); cuff.frustumCulled=false; grp.add(cuff);
    armM=new THREE.Mesh(geo(new THREE.CylinderGeometry(0.034,0.044,1,10)),mat(0x1b2230)); armM.frustumCulled=false; grp.add(armM);
    scene.add(grp); own.push(grp);
  }
  /* ---------------- start / stop ---------------- */
  /* spec: {i (his index in the riders), x,y,z (where he stands), cx,cz (a unit vector from him to the camera), title, sub, accent, cap (team colour), skin, seed, id, dirt, sweat, brow, voice (0..11), g (ground height fn), tm (his unit-speed clock start)} */
  I.start=function(sp){ I.stop(); spec=sp; build(sp); t=0; tt=0; I.on=true; I.i=sp.i; I.level=0; I.talk=0; I.blink=0; I.nextBlink=1.5+((hash(sp.id)%100)/50);
    Q={world:{gy:sp.g},G:null,W:null}; /* he faces the reporter, who stands a little to the right of the camera (the camera's right is (cz, -cx)) */
    const rx=sp.cz, rz=-sp.cx, fx=sp.cx*Math.cos(0.42)+rx*Math.sin(0.42), fz=sp.cz*Math.cos(0.42)+rz*Math.sin(0.42); I.h=Math.atan2(fz,fx); I.rx=rx; I.rz=rz;
    F={x:sp.x,z:sp.z,h:I.h,f:[-1,1].map(s=>{ const X=sp.x-Math.sin(I.h)*0.125*s*0.85, Z=sp.z+Math.cos(I.h)*0.125*s*0.85; return [X,sp.g(X,Z)+0.09,Z,I.h+0.14*s]; }),br:2.4+0.4*((hash(sp.id)%10)/10),ph:6*((hash(sp.id+"p")%100)/100),lk:16+14*((hash(sp.id+"l")%100)/100),t0:0};
    K=timeline(sp);
    /* the stage in the world: the wall behind him (away from the camera), the platform under him */
    const g=sp.y; grp.position.set(0,0,0);
    const pw=I.parts, bx=sp.x-sp.cx*2.05, bz=sp.z-sp.cz*2.05, ang=Math.atan2(sp.cx,sp.cz);
    pw.wall.position.set(bx,g+1.6,bz); pw.wall.rotation.y=ang; pw.base.position.set(bx+sp.cx*0.12,g+0.06,bz+sp.cz*0.12); pw.base.rotation.y=ang;
    pw.wL.position.set(bx+rx*-3.7+sp.cx*0.85,g+1.6,bz+rz*-3.7+sp.cz*0.85); pw.wL.rotation.y=ang+0.45; pw.wR.position.set(bx+rx*3.7+sp.cx*0.85,g+1.6,bz+rz*3.7+sp.cz*0.85); pw.wR.rotation.y=ang-0.45;
    pw.deck.position.set(sp.x-sp.cx*0.2,g-0.015,sp.z-sp.cz*0.2); pw.deck.rotation.y=ang; pw.carpet.position.set(sp.x-sp.cx*0.1,g+0.047,sp.z-sp.cz*0.1); pw.carpet.rotation.y=ang;
    return I; };
  I.stop=function(){ if(grp){ scene.remove(grp); } own.forEach(o=>{ try{ o.dispose&&o.dispose(); }catch(e){} }); own.length=0; grp=headG=mouth=lidL=lidR=armM=hand=micG=cap=cuff=null; I.on=false; spec=null; G=null; K=null; };
  /* ---------------- his poses over the talk: a seeded timeline of what he does with his body ---------------- */
  const V=[ /* by voice: which poses he likes (ST = standing; the rest are the pack's own) */
    ["N","S","L"],["UPS","S","L","N"],["N","HIPS","L"],["HIPS","S","GOG"],["N","L","S"],["UPS","HIPS","S"],["HIPS","GOG","N","S"],["HEADS","GOG2","N"],["N","HIPS","L"],["S","L","UPS","GOG"],["N","L","S"],["S","N","HIPS","L"] ];
  function mk(o){ const p=ST.slice(); if(o.ang) p.splice(3,5,...o.ang); return p; }
  function poseOf(code,r){ switch(code){
      case "N": return ST; case "S": return mk({ang:[3,7,r*7,r*6,10]}); case "L": return mk({ang:[1,6,r*4,r*18,14]});
      case "HIPS": return P.HIPS; case "GOG": return P.GOG; case "GOG2": return P.GOG2; case "HEADS": return P.HEAD; case "UPS": return P.UP; default: return ST; } }
  function timeline(sp){ const list=V[(sp.voice|0)%V.length], T=[[-1,ST,0.1]]; let tm=0.4, i=0, h=hash(sp.id+"|tl"); T.push([0,ST,0.01]);
    while(tm<60){ const code=list[(h>>>(i%12))%list.length], r=(((h>>>(i%9))&1)?1:-1), p=poseOf(code,r), a=0.9+((h>>>(i%7))%10)/12, stay=(code==="HEADS"||code==="UPS"?1.6:2.2)+((h>>>(i%5))%20)/9;
      T.push([tm,p,a]); tm+=a+stay; if(code!=="N"){ T.push([tm,ST,1.0]); tm+=1.0+0.8+((h>>>(i%6))%10)/10; } i++; h=Math.imul(h,1103515245)+12345>>>0; }
    T.t1=tm; return T; }
  /* ---------------- every frame ---------------- */
  const Jv=new Float64Array(env.NJ||56);
  I.J=Jv;
  I.frame=function(dt,level,talking){ if(!I.on) return null; t+=dt; tt+=dt; I.level+=(clamp(level||0,0,1)-I.level)*Math.min(1,dt*18); I.talk+=((talking?1:0)-I.talk)*Math.min(1,dt*6);
    env.stanceAt(Q,F,K,t,Jv); return Jv; };
  const NBN=env.NB||17, BH=env.BN?env.BN.HEAD:4;
  /* after poseRider wrote his bones: the head and the neck ride on the head bone; the arm and the microphone are placed; blinks and the mouth */
  I.place=function(bones,base,dt){ if(!I.on||!headG) return; const k=base+BH*12;
    _hm.set(bones[k],bones[k+1],bones[k+2],bones[k+3], bones[k+4],bones[k+5],bones[k+6],bones[k+7], bones[k+8],bones[k+9],bones[k+10],bones[k+11], 0,0,0,1); headG.matrix.copy(_hm); headG.matrixWorldNeedsUpdate=true; headG.updateMatrixWorld(true);
    /* the mouth: opens with the level of the voice, a closed line between words */
    const o=I.talk*I.level; mouth.scale.set(0.005,0.0020+0.0075*o,0.011+0.004*o+0.002*I.talk);
    I.nextBlink-=dt; if(I.nextBlink<=0&&I.blink<=0){ I.blink=0.17; I.nextBlink=2.2+((hash(spec.id+"|b"+Math.floor(tt))%100)/22); }
    if(I.blink>0){ I.blink-=dt; const u=1-Math.abs(I.blink/0.085-1); const s=clamp(u,0,1); lidL.scale.y=lidR.scale.y=0.0001+0.0125*s; } else lidL.scale.y=lidR.scale.y=0.0001;
    /* his mouth in the world, for the microphone: the head bone's matrix applied to the mouth's rest place */
    _v.set(hc[0]+0.09*HS,hc[1]-0.05*HS,hc[2]).applyMatrix4(_hm); mx=_v.x; my=_v.y; mz=_v.z;
    const sp=spec, ax=mx+I.rx*0.22+sp.cx*0.12, az=mz+I.rz*0.22+sp.cz*0.12, ay=my-0.085+0.010*Math.sin(tt*1.3);
    /* the mic's head is just in front of his chin, a little to the side; the hand holds the handle; the arm goes off the picture */
    micG.position.set(ax,ay,az); micG.rotation.set(0,0,0); _w.set(mx-ax+ -I.rx*0.02,my-ay-0.01,mz-az); micG.quaternion.setFromUnitVectors(_y.set(1,0,0),_w.normalize());
    hand.position.set(ax+I.rx*0.14+sp.cx*0.06,ay-0.06,az+I.rz*0.14+sp.cz*0.06);
    const sx=ax+I.rx*0.95+sp.cx*0.50, sy=ay-0.55, sz=az+I.rz*0.95+sp.cz*0.50;   /* the shoulder, out of the picture */
    _v.set(sx-hand.position.x,sy-hand.position.y,sz-hand.position.z); const len=_v.length(); armM.position.set((sx+hand.position.x)/2,(sy+hand.position.y)/2,(sz+hand.position.z)/2); armM.scale.set(1,len,1); armM.quaternion.setFromUnitVectors(_y.set(0,1,0),_v.normalize()); cuff.position.set(hand.position.x+_v.x*0.075,hand.position.y+_v.y*0.075,hand.position.z+_v.z*0.075); cuff.quaternion.copy(armM.quaternion); };
  let mx=0,my=0,mz=0;
  /* the camera: a medium close-up from the front, a little off the middle, a slow push in; a second shot (a wider one) on request */
  I.camera=function(shot,u){ if(!I.on) return null; const sp=spec, y0=sp.y, hy=y0+1.60;
    const dist=(shot==="wide"?4.3:2.55)-0.18*clamp(u||0,0,1)-0.05*Math.sin(tt*0.5), lat=shot==="wide"?0.15:0.34, hgt=hy-(shot==="wide"?0.30:0.04)+0.02*Math.sin(tt*0.37);
    const ex=sp.x+sp.cx*dist+I.rx*lat, ez=sp.z+sp.cz*dist+I.rz*lat; out.eye[0]=ex; out.eye[1]=hgt; out.eye[2]=ez;
    out.target[0]=sp.x+I.rx*(shot==="wide"?0:-0.07); out.target[1]=hy-(shot==="wide"?0.55:0.10); out.target[2]=sp.z+I.rz*(shot==="wide"?0:-0.07); out.fov=shot==="wide"?34:27; return out; };
  /* his face's world place (the depth of field and the lens) */
  I.focus=function(v){ return v.set(mx,my,mz); };
  return I;
}
