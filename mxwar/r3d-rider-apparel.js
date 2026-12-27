/* MOTOCROSS WAR 3D — THE RIDER'S APPAREL (number 30, part A: real race gear): the skinned rider (r3d-rider-model.js) has no UV map; its vertices carry the rest-pose position and the PART of the outfit (PART.*).
   The fragment shader lays the gear atlas (r3d-gear.js: twelve layouts of printed race gear, as weights of the rider's three colours, white and black, with the folds, seams and shade baked in) on him from those: the
   jersey's front and back from the front and the back, the sleeves, the trouser legs and the boots round their bone, the helmet as a disc seen from the side. ONE texture read a pixel (its own mip level: no seam where two views meet); a second one,
   of the number atlas, only inside the number's box on the back and the chest (it took the place of the number patch's own mesh and draw call). Then dirt that grows (st.mud), from the boots up.
   Two levels: apparel 2 (near riders on the physically based tiers: cloth noise, creases, mud splatter, materials) and apparel 1 (the thin pack and the FIRE TV tier: the same gear, a cheap splatter, a small highlight on helmet, goggles and boots).
   applyApparel(sh, level, kind, G): patches a three.js shader (kind "cloth" = the body, "shell" = the near rider's helmet); G = {gear, gearL, num, numG}: the uniforms. */
import {REG,MAP,NUMB,CELL,COLS,ROWS} from "./r3d-gear.js";

/* what the vertex shader hands the fragment shader */
export const AP_VERT_DECL=`
#ifdef MX_APPAREL
varying vec3 vApP; varying vec4 vApI; varying vec3 vApT; varying vec4 vApA; varying float vApD; varying vec3 vApC; varying vec2 vApN;
#endif
`;
export const AP_VERT_SET=`
#ifdef MX_APPAREL
 vApP=position; vApI=vec4(aFx.w,aInstC.x,aInstC.y,aInstA.x); vApT=aInstA.yzw; vApA=aInstB; vApN=aInstC.zw;
 { float q=aInstD.w; vec3 e=vec3(mod(q,256.0),mod(floor(q/256.0),256.0),floor(q/65536.0))/255.0; vApC=e*e; }   /* (the third colour, packed: r3d-gear.js packRGB) */
 vApD=aFx.w>5.5?aInstD.x:mxBd;   /* (vApD: on the helmet the dirt on the goggle lens 0..1 (brief 82), on the body how far the joint is bent) */
#endif
`;

