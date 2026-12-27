/* MOTOCROSS WAR 3D - THE TREES AS PICTURES (number 33): how a tree card is lit, cut and hazed, and the last pass over the planted wood.
   The pictures (tree-atlas.js, art/trees33-*.webp) were grown by a program and lit by one sun high in front and the sky; here they take the race's own light: the scene's sun and sky (its
   DirectionalLight and HemisphereLight, read every frame into four numbers, nothing made new), the sun's side of a crown is brighter than the other, a crown with the sun behind it is dark with
   light coming through its edge (never black), the alpha keeps the crown's size as the picture grows small, the far ones stand in the air (30 to 50 % from 150 m on, more where the day's fog is
   thicker). r3d-outdoor.js calls treeVary once after the planting and treeLook on the tree cards and on the far line of the woods. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {canvas,rngf} from "./r3d-util.js";
import {photo} from "./r3d-out-base.js";

/* ---------------- the planted wood: a second, seeded spread of height and width, and never one picture twice among the five nearest of a kind ---------------- */
const h01=(x,z,s)=>{ let h=Math.imul((x*73.13)|0,0x27d4eb2d)^Math.imul((z*91.71)|0,0x165667b1)^Math.imul(s,0x9e3779b1); h^=h>>>15; h=Math.imul(h,0x85ebca6b); h^=h>>>13; h=Math.imul(h,0xc2b2ae35); h^=h>>>16; return (h>>>0)/4294967296; };
export function* treeVary(T,A){ const n=T.length; if(!n) return;
  /* (the planting gives 0.7 to 1.2 of a kind's height: with this a wood runs from about 0.62 to 1.34, and every crown its own width) */
  for(const t of T){ const kh=t.b?0.94+0.12*h01(t.x,t.z,7):0.885+0.23*h01(t.x,t.z,7), kw=0.95+0.10*h01(t.x,t.z,13); t.h*=kh; t.w*=kh*kw; }
  const CS=20, grid=new Map(), key=(i,j)=>i*65536+j; for(let i=0;i<n;i++){ const t=T[i], k=key(Math.floor(t.x/CS),Math.floor(t.z/CS)); let a=grid.get(k); if(!a) grid.set(k,a=[]); a.push(i); }
  const D=new Float64Array(5), J=new Int32Array(5);
  for(let pass=0;pass<3;pass++){ let moved=0;
    for(let i=0;i<n;i++){ const t=T[i], K=t.K; if(!K||!K.v||K.v.length<2) continue; const gx=Math.floor(t.x/CS), gz=Math.floor(t.z/CS), f=K.v[0]; let m=0;
      for(let dj=-1;dj<=1;dj++) for(let di=-1;di<=1;di++){ const a=grid.get(key(gx+di,gz+dj)); if(!a) continue; for(const j of a){ if(j===i) continue; const o=T[j]; if(o.K!==K&&!(o.K&&o.K.v&&o.K.v[0]===f)) continue; const d=(o.x-t.x)*(o.x-t.x)+(o.z-t.z)*(o.z-t.z);
        if(m<5){ let q=m++; while(q>0&&D[q-1]>d){ D[q]=D[q-1]; J[q]=J[q-1]; q--; } D[q]=d; J[q]=j; } else if(d<D[4]){ let q=4; while(q>0&&D[q-1]>d){ D[q]=D[q-1]; J[q]=J[q-1]; q--; } D[q]=d; J[q]=j; } } }
      const me=t.vi*2+(t.m?1:0); let used=0; for(let q=0;q<m;q++){ const o=T[J[q]]; used|=1<<(o.vi*2+(o.m?1:0)); } if(!(used&(1<<me))) continue;
      const nv=Math.min(K.v.length,8), free=[]; for(let q=0;q<nv*2;q++) if(!(used&(1<<q))&&A[K.v[q>>1]]) free.push(q); if(!free.length) continue;
      const pick=free[(h01(t.x,t.z,31+pass)*free.length)|0], c0=t.c, c1=A[K.v[pick>>1]], s0=t.h/c0[5], s1=t.h/c1[5];
      t.w=c1[4]*s1*(t.w/(c0[4]*s0)); t.vi=pick>>1; t.m=(pick&1)===1; t.c=c1; moved++; }
    if(!moved) break; yield "trees:vary"; }
  /* (how deep in the wood a tree stands: its neighbours within 14 m; the floor of a wood is in the shade of its roof) */
  for(let i=0;i<n;i++){ const t=T[i]; if(t.b){ t.crowd=0; continue; } const gx=Math.floor(t.x/CS), gz=Math.floor(t.z/CS); let k=0;
    for(let dj=-1;dj<=1;dj++) for(let di=-1;di<=1;di++){ const a=grid.get(key(gx+di,gz+dj)); if(a) for(const j of a){ const o=T[j]; if(j!==i&&!o.b&&(o.x-t.x)*(o.x-t.x)+(o.z-t.z)*(o.z-t.z)<196) k++; } }
    t.crowd=Math.max(0,Math.min(1,k/3)); } }

