/* MOTOCROSS WAR 3D - THE STADIUM'S BAKED PICTURES (package 11, owner: stadium): the pictures that are drawn ONCE in code and put on the simple shapes of the bowl (r3d-stadium-bowl.js):
   wallTex   - the wall round the floor from the dirt up to 3.2 m as one strip that repeats every 23.5 m: the ad boards (1.1 m), a second row of dark cloths with small boards (1.0 m), dark concrete with a
               railing of thin tubes, people leaning on it, an opening with black inside (1.1 m);
   suiteTex  - the glass of the suites: dark glass, every third box warm, never two neighbours alike (48 m per repeat);
   glowBake  - the sprite sheet of the lamps: a wide soft glow, a six-pointed star, a beam of haze (three tiles, 256 px each).
   Original art, no logo, no brand. Pure canvas drawing, nothing per frame. ES module. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {canvas,tex,rngf,getAniso} from "./r3d-util.js";
const THREE=THREE_NS;
const FONT="'Arial Black', Impact, 'Helvetica Neue', Arial, system-ui, sans-serif";

/* rows of the wall strip, metres from the bottom: boards 1.1, cloths 1.0, rail 1.1 (pixels in the same ratio) */
export const WALL={m:[1.1,1.0,1.1],px:[96,88,96],top:3.2,rep:23.5};

