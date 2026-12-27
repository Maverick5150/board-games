/* MOTOCROSS WAR 3D — THE RIDER'S APPAREL (number 30, part A: real race gear): the skinned rider (r3d-rider-model.js) has no UV map; its vertices carry the rest-pose position and the PART of the outfit (PART.*).
   The fragment shader lays the gear atlas (r3d-gear.js: twelve layouts of printed race gear, as weights of the rider's three colours, white and black, with the folds, seams and shade baked in) on him from those: the
   jersey's front and back from the front and the back, the sleeves, the trouser legs and the boots round their bone, the helmet as a disc seen from the side. ONE texture read a pixel (its own mip level: no seam where two views meet); a second one,
   of the number atlas, only inside the number's box on the back and the chest (it took the place of the number patch's own mesh and draw call). Then dirt that grows (st.mud), from the boots up.
   Two levels: apparel 2 (near riders on the physically based tiers: cloth noise, creases, mud splatter, materials) and apparel 1 (the thin pack and the FIRE TV tier: the same gear, a cheap splatter, a small highlight on helmet, goggles and boots).
   applyApparel(sh, level, kind, G): patches a three.js shader (kind "cloth" = the body, "shell" = the near rider's helmet); G = {gear, gearL, num, numG}: the uniforms. */
import {REG,MAP,NUMB,CELL,COLS,ROWS} from "./r3d-gear.js";
import {CLOTH_R} from "./r3d-rider-cloth.js";   /* the cloth package: the folds, seams and flutter baked from a cloth simulation (one sheet under every layout) */
import {PRINT_GLSL,printHook} from "./r3d-crisp.js";   /* crystal clear surfaces: the near print (the three biggest riders' numbers at twice the fineness) */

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
uniform sampler2D uWords; uniform sampler2D uGear; uniform float uGearL; uniform sampler2D uNum; uniform vec3 uNumG; uniform sampler2D uGearH; uniform vec3 uGearHR; int apHi=-1;   /* (the faces package, 19e: a close rider's own cell at twice the fineness, r3d-riders.js fineStep) */
${PRINT_GLSL}
/* materials per part of the outfit, set while painting: roughness, metalness, sheen, clear coat, how much mud covers it, the highlight of the plain-light tier (strength, sharpness) */
float apRo=-1.0; float apMe=0.0; float apSh=1.0; float apCc=1.0; float apMk=0.0; float apGl=0.0; float apGp=30.0;
float apSd=1.0, apRm=1.0, apFf=0.0; vec4 apLz=vec4(0.0); vec3 apLt=vec3(1.0);   /* (the faces package: apSd how much of the direct light reaches it (the face in the helmet's shade), apLz what a lens mirrors: sky, ground, the shining things, apLt its tint) */
float apH(vec3 p){ uvec3 q=uvec3(ivec3(p)+ivec3(32768)); uint h=(q.x*1597334677u)^(q.y*3812015801u)^(q.z*2798796415u); h^=h>>15; h*=2246822519u; h^=h>>13; h*=3266489917u; h^=h>>16; return float(h&16777215u)*5.9604645e-8; }   /* (an INTEGER hash: bit-exact whatever the compiler does with float multiply-adds) */
float apN(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(apH(i),apH(i+vec3(1,0,0)),f.x),mix(apH(i+vec3(0,1,0)),apH(i+vec3(1,1,0)),f.x),f.y),
              mix(mix(apH(i+vec3(0,0,1)),apH(i+vec3(1,0,1)),f.x),mix(apH(i+vec3(0,1,1)),apH(i+vec3(1,1,1)),f.x),f.y),f.z); }
/* the same on a sheet: four corners instead of eight, one multiply each (the plain-light tier) */
float apH2(vec2 p){ uvec2 q=uvec2(ivec2(p)+ivec2(32768)); uint h=(q.x*1597334677u)^(q.y*3812015801u); h^=h>>15; h*=2246822519u; return float((h>>8)&65535u)*1.52590e-5; }
float apN2(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(apH2(i),apH2(i+vec2(1,0)),f.x),mix(apH2(i+vec2(0,1)),apH2(i+vec2(1,1)),f.x),f.y); }
float apNm=0.0;   /* 1 inside the number's box: the dirt keeps off it (at most a tenth is covered) */
vec3 apH3(vec2 c){ uvec2 q=uvec2(ivec2(c)+ivec2(32768)); uint h=(q.x*1597334677u)^(q.y*3812015801u); h^=h>>15; h*=2246822519u; h^=h>>13; h*=3266489917u; h^=h>>16; return vec3(float(h&1023u),float((h>>10)&1023u),float((h>>20)&1023u))*(1.0/1023.0); }
/* one layer of ROUND splashes: a cell holds one drop (probability dens, radius up to rmax of the cell) with an edge soft = a few mm; returns (cover, how much of the drop faces the light) */
vec2 apSpl(vec2 p,float dens,float rmax,float soft){ float aa=0.45*(abs(dFdx(p.x))+abs(dFdy(p.x))+abs(dFdx(p.y))+abs(dFdy(p.y))); vec2 i=floor(p); vec3 h=apH3(i); if(h.z>=dens) return vec2(0.0);
  float r=rmax*(0.42+0.58*h.z/max(dens,1e-3)), s=max(soft,aa); vec2 d=p-(i+vec2(rmax)+(1.0-2.0*rmax)*h.xy);
  return vec2(1.0-smoothstep(r-s,r+s,length(d)),clamp(0.5+0.6*dot(d,vec2(-0.5,0.85))/max(r,1e-3),0.0,1.0)); }
float apBand(float d,float a,float b,float fw){ return smoothstep(a-fw,a+fw,d)*(1.0-smoothstep(b-fw,b+fw,d)); }
/* team H1, THE NEW HELMET (r3d-helmet.js marks its parts with .25): the lens is a coloured MIRROR (gold-rainbow, gold-green, red-orange, hot pink-violet, ice blue, silver-smoke), one per rider; apMr is what it throws back (emissive) */
vec3 apMr=vec3(0.0);
const vec3 apLP[24]=vec3[24](vec3(1.00,0.72,0.12),vec3(0.35,0.85,0.28),vec3(0.55,0.30,0.90),vec3(0.98,0.35,0.66),
  vec3(0.86,0.70,0.10),vec3(0.44,0.64,0.14),vec3(0.30,0.46,0.14),vec3(0.70,0.62,0.18),
  vec3(1.00,0.10,0.04),vec3(1.00,0.42,0.05),vec3(0.95,0.14,0.10),vec3(1.00,0.58,0.10),
  vec3(1.00,0.25,0.58),vec3(0.88,0.15,0.84),vec3(0.52,0.20,0.98),vec3(1.00,0.72,0.25),
  vec3(0.55,0.86,1.00),vec3(0.22,0.68,0.96),vec3(0.18,0.92,0.86),vec3(0.78,0.96,1.00),
  vec3(0.82,0.84,0.88),vec3(0.46,0.50,0.58),vec3(0.72,0.74,0.80),vec3(0.30,0.33,0.40));
vec3 apVentEdge(vec3 c,float d,float fq){ /* a vent seen with depth: a light lip on the outside, a dark inner wall right behind it */
  float lip=smoothstep(-0.0042-fq,-0.0042+fq,d)*(1.0-smoothstep(-0.0012-fq,-0.0012+fq,d)); float wall=smoothstep(-fq,fq,d)*(1.0-smoothstep(0.0022,0.0022+fq*2.0,d));
  c=mix(c,c*0.35+vec3(0.20),lip*0.65); return mix(c,vec3(0.004),wall*0.8); }
