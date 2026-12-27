/* MOTOCROSS WAR 3D - THE TWO TILES OF DIRT (number 30 part B, owner: dirt). Pure maths, no three.js, no DOM, seeded: the same dirt on every device. They replace the two photo scans of dried mud (their cracks read as
   a lizard's skin from three metres) and are painted when the page loads (nothing to download).
     marksTile(W)   PACKED CLAY AS THE TYRES LEAVE IT: 6 m along the lap (u) x 4 m across (v): some thirty tyre tracks that wander and cross, each with its rows of knobs pressed in, a little wall of dirt at either side, a few smooth
                    spun-out grooves, crumbs. It is laid ALONG THE WAY THEY RIDE (the shader reads it in track space, from the racing line), so the tracks run up the faces of the jumps and bend with the ruts.
     crumbTile(W)   LOOSE DIRT: 2.4 m square, clods from one to eight centimetres thrown on fine crumbs, laid in world space: the edges, the backs of the jumps, the berms' tops, the floor between the lanes.
   RGBA8, both: R = tone (128 = the soil's own colour), G, B = the slope along u and v (0.5 = flat, +-1 a metre), A = what lies in a hollow is darker (cavity). */
const clamp=(x,a,b)=>x<a?a:x>b?b:x, sst=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
function rng(seed){ let t=seed>>>0; return ()=>{ t=(t+0x6D2B79F5)>>>0; let x=Math.imul(t^(t>>>15),t|1); x^=x+Math.imul(x^(x>>>7),x|61); return ((x^(x>>>14))>>>0)/4294967296; }; }
/* smooth noise on a lattice of px x py cells that wraps, added to h */
function lattice(h,W,px,py,amp,rnd){ const T=new Float32Array(px*py); for(let k=0;k<T.length;k++) T[k]=rnd()-0.5; const X=new Int32Array(W), X1=new Int32Array(W), U=new Float32Array(W); for(let i=0;i<W;i++){ const x=i/W*px, a=x|0, f=x-a; X[i]=a%px; X1[i]=(a+1)%px; U[i]=f*f*(3-2*f); }
  for(let j=0;j<W;j++){ const y=j/W*py, b=y|0, g=y-b, v=g*g*(3-2*g), r0=(b%py)*px, r1=((b+1)%py)*px, o=j*W; for(let i=0;i<W;i++){ const a=T[r0+X[i]], c=T[r0+X1[i]], d=T[r1+X[i]], e=T[r1+X1[i]], u=U[i], p=a+(c-a)*u, q=d+(e-d)*u; h[o+i]+=amp*(p+(q-p)*v); } } }
/* a clod: a broken dome of radius r (m) at (x, y) (m), half sunk; tn = its tone */
function clod(h,tone,W,mu,mv,x,y,r,rnd,tn){ const p1=rnd()*6.3, p2=rnd()*6.3, k1=0.18+0.16*rnd(), k2=0.10*rnd(), el=0.75+0.5*rnd(), an=rnd()*3.14, ca=Math.cos(an), sa=Math.sin(an), hi=r*(0.55+0.35*rnd()), R=r*1.45, i0=Math.floor((x-R)/mu), i1=Math.ceil((x+R)/mu), j0=Math.floor((y-R)/mv), j1=Math.ceil((y+R)/mv);
  const b0=h[(((Math.round(y/mv))%W+W)%W)*W+((Math.round(x/mu))%W+W)%W]; for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const dx=i*mu-x, dy=j*mv-y, qx=(dx*ca+dy*sa)*el, qy=(-dx*sa+dy*ca)/el, d=Math.sqrt(qx*qx+qy*qy); if(d>R) continue; const a=Math.atan2(qy,qx), e=r*(1+k1*Math.sin(3*a+p1)+k2*Math.sin(7*a+p2)), t=d/e; if(t>=1) continue;
      const y2=b0+hi*Math.sqrt(1-t*t)*0.95, k=((j%W+W)%W)*W+((i%W+W)%W); if(y2>h[k]){ h[k]=y2; tone[k]=tn; } } }
