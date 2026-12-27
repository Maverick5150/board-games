/* MOTOCROSS WAR 3D - THE PEOPLE IN THE STANDS (owner: stadium). Used by r3d-stadium-bowl.js only (the people along an outdoor track are r3d-outdoor.js).
   WHO THEY ARE: the sixteen people of our own studio (crowd-atlas.js), photographed again for the stands: sitting with their hands or elbows on their knees, clapping, filming, a cup in the hand, on their
   feet, a fist up, both arms up. A picture stores LIGHT x MATERIAL instead of colours (art/stand-lo.webp: R = cloth: the shirt below the chin, hair or a cap above it; G = trousers; B = skin; A = cover), so every
   seat has its own shirt, trousers, skin and hair and nobody is a twin of his neighbour.
   TWO WAYS TO DRAW THEM:
   1. seatCards: the lower tier, what a TV camera shows behind the riders: one upright card for every seat, turned to the lens, with the view (front, half, side, back) that fits where he looks: everybody
      follows the leader. Nobody sits on a grid: places, heights and groups are uneven, some seats stay empty.
   2. rowsMaterial: every other tier (and the lower one far away or on the weakest tier), one smooth picture on the slope: for each pixel the shader follows the line of sight back over the rows in front and
      lays the upright people of up to six rows over one another (art/stand-rows.webp: 64 of them side by side, ready coloured; sitting and on their feet, from the front and from behind). They stand up straight and hide each other like people do, and the picture
      is taken from its small versions far away, so it is calm (no stripes, no crawl). Every section between two aisles takes another piece of the row, some mirrored.
   THEY REACT: everybody has a level of his own at which he gets up; the noise (the leader coming by, somebody high in the air, a crash, the gate drop, the last lap, the flag) is a handful of places with a reach
   and a strength that rise and fall smoothly. Vertex shader only; nothing is allocated per frame. Reduce effects or reduced motion: they sit still. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {clamp,rngf,LENS} from "./r3d-util.js";
import {photo} from "./r3d-outdoor.js";

export const SEATS={w:0.55,row:0.85,aisles:44,aisle:0.66};   /* a seat 0.55 m wide, a row every 0.85 m up the slope, 44 aisles of 0.66 m round the bowl */
/* the sixteen (fix39/stand/mk-stand.js writes these numbers): how high the chin is above the step, sitting (hands on the knees, busy) and standing (watching, arms up); hw 0 = hair, else a cap or a hat; curly hair */
const PPL=/*[people]*/{sit:[[1.017,1.017],[1.007,1.007],[1.05,1.05],[1.067,1.067],[1.114,1.114],[1.114,1.114],[1.058,1.058],[1.105,1.105],[1.12,1.12],[1.048,1.048],[1.028,1.028],[1.052,1.052],[1.081,1.081],[0.992,0.992],[0.889,0.889],[0.869,0.869]],up:[[1.41,1.41],[1.392,1.392],[1.468,1.468],[1.498,1.498],[1.581,1.581],[1.58,1.58],[1.481,1.481],[1.566,1.566],[1.592,1.592],[1.464,1.464],[1.429,1.429],[1.471,1.471],[1.523,1.523],[1.366,1.366],[1.194,1.194],[1.159,1.159]],hw:[0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1],curly:[1,1,0,1,0,0,0,0,0,0,0,0,0,0,0,0],kid:[14,15]}/*[/people]*/;
/* what a crowd wears on a night at the races (linear light; the last number = how often): mostly dark, denim, grey and white; the bright ones are rare and washed out (stand/pack.js colours the far rows from the same list) */
const PAL={
  shirt:[[.012,.012,.014,16],[.030,.031,.035,14],[.019,.024,.051,12],[.086,.088,.094,10],[.231,.235,.239,6],[.30,.296,.285,3],[.34,.345,.35,1],[.282,.037,.035,3],[.129,.020,.023,4],[.041,.085,.233,3],[.103,.159,.271,3],[.044,.068,.048,5],[.090,.094,.054,5],[.390,.143,.053,1],[.430,.311,.107,1],[.188,.132,.084,7],[.102,.062,.041,5],[.382,.190,.206,1],[.049,.145,.145,0.5],[.111,.055,.159,0.5]],
  pants:[[.055,.090,.180,9],[.020,.030,.065,5],[.014,.014,.017,7],[.240,.180,.105,3],[.110,.115,.125,3]],
  skin:[[.610,.370,.255,9],[.520,.295,.185,8],[.360,.185,.100,5],[.165,.075,.038,4],[.075,.034,.019,2]],
  head:[[.012,.010,.010,8],[.040,.022,.013,9],[.110,.060,.028,6],[.330,.215,.090,4],[.330,.320,.310,4],[.170,.050,.016,1],   /* hair: 0-5 */
        [.014,.014,.016,8],[.480,.480,.472,4],[.243,.032,.030,4],[.024,.041,.123,5],[.100,.100,.104,4],[.089,.089,.053,2],[.317,.252,.161,2],[.377,.140,.049,1]]};   /* caps and hats: 6-13 */
