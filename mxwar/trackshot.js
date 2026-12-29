/* Motocross War: THE TRACK'S PHOTOGRAPH FROM THE AIR (the CEO, 2026-12-27: "Why does the Anaheim track look different in 2026 than in the other years?" and "it's like 2025 Anaheim picture and all the
   other older years show the same picture"). Every round of every season has its own picture in the choosers: the course the game builds for that very round (layouts.js pick: the traced course
   of that year, the measured outdoor place, or the game's own layout), at the round's own hour and weather (r3d-mood.js), with the round's own riders at the gate, drawn by the game's own 3D
   view and photographed from the air. The same camera and the same drawing made the pictures that come with the game (art/tracks/s/<season>-<nn>.webp, 480 x 270, every round;
   art/tracks/b/, 960 x 540, the openers) and make the sharp ones a page draws for itself (sharp below).
     MX.TrackShot.aim(V, o)          -> {eye, target, fov} for a race view V whose world is the round's (V.layout, V.world): the whole course in the picture, a little above its middle (the choosers lay
                                        their words over the lower part); outdoors from the side of its long axis, turned by the round's own number; in a stadium from over its own stands, as a
                                        cable camera hangs (under the roof where there is one), never beside a bank of floodlights; o.key = "sx-2025-01", o.aspect = width / height
     MX.TrackShot.draw(sid, i, o)    -> Promise(Blob | data URL): the i-th round (0-based) of season sid drawn in a 3D view of its own (made once, hidden, given back by release())
     MX.TrackShot.sharp(sid, i, wanted) -> Promise(object URL | null): the page's own sharp picture of a round (960 x 540, up to twice the pixels for the screen): kept in this device's
                                        storage (IndexedDB) once drawn; null where it is not drawn (see canDraw) -- the chooser then keeps the small one
     MX.TrackShot.kept(sid, i)       -> Promise(object URL | null): a sharp picture already kept, nothing drawn
     MX.TrackShot.release()          the hidden view given back at once (the choosers call it when they close)
   Plain script, ES5 (the view itself is the ES module race3d.js, imported when first needed). Nothing random: the camera is arithmetic on the course, the stands and the floodlights. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{}, doc=g.document;
var PI=Math.PI, D2R=PI/180, VER="ts8";
var BASE=(function(){ try{ var s=doc&&doc.currentScript&&doc.currentScript.src; return s?s.replace(/[^\/]*$/,""):""; }catch(e){ return ""; } })();
function hashS(s){ var h=2166136261; s=String(s||""); for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } h^=h>>>13; h=Math.imul(h,0x85ebca6b); h^=h>>>16; return h>>>0; }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function nop(){}
function keyOf(sid,i){ return sid+"-"+("0"+(i+1)).slice(-2); }

/* ---------------- the camera ---------------- */
/* the course's points (every 2 m or so) with their heights: from the layout the view built (V.layout.layout), with the same Course.build as the view */
var CCACHE={k:null,v:null};
function coursePts(V){
  var L=V&&V.layout&&V.layout.layout, Co=MX.Course; if(!L||!Co||!Co.build) return null;
  if(CCACHE.k===L) return CCACHE.v;
  var C=Co.build(L), n=C.x.length, st=Math.max(1,Math.round(2/Math.max(0.05,C.ds||0.5))), P=[], i;
  for(i=0;i<n;i+=st) P.push([C.x[i],(C.y?C.y[i]:0)+(C.F?C.F[i]:0),C.z[i]]);
  var o={P:P,kind:C.kind||L.kind||"stadium",L:C.L}; CCACHE.k=L; CCACHE.v=o; return o;
}
/* the course's two edges and its start's, gate and all (course.js: the lap, C.hw its half-width; C.S the start from the gate to where it joins the lap), every 2 m -> [[x, y, z], ...].
   A low lens (under Atlanta's halo, or at a speedway's one grandstand) sees the near turns large and the start run past it: it fits these, not the middle of the lap */
function edgePts(V){
  var L=V&&V.layout&&V.layout.layout, Co=MX.Course; if(!L||!Co||!Co.build) return null; if(CCACHE.ek===L) return CCACHE.ev;
  var C=Co.build(L), out=[];
  function side(X,Z,Y,HW,n,st){ var i, a, b; for(i=0;i<n;i+=st){ a=Math.max(0,i-1); b=Math.min(n-1,i+1); var dx=X[b]-X[a], dz=Z[b]-Z[a], l=Math.sqrt(dx*dx+dz*dz)||1, w=(HW?HW[i]:3.75)+0.5, y=Y?Y[i]:0;
    out.push([X[i]-dz/l*w,y,Z[i]+dx/l*w]); out.push([X[i]+dz/l*w,y,Z[i]-dx/l*w]); } }
  var st=Math.max(1,Math.round(2/Math.max(0.05,C.ds||0.5))), Yl=null, i;
  if(C.y||C.F){ Yl=[]; for(i=0;i<C.x.length;i++) Yl.push((C.y?C.y[i]:0)+(C.F?C.F[i]:0)); }
  side(C.x,C.z,Yl,C.hw,C.x.length,st);
  if(C.S&&C.S.n) side(C.S.x,C.S.z,C.S.y||null,C.S.hw,C.S.n,st);
  CCACHE.ek=L; CCACHE.ev=out; return out;
}
/* the oriented box round the points: the long axis (ux, uz), its half-lengths a >= b, the centre */
function obb(P){
  var best=null, a, i;
  for(a=0;a<180;a+=3){
    var c=Math.cos(a*D2R), s=Math.sin(a*D2R), u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
    for(i=0;i<P.length;i++){ var u=P[i][0]*c+P[i][2]*s, v=-P[i][0]*s+P[i][2]*c; if(u<u0)u0=u; if(u>u1)u1=u; if(v<v0)v0=v; if(v>v1)v1=v; }
    var ar=(u1-u0)*(v1-v0); if(!best||ar<best.ar-1e-6) best={ar:ar,c:c,s:s,u0:u0,u1:u1,v0:v0,v1:v1};
  }
  var um=(best.u0+best.u1)/2, vm=(best.v0+best.v1)/2, o={ux:best.c,uz:best.s,a:(best.u1-best.u0)/2,b:(best.v1-best.v0)/2,cx:um*best.c-vm*best.s,cz:um*best.s+vm*best.c};
  if(o.a<o.b){ var t=o.a; o.a=o.b; o.b=t; t=o.ux; o.ux=-o.uz; o.uz=t; }   /* (u = the long one) */
  return o;
}
/* where the points fall in a picture: [x0, x1, y0, y1] in -1..1 (y up), or null when one is behind the lens */
function frameOf(P,E,T,vfov,asp){
  var fx=T[0]-E[0], fy=T[1]-E[1], fz=T[2]-E[2], fl=Math.sqrt(fx*fx+fy*fy+fz*fz)||1; fx/=fl; fy/=fl; fz/=fl;
  var rx=-fz, rz=fx, rl=Math.sqrt(rx*rx+rz*rz)||1; rx/=rl; rz/=rl;   /* right = forward x up (y up) */
  var ux=-rz*fy, uy=rz*fx-rx*fz, uz=rx*fy;   /* up' = right x forward */
  var ty=Math.tan(vfov*D2R/2), tx=ty*asp, x0=9,x1=-9,y0=9,y1=-9, i;
  for(i=0;i<P.length;i++){ var dx=P[i][0]-E[0], dy=P[i][1]-E[1], dz=P[i][2]-E[2], zc=dx*fx+dy*fy+dz*fz; if(zc<1) return null;
    var xc=(dx*rx+dz*rz)/zc/tx, yc=(dx*ux+dy*uy+dz*uz)/zc/ty; if(xc<x0)x0=xc; if(xc>x1)x1=xc; if(yc<y0)y0=yc; if(yc>y1)y1=yc; }
  return [x0,x1,y0,y1];
}
function inBox(f,b){ return !!f&&f[0]>=b[0]&&f[1]<=b[1]&&f[2]>=b[2]&&f[3]<=b[3]; }
/* a lens looking along az (radians, in the ground plane), pit degrees down, vfov degrees: the distance and the aim point that make the course fill the box (l, r, b, t of the picture, -1..1) */
function fit(P,c,az,pit,vfov,asp,box){
  var dx=Math.cos(az), dz=Math.sin(az), cp=Math.cos(pit*D2R), sp=Math.sin(pit*D2R), T=[c[0],c[1],c[2]], E=null, D=60, lo, hi, f, k, it;
  function place(d){ E=[T[0]-dx*cp*d,T[1]+sp*d,T[2]-dz*cp*d]; return frameOf(P,E,T,vfov,asp); }
  for(it=0;it<4;it++){
    lo=5; hi=6000;
    for(k=0;k<44;k++){ D=(lo+hi)/2; f=place(D); if(inBox(f,box)) hi=D; else lo=D; }
    D=hi; f=place(D); if(!f) break;
    var mx=(f[0]+f[1])/2-(box[0]+box[1])/2, my=(f[2]+f[3])/2-(box[2]+box[3])/2, w=D*Math.tan(vfov*D2R/2);   /* (centre it in the box: the aim point moves along the picture's right, and along the ground ahead) */
    T[0]+=-dz*mx*w*asp; T[2]+=dx*mx*w*asp;
    T[0]+=dx*my*w/Math.max(0.3,sp); T[2]+=dz*my*w/Math.max(0.3,sp);
  }
  place(D); return {eye:E,target:T,D:D,fov:vfov};
}
/* a lens at a fixed place (under a roof): the field of view that makes the course fit */
function fitFov(P,E,T,asp,box,lo,hi){ var k, v; for(k=0;k<30;k++){ v=(lo+hi)/2; if(inBox(frameOf(P,E,T,v,asp),box)) hi=v; else lo=v; } return hi; }
/* a lens at a fixed place: its aim turned until the course sits in the middle of the box, and the field of view that makes it fit -> {target, fov, fits} */
function fitAt(P,E,T0,asp,box,lo,hi){
  var T=[T0[0],T0[1],T0[2]], vf=hi, it, f;
  for(it=0;it<6;it++){ vf=fitFov(P,E,T,asp,box,lo,hi); f=frameOf(P,E,T,vf,asp); if(!f) break;
    var mx=(f[0]+f[1])/2-(box[0]+box[1])/2, my=(f[2]+f[3])/2-(box[2]+box[3])/2; if(Math.abs(mx)<0.004&&Math.abs(my)<0.004) break;
    var fx=T[0]-E[0], fy=T[1]-E[1], fz=T[2]-E[2], fl=Math.sqrt(fx*fx+fy*fy+fz*fz)||1; fx/=fl; fy/=fl; fz/=fl;
    var rx=-fz, rz=fx, rl=Math.sqrt(rx*rx+rz*rz)||1; rx/=rl; rz/=rl; var ux=-rz*fy, uy=rz*fx-rx*fz, uz=rx*fy, ty=Math.tan(vf*D2R/2), tx=ty*asp;
    var nx=fx+rx*mx*tx+ux*my*ty, ny=fy+uy*my*ty, nz=fz+rz*mx*tx+uz*my*ty, nl=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
    T=[E[0]+nx/nl*fl,E[1]+ny/nl*fl,E[2]+nz/nl*fl]; }
  vf=fitFov(P,E,T,asp,box,lo,hi); f=frameOf(P,E,T,vf,asp);
  return {target:T,fov:vf,fits:inBox(f,box),over:f?Math.max(0,box[0]-f[0])+Math.max(0,f[1]-box[1])+Math.max(0,box[2]-f[2])+Math.max(0,f[3]-box[3]):9};   /* (over: how far the course runs out of the box) */
}
function roofOf(V){ var r=null; try{ V.world.root.traverse(function(o){ if(!r&&o.name==="mx-roof"&&o.geometry){ o.geometry.computeBoundingBox(); r=o.geometry.boundingBox; } }); }catch(e){} return r; }
/* the floodlights (the glows' bulbs and halos, r3d-stadium-bowl.js "mx-glows": kinds 0 and 1) -> [[x, y, z], ...] */
function lampsOf(V){ var out=[]; try{ V.world.root.traverse(function(o){ if(o.name!=="mx-glows"||!o.isInstancedMesh) return; var K=o.geometry&&o.geometry.attributes&&o.geometry.attributes.aKind, M=o.instanceMatrix&&o.instanceMatrix.array, n=o.count||0, j;
  if(!M) return; o.updateMatrixWorld(); var e=o.matrixWorld.elements;
  for(j=0;j<n;j++){ var k=K?K.array[j]:0; if(k>1.5) continue; var x=M[j*16+12], y=M[j*16+13], z=M[j*16+14]; out.push([e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]]); } }); }catch(e){} return out; }