const f2=n=>{ const t=(+n).toFixed(5); return t; }, v4=r=>"vec4("+r.map(f2).join(",")+")";
const AP_FS_DECL=`
#ifdef MX_APPAREL
varying vec3 vApP; varying vec4 vApI; varying vec3 vApT; varying vec4 vApA; varying float vApD; varying vec3 vApC; varying vec2 vApN; uniform float uTime;
uniform sampler2D uGear; uniform float uGearL; uniform sampler2D uNum; uniform vec3 uNumG;
/* materials per part of the outfit, set while painting: roughness, metalness, sheen, clear coat, how much mud covers it, the highlight of the plain-light tier (strength, sharpness) */
float apRo=-1.0; float apMe=0.0; float apSh=1.0; float apCc=1.0; float apMk=0.0; float apGl=0.0; float apGp=30.0;
float apH(vec3 p){ uvec3 q=uvec3(ivec3(p)+ivec3(32768)); uint h=(q.x*1597334677u)^(q.y*3812015801u)^(q.z*2798796415u); h^=h>>15; h*=2246822519u; h^=h>>13; h*=3266489917u; h^=h>>16; return float(h&16777215u)*5.9604645e-8; }   /* (an INTEGER hash: bit-exact whatever the compiler does with float multiply-adds) */
float apN(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(apH(i),apH(i+vec3(1,0,0)),f.x),mix(apH(i+vec3(0,1,0)),apH(i+vec3(1,1,0)),f.x),f.y),
              mix(mix(apH(i+vec3(0,0,1)),apH(i+vec3(1,0,1)),f.x),mix(apH(i+vec3(0,1,1)),apH(i+vec3(1,1,1)),f.x),f.y),f.z); }
/* the same on a sheet: four corners instead of eight, one multiply each (the plain-light tier) */
float apH2(vec2 p){ uvec2 q=uvec2(ivec2(p)+ivec2(32768)); uint h=(q.x*1597334677u)^(q.y*3812015801u); h^=h>>15; h*=2246822519u; return float((h>>8)&65535u)*1.52590e-5; }
float apN2(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(apH2(i),apH2(i+vec2(1,0)),f.x),mix(apH2(i+vec2(0,1)),apH2(i+vec2(1,1)),f.x),f.y); }
/* round splashes of thrown dirt on a sheet in metres (number 5 work): one splash a cell at most, its centre and size from an integer hash, the 4 nearest cells looked at; the edge is soft over edge metres (3 to 5 mm), the rim of
   the lump lit on its upper side and dark on its lower: x = how much of the pixel is mud, y = 0..1 lit side, z = which kind (wet dark .. dry tan) */
uint apHu(vec2 p){ uvec2 q=uvec2(ivec2(p)+ivec2(32768)); uint h=(q.x*1597334677u)^(q.y*3812015801u); h^=h>>15; h*=2246822519u; h^=h>>13; h*=3266489917u; h^=h>>16; return h; }
vec3 apSplash(vec2 p,float cell,float cover,float rmax,float edge,float seed){
  vec2 g=p/cell+seed*17.3; vec2 i=floor(g), f=g-i; vec2 o=step(vec2(0.5),f)*2.0-1.0; vec3 r=vec3(0.0);
  for(int k=0;k<4;k++){ vec2 d=vec2(float(k&1),float(k>>1))*o; uint h=apHu(i+d);
    float r1=float(h&255u)*0.00392157;
    if(r1<cover){ float rr=float((h>>8)&255u)*0.00392157, rx=float((h>>16)&255u)*0.00392157, ry=float(h>>24)*0.00392157;
      vec2 q=f-d-vec2(0.28+0.44*rx,0.28+0.44*ry); float L=length(q)*cell, rm=rmax*cell*(0.35+0.65*rr)*(1.0+0.13*sin(q.x*cell*430.0+rx*9.0)+0.11*sin(q.y*cell*510.0+ry*7.0));
      float m=smoothstep(rm+0.5*edge,rm-0.5*edge,L);
      if(m>r.x){ r.x=m; r.y=clamp(0.5-0.5*dot(q,vec2(0.6,0.8))*cell/max(rm,1e-4)+0.18*(1.0-L/max(rm,1e-4)),0.0,1.0); r.z=rx; } } }
  return r; }
float apBand(float d,float a,float b,float fw){ return smoothstep(a-fw,a+fw,d)*(1.0-smoothstep(b-fw,b+fw,d)); }
/* one read of the atlas: reg = the region in its cell (px), q = the place in it (0..1), d = atlas px a screen pixel, lay = the layout */
vec4 apTex(vec4 reg,vec2 q,float d,int lay){ vec2 e=min(vec2(0.5*d),reg.zw*0.45), px=reg.xy+clamp(q*reg.zw,e,reg.zw-e)+${f2(CELL)}*vec2(float(lay-(lay/${COLS})*${COLS}),float(lay/${COLS})); return textureLod(uGear,px*vec2(${(1/(CELL*COLS)).toFixed(9)},${(1/(CELL*ROWS)).toFixed(9)}),log2(d)+uGearL); }
/* cloth: the baked folds (what is missing of the four weights) deepen where the joint closes (k > 0) and are pulled flat where it stretches (k < 0) */
vec3 apCloth(vec4 g,vec3 a,vec3 b,vec3 c,float k){ return ((a*g.r+b*g.g+c*g.b)*0.84+vec3(0.70,0.71,0.73)*g.a)*max(0.12,1.0-(1.0-min(1.0,g.r+g.g+g.b+g.a))*k)+vec3(0.0085); }
vec3 apMix(vec4 g,vec3 a,vec3 b,vec3 c){ return (a*g.r+b*g.g+c*g.b)*0.84+vec3(0.70,0.71,0.73)*g.a+vec3(0.0085); }
#endif
`;

