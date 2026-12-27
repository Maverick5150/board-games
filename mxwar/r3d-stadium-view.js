/* MOTOCROSS WAR 3D - WHAT STANDS BEHIND THE OPEN SIDE (the stadiums' kinds, r3d-stadium-kinds.js): a fan knows the building by what he sees over the rim and through the open end: the skyline of the city with its lit windows and
   red lamps, the Wasatch range, the hills of the Mission Valley, a bay with its bridge, the rocks and the waterfall of the Anaheim outfield, a lighthouse, a pirate ship, a CN-like tower, palm trees, a brick facade.
   All of it is original art drawn in code into ONE picture (an atlas of strips, night silhouettes with lit windows) and laid on a few cylinder sectors round the bowl's middle: far strips for the city, a near strip for what
   stands close beyond the wall, and a dark ground with lamp posts and car parks; one draw call, a few hundred triangles, nothing per frame. No logos, no real names on anything.
   viewParts(THREE, root, E) with E = {kind, win: {a, b, at, w} | null, ring, cx, cz, segs, util:{canvas}, lo, rimY, floorX, floorZ} -> {mesh, tris} | null */
function rngf(seed){ let t=seed>>>0; return ()=>{ t=(t+0x6D2B79F5)>>>0; let x=Math.imul(t^(t>>>15),t|1); x^=x+Math.imul(x^(x>>>7),x|61); return ((x^(x>>>14))>>>0)/4294967296; }; }
const SIL="#090c16", SIL2="#0e1220", SIL3="#141a2c";
/* a skyline: boxes of many heights, lit windows (warm and cool), the odd crown of light, red lamps on the tall ones */
function skyline(x,x0,y0,w,h,R,o){
  o=o||{}; const n=(o.n||40)*2, hmin=o.hmin||0.12, hmax=o.hmax||0.6, base=y0+h;
  let px=x0; while(px<x0+w){ const bw=w/n*(0.5+R()*1.4), bh=h*(hmin+(hmax-hmin)*Math.pow(R(),o.pow||1.8)), by=base-bh, col=R()<0.4?SIL2:R()<0.5?SIL:SIL3;
    x.fillStyle=col; x.fillRect(px,by,bw,bh+1);
    if(R()<0.28){ x.fillRect(px+bw*0.3,by-bh*0.12,bw*0.4,bh*0.12+1); }
    const cw=4.2, ch=6, nx=Math.floor((bw-3)/(cw+2.4)), ny=Math.floor((bh-5)/(ch+3.2)), lit=0.18+R()*0.5, warm=R()<0.6;
    for(let j=0;j<ny;j++) for(let i=0;i<nx;i++){ if(R()>lit) continue; x.fillStyle=R()<0.12?"#ffffff":warm?(R()<0.6?"#ffd68a":"#ffb867"):(R()<0.5?"#cfe2ff":"#9fc4ff"); x.globalAlpha=0.55+R()*0.45; x.fillRect(px+2+i*(cw+2.4),by+3+j*(ch+3.2),cw,ch); }
    x.globalAlpha=1; if(bh>h*0.46&&R()<0.8){ x.fillStyle="#ff2a2a"; x.fillRect(px+bw/2-2,by-6,4,4); }
    if(bh>h*0.4&&R()<0.35){ x.fillStyle="rgba(255,226,170,0.85)"; x.fillRect(px+bw*0.15,by,bw*0.7,3); }
    px+=bw+R()*2; }
}
function mountains(x,x0,y0,w,h,R,o){
  o=o||{}; const base=y0+h, pts=[]; const N=Math.floor(w/10); let ph=R()*10, ph2=R()*10;
  for(let i=0;i<=N;i++){ const t=i/N, v=0.5*Math.sin(t*(o.f||5)+ph)+0.3*Math.sin(t*(o.f||5)*2.3+ph2)+0.2*Math.sin(t*(o.f||5)*5.1)+(R()-0.5)*(o.jag||0.12); pts.push([x0+t*w,base-h*(o.lo||0.35)-h*(o.amp||0.5)*(0.5+0.5*v)]); }
  { const gg=x.createLinearGradient(0,base-h*(o.lo||0.35)-h*(o.amp||0.5),0,base); gg.addColorStop(0,o.top||"#2a3250"); gg.addColorStop(0.5,o.col||"#10162a"); gg.addColorStop(1,"#07090f"); x.fillStyle=gg; } x.beginPath(); x.moveTo(x0,base); pts.forEach(p=>x.lineTo(p[0],p[1])); x.lineTo(x0+w,base); x.closePath(); x.fill();
  if(o.snow){ x.fillStyle="rgba(170,186,220,0.55)"; x.beginPath(); pts.forEach((p,i)=>{ if(p[1]<base-h*(o.lo||0.35)-h*(o.amp||0.5)*0.8){ x.fillRect(p[0],p[1],6,Math.min(18,(base-p[1])*0.2)); } }); }
  if(o.lights){ for(let i=0;i<o.lights*3;i++){ const px=x0+R()*w, py=base-R()*h*0.28; x.fillStyle=R()<0.7?"#ffd9a0":"#bcd4ff"; x.globalAlpha=0.5+R()*0.5; x.fillRect(px,py,3,3); } x.globalAlpha=1; }
}
/* palms: they stand on the ground (the strip's foot), 12 to 20 m tall above it, a thin curved trunk and a crown of drooping fronds 3 to 5 m long
   (horizon team, review 3: their feet were half way up the strip, 40 m in the air over the city, and they were 20 to 42 m tall; VERDICT-3b's repair, the trunks run down behind the hills,
   wanted the same: no sky under any trunk. Standing on the foot they are in front of the hills, as a palm 330 m out is: they are drawn last, after the air over the far city
   (viewParts: front), so they stand dark against the hazy foot of the hills instead of melting into it; only in the middle of the strip, which does not melt into the sky) */
