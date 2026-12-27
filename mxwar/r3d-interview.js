/* MOTOCROSS WAR 3D - THE INTERVIEW, A REAL TV INTERVIEW (number 15, rebuilt by E3 2026-12-27; the CEO: "the interview process is horrible ... make it look like a real race interview").
   View only: the model, the lap times and the saved races are never touched, nothing here uses the model's random draw (every choice is a hash of the rider's id and the race).
   WHAT IS ON THE STAGE: the rider STANDS beside his bike (the game's own rider, drawn from his joints with his boots planted: r3d-iv-man.js), helmet and tinted goggles on, no face is ever drawn; the reporter (a whole person, hair, jacket, a plain black
   microphone with a cube head) stands close to the lens' side, a mechanic or a team mate, crew who walk by and fans who wave behind a fence stand and move behind him; the set differs every time (8 set-ups: the finish line, the podium steps, beside the transporter, the
   fence with the fans, the team's tent, his bike with the mechanic, the start straight, walking and talking), with the stands or the hill soft behind (the game's own depth of field on the big tiers, the page's soft layer on the others).
   WHAT HE DOES: he breathes hard and it calms down; his hands are springs (wind-up and follow-through), one hand explains the pass, two the jump, a shrug, a look back at the track, a nod, a drink from a bottle, a hand to the helmet; the hand
   beats and the head follow the loudness and the pauses of his recorded voice (the level of the clip's own samples: V.interviewSay(level, ...)).
   THE CAMERA: shoulder high, chest to helmet, he stands in the right third and looks past the reporter's shoulder (the reporter's back and arm fill the left edge); a hand-held breath; a second angle (the reaction, from the other side, tighter) and a wide one of the set.
   createInterview(env) -> I: I.start(spec), I.stop(), I.on, I.i, I.J (his joints for poseRider), I.bikeM, I.ext[] ({i, J, bikeM}: team mates posed the same way), I.step(dt, T, level, talking, tone, ask, key), I.camera(shot, u) -> {eye, target, fov}.
   env = {THREE, scene, gy(x, z)}. The set is made once in start() (about 6,000 triangles, 12 draw calls) and taken out by stop(). */
