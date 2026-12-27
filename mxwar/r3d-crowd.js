/* MOTOCROSS WAR 3D - THE PEOPLE IN THE STANDS (owner: stadium). Used by r3d-stadium-bowl.js and r3d-stadium-speedway.js (the people along an outdoor track are r3d-outdoor.js).
   WHO THEY ARE (package 12): sixty-four people of our own, modelled and painted by our own script (cloth folds, hair, caps, glasses, beards, skin of every shade; lit from the front above by the floodlights,
   dark below), each in eight pictures (r3d-crowd-cells.js): sitting; sitting and busy (a phone, a drink, clapping, turned to the neighbour); standing; standing and loud (arms up, a fist, filming, a flag, a sign,
   a child on the shoulders); from the front and turned. A picture stores LIGHT x MATERIAL (R = cloth A, G = cloth B, B = skin, A = cover; a mask says hair or cap, and what he holds), so every seat has its own
   clothes, skin and hair, and nobody is a twin of his neighbour. Seven in ten wear dull dark colours (black, navy, grey, brown, olive), one in ten something bright at most.
   TWO WAYS TO DRAW THEM:
   1. seatCards: the first eight rows of the lowest tier, one upright card a person, as big as he really is (nobody is stretched), turned to the lens, from the front or turned the way he looks (most follow
      the leader). 12 % of the seats are empty, the stairs are free but for a few who walk up or down, the heads at all heights. Each has his own temper: when the leader comes by, at the gate drop or when somebody falls, a part of the block
      gets up, group after group (300 ms apart), the loud ones with their arms up, a flag or a sign, and they sit down again one by one.
   2. crowdRows: everything else, one picture on the slope: for each pixel the shader follows the line of sight back over the rows in front and lays the upright people of up to six rows over one another
      (art/stand2-rows.webp: the same people in the same colours and light, a quarter of the size: 128 seats, 70.4 m; standing and sitting, from the front and from behind).
   PHONES: some film with the phone up (a small light), now and then a flash somewhere; at the flag all round. Nothing is allocated per frame. Reduce effects or reduced motion: they sit still. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {clamp,rngf,LENS} from "./r3d-util.js";
import {photo} from "./r3d-outdoor.js";
import {SHEET,CELLS,KIDS,PAL2} from "./r3d-crowd-cells.js";

export const SEATS={w:0.55,row:0.85,aisles:44,aisle:0.66};   /* a seat 0.55 m wide, a row every 0.85 m up the slope, 44 aisles of 0.66 m round the bowl */
/* (package 12: the stands are a calm dark mass, the track is what the eye goes to: the light on the people x 0.45, the top tier darker still) */
const DIM=0.45, REF=1.28, UPPER_TV=0.40, UPPER_HDR=0.75, FOGU=0.18;   /* the light on the stands. Its shape is the building's (r3d-stadium-*.js: the pools under the banks, the shade of the roof, the
   tiers); its LEVEL is set here: the mean over the lowest tier is brought to REF (the pictures' middle of 0.10 to 0.14 was measured with it). The upper tier gets UPPER of the lowest tier's light at the most
   (TV / high: to show 40 % darker in the picture: the TV's frame lifts the far deck, and its pale fog only by FOGU there; the high tiers' curve sinks it. The crowd's package: at 0.22 the TV's upper decks were black, nobody up there; at 0.40 a dim speckle of people) */
const LUC=0.2126*0.86+0.7152*0.90+0.0722, LUW=0.2126+0.7152*0.79+0.0722*0.55;   /* (the luminance of COOL and WARM below) */
/* SATC, SATR: how much of their colour the clothes keep near the lens and far off (under floodlights at night colours go dull); GF: the light falls off from the front row of a tier to its back
   (1 + GF at the front, 1 - GF at the back, the same on the mean: the back rows sit in the shade of the tier above); STAND: the groups who stand all the time */
function tierFrac(B,bi,t,upOf){ if(upOf(bi)) return t; let L=0, a=0; for(let j=0;j<B.length;j++){ if(upOf(j)) break; const p=B[j].pr, l=Math.hypot(p[2]-p[0],p[3]-p[1]); if(j<bi) a+=l; else if(j===bi) a+=l*t; L+=l; } return L>0?a/L:t; }
const gradK=f=>1+GF-2*GF*f;
/* the upper tier (40 % less light): the last band when a gap (a concourse, a cross aisle) parts it from the one before; a tier cut in two bands is one tier */
const upOfB=(B,bi)=>{ if(bi<1||bi!==B.length-1) return false; const p=B[bi-1].pr, q=B[bi].pr; return q[1]-p[3]>1.5||q[0]-p[2]>1.8; };
/* phones: KS of them filming for each part of the picture the stands fill (a near seat as likely as a far block of them); the flashes are sprites of their own (flashMesh, at the end) */
const KS=70;
function meanLight(o,pr,bi){ let s=0,n=0; for(let k=0;k<5;k++){ const t=(k+0.5)/5, L=o.LV(pr[0]+(pr[2]-pr[0])*t); for(let i=0;i<48;i++){ const c=o.light(bi,t,(i+0.5)/48,L.len); s+=c[0]*LUC+c[1]*LUW; n++; } } return s/n; }
function lightNorm(o,pr0){ const U=o.U; if(U.lnorm==null){ const m=meanLight(o,pr0,0); U.lnorm=m>1e-4?REF/m:1; U.lmean=m; } return U.lnorm; }   /* (once a stadium: the cards and the far picture alike) */
const VOMW=3.4, VOMR=6, VOMH=2.5, LEGR=0.50, HEADR=1.30, PHS=0.10, PHMIN=0.20, PHTV=0.55, PHHDR=0.45;   /* (the crowd's package: VOMW, VOMR: the tunnels the people come up through (the vomitories), in every third section of the lowest tier, so wide (m) and so many rows deep, past the cards. The far picture's people lit from above as the cards' are: LEGR on the lap and the legs, HEADR on the head and the shoulders. A phone's screen is its own light: PHS its size (m), PHMIN the least of it a far one shows, PHTV / PHHDR its light after the stand's own is taken down (they vanished with the people on the TV)) */
const KNS_TV=0.62, KNEE_TV=0.065, CAP_TV=0.115, SEATK_TV=1.25, CONTR=0.50, PIVR=0.018, NEAR=8, TVK=0.35, KG=1.60, KR=1.0, SEATK=2.0, FOGC=0.50, FOGH=0.50, HK=0.25, HL=0.0122, AL=0.009, HZ=0.68, CAP=0.115, KNEE=0.045, SATC=0.82, SATR=0.70, LEGK=0.55, HEADK=1.12, GF=0.22, STAND=0.20;   /* NEAR: the rows of cards; KG: the light on the people (cards and picture alike); KR: the far picture against the cards; SEATK: the empty seats */
const glArr=(n,L)=>"const vec3 "+n+"["+L.length+"]=vec3["+L.length+"]("+L.map(c=>"vec3("+c[0].toFixed(4)+","+c[1].toFixed(4)+","+c[2].toFixed(4)+")").join(",")+");\n";
const COOL="vec3(0.86,0.90,1.0)", WARM="vec3(1.0,0.79,0.55)";   /* the light of the stands: a cool night level and the warm pools of the banks (r3d-stadium-bowl.js lightAt) */
const HASH=`uint pcg(uint v){ uint s=v*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
float rnd(uvec2 p,uint k){ return float(pcg(p.x*1973u+p.y*9277u+k*26699u+1u))*(1.0/4294967295.0); }
vec3 rnd3(uvec2 p){ uint w=pcg(p.x*1973u+p.y*9277u+26700u); return vec3(uvec3(w,w>>10u,w>>20u)&1023u)*(1.0/1024.0); }`;   /* (three numbers from one draw: the far rows ask for every row they look at) */
/* three.js' fog, weaker on the crowd (uFogK, and a quarter less again: the far stands are a calm dark mass, not a pale wall) */
/* the high tiers draw into an HDR target and tone-map at the end (the same film as the TV's, at an exposure of 1.42, and a soft S-curve), the TV draws through the film curve
   straight: on the high tiers the people are taken down and get the air in front of them (a lift by the light of the place), so the stands show as on the TV (measured: the two curves
   on the stands of sx-2025-9; no TONE_MAPPING in the program = that chain) */
