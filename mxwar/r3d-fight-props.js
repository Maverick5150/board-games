/* MOTOCROSS WAR 3D - WHAT THE FIGHT LEAVES ON THE PICTURE (N4, 2026-12-27; the CEO: "They should be able to take off their helmets and start beating each other up, showing blood").
   VIEW ONLY. One mesh (ONE draw call while a fight is on, nothing otherwise), made of:
   - two BARE HEADS: a plain generic head with ears, nose, brows, eyes, mouth, a cap of hair (short, or longer at the back). The same simple face for everybody (it is nobody's likeness); skin and hair come from the rider's own hash
     (the hair dark and wet from the heat, the face flushed). Each is drawn where his helmet was, from the head joint of the body's drawn joints (crashsim.js J), from the moment his helmet is off: R.helmOff[i] (r3d-riders.js) takes the helmet shell
     off the rider at that moment.
   - two HELMETS in their team's colour that come off the head, are carried in the hand and thrown on the ground (bounce, roll, rest), or swung once and dropped (never used to hit with).
   - BLOOD: after a punch to a bare head a nose, lip or brow bleeds: spots on the face that run down to the chin, drops and smears on the front of the jersey, on the glove that landed, and a few drops on the dirt. A pool of 56 flat spots.
   No gore, no wounds, nobody knocked out. Nothing is allocated per frame. ES module; THREE is passed in (as createHome does).
   API: createFightProps(THREE, {gy}) -> {mesh, update(F, dt, R), reset(R), stats}. F is r3d-fight.js's scene. */
import {rng} from "./r3d-fight-plan.js";
const PI=Math.PI, TAU=PI*2, clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, sst=(a,b,x)=>{ const t=clamp((x-a)/((b-a)||1e-9),0,1); return t*t*(3-2*t); };
const NSPOT=110;
const SKIN=[0xe6bf9f,0xc48f68,0x80523a], HAIR=[0xc8a45a,0x7a5230,0x3a2618,0x1c1a1a];   /* (three skin tones, short dark / brown / blond hair) */