import {createMan} from "./r3d-iv-man.js";
import {makePerson,makeStatic,makeBlobs} from "./r3d-iv-folk.js";
const PI=Math.PI;
function hash(s){ let h=2166136261; s=String(s); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function rng(seed){ let a=seed>>>0||1; return ()=>{ a=(a+0x6D2B79F5)|0; let t=Math.imul(a^a>>>15,1|a); t=(t+Math.imul(t^t>>>7,61|t))^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const clamp=(x,a,b)=>x<a?a:x>b?b:x, sst=(a,b,x)=>{ const t=clamp((x-a)/((b-a)||1e-9),0,1); return t*t*(3-2*t); }, lerp=(a,b,t)=>a+(b-a)*t;
const SKINS=[[0.93,0.76,0.62],[0.86,0.66,0.50],[0.78,0.57,0.42],[0.66,0.46,0.32],[0.52,0.35,0.24],[0.96,0.80,0.68]];
const JACKETS=[0x23415f,0x5b2f2f,0x2c4a3a,0x3a3a40,0x7a6a3c,0x1d2c4a,0x4a3a58,0x6a2d1c], HAIRS=[0x2a1d14,0x15110f,0x5a4026,0x8a6a3a,0x1c1612,0x6a5a4a], TROUS=[0x23262c,0x30343b,0x4a4538,0x1f2733], TEAM_NAMES=0;
const SETUPS=["finish","podium","truck","fence","tent","bike","start","walk"];
/* what each set-up needs of the ground: where along the lap (a share of it; the finish is the end of the lap), how far from the track's middle (m, tried on both sides), the lens' height above ground */
const WHERE={ finish:[0.985,[9,11]], podium:[0.93,[10,12]], truck:[0.50,[12,16]], fence:[0.20,[9,12]], tent:[0.65,[11,15]], bike:[0.30,[8,10]], start:[0.015,[7,9]], walk:[0.40,[0,6]] };
export const WHERE_OF=(k)=>WHERE[SETUPS[k%SETUPS.length]];
export const SETUP_NAMES=SETUPS;
export function createInterview(env){
  const THREE=env.THREE, scene=env.scene, gy0=env.gy||((x,z)=>0);
  const I={on:false,i:-1,level:0,talk:0,ask:0,J:null,bikeM:new Float64Array(16),ext:[],x:0,y:0,z:0,kind:""}; let spec=null, t=0, M=null, own=[], grp=null, folk=[], statics=null, blobs=null, bottle=null, R_=null, MECH=null, FANS=[], WALK=[], rep=null, repS=null, setup=0, camSide=1, anchor={x:0,z:0}, E1=[1,0], RR=[0,1], gesture=null, gT=0, gD=1, gNext=2.5, gi=0, tone=0, key="", drink=0, lastLevel=0, kick=0, nodT=-9, looks=0, tLook=0, shW=0;
  const out={eye:[0,0,0],target:[0,0,0],fov:30}; I.out=out;
  const V3=()=>new THREE.Vector3(), hv=V3(), wv=V3(), rv=V3(), rq=new THREE.Quaternion();
  const wp=(a,b)=>[anchor.x+E1[0]*a+RR[0]*b*camSide, anchor.z+E1[1]*a+RR[1]*b*camSide];   /* a place in the stage's frame: a along the lens' axis (toward the camera), b to the screen's right */
  const gyF=(x,z)=>gy0(x,z);
  function mat16(o,x,y,z,h,roll){ const c=Math.cos(h), s=Math.sin(h), cr=Math.cos(roll), sr=Math.sin(roll); o[0]=c; o[1]=0; o[2]=s; o[3]=0; o[4]=-s*sr; o[5]=cr; o[6]=c*sr; o[7]=0; o[8]=-s*cr; o[9]=-sr; o[10]=c*cr; o[11]=0; o[12]=x; o[13]=y; o[14]=z; o[15]=1; }
  /* ---------------- the set ---------------- */
  function build(sp){
    const rnd=rng(hash(sp.id+"|"+sp.seed+"|set")), nm=SETUPS[setup], team=sp.cap!=null?sp.cap:0x3366aa, S=makeStatic();
    const P=(a,b)=>{ const q=wp(a,b); return [q[0],gyF(q[0],q[1]),q[1]]; };
    const hdg=(a0,b0,a1,b1)=>{ const p=wp(a0,b0), q=wp(a1,b1); return Math.atan2(q[1]-p[1],q[0]-p[0]); };
    const rotated=(fn)=>fn;
    /* helpers that put a thing on the ground at (a, b) turned by r (round y) */
    const boxAt=(a,b,sx,sy,sz,y0,c,r)=>{ const p=P(a,b); S.box(p[0],p[1]+y0+sy/2,p[2],sx,sy,sz,c,r||0); };
    const cylAt=(a,b,r0,r1,h,y0,c,seg)=>{ const p=P(a,b); S.cyl(p[0],p[1]+y0+h/2,p[2],r0,r1,h,c,seg||10); };
    const faceYaw=()=>-Math.atan2(E1[1],E1[0]);   /* a box's yaw so that its x-axis runs along the lens' axis */
    const yawAlong=faceYaw();
    const ad=[0xb8c0cc,0x2d3a52,0xd8d2c4,0x3a4a3a,0x7a2f2f,0x2e5a7a];   /* the boards: plain colours (no marks of any company) */
    const fence=(b0,b1,a,h)=>{ const n=Math.max(2,Math.round(Math.abs(b1-b0)/1.5)); for(let k=0;k<n;k++){ const b=lerp(b0,b1,(k+0.5)/n), c=ad[(k*3+(hash(sp.id)&7))%ad.length]; boxAt(a,b,0.06,0.62,Math.abs(b1-b0)/n*0.96,0.30,c,yawAlong); cylAt(a,lerp(b0,b1,k/n),0.04,0.04,h||1.15,0,0x30343b,6); } boxAt(a,(b0+b1)/2,0.07,0.06,Math.abs(b1-b0),(h||1.15)-0.05,0x9aa0a8,yawAlong); };
    const crowd=(a,b0,b1,n,rows)=>{ for(let k=0;k<n;k++){ const b=lerp(b0,b1,(k+rnd()*0.6)/n), aa=a-(rows?Math.floor(rnd()*rows)*0.9:0)-rnd()*0.3, p=P(aa,b), per=makePerson({h:1.60+rnd()*0.28,skin:SKINS[(rnd()*6)|0],jacket:JACKETS[(rnd()*JACKETS.length)|0],trousers:TROUS[(rnd()*4)|0],hair:HAIRS[(rnd()*6)|0],hairStyle:rnd()<0.3?"long":"short",cap:rnd()<0.3?[0xc8372d,0x2d6a3c,0x2a3a6a,0xd8d2c4][(rnd()*4)|0]:null,phone:rnd()<0.35,build:0.95+rnd()*0.2}); per.place(p[0],p[1],p[2],Math.atan2(-E1[1],-E1[0])+(rnd()-0.5)*0.5); scene.add(per.root); folk.push(per); FANS.push({p:per,ph:rnd()*6.28,kind:rnd()<0.35?1:0,x:p[0],y:p[1],z:p[2],bi:-1}); } };
    const flagPole=(a,b,c)=>{ cylAt(a,b,0.04,0.04,6.0,0,0xcfd2d6,6); boxAt(a,b,0.02,0.9,1.4,4.6,c,yawAlong); };
    /* the ground behind him: always something at several depths (the lens makes it soft) */
    if(nm==="finish"){ fence(-6,6,-3.4,1.15); crowd(-3.9,-5.5,5.5,9,2); flagPole(-6,-5,0xc8372d); flagPole(-6.5,4.5,0x2d6a3c);
      const p0=wp(-4.6,-4.2), p1=wp(-4.6,4.2); const q=[p0,p1]; q.forEach((p,k)=>S.cyl(p[0],gyF(p[0],p[1])+2.6,p[1],0.12,0.12,5.2,0x2a2d33,8)); const m=wp(-4.6,0); S.box(m[0],gyF(m[0],m[1])+5.0,m[1],0.35,0.7,8.6,0x1f2128,yawAlong); for(let k=0;k<10;k++){ const b=-4.0+k*0.8, pp=wp(-4.43,b); S.box(pp[0],gyF(pp[0],pp[1])+5.0,pp[1],0.02,0.34,0.38,(k&1)?0xf2f2f2:0x111111,yawAlong); } }
    else if(nm==="podium"){ boxAt(-3.2,0,1.6,0.52,2.0,0,0xcfd2d6,yawAlong); boxAt(-3.2,-2.0,1.6,0.38,2.0,0,0xb9bec6,yawAlong); boxAt(-3.2,2.0,1.6,0.28,2.0,0,0xa7acb4,yawAlong); boxAt(-4.3,0,0.1,2.6,7.0,0,0x232830,yawAlong); boxAt(-4.25,0,0.06,0.5,7.0,1.2,team,yawAlong); flagPole(-4.6,-3.6,team); flagPole(-4.6,3.6,0xd8d2c4); crowd(-6.0,-6,6,10,3); fence(-7,7,-5.2,1.1); }
    else if(nm==="truck"){ const col=team, bx=-6.2; boxAt(bx,0,7.5,2.7,2.5,0.55,0xe4e6ea,yawAlong+PI/2); boxAt(bx,0,7.52,0.5,2.52,1.7,col,yawAlong+PI/2); boxAt(bx-0.0,-4.7,2.2,2.0,2.4,0.5,0xdadde2,yawAlong+PI/2); boxAt(bx+1.2,3.6,0.12,2.3,2.0,0.6,0x15171b,yawAlong+PI/2);
      for(const bb of [-3.2,2.8]) for(const sd of [-1.26,1.26]){ const q=wp(bx+sd,bb); S.box(q[0],gyF(q[0],q[1])+0.5,q[1],1.0,1.0,0.32,0x16171a,yawAlong); } boxAt(-3.4,3.3,0.5,1.0,1.2,0,0x6a5a46,yawAlong); boxAt(-3.3,-1.8,0.6,0.55,0.6,0,0xb83a2c,yawAlong); cylAt(-2.6,3.0,0.33,0.33,0.34,0,0x171717,10); cylAt(-2.6,3.0,0.33,0.33,0.34,0.34,0x1d1d1d,10); fence(-9,5,-10.4,1.1); }
    else if(nm==="fence"){ fence(-5,7,-3.0,1.15); crowd(-3.5,-5,7,13,2); crowd(-5.0,-7,8,9,2); S.box(...(()=>{ const q=wp(-5.2,1); return [q[0],gyF(q[0],q[1])+2.2,q[1]]; })(),0.1,1.5,6.0,0x2d3a52,yawAlong); flagPole(-7,-6,team); }
    else if(nm==="tent"){ const col=team, a=-4.6; for(const [da,db] of [[-1.7,-2.2],[-1.7,2.2],[1.7,-2.2],[1.7,2.2]]) cylAt(a+da,db,0.05,0.05,2.3,0,0xc2c6cc,6); const q=wp(a,0), top=gyF(q[0],q[1])+2.3; S.box(q[0],top+0.04,q[1],3.6,0.08,4.6,col,yawAlong); S.box(q[0],top+0.28,q[1],2.4,0.5,3.4,col,yawAlong); boxAt(a-1.0,0,0.9,0.9,2.4,0,0x7a7f86,yawAlong); boxAt(a-1.4,-1.6,0.5,1.1,0.8,0,0x3b3f46,yawAlong); boxAt(a+0.4,1.7,0.6,0.6,0.7,0,0xb83a2c,yawAlong); cylAt(a+0.6,-1.8,0.28,0.28,0.55,0,0x1a1a1a,10); cylAt(a+0.6,-1.8,0.28,0.28,0.55,0.55,0x222222,10); crowd(-9,-6,6,8,2); }
    else if(nm==="bike"){ boxAt(-3.2,0,0.9,0.5,5.0,0,0x2a2d33,yawAlong); boxAt(-3.0,1.6,0.6,0.5,0.9,0,0x6a5a46,yawAlong); cylAt(-3.4,-2.0,0.3,0.3,0.5,0,0x1a1a1a,10); crowd(-8,-8,8,9,3); fence(-10,10,-7.4,1.1); }
    else if(nm==="start"){ for(let k=0;k<8;k++){ boxAt(-3.0-k*0.5,-3.5+k*1.0,0.08,0.7,0.8,0,ad[k%ad.length],yawAlong); } boxAt(-3.2,0,0.12,2.0,7.0,1.6,0x2d3a52,yawAlong); crowd(-7.5,-7,7,10,3); flagPole(-5,4.5,team); }
    else { crowd(-8,-7,7,10,3); flagPole(-6.4,-4,0xc8372d); fence(-10,10,-4.8,1.1); }
    statics=S.mesh(); statics.renderOrder=1; scene.add(statics); own.push(S);
    return rnd;
  }
  /* ---------------- start / stop ---------------- */
  I.start=function(sp){ I.stop(); spec=sp; I.i=sp.i; t=0; I.level=0; I.talk=0; I.ask=0; gesture=null; gT=0; gNext=3.2; tone=0; key=""; drink=0; lastLevel=0; kick=0; nodT=-9; looks=0; tLook=0; shW=0;
    setup=((sp.setup|0)%SETUPS.length+SETUPS.length)%SETUPS.length; I.kind=SETUPS[setup]; const h0=hash(sp.id+"|"+sp.seed); camSide=(sp.side!=null?sp.side:((h0&1)?1:-1));
    E1=[sp.cx,sp.cz]; RR=[sp.cz,-sp.cx]; anchor={x:sp.x,z:sp.z}; const rnd=build(sp);
    /* the rider: standing, facing the reporter who stands a step towards the lens and to the screen's left (b < 0 with camSide) */
    M=createMan(gyF,h0%97); const rp=wp(0.74,-0.40); M.x=anchor.x; M.z=anchor.z; M.h=Math.atan2(rp[1]-anchor.z,rp[0]-anchor.x); if(setup===7){ M.h=Math.atan2(RR[1]*camSide,RR[0]*camSide); } M.lean=0.5; M.crouch=0.10; M.breath=1; M.look=0; M.hand[0].w=M.hand[1].w=9; I.J=M.J; M.step(0.016,0);
    /* the bike: standing on its stand behind him, or beside */
    const bp=wp(-1.25,0.95); I.bx=bp[0]; I.bz=bp[1]; I.bh=Math.atan2(RR[1]*camSide,RR[0]*camSide)+0.25*(h0&2?1:-1); I.bike=true; mat16(I.bikeM,I.bx,gyF(I.bx,I.bz)+0.02,I.bz,I.bh,0.2);
    /* the reporter */
    rep=makePerson({h:1.74+((h0>>3)%9)/100,skin:SKINS[(h0>>5)%6],jacket:JACKETS[(h0>>7)%JACKETS.length],trousers:TROUS[(h0>>9)%4],hair:HAIRS[(h0>>11)%6],hairStyle:(h0>>13)&1?"long":(h0>>14)&1?"bun":"short",mic:true,build:0.96+((h0>>15)%8)/60}); scene.add(rep.root); folk.push(rep);
    const rr=wp(0.74,-0.40); repS={x:rr[0],z:rr[1]}; rep.place(rr[0],gyF(rr[0],rr[1]),rr[1],Math.atan2(anchor.z-rr[1],anchor.x-rr[0]));
    /* a mechanic or a team mate, standing and watching, near the bike */
    const mp=wp(-1.15,-0.65), mh=(sp.cap!=null?sp.cap:0x3366aa); MECH=makePerson({h:1.80,skin:SKINS[(h0>>2)%6],jacket:mh,shirt:mh,trousers:0x23262c,hair:HAIRS[(h0>>6)%6],cap:mh,build:1.05}); scene.add(MECH.root); folk.push(MECH);
    MECH.place(mp[0],gyF(mp[0],mp[1]),mp[1],Math.atan2(anchor.z-mp[1],anchor.x-mp[0])); MECH.x=mp[0]; MECH.z=mp[1]; MECH.ph=(h0%11)/3;
    /* two crew who walk by behind him, back and forth */
    WALK=[]; for(let k=0;k<2;k++){ const a0=-3.6-k*1.8, b0=(k?4:-4), p=makePerson({h:1.66+((h0>>k)%10)/60,skin:SKINS[(h0>>(k+1))%6],jacket:JACKETS[(h0>>(k+3))%JACKETS.length],trousers:TROUS[(h0>>(k+5))%4],hair:HAIRS[(h0>>(k+9))%6],cap:k?0xd8d2c4:null,bottle:!!k}); scene.add(p.root); folk.push(p); WALK.push({p:p,a:a0,b0:b0,dir:k?-1:1,ph:k*2.1,sp:0.9+0.15*k}); }
    for(const f of FANS){ f.p.bones.forEach(()=>0); }
    blobs=makeBlobs(2+1+1+WALK.length+FANS.length); scene.add(blobs.mesh);
    /* the bottle in his hand (drinking) */
    bottle=new THREE.Mesh(new THREE.CylinderGeometry(0.032,0.032,0.19,8,1),new THREE.MeshLambertMaterial({color:0x3b8fd6})); bottle.visible=false; bottle.frustumCulled=false; scene.add(bottle); own.push(bottle.geometry,bottle.material);
    /* team mates of his own team who stand and walk by (the same rider figure, from his joints) */
    I.ext=[]; (sp.ext||[]).slice(0,2).forEach((q,k)=>{ const m=createMan(gyF,(h0>>k)%89), pp=k?wp(-0.9,2.4):wp(-0.4,-2.6); m.x=pp[0]; m.z=pp[1]; m.h=Math.atan2(anchor.z-pp[1],anchor.x-pp[0])+(k?0.7:-0.5); m.breath=0.35; m.step(0.016,0); const bq=k?wp(-3.0,3.4):wp(-2.5,-3.8); const bm=new Float64Array(16); mat16(bm,bq[0],gyF(bq[0],bq[1])+0.02,bq[1],Math.atan2(RR[1],RR[0])+k,0.2); I.ext.push({i:q.i,m:m,J:m.J,bikeM:bm,bx:bq[0],bz:bq[1],bh:Math.atan2(RR[1],RR[0])+k}); });
    I.walkSet=setup===7; if(I.walkSet){ const rw=wp(0.70,0.10); repS.x=rw[0]; repS.z=rw[1]; rep.place(rw[0],gyF(rw[0],rw[1]),rw[1],M.h); } I.on=true; I.step(0.016,0,0,false,0,false,""); };
  I.stop=function(){ if(statics){ scene.remove(statics); statics.geometry.dispose(); statics.material.dispose(); statics=null; } for(const p of folk){ scene.remove(p.root); p.dispose(); } folk.length=0; FANS.length=0; WALK=[]; rep=null; MECH=null;
    if(blobs){ scene.remove(blobs.mesh); blobs.dispose(); blobs=null; } if(bottle){ scene.remove(bottle); bottle=null; } for(const o of own){ try{ o.dispose&&o.dispose(); }catch(e){} } own.length=0; I.on=false; I.i=-1; I.ext=[]; M=null; };
  /* ---------------- what he does ---------------- */
  /* the gestures (hand goals in the frame of his shoulders: forward, right, up; r = +1 his right hand) */
  const REST=[[0.03,-0.23,-0.50],[0.03,0.23,-0.50]], HIP=[[0.0,-0.31,-0.42],[0.0,0.31,-0.42]];
  const TONE_G={ 0:["nod","hip","track","wipe","pass"], 1:["fist","pass","chest","nod","bottle"], 2:["shrug","down","wipe","hip","bottle"], 3:["pass","track","pass","hip","jump"], 4:["shrug","nod","hip","track"] };
  const KEY_G=[[/^(s_|start|hole)/,["track","pass","nod"]],[/^(took_lead|pass|l_pass|battle|l_push|l_out)/,["pass","pass","jump"]],[/^fall/,["down","track","shrug","wipe"]],[/^(win|c_win|l_held)/,["fist","chest","nod","bottle"]],[/^(dnf|l_lost|passed)/,["shrug","down","hip"]],[/^(t_whoops|t_ruts|t_rough)/,["track","shrug"]]];
  const DUR={nod:1.6,hip:2.6,track:2.4,wipe:2.0,pass:2.4,fist:2.2,chest:2.0,bottle:3.2,shrug:2.0,down:2.4,jump:2.6,look:1.2};
  function pickGesture(){ let L=null; for(const q of KEY_G) if(q[0].test(key)){ L=q[1]; break; } if(!L||(gi&1)) L=TONE_G[tone]||TONE_G[0]; const g=L[gi%L.length]; gi=(gi*5+3+((hash(spec.id+"|"+Math.floor(t*3))>>>3)%7))>>>0; return g; }
  const _h=[0,0,0], _hd=[0,0,0];
  function actions(dt){ const sg=(hash(spec.id)&1)?1:-1; let lean=0.012, twist=0, look=0, pitch=0, tilt=0, g0=REST[0], g1=REST[1], w0=7, w1=7, cr=0;
    const u=gesture?clamp(gT/gD,0,1):0, e=gesture?(u<0.2?sst(0,0.2,u):1-sst(0.74,1,u)):0, wave=Math.sin(t*5.1)*0.5, k=kick*0.06;
    const G=gesture; let a=null, b=null;
    /* two goals for each hand: what the hand does in this gesture, and where it rests; the gesture's strength e blends them */
    const baseL=HIP[0], baseR=REST[1];
    let tl=baseL, tr=baseR;
    switch(G){
      case "pass": { const q=sst(0.15,0.85,u); tr=[0.30+0.26*q,0.18-0.42*q,-0.22+0.18*Math.sin(q*PI)+k]; tl=baseL; twist=0.25*e*sg; look=0.15*e; break; }
      case "jump": { const q=sst(0.1,0.8,u); tr=[0.38,0.22,-0.28+0.58*q+k]; tl=[0.38,-0.22,-0.28+0.58*q+k]; lean=-0.04*e; pitch=-0.08*e; break; }
      case "track": { tr=[0.56,0.16+0.10*sg,0.0]; tl=baseL; twist=0.55*e*sg; look=0.5*e*sg; break; }
      case "wipe": { tr=[0.20,0.04,0.30+0.03*Math.sin(t*9)]; tl=baseL; pitch=0.18*e; break; }
      case "fist": { tr=[0.28,0.15,0.34+k]; tl=baseL; lean=-0.05*e; pitch=-0.12*e; break; }
      case "chest": { tr=[0.22,0.07,-0.16+k]; tl=[0.0,-0.31,-0.40]; pitch=0.12*e; break; }
      case "shrug": { tr=[0.30,0.40,-0.30+0.05*e]; tl=[0.30,-0.40,-0.30+0.05*e]; tilt=0.07*e*sg; pitch=0.10*e; lean=-0.03*e; break; }
      case "down": { tr=[0.20,0.12,-0.45]; tl=baseL; pitch=0.35*e; look=0.2*e*sg; break; }
      case "bottle": { tr=[0.27,0.06,0.10-0.03*sst(0.3,0.5,u)]; tl=baseL; pitch=-0.18*sst(0.3,0.55,u)*(1-sst(0.7,0.9,u)); break; }
      case "nod": { pitch=0.17*Math.sin(Math.min(1,u*1.0)*PI*2)*e; tl=baseL; tr=baseR; break; }
      default: break; }
    const bL=lerp(0,1,e); g0=[lerp(HIP[0][0],tl[0],e||0), lerp(HIP[0][1],tl[1],e||0), lerp(HIP[0][2],tl[2],e||0)]; g1=[lerp(REST[1][0],tr[0],e||0), lerp(REST[1][1],tr[1],e||0), lerp(REST[1][2],tr[2],e||0)];
    if(G==="jump"||G==="shrug"||G==="chest"){ g0=[lerp(HIP[0][0],tl[0],e), lerp(HIP[0][1],tl[1],e), lerp(HIP[0][2],tl[2],e)]; }
    /* while the reporter asks: he listens, hands low, one on the hip, a nod now and then; when he has finished a thought he looks back at the track */
    const lst=I.ask>0.3; if(lst){ g0=HIP[0]; g1=[0.03,0.25,-0.50]; lean=0.012; look=0.0; if(t-nodT>4.2&&I.ask>0.8){ nodT=t; } const nu=(t-nodT)/1.1; if(nu>=0&&nu<1) pitch=0.12*Math.sin(nu*PI*2); }
    /* the first seconds: he has just raced, bent over, hands on his knees, then he straightens up and the breath calms down */
    const heave=1-sst(1.6,4.6,t), br=lerp(0.28,1,heave*0.9+0.1)*(1-0.35*sst(8,30,t));
    M.breath=br; const bent=1-sst(2.0,3.8,t); lean+=0.62*bent; cr=0.12*bent; if(bent>0.02){ g0=[lerp(g0[0],0.26,bent),lerp(g0[1],-0.19,bent),lerp(g0[2],-0.62,bent)]; g1=[lerp(g1[0],0.26,bent),lerp(g1[1],0.19,bent),lerp(g1[2],-0.62,bent)]; }
    const sp=lst?0:1, wh=G?(10+4*e):7;
    M.lean+=((lean+0.0)-M.lean)*Math.min(1,dt*(bent>0.02?3:5)); M.crouch+=(cr-M.crouch)*Math.min(1,dt*6); M.twist+=(twist-M.twist)*Math.min(1,dt*5);
    /* his head: at the reporter while he is asked, at the lens a little when he is glad, away to the track on a look */
    const toRep=Math.atan2(repS.z-M.z,repS.x-M.x), dh=((toRep-M.h+PI)%(2*PI)+2*PI)%(2*PI)-PI; const tl2=(lst?0.0:0.0)+look*1+0.25*Math.sin(t*0.31+sg)*(lst?0.4:1);
    M.look+=(((I.walkSet?clamp(dh,-0.9,0.9)*0.8:0)+tl2)-M.look)*Math.min(1,dt*4); M.pitch+=((pitch+0.04*Math.sin(t*0.7))-M.pitch)*Math.min(1,dt*7); M.tilt+=(tilt-M.tilt)*Math.min(1,dt*4);
    M.hand[0].w=wh; M.hand[1].w=wh; M.goal(0,g0[0],g0[1],g0[2]); M.goal(1,g1[0],g1[1],g1[2]); void a; void b; void sp; void bL; void w0; void w1; void wave; }
  I.pose=function(){};
  /* the whole step: his body, the reporter, the others, the shadows */
  I.step=function(dt,T,level,talking,toneIn,ask,keyIn){ if(!I.on||!M) return; dt=Math.min(Math.max(dt,0),0.1); t+=dt;
    const lv=clamp(level||0,0,1); kick=Math.max(0,kick-dt*5); if(lv-lastLevel>0.28&&talking) kick=1; lastLevel=lv;
    I.level+=(lv-I.level)*Math.min(1,dt*18); I.talk+=((talking?1:0)-I.talk)*Math.min(1,dt*6); I.ask+=((ask?1:0)-I.ask)*Math.min(1,dt*(ask?3.2:2.6)); if(toneIn!=null) tone=toneIn|0; if(keyIn!=null&&keyIn!==key){ key=keyIn; }
    /* the gesture: a new one on a pause or an accent while he speaks, none while he listens */
    if(I.ask>0.3&&gesture){ gesture=null; gNext=t+1.0; }
    if(!gesture){ if(I.talk>0.5&&I.ask<0.3&&t>=gNext&&t>3.4){ gesture=pickGesture(); gT=0; gD=DUR[gesture]||2.2; if(gesture==="bottle"&&drink>1) gesture="nod"; if(gesture==="bottle") drink++; } }
    else { gT+=dt; if(gT>=gD){ gesture=null; gNext=t+1.4+((hash(spec.id+"|n"+Math.floor(t))>>>4)%24)/10; } }
    M.walk=I.walkSet?0.62*(1-sst(11,14,t))*sst(2.4,3.2,t):0; if(M.walk>0.02){ anchor.x+=Math.cos(M.h)*M.walk*dt; anchor.z+=Math.sin(M.h)*M.walk*dt; }
    actions(dt); if(!M.shuffle&&t>5&&((hash(spec.id+"|sh"+Math.floor(t/7))>>>2)%4)===0&&M.walk<0.05) M.shuf(((hash(spec.id)>>>3)&1),0.12,0.05*((hash(spec.id)>>>5)&1?1:-1),t+0.2);
    M.step(dt,t); anchor.x=M.x; anchor.z=M.z; I.x=M.x; I.z=M.z; I.y=gyF(M.x,M.z); I.J=M.J;
    /* the bottle follows his right hand while he drinks */
    if(bottle){ const on=gesture==="bottle"&&gT>0.25&&gT<gD-0.35; bottle.visible=on; if(on){ M.handAt(1,_h); bottle.position.set(_h[0]+Math.cos(M.hc)*0.03,_h[1]+0.05,_h[2]+Math.sin(M.hc)*0.03); bottle.rotation.set(0,0,0); } }
    /* the reporter: faces him, the microphone comes to his mouth when he answers and goes back to his own chin when the reporter asks */
    if(rep){ if(M.walk>0.02){ repS.x+=Math.cos(M.h)*M.walk*dt; repS.z+=Math.sin(M.h)*M.walk*dt; } const ry=gyF(repS.x,repS.z), hd=I.walkSet?M.h:Math.atan2(M.z-repS.z,M.x-repS.x), ch=Math.cos(hd), sh=Math.sin(hd); rep.place(repS.x,ry,repS.z,hd);
      const go=clamp(I.talk*(1-I.ask),0,1); M.headAt(_hd); const fa=M.hc+M.look, mxw=_hd[0]+Math.cos(fa)*0.12-(Math.cos(fa)*0.04), mzw=_hd[2]+Math.sin(fa)*0.12, myw=_hd[1]-0.07;
      /* the mouth in the reporter's own frame: x forward, y up, z to his right */
      const dx=mxw-repS.x, dz=mzw-repS.z, lx=dx*ch+dz*sh, lz=-dx*sh+dz*ch, ly=myw-ry, sz=0.20, sy=1.43, ex=lx, ey=ly-sy, ez=lz-sz, el=Math.hypot(ex,ey,ez)||1, hx=lx-ex/el*0.19, hy=ly-ey/el*0.19, hz=lz-ez/el*0.19;
      const Tx=lerp(0.30,hx,go), Ty=lerp(1.30,hy,go), Tz=lerp(0.12,hz,go);
      rep.body(0.10*go+0.03*Math.sin(t*1.1),0.0,0.012*Math.sin(t*0.7),0); rep.legs(0.02*Math.sin(t*0.5),-0.02,0.0);
      rep.arm(1,Tx,Ty+0.005*Math.sin(t*1.7),Tz,0.1,-1,0.9,0.27+0.16); rep.armRest(0,0.10+0.03*Math.sin(t*0.9),0.10);
      /* his head turns to the rider: while he is asked and while he answers */
      rep.look(lx,ly+0.05,lz,0.04*Math.sin(t*0.6)); }
    /* the mechanic watches him, arms folded; the crew walk by; the fans wave */
    if(MECH){ const ml=MECH.x, mx0=MECH.z; MECH.look(Math.max(0.2,(anchor.x-ml)*0+1.4),1.5,0.2*Math.sin(t*0.4+MECH.ph)); MECH.arm(0,0.05,1.00,-0.30,-0.2,-0.2,-1,0.27+0.16); MECH.arm(1,0.05,1.00,0.30,-0.2,-0.2,1,0.27+0.16); MECH.body(0.02*Math.sin(t*0.6+MECH.ph),0.08*Math.sin(t*0.3),0.0,0); MECH.legs(0.0,0.02,0); void mx0; }
    for(let k=0;k<WALK.length;k++){ const w=WALK[k], tt=t*w.sp*0.8+w.ph, wrap=(tt%12)/12, bb=w.b0*(1-2*wrap*(w.dir>0?1:1))*(w.dir>0?1:-1)+0; const b=(w.dir>0?-5+10*wrap:5-10*wrap), p=wp(w.a,b), hh=Math.atan2(w.dir>0?RR[1]*camSide:-RR[1]*camSide,w.dir>0?RR[0]*camSide:-RR[0]*camSide); const ph=t*w.sp*4.2+w.ph; w.p.place(p[0],gyF(p[0],p[1]),p[2-1],hh); w.p.legs(0.55*Math.sin(ph),-0.55*Math.sin(ph),0); w.p.armRest(0,-0.35*Math.sin(ph),0.08); w.p.armRest(1,0.35*Math.sin(ph),0.08); w.p.body(0.04,0,0.0,0); w.p.look(3,1.6,0,0); void bb; w.x=p[0]; w.z=p[1]; }
    for(const f of FANS){ const ph=t*1.0+f.ph; f.p.look(2,1.65,0.3*Math.sin(ph*0.7)); if(f.kind){ f.p.arm(1,0.18,1.78+0.05*Math.sin(ph*6),0.25,0,-1,0.8,0.27+0.16); f.p.arm(0,0.20,1.80+0.06*Math.sin(ph*6+1),-0.25,0,-1,-0.8,0.27+0.16); } else { f.p.arm(1,0.30,1.68+0.05*Math.sin(ph*0.9),0.15,0,-1,0.8,0.27+0.16); f.p.armRest(0,0.05,0.08); } f.p.body(0.03*Math.sin(ph*1.7),0,0,0); }
    /* the soft shadows */
    if(blobs){ let n=0; blobs.set(n++,M.x,I.y,M.z,0.55,0.9); if(rep) blobs.set(n++,repS.x,gyF(repS.x,repS.z),repS.z,0.5,0.8); if(MECH) blobs.set(n++,MECH.x,gyF(MECH.x,MECH.z),MECH.z,0.5,0.8); for(const w of WALK) blobs.set(n++,w.x,gyF(w.x,w.z),w.z,0.45,0.7); for(const f of FANS) blobs.set(n++,f.x,f.y,f.z,0.42,0.6); }
    for(const e of I.ext){ const m=e.m; m.breath=0.3+0.2*Math.sin(t*0.2); m.goal(0,0.0,-0.31,-0.42); m.goal(1,0.0,0.31,-0.42); m.look=0.3*Math.sin(t*0.23+e.i); m.step(dt,t); e.J=m.J; }
  };
  /* ---------------- the cameras ---------------- */
  I.isWide=false;
  /* the stage's own frame: a along the lens' axis (toward the camera), b to the screen's right (mirrored by camSide). A: over the reporter's shoulder, shoulder high, he stands in the right third; B: the reaction, closer, from his other side; C: the set */
  const SHOTS={ close:{a:2.7,b:-0.20,eye:1.46,aimB:-0.20,aimH:1.50,fov:21}, react:{a:2.05,b:0.62,eye:1.40,aimB:0.0,aimH:1.55,fov:17}, wide:{a:5.4,b:-1.0,eye:1.62,aimB:0.0,aimH:1.15,fov:38} };
  I.camera=function(shot,u){ if(!I.on) return null; const S=SHOTS[shot==="set"?"wide":shot]||SHOTS.close; I.isWide=S===SHOTS.wide; const sw=t; u=clamp(u||0,0,1);
    /* the hand-held breath: a few millimetres and a quarter of a degree, three slow waves each */
    const sx=0.011*Math.sin(sw*1.31)+0.006*Math.sin(sw*2.9+1)+0.004*Math.sin(sw*0.43), sy=0.008*Math.sin(sw*1.07+2)+0.004*Math.sin(sw*2.3), lx=0.014*Math.sin(sw*0.9+0.5)+0.005*Math.sin(sw*2.2), ly=0.009*Math.sin(sw*1.6)+0.004*Math.sin(sw*3.1);
    const push=S===SHOTS.wide?0.0:0.16*u, bx=M?M.x:anchor.x, bz=M?M.z:anchor.z, y0=I.y;
    const ea=S.a-push, eb=S.b*camSide;
    out.eye[0]=bx+E1[0]*ea+RR[0]*eb+sx; out.eye[1]=y0+S.eye+sy; out.eye[2]=bz+E1[1]*ea+RR[1]*eb+sx*0.6;
    out.target[0]=bx+RR[0]*S.aimB*camSide+lx; out.target[1]=y0+S.aimH+ly; out.target[2]=bz+RR[1]*S.aimB*camSide+lx*0.4;
    out.fov=S.fov; return out; };
  return I;
}