const glArr=(n,L)=>"const vec3 "+n+"["+L.length+"]=vec3["+L.length+"]("+L.map(c=>"vec3("+c[0].toFixed(3)+","+c[1].toFixed(3)+","+c[2].toFixed(3)+")").join(",")+");\n";
/* (package 12: the light on the stands x 0.45, the upper tiers dimmer still: a dark calm mass in which you only sense the people) */
const STAND_K=0.40, TIER=[1.0,0.80,0.60];
const COOL="vec3(0.80,0.86,1.0)", WARM="vec3(1.0,0.79,0.55)";   /* the light of the stands: a cool night level and the warm pools of the banks (r3d-stadium-bowl.js lightAt) */
const HASH=`uint pcg(uint v){ uint s=v*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
float rnd(uvec2 p,uint k){ return float(pcg(p.x*1973u+p.y*9277u+k*26699u+1u))*(1.0/4294967295.0); }
vec3 rnd3(uvec2 p){ uint w=pcg(p.x*1973u+p.y*9277u+26700u); return vec3(uvec3(w,w>>10u,w>>20u)&1023u)*(1.0/1024.0); }`;   /* (three numbers from one draw: the far rows ask for every row they look at) */
/* three.js' fog, weaker on the crowd (uFogK): the air of a stadium is lit, the far stands must not sink into the night */
const FOG_K=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = 0.65 - 0.65 * exp( min( fogNear - vFogDepth, 0.0 ) * 2.5 / fogFar );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor*uFogK );
#endif`;
/* how loud it is at a place: everywhere (uAll) and round up to six spots (x, z, reach, strength) */
const NOISE=`uniform vec4 uSpot[6]; uniform float uAll;
float noiseAt(vec2 p){ float e=uAll; for(int i=0;i<6;i++) e=max(e,uSpot[i].w*(1.0-smoothstep(uSpot[i].z*0.35,uSpot[i].z,distance(uSpot[i].xy,p)))); return e; }`;

/* where the camera looks ALONG a stand (c: how squarely it sees the rows, 1 = straight on) the cards go up to 44 m further before the far picture takes over: cards face the lens at any angle, a picture on the slope does not */
const REACH=`float reach(float c){ return 44.0*(1.0-smoothstep(0.18,0.55,c)); }`;

/* the uniforms both share, and the per-frame work: frame(dt, tw, clk (race seconds or null), lap, len, RST (the riders' states) or null, Li (the leader), done) */
export function crowdState(o){
  const KL=o.gain<0.6?0.35:0.46;   /* (the Fire TV's own setting draws more light per number: it takes less) */
  const spots=[]; for(let i=0;i<6;i++) spots.push(new THREE.Vector4(0,0,1,0)); const key=new Int16Array(6).fill(-1), want=new Float32Array(6), hold=new Float32Array(6);
  const U={uSpot:{value:spots},uAll:{value:0.05},uLead:{value:new THREE.Vector4(0,0,95,0)},uT:{value:0},uGain:{value:o.gain*KL},uGainC:{value:o.gainC*KL},uFogK:{value:0.55},uFar:{value:new THREE.Vector2(o.far-14,o.far)},uFlash:{value:o.flash?1:0},uBlur:LENS.blur};
  let doneT=-1; const FG=o.fight||null;   /* number 11: a fight (r3d-fight.js): { on, x, z }: the people nearest to it get up, point and film */
  /* a place that keeps following its rider until he is down again; then it fades (the people sit down one after the other) */
  const put=(k,x,z,r,w)=>{ let f=-1; for(let i=1;i<6;i++) if(key[i]===k){ f=i; break; } if(f<0) for(let i=1;i<6;i++) if(spots[i].w<0.06&&want[i]<=0){ f=i; key[i]=k; spots[i].w=0; break; } if(f<0) return; const s=spots[f]; s.x=x; s.y=z; s.z=r; want[f]=w; hold[f]=0.5; };
  U.frame=function(dt,tw,clk,lap,len,RST,Li,done){
    if(o.still){ return; }
    U.uT.value=tw%600; const h=Math.min(0.1,Math.max(0,dt||0)), L=U.uLead.value, l=RST&&Li>=0?RST[Li]:null;
    if(l&&l.visible){ L.x=l.x; L.y=l.z; L.w=Math.min(1,L.w+h*1.5); const s=spots[0]; s.x=l.x; s.y=l.z; s.z=done?60:40; want[0]=done?0.9:lap>0&&lap>=len?0.72:0.52; hold[0]=0.3; } else L.w=Math.max(0,L.w-h);
    if(FG&&FG.on) put(300,FG.x,FG.z,46,0.97);
    if(RST) for(let i=0;i<RST.length;i++){ const s=RST[i]; if(!s||!s.visible) continue; if(s.crash){ if(s.crash.t<3.5) put(100+i,s.x,s.z,30,0.8); } else if(s.air&&s.hAir>1.1&&i!==Li) put(i,s.x,s.z,27,0.42+Math.min(0.46,s.hAir*0.13)); }
    for(let i=0;i<6;i++){ if(hold[i]>0) hold[i]-=h; else { want[i]=0; } const s=spots[i], t=want[i]; s.w+=clamp(t-s.w,-h*0.34,h*2.6); if(s.w<0.004){ s.w=0; if(t<=0) key[i]=-1; } }
    /* everywhere: a few on their feet all the time; the whole stadium for the gate drop and for the flag, more on the last lap */
    if(done){ if(doneT<0) doneT=0; doneT+=h; } else doneT=-1; if(o.flash) U.uFlash.value=done&&doneT<11?7:1;   /* (number 12: cameras flash all round the stadium at the flag) */
    const a=done?(doneT<16?0.95:0.40):clk!=null&&clk<6.5?0.94:clk!=null&&lap>0&&lap>=len?0.26:0.05; U.uAll.value+=clamp((FG&&FG.on?Math.max(a,0.62):a)-U.uAll.value,-h*0.16,h*0.9); };
  if(o.still) U.uAll.value=0.05;
  return U; }