/* heights (m) and tones -> the texture; mu, mv = metres a texel, gn = how strong the slopes are written, ao = how dark a hollow is, rad = its reach in texels */
export function bake(h,tone,W,mu,mv,gn,ao,rad){ const N=W*W, t=new Float32Array(N), b=new Float32Array(N), out=new Uint8Array(N*4), inv=1/(2*rad+1), gu=gn/(2*mu), gv=gn/(2*mv);
  for(let y=0;y<W;y++){ let s=0; const o=y*W; for(let q=-rad;q<=rad;q++) s+=h[o+((q+W)%W)]; for(let x=0;x<W;x++){ t[o+x]=s*inv; s+=h[o+((x+rad+1)%W)]-h[o+((x-rad+W)%W)]; } }
  for(let x=0;x<W;x++){ let s=0; for(let q=-rad;q<=rad;q++) s+=t[((q+W)%W)*W+x]; for(let y=0;y<W;y++){ b[y*W+x]=s*inv; s+=t[((y+rad+1)%W)*W+x]-t[((y-rad+W)%W)*W+x]; } }
  let m=0; for(let k=0;k<N;k++) m+=tone[k]; m/=N;
  for(let y=0;y<W;y++){ const yu=((y-1+W)%W)*W, yd=((y+1)%W)*W, yc=y*W; for(let x=0;x<W;x++){ const k=yc+x, p=k*4, gx=(h[yc+((x+1)%W)]-h[yc+((x-1+W)%W)])*gu, gy=(h[yd+x]-h[yu+x])*gv, cv=(b[k]-h[k])*ao;
      out[p]=Math.round(clamp(0.5*tone[k]/m,0.04,1)*255); out[p+1]=Math.round(clamp(0.5+gx*0.5,0,1)*255); out[p+2]=Math.round(clamp(0.5+gy*0.5,0,1)*255); out[p+3]=Math.round(clamp(1-cv,0.22,1)*255); } }
  return out; }