/* how much a lens would be blinded: floodlights in the picture nearer than half the distance to the course, and any within 45 m of the lens (their tower stands beside it) */
function glare(L,E,T,fov,asp){
  if(!L||!L.length) return 0; var fx=T[0]-E[0], fy=T[1]-E[1], fz=T[2]-E[2], D=Math.sqrt(fx*fx+fy*fy+fz*fz)||1; fx/=D; fy/=D; fz/=D;
  var rx=-fz, rz=fx, rl=Math.sqrt(rx*rx+rz*rz)||1; rx/=rl; rz/=rl; var ux=-rz*fy, uy=rz*fx-rx*fz, uz=rx*fy, ty=Math.tan(fov*D2R/2), tx=ty*asp, sc=0, i;
  for(i=0;i<L.length;i++){ var dx=L[i][0]-E[0], dy=L[i][1]-E[1], dz=L[i][2]-E[2], d=Math.sqrt(dx*dx+dy*dy+dz*dz), zc=dx*fx+dy*fy+dz*fz;
    if(d<45) sc+=45-d+20;
    if(zc>1&&d<D*0.55){ var xc=(dx*rx+dz*rz)/zc/tx, yc=(dx*ux+dy*uy+dz*uz)/zc/ty; if(Math.abs(xc)<1.2&&Math.abs(yc)<1.2) sc+=D*0.55-d; } }
  return sc;
}
/* the big screens on a stadium's stands (r3d-stadium-bowl.js keeps their place, size and facing for the glows' shader: uBd, uBn) -> [{c: the middle, n: outward [x, z], hw, hh: half sizes}] */
function boardsOf(V){ var out=[], u=null, i;
  try{ V.scene.traverse(function(o){ var m=o.material, q=!u&&m&&m.uniforms; if(q&&q.uBd&&q.uBn&&q.uBd.value&&q.uBn.value&&q.uBd.value.length) u=q; }); }catch(e){ u=null; }
  if(!u) return out; for(i=0;i<u.uBd.value.length;i++){ var d=u.uBd.value[i], e=u.uBn.value[i]; if(d&&e&&e.w>0.5&&d.w>0&&e.z>0) out.push({c:[d.x,d.y,d.z],n:[e.x,e.y],hw:d.w,hh:e.z}); }
  return out; }
/* how much of the picture the backs of those screens fill, where the lens hangs behind one (its steel back, a dark slab in front of the whole stadium) -> 0..1 */
function backOf(BD,E,T,fov,asp){
  if(!BD||!BD.length) return 0; var fx=T[0]-E[0], fy=T[1]-E[1], fz=T[2]-E[2], D=Math.sqrt(fx*fx+fy*fy+fz*fz)||1; fx/=D; fy/=D; fz/=D;
  var rx=-fz, rz=fx, rl=Math.sqrt(rx*rx+rz*rz)||1; rx/=rl; rz/=rl; var ux=-rz*fy, uy=rz*fx-rx*fz, uz=rx*fy, ty=Math.tan(fov*D2R/2), tx=ty*asp, a=0, i, s;
  for(i=0;i<BD.length;i++){ var b=BD[i]; if((E[0]-b.c[0])*b.n[0]+(E[2]-b.c[2])*b.n[1]<=0) continue;   /* (the lens before it: its face is seen, and lit) */
    var bx=-b.n[1], bz=b.n[0], x0=1e9, x1=-1e9, y0=1e9, y1=-1e9, cut=false, inF=false;
    for(s=0;s<4;s++){ var px=b.c[0]+bx*b.hw*((s&1)?1:-1), py=b.c[1]+b.hh*((s&2)?1:-1), pz=b.c[2]+bz*b.hw*((s&1)?1:-1), dx=px-E[0], dy=py-E[1], dz=pz-E[2], zc=dx*fx+dy*fy+dz*fz;
      if(zc<1){ cut=true; continue; } var xc=(dx*rx+dz*rz)/zc/tx, yc=(dx*ux+dy*uy+dz*uz)/zc/ty; if(Math.abs(xc)<1&&Math.abs(yc)<1) inF=true;
      if(xc<x0) x0=xc; if(xc>x1) x1=xc; if(yc<y0) y0=yc; if(yc>y1) y1=yc; }
    if(cut){ if(inF) a+=0.1; continue; }   /* (so near that it reaches past the lens: a slab over the picture's edge) */
    var cx0=Math.max(-1,x0), cx1=Math.min(1,x1), cy0=Math.max(-1,y0), cy1=Math.min(1,y1); if(cx1>cx0&&cy1>cy0) a+=(cx1-cx0)*(cy1-cy0)/4; }
  return Math.min(1,a);
}
/* the stands' top on one side of a stadium: walking out from the course's middle toward the lens (r3d-stadium-bowl.js bowlY: the seats' height, d = how far out from the floor) ->
   {y: the highest seat or roof edge, d: how far out it is} */
function rimOf(BY,x0,z0,dx,dz){ var y=0, d=0, t, inB=false; for(t=0;t<420;t+=3){ var b=null; try{ b=BY(x0+dx*t,z0+dz*t); }catch(e){ b=null; } if(!b) break; if(b.y>y){ y=b.y; d=b.d; } if(b.y>0.5) inB=true; else if(inB&&b.d>0) break; } return {y:y,d:d}; }
/* how much of the picture's upper part looks out of the stadium: over the top of the stands, or past the end of a stand where an open stadium is cut low (a flat, empty sky or the
   land outside where the stands should be). Rays through 7 x 4 points of the upper picture walk over the stands' heights (bowlY) until they meet the seats, the floor or the
   roof, or pass the stands' back edge (DT out from the floor: outside). The lower rows weigh more (a band of sky over the far stands is an open stadium's own look) -> 0..1 */
var SKYX=[-0.96,-0.64,-0.32,0,0.32,0.64,0.96], SKYY=[0.96,0.78,0.6,0.42], SKYW=[0.4,1.6,2.6,3.4];
function skyOf(BY,DT,roof,E,T,fov,asp){
  var fx=T[0]-E[0], fy=T[1]-E[1], fz=T[2]-E[2], fl=Math.sqrt(fx*fx+fy*fy+fz*fz)||1; fx/=fl; fy/=fl; fz/=fl;
  var rx=-fz, rz=fx, rl=Math.sqrt(rx*rx+rz*rz)||1; rx/=rl; rz/=rl; var ux=-rz*fy, uy=rz*fx-rx*fz, uz=rx*fy, ty=Math.tan(fov*D2R/2), tx=ty*asp, sc=0, wt=0, a, b, t;
  for(b=0;b<SKYY.length;b++) for(a=0;a<SKYX.length;a++){
    var dx=fx+rx*SKYX[a]*tx+ux*SKYY[b]*ty, dy=fy+uy*SKYY[b]*ty, dz=fz+rz*SKYX[a]*tx+uz*SKYY[b]*ty, dl=Math.sqrt(dx*dx+dy*dy+dz*dz), out=true; dx/=dl; dy/=dl; dz/=dl; wt+=SKYW[b];
    for(t=3;t<900;t+=Math.max(3,t*0.03)){ var x=E[0]+dx*t, y=E[1]+dy*t, z=E[2]+dz*t, q=null;
      if(roof&&y>=roof.min.y&&x>roof.min.x&&x<roof.max.x&&z>roof.min.z&&z<roof.max.z){ out=false; break; }
      try{ q=BY(x,z); }catch(e){ q=null; } if(!q){ out=false; break; }
      if(q.d>DT+2) break; if(y<=Math.max(0,q.y)){ out=false; break; } }
    if(out) sc+=SKYW[b]; }
  return wt?sc/wt:0;
}
/* the woods of an outdoor place end in a straight edge (r3d-out-meadow.js: the ground's own map, and its woods' shade, reach 92 m out from the course's box; past it lies a bright plain that
   the cameras on the ground only ever see far off). The box the land is dressed in, and whether woods stand along its edge (its trees, r3d-outdoor.js "trees": aP = x, y, z, height):
   -> {R: [x0, x1, z0, z1] of the dressed land, edge: true where the woods reach its edge} */
