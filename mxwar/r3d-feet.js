/* MOTOCROSS WAR 3D - THE SHADOWS OF THE PEOPLE (light and shadow team). The spectators beside an outdoor track are cards that stand on the land; with a low sun a card with no shadow looks pasted in.
   One instanced mesh, one draw call, two triangles a person: under each pair of feet a soft dark patch (60 % in the middle, a hand wider than the person) and, away from the sun, the cast shadow of a body
   (about 50 % dark, as long as the sun makes it, fading out at the head). Drawn as a multiplication after the ground and before everything that stands on it, so it never lies over a person.
   The places come from the world's people list (world.ctx.feet: [x, y, z, look, sprite, ..., scale]); nothing is allocated per picture; the sun's direction is a uniform.
   createFeet(scene) -> {sync(world), lamp(SUN, strength), show(on), dispose()} */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
const MAXN=6000;
export function createFeet(scene){
  let mesh=null, cur=null, g=null;
  const U={uL:{value:new THREE.Vector2(0,0)},uA:{value:new THREE.Vector2(0.60,0.50)},uTint:{value:new THREE.Vector3(1,0.97,0.92)}};
  function build(P){
    const n=Math.min(MAXN,P.length), a=new Float32Array(n*4);
    for(let i=0;i<n;i++){ const p=P[i]; a[i*4]=p[0]; a[i*4+1]=p[1]; a[i*4+2]=p[2]; a[i*4+3]=1.75*(p[6]||1); }
    g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,-1,0, 1,1,0, -1,1,0],3));
    g.setAttribute("iP",new THREE.InstancedBufferAttribute(a,4)); g.instanceCount=n; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);
    const m=new THREE.ShaderMaterial({uniforms:U,side:THREE.DoubleSide,depthWrite:false,transparent:false,toneMapped:false,fog:false,
      blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
      vertexShader:`attribute vec4 iP; uniform vec2 uL; varying vec2 vQ; varying float vLen;
void main(){ float len=length(uL)*iP.w; vec2 d=len>1e-4?uL/length(uL):vec2(1.0,0.0), t=vec2(-d.y,d.x); float u0=-0.5, u1=len+0.5; float u=mix(u0,u1,position.x*0.5+0.5), v=position.y*0.5;
  vQ=vec2(u,v); vLen=len; vec3 w=vec3(iP.x+d.x*u+t.x*v, iP.y+0.05, iP.z+d.y*u+t.y*v); vec4 mv=viewMatrix*vec4(w,1.0); float dd=length(mv.xyz); mv.xyz*=1.0-min(0.7/dd,0.2); gl_Position=projectionMatrix*mv; }`,
      fragmentShader:`uniform vec2 uA; uniform vec3 uTint; varying vec2 vQ; varying float vLen;
void main(){ float c=uA.x*(1.0-smoothstep(0.10,0.36,length(vQ*vec2(1.0,1.15))));
  float body=smoothstep(-0.15,0.2,vQ.x)*(1.0-smoothstep(vLen*0.55,vLen+0.35,vQ.x)); float wd=mix(0.20,0.11,clamp(vQ.x/max(vLen,0.1),0.0,1.0)); float cs=uA.y*body*(1.0-smoothstep(wd*0.55,wd+0.08,abs(vQ.y)));
  float a=max(c,cs); if(a<0.01) discard; gl_FragColor=vec4(vec3(1.0)-a*uTint,1.0); }`});
    mesh=new THREE.Mesh(g,m); mesh.frustumCulled=false; mesh.renderOrder=0.52; mesh.name="mx-feet"; mesh.matrixAutoUpdate=false; scene.add(mesh);
  }
  const F={
    sync(world){ const P=world&&world.ctx&&world.ctx.feet; if(P===cur) return; cur=P||null; if(mesh){ scene.remove(mesh); g.dispose(); mesh.material.dispose(); mesh=null; g=null; } if(P&&P.length) build(P); },
    /* the sun's direction (toward the sun, unit) and how strong its shadow is: the slide of the head's shadow per metre of height is the horizontal part over the height */
    lamp(SUN,k){ const y=Math.max(0.18,SUN.y); U.uL.value.set(-SUN.x/y,-SUN.z/y); U.uA.value.set(0.60,0.50*(k==null?1:k)); },
    show(on){ if(mesh) mesh.visible=!!on; },
    get mesh(){ return mesh; },
    dispose(){ if(mesh){ scene.remove(mesh); g.dispose(); mesh.material.dispose(); mesh=null; } cur=null; }
  };
  return F;
}
