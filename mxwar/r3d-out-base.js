/* MOTOCROSS WAR 3D - THE OUTDOOR WORLD, common parts (moved out of r3d-outdoor.js as they were): small helpers, photos, the dress of a venue, the survey of the track, a real place's ground plan. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import "./venues.js";
import {lin,mixc,clamp} from "./r3d-util.js";
import {moodOf} from "./r3d-mood.js";   /* light and air team: the hour and the weather of this round */
import {soilTone,soilRich} from "./r3d-dirt-light.js";   /* dirt team: the soils drawn together as a camera does */
import {trackTone} from "./r3d-marks.js";   /* number 29: what stands at a real place */
export const GL=typeof window!=="undefined"?window:globalThis, MXG=GL.MXWar, CO=()=>MXG.Course, PI=Math.PI, TAU=PI*2;
export const lum=c=>c[0]*0.3+c[1]*0.59+c[2]*0.11, sat=(c,k)=>{ const l=lum(c); return [l+(c[0]-l)*k,l+(c[1]-l)*k,l+(c[2]-l)*k]; }, mul=(c,k)=>[c[0]*k,c[1]*k,c[2]*k], v3of=c=>new THREE.Vector3(c[0],c[1],c[2]);
export const hashS=s=>{ let h=2166136261>>>0; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; };

/* ---------------- the photographs: one texture per picture, kept for the page (a world's end frees only the GPU copy) ---------------- */
const PICS={};
export function photo(file,onload){
  let t=PICS[file]; if(!t){ t=PICS[file]=new THREE.Texture(); t.name=file; t.flipY=false; t.premultiplyAlpha=true; t.colorSpace=THREE.NoColorSpace; t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true;
    const D=t.userData={cb:[],ok:false,bad:false}, url=new URL("./"+file,import.meta.url).href; let n=0;
    /* no picture: nothing is drawn of it, the race goes on; but it is asked for again (four times, then at every new world): Party Mode has no offline copy, and one lost file left the stands empty for the evening */
    D.get=()=>{ if(D.ok) return; D.bad=false; const im=new Image(), done=()=>{ if(D.ok) return; t.image=im; t.needsUpdate=true; D.ok=true; D.cb.splice(0).forEach(f=>{ try{ f(im); }catch(e){} }); };
      im.onload=()=>{ if(im.decode) im.decode().then(done,done); else done(); }; im.onerror=()=>{ D.bad=true; if(n<4) setTimeout(D.get,[1000,3000,8000,20000][n++]); }; im.src=url; };
    D.get(); }
  else if(t.userData.bad) t.userData.get();
  if(onload){ if(t.userData.ok&&t.image) onload(t.image); else t.userData.cb.push(onload); }
  return t; }

/* ---------------- the venue's look: the palette the dirt (r3d-track.js), the light (r3d-look.js) and this file share ---------------- */
export function dress(C,look){
  const vl=MXG.Venues.look(look.venue,look.city,look.state), V=vl.row;
  look.vl=vl; look.trk=[V.d[0],V.d[1],V.d[2],"#"+new THREE.Color(V.d[2]).multiplyScalar(0.42).getHexString()];
  look.trk=soilTone(trackTone(vl.key,look.year||0,look.trk)||look.trk,look);   /* (number 29: a place's own dirt) */
  look.worn0=mixc(sat(lin(V.d[0]),0.85),lin(V.g[1]),0.16);   /* (the light the ground throws back is reckoned from this one: r3d-outdoor.js) */
  const D0=soilRich(lin(look.trk[0]),true,0.62), D1=soilRich(lin(look.trk[1]),false,0.62);   /* (verdict 6: the paths were the venue's raw colour, white as snow at Pala beside a dark track: now the track's own dirt, darkened as r3d-track.js darkens it, GROUND_DK) */
  look.worn=mixc(sat(D0,0.85),lin(V.g[1]),0.16);   /* the worn ground along the fences: the dirt's dry tone, a little of the grass */
  look.edge=mul(mixc(D1,D0,0.50),0.96); look.bare=mul(look.edge,1/0.6);   /* (number 30 D: r3d-track.js lets its shoulders run out in look.bare x 0.6: that is look.edge, the very dirt the land carries on with: no edge of a polygon shows) */
  { const M=moodOf(look); if(M.dirtK<1){ look.trk=look.trk.map(c=>"#"+new THREE.Color(c).multiplyScalar(M.dirtK).getHexString()); look.worn=mul(look.worn,M.dirtK); look.edge=mul(look.edge,M.dirtK); look.bare=mul(look.edge,1/0.6); } }   /* (the day's light and weather: a wet day's soil is darker) */
  return vl; }