/* ---------------- 1. one card for every seat ---------------- */
const pickI=(L,R,a,b)=>{ let s=0; for(let i=a;i<b;i++) s+=L[i][3]; let x=R()*s; for(let i=a;i<b;i++){ x-=L[i][3]; if(x<=0) return i; } return a; };
/* (number 30 E: what people wore: the shirt colours, by their index in PAL.shirt, weigh differently in each age: the seventies in rust, mustard, brown, tan and denim; the nineties in loud and light colours, white and bright blue; today dark, grey and black with the team colours) */
const ERA=[[.25,.3,.3,.5,.5,1,1,1.4,.8,1.2,1.4,.6,1.2,3,3,3,3,.5,.2,.2],[.6,.7,.8,1,1.5,2,2,1.5,1,1.5,1.6,1,.8,2,1.5,.6,.5,2,2.5,2.5],[2.2,2,1.4,1.4,.9,.7,.6,1.1,1,1,1,1,1,.5,.5,.5,.5,.5,.5,.5]];
const eraOf=y=>y<1985?0:y<2005?1:2;
const pickE=(L,R,a,b,E)=>{ if(!E) return pickI(L,R,a,b); let s=0; for(let i=a;i<b;i++) s+=L[i][3]*E[i]; let x=R()*s; for(let i=a;i<b;i++){ x-=L[i][3]*E[i]; if(x<=0) return i; } return a; };
/* o: {ring, LV, segs, pr: [d0, y0, d1, y1] (the slope), band, light(band, t, ringFrac, len) -> [base, pool], U, hi} */
const SIX=6;
export function seatCards(o){
  const BL=o.bands||[{pr:o.pr,band:o.band}], R=rngf(8821+BL[0].band), PS=[], DS=[], nA=SEATS.aisles, segs=o.segs, ring=o.ring; let front=null;   /* (number 30 E: o.bands: several tiers in one mesh, one draw call for all of them) */   /* (PS, DS: one list for each sixth of the bowl: only the sixths in the picture are drawn) */
  for(let k=0;k<SIX;k++){ PS.push([]); DS.push([]); }
  for(const bd of BL){ const pr=bd.pr, slen=Math.hypot(pr[2]-pr[0],pr[3]-pr[1]), rows=Math.max(1,Math.round(slen/SEATS.row)); front=null;
  for(let r=0;r<rows;r++){ const t=(r+0.5)/rows, d=pr[0]+(pr[2]-pr[0])*t, y=pr[1]+(pr[3]-pr[1])*t, L=o.LV(d), line=[], at=fr=>{ const q=fr*segs, j=Math.min(segs-1,Math.floor(q)); return L.U[j]+(L.U[j+1]-L.U[j])*(q-j); }; let i=0;
    for(let a=0;a<nA;a++){ const s0=at(a/nA)+SEATS.aisle, s1=at((a+1)/nA); let grp=0, col=-1, prev=-1, left=0;
      for(let s=s0+0.18+R()*0.22;s<s1-0.16;s+=SEATS.w*(0.93+R()*0.16)){
        if(left>0){ left--; continue; }
        if(R()<(bd.band===2?0.17:0.045)){ left=R()<0.35?1+((R()*2)|0):0; prev=-1; continue; }   /* (the top tier is never full: more gaps, and the triangles stay in the Fire TV's budget) */   /* an empty seat, now and then two or three */
        const q=s+(R()-0.5)*0.10; while(i<segs-1&&L.U[i+1]<q) i++; while(i>0&&L.U[i]>q) i--; const f=(q-L.U[i])/((L.U[i+1]-L.U[i])||1), rf=(i+f)/segs, p0=ring.pts[i%segs], p1=ring.pts[(i+1)%segs];
        let nx=p0.nx+(p1.nx-p0.nx)*f, nz=p0.nz+(p1.nz-p0.nz)*f; const nl=Math.hypot(nx,nz)||1; nx/=nl; nz/=nl; const dp=(R()-0.5)*0.22, x=L.X[i]+(L.X[i+1]-L.X[i])*f+nx*dp, z=L.Z[i]+(L.Z[i+1]-L.Z[i])*f+nz*dp;
        /* who: never the same as his neighbour or the one in front of him; a child one time in fourteen */
        const fr=front?front[Math.min(front.length-1,line.length)]:-1; let id=0; for(let k=0;k<6;k++){ id=R()<0.07?PPL.kid[(R()*2)|0]:(R()*14)|0; if(id!==prev&&id!==fr) break; } prev=id; line.push(id);
        if(grp>0) grp--; else { col=-1; if(R()<0.07){ grp=1+((R()*4)|0); col=[7,9,5,0,3,2,10,7,13,14][(R()*10)|0]; } }   /* friends who came in the same colour */
        const sh=col>=0?col:pickE(PAL.shirt,R,0,PAL.shirt.length,o.year?ERA[eraOf(o.year)]:null), sk=PPL.curly[id]?2+((R()*3)|0):pickI(PAL.skin,R,0,5), hd=PPL.hw[id]?pickI(PAL.head,R,6,14):sk>2?0:pickI(PAL.head,R,0,6), pt=pickI(PAL.pants,R,0,5), lt=o.light(bd.band,t,rf,L.len).map(v=>v*TIER[Math.min(2,bd.band)]);
        if(o.skip&&o.skip(x,z)) continue;   /* (number 13: the mouth of the riders' tunnel) */
        const P=PS[Math.min(SIX-1,rf*SIX|0)], D=DS[Math.min(SIX-1,rf*SIX|0)]; P.push(x,y,z,Math.atan2(-nz,-nx)); D.push(id+16*sk+128*hd+2048*pt+16384*sh,0.001+R()*0.998,lt[0],lt[1]); } }
    front=line; } }
  const quad=new THREE.BufferAttribute(new Float32Array([-1,0,0,1,0,0,0,2,0]),3), qi=new THREE.BufferAttribute(new Uint16Array([0,1,2]),1);   /* (number 30 E: one triangle that holds the card: half the triangles of a quad; what lies outside the card is cut in the pixel shader) */
  const geo=(P,D)=>{ const g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",quad); g.setIndex(qi); g.setAttribute("aP",new THREE.InstancedBufferAttribute(new Float32Array(P),4)); g.setAttribute("aD",new THREE.InstancedBufferAttribute(new Float32Array(D),4)); g.instanceCount=P.length/4;
    const c=new THREE.Vector3(), b=new THREE.Box3(); for(let i=0;i<P.length;i+=4) b.expandByPoint(c.set(P[i],P[i+1]+1,P[i+2])); g.boundingSphere=b.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius+=2.5; g.boundingBox=b; return g; };
  const U=Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog),{map:{value:photo("art/stand-"+(o.hi?"hi":"lo")+".webp")},uMs:{value:0},uGainC:o.U.uGainC,uFogK:o.U.uFogK,uSpot:o.U.uSpot,uAll:o.U.uAll,uLead:o.U.uLead,uT:o.U.uT,uFar:o.U.uFar,uFlash:o.U.uFlash,uBlur:LENS.blur});
  const F2=a=>"vec2["+a.length+"]("+a.map(q=>"vec2("+q[0].toFixed(3)+","+q[1].toFixed(3)+")").join(",")+")";
  const m=new THREE.ShaderMaterial({uniforms:U,fog:true,side:THREE.DoubleSide,alphaToCoverage:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.ZeroFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,   /* (the alpha only sets the coverage: smooth edges on the Fire TV's multisampled canvas) */
    vertexShader:`attribute vec4 aP; attribute vec4 aD; uniform vec4 uLead; uniform float uT; uniform vec2 uFar; uniform float uGainC; uniform float uFlash; flat varying float vFl;
varying vec2 vUv; varying vec2 vQ; varying vec2 vTri; flat varying vec3 cS; flat varying vec3 cH; flat varying vec3 cP; flat varying vec3 cK; flat varying vec2 vF;
#include <common>
#include <fog_pars_vertex>
${NOISE}
${REACH}
${glArr("SH",PAL.shirt)}${glArr("HD",PAL.head)}${glArr("PT",PAL.pants)}${glArr("SK",PAL.skin)}const vec2 CS[16]=${F2(PPL.sit)};
const vec2 CU[16]=${F2(PPL.up)};
void main(){ int k=int(aD.x+0.5), id=k&15; float r=aD.y, r1=fract(r*7.31), r2=fract(r*5.37+0.17), r3=fract(r*13.7+0.41), r4=fract(r*29.3+0.07);
  vec2 n=cameraPosition.xz-aP.xz; float d=max(length(n),0.01); n/=d;
  /* where he looks: at the floor in front of him, most of them at the leader; everybody a little differently */
  vec2 l0=vec2(cos(aP.w),sin(aP.w)), tl=uLead.xy-aP.xz; tl/=max(length(tl),0.01); float fo=uLead.w*step(0.14,r2)*smoothstep(-0.3,0.15,dot(tl,l0)); vec2 lk=normalize(mix(l0,tl,fo*(0.45+0.45*r1))); float ja=(r3-0.5)*0.8, cj=cos(ja), sj=sin(ja); lk=vec2(lk.x*cj-lk.y*sj,lk.x*sj+lk.y*cj);
  float ca=dot(lk,n), sa=dot(lk,vec2(n.y,-n.x)), an=atan(abs(sa),ca)/0.7853982;
  /* up or not: his own level against the noise here; a few stand all the time */
  float ex=noiseAt(aP.xz), th=0.10+0.86*r1, up=max(smoothstep(th-0.045,th+0.045,ex),step(0.965,r4)); bool U=up>0.5;
  float arms=(U&&ex>th+0.07&&sin(uT*(1.7+r2*1.9)+r3*41.0)>-0.35)?1.0:0.0, back=step(2.6,an); if(U&&back>0.5&&arms<0.5) U=false;   /* (seen from behind, calm: the sitting picture, higher up) */
  float vw=floor(an+0.5), cell, W, H, dn; vec2 o0, wh; bool sideOn=false;
  if(U){ cell=back>0.5?4.0:arms*2.0+min(vw,1.0); cell+=float(id)*5.0; o0=vec2(mod(cell,18.0)*56.0,384.0+floor(cell/18.0+0.001)*96.0); wh=vec2(56.0,96.0); W=0.98; H=1.68; dn=0.98; sideOn=vw>0.5&&back<0.5; }
  else { cell=back>0.5?6.0:(r2<0.56?0.0:3.0)+min(vw,2.0); cell+=float(id)*7.0; o0=vec2(mod(cell,21.0)*48.0,floor(cell/21.0+0.001)*64.0); wh=vec2(48.0,64.0); W=0.84; H=1.12; dn=0.76; sideOn=vw>0.5&&back<0.5; }
  float flip=sideOn?step(0.0,sa):step(0.5,r4), chin=mix(r2<0.56?CS[id].x:CS[id].y,mix(CU[id].x,CU[id].y,arms),up)+(r3-0.5)*0.10;
  float bob=arms*abs(sin(uT*(5.0+r2*2.0)+r3*40.0))*0.05, sway=sin(uT*(0.5+r2*0.7)+r3*40.0)*0.012, fe=mix(uFar.x+4.0,uFar.y,fract(r*17.9+0.31))+reach(abs(dot(l0,n))), far=1.0-smoothstep(fe-1.2,fe,d), kk=step(1.6,d), el=clamp((cameraPosition.y-aP.y-1.0)/d,0.0,1.2);
  /* (far: at the end of their reach they leave one by one, each whole: squashed all together they were a band of dashes) */
  vTri=position.xy; vQ=vec2(position.x*W,position.y*H-dn); vec3 uv3=normalize(vec3(-n.x*0.4*el,1.0,-n.y*0.4*el));
  vec3 p=aP.xyz+(vec3(n.y,0.0,-n.x)*(vQ.x+sway)+uv3*(chin+vQ.y+bob))*(far*kk); if(far*kk<0.02) p=vec3(aP.x,-500.0,aP.z);
  vec4 mvPosition=viewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mvPosition;
  float u=mix(position.x+0.5,0.5-position.x,flip); vUv=(o0+vec2(0.5)+vec2(u,1.0-position.y)*(wh-1.0))/vec2(1024.0,864.0);
  vec3 lt=(aD.z*${COOL}+aD.w*${WARM})*(0.74+0.46*r4)*uGainC; cS=SH[(k>>14)&31]*lt*(0.75+0.5*r2); cH=HD[(k>>7)&15]*lt; cP=PT[(k>>11)&7]*lt; cK=SK[(k>>4)&7]*lt*(1.25+0.3*r3);
  vF=vec2(mix(0.5,0.24,smoothstep(12.0,70.0,d)),back);
  vFl=step(fract(uT*0.04+r3*23.0),0.0055)*step(fract(r*3.7+0.3),0.05*uFlash)*step(0.5,far*kk);   /* (a phone's flash: now and then, somewhere in the picture; at the flag all round) */
  #include <fog_vertex>
}`,
    fragmentShader:`uniform sampler2D map; uniform float uBlur; uniform float uMs; uniform float uFogK; flat varying float vFl; varying vec2 vUv; varying vec2 vQ; varying vec2 vTri; flat varying vec3 cS; flat varying vec3 cH; flat varying vec3 cP; flat varying vec3 cK; flat varying vec2 vF;
#include <common>
#include <fog_pars_fragment>
void main(){ if(abs(vTri.x)>0.5||vTri.y>1.0) discard; vec4 t=texture2D(map,vUv,uBlur*0.8); float a=t.a, fl=vFl*(1.0-smoothstep(0.3,1.0,length(vQ-vec2(0.13,0.20))/0.075));
  if(uMs>0.5){ a=clamp((a-vF.x)/max(fwidth(a),0.002)+0.5,0.0,1.0); if(a<0.03&&fl<0.02) discard; } else { if(a<vF.x&&fl<0.05) discard; a=1.0; }
  float hd=smoothstep(-0.03,0.01,vQ.y)*(1.0-smoothstep(0.13,0.155,abs(vQ.x)));   /* above the chin: hair or a cap; the raised sleeves beside it keep the shirt */
  vec3 c=(t.r*mix(cS,cH,hd)+t.g*cP+t.b*cK)/max(t.a,0.02);
  c*=mix(0.30,1.0,smoothstep(-0.74,-0.10,vQ.y))*(1.0-0.45*vF.y);   /* (between the rows it is dark; from behind they have the light in front of them) */
  c=mix(c,vec3(4.0,3.7,2.9),clamp(fl,0.0,1.0)); a=max(a,clamp(fl,0.0,1.0));
  gl_FragColor=vec4(c,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
${FOG_K}
}`});
  const all=new THREE.Group(); all.name="mx-stand-people"; all.matrixAutoUpdate=false; for(let k=0;k<SIX;k++){ if(!PS[k].length) continue; const me=new THREE.Mesh(geo(PS[k],DS[k]),m); me.name="mx-stand-people"; me.matrixAutoUpdate=false; me.renderOrder=1; me.onBeforeRender=r=>{ U.uMs.value=r.getRenderTarget()===null?msOf(r):0; }; me.userData={people:PS[k].length/4}; all.add(me); } return all; }
