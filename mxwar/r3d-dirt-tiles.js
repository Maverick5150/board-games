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
