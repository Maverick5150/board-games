/* MOTOCROSS WAR 3D - THE THINGS' PAINT (r3d-out-things.js). Two jobs:
   paintThings(x): r3d-out-fence.js sheetTex calls it once for the old rects of its sheet (WALL, PLANK, ROOF, CLOTH; kept as they were).
   paintSheet(x): the things' OWN sheet (512 x 512 design units; r3d-out-things.js makes it a texture, 512 px on the TV): the sides, the ends and the glass of the cars, pickups, vans, motorhomes,
   trailers and race trucks, a portable toilet, a food trailer, and rows that repeat along u for walls (lap siding, barn boards, ribbed steel), roofs (ribbed tin, shingles) and canvas.
   Everything in grey where the vertex colour is the paint: the white of a picture is the paint, its own colours are the glass, the rubber, the lamps and the dirt. No imports, nothing random but a seeded counter.
   The plain white block (480-512 x 193-226) holds the spot r3d-out-fence.js's Soup uses for a plain face (u 0.95, v 0.58), so box(), post() and beam() draw plain on this sheet too. */
export const WALL=[180,326,310,374], PLANK=[180,376,310,382], ROOF=[314,326,380,374], CLOTH=[384,326,448,374];
/* [x0, y0, x1, y1] in design units; a side also its length and height in metres (its middle is u = 0, the ground h = 0); an end also the heights it spans */
export const PIC={
  car:[0,0,148,64,4.6,2.0], pickup:[150,0,322,64,5.375,2.0], van:[324,0,494,64,5.3,2.0], glass:[497,1,511,63],
  home:[0,64,172,128,9.8,3.65], box:[174,64,302,128,5.5,2.75], food:[304,64,432,128,5.5,2.75], loo:[435,65,457,127], looS:[461,65,483,127], dark:[487,68,509,88], cool:[487,92,509,108], tyreS:[487,112,509,126],
  semi:[0,128,256,192,16,4.0], cab:[258,128,354,192,6.0,4.0], dec:[356,128,512,192],
  carR:[1,193,55,239,0.05,1.0], carF:[59,193,113,239,0.05,0.88], vanR:[117,193,169,255,0.05,1.92], foot:[173,194,225,254], homeR:[229,193,275,255,0.05,3.0], cabF:[279,193,339,255,0.05,1.92], semiR:[343,193,403,255,0.05,4.0],
  tread:[407,193,437,223], seat:[441,193,478,223], plain:[480,193,512,226], awn:[407,229,512,255],
  siding:[0,256,512,304], barn:[0,304,512,360], steel:[0,360,512,408], tin:[0,408,512,440], shingle:[0,440,512,472], cloth:[0,472,512,512]
};
/* the outlines of the vehicles (metres from the middle, front = +, metres up), back to front over the top; the sides of PIC are drawn to these */
export const PROF={
  car:[[-2.28,0.34],[-2.3,0.88],[-1.96,1.0],[-1.12,1.43],[0.3,1.44],[1.02,1.02],[2.12,0.88],[2.3,0.7],[2.3,0.34]],
  pickup:[[-2.66,0.46],[-2.68,1.08],[-0.42,1.08],[-0.36,1.74],[0.48,1.76],[1.18,1.16],[2.45,1.03],[2.66,0.78],[2.66,0.46]],
  van:[[-2.6,0.38],[-2.65,1.92],[-2.42,2.0],[1.2,2.0],[1.95,1.22],[2.45,1.02],[2.65,0.72],[2.64,0.38]],
  home:[[-4.85,0.55],[-4.9,3.0],[-4.7,3.12],[3.95,3.12],[4.62,2.72],[4.35,2.38],[3.95,2.25],[4.55,1.42],[4.85,1.24],[4.88,0.55]],
  box:[[-2.72,0.36],[-2.74,2.55],[2.1,2.6],[2.72,2.25],[2.74,0.36]],
  food:[[-2.72,0.36],[-2.74,2.55],[2.1,2.6],[2.72,2.25],[2.74,0.36]],
  cab:[[-2.9,0.9],[-2.92,3.7],[-0.6,3.78],[-0.4,3.2],[0.15,3.05],[0.5,2.0],[2.75,1.92],[2.95,1.55],[2.98,0.62]]
};
export function paintThings(x){ let s=4242; const R=()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; }, g=(v,a)=>"rgba("+(v|0)+","+(v*0.97|0)+","+(v*0.9|0)+","+(a==null?1:a)+")";
  /* the wall: 130 x 48 units = 8 m x 3.5 m, boards of 19 cm (2.6 units) lapped one over the next */
  { const X=WALL[0], Y=WALL[1], W=130, H=48, n=18, ph=H/n; for(let i=0;i<n;i++){ const y=Y+i*ph, t=190+R()*50; x.fillStyle=g(t); x.fillRect(X,y,W,ph); x.fillStyle=g(t*0.7,0.7); x.fillRect(X,y+ph-0.7,W,0.7); x.fillStyle=g(255,0.4); x.fillRect(X,y,W,0.5);
      for(let k=0;k<3;k++){ x.fillStyle=g(t*(0.7+R()*0.2),0.55); x.fillRect(X+R()*W,y+0.3,6+R()*26,ph-1.2); } if(R()<0.4){ x.fillStyle=g(90,0.7); x.fillRect(X+R()*W,y+ph*0.35,1.2,1.2); } }   /* (knots, a board that weathered another way) */
    for(let k=0;k<16;k++){ const a=X+R()*W; x.fillStyle=g(120,0.14); x.fillRect(a,Y,1+R()*2.5,H); }   /* (rain streaks) */
    const fr=(a,b,w,h)=>{ a+=X; b+=Y; x.fillStyle=g(150); x.fillRect(a-1.5,b-1.5,w+3,h+3); x.fillStyle="#1a222a"; x.fillRect(a,b,w,h); const gr=x.createLinearGradient(a,b,a+w,b+h); gr.addColorStop(0,"rgba(175,205,235,.8)"); gr.addColorStop(0.5,"rgba(130,160,190,.32)"); gr.addColorStop(1,"rgba(0,0,0,0)"); x.fillStyle=gr; x.fillRect(a,b,w,h); x.fillStyle=g(150); x.fillRect(a+w/2-0.4,b,0.8,h); x.fillRect(a,b+h*0.5,w,0.7); x.fillStyle=g(60,0.5); x.fillRect(a-1.5,b+h+1.5,w+3,1.6); };
    fr(18,13,20,18); fr(92,13,20,18); fr(52,4,5,5);
    { const a=X+58, b=Y+12, w=14, h=34; x.fillStyle=g(130); x.fillRect(a-1.6,b-1.6,w+3.2,h+1.6); x.fillStyle=g(205); x.fillRect(a,b,w,h); x.fillStyle=g(150); x.fillRect(a+2,b+2,w-4,h*0.42); x.fillRect(a+2,b+h*0.52,w-4,h*0.4); x.fillStyle="#2a2018"; x.fillRect(a+w-3,b+h*0.5,1.4,1.4); }
    const gd=x.createLinearGradient(0,Y+H-8,0,Y+H); gd.addColorStop(0,"rgba(70,54,38,0)"); gd.addColorStop(0.5,"rgba(70,54,38,.55)"); gd.addColorStop(1,"rgba(40,30,22,.92)"); x.fillStyle=gd; x.fillRect(X,Y+H-8,W,8);   /* (50 cm of dirt at the foot) */
    const ge=x.createLinearGradient(0,Y,0,Y+4.4); ge.addColorStop(0,"rgba(20,16,12,.72)"); ge.addColorStop(1,"rgba(20,16,12,0)"); x.fillStyle=ge; x.fillRect(X,Y,W,4.4); }   /* (the shadow under the eaves) */
  /* the plain strip for gables and barns */
  { const X=PLANK[0], Y=PLANK[1], W=130; for(let i=0;i<3;i++){ const t=190+R()*50; x.fillStyle=g(t); x.fillRect(X,Y+i*2.67,W,2.67); x.fillStyle=g(t*0.62,0.8); x.fillRect(X,Y+i*2.67+1.9,W,0.8); } }
  /* the roof: 66 x 48: a rib every 25 cm (about 1.7 units across), a dark cap at the ridge, rust and dirt */
  { const X=ROOF[0], Y=ROOF[1], W=66, H=48; for(let i=0;i<40;i++){ const a=X+i*W/40, t=150+R()*70; x.fillStyle=g(t); x.fillRect(a,Y,W/40,H); x.fillStyle=g(255,0.55); x.fillRect(a,Y,0.45,H); x.fillStyle=g(40,0.5); x.fillRect(a+W/40-0.5,Y,0.5,H); }
    for(let k=0;k<14;k++){ x.fillStyle="rgba(110,70,40,"+(0.08+R()*0.14)+")"; x.fillRect(X+R()*W,Y+R()*H*0.8,1+R()*3,6+R()*28); } x.fillStyle="rgba(30,26,22,.6)"; x.fillRect(X,Y,W,2.2); const gl=x.createLinearGradient(0,Y+H-9,0,Y+H); gl.addColorStop(0,"rgba(20,16,12,0)"); gl.addColorStop(1,"rgba(20,16,12,.55)"); x.fillStyle=gl; x.fillRect(X,Y+H-9,W,9); }   /* (the cap is at the ridge = the top of the rect, the drip edge at the eave) */
  /* the canvas: a seam every metre (21 units), mildew and a crease */
  { const X=CLOTH[0], Y=CLOTH[1], W=64, H=48; x.fillStyle=g(222); x.fillRect(X,Y,W,H); for(let i=0;i<260;i++){ x.fillStyle=g(150+R()*100,0.12); x.fillRect(X+R()*W,Y+R()*H,2+R()*7,0.6+R()*1.4); }
    for(let a=0;a<W;a+=21.3){ x.fillStyle=g(120,0.75); x.fillRect(X+a,Y,0.7,H); x.fillStyle=g(255,0.5); x.fillRect(X+a+0.7,Y,0.5,H); }
    for(let k=0;k<5;k++){ x.fillStyle=g(105,0.13); x.beginPath(); x.ellipse(X+R()*W,Y+R()*H,3+R()*7,1+R()*3,R()*3,0,7); x.fill(); }
    const gs=x.createLinearGradient(0,Y,0,Y+H); gs.addColorStop(0,"rgba(255,255,255,.08)"); gs.addColorStop(0.7,"rgba(0,0,0,0)"); gs.addColorStop(1,"rgba(30,24,18,.34)"); x.fillStyle=gs; x.fillRect(X,Y,W,H); }
  }

