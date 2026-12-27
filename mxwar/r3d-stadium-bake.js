/* MOTOCROSS WAR 3D - THE STADIUM'S BAKED PICTURES (package 11, owner: stadium): the pictures that are drawn ONCE in code and put on the simple shapes of the bowl (r3d-stadium-bowl.js):
   wallTex   - the wall round the floor from the dirt up to 3.2 m as one strip that repeats every 23.5 m: the ad boards (1.1 m), a second row of dark cloths with small boards (1.0 m), dark concrete with a
               railing of thin tubes, people leaning on it, an opening with black inside (1.1 m);
   suiteTex  - the glass of the suites: dark glass, every third box warm, never two neighbours alike (48 m per repeat);
   glowBake  - the sprite sheet of the lamps: a wide soft glow, a six-pointed star, a beam of haze (three tiles, 256 px each).
   Original art, no logo, no brand. Pure canvas drawing, nothing per frame. ES module. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {canvas,tex,rngf,getAniso,sstep} from "./r3d-util.js";
import {crispScale,crispMark} from "./r3d-crisp.js";   /* (crystal clear surfaces: the wall is drawn at its tier's size, 2048 px on the Fire TV, 4096 on the phones) */
const THREE=THREE_NS;
const FONT="'Arial Black', Impact, 'Helvetica Neue', Arial, system-ui, sans-serif";

