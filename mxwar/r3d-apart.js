/* MOTOCROSS WAR 3D - NOBODY RIDES THROUGH ANOTHER (the audit of the start, 2026-12-27: "in the first turn riders and bikes stand inside each other").
   The model puts riders on lines and gaps; where two of them meet inside one bike's footprint (0.45 m across, 1.9 m long) the PICTURE moves each a little sideways until the bikes are about 0.6 m apart
   (a hand's breadth between the bars: elbows can touch, bodies never pass through each other), smoothly, and lets it go again as they part. What is drawn changes, never the race: no place, no time, no line of the model.
   apartPrepare(rs, T, dt) once a frame before the riders are posed: works out every rider's sideways offset from where ALL of them will be drawn this frame (not from last frame's pictures: a slow device draws 3 a second
   and a bike moves 3 m between two of them); each rider's r.ao is then added to his drawn place along his lane's side (race3d.js rider()). Only for the first moments (the race clock under TAIL seconds), never for a rider
   who is down or gone, and not between two of whom one flies over the other. ES module, pure, nothing allocated in a frame (the arrays grow once with the field).  */
const LEN=1.9, WID=0.45, GAP=0.32, MAXO=1.2, TAIL=2.5, IT=8, AV=2.5;   /* (TAIL, N1: it was 16 s; from the moment they are under way r3d-solid.js keeps them apart, along the track too: this rule knows only sideways, in a tight first turn it pushed a man out of one bike into the next) */
/* (the gate team, 2026-12-27: since the launch is quick the field reaches the first turn shoulder to shoulder, and two things showed, measured in the bikes' own frame: two bikes level with each other stood 0.77 m apart, the bars are 0.80 m
   wide, so the bar ends were inside each other; and one who changed lanes behind another (1.3 to 1.7 m behind, the front wheel beside the other's back wheel) went through his back wheel, because the push turned round as the two
   lanes crossed. Now how far apart across two bikes must be depends on how far apart along they are, as the bikes are built (FOOT: bars level 0.86 m: the bars are 0.80 m wide and where the start narrows the offset runs 2-4 cm behind, the bars beside the other's seat 0.72 m, wheel beside wheel 0.55 m), and two who
   meet keep the sides they met on until they are clear along (SD: one side for each pair; it lets go once they are more than LEN + 0.5 m apart along or a metre more apart across than they need)) */