function woodsOf(V,P){
  var x0=1e9,x1=-1e9,z0=1e9,z1=-1e9, i, m=84, n=0; for(i=0;i<P.length;i++){ if(P[i][0]<x0) x0=P[i][0]; if(P[i][0]>x1) x1=P[i][0]; if(P[i][2]<z0) z0=P[i][2]; if(P[i][2]>z1) z1=P[i][2]; }
  var R=[x0-m,x1+m,z0-m,z1+m];
  try{ V.world.root.traverse(function(o){ if(o.name!=="trees"||!o.geometry||!o.geometry.attributes) return; var a=o.geometry.attributes.aP; if(!a||!a.array) return; var A=a.array, j;
    for(j=0;j<a.count;j++){ var x=A[j*4], z=A[j*4+2], e=Math.min(x-R[0],R[1]-x,z-R[2],R[3]-z); if(e>-6&&e<40) n++; } }); }catch(e){}
  return {R:R,edge:n>=24};
}
/* how much of the picture shows the plain past the woods' edge (points the haze has not taken): rays through 7 x 5 points of the picture down to the course's mean height -> 0..1 */
var OUTX=[-0.96,-0.64,-0.32,0,0.32,0.64,0.96], OUTY=[-0.94,-0.47,0,0.47,0.94];
function outOf(W,cy,hz,E,T,fov,asp){
  var fx=T[0]-E[0], fy=T[1]-E[1], fz=T[2]-E[2], fl=Math.sqrt(fx*fx+fy*fy+fz*fz)||1; fx/=fl; fy/=fl; fz/=fl;
  var rx=-fz, rz=fx, rl=Math.sqrt(rx*rx+rz*rz)||1; rx/=rl; rz/=rl; var ux=-rz*fy, uy=rz*fx-rx*fz, uz=rx*fy, ty=Math.tan(fov*D2R/2), tx=ty*asp, sc=0, wt=0, a, b, R=W.R;
  for(b=0;b<OUTY.length;b++) for(a=0;a<OUTX.length;a++){
    var dx=fx+rx*OUTX[a]*tx+ux*OUTY[b]*ty, dy=fy+uy*OUTY[b]*ty, dz=fz+rz*OUTX[a]*tx+uz*OUTY[b]*ty, dl=Math.sqrt(dx*dx+dy*dy+dz*dz); dx/=dl; dy/=dl; dz/=dl; wt++;
    var t=dy<-1e-3?(cy-E[1])/dy:1e9, x=E[0]+dx*Math.min(t,1e5), z=E[2]+dz*Math.min(t,1e5), fog=hz?clamp((t-hz.n)/Math.max(1,hz.f-hz.n),0,1):0;
    if(x<R[0]||x>R[1]||z<R[2]||z>R[3]) sc+=1-fog; }
  return wt?sc/wt:0;
}
/* one shot: from side sd (+1 / -1 across the long axis), turned by tn radians -> {eye, target, fov, az, pit, fits} */
function shot(V,c){
  var P=c.P, B=c.B, vx=c.end?B.ux*c.sd:-B.uz*c.sd, vz=c.end?B.uz*c.sd:B.ux*c.sd, turn=c.tn, i, sd=c.look.sunDir;   /* (c.end: from one end of the long axis) */
  if(!c.stad&&!c.look.night&&sd&&(sd[0]||sd[2])){ var sl=Math.sqrt(sd[0]*sd[0]+sd[2]*sd[2]), sx=sd[0]/sl, sz=sd[2]/sl, ca0=Math.cos(turn), sa0=Math.sin(turn), wx=vx*ca0-vz*sa0, wz=vx*sa0+vz*ca0;
    if(Math.abs(wx*sx+wz*sz)>0.82) turn+=(turn>=0?1:-1)*38*D2R; }   /* (the sun straight behind the lens flattens the ground, straight ahead it blinds: turned away from both) */
  var ca=Math.cos(turn), sa=Math.sin(turn), lx=vx*ca-vz*sa, lz=vx*sa+vz*ca, az=Math.atan2(-lz,-lx);   /* (the lens looks back at the course) */
  var pit=c.pit, r=fit(P,[B.cx,c.cy,B.cz],az,pit,c.vfov,c.asp,c.box), BY=V.world&&V.world.ctx&&V.world.ctx.bowlY, fits=true, over=0;
  if(c.stad&&BY){
    /* in a stadium the lens hangs over its own side's stands as a cable camera does: under the roof's rim (a dome, or a roof with a hole: from above, the roof would fill the
       picture), or 26 m over the top of an open stadium's stands (over its light towers: the far stands, their crowd and lights fill the back of the picture, not the land
       outside); it then opens its field of view until the whole course is in */
    var dx=Math.cos(az), dz=Math.sin(az), rim=rimOf(BY,B.cx,B.cz,lx,lz), cut=!c.roof&&c.RY>0&&rim.y<0.6*c.RY;   /* (cut: the open end of a stadium whose stands are cut low there (a horseshoe): the lens
       hangs as high over it as over the stands of its other sides, and as far out as their top rows are, not low inside the bowl over the end's few rows) */
    var top=c.roof?c.roof.min.y-3:(cut?c.RY:rim.y)+c.up, dMax=c.roof?Math.max(26,rim.d-3):Math.max(8,cut?c.DT:rim.d), tp=Math.max(0.2,Math.tan(pit*D2R)), E=[r.eye[0],Math.min(r.eye[1],top),r.eye[2]];
    { /* (the lens goes as far back over its stands as the roof, or the stands' top, lets it: the widest view there is from there, a long lens over the whole floor) */
      var t, Eb=null, rb=c.roof, ES=c.near>0&&c.near<1?[]:null; for(t=0;t<420;t+=2){ var x=B.cx+lx*t, z=B.cz+lz*t, bb=null; try{ bb=BY(x,z); }catch(e){} if(bb&&(bb.d>=dMax||bb.y+4>top)) break;
        if(rb&&(x<rb.min.x+4||x>rb.max.x-4||z<rb.min.z+4||z>rb.max.z-4)) break; Eb=[x,top,z]; if(ES) ES.push(Eb); }
      if(ES&&ES.length) Eb=ES[Math.floor((ES.length-1)*c.near)]; if(Eb) E=Eb; }   /* (under a roof: never past its edge. c.near: a grid lens hangs only that part of the way back) */
    for(i=0;i<80;i++){ var bq=null; try{ bq=BY(E[0],E[2]); }catch(e){} if(!bq||bq.d<dMax) break; E[0]+=dx*2; E[2]+=dz*2; }   /* (never behind the stands' back wall) */
    var fa=fitAt(P,E,[r.target[0],c.cy,r.target[2]],c.asp,c.box,20,80); fits=fa.fits; over=fa.over;
    r={eye:E,target:fa.target,fov:fa.fov};
    try{ var by=BY(r.eye[0],r.eye[2]); if(by&&by.d>-1&&r.eye[1]<by.y+4) r.eye[1]=by.y+4; }catch(e){}   /* (over the seats, never in them) */
  }
  return {eye:r.eye,target:r.target,fov:r.fov,az:az,pit:pit,fits:fits,over:over};
}
/* ---------------- inside a stadium (2026-12-28) ----------------
   The owner: "When you're selecting the year or the supercross or motocross, the picture of the track should be incredible." Seen from over the stands or from the air a stadium was a dark
   map: black stands, the floor small. Television shoots from INSIDE: a lens in the stands at the height of the upper rows or lower, looking 12 to 30 degrees down over the whole floor (in
   the lower two thirds of the picture), the far stands, full of people, in the upper third with the lamps, the boards round the floor and the big board. One of 48 lenses round the floor:
   sixteen places (q: the ends, the corners and the sides, every 22.5 degrees from the course's long axis) at three heights (j: 0.62, 0.8, 0.96 of the stands' top, under any roof); each
   walks back over its stands as far as its height lets it hang over the seats (never in them, never behind the stands' back or past a roof's edge), and takes the place where the lens looks
   down most like a camera in the stands (12 to 28 degrees, a field of view of 34 to 62). x = 10 + 3 q + j names it (art/tracks/index.json x); the round's own number widens it a little. */
var INQ=16, INH=[0.62,0.8,0.96], INL=[0.26,0.36,0.46], INBOX=[-0.93,0.93,-0.93,0.2], INK=4.5;
/* how much of the picture the steel back of Atlanta's halo fills (r3d-stadium-bowl.js: a ring of screens over the floor, facing in, 48 panels; a lens in the stands sees the near side's back,
   a dark band across the far stands, unless it is low enough that the ring hangs over the picture) -> 0..1. Each panel's corners in the picture, cut to the picture's edges (clipA).
   A low lens that takes in the whole course sees a strip of it over the far side's screens, as every seat does: up to 9 % is let through (inLens) */
function clipA(Q){   /* (the part of a polygon in the picture, -1..1 both ways: its share of the picture) */
  var P2=Q, e, i, ED=[[0,-1,1],[0,1,-1],[1,-1,1],[1,1,-1]];   /* (axis, edge, side: kept where (p[axis] - edge) x side >= 0) */
  for(e=0;e<4;e++){ var ax=ED[e][0], lim=ED[e][1], sd=ED[e][2], out=[];
    for(i=0;i<P2.length;i++){ var a=P2[i], b=P2[(i+1)%P2.length], ia=(a[ax]-lim)*sd>=0, ib=(b[ax]-lim)*sd>=0;
      if(ia) out.push(a); if(ia!==ib){ var t=(lim-a[ax])/((b[ax]-a[ax])||1e-9); out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]); } }
    P2=out; if(!P2.length) return 0; }
  var A2=0; for(i=0;i<P2.length;i++){ var p=P2[i], q=P2[(i+1)%P2.length]; A2+=p[0]*q[1]-q[0]*p[1]; } return Math.abs(A2)/8;
}
function haloOf(H,E,T,fov,asp){
  var fx=T[0]-E[0], fy=T[1]-E[1], fz=T[2]-E[2], fl=Math.sqrt(fx*fx+fy*fy+fz*fz)||1; fx/=fl; fy/=fl; fz/=fl;
  var rx=-fz, rz=fx, rl=Math.sqrt(rx*rx+rz*rz)||1; rx/=rl; rz/=rl; var ux=-rz*fy, uy=rz*fx-rx*fz, uz=rx*fy, ty=Math.tan(fov*D2R/2), tx=ty*asp, a=0, j, N=48;
  for(j=0;j<N;j++){ var a0=j/N*2*PI, a1=(j+1)/N*2*PI, am=(a0+a1)/2, px=H.cx+Math.cos(am)*H.rx, pz=H.cz+Math.sin(am)*H.rz, nx=Math.cos(am)/H.rx, nz=Math.sin(am)/H.rz;
    if((E[0]-px)*nx+(E[2]-pz)*nz<=0) continue;   /* (the lens inside the ring's reach of this panel: its screen is seen) */
    var C=[[a0,H.yb],[a1,H.yb],[a1,H.yb+H.h],[a0,H.yb+H.h]], Q=[], ok=true, k;
    for(k=0;k<4;k++){ var X=H.cx+Math.cos(C[k][0])*H.rx, Z=H.cz+Math.sin(C[k][0])*H.rz, dx=X-E[0], dy=C[k][1]-E[1], dz=Z-E[2], zc=dx*fx+dy*fy+dz*fz; if(zc<1){ ok=false; break; }
      Q.push([(dx*rx+dz*rz)/zc/tx,(dx*ux+dy*uy+dz*uz)/zc/ty]); }
    if(!ok){ a+=0.02; continue; } a+=clipA(Q); }
  return Math.min(1,a);
}
function tiltOf(E,T){ return Math.atan2(E[1]-T[1],Math.sqrt((T[0]-E[0])*(T[0]-E[0])+(T[2]-E[2])*(T[2]-E[2])))/D2R; }
function inLens(c,q,j){
  var B=c.B, a0=Math.atan2(B.uz,B.ux), ph=a0+q*2*PI/INQ, dx=Math.cos(ph), dz=Math.sin(ph), rf=c.roof, BY=c.BY;
  var top=rf?Math.min(c.RY+6,rf.min.y-6):c.RY, h=Math.max(c.HALO?9:14,top*(c.HALO?INL:INH)[j]), t, tMax=0, x, z, b;   /* (under a halo: lower, so the ring hangs over the picture) */
  for(t=4;t<420;t+=2){ x=B.cx+dx*t; z=B.cz+dz*t; b=null; try{ b=BY(x,z); }catch(e){ b=null; } if(!b) break;
    if(b.d>c.DT-2) break; if(rf&&(x<rf.min.x+5||x>rf.max.x-5||z<rf.min.z+5||z>rf.max.z-5)) break; if(b.y+3.5>h) break; tMax=t; }
  var T0=[B.cx,c.cy,B.cz], best=null, bs=1e9, E, fa, tl, s;
  for(t=tMax;t>=Math.max(16,tMax-120);t-=5){ E=[B.cx+dx*t,h,B.cz+dz*t]; fa=fitAt(c.PS,E,T0,c.asp,c.BOXI,22,74); if(!fa.fits) continue; tl=tiltOf(E,fa.target);
    s=(tl<13?(13-tl)*40:tl>27?(tl-27)*40:0)+(fa.fov>60?(fa.fov-60)*6:0)+(fa.fov<36?(36-fa.fov)*6:0)+(tMax-t)*0.25;   /* (the furthest back that looks down like a camera in the stands) */
    if(s<bs){ bs=s; best={E:E,T:fa.target,fov:fa.fov,tl:tl}; } }
  if(!best){ E=[B.cx+dx*tMax,h,B.cz+dz*tMax]; fa=fitAt(c.PS,E,T0,c.asp,c.BOXI,22,90); best={E:E,T:fa.target,fov:fa.fov,tl:tiltOf(E,fa.target)}; bs=5e4; }
  fa=fitAt(c.P,best.E,best.T,c.asp,c.BOXI,18,90); var fov=Math.min(80,fa.fov*c.zoom);   /* (the whole course, then a little wider by the round's number) */
  var r={eye:best.E,target:fa.target,fov:fov,az:ph+PI,pit:tiltOf(best.E,fa.target),fits:fa.fits,over:fa.over,k:q,j:j,t:+tMax.toFixed(0)};
  r.gl=glare(c.L,r.eye,r.target,r.fov,c.asp); r.bk=c.BD&&c.BD.length?backOf(c.BD,r.eye,r.target,r.fov,c.asp):0; r.hb=c.HALO?haloOf(c.HALO,r.eye,r.target,r.fov,c.asp):0; r.sky=skyOf(BY,c.DT,rf,r.eye,r.target,r.fov,c.asp);
  r.g=bs+r.gl*0.6+r.bk*20000+(r.bk>=0.004?1000:0)+r.hb*3000+r.sky*(c.TRK?600:1500)+(r.fits?0:1e5*(1+r.over)); r.good=r.fits&&r.bk<0.004&&r.hb<0.09&&r.gl<700&&r.sky<=(c.TRK?0.55:0.3)&&r.pit>=11&&r.pit<=31;   /* (sky: the open end of a ballpark or a horseshoe, or the night over a low bowl: the far stands should fill the top) */
  r.x=10+q*INH.length+j; return r;
}
function inside(c,o){
  var n=INQ*INH.length, X=o.x|0, i, r, LS;
  if(o.list){ LS=[]; for(i=0;i<n;i++){ r=inLens(c,Math.floor(i/INH.length),i%INH.length); LS.push(r); } return LS; }
  if(X>=10&&X<10+n) r=inLens(c,Math.floor((X-10)/INH.length),(X-10)%INH.length);
  else { var q0=(c.h>>>9)%INQ, j0=(c.h>>>5)%INH.length, k, r0=null; for(k=0;k<n;k++){ i=((q0+k)%INQ)*INH.length+(j0+Math.floor(k/INQ))%INH.length; r=inLens(c,Math.floor(i/INH.length),i%INH.length); if(!r0||r.g<r0.g) r0=r; if(r.good&&r.sky<0.08) break; } if(!(r.good&&r.sky<0.08)) r=r0; }   /* (no lens named: the round's own, else the next good one that sees no sky, else the best) */
  return {eye:r.eye,target:r.target,fov:r.fov,az:r.az,pit:r.pit,closed:!!c.roof,k:r.k,glare:+r.g.toFixed(1),sky:+(r.sky||0).toFixed(3),out:0,back:+(r.bk||0).toFixed(3),edge:false,stad:true,inside:true,cx:c.B.cx,cz:c.B.cz,x:r.x};
}
function sub(P,n){ if(P.length<=n) return P; var o=[], st=P.length/n, i; for(i=0;i<n;i++) o.push(P[Math.floor(i*st)]); return o; }   /* (every few points of the course: the search is faster, the last fit uses all of them) */
/* ---------------- the speedway's infield (2026-12-28) ----------------
   The owner, of Daytona's picture: "a flat green plate with floodlights like needles. Lower lens, real shade on the infield grass, the grandstand behind, the banking visible, lamp glow
   without hard white strokes". The lens comes down to a crane's height over the infield (24 to 50 m over the course, up to 1.8 times that over a long one) on the course's far side from
   the grandstand (r3d-world.js speedway: the front stretch's stand runs along the oval's +z side, its ring 330 m out from the oval's middle, which lies 40 m past the floor's), and looks
   11 to 30 degrees down over the whole course toward it: the course in the lower two thirds, the grandstand with its lamps across the top and, turned to one side, the banked turn where
   the stand ends. Eight places across the infield (q: from 52 degrees one way to 52 the other, every 15) and one from each end of it (q 8, 9: along the oval, turned 20 degrees toward the
   stand: a long course reaches into the picture), each at three heights (j) -> x = 58 + 3 q + j (art/tracks/index.json x). The grass gets its shade (shadeOf) and the lamps lose their
   cones of haze for the frame (air). */
