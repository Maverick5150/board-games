/* MOTOCROSS WAR 3D - WHAT THE FIST FIGHT LOOKS LIKE ON TOP OF THE BODIES, second version (2026-12-27; the art director on the first: "good bodies with dolls' heads"; the brief: "plain grown men, short hair,
   thick neck, mostly seen from the side and from behind, nobody's likeness"; "helmets fall and stay whole on the dirt"; "blood, dark red, at the nose, the lip or the eyebrow, on the jersey, more after each hit").
   VIEW ONLY. ONE mesh, one draw call while a fight is on, nothing otherwise. Nothing is allocated per frame. ES module; THREE is passed in. Its face (the first version, r3d-fight-props.js, is gone): createBrawlLook(THREE, {gy}) -> {mesh, update(F, dt, R), reset(R)}.
   - THE BARE HEADS: lofted from 25 rings round a vertical axis (the skull, the forehead, the brow ridge, the eye sockets, the cheekbones, the nose, the lips, a square jaw, the chin, the back of the skull and the nape),
     denser round the face; ears; short hair is a darker shell over the top with a real hairline (temples, sideburns, round the ears, the nape), some with stubble. Skin and hair are plain everyday tones,
     picked from the rider's slot by a hash (never a person's likeness). Shading in the vertex colours (the sockets, under the nose and the chin). Drawn from the head bone of the body's joints exactly where
     r3d-rider-pose.js puts the helmet's head (R.helmOff takes the rider's own shell and face off at that moment).
   - THE NECKS: a thick tube from the collar to the skull, half on the chest and half on the head (it twists when he turns his head).
   - THE HELMETS: a motocross helmet in the team's colour (a shell, a chin bar that comes to a point, a peak, the goggles in the eye port, the strap round the back) that leaves the head in the hands
     (r3d-brawl.js moves the hands), is carried, thrown or slammed down, and then flies, bounces, rolls and lies whole on the dirt: a rigid body with a round shell.
   - THE BLOOD (#7a0a0c): painted into the face from the nose, the lip or the brow (it runs down to the chin, longer after every punch that lands), drops and a smear on the front of the jersey, on the glove that
     landed, a few drops on the dirt under him. No wounds, no gore. */
import {rng} from "./r3d-brawl-plan.js";
import {addModernHelmet} from "./r3d-helmet.js";   /* the helmet team's helmet (shell, chin bar, peak, goggles, strap): the one that comes off is the one he wore */
import {OLD} from "./r3d-olddays.js";
const PI=Math.PI, TAU=PI*2, clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, sst=(a,b,x)=>{ const t=clamp((x-a)/((b-a)||1e-9),0,1); return t*t*(3-2*t); }, G=(x,s)=>Math.exp(-(x*x)/(s*s));
const SKIN=[0xbc8466,0xa87256,0x956043,0x7e4d35,0x654029,0x4e301f], NSK=6, HAIR=[0x1e1611,0x2a1d14,0x3a2a1c,0x121010,0x46321f,0x4e4843], BLOODHEX=0x7a0a0c, NSP=64;

/* ---------------- shapes (built once) ---------------- */
const NS=40, TH=new Float64Array(NS); for(let i=0;i<NS;i++){ const t=-1+2*i/NS; TH[i]=PI*(0.45*t+0.55*t*t*t); }   /* (round the head: dense at the face, sparse at the back) */
/* the head, eye-relative heights: forward, back, half width */
const HP=[[0.117,0,0,0],[0.112,0.030,0.038,0.030],[0.102,0.055,0.062,0.050],[0.087,0.074,0.080,0.064],[0.068,0.086,0.091,0.072],[0.048,0.092,0.097,0.076],[0.028,0.096,0.099,0.077],[0.012,0.097,0.099,0.077],
  [-0.004,0.093,0.098,0.076],[-0.020,0.094,0.095,0.073],[-0.036,0.095,0.088,0.069],[-0.052,0.096,0.077,0.065],[-0.066,0.095,0.064,0.063],[-0.080,0.092,0.050,0.061],[-0.093,0.088,0.038,0.056],[-0.105,0.082,0.026,0.047],[-0.114,0.070,0.016,0.034],[-0.119,0.050,0.008,0.018]];   /* (a square jaw) */
const RY=[0.110,0.100,0.088,0.078,0.069,0.060,0.052,0.043,0.034,0.023,0.013,0.004,-0.005,-0.014,-0.023,-0.032,-0.040,-0.048,-0.056,-0.063,-0.070,-0.078,-0.086,-0.095,-0.103,-0.110,-0.115];
const NS2=20, TH2=new Float64Array(NS2); for(let i=0;i<NS2;i++){ const t=-1+2*i/NS2; TH2[i]=PI*(0.45*t+0.55*t*t*t); }   /* (the security men's heads: half as many round, half the rings) */
const RY2=[0.110,0.088,0.069,0.052,0.034,0.013,-0.005,-0.023,-0.040,-0.056,-0.070,-0.086,-0.103,-0.115];
const NOSE=[[0.016,0],[0.006,0.004],[-0.006,0.008],[-0.018,0.014],[-0.030,0.022],[-0.038,0.025],[-0.045,0.016],[-0.051,0.004],[-0.056,0]];
/* the helmet round its middle (as r3d-rider-model.js shellPt: 0.142 forward, 0.153 back, 0.127 wide), the chin bar a beak: forward, back, half width, how square the front is */
const MP=[[0.140,0,0,0,2],[0.134,0.050,0.060,0.052,2],[0.118,0.092,0.104,0.092,2],[0.096,0.120,0.130,0.113,2.1],[0.066,0.136,0.146,0.124,2.2],[0.032,0.142,0.152,0.127,2.3],[0.000,0.143,0.153,0.128,2.3],
  [-0.028,0.150,0.150,0.128,2.1],[-0.056,0.166,0.142,0.126,1.9],[-0.084,0.180,0.128,0.121,1.7],[-0.108,0.178,0.108,0.113,1.6],[-0.126,0.160,0.090,0.104,1.6],[-0.136,0.140,0.080,0.098,1.7]];
const MY=[0.134,0.118,0.096,0.074,0.052,0.032,0.016,0.000,-0.016,-0.032,-0.050,-0.068,-0.086,-0.104,-0.120,-0.134];
function tab(T,y,k){ if(y>=T[0][0]) return T[0][k]; for(let i=1;i<T.length;i++) if(y>=T[i][0]){ const a=T[i-1], b=T[i], u=(y-b[0])/(a[0]-b[0]); return b[k]+(a[k]-b[k])*u; } return T[T.length-1][k]; }
function sup(c,s,xf,xb,w,nf,nb,o){ const n=c>=0?nf:nb, e=2/n; o[0]=(c>=0?xf:xb)*Math.sign(c)*Math.pow(Math.abs(c),e); o[1]=w*Math.sign(s)*Math.pow(Math.abs(s),e); return o; }
const SO=[0,0];
/* a geometry being built: positions, colours, the way round of each vertex and its height (for the blood), triangles */
function geo(){ return {p:[],c:[],th:[],y:[],ix:[],r:[]}; }
function vtx(g,x,y,z,c,th,yy){ g.p.push(x,y,z); g.c.push(c[0],c[1],c[2]); g.r.push(c[3]!=null?c[3]:0.55); g.th.push(th==null?99:th); g.y.push(yy==null?99:yy); return g.p.length/3-1; }   /* (a colour's 4th number: how rough it is; cloth is matte, skin and leather less) */
/* rings of NS (closed round), a pole on top and one under: i0 = the first ring's first vertex */
function stitch(g,i0,nr,top,bot,ns){ ns=ns||NS; for(let j=0;j<nr-1;j++) for(let i=0;i<ns;i++){ const a=i0+j*ns+i, b=i0+j*ns+(i+1)%ns, c=a+ns, d=b+ns; g.ix.push(a,c,b, b,c,d); }
  if(top!=null) for(let i=0;i<ns;i++) g.ix.push(top,i0+i,i0+(i+1)%ns);
  if(bot!=null){ const l=i0+(nr-1)*ns; for(let i=0;i<ns;i++) g.ix.push(bot,l+(i+1)%ns,l+i); } }
/* a small ellipsoid (the ears) */
function blob(g,cx,cy,cz,rx,ry,rz,tilt,yaw,c,ao,lo){ const i0=g.p.length/3, nl=lo?6:8, nt=lo?4:6, ct=Math.cos(tilt), st=Math.sin(tilt), cy2=Math.cos(yaw), sy=Math.sin(yaw);
  for(let j=0;j<=nt;j++){ const v=j/nt*PI, sv=Math.sin(v), cv=Math.cos(v); for(let i=0;i<nl;i++){ const u=i/nl*TAU; let x=rx*sv*Math.cos(u), y=ry*cv, z=rz*sv*Math.sin(u); const x1=x*ct-y*st, y1=x*st+y*ct; x=x1*cy2-z*sy; z=x1*sy+z*cy2; y=y1;
      const inner=Math.max(0,Math.sin(u))*sv; vtx(g,cx+x,cy+y,cz+z,[c[0]*(1-ao*inner),c[1]*(1-ao*inner),c[2]*(1-ao*inner)]); } }
  for(let j=0;j<nt;j++) for(let i=0;i<nl;i++){ const a=i0+j*nl+i, b=i0+j*nl+(i+1)%nl, cc=a+nl, d=b+nl; g.ix.push(a,b,cc, b,d,cc); } }

/* ONE MAN'S BARE HEAD (frame: the eye-level middle of the head, +x forward, +y up, +z right) */
function headGeo(o,lo,capT){
  const cp=capT?o.cap:null, cpc=cp?cp.c:null, cpk=cp?1:0;   /* (capT: the head of a security man, with room for a cap: o.cap = {c: its colour} or null for none; the same vertices either way) */
  const g=geo(), sk=o.skin, hc=o.hair, top=vtx(g,0,0.117+o.hT+0.011*cpk,0,cpc||hc,0,0.117), i0=g.p.length/3, TT=lo?TH2:TH, NT=TT.length, RR=lo?RY2:RY;
  for(const y of RR){ const xf=tab(HP,y,1)*o.ls, xb=tab(HP,y,2)*o.ls, jw=y<-0.04?lerp(1,o.js,sst(-0.04,-0.085,y)):1, w=tab(HP,y,3)*o.ws*jw, nr=tab(NOSE,y,1)*o.ns, nsg=y>-0.010?0.085:y>-0.036?0.11:0.19;
    for(let i=0;i<NT;i++){ const th=TT[i], c=Math.cos(th), s=Math.sin(th), at=Math.abs(th); sup(c,s,xf,xb,w,y>0.09?2.0:2.5,2.15,SO); let X=SO[0], Z=SO[1]; const rl=Math.hypot(X,Z)||1, ux=X/rl, uz=Z/rl;
      let dx=c>0?nr*G(th/nsg,1):0, dr=0;
      dx-=0.010*G(at-0.37,0.15)*G(y-0.003,0.011);                         /* the eye sockets */
      dx+=0.005*G(at-0.33,0.33)*G(y-0.021,0.007);                         /* the brow ridge */
      dr+=0.004*G(at-0.85,0.28)*G(y+0.017,0.014); dr-=0.003*G(at-0.95,0.25)*G(y+0.050,0.012);   /* the cheekbones, the hollow under them */
      dx+=0.005*G(th,0.28)*G(y+0.059,0.0055)+0.0045*G(th,0.26)*G(y+0.074,0.0055)-0.003*G(th,0.30)*G(y+0.066,0.0028);   /* the lips, the line of the mouth */
      dx+=0.007*G(th,0.36)*G(y+0.100,0.010);                              /* the chin */
      dr-=0.004*G(at-1.15,0.25)*G(y-0.035,0.018);                         /* the temples */
      /* the hairline: the front, the temples, over the ear, the sideburn, round behind the ear, the nape */
      const H=at<0.55?o.hf:at<1.0?lerp(o.hf,o.ht,sst(0.55,1.0,at)):at<1.22?lerp(o.ht,0.018,sst(1.0,1.22,at)):at<1.50?-0.026:at<1.95?lerp(0.012,-0.012,sst(1.50,1.95,at)):lerp(-0.012,o.nape,sst(1.95,2.6,at));
      const hm=sst(H-0.005,H+0.006,y), thick=o.hT*lerp(0.45,1,sst(0.02,0.09,y));
      const cl=cp?lerp(0.050,0.004,sst(0.35,2.5,at))-0.014*G(at-1.45,0.22):9, cm=cp?sst(cl-0.003,cl+0.003,y):0;   /* (the cap: over the forehead, down over the ears' tops, low at the back) */
      dr+=hm*thick*(1-cm)+0.011*cm; X+=dx+ux*dr; Z+=uz*dr;
      /* the colour: skin, the shadow of the sockets, under the nose, the mouth, under the chin and the jaw, the brows, the eyes, the lips, the stubble, the hair */
      let r=sk[0], gg=sk[1], b=sk[2];
      const lip=G(th,0.24)*(G(y+0.059,0.005)+G(y+0.074,0.005)); r=lerp(r,o.lip[0],0.45*lip); gg=lerp(gg,o.lip[1],0.45*lip); b=lerp(b,o.lip[2],0.45*lip);
      const stb=o.stub*sst(-0.040,-0.052,y)*(1-sst(1.25,1.48,at))*(1-0.8*lip)+o.stub*0.7*G(th,0.30)*G(y+0.052,0.004); r=lerp(r,0.055,stb); gg=lerp(gg,0.045,stb); b=lerp(b,0.040,stb);
      const brw=G(at-0.36,0.20)*G(y-0.020,0.0045)*(at<0.7?1:0.5); r=lerp(r,hc[0],0.55*brw); gg=lerp(gg,hc[1],0.55*brw); b=lerp(b,hc[2],0.55*brw);
      const eye=G(at-0.37,0.060)*G(y-0.002,0.0040); r=lerp(r,0.045,0.65*eye); gg=lerp(gg,0.035,0.65*eye); b=lerp(b,0.030,0.65*eye);
      /* the hair: full on top, thinner on the clipped sides and the nape (skin shows through), a little uneven */
      const ho=hm*o.hO*lerp(0.88,1,sst(0.02,0.07,y))*(0.90+0.10*Math.sin(th*23.0+y*310)*Math.sin(th*7.0-y*170)); r=lerp(r,hc[0],ho); gg=lerp(gg,hc[1],ho); b=lerp(b,hc[2],ho);
      const ao=0.15*G(at-0.37,0.13)*G(y-0.001,0.013)+0.25*G(th,0.22)*G(y+0.052,0.0045)+0.30*G(th,0.30)*G(y+0.066,0.0028)+0.30*sst(-0.100,-0.116,y)+0.22*sst(2.0,2.6,at)*sst(-0.05,-0.08,y)+0.10*sst(0.6,1.2,at)*sst(-0.09,-0.112,y);
      const k=1-clamp(ao,0,0.6); if(cm>0){ const sh=1+0.08*G(y-cl,0.004); r=lerp(r*k,cpc[0]*sh,cm); gg=lerp(gg*k,cpc[1]*sh,cm); b=lerp(b*k,cpc[2]*sh,cm); vtx(g,X,y,Z,[r,gg,b,lerp(0.72,0.86,cm)],th,y); } else vtx(g,X,y,Z,[r*k,gg*k,b*k,0.72-0.10*ho-0.14*lip],th,y); } }   /* (skin matte, hair and lips a little less) */
  const bot=vtx(g,0.040,-0.120,0,[sk[0]*0.6,sk[1]*0.6,sk[2]*0.6,0.75],0,-0.12); stitch(g,i0,RR.length,top,bot,NT);
  if(capT){ /* the bill: from the cap's front edge, out and a little down (no cap: folded flat into the head, its triangles have no size) */
    let jr=0; for(let j=1;j<RR.length;j++) if(Math.abs(RR[j]-0.052)<Math.abs(RR[jr]-0.052)) jr=j;
    const fr=[]; for(let i=0;i<NT;i++) if(Math.abs(TT[i])<0.98) fr.push(i); fr.sort((p,q)=>TT[p]-TT[q]);
    const b0=g.p.length/3, cb=cpc||sk;
    for(const i of fr){ const v=i0+jr*NT+i, x=g.p[v*3], y=g.p[v*3+1], z=g.p[v*3+2], l=Math.hypot(x,z)||1, ux=x/l, uz=z/l, a=Math.abs(TT[i]), L=cp?0.072*Math.cos(a*0.62):0, w=cp?1:0;
      vtx(g,x+ux*0.004*w,y-0.002*w,z+uz*0.004*w,[cb[0]*0.85,cb[1]*0.85,cb[2]*0.85,0.8]); vtx(g,x+ux*L*0.5,y-0.006*w,z+uz*L*0.5,[cb[0],cb[1],cb[2],0.8]); vtx(g,x+ux*L,y-0.016*w,z+uz*L,[cb[0]*1.05,cb[1]*1.05,cb[2]*1.05,0.8]); }
    for(let n=0;n<fr.length-1;n++) for(let q=0;q<2;q++){ const a=b0+n*3+q, bb=a+3; g.ix.push(a,a+1,bb, bb,a+1,bb+1); } }
  /* the ears, a shade redder, darker inside */
  const we=tab(HP,-0.012,3)*o.ws, ec=[sk[0]*1.02,sk[1]*0.90,sk[2]*0.86];
  for(const sd of [-1,1]) blob(g,-0.008,-0.012,sd*(we+0.006),0.017,0.030,0.008,0.20,sd*0.28,ec,0.35,lo);
  return g; }