const FAR_MPP=89/384;   /* (metres per row of the far strip: it is 89 m tall, y -4 to 85 at 330 m out, over 384 rows; as many metres per column) */
function palms(x,x0,y0,w,h,R,n){
  /* (review 3, round 1: "identical straight sticks with soft heads", and against dark hills they were gone. Two kinds now: tall thin fan palms (a small, dense head and a skirt
     of dead leaves under it) and shorter, thicker feather palms (long fronds that rise and droop); each trunk tapers, leans and bends its own way; the fronds are thin tapered
     leaves, not thick strokes; and the lamps of the car parks below light one side of each, a faint warm rim) */
  const base=y0+h, M=1/FAR_MPP, DK="#07090f", RIM="rgba(255,176,112,", lean0=(R()-0.5)*0.06;
  const leaf=(sx,sy,a,l,wd,droop)=>{ const ex=sx+Math.cos(a)*l, ey=sy+Math.sin(a)*l*0.75+droop*l, mx=sx+Math.cos(a)*l*0.55, my=sy+Math.sin(a)*l*0.55-l*0.12, nx=-Math.sin(a)*wd, ny=Math.cos(a)*wd;
    x.beginPath(); x.moveTo(sx,sy); x.quadraticCurveTo(mx+nx,my+ny,ex,ey); x.quadraticCurveTo(mx-nx,my-ny,sx,sy); x.fill(); return [ex,ey]; };
  for(let i=0;i<n;i++){ const fan=R()<0.6, px=x0+w*(0.12+R()*0.76), ht=(fan?18.5+R()*5.5:15+R()*5)*M, lean=(lean0+(R()-0.5)*(fan?0.12:0.22))*ht, bend=(R()-0.5)*ht*0.10, tx=px+lean, ty=base-ht, tw=(fan?0.72:1.05)*M;   /* (from the strip's foot, 4 m under the ground: 12 to 20 m above it) */
    const cxp=px+lean*0.2+bend, cyp=base-ht*0.5, L=[], Rr=[], N=12;
    for(let k=0;k<=N;k++){ const t=k/N, u=1-t, qx=u*u*px+2*u*t*cxp+t*t*tx, qy=u*u*base+2*u*t*cyp+t*t*ty, dx=2*u*(cxp-px)+2*t*(tx-cxp), dy=2*u*(cyp-base)+2*t*(ty-cyp), dl=Math.hypot(dx,dy)||1, hw=tw*0.5*(fan?(t<0.08?1.6-7.5*t:1.0-0.25*t):(1.1-0.2*t));
      L.push([qx-dy/dl*hw,qy+dx/dl*hw]); Rr.push([qx+dy/dl*hw,qy-dx/dl*hw]); }
    x.fillStyle=DK; x.beginPath(); x.moveTo(L[0][0],L[0][1]); for(const q of L) x.lineTo(q[0],q[1]); for(let k=N;k>=0;k--) x.lineTo(Rr[k][0],Rr[k][1]); x.closePath(); x.fill();
    x.strokeStyle=RIM+(0.16+R()*0.10)+")"; x.lineWidth=1.3; x.beginPath(); x.moveTo(Rr[0][0],Rr[0][1]); for(let k=1;k<N;k++) x.lineTo(Rr[k][0],Rr[k][1]); x.stroke();   /* (the rim: the trunk's side toward the lamps) */
    x.fillStyle=DK;
    if(fan){ const sk=(1.6+R()*1.6)*M, sw=(0.75+R()*0.35)*M; x.beginPath(); x.moveTo(tx-sw*0.55,ty); x.quadraticCurveTo(tx-sw*0.7,ty+sk*0.6,tx-sw*0.3,ty+sk); x.lineTo(tx+sw*0.3,ty+sk); x.quadraticCurveTo(tx+sw*0.7,ty+sk*0.6,tx+sw*0.55,ty); x.closePath(); x.fill();   /* (the skirt of dead leaves) */
      const nf=16+Math.floor(R()*7); for(let k=0;k<nf;k++){ const a=-Math.PI*1.08+k*Math.PI*1.16/(nf-1)+(R()-0.5)*0.22, l=(2.5+R()*1.0)*M; leaf(tx,ty,a,l,(0.26+R()*0.1)*M,0.10+0.12*R()); } }
    else { const nf=12+Math.floor(R()*7); for(let k=0;k<nf;k++){ const a=-Math.PI*1.12+k*Math.PI*1.24/(nf-1)+(R()-0.5)*0.25, l=(4.2+R()*2.0)*M, up=Math.sin(a)<-0.6, e=leaf(tx,ty,a,l,(0.30+R()*0.12)*M,up?0.12:0.38+0.2*R());
        if(!up&&R()<0.5){ x.strokeStyle=RIM+"0.12)"; x.lineWidth=1.2; x.beginPath(); x.moveTo(tx,ty+1); x.quadraticCurveTo((tx+e[0])*0.5,(ty+e[1])*0.5-l*0.05+1.5,e[0],e[1]+1); x.stroke(); } } }   /* (a drooping frond's underside catches the lamps) */
  }
}
function trees(x,x0,y0,w,h,R,col){
  x.fillStyle=col||"#070a10"; let px=x0; while(px<x0+w){ const tw=10+R()*28, th=h*(0.35+R()*0.65); x.beginPath(); x.moveTo(px,y0+h); x.lineTo(px+tw/2,y0+h-th); x.lineTo(px+tw,y0+h); x.fill(); px+=tw*0.55; }
}
function hills(x,x0,y0,w,h,R,o){ mountains(x,x0,y0,w,h,R,Object.assign({f:3,amp:0.3,lo:0.3,jag:0.03,lights:90,col:"#0b101c"},o||{})); }
function water(x,x0,y0,w,h,R){ const g=x.createLinearGradient(0,y0,0,y0+h); g.addColorStop(0,"#0c1630"); g.addColorStop(1,"#050810"); x.fillStyle=g; x.fillRect(x0,y0,w,h);
  for(let i=0;i<260;i++){ x.fillStyle=R()<0.6?"rgba(255,200,130,0.5)":"rgba(160,200,255,0.4)"; const px=x0+R()*w, py=y0+R()*h, l=3+R()*18; x.fillRect(px,py,2,l*0.2+1); } }
