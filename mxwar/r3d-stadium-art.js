/* MOTOCROSS WAR 3D — THE STADIUM'S ART (owner: stadium): every texture of the bowl, drawn in code (original art, no photos, no logos, no
   brands): the ad boards round the floor
   (MOTOCROSS WAR in the brand palette and plain words of the game), the LED ribbon, the suites' windows, the big video board, the starburst
   flares and the soft glow. ES module (three.js r160 vendored at ui/vendor). Used by r3d-stadium-bowl.js and r3d-world.js. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {boards as oldBoards} from "./r3d-olddays.js";
const THREE=THREE_NS;
import {clamp,canvas,tex,rngf,getAniso} from "./r3d-util.js";

/* the brand palette (11_SKIN_DESIGN_TOKENS.json) */
export const BRAND={night:"#090C12",red:"#F72D2E",dust:"#7B4A2B",dirt:"#B6824C",gold:"#ECB967",white:"#F0F1F3"};
const FONT="'Arial Black', Impact, 'Helvetica Neue', Arial, system-ui, sans-serif";

/* ---------------- writing on boards ---------------- */
function words(x,txt,cx,cy,size,fill,stroke,skew,font,maxW){
  x.save(); if(maxW){ x.font=font||("900 "+size+"px "+FONT); const w=x.measureText(txt).width; if(w>maxW) size=size*maxW/w; } x.translate(cx,cy); x.transform(1,0,-(skew==null?0.22:skew),1,0,0); x.font=font||("900 "+size+"px "+FONT); x.textAlign="center"; x.textBaseline="middle"; x.lineJoin="round";
  if(stroke){ x.lineWidth=size*0.16; x.strokeStyle=stroke; x.strokeText(txt,0,0); } x.fillStyle=fill; x.fillText(txt,0,0); x.restore();
}
function worn(x,w,h,R,n,col){ x.fillStyle=col; for(let i=0;i<n;i++){ x.globalAlpha=0.25+R()*0.5; const s=0.6+R()*R()*2.6; x.fillRect(R()*w,R()*h,s*(1+R()*2),s); } x.globalAlpha=1; }
function chevrons(x,x0,y0,w,h,n,col){ x.fillStyle=col; for(let i=0;i<n;i++){ const o=i*w/n; x.beginPath(); x.moveTo(x0+o,y0); x.lineTo(x0+o+w/n*0.5,y0); x.lineTo(x0+o+w/n*0.5+h*0.35,y0+h/2); x.lineTo(x0+o+w/n*0.5,y0+h); x.lineTo(x0+o,y0+h); x.lineTo(x0+o+h*0.35,y0+h/2); x.closePath(); x.fill(); } }
/* the ad boards round the floor: 8 panels of 4 m (a strip that tiles every 32 m), a padded cap on top */
export function boardsTex(lo,year){
  const PW=lo?128:256, PH=lo?48:96, W=PW*8, c=canvas(W,PH), x=c.getContext("2d"), R=rngf(515), B=BRAND;
  const panel=(k,fn)=>{ x.save(); x.beginPath(); x.rect(k*PW,0,PW,PH); x.clip(); x.translate(k*PW,0); x.scale(PW/256,PH/96); fn(); x.restore(); };
  const bg=(a,b)=>{ const g=x.createLinearGradient(0,0,0,96); g.addColorStop(0,a); g.addColorStop(1,b); x.fillStyle=g; x.fillRect(0,0,256,96); };
  panel(0,()=>{ bg("#ff4a3c","#a80f18"); x.fillStyle=B.night; x.beginPath(); x.moveTo(-5,0); x.lineTo(60,0); x.lineTo(22,96); x.lineTo(-5,96); x.fill(); words(x,"MOTOCROSS",150,32,30,B.white,"#3a0509"); words(x,"WAR",160,70,46,B.night,B.white); });
  panel(1,()=>{ bg("#15182a",B.night); chevrons(x,6,34,64,28,4,B.red); chevrons(x,186,34,64,28,4,B.red); words(x,"WAR",128,50,64,B.gold,"#3a1a05"); });
  panel(2,()=>{ bg("#fafafc","#cfd0d8"); x.fillStyle=B.red; for(let i=-2;i<10;i++){ x.beginPath(); x.moveTo(i*34,96); x.lineTo(i*34+20,96); x.lineTo(i*34+60,0); x.lineTo(i*34+40,0); x.fill(); } words(x,"FULL SEND",128,48,36,B.night,B.white,0.2); });
  panel(3,()=>{ bg("#ffd98a","#c4902c"); x.strokeStyle=B.night; x.lineWidth=5; x.strokeRect(10,10,236,76); words(x,"MAIN",128,34,34,B.night,null); words(x,"EVENT",128,70,34,B.night,null); });
  panel(4,()=>{ bg("#2d6cff","#0a2a8a"); x.strokeStyle="rgba(255,255,255,0.6)"; x.lineWidth=3; x.beginPath(); for(let i=0;i<=256;i+=8) x.lineTo(i,80+Math.sin(i*0.06)*6); x.stroke(); words(x,"HOLESHOT",128,38,40,B.white,"#06164a"); });
  panel(5,()=>{ bg(B.night,"#14161e"); for(let i=0;i<16;i++) for(let j=0;j<2;j++){ x.fillStyle=(i+j)%2?B.white:B.night; x.fillRect(i*16,j*8,16,8); x.fillRect(i*16,88-j*8,16,8); } words(x,"HOLESHOT",128,48,38,B.red,B.white); });
  panel(6,()=>{ bg("#ff3b2e","#9c0f16"); words(x,"BIG AIR",128,34,34,B.white,"#3a0509"); words(x,"WHOOPS",128,72,28,B.gold,"#3a0509"); });
  panel(7,()=>{ bg("#171b30","#0b0d18"); x.strokeStyle=B.gold; x.lineWidth=2; x.strokeRect(6,6,244,84); for(let i=0;i<4;i++) words(x,"MX WAR",36+i*62,48,20,i%2?B.gold:B.white,null); });
  if(year&&year<1998) oldBoards(x,PW,PH,year,R);   /* (the old seasons: plain painted boards, r3d-olddays.js) */
  for(let k=0;k<8;k++){ x.fillStyle="rgba(0,0,0,0.5)"; x.fillRect(k*PW,0,Math.max(1,PW/128),PH); }   /* the joints between the boards */
  worn(x,W,PH,R,lo?60:220,"#1c120c");
  const t=tex(c,true); t.anisotropy=getAniso(); return t;
}
/* THE WALL ABOVE THE FLOOR (one strip, 3 rows of 8 panels, tiles every 23.5 m): bottom the ad boards (0 to 1.1 m, boardsTex), then dark cloths (about 1 m: some with a small word, half plain), then dark concrete
   with a railing of thin tubes and, every repeat, a black opening 3 m wide. Rows: v 0..1/3 boards, 1/3..2/3 cloths, 2/3..1 concrete. */