/* ---------------- the second half ---------------- */
const rgb=(r,g2,b,a)=>"rgba("+(r|0)+","+(g2|0)+","+(b|0)+","+(a==null?1:a)+")", grey=(v,a)=>rgb(v,v,v*0.98,a);
function lg(x,x0,y0,x1,y1,stops){ const G=x.createLinearGradient(x0,y0,x1,y1); stops.forEach(s=>G.addColorStop(s[0],s[1])); return G; }
/* glass: dark, the sky in its upper part, a darker band of the far trees, the ground below (a picture of what a window mirrors, not a hole) */
function glassIn(x,a,b,w,h,lit){ x.fillStyle="#0b0e12"; x.fillRect(a,b,w,h); x.fillStyle=lg(x,a,b,a,b+h,[[0,"rgba(168,186,204,"+(0.62*lit)+")"],[0.42,"rgba(120,138,156,"+(0.36*lit)+")"],[0.5,"rgba(22,26,24,.6)"],[0.62,"rgba(40,40,36,.35)"],[1,"rgba(0,0,0,0)"]]); x.fillRect(a,b,w,h);
  x.fillStyle="rgba(255,255,255,"+(0.10*lit)+")"; x.beginPath(); x.moveTo(a+w*0.12,b); x.lineTo(a+w*0.34,b); x.lineTo(a+w*0.16,b+h); x.lineTo(a-w*0.06,b+h); x.closePath(); x.fill(); glassMark(x,a,b,w,h); }
/* the glass keeps 70 % of its alpha (the cut is at 42 %): r3d-out-things.js's shader knows it by that and lets it mirror the sky of the moment */
function glassMark(x,a,b,w,h){ x.save(); x.globalCompositeOperation="destination-out"; x.fillStyle="rgba(0,0,0,0.3)"; x.fillRect(a,b,w,h); x.restore(); }
function tyre(x,cx,cy,r,rim){ x.fillStyle="#0e0e0f"; x.beginPath(); x.arc(cx,cy,r,0,7); x.fill(); x.strokeStyle="rgba(70,70,72,.55)"; x.lineWidth=Math.max(0.5,r*0.08); x.beginPath(); x.arc(cx,cy,r*0.86,3.6,5.9); x.stroke();
  x.fillStyle=rim||"#55595f"; x.beginPath(); x.arc(cx,cy,r*0.58,0,7); x.fill(); x.fillStyle="#3a3c40"; for(let k=0;k<5;k++){ const a=k/5*6.283+0.3; x.beginPath(); x.arc(cx+Math.cos(a)*r*0.34,cy+Math.sin(a)*r*0.34,r*0.1,0,7); x.fill(); }
  x.fillStyle="#24262a"; x.beginPath(); x.arc(cx,cy,r*0.16,0,7); x.fill(); x.fillStyle="rgba(255,255,255,.22)"; x.beginPath(); x.arc(cx-r*0.12,cy-r*0.14,r*0.5,3.4,4.6); x.lineTo(cx,cy); x.fill(); }