float apGl2(float h,float n){ return fract(sin(h*127.1+n*311.7)*43758.5453); }
vec3 apPal(int p,float t){ t=clamp(t,0.0,0.999)*3.0; int i=int(t); float f=t-float(i); f=f*f*(3.0-2.0*f); return mix(apLP[p*4+i],apLP[p*4+i+1],f); }
/* one read of the atlas: reg = the region in its cell (px), q = the place in it (0..1), d = atlas px a screen pixel, lay = the layout */
vec4 apTex(vec4 reg,vec2 q,float d,int lay){ vec2 e=min(vec2(0.5*d),reg.zw*0.45), r=reg.xy+clamp(q*reg.zw,e,reg.zw-e);
  if(apHi>=0) return textureLod(uGearH,(r+vec2(${f2(CELL)}*float(apHi),0.0))*vec2(${(1/(CELL*3)).toFixed(9)},${(1/CELL).toFixed(9)}),log2(d)+1.0);
  vec2 px=r+${f2(CELL)}*vec2(float(lay-(lay/${COLS})*${COLS}),float(lay/${COLS})); return textureLod(uGear,px*vec2(${(1/(CELL*COLS)).toFixed(9)},${(1/(CELL*ROWS)).toFixed(9)}),log2(d)+uGearL); }
/* cloth: the baked folds (what is missing of the four weights) deepen where the joint closes (k > 0) and are pulled flat where it stretches (k < 0) */
vec3 apCloth(vec4 g,vec3 a,vec3 b,vec3 c,float k){ return ((a*g.r+b*g.g+c*g.b)*0.84+vec3(0.70,0.71,0.73)*g.a)*max(0.12,1.0-(1.0-min(1.0,g.r+g.g+g.b+g.a))*k)+vec3(0.0085); }
vec3 apMix(vec4 g,vec3 a,vec3 b,vec3 c){ return (a*g.r+b*g.g+c*g.b)*0.84+vec3(0.70,0.71,0.73)*g.a+vec3(0.0085); }
/* THE CLOTH (r3d-rider-cloth.js): the sheet's normal in the part's own (u, v) (x along u, y along v) and its light / dark (z); the frame it turns in (d view position / du, / dv); how much of it applies; the knit near the lens */
uniform sampler2D uCloth; uniform vec4 uClothG;
vec3 apCN=vec3(0.0), apCU=vec3(0.0), apCV=vec3(0.0); float apCW=0.0; vec2 apKn=vec2(0.0);
/* one read: R = the region (0..1 of the sheet), q = (u, v) in it, gu / gv = d(u, v) / d(rest position) (exact: no seam where u wraps, the right mip level) */
vec3 apClothAt(vec4 R,vec2 q,vec3 gu,vec3 gv,vec3 dPx,vec3 dPy){ vec2 sq=R.xy+clamp(q,vec2(0.002),vec2(0.998))*R.zw, gx=vec2(dot(gu,dPx),dot(gv,dPx))*R.zw, gy=vec2(dot(gu,dPy),dot(gv,dPy))*R.zw; return textureGrad(uCloth,sq,gx,gy).rgb*2.0-1.0; }
/* the frame: the view position's change against the change of (u, v) over the pixel (the folds themselves come from the sheet, pixel by pixel: no 2 x 2 squares) */
void apFrame(vec3 gu,vec3 gv,vec3 dPx,vec3 dPy,vec3 ex,vec3 ey){ float a=dot(gu,dPx), b=dot(gv,dPx), c=dot(gu,dPy), d=dot(gv,dPy), det=a*d-b*c;
  if(abs(det)<1e-16){ apCW=0.0; return; } apCU=(d*ex-b*ey)/det; apCV=(a*ey-c*ex)/det; }
