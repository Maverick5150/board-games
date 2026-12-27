/* MOTOCROSS WAR 3D - THE OPENING SHOW OF A STADIUM NIGHT (the owner, 2026-12-27: "the opening show with lamps out and flames, riders introduced one by one"): the lights of the house go down for a moment and flame jets fire
   beside the gate; r3d-pregate.js asks for it in the minutes before the gate drops (a shot of its own). Four jets, three flame cards and a glow each: ONE instanced draw call and about 40 triangles, drawn only while the
   show is on; the flame is made in the fragment shader (no texture, no file, no light); the house lights are the renderer's exposure (put back exactly when the show ends). Nothing is allocated per frame. No sound.
   createPyro(THREE, view) -> {set(gate, half, k, dim), end()}: gate = the view's gate {x, y, z, th}, half = half the width of the row of bikes (m), k = 0..1 how high the flames stand, dim = 0..1 how dark the house is. */
const NJ=4, NC=3;
export function createPyro(THREE,view){
  let M=null, base=null, dimmed=false;
  function build(){
    const n=NJ*(NC+1), g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-1,0,0, 1,0,0, 1,1,0, -1,1,0]),3)); g.setIndex([0,1,2,0,2,3]);
    const A=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4), B=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4); g.setAttribute("aA",A); g.setAttribute("aB",B); g.instanceCount=n; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e5);
    const U={uT:{value:0},uK:{value:0}};
    const m=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
      vertexShader:"attribute vec4 aA; attribute vec4 aB; uniform float uT; uniform float uK; varying vec3 vU; varying float vG; float h1(float n){ return fract(sin(n)*43758.5453); }\n"+
      "void main(){ float glow=step(2.5,aB.w); vec3 R=normalize(vec3(viewMatrix[0][0],0.0,viewMatrix[2][0])); float H=aB.y*uK*(1.0+0.07*sin(uT*17.0+aB.z*9.0)), W=aB.x*(0.55+0.45*uK);\n"+
      "  vec3 p=aA.xyz; vU=vec3(position.xy,aB.z); vG=glow;\n"+
      "  if(glow>0.5){ p+=R*(position.x*W*2.6)+vec3(0.0,(position.y-0.2)*W*2.6+H*0.35,0.0); }\n"+
      "  else { float sway=sin(uT*11.0+aB.z*13.0+position.y*3.0)*0.12*W*position.y; p+=R*(position.x*W+sway)+vec3(0.0,position.y*H,0.0); }\n"+
      "  if(uK<0.01) p=vec3(0.0,-900.0,0.0); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }",
      fragmentShader:"uniform float uT; uniform float uK; varying vec3 vU; varying float vG;\n"+
      "float n2(vec2 p){ return 0.5+0.5*sin(p.x*3.1+sin(p.y*2.3+uT*3.0))*sin(p.y*4.7-p.x*1.9+uT*2.0); }\n"+
      "void main(){ if(vG>0.5){ float r=length(vU.xy*vec2(1.0,1.0)-vec2(0.0,0.2)*0.0); float a=smoothstep(1.0,0.0,length(vec2(vU.x,vU.y*2.0-0.4)))*0.7*uK*(0.85+0.15*sin(uT*23.0+vU.z*5.0)); gl_FragColor=vec4(vec3(1.0,0.42,0.10),a); return; }\n"+
      "  float x=vU.x, y=vU.y, s=vU.z, t=uT; float w1=n2(vec2(x*2.0+s*7.0,y*2.2-t*2.4*(1.0+0.3*s))), w2=n2(vec2(x*4.5+s*3.0,y*5.0-t*4.2)); float xw=x+(w1-0.5)*0.6*y+(w2-0.5)*0.24*y; float wid=mix(0.64,0.10,smoothstep(0.12,1.0,y))*(0.8+0.5*w1);\n"+
      "  float d=1.0-abs(xw)/max(wid,0.02); d-=smoothstep(0.62,1.0,y)*0.9; d-=(w2-0.45)*0.55*y; d*=smoothstep(0.0,0.09,y); float f=smoothstep(0.0,0.30,d); float core=smoothstep(0.45,0.95,d+0.30*(1.0-y*1.3));\n"+
      "  vec3 col=mix(vec3(0.745,0.127,0.012),vec3(0.92,0.33,0.04),smoothstep(0.0,0.55,d)); col=mix(col,vec3(1.0,0.644,0.195),core*0.9); float a=f*0.95*smoothstep(0.0,0.07,y);\n"+
"  gl_FragColor=vec4(col,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}"});
    const me=new THREE.Mesh(g,m); me.name="mx-pyro"; me.frustumCulled=false; me.renderOrder=9; me.visible=false; view.scene.add(me);
    return {mesh:me,A:A,B:B,U:U,n:n}; }
  function place(g,half){ const fx=Math.cos(g.th), fz=Math.sin(g.th), rx=-fz, rz=fx; let i=0;
    for(let j=0;j<NJ;j++){ const side=j<2?-1:1, out=5.5+(j%2)*8, fwd=5+(j%2)*3, x=g.x+fx*fwd+rx*side*out, z=g.z+fz*fwd+rz*side*out, y=g.y-0.15;
      for(let c=0;c<NC;c++){ M.A.setXYZW(i,x+(c-1)*0.25,y,z+(c-1)*0.25,0); M.B.setXYZW(i,1.5-0.28*c,6.2+1.2*(c===1?1:0)+(j%2)*1.0,j*1.7+c*3.1,0); i++; }
      M.A.setXYZW(i,x,y,z,0); M.B.setXYZW(i,1.0,6.2,j*1.7,3); i++; }
    M.A.needsUpdate=true; M.B.needsUpdate=true; M.px=g.x; M.pz=g.z; M.ph=half; }
  return {
    set(g,half,k,dim){ const r=view.renderer;
      if(k>0.001){ if(!M) M=build(); if(M.px!==g.x||M.pz!==g.z||M.ph!==half) place(g,half); M.U.uK.value=k; M.U.uT.value=(typeof performance!=="undefined"?performance.now():Date.now())/1000%600; M.mesh.visible=true; }
      else if(M&&M.mesh.visible){ M.mesh.visible=false; M.U.uK.value=0; }
      if(r){ if(dim>0.001){ if(!dimmed){ base=r.toneMappingExposure; dimmed=true; } r.toneMappingExposure=base*(1-0.66*Math.min(1,dim)); } else if(dimmed){ r.toneMappingExposure=base; dimmed=false; } } },
    end(){ if(M&&M.mesh.visible){ M.mesh.visible=false; M.U.uK.value=0; } const r=view.renderer; if(dimmed&&r){ r.toneMappingExposure=base; } dimmed=false; }
  };
}
