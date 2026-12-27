/* MOTOCROSS WAR 3D - CLODS AS THE LENS SEES THEM (owner: dirt). Pure maths, no three.js, no DOM, seeded: the same dirt on every device.
   The art director (difference 1): a stadium's floor read as smooth felt: the old clod tile, seen by the lens at 4 - 8 m (a pixel there is 1 - 3 cm), had a fine contrast of 0.011:
   its crumbs (7 - 17 mm) melt into one tone in the mip chain and its few clods were too sparse. His pictures (GLENDALE, NIGHT MUD): one dark soil made of clods with a BRIGHT TOP and a BLACK GAP.
   clodField(W, L, o) -> RGBA8 tile, W x W texels over L m, wraps both ways:
     R  the light the dirt shows, BAKED (one key direction a venue, the floor's lamps): the lit side and the top of every clod, its shadow foot on ONE side (no ring round it), black
        where two clods touch; 255/enc = the soil's own colour at the floor's middle (x enc decodes it: 0 .. enc, enc = 3 by default)
     G, B  the slopes along x and z (0.5 = flat, +-0.5 = 1 : 1), for the little the moving light adds
     A  how much a clod is there (0 = the floor between, 1 = a clod's crown; its shadow foot counts as three quarters): where a lane's border sheds its loose clods, the shader keeps the clods WITH their shadows
   The sizes are the ones that survive the lens: clods of 3 - 15 cm in uneven groups (a few big ones in the middle of a group, crumbs of 1 - 3 cm round them), broken crust slabs with
   straight sides here and there, single clods in between, open ground of fine crumbs between the groups: no closed outline (no ring, no leaf, no cell). */
function rng(seed){ let t=seed>>>0; return ()=>{ t=(t+0x6D2B79F5)>>>0; let x=Math.imul(t^(t>>>15),t|1); x^=x+Math.imul(x^(x>>>7),x|61); return ((x^(x>>>14))>>>0)/4294967296; }; }
/* smooth noise on a lattice of p x p cells that wraps, added to h (amp: its height) */
function lattice(h,W,p,amp,rnd){ const T=new Float32Array(p*p); for(let k=0;k<T.length;k++) T[k]=rnd()-0.5; const X=new Int32Array(W), X1=new Int32Array(W), U=new Float32Array(W); for(let i=0;i<W;i++){ const x=i/W*p, a=x|0, f=x-a; X[i]=a%p; X1[i]=(a+1)%p; U[i]=f*f*(3-2*f); }
  for(let j=0;j<W;j++){ const r0=X[j]*p, r1=X1[j]*p, v=U[j], o=j*W; for(let i=0;i<W;i++){ const a=T[r0+X[i]], c=T[r0+X1[i]], d=T[r1+X[i]], e=T[r1+X1[i]], u=U[i], q=a+(c-a)*u, s=d+(e-d)*u; h[o+i]+=amp*(q+(s-q)*v); } } }
const K0={seed:31337,groups:1.7,singles:1.4,crumbs:2.0,size:0.80,hi:1.5,slabs:0.3,lx:-0.908,lz:0.419,elev:0.62,amb:0.36,ao:0.85,shadow:0.80,tone:0.16,base:0.80,ct:1.0,cr:0.6,crt:1.0,enc:3.0,fl:0.1,irr:1.7,tilt:1.7,fists:1.8,heap:0.9,rough:0.006};   /* (the lead, 133: from a race camera 20 m up the old groups, 30 cm of crowns and black holes, were a reptile's skin: fine loam now, clods of 2 to 8 cm lying loose, their shade soft: size 1.25 -> 0.66, ambient 0.10 -> 0.22)
   (then: the fine loam kept, clods of 2 to 10 cm and no crowns of 30 cm, but half as many groups again, a little taller and paler on top, and patches of their own tone: from 20 m up the floor was suede, fine contrast 0.023 at 15 - 40 m and 0.034 near; now 0.044 and 0.052)
   (the fresh eyes, round 9: a pebble beach, flat lens-shaped stones all of one size with the same beige top. Now fewer singles, a few fists of 7 - 12 cm lying alone in the crumbs they shed (fists),
   outlines broken (irr), the crowns tilted every way so that some catch the lamp and some do not (tilt), a darker clod beside a paler one (ct, cr), the black where two touch a little softer (ao))
   (the fresh eyes, round 10: 'one carpet of same-size chips, the same density everywhere, no cast shadow': bark mulch with black outlines. Twelve in a hundred texels were black, and the film of version 133 (light to the power
   1.55) stretched that. Now the dirt lies HEAPED: clods where the soft field of `heap` is high, open ground of fine crumbs where it is low; every top rough, a clod is crumbs itself (rough); fists of 7 - 12 cm nearly twice as many;
   the lamp lower (elev 45 -> 36 degrees: long shadows), more sky in the shade (amb 0.22 -> 0.36): the same middle, 0.07 / 0.19 / 0.39, fine contrast 0.048) */   /* (lx, lz, elev: toward a stadium's key lamp, r3d-key.js stadiumSun: from -x, +z, 45 degrees)
   (the fresh eyes, round 4: the clods were PALE FLAKES on dark ground, 2 - 3 times its colour: wood chips. Now the same soil, a little paler on top (1.15 - 1.70 of 0.80), taller, the lamp's side lit and a long shadow behind:
   the light carries the shape, and twice the crumbs of 1 - 2 cm lie between. Round 6: a third of the tile was black (light under a quarter of the middle): a leopard's print of flakes on holes.
   Now the sky fills the shade (amb 0.20, shadow 0.82, occlusion 0.7): black only in the crevices where clods touch (5 - 8 %), the shadow side and the cast shadow a grey that shows the clod is piled, the clods a little bigger and the crumbs fewer) */