/* the things that stand close beyond the wall, one picture each (the strip is w x h, the ground line at its foot) */
function special(x,key,x0,y0,w,h,R){
  const base=y0+h, cxm=x0+w/2;
  if(key==="rocks"){   /* the outfield rocks of Anaheim and their waterfall: a dark crag, a pale stream down its face, a blue pool, a ring of lamps */
    x.fillStyle="#12141a"; x.beginPath(); x.moveTo(x0+w*0.18,base); const pts=[[0.20,0.30],[0.26,0.52],[0.33,0.62],[0.40,0.78],[0.47,0.70],[0.53,0.88],[0.60,0.70],[0.67,0.62],[0.74,0.50],[0.80,0.28]];
    pts.forEach(p=>x.lineTo(x0+w*p[0]+R()*8,base-h*p[1])); x.lineTo(x0+w*0.82,base); x.closePath(); x.fill();
    for(let i=0;i<160;i++){ x.fillStyle="rgba("+(R()<0.5?"60,64,76":"6,7,10")+","+(0.25+R()*0.4)+")"; x.fillRect(x0+w*(0.2+R()*0.62),base-h*R()*0.8,5+R()*18,3+R()*8); }
    const g=x.createLinearGradient(0,base-h*0.7,0,base-h*0.08); g.addColorStop(0,"rgba(190,220,255,0.9)"); g.addColorStop(1,"rgba(120,170,255,0.55)"); x.fillStyle=g; x.fillRect(cxm-w*0.03,base-h*0.7,w*0.05,h*0.62); x.fillStyle="rgba(150,190,255,0.5)"; x.fillRect(cxm-w*0.10,base-h*0.08,w*0.2,h*0.06);
    for(let i=0;i<12;i++){ x.fillStyle="#ffcf8a"; x.fillRect(x0+w*(0.2+i*0.055),base-h*0.04,3,3); }
  } else if(key==="bigA"){   /* an A-frame tower of steel, tall and lit, beyond the outfield */
    x.strokeStyle="#0c0e16"; x.lineWidth=9; x.beginPath(); x.moveTo(cxm-w*0.1,base); x.lineTo(cxm,base-h*0.96); x.lineTo(cxm+w*0.1,base); x.stroke(); x.lineWidth=5; x.beginPath(); x.moveTo(cxm-w*0.05,base-h*0.4); x.lineTo(cxm+w*0.05,base-h*0.4); x.stroke();
    x.strokeStyle="rgba(255,236,190,0.9)"; x.lineWidth=2; x.beginPath(); x.moveTo(cxm-w*0.1,base); x.lineTo(cxm,base-h*0.96); x.lineTo(cxm+w*0.1,base); x.stroke(); x.fillStyle="#ff2a2a"; x.fillRect(cxm-2,base-h*0.98,4,4);
  } else if(key==="lighthouse"){   /* a lighthouse and a bridge over the open end */
    x.fillStyle="#0d111c"; x.fillRect(cxm-w*0.012,base-h*0.8,w*0.024,h*0.8); x.fillStyle="#1a2030"; x.fillRect(cxm-w*0.022,base-h*0.86,w*0.044,h*0.08); x.fillStyle="rgba(255,240,200,0.95)"; x.fillRect(cxm-w*0.016,base-h*0.835,w*0.032,h*0.04);
    x.strokeStyle="#0b0e18"; x.lineWidth=4; x.beginPath(); x.moveTo(x0+w*0.1,base-h*0.25); x.lineTo(x0+w*0.9,base-h*0.25); x.stroke(); for(let i=0;i<24;i++){ x.fillStyle="#ffd890"; x.fillRect(x0+w*(0.1+i*0.033),base-h*0.29,2,2); }
  } else if(key==="ship"){   /* a pirate ship: a hull, two masts, three square sails lit from below */
    x.fillStyle="#0b0d14"; x.beginPath(); x.moveTo(cxm-w*0.14,base-h*0.3); x.lineTo(cxm+w*0.14,base-h*0.3); x.lineTo(cxm+w*0.09,base); x.lineTo(cxm-w*0.11,base); x.closePath(); x.fill();
    for(const m of [-0.05,0.05]){ x.fillRect(cxm+w*m-2,base-h*0.95,4,h*0.65); for(let k=0;k<3;k++){ x.fillStyle="rgba(232,224,200,0.42)"; x.fillRect(cxm+w*m-w*0.045,base-h*(0.9-k*0.22),w*0.09,h*0.17); x.fillStyle="#0b0d14"; } }
  } else if(key==="cn"){   /* a slender concrete tower with a pod, lit, over a hotel's window wall */
    x.fillStyle="#0c101a"; x.fillRect(cxm-3,base-h*0.98,6,h*0.98); x.beginPath(); x.ellipse(cxm,base-h*0.66,w*0.016,h*0.05,0,0,6.3); x.fill(); x.fillStyle="rgba(255,230,170,0.9)"; x.fillRect(cxm-w*0.016,base-h*0.675,w*0.032,3); x.fillStyle="#ff2a2a"; x.fillRect(cxm-1,base-h*0.99,2,3);
  } else if(key==="needle"){   /* a needle with a saucer */
    x.fillStyle="#0c101a"; x.fillRect(cxm-2,base-h*0.8,4,h*0.8); x.beginPath(); x.ellipse(cxm,base-h*0.72,w*0.03,h*0.035,0,0,6.3); x.fill(); x.fillStyle="rgba(255,230,170,0.8)"; x.fillRect(cxm-w*0.026,base-h*0.725,w*0.052,2); x.fillRect(cxm-1,base-h*0.84,2,h*0.1);
  } else if(key==="brick"){   /* a long brick wall with tall arched windows, warmly lit, a clock tower */
    x.fillStyle="#2a1812"; x.fillRect(x0+w*0.05,base-h*0.55,w*0.9,h*0.55); x.fillStyle="#1c100c"; x.fillRect(x0+w*0.05,base-h*0.58,w*0.9,h*0.04);
    for(let i=0;i<30;i++){ const px=x0+w*(0.07+i*0.03); x.fillStyle=R()<0.7?"rgba(255,196,120,0.85)":"rgba(150,110,70,0.6)"; x.fillRect(px,base-h*0.46,w*0.016,h*0.3); x.beginPath(); x.arc(px+w*0.008,base-h*0.46,w*0.008,Math.PI,0); x.fill(); }
    x.fillStyle="#2a1812"; x.fillRect(x0+w*0.78,base-h*0.95,w*0.07,h*0.4); x.fillStyle="rgba(255,230,170,0.9)"; x.beginPath(); x.arc(x0+w*0.815,base-h*0.8,w*0.012,0,6.3); x.fill();
  } else if(key==="window"){ /* nothing: the wall of glass is a real mesh in the bowl (the mullions) */ }
}
const LAYERS={
  city:   {far:(x,r,R)=>skyline(x,r.x,r.y,r.w,r.h,R,{n:46,hmax:0.55})},
  sd:     {far:(x,r,R)=>{ skyline(x,r.x,r.y,r.w,r.h,R,{n:58,hmax:0.8}); }},
  seattle:{far:(x,r,R)=>{ skyline(x,r.x,r.y,r.w,r.h,R,{n:50,hmax:0.6}); }, near:"needle"},
  nyc:    {far:(x,r,R)=>skyline(x,r.x,r.y,r.w,r.h,R,{n:80,hmax:0.95,pow:1.3})},
  pgh:    {far:(x,r,R)=>{ mountains(x,r.x,r.y,r.w,r.h,R,{f:3,amp:0.35,lo:0.2,jag:0.04,col:"#0a0f1a",lights:60}); skyline(x,r.x+r.w*0.2,r.y,r.w*0.6,r.h,R,{n:30,hmax:0.8}); }},
  nash:   {far:(x,r,R)=>skyline(x,r.x,r.y,r.w,r.h,R,{n:40,hmax:0.7})},
  miami:  {far:(x,r,R)=>{ skyline(x,r.x,r.y,r.w,r.h,R,{n:44,hmax:0.6}); }, front:(x,r,R)=>palms(x,r.x,r.y,r.w,r.h,R,22)},
  palms:  {far:(x,r,R)=>{ hills(x,r.x,r.y,r.w,r.h,R); skyline(x,r.x+r.w*0.55,r.y,r.w*0.3,r.h*0.8,R,{n:12,hmax:0.45}); }, front:(x,r,R)=>palms(x,r.x,r.y,r.w,r.h,R,26)},
  bay:    {far:(x,r,R)=>{ hills(x,r.x,r.y,r.w,r.h,R,{lo:0.22}); skyline(x,r.x,r.y,r.w*0.4,r.h,R,{n:26,hmax:0.8}); water(x,r.x,r.y+r.h*0.78,r.w,r.h*0.22,R); }},
  hills:  {far:(x,r,R)=>hills(x,r.x,r.y,r.w,r.h,R)},
  mesa:   {far:(x,r,R)=>{ hills(x,r.x,r.y,r.w,r.h,R,{lo:0.34,amp:0.4}); skyline(x,r.x+r.w*0.7,r.y,r.w*0.25,r.h,R,{n:10,hmax:0.4}); }},
  sgmtn:  {far:(x,r,R)=>{ mountains(x,r.x,r.y,r.w,r.h,R,{f:6,amp:0.8,lo:0.2,jag:0.16,col:"#0b1020",lights:40}); trees(x,r.x,r.y+r.h*0.7,r.w,r.h*0.3,R); }},
  wasatch:{far:(x,r,R)=>{ mountains(x,r.x,r.y,r.w,r.h,R,{f:5,amp:0.95,lo:0.25,jag:0.2,col:"#0e1426",snow:1,lights:50}); skyline(x,r.x+r.w*0.3,r.y,r.w*0.4,r.h*0.5,R,{n:26,hmax:0.8}); }},
  desertmtn:{far:(x,r,R)=>{ mountains(x,r.x,r.y,r.w,r.h,R,{f:4,amp:0.6,lo:0.22,jag:0.14,col:"#14141c",lights:30}); }},
  rockies:{far:(x,r,R)=>{ mountains(x,r.x,r.y,r.w,r.h,R,{f:5,amp:1.0,lo:0.2,jag:0.2,col:"#0c1222",snow:1,lights:30}); skyline(x,r.x+r.w*0.4,r.y,r.w*0.2,r.h*0.4,R,{n:14,hmax:0.8}); }},
  butte:  {far:(x,r,R)=>{ mountains(x,r.x,r.y,r.w,r.h,R,{f:2.5,amp:0.5,lo:0.3,jag:0.06,col:"#150f14"}); skyline(x,r.x+r.w*0.6,r.y,r.w*0.3,r.h*0.7,R,{n:16,hmax:0.5}); }},
  lake:   {far:(x,r,R)=>{ skyline(x,r.x,r.y,r.w*0.45,r.h,R,{n:20,hmax:0.8}); water(x,r.x,r.y+r.h*0.72,r.w,r.h*0.28,R); }},
  woods:  {far:(x,r,R)=>{ trees(x,r.x,r.y,r.w,r.h,R); trees(x,r.x,r.y+r.h*0.4,r.w,r.h*0.6,R,"#0a0e16"); }},
  brick:  {far:(x,r,R)=>skyline(x,r.x,r.y,r.w,r.h,R,{n:40,hmax:0.6}), near:"brick"},
  rocks:  {far:(x,r,R)=>{ hills(x,r.x,r.y,r.w,r.h,R); }, front:(x,r,R)=>palms(x,r.x,r.y,r.w,r.h,R,18), near:"rocks"},
  bigA:   {far:(x,r,R)=>{ hills(x,r.x,r.y,r.w,r.h,R); }, front:(x,r,R)=>palms(x,r.x,r.y,r.w,r.h,R,18), near:"bigA"},
  lighthouse:{far:(x,r,R)=>trees(x,r.x,r.y+r.h*0.5,r.w,r.h*0.5,R), near:"lighthouse"},
  ship:   {far:(x,r,R)=>{ skyline(x,r.x,r.y,r.w,r.h,R,{n:30,hmax:0.5}); }, front:(x,r,R)=>palms(x,r.x,r.y,r.w,r.h,R,15), near:"ship"},
  cn:     {far:(x,r,R)=>skyline(x,r.x,r.y,r.w,r.h,R,{n:60,hmax:0.8}), near:"cn"},
  window: {far:(x,r,R)=>skyline(x,r.x,r.y,r.w,r.h,R,{n:50,hmax:0.7})}
};
/* both ends of a strip of the atlas run out into nothing */
function melt(x,W,y,h){ x.save(); x.globalCompositeOperation="destination-out"; const e=Math.round(W*0.17); for(const m of [0,1]){ const g=m?x.createLinearGradient(W,0,W-e,0):x.createLinearGradient(0,0,e,0); for(let i=0;i<=6;i++){ const t=i/6, s=t*t*(3-2*t); g.addColorStop(t,"rgba(0,0,0,"+(1-s).toFixed(3)+")"); } x.fillStyle=g; x.fillRect(m?W-e:0,y,e,h); } x.restore(); }
export function viewParts(THREE,root,E){
  const k=E.kind, win=E.win, lay=LAYERS[k.view]; if(!win||k.keep||!lay) return null;
  const U=E.util, R=rngf(7000+(k.id.charCodeAt(0)|0)*13), W=2048, Hh=1024, c=U.canvas(W,Hh), x=c.getContext("2d");
  /* the atlas: rows 0-239 the far strip, 240-399 the near strip, 400-511 the ground */
  const far={x:0,y:4,w:W,h:384}, near={x:0,y:392,w:W,h:448};
  x.clearRect(0,0,W,Hh);
  { const g=x.createLinearGradient(0,far.y,0,far.y+far.h); g.addColorStop(0,"rgba(255,160,90,0)"); g.addColorStop(1,"rgba(255,164,104,"+(k.view==="none"?0:0.24)+")"); x.fillStyle=g; x.fillRect(0,far.y,W,far.h); }   /* (the glow of a city over its roofs) */
  lay.far(x,far,R);
  /* (the strip is only a quarter of the way round: its glow and its hills stopped in a hard upright line in the evening sky; both ends melt into the sky now) */
  melt(x,W,far.y-4,far.h+4);
  /* (package 11, review 5: a city far beyond is hazy: the air between lies over its towers, thicker low down, so they read as far away and not as cut-outs) */
  { x.globalCompositeOperation="source-atop"; const g=x.createLinearGradient(0,far.y,0,far.y+far.h); g.addColorStop(0,"rgba(44,54,78,0.16)"); g.addColorStop(0.7,"rgba(58,68,92,0.30)"); g.addColorStop(1,"rgba(74,82,104,0.44)"); x.fillStyle=g; x.fillRect(0,far.y,W,far.h); x.globalCompositeOperation="source-over"; }
  if(lay.front) lay.front(x,far,R);   /* (horizon team: what stands nearer than the far city, the palms, over its air) */
  /* (package 11, review 3: the night over the city, a band of the atlas (rows 846-890) for a dark backing behind the far strip: through the upper glass the open end showed the sky dome's
     bright blue, a flat royal-blue slab on PC; now a night sky, darkest high up, with the warm grey of the city's light low over its roofs) */
  { const g=x.createLinearGradient(0,846,0,890); g.addColorStop(0,"rgba(7,9,14,0.96)"); g.addColorStop(0.65,"rgba(14,15,22,0.93)"); g.addColorStop(1,"rgba(38,33,38,0.86)"); x.fillStyle=g; x.fillRect(0,844,W,48); melt(x,W,842,52); }
  if(lay.near) special(x,lay.near,near.x,near.y,near.w,near.h,R);
  /* the ground beyond the wall: dark paving and grass with lamp posts and the white and red of the traffic; it tiles */
  { const g0=896; x.fillStyle="#0a0c10"; x.fillRect(0,g0,W,128); for(let i=0;i<1400;i++){ x.fillStyle="rgba("+(R()<0.5?"26,30,26":"20,22,30")+","+(0.3+R()*0.5)+")"; x.fillRect(R()*W,g0+R()*128,4+R()*24,2+R()*6); }
    for(let i=0;i<150;i++){ const px=R()*W, py=g0+R()*128; x.fillStyle=R()<0.55?"rgba(255,214,150,0.95)":R()<0.5?"rgba(255,70,60,0.8)":"rgba(240,244,255,0.8)"; x.fillRect(px,py,4,4); } }
  const T=new THREE.CanvasTexture(c); T.colorSpace=THREE.SRGBColorSpace; T.wrapS=T.wrapT=THREE.ClampToEdgeWrapping; T.anisotropy=4; T.generateMipmaps=true; T.needsUpdate=true;
  const ring=E.ring, n=ring.n||ring.pts.length, wi=Math.floor((win.at%1+1)%1*n)%n, p=ring.pts[wi], th0=Math.atan2(p.z-E.cz,p.x-E.cx);
  const P=[],UV=[],I=[]; let vi=0;
  const strip=(rad,y0,y1,span,uv,seg,off)=>{ const base=vi; for(let i=0;i<=seg;i++){ const t=i/seg, th=th0+(off||0)-span+2*span*t, X=E.cx+Math.cos(th)*rad, Z=E.cz+Math.sin(th)*rad;
      P.push(X,y0,Z,X,y1,Z); UV.push(uv[0]+(uv[2]-uv[0])*t,uv[1],uv[0]+(uv[2]-uv[0])*t,uv[3]); vi+=2; }
    for(let i=0;i<seg;i++){ const a=base+i*2; I.push(a,a+2,a+1,a+1,a+2,a+3); } };
  const ex=Math.max(E.floorX,E.floorZ);   /* about how far the wall stands from the middle: the far strips lie beyond the stands' back, the near one just past the wall */
  /* far: the city, 330 m out, half a turn wide, 150 m tall; near: what stands close behind the wall */
  if(k.view!=="none") strip(345,20,330,1.15,[0.0,1-888/Hh,1.0,1-848/Hh],16);   /* (the night behind the city: drawn first, the city over it) */
  strip(330,-4,85,0.72,[0.0,1-(far.y+far.h)/Hh,1.0,1-far.y/Hh],20);
  if(lay.near) strip(ex+38,-0.3,17.5,0.40,[0.0,1-(near.y+near.h)/Hh,1.0,1-near.y/Hh],8,0.30);
  /* the ground: a sector from the wall out to the city, y just under the floor */
  { const base=vi, seg=14, r0=ex*0.55, r1=335; for(let i=0;i<=seg;i++){ const t=i/seg, th=th0-0.72+2*0.72*t; for(const rr of [r0,r1]){ const X=E.cx+Math.cos(th)*rr, Z=E.cz+Math.sin(th)*rr; P.push(X,-0.5,Z); UV.push(t*4%1*0.0+t*3.0,(rr===r0?1-900/Hh:1-1020/Hh)); vi++; } }
    for(let i=0;i<seg;i++){ const a=base+i*2; I.push(a,a+1,a+2,a+2,a+1,a+3); } }
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(UV,2)); g.setIndex(I); if(k.view!=="none") g.userData.night=16*6;   /* (how many of its corners are the night band: an evening sky leaves it out, r3d-sky.js) */
  const m=new THREE.MeshBasicMaterial({map:T,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false}); m.userData.keepMaps=true; T.wrapS=THREE.RepeatWrapping;
  const mesh=new THREE.Mesh(g,m); mesh.name="mx-view"; mesh.frustumCulled=false; mesh.renderOrder=-5; root.add(mesh);
  return {mesh:mesh,tris:I.length/3};
}