/* ---------------- the course seen from the land: how far to the nearest edge, the edge's own side ---------------- */
export function survey(C){
  const cell=12, H=new Map(), X=[], Z=[], Y=[], W=[], S=[], NX=[], NZ=[], TL=[], key=(i,j)=>(i+2048)*4096+(j+2048), st=Math.max(1,Math.round(1.5/C.ds));
  const put=(x,z,y,w,s,th,tl)=>{ NX.push(-Math.sin(th)); NZ.push(Math.cos(th)); TL.push(tl||0); const k=key(Math.floor(x/cell),Math.floor(z/cell)); let L=H.get(k); if(!L) H.set(k,L=[]); L.push(X.length); X.push(x); Z.push(z); Y.push(y); W.push(w); S.push(s); };
  for(let i=0;i<C.N;i+=st) put(C.x[i],C.z[i],C.y[i],C.hw[i],i*C.ds,C.th[i],C.tilt?C.tilt[i]:0); const nL=X.length;
  if(C.S&&C.S.n) for(let i=0;i<C.S.n;i+=st) put(C.S.x[i],C.S.z[i],C.S.y[i]||0,C.S.hw[i],-1,C.S.th[i],0);
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,cx=0,cz=0; for(let k=0;k<X.length;k++){ x0=Math.min(x0,X[k]); x1=Math.max(x1,X[k]); z0=Math.min(z0,Z[k]); z1=Math.max(z1,Z[k]); if(k<nL){ cx+=X[k]/nL; cz+=Z[k]/nL; } }
  const G={X,Z,Y,W,S,NX,NZ,TL,nL,x0,x1,z0,z1,cx,cz,i:-1};
  /* the distance from (x, z) to the nearest edge of the dirt within rm metres (else a big number); skipS: ignore the section within skipL (26) m of that loop distance; G.i = the sample */
  G.d=function(x,z,rm,skipS,skipL){ const ci=Math.floor(x/cell), cj=Math.floor(z/cell), r=Math.ceil((rm+9)/cell); let best=1e9, bi=-1;
    for(let a=-r;a<=r;a++) for(let b=-r;b<=r;b++){ const L=H.get(key(ci+a,cj+b)); if(!L) continue; for(let q=0;q<L.length;q++){ const k=L[q]; if(skipS!=null&&S[k]>=0){ let ds=Math.abs(S[k]-skipS); ds=Math.min(ds,C.L-ds); if(ds<(skipL||26)) continue; }
      const dx=X[k]-x, dz=Z[k]-z, d=Math.sqrt(dx*dx+dz*dz)-W[k]; if(d<best){ best=d; bi=k; } } }
    G.i=bi; return best; };
  /* the track's height beside (x, z), between the two nearest samples */
  G.yAt=function(x,z){ const k=G.i, n=X.length; let y=Y[k]; const nb=k<nL?[(k+1)%nL,(k-1+nL)%nL]:[k+1<n?k+1:k,k-1>=nL?k-1:k];
    for(const j of nb){ if(j===k) continue; const ex=X[j]-X[k], ez=Z[j]-Z[k], L2=ex*ex+ez*ez||1, t=((x-X[k])*ex+(z-Z[k])*ez)/L2; if(t>=0&&t<=1){ y=Y[k]+(Y[j]-Y[k])*t; break; } } return y+(TL[k]?TL[k]*clamp((x-X[k])*NX[k]+(z-Z[k])*NZ[k],-1.15*W[k],1.15*W[k]):0); };   /* (a lane that lies across a hillside: its low side is lower) */
  return G; }