/* the main painting: runs right after color_fragment and replaces diffuseColor.rgb; level 2 adds the noise mottling and the mud splatter */
const AP_FS_COLOR=`
#ifdef MX_APPAREL
{
  vec3 P=vApP, T=vApT; vec4 A=vApA; vec3 vc=diffuseColor.rgb; float part=vApI.x, mud=vApI.y; int sty=int(vApI.z+0.5);
  float fw=clamp(fwidth(P.y)*1.2,0.0012,0.02);
  vec3 dPx=dFdx(P), dPy=dFdy(P); float mpp=sqrt(max(length(dPx)*length(dPy),1e-12)), dd=clamp(mpp*210.0,1.0,8.0);   /* metres of the rest pose a pixel -> px of the atlas a pixel */
  vec3 c=vc, C1=T, C2=A.xyz, C3=vApC; int lay=sty&15, hel=(sty>>4)&15, bt=(sty>>8)&3, hp=(sty>>10)&3; float az=abs(P.z); float nA=0.0;
  vec3 HA=hp==0?C1:(hp==1?C2:C3), HB=hp==0?C2:C1, HC=hp==2?C2:C3; float dk=1.0-smoothstep(0.02,0.09,max(max(vc.r,vc.g),vc.b));   /* (the modelled dark parts stay: vents, the padding, the sole) */
  #ifndef MX_APPAREL_HELMET
   if(part<0.5){ bool bk=P.x<0.008; vec2 q=vec2(bk?0.5+P.z/${f2(MAP.JW)}:0.5-P.z/${f2(MAP.JW)},(${f2(MAP.JT)}-P.y)/${f2(MAP.JH)});
     vec4 gJ=apTex(bk?${v4(REG.JB)}:${v4(REG.JF)},q,dd,lay);
     { float sx=P.x-0.008; if(abs(sx)<0.034){ vec2 q2=bk?vec2(0.5-P.z/${f2(MAP.JW)},q.y):vec2(0.5+P.z/${f2(MAP.JW)},q.y); gJ=mix(gJ,apTex(bk?${v4(REG.JF)}:${v4(REG.JB)},q2,dd,lay),0.5*(1.0-abs(sx)/0.034)); } }   /* number 30f: the side seam blends front into back: no hard colour edge */
     c=apCloth(gJ,C1,C2,C3,vApD*(bk?-0.8:2.0));
     vec2 n=bk?vec2(0.5+P.z/${f2(NUMB.BW*2)},(P.y-${f2(NUMB.BY)})/${f2(NUMB.BH)}):vec2(0.5-P.z/${f2(NUMB.FW*2)},(P.y-${f2(NUMB.FY)})/${f2(NUMB.FH)}*${f2(NUMB.FV)});
     if(n.x>0.01&&n.x<0.99&&n.y>0.01&&n.y<(bk?0.99:${f2(NUMB.FV)})){ vec4 t=textureLod(uNum,vec2((vApN.x+n.x)*uNumG.x,1.0-(vApN.y+1.0-n.y)*uNumG.y),log2(max(mpp*uNumG.z*(bk?${f2(1/(NUMB.BW*2))}:${f2(1/(NUMB.FW*2))}),1.0)));
       float fold=0.80+0.20*smoothstep(0.0,0.5,dot(c,vec3(0.5))); c=mix(c,t.rgb*0.80*fold,t.a); nA=smoothstep(0.05,0.55,t.a); }
     apGl=0.030; apGp=7.0; }
   else if(part<1.5){ float lat=az-0.215, a=atan(P.x,lat)*0.1591549+0.5; vec4 gS=apTex(${v4(REG.SL)},vec2(a,(${f2(MAP.ST)}-P.y)/${f2(MAP.SH)}),dd*0.85,lay);
     if(a<0.07||a>0.93){ float t=0.5*(a<0.5?1.0-a/0.07:(a-0.93)/0.07); gS=mix(gS,apTex(${v4(REG.SL)},vec2(a<0.5?a+1.0:a-1.0,(${f2(MAP.ST)}-P.y)/${f2(MAP.SH)}),dd*0.85,lay),t); }   /* number 30f: the sleeve's back seam: the two edges of the picture meet softly */
     if(P.y>0.46){ bool bkS=P.x<0.0; vec2 qj=bkS?vec2(0.5+P.z/${f2(MAP.JW)},(${f2(MAP.JT)}-P.y)/${f2(MAP.JH)}):vec2(0.5-P.z/${f2(MAP.JW)},(${f2(MAP.JT)}-P.y)/${f2(MAP.JH)}); gS=mix(gS,apTex(bkS?${v4(REG.JB)}:${v4(REG.JF)},qj,dd,lay),smoothstep(0.46,0.53,P.y)); }   /* the shoulder cap takes the yoke's colour: it was a white ball with a hard edge */
     c=apCloth(gS,C1,C2,C3,vApD*(P.x>0.0?min(P.x*45.0,1.6):P.x*16.0)); apGl=0.030; apGp=7.0; 
     c*=1.0-0.42*apBand(P.y,0.478,0.500,0.008)*smoothstep(0.0,0.05,az-0.12);   /* number 5: the armhole's seam, a dark sewn line: the shoulder is a sleeve set into a shirt, not a ball */
   }
   else if(part<2.5){ vec2 q=vec2(0.5+(az-0.215)*10.0*(P.z<0.0?-1.0:1.0),(-0.040-P.y)/0.115); vec4 g=apTex(${v4(REG.GL)},q,dd,lay); c=mix(vec3(0.016),apMix(g,C1,C2,C3),smoothstep(0.000,0.010,P.x)); }
   else if(part<3.5){ float a=atan(P.x-0.006,az-0.095)*0.1591549+0.5; if(P.z<0.0&&abs(a-0.5)<0.10) a=1.0-a;   /* (the left leg is the right one's mirror image: the word down the thigh is turned back so that it reads) */
     bool sw=((sty>>12)&1)==1; { float kx=(P.x-0.006)*(P.y>-0.24?18.0:-26.0); c=apCloth(apTex(${v4(REG.PT)},vec2(a,(${f2(MAP.PT)}-P.y)/${f2(MAP.PH)}),dd,lay),sw?C2:C1,sw?C1:C2,C3,clamp(vApD,0.0,1.2)*clamp(kx,-0.7,1.5)); } apGl=0.05; apGp=10.0; }
   else if(part<4.5){ float a=atan(P.x-0.010,az-0.095)*0.1591549+0.5; vec3 W=vec3(0.80,0.81,0.83), K=vec3(0.030,0.031,0.036);
     vec3 m=bt<2?vec3(0.0125,0.0112,0.0112):(bt==2?C3:W), e=bt<2?vec3(0.0065,0.0058,0.0058):(bt==2?W:C2);   /* number 5: boots #1c1a1a, the light buckles and trim are the atlas's white */
     float vk=smoothstep(0.05,0.20,max(max(vc.r,vc.g),vc.b)); c=mix(vc,apMix(apTex(${v4(REG.BT)},vec2(a,(${f2(MAP.BT)}-P.y)/${f2(MAP.BH)}),dd,lay),m,e,C3),vk); apGl=0.16*vk; apGp=26.0; }
   else if(part<5.5){ c=vc;
     if(P.x>0.085&&P.y>0.610&&P.y<0.736&&az<0.105){   /* number 5: THE FACE in the helmet's shade (0.10 to 0.18): cheeks, the tip of the nose with its shadow, a line for the mouth; the window the goggles and the chin bar leave open is 5 cm tall */
       float y=P.y;
       float ridge=smoothstep(0.016,0.003,az)*smoothstep(0.682,0.700,y);                                  /* the bridge of the nose: a light ridge */
       float tip=smoothstep(0.012,0.003,length(vec2(P.z,y-0.679)));                                         /* the tip */
       float nsh=smoothstep(0.034,0.008,az)*smoothstep(0.676,0.666,y)*smoothstep(0.658,0.664,y);         /* the shadow under the nose */
       float cheek=smoothstep(0.026,0.045,az)*smoothstep(0.700,0.676,y)*(1.0-smoothstep(0.070,0.098,az));
       float lips=smoothstep(0.034,0.012,az)*smoothstep(0.657,0.661,y)*smoothstep(0.670,0.662,y);
       float mouth=smoothstep(0.0030,0.0,abs(y-0.6585+0.06*az*az))*smoothstep(0.040,0.020,az);
       vec3 sk=vc*0.62; sk=mix(sk,sk*vec3(1.22,0.90,0.82),cheek*0.6); sk*=1.0+0.55*ridge+0.50*tip; sk=mix(sk,sk*vec3(1.25,0.78,0.72),lips*0.5); sk*=1.0-0.62*nsh; sk=mix(sk,vec3(0.010,0.005,0.005),mouth*0.75);
       sk*=1.0-0.50*smoothstep(0.075,0.100,az);                                   /* the sides turn away into the helmet's shade */
       sk*=mix(1.0,0.45,smoothstep(0.690,0.718,y));                               /* under the goggles' frame: dark */
       sk*=0.55+0.45*smoothstep(0.652,0.670,y);                                   /* over the chin bar: dark */
       c=sk; apRo=0.7; } }
   else
  #endif
   if(part<6.5){ vec3 d=normalize(P-vec3(0.020,0.742,0.0)); float r=sqrt(max(0.0,1.0-abs(d.z))); vec2 q=0.5+0.5*r*normalize(vec2(d.x,-d.y)+1e-5);
     c=mix(apMix(apTex(${v4(REG.HE)},q,dd,hel),HA,HB,HC),vc,dk); apGl=0.95; apGp=120.0; }   /* number 30i: clear lacquer, a hard highlight */
   else if(part<7.5){ c=mix(apMix(apTex(${v4(REG.VI)},vec2(0.5+P.z*4.1,(0.295-P.x)/0.20),dd,hel),HA,HB,HC),vc,dk); apGl=0.30; apGp=44.0; }
   else if(part<8.5){ float a=atan(az,P.x-0.02)*0.3183099; if(P.z>0.0) a=1.0-a; c=apMix(apTex(${v4(REG.ST)},vec2(a,(0.7715-P.y)/0.0405),dd,hel),HA,HB,HC); }
   else if(part<9.5){ float g=clamp((P.y-0.712)/0.075,0.0,1.0); int k=(sty>>5)&3;   /* the lens (number 5): nearly black, a quarter of the team's colour, a tint of the mirror; the horizon it mirrors (dirt below, sky above) and one of SIX reflections a rider has of his own */
     vec3 t=k==0?vec3(0.95,0.34,0.03):(k==1?vec3(0.05,0.30,0.95):(k==2?vec3(0.10,0.75,0.35):vec3(0.90,0.08,0.16))); float b=smoothstep(0.50,0.62,g)*(1.0-smoothstep(0.80,0.98,g)*0.6);
     float zz=P.z*(sty>127?1.0:-1.0), yy=P.y-0.712; int rv=int(fract(vApI.w*0.6180339+0.37)*6.0);
     c=vec3(0.008,0.010,0.015)+C1*0.025+t*(0.012+0.050*g);
     float refl=0.0;
     if(rv==0) refl=b*(0.22+0.30*smoothstep(-0.02,0.09,zz));                                                   /* a hard horizon, sky above */
     else if(rv==1) refl=smoothstep(0.045,0.0,abs(zz*9.0-yy*8.0-0.30))*0.9;                                   /* one long slanting streak */
     else if(rv==2) refl=smoothstep(0.022,0.008,length(vec2(zz-0.040,yy-0.050)))*1.3+smoothstep(0.016,0.006,length(vec2(zz+0.045,yy-0.058)))*0.9;   /* two lamp heads */
     else if(rv==3) refl=smoothstep(0.012,0.0,abs(length(vec2(zz*0.7,yy-0.012))-0.060))*step(0.025,yy)*1.0+0.12*g*g;    /* a bright upper arc */
     else if(rv==4) refl=smoothstep(0.016,0.0,abs(zz+0.062-yy*0.4))*0.9*step(0.0,yy+0.02)+0.10*b;                     /* a vertical glint at the edge */
     else refl=0.16*smoothstep(0.35,1.0,g)*(0.6+0.4*smoothstep(-0.09,0.09,zz))+smoothstep(0.014,0.0,abs(yy-0.056+zz*0.25))*0.55;   /* a soft gradient with a pale band */
     c+=mix(t,vec3(0.9),0.55)*refl*0.62;
     c=mix(c,t*vec3(0.30,0.20,0.14)*0.45+0.012,(1.0-smoothstep(0.52,0.68,g))*0.55*smoothstep(0.0,0.4,g+0.3));   /* the lower half mirrors the dirt */
     c*=1.0-0.65*smoothstep(0.018,0.0,abs(P.z))*(1.0-smoothstep(0.1,0.35,g));   /* the nose cut */
     apGl=1.1; apGp=90.0; }
   else if(part<10.5){ c=mix(apMix(apTex(${v4(REG.CH)},vec2((P.x-0.02)*5.0,(0.702-P.y)*10.0),dd,hel),HA,HB,HC),vc,dk); apGl=0.40; apGp=60.0; }
   else c=mix(mix(vec3(0.020),HB*0.55,0.55),vc,dk);   /* number 30g: the goggle frame in the team's second colour, not grey */
  #ifndef MX_APPAREL_HELMET
   if(part<1.5) c*=mix(1.0,vc.r,0.95); else if(part>2.5&&part<3.5) c*=min(vc.r*2.17,1.0);   /* number 30f: the shade baked into the vertex colours */
   if(part>3.5&&part<4.5) c=mix(c,vec3(0.150,0.100,0.062),0.03+0.10*smoothstep(-0.72,-0.96,P.y));   /* (nobody's boots are clean, not even on the gate) */
  #endif
  float wgt=0.0;   /* how much of it the dirt covers when it is at its most (number 5: boots 60 %, knees 35 %, the back 15 %, the sleeves and the helmet a little) */
  #ifdef MX_APPAREL_HELMET
   wgt=(part>7.5&&part<9.5)?0.05:((part>9.5&&part<10.5)||(part>6.5&&part<7.5))?0.26:0.14;
  #else
   if(part<0.5) wgt=(1.0-smoothstep(0.04,0.50,P.y))*mix(0.07,0.24,step(P.x,0.0))+0.04;
   else if(part<1.5) wgt=(1.0-smoothstep(-0.05,0.26,P.y))*0.16+0.05;
   else if(part<2.5) wgt=0.26;
   else if(part<3.5) wgt=mix(0.10,0.46,smoothstep(-0.18,-0.58,P.y))*mix(0.55,1.0,smoothstep(-0.02,0.04,P.x))+0.20*apBand(P.y,-0.56,-0.35,0.04);
   else if(part<4.5) wgt=0.60+0.20*smoothstep(-0.60,-0.95,P.y);
   else wgt=0.15;
  #endif
  #ifdef MX_APPAREL_HI
   float nz=0.6*apN(P*vec3(26.0,34.0,26.0)+vApI.w*1.7)+0.4*apN(P*82.0+3.1);
   c*=0.90+0.20*nz;                                                              /* the cloth's mottling */
  #endif
  { /* round splashes on a sheet in metres: big lumps 6 cm apart, small ones 2.6 cm apart that melt into a tint with the distance; a little dry dust on top; none on the number (10 % at most) */
   vec2 sp;
   #ifdef MX_APPAREL_HELMET
    sp=vec2(atan(P.x-0.02,P.z)*0.14,P.y);
   #else
    { float zc=part<0.5?0.0:(part<2.5?sign(P.z)*0.215:sign(P.z)*0.095); sp=vec2(atan(P.x-0.006,(P.z-zc)*(part<0.5?1.0:sign(P.z)))*(part<0.5?0.17:(part<2.5?0.058:0.085)),P.y); }
   #endif
   float cvr=clamp(mud*1.25,0.0,1.0)*wgt*(1.0-0.92*nA), mk=0.0;
   if(cvr>0.004){ float w2=smoothstep(1.3,2.4,0.026/mpp);
     vec3 s1=apSplash(sp,0.062,cvr*1.35,0.50,max(0.004,mpp*0.9),vApI.w), s2=apSplash(sp,0.026,cvr*1.35,0.50,max(0.003,mpp*0.9),vApI.w+4.0);
     s2.x*=w2; vec3 s=s1.x>=s2.x?s1:s2; mk=s.x;
     vec3 mc=mix(vec3(0.062,0.036,0.018),vec3(0.20,0.135,0.075),smoothstep(0.35,1.0,s.z));
     mc*=0.55+0.95*s.y; mc=mix(mc,vec3(0.10,0.062,0.032),(1.0-w2)*0.5);
     c=mix(c,mc,mk*0.95);
     float film=(1.0-w2)*cvr*0.45; c=mix(c,vec3(0.10,0.062,0.032),film*(1.0-mk)); mk=max(mk,film*0.8); }
   #ifndef MX_APPAREL_HELMET
    if(part>1.5&&part<4.5||part<0.5){ float dc=(part>3.5?0.15:(part>2.5?0.10:0.04)); vec3 sd=apSplash(sp,0.03,dc*(1.0-0.9*nA),0.42,max(0.004,mpp),vApI.w+9.0); c=mix(c,vec3(0.30,0.235,0.165)*(0.6+0.5*sd.y),sd.x*0.55*(1.0-mk)); }
   #else
    if(part>6.5&&part<8.5){ vec3 sd=apSplash(sp,0.05,0.12,0.45,max(0.004,mpp),vApI.w+9.0); c=mix(c,vec3(0.30,0.235,0.165)*(0.6+0.5*sd.y),sd.x*0.45*(1.0-mk)); }
   #endif
   apMk=mk; }
  #ifdef MX_APPAREL_HI
   #ifdef MX_APPAREL_HELMET
    if(part>8.5&&part<9.5){ apRo=0.07; apMe=0.9; apCc=0.0;   /* the goggle lens: a mirror that catches the floodlight banks */
     /* brief 82 THE DIRT ON THE LENS (vApD 0..1, r3d-fx.js: the roost thrown at him): speckle first, then splatter that runs together into a film, a dusty haze over it all; every bit of it is matte */
     float ld=vApD;
     if(ld>0.004){ float n1=apN(P*vec3(190.0,230.0,190.0)+vApI.w*2.3), n2=apN(P*vec3(520.0,520.0,520.0)+7.7), n3=apN(P*vec3(60.0,70.0,60.0)+vApI.w*0.9), spk=0.45*n1+0.25*n2+0.30*n3;
      float cov=smoothstep(0.98-ld*0.80,1.06-ld*0.80,spk+0.10*ld), hz=smoothstep(0.04,0.85,ld)*0.62;
      vec3 dc=mix(vec3(0.095,0.060,0.032),vec3(0.26,0.185,0.115),smoothstep(0.35,0.85,n2)*0.8+0.2*ld);
      float m=clamp(max(cov*0.94,hz),0.0,0.96); c=mix(c,dc,m); apMk=max(apMk,m); } }
    else if(part>7.5&&part<8.5){ apRo=0.86; apCc=0.0; }      /* the strap: woven elastic */
    else if(part>10.5){ apRo=0.52; apCc=0.2; }               /* the goggles' frame: moulded rubber */
   #else
    if(part<1.5) apRo=0.88;                                  /* jersey and sleeves: knit polyester */
    else if(part<2.5){ apRo=0.62; apSh=0.3; }                /* gloves: a synthetic-leather palm, a mesh back */
    else if(part<3.5){ float kp=apBand(P.y,-0.545,-0.330,fw)*smoothstep(-0.005,0.03,P.x); apRo=mix(0.80,0.46,kp); apSh=1.0-0.85*kp; }   /* pants: heavy nylon, leather knee panels */
    else if(part<4.5){ float vk=max(max(vc.r,vc.g),vc.b); apRo=mix(0.92,0.40,smoothstep(0.05,0.20,vk)); apSh=0.0; }                        /* boots: moulded plastic and leather on a rubber sole */
   #endif
  #else
   #ifdef MX_APPAREL_HELMET
    if(part>8.5&&part<9.5){ float k=clamp(vApD*0.92+smoothstep(0.1,0.8,vApD)*0.2,0.0,0.88); c=mix(c,vec3(0.17,0.115,0.07)+0.05*vApD,k); apMk=k; }   /* brief 82: the lens under dirt, flat */
   #endif
  #endif
  diffuseColor.rgb=c;
}
#endif
`;