/* THE NECK: base ring on the chest (round the neck bone), top ring in the head; v from 0 (collar) to 1 (in the skull) */
const NN=14, NRV=[0,0.25,0.5,0.75,1];
function neckGeo(o){ const g=geo(), sk=o.skin; g.v=[]; g.bl=[]; g.tl=[];
  const nb=o.nb||1, nz=o.nb?1.08:1.22;   /* (nb: a narrower neck where no jersey collar hides it: the security) */
  for(const v of NRV){ for(let i=0;i<NN;i++){ const a=i/NN*TAU, c=Math.cos(a), s=Math.sin(a), rb=lerp(0.080*nb,0.068*Math.sqrt(nb),sst(0,0.6,v)), rt=0.064*(o.nb?0.96:1), ft=c>0?1:0;
      /* base (chest frame, from the neck bone) and top (head frame, from the eye-level middle) */
      const bx=-0.016+c*rb*1.0, by=-0.012+0.014*Math.max(0,-c), bz=s*rb*lerp(nz,1.10,v), tx=-0.028+c*rt, ty=-0.058-0.020*ft, tz=s*rt*1.06, w=v*v*(3-2*v); g.bl.push(bx,by,bz); g.tl.push(tx,ty,tz);
      const ao=0.30*(1-sst(0,0.3,v))+0.25*ft*sst(0.55,0.95,v); vtx(g,lerp(bx,tx+0.012,w),lerp(by,ty+0.22,w),lerp(bz,tz,w),[sk[0]*(1-ao),sk[1]*(1-ao),sk[2]*(1-ao),0.78]); g.v.push(v); } }
  for(let j=0;j<NRV.length-1;j++) for(let i=0;i<NN;i++){ const a=j*NN+i, b=j*NN+(i+1)%NN, c=a+NN, d=b+NN; g.ix.push(a,b,c, b,d,c); }
  return g; }

/* A HELMET (frame: its middle, +x forward): the shell in the team's colour, a stripe over the top, the chin bar a beak with two vents, the peak, the goggles in the eye port, the strap, the dark lining at the opening */
function helmGeo(cA,cB,cG,pt){   /* (pt(x, y, z, part): the colour the rider's own helmet has there (part 0 the shell, 1 the chin bar, 2 the peak), or nothing: the plain colours) */
  const g=geo(), dk=[0.02,0.02,0.022], lens=[0.05,0.06,0.07], pad=[0.025,0.025,0.03], top=vtx(g,0,0.140,0,pt?pt(0,0.140,0,0):cA), i0=g.p.length/3;
  for(const y of MY){ const xf=tab(MP,y,1), xb=tab(MP,y,2), w=tab(MP,y,3), nf=tab(MP,y,4);
    for(let i=0;i<NS;i++){ const th=TH[i], c=Math.cos(th), s=Math.sin(th), at=Math.abs(th); sup(c,s,xf,xb,w,nf,2.1,SO); let X=SO[0], Z=SO[1]; const rl=Math.hypot(X,Z)||1;
      const port=(1-sst(0.78,0.92,at))*sst(-0.030,-0.018,y)*(1-sst(0.040,0.052,y)), frame=(1-sst(0.86,0.98,at))*sst(-0.040,-0.028,y)*(1-sst(0.050,0.062,y));
      const inn=0.026*port; X-=X/rl*inn; Z-=Z/rl*inn*0.4;
      const strap=sst(0.88,1.02,at)*sst(-0.006,0.0,y)*(1-sst(0.030,0.036,y)); X+=X/rl*0.004*strap; Z+=Z/rl*0.004*strap;
      let col=cA; const stripe=G(Math.sin(th)*0.3,0.025)*sst(0.03,0.07,y)*(c>-0.95?1:0); if(stripe>0.5) col=cB; if(pt) col=pt(X,y,Z,0);
      if(c>0.55&&y<-0.070) col=pt?pt(X,y,Z,1):cB; if(c>0.80&&y<-0.050&&y>-0.080&&G(Math.abs(th)-0.20,0.07)>0.5) col=dk;   /* (the chin bar, its vents) */
      if(y<-0.128) col=dk; if(strap>0.5) col=dk; if(frame>0.5) col=cG; if(port>0.5) col=lens;
      vtx(g,X,y,Z,col); } }
  stitch(g,i0,MY.length,top,null);
  /* the lining at the opening: a ring inside, a little up */
  const l0=g.p.length/3, LN=[[-0.134,0.84],[-0.105,0.74],[-0.050,0.78],[0.030,0.74],[0.080,0.52]]; for(const q of LN){ const y=q[0]; for(let i=0;i<NS;i++){ const th=TH[i]; sup(Math.cos(th),Math.sin(th),tab(MP,y,1)*q[1],tab(MP,y,2)*q[1],tab(MP,y,3)*q[1],1.9,2.1,SO); vtx(g,SO[0],y,SO[1],pad); } }
  const last=i0+(MY.length-1)*NS; for(let i=0;i<NS;i++){ const a=last+i, b=last+(i+1)%NS, c=l0+i, d=l0+(i+1)%NS; g.ix.push(a,c,b, b,c,d); }
  for(let j=0;j<LN.length-1;j++) for(let i=0;i<NS;i++){ const a=l0+j*NS+i, b=l0+j*NS+(i+1)%NS, c=a+NS, d=b+NS; g.ix.push(a,c,b, b,c,d); }
  { const cp=vtx(g,0,0.098,0,pad), lt=l0+(LN.length-1)*NS; for(let i=0;i<NS;i++) g.ix.push(lt+i,cp,lt+(i+1)%NS); }   /* (the padding goes all the way up inside: no paint is seen through the opening) */
  /* the peak: from the forehead, forward and up */
  const p0=g.p.length/3, NPK=9; for(let r=0;r<3;r++) for(let i=0;i<NPK;i++){ const th=-0.95+1.9*i/(NPK-1), c=Math.cos(th), s=Math.sin(th), f=r*0.045, y=0.070+r*0.018+0.012*s*s; sup(c,s,tab(MP,0.07,1)+0.004+f,0.1,tab(MP,0.07,3)+0.004+f*0.4,2.2,2.1,SO); vtx(g,SO[0],y,SO[1],pt?pt(SO[0],y,SO[1],2):r===2?cB:cA); }
  for(let r=0;r<2;r++) for(let i=0;i<NPK-1;i++){ const a=p0+r*NPK+i, b=a+1, c=a+NPK, d=c+1; g.ix.push(a,c,b, b,c,d); }
  return g; }

/* THE HELMET THAT COMES OFF, as he wore it: the helmet team's shape (r3d-helmet.js addModernHelmet, the Fire TV tier, about 1,500 triangles), its colours put in the vertices here (the team's shader
   paints the worn one): the shell in his first colour, the lower front and the chin bar in the second with a dark line between, the peak in the second with a dark underside, a strap and goggle frame, a mirror lens.
   Its normals are the helmet team's own (hard edges between patches). The seasons of the open-face helmet keep helmGeo below. */
export const HPART={JERSEY:0,SLEEVE:1,GLOVE:2,PANTS:3,BOOT:4,GEAR:5,SHELL:6,TRIM:7,STRAP:8,LENS:9,CHIN:10,FRAME:11};   /* (r3d-rider-model.js PART) */
/* its paint: the helmet team's (r3d-helmet.js HELM_FS_PAINT, the shader that paints the worn one) for each vertex, the big areas only: the shell's design (one of six, chosen by the same hash of his style and colours),
   the vents' black scoops, the eye port; the peak's colours; the strap's mean; the goggle frame; the lens's coating. (Thin pinstripes and the woven strap are finer than a vertex here: left out, never speckled.) */
const f32=Math.fround, fr=x=>x-Math.floor(x), mixc=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t], St=d=>sst(-0.0015,0.0015,d), lumc=c=>0.3*c[0]+0.6*c[1]+0.1*c[2];
const satc=c=>{ const mx=Math.max(c[0],c[1],c[2]); return mx>1e-4?(mx-Math.min(c[0],c[1],c[2]))/mx:0; };
function apH(x,y,z){ const qx=((x|0)+32768)>>>0, qy=((y|0)+32768)>>>0, qz=((z|0)+32768)>>>0; let h=(Math.imul(qx,1597334677)^Math.imul(qy,3812015801|0)^Math.imul(qz,2798796415|0))>>>0;   /* (r3d-rider-apparel.js apH, bit for bit) */
  h^=h>>>15; h=Math.imul(h,2246822519|0)>>>0; h^=h>>>13; h=Math.imul(h,3266489917|0)>>>0; h^=h>>>16; return (h&16777215)*5.9604645e-8; }
const LOUD=[[1.0,0.80,0.02],[0.20,1.0,0.10],[1.0,0.30,0.01],[0.05,0.70,1.0],[1.0,0.06,0.40]], LENSM=[[0.56,0.085,0.002],[0.004,0.050,0.47],[0.42,0.015,0.25],[0.05,0.020,0.48],[0.58,0.04,0.012],[0.006,0.25,0.003],[0.015,0.11,0.40]], LANY=[0,0,4,4,1,2,3,5,6,0];
export function helmPaint(sty,C1,C2,C3,year){
  const c1=C1.map(f32), c2=C2.map(f32), c3=C3.map(f32), hp=(sty>>10)&3, hel=(sty>>4)&15, HA=hp===0?c1:hp===1?c2:c3, HB=hp===0?c2:c1, HC=hp===2?c2:c3;
  const hr=apH(sty&4095,Math.floor(f32(c1[0]*255))+256*Math.floor(f32(c1[1]*255)),Math.floor(f32(c2[2]*255))+256*Math.floor(f32(c3[0]*255))), hr2=fr(hr*7.31+0.13), hr3=fr(hr*13.7+0.41), hr5=fr(hr*5.83+0.29);
  const e80=year>1977.5&&year<1990, fluo=!(year>0.5)||year>1985.5; let dsn=e80?(hr<0.45?5:(hr<0.75?3:0)):Math.floor(hr*6); if(!e80&&dsn===5) dsn=Math.floor(hr3*5);
  const K=lumc(HA)>0.30?[0.012,0.012,0.012]:[0.86,0.86,0.86], LC=(hr2<0.40||!fluo)?HC:LOUD[Math.min(4,Math.floor(hr5*5))];
  let VA=HA, VB=HB; const LV=LC; if(satc(HA)<0.22){ if(Math.max(satc(HB),satc(HC))>0.25){ VA=satc(HB)>=satc(HC)?HB:HC; VB=HA; } else if(satc(LV)>0.30){ VA=LV; VB=HA; } }
  const KV=lumc(VA)>0.30?[0.012,0.012,0.012]:[0.86,0.86,0.86], bd=hel&3, ac=(hel>>2)&3, WING=((ac&1)===1&&satc(HC)>0.35&&lumc(HC)<0.55)?HC:[0.016,0.016,0.016];
  let SA=HB; const lA=lumc(HA), lB=lumc(HB), lC=lumc(HC); if(lB<0.10) SA=lC>=lA?(lC>0.10?HC:[0.55,0.55,0.55]):(lA>0.10?HA:[0.55,0.55,0.55]); const STR=mixc(SA,[0.030,0.030,0.036],0.5);
  const FRM=mixc([0.020,0.020,0.020],HB.map(v=>v*0.55),0.55);
  let lens=LANY[Math.floor(fr(hr5*3.71+0.19)*10)]; { const mx=Math.max(...c1), mn=Math.min(...c1), d=mx-mn; if(!(d<0.06||mx<0.02||hr5<0.5)){ let h=mx===c1[0]?(((c1[1]-c1[2])/d)%6+6)%6:(mx===c1[1]?(c1[2]-c1[0])/d+2:(c1[0]-c1[1])/d+4); h/=6; const b=fr(hr5*9.7)<0.5; lens=h<0.04||h>0.94?(b?2:4):(h<0.17?(b?0:4):(h<0.45?5:(h<0.58?(b?6:1):(h<0.75?(b?1:3):(b?2:3))))); } }
  const LZ=LENSM[Math.min(LENSM.length-1,lens)];
  return {shell:(lx,ly,lz)=>{ let c=HA;
      if(dsn===0){ const e1=(0.36*lx+0.044)-ly, e2=ly-(-0.06*lx-0.004); c=mixc(c,HB,St(Math.min(e1,e2))); const e3=(-0.10*lx-0.050)-ly; c=mixc(c,K,St(e3)); c=mixc(c,HC,St(Math.min(0.009-Math.abs(lz-0.020),ly-0.080))); }
      else if(dsn===1){ const b=ly-(0.012+0.22*lx); c=mixc(HB,HA,St(b)); c=mixc(c,K,St(-(ly+0.060-0.10*lx))); }
      else if(dsn===2){ const zone=St(0.036-Math.abs(ly+0.012+0.12*lx)), bm=mixc(HA,[HA[0]*0.42+HB[0]*0.12+K[0]*0.28+LC[0]*0.18,HA[1]*0.42+HB[1]*0.12+K[1]*0.28+LC[1]*0.18,HA[2]*0.42+HB[2]*0.12+K[2]*0.28+LC[2]*0.18],0.72); c=mixc(HA,bm,zone); const cr=ly-0.070+0.10*lx; c=mixc(c,HB,St(cr)); }
      else if(dsn===3){ const cs=ly+0.40*lx-0.015+0.012*Math.sin(lx*28.0+1.7); c=mixc(HA,HB,St(0.040-Math.abs(cs))); c=mixc(c,K,St(-(ly+0.066))); }
      else if(dsn===4){ const yy=ly+0.006, zone=St(Math.min(0.032-Math.abs(yy),lx+0.105)); c=mixc(c,HB,zone*0.5); c=mixc(c,K,St(-(ly+0.064-0.10*lx))); c=mixc(c,LC,St(Math.min(0.0100-lz,ly-0.075))); }
      else { const y0=0.024-0.044*clamp((lx+0.025)/0.050,0,1); c=mixc(HA,HB,St(ly-y0)); c=mixc(c,K,St(-(ly+0.062))); }
      if(!e80) c=mixc(c,[0.022,0.022,0.022],St(Math.min(0.0525-Math.abs(lx-0.027),0.0115-Math.abs(lz-0.040))*sst(0.042,0.058,ly)));   /* (the vents' black scoops) */
      const ep=(1-sst(0.090,0.104,lz))*sst(0.078,0.068,ly)*sst(0.050,0.090,lx)*sst(-0.075,-0.060,ly); return mixc(c,[0.010,0.010,0.010],ep); },   /* (the eye port's black rubber) */
    peak:(lx,ly,lz)=>{ let c=VA;
      if(bd===0) c=mixc(c,VB,St(0.0215-lz)); else if(bd===1) c=mixc(c,VB,St((lx-0.168)-0.95*lz)); else if(bd===2) c=mixc(c,VB,St(Math.min(0.0215-lz,(lx-0.150)-0.40*lz))); else c=mixc(c,KV,0.25);
      return mixc(c,WING,St(lz-0.071)); },
    strap:STR, frame:FRM, lens:LZ.map(v=>v*0.55) }; }