const FOOT=af=>af<0.5?0.86:af<1.2?0.86-0.14*(af-0.5)/0.7:af<LEN?0.72-0.17*(af-1.2)/(LEN-1.2):0.55;
let px=new Float32Array(48), pz=px.slice(), py=px.slice(), nx=px.slice(), nz=px.slice(), hh=px.slice(), tg=px.slice(), nt=px.slice(), ee=px.slice(), ez=px.slice(), act=new Uint8Array(48), SD=new Int8Array(48*48), CAP=48;
const ss=(a,b,x)=>{ const k=x<=a?0:x>=b?1:(x-a)/(b-a); return k*k*(3-2*k); };
export const AP={tg:null,act:null};   /* (the test bench: this frame's targets and who counts) */
export function apartPrepare(rs,T,dt){
  const n=rs.length; if(n>px.length){ const m=n+16; px=new Float32Array(m); pz=px.slice(); py=px.slice(); nx=px.slice(); nz=px.slice(); hh=px.slice(); tg=px.slice(); nt=px.slice(); ee=px.slice(); ez=px.slice(); act=new Uint8Array(m); SD=new Int8Array(m*m); CAP=m; }
  AP.tg=tg; AP.act=act;
  if(T>=TAIL&&dt>0){ for(let i=0;i<n;i++){ const r=rs[i], a=r.aoD||0; if(a){ r.lat+=a; if(r.latP!=null) r.latP+=a; r.vl=(r.vl||0)+(r.aoV||0); r.aoD=0; r.aoV=0; } r.ao=0; r.aov=0; } return; }   /* (what is left of it becomes his real place across the track: not a centimetre moves in the picture) */
  const on=T>0&&T<TAIL&&dt>0;
  for(let i=0;i<n;i++){ const r=rs[i], f=r.fr; if(!f||r.gone||r.crash||r.fx||!on){ act[i]=0; tg[i]=0; continue; } act[i]=1; const th=f.th, s=Math.sin(th), c=Math.cos(th); nx[i]=-s; nz[i]=c; px[i]=f.x-s*r.lat+(r.seam?r.seam.x:0); pz[i]=f.z+c*r.lat+(r.seam?r.seam.z:0); hh[i]=th+(r.psi||0)+(r.seam?r.seam.h:0);   /* (what the cameras call his heading: without the back end's slide) */ py[i]=r.pos?r.pos.y:0; tg[i]=0; { let qx=0, qz=0; if(r.apx!==undefined&&r.pos){ qx=r.pos.x-r.apx; qz=r.pos.z-r.apz; const m=qx*qx+qz*qz; if(m>1){ const k=1/Math.sqrt(m); qx*=k; qz*=k; } } ee[i]=qx; ez[i]=qz; } }   /* (ee, ez: what the lean, the stance and the wheelbase add to his drawn place, as it was last frame) */
  /* the sides two riders met on, let go when they are clear (along, or a metre across beyond what they need), or not both counted */
  for(let i=0;i<n;i++) for(let j=i+1;j<n;j++){ const q=i*CAP+j; if(!SD[q]) continue; if(!act[i]||!act[j]){ SD[q]=0; continue; } const dx=px[i]-px[j]+ee[i]-ee[j], dz=pz[i]-pz[j]+ez[i]-ez[j], ci=Math.cos(hh[i]), si=Math.sin(hh[i]), f=dx*ci+dz*si, l=-dx*si+dz*ci;
    if((f<0?-f:f)>=LEN+0.5||(l<0?-l:l)>FOOT(f<0?-f:f)+1.0) SD[q]=0; }
  if(on) for(let it=0;it<IT;it++){
    for(let i=0;i<n;i++){ if(!act[i]){ nt[i]=0; continue; } let want=0; const xi=px[i]+nx[i]*tg[i]+ee[i], zi=pz[i]+nz[i]*tg[i]+ez[i], ci=Math.cos(hh[i]), si=Math.sin(hh[i]);
      for(let j=0;j<n;j++){ if(j===i||!act[j]) continue; const dx=xi-(px[j]+nx[j]*tg[j]+ee[j]), dz=zi-(pz[j]+nz[j]*tg[j]+ez[j]); if(dx*dx+dz*dz>9) continue; const dy=py[i]-py[j]; if(dy>1.6||dy<-1.6) continue;
        const cj=Math.cos(hh[j]), sj=Math.sin(hh[j]), f1=dx*ci+dz*si, f2=dx*cj+dz*sj, af=Math.min(f1<0?-f1:f1,f2<0?-f2:f2); if(af>=LEN+0.5) continue;
        const l1=-dx*si+dz*ci, l2=-dx*sj+dz*cj, a1=l1<0?-l1:l1, a2=l2<0?-l2:l2, q=i<j?i*CAP+j:j*CAP+i, m=SD[q]; let sg=m?(i<j?m:-m):0;
        const need=FOOT(af)-(sg?sg*(a1<a2?l1:l2):Math.min(a1,a2)); if(need<=0) continue;   /* (on their sides: how far i is out on his side; crossed over, that is less than nothing) */
        if(!sg){ const dl=dx*nx[i]+dz*nz[i]; sg=dl>0.02?1:dl<-0.02?-1:i>j?1:-1; SD[q]=i<j?sg:-sg; }
        want+=sg*need*0.5*(1-ss(LEN+0.15,LEN+0.5,af)); }
      let v=tg[i]+want; v=v>MAXO?MAXO:v<-MAXO?-MAXO:v; { const r=rs[i]; if(r.pm&&r.l0!=null){ const a=Math.min(0,r.l0-r.lat), b=Math.max(0,r.l1-r.lat); v=v<a?a:v>b?b:v; } } nt[i]=v; }   /* (r.pm: past a fall never onto a man or a bike on the ground: the free dirt beside him, r3d-pile.js) */
    for(let i=0;i<n;i++) tg[i]=nt[i]; }
  /* (the gate team, 2026-12-27: with the whole field shoulder to shoulder off the gate the offset jumped sideways by up to a metre in one frame, 17 to 30 m/s, when a third man turned a pair's sides round: it now moves at most AV m/s
     sideways, a rider's own quick swerve, never a jump, and the bike points the way it swerves) */
  for(let i=0;i<n;i++){ const r=rs[i], a=r.ao||0; if(!(dt>0)) continue; const t=act[i]?tg[i]:0, m=AV*dt; let v=a+(t-a)*Math.min(1,dt*(t!==0?24:7)); if(v>a+m) v=a+m; else if(v<a-m) v=a-m; r.ao=(v<0.004&&v>-0.004)?0:v; r.aov=(r.ao-a)/dt; r.apx=px[i]+nx[i]*r.ao; r.apz=pz[i]+nz[i]*r.ao; }   /* (r.aov: how fast he swerves, m/s: race3d.js turns the bike that way) */
}