/* the materials (level 2, physically based tiers): roughness / metalness per part and mud, then the sheen and the clear coat (lights_physical_fragment) */
const AP_FS_ROUGH=`
#if defined(MX_APPAREL) && defined(MX_APPAREL_HI)
 roughnessFactor=mix(apRo<0.0?roughnessFactor:apRo,0.93,apMk); metalnessFactor=mix(max(metalnessFactor,apMe),0.0,apMk);
#endif
`;
const AP_FS_PHYS=`
#if defined(MX_APPAREL) && defined(MX_APPAREL_HI)
 #ifdef USE_SHEEN
  material.sheenColor*=apSh*(1.0-apMk);
 #endif
 #ifdef USE_CLEARCOAT
  material.clearcoat*=apCc*(1.0-apMk);
 #endif
#endif
`;

/* the plain-light tier (the Fire TV): a small highlight of the key light on what shines (helmet, lens, visor, boots, a breath of it on nylon) and a thin light edge against the dark stands */
const AP_FS_GLOSS=`
#if defined(MX_APPAREL) && !defined(MX_APPAREL_HI)
{ vec3 aV=normalize(vViewPosition); float nv=clamp(dot(normal,aV),0.0,1.0), fr=1.0-nv; fr*=fr*fr;
 #if NUM_DIR_LIGHTS > 0
  vec3 aH=normalize(directionalLights[0].direction+aV); totalEmissiveRadiance+=directionalLights[0].color*(pow(max(dot(normal,aH),0.0),apGp)*apGl*0.34*(1.0-apMk));
 #endif
 totalEmissiveRadiance+=(diffuseColor.rgb*0.85+vec3(0.040,0.044,0.054)*(1.0+4.0*apGl))*fr*(1.0-0.7*apMk)*(1.0+0.6*smoothstep(0.0,0.7,normal.y)); }   /* number 30i: a brighter rim on shoulders, helmet and what faces up (light from low behind) */
#endif
`;