/* rows of the wall strip, metres from the bottom: boards 1.1, cloths 1.0, rail 1.1 (pixels in the same ratio) */
export const WALL={m:[1.1,1.0,1.1],px:[96,88,96],top:3.2,rep:23.5,panels:8,open:5};   /* (package 11: every panel of 256 px is whole in all three rows, so the bowl can lay the panels in any order: the wall no longer repeats every 23.5 m. open: the panel with the opening) */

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
  const sc=crispScale("wall",lo), W=2048*sc, PH=96*sc, P1=88*sc, H=PH*2+P1, c=canvas(W,H), x=c.getContext("2d"), R=rngf(9137);
  x.fillStyle="#08090c"; x.fillRect(0,0,W,H);
  /* the boards at the bottom: the caller's picture, in its own coordinates (8 panels of 256 x 96) */
  x.save(); x.translate(0,PH+P1); paintBoards(x,PH); x.restore();
  /* ---- the second row: dark cloths hung on the wall, 110-230 px each (1.2-2.6 m), half of them without a word ---- */
  x.save(); x.translate(0,PH); x.beginPath(); x.rect(0,0,W,P1); x.clip(); x.scale(sc,sc);
  const base=["#1c2030","#181b26","#241c1e","#161d24","#20222a","#1a1e1c","#2a2428"], ink=["#8a8e9c","#b49a62","#9c4a44","#7e9aa8","#a8a49a"], words=["FULL SEND","BIG AIR","HOLESHOT","WHOOPS","GATE DROP","FLAT OUT","RACE DAY","MAIN EVENT"];
  let wi=0; const splits=[[256],[128,128],[100,156],[156,100],[88,168],[168,88],[120,136],[136,120]];
  for(let pn=0;pn<8;pn++){ let px=pn*256; for(const w of splits[(pn*5+3)%8]){ const col=base[(R()*base.length)|0], g=x.createLinearGradient(0,0,0,88); g.addColorStop(0,col); g.addColorStop(1,"#0a0b10");
    x.fillStyle=g; x.fillRect(px,0,w-3,88);
    for(let f=0;f<5;f++){ const fx=px+w*(0.1+0.2*f)+R()*8; x.fillStyle="rgba(255,255,255,"+(0.025+R()*0.03)+")"; x.fillRect(fx,0,3+R()*5,88); x.fillStyle="rgba(0,0,0,0.22)"; x.fillRect(fx+5,0,4+R()*6,88); }   /* the folds of the cloth */
    if(R()<0.52){ const k=(R()*ink.length)|0, ty=26+R()*30; x.globalAlpha=0.55; if(R()<0.5){ x.fillStyle=ink[k]; x.fillRect(px+8,ty+16,w-22,3); } say(x,words[wi++%words.length],px+w/2-1,ty,24,ink[k],w-26); x.globalAlpha=1; }
    else if(R()<0.35){ x.fillStyle="rgba(150,160,190,0.12)"; x.fillRect(px+6,8,w-18,5); x.fillRect(px+6,76,w-18,3); }
    x.fillStyle="#050608"; for(const gx of [px+7,px+w-12]){ x.beginPath(); x.arc(gx,5,2.2,0,7); x.fill(); }   /* the ties */
    x.fillStyle="rgba(0,0,0,0.5)"; x.fillRect(px+w-3,0,3,88); px+=w; } }
  x.restore();
  /* ---- the top row: dark concrete #1a1c20 with a railing of 5 cm tubes; people lean on it on 40 % of the length; an opening every repeat, 3 m wide, black inside ---- */
  x.save(); x.beginPath(); x.rect(0,0,W,PH); x.clip(); x.scale(sc,sc);
  let g=x.createLinearGradient(0,0,0,96); g.addColorStop(0,"#202228"); g.addColorStop(1,"#14161a"); x.fillStyle=g; x.fillRect(0,0,2048,96);
  for(let i=0;i<40;i++){ x.fillStyle="rgba(0,0,0,"+(0.1+R()*0.2)+")"; x.fillRect(R()*2048,R()*96,18+R()*60,1.5); }   /* seams and stains of the concrete */
  x.fillStyle="rgba(0,0,0,0.35)"; for(let b=0;b<2048;b+=128) x.fillRect(b,0,2,96);
  /* the people first (behind the tubes): on about 40 % of the length, in knots of two to four, each knot inside its panel */
  /* (the men behind the wall: out (eggs on coloured rectangles); the suites stay dark and empty until they get the crowd sheet's people) */
  /* the opening: black, a faint warm edge and two shapes inside (one whole panel, 2.9 m) */
  { const ox=WALL.open*256, ow=256; x.fillStyle="#020203"; x.fillRect(ox,0,ow,96); x.fillStyle="rgba(255,190,120,0.10)"; x.fillRect(ox,0,3,96); x.fillRect(ox+ow-3,0,3,96); x.fillStyle="#090a0e"; x.fillRect(ox,0,ow,10);
    x.fillStyle="rgba(255,200,130,0.14)"; x.beginPath(); x.ellipse(ox+ow*0.5,86,ow*0.32,9,0,0,7); x.fill(); x.fillStyle="#0e1014"; x.fillRect(ox+ow*0.3,48,10,48); x.fillRect(ox+ow*0.62,52,10,44); }
  /* the railing: two tubes (5 cm = 4 px) and a post every 1.5 m, a thin bright line on the top tube */
  for(const ty of [12,52]){ x.fillStyle="#0a0b0e"; x.fillRect(0,ty+3,2048,4); x.fillStyle="#3a3e4a"; x.fillRect(0,ty,2048,4); x.fillStyle="rgba(190,200,225,0.55)"; x.fillRect(0,ty,2048,1.2); }
  x.fillStyle="#1e2026"; for(let b=0;b<2048;b+=128) x.fillRect(b,10,5,86);
  x.fillStyle="#2c2f38"; x.fillRect(0,92,2048,4);
  x.restore();
  const t=tex(c,true); t.anisotropy=getAniso(); t.wrapS=THREE.RepeatWrapping; t.wrapT=THREE.ClampToEdgeWrapping; return crispMark(t);   /* (wrapT clamped: repeated, the boards' bottom row bled into the wall's top edge, a dotted coloured line once the strip is sharp) */
}

/* the glass of the suites: 12 boxes in 48 m (4 m each; the Fire TV 6 boxes in 24 m, so that its 512 px keep a person's head and shoulders in every lit box: the tier shrinks a bigger picture to 512, r3d-quality.js fitTextures).
   Dark glass #12161c, every third box warm #ffcf8f at about 40 %, never two neighbours with the same light. userData.rep: the metres of one repeat */
