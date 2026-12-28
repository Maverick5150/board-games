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
import {lin,mixc,clamp,sstep,fbm,vnoise,canvas,rngf} from "./r3d-util.js";
import {campFolk} from "./r3d-trackside.js";
import {WIND,windKnock} from "./r3d-props.js";   /* brief 93: the wind, the gusts of the pack, the knocks */
import {exitPlan,laneParts} from "./r3d-exitgate.js";   /* number 13: the lane the riders leave by */
import {moodOf} from "./r3d-mood.js";   /* light and air team: the hour and the weather of this round */
import {skyShade,sunRays} from "./r3d-sky.js";   /* number 30 E: the day sky (clouds, sun light, a hazy foot) */
import {setFor,refine,peopleMesh} from "./r3d-people.js";   /* the people: ninety of them, four moments, four sides (r3d-people.js) */
import {pitches,campSteps,campers,flyPlan} from "./r3d-camp.js";   /* brief 118: the campground the lens flies over before the race */
import {panoMesh,relief as landRelief,setDay as landDay} from "./r3d-land.js";   /* the far country as one painted ring, the soft patchwork of the fields (r3d-land.js) */
import {MXG,CO,PI,TAU,sat,mul,v3of,hashS,photo,dress,survey,siteOf,inPoly,sheetOf} from "./r3d-out-base.js";
import {KIND,plant,groundMapSteps,landMesh,waterMesh} from "./r3d-out-meadow.js";
import {campSites,car,tent,chair,cooler,life,reserve,props,tooBig} from "./r3d-out-things.js";
import {Soup,FENCE,fences,flag,shadeFences} from "./r3d-out-fence.js";
import {nearFirst} from "./r3d-cull.js";   /* the Fire TV budget: the tree cards drawn nearest first */
import {treeVary,treeLook,treeLine} from "./r3d-trees.js";   /* number 33: the trees' own light, cut and air, and no picture twice among five neighbours (r3d-trees.js) */
export {photo,dress} from "./r3d-out-base.js";   /* (other files ask for them here) */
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
      if(SI){ let h=SI.h(x,z); if(!isFinite(h)) h=base; const e=SI.out(x,z); if(e>0){ const t=sstep(0,340,e); h=h*(1-t)+SI.mean*t+(fbm(x/170+seed,z/170,4)-0.45)*(roll*2.6+3)*sstep(0,260,e); } if(e>0){ const al=Math.hypot(x-G.cx,z-G.cz)||1; h+=landRelief(x,z,Math.max(d,e),out.key,V,((x-G.cx)*sx+(z-G.cz)*sz)/al)*sstep(0,200,e); } if(wet(x,z)>0.5) h-=0.9;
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
      h+=m+(inn?0:landRelief(x,z,d,out.key,V,cs));   /* (r3d-land.js: the far hills the lens sees across the plain) */
      const t=sstep(m0,54,d); H[k]=(yT-0.25)*(1-t)+h*t+b; D[k]=d; IN[k]=inn?1:0; }
    if(j%4===3) yield "land:"+j; }
  /* the ground AS DRAWN at (x, z): the grid's own triangles (feet, wheels of the parked cars and the cameras stand on what is seen) */
  const mk=L=>{ const n=Math.ceil((L[L.length-1]-L[0])/4)+1, T=new Int16Array(n); let i=0; for(let k=0;k<n;k++){ const v=L[0]+k*4; while(i<L.length-2&&L[i+1]<=v) i++; T[k]=i; } return T; }, TX=mk(xs), TZ=mk(zs);
  const at=(L,T,v)=>{ let i=T[clamp(((v-L[0])/4)|0,0,T.length-1)]; while(i<L.length-2&&v>=L[i+1]) i++; return i; };
  const cellY=(A,x,z)=>{ const i=at(xs,TX,x), j=at(zs,TZ,z), u=clamp((x-xs[i])/(xs[i+1]-xs[i]),0,1), v=clamp((z-zs[j])/(zs[j+1]-zs[j]),0,1), k=j*nx+i, a=A[k], b=A[k+1], c=A[k+nx], d=A[k+nx+1]; return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v); };
  yield "land:press";
  const Co=CO(), o={}, press=(x,z,top)=>{ const over=cellY(H,x,z)-top; if(over<=0) return; const i=at(xs,TX,x), j=at(zs,TZ,z), u=(x-xs[i])/(xs[i+1]-xs[i]), v=(z-zs[j])/(zs[j+1]-zs[j]), k=j*nx+i; if(u+v<=1) H[k]-=over; else H[k+nx+1]-=over; H[k+1]-=over; H[k+nx]-=over; };
  for(let r=0;r<3;r++) for(let s=0;s<C.L;s+=1.2){ const f=Co.frame(C,s,o); for(const u of [-1.12,-0.8,-0.4,0,0.4,0.8,1.12]){ const l=u*f.hw; press(f.x-Math.sin(f.th)*l,f.z+Math.cos(f.th)*l,Co.ground(C,s,clamp(l,-f.hw,f.hw))-(Math.abs(u)>1?0.16:0.12)); } }
  if(C.S&&C.S.n) for(let r=0;r<2;r++) for(let i=0;i<C.S.n;i+=2) for(let q=0,m=Math.ceil((C.S.hw[i]+3)*2/2.6);q<=m;q++){ const l=(q/m*2-1)*(C.S.hw[i]+3); press(C.S.x[i]-Math.sin(C.S.th[i])*l,C.S.z[i]+Math.cos(C.S.th[i])*l,(C.S.y[i]||0)-0.09); }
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