/* creases: a bump of the normal from a smooth height in the rest pose (the screen derivatives do the rest); jersey, sleeves and pants only */
const AP_FS_BUMP=`
#if defined(MX_APPAREL) && !defined(MX_APPAREL_HELMET)
{
  vec3 q=vApP;   /* number 30f: the folds are on the Fire TV tier too (they were physically based tiers only) */ float part=vApI.x;
  /* milestone 2: the folds MOVE with the wind of speed (vApA.w: 0 standing .. 1 at 16 m/s): a ripple runs back over the loose jersey and the sleeves */
  /* (the time phase is the same over the whole rider: a phase that varied over the surface, times the clock, made sub-pixel stripes that sparkled; the looseness mixes a
     still fold with the moving one instead) */
  float wnd=clamp(vApA.w,0.0,1.0), loose=(part<0.5?(1.0-smoothstep(0.05,0.30,q.y)):(part<1.5?0.7:0.25)), tph=mod(uTime*(2.0+9.0*wnd)*wnd,6.2831853), mv=loose*wnd;
  float a1=dot(q,vec3(9.0,33.0,13.0))+2.4*sin(dot(q,vec3(21.0,7.0,27.0))+vApI.w), a2=dot(q,vec3(37.0,15.0,-23.0))+1.7+vApI.w*0.6;
  float f1=mix(sin(a1),sin(a1+tph),mv);
  float f2=mix(sin(a2),sin(a2-tph*1.3),mv);
  float cloth=(part<1.5||(part>2.5&&part<3.5))?1.0:0.0;
  float a3=dot(q,vec3(4.0,12.0,-6.0))+1.9*sin(dot(q,vec3(9.0,3.0,11.0))+vApI.w*0.7), f3=mix(sin(a3),sin(a3+tph*0.6),mv*0.7);   /* rider close-up: a slow, deep fold family over the two fine ones: the cloth hangs in real folds, not a ripple */
  float bend=clamp(vApD,0.0,1.2)*(part<2.5?1.0:0.6);
  float amp=0.0100*cloth*(1.0-0.75*step(0.5,part)*step(part,1.5)*smoothstep(0.40,0.50,q.y))*(part<0.5?(1.0+1.2*(1.0-smoothstep(0.0,0.22,q.y))):1.0)*(1.0+0.45*wnd*loose)*(1.0+0.5*bend);
  float h=amp*(0.50*f1+0.28*f2+0.46*f3);
  diffuseColor.rgb*=1.0+cloth*(0.22*(h/0.0100)+0.0)*(1.0-0.5*step(0.5,part));   /* the cavities of the folds are darker, the ridges catch more: contrast the lights alone do not give */
  vec3 sp=-vViewPosition; vec3 dX=dFdx(sp), dY=dFdy(sp); vec3 R1=cross(dY,normal), R2=cross(normal,dX);
  float det=dot(dX,R1)*faceDirection; vec3 grad=sign(det)*(dFdx(h)*R1+dFdy(h)*R2);
  vec3 nb=abs(det)*normal-grad; float nl=length(nb); if(nl>1e-12) normal=nb/nl;   /* (never normalize a zero vector: a grazing pixel gave NaN) */
}
#endif
`;