const KNEEDEF=`#ifdef TONE_MAPPING
#define KNS ${KNS_TV.toFixed(2)}
#define KNE ${KNEE_TV.toFixed(3)}
#define CAPK ${CAP_TV.toFixed(3)}
#define SEATG ${SEATK_TV.toFixed(2)}
#else
#define KNS 0.45
#define KNE ${KNEE.toFixed(3)}
#define CAPK ${CAP.toFixed(3)}
#define SEATG ${SEATK.toFixed(2)}
#endif
/* a crowd far off is a speckle: near-black bodies broken by faces and light shirts. The lens and the picture's own size blend each man with his hair and coat into one grey: from 12 m on the
   contrast between them is put back (round the middle of the people's own reflectance, so the light on the stand keeps its shape) */
vec3 speck(vec3 c,vec3 li,float fd){ float r=max(dot(c,vec3(0.2126,0.7152,0.0722)),1e-6)/max(dot(li,vec3(0.2126,0.7152,0.0722)),1e-4); return c*pow(r*(1.0/${PIVR.toFixed(4)}),${CONTR.toFixed(2)}*fd); }
/* a white shirt under the floodlights is a dull grey on a TV camera at night: the light ones are held back on a soft shoulder (their folds stay; a hard edge made paper cut-outs of them), nobody brighter than 0.45 in the picture */
vec3 hold(vec3 c){ float l=dot(c,vec3(0.2126,0.7152,0.0722)), q=CAPK-KNE; return l>KNE?c*((KNE+q*(1.0-exp((KNE-l)*(KNS/q))))/l):c; }`;   /* (the knee's slope: on the Fire TV light shirts and faces a little brighter, so the far people speckle) */
const HDR=(lit,hz)=>`#ifndef TONE_MAPPING
  gl_FragColor.rgb=(gl_FragColor.rgb*${HK.toFixed(3)}+vec3(dot(${lit},vec3(0.2126,0.7152,0.0722)))*${HL.toFixed(3)})*(1.0-${HZ.toFixed(2)}*${hz});   /* (the post chain's height haze adds the light of the air with distance and dims nothing: the stand's own light gives way to it) */
#else
  gl_FragColor.rgb=gl_FragColor.rgb*${TVK.toFixed(3)}+${lit}*${AL.toFixed(4)};   /* (the TV: its film since the lead's 133 lifts the middle tones to the double and the sky team's air lies over the upper half: the people half as light; a little of the same lit air) */
#endif`;
const PHADD=(v)=>`#ifdef TONE_MAPPING
  gl_FragColor.rgb+=${v}*${PHTV.toFixed(2)};
#else
  gl_FragColor.rgb+=${v}*${PHHDR.toFixed(2)};
#endif`;   /* (the crowd's package: a phone's light is added after the stand's own is taken down) */
const FOG_K=(k)=>`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = 0.65 - 0.65 * exp( min( fogNear - vFogDepth, 0.0 ) * 2.5 / fogFar );
	#endif
	#ifdef TONE_MAPPING
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor*uFogK*${FOGC.toFixed(2)}*${k} );
	#else
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor*uFogK*${FOGH.toFixed(2)} );   /* (the high tiers' fog is a dark blue: the far stands sink into it, but not to black) */
	#endif
#endif`;
/* how loud it is at a place: everywhere (uAll) and round up to six spots (x, z, reach, strength) */
const NOISE=`uniform vec4 uSpot[6]; uniform float uAll;
float noiseAt(vec2 p){ float e=uAll; for(int i=0;i<6;i++) e=max(e,uSpot[i].w*(1.0-smoothstep(uSpot[i].z*0.35,uSpot[i].z,distance(uSpot[i].xy,p)))); return e; }`;
const sst=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
function noiseJS(U,x,z){ let e=U.uAll.value; const S=U.uSpot.value; for(let i=0;i<6;i++){ const s=S[i]; if(s.w<=e) continue; const dx=s.x-x, dz=s.y-z, r=s.z, d2=dx*dx+dz*dz; if(d2>=r*r) continue; const d=Math.sqrt(d2), a=r*0.35, f=d<=a?1:1-sst((d-a)/(r-a)); if(s.w*f>e) e=s.w*f; } return e; }   /* (the same, for the cards' people on the CPU) */

/* where the camera looks ALONG a stand (c: how squarely it sees the rows, 1 = straight on) the cards go up to 44 m further before the far picture takes over: cards face the lens at any angle, a picture on the slope does not */
const REACH=`float reach(float c){ return 44.0*(1.0-smoothstep(0.18,0.55,c)); }`;

/* the uniforms both share, and the per-frame work: frame(dt, tw, clk (race seconds or null), lap, len, RST (the riders' states) or null, Li (the leader), done) */
export function crowdState(o){
  const spots=[]; for(let i=0;i<6;i++) spots.push(new THREE.Vector4(0,0,1,0)); const key=new Int16Array(6).fill(-1), want=new Float32Array(6), hold=new Float32Array(6);
  const U={uSpot:{value:spots},uAll:{value:0.05},uLead:{value:new THREE.Vector4(0,0,95,0)},uT:{value:0},uGain:{value:o.gain*DIM*KG},uGainC:{value:o.gainC*DIM*KG},uFogK:{value:0.55},uFar:{value:new THREE.Vector2(o.far-14,o.far)},uFlash:{value:o.flash?1:0},uBlur:LENS.blur,uPxA:{value:1/(1280*720)}};
  U.people=[];   /* the cards' people (seatCards): each block gets up and sits down by itself, frame by frame */
  let doneT=-1; const FG=o.fight||null, pD=new Float64Array(64).fill(NaN), pT=new Float32Array(64), pK=new Float32Array(64);   /* (the crowd's package: pD the last frame's distances, pT how long the people round a pass stay up, pK how loud) */   /* number 11: a fight (r3d-fight.js): { on, x, z }: the people nearest to it get up, point and film */
  /* a place that keeps following its rider until he is down again; then it fades (the people sit down one after the other) */
  const put=(k,x,z,r,w)=>{ let f=-1; for(let i=1;i<6;i++) if(key[i]===k){ f=i; break; } if(f<0) for(let i=1;i<6;i++) if(spots[i].w<0.06&&want[i]<=0){ f=i; key[i]=k; spots[i].w=0; break; } if(f<0) return; const s=spots[f]; s.x=x; s.y=z; s.z=r; want[f]=w; hold[f]=0.5; };
  U.frame=function(dt,tw,clk,lap,len,RST,Li,done){
    if(o.still){ return; }
    U.uT.value=tw%600; const h=Math.min(0.1,Math.max(0,dt||0)), L=U.uLead.value, l=RST&&Li>=0?RST[Li]:null;
    if(l&&l.visible){ L.x=l.x; L.y=l.z; L.w=Math.min(1,L.w+h*1.5); const s=spots[0]; s.x=l.x; s.y=l.z; s.z=done?60:40; want[0]=done?0.9:lap>0&&lap>=len?0.72:0.52; hold[0]=0.3; } else L.w=Math.max(0,L.w-h);
    if(FG&&FG.on) put(300,FG.x,FG.z,46,0.97);
    if(RST) for(let i=0;i<RST.length;i++){ const s=RST[i]; if(!s||!s.visible) continue; if(s.crash){ if(s.crash.t<3.5) put(100+i,s.x,s.z,30,0.8); } else if(s.air&&s.hAir>1.1&&i!==Li) put(i,s.x,s.z,27,0.42+Math.min(0.46,s.hAir*0.13)); }
    /* the crowd's package: a pass: two riders a few metres apart change places on the track: the people round it jump up for a few seconds (for the lead the whole side) */
    if(RST&&clk!=null&&clk>6.5&&!done){ const n=Math.min(64,RST.length);
      for(let i=0;i<n;i++){ const a=RST[i]; if(!a||!a.visible||a.crash||!(pD[i]===pD[i])) continue; for(let j=i+1;j<n;j++){ const b=RST[j]; if(!b||!b.visible||b.crash||!(pD[j]===pD[j])) continue;
          const d0=pD[i]-pD[j], d1=a.D-b.D; if(d0*d1<0&&Math.abs(d1)<6){ const w=d1>0?i:j, ld=w===Li; if(pT[w]<1){ pT[w]=ld?3.2:2.4; pK[w]=ld?0.86:0.64; } } } }
      for(let i=0;i<n;i++){ const a=RST[i]; pD[i]=a&&a.visible&&!a.crash?a.D:NaN; if(pT[i]>0){ pT[i]-=h; if(a&&a.visible) put(200+i,a.x,a.z,i===Li?44:30,pK[i]); } } }
    else pD.fill(NaN);
    for(let i=0;i<6;i++){ if(hold[i]>0) hold[i]-=h; else { want[i]=0; } const s=spots[i], t=want[i]; s.w+=clamp(t-s.w,-h*0.34,h*2.6); if(s.w<0.004){ s.w=0; if(t<=0) key[i]=-1; } }
    /* everywhere: a few on their feet all the time; the whole stadium for the gate drop and for the flag, more on the last lap */
    if(done){ if(doneT<0) doneT=0; doneT+=h; } else doneT=-1; if(o.flash) U.uFlash.value=done&&doneT<11?7:1;   /* (number 12: cameras flash all round the stadium at the flag) */
    const a=done?(doneT<16?0.95:0.40):clk!=null&&clk<6.5?0.94:clk!=null&&lap>0&&lap>=len?0.26:0.05; U.uAll.value+=clamp((FG&&FG.on?Math.max(a,0.62):a)-U.uAll.value,-h*0.16,h*0.9);
    for(let i=0;i<U.people.length;i++) U.people[i](h); };
  if(o.still) U.uAll.value=0.05;
  return U; }