export const MARKS_M=[6,4], CRUMB_M=2.4;
export function marksTile(W){
  const rnd=rng(30117), N=W*W, h=new Float32Array(N), tone=new Float32Array(N), LU=MARKS_M[0], LV=MARKS_M[1], mu=LU/W, mv=LV/W;
  lattice(h,W,5,7,0.014,rnd); lattice(h,W,17,13,0.008,rnd); lattice(h,W,61,41,0.0045,rnd); lattice(h,W,W>>1,W>>1,0.0022,rnd); lattice(tone,W,4,6,0.16,rnd); lattice(tone,W,23,15,0.13,rnd); lattice(tone,W,W>>1,W>>1,0.12,rnd); for(let k=0;k<N;k++) tone[k]+=1;
  const NT=26, rg=new Float32Array(W); for(let t=0;t<NT;t++){ { const T=[]; for(let q=0;q<24;q++) T.push(rnd()); for(let i=0;i<W;i++){ const x=i/W*24, a=x|0, f=x-a; rg[i]=T[a]+(T[(a+1)%24]-T[a])*f*f*(3-2*f); } }
    const c0=(t*0.6180339887%1)*LV+(rnd()-0.5)*0.12, a1=0.03+0.20*rnd()*rnd(), a2=0.06*rnd()*rnd(), p1=rnd()*6.283, p2=rnd()*6.283, spun=t%6===2, w=spun?0.07+0.025*rnd():0.052+0.008*rnd(), dep=spun?0.024:0.011+0.006*rnd(), ph=rnd(), nl=Math.round(LU/(0.058+0.008*rnd())), dk=(spun?0.80:0.74)+0.14*rnd(), wob=0.012*rnd(), cut=rnd()*LU, len=t%3===0?LU*(0.45+0.4*rnd()):1e9;
    for(let i=0;i<W;i++){ const s=i*mu, sr=(s-cut+LU)%LU; let fa=1; if(sr>len) continue; if(len<1e8) fa=sst(0,0.5,sr)*sst(len,len-0.7,sr); if(fa<=0.02) continue; const A=6.283*s/LU, c=c0+a1*Math.sin(A+p1)+a2*Math.sin(2*A+p2)+wob*Math.sin(7*A+p1), W2=w+0.034, j0=Math.floor((c-W2)/mv), j1=Math.ceil((c+W2)/mv), u=s*nl/LU+ph, rag=0.75+0.5*rg[i];
      for(let j=j0;j<=j1;j++){ const x=(j*mv-c)/w, ax=Math.abs(x), k=((j%W+W)%W)*W+i; if(ax<1){ const pr=fa*(1-ax*ax*ax*ax); let y; if(spun) y=-dep*(1-ax*ax)*rag; else { const q=(u+(ax<0.36?0:0.5))%1, lug=sst(0,0.14,q)*sst(0.62,0.46,q)*((ax>0.36&&ax<0.5)?0.2:1); y=-dep*(0.30+0.70*lug); } const m=pr*0.86; h[k]+=(y+h[k]*0.25-h[k])*m; tone[k]+=(dk*(spun?1:1+0.16*(y/dep+0.6))-tone[k])*m*0.8; }
        else { const e=(ax-1)*w/0.034; if(e<1){ const b=Math.sin(3.1416*e)*fa; h[k]+=dep*0.62*b*rag; tone[k]+=0.13*b*rag; } } } } }
  for(let q=0;q<620;q++) clod(h,tone,W,mu,mv,rnd()*LU,rnd()*LV,0.008+0.020*Math.pow(rnd(),2.2),rnd,0.95+0.4*rnd());
  return bake(h,tone,W,mu,mv,1.0,9,Math.max(2,Math.round(W/70))); }
export function crumbTile(W){
  const rnd=rng(9241), N=W*W, L=CRUMB_M, m=L/W, h=new Float32Array(N), tone=new Float32Array(N).fill(1);
  lattice(h,W,4,4,0.050,rnd); lattice(h,W,11,11,0.030,rnd); lattice(h,W,29,29,0.016,rnd); lattice(h,W,83,83,0.008,rnd); lattice(h,W,W>>1,W>>1,0.006,rnd); lattice(tone,W,5,5,0.14,rnd); lattice(tone,W,37,37,0.16,rnd); lattice(tone,W,W>>1,W>>1,0.18,rnd);
  for(let q=0;q<3400;q++){ const u=q/3400, r=q<2500?0.006+0.008*rnd():q<3310?0.012+0.012*rnd():0.022+0.024*rnd()*rnd(); clod(h,tone,W,m,m,rnd()*L,rnd()*L,r,rnd,0.92+0.22*rnd()); }
  return bake(h,tone,W,m,m,0.62,20,Math.max(2,Math.round(W/60))); }
/* LOOSE DIRT, BUILT FOR THE CAMERA (the dirt look-target, round 1): crumbs of ALL sizes (dust, 3 - 20 mm crumbs, 2 - 4 cm lumps, a fist-sized clod here and there), thrown in clusters (a cluster is darker inside), every one a
   rounded dome that is lit on one side and dark on the other (the slopes and the cavity carry that; the tone stays close to the soil's own colour so that NO single piece is a light flake).
   kind: tilled (dry, crumbly), loam (wet: rounder, fewer small ones, darker), clay (chunky, big clods), sand (fine grain, a few clods). 3.2 m a tile. Seeded: the same on every device. */