/* ---------------- the light of a card ---------------- */
/* (vF: x = 1 when the sun is behind the lens (the face we see is the lit one), -1 when it stands behind the tree; y = how much this side of the card turns to the sun, against the side the picture was
   lit from (from the left, or the right when it is turned round); z = height on the card; w = metres to the lens) */
const VS_TREE=`uniform float uT; uniform vec3 uSd3; attribute vec4 aP; attribute vec4 aU; attribute vec3 aT; attribute float aV; varying vec2 vUv; varying vec3 vT; varying float vCut; varying vec4 vF; varying float vIn;
#include <common>
#include <fog_pars_vertex>
void main(){ vec2 n=cameraPosition.xz-aP.xz; float d=max(length(n),0.01); n/=d; float el=clamp((cameraPosition.y-aP.y-aP.w*0.5)/d,0.0,1.4); float w=abs(aU.z-aU.x)*aT.z;
  vec3 up=normalize(vec3(-n.x*0.62*el,1.0,-n.y*0.62*el)), p=vec3(aP.xyz)+(vec3(n.y,0.0,-n.x)*(position.x*w+position.y*aP.w*0.07*sin(aP.x*12.9898+aP.z*78.233)+position.y*position.y*aP.w*(0.010*sin(uT*0.9+aP.x*0.31+aP.z*0.17)+0.005*sin(uT*2.3+aP.x*1.7)))+up*(position.y*aP.w))*aV;
  vec2 sh=uSd3.xz/max(length(uSd3.xz),0.001); float mir=aU.z>aU.x?1.0:-1.0;
  vF=vec4(dot(n,sh),(dot(vec2(n.y,-n.x),sh)+0.54*mir)*position.x*2.0,position.y,d);
  vec4 mvPosition=viewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mvPosition;
  vUv=vec2(mix(aU.x,aU.z,position.x+0.5),mix(aU.w,aU.y,position.y)); float lv=floor(aT.y+0.5), hue=aT.y-lv; vIn=lv/8.0; vT=vec3(aT.x*1.04,aT.x,aT.x*0.94)*vec3(1.0+hue,1.0,1.0-hue); vCut=mix(0.42,0.36,smoothstep(30.0,220.0,d));
  #include <fog_vertex>
}`;
const VS_LINE=`uniform vec3 uSd3; attribute vec3 aT; attribute float aL; varying vec2 vUv; varying vec3 vT; varying float vCut; varying vec4 vF; varying float vIn;
#include <common>
#include <fog_pars_vertex>
void main(){ vec4 mvPosition=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mvPosition; vUv=uv; vT=aT; vCut=0.4;
  vec2 n=cameraPosition.xz-position.xz; float d=max(length(n),0.01); n/=d; vec2 sh=uSd3.xz/max(length(uSd3.xz),0.001); vF=vec4(dot(n,sh),0.0,1.0-uv.y,d); vIn=0.0;
  #include <fog_vertex>
}`;
/* (uSun, uSky: the scene's sun and sky as the picture's own light would have them; uRim: the light through the leaves at the edge of a crown with the sun behind it; uHz: the air: from x metres,
   y metres to two thirds, z at most; uTs: the sheet's size in texels (how small the picture is drawn here)) */