/* ---------------- 1. one card for every person of the first eight rows ---------------- */
const pickW=(L,R,E)=>{ let s=0; for(let i=0;i<L.length;i++) s+=L[i][3]*(E?E[i]||1:1); let x=R()*s; for(let i=0;i<L.length;i++){ const w=L[i][3]*(E?E[i]||1:1); x-=w; if(x<=0&&w>0) return i; } return 0; };
/* (number 30 E: what people wore: the tops, by their index in PAL2.top, weigh differently in each age: the seventies in brown, khaki, mustard, rust and denim; the nineties loud and light, white and bright blue; today as they are) */
const ERA=[[.4,.5,.6,.8,.6,.4,2,2.5,2,1.6,1.4,1.4,1,.8,2.5,1.2,.8,3,2.5,.8],[.7,.8,.9,1.2,1,.8,1.6,.8,.7,.8,1,1.2,2.2,1.6,.8,1.6,2,1.4,1.2,1.6],null];
const eraOf=y=>y<1985?0:y<2005?1:2;
/* the table of the pictures as a texture the vertex shader reads (three texels a picture: where in the sheet, where on the card, his phone / what he holds / his head) */
let CELLTEX=null;
function cellTex(){ if(CELLTEX) return CELLTEX; const n=CELLS.length/12, D=new Float32Array(n*12); for(let c=0;c<n;c++) for(let r=0;r<3;r++) for(let k=0;k<4;k++) D[(r*n+c)*4+k]=CELLS[c*12+r*4+k];
  const t=new THREE.DataTexture(D,n,3,THREE.RGBAFormat,THREE.FloatType); t.minFilter=t.magFilter=THREE.NearestFilter; t.generateMipmaps=false; t.name="stand2-cells"; t.needsUpdate=true; return CELLTEX=t; }