/* one side: the body in light grey (the paint is the vertex colour), its curve in light and shade, dirt from below, arches, tyres, glass, gaps, handles, lamps */
function side(x,P,prof,o){ const [X0,Y0,X1,Y1,L,H]=P, sx=(X1-X0)/L, sy=(Y1-Y0)/H, px=u=>X0+(u+L/2)*sx, py=h=>Y1-h*sy, path=p=>{ x.beginPath(); p.forEach((q,i)=>i?x.lineTo(px(q[0]),py(q[1])):x.moveTo(px(q[0]),py(q[1]))); x.closePath(); };
  x.save(); x.beginPath(); x.rect(X0,Y0,X1-X0,Y1-Y0); x.clip(); const top=Math.max(...prof.map(q=>q[1])), bot=Math.min(...prof.map(q=>q[1]));
  path(prof); x.fillStyle=o.body||"#e4e4e2"; x.fill(); x.save(); path(prof); x.clip();
  x.fillStyle=lg(x,0,py(top),0,py(bot),[[0,"rgba(0,0,0,.16)"],[0.08,"rgba(255,255,255,.10)"],[0.5,"rgba(0,0,0,0)"],[(o.belt?1-(o.belt-bot)/(top-bot):0.55)-0.03,"rgba(255,255,255,.16)"],[(o.belt?1-(o.belt-bot)/(top-bot):0.55),"rgba(0,0,0,.10)"],[0.86,"rgba(0,0,0,.16)"],[1,"rgba(0,0,0,.42)"]]); x.fillRect(X0,Y0,X1-X0,Y1-Y0);
  /* dirt: thrown up by the wheels, heavier at the back of each arch and along the sills */
  { const d=o.dust==null?1:o.dust; x.fillStyle=lg(x,0,py(bot+0.55),0,py(bot),[[0,"rgba(96,74,50,0)"],[0.6,"rgba(92,70,48,"+(0.30*d)+")"],[1,"rgba(70,54,38,"+(0.62*d)+")"]]); x.fillRect(X0,py(bot+0.55),X1-X0,py(bot)-py(bot+0.55));
    for(let k=0;k<70*d;k++){ const u=-L/2+R2()*L, h=bot+R2()*R2()*0.7; x.fillStyle="rgba("+(70+R2()*30|0)+","+(54+R2()*20|0)+","+(36+R2()*14|0)+","+(0.25+R2()*0.35).toFixed(2)+")"; x.fillRect(px(u),py(h),0.6+R2()*1.6,0.5+R2()*1.2); } }
  (o.wheels||[]).forEach(u=>{ const r=(o.rw+0.075)*sx, cx=px(u), cy=py(o.rw); x.fillStyle="#101011"; x.beginPath(); x.arc(cx,cy,r,Math.PI,0); x.lineTo(cx+r,py(bot)+2); x.lineTo(cx-r,py(bot)+2); x.closePath(); x.fill(); x.strokeStyle="rgba(0,0,0,.35)"; x.lineWidth=1.1; x.beginPath(); x.arc(cx,cy,r+0.8,Math.PI*1.02,-0.02); x.stroke(); x.strokeStyle="rgba(255,255,255,.14)"; x.lineWidth=0.6; x.beginPath(); x.arc(cx,cy,r+1.5,Math.PI*1.05,-0.05); x.stroke(); });
  (o.gaps||[]).forEach(q=>{ x.fillStyle="rgba(0,0,0,.5)"; x.fillRect(px(q[0])-0.35,py(q[2]),0.7,py(q[1])-py(q[2])); x.fillStyle="rgba(255,255,255,.18)"; x.fillRect(px(q[0])+0.35,py(q[2]),0.5,py(q[1])-py(q[2])); });
  (o.hgaps||[]).forEach(q=>{ x.fillStyle="rgba(0,0,0,.42)"; x.fillRect(px(q[0]),py(q[2])-0.3,px(q[1])-px(q[0]),0.6); });
  (o.handles||[]).forEach(q=>{ x.fillStyle="rgba(20,20,22,.8)"; x.fillRect(px(q[0])-0.22*sx,py(q[1])-0.5,0.44*sx,1.0); });
  (o.glass||[]).forEach(p=>{ path(p); x.fillStyle="#1c1e22"; x.fill(); x.save(); path(p); x.clip(); let a=1e9,b=1e9,c=-1e9,d=-1e9; p.forEach(q=>{ a=Math.min(a,px(q[0])); c=Math.max(c,px(q[0])); b=Math.min(b,py(q[1])); d=Math.max(d,py(q[1])); }); glassIn(x,a+0.7,b+0.7,c-a-1.4,d-b-1.4,o.lit||1); x.restore(); });
  if(o.extra) o.extra(px,py,sx,sy);
  if(o.lampR){ x.fillStyle="#8c1a16"; x.fillRect(px(-L/2),py(o.lampR[1]),2.2,py(o.lampR[0])-py(o.lampR[1])); x.fillStyle="rgba(255,190,170,.35)"; x.fillRect(px(-L/2),py(o.lampR[1]),2.2,1); }
  if(o.lampF){ x.fillStyle="#d8d4c4"; x.fillRect(px(L/2)-2.4,py(o.lampF[1]),2.4,py(o.lampF[0])-py(o.lampF[1])); x.fillStyle="#c8781c"; x.fillRect(px(L/2)-2.4,py(o.lampF[0])+0.2,2.4,1.2); }
  if(o.bump){ x.fillStyle="rgba(34,34,36,.92)"; x.fillRect(px(-L/2),py(o.bump[1]),o.bump[2]*sx,py(o.bump[0])-py(o.bump[1])); x.fillRect(px(L/2)-o.bump[3]*sx,py(o.bump[1]),o.bump[3]*sx,py(o.bump[0])-py(o.bump[1])); }
  x.restore();
  if(o.mirror){ const [u,h]=o.mirror; x.fillStyle="#18191b"; x.beginPath(); x.moveTo(px(u),py(h)); x.lineTo(px(u+0.2),py(h+0.02)); x.lineTo(px(u+0.17),py(h+0.2)); x.lineTo(px(u-0.02),py(h+0.17)); x.closePath(); x.fill(); }
  (o.wheels||[]).forEach(u=>tyre(x,px(u),py(o.rw),o.rw*sx,o.rim));
  x.restore(); }
let s2=777; const R2=()=>{ s2=(s2*1664525+1013904223)>>>0; return s2/4294967296; };
/* an end of a vehicle (front or back) in a rect that spans the heights h0..h1 of PIC (the strips of r3d-out-things.js take their slice of it by height): boxes are [u0, m0, u1, m1], u 0..1 across, m in metres */
function endPic(x,r,o){ const [a,b,c,d,h0,h1]=r, w=c-a, h=d-b, X=f=>a+f*w, Y=m=>b+(h1-m)/(h1-h0)*h, bx=q=>[X(q[0]),Y(q[3]),(q[2]-q[0])*w,Y(q[1])-Y(q[3])], fill=(q,f)=>{ const k=bx(q); x.fillStyle=f; x.fillRect(k[0],k[1],k[2],k[3]); return k; };
  x.clearRect(a,b,w,h); const body=[0,o.bot,1,h1]; fill(body,"#e2e2e0"); { const k=bx(body); x.fillStyle=lg(x,0,k[1],0,k[1]+k[3],[[0,"rgba(255,255,255,.07)"],[0.55,"rgba(0,0,0,.03)"],[1,"rgba(60,46,32,.5)"]]); x.fillRect(k[0],k[1],k[2],k[3]); }
  if(o.under) fill([o.under[0],h0,o.under[1],o.bot+0.02],"#121214");   /* (under the body: its shadow) */
  (o.tyres||[]).forEach(t=>{ const k=fill([t[0],h0,t[1],t[2]],"#0c0c0d"); x.fillStyle="rgba(90,90,92,.45)"; x.fillRect(k[0],k[1],k[2],0.7); for(let j=1;j<4;j++) x.fillRect(k[0]+k[2]*j/4,k[1],0.5,k[3]); });
  if(o.flaps) o.flaps.forEach(t=>fill(t,"#1a1a1c"));
  if(o.bar) fill(o.bar,"#2c2d30");
  if(o.win) o.win.forEach(q=>{ const k=bx(q); x.fillStyle="#18191c"; x.fillRect(k[0]-0.9,k[1]-0.9,k[2]+1.8,k[3]+1.8); glassIn(x,k[0],k[1],k[2],k[3],1); });
  if(o.gaps) o.gaps.forEach(q=>{ const k=bx(q); x.fillStyle="rgba(0,0,0,.5)"; x.fillRect(k[0],k[1],Math.max(0.6,k[2]),Math.max(0.6,k[3])); });
  if(o.grille){ const k=fill(o.grille,"#121314"); x.fillStyle="rgba(130,134,138,.55)"; for(let j=1;j<7;j++) x.fillRect(k[0],k[1]+j*k[3]/7,k[2],0.5); if(o.chrome){ x.strokeStyle="rgba(150,154,160,.9)"; x.lineWidth=1.2; x.strokeRect(k[0],k[1],k[2],k[3]); } }
  (o.lamps||[]).forEach(l=>{ const k=fill(l,l[4]); x.fillStyle="rgba(255,255,255,.32)"; x.fillRect(k[0],k[1],k[2],0.7); x.fillStyle="rgba(0,0,0,.4)"; x.fillRect(k[0],k[1]+k[3]-0.5,k[2],0.5); });
  if(o.plate){ const k=fill(o.plate,"#cfcab8"); x.fillStyle="rgba(40,50,90,.6)"; x.fillRect(k[0]+1,k[1]+k[3]*0.35,k[2]-2,k[3]*0.3); }
  if(o.bump){ const k=fill(o.bump,o.bc||"#262729"); x.fillStyle="rgba(255,255,255,.14)"; x.fillRect(k[0],k[1],k[2],0.6); }
  if(o.extra) o.extra(X,Y,bx,fill); }
