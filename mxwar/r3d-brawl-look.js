/* MOTOCROSS WAR 3D - WHAT THE FIST FIGHT LOOKS LIKE ON TOP OF THE BODIES, second version (2026-12-27; the art director on the first: "good bodies with dolls' heads"; the brief: "plain grown men, short hair,
   thick neck, mostly seen from the side and from behind, nobody's likeness"; "helmets fall and stay whole on the dirt"; "blood, dark red, at the nose, the lip or the eyebrow, on the jersey, more after each hit").
   VIEW ONLY. ONE mesh, one draw call while a fight is on, nothing otherwise. Nothing is allocated per frame. ES module; THREE is passed in. Same face as r3d-fight-props.js: createBrawlLook(THREE, {gy}) -> {mesh, update(F, dt, R), reset(R)}.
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
const PI=Math.PI, TAU=PI*2, clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, sst=(a,b,x)=>{ const t=clamp((x-a)/((b-a)||1e-9),0,1); return t*t*(3-2*t); }, G=(x,s)=>Math.exp(-(x*x)/(s*s));
const SKIN=[0xc6967a,0xb48163,0x9c694b,0x7d513a,0x5e3c2a], HAIR=[0x1e1611,0x2a1d14,0x3a2a1c,0x121010,0x46321f,0x4e4843], BLOODHEX=0x7a0a0c, NSP=64;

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
function geo(){ return {p:[],c:[],th:[],y:[],ix:[]}; }
function vtx(g,x,y,z,c,th,yy){ g.p.push(x,y,z); g.c.push(c[0],c[1],c[2]); g.th.push(th==null?99:th); g.y.push(yy==null?99:yy); return g.p.length/3-1; }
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
function headGeo(o,lo){
  const g=geo(), sk=o.skin, hc=o.hair, top=vtx(g,0,0.117+o.hT,0,hc,0,0.117), i0=g.p.length/3, TT=lo?TH2:TH, NT=TT.length, RR=lo?RY2:RY;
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
      dr+=hm*thick; X+=dx+ux*dr; Z+=uz*dr;
      /* the colour: skin, the shadow of the sockets, under the nose, the mouth, under the chin and the jaw, the brows, the eyes, the lips, the stubble, the hair */
      let r=sk[0], gg=sk[1], b=sk[2];
      const lip=G(th,0.24)*(G(y+0.059,0.005)+G(y+0.074,0.005)); r=lerp(r,o.lip[0],0.45*lip); gg=lerp(gg,o.lip[1],0.45*lip); b=lerp(b,o.lip[2],0.45*lip);
      const stb=o.stub*sst(-0.040,-0.052,y)*(1-sst(1.25,1.48,at))*(1-0.8*lip)+o.stub*0.7*G(th,0.30)*G(y+0.052,0.004); r=lerp(r,0.055,stb); gg=lerp(gg,0.045,stb); b=lerp(b,0.040,stb);
      const brw=G(at-0.36,0.20)*G(y-0.020,0.0045)*(at<0.7?1:0.5); r=lerp(r,hc[0],0.55*brw); gg=lerp(gg,hc[1],0.55*brw); b=lerp(b,hc[2],0.55*brw);
      const eye=G(at-0.37,0.060)*G(y-0.002,0.0040); r=lerp(r,0.045,0.65*eye); gg=lerp(gg,0.035,0.65*eye); b=lerp(b,0.030,0.65*eye);
      /* the hair: full on top, thinner on the clipped sides and the nape (skin shows through), a little uneven */
      const ho=hm*o.hO*lerp(0.88,1,sst(0.02,0.07,y))*(0.90+0.10*Math.sin(th*23.0+y*310)*Math.sin(th*7.0-y*170)); r=lerp(r,hc[0],ho); gg=lerp(gg,hc[1],ho); b=lerp(b,hc[2],ho);
      const ao=0.15*G(at-0.37,0.13)*G(y-0.001,0.013)+0.25*G(th,0.22)*G(y+0.052,0.0045)+0.30*G(th,0.30)*G(y+0.066,0.0028)+0.30*sst(-0.100,-0.116,y)+0.22*sst(2.0,2.6,at)*sst(-0.05,-0.08,y)+0.10*sst(0.6,1.2,at)*sst(-0.09,-0.112,y);
      const k=1-clamp(ao,0,0.6); vtx(g,X,y,Z,[r*k,gg*k,b*k],th,y); } }
  const bot=vtx(g,0.040,-0.120,0,[sk[0]*0.6,sk[1]*0.6,sk[2]*0.6],0,-0.12); stitch(g,i0,RR.length,top,bot,NT);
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
      const ao=0.30*(1-sst(0,0.3,v))+0.25*ft*sst(0.55,0.95,v); vtx(g,lerp(bx,tx+0.012,w),lerp(by,ty+0.22,w),lerp(bz,tz,w),[sk[0]*(1-ao),sk[1]*(1-ao),sk[2]*(1-ao)]); g.v.push(v); } }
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

