/* MOTOCROSS WAR 3D - THE FACES OF THE PEOPLE NEAR THE LENS (2026-12-28, the owner: "Stop making people look like blocks"; the brief: the near ones have simple faces).
   On the better screens (high and ultra: the same men within 12 m of the lens who get real hands, r3d-crew-hands.js) the painted face of the sheet (r3d-crew-body.js, art/crew-hi.webp: sixteen
   made-up faces, nobody real) gets, in the crew's own shader and without one more triangle or draw call:
   - eyes that live: the white with the lid's shadow on it and darker corners, the iris in the face's own colour with its darker rim, the pupil, a point of light; they look a little ahead of where
     the head turns (the eyes go first, the head follows), now and then somewhere else for a moment, down at a phone or a watch; and they blink, each man on his own beat (the lid comes down fast and
     goes up slower), and at a big turn of the head;
   - the upper lid with the lashes as a dark line (a woman's darker and longer), the fold above it, the lower lid; the brows in his own hair's colour, thick at the inner end and thin at the outer, a
     woman's thinner and higher; they go up a little when he looks up;
   - the lips: the upper one in shade, the lower one with the light on it, the line between them and the corners (some men's corners up, some down), the shade under the nose and under the lower lip;
   - the skin's light and shade: the hollows of the eyes, the fold from the nose to the mouth, the bags under the eyes, the lines at the eyes and on the forehead as the years come (22 to 64), the
     cheeks a little warmer, and a soft sheen where skin shines (the forehead, the bridge and tip of the nose, the cheekbones, the chin, the lower lip) in the light of the sun or the floodlights;
   - the moustache and the goatee of faces 4 and 9 and the grey moustache of face 10 (on the sheet hard bars and a block) give way to skin and are drawn again in their shape;
   - all of it fades into the painting as the face gets small in the picture (nothing flickers at a distance), and in the interview's soft focus behind the two who talk (MX_SOFT).
   (The nose of the better screens' figure is a shape of its own now: r3d-crew-shape.js.)
   The Fire TV and the lower settings are not touched (no MX_HANDS there: the same shader as before).
   ES module, nothing allocated per frame. FACE_N: the most near men a frame; FACE_VS_PARS, FACE_VS (after the crew's VS_COL), faceFsPars(SKIN, HAIR) (the sheet's skins and hair, linear), FACE_FS
   (after the colour), FACE_FS_LIGHT (before three's lights_fragment_end); eyesPose(EY, row, p, dt): one near man's eyes into the uniform uEye (gaze across, gaze down, the lid closed 0 .. 1, the brows up). */
import {lin} from "./r3d-util.js";

export const FACE_N=32;
/* per face of the sheet (0 .. 11 men, 12 .. 15 women): the iris, the years (22 .. 64), the mouth's corners (up +, down -), 1 dark glasses (no eyes drawn) */
const IRIS=["#56769a","#5f6f7c","#5a3a24","#583822","#3e281a","#2b2d33","#372316","#322014","#301e13","#2d1c12","#607482","#5f5032","#526846","#543622","#322014","#5a7898"].map(lin);
const AGE=[38,46,31,55,24,35,42,29,22,33,64,51,26,34,41,48];
const MOOD=[0.3,-0.25,0.5,-0.45,0.6,0.0,0.2,0.4,0.7,0.1,-0.3,-0.1,0.5,0.3,0.15,0.05];
const f3=c=>"vec3("+c.map(v=>v.toFixed(4)).join(",")+")";
const chain=(A,f)=>A.map((c,i)=>(i?"else ":"")+(i<A.length-1?"if(f<"+(i+0.5)+") ":"")+"return "+f(c)+";").join(" ");

export const FACE_VS_PARS=`#ifdef MX_HANDS
uniform vec4 uEye[${FACE_N}]; varying vec4 vFz; varying vec4 vGz;
#endif
`;
/* (vFz: the place on the face's piece of the sheet, which face (-1: none of this), what he has on his head; vGz: his eyes) */
export const FACE_VS=`
#ifdef MX_HANDS
{ vFz=vec4(aU.xy,-1.0,0.0); vGz=vec4(0.0); float rg=floor(aU.z+0.5);
  if(rg>0.5&&rg<1.5&&float(gl_InstanceID)<uNearH&&gl_InstanceID<${FACE_N}){ float lf=floor(iG.x+0.5); vFz.z=mod(lf,16.0); vFz.w=mod(floor(lf/16.0),4.0); vGz=uEye[gl_InstanceID]; } }
#endif
`;