/* ---------------- the people ---------------- */
function crowdPlaces(C,G,L,V,E,q,res,SI,wet,sites,rnd,lane){
  const lo=!!q.lo, P=[], den=V.p, cap=q.lite?1800:lo?5600:q.rank>=2?8600:6400, step=(lo?0.86:0.66)/(0.72+0.42*den), NP=((MXG.CrowdAtlas&&MXG.CrowdAtlas.people)||[]).length||16, sit=[], stand=[]; const At=MXG.CrowdAtlas, pl=At&&At.people||[];
  for(let p=0;p<NP;p++) (pl[p]&&(pl[p].sit||/sit|chair|cooler/i.test(String(pl[p].kind||"")))?sit:stand).push(p); const any=stand.length?stand:[0];
  const EX=C.exit, put=(x,z,look,hillside)=>{ if(wet(x,z)>0.25||EX&&(EX.near(x,z)<3.3||EX.yard(x,z))) return; const y=L.hf(x,z)-0.02, S=hillside&&sit.length&&rnd()<0.34?sit:any; P.push([x,y,z,look+(rnd()-0.5)*0.9,S[(rnd()*S.length)|0],rnd(),0.90+rnd()*0.17,0.72+rnd()*0.44]); };   /* (number 30 outdoors: heights differ a hand's breadth) */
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
  campFolk(E.camps,put,rnd);   /* (trackside 4: the people of the chairs and tents) */
  const cp=lane?campers(lane,q):[], room=cap-cp.length; let O=P; if(P.length>room){ const k=room/P.length; O=P.filter(()=>rnd()<k); }   /* (too many for this screen: thinner everywhere, never one side empty) */
  for(const p of cp){ const S=p[2+1]===1&&sit.length?sit:any; O.push([p[0],L.hf(p[0],p[1])-0.02,p[1],p[2],S[(rnd()*S.length)|0],rnd(),0.94+rnd()*0.12,0.88+rnd()*0.26]); }   /* (the campers along the camp road: part of the same people, never thinned) */
  if(sites.folk) sites.folk(C,V,E,res,O,sit,any);   /* (r3d-out-things.js: the queue at the food stall, people on the stands and at the trucks; nobody inside a truck) */
  return O; }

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
  vec3 up=normalize(vec3(-n.x*0.62*el,1.0,-n.y*0.62*el)), p=vec3(aP.xyz)+(vec3(n.y,0.0,-n.x)*(position.x*w+position.y*aP.w*0.07*sin(aP.x*12.9898+aP.z*78.233)+position.y*position.y*aP.w*(0.010*sin(uT*0.9+aP.x*0.31+aP.z*0.17)+0.005*sin(uT*2.3+aP.x*1.7)))+up*(position.y*aP.w))*aV;   /* (brief 93: the tops sway a little, each in its own time) */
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
  vec3 up=normalize(vec3(-n.x*0.4*el,1.0,-n.y*0.4*el)), p=aP.xyz+(vec3(n.y,0.0,-n.x)*(position.x*1.1)+up*(position.y*2.2*(0.95+0.10*fract(aD.y*13.1))+hop))*k;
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