/* the suites' strip: 18 boxes of 4 m in six groups of three; the bowl lays the groups in a seeded order (never the same twice in a row) */
export const SUITES={bays:18,groups:6,bay:4};
export function suiteTex(lo){
  const nB=SUITES.bays, W=lo?512:2048, H=lo?64:128, c=canvas(W,H), x=c.getContext("2d"), R=rngf(6107); x.scale(W/2048,H/128);   /* (review 2: the TV's 6 boxes in 24 m lined up as a string of lamps: 12 boxes in 48 m on every tier, drawn at the TV's own 512 px) */
  const bw=2048/nB, y0=18, y1=108;
  x.fillStyle="#0a0c10"; x.fillRect(0,0,2048,128);
  /* package 11, reviews 3 and 4: six groups of three boxes (12 m each), laid round the bowl in a seeded order (r3d-stadium-bowl.js), one box in three lit and every lit room its own:
     the old 48 m strip with its four lit boxes came round again and again, a string of beads. 0 and 5 dark glass (the reflection one way or the other), 4 blinds with a screen's glow,
     1 a lit room: its brightness, its light, a screen, how many people (ROOM) */
  const plan=[1,0,5, 0,1,4, 5,0,1, 0,4,5, 1,0,1, 4,1,0], ROOM=[{k:0.52,t:[255,200,128],sc:0,np:3},{k:0.30,t:[255,196,124],sc:1,np:2},{k:0.48,t:[255,214,150],sc:0,np:2},
    {k:0.40,t:[236,232,220],sc:0,np:3},{k:0.22,t:[255,190,118],sc:0,np:1},{k:0.42,t:[250,206,150],sc:2,np:4}]; let room=0;   /* (review 2: the lit ones at gaps of 3, 2, 2 and 1 box, not one every third box like a string of lamps) */   /* every third box warm (1 warm, 3 a little dimmer), between them two kinds of dark glass that take turns, so no two neighbours are alike: 0 dark glass #12161c with a reflection, 4 dark glass with drawn blinds and a faint screen */
  for(let b=0;b<nB;b++){ const bx=b*bw, kind=plan[b], wx=bx+9, ww=bw-18;
    if(kind===0||kind===5){ const g=x.createLinearGradient(0,y0,0,y1); g.addColorStop(0,"#161b24"); g.addColorStop(0.45,"#12161c"); g.addColorStop(1,"#0b0e13"); x.fillStyle=g; x.fillRect(wx,y0,ww,y1-y0);
      x.fillStyle="rgba(120,150,200,"+(kind===5?0.07:0.10)+")"; x.beginPath(); if(kind===0){ x.moveTo(wx,y0); x.lineTo(wx+ww*0.38,y0); x.lineTo(wx+ww*0.1,y1); x.lineTo(wx,y1); } else { x.moveTo(wx+ww,y0); x.lineTo(wx+ww*0.55,y0); x.lineTo(wx+ww*0.8,y1); x.lineTo(wx+ww,y1); } x.fill();   /* a faint reflection in the glass */
      x.fillStyle="#1d222c"; for(let m=1;m<4;m++) x.fillRect(wx+ww*m/4-1,y0,2.5,y1-y0); x.fillRect(wx,y0+(y1-y0)*0.62,ww,2); }   /* the mullions and the rail inside: the glass is never one flat colour */
    else if(kind===4){ x.fillStyle="#0e1116"; x.fillRect(wx,y0,ww,y1-y0); x.fillStyle="rgba(60,70,90,0.35)"; for(let s=y0+4;s<y1;s+=7) x.fillRect(wx,s,ww,2);   /* blinds */
      const sx=wx+ww*(0.15+R()*0.5); x.fillStyle="rgba(90,130,190,0.22)"; x.fillRect(sx,y0+30,ww*0.22,16); }   /* the cold light of a screen through them */
    else { const RM=ROOM[room++%ROOM.length], k=RM.k*(0.94+R()*0.12), tone=RM.t, C=(f,al)=>"rgba("+(tone[0]*k*f|0)+","+(tone[1]*k*f|0)+","+(tone[2]*k*f|0)+","+(al==null?1:al)+")";
      /* a lit box is a room: the back wall lit from the ceiling, three spots, maybe a screen, people at the front over the counter, a sheen on the glass and a mullion (it was a blank cream card in the long lenses) */
      const g=x.createLinearGradient(0,y0,0,y1); g.addColorStop(0,C(1.3)); g.addColorStop(0.35,C(1.0)); g.addColorStop(0.75,C(0.62)); g.addColorStop(1,C(0.35)); x.fillStyle=g; x.fillRect(wx,y0,ww,y1-y0);
      for(let q=0;q<3;q++){ const sx=wx+ww*(0.18+0.32*q)+(R()-0.5)*8, gg=x.createRadialGradient(sx,y0+3,0,sx,y0+3,26); gg.addColorStop(0,"rgba(255,226,178,"+(0.38+0.2*k).toFixed(2)+")"); gg.addColorStop(1,"rgba(255,222,170,0)"); x.fillStyle=gg; x.fillRect(sx-26,y0,52,30); }
      if(RM.sc){ const sw2=ww*(RM.sc===2?0.42:0.2), sx=wx+ww*(0.12+R()*(0.8-sw2/ww)); x.fillStyle="rgba(20,22,30,0.9)"; x.fillRect(sx-1,y0+15,sw2+2,RM.sc===2?22:15); x.fillStyle="rgba(110,160,225,"+(RM.sc===2?0.75:0.6)+")"; x.fillRect(sx,y0+16,sw2,RM.sc===2?20:13); }
      for(let p=0,np=RM.np;p<np;p++){ const px=wx+ww*(0.08+R()*0.84), h=40+R()*12, top=y1-26-h*0.42+R()*4; x.fillStyle="rgba(16,12,14,0.92)"; x.beginPath(); x.ellipse(px,top,h*0.1,h*0.12,0,0,7); x.fill(); x.beginPath(); x.ellipse(px,top+h*0.3,h*0.2,h*0.2,0,Math.PI,0); x.fill(); x.fillRect(px-h*0.2,top+h*0.3,h*0.4,h*0.3); }
      x.fillStyle="#120f10"; x.fillRect(wx,y1-26,ww,26); x.fillStyle=C(0.9,0.5); x.fillRect(wx,y1-27,ww,1.5);
      x.fillStyle="rgba(255,255,255,0.05)"; x.beginPath(); x.moveTo(wx+ww*0.55,y0); x.lineTo(wx+ww*0.8,y0); x.lineTo(wx+ww*0.5,y1); x.lineTo(wx+ww*0.25,y1); x.fill();
      x.fillStyle="rgba(14,16,21,0.9)"; x.fillRect(wx+ww*0.5-1.5,y0,3,y1-y0); }
    x.fillStyle="#0e1015"; x.fillRect(bx-4,y0-3,8,y1-y0+6); }   /* the posts */
  x.fillStyle="#1b1d24"; x.fillRect(0,y1,2048,128-y1); x.fillStyle="rgba(150,158,180,0.22)"; x.fillRect(0,y1,2048,2); x.fillStyle="#0f1116"; x.fillRect(0,0,2048,y0-3);
  const t=tex(c,true); t.anisotropy=getAniso(); t.wrapS=THREE.RepeatWrapping; t.wrapT=THREE.ClampToEdgeWrapping; t.userData.rep=nB*SUITES.bay; return t;
}