export const WALLV={boards:[0,1/3],cloth:[1/3,2/3],conc:[2/3,1]};
export function wallTex(lo,year){
  const PW=lo?128:256, PH=lo?48:96, W=PW*8, b=boardsTex(lo,year).image, c=canvas(W,PH*3), x=c.getContext("2d"), R=rngf(909);
  x.drawImage(b,0,PH*2);   /* (canvas top is v = 1: the boards go at the bottom) */
  const k=PW/256, T=PH*0, cl=["#16181f","#1a1d27","#12141a","#1d1a1f","#171c26","#1b1b21"], wd=["MX WAR","FULL SEND","BIG AIR","HOLESHOT","WHOOPS","MAIN EVENT"];
  for(let i=0;i<8;i++){ x.save(); x.beginPath(); x.rect(i*PW,PH,PW,PH); x.clip(); x.translate(i*PW,PH); x.scale(k,PH/96);
    const g=x.createLinearGradient(0,0,0,96); const a=cl[(R()*cl.length)|0]; g.addColorStop(0,a); g.addColorStop(1,"#0d0f14"); x.fillStyle=g; x.fillRect(0,0,256,96);
    for(let f=0;f<14;f++){ x.globalAlpha=0.10+R()*0.12; x.fillStyle=R()<0.5?"#000":"#3a3f4c"; x.fillRect(R()*256,0,1+R()*3,96); } x.globalAlpha=1;   /* folds in the cloth */
    if(R()<0.5){ x.fillStyle="rgba(120,125,140,"+(0.28+R()*0.2)+")"; x.font="900 22px "+FONT; x.textAlign="center"; x.textBaseline="middle"; x.save(); x.translate(128,50); x.transform(1,0,-0.2,1,0,0); x.fillText(wd[(R()*wd.length)|0],0,0); x.restore(); }
    if(R()<0.35){ x.fillStyle="rgba(140,60,50,0.35)"; x.fillRect(0,86,256,4); }   /* a dim stripe along the hem */
    x.fillStyle="rgba(0,0,0,0.55)"; x.fillRect(0,0,3,96); x.restore(); }
  /* concrete, the tube rails and the black openings */
  x.fillStyle="#1a1c20"; x.fillRect(0,0,W,PH);
  for(let i=0;i<900*(lo?0.4:1);i++){ x.globalAlpha=0.06+R()*0.1; x.fillStyle=R()<0.5?"#0c0d10":"#3a3d46"; const s=1+R()*2.5; x.fillRect(R()*W,R()*PH,s*(1+R()*3),s); } x.globalAlpha=1;
  x.fillStyle="rgba(0,0,0,0.4)"; for(let j=1;j<4;j++) x.fillRect(0,j*PH/4,W,1);   /* the joints of the cast panels */
  for(let j=0;j<=16;j++){ x.fillStyle="rgba(0,0,0,0.45)"; x.fillRect(j*W/16,0,Math.max(1,PH/48),PH); }
  const tube=(y,h,col)=>{ x.fillStyle=col; x.fillRect(0,y,W,h); x.fillStyle="rgba(255,255,255,0.22)"; x.fillRect(0,y,W,Math.max(1,h*0.3)); };
  for(let i=0;i<8;i++){ if(R()<0.55){ const bw=PW*(0.3+R()*0.3), bx=i*PW+R()*(PW-bw), by=PH*(0.45+R()*0.12), bh=PH*0.3; x.fillStyle=cl[(R()*cl.length)|0]; x.fillRect(bx,by,bw,bh); x.fillStyle="rgba(150,155,170,0.45)"; x.font="900 "+(PH*0.2|0)+"px "+FONT; x.textAlign="center"; x.textBaseline="middle"; x.fillText(wd[(R()*wd.length)|0],bx+bw/2,by+bh/2,bw*0.9); x.fillStyle="rgba(255,255,255,0.14)"; x.fillRect(bx,by,bw,1); } }   /* small dark boards hung on the concrete, some with a word */
  tube(PH*0.02,PH*0.085,"#6a6f7c"); tube(PH*0.40,PH*0.06,"#50545f");   /* (the top rail at 3.2 m is up in the uv's top edge, the lower at 2.7) */
  x.fillStyle="#3a3e49"; for(let j=0;j<32;j++) x.fillRect(j*W/32+W/64-PH*0.03,PH*0.02,PH*0.06,PH*0.7);   /* the posts */
  const ow=W*3/23.5, ox=W*0.62-ow/2; x.fillStyle="#020204"; x.fillRect(ox,PH*0.14,ow,PH*0.86); x.fillStyle="#0c0d12"; x.fillRect(ox-3,PH*0.1,ow+6,PH*0.06); x.fillStyle="rgba(255,255,255,0.05)"; x.fillRect(ox-2,PH*0.1,2,PH*0.9); x.fillRect(ox+ow,PH*0.1,2,PH*0.9);
  const t=tex(c,true); t.anisotropy=getAniso(); return t;
}
/* the suites of the bowl: 15 windows of 2 m (30 m a repeat). Dark glass #12161c with a faint sheen; one window in three is lit, warm (#ffcf8f at about 40 %) or, less often, cool, each with its own strength; never two neighbours lit. */
export function suitesTex2(lo){
  const N=15, WW=lo?1024:2048, W=WW, H=lo?64:128, c=canvas(W,H), x=c.getContext("2d"), R=rngf(311), w=W/N, y0=H*0.12, y1=H*0.88;
  x.fillStyle="#07080c"; x.fillRect(0,0,W,H);
  const lit=[]; let prev=-9; for(let g=0;g<5;g++){ let p=(R()*3)|0; if(g*3+p-prev<2) p=Math.min(2,p+1); if(g===4&&g*3+p===14&&lit[0]===0) p=1; lit.push(g*3+p); prev=g*3+p; }
  for(let i=0;i<N;i++){ const bx=i*w+w*0.04, bw=w*0.92, L=lit.indexOf(i)>=0, cool=R()<0.22, k=L?0.30+R()*0.28:0;
    const g=x.createLinearGradient(0,y0,0,y1);
    if(L){ const a=cool?[190,215,255]:[255,207,143]; g.addColorStop(0,"rgb("+(a[0]*k*1.1|0)+","+(a[1]*k*1.1|0)+","+(a[2]*k*1.1|0)+")"); g.addColorStop(1,"rgb("+(a[0]*k*0.45|0)+","+(a[1]*k*0.45|0)+","+(a[2]*k*0.42|0)+")"); } else { g.addColorStop(0,"#171c25"); g.addColorStop(1,"#0e1218"); }
    x.fillStyle=g; x.fillRect(bx,y0,bw,y1-y0);
    if(!L){ x.fillStyle="rgba(120,150,200,0.07)"; x.beginPath(); x.moveTo(bx,y1); x.lineTo(bx+bw*0.3,y0); x.lineTo(bx+bw*0.46,y0); x.lineTo(bx+bw*0.16,y1); x.fill(); }   /* a sheen on the glass */
    else { x.fillStyle="rgba(255,244,225,"+(0.3+k*0.4)+")"; x.fillRect(bx+bw*0.1,y0+2,bw*0.8,Math.max(2,H*0.04));
      const np=(R()*3)|0; for(let p=0;p<np;p++){ const px=bx+bw*(0.15+R()*0.7), hh=H*(0.28+R()*0.1); x.fillStyle="rgba(14,12,14,0.8)"; x.beginPath(); x.ellipse(px,y1-hh*0.86,hh*0.1,hh*0.12,0,0,7); x.fill(); x.fillRect(px-hh*0.15,y1-hh*0.72,hh*0.3,hh*0.72); } }
    x.fillStyle="#0a0b10"; x.fillRect(bx+bw*0.5-1,y0,2,y1-y0); }
  x.fillStyle="#1a1c22"; for(let i=0;i<=N;i++) x.fillRect(i*w-w*0.04-1,y0-2,w*0.08+2,y1-y0+4);
  x.fillStyle="#1c1e25"; x.fillRect(0,y1,W,H-y1); x.fillStyle="rgba(150,158,178,0.18)"; x.fillRect(0,y1,W,2); x.fillStyle="#0d0e13"; x.fillRect(0,0,W,y0-2);
  const t=tex(c,true); t.anisotropy=getAniso(); t.wrapS=THREE.RepeatWrapping; return t;
}
/* the LED ribbon that runs round the bowl: dot-matrix words, scrolled by the view */
export function ribbonTex(lo){
  const W=lo?512:1024, H=lo?32:64, c=canvas(W,H), x=c.getContext("2d"), B=BRAND;
  const g=x.createLinearGradient(0,0,0,H); g.addColorStop(0,"#0a1a4a"); g.addColorStop(0.5,"#0f2a78"); g.addColorStop(1,"#081238"); x.fillStyle=g; x.fillRect(0,0,W,H);
  const items=[["MOTOCROSS WAR",B.white],["FULL SEND",B.gold],["BIG AIR",B.white],["HOLESHOT",B.gold]];
  const sl=W/items.length;
  items.forEach((it,i)=>{ words(x,it[0],sl*(i+0.5),H*0.52,H*0.6,it[1],null,0.2,null,sl*0.78); x.fillStyle=B.red; x.fillRect(sl*i-3,H*0.2,6,H*0.6); });
  const gl=x.createLinearGradient(0,0,0,H); gl.addColorStop(0,"rgba(255,255,255,0.25)"); gl.addColorStop(0.5,"rgba(255,255,255,0)"); x.fillStyle=gl; x.fillRect(0,0,W,H*0.5);
  if(!lo){ x.fillStyle="rgba(0,0,0,0.32)"; for(let y=0;y<H;y+=3) x.fillRect(0,y,W,1); for(let xx=0;xx<W;xx+=3) x.fillRect(xx,0,1,H); }
  const t=tex(c,true); t.anisotropy=getAniso(); return t;
}
/* the suites: a band of lit boxes (warm light, a few TVs, people in the glass), a counter rail along the bottom */
export function suitesTex(lo){
  const W=1024, H=128, c=canvas(W,H), x=c.getContext("2d"), R=rngf(31), n=8, w=W/n;
  if(true){   /* (number 30 E: every tier: one repeat is sixteen metres: four boxes, each its own: glass with a lit ceiling and a back wall, a screen on some, people at the glass, thick posts with a bright edge: it was one blurred band of 256 pixels) */
    x.fillStyle="#08090d"; x.fillRect(0,0,W,H); const bw=W/4, y0=H*0.12, y1=H*0.86;
    for(let b=0;b<4;b++){ const bx=b*bw, k=0.35+R()*0.65, cool=R()<0.2, wa=cool?[150,180,230]:[255,214,150], dk=R()<0.12;
      const g=x.createLinearGradient(0,y0,0,y1); if(dk){ g.addColorStop(0,"#1c2030"); g.addColorStop(1,"#0e1018"); } else { g.addColorStop(0,"rgb("+(wa[0]*k*1.0|0)+","+(wa[1]*k*1.0|0)+","+(wa[2]*k*1.0|0)+")"); g.addColorStop(0.5,"rgb("+(wa[0]*k*0.62|0)+","+(wa[1]*k*0.6|0)+","+(wa[2]*k*0.55|0)+")"); g.addColorStop(1,"rgb("+(wa[0]*k*0.22|0)+","+(wa[1]*k*0.2|0)+","+(wa[2]*k*0.18|0)+")"); }
      x.fillStyle=g; x.fillRect(bx+10,y0,bw-20,y1-y0);
      if(!dk){ x.fillStyle="rgba(255,250,235,"+(0.25+0.3*k)+")"; x.fillRect(bx+22,y0+3,bw-44,5);   /* the ceiling light */
        if(R()<0.4){ const sx=bx+bw*(0.12+R()*0.5), sw=bw*0.26; x.fillStyle="rgba(150,200,255,0.9)"; x.fillRect(sx,y0+H*0.14,sw,H*0.17); x.fillStyle="rgba(230,245,255,0.5)"; x.fillRect(sx+3,y0+H*0.16,sw*0.5,H*0.04); }   /* a screen */
        const np=(R()*5)|0; for(let p=0;p<np;p++){ const px=bx+bw*(0.1+R()*0.8), h=H*(0.30+R()*0.10), top=y1-h, sh=R()<0.5?"rgba(20,16,18,0.9)":"rgba(52,36,30,0.85)"; x.fillStyle=sh; x.beginPath(); x.ellipse(px,top+h*0.17,h*0.10,h*0.12,0,0,7); x.fill(); x.beginPath(); x.moveTo(px-h*0.17,y1); x.lineTo(px-h*0.14,top+h*0.34); x.lineTo(px+h*0.14,top+h*0.34); x.lineTo(px+h*0.17,y1); x.fill(); if(R()<0.35){ x.fillRect(px+h*0.12,top+h*0.1,h*0.05,h*0.26); } } } }
    x.fillStyle="#16181f"; for(let b=0;b<=4;b++){ const px=b*bw%W; x.fillRect(px-7,y0-2,14,y1-y0+4); } x.fillStyle="rgba(180,190,215,0.35)"; for(let b=0;b<4;b++) x.fillRect(b*bw+7,y0,2,y1-y0);   /* the posts, with a bright edge on one side */
    x.fillStyle="#262933"; x.fillRect(0,y1,W,H-y1); x.fillStyle="rgba(200,205,220,0.28)"; x.fillRect(0,y1,W,2); x.fillStyle="#101218"; x.fillRect(0,0,W,y0-2);
    const t=tex(c,true); t.anisotropy=getAniso(); return t; }
  if(false){   /* (number 30 C, the Fire TV's tier: one long band of glass, dim and warm inside, a lamp or a screen here and there, people standing at the front, thin posts: the two-coloured panes read as wooden planks) */
    const g=x.createLinearGradient(0,H*0.12,0,H*0.9); g.addColorStop(0,"#4a4238"); g.addColorStop(0.35,"#6b5a44"); g.addColorStop(1,"#241c16"); x.fillStyle="#0c0d12"; x.fillRect(0,0,W,H); x.fillStyle=g; x.fillRect(0,H*0.14,W,H*0.74);
    for(let i=0;i<14;i++){ const px=R()*W, r=H*(0.10+R()*0.22), k=0.25+R()*0.5, y=H*(0.24+R()*0.1), c=R()<0.2?"170,200,255":"255,222,170"; for(const d of [-W,0,W]){ const l=x.createRadialGradient(px+d,y,0,px+d,y,r*2.2); l.addColorStop(0,"rgba("+c+","+k+")"); l.addColorStop(1,"rgba("+c+",0)"); x.fillStyle=l; x.fillRect(px+d-r*2.2,H*0.14,r*4.4,H*0.74); } }
    for(let i=0;i<26;i++){ const px=R()*W, h=H*(0.28+R()*0.12), y=H*0.88; x.fillStyle="rgba(16,13,14,"+(0.45+R()*0.4)+")"; x.fillRect(px,y-h*0.78,H*0.11,h*0.78); x.beginPath(); x.arc(px+H*0.055,y-h*0.88,H*0.045,0,7); x.fill(); }
    x.fillStyle="rgba(18,19,26,0.8)"; for(let i=0;i<4;i++) x.fillRect(i*W/4,H*0.14,2,H*0.74); x.fillStyle="#23252e"; x.fillRect(0,H*0.88,W,H*0.12); const t=tex(c,true); t.anisotropy=getAniso(); return t; }
  x.fillStyle="#0a0a10"; x.fillRect(0,0,W,H);
  for(let i=0;i<n;i++){ const px=i*w, lit=R()<0.9, k=0.5+R()*0.38, cool=R()<0.18;
    const g=x.createLinearGradient(0,H*0.14,0,H*0.86); if(lit){ const c0=cool?[215,232,255]:[255,238,205], c1=cool?[170,200,240]:[246,208,142], c2=cool?[90,120,170]:[170,118,62]; g.addColorStop(0,"rgb("+(c0[0]*k|0)+","+(c0[1]*k|0)+","+(c0[2]*k|0)+")"); g.addColorStop(0.55,"rgb("+(c1[0]*k|0)+","+(c1[1]*k|0)+","+(c1[2]*k|0)+")"); g.addColorStop(1,"rgb("+(c2[0]*k|0)+","+(c2[1]*k|0)+","+(c2[2]*k|0)+")"); } else { g.addColorStop(0,"#2a2e3c"); g.addColorStop(1,"#141620"); }
    x.fillStyle=g; x.fillRect(px+w*0.1,H*0.14,w*0.8,H*0.72);
    if(lit&&R()<0.25){ x.fillStyle="rgba(120,180,255,0.85)"; x.fillRect(px+w*0.58,H*0.22,w*0.24,H*0.15); }
    if(lit) for(let p=0;p<Math.floor(R()*3);p++){ const sx=px+w*(0.2+R()*0.6), sy=H*(0.66+R()*0.08); x.fillStyle="rgba(50,30,20,0.45)"; x.beginPath(); x.arc(sx,sy-H*0.07,H*0.04,0,7); x.fill(); x.fillRect(sx-H*0.06,sy-H*0.03,H*0.12,H*0.2); }
    x.fillStyle="rgba(255,255,255,0.55)"; x.fillRect(px+w*0.1,H*0.14,w*0.8,H*0.025);
    x.fillStyle="#0a0a10"; x.fillRect(px+w*0.5-1.5,H*0.14,3,H*0.72);
    x.fillStyle="#3c3c48"; x.fillRect(px+w*0.06,H*0.86,w*0.88,H*0.05); }
  x.fillStyle="#1c1c26"; x.fillRect(0,0,W,H*0.1); x.fillStyle="rgba(255,255,255,0.14)"; x.fillRect(0,H*0.1,W,2);
  const t=tex(c,true); t.anisotropy=getAniso(); return t;
}
/* the big video board: original graphics, plain text: the lap, the leader's number, the race clock */
export function drawBoard(x,W,H,st){
  const B=BRAND; x.save();
  let g=x.createLinearGradient(0,0,0,H); g.addColorStop(0,"#101a3a"); g.addColorStop(1,"#070a16"); x.fillStyle=g; x.fillRect(0,0,W,H);
  x.scale(W/512,H/256);
  g=x.createLinearGradient(0,0,512,0); g.addColorStop(0,"#ff3a30"); g.addColorStop(1,"#b01018"); x.fillStyle=g; x.fillRect(0,0,512,50);
  x.fillStyle=B.night; x.beginPath(); x.moveTo(300,0); x.lineTo(330,0); x.lineTo(300,50); x.lineTo(270,50); x.fill();
  words(x,"MOTOCROSS WAR",150,26,30,B.white,"#4a0508"); x.textAlign="right"; x.font="900 22px "+FONT; x.fillStyle=B.gold; x.fillText("LIVE",492,28);
  const lap=st.lap|0, len=st.len|0;
  x.textAlign="left"; x.textBaseline="alphabetic"; x.font="800 22px "+FONT; x.fillStyle=B.gold; x.fillText(lap>0?"LAP":"RACE",24,96);
  x.font="900 108px "+FONT; x.fillStyle=B.white; const big=lap>0?String(lap):String(len); x.fillText(big,24,196); const bw=x.measureText(big).width;
  x.font="800 40px "+FONT; x.fillStyle=B.gold; x.fillText(lap>0?"/ "+len:"LAPS",24+bw+10,196);
  if(st.num!=null){ x.font="800 22px "+FONT; x.fillStyle=B.gold; x.fillText("LEADER",290,96); x.font="900 80px "+FONT; x.fillStyle=B.white; x.fillText("#"+st.num,280,186); }
  if(st.T!=null){ const s=Math.floor(Math.max(0,st.T)), m=Math.floor(s/60), r=s%60; x.fillStyle="rgba(255,255,255,0.1)"; x.fillRect(0,214,512,42); x.font="800 30px "+FONT; x.fillStyle=B.white; x.textAlign="center"; x.fillText("TIME  "+m+":"+(r<10?"0":"")+r,256,246); }
  x.restore();
  x.fillStyle="rgba(0,0,0,0.18)"; for(let y=0;y<H;y+=3) x.fillRect(0,y,W,1);   /* the LED rows */
}
/* a starburst: a bright core, four long rays and four short ones (the flare of a stadium light) */
export function starTex(){
  const S=128, c=canvas(S,S), x=c.getContext("2d");
  let g=x.createRadialGradient(64,64,0,64,64,64); g.addColorStop(0,"rgba(255,255,255,1)"); g.addColorStop(0.1,"rgba(255,244,220,0.8)"); g.addColorStop(0.35,"rgba(255,226,170,0.16)"); g.addColorStop(1,"rgba(255,220,160,0)"); x.fillStyle=g; x.fillRect(0,0,S,S);
  const ray=(ang,len,wd,a)=>{ x.save(); x.translate(64,64); x.rotate(ang); const gg=x.createLinearGradient(-len,0,len,0); gg.addColorStop(0,"rgba(255,240,210,0)"); gg.addColorStop(0.5,"rgba(255,250,235,"+a+")"); gg.addColorStop(1,"rgba(255,240,210,0)"); x.fillStyle=gg; x.beginPath(); x.ellipse(0,0,len,wd,0,0,7); x.fill(); x.restore(); };
  ray(0,62,1.5,0.7); ray(Math.PI/3,62,1.5,0.7); ray(-Math.PI/3,62,1.5,0.7); ray(Math.PI/2,30,1.0,0.3);   /* (polish: thinner, shorter rays: a glare, not a cartoon star) */
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
/* a soft round light */
export function softTex(){
  const c=canvas(64,64), x=c.getContext("2d"), g=x.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,"rgba(255,255,255,1)"); g.addColorStop(0.16,"rgba(255,246,224,0.9)"); g.addColorStop(0.45,"rgba(255,232,190,0.2)"); g.addColorStop(1,"rgba(255,230,180,0)"); x.fillStyle=g; x.fillRect(0,0,64,64);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
/* a wide soft halo, cool white (#dfe9ff): 35 % in the middle, fading smoothly to nothing at the edge (the glow round a bank of lamps) */
function haloTex(){
  const c=canvas(128,128), x=c.getContext("2d"), g=x.createRadialGradient(64,64,0,64,64,64);
  for(let i=0;i<=12;i++){ const r=i/12, a=0.40*Math.pow(1-r,1.9)*(1-Math.pow(r,2))*(i===12?0:1); g.addColorStop(r,"rgba(223,233,255,"+Math.max(0,a).toFixed(4)+")"); }
  x.fillStyle=g; x.fillRect(0,0,128,128); return c;
}
/* a shaft of light in haze: narrow and bright at the lamp (top), wide and faint at the far end (bottom), soft at the sides */
function coneTex(){
  const c=canvas(64,128), x=c.getContext("2d");
  for(let y=0;y<128;y++){ const a=y/127, w=0.10+0.90*a, al=Math.pow(1-a,1.25)*Math.min(1,a*14+0.25), cx=32, hw=32*w, g=x.createLinearGradient(cx-hw,0,cx+hw,0);
    for(let i=0;i<=8;i++){ const q=i/8, e=Math.cos((q-0.5)*Math.PI); g.addColorStop(q,"rgba(223,233,255,"+(al*Math.pow(Math.max(0,e),1.6)).toFixed(4)+")"); }
    x.fillStyle=g; x.fillRect(cx-hw,y,hw*2,1); }
  return c;
}
/* the sprite sheet the glow shader reads, four cells of 128 (u 0..0.25 ...): 0 the soft light, 1 the star, 2 the halo, 3 the shaft */
export function glowSheet(){
  const c=canvas(512,128), x=c.getContext("2d"); x.drawImage(softTex().image,0,0,128,128); x.drawImage(starTex().image,128,0,128,128); x.drawImage(haloTex(),256,0,128,128); x.drawImage(coneTex(),384,0,128,128);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}

/* ---------------- props: the start gate's and the finish arch's banners (one texture: a white block for the plain steel, the two banners) ---------------- */
export const PROPS={w:1024,h:512,white:[0,480,32,32],gate:[0,32,1024,96],finish:[0,128,1024,96],ban:[[0,240,240,230],[256,240,240,230],[512,240,240,230],[768,240,240,230]]};
/* the uv rectangle (u0, v0, u1, v1) of a region of the props texture (v up) */
export function propsUV(r){ return [r[0]/PROPS.w,1-(r[1]+r[3])/PROPS.h,(r[0]+r[2])/PROPS.w,1-r[1]/PROPS.h]; }
/* Reduce effects (the Stick): the props texture is drawn at half size (the art is laid out in 1024 x 512 design units) */
function loMode(){ try{ const d=document.documentElement; return d.getAttribute("data-effects")==="reduced"||d.getAttribute("data-motion")==="reduce"; }catch(e){ return false; } }
const PTEX=[null,null];
export function propsTex(){
  const lo=loMode()?1:0; if(PTEX[lo]) return PTEX[lo];
  const sc=lo?0.5:1, c=canvas(PROPS.w*sc,PROPS.h*sc), x=c.getContext("2d"), B=BRAND, R=rngf(88); x.scale(sc,sc);
  x.fillStyle="#ffffff"; x.fillRect(0,0,PROPS.w,PROPS.h);   /* white everywhere but the art: the plain steel samples it (uv 0,0 is its bottom-left corner) */
  /* the gate banner: war red with the black slash, MOTOCROSS WAR, the gold START */
  let r=PROPS.gate; x.save(); x.beginPath(); x.rect(r[0],r[1],r[2],r[3]); x.clip(); x.translate(r[0],r[1]);
  let g=x.createLinearGradient(0,0,0,r[3]); g.addColorStop(0,"#ff4a3c"); g.addColorStop(1,"#a80f18"); x.fillStyle=g; x.fillRect(0,0,r[2],r[3]);
  x.fillStyle=B.night; x.beginPath(); x.moveTo(0,0); x.lineTo(260,0); x.lineTo(210,r[3]); x.lineTo(0,r[3]); x.fill();
  x.fillStyle=B.gold; x.beginPath(); x.moveTo(760,0); x.lineTo(1024,0); x.lineTo(1024,r[3]); x.lineTo(710,r[3]); x.fill();
  words(x,"MOTOCROSS WAR",500,50,66,B.white,"#3a0509",0.22,null,440); words(x,"START",868,50,64,B.night,null,0.22,null,230); words(x,"WAR",110,52,62,B.red,B.white,0.22,null,150);
  worn(x,r[2],r[3],R,70,"#3a0509"); x.restore();
  /* the finish banner: a checkered band round the word FINISH */
  r=PROPS.finish; x.save(); x.beginPath(); x.rect(r[0],r[1],r[2],r[3]); x.clip(); x.translate(r[0],r[1]);
  for(let i=0;i<64;i++) for(let j=0;j<6;j++){ x.fillStyle=(i+j)%2?B.night:B.white; x.fillRect(i*16,j*16,16,16); }
  x.fillStyle=B.red; x.fillRect(250,12,524,72); x.strokeStyle=B.white; x.lineWidth=4; x.strokeRect(250,12,524,72); words(x,"FINISH",512,50,64,B.white,"#3a0509",0.2,null,480);
  x.restore();
  /* four tall banners (drawn in a 120 x 230 design space, stretched 2x across: they hang 3.2 m x 6 m): they hang from the roof edge of the bowl */
  const ban=[
    (g)=>{ g.addColorStop(0,"#ff4a3c"); g.addColorStop(1,"#8f0c14"); },
    (g)=>{ g.addColorStop(0,"#171b30"); g.addColorStop(1,B.night); },
    (g)=>{ g.addColorStop(0,"#ffd98a"); g.addColorStop(1,"#c4902c"); },
    (g)=>{ g.addColorStop(0,"#f0f1f3"); g.addColorStop(1,"#c0c2cc"); }];
  PROPS.ban.forEach((r,k)=>{ x.save(); x.beginPath(); x.rect(r[0],r[1],r[2],r[3]); x.clip(); x.translate(r[0],r[1]); x.scale(2,1);
    const g=x.createLinearGradient(0,0,0,230); ban[k](g); x.fillStyle=g; x.fillRect(0,0,120,230);
    if(k===0){ x.fillStyle=B.night; x.beginPath(); x.moveTo(0,0); x.lineTo(46,0); x.lineTo(0,120); x.fill(); words(x,"MOTOCROSS",60,26,19,B.white,"#3a0509",0.2,null,112); ["W","A","R"].forEach((ch,i)=>words(x,ch,60,78+i*46,56,B.white,"#3a0509",0.18)); words(x,"MAIN EVENT",60,214,15,B.gold,"#3a0509",0.2,null,112); }
    else if(k===1){ chevrons(x,0,18,120,34,3,B.red); words(x,"FULL",60,86,46,B.white,B.red,0.18,null,112); words(x,"SEND",60,138,46,B.gold,"#3a1a05",0.18,null,112); chevrons(x,0,176,120,34,3,B.red); }
    else if(k===2){ words(x,"FLAT",60,64,48,B.night,null,0.18,null,112); words(x,"OUT",60,122,52,B.red,B.white,0.18,null,112); x.fillStyle=B.night; x.fillRect(10,160,100,4); words(x,"MOTOCROSS WAR",60,192,13,B.night,null,0.2,null,110); }
    else { for(let i=0;i<8;i++) for(let j=0;j<4;j++){ x.fillStyle=(i+j)%2?B.night:B.white; x.fillRect(i*15,j*15,15,15); x.fillRect(i*15,170+j*15,15,15); } words(x,"RACE",60,86,44,B.red,B.night,0.18,null,112); words(x,"DAY",60,134,48,B.night,B.red,0.18,null,112); }
    worn(x,120,230,R,26,"#1c120c"); x.restore(); });
  const t=tex(c,false); t.anisotropy=getAniso(); PTEX[lo]=t; return t;
}