export const LOOSE_L=3.2;
const KINDS={ tilled:{seed:5113,dust:42000,cr:9000,lump:1100,fist:40,big:150,bs:1.0,lm:1.0,tone:0.30,ao:15,gn:0.95,grain:0.0014,sz:1.0},
  loam:{seed:7717,dust:22000,cr:6000,lump:1000,fist:30,big:60,bs:1.0,lm:1.3,tone:0.20,ao:18,gn:0.80,grain:0.0008,sz:1.25},
  clay:{seed:3301,dust:24000,cr:7000,lump:1300,fist:70,big:170,bs:1.1,lm:1.0,tone:0.34,ao:15,gn:1.05,grain:0.0010,sz:1.2},
  sand:{seed:9007,dust:70000,cr:8000,lump:250,fist:6,big:50,bs:0.8,lm:0.5,tone:0.22,ao:12,gn:0.70,grain:0.0018,sz:0.7} };
/* a broken lump: an irregular outline (four harmonics, no clover), a tilted, slightly flat crown, a steeper rim; sits on whatever is below it */
function lump(h,tone,W,mu,x,y,r,rnd,tn){ const hm=[rnd()*6.3,rnd()*6.3,rnd()*6.3,rnd()*6.3], am=[0.10*rnd(),0.09*rnd()+0.03,0.07*rnd()+0.02,0.05*rnd()], el=0.7+0.6*rnd(), an=rnd()*3.14, ca=Math.cos(an), sa=Math.sin(an), hi=r*(0.5+0.5*rnd()), tx=(rnd()-0.5)*0.9*hi/r, ty=(rnd()-0.5)*0.9*hi/r, R=r*1.5, i0=Math.floor((x-R)/mu), i1=Math.ceil((x+R)/mu), j0=Math.floor((y-R)/mu), j1=Math.ceil((y+R)/mu), b0=h[(((Math.round(y/mu))%W+W)%W)*W+((Math.round(x/mu))%W+W)%W], fl=0.55+0.4*rnd();
  for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const dx=i*mu-x, dy=j*mu-y, qx=(dx*ca+dy*sa)*el, qy=(-dx*sa+dy*ca)/el, d=Math.sqrt(qx*qx+qy*qy); if(d>R) continue; const a=Math.atan2(qy,qx), e=r*(1+am[0]*Math.sin(2*a+hm[0])+am[1]*Math.sin(3*a+hm[1])+am[2]*Math.sin(4*a+hm[2])+am[3]*Math.sin(6*a+hm[3])), t=d/e; if(t>=1) continue;
    const y2=b0+hi*Math.pow(1-t*t,fl)+(qx*tx+qy*ty)*0.5, k=((j%W+W)%W)*W+((i%W+W)%W); if(y2>h[k]){ h[k]=y2; tone[k]=tn*(1-0.10*t); } } }
/* bake with two reaches of cavity: the small one (crumbs) and a wide one (the lumps and clods between which it is dark even from far, where the mip chain has averaged the small ones away) */
function bake2(h,tone,W,mu,mv,gn,ao,rad,ao2,rad2){ const A=bake(h,tone,W,mu,mv,gn,ao,rad), B=blur(h,W,rad2); for(let k=0;k<W*W;k++){ const cv=(B[k]-h[k])*ao2, a=A[k*4+3]/255; A[k*4+3]=Math.round(clamp(a-cv*0.5,0.18,1)*255); } return A; }
function blur(h,W,rad){ const N=W*W, t=new Float32Array(N), b=new Float32Array(N), inv=1/(2*rad+1);
  for(let y=0;y<W;y++){ let s=0; const o=y*W; for(let q=-rad;q<=rad;q++) s+=h[o+((q+W)%W)]; for(let x=0;x<W;x++){ t[o+x]=s*inv; s+=h[o+((x+rad+1)%W)]-h[o+((x-rad+W)%W)]; } }
  for(let x=0;x<W;x++){ let s=0; for(let q=-rad;q<=rad;q++) s+=t[((q+W)%W)*W+x]; for(let y=0;y<W;y++){ b[y*W+x]=s*inv; s+=t[((y+rad+1)%W)*W+x]-t[((y-rad+W)%W)*W+x]; } }
  return b; }