/* ---------------- the horizon: ridges (unlit, already hazed) and a far line of real trees ---------------- */
function ridges(G,V,hor,lo){
  const [hh,hc,kind]=V.h; const N=lo?112:176, P=[], Cc=[], I=[], base=kind==="ridge"||kind==="fir"||kind==="line"?mul(sat(lin(hc),1.35),0.62):sat(lin(hc),0.95), hz=V.s[2], side=(V.a[3]||-90)*PI/180, seed=hashS(hc)%50;
  let foot=null; const layer=(R,h,k,jag,top,dir,snow)=>{ const b0=P.length/3; for(let i=0;i<=N;i++){ const a=i/N*TAU, u=i/N*TAU, c=Math.cos(a), s=Math.sin(a), per=(f,z)=>fbm(c*f+seed+9,s*f+z+9,4), cs=Math.cos(a-side), am=dir?0.22+0.78*sstep(-0.35,0.6,cs):0.75+0.25*cs; const n1=per(jag*0.55,3), n2=per(jag*2.3,8); let y=R*h*am*clamp(0.12+2.0*(n1-0.24)+0.5*(n2-0.47),0.1,1.5); if(jag>5) y*=0.72+0.6*Math.abs(2*per(jag*1.25,7)-0.95); if(kind==="fir"||kind==="ridge") y+=R*0.0035*((i*7919)%5)/5;
      const cl=mixc(base,hor,clamp(k,0,0.94)), tp=snow&&y>R*h*0.62?mixc(cl,[0.66,0.70,0.80],0.52*sstep(R*h*0.62,R*h*0.8,y)):mul(cl,top); const sh=0.74+0.5*per(jag*1.9,15); P.push(G.cx+c*R,-90,G.cz+s*R, G.cx+c*R,Math.max(6,y),G.cz+s*R); const lowc=foot=mixc(cl,hor,0.24); Cc.push(lowc[0],lowc[1],lowc[2],tp[0]*sh,tp[1]*sh,tp[2]*sh);   /* (light and air team: a far range is not one flat colour: its faces catch the light or lie in shade) */ }
    for(let i=0;i<N;i++){ const a=b0+i*2; I.push(a,a+1,a+2,a+1,a+3,a+2); } };
  if(kind==="peaks"){ layer(2050,hh*1.05,0.16+hz*0.30,6,0.82,true,true); layer(1600,hh*0.5,0.12+hz*0.34,3.4,0.78,true); } else if(kind==="sierra"){ layer(2050,hh*0.86,0.52+hz*0.4,5.4,0.95,true); layer(1580,hh*0.42,0.3+hz*0.4,3.8,0.9,true); }
  else if(kind==="line"){ layer(1900,Math.max(0.018,hh*0.8),0.5+hz*0.4,2,0.92,false); layer(1500,Math.max(0.014,hh*0.55),0.32+hz*0.4,3,0.84,false); } else { layer(2050,hh*1.0,0.5+hz*0.34,2.6,0.97,false); layer(1700,hh*0.74,0.3+hz*0.36,2.9,0.95,false); layer(1400,hh*0.5,0.1+hz*0.36,3.3,0.92,false); }
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(Cc,3)); g.setIndex(I); const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false})); m.name="ridges"; m.frustumCulled=false; m.renderOrder=-4; m.userData.foot=foot; return m; }   /* (foot: the colour at the foot of the nearest hills = the colour of the air in front of them) */
/* (number 30 outdoors: the air between the eye and the far hills: a band of the horizon's colour, thickest on the ground) (horizon team, review 3: gone by 60 m now, the foot only: up to 280 m it veiled
   the near, low ridges more than the far, high ones; the far ring of r3d-land.js hazes each ridge by its distance) */