#endif
`;

/* the main painting: runs right after color_fragment and replaces diffuseColor.rgb; level 2 adds the noise mottling and the mud splatter */
const AP_FS_COLOR=`
#ifdef MX_APPAREL
{
  vec3 P=vApP, T=vApT; vec4 A=vApA; vec3 vc=diffuseColor.rgb; float part=vApI.x, mud=vApI.y; int sty=int(vApI.z+0.5);
  apHi=abs(uGearHR.x-vApI.w)<0.5?0:(abs(uGearHR.y-vApI.w)<0.5?1:(abs(uGearHR.z-vApI.w)<0.5?2:-1));
  float fw=clamp(fwidth(P.y)*1.2,0.0012,0.02);
  vec3 dPx=dFdx(P), dPy=dFdy(P), dEx=dFdx(-vViewPosition), dEy=dFdy(-vViewPosition); float mpp=sqrt(max(length(dPx)*length(dPy),1e-12)), dd=clamp(mpp*210.0,1.0,8.0);   /* metres of the rest pose a pixel -> px of the atlas a pixel */
  vec3 c=vc, C1=T, C2=A.xyz, C3=vApC; int lay=sty&15, hel=(sty>>4)&15, bt=(sty>>8)&3, hp=(sty>>10)&3; float az=abs(P.z);
  vec3 HA=hp==0?C1:(hp==1?C2:C3), HB=hp==0?C2:C1, HC=hp==2?C2:C3; float dk=1.0-smoothstep(0.02,0.09,max(max(vc.r,vc.g),vc.b));   /* (the modelled dark parts stay: vents, the padding, the sole) */
  bool nh=fract(part)>0.1;   /* (team H1: the new helmet's parts are painted here, by distance formulas in the shell's own frame: designs in the rider's three colours, a mirror lens, a patterned strap) */
  if(nh){
   vec3 lp=P-vec3(0.020,0.742,0.0); float lx=lp.x, ly=lp.y, lz=abs(lp.z), fq=clamp(fwidth(ly)*1.4,0.0007,0.02); int bd=hel&3, ac=(hel>>2)&3;
   if(part<5.6){ c=vc; apGl=0.9; apGp=80.0; }   /* screws, posts, the buckle: bare metal */
   else if(part<6.6){
    int la=int(mod(floor(fract(vApI.w*5.17+0.2)*5.0),5.0)); vec3 LC=la==0?vec3(1.0,0.85,0.05):(la==1?vec3(0.10,1.0,0.35):(la==2?vec3(1.0,0.35,0.02):(la==3?vec3(0.10,0.85,1.0):vec3(1.0,0.10,0.55))));   /* the loud accent: one per rider */
    float slp=bd==0?0.40:(bd==1?-0.35:(bd==2?0.55:-0.55)), off=bd<2?0.015:-0.030;
    float cs=ly+slp*lx-off+0.012*sin(lx*28.0+float(bd)*1.7);   /* the swoosh: a wavy diagonal from the chin side to the back */
    float sw1=0.042-abs(cs), sw2=0.007-abs(cs-0.056);
    float blk=min(0.052-lz*(1.0+0.25*float(ac)),min(lx+0.118,0.045+0.30*ly-lx))*smoothstep(0.018,0.040,ly);   /* the block over the crown */
    float stp=0.0095-abs(ly+0.062+0.10*lx);   /* the contrast stripe along the lower edge */
    float pnl=min(0.072-abs(lx-0.027),0.032-abs(lz-0.040))*smoothstep(0.040,0.056,ly);   /* black panels round the vents */
    vec3 bc=ac==0?LC:(ac==1?HC:(ac==2?HB*0.35:LC)), sc=ac<2?vec3(0.02):LC;
    c=mix(HA,HB,smoothstep(-fq,fq,sw1)); c=mix(c,(ac==1?LC:HC),smoothstep(-fq,fq,sw2)); c=mix(c,bc,smoothstep(-fq,fq,blk)); c=mix(c,sc,smoothstep(-fq,fq,stp)); c=mix(c,vec3(0.014),smoothstep(-fq,fq,pnl));
    float eA=0.0;
    float cr=1.0-smoothstep(0.0016,0.0016+fq*2.0,abs(ly+0.22*(lx-0.03)-0.052)); float cl=1.0-smoothstep(0.0016,0.0016+fq*2.0,abs(ly+0.22*(lx-0.03)-0.0615)); c=mix(c,c*0.5+vec3(0.28),cl*0.55*smoothstep(0.085,0.10,lz)*smoothstep(-0.12,-0.06,lx)*(1.0-smoothstep(0.05,0.09,lx))); c=mix(c,c*0.30,cr*smoothstep(0.085,0.10,lz)*smoothstep(-0.12,-0.06,lx)*(1.0-smoothstep(0.05,0.09,lx)));   /* the crease from the screw back and down */
    float sl=min(0.0475-abs(lx-0.027),0.0065-abs(lz-0.040)); float sd2=min(sl,ly-0.052); float sv=smoothstep(-fq,fq,sd2)*smoothstep(0.050,0.075,ly); { float mh=0.5+0.5*sin(lx*1100.0)*sin(ly*1100.0+lz*300.0); c=apVentEdge(c,sd2,fq); c=mix(c,vec3(0.014)+vec3(0.03)*mh,sv); }   /* the scooped vents beside the spine: dark mesh */
    float rs=min(0.030-abs(lz-0.040),0.0070-abs(ly+0.083)); float rsm=smoothstep(-0.115,-0.135,lx); c=apVentEdge(c,rs-1.0*(1.0-rsm),fq); c=mix(c,vec3(0.012),smoothstep(-fq,fq,rs)*rsm);   /* the two slots under the tail */
    { int wr=int(mod(floor(fract(vApI.w*9.31+0.17)*8.0),8.0)); vec3 ink=dot(c,vec3(0.33))>0.5?vec3(0.02):vec3(1.0);
      if(lz>0.100){ vec2 wq=vec2((lx*sign(lp.z)+0.075)/0.130,(ly+0.073)/0.034); if(wq.x>0.0&&wq.x<1.0&&wq.y>0.0&&wq.y<1.0){ vec4 wt=textureLod(uWords,vec2((float(wr&1)+wq.x)*0.5,1.0-(float(wr>>1)+1.0-wq.y)*0.25),log2(max(mpp*600.0,1.0))); c=mix(c,ink,wt.a*0.95); } }   /* one of the game's own sponsor names, on both sides under the strap */
      { vec2 n=vec2(0.5+lp.z/0.115,0.30+0.65*(ly-0.040)/0.058); if(lx<-0.045&&ly>0.040&&n.x>0.01&&n.x<0.99&&n.y>0.01&&n.y<0.99){ vec4 t=textureLod(uNum,vec2((vApN.x+n.x)*uNumG.x,1.0-(vApN.y+1.0-n.y)*uNumG.y),log2(max(mpp*uNumG.z/0.115,1.0))); c=mix(c,t.rgb,t.a); } }   /* the race number on the back */
      if(lz>0.100){ vec2 n=vec2(0.5+(lx*sign(lp.z)-0.062)/0.036,0.30+0.65*(ly+0.040)/0.034); if(lx>0.040&&lx<0.080&&ly>-0.040&&ly<-0.006&&n.x>0.01&&n.x<0.99&&n.y>0.01&&n.y<0.99){ vec4 t=textureLod(uNum,vec2((vApN.x+n.x)*uNumG.x,1.0-(vApN.y+1.0-n.y)*uNumG.y),log2(max(mpp*uNumG.z/0.036,1.0))); c=mix(c,t.rgb,t.a); } } }   /* and small on each side */
    { float fr=pow(1.0-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.0,1.0),3.0); apMr+=vec3(0.55,0.65,0.85)*fr*0.20; }   /* edge light */
    c=mix(c,vc,dk); apGl=0.95; apGp=120.0; }
   else if(part<7.6){
    float chv=smoothstep(-fq,fq,(lx-0.150)-1.10*lz);
    c=HA; if(bd==0||bd==2) c=mix(c,HB,chv); else if(bd==1) c=mix(c,HB,smoothstep(-fq,fq,0.034-lz)); else c=mix(c,HB,smoothstep(-fq,fq,lx-0.185));
    c=mix(c,HC,apBand(lz,0.013,0.021,fq)*step(0.5,float(ac&1))+apBand(lx,0.190,0.197,fq)*step(0.5,float(ac>>1)));
    c*=1.0-0.45*(apBand(lz,0.0285,0.0315,fq)+apBand(lz,0.0605,0.0635,fq));   /* the two ribs' edges */
    c*=1.0+0.35*(apBand(lz,0.0255,0.0285,fq)+apBand(lz,0.0575,0.0605,fq));
    { vec2 wq=vec2((lp.z+0.062)/0.124,(lx-0.150)/0.030+0.5); int wr2=int(mod(floor(fract(vApI.w*4.77+0.53)*8.0),8.0)); if(wq.x>0.0&&wq.x<1.0&&wq.y>0.0&&wq.y<1.0&&lx>0.150){ vec4 wt=textureLod(uWords,vec2((float(wr2&1)+wq.x)*0.5,1.0-(float(wr2>>1)+1.0-wq.y)*0.25),log2(max(mpp*600.0,1.0))); c=mix(c,dot(c,vec3(0.33))>0.5?vec3(0.02):vec3(1.0),wt.a*0.9); } }   /* a sponsor name across the visor */
    { float dsl=min(abs(lz),min(abs(lz-0.045),abs(lz+0.045))), sd3=min(0.0065-dsl,0.016-abs(lx-0.135)); c=apVentEdge(c,sd3,fq); c=mix(c,vec3(0.006),smoothstep(-fq,fq,sd3)*step(0.0,0.5)); }   /* the three dark slots at the visor's root */
    { float fr=pow(1.0-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.0,1.0),3.0); apMr+=vec3(0.55,0.65,0.85)*fr*0.20; }
    c=mix(c,vc,dk); apGl=0.35; apGp=44.0; }
   else if(part<8.6){
    float ang=atan(lp.z,lx), us=ang*0.08, vs=(ly-0.008)/0.0225; int sp=int(mod(floor(fract(vApI.w*0.377+0.31)*8.0),8.0));
    vec3 SA=HB, SB=vec3(0.030,0.030,0.036), SC=HC; vec3 s=SB;
    if(sp==0){ float mA=apBand(fract(us/0.018),0.0,0.5,0.03), mB=apBand(fract(vs*1.5+0.25),0.0,0.38,0.04); s=mix(SB,SA,mA*0.8); s=mix(s,SC,mB*0.65); s=mix(s,SA*1.15,mA*mB); }
    else if(sp==1){ float w=sin(us*220.0+3.0*sin(vs*2.2+us*40.0)); s=mix(SB,SA,smoothstep(-0.15,0.15,w)); }
    else if(sp==2){ s=mix(SB,SA,mod(floor(us/0.012)+floor(vs*1.9+10.0),2.0)); }
    else if(sp==3){ s=mix(SB,SA,smoothstep(0.46,0.54,fract(us/0.020+vs*0.5))); }
    else if(sp==4){ s=SA; s=mix(s,SB,apBand(abs(vs),0.0,0.30,0.04)); s=mix(s,SC,apBand(abs(vs),0.74,0.88,0.04)); }
    else if(sp==5){ float cl=floor(us/0.014), h=fract(sin(cl*12.9898)*43758.5); s=mix(SB,SA,step(0.30,h)*step(abs(vs)-0.15-0.7*h,0.0)); s=mix(s,SC,step(0.82,h)*step(abs(vs),0.9)); }
    else if(sp==6){ float f=fract(us/0.030+vs*0.6); s=f<0.42?SA:(f<0.56?SC:SB); }
    else { s=mix(SB,SA,apBand(abs(vs),0.12,0.62,0.04)); s=mix(s,SC,apBand(abs(vs),0.70,0.84,0.04)); }
    float pa=apBand(abs(abs(ang)-1.50),0.0,0.115,0.01)*step(abs(vs),0.78);   /* the light patch with a small emblem at each side */
    s=mix(s,vec3(0.82,0.82,0.80),pa); s=mix(s,SB,pa*(1.0-smoothstep(0.38,0.46,length(vec2((abs(ang)-1.50)/0.115,vs/0.78)))));
    s*=1.0-0.35*smoothstep(0.82,1.0,abs(vs)); c=s*0.92; apGl=0.12; apGp=20.0; }
   else if(part<9.6){
    float u=clamp(lp.z/0.085,-1.0,1.0), gv=clamp((ly-(0.008-0.040))/0.082,0.0,1.0);
    vec3 vv=normalize(vViewPosition), nn=normalize(vNormal), rv=reflect(-vv,nn), rw=(vec4(rv,0.0)*viewMatrix).xyz; vec3 Lk=vec3(0.0,1.0,0.0);
    #if NUM_DIR_LIGHTS > 0
     Lk=directionalLights[0].direction;
    #endif
    float lk=max(dot(rv,Lk),0.0);
    float hh=fract(vApI.w*0.6180339+0.07*float((sty>>5)&3)); int pal=int(mod(floor(hh*6.0),6.0)); float r1=fract(vApI.w*7.13+0.11), r2=fract(vApI.w*3.71+0.37);
    float q=0.5+0.5*u+0.30*rw.x+0.18*rw.z+0.10*(r1-0.5), qb=q*4.0+r2*3.0, bi=floor(qb), bf=fract(qb);   /* hard bands: unequal, near-black gaps between, one blazing, a hard white streak on its edge */
    float h1=fract(sin(bi*12.9898+vApI.w*78.233)*43758.5453), h2=fract(h1*7.31+0.37); vec3 mc=apPal(pal,h1); mc=normalize(mc+0.001)*min(1.0,length(mc)); mc=pow(max(mc/max(max(mc.r,mc.g),max(mc.b,0.05)),0.0),vec3(2.2));
    float wd=0.50+0.45*h2, body=smoothstep(0.0,0.05,bf)*(1.0-smoothstep(wd-0.05,wd,bf)), blaze=step(0.74,h1);
    float skyg=mix(0.55,1.25,clamp(rw.y*0.5+0.5,0.0,1.0)), lower=0.02+0.98*smoothstep(0.30,0.42,gv);   /* the lower edge falls dark; sky above, ground under, they move with the head */
    float lum=(body*(0.20+0.08*h2+0.26*blaze)*skyg*lower+0.006);
    float streak=(1.0-smoothstep(0.0,0.05,abs(u-(rw.x*1.1+rw.z*0.9))))*smoothstep(0.30,0.5,gv);
    float hl=pow(lk,30.0)*0.7;
    apMr=(mc*lum*(1.0-0.40*smoothstep(0.80,1.0,abs(u)))+vec3(1.0,0.97,0.92)*(streak*0.45+hl*0.25))*(1.0-0.75*smoothstep(0.030,0.0,abs(lp.z))*(1.0-smoothstep(0.15,0.38,gv)));   /* (the nose cut stays dark) */
    c=vec3(0.004,0.004,0.005); apGl=0.10; apGp=40.0; apRm=0.12; }
   else if(part<10.6){
    c=HA; c=mix(c,HB,smoothstep(-fq,fq,lz-0.040)*smoothstep(-0.050,-0.058,ly)); c=mix(c,HC,smoothstep(-0.140,-0.146,ly));
    float cvv=smoothstep(-fq,fq,min(0.0195-abs(lz),min(-0.058-ly,ly+0.098)))*step(0.15,lx), svv=smoothstep(-fq,fq,min(0.0175-abs(lz-0.056),min(-0.056-ly+(lz-0.056)*0.8,ly+0.104-(lz-0.056)*0.6)))*step(0.10,lx);   /* the middle vent and one big slanted vent each side */
    float vsd=max(min(0.0195-abs(lz),min(-0.058-ly,ly+0.098)),min(0.0175-abs(lz-0.056),min(-0.056-ly+(lz-0.056)*0.8,ly+0.104-(lz-0.056)*0.6))); c=apVentEdge(c,vsd,fq); float vm=cvv+svv; if(vm>0.0){ vec2 hc=vec2(lz*1000.0,ly*1000.0); float dt=0.5+0.5*sin(hc.x*2.3+hc.y*0.0)*sin(hc.y*2.6+hc.x*1.3); c=mix(c,vec3(0.012)+vec3(0.06)*dt,clamp(vm,0.0,1.0)); }
    c=mix(c,vc,dk); apGl=0.45; apGp=60.0; }
   else { c=vec3(0.016)+HC*0.05; c=mix(c,vc,dk*0.5); apGl=0.35; apGp=40.0; }   /* the goggles' frame: a thin dark rim */
  } else {
  #ifndef MX_APPAREL_HELMET
   if(part<0.5){ bool bk=P.x<0.008; vec2 q=vec2(bk?0.5+P.z/${f2(MAP.JW)}:0.5-P.z/${f2(MAP.JW)},(${f2(MAP.JT)}-P.y)/${f2(MAP.JH)});
     { vec3 gu=vec3(0.0,0.0,bk?${f2(1/MAP.JW)}:${f2(-1/MAP.JW)}), gv=vec3(0.0,${f2(-1/MAP.JH)},0.0); float w=clamp(A.w*1.5,0.0,1.0);
       if(bk){ apCN=apClothAt(${v4(CLOTH_R.JB0)},q,gu,gv,dPx,dPy);   /* the back: calm, or at speed two moments of its flutter mixed (each rider his own beat) */
         if(w>0.02){ float f=0.5+0.5*sin(uTime*(6.0+8.0*w)+vApI.w*2.3); apCN=mix(apCN,mix(apClothAt(${v4(CLOTH_R.JB1)},q,gu,gv,dPx,dPy),apClothAt(${v4(CLOTH_R.JB2)},q,gu,gv,dPx,dPy),f),0.6*w); } }   /* (the faces package: the calm folds stay four tenths: the wind lifts the back, the tucked hem keeps its rolls) */
       else { apCN=apClothAt(${v4(CLOTH_R.JF)},q,gu,gv,dPx,dPy); apCN.xy*=1.0-0.40*w; }   /* (the wind presses the front flat on the chest protector) */
       apCN.z*=1.3; apCW=1.0; apFrame(gu,gv,dPx,dPy,dEx,dEy); apKn=vec2(sin(q.x*${f2(MAP.JW/0.0030*2*Math.PI)}),sin(q.y*${f2(MAP.JH/0.0034*2*Math.PI)})); }   /* (the jersey's light and dark a third stronger than the sleeve's and the leg's: the biggest cloth of all, seen from behind) */
     vec4 gJ=apTex(bk?${v4(REG.JB)}:${v4(REG.JF)},q,dd,lay);
     { float sx=P.x-0.008; if(abs(sx)<0.034){ vec2 q2=bk?vec2(0.5-P.z/${f2(MAP.JW)},q.y):vec2(0.5+P.z/${f2(MAP.JW)},q.y); gJ=mix(gJ,apTex(bk?${v4(REG.JF)}:${v4(REG.JB)},q2,dd,lay),0.5*(1.0-abs(sx)/0.034)); } }   /* number 30f: the side seam blends front into back: no hard colour edge */
     c=apCloth(gJ,C1,C2,C3,vApD*(bk?-0.8:2.0));
     vec2 n=bk?vec2(0.5+P.z/${f2(NUMB.BW*2)},(P.y-${f2(NUMB.BY)})/${f2(NUMB.BH)}):vec2(0.5-P.z/${f2(NUMB.FW*2)},(P.y-${f2(NUMB.FY)})/${f2(NUMB.FH)}*${f2(NUMB.FV)});
     n+=apCN.xy*uClothG.x*(bk?vec2(${f2(0.008/(NUMB.BW*2))},${f2(-0.008/NUMB.BH)}):vec2(${f2(0.008/(NUMB.FW*2))},${f2(-0.008/NUMB.FH*NUMB.FV)}));   /* (the print rides the folds: a few mm where the cloth turns) */
     if(n.x>0.01&&n.x<0.99&&n.y>0.01&&n.y<(bk?0.99:${f2(NUMB.FV)})){ apNm=1.0; vec4 t=mxPrint(n,bk?${f2(1/(NUMB.BW*2))}:${f2(1/(NUMB.FW*2))},mpp,vApI.w,vApN);
       float fold=0.80+0.20*smoothstep(0.0,0.5,dot(c,vec3(0.5))); c=mix(c,t.rgb*0.80*fold,t.a); }
     apGl=0.030; apGp=7.0; }
   else if(part<1.5){ float lat=az-0.215, a=atan(P.x,lat)*0.1591549+0.5; vec4 gS=apTex(${v4(REG.SL)},vec2(a,(${f2(MAP.ST)}-P.y)/${f2(MAP.SH)}),dd*0.85,lay);
     { float r2=max(P.x*P.x+lat*lat,1e-5); vec3 gu=vec3(lat,0.0,-P.x*sign(P.z))*(0.1591549/r2), gv=vec3(0.0,${f2(-1/MAP.SH)},0.0); vec2 q=vec2(a,(${f2(MAP.ST)}-P.y)/${f2(MAP.SH)});
       apCN=apClothAt(${v4(CLOTH_R.SL)},q,gu,gv,dPx,dPy); apCW=1.0-smoothstep(0.42,0.47,P.y); apFrame(gu,gv,dPx,dPy,dEx,dEy); apKn=vec2(sin(a*${f2(0.39/0.0030*2*Math.PI)}),sin(q.y*${f2(MAP.SH/0.0034*2*Math.PI)})); }
     if(a<0.07||a>0.93){ float t=0.5*(a<0.5?1.0-a/0.07:(a-0.93)/0.07); gS=mix(gS,apTex(${v4(REG.SL)},vec2(a<0.5?a+1.0:a-1.0,(${f2(MAP.ST)}-P.y)/${f2(MAP.SH)}),dd*0.85,lay),t); }   /* number 30f: the sleeve's back seam: the two edges of the picture meet softly */
     if(P.y>0.46){ bool bkS=P.x<0.0; vec2 qj=bkS?vec2(0.5+P.z/${f2(MAP.JW)},(${f2(MAP.JT)}-P.y)/${f2(MAP.JH)}):vec2(0.5-P.z/${f2(MAP.JW)},(${f2(MAP.JT)}-P.y)/${f2(MAP.JH)}); gS=mix(gS,apTex(bkS?${v4(REG.JB)}:${v4(REG.JF)},qj,dd,lay),smoothstep(0.46,0.53,P.y)); }   /* the shoulder cap takes the yoke's colour: it was a white ball with a hard edge */
     c=apCloth(gS,C1,C2,C3,vApD*(P.x>0.0?min(P.x*45.0,1.6):P.x*16.0)); apGl=0.030; apGp=7.0; }
   else if(part<2.5){ vec2 q=vec2(0.5+(az-0.215)*10.0*(P.z<0.0?-1.0:1.0),(-0.040-P.y)/0.115); vec4 g=apTex(${v4(REG.GL)},q,dd,lay); c=mix(vec3(0.016),apMix(g,C1,C2,C3),smoothstep(0.000,0.010,P.x)); }
   else if(part<3.5){ float a=atan(P.x-0.006,az-0.095)*0.1591549+0.5;
     { float lat=az-0.095, px=P.x-0.006, r2=max(px*px+lat*lat,1e-5); vec3 gu=vec3(lat,0.0,-px*sign(P.z))*(0.1591549/r2), gv=vec3(0.0,${f2(-1/MAP.PH)},0.0); vec2 q=vec2(a,(${f2(MAP.PT)}-P.y)/${f2(MAP.PH)});
       apCN=apClothAt(${v4(CLOTH_R.PT)},q,gu,gv,dPx,dPy); apCN.xy*=0.6; apCN.z=max(apCN.z,-0.5); apCW=1.0; apFrame(gu,gv,dPx,dPy,dEx,dEy);   /* (the faces package: the leg's folds are steep in the sheet; tilted that far they shone like satin on the lit tiers) */ apKn=vec2(sin(a*${f2(0.60/0.0034*2*Math.PI)}),sin(q.y*${f2(MAP.PH/0.0040*2*Math.PI)})); }
     vec2 tq=vec2(a,(${f2(MAP.PT)}-P.y)/${f2(MAP.PH)});
     if(P.z<0.0){ if(abs(tq.x-0.5)<0.1071&&abs(tq.y-0.50694)<0.19444) tq.y=1.01389-tq.y; else if(abs(tq.x-0.5)<0.135&&tq.y>0.86&&tq.y<0.97) tq.x=1.0-tq.x; }   /* (the left leg is the right one's mirror image: the faces package: the word down the thigh sits on its own label, turned end for end there so that it reads from the knee to the hip; the word round the boot's top is turned across) */
     bool sw=((sty>>12)&1)==1; { float kx=(P.x-0.006)*(P.y>-0.24?18.0:-26.0); c=apCloth(apTex(${v4(REG.PT)},tq,dd,lay),sw?C2:C1,sw?C1:C2,C3,clamp(vApD,0.0,1.2)*clamp(kx,-0.7,1.5)); } apGl=0.05; apGp=10.0; }
   else if(part<4.5){ float a=atan(P.x-0.010,az-0.095)*0.1591549+0.5; vec3 W=vec3(0.80,0.81,0.83), K=vec3(0.030,0.031,0.036);
     vec3 m=vec3(0.0116,0.0103,0.0103), e=bt==0?vec3(0.030,0.028,0.028):(bt==1?vec3(0.052,0.052,0.056):(bt==2?mix(vec3(0.02),C3,0.30):mix(vec3(0.02),C2,0.30)));   /* boots: #1c1a1a every pair (the faces package: there were white ones and some in the team's colour); the plates a shade off it (#302e2e, #403f41 or a dark tint of the team's colour); only the buckles are light */
     float vk=smoothstep(0.05,0.20,max(max(vc.r,vc.g),vc.b)); c=mix(vc,apMix(apTex(${v4(REG.BT)},vec2(a,(${f2(MAP.BT)}-P.y)/${f2(MAP.BH)}),dd,lay),m,e,C3),vk); apGl=0.16*vk; apGp=26.0; }
   else if(part<5.5){ c=vc; if(P.y>0.600&&P.y<0.735&&P.x>0.085){
     /* THE FACE (the faces package), painted here where it is sharp (the vertex colours of 1 cm rings smeared a mouth into a black hole): the mouth's line 5.8 cm wide, the lower lip in the light,
        the shadow under the nose and its nostrils, the nose's tip and bridge in the light, its sides in shade, the cheeks, the dark under the goggle frame; far away it melts into its mean */
     float wa=abs(atan(P.z,P.x-0.080)), y=P.y, k=1.0;
     k*=1.0-0.78*(1.0-smoothstep(0.0012,0.0034,abs(y-0.6635)))*(1.0-smoothstep(0.30,0.40,wa));
     k*=1.0+0.24*(1.0-smoothstep(0.002,0.005,abs(y-0.6585)))*(1.0-smoothstep(0.20,0.32,wa));
     k*=1.0-0.58*(1.0-smoothstep(0.003,0.0058,abs(y-0.6790)))*(1.0-smoothstep(0.18,0.30,wa));
     { vec2 nd=vec2((wa-0.115)/0.050,(y-0.6832)/0.0030); k*=1.0-0.70*(1.0-smoothstep(0.55,1.0,length(nd))); }
     k*=1.0+0.70*(1.0-smoothstep(0.004,0.009,abs(y-0.6915)))*(1.0-smoothstep(0.06,0.15,wa));
     k*=1.0+0.30*smoothstep(0.686,0.698,y)*(1.0-smoothstep(0.710,0.717,y))*(1.0-smoothstep(0.05,0.11,wa));
     k*=1.0-0.32*smoothstep(0.684,0.700,y)*smoothstep(0.11,0.16,wa)*(1.0-smoothstep(0.22,0.30,wa));
     k*=1.0+0.36*smoothstep(0.30,0.45,wa)*(1.0-smoothstep(0.60,0.72,wa))*smoothstep(0.668,0.680,y)*(1.0-smoothstep(0.700,0.711,y));
     k*=1.0-0.62*smoothstep(0.705,0.716,y);
     c=vc*mix(k,0.92,smoothstep(0.002,0.005,mpp));
     apSd=mix(0.12,0.70,smoothstep(0.138,0.172,P.x)); apFf=1.0; } }   /* (in the helmet's shade: what stands forward (the nose, the cheekbones) still catches some of the direct light, the hollows a tenth; the sky's light reaches all of it) */
   else
  #endif
   if(part<6.5){ vec3 d=normalize(P-vec3(0.020,0.742,0.0)); float r=sqrt(max(0.0,1.0-abs(d.z))); vec2 q=0.5+0.5*r*normalize(vec2(d.x,-d.y)+1e-5);
     c=mix(apMix(apTex(${v4(REG.HE)},q,dd,hel),HA,HB,HC),vc,dk); apGl=0.95; apGp=120.0; }   /* number 30i: clear lacquer, a hard highlight */
   else if(part<7.5){ c=mix(apMix(apTex(${v4(REG.VI)},vec2(0.5+P.z*4.1,(0.295-P.x)/0.20),dd,hel),HA,HB,HC),vc,dk); apGl=0.30; apGp=44.0; }
   else if(part<8.5){ float a=atan(az,P.x-0.02)*0.3183099; if(P.z>0.0) a=1.0-a; c=apMix(apTex(${v4(REG.ST)},vec2(a,(0.7715-P.y)/0.0405),dd,hel),HA,HB,HC); }
   else if(part<9.5){ float g=clamp((P.y-0.712)/0.075,0.0,1.0); int k=(sty>>5)&3; int v=int(mod(floor(fract(vApI.w*0.6180339+0.07*float(k))*6.0),6.0));
     /* the lens (the faces package): dark glass, a quarter of the team's colour in what it mirrors: the dark ground, a horizon with a light line over it, the sky (the stadium's roof), and one of six things
        that shine (a softbox of cloud, a diagonal streak, two light towers, the sun, a row of floodlights, a tree line); each rider his own horizon (its height, its tilt), his own place for the shining thing,
        and all of it slides a little with the direction the lens mirrors: no two goggles alike, none the same from two cameras */
     float r1=fract(vApI.w*7.13+0.11), r2=fract(vApI.w*3.71+0.37), r3=fract(vApI.w*11.7+0.61), sg=r1>0.5?1.0:-1.0, u=P.z*10.0*sg;
     vec3 vv=normalize(vViewPosition), nn=normalize(vNormal), rw=(vec4(reflect(-vv,nn),0.0)*viewMatrix).xyz; float nv=clamp(dot(nn,vv),0.0,1.0), su=rw.x*0.30+rw.z*0.12, sv=rw.y*0.30;
     vec2 aw=max(vec2(fwidth(u),fwidth(g)),vec2(0.012));
     float hg=0.40+0.20*(r1-0.5)+u*(r2-0.5)*0.30-sv; if(v==5) hg+=0.07*abs(sin(u*7.0+r3*6.0))+0.03*sin(u*21.0+r2*4.0);
     float hz=smoothstep(hg-aw.y,hg+aw.y,g), ln=1.0-smoothstep(0.0,0.022+aw.y,abs(g-hg-0.035)), uc=(r3-0.5)*1.1+su, sp=0.0;
     if(v==0){ vec2 d=abs(vec2(u-uc,g-0.74))-vec2(0.24,0.09); sp=(1.0-smoothstep(-0.02,0.09+aw.x,length(max(d,0.0))+min(max(d.x,d.y),0.0)))*0.42; }   /* a softbox of cloud (rounded, soft) */
     else if(v==1){ float d=abs((u-uc)*0.80-(g-0.62)*(0.9+0.8*r2)); sp=(1.0-smoothstep(0.03,0.07+aw.x,d))*0.75+(1.0-smoothstep(0.0,0.16,d))*0.10; }   /* a diagonal streak */
     else if(v==2){ for(int q=0;q<2;q++){ float d=abs(u-uc+(float(q)-0.5)*(0.42+0.20*r2)); sp+=(1.0-smoothstep(0.025,0.045+aw.x,d))*smoothstep(hg,hg+0.10,g)*0.65; } }   /* two light towers */
     else if(v==3){ float d=length(vec2(u-uc,(g-0.76)*1.5)); sp=(1.0-smoothstep(0.075,0.075+aw.x*1.5,d))*2.4+(1.0-smoothstep(0.0,0.45,d))*0.22; }   /* the sun */
     else if(v==4){ for(int q=0;q<5;q++){ float d=length(vec2(u-(uc-0.36+0.18*float(q)),(g-(0.66+0.10*(r2-0.5)))*1.3)); sp+=(1.0-smoothstep(0.030,0.030+aw.x*1.5,d))*2.0+(1.0-smoothstep(0.0,0.10,d))*0.10; } }   /* a row of floodlights */
     float fr=0.55+0.45*pow(1.0-nv,2.0), cv=1.0-0.70*smoothstep(0.018,0.0,abs(P.z))*(1.0-smoothstep(0.15,0.38,g));   /* (the nose cut stays dark) */
     c=vec3(0.006,0.0065,0.008);
     apLz=vec4(((0.07+0.06*(1.0-smoothstep(hg,hg+0.45,g)))*hz+0.16*ln)*fr,0.012*(1.0-hz)*fr,sp*hz,1.0)*cv; apLt=mix(vec3(1.0),C1/max(max(C1.r,C1.g),max(C1.b,0.02)),0.25);
     apGl=1.1; apGp=90.0; apRm=0.12; }   /* (apRm: the plain tier's grey rim stays off the glass: it made every lens a pale disc) */
   else if(part<10.5){ c=mix(apMix(apTex(${v4(REG.CH)},vec2((P.x-0.02)*5.0,(0.679-P.y)*10.8),dd,hel),HA,HB,HC),vc,dk); apGl=0.40; apGp=60.0; }   /* (the faces package: the chin bar sits 2.5 cm lower and slimmer; its stripes went with it) */
   else c=mix(mix(vec3(0.020),HB*0.55,0.55),vc,dk);   /* number 30g: the goggle frame in the team's second colour, not grey */
  }   /* (end of the old helmet's chain) */
  #ifndef MX_APPAREL_HELMET
   if(part<1.5) c*=mix(1.0,vc.r,0.95); else if(part>2.5&&part<3.5) c*=min(vc.r*2.17,1.0);   /* number 30f: the shade baked into the vertex colours */
   if(part>3.5&&part<4.5) c=mix(c,vec3(0.150,0.100,0.062),0.10+0.26*smoothstep(-0.72,-0.96,P.y));   /* (nobody's boots are clean, not even on the gate) */
  #endif
  /* THE DIRT: round splashes, thrown from below and behind (boots 60 %, shins and knees 35 %, the back 15 %), three sizes (6, 2 and 1 cm cells), an edge of 3 to 5 mm; a number keeps 90 % of its face clean; dust (pale) on a tenth of boots, knees and visor */
  float cov=0.0, dcov=0.0, gm=clamp(mud*1.1,0.0,1.0);
  #ifdef MX_APPAREL_HELMET
   cov=(part>7.5&&part<9.5)?0.03:((part>9.5&&part<10.5)||(part>6.5&&part<7.5))?0.12:0.08; dcov=(part>6.5&&part<7.5)||(part>8.5&&part<9.5)?0.14:0.06;
  #else
   if(part<0.5){ cov=(P.x<0.008?0.17:0.10)*(0.35+0.65*(1.0-smoothstep(0.04,0.50,P.y))); dcov=0.05; }   /* (the faces package, measured on the screen at full mud: the back 15 %, the front a little less) */
   else if(part<1.5){ cov=0.05+0.17*(1.0-smoothstep(-0.05,0.25,P.y)); dcov=0.06; }
   else if(part<2.5){ cov=0.20; dcov=0.07; }
   else if(part<3.5){ float kn=apBand(P.y,-0.545,-0.330,fw)*smoothstep(-0.005,0.03,P.x); cov=0.11+0.40*kn+0.20*(1.0-smoothstep(-0.62,-0.45,P.y)); dcov=0.04+0.12*kn; }   /* (knees 35 %) */
   else if(part<4.5){ cov=0.66*(0.80+0.20*smoothstep(-0.60,-0.92,P.y)); dcov=0.12; gm=max(gm,0.40); }   /* (boots 60 %: the splashes and, below, the cake) */
   else { cov=0.12; dcov=0.05; }
  #endif
  { float nmk=mix(1.0,0.05,apNm); vec2 uv=vec2(P.z+P.x*1.31,P.y)+vApI.w*vec2(7.7,3.3), uvB=vec2(uv.x*0.80-uv.y*0.60,uv.x*0.60+uv.y*0.80)+9.1;
    float dn=gm*cov*nmk/0.26;
    #ifdef MX_APPAREL_HELMET
    const float s3k=0.22;   /* (the faces package: on the helmet the centimetre drops made a printed grid of dots: few of them) */
    #else
    const float s3k=1.0;
    #endif
    vec2 s0=apSpl(uvB.yx*8.5+2.1,clamp(0.50*dn,0.0,1.0),0.34,0.036), s1=apSpl(uv*16.0,clamp(0.55*dn,0.0,1.0),0.40,0.064), s2=apSpl(uvB*45.0,clamp(0.32*dn,0.0,1.0),0.40,0.15), s3=apSpl(uv.yx*100.0+3.7,clamp(0.30*dn*s3k,0.0,1.0),0.42,0.20);   /* (four sizes: 3 to 8 cm, 2 to 5, 1 to 2, the drops) */
    vec2 sA=s0.x>=s1.x?s0:s1, sB=s2.x>=s3.x?s2:s3, sM=sA.x>=sB.x?sA:sB; float mm=sM.x, sh=sM.y;
    #ifndef MX_APPAREL_HELMET
    if(part>3.5&&part<4.5){ float ck=gm*smoothstep(-0.84,-0.95,P.y+0.05*(apN2(uv*vec2(26.0,34.0))-0.5)); mm=max(mm,ck); sh=mix(sh,0.45,ck*(1.0-sM.x)); }   /* (the boot's foot is caked: the mud is a crust from the sole up, its edge ragged) */
    #endif
    #ifdef MX_APPAREL_HELMET
    vec2 d1=apSpl(uvB*38.0+5.3,clamp(dcov*nmk/0.26*0.7,0.0,1.0),0.42,0.34);   /* (dust: soft spots of 1 to 2 cm) */
    #else
    vec2 d1=apSpl(uvB*30.0+5.3,clamp(dcov*nmk/0.26,0.0,1.0),0.40,0.12);
    #endif
    float dm=d1.x*(1.0-mm);
    c=mix(c,vec3(0.20,0.15,0.10)*(0.8+0.4*d1.y),dm*0.45);
    #ifdef MX_APPAREL_HI
     float nz=0.6*apN(P*vec3(26.0,34.0,26.0)+vApI.w*1.7)+0.4*apN(P*82.0+3.1);
     c*=0.92+0.16*nz;                                                            /* the cloth's mottling */
    #endif
    c=mix(c,mix(vec3(0.045,0.026,0.013),vec3(0.20,0.125,0.066),sh*sh),mm*0.93);
    apMk=max(mm*0.9,dm*0.4); }
  #ifdef MX_APPAREL_HI
   #ifdef MX_APPAREL_HELMET
    if(part>8.5&&part<9.5){ apRo=0.08; apMe=0.0; apCc=0.0;   /* the goggle lens: lacquered glass (the faces package: what it mirrors is painted from the world's direction above; a metal mirror of the sky map showed the same specks in every lens) */
     float ld=vApD;   /* brief 82: the dirt on the lens (r3d-fx.js): speckle first, then splatter that runs together into a film; matte; a clean lens (0) is exactly what it was */
     if(ld>0.004){ float n1=apN(P*vec3(190.0,230.0,190.0)+vApI.w*2.3), n2=apN(P*vec3(520.0,520.0,520.0)+7.7), n3=apN(P*vec3(60.0,70.0,60.0)+vApI.w*0.9), spk=0.45*n1+0.25*n2+0.30*n3;
      float cv=smoothstep(0.98-ld*0.80,1.06-ld*0.80,spk+0.10*ld), hz=smoothstep(0.04,0.85,ld)*0.62;
      vec3 dc=mix(vec3(0.095,0.060,0.032),vec3(0.26,0.185,0.115),smoothstep(0.35,0.85,n2)*0.8+0.2*ld);
      float m=clamp(max(cv*0.94,hz),0.0,0.96); c=mix(c,dc,m); apMk=max(apMk,m); }
     if(ld<-0.004){ c=mix(c,vec3(1.0,0.99,0.93),clamp(-ld,0.0,1.0)*0.92); apRo=0.02; } }   /* E5: the lens the film has just come off flashes clean and bright for 0.45 s (r3d-riders.js: a negative lens) */
    else if(part>7.5&&part<8.5){ apRo=0.86; apCc=0.0; }      /* the strap: woven elastic */
    else if(part>10.5){ apRo=0.52; apCc=0.2; }               /* the goggles' frame: moulded rubber */
   #else
    if(part<1.5) apRo=0.88;                                  /* jersey and sleeves: knit polyester */
    else if(part<2.5){ apRo=0.62; apSh=0.3; }                /* gloves */
    else if(part<3.5){ float kp=apBand(P.y,-0.545,-0.330,fw)*smoothstep(-0.005,0.03,P.x); apRo=mix(0.80,0.46,kp); apSh=1.0-0.85*kp; }   /* pants: heavy nylon, leather knee panels */
    else if(part<4.5){ float vk=max(max(vc.r,vc.g),vc.b); apRo=mix(0.92,0.40,smoothstep(0.05,0.20,vk)); apSh=0.0; }                        /* boots */
   #endif
  #else
   #ifdef MX_APPAREL_HELMET
    if(part>8.5&&part<9.5){ float k=clamp(vApD*0.92+smoothstep(0.1,0.8,vApD)*0.2,0.0,0.88); c=mix(c,vec3(0.17,0.115,0.07)+0.05*vApD,k); apMk=k; }   /* brief 82: the lens under dirt, flat */
   #endif
  #endif
  #ifndef MX_APPAREL_HELMET
   if(apCW>0.0){ c*=1.0+uClothG.y*apCN.z*apCW*(1.0-0.35*apMk); apKn*=0.07*uClothG.z*(1.0-smoothstep(0.00045,0.0009,mpp))*(1.0-apMk); }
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