/* THE RIDER'S OWN HELMET PAINT: read from the gear atlas the riders' shader reads (r3d-gear.js, r3d-rider-apparel.js: the same disc round the ear, the same mix of the three colours and white), once when a fight starts */
const RHE=[112,112,96,96], RCH=[208,232,48,24], RVI=[112,208,48,48], GQ=[0,0,0,0];
function gearTap(I,hel,reg,qx,qy){ const S=I.width/1024, W=I.width, D=I.data, cx=reg[0]+clamp(qx*reg[2],1,reg[2]-1)+(hel%4)*256, cy=reg[1]+clamp(qy*reg[3],1,reg[3]-1)+Math.floor(hel/4)*256; GQ[0]=GQ[1]=GQ[2]=GQ[3]=0;
  for(let j=-1;j<=1;j++) for(let i=-1;i<=1;i++){ const k=(Math.round((cy+j*0.8)*S)*W+Math.round((cx+i*0.8)*S))*4; GQ[0]+=D[k]; GQ[1]+=D[k+1]; GQ[2]+=D[k+2]; GQ[3]+=D[k+3]; }
  for(let i=0;i<4;i++) GQ[i]/=2295; return GQ; }
function gearHelm(I,hel,A,B,C){ return (x,y,z,part)=>{ let q;
    if(part===0){ const l=Math.hypot(x,y,z)||1, dx=x/l, dy=y/l, dz=z/l, r=Math.sqrt(Math.max(0,1-Math.abs(dz))), n=Math.hypot(dx,dy)||1; q=gearTap(I,hel,RHE,0.5+0.5*r*dx/n,0.5-0.5*r*dy/n); }
    else if(part===1) q=gearTap(I,hel,RCH,x*5.0,(-0.063-y)*10.8); else q=gearTap(I,hel,RVI,0.5+z*4.1,(0.275-x)/0.20);
    const o=[]; for(let k=0;k<3;k++) o.push((A[k]*q[0]+B[k]*q[1]+C[k]*q[2])*0.84+[0.70,0.71,0.73][k]*q[3]+0.0085); return o; }; }

/* A SECURITY MAN'S BODY (his head and his neck are a head's parts): a black long-sleeved top under a bright vest with two light bands, dark trousers, black boots, bare hands. Every vertex is a RECIPE
   (10 numbers) posed each frame from his joints (r3d-getup.js body(), the riders' chain): the trunk between the frames of the pelvis and the chest, arms and legs as round tubes from joint to joint, the hands, the boots */
const TOR=[[0,-0.135,0.088,0.094,0.146,0],[0,-0.055,0.104,0.114,0.168,0],[0,0.012,0.108,0.112,0.166,0],[0,0.017,0.110,0.114,0.168,1],[0,0.072,0.108,0.110,0.164,1],[0,0.077,0.108,0.110,0.164,2],[0.5,0.122,0.103,0.105,0.156,2],[0.5,0.127,0.103,0.105,0.156,1],
  [1,0.000,0.112,0.108,0.164,1],[1,0.072,0.122,0.113,0.180,1],[1,0.077,0.122,0.113,0.181,2],[1,0.122,0.124,0.112,0.188,2],[1,0.127,0.124,0.112,0.189,1],[1,0.180,0.118,0.108,0.198,1],[1,0.232,0.100,0.098,0.202,1],[1,0.262,0.090,0.098,0.160,1],[1,0.286,0.080,0.096,0.110,3,0.012],[1,0.314,0.074,0.090,0.088,3,0.030]];   /* (3: the dark top's collar, round the neck, higher at the back) */   /* (which frame 0 .. 1, height, front, back, half width, 0 trousers 1 vest 2 band; a pair of rings at every edge: the bands are sharp) */