/* the mask (hair or cap, what he holds): two channels, as they are */
function maskTex(file){ const t=photo(file); if(!t.userData.mask){ t.userData.mask=1; t.premultiplyAlpha=false; t.format=THREE.RGFormat; } return t; }
/* o: {year, ring, LV, segs, bands: [{pr: [d0, y0, d1, y1] (the slope), band}] (the lowest tier is used), light(band, t, ringFrac, len) -> [cool, warm], U (crowdState), hi, skip(x, z)} */
export function seatCards(o){
  const B0=o.bands||[{pr:o.pr,band:o.band||0}], BL=B0.filter(b=>(b.band|0)===0).slice(0,1); if(!BL.length) BL.push(B0[0]);
  const R=rngf(8821), nA=SEATS.aisles, segs=o.segs, ring=o.ring, E=o.year?ERA[eraOf(o.year)]:null, kid=new Uint8Array(64); for(const k of KIDS) kid[k]=1;
  const P=[], C=[], X=[], Z=[], TH=[], DL=[], SD=[], FL=[], LK=lightNorm(o,BL[0].pr), upO=bi=>upOfB(B0,bi);
  for(const bd of BL){ const pr=bd.pr, slen=Math.hypot(pr[2]-pr[0],pr[3]-pr[1]), rows=Math.max(1,Math.round(slen/SEATS.row)), nr=Math.min(rows,NEAR), bix=Math.max(0,B0.indexOf(bd)); let front=null;
  for(let r=0;r<nr;r++){ const t=(r+0.5)/rows, d=pr[0]+(pr[2]-pr[0])*t, y=pr[1]+(pr[3]-pr[1])*t, L=o.LV(d), line=[], at=fr=>{ const q=fr*segs, j=Math.min(segs-1,Math.floor(q)); return L.U[j]+(L.U[j+1]-L.U[j])*(q-j); }; let i=0;
    const gk=LK*gradK(tierFrac(B0,bix,t,upO));
    for(let a=0;a<nA;a++){ const s0=at(a/nA)+SEATS.aisle, s1=at((a+1)/nA); let prev=-1, prev2=-1, left=0, gn=0, gd=0, col=-1, gs=false;
      for(let s=s0+0.15+R()*0.12;s<s1-0.22;s+=SEATS.w*(0.95+R()*0.10)){
        if(left>0){ left--; prev=-1; line.push(-1); continue; }
        if(R()<0.072){ left=R()<0.45?1+((R()*2)|0):0; prev=-1; line.push(-1); continue; }   /* an empty seat, now and then two or three: 12 % in all */
        const q=s+(R()-0.5)*0.08; while(i<segs-1&&L.U[i+1]<q) i++; while(i>0&&L.U[i]>q) i--; const f=(q-L.U[i])/((L.U[i+1]-L.U[i])||1), rf=(i+f)/segs, p0=ring.pts[i%segs], p1=ring.pts[(i+1)%segs];
        let nx=p0.nx+(p1.nx-p0.nx)*f, nz=p0.nz+(p1.nz-p0.nz)*f; const nl=Math.hypot(nx,nz)||1; nx/=nl; nz/=nl; const dp=(R()-0.5)*0.16, x=L.X[i]+(L.X[i+1]-L.X[i])*f+nx*dp, z=L.Z[i]+(L.Z[i+1]-L.Z[i])*f+nz*dp;
        if(o.skip&&o.skip(x,z)){ prev=-1; line.push(-1); continue; }   /* (number 13: the mouth of the riders' tunnel) */
        /* who: never the same as his two neighbours or the one in front of him; a child only beside a grown-up */
        const fr=front?front[Math.min(front.length-1,line.length)]:-1; let id=0;
        for(let k=0;k<10;k++){ id=(R()*64)|0; if(id===prev||id===prev2||id===fr) continue; if(kid[id]&&(prev<0||kid[prev])) continue; break; }
        prev2=prev; prev=id; line.push(id);
        /* two to five who came together get up at the same moment (the groups 300 ms apart); one group in fourteen came in the same colour */
        if(gn>0) gn--; else { gn=1+((R()*4)|0); gd=0.3*((R()*4)|0); col=R()<0.07?[0,4,12,15,16,1,9,7][(R()*8)|0]:-1; gs=R()<STAND; }   /* (gs: this group stands all the time) */
        const top=col>=0?col:pickW(PAL2.top,R,E), bot=pickW(PAL2.bot,R), sk=pickW(PAL2.skin,R), hr=pickW(PAL2.hair,R), cp=pickW(PAL2.cap,R), a1=(R()*8)|0, a2=(R()*8)|0;
        const busy=R()<0.38?1:0, loud=R()<0.55?2:0, mf=R()<0.5?4:0, alw=gs||R()<0.03, lt=o.light(bd.band|0,t,rf,L.len), fq=Math.round((Math.atan2(-nz,-nx)+Math.PI)/(Math.PI*2)*1023);
        P.push(x,y,z,fq+R()*0.999); C.push(top+32*bot+512*sk+4096*hr,id+64*cp+1024*a1+8192*a2+65536*(busy+loud+mf),lt[0]*gk,lt[1]*gk);
        X.push(x); Z.push(z); TH.push(alw?-1:0.10+0.86*R()); DL.push(gd); SD.push(0.4+2.2*R()); FL.push(loud); } }
    front=line; } }
  /* the stairs: now and then somebody walks up or down an aisle (to his seat, for a drink, back again). One in five aisles of the first eight rows has one; each walks for 15 s in 24 */
  const N0=P.length/4, W=[], used=new Uint8Array(nA);
  for(const bd of BL){ const pr=bd.pr, slen=Math.hypot(pr[2]-pr[0],pr[3]-pr[1]), rows=Math.max(1,Math.round(slen/SEATS.row)), nr=Math.min(rows,NEAR); if(nr<4) continue;
    const ta=0.5/rows, tb=(nr-0.5)/rows, tm=(ta+tb)*0.5, La=o.LV(pr[0]+(pr[2]-pr[0])*ta), Lb=o.LV(pr[0]+(pr[2]-pr[0])*tb), Lm=o.LV(pr[0]+(pr[2]-pr[0])*tm), ya=pr[1]+(pr[3]-pr[1])*ta, yb=pr[1]+(pr[3]-pr[1])*tb;
    const on=(L,fr)=>{ const q0=fr*segs, j=Math.min(segs-1,Math.floor(q0)), q=L.U[j]+(L.U[j+1]-L.U[j])*(q0-j)+SEATS.aisle*0.5; let i=j; while(i<segs-1&&L.U[i+1]<q) i++; const f=(q-L.U[i])/((L.U[i+1]-L.U[i])||1), p0=ring.pts[i%segs], p1=ring.pts[(i+1)%segs];
      return [L.X[i]+(L.X[i+1]-L.X[i])*f, L.Z[i]+(L.Z[i+1]-L.Z[i])*f, p0.nx+(p1.nx-p0.nx)*f, p0.nz+(p1.nz-p0.nz)*f, (i+f)/segs]; };
    const gk=LK*gradK(tierFrac(B0,Math.max(0,B0.indexOf(bd)),tm,upO));
    for(let a=0;a<nA;a++){ if(R()>0.20) continue; used[a]=1; const A=on(La,a/nA), B=on(Lb,a/nA), Mm=on(Lm,a/nA); if(o.skip&&(o.skip(A[0],A[1])||o.skip(B[0],B[1]))) continue;
      const down=R()<0.5; let id=0; for(let k=0;k<10;k++){ id=(R()*64)|0; if(!kid[id]) break; }
      const fq=Math.round(((down?Math.atan2(-Mm[3],-Mm[2]):Math.atan2(Mm[3],Mm[2]))+Math.PI)/(Math.PI*2)*1023), lt=o.light(bd.band|0,tm,Mm[4],Lm.len);
      const top=pickW(PAL2.top,R,E), bot=pickW(PAL2.bot,R), sk=pickW(PAL2.skin,R), hr=pickW(PAL2.hair,R), cp=pickW(PAL2.cap,R), a1=(R()*8)|0, a2=(R()*8)|0, mf=R()<0.5?4:0;
      P.push(A[0],ya,A[1],fq+R()*0.999); C.push(top+32*bot+512*sk+4096*hr,id+64*cp+1024*a1+8192*a2+65536*mf,lt[0]*gk,lt[1]*gk);
      X.push(A[0]); Z.push(A[1]); TH.push(-1); DL.push(0); SD.push(1); FL.push(0); W.push(B[0]-A[0],yb-ya,B[1]-A[1],(down?1:-1)*(0.05+0.9*R())); } }
  /* the crowd's package: a vendor in every fourth aisle that has no walker, in a bright shirt and a pale cap, works his way up and down two rows at a time, turned half to the rows
     (the walkers' way: aW one row's step, the flag 16 in the shader; his own seed, the seated people and the walkers stay as they were) */
  const RW=rngf(8822), vTop=PAL2.top.reduce((b,c,k)=>c[0]+c[1]-2*c[2]>PAL2.top[b][0]+PAL2.top[b][1]-2*PAL2.top[b][2]?k:b,0);
  for(const bd of BL){ const pr=bd.pr, slen=Math.hypot(pr[2]-pr[0],pr[3]-pr[1]), rows=Math.max(1,Math.round(slen/SEATS.row)), nr=Math.min(rows,NEAR); if(nr<7) continue;
    const ta=0.5/rows, tb=1.5/rows, tm=3.5/rows, La=o.LV(pr[0]+(pr[2]-pr[0])*ta), Lb=o.LV(pr[0]+(pr[2]-pr[0])*tb), Lm=o.LV(pr[0]+(pr[2]-pr[0])*tm), ya=pr[1]+(pr[3]-pr[1])*ta, yb=pr[1]+(pr[3]-pr[1])*tb;
    const on=(L,fr)=>{ const q0=fr*segs, j=Math.min(segs-1,Math.floor(q0)), q=L.U[j]+(L.U[j+1]-L.U[j])*(q0-j)+SEATS.aisle*0.5; let i=j; while(i<segs-1&&L.U[i+1]<q) i++; const f=(q-L.U[i])/((L.U[i+1]-L.U[i])||1), p0=ring.pts[i%segs], p1=ring.pts[(i+1)%segs];
      return [L.X[i]+(L.X[i+1]-L.X[i])*f, L.Z[i]+(L.Z[i+1]-L.Z[i])*f, p0.nx+(p1.nx-p0.nx)*f, p0.nz+(p1.nz-p0.nz)*f, (i+f)/segs]; };
    const gk=LK*gradK(tierFrac(B0,Math.max(0,B0.indexOf(bd)),tm,upO));
    for(let a=2;a<nA;a+=4){ if(used[a]) continue; const A=on(La,a/nA), B=on(Lb,a/nA), Mm=on(Lm,a/nA); if(o.skip&&(o.skip(A[0],A[1])||o.skip(Mm[0],Mm[1]))) continue;
      let id=0; for(let k=0;k<10;k++){ id=(RW()*64)|0; if(!kid[id]) break; }
      const fq=Math.round((Math.atan2(-Mm[3],-Mm[2])+(RW()<0.5?1:-1)*0.9+Math.PI*3)%(Math.PI*2)/(Math.PI*2)*1023), lt=o.light(bd.band|0,tm,Mm[4],Lm.len);
      const bot=pickW(PAL2.bot,RW), sk=pickW(PAL2.skin,RW), hr=pickW(PAL2.hair,RW), mf=RW()<0.5?4:0;
      P.push(A[0],ya,A[1],fq+RW()*0.999); C.push(vTop+32*bot+512*sk+4096*hr,id+64*2+65536*(mf+16),lt[0]*gk,lt[1]*gk);
      X.push(A[0]); Z.push(A[1]); TH.push(-1); DL.push(0); SD.push(1); FL.push(0); W.push(B[0]-A[0],yb-ya,B[1]-A[1],0.05+0.9*RW()); } }
  const N=P.length/4, all=new THREE.Group(); all.name="mx-stand-people"; all.matrixAutoUpdate=false; if(!N) return all;
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(new Float32Array([0,0,0,1,0,0,1,1,0,0,1,0]),3)); g.setIndex([0,1,2,0,2,3]);
  g.setAttribute("aP",new THREE.InstancedBufferAttribute(new Float32Array(P),4)); o.U.flP=g.attributes.aP.array;   /* (where the flashes may go: flashMesh) */ g.setAttribute("aC",new THREE.InstancedBufferAttribute(new Float32Array(C),4));
  { const AW=new Float32Array(N*4); AW.set(W,N0*4); g.setAttribute("aW",new THREE.InstancedBufferAttribute(AW,4)); }   /* (the walkers' way up the aisle; 0 for everybody in a seat) */
  const ST=new Float32Array(N), aS=new THREE.InstancedBufferAttribute(ST,1); aS.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aS",aS); g.instanceCount=N;
  { const c=new THREE.Vector3(), b=new THREE.Box3(); for(let i=0;i<P.length;i+=4) b.expandByPoint(c.set(P[i],P[i+1]+1,P[i+2])); g.boundingSphere=b.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius+=2.5; g.boundingBox=b; }
  /* their temper, frame by frame: up when it is louder here than his own level (after his group's moment), down again a while after it is quiet; the loud ones with the arms up while it is loud */
  const Xa=Float32Array.from(X), Za=Float32Array.from(Z), THa=Float32Array.from(TH), DLa=Float32Array.from(DL), SDa=Float32Array.from(SD), LDa=Uint8Array.from(FL), TG=new Uint8Array(N), WT=new Float32Array(N);
  for(let i=0;i<N;i++) if(THa[i]<0){ TG[i]=1; ST[i]=1; }
  o.U.people.push(h=>{ let ch=false; for(let i=0;i<N;i++){ const e=noiseJS(o.U,Xa[i],Za[i]), w=e>THa[i]?1:0; if(w!==TG[i]){ TG[i]=w; WT[i]=w?DLa[i]:SDa[i]; }
      let v=ST[i]; if(v>=1.5) v-=2; if(WT[i]>0) WT[i]-=h; else if(v!==w) v=w>v?Math.min(1,v+h*2.6):Math.max(0,v-h*1.4);
      const nv=v+(LDa[i]&&v>0.5&&e>Math.max(THa[i],0.25)+0.06?2:0); if(nv!==ST[i]){ ST[i]=nv; ch=true; } }
    if(ch) aS.needsUpdate=true; });
  const hi=!!o.hi, U=Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog),{uMap:{value:photo(hi?SHEET.md:SHEET.lo)},uMask:{value:maskTex(hi?SHEET.maskMd:SHEET.maskLo)},uCells:{value:cellTex()},uMs:{value:0},uK:{value:1/SHEET.k},
    uPh:{value:o.U.uFlash.value>0?1:0},uGainC:o.U.uGainC,uFogK:o.U.uFogK,uLead:o.U.uLead,uT:o.U.uT,uFar:o.U.uFar,uFlash:o.U.uFlash,uBlur:LENS.blur,uPxA:o.U.uPxA});
  const A8=L=>{ const out=[]; for(const t of L) for(const e of t) out.push(e); return out; };
  const m=new THREE.ShaderMaterial({uniforms:U,fog:true,side:THREE.DoubleSide,alphaToCoverage:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.ZeroFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,   /* (the alpha only sets the coverage: smooth edges on the Fire TV's multisampled canvas) */
    vertexShader:`attribute vec4 aP; attribute vec4 aC; attribute float aS; attribute vec4 aW; uniform highp sampler2D uCells; uniform vec4 uLead; uniform float uT; uniform vec2 uFar; uniform float uGainC; uniform float uK; uniform float uFlash; uniform float uPh;
varying vec2 vUv; varying vec2 vQ; flat varying vec3 cT; flat varying vec3 cB; flat varying vec3 cS; flat varying vec3 cH; flat varying vec3 cC; flat varying vec3 cA1; flat varying vec3 cA2; flat varying vec4 vL; flat varying float vA; flat varying vec3 vLit; flat varying float vHz; flat varying float vFd; flat varying uint vId;
#include <common>
#include <fog_pars_vertex>
${REACH}
${glArr("TOP",PAL2.top)}${glArr("BOT",PAL2.bot)}${glArr("SKN",PAL2.skin)}${glArr("HAI",PAL2.hair)}${glArr("CAP",PAL2.cap)}${glArr("AL1",A8(PAL2.alt1))}${glArr("AL2",A8(PAL2.alt2))}
void main(){ float fw=floor(aP.w), r=aP.w-fw, fa=fw*(6.2831853/1023.0)-3.1415927, r1=fract(r*7.31), r2=fract(r*5.37+0.17), r3=fract(r*13.7+0.41), r4=fract(r*29.3+0.07), r5=fract(r*41.7+0.23), r6=fract(r*3.71+0.59);
  int k1=int(aC.x+0.5), k2=int(aC.y+0.5), pid=k2&63, fl=k2>>16;
  vec2 n=cameraPosition.xz-aP.xz; float d=max(length(n),0.01); n/=d; vec2 rt=vec2(n.y,-n.x);
  /* where he looks: at the floor in front of him, most of them after the leader, everybody a little differently */
  vec2 l0=vec2(cos(fa),sin(fa)), tl=uLead.xy-aP.xz; tl/=max(length(tl),0.01); float fo=uLead.w*step(0.14,r2)*smoothstep(-0.3,0.15,dot(tl,l0))*(aW.w!=0.0?0.0:1.0);
  vec2 lk=normalize(l0+(tl-l0)*fo*(0.35+0.5*r1)+vec2(1e-4)); float ja=(r3-0.5)*0.6, cj=cos(ja), sj=sin(ja); lk=vec2(lk.x*cj-lk.y*sj,lk.x*sj+lk.y*cj);
  float ca=dot(lk,n), sa=dot(lk,rt), an=atan(abs(sa),ca);
  /* up or not (the CPU keeps his temper: aS 0 sitting .. 1 up, +2 loud) */
  float sv=aS, ld=step(1.5,sv); sv-=2.0*ld; bool up=sv>0.5;
  int pose=up?(ld>0.5?3:2):((fl&1)!=0?1:0), view=an>0.37?1:0; bool mir=view==1?sa>0.0:(fl&4)!=0;
  int cell=pid*8+pose*2+view; vec4 T0=texelFetch(uCells,ivec2(cell,0),0), T1=texelFetch(uCells,ivec2(cell,1),0), T2=texelFetch(uCells,ivec2(cell,2),0);
  if(abs(T2.z-3.0)<0.5) mir=false;   /* (a sign is never read backwards) */
  float sx=mir?-1.0:1.0, lx=T1.x+position.x*T1.z, ly=T1.y+position.y*T1.w;
  /* getting up and sitting down: the sitting picture lifts a little before the change, the standing one comes up from a little lower; the loud ones sway and bounce */
  float lift=up?-(1.0-smoothstep(0.5,0.9,sv))*0.20:smoothstep(0.15,0.5,sv)*0.07, lo3=float(pose==3), sway=lo3*sin(uT*(1.3+r2*1.2)+r3*40.0)*0.035*ly/1.8, bob=lo3*abs(sin(uT*(3.6+r2*1.6)+r1*30.0))*0.025;
  float fe=mix(uFar.x+4.0,uFar.y,fract(r*17.9+0.31))+reach(abs(dot(l0,n))), far=(1.0-smoothstep(fe-1.2,fe,d))*step(0.8,d);   /* (at the end of their reach they leave one by one, each whole) */
  float scl=0.95+0.10*r6, dy=up?0.0:(r5-0.75)*0.08;   /* (each a little taller or smaller, as he is, never stretched; sitting, some slump) */
  /* a walker on the stairs: 15 s up or down the aisle, then 9 s away; a step and a half a second */
  float wf=1.0; vec3 wo=vec3(0.0); if(aW.w!=0.0&&(fl&16)!=0){ float ph=fract(abs(aW.w)*7.13), k8=fract(uT/150.0+ph)*8.0, st=floor(k8)+smoothstep(0.85,1.0,fract(k8)); wo=aW.xyz*(1.5*(st<=4.0?st:8.0-st)); wo.y+=step(0.85,fract(k8))*abs(sin(uT*4.7+ph*30.0))*0.03; }   /* (the crowd's package: a vendor, two rows at a time, up to six and down again in 150 s) */
  else if(aW.w!=0.0){ float ph=fract(abs(aW.w)*7.13), f=fract(uT/24.0+ph), wk=f/0.62; wf=wk<1.0?smoothstep(0.0,0.05,wk)*(1.0-smoothstep(0.95,1.0,wk)):0.0; wo=aW.xyz*(aW.w>0.0?1.0-wk:wk); wo.y+=abs(sin(uT*4.7+ph*30.0))*0.03; }
  vec3 p=aP.xyz+wo+vec3(rt.x,0.0,rt.y)*((lx*scl+sway)*sx*far)+vec3(0.0,(ly*scl+lift+bob+dy)*far,0.0)+vec3(n.x,0.0,n.y)*(0.015+0.05*r4);
  vec4 mvPosition=viewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mvPosition; if(far<0.02||wf<0.01) gl_Position=vec4(0.0,0.0,-2.0,1.0);
  vUv=vec2(T0.x+position.x*T0.z,T0.y+(1.0-position.y)*T0.w); vQ=vec2(lx,ly);
  /* his colours in the stand's light (the cool level, the warm pools); seen from behind, the light is on his other side */
  vLit=(aC.z*${COOL}+aC.w*${WARM})*uGainC;
  vec3 lt=(aC.z*${COOL}+aC.w*${WARM})*(uGainC*uK)*(0.86+0.28*r4)*(1.0-0.5*smoothstep(1.75,2.2,an)); int at=int(T2.z+0.5);
  cT=TOP[k1&31]*lt; cB=BOT[(k1>>5)&15]*lt; cS=SKN[(k1>>9)&7]*lt*(0.9+0.2*r3); cH=HAI[(k1>>12)&7]*lt; if(aW.w<0.0) cS=mix(cS,cH,0.7);   /* (going up: we see the back of his head) */ cC=CAP[(k2>>6)&15]*lt; cA1=AL1[at*8+((k2>>10)&7)]*lt; cA2=AL2[at*8+((k2>>13)&7)]*lt;
  /* his phone: a small light where he holds it up to film (dim, each its own); now and then somebody takes a picture: the flash in front of his face, or from the phone he films with */
  bool hp=T2.x!=0.0||T2.y!=0.0; vL=vec4(hp?vec2(T2.x*sx,T2.y):vec2((r4-0.5)*0.22*sx,T2.w-0.08),hp?uPh*(0.16+0.40*r1*r1):0.0,T2.w); vId=uint(gl_InstanceID);   /* (w: the height of his head) */
  vA=mix(1.05,mix(0.5,0.30,smoothstep(12.0,60.0,d)),wf); vHz=smoothstep(25.0,110.0,d); vFd=smoothstep(12.0,45.0,d);   /* (a walker comes and goes as if from behind the people) */
  #include <fog_vertex>
}`,
    fragmentShader:`uniform sampler2D uMap; uniform sampler2D uMask; uniform float uBlur; uniform float uMs; uniform float uFogK; uniform float uT; uniform float uFlash; uniform float uPxA; varying vec2 vUv; varying vec2 vQ; flat varying vec3 cT; flat varying vec3 cB; flat varying vec3 cS; flat varying vec3 cH; flat varying vec3 cC; flat varying vec3 cA1; flat varying vec3 cA2; flat varying vec4 vL; flat varying float vA; flat varying vec3 vLit; flat varying float vHz; flat varying float vFd; flat varying uint vId;
#include <common>
#include <fog_pars_fragment>
${HASH}
${KNEEDEF}
void main(){ vec4 t=texture2D(uMap,vUv,uBlur*0.8); vec2 mk=texture2D(uMask,vUv,uBlur*0.8).rg; float a=t.a, mq=max(length(fwidth(vQ)),1e-4), dl=length(vQ-vL.xy);
  /* the phone's screen: as big as it is, never under a pixel and a third, and as much dimmer as it is smaller than that (far off a faint point, not a white one) */
  float g=0.0, pk=0.0; if(vL.z>0.0){ g=1.0-smoothstep(0.3,1.0,dl/max(0.018,1.3*mq)); pk=clamp(pow(${(PHS*0.6).toFixed(3)}/(1.3*mq),2.0),${PHMIN.toFixed(2)},1.0); }
  float gg=g;
  if(uMs>0.5){ a=clamp((a-vA)/max(fwidth(a),0.002)+0.5,0.0,1.0); if(a<0.03&&gg<0.02) discard; } else { if(a<vA&&gg<0.05) discard; a=1.0; }
  vec3 cA=mix(mix(cT,cH,mk.r),cA1,mk.g), cBb=mix(mix(cB,cC,mk.r),cA2,mk.g), c=(t.r*cA+t.g*cBb+t.b*cS)/max(t.a,0.02);
  c=mix(vec3(dot(c,vec3(0.2126,0.7152,0.0722))),c,${SATC.toFixed(2)});   /* (colours go dull at night) */
  c*=mix(${LEGK.toFixed(2)},${HEADK.toFixed(2)},smoothstep(0.15,max(vL.w,0.6)*0.92,vQ.y));   /* (the floodlights are high over the floor: head and shoulders in their light, the lap and the legs in the shade of the row in front) */
  { float ty=dFdy(t.a); c*=1.0+0.5*clamp(-ty*2.2,0.0,1.0); }   /* (the light from high over the floor catches the tops of heads and shoulders: a thin edge) */
  c=speck(c,vLit,vFd);
  c=hold(c);   /* (the phones are not held back) */
  vec3 ph=vec3(0.80,0.90,1.0)*(vL.z*pk*g); a=max(a,clamp(g*pk*2.0,0.0,1.0));   /* (the crowd's package: the phone's screen is added after the picture's own light is set: PHADD) */
  gl_FragColor=vec4(c,a);
${HDR("vLit","vHz")}
  ${PHADD("ph")}
#include <tonemapping_fragment>
#include <colorspace_fragment>
${FOG_K("1.0")}
}`});
  const me=new THREE.Mesh(g,m); me.name="mx-stand-people"; me.matrixAutoUpdate=false; me.renderOrder=1; me.onBeforeRender=r=>{ U.uMs.value=r.getRenderTarget()===null?msOf(r):0; pxA(r,U.uPxA); }; me.userData={people:N}; all.add(me); return all; }
