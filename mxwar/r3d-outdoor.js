/* MOTOCROSS WAR 3D - THE OUTDOOR WORLD (brief 112, the CEO: "the outdoor track needs to actually look like the outdoor track ... the same trees, the same everything ... people watching along the
   track everywhere"). Every national looks like its own place: the lie of the land, the dirt, the ground, the trees, the horizon and the sky come from venues.js (researched numbers), the trees and the
   people are photographs (tree-atlas.js, crowd-atlas.js: pictures made in our own studio) on upright cards that turn to the lens.
   r3d-world.js calls dress(C, look) first (the venue's palette for the dirt too) and outdoorSteps(C, look, q, root, ctx) (a generator: short steps, nothing long) -> {cx, cz, frame, after}.
   WHAT IS DRAWN (one draw call each): the land (a grid that is fine round the track and coarse to the horizon) with a painted GROUND MAP (worn dirt along the fences, forest floor, the shade of every
   tree and of the crowd: no extra call for a shadow), the ridges on the horizon, a far line of real trees, the trees and bushes, the people, the fences with everything parked behind them, the sky,
   the clouds, the sun. The old world used eleven.
   PEOPLE: a line along the whole fence on both sides, two or three deep at jumps, corners, the start and the finish, groups on the hillsides. A person's card shows the one of five photographed views
   that fits the angle between where he looks and the lens (mirrored for the other side); he follows the leader with his eyes and has his arms up when somebody flies near him (vertex shader only).
   NOTHING STANDS IN THE LENS: at every camera cut after() hides the trees and heads between the lens and the track for that whole shot (never during it: nothing pops). Brief 84: the director says where the
   shot's riders will ride until its end (r3d-cams.js way()): people, fences, trees, tents and flags anywhere between the lens and that way are gone for the shot, also those that stand between two lanes.
   A REAL PLACE (brief 117: layout.site, MXWar.Site.ground(id)): the ground is the venue's own laser-measured ground, carried on beyond the measured box to the horizon; the trees fill its traced woods,
   the people its real banks, with its ponds, houses, roads and car parks (whatever is not traced yet comes from venues.js); without a measured ground the land is a simple shape of the venue's kind.
   Nothing is allocated per frame. Original art only; the names on the banners are the game's own. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import "./venues.js";
import "./tree-atlas.js";
import "./crowd-atlas.js";
import {lin,mixc,clamp,sstep,fbm,pfbm,vnoise,canvas,rngf,getAniso} from "./r3d-util.js";
import {WIND,GLSL_WIND,windKnock} from "./r3d-props.js";   /* brief 93: the wind, the gusts of the pack, the knocks */
import {exitPlan,laneParts} from "./r3d-exitgate.js";   /* number 13: the lane the riders leave by */
import {soilTiles} from "./r3d-track.js";   /* number 30 D: the same loose dirt beside the track as on its edge */
import {pitches,campSteps,campers} from "./r3d-camp.js";   /* brief 118: the campground the lens flies over before the race */
const GL=typeof window!=="undefined"?window:globalThis, MXG=GL.MXWar, CO=()=>MXG.Course, PI=Math.PI, TAU=PI*2;
const lum=c=>c[0]*0.3+c[1]*0.59+c[2]*0.11, sat=(c,k)=>{ const l=lum(c); return [l+(c[0]-l)*k,l+(c[1]-l)*k,l+(c[2]-l)*k]; }, mul=(c,k)=>[c[0]*k,c[1]*k,c[2]*k], v3of=c=>new THREE.Vector3(c[0],c[1],c[2]);
const hashS=s=>{ let h=2166136261>>>0; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; };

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
  look.worn=mixc(sat(lin(V.d[0]),0.85),lin(V.g[1]),0.16);   /* the worn ground along the fences: the dirt's dry tone, a little of the grass */
  look.edge=mul(mixc(lin(V.d[1]),lin(V.d[0]),0.50),0.96); look.bare=mul(look.edge,1/0.6);   /* (number 30 D: r3d-track.js lets its shoulders run out in look.bare x 0.6: that is look.edge, the very dirt the land carries on with: no edge of a polygon shows) */
  return vl; }

/* ---------------- the course seen from the land: how far to the nearest edge, the edge's own side ---------------- */
function survey(C){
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
function siteOf(C){ const id=C.layout&&C.layout.site, S=MXG.Site; let D=null; try{ D=id&&S&&S.ground?S.ground(id):null; }catch(e){} if(!D||typeof D.height!=="function") return null; const B=D.box||[-400,400,-400,400];
  /* outside the measured box: the edge's own height, easing into the mean of the edge and a gentle roll, so the land runs on to the horizon */
  let mean=0; for(let i=0;i<40;i++){ const t=(i%10)/9, s=i/10|0; mean+=D.height(s===0?B[0]:s===1?B[1]:B[0]+(B[1]-B[0])*t,s===2?B[2]:s===3?B[3]:B[2]+(B[3]-B[2])*t)/40; }
  const out=(x,z)=>Math.hypot(x<B[0]?B[0]-x:x>B[1]?x-B[1]:0,z<B[2]?B[2]-z:z>B[3]?z-B[3]:0);
  const L=k=>Array.isArray(D[k])?D[k]:[], poly=k=>L(k).map(q=>Array.isArray(q)?{p:q}:q).filter(q=>q&&q.p&&q.p.length>2).map(q=>{ let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; q.p.forEach(p=>{ x0=Math.min(x0,p[0]); x1=Math.max(x1,p[0]); z0=Math.min(z0,p[1]); z1=Math.max(z1,p[1]); }); return Object.assign({},q,{x0,x1,z0,z1}); });
  return {id,h:(x,z)=>D.height(x,z),out,mean,box:B,woods:poly("woods"),trees:L("trees"),water:poly("water"),build:L("build"),road:roadStrips(L("road")),park:poly("park"),crowd:poly("crowd"),camp:poly("camp")}; }
const inPoly=(q,x,z)=>{ if(x<q.x0||x>q.x1||z<q.z0||z>q.z1) return false; let c=false; const p=q.p; for(let i=0,j=p.length-1;i<p.length;j=i++) if((p[i][1]>z)!==(p[j][1]>z)&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0]) c=!c; return c; };
/* polygons painted into a coarse sheet of cells (0..255), then read softly: where the woods are, the water, the roads */
function paintPolys(list,x0,z0,cell,w,h,val){ const M=new Uint8Array(w*h); list.forEach(q=>{ const v=val?val(q):255, p=q.p; for(let j=Math.max(0,Math.floor((q.z0-z0)/cell));j<=Math.min(h-1,Math.ceil((q.z1-z0)/cell));j++){ const z=z0+j*cell, xs=[]; for(let i=0,k=p.length-1;i<p.length;k=i++) if((p[i][1]>z)!==(p[k][1]>z)) xs.push((p[k][0]-p[i][0])*(z-p[i][1])/(p[k][1]-p[i][1])+p[i][0]); xs.sort((a,b)=>a-b); for(let i=0;i+1<xs.length;i+=2) for(let a=Math.max(0,Math.ceil((xs[i]-x0)/cell));a<=Math.min(w-1,Math.floor((xs[i+1]-x0)/cell));a++) if(v>M[j*w+a]) M[j*w+a]=v; } });
  return (x,z)=>{ const u=(x-x0)/cell, v=(z-z0)/cell, i=Math.floor(u), j=Math.floor(v); if(i<0||j<0||i>=w-1||j>=h-1) return 0; const fu=u-i, fv=v-j, k=j*w+i; return ((M[k]*(1-fu)+M[k+1]*fu)*(1-fv)+(M[k+w]*(1-fu)+M[k+w+1]*fu)*fv)/255; }; }
const sheetOf=(G,list,m,cell,val)=>list.length?paintPolys(list,G.x0-m,G.z0-m,cell,Math.ceil((G.x1-G.x0+2*m)/cell)+1,Math.ceil((G.z1-G.z0+2*m)/cell)+1,val):()=>0;

/* ---------------- the land: heights on an uneven grid (fine round the track, coarse to the horizon) ---------------- */
function gridLines(a,b,f){ const n=Math.ceil((b-a)/f), o=[]; for(let i=0;i<=n;i++) o.push(a+(b-a)*i/n); const run=q=>{ let s=0, st=f*1.5; for(let k=0;k<9;k++){ s+=st; st*=q; } return s; }; let q=1.3; while(q<2.2&&run(q)<1250) q+=0.01; let st=f*1.5, l=a, r=b; for(let k=0;k<9;k++){ l-=st; r+=st; o.unshift(l); o.push(r); st*=q; } return Float64Array.from(o); }   /* (nine more lines each side, 1250 m out: the land meets the ridges, no gap) */
function* landSteps(C,G,V,q,SI,wet,out){
  /* (the cells are as fine as the number of triangles allows: a real course packs its lanes into 350 m and its banks need 5 m cells; no cell near the dirt may rise through it: m0) */
  const mf=SI?32:62, f=clamp(Math.sqrt((G.x1-G.x0+2*mf)*(G.z1-G.z0+2*mf)/(q.lite?3000:q.lo?(SI?4300:5800):q.rank>=2?12500:8800)),4.4,13), m0=f*1.42+0.4, xs=gridLines(G.x0-mf,G.x1+mf,f), zs=gridLines(G.z0-mf,G.z1+mf,f), nx=xs.length, nz=zs.length, H=new Float32Array(nx*nz), D=new Float32Array(nx*nz), IN=new Uint8Array(nx*nz);
  const P=[], st=3; for(let k=0;k<G.nL;k+=st) P.push(k); const nP=P.length; for(let k=G.nL;k<G.X.length;k+=st) P.push(k);
  const [bank,hill,roll,sideDeg,steep]=V.a, side=(sideDeg||-90)*PI/180, sx=Math.cos(side), sz=Math.sin(side), F=V.f, seed=(hashS(out.key)%97)*3.1;
  for(let j=0;j<nz;j++){ const z=zs[j];
    for(let i=0;i<nx;i++){ const x=xs[i], k=j*nx+i; let sw=0, sy=0, best=1e9, inn=false;
      for(let p=0;p<P.length;p++){ const a=P[p], dx=G.X[a]-x, dz=G.Z[a]-z, d2=dx*dx+dz*dz; if(!SI){ const w=1/(d2+2500); sw+=w; sy+=w*G.Y[a]; } if(d2<best) best=d2;
        if(p<nP){ const b=P[(p+1)%nP], za=G.Z[a], zb=G.Z[b]; if((za>z)!==(zb>z)&&x<(G.X[b]-G.X[a])*(z-za)/(zb-za)+G.X[a]) inn=!inn; } }
      let d=Math.sqrt(best)-5, base=SI?0:sy/sw, yT=base; if(d<64){ d=G.d(x,z,66); if(G.i>=0) yT=G.yAt(x,z); }
      if(SI){ let h=SI.h(x,z); if(!isFinite(h)) h=base; const e=SI.out(x,z); if(e>0){ const t=sstep(0,340,e); h=h*(1-t)+SI.mean*t+(fbm(x/170+seed,z/170,4)-0.45)*(roll*2.6+3)*sstep(0,260,e); } if(wet(x,z)>0.5) h-=0.9;
        /* (near the lap the cells lie well under the dirt, whatever the slope: the strip below carries the true ground there; beside the start straight a hand under it) */
        const onLap=d<m0+6&&G.S[G.i]>=0, t=sstep(m0,m0+(onLap?1.5:6),d); let y=onLap?Math.min(yT-0.9,h-0.35)*(1-t)+h*t:(yT-0.25)*(1-t)+h*t; if(!onLap&&h<y) y+=(h-y)*sstep(2.6,m0,d);
        H[k]=y; D[k]=d; IN[k]=inn?1:0; continue; }
      const ax=x-G.cx, az=z-G.cz, al=Math.hypot(ax,az)||1, cs=(ax*sx+az*sz)/al, n1=fbm(x/140+seed,z/140,4), n2=fbm(x/46+seed,z/46+9,3);
      let h=base+(n1-0.45)*roll*2.2, b=0;
      const nb=clamp((n2-0.3)*1.7,0.15,1.2), rise=sstep(m0,F==="bowl"?66:50,d);
      if(inn) b=bank*0.3*rise*nb; else if(F==="valley") b=bank*rise*(0.35+0.65*sstep(0.15,0.75,Math.abs(cs)))*(0.6+0.4*nb); else if(F==="bowl") b=bank*rise*(0.7+0.3*nb); else if(F==="slope"||F==="mount") b=bank*rise*(0.4+0.6*sstep(-0.3,0.5,cs))*(0.6+0.4*nb); else b=bank*rise*nb;
      let m=0;
      if(F==="mount"){ const dir=sstep(-0.12,0.5,cs), e=Math.max(0,d-24), rg=1-Math.abs(2*fbm(x/78+seed,z/78+3,3)-0.94), gl=1-Math.abs(2*fbm(x/34+3,z/34+seed,2)-0.75); m=hill*(1-Math.exp(-steep*e/hill))*dir*(0.62+0.56*rg)+sstep(30,130,d)*dir*(gl-0.5)*(6+hill*0.05)-6*sstep(40,320,d)*Math.max(0,-cs); if(inn) m=0; }
      else if(F==="slope") m=inn?0:hill*sstep(26,250,d)*sstep(-0.05,0.7,cs)-hill*0.22*sstep(40,300,d)*Math.max(0,-cs);
      else if(F==="valley") m=inn?0:hill*sstep(42,240,d)*sstep(0.2,0.8,Math.abs(cs))*(0.7+0.6*n1);
      else if(F==="bowl") m=inn?0:hill*sstep(48,230,d)*(0.65+0.7*n1);
      else if(F==="basin") m=hill*sstep(200,760,d)*sstep(-0.35,0.5,cs)*(0.5+n1);
      else m=inn?0:hill*sstep(60,300,d)*(n1*2.2-0.55);
      h+=m;
      const t=sstep(m0,54,d); H[k]=(yT-0.25)*(1-t)+h*t+b; D[k]=d; IN[k]=inn?1:0; }
    if(j%4===3) yield "land:"+j; }
  /* the ground AS DRAWN at (x, z): the grid's own triangles (feet, wheels of the parked cars and the cameras stand on what is seen) */
  const mk=L=>{ const n=Math.ceil((L[L.length-1]-L[0])/4)+1, T=new Int16Array(n); let i=0; for(let k=0;k<n;k++){ const v=L[0]+k*4; while(i<L.length-2&&L[i+1]<=v) i++; T[k]=i; } return T; }, TX=mk(xs), TZ=mk(zs);
  const at=(L,T,v)=>{ let i=T[clamp(((v-L[0])/4)|0,0,T.length-1)]; while(i<L.length-2&&v>=L[i+1]) i++; return i; };
  const cellY=(A,x,z)=>{ const i=at(xs,TX,x), j=at(zs,TZ,z), u=clamp((x-xs[i])/(xs[i+1]-xs[i]),0,1), v=clamp((z-zs[j])/(zs[j+1]-zs[j]),0,1), k=j*nx+i, a=A[k], b=A[k+1], c=A[k+nx], d=A[k+nx+1]; return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v); };
  yield "land:press";
  const Co=CO(), o={}, press=(x,z,top)=>{ const over=cellY(H,x,z)-top; if(over<=0) return; const i=at(xs,TX,x), j=at(zs,TZ,z), u=(x-xs[i])/(xs[i+1]-xs[i]), v=(z-zs[j])/(zs[j+1]-zs[j]), k=j*nx+i; if(u+v<=1) H[k]-=over; else H[k+nx+1]-=over; H[k+1]-=over; H[k+nx]-=over; };
  for(let r=0;r<3;r++) for(let s=0;s<C.L;s+=1.2){ const f=Co.frame(C,s,o); for(const u of [-1.12,-0.8,-0.4,0,0.4,0.8,1.12]){ const l=u*f.hw; press(f.x-Math.sin(f.th)*l,f.z+Math.cos(f.th)*l,Co.ground(C,s,clamp(l,-f.hw,f.hw))-(Math.abs(u)>1?0.16:0.12)); } }
  if(C.S&&C.S.n) for(let r=0;r<2;r++) for(let i=0;i<C.S.n;i+=2) for(let q=0,m=Math.ceil(C.S.hw[i]*2/2.6);q<=m;q++){ const l=(q/m*2-1)*C.S.hw[i]*1.02; press(C.S.x[i]-Math.sin(C.S.th[i])*l,C.S.z[i]+Math.cos(C.S.th[i])*l,(C.S.y[i]||0)-0.09); }
  /* THE STRIP beside a measured lane: 5 columns from under the dirt's shoulder out to the coarse cells, a row every 3.4 m: the true height of the ground (Site.ground), so banks and drops stand right beside the lane */
  let strip=null; if(SI){ yield "land:strip"; const st0=q.lo?3.5:2.6, n=Math.round(C.L/st0), st=C.L/n, NC=5, NR=new Uint8Array(n*2), SX=[], SZ=[], SY=[], SE=[]; for(let sd=0;sd<2;sd++){ const sg=sd?1:-1, AX=new Float32Array(n*NC), AZ=new Float32Array(n*NC), AY=new Float32Array(n*NC), AE=new Float32Array(n*NC); SX.push(AX); SZ.push(AZ); SY.push(AY); SE.push(AE);
      for(let i=0;i<n;i++){ const s=i*st, f=Co.frame(C,s,o), ii=Math.round(s/C.ds)%C.N, nx2=-Math.sin(f.th)*sg, nz2=Math.cos(f.th)*sg, at2=e=>[f.x+nx2*(f.hw+e),f.z+nz2*(f.hw+e)], tl=C.tilt?C.tilt[ii]*sg*f.hw:0, edge=Co.ground(C,s,sg*f.hw), foot=f.y+Math.min(0,tl)-0.55;
        let em=m0+1.6; const p3=at2(3), oth=G.d(p3[0],p3[1],15,s,16); NR[sd*n+i]=oth<13||Math.abs(f.k)>0.07?1:0; if(oth<1e8) em=Math.min(em,Math.max(0.95,(oth+3)/2-0.25)); if((f.k>0?1:-1)===sg){ const R=1/Math.max(1e-4,Math.abs(f.k)); em=Math.min(em,Math.max(0.95,R*0.97-f.hw)); }   /* (inside a hairpin the strips meet in its middle: no pit there) */
        for(let c=0;c<NC;c++){ const e=Math.min(em,[0.9,2.35,5,m0+0.5,m0+1.6][c]), p=at2(e), k=i*NC+c, w2=wet(p[0],p[1])>0.5, tr=SI.h(p[0],p[1]); AX[k]=p[0]; AZ[k]=p[1]; AE[k]=e; AY[k]=c===0?Math.min(edge+(foot-edge)*sstep(0,1,0.9/2.2),edge)-0.14:c===4&&em>m0+1.5?Math.min(tr,cellY(H,p[0],p[1]))-0.4:clamp(c===1?(tr<foot?foot-0.04:foot*0.45+0.1+tr*0.55):c===2?foot*0.12+tr*0.88:tr,f.y-14,f.y+14)   /* (where the ground falls away the bank starts at the foot of the dirt) */-(w2?0.5:0); if(em<=1) AY[k]=AY[i*NC]; }
        if(i%80===79) yield "land:strip"; } }
    /* a corner of the strip that lies on another piece of dirt (a hairpin, the start field) goes under it; so does a triangle's middle */
    const under=(x,z,y)=>{ const d=G.d(x,z,5), k=G.i; if(k<0||d>0.7) return y; if(G.S[k]<0) return Math.min(y,G.Y[k]-0.35); const la=(x-G.X[k])*G.NX[k]+(z-G.Z[k])*G.NZ[k]; return Math.min(y,Co.ground(C,G.S[k]+(x-G.X[k])*G.NZ[k]-(z-G.Z[k])*G.NX[k],clamp(la,-G.W[k],G.W[k]))-0.4); };
    for(let sd=0;sd<2;sd++){ const AX=SX[sd], AZ=SZ[sd], AY=SY[sd]; for(let i=0;i<n;i++) for(let c=1;c<NC;c++){ const k=i*NC+c; AY[k]=under(AX[k],AZ[k],AY[k]); } yield "land:strip";
      for(let i=0;i<n;i++){ const j=(i+1)%n; if(NR[sd*n+i]||NR[sd*n+j]) for(let c=1;c<NC;c++){ const a=i*NC+c, b=j*NC+c, a1=a-1, b1=b-1; let low=0; for(let q=0;q<16;q++){ const u=((q&3)+0.5)/4, v=((q>>2)+0.5)/4, w0=(1-u)*(1-v), w1=u*(1-v), w2=(1-u)*v, w3=u*v, mx=AX[a1]*w0+AX[a]*w1+AX[b1]*w2+AX[b]*w3, mz=AZ[a1]*w0+AZ[a]*w1+AZ[b1]*w2+AZ[b]*w3, my=Math.max(AY[a1],AY[a],AY[b1],AY[b])*0.35+(AY[a1]*w0+AY[a]*w1+AY[b1]*w2+AY[b]*w3)*0.65; low=Math.max(low,my-under(mx,mz,my)); } if(low>1e-3){ AY[a]-=low; AY[b]-=low; AY[a1]-=low; AY[b1]-=low; } } if(i%60===59) yield "land:strip"; } }
    strip={n,st,NC,SX,SZ,SY,SE}; }
  const stripY=(x,z)=>{ const d=G.d(x,z,m0+2), k=G.i; if(k<0||G.S[k]<0||d>m0+1.4||d<0.5) return -1e9; const dx=x-G.X[k], dz=z-G.Z[k], la=dx*G.NX[k]+dz*G.NZ[k], sd=la>0?1:0, Y=strip.SY[sd], ES=strip.SE[sd]; let u=(G.S[k]+dx*G.NZ[k]-dz*G.NX[k])/strip.st; u=((u%strip.n)+strip.n)%strip.n; const i=Math.floor(u)%strip.n, j=(i+1)%strip.n, fu=u-Math.floor(u), e=Math.abs(la)-G.W[k];
    const row=r=>{ const b=r*strip.NC; if(e>=ES[b+4]||e<ES[b]) return -1e9; let c=0; while(c<3&&e>=ES[b+c+1]) c++; const w=ES[b+c+1]-ES[b+c]; return w<1e-3?Y[b+c]:Y[b+c]+(Y[b+c+1]-Y[b+c])*(e-ES[b+c])/w; }; const a=row(i), b=row(j); return a<-1e8?b:b<-1e8?a:a+(b-a)*fu; };
  const hf=strip?(x,z)=>{ const y=cellY(H,x,z); if(cellY(D,x,z)>m0+8) return y; const t=stripY(x,z); return t>y?t:y; }:(x,z)=>cellY(H,x,z);
  Object.assign(out,{xs,zs,nx,nz,H,D,IN,seed,strip,cell:(x,z)=>cellY(H,x,z),hf,df:(x,z)=>cellY(D,x,z),inn:(x,z)=>IN[at(zs,TZ,z)*nx+at(xs,TX,x)]===1});
}

/* ---------------- where the woods are: one mask for the trees, the forest floor and the far canopy ---------------- */
function woodMask(V,seed,SI,G){ const w=V.w, thr=0.70-0.60*w, wild=w<0.15?()=>0:(x,z)=>sstep(thr-0.02,thr+0.05,fbm(x/88+7.3+seed,z/88+2.1,3));
  if(!(SI&&SI.woods.length)) return wild; const own=sheetOf(G,SI.woods.filter(q=>q.t!=="scrub"),330,5,q=>Math.round(120+135*clamp(q.d||0.8,0,1))); return (x,z)=>{ const e=SI.out(x,z); return e>0?Math.max(own(x,z),wild(x,z)*sstep(0,25,e)):own(x,z); }; }