/* the faces package: the helmet's shade on the face (the direct light only), and what a lens mirrors, in the scene's own colours (the hemisphere's sky and ground, the key light for what shines) */
const AP_FS_SHADE=`
#ifdef MX_APPAREL
 reflectedLight.directDiffuse*=apSd; reflectedLight.directSpecular*=apSd;
#endif
`;
const AP_FS_EMIS=`
#ifdef MX_APPAREL
if(apLz.w>0.0||apFf>0.0||apMr.x+apMr.y+apMr.z>0.0){ vec3 kc=vec3(2.0), sk=vec3(0.50,0.60,0.80), gr=vec3(0.45,0.32,0.20), am=ambientLightColor;
 #if NUM_DIR_LIGHTS > 0
  kc=directionalLights[0].color;
 #endif
 #if NUM_HEMI_LIGHTS > 0
  sk=hemisphereLights[0].skyColor; gr=hemisphereLights[0].groundColor; am+=0.5*(sk+gr); sk/=max(max(max(sk.r,sk.g),sk.b),1e-3); gr/=max(max(max(gr.r,gr.g),gr.b),1e-3);
 #endif
 float kl=max(max(kc.r,kc.g),kc.b)*0.3183;
 totalEmissiveRadiance+=((apLz.x*sk+apLz.y*gr)*kl+apLz.z*kc*0.3183)*apLt;
 totalEmissiveRadiance+=apMr*(1.0-0.5*apMk)*(0.80+0.20*clamp(kl*1.15,0.0,1.0));   /* (team H1: the mirror lens: a coloured band whatever the light, brighter in the sun than under the night's lamps) */
 totalEmissiveRadiance+=diffuseColor.rgb*(kc*0.10+am*0.5)*(0.3183*apFf); }   /* (the face: the light thrown back into the helmet by the chin bar, the jersey, the ground) */
#endif
`;

