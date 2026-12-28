/* MOTOCROSS WAR 3D — THE RIDERS (owner: rider): the rider as a SKINNED, SKELETAL character (an original model, no logos, no sponsor marks, no real liveries:
   the team is the colour, the number is plain text). The body is ONE skinned mesh (r3d-rider-model.js: a 17-bone skeleton, jersey, sleeves, gloves, pants, knee braces,
   boots, helmet with peak, goggles, a neck brace, the number patch curved over the back) posed every frame by r3d-rider-pose.js (damped springs for the body, two-bone
   IK for hands on the grips and feet on the pegs, a ragdoll-ish crash). The skinning is done on the GPU for ALL riders in one draw call per part: every rider's bone
   matrices live in a float DATA TEXTURE (one row a rider), the vertex shader (patched into three.js' own Lambert / Phong / depth materials) blends two bones a vertex
   and tints the colour slots (team / accent / fixed) per rider, so the shadow pass and the lights work as for any mesh. Levels of detail: the nearest riders (hi) are the
   full model (about 3,500 triangles: body + glossy helmet + the number patch), the rest of the pack is a thin version of the same skeleton (about 1,000, one mesh).
   createRiders() is the instancing glue: it makes the bike's meshes (r3d-bike.js createBike) and the rider's, poseRider() poses the bike (poseBike) and then the rider.
   The roost / dust particles are r3d-fx.js. Bike local axes: +X forward, +Y up, +Z right (heading th: rotation.y = -th; roll + = lean right; pitch + = nose up; Euler order YZX).
   createRiders(list, {lo, riderHi}) -> R {grp, M (the bike's InstancedMeshes, plates, blob shadows, tags), A (atlas), n, list, S (the skinned meshes)};
   poseRider(R, i, B, st) with B = the bike's world Matrix4 and st = the per-frame state (CONTRACT.md); commit(R, cam, dt) once a frame after posing. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {LENS,RIM_FS,canvas,MAT,getKitTier,MX_KEEP,MX_MASK,KEEP_VS_DECL,KEEP_VS_SET,KEEP_FS_DECL} from "./r3d-util.js";
import {rimFS as KEY_RIM,edgeOf} from "./r3d-key.js";
import {BIKE,mudOf,createBike,colorBike,poseBike,hideBike,cullBike,plateGeo,drawPlate,steerAngle,workCode,DMG} from "./r3d-bike.js";
import {cullOff,viewFrustum,sphereOut,cullEach,instancesIn} from "./r3d-cull.js";   /* (the Fire TV budget: a bike or a rider wholly outside the picture is not drawn) */
import {SEAT_BD} from "./r3d-rider-seat.js";
import {buildRider,NB} from "./r3d-rider-model.js";
import {helmWords} from "./r3d-helmet.js";   /* the helmet team: the words on the helmets */
export {NB};   /* (brief 72: the cams' lite replay ring copies NB*12 floats a rider from R.bones) */
import {newRig,poseRide,poseBody,poseKick,poseJoints,neckOf,jointsOf,workStep,blendStart,blendStep,_SKO} from "./r3d-rider-pose.js";
export {jointsOf};   /* (number 8: how he is drawn now, for the fall that starts from it: race3d.js) */
import {applyApparel,AP_VERT_DECL,AP_VERT_SET} from "./r3d-rider-apparel.js";   /* the outfit painted in the fragment shader (polish step) */
import {HAND_VS,handsInit,handsPose,handsCommit} from "./r3d-hand.js";   /* (2026-12-28: the gloves are hands: the fingers bent in the shader by a few numbers a hand, r3d-hand.js) */
import {clothSheet} from "./r3d-rider-cloth.js";   /* the cloth package: the folds baked from a cloth simulation */
import {dressList} from "./r3d-era.js";   /* the periods: a maker's colours by year */
import {gearTexture,gearCell,gearSet,packRGB} from "./r3d-gear.js";   /* number 30: the race gear: the atlas of printed layouts, who wears what */
import {printNew,printStep,printKeep,printBack} from "./r3d-crisp.js";   /* crystal clear surfaces: the three biggest riders' back and chest print at twice the atlas' fineness */
export {BIKE} from "./r3d-bike.js";   /* (the old import path) */
export {emit,stepParticles} from "./r3d-fx.js";   /* (the old import path: the particles moved to r3d-fx.js; the first argument is now the particle system FX.part, no longer the rider set) */

/* ---------------- the number atlas: plates (white / red), the jersey-back numbers and the floating tags, drawn in code ---------------- */
function atlas(riders,scale,wear){
  const cols=16, cell=128, rows=Math.ceil((riders.length*3+2)/cols), PS=typeof window!=="undefined"&&window.__MXPHOTO?2:1, c=canvas(cols*cell*PS,Math.max(1,rows)*cell*PS), x=c.getContext("2d"); x.scale(PS,PS);   /* (PS: a photograph of the game is printed twice as sharp) */
  const cells={};
  let k=0;
  function rr(px,py,w,h,r){ x.beginPath(); x.moveTo(px+r,py); x.lineTo(px+w-r,py); x.quadraticCurveTo(px+w,py,px+w,py+r); x.lineTo(px+w,py+h-r); x.quadraticCurveTo(px+w,py+h,px+w-r,py+h); x.lineTo(px+r,py+h); x.quadraticCurveTo(px,py+h,px,py+h-r); x.lineTo(px,py+r); x.quadraticCurveTo(px,py,px+r,py); x.closePath(); }
  function fit(t,max,base){ let fs=base; x.font="800 "+fs+"px Manrope, system-ui, sans-serif"; while(x.measureText(t).width>max&&fs>30){ fs-=4; x.font="800 "+fs+"px Manrope, system-ui, sans-serif"; } return fs; }
  riders.forEach((R,ri)=>{
    const t=String(R.num==null?"":R.num);
    const p=k++, px=(p%cols)*cell, py=Math.floor(p/cols)*cell;
    drawPlate(x,rr,fit,px,py,cell,R,t);   /* the plate: r3d-bike.js */
    /* the jersey back: the number in white with a dark edge (transparent around it) */
    const d=k++, dx=(d%cols)*cell, dy=Math.floor(d/cols)*cell;
    /* (milestone 2) the NAME across the shoulders and the number under it, both plain text, the number with a dark stitched-on edge */
    { const nm=String(R.name||"").trim().split(/\s+/).pop().toUpperCase().slice(0,11);
      /* (number 30: printed on the jersey by the rider's shader, the back whole, the chest without the name: dark on a light jersey, white on a dark one, as heavy as a real jersey's) */
      x.textAlign="center"; x.textBaseline="middle"; x.lineJoin="round"; const ink=wear&&wear[ri]?wear[ri].num:{fill:"#f7f8fa",edge:"#0a0b0f"}, F=" Manrope, system-ui, sans-serif";
      if(nm){ let fs=35; x.font="900 "+fs+"px"+F; while(x.measureText(nm).width>cell-6&&fs>12){ fs-=1; x.font="900 "+fs+"px"+F; } x.fillStyle=ink.fill; x.fillText(nm,dx+cell/2,dy+15); }
      { let fs=118; x.font="900 "+fs+"px"+F; while(x.measureText(t).width>cell-14&&fs>30){ fs-=3; x.font="900 "+fs+"px"+F; } } const ny=dy+80;
      x.lineWidth=9; x.strokeStyle=ink.edge; x.strokeText(t,dx+cell/2,ny); x.fillStyle=ink.fill; x.fillText(t,dx+cell/2,ny); }
    /* the floating tag: the plate on a dark pill (gold ring for a person, red for the leader) */
    const g=k++, gx=(g%cols)*cell, gy=Math.floor(g/cols)*cell;
    x.fillStyle="rgba(10,10,16,.82)"; rr(gx+2,gy+24,cell-4,cell-48,22); x.fill();
    x.lineWidth=6; x.strokeStyle=R.me?"#f0c040":R.red?"#ff3b3b":"rgba(255,255,255,.35)"; rr(gx+5,gy+27,cell-10,cell-54,19); x.stroke();
    x.fillStyle=R.me?"#ffd76a":R.red?"#ff6b6b":"#ffffff"; fit(t,cell-26,64); x.fillText(t,gx+cell/2,gy+cell/2+3);
    cells[R.s]={plate:p,decal:d,tag:g};
  });
  const blank=k++; x.fillStyle="#ffffff"; x.fillRect((blank%cols)*cell,Math.floor(blank/cols)*cell,cell,cell);
  /* E5 (the CEO, 2026-12-27: "I still haven't seen a rider rip their tear strip off"): THE TEAR-OFF FILM'S OWN CELL: a clear sheet (the middle is a hole in the cut-out) with a thick bright edge, a tab at one corner and the dirt of the lens in brown flecks and a smear, so that it reads in the air against the dirt and the sky */
  const filmC=k++; { const fx=(filmC%cols)*cell, fy=Math.floor(filmC/cols)*cell, cw=cell-8, ch=cell*0.42, cx0=fx+4, cy0=fy+cell*0.29; x.save(); x.beginPath(); x.rect(fx,fy,cell,cell); x.clip(); x.clearRect(fx,fy,cell,cell);
    /* E5 round 2: a strip, 24 x 10 cm (the plane is scaled 0.30 x 0.24 m: this strip is 0.92 x 0.42 of it), clear, a bright rim, a tab, a few brown flecks and one strong glint across it */
    rr(cx0,cy0,cw,ch,ch*0.22); x.fillStyle="rgba(235,245,255,0.16)"; x.fill(); x.lineWidth=Math.max(5,cell*0.052); x.strokeStyle="#f6fbff"; x.stroke();
    x.fillStyle="#f6fbff"; x.fillRect(cx0,cy0-cell*0.05,cell*0.16,cell*0.12);
    x.fillStyle="#3b2a19"; for(let q=0;q<14;q++){ const sx=cx0+cw*(0.2+((q*53)%71)/100), sy=cy0+ch*(0.2+((q*37)%60)/100), sr=cell*(0.012+((q*11)%9)*0.004); x.beginPath(); x.arc(sx,sy,sr,0,6.2832); x.fill(); }
    x.save(); x.beginPath(); x.rect(cx0,cy0,cw,ch); x.clip(); x.fillStyle="rgba(255,255,255,0.95)"; x.beginPath(); x.moveTo(cx0+cw*0.50,cy0); x.lineTo(cx0+cw*0.64,cy0); x.lineTo(cx0+cw*0.50,cy0+ch); x.lineTo(cx0+cw*0.36,cy0+ch); x.closePath(); x.fill(); x.restore(); x.restore(); }   /* (number 8: one plain white cell: the film off the goggles and a broken fender take their colour from their slot) */
  /* the FIRE TV tier (q.texMax 512): the atlas is drawn at 2048 px and kept at half size (the cells keep their place: the UVs are fractions of the grid): 1.7 MB with mipmaps instead of 7 MB, the biggest texture of that tier */
  let img=c; if(scale&&scale<1){ img=canvas(Math.round(c.width*scale),Math.round(c.height*scale)); const g=img.getContext("2d"); g.imageSmoothingQuality="high"; g.drawImage(c,0,0,img.width,img.height); }
  const T=new THREE.CanvasTexture(img); T.colorSpace=THREE.SRGBColorSpace; T.anisotropy=4; T.generateMipmaps=true; T.minFilter=THREE.LinearMipmapLinearFilter;
  return {tex:T,cells:cells,cols:cols,rows:Math.max(1,rows),canvas:img,blank:blank,film:filmC,PS:PS};
}
/* a Lambert material whose map is one atlas cell per instance (attribute aCell = column, row) */
function atlasMat(T,cols,rows,opts){
  const m=new THREE.MeshLambertMaterial(Object.assign({map:T},opts||{}));
  m.onBeforeCompile=function(sh){
    sh.uniforms.uGrid={value:new THREE.Vector2(1/cols,1/rows)}; sh.uniforms.uMxKeep=MX_KEEP;   /* (milestone 2 merge: the chase subject's plates are never dissolved near the lens: r3d-util.js MX_KEEP) */
    sh.vertexShader="attribute vec2 aCell;\nuniform vec2 uGrid;\n"+sh.vertexShader.replace("#include <common>","#include <common>\n"+KEEP_VS_DECL).replace("#include <project_vertex>","#include <project_vertex>"+KEEP_VS_SET).replace("#include <uv_vertex>","#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv=vec2((aCell.x+uv.x)*uGrid.x,1.0-(aCell.y+1.0-uv.y)*uGrid.y);\n#endif");
    /* milestone 2 (director's note: a ghost bike near the lens kept an opaque number plate): the plates fade with the bike and the rider (the same dither, 1.15 m to 0.5 m from the lens) */
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\n"+KEEP_FS_DECL).replace("#include <color_fragment>","#include <color_fragment>\n { float mxZ=vViewPosition.z; if(mxZ<1.15&&!mxKept()){ float mxA=smoothstep(0.5,1.15,mxZ); if(mxA<fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))) discard; } if(!gl_FrontFacing) diffuseColor.rgb=vColor*0.30; }");   /* (number 8: the back of a plate is plain plastic) */
  };
  m.customProgramCacheKey=()=>"atlas-loose"+cols+"x"+rows;
  return m;
}