const FS_TREE=`uniform sampler2D map; uniform vec3 uSun; uniform vec3 uSky; uniform vec3 uRim; uniform vec4 uHz; uniform vec4 uQ; uniform vec2 uTs; uniform float uMs; varying vec2 vUv; varying vec3 vT; varying float vCut; varying vec4 vF; varying float vIn;
#include <common>
#include <fog_pars_fragment>
vec3 lin3(vec3 c){ c=min(c,vec3(1.0)); return c*(c*(c*0.305306011+0.682171111)+0.012522878); }
void main(){ vec4 t=texture2D(map,vUv); vec2 ts=vUv*uTs; float lod=max(0.0,0.5*log2(max(dot(dFdx(ts),dFdx(ts)),dot(dFdy(ts),dFdy(ts))))), a=min(1.0,t.a*(1.0+0.22*lod));   /* (the small pictures' alpha is an average: it would eat the crown) */
  if(uMs>0.5){ a=clamp((a-vCut)/max(fwidth(a),0.002)+0.5,0.0,1.0); if(a<0.03) discard; } else { if(a<vCut) discard; a=1.0; }
  vec3 c=lin3(t.rgb/max(t.a,0.02));
  /* (tb: the crown round this point: its thickness (the edge) and its average colour (the light the leaves pass on to each other inside the crown); leaf: green over red (the wood has no light through it);
     low: the floor of a wood, in the shade of its roof) */
  vec4 tb=texture2D(map,vUv,2.0); vec3 cb=lin3(tb.rgb/max(tb.a,0.02));
  float edge=(1.0-smoothstep(0.35,0.95,tb.a))*(1.0-smoothstep(0.8,2.2,lod))*(1.0-smoothstep(25.0,70.0,vF.w)), leaf=smoothstep(0.004,0.03,c.g-max(c.r,c.b*1.1)),
    back=smoothstep(0.25,-0.70,vF.x), lit=mix(1.0,mix(0.18,0.40,leaf),back)*clamp(1.0+0.20*vF.y,0.62,1.38), low=vIn*(1.0-smoothstep(0.12,0.62,vF.z));
  vec3 col=(c+cb*uQ.x*(1.0+back))*vT*(uSun*lit*(1.0-0.8*low)+uSky*uQ.y*(1.0-0.45*low))+uRim*vT*leaf*back*(0.25+0.75*edge)*(1.0-low)
    +cb*vT*dot(uSky,vec3(0.3,0.59,0.11))*uQ.z*(1.0-0.4*low);   /* (the sky's light that the leaves pass on into the crown's own shade: the film curve's deep blacks never swallow a crown) */
  gl_FragColor=vec4(col,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogF=1.0-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
    #else
      float fogF=smoothstep(fogNear,fogFar,vFogDepth);
    #endif
    gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,max(fogF*(1.0-0.5*low),uHz.z*(1.0-exp(-max(vFogDepth-uHz.x,0.0)/uHz.y))*(1.0-0.8*low)));
  #endif
}`;
/* the calibration: the bake's sun was 0.70 and its sky 0.58 of a white light; three.js lights a white surface with intensity / pi */
const KS=1/(1.28*Math.PI), KK=1/(1.28*Math.PI), RIM=new THREE.Vector3(0.037,0.125,0.035);
export function treeLook(me,o){ if(!me) return me; o=o||{}; const m=me.material, U=m.uniforms;
  Object.assign(U,{uSun:{value:new THREE.Vector3(1.1,1.05,0.95)},uSky:{value:new THREE.Vector3(0.35,0.38,0.42)},uRim:{value:new THREE.Vector3(0.3,0.4,0.06)},uSd3:{value:new THREE.Vector3(-0.6,0.5,0.4)},
    uTs:{value:new THREE.Vector2(o.tw||1024,o.th||1024)},uQ:{value:new THREE.Vector4(0.30,1.7,3.2,0)},uHz:{value:new THREE.Vector4(40,110,o.hz!=null?o.hz:0.48,0)}});
  m.vertexShader=o.line?VS_LINE:VS_TREE; m.fragmentShader=FS_TREE; m.needsUpdate=true;
  if(o.T&&me.geometry.attributes.aT){ const at=me.geometry.attributes.aT, v=at.array, T=o.T; for(let i=0;i<T.length&&i*3+1<v.length;i++) v[i*3+1]+=Math.round(8*Math.max(0,Math.min(1,T[i].crowd||0))); at.needsUpdate=true; }   /* (how deep in the wood: the whole eighths over the tint's own -0.3 to 0.3) */
  if(o.line&&m.uniforms.map.value&&m.uniforms.map.value.image){ const im=m.uniforms.map.value.image; U.uTs.value.set(im.width||1024,im.height||96); }
  const ob=me.onBeforeRender; let sc=null, sun=null, hemi=null;
  me.onBeforeRender=function(r,s,c,g,mt,gr){ ob.call(this,r,s,c,g,mt,gr); if(s&&s!==sc&&s.isScene){ let a=null, b=null; for(const x of s.children){ if(!a&&x.isDirectionalLight) a=x; if(!b&&x.isHemisphereLight) b=x; } if(a||b){ sc=s; sun=a; hemi=b; } }
    if(sun){ const k=sun.intensity*KS; U.uSun.value.set(sun.color.r*k,sun.color.g*k,sun.color.b*k); U.uSd3.value.subVectors(sun.position,sun.target.position).normalize(); U.uRim.value.copy(RIM).multiply(U.uSun.value); }
    if(hemi){ const k=hemi.intensity*KK; U.uSky.value.set((hemi.color.r*0.75+hemi.groundColor.r*0.25)*k,(hemi.color.g*0.75+hemi.groundColor.g*0.25)*k,(hemi.color.b*0.75+hemi.groundColor.b*0.25)*k); } };
  return me; }