const NTS=16, SEGR=[[[-0.03,0.044],[0.10,0.060],[0.35,0.059],[0.70,0.055],[1.10,0.050]],[[-0.10,0.053],[0.4,0.049],[1.0,0.038]],[[-0.10,0.104],[0.45,0.090],[1.07,0.074]],[[-0.08,0.074],[0.35,0.072],[0.75,0.068],[1.02,0.066]]];   /* (upper arm, forearm, thigh, shin: along, radius; sleeves and trouser legs hang loose, each runs into the next joint) */
const BOOT=[[-0.080,0.038,0.040],[-0.035,0.047,0.075],[0.04,0.050,0.040],[0.12,0.047,0.002],[0.190,0.034,-0.040]], RK=10;   /* (along, half width, top; the sole at -0.088) */
function stitchN(g,i0,nr,n){ for(let j=0;j<nr-1;j++) for(let i=0;i<n;i++){ const a=i0+j*n+i, b=i0+j*n+(i+1)%n, c=a+n, d=b+n; g.ix.push(a,c,b, b,c,d); } }
function secGeo(o){
  const g=geo(); g.rk=[]; const R=(a,b,c,d,e,f,h,i,j,k)=>{ g.rk.push(a,b||0,c||0,d||0,e||0,f||0,h||0,i||0,j||0,k||0); }, ao=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
  /* the trunk */
  const t0=g.p.length/3;
  for(let r=0;r<TOR.length;r++){ const T=TOR[r], w=T[0], y0=T[1];
    for(let i=0;i<NTS;i++){ const a=i/NTS*TAU, c=Math.cos(a), s=Math.sin(a); sup(c,s,T[2],T[3],T[4],2.5,2.3,SO); const x=SO[0], z=SO[1], y=y0+(T[6]||0)*(c<0?c*c:0), yp=w===1?y+0.26:y, yc=w===1?y:y-0.26; let nx=x/(T[2]*T[2]), nz=z/(T[4]*T[4]), ny=r===TOR.length-1?0.9*Math.hypot(nx,nz):r===0?-0.4*Math.hypot(nx,nz):0; const nl=Math.hypot(nx,ny,nz)||1;
      let cl=T[5]===0?o.trou:T[5]===2?o.band:T[5]===3?o.top:o.vest; if(r>=TOR.length-3&&c>0.86) cl=o.top;   /* (the vest's V at the neck: the dark top) */
      vtx(g,x,y,z,ao(cl,r===0?0.55:r===1?0.85:1)); R(0,w,x,yp,yc,z,nx/nl,ny/nl,nz/nl); } }
  stitchN(g,t0,TOR.length,NTS);
  { const b=vtx(g,0,-0.15,0,ao(o.trou,0.4)); R(0,0,0,-0.15,-0.41,0,0,-1,0); for(let i=0;i<NTS;i++) g.ix.push(b,t0+(i+1)%NTS,t0+i);
    const t=vtx(g,-0.008,0.320,0,o.top), l=t0+(TOR.length-1)*NTS; R(0,1,-0.008,0.580,0.320,0,0,1,0); for(let i=0;i<NTS;i++) g.ix.push(t,l+i,l+(i+1)%NTS); }
  /* arms and legs: four tubes a side (sleeves black, trousers dark), the hands, the boots */
  for(let sd=0;sd<2;sd++){
    for(let q=0;q<4;q++){ const rings=SEGR[q], n=q<2?10:12, i0=g.p.length/3, seg=(q<2?q:q+2)+sd*2, cl=q<2?o.top:o.trou;
      for(let r=0;r<rings.length;r++){ for(let i=0;i<n;i++){ const a=i/n*TAU; vtx(g,0,0,0,ao(cl,q===3&&r===rings.length-1?0.8:1)); R(1,seg,rings[r][0],rings[r][1],Math.cos(a),Math.sin(a)); } }
      stitchN(g,i0,rings.length,n); }
    { const i0=g.p.length/3, nl=6, nt=5; for(let j=0;j<=nt;j++){ const v=j/nt*PI, sv=Math.sin(v), cv=Math.cos(v); for(let i=0;i<nl;i++){ const u=i/nl*TAU, x=0.066*cv, y=0.021*sv*Math.cos(u), z=0.043*sv*Math.sin(u);   /* (an open hand: palm and fingers) */
          const nx=x/0.004356, ny=y/0.000441, nz=z/0.00185, l=Math.hypot(nx,ny,nz)||1; vtx(g,x,y,z,o.skin); R(2,sd,x,y,z,nx/l,ny/l,nz/l); } }
      for(let j=0;j<nt;j++) for(let i=0;i<nl;i++){ const a=i0+j*nl+i, b=i0+j*nl+(i+1)%nl, c=a+nl, d=b+nl; g.ix.push(a,b,c, b,d,c); } }
    { const i0=g.p.length/3, n=8; for(const B of BOOT){ const yc=(B[2]-0.088)/2, hy=(B[2]+0.088)/2; for(let i=0;i<n;i++){ const a=i/n*TAU, c=Math.cos(a), s=Math.sin(a); sup(c,s,hy,hy,B[1],3,3,SO); const y=yc+SO[0], z=SO[1], ny=(y-yc)/(hy*hy), nz=z/(B[1]*B[1]), l=Math.hypot(ny,nz)||1;
          vtx(g,B[0],y,z,y<-0.072?[0.06,0.055,0.05]:o.boot); R(3,sd,B[0],y,z,0,ny/l,nz/l); } }
      stitchN(g,i0,BOOT.length,n); const h=vtx(g,-0.088,-0.02,0,o.boot); R(3,sd,-0.088,-0.02,0,-1,0,0); const t=vtx(g,0.205,-0.065,0,o.boot); R(3,sd,0.205,-0.065,0,1,0,0); const l=i0+(BOOT.length-1)*n;
      for(let i=0;i<n;i++){ g.ix.push(h,i0+(i+1)%n,i0+i); g.ix.push(t,l+i,l+(i+1)%n); } } }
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
  const SECL=(o,v)=>({skin:o.skin,top:lin(0x3b4049),vest:lin(v||0xd6e63c),band:lin(0xb4b6b4),trou:lin(0x343a45),boot:lin(0x161616)});   /* (the security: bright vests over black) */
  const h0=headGeo(neutral), h2=headGeo(neutral,true), n0=neckGeo(neutral), m0=helmGeo([0.5,0.1,0.1],[0.9,0.9,0.9],[0.02,0.02,0.02]), b0=secGeo(SECL(neutral));
  const HV=h0.p.length/3, HV2=h2.p.length/3, NV0=n0.p.length/3, MV=m0.p.length/3, BV=b0.p.length/3, DV=7, NV=2*HV+3*HV2+5*NV0+2*MV+3*BV+NSP*DV;
  const pos=new Float32Array(NV*3), nor=new Float32Array(NV*3), colr=new Float32Array(NV*3);
  const idx=[]; let at=0;
  function part(g,n){ const P={s:at,n:n,bp:null,bn:null,on:false,c0:null}; if(g){ for(const i of g.ix) idx.push(i+at); } at+=n; return P; }
  const HD=[part(h0,HV),part(h0,HV)], NK=[part(n0,NV0),part(n0,NV0)], HM=[part(m0,MV),part(m0,MV)], SP=[];
  for(let i=0;i<NSP;i++){ const P=part(null,DV); for(let k=0;k<6;k++) idx.push(P.s,P.s+1+k,P.s+1+(k+1)%6); SP.push(P); }
  const I_SEC=idx.length; for(let j=0;j<3;j++){ HD.push(part(h2,HV2)); NK.push(part(n0,NV0)); } const SB=[0,1,2].map(()=>part(b0,BV));   /* (the security's parts come last: drawn only once one of them is there) */
  const dgeo=new THREE.BufferGeometry(), aP=new THREE.BufferAttribute(pos,3), aN=new THREE.BufferAttribute(nor,3), aC=new THREE.BufferAttribute(colr,3); aP.setUsage(THREE.DynamicDrawUsage); aN.setUsage(THREE.DynamicDrawUsage); aC.setUsage(THREE.DynamicDrawUsage);
  dgeo.setAttribute("position",aP); dgeo.setAttribute("normal",aN); dgeo.setAttribute("color",aC); dgeo.setIndex(new THREE.BufferAttribute(NV<65535?new Uint16Array(idx):new Uint32Array(idx),1)); dgeo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e5);
  const mesh=new THREE.Mesh(dgeo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.55,metalness:0.0,side:THREE.DoubleSide})); mesh.name="mx-brawl-look"; mesh.frustumCulled=false; mesh.castShadow=false; mesh.receiveShadow=false; mesh.visible=false;
  /* a part's base shape (local) and colours from a built geometry */
  function setBase(P,g){ P.bp=Float32Array.from(g.p); P.bn=normals(g); P.c0=Float32Array.from(g.c); P.th=Float32Array.from(g.th); P.y=Float32Array.from(g.y); colr.set(P.c0,P.s*3); aC.needsUpdate=true; }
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
  function frames(k,J){ basisQ(J,10,RC[k]); halfQ(J,10,14,RN[k]); basisQ(J,14,RH[k]); mv(RC[k],0.008,0.27,0,V); ON[k][0]=J[7]+V[0]; ON[k][1]=J[8]+V[1]; ON[k][2]=J[9]+V[2];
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
  const SG=new Float64Array(8*13), EP=new Float64Array(9), EB=[new Float64Array(9),new Float64Array(9)], HF=new Float64Array(24);
  function segSet(n,ax,ay,az,bx,by,bz,rx,ry,rz){ let dx=bx-ax, dy=by-ay, dz=bz-az; const L=Math.hypot(dx,dy,dz)||1e-6; dx/=L; dy/=L; dz/=L; let k=rx*dx+ry*dy+rz*dz; if(Math.abs(k)>0.95){ rx=0; ry=1; rz=0; k=dy; }
    let ux=rx-k*dx, uy=ry-k*dy, uz=rz-k*dz; const ul=Math.hypot(ux,uy,uz)||1; ux/=ul; uy/=ul; uz/=ul; const o=n*13; SG[o]=ax; SG[o+1]=ay; SG[o+2]=az; SG[o+3]=dx; SG[o+4]=dy; SG[o+5]=dz; SG[o+6]=L; SG[o+7]=ux; SG[o+8]=uy; SG[o+9]=uz; SG[o+10]=dy*uz-dz*uy; SG[o+11]=dz*ux-dx*uz; SG[o+12]=dx*uy-dy*ux; }
  function poseSec(P,J,k){ const rk=P.rk, EC=RC[k]; basisQ(J,3,EP);
    for(let sd=0;sd<2;sd++){ const sg=sd?1:-1, e=18+sd*9, kk=36+sd*10;
      mv(EC,0,0.23,0.215*sg,V); segSet(sd*2,J[7]+V[0],J[8]+V[1],J[9]+V[2],J[e],J[e+1],J[e+2],EC[0],EC[1],EC[2]); segSet(sd*2+1,J[e],J[e+1],J[e+2],J[e+3],J[e+4],J[e+5],EC[0],EC[1],EC[2]);
      mv(EP,0,-0.03,0.095*sg,V); segSet(4+sd*2,J[0]+V[0],J[1]+V[1],J[2]+V[2],J[kk],J[kk+1],J[kk+2],EP[0],EP[1],EP[2]); segSet(5+sd*2,J[kk],J[kk+1],J[kk+2],J[kk+3],J[kk+4],J[kk+5],EP[0],EP[1],EP[2]);
      /* the hand: along the way it points, its back square to the forearm */
      let hx=J[e+6], hy=J[e+7], hz=J[e+8]; const hl=Math.hypot(hx,hy,hz)||1; hx/=hl; hy/=hl; hz/=hl; const fo=(sd*2+1)*13, fx=SG[fo+3], fy=SG[fo+4], fz=SG[fo+5];
      let zx=hy*fz-hz*fy, zy=hz*fx-hx*fz, zz=hx*fy-hy*fx, zl=Math.hypot(zx,zy,zz); if(zl<0.2){ zx=hy*EC[5]-hz*EC[4]; zy=hz*EC[3]-hx*EC[5]; zz=hx*EC[4]-hy*EC[3]; zl=Math.hypot(zx,zy,zz)||1; } zx/=zl; zy/=zl; zz/=zl;
      const o=sd*12; HF[o]=J[e+3]+hx*0.058; HF[o+1]=J[e+4]+hy*0.058; HF[o+2]=J[e+5]+hz*0.058; HF[o+3]=hx; HF[o+4]=hy; HF[o+5]=hz; HF[o+6]=zy*hz-zz*hy; HF[o+7]=zz*hx-zx*hz; HF[o+8]=zx*hy-zy*hx; HF[o+9]=zx*sg; HF[o+10]=zy*sg; HF[o+11]=zz*sg;
      basisQ(J,kk+6,EB[sd]); }
    let j=P.s*3; for(let i=0;i<P.n;i++,j+=3){ const o=i*RK, kd=rk[o];
      if(kd===0){ const w=rk[o+1], x=rk[o+2], yp=rk[o+3], yc=rk[o+4], z=rk[o+5], nx=rk[o+6], ny=rk[o+7], nz=rk[o+8];
        const ax=J[0]+EP[0]*x+EP[3]*yp+EP[6]*z, ay=J[1]+EP[1]*x+EP[4]*yp+EP[7]*z, az=J[2]+EP[2]*x+EP[5]*yp+EP[8]*z, bx=J[7]+EC[0]*x+EC[3]*yc+EC[6]*z, by=J[8]+EC[1]*x+EC[4]*yc+EC[7]*z, bz=J[9]+EC[2]*x+EC[5]*yc+EC[8]*z;
        pos[j]=lerp(ax,bx,w); pos[j+1]=lerp(ay,by,w); pos[j+2]=lerp(az,bz,w);
        nor[j]=lerp(EP[0]*nx+EP[3]*ny+EP[6]*nz,EC[0]*nx+EC[3]*ny+EC[6]*nz,w); nor[j+1]=lerp(EP[1]*nx+EP[4]*ny+EP[7]*nz,EC[1]*nx+EC[4]*ny+EC[7]*nz,w); nor[j+2]=lerp(EP[2]*nx+EP[5]*ny+EP[8]*nz,EC[2]*nx+EC[5]*ny+EC[8]*nz,w); }
      else if(kd===1){ const g=rk[o+1]*13, t=rk[o+2]*SG[g+6], r=rk[o+3], c=rk[o+4], sn=rk[o+5], nx=SG[g+7]*c+SG[g+10]*sn, ny=SG[g+8]*c+SG[g+11]*sn, nz=SG[g+9]*c+SG[g+12]*sn;
        pos[j]=SG[g]+SG[g+3]*t+nx*r; pos[j+1]=SG[g+1]+SG[g+4]*t+ny*r; pos[j+2]=SG[g+2]+SG[g+5]*t+nz*r; nor[j]=nx; nor[j+1]=ny; nor[j+2]=nz; }
      else if(kd===2){ const h=rk[o+1]*12, x=rk[o+2], y=rk[o+3], z=rk[o+4], nx=rk[o+5], ny=rk[o+6], nz=rk[o+7];
        pos[j]=HF[h]+HF[h+3]*x+HF[h+6]*y+HF[h+9]*z; pos[j+1]=HF[h+1]+HF[h+4]*x+HF[h+7]*y+HF[h+10]*z; pos[j+2]=HF[h+2]+HF[h+5]*x+HF[h+8]*y+HF[h+11]*z;
        nor[j]=HF[h+3]*nx+HF[h+6]*ny+HF[h+9]*nz; nor[j+1]=HF[h+4]*nx+HF[h+7]*ny+HF[h+10]*nz; nor[j+2]=HF[h+5]*nx+HF[h+8]*ny+HF[h+11]*nz; }
      else { const sd=rk[o+1], e=EB[sd], a=39+sd*10, x=rk[o+2], y=rk[o+3], z=rk[o+4], nx=rk[o+5], ny=rk[o+6], nz=rk[o+7];
        pos[j]=J[a]+e[0]*x+e[3]*y+e[6]*z; pos[j+1]=J[a+1]+e[1]*x+e[4]*y+e[7]*z; pos[j+2]=J[a+2]+e[2]*x+e[5]*y+e[8]*z; nor[j]=e[0]*nx+e[3]*ny+e[6]*nz; nor[j+1]=e[1]*nx+e[4]*ny+e[7]*nz; nor[j+2]=e[2]*nx+e[5]*ny+e[8]*nz; } }
    P.on=true; aP.needsUpdate=true; aN.needsUpdate=true; }
  /* ---------------- the blood ---------------- */
  const BLD=lin(BLOODHEX), BLD2=lin(0x5a0709);
  for(const P of SP){ for(let v=0;v<DV;v++){ colr[(P.s+v)*3]=BLD[0]; colr[(P.s+v)*3+1]=BLD[1]; colr[(P.s+v)*3+2]=BLD[2]; } P.bp=new Float32Array(DV*3); P.bn=new Float32Array(DV*3);
    P.bp[0]=0; P.bp[1]=0.15; P.bp[2]=0; for(let k=0;k<6;k++){ const a=k/6*TAU; P.bp[3+k*3]=Math.cos(a); P.bp[4+k*3]=0; P.bp[5+k*3]=Math.sin(a); } for(let v=0;v<DV;v++){ P.bn[v*3+1]=1; } }
  let SPOTS=[], nSp=0, lastS=null, BL=[], paintT=0; const PLV=new Float64Array(3), PLS=[null,null,null];
  /* the faces: how much each wound has bled at T (more after every punch that lands on him) */
  function level(b,T,PL,r){ if(T<b.t) return 0; let lv=0.30*sst(b.t,b.t+1.2,T)+0.012*(T-b.t); for(const w of PL.blows){ if(w.who===r||w.t<b.t+0.15) continue; if(w.land===1||w.kind==="down"&&w.land!==3) lv+=(0.20+0.12*(w.pw||0.5))*sst(w.t,w.t+1.0,T); } return clamp(lv,0,1); }
  function paint(k,T,PL){ const P=HD[k], r=lastF.role(k), th=P.th, yy=P.y, c0=P.c0; let any=false; for(const b of BL) if(b.who===r&&T>=b.t) any=true; if(!any&&!P.painted) return; P.painted=true;
    const L=PLV, S=PLS; let n=0; for(const b of BL){ if(b.who!==r||n>2) continue; L[n]=level(b,T,PL,r); S[n]=b; n++; }
    let j=P.s*3; for(let i=0;i<P.n;i++,j+=3){ const t=th[i], y=yy[i]; if(t>9){ continue; } let m=0;
      for(let q=0;q<n;q++){ const lv=L[q]; if(lv<=0) continue; const b=S[q], sd=b.side;
        /* (from the nostrils over the lip and the chin; from a split at the corner of the mouth down the chin; from a cut in the eyebrow down beside the eye and over the cheek; wider and longer as it goes on) */
        if(b.src==="nose"){ const y0=-0.044, len=0.016+0.080*lv, tc=sd*0.05+sd*0.45*Math.max(0,y0-y), wv=0.08+0.08*lv; m=Math.max(m,G(t-tc,wv)*(y<y0+0.006?1:0)*sst(y0-len-0.008,y0-len+0.008,y),0.9*G(t,0.16)*G(y-y0,0.008)); if(lv>0.45) m=Math.max(m,0.85*G(t+sd*0.06,0.07+0.05*lv)*(y<y0?1:0)*sst(y0-0.05-0.006,y0-0.05+0.006,y)); m=Math.max(m,0.55*lv*G(t,0.30)*G(y+0.060,0.010)); }
        else if(b.src==="lip"){ const y0=-0.072, len=0.014+0.050*lv, tc=sd*0.12+sd*0.25*Math.max(0,y0-y); m=Math.max(m,G(t-tc,0.07+0.07*lv)*(y<y0+0.006?1:0)*sst(y0-len-0.007,y0-len+0.007,y),0.95*G(t-sd*0.12,0.09)*G(y-y0,0.009)); }
        else { const y0=0.024, len=0.030+0.10*lv, tc=sd*(0.50+0.40*Math.max(0,y0-y)/0.1); m=Math.max(m,G(t-tc,0.08+0.06*lv)*(y<y0+0.006?1:0)*sst(y0-len-0.008,y0-len+0.008,y),0.95*G(t-sd*0.50,0.13)*G(y-y0,0.010)); }
        m=Math.max(m,0.45*lv*G(t-sd*0.8,0.35)*G(y+0.03,0.035));
        if(b.src!=="brow"&&lv>0.4) m=Math.max(m,0.75*sst(0.4,0.8,lv)*G(t-sd*0.42,0.24)*G(y+0.050+0.04*Math.max(0,sd*t-0.2),0.010));   /* (wiped with the back of a glove: a smear from the nose out over the cheek) */ }
      m=clamp(m,0,0.95); colr[j]=lerp(c0[i*3],BLD[0],m); colr[j+1]=lerp(c0[i*3+1],BLD[1],m); colr[j+2]=lerp(c0[i*3+2],BLD[2],m); }
    aC.needsUpdate=true; }
  /* the drops: on the jersey (chest frame), on a glove, on the dirt (made at the start of the fight, seeded) */
  function spot(kind,man,t,x,y,z,rw,rt,ex){ if(SPOTS.length>=NSP) return; const s={kind,man,t,x,y,z,rw,rt,hand:0,wx:0,wz:0,set:false,dk:0}; if(ex) Object.assign(s,ex); SPOTS.push(s); }
  function makeSpots(F){ SPOTS=[]; const PL=F.plan(), r=rng(PL.seed*7.31+3.7);
    for(const b of BL){ const man=F.role(0)===b.who?0:1, other=1-man, ro=b.who;
      let t=b.t+0.7; for(let i=0;i<14;i++){ const sm=i===3||i===9; spot(1,man,t,0.158,0.05+0.17*r(),(r()-0.5)*0.17,sm?0.045:0.010+0.014*r(),sm?0.014:0.009+0.006*r(),{dk:r()}); t+=0.7+1.1*r(); }
      let ng=0; for(const w of PL.blows){ if(w.who===ro||w.land!==1||w.t<b.t||ng>=3) continue; spot(2,other,w.t+0.04,0,0,0,0.020,0.012,{hand:w.hand}); ng++; }
      t=b.t+1.4; for(let i=0;i<7;i++){ spot(3,man,t,0,0,0,0.012+0.016*r(),0.004,{ox:(r()-0.5)*0.30,oz:(r()-0.5)*0.30}); t+=1.1+1.6*r(); } }
    nSp=SPOTS.length; }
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
  let lastF=null;
  const unpack=v=>{ v=Math.round(v); const q=k=>{ const x=((v/Math.pow(256,k))|0)&255; return (x/255)*(x/255); }; return [q(0),q(1),q(2)]; };   /* (r3d-gear.js packRGB) */
  function hashStr(s){ let h=2166136261>>>0; s=String(s||""); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; }
  function begin(F,R){
    const S=F.scene, PL=F.plan(); lastS=S; lastF=F; BL=PL.bleed||[];
    for(let k=0;k<2;k++){ const i=k?S.b:S.a, nm=R&&R.list&&R.list[i]?(R.list[i].name||"")+"|"+(R.list[i].num||R.list[i].n||""):"s"+i+"|"+PL.seed, hs=hashStr(nm), r=rng((hs%100000)/100000+0.123);
      const si=hs%5, sk=lin(SKIN[si],0.92), hr=lin(si>=3?HAIR[3]:HAIR[(hs>>>4)%6],0.80), lp=[sk[0]*0.78,sk[1]*0.52,sk[2]*0.50];   /* (the hair always darker than the skin: it must read) */
      const man={skin:sk,hair:hr,lip:lp,ws:0.97+0.07*r(),ls:0.98+0.05*r(),js:0.96+0.12*r(),ns:0.90+0.30*r(),hT:0.0035+0.003*r(),hO:0.92+0.08*r(),hf:0.060+0.016*r(),ht:0.044+0.014*r(),nape:-0.062+0.016*r(),stub:r()<0.55?0.18+0.22*r():0};
      setBase(HD[k],headGeo(man)); HD[k].painted=false; const ng=neckGeo(man); NG[k]=ng; setBase(NK[k],ng); hide(HD[k]); hide(NK[k]); }
    /* the security men: everyday faces, short or shaved hair (from the fight's seed) */
    for(let j=0;j<3;j++){ const r=rng(PL.seed*5.77+j*1.913+0.31), si=Math.floor(r()*5)%5, sk=lin(SKIN[si],0.92), hr=lin(si>=3?HAIR[3]:HAIR[Math.floor(r()*6)%6],0.80);
      const man={skin:sk,hair:hr,lip:[sk[0]*0.78,sk[1]*0.52,sk[2]*0.50],ws:0.98+0.08*r(),ls:0.98+0.05*r(),js:1.0+0.10*r(),ns:0.95+0.25*r(),hT:0.003+0.003*r(),hO:0.84+0.14*r(),hf:0.062+0.014*r(),ht:0.046+0.012*r(),nape:-0.060+0.014*r(),stub:r()<0.5?0.25:0,nb:0.86};
      setBase(HD[2+j],headGeo(man,true)); const ng=neckGeo(man); NG[2+j]=ng; setBase(NK[2+j],ng); const bg=secGeo(SECL(man,j===2?0xe2cf3a:0xd6e63c)); setBase(SB[j],bg); SB[j].rk=Float32Array.from(bg.rk); hide(HD[2+j]); hide(NK[2+j]); hide(SB[j]); }
    F.secOwn=true; F.look=API;   /* (r3d-brawl.js: the crew's figures are not wanted now; F.look: for the tests) */
    makeSpots(F);
    for(let n=0;n<2;n++){ const H=HL[n], h=PL.helm[n]||null; H.h=h; H.stage=0; H.rest=false; H.n=n; if(!h){ H.tL=H.tS=H.tR=9e9; hide(HM[n]); continue; }
      const d=h.t1-h.t0, own=F.role(0)===h.who?0:1; H.owner=own; H.carrier=F.role(0)===h.by?0:1; H.k=h.k; H.dir=h.dir>0?1:-1; H.sp=h.sp||2.4; H.seed=PL.seed*3.1+n*5.3+1;
      H.tL=h.t0+(h.k==="yank"?0.50:0.30)*d; H.tS=h.t0+(h.k==="yank"?0.62:0.55)*d; H.tR=h.tr;
      /* its colours: those of the helmet he wore (r3d-gear.js: the layout's ground is the gear's first colour, the second on layouts 3 and 11, black on 8; its stripes the other) */
      const idx=own?S.b:S.a, c1=R&&R.team?[R.team[idx*3],R.team[idx*3+1],R.team[idx*3+2]]:[0.6,0.1,0.1], c2=R&&R.acc?[R.acc[idx*3],R.acc[idx*3+1],R.acc[idx*3+2]]:[0.8,0.8,0.8], c3=R&&R.third?unpack(R.third[idx]):[0.85,0.85,0.85];
      const sty=R&&R.style?R.style[idx]:0, hel=(sty>>4)&15, hp=(sty>>10)&3, HA=hp===0?c1:hp===1?c2:c3, HB=hp===0?c2:c1, KK=[0.025,0.025,0.03];   /* (r3d-rider-apparel.js: the helmet's slots HA, HB) */
      const cA=hel===3||hel===11?HB:hel===8?KK:HA, cB=hel===3||hel===11||hel===8?HA:HB, lum=0.3*cA[0]+0.59*cA[1]+0.11*cA[2], cG=lum>0.35?KK:[0.80,0.80,0.78];
      const GT=R&&R.G&&R.G.gear&&R.G.gear.value, GI=GT&&GT.image&&GT.image.data&&GT.image.width>=1024?GT.image:null, HC=hp===2?c2:c3;   /* (the gear atlas the riders wear: its pixels are kept) */
      setBase(HM[n],helmGeo(cA,cB,cG,GI?gearHelm(GI,hel,HA,HB,HC):null)); hide(HM[n]); }
    for(const P of SP) hide(P); if(R&&R.helmOff){ R.helmOff[S.a]=0; R.helmOff[S.b]=0; } paintT=0; mesh.visible=true; }
  function reset(R){ for(const P of HD.concat(NK,HM,SB,SP)) hide(P); if(R&&lastS){ if(R.helmOff){ R.helmOff[lastS.a]=0; R.helmOff[lastS.b]=0; } if(R.pinHi){ R.pinHi[lastS.a]=0; R.pinHi[lastS.b]=0; } } lastS=null; lastF=null; mesh.visible=false; SPOTS=[]; nSp=0; }
  const WR=new Float64Array(6), EW=new Float64Array(9);
  function update(F,dt,R){
    if(!F||!F.on||!F.scene){ if(lastS) reset(R); return; }
    const S=F.scene; if(S!==lastS) begin(F,R); lastF=F;
    const PL=F.plan(), T=F.T, men=F.men(); if(dt>0.1) dt=0.1; if(!(dt>0)) dt=0;
    /* the heads and the necks, from the moment the helmet leaves the head */
    for(let k=0;k<2;k++){ const J=men[k].Js, r=F.role(k), idx=k?S.b:S.a; frames(k,J); let tL=9e9; for(const H of HL) if(H.h&&H.owner===k) tL=Math.min(tL,H.tL); const off=T>=tL;
      if(R&&R.helmOff) R.helmOff[idx]=off?1:0; if(R&&R.pinHi) R.pinHi[idx]=1;
      if(off){ put(HD[k],RH[k],HO[k][0],HO[k][1],HO[k][2]); neck(k); } else { hide(HD[k]); hide(NK[k]); } void r; }
    paintT-=dt; if(paintT<=0){ paintT=0.1; for(let k=0;k<2;k++) if(HD[k].on) paint(k,T,PL); }
    /* the security men */
    for(let j=0;j<3;j++){ const J=F.secJ?F.secJ(j):null, k=2+j; if(!J){ hide(HD[k]); hide(NK[k]); hide(SB[j]); continue; } frames(k,J); put(HD[k],RH[k],HO[k][0],HO[k][1],HO[k][2]); neck(k); poseSec(SB[j],J,k); }
    dgeo.setDrawRange(0,SB[0].on||SB[1].on||SB[2].on?idx.length:I_SEC);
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
    for(let i=nSp;i<NSP;i++) if(SP[i].on) hide(SP[i]); }
  const API={mesh,update,reset,begin,stats:()=>({spots:nSp,verts:NV,tris:idx.length/3,trisNoSec:I_SEC/3,drawn:Math.min(dgeo.drawRange.count,idx.length)/3}),dbg:()=>HL}; return API;
}