var SPQ=8, SPH=[24,36,50], SPBOX=[-0.93,0.93,-0.93,0.36];
/* where the grandstand and the banked turns fall in a lens's picture: st = how much of the picture's width the stand's middle row fills (0..1), bank = 1 where a turn's banking is in it */
function spSee(c,E,T,fov){
  var S=c.SC, fx=T[0]-E[0], fy=T[1]-E[1], fz=T[2]-E[2], fl=Math.sqrt(fx*fx+fy*fy+fz*fz)||1; fx/=fl; fy/=fl; fz/=fl;
  var rx=-fz, rz=fx, rl=Math.sqrt(rx*rx+rz*rz)||1; rx/=rl; rz/=rl; var ux=-rz*fy, uy=rz*fx-rx*fz, uz=rx*fy, ty=Math.tan(fov*D2R/2), tx=ty*c.asp;
  var pr=function(x,y,z){ var dx=x-E[0], dy=y-E[1], dz=z-E[2], zc=dx*fx+dy*fy+dz*fz; if(zc<1) return null; return [(dx*rx+dz*rz)/zc/tx,(dx*ux+dy*uy+dz*uz)/zc/ty]; };
  var se=function(a,rx2,rz2){ var ca=Math.cos(a), sa=Math.sin(a); return [S[0]+(ca<0?-1:1)*Math.pow(Math.abs(ca),2/3.2)*rx2,S[1]+(sa<0?-1:1)*Math.pow(Math.abs(sa),2/3.2)*rz2]; };
  var x0=9, x1=-9, a, p, q, bank=0;
  for(a=28;a<=152;a+=4){ q=se(a*D2R,700,360); p=pr(q[0],20,q[1]); if(p&&p[1]>-1&&p[1]<1){ if(p[0]<x0) x0=p[0]; if(p[0]>x1) x1=p[0]; } }
  for(a=-40;a<=40;a+=10){ q=se(a*D2R,640,300); p=pr(q[0],5,q[1]); if(p&&Math.abs(p[0])<0.95&&Math.abs(p[1])<0.95) bank=1; q=se(PI-a*D2R,640,300); p=pr(q[0],5,q[1]); if(p&&Math.abs(p[0])<0.95&&Math.abs(p[1])<0.95) bank=1; }
  /* (the lake north of the course, r3d-world.js: 160 m round, 1.6 times as long in x, 60 m past the floor's middle in x and 220 m short of it in z: a dark pool under the lens, never in the picture's front) */
  var lk=0, wt=0, b, lx=S[0]+60, lz=S[1]-260;
  for(b=0;b<5;b++) for(a=0;a<7;a++){ var px=-0.96+a*0.32, py=-0.94+b*0.38, dx=fx+rx*px*tx+ux*py*ty, dy=fy+uy*py*ty, dz=fz+rz*px*tx+uz*py*ty; wt++; if(dy>-1e-3) continue;
    var t=-E[1]/dy, gx=(E[0]+dx*t-lx)/256, gz=(E[2]+dz*t-lz)/160; if(gx*gx+gz*gz<1) lk++; }
  return {st:Math.max(0,Math.min(1,x1)-Math.max(-1,x0))/2,bank:bank,lake:wt?lk/wt:0};
}
/* a light tower between the lens and the course: its lamp a star in the middle of the picture, its mast across the course (every lamp in the picture nearer than 0.8 of the way to the aim) */
function near(L,E,T,fov,asp){
  if(!L||!L.length) return 0; var fx=T[0]-E[0], fy=T[1]-E[1], fz=T[2]-E[2], D=Math.sqrt(fx*fx+fy*fy+fz*fz)||1; fx/=D; fy/=D; fz/=D;
  var rx=-fz, rz=fx, rl=Math.sqrt(rx*rx+rz*rz)||1; rx/=rl; rz/=rl; var ux=-rz*fy, uy=rz*fx-rx*fz, uz=rx*fy, ty=Math.tan(fov*D2R/2), tx=ty*asp, sc=0, i;
  for(i=0;i<L.length;i++){ var dx=L[i][0]-E[0], dy=L[i][1]-E[1], dz=L[i][2]-E[2], d=Math.sqrt(dx*dx+dy*dy+dz*dz), zc=dx*fx+dy*fy+dz*fz;
    if(zc>1&&d<D*0.8){ var xc=(dx*rx+dz*rz)/zc/tx, yc=(dx*ux+dy*uy+dz*uz)/zc/ty; if(Math.abs(xc)<1.05&&Math.abs(yc)<1.05) sc+=(D*0.8-d)*2*(1.2-Math.min(1,Math.abs(xc))); } }
  return sc;
}
function spLens(c,q,j){
  var ph=q<SPQ?PI/2+(q-(SPQ-1)/2)*15*D2R:q===SPQ?20*D2R:PI-20*D2R, dx=Math.cos(ph), dz=Math.sin(ph), h=c.cy+SPH[j]*clamp(c.B.a/125,1,1.8), T0=[c.B.cx,c.cy,c.B.cz], best=null, bs=1e9, t, E, fa, tl, s;   /* (a long course: the crane higher, up to 1.8 times) */
  for(t=30;t<=700;t+=6){ E=[T0[0]-dx*t,h,T0[2]-dz*t]; fa=fitAt(c.PS,E,T0,c.asp,SPBOX,18,72); if(!fa.fits) continue; tl=tiltOf(E,fa.target);
    s=(fa.fov>56?(fa.fov-56)*10:0)+(fa.fov<32?(32-fa.fov)*10:0)+(tl<8?(8-tl)*40:0)+(tl>28?(tl-28)*40:0)+t*0.03;   /* (the nearest place that takes the course in without a wide lens) */
    if(s<bs){ bs=s; best={E:E,T:fa.target,fov:fa.fov}; } }
  if(!best){ E=[T0[0]-dx*400,h,T0[2]-dz*400]; fa=fitAt(c.PS,E,T0,c.asp,SPBOX,18,90); best={E:E,T:fa.target,fov:fa.fov}; bs=5e4; }
  fa=fitAt(c.P,best.E,best.T,c.asp,SPBOX,16,90);
  var r={eye:best.E,target:fa.target,fov:Math.min(80,fa.fov*c.zoom),az:ph,pit:tiltOf(best.E,fa.target),fits:fa.fits,over:fa.over,k:q,j:j}, sv=spSee(c,r.eye,r.target,r.fov);
  r.gl=glare(c.L,r.eye,r.target,r.fov,c.asp)+near(c.L,r.eye,r.target,r.fov,c.asp); r.st=sv.st; r.bank=sv.bank; r.lake=sv.lake;
  r.g=bs+r.gl*0.6+(1-r.st)*900-r.bank*120+r.lake*2500+(r.fits?0:1e5*(1+r.over)); r.good=r.fits&&r.gl<150&&r.st>=(q<SPQ?0.5:0.3)&&r.lake<0.06&&r.pit>=11&&r.pit<=30; r.x=58+q*SPH.length+j; return r;
}
function speedway(c,o){
  var nq=SPQ+2, n=nq*SPH.length, X=o.x|0, i, r, LS;   /* (the eight places across the infield, then one from each end of it, turned 20 degrees toward the stand) */
  if(o.list){ LS=[]; for(i=0;i<n;i++) LS.push(spLens(c,Math.floor(i/SPH.length),i%SPH.length)); return LS; }
  if(X>=58&&X<58+n) r=spLens(c,Math.floor((X-58)/SPH.length),(X-58)%SPH.length);
  else { var q0=(c.h>>>9)%nq, j0=(c.h>>>5)%SPH.length, k, r0=null; for(k=0;k<n;k++){ i=((q0+k)%nq)*SPH.length+(j0+Math.floor(k/nq))%SPH.length; r=spLens(c,Math.floor(i/SPH.length),i%SPH.length); if(!r0||r.g<r0.g) r0=r; if(r.good&&r.bank) break; } if(!(r.good&&r.bank)) r=r0; }   /* (no lens named: the round's own, else the next good one that shows a banked turn, else the best) */
  return {eye:r.eye,target:r.target,fov:r.fov,az:r.az,pit:r.pit,closed:false,k:r.k,glare:+r.g.toFixed(1),sky:0,out:0,back:0,edge:false,stad:false,speed:true,day:c.look.night===false,cx:c.B.cx,cz:c.B.cz,fc:[c.SC[0],c.SC[1]-40],x:r.x,st:+r.st.toFixed(2),bank:r.bank};
}