function hazeBand(G,hor,hz){ const N=48, P=[], Cc=[], I=[], R=1300; for(let i=0;i<=N;i++){ const a=i/N*TAU, x=G.cx+Math.cos(a)*R, z=G.cz+Math.sin(a)*R; P.push(x,-60,z,x,60,z); Cc.push(hor[0],hor[1],hor[2],0.5+0.3*hz, hor[0],hor[1],hor[2],0); if(i<N){ const b=i*2; I.push(b,b+1,b+2,b+1,b+3,b+2); } }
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
  landDay(look.date);   /* (r3d-land.js: the grass in the race month) */
  const G=survey(C), SI=siteOf(C), wet=SI?sheetOf(G,SI.water,330,3):()=>0, L={key:vl.key}; yield* landSteps(C,G,V,q,SI,wet,L); ctx.hf=L.hf; yield "world:land";
  /* the sun: from the south-west (behind the wide camera), as high as the venue's race day has it */
  const MD=moodOf(look), el=MD.elDeg*PI/180, saz=MD.azDeg*PI/180, sun=[-160*Math.cos(saz)-90*Math.sin(saz),Math.tan(el)*183.6,90*Math.cos(saz)-160*Math.sin(saz)], SK=MD.skyMix||0.65, top=mixc(lin(V.s[0]),lin(MD.top),SK), hor=sat(mixc(lin(V.s[1]),lin(MD.hor),SK),0.9), hz=V.s[2]+(MD.haze-V.s[2])*SK;   /* (weather team: a grey day's sky is its own grey: MD.skyMix) */   /* (light and air team: the sun's height and turn, the sky and the haze come from the round's mood, r3d-mood.js; the place keeps a third of its own) */
  const mask=woodMask(V,L.seed,SI,G), PL=SI?flyPlan(SI,q,(x,z)=>G.d(x,z,16)>13&&(!(C.S&&C.S.n)||G.i<0||G.d(x,z,24)>17)&&wet(x,z)<0.1&&mask(x,z)<0.3&&!SI.trees.some(t=>Math.hypot(t[0]-x,t[1]-z)<6)&&!SI.build.some(b=>Math.hypot(b[0]-x,b[1]-z)<Math.max(b[2],b[3])*0.6+7)&&Math.hypot(L.hf(x+4,z)-L.hf(x-4,z),L.hf(x,z+4)-L.hf(x,z-4))/8<0.17):null, lane=PL&&!PL.derived?PL:null,   /* (PL: the camp of the place; lane: only a measured one: it keeps the trees and the ground as they were) */
    EX=L.exit=exitPlan(C,wayLand(G,L,SI,wet,mask,lane)),   /* (number 13: the lane out is chosen before the fences, the people, the trees and the pits: they leave it free) */
    E=edges(C,G,L,q), res=SI&&SI.park.length?[]:reserve(C,G,L,V,rnd), sites=campSites(SI,G,L,q,mask,wet,rnd,lane); yield "world:edges";
  const T=yield* plant(C,G,L,V,q,A,mask,res,SI,wet,rnd,lane); yield* treeVary(T,A,{L,C,KIND,V,res,lane}); sites.trees=T; yield "world:trees";   /* (r3d-out-things.js: its stall, stands and camps stand where no tree is) */
  setFor(look); const P=refine(crowdPlaces(C,G,L,V,E,q,res,SI,wet,sites,rnd,PL),{rnd:rngf(hashS(vl.key+"|people")),hf:L.hf,sun,add:sites.folkAdd,trk:(x,z)=>G.d(x,z,6),free:(x,z)=>!(wet(x,z)>0.25||C.exit&&(C.exit.near(x,z)<3.3||C.exit.yard(x,z)))}); if(sites.folkAdd) sites.folkAdd(P); ctx.feet=P; yield "world:people";
  const S=new Soup(); S.lo=lo; ctx.feetPosts=S; fences(S,C,G,L,V,E,look,q); yield "world:fences"; props(S,C,G,L,V,E,look,q,res,SI,mask,wet,sites,rnd,lane);
  if(EX&&EX.lane){ /* number 13: the track's own fence to either side of the gap, then the lane */ const R=E.side[EX.side>0?1:0], n=E.n; let k=0, bd=1e9; for(let i=0;i<n;i++){ const dx=R[i].x-EX.gate.x, dz=R[i].z-EX.gate.z, d2=dx*dx+dz*dz; if(d2<bd){ bd=d2; k=i; } } const end=dir=>{ for(let e=0;e<9;e++){ const r=R[(k+dir*e+n)%n]; if(r.ok) return Math.hypot(r.x-EX.gate.x,r.z-EX.gate.z)<13?r:null; } return null; }, up=end(-1), dn=end(1);
    EX.tris=laneParts(S,EX,L.hf,{car,tent,flag,FENCE},look.year||1998,rngf(4513),lo,EX.side>0?[dn,up]:[up,dn]); }
  const gm={}; yield* groundMapSteps(C,G,L,V,q,E,T,P,S,mask,res,sun,SI,gm,lane); look.light=(x,z)=>gm.light(x,z)*1.22-0.22; shadeFences(S,look);   /* (r3d-track.js keeps 0.36 of the light in the deepest shade; so the dirt is as dark there as the land beside it) */ yield "world:ground";
  const LM=landMesh(L,V,look,gm,mask,q,SI); root.add(LM); const uCs=LM.material.userData.mx.uCs.value; yield "world:mesh";
  const SD=new THREE.Vector2(gm.sun[0],gm.sun[1]), GREEN={uSd:{value:SD},uSh:{value:new THREE.Vector3(0.62,0.71,0.80)},uSn:{value:new THREE.Vector3(1.78,1.74,1.38)},uK:{value:new THREE.Vector3(0.90,1.35,0.21)}};   /* (number 30 D) */
  const fm=S.mesh(lo), eye=fm.material.userData.eye, tall=fm.userData.tall, lows=fm.userData.low, vF=fm.geometry.attributes.aV; ctx.feetSoupV=vF; root.add(fm); const wm=SI&&SI.water.length?waterMesh(SI,L,V,mixc(hor,top,0.35),lo):null; if(wm){ root.add(wm); uW=wm.material.uniforms.uT; } yield "world:props";
  /* the trees: one instanced card mesh */
  const tf=TA[tier].src, tmap=photo(tf), TW=TA[tier].w, TH=TA[tier].h, nT=T.length, aP=new Float32Array(nT*4), aU=new Float32Array(nT*4), aT=new Float32Array(nT*3), tV=new Uint8Array(nT).fill(1);
  T.forEach((t,i)=>{ aP.set([t.x,t.y,t.z,t.h],i*4); const u0=(t.c[0]+0.5)/TW, u1=(t.c[0]+t.c[2]-0.5)/TW; aU.set([t.m?u1:u0,(t.c[1]+(t.b?0.5:t.c[3]*0.012))/TH,t.m?u0:u1,(t.c[1]+t.c[3]-0.5)/TH],i*4); const g=t.t[1]*(t.b?0.62+0.38*gm.light(t.x-160/184*t.w,t.z+90/184*t.w):1); aT.set([g,clamp((t.t[0]-t.t[2])/(2*t.t[1])-0.02,-0.3,0.3),t.w/(u1-u0)],i*3); });
  const vT=new THREE.InstancedBufferAttribute(tV,1); let trees=null; if(nT){ trees=cardMesh("trees",VS_TREE,tmap,{aP:new THREE.InstancedBufferAttribute(aP,4),aU:new THREE.InstancedBufferAttribute(aU,4),aT:new THREE.InstancedBufferAttribute(aT,3),aV:vT},nT,Object.assign({uT:WIND.uT},GREEN)); trees.renderOrder=1; trees.material.uniforms.uGain.value.set(1.16,1.12,1.0); treeLook(trees,{tw:TW,th:TH,T,hz:lo?0.5:0.34}); root.add(nearFirst(trees)); }
  if(V.w>=0.15&&V.t.length){ const fl=farLine(G,L,V,treeLine(V,tf,A,lo,hashS(vl.key),KIND),mask,lo,SI,gm.sun,GREEN); if(fl) root.add(treeLook(fl,{line:1,hz:lo?0.5:0.34})); }
  yield "world:cards";
  /* the people: one instanced card mesh */
  const nP=P.length, pP=new Float32Array(nP*4), pD=new Float32Array(nP*4), pV=new Uint8Array(nP).fill(1); ctx.feetV=pV; const sL=Math.hypot(sun[0],sun[2]), sX=sun[0]/sL, sZ=sun[2]/sL; P.forEach((p,i)=>{ pP.set([p[0],p[1],p[2],p[3]],i*4); pD.set([p[4],p[5],p[6],p[7]*(0.58+0.42*gm.light(p[0]+sX*2.2,p[2]+sZ*2.2))],i*4); });   /* (who stands under the trees stands in their shade) */
  const vP=new THREE.InstancedBufferAttribute(pV,1), spots=[]; for(let i=0;i<6;i++) spots.push(new THREE.Vector4(0,0,1,0)); const lead=new THREE.Vector4(0,0,70,0), uT={value:0};
  if(nP){ const pm=peopleMesh(tier,{aP:new THREE.InstancedBufferAttribute(pP,4),aD:new THREE.InstancedBufferAttribute(pD,4),aV:vP},nP,{uSpot:{value:spots},uLead:{value:lead},uT:uT,uMir:{value:1},uSd:{value:SD},uSh:{value:new THREE.Vector3(0.30,0.35,0.48)},uSn:{value:new THREE.Vector3(1.24,1.12,0.94)},uK:{value:new THREE.Vector3(0.88,0,0.4)}},look.night?1:0.14); pm.renderOrder=1; { const yr0=look.year||2000, E=yr0<1985?[1.10,0.96,0.78]:yr0<2005?[1.02,1.0,1.06]:[0.93,0.96,1.0]; pm.material.uniforms.uGain.value.set(1.02*E[0],0.98*E[1],0.93*E[2]); }   /* (the age's cloth: the seventies rust and brown, the nineties loud, today dark and cool) */   /* (number 30 E: deeper shade, warmer sun, richer cloth, each person his own height and brightness) */ root.add(pm); }
  const CAMP=PL?yield* campSteps({plan:PL,hf:L.hf,q:q,sun:sun,uT:uT}):null; if(CAMP) root.add(CAMP.group);   /* (hidden: only the flight shows it) */
  yield "world:horizon";
  const far=panoMesh(G,V,vl.key,mixc(hor,top,0.10),{lo,hi:q.rank>=2}); root.add(far); root.add(hazeBand(G,mixc(hor,top,0.06),V.s[2])); const cl=MD.pano?null:clouds(G,V,hor,lo,rnd); if(cl) root.add(cl);   /* (the sprite clouds only without the cloud picture) */
  const hex=c=>new THREE.Color().setRGB(clamp(c[0],0,1),clamp(c[1],0,1),clamp(c[2],0,1)).getHex();
  const t2=sat(top,1.22), mid=mixc(t2,hor,0.10+0.26*hz), hh=mixc(hor,top,0.10); ctx.sky(hex(mul(t2,0.74)),hex(mul(mid,0.92)),hex(hh),true); skyShade(ctx.skyMesh,{sun:sun,cloud:V.c,haze:hz,hor:hh,seed:hashS(L.key),pano:MD.pano&&{kind:MD.deck||MD.pano,hi:tier==="hi",cov:MD.cov,tint:MD.tint}}); ctx.fog(hex(mixc(far.userData.foot,hh,MD.fogMix)),(70+190*(1-hz))*MD.fogK,(950+2300*Math.pow(1-hz,1.5))*MD.fogK,MD.fogY);   /* (number 30 D: the distance goes blue) */
  sunRays(ctx,MD); ctx.day={disc:MD.disc,sun:sun,sunC:parseInt(MD.sunC.slice(1),16),key:(3.45-hz*0.5)*MD.key,hemi:(1.32+hz*0.25)*MD.hemi,exp:MD.exp,sky:hex(mixc(top,[1,1,1],0.45)),ground:hex(mul(mixc(look.worn0||look.worn,lin(V.g[0]),0.5),1.5))};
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
  const NB=128, FAR=new Float32Array(NB), YF=new Float32Array(NB), NEAR=new Float32Array(NB), YN=new Float32Array(NB), last=new THREE.Vector3(1e9,0,0), cullAt=new THREE.Vector3(1e9,0,0); let shot0=null, fovNow=40;   /* (fovNow: the lens' opening, for the 8 % rule of tooBig) */
  const bin=(dx,dz)=>((Math.atan2(dz,dx)/TAU+1)*NB|0)%NB;
  /* brief 118: THE FLIGHT (r3d-flight.js). open(eye, target, path): the camp's close-up takes the place of the simple pitches, what the gate's own picture hides is hidden from the start (so nothing pops when the
     lens arrives there), and every tree, head and van the path would touch; wave(): everybody looks at the lens and the ones near it throw their arms up; the close-up goes at the first cut after the flight */
  let campOn=false; const setCamp=on=>{ if(!CAMP||campOn===on) return; campOn=on; CAMP.group.visible=on; for(const t of tall) if(t.lane){ t.v=on?0:1; vF.array.fill(t.v,t.a,t.b); } vF.needsUpdate=true; };
  ctx.fly={site:SI?SI.id:null,real:!!SI,lane:PL?PL.road:null,plan:PL,site0:SI,hf:L.hf,cx:G.cx,cz:G.cz,x0:G.x0,x1:G.x1,z0:G.z0,z1:G.z1,camp:CAMP?{tris:CAMP.tris,pitches:CAMP.pitches,smoke:CAMP.smoke}:null,life:CAMP?CAMP.life:null,uT:uT,year:look.year||0,key:L.key,Lm:C.L,frame:(s,out)=>CO().frame(C,CO().wrap(C,s),out),dirt:s=>CO().ground(C,CO().wrap(C,s),0),isOn:()=>campOn,
    open:function(e,t,path){ setCamp(true); cull(e.x,e.y,e.z,t.x,t.y,t.z); const n=path.length/3, low=(x,z,r)=>{ let m=1e9; for(let k=0;k<n;k++){ const dx=path[k*3]-x, dz=path[k*3+2]-z; if(dx*dx+dz*dz<r*r&&path[k*3+1]<m) m=path[k*3+1]; } return m; };
      for(let i=0;i<nT;i++){ const a=T[i]; if(tV[i]&&low(a.x,a.z,3.4+a.w*0.42)<a.y+a.h+1.8) tV[i]=0; } for(let i=0;i<nP;i++) if(pV[i]&&low(pP[i*4],pP[i*4+2],2.4)<pP[i*4+1]+3) pV[i]=0;
      let ch=false; for(const a of tall) if(a.v&&(low(a.x,a.z,a.r+2.6)<a.top+1.6||PL&&PL.derived&&PL.near(a.x,a.z)<56)){ a.v=0; vF.array.fill(0,a.a,a.b); ch=true; } if(ch) vF.needsUpdate=true;   /* (a camp made from a car park: the parked cars that stand in it are gone while it is shown) */ vT.needsUpdate=true; vP.needsUpdate=true; },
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
    for(let i=0;i<nT;i++){ const t=T[i], dx=t.x-ex, dz=t.z-ez, d=Math.hypot(dx,dz); let v=1; if(d<Math.max(3+t.w*0.42,t.b?0:8)) v=0;   /* (number 32: no tree stands nearer than 8 m to the lens) */ else if(Lm>0&&d<Lm){ const b=bin(dx,dz), hs=Math.min(10,Math.ceil(t.w*0.36/d/(TAU/NB))); for(let q=-hs;q<=hs;q++){ const c=(b+q+NB)%NB; if(FAR[c]>d+2){ const y=ey+(YF[c]-ey)*(d/FAR[c]); if(t.y+t.h>y-0.4){ v=0; break; } } } } if(v&&W&&inWay(ex,ey,ez,dx,dz,d,t.w*0.42,t.y+t.h)) v=0; tV[i]=v; }
    for(let i=0;i<nP;i++){ const dx=pP[i*4]-ex, dz=pP[i*4+2]-ez, d=Math.hypot(dx,dz); let v=1; if(d<(Lm>0?way&&way.exit?7:5:2.6)) v=0;   /* (nobody's cap at the lower edge of a picture of the way out) */ else if(Lm>0&&d<Lm){ const c=bin(dx,dz), e=NEAR[c]; if(e<1e8&&d<e){ const y=ey+(YN[c]+0.1-ey)*(d/e); if(pP[i*4+1]+1.85>y) v=0; } } if(v&&W&&inWay(ex,ey,ez,dx,dz,d,0.4,pP[i*4+1]+2.05)) v=0; if(v&&OPEN.length&&opened(pP[i*4],pP[i*4+2],0)) v=0; pV[i]=v; }   /* (2.05: arms up) */
    let ch=false; for(const t of tall){ if(t.keep) continue;   /* (the board over the way out: they ride under it) */ const dx=t.x-ex, dz=t.z-ez, d=Math.hypot(dx,dz); let v=1; if(campOn&&t.lane||d<t.r+up||tooBig(t,ex,ez,tx,tz,fovNow)||t.link&&t.link.v===0) v=0;   /* (up: from a crane the roofs and tents right under it too) */ else if(Lm>0&&d<Lm){ const b=bin(dx,dz), hs=Math.min(12,Math.ceil(t.r/d/(TAU/NB))); for(let q=-hs;q<=hs;q++){ const c=(b+q+NB)%NB; if(FAR[c]>d+2&&t.top>ey+(YF[c]-ey)*(d/FAR[c])-0.3){ v=0; break; } } } if(v&&W&&inWay(ex,ey,ez,dx,dz,d,t.r,t.top)) v=0; if(v!==t.v){ t.v=v; vF.array.fill(v,t.a,t.b); ch=true; } }
    for(const t of lows){ let v=t.link&&t.link.v===0?0:1; if(v&&W&&!(t.ex&&way.exit)){ const dx=t.x-ex, dz=t.z-ez, d=Math.hypot(dx,dz); if(d<130&&inWay(ex,ey,ez,dx,dz,d,t.r,t.top)) v=0; } if(v&&OPEN.length&&opened(t.x,t.z,0.5)) v=0; if(v!==t.v){ t.v=v; vF.array.fill(v,t.a,t.b); ch=true; } } if(ch) vF.needsUpdate=true;   /* (tall: vans, tents, houses, flags, the same rule as the trees; lows: the fences, piece by piece) */
    eye.uEye.value.set(ex,ey,ez,onDirt?0:Math.min(dT,90)); eye.uTgt.value.set(tx,ty-0.35,tz,0);
    vT.needsUpdate=true; vP.needsUpdate=true; };
  const after=function(cam,tgt,shot,way){ const p=cam.position; fovNow=cam.fov||40; if(campOn&&shot!==shot0) setCamp(false); if(shot===shot0&&last.distanceToSquared(p)<9&&(cullAt.distanceToSquared(p)<576||p.y-L.hf(p.x,p.z)>40)){ last.copy(p); return; } shot0=shot; last.copy(p); cullAt.copy(p); cull(p.x,p.y,p.z,tgt.x,tgt.y,tgt.z,way?way():null); };
  return {cx:G.cx,cz:G.cz,frame,after,counts:{trees:nT,people:nP,camp:sites.length}};
}