/* the plain-light tier (the Fire TV): a small highlight of the key light on what shines (helmet, lens, visor, boots, a breath of it on nylon) and a thin light edge against the dark stands */
const AP_FS_GLOSS=`
#if defined(MX_APPAREL) && !defined(MX_APPAREL_HI)
{ vec3 aV=normalize(vViewPosition); float nv=clamp(dot(normal,aV),0.0,1.0), fr=1.0-nv; fr*=fr*fr;
 #if NUM_DIR_LIGHTS > 0
  vec3 aH=normalize(directionalLights[0].direction+aV); totalEmissiveRadiance+=directionalLights[0].color*(pow(max(dot(normal,aH),0.0),apGp)*apGl*0.34*(1.0-apMk));
 #endif
 totalEmissiveRadiance+=(diffuseColor.rgb*0.85+vec3(0.040,0.044,0.054)*(1.0+4.0*apGl))*fr*(1.0-0.7*apMk)*(1.0+0.6*smoothstep(0.0,0.7,normal.y))*apRm*apSd; }   /* number 30i: a brighter rim on shoulders, helmet and what faces up (light from low behind) */
#endif
`;

/* THE CLOTH'S NORMAL (the cloth package): the sheet's normal turned into the frame of (u, v) on this pixel (both tangents laid flat on the surface's own normal);
   it replaced the creases that were computed from a sine height and the screen's derivatives (a fold computed per 2 x 2 pixels made the square pattern on the shoulders) */