function aim(V,o){
  o=o||{}; var cp=coursePts(V); if(!cp) return null;
  var look=(V.layout&&V.layout.look)||{}, P=cp.P, B=obb(P), h=hashS((o.sib>0&&o.anchor)||o.key||""), asp=o.aspect||16/9, i;   /* (o.anchor: the season's first round on this very course: its order of lenses, so its own choice is the one the later nights look away from) */
  var around=String(look.around||""), stad=cp.kind==="stadium"||/^stadium/.test(around), speed=!stad&&(cp.kind==="hybrid"||around==="beach-speedway");
  var cy=0; for(i=0;i<P.length;i++) cy+=P[i][1]; cy/=Math.max(1,P.length);
  var roof=stad?roofOf(V):null, HALO=null;
  var TRK=false; if(stad&&VW.K) try{ var kd=VW.K.kindOf(look); TRK=!!(kd&&kd.shape==="track"); if(kd&&kd.board==="halo"){ var FH=(V.layout&&V.layout.layout&&V.layout.layout.floor)||[-66,66,-48,32], WH=FH[1]-FH[0], DH=FH[3]-FH[2];
    HALO={cx:(FH[0]+FH[1])/2,cz:(FH[2]+FH[3])/2,rx:WH*0.30,rz:DH*0.38,yb:Math.max(24,VW.K.profileOf(kd).PR.roof[3]*0.62),h:11}; } }catch(e){ HALO=null; }   /* (r3d-stadium-bowl.js: the halo's ring of screens over the floor) */
  var c={P:P,B:B,h:h,look:look,stad:stad,cy:cy,asp:asp,roof:roof,
    pit:stad?36+((h>>>4)%4)*1.5:speed?37+((h>>>4)%4):29+((h>>>4)%5), vfov:stad?40:speed?38:36,
    box:stad?[-0.88,0.88,-0.56,0.64]:[-0.86,0.86,-0.60,0.60]};
  /* the side: across the long axis, from one side or the other (the round's own number), turned up to 30 degrees; where floodlights would blind that lens, the next of the
     ten (the other turns, then the other side) that they do not */
  var L=(stad||speed||look.night)?lampsOf(V):null, BD=stad?boardsOf(V):null, s0=(h&1)?1:-1, t0=(h>>>1)%5, best=null, bs=1e9, k, nk=stad?16:10, k0=stad?(h>>>9)%nk:0;
  c.up=14+((h>>>13)%4)*5;   /* (an open stadium's lens: 14 to 29 m over its stands' top, by the round) */
  var BY=stad&&V.world&&V.world.ctx&&V.world.ctx.bowlY, DT=0, RY=0;
  if(BY){ for(k=0;k<4;k++){ var rm=rimOf(BY,B.cx,B.cz,k<2?(k?1:-1):0,k<2?0:(k>2?1:-1)); if(rm.d>DT) DT=rm.d; if(rm.y>RY) RY=rm.y; } }   /* (the stands' back edge: as far out as the top of the stands is, on any side; RY: their highest top) */
  c.DT=DT; c.RY=RY;
  if(stad&&BY&&DT>0&&RY>4){ c.BY=BY; c.L=L; c.BD=BD; c.HALO=HALO; c.TRK=TRK; c.BOXI=TRK?[-0.93,0.93,-0.93,0.42]:INBOX; if(TRK||HALO){ c.P=edgePts(V)||P; c.PS=sub(c.P,200); } else c.PS=sub(P,160); c.zoom=1+((h>>>17)%3)*0.05; return inside(c,o); }   /* (a stadium: from inside, above) */
  if(speed||(cp.kind==="hybrid"&&!(BY&&DT>0&&RY>4))){ var FL=(V.layout&&V.layout.layout&&V.layout.layout.floor)||[-150,90,-40,125]; c.L=L; c.PS=sub(P,160); c.zoom=1+((h>>>17)%3)*0.05; c.SC=[(FL[0]+FL[1])/2,(FL[2]+FL[3])/2+40]; return speedway(c,o); }   /* (the speedway: from the infield, low, toward the grandstand) */
  /* o.x 10 and up: one lens of the grid, the same for every round of a place: place q of the 16 round the course (over its first long side and its second, turned -30 to +30
     degrees; the last six over its ends, turned -20 to +20: outdoors from x 40 on; eight more over its corners, from a long side turned 45 or 60 degrees either way: outdoors x 58 to 81, in a stadium x 42 to 57)
     and step j, steeper by 0, 7 or 14 degrees (where woods end near the course: 0, 9 or 18; in a stadium: nearer): art/tracks/index.json x, which the
     photo tool chose, of the good lenses, as the one that looks most unlike the other years' pictures of the place. o.list: the whole grid, each lens weighed as below */
  if((o.x|0)>=10||o.list){
    var W1=!stad&&!speed?woodsOf(V,P):null, e1=!!(W1&&W1.edge), F1=V.scene&&V.scene.fog, PX=stad?[1,0.68]:e1?[0,9,18]:[0,7,14], p0=c.pit, LS=[], om1=1e9, n1, q1, j1, r1, NQ=24;   /* (a stadium's
       lens hangs at its own height whatever the pitch: there the steps are how far back over the stands it hangs, all the way or two thirds of it) */
    var one=function(q,j){ c.end=q>=10&&q<16; c.sd=q<10?(q<5?1:-1):q<16?(q<13?1:-1):(q<20?1:-1); c.tn=(q<10?((q%5)-2)*15:q<16?(((q-10)%3)-1)*20:[-60,-45,45,60][q%4])*D2R; if(stad) c.near=PX[j]; else c.pit=p0+PX[j];
      var r=shot(V,c), gl=glare(L,r.eye,r.target,r.fov,asp), sk=BY&&DT>0?skyOf(BY,DT,roof,r.eye,r.target,r.fov,asp):0, ou=e1?outOf(W1,cy,hazeOf(F1,P,r.eye),r.eye,r.target,r.fov,asp):0;
      var bk=BD&&BD.length?backOf(BD,r.eye,r.target,r.fov,asp):0;
      r.k=q; r.sky=sk; r.out=ou; r.bk=bk; r.g=gl+sk*3000+ou*2000+bk*20000+(bk>=0.004?1000:0)+(r.fits?0:1e5*(1+r.over)); r.good=gl<450&&sk<=0.03&&bk<0.004&&r.fits; r.x=10+q*PX.length+j; return r; };
    if(!o.list){ n1=(o.x|0)-10; r1=one(Math.floor(n1/PX.length)%NQ,n1%PX.length); c.pit=p0;
      return {eye:r1.eye,target:r1.target,fov:r1.fov,az:r1.az,pit:r1.pit,closed:!!roof,k:r1.k,glare:+r1.g.toFixed(1),sky:+(r1.sky||0).toFixed(3),out:+(r1.out||0).toFixed(3),back:+(r1.bk||0).toFixed(3),
        edge:e1,stad:!!stad,cx:B.cx,cz:B.cz}; }
    for(q1=0;q1<NQ;q1++) for(j1=0;j1<PX.length;j1++){ r1=one(q1,j1); LS.push(r1); if(r1.good&&r1.out<om1) om1=r1.out; }
    if(e1&&om1<1e9) for(q1=0;q1<LS.length;q1++) if(LS[q1].out>Math.max(0.03,om1+0.05)) LS[q1].good=false;   /* (as for the round's own lens: little more of the plain than the best) */
    c.pit=p0; return LS;
  }
  /* outdoors, where the woods end in a straight edge near the course: past it lie the plain and its fields, drawn for a lens on the ground (their stripes, seen from the air, fan out like
     rays). Every place round the course, each also looking down 9, 18 and 27 degrees more steeply, is weighed by how much of the plain it shows (outOf); the round's own place and the least
     steep lens is taken if it shows little more of the plain than the best (0.05 of the picture): so the rounds of one place each keep their own view */
  if(o.x>0) c.pit+=Math.min(5,o.x|0)*2;
  var W=!stad&&!speed?woodsOf(V,P):null, edge=!!(W&&W.edge), F=V.scene&&V.scene.fog, pit0=c.pit, PS=edge?[0,9,18,27]:[0], ok=false, j, CS=edge?[]:null, om=1e9;
  /* o.sib: how many earlier rounds of the season ride this very course (two nights in one stadium): those keep their lens; this one takes, of the good ones, the one that looks from
     furthest round from theirs (so no two rounds have the same picture). Every lens is then weighed, not only the first good one. o.x: the round's variant (art/tracks/index.json x:
     where its own lens made a picture like another round's, of another year at the same place: the next lens further round, as many times, and 2 degrees steeper, up to 10) */
  var X=Math.max(0,Math.min(9,o.x|0)), SIB=Math.max(0,o.sib|0)+X, seen=SIB?[]:null;
  for(k=0;k<nk&&(!ok||SIB);k++){ var q=(k0+k)%nk; c.end=q>=10; c.sd=q<10?(q<5?s0:-s0):(q<13?s0:-s0); c.tn=q<10?((((t0+q)%5)-2)*15)*D2R:((((t0+q)%3)-1)*20)*D2R;   /* (sixteen places round a stadium, ten over a place's long sides: the round's own first; from one end where the sides cannot take in the course) */
    for(j=0;j<PS.length;j++){ c.pit=pit0+PS[j];
      var r=shot(V,c), gl=glare(L,r.eye,r.target,r.fov,asp), sk=BY&&DT>0?skyOf(BY,DT,roof,r.eye,r.target,r.fov,asp):0, ou=edge?outOf(W,cy,hazeOf(F,P,r.eye),r.eye,r.target,r.fov,asp):0;
      var bk=BD&&BD.length?backOf(BD,r.eye,r.target,r.fov,asp):0;   /* (a screen's back before the lens: a dark slab; where it is more than a sliver, the lens loses to every good one) */
      var g=gl+sk*3000+ou*2000+bk*20000+(bk>=0.004?1000:0)+(r.fits?0:1e5*(1+r.over));   /* (a lens that cannot take in the whole course: only if none can, the one that leaves the least out) */
      r.k=q; r.sky=sk; r.out=ou; r.bk=bk; r.g=g; r.good=gl<450&&sk<=0.03&&bk<0.004&&r.fits;   /* (450: a bank of lights at the edge of the picture, its glow and no more; 0.03: a corner of sky at the very top and no more) */
      if(seen) seen.push(r);
      if(!ok&&g<bs){ bs=g; best=r; }
      if(CS) CS.push(r); else if(r.good) ok=true; } }
  if(CS){ for(j=0;j<CS.length;j++) if(CS[j].good&&CS[j].out<om) om=CS[j].out;
    if(om<1e9){ for(j=0;j<CS.length;j++) if(CS[j].good&&CS[j].out<=Math.max(0.03,om+0.05)){ best=CS[j]; bs=best.g; break; } } }
  /* (where no other good lens looks from at least 30 degrees further round, of those that take in the whole course the one with the least glare that does, one that sees no sky first:
     a second night under the same lights looks from where the first did not, a little more glare and all) */
  if(SIB&&best){ var used=[best], m, u, s, dd, MIN=30*D2R, tol=CS?Math.max(0.03,om+0.05):1e9;
    var far=function(r){ var d=1e9; for(u=0;u<used.length;u++) d=Math.min(d,Math.abs(Math.atan2(Math.sin(r.az-used[u].az),Math.cos(r.az-used[u].az)))); return d; };
    for(m=0;m<SIB;m++){ var pk=null, bd=-1, pg=1e18;
      for(j=0;j<seen.length;j++){ s=seen[j]; if(!s.good||used.indexOf(s)>=0||(CS&&s.out>tol)) continue; dd=far(s); if(dd>bd){ bd=dd; pk=s; } }
      if(bd<MIN){ for(j=0;j<seen.length;j++){ s=seen[j]; if(!s.fits||used.indexOf(s)>=0||(CS&&s.out>tol)||far(s)<MIN) continue; dd=s.g+(s.sky>0.03?1e6:0); if(dd<pg){ pg=dd; pk=s; } } }
      if(!pk) break; used.push(pk); }
    best=used[used.length-1]; bs=best.g; }
  c.pit=pit0;
  return {eye:best.eye,target:best.target,fov:best.fov,az:best.az,pit:best.pit,closed:!!roof,k:best.k,glare:+(best.g!=null?best.g:bs).toFixed(1),sky:+(best.sky||0).toFixed(3),out:+(best.out||0).toFixed(3),back:+(best.bk||0).toFixed(3),edge:edge,
    stad:!!stad,cx:B.cx,cz:B.cz};
}