const MEMO={};   /* (a tile is built once a kind and a size: the stand-ins and the swapped tiles are the same array) */
export function looseTile(kind,W){ const k="l"+kind+W; return MEMO[k]||(MEMO[k]=looseBuild(kind,W)); }
function looseBuild(kind,W){
  const P=KINDS[kind]||KINDS.tilled, rnd=rng(P.seed), N=W*W, L=LOOSE_L, m=L/W, h=new Float32Array(N), tone=new Float32Array(N).fill(1);
  lattice(h,W,3,3,0.012*P.lm,rnd); lattice(h,W,7,7,0.010*P.lm,rnd); lattice(h,W,19,19,0.006*P.lm,rnd);
  lattice(tone,W,3,3,0.10,rnd); lattice(tone,W,13,13,0.10,rnd);
  /* the clusters: where the crumbs lie thick and dark */
  const NC=90, cx=[], cy=[], cr=[], ct=[]; for(let c=0;c<NC;c++){ cx.push(rnd()*L); cy.push(rnd()*L); cr.push(0.08+0.36*rnd()*rnd()+0.05); ct.push(0.72+0.36*rnd()); }
  const wrap1=v=>((v%L)+L)%L, S=P.sz;
  const throwN=(n,r0,r1,pin)=>{ for(let q=0;q<n;q++){ const r=(r0+(r1-r0)*Math.pow(rnd(),1.7))*S; let x,y,tn;
      if(rnd()<pin){ const c=(rnd()*NC)|0, a=rnd()*6.283, d=cr[c]*Math.sqrt(-Math.log(1-rnd()*0.97))*0.6; x=wrap1(cx[c]+Math.cos(a)*d); y=wrap1(cy[c]+Math.sin(a)*d); tn=ct[c]*(0.88+0.2*rnd()); }
      else { x=rnd()*L; y=rnd()*L; tn=0.92+0.2*rnd(); }
      clod(h,tone,W,m,m,x,y,r,rnd,tn); } };
  /* a fist-sized clod here and there (a hand's width, rounded, its own tone, a few crumbs fallen round it) */
  for(let q=0;q<P.fist;q++){ const x=rnd()*L, y=rnd()*L, r=(0.020+0.010*rnd()*rnd())*Math.min(S,1.1); lump(h,tone,W,m,x,y,r,rnd,0.82+0.2*rnd());
    for(let k=0;k<9;k++){ const a=rnd()*6.283, d=r*(1.0+0.9*rnd()); clod(h,tone,W,m,m,wrap1(x+Math.cos(a)*d),wrap1(y+Math.sin(a)*d),0.004+0.009*rnd(),rnd,0.78+0.2*rnd()); } }
  /* the lumps: 3 - 6 cm at most (difference 14 e: the old ones of 10 - 28 cm were potatoes, and side by side at a track's edge a reptile's skin), in uneven groups round the clusters, a few on their own */
  for(let q=0;q<P.big*5;q++){ const r=(0.016+0.014*Math.pow(rnd(),1.3))*P.bs; let x,y; if(rnd()<0.80){ const c=(rnd()*NC)|0, a=rnd()*6.283, d=cr[c]*Math.sqrt(-Math.log(1-rnd()*0.97))*0.7; x=wrap1(cx[c]+Math.cos(a)*d); y=wrap1(cy[c]+Math.sin(a)*d); } else { x=rnd()*L; y=rnd()*L; }
    lump(h,tone,W,m,x,y,r,rnd,0.80+0.28*rnd()); }
  /* the crumbs lie ON the lumps too (thrown last: they sit on whatever is below): no smooth pebbles */
  throwN(P.lump,0.0135,0.026,0.6); throwN(P.cr,0.0062,0.0135,0.55); throwN(P.dust,0.0030,0.0062,0.5);
  /* the grain between the crumbs: a texel-sized noise, so that nothing is a smooth cushion */
  const gr=P.grain; for(let k=0;k<N;k++){ h[k]+=gr*(rnd()-0.5); tone[k]*=1+0.12*(rnd()-0.5); }
  return bake2(h,tone,W,m,m,P.gn,P.ao,Math.max(2,Math.round(W/64)),P.ao*2.4,Math.max(4,Math.round(W/22))); }