/* ---------------- the trees and bushes ---------------- */
const KIND={ "douglas-fir":{v:["douglas-fir-1","douglas-fir-2"],con:1,t:[1.5,1.34,1.3]}, "white-pine":{v:["white-pine-1","white-pine-2"],con:0.8,t:[1.42,1.3,1.2]}, loblolly:{v:["loblolly-1","loblolly-2"],con:0.5,t:[1.4,1.22,1.0]},
  maple:{v:["maple-1","maple-2"],t:[0.98,0.96,0.95]}, oak:{v:["oak-1","oak-2"],t:[0.98,0.94,0.9]}, "live-oak":{v:["live-oak-1","live-oak-2"],t:[1.12,1.02,0.86]}, birch:{v:["birch-1"],t:[1,1,0.95]}, cottonwood:{v:["cottonwood-1"],t:[1,1,0.95]},
  sycamore:{v:["cottonwood-1"],t:[1.12,0.80,0.62]}, eucalyptus:{v:["eucalyptus-1"],t:[1.05,1.05,1.02]}, palm:{v:["palm-1"],t:[1.05,1.02,0.85]}, juniper:{v:["chaparral-1"],t:[0.62,0.74,0.6]},
  chaparral:{v:["chaparral-1"],t:[1.05,0.98,0.82],b:1}, sage:{v:["sage-1"],t:[1.12,1.08,1.0],b:1}, "willow-shrub":{v:["willow-shrub-1"],t:[1,1.02,0.9],b:1}, "dry-grass":{v:["dry-grass-1"],t:[1,1,1],b:1}, palmetto:{v:["willow-shrub-1"],t:[0.95,1.12,0.85],b:1} };
const BUSH={chaparral:1,sage:1,"willow-shrub":0.62,"dry-grass":0.5,palmetto:0.55};
function* plant(C,G,L,V,q,A,mask,res,SI,wet,rnd,lane){
  const T=[], lo=!!q.lo, k0=lo?1.32:q.rank>=2?0.92:1.1, dry=V.y===1, sp=V.t, tot=sp.reduce((s,t)=>s+t[1],0)||1, w=V.w;
  const lastV={}, add=(kind,x,z,h,far)=>{ const K=KIND[kind]||KIND.maple; let vi=(rnd()*K.v.length)|0; if(K.v.length>1&&vi===lastV[kind]&&rnd()<0.8) vi=(vi+1)%K.v.length; lastV[kind]=vi; const nm=K.v[vi], c=A[nm]; if(!c) return; const s=h/c[5], g=0.78+rnd()*0.36, hue=(rnd()-0.5)*0.2;   /* (number 30 outdoors: the next tree is the other picture, another size, another green) */
    if(C.exit&&(C.exit.near(x,z)<3.4+(K.b?0:h*0.10)||C.exit.yard(x,z))) return;   /* (number 13: the lane out) */
    T.push({x,z,y:L.hf(x,z)-(kind==="dry-grass"?h*0.36:Math.min(0.35,h*0.03)),c,w:c[4]*s*(0.88+rnd()*0.28),h:h,t:[K.t[0]*g*(1+hue),K.t[1]*g,K.t[2]*g*(1-hue)],m:rnd()<0.5,con:K.con||0,b:K.b?1:0,far:!!far}); };
  const free=(x,z)=>{ if(lane&&lane.near(x,z)<54) return false; if(SI) for(const w2 of SI.camp) if(inPoly(w2,x,z)) return vnoise(x*7.3,z*7.3)<0.05; for(const r of res) if((x-r.x)*(x-r.x)+(z-r.z)*(z-r.z)<r.r*r.r) return false; return true; };
  const REAL=SI&&(SI.woods.length||SI.trees.length);
  if(REAL){ /* its own woods, tree by tree inside their outlines, thinner where nobody looks closely; its single trees where they stand */
    const RX={pine:/pine|loblolly/,fir:/fir/,palm:/palm/,leaf:/maple|oak|birch|cotton|syca|euca/}, DEF={pine:[["white-pine",1,0,20]],fir:[["douglas-fir",1,0,34]],palm:[["palm",1,0,9]],leaf:[["oak",1,0,17],["maple",1,0,16]]};
    const kinds=t=>{ const r=RX[t], l=r?sp.filter(s=>r.test(s[0])):sp; return l.length?l:DEF[t]||DEF.leaf; }, one=l=>{ let u=rnd()*l.reduce((s,t)=>s+t[1],0); for(const t of l){ if(u<t[1]) return t; u-=t[1]; } return l[0]; };
    let sum=0; const st0=lo?6.6:5.2, area=q2=>{ let a=0; const p=q2.p; for(let i=0,j=p.length-1;i<p.length;j=i++) a+=p[j][0]*p[i][1]-p[i][0]*p[j][1]; return Math.abs(a/2); }; SI.woods.forEach(w2=>{ if(w2.t!=="scrub") sum+=area(w2)*clamp(w2.d||0.8,0.15,1)/(st0*st0)*0.62; }); const fat=Math.max(1,Math.sqrt(sum/(lo?3300:6200)));
    const thin=d=>d<55?1:d<130?0.62:0.36, bush=(V.u||[]).filter(b=>b[0]!=="dry-grass").concat(V.y?[]:[["willow-shrub",0.4]]);
    for(const w2 of SI.woods){ const sc=w2.t==="scrub", den=clamp(w2.d||0.8,0.15,1), l=sc?null:kinds(w2.t), step=sc?5.2*(lo?1.25:1)/Math.sqrt(den):st0*fat/Math.sqrt(den);
      for(let z=w2.z0;z<w2.z1;z+=step) for(let x=w2.x0;x<w2.x1;x+=step){ const px=x+rnd()*step, pz=z+rnd()*step, r1=rnd(), r2=rnd(); if(!inPoly(w2,px,pz)) continue; let d=L.df(px,pz); if(r1>thin(d)) continue; if(d<26) d=G.d(px,pz,30); if(d<(sc?2.4:2.9)||wet(px,pz)>0.3||lane&&SI.build.some(b=>Math.hypot(b[0]-px,b[1]-pz)<Math.max(b[2],b[3])*0.6+2)) continue;
        if(sc){ const b=bush[(r2*bush.length)|0]||["chaparral",0.4], K=KIND[b[0]]||KIND["willow-shrub"]; add(KIND[b[0]]?b[0]:"willow-shrub",px,pz,A[K.v[0]][5]*(BUSH[b[0]]||1)*(0.7+0.9*rnd()),false); } else { const s=one(l); add(s[0],px,pz,(w2.h||s[3])*(0.7+0.5*r2)*(d<6?0.82:1),d>110); } } yield "trees:wood"; }
    for(const t of SI.trees){ if(G.d(t[0],t[1],12)<1.2) continue; const s=one(kinds(t[3]||"leaf")); add(s[0],t[0],t[1],t[2]>2?t[2]:s[3],false); } }
  const pass=function*(d0,d1,step){ if(REAL&&d1<120) return; let nR=0; const x0=G.x0-d1, x1=G.x1+d1, z0=G.z0-d1, z1=G.z1+d1; if(!sp.length) return;
    for(let z=z0;z<z1;z+=step){ if(++nR%12===0) yield "trees:rows"; for(let x=x0;x<x1;x+=step){ const px=x+rnd()*step, pz=z+rnd()*step, r1=rnd(), r2=rnd(), r3=rnd(); let d=L.df(px,pz); if(d<d0-14||d>=d1||(REAL&&SI.out(px,pz)<4)||wet(px,pz)>0.2) continue; if(d<26) d=G.d(px,pz,30); if(d<d0||d>=d1) continue;
      const inn=L.inn(px,pz); let p=w<0.15?w*(d0>40?0.5:0.34)*(vnoise(px/60+3,pz/60)>0.45?1.6:0.3):mask(px,pz)*(w>0.6?0.96:0.85); if(inn) p*=w>0.6?0.42:0.3; if(r1>=p) continue;
      let u=r2*tot, s=sp[0]; for(const t of sp){ if(u<t[1]){ s=t; break; } u-=t[1]; }
      const h=s[3]*(0.7+0.5*r3)*(d<18&&w>0.6?0.9:1), cr=h*0.21; if(d<Math.max(s[2]*(w>0.6?1:0.9),cr+1.6)||!free(px,pz)) continue; add(s[0],px,pz,h,d0>90); } } };
  yield* pass(3,46,6.1*k0); yield* pass(46,118,10*k0); if(REAL) yield* pass(118,500,22*k0); else yield* pass(118,w>0.6?300:360,18.5*k0); yield "trees:bushes";
  /* the bushes: along the edges of the clearing and all over a dry hillside */
  for(const u of V.u||[]){ const K=KIND[u[0]]; if(!K||u[0]==="dry-grass") continue; const hc=A[K.v[0]][5]*(BUSH[u[0]]||1), hillside=V.f==="mount"||V.f==="slope"||V.f==="basin", grass=u[0]==="dry-grass";
    const run=(d0,d1,step,k)=>{ for(let z=G.z0-d1;z<G.z1+d1;z+=step) for(let x=G.x0-d1;x<G.x1+d1;x+=step){ const px=x+rnd()*step, pz=z+rnd()*step, r1=rnd(), r2=rnd(); let d=L.df(px,pz); if(d<d0-14||d>=d1) continue; if(d<26) d=G.d(px,pz,30); if(d<d0||wet(px,pz)>0.2) continue; if(r1>u[1]*k*(REAL&&mask(px,pz)<0.2?0.35:1)*(0.25+1.5*vnoise(px/23+9,pz/23))||!free(px,pz)) continue; add(u[0],px,pz,hc*(0.6+0.8*r2*r2+0.2*r2),false); } };
    run(grass?6.5:7.5,40,7.4*k0,grass?0.7:0.55); if(hillside&&!grass) run(40,250,12.5*k0,1.05); }
  return T; }

/* ---------------- the edges of the track: where the fence stands (outside the jumps' shoulders), and the height of the ground beside the dirt ---------------- */
function edges(C,G,L,q){
  const Co=CO(), o={}, st=q.lo?3.4:2.7, n=Math.max(8,Math.round(C.L/st)), E={n,st:C.L/n,side:[]};
  for(let sd=0;sd<2;sd++){ const sg=sd?1:-1, ext=new Float32Array(n), R=[];
    for(let i=0;i<n;i++){ const s=i*E.st, f=Co.frame(C,s,o), ii=Math.round(s/C.ds)%C.N, eh=Co.ground(C,s,sg*f.hw)-f.y-(C.tilt?C.tilt[ii]*sg*f.hw:0), out=(f.k>0?-1:1)===sg; ext[i]=1.55+(out?C.bank[ii]*0.7:0)+(eh>=0.45?2.6*(1+Math.min(eh,4)*0.55)*0.62:0); }
    for(let r=0;r<3;r++){ const c=Float32Array.from(ext); for(let i=0;i<n;i++) ext[i]=Math.max(r?0:c[i],(c[(i-1+n)%n]+c[i]*2+c[(i+1)%n])/4); }   /* (smooth: a fence is a line, not a saw) */
    for(let i=0;i<n;i++){ const s=i*E.st, f=Co.frame(C,s,o), lat=sg*(f.hw+ext[i]), x=f.x-Math.sin(f.th)*lat, z=f.z+Math.cos(f.th)*lat, edge=Co.ground(C,s,sg*f.hw), tl=C.tilt?C.tilt[Math.round(s/C.ds)%C.N]*sg*f.hw:0, ys=edge+(f.y+Math.min(0,tl)-0.55-edge)*sstep(0,1,ext[i]/2.2);
      R.push({s,x,z,y:Math.max(L.hf(x,z),Math.min(ys,edge)),e:ext[i],ok:G.d(x,z,8,s)>1.1&&G.d(x,z,4)>1.0&&!(C.exit&&C.exit.near(x,z)<2.9),th:f.th,hw:f.hw,k:f.k}); }
    E.side.push(R); }
  /* how much is going on at a place of the lap: 1 = a jump, the finish, the first turn; 0.35 = a plain straight */
  const hot=new Float32Array(n); for(let i=0;i<n;i++){ const s=i*E.st; let h=0.34; const f=Co.frame(C,s,o); h=Math.max(h,0.34+0.5*sstep(0.02,0.05,Math.abs(f.k))); for(const F of C.feats){ if(F.k==="sand") continue; const a=F.from-7, b=F.to+13, p=F.k==="jump"?1:F.k==="step"?0.9:0.72; if(s>a&&s<b) h=Math.max(h,p); } const df=Math.min(s,C.L-s); h=Math.max(h,1-0.6*sstep(26,60,df)); const dj=Math.abs(s-(C.hsD!=null&&C.join!=null?C.join+Math.max(0,C.hsD-(C.Ls||0)):0)); h=Math.max(h,0.95-0.6*sstep(24,58,dj)); hot[i]=h; }
  E.hot=hot; return E; }

/* ---------------- the camp of a real place (RedBud, Unadilla: the party before the race): campsites in loose rows inside the traced fields; each a motorhome, van or pick-up with tents, an awning, a
   flag and its people round a fire ring ---------------- */
function campSites(SI,G,L,q,mask,wet,rnd,lane){ const A=[]; if(!SI||!SI.camp.length) return A; const area=w2=>{ let a=0; const p=w2.p; for(let i=0,j=p.length-1;i<p.length;j=i++) a+=p[j][0]*p[i][1]-p[i][0]*p[j][1]; return Math.abs(a/2); }, tot=SI.camp.reduce((s,w2)=>s+area(w2)*(w2.d||0.6),0)||1, cap=Math.max(12,(q.lite?30:q.lo?66:q.rank>=2?170:120)-(lane?Math.round(lane.list.length*0.55):0));
  for(const w2 of SI.camp){ const n=cap*area(w2)*(w2.d||0.6)/tot, st=Math.max(10.5,Math.sqrt(area(w2)/Math.max(1,n))); let row=0; for(let z=w2.z0+st*0.4;z<w2.z1;z+=st*0.86,row++) for(let x=w2.x0+st*(row%2?0.7:0.35);x<w2.x1;x+=st*1.16){ const px=x+(rnd()-0.5)*st*0.3, pz=z+(rnd()-0.5)*st*0.22; if(!inPoly(w2,px,pz)||G.d(px,pz,14)<11||wet(px,pz)>0.1||mask(px,pz)>0.5||lane&&lane.near(px,pz)<60||L.exit&&(L.exit.near(px,pz)<10||L.exit.yard(px,pz))) continue; if(Math.hypot(L.hf(px+4,pz)-L.hf(px-4,pz),L.hf(px,pz+4)-L.hf(px,pz-4))/8>0.2) continue; A.push({x:px,z:pz,th:(row%2?PI:0)+(rnd()-0.5)*0.34,k:w2.what||"mixed",u:rnd()}); } }
  return A; }
const TENTS=["#e07a22","#2f6fb8","#3f8a4a","#8a8d92","#b8323a","#d8b23a","#5a4a86","#c9c4b4"];
function dome(S,x,y,z,r,h,col){ const n=6, p=[]; for(let i=0;i<n;i++){ const a=i/n*TAU+0.3; p.push([Math.cos(a),Math.sin(a)]); } for(let i=0;i<n;i++){ const a=p[i], b=p[(i+1)%n], m=[(a[0]+b[0])/2,(a[1]+b[1])/2], k=i===0?0.45:0.92+0.08*(i%2); S.quad([x+a[0]*r,y,z+a[1]*r],[x+b[0]*r,y,z+b[1]*r],[x+b[0]*r*0.7,y+h*0.72,z+b[1]*r*0.7],[x+a[0]*r*0.7,y+h*0.72,z+a[1]*r*0.7],[m[0],0.5,m[1]],mul(col,k),null); S.quad([x+a[0]*r*0.7,y+h*0.72,z+a[1]*r*0.7],[x+b[0]*r*0.7,y+h*0.72,z+b[1]*r*0.7],[x,y+h,z],[x,y+h,z],[m[0]*0.5,1,m[1]*0.5],col,null); } }
function drawCamp(S,L,sites,yr,rnd){ for(const c of sites){ const cs=Math.cos(c.th), sn=Math.sin(c.th), at=(a,b)=>[c.x+cs*a-sn*b,c.z+sn*a+cs*b], y=(p)=>L.hf(p[0],p[1])-0.05, u=c.u, big=c.k==="campers"?u<0.86:c.k==="tents"?u<0.12:u<0.5; let p=at(0,-2.6);
    car(S,p[0],y(p),p[1],c.th+(rnd()-0.5)*0.12,big?"home":u<0.62?"van":u<0.86?"pickup":"car",rnd,yr);
    if(big?rnd()<0.62:rnd()<0.45){ const a=at(-1.2,0.6); tent(S,a[0],y(a),a[1],c.th,2.9,3.2,lin(TENTS[(rnd()*TENTS.length)|0])); }
    const nt=big?(rnd()<0.4?1:0):1+((rnd()*2.4)|0); for(let i=0;i<nt;i++){ const a=at(4.2-i*4.6+(rnd()-0.5),2.4+rnd()*2.2), r=1.25+rnd()*0.7; S.piece(a[0],a[1],L.hf(a[0],a[1])+1.6,r); dome(S,a[0],y(a),a[1],r,1.15+r*0.22,lin(TENTS[(rnd()*TENTS.length)|0])); }
    if(rnd()<0.42){ const a=at(4.4,-3.6); flag(S,a[0],y(a),a[1],5.6+rnd()*2.4,1.9+rnd()*0.8,false,rnd()<0.55?null:lin(TENTS[(rnd()*TENTS.length)|0]),2.1+(rnd()-0.5)*0.3); }
    p=at(1.6,3.4); S.piece(p[0],p[1],L.hf(p[0],p[1])+0.4,0.7); S.box(p[0],y(p),p[1],0.4,0.95,0.3,0.95,lin("#4a4642"),null,null,0.1,lin("#1a1512")); } }

/* the camp road as a race sees it, from far away: every pitch its vehicle, some a tent (the close-up of r3d-camp.js takes their place while the lens flies there: S.tall[].lane) */
const FARK={home:"home",trailer:"home",toy:"home",pickup:"pickup",van:"van"};
function drawPitches(S,L,lane,yr){ const a=(S.tall||[]).length, rnd=rngf(911); for(const c of lane.list){ const cs=Math.cos(c.th), sn=Math.sin(c.th), at=(u,v)=>[c.x+cs*u-sn*v,c.z+sn*u+cs*v], sg=c.u<0.5?-1:1, k=FARK[c.kind]; if(k){ const p=k==="home"?at(sg*0.5,-3):at(sg*2.6,-1.4); car(S,p[0],L.hf(p[0],p[1])-0.05,p[1],c.th+(c.kind==="pickup"&&c.v<0.6?-PI/2:0),k,rnd,yr); }
    if(!k||rnd()<0.34){ const p=at(-sg*3.4,1.4), r=1.3+rnd()*0.5; S.piece(p[0],p[1],L.hf(p[0],p[1])+1.6,r); dome(S,p[0],L.hf(p[0],p[1])-0.05,p[1],r,1.15+r*0.22,lin(TENTS[(rnd()*TENTS.length)|0])); } } for(let i=a;i<S.tall.length;i++) S.tall[i].lane=true; }