/* the sprite sheet of the lamps, six tiles of 256 px side by side: 0 the wide glow of a bank (and of a bulb), 1 a six-pointed star, 2 a cone of haze (the bank at the bottom, v 0), 3 a puff of smoke and dust,
   4 a broad even veil (the air under the roof), 5 a line of twelve step lights up an aisle (only its middle 8 px column is read: a thin sprite keeps its dots in the small mipmaps). White: the instance colour tints it. userData.lin: the sprites' shader writes the colour as it is and the blending multiplies it by the alpha once, so a tile's
   alpha IS the share of the light it gives at that place (r3d-stadium-bowl.js glowSprites). Made once a page, pixel by pixel; every tile is 0 along its border (no bleeding into the next one in the small mipmaps). */
let SHEET=null;
export function glowBake(){
  if(SHEET) return SHEET;
  const S=256, N=7, c=canvas(S*N,S), x=c.getContext("2d"), id=x.createImageData(S*N,S), d=id.data, R=rngf(4049);
  const put=(tile,i,j,a)=>{ const p=(j*S*N+tile*S+i)*4; d[p]=255; d[p+1]=255; d[p+2]=255; d[p+3]=Math.max(0,Math.min(255,Math.round(a*255))); };
  /* a value noise for the smoke (tiles round its own 256 px) */
  const G=32, gv=new Float32Array(G*G); for(let k=0;k<G*G;k++) gv[k]=R();
  const vn=(u,v,f)=>{ const X=u*f, Y=v*f, i0=Math.floor(X), j0=Math.floor(Y), fx=X-i0, fy=Y-j0, sx=fx*fx*(3-2*fx), sy=fy*fy*(3-2*fy), m=n=>((n%f)+f)%f, g=(i,j)=>gv[(m(j)%G)*G+(m(i)%G)];
    const a=g(i0,j0)+(g(i0+1,j0)-g(i0,j0))*sx, b=g(i0,j0+1)+(g(i0+1,j0+1)-g(i0,j0+1))*sx; return a+(b-a)*sy; };
  for(let j=0;j<S;j++) for(let i=0;i<S;i++){
    const u=(i+0.5)/S, v=1-(j+0.5)/S, px=u*2-1, py=v*2-1, r=Math.hypot(px,py);
    /* 0: the glow as a lens sees it in haze: a sharp hot core, a bloom about twice the bank's size and a thin veil that runs out at the edge (the veil was half of it: many of them lifted the whole sky to grey) */
    put(0,i,j,r>=1?0:(0.38*Math.exp(-r/0.045)+0.30*Math.exp(-r/0.2)+0.32*Math.pow(1-r,1.5))*(1-sstep(0.88,1,r)));   /* (package 11, review 3: more of the glow out at three to six times the bank, so it reads as a soft glow many times the lamp) */
    /* 1: the star: three thin rays through the middle at 60 degrees (a six-pointed star) with a faint wider sheen, fading to the edge, and a small hot core */
    { let s=0; for(let k=0;k<3;k++){ const an=k*Math.PI/3+0.12, ca=Math.cos(an), sa=Math.sin(an), along=Math.abs(px*ca+py*sa), across=Math.abs(-px*sa+py*ca)*S/2, len=k===0?1.0:0.86;
        if(along<len) s=Math.max(s,(Math.exp(-across*across/(2*2.4*2.4))+0.25*Math.exp(-across*across/(2*8*8)))*Math.pow(1-along/len,2.4)); }   /* (short rays: long spikes looked like a filter) */
      const core=r<0.14?Math.pow(1-r/0.14,2):0; put(1,i,j,Math.min(1,s*0.85+core)); }
    /* 2: the cone of haze: soft across (u), brightest just below the bank (v 0) and gone at the far end; a soft start so it never begins with an edge */
    { const ac=Math.exp(-(px/0.45)*(px/0.45))*Math.max(0,1-px*px), t=Math.min(1,v/0.08), al=Math.pow(1-v,1.6)*t*t*(3-2*t); put(2,i,j,ac*al*1.25); }   /* (review 2: the cones read as hard grey slabs where their far end cut into the stands: softer at the sides, little left at the far end) */
    /* 3: a puff of smoke and dust: soft round, its inside gently torn by the noise */
    { const n=0.55*vn(u,v,4)+0.30*vn(u+0.37,v+0.61,8)+0.15*vn(u+0.11,v+0.83,16), m=r>=1?0:Math.pow(1-r*r,2.0), k=Math.min(1,Math.max(0,(n-0.25)/0.5)); put(3,i,j,m*(0.25+0.75*k*k*(3-2*k))); }
    /* 4: the veil: broad and even, soft to its edge */
    put(4,i,j,r>=1?0:Math.pow(1-r*r,1.5));
    /* 5: the step lights: twelve small dots up the middle column (8 px wide, soft across), none at the ends */
    { const dx=i+0.5-S/2; let s=0; if(Math.abs(dx)<4.5) for(let k=0;k<12;k++){ const dv=(v-(k+0.5)/12)*S; s=Math.max(s,Math.exp(-dv*dv/(2*2.4*2.4))); } put(5,i,j,s*Math.exp(-dx*dx/4)); }
    /* 6: the halo of a bank in the haze (package 11, review 5): one smooth slope from the middle to the edge, no core. The TV's film curve is applied to every sprite on its own
       and presses faint light down (about as its 1.55th power), so the slope is flatter here than the halo is to be seen: through the curve it reads as a glow 10 times the bank */
    put(6,i,j,r>=1?0:Math.pow(1-r,1.7)*(1-sstep(0.9,1,r)));
  }
  x.putImageData(id,0,0);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.userData.tiles=N; t.userData.lin=true; SHEET=t; return t;
}