/* ---------------- a real place: MXWar.Site.ground(id) (site.js) when the layout names one. Course metres: x east, z south; heights in the course's own datum ---------------- */
/* (number 30 D) the traced roads are LINES with a width (w metres): each stretch becomes a strip. They were filled like fields: at High Point, Southwick and Pala a grey tarmac plain lay where the grass is */
function roadStrips(l){ const o=[]; for(const q of l){ const p=q.p||q, w=Math.max(4.5,q.w||6)/2; for(let i=0;i+1<p.length;i++){ const a=p[i], b=p[i+1], dx=b[0]-a[0], dz=b[1]-a[1], n=Math.hypot(dx,dz)||1, ux=dx/n*w, uz=dz/n*w, r=[[a[0]-ux*0.5-uz,a[1]-uz*0.5+ux],[b[0]+ux*0.5-uz,b[1]+uz*0.5+ux],[b[0]+ux*0.5+uz,b[1]+uz*0.5-ux],[a[0]-ux*0.5+uz,a[1]-uz*0.5-ux]], X=r.map(c=>c[0]), Z=r.map(c=>c[1]); o.push({p:r,x0:Math.min(...X),x1:Math.max(...X),z0:Math.min(...Z),z1:Math.max(...Z)}); } } return o; }
export function siteOf(C){ const id=C.layout&&C.layout.site, S=MXG.Site; let D=null; try{ D=id&&S&&S.ground?S.ground(id):null; }catch(e){} if(!D||typeof D.height!=="function") return null; const B=D.box||[-400,400,-400,400];
  /* outside the measured box: the edge's own height, easing into the mean of the edge and a gentle roll, so the land runs on to the horizon */
  let mean=0; for(let i=0;i<40;i++){ const t=(i%10)/9, s=i/10|0; mean+=D.height(s===0?B[0]:s===1?B[1]:B[0]+(B[1]-B[0])*t,s===2?B[2]:s===3?B[3]:B[2]+(B[3]-B[2])*t)/40; }
  const out=(x,z)=>Math.hypot(x<B[0]?B[0]-x:x>B[1]?x-B[1]:0,z<B[2]?B[2]-z:z>B[3]?z-B[3]:0);
  const L=k=>Array.isArray(D[k])?D[k]:[], poly=k=>L(k).map(q=>Array.isArray(q)?{p:q}:q).filter(q=>q&&q.p&&q.p.length>2).map(q=>{ let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; q.p.forEach(p=>{ x0=Math.min(x0,p[0]); x1=Math.max(x1,p[0]); z0=Math.min(z0,p[1]); z1=Math.max(z1,p[1]); }); return Object.assign({},q,{x0,x1,z0,z1}); });
  return {id,h:(x,z)=>D.height(x,z),out,mean,box:B,woods:poly("woods"),trees:L("trees"),water:poly("water"),build:L("build"),road:roadStrips(L("road")),park:poly("park"),crowd:poly("crowd"),camp:poly("camp")}; }
export const inPoly=(q,x,z)=>{ if(x<q.x0||x>q.x1||z<q.z0||z>q.z1) return false; let c=false; const p=q.p; for(let i=0,j=p.length-1;i<p.length;j=i++) if((p[i][1]>z)!==(p[j][1]>z)&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0]) c=!c; return c; };
/* polygons painted into a coarse sheet of cells (0..255), then read softly: where the woods are, the water, the roads */
function paintPolys(list,x0,z0,cell,w,h,val){ const M=new Uint8Array(w*h); list.forEach(q=>{ const v=val?val(q):255, p=q.p; for(let j=Math.max(0,Math.floor((q.z0-z0)/cell));j<=Math.min(h-1,Math.ceil((q.z1-z0)/cell));j++){ const z=z0+j*cell, xs=[]; for(let i=0,k=p.length-1;i<p.length;k=i++) if((p[i][1]>z)!==(p[k][1]>z)) xs.push((p[k][0]-p[i][0])*(z-p[i][1])/(p[k][1]-p[i][1])+p[i][0]); xs.sort((a,b)=>a-b); for(let i=0;i+1<xs.length;i+=2) for(let a=Math.max(0,Math.ceil((xs[i]-x0)/cell));a<=Math.min(w-1,Math.floor((xs[i+1]-x0)/cell));a++) if(v>M[j*w+a]) M[j*w+a]=v; } });
  return (x,z)=>{ const u=(x-x0)/cell, v=(z-z0)/cell, i=Math.floor(u), j=Math.floor(v); if(i<0||j<0||i>=w-1||j>=h-1) return 0; const fu=u-i, fv=v-j, k=j*w+i; return ((M[k]*(1-fu)+M[k+1]*fu)*(1-fv)+(M[k+w]*(1-fu)+M[k+w+1]*fu)*fv)/255; }; }
export const sheetOf=(G,list,m,cell,val)=>list.length?paintPolys(list,G.x0-m,G.z0-m,cell,Math.ceil((G.x1-G.x0+2*m)/cell)+1,Math.ceil((G.z1-G.z0+2*m)/cell)+1,val):()=>0;
