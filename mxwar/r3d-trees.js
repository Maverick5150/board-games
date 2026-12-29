/* MOTOCROSS WAR 3D - THE TREES AS PICTURES (number 33): how a tree card is lit, cut and hazed, and the last pass over the planted wood.
   The pictures (tree-atlas.js, art/trees35-*.webp) were grown by a program and lit by one sun high in front and the sky; here they take the race's own light: the scene's sun and sky (its
   DirectionalLight and HemisphereLight, read every frame into four numbers, nothing made new), the sun's side of a crown is brighter than the other, a crown with the sun behind it is dark with
   light coming through its edge (never black), the alpha keeps the crown's size as the picture grows small, the far ones stand in the air (30 to 50 % from 150 m on, more where the day's fog is
   thicker). r3d-outdoor.js calls treeVary once after the planting and treeLook on the tree cards and on the far line of the woods. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {canvas,rngf} from "./r3d-util.js";
import {photo} from "./r3d-out-base.js";

/* ---------------- the planted wood: a second, seeded spread of height and width, and never one picture twice among the five nearest of a kind ---------------- */
const h01=(x,z,s)=>{ let h=Math.imul((x*73.13)|0,0x27d4eb2d)^Math.imul((z*91.71)|0,0x165667b1)^Math.imul(s,0x9e3779b1); h^=h>>>15; h=Math.imul(h,0x85ebca6b); h^=h>>>13; h=Math.imul(h,0xc2b2ae35); h^=h>>>16; return (h>>>0)/4294967296; };
const BUSHK={chaparral:1,sage:1,"willow-shrub":0.62,palmetto:0.55}, EDGE={"oak-3":1,"oak-4":1,"maple-3":1,"maple-4":1,"cottonwood-4":1};   /* (EDGE: the pictures of trees that grew at a wood's edge, in the light: crowns down to the ground) */
const near=(T,grid,key,CS,x,z,r,skip)=>{ const gx=Math.floor(x/CS), gz=Math.floor(z/CS), r2=r*r; let k=0; for(let dj=-1;dj<=1;dj++) for(let di=-1;di<=1;di++){ const a=grid.get(key(gx+di,gz+dj)); if(a) for(const j of a){ const o=T[j]; if(j!==skip&&!o.b&&(o.x-x)*(o.x-x)+(o.z-z)*(o.z-z)<r2) k++; } } return k; };
/* o (from r3d-outdoor.js): L (the land: height hf, distance to the track df), C (the course: the riders' way out), KIND, V (the venue's row: its bushes), res (the reserved rounds: pits, parking), lane */
export function* treeVary(T,A,o){ o=o||{};
  /* (the planting gives 0.7 to 1.2 of a kind's height: with this a wood runs from about 0.62 to 1.34, and every crown its own width; among the firs and pines one in six is young (0.42 to 0.68)
     and one in ten an old giant (1.18 to 1.4): a fir wood's top is never a comb) */
  for(const t of T){ const u=h01(t.x,t.z,7), kh=t.b?0.94+0.12*u:t.con?(u<0.16?0.42+1.6*u:u>0.9?1.24+2.2*(u-0.9):0.74+0.5*(u-0.16)/0.74):(u<0.08?1.22+2.5*u:0.74+0.5*(u-0.08)/0.92), kw=0.95+0.10*h01(t.x,t.z,13); t.h*=kh; t.w*=kh*kw; if(!t.b&&!t.con){ const g=0.84+0.32*h01(t.x,t.z,19), hu=0.07*(h01(t.x,t.z,23)-0.5); t.t=[t.t[0]*g*(1+hu),t.t[1]*g,t.t[2]*g*(1-hu)]; } }   /* (a wood of broadleaf trees: some a third lower, one in twelve standing out over the rest; each its own shade of green) */
  const CS=20, key=(i,j)=>i*65536+j; let grid=new Map(); const build=()=>{ grid=new Map(); for(let i=0;i<T.length;i++){ const t=T[i], k=key(Math.floor(t.x/CS),Math.floor(t.z/CS)); let a=grid.get(k); if(!a) grid.set(k,a=[]); a.push(i); } }; build();
  /* the edge of a wood is not a row of trees: in front of a tree that stands at the edge (nothing between it and the track) a young one of its kind and a bush; paid for by the trees deep inside a wood
     far from the track, that no lens sees (one in three of those with four neighbours within 14 m) */
  const L=o.L, KD=o.KIND; if(L&&L.df&&KD){ const add=[], df=L.df, C=o.C, res=o.res||[], lane=o.lane, bl=((o.V&&o.V.u)||[]).filter(b=>b&&KD[b[0]]&&BUSHK[b[0]]), drop=new Uint8Array(T.length); let nd=0;
    const ok=(x,z)=>{ if(df(x,z)<6) return false; if(C&&C.exit&&(C.exit.near(x,z)<5||C.exit.yard&&C.exit.yard(x,z))) return false; if(lane&&lane.near(x,z)<56) return false; for(const r of res) if((x-r.x)*(x-r.x)+(z-r.z)*(z-r.z)<r.r*r.r) return false; return true; };
    for(let i=0;i<T.length;i++){ const t=T[i]; if(t.b||t.h<6) continue; const d=df(t.x,t.z); if(d>160&&near(T,grid,key,CS,t.x,t.z,14,i)>=4&&h01(t.x,t.z,41)<0.34){ drop[i]=1; nd++; continue; } if(d<7||d>190) continue;
      let gx=df(t.x+2,t.z)-df(t.x-2,t.z), gz=df(t.x,t.z+2)-df(t.x,t.z-2); const gl=Math.hypot(gx,gz); if(gl<1e-3) continue; gx/=-gl; gz/=-gl;   /* (toward the track) */
      if(near(T,grid,key,CS,t.x+gx*7,t.z+gz*7,5.5,i)>0) continue;   /* (another tree stands in front: not the edge) */
      t.edge=1; if(t.K&&t.K.v&&!EDGE[t.K.v[t.vi]]){ const ev=[]; t.K.v.forEach((nm,q)=>{ if(EDGE[nm]&&A[nm]) ev.push(q); }); if(ev.length){ const q=ev[(h01(t.x,t.z,45)*ev.length)|0], c1=A[t.K.v[q]], c0=t.c; t.w=c1[4]*(t.h/c1[5])*(t.w/(c0[4]*(t.h/c0[5]))); t.vi=q; t.c=c1; } }
      const u=h01(t.x,t.z,43), v=h01(t.x,t.z,47), side=(v-0.5)*6;
      if(u<0.8){ const r=2.5+2.5*u, x=t.x+gx*r-gz*side, z=t.z+gz*r+gx*side; if(ok(x,z)){ const h=t.h*(0.28+0.26*v), c=t.c; add.push({x,z,y:L.hf(x,z)-Math.min(0.35,h*0.03),c,w:t.w*(h/t.h)*(0.85+0.3*u),h,t:[t.t[0]*0.92,t.t[1]*0.92,t.t[2]*0.92],m:!t.m,K:t.K,vi:t.vi,con:t.con,b:0,far:t.far,young:1}); } }
      if(v<0.55){ const bk=bl.length?bl[(u*bl.length)|0][0]:"willow-shrub", K=KD[bk]; if(K&&K.v&&A[K.v[0]]){ const r=4+4*v, x=t.x+gx*r+gz*side*0.7, z=t.z+gz*r-gx*side*0.7; if(ok(x,z)){ const vi=((u*7)|0)%K.v.length, c=A[K.v[vi]]; if(c){ const h=A[K.v[0]][5]*(BUSHK[bk]||1)*(0.75+0.5*u), s=h/c[5];
        add.push({x,z,y:L.hf(x,z)-Math.min(0.35,h*0.03),c,w:c[4]*s*(0.8+0.4*v),h,t:(K.t||[1,1,1]).slice(),m:v<0.27,K,vi,con:0,b:1,far:false}); } } } } }
    const room=nd; let n2=0; if(add.length>room){ add.sort((p,q)=>h01(p.x,p.z,53)-h01(q.x,q.z,53)); add.length=room; }   /* (never more cards than before; those kept spread over every edge) */
    for(let i=0;i<T.length;i++) if(!drop[i]) T[n2++]=T[i]; T.length=n2; for(const a of add) T.push(a);
    /* package 7: the planted rows of firs broken up: every fir away from the track a step or two off its place (never into a reserved one, never onto another trunk): no picket fence of equal spacing */
    build(); for(let i=0;i<T.length;i++){ const t=T[i]; if(!t.con||t.edge||df(t.x,t.z)<14) continue; const a=h01(t.x,t.z,61)*6.2832, r=1.2+2.3*h01(t.x,t.z,67), x=t.x+Math.cos(a)*r, z=t.z+Math.sin(a)*r; if(!ok(x,z)||df(x,z)<12||near(T,grid,key,CS,x,z,2.6,i)>0) continue; const sk=L.hf(t.x,t.z)-t.y; t.x=x; t.z=z; t.y=L.hf(x,z)-sk; }
    build(); yield "trees:edge"; }
  const n=T.length;
  const D=new Float64Array(5), J=new Int32Array(5);
  for(let pass=0;pass<3;pass++){ let moved=0;
    for(let i=0;i<n;i++){ const t=T[i], K=t.K; if(!K||!K.v||K.v.length<2) continue; const gx=Math.floor(t.x/CS), gz=Math.floor(t.z/CS), f=K.v[0]; let m=0;
      for(let dj=-1;dj<=1;dj++) for(let di=-1;di<=1;di++){ const a=grid.get(key(gx+di,gz+dj)); if(!a) continue; for(const j of a){ if(j===i) continue; const o=T[j]; if(o.K!==K&&!(o.K&&o.K.v&&o.K.v[0]===f)) continue; const d=(o.x-t.x)*(o.x-t.x)+(o.z-t.z)*(o.z-t.z);
        if(m<5){ let q=m++; while(q>0&&D[q-1]>d){ D[q]=D[q-1]; J[q]=J[q-1]; q--; } D[q]=d; J[q]=j; } else if(d<D[4]){ let q=4; while(q>0&&D[q-1]>d){ D[q]=D[q-1]; J[q]=J[q-1]; q--; } D[q]=d; J[q]=j; } } }
      const me=t.vi*2+(t.m?1:0); let used=0; for(let q=0;q<m;q++){ const o=T[J[q]]; used|=1<<(o.vi*2+(o.m?1:0)); } if(!(used&(1<<me))) continue;
      const nv=Math.min(K.v.length,8); let free=[]; for(let q=0;q<nv*2;q++) if(!(used&(1<<q))&&A[K.v[q>>1]]) free.push(q); if(!free.length) continue;
      if(t.edge){ const fe=free.filter(q=>EDGE[K.v[q>>1]]); if(fe.length) free=fe; }
      const pick=free[(h01(t.x,t.z,31+pass)*free.length)|0], c0=t.c, c1=A[K.v[pick>>1]], s0=t.h/c0[5], s1=t.h/c1[5];
      t.w=c1[4]*s1*(t.w/(c0[4]*s0)); t.vi=pick>>1; t.m=(pick&1)===1; t.c=c1; moved++; }
    if(!moved) break; yield "trees:vary"; }
  /* (how deep in the wood a tree stands: its neighbours within 14 m; the floor of a wood is in the shade of its roof) */
  for(let i=0;i<n;i++){ const t=T[i]; if(t.b){ t.crowd=0; if(near(T,grid,key,CS,t.x,t.z,8,i)>0) t.t=[t.t[0]*0.72,t.t[1]*0.72,t.t[2]*0.72]; continue; } const gx=Math.floor(t.x/CS), gz=Math.floor(t.z/CS); let k=0;
    for(let dj=-1;dj<=1;dj++) for(let di=-1;di<=1;di++){ const a=grid.get(key(gx+di,gz+dj)); if(a) for(const j of a){ const o=T[j]; if(j!==i&&!o.b&&(o.x-t.x)*(o.x-t.x)+(o.z-t.z)*(o.z-t.z)<196) k++; } }
    t.crowd=Math.max(0,Math.min(1,k/3)); } }