const AP_FS_BUMP=`
#if defined(MX_APPAREL) && !defined(MX_APPAREL_HELMET)
if(apCW>0.0&&uClothG.x>0.0){
  vec3 tu=apCU-normal*dot(apCU,normal), tv=apCV-normal*dot(apCV,normal); float lu=length(tu), lv=length(tv);
  if(lu>1e-10&&lv>1e-10){ tu/=lu; tv/=lv; vec2 t=apCN.xy*(uClothG.x*apCW*(1.0-0.5*apMk))+apKn; vec3 nb=tu*t.x+tv*t.y; nb+=normal*sqrt(max(0.04,1.0-dot(nb,nb))); float nl=length(nb); if(nl>1e-6) normal=nb/nl; }
}
#endif
`;

/* patch a skin material's shader for the apparel: level 1 flat panels, 2 + noise / creases / mud (kind "shell" = the helmet) */
export function applyApparel(sh,level,kind,G){
  sh.uniforms.uWords=G.words; sh.uniforms.uGear=G.gear; sh.uniforms.uGearL=G.gearL; sh.uniforms.uGearH=G.gearH; sh.uniforms.uGearHR=G.gearHR; sh.uniforms.uNum=G.num; sh.uniforms.uNumG=G.numG; sh.uniforms.uCloth=G.cloth; sh.uniforms.uClothG=G.clothG; printHook(sh.uniforms,G);
  const hi=level>=2, helmet=kind==="shell", defs="#define MX_APPAREL\n"+(hi?"#define MX_APPAREL_HI\n":"")+(helmet?"#define MX_APPAREL_HELMET\n":"");
  sh.vertexShader=defs+sh.vertexShader;
  let fs=defs+sh.fragmentShader;
  fs=fs.replace("#include <common>","#include <common>\n"+AP_FS_DECL);
  fs=fs.replace("#include <color_fragment>","#include <color_fragment>\n"+AP_FS_COLOR);
  fs=fs.replace("#include <normal_fragment_maps>","#include <normal_fragment_maps>\n"+AP_FS_BUMP);
  fs=fs.replace("#include <metalnessmap_fragment>","#include <metalnessmap_fragment>\n"+AP_FS_ROUGH);
  fs=fs.replace("#include <lights_physical_fragment>","#include <lights_physical_fragment>\n"+AP_FS_PHYS);
  fs=fs.replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\n"+AP_FS_GLOSS+AP_FS_EMIS);
  fs=fs.replace("#include <lights_fragment_end>","#include <lights_fragment_end>\n"+AP_FS_SHADE);
  sh.fragmentShader=fs;
}