/* ---------------- the people ---------------- */
function crowdPlaces(C,G,L,V,E,q,res,SI,wet,sites,rnd,lane){
  const lo=!!q.lo, P=[], den=V.p, cap=q.lite?1800:lo?5600:q.rank>=2?8600:6400, step=(lo?0.86:0.66)/(0.72+0.42*den), NP=16, sit=[], stand=[]; const At=MXG.CrowdAtlas, pl=At&&At.people||[];
  for(let p=0;p<NP;p++) (pl[p]&&(pl[p].sit||/sit|chair|cooler/i.test(String(pl[p].kind||"")))?sit:stand).push(p); const any=stand.length?stand:[0];
  const EX=C.exit, put=(x,z,look,hillside)=>{ if(wet(x,z)>0.25||EX&&(EX.near(x,z)<3.3||EX.yard(x,z))) return; const y=L.hf(x,z)-0.02, S=hillside&&sit.length&&rnd()<0.34?sit:any; P.push([x,y,z,look+(rnd()-0.5)*0.9,S[(rnd()*S.length)|0],rnd(),0.91+rnd()*0.17,0.84+rnd()*0.3]); };   /* (number 30 outdoors: heights differ a hand's breadth) */
  const Co=CO(), o={};
  for(let sd=0;sd<2;sd++){ const sg=sd?1:-1, R=E.side[sd];
    for(let s=0;s<C.L;s+=step){ const fi=s/E.st, i=Math.floor(fi)%E.n, u=fi-Math.floor(fi), a=R[i], b=R[(i+1)%E.n]; if(!a.ok||!b.ok) continue; const hot=E.hot[i], cl=vnoise(s/8.5+sd*61,3.7), f=Co.frame(C,s,o), ext=a.e+(b.e-a.e)*u;
      const gate=0.16+1.55*sstep(0.30,0.54,vnoise(s/4.4+sd*47,9.3)), p=clamp((0.26+0.92*hot)*(0.45+1.05*cl)*(0.6+0.5*den)*gate,0,0.97), rows=hot>0.85?3:hot>0.6?2:1, back=Math.atan2(-Math.cos(f.th)*sg,Math.sin(f.th)*sg);   /* (toward the dirt: minus the side's own direction) */
      for(let r=0;r<rows;r++){ if(rnd()>p*(r===0?1:r===1?0.82:0.6)) continue; const lat=sg*(f.hw+ext+0.8+r*0.78+rnd()*0.4+(rnd()<0.16?rnd()*1.5:0)), ds=(rnd()-0.5)*step*(1+gate), x=f.x-Math.sin(f.th)*lat+Math.cos(f.th)*ds, z=f.z+Math.cos(f.th)*lat+Math.sin(f.th)*ds;
        if(G.d(x,z,9,s)<2.6||G.d(x,z,5)<1.9) continue; put(x,z,back-sg*0.35); }   /* (a little up the track, where the riders come from) */
      /* groups on the bank behind: where the land lets them see */
      if(!(SI&&SI.crowd.length)&&rnd()<(V.f==="flat"||V.f==="basin"?0.16:0.34)*den*(0.35+0.65*hot)){ const lat0=ext+5+rnd()*rnd()*(V.f==="mount"?52:38), lat=sg*(f.hw+lat0), x=f.x-Math.sin(f.th)*lat, z=f.z+Math.cos(f.th)*lat; if(L.inn(x,z)&&rnd()<0.6) continue; const up=L.hf(x,z)-f.y; if(vnoise(x/11,z/11)<0.42||up<-3||(V.f==="flat"&&lat0>16)) continue;
        const n=1+((rnd()*(up>1?4:2.4))|0); for(let g=0;g<n;g++){ const gx=x+(rnd()-0.5)*4.4, gz=z+(rnd()-0.5)*4.4; if(G.d(gx,gz,9)<5.2) continue; put(gx,gz,back,true); } } } }
  /* a real place: its own banks and hillsides, thick at the front, in groups further back, everybody turned to the nearest piece of track */
  if(SI) for(const w2 of SI.crowd){ const st=(lo?3.7:3.1)/Math.sqrt(clamp(w2.d||0.8,0.2,1)*(0.6+0.5*den)); for(let z=w2.z0;z<w2.z1;z+=st) for(let x=w2.x0;x<w2.x1;x+=st){ const px=x+rnd()*st, pz=z+rnd()*st, r1=rnd(); if(!inPoly(w2,px,pz)||wet(px,pz)>0.2) continue; const d0=L.df(px,pz); if(r1>(0.36+0.62*(1-sstep(5,26,d0)))*(0.25+1.35*vnoise(px/17+3,pz/17))) continue; const d=G.d(px,pz,clamp(d0+9,8,90)); if(d<2.6||G.i<0) continue; const look=Math.atan2(G.Z[G.i]-pz,G.X[G.i]-px), n=1+((rnd()*rnd()*(d<14?8:6))|0); let a=rnd()*TAU; for(let g=0;g<n;g++){ const r=g?0.55+0.32*Math.sqrt(g)+rnd()*0.35:0; a+=2.3+rnd()*0.5; const gx=px+Math.cos(a)*r, gz=pz+Math.sin(a)*r; if(g&&(G.d(gx,gz,6)<2.6)) continue; put(gx,gz,look,true); } } }
  /* the start: both sides of the straight, thick at the gate and at the first turn */
  if(C.S&&C.S.n) for(let sd=0;sd<2;sd++){ const sg=sd?1:-1; for(let d=-6;d<C.Ls-6;d+=step*1.1){ const f=Co.startFrame(C,Math.max(0,d),o), bk=d<0?d:0, near=1-0.55*sstep(40,90,d)+0.3*sstep(C.Ls-70,C.Ls-20,d), lat0=f.hw+3.4, back=Math.atan2(-Math.cos(f.th)*sg,Math.sin(f.th)*sg);
      for(let r=0;r<3;r++){ if(rnd()>0.78*den*near*(r===2?0.6:1)*(0.55+0.8*vnoise(d/7+sd*31,8.1))) continue; const lat=sg*(lat0+r*0.8+rnd()*0.4), x=f.x-Math.sin(f.th)*lat+Math.cos(f.th)*bk, z=f.z+Math.cos(f.th)*lat+Math.sin(f.th)*bk; if(G.d(x,z,6)<2.3) continue; put(x,z,back-sg*0.3); } } }
  if(C.S&&C.S.n){ const f=Co.startFrame(C,0,o), sp=Math.max(1,Math.round(1.5/C.ds)), inLap=(x,z)=>{ for(let k=0;k<C.N;k+=sp){ const dx=C.x[k]-x, dz=C.z[k]-z, r=C.hw[k]+2.6; if(dx*dx+dz*dz<r*r) return true; } return false; }; for(let i=0;i<(lo?46:70);i++){ const b=-9-rnd()*rnd()*15, lat=(rnd()*2-1)*(f.hw+3), x=f.x-Math.sin(f.th)*lat+Math.cos(f.th)*b, z=f.z+Math.cos(f.th)*lat+Math.sin(f.th)*b; if(vnoise(lat/4+5,b/5)<0.42||G.d(x,z,9)<4.2&&b>-7||inLap(x,z)) continue; put(x,z,f.th); } }   /* (behind the gate: the mechanics; nobody in the lap's own lane or within 2.6 m of its edge: a gate behind the start pad can stand across the lane) */
  /* number 13: both sides of the lane the riders leave by, two deep, thickest at the gap; they turn to whoever rides by */
  if(EX&&EX.lane){ const l=EX.lane, c=Math.cos(l.th), s=Math.sin(l.th); for(const sg of [-1,1]) for(let a=l.from+2.4;a<l.to-4.5;a+=step*1.02) for(let r=0;r<2;r++){ if(rnd()>(r?0.55:0.86)*(1-0.35*sstep(l.from+16,l.to-6,a))*(0.55+0.7*vnoise(a/5+sg*17,4.4))) continue; const b=sg*(3.45+r*0.8+rnd()*0.35), x=l.x0+c*a-s*b, z=l.z0+s*a+c*b; if(G.d(x,z,6)<2.2) continue; put(x,z,Math.atan2(-c*sg,s*sg)+PI+(sg>0?1:-1)*0.45); } }
  /* the camp: everybody round his own fire ring, some in their chairs, a few on the way */
  for(const c of sites){ const cs=Math.cos(c.th), sn=Math.sin(c.th), hx=c.x+cs*1.6-sn*3.4, hz=c.z+sn*1.6+cs*3.4, n=2+((rnd()*rnd()*7)|0); let a=rnd()*TAU; for(let i=0;i<n;i++){ a+=TAU/n*(0.8+0.4*rnd()); const r=1.5+rnd()*1.1; put(hx+Math.cos(a)*r,hz+Math.sin(a)*r,a+PI,true); } if(rnd()<0.4) put(c.x+(rnd()-0.5)*9,c.z+7+rnd()*3,rnd()*TAU); }
  /* a few round the tents */
  for(const r of res) if(r.k==="pits") for(let i=0;i<(lo?26:44);i++){ const a=rnd()*TAU, d=6+rnd()*(r.r-6), x=r.x+Math.cos(a)*d, z=r.z+Math.sin(a)*d; if(G.d(x,z,8)<4) continue; put(x,z,rnd()*TAU); }
  const cp=lane?campers(lane,q):[], room=cap-cp.length; let O=P; if(P.length>room){ const k=room/P.length; O=P.filter(()=>rnd()<k); }   /* (too many for this screen: thinner everywhere, never one side empty) */
  for(const p of cp){ const S=p[2+1]===1&&sit.length?sit:any; O.push([p[0],L.hf(p[0],p[1])-0.02,p[1],p[2],S[(rnd()*S.length)|0],rnd(),0.94+rnd()*0.12,0.88+rnd()*0.26]); }   /* (the campers along the camp road: part of the same people, never thinned) */
  return O; }

/* ---------------- the ground maps (number 30 D). Two sheets over the land:
   COARSE (gm, about 2 m a texel, everything to 92 m out): R = churned dirt (the track's own soil thrown and carried onto the grass; far out also the worn roads), G = dry, trampled straw, B = light, A = forest floor (with R full: a road).
   FINE (fine, half a metre a texel, 40 m round the track): R = light: the shadow of every tree, person, van, tent, fence and flag along the sun, drawn once; G = worn ground: footpaths behind the people, tyre tracks, the trodden strip
   ---------------- */
function* groundMapSteps(C,G,L,V,q,E,T,P,S,mask,res,sun,SI,out,lane){
  const hi2=q.rank>=2, tx=q.lite?2.8:q.lo?2.2:hi2?1.2:1.7, m=92, X=lane||{x0:1e9,z0:1e9,x1:-1e9,z1:-1e9}, x0=Math.min(G.x0-m,X.x0), z0=Math.min(G.z0-m,X.z0), w=Math.ceil((Math.max(G.x1+m,X.x1)-x0)/tx), h=Math.ceil((Math.max(G.z1+m,X.z1)-z0)/tx), sm=Math.max(m,G.x0-x0,G.z0-z0,X.x1-G.x1,X.z1-G.z1)+4, D=new Uint8Array(w*h*4), Co=CO(), o={}, hill=V.f==="mount"||V.f==="slope"||V.f==="basin", wood=SI?SI.woods.length>0:V.w>=0.15, trail=V.y===1&&hill&&!SI, road=SI?sheetOf(G,SI.road,sm,Math.max(1.2,tx)):null, lot=SI?sheetOf(G,SI.park.concat(SI.camp),sm,3):null;
  /* the fine sheet */
  const fm=40, fx0=G.x0-fm, fz0=G.z0-fm, fW=G.x1-G.x0+2*fm, fH=G.z1-G.z0+2*fm, cap=q.lite?240000:q.lo?600000:hi2?2300000:1200000, mxd=q.lo?1024:2048, ft=Math.max(0.34,Math.sqrt(fW*fH/cap),fW/mxd,fH/mxd), fw=Math.min(mxd,Math.ceil(fW/ft)), fh=Math.min(mxd,Math.ceil(fH/ft)), Lf=new Uint8Array(fw*fh).fill(255), Wf=new Uint8Array(fw*fh);
  const rnd=rngf(hashS(L.key+"ground")), dryB=V.y?0.55:0.10, dryK=V.y?0.45:V.w>0.85?0.25:0.55;
  for(let j=0;j<h;j++){ const z=z0+j*tx, ej=Math.min(j,h-1-j)*tx; for(let i=0;i<w;i++){ const x=x0+i*tx, k=(j*w+i)*4, ed=sstep(0,14,Math.min(ej,Math.min(i,w-1-i)*tx));
      let dry=dryB+dryK*sstep(0.45,0.8,vnoise(x/27+4,z/27)*0.55+vnoise(x/9,z/9+7)*0.45), bare=0; if(hill&&ed>0){ const s=Math.hypot(L.hf(x+4,z)-L.hf(x-4,z),L.hf(x,z+4)-L.hf(x,z-4))/8; bare=V.y?sstep(0.2,0.6,s)*0.5:sstep(0.34,0.75,s)*0.3; dry+=0.3*sstep(0.1,0.4,s); }
      if(ed>0){ const d=L.df(x,z); if(SI){ const l=lot(x,z); if(l>0){ dry=Math.max(dry,l*0.75); bare=Math.max(bare,l*(0.20+0.45*vnoise(x/9,z/9))); } } if(trail&&d>9){ const t=Math.abs(fbm(x/105+3,z/105+8,3)-0.45), u=Math.abs(fbm(x/84+13,z/84+2,3)-0.5); bare=Math.max(bare,0.85*(1-sstep(0.006,0.018,Math.min(t,u)))); } }
      D[k]=clamp(bare*ed,0,1)*255; D[k+1]=clamp(dry,0,1)*255; D[k+2]=255; let a=0; if(wood){ a=mask(x,z); if(a>0){ const d=L.df(x,z); a*=SI?sstep(1.5,6,d):sstep(7,17,d)*(L.inn(x,z)?0.5:1); } } D[k+3]=a*255; if(road){ const rd=road(x,z)*ed; if(rd>0.3){ D[k]=Math.max(D[k],rd*255); D[k+3]=Math.max(D[k+3],rd*255); } } } if(j%50===49) yield "ground:"+j; }
  /* wear(x, z, v): worn to bare earth; churn: the track's own dark dirt; straw: trodden, dry grass */
  const isRoad=k=>D[k]>=250&&D[k+3]>=250, ck=(x,z)=>{ const i=((x-x0)/tx+0.5)|0, j=((z-z0)/tx+0.5)|0; return i<1||j<1||i>=w-1||j>=h-1?-1:(j*w+i)*4; }, fk=(x,z)=>{ const i=((x-fx0)/ft)|0, j=((z-fz0)/ft)|0; return i<2||j<2||i>=fw-2||j>=fh-2?-1:j*fw+i; };
  const wear=(x,z,v)=>{ if(v<=0) return; const f=fk(x,z), c=ck(x,z); if(f>=0){ if(v*255>Wf[f]) Wf[f]=v*255; } else if(c>=0&&v*230>D[c]&&!isRoad(c)) D[c]=v*230; if(c>=0&&v>0.4&&!isRoad(c)&&D[c+3]>255*(1-v)) D[c+3]=255*(1-v); };
  const churn=(x,z,v)=>{ const c=ck(x,z); if(c<0||isRoad(c)) return; if(v*255>D[c]) D[c]=v*255; if(D[c+3]>255*(1-v)) D[c+3]=255*(1-v); }, straw=(x,z,v)=>{ const c=ck(x,z); if(c>=0&&v*255>D[c+1]) D[c+1]=v*255; };
  /* beside the lap: the dirt the bikes throw out, the trodden strip at the fence, and behind the people the path everybody walks, which wanders, splits and fades where nobody goes */
  for(let s=0;s<C.L;s+=ft*0.9){ const f=Co.frame(C,s,o), i=Math.floor(s/E.st)%E.n, c=Math.cos(f.th), sn=Math.sin(f.th), coarse=(s/ft|0)%3===0; for(let sd=0;sd<2;sd++){ const sg=sd?1:-1, ex=E.side[sd][i].e, hot=E.hot[i], n1=vnoise(s/13+sd*9,1.3), n2=vnoise(s/3.7+sd*31,7.7), pc=ex+3.3+hot*1.5+3.0*(vnoise(s/21+sd*17,5.1)-0.5), pw=0.55+0.55*hot+0.4*n2, pk=clamp(0.35+0.75*hot+0.9*(vnoise(s/34+sd*7,2.2)-0.45),0,0.95), th=0.7+1.6*n1+0.8*n2, end=ex+9;
      for(let e=-0.6;e<end;e+=ft*0.8){ const lat=sg*(f.hw+e), x=f.x-sn*lat, z=f.z+c*lat, p=Math.abs(e-pc)/pw, stand=(1-sstep(0.7,2.4,Math.abs(e-ex-1.3)))*(0.20+0.42*hot)*(0.5+n2); wear(x,z,Math.max(1-0.62*sstep(th,th+2.2,e)-0.38*sstep(ex,ex+1.2,e),stand,p<1.7?pk*(1-sstep(0.7,1.7,p)):0)); }
      if(coarse) for(let e=-1;e<ex+13;e+=tx*0.7){ const lat=sg*(f.hw+e), x=f.x-sn*lat, z=f.z+c*lat; churn(x,z,1-sstep(0.2+th*0.6,2.0+th*1.3,e)); straw(x,z,(0.62+0.38*n1)*(1-sstep(ex+3.5+hot*2,ex+7+6*hot,e))); } } }
  yield "ground:lap";
  /* round the start: the dirt of the straight worn far out into the land, ragged, thickest where the riders wait behind the gate; no straight edge */
  if(C.S&&C.S.n){ const st=C.S, stp=Math.max(1,Math.round(ft*0.9/C.ds)); for(let i=0;i<st.n;i+=stp){ const c=Math.cos(st.th[i]), sn=Math.sin(st.th[i]), s=i*C.ds, rg=[0.8+3.6*vnoise(s/8,3.3)+2.2*vnoise(s/2.3,1.1),0.8+3.6*vnoise(s/8,43.3)+2.2*vnoise(s/2.3,21.1)]; for(let lat=-st.hw[i]-17;lat<=st.hw[i]+17;lat+=ft*0.8){ const e=Math.abs(lat)-st.hw[i]; if(e<-1.5) continue; const r=rg[lat<0?0:1], x=st.x[i]-sn*lat, z=st.z[i]+c*lat; wear(x,z,1-0.95*sstep(r-0.8,r+6.5,e)); churn(x,z,1-sstep(r*0.6,r+3.6,e)); straw(x,z,0.95-0.95*sstep(7,16,e)); } }
    const c=Math.cos(st.th[0]), sn=Math.sin(st.th[0]), hw=st.hw[0]; for(let b=0;b<34;b+=ft*0.8) for(let lat=-hw-13;lat<=hw+13;lat+=ft*0.8){ const x=st.x[0]-c*b-sn*lat, z=st.z[0]-sn*b+c*lat, e=Math.hypot(Math.max(0,b-3),Math.max(0,Math.abs(lat)-hw+2)), r=4.5+8*vnoise(x/8,z/8)+2*vnoise(x/2.3,z/2.3); wear(x,z,1-0.95*sstep(r-2,r+9,e)); churn(x,z,1-sstep(r*0.5,r*0.5+6,e)); straw(x,z,1-sstep(12,26,e)); } yield "ground:start"; }
  for(const r of res) for(let a=-r.r;a<r.r;a+=tx*0.5) for(let b=-r.r;b<r.r;b+=tx*0.5){ const d=Math.hypot(a,b)/r.r; if(d>=1) continue; const x=r.x+a, z=r.z+b; straw(x,z,1-sstep(0.7,1,d)); wear(x,z,(r.k==="pits"?0.66:0.46)*(1-sstep(0.6,1,d))*(0.5+0.8*vnoise(x/7,z/7))); }
  if(C.exit&&C.exit.lane){ const P2=C.exit.P; for(let i=2;i<P2.length;i++){ const p=P2[i], sn=Math.sin(p.th), cs=Math.cos(p.th); for(let u=0;u<3;u++) for(let e=-4.6;e<=4.6;e+=ft*0.8){ const x=p.x+cs*u*0.4-sn*e, z=p.z+sn*u*0.4+cs*e; wear(x,z,(1-0.8*sstep(1.9,4.6,Math.abs(e)))*(0.86+0.2*vnoise(i/7,e+2))); if(!u) straw(x,z,0.8); } } }   /* (number 13: the packed dirt of the lane out) */
  if(lane){ const r=lane.road; for(let s=-16;s<=r.L+22;s+=ft*0.9){ const p=r.at(s), fd=(s<0?1+s/16:s>r.L?1-(s-r.L)/22:1); for(let e=-3.4;e<=3.4;e+=ft*0.9) wear(p[0]-p[3]*e,p[1]+p[2]*e,fd*(0.92-0.55*sstep(1.4,3.4,Math.abs(e)))*(0.72+0.5*vnoise(s/6,e+4))); } }
  yield "ground:wear";
  /* wheels: two ruts 1.7 m apart, half grown over: a track for the water truck and the ambulance along the whole course; feet: narrow trails people take across the grass from one corner to the next */
  const ruts=(x,z,dx,dz,v)=>{ const n=vnoise(x/5,z/5); for(const g of [-0.85,0.85]) for(const a of [-0.12,0.12]) wear(x-dz*(g+a),z+dx*(g+a),v*(0.55+0.8*n)); }, clearOf=(x,z,d)=>G.d(x,z,d+1)>d;
  for(let sd=0;sd<2;sd++){ const sg=sd?1:-1; let gx=0,gz=0,ok=false; for(let s=0;s<C.L;s+=ft*0.8){ const f=Co.frame(C,s,o), i=Math.floor(s/E.st)%E.n, lat=sg*(f.hw+E.side[sd][i].e+8.4+E.hot[i]*2+4.5*(vnoise(s/47+sd*5,9.4)-0.5)), x=f.x-Math.sin(f.th)*lat, z=f.z+Math.cos(f.th)*lat, q3=vnoise(s/70+sd*3.3,3.8); if(q3<0.36||!clearOf(x,z,5.2)){ ok=false; continue; } const dx=x-gx, dz=z-gz, l=Math.hypot(dx,dz); if(ok&&l>1e-3&&l<4) ruts(x,z,dx/l,dz/l,0.92*sstep(0.36,0.5,q3)); gx=x; gz=z; ok=true; } }
  { const pick=()=>{ const sd=rnd()<0.5?0:1, i=(rnd()*E.n)|0, a=E.side[sd][i], sg=sd?1:-1; return [a.x-Math.sin(a.th)*sg*4.5,a.z+Math.cos(a.th)*sg*4.5]; }, pits=res.filter(r=>r.k==="pits")[0]; for(let k=0;k<(q.lo?46:64);k++){ const a=k%7===0&&pits?[pits.x,pits.z]:pick(); let b=null; for(let t=0;t<14;t++){ const c=pick(), d=Math.hypot(c[0]-a[0],c[1]-a[1]); if(d>18&&d<130){ b=c; break; } } if(!b) continue; const dx=b[0]-a[0], dz=b[1]-a[1], l=Math.hypot(dx,dz), b1=(rnd()-0.5)*0.5, b2=(rnd()-0.5)*0.4, wh=k%5===0, v=0.5+0.45*rnd(); let hit=0; for(let u=0;u<=1;u+=2.5/l) if(G.d(a[0]+dx*u,a[1]+dz*u,3)<1) hit++; if(hit>2) continue;
      for(let u=0;u<=1;u+=ft*0.7/l){ const c=l*(b1*Math.sin(PI*u)*0.5+b2*Math.sin(TAU*u)*0.25), x=a[0]+dx*u-dz/l*c, z=a[1]+dz*u+dx/l*c; if(!clearOf(x,z,1.4)) continue; const e=sstep(0,0.08,Math.min(u,1-u)); if(wh) ruts(x,z,dx/l,dz/l,v*e); else for(const g of [-0.25,0.2]) wear(x-dz/l*g,z+dx/l*g,v*(0.55+0.7*vnoise(x/4,z/4))*(0.4+0.6*e)); } if(k%8===7) yield "ground:trails"; } }
  for(const p of P){ const f=fk(p[0],p[2]); if(f>=0) for(const d of [0,1,fw,fw+1,-1,-fw]) Wf[f+d]=Math.min(255,Wf[f+d]+34); straw(p[0],p[2],0.7); }   /* (where people stand the grass is flat and dry) */
  yield "ground:trails";
  /* THE SHADOWS. Trees: each its own shape along the sun, its edge broken, with flecks of light */
  const sh=Math.hypot(sun[0],sun[2])||1, ux=-sun[0]/sh, uz=-sun[2]/sh, cot=clamp(sh/Math.max(0.2,sun[1]),0.3,1.6);
  const shade=(t,A,ox,oz,sx,W,Hh,str,off,st)=>{ const len=t.h*cot, hw=t.w*(t.con?0.30:0.40), px=x=>((x-ox)/sx)|0, pz=z=>((z-oz)/sx)|0, i0=Math.max(1,px(Math.min(t.x,t.x+ux*len)-hw)), i1=Math.min(W-2,px(Math.max(t.x,t.x+ux*len)+hw)), j0=Math.max(1,pz(Math.min(t.z,t.z+uz*len)-hw)), j1=Math.min(Hh-2,pz(Math.max(t.z,t.z+uz*len)+hw)), sd=t.x*3.1+t.z*1.7, am=-hw/len;
      for(let j=j0;j<=j1;j+=st) for(let i=i0;i<=i1;i+=st){ const dx=ox+(i+0.5)*sx-t.x, dz=oz+(j+0.5)*sx-t.z, a=(dx*ux+dz*uz)/len; if(a<am||a>1.2) continue; const b=(dx*uz-dz*ux)/hw, ab=Math.abs(b); if(ab>1.24) continue; const k=j*W+i, r1=(((Math.imul(i+977,73856093)^Math.imul(j+331,19349663))>>>7)%97)/97; let v;
        if(t.b) v=1-sstep(0.45,1,Math.hypot((a-0.4)*1.7,b)); else if(t.con){ const saw=0.72+0.42*(((a*9+sd+(b>0?0.4:0))%1+1)%1); v=a<0||a>1?0:sstep(0,0.16,(1.0-a)*1.08*saw-ab)*(a<0.09?(ab<0.12?1:0):1); } else { const lob=0.14*Math.sin(Math.atan2(b,(a-0.55)*2.1)*5+sd)+0.08*Math.sin(Math.atan2(b,(a-0.55)*2.1)*9+sd*2), e=Math.hypot((a-0.55)/0.53,b)-lob; v=Math.max(1-sstep(0.72,1.0,e+0.3*(r1-0.5)),a>-0.02&&a<0.6?1-sstep(0.05,0.11,ab):0); }
        const foot=1-sstep(0.25,0.95,Math.hypot(dx,dz)/hw); v=Math.max(v,foot*0.85); if(v<=0.02) continue; const l=255*(1-v*str*(r1>0.86?0.55:0.88+0.12*r1)), kk=k*(off?4:1)+(off||0); if(l<A[kk]) A[kk]=l; if(st>1){ if(l<A[kk+1]) A[kk+1]=l; if(l<A[kk+W]) A[kk+W]=l; if(l<A[kk+W+1]) A[kk+W+1]=l; } } };   /* (st 2: far from the track four texels at a time) */
  let nT=0; for(const t of T){ if(t.x<x0-60||t.x>x0+w*tx+60||t.z<z0-60||t.z>z0+h*tx+60) continue; shade(t,D,x0,z0,tx,w,h,0.92,2,1); if(t.x>fx0-60&&t.x<fx0+fW+60&&t.z>fz0-60&&t.z<fz0+fH+60) shade(t,Lf,fx0,fz0,ft,fw,fh,0.95,0,L.df(t.x,t.z)>34?2:1); if(++nT%200===0) yield "ground:shade"; }
  /* everything that was built (fences, vans, tents, houses, towers, flags): its own triangles laid down along the sun */
  { const Q=S.P, O=S.O, n=Q.length/9|0, ax=[0,0,0], az=[0,0,0]; for(let f=0;f<n;f++){ let miss=false, hi=0; for(let v=0;v<3;v++){ const k=f*9+v*3, x=Q[k], z=Q[k+2], y=Q[k+1]; let e=Math.max(0,y-L.hf(x,z)); if(e>2.5) e=clamp(y-L.hf(x+ux*e*cot,z+uz*e*cot),0.3,60); hi=Math.max(hi,e); ax[v]=(x+ux*e*cot-fx0)/ft-0.5; az[v]=(z+uz*e*cot-fz0)/ft-0.5; if(ax[v]<2||az[v]<2||ax[v]>fw-3||az[v]>fh-3) miss=true; } if((f&2047)===2047) yield "ground:things"; if(miss||hi<0.25) continue;
      const low=O[f*12+3]>0, val=low?120:26, i0=Math.floor(Math.min(ax[0],ax[1],ax[2])), i1=Math.ceil(Math.max(ax[0],ax[1],ax[2])), j0=Math.floor(Math.min(az[0],az[1],az[2])), j1=Math.ceil(Math.max(az[0],az[1],az[2])), ar=(ax[1]-ax[0])*(az[2]-az[0])-(ax[2]-ax[0])*(az[1]-az[0]); if(Math.abs(ar)<0.04||i1-i0>90||j1-j0>90) continue; const s=ar>0?1:-1, tol=low?0.55:0.35, l0=tol*Math.hypot(ax[2]-ax[1],az[2]-az[1]), l1=tol*Math.hypot(ax[0]-ax[2],az[0]-az[2]), l2=tol*Math.hypot(ax[1]-ax[0],az[1]-az[0]);
      for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ if(s*((ax[2]-ax[1])*(j-az[1])-(az[2]-az[1])*(i-ax[1]))<-l0||s*((ax[0]-ax[2])*(j-az[2])-(az[0]-az[2])*(i-ax[2]))<-l1||s*((ax[1]-ax[0])*(j-az[0])-(az[1]-az[0])*(i-ax[0]))<-l2) continue; const k=j*fw+i; if(Lf[k]>val) Lf[k]=val; } } }
  /* a soft edge (the sun is not a point), then the light every other thing reads, then the people: each a body long, darkest at his feet */
  { const R=new Uint8Array(fw); for(let j=0;j<fh;j++){ const b=j*fw; let p=Lf[b]; for(let i=1;i<fw-1;i++){ const c=Lf[b+i]; Lf[b+i]=(p+2*c+Lf[b+i+1])>>2; p=c; } } R.set(Lf.subarray(0,fw)); for(let j=1;j<fh-1;j++) for(let i=0,b=j*fw;i<fw;i++){ const c=Lf[b+i]; Lf[b+i]=(R[i]+2*c+Lf[b+i+fw])>>2; R[i]=c; } }
  yield "ground:soft"; const Ls=Lf.slice();
  let nP=0; for(const p of P){ const ln=1.62*cot*p[6], x=p[0], z=p[2], i0=((Math.min(x,x+ux*ln)-0.7-fx0)/ft)|0, i1=((Math.max(x,x+ux*ln)+0.7-fx0)/ft)|0, j0=((Math.min(z,z+uz*ln)-0.7-fz0)/ft)|0, j1=((Math.max(z,z+uz*ln)+0.7-fz0)/ft)|0; if(i0<2||j0<2||i1>=fw-2||j1>=fh-2){ const c=ck(x+ux*0.6,z+uz*0.6); if(c>=0) D[c+2]*=0.8; continue; }
    for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const dx=fx0+(i+0.5)*ft-x, dz=fz0+(j+0.5)*ft-z, a=clamp((dx*ux+dz*uz)/ln,0,1), d=Math.hypot(dx-ux*ln*a,dz-uz*ln*a), v=1-sstep(0.20,0.34+ft*0.62,d); if(v<=0.02) continue; const k=j*fw+i, l=255*(1-v*(0.92-0.22*a)); if(l<Lf[k]) Lf[k]=l; } if(++nP%1500===0) yield "ground:people"; }
  const F2=new Uint8Array(fw*fh*2); for(let k=0;k<fw*fh;k++){ F2[k*2]=Lf[k]; F2[k*2+1]=Wf[k]; }
  for(let i=0;i<w;i++) for(const j of [0,h-1]){ const k=(j*w+i)*4; D[k]=0; D[k+2]=255; D[k+3]=0; } for(let j=0;j<h;j++) for(const i of [0,w-1]){ const k=(j*w+i)*4; D[k]=0; D[k+2]=255; D[k+3]=0; }
  const mk=(d,a,b,f,n)=>{ const t=new THREE.DataTexture(d,a,b,f); t.colorSpace=THREE.NoColorSpace; t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.needsUpdate=true; t.name=n; return t; }, t=mk(D,w,h,THREE.RGBAFormat,"ground"), t2=mk(F2,fw,fh,THREE.RGFormat,"ground-fine"); t2.anisotropy=q.lo?2:4;
  Object.assign(out,{tex:t,fine:t2,rect:new THREE.Vector4(x0-tx*0.5,z0-tx*0.5,1/(w*tx),1/(h*tx)),frect:new THREE.Vector4(fx0,fz0,1/(fw*ft),1/(fh*ft)),sun:[-ux,-uz],size:[w,h,fw,fh,ft],
    /* how much light a place gets (the dirt's vertex colours read it: the trees' shade lies across the track too; the trees and the people stand in it) */
    light:(x,z)=>{ let u=(x-fx0)/ft-0.5, v=(z-fz0)/ft-0.5, i=Math.floor(u), j=Math.floor(v); if(i>=0&&j>=0&&i<fw-1&&j<fh-1){ const fu=u-i, fv=v-j, k=j*fw+i; return ((Ls[k]*(1-fu)+Ls[k+1]*fu)*(1-fv)+(Ls[k+fw]*(1-fu)+Ls[k+fw+1]*fu)*fv)/255; } const c=ck(x,z); return c<0?1:D[c+2]/255; }});
}