/* ---------------- the light of a card ---------------- */
/* (vF: x = 1 when the sun is behind the lens (the face we see is the lit one), -1 when it stands behind the tree; y = how much this side of the card turns to the sun, against the side the picture was
   lit from (from the left, or the right when it is turned round); z = height on the card; w = metres to the lens) */
const VS_TREE=`uniform float uT; uniform vec3 uSd3; attribute vec4 aP; attribute vec4 aU; attribute vec3 aT; attribute float aV; varying vec2 vUv; varying vec3 vT; varying float vCut; varying vec4 vF; varying float vIn; varying vec3 vSv;
#include <common>
#include <fog_pars_vertex>
void main(){ vec2 n=cameraPosition.xz-aP.xz; float d=max(length(n),0.01); n/=d; float el=clamp((cameraPosition.y-aP.y-aP.w*0.5)/d,0.0,1.4); float w=abs(aU.z-aU.x)*aT.z;
  vec3 up=normalize(vec3(-n.x*0.62*el,1.0,-n.y*0.62*el)), p=vec3(aP.xyz)+(vec3(n.y,0.0,-n.x)*(position.x*w+position.y*aP.w*0.07*sin(aP.x*12.9898+aP.z*78.233)+position.y*position.y*aP.w*(0.010*sin(uT*0.9+aP.x*0.31+aP.z*0.17)+0.005*sin(uT*2.3+aP.x*1.7)))+up*(position.y*aP.w))*aV;
  vec2 sh=uSd3.xz/max(length(uSd3.xz),0.001); float mir=aU.z>aU.x?1.0:-1.0;
  vF=vec4(dot(n,sh),(dot(vec2(n.y,-n.x),sh)+0.54*mir)*position.x*2.0,position.y,d);
  vec4 mvPosition=viewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mvPosition;
  vUv=vec2(mix(aU.x,aU.z,position.x+0.5),mix(aU.w,aU.y,position.y)); float lv=floor(aT.y+0.5), hue=aT.y-lv; vIn=lv/8.0; vT=vec3(aT.x*1.04,aT.x,aT.x*0.94)*vec3(1.0+hue,1.0,1.0-hue); vCut=mix(0.42,0.36,smoothstep(30.0,220.0,d)); vec3 sv=(viewMatrix*vec4(uSd3,0.0)).xyz; vSv=vec3(sv.xy/max(length(sv.xy),0.0001),length(sv.xy));
  #include <fog_vertex>
}`;
const VS_LINE=`uniform vec3 uSd3; attribute vec3 aT; attribute float aL; varying vec2 vUv; varying vec3 vT; varying float vCut; varying vec4 vF; varying float vIn; varying vec3 vSv;
#include <common>
#include <fog_pars_vertex>
void main(){ vec4 mvPosition=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mvPosition; vUv=uv; vT=aT; vCut=0.4; vSv=vec3(0.0,1.0,0.0);
  vec2 n=cameraPosition.xz-position.xz; float d=max(length(n),0.01); n/=d; vec2 sh=uSd3.xz/max(length(uSd3.xz),0.001); vF=vec4(dot(n,sh),0.0,1.0-uv.y,d); vIn=0.0;
  #include <fog_vertex>
}`;
/* (uSun, uSky: the scene's sun and sky as the picture's own light would have them; uRim: the light through the leaves at the edge of a crown with the sun behind it; uHz: the air: from x metres,
   y metres to two thirds, z at most, w its colour against the fog's; uTs: the sheet's size in texels (how small the picture is drawn here)) */