export function clodField(W,L,o){ const it=clodFieldSteps(W,L,o); let r=it.next(); while(!r.done) r=it.next(); return r.value; }
/* [live] the same in steps (a generator: each yield is a point where the page may be handed back to the browser while a world is being prepared) */
const clamp01=v=>v<0?0:v>1?1:v;
export function* clodFieldSteps(W,L,o){
  const P=Object.assign({},K0,o||{}), rnd=rng(P.seed), N=W*W, m=L/W, H=new Float32Array(N), T=new Float32Array(N).fill(1), C=new Float32Array(N), A=L*L;
  const wr=v=>((v%W)+W)%W, MK=W-1, pw=(W&MK)===0;
  /* the floor between: fine crumbs pressed flat (a grain of a few millimetres), soft swells, its own tone in patches */
  lattice(H,W,7,0.010,rnd); lattice(H,W,23,0.005,rnd); lattice(H,W,W>>2,0.0025,rnd); lattice(H,W,W>>1,0.0018,rnd);
  lattice(T,W,5,0.10*P.tone/0.10,rnd); lattice(T,W,19,0.08*P.tone/0.10,rnd);
  for(let k=0;k<N;k++){ H[k]+=0.0012*(rnd()-0.5); T[k]*=P.base*(1+0.10*(rnd()-0.5)); }
  /* where it lies heaped and where the machines left it open: a soft field over the tile (cells of 45 and 25 cm), 0 = open, 1 = a heap */
  const HN=7, HM=13, hA=[], hB=[]; if(P.heap){ for(let i=0;i<HN*HN;i++) hA.push(rnd()); for(let i=0;i<HM*HM;i++) hB.push(rnd()); }
  const soft=(a,n,x,y)=>{ x=((x/L%1)+1)%1*n; y=((y/L%1)+1)%1*n; const i=x|0, j=y|0; let u=x-i, v=y-j; u=u*u*(3-2*u); v=v*v*(3-2*v); const i1=(i+1)%n, j1=(j+1)%n; return (a[j*n+i]*(1-u)+a[j*n+i1]*u)*(1-v)+(a[j1*n+i]*(1-u)+a[j1*n+i1]*u)*v; };
  const heap=(x,y)=>{ const v=soft(hA,HN,x,y)*0.68+soft(hB,HM,x,y)*0.32, t=clamp01((v-0.36)/0.32); return t*t*(3-2*t); };
  /* one clod: an irregular outline (harmonics), a crown that is flat and tilted, a steep flank; it sits on whatever is below it. slab: a broken piece of crust, straight sides */
  const clod=(x,y,r,slab,tk)=>{
    const hi=r*(0.42+0.40*rnd())*P.hi, el=0.70+0.55*rnd(), an=rnd()*6.283, ca=Math.cos(an), sa=Math.sin(an), tx=(rnd()-0.5)*0.6*P.tilt, ty=(rnd()-0.5)*0.6*P.tilt, tn=(P.ct+P.cr*rnd())*(tk||1), flat=rnd()<P.fl, hrt=hi/r*0.5;
    const hm=[rnd()*6.283,rnd()*6.283,rnd()*6.283], am=[(0.10+0.10*rnd())*P.irr,(0.06+0.08*rnd())*P.irr,0.04*rnd()*P.irr], ch=hm.map(Math.cos), sh2=hm.map(Math.sin);   /* (sin(n a + h) = sin(n a) cos h + cos(n a) sin h) */
    const ns=slab?5+(rnd()*3|0):0, co=[], si=[]; if(slab){ const a0=rnd()*6.283; for(let i=0;i<ns;i++){ const a=a0+(i+0.6*(rnd()-0.5))/ns*6.283, d=0.78+0.22*rnd(); co.push(Math.cos(a)/d); si.push(Math.sin(a)/d); } }
    const R=r*1.35, i0=Math.floor((x-R)/m), i1=Math.ceil((x+R)/m), j0=Math.floor((y-R)/m), j1=Math.ceil((y+R)/m), b0=H[wr(Math.round(y/m))*W+wr(Math.round(x/m))];
    for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const dx=i*m-x, dy=j*m-y, qx=(dx*ca+dy*sa)*el, qy=(-dx*sa+dy*ca)/el; let t;
      if(slab){ t=0; for(let s=0;s<ns;s++){ const v=(qx*co[s]+qy*si[s])/r; if(v>t) t=v; } }
      else { const d=Math.sqrt(qx*qx+qy*qy); if(d>=r*1.25) continue; const c1=d>0?qx/d:1, s1=d>0?qy/d:0, c2=c1*c1-s1*s1, s2=2*s1*c1, c3=c2*c1-s2*s1, s3=s2*c1+c2*s1, c5=c3*c2-s3*s2, s5=s3*c2+c3*s2;
        const e=r*(1+am[0]*(s2*ch[0]+c2*sh2[0])+am[1]*(s3*ch[1]+c3*sh2[1])+am[2]*(s5*ch[2]+c5*sh2[2])); t=d/e; }
      if(t>=1) continue;
      const t2=t*t, u=slab?t2*t2*t2:t2*(0.85+0.15*t), v=Math.sqrt(1-u), z=b0+hi*(flat?Math.sqrt(v):v)+(qx*tx+qy*ty)*hrt, k=pw?(j&MK)*W+(i&MK):wr(j)*W+wr(i);   /* (a flat crown or a round one: (1 - t^2)^(1/4) or ^(1/2)) */
      if(z>H[k]){ H[k]=z; T[k]=tn*(1-0.06*t); C[k]=Math.max(C[k],1-t*t); } } };
  yield "clods:grain";
  /* the groups: what a loader's bucket and the tyres leave, 6 - 30 cm across, the big clods in the middle, crumbs round them; between the groups, open ground */
  const nG=Math.round(A*17.5*P.groups), size=P.size;
  for(let g=0;g<nG;g++){ const gx=rnd()*L, gy=rnd()*L; if(P.heap&&rnd()>1-P.heap+P.heap*heap(gx,gy)) continue; const Rg=(0.05+0.22*Math.pow(rnd(),1.4))*size, n=Math.round(3+Rg*70*(0.6+0.8*rnd()));
    for(let q=0;q<n;q++){ const a=rnd()*6.283, d=Rg*Math.sqrt(-Math.log(1-0.95*rnd()))*0.55, near=1-Math.min(1,d/Rg), r=(0.010+0.050*Math.pow(rnd(),2.0)*(0.45+0.9*near))*size;
      clod(gx+Math.cos(a)*d,gy+Math.sin(a)*d,r,rnd()<0.16*P.slabs&&r>0.022); } }
  yield "clods:groups";
  /* single clods and slabs over the open ground */
  const nS=Math.round(A*76*P.singles); for(let q=0;q<nS;q++){ const r=(0.009+0.030*Math.pow(rnd(),2.2))*size, sx=rnd()*L, sy=rnd()*L; if(P.heap&&rnd()>1-P.heap*0.8+P.heap*0.8*heap(sx,sy)) continue; clod(sx,sy,r,rnd()<0.2*P.slabs&&r>0.02); }
  /* fists: a few clods of 7 - 12 cm lying alone, some of them broken crust, each with the crumbs it shed round it */
  const nF=Math.round(A*3.0*(P.fists||0)); for(let q=0;q<nF;q++){ const fx=rnd()*L, fy=rnd()*L, r=0.035+0.025*rnd(); clod(fx,fy,r,rnd()<0.35);
    const nc=6+(rnd()*9|0); for(let c=0;c<nc;c++){ const a=rnd()*6.283, d=r*(1.15+1.4*rnd()); clod(fx+Math.cos(a)*d,fy+Math.sin(a)*d,(0.004+0.007*rnd())*P.size*1.25,false); } }
  /* crumbs of 1 - 3 cm everywhere, thicker round the groups' edges (thrown last: they lie on the clods too) */
  const nC=Math.round(A*840*P.crumbs); for(let q=0;q<nC;q++){ const r=(0.0045+0.0085*Math.pow(rnd(),1.5))*size, kx=rnd()*L, ky=rnd()*L; if(P.heap&&rnd()>1-P.heap*0.55*(1-heap(kx,ky))) continue; clod(kx,ky,r,false,P.crt*(P.heap?0.62+0.52*rnd():1)); }
  if(P.rough){ const RN=new Float32Array(N); lattice(RN,W,W>>1,0.5,rnd); for(let k=0;k<N;k++){ const q=(rnd()-0.5)*0.7+RN[k]*0.9; H[k]+=P.rough*q; T[k]*=1+0.16*q; } }   /* (a clod is crumbs itself: its top is rough, not a leaf) */
  yield "clods:crumbs";
  /* ---- the light, baked: the key from (lx, lz) at elev (radians), the sky from above; a shadow cast from every texel toward the light; the gaps where clods touch are black (a short horizon).
     (speed: whole-texel offsets worked out once, a power-of-two wrap by mask, the shadow's march stops once the ray is over the highest crown) ---- */
  const ce=Math.cos(P.elev), se=Math.sin(P.elev), lh=Math.hypot(P.lx,P.lz)||1, Lx=P.lx/lh*ce, Lz=P.lz/lh*ce, Ly=se, tE=Math.tan(P.elev), out=new Uint8Array(N*4), B=new Float32Array(N), SH=new Float32Array(N);
  let hMax=-1e9; for(let k=0;k<N;k++) if(H[k]>hMax) hMax=H[k];
  const nSt=Math.ceil(0.14/m), SX=new Int32Array(nSt), SY=new Int32Array(nSt), SZ=new Float32Array(nSt); for(let s=0;s<nSt;s++){ SX[s]=Math.round((s+1)*P.lx/lh); SY[s]=Math.round((s+1)*P.lz/lh); SZ[s]=(s+1)*m*tE; }
  const AR=[1,3,6].map(s=>Math.max(1,Math.round(s*0.006/m))), nA=8*AR.length, AX=new Int32Array(nA), AY=new Int32Array(nA), AD=new Float32Array(nA);
  for(let q=0;q<8;q++){ const an=q*Math.PI/4, cx=Math.cos(an), cy=Math.sin(an); for(let s=0;s<AR.length;s++){ const i=q*AR.length+s; AX[i]=Math.round(cx*AR[s]); AY[i]=Math.round(cy*AR[s]); AD[i]=1/(Math.hypot(AX[i],AY[i])*m||m); } }
  const at=pw?(x,y)=>H[(y&MK)*W+(x&MK)]:(x,y)=>H[wr(y)*W+wr(x)], i2m=1/(2*m), nAR=AR.length;
  for(let y=0;y<W;y++){ if(y&&(y&63)===0) yield "clods:light"; const yc=y*W; for(let x=0;x<W;x++){ const k=yc+x, h0=H[k], gx=(at(x+1,y)-at(x-1,y))*i2m, gy=(at(x,y+1)-at(x,y-1))*i2m, nl=1/Math.sqrt(gx*gx+gy*gy+1);
      const lam=Math.max(0,(-gx*Lx-gy*Lz+Ly)*nl), sky=0.5+0.5*nl, top=hMax-h0;
      let sh=1; for(let s=0;s<nSt;s++){ const dz=SZ[s]; if(dz>top) break; const hh=at(x+SX[s],y+SY[s])-h0-dz; if(hh>0){ const v=1-hh/0.006; if(v<sh) sh=v; if(sh<=0){ sh=0; break; } } }
      let occ=0; for(let q=0;q<8;q++){ let mx=0; for(let s=0;s<nAR;s++){ const i=q*nAR+s, hh=(at(x+AX[i],y+AY[i])-h0)*AD[i]; if(hh>mx) mx=hh; } occ+=mx<1.111?mx*0.9:1; }
      const ao=1-P.ao*0.9*Math.pow(occ/8,0.8);
      B[k]=T[k]*(P.amb*sky*ao+(1-P.amb)*lam*(1-P.shadow+P.shadow*sh)*(0.35+0.65*ao)); SH[k]=sh; } }
  yield "clods:middle";
  /* the soil's own colour at the floor's MIDDLE, not its mean: the crowns may go to enc times it */
  const srt=Float32Array.from(B).sort(), med=srt[N>>1]||1e-3, ke=1/(med*P.enc);
  yield "clods:pack";
  for(let y=0;y<W;y++){ const yc=y*W; for(let x=0;x<W;x++){ const k=yc+x, p=k*4, gx=(at(x+1,y)-at(x-1,y))*i2m, gy=(at(x,y+1)-at(x,y-1))*i2m, b=B[k]*ke;
      out[p]=b>=1?255:b<=0?0:Math.round(b*255); out[p+1]=Math.round(Math.min(1,Math.max(0,0.5+gx*0.5))*255); out[p+2]=Math.round(Math.min(1,Math.max(0,0.5+gy*0.5))*255); out[p+3]=Math.round(Math.min(1,Math.max(C[k],0.75*(1-SH[k])))*255); } }
  return out;
}