/* the footprint of a vehicle: dark ground with a ragged edge (alpha), lighter towards the edge */
function footPic(x,r,R){ const [a,b,c,d]=r, w=c-a, h=d-b; x.clearRect(a,b,w,h); for(let j=0;j<h;j+=1) for(let i=0;i<w;i+=1){ const u=(i+0.5)/w*2-1, v=(j+0.5)/h*2-1, e=Math.max(Math.abs(u)*0.92,Math.abs(v))+(R()-0.5)*0.16; if(e>0.97) continue; const g=18+e*e*24+R()*8; x.fillStyle="rgb("+(g+6|0)+","+(g*0.92|0)+","+(g*0.74|0)+")"; x.fillRect(a+i,b+j,1,1); } }
/* a row that repeats along u (full width): f(u0, u1) paints the part from u0 to u1 of the 512 units */
export function paintSheet(x){ const P=PIC; let s1=4242; const R=()=>{ s1=(s1*1664525+1013904223)>>>0; return s1/4294967296; }; s2=777; x.clearRect(0,0,512,512);
  { const [a,b,c,d]=P.plain; x.fillStyle="#ffffff"; x.fillRect(a,b,c-a,d-b); }   /* (the plain block: a face of one colour, the vertex colour) */
  footPic(x,P.foot,R);
  /* ---- the vehicles' sides ---- */
  side(x,P.car,PROF.car,{rw:0.33,wheels:[-1.42,1.42],belt:0.98,glass:[[[-1.86,1.02],[-1.1,1.38],[-0.2,1.39],[-0.2,1.02]],[[-0.1,1.02],[-0.1,1.39],[0.3,1.39],[0.9,1.03]]],gaps:[[-0.16,0.42,1.4],[0.98,0.5,1.0],[-1.2,0.45,1.0]],handles:[[-0.42,0.92],[0.62,0.92]],mirror:[0.86,0.98],lampR:[0.72,0.88],lampF:[0.62,0.78],bump:[0.34,0.52,0.3,0.36]});
  side(x,P.pickup,PROF.pickup,{rw:0.38,wheels:[-1.72,1.62],belt:1.08,glass:[[[-0.3,1.14],[-0.28,1.66],[0.46,1.68],[1.05,1.15]]],gaps:[[-0.4,0.5,1.68],[0.55,0.55,1.1],[-2.62,0.5,1.06]],hgaps:[[-2.6,-0.46,1.06]],handles:[[-0.1,1.0],[-2.4,0.98]],mirror:[1.0,1.12],lampR:[0.82,1.04],lampF:[0.74,0.92],bump:[0.4,0.6,0.22,0.3],
    extra:(px,py)=>{ x.fillStyle="rgba(0,0,0,.25)"; x.fillRect(px(-2.62),py(1.08),px(-0.44)-px(-2.62),1.2); }});
  side(x,P.van,PROF.van,{rw:0.36,wheels:[-1.62,1.72],belt:1.2,glass:[[[1.06,1.24],[1.06,1.84],[1.24,1.86],[1.86,1.24]],[[-0.36,1.26],[-0.36,1.82],[0.94,1.82],[0.94,1.26]],[[-2.46,1.26],[-2.46,1.8],[-0.5,1.8],[-0.5,1.26]]],gaps:[[0.98,0.42,1.9],[-0.42,0.42,1.88],[1.88,0.5,1.12]],hgaps:[[-2.5,-0.42,1.0]],handles:[[0.78,1.06],[-0.22,1.06]],mirror:[1.92,1.24],lampR:[0.95,1.35],lampF:[0.75,0.95],bump:[0.38,0.58,0.12,0.28],
    extra:(px,py)=>{ x.fillStyle="rgba(0,0,0,.30)"; x.fillRect(px(-0.42),py(1.92),px(0.98)-px(-0.42),0.6); x.fillStyle="rgba(30,30,32,.55)"; x.fillRect(px(-0.4),py(1.95),px(0.96)-px(-0.4),0.9); }});   /* (the sliding door's rail) */
  /* the motorhome: white with its stripes, the entry door, windows with frames, the bins, the awning's roll under the roof edge, the over-cab bed */
  side(x,P.home,PROF.home,{rw:0.42,wheels:[-2.55,3.3],rim:"#868a90",belt:1.6,dust:0.8,glass:[[[3.4,1.5],[3.4,2.16],[3.85,2.16],[4.42,1.5]],[[-3.9,1.78],[-3.9,2.4],[-2.6,2.4],[-2.6,1.78]],[[-0.4,1.78],[-0.4,2.4],[0.9,2.4],[0.9,1.78]],[[3.9,2.5],[3.9,2.82],[4.3,2.82],[4.3,2.5]]],gaps:[[-1.72,0.62,2.55],[-1.0,0.62,2.55],[3.3,0.7,2.2]],handles:[[-1.12,1.4],[3.1,1.3]],mirror:[4.45,1.5],lampR:[0.8,1.3],lampF:[0.95,1.15],bump:[0.5,0.72,0.12,0.18],
    extra:(px,py,sx)=>{ x.fillStyle="#9a6a3e"; x.fillRect(px(-4.9),py(1.5),px(3.3)-px(-4.9),1.7); x.fillStyle="#6a4a30"; x.fillRect(px(-4.9),py(1.3),px(3.3)-px(-4.9),1.0); x.fillStyle="rgba(120,90,60,.8)"; x.beginPath(); x.moveTo(px(-1.0),py(1.3)); x.quadraticCurveTo(px(1.2),py(1.3),px(2.6),py(2.4)); x.lineTo(px(2.85),py(2.4)); x.quadraticCurveTo(px(1.3),py(1.18),px(-1.0),py(1.16)); x.fill();
      x.fillStyle="rgba(60,62,66,.9)"; x.fillRect(px(-4.6),py(2.98),px(1.6)-px(-4.6),1.6); x.fillStyle="rgba(255,255,255,.3)"; x.fillRect(px(-4.6),py(2.98),px(1.6)-px(-4.6),0.5);   /* (the awning's roll) */
      x.fillStyle="rgba(0,0,0,.4)"; [[-3.6,-2.9],[0.2,1.6],[2.0,2.9]].forEach(q=>{ x.fillRect(px(q[0]),py(1.2),px(q[1])-px(q[0]),0.5); x.fillRect(px(q[0]),py(0.75),px(q[1])-px(q[0]),0.5); x.fillRect(px(q[0]),py(1.2),0.5,py(0.75)-py(1.2)); x.fillRect(px(q[1]),py(1.2),0.5,py(0.75)-py(1.2)); });   /* (the bins) */
      x.fillStyle="#1c1e22"; x.fillRect(px(-1.62),py(2.3),px(-1.1)-px(-1.62),py(1.8)-py(2.3)); glassIn(x,px(-1.58),py(2.26),px(-1.14)-px(-1.58),py(1.84)-py(2.26),1); }});
  /* the box trailer: ribbed panels, a V nose, fenders over two axles, marker lamps */
  const boxSide=(r,food)=>side(x,r,PROF.box,{rw:0.3,wheels:[-0.42,0.42],rim:"#8a8e94",belt:1.4,dust:0.7,lampR:[1.9,2.3],
    extra:(px,py)=>{ for(let u=-2.6;u<2.0;u+=0.6){ x.fillStyle="rgba(0,0,0,.10)"; x.fillRect(px(u),py(2.5),0.7,py(0.42)-py(2.5)); x.fillStyle="rgba(255,255,255,.12)"; x.fillRect(px(u)+0.7,py(2.5),0.5,py(0.42)-py(2.5)); }
      x.fillStyle="#2a2b2e"; x.fillRect(px(-2.74),py(0.62),px(2.74)-px(-2.74),py(0.36)-py(0.62)); x.fillStyle="#3a3b3e"; x.beginPath(); x.ellipse(px(0),py(0.62),px(0.95)-px(0),3,0,Math.PI,0); x.fill();
      x.fillStyle="#c8781c"; [-2.6,0,1.9].forEach(u=>x.fillRect(px(u),py(2.42),1.4,1.0));
      if(!food){ x.fillStyle="rgba(0,0,0,.45)"; x.fillRect(px(1.2),py(2.05),0.6,py(0.7)-py(2.05)); x.fillRect(px(1.95),py(2.05),0.6,py(0.7)-py(2.05)); x.fillRect(px(1.2),py(2.05),px(1.95)-px(1.2),0.6); x.fillStyle="rgba(30,30,30,.8)"; x.fillRect(px(1.78),py(1.4),1,1.4); }
      else { /* the serving window: open, lit inside (warm), shelves, a menu board and a counter */ const a=px(-1.9), b=py(2.15), w=px(1.0)-px(-1.9), h=py(1.15)-py(2.15); x.fillStyle="#3a2a18"; x.fillRect(a-1,b-1,w+2,h+2); x.fillStyle=lg(x,0,b,0,b+h,[[0,"#ffdca0"],[0.6,"#e8a858"],[1,"#8a5a2a"]]); x.fillRect(a,b,w,h);
        x.fillStyle="rgba(60,36,18,.7)"; x.fillRect(a,b+h*0.35,w,0.8); x.fillRect(a,b+h*0.68,w,0.8); for(let k=0;k<9;k++){ x.fillStyle=["#b8302a","#d8c050","#e8e0d0","#3a6a8a"][k%4]; x.fillRect(a+2+k*w/9.5,b+h*0.12,2,h*0.2); }
        x.fillStyle="#1c1c1e"; x.fillRect(px(1.25),py(2.2),px(2.0)-px(1.25),py(1.35)-py(2.2)); x.fillStyle="rgba(240,230,200,.8)"; for(let k=0;k<5;k++) x.fillRect(px(1.32),py(2.1)+k*3.1,(px(1.9)-px(1.32))*(0.5+0.4*((k*37)%5)/5),1.0);   /* (a menu board: lines of chalk, no word) */
        x.fillStyle="#5a5a5e"; x.fillRect(a-2,py(1.12),w+4,1.6); x.fillStyle="rgba(0,0,0,.35)"; x.fillRect(a-2,py(1.12)+1.6,w+4,1.2); } }});
  boxSide(P.box,false); boxSide(P.food,true);
  /* the race truck: the trailer's side is the team's colour (vertex colour) with a grey skirt, the tandem axles at the back, the landing legs, a door at the front; the cab: door, sleeper, tank, steps, stack */
  { const [X0,Y0,X1,Y1,L,H]=P.semi, sx=(X1-X0)/L, sy=(Y1-Y0)/H, px=u=>X0+(u+L/2)*sx, py=h=>Y1-h*sy; x.save(); x.beginPath(); x.rect(X0,Y0,X1-X0,Y1-Y0); x.clip();
    x.fillStyle="#ececea"; x.fillRect(px(-8),py(4.0),px(8)-px(-8),py(1.2)-py(4.0)); x.fillStyle=lg(x,0,py(4.0),0,py(1.2),[[0,"rgba(0,0,0,.12)"],[0.06,"rgba(255,255,255,.10)"],[0.8,"rgba(0,0,0,.04)"],[1,"rgba(60,46,32,.3)"]]); x.fillRect(px(-8),py(4.0),px(8)-px(-8),py(1.2)-py(4.0));
    x.fillStyle="rgba(16,16,20,.42)"; x.beginPath(); x.moveTo(px(-8),py(1.32)); x.lineTo(px(1.2),py(1.32)); x.lineTo(px(5.6),py(4.0)); x.lineTo(px(2.6),py(4.0)); x.lineTo(px(0.3),py(2.35)); x.lineTo(px(-8),py(2.35)); x.closePath(); x.fill();   /* (two tones that still read far away: a darker band along the foot rising to a panel at the front) */
    x.fillStyle="rgba(16,16,20,.5)"; x.beginPath(); x.moveTo(px(-8),py(2.48)); x.lineTo(px(0.5),py(2.48)); x.lineTo(px(2.4),py(4.0)); x.lineTo(px(2.1),py(4.0)); x.lineTo(px(0.35),py(2.58)); x.lineTo(px(-8),py(2.58)); x.closePath(); x.fill();   /* (a pinstripe over it) */
    x.fillStyle="rgba(0,0,0,.5)"; x.fillRect(px(6.6),py(3.4),0.7,py(1.4)-py(3.4)); x.fillRect(px(7.6),py(3.4),0.7,py(1.4)-py(3.4)); x.fillRect(px(6.6),py(3.4),px(7.6)-px(6.6),0.6); for(let u=-7.4;u<8;u+=1.2){ x.fillStyle="rgba(0,0,0,.05)"; x.fillRect(px(u),py(4),0.6,py(1.2)-py(4)); }
    x.fillStyle="#c8781c"; for(let u=-7.6;u<8;u+=3.8) x.fillRect(px(u),py(3.85),1.2,0.9); x.fillStyle="#2c2d30"; x.fillRect(px(-8),py(1.32),px(8)-px(-8),py(1.12)-py(1.32));
    x.fillStyle="#2a2b2e"; x.fillRect(px(-7.95),py(1.25),px(-4.0)-px(-7.95),py(0.62)-py(1.25)); x.fillStyle="#3a3c40"; x.fillRect(px(3.4),py(1.12),0.9,py(0.2)-py(1.12)); x.fillRect(px(3.3),py(0.22),1.6,1.0);   /* (the axles' frame, a landing leg) */
    for(const u of [-6.9,-5.6]){ x.fillStyle="#101011"; x.beginPath(); x.arc(px(u),py(0.52),0.62*sx,Math.PI,0); x.fill(); tyre(x,px(u),py(0.52),0.52*sx,"#5a5e64"); }
    x.restore(); }
  side(x,P.cab,PROF.cab,{rw:0.52,wheels:[-1.75,1.9],rim:"#5a5e64",belt:2.0,dust:0.6,glass:[[[0.35,2.1],[0.18,2.95],[-0.38,3.08],[-0.38,2.1]]],gaps:[[-0.5,1.2,3.1],[0.42,1.2,2.05]],handles:[[-0.3,1.95]],mirror:[0.6,2.2],lampF:[1.2,1.5],bump:[0.62,1.0,0.1,0.28],
    extra:(px,py)=>{ x.fillStyle="#9aa0a8"; x.beginPath(); x.ellipse(px(-0.6),py(0.95),px(0.4)-px(-0.6),3.2,0,0,7); x.fill(); x.fillStyle="rgba(255,255,255,.45)"; x.fillRect(px(-1.5),py(1.1),px(0.3)-px(-1.5),0.7);   /* (the fuel tank) */
      x.fillStyle="#2a2b2e"; x.fillRect(px(-0.42),py(1.0),px(0.4)-px(-0.42),0.8); x.fillRect(px(-0.42),py(0.7),px(0.4)-px(-0.42),0.8);   /* (the steps) */
      x.fillStyle="rgba(0,0,0,.4)"; x.fillRect(px(-2.6),py(3.4),px(-0.8)-px(-2.6),0.5); x.fillRect(px(-2.6),py(1.4),px(-0.8)-px(-2.6),0.5); x.fillStyle="#1c1e22"; x.fillRect(px(-2.2),py(3.1),px(-1.3)-px(-2.2),py(2.6)-py(3.1)); glassIn(x,px(-2.16),py(3.06),px(-1.34)-px(-2.16),py(2.64)-py(3.06),1); }});
  /* the decals (painted again for every race: paintDecals) start blank */
  { const [a,b,c,d]=P.dec; x.clearRect(a,b,c-a,d-b); }
  /* the glass of the windscreens and back windows (along v: the top of the rect is the top of the glass) */
  { const [a,b,c,d]=P.glass; x.fillStyle="#0b0e12"; x.fillRect(a,b,c-a,d-b); x.fillStyle=lg(x,0,b,0,d,[[0,"rgba(150,168,188,.55)"],[0.38,"rgba(110,128,146,.36)"],[0.46,"rgba(20,24,22,.5)"],[0.6,"rgba(34,34,30,.3)"],[1,"rgba(0,0,0,0)"]]); x.fillRect(a,b,c-a,d-b); x.fillStyle="rgba(20,20,22,1)"; x.fillRect(a,b,c-a,1.2); x.fillRect(a,d-1.2,c-a,1.2); glassMark(x,a,b+1.2,c-a,d-b-2.4); }
  /* the ends (u across, heights in metres): under the body its shadow and the tyres seen from behind, lamps, a plate, the bumper */
  const RED="#8a1814", WH="#cfcbbd", AMB="#b8701c";
  endPic(x,P.carR,{bot:0.34,under:[0.04,0.96],tyres:[[0.03,0.17,0.32],[0.83,0.97,0.32]],bump:[0,0.3,1,0.47],lamps:[[0.02,0.62,0.25,0.84,RED],[0.75,0.62,0.98,0.84,RED]],plate:[0.38,0.49,0.62,0.62],gaps:[[0.06,0.875,0.94,0.885],[0.06,0.6,0.07,0.88],[0.93,0.6,0.94,0.88]]});
  endPic(x,P.carF,{bot:0.34,under:[0.04,0.96],tyres:[[0.03,0.17,0.32],[0.83,0.97,0.32]],bump:[0,0.3,1,0.5],grille:[0.27,0.52,0.73,0.68],lamps:[[0.03,0.58,0.25,0.72,WH],[0.75,0.58,0.97,0.72,WH],[0.04,0.52,0.12,0.57,AMB],[0.88,0.52,0.96,0.57,AMB]],extra:(X,Y,bx,fill)=>{ fill([0.3,0.33,0.7,0.42],"#141416"); }});
  endPic(x,P.vanR,{bot:0.38,under:[0.04,0.96],tyres:[[0.03,0.17,0.36],[0.83,0.97,0.36]],bump:[0,0.36,1,0.55],win:[[0.08,1.22,0.46,1.74],[0.54,1.22,0.92,1.74]],lamps:[[0.0,0.62,0.07,1.3,RED],[0.93,0.62,1.0,1.3,RED]],plate:[0.38,0.62,0.62,0.74],gaps:[[0.497,0.56,0.503,1.88],[0.08,1.87,0.92,1.88],[0.44,1.0,0.48,1.05]]});
  endPic(x,P.homeR,{bot:0.55,under:[0.04,0.96],tyres:[[0.04,0.2,0.5],[0.8,0.96,0.5]],bump:[0,0.52,1,0.7],win:[[0.18,2.05,0.62,2.6]],lamps:[[0.02,0.78,0.12,1.15,RED],[0.88,0.78,0.98,1.15,RED]],plate:[0.4,0.74,0.6,0.86],
    extra:(X,Y,bx,fill)=>{ fill([0,1.4,1,1.52],"#9a6a3e"); fill([0,1.3,1,1.36],"#6a4a30"); x.fillStyle="rgba(40,42,46,.85)"; const k=bx([0.78,0.75,0.9,2.95]); x.fillRect(k[0],k[1],0.9,k[3]); x.fillRect(k[0]+k[2],k[1],0.9,k[3]); for(let j=0;j<10;j++) x.fillRect(k[0],k[1]+j*k[3]/10+1,k[2]+0.9,0.6); fill([0.28,0.95,0.56,1.25],"#2a2b2e"); }});
  endPic(x,P.cabF,{bot:0.62,under:[0.04,0.96],tyres:[[0.02,0.2,0.6],[0.8,0.98,0.6]],bump:[0,0.62,1,0.98],bc:"#8a8e94",grille:[0.27,1.0,0.73,1.86],chrome:true,lamps:[[0.04,1.04,0.23,1.24,WH],[0.77,1.04,0.96,1.24,WH],[0.04,0.99,0.14,1.03,AMB],[0.86,0.99,0.96,1.03,AMB]]});
  endPic(x,P.semiR,{bot:1.12,tyres:[[0.04,0.3,1.04],[0.7,0.96,1.04]],flaps:[[0.06,0.14,0.28,0.5],[0.72,0.14,0.94,0.5]],bar:[0.04,0.48,0.96,0.6],lamps:[[0.03,1.2,0.12,1.36,RED],[0.88,1.2,0.97,1.36,RED],[0.2,3.9,0.26,3.96,RED],[0.47,3.9,0.53,3.96,RED],[0.74,3.9,0.8,3.96,RED]],gaps:[[0.497,1.16,0.503,3.86],[0.02,3.86,0.98,3.88]],
    extra:(X,Y,bx,fill)=>{ x.fillStyle="rgba(60,62,66,.9)"; [0.2,0.32,0.68,0.8].forEach(u=>{ const k=bx([u,1.25,u+0.012,3.8]); x.fillRect(k[0],k[1],Math.max(0.7,k[2]),k[3]); }); [1.5,2.5,3.5].forEach(m=>{ fill([0.0,m,0.04,m+0.12],"#3a3c40"); fill([0.96,m,1.0,m+0.12],"#3a3c40"); }); fill([0,1.12,1,1.18],"#2a2b2e"); }});
  /* the portable toilet: its door (a vent, the latch with its sign, a handle), its moulded side */
  { const [a,b,c,d]=P.loo, w=c-a, h=d-b; x.fillStyle="#e0e0de"; x.fillRect(a,b,w,h); x.fillStyle=lg(x,a,0,c,0,[[0,"rgba(0,0,0,.18)"],[0.15,"rgba(0,0,0,0)"],[0.85,"rgba(0,0,0,0)"],[1,"rgba(0,0,0,.18)"]]); x.fillRect(a,b,w,h);
    x.fillStyle="rgba(0,0,0,.3)"; x.fillRect(a+2,b+4,w-4,0.6); x.fillRect(a+2,d-2.4,w-4,0.6); x.fillRect(a+2,b+4,0.6,h-6.4); x.fillRect(c-2.6,b+4,0.6,h-6.4); for(let k=0;k<4;k++){ x.fillStyle="rgba(0,0,0,.45)"; x.fillRect(a+5,b+6.5+k*1.6,w-10,0.8); }
    x.fillStyle="#d8d4cc"; x.fillRect(c-6,b+h*0.48,3.2,2.2); x.fillStyle="#2f7a3a"; x.fillRect(c-5.6,b+h*0.48+0.4,2.4,1.4); x.fillStyle="#2a2a2c"; x.fillRect(c-5,b+h*0.56,1.2,4.2);
    x.fillStyle=lg(x,0,d-11,0,d,[[0,"rgba(80,62,40,0)"],[0.55,"rgba(76,58,38,.35)"],[1,"rgba(62,48,32,.8)"]]); x.fillRect(a,d-11,w,11); }   /* (mud splashed up 40 cm from the foot) */
  { const [a,b,c,d]=P.looS, w=c-a, h=d-b; x.fillStyle="#e0e0de"; x.fillRect(a,b,w,h); for(let k=0;k<3;k++){ x.fillStyle="rgba(0,0,0,.14)"; x.fillRect(a+3+k*w/3.2,b+4,1.2,h-8); x.fillStyle="rgba(255,255,255,.18)"; x.fillRect(a+4.2+k*w/3.2,b+4,0.8,h-8); }
    x.fillStyle="rgba(0,0,0,.35)"; x.fillRect(a+w*0.3,b+3,w*0.4,1.6); x.fillStyle=lg(x,0,d-11,0,d,[[0,"rgba(80,62,40,0)"],[0.55,"rgba(76,58,38,.35)"],[1,"rgba(62,48,32,.8)"]]); x.fillRect(a,d-11,w,11); }
  { const [a,b,c,d]=P.dark; x.fillStyle="#26272a"; x.fillRect(a,b,c-a,d-b); }   /* (plain black-grey: tyres, mats, grilles) */
  { const [a,b,c,d]=P.cool; x.fillStyle="#e4e4e2"; x.fillRect(a,b,c-a,d-b); x.fillStyle="rgba(0,0,0,.3)"; x.fillRect(a,b+(d-b)*0.3,c-a,0.8); x.fillStyle="rgba(255,255,255,.9)"; x.fillRect(a,b+(d-b)*0.3+0.8,c-a,(d-b)*0.7-0.8); }   /* (a cooler: coloured lid, white body) */
  { const [a,b,c,d]=P.tyreS; x.fillStyle="#141415"; x.fillRect(a,b,c-a,d-b); x.fillStyle="rgba(90,90,92,.5)"; for(let k=0;k<11;k++) x.fillRect(a+k*2,b+1,1,d-b-2); }   /* (a tyre's tread seen from the side) */
  { const [a,b,c,d]=P.tread; x.fillStyle="#141415"; x.fillRect(a,b,c-a,d-b); x.strokeStyle="rgba(80,80,82,.6)"; x.lineWidth=0.8; x.beginPath(); x.arc((a+c)/2,(b+d)/2,(c-a)*0.36,0,7); x.stroke(); }
  { const [a,b,c,d]=P.seat; for(let k=0;k<6;k++){ const y=b+k*(d-b)/6, t=170+k%2*20; x.fillStyle=grey(t); x.fillRect(a,y,c-a,(d-b)/6); x.fillStyle="rgba(0,0,0,.35)"; x.fillRect(a,y+(d-b)/6-0.7,c-a,0.7); } }   /* (aluminium seat planks) */
  { const [a,b,c,d]=P.awn; x.fillStyle="#e8e8e6"; x.fillRect(a,b,c-a,d-b); for(let u=a;u<c;u+=8){ x.fillStyle="rgba(0,0,0,.08)"; x.fillRect(u,b,4,d-b); } x.fillStyle="rgba(0,0,0,.25)"; x.fillRect(a,d-3,c-a,3); x.fillStyle="rgba(255,255,255,.5)"; x.fillRect(a,b,c-a,1); }   /* (an awning: stripes and a valance) */
  /* ---- the rows that repeat along u (16 m across) ---- */
  const row=(r,fn)=>{ const [a,b,c,d]=r; x.save(); x.beginPath(); x.rect(a,b,c-a,d-b); x.clip(); fn(a,b,c-a,d-b); x.restore(); };
  /* lap siding: boards of 17 cm (2.7 units in 3 m = 48), windows (frame 10 cm, 30 % darker; the glass mirrors the sky) every 4 m, a door at 9 m, 50 cm of dirt at the foot, 30 cm of shadow under the eaves */
  row(P.siding,(a,b,w,h)=>{ const m=w/16, k=h/3.0, H=v=>b+h-v*k, n=Math.round(3.0/0.17); for(let i=0;i<n;i++){ const y=b+i*h/n, t=212+R()*26; x.fillStyle=grey(t); x.fillRect(a,y,w,h/n); x.fillStyle="rgba(0,0,0,.30)"; x.fillRect(a,y+h/n-0.7,w,0.7); x.fillStyle="rgba(255,255,255,.22)"; x.fillRect(a,y,w,0.45); }
    for(let k2=0;k2<30;k2++){ x.fillStyle="rgba(90,84,76,"+(0.06+R()*0.08).toFixed(2)+")"; x.fillRect(a+R()*w,b+R()*h*0.3,0.8+R()*2,h*0.7); }
    const win=(u,v0,ww,hh)=>{ const X=a+u*m, Y=H(v0+hh), W=ww*m, Hh=hh*k, f=0.10*m; x.fillStyle="rgba(0,0,0,.30)"; x.fillRect(X-f,Y-f,W+2*f,Hh+2*f+f*0.6); x.fillStyle=grey(150); x.fillRect(X-f,Y-f,W+2*f,f); x.fillRect(X-f,Y-f,f,Hh+2*f); x.fillRect(X+W,Y-f,f,Hh+2*f); x.fillStyle=grey(120); x.fillRect(X-f*1.4,Y+Hh,W+2.8*f,f*1.2);
      glassIn(x,X,Y,W,Hh,1); x.fillStyle=grey(160); x.fillRect(X+W/2-f*0.3,Y,f*0.6,Hh); x.fillRect(X,Y+Hh*0.48,W,f*0.5); x.fillStyle="rgba(70,66,60,.25)"; x.fillRect(X,Y+Hh+f*1.2,W,(v0-0.3)*k); };
    [0.9,4.9,12.9].forEach(u=>win(u,0.95,1.05,1.3)); win(7.4,1.1,0.7,1.0); win(14.9,0.95,0.6,1.3);
    { const X=a+9.4*m, W=0.92*m, Y=H(2.1), Hh=2.1*k, f=0.10*m; x.fillStyle=grey(150); x.fillRect(X-f,Y-f,W+2*f,Hh+f); x.fillStyle=grey(196); x.fillRect(X,Y,W,Hh); x.fillStyle="rgba(0,0,0,.22)"; x.fillRect(X+W*0.15,Y+Hh*0.08,W*0.7,Hh*0.36); x.fillRect(X+W*0.15,Y+Hh*0.52,W*0.7,Hh*0.38); glassIn(x,X+W*0.2,Y+Hh*0.1,W*0.6,Hh*0.28,0.8); x.fillStyle="#2a2018"; x.fillRect(X+W*0.82,Y+Hh*0.5,1.2,1.2); x.fillStyle=grey(110); x.fillRect(X-f*3,H(0)-k*0.18,W+f*6,k*0.18); }
    x.fillStyle=lg(x,0,H(0.5),0,H(0),[[0,"rgba(70,54,38,0)"],[0.5,"rgba(70,54,38,.45)"],[1,"rgba(40,30,22,.9)"]]); x.fillRect(a,H(0.5),w,0.5*k); for(let k2=0;k2<140;k2++){ x.fillStyle="rgba(60,46,32,"+(0.2+R()*0.4).toFixed(2)+")"; x.fillRect(a+R()*w,H(0.15+R()*0.5),0.5+R(),0.5+R()); }
    x.fillStyle=lg(x,0,H(3.0),0,H(2.7),[[0,"rgba(18,15,12,.8)"],[1,"rgba(18,15,12,0)"]]); x.fillRect(a,H(3.0),w,0.3*k); });
  /* barn: red boards and battens (a batten every 30 cm), white trim, a big sliding door with its X, a hay door above (the top 20 %: the gable's own planks) */
  row(P.barn,(a,b,w,h)=>{ const m=w/16, k=h/3.5, H=v=>b+h-v*k; x.fillStyle="#a03a2a"; x.fillRect(a,b,w,h); for(let u=0;u<16;u+=0.3){ const t=R(); x.fillStyle="rgba("+(t<0.5?"60,14,10":"150,70,56")+","+(0.12+R()*0.14).toFixed(2)+")"; x.fillRect(a+u*m,b,0.3*m,h); x.fillStyle="rgba(0,0,0,.35)"; x.fillRect(a+u*m,b,0.9,h); x.fillStyle="rgba(255,200,180,.12)"; x.fillRect(a+u*m+0.9,b,0.6,h); }
    for(let k2=0;k2<40;k2++){ x.fillStyle="rgba(40,30,26,"+(0.06+R()*0.1).toFixed(2)+")"; x.fillRect(a+R()*w,b,0.6+R()*2.2,h*(0.4+R()*0.6)); }
    const trim="#b8b0a2", door=(u,ww,hh)=>{ const X=a+u*m, W=ww*m, Y=H(hh), Hh=hh*k, t=0.14*m; x.fillStyle="#8e3224"; x.fillRect(X,Y,W,Hh); x.fillStyle=trim; x.fillRect(X,Y,W,t); x.fillRect(X,Y+Hh-t,W,t); x.fillRect(X,Y,t,Hh); x.fillRect(X+W-t,Y,t,Hh); x.fillRect(X+W/2-t/2,Y,t,Hh);
      x.strokeStyle=trim; x.lineWidth=t*0.9; x.beginPath(); x.moveTo(X,Y); x.lineTo(X+W/2,Y+Hh); x.moveTo(X+W/2,Y); x.lineTo(X,Y+Hh); x.moveTo(X+W/2,Y); x.lineTo(X+W,Y+Hh); x.moveTo(X+W,Y); x.lineTo(X+W/2,Y+Hh); x.stroke(); x.fillStyle="rgba(0,0,0,.4)"; x.fillRect(X-t,Y-t*1.4,W+2*t,t*0.9); };
    door(3,3.6,2.9); door(11.2,2.6,2.6);
    [[8.0,1.4],[9.4,1.4],[15.0,1.4],[0.8,1.4]].forEach(q=>{ const X=a+q[0]*m, W=0.7*m, Y=H(q[1]+0.8), Hh=0.8*k; x.fillStyle=trim; x.fillRect(X-1,Y-1,W+2,Hh+2); glassIn(x,X,Y,W,Hh,0.8); x.fillStyle=trim; x.fillRect(X+W/2-0.4,Y,0.8,Hh); x.fillRect(X,Y+Hh/2-0.4,W,0.8); });
    x.fillStyle=lg(x,0,H(0.5),0,H(0),[[0,"rgba(60,40,26,0)"],[0.5,"rgba(60,40,26,.45)"],[1,"rgba(36,26,18,.85)"]]); x.fillRect(a,H(0.5),w,0.5*k); x.fillStyle=lg(x,0,H(3.5),0,H(3.2),[[0,"rgba(16,10,8,.75)"],[1,"rgba(16,10,8,0)"]]); x.fillRect(a,H(3.5),w,0.3*k); });
  /* ribbed steel (a rib every 23 cm, its light and its shadow), a roll-up door, a man door, two windows, dirt at the foot, a little rust */
  row(P.steel,(a,b,w,h)=>{ const m=w/16, k=h/3.0, H=v=>b+h-v*k; x.fillStyle=grey(214); x.fillRect(a,b,w,h); for(let u=0;u<16;u+=0.23){ x.fillStyle="rgba(255,255,255,.26)"; x.fillRect(a+u*m,b,0.8,h); x.fillStyle="rgba(0,0,0,.22)"; x.fillRect(a+u*m+0.8,b,0.9,h); }
    for(let k2=0;k2<24;k2++){ x.fillStyle="rgba(120,70,40,"+(0.05+R()*0.1).toFixed(2)+")"; x.fillRect(a+R()*w,H(0.4+R()*2),0.8+R()*1.6,k*(0.3+R())); }
    { const X=a+2.5*m, W=3.6*m, Y=H(3.0*0.86), Hh=3.0*0.86*k; x.fillStyle=grey(176); x.fillRect(X,Y,W,Hh); for(let j=0;j<12;j++){ x.fillStyle="rgba(0,0,0,.25)"; x.fillRect(X,Y+j*Hh/12,W,0.6); } x.fillStyle="rgba(0,0,0,.4)"; x.fillRect(X-1.2,Y-1.2,W+2.4,1.2); x.fillRect(X-1.2,Y,1.2,Hh); x.fillRect(X+W,Y,1.2,Hh); }
    { const X=a+8.2*m, W=0.92*m, Y=H(2.1), Hh=2.1*k; x.fillStyle=grey(150); x.fillRect(X-1,Y-1,W+2,Hh+1); x.fillStyle=grey(190); x.fillRect(X,Y,W,Hh); x.fillStyle="#2a2a2c"; x.fillRect(X+W*0.8,Y+Hh*0.5,1.2,1.2); }
    [[10.4],[13.6]].forEach(q=>{ const X=a+q[0]*m, W=1.2*m, Y=H(2.2), Hh=0.9*k; x.fillStyle=grey(140); x.fillRect(X-1,Y-1,W+2,Hh+2); glassIn(x,X,Y,W,Hh,1); x.fillStyle=grey(150); x.fillRect(X+W/2-0.4,Y,0.8,Hh); });
    x.fillStyle=lg(x,0,H(0.5),0,H(0),[[0,"rgba(70,54,38,0)"],[0.5,"rgba(70,54,38,.4)"],[1,"rgba(40,30,22,.85)"]]); x.fillRect(a,H(0.5),w,0.5*k); x.fillStyle=lg(x,0,H(3.0),0,H(2.7),[[0,"rgba(18,15,12,.7)"],[1,"rgba(18,15,12,0)"]]); x.fillRect(a,H(3.0),w,0.3*k); });
  /* ribbed tin roofing: a rib every 25 cm (u: along the eave), the ridge cap at the top of the row (v0), rust streaks down, the drip edge dark */
  row(P.tin,(a,b,w,h)=>{ const m=w/16; x.fillStyle=grey(200); x.fillRect(a,b,w,h); for(let u=0;u<16;u+=0.25){ const t=R(); x.fillStyle="rgba(255,255,255,"+(0.30+t*0.1).toFixed(2)+")"; x.fillRect(a+u*m,b,0.7,h); x.fillStyle="rgba(0,0,0,.30)"; x.fillRect(a+u*m+0.7,b,0.8,h); }
    for(let k2=0;k2<36;k2++){ x.fillStyle="rgba(120,70,36,"+(0.08+R()*0.16).toFixed(2)+")"; x.fillRect(a+R()*w,b+R()*h*0.5,0.8+R()*2.5,h*(0.2+R()*0.6)); } for(let k2=0;k2<10;k2++){ x.fillStyle="rgba(0,0,0,.08)"; x.fillRect(a+R()*w,b,8+R()*30,h); }
    x.fillStyle="rgba(40,36,32,.7)"; x.fillRect(a,b,w,2); x.fillStyle=lg(x,0,b+h-5,0,b+h,[[0,"rgba(20,16,12,0)"],[1,"rgba(20,16,12,.6)"]]); x.fillRect(a,b+h-5,w,5); });
  /* shingles: courses of 14 cm (v), tabs offset, light and shade, a little moss and streaks */
  row(P.shingle,(a,b,w,h)=>{ const m=w/16, n=22; x.fillStyle=grey(150); x.fillRect(a,b,w,h); for(let j=0;j<n;j++){ const y=b+j*h/n; for(let u=(j%2)*0.45;u<16;u+=0.9){ const t=130+R()*50; x.fillStyle=grey(t); x.fillRect(a+u*m,y,0.9*m-0.5,h/n); } x.fillStyle="rgba(0,0,0,.42)"; x.fillRect(a,y+h/n-0.6,w,0.6); }
    for(let k2=0;k2<20;k2++){ x.fillStyle="rgba(60,70,40,"+(0.05+R()*0.1).toFixed(2)+")"; x.fillRect(a+R()*w,b+h*0.4+R()*h*0.6,4+R()*14,1+R()*3); } x.fillStyle="rgba(30,28,26,.7)"; x.fillRect(a,b,w,1.6); });
  /* canvas: a seam every metre (u), soft folds between, mildew, the edge dirtier */
  row(P.cloth,(a,b,w,h)=>{ const m=w/16; x.fillStyle=grey(226); x.fillRect(a,b,w,h); for(let i=0;i<w;i++){ const ph=Math.sin((i/m)*6.283*1.0); x.fillStyle=ph>0?"rgba(255,255,255,"+(ph*0.08).toFixed(3)+")":"rgba(0,0,0,"+(-ph*0.10).toFixed(3)+")"; x.fillRect(a+i,b,1,h); }
    for(let u=0;u<16;u+=1){ x.fillStyle="rgba(0,0,0,.32)"; x.fillRect(a+u*m,b,0.8,h); x.fillStyle="rgba(255,255,255,.35)"; x.fillRect(a+u*m+0.8,b,0.6,h); }
    for(let k2=0;k2<200;k2++){ x.fillStyle="rgba(120,116,106,"+(0.05+R()*0.08).toFixed(2)+")"; x.fillRect(a+R()*w,b+R()*h,2+R()*6,0.6+R()); } x.fillStyle=lg(x,0,b,0,b+h,[[0,"rgba(0,0,0,0)"],[0.75,"rgba(0,0,0,0)"],[1,"rgba(60,50,40,.35)"]]); x.fillRect(a,b,w,h); }); }