const FS_TREE=`uniform sampler2D map; uniform vec3 uSun; uniform vec3 uSky; uniform vec3 uRim; uniform vec4 uHz; uniform vec4 uQ; uniform vec2 uTs; uniform float uMs; uniform float uOv; uniform vec2 uEn; varying vec2 vUv; varying vec3 vT; varying float vCut; varying vec4 vF; varying float vIn; varying vec3 vSv;
#include <common>
#include <fog_pars_fragment>
vec3 lin3(vec3 c){ c=min(c,vec3(1.0)); return c*(c*(c*0.305306011+0.682171111)+0.012522878); }
void main(){ vec4 t=texture2D(map,vUv); vec2 ts=vUv*uTs; float lod=max(0.0,0.5*log2(max(dot(dFdx(ts),dFdx(ts)),dot(dFdy(ts),dFdy(ts))))), a=min(1.0,t.a*(1.0+0.22*lod));   /* (the small pictures' alpha is an average: it would eat the crown) */
  if(uMs>0.5){ a=clamp((a-vCut)/max(fwidth(a),0.002)+0.5,0.0,1.0); if(a<0.03) discard; } else { if(a<vCut) discard; a=1.0; }
  vec3 c=lin3(t.rgb/max(t.a,0.02));
  /* (tb: the crown round this point: its thickness (the edge) and its average colour (the light the leaves pass on to each other inside the crown); leaf: green over red (the wood has no light through it);
     low: the floor of a wood, in the shade of its roof) */
  vec4 tb=texture2D(map,vUv,2.0), t4=texture2D(map,vUv,4.5); vec3 cb=lin3(tb.rgb/max(tb.a,0.02)), c4=lin3(t4.rgb/max(t4.a,0.02)); float hq=step(7.5,uQ.z), kL=hq*smoothstep(0.016,0.042,dot(c4,vec3(0.30,0.60,0.10))); cb=mix(cb,min(cb,c4),uOv*hq); c=mix(c,min(c,min(cb*mix(1.22,1.12,hq),c4*mix(1.3,1.15,hq))),uOv);   /* (under a grey sky the needles' lit tips are no paler than the rest: no frost; the dark between them stays sharp) */
  if(hq>0.5){ float cL=dot(c,vec3(0.30,0.60,0.10)), bL=dot(cb,vec3(0.30,0.60,0.10)); c*=min(1.0,(0.011+0.30*min(cL,0.12)+0.06*max(cL-0.12,0.0))/max(cL,0.0001)); cb*=min(1.0,(0.011+0.30*min(bL,0.12)+0.06*max(bL-0.12,0.0))/max(bL,0.0001)); c*=1.0-0.28*kL; cb*=1.0-0.28*kL; }   /* (the PS5 look: a willow bush's picture is six times as light as a fir's: white balls on the hills. The light kinds come down to the woods' own dark green) */
  float ab=t4.a, kf=smoothstep(30.0,70.0,vF.w), eL=1.0-smoothstep(0.35,0.95,tb.a), edge=mix((1.0-smoothstep(0.42,0.82,ab))*(0.3+0.7*eL)*(1.0-smoothstep(0.8,2.2,lod)),0.55*(1.0-smoothstep(0.30,0.85,tb.a)),kf)*(1.0-smoothstep(110.0,190.0,vF.w)),
    gn=length(vec2(dFdx(ab),dFdy(ab))), sd=mix(1.0,smoothstep(-0.35,0.75,dot(-vec2(dFdx(ab),dFdy(ab))/max(gn,0.00001),vSv.xy)),smoothstep(0.15,0.6,vSv.z)*step(0.00001,gn)), leaf=smoothstep(0.08,0.25,(c.g-max(c.r,c.b*1.1))/max(c.g,0.0005)),
    back=smoothstep(0.25,-0.70,vF.x), side=clamp(vF.y,-1.0,1.0), lit=uQ.w*mix(1.0,mix(0.16,0.28,leaf),back)*(1.0+0.30*side), low=vIn*(1.0-smoothstep(0.12,0.62,vF.z));
  vec3 vTb=mix(min(vec3(dot(vT,vec3(0.3333))),vec3(1.2))*(0.92-0.14*step(7.5,uQ.z)),vT,leaf);   /* (bark keeps its own dark colour: a kind's tint is for its leaves) */
  vec3 col=(c+cb*uQ.x*(1.0+0.5*back))*vTb*(uSun*lit*(1.0-0.8*low)+uSky*uQ.y*(1.0-0.18*side)*(1.0-0.45*low)*(1.0-0.25*back*leaf*step(7.5,uQ.z)))+uRim*vT*leaf*back*(0.03+1.2*edge*sd)*(1.0-low);   /* (sd: the rim glows on the side of a crown toward the sun, not round its underside) */   /* (edge: the crown's outer edge only (a far smaller picture of it says where that is), not round every hole inside it) */
  float kn=1.0-smoothstep(12.0,80.0,vF.w); col*=mix(1.0,uEn.x,kn);   /* (uEn: the better settings light every other thing with a picture of the sky too, and their film presses the dark of a near crown hard: a near tree gets that light back here) */
  float sg=dot(uSky,vec3(0.3333)); vec3 Ls=mix(vec3(sg),uSky,leaf); float ke=kn*step(7.5,uQ.z); Ls=mix(Ls,mix(vec3(sg),uSun*(sg/max(dot(uSun,vec3(0.3333)),0.0001)),0.35),0.8*ke*leaf);   /* (near on the better settings the shade's light is the sun's, passed on through the leaves: warm, not mint) */
  vec3 F=cb*vTb*Ls*uQ.z*mix(1.0,uEn.y,kn)*(1.0-0.25*low)*mix(0.35-0.25*step(7.5,uQ.z),1.0,leaf); F=mix(F,vec3(dot(F,vec3(0.3333))),0.55*ke); if(hq>0.5){ float fL=dot(F,vec3(0.30,0.60,0.10)); F*=min(1.0,(0.12+0.12*max(fL-0.12,0.0))/max(fL,0.0001))*(1.0-0.5*kL); }   /* (that lift is for the dark needles of a near crown: a light bush came out white) */ col+=F*exp(-col/max(F,vec3(0.00001)));   /* (bark takes the sky's light grey, not blue: no pale blue pipes) */   /* (the sky's light the leaves pass on into the crown's own shade, cool, and only where it is dark: the film curve's deep blacks never swallow a crown, and the lit side keeps its sun) */
  if(hq>0.5){ float wL=dot(col,vec3(0.30,0.60,0.10)); col=mix(vec3(wL),col,0.62)*vec3(0.92,0.85,0.74); }   /* (dense dark woods, dull and a little brown, not mint) */
  gl_FragColor=vec4(col,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogF=1.0-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
    #else
      float fogF=0.65-0.65*exp(min(fogNear-vFogDepth,0.0)*2.5/fogFar);   /* (the air of everything else, r3d-look.js: the old line went to a solid wall: rows of white woods in the rain) */
    #endif
    float ff=fogF*(1.0-0.5*low*(1.0-uOv))*(1.0-0.55*hq), hz=max(0.0,uHz.z*(1.0-exp(-max(vFogDepth-uHz.x,0.0)/uHz.y))*(1.0-0.8*low*(1.0-uOv))-ff);   /* (the day's own fog first; the air of a clear day on top of it, a little darker than the fog) */
    gl_FragColor.rgb=mix(mix(gl_FragColor.rgb,fogColor*uHz.w,hz),fogColor,ff);
  #endif
}`;
/* the calibration: the bake's sun was 0.70 and its sky 0.58 of a white light; three.js lights a white surface with intensity / pi */
const EN=[1.0,3.0,9.0], KS=1/(1.28*Math.PI), KK=1/(1.28*Math.PI), RIM=new THREE.Vector3(0.10,0.18,0.022);
export function treeLook(me,o){ if(!me) return me; o=o||{}; const m=me.material, U=m.uniforms;
  Object.assign(U,{uSun:{value:new THREE.Vector3(1.1,1.05,0.95)},uSky:{value:new THREE.Vector3(0.35,0.38,0.42)},uRim:{value:new THREE.Vector3(0.3,0.4,0.06)},uSd3:{value:new THREE.Vector3(-0.6,0.5,0.4)},
    uTs:{value:new THREE.Vector2(o.tw||1024,o.th||1024)},uQ:{value:new THREE.Vector4(0.22,1.4,6.0,1.3)},uHz:{value:new THREE.Vector4(90,260,o.hz!=null?o.hz:0.5,0.8)},uOv:{value:0},uEn:{value:new THREE.Vector2(1,0)}}); const HZ0=U.uHz.value.clone();
  m.vertexShader=o.line?VS_LINE:VS_TREE; m.fragmentShader=FS_TREE; m.needsUpdate=true;
  if(o.T&&me.geometry.attributes.aT){ const at=me.geometry.attributes.aT, v=at.array, T=o.T; for(let i=0;i<T.length&&i*3+1<v.length;i++) v[i*3+1]+=Math.round(8*Math.max(0,Math.min(1,T[i].crowd||0))); at.needsUpdate=true; }   /* (how deep in the wood: the whole eighths over the tint's own -0.3 to 0.3) */
  if(o.line&&m.uniforms.map.value&&m.uniforms.map.value.image){ const im=m.uniforms.map.value.image; U.uTs.value.set(im.width||1024,im.height||96); }
  const ob=me.onBeforeRender; let sc=null, sun=null, hemi=null;
  me.onBeforeRender=function(r,s,c,g,mt,gr){ ob.call(this,r,s,c,g,mt,gr); if(s&&s!==sc&&s.isScene){ let a=null, b=null; for(const x of s.children){ if(!a&&x.isDirectionalLight) a=x; if(!b&&x.isHemisphereLight) b=x; } if(a||b){ sc=s; sun=a; hemi=b; } }
    if(sun){ const k=sun.intensity*KS; U.uSun.value.set(sun.color.r*k,sun.color.g*k,sun.color.b*k); U.uSd3.value.subVectors(sun.position,sun.target.position).normalize(); U.uRim.value.copy(RIM).multiply(U.uSun.value); }
    if(hemi){ const k=hemi.intensity*KK; U.uSky.value.set((hemi.color.r*0.75+hemi.groundColor.r*0.25)*k,(hemi.color.g*0.75+hemi.groundColor.g*0.25)*k,(hemi.color.b*0.75+hemi.groundColor.b*0.25)*k); }
    { const air=!!(s&&s.environment), a=U.uSun.value, b=U.uSky.value, q=Math.hypot(a.x,a.y,a.z)/Math.max(1e-4,Math.hypot(b.x,b.y,b.z)), d=Math.min(1,Math.max(0,(q-1.6)/2.6)); const e=d*d*(3-2*d), ov=1-e; U.uRim.value.multiplyScalar(e); U.uOv.value=ov; U.uHz.value.set(HZ0.x,HZ0.y*(1-0.38*ov),Math.min(0.85,HZ0.z+(air?0.04:0.22)*ov),HZ0.w-(air?0.30:0.18)*ov); }   /* (and under it the air is thicker and paler: each row of a wood greyer than the one before it) */   /* (light through the leaves needs a sun to come through: under a grey sky (the sun hardly brighter than the sky) the edges of a crown get none, no lime fringes on the firs of a rain day) */
    const en=!!(s&&s.environment); U.uQ.value.z=en?EN[2]:6.0; U.uEn.value.set(en?EN[0]:1,en?EN[1]:1.15);   /* (Fire TV: the shade's floor a little higher near, for leaves never darker than 0.05) */ };   /* (EN: gain, the near crowns' lift, the shade's lift on the settings with the sky picture: measured against the Fire TV's picture of the same wood) */   /* (where the scene lights its things with a sky picture too (the better settings), the leaves' own shade gets that much more of it) */
  return me; }