/* the photo's haze (a linear fog: outdoors): it starts at the course's nearest point (never nearer than the place's own) and thickens slowly out to the horizon -> {n, f} (null: no linear fog) */
function hazeOf(F,P,E){
  if(!F||!F.isFog||!P||!P.length) return null; var d0=1e9, d1=0, i;
  for(i=0;i<P.length;i++){ var dx=P[i][0]-E[0], dy=P[i][1]-E[1], dz=P[i][2]-E[2], d=Math.sqrt(dx*dx+dy*dy+dz*dz); if(d<d0) d0=d; if(d>d1) d1=d; }
  return {n:Math.max(F.near,d0*0.92),f:Math.max(F.far,d1*4.2)};
}
/* the air of a photograph from the air: the game's air is made for a lens a few metres over the dirt (the far hills fade at a few hundred metres); a lens 600 m up and
   back looks through all of it and saw the course white. For the one frame of the photograph the air starts at the course's near edge and thickens out to the
   horizon (the far side of the course a little hazy, the land beyond it more and more); the trees' own air (r3d-trees.js uHz) stretches the same way and is half as thick; a night
   stadium's air (FogExp2: the glow round the floodlights) is left as it is. Three things made for a lens on the ground are not drawn in it: the falling rain (a streak
   across the screen in the picture's own pixels, r3d-weather.js: from the air the wet dirt, the puddles and the grey sky tell the rain), the far wood's cut-out
   (r3d-outdoor.js "treeline": the edge of the woods on the horizon, a paper strip seen from above) and the haze wall round the place ("haze": a band 1.3 km out that the
   ground lens sees edge-on, a veil over everything from up here). -> a function that puts it all back (called in the same task as the frame: no other view ever sees it) */
/* an open stadium's land round it, for the one frame of the photograph: its outside view (r3d-stadium-view.js "mx-view": the city's strips and a sector of dark ground, made for a lens in
   the seats) is stretched seen from the air (its lamps run out in long rays) and past it, and past the stands' back, there is nothing (the sky's own colour showed under them); a dark
   disc of land 420 m round lies just under the floor instead -> a function that takes it away again (null: no mesh to make it like) */
function landOf(sc,A){
  var src=sc.getObjectByName("mx-view");
  var plain=function(o){ var p=o&&o.geometry&&o.geometry.attributes&&o.geometry.attributes.position, gp=o&&o.geometry&&Object.getPrototypeOf(o.geometry);
    return !!(o&&o.isMesh&&!o.isInstancedMesh&&!o.isSkinnedMesh&&o.material&&o.material.isMeshBasicMaterial&&p&&!p.isInterleavedBufferAttribute&&gp&&Object.prototype.hasOwnProperty.call(gp,"setIndex")); };
  if(!plain(src)){ src=null; sc.traverse(function(o){ if(!src&&plain(o)) src=o; }); }
  if(!src) return null;
  var n=48, R=420, y=-0.7, Q=[A.cx,y,A.cz], I=[], i;
  for(i=0;i<n;i++){ var t=i/n*Math.PI*2; Q.push(A.cx+Math.cos(t)*R,y,A.cz+Math.sin(t)*R); I.push(0,1+(i+1)%n,1+i); }
  var G=new (Object.getPrototypeOf(src.geometry).constructor)(), m=src.material.clone();
  G.setAttribute("position",new src.geometry.attributes.position.constructor(new Float32Array(Q),3)); G.setIndex(I);
  m.map=null; m.alphaMap=null; m.transparent=false; m.opacity=1; m.depthWrite=true; m.depthTest=true; m.fog=!A.inside; m.side=2; m.vertexColors=false; m.userData={}; m.color.setHex(0x101217); m.needsUpdate=true;
  var M=new src.constructor(G,m); M.name="mx-photo-land"; M.frustumCulled=false; M.renderOrder=-6; sc.add(M);
  return function(){ sc.remove(M); G.dispose(); m.dispose(); };
}
/* the speedway's infield at night, for the one frame of the photograph: its grass (r3d-world.js speedway, one plane 1500 m wide in vertex colours) was one even green under the lights, a flat
   plate. The light of the light towers round the course (their lamps, "mx-glows" bulbs 25 to 36 m up) falls in pools 20 m past each tower toward the floor's middle; between them and out
   toward the oval the grass goes dark and a little cooler (its colours times 0.18 + 0.9 x the pools' light) -> a function that puts the colours back (null: no such grass, or a day) */
function shadeOf(sc,A){
  var gr=null, TW=[], fc=A.fc||[A.cx,A.cz];
  sc.traverse(function(o){ var g=o.geometry, m=o.material, p=g&&g.parameters; if(!gr&&o.isMesh&&!o.isInstancedMesh&&m&&m.vertexColors&&m.isMeshLambertMaterial&&p&&p.width>=1000&&p.height>=600&&g.attributes.color) gr=o; });
  sc.traverse(function(o){ if(o.name!=="mx-glows"||!o.isInstancedMesh) return; var K=o.geometry.attributes.aKind, M=o.instanceMatrix.array, j, k, x, y, z, nw;
    for(j=0;j<o.count;j++){ if(!K||K.array[j]>0.5) continue; x=M[j*16+12]; y=M[j*16+13]; z=M[j*16+14]; if(y<25||y>36) continue; nw=true; for(k=0;k<TW.length;k++) if(Math.abs(TW[k][0]-x)+Math.abs(TW[k][1]-z)<4) nw=false; if(nw) TW.push([x,z]); } });
  if(!gr||(TW.length<3&&!A.day)) return null;
  var CA=gr.geometry.attributes.color, PA=gr.geometry.attributes.position, C0=CA.array.slice(0), i, k, PL=TW.map(function(t){ var dx=fc[0]-t[0], dz=fc[1]-t[1], d=Math.sqrt(dx*dx+dz*dz)||1; return [t[0]+dx/d*20,t[1]+dz/d*20]; });
  var hs=function(a,b){ var v=Math.sin(a*127.1+b*311.7)*43758.5453; return v-Math.floor(v); }, vn=function(x,z){ var ix=Math.floor(x), iz=Math.floor(z), u=x-ix, w=z-iz; u=u*u*(3-2*u); w=w*w*(3-2*w);
    return (hs(ix,iz)*(1-u)+hs(ix+1,iz)*u)*(1-w)+(hs(ix,iz+1)*(1-u)+hs(ix+1,iz+1)*u)*w; };
  for(i=0;i<PA.count;i++){ var x=PA.getX(i), z=PA.getZ(i), s=0, f;
    if(TW.length>=3){ for(k=0;k<PL.length;k++){ var qx=(x-PL[k][0])/52, qz=(z-PL[k][1])/52; s+=Math.exp(-qx*qx-qz*qz); }
      f=Math.min(1,0.18+0.9*s); CA.array[i*3]=C0[i*3]*f*(0.75+0.25*f); CA.array[i*3+1]=C0[i*3+1]*f*(0.875+0.125*f); CA.array[i*3+2]=C0[i*3+2]*f; }
    else { s=0.65*vn(x/190+3.1,z/190+0.6)+0.35*vn(x/80+7.3,z/80+1.7); s=clamp((s-0.36)/0.26,0,1); f=0.56+0.44*s*s*(3-2*s);   /* (a day: the shade of the clouds drifting over the infield, 80 to 400 m across, a little bluer) */
      CA.array[i*3]=C0[i*3]*f*(0.9+0.1*f); CA.array[i*3+1]=C0[i*3+1]*f*(0.95+0.05*f); CA.array[i*3+2]=C0[i*3+2]*f; } }
  CA.needsUpdate=true; A.mid=TW.length>=3?0.25:0.3;
  return function(){ CA.array.set(C0); CA.needsUpdate=true; };
}
function air(V,A,P){
  var sc=V&&V.scene, undo=[]; if(!sc||!A) return function(){};
  var F=sc.fog, k=1, hz=hazeOf(F,P,A.eye), W=typeof window!=="undefined"?window:null, open=!!(A.stad&&!A.closed&&!A.inside), RX=V.renderer, ex0=RX?RX.toneMappingExposure:1;
  if(RX) undo.push(function(){ RX.toneMappingExposure=ex0; });   /* (the frame's own exposure, whatever expose or calm made of it) */
  if(open||(A.stad&&A.inside&&!A.closed)){ try{ var un=landOf(sc,A); if(un) undo.push(un); }catch(e){} }   /* (from the stands too: past the open end of a horseshoe the lens saw the sky under the floor) */
  /* a lens inside a stadium (2026-12-28): the stands lit for the photograph. In the race they are a calm dark mass (r3d-crowd.js: the light on the people x 0.45) behind the track, and the
     night's blue air (FogExp2) swallows the far stands; for this one frame the people get INK times their light, the air a third of its thickness, and the frame its exposure (draw: expose) */
  if(A.speed){   /* (the speedway: the cones of haze under its lamps (r3d-stadium-speedway.js bank, kind 2), made for a lens on the ground, are white strokes from up here: left out of the photograph) */
    sc.traverse(function(o){ var K=o.name==="mx-glows"&&o.geometry&&o.geometry.attributes, ka=K&&K.aKind, am=K&&K.aAmp; if(!ka||!am) return; var sv=am.array.slice(0), j;
      for(j=0;j<ka.count;j++) if(ka.array[j]>1.5&&ka.array[j]<2.5) am.array[j]=0; am.needsUpdate=true; undo.push(function(){ am.array.set(sv); am.needsUpdate=true; }); });
    try{ var un2=shadeOf(sc,A); if(un2) undo.push(un2); }catch(e){} }
  if(A.inside||A.speed){ var R=V.renderer, e0=R?R.toneMappingExposure:1; if(R) undo.push(function(){ R.toneMappingExposure=e0; });
    if(F&&F.isFogExp2){ var d0=F.density; F.density=d0*0.3; undo.push(function(){ F.density=d0; }); }
    var CU=[]; sc.traverse(function(o){ var m=o.material, u=m&&m.uniforms; if(u&&u.uGainC&&!u.uGain&&CU.indexOf(u.uGainC)<0) CU.push(u.uGainC); });
    var CV=CU.map(function(u){ return u.value; }); undo.push(function(){ CU.forEach(function(u,i){ u.value=CV[i]; }); });
    A.ink=A.speed?1.6:INK; A.crowd=function(f){ CU.forEach(function(u,i){ u.value=CV[i]*f; }); }; A.crowd(A.ink);   /* (the speedway's stand is lit for its 350 m already, r3d-stadium-speedway.js gainC: a little more) */
    /* the sky over an open stadium keeps the night's own darkness (and a dusk its colour) whatever the frame's exposure: its own film (r3d-sky.js uK, uFilm) is turned down as much as the
       exposure goes up (the sky's light goes as uK to the power uFilm.y) */
    var SK=null; sc.traverse(function(o){ var m=o.material; if(!SK&&m&&m.userData&&m.userData.skyU&&m.userData.skyU.uK) SK=m.userData.skyU; });
    if(SK&&R){ var k0=SK.uK.value, py=1/Math.max(0.3,SK.uFilm&&SK.uFilm.value?SK.uFilm.value.y:1); undo.push(function(){ SK.uK.value=k0; });
      A.sky=function(){ SK.uK.value=k0*Math.pow(e0/Math.max(0.05,R.toneMappingExposure),py); }; } else A.sky=null; }
  /* the woods in their own order for the picture (r3d-cull.js cullOff, the same picture: "a card's blending replaces"): the copies it draws nearest first are made in the frame that first
     needs them, and the frame's vertex state is set up before they exist (three.js keeps it for that shader): from a lens that has just come a long way the woods were not there, only their
     shade on the ground */
  if(W&&!W.__mxCullOff){ W.__mxCullOff=true; undo.push(function(){ W.__mxCullOff=false; }); }
  if(hz){ var fn=F.near, ff=F.far; k=clamp((hz.f-hz.n)/Math.max(1,ff-fn),0.2,8); F.near=hz.n; F.far=hz.f; undo.push(function(){ F.near=fn; F.far=ff; }); }
  sc.traverse(function(o){
    if((o.name==="mx-rain"||o.name==="treeline"||o.name==="haze"||(open&&o.name==="mx-view"))&&o.visible){ o.visible=false; undo.push(function(){ o.visible=true; }); }
    var m=o.material, U=m&&m.uniforms&&m.uniforms.uHz, u=U&&U.value;
    if(hz&&u&&u.isVector4){ var ob=o.onBeforeRender, x0=u.x, y0=u.y, z0=u.z, last=null;   /* (the trees' own air, in step with the fog and half as thick: r3d-trees.js sets it again before every frame, so after that) */
      o.onBeforeRender=function(){ if(ob) ob.apply(this,arguments); u.x=Math.max(u.x,hz.n); if(u.y!==last){ u.y*=k; u.z*=0.5; last=u.y; } };
      undo.push(function(){ o.onBeforeRender=ob; u.x=x0; u.y=y0; u.z=z0; }); }
  });
  return function(){ for(var j=undo.length-1;j>=0;j--) try{ undo[j](); }catch(e){} undo.length=0; };
}

