/* MOTOCROSS WAR 3D — THE RACE GEAR (number 30, part A): what the riders wear and what is printed on the bikes, PAINTED BY CODE once a page (no picture file, no real brand, no real team's colours put together the way it wears them; the words
   are the game's own made-up sponsors).
   gearTexture(year, scale) -> one RGBA texture of twelve LAYOUTS (4 x 3 cells of 256 px): jersey front and back, a sleeve, a trouser leg, a boot, the helmet's side, the visor, the goggles' strap, the glove, the chin bar. It holds no colours but WEIGHTS:
   r, g, b = how much of the rider's own colour 1, 2 and 3, a = white, what is missing = black. Weights blend and shrink without any false colour, a darker weight is a baked shadow (folds, seams, the shade under the arms), and forty riders in forty
   colour ways share one texture. The rider's shader (r3d-rider-apparel.js) finds the place on it from the rest pose (the model has no UV map).
   The layouts carry the years: until 1985 plain jerseys, padded stripes and leather boots; 1986 to 1995 the loud ones; from 1996 printed patterns.
   gearOf(R, year) -> what this rider wears: {lay, hel, sty (the packed number the shader reads), c: [three colours, linear], num (the colours of the number on it)}: from his name, his number and his make alone: the same man wears the same gear
   in every race of a year, the first riders of a make wear one team's design, everybody else his own mix.
   liveryTexture(year, scale) -> the bikes' graphics: four designs, the same kind of weights (1 the make's colour, 2 the accent, 3 the make's colour in the dark, white, black): both sides, the two fenders from above, the fork guards. */
import {gearWords} from "./r3d-era-looks.js";   /* (the words of the time on the gear) */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {canvas,lin} from "./r3d-util.js";

/* ---------------- where things are in a layout's cell (px of a 256 px cell: x, y, w, h) and how the body is laid on them (metres in the rest pose): the shader reads the same numbers ---------------- */
export const CELL=256, COLS=4, ROWS=3;
export const REG={JF:[0,0,104,112],JB:[104,0,104,112],SL:[208,0,48,112],PT:[0,112,112,144],HE:[112,112,96,96],BT:[208,112,48,96],VI:[112,208,48,48],ST:[160,208,96,24],GL:[160,232,48,24],CH:[208,232,48,24]};
export const MAP={JW:0.52,JT:0.57,JH:0.60,ST:0.58,SH:0.66,PT:0.045,PH:0.675,BT:-0.555,BH:0.44};
/* the numbers on the jersey: the back's box (half width, bottom, height) with the name over it, the chest's */
export const NUMB={BW:0.185,BY:0.104,BH:0.392,FW:0.100,FY:0.225,FH:0.150,FV:0.76};