const NRIM=11, wrapA=a=>{ a=a%TAU; return a>PI?a-TAU:a; };
export function createFightProps(THREE,o){
  const gy=o.gy||(()=>0), col=new THREE.Color();
  const ico=new THREE.IcosahedronGeometry(1,0).toNonIndexed(), sph=new THREE.SphereGeometry(1,8,6).toNonIndexed(), sphS=new THREE.SphereGeometry(1,5,4).toNonIndexed(), cap=new THREE.SphereGeometry(1,10,5,0,TAU,0,1.55).toNonIndexed(), dome=new THREE.SphereGeometry(1,12,6,0,TAU,0,1.95).toNonIndexed(), box=new THREE.BoxGeometry(1,1,1).toNonIndexed();
  const rgb=(hex,k)=>{ col.setHex(hex); return [col.r*(k||1),col.g*(k||1),col.b*(k||1)]; };
  function newT(){ return {p:[],n:[],c:[]}; }
  function add(T,geo,sx,sy,sz,ox,oy,oz,rz,c){ const pos=geo.attributes.position.array, nor=geo.attributes.normal.array, cr=Math.cos(rz||0), sr=Math.sin(rz||0);
    for(let i=0;i<pos.length;i+=3){ const x=pos[i]*sx, y=pos[i+1]*sy, z=pos[i+2]*sz; let nx=nor[i]/sx, ny=nor[i+1]/sy, nz=nor[i+2]/sz; const nl=Math.hypot(nx,ny,nz)||1; nx/=nl; ny/=nl; nz/=nl;
      T.p.push(x*cr-y*sr+ox,x*sr+y*cr+oy,z+oz); T.n.push(nx*cr-ny*sr,nx*sr+ny*cr,nz); T.c.push(c[0],c[1],c[2]); } }
  /* the plain head (local frame: origin the helmet's middle, +x forward, +y up, +z right) */
  function headT(skinHex,hairHex,longHair,flush,stub){
    const T=newT(), RG={}, mark=(nm,f)=>{ const a=T.p.length/3; f(); (RG[nm]=RG[nm]||[]).push(a,T.p.length/3); T.rg=RG; }, sk=rgb(skinHex,0.78), fl=[lerp(sk[0],0.62,flush),lerp(sk[1],0.20,flush),lerp(sk[2],0.16,flush)], dk=rgb(0x2a1a14), hr=rgb(hairHex), lip=[lerp(fl[0],0.55,0.5),lerp(fl[1],0.16,0.5),lerp(fl[2],0.16,0.5)], ear=[fl[0]*0.94,fl[1]*0.86,fl[2]*0.84];
    add(T,sph,0.098,0.115,0.082,0.004,-0.012,0,0,fl);                       /* the skull */
    add(T,sph,0.062,0.050,0.058,0.046,-0.078,0,0,fl);                       /* the jaw and chin */
    const sh=[fl[0]*0.50,fl[1]*0.44,fl[2]*0.46], bs=[fl[0]*0.62,fl[1]*0.66,fl[2]*0.72];
    add(T,sph,stub?0.0645:0.0001,stub?0.0525:0.0001,stub?0.0605:0.0001,0.0465,-0.0785,0,0,bs);   /* (the beard shadow on some: the jaw and chin a shade darker and bluer, a little over it) */
    mark("cheek",()=>{ add(T,sph,0.034,0.036,0.026,0.062,-0.040,0.050,0.15,fl); add(T,sph,0.034,0.036,0.026,0.062,-0.040,-0.050,-0.15,fl); });   /* the cheeks (redden under the punches) */
    mark("nose",()=>{ add(T,sphS,0.020,0.024,0.018,0.098,-0.020,0,0,[fl[0]*0.97,fl[1]*0.90,fl[2]*0.88]); add(T,box,0.012,0.030,0.011,0.094,0.002,0,0.12,[fl[0]*0.98,fl[1]*0.93,fl[2]*0.92]); });   /* the nose and its bridge */
    add(T,box,0.012,0.011,0.064,0.084,0.036,0,0,[fl[0]*0.72,fl[1]*0.66,fl[2]*0.66]);   /* (the brow ridge, in its own shade) */
    add(T,sphS,0.016,0.014,0.014,0.080,-0.054,0.070,0,[fl[0]*1.04,fl[1]*1.03,fl[2]*1.02]); add(T,sphS,0.016,0.014,0.014,0.080,-0.054,-0.070,0,[fl[0]*1.04,fl[1]*1.03,fl[2]*1.02]);   /* (the cheekbones, a little lighter) */
    add(T,sphS,0.020,0.016,0.024,0.083,0.016,0.034,0,sh); add(T,sphS,0.020,0.016,0.024,0.083,0.016,-0.034,0,sh);   /* (the eye sockets in shadow) */
    add(T,sphS,0.008,0.007,0.009,0.091,0.016,0.034,0,dk); add(T,sphS,0.008,0.007,0.009,0.091,0.016,-0.034,0,dk);   /* the eyes */
    mark("brow",()=>{ add(T,box,0.005,0.005,0.020,0.090,0.038,0.034,0.10,hr); add(T,box,0.005,0.005,0.020,0.090,0.038,-0.034,-0.10,hr); });   /* the brows */
    add(T,box,0.006,0.007,0.030,0.090,-0.054,0,0,lip);                       /* the mouth */
    mark("ear",()=>{ add(T,sphS,0.012,0.026,0.019,-0.004,-0.004,0.080,0,ear); add(T,sphS,0.012,0.026,0.019,-0.004,-0.004,-0.080,0,ear); });   /* the ears */
    add(T,sph,0.064,0.115,0.062,-0.014,-0.150,0,0,[fl[0]*0.96,fl[1]*0.88,fl[2]*0.86]);   /* the neck (wide enough to cover the dark neck brace of the rider's own body under it) */
    { const nv=T.p.length/3; for(let v=0;v<nv;v++){ const ny=T.n[v*3+1], nx=T.n[v*3], k=0.78+0.26*clamp(0.5+0.5*ny+0.15*nx,0,1); T.c[v*3]*=k; T.c[v*3+1]*=k*0.99; T.c[v*3+2]*=k*0.98; } }   /* (light from above, dark under the chin and the brow: by the normal) */
    add(T,cap,0.101,0.117,0.086,-0.012,0.001,0,0.10,hr);                     /* the hair: a cap, the front lifted, the back down to the nape */
    for(let i=0;i<NRIM;i++){ const a=0.5+i*(TAU-1.0)/(NRIM-1), fr=Math.abs(wrapA(a))<1.1; add(T,sphS,0.016+0.006*((i*7)%3),0.013,0.016+0.005*((i*5)%3),-0.012+0.097*Math.cos(a),(fr?0.030:0.004)+0.006*Math.sin(i*2.3),0.085*Math.sin(a),0,hr); }   /* (the rough edge of a short cut: small clumps round the rim, a ragged hairline in front) */   /* (tufts: the hair is not a smooth cap) */
    add(T,sph,longHair?0.056:0.0001,longHair?0.075:0.0001,longHair?0.074:0.0001,-0.058,-0.050,0,0,hr);   /* (longer at the back) */
    return T; }
  /* a helmet lying about: a dome in the team's colour, a peak, a chin bar, the dark eye port */
  function helmT(c){ const T=newT(), dk=[0.03,0.03,0.035], wh=[0.80,0.80,0.80], tr=[c[0],c[1],c[2]];
    add(T,dome,0.158,0.142,0.138,0,0.0,0,0,tr);
    add(T,box,0.075,0.008,0.125,0.125,0.062,0,-0.22,tr);
    add(T,box,0.045,0.032,0.105,0.140,-0.095,0,0,tr);
    add(T,box,0.022,0.050,0.118,0.145,-0.012,0,0,dk);
    add(T,box,0.012,0.010,0.100,0.150,0.026,0,0,wh);
    return T; }
  /* THE MARSHAL'S HEAD (the art director, 2026-12-27): the head of the crew's figure (r3d-crew-body.js: skull, jaw, nose, ears, a neck, the crown of the cap used as hair) cut out of its geometry, coloured from the same painted sheet (the ears, the hairline and the stubble are in the picture): a plain man's head that is not a likeness of anybody.
     Without o.crew (node tests) the built head above is used. Same triangles for every head: only the colours differ. */
  const CW=o.crew||null; let MH=null, SHEETPIX=null, SHEETW=0;
  if(typeof globalThis!=="undefined") globalThis.__fghead0={cw:!!CW};   /* (TEMP probe) */
  if(CW){ try{ CW.crewSheet(true); /* (starts its load now) */ const g=CW.crewBody(false), pos=g.attributes.position.array, nor=g.attributes.normal.array, aJ=g.attributes.aJ.array, aU=g.attributes.aU.array, idx=g.index.array, P3=[], N3=[], S2=[], KD=[], RGp={ear:[],nose:[],cheek:[],brow:[]};
      const kindOf=v=>{ const reg=aU[v*3+2]; if(reg===1) return 1; if(reg===5&&aJ[v*4]===2) return 2; if(reg===8&&aJ[v*4+3]===0) return 3; return -1; };
      for(let t=0;t<idx.length;t+=3){ const a=idx[t], b=idx[t+1], c=idx[t+2], ka=kindOf(a); if(ka<0||ka!==kindOf(b)||ka!==kindOf(c)) continue; const v0=P3.length/3; let cx=0, cy=0, cz=0;
        for(const v of [a,b,c]){ let x=pos[v*3]-0.010, y=pos[v*3+1]-1.666, z=pos[v*3+2]; if(ka===2){ x=0.004-0.010+(x-(0.004-0.010))*1.2; z*=1.2; }   /* (the neck 12 cm thick) */ P3.push(x,y,z); N3.push(nor[v*3],nor[v*3+1],nor[v*3+2]); S2.push(aU[v*3],aU[v*3+1]); KD.push(ka); cx+=x/3; cy+=y/3; cz+=z/3; }
        if(ka===1){ const az=Math.abs(cz); if(az>0.072) RGp.ear.push(v0,v0+3); else if(cx>0.08&&az<0.03&&cy>-0.045&&cy<0.0) RGp.nose.push(v0,v0+3); else if(cx>0.04&&az>0.03&&az<0.075&&cy<-0.015&&cy>-0.07) RGp.cheek.push(v0,v0+3); else if(cy>0.015&&cy<0.045&&cx>0.07) RGp.brow.push(v0,v0+3); } }
      MH={p:P3,n:N3,s:S2,k:KD,rg:RGp}; }catch(e){ MH=null; globalThis.__fgerr=String(e&&e.stack||e).slice(0,300); } }
  function sheetPix(){ if(SHEETPIX) return SHEETPIX; try{ const tex=CW.crewSheet(true); if(!(tex&&tex.userData&&tex.userData.ok&&tex.image)) return null; const im=tex.image, cv=document.createElement("canvas"); cv.width=im.width; cv.height=im.height; const cx=cv.getContext("2d"); cx.drawImage(im,0,0); SHEETPIX=cx.getImageData(0,0,cv.width,cv.height).data; SHEETW=cv.width; return SHEETPIX; }catch(e){ return null; } }
  function marshalT(face,hc){ if(typeof globalThis!=="undefined") globalThis.__fghead={mh:MH.p.length/3,px:!!SHEETPIX,tried:!!sheetPix()};   /* (TEMP probe) */ const n=MH.p.length/3, T={p:MH.p.slice(),n:MH.n.slice(),c:new Array(n*3),rg:MH.rg}, px=sheetPix(), fb=CW.SKIN&&CW.SKIN[face]?CW.SKIN[face]:[0.7,0.45,0.35];
    for(let v=0;v<n;v++){ let r,g,b; if(MH.k[v]===3){ r=hc[0]; g=hc[1]; b=hc[2]; } else if(px){ const u=(face%8)*0.125+(0.006+MH.s[v*2]*0.988)*0.125, w=Math.floor(face/8)*0.125+(0.006+MH.s[v*2+1]*0.988)*0.125, X=Math.min(SHEETW-1,Math.max(0,Math.floor(u*SHEETW))), Y=Math.min(SHEETW-1,Math.max(0,Math.floor(w*SHEETW))), q=(Y*SHEETW+X)*4; r=Math.pow(px[q]/255,2.2); g=Math.pow(px[q+1]/255,2.2); b=Math.pow(px[q+2]/255,2.2); } else { r=fb[0]; g=fb[1]; b=fb[2]; }
      T.c[v*3]=r; T.c[v*3+1]=g; T.c[v*3+2]=b; }
    return T; }
  const th0=MH?{p:MH.p,n:MH.n,c:new Array(MH.p.length).fill(0),rg:MH.rg}:headT(SKIN[1],HAIR[1],false,0), tm0=helmT([0.7,0.1,0.1]), HV=th0.p.length/3, MV=tm0.p.length/3, SV=ico.attributes.position.count;
  /* A CLOSED FIST (the art director 3b): a glove rolled up, 10 wide x 8.5 high x 10 deep cm: four fingers folded into the palm (one block with a flat front of four knuckles), the thumb across the first two, a wrist cuff. Local frame: origin at the wrist, +x along the fingers, +y up (the back of the hand), +z across. */
  function fistT(){ const T=newT(), gl=rgb(0x1a1b1e), gl2=rgb(0x2c2e33), pad=rgb(0x3a3c42), skin=rgb(0x8a5a40);
    add(T,box,0.050,0.078,0.098,0.058,0.0,0,0,gl);                                  /* the folded fingers and palm: one block (x 0.033..0.083, y 8.5 cm, z 10 cm) */
    add(T,box,0.040,0.010,0.100,0.062,0.043,0,0,gl2);                              /* the back of the hand, a shade lighter */
    for(let i=0;i<4;i++) add(T,sph,0.022,0.027,0.0225,0.104,0.012,-0.036+i*0.024,0,pad);   /* the four knuckles: a flat front */
    add(T,box,0.036,0.018,0.050,0.086,-0.034,0.014,0,gl2);                         /* the thumb across the first two fingers */
    add(T,box,0.034,0.080,0.100,-0.010,0.0,0,0,gl2);                               /* the cuff */
    add(T,box,0.012,0.012,0.040,0.002,-0.052,0,0,skin);                            /* a strip of wrist */
    return T; }
  const ft0=fistT(), FV=ft0.p.length/3;
  const NA=HV*2+MV*2+FV*4, NB=SV*NSPOT, NV=NA+NB;
  /* two buffers: the heads and helmets (lit), the blood (unlit, so it reads red whatever the light: the floodlights are dim on a face) */
  function mkBuf(n,name,mat){ const pos=new Float32Array(n*3), nor=new Float32Array(n*3), colr=new Float32Array(n*3), geo=new THREE.BufferGeometry(), aP=new THREE.BufferAttribute(pos,3), aN=new THREE.BufferAttribute(nor,3), aC=new THREE.BufferAttribute(colr,3); aP.setUsage(THREE.DynamicDrawUsage); aN.setUsage(THREE.DynamicDrawUsage); geo.setAttribute("position",aP); geo.setAttribute("normal",aN); geo.setAttribute("color",aC); geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e5);
    const mesh=new THREE.Mesh(geo,mat); mesh.name=name; mesh.frustumCulled=false; mesh.castShadow=false; mesh.receiveShadow=false; mesh.visible=false; return {pos,nor,colr,geo,aP,aN,aC,mesh,at:0}; }
  const BA=mkBuf(NA,"mx-fight-props",new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.62,metalness:0.0,side:THREE.DoubleSide})), BB=mkBuf(NB,"mx-fight-blood",new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false}));
  const mesh=new THREE.Group(); mesh.name="mx-fight-group"; mesh.add(BA.mesh); mesh.add(BB.mesh); Object.defineProperty(mesh,"visible",{get(){ return BA.mesh.visible; },set(v){ BA.mesh.visible=BB.mesh.visible=!!v; }});
  /* the parts: a start vertex and a count; the base shape (local) is kept to be moved every frame */
  const parts=[];
  function mkPart(n,T,Bf){ const P={s:Bf.at,n:n,bp:new Float32Array(n*3),bn:new Float32Array(n*3),on:false,B:Bf}; if(T){ setBase(P,T); } Bf.at+=n; parts.push(P); return P; }
  function setBase(P,T){ for(let i=0;i<P.n*3;i++){ P.bp[i]=T.p[i]; P.bn[i]=T.n[i]; P.B.colr[P.s*3+i]=T.c[i]; } P.B.aC.needsUpdate=true; }
  const HD=[mkPart(HV,th0,BA),mkPart(HV,th0,BA)], HM=[mkPart(MV,tm0,BA),mkPart(MV,tm0,BA)], SP=[], FD=[]; for(let i=0;i<4;i++) FD.push(mkPart(FV,ft0,BA));
  for(let i=0;i<NSPOT;i++){ const P=mkPart(SV,null,BB); for(let v=0;v<SV;v++){ P.bp[v*3]=ico.attributes.position.array[v*3]; P.bp[v*3+1]=ico.attributes.position.array[v*3+1]; P.bp[v*3+2]=ico.attributes.position.array[v*3+2]; P.bn[v*3]=ico.attributes.normal.array[v*3]; P.bn[v*3+1]=ico.attributes.normal.array[v*3+1]; P.bn[v*3+2]=ico.attributes.normal.array[v*3+2]; } SP.push(P); }
  const BLOOD=rgb(0x7a0a0c); for(const P of SP) for(let v=0;v<SV;v++){ BB.colr[(P.s+v)*3]=BLOOD[0]; BB.colr[(P.s+v)*3+1]=BLOOD[1]; BB.colr[(P.s+v)*3+2]=BLOOD[2]; } BB.aC.needsUpdate=true;
  function hide(P){ if(P.on){ const pos=P.B.pos; for(let i=P.s*3;i<(P.s+P.n)*3;i+=3){ pos[i]=0; pos[i+1]=-1e4; pos[i+2]=0; } P.on=false; P.B.aP.needsUpdate=true; } }
  /* a part moved: the 3x3 basis e (9, columns x y z of the local axes in the world) and the origin t */
  function put(P,e,tx,ty,tz){ const bp=P.bp, bn=P.bn, pos=P.B.pos, nor=P.B.nor; let j=P.s*3; for(let i=0;i<P.n*3;i+=3,j+=3){ const x=bp[i], y=bp[i+1], z=bp[i+2], nx=bn[i], ny=bn[i+1], nz=bn[i+2];
      pos[j]=e[0]*x+e[3]*y+e[6]*z+tx; pos[j+1]=e[1]*x+e[4]*y+e[7]*z+ty; pos[j+2]=e[2]*x+e[5]*y+e[8]*z+tz;
      nor[j]=e[0]*nx+e[3]*ny+e[6]*nz; nor[j+1]=e[1]*nx+e[4]*ny+e[7]*nz; nor[j+2]=e[2]*nx+e[5]*ny+e[8]*nz; } P.on=true; P.B.aP.needsUpdate=true; P.B.aN.needsUpdate=true; }
  /* quaternion (x y z w) from J[k..k+3] -> basis (9) */
  function basisQ(J,k,e){ const x=J[k], y=J[k+1], z=J[k+2], w=J[k+3], xx=x*x, yy=y*y, zz=z*z, xy=x*y, xz=x*z, yz=y*z, wx=w*x, wy=w*y, wz=w*z;
    e[0]=1-2*(yy+zz); e[1]=2*(xy+wz); e[2]=2*(xz-wy); e[3]=2*(xy-wz); e[4]=1-2*(xx+zz); e[5]=2*(yz+wx); e[6]=2*(xz+wy); e[7]=2*(yz-wx); e[8]=1-2*(xx+yy); return e; }
  const FE=new Float64Array(9), E1=new Float64Array(9), E2=new Float64Array(9), EW=new Float64Array(9), HC=[new Float64Array(3),new Float64Array(3)], HE=[new Float64Array(9),new Float64Array(9)], CE=[new Float64Array(9),new Float64Array(9)], CP=[new Float64Array(3),new Float64Array(3)];
  const mv=(e,x,y,z,out)=>{ out[0]=e[0]*x+e[3]*y+e[6]*z; out[1]=e[1]*x+e[4]*y+e[7]*z; out[2]=e[2]*x+e[5]*y+e[8]*z; return out; };
  const V=new Float64Array(3), V2=new Float64Array(3), V3=new Float64Array(3);
  /* ----- the blood: the spots of this fight, made when the scene starts ----- */
  let SPOTS=[], nSp=0, cur=null, helm=[null,null], HP=[null,null];
  function spot(kind,man,t,x,y,z,nx,ny,nz,rw,rt,extra){ if(SPOTS.length>=NSPOT) return null; if(kind===0){ rw*=1.4; rt=Math.min(rt,0.0025); }   /* (a thin film on the skin, bigger so that it reads at 4 m) */
    const s={kind:kind,man:man,t:t,x:x,y:y,z:z,nx:nx,ny:ny,nz:nz,rw:rw,rt:rt,hand:0,wx:0,wz:0,set:false}; if(extra) for(const k in extra) s[k]=extra[k]; SPOTS.push(s); return s; }
  /* a point on the skull's ellipsoid by azimuth (0 forward, + towards the right) and elevation */
  function faceSpot(man,t,az,el,rw,rt){ let x,y,z,nx,ny,nz;
    if(el<-0.5){ const e=Math.max(-1.25,(el+0.5)*1.2), ce=Math.cos(e), A=0.062, B=0.050, C=0.058; x=0.046+A*ce*Math.cos(az); y=-0.078+B*Math.sin(e); z=C*ce*Math.sin(az); nx=(x-0.046)/(A*A); ny=(y+0.078)/(B*B); nz=z/(C*C); }   /* (the jaw and chin) */
    else { const a=0.098, b=0.115, c=0.082, ce=Math.cos(el); x=a*ce*Math.cos(az)+0.004; y=b*Math.sin(el)-0.012; z=c*ce*Math.sin(az); nx=(x-0.004)/(a*a); ny=(y+0.012)/(b*b); nz=z/(c*c); }
    const l=Math.hypot(nx,ny,nz)||1; return spot(0,man,t,x+nx/l*0.005,y+ny/l*0.005,z+nz/l*0.005,nx/l,ny/l,nz/l,rw,rt); }
  function makeSpots(F,R){
    SPOTS=[]; const PL=F.plan(), r=rng(PL.seed*7.31+3.7);
    for(const b of PL.bleed){ const man=F.role(0)===b.who?0:1, other=1-man, ro=b.who, sd=b.side;
      /* the face: the spot where it starts, then a run down to the chin */
      if(b.src==="nose"){ faceSpot(man,b.t,0.04*sd,-0.12,0.030,0.006); for(let i=0;i<5;i++) faceSpot(man,b.t+0.4+i*0.5,(0.10+0.12*i)*sd*(i&1?-1:1),-0.30-0.17*i,0.020+0.004*(i&1),0.005); }
      else if(b.src==="lip"){ faceSpot(man,b.t,0.0,-0.58,0.028,0.006); for(let i=0;i<5;i++) faceSpot(man,b.t+0.35+i*0.5,(0.10+0.16*i)*sd*(i&1?-1:1),-0.74-0.12*i,0.020+0.004*(i&1),0.005); }
      else { faceSpot(man,b.t,0.36*sd,0.34,0.028,0.006); for(let i=0;i<5;i++) faceSpot(man,b.t+0.3+i*0.5,(0.38+0.05*i)*sd,0.22-0.22*i,0.019+0.004*(i&1),0.005); }
      /* the front of the jersey: drops, one smear */
      for(let i=0;i<6;i++){ const t=b.t+0.7+i*0.85+r()*0.2, sm=i===3; spot(1,man,t,0.150,-0.16+0.24*r(),-0.12+0.24*r(),1,0,0,sm?0.075:0.020+0.016*r(),sm?0.006:0.006+0.004*r()); }
      /* it grows with every punch that lands after it began: a new smear on the face, a drop on the jersey */
      { let ng2=0; for(const w of PL.blows){ if(w.who===ro||w.land!==1||w.t<=b.t+0.3||ng2>=4) continue; ng2++; faceSpot(man,w.t+0.15,(0.15+0.5*r())*sd*(ng2&1?1:-1),-0.10-0.45*r(),0.026+0.012*r(),0.005); spot(1,man,w.t+0.5,0.150,-0.16+0.24*r(),-0.12+0.24*r(),1,0,0,0.04+0.03*r(),0.004); } }
      /* the glove of every punch that landed on his bare head after it started */
      let ng=0; for(const w of PL.blows){ if(w.who===ro||w.land!==1||w.t<b.t||ng>=3) continue; spot(2,other,w.t+0.05,0,0,0,0,1,0,0.040,0.020,{hand:w.hand}); ng++; }
      /* a few drops on the dirt where he stood */
      for(let i=0;i<5;i++) spot(3,man,b.t+1.2+i*1.7+r(),0,0,0,0,1,0,0.030+0.024*r(),0.005,{ox:(r()-0.5)*0.5,oz:(r()-0.5)*0.5}); }
    /* the drops that fly off at every punch to a bare head: 4 to 8, sweat and a little blood, small, 0.4 s */
    { const rr=rng(PL.seed*5.17+9.1); for(const w of PL.blows){ if(w.land!==1||w.kind==="down") continue; const vr=1-w.who, vman=F.role(0)===vr?0:1; if(w.t<PL.helmT[vr]+0.1) continue; const n=4+Math.floor(rr()*5); for(let i=0;i<n;i++) spot(4,vman,w.t+0.02,0,0,0,0,1,0,0.011+0.006*rr(),0.011,{from:1-vman,vf:1.4+2.0*rr(),vu:0.5+1.4*rr(),vs:(rr()-0.5)*1.6,sw:rr()<0.55}); } }
    nSp=SPOTS.length; const SWT=[0.78,0.84,0.90]; for(let i=0;i<NSPOT;i++){ const c=i<nSp&&SPOTS[i].sw?SWT:BLOOD, Pq=SP[i]; for(let v=0;v<SV;v++){ BB.colr[(Pq.s+v)*3]=c[0]; BB.colr[(Pq.s+v)*3+1]=c[1]; BB.colr[(Pq.s+v)*3+2]=c[2]; } } BB.aC.needsUpdate=true; }
  function hashStr(s){ let h=2166136261>>>0; s=String(s||""); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; }
  /* ----- the helmets: carried, thrown, lying ----- */
  function newHelm(){ return {on:false,h:null,idx:-1,carrier:0,owner:0,px:0,py:0,pz:0,vx:0,vy:0,vz:0,spin:0,ax:0,ay:0,az:1,ang:0,landed:false,rest:false,e0:new Float64Array(9),acc:0,lift0:0}; }
  const HL=[newHelm(),newHelm()], HB=[null,null];
  /* the bruises: ears, nose, cheeks and brows go darker red as the punches land on his bare head */
  const BRU=[0.62,0.10,0.09];
  function bruise(k,lv){ const H=HB[k]; if(!H||Math.abs(lv-H.lv)<0.03) return; H.lv=lv; const R=H.T.rg, cc=HD[k].B.colr, base=H.c0, s=HD[k].s*3, wt={ear:1.0,nose:0.95,cheek:0.65,brow:0.5};
    for(const nm in wt){ const a=R[nm]; if(!a) continue; for(let q=0;q<a.length;q+=2) for(let v=a[q];v<a[q+1];v++){ const i=v*3, f=Math.min(0.9,lv*wt[nm]); for(let c=0;c<3;c++) cc[s+i+c]=base[i+c]+(BRU[c]-base[i+c])*f; } }
    HD[k].B.aC.needsUpdate=true; }
  let lastS=null, off=[0,0];
  function begin(F,R){
    const S=F.scene; lastS=S; const PL=F.plan(); makeSpots(F,R);
    for(let k=0;k<2;k++){ const i=k?S.b:S.a, nm=R&&R.list&&R.list[i]?R.list[i].name+"|"+(R.list[i].num||R.list[i].n||""):String(i), hs=hashStr(nm), sk=SKIN[hs%3], hr=HAIR[(hs>>>4)%4], lg=((hs>>>9)&3)===0;
      const hc=rgb(hr,0.72); hc[0]*=1.12; hc[1]*=0.92; hc[2]*=0.86;   /* (the hair dark and wet, a little red from the heat) */
      let T2; if(MH){ T2=marshalT(((hs>>>7)&1)?3:0,hc); } else { T2=headT(sk,hr,lg,0.18,((hs>>>12)&3)<2?1:0); applyHair(T2,hc,hr); } setBase(HD[k],T2); HB[k]={T:T2,c0:Float32Array.from(T2.c),lv:0}; HD[k].on=false; hide(HD[k]); }
    for(let n=0;n<2;n++){ const H=HL[n], h=PL.helm[n]||null; H.h=h; H.on=false; H.landed=false; H.rest=false; H.acc=0; H.idx=-1; if(h){ const man=F.role(0)===h.who?0:1; H.owner=man; H.carrier=h.k==="pulled"?(F.role(0)===h.by?0:1):man; H.idx=man?S.b:S.a; const tc=R&&R.team?[R.team[H.idx*3],R.team[H.idx*3+1],R.team[H.idx*3+2]]:[0.6,0.1,0.1]; const rr=rng(PL.seed*3.1+n*5.3+1); H.ang0=rr()*TAU; H.dirA=Math.atan2(S.uz,S.ux)+(n?PI:0)+(rr()-0.5)*0.9; H.sp=1.0+0.9*rr(); setBase(HM[n],helmT(tc)); }
      hide(HM[n]); }
    for(const P of SP) hide(P); off[0]=off[1]=0; if(R&&R.helmOff){ R.helmOff[S.a]=0; R.helmOff[S.b]=0; } mesh.visible=true; }
  /* the hair: the cap and the long part take the hair colour: the head template painted again over its cap vertices (the last two prims) */
  function applyHair(T,hc,raw){ /* the cap and the back lump are the last primitives: their vertices are the tail of the arrays */
    const nCap=cap.attributes.position.count+NRIM*sphS.attributes.position.count, nBack=sph.attributes.position.count, n=T.c.length/3; for(let v=n-nCap-nBack;v<n;v++){ T.c[v*3]=hc[0]; T.c[v*3+1]=hc[1]; T.c[v*3+2]=hc[2]; }
    /* (and the brows, before them, a shade darker than the hair) */ void raw; }
  const WR=new Float64Array(6);
  /* the wrist of man k's hand h: x y z and the way the fingers point */
  function wrist(m,h,out){ const J=m.Js, a=21+h*9; out[0]=J[a]; out[1]=J[a+1]; out[2]=J[a+2]; out[3]=J[a+3]; out[4]=J[a+4]; out[5]=J[a+5]; return out; }
  function reset(R){ for(const P of parts) hide(P); if(R&&R.helmOff&&lastS){ R.helmOff[lastS.a]=0; R.helmOff[lastS.b]=0; } if(R&&R.pinHi&&lastS){ R.pinHi[lastS.a]=0; R.pinHi[lastS.b]=0; } lastS=null; mesh.visible=false; SPOTS=[]; nSp=0; }
  function update(F,dt,R){
    if(!F.on||!F.scene){ if(lastS) reset(R); return; }
    const S=F.scene; if(S!==lastS) begin(F,R);
    const PL=F.plan(), T=F.T, men=F.men(); if(dt>0.1) dt=0.1;
    /* the heads and the helmet shells */
    for(let k=0;k<2;k++){ const m=men[k], J=m.Js, r=F.role(k), idx=k?S.b:S.a, tOff=PL.helmT[r]-0.10, isOff=T>=tOff;
      basisQ(J,10,CE[k]); mv(CE[k],0.008,0.27,0,V); CP[k][0]=J[7]+V[0]; CP[k][1]=J[8]+V[1]; CP[k][2]=J[9]+V[2];
      basisQ(J,14,HE[k]); mv(HE[k],0.010,0.212,0,V2); HC[k][0]=CP[k][0]+V2[0]; HC[k][1]=CP[k][1]+V2[1]; HC[k][2]=CP[k][2]+V2[2];
      if(R&&R.helmOff) R.helmOff[idx]=isOff?(T<PL.tEnd?2:1):0;   /* (2: bare head AND no mitten: the fist of the fight is drawn in its place) */
      if(R&&R.pinHi) R.pinHi[idx]=1;
      if(isOff){ let lv=0; for(const w of PL.blows){ if(w.who===r||w.land!==1||w.t<tOff) continue; lv+=0.22*sst(w.t,w.t+1.6,T); } bruise(k,Math.min(1,lv)); put(HD[k],HE[k],HC[k][0],HC[k][1],HC[k][2]); } else hide(HD[k]); }
    /* the fists: while a man fights bare-headed his gloves are closed rolled-up fists at the wrist */
    for(let k=0;k<2;k++){ const J=men[k].Js, idx=k?S.b:S.a, on=R&&R.helmOff&&R.helmOff[idx]>1.5; for(let h=0;h<2;h++){ const P=FD[k*2+h]; if(!on){ hide(P); continue; } const o=21+9*h; let fx=J[o+3], fy=J[o+4], fz=J[o+5]; const fl=Math.hypot(fx,fy,fz)||1; fx/=fl; fy/=fl; fz/=fl;
        let zx=-fz, zy=0, zz=fx; let zl=Math.hypot(zx,zz)||1; zx/=zl; zz/=zl; const yx=zy*fz-zz*fy, yy=zz*fx-zx*fz, yz=zx*fy-zy*fx; FE[0]=fx; FE[1]=fy; FE[2]=fz; FE[3]=yx; FE[4]=yy; FE[5]=yz; FE[6]=zx; FE[7]=0; FE[8]=zz; put(P,FE,J[o]-fx*0.0,J[o+1],J[o+2]); } }
    /* the helmets that are off: carried to the hand, then thrown or dropped, then lying */
    for(let n=0;n<2;n++){ const H=HL[n], h=H.h; if(!h){ continue; } const P=HM[n], tOff=PL.helmT[h.who]-0.10;
      if(T<tOff){ hide(P); continue; }
      const mo=men[H.owner], mc=men[H.carrier], hn=1;
      if(!H.landed&&T<h.tr){   /* in the air above the head, then in the right hand */
        wrist(mc,hn,WR); const hx=WR[0]+WR[3]*0.05, hy=WR[1]-0.10, hz=WR[2]+WR[5]*0.05, e=sst(tOff,tOff+0.30,T);
        let sw=0; if(h.k==="swing"){ const u=(T-(h.t0+0.46*(h.t1-h.t0))); sw=u>0?u*9:0; }
        H.px=lerp(HC[H.owner][0],hx,e); H.py=lerp(HC[H.owner][1],hy,e); H.pz=lerp(HC[H.owner][2],hz,e); H.ang=H.ang0+sw;
        basisQ(mo.Js,14,E1); EW.set(E1); /* turned the way the head was, then spun a little as it swings */ const c=Math.cos(sw*0.5), s=Math.sin(sw*0.5); E2[0]=EW[0]*c-EW[6]*s; E2[1]=EW[1]*c-EW[7]*s; E2[2]=EW[2]*c-EW[8]*s; E2[3]=EW[3]; E2[4]=EW[4]; E2[5]=EW[5]; E2[6]=EW[6]*c+EW[0]*s; E2[7]=EW[7]*c+EW[1]*s; E2[8]=EW[8]*c+EW[2]*s;
        for(let q=0;q<9;q++) H.e0[q]=E2[q]; put(P,H.e0,H.px,H.py,H.pz); H.lw0=T; }
      else { /* thrown (or dropped): a ballistic arc with a bounce or two, then it lies */
        if(!H.landed){ H.landed=true; wrist(mc,hn,WR); H.px=WR[0]+WR[3]*0.05; H.py=WR[1]-0.10; H.pz=WR[2]+WR[5]*0.05; const sp=h.k==="swing"?0.8:H.sp, a=H.dirA; H.vx=Math.cos(a)*sp; H.vz=Math.sin(a)*sp; H.vy=h.k==="swing"?0.4:1.8; H.spin=h.k==="swing"?3:9; H.acc=0; H.ang=H.ang0; }
        if(!H.rest){ H.acc+=dt; while(H.acc>=1/120){ H.acc-=1/120; const d=1/120; H.vy-=9.8*d; H.px+=H.vx*d; H.py+=H.vy*d; H.pz+=H.vz*d; const g=gy(H.px,H.pz)+0.12; if(H.py<g){ H.py=g; if(H.vy<-0.9){ H.vy=-H.vy*0.32; H.vx*=0.62; H.vz*=0.62; H.spin*=0.6; } else { H.vy=0; H.vx*=0.90; H.vz*=0.90; H.spin*=0.9; if(Math.hypot(H.vx,H.vz)<0.06){ H.rest=true; } } } H.ang+=H.spin*d; } }
        /* the helmet lying: its opening to the side, turned by the angle it rolled to */
        const lie=H.rest||H.py<gy(H.px,H.pz)+0.15?1:0, ca=Math.cos(H.ang), sa=Math.sin(H.ang), t0=lie?1.45:0.0;
        const e=H.e0, ct=Math.cos(t0), st=Math.sin(t0);   /* rolled on its side about the forward axis; yawed by ang */
        e[0]=ca; e[1]=0; e[2]=-sa; e[3]=sa*st; e[4]=ct; e[5]=ca*st; e[6]=sa*ct; e[7]=-st; e[8]=ca*ct;
        put(P,e,H.px,H.py+(lie?0.02:0),H.pz); } }
    /* the blood */
    for(let i=0;i<nSp;i++){ const s=SPOTS[i], P=SP[i]; if(T<s.t){ if(P.on) hide(P); continue; }
      if(s.kind===4){ const u=T-s.t; if(u>0.42){ if(P.on) hide(P); continue; }
        if(!s.set){ const A=men[s.from], B=men[s.man]; let dx=B.x-A.x, dz=B.z-A.z; const l=Math.hypot(dx,dz)||1; s.dx=dx/l; s.dz=dz/l; s.wx=HC[s.man][0]-s.dx*0.08; s.wy=HC[s.man][1]-0.03; s.wz=HC[s.man][2]-s.dz*0.08; s.set=true; }
        const rw=s.rw*(1-0.4*u/0.42); EW[0]=rw; EW[1]=0; EW[2]=0; EW[3]=0; EW[4]=rw; EW[5]=0; EW[6]=0; EW[7]=0; EW[8]=rw;
        put(P,EW,s.wx+(s.dx*s.vf-s.dz*s.vs)*u,s.wy+s.vu*u-4.9*u*u,s.wz+(s.dz*s.vf+s.dx*s.vs)*u); continue; }
      const k=s.man, g=sst(0,s.kind===0?1.6:0.5,T-s.t), rw=s.rw*(0.35+0.65*g), rt=s.rt*(0.5+0.5*g); let cx=0, cy=0, cz=0, nx=s.nx, ny=s.ny, nz=s.nz;
      if(s.kind===0){ mv(HE[k],s.x,s.y,s.z,V); cx=HC[k][0]+V[0]; cy=HC[k][1]+V[1]; cz=HC[k][2]+V[2]; mv(HE[k],nx,ny,nz,V3); nx=V3[0]; ny=V3[1]; nz=V3[2]; }
      else if(s.kind===1){ mv(CE[k],s.x,s.y,s.z,V); const J=men[k].Js; cx=J[7]+V[0]; cy=J[8]+V[1]; cz=J[9]+V[2]; mv(CE[k],nx,ny,nz,V3); nx=V3[0]; ny=V3[1]; nz=V3[2]; }
      else if(s.kind===2){ wrist(men[k],s.hand,WR); cx=WR[0]+WR[3]*0.06; cy=WR[1]+WR[4]*0.06+0.03; cz=WR[2]+WR[5]*0.06; nx=0; ny=1; nz=0; }
      else { if(!s.set){ const J=men[k].Js; s.wx=J[0]+s.ox+Math.cos(F.men()[k].h)*0.25; s.wz=J[2]+s.oz+Math.sin(F.men()[k].h)*0.25; s.set=true; } cx=s.wx; cz=s.wz; cy=gy(cx,cz)+0.01; nx=0; ny=1; nz=0; }
      /* the basis: the normal is the flat spot's thin axis */
      let tx=ny*0-nz*1, ty=nz*0-nx*0, tz=nx*1-ny*0; if(Math.abs(ny)>0.95){ tx=1; ty=0; tz=0; } let tl=Math.hypot(tx,ty,tz)||1; tx/=tl; ty/=tl; tz/=tl;
      const bx=ny*tz-nz*ty, by=nz*tx-nx*tz, bz=nx*ty-ny*tx;
      EW[0]=tx*rw; EW[1]=ty*rw; EW[2]=tz*rw; EW[3]=nx*rt; EW[4]=ny*rt; EW[5]=nz*rt; EW[6]=bx*rw; EW[7]=by*rw; EW[8]=bz*rw;
      put(P,EW,cx+nx*0.001,cy+ny*0.001,cz+nz*0.001); }
    for(let i=nSp;i<NSPOT;i++) if(SP[i].on) hide(SP[i]); }
  return {mesh,update,reset,begin,stats:()=>({spots:nSp,verts:NV}),
    /* where a bare head is (for the camera), man k: out x y z */ head:(k,out)=>{ out[0]=HC[k][0]; out[1]=HC[k][1]; out[2]=HC[k][2]; return out; } };
}