/* ---------------- the drawing ---------------- */
/* the photograph's exposure (a lens inside a stadium): the frame is measured (a 96 x 54 copy) and drawn again until its middle brightness is 0.31 (the owner's measure: sRGB, 0 to 1; 0.28 to 0.36
   wanted), its dirt not burnt (the brightest 3 parts in 100 of the lower third under 0.9) and its stands' middle at least 0.14 (the people lit once more where they are not) -> the last numbers */
var LC=null;
function lumOf(cv){
  var w=96, h=54, k=LC||(LC=doc.createElement("canvas")), gx, d, n=w*h, a=new Float32Array(n), i, y, top=[], gr=[], all=[];
  k.width=w; k.height=h; gx=k.getContext("2d"); gx.drawImage(cv,0,0,w,h); d=gx.getImageData(0,0,w,h).data;
  for(i=0;i<n;i++){ y=(0.2126*d[i*4]+0.7152*d[i*4+1]+0.0722*d[i*4+2])/255; all.push(y); if(i<n/3) top.push(y); else if(i>=n*2/3) gr.push(y); }
  var q=function(L,p){ L.sort(function(u,v){ return u-v; }); return L.length?L[Math.min(L.length-1,Math.floor(L.length*p))]:0; };
  return {mid:q(all,0.5),top:q(top,0.5),hi:q(gr,0.97)};
}
function expose(V,cv,A){
  var R=V.renderer, s=null, it, f, e, kc=1; if(!R||!cv) return null;
  for(it=0;it<4;it++){ try{ s=lumOf(cv); }catch(err){ return null; } e=R.toneMappingExposure;
    f=clamp(Math.pow((A.mid||0.31)/Math.max(0.02,s.mid),1.3),0.6,2.4); if(s.hi>0.04&&s.hi*Math.pow(f,0.7)>0.9) f=Math.min(f,Math.pow(0.9/s.hi,1/0.7));
    var more=s.top<0.14&&kc<2.2&&A.crowd&&!A.speed; if(Math.abs(f-1)<0.05&&!more) break;   /* (the speedway's upper third is its sky: its stand is not measured there) */
    if(more){ kc*=1.45; A.crowd(A.ink*kc); } R.toneMappingExposure=e*f; if(A.sky) A.sky(); V.advance(0); }
  return s;
}
/* a photograph by day from the air (2026-12-28, the owner: mx-1986 round 5 "less haze, trees not white"): a pale land under a low sun came out milky, its silver-leaved trees white;
   never brighter than 0.40 in the middle (the owner's measure): the frame is drawn again a little darker where it is (the exposure is put back with the air) -> the last numbers */
function calm(V,cv){
  var R=V.renderer, s=null, it; if(!R||!cv) return null;
  for(it=0;it<3;it++){ try{ s=lumOf(cv); }catch(err){ return null; } if(s.mid<=0.405||it===2) break;
    R.toneMappingExposure*=clamp(Math.pow(0.38/s.mid,1.5),0.6,1); V.advance(0); }
  return s;
}
function loadScript(src){ return new Promise(function(res,rej){ var s=doc.createElement("script"); s.src=src; s.async=true; s.onload=function(){ res(); }; s.onerror=function(){ if(s.parentNode) s.parentNode.removeChild(s); rej(new Error("load "+src)); }; doc.head.appendChild(s); }); }
/* the season's file and its traced tracks (layouts.js trackFile), as the pages load them */
function season(sid){
  var D=g.MXWarData&&g.MXWarData[sid];
  var p=D?Promise.resolve(D):loadScript(BASE+"data/"+sid+".js").then(function(){ var d=g.MXWarData&&g.MXWarData[sid]; if(!d) throw new Error("no season "+sid); return d; });
  return p.then(function(D){ var f=null; try{ f=MX.Layouts&&MX.Layouts.trackFile?MX.Layouts.trackFile(sid):null; }catch(e){ f=null; }
    if(!f||(g.MXWarTracksSX&&g.MXWarTracksSX[sid])) return D; return loadScript(BASE+f).then(function(){ return D; },function(){ return D; }); });
}
/* how many earlier rounds of season D ride the very course of its i-th round (layouts.js pick: the same place, the same year) -> 0, 1, ... */
function sibOf(D,i,first){   /* how many earlier rounds of the season ride this very course (first: the index of the first of them, -1 where none) */
  var P=MX.Layouts&&MX.Layouts.pick, R=D&&D.rounds, n=0, j0=-1, id, j, c; if(!P||!R||!R[i]) return first?-1:0;
  try{ c=R[i]; id=P(D.series,D.year,c.n||i+1,c,null,1).layout.id; for(j=0;j<i;j++){ c=R[j]; if(c&&P(D.series,D.year,c.n||j+1,c,null,1).layout.id===id){ n++; if(j0<0) j0=j; } } }catch(e){ return first?-1:0; }
  return first?j0:n;
}
/* the hidden view: made the first time a picture is drawn, given back by release() */
var VW={v:null,p:null,host:null,w:0,h:0,pr:0,sw:"",K:null};
function view(w,h){
  if(VW.v&&!VW.v.lost&&!VW.v.disposed){ if(VW.w!==w||VW.h!==h){ VW.w=w; VW.h=h; VW.host.style.width=w+"px"; VW.host.style.height=h+"px"; } return Promise.resolve(VW.v); }
  if(VW.p) return VW.p;
  var imp=null; try{ imp=new Function("u","return import(u)"); }catch(e){ return Promise.reject(e); }
  var KP=Promise.all([imp(new URL(BASE+"r3d-stadium-kinds.js",g.location.href).href),imp(new URL(BASE+"r3d-stadium-shape.js",g.location.href).href)]).then(function(a){ VW.K={kindOf:a[0].kindOf,profileOf:a[1].profileOf}; },function(){ VW.K=null; });   /* (the stadium's kind: where Atlanta's halo hangs, aim) */
  VW.p=Promise.all([imp(new URL(BASE+"race3d.js",g.location.href).href),KP]).then(function(mm){ var m=mm[0];
    VW.p=null; if(!m||!m.supported||!m.supported()) throw new Error("no 3D here");
    var hs=doc.createElement("div"); hs.setAttribute("aria-hidden","true"); hs.className="mx-tshot";
    hs.style.cssText="position:fixed;left:-40000px;top:0;width:"+w+"px;height:"+h+"px;overflow:hidden;pointer-events:none;opacity:0";
    doc.body.appendChild(hs); VW.host=hs; VW.w=w; VW.h=h;
    var V=m.create(hs,{onLap:nop,onFinish:nop,fight:nop,lost:function(){ release(); },shown:nop,slow:nop,finShot:nop});
    /* the TV's sharp upscale (r3d-upscale.js) stays off in this hidden view: its self-test belongs to a race at its gate (it would freeze the chooser and keep its verdict for this
       device, measured on a picture from the air), and the picture is drawn at its own size, as the pictures that come with the game */
    try{ var up=V.renderer&&V.renderer.__mxUp; if(up&&up.ok&&up.setLevel){ up.tested=up.tested||{ran:false,level:"off",why:"the photo view"}; up.setLevel("off","the photo view"); } }catch(e){}
    VW.v=V; return V;
  },function(e){ VW.p=null; throw e; });
  return VW.p;
}
/* (at once, also in the middle of a picture: the view's own steps stop on a disposed view, and the picture is not drawn) */
function release(){ var V=VW.v; VW.v=null; VW.pr=0; VW.sw=""; if(V){ try{ V.camHook=null; if(V.renderer&&V.renderer.debug) V.renderer.debug.checkShaderErrors=false; V.dispose(); }catch(e){} }   /* (a shader still being made when the view goes asks for a log nobody has any more) */ if(VW.host&&VW.host.parentNode) VW.host.parentNode.removeChild(VW.host); VW.host=null; }
/* the files the new world asks for (its pictures: crowd, trees, sky, dirt) have come when nothing new has arrived for a while (Resource Timing: no patching of the page) */
var RES={t:0,on:false};
function watchRes(){ if(RES.on) return; RES.on=true; RES.t=Date.now(); try{ new g.PerformanceObserver(function(){ RES.t=Date.now(); }).observe({type:"resource",buffered:false}); }catch(e){} }
function quiet(min,max){ var t0=Date.now(); return new Promise(function(res){ (function chk(){ var n=Date.now(); if((n-t0>=min&&n-RES.t>=min)||n-t0>=max) res(); else setTimeout(chk,120); })(); }); }
/* the men at the gate: the round's own entry (rule 1: real names, numbers and team colours), as the solo page dresses them (art.js mk) */
function gateOf(D,c){
  var R=D.riders||[], E=c&&c.entry&&c.entry.length?c.entry:R.map(function(x,k){ return k; }), A=MX.Art, out=[], k;
  for(k=0;k<E.length&&out.length<40;k++){ var r=R[E[k]]; if(!r) continue; var m=A&&A.mk?A.mk(r.bike):["#c8c8c8","#16161c"];
    out.push({s:out.length,color:m[0],accent:m[0]==="#f2f4f8"?"#183a8c":(m[1]==="#0b0a12"?"#16161c":"#f2f2f6"),num:r.num!=null?r.num:"",name:r.name||""}); }
  if(!out.length) out.push({s:0,color:"#c8c8c8",accent:"#16161c",num:"",name:""});
  return out;
}
var Q=Promise.resolve();
/* one round's picture: o = {w, h, pr, type, q, url (a data URL, else a Blob), t (the times of its steps), x (the round's variant, aim), quiet (ms with nothing new arriving), live (a page drawing for itself: the world built
   step by step and its shaders compiled in parallel, as the game builds a race, so the page stays live), wanted() (asked when its turn comes: false = not drawn after all)} */