function modernHelm(PT){
  const g=geo(), NO=[], B={n:0,part:0,I:g.ix,NO:NO,vert:(p,col,sk,at)=>{ const x=p[0], y=p[1], z=p[2], az=Math.abs(z), pt=Math.floor(B.part), dk=!!(at&&at[0]===2), m=col||[1,1,1]; let c;
      if(pt===HPART.LENS) c=[PT.lens[0],PT.lens[1],PT.lens[2],0.10];
      else if(pt===HPART.STRAP) c=[PT.strap[0],PT.strap[1],PT.strap[2],0.85];
      else if(pt===HPART.FRAME) c=[PT.frame[0],PT.frame[1],PT.frame[2],0.45];
      else if(pt===HPART.GEAR) c=[0.40,0.41,0.43,0.30];
      else if(dk) c=[0.016,0.017,0.020,0.65];
      else if(pt===HPART.TRIM){ const q=PT.peak(x,y,az); c=[q[0],q[1],q[2],0.30]; }
      else { const q=PT.shell(x,y,az); c=[q[0]*m[0],q[1]*m[1],q[2]*m[2],0.28]; }
      vtx(g,x,y,z,c); void sk; return B.n++; }};
  addModernHelmet(B,1,{PART:HPART,BN:{HEAD:4},COL:{dark:[0.015,0.016,0.020]},HC:[0,0,0]});
  g.nrm=new Float32Array(B.n*3); for(const q of NO){ g.nrm[q[0]*3]=q[1]; g.nrm[q[0]*3+1]=q[2]; g.nrm[q[0]*3+2]=q[3]; }
  return g; }

/* A SECURITY MAN'S BODY (his head and his neck are a head's parts): a black long-sleeved top under a bright vest with two light bands, dark work trousers, black work boots, bare hands. Every vertex is a RECIPE
   (10 numbers) posed each frame from his joints (r3d-getup.js body(), the riders' chain): kind 0 the trunk, between the frames of the pelvis and the chest; kind 1 a point of a FRAME posed each frame (its middle
   and three axes: P = C + ou U + ov V + oa A, and so the normal). The frames: each arm and each leg is ONE skin from the shoulder (the hip) to the wrist (the ankle), its rings bent round the elbow (the knee) the
   way a limb bends, closed up on the inside and opened on the outside; the shape is a man's (the round of the shoulder, the upper arm, the point of the elbow, the forearm thinning to the wrist out of a cuff; the
   seat, the thigh, the knee, the calf, the trouser leg hanging to a hem over the boot), the forearm turned with the hand. The hands: a palm with its ball, four fingers of three bones and a thumb that close round
   what he holds (r3d-brawl.js secHand: the way each palm faces, how far it is closed). The boots: a heel, a thick sole, a toe box, the shaft under the trousers */
const TOR=[[0,-0.135,0.088,0.094,0.146,0],[0,-0.055,0.104,0.114,0.168,0],[0,0.012,0.108,0.112,0.166,0],[0,0.017,0.110,0.114,0.168,1],[0,0.072,0.108,0.110,0.164,1],[0,0.077,0.108,0.110,0.164,2],[0.5,0.122,0.103,0.105,0.156,2],[0.5,0.127,0.103,0.105,0.156,1],
  [1,0.000,0.112,0.108,0.164,1],[1,0.072,0.122,0.113,0.180,1],[1,0.077,0.122,0.113,0.181,2],[1,0.122,0.124,0.112,0.188,2],[1,0.127,0.124,0.112,0.189,1],[1,0.180,0.118,0.108,0.198,1],[1,0.232,0.100,0.098,0.202,1],[1,0.262,0.090,0.098,0.160,1],[1,0.286,0.080,0.096,0.110,3,0.012],[1,0.314,0.074,0.090,0.088,3,0.030]];   /* (3: the dark top's collar, round the neck, higher at the back) */   /* (which frame 0 .. 1, height, front, back, half width, 0 trousers 1 vest 2 band; a pair of rings at every edge: the bands are sharp) */
const NTS=16, RK=10;
/* an arm, from the elbow (metres: - up to the shoulder, + down to the wrist): the radius on the inside of the bend (the biceps; the palm's side), on the outside (the triceps; the point of the elbow), to his body,
   away from it; 0 the sleeve, 1 its cuff, 2 the dark under the cuff, 3 skin */
const ARM=[[-0.345,0.024,0.026,0.022,0.028,0],[-0.326,0.044,0.047,0.038,0.050,0],[-0.300,0.053,0.057,0.045,0.060,0],[-0.262,0.056,0.058,0.046,0.064,0],[-0.215,0.054,0.055,0.046,0.060,0],
  [-0.115,0.050,0.051,0.045,0.050,0],[-0.070,0.046,0.048,0.044,0.046,0],[-0.032,0.042,0.046,0.042,0.043,0],[0,0.040,0.048,0.041,0.042,0],[0.032,0.043,0.044,0.042,0.046,0],[0.072,0.042,0.040,0.043,0.047,0],
  [0.120,0.038,0.036,0.040,0.042,0],[0.168,0.033,0.031,0.036,0.037,0],[0.212,0.030,0.028,0.033,0.034,0],[0.236,0.031,0.029,0.034,0.035,1],[0.250,0.030,0.028,0.033,0.034,1],[0.253,0.023,0.022,0.028,0.029,2],
  [0.262,0.021,0.020,0.028,0.029,3],[0.278,0.020,0.019,0.029,0.030,3]];
/* a leg, from the knee (- up to the hip, + down to the ankle): the back (the inside of the bend), the front, to the other leg, the outside; 0 the trousers, 1 the hem, 2 inside it */
const LEG=[[-0.505,0.050,0.048,0.045,0.050,0],[-0.470,0.085,0.080,0.080,0.082,0],[-0.430,0.095,0.088,0.086,0.090,0],[-0.375,0.092,0.086,0.082,0.086,0],[-0.230,0.076,0.077,0.069,0.074,0],
  [-0.085,0.063,0.066,0.060,0.062,0],[-0.035,0.060,0.064,0.058,0.060,0],[0,0.058,0.066,0.058,0.060,0],[0.040,0.061,0.063,0.058,0.060,0],[0.100,0.066,0.060,0.060,0.061,0],
  [0.170,0.067,0.059,0.060,0.061,0],[0.330,0.062,0.058,0.058,0.059,0],[0.395,0.062,0.059,0.058,0.060,0],[0.418,0.063,0.060,0.059,0.061,1],[0.424,0.060,0.057,0.056,0.058,1],
  [0.427,0.050,0.048,0.048,0.049,2],[0.433,0.047,0.045,0.045,0.046,2]];
const LIMB=[[0.29,0.27,0.055],[0.43,0.45,0.075]];   /* (the bones as r3d-getup.js has them; how long the bend at the elbow, the knee is) */
/* the right hand (the left one is its mirror), from the wrist: x along it, y out of the palm, z to the thumb. The palm: along, half width, the back, the palm */
const PALM=[[-0.012,0.027,0.018,0.018],[0.004,0.033,0.016,0.018],[0.026,0.039,0.014,0.019],[0.050,0.042,0.013,0.017],[0.072,0.044,0.013,0.014],[0.090,0.043,0.012,0.011]];
/* the fingers (the first .. the little one): the knuckle (along, across), how they spread, the three bones, the radius at the knuckle, at the middle joint, at the last one, at the tip */
const FING=[[0.092,0.027,0.10,0.043,0.025,0.020,0.0094,0.0088,0.0078,0.0068],[0.096,0.008,0.02,0.047,0.029,0.021,0.0097,0.0090,0.0080,0.0070],[0.093,-0.011,-0.06,0.044,0.027,0.020,0.0090,0.0084,0.0074,0.0065],[0.085,-0.028,-0.15,0.034,0.020,0.018,0.0080,0.0074,0.0066,0.0058]];
/* the thumb: its root in the ball of the hand, its three bones and their radii; the way each bone points, open and closed (round over the fingers) */
const THB=[0.014,0.004,0.018], THL=[0.046,0.033,0.028], THR=[0.0135,0.0122,0.0108,0.0098], THO=[[0.66,0.22,0.72],[0.86,0.20,0.47],[0.94,0.15,0.30]], THC=[[0.70,0.50,0.50],[0.60,0.72,0.15],[0.25,0.40,-0.88]];
/* the boot, from the ankle: along the foot, half width, the top (the sole is at -0.088) */
const BOOT=[[-0.080,0.034,0.050],[-0.062,0.040,0.074],[-0.032,0.044,0.082],[0.000,0.045,0.080],[0.035,0.046,0.040],[0.075,0.050,0.002],[0.115,0.053,-0.022],[0.150,0.051,-0.036],[0.180,0.045,-0.045],[0.200,0.034,-0.054]];
function stitchN(g,i0,nr,n){ for(let j=0;j<nr-1;j++) for(let i=0;i<n;i++){ const a=i0+j*n+i, b=i0+j*n+(i+1)%n, c=a+n, d=b+n; g.ix.push(a,c,b, b,c,d); } }
function secGeo(o){
  const g=geo(); g.rk=[]; g.rd=[]; const R=(a,b,c,d,e,f,h,i,j,k)=>{ g.rk.push(a,b||0,c||0,d||0,e||0,f||0,h||0,i||0,j||0,k||0); }, ao=(c,k)=>[c[0]*k,c[1]*k,c[2]*k,c[3]];
  /* the trunk */
  const t0=g.p.length/3;
  for(let r=0;r<TOR.length;r++){ const T=TOR[r], w=T[0], y0=T[1];
    const bw=o.bw||1, bf=1+(o.bb||0)*(w===0?0.7:w===0.5?1:Math.max(0,1-y0/0.20));   /* (his build: broader, a belly over the belt) */
    for(let i=0;i<NTS;i++){ const a=i/NTS*TAU, c=Math.cos(a), s=Math.sin(a); sup(c,s,T[2]*bf*bw,T[3]*bw,T[4]*bw,2.5,2.3,SO); const x=SO[0], z=SO[1], y=y0+(T[6]||0)*(c<0?c*c:0), yp=w===1?y+0.26:y, yc=w===1?y:y-0.26; let nx=x/(T[2]*T[2]), nz=z/(T[4]*T[4]), ny=r===TOR.length-1?0.9*Math.hypot(nx,nz):r===0?-0.4*Math.hypot(nx,nz):0; const nl=Math.hypot(nx,ny,nz)||1;
      let cl=T[5]===0?o.trou:T[5]===2?o.band:T[5]===3?o.top:o.vest; if(r>=TOR.length-3&&c>0.86) cl=o.top;   /* (the vest's V at the neck: the dark top) */
      vtx(g,x,y,z,ao(cl,r===0?0.55:r===1?0.85:1)); R(0,w,x,yp,yc,z,nx/nl,ny/nl,nz/nl); } }
  stitchN(g,t0,TOR.length,NTS);
  { const b=vtx(g,0,-0.15,0,ao(o.trou,0.4)); R(0,0,0,-0.15,-0.41,0,0,-1,0); for(let i=0;i<NTS;i++) g.ix.push(b,t0+(i+1)%NTS,t0+i);
    const t=vtx(g,-0.008,0.320,0,o.top), l=t0+(TOR.length-1)*NTS; R(0,1,-0.008,0.580,0.320,0,0,1,0); for(let i=0;i<NTS;i++) g.ix.push(t,l+i,l+(i+1)%NTS); }
  /* the frames, posed each frame: 0 a ring of a limb (which, along, how much it turns with the hand), 1 a palm, 2 a ring of a finger (side, finger, which), 3 of a thumb (side, which), 4 a boot */
  const FR=(t,a,b,c)=>{ g.rd.push(t,a,b||0,c||0); return g.rd.length/4-1; };
  /* a skin through rows (a frame; how far along; the cross-section round the frame's U and V), n round, closed at both ends; on his left side it is a mirror, so the winding is turned */
  function loft(rows,n,flip,e0,e1){ const i0=g.p.length/3, N=rows.length, Q=rows.map(w=>{ const q=[]; for(let i=0;i<n;i++){ const a=i/n*TAU; q.push(w.sec(Math.cos(a),Math.sin(a))); } return q; });
    for(let r=0;r<N;r++){ const w=rows[r], qa=Q[Math.max(0,r-1)], qb=Q[Math.min(N-1,r+1)], ds=rows[Math.min(N-1,r+1)].s-rows[Math.max(0,r-1)].s;
      for(let i=0;i<n;i++){ const p=Q[r][i], pm=Q[r][(i+n-1)%n], pp=Q[r][(i+1)%n], tx=pp[0]-pm[0], ty=pp[1]-pm[1], sx=qb[i][0]-qa[i][0], sy=qb[i][1]-qa[i][1];
        const nx=ty*ds, ny=-tx*ds, nz=tx*sy-ty*sx, l=Math.hypot(nx,ny,nz)||1; vtx(g,0,0,0,p[2]); R(1,w.f,p[0],p[1],w.oa||0,nx/l,ny/l,nz/l); } }
    const w0=rows[0], w1=rows[N-1], p0=vtx(g,0,0,0,Q[0][0][2]), p1=vtx(g,0,0,0,Q[N-1][0][2]), l=i0+(N-1)*n; R(1,w0.f,w0.pu||0,0,(w0.oa||0)-e0,0,0,-1); R(1,w1.f,w1.pu||0,0,(w1.oa||0)+e1,0,0,1);
    for(let r=0;r<N-1;r++) for(let i=0;i<n;i++){ const a=i0+r*n+i, b=i0+r*n+(i+1)%n, c=a+n, d=b+n; if(flip) g.ix.push(a,c,b, b,c,d); else g.ix.push(a,b,c, b,d,c); }
    for(let i=0;i<n;i++){ const a=i0+i, b=i0+(i+1)%n, c=l+i, d=l+(i+1)%n; if(flip) g.ix.push(p0,a,b, p1,d,c); else g.ix.push(p0,b,a, p1,c,d); } }
  /* the arms and the legs (shaded where a crease is: in the elbow, behind the knee, the armpit, between the legs, where the trousers break over the boot) */
  for(let L=0;L<4;L++){ const arm=L<2, sg=L&1?1:-1, rows=[];
    for(const r of arm?ARM:LEG){ const l=r[0], c0=r[5];
      const gk=arm?(o.ar||1):(o.lr||1); rows.push({f:FR(0,L,l,arm&&l>0?sst(0.02,0.26,l):0), s:l, sec:(c,s)=>{ const u=(c>=0?r[1]:r[2])*c*gk, v=(s>=0?r[4]:r[3])*s*gk;
        const k=(arm?(c0===1?0.82:c0===2?0.30:1)*(1-0.30*Math.max(0,c)*G(l,0.035))*(1-0.30*Math.max(0,-s)*G(l+0.30,0.05))
          :(c0===1?0.85:c0===2?0.28:1)*(1-0.26*Math.max(0,c)*G(l,0.045))*(1-0.40*Math.max(0,-s)*G(l+0.45,0.06))*(1-0.12*Math.max(0,-c)*G(l-0.37,0.012)))*(1-0.06*Math.max(0,-s));
        return [u,v,ao(arm?(c0===3?o.skin:o.top):o.trou,k)]; }}); }
    loft(rows,12,(arm?sg:-sg)<0,arm?0.010:0.012,arm?0.008:0.002); }
  for(let sd=0;sd<2;sd++){ const fl=sd===0;
    /* the palm (its ball under the thumb, the heel of the hand on the other side; lighter on the inside) */
    { const f=FR(1,sd); loft(PALM.map(r=>({f,s:r[0],oa:r[0],sec:(c,s)=>{ sup(c,s,r[3],r[2],r[1],2.2,2.6,SO); let u=SO[0]; const v=SO[1]; if(c>0) u+=(0.0065*G(r[0]-0.030,0.022)*Math.max(0,s)+0.003*G(r[0]-0.045,0.03)*Math.max(0,-s))*c*1.6;
        return [u,v,ao(o.skin,1+0.07*Math.max(0,c))]; }})),8,fl,0.006,0.008); }
    /* the fingers (dark between them at the knuckles) */
    for(let fi=0;fi<4;fi++){ const F=FING[fi], S=[-0.012,0,F[3],F[3]+F[4],F[3]+F[4]+F[5]-0.005], RR=[F[6]*1.03,F[6],F[7],F[8],F[9]], rows=[];
      for(let s=0;s<5;s++) rows.push({f:FR(2,sd,fi,s),s:S[s],sec:(c,sn)=>[RR[s]*(c>0?1.04:0.94)*c,RR[s]*sn,ao(o.skin,(s===0?0.78:s===1&&c<0?0.92:1)*(c>0?1.05:1))]});
      loft(rows,6,fl,0.004,F[9]*0.95); }
    /* the thumb */
    { const S=[0.010,THL[0],THL[0]+THL[1],THL[0]+THL[1]+0.020], rows=[]; for(let s=0;s<4;s++) rows.push({f:FR(3,sd,s),s:S[s],sec:(c,sn)=>[THR[s]*c,THR[s]*1.06*sn,ao(o.skin,s===0?0.9:1)]}); loft(rows,6,fl,0.006,0.010); }
    /* the boot: flat under, a sole a little wider than the leather, the toe cap and the laces worn lighter */
    { const f=FR(4,sd), rows=BOOT.map(r=>({f,s:r[0],oa:r[0],sec:(c,s)=>{ const hy=(r[2]+0.088)/2, yc=r[2]-hy; sup(c,s,hy,hy,r[1],2.6,5,SO); const u=yc+SO[0], sole=u<-0.066;
        return [u,SO[1]*(sole?1.04:1),sole?[0.05,0.045,0.04,0.85]:ao(o.boot,1+(r[0]>0.11&&c>0.3?0.8:0)+(r[0]>0.02&&r[0]<0.1&&c>0.5?0.35:0))]; }}));
      rows[0].pu=-0.02; rows[rows.length-1].pu=-0.068; loft(rows,8,false,0.008,0.012); } }
  return g; }

