/* MOTOCROSS WAR 3D - THE LUMPS ON THE GROUND (owner: dirt). A few thousand small clods and stones that lie on the dirt beside and on the course, so that the ground has an outline against the light from a low camera.
   One instanced mesh for the whole lap (one draw call, 12 triangles a lump). The lumps are not spread over the whole lap (that would be 100k of them): a pool of them follows the lens - the lap is cut in
   bands of 0.8 m, every band always has the same lumps (seeded by its number), and the bands within reach of the lens are laid into the pool, a few every frame as the lens moves along the lap; the lumps
   shrink away over the last quarter of the reach. The lens position is read in onBeforeRender (no change anywhere else); nothing is allocated per frame. Each lump sits on the dirt as drawn (Course.ground, wrapped:
   the relief), carries the night's wear like the clods do (aRutI, aThr) and is drawn by the clods' material. */
import * as THREE from "../ui/vendor/three-0.160.0.module.min.js";
export function pebbleGeo(){
  /* (number 31) a broken round lump: 8 corners (12 triangles), every corner at its own radius, the whole squashed and half the normal the radius: no pyramid, no flat tile */
  const g=new THREE.BoxGeometry(1,1,1).toNonIndexed(), P=g.attributes.position, N=new Float32Array(P.count*3), seen=new Map();
  for(let i=0;i<P.count;i++){ const x0=P.getX(i), y0=P.getY(i), z0=P.getZ(i), key=x0.toFixed(2)+y0.toFixed(2)+z0.toFixed(2), l0=Math.hypot(x0,y0,z0)||1; let k=seen.get(key); if(k==null){ const h=Math.sin(i*12.9898+key.length*78.233+x0*31.7-z0*17.3)*43758.5453; k=0.72+0.5*(h-Math.floor(h)); seen.set(key,k); }
    P.setXYZ(i,x0/l0*k,y0/l0*k*0.86,z0/l0*k); }
  g.computeVertexNormals(); const F=g.attributes.normal;
  for(let i=0;i<P.count;i++){ const x=P.getX(i), y=P.getY(i)*1.4, z=P.getZ(i), l=Math.hypot(x,y,z)||1, nx=F.getX(i)*0.5+x/l*0.5, ny=F.getY(i)*0.5+y/l*0.5, nz=F.getZ(i)*0.5+z/l*0.5, nl=Math.hypot(nx,ny,nz)||1; N[i*3]=nx/nl; N[i*3+1]=ny/nl; N[i*3+2]=nz/nl; }
  g.setAttribute("normal",new THREE.BufferAttribute(N,3)); return g;
}
/* o: {C, Co (Course), R (relief), look, pool, reach, per (lumps a band), mat (the clods' material), lite, base (linear soil colours)} -> the InstancedMesh (add it to the world's root) */
export function pebbleField(o){
  const {C,Co,R,pool,reach,mat}=o, per=Math.max(4,Math.round(o.per*0.67)), bl=0.8, nbands=Math.max(8,Math.floor(2*reach/bl)), nbAll=Math.max(1,Math.floor(C.L/bl)), geo=pebbleGeo(), G=new THREE.BufferGeometry();
  for(const k in geo.attributes) G.setAttribute(k,geo.attributes[k]); if(geo.index) G.setIndex(geo.index);
  const n=nbands*per, rutI=new Float32Array(n), thr=new Float32Array(n);
  const aR=new THREE.InstancedBufferAttribute(rutI,1), aT=new THREE.InstancedBufferAttribute(thr,1); G.setAttribute("aRutI",aR); G.setAttribute("aThr",aT);
  const m=new THREE.InstancedMesh(G,mat,n), M=new THREE.Matrix4(), Q=new THREE.Quaternion(), E=new THREE.Euler(), V=new THREE.Vector3(), Sc=new THREE.Vector3(), cl=new THREE.Color(), fr={}, held=new Int32Array(nbands).fill(-1);
  m.frustumCulled=false; m.castShadow=false; m.receiveShadow=true; m.count=n;
  const zero=new THREE.Matrix4().makeScale(0,0,0); for(let i=0;i<n;i++){ m.setMatrixAt(i,zero); cl.setRGB(0,0,0); m.setColorAt(i,cl); }
  const lite=o.lite, base=o.base, hash=(a,b)=>{ let h=Math.imul(a*374761393+b*668265263+1013904223,1274126177); h^=h>>>13; h=Math.imul(h,1597334677); return ((h^(h>>>16))>>>0)/4294967296; };
  const fill=(slot,b)=>{ const s0=b*bl, k0=slot*per; held[slot]=b;
    for(let k=0;k<per;k++){ const i=k0+k, r1=hash(b,k*5+1), r2=hash(b,k*5+2), r3=hash(b,k*5+3), r4=hash(b,k*5+4), r5=hash(b,k*5+5), s=s0+r1*bl, f=Co.frame(C,s,fr), hw=f.hw;
      /* where: most of them at the edges and on the lips, some anywhere, a few where the roost lands */
      const zone=r2, lat=zone<0.52?(r3<0.5?-1:1)*(hw*(0.62+0.5*r4)):zone<0.8?(r3*2-1)*hw:(r3*2-1)*Math.min(hw,1.6)+R.lineAt(s)*0.5;
      const latc=Math.max(-R.LATR+0.001,Math.min(R.LATR-0.001,lat)), lo=R.at(R.loose,s,latc)/255, tr=R.at(R.traf,s,latc)/255, p=Math.min(1,0.12+1.1*lo*lo)*(1-0.8*tr);
      if(r5>p){ m.setMatrixAt(i,zero); rutI[i]=0; thr[i]=-9; continue; }
      const big=hash(b,k*5+6)<0.05, sz=big?0.022+0.012*r4:0.009+0.017*r4*r4*(0.6+0.8*r3), nx=-Math.sin(f.th), nz=Math.cos(f.th), y=Co.ground(C,s,lat)+sz*0.04;   /* (at most 6 cm across, half sunk) */
      E.set((r4-0.5)*0.9,r1*6.283,(r5-0.5)*0.9); Q.setFromEuler(E); V.set(f.x+nx*lat,y,f.z+nz*lat); const e=0.8+0.5*r2; Sc.set(sz*e,sz,sz*(1.6-e*0.6)); M.compose(V,Q,Sc); m.setMatrixAt(i,M);
      const t=0.52+0.46*r3, w=r4*r4;   /* (damp inside: darker than the top of the ground, a few dry pale ones) */ cl.setRGB((lite[0]*w+base[0]*(1-w))*t,(lite[1]*w+base[1]*(1-w))*t,(lite[2]*w+base[2]*(1-w))*t); m.setColorAt(i,cl);
      rutI[i]=R.wearAt(s,lat); thr[i]=((i*0.6180339+0.13)%1)*1.15-0.2; } };
  let cur=-1, last=-1, nearI=0, work=[];
  const N=C.N, ds=C.ds, X=C.x, Z=C.z;
  const nearest=(x,z)=>{ let bi=-1, bd=1e18; const win=Math.min(N,70); for(let q=-win;q<=win;q++){ const i=((nearI+q)%N+N)%N, dx=X[i]-x, dz=Z[i]-z, d=dx*dx+dz*dz; if(d<bd){ bd=d; bi=i; } }
    if(bd>900){ for(let i=0;i<N;i+=2){ const dx=X[i]-x, dz=Z[i]-z, d=dx*dx+dz*dz; if(d<bd){ bd=d; bi=i; } } } nearI=bi; return bi*ds; };
  /* the lens: which bands the pool should hold; a few are laid every frame */
  m.onBeforeRender=function(renderer,scene,camera){
    const cp=camera.position, s=nearest(cp.x,cp.z), b=Math.floor(s/bl); if(b!==cur){ cur=b; work.length=0; const need=new Set(); for(let q=-(nbands>>1);q<(nbands>>1);q++) need.add(((b+q)%nbAll+nbAll)%nbAll);
      const have=new Set(); for(let i=0;i<nbands;i++) if(need.has(held[i])) have.add(held[i]); const free=[]; for(let i=0;i<nbands;i++) if(!need.has(held[i])) free.push(i);
      need.forEach(bb=>{ if(!have.has(bb)&&free.length) work.push([free.pop(),bb]); }); }
    let nw=0; while(work.length&&nw<5){ const w=work.pop(); fill(w[0],w[1]); nw++; }
    if(nw){ m.instanceMatrix.needsUpdate=true; if(m.instanceColor) m.instanceColor.needsUpdate=true; aR.needsUpdate=true; aT.needsUpdate=true; }
  };
  m.userData.mxPebbles=n; return m;
}