/* ---------------- the ground's close-up, 2.4 m square (number 30 D): R = tufts of grass (mean one half), G = a break-up noise, B = the track's own loose dirt (its tone: r3d-dirt-tiles.js, laid in the same place: the clods run on from the
   track's edge into the grass), A = its hollows; the same tile sixteen metres wide makes the clumps and patches one sees from the air ---------------- */
const DET={};
function detailTex(lo){ const key=lo?"lo":"hi"; if(DET[key]) return DET[key]; const W=lo?256:512, N=W*W, a=new Float32Array(N).fill(0.34), R=rngf(41), d=new Uint8Array(N*4), nT=2100, px=W/256;
  for(let s=0;s<nT;s++){ const cx=R()*W, cy=R()*W, tone=0.25+0.6*R(), n=7+(R()*8|0), big=(R()<0.2?1.6:1)*px; for(let b=0;b<n;b++){ const th=R()*TAU, l=(4+R()*6)*big, c=Math.cos(th), sn=Math.sin(th), br=clamp(tone+(R()-0.5)*0.35-0.10*sn,0.05,1); for(let k=0;k<l;k++){ const x=cx+c*k, y=cy+sn*k, i=((y|0)&(W-1))*W+((x|0)&(W-1)), t=k/l; a[i]=a[i]*0.3+br*(0.5+0.62*t)*0.7; } } }
  let me=0, va=0; for(let i=0;i<N;i++) me+=a[i]/N; for(let i=0;i<N;i++) va+=(a[i]-me)*(a[i]-me)/N; const k1=0.19/Math.sqrt(va);
  const S=lo?4:8, H2=W/S, n1=new Float32Array(H2*H2); for(let j=0;j<H2;j++) for(let i=0;i<H2;i++) n1[j*H2+i]=pfbm(i/H2*7,j/H2*7,7,4);
  const up=(A,x,y)=>{ const u=x/S, v=y/S, i=u|0, j=v|0, fu=u-i, fv=v-j, i1=(i+1)%H2, j1=(j+1)%H2; return (A[j*H2+i]*(1-fu)+A[j*H2+i1]*fu)*(1-fv)+(A[j1*H2+i]*(1-fu)+A[j1*H2+i1]*fu)*fv; };
  const T=soilTiles(), CD=T.C.image.data, TW=T.W, st=TW/W;
  for(let y=0;y<W;y++) for(let x=0;x<W;x++){ const k=y*W+x, p=k*4, g=up(n1,x,y), c=R(); d[p]=clamp(0.5+(a[k]-me)*k1,0,1)*255; d[p+1]=clamp((g-0.5)*2.3+0.5+(c-0.5)*0.16,0,1)*255; let b=0, ao=0; for(let v=0;v<st;v++) for(let u=0;u<st;u++){ const q=((y*st+v)*TW+x*st+u)*4; b+=CD[q]; ao+=CD[q+3]; } d[p+2]=b/(st*st); d[p+3]=ao/(st*st); }
  const t=new THREE.DataTexture(d,W,W,THREE.RGBAFormat); t.colorSpace=THREE.NoColorSpace; t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=Math.max(1,Math.min(getAniso(),lo?4:8)); t.needsUpdate=true; t.name="grass"; return DET[key]=t; }
function landMesh(L,V,look,gm,mask,q,SI){
  const {xs,zs,nx,nz,H,D,strip}=L, n0=nx*nz, nS=strip?strip.n*strip.NC*2:0, n=n0+nS, pos=new Float32Array(n*3), col=new Float32Array(n*3), idx=new (n>65000?Uint32Array:Uint16Array)((nx-1)*(nz-1)*6+(strip?strip.n*(strip.NC-1)*12:0)); let t=0; const farm=V.y===0&&V.w<0.62&&(V.f==="flat"||V.f==="roll"||V.f==="valley"), canopy=[0.40,0.50,0.34];
  for(let j=0;j<nz;j++) for(let i=0;i<nx;i++){ const k=j*nx+i, x=xs[i], z=zs[j]; pos[k*3]=x; pos[k*3+1]=H[k]; pos[k*3+2]=z; let c=[1,1,1]; const far=sstep(70,110,D[k]);
      if(far>0){ if(farm){ const f=vnoise(Math.floor(x/130)*3.7+1.5,Math.floor(z/104)*5.1+0.5), s=f<0.3?[0.8,0.92,0.75]:f<0.48?[1.65,1.18,1.0]:f<0.62?[1.18,1.08,0.9]:[1,1,1]; c=mixc(c,s,far); } const m=mask(x,z)*far; if(m>0) c=mixc(c,canopy,m*0.9); const v=0.88+0.24*vnoise(x/90,z/90+4); c=mul(c,1+(v-1)*far); } { const v=0.86+0.28*vnoise(x/38+7,z/38), t3=vnoise(x/63+3.1,z/63+8.4), kd=sstep(0.50,0.30,t3)*0.55, kl=sstep(0.54,0.74,t3)*0.5, tn=V.y?[1.07,1.0,0.9]:[1.14,1.0,0.80], gn=V.y?[0.95,1.0,1.04]:[0.86,1.07,0.92]; const ct=[c[0]*tn[0],c[1]*tn[1],c[2]*tn[2]], cg=[c[0]*gn[0],c[1]*gn[1],c[2]*gn[2]]; c=mul(mixc(mixc(c,ct,kd),cg,kl),v); }   /* (number 30 outdoors: hay, mown and lush fields, not one green) */
      col[k*3]=c[0]; col[k*3+1]=c[1]; col[k*3+2]=c[2]; }
  for(let j=0;j<nz-1;j++) for(let i=0;i<nx-1;i++){ const a=j*nx+i, b=a+1, c=a+nx, d=c+1; idx[t++]=a; idx[t++]=c; idx[t++]=b; idx[t++]=b; idx[t++]=c; idx[t++]=d; }
  if(strip) for(let sd=0;sd<2;sd++){ const b0=n0+sd*strip.n*strip.NC, NC=strip.NC; for(let k=0;k<strip.n*NC;k++){ const q3=(b0+k)*3; pos[q3]=strip.SX[sd][k]; pos[q3+1]=strip.SY[sd][k]; pos[q3+2]=strip.SZ[sd][k]; col[q3]=col[q3+1]=col[q3+2]=0.86+0.28*vnoise(pos[q3]/38+7,pos[q3+2]/38); } for(let i=0;i<strip.n;i++){ const a0=b0+i*NC, a1=b0+((i+1)%strip.n)*NC; for(let c=0;c<NC-1;c++){ const a=a0+c, b=a0+c+1, c2=a1+c, d=a1+c+1; if(sd){ idx[t++]=a; idx[t++]=c2; idx[t++]=b; idx[t++]=b; idx[t++]=c2; idx[t++]=d; idx[t-6]=a; idx[t-5]=b; idx[t-4]=c2; idx[t-3]=b; idx[t-2]=d; idx[t-1]=c2; } else { idx[t++]=a; idx[t++]=c2; idx[t++]=b; idx[t++]=b; idx[t++]=c2; idx[t++]=d; } } } }
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(pos,3)); g.setAttribute("color",new THREE.BufferAttribute(col,3)); g.setIndex(new THREE.BufferAttribute(idx,1)); g.computeVertexNormals();
  /* (number 30 D: near the lap two sheets of ground lie over each other: their light comes from the one true shape of the land, or the seam between them shows as a bright polygon) */
  if(strip&&SI){ const N=g.attributes.normal, e=4.5; for(let v=0;v<n;v++){ const x=pos[v*3], z=pos[v*3+2]; if(v<n0&&D[v]>40||SI.out(x,z)>0) continue; let gx=(SI.h(x+e,z)-SI.h(x-e,z))/(2*e), gz=(SI.h(x,z+e)-SI.h(x,z-e))/(2*e); const st=Math.hypot(gx,gz), k=st>0.34?(0.34+(st-0.34)*0.35)/st:1;   /* (the laser saw the berms themselves: the grass beside them is not that steep) */ gx*=k; gz*=k; const l=Math.hypot(gx,1,gz); N.setXYZ(v,-gx/l,1/l,-gz/l); } }
  /* (number 30 D: the greens of a real field on television: olive, not emerald: the venue's hue pulled toward it, a third darker; straw where it is dry or trodden) */
  const oliv=(c,s)=>{ const q3=sat(c,s); return [q3[0]*1.10,q3[1]*0.92,q3[2]*0.90]; }, k=V.y?0.80:0.72, straw=V.y?sat(mixc(lin("#a89562"),lin(V.g[0]),0.35),0.82):lin("#87824c"), c1=mul(V.y?sat(mixc(lin(V.g[1]),lin("#7d7a48"),0.3),0.85):oliv(lin(V.g[0]),0.60),k), c2=mul(V.y?sat(lin(V.g[0]),0.85):oliv(mixc(lin(V.g[0]),lin(V.g[1]),lum(lin(V.g[1]))>lum(lin(V.g[0]))*1.6?0.22:0.8),0.80),k*0.86), c3=V.y?mul(straw,0.82):V.w>0.85?mixc(mul(straw,0.60),c1,0.5):mul(straw,0.66), bare=mul(look.worn,0.84), soil=look.edge, wd=V.w>0.6&&V.t.some(s=>/pine|loblolly|fir/.test(s[0])), lit=mul(V.t.some(s=>s[0]==="douglas-fir")?lin("#454c30"):wd?lin("#5f4f38"):lin("#4a4a30"),0.8);   /* (ferns and moss under firs, needles under pines) */
  const mow=(hashS(L.key)%180)*PI/180, m=new THREE.MeshLambertMaterial({map:detailTex(!!q.lo),vertexColors:true}); m.userData.keepMaps=true; const U={uGm:{value:gm.tex},uGr:{value:gm.rect},uGf:{value:gm.fine},uFr:{value:gm.frect},uC1:{value:v3of(c1)},uC2:{value:v3of(c2)},uC3:{value:v3of(c3)},uBare:{value:v3of(bare)},uSoil:{value:v3of(soil)},uLit:{value:v3of(lit)},uShd:{value:new THREE.Vector3(0.16,0.19,0.265)},uCs:{value:new THREE.Vector3(0,0,[0,0.16,0.20,0.24][V.c|0]||0)},uMow:{value:new THREE.Vector3(Math.cos(mow)*0.95,Math.sin(mow)*0.95,V.y||V.w>0.9?0:0.055)}}; m.userData.mx=U;
  m.onBeforeCompile=sh=>{ Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec2 vGx;").replace("#include <begin_vertex>","#include <begin_vertex>\nvGx=position.xz;");
    /* four reads a pixel, as before: the two sheets, the tile near and far */
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying vec2 vGx; uniform sampler2D uGm; uniform sampler2D uGf; uniform vec4 uGr; uniform vec4 uFr; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3; uniform vec3 uBare; uniform vec3 uSoil; uniform vec3 uLit; uniform vec3 uShd; uniform vec3 uMow; uniform vec3 uCs;")
      .replace("#include <map_fragment>",`{ vec2 fu=(vGx-uFr.xy)*uFr.zw, fe=min(fu,1.0-fu); vec4 gm=texture2D(uGm,(vGx-uGr.xy)*uGr.zw), d1=texture2D(map,vGx*0.4166667,-0.35), d2=texture2D(map,vec2(0.82*vGx.x-0.57*vGx.y,0.57*vGx.x+0.82*vGx.y)*0.0613+vec2(0.31,0.17),-0.9); vec2 fn=texture2D(uGf,fu).rg;
  float ins=smoothstep(0.004,0.03,min(fe.x,fe.y)), fr=smoothstep(60.0,260.0,length(vViewPosition)), li=mix(gm.b,fn.r,ins), wr=mix(gm.r,fn.g,ins), n2=d2.g-0.5, n1=d1.g-0.5;
  li*=1.0-uCs.z*smoothstep(0.42,0.82,texture2D(map,vGx*0.00033+uCs.xy).g+n1*0.08);   /* (slow cloud shadows over the hills) */
  float dry=smoothstep(0.10,1.05,gm.g+n2*0.60+n1*0.45+(d1.r-0.5)*0.35), br=smoothstep(0.42-0.12*fr,0.60+0.12*fr,wr+n2*0.62+n1*0.62-(d1.r-0.5)*0.36);
  float bl=d1.r*2.0, lm=mix(1.0,bl,0.62-0.22*dry)*(1.0+(d2.r-0.5)*1.15)*(1.0+n2*0.30);
  vec3 gr=mix(mix(uC1,uC2,clamp(0.5+n2*1.5+n1*0.4,0.0,1.0)),uC3,dry)*lm*(1.0+uMow.z*clamp(sin(dot(vGx,uMow.xy))*6.0,-1.0,1.0)*(1.0-dry)*(1.0-fr));
  gr=mix(gr,uBare*lm*0.80,0.62*smoothstep(0.08,0.50,wr));   /* (what is left standing where people walk is flat, dusty and brown) */
  float cl=mix(1.0,d1.b*2.0,0.92); float ds=smoothstep(0.30,0.62,gm.r+n2*0.5+n1*0.45);
  vec3 so=mix(uBare*(0.90+0.5*n2),uSoil,ds*ins)*cl*1.10*mix(1.0,d1.a,0.8);
  so*=mix(vec3(1.0),vec3(1.09,0.94,0.84),smoothstep(0.42,0.72,d2.g+n1*0.3))*(1.0-0.30*smoothstep(0.80,0.96,d1.g+n2*0.1)*(1.0-fr));   /* (number 30 outdoors: red and pale patches in the bare soil, stones and flecks near the lens) */
  float rd=smoothstep(0.50,0.78,min(gm.r,gm.a)+n1*0.45+n2*0.35);   /* (both full: a gravel road, its rim eaten by the grass) */
  so=mix(so,mix(uBare,vec3(0.17,0.16,0.145),0.5)*(0.35+0.65*cl)*(1.0+n2*0.5),rd);
  br=max(br,rd);
  vec3 c=mix(gr,uLit*(0.55+0.55*bl)*(1.0+n2*0.6),gm.a*0.85*(1.0-br));
  c=mix(c,so,br);
  diffuseColor.rgb*=c*mix(uShd,vec3(1.0),li); }`); };
  m.customProgramCacheKey=()=>"mx-land30"; const me=new THREE.Mesh(g,m); me.name="land"; me.receiveShadow=true; g.addEventListener("dispose",()=>{ gm.tex.dispose(); gm.fine.dispose(); }); return me; }

/* ---------------- the cards: trees and people are upright pictures that turn to the lens (one instanced draw call each); alpha-tested, on a multisampled canvas with smooth edges ---------------- */
/* (number 30 D: every card is lit from the sun's side: vL runs over the card as the light runs over a round thing: 1 = in the sun, 0 = turned away; the texture's own light and dark clumps break its edge. uSh, uSn = the two tones,
   uK = [saturation, how much the clumps count, their middle]) */