/* PACKED DIRT, BUILT FOR THE CAMERA (the dirt look-target, round 1): the line the bikes ride, 4 m along x 4 m across (periodic both ways; the lap runs along u). Not thirty parallel tracks like the grain of wood: a firm, finely grained
   surface with small crumbs pressed flat into it, tyre prints with their knob rows (some whole, most half erased by the next bike), and a few long shallow grooves that wander, cross and end; wider and darker where it is polished.
   kind: line, clayline (polished, deeper grooves), sandline (soft, shallow). */
export const PACKED_L=4.0;
const PK={ line:{seed:4421,g:16,gd:0.030,prints:90,pd:0.0075,cr:3200,pol:0.70},
  clayline:{seed:6619,g:18,gd:0.036,prints:70,pd:0.0085,cr:2200,pol:0.64},
  sandline:{seed:8123,g:12,gd:0.020,prints:80,pd:0.0045,cr:1500,pol:0.80} };
export function packedTile(kind,W){ const k="p"+kind+W; return MEMO[k]||(MEMO[k]=packedBuild(kind,W)); }
function packedBuild(kind,W){
  const P=PK[kind]||PK.line, rnd=rng(P.seed), N=W*W, L=PACKED_L, m=L/W, h=new Float32Array(N), tone=new Float32Array(N).fill(1), TAU=6.283185;
  lattice(h,W,4,4,0.010,rnd); lattice(h,W,11,11,0.006,rnd); lattice(h,W,29,29,0.003,rnd); lattice(tone,W,3,3,0.10,rnd); lattice(tone,W,9,9,0.10,rnd); lattice(tone,W,27,27,0.08,rnd);
  const ix=(i)=>((i%W)+W)%W;
  /* crumbs pressed into the surface: low, dark, round */
  for(let q=0;q<P.cr;q++){ const r=0.004+0.010*Math.pow(rnd(),1.8), x=rnd()*L, y=rnd()*L; clod(h,tone,W,m,m,x,y,r,rnd,0.78+0.3*rnd()); }
  for(let k=0;k<N;k++){ h[k]=h[k]*0.8; }   /* (flattened: they were walked and ridden on) */
  for(let k=0;k<N;k++){ h[k]+=0.0009*(rnd()-0.5); tone[k]*=1+0.10*(rnd()-0.5); }
  /* the long shallow grooves: they wander (periodic along u), cross, some fade in and out. (difference 14: at 30 % darker with a swing of 2 m they were the hair cracks and ink squiggles down a start straight
     seen from above; now they swing gently over the 4 m, at most 17 cm, 9 - 19 cm wide, 13 - 17 % darker: the depth draws them) */
  for(let t=0;t<P.g;t++){ const c0=rnd()*L, a1=0.03+0.14*rnd()*rnd(), a2=0.025*rnd(), p1=rnd()*TAU, p2=rnd()*TAU, w=0.047+0.050*rnd()*rnd(), dep=P.gd*(0.5+0.8*rnd()), fp=rnd()*TAU, fr=1+(rnd()*2|0), dk=1-(1-P.pol)*0.45-0.03*rnd(), tilt=(rnd()-0.5)*0.5;
    for(let i=0;i<W;i++){ const s=i*m, A=TAU*s/L, fade=0.35+0.65*(0.5+0.5*Math.sin(fr*A+fp)), c=c0+tilt*Math.sin(A+p1)*0+a1*Math.sin(A+p1)+a2*Math.sin(2*A+p2), W2=w*2.2, j0=Math.floor((c-W2)/m), j1=Math.ceil((c+W2)/m);
      for(let j=j0;j<=j1;j++){ const x=(j*m-c)/w, ax=Math.abs(x), k=ix(j)*W+i; if(ax<1){ const pr=(1-ax*ax)*fade; h[k]-=dep*pr*(0.75+0.25*(h[k]>-1?1:0)); tone[k]*=1-(1-dk)*pr; } else if(ax<2.2){ const e=Math.exp(-(ax-1)*(ax-1)*3)*fade; h[k]+=dep*0.30*e; tone[k]*=1+0.10*e; } } } }
  /* tyre tracks (difference 14 f): a line 12 cm wide without a gap, the whole way along (the tile wraps); six to a tile, swinging 0.2 - 0.9 m across and crossing, fading to a sixth and back (ten straight ones side by side were rails); the knobs only a faint ripple in it, not a doormat */
  for(let t=0;t<Math.round(P.prints/15);t++){ const c0=rnd()*L, a1=0.12+0.33*rnd(), a2=0.04+0.10*rnd(), p1=rnd()*TAU, p2=rnd()*TAU, w=0.060, dep=P.pd*(0.5+0.5*rnd()), fp=rnd()*TAU, fr=1+(rnd()*3|0), pitch=0.034;
    for(let i=0;i<W;i++){ const s=i*m, A=TAU*s/L, ef=0.15+0.85*Math.max(0,Math.min(1,Math.sin(fr*A+fp)*0.6+0.5)), c=c0+a1*Math.sin(A+p1)+a2*Math.sin(2*A+p2), j0=Math.floor((c-w*1.3)/m), j1=Math.ceil((c+w*1.3)/m);
      for(let j=j0;j<=j1;j++){ const x=(j*m-c)/w, ax=Math.abs(x), k=ix(j)*W+i; if(ax<1){ const lug=0.5+0.5*Math.sin(TAU*(s/pitch+ax*0.6)); h[k]-=dep*(0.80+0.20*lug)*ef*(1-ax*ax*ax); tone[k]*=1-0.08*ef; } else if(ax<1.3){ h[k]+=dep*0.25*ef; } } } }
  /* (the old stamps, 0.5 - 2.4 m with their knob rows, read as doormats: none any more) */
  for(let t=0;t<0;t++){ const len=0.5+1.9*rnd(), x0=rnd()*L, y0=rnd()*L, ang=(rnd()-0.5)*0.34, ca=Math.cos(ang), sa=Math.sin(ang), w=0.032+0.012*rnd(), dep=P.pd*(0.6+0.7*rnd()), pitch=0.030+0.008*rnd(), ch=(rnd()<0.5?1:-1)*(0.5+0.4*rnd()), ph=rnd();
    for(let a=0;a<len;a+=m*0.7) for(let b=-w*1.15;b<=w*1.15;b+=m*0.7){ const ef=Math.min(1,a/0.15,(len-a)/0.15)*(0.7+0.3*Math.sin(a*3.1+t)), x=x0+a*ca-b*sa, y=y0+a*sa+b*ca, i=ix(Math.round(x/m)), j=ix(Math.round(y/m)), k=j*W+i, ab=Math.abs(b)/w;
      if(ab<1){ const q=((a+ch*Math.abs(b))/pitch+ph)%1, lug=Math.min(1,Math.max(0,Math.min(q/0.18,(0.62-q)/0.14,1))); h[k]-=dep*(0.35+0.65*lug)*ef*(1-ab*ab*ab); tone[k]*=1-0.10*lug*ef; } else if(ab<1.15){ h[k]+=dep*0.25*ef; } } }
  return bake2(h,tone,W,m,m,1.0,10,Math.max(2,Math.round(W/70)),6,Math.max(4,Math.round(W/28))); }