const WORDS=["HOLESHOT","BIG AIR","FLAT OUT","MOTOCROSS","RACE DAY","ROOST CO","PINNED","SCRUB","WHOOPS","BERM","THROTTLE","RED DIRT"];   /* (the tester: "GATE 13" on a jersey read as his gate beside the TV's "Gate 3"; no "war": rule 2) */
const FONT="Manrope, system-ui, sans-serif";
const rng=s=>()=>{ s|=0; s=s+0x6D2B79F5|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
export function hash(s){ let h=2166136261; s=String(s); for(let i=0;i<s.length;i++) h=Math.imul(h^s.charCodeAt(i),16777619)>>>0; h^=h>>>13; h=Math.imul(h,1540483477)>>>0; return (h^h>>>15)>>>0; }

/* ---------------- a pen that writes weights: canvas A keeps colours 1, 2, 3 in r, g, b; canvas B the white in r ---------------- */
export function Pen(W,H,S){   /* (exported: the printed graphics of the older bikes, r3d-era-livery.js) */
  const mk=()=>{ const c=canvas(W*S,H*S), x=c.getContext("2d",{willReadFrequently:true}); x.fillStyle="#000"; x.fillRect(0,0,c.width,c.height); x.lineJoin="round"; x.lineCap="butt"; return x; };
  this.x=[mk(),mk()]; this.S=S; this.W=W; this.H=H; this.perm=[0,1,2];
}
Pen.prototype={
  at(ox,oy,r){ this.x.forEach(x=>{ x.save(); x.setTransform(this.S,0,0,this.S,(ox+r[0])*this.S,(oy+r[1])*this.S); x.beginPath(); x.rect(0,0,r[2],r[3]); x.clip(); }); return this; },
  end(){ this.x.forEach(x=>x.restore()); },
  /* a colour code: 1, 2, 3 the rider's own, "w" white, "k" black, a number under 1 = a grey */
  ink(c,al){ const q=al==null?1:al; let a=[0,0,0], w=0; if(c==="w") w=255; else if(c==="k") w=5; else if(c<1) w=Math.round(c*255); else a[this.perm[c-1]]=255; const s="rgba("+a.join(",")+","+q+")", t="rgba("+w+",0,0,"+q+")"; this.x[0].fillStyle=this.x[0].strokeStyle=s; this.x[1].fillStyle=this.x[1].strokeStyle=t; return this; },
  all(f){ f(this.x[0]); f(this.x[1]); return this; },
  fill(c,al){ return this.ink(c,al).all(x=>x.fillRect(0,0,300,300)); },
  rect(c,px,py,w,h,al){ return this.ink(c,al).all(x=>x.fillRect(px,py,w,h)); },
  poly(c,p,al){ return this.ink(c,al).all(x=>{ x.beginPath(); for(let i=0;i<p.length;i+=2) i?x.lineTo(p[i],p[i+1]):x.moveTo(p[i],p[i+1]); x.closePath(); x.fill(); }); },
  /* the same on both halves of a body w wide */
  duo(c,p,w,al){ this.poly(c,p,al); return this.poly(c,p.map((v,i)=>i%2?v:w-v),al); },
  line(c,p,lw,al){ return this.ink(c,al).all(x=>{ x.lineWidth=lw; x.beginPath(); for(let i=0;i<p.length;i+=2) i?x.lineTo(p[i],p[i+1]):x.moveTo(p[i],p[i+1]); x.stroke(); }); },
  bez(c,p,lw,al){ return this.ink(c,al).all(x=>{ x.lineWidth=lw; x.beginPath(); x.moveTo(p[0],p[1]); for(let i=2;i<p.length;i+=6) x.bezierCurveTo(p[i],p[i+1],p[i+2],p[i+3],p[i+4],p[i+5]); x.stroke(); }); },
  circ(c,px,py,r,al){ return this.ink(c,al).all(x=>{ x.beginPath(); x.arc(px,py,r,0,6.2832); x.fill(); }); },
  ring(c,px,py,r,lw,a0,a1,al){ return this.ink(c,al).all(x=>{ x.lineWidth=lw; x.beginPath(); x.arc(px,py,r,a0,a1); x.stroke(); }); },
  /* a word set to a width: o = {rot, k (skew), edge (a code), ew} */
  word(c,t,px,py,w,h,o){ o=o||{}; this.all(x=>{ x.save(); x.translate(px,py); if(o.rot) x.rotate(o.rot); x.transform(1,0,o.k==null?-0.18:o.k,1,0,0); x.font="900 40px "+FONT; x.textAlign="center"; x.textBaseline="middle"; const m=x.measureText(t).width||1; x.scale(w/m,h/29); });
    if(o.edge!=null) this.ink(o.edge).all(x=>{ x.lineWidth=o.ew||9; x.strokeText(t,0,2); }); this.ink(c).all(x=>{ x.fillText(t,0,2); x.restore(); }); return this; },
  fade(c,x0,y0,x1,y1,px,py,w,h,a0,a1){ this.ink(c); this.all(x=>{ const col=x.fillStyle, m=/(\d+), ?(\d+), ?(\d+)/.exec(col), rgb=m?m[1]+","+m[2]+","+m[3]:[1,3,5].map(i=>parseInt(col.slice(i,i+2),16)).join(","), g=x.createLinearGradient(x0,y0,x1,y1); g.addColorStop(0,"rgba("+rgb+","+(a0==null?0:a0)+")"); g.addColorStop(1,"rgba("+rgb+","+(a1==null?1:a1)+")"); x.fillStyle=g; x.fillRect(px,py,w,h); }); return this; },
  /* baked light and dark: a soft dark crease (black over everything) with a light edge beside it (white added) */
  crease(p,lw,al,dx,dy){ for(let k=3;k>0;k--) this.bez("k",p,lw*(0.45+0.55*(k-1)),al*0.42); const q=p.map((v,i)=>v+(i%2?(dy==null?lw*0.9:dy):(dx||0))), x=this.x[1]; x.save(); x.globalCompositeOperation="lighter"; x.strokeStyle="rgba(255,0,0,"+(al*0.16)+")"; x.lineWidth=lw*0.9; x.beginPath(); x.moveTo(q[0],q[1]); for(let i=2;i<q.length;i+=6) x.bezierCurveTo(q[i],q[i+1],q[i+2],q[i+3],q[i+4],q[i+5]); x.stroke(); x.restore(); return this; },
  /* number 30, second round: a FOLD of loose cloth along a curve (x0,y0, two handles, x1,y1): sharp and dark on one side, running out softly on the other (w px wide at its middle, w < 0 = to the other side), thin at both ends, a light ridge on the sharp side */
  fold(q,w,al){ const N=10, C=[], S=[]; for(let i=0;i<=N;i++){ const t=i/N, u=1-t, x=u*u*u*q[0]+3*u*u*t*q[2]+3*u*t*t*q[4]+t*t*t*q[6], y=u*u*u*q[1]+3*u*u*t*q[3]+3*u*t*t*q[5]+t*t*t*q[7], dx=3*(u*u*(q[2]-q[0])+2*u*t*(q[4]-q[2])+t*t*(q[6]-q[4])), dy=3*(u*u*(q[3]-q[1])+2*u*t*(q[5]-q[3])+t*t*(q[7]-q[5])), l=Math.hypot(dx,dy)||1, m=Math.pow(Math.sin(Math.PI*(0.06+0.90*t)),0.8); C.push([x,y,-dy/l*m,dx/l*m]); }
    const cres=k=>{ const v=[]; C.forEach(c=>v.push(c[0]-c[2]*0.4,c[1]-c[3]*0.4)); for(let i=N;i>=0;i--){ const c=C[i]; v.push(c[0]+c[2]*k,c[1]+c[3]*k); } return v; };
    for(let j=1;j<=6;j++) this.poly("k",cres(w*Math.pow(j/6,1.5)),al*0.24);
    const v=cres(-w*0.42), x=this.x[1]; x.save(); x.globalCompositeOperation="lighter"; x.fillStyle="rgba(255,0,0,"+(al*0.045)+")"; x.beginPath(); for(let i=0;i<v.length;i+=2) i?x.lineTo(v[i],v[i+1]):x.moveTo(v[i],v[i+1]); x.fill(); x.restore(); return this; },
  bytes(){ const w=this.W*this.S, h=this.H*this.S, A=this.x[0].getImageData(0,0,w,h).data, B=this.x[1].getImageData(0,0,w,h).data; for(let i=0;i<A.length;i+=4) A[i+3]=B[i]; return new Uint8Array(A.buffer); },
  texture(aniso){ const w=this.W*this.S, h=this.H*this.S;
    const t=new THREE.DataTexture(this.bytes(),w,h,THREE.RGBAFormat,THREE.UnsignedByteType); t.colorSpace=THREE.NoColorSpace; t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping; t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.anisotropy=aniso||1; t.needsUpdate=true; return t; }
};

/* ---------------- THE JERSEYS: (p, back, W words, r) on 104 x 112 (the middle at x 52, the shoulders at y 14, the chest's number 36..64, the back's 19..81, the waist at y 84, the hem at y 106; the arms' seams at x 8 and 96) ---------------- */
const chest=(p,b,c,t,edge)=>{ if(!b) p.word(c,t,52,30,t.length>9?46:38,6.5,edge!=null?{edge:edge}:null); else p.word(c,t,52,91,t.length>9?40:32,6,null); };
const collar=(p,b,c)=>p.poly(c,b?[34,0,70,0,64,9,40,9]:[32,0,72,0,60,12,52,16,44,12]);
const J_NEW=[
  (p,b,W)=>{ p.fill(1); p.duo(2,[0,0,34,0,22,20,8,44,0,60],104); p.duo(3,[34,0,38,0,25,21,10,47,0,66,0,60,8,44,22,20],104); p.duo(2,[0,70,10,78,22,112,0,112],104); p.duo(3,[10,78,13,78,26,112,22,112],104); chest(p,b,2,W[0]); collar(p,b,3); },
  (p,b,W)=>{ p.fill(1); p.poly(2,[0,112,0,78,104,b?70:18,104,b?112:58,40,112]); p.poly(3,[0,78,0,71,104,b?63:11,104,b?70:18]); p.poly("w",[0,69,0,67,104,b?59:7,104,b?61:9]); p.poly("k",[40,112,104,b?100:58,104,112]); chest(p,b,b?"w":2,W[1]); collar(p,b,2); },
  (p,b,W)=>{ p.fill(1); for(let k=0;k<3;k++){ const y=(b?80:64)+k*13; p.poly(k%2?3:2,[0,y-14,52,y+12,104,y-14,104,y-5+k,52,y+21+k,0,y-5+k]); } p.duo("k",[0,0,20,0,10,26,6,60,0,70],104); chest(p,b,2,W[2]); collar(p,b,2); },
  (p,b,W)=>{ p.fill(1); p.fade(2,0,b?66:44,0,104,0,b?66:44,104,70); for(let k=0;k<9;k++) p.rect(1,0,60+k*5.6+(b?10:0),104,2.6-k*0.26); p.duo(3,[0,0,24,0,16,8,5,30,0,36],104); chest(p,b,3,W[3],"k"); collar(p,b,3); },
  (p,b,W)=>{ p.fill(1); p.rect(2,b?0:52,0,52,112); p.rect(3,49,0,6,112); if(b) p.poly(1,[16,16,88,16,88,82,16,82]); p.rect("k",0,96,104,16); p.rect("w",0,94,104,2); chest(p,b,"w",W[4],"k"); collar(p,b,"k"); },
  (p,b,W)=>{ p.fill(1); p.duo(2,[0,30,14,40,24,74,18,112,0,112],104); p.duo("w",[0,26,16,38,27,74,21,112,18,112,24,74,14,40,0,30],104); if(!b){ p.rect(3,0,20,104,16); p.rect("k",0,36,104,2.4); p.rect("k",0,17.6,104,2.4); } else { p.rect(3,0,84,104,13); p.rect("k",0,82,104,2); } p.word(b?1:"w",W[5],52,b?90.5:28,46,8,{edge:"k"}); collar(p,b,2); },
  (p,b,W,r)=>{ p.fill(1); for(let k=0;k<26;k++){ const x=r()*104, y=(b?74:58)+r()*46, s=7+r()*18, a=-0.5+r()*0.4; p.poly([2,3,"k",2,"w"][k%5],[x,y,x+s*Math.cos(a),y+s*Math.sin(a),x+s*0.35,y+s*0.42]); } p.duo("k",[0,0,30,0,18,16,6,40,0,48],104); p.duo(3,[30,0,33,0,20,18,8,43,0,53,0,48,6,40,18,16],104); chest(p,b,2,W[6]); collar(p,b,3); },
  (p,b,W)=>{ p.fill(1); for(let k=0;k<7;k++){ const y=(b?82:66)+k*6.4, w=104-k*11; p.poly(k%3===1?3:2,[104,y,104-w,y+1.4,104-w+6,y+4.4,104,y+4.4]); } p.poly(2,[0,0,104,0,104,7,0,20]); p.poly(3,[0,20,104,7,104,9.5,0,23]); chest(p,b,b?"w":2,W[7],b?"k":null); collar(p,b,1); },
  (p,b,W,r)=>{ p.fill(1); for(let k=0;k<15;k++){ const x=r()*104, y=r()*112, s=9+r()*12; if(x>18&&x<86&&y>10&&y<84) continue; const q=[]; for(let j=0;j<9;j++){ const a=j/9*6.283, d=s*(0.6+0.6*r()); q.push(x+Math.cos(a)*d*1.5,y+Math.sin(a)*d*0.7); } p.poly(k%3?2:"k",q); } p.rect(3,0,b?84:66,104,3); p.rect("k",0,104,104,8); chest(p,b,3,W[8]); collar(p,b,"k"); },
  (p,b,W)=>{ p.fill(1); const y0=b?86:72; for(let j=0;j<6;j++) for(let i=0;i<15;i++) if((i+j)%2){ const s=7.2*(0.35+0.65*j/5); p.rect(j>3?3:2,i*7.2+(7.2-s)/2,y0+j*6.6,s,s*0.92); } p.duo(2,[0,0,28,0,28,6,12,18,6,64,0,66],104); p.duo("w",[28,6,31,6,14.5,20,8.5,66,6,64,12,18],104); chest(p,b,3,W[9]); collar(p,b,2); },
  (p,b,W)=>{ p.fill("k"); p.duo(1,[0,0,40,0,40,10,20,34,16,112,0,112],104); p.duo(3,[40,10,43,11,23,35,19,112,16,112,20,34],104); p.duo(3,[7,40,9,40,7,100,5,100],104); p.rect(3,30,b?84:68,44,2); chest(p,b,"w",W[10]); collar(p,b,3); },
  (p,b,W)=>{ p.fill(1); const y=b?80:44; p.rect(2,0,y,104,20); p.rect(3,0,y+5,104,10); p.rect("w",0,y-2.4,104,2.4); p.rect("w",0,y+20,104,2.4); p.duo(2,[0,0,18,0,8,18,0,30],104); if(!b) p.rect(1,28,33,48,33); chest(p,b,2,W[11]); collar(p,b,2); }
];
/* until 1985: a plain knit jersey: a stripe, a big word, a coloured yoke */
const J_OLD=[
  (p,b,W)=>{ p.fill(1); p.rect(2,0,b?84:20,104,13); if(!b) p.word(1,W[0],52,26.5,56,8,{k:0}); else p.word(1,W[0],52,90.5,46,7,{k:0}); p.rect(3,0,b?82:18,104,2); p.rect(3,0,b?97:33,104,2); collar(p,b,2); },
  (p,b)=>{ p.fill(1); p.rect(2,0,0,104,b?16:26); p.rect(3,0,b?16:26,104,4); collar(p,b,1); },
  (p,b,W)=>{ p.fill(1); if(!b) p.word(2,W[2],52,28,62,11,{k:0,edge:3,ew:4}); else p.word(2,W[2],52,92,50,8,{k:0}); p.duo(2,[0,0,10,0,6,112,0,112],104); collar(p,b,2); },
  (p,b)=>{ p.fill(1); for(let k=0;k<3;k++) p.rect(k===1?3:2,0,(b?82:66)+k*6,104,4.6); collar(p,b,2); },
  (p,b,W)=>{ p.fill(1); p.duo(2,[0,0,26,0,14,112,0,112],104); p.duo(3,[26,0,30,0,18,112,14,112],104); chest(p,b,2,W[4]); collar(p,b,3); },
  (p,b,W)=>{ p.fill(1); if(!b){ p.poly(2,[0,40,52,62,104,40,104,54,52,76,0,54]); p.word(2,W[5],52,28,50,8,{k:0}); } else p.rect(2,0,84,104,12); p.rect(2,0,102,104,10); collar(p,b,2); }
];
/* 1986 to 1995: the loud ones */
const J_LOUD=[
  (p,b,W,r)=>{ p.fill(1); for(let k=0;k<60;k++) p.circ([2,3,"w","k"][k%4],r()*104,(b?70:20)+r()*(b?44:92),0.8+r()*r()*5.5); p.duo(2,[0,0,30,0,10,30,0,34],104); chest(p,b,3,W[0],"k"); collar(p,b,3); },
  (p,b,W)=>{ p.fill(1); for(let k=0;k<3;k++){ const y=(b?78:56)+k*13, q=[]; for(let i=0;i<=8;i++) q.push(i*13,y+(i%2?9:0)); for(let i=8;i>=0;i--) q.push(i*13,y+8+(i%2?9:0)); p.poly([2,3,"k"][k],q); } p.rect(2,0,0,104,15); p.rect("k",0,15,104,2.5); chest(p,b,"k",W[1]); collar(p,b,3); },
  (p,b,W,r)=>{ p.fill(1); for(let k=0;k<22;k++){ const x=r()*104,y=(b?72:12)+r()*(b?40:98),s=5+r()*13,a=r()*6.28; p.poly([2,3,"w","k",2][k%5],[x+s*Math.cos(a),y+s*Math.sin(a),x+s*Math.cos(a+2.1),y+s*Math.sin(a+2.1),x+s*Math.cos(a+4.2),y+s*Math.sin(a+4.2)]); } p.word("w",W[2],52,b?90:28,60,11,{edge:"k",ew:9}); collar(p,b,2); },
  (p,b,W)=>{ p.fill(1); p.poly(2,[0,112,0,b?96:70,104,b?66:20,104,112]); p.poly(3,[0,b?96:70,30,b?72:44,34,b?84:58,104,b?56:8,104,b?66:20,40,b?92:68,36,b?82:56]); p.word("w",W[3],52,b?100:80,66,10,{edge:"k",rot:-0.28}); collar(p,b,3); },
  (p,b,W)=>{ p.fill("k"); for(let i=0;i<=8;i++) p.line(2,[i*13,b?76:0,i*13,112],1.3); for(let j=0;j<=9;j++) p.line(2,[0,(b?76:0)+j*12,104,(b?76:0)+j*12],1.3); p.duo(1,[0,0,34,0,20,30,14,112,0,112],104); p.duo(3,[34,0,38,0,24,31,18,112,14,112,20,30],104); p.word(3,W[4],52,b?92:28,56,10,{edge:"k",ew:10}); collar(p,b,1); },
  (p,b,W,r)=>{ p.fill(1); for(let k=0;k<9;k++){ const y=(b?74:10)+k*(b?4.5:11)+r()*4; p.poly([2,3,2,"w"][k%4],[0,y+8,40+r()*30,y-2+r()*4,104,y+2+r()*6,104,y+6,50,y+5+r()*4,0,y+13]); } p.duo("k",[0,0,16,0,6,40,0,60],104); chest(p,b,"w",W[5],"k"); collar(p,b,2); }
];

/* ---------------- THE SLEEVES on 48 x 112 (the outside at x 24, the front of the arm to the right; the shoulder at y 14, the elbow at y 64, the wrist at y 107) ---------------- */
const elbow=p=>p.poly("k",[8,54,15,56,17,64,15,73,8,76,4,65],0.55);
const S_NEW=[
  p=>{ p.fill(2); p.rect(3,0,44,48,2.5); p.rect(1,0,46.5,48,66); p.poly(2,[12,112,16,60,32,60,36,112]); },
  p=>{ p.fill(1); p.poly(2,[0,20,48,44,48,66,0,42]); p.poly(3,[0,42,48,66,48,71,0,47]); p.rect("k",0,92,48,20); },
  p=>{ p.fill("k"); p.poly(1,[10,0,38,0,32,112,16,112]); p.poly(2,[21,20,27,20,26,112,22,112]); },
  p=>{ p.fill(1); p.fade(2,0,40,0,104,0,40,48,72); p.rect(3,0,0,48,18); },
  p=>{ p.fill(2); p.rect("k",0,0,48,16); p.rect("w",0,36,48,5); p.rect(3,0,41,48,12); p.rect("w",0,53,48,5); },
  p=>{ p.fill(1); p.poly(2,[14,0,34,0,30,112,18,112]); p.rect(3,0,96,48,16); },
  (p,W,r)=>{ p.fill("k"); for(let k=0;k<16;k++){ const x=r()*48,y=16+r()*90,s=6+r()*12; p.poly([1,2,3,1][k%4],[x,y,x+s,y-s*0.4,x+s*0.4,y+s*0.6]); } },
  p=>{ p.fill(1); for(let k=0;k<4;k++) p.poly(k%3===1?3:2,[8,26+k*11,38,16+k*11,38,20+k*11,8,33+k*10]); p.rect(2,0,0,48,14); },
  p=>{ p.fill(1); p.rect("k",0,48,48,64); p.rect(3,0,45,48,3); },
  p=>{ p.fill(2); p.rect("w",0,38,48,3); for(let k=0;k<3;k++) p.poly(1,[0,44+k*14,48,32+k*14,48,40+k*14,0,52+k*14]); },
  p=>{ p.fill(1); p.rect(3,22,8,4,98); p.rect("k",0,86,48,26); },
  p=>{ p.fill(1); p.rect(2,0,30,48,16); p.rect(3,0,34,48,8); p.rect("w",0,28,48,2); p.rect("w",0,46,48,2); }
];
const SHO=[[1,2,1,1,2,1],[2,2,1,1,1,"k"],[2,1,"k",3,2,1,"k",2,1,2,1,2]];   /* (the jersey's own shoulder, by era and layout) */
const S_OLD=[p=>{ p.fill(1); p.rect(2,18,0,12,112); p.rect(3,15,0,2.5,112); p.rect(3,30.5,0,2.5,112); },p=>{ p.fill(2); p.rect(1,0,40,48,72); },p=>{ p.fill(1); p.rect(2,0,28,48,7); p.rect(2,0,40,48,7); },p=>{ p.fill(1); for(let k=0;k<3;k++) p.rect(k===1?3:2,0,24+k*6,48,4.6); },p=>{ p.fill(2); p.rect(3,20,0,8,112); },p=>{ p.fill(1); p.rect(2,0,92,48,20); p.rect(2,0,30,48,12); }];
const S_LOUD=[(p,W,r)=>{ p.fill(1); for(let k=0;k<34;k++) p.circ([2,3,"w","k"][k%4],r()*48,r()*112,0.8+r()*r()*5); },p=>{ p.fill(2); for(let k=0;k<4;k++) p.poly(k%2?3:"k",[0,24+k*18,24,34+k*18,48,24+k*18,48,31+k*18,24,41+k*18,0,31+k*18]); },(p,W,r)=>{ p.fill(1); for(let k=0;k<14;k++){ const x=r()*48,y=r()*112,s=6+r()*10; p.poly([2,3,"w","k"][k%4],[x,y,x+s,y+s*0.4,x+s*0.2,y+s]); } },p=>{ p.fill(2); p.poly(3,[0,30,48,10,48,40,0,60]); p.poly("w",[0,60,48,40,48,44,0,64]); },p=>{ p.fill("k"); p.rect(1,14,0,20,112); p.rect(3,22,0,4,112); },(p,W,r)=>{ p.fill(1); for(let k=0;k<7;k++) p.poly([2,3,"w"][k%3],[0,14+k*14,48,8+k*14+r()*8,48,13+k*14+r()*8,0,20+k*14]); }];

/* ---------------- THE TROUSERS on 112 x 144 (the outside of the leg at x 56, the front at x 84, the seat at x 28, the inside at both edges; the waist at y 3, the knee at y 106, the boot's top at y 137) ---------------- */
/* (the faces package: the word down the thigh is drawn last, after the folds, on a label of the colour under its middle (x 44..68, y 45..101): the shader turns the label end for end on the
   left leg, the right one's mirror image, so the word reads from the knee to the hip there, the right way round; inside the label nothing but the word changes) */
const thigh=(p,c,t,o)=>{ const S=p.S, T=p.x[0].getTransform(), cx=Math.round(T.e+56*S), cy=Math.round(T.f+73*S), av=(x,ch)=>{ const d=x.getImageData(cx-1,cy-1,3,3).data; let v=0; for(let i=0;i<9;i++) v+=d[i*4+ch]; return Math.round(v/9); };
  p.tw={c,t,o,bg:[av(p.x[0],0),av(p.x[0],1),av(p.x[0],2),av(p.x[1],0)]}; };
const thighDraw=p=>{ const w=p.tw; if(!w) return; const b=w.bg; p.x[0].fillStyle="rgb("+b[0]+","+b[1]+","+b[2]+")"; p.x[1].fillStyle="rgb("+b[3]+",0,0)"; p.all(x=>x.fillRect(44,45,24,56));
  p.word(w.c,w.t,56,73,50,w.o&&w.o.h||17,Object.assign({rot:Math.PI/2,k:0},w.o||{})); p.tw=null; };
const knee=(p,c,ribs)=>{ p.poly(c,[70,84,98,84,102,104,97,128,72,128,67,106]); if(ribs) p.poly(ribs,[76,104,92,104,94,112,84,124,74,112]); };
const waist=(p,c)=>{ p.rect("k",0,0,112,7); p.rect(c,60,1,14,5); };
/* the faces package (13e): what shows of the hips under the jersey's hem (the pelvis maps the middle of the back to x 17, the side to x 55; the left half is the mirror image):
   a dark waistband ending in the belt line with its light lower edge, the back yoke (a darker stretch panel) closed by its seam running down and out to the hip, a seam down the front
   of the hip, a leather patch in the middle of the back (the third colour in a stitched dark border) and a smaller one on the side */
const hips=(p,c)=>{ p.rect("k",0,15,112,9,0.42); p.rect("k",0,24,112,3.2,0.82); p.rect("w",0,27.2,112,0.9,0.22);
  p.poly("k",[0,27,47,27,45,34,39,42,29,46,18,47.5,0,46.5],0.24); p.line("k",[47,27.5,45,34,39,42,29,46,18,47.5,2,46.5],2.0,0.38); p.line("w",[48.2,28,46.2,34.6,40,43,29.5,47.3,18,48.9,2,47.9],1.0,0.12);
  p.line("k",[72,27,71,36,69.5,44],2.0,0.36);
  p.poly("k",[10,29.5,24,29.5,24.4,38.4,10,38.4],0.80); p.rect(c,11.5,32.6,11.4,2.4,0.75); p.line("w",[11.2,30.8,23.2,30.8],0.9,0.18); p.line("w",[11.2,37.1,23.4,37.1],0.9,0.14);
  p.poly("k",[48.5,30.5,63.5,30.5,64.1,40.5,47.9,40.5],0.88); p.poly(c,[50,32,62,32,62.5,39,49.5,39]); p.line("w",[50,32,62,32],0.7,0.35); };
const P_NEW=[
  (p,W)=>{ p.fill(1); p.poly(2,[36,0,76,0,72,96,66,144,46,144,40,96]); p.rect(3,36,8,3,88); p.rect(3,73,8,3,88); thigh(p,"w",W[0],{edge:"k",ew:5}); knee(p,"k",2); },
  (p,W)=>{ p.fill(1); p.poly(2,[0,60,112,18,112,76,0,118]); p.poly(3,[0,118,112,76,112,82,0,124]); knee(p,"k",3); thigh(p,"w",W[1],{edge:"k",ew:5}); },
  (p,W)=>{ p.fill(1); for(let k=0;k<4;k++) p.poly(k%2?3:2,[34,20+k*19,56,34+k*19,78,20+k*19,78,29+k*19,56,43+k*19,34,29+k*19]); knee(p,2,"k"); p.rect("k",0,132,112,12); },
  (p,W)=>{ p.fill(2); p.fade(1,0,14,0,110,0,0,112,144); knee(p,"k",3); thigh(p,3,W[3],{edge:"k",ew:5,h:13}); },
  (p,W)=>{ p.fill(2); p.rect("w",34,0,44,144); p.rect(1,38,0,36,144); thigh(p,"w",W[4],{h:20}); knee(p,"k",1); },
  (p,W)=>{ p.fill(1); p.poly(3,[40,0,74,0,70,144,48,144]); p.poly("w",[74,0,77,0,73,144,70,144]); p.poly("w",[40,0,37,0,45,144,48,144]); thigh(p,"k",W[5],{h:15}); knee(p,2,"k"); },
  (p,W,r)=>{ p.fill("k"); for(let k=0;k<30;k++){ const x=r()*112,y=10+r()*130,s=9+r()*17,a=0.9+r()*0.5; p.poly([1,2,3,1,"w"][k%5],[x,y,x+s*Math.cos(a),y+s*Math.sin(a),x+s*0.6,y+s*0.2]); } knee(p,"k",1); thigh(p,"w",W[6],{edge:"k",ew:9}); },
  (p,W)=>{ p.fill(1); for(let k=0;k<5;k++) p.poly(k%3===1?3:2,[34,20+k*15,80,8+k*15,80,14+k*15,34,30+k*14]); knee(p,"k",2); p.word("w",W[7],56,132,30,8,{edge:"k"}); },
  (p,W,r)=>{ p.fill(2); for(let k=0;k<16;k++){ const x=r()*112,y=r()*144,q=[]; for(let j=0;j<8;j++){ const a=j/8*6.283,d=(8+r()*9); q.push(x+Math.cos(a)*d,y+Math.sin(a)*d*1.6); } p.poly(k%3?1:"k",q); } knee(p,"k",3); thigh(p,3,W[8],{edge:"k",ew:7}); },
  (p,W)=>{ p.fill(1); p.rect(2,40,0,32,144); for(let j=0;j<4;j++) p.rect("k",40,90+j*14,32,5); thigh(p,"w",W[9],{h:18}); knee(p,"k",2); },
  (p,W)=>{ p.fill("k"); p.poly(1,[24,0,88,0,80,70,76,144,36,144,32,70]); p.rect(3,45,8,3,130); p.rect(3,64,8,3,130); thigh(p,"w",W[10],{h:13}); knee(p,"k",3); },
  (p,W)=>{ p.fill(1); p.rect(2,38,0,36,144); p.rect(3,46,0,20,144); p.rect("w",36,0,2,144); p.rect("w",74,0,2,144); knee(p,2,"k"); }
];
/* the old leathers: padded ribs on the hips and the knees, a broad stripe with a word */
const pads=(p,c)=>{ for(let k=0;k<6;k++){ p.rect(c,40,16+k*6,32,4.6); } for(let k=0;k<7;k++) p.rect(c,68,90+k*5.4,32,4.2); };
const P_OLD=[(p,W)=>{ p.fill(1); p.rect(2,44,0,24,144); thigh(p,1,W[0],{h:13}); pads(p,3); },p=>{ p.fill(2); p.rect(1,48,0,16,144); pads(p,1); },(p,W)=>{ p.fill(1); p.rect(2,46,0,4,144); p.rect(2,62,0,4,144); pads(p,2); },p=>{ p.fill(1); p.rect(2,44,0,7,144); p.rect(3,52.5,0,7,144); p.rect(2,61,0,7,144); pads(p,2); },(p,W)=>{ p.fill("k"); p.rect(1,46,0,20,144); thigh(p,"k",W[4],{h:12}); pads(p,1); },p=>{ p.fill(2); p.poly(1,[36,0,76,0,64,144,48,144]); pads(p,3); }];
const P_LOUD=[(p,W,r)=>{ p.fill(1); for(let k=0;k<60;k++) p.circ([2,3,"w","k"][k%4],r()*112,r()*144,1+r()*r()*7); knee(p,"k",2); thigh(p,"w",W[0],{edge:"k",ew:9}); },(p,W)=>{ p.fill(2); for(let k=0;k<5;k++) p.poly(k%2?3:1,[0,8+k*26,28,20+k*26,56,8+k*26,84,20+k*26,112,8+k*26,112,20+k*26,84,32+k*26,56,20+k*26,28,32+k*26,0,20+k*26]); knee(p,"k",3); },(p,W,r)=>{ p.fill(1); for(let k=0;k<26;k++){ const x=r()*112,y=r()*144,s=9+r()*15,a=r()*6.28; p.poly([2,3,"w","k"][k%4],[x+s*Math.cos(a),y+s*Math.sin(a),x+s*Math.cos(a+2.1),y+s*Math.sin(a+2.1),x+s*Math.cos(a+4.2),y+s*Math.sin(a+4.2)]); } thigh(p,"w",W[2],{edge:"k",ew:9,h:20}); knee(p,"k",2); },(p,W)=>{ p.fill(2); p.poly(1,[0,0,112,0,112,40,0,90]); p.poly(3,[0,90,40,62,46,78,112,40,112,54,40,92,36,78,0,104]); thigh(p,"w",W[3],{edge:"k",ew:7}); knee(p,"k",3); },(p,W)=>{ p.fill("k"); for(let i=0;i<9;i++) p.rect(2,i*14,0,1.4,144); for(let j=0;j<11;j++) p.rect(2,0,j*14,112,1.4); p.rect(3,44,0,24,144); thigh(p,"k",W[4],{h:16}); knee(p,1,"k"); },(p,W,r)=>{ p.fill(1); for(let k=0;k<11;k++) p.poly([2,3,"w","k"][k%4],[0,k*13,60,k*13-6+r()*8,112,k*13+r()*6,112,k*13+7,50,k*13+4,0,k*13+8]); knee(p,"k",2); }];

/* ---------------- THE HELMETS on 96 x 96: a disc: its middle is the ear, its rim the helmet's middle line; to the right = forward, up = up (both sides are the same picture) ---------------- */
const H=(a,q)=>{ const t=a*Math.PI/180; return [48+Math.cos(t)*48*q,48-Math.sin(t)*48*q]; };
const arc=(p,c,a0,a1,q0,q1)=>{ const v=[]; for(let k=0;k<=14;k++) v.push(...H(a0+(a1-a0)*k/14,q1)); for(let k=14;k>=0;k--) v.push(...H(a0+(a1-a0)*k/14,q0)); p.poly(c,v); };
const H_NEW=[
  p=>{ p.fill(1); p.poly(2,[96,52,60,40,20,34,0,40,0,60,24,50,58,58,96,74]); p.poly(3,[96,74,58,58,24,50,0,60,0,66,24,56,56,64,92,82]); p.poly("w",[96,49,60,37,20,31,0,37,0,40,20,34,60,40,96,52]); arc(p,2,50,150,0.86,1.05); },
  p=>{ p.fill(1); arc(p,2,20,200,0.80,1.05); arc(p,"w",20,200,0.75,0.80); arc(p,3,20,200,0.92,1.05); p.circ(3,48,52,11); p.circ("k",48,52,7); },
  p=>{ p.fill(1); for(let k=0;k<7;k++){ const a=52+k*20; p.poly(k%2?2:3,[78,56,...H(a,1.1),...H(a+11,1.1)]); } p.poly("k",[0,70,50,64,96,78,96,96,0,96]); },
  p=>{ p.fill(2); p.poly(1,[0,46,96,30,96,0,0,0]); p.poly(3,[0,46,96,30,96,37,0,53]); p.poly("w",[0,53,96,37,96,39,0,55]); },
  p=>{ p.fill(1); for(let k=0;k<5;k++) p.poly(k%2?3:2,[88,20+k*13,0,10+k*17,30,22+k*14,4,26+k*17,84,29+k*12]); },
  p=>{ p.fill(1); arc(p,2,60,120,0.0,1.05); p.poly(3,[34,0,40,0,46,96,38,96]); p.poly(3,[56,0,62,0,56,96,50,96]); p.circ("w",48,50,13); p.circ(2,48,50,10.5); p.poly("w",[48,41,51,48,58,48,52,53,54,60,48,56,42,60,44,53,38,48,45,48]); },
  p=>{ p.fill(1); for(let k=0;k<4;k++) p.poly([2,3,"k",2][k],[88-k*20,0,96-k*20,0,72-k*20,48,96-k*20,96,86-k*20,96,60-k*20,48]); },
  p=>{ p.fill(1); for(let j=0;j<9;j++) for(let i=0;i<6;i++) if((i+j)%2) p.rect("k",i*8,16+j*8,8,8); p.poly(2,[44,0,96,0,96,30,54,96,40,96]); p.poly(3,[44,0,48,0,58,40,46,96,40,96,52,40]); },
  p=>{ p.fill("k"); p.ring(1,60,52,40,9,2.2,5.6); p.ring(2,60,52,27,8,2.0,5.4); p.ring(3,60,52,15,6,1.8,5.2); arc(p,1,40,170,0.90,1.05); },
  p=>{ p.fill(1); p.poly(3,[96,22,50,30,62,42,18,40,34,54,0,60,0,72,46,60,34,50,74,54,62,42,96,40]); arc(p,2,30,180,0.86,1.05); p.poly("k",[0,80,96,86,96,96,0,96]); },
  p=>{ p.fill(1); p.poly(2,[0,58,40,52,96,66,96,96,0,96]); p.line(3,[0,58,40,52,96,66],3.4); arc(p,3,60,140,0.93,1.05); p.poly("w",[16,30,60,22,58,28,18,36]); },
  (p,W,r)=>{ p.fill(2); for(let k=0;k<22;k++){ const x=r()*96,y=r()*96,s=10+r()*16,a=2.6+r()*0.9; p.poly([1,1,3,"k","w"][k%5],[x,y,x+s*Math.cos(a),y+s*Math.sin(a),x+s*0.3,y+s*0.45]); } arc(p,1,40,150,0.88,1.05); }
];
const H_OLD=[p=>{ p.fill(1); arc(p,2,10,200,0.88,1.05); },p=>{ p.fill(1); arc(p,2,10,200,0.80,0.90); arc(p,3,10,200,0.94,1.05); },p=>{ p.fill("w"); arc(p,1,10,200,0.86,1.05); p.circ(1,46,50,10); },p=>{ p.fill(1); p.rect(2,0,58,96,8); },p=>{ p.fill(1); p.poly(2,[46,32,51,45,64,45,54,53,58,66,46,58,34,66,38,53,28,45,41,45]); },p=>{ p.fill(2); arc(p,1,20,190,0.6,1.05); }];
/* the face's opening, the neck roll, the vents: on every helmet */
const helmAll=p=>{ p.poly("k",[...H(17,1.1),...H(17,0.80),...H(0,0.72),...H(-14,0.74),...H(-16,1.1)]); p.poly("k",[0,82,34,86,70,84,70,96,0,96],0.85); p.poly("k",[70,30,80,24,82,28,72,34]); p.poly("k",[10,40,18,34,19,38,12,44]); };

/* ---------------- THE BOOTS on 48 x 96: 1 the shell, 2 the plates, 3 the accents; the outside at x 24, the shin at x 36, the calf at x 12, the inside at both edges; the model's three straps at y 18, 36, 55, the ankle at y 74, the sole from y 91 ---------------- */
const boot=(p,i,old)=>{ p.fill(1);
  if(old){ p.rect(2,30,8,12,60); p.rect("k",0,0,48,9); [16,32,47,63].forEach(y=>{ p.rect("k",18,y-2.4,30,4.8,0.7); p.rect("w",22,y-2,5,4); }); p.rect("k",0,86,48,10); p.fade("k",0,0,9,0,0,0,9,96,0.7,0); return; }
  p.poly(2,[29,8,44,8,45,34,43,58,39,72,33,68,29,42]); p.line("k",[29,8,29,42,33,68,39,72],0.9,0.45);                                       /* one big smooth plate over the shin */
  p.fade("k",29,0,34,0,29,8,5,62,0.42,0); p.fade("k",45,0,40,0,40,8,5,62,0.45,0); p.fade("w",36,0,38.5,0,36,14,2.5,40,0,0.55); p.fade("w",41,0,38.5,0,38.5,14,2.5,40,0,0.55);   /* round: it falls away at both sides, one long light down its middle */
  p.poly(i%2?2:1,[10,12,18,12,17,50,20,66,10,66]); if(i%3) p.poly(3,[16,60,28,60,26,68,18,68]);                                               /* the calf's plate, a small accent over the ankle */
  p.rect("k",0,0,48,6,0.85); p.rect(3,0,6,48,1.6);                                                                                            /* the gaiter, its edge */
  p.circ(2,24,75,7.5); p.ring("k",24,75,7.5,0.8,0,6.283,0.5); p.circ("k",24,75,2.2,0.7);                                                       /* the ankle's hinge */
  [18,36,55].forEach(y=>p.fade("k",0,y+1,0,y+7,15,y+1,18,6,0.55,0));                                                                           /* the soft shadow under each buckle (the straps are the model's) */
  p.fade("k",0,64,0,80,8,64,40,16,0,0.22); p.poly(i%3===1?3:2,[31,82,42,82,45,89,29,89],0.9);                                                 /* the bend over the instep, the toe */
  p.fade("k",3,0,13,0,0,6,13,90,0.86,0); p.rect("k",0,6,3,90,0.86); p.fade("k",48,0,44,0,44,6,4,90,0.80,0);                                    /* the inner side: dark leather against the engine */
  p.fade("k",0,86,0,91,0,86,48,5,0,0.6); p.rect("k",0,91,48,5); };

/* ---------------- light and dark baked once, laid over every layout: folds, seams, the shade under the arms, between the legs and under the helmet ---------------- */
const FOLDK=0.30;   /* (the painted folds' strength: the simulated ones of the cloth sheet lie under them) */
function shadeCell(p,ox,oy,n,w){ w=w==null?3:w;
  const r=rng(n*131+7), jit=(q,d)=>q.map(v=>v+(r()-0.5)*2*d), F=(L,al,d)=>L.forEach(c=>p.fold(jit(c.slice(0,8),d),c[8]*(0.85+0.4*r()),al*FOLDK*(c[9]||1)*(0.8+0.4*r())));   /* (every layout hangs a little differently; the cloth package: the folds come from the cloth sheet now, r3d-rider-cloth.js, a breath of the painted ones stays for the pack far away) */
  if(w&1){
  for(const k of ["JF","JB"]){ p.at(ox,oy,REG[k]); const b=k==="JB";
    p.fade("k",0,0,14,0,0,16,14,96,0.62,0); p.fade("k",104,0,90,0,90,16,14,96,0.62,0);           /* the sides, where the arms keep the light off */
    p.fade("k",0,4,0,b?9:14,24,4,56,b?5:10,b?0.35:0.60,0);                                       /* right under the chin and the helmet only */
    p.rect(b?2:3,0,0,104,3.2); p.rect("k",0,3.2,104,0.9,0.55);                                   /* the collar: a thin ribbed band */
    p.fade("k",0,98,0,110,0,98,104,14,0,0.35);
    /* cloth pulled from the armpits across the ribs, a sag over the belly / the small of the back, the hem's own waves: no two alike, nothing goes all the way round */
    F(b?[[9,26,18,30,30,30,42,24,4.5,0.7],[95,30,86,36,74,36,64,30,4,0.6],[10,44,20,56,26,66,27,82,-5.5,1],[94,40,86,52,80,66,80,78,6,1],[14,70,30,84,46,86,62,80,6.5,1.1],[92,84,74,92,60,93,48,88,-6,1],[20,92,34,99,50,99,60,94,5,0.9],[50,34,47,48,49,62,46,80,3.5,0.5]]
       :[[9,30,20,38,28,50,31,66,-5,1],[95,34,84,42,78,52,74,64,5,1],[12,52,24,62,40,66,52,62,5.5,0.8],[91,58,80,70,66,75,52,72,6,1],[14,76,30,88,46,90,60,84,-6.5,1.1],[90,82,76,94,62,97,46,93,6,1],[24,96,40,102,56,101,70,97,4,0.8],[30,16,36,24,38,30,36,40,3,0.5]],b?0.72:0.78,2.2);
    p.line("k",[6,14,9,60,14,106],0.8,0.45); p.line("k",[98,14,95,60,90,106],0.8,0.45); p.rect("k",0,104.5,104,1.2,0.7); p.end(); }
  /* the sleeve: gathered in the crook of the arm (x 36, y 64), dragged across the outside, bunched over the glove; the back of the arm nearly smooth */
  p.at(ox,oy,REG.SL); p.fade("k",0,0,11,0,0,0,11,112,0.62,0); p.fade("k",48,0,40,0,40,0,8,112,0.55,0);
  F([[44,20,36,24,28,34,24,46,4,0.8],[40,64,34,56,26,48,18,44,-5,1.2],[41,62,34,60,27,60,16,66,4.5,1.0],[41,67,35,72,28,80,24,92,5.5,1.3],[43,70,40,80,39,88,33,98,4,0.8],[8,28,14,36,16,44,13,54,3.5,0.6],[10,84,18,92,28,95,38,91,4.5,0.9],[14,99,22,103,30,103,36,99,-3.5,1.0],[30,30,34,38,38,44,45,47,3.5,0.7]],0.84,1.8); p.rect("k",0,104,48,1,0.6); p.end();
  /* the trousers: from the hip's fold across the thigh, a bag above the knee, a deep gather behind it (x 28, y 106), broken over the boot */
  p.at(ox,oy,REG.PT); p.fade("k",0,0,18,0,0,0,18,144,0.70,0); p.fade("k",112,0,98,0,98,0,14,144,0.66,0); p.fade("k",0,6,0,16,0,6,112,12,0.5,0); p.fade("k",0,130,0,143,0,130,112,14,0,0.5);
  F([[106,12,92,16,76,26,64,42,6.5,1.1],[106,22,96,34,88,44,84,60,5.5,0.9],[8,22,20,36,34,42,48,38,6.5,1.0],[14,46,24,56,36,60,46,56,-5,0.7],[22,104,32,94,42,84,56,78,-6.5,1.2],[20,106,34,104,44,106,58,100,5,1.0],[22,109,34,116,44,126,48,136,6.5,1.2],[100,72,90,82,78,86,64,82,6,1.1],[62,122,74,132,88,133,102,126,5,1.0],[26,128,38,136,52,137,66,131,-4.5,0.9],[60,48,58,58,61,68,58,78,4,0.6]],0.84,2.6);
  p.line("k",[36,6,38,70,42,144],0.8,0.45); p.line("k",[76,6,74,70,66,86,66,130],0.8,0.45); p.end();
  }
  if(w&2){ p.at(ox,oy,REG.HE); p.fade("k",0,62,0,96,0,62,96,34,0,0.6); { const x=p.x[1]; x.save(); x.globalCompositeOperation="lighter"; const g=x.createRadialGradient(44,18,2,44,18,34); g.addColorStop(0,"rgba(255,0,0,.13)"); g.addColorStop(1,"rgba(255,0,0,0)"); x.fillStyle=g; x.fillRect(0,0,96,70); x.restore(); } p.end(); }
}

/* ---------------- the texture ---------------- */
const TEX={};
export const eraOf=y=>{ y=+y||2024; return y<1986?0:y<1996?1:2; };
export function gearTexture(year,scale){
  const era=eraOf(year), S=scale||1, key=era+"|"+S; if(TEX[key]) return TEX[key];
  const p=new Pen(CELL*COLS,CELL*ROWS,S);
  for(let i=0;i<12;i++) drawCell(p,era,i,(i%COLS)*CELL,Math.floor(i/COLS)*CELL,3);
  return (TEX[key]=p.texture(1));
}
/* one layout into its cell at (ox, oy): w = 1 the clothes (jersey, sleeve, trousers, boot, glove), 2 the helmet (shell, visor, strap, chin bar), 3 both (its random numbers run the same way whatever w is) */
function drawCell(p,era,i,ox,oy,w){
  const J=[J_OLD,J_LOUD,J_NEW][era], SL=[S_OLD,S_LOUD,S_NEW][era], P=[P_OLD,P_LOUD,P_NEW][era], HM=era===0?H_OLD:H_NEW;
  { const r=rng(977*(i+1)+era*31), n=J.length, k=i%n, WL=gearWords(era), W=WL.map((w,q)=>WL[(q+i+(i>=n?5:0))%12]); p.perm=i>=n?[2,0,1]:[0,1,2];   /* (six old layouts, six loud ones: the second six are the same cut in the colours turned round, with other words) */
    if(w&1){ p.at(ox,oy,REG.JF); J[k](p,false,W,r); p.end(); p.at(ox,oy,REG.JB); J[k](p,true,W,r); p.end();
      p.at(ox,oy,REG.SL); SL[k](p,W,r); p.poly(SHO[era][k%SHO[era].length],[0,0,48,0,48,24,36,17,24,11,12,15,0,22]); p.line("k",[0,22,12,15,24,11,36,17,48,24],0.8,0.4); if(era!==1) elbow(p); p.end();
      p.at(ox,oy,REG.PT); P[k](p,W,r); waist(p,3); hips(p,3); p.end(); }
    p.perm=[0,1,2];
    if(w&2){ p.at(ox,oy,REG.HE); HM[i%HM.length](p,W,r); helmAll(p); p.end(); }
    if(w&1){ p.at(ox,oy,REG.BT); boot(p,i,era===0); p.end(); }
    if(w&2){ p.at(ox,oy,REG.VI); p.fill([2,3,1,2,"k",3][i%6]); p.poly(i%2?1:"w",[0,0,48,0,48,7,24,11,0,7]); p.poly(i%3?3:"k",[20,8,28,8,31,48,17,48]); p.fade("k",0,34,0,48,0,34,48,14,0,0.6); p.end();
      p.at(ox,oy,REG.ST); p.fill([3,"k",2,"w"][i%4]); p.rect(i%4===3?3:"w",0,0,96,3); p.rect(i%4===3?3:"w",0,21,96,3); p.word(i%4===1?3:i%4===3?"k":"w",W[4],48,12,56,11,i%4===1?null:{edge:i%4===3?"w":"k",ew:5}); p.end(); }
    if(w&1){ p.at(ox,oy,REG.GL); p.fill("k"); p.poly([1,3,2][i%3],[5,0,43,0,40,14,8,14]); p.poly("w",[14,3,34,3,32,7,16,7]); for(let q=0;q<4;q++) p.rect([3,"w",1][i%3],6+q*9.6,16,7,6); p.end(); }
    if(w&2){ p.at(ox,oy,REG.CH); p.fill([1,2,1,3][i%4]); p.rect("k",0,19,48,5); p.poly([3,1,2,"k"][i%4],[0,12,48,6,48,12,0,18]); p.rect("k",38,6,10,8); p.end(); }
    shadeCell(p,ox,oy,i+12*era,w);
    if(p.tw){ if(w&1){ p.at(ox,oy,REG.PT); thighDraw(p); p.end(); } p.tw=null; } }
}
/* the faces package (19e): ONE rider's outfit at twice the atlas's fineness, for the TV tiers' close pictures: the clothes of layout lay and the helmet of layout hel in one cell of 512 px, laid out as an atlas cell
   (r3d-riders.js keeps three of them, the riders the programme shows big, and throws them away at the start) -> RGBA bytes, 512 x 512 x 4 */
export function gearCell(year,lay,hel){
  const era=eraOf(year), p=new Pen(CELL,CELL,2);
  drawCell(p,era,hel,0,0,2); drawCell(p,era,lay,0,0,1);
  return p.bytes();
}

/* ---------------- who wears what ---------------- */
/* three colours each: 1 the ground, 2 the second, 3 the loud one */
const PAL_NEW=[["#eef0f3","#14161b","#e3142c"],["#14161b","#eceef1","#ffd21a"],["#101d40","#f0f1f4","#ff5a1c"],["#f1f2f4","#0f63cf","#ffdf12"],["#15171c","#c9f22a","#eceef1"],["#e9ebee","#ff4596","#15171d"],["#0f3238","#15c4b6","#f1f2f2"],["#74101f","#efe4cd","#121318"],["#f1f1f2","#ff6512","#0f1a35"],["#26292f","#969da8","#ff2a2a"],
  ["#371a68","#eff0f5","#ffb200"],["#0f3a22","#eeeee6","#ffc422"],["#f3cb14","#15161a","#f0f1f3"],["#cf1428","#101217","#f1f2f3"],["#1745c2","#f0f1f4","#ff382c"],["#7f858e","#14161a","#8aea2c"],["#eeeff1","#3a96e2","#13214a"],["#111216","#ff2c60","#16d8c8"],["#c2ad86","#1b1c20","#e6551a"],["#f0f1f2","#16171b","#16bd56"],["#0d1322","#2fb4ff","#f2f3f5"],["#5b616b","#f0f1f3","#ff7a12"]];
const PAL_OLD=[["#e8c21c","#17181c","#c81e24"],["#ece6d6","#c3202a","#1b2a5c"],["#1f3f96","#efe9da","#d8232c"],["#c3202a","#efe9da","#17181c"],["#efe9da","#1f3f96","#e8b41c"],["#e56a1c","#17181c","#efe9da"],["#17181c","#e8b41c","#efe9da"],["#efe9da","#1c6b3c","#17181c"],["#1c5f8f","#e8c21c","#efe9da"]];
const PAL_LOUD=[["#ff2f92","#12131a","#d8ff1e"],["#f4f4f6","#ff2f92","#18c9ff"],["#d8ff1e","#4b1fa0","#ff5a14"],["#16b9ff","#ffe21a","#ff2f7a"],["#7a22c9","#2fe6b0","#ffe21a"],["#ff5a14","#1a2f9c","#f4f4f6"],["#12131a","#24e36a","#ff2f92"],["#f4f4f6","#6a24c9","#ffb91a"],["#e81c34","#ffe21a","#1a2fae"],["#1ac9b0","#ff3f7a","#f4f4f6"]];
const _lc=new Map(), L=h=>{ let v=_lc.get(h); if(!v){ v=lin(h); _lc.set(h,v); } return v; }, lum=c=>0.2126*c[0]+0.7152*c[1]+0.0722*c[2];
/* a make's first riders (its two or three lowest numbers in the field) ride for its team: one design in the make's colour with white and black */
/* (the CEO, 2026-12-26: "not what the riders really wear": the men ride in the colours of their real teams, by their make: Honda red and white, Yamaha blue, Kawasaki black and green, KTM orange and navy, Suzuki yellow and blue, Husqvarna white, navy and yellow ...; no company's
   logo. ground, second, third. A number of 100 and more = a man without a factory team: every second one of them wears what he likes) */
const TEAM={"#d62828":[["#d3131f","#f3f4f6","#14151a"],["#f3f4f6","#d3131f","#14151a"],["#14151a","#d3131f","#f3f4f6"],["#f3f4f6","#152a5a","#d3131f"]],"#1f4fc4":[["#1440b8","#f3f4f6","#101217"],["#f3f4f6","#1440b8","#101217"],["#101217","#1d55d8","#f3f4f6"],["#0e1f52","#f3f4f6","#2f7bff"]],
  "#57b947":[["#101317","#43bf36","#f3f4f6"],["#43bf36","#101317","#f3f4f6"],["#f3f4f6","#43bf36","#101317"]],"#f2cf1d":[["#f5d20f","#12244f","#f3f4f6"],["#f3f4f6","#12244f","#f5d20f"],["#12244f","#f5d20f","#f3f4f6"],["#111317","#f5d20f","#f3f4f6"]],
  "#ff7a1a":[["#f36a10","#14213f","#f3f4f6"],["#14213f","#f36a10","#f3f4f6"],["#f3f4f6","#f36a10","#14213f"],["#111317","#f36a10","#f3f4f6"]],"#f2f4f8":[["#f3f4f6","#15233f","#ffd21a"],["#15233f","#f3f4f6","#ffd21a"],["#101217","#f3f4f6","#ffd21a"]],
  "#a8101c":[["#c8101e","#f3f4f6","#101217"],["#f3f4f6","#c8101e","#101217"],["#101217","#c8101e","#f3f4f6"]],"#c8101e":[["#c8101e","#101217","#f3f4f6"],["#101217","#c8101e","#f3f4f6"],["#f3f4f6","#c8101e","#101217"]],
  "#1b1b1e":[["#111317","#f3f4f6","#e3ea1c"],["#f3f4f6","#111317","#e3ea1c"],["#111317","#e3ea1c","#f3f4f6"]],"#c3102a":[["#c3102a","#f3f4f6","#152a5a"],["#f3f4f6","#c3102a","#152a5a"],["#152a5a","#f3f4f6","#c3102a"]]};
const teamPal=(T,q)=>{ const a=TEAM[T]; if(a) return a[q%a.length]; const lt=lum(L(T)); if(lt>0.6) return [["#f0f1f4","#15233f","#ffc21a"],["#15233f","#f0f1f4","#ffc21a"]][q%2]; if(lt<0.03) return ["#15161b","#eceef1","#d9202c"]; return [["#f0f1f4",T,"#13151b"],["#13151b",T,"#f0f1f4"],[T,"#f0f1f4","#13151b"],["#111c38",T,"#f0f1f4"]][q%4]; };
export function gearSet(list,year){
  const era=eraOf(year), by={}; list.forEach(R=>{ const k=R.base||R.color; (by[k]=by[k]||[]).push(R); });
  const team=new Set(); Object.keys(by).forEach(k=>{ const a=by[k].slice().sort((p,q)=>(parseInt(p.num,10)||999)-(parseInt(q.num,10)||999)); if(a.length>=3&&(parseInt(a[0].num,10)||999)<100) a.slice(0,a.length>=7?3:2).forEach(R=>{ if((parseInt(R.num,10)||999)<100) team.add(R); }); });
  return list.map(R=>{ const own=hash((R.name||R.s)+"|"+R.num), h=hash((R.name||R.s)+"|"+R.num+"|"+year), nu=parseInt(R.num,10)||999, fac=team.has(R)||nu<100||((h>>>21)&1)===0; let lay=h%12, pal;
    if(fac) pal=teamPal(R.color,(h>>>8)&255); else { const P=[PAL_OLD,PAL_LOUD,PAL_NEW][era]; pal=P[(h>>>8)%P.length]; }
    const c=pal.map(L), hel=(own>>>4)%12, bt=[0,1,0,2,1,3][(own>>>9)%6], hp=(own>>>13)%3, sw=(h>>>17)%3===0?1:0, d=lum(c[0])>0.20;
    /* the number on it: dark on a light jersey, white on a dark one, edged the other way (the loud colour when it stands off) */
    return {lay:lay,hel:hel,team:fac,c:c,sty:lay+16*hel+256*bt+1024*hp+4096*sw,num:{fill:d?"#0d0e12":"#f7f8fa",edge:d?"#f7f8fa":"#0a0b0f"}}; });
}
/* a colour (linear rgb 0..1) as one float: 3 x 8 bits, square-rooted (r3d-riders.js unpacks it in the vertex shader) */
export function packRGB(c){ const q=v=>Math.round(Math.sqrt(Math.max(0,Math.min(1,v)))*255); return q(c[0])+256*q(c[1])+65536*q(c[2]); }

/* ---------------- THE BIKES' GRAPHICS: four designs in rows of 512 x 128: the right and the left side of the shrouds and the side panels (metres of the bike's side view: x BL.X0 .. X0 + XW, y down from BL.Y1), the front and the rear fender from
   above (along the bike, across it), the fork guard (up the leg, round it) ---------------- */
export const BREG={R:[0,0,208,96],L:[208,0,208,96],FF:[416,0,96,64],RF:[416,64,96,64],GU:[0,96,208,32]}, BL={X0:-0.68,XW:1.14,Y1:1.02,YH:0.40,W:512,H:128};
const SHROUD=[0.46,0.98,0.40,0.80,0.25,0.62,0.05,0.80,-0.16,0.85,-0.16,0.91,0.05,1.00,0.22,1.02], PANEL=[-0.09,0.91,-0.42,0.74,-0.54,0.78,-0.68,0.87,-0.66,1.0,-0.30,0.94];
/* sp: a shape in metres; wd: a word in metres (it reads the right way on both sides) */
const SIDES=[
  (sp,wd,W)=>{ sp("k",[0.46,0.96,0.30,0.935,0.12,0.915,0.02,0.90,0.02,0.60,0.46,0.60]); sp("w",[0.46,0.985,0.30,0.958,0.12,0.938,-0.16,0.915,-0.16,0.895,0.02,0.90,0.12,0.915,0.30,0.935,0.46,0.96]); wd("w","MX",0.272,0.843,0.215,0.125,0.16); sp("k",[-0.09,0.92,-0.30,0.90,-0.30,0.80]); },
  (sp,wd,W)=>{ sp(2,[0.46,1.02,0.30,1.02,0.08,0.80,0.20,0.60,0.46,0.60]); sp(3,[0.30,1.02,0.25,1.02,0.030,0.80,0.08,0.80]); wd("k","PRO",0.274,0.850,0.212,0.130,0.20); sp(3,[-0.30,1.0,-0.24,1.0,-0.36,0.70,-0.42,0.70]); sp(2,[-0.60,1.02,-0.68,1.02,-0.68,0.80,-0.55,0.76]); },
  (sp,wd,W)=>{ sp(3,[0.46,0.60,0.46,0.92,0.10,0.94,-0.16,0.89,-0.16,0.60]); sp(2,[0.46,0.92,0.46,0.955,0.10,0.965,-0.16,0.905,-0.16,0.89,0.10,0.94]); wd("w","ROOST",0.243,0.862,0.275,0.105,0.10); sp("k",[0.46,0.60,0.46,0.70,0.24,0.76,0.10,0.60]); sp(3,[-0.09,0.92,-0.68,0.86,-0.68,0.70,-0.09,0.70]); },
  (sp,wd,W)=>{ sp("k",[0.46,1.02,0.38,1.02,0.14,0.60,0.46,0.60]); sp(2,[0.38,1.02,0.31,1.02,0.07,0.60,0.14,0.60]); sp(2,[0.27,1.02,0.235,1.02,0.0,0.60,0.035,0.60]); wd(2,"13",0.335,0.835,0.115,0.150,0.10); sp(2,[-0.09,0.94,-0.68,0.98,-0.68,0.95,-0.09,0.905]); }
];
/* before 1986: plain plastics, a stripe and a word on the tank */
const SIDES_OLD=[(sp,wd,W)=>{ sp(2,[0.46,0.93,-0.16,0.89,-0.16,0.86,0.46,0.88]); wd("w",W[0],0.16,0.82,0.30,0.070,0); },(sp,wd,W)=>{ sp("k",[0.46,0.80,-0.16,0.84,-0.16,0.60,0.46,0.60]); wd("w",W[4],0.17,0.89,0.30,0.070,0); },(sp)=>{ sp(2,[0.46,0.95,-0.16,0.90,-0.16,0.88,0.46,0.92]); sp("k",[0.46,0.90,-0.16,0.865,-0.16,0.845,0.46,0.87]); },(sp,wd,W)=>{ sp(2,[0.40,0.93,0.02,0.915,0.02,0.845,0.36,0.80]); wd("k",W[2],0.18,0.868,0.29,0.062,0); }];
const LIVT={}, ridge=p=>{ for(const y of [23,39]) p.rect("k",4,y,88,2,0.42); p.fade("w",0,25,0,32,4,25,88,7,0,0.22); p.fade("w",0,39,0,32,4,32,88,7,0,0.22); p.fade("k",0,41,0,64,4,41,88,23,0.05,0.35); p.fade("k",0,23,0,0,4,0,88,23,0.05,0.35); };   /* the raised rib of a pressed fender */
export function liveryTexture(year,scale){
  const old=eraOf(year)===0, S=scale||1, key=(old?"o":"n")+S; if(LIVT[key]) return LIVT[key]; const p=new Pen(BL.W,BL.H*4,S), D=old?SIDES_OLD:SIDES;
  for(let i=0;i<4;i++){ const oy=i*BL.H, WL=gearWords(old?0:2), W=WL.map((w,q)=>WL[(q*5+i*3)%12]);
    for(const left of [0,1]){ const X=x=>{ const u=(x-BL.X0)/BL.XW*208; return left?208-u:u; }, Y=y=>(BL.Y1-y)/BL.YH*96; p.at(0,oy,left?BREG.L:BREG.R); p.fill(1);
      D[i]((c,v)=>p.poly(c,v.map((q,k)=>k%2?Y(q):X(q))),(c,t,x,y,w,h,rot)=>p.word(c,t,X(x),Y(y),w/BL.XW*208,h/BL.YH*96,{rot:left?-rot:rot,k:-0.2}),W);
      /* the light and the dark of pressed plastic: a bright shoulder, a darker lower edge, the gap between the shroud and the panel, bolts */
      const x=p.x[1]; x.save(); x.globalCompositeOperation="lighter"; x.fillStyle="rgba(255,0,0,.07)"; x.beginPath(); [[0.46,0.97],[0.20,0.985],[-0.16,0.915],[-0.16,0.900],[0.20,0.955],[0.46,0.935]].forEach((q,k)=>k?x.lineTo(X(q[0]),Y(q[1])):x.moveTo(X(q[0]),Y(q[1]))); x.fill(); x.restore();
      p.fade("k",0,Y(0.80),0,Y(0.62),0,Y(0.80),208,45,0,0.55); p.line("k",[X(-0.150),Y(1.0),X(-0.150),Y(0.78)],1.6,0.9); [[0.205,0.955],[0.375,0.79],[-0.02,0.875],[-0.20,0.875]].forEach(q=>{ p.circ("k",X(q[0]),Y(q[1]),2.2,0.8); p.circ(0.55,X(q[0]),Y(q[1]),1.3); }); p.end(); }
    p.at(0,oy,BREG.FF); p.fill(1); if(!old){ [()=>{ p.rect("k",0,0,22,64); p.rect("w",22,0,3,64); p.poly("k",[96,22,70,26,70,38,96,42]); p.word("w",W[0],50,32,46,17,{rot:-Math.PI/2,k:0}); },()=>{ p.rect(2,0,20,96,24); p.word("k",W[1],52,32,44,20,{rot:-Math.PI/2,k:0}); p.rect(3,86,0,10,64); },()=>{ p.poly(3,[0,0,70,0,96,24,96,40,70,64,0,64]); p.poly(1,[0,8,60,8,84,32,60,56,0,56]); p.word("w",W[2],42,32,42,17,{rot:-Math.PI/2,k:0}); },()=>{ p.poly("k",[96,0,96,14,30,32,96,50,96,64,60,64,0,38,0,26,60,0]); p.poly(2,[96,14,96,20,42,32,96,44,96,50,30,32]); }][i](); } p.fade("k",0,0,0,9,0,0,96,9,0.45,0); p.fade("k",0,64,0,55,0,55,96,9,0.45,0); ridge(p); p.end();
    p.at(0,oy,BREG.RF); p.fill(1); if(!old){ [()=>{ p.poly("k",[0,14,60,26,60,38,0,50]); p.rect("k",84,0,12,64); },()=>{ p.rect(2,0,22,96,20); p.rect(3,0,18,96,4); p.rect(3,0,42,96,4); },()=>{ p.rect(3,0,0,40,64); p.poly(3,[40,0,60,32,40,64]); p.word("w",W[2],72,32,46,14,{rot:-Math.PI/2,k:0}); },()=>{ p.poly("k",[0,0,96,20,96,44,0,64]); p.poly(2,[0,10,96,26,96,38,0,54]); }][i](); } ridge(p); p.fade("k",0,0,22,0,0,0,22,64,0.80,0); p.fade("k",84,0,96,0,84,0,12,64,0,0.35); p.fade("k",0,0,0,9,0,0,96,9,0.45,0); p.fade("k",0,64,0,55,0,55,96,9,0.45,0); p.end();
    p.at(0,oy,BREG.GU); p.fill(1); if(!old){ p.rect([3,2,"k",2][i],0,0,46,32); p.poly("w",[46,0,52,0,62,32,56,32]); p.word(i===1?"k":"w",W[5],128,16,104,17,{k:-0.2}); } p.fade("k",150,0,208,0,150,0,58,32,0,0.45); p.end(); }
  return (LIVT[key]=p.texture(1));
}