export const faceFsPars=(SKIN,HAIR)=>`#ifdef MX_HANDS
varying vec4 vFz; varying vec4 vGz;
vec3 mxSkin(float f){ ${chain(SKIN,f3)} }
vec3 mxHair(float f){ ${chain(HAIR,f3)} }
vec3 mxIris(float f){ ${chain(IRIS,f3)} }
float mxAge(float f){ ${chain(AGE,a=>Math.min(1,Math.max(0,(a-25)/35)).toFixed(3))} }
float mxMood(float f){ ${chain(MOOD,m=>m.toFixed(2))} }
float mxIn(float d,float a){ return 1.0-smoothstep(-a,a,d); }
vec3 mxSheet(float f,vec2 q){ vec2 cl=vec2(mod(f,8.0),floor(f/8.0))*0.125; return pow(textureLod(uCrewMap,cl+(0.006+clamp(q,0.0,1.0)*0.988)*0.125,1.0).rgb,vec3(2.2)); }
/* c: the colour as painted and shaded; vc: the shade the figure carries (its own hollows, a cap's bill); dq: how much of the face one pixel covers. Returns where the skin may shine */
float mxFace(inout vec3 c,vec3 vc,vec2 dq){
  float f=vFz.z, fem=step(11.5,f), age=mxAge(f), dark=step(4.5,f)*step(f,5.5), soft=0.0;
#ifdef MX_SOFT
  soft=clamp(MX_SOFT,0.0,1.0);
#endif
  vec2 q=vFz.xy;
  /* is it skin here (not a beard, the hair, a frame)? the painted colour against his skin as drawn, in the same shade */
  vec3 sk=vc*skA(mxSkin(f)); float lc=dot(c,vec3(0.333)), ls=max(dot(sk,vec3(0.333)),1e-4), lr=lc/ls;
  float skin=(1.0-smoothstep(0.10,0.26,distance(c/max(lc,1e-4),sk/ls)))*smoothstep(0.42,0.66,lr)*(1.0-smoothstep(1.55,2.1,lr));
  /* the nearer eye, in mm: X out toward his temple, Y down; how many mm one pixel covers here */
  float sd=q.x<0.5?-1.0:1.0; vec2 P=vec2((q.x-0.5-sd*0.0859)*307.0*sd,(q.y-0.474)*250.0);
  float pw=max(length(dq*vec2(307.0,250.0)),0.02), aa=0.5*pw+0.12, fine=(1.0-smoothstep(0.9,2.4,pw))*(1.0-soft), mid=(1.0-smoothstep(4.0,8.5,pw))*(1.0-0.85*soft);
  /* --- the eye --- */
  float W=13.0+0.5*fem, u=clamp(P.x/W,-1.0,1.0), w=1.0-u*u, gy=vGz.y, gl=vGz.x*sd, yc=-0.045*P.x;
  float yU0=yc-(5.0+0.5*fem)*w*(1.0-0.12*u), yU=yU0+(1.5*max(gy,0.0)-0.7*max(-gy,0.0))*w, yL=yc+3.4*w*(1.0+0.10*u)+0.4*max(gy,0.0)*w;
  yU=mix(yU,yL-0.25,clamp(vGz.z,0.0,1.0));
  float inE=smoothstep(yU-aa,yU+aa,P.y)*mxIn(P.y-yL,aa)*step(abs(P.x),W);
  vec2 ic=vec2(clamp(gl*4.2,-6.0,6.0),clamp(gy*2.4,-2.0,2.4)); float r=length(P-ic), R=5.4+0.2*fem, lsh=exp(-max(P.y-yU,0.0)/1.4);
  vec3 scl=vec3(0.60,0.555,0.50)*(1.0-0.32*smoothstep(0.45,1.0,abs(u)))*(1.0-0.45*lsh);
  vec3 iri=mxIris(f)*(0.70+0.55*(1.0-smoothstep(1.5,R,r)))*(1.0-0.50*smoothstep(0.70*R,R,r))*(1.0-0.40*lsh);
  vec3 e=mix(scl,iri,mxIn(r-R,aa)); e=mix(e,vec3(0.006),mxIn(r-2.0,aa)); e+=vec3(0.50)*fine*mxIn(length(P-ic-vec2(1.3*sd,-1.8))-0.75,aa)*(1.0-0.5*step(vFz.w,0.5));
  /* the painted eye under it gives way to his lids' skin (taken from above and below the eye) */
  vec2 ec=vec2(0.5+sd*0.0859,0.474); vec3 lid=vc*skA(mix(mxSheet(f,ec+vec2(0.0,-0.052)),mxSheet(f,ec+vec2(0.0,0.044)),0.35+0.3*smoothstep(-3.0,3.0,P.y)))*1.04;
  float box=(1.0-smoothstep(13.0,15.5,abs(P.x)))*smoothstep(-9.0,-6.5,P.y)*(1.0-smoothstep(4.5,7.0,P.y)), eA=mid*(1.0-dark);
  c=mix(c,lid,box*eA);
  /* the fold above the lid, the bag under the eye, the lines at its corner as the years come */
  c*=1.0-0.16*fine*box*w*mxIn(abs(P.y-(yU0-3.3*w))-0.5,aa+0.3);
  c*=1.0-(0.05+0.13*age)*mid*w*exp(-pow((P.y-yL-3.6*w-0.8)/1.7,2.0))*(0.7+0.3*u);
  float cf=0.0; for(int k=-1;k<=1;k++){ float d=abs(P.y-(0.45*float(k)*(P.x-13.5)-0.6)); cf=max(cf,mxIn(d-0.28,aa+0.25)); }
  c*=1.0-0.24*fine*cf*smoothstep(13.8,14.6,P.x)*(1.0-smoothstep(17.0,21.0,P.x))*smoothstep(0.45,0.9,age)*skin;
  c=mix(c,e*vc,inE*eA);
  /* the lashes on the upper lid's edge, the lower lid's line */
  float tl=0.85+0.55*fem, dU=P.y-yU;
  c=mix(c,vec3(0.012,0.010,0.009)*vc,eA*smoothstep(-tl-aa,-tl+aa,dU)*mxIn(dU-0.25,aa)*mxIn(abs(P.x)-W-0.6-1.4*fem*step(0.0,P.x),aa));
  c*=1.0-0.30*eA*fine*smoothstep(-0.2-aa,-0.2+aa,yL-P.y+0.5)*mxIn(yL-P.y-0.2,aa)*step(abs(P.x),W);
  /* the hollow of the eye, deepest by the nose */
  vec2 so=(P-vec2(-1.5,-2.5))/vec2(18.0,12.5), si=(P-vec2(-14.0,-7.0))/5.5;
  c*=1.0-0.15*exp(-dot(so,so)*1.6)-0.12*exp(-dot(si,si));
  /* --- the brow: thick at the inner end, thin at the outer, his hair's colour; up when he looks up --- */
  float xp=3.0+1.5*fem, ar=2.4+1.3*fem, yB=-16.8-2.2*vGz.w-ar*(1.0-pow((P.x-xp)/17.0,2.0)), bt=mix(4.6-1.5*fem,1.6-0.6*fem,clamp((P.x+15.5)/33.0,0.0,1.0));
  float bA=mxIn(abs(P.y-yB)-0.5*bt,aa+0.35)*smoothstep(-16.5,-14.5,P.x)*(1.0-smoothstep(16.0,18.5,P.x));
  c=mix(c,vc*mxHair(f)*mix(0.5,0.85,step(f,10.5)*step(9.5,f)),0.80*bA*skin*mid);
  /* --- the mouth (mm from its middle), the nose's shade, the folds, the cheeks --- */
  vec2 M=vec2((q.x-0.5)*366.0,(q.y-0.733)*250.0); float ax=abs(M.x);
  float Wm=23.0-1.5*fem, mu=clamp(M.x/Wm,-1.0,1.0), mw=1.0-mu*mu, yl=-0.9*mxMood(f)*mu*mu, th=1.0-0.25*age;
  float yt=yl-(4.6+1.0*fem)*th*pow(mw,0.55)+0.9*exp(-M.x*M.x/9.0), yb=yl+(6.2+1.0*fem)*th*pow(max(1.0-pow(M.x/(Wm*0.86),2.0),0.0),0.6);
  float inU=smoothstep(yt-aa,yt+aa,M.y)*mxIn(M.y-yl,aa), inL=smoothstep(yl-aa,yl+aa,M.y)*mxIn(M.y-yb,aa), skL=smoothstep(0.15,0.5,skin+0.35*smoothstep(0.30,0.55,lr)*(1.0-smoothstep(1.4,1.9,lr)))*mid;
  /* (faces 4 and 9: a moustache and a goatee; 10: a grey moustache. The sheet has them as hard bars and a block: on the near men they give way to skin, and are drawn again in shape) */
  float gt=step(3.5,f)*step(f,4.5)+step(8.5,f)*step(f,9.5), gm=step(9.5,f)*step(f,10.5), fh=gt+gm; vec3 hc=vc*skA(mxSheet(f,vec2(0.5,0.693)));
  if(fh>0.5){ vec3 cs=vc*skA(mxSheet(f,vec2(M.x<0.0?0.40:0.60,clamp(q.y,0.60,0.90))));
    float er=max((1.0-smoothstep(28.0,32.0,ax))*smoothstep(-16.5,-13.5,M.y)*(1.0-smoothstep(-4.5,-1.5,M.y)),gt*(1.0-smoothstep(16.0,20.0,ax))*smoothstep(8.5,11.5,M.y));
    c=mix(c,cs,er*mid); skin=max(skin,er); }
  vec3 lipU=sk*mix(vec3(0.80,0.62,0.60),vec3(0.80,0.52,0.52),fem), lipL=sk*mix(vec3(0.94,0.74,0.71),vec3(0.95,0.64,0.63),fem)*(1.0+0.20*exp(-pow((M.y-yl-2.6)/1.4,2.0))*mw);
  c=mix(c,lipU,0.9*inU*skL); c=mix(c,lipL,0.9*inL*skL);
  c*=1.0-0.55*skL*mxIn(abs(M.y-yl)-0.45,aa)*step(ax,Wm+0.5);
  vec2 mc=(vec2(ax,M.y)-vec2(Wm+0.5,yl+0.4))/2.2; c*=1.0-0.22*skL*exp(-dot(mc,mc));
  if(fh>0.5){ float mx0=min(ax/26.0,1.0), myc=yt-2.4-1.0*(1.0-mx0*mx0)+4.0*mx0*mx0*mx0, mth=(5.4-2.4*gm)*sqrt(max(1.0-mx0*mx0,0.0))+0.7, hs=0.78+0.22*sin(M.x*2.3+1.5*sin(M.y*1.7));
    c=mix(c,hc*hs,mid*mxIn(abs(M.y-myc)-0.5*mth,aa+0.45)*(1.0-smoothstep(23.0,26.5,ax)));   /* the moustache: over the upper lip, its ends down past the corners */
    vec2 g=(M-vec2(0.0,27.0))/vec2(13.5,17.0); float gA=(1.0-smoothstep(0.82,1.12,length(g)))*smoothstep(yb+0.5,yb+2.5,M.y);
    gA=max(gA,mxIn(ax-4.5,aa+0.8)*smoothstep(yb+0.8,yb+2.0,M.y)*(1.0-smoothstep(13.0,16.0,M.y)));
    c=mix(c,hc*(0.80+0.20*sin(M.x*2.9+M.y*0.7)),0.95*mid*gt*gA); }   /* the goatee round the chin, the patch under the lip */
  c*=1.0-0.13*skin*exp(-pow((M.y-yb-3.0)/2.2,2.0))*mw;
  c*=1.0-0.15*skin*exp(-pow((M.y+10.5)/2.6,2.0))*exp(-M.x*M.x/80.0);
  vec2 na=vec2(ax,M.y)-vec2(16.0,-15.0), nb=vec2(9.0,18.0); float nt=clamp(dot(na,nb)/dot(nb,nb),0.0,1.0), nd=length(na-nb*nt);
  c*=1.0-(0.08+0.20*age)*skin*exp(-pow(nd/(0.9+1.1*age),2.0));
  vec2 ck=(vec2(ax,M.y)-vec2(40.0,-27.0))/16.0; c*=mix(vec3(1.0),vec3(1.05,0.955,0.945),exp(-dot(ck,ck))*(0.6+0.6*fem)*skin);
  /* the lines on the forehead as the years come */
  float Fy=(q.y-0.255)*250.0-0.004*M.x*M.x, fl=0.0; for(int k=-1;k<=1;k++) fl=max(fl,mxIn(abs(Fy-5.0*float(k))-0.3,aa+0.3));
  c*=1.0-0.12*fine*fl*smoothstep(0.35,0.9,age)*skin*(1.0-smoothstep(24.0,38.0,ax));
  /* where the skin shines */
  vec2 cb=(vec2(ax,M.y)-vec2(38.0,-42.0))/11.0, ch=(M-vec2(0.0,24.0))/9.0;
  float sh=0.5*exp(-pow((Fy-6.0)/14.0,2.0))*(1.0-smoothstep(20.0,40.0,ax))+0.8*exp(-M.x*M.x/36.0)*smoothstep(-64.0,-56.0,M.y)*(1.0-smoothstep(-16.0,-11.0,M.y))+0.45*exp(-dot(cb,cb))+0.35*exp(-dot(ch,ch));
  return (sh*skin+0.5*inL*skL)*(1.0-0.2*fem)*(1.0-0.6*soft); }
#endif
`;
export const FACE_FS=`
float mxSh=0.0;
#ifdef MX_HANDS
vec2 mxDq=fwidth(vFz.xy);
if(vFz.z>-0.5&&vCU.z>1.5&&vCU.z<2.5) mxSh=mxFace(diffuseColor.rgb,vColor,mxDq);
#endif
`;
/* the sheen: the brightest light's highlight, as far as that light reaches this point (its shadow takes it away) */
export const FACE_FS_LIGHT=`
#if defined(MX_HANDS) && NUM_DIR_LIGHTS > 0
if(mxSh>0.001){ vec3 sC=vec3(0.0), sD=vec3(0.0,1.0,0.0); float sb=-1.0; for(int i=0;i<NUM_DIR_LIGHTS;i++){ float b=dot(directionalLights[i].color,vec3(1.0)); if(b>sb){ sb=b; sC=directionalLights[i].color; sD=directionalLights[i].direction; } }
  float nl=dot(geometryNormal,sD), nh=max(dot(geometryNormal,normalize(sD+geometryViewDir)),0.0), ex=dot(diffuseColor.rgb*sC,vec3(0.333))*max(nl,0.0)*RECIPROCAL_PI, lit=ex>1e-5?clamp(dot(reflectedLight.directDiffuse,vec3(0.333))/ex,0.0,1.0):0.0;
  reflectedLight.directDiffuse+=sC*(0.10*pow(nh,28.0)+0.025*pow(nh,6.0))*mxSh*lit*smoothstep(0.0,0.15,nl); }
#endif
`;