/* the race trucks' own words: the rider's number and last name on a panel (four panels; r3d-out-things.js asks for them by index). Painted again whenever the race's riders change */
export function paintDecals(x,list){ const [a,b,c,d]=PIC.dec, W=(c-a)/2, H=(d-b)/2; x.clearRect(a,b,c-a,d-b);
  for(let i=0;i<4;i++){ const e=list[i]; if(!e) continue; const X=a+(i%2)*W, Y=b+(i>>1)*H; x.save(); x.beginPath(); x.rect(X,Y,W,H); x.clip(); x.fillStyle="rgba(0,0,0,0)"; x.clearRect(X,Y,W,H);
    x.textAlign="left"; x.textBaseline="middle"; let fs=H*0.92; x.font="italic 900 "+fs+"px 'Arial Black',Arial,sans-serif"; const num=String(e.num==null?"":e.num); x.lineJoin="round"; x.lineWidth=fs*0.12; x.strokeStyle="rgba(10,10,12,.9)"; x.strokeText(num,X+2,Y+H*0.54); x.fillStyle=e.ink||"#f4f2ec"; x.fillText(num,X+2,Y+H*0.54);
    const nw=x.measureText(num).width+5; let f2=H*0.42; x.font="italic 900 "+f2+"px 'Arial Black',Arial,sans-serif"; while(x.measureText(e.name).width>W-nw-3&&f2>5){ f2-=0.5; x.font="italic 900 "+f2+"px 'Arial Black',Arial,sans-serif"; } x.lineWidth=f2*0.14; x.strokeText(e.name,X+nw,Y+H*0.56); x.fillText(e.name,X+nw,Y+H*0.56); x.restore(); } }