function say(x,txt,cx,cy,size,fill,maxW){ x.save(); x.font="900 "+size+"px "+FONT; const w=x.measureText(txt).width; if(maxW&&w>maxW) size=size*maxW/w; x.translate(cx,cy); x.transform(1,0,-0.18,1,0,0); x.font="900 "+size+"px "+FONT; x.textAlign="center"; x.textBaseline="middle"; x.fillStyle=fill; x.fillText(txt,0,0); x.restore(); }
/* one person seen from the front behind a rail: a head, shoulders and chest in dull real clothes, a face lit a little; (cx, the rail's top y, h = how high the person is) */
function leaner(x,cx,top,h,R){
  const cloth=["#1c2230","#2a2524","#33383f","#4a2c2a","#26352f","#3b3a46","#1a1c22","#4d4a44","#2d3b55","#5a3a30"][(R()*10)|0], skin=["#7a5a48","#a07a62","#5a3f34","#c0987c","#8a6650"][(R()*5)|0];
  const sw=h*0.62, hr=h*0.15;
  x.fillStyle=cloth; x.beginPath(); x.moveTo(cx-sw/2,top+h); x.lineTo(cx-sw/2,top+h*0.42); x.quadraticCurveTo(cx-sw*0.45,top+h*0.30,cx,top+h*0.30); x.quadraticCurveTo(cx+sw*0.45,top+h*0.30,cx+sw/2,top+h*0.42); x.lineTo(cx+sw/2,top+h); x.fill();
  x.fillStyle=skin; x.beginPath(); x.ellipse(cx,top+h*0.19,hr*0.85,hr,0,0,7); x.fill();
  x.fillStyle=R()<0.5?"#14110f":"#3a2a1e"; x.beginPath(); x.ellipse(cx,top+h*0.19-hr*0.35,hr*0.9,hr*0.62,0,Math.PI,0); x.fill();   /* hair or a cap */
  if(R()<0.42){ x.fillStyle="#0c0d10"; x.fillRect(cx+hr*0.6,top+h*0.08,hr*0.9,hr*1.4); x.fillStyle="rgba(150,190,255,0.55)"; x.fillRect(cx+hr*0.8,top+h*0.12,hr*0.5,hr*0.8); }   /* a phone held up */
}
/* the wall strip: one canvas, three rows. PW = width of one board panel (the old strip is 8 of them) */
export function wallTex(lo,paintBoards){
  const sc=lo?0.5:1, W=2048*sc, PH=96*sc, P1=88*sc, H=PH*2+P1, c=canvas(W,H), x=c.getContext("2d"), R=rngf(9137);
  x.fillStyle="#08090c"; x.fillRect(0,0,W,H);
  /* the boards at the bottom: the caller's picture, in its own coordinates (8 panels of 256 x 96) */
  x.save(); x.translate(0,PH+P1); paintBoards(x,PH); x.restore();
  /* ---- the second row: dark cloths hung on the wall, 110-230 px each (1.2-2.6 m), half of them without a word ---- */
  x.save(); x.translate(0,PH); x.beginPath(); x.rect(0,0,W,P1); x.clip(); x.scale(sc,sc);
  const base=["#1c2030","#181b26","#241c1e","#161d24","#20222a","#1a1e1c","#2a2428"], ink=["#8a8e9c","#b49a62","#9c4a44","#7e9aa8","#a8a49a"], words=["FULL SEND","BIG AIR","HOLESHOT","WHOOPS","MX WAR","FLAT OUT","RACE DAY","MAIN EVENT"];
  let px=0, wi=0;
  while(px<2048){ const w=110+((R()*120)|0), col=base[(R()*base.length)|0], g=x.createLinearGradient(0,0,0,88); g.addColorStop(0,col); g.addColorStop(1,"#0a0b10");
    x.fillStyle=g; x.fillRect(px,0,w-3,88);
    for(let f=0;f<5;f++){ const fx=px+w*(0.1+0.2*f)+R()*8; x.fillStyle="rgba(255,255,255,"+(0.025+R()*0.03)+")"; x.fillRect(fx,0,3+R()*5,88); x.fillStyle="rgba(0,0,0,0.22)"; x.fillRect(fx+5,0,4+R()*6,88); }   /* the folds of the cloth */
    if(R()<0.52){ const k=(R()*ink.length)|0, ty=26+R()*30; x.globalAlpha=0.55; if(R()<0.5){ x.fillStyle=ink[k]; x.fillRect(px+8,ty+16,w-22,3); } say(x,words[wi++%words.length],px+w/2-1,ty,24,ink[k],w-26); x.globalAlpha=1; }
    else if(R()<0.35){ x.fillStyle="rgba(150,160,190,0.12)"; x.fillRect(px+6,8,w-18,5); x.fillRect(px+6,76,w-18,3); }
    x.fillStyle="#050608"; for(const gx of [px+7,px+w-12]){ x.beginPath(); x.arc(gx,5,2.2,0,7); x.fill(); }   /* the ties */
    x.fillStyle="rgba(0,0,0,0.5)"; x.fillRect(px+w-3,0,3,88); px+=w; }
  x.restore();
  /* ---- the top row: dark concrete #1a1c20 with a railing of 5 cm tubes; people lean on it on 40 % of the length; an opening every repeat, 3 m wide, black inside ---- */
  x.save(); x.beginPath(); x.rect(0,0,W,PH); x.clip(); x.scale(sc,sc);
  let g=x.createLinearGradient(0,0,0,96); g.addColorStop(0,"#202228"); g.addColorStop(1,"#14161a"); x.fillStyle=g; x.fillRect(0,0,2048,96);
  for(let i=0;i<40;i++){ x.fillStyle="rgba(0,0,0,"+(0.1+R()*0.2)+")"; x.fillRect(R()*2048,R()*96,18+R()*60,1.5); }   /* seams and stains of the concrete */
  x.fillStyle="rgba(0,0,0,0.35)"; for(let b=0;b<2048;b+=146) x.fillRect(b,0,2,96);
  /* the people first (behind the tubes): on 40 % of the length, in knots of two to four */
  let lx=40; while(lx<2048-60){ if(R()<0.4){ const n=2+((R()*3)|0); for(let k=0;k<n;k++){ const h=64+R()*18; leaner(x,lx+k*(26+R()*10),30-R()*4,h,R); } lx+=n*34+60; } else lx+=80+R()*140; }
  /* the opening: black, a faint warm edge and two shapes inside */
  { const ox=1290, ow=262; x.fillStyle="#020203"; x.fillRect(ox,0,ow,96); x.fillStyle="rgba(255,190,120,0.10)"; x.fillRect(ox,0,3,96); x.fillRect(ox+ow-3,0,3,96); x.fillStyle="#090a0e"; x.fillRect(ox,0,ow,10);
    x.fillStyle="rgba(255,200,130,0.14)"; x.beginPath(); x.ellipse(ox+ow*0.5,86,ow*0.32,9,0,0,7); x.fill(); x.fillStyle="#0e1014"; x.fillRect(ox+ow*0.3,48,10,48); x.fillRect(ox+ow*0.62,52,10,44); }
  /* the railing: two tubes (5 cm = 4 px) and a post every 1.5 m, a thin bright line on the top tube */
  for(const ty of [12,52]){ x.fillStyle="#0a0b0e"; x.fillRect(0,ty+3,2048,4); x.fillStyle="#3a3e4a"; x.fillRect(0,ty,2048,4); x.fillStyle="rgba(190,200,225,0.55)"; x.fillRect(0,ty,2048,1.2); }
  x.fillStyle="#1e2026"; for(let b=0;b<2048;b+=131) x.fillRect(b,10,5,86);
  x.fillStyle="#2c2f38"; x.fillRect(0,92,2048,4);
  x.restore();
  const t=tex(c,true); t.anisotropy=getAniso(); t.wrapS=THREE.RepeatWrapping; return t;
}