const FS_CARD=`uniform sampler2D map; uniform vec3 uGain; uniform vec3 uSh; uniform vec3 uSn; uniform vec3 uK; uniform float uMs; varying vec2 vUv; varying vec3 vT; varying float vCut; varying float vL;
#include <common>
#include <fog_pars_fragment>
void main(){ vec4 t=texture2D(map,vUv); float a=t.a;
  if(uMs>0.5){ a=clamp((a-vCut)/max(fwidth(a),0.002)+0.5,0.0,1.0); if(a<0.03) discard; } else { if(a<vCut) discard; a=1.0; }
  vec3 c=min(t.rgb/max(t.a,0.02),vec3(1.0)); c=c*(c*(c*0.305306011+0.682171111)+0.012522878);
  float lm=dot(c,vec3(0.3,0.59,0.11)); c=mix(vec3(lm),c,uK.x)*mix(uSh,uSn,smoothstep(0.12,0.88,vL+(sqrt(lm)-uK.z)*uK.y));
  gl_FragColor=vec4(c*vT*uGain,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
const VS_TREE=`uniform float uT; uniform vec2 uSd; varying float vL; attribute vec4 aP; attribute vec4 aU; attribute vec3 aT; attribute float aV; varying vec2 vUv; varying vec3 vT; varying float vCut;
#include <common>
#include <fog_pars_vertex>
void main(){ vec2 n=cameraPosition.xz-aP.xz; float d=max(length(n),0.01); n/=d; float el=clamp((cameraPosition.y-aP.y-aP.w*0.5)/d,0.0,1.4); float w=abs(aU.z-aU.x)*aT.z;
  vec3 up=normalize(vec3(-n.x*0.62*el,1.0,-n.y*0.62*el)), p=vec3(aP.xyz)+(vec3(n.y,0.0,-n.x)*(position.x*w+position.y*position.y*aP.w*(0.010*sin(uT*0.9+aP.x*0.31+aP.z*0.17)+0.005*sin(uT*2.3+aP.x*1.7)))+up*(position.y*aP.w))*aV;   /* (brief 93: the tops sway a little, each in its own time) */
  vL=0.42+0.24*dot(n,uSd)+dot(vec2(n.y,-n.x),uSd)*position.x*1.05+(position.y-0.50)*0.52;
  vec4 mvPosition=viewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mvPosition;
  vUv=vec2(mix(aU.x,aU.z,position.x+0.5),mix(aU.w,aU.y,position.y)); vT=vec3(aT.x*1.04,aT.x,aT.x*0.94)*vec3(1.0+aT.y,1.0,1.0-aT.y); vCut=mix(0.46,0.2,smoothstep(30.0,220.0,d));
  #include <fog_vertex>
}`;
const VS_MAN=`uniform vec2 uSd; varying float vL; attribute vec4 aP; attribute vec4 aD; attribute float aV; uniform vec4 uSpot[6]; uniform vec4 uLead; uniform float uT; uniform float uMir; varying vec2 vUv; varying vec3 vT; varying float vCut;
#include <common>
#include <fog_pars_vertex>
void main(){ vec2 n=cameraPosition.xz-aP.xz; float d=max(length(n),0.01); n/=d; vec2 lk=vec2(cos(aP.w),sin(aP.w)), tl=uLead.xy-aP.xz; float dl=max(length(tl),0.01); tl/=dl;
  float fo=uLead.w*(1.0-smoothstep(uLead.z*0.7,uLead.z,dl))*step(0.2,fract(aD.y*5.3))*step(-0.25,dot(tl,lk)); lk=normalize(mix(lk,tl,fo*0.9)+vec2(0.0001,0.0));
  float ca=dot(lk,n), sa=dot(lk,vec2(n.y,-n.x)), vw=floor(min(atan(abs(sa),ca)/0.7853982+0.5,4.0)), ex=0.0;
  for(int i=0;i<6;i++) ex=max(ex,uSpot[i].w*(1.0-smoothstep(uSpot[i].z*0.4,uSpot[i].z,distance(uSpot[i].xy,aP.xz))));
  float on=step(fract(aD.y*7.31)*0.86+0.08,ex)*step(-0.35,sin(uT*(2.0+aD.y*2.4)+aD.y*41.0)), flip=(vw>0.5&&vw<3.5)?(sa>0.0?uMir:1.0-uMir):step(0.5,fract(aD.y*3.7));
  float col=mod(aD.x,2.0)*10.0+on*5.0+vw, row=floor(aD.x*0.5+0.01), el=clamp((cameraPosition.y-aP.y-1.0)/d,0.0,1.2), k=aV*aD.z*step(1.7,d), hop=on*abs(sin(uT*6.6+aD.y*40.0))*0.06;
  vec3 up=normalize(vec3(-n.x*0.4*el,1.0,-n.y*0.4*el)), p=aP.xyz+(vec3(n.y,0.0,-n.x)*(position.x*1.1)+up*(position.y*2.2+hop))*k;
  vL=0.48+0.34*dot(n,uSd)+dot(vec2(n.y,-n.x),uSd)*position.x*2.6+(position.y-0.4)*0.42;
  vec4 mvPosition=viewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mvPosition;
  float u=mix(0.5+position.x,0.5-position.x,flip); vUv=vec2((col+0.012+u*0.976)/20.0,(row+1.0-0.004-position.y*0.972)/8.0);
  vT=vec3(aD.w)*vec3(1.0+0.12*(fract(aD.y*9.7)-0.5),1.0,1.0-0.12*(fract(aD.y*9.7)-0.5)); vCut=mix(0.5,0.22,smoothstep(14.0,110.0,d));
  #include <fog_vertex>
}`;
const CARDM={fog:true,side:THREE.DoubleSide,alphaToCoverage:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.ZeroFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor};   /* (the alpha only sets the coverage: the canvas keeps its own) */
const MSC=new WeakMap();   /* is the canvas itself multisampled (the Fire TV's is: smooth edges by coverage) */
function msOf(r){ let v=MSC.get(r); if(v===undefined){ v=0; try{ const a=r.getContext().getContextAttributes(); v=a&&a.antialias&&r.getContext().getParameter(0x80A9)>1?1:0; }catch(e){} MSC.set(r,v); } return v; }
function cardMesh(name,vs,map,attrs,n,extra){
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-0.5,0,0,0.5,0,0,0.5,1,0,-0.5,1,0]),3)); g.setIndex([0,1,2,0,2,3]);
  for(const k in attrs) g.setAttribute(k,attrs[k]); g.instanceCount=n;
  const U=Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog),{map:{value:map},uGain:{value:new THREE.Vector3(1,1,1)},uMs:{value:0},uSd:{value:new THREE.Vector2(1,0)},uSh:{value:new THREE.Vector3(1,1,1)},uSn:{value:new THREE.Vector3(1,1,1)},uK:{value:new THREE.Vector3(1,0,0.4)}},extra||{});
  const m=new THREE.ShaderMaterial(Object.assign({uniforms:U,vertexShader:vs,fragmentShader:FS_CARD},CARDM)), me=new THREE.Mesh(g,m); me.name=name; me.frustumCulled=false; me.matrixAutoUpdate=false;
  me.onBeforeRender=r=>{ U.uMs.value=r.getRenderTarget()===null?msOf(r):0; }; return me; }

/* ---------------- fences, banners, and what stands behind them: one mesh on one drawn sheet ---------------- */
const SHEET={};
/* (number 30 D) the outlines of the vehicles, metres from the middle (front = +), metres up */
const VPROF={ car:[[-2.28,0.36],[-2.3,0.90],[-1.62,0.98],[-1.02,1.42],[0.48,1.42],[1.18,0.98],[2.22,0.82],[2.3,0.36]], pickup:[[-2.6,0.46],[-2.6,1.06],[-0.36,1.06],[-0.24,1.70],[0.56,1.70],[1.22,1.12],[2.5,1.0],[2.58,0.46]], van:[[-2.42,0.40],[-2.45,1.92],[-2.2,2.02],[1.30,2.02],[1.95,1.22],[2.42,1.02],[2.45,0.40]], home:[[-4.7,0.55],[-4.75,3.0],[4.1,3.05],[4.6,2.55],[4.15,2.35],[3.75,2.25],[4.45,1.42],[4.75,1.3],[4.78,0.55]] };
const VSIDE={car:[2,256.6,149.2,320,4.6,1.98],pickup:[158,256.6,324.4,320,5.2,1.98],van:[334,256,490.8,320,4.9,2.0],home:[2,324.2,165.2,382,9.6,3.4]};   /* its place on the sheet, how many metres long and high that is */
/* the sheet (512 x 384 design units; number 30 D: 256-384: the sides of the vehicles): rows of fence that repeat along u, a row of banners, vehicles' sides, the flag, a white block for plain colours */
function sheetTex(lo){ const key=lo?1:2; if(SHEET[key]) return SHEET[key]; const c=canvas(512*key,384*key), x=c.getContext("2d"), R=rngf(77); x.scale(key,key); x.clearRect(0,0,512,384);
  /* 0-48: the wooden snow fence, 16 m wide: slats on two wires */
  for(let i=0;i<128;i++){ const px=i*4, t=R(), g=120+t*60; x.fillStyle=t<0.55?`rgb(${g+26|0},${g*0.62|0},${g*0.44|0})`:`rgb(${g*0.96|0},${g*0.86|0},${g*0.72|0})`; const y0=2+R()*3; x.fillRect(px+0.6,y0,2.3,47-y0-R()*2); } x.fillStyle="#6a6258"; x.fillRect(0,11,512,1.2); x.fillRect(0,35,512,1.2);
  /* 48-96: the orange plastic fence of the nineties */
  x.fillStyle="#f0641a"; x.fillRect(0,49,512,46); x.globalCompositeOperation="destination-out"; x.fillStyle="#000"; for(let j=0;j<5;j++) for(let i=0;i<86;i++) x.fillRect(i*6+(j%2?3:0)+0.9,51.5+j*9,3.4,5.6); x.globalCompositeOperation="source-over"; x.fillStyle="#ff8436"; x.fillRect(0,49,512,2.4); x.fillRect(0,92.4,512,2.4);
  /* 96-128: a rope with pennants */
  const pc=["#d8202a","#f4f2ea","#2456c8","#f2c21c","#f4f2ea","#1e8a46"]; x.fillStyle="#e8e4d8"; x.fillRect(0,97,512,2.2); for(let i=0;i<32;i++){ x.fillStyle=pc[i%6]; x.beginPath(); x.moveTo(i*16+1.5,98); x.lineTo(i*16+13.5,98); x.lineTo(i*16+7.5,124); x.fill(); }
  /* 128-160: the banners (our own words) */
  const W=(t,cx,cy,s,f,o)=>{ x.font="italic 900 "+s+"px 'Arial Black',Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; if(o){ x.lineWidth=s*0.16; x.strokeStyle=o; x.lineJoin="round"; x.strokeText(t,cx,cy); } x.fillStyle=f; x.fillText(t,cx,cy); };
  [["#d8202a","MOTOCROSS WAR","#ffffff","#3a0509"],["#101320","HOLESHOT","#f4c45a",null],["#f2f2f4","FULL SEND","#c8141e",null],["#1d4fc0","BIG AIR","#ffffff","#06164a"]].forEach((b,i)=>{ x.fillStyle=b[0]; x.fillRect(i*128,128,128,32); x.fillStyle="rgba(255,255,255,.16)"; x.fillRect(i*128,128,128,4); W(b[1],i*128+64,145,b[1].length>10?13:19,b[2],b[3]); x.fillStyle="rgba(0,0,0,.25)"; x.fillRect(i*128,158,128,2); });
  [["#f0b41c","LAST LAP","#17181e",null],["#16181f","MX WAR","#ffffff","#c8141e"],["#1e8a46","WIDE OPEN","#ffffff","#0a3a1c"],["#e8501a","ROOST","#ffffff","#5a1804"]].forEach((b,i)=>{ x.fillStyle=b[0]; x.fillRect(i*112,210,112,28); x.fillStyle="rgba(255,255,255,.16)"; x.fillRect(i*112,210,112,3); W(b[1],i*112+56,225,b[1].length>8?14:17,b[2],b[3]); });
  x.fillStyle="#e9e9ea"; x.fillRect(0,240,448,16); x.fillStyle="rgba(90,100,120,.35)"; for(let i=0;i<56;i++) x.fillRect(i*8,240,1.2,16);   /* (a plain white plastic fence) */
  /* 160-208: the side of a motorhome (0-128), of a race truck (128-256), of a van (256-352) */
  const win=(a,b,w,h)=>{ x.fillStyle="#1e2832"; x.fillRect(a,b,w,h); x.fillStyle="rgba(170,200,225,.5)"; x.fillRect(a+1,b+1,w-2,h*0.4); };
  x.fillStyle="#efe9da"; x.fillRect(0,160,128,48); x.fillStyle="#b06a32"; x.fillRect(0,184,128,4); x.fillStyle="#7a4a28"; x.fillRect(0,189,128,2); [6,30,72,98].forEach(a=>win(a,167,17,12)); x.fillStyle="#d8d0bc"; x.fillRect(52,166,13,36); win(54,168,9,9); x.fillStyle="#2a2620"; x.fillRect(0,202,128,6);
  x.fillStyle="#f4f4f4"; x.fillRect(128,160,128,48); x.fillStyle="#c8141e"; x.beginPath(); x.moveTo(128,208); x.lineTo(186,160); x.lineTo(214,160); x.lineTo(156,208); x.fill(); x.fillStyle="#15182a"; x.beginPath(); x.moveTo(162,208); x.lineTo(220,160); x.lineTo(228,160); x.lineTo(170,208); x.fill(); W("MX WAR",218,186,15,"#15182a",null); x.fillStyle="#222"; x.fillRect(128,203,128,5);
  x.fillStyle="#fff"; x.fillRect(256,160,96,48); [262,284,308].forEach(a=>win(a,166,18,13)); x.fillStyle="rgba(0,0,0,.28)"; x.fillRect(256,182,96,1.5); x.fillRect(304,164,1.5,40); x.fillStyle="#26221e"; x.fillRect(256,202,96,6);
  /* 352-448 x 160-208: the big flag */
  for(let i=0;i<13;i++){ x.fillStyle=i%2?"#f4f2ee":"#b8202e"; x.fillRect(352,160+i*48/13,96,48/13+0.4); } x.fillStyle="#23305e"; x.fillRect(352,160,40,26); x.fillStyle="#fff"; for(let j=0;j<5;j++) for(let i=0;i<6;i++) x.fillRect(355+i*6.2,162.5+j*4.8,2,2);
  /* 448-512 x 160-224: plain white; 0-448 x 210-256: canvas roofs */
  x.fillStyle="#fff"; x.fillRect(448,160,64,96);
  { /* a side: sc units a metre, the profile (metres from the middle, metres up) as in car(); white = the paint (the vertex colour), dark glass, black tyres, a shadow under the sill */
    const side=(X,Y,sc,L,prof,glass,wh,rw,extra)=>{ const px=a=>X+(a+L/2)*sc, py=b=>Y-b*sc, poly=(p,f)=>{ x.fillStyle=f; x.beginPath(); p.forEach((q,i)=>i?x.lineTo(px(q[0]),py(q[1])):x.moveTo(px(q[0]),py(q[1]))); x.closePath(); x.fill(); }; poly(prof,"#f2f2f2"); const g=x.createLinearGradient(0,py(1.1),0,py(0.3)); g.addColorStop(0,"rgba(0,0,0,0)"); g.addColorStop(0.45,"rgba(0,0,0,.10)"); g.addColorStop(1,"rgba(0,0,0,.42)"); poly(prof,g); glass.forEach(p=>{ poly(p,"#1b232b"); x.save(); x.beginPath(); p.forEach((q,i)=>i?x.lineTo(px(q[0]),py(q[1])):x.moveTo(px(q[0]),py(q[1]))); x.clip(); x.fillStyle="rgba(150,180,205,.42)"; x.fillRect(px(-L/2),py(p[1][1]),L*sc,sc*0.16); x.restore(); }); if(extra) extra(px,py,sc);
      wh.forEach(a=>{ x.fillStyle="#0c0c0d"; x.beginPath(); x.arc(px(a),py(rw),(rw+0.07)*sc,0,7); x.fill(); x.fillStyle="#8c9096"; x.beginPath(); x.arc(px(a),py(rw),rw*0.56*sc,0,7); x.fill(); x.fillStyle="#2a2c30"; x.beginPath(); x.arc(px(a),py(rw),rw*0.2*sc,0,7); x.fill(); }); }, line=(px,py,a,b0,b1)=>{ x.fillStyle="rgba(0,0,0,.35)"; x.fillRect(px(a),py(b1),1,(b1-b0)*(py(0)-py(1))); };
    side(2,320,32,4.6,VPROF.car,[[[-1.35,1.0],[-0.95,1.36],[-0.22,1.38],[-0.22,1.0]],[[-0.14,1.0],[-0.14,1.38],[0.42,1.36],[1.0,1.0]]],[-1.42,1.42],0.33,(px,py)=>{ line(px,py,-0.18,0.4,1.0); line(px,py,0.85,0.4,0.95); });
    side(158,320,32,5.2,VPROF.pickup,[[[-0.15,1.12],[-0.08,1.62],[0.5,1.62],[1.05,1.12]]],[-1.62,1.68],0.38,(px,py,sc)=>{ line(px,py,-0.32,0.5,1.6); x.fillStyle="rgba(0,0,0,.18)"; x.fillRect(px(-2.6),py(1.02),2.2*sc,1.4); });
    side(334,320,32,4.9,VPROF.van,[[[0.95,1.2],[0.95,1.72],[1.45,1.72],[1.95,1.2]],[[-0.1,1.2],[-0.1,1.72],[0.8,1.72],[0.8,1.2]],[[-2.2,1.2],[-2.2,1.72],[-0.3,1.72],[-0.3,1.2]]],[-1.5,1.55],0.35,(px,py)=>{ line(px,py,0.87,0.4,1.8); line(px,py,-0.2,0.4,1.8); });
    side(2,382,17,9.6,VPROF.home,[[[3.3,1.5],[3.3,2.15],[3.75,2.15],[4.35,1.5]],[[-3.9,1.75],[-3.9,2.45],[-2.5,2.45],[-2.5,1.75]],[[-0.2,1.75],[-0.2,2.45],[1.0,2.45],[1.0,1.75]]],[-2.6,3.35],0.42,(px,py,sc)=>{ x.fillStyle="#a8643a"; x.fillRect(px(-4.8),py(1.45),8.0*sc,2.2); x.fillStyle="#6a4630"; x.fillRect(px(-4.8),py(1.2),8.0*sc,1.2); x.fillStyle="rgba(0,0,0,.14)"; x.fillRect(px(-1.7),py(2.5),0.9*sc,2.0*sc); }); }
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.wrapS=THREE.RepeatWrapping; t.wrapT=THREE.ClampToEdgeWrapping; t.anisotropy=getAniso(); t.needsUpdate=true; t.name="sheet"; return SHEET[key]=t; }
/* a growing list of triangles on the sheet: position, normal, colour, uv */
function Soup(){ this.P=[]; this.N=[]; this.C=[]; this.U=[]; this.O=[]; this.o=[0,0,0,0]; this.W=[]; this.w=null; }   /* (brief 93: w = [a, b, c, d, kind] while cloth is drawn: how freely each corner of a quad moves 0..1; kind 0 fence, 0.25 a fence's back, 1 a flag) */
Soup.prototype.piece=function(x,z,top,r,low){ this.o=[x,z,top,low?r:0]; const T=this.tall=this.tall||[], n=this.P.length/3; if(T.length&&T[T.length-1].b<0) T[T.length-1].b=n; const W=this.lows=this.lows||[]; if(W.length&&W[W.length-1].b<0) W[W.length-1].b=n; (low?W:T).push({x,z,top,r,a:n,b:-1,v:1}); return this; };   /* (what follows is one thing: its middle, the height of its top, how far it reaches) */
Soup.prototype.quad=function(a,b,c,d,n,col,r){ /* a b c d: bottom left, bottom right, top right, top left; r = [u0, v0 (top), u1, v1 (bottom)] in design units or null = plain */
  const u0=r?r[0]/512:0.95, u1=r?r[2]/512:0.96, v0=r?1-r[1]/384:0.44, v1=r?1-r[3]/384:0.435, V=[a,b,c,a,c,d], T=[[u0,v1],[u1,v1],[u1,v0],[u0,v1],[u1,v0],[u0,v0]]; for(let i=0;i<6;i++){ this.P.push(V[i][0],V[i][1],V[i][2]); this.N.push(n[0],n[1],n[2]); this.C.push(col[0],col[1],col[2]); this.U.push(T[i][0],T[i][1]); this.O.push(this.o[0],this.o[1],this.o[2],this.o[3]); const w=this.w; this.W.push(w?Math.round(w[i===0||i===3?0:i===1?1:i===5?3:2]*255):0,w?Math.round(w[4]*255):0); } };
/* a box at (x, y0, z), turned by th (its length along the heading), length l, height h, width w; no bottom; side / end = sheet rects for its faces; tp = taper of the top */
Soup.prototype.box=function(x,y,z,th,l,h,w,col,side,end,tp,tcol){ const c=Math.cos(th), s=Math.sin(th), t=tp||0, p=(a,b,e)=>[x+c*a-s*e,y+b,z+s*a+c*e], L=l/2, W=w/2, lt=L*(1-t), wt=W*(1-t*0.6), ty=(sd)=>[-s*sd,0.25,c*sd];
  this.quad(p(-L,0,W),p(L,0,W),p(lt,h,wt),p(-lt,h,wt),ty(1),col,side); this.quad(p(L,0,-W),p(-L,0,-W),p(-lt,h,-wt),p(lt,h,-wt),ty(-1),col,side);
  this.quad(p(L,0,W),p(L,0,-W),p(lt,h,-wt),p(lt,h,wt),[c,0.25,s],col,end||null); this.quad(p(-L,0,-W),p(-L,0,W),p(-lt,h,wt),p(-lt,h,-wt),[-c,0.25,-s],col,end||null);
  this.quad(p(-lt,h,wt),p(lt,h,wt),p(lt,h,-wt),p(-lt,h,-wt),[0,1,0],tcol||col,null); };
Soup.prototype.post=function(x,y,z,h,r,col){ if(this.lo&&r<0.06){ for(const [a,b] of [[1,0],[0,1]]) this.quad([x-a*r,y,z-b*r],[x+a*r,y,z+b*r],[x+a*r,y+h,z+b*r],[x-a*r,y+h,z-b*r],[b*0.8,0.5,a*0.8],col,null); return; }   /* (the TV: two crossed strips) */ const p=[]; for(let i=0;i<3;i++){ const a=i/3*TAU+0.5; p.push([x+Math.cos(a)*r,z+Math.sin(a)*r,Math.cos(a),Math.sin(a)]); } for(let i=0;i<3;i++){ const a=p[i], b=p[(i+1)%3]; this.quad([a[0],y,a[1]],[b[0],y,b[1]],[b[0],y+h,b[1]],[a[0],y+h,a[1]],[(a[2]+b[2])*0.8,0.35,(a[3]+b[3])*0.8],col,null); } };
Soup.prototype.beam=function(a,b,r,col){ const dx=b[0]-a[0], dz=b[2]-a[2], l=Math.hypot(dx,dz)||1, nx=-dz/l*r, nz=dx/l*r; this.quad([a[0],a[1]-r,a[2]],[b[0],b[1]-r,b[2]],[b[0],b[1]+r,b[2]],[a[0],a[1]+r,a[2]],[nx/r,0.4,nz/r],col,null); this.quad([a[0]-nx,a[1],a[2]-nz],[b[0]-nx,b[1],b[2]-nz],[b[0]+nx,b[1],b[2]+nz],[a[0]+nx,a[1],a[2]+nz],[0,1,0],col,null); };
Soup.prototype.mesh=function(lo){ const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(this.P,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(this.N,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(this.C,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(this.U,2)); g.setAttribute("aO",new THREE.Float32BufferAttribute(this.O,4)); const TL=this.tall||[], nv=this.P.length/3; if(TL.length&&TL[TL.length-1].b<0) TL[TL.length-1].b=nv; const LW=this.lows||[]; if(LW.length&&LW[LW.length-1].b<0) LW[LW.length-1].b=nv; g.setAttribute("aV",new THREE.BufferAttribute(new Uint8Array(nv).fill(1),1)); g.setAttribute("aW",new THREE.BufferAttribute(new Uint8Array(this.W),2,true));
  const m=new THREE.MeshLambertMaterial({map:sheetTex(lo),vertexColors:true,alphaTest:0.42,side:THREE.DoubleSide}); m.userData.keepMaps=true;
  const E={uEye:{value:new THREE.Vector4(0,0,0,0)},uTgt:{value:new THREE.Vector4(0,0,0,0)}}; m.userData.eye=E;
  m.onBeforeCompile=sh=>{ Object.assign(sh.uniforms,E,WIND);
    /* (set at a camera cut, uEye.w = how far the subject is, 0 = leave everything: a piece in front of the lens whose top reaches over the line to the subject is gone for that shot) */
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nattribute vec4 aO; attribute float aV; attribute vec2 aW; uniform vec4 uEye; uniform vec4 uTgt;\n"+GLSL_WIND).replace("#include <begin_vertex>","#include <begin_vertex>\nif(uEye.w>0.0&&aO.w>0.0){ vec2 ev=aO.xy-uEye.xz, ew=uTgt.xz-uEye.xz; float ed=max(length(ev),0.01), eh=mix(uEye.y,uTgt.y,clamp(ed/uEye.w,0.0,1.0)); if(ed<aO.w+1.6||(ed<uEye.w*1.1+aO.w&&aO.z>eh-0.12&&dot(ev,ew)>0.17*ed*max(length(ew),0.01))) transformed=vec3(aO.x,-900.0,aO.y); }\nif(aV<0.5) transformed=vec3(0.0,-900.0,0.0);\nif(aW.x>0.002){ vec2 nn=normal.xz/max(0.01,length(normal.xz))*(aW.y>0.1&&aW.y<0.5?-1.0:1.0); float w=aW.x, a1=dot(position.xz,vec2(0.83,0.61)), g=gustAt(position.xz), s; if(aW.y>0.5){ float ph=uT*(5.4+2.0*g)-w*5.2+a1*0.9; s=w*(0.17*sin(ph)+0.13*sin(uT*1.7+a1*0.3)); transformed.y+=0.05*w*sin(ph*0.6+1.0); vColor.rgb*=1.0+0.30*w*cos(ph); } else { float ph=uT*3.1+a1*1.7, k=knockAt(position.xz); s=w*(0.035*sin(ph)+0.018*sin(uT*8.3+a1*4.1)+g*(0.05+0.11*sin(uT*18.0+a1*2.7))+k*0.42); transformed.y-=abs(k)*w*0.07; vColor.rgb*=1.0+w*(0.05*cos(ph)+0.12*g*cos(uT*18.0+a1*2.7)); } transformed.xz+=nn*s; }");
    sh.fragmentShader=sh.fragmentShader.replace("#include <normal_fragment_begin>","float faceDirection=1.0; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;"); }; m.customProgramCacheKey=()=>"mx-soup4";   /* (the normals are given: a face seen from behind keeps its own light; three.js would turn a roof's normal down and paint it black) */
  const me=new THREE.Mesh(g,m); me.name="fences"; me.userData.tall=TL; me.userData.low=LW; me.frustumCulled=false; return me; };
const FENCE={snow:{r:[0,2,512,47],h:1.2,m:16},orange:{r:[0,49,512,95],h:1.1,m:16},rope:{r:[0,96.5,512,126],h:0.62,y:0.52,m:16},banner:{r:[0,128,512,160],h:0.98,y:0.06,m:16},banner2:{r:[0,210,448,238],h:0.98,y:0.06,m:14},white:{r:[0,240,448,255],h:0.9,y:0.1,m:14}};
function fences(S,C,G,L,V,E,look,q){
  const yr=look.year||1998, old=yr<1984, mod=yr>=2004, wood=lin(old?"#8a6a48":"#a07a50"), steel=lin("#d8d8d4"), tip=lin("#ff6a10");
  for(let sd=0;sd<2;sd++){ const R=E.side[sd], n=E.n; for(let i=0;i<n;i++){ const a=R[i], b=R[(i+1)%n]; if(!a.ok) continue; const hot=E.hot[i], ph=vnoise(i*0.11+sd*40,2.2); S.piece((a.x+b.x)/2,(a.z+b.z)/2,Math.max(a.y,b.y)+1.1,2.0,true);
      if(i%(q.lo?2:1)===0||!R[(i-1+n)%n].ok||!b.ok){ if(old) S.post(a.x,a.y-0.1,a.z,1.35,0.045,wood); else { S.post(a.x,a.y-0.1,a.z,1.25,0.04,mod?steel:wood); if(!q.lo) S.post(a.x,a.y+1.15,a.z,0.12,0.05,tip); } }
      if(!b.ok||Math.hypot(a.x-b.x,a.z-b.z)>E.st*1.8) continue;
      let k=old?(hot>0.7||ph>0.62?"snow":"rope"):mod?(hot>0.66&&ph>0.36?(ph>0.60?"banner2":"banner"):ph>0.72?"white":ph>0.52?"orange":"rope"):(hot>0.92&&ph>0.3?(ph>0.56?"banner2":"banner"):hot>0.62?(ph>0.45?"orange":"snow"):ph>0.66?"snow":"rope");
      const F=FENCE[k], uw=F.r[2], u0=Math.min((sd?1-((a.s+E.st)/F.m)%1:(a.s/F.m)%1)*uw,uw<512?uw-E.st/F.m*uw:1e9), u1=u0+E.st/F.m*uw,   /* (the lettering reads from the track, on both sides) */
        y0=(F.y||0.02), lit=0.92+0.1*vnoise(i*0.7,5); let na=[Math.sin(a.th)*(sd?-1:1)*0.6,0.7,Math.cos(a.th)*(sd?1:-1)*0.6];
      const A=[a.x,a.y+y0,a.z], B=[b.x,b.y+y0,b.z], T=[b.x,b.y+y0+F.h,b.z], Q=[a.x,a.y+y0+F.h,a.z]; const col=[lit,lit,lit], hang=k==="rope", w0t=hang?0.10:k==="snow"?0.55:0.85, w0b=hang?1:0.04;   /* (brief 93: rope: the pennants swing under it; a fence is held at its foot) */ S.w=sd?[w0b,w0b,w0t,w0t,0]:[w0b,w0b,w0t,w0t,0];
      if(k!=="banner"&&k!=="banner2"){ if(sd) S.quad(B,A,Q,T,na,col,[u0,F.r[1],u1,F.r[3]]); else S.quad(A,B,T,Q,na,col,[u0,F.r[1],u1,F.r[3]]); S.w=null; continue; }
      /* a banner is printed on both sides: one face to the track, one to the people behind it, each reads the right way */
      const ox=-Math.sin(a.th)*(sd?0.03:-0.03), oz=Math.cos(a.th)*(sd?0.03:-0.03), mv=(p,e)=>[p[0]+ox*e,p[1],p[2]+oz*e], w0=Math.min((sd?(a.s/F.m)%1:1-((a.s+E.st)/F.m)%1)*uw,uw<512?uw-E.st/F.m*uw:1e9), w1=w0+E.st/F.m*uw, r1=[u0,F.r[1],u1,F.r[3]], r2=[w0,F.r[1],w1,F.r[3]], P=(p,e)=>mv(p,e);
      const back=[w0b,w0b,w0t,w0t,0.25]; if(sd){ S.quad(P(B,-1),P(A,-1),P(Q,-1),P(T,-1),na,col,r1); S.w=back; S.quad(P(A,1),P(B,1),P(T,1),P(Q,1),[-na[0],na[1],-na[2]],col,r2); } else { S.quad(P(A,-1),P(B,-1),P(T,-1),P(Q,-1),na,col,r1); S.w=back; S.quad(P(B,1),P(A,1),P(Q,1),P(T,1),[-na[0],na[1],-na[2]],col,r2); } S.w=null; } } }
const CARS=["#8a1c1e","#d8d6d0","#2a3f66","#3a3a3e","#b8b4a8","#5a6e4a","#c8a868","#1e1e22","#7a8aa0","#8a5a34","#efece4","#4a6a8a"];
function car(S,x,y,z,th,kind,rnd,yr){ const col=lin(CARS[(rnd()*CARS.length)|0]), gl=lin("#1c242c"), rub=lin("#141414"), c=Math.cos(th), s=Math.sin(th), at=(a)=>[x+c*a,z+s*a]; S.piece(x,z,y+(kind==="truck"?3.9:kind==="home"?3.1:kind==="van"?2.1:1.6),kind==="truck"?8.5:kind==="home"?5.2:2.8);
  /* (number 30 D) one of the four: its outline drawn out to its width, the sides cut out of the sheet with their wheels: fewer triangles than the two boxes it was, and a car's shape */
  if(VPROF[kind]){ const W=kind==="home"?1.2:kind==="van"?0.98:0.9, P=VPROF[kind], r=VSIDE[kind], ins=kind==="car"||kind==="pickup"?0.10:0.03, c2=kind==="home"?mul(lin("#efe9da"),0.95):col, pt=(a,b,e)=>[x+c*a-s*e,y+b,z+s*a+c*e]; for(const sd of [1,-1]) S.quad(pt(-r[4]/2,0,W*sd),pt(r[4]/2,0,W*sd),pt(r[4]/2,r[5],(W-ins)*sd),pt(-r[4]/2,r[5],(W-ins)*sd),[-s*sd,0.3,c*sd],c2,[r[0],r[1],r[2],r[3]]);
    for(let i=0;i<P.length-1;i++){ const a=P[i], b=P[i+1], dx=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dx,dy)||1, wa=W-ins*a[1]/r[5]-0.02, wb=W-ins*b[1]/r[5]-0.02, glass=kind==="car"?i===2||i===4:kind==="pickup"?i===2||i===4:kind==="van"?i===3:i===4||i===5; if(kind==="pickup"&&i===1) { S.quad(pt(a[0],a[1]-0.34,wa),pt(b[0],b[1]-0.34,wb),pt(b[0],b[1]-0.34,-wb),pt(a[0],a[1]-0.34,-wa),[0,1,0],mul(col,0.45),null); continue; } S.quad(pt(a[0],a[1],wa),pt(b[0],b[1],wb),pt(b[0],b[1],-wb),pt(a[0],a[1],-wa),[-dy/l*c,dx/l+0.05,-dy/l*s],glass?gl:c2,null); } }
  else if(kind==="home"){ const m=mul(lin("#ffffff"),0.95); S.box(x,y+0.5,z,th,8.2,2.6,2.4,m,[0,160,128,206],null,0.02); const p=at(4.7); S.box(p[0],y+0.45,p[1],th,1.5,1.35,2.1,mul(lin("#e6dfce"),1),null,null,0.25); S.box(x,y+0.05,z,th,8,0.5,2.1,rub); }
  else if(kind==="truck"){ S.box(x,y+0.95,z,th,12.5,2.9,2.5,[1,1,1],[128,160,256,206]); S.box(x,y+0.1,z,th,12,0.9,2.2,rub); const p=at(8); S.box(p[0],y+0.5,p[1],th,2.6,2.5,2.4,col,null,null,0.12); }
  else if(S.lo&&(kind==="pickup"||kind==="car")){ /* (the TV: body and cabin, no separate underbody) */ const pk=kind==="pickup", wag=!pk&&yr<1988&&rnd()<0.6; S.box(x,y+0.16,z,th,pk?5.0:4.6,pk?0.88:0.78,pk?1.85:1.78,col); const p=at(pk?0.45:wag?-0.45:-0.15); S.box(p[0],y+(pk?1.02:0.92),p[1],th,pk?1.75:wag?3.0:2.3,pk?0.68:0.56,pk?1.7:1.6,gl,null,null,wag?0.12:0.22,col); }
  else if(kind==="pickup"){ S.box(x,y+0.42,z,th,5.0,0.62,1.85,col); const p=at(0.45); S.box(p[0],y+1.02,p[1],th,1.75,0.68,1.7,gl,null,null,0.2,col); S.box(x,y+0.05,z,th,4.6,0.4,1.7,rub); }
  else { const wag=yr<1988&&rnd()<0.6; S.box(x,y+0.36,z,th,4.6,0.58,1.78,col); const p=at(wag?-0.45:-0.15); S.box(p[0],y+0.92,p[1],th,wag?3.0:2.3,0.56,1.6,gl,null,null,wag?0.12:0.24,col); S.box(x,y+0.05,z,th,4.2,0.34,1.65,rub); } }
function tent(S,x,y,z,th,w,l,col){ const c=Math.cos(th), s=Math.sin(th), p=(a,b,h)=>[x+c*a-s*b,y+h,z+s*a+c*b], L=l/2, W=w/2, T=p(0,0,3.35), st=lin("#c8c8cc"); S.piece(x,z,y+3.35,Math.max(w,l)*0.6); [[-L,-W],[L,-W],[L,W],[-L,W]].forEach((e,i,A)=>{ const f=A[(i+1)%4], a=p(e[0],e[1],2.35), b=p(f[0],f[1],2.35), a0=p(e[0],e[1],2.08), b0=p(f[0],f[1],2.08), k=i%2?0.86:1; S.quad(a,b,T,T,[(a[0]+b[0])/2-x,1.6,(a[2]+b[2])/2-z],mul(col,k),null); S.quad(a0,b0,b,a,[(a[0]+b[0])/2-x,0.4,(a[2]+b[2])/2-z],mul(col,0.8),null); S.post(a[0],y,a[2],2.35,0.04,st); }); }
function flag(S,x,y,z,h,w,big,col,th){ const st=lin("#d4d4d8"), c=Math.cos(th), s=Math.sin(th); S.piece(x,z,y+h,big?3:1); S.post(x,y,z,h,big?0.09:0.045,st); const fh=w*0.56, n=big?7:S.lo?(w<2.1&&S.far?1:3):4, R=big||!col?[352,160,448,208]:null, pt=(u,v)=>[x+c*w*u,y+h-fh*(1-v)-w*(0.06-0.01*v)*u,z+s*w*u]; for(let i=0;i<n;i++){ const u=i/n, v=(i+1)/n, k=big?1:0.55; S.w=[u*k,v*k,v*k,u*k,1]; S.quad(pt(u,0),pt(v,0),pt(v,1),pt(u,1),[-s*0.5,0.7,c*0.5],col||[1,1,1],R?[R[0]+(R[2]-R[0])*u,R[1],R[0]+(R[2]-R[0])*v,R[3]]:null); } S.w=null; }   /* (brief 93: strips of cloth from the pole out: it waves) */
/* (number 30 outdoors) what people bring: folding chairs, coolers, umbrellas, pop-up tents in little camps on the bank behind the fence; the ambulance and the water truck standing */
const PICK=["#d62828","#1f4fc4","#f2c21c","#1e8a46","#e8701a","#f2f0ea","#2a8fb0"];
function chair(S,x,y,z,th,col){ const c=Math.cos(th), s=Math.sin(th); S.piece(x,z,y+0.9,0.6,true); S.box(x,y+0.2,z,th,0.5,0.06,0.5,col); const b=[x-c*0.24,z-s*0.24]; S.box(b[0],y+0.26,b[1],th,0.06,0.62,0.5,col); S.post(x+c*0.22-s*0.2,y,z+s*0.22+c*0.2,0.22,0.02,[0.3,0.3,0.32]); S.post(x+c*0.22+s*0.2,y,z+s*0.22-c*0.2,0.22,0.02,[0.3,0.3,0.32]); }
function cooler(S,x,y,z,th,col){ S.piece(x,z,y+0.5,0.6,true); S.box(x,y,z,th,0.75,0.44,0.44,col,null,null,0.04,[0.92,0.92,0.94]); }
function umbrella(S,x,y,z,col){ S.piece(x,z,y+2.3,1.4,true); S.post(x,y,z,2.2,0.03,[0.8,0.8,0.82]); const p=[]; for(let i=0;i<6;i++){ const a=i/6*TAU+0.4; p.push([x+Math.cos(a)*1.15,y+1.85,z+Math.sin(a)*1.15]); } const T=[x,y+2.32,z]; for(let i=0;i<6;i++){ const a=p[i], b=p[(i+1)%6], k=i%2?1:0.62; S.quad(a,b,T,T,[(a[0]+b[0])/2-x,1.0,(a[2]+b[2])/2-z],mul(col,k+0.3),null); } }
function ambulance(S,x,y,z,th){ const c=Math.cos(th), s=Math.sin(th), w=[0.96,0.96,0.97], at=a=>[x+c*a,z+s*a]; S.piece(x,z,y+2.6,3.2); S.box(x,y+0.45,z,th,5.2,2.3,2.1,w,null,null,0.03); const p=at(2.9); S.box(p[0],y+0.45,p[1],th,1.5,1.5,2.0,w,null,null,0.2); S.box(x,y+1.25,z,th,5.22,0.3,2.12,[0.82,0.12,0.12]); S.box(x,y+0.05,z,th,5,0.5,1.9,[0.08,0.08,0.08]); }
function waterTruck(S,x,y,z,th){ const c=Math.cos(th), s=Math.sin(th), at=a=>[x+c*a,z+s*a]; S.piece(x,z,y+3.2,6.2); S.box(x,y+0.9,z,th,6.4,2.0,2.3,[0.78,0.80,0.82],null,null,0.12); const p=at(4.3); S.box(p[0],y+0.5,p[1],th,2.1,2.4,2.4,[0.9,0.62,0.12],null,null,0.12); S.box(x,y+0.1,z,th,8,0.9,2.1,[0.08,0.08,0.08]); }
function life(S,C,G,L,V,E,q,rnd,mask,wet,SI,lane,era){ const lo=!!q.lo, want=Math.round((lo?10:20)*(0.5+0.7*V.p)), y=(x,z)=>L.hf(x,z)-0.03, taken=(S.sp=S.sp||[]); let nb=0, nA=0;
  const ok=(x,z,r,sl)=>{ if(L.inn(x,z)||G.d(x,z,14)<9||wet(x,z)>0.1||lane&&lane.near(x,z)<57||C.exit&&(C.exit.near(x,z)<8||C.exit.yard(x,z))) return false; if(SI&&(SI.camp.some(w2=>inPoly(w2,x,z))||mask(x,z)>0.3||SI.build.some(b=>Math.hypot(b[0]-x,b[1]-z)<Math.max(b[2],b[3])*0.7+4))) return false; if(Math.hypot(L.hf(x+3,z)-L.hf(x-3,z),L.hf(x,z+3)-L.hf(x,z-3))/6>(sl||0.2)) return false; return !taken.some(t=>Math.hypot(t[0]-x,t[1]-z)<r); };
  for(let t=0;t<700&&nb<want;t++){ const i=(rnd()*E.n)|0, sd=rnd()<0.5?0:1, a=E.side[sd][i], sg=sd?1:-1; if(!a.ok) continue; const d=3.4+rnd()*9, x=a.x-Math.sin(a.th)*sg*d, z=a.z+Math.cos(a.th)*sg*d; if(!ok(x,z,10)) continue; taken.push([x,z]); nb++; const th=a.th+(rnd()-0.5)*0.8, n=2+((rnd()*3)|0), pu=tc=>lin(PICK[(rnd()*PICK.length)|0]);
    if(rnd()<0.5) tent(S,x,y(x,z),z,th,2.9,2.9,pu()); for(let k=0;k<n;k++){ const r=2.2+rnd()*1.4, an=th+k*TAU/n+rnd()*0.8, cx=x+Math.cos(an)*r, cz=z+Math.sin(an)*r; if(G.d(cx,cz,8)<4) continue; chair(S,cx,y(cx,cz),cz,an+PI+(rnd()-0.5)*0.9,pu()); }
    if(rnd()<0.6){ const cx=x+(rnd()-0.5)*3, cz=z+3+rnd()*1.5; cooler(S,cx,y(cx,cz),cz,rnd()*TAU,pu()); } if(rnd()<0.4&&V.c!==3){ const ux=x+(rnd()-0.5)*4, uz=z-2.6+rnd(); umbrella(S,ux,y(ux,uz),uz,pu()); } }
  /* the ambulance by the first corner's fence and the water truck standing at the far side, never in the lap */
  for(const [fr,sd,kind] of [[0.12,0,0],[0.55,1,1]]) for(let t=0;t<120;t++){ const i=Math.floor(E.n*(fr+t*0.007))%E.n, a=E.side[sd][i], sg=sd?1:-1; if(!a.ok) continue; const d=7+(t%5)*1.4, x=a.x-Math.sin(a.th)*sg*d, z=a.z+Math.cos(a.th)*sg*d; if(!ok(x,z,12,0.14)) continue; taken.push([x,z]); if(kind) waterTruck(S,x,y(x,z),z,a.th+(sd?PI:0)); else ambulance(S,x,y(x,z),z,a.th+PI*0.5); break; } }
/* the scoring tower: a scaffold with two decks, a roof, a banner */
function tower(S,x,y,z,th,h){ const st=lin("#8a8d94"), dk=lin("#a88458"), c=Math.cos(th), s=Math.sin(th), p=(a,b,e)=>[x+c*a-s*b,y+e,z+s*a+c*b], K=[[-2,-1.6],[2,-1.6],[2,1.6],[-2,1.6]]; S.piece(x,z,y+h+2.6,3.4); K.forEach((k,i)=>{ const a=p(k[0],k[1],0); S.post(a[0],a[1],a[2],h+2.4,0.07,st); const n=K[(i+1)%4]; for(let e=0;e<h-0.4;e+=h/2) S.beam(p(k[0],k[1],e+0.1),p(n[0],n[1],e+h/2-0.1),0.035,st); S.beam(p(k[0],k[1],h+1.05),p(n[0],n[1],h+1.05),0.04,st); });
  S.box(x,y+h-0.12,z,th,4.4,0.14,3.6,dk); S.box(x,y+h/2-0.1,z,th,4.2,0.1,3.4,dk); S.box(x,y+h+2.4,z,th,5.0,0.16,4.2,lin("#e8e6e0")); for(const sd of [1,-1]) S.quad(p(-2.1*sd,1.7*sd,h-1.15),p(2.1*sd,1.7*sd,h-1.15),p(2.1*sd,1.7*sd,h-0.1),p(-2.1*sd,1.7*sd,h-0.1),[-s*sd,0.4,c*sd],[1,1,1],[0,128,128,160]); }
/* the pits near the start, a field of parked cars, motorhomes on the rim behind the people, tents, flags, the scoring tower at the line */
function reserve(C,G,L,V,rnd){ const res=[], Co=CO(), o={}; let f; if(C.S&&C.S.n) f=Object.assign({},Co.startFrame(C,0,o)); else f=Object.assign({},Co.frame(C,C.join,o));
  const flat=(x,z,r)=>{ let a=1e9,b=-1e9; for(let k=0;k<8;k++){ const y=L.hf(x+Math.cos(k*PI/4)*r,z+Math.sin(k*PI/4)*r); a=Math.min(a,y); b=Math.max(b,y); } return b-a; }, find=(cx,cz,r,d0,d1,want)=>{ let best=null, bs=1e9; for(let k=0;k<90;k++){ const a=k*2.399, d=d0+(d1-d0)*((k*0.618)%1), x=cx+Math.cos(a)*d, z=cz+Math.sin(a)*d; if(L.df(x,z)<r+7||L.inn(x,z)) continue; if(res.some(q=>Math.hypot(q.x-x,q.z-z)<q.r+r+6)) continue; const s=flat(x,z,r)*4+Math.abs(d-want)*0.05; if(s<bs){ bs=s; best={x,z,r}; } } return best; };
  const l=C.exit&&C.exit.lane; let p=null; if(l){ const a=l.to+38; p=find(l.x0+Math.cos(l.th)*a,l.z0+Math.sin(l.th)*a,24,0,26,6); if(p&&flat(p.x,p.z,24)>4.5) p=null; if(p) f.th=l.th+PI/2; }   /* (number 13: the lane out leads to them) */
  if(!p) p=find(f.x-Math.cos(f.th)*40,f.z-Math.sin(f.th)*40,30,20,130,45); if(p){ p.k="pits"; p.th=f.th; res.push(p); } const c=find(G.cx,G.cz,36,170,460,250); if(c){ c.k="cars"; c.th=rnd()*PI; res.push(c); } return res; }
/* a real place's houses, barns, towers and car parks; its ponds */
function house(S,L,b){ const [x,z,w,d,deg,h,colr,what]=b, th=(deg||0)*PI/180, c=Math.cos(th), s=Math.sin(th), y=L.hf(x,z)-0.3, H=(h||3.5)+0.3, roof=lin(typeof colr==="string"&&colr[0]==="#"?colr:"#6a4a3a"), wall=lin(/barn|shed/.test(what||"")?"#8a5a44":/tower|stand/.test(what||"")?"#9a8a70":"#cfc6b4"), p=(a,b2,e)=>[x+c*a-s*b2,y+e,z+s*a+c*b2]; if(/tower/.test(what||"")&&Math.max(w,d)<9){ tower(S,x,L.hf(x,z)-0.04,z,th,Math.max(3.6,h-2.4)); return; }
  S.piece(x,z,y+H+1,Math.max(w,d)*0.6); const le=w>=d, a=(le?w:d)/2, e=(le?d:w)/2, q2=le?p:(u,v,k)=>p(-v,u,k), g=Math.min(H*0.55,e*0.62), nx=le?[c,s]:[-s,c], nz=le?[-s,c]:[-c,-s]; S.box(x,y,z,le?th:th+PI/2,a*2,H-g*0.5,e*2,wall); const o=0.45, hb=H-g*0.5-0.1;
  S.quad(q2(-a-o,e+o,hb),q2(a+o,e+o,hb),q2(a+o,0,hb+g),q2(-a-o,0,hb+g),[nz[0]*0.6,0.8,nz[1]*0.6],roof,null); S.quad(q2(a+o,-e-o,hb),q2(-a-o,-e-o,hb),q2(-a-o,0,hb+g),q2(a+o,0,hb+g),[-nz[0]*0.6,0.8,-nz[1]*0.6],mul(roof,0.92),null);
  for(const k of [1,-1]) S.quad(q2(a*k,-e,hb),q2(a*k,e,hb),q2(a*k,0,hb+g),q2(a*k,0,hb+g),[nx[0]*k,0.2,nx[1]*k],wall,null);
  if(Math.max(w,d)>4) for(const k of [1,-1]) for(let i=-1;i<=1;i++) S.quad(q2(i*a*0.55-0.6,(e+0.04)*k,1.2),q2(i*a*0.55+0.6,(e+0.04)*k,1.2),q2(i*a*0.55+0.6,(e+0.04)*k,2.3),q2(i*a*0.55-0.6,(e+0.04)*k,2.3),[nz[0]*k,0.2,nz[1]*k],lin("#26303a"),null); }
function realProps(S,SI,G,L,q,yr,rnd,lane){ SI.build.forEach(b=>{ if(G.d(b[0],b[1],14)>1.5) house(S,L,b); }); let n=0; const mx=q.lite?50:q.lo?104:240, tot=SI.park.reduce((s,p)=>s+(p.x1-p.x0)*(p.z1-p.z0),0)||1;
  for(const w2 of SI.park){ let bl=0, th=0; w2.p.forEach((a,i)=>{ const b=w2.p[(i+1)%w2.p.length], l=Math.hypot(b[0]-a[0],b[1]-a[1]); if(l>bl){ bl=l; th=Math.atan2(b[1]-a[1],b[0]-a[0]); } }); const cx=(w2.x0+w2.x1)/2, cz=(w2.z0+w2.z1)/2, R=Math.hypot(w2.x1-w2.x0,w2.z1-w2.z0)/2, c=Math.cos(th), s=Math.sin(th), share=mx*(w2.x1-w2.x0)*(w2.z1-w2.z0)/tot, area=(w2.x1-w2.x0)*(w2.z1-w2.z0), keep=clamp(share/(area/24),0.05,0.86); let mine=0;
    for(let b=-R;b<=R;b+=7.6) for(let a=-R;a<=R;a+=3.1){ const x=cx+c*a-s*b, z=cz+s*a+c*b; if(rnd()>keep||!inPoly(w2,x,z)||G.d(x,z,8)<4.5||L.exit&&(L.exit.near(x,z)<5||L.exit.yard(x,z))||lane&&lane.near(x,z)<57) continue; if(n>=mx||mine>share*1.4) break; n++; mine++; const k=rnd(), y=L.hf(x,z)-0.04; car(S,x,y,z,th+PI/2+(rnd()-0.5)*0.08,k<0.3?"pickup":k<0.42?"van":k<0.5?"home":"car",rnd,yr); } } }
const VS_WATER="varying vec3 vW; varying vec2 vUv; varying vec3 vT; varying float vCut;\n#include <common>\n#include <fog_pars_vertex>\nvoid main(){ vec4 mvPosition=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mvPosition; vW=position;\n#include <fog_vertex>\n}";
function waterMesh(SI,L,V,sky,lo){ const P=[]; for(const w2 of SI.water){ const ys=[]; for(let i=0;i<40;i++){ const x=w2.x0+(w2.x1-w2.x0)*((i*0.618)%1), z=w2.z0+(w2.z1-w2.z0)*((i*0.387)%1); if(inPoly(w2,x,z)) ys.push(SI.h(x,z)); } ys.sort((a,b)=>a-b); const y=(ys.length?ys[ys.length>>1]:SI.h((w2.x0+w2.x1)/2,(w2.z0+w2.z1)/2))+0.06; let c=w2.p.map(p=>new THREE.Vector2(p[0],p[1])); THREE.ShapeUtils.triangulateShape(c,[]).forEach(t=>t.forEach(i=>P.push(c[i].x,y,c[i].y))); }
  if(!P.length) return null; const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.computeBoundingSphere(); const body=mul(mixc(lin(V.d[0]),lin("#4a5a40"),0.5),0.5);
  const U=Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog),{uN:{value:detailTex(lo)},uW:{value:v3of(body)},uS:{value:v3of(sky)},uT:{value:0}}), m=new THREE.ShaderMaterial({uniforms:U,vertexShader:VS_WATER,fog:true,side:THREE.DoubleSide,
    fragmentShader:"uniform sampler2D uN; uniform vec3 uW; uniform vec3 uS; uniform float uT; varying vec3 vW;\n#include <common>\n#include <fog_pars_fragment>\nvoid main(){ vec3 v=normalize(cameraPosition-vW); float n=texture2D(uN,vW.xz*0.031+uT*vec2(0.006,0.004)).g+texture2D(uN,vec2(vW.z,vW.x)*0.052-uT*vec2(0.005,0.007)).g-1.0; float f=pow(1.0-clamp(v.y+n*0.12,0.0,1.0),5.0); vec3 c=mix(uW*(0.9+0.3*n),uS,clamp(0.03+0.90*f,0.0,0.8)); gl_FragColor=vec4(c,1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}"}), me=new THREE.Mesh(g,m); me.name="water"; return me; }
function props(S,C,G,L,V,E,look,q,res,SI,mask,wet,sites,rnd,lane){ const yr=look.year||1998, lo=!!q.lo, era=yr<1984?0:yr<2004?1:2, Co=CO(), o={}, y=(x,z)=>L.hf(x,z)-0.04, tc=["#f2f0ea","#d62828","#1f4fc4","#f2c21c","#f2f0ea","#1e8a46","#22242c"];
  for(const r of res){ const c=Math.cos(r.th), s=Math.sin(r.th), W=(a,b)=>[r.x+c*a-s*b,r.z+s*a+c*b];
    if(r.k==="pits"){ const kinds=era===0?["van","pickup","van","wagon","home"]:era===1?["truck","home","van","pickup","home"]:["truck","truck","home","van","pickup"]; let i=0; for(let b=-20;b<=20;b+=8) for(let a=-21;a<=21;a+=b%16===0?15:10){ if(Math.hypot(a,b)>r.r-2||rnd()<0.12) continue; const p=W(a+(rnd()-0.5)*2,b), k=kinds[(i++*7+(rnd()*3|0))%5]; car(S,p[0],y(p[0],p[1]),p[1],r.th+(rnd()-0.5)*0.12,k==="wagon"?"car":k,rnd,yr); if(rnd()<(era===0?0.25:0.7)){ const t=W(a,b+4.1); tent(S,t[0],y(t[0],t[1]),t[1],r.th,3.1,era===2?6:3.4,lin(tc[(rnd()*tc.length)|0])); } } }
    else { let n=0; const mx=lo?64:120; for(let b=-28;b<=28;b+=7) for(let a=-32;a<=32;a+=2.9){ if(n>=mx||Math.hypot(a,b)>r.r-2||rnd()<0.18) continue; const p=W(a,b); n++; const k=rnd(); car(S,p[0],y(p[0],p[1]),p[1],r.th+PI/2+(rnd()-0.5)*0.08,k<0.3?"pickup":k<0.45?"van":"car",rnd,yr); } } }
  if(SI) realProps(S,SI,G,L,q,yr,rnd,lane);
  S.far=true; if(sites.length) drawCamp(S,L,sites,yr,rnd); S.far=false;
  if(lane) drawPitches(S,L,lane,yr);
  /* behind the crowd: motorhomes, vans and tents in ones and twos on ground flat enough */
  let nb=0; const want=(lo?26:46)*(0.6+0.5*V.p)*(SI&&SI.park.length?0.6:1)-(C.exit?9:0);   /* (nine fewer: the lane out and its trucks are paid for) */ for(let t=0;t<900&&nb<want;t++){ const i=(rnd()*E.n)|0, sd=rnd()<0.5?0:1, a=E.side[sd][i], sg=sd?1:-1, d=a.e+13+rnd()*24, lat=sg*(a.hw+d), x=a.x-Math.sin(a.th)*sg*(d-a.e), z=a.z+Math.cos(a.th)*sg*(d-a.e); if(L.inn(x,z)||G.d(x,z,14)<11||lane&&lane.near(x,z)<57||C.exit&&(C.exit.near(x,z)<8||C.exit.yard(x,z))) continue; if(SI&&(SI.camp.some(w2=>inPoly(w2,x,z))||mask(x,z)>0.25||wet(x,z)>0.1||SI.build.some(b=>Math.hypot(b[0]-x,b[1]-z)<Math.max(b[2],b[3])*0.7+4))) continue; const sl=Math.hypot(L.hf(x+4,z)-L.hf(x-4,z),L.hf(x,z+4)-L.hf(x,z-4))/8; if(sl>0.17||S.sp&&S.sp.some(p=>Math.hypot(p[0]-x,p[1]-z)<9)) continue; (S.sp=S.sp||[]).push([x,z]); nb++;
    const k=rnd(), th=a.th+(rnd()-0.5)*0.3; if(k<0.42) tent(S,x,y(x,z),z,th,3.1,3.2,lin(tc[(rnd()*tc.length)|0])); else car(S,x,y(x,z),z,th,k<0.62?(era?"home":"van"):k<0.78?"van":"pickup",rnd,yr); }
  life(S,C,G,L,V,E,q,rnd,mask,wet,SI,lane,era);
  /* the line: the scoring tower across from the flagger, flags; the big flag where the venue is known for it */
  { const f=Co.frame(C,-9,o), sg=-(C.finSide||-1), lat=sg*(f.hw+12), x=f.x-Math.sin(f.th)*lat, z=f.z+Math.cos(f.th)*lat; if(G.d(x,z,14)>4) tower(S,x,y(x,z),z,f.th,era===0?3.6:5.2); }
  const nf=V.m==="flags"?(lo?16:28):6; for(let i=0;i<nf;i++){ const k=((i*0.618+0.07)%1*E.n)|0, sd=i%2, a=E.side[sd][k], sg=sd?1:-1, x=a.x-Math.sin(a.th)*sg*3.4, z=a.z+Math.cos(a.th)*sg*3.4; if(!a.ok||G.d(x,z,8)<3.6||C.exit&&C.exit.near(x,z)<4.5) continue; flag(S,x,y(x,z),z,4.6,1.7,false,V.m==="flags"&&i%3===0?null:lin(tc[1+(i%5)]),2.1); }
  if(V.m==="flags"){ const f=Co.frame(C,14,o), sg=(C.finSide||-1); for(const e of [20,28,36]){ const lat=sg*(f.hw+e), x=f.x-Math.sin(f.th)*lat, z=f.z+Math.cos(f.th)*lat; if(G.d(x,z,14)<5) continue; flag(S,x,y(x,z),z,16,8.4,true,null,2.1); break; } } }

/* ---------------- the horizon: ridges (unlit, already hazed) and a far line of real trees ---------------- */
function ridges(G,V,hor,lo){
  const [hh,hc,kind]=V.h; const N=lo?112:176, P=[], Cc=[], I=[], base=kind==="ridge"||kind==="fir"||kind==="line"?mul(sat(lin(hc),1.35),0.62):sat(lin(hc),0.95), hz=V.s[2], side=(V.a[3]||-90)*PI/180, seed=hashS(hc)%50;
  let foot=null; const layer=(R,h,k,jag,top,dir,snow)=>{ const b0=P.length/3; for(let i=0;i<=N;i++){ const a=i/N*TAU, u=i/N*TAU, c=Math.cos(a), s=Math.sin(a), per=(f,z)=>fbm(c*f+seed+9,s*f+z+9,4), cs=Math.cos(a-side), am=dir?0.22+0.78*sstep(-0.35,0.6,cs):0.75+0.25*cs; const n1=per(jag*0.55,3), n2=per(jag*2.3,8); let y=R*h*am*clamp(0.12+2.0*(n1-0.24)+0.5*(n2-0.47),0.1,1.5); if(jag>5) y*=0.72+0.6*Math.abs(2*per(jag*1.25,7)-0.95); if(kind==="fir"||kind==="ridge") y+=R*0.0035*((i*7919)%5)/5;
      const cl=mixc(base,hor,clamp(k,0,0.94)), tp=snow&&y>R*h*0.62?mixc(cl,[0.92,0.94,1],0.62*sstep(R*h*0.62,R*h*0.8,y)):mul(cl,top); P.push(G.cx+c*R,-90,G.cz+s*R, G.cx+c*R,Math.max(6,y),G.cz+s*R); const lowc=foot=mixc(cl,hor,0.24); Cc.push(lowc[0],lowc[1],lowc[2],tp[0],tp[1],tp[2]); }
    for(let i=0;i<N;i++){ const a=b0+i*2; I.push(a,a+1,a+2,a+1,a+3,a+2); } };
  if(kind==="peaks"){ layer(2050,hh*1.05,0.34+hz*0.35,6,0.9,true,true); layer(1600,hh*0.5,0.2+hz*0.4,3.4,0.84,true); } else if(kind==="sierra"){ layer(2050,hh*0.86,0.52+hz*0.4,5.4,0.95,true); layer(1580,hh*0.42,0.3+hz*0.4,3.8,0.9,true); }
  else if(kind==="line"){ layer(1900,Math.max(0.018,hh*0.8),0.5+hz*0.4,2,0.92,false); layer(1500,Math.max(0.014,hh*0.55),0.32+hz*0.4,3,0.84,false); } else { layer(2050,hh*1.0,0.5+hz*0.34,2.6,0.97,false); layer(1700,hh*0.74,0.3+hz*0.36,2.9,0.95,false); layer(1400,hh*0.5,0.1+hz*0.36,3.3,0.92,false); }
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(Cc,3)); g.setIndex(I); const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false})); m.name="ridges"; m.frustumCulled=false; m.renderOrder=-4; m.userData.foot=foot; return m; }   /* (foot: the colour at the foot of the nearest hills = the colour of the air in front of them) */
/* (number 30 outdoors: the air between the eye and the far hills: a band of the horizon's colour, thickest on the ground, gone by eleven degrees up) */
function hazeBand(G,hor,hz){ const N=48, P=[], Cc=[], I=[], R=1300; for(let i=0;i<=N;i++){ const a=i/N*TAU, x=G.cx+Math.cos(a)*R, z=G.cz+Math.sin(a)*R; P.push(x,-60,z,x,280,z); Cc.push(hor[0],hor[1],hor[2],0.5+0.3*hz, hor[0],hor[1],hor[2],0); if(i<N){ const b=i*2; I.push(b,b+1,b+2,b+1,b+3,b+2); } }
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(Cc,4)); g.setIndex(I); const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false})); m.name="haze"; m.frustumCulled=false; m.renderOrder=-3; return m; }
/* the far edge of the woods as one picture: the venue's own trees from the atlas, drawn side by side in two rows (when the picture has loaded) */
function lineTex(V,file,A,lo,seed){ const W=lo?1024:2048, H=lo?96:192, t=new THREE.CanvasTexture(canvas(W,H)); t.colorSpace=THREE.NoColorSpace; t.flipY=false; t.premultiplyAlpha=true; t.wrapS=THREE.RepeatWrapping; t.wrapT=THREE.ClampToEdgeWrapping; t.name="treeline";
  photo(file,im=>{ const x=t.image.getContext("2d"), R=rngf(seed), sp=V.t.length?V.t:[["maple",1,0,16]], tot=sp.reduce((s,q)=>s+q[1],0), mx=Math.max.apply(null,sp.map(s=>s[3])); x.clearRect(0,0,W,H);
    for(let row=0;row<3;row++){ const n=[74,66,58][row]; for(let i=0;i<n;i++){ let u=R()*tot, s=sp[0]; for(const q of sp){ if(u<q[1]){ s=q; break; } u-=q[1]; } const K=KIND[s[0]]||KIND.maple, c=A[K.v[(R()*K.v.length)|0]]; if(!c) continue; const h=H*(0.98-row*0.17)*(s[3]/mx)*(0.62+0.36*R()), w=h*c[2]/c[3], px=(i+R()*0.8)/n*W; for(const ox of [0,-W,W]) if(px+ox>-w&&px+ox<W+w) x.drawImage(im,c[0],c[1],c[2],c[3],px+ox-w/2,H-h+H*0.03*row,w,h); } if(row<2){ x.globalCompositeOperation="source-atop"; x.fillStyle="rgba(24,34,30,"+(0.34-row*0.14)+")"; x.fillRect(0,0,W,H); x.globalCompositeOperation="source-over"; } }
    x.fillStyle="#1c2418"; x.globalCompositeOperation="destination-over"; x.fillRect(0,H*0.72,W,H*0.28); x.globalCompositeOperation="source-over"; t.needsUpdate=true; }); return t; }
const VS_LINE=`attribute vec3 aT; attribute float aL; varying float vL; varying vec2 vUv; varying vec3 vT; varying float vCut;
#include <common>
#include <fog_pars_vertex>
void main(){ vec4 mvPosition=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mvPosition; vUv=uv; vT=aT; vCut=0.4; vL=aL;
  #include <fog_vertex>
}`;
function farLine(G,L,V,map,mask,lo,SI,sd,card){ const P=[], U=[], Tn=[], Lt=[], I=[], mx=V.t.length?Math.max.apply(null,V.t.map(s=>s[3])):16, rx=(G.x1-G.x0)/2, rz=(G.z1-G.z0)/2;
  (SI?[[215,0,0.86],[330,0.37,0.92],[470,0.71,1]]:[[150,0,0.86],[235,0.37,0.92],[350,0.71,1]]).forEach(([m,off,br],r)=>{ if(V.w<0.6&&r===0) return; const N=lo?64:96, h=mx*(r?1.02:0.96); let s=off*160, px=0, pz=0; for(let i=0;i<=N;i++){ const a=i/N*TAU, c=Math.cos(a), sn=Math.sin(a), wob=1+0.12*Math.sin(a*3+r)+0.07*Math.sin(a*7+r*2), x=G.cx+c*(rx+m)*wob, z=G.cz+sn*(rz+m)*wob; if(i) s+=Math.hypot(x-px,z-pz); px=x; pz=z; const y=L.hf(x,z)-1.4, on=SI?(mask(x,z)>0.4?1:0):V.w>0.6?1:V.w>=0.15?(mask(x,z)>0.3||vnoise(a*3.1+r*9,4.4)<V.w*1.25+0.12?1:0):0, k=on?h:0; P.push(x,y,z,x,y+k,z); U.push(s/112,1,s/112,0); Tn.push(br,br,br,br,br,br); const l=0.42-0.34*(c*sd[0]+sn*sd[1]); Lt.push(l-0.45,l+0.30); }
    const b=P.length/3-(N+1)*2; for(let i=0;i<N;i++){ const q=b+i*2; I.push(q,q+2,q+1,q+1,q+2,q+3); } });
  if(!P.length) return null; const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(U,2)); g.setAttribute("aT",new THREE.Float32BufferAttribute(Tn,3)); g.setAttribute("aL",new THREE.Float32BufferAttribute(Lt,1)); g.setIndex(I);
  const Un=Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog),{map:{value:map},uGain:{value:new THREE.Vector3(1,1,1)},uMs:{value:0}},card), m=new THREE.ShaderMaterial(Object.assign({uniforms:Un,vertexShader:VS_LINE,fragmentShader:FS_CARD},CARDM)), me=new THREE.Mesh(g,m); me.name="treeline"; me.frustumCulled=false; me.onBeforeRender=r=>{ Un.uMs.value=r.getRenderTarget()===null?msOf(r):0; }; return me; }

/* ---------------- the sky: clouds as soft cards far out (flat grey undersides, white heads) ---------------- */
/* (number 30 D: four fair-weather clouds, each heaped up from some thirty balls of vapour on a flat foot, its edge torn by noise; R = light: white heads, grey hollows and foot, G = how thick) */
let CLOUDT=null;
function cloudTex(){ if(CLOUDT) return CLOUDT; const W=512, S=256, d=new Uint8Array(W*W*2), Z=new Float32Array(S*S), A=new Float32Array(S*S);
  for(let q=0;q<4;q++){ const R=rngf(907+q*31), wisp=q===3, B=[], n=wisp?16:34; for(let i=0;i<n;i++){ const u=(R()+R()+R())/1.5-1, top=wisp?0.10:(1-Math.pow(Math.abs(u),1.7))*(0.34+0.26*Math.sin(u*5+q*2)), r=(wisp?0.05+0.05*R():0.05+0.13*(1-Math.abs(u))*(0.5+0.7*R())), y=wisp?0.3+0.18*u+0.14*R():0.16+r*0.55+(top-r*0.4)*Math.pow(R(),0.8); B.push([0.5+u*0.42,y,(R()-0.35)*0.12,r]); }
    Z.fill(-1); A.fill(0); const px=1/S, off=q*13.7;
    for(const b of B){ const e=b[3]*1.35, i0=Math.max(0,((b[0]-e)*S)|0), i1=Math.min(S-1,((b[0]+e)*S)|0), j0=Math.max(0,((b[1]-e)*S)|0), j1=Math.min(S-1,((b[1]+e)*S)|0); for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const x=i*px-b[0], y=j*px-b[1], w=1+0.62*(vnoise(i/13+off,j/13+b[0]*9)-0.5)+0.34*(vnoise(i/5.5+off,j/5.5)-0.5), t2=(x*x+y*y)/(b[3]*b[3]*w*w); if(t2>=1.5) continue; const k=j*S+i, a=clamp((1.5-t2)*1.1,0,1); if(a>A[k]) A[k]=a; const z=b[2]+b[3]*Math.sqrt(Math.max(0,1-t2/1.5)); if(z>Z[k]) Z[k]=z; } }
    const ox=(q%2)*S, oy=(q>>1)*S; for(let j=0;j<S;j++){ const y=j*px, v=S-1-j; for(let i=0;i<S;i++){ const k=j*S+i, a=A[k]; if(a<=0) continue; const zl=i>1&&Z[k-2]>-1?Z[k-2]:Z[k]-0.012, zr=i<S-2&&Z[k+2]>-1?Z[k+2]:Z[k]-0.012, zd=j>1&&Z[k-2*S]>-1?Z[k-2*S]:Z[k]-0.012, zu=j<S-2&&Z[k+2*S]>-1?Z[k+2*S]:Z[k]-0.012, gx=(zl-zr)/(4*px), gy=(zd-zu)/(4*px), l=Math.sqrt(gx*gx+gy*gy+1), n1=vnoise(i/9+off,j/9), foot=wisp?1:sstep(0.12,0.34,y), lt=clamp(((0.46+0.44*(gy*0.80-gx*0.42+0.36)/l+0.16*(n1-0.5))-0.40)*1.75*(0.45+0.55*foot)+0.10,0,1), th=sstep(0.10,1.05,a+0.85*(fbm(i/20+off,j/20,4)-0.47))*(wisp?0.55:sstep(0.08,0.21,y+0.05*(n1-0.5))), p=((oy+v)*W+ox+i)*2; d[p]=255*lt; d[p+1]=255*th*sstep(0,0.05,Math.min(i,S-1-i)*px); } } }
  const t=new THREE.DataTexture(d,W,W,THREE.RGFormat); t.colorSpace=THREE.NoColorSpace; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.needsUpdate=true; t.name="clouds"; return CLOUDT=t; }
function clouds(G,V,hor,lo,rnd){ const thin=!V.c, n=thin?5:[0,11,23,28][V.c]; const g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-0.5,-0.5,0,0.5,-0.5,0,0.5,0.5,0,-0.5,0.5,0]),3)); g.setIndex([0,1,2,0,2,3]); const A=new Float32Array(n*4), B=new Float32Array(n*4);
  for(let i=0;i<n;i++){ const a=(i+rnd()*0.7)/n*TAU, low=rnd(), d=1700+rnd()*420, w=(V.c===1?900:820)*(0.45+1.0*rnd()*rnd()+0.25*rnd())*(i%4===3?0.55:1), h=w*(V.c===1?0.34:V.c===3?0.62:0.50); A.set([G.cx+Math.cos(a)*d,170+low*low*560+h*0.18,G.cz+Math.sin(a)*d,thin||V.c===1&&i%2?3:(rnd()*4)|0],i*4); B.set([w*(rnd()<0.5?-1:1),h,thin?0.5:V.c===1?0.62:0.95,sstep(560,120,150+low*low*520)],i*4); }
  g.setAttribute("aP",new THREE.InstancedBufferAttribute(A,4)); g.setAttribute("aS",new THREE.InstancedBufferAttribute(B,4)); g.instanceCount=n;
  const m=new THREE.ShaderMaterial({uniforms:{map:{value:cloudTex()},uH:{value:v3of(hor)}},transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide,
    vertexShader:"attribute vec4 aP; attribute vec4 aS; varying vec2 vUv; varying vec2 vK; void main(){ vec4 c=viewMatrix*vec4(aP.xyz,1.0); c.x+=position.x*aS.x; c.y+=position.y*aS.y; gl_Position=projectionMatrix*c; vUv=(vec2(mod(aP.w,2.0),floor(aP.w*0.5))+vec2(position.x+0.5,0.5-position.y))*0.5; vK=aS.zw; }",
    fragmentShader:"uniform sampler2D map; uniform vec3 uH; varying vec2 vUv; varying vec2 vK; void main(){ vec2 t=texture2D(map,vUv).rg; gl_FragColor=vec4(mix(mix(vec3(0.40,0.47,0.58),vec3(1.16,1.13,1.07),t.r),uH,vK.y*0.50),t.g*vK.x);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}"});
  const me=new THREE.Mesh(g,m); me.name="clouds"; me.frustumCulled=false; me.renderOrder=-5; return me; }

/* number 13: what the way out must know of the land: its height (hf), and what is in the way at a place r metres wide (bad: 1 = water, a house, a pitch of the camp road; under 1 = how thick the woods are). landOnly = the same without the picture (the survey) */
function wayLand(G,L,SI,wet,mask,lane){ return {hf:L.hf,bad:(x,z,r)=>{ if(wet(x,z)>0.1||lane&&lane.near(x,z)<58) return 1; if(SI){ for(const b of SI.build) if(Math.hypot(b[0]-x,b[1]-z)<Math.max(b[2],b[3])*0.62+r) return 1; if(SI.out(x,z)>0) return 1; } return mask(x,z)*0.9; }}; }
export function landOnly(C,look,q){ q=Object.assign({lite:q.tier==="lite"},q); const vl=look.vl||dress(C,look), V=vl.row, G=survey(C), SI=siteOf(C), wet=SI?sheetOf(G,SI.water,330,3):()=>0, L={key:vl.key}; for(const x of landSteps(C,G,V,q,SI,wet,L)); return wayLand(G,L,SI,wet,woodMask(V,L.seed,SI,G),null); }
/* ---------------- the whole outdoor world, in steps ---------------- */
export function* outdoorSteps(C,look,q,root,ctx){
  q=Object.assign({lite:q.tier==="lite"},q); const vl=look.vl||dress(C,look), V=vl.row, lo=!!q.lo, rnd=rngf(hashS(vl.key+"|"+C.id)), TA=MXG.TreeAtlas, CA=MXG.CrowdAtlas||{}, tier=q.rank>=2?"hi":"lo", A=TA[tier].cells; let uW=null;
  const G=survey(C), SI=siteOf(C), wet=SI?sheetOf(G,SI.water,330,3):()=>0, L={key:vl.key}; yield* landSteps(C,G,V,q,SI,wet,L); ctx.hf=L.hf; yield "world:land";
  /* the sun: from the south-west (behind the wide camera), as high as the venue's race day has it */
  const el=clamp(V.s[3]*0.74,31,50)*PI/180, sun=[-160,Math.tan(el)*183.6,90], top=lin(V.s[0]), hor=sat(lin(V.s[1]),0.9), hz=V.s[2];
  const mask=woodMask(V,L.seed,SI,G), lane=SI?pitches(SI.id,q,(x,z)=>G.d(x,z,16)>13&&(!(C.S&&C.S.n)||G.i<0||G.d(x,z,24)>17)&&wet(x,z)<0.1&&mask(x,z)<0.3&&!SI.trees.some(t=>Math.hypot(t[0]-x,t[1]-z)<6)&&!SI.build.some(b=>Math.hypot(b[0]-x,b[1]-z)<Math.max(b[2],b[3])*0.6+7)&&Math.hypot(L.hf(x+4,z)-L.hf(x-4,z),L.hf(x,z+4)-L.hf(x,z-4))/8<0.17):null,
    EX=L.exit=exitPlan(C,wayLand(G,L,SI,wet,mask,lane)),   /* (number 13: the lane out is chosen before the fences, the people, the trees and the pits: they leave it free) */
    E=edges(C,G,L,q), res=SI&&SI.park.length?[]:reserve(C,G,L,V,rnd), sites=campSites(SI,G,L,q,mask,wet,rnd,lane); yield "world:edges";
  const T=yield* plant(C,G,L,V,q,A,mask,res,SI,wet,rnd,lane); yield "world:trees";
  const P=crowdPlaces(C,G,L,V,E,q,res,SI,wet,sites,rnd,lane); yield "world:people";
  const S=new Soup(); S.lo=lo; fences(S,C,G,L,V,E,look,q); yield "world:fences"; props(S,C,G,L,V,E,look,q,res,SI,mask,wet,sites,rnd,lane);
  if(EX&&EX.lane){ /* number 13: the track's own fence to either side of the gap, then the lane */ const R=E.side[EX.side>0?1:0], n=E.n; let k=0, bd=1e9; for(let i=0;i<n;i++){ const dx=R[i].x-EX.gate.x, dz=R[i].z-EX.gate.z, d2=dx*dx+dz*dz; if(d2<bd){ bd=d2; k=i; } } const end=dir=>{ for(let e=0;e<9;e++){ const r=R[(k+dir*e+n)%n]; if(r.ok) return Math.hypot(r.x-EX.gate.x,r.z-EX.gate.z)<13?r:null; } return null; }, up=end(-1), dn=end(1);
    EX.tris=laneParts(S,EX,L.hf,{car,tent,flag,FENCE},look.year||1998,rngf(4513),lo,EX.side>0?[dn,up]:[up,dn]); }
  const gm={}; yield* groundMapSteps(C,G,L,V,q,E,T,P,S,mask,res,sun,SI,gm,lane); look.light=(x,z)=>gm.light(x,z)*1.22-0.22;   /* (r3d-track.js keeps 0.36 of the light in the deepest shade; so the dirt is as dark there as the land beside it) */ yield "world:ground";
  const LM=landMesh(L,V,look,gm,mask,q,SI); root.add(LM); const uCs=LM.material.userData.mx.uCs.value; yield "world:mesh";
  const SD=new THREE.Vector2(gm.sun[0],gm.sun[1]), GREEN={uSd:{value:SD},uSh:{value:new THREE.Vector3(0.62,0.71,0.80)},uSn:{value:new THREE.Vector3(1.78,1.74,1.38)},uK:{value:new THREE.Vector3(0.90,1.35,0.21)}};   /* (number 30 D) */
  const fm=S.mesh(lo), eye=fm.material.userData.eye, tall=fm.userData.tall, lows=fm.userData.low, vF=fm.geometry.attributes.aV; root.add(fm); const wm=SI&&SI.water.length?waterMesh(SI,L,V,mixc(hor,top,0.35),lo):null; if(wm){ root.add(wm); uW=wm.material.uniforms.uT; } yield "world:props";
  /* the trees: one instanced card mesh */
  const tf=TA[tier].src, tmap=photo(tf), TW=TA[tier].w, TH=TA[tier].h, nT=T.length, aP=new Float32Array(nT*4), aU=new Float32Array(nT*4), aT=new Float32Array(nT*3), tV=new Uint8Array(nT).fill(1);
  T.forEach((t,i)=>{ aP.set([t.x,t.y,t.z,t.h],i*4); const u0=(t.c[0]+0.5)/TW, u1=(t.c[0]+t.c[2]-0.5)/TW; aU.set([t.m?u1:u0,(t.c[1]+(t.b?0.5:t.c[3]*0.012))/TH,t.m?u0:u1,(t.c[1]+t.c[3]-0.5)/TH],i*4); const g=t.t[1]*(t.b?0.62+0.38*gm.light(t.x-160/184*t.w,t.z+90/184*t.w):1); aT.set([g,clamp((t.t[0]-t.t[2])/(2*t.t[1])-0.02,-0.3,0.3),t.w/(u1-u0)],i*3); });
  const vT=new THREE.InstancedBufferAttribute(tV,1); let trees=null; if(nT){ trees=cardMesh("trees",VS_TREE,tmap,{aP:new THREE.InstancedBufferAttribute(aP,4),aU:new THREE.InstancedBufferAttribute(aU,4),aT:new THREE.InstancedBufferAttribute(aT,3),aV:vT},nT,Object.assign({uT:WIND.uT},GREEN)); trees.renderOrder=1; trees.material.uniforms.uGain.value.set(1.16,1.12,1.0); root.add(trees); }
  if(V.w>=0.15&&V.t.length){ const fl=farLine(G,L,V,lineTex(V,tf,A,lo,hashS(vl.key)),mask,lo,SI,gm.sun,GREEN); if(fl) root.add(fl); }
  yield "world:cards";
  /* the people: one instanced card mesh */
  const nP=P.length, pP=new Float32Array(nP*4), pD=new Float32Array(nP*4), pV=new Uint8Array(nP).fill(1); const sL=Math.hypot(sun[0],sun[2]), sX=sun[0]/sL, sZ=sun[2]/sL; P.forEach((p,i)=>{ pP.set([p[0],p[1],p[2],p[3]],i*4); pD.set([p[4],p[5],p[6],p[7]*(0.58+0.42*gm.light(p[0]+sX*2.2,p[2]+sZ*2.2))],i*4); });   /* (who stands under the trees stands in their shade) */
  const vP=new THREE.InstancedBufferAttribute(pV,1), spots=[]; for(let i=0;i<6;i++) spots.push(new THREE.Vector4(0,0,1,0)); const lead=new THREE.Vector4(0,0,70,0), uT={value:0};
  if(nP){ const pm=cardMesh("people",VS_MAN,photo((CA[tier]&&CA[tier].src)||"art/crowd-"+tier+".webp"),{aP:new THREE.InstancedBufferAttribute(pP,4),aD:new THREE.InstancedBufferAttribute(pD,4),aV:vP},nP,{uSpot:{value:spots},uLead:{value:lead},uT:uT,uMir:{value:1},uSd:{value:SD},uSh:{value:new THREE.Vector3(0.40,0.45,0.56)},uSn:{value:new THREE.Vector3(1.22,1.14,1.0)},uK:{value:new THREE.Vector3(0.74,0,0.4)}}); pm.renderOrder=1; pm.material.uniforms.uGain.value.set(1.12,1.08,1.02); root.add(pm); }
  const CAMP=lane?yield* campSteps({plan:lane,hf:L.hf,q:q,sun:sun,uT:uT}):null; if(CAMP) root.add(CAMP.group);   /* (hidden: only the flight shows it) */
  yield "world:horizon";
  const far=ridges(G,V,mixc(hor,top,0.10),lo); root.add(far); root.add(hazeBand(G,mixc(hor,top,0.06),V.s[2])); const cl=clouds(G,V,hor,lo,rnd); if(cl) root.add(cl);
  const hex=c=>new THREE.Color().setRGB(clamp(c[0],0,1),clamp(c[1],0,1),clamp(c[2],0,1)).getHex();
  const t2=sat(top,1.22), mid=mixc(t2,hor,0.10+0.26*hz), hh=mixc(hor,top,0.10); ctx.sky(hex(mul(t2,0.74)),hex(mul(mid,0.92)),hex(hh),true); ctx.fog(hex(far.userData.foot),70+190*(1-hz),950+2300*Math.pow(1-hz,1.5));   /* (number 30 D: the distance goes blue) */
  ctx.day={sun:sun,sunC:V.y?0xfff0d6:0xfff3e2,key:3.45-hz*0.5,hemi:1.32+hz*0.25,sky:hex(mixc(top,[1,1,1],0.45)),ground:hex(mul(mixc(look.worn,lin(V.g[0]),0.5),1.5))};
  yield "world:out";

  /* per frame: where the noise is (the leader, whoever is in the air, a fresh crash, the flag), eased so arms go up and come down */
  let nSp=0; const put=(x,z,r,w)=>{ if(nSp<6){ const s=spots[nSp++]; s.x=x; s.y=z; s.z=r; s.w=w; } };
  const fin=CO().frame(C,0,{}), fx=fin.x, fz=fin.z, FH=new Float32Array(64*3);
  const frame=function(dt,tw,cam,clk,lap,len,num,RST,Li,done){ uT.value=tw%600; uCs.x=tw*0.0021; uCs.y=tw*0.0009; if(uW) uW.value=tw%600; nSp=0; lead.w=0; if(!RST||!RST.length){ for(let i=0;i<6;i++) spots[i].w=0; return; }
    const l=Li>=0?RST[Li]:null; if(l&&l.visible){ lead.x=l.x; lead.y=l.z; lead.z=78; lead.w=1; put(l.x,l.z,30,0.62); } if(done) put(fx,fz,95,0.95);
    for(let i=0;i<RST.length&&nSp<6;i++){ const s=RST[i]; if(!s||!s.visible) continue; if(s.crash){ if(s.crash.t<3.5) put(s.x,s.z,24,0.7); } else if(s.air&&s.hAir>0.8&&i!==Li) put(s.x,s.z,21,0.5+Math.min(0.42,s.hAir*0.14)); }
    for(let i=nSp;i<6;i++) spots[i].w=0;
    /* brief 93: a man or a bike that slides into the fence shakes it */
    for(let i=0;i<RST.length&&i<64;i++){ const s=RST[i], cr=s&&s.crash; if(!cr||cr.t>4){ FH[i*3+2]=0; continue; } const dx=cr.hx-FH[i*3], dz=cr.hz-FH[i*3+1], v=dt>0?Math.hypot(dx,dz)/dt:0; if(FH[i*3+2]===1&&v>1.6&&v<40&&G.d(cr.hx,cr.hz,4)>0.75){ windKnock(cr.hx+dx*3,cr.hz+dz*3,v/7); FH[i*3+2]=2; } else if(!FH[i*3+2]) FH[i*3+2]=1; FH[i*3]=cr.hx; FH[i*3+1]=cr.hz; } };
  /* at a cut: hide what stands between the lens and the track for this shot (trees in front of the riders, heads across the wheels), show everything else again */
  const NB=128, FAR=new Float32Array(NB), YF=new Float32Array(NB), NEAR=new Float32Array(NB), YN=new Float32Array(NB), last=new THREE.Vector3(1e9,0,0), cullAt=new THREE.Vector3(1e9,0,0); let shot0=null;
  const bin=(dx,dz)=>((Math.atan2(dz,dx)/TAU+1)*NB|0)%NB;
  /* brief 118: THE FLIGHT (r3d-flight.js). open(eye, target, path): the camp's close-up takes the place of the simple pitches, what the gate's own picture hides is hidden from the start (so nothing pops when the
     lens arrives there), and every tree, head and van the path would touch; wave(): everybody looks at the lens and the ones near it throw their arms up; the close-up goes at the first cut after the flight */
  let campOn=false; const setCamp=on=>{ if(!CAMP||campOn===on) return; campOn=on; CAMP.group.visible=on; for(const t of tall) if(t.lane){ t.v=on?0:1; vF.array.fill(t.v,t.a,t.b); } vF.needsUpdate=true; };
  ctx.fly={site:SI?SI.id:null,real:!!SI,lane:lane?lane.road:null,hf:L.hf,cx:G.cx,cz:G.cz,x0:G.x0,x1:G.x1,z0:G.z0,z1:G.z1,camp:CAMP?{tris:CAMP.tris,pitches:CAMP.pitches,smoke:CAMP.smoke}:null,isOn:()=>campOn,
    open:function(e,t,path){ setCamp(true); cull(e.x,e.y,e.z,t.x,t.y,t.z); const n=path.length/3, low=(x,z,r)=>{ let m=1e9; for(let k=0;k<n;k++){ const dx=path[k*3]-x, dz=path[k*3+2]-z; if(dx*dx+dz*dz<r*r&&path[k*3+1]<m) m=path[k*3+1]; } return m; };
      for(let i=0;i<nT;i++){ const a=T[i]; if(tV[i]&&low(a.x,a.z,3.4+a.w*0.42)<a.y+a.h+1.8) tV[i]=0; } for(let i=0;i<nP;i++) if(pV[i]&&low(pP[i*4],pP[i*4+2],2.4)<pP[i*4+1]+3) pV[i]=0;
      let ch=false; for(const a of tall) if(a.v&&low(a.x,a.z,a.r+2.6)<a.top+1.6){ a.v=0; vF.array.fill(0,a.a,a.b); ch=true; } if(ch) vF.needsUpdate=true; vT.needsUpdate=true; vP.needsUpdate=true; },
    wave:function(x,z,dx,dz,k){ lead.x=x+dx*4; lead.y=z+dz*4; lead.z=74; lead.w=k; spots[0].set(x+dx*13,z+dz*13,25,0.86*k); spots[1].set(x+dx*34,z+dz*34,30,0.62*k); spots[2].set(x-dx*4,z-dz*4,17,0.7*k); spots[3].set(x+dx*70,z+dz*70,46,0.36*k); }};
  /* brief 84: the riders' way through the shot as the lens sees it: for every direction how far the way goes (WD) and the lowest line to it (WS: metres up a metre, to a wheel's axle, 0.66 m under the hip) */
  const WD=new Float32Array(NB), WS=new Float32Array(NB);
  /* 2026-12-26: ROOM FOR A FALLEN RIDER (r3d-after.js): where he and his bike are brought off the track the marshals have taken the fence away and sent the people back: from the next cut on (never before the eyes) */
  const OPEN=[], opened=(x,z,s)=>{ for(const o of OPEN){ const dx=o[0]-x, dz=o[1]-z, r=o[2]+s; if(dx*dx+dz*dz<r*r) return true; } return false; }; ctx.room={add:(x,z,r)=>{ OPEN.push([x,z,r]); },clear:()=>{ OPEN.length=0; }};
  const wayBins=function(ex,ey,ez,w){ if(!w||!w.n) return false; WD.fill(0); WS.fill(1e9); const P=w.P; let px=0,py=0,pz=0;
    for(let i=0;i<w.n;i++){ const x=P[i*3], y=P[i*3+1]-0.66, z=P[i*3+2], near=i>0&&Math.hypot(x-px,z-pz)<16, d0=Math.max(1,Math.hypot(x-ex,z-ez)), n=near?Math.min(24,Math.ceil(Math.hypot(x-px,z-pz)/d0/(TAU/NB)*1.6)+1):1;
      for(let q=1;q<=n;q++){ const u=q/n, qx=near?px+(x-px)*u:x, qy=near?py+(y-py)*u:y, qz=near?pz+(z-pz)*u:z, dx=qx-ex, dz=qz-ez, d=Math.hypot(dx,dz); if(d<1.5) continue; const c=bin(dx,dz), h=Math.min(4,Math.ceil(1.1/d/(TAU/NB)*0.5)), s=(qy-ey)/d; for(let e=-h;e<=h;e++){ const b=(c+e+NB)%NB; if(d>WD[b]) WD[b]=d; if(s<WS[b]) WS[b]=s; } }
      px=x; py=y; pz=z; } return true; };
  /* does a thing r wide whose top is at y, d metres out in the direction (dx, dz), stand in front of the way? */
  const inWay=function(ex,ey,ez,dx,dz,d,r,y){ const b=bin(dx,dz), hs=Math.min(12,Math.ceil(r/Math.max(1,d)/(TAU/NB)*0.9)); for(let q=-hs;q<=hs;q++){ const c=(b+q+NB)%NB; if(WD[c]>d+1.4&&y>ey+WS[c]*d) return true; } return false; };
  const cull=function(ex,ey,ez,tx,ty,tz,way){ const W=wayBins(ex,ey,ez,way), up=W&&ey-L.hf(ex,ez)>12?22:2.5, onDirt=G.d(ex,ez,8)<1.2, dT=Math.hypot(tx-ex,tz-ez), Lm=onDirt?0:clamp(dT*1.35+20,34,ey-L.hf(ex,ez)>30?900:190); FAR.fill(0); NEAR.fill(1e9);
    if(Lm>0) for(let k=0;k<G.X.length;k++){ const dx=G.X[k]-ex, dz=G.Z[k]-ez, d=Math.hypot(dx,dz); if(d>Lm||d<1) continue; const sp=Math.min(6,Math.ceil(G.W[k]/d/(TAU/NB)*0.5)), b=bin(dx,dz); for(let q=-sp;q<=sp;q++){ const c=(b+q+NB)%NB; if(d>FAR[c]){ FAR[c]=d; YF[c]=G.Y[k]; } const e=Math.max(1,d-G.W[k]); if(e<NEAR[c]){ NEAR[c]=e; YN[c]=G.Y[k]; } } }
    for(let i=0;i<nT;i++){ const t=T[i], dx=t.x-ex, dz=t.z-ez, d=Math.hypot(dx,dz); let v=1; if(d<3+t.w*0.42) v=0; else if(Lm>0&&d<Lm){ const b=bin(dx,dz), hs=Math.min(10,Math.ceil(t.w*0.36/d/(TAU/NB))); for(let q=-hs;q<=hs;q++){ const c=(b+q+NB)%NB; if(FAR[c]>d+2){ const y=ey+(YF[c]-ey)*(d/FAR[c]); if(t.y+t.h>y-0.4){ v=0; break; } } } } if(v&&W&&inWay(ex,ey,ez,dx,dz,d,t.w*0.42,t.y+t.h)) v=0; tV[i]=v; }
    for(let i=0;i<nP;i++){ const dx=pP[i*4]-ex, dz=pP[i*4+2]-ez, d=Math.hypot(dx,dz); let v=1; if(d<(Lm>0?way&&way.exit?7:5:2.6)) v=0;   /* (nobody's cap at the lower edge of a picture of the way out) */ else if(Lm>0&&d<Lm){ const c=bin(dx,dz), e=NEAR[c]; if(e<1e8&&d<e){ const y=ey+(YN[c]+0.1-ey)*(d/e); if(pP[i*4+1]+1.85>y) v=0; } } if(v&&W&&inWay(ex,ey,ez,dx,dz,d,0.4,pP[i*4+1]+2.05)) v=0; if(v&&OPEN.length&&opened(pP[i*4],pP[i*4+2],0)) v=0; pV[i]=v; }   /* (2.05: arms up) */
    let ch=false; for(const t of tall){ if(t.keep) continue;   /* (the board over the way out: they ride under it) */ const dx=t.x-ex, dz=t.z-ez, d=Math.hypot(dx,dz); let v=1; if(campOn&&t.lane||d<t.r+up) v=0;   /* (up: from a crane the roofs and tents right under it too) */ else if(Lm>0&&d<Lm){ const b=bin(dx,dz), hs=Math.min(12,Math.ceil(t.r/d/(TAU/NB))); for(let q=-hs;q<=hs;q++){ const c=(b+q+NB)%NB; if(FAR[c]>d+2&&t.top>ey+(YF[c]-ey)*(d/FAR[c])-0.3){ v=0; break; } } } if(v&&W&&inWay(ex,ey,ez,dx,dz,d,t.r,t.top)) v=0; if(v!==t.v){ t.v=v; vF.array.fill(v,t.a,t.b); ch=true; } }
    for(const t of lows){ let v=1; if(W&&!(t.ex&&way.exit)){ const dx=t.x-ex, dz=t.z-ez, d=Math.hypot(dx,dz); if(d<130&&inWay(ex,ey,ez,dx,dz,d,t.r,t.top)) v=0; } if(v&&OPEN.length&&opened(t.x,t.z,0.5)) v=0; if(v!==t.v){ t.v=v; vF.array.fill(v,t.a,t.b); ch=true; } } if(ch) vF.needsUpdate=true;   /* (tall: vans, tents, houses, flags, the same rule as the trees; lows: the fences, piece by piece) */
    eye.uEye.value.set(ex,ey,ez,onDirt?0:Math.min(dT,90)); eye.uTgt.value.set(tx,ty-0.35,tz,0);
    vT.needsUpdate=true; vP.needsUpdate=true; };
  const after=function(cam,tgt,shot,way){ const p=cam.position; if(campOn&&shot!==shot0) setCamp(false); if(shot===shot0&&last.distanceToSquared(p)<9&&(cullAt.distanceToSquared(p)<576||p.y-L.hf(p.x,p.z)>40)){ last.copy(p); return; } shot0=shot; last.copy(p); cullAt.copy(p); cull(p.x,p.y,p.z,tgt.x,tgt.y,tgt.z,way?way():null); };
  return {cx:G.cx,cz:G.cz,frame,after,counts:{trees:nT,people:nP,camp:sites.length}};
}