/* smooth normals of a built geometry */
function normals(g){ const n=new Float32Array(g.p.length), P=g.p;
  for(let t=0;t<g.ix.length;t+=3){ const a=g.ix[t]*3, b=g.ix[t+1]*3, c=g.ix[t+2]*3, ux=P[b]-P[a], uy=P[b+1]-P[a+1], uz=P[b+2]-P[a+2], vx=P[c]-P[a], vy=P[c+1]-P[a+1], vz=P[c+2]-P[a+2], nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
    for(const k of [a,b,c]){ n[k]+=nx; n[k+1]+=ny; n[k+2]+=nz; } }
  for(let i=0;i<n.length;i+=3){ const l=Math.hypot(n[i],n[i+1],n[i+2])||1; n[i]/=l; n[i+1]/=l; n[i+2]/=l; } return n; }

export function createBrawlLook(THREE,o){
  const gy=o.gy||(()=>0), col=new THREE.Color();
  const lin=(hex,k)=>{ col.setHex(hex); return [col.r*(k||1),col.g*(k||1),col.b*(k||1)]; };
  /* the sizes: built once with a neutral man, rebuilt (same counts) for each fight */
  const neutral={skin:lin(SKIN[1]),hair:lin(HAIR[1]),lip:lin(0x8a4a3e),ws:1,ls:1,js:1,ns:1,hT:0.005,hO:1,hf:0.068,ht:0.052,nape:-0.055,stub:0};
  const SB3=[{bw:1.14,bb:0.14,ar:1.15,lr:1.10,top:0x2c2f35,trou:0x2a2d33},{bw:1.0,bb:0.04,ar:1.03,lr:1.04,top:0x434b5c,trou:0x4a5060},{bw:1.20,bb:0.32,ar:1.20,lr:1.15,top:0x3b3e44,trou:0x33363d}];   /* (the security: a stocky one, a lean one, a heavy one) */
  const RG=(c,r)=>{ c.push(r); return c; }, SECL=(o,v,j)=>{ const B=SB3[j||0]; return {skin:o.skin,top:RG(lin(B.top),0.92),vest:RG(lin(v||0xd6e63c),0.82),band:RG(lin(0xb4b6b4),0.42),trou:RG(lin(B.trou),0.90),boot:RG(lin(0x161616),0.45),bw:B.bw,bb:B.bb,ar:B.ar,lr:B.lr}; };   /* (the security: bright vests over black; cotton and twill matte, the light bands and the boots' leather with a sheen) */
  const h0=headGeo(neutral), h2=headGeo(Object.assign({},neutral,{cap:{c:[0.02,0.02,0.025]}}),false,true), n0=neckGeo(neutral), m0=helmGeo([0.5,0.1,0.1],[0.9,0.9,0.9],[0.02,0.02,0.02]), b0=secGeo(SECL(neutral));
  const mN=modernHelm(helmPaint(0,[0.5,0.1,0.1],[0.9,0.9,0.9],[0.2,0.2,0.2],0)), HV=h0.p.length/3, HV2=h2.p.length/3, NV0=n0.p.length/3, MV=Math.ceil(1.15*Math.max(m0.p.length/3,mN.p.length/3)), MT=Math.ceil(1.15*Math.max(m0.ix.length,mN.ix.length)/3), BV=b0.p.length/3, DV=7, NSR=24, NV=2*HV+3*HV2+5*NV0+2*MV+3*BV+(NSP+NSR)*DV;
  const pos=new Float32Array(NV*3), nor=new Float32Array(NV*3), colr=new Float32Array(NV*3), rgh=new Float32Array(NV).fill(0.55);
  const idx=[]; let at=0;
  function part(g,n){ const P={s:at,n:n,bp:null,bn:null,on:false,c0:null}; if(g){ for(const i of g.ix) idx.push(i+at); } at+=n; return P; }
  function partR(n,nt){ const P={s:at,n:n,bp:null,bn:null,on:false,c0:null,i0:idx.length,nt:nt}; for(let i=0;i<nt*3;i++) idx.push(at); at+=n; return P; }   /* (a slot whose triangles are written later: degenerate till then) */
  const HD=[part(h0,HV),part(h0,HV)], NK=[part(n0,NV0),part(n0,NV0)], HM=[partR(MV,MT),partR(MV,MT)], SP=[];
  for(let i=0;i<NSP;i++){ const P=part(null,DV); for(let k=0;k<6;k++) idx.push(P.s,P.s+1+k,P.s+1+(k+1)%6); SP.push(P); }
  const SR=[]; for(let i=0;i<NSR;i++){ const P=part(null,DV); for(let k=0;k<6;k++) idx.push(P.s,P.s+1+k,P.s+1+(k+1)%6); SR.push(P); }   /* (the spray off a head that is hit: 0 .. 11 sweat, 12 .. 17 dirt, 18 .. 23 blood) */
  const I_SEC=idx.length, SB=[]; for(let j=0;j<3;j++){ HD.push(part(h2,HV2)); NK.push(part(n0,NV0)); SB.push(part(b0,BV)); } const I_MAN=(idx.length-I_SEC)/3;   /* (the security's parts come last, each man's together: drawn only up to the last one who is there) */
  const dgeo=new THREE.BufferGeometry(), aP=new THREE.BufferAttribute(pos,3), aN=new THREE.BufferAttribute(nor,3), aC=new THREE.BufferAttribute(colr,3); aP.setUsage(THREE.DynamicDrawUsage); aN.setUsage(THREE.DynamicDrawUsage); aC.setUsage(THREE.DynamicDrawUsage);
  dgeo.setAttribute("position",aP); dgeo.setAttribute("normal",aN); dgeo.setAttribute("color",aC); const aR=new THREE.BufferAttribute(rgh,1); dgeo.setAttribute("rgh",aR); dgeo.setIndex(new THREE.BufferAttribute(NV<65535?new Uint16Array(idx):new Uint32Array(idx),1)); dgeo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e5);
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.55,metalness:0.0,side:THREE.DoubleSide});
  mat.onBeforeCompile=sh=>{ /* (each vertex says how rough it is: the same one draw) */
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nattribute float rgh;\nvarying float vRgh;").replace("#include <begin_vertex>","#include <begin_vertex>\n\tvRgh=rgh;");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying float vRgh;").replace("#include <roughnessmap_fragment>","#include <roughnessmap_fragment>\n\troughnessFactor=vRgh;")
      .replace("#include <lights_fragment_end>","#include <lights_fragment_end>\n\treflectedLight.indirectDiffuse+=diffuseColor.rgb*0.14;\n\tfloat mSk=mix(1.0,0.30,smoothstep(0.50,0.72,vRgh)); reflectedLight.directSpecular*=mSk; reflectedLight.indirectSpecular*=mSk;"); };   /* (a soft fill: under the stadium's lights faces and skin went near black, 25-50 of 255. Skin, cloth and dirt shine little: a lit neck went white as plastic, 255/230/191, where its colour gives 150/97/68; helmets and wet blood keep their gloss) */
  const mesh=new THREE.Mesh(dgeo,mat); mesh.name="mx-brawl-look"; mesh.frustumCulled=false; mesh.castShadow=false; mesh.receiveShadow=false; mesh.visible=false;
  /* a part's base shape (local) and colours from a built geometry */
  function setBase(P,g){ if(P.nt!=null){ const n=g.p.length/3, nt=g.ix.length/3; if(n>P.n||nt>P.nt) return false; const IX=dgeo.index.array; for(let t=0;t<P.nt*3;t++) IX[P.i0+t]=P.s+(t<nt*3?g.ix[t]:0); dgeo.index.needsUpdate=true;
      if(n<P.n){ g={p:g.p.concat(new Array((P.n-n)*3).fill(0)),c:g.c.concat(new Array((P.n-n)*3).fill(0)),r:g.r.concat(new Array(P.n-n).fill(0.5)),th:g.th.concat(new Array(P.n-n).fill(99)),y:g.y.concat(new Array(P.n-n).fill(99)),ix:g.ix,nrm:g.nrm?Float32Array.from([...g.nrm,...new Array((P.n-n)*3).fill(0)]):null}; } }   /* (a helmet slot: its triangles, then the unused vertices at its middle) */
    P.bp=Float32Array.from(g.p); P.bn=g.nrm?Float32Array.from(g.nrm):normals(g); P.c0=Float32Array.from(g.c); P.r0=g.r&&g.r.length===P.n?Float32Array.from(g.r):null; P.th=Float32Array.from(g.th); P.y=Float32Array.from(g.y); colr.set(P.c0,P.s*3); aC.needsUpdate=true; if(g.r&&g.r.length===P.n){ rgh.set(g.r,P.s); aR.needsUpdate=true; } }
  function hide(P){ if(!P.on) return; for(let i=P.s*3;i<(P.s+P.n)*3;i+=3){ pos[i]=0; pos[i+1]=-1e4; pos[i+2]=0; } P.on=false; aP.needsUpdate=true; }
  function put(P,e,tx,ty,tz){ const bp=P.bp, bn=P.bn; let j=P.s*3; for(let i=0;i<P.n*3;i+=3,j+=3){ const x=bp[i], y=bp[i+1], z=bp[i+2], nx=bn[i], ny=bn[i+1], nz=bn[i+2];
      pos[j]=e[0]*x+e[3]*y+e[6]*z+tx; pos[j+1]=e[1]*x+e[4]*y+e[7]*z+ty; pos[j+2]=e[2]*x+e[5]*y+e[8]*z+tz; nor[j]=e[0]*nx+e[3]*ny+e[6]*nz; nor[j+1]=e[1]*nx+e[4]*ny+e[7]*nz; nor[j+2]=e[2]*nx+e[5]*ny+e[8]*nz; }
    P.on=true; aP.needsUpdate=true; aN.needsUpdate=true; }
  /* a quaternion (x y z w at J[k]) as a 3x3 basis, columns = the local axes in the world */
  function basisQ(J,k,e){ const x=J[k], y=J[k+1], z=J[k+2], w=J[k+3]; e[0]=1-2*(y*y+z*z); e[1]=2*(x*y+w*z); e[2]=2*(x*z-w*y); e[3]=2*(x*y-w*z); e[4]=1-2*(x*x+z*z); e[5]=2*(y*z+w*x); e[6]=2*(x*z+w*y); e[7]=2*(y*z-w*x); e[8]=1-2*(x*x+y*y); return e; }
  const QH=new Float64Array(4);
  function halfQ(J,a,b,e){ const s=J[a]*J[b]+J[a+1]*J[b+1]+J[a+2]*J[b+2]+J[a+3]*J[b+3]<0?-1:1; let l=0; for(let k=0;k<4;k++){ QH[k]=J[a+k]+s*J[b+k]; l+=QH[k]*QH[k]; } l=1/(Math.sqrt(l)||1); for(let k=0;k<4;k++) QH[k]*=l; return basisQ(QH,0,e); }
  const mv=(e,x,y,z,out,k)=>{ k=k||0; out[k]=e[0]*x+e[3]*y+e[6]*z; out[k+1]=e[1]*x+e[4]*y+e[7]*z; out[k+2]=e[2]*x+e[5]*y+e[8]*z; return out; };
  /* per man: the chest, the neck and the head frames; the neck bone, the head's eye-level middle and where the helmet's middle sits on it (r3d-rider-pose.js poseJoints) */
  const F9=()=>[0,1,2,3,4].map(()=>new Float64Array(9)), F3=()=>[0,1,2,3,4].map(()=>new Float64Array(3));   /* (0, 1 the fighters, 2 .. 4 the security men) */
  const RC=F9(), RN=F9(), RH=F9(), ON=F3(), HO=F3(), HMd=F3(), V=new Float64Array(6);
  function frames(k,J){ basisQ(J,10,RC[k]); halfQ(J,10,14,RN[k]); basisQ(J,14,RH[k]); mv(RC[k],0.008,k>=2?0.238:0.27,0,V);   /* (the security: the head 3 cm lower on the neck, in the collar of the dark top) */ ON[k][0]=J[7]+V[0]; ON[k][1]=J[8]+V[1]; ON[k][2]=J[9]+V[2];
    mv(RN[k],0.004,0.08,0,V); const ox=ON[k][0]+V[0], oy=ON[k][1]+V[1], oz=ON[k][2]+V[2]; mv(RH[k],0.008,0.140,0,V); HO[k][0]=ox+V[0]; HO[k][1]=oy+V[1]; HO[k][2]=oz+V[2]; mv(RH[k],0.008,0.132,0,V); HMd[k][0]=ox+V[0]; HMd[k][1]=oy+V[1]; HMd[k][2]=oz+V[2]; }
  /* the neck: each vertex half on the chest and half on the head */
  function neck(k){ const P=NK[k], g=NG[k], ec=RC[k], eh=RH[k]; let j=P.s*3; for(let i=0;i<P.n;i++,j+=3){ const v=g.v[i], w=v*v*(3-2*v), b=i*3;
      const bx=ON[k][0]+ec[0]*g.bl[b]+ec[3]*g.bl[b+1]+ec[6]*g.bl[b+2], by=ON[k][1]+ec[1]*g.bl[b]+ec[4]*g.bl[b+1]+ec[7]*g.bl[b+2], bz=ON[k][2]+ec[2]*g.bl[b]+ec[5]*g.bl[b+1]+ec[8]*g.bl[b+2];
      const tx=HO[k][0]+eh[0]*g.tl[b]+eh[3]*g.tl[b+1]+eh[6]*g.tl[b+2], ty=HO[k][1]+eh[1]*g.tl[b]+eh[4]*g.tl[b+1]+eh[7]*g.tl[b+2], tz=HO[k][2]+eh[2]*g.tl[b]+eh[5]*g.tl[b+1]+eh[8]*g.tl[b+2];
      pos[j]=lerp(bx,tx,w); pos[j+1]=lerp(by,ty,w); pos[j+2]=lerp(bz,tz,w);
      const nx=lerp(ec[0]*P.bn[b]+ec[3]*P.bn[b+1]+ec[6]*P.bn[b+2],eh[0]*P.bn[b]+eh[3]*P.bn[b+1]+eh[6]*P.bn[b+2],w), ny=lerp(ec[1]*P.bn[b]+ec[4]*P.bn[b+1]+ec[7]*P.bn[b+2],eh[1]*P.bn[b]+eh[4]*P.bn[b+1]+eh[7]*P.bn[b+2],w), nz=lerp(ec[2]*P.bn[b]+ec[5]*P.bn[b+1]+ec[8]*P.bn[b+2],eh[2]*P.bn[b]+eh[5]*P.bn[b+1]+eh[8]*P.bn[b+2],w);
      nor[j]=nx; nor[j+1]=ny; nor[j+2]=nz; } P.on=true; aP.needsUpdate=true; aN.needsUpdate=true; }
  const NG=[n0,n0,n0,n0,n0];
  /* ---------------- the security men: posed from their joints ---------------- */
  const NRF=b0.rd.length/4, RD=Float32Array.from(b0.rd), RF=new Float64Array(NRF*12), EP=new Float64Array(9), EB=[new Float64Array(9),new Float64Array(9)];
  const GM=new Float64Array(36), TW=new Float64Array(6), GOK=[false,false,false], LB=new Float64Array(80), HX=new Float64Array(32), FG=new Float64Array(144), TB=new Float64Array(48), OR=new Float64Array(3);
  const wrapA=a=>a-TAU*Math.round(a/TAU);
  /* the part of (x, y, z) square to the unit (ax, ay, az), as a unit, into OR (false when there is too little of it) */
  function orth(x,y,z,ax,ay,az){ const n=Math.hypot(x,y,z)||1; x/=n; y/=n; z/=n; const d=x*ax+y*ay+z*az; x-=d*ax; y-=d*ay; z-=d*az; const l=Math.hypot(x,y,z); if(l<0.2) return false; OR[0]=x/l; OR[1]=y/l; OR[2]=z/l; return true; }
  function setF(i,cx,cy,cz,ux,uy,uz,vx,vy,vz,ax,ay,az){ const f=i*12; RF[f]=cx; RF[f+1]=cy; RF[f+2]=cz; RF[f+3]=ux; RF[f+4]=uy; RF[f+5]=uz; RF[f+6]=vx; RF[f+7]=vy; RF[f+8]=vz; RF[f+9]=ax; RF[f+10]=ay; RF[f+11]=az; }
  /* a frame given in a hand's own (the right hand's: on the left the thumb's side is turned over) */
  function setH(i,sd,cx,cy,cz,ux,uy,uz,vx,vy,vz,ax,ay,az){ const o=sd*16, ms=HX[o+13], X0=HX[o], X1=HX[o+1], X2=HX[o+2], Y0=HX[o+3], Y1=HX[o+4], Y2=HX[o+5], Z0=HX[o+6]*ms, Z1=HX[o+7]*ms, Z2=HX[o+8]*ms;
    setF(i,HX[o+9]+X0*cx+Y0*cy+Z0*cz,HX[o+10]+X1*cx+Y1*cy+Z1*cz,HX[o+11]+X2*cx+Y2*cy+Z2*cz, X0*ux+Y0*uy+Z0*uz,X1*ux+Y1*uy+Z1*uz,X2*ux+Y2*uy+Z2*uz, X0*vx+Y0*vy+Z0*vz,X1*vx+Y1*vy+Z1*vz,X2*vx+Y2*vy+Z2*vz, X0*ax+Y0*ay+Z0*az,X1*ax+Y1*ay+Z1*az,X2*ax+Y2*ay+Z2*az); }
  /* the hands: X along each (the wrist bends 70 degrees at most), Y out of its palm (r3d-brawl.js secHand; else to his leg), Z = X x Y, the wrist, how far it is closed; then its fingers and its thumb in its own frame:
     every bone of a finger turns towards the palm (at the knuckle, the middle joint, the last one), and they spread less as they close; the thumb comes round over them */
  function hands(J,EC,HP){ for(let sd=0;sd<2;sd++){ const e=18+sd*9, o=sd*16, sg=sd?1:-1;
      let fx=J[e+3]-J[e], fy=J[e+4]-J[e+1], fz=J[e+5]-J[e+2]; const fl=Math.hypot(fx,fy,fz)||1; fx/=fl; fy/=fl; fz/=fl;
      let x=J[e+6], y=J[e+7], z=J[e+8]; const hl=Math.hypot(x,y,z)||1; x/=hl; y/=hl; z/=hl;
      if(x*fx+y*fy+z*fz<0.34&&orth(x,y,z,fx,fy,fz)){ x=fx*0.34+OR[0]*0.94; y=fy*0.34+OR[1]*0.94; z=fz*0.34+OR[2]*0.94; }
      if(!(HP&&orth(HP[sd*4],HP[sd*4+1],HP[sd*4+2],x,y,z))&&!orth(-sg*EC[6],-sg*EC[7],-sg*EC[8],x,y,z)&&!orth(-EC[0],-EC[1],-EC[2],x,y,z)) orth(EC[3],EC[4],EC[5],x,y,z);
      const a=OR[0], b=OR[1], c=OR[2], gr=clamp(HP?HP[sd*4+3]:0.35,0,1);
      HX[o]=x; HX[o+1]=y; HX[o+2]=z; HX[o+3]=a; HX[o+4]=b; HX[o+5]=c; HX[o+6]=y*c-z*b; HX[o+7]=z*a-x*c; HX[o+8]=x*b-y*a; HX[o+9]=J[e+3]; HX[o+10]=J[e+4]; HX[o+11]=J[e+5]; HX[o+12]=gr; HX[o+13]=sg;
      for(let fi=0;fi<4;fi++){ const F=FING[fi], cu=clamp(gr*(1+0.06*fi),0,1), sp=F[2]*(1-0.7*gr), cb=Math.cos(sp), sb=Math.sin(sp), q=(sd*4+fi)*18, t1=1.35*cu, t2=t1+1.70*cu, t3=t2+1.0*cu;
        FG[q]=cb; FG[q+1]=sb; FG[q+2]=t1; FG[q+3]=t2; FG[q+4]=t3; let px=F[0], py=-0.002, pz=F[1]; FG[q+5]=px; FG[q+6]=py; FG[q+7]=pz;
        for(let k=0;k<3;k++){ const t=k===0?t1:k===1?t2:t3, l=F[3+k], ct=Math.cos(t); px+=l*ct*cb; py+=l*Math.sin(t); pz+=l*ct*sb; FG[q+8+k*3]=px; FG[q+9+k*3]=py; FG[q+10+k*3]=pz; } }
      let bx=THB[0], by=THB[1], bz=THB[2]; const tq=sd*24;
      for(let s=0;s<3;s++){ let dx=lerp(THO[s][0],THC[s][0],gr), dy=lerp(THO[s][1],THC[s][1],gr), dz=lerp(THO[s][2],THC[s][2],gr); const l=Math.hypot(dx,dy,dz)||1; dx/=l; dy/=l; dz/=l;
        TB[tq+s*6]=bx; TB[tq+s*6+1]=by; TB[tq+s*6+2]=bz; TB[tq+s*6+3]=dx; TB[tq+s*6+4]=dy; TB[tq+s*6+5]=dz; bx+=dx*THL[s]; by+=dy*THL[s]; bz+=dz*THL[s]; } } }
  /* the limbs: the middle joint, the ways of the two bones, the bend, the way it bends (kept from picture to picture: square to the upper bone, turned to this picture's as soon as the limb is bent enough to tell),
     how long the bones are; the turn of the forearm (the palm's side of the wrist to the way the palm faces, within what a forearm turns) */
  function limbs(J,EC,jj){ for(let L=0;L<4;L++){ const arm=L<2, sd=L&1, sg=sd?1:-1, o=L*20, m=arm?18+sd*9:36+sd*10, q=(jj*4+L)*3, e=arm?EC:EP, es=arm?1:-1;
      if(arm) mv(EC,0,0.23,0.215*sg,V); else mv(EP,0,-0.03,0.095*sg,V); const rx=(arm?J[7]:J[0])+V[0], ry=(arm?J[8]:J[1])+V[1], rz=(arm?J[9]:J[2])+V[2];
      const bx=J[m], by=J[m+1], bz=J[m+2]; let ux=bx-rx, uy=by-ry, uz=bz-rz; const LU=Math.hypot(ux,uy,uz)||1e-6; ux/=LU; uy/=LU; uz/=LU;
      let lx=J[m+3]-bx, ly=J[m+4]-by, lz=J[m+5]-bz; const LL=Math.hypot(lx,ly,lz)||1e-6; lx/=LL; ly/=LL; lz/=LL;
      const gx=uy*lz-uz*ly, gy=uz*lx-ux*lz, gz=ux*ly-uy*lx, sn=Math.hypot(gx,gy,gz), th=Math.atan2(sn,ux*lx+uy*ly+uz*lz);
      if(!GOK[jj]){ GM[q]=e[6]*es; GM[q+1]=e[7]*es; GM[q+2]=e[8]*es; }
      if(!orth(GM[q],GM[q+1],GM[q+2],ux,uy,uz)&&!orth(e[6]*es,e[7]*es,e[8]*es,ux,uy,uz)) orth(EC[0],EC[1],EC[2],ux,uy,uz);
      let mx=OR[0], my=OR[1], mz=OR[2];
      if(sn>1e-5){ const k=sst(0.03,0.20,sn); mx+=(gx/sn-mx)*k; my+=(gy/sn-my)*k; mz+=(gz/sn-mz)*k; const l=Math.hypot(mx,my,mz)||1; mx/=l; my/=l; mz/=l; }
      GM[q]=mx; GM[q+1]=my; GM[q+2]=mz;
      LB[o]=bx; LB[o+1]=by; LB[o+2]=bz; LB[o+3]=ux; LB[o+4]=uy; LB[o+5]=uz; LB[o+6]=lx; LB[o+7]=ly; LB[o+8]=lz; LB[o+9]=th; LB[o+11]=mx; LB[o+12]=my; LB[o+13]=mz;
      LB[o+14]=LU/LIMB[arm?0:1][0]; LB[o+15]=LL/LIMB[arm?0:1][1]; LB[o+16]=0; LB[o+17]=arm?sg:-sg;
      if(arm){ const h=sd*16, w=jj*2+sd; let tau=TW[w];
        if(orth(mx,my,mz,lx,ly,lz)){ const g0=OR[0], g1=OR[1], g2=OR[2], f0=g1*lz-g2*ly, f1=g2*lx-g0*lz, f2=g0*ly-g1*lx;
          if(orth(HX[h+3],HX[h+4],HX[h+5],lx,ly,lz)) tau=Math.atan2((OR[0]*g0+OR[1]*g1+OR[2]*g2)*sg,OR[0]*f0+OR[1]*f1+OR[2]*f2); }
        if(GOK[jj]) tau=TW[w]+wrapA(tau-TW[w]); TW[w]=clamp(tau,-3.0,0.8); LB[o+16]=TW[w]; } }
    GOK[jj]=true; }
  /* a ring of a limb: its way between the two bones' (all of the upper one's above the bend, all of the lower one's below it), on the curve through the joint, turned with the hand on the forearm */
  function limbRing(i,L,l,tw){ const o=L*20, dl=LIMB[L<2?0:1][2], w=sst(-dl,dl,l), th=LB[o+9];
    let a=1-w, b=w; if(th>1e-3){ const s=Math.sin(th); a=Math.sin((1-w)*th)/s; b=Math.sin(w*th)/s; }
    let dx=LB[o+3]*a+LB[o+6]*b, dy=LB[o+4]*a+LB[o+7]*b, dz=LB[o+5]*a+LB[o+8]*b; const dn=Math.hypot(dx,dy,dz)||1; dx/=dn; dy/=dn; dz/=dn;
    const le=l*(l<0?LB[o+14]:LB[o+15]), sl=LB[o+17]; orth(LB[o+11],LB[o+12],LB[o+13],dx,dy,dz); const gx=OR[0], gy=OR[1], gz=OR[2];
    let ux=gy*dz-gz*dy, uy=gz*dx-gx*dz, uz=gx*dy-gy*dx, vx=gx*sl, vy=gy*sl, vz=gz*sl; const t=LB[o+16]*tw;
    if(t!==0){ const c=Math.cos(t), s=Math.sin(t), px=ux, py=uy, pz=uz; ux=c*px+s*vx; uy=c*py+s*vy; uz=c*pz+s*vz; vx=c*vx-s*px; vy=c*vy-s*py; vz=c*vz-s*pz; }
    setF(i,LB[o]+dx*le,LB[o+1]+dy*le,LB[o+2]+dz*le,ux,uy,uz,vx,vy,vz,dx,dy,dz); }
  /* a ring of a finger: inside the palm, at the knuckle, the middle joint, the last joint (each half way between its two bones), by the tip */
  function fingRing(i,sd,fi,s){ const q=(sd*4+fi)*18, cb=FG[q], sb=FG[q+1]; let th, cx, cy, cz;
    if(s===0){ th=0; cx=FG[q+5]-0.012*cb; cy=FG[q+6]; cz=FG[q+7]-0.012*sb; }
    else if(s<4){ const k=q+5+(s-1)*3; th=s===1?FG[q+2]*0.5:(FG[q+s]+FG[q+s+1])*0.5; cx=FG[k]; cy=FG[k+1]; cz=FG[k+2]; }
    else { th=FG[q+4]; const ct=Math.cos(th); cx=FG[q+14]-0.005*ct*cb; cy=FG[q+15]-0.005*Math.sin(th); cz=FG[q+16]-0.005*ct*sb; }
    const ct=Math.cos(th), st=Math.sin(th); setH(i,sd,cx,cy,cz,-st*cb,ct,-st*sb,-sb,0,cb,ct*cb,st,ct*sb); }
  /* a ring of a thumb: in the ball of the hand, at its two joints (half way), towards the tip */
  function thumbRing(i,sd,s){ const t=sd*24; let cx, cy, cz, ax, ay, az;
    if(s===0){ ax=TB[t+3]; ay=TB[t+4]; az=TB[t+5]; cx=TB[t]+ax*0.010; cy=TB[t+1]+ay*0.010; cz=TB[t+2]+az*0.010; }
    else if(s<3){ const k=t+s*6; ax=TB[k-3]+TB[k+3]; ay=TB[k-2]+TB[k+4]; az=TB[k-1]+TB[k+5]; const l=Math.hypot(ax,ay,az)||1; ax/=l; ay/=l; az/=l; cx=TB[k]; cy=TB[k+1]; cz=TB[k+2]; }
    else { const k=t+12; ax=TB[k+3]; ay=TB[k+4]; az=TB[k+5]; cx=TB[k]+ax*0.020; cy=TB[k+1]+ay*0.020; cz=TB[k+2]+az*0.020; }
    orth(-0.3,-0.9,0.3,ax,ay,az); const vx=OR[0], vy=OR[1], vz=OR[2]; setH(i,sd,cx,cy,cz,vy*az-vz*ay,vz*ax-vx*az,vx*ay-vy*ax,vx,vy,vz,ax,ay,az); }
  function poseSec(P,J,k,HP){ const rk=P.rk, EC=RC[k], jj=k-2; basisQ(J,3,EP); basisQ(J,42,EB[0]); basisQ(J,52,EB[1]); hands(J,EC,HP); limbs(J,EC,jj);
    for(let i=0;i<NRF;i++){ const r=i*4, t=RD[r], a=RD[r+1];
      if(t===0) limbRing(i,a,RD[r+2],RD[r+3]); else if(t===1) setH(i,a,0,0,0,0,1,0,0,0,1,1,0,0); else if(t===2) fingRing(i,a,RD[r+2],RD[r+3]); else if(t===3) thumbRing(i,a,RD[r+2]);
      else { const e=EB[a], b=39+a*10; setF(i,J[b],J[b+1],J[b+2],e[3],e[4],e[5],e[6],e[7],e[8],e[0],e[1],e[2]); } }
    let j=P.s*3; for(let i=0;i<P.n;i++,j+=3){ const o=i*RK;
      if(rk[o]===0){ const w=rk[o+1], x=rk[o+2], yp=rk[o+3], yc=rk[o+4], z=rk[o+5], nx=rk[o+6], ny=rk[o+7], nz=rk[o+8];
        const ax=J[0]+EP[0]*x+EP[3]*yp+EP[6]*z, ay=J[1]+EP[1]*x+EP[4]*yp+EP[7]*z, az=J[2]+EP[2]*x+EP[5]*yp+EP[8]*z, bx=J[7]+EC[0]*x+EC[3]*yc+EC[6]*z, by=J[8]+EC[1]*x+EC[4]*yc+EC[7]*z, bz=J[9]+EC[2]*x+EC[5]*yc+EC[8]*z;
        pos[j]=lerp(ax,bx,w); pos[j+1]=lerp(ay,by,w); pos[j+2]=lerp(az,bz,w);
        nor[j]=lerp(EP[0]*nx+EP[3]*ny+EP[6]*nz,EC[0]*nx+EC[3]*ny+EC[6]*nz,w); nor[j+1]=lerp(EP[1]*nx+EP[4]*ny+EP[7]*nz,EC[1]*nx+EC[4]*ny+EC[7]*nz,w); nor[j+2]=lerp(EP[2]*nx+EP[5]*ny+EP[8]*nz,EC[2]*nx+EC[5]*ny+EC[8]*nz,w); }
      else { const f=rk[o+1]*12, ou=rk[o+2], ov=rk[o+3], oa=rk[o+4], nu=rk[o+5], nv=rk[o+6], na=rk[o+7];
        pos[j]=RF[f]+RF[f+3]*ou+RF[f+6]*ov+RF[f+9]*oa; pos[j+1]=RF[f+1]+RF[f+4]*ou+RF[f+7]*ov+RF[f+10]*oa; pos[j+2]=RF[f+2]+RF[f+5]*ou+RF[f+8]*ov+RF[f+11]*oa;
        nor[j]=RF[f+3]*nu+RF[f+6]*nv+RF[f+9]*na; nor[j+1]=RF[f+4]*nu+RF[f+7]*nv+RF[f+10]*na; nor[j+2]=RF[f+5]*nu+RF[f+8]*nv+RF[f+11]*na; } }
    P.on=true; aP.needsUpdate=true; aN.needsUpdate=true; }
  /* ---------------- the blood ---------------- */
  const BLD=lin(BLOODHEX), BLD2=lin(0x5a0709);
  { const SW=lin(0xb9c2c6), DI=lin(0x4a3524); SR.forEach((P,i)=>{ const c=i<12?SW:i<18?DI:BLD; for(let v=0;v<DV;v++){ colr[(P.s+v)*3]=c[0]; colr[(P.s+v)*3+1]=c[1]; colr[(P.s+v)*3+2]=c[2]; rgh[P.s+v]=i<12?0.15:i<18?0.9:0.25; } P.bp=new Float32Array(DV*3); P.bn=new Float32Array(DV*3); for(let k=0;k<6;k++){ const a=k/6*TAU; P.bp[3+k*3]=Math.cos(a); P.bp[5+k*3]=Math.sin(a); } for(let v=0;v<DV;v++) P.bn[v*3+1]=1; }); }
  for(const P of SP){ for(let v=0;v<DV;v++){ colr[(P.s+v)*3]=BLD[0]; colr[(P.s+v)*3+1]=BLD[1]; colr[(P.s+v)*3+2]=BLD[2]; } P.bp=new Float32Array(DV*3); P.bn=new Float32Array(DV*3);
    P.bp[0]=0; P.bp[1]=0.15; P.bp[2]=0; for(let k=0;k<6;k++){ const a=k/6*TAU; P.bp[3+k*3]=Math.cos(a); P.bp[4+k*3]=0; P.bp[5+k*3]=Math.sin(a); } for(let v=0;v<DV;v++){ P.bn[v*3+1]=1; } }
  let SPOTS=[], SPRAY=[], nSp=0, lastS=null, BL=[], paintT=0; const DIRT=lin(0x4b3726), SRU=new Int32Array(3); const PLV=new Float64Array(3), PLS=[null,null,null];
  /* the faces: how much each wound has bled at T (more after every punch that lands on him) */
  function level(b,T,PL,r){ if(T<b.t) return 0; let lv=0.50*sst(b.t,b.t+0.7,T)+0.015*(T-b.t); for(const w of PL.blows){ if(w.who===r||w.t<b.t+0.15) continue; if(w.land===1||w.kind==="down"&&w.land!==3) lv+=(0.22+0.14*(w.pw||0.5))*sst(w.t,w.t+0.8,T); } return clamp(lv,0,1); }
  /* the mouth: open when he shouts (while he points and yells, as he shoves, while he is dragged off and led away), in syllables; the jaw drops up to 1.3 cm, the lips part dark (paint) */
  const SHO=new Float64Array(2);
  function shoutOf(k,T,PL){ const r=lastF.role(k); let s=0; for(const p of PL.point) if(p.who===r) s=Math.max(s,sst(p.t0,p.t0+0.2,T)*(1-sst(p.t1-0.1,p.t1+0.3,T)));
    for(const w of PL.shove) if(w.who===r) s=Math.max(s,sst(w.t-0.15,w.t+0.05,T)*(1-sst(w.t+0.5,w.t+0.9,T)));
    const s0=PL.sec&&PL.sec.length?PL.sec[0].t:9e9; if(T>s0+0.4) s=Math.max(s,0.85*(1-sst(PL.tEnd-2.5,PL.tEnd-1,T)));
    return s>0?s*clamp(0.55+0.55*Math.sin(T*8.3+k*1.7)*Math.sin(T*2.9+k*0.6),0,1):0; }
  function jaw(k,sh){ if(sh<=0.02) return; const P=HD[k], e=RH[k], yy=P.y, th=P.th; let j=P.s*3;
    for(let i=0;i<P.n;i++,j+=3){ const y=yy[i], t=th[i]; if(y>-0.066||t>9) continue; const w=sh*sst(1.5,0.5,Math.abs(t))*sst(-0.066,-0.073,y); if(w<=0) continue; const dy=-0.013*w, dx=-0.004*w;
      pos[j]+=e[0]*dx+e[3]*dy; pos[j+1]+=e[1]*dx+e[4]*dy; pos[j+2]+=e[2]*dx+e[5]*dy; } }
  function paint(k,T,PL){ const P=HD[k], r=lastF.role(k), th=P.th, yy=P.y, c0=P.c0, sh=SHO[k]; let any=false; for(const b of BL) if(b.who===r&&T>=b.t) any=true; if(!any&&!P.painted&&sh<=0.02) return; P.painted=true;
    const L=PLV, S=PLS; let n=0; for(const b of BL){ if(b.who!==r||n>2) continue; L[n]=level(b,T,PL,r); S[n]=b; n++; }
    let j=P.s*3; for(let i=0;i<P.n;i++,j+=3){ const t=th[i], y=yy[i]; if(t>9){ continue; } let m=0;
      for(let q=0;q<n;q++){ const lv=L[q]; if(lv<=0) continue; const b=S[q], sd=b.side;
        /* (from the nostrils over the lip and the chin; from a split at the corner of the mouth down the chin; from a cut in the eyebrow down beside the eye and over the cheek; wider and longer as it goes on) */
        if(b.src==="nose"){ const y0=-0.044, len=0.045+0.105*lv, tc=sd*0.05+sd*0.45*Math.max(0,y0-y), wv=0.20+0.24*lv; m=Math.max(m,G(t-tc,wv)*(y<y0+0.006?1:0)*sst(y0-len-0.008,y0-len+0.008,y),0.9*G(t,0.16)*G(y-y0,0.008)); if(lv>0.45) m=Math.max(m,0.85*G(t+sd*0.06,0.07+0.05*lv)*(y<y0?1:0)*sst(y0-0.05-0.006,y0-0.05+0.006,y)); m=Math.max(m,0.85*lv*G(t,0.40)*G(y+0.062,0.016)); }
        else if(b.src==="lip"){ const y0=-0.072, len=0.035+0.085*lv, tc=sd*0.12+sd*0.25*Math.max(0,y0-y); m=Math.max(m,G(t-tc,0.15+0.16*lv)*(y<y0+0.006?1:0)*sst(y0-len-0.007,y0-len+0.007,y),0.95*G(t-sd*0.12,0.09)*G(y-y0,0.009)); }
        else { const y0=0.024, len=0.035+0.11*lv, tc=sd*(0.50+0.40*Math.max(0,y0-y)/0.1); m=Math.max(m,G(t-tc,0.10+0.08*lv)*(y<y0+0.006?1:0)*sst(y0-len-0.008,y0-len+0.008,y),0.95*G(t-sd*0.50,0.13)*G(y-y0,0.010)); }
        m=Math.max(m,0.45*lv*G(t-sd*0.8,0.35)*G(y+0.03,0.035));
        if(b.src!=="brow"&&lv>0.4) m=Math.max(m,0.75*sst(0.4,0.8,lv)*G(t-sd*0.42,0.24)*G(y+0.050+0.04*Math.max(0,sd*t-0.2),0.010));   /* (wiped with the back of a glove: a smear from the nose out over the cheek) */ }
      m=clamp(1.30*m,0,0.97); const dk=sst(0.55,0.95,m), br=lerp(BLD[0],BLD2[0],dk), bg=lerp(BLD[1],BLD2[1],dk), bb=lerp(BLD[2],BLD2[2],dk);   /* (thicker where it runs: darker; a dull wet sheen, never a white glint) */
      colr[j]=lerp(c0[i*3],br,m); colr[j+1]=lerp(c0[i*3+1],bg,m); colr[j+2]=lerp(c0[i*3+2],bb,m); if(P.r0) rgh[P.s+i]=lerp(P.r0[i],0.34,m);
      if(sh>0.02){ const mo=sh*G(t,0.24)*G(y+0.0672,0.0052); if(mo>0.01){ colr[j]=lerp(colr[j],0.030,mo); colr[j+1]=lerp(colr[j+1],0.008,mo); colr[j+2]=lerp(colr[j+2],0.008,mo); } } }   /* (the mouth open: dark inside) */
    aC.needsUpdate=true; aR.needsUpdate=true; }
  /* the drops: on the jersey (chest frame), on a glove, on the dirt (made at the start of the fight, seeded) */
  function spot(kind,man,t,x,y,z,rw,rt,ex){ if(SPOTS.length>=NSP) return; const s={kind,man,t,x,y,z,rw,rt,hand:0,wx:0,wz:0,set:false,dk:0}; if(ex) Object.assign(s,ex); SPOTS.push(s); }
  function makeSpots(F){ SPOTS=[]; const PL=F.plan(), r=rng(PL.seed*7.31+3.7);
    for(const b of BL){ const man=F.role(0)===b.who?0:1, other=1-man, ro=b.who;
      let t=b.t+0.7; for(let i=0;i<14;i++){ const sm=i===2||i===6||i===10, zs=(r()<0.5?-1:1)*(0.025+0.075*r()); spot(1,man,t,0.158,0.13+0.10*r(),zs,sm?0.064:0.018+0.020*r(),sm?0.016:0.012+0.008*r(),{dk:r()}); t+=0.5+0.9*r(); }   /* (down the collar and off to one side, where it runs from the chin: never on his number) */
      if(PL.down&&b.who===PL.down.bot) spot(1,other,PL.down.tMount+0.8,0.150,0.17,(r()<0.5?-1:1)*0.12,0.050,0.014,{dk:r()});   /* (his blood on the other man's jersey, from the ground: a smear by the shoulder) */
      let ng=0; for(const w of PL.blows){ if(w.who===ro||w.land!==1||w.t<b.t||ng>=3) continue; spot(2,other,w.t+0.04,0,0,0,0.028,0.014,{hand:w.hand}); ng++; }
      t=b.t+1.4; for(let i=0;i<6;i++){ spot(3,man,t,0,0,0,0.011+0.012*r(),0.004,{ox:(r()-0.5)*0.16,oz:(r()-0.5)*0.16}); t+=1.3+1.8*r(); } }
    /* the dirt they pick up on the ground: smears on the back and the shoulders of both when they go down */
    const D=PL.down; if(D) for(let k=0;k<2;k++) for(let i=0;i<5;i++){ const bk=k===(F.role(0)===D.bot?0:1)?1:0.5; spot(1,k,D.tFall+0.15+0.5*r(),-0.150+0.02*r(),0.02+0.20*r(),(r()-0.5)*0.22,(0.035+0.035*r())*bk,0.012,{col:DIRT,dk:r()}); }
    nSp=SPOTS.length;
    /* (blood soaks into the jersey and into the dirt: darker and dull there, never a bright wet red under the lights; wet only on the glove) */
    for(let i=0;i<nSp;i++){ const Q=SPOTS[i], P=SP[i], kb=Q.col?1:Q.kind===1?0.80+0.20*(Q.dk||0):Q.kind===3?0.55:1, c=Q.col||(Q.kind===1||Q.kind===3?BLD2:BLD), rr=Q.col?0.95:Q.kind===1?0.62:Q.kind===3?0.80:0.38;   /* (soaked into the cloth and the dirt: darker and duller than the wet blood on the face) */
      for(let v=0;v<DV;v++){ const e=v===0?1:0.86; colr[(P.s+v)*3]=c[0]*kb*e; colr[(P.s+v)*3+1]=c[1]*kb*e; colr[(P.s+v)*3+2]=c[2]*kb*e; rgh[P.s+v]=rr; } } aC.needsUpdate=true; aR.needsUpdate=true;
    /* the spray off a head (or a body) that is hit: sweat, dirt off the face, blood once he bleeds (thrown away from the fist, falling) */
    SPRAY=[]; for(const w of PL.blows){ const head=w.land===1||w.kind==="down"&&w.land!==3, body=w.land===2; if(!head&&!body) continue; const man=F.role(0)===w.who?1:0, n=head?7:3, bt=BL.find(x=>x.who!==w.who&&x.t<w.t);
      for(let i=0;i<n;i++){ const ty=bt&&i<2?2:head&&i<5?0:1; SPRAY.push({t:w.t+0.012*i,man:man,head:head,ty:ty,f:0.9+1.6*r(),u:(w.kind==="down"?0.4:0.7)+1.3*r(),sd:(r()-0.5)*2.2,life:0.30+0.25*r(),sz:0.0045+0.006*r(),nx:r()-0.5,ny:r()-0.3,nz:r()-0.5,set:false,ox:0,oy:0,oz:0,dx:0,dz:0}); } }
    SPRAY.sort((p,q)=>p.t-q.t); }
  /* ---------------- the helmets ---------------- */
  function newHelm(){ return {h:null,n:0,owner:0,carrier:0,tL:9e9,tS:9e9,tR:9e9,tA:0,q0:new Float64Array(4),stage:0,px:0,py:0,pz:0,vx:0,vy:0,vz:0,q:new Float64Array(4),w:new Float64Array(3),e:new Float64Array(9),e0:new Float64Array(9),a0:new Float64Array(3),ap:new Float64Array(3),av:new Float64Array(3),off:new Float64Array(3),acc:0,rest:false,restT:0,dir:1,sp:2,k:"own"}; }
  const HL=[newHelm(),newHelm()];
  /* the anchor of a carried helmet: the middle of both of the carrier's hands, or his right hand when he swings it */
  function anchor(m,one,out){ const J=m.Js; if(one){ out[0]=J[30]+J[33]*0.09; out[1]=J[31]+J[34]*0.09; out[2]=J[32]+J[35]*0.09; } else { out[0]=(J[21]+J[30])/2; out[1]=(J[22]+J[31])/2; out[2]=(J[23]+J[32])/2; } return out; }
  function q2e(q,e){ basisQ(q,0,e); return e; }
  function e2q(e,q){ const t=e[0]+e[4]+e[8]; let x,y,z,w; if(t>0){ const s=Math.sqrt(t+1)*2; w=s/4; x=(e[5]-e[7])/s; y=(e[6]-e[2])/s; z=(e[1]-e[3])/s; } else if(e[0]>e[4]&&e[0]>e[8]){ const s=Math.sqrt(1+e[0]-e[4]-e[8])*2; w=(e[5]-e[7])/s; x=s/4; y=(e[3]+e[1])/s; z=(e[6]+e[2])/s; } else if(e[4]>e[8]){ const s=Math.sqrt(1+e[4]-e[0]-e[8])*2; w=(e[6]-e[2])/s; x=(e[3]+e[1])/s; y=s/4; z=(e[7]+e[5])/s; } else { const s=Math.sqrt(1+e[8]-e[0]-e[4])*2; w=(e[1]-e[3])/s; x=(e[6]+e[2])/s; y=(e[7]+e[5])/s; z=s/4; } q[0]=x; q[1]=y; q[2]=z; q[3]=w; return q; }
  const A3=new Float64Array(3), Q4=new Float64Array(4), E9=new Float64Array(9), E8=new Float64Array(9);
  function nlerpQ(A,a,B,b,w,out){ const d=A[a]*B[b]+A[a+1]*B[b+1]+A[a+2]*B[b+2]+A[a+3]*B[b+3], s=d<0?-1:1; let l=0; for(let k=0;k<4;k++){ out[k]=A[a+k]*(1-w)+s*B[b+k]*w; l+=out[k]*out[k]; } l=1/(Math.sqrt(l)||1); for(let k=0;k<4;k++) out[k]*=l; return out; }
  function helmStep(H,F,men,T,dt){
    const P=HM[H.n], mo=men[H.owner], mc=men[H.carrier];
    if(T<H.tL){ hide(P); H.stage=0; return; }
    if(T<H.tR){ /* carried: it rises off the head with the hands, then goes with the hand that throws it (or both, slammed) */
      const one=H.k!=="slam"&&T>=H.tS, b=one?sst(H.tS,H.tS+0.15,T):0, JO=men[H.owner].Js;
      /* the moment it comes off: it is where the rider's own shell was (that one is hidden now); the hands hold it a hand's width from their middle, never more */
      if(H.stage===0){ H.stage=1; H.tA=T; anchor(mc,false,H.a0); let l=0; for(let q=0;q<3;q++){ H.off[q]=HMd[H.owner][q]-H.a0[q]; l+=H.off[q]*H.off[q]; } l=Math.sqrt(l); if(l>0.20) for(let q=0;q<3;q++) H.off[q]*=0.20/l; for(let q=0;q<4;q++) H.q0[q]=JO[14+q]; H.av[0]=H.av[1]=H.av[2]=0; H.px=HMd[H.owner][0]; H.py=HMd[H.owner][1]; H.pz=HMd[H.owner][2]; }
      const w=sst(H.tA,H.tA+0.25,T);
      anchor(mc,false,A3); let x=A3[0]+H.off[0], y=A3[1]+H.off[1], z=A3[2]+H.off[2];
      if(b>0){ anchor(mc,true,V); x=lerp(x,V[0]+H.off[0]*0.35,b); y=lerp(y,V[1]-0.06,b); z=lerp(z,V[2]+H.off[2]*0.35,b); }
      x=lerp(HMd[H.owner][0],x,w); y=lerp(HMd[H.owner][1],y,w); z=lerp(HMd[H.owner][2],z,w);
      /* the way it is turned: as on his head, then as it was when it came off; tipped as it is swung */
      q2e(nlerpQ(JO,14,H.q0,0,w,Q4),E8);
      const sw=H.k==="slam"?0:clamp((T-H.tS)/(H.tR-H.tS),0,1)*1.4*H.dir; const c=Math.cos(sw), s=Math.sin(sw), E=E8; for(let q=0;q<3;q++){ E9[q]=E[q]*c+E[3+q]*s; E9[3+q]=E[3+q]*c-E[q]*s; E9[6+q]=E[6+q]; }
      if(dt>0){ const k=Math.min(1,dt*20); H.av[0]+=((x-H.px)/dt-H.av[0])*k; H.av[1]+=((y-H.py)/dt-H.av[1])*k; H.av[2]+=((z-H.pz)/dt-H.av[2])*k; }
      H.px=x; H.py=y; H.pz=z; H.e.set(E9); put(P,H.e,x,y,z); return; }
    if(H.stage<2){ /* let go: the speed of the hand and the throw of the plan; a spin */
      /* his own: thrown down beside him (or slammed into the dirt in front of him); the other man's: flung aside */
      H.stage=2; const f=mc.f!=null?mc.f:mc.h, sg=H.dir>0?1:-1, ad=Math.abs(H.dir); let a=f, sp=0.5, vy=-4.2;
      if(H.k==="own"){ a=f+sg*(1.5+0.35*ad); sp=1.4+0.35*H.sp; vy=0.4; } else if(H.k==="yank"){ a=f+sg*(1.0+0.3*ad); sp=1.2+0.45*H.sp; vy=0.9; }
      H.vx=H.av[0]*0.35+Math.cos(a)*sp; H.vz=H.av[2]*0.35+Math.sin(a)*sp; H.vy=H.k==="slam"?vy:Math.max(H.av[1]*0.3,0)+vy; const hv=Math.hypot(H.vx,H.vz); if(hv>4.2){ H.vx*=4.2/hv; H.vz*=4.2/hv; }
      e2q(H.e,H.q); const rr=rng(H.seed); H.w[0]=(rr()-0.5)*14; H.w[1]=(rr()-0.5)*10; H.w[2]=(rr()-0.5)*14; H.acc=0; H.rest=false; }
    if(!H.rest){ H.acc+=dt; let n=0; while(H.acc>=1/120&&n<24){ H.acc-=1/120; n++; const d=1/120; H.vy-=9.8*d; H.px+=H.vx*d; H.py+=H.vy*d; H.pz+=H.vz*d;
        /* the shell is round (0.135): the dirt stops it, it bounces (a helmet bounces well), it rolls with the spin the dirt gives it */
        const g=gy(H.px,H.pz)+0.128; if(H.py<g){ H.py=g; if(H.vy<-0.7){ H.vy=-H.vy*0.38; H.vx*=0.72; H.vz*=0.72; } else H.vy=0; const sp=Math.hypot(H.vx,H.vz), fr=Math.min(sp,2.8*d); if(sp>1e-4){ H.vx-=H.vx/sp*fr; H.vz-=H.vz/sp*fr; }
          const r=0.13; H.w[0]=lerp(H.w[0],H.vz/r,0.25); H.w[2]=lerp(H.w[2],-H.vx/r,0.25); H.w[1]*=0.9;
          if(sp<0.07&&Math.abs(H.vy)<0.05){ H.rest=true; H.restT=0; } }
        /* the turn */ const wx=H.w[0], wy=H.w[1], wz=H.w[2], q=H.q, x=q[0], y=q[1], z=q[2], w=q[3];
        q[0]+=0.5*d*(wx*w+wy*z-wz*y); q[1]+=0.5*d*(wy*w+wz*x-wx*z); q[2]+=0.5*d*(wz*w+wx*y-wy*x); q[3]+=0.5*d*(-wx*x-wy*y-wz*z); const l=Math.hypot(q[0],q[1],q[2],q[3])||1; for(let k=0;k<4;k++) q[k]/=l; } q2e(H.q,H.e); }
    else if(H.restT<1){ /* it settles the way it lies best: on its side, or on its chin bar and the back of its rim (tipped forward); on its crown it rolls over onto a side */
      H.restT=Math.min(1,H.restT+dt*2.2); const e=H.e, uy=e[4], zy=e[7]; let ty=1, tz=0; if(Math.abs(zy)>Math.abs(uy)||uy<0){ ty=0; tz=zy>=0?1:-1; }
      /* rotate the axis that is nearest up onto up (a little each frame) */ const TC=0.96, TS=0.28, ax=ty?e[3]*TC-e[0]*TS:e[6], az=ty?e[5]*TC-e[2]*TS:e[8], sg=ty?1:tz;
      const kx=-az*sg, kz=ax*sg, kl=Math.hypot(kx,kz); if(kl>1e-5){ const ang=Math.asin(clamp(kl,0,1))*Math.min(1,dt*4), qa=Q4; qa[0]=kx/kl*Math.sin(ang/2); qa[1]=0; qa[2]=kz/kl*Math.sin(ang/2); qa[3]=Math.cos(ang/2);
        const q=H.q, x=q[0], y=q[1], z=q[2], w=q[3]; q[0]=qa[3]*x+qa[0]*w+qa[1]*z-qa[2]*y; q[1]=qa[3]*y-qa[0]*z+qa[1]*w+qa[2]*x; q[2]=qa[3]*z+qa[0]*y-qa[1]*x+qa[2]*w; q[3]=qa[3]*w-qa[0]*x-qa[1]*y-qa[2]*z; q2e(H.q,H.e); }
      const lieY=gy(H.px,H.pz)+(ty?0.150:0.128); H.py=lerp(H.py,lieY,Math.min(1,dt*5)); }
    put(P,H.e,H.px,H.py,H.pz); }
  /* ---------------- one fight ---------------- */
  let lastF=null, SI0=0;
  const unpack=v=>{ v=Math.round(v); const q=k=>{ const x=((v/Math.pow(256,k))|0)&255; return (x/255)*(x/255); }; return [q(0),q(1),q(2)]; };   /* (r3d-gear.js packRGB) */
  function hashStr(s){ let h=2166136261>>>0; s=String(s||""); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; }
  function begin(F,R){
    const S=F.scene, PL=F.plan(); lastS=S; lastF=F; BL=PL.bleed||[];
    for(let k=0;k<2;k++){ const i=k?S.b:S.a, nm=R&&R.list&&R.list[i]?(R.list[i].name||"")+"|"+(R.list[i].num||R.list[i].n||""):"s"+i+"|"+PL.seed, hs=hashStr(nm), r=rng((hs%100000)/100000+0.123);
      let si=/\bStewart\b/.test(nm)?4:hs%3; if(k===1&&si===SI0) si=si>3?5:(si+1)%3; if(k===0) SI0=si;   /* (plain everyday tones, light to tan, the Stewart brothers dark as everybody knows them; no man's face is copied; the two are told apart by gear, hair and a shade) */
      const sk=lin(SKIN[si],0.95), hr=lin(si>=4?HAIR[3]:HAIR[(hs>>>4)%6],0.80), lp=[sk[0]*0.78,sk[1]*0.52,sk[2]*0.50];   /* (the hair always darker than the skin: it must read) */
      const man={skin:sk,hair:hr,lip:lp,ws:0.97+0.07*r(),ls:0.98+0.05*r(),js:0.96+0.12*r(),ns:0.90+0.30*r(),hT:0.0035+0.003*r(),hO:0.92+0.08*r(),hf:0.060+0.016*r(),ht:0.044+0.014*r(),nape:-0.062+0.016*r(),stub:r()<0.55?0.18+0.22*r():0};
      setBase(HD[k],headGeo(man)); HD[k].painted=false; const ng=neckGeo(man); NG[k]=ng; setBase(NK[k],ng); hide(HD[k]); hide(NK[k]); }
    /* the security men: everyday faces, short or shaved hair (from the fight's seed) */
    for(let j=0;j<3;j++){ const r=rng(PL.seed*5.77+j*1.913+0.31), si=Math.floor(r()*NSK)%NSK, sk=lin(SKIN[si],0.92), hr=lin(si>=4?HAIR[3]:HAIR[Math.floor(r()*6)%6],0.80);
      const man={skin:sk,hair:hr,lip:[sk[0]*0.78,sk[1]*0.52,sk[2]*0.50],ws:0.98+0.08*r(),ls:0.98+0.05*r(),js:1.0+0.10*r(),ns:0.95+0.25*r(),hT:0.003+0.003*r(),hO:0.84+0.14*r(),hf:0.062+0.014*r(),ht:0.046+0.012*r(),nape:-0.060+0.014*r(),stub:r()<0.5?0.25:0,nb:1.0};
      man.cap=j===1?null:{c:j===0?lin(0x141518):lin(0x1c2638)}; if(!man.cap){ man.hT=0.003; man.hO=0.96; man.hf=0.064; }   /* (two in dark caps, one bare-headed with his hair clipped short) */
      setBase(HD[2+j],headGeo(man,false,true)); const ng=neckGeo(man); NG[2+j]=ng; setBase(NK[2+j],ng); const bg=secGeo(SECL(man,j===2?0xe2cf3a:0xd6e63c,j)); setBase(SB[j],bg); SB[j].rk=Float32Array.from(bg.rk); hide(HD[2+j]); hide(NK[2+j]); hide(SB[j]); }
    GOK[0]=GOK[1]=GOK[2]=false; TW.fill(0);   /* (the ways their elbows and knees bend, the turn of their forearms: found again) */
    F.secOwn=true; F.look=API;   /* (r3d-brawl.js: the crew's figures are not wanted now; F.look: for the tests) */
    makeSpots(F);
    for(let n=0;n<2;n++){ const H=HL[n], h=PL.helm[n]||null; H.h=h; H.stage=0; H.rest=false; H.n=n; if(!h){ H.tL=H.tS=H.tR=9e9; hide(HM[n]); continue; }
      const d=h.t1-h.t0, own=F.role(0)===h.who?0:1; H.owner=own; H.carrier=F.role(0)===h.by?0:1; H.k=h.k; H.dir=h.dir>0?1:-1; H.sp=h.sp||2.4; H.seed=PL.seed*3.1+n*5.3+1;
      H.tL=h.t0+(h.k==="yank"?0.50:0.30)*d; H.tS=h.t0+(h.k==="yank"?0.62:0.55)*d; H.tR=h.tr;
      /* its colours: those of the helmet he wore (r3d-gear.js: the layout's ground is the gear's first colour, the second on layouts 3 and 11, black on 8; its stripes the other) */
      const idx=own?S.b:S.a, c1=R&&R.team?[R.team[idx*3],R.team[idx*3+1],R.team[idx*3+2]]:[0.6,0.1,0.1], c2=R&&R.acc?[R.acc[idx*3],R.acc[idx*3+1],R.acc[idx*3+2]]:[0.8,0.8,0.8], c3=R&&R.third?unpack(R.third[idx]):[0.85,0.85,0.85];
      const sty=R&&R.style?R.style[idx]:0, hel=(sty>>4)&15, hp=(sty>>10)&3, HA=hp===0?c1:hp===1?c2:c3, HB=hp===0?c2:c1, KK=[0.025,0.025,0.03];   /* (r3d-rider-apparel.js: the helmet's slots HA, HB) */
      /* (the helmets are painted by the helmet team's shader now (r3d-helmet.js): the shell in the first slot HA, its design in HB, black or white against them; the gear atlas's old helmet square is no longer
         what he wears: read from it, a white helmet came off black with green eyes) */
      const cA=HA, cB=HB, lum=0.3*cA[0]+0.6*cA[1]+0.1*cA[2], cG=lum>0.30?KK:[0.86,0.86,0.86]; void hel; void KK;
      const HCc=hp===2?c2:c3, og=OLD.cur?OLD.cur():null, yr=R&&R.G&&R.G.helmY?+R.G.helmY.value||0:0, mg=og&&og.open?null:modernHelm(helmPaint(sty,c1,c2,c3,yr)); H.cols=[cA,cB,HCc,hp,hel,idx];
      if(!mg||setBase(HM[n],mg)===false) setBase(HM[n],helmGeo(cA,cB,cG,null)); hide(HM[n]); }   /* (the shape he wore; the open-face seasons and a helmet too big for the slot: the plain one) */
    for(const P of SP) hide(P); for(const P of SR) hide(P); if(R&&R.helmOff){ R.helmOff[S.a]=0; R.helmOff[S.b]=0; } paintT=0; mesh.visible=true; }
  function reset(R){ for(const P of HD.concat(NK,HM,SB,SP,SR)) hide(P); SPRAY=[]; if(R&&lastS){ if(R.helmOff){ R.helmOff[lastS.a]=0; R.helmOff[lastS.b]=0; } if(R.pinHi){ R.pinHi[lastS.a]=0; R.pinHi[lastS.b]=0; } } lastS=null; lastF=null; mesh.visible=false; SPOTS=[]; nSp=0; }
  const WR=new Float64Array(6), EW=new Float64Array(9);
  function update(F,dt,R){
    if(!F||!F.on||!F.scene){ if(lastS) reset(R); return; }
    const S=F.scene; if(S!==lastS) begin(F,R); lastF=F;
    const PL=F.plan(), T=F.T, men=F.men(); if(dt>0.1) dt=0.1; if(!(dt>0)) dt=0;
    /* the heads and the necks, from the moment the helmet leaves the head */
    for(let k=0;k<2;k++){ const J=men[k].Js, r=F.role(k), idx=k?S.b:S.a; frames(k,J); let tL=9e9; for(const H of HL) if(H.h&&H.owner===k) tL=Math.min(tL,H.tL); const off=T>=tL;
      if(R&&R.helmOff) R.helmOff[idx]=off?1:0; if(R&&R.pinHi) R.pinHi[idx]=1;
      if(off){ put(HD[k],RH[k],HO[k][0],HO[k][1],HO[k][2]); SHO[k]=shoutOf(k,T,PL); jaw(k,SHO[k]); neck(k); } else { hide(HD[k]); hide(NK[k]); } void r; }
    paintT-=dt; if(paintT<=0){ paintT=0.1; for(let k=0;k<2;k++) if(HD[k].on) paint(k,T,PL); }
    /* the security men */
    for(let j=0;j<3;j++){ const J=F.secJ?F.secJ(j):null, k=2+j; if(!J){ hide(HD[k]); hide(NK[k]); hide(SB[j]); continue; } frames(k,J); put(HD[k],RH[k],HO[k][0],HO[k][1],HO[k][2]); neck(k); poseSec(SB[j],J,k,F.secHand?F.secHand(j):null); }
    let nOn=0; for(let j=0;j<3;j++) if(SB[j].on||HD[2+j].on) nOn=j+1; dgeo.setDrawRange(0,I_SEC+nOn*I_MAN);
    for(const H of HL) if(H.h) helmStep(H,F,men,T,dt);
    /* the drops */
    for(let i=0;i<nSp;i++){ const s=SPOTS[i], P=SP[i]; if(T<s.t||!HD[s.man].on&&s.kind!==3){ hide(P); continue; }
      const k=s.man, g=sst(0,s.kind===3?0.3:0.6,T-s.t), rw=s.rw*(0.4+0.6*g), rt=s.rt*(0.6+0.4*g); let cx=0, cy=0, cz=0, nx=0, ny=1, nz=0;
      if(s.kind===1){ const J=men[k].Js; mv(RC[k],s.x,s.y,s.z,V); cx=J[7]+V[0]; cy=J[8]+V[1]; cz=J[9]+V[2]; nx=RC[k][0]; ny=RC[k][1]; nz=RC[k][2]; }
      else if(s.kind===2){ const J=men[k].Js, a=21+s.hand*9; cx=J[a]+J[a+3]*0.075; cy=J[a+1]+J[a+4]*0.075; cz=J[a+2]+J[a+5]*0.075; nx=RC[k][0]; ny=RC[k][1]+0.6; nz=RC[k][2]; const l=Math.hypot(nx,ny,nz)||1; nx/=l; ny/=l; nz/=l; }
      else { if(!s.set){ s.wx=HO[k][0]+s.ox; s.wz=HO[k][2]+s.oz; s.set=true; } cx=s.wx; cz=s.wz; cy=gy(cx,cz)+0.012; }
      let tx=-nz, ty=0, tz=nx; if(Math.abs(ny)>0.9){ tx=1; ty=0; tz=0; } const tl=Math.hypot(tx,ty,tz)||1; tx/=tl; ty/=tl; tz/=tl; const bx=ny*tz-nz*ty, by=nz*tx-nx*tz, bz=nx*ty-ny*tx;
      EW[0]=tx*rw; EW[1]=ty*rw; EW[2]=tz*rw; EW[3]=nx*rt; EW[4]=ny*rt; EW[5]=nz*rt; EW[6]=bx*rw*(s.kind===1&&s.rw>0.02?0.4:1); EW[7]=by*rw*(s.kind===1&&s.rw>0.02?0.4:1); EW[8]=bz*rw*(s.kind===1&&s.rw>0.02?0.4:1);
      put(P,EW,cx,cy,cz); }
    for(let i=nSp;i<NSP;i++) if(SP[i].on) hide(SP[i]);
    /* the spray: each drop flies on its own from where the head (or the chest) was when the fist got there */
    SRU[0]=0; SRU[1]=12; SRU[2]=18; const lim=[12,18,24];
    for(const d of SPRAY){ const u=T-d.t; if(u<0) break; if(u>d.life) continue; const q=d.ty, pi=SRU[q]; if(pi>=lim[q]) continue; SRU[q]++; const k=d.man, J=men[k].Js;
      if(!d.set){ const o=men[1-k], ax=J[0]-o.Js[0], az=J[2]-o.Js[2], al=Math.hypot(ax,az)||1; d.dx=ax/al; d.dz=az/al; if(d.head){ d.ox=HO[k][0]; d.oy=HO[k][1]; d.oz=HO[k][2]; } else { d.ox=J[7]+d.dx*0.12; d.oy=J[8]; d.oz=J[9]+d.dz*0.12; } d.set=true; }
      const vx=d.dx*d.f-d.dz*d.sd, vz=d.dz*d.f+d.dx*d.sd, x=d.ox+vx*u, z=d.oz+vz*u, y=Math.max(gy(x,z)+0.01,d.oy+d.u*u-4.9*u*u), sz=d.sz*(1-0.4*u/d.life);
      let nx=d.nx, ny=d.ny, nz=d.nz; const nl=Math.hypot(nx,ny,nz)||1; nx/=nl; ny/=nl; nz/=nl; let tx=-nz, ty=0, tz=nx; if(Math.abs(ny)>0.9){ tx=1; tz=0; } const tl=Math.hypot(tx,ty,tz)||1; tx/=tl; tz/=tl; const bx=ny*tz, by=nz*tx-nx*tz, bz=-ny*tx;
      EW[0]=tx*sz; EW[1]=ty*sz; EW[2]=tz*sz; EW[3]=nx*sz*0.3; EW[4]=ny*sz*0.3; EW[5]=nz*sz*0.3; EW[6]=bx*sz*1.6; EW[7]=by*sz*1.6; EW[8]=bz*sz*1.6; put(SR[pi],EW,x,y,z); }
    for(let q=0;q<3;q++) for(let i=SRU[q];i<lim[q];i++) if(SR[i].on) hide(SR[i]); }
  const API={mesh,update,reset,begin,stats:()=>({spots:nSp,verts:NV,tris:idx.length/3,trisNoSec:I_SEC/3,drawn:Math.min(dgeo.drawRange.count,idx.length)/3}),dbg:()=>HL,dbgH:()=>HD,dbgN:()=>NK}; return API;
}