/* the glass of the suites: 12 boxes in 48 m (4 m each). Dark glass #12161c, every third box warm #ffcf8f at about 40 %, a few cool ones, never two neighbours with the same light */
export function suiteTex(lo){
  const sc=lo?0.5:1, W=2048*sc, H=128*sc, c=canvas(W,H), x=c.getContext("2d"), R=rngf(6107); x.scale(sc,sc);
  const bw=2048/12, y0=18, y1=108;
  x.fillStyle="#0a0c10"; x.fillRect(0,0,2048,128);
  const plan=[1,0,2,0,0,1,0,3,0,1,0,2];   /* 0 dark glass, 1 warm, 2 cool, 3 dim warm */
  for(let b=0;b<12;b++){ const bx=b*bw, kind=plan[b], wx=bx+9, ww=bw-18;
    if(kind===0){ const g=x.createLinearGradient(0,y0,0,y1); const tint=R()<0.5?"#141a24":"#10151c"; g.addColorStop(0,"#1a2230"); g.addColorStop(0.45,tint); g.addColorStop(1,"#0c1016"); x.fillStyle=g; x.fillRect(wx,y0,ww,y1-y0);
      x.fillStyle="rgba(120,150,200,0.10)"; x.beginPath(); x.moveTo(wx,y0); x.lineTo(wx+ww*0.38,y0); x.lineTo(wx+ww*0.1,y1); x.lineTo(wx,y1); x.fill(); }   /* a faint reflection in the glass */
    else { const warm=kind!==2, k=kind===3?0.22:0.40+R()*0.06, a=warm?[255,207,143]:[150,190,255], g=x.createLinearGradient(0,y0,0,y1);
      g.addColorStop(0,"rgb("+(a[0]*k*1.25|0)+","+(a[1]*k*1.25|0)+","+(a[2]*k*1.25|0)+")"); g.addColorStop(0.5,"rgb("+(a[0]*k|0)+","+(a[1]*k|0)+","+(a[2]*k|0)+")"); g.addColorStop(1,"rgb("+(a[0]*k*0.5|0)+","+(a[1]*k*0.5|0)+","+(a[2]*k*0.5|0)+")"); x.fillStyle=g; x.fillRect(wx,y0,ww,y1-y0);
      x.fillStyle="rgba(255,248,230,"+(0.14+0.1*k)+")"; x.fillRect(wx+10,y0+2,ww-20,4);   /* the ceiling light */
      if(R()<0.5){ const sx=wx+ww*(0.1+R()*0.5); x.fillStyle="rgba(120,170,230,0.55)"; x.fillRect(sx,y0+14,ww*0.25,14); }   /* a screen */
      for(let p=0,np=(R()*4)|0;p<np;p++){ const px=wx+ww*(0.1+R()*0.8), h=34+R()*10; x.fillStyle="rgba(18,14,16,0.85)"; x.beginPath(); x.ellipse(px,y1-h*0.84,h*0.1,h*0.12,0,0,7); x.fill(); x.fillRect(px-h*0.17,y1-h*0.72,h*0.34,h*0.72); } }
    x.fillStyle="#0e1015"; x.fillRect(bx-4,y0-3,8,y1-y0+6); }   /* the posts */
  x.fillStyle="#1b1d24"; x.fillRect(0,y1,2048,128-y1); x.fillStyle="rgba(150,158,180,0.22)"; x.fillRect(0,y1,2048,2); x.fillStyle="#0f1116"; x.fillRect(0,0,2048,y0-3);
  const t=tex(c,true); t.anisotropy=getAniso(); t.wrapS=THREE.RepeatWrapping; t.wrapT=THREE.ClampToEdgeWrapping; return t;
}