const MSC=new WeakMap();   /* is the canvas itself multisampled (the Fire TV's is) */
const PXV=new THREE.Vector2();
function pxA(r,u){ const t=r.getRenderTarget(); let n; if(t) n=t.width*t.height; else { r.getDrawingBufferSize(PXV); n=PXV.x*PXV.y; } if(n>0) u.value=1/n; }   /* (the share of the picture one pixel is: what it draws into now) */
function msOf(r){ let v=MSC.get(r); if(v===undefined){ v=0; try{ const a=r.getContext().getContextAttributes(); v=a&&a.antialias&&r.getContext().getParameter(0x80A9)>1?1:0; }catch(e){} MSC.set(r,v); } return v; }

/* ---------------- 2. the rows as one picture on the slope ---------------- */
/* o: {ring, LV, segs, bands: [{pr, sub, cards: true = the first rows of this (lowest) tier are cards near the lens}], light, U} -> one mesh */
export function crowdRows(o){
  const P=[], RX=[], LN=[], RW=[], N=[], C=[], I=[], segs=o.segs, nA=SEATS.aisles;
  const upOf=bi=>upOfB(o.bands,bi);
  const LK=lightNorm(o,o.bands[0].pr), uUp=new THREE.Vector2(1,1);
  o.bands.forEach((b,bi)=>{ if(!upOf(bi)) return; const rel=meanLight(o,b.pr,bi)/Math.max(1e-4,o.U.lmean); uUp.set(Math.min(1,UPPER_TV/Math.max(rel,1e-3)),Math.min(1,UPPER_HDR/Math.max(rel,1e-3))); });
  o.bands.forEach((b,bi)=>{ const pr=b.pr, slen=Math.hypot(pr[2]-pr[0],pr[3]-pr[1]), rows=Math.max(1,Math.round(slen/SEATS.row)), da=(pr[2]-pr[0])/rows, db=(pr[3]-pr[1])/rows, base=P.length/3, upF=upOf(bi)?2:0;
    /* the seats along a row are counted in real metres: the running length at the first row, how much longer it is a row further up (the corners fan out, the straights do not), and the metres a full turn
       would have HERE. (With the row's average the people were half as wide on the straights, three times as wide in the corners, and leaned when seen along the stand.) */
    const A=o.LV(pr[0]), B=o.LV(pr[2]), met=(Q,i)=>{ const j=i%segs, u=j?Q.U[j]-Q.U[j-1]:Q.U[segs]-Q.U[segs-1], v=Q.U[j+1]-Q.U[j]; return (u+v)*0.5*segs; };
    for(let s=0;s<=b.sub;s++){ const t=s/b.sub, L=o.LV(pr[0]+(pr[2]-pr[0])*t), y=pr[1]+(pr[3]-pr[1])*t, gk=LK*gradK(tierFrac(o.bands,bi,t,upOf));
      for(let i=0;i<=segs;i++){ const p=o.ring.pts[i%segs], c=o.light(bi,t,i/segs,L.len); P.push(L.X[i],y,L.Z[i]); RX.push(i/segs); LN.push(A.U[i],(B.U[i]-A.U[i])/rows,met(A,i),(met(B,i)-met(A,i))/rows); RW.push(t*rows,bi,rows,(b.cards&&bi===0?1:0)+upF); N.push(p.nx,p.nz,da,db); C.push(c[0]*gk,c[1]*gk); } }
    for(let s=0;s<b.sub;s++) for(let i=0;i<segs;i++){ const a=base+s*(segs+1)+i, e=a+segs+1; I.push(a,a+1,e,a+1,e+1,e); } });
  const g=new THREE.BufferGeometry(), at=(k,A,n)=>g.setAttribute(k,new THREE.Float32BufferAttribute(A,n)); at("position",P,3); at("aRing",RX,1); at("aLen",LN,4); at("aRow",RW,4); at("aOut",N,4); at("aLt",C,2); g.setIndex(I);
  const U=Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog),{map:{value:photo(SHEET.rows)},uGainC:o.U.uGainC,uK:{value:1/SHEET.k},uFogK:o.U.uFogK,uSpot:o.U.uSpot,uAll:o.U.uAll,uT:o.U.uT,uFar:o.U.uFar,uFlash:o.U.uFlash,uBlur:LENS.blur,uUp:{value:uUp},uPxA:o.U.uPxA}); U.map.value.wrapS=THREE.RepeatWrapping;
  const m=new THREE.ShaderMaterial({uniforms:U,fog:true,side:THREE.DoubleSide,
    vertexShader:`attribute float aRing; attribute vec4 aLen; attribute vec4 aRow; attribute vec4 aOut; attribute vec2 aLt; varying vec3 vP; varying float vRing; varying vec4 vLen; varying vec4 vRow; varying vec4 vOut; varying vec2 vLt; varying float vEx;
#include <common>
#include <fog_pars_vertex>
${NOISE}
void main(){ vP=position; vRing=aRing; vLen=aLen; vRow=aRow; vOut=aOut; vLt=aLt; vEx=noiseAt(position.xz); vec4 mvPosition=viewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader:`uniform sampler2D map; uniform vec2 uUp; uniform float uPxA; uniform float uBlur; uniform float uGainC; uniform float uK; uniform float uFogK; uniform float uT; uniform vec2 uFar; uniform float uFlash; varying vec3 vP; varying float vRing; varying vec4 vLen; varying vec4 vRow; varying vec4 vOut; varying vec2 vLt; varying float vEx;
#include <common>
#include <fog_pars_fragment>
${HASH}
${KNEEDEF}
${REACH}
void main(){
  vec3 E=vP-cameraPosition; float D=length(E), mpp=min(length(dFdx(vP)),length(dFdy(vP))), band=floor(vRow.y+0.5), rows=floor(vRow.z+0.5), vf=vRow.x; vec2 n=normalize(vOut.xy);
  float go=dot(E.xz,n), gt=dot(E.xz,vec2(-n.y,n.x)), dir=go<0.0?-1.0:1.0, ag=max(abs(go),0.12*D), a=vOut.z, b=vOut.w;
  float kap=max(abs(dir*E.y/ag*a-b),0.05), px=1.0/max(mpp,1e-4);   /* kap: how much higher the line of sight passes over each row further in front (m) */
  /* the step itself: dark seats and concrete, an aisle's steps */
  float L=vLen.z+vLen.w*vf, x0=vRing, sc=fract(x0*${nA}.0), aw=${(SEATS.aisle*nA).toFixed(2)}/L, fr=fract(vf); vec3 base=vec3(0.012,0.013,0.020)+vec3(0.010,0.012,0.022)*smoothstep(0.25,0.6,fr)*smoothstep(4.0,20.0,px); base*=SEATG;   /* (an empty seat shows #1a1c22 to #23262e in the picture) */
  if(sc<aw){ float s2=fract(vf*2.0), e=smoothstep(8.0,40.0,px); base=vec3(0.050,0.049,0.056)*mix(1.0,0.65+0.9*step(0.80,s2),e); }
  /* the crowd's package: the mouth of a tunnel up from the concourse: black inside, a pale rail along both walls and the lid's edge over it */
  float vr0=max(${NEAR}.0,floor(rows*0.35+0.5)), vr1=vr0+${VOMR}.0; bool vok=band<0.5&&rows>15.5;
  if(vok&&vf>=vr0&&vf<vr1+0.35){ float sk3=mod(floor(x0*${nA}.0),3.0), dv=abs(sc-0.5-0.5*aw)*L/${nA}.0; if(sk3>0.5&&sk3<1.5&&dv<${(VOMW/2).toFixed(2)}){ base=vf>=vr1?vec3(0.045,0.045,0.050):dv>${(VOMW/2-0.16).toFixed(2)}?vec3(0.040,0.040,0.046):vec3(0.0012,0.0012,0.0016)*(0.6+0.4*smoothstep(vr1,vr0,vf)); } }
  vec4 acc=vec4(0.0); float ln=max(length(E.xz),0.01), rc=reach(abs(go)/ln), bk=dir<0.0?1.0:0.0, cd=vRow.w>0.5&&vRow.w<1.5?smoothstep(uFar.x+rc,mix(uFar.x,uFar.y,0.6)+rc,D):1.0;   /* (the first rows of the lowest tier: near the lens those people are cards) */
  {
    /* sq: seen from the side a row's picture is as narrow as the row looks, but people are not: every group of ten seats shows fewer of them, each as wide as he is (they were thin strokes in the corners of the bowl) */
    float sq=clamp(ag/(0.85*ln),0.28,1.0), r0=dir>0.0?floor(vf-0.5):ceil(vf-0.5), d0=abs(vf-(r0+0.5)), lod=max(0.0,log2(max(mpp*29.1,1e-4))+0.25*log2(max(sq*ln/ag,1.0))-1.15)+uBlur, i0=floor(2.15/kap-d0);
    /* from below the line of sight clears ten or more rows: it starts at the first row whose HEADS reach it (sitting 1.36 m, on their feet 1.95 m), not at the knees of the nearest five; and never in front of the first row */
    if(i0>5.0) i0=max(5.0,floor(mix(1.36,1.95,smoothstep(0.12,0.55,vEx))/kap-d0)); int m0=int(clamp(min(i0,dir>0.0?r0:rows-1.0-r0),-1.0,48.0)), m1=max(0,m0-5);
    for(int i=m0;i>=m1;i--){ float q=d0+float(i), h=q*kap, r=r0-dir*float(i); if(r<-0.5||r>rows-0.5) continue;
      float ck=r<${NEAR}.0-0.5?cd:1.0; if(ck<0.004) continue;
      float sh=gt/ag*q*a, Lr=vLen.z+vLen.w*(r+0.5), x=fract(x0-sh/Lr), xs=x*${nA}.0, sec=floor(xs), ar=xs-sec, w2=${(SEATS.aisle*nA).toFixed(2)}/Lr; if(ar<w2) continue;
      if(vok&&r>=vr0-1.0&&r<vr1){ float sk3=mod(sec,3.0), dv=abs(ar-0.5-0.5*w2)*Lr/${nA}.0; if(sk3>0.5&&sk3<1.5&&dv<${(VOMW/2).toFixed(2)}){ float vh=${VOMH.toFixed(2)}*smoothstep(vr0-1.0,vr0+1.0,r); if(h<vh){ acc+=(1.0-acc.a)*vec4(dv>${(VOMW/2-0.22).toFixed(2)}||h>vh-0.32?vec3(0.15,0.15,0.16):vec3(0.003,0.003,0.004),1.0); break; } continue; } }   /* (nobody sits over a tunnel's mouth, nor in the row in front of it, the landing: from the floor it is a dark doorway VOMH tall over the landing, its walls pale) */
      float s=vLen.x+vLen.y*(r+0.5)-sh; uvec2 key=uvec2(uint(sec)+64u*uint(band),uint(r)); vec3 o=rnd3(key);
      float mg=(floor(s/5.87+o.z*7.0)+0.5-o.z*7.0)*5.87; s=mg+(s-mg)*sq;
      uvec2 gq=uvec2(key.x*37u+uint(s/1.7+256.0),key.y); float us=(o.y>0.5?-s:s)/70.4+floor(o.x*128.0)/128.0+(o.z-0.5)*0.006, up=max(vEx>0.10?step(0.10+0.86*rnd(gq,4u),vEx):0.0,step(rnd(gq,9u),${STAND.toFixed(2)}));   /* (they get up in twos and threes; a fifth of them stand all the time) */
      float v=h/2.2; if(v>0.995) continue; vec4 t=textureLod(map,vec2(us,(up>0.5?0.25:0.5)+bk*0.5-v*0.25),lod)*ck; if(t.a<0.004) continue;
      vec3 c=min(t.rgb/t.a,vec3(1.0)); c=c*(c*(c*0.305306011+0.682171111)+0.012522878); c*=0.78+0.44*rnd(uvec2(key.x*131u+uint(s/0.55+4096.0),key.y),7u); c=mix(vec3(dot(c,vec3(0.2126,0.7152,0.0722))),c,${SATR.toFixed(2)});
      { float hv=up>0.5?0.76:0.55; c*=mix(${LEGR.toFixed(2)},${HEADR.toFixed(2)},smoothstep(hv-0.30,hv-0.07,v)); }   /* (the crowd's package: each one his own light, not a row's: the floodlights are high, so head and shoulders are lit and the lap is in the shade of the row in front, as on the cards: a person, not a grey cloth) */
      acc+=(1.0-acc.a)*vec4(c*t.a,t.a); if(acc.a>0.92) break; }   /* (covered enough: a tenth fewer looks than with 0.97, under half a level of 255 apart) */
  }
  #ifdef TONE_MAPPING
  float upk=vRow.w>1.5?uUp.x:1.0, upf=vRow.w>1.5?${FOGU.toFixed(2)}:1.0;
  #else
  float upk=vRow.w>1.5?uUp.y:1.0, upf=1.0;
  #endif
  #ifdef TONE_MAPPING
  vec3 sk=vec3(1.12,1.02,0.80);   /* (the air over the stands brings a blue of its own: the empty seats give theirs up, so that they end a colourless near-black) */
  #else
  vec3 sk=mix(vec3(1.10,1.02,0.86),vec3(1.70,1.30,0.30),smoothstep(15.0,90.0,D))*(1.0-0.6*smoothstep(25.0,110.0,D));   /* (the high tiers' height haze brings its own blue, more the further off: the seats give theirs up, and are warmer under it, so that seat and haze together are the dull grey they are) */
  #endif
  vec3 lit=(vLt.x*${COOL}+vLt.y*${WARM})*(uGainC*upk), col=speck(acc.rgb*(uK*${KR.toFixed(3)}/max(acc.a,0.05))*lit,lit,smoothstep(12.0,45.0,D))*acc.a+(1.0-acc.a)*base*sk*inversesqrt(upk)*mix(vec3(dot(lit,vec3(0.2126,0.7152,0.0722))),lit,0.25);   /* (the empty seats up there only half as much darker: they keep #1a1c22 to #23262e) */ col=hold(col);
  vec3 ph=vec3(0.0);
  if(uFlash>0.5){   /* the phones: a round point at the head of the row the line of sight meets there (flat on the slope they were white dashes); a few film (a small steady light), now and then a flash */
    float fr0=dir>0.0?floor(vf-0.5):ceil(vf-0.5), fd=abs(vf-(fr0+0.5)), fi=max(0.0,floor(1.25/kap-fd+0.5)), fw=fr0-dir*fi, fs=vLen.x+vLen.y*(fw+0.5)-gt/ag*(fd+fi)*a, g=px<14.0?1.65:0.55, fk=fw<${NEAR}.0-0.5?cd:1.0;
    if(fw>-0.5&&fw<rows-0.5&&fk>0.5){ uvec2 u2=uvec2(uint(fs/g+64.0),uint(fw+0.5)+64u*uint(band+1.0)); uint tp=uint(floor(uT*0.07+rnd(u2,5u)*9.0));
      float cpx=g*0.85/(mpp*mpp), dq=length(vec2((fract(fs/g)-0.5)*g,(fd+fi)*kap-1.25))/max(mpp,1e-4);   /* (cpx: the pixels of this place; dq: how far from the phone, in pixels) */
      if(rnd(u2,tp+57u)<min(0.25,${KS.toFixed(1)}*(0.7+1.6*vEx)*cpx*uPxA)) ph=vec3(0.62,0.72,0.88)*((0.30+0.70*rnd(u2,tp+91u))*clamp(pow(${PHS.toFixed(3)}/(1.1*mpp),2.0),${PHMIN.toFixed(2)},1.0)*exp(-dq*dq*0.7)); } }   /* (more of them film when it is loud there) */
  gl_FragColor=vec4(col,1.0);
${HDR("lit","smoothstep(25.0,110.0,D)")}
  ${PHADD("ph")}
#include <tonemapping_fragment>
#include <colorspace_fragment>
${FOG_K("upf")}
}`});
  const me=new THREE.Mesh(g,m); me.name="mx-stand-rows"; me.frustumCulled=false; me.matrixAutoUpdate=false; me.renderOrder=2; me.onBeforeRender=r=>pxA(r,U.uPxA); me.add(flashMesh(o.U,me)); return me; }   /* (after everything solid, the cards too: the dearest points of the picture, so none is drawn that the track, a rider or a board covers) */

/* ---------------- 3. the flashes: somebody takes a picture ----------------
   A white-hot point and a soft glow round it (the glow is the lens's, so it is as big in the picture near or far: 20 pixels of a 1080-line
   picture), for two frames. NFL of them take turns round the bowl, each one put where the picture sees people (a point of the rows' own
   triangles or a seat of the cards, a phone's height over it): two or three in every picture, near or far; at the flag all round. They take
   the race clock (uT), so a still picture is the same picture every time. One draw of 96 triangles; nothing allocated per frame. */
const NFL=48, FLR=20.0, FLON=0.36;
const hs=(a,b)=>{ let h=Math.imul((a|0)^0x9e3779b9,0x85ebca6b)^Math.imul((b|0)+0x632be5ab,0xc2b2ae35); h^=h>>>16; h=Math.imul(h,0x7feb352d); h^=h>>>15; h=Math.imul(h,0x846ca68b); h^=h>>>16; return (h>>>0)/4294967296; };
function flashPool(g,cards){
  const R=rngf(5150), p=g.attributes.position.array, ix=g.index?g.index.array:null, nt=ix?(ix.length/3)|0:(p.length/9)|0, cum=new Float64Array(nt), vt=(t,k)=>(ix?ix[t*3+k]:t*3+k)*3; let A=0;
  for(let t=0;t<nt;t++){ const a=vt(t,0), b=vt(t,1), c=vt(t,2), ux=p[b]-p[a], uy=p[b+1]-p[a+1], uz=p[b+2]-p[a+2], vx=p[c]-p[a], vy=p[c+1]-p[a+1], vz=p[c+2]-p[a+2]; A+=0.5*Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx); cum[t]=A; }
  const nr=A>0?4096:0, nc=cards?Math.min(1024,(cards.length/4)|0):0, out=new Float32Array((nr+nc)*3);
  const RW=g.attributes.aRow, RG=g.attributes.aRing;   /* (only where people sit: not the top row's edge, not an aisle) */
  for(let k=0;k<nr;k++){ let a=0, b=0, c=0, r1=0, r2=0;
    for(let tr=0;tr<6;tr++){ const x=R()*A; let lo=0, hi=nt-1; while(lo<hi){ const md=(lo+hi)>>1; if(cum[md]<x) lo=md+1; else hi=md; }
      a=vt(lo,0); b=vt(lo,1); c=vt(lo,2); r1=R(); r2=R(); if(r1+r2>1){ r1=1-r1; r2=1-r2; } if(!RW||!RG) break;
      const ia=a/3, ib=b/3, ic=c/3, rc=RW.getX(ia)+(RW.getX(ib)-RW.getX(ia))*r1+(RW.getX(ic)-RW.getX(ia))*r2, rg=RG.getX(ia)+(RG.getX(ib)-RG.getX(ia))*r1+(RG.getX(ic)-RG.getX(ia))*r2, sa=(rg*SEATS.aisles)%1;
      if(rc>0.15&&rc<RW.getZ(ia)-0.9&&sa>0.05&&sa<0.97) break; }
    for(let d=0;d<3;d++) out[k*3+d]=p[a+d]+(p[b+d]-p[a+d])*r1+(p[c+d]-p[a+d])*r2; out[k*3+1]+=1.0+0.4*R(); }
  for(let k=0;k<nc;k++){ const q=Math.min((cards.length/4|0)-1,Math.floor((k+R())*(cards.length/4)/nc))*4; out[(nr+k)*3]=cards[q]; out[(nr+k)*3+1]=cards[q+1]+1.05+0.35*R(); out[(nr+k)*3+2]=cards[q+2]; }
  return {p:out,n:nr+nc}; }
function flashMesh(U,rows){
  const n=NFL, aC=new Float32Array(n*8), aI=new Float32Array(n*4), I=[];
  for(let i=0;i<n;i++){ aC.set([-1,-1,1,-1,1,1,-1,1],i*8); aI.fill(i,i*4,i*4+4); I.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3); }
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(new Float32Array(n*12),3)); g.setAttribute("aC",new THREE.BufferAttribute(aC,2)); g.setAttribute("aI",new THREE.BufferAttribute(aI,1)); g.setIndex(I);
  const FP=[]; for(let i=0;i<n;i++) FP.push(new THREE.Vector4(0,0,0,-1e6));
  const m=new THREE.ShaderMaterial({uniforms:{uFP:{value:FP},uT:U.uT,uFlash:U.uFlash,uAsp:{value:9/16}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`attribute vec2 aC; attribute float aI; uniform vec4 uFP[${n}]; uniform float uT; uniform float uFlash; uniform float uAsp; varying vec2 vC; varying float vE;
void main(){ vec4 f=uFP[int(aI+0.5)]; float age=uT-f.w; vE=uFlash>0.5&&age>=0.0&&age<0.3?exp(-age*14.0):0.0;
  vec4 mv=viewMatrix*modelMatrix*vec4(f.xyz,1.0); mv.xyz*=max(0.0,1.0-0.35/max(length(mv.xyz),0.5));   /* (a little nearer: in front of the one who holds it) */
  float rz=fract(sin(dot(f.xyz,vec3(12.99,78.23,37.72)))*43758.55), sz=0.65+0.75*rz; vE*=0.75+0.45*fract(rz*7.31);   /* (each its own size and strength: a near one, a far one, one half hidden) */
  vec4 c=projectionMatrix*mv; c.xy+=aC*vec2(uAsp,1.0)*(sz*${(2*FLR/1080).toFixed(5)}*c.w); vC=aC*${FLR.toFixed(1)}; gl_Position=vE>0.01?c:vec4(0.0,0.0,2.0,1.0); }`,
    fragmentShader:`varying vec2 vC; varying float vE;
void main(){ float u=length(vC), wide=exp(-u*u*0.008);
#ifndef TONE_MAPPING
  vec3 c=vec3(1.0,0.97,0.92)*(exp(-u*u*0.12)*2.2+exp(-u*0.18)*0.22+wide*0.03)*vE;   /* (high: light; the picture's own film makes it white. Softer than on the Fire TV: a harder point the chain's sharpening rims with black) */
#else
  vec3 c=vec3(1.0,0.97,0.92)*(exp(-u*u*0.25)*1.3+exp(-u*0.22)*0.45+wide*0.10)*vE;   /* (the Fire TV: straight onto the finished picture) */
#endif
  gl_FragColor=vec4(c,1.0); }`});
  const me=new THREE.Mesh(g,m); me.name="mx-stand-flashes"; me.frustumCulled=false; me.matrixAutoUpdate=false; me.renderOrder=6;
  let pool=null; const K=new Float64Array(n).fill(NaN), M=new THREE.Matrix4(), CP=new Float64Array(6);
  me.onBeforeRender=(r,sc,cam)=>{
    const t=U.uT.value, on=U.uFlash.value, tg=r.getRenderTarget(); if(tg) m.uniforms.uAsp.value=tg.height/Math.max(1,tg.width); else { r.getDrawingBufferSize(PXV); m.uniforms.uAsp.value=PXV.y/Math.max(1,PXV.x); }
    if(!pool) pool=flashPool(rows.geometry,U.flP); if(!pool.n) return;
    const w=cam.matrixWorld.elements; if(Math.abs(w[12]-CP[0])+Math.abs(w[13]-CP[1])+Math.abs(w[14]-CP[2])>3||w[8]*CP[3]+w[9]*CP[4]+w[10]*CP[5]<0.97){ K.fill(NaN); CP[0]=w[12]; CP[1]=w[13]; CP[2]=w[14]; CP[3]=w[8]; CP[4]=w[9]; CP[5]=w[10]; }   /* (a cut: all of them anew) */
    M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(me.matrixWorld); const e=M.elements, Q=pool.p;
    for(let i=0;i<n;i++){ const P=0.30+0.26*hs(i,1), ph=hs(i,2)*P, k=Math.floor((t+ph)/P); if(k===K[i]) continue; K[i]=k; const v=FP[i]; v.w=-1e6;
      if(on<=0||hs(i,k*3+7)>=(on>1.5?0.95:FLON)) continue;
      for(let j=0;j<48;j++){ const q=Math.min(pool.n-1,(hs(i*131+j,k)*pool.n)|0)*3, x=Q[q], y=Q[q+1], z=Q[q+2], ww=e[3]*x+e[7]*y+e[11]*z+e[15]; if(ww<0.5) continue;
        const cx=(e[0]*x+e[4]*y+e[8]*z+e[12])/ww, cy=(e[1]*x+e[5]*y+e[9]*z+e[13])/ww; if(cx<-0.97||cx>0.97||cy<-0.95||cy>0.95) continue;
        v.set(x,y,z,k*P-ph+hs(i,k*3+8)*P*0.6); break; } } };
  return me; }