/* patch a skin material's shader for the apparel: level 1 flat panels, 2 + noise / creases / mud (kind "shell" = the helmet) */
export function applyApparel(sh,level,kind,G){
  sh.uniforms.uGear=G.gear; sh.uniforms.uGearL=G.gearL; sh.uniforms.uNum=G.num; sh.uniforms.uNumG=G.numG;
  const hi=level>=2, helmet=kind==="shell", defs="#define MX_APPAREL\n"+(hi?"#define MX_APPAREL_HI\n":"")+(helmet?"#define MX_APPAREL_HELMET\n":"");
  sh.vertexShader=defs+sh.vertexShader;
  let fs=defs+sh.fragmentShader;
  fs=fs.replace("#include <common>","#include <common>\n"+AP_FS_DECL);
  fs=fs.replace("#include <color_fragment>","#include <color_fragment>\n"+AP_FS_COLOR);
  fs=fs.replace("#include <normal_fragment_maps>","#include <normal_fragment_maps>\n"+AP_FS_BUMP);
  fs=fs.replace("#include <metalnessmap_fragment>","#include <metalnessmap_fragment>\n"+AP_FS_ROUGH);
  fs=fs.replace("#include <lights_physical_fragment>","#include <lights_physical_fragment>\n"+AP_FS_PHYS);
  fs=fs.replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\n"+AP_FS_GLOSS);
  sh.fragmentShader=fs;
}
