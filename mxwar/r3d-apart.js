/* MOTOCROSS WAR 3D - NOBODY RIDES THROUGH ANOTHER (the audit of the start, 2026-12-27: "in the first turn riders and bikes stand inside each other").
   The model puts riders on lines and gaps; where two of them meet inside one bike's footprint (0.45 m across, 1.9 m long) the PICTURE moves each a little sideways until the bikes are about 0.6 m apart
   (a hand's breadth between the bars: elbows can touch, bodies never pass through each other), smoothly, and lets it go again as they part. What is drawn changes, never the race: no place, no time, no line of the model.
   apartPrepare(rs, T, dt) once a frame before the riders are posed: works out every rider's sideways offset from where ALL of them will be drawn this frame (not from last frame's pictures: a slow device draws 3 a second
   and a bike moves 3 m between two of them); each rider's r.ao is then added to his drawn place along his lane's side (race3d.js rider()). Only for the first moments (the race clock under TAIL seconds), never for a rider
   who is down or gone, and not between two of whom one flies over the other. ES module, pure, nothing allocated in a frame (the arrays grow once with the field).  */
const LEN=1.9, WID=0.45, GAP=0.32, MAXO=1.2, TAIL=2.5, IT=8;   /* (TAIL, N1: it was 16 s; from the moment they are under way r3d-solid.js keeps them apart, along the track too: this rule knows only sideways, in a tight first turn it pushed a man out of one bike into the next) */
let px=new Float32Array(48), pz=px.slice(), py=px.slice(), nx=px.slice(), nz=px.slice(), hh=px.slice(), tg=px.slice(), nt=px.slice(), ee=px.slice(), ez=px.slice(), act=new Uint8Array(48);
const ss=(a,b,x)=>{ const k=x<=a?0:x>=b?1:(x-a)/(b-a); return k*k*(3-2*k); };
export function apartPrepare(rs,T,dt){
  const n=rs.length; if(n>px.length){ const m=n+16; px=new Float32Array(m); pz=px.slice(); py=px.slice(); nx=px.slice(); nz=px.slice(); hh=px.slice(); tg=px.slice(); nt=px.slice(); ee=px.slice(); ez=px.slice(); act=new Uint8Array(m); }
  if(T>=TAIL&&dt>0){ for(let i=0;i<n;i++){ const r=rs[i], a=r.aoD||0; if(a){ r.lat+=a; if(r.latP!=null) r.latP+=a; r.vl=(r.vl||0)+(r.aoV||0); r.aoD=0; r.aoV=0; } r.ao=0; } return; }   /* (what is left of it becomes his real place across the track: not a centimetre moves in the picture) */
  const on=T>0&&T<TAIL&&dt>0;
  for(let i=0;i<n;i++){ const r=rs[i], f=r.fr; if(!f||r.gone||r.crash||r.fx||!on){ act[i]=0; tg[i]=0; continue; } act[i]=1; const th=f.th, s=Math.sin(th), c=Math.cos(th); nx[i]=-s; nz[i]=c; px[i]=f.x-s*r.lat+(r.seam?r.seam.x:0); pz[i]=f.z+c*r.lat+(r.seam?r.seam.z:0); hh[i]=th+(r.psi||0)+(r.seam?r.seam.h:0);   /* (what the cameras call his heading: without the back end's slide) */ py[i]=r.pos?r.pos.y:0; tg[i]=0; { let qx=0, qz=0; if(r.apx!==undefined&&r.pos){ qx=r.pos.x-r.apx; qz=r.pos.z-r.apz; const m=qx*qx+qz*qz; if(m>1){ const k=1/Math.sqrt(m); qx*=k; qz*=k; } } ee[i]=qx; ez[i]=qz; } }   /* (ee, ez: what the lean, the stance and the wheelbase add to his drawn place, as it was last frame) */
  if(on) for(let it=0;it<IT;it++){
    for(let i=0;i<n;i++){ if(!act[i]){ nt[i]=0; continue; } let want=0; const xi=px[i]+nx[i]*tg[i]+ee[i], zi=pz[i]+nz[i]*tg[i]+ez[i], ci=Math.cos(hh[i]), si=Math.sin(hh[i]);
      for(let j=0;j<n;j++){ if(j===i||!act[j]) continue; const dx=xi-(px[j]+nx[j]*tg[j]+ee[j]), dz=zi-(pz[j]+nz[j]*tg[j]+ez[j]); if(dx*dx+dz*dz>9) continue; const dy=py[i]-py[j]; if(dy>1.6||dy<-1.6) continue;
        const cj=Math.cos(hh[j]), sj=Math.sin(hh[j]), f1=dx*ci+dz*si, f2=dx*cj+dz*sj, af=Math.min(f1<0?-f1:f1,f2<0?-f2:f2); if(af>=LEN+0.5) continue;
        const l1=-dx*si+dz*ci, l2=-dx*sj+dz*cj, al=Math.min(l1<0?-l1:l1,l2<0?-l2:l2), need=WID+GAP-al; if(need<=0) continue; const dl=dx*nx[i]+dz*nz[i];
        want+=(dl>0.02?1:dl<-0.02?-1:i>j?1:-1)*need*0.5*(1-ss(LEN+0.15,LEN+0.5,af)); }
      let v=tg[i]+want; v=v>MAXO?MAXO:v<-MAXO?-MAXO:v; { const r=rs[i]; if(r.pm&&r.l0!=null){ const a=Math.min(0,r.l0-r.lat), b=Math.max(0,r.l1-r.lat); v=v<a?a:v>b?b:v; } } nt[i]=v; }   /* (r.pm: past a fall never onto a man or a bike on the ground: the free dirt beside him, r3d-pile.js) */
    for(let i=0;i<n;i++) tg[i]=nt[i]; }
  for(let i=0;i<n;i++){ const r=rs[i], a=r.ao||0; if(!(dt>0)) continue; const t=act[i]?tg[i]:0, v=a+(t-a)*Math.min(1,dt*(t!==0?24:7)); r.ao=(v<0.004&&v>-0.004)?0:v; r.apx=px[i]+nx[i]*r.ao; r.apz=pz[i]+nz[i]*r.ao; }
}