/* ---------------- the skinned rider's shader: bone matrices from a data texture, two bones a vertex, colour slots, cloth flutter ---------------- */
/* per vertex: aSkin (bone, bone, weight, weight), aFx (colour slot 0 team / 1 accent / 2 fixed, flutter, mud weight); per instance: aInstA (rider row, team rgb),
   aInstB (accent rgb, wind), aInstC (mud, style, atlas column, atlas row), aInstD (brief 82: the dirt on the goggle lens 0..1; brief 115: how far the right / the left hand's first finger is on its lever 0..1; number 30: the gear's third colour, packed). uBones: NB x 3 texels a row (the three rows of each bone's 3 x 4 matrix), one row a rider. */
const SKIN_DECL=`
attribute vec4 aSkin; attribute vec4 aFx; attribute vec4 aInstA; attribute vec4 aInstB; attribute vec4 aInstC; attribute vec4 aInstD;
uniform highp sampler2D uBones; uniform float uTime;
#ifdef MX_FING
attribute vec4 aFing; attribute vec3 aFlexN;
${HAND_VS}
#endif
#ifdef MX_WRINKLE
varying vec3 vMxP; varying float vMxK;
#endif
${AP_VERT_DECL}
float mxBd=0.0;   /* (number 30: how far the joint under this vertex is bent, 0 straight .. 1 a right angle: the folds of the cloth deepen with it) */
void mxRows(out vec4 R0,out vec4 R1,out vec4 R2){
  int row=int(aInstA.x+0.5), b0=int(aSkin.x+0.5)*3, b1=int(aSkin.y+0.5)*3;
  vec4 a0=texelFetch(uBones,ivec2(b0,row),0), a1=texelFetch(uBones,ivec2(b0+1,row),0), a2=texelFetch(uBones,ivec2(b0+2,row),0);
  if(aSkin.w>0.001){
    vec4 c0=texelFetch(uBones,ivec2(b1,row),0), c1=texelFetch(uBones,ivec2(b1+1,row),0), c2=texelFetch(uBones,ivec2(b1+2,row),0);
    R0=a0*aSkin.z+c0*aSkin.w; R1=a1*aSkin.z+c1*aSkin.w; R2=a2*aSkin.z+c2*aSkin.w; mxBd=1.0-dot(vec3(a0.y,a1.y,a2.y),vec3(c0.y,c1.y,c2.y));
  } else { R0=a0; R1=a1; R2=a2; }
}
#ifdef MX_FING
float mxFx(){ return aFing.w>1.5?clamp(mxBd*${(1/SEAT_BD).toFixed(4)},0.0,1.15):0.0; }   /* (r3d-rider-seat.js: the trousers and the shirt's front hem: how far they go from the standing man's shape to the riding man's: by how far the hip is bent) */
#endif
`;
const SKIN_NORMAL=`
vec4 mxR0,mxR1,mxR2; mxRows(mxR0,mxR1,mxR2);
vec3 mxN=normal;
#ifdef MX_FING
 mxN+=aFlexN*mxFx();
 if(aFing.w>2.5){ mxHP=position; mxHand(mxHP,mxN); mxHD=true; }   /* (r3d-hand.js: a finger of the glove, bent at its joints) */
#endif
vec3 objectNormal=normalize(vec3(dot(mxR0.xyz,mxN),dot(mxR1.xyz,mxN),dot(mxR2.xyz,mxN)));
#ifdef USE_TANGENT
 vec3 objectTangent=vec3(tangent.xyz);
#endif
#define MX_ROWS
`;
const SKIN_POS=`
#ifndef MX_ROWS
 vec4 mxR0,mxR1,mxR2; mxRows(mxR0,mxR1,mxR2);
#endif
vec4 mxP=vec4(position,1.0);
#ifdef MX_FING
 if(aFing.w>2.5){ if(!mxHD){ vec3 mxNn=normal; mxHP=position; mxHand(mxHP,mxNn); } mxP.xyz=mxHP; } else mxP.xyz+=aFing.xyz*(aFing.w>1.5?mxFx():0.0);
#endif
vec3 transformed=vec3(dot(mxR0,mxP),dot(mxR1,mxP),dot(mxR2,mxP));
#ifdef MX_HELMOFF
 if(uHelmOff[int(clamp(aInstA.x,0.0,63.0)+0.5)]>0.5) transformed=vec3(0.0,-1.0e4,0.0);   /* (N4: a man in a fight whose helmet is off: the shell is gone from his head, r3d-fight-props.js draws his own head) */
#endif
#ifdef MX_FACEOFF
 if(aSkin.x>3.5&&aSkin.x<4.5&&aSkin.y>3.5&&aSkin.y<4.5&&aSkin.w<0.001&&uHelmOff[int(clamp(aInstA.x,0.0,63.0)+0.5)]>0.5) transformed=vec3(0.0,-1.0e4,0.0);   /* (N4: the body's own face plate, a loft on the head bone alone, goes with the helmet: the bare head of the fight is drawn in its place) */
#endif
#ifdef MX_WRINKLE
 vMxP=position; vMxK=clamp(0.25+aFx.y*1.4,0.0,1.0);
#endif
${AP_VERT_SET}
#ifdef MX_ROWS
 { float fl=aFx.y*aInstB.w; if(fl>0.0){ float ph=dot(position,vec3(5.0,8.0,4.0))+aInstA.x*2.7; transformed+=objectNormal*(fl*(0.014+0.015*(0.6*sin(uTime*12.0+ph)+0.4*sin(uTime*19.0+ph*1.6)))); } }   /* (milestone 2: the wind of speed also puffs the loose hem and sleeves out a little) */
#endif
`;
const SKIN_COLOR=`
#include <color_vertex>
#if defined(USE_COLOR) && !defined(MX_APPAREL)   /* (the printed gear takes its colours in the fragment shader: the vertex colours only mark what is dark) */
 { float sl=aFx.x; int sty=int(aInstC.y+0.5); vec3 tint=sl<0.5?aInstA.yzw:(sl<1.5?aInstB.xyz:(sl<2.5?vec3(1.0):(sl<3.5?(((sty&1)!=0)?aInstB.xyz:aInstA.yzw):(sl<4.5?(((sty&2)!=0)?aInstB.xyz:aInstA.yzw):(((sty&4)!=0)?aInstB.xyz:aInstA.yzw))))); vColor.rgb*=tint; vColor.rgb=mix(vColor.rgb,vec3(0.26,0.17,0.10),aFx.z*aInstC.x*0.78); }
#endif
`;
/* one piece of a shader exchanged; the piece must be there (a later change of the words must not switch the matt cloth off in silence) */
function matt(s,a,b){ if(s.indexOf(a)<0) console.warn("r3d-riders: the matt cloth found no "+a); return s.replace(a,b); }
/* patch a three.js material: kind "main" (lit), "depth" (the shadow pass), opts.atlas (the number patch's atlas cell from aInstC.zw) */
function skinMat(mat,U,kind,opts){
  opts=opts||{};
  mat.onBeforeCompile=sh=>{
    sh.uniforms.uBones=U.uBones; sh.uniforms.uTime=U.uTime; if(U.uHands) sh.uniforms.uHands=U.uHands;
    if(opts.apparel) applyApparel(sh,opts.apparel,opts.kind||"cloth",opts.G);
    if(kind==="main"){ sh.uniforms.uMxKeep=MX_KEEP; sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\n"+KEEP_FS_DECL)
      /* (milestone 2 polish, director notes D3 / N3: the chase subject rides WITH the lens, so the camera motion blur smeared his own body and bike into ghosts; inside the keep sphere the
         scene alpha is 0, the post chain's crumb mask (r3d-lead-post.js): never smeared, the depth of field still reads his depth. The canvas has no alpha: no effect without the chain) */
      .replace("#include <opaque_fragment>","#include <opaque_fragment>\n if(uMxMask>1.5||uMxMask>0.5&&mxKept()) gl_FragColor.a=0.0;"); sh.uniforms.uMxMask=MX_MASK; }
    if(kind==="main") sh.fragmentShader=KEY_RIM(sh.fragmentShader);   /* (light and shadow team: the bright edge toward the key light, r3d-key.js) */
    if(kind==="main"&&opts.apparel&&opts.kind==="cloth") sh.fragmentShader=matt(sh.fragmentShader,"vec3(1.0),0.55)","vec3(1.0),0.55*apRm*apRm)");
    if(kind==="main"&&opts.G&&opts.G.mudT) sh.fragmentShader=edgeOf(sh.fragmentShader,sh);   /* (L9: the phone's picture: a thinner, less white edge) */   /* (2026-12-28: that edge is more than half white: on a black shirt before the lens it was the gloss of wet leather; apRm: r3d-rider-apparel.js, 1 at racing distance, 0.3 near the lens) */
    if(kind==="main") sh.fragmentShader=sh.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\n/* the near-lens fade (director note D12: no body ever fills the lens): a dithered dissolve between 1.15 m and 0.5 m from the camera (milestone 2 polish; was 1.7 / 0.8); never the chase subject (milestone 2 merge: r3d-util.js MX_KEEP) */\n { float mxZ=vViewPosition.z; if(mxZ<1.15&&!mxKept()){ float mxA=smoothstep(0.5,1.15,mxZ); if(mxA<fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))) discard; } }");
    if(kind==="main"&&opts.kind==="shell"){ sh.uniforms.uHelmOff=U.uHelmOff; sh.vertexShader="#define MX_HELMOFF\nuniform float uHelmOff[64];\n"+sh.vertexShader; }
    if(kind==="main"&&opts.kind==="cloth"&&opts.fing){ sh.uniforms.uHelmOff=U.uHelmOff; sh.vertexShader="#define MX_FACEOFF\nuniform float uHelmOff[64];\n"+sh.vertexShader; }
    if(opts.fing) sh.vertexShader="#define MX_FING\n"+sh.vertexShader;   /* (brief 115: the near rider's fingers) */
    if(opts.wrinkle&&!opts.apparel){ sh.vertexShader="#define MX_WRINKLE\n"+sh.vertexShader;
      sh.fragmentShader="#define MX_WRINKLE\nvarying vec3 vMxP; varying float vMxK;\n"+sh.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\n { float w=sin(vMxP.y*46.0+2.2*sin(vMxP.x*29.0+vMxP.z*35.0))*0.55+sin(vMxP.y*83.0+vMxP.z*41.0+1.7)*0.25; diffuseColor.rgb*=1.0+0.06*w*vMxK; }"); }
    /* a rim of the rider's own colour on the edges facing away from the camera: the riders stand out of the dark stands as in a backlit cover */
    if(opts.rim){ sh.uniforms.uRim={value:opts.rim}; sh.fragmentShader="uniform float uRim;\n"+sh.fragmentShader.replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\n float mxRim=pow(1.0-clamp(dot(normalize(normal),normalize(vViewPosition)),0.0,1.0),3.0); totalEmissiveRadiance+=diffuseColor.rgb*mxRim*uRim;"); }
    if(opts.rimLo){ sh.uniforms.uLensRim=LENS.rim; sh.fragmentShader="uniform float uLensRim;\n"+sh.fragmentShader.replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>"+(opts.apparel&&opts.kind==="cloth"?matt(RIM_FS,"*0.75+0.05)","*0.75+0.05*apRm*apRm)"):RIM_FS)); }   /* (number 30 C: the floodlights' edge on the Fire TV's tier) */
    if(opts.atlas) sh.uniforms.uGrid={value:opts.atlas};
    let vs=sh.vertexShader.replace("#include <common>","#include <common>\n"+SKIN_DECL+(opts.atlas?"uniform vec2 uGrid;\n":""));
    vs=vs.replace("#include <beginnormal_vertex>",SKIN_NORMAL).replace("#include <begin_vertex>",SKIN_POS).replace("#include <color_vertex>",SKIN_COLOR);
    if(kind==="main") vs=vs.replace("#include <common>","#include <common>\n"+KEEP_VS_DECL).replace("#include <project_vertex>","#include <project_vertex>"+KEEP_VS_SET);   /* (the skinned world position for the near-lens fade's keep sphere) */
    if(opts.atlas) vs=vs.replace("#include <uv_vertex>","#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv=vec2((aInstC.z+uv.x)*uGrid.x,1.0-(aInstC.w+1.0-uv.y)*uGrid.y);\n#endif");
    sh.vertexShader=vs;
  };
  mat.customProgramCacheKey=()=>"mx-skin-"+kind+"-"+(opts.tag||"")+(opts.atlas?"-atlas":"")+(opts.rim?"-rim":"")+(opts.rimLo?"-rl":"")+(opts.wrinkle&&!opts.apparel?"-wr":"")+(opts.apparel?"-ap"+opts.apparel+(opts.kind||""):"")+(opts.fing?"-fg":"")+(opts.kind==="shell"?"-ho":"")+(opts.kind==="cloth"&&opts.fing?"-fo":"")+(opts.G&&opts.G.mudT?"-gr":"");   /* (a key of its own per material: three.js only calls onBeforeCompile for a program it has not built yet, so a second material with the same key would never get its uniforms) */
  return mat;
}
/* an instanced geometry (a plain Mesh drawn instanced: no instance matrix) over a source geometry, sharing the per-instance attributes */
function instGeo(src,inst){
  const g=new THREE.InstancedBufferGeometry(); g.setIndex(src.index); Object.keys(src.attributes).forEach(k=>g.setAttribute(k,src.attributes[k]));
  g.setAttribute("aInstA",inst.A); g.setAttribute("aInstB",inst.B); g.setAttribute("aInstC",inst.C); g.setAttribute("aInstD",inst.D); g.instanceCount=0; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,0,0),1e5); return g;
}
function instAttrs(n){ const mk=()=>{ const a=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4); a.setUsage(THREE.DynamicDrawUsage); return a; }; return {A:mk(),B:mk(),C:mk(),D:mk()}; }