/* the sprite sheet of the lamps, three tiles side by side (u 0..1/3 soft glow, 1/3..2/3 six-pointed star, 2/3..1 beam of haze). The shader draws alpha * alpha (additive), so the profiles are plain falloffs. */
export function glowBake(){
  const S=256, c=canvas(S*3,S), x=c.getContext("2d");
  { const g=x.createRadialGradient(128,128,0,128,128,128); for(let i=0;i<=10;i++){ const r=i/10, a=Math.pow(1-r,2.6)*(r<0.05?1:1)+ (r<0.2?0.0:0); g.addColorStop(r,"rgba(223,233,255,"+Math.max(0,Math.min(1,a*0.92+(r<0.06?0.08:0)))+")"); } g.addColorStop(1,"rgba(223,233,255,0)"); x.fillStyle=g; x.fillRect(0,0,S,S); }
  { x.save(); x.translate(S+128,128); let g=x.createRadialGradient(0,0,0,0,0,64); g.addColorStop(0,"rgba(255,255,255,1)"); g.addColorStop(0.15,"rgba(230,238,255,0.55)"); g.addColorStop(1,"rgba(223,233,255,0)"); x.fillStyle=g; x.fillRect(-128,-128,256,256);
    for(let k=0;k<3;k++){ x.save(); x.rotate(k*Math.PI/3+0.1); const len=k===0?126:112, gg=x.createLinearGradient(-len,0,len,0); gg.addColorStop(0,"rgba(223,233,255,0)"); gg.addColorStop(0.45,"rgba(235,242,255,0.5)"); gg.addColorStop(0.5,"rgba(255,255,255,0.95)"); gg.addColorStop(0.55,"rgba(235,242,255,0.5)"); gg.addColorStop(1,"rgba(223,233,255,0)"); x.fillStyle=gg; x.beginPath(); x.ellipse(0,0,len,1.6+k*0.4,0,0,7); x.fill(); x.restore(); }
    x.restore(); }
  { x.save(); x.translate(S*2,0); for(let i=0;i<S;i++){ const u=(i+0.5)/S, e=Math.pow(1-Math.abs(u*2-1),1.7); const gg=x.createLinearGradient(0,0,0,S); for(let j=0;j<=8;j++){ const v=j/8, a=e*Math.pow(v,1.25)*0.62; gg.addColorStop(v,"rgba(223,233,255,"+a.toFixed(3)+")"); } x.fillStyle=gg; x.fillRect(i,0,1,S); } x.restore(); }   /* (the bank is at the bottom (v 0), the far end at the top fades out) */
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.userData.tiles=3; return t;
}