/* one near man's eyes this frame (r3d-crew-hands.js pose): EY the uniform (4 numbers a row) */
const fr=x=>x-Math.floor(x), cl=(x,a,b)=>x<a?a:x>b?b:x;
export function eyesPose(EY,row,p,dt){ if(!EY||row<0||row>=FACE_N) return;
  let S=p.EYS; const hy=p.hy||0, hp=p.hp||0, d=Math.min(0.1,Math.max(0.001,dt||0.016));
  if(!S) S=p.EYS={gx:0,gy:0,sx:0,sy:0,st:0.4+fr(p.i*0.618034)*1.5,bt:0.8+fr(p.i*0.381966)*3.5,bp:-1,hy,hp,n:(p.i|0)*7+1};
  const vy=(hy-S.hy)/d, vp=(hp-S.hp)/d; S.hy=hy; S.hp=hp;
  /* now and then the eyes go somewhere else for a moment (every 0.5 to 2.7 s) */
  S.st-=d; if(S.st<=0){ S.n++; S.sx=(fr(S.n*0.754877+0.31)-0.5)*0.55; S.sy=(fr(S.n*0.569840+0.17)-0.5)*0.32; S.st=0.5+2.2*fr(S.n*0.410142+0.6); }
  /* they go first where the head is turning (as far as it still has to go), and down to what his hands hold */
  let tx=S.sx+cl(vy*0.30,-0.8,0.8), ty=S.sy-cl(vp*0.30,-0.6,0.6);
  if(p.hx===8) ty=0.65; else if(p.hx===7) ty=0.30; else if(p.fg===0) ty=0.55;
  const k=Math.min(1,d*22); S.gx+=(tx-S.gx)*k; S.gy+=(ty-S.gy)*k;
  /* the blink: every 1.8 to 6 s, and at a big turn of the head; the lid down in 55 ms, up again in 115 */
  S.bt-=d; if(Math.abs(vy)>2.2&&S.bp<0&&S.bt<1.4) S.bt=0;
  if(S.bt<=0&&S.bp<0){ S.bp=0; S.n++; S.bt=1.8+4.2*fr(S.n*0.318310+0.2); }
  let b=0; if(S.bp>=0){ S.bp+=d; const u=S.bp/0.17; b=u<0.33?u/0.33:u<1?1-(u-0.33)/0.67:0; if(u>=1) S.bp=-1; }
  const a=EY.value, o=row*4; a[o]=cl(S.gx,-1,1); a[o+1]=cl(S.gy,-1,1); a[o+2]=b; a[o+3]=cl(-S.gy*0.6,-0.25,0.6);
  if(p.eyO){ a[o]=p.eyO[0]; a[o+1]=p.eyO[1]; a[o+2]=p.eyO[2]; a[o+3]=p.eyO[3]; } }   /* (eyO: a test may ask for a look and a lid) */