/* ---------------- the far edge of the woods as one picture (in place of r3d-outdoor.js lineTex): four rows of the venue's own trees, the back ones taller (the hill behind) and darker (deeper
   in the wood), a top line that rises and falls in groups with gaps, never a comb of equal spikes; half the trees turned round; the wood's floor dark between the trunks ----------------
   (horizon team, number 11: the line's mesh (r3d-outdoor.js farLine) stretches this picture over 112 m of the ring and mx x 1.02 m of height: a texel stands ax times taller than it is wide, so
   every tree is drawn ax times wider here, or a fir 14 m across stood on the far line as a spindle 4 m wide (Washougal: ax 3.7). So drawn, a row holds a quarter of the trees it held, each its
   true width; a fourth row of young trees and bushes stands over the wood's floor, which was one flat dark band; each tree its own light (+-15 %) and its kind's own colour (the tint the
   planted trees of r3d-outdoor.js get in their shader: without it the far firs were 1.6 times darker and teal); between the trunks low down the land behind shows through.) */
const lineTint=(T,K,nm)=>{ const t=(T&&T[nm])||(K&&K.t)||[1,1,1], g=t[1]||1, hu=Math.max(-0.3,Math.min(0.3,(t[0]-t[2])/(2*g)-0.02)); return [Math.pow(g*1.04*(1+hu),1/2.2),Math.pow(g,1/2.2),Math.pow(g*0.94*(1-hu),1/2.2)]; };   /* (the card shader's vT, r3d-outdoor.js aT: linear; the picture is sRGB) */
export function treeLine(V,file,A,lo,seed,KIND){ const W=lo?1024:2048, H=lo?192:320, cv=canvas(W,H), t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.NoColorSpace; t.flipY=false; t.premultiplyAlpha=true; t.wrapS=THREE.RepeatWrapping; t.wrapT=THREE.ClampToEdgeWrapping; t.name="treeline";
  photo(file,im=>{ const x=cv.getContext("2d"), R=rngf(seed), sp=V.t.length?V.t:[["maple",1,0,16]], tot=sp.reduce((s,q)=>s+q[1],0), mx=Math.max.apply(null,sp.map(s=>s[3])), TAU=Math.PI*2, ph=[R()*TAU,R()*TAU,R()*TAU,R()*TAU,R()*TAU,R()*TAU];
    const ax=(mx*1.02/H)/(112/W), TT=(typeof window!=="undefined"&&window.MXWar&&window.MXWar.TreeAtlas&&window.MXWar.TreeAtlas.tint)||{};
    const top=(u,r)=>0.80+0.11*Math.sin(u*TAU*2+ph[0]+r*1.3)+0.08*Math.sin(u*TAU*5+ph[1]+r*2.1)+0.06*Math.sin(u*TAU*9+ph[2])+0.05*Math.sin(u*TAU*14+ph[3]+r);   /* (whole waves over the picture's width: it repeats round the ring without a seam) */
    const pick=()=>{ let u=R()*tot; for(const q of sp){ if(u<q[1]) return q; u-=q[1]; } return sp[0]; };
    /* (review 3, round 1: the back rows are the tallest kinds', as in a wood whose top is made by its tallest trees; the shorter kinds stand in front, at the wood's edge.
       At Washougal a maple in the back row left a notch down to half the firs' height: over a crest only single spires showed, with the sky between them) */
    const totT=sp.reduce((a,q)=>a+q[1]*(q[3]/mx)*(q[3]/mx),0), pickT=()=>{ let u=R()*totT; for(const q of sp){ const w=q[1]*(q[3]/mx)*(q[3]/mx); if(u<w) return q; u-=w; } return sp[0]; };
    /* the pictures of a kind once, in its own colour (getImageData on a cell, not on the whole sheet) */
    const cache=new Map(), cell=(nm,c,tn)=>{ let o=cache.get(nm); if(o) return o; o=canvas(c[2],c[3]); const q=o.getContext("2d"); q.drawImage(im,c[0],c[1],c[2],c[3],0,0,c[2],c[3]);
      try{ const d=q.getImageData(0,0,c[2],c[3]), p=d.data; for(let i=0;i<p.length;i+=4){ p[i]=Math.min(255,p[i]*tn[0]); p[i+1]=Math.min(255,p[i+1]*tn[1]); p[i+2]=Math.min(255,p[i+2]*tn[2]); } q.putImageData(d,0,0); }catch(e){}
      cache.set(nm,o); return o; };
    const bushes=((V.u||[]).filter(b=>b&&KIND[b[0]]&&KIND[b[0]].b&&b[0]!=="dry-grass").map(b=>b[0])), fl=("filter" in x);
    /* rows: back to front. h: height range (of the kind's height), sp: the step between trees in crowns' widths, dk: the shade deep in the wood laid over it, y: how far down it stands */
    const ROWS=[{h:[0.88,1.04],sp:0.34,dk:0.38,y:0,tall:1},{h:[0.72,0.96],sp:0.46,dk:0.22,y:0.025,tall:1},{h:[0.56,0.88],sp:0.58,dk:0.08,y:0.05},{h:[0.20,0.44],sp:0.62,dk:0,y:0.07,young:1}];
    x.clearRect(0,0,W,H);
    ROWS.forEach((RW,row)=>{ let aw=0; for(const s of sp){ const K=KIND[s[0]]||KIND.maple, c=A[K.v[0]]; if(c) aw+=(RW.tall?s[1]*(s[3]/mx)*(s[3]/mx)/totT:s[1]/tot)*s[3]*((RW.h[0]+RW.h[1])/2)*c[4]/c[5]; } aw=Math.max(aw,2.5);
      const n=Math.max(6,Math.round(112/(aw*RW.sp)));   /* (the tree line is H rows for the tallest kind's height: twice as many as before on the TV, 2.5 texels a metre were drawn three times as large in a still at 1920) */
      for(let i=0;i<n;i++){ const px=(i+0.5+(R()-0.5)*0.8)/n; if(row<2&&R()<0.06) continue;   /* (a gap) */
        let s=RW.tall?pickT():pick(), K=KIND[s[0]]||KIND.maple, kn=s[0], bushy=false; if(RW.young&&bushes.length&&R()<0.34){ kn=bushes[(R()*bushes.length)|0]; K=KIND[kn]; bushy=true; }
        const vn=K.v[(R()*K.v.length)|0], c=A[vn]; if(!c) continue;
        const r1=R(), hm=bushy?c[5]*(1.1+0.9*R()):s[3]*(RW.h[0]+(RW.h[1]-RW.h[0])*R())*(RW.young?1:top(px,row))*(!RW.young&&r1<0.08?1.12+0.16*R():1), h=Math.min(H*1.0,hm/(mx*1.02)*H), w=h*c[2]/c[3]*ax, m=R()<0.5;
        const src=cell(vn,c,lineTint(TT,K,kn)), Y=H-h+H*RW.y, b=0.85+0.30*R();
        if(fl) x.filter=Math.abs(b-1)>0.02?"brightness("+b.toFixed(3)+")":"none";
        for(const ox of [0,-W,W]){ const X=px*W+ox; if(X<-w||X>W+w) continue; if(m){ x.save(); x.translate(X,0); x.scale(-1,1); x.drawImage(src,-w/2,Y,w,h); x.restore(); } else x.drawImage(src,X-w/2,Y,w,h); } }
      if(fl) x.filter="none";
      if(RW.dk>0){ x.globalCompositeOperation="source-atop"; x.fillStyle="rgba(8,14,12,"+RW.dk+")"; x.fillRect(0,0,W,H); x.globalCompositeOperation="source-over"; } });
    /* the floor of the wood behind it all: dark, its top an uneven line low among the trunks (never one flat band), and low down the light between the trunks: a glade deeper in, never a hole
       (through a hole the sky showed under a wood on a crest: white sticks) */
    { const f=canvas(W,H), q=f.getContext("2d"); q.fillStyle="#141b12"; q.beginPath(); q.moveTo(0,H); const st=lo?2:3; for(let X=0;X<=W;X+=st){ const u=X/W, y=H*(0.70+0.06*Math.sin(u*TAU*7+ph[4])+0.04*Math.sin(u*TAU*23+ph[5])+0.05*(R()-0.5)); q.lineTo(X,y); } q.lineTo(W,H); q.closePath(); q.fill();
      q.globalCompositeOperation="source-atop"; for(let i=0;i<Math.round(W/(lo?12:24));i++){ const X=R()*W, w=(1+R()*2)*(lo?1:2), y0=H*(0.78+0.12*R()), l=R(); q.fillStyle="rgba("+(46+24*l|0)+","+(58+26*l|0)+","+(44+18*l|0)+",0.9)"; q.fillRect(X,y0,w,H-y0); } q.globalCompositeOperation="source-over";
      x.globalCompositeOperation="destination-over"; x.drawImage(f,0,0); x.globalCompositeOperation="source-over"; }
    t.needsUpdate=true; });
  return t; }

