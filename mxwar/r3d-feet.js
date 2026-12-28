/* MOTOCROSS WAR 3D - THE SHADOWS OF THE PEOPLE (light and shadow team). The spectators beside an outdoor track are cards that stand on the land; with a low sun a card with no shadow looks pasted in.
   One instanced mesh, one draw call, two triangles a person: under each pair of feet a soft dark patch (60 % in the middle, a hand wider than the person) and, away from the sun, the cast shadow of a body
   (about 50 % dark, as long as the sun makes it, fading out at the head). Drawn as a multiplication after the ground and before everything that stands on it, so it never lies over a person.
   The places come from the world's people list (world.ctx.feet: [x, y, z, look, sprite, ..., scale]); nothing is allocated per picture; the sun's direction is a uniform.
   createFeet(scene) -> {sync(world), lamp(SUN, strength), show(on), dispose()} */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS, GL=typeof window!=="undefined"?window:globalThis;
const MAXN=12000;
export function createFeet(scene){
  let mesh=null, cur=null, g=null, all=null, ia=null, nAll=0, nMen=0, PV=null, VP=null, VS=null;   /* (the join, the eight pictures: VP / VS = who and which fence pieces r3d-outdoor.js cull() has taken out of the lens's way: their shadows lay on the paths with nobody over them, rows of black strokes) */
  const U={uL:{value:new THREE.Vector2(0,0)},uA:{value:new THREE.Vector2(0.60,0.50)},uTint:{value:new THREE.Vector3(1,0.97,0.92)}};
  function build(P,PS){
    const Q=(PS&&PS.posts)||[], np=Math.min(Q.length/4|0,MAXN>>1), n=Math.min(MAXN-np,P.length)+np; all=new Float32Array(n*4); nAll=n; const a=new Float32Array(n*4), mp=n-np; nMen=mp; PV=(PS&&PS.postV)||null;
    for(let i=0;i<mp;i++){ const p=P[i]; all[i*4]=p[0]; all[i*4+1]=p[1]; all[i*4+2]=p[2]; all[i*4+3]=1.75*(p[6]||1); }
    for(let i=0;i<np;i++){ const o=(mp+i)*4; all[o]=Q[i*4]; all[o+1]=Q[i*4+1]; all[o+2]=Q[i*4+2]; all[o+3]=-Q[i*4+3]; }   /* (a post: its height with a minus sign: a small patch and a thin shadow) */
    g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3));   /* (one big triangle over the square: one triangle a person) */
    ia=new THREE.InstancedBufferAttribute(a,4); ia.setUsage(THREE.DynamicDrawUsage); g.setAttribute("iP",ia); g.instanceCount=0; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);
    const m=new THREE.ShaderMaterial({uniforms:U,side:THREE.DoubleSide,depthWrite:false,transparent:false,toneMapped:false,fog:false,
      blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
      vertexShader:`attribute vec4 iP; uniform vec2 uL; varying vec2 vQ; varying float vLen; varying float vPost;
void main(){ vPost=iP.w<0.0?1.0:0.0; float len=length(uL)*abs(iP.w); vec2 d=len>1e-4?uL/length(uL):vec2(1.0,0.0), t=vec2(-d.y,d.x); float u0=-0.5, u1=len+0.5; float u=mix(u0,u1,position.x*0.5+0.5), v=position.y*0.5;   /* (the triangle's corner at 3 reaches past the quad: the card's shape is cut by the fragment shader) */
  vQ=vec2(u,v); vLen=len; vec3 w=vec3(iP.x+d.x*u+t.x*v, iP.y+0.05, iP.z+d.y*u+t.y*v); vec4 mv=viewMatrix*vec4(w,1.0); float dd=length(mv.xyz); mv.xyz*=1.0-min(0.7/dd,0.2); gl_Position=projectionMatrix*mv; }`,
      fragmentShader:`uniform vec2 uA; uniform vec3 uTint; varying vec2 vQ; varying float vLen; varying float vPost;
void main(){ float rp=mix(1.0,0.62,vPost); float c=uA.x*(1.0-vPost*0.05)*(1.0-smoothstep(0.10*rp,0.36*rp,length(vQ*vec2(1.0,1.15))));
  float body=smoothstep(-0.15,0.2,vQ.x)*(1.0-smoothstep(vLen*0.55,vLen+0.35,vQ.x)); float wd=mix(0.20,0.11,clamp(vQ.x/max(vLen,0.1),0.0,1.0)); wd=mix(wd,0.035,vPost); float cs=uA.y*body*(1.0-smoothstep(wd*0.55,wd+0.04+0.04*(1.0-vPost),abs(vQ.y)));
  float a=max(c,cs); if(a<0.01) discard; gl_FragColor=vec4(vec3(1.0)-a*uTint,1.0); }`});
    mesh=new THREE.Mesh(g,m); mesh.frustumCulled=false; mesh.renderOrder=0.52; mesh.name="mx-feet"; mesh.matrixAutoUpdate=false; scene.add(mesh);
  }
  const F={
    sync(world){ const P=world&&world.ctx&&world.ctx.feet; VP=P&&world.ctx.feetV||null; VS=P&&world.ctx.feetSoupV||null; if(P===cur) return; cur=P||null; if(mesh){ scene.remove(mesh); g.dispose(); mesh.material.dispose(); mesh=null; g=null; } if(P&&P.length) build(P,world.ctx.feetPosts); },
    /* the sun's direction (toward the sun, unit) and how strong its shadow is: the slide of the head's shadow per metre of height is the horizontal part over the height */
    lamp(SUN,k){ const y=Math.max(0.18,SUN.y); U.uL.value.set(-SUN.x/y,-SUN.z/y); U.uA.value.set(0.60,0.50*(k==null?1:k)); },
    show(on){ if(mesh) mesh.visible=!!on; },
    /* every picture: only the people in front of the lens and within 110 m are handed to the card (their shadows are what the eye sees); nothing is allocated */
    update(cam){ if(!mesh||!mesh.visible) return; const cp=cam.position, e=cam.matrixWorld.elements, fx=-e[8], fy=-e[9], fz=-e[10], A=ia.array; let c=0;
      const CU=GL.MXWar&&GL.MXWar.FolkCut, cut2=CU&&performance.now()-CU.t<600?CU.d*CU.d:0;   /* (the folk leave out who is too near the lens: his shadow goes with him) */
      for(let i=0;i<nAll;i++){ const o=i*4, x=all[o]-cp.x, y=all[o+1]-cp.y, z=all[o+2]-cp.z, d2=x*x+y*y+z*z; if(d2>12100||x*fx+y*fy+z*fz<-4||all[o+3]>0&&x*x+z*z<cut2) continue; if(i<nMen){ if(VP&&VP[i]===0) continue; } else if(VS&&PV){ const pv=PV[i-nMen]; if(pv!==undefined&&VS.array[pv]===0) continue; } A[c*4]=all[o]; A[c*4+1]=all[o+1]; A[c*4+2]=all[o+2]; A[c*4+3]=all[o+3]; c++; }
      g.instanceCount=c; if(c){ ia.clearUpdateRanges(); ia.addUpdateRange(0,c*4); ia.needsUpdate=true; } mesh.visible=c>0; },
    get mesh(){ return mesh; },
    dispose(){ if(mesh){ scene.remove(mesh); g.dispose(); mesh.material.dispose(); mesh=null; } cur=null; }
  };
  return F;
}