/* the wall of glass at an open end of a closed building (Lucas Oil, Ford Field, U.S. Bank, the Arlington stadium): dark panes with a faint blue, steel mullions, long streaks of the lamps; transparent, drawn over the city behind it */
export function glassTex(THREE,U){
  /* (package 11, review 3: dark glass, the night and the city seen through it a little darker; a few faint reflections of the bowl's lights that fade at the top and the bottom.
     With a pale blue tint and twenty-four bright streaks every 16 m the end wall was a grey curtain brighter than the stands, and a royal-blue slab on PC) */
  const c=U.canvas(256,256), x=c.getContext("2d"), R=rngf(99); x.clearRect(0,0,256,256); x.fillStyle=U.hi?"rgba(13,16,22,0.5)":"rgba(12,17,28,0.40)"; x.fillRect(0,0,256,256);   /* (PC: the night behind is a deep blue there, so the glass is a little denser and neutral) */
  for(let i=0;i<9;i++){ const w=1+R()*7, x0=R()*256, a0=0.012+R()*0.03, g=x.createLinearGradient(0,0,0,256), cc=R()<0.5?"255,232,196":"176,198,240"; g.addColorStop(0,"rgba("+cc+",0)"); g.addColorStop(0.25+R()*0.3,"rgba("+cc+","+a0+")"); g.addColorStop(1,"rgba("+cc+",0)"); x.fillStyle=g; x.fillRect(x0,0,w,256); }
  x.fillStyle="rgba(8,10,16,0.95)"; for(let i=0;i<=256;i+=64){ x.fillRect(i-3,0,6,256); } for(let j=0;j<=256;j+=128){ x.fillRect(0,j-2,256,4); }
  /* (review 5: the frames catch the hall's light: a lit edge down one side of every mullion and along the top of every transom; with a dim line only, the end was a black slab) */
  x.fillStyle="rgba(150,162,186,0.55)"; for(let i=0;i<=256;i+=64){ x.fillRect(i-4.5,0,1.5,256); } x.fillStyle="rgba(150,162,186,0.22)"; for(let i=0;i<=256;i+=64){ x.fillRect(i+3,0,1,256); }
  x.fillStyle="rgba(150,162,186,0.40)"; for(let j=0;j<=256;j+=128){ x.fillRect(0,j-3,256,1); }
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=4; t.needsUpdate=true; return t;
}