function draw(sid,i,o){
  o=o||{}; var w=o.w||960, h=o.h||540, tm=o.t||{}, t0=Date.now(), lap=function(k){ var n=Date.now(); tm[k]=n-t0; t0=n; }, skip=function(V){ if((o.wanted&&!o.wanted())||(V&&(VW.v!==V||V.disposed||V.lost))) throw new Error("not wanted"); };
  var job=Q.then(function(){ skip(); t0=Date.now(); return season(sid); }).then(function(D){ lap("season");
    var c=D.rounds&&D.rounds[i]; if(!c) throw new Error("no round "+sid+" "+i);
    watchRes();
    return view(w,h).then(function(V){
      lap("view"); if(V.stop) V.stop(); V.camHook=null;
      var race={series:D.series,year:D.year,round:c.n||i+1,cal:c,len:20,lapT:0,rl:1,riders:gateOf(D,c)};
      return Promise.resolve(o.live&&V.prepareWorld?V.prepareWorld(race):0).then(nop,nop).then(function(){ skip(V);
        V.setRace(race); var wp=o.live&&V.warm?V.warm():null;
        if(V.stop) V.stop(); if(V.setModel) V.setModel(null); if(V.flightStop) V.flightStop("photo"); if(V.preStop) V.preStop();
        lap("build"); return Promise.resolve(wp).then(nop,nop); }).then(function(){ skip(V);
        var sb=sibOf(D,i), a0=sb?sibOf(D,i,true):-1, ao={key:keyOf(sid,i),anchor:a0>=0?keyOf(sid,a0):null,aspect:w/h,sib:sb,x:o.x};
        if(o.choose){ ao.list=true; ao.x=o.choose(aim(V,ao))|0; ao.list=false; }   /* (the photo tool's own choice of the grid's lenses: the game never asks) */
        var A=aim(V,ao); if(!A) throw new Error("no aim"); tm.x=ao.x|0; tm.k=A.k; tm.glare=A.glare; tm.sky=A.sky; tm.out=A.out; tm.back=A.back; tm.edge=A.edge; tm.pit=A.pit; tm.roof=A.closed; tm.lens=[A.eye,A.target,A.fov];
        V.camHook=function(){ return {eye:A.eye,target:A.target,fov:A.fov}; }; V.__tsA=A;
        var pr=o.pr||1; if(VW.pr!==pr||VW.sw!==w+"x"+h){ VW.pr=pr; VW.sw=w+"x"+h; if(V.fixPR) V.fixPR(pr); if(V.resize) V.resize(); }
        lap("aim"); return quiet(o.quiet||900,o.maxWait||7000); }).then(function(){
        lap("wait"); skip(V); var cv=V.renderer&&V.renderer.domElement; if(!cv) throw new Error("no canvas");
        var back=air(V,V.__tsA,(coursePts(V)||{}).P), du=null, bp=null;   /* (the frame, its pixels and the air put back: one task) */
        try{ V.advance(0.02); var ex=V.__tsA.inside||V.__tsA.speed?expose(V,cv,V.__tsA):calm(V,cv); if(ex){ tm.mid=+ex.mid.toFixed(3); tm.top=+ex.top.toFixed(3); } lap("draw");
          if(o.url){ du=cv.toDataURL(o.type||"image/png",o.q); lap("encode"); }
          else bp=new Promise(function(res,rej){ cv.toBlob(function(b){ if(b) res(b); else rej(new Error("no picture")); },o.type||"image/webp",o.q||0.86); });
        } finally { back(); }
        return du!=null?du:bp;
      });
    });
  });
  Q=job.then(nop,nop); return job;
}

/* ---------------- the page's own sharp pictures ---------------- */
/* A round whose sharp picture does not come with the game (art/tracks/b/ has the season openers'; every round has its small one, art/tracks/s/) is drawn here once, when a chooser
   rests on it, and kept in this device's storage (IndexedDB "mxwar-trackshot": at most KEEP pictures, the oldest go first); the same camera and the same drawing as the pictures that
   come with the game. Not drawn: no IndexedDB, Data Saver on, Classic 2D or Fire TV Lite chosen in Settings (or Auto on a device the game marked too slow for 3D), or a race view of the page alive (two 3D worlds at once are too much for
   a phone's or a Fire TV's memory: "The entire app just shut off on the Fire Stick"). */
var DBN="mxwar-trackshot", OS="pics", KEEP=160, DBP=null, URLS={}, FMT=null;
function db(){
  if(DBP) return DBP;
  DBP=new Promise(function(res){ try{ var rq=g.indexedDB.open(DBN,1); rq.onupgradeneeded=function(){ try{ rq.result.createObjectStore(OS); }catch(e){} }; rq.onsuccess=function(){ res(rq.result); }; rq.onerror=function(){ res(null); }; rq.onblocked=function(){ res(null); }; }catch(e){ res(null); } });
  return DBP;
}
function tx(mode,fn){ return db().then(function(d){ if(!d) return null; return new Promise(function(res){ try{ var t=d.transaction(OS,mode), out=fn(t.objectStore(OS)); t.oncomplete=function(){ res(out&&"result" in out?out.result:true); }; t.onerror=t.onabort=function(){ res(null); }; }catch(e){ res(null); } }); }); }
function pkey(k){ return VER+"|"+k; }
/* the kept picture of round k ("sx-2025-01"; x: its variant, aim) -> Promise(object URL | null); nothing is drawn */
function kept(sid,i,x){
  var k=keyOf(sid,i)+(x>0?"~"+(x|0):""); if(URLS[k]) return Promise.resolve(URLS[k]); if(!g.indexedDB||!g.URL||!g.URL.createObjectURL) return Promise.resolve(null);
  return tx("readonly",function(s){ return s.get(pkey(k)); }).then(function(v){ if(!v||!v.b) return null; if(!URLS[k]) URLS[k]=g.URL.createObjectURL(v.b); return URLS[k]; },function(){ return null; });
}
function put(k,b){ return tx("readwrite",function(s){ s.put({b:b,t:Date.now()},pkey(k)); }).then(function(){
  return tx("readonly",function(s){ return s.getAllKeys?s.getAllKeys():null; }); }).then(function(keys){ if(!keys) return;
  var old=keys.filter(function(x){ return String(x).indexOf(VER+"|")!==0; }); if(!old.length&&keys.length<=KEEP) return;   /* (an older version's pictures, another lens: never shown again, let go at once) */
  return tx("readonly",function(s){ return s.getAll(); }).then(function(vals){ if(!vals) return; var L=keys.map(function(x,j){ return [x,old.indexOf(x)>=0?-1:(vals[j]&&vals[j].t||0)]; }).sort(function(a,b){ return a[1]-b[1]; }).slice(0,Math.max(old.length,keys.length-KEEP));
    return tx("readwrite",function(s){ L.forEach(function(x){ s.delete(x[0]); }); }); }); }).then(nop,nop); }
function fmt(){ if(FMT) return FMT; FMT="image/jpeg"; try{ var c=doc.createElement("canvas"); c.width=c.height=2; if(String(c.toDataURL("image/webp")).indexOf("data:image/webp")===0) FMT="image/webp"; }catch(e){} return FMT; }
function canDraw(){
  try{
    if(!g.indexedDB||!g.URL||!g.URL.createObjectURL) return false;
    var cn=g.navigator&&g.navigator.connection; if(cn&&cn.saveData) return false;
    var party=/\/firestick\//.test(String(g.location.pathname)), gx=null, slow=null;   /* (the Party TV's own Graphics choice, else the solo page's, with its mark of a device too slow for 3D) */
    try{ gx=g.localStorage.getItem(party?"bg_mxwar_tvgfx":"bg_mxwar_gfx"); slow=party?null:g.localStorage.getItem("bg_mxwar_gfx_slow2"); }catch(e){ gx=null; } if(gx==="2d"||gx==="lite"||(slow&&(!gx||gx==="auto"))) return false;
    var a=g.__mxv3, b=g.__mxpv3; if((a&&!a.lost&&!a.disposed)||(b&&!b.lost&&!b.disposed)) return false;
  }catch(e){ return false; }
  return true;
}
/* the picture's pixel ratio: the chooser fills the screen; 960 x 540 at 1 to 2 times as many pixels as the screen needs (a TV: at most 1.5, 1440 x 810: its one frame then needs
   about as much memory as two of its race's 960 x 540 pictures, not four) */
function prOf(){ var d=g.devicePixelRatio||1, W=Math.max(g.innerWidth||960,(g.innerHeight||540)*16/9), tv=!!(doc&&doc.documentElement&&doc.documentElement.hasAttribute("data-tv"));
  return clamp(W*d/960,1,tv?1.5:2); }
var BUSY=0;
/* the sharp picture of the i-th round of season sid (x: its variant) -> Promise(object URL | null). wanted(): asked before the drawing starts (the chooser has moved on: not drawn) */
function sharp(sid,i,wanted,x){
  x=x>0?x|0:0;
  return kept(sid,i,x).then(function(u){
    if(u) return u; if(!canDraw()) return null; var k=keyOf(sid,i)+(x?"~"+x:""); BUSY++;
    return draw(sid,i,{w:960,h:540,pr:prOf(),type:fmt(),q:0.82,x:x,live:true,quiet:700,maxWait:9000,wanted:function(){ return canDraw()&&(!wanted||wanted()); }}).then(function(b){
      BUSY--; if(!b||!b.size) return null; if(!URLS[k]) URLS[k]=g.URL.createObjectURL(b); put(k,b); return URLS[k];
    },function(){ BUSY--; return null; });
  });
}
MX.TrackShot={aim:aim,draw:draw,sharp:sharp,kept:kept,release:release,busy:function(){ return BUSY>0; },season:season,key:keyOf,hash:hashS,obb:obb,ver:VER,skyOf:skyOf,view:function(){ return VW.v; },air:air,expose:expose,lum:lumOf};   /* (view, air, expose, lum: the photo tool) */
})(typeof window!=="undefined"?window:globalThis);