/* ---------------- the rider set ---------------- */
export function createRiders(list,opts){
  opts=opts||{}; list=dressList(list,opts.year);   /* (an older season: every maker's colours of that year, r3d-era.js) */
  const n=list.length, lo=!!opts.lo, grp=new THREE.Group();
  const mk=(geo,count,mat)=>{ const m=new THREE.InstancedMesh(geo,mat,count); m.frustumCulled=false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); grp.add(m); return m; };
  const aScale=(opts.texMax||2048)<=512?0.5:1;
  const wear=gearSet(list,opts.year), A=atlas(list,aScale,wear), GT=gearTexture(opts.year,(opts.texMax||2048)<=1024||lo?1:2);   /* (number 30: what each man wears; the gear atlas: 1024 x 768, twice that on the tiers with big textures) */
  const M=createBike(n,lo,mk,opts);   /* the bike's instanced parts in three levels of detail (r3d-bike.js: opts.bikeLod = the distances at which a bike leaves one level for the next, from the quality tier) */
  /* ---- the skinned riders ---- */
  const boneData=new Float32Array(n*NB*12), boneTex=new THREE.DataTexture(boneData,NB*3,n,THREE.RGBAFormat,THREE.FloatType);
  boneTex.minFilter=boneTex.magFilter=THREE.NearestFilter; boneTex.generateMipmaps=false; boneTex.needsUpdate=true;
  const HD=handsInit(n), U={uBones:{value:boneTex},uTime:{value:0},uHelmOff:{value:new Float32Array(64)},uHands:{value:HD.tex}}, G={gear:{value:GT},gearL:{value:Math.log2(GT.image.width/1024)},num:{value:A.tex},numG:{value:new THREE.Vector3(1/A.cols,1/A.rows,128*aScale*(A.PS||1))}};
  G.words={value:helmWords(THREE,opts.year)}; G.helmY={value:+opts.year||0};   /* the helmets' words: eight of the game's own sponsor names (r3d-helmet.js) */
  G.gearH={value:fineNone()}; G.gearHR={value:new THREE.Vector3(-1,-1,-1)};   /* (the faces package, 19e: the close riders' finer outfit, see fineStep) */
  clothSheet(G,lo||(opts.texMax||2048)<=512);   /* (G.cloth, G.clothG: the sheet arrives a moment later; the FIRE TV tier keeps half of it) */
  if(!lo) G.mudT=mudOf();   /* (L9: the dirt that grows on him: r3d-rider-apparel.js MX_GRIME; the Fire TV keeps its own splashes) */
  const hiModel=buildRider(1,lo), loModel=buildRider(0);   /* (milestone 2: the near rider is 5,500 triangles on the physically based tiers; the FIRE TV tier / Reduce effects build the lite one, 4,100, about the old cost) */
  const hiInst=instAttrs(n), loInst=instAttrs(n);
  /* THE LEAD'S MATERIAL KIT on the gear (integrate step): the jersey, pants and gloves are physically based cloth (rough, a touch of the stadium's light from the environment map), the helmet is a glossy clear-coat shell that reflects the floodlights; the kit tier follows the quality tier (r3d-look.js), "low" / Reduce effects keep the old Lambert / Phong parts.
     The skinning patch (skinMat) works on any of them: the same chunks. The riders' own rim light is lighter than in the rider branch (the lead's rim and the bloom do that work now). */
  const KT=lo?"low":getKitTier();
  /* THE APPAREL (r3d-rider-apparel.js): the outfit is painted in the fragment shader from the rest-pose position and the outfit part: level 2 (noise, creases, mud splatter) on the near riders of the physically based tiers, level 1 (flat panels, seams, a plain mud tint) on the thin pack and the FIRE TV tier */
  const apHi=(lo||KT==="low")?1:2;
  /* (milestone 2) the near riders' cloth on the high kit tier is the kit's FABRIC (a physically based cloth with a soft sheen at grazing angles: the folds catch the floodlights like the cover's jerseys); the pack keeps the plain standard cloth */
  const fabric=()=>{ const m=MAT.fabric(null,{vertexColors:true,roughness:0.93,envMapIntensity:0.32}); if(m.sheen!=null) m.sheen=0.10; return m; };   /* (L9: matt: the sheen of 0.32 and the brighter sky in it made a rain coat of it) */
  const mkCloth=(ap,tag)=>skinMat(KT==="low"?(lo?new THREE.MeshLambertMaterial({vertexColors:true}):new THREE.MeshPhongMaterial({vertexColors:true,shininess:22,specular:0x262626})):(KT==="high"&&tag==="hi"?fabric():new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.93,metalness:0,envMapIntensity:0.32})),U,"main",{tag:"cloth"+KT+tag,rimLo:lo,rim:lo?0:(KT==="low"?0.34:0.09),wrinkle:!lo,apparel:ap,kind:"cloth",G:G,fing:tag==="hi"});
  const cloth=mkCloth(apHi,"hi"), clothLo=mkCloth(1,"lo");
  const shell=skinMat(KT==="low"?(lo?new THREE.MeshLambertMaterial({vertexColors:true}):new THREE.MeshPhongMaterial({vertexColors:true,shininess:120,specular:0x9a9a9a})):MAT.gloss(null,{vertexColors:true}),U,"main",{tag:"shell"+KT,rimLo:lo,rim:lo?0:(KT==="low"?0.22:0.05),apparel:apHi,kind:"shell",G:G});
  const depth=skinMat(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}),U,"depth",{tag:"shadow"});
  cloth.addEventListener("dispose",()=>{ boneTex.dispose(); depth.dispose(); });   /* (the bone texture and the shadow pass material are not reached by a tree walk) */
  const part=(geo,mat,shadow,order)=>{ const m=new THREE.Mesh(geo,mat); m.frustumCulled=false; m.castShadow=!!shadow; if(shadow) m.customDepthMaterial=depth; if(order) m.renderOrder=order; grp.add(m); return m; };
  const S={hiBody:part(instGeo(hiModel.body,hiInst),cloth,true), hiHelmet:part(instGeo(hiModel.helmet,hiInst),shell,true), loBody:part(instGeo(loModel.body,loInst),clothLo,true)};
  /* SHADOW PROXY (milestone 2 polish, director notes D6 / N7: tier cost): the near riders cast their shadow through the thin model (816 triangles instead of 5,496 a rider,
     one draw call instead of two): it lives on layer 1 only, which the key light's shadow camera sees (r3d-look.js) and no scene camera does; same bones, same instances */
  if(!lo){ S.hiShadow=part(instGeo(loModel.body,hiInst),clothLo,true); S.hiShadow.layers.set(1); S.hiBody.castShadow=false; S.hiHelmet.castShadow=false; }
  /* the near riders receive the key's shadow (the helmet's on the shoulders, the arm's on the jersey, the bike's on the legs): the physically based tiers only */
  if(KT!=="low"&&!lo){ S.hiBody.receiveShadow=true; S.hiHelmet.receiveShadow=true; S.loBody.receiveShadow=true; }
  /* number 8: THE LOOSE THINGS, one mesh for all that is not on a bike any more (it took the place of the film's own mesh and of the old plates' that was never drawn: no draw call more than before, and none at all while nothing is loose). Slot i: what flies off rider i now: the film he tears off his
     goggles (brief 82), his number plate or the end of his rear fender (the replays record this slot); slot n + i: his number plate lying on the dirt; slot 2 n + i: his fender's end lying there. The colour of a slot is its instance colour, its face an atlas cell */
  const pgA=plateGeo(), cellA=new Float32Array(n*3*2);
  { const put=(s,c)=>{ cellA[s*2]=c%A.cols; cellA[s*2+1]=Math.floor(c/A.cols); }; list.forEach((R,i)=>{ put(i,A.film);   /* (the lead: the slot starts as the film; it started as the plain white cell and the first film of every rider was a sheet of paper) */ put(n+i,A.cells[R.s].plate); put(2*n+i,A.blank); }); }
  pgA.setAttribute("aCell",new THREE.InstancedBufferAttribute(cellA,2)); pgA.attributes.aCell.setUsage(THREE.DynamicDrawUsage);
  M.plate=mk(pgA,n*3,atlasMat(A.tex,A.cols,A.rows,{side:THREE.DoubleSide,alphaTest:0.5})); M.plate.instanceMatrix.array.fill(0);
  /* team colours: the bike's plastics and trim (r3d-bike.js), the riders' tints (linear rgb) */
  const col=new THREE.Color(), team=new Float32Array(n*3), acc=new Float32Array(n*3), cell=new Float32Array(n*2), style=new Uint16Array(n), third=new Float32Array(n);
  list.forEach((R,i)=>{
    colorBike(M,i,R);
    M.plate.setColorAt(i,col.set("#ffffff")); M.plate.setColorAt(n+i,col.set("#ffffff")); M.plate.setColorAt(2*n+i,col.set(R.color||"#888"));
    const w=wear[i]; for(let k=0;k<3;k++){ team[i*3+k]=w.c[0][k]; acc[i*3+k]=w.c[1][k]; } third[i]=packRGB(w.c[2]);   /* (number 30: the gear's three colours; the bike keeps its make's) */
    const c=A.cells[R.s]; cell[i*2]=c.decal%A.cols; cell[i*2+1]=Math.floor(c.decal/A.cols); style[i]=w.sty;   /* which layout, helmet, boots (r3d-gear.js gearSet) */
  });
  Object.values(M).forEach(m=>{ if(m.instanceColor) m.instanceColor.needsUpdate=true; });
  /* blob shadows: one quad under each bike and one under each rider (for crashes); a soft dark ellipse */
  const sc=canvas(128,64), sx=sc.getContext("2d");
  /* a contact shadow that reads as a bike, not a blob: a soft wide halo, a narrow dark strip under the frame, and two tight dark patches where the tyres touch */
  { const sg=sx.createRadialGradient(64,32,2,64,32,32); sg.addColorStop(0,"rgba(0,0,0,.34)"); sg.addColorStop(0.55,"rgba(0,0,0,.20)"); sg.addColorStop(1,"rgba(0,0,0,0)"); sx.save(); sx.scale(2,1); sx.translate(-32,0); sx.fillStyle=sg; sx.fillRect(0,0,64,64); sx.restore();
    const spot=(cx,cy,rx,ry,a)=>{ sx.save(); sx.translate(cx,cy); sx.scale(rx/ry,1); const g=sx.createRadialGradient(0,0,0,0,0,ry); g.addColorStop(0,"rgba(0,0,0,"+a+")"); g.addColorStop(0.5,"rgba(0,0,0,"+(a*0.55)+")"); g.addColorStop(1,"rgba(0,0,0,0)"); sx.fillStyle=g; sx.fillRect(-ry*3,-ry,ry*6,ry*2); sx.restore(); };
    spot(64,32,38,9,0.50); spot(20,32,11,11,0.78); spot(108,32,11,11,0.78); spot(64,32,20,5,0.30); }
  const st=new THREE.CanvasTexture(sc);
  const shGeo=new THREE.PlaneGeometry(1,1); shGeo.rotateX(-Math.PI/2);
  const shMat=new THREE.MeshBasicMaterial({map:st,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  /* each blob's own opacity in its instance colour (red channel): faint where the real shadows fall, whole elsewhere */
  shMat.onBeforeCompile=sh=>{ sh.fragmentShader=sh.fragmentShader.replace("#include <color_fragment>","#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )\n diffuseColor.a*=vColor.r;\n#endif"); };
  shMat.customProgramCacheKey=()=>"mx-blob";
  M.shadow=new THREE.InstancedMesh(shGeo,shMat,n*2); M.shadow.frustumCulled=false; M.shadow.renderOrder=2; grp.add(M.shadow);
  { const w=new THREE.Color(1,1,1); for(let k=0;k<n*2;k++) M.shadow.setColorAt(k,w); M.shadow.instanceColor.setUsage(THREE.DynamicDrawUsage); }
  /* floating number tags (billboards) */
  const tagG=new THREE.PlaneGeometry(1,1), cellT=new Float32Array(n*2);
  list.forEach((R,i)=>{ const c=A.cells[R.s]; cellT[i*2]=c.tag%A.cols; cellT[i*2+1]=Math.floor(c.tag/A.cols); });
  tagG.setAttribute("aCell",new THREE.InstancedBufferAttribute(cellT,2));
  const tagMat=new THREE.ShaderMaterial({uniforms:{map:{value:A.tex},uGrid:{value:new THREE.Vector2(1/A.cols,1/A.rows)}},transparent:true,depthTest:true,depthWrite:false,
    vertexShader:"attribute vec2 aCell; uniform vec2 uGrid; varying vec2 vUv; void main(){ vUv=vec2((aCell.x+uv.x)*uGrid.x,1.0-(aCell.y+1.0-uv.y)*uGrid.y); vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float s=length(instanceMatrix[0].xyz); c.xyz+=normalize(-c.xyz)*min(1.8,0.25*length(c.xyz)); c.xy+=position.xy*s; gl_Position=projectionMatrix*c; }",
    fragmentShader:"uniform sampler2D map; varying vec2 vUv; void main(){ vec4 t=texture2D(map,vUv); if(t.a<0.05) discard; gl_FragColor=t; }"});
  M.tag=new THREE.InstancedMesh(tagG,tagMat,n); M.tag.frustumCulled=false; M.tag.renderOrder=20; grp.add(M.tag);
  cullEach(M.tag,m=>instancesIn(m,0.75,1.8)); cullEach(M.plate,m=>instancesIn(m,0.75,0.3));   /* (the Fire TV budget: no tag, no loose plate in the picture: not drawn) */
  /* brief 82 THE TEAR-OFF FILM: the dirty sheet a rider pulls off his goggles, one slot a rider (his next tear-off is 3.6 s after the last, the film lives 2.4 s: never two), 7 cm square, grey-brown (number 8: in the loose things' mesh, above);
     the slots are zero-scaled while idle; at most R.filmCap of them fly at once (4 on the Fire TV tier, 12 elsewhere); nothing is allocated per frame (R.fl holds the state) */
  const R={grp,M,A,aScale,n,list,S,hidden:new Uint8Array(n),vis:new Uint8Array(n),shown:new Uint8Array(n),pos:new Float32Array(n*3),team,acc,cell,style,third,wear,me:list.map(r=>!!r.me),wind:new Float32Array(n),mud:new Float32Array(n),rode:lo?null:new Float32Array(n),mudW:new Float32Array(n),lens:new Float32Array(n),fg:new Float32Array(n*2),fgK:new Int32Array(n).fill(-1),film:M.plate,fl:new Float32Array(n*16),dmg:new Int32Array(n),slotK:new Int8Array(n).fill(-1),looseM:new Float32Array(n*2*16),looseF:new Uint8Array(n*2),   /* (number 8: what is broken on each bike (r3d-bike.js DMG); what each flying slot shows (-1 the film, 0 a plate, 1 a fender's end); where the lost pieces are) */
    filmLive:0,filmCap:lo?4:12,
    lb:new Float32Array(n*16),   /* (number 8: the LIVE bike's world matrix of the last step: a replay borrows R.pb and does not give it back) */
    pb:new Float32Array(n*PB),   /* brief 72: what poseBike was given this frame, a rider a row (the bike's world matrix, the suspension, the wheels, the mud, the bars, the red plate): the cams' lite replay ring records it */
    rig:list.map((r,i)=>newRig(i,r.name,r.dev,opts.year)),bones:boneData,boneTex,U,hiInst,loInst,nHi:Math.max(0,opts.riderHi!=null?opts.riderHi:(lo?3:8)),nHiMax:opts.riderHiMax|0,bigPx:opts.riderBigPx||0,sz:new Float32Array(n),dt:1/60,t:0,order:[],lod:new Int8Array(n),stats:{hi:0,lo:0,tris:hiModel.tris}};
  grp.userData.R=R;   /* (r3d-look.js: the shadows under the bikes are thrown by the riders as drawn) */
  R.hd=HD;   /* (r3d-hand.js: what each hand does, the texture of the fingers) */
  /* scratch */
  R._m=new THREE.Matrix4(); R._q=new THREE.Quaternion(); R._e=new THREE.Euler(0,0,0,"YZX"); R._v=new THREE.Vector3(); R._s=new THREE.Vector3(1,1,1);
  R.pinHi=new Uint8Array(n);   /* (N4: R.pinHi[i]=1 keeps rider i on the full model) */
  R.helmOff=U.uHelmOff.value;   /* (N4: R.helmOff[i]=1 takes rider i's helmet off his head for the fight scene) */
  R.G=G;   /* (the apparel's uniforms: the cloth sheet, the gear atlas) */
  R.print=printNew(R,opts);   /* (r3d-crisp.js: the near print, G.numH / G.numHR) */
  if(FINE_LIVE) fineEnd(FINE_LIVE); R.fine=GT.image.width<=1024?{t:0,done:0,year:opts.year,slot:[-1,-1,-1],b:new Int32Array(3),tex:null,data:null}:null; if(R.fine) FINE_LIVE=R;
  return R;
}

/* ---------------- posing ---------------- */
const _m1=new THREE.Matrix4();
/* brief 72: R.pb, a rider a row of PB floats: [0..15] the bike's world matrix B, 16 compF, 17 compR, 18 spinF, 19 spinR, 20 mud (-1: none given), 21 the bars' turn (steerAngle), 22 the red plate, 23 the kick lever's code (r3d-bike.js kickCode) */
export const PB=24;
/* place one rider: B = the bike's world matrix (a Matrix4), st = the per-frame state (CONTRACT.md). Normal riding reads st.stand, dab, lean, crouch, pitch, acc, v, k, air, landed, impact
   (the bike's own acceleration is measured from B). A crash: st.body = the rider's body matrix and st.limbs = {spread, walk, phase, stand, reach} */
export function poseRider(R,i,B,st){
  if(st.hide){ hideRider(R,i); return; }
  /* brief 115: his hands and feet first (they act before the bike answers); the levers, the pedals and the grip go to the bike's shader and to the replays in st.kc, above the kick lever's 9 bits */
  if(!st.body&&!st.kk&&!st.J){ const w=workStep(R.rig[i],st,R.dt), fr=w.cvR>0.5?0.12+0.88*w.brF:0, cl=w.cvL>0.5?0.12+0.88*w.clu:0; st.kc=512*workCode(w.thr,fr,cl,w.brR,w.shf); R.fg[i*2]=w.cvR*(1-0.38*w.brF); R.fg[i*2+1]=w.cvL*(1-0.38*w.clu); R.fgK[i]=st.kc; }
  const dm=st.dm=R.dmg[i];   /* (number 8: what is broken; the replays and the frame's second pass read it from the mud number) */
  if(R.pb){ const o=i*PB, e=B.elements, a=R.pb, l=R.lb, q=i*16; for(let k=0;k<16;k++) l[q+k]=a[o+k]=e[k]; a[o+16]=st.compF||0; a[o+17]=st.compR||0; a[o+18]=st.spinF||0; a[o+19]=st.spinR||0; a[o+20]=(st.mud!=null?st.mud:dm?0:-1)+4*dm; a[o+21]=steerAngle(st); a[o+22]=st.red?1:0; a[o+23]=st.kc|0; }
  /* L9: THE DIRT GROWS WITH THE LAPS: st.mud is full after 1,700 m; what shows of it goes on growing with the way he has ridden (half of it on the first lap, nearly all after ten kilometres); a fall gives him all of a long race at once. View only; the Fire TV keeps its own */
  if(R.rode){ const e=B.elements, p=R.pos, d=Math.hypot(e[12]-p[i*3],e[14]-p[i*3+2]), m=st.mud||0; if(d<3) R.rode[i]+=d; if(m<3.5){ if(m>R.mudW[i]+0.15&&R.mudW[i]>0.01) R.rode[i]=Math.max(R.rode[i],6000); R.mudW[i]=m; } R.M.bk.gr[i]=0.45+0.55*(1-Math.exp(-R.rode[i]/3200)); }
  poseBike(R.M,i,B,st,dm);   /* the bike: wheels, suspension, fork, swingarm, plates (r3d-bike.js) */
  const e=B.elements, p=R.pos; p[i*3]=e[12]; p[i*3+1]=e[13]; p[i*3+2]=e[14]; R.vis[i]=1; R.wind[i]=Math.min(1,Math.max(0,(st.v||0)/16)); if(st.mud!=null) R.mud[i]=st.mud; if(st.lens!=null) R.lens[i]=st.lens;
  /* milestone 2: a change of pose kind (riding -> the fall, the walk back -> riding again at the remount) BLENDS from the pose he showed last frame (0.16 s into a fall, 0.55 s onto the bike) */
  const rig=R.rig[i], mode=st.body||st.J?"body":st.kk?"kick":"ride", base=i*NB*12, ref=st.body?st.body.elements:e;   /* (st.J, number 8: the drawn joints of the falling body or of the get-up, in the world) */
  if(rig.mode&&rig.mode!==mode&&R.shown&&R.shown[i]&&!st.J) blendStart(rig,R.bones,base,ref,mode==="ride"?(rig.mode==="kick"?0.30:0.55):mode==="kick"?0.24:0.16); if(st.J) rig.blOn=false;   /* (a fall starts from the pose he has on the bike: nothing to blend) */
  rig.mode=mode; neckOf(rig,R.helmOff[i]>0||(R.pinHi&&R.pinHi[i]>0),R.dt);
  if(st.J) poseJoints(rig,st.J,R.bones,base);
  else if(st.body) poseBody(rig,st.body,st.limbs,R.dt,R.bones,base);
  else if(st.kk) poseKick(rig,e,st,R.dt,R.bones,base);   /* brief 100: he kick-starts the bike */
  else{ poseRide(rig,e,st,R.dt,R.bones,base);
    if(rig.to.ev===1){ st.lens=0; R.lens[i]=0; rig.to.ft=0.45; filmSpawn(R,i,e,st,rig.to); }
    if(rig.to.ft>0){ rig.to.ft-=R.dt; if(rig.to.ft>0) R.lens[i]=-rig.to.ft/0.45; else rig.to.ft=0; } }   /* (brief 82: the film is off: the lens is clean, the film leaves the hand; E5: and the clean lens flashes for 0.45 s: a negative lens in the shader) */   /* (brief 82: the film is off: the lens is clean, the film leaves the hand) */
  blendStep(rig,R.bones,base,ref,R.dt);
  handsPose(R,i,st,mode==="body"?null:_SKO);   /* (r3d-hand.js: the fingers' pose, the wrist of a hand off its grip) */
  if(R.fl[i*16]!==0) filmStep(R,i,R.dt);
  if(R.shown) R.shown[i]=1;
}
/* ---------------- brief 82: the film that comes off the goggles ---------------- */
function filmZero(R,i){ const a=R.film.instanceMatrix.array, o=i*16; for(let k=0;k<16;k++) a[o+k]=0; a[o+15]=1; }
function filmKill(R,i){ R.fl[i*16]=0; R.filmLive=Math.max(0,R.filmLive-1); filmZero(R,i); }
/* number 8: what the flying slot of rider i shows: k -1 the film, 0 his number plate, 1 the end of his rear fender */
const FILM_COL=0x857662, _lc=new THREE.Color();
function slotLook(R,i,k){ if(R.slotK[i]===k) return; R.slotK[i]=k; const M=R.M.plate, a=M.geometry.attributes.aCell, c=k===0?R.A.cells[R.list[i].s].plate:k<0?R.A.film:R.A.blank; a.setXY(i,c%R.A.cols,Math.floor(c/R.A.cols)); a.needsUpdate=true; M.setColorAt(i,_lc.set(k<=0?"#ffffff":(R.list[i].color||"#888"))); M.instanceColor.needsUpdate=true; }
/* a piece off rider i's bike (k: 0 the plate, 1 the fender's end), its matrix m (16 numbers, in the world, its size in it): in the air in his flying slot (second = another one is in that slot: it flies in its own place on the ground), then lying where it stopped, for the rest of the race (DMG.PLATE_LIES << k says it lies) */
export function looseAt(R,i,k,m,lies,second){
  const q=(i*2+k)*16; for(let j=0;j<16;j++) R.looseM[q+j]=m[j]; const a=R.film.instanceMatrix.array, o=i*16;
  if(lies){ R.looseF[i*2+k]=0; if(!second&&R.slotK[i]===k) filmZero(R,i); return; }
  if(second){ R.looseF[i*2+k]=1; return; } if(R.fl[o]!==0) filmKill(R,i); slotLook(R,i,k); for(let j=0;j<16;j++) a[o+j]=m[j]; }
/* once a frame (commit): what lies on the ground (the live race's, or the replay's own moment: r3d-bike.js bk.dm), and whether there is anything to draw at all */
function looseShow(R){ const M=R.M.plate, a=M.instanceMatrix.array, n=R.n, dm=R.M.bk.dm; let any=false;
  for(let i=0;i<n;i++){ const o=i*16; if(a[o]!==0||a[o+1]!==0||a[o+2]!==0) any=true;
    for(let k=0;k<2;k++){ const s=(n*(k+1)+i)*16; if((dm[i]&(DMG.PLATE_LIES<<k))||R.looseF[i*2+k]){ any=true; const q=(i*2+k)*16; for(let j=0;j<16;j++) a[s+j]=R.looseM[q+j]; } else if(a[s+15]!==0) for(let j=0;j<16;j++) a[s+j]=0; } }
  M.visible=any; }
/* the film leaves the hand (to.hx..hz: the hand in the bike's frame), carried at the bike's speed, thrown a little out to the left and up */
function filmSpawn(R,i,e,st,to){
  if(!R.film||R.filmLive>=R.filmCap||R.fl[i*16]!==0) return; slotLook(R,i,-1);
  const f=R.fl, o=i*16, hx=to.hx, hy=to.hy, hz=to.hz;
  const fl=Math.hypot(e[0],e[2])||1, fx=e[0]/fl, fz=e[2]/fl, lz=Math.hypot(e[8],e[10])||1, lx=-e[8]/lz, lzz=-e[10]/lz, v=st.v||0;   /* (forward and left, flat) */
  f[o]=1; f[o+1]=0; f[o+2]=e[0]*hx+e[4]*hy+e[8]*hz+e[12]; f[o+3]=e[1]*hx+e[5]*hy+e[9]*hz+e[13]; f[o+4]=e[2]*hx+e[6]*hy+e[10]*hz+e[14];
  f[o+5]=fx*v+lx*1.6; f[o+6]=0.7; f[o+7]=fz*v+lzz*0.9;
  const sd=to.spin*6.2832+to.cnt*2.399; f[o+8]=sd; f[o+9]=sd*1.7; f[o+10]=sd*2.3;
  f[o+11]=(Math.sin(sd*3.1)>0?1:-1)*(9+4*Math.abs(Math.sin(sd*1.3))); f[o+12]=(Math.cos(sd*2.7)>0?1:-1)*(7+5*Math.abs(Math.cos(sd))); f[o+13]=(Math.sin(sd*5.3)>0?1:-1)*(10+4*Math.abs(Math.sin(sd*0.7)));
  f[o+14]=(st.gy!=null?st.gy:f[o+3]-1.2)+0.012; f[o+15]=sd; R.filmLive++;
}
const TWO_PI=6.283185307;
function filmStep(R,i,dt){
  const f=R.fl, o=i*16, a=R.film.instanceMatrix.array; if(!(dt>0)) return;
  let ph=f[o+15], t=(f[o+1]+=dt), mode=f[o], sc=1, rx, ry, rz;   /* (E5: a third bigger than life, so that the TV shows it) */
  if(mode===1){   /* in the air: the speed bleeds off to the still air (it stays behind the bike in a second), it falls at 2.6 m/s at most, flutters, tumbles */
    const dk=Math.exp(-3.0*dt); f[o+5]*=dk; f[o+7]*=dk; f[o+6]+=(-9.81-11*f[o+6])*dt;   /* (E5: the wake of the rider carries it back a few metres and it comes down at about 0.9 m/s: about 1.8 s of flutter and tumble from the hand to the dirt) */
    f[o+5]+=Math.sin(t*13+ph)*1.3*dt; f[o+7]+=Math.cos(t*11+ph*1.7)*1.3*dt;
    f[o+2]+=f[o+5]*dt; f[o+3]+=f[o+6]*dt; f[o+4]+=f[o+7]*dt;
    const wk=Math.exp(-0.5*dt); f[o+8]+=f[o+11]*dt; f[o+9]+=f[o+12]*dt; f[o+10]+=f[o+13]*dt; f[o+11]*=wk; f[o+12]*=wk; f[o+13]*=wk;
    if(f[o+3]<=f[o+14]||t>3){ f[o+3]=f[o+14]; mode=f[o]=2; f[o+1]=0; t=0; f[o+8]-=TWO_PI*Math.round(f[o+8]/TWO_PI); f[o+9]-=TWO_PI*Math.round(f[o+9]/TWO_PI); f[o+10]-=TWO_PI*Math.round(f[o+10]/TWO_PI); }
    rx=f[o+8]; ry=f[o+9]; rz=f[o+10];
  }
  if(mode===2){   /* on the dirt: it settles flat in 0.25 s, lies 1.1 s, shrinks away in 0.4 s */
    const k=t<0.25?t/0.25:1, e=k*k*(3-2*k); rx=f[o+8]*(1-e)-1.5708*e; ry=f[o+9]; rz=f[o+10]*(1-e);
    if(t>1.1) sc*=Math.max(0,1-(t-1.1)/0.4);
    if(t>=1.5){ filmKill(R,i); return; }
  }
  const ca=Math.cos(rx), sa=Math.sin(rx), cb=Math.cos(ry), sb=Math.sin(ry), cc=Math.cos(rz), sc2=Math.sin(rz);   /* Ry * Rx * Rz */
  const sx=0.25*sc, sy=0.20*sc;   /* (E5 round 2: a 24 x 10 cm strip in a 0.30 x 0.24 plane) */
  a[o]=(cb*cc+sb*sa*sc2)*sx; a[o+1]=ca*sc2*sx; a[o+2]=(-sb*cc+cb*sa*sc2)*sx; a[o+3]=0;
  a[o+4]=(-cb*sc2+sb*sa*cc)*sy; a[o+5]=ca*cc*sy; a[o+6]=(sb*sc2+cb*sa*cc)*sy; a[o+7]=0;
  a[o+8]=sb*ca*sc; a[o+9]=-sa*sc; a[o+10]=cb*ca*sc; a[o+11]=0;
  a[o+12]=f[o+2]; a[o+13]=f[o+3]; a[o+14]=f[o+4]; a[o+15]=1;
  if(mode===1){ const nx=a[o+8]/sc, ny=a[o+9]/sc, nz=a[o+10]/sc, d=Math.abs(nx*0.30+ny*0.88+nz*0.37)/1.0, g=d*d; R.film.setColorAt(i,_lc.setRGB(1+2.4*g*g*g,1+2.4*g*g*g,1+2.6*g*g*g)); R.film.instanceColor.needsUpdate=true; }   /* (E5: it catches the light: its bright edge flashes when its face turns to the sky) */
}
export function hideRider(R,i){
  hideBike(R.M,i); R.vis[i]=0; if(R.shown) R.shown[i]=0; if(R.fl[i*16]!==0) filmKill(R,i); R.M.bk.dm[i]=R.dmg[i];
  const z=_m1.makeScale(0,0,0); R.M.shadow.setMatrixAt(i*2,z); R.M.shadow.setMatrixAt(i*2+1,z); R.M.tag.setMatrixAt(i,z);
}
const _sCol=new THREE.Color();
export function shadowAt(R,k,x,y,z,th,sx,sz,alpha,gs,gl,op){
  if(op!=null){ _sCol.setRGB(op,op,op); R.M.shadow.setColorAt(k,_sCol); }
  /* a quad lying ON the ground: tilted to the slope along the bike (gs = dy/ds) and across it (gl = dy/dlat), so a berm or a mound face
     never half-buries it */
  const c=Math.cos(th), s2=Math.sin(th), a=sx*alpha+0.001, b=sz*alpha+0.001; gs=gs||0; gl=gl||0;
  const fl=Math.hypot(1,gs), ll=Math.hypot(1,gl);
  const fx=c/fl, fy=gs/fl, fz=s2/fl, lx=-s2/ll, ly=gl/ll, lz=c/ll;
  let ux=ly*fz-lz*fy, uy=lz*fx-lx*fz, uz=lx*fy-ly*fx; const ul=Math.hypot(ux,uy,uz)||1; ux/=ul; uy/=ul; uz/=ul;
  _m1.set(fx*a,ux,lx*b,x+ux*0.05, fy*a,uy,ly*b,y+uy*0.05, fz*a,uz,lz*b,z+uz*0.05, 0,0,0,1); R.M.shadow.setMatrixAt(k,_m1);
}
export function tagAt(R,i,pos,size){ if(!size){ R.M.tag.setMatrixAt(i,_m1.makeScale(0,0,0)); return; } _m1.makeScale(size,size,size); _m1.setPosition(pos); R.M.tag.setMatrixAt(i,_m1); }
/* brief 99: THE LEVEL OF DETAIL FROM THE CAMERA AS IT IS DRAWN. race3d.js step() places the camera AFTER the riders are posed, so a bike's level of detail (poseBike) and the riders' full model (commit) were chosen from the
   PREVIOUS frame's camera: on every camera cut the first frame showed the biggest bike as the far model and the biggest rider thin. relod(R, cam) runs once the camera is final: it poses every bike again from what poseBike
   was given (R.pb: the bike's matrix, the suspension, the wheels, the mud, the bars, the red plate) with the level of detail worked out from the camera now (the same depth rule as race3d.js: how big it is on the screen). */
const _rS={kc:0,compF:0,compR:0,spinF:0,spinR:0,mud:0,steer:0,red:false,lodD:0,lodCut:false,relod:true}, _rM=new THREE.Matrix4();
export function relod(R,cam){
  if(!R.pb||!cam) return;
  cam.updateMatrixWorld(); const mi=cam.matrixWorldInverse.elements, cp=cam.position, th2=Math.tan(cam.fov*Math.PI/360), asp=cam.aspect, n=R.n, pb=R.pb, e=_rM.elements, S=_rS;
  if(!R.relCam) R.relCam=new THREE.Vector3(1e9,0,0);
  const cut=R.relCam.distanceToSquared(cp)>9; R.relCam.copy(cp);
  let skipN=0; const CF=cullOff()?null:viewFrustum(cam), cpad=R.M.bk.lo?0.3:60;   /* (the Fire TV budget: no real shadows on the TV tiers: a bike wholly outside the picture is not drawn; where the key light throws real shadows only one 60 m off it) */
  for(let i=0;i<n;i++){
    if(!R.vis[i]){ hideBike(R.M,i); continue; }
    const o=i*PB;
    if(R.probe){ const px=R.pos[i*3], py=R.pos[i*3+1]+0.6, pz=R.pos[i*3+2], qx=mi[0]*px+mi[4]*py+mi[8]*pz+mi[12], qy=mi[1]*px+mi[5]*py+mi[9]*pz+mi[13], qz=-(mi[2]*px+mi[6]*py+mi[10]*pz+mi[14]); (R.onS||(R.onS=new Uint8Array(n)))[i]=qz>0.5&&Math.abs(qx)<=th2*asp*qz+0.9&&Math.abs(qy)<=th2*qz+0.9?1:0; }   /* (the probe counts only bikes really in the picture) */
    if(Math.abs(pb[o+12]-R.pos[i*3])+Math.abs(pb[o+14]-R.pos[i*3+2])>0.02){ skipN++; continue; }   /* (the instant replay poses the bikes itself and sets R.pos, not R.pb: such a bike keeps the pose and level of detail it was given) */
    for(let k=0;k<16;k++) e[k]=pb[o+k];
    const x=e[12], y=e[13]+0.6, z=e[14], vx=mi[0]*x+mi[4]*y+mi[8]*z+mi[12], vy=mi[1]*x+mi[5]*y+mi[9]*z+mi[13], dz=-(mi[2]*x+mi[6]*y+mi[10]*z+mi[14]), dd=Math.sqrt((x-cp.x)*(x-cp.x)+(y-cp.y)*(y-cp.y)+(z-cp.z)*(z-cp.z));
    const off=dz<-1||Math.abs(vx)>th2*asp*dz+4||Math.abs(vy)>th2*dz+4;
    S.lodD=(dz>0.5?Math.min(dd,dz*1.02):dd)*(th2/0.577)*(off?2.6:1); S.lodCut=cut; if(R.force===i) S.lodD=0;
    if(CF&&R.force!==i&&sphereOut(CF,x,y,z,1.5+cpad)){ cullBike(R.M,i,S.lodD,cut); continue; }   /* (its level of detail goes on as if drawn: the bikes in the picture keep theirs) */
    S.compF=pb[o+16]; S.compR=pb[o+17]; S.spinF=pb[o+18]; S.spinR=pb[o+19]; S.mud=pb[o+20]>=0?pb[o+20]:0; S.steer=pb[o+21]; S.red=pb[o+22]>0; S.kc=pb[o+23]|0;
    poseBike(R.M,i,_rM,S);
  }
  R.skipN=skipN;   /* (the instant replay: the probe leaves those frames out) */
}
/* once a frame, after posing: the nearest riders (R.nHi, by distance to the camera) are drawn as the full model, the rest as the thin one; every buffer is uploaded.
   cam = the camera (its position), dt = the step just taken (the next frame's poses use it for their springs) */
/* ---------------- the faces package (19e): THE CLOSE PICTURES OF THE TV TIERS. Their gear atlas has 1024 px (about 200 px a metre of jersey); the three riders the picture shows biggest (taller than 42 % of it) get
   their outfit at twice that (r3d-gear.js gearCell: 512 px a rider, all three in one picture of 1536 x 512, about 4 MB with its mipmaps), drawn one rider at a step while the field stands at the gate (the programme's
   faces and introductions), and thrown away at the start: when two riders go faster than 2.4 m/s it is gone for the rest of the race. One more picture in the riders' shader, no draw call. ---------------- */
let FINE_LIVE=null, FINE_NONE=null;
function fineNone(){ if(!FINE_NONE){ FINE_NONE=new THREE.DataTexture(new Uint8Array(4),1,1,THREE.RGBAFormat,THREE.UnsignedByteType); FINE_NONE.needsUpdate=true; } return FINE_NONE; }
function fineEnd(R){ const F=R.fine; if(!F) return; if(F.tex) F.tex.dispose(); F.tex=null; F.data=null; F.done=1; F.slot.fill(-1); if(R.G){ R.G.gearH.value=fineNone(); R.G.gearHR.value.set(-1,-1,-1); } if(FINE_LIVE===R) FINE_LIVE=null; }
/* (the shows' cast, race3d.js) a second set of riders beside the race's own: ridersKeep() before it is made, ridersBack(k) after: the race's own riders keep their close-up outfits and prints */
export function ridersKeep(){ const k={f:FINE_LIVE,p:printKeep()}; FINE_LIVE=null; return k; }
export function ridersBack(k){ if(FINE_LIVE&&FINE_LIVE!==k.f) fineEnd(FINE_LIVE); FINE_LIVE=k.f; printBack(k.p); }
function fineStep(R,dt,hp){
  const F=R.fine; if(F.done) return;
  let mv=0; for(let i=0;i<R.n;i++) if(R.vis[i]&&R.wind[i]>0.15) mv++;
  if(mv>=2){ fineEnd(R); return; }   /* the start */
  F.t+=dt; if(F.t<0.25) return; F.t=0;
  const sz=R.sz, thr=hp*0.42, b=F.b; b[0]=b[1]=b[2]=-1;
  for(let i=0;i<R.n;i++){ const z=sz[i]; if(!R.vis[i]||z<thr||z>=5000) continue;
    if(b[0]<0||z>sz[b[0]]){ b[2]=b[1]; b[1]=b[0]; b[0]=i; } else if(b[1]<0||z>sz[b[1]]){ b[2]=b[1]; b[1]=i; } else if(b[2]<0||z>sz[b[2]]) b[2]=i; }
  for(let q=0;q<3;q++){ const i=b[q]; if(i<0||F.slot.indexOf(i)>=0) continue;   /* one missing rider a step, into a free place or the place of a rider no longer among the three */
    let s=F.slot.indexOf(-1); if(s<0) for(let k=0;k<3;k++){ const o=F.slot[k]; if(o!==b[0]&&o!==b[1]&&o!==b[2]){ s=k; break; } }
    if(s>=0) fineDraw(R,s,i); break; }
}
function fineDraw(R,s,i){
  const F=R.fine, w=R.wear[i];
  if(!F.tex){ F.data=new Uint8Array(1536*512*4); const t=F.tex=new THREE.DataTexture(F.data,1536,512,THREE.RGBAFormat,THREE.UnsignedByteType); t.colorSpace=THREE.NoColorSpace; t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;
    t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; R.G.gearH.value=t; }
  const c=gearCell(F.year,w.lay,w.hel); for(let y=0;y<512;y++) F.data.set(c.subarray(y*2048,y*2048+2048),(y*1536+s*512)*4);
  F.tex.needsUpdate=true; F.slot[s]=i; R.G.gearHR.value.setComponent(s,i);
}
export function commit(R,cam,dt,hp){
  looseShow(R); const M=R.M; Object.keys(M).forEach(k=>{ if(M[k].instanceMatrix) M[k].instanceMatrix.needsUpdate=true; });
  if(M.shadow.instanceColor) M.shadow.instanceColor.needsUpdate=true;
  R.dt=dt>=1/240?Math.min(0.05,dt):0; if(dt>0){ R.t+=dt; R.U.uTime.value=R.t%1000; }
  const n=R.n, order=R.order, P=R.pos; order.length=0;
  /* who gets the full model: the riders IN VIEW, the nearest first by depth (a rider behind the lens or off the screen is the last to be chosen, the person's own rider is favoured) */
  if(cam) cam.updateMatrixWorld();   /* (the view matrix as the camera is NOW, not as the last draw left it: the same riders get the full model whatever was drawn before) */
  const mi=cam?cam.matrixWorldInverse.elements:null, pj=cam?cam.projectionMatrix.elements:null;
  /* brief 99: the rider's size ON THE SCREEN decides. Each rider is a sphere of 1.2 m round his middle (1 m up the bike's ground point); he is IN VIEW if any of that sphere is, so the rider who fills a third of the
     picture with his bike's wheels below the frame is the NEAREST one, not the last (the old test looked at the ground point alone: a rider close to the lens had it under the picture's edge and was ranked
     behind every far rider: the thin model on the biggest rider of the screen). R.sz[i] = his height in pixels (1.8 m with the bike; hpx = the picture's height). */
  const hpx=(hp>0?hp:720)*0.5, sz=R.sz, CF=mi&&!cullOff()&&!(R.skipN>0)?viewFrustum(cam):null, cpad=R.M.bk.lo?0.3:60, cul=R.cul||(R.cul=new Uint8Array(n));   /* (the Fire TV budget: a rider on his bike wholly outside the picture is not drawn; in a fall, a blend or an instant replay he always is) */
  for(let i=0;i<n;i++) if(R.vis[i]){
    cul[i]=CF&&R.force!==i&&R.rig[i].mode==="ride"&&!R.rig[i].blOn&&sphereOut(CF,P[i*3],P[i*3+1]+0.9,P[i*3+2],1.7+cpad)?1:0;   /* (he keeps his place in the order: who has the full model in the picture is as before) */
    let score=0; sz[i]=0;
    if(mi){ const x=P[i*3], y=P[i*3+1]+1.0, z=P[i*3+2], vz=mi[2]*x+mi[6]*y+mi[10]*z+mi[14];
      if(vz<-0.3){ const vx=mi[0]*x+mi[4]*y+mi[8]*z+mi[12], vy=mi[1]*x+mi[5]*y+mi[9]*z+mi[13], k=1/(-vz), nx=vx*pj[0]*k, ny=vy*pj[5]*k, rx=1.2*pj[0]*k, ry=1.2*pj[5]*k; sz[i]=1.8*pj[5]*k*hpx;
        score=(Math.abs(nx)<1+rx&&Math.abs(ny)<1+ry)?-vz:1e3-vz; }
      else if(vz<1.0){ score=0.3; sz[i]=1e4; }   /* touching the lens: the biggest of all */
      else score=1e4-vz; }
    else score=i;
    if(R.me[i]) score*=0.3;
    if(R.lod[i]===1) score-=1.5;   /* brief 91 round 1: a rider who has the full model keeps it unless another is at least 1.5 m nearer (a row is 1 m apart; the camera moving along it must not swap them) (a standing row: every rider about as far from the lens, the choice flipped with every tiny move: numbers and helmet stripes popped on and off) */
    if(R.force===i) score=-1e3;
    if(R.pinHi&&R.pinHi[i]) score=-2e3-i;   /* (N4: the two men in a fight always have the full model: their helmets come off, their faces are seen) */   /* (brief 100: the rider the camera is on after a fall is always the first: the full model) */
    order.push(i,score); }
  /* sort the (index, score) pairs by score (n is at most 40) */
  if(R.fine) fineStep(R,dt,hpx*2); if(R.print) printStep(R,dt,hpx*2);
  const k=order.length/2, idx=[]; for(let j=0;j<k;j++) idx.push(j); idx.sort((a,b)=>order[a*2+1]-order[b*2+1]);
  const H=R.hiInst, L=R.loInst; let nh=0, nl=0;
    /* the full model: the nearest R.nHi, and any rider taller than R.bigPx pixels up to R.nHiMax (a rider already full stays so down to 0.8 of that: no popping at the edge); the TV never shows its biggest rider thin */
  const lv=R.lod, nMax=Math.max(R.nHi,R.nHiMax|0), bigPx=R.bigPx?R.bigPx*(hpx*2/720):1e9;   /* (R.bigPx is in pixels of a 720-high picture) */
  for(let q=0;q<k;q++){ const i=order[idx[q]*2], hi=q<R.nHi||(q<nMax&&sz[i]>=bigPx*(lv[i]===1?0.8:1)); lv[i]=hi?1:0; if(cul[i]) continue; const I=hi?H:L, s=hi?nh++:nl++;
    if(R.probe&&order[idx[q]*2+1]<1e3&&sz[i]<5000&&R.onS&&R.onS[i]){ const pr=R.probe, K=M.bk; if(sz[i]>=pr.px){ pr.bigN++; if(!hi) pr.thinN++; if(K.cur[i]===K.sets.length-1&&K.sets[K.cur[i]].far&&sz[i]*0.72>=pr.px){ pr.farN++; if(pr.fd.length<60) pr.fd.push([+K.dist[i].toFixed(1),Math.round(sz[i]*0.72),q,i,+Math.hypot(P[i*3]-cam.position.x,P[i*3+1]-cam.position.y,P[i*3+2]-cam.position.z).toFixed(1),+cam.fov.toFixed(1),K.cur[i],R.vis[i]]); } } }
    I.A.array[s*4]=i; I.A.array[s*4+1]=R.team[i*3]; I.A.array[s*4+2]=R.team[i*3+1]; I.A.array[s*4+3]=R.team[i*3+2];
    I.B.array[s*4]=R.acc[i*3]; I.B.array[s*4+1]=R.acc[i*3+1]; I.B.array[s*4+2]=R.acc[i*3+2]; I.B.array[s*4+3]=R.wind[i];
    I.C.array[s*4]=R.rode?R.mud[i]*R.M.bk.gr[i]:R.mud[i]; I.C.array[s*4+1]=R.style[i]; I.C.array[s*4+2]=R.cell[i*2]; I.C.array[s*4+3]=R.cell[i*2+1]; I.D.array[s*4]=R.lens[i]; I.D.array[s*4+3]=R.third[i];
    /* (brief 115: the fingers on the levers; in an instant replay the bike shows the recorded controls: the fingers follow those) */
    { const kc=M.bk.kc[i], D=I.D.array; if(kc===R.fgK[i]){ D[s*4+1]=R.fg[i*2]; D[s*4+2]=R.fg[i*2+1]; } else { const w=kc>>9, f=(w>>4)&7, c=(w>>7)&7; D[s*4+1]=f?1-0.38*(f-1)/6:0; D[s*4+2]=c?1-0.38*(c-1)/6:0; } } }
  if(R.probe){ const pr=R.probe; if(R.skipN>0) pr.rep=(pr.rep||0)+1; if(R.skipN>0) pr.repF=pr.repF||0; pr.frames++; if(pr.thinN) pr.thinF++; if(pr.farN) pr.farF++; if(pr.thinN||pr.farN) pr.anyF++; pr.hist[Math.min(12,pr.bigN)]++; pr.thinN=0; pr.farN=0; pr.bigN=0; }
  H.A.needsUpdate=H.B.needsUpdate=H.C.needsUpdate=H.D.needsUpdate=true; L.A.needsUpdate=L.B.needsUpdate=L.C.needsUpdate=L.D.needsUpdate=true;
  const S=R.S; S.hiBody.geometry.instanceCount=nh; S.hiHelmet.geometry.instanceCount=nh; S.loBody.geometry.instanceCount=nl;
  if(S.hiShadow){ S.hiShadow.geometry.instanceCount=nh; S.hiShadow.visible=nh>0; }
  S.hiBody.visible=S.hiHelmet.visible=nh>0; S.loBody.visible=nl>0; R.stats.hi=nh; R.stats.lo=nl;
  handsCommit(R,nh,H);   /* (r3d-hand.js: the fingers into their texture, the levers as the bike shows them) */
  R.boneTex.needsUpdate=true;
}
export function setRed(R,list){ /* the red plate moved: redraw the atlas */ const A=atlas(list,R.aScale||1,R.wear); R.A.tex.image=A.canvas; R.A.tex.needsUpdate=true; }