const MSC=new WeakMap();   /* is the canvas itself multisampled (the Fire TV's is) */
function msOf(r){ let v=MSC.get(r); if(v===undefined){ v=0; try{ const a=r.getContext().getContextAttributes(); v=a&&a.antialias&&r.getContext().getParameter(0x80A9)>1?1:0; }catch(e){} MSC.set(r,v); } return v; }

/* ---------------- 2. the rows as one picture on the slope ---------------- */
/* o: {ring, LV, segs, bands: [{pr, sub, k: how much lighter than `light` says, cards: true = the near part belongs to the cards}], light, U} -> one mesh */
export function crowdRows(o){
  const P=[], RX=[], LN=[], RW=[], N=[], C=[], I=[], segs=o.segs, nA=SEATS.aisles;
  o.bands.forEach((b,bi)=>{ const pr=b.pr, slen=Math.hypot(pr[2]-pr[0],pr[3]-pr[1]), rows=Math.max(1,Math.round(slen/SEATS.row)), da=(pr[2]-pr[0])/rows, db=(pr[3]-pr[1])/rows, base=P.length/3;
    /* the seats along a row are counted in real metres: the running length at the first row, how much longer it is a row further up (the corners fan out, the straights do not), and the metres a full turn
       would have HERE. (With the row's average the people were half as wide on the straights, three times as wide in the corners, and leaned when seen along the stand.) */
    const A=o.LV(pr[0]), B=o.LV(pr[2]), met=(Q,i)=>{ const j=i%segs, u=j?Q.U[j]-Q.U[j-1]:Q.U[segs]-Q.U[segs-1], v=Q.U[j+1]-Q.U[j]; return (u+v)*0.5*segs; };
    for(let s=0;s<=b.sub;s++){ const t=s/b.sub, L=o.LV(pr[0]+(pr[2]-pr[0])*t), y=pr[1]+(pr[3]-pr[1])*t;
      for(let i=0;i<=segs;i++){ const p=o.ring.pts[i%segs], c=o.light(bi,t,i/segs,L.len); P.push(L.X[i],y,L.Z[i]); RX.push(i/segs); LN.push(A.U[i],(B.U[i]-A.U[i])/rows,met(A,i),(met(B,i)-met(A,i))/rows); RW.push(t*rows,bi,rows,b.cards?1:0); N.push(p.nx,p.nz,da,db); C.push(c[0]*(b.k||1),c[1]*(b.k||1)); } }
    for(let s=0;s<b.sub;s++) for(let i=0;i<segs;i++){ const a=base+s*(segs+1)+i, e=a+segs+1; I.push(a,a+1,e,a+1,e+1,e); } });
  const g=new THREE.BufferGeometry(), at=(k,A,n)=>g.setAttribute(k,new THREE.Float32BufferAttribute(A,n)); at("position",P,3); at("aRing",RX,1); at("aLen",LN,4); at("aRow",RW,4); at("aOut",N,4); at("aLt",C,2); g.setIndex(I);
  const U=Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog),{map:{value:photo("art/stand-rows.webp")},uGain:o.U.uGain,uFogK:o.U.uFogK,uSpot:o.U.uSpot,uAll:o.U.uAll,uT:o.U.uT,uFar:o.U.uFar,uFlash:o.U.uFlash,uBlur:LENS.blur}); U.map.value.wrapS=THREE.RepeatWrapping;
  const m=new THREE.ShaderMaterial({uniforms:U,fog:true,side:THREE.DoubleSide,
    vertexShader:`attribute float aRing; attribute vec4 aLen; attribute vec4 aRow; attribute vec4 aOut; attribute vec2 aLt; varying vec3 vP; varying float vRing; varying vec4 vLen; varying vec4 vRow; varying vec4 vOut; varying vec2 vLt; varying float vEx;
#include <common>
#include <fog_pars_vertex>
${NOISE}
void main(){ vP=position; vRing=aRing; vLen=aLen; vRow=aRow; vOut=aOut; vLt=aLt; vEx=noiseAt(position.xz); vec4 mvPosition=viewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader:`uniform sampler2D map; uniform float uBlur; uniform float uGain; uniform float uFogK; uniform float uT; uniform vec2 uFar; uniform float uFlash; varying vec3 vP; varying float vRing; varying vec4 vLen; varying vec4 vRow; varying vec4 vOut; varying vec2 vLt; varying float vEx;
#include <common>
#include <fog_pars_fragment>
${HASH}
${REACH}
void main(){
  vec3 E=vP-cameraPosition; float D=length(E), mpp=min(length(dFdx(vP)),length(dFdy(vP))), band=floor(vRow.y+0.5), rows=floor(vRow.z+0.5), vf=vRow.x; vec2 n=normalize(vOut.xy);
  float go=dot(E.xz,n), gt=dot(E.xz,vec2(-n.y,n.x)), dir=go<0.0?-1.0:1.0, ag=max(abs(go),0.12*D), a=vOut.z, b=vOut.w;
  float kap=max(abs(dir*E.y/ag*a-b),0.05), px=1.0/max(mpp,1e-4);   /* kap: how much higher the line of sight passes over each row further in front (m) */
  /* the step itself: dark seats and concrete, an aisle's steps */
  float L=vLen.z+vLen.w*vf, x0=vRing, sc=fract(x0*${nA}.0), aw=${(SEATS.aisle*nA).toFixed(2)}/L, fr=fract(vf); vec3 base=vec3(0.012,0.013,0.020)+vec3(0.010,0.012,0.022)*smoothstep(0.25,0.6,fr)*smoothstep(4.0,20.0,px);
  if(sc<aw){ float s2=fract(vf*2.0), e=smoothstep(8.0,40.0,px); base=vec3(0.050,0.049,0.056)*mix(1.0,0.65+0.9*step(0.80,s2),e); }
  vec4 acc=vec4(0.0); float ln=max(length(E.xz),0.01), rc=reach(abs(go)/ln), bk=dir<0.0?1.0:0.0, show=vRow.w>0.5?smoothstep(uFar.x+rc,mix(uFar.x,uFar.y,0.6)+rc,D):1.0;   /* (the lower tier: near the lens the people are cards) */
  if(show>0.003){
    /* sq: seen from the side a row's picture is as narrow as the row looks, but people are not: every group of ten seats shows fewer of them, each as wide as he is (they were thin strokes in the corners of the bowl) */
    float sq=clamp(ag/(0.85*ln),0.28,1.0), r0=dir>0.0?floor(vf-0.5):ceil(vf-0.5), d0=abs(vf-(r0+0.5)), lod=max(0.0,log2(max(mpp*29.1,1e-4))+0.25*log2(max(sq*ln/ag,1.0))-1.15)+uBlur, i0=floor(2.15/kap-d0);
    /* from below the line of sight clears ten or more rows: it starts at the first row whose HEADS reach it (sitting 1.36 m, on their feet 1.95 m), not at the knees of the nearest five; and never in front of the first row */
    if(i0>5.0) i0=max(5.0,floor(mix(1.36,1.95,smoothstep(0.12,0.55,vEx))/kap-d0)); int m0=int(clamp(min(i0,dir>0.0?r0:rows-1.0-r0),-1.0,48.0)), m1=max(0,m0-5);
    for(int i=m0;i>=m1;i--){ float q=d0+float(i), h=q*kap, r=r0-dir*float(i); if(r<-0.5||r>rows-0.5) continue;
      float sh=gt/ag*q*a, Lr=vLen.z+vLen.w*(r+0.5), x=fract(x0-sh/Lr), xs=x*${nA}.0, sec=floor(xs), ar=xs-sec, w2=${(SEATS.aisle*nA).toFixed(2)}/Lr; if(ar<w2) continue;
      float s=vLen.x+vLen.y*(r+0.5)-sh; uvec2 key=uvec2(uint(sec)+64u*uint(band),uint(r)); vec3 o=rnd3(key);
      float mg=(floor(s/5.87+o.z*7.0)+0.5-o.z*7.0)*5.87; s=mg+(s-mg)*sq;
      float us=(o.y>0.5?-s:s)/35.2+floor(o.x*64.0)/64.0+(o.z-0.5)*0.012, up=vEx>0.10?step(0.10+0.86*rnd(uvec2(key.x*37u+uint(s/1.7+256.0),key.y),4u),vEx):0.0;   /* (they get up in twos and threes) */
      float v=h/2.2; if(v>0.995) continue; vec4 t=textureLod(map,vec2(us,(up>0.5?0.25:0.5)+bk*0.5-v*0.25),lod); if(t.a<0.004) continue;
      vec3 c=min(t.rgb/t.a,vec3(1.0)); c=c*(c*(c*0.305306011+0.682171111)+0.012522878); c=mix(vec3(dot(c,vec3(0.3,0.59,0.11))),c,0.5); c*=(band<0.5?1.0:band<1.5?0.80:0.60)*(0.80+0.36*o.z)*(1.0-0.45*bk)*mix(0.35,1.0,smoothstep(0.15,0.95,h));   /* (from behind: backs of heads, the light in front of them) */
      acc+=(1.0-acc.a)*vec4(c*t.a,t.a); if(acc.a>0.92) break; }   /* (covered enough: a tenth fewer looks than with 0.97, under half a level of 255 apart) */
    acc*=show; }
  vec3 col=acc.rgb+(1.0-acc.a)*base;
  if(uFlash>0.5&&show>0.5){   /* the phones' flashes: a round point at the head of the row the line of sight meets there (flat on the slope they were white dashes) */
    float fr0=dir>0.0?floor(vf-0.5):ceil(vf-0.5), fd=abs(vf-(fr0+0.5)), fi=max(0.0,floor(1.25/kap-fd+0.5)), fw=fr0-dir*fi, fs=vLen.x+vLen.y*(fw+0.5)-gt/ag*(fd+fi)*a, g=px<14.0?1.65:0.55;
    if(fw>-0.5&&fw<rows-0.5){ uvec2 u2=uvec2(uint(fs/g+64.0),uint(fw+0.5)+64u*uint(band+1.0)); float tt=uT*1.7+rnd(u2,2u)*137.0; uint ti=uint(floor(tt));
      if(rnd(u2,ti+31u)>1.0-0.0028*uFlash) col+=vec3(1.0,0.96,0.88)*exp(-fract(tt)*5.0)*(1.0-smoothstep(0.0,max(0.17,1.4*mpp),length(vec2((fract(fs/g)-0.5)*g,(fd+fi)*kap-1.25))))*6.0/${STAND_K.toFixed(2)}; } }
  gl_FragColor=vec4(col*(vLt.x*${COOL}+vLt.y*${WARM})*uGain,1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
${FOG_K}
}`});
  const me=new THREE.Mesh(g,m); me.name="mx-stand-rows"; me.frustumCulled=false; me.matrixAutoUpdate=false; me.renderOrder=2; return me; }   /* (after everything solid, the cards too: the dearest points of the picture, so none is drawn that the track, a rider or a board covers) */
