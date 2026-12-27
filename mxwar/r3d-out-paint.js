/* MOTOCROSS WAR 3D - THE THINGS' PAINT (r3d-out-things.js): three small rects on the outdoor sheet (r3d-out-fence.js sheetTex calls paintThings(x) once, x scaled to 512 design units), all in grey so
   that the vertex colour is the paint: a plank wall with frames round door and window, dirt at the foot and the shadow of the eaves; a ribbed roof; a seamed canvas. No imports, nothing random but a seeded counter. */
export const WALL=[180,326,310,374], PLANK=[180,376,310,382], ROOF=[314,326,380,374], CLOTH=[384,326,448,374];
export function paintThings(x){ let s=4242; const R=()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; }, g=(v,a)=>"rgba("+(v|0)+","+(v*0.97|0)+","+(v*0.9|0)+","+(a==null?1:a)+")";
  /* the wall: 130 x 48 units = 8 m x 3.5 m, boards of 19 cm (2.6 units) lapped one over the next */
  { const X=WALL[0], Y=WALL[1], W=130, H=48, n=18, ph=H/n; for(let i=0;i<n;i++){ const y=Y+i*ph, t=190+R()*50; x.fillStyle=g(t); x.fillRect(X,y,W,ph); x.fillStyle=g(t*0.62,0.8); x.fillRect(X,y+ph-0.8,W,0.8); x.fillStyle=g(255,0.5); x.fillRect(X,y,W,0.5);
      for(let k=0;k<3;k++){ x.fillStyle=g(t*(0.7+R()*0.2),0.55); x.fillRect(X+R()*W,y+0.3,6+R()*26,ph-1.2); } if(R()<0.4){ x.fillStyle=g(90,0.7); x.fillRect(X+R()*W,y+ph*0.35,1.2,1.2); } }   /* (knots, a board that weathered another way) */
    for(let k=0;k<16;k++){ const a=X+R()*W; x.fillStyle=g(120,0.14); x.fillRect(a,Y,1+R()*2.5,H); }   /* (rain streaks) */
    const fr=(a,b,w,h)=>{ a+=X; b+=Y; x.fillStyle=g(150); x.fillRect(a-1.5,b-1.5,w+3,h+3); x.fillStyle="#1a222a"; x.fillRect(a,b,w,h); const gr=x.createLinearGradient(a,b,a+w,b+h); gr.addColorStop(0,"rgba(150,185,215,.62)"); gr.addColorStop(0.45,"rgba(120,150,180,.18)"); gr.addColorStop(1,"rgba(0,0,0,0)"); x.fillStyle=gr; x.fillRect(a,b,w,h); x.fillStyle=g(150); x.fillRect(a+w/2-0.4,b,0.8,h); x.fillRect(a,b+h*0.5,w,0.7); x.fillStyle=g(60,0.5); x.fillRect(a-1.5,b+h+1.5,w+3,1.6); };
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
    const gs=x.createLinearGradient(0,Y,0,Y+H); gs.addColorStop(0,"rgba(255,255,255,.08)"); gs.addColorStop(0.7,"rgba(0,0,0,0)"); gs.addColorStop(1,"rgba(30,24,18,.34)"); x.fillStyle=gs; x.fillRect(X,Y,W,H); } }