/* ---------------- the far edge of the woods as one picture (in place of r3d-outdoor.js lineTex): three rows of the venue's own trees, the back ones taller (the hill behind) and darker (deeper
   in the wood), a top line that rises and falls in groups with gaps, never a comb of equal spikes; half the trees turned round; the wood's floor dark between the trunks ---------------- */
export function treeLine(V,file,A,lo,seed,KIND){ const W=lo?1024:2048, H=lo?96:192, cv=canvas(W,H), t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.NoColorSpace; t.flipY=false; t.premultiplyAlpha=true; t.wrapS=THREE.RepeatWrapping; t.wrapT=THREE.ClampToEdgeWrapping; t.name="treeline";
  photo(file,im=>{ const x=cv.getContext("2d"), R=rngf(seed), sp=V.t.length?V.t:[["maple",1,0,16]], tot=sp.reduce((s,q)=>s+q[1],0), mx=Math.max.apply(null,sp.map(s=>s[3])), TAU=Math.PI*2, ph=[R()*TAU,R()*TAU,R()*TAU,R()*TAU];
    const top=u=>0.80+0.11*Math.sin(u*TAU*2+ph[0])+0.08*Math.sin(u*TAU*5+ph[1])+0.06*Math.sin(u*TAU*9+ph[2]);   /* (whole waves over the picture's width: it repeats round the ring without a seam) */
    x.clearRect(0,0,W,H);
    for(let row=0;row<3;row++){ const n=[64,58,52][row];
      for(let i=0;i<n;i++){ let u=R()*tot, s=sp[0]; for(const q of sp){ if(u<q[1]){ s=q; break; } u-=q[1]; } const K=KIND[s[0]]||KIND.maple, c=A[K.v[(R()*K.v.length)|0]]; if(!c) continue;
        const px=(i+R()*0.9)/n, g=R(); if(g<0.07&&row<2) continue;   /* (a gap) */
        const h=H*(0.97-row*0.15)*(s[3]/mx)*top(px+row*0.17)*(0.72+0.30*R()), w=h*c[2]/c[3], m=R()<0.5;
        for(const ox of [0,-W,W]){ const X=px*W+ox; if(X<-w||X>W+w) continue; if(m){ x.save(); x.translate(X,0); x.scale(-1,1); x.drawImage(im,c[0],c[1],c[2],c[3],-w/2,H-h+H*0.035*row,w,h); x.restore(); } else x.drawImage(im,c[0],c[1],c[2],c[3],X-w/2,H-h+H*0.035*row,w,h); } }
      if(row<2){ x.globalCompositeOperation="source-atop"; x.fillStyle="rgba(10,16,14,"+(0.40-row*0.15)+")"; x.fillRect(0,0,W,H); x.globalCompositeOperation="source-over"; } }
    x.globalCompositeOperation="destination-over"; const gr=x.createLinearGradient(0,H*0.62,0,H); gr.addColorStop(0,"rgba(20,27,18,0)"); gr.addColorStop(0.3,"rgba(20,27,18,1)"); gr.addColorStop(1,"rgba(16,21,14,1)"); x.fillStyle=gr; x.fillRect(0,H*0.62,W,H*0.38); x.globalCompositeOperation="source-over"; t.needsUpdate=true; });
  return t; }

