/* MOTOCROSS WAR 3D — THE PHONE'S FINISH (number 33, the phone's picture; owner: the phone's picture). The post chain of HIGH and ULTRA when a phone draws the race for the TV (or a phone / laptop
   plays alone on those tiers): r3d-look.js takes it instead of r3d-lead-post.js when the flags say phone:true (race3d.js driveLive). Nothing of it exists on FIRE TV, LITE or BALANCED.
   The scene is drawn into a half-float target with its depth, then, at HALF size unless said otherwise:
     pack      the frame at half size, the linear depth in alpha (negative = the chased rider and the flying crumbs: never smeared)          (reads the full frame once)
     contact   ONE pass: ambient occlusion from the depth (12 taps on two rings: 0.14 m for the crumbs, clods and boot soles, 0.6 m for the foot of a bike, a block, a rut wall) and the
               CONTACT SHADOWS: from every pixel a short ray toward the key light through the depth (10 steps, 0.45 m): a crumb, a clod, a boot or a tyre that stands in it throws its own
               small shadow, also what the shadow map does not hold (the crumbs, the crowd's feet). No halo: an occluder farther than two radii counts nothing; nothing on the sky.
     blur x 2  the two blurred along the edges (5 taps across, 5 down, weighted by the depth: a rider's outline never bleeds into the stands)
     glow      the bright parts only (a lamp, the sun, a white-hot highlight; the threshold is in HDR units, so dirt never glows): half size, two steps down and back up
     lens      the depth of field (ONLY on a long lens, the broadcast cameras' 30 degrees and less: the background soft, the riders sharp; the shows and replays keep the lead's) and the
               motion blur of a fast pan (the ground, the background, the riders the lens does not follow; the chased rider is masked out and never smeared)
     final     (full size) the contact shadows and the occlusion put in with a depth-aware upsample, the lens, the dust in the air (the haze), the glow, THE FILM (r3d-look.js FILM_FS:
               the same tone curve as the Fire TV's own picture), the TV glass (veil, vignette, grain, as r3d-look.js draws it on the plain frame), and FXAA on the edges.
   Full-size reads: the pack and the final pass (2 of the 6 allowed at 1280 x 720). Everything that can be cut is a uniform, not a define: the ladder (r3d-quality.js PCUTS) takes the motion blur,
   the depth of field and the occlusion away without compiling anything.
   createPhonePost(renderer, {key: Vector3 (the key light's direction, toward it)}) -> P, the interface of r3d-lead-post.js createPost: P.render(scene, cam, tw), P.resize(), P.setFlags(f),
   P.setDof(amount, focus), P.setAo(on), P.setMotion(prevVP, amount), P.setLens(subjectDistance), P.info(), P.dispose(), P.flags, P.phone = true.
   Nothing is random: the noise is hashed from the pixel and the clock. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {createPhoneShadow} from "./r3d-phone-shadow.js";
const THREE=THREE_NS;

const VERT="varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }";
const IGN="float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(0.06711056,0.00583715)))); }\n";

/* the frame at half size: the bilinear tap at a half-size texel's centre is the average of four; the nearest of the four depths (a near edge never takes the far depth) */
const PACK_FRAG=`
precision highp float;
uniform sampler2D tScene; uniform sampler2D tDepth; uniform vec2 uTexel; uniform float uNear; uniform float uFar;
#include <packing>
varying vec2 vUv;
void main(){
  vec4 s=texture2D(tScene,vUv); vec3 c=min(max(s.rgb,vec3(0.0)),vec3(64.0));
  vec2 h=0.5*uTexel;
  float d=min(min(texture2D(tDepth,vUv+vec2(-h.x,-h.y)).x,texture2D(tDepth,vUv+vec2(h.x,-h.y)).x),min(texture2D(tDepth,vUv+vec2(-h.x,h.y)).x,texture2D(tDepth,vUv+vec2(h.x,h.y)).x));
  float z=d>=0.9999999?uFar:max(-perspectiveDepthToViewZ(d,uNear,uFar),1e-3);
  gl_FragColor=vec4(c,s.a<0.5?-z:z);
}`;

/* the occlusion and the contact shadows (r = occlusion, g = light left by the contact shadows; 1 = none) */
const CONTACT_FRAG=`
precision highp float;
uniform sampler2D tHalf; uniform vec2 uHTexel; uniform vec2 uProjInv; uniform vec2 uProjS; uniform vec3 uKeyV;
uniform vec4 uAo;   /* x: the big ring's radius (m), y: the small ring's, z: how far it reaches (m), w: strength */
uniform vec4 uCs;   /* x: the ray's length (m), y: how thick a thing is taken to be (m), z: strength, w: on */
uniform sampler2D tShadow; uniform mat4 uShadowM; uniform mat4 uCamWorld; uniform vec2 uShadowT; uniform float uShOn; uniform vec3 uUpV;
uniform sampler2D tDepth; uniform float uNear; uniform float uFar;   /* (the full-size depth: the contact shadows' ray, so a crumb does not shade itself through the half size's nearest-of-four) */   /* the key light's shadow map (what the key reaches: the occlusion takes sky light only) */
#include <packing>
varying vec2 vUv;
${IGN}
vec3 vpos(vec2 uv,float z){ vec2 n=uv*2.0-1.0; return vec3((n.x+uProjS.x)*uProjInv.x*z,(n.y+uProjS.y)*uProjInv.y*z,-z); }
float zat(vec2 uv){ return abs(textureLod(tHalf,uv,0.0).a); }
float zfull(vec2 uv){ float d=textureLod(tDepth,uv,0.0).x; return d>=0.9999999?uFar:-perspectiveDepthToViewZ(d,uNear,uFar); }
void main(){
  float z0=zat(vUv);
  if(z0>uAo.z){ gl_FragColor=vec4(1.0); return; }
  vec3 P=vpos(vUv,z0);
  vec2 ox=vec2(uHTexel.x,0.0), oy=vec2(0.0,uHTexel.y);
  float zr=zat(vUv+ox), zl=zat(vUv-ox), zu=zat(vUv+oy), zd=zat(vUv-oy);
  vec3 dx=abs(zr-z0)<abs(zl-z0)?vpos(vUv+ox,zr)-P:P-vpos(vUv-ox,zl);
  vec3 dy=abs(zu-z0)<abs(zd-z0)?vpos(vUv+oy,zu)-P:P-vpos(vUv-oy,zd);
  vec3 N=normalize(cross(dx,dy)); if(dot(N,P)>0.0) N=-N;
  float rot=ign(gl_FragCoord.xy)*6.2831853, fade=1.0-smoothstep(0.55*uAo.z,uAo.z,z0);
  float gnd=smoothstep(0.25,0.75,dot(N,uUpV));   /* (the wide ring is the ground's: the foot of a bike, a block, a person, a rut. A rider's or a bike's own side keeps only the small one: no grey over the riders) */
  /* occlusion: 6 taps on each ring (Alchemy; a tap more than two radii away counts nothing) */
  float ao=0.0;
  for(int i=0;i<12;i++){
    float fi=float(i), big=step(5.5,fi), k=mod(fi,6.0)+0.5, R=mix(uAo.y,mix(uAo.y*1.6,uAo.x,gnd),big);
    vec2 rad=0.5*R/(z0*uProjInv); float rp=rad.y/uHTexel.y; rad*=clamp(rp,1.0,36.0)/max(rp,1e-3);
    float a=k*2.39996323+rot+big*1.3, r=sqrt(k/6.0);
    vec2 uv=vUv+vec2(cos(a),sin(a))*r*rad;
    vec3 V=vpos(uv,zat(uv))-P; float vv=dot(V,V), r2=R*R;
    ao+=max(dot(V,N)-mix(0.001+0.0006*z0,0.003+0.0012*z0,big),0.0)/(vv+0.02*r2)*(1.0-smoothstep(r2,4.0*r2,vv))*R*mix(1.35,1.0,big);   /* (the bias: twice the half-float depth's step at that distance) */
  }
  ao=clamp(1.0-uAo.w*ao/12.0,0.0,1.0);
  /* where the key light falls the ground is lit by it, and the occlusion only takes the sky's share: a sunny rut wall stays bright, its shaded foot and the ground under a bike go dark */
  float nlk=dot(N,uKeyV);
  if(uShOn>0.5&&nlk>0.0){
    vec4 sc=uShadowM*(uCamWorld*vec4(P,1.0)); sc.xyz/=sc.w;
    if(sc.x>0.0&&sc.y>0.0&&sc.x<1.0&&sc.y<1.0&&sc.z<1.0){
      float zb=sc.z-0.0006, lit=0.0;
      lit+=step(zb,unpackRGBAToDepth(textureLod(tShadow,sc.xy+uShadowT*vec2(-0.5,-0.5),0.0)));
      lit+=step(zb,unpackRGBAToDepth(textureLod(tShadow,sc.xy+uShadowT*vec2(0.5,-0.5),0.0)));
      lit+=step(zb,unpackRGBAToDepth(textureLod(tShadow,sc.xy+uShadowT*vec2(-0.5,0.5),0.0)));
      lit+=step(zb,unpackRGBAToDepth(textureLod(tShadow,sc.xy+uShadowT*vec2(0.5,0.5),0.0)));
      ao=mix(ao,1.0,0.6*lit*0.25*smoothstep(0.0,0.3,nlk));
    }
  }
  /* the contact shadows: a short ray toward the key; a thing up to uCs.y thick in front of the ray's point shades the pixel (softer the farther along the ray it is) */
  float sh=1.0, nl=nlk;
  if(uCs.w>0.5&&nl>0.0){
    float jt=ign(gl_FragCoord.yx+17.0), len=uCs.x*clamp(0.55+z0*0.06,0.55,1.6), occ=0.0, zf=zfull(vUv);
    vec3 Pf=vpos(vUv,zf), O=Pf-normalize(Pf)*(0.006+0.003*zf);   /* (the ray starts a hair toward the lens from the visible surface: a lit face of a crumb never shades itself) */
    for(int i=0;i<10;i++){
      float t=(float(i)+jt)/10.0; t*=t; vec3 Rr=O+uKeyV*(t*len+0.01);
      float zr2=-Rr.z; if(zr2<0.05) break;
      vec2 uv=(vec2(Rr.x/(zr2*uProjInv.x),Rr.y/(zr2*uProjInv.y))-uProjS)*0.5+0.5;
      if(uv.x<0.0||uv.y<0.0||uv.x>1.0||uv.y>1.0) break;
      float zs=zfull(uv), dz=zr2-zs, bias=0.002+0.0012*zr2;
      occ=max(occ,smoothstep(bias,bias*2.5,dz)*(1.0-smoothstep(uCs.y*0.6,uCs.y,dz))*(1.0-0.55*t));
    }
    sh=1.0-occ*smoothstep(0.0,0.25,nl);
  }
  gl_FragColor=vec4(mix(1.0,ao,fade),mix(1.0,sh,fade),1.0,1.0);
}`;

/* the blur along the edges: 5 taps in one direction, weighted by the distance and by the depth (a step in the depth is an edge: not crossed) */
const EDGE_FRAG=`
precision highp float;
uniform sampler2D tAo; uniform sampler2D tHalf; uniform vec2 uStep;
varying vec2 vUv;
float lu(vec3 c){ return dot(c,vec3(0.2126,0.7152,0.0722)); }
void main(){   /* (one pass, 13 taps out to two texels: the cross, the diagonals and the cross at two) */
  vec4 h0=textureLod(tHalf,vUv,0.0); float z0=abs(h0.a), l0=lu(h0.rgb); vec2 acc=textureLod(tAo,vUv,0.0).rg; float ws=1.0, tol=0.035*z0+0.03;
  for(int i=0;i<12;i++){ float fi=float(i); vec2 o=i<4?vec2(i==0?1.0:i==1?-1.0:0.0,i==2?1.0:i==3?-1.0:0.0):i<8?vec2(mod(fi,2.0)<0.5?1.0:-1.0,fi<6.0?1.0:-1.0):2.0*vec2(i==8?1.0:i==9?-1.0:0.0,i==10?1.0:i==11?-1.0:0.0);
    vec2 uv=vUv+o*uStep; vec4 h=textureLod(tHalf,uv,0.0); float z=abs(h.a), lt=lu(h.rgb), dl=abs(lt-l0)/(max(lt,l0)+0.02);
    float w=exp(-dot(o,o)*0.32)*max(0.0,1.0-abs(z-z0)/tol)*exp(-dl*dl*4.0); acc+=textureLod(tAo,uv,0.0).rg*w; ws+=w; }   /* (by the depth and by the colour: a crumb's lit face and the shade beside it at the same depth do not mix) */
  gl_FragColor=vec4(acc/ws,1.0,1.0);
}`;

/* the glow: the bright part of the half-size frame (a soft knee over the threshold, in HDR units: only lamps, the sun and hot highlights pass), then two steps down and back up */
const GPRE_FRAG=`
precision highp float;
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThresh; uniform float uKnee; varying vec2 vUv;
vec3 hi(vec3 c){ c=min(max(c,vec3(0.0)),vec3(48.0)); float br=max(c.r,max(c.g,c.b)); float s=clamp(br-uThresh+uKnee,0.0,2.0*uKnee); s=s*s/(4.0*uKnee+1e-4); return c*(max(s,br-uThresh)/max(br,1e-4)); }
float kw(vec3 c){ return 1.0/(1.0+dot(c,vec3(0.2126,0.7152,0.0722))); }
void main(){
  vec3 a=hi(texture2D(tSrc,vUv+uTexel*vec2(-0.5,-0.5)).rgb), b=hi(texture2D(tSrc,vUv+uTexel*vec2(0.5,-0.5)).rgb), c=hi(texture2D(tSrc,vUv+uTexel*vec2(-0.5,0.5)).rgb), d=hi(texture2D(tSrc,vUv+uTexel*vec2(0.5,0.5)).rgb);
  float wa=kw(a), wb=kw(b), wc=kw(c), wd=kw(d);   /* (a lone very bright texel is weighted down: no fireflies) */
  gl_FragColor=vec4((a*wa+b*wb+c*wc+d*wd)/(wa+wb+wc+wd),1.0);
}`;
const GDOWN_FRAG=`
precision highp float;
uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
void main(){
  vec3 s=texture2D(tSrc,vUv).rgb*4.0;
  s+=texture2D(tSrc,vUv+uTexel*vec2(-1.0,-1.0)).rgb+texture2D(tSrc,vUv+uTexel*vec2(1.0,-1.0)).rgb+texture2D(tSrc,vUv+uTexel*vec2(-1.0,1.0)).rgb+texture2D(tSrc,vUv+uTexel*vec2(1.0,1.0)).rgb;
  gl_FragColor=vec4(s*0.125,1.0);
}`;
const GUP_FRAG=`
precision highp float;
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uGain; varying vec2 vUv;
void main(){
  vec3 s=texture2D(tSrc,vUv+uTexel*vec2(-2.0,0.0)).rgb+texture2D(tSrc,vUv+uTexel*vec2(2.0,0.0)).rgb+texture2D(tSrc,vUv+uTexel*vec2(0.0,-2.0)).rgb+texture2D(tSrc,vUv+uTexel*vec2(0.0,2.0)).rgb;
  s+=2.0*(texture2D(tSrc,vUv+uTexel*vec2(-1.0,-1.0)).rgb+texture2D(tSrc,vUv+uTexel*vec2(1.0,-1.0)).rgb+texture2D(tSrc,vUv+uTexel*vec2(-1.0,1.0)).rgb+texture2D(tSrc,vUv+uTexel*vec2(1.0,1.0)).rgb);
  gl_FragColor=vec4(s*(uGain/12.0),1.0);
}`;

/* the lens at half size: the depth of field's gather (far field only on a long lens; the shows' near field too) and the motion blur of a pan. a = how much of it to take at this pixel */
const LENS_FRAG=`
precision highp float;
uniform sampler2D tHalf; uniform vec2 uTexel; uniform vec4 uDof;   /* x: amount, y: focus (m), z: the near field's share (0 on a live long lens), w: the largest radius (half-size pixels) */
uniform float uMB; uniform mat4 uPrevVP; uniform mat4 uCamWorld; uniform vec2 uProjInv; uniform vec2 uProjS; uniform float uFar;
varying vec2 vUv;
${IGN}
float coc(float z){ float d=(z-uDof.y)/max(z,0.05); return d>0.0?clamp((d-0.08)*1.6,0.0,1.0):clamp((-d-0.12)*1.6,0.0,1.0)*uDof.z; }
void main(){
  vec4 h0=textureLod(tHalf,vUv,0.0); float z0=abs(h0.a); vec3 res=h0.rgb; float kd=0.0, km=0.0;
  if(uDof.x>0.002){
    float c0=coc(z0)*uDof.x;
    if(c0>0.01||uDof.z>0.0){
      vec3 acc=h0.rgb; float ws=1.0;
      for(int i=0;i<24;i++){   /* (24 taps on a fixed golden spiral: no per-pixel dither, so no crosshatch and no speckle in a soft background) */
        float fi=float(i)+0.5, r=sqrt(fi/24.0), a=fi*2.39996323;
        vec4 t=textureLod(tHalf,vUv+vec2(cos(a),sin(a))*r*uDof.w*max(c0,0.25*uDof.z)*uTexel,0.0); float zt=abs(t.a), ct=coc(zt)*uDof.x;
        float cr=zt<z0?ct:c0, w=clamp((cr-r)*8.0+0.5,0.0,1.0)*(t.a<0.0&&z0>uDof.y*1.15?0.0:1.0);   /* (a sharp thing in front gives the soft background behind it nothing: no halo round a rider) */
        vec3 tc=min(t.rgb,vec3(3.0)); w*=1.0+min(dot(tc,vec3(0.2126,0.7152,0.0722)),3.0)*0.06;
        acc+=tc*w; ws+=w;
      }
      res=acc/ws; kd=smoothstep(0.03,0.45,c0);
    }
  }
  if(uMB>0.001&&h0.a>0.0&&z0<uFar*0.98){
    vec2 ndc=vUv*2.0-1.0; vec3 wp=(uCamWorld*vec4((ndc.x+uProjS.x)*uProjInv.x*z0,(ndc.y+uProjS.y)*uProjInv.y*z0,-z0,1.0)).xyz;   /* (uProjS: the start shot shifts its lens to one side: without it the whole start was smeared although the lens stood still) */
    vec4 pp=uPrevVP*vec4(wp,1.0); vec2 puv=pp.xy/pp.w*0.5+0.5; vec2 vel=(vUv-puv)*uMB; float vl=length(vel); if(vl>0.025) vel*=0.025/vl;
    if(vl>0.0012){ vec3 acc=res; float n=1.0, jt=ign(gl_FragCoord.xy)-0.5;
      for(int i=1;i<=8;i++){ float f=(float(i)+jt)/8.0-0.5; vec4 t=textureLod(tHalf,vUv-vel*f*2.0,0.0); float m=step(0.0,t.a); acc+=t.rgb*m; n+=m; }   /* (the chased rider's pixels are never smeared into the streak) */
      km=smoothstep(0.0012,0.012,vl); res=mix(res,acc/n,km); }
  }
  gl_FragColor=vec4(res,max(kd,km));
}`;

/* THE RACE FILM's helper (L9): how bright it is round a pixel, in stops: an eighth of the picture's size, then softened once */
const MEAN_FRAG=`
precision highp float; uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
float ll(vec2 o){ vec3 c=min(max(textureLod(tSrc,vUv+o*uTexel,0.0).rgb,vec3(0.0)),vec3(8.0)); return log2(max(dot(c,vec3(0.3,0.6,0.1)),1e-4)); }
void main(){ gl_FragColor=vec4(0.25*(ll(vec2(-1.0,-1.0))+ll(vec2(1.0,-1.0))+ll(vec2(-1.0,1.0))+ll(vec2(1.0,1.0))),0.0,0.0,1.0); }`;
const MEANB_FRAG=`
precision highp float; uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
void main(){ float s=0.0; for(int i=0;i<9;i++){ vec2 o=vec2(float(i-3*(i/3)-1),float(i/3-1)); s+=textureLod(tSrc,vUv+o*1.5*uTexel,0.0).r*(2.0-abs(o.x))*(2.0-abs(o.y)); } gl_FragColor=vec4(s/16.0,0.0,0.0,1.0); }`;

/* the final pass: full size */
const FINAL_FRAG=`
precision highp float;
uniform sampler2D tScene; uniform sampler2D tDepth; uniform sampler2D tHalf; uniform sampler2D tAo; uniform sampler2D tFx; uniform sampler2D tGlow;
uniform vec2 uTexel; uniform vec2 uHSize; uniform float uNear; uniform float uFar;
uniform vec4 uOn;   /* x: contact (ao + shadows), y: the lens, z: glow, w: haze */
uniform vec4 uMix;  /* x: occlusion strength, y: contact shadow strength, z: glow gain, w: fxaa */
uniform vec4 uDof;  /* the lens' depth of field (for the composite: amount, focus, near share) */
uniform mat4 uInvVP; uniform vec3 uCamPos; uniform float uHaze; uniform float uHazeI; uniform float uHazeK;
uniform vec4 uVeil; uniform vec4 uGlass; uniform float uDbg; uniform float uClar; uniform vec4 uTone;   /* uTone x: 0 = THE FILM (FILM_FS), 1 = the lead's ACES and grade, 2 = THE RACE FILM (raceFilm); y: grade, z: saturation, w: contrast */
uniform vec4 uAirF; uniform vec4 uRace; uniform sampler2D tMean;   /* x: the film's gain on the exposure, y: colour, z: the fine detail (2 pixels), w: the wider one (about 24 pixels; 0 = that small pass is off) */
#include <tonemapping_pars_fragment>
#include <packing>
varying vec2 vUv;
${IGN}
/* THE RACE FILM (L9, the owner's seven PS5 pictures measured): the phone's picture went through the Fire TV's film, whose lights double every step (white cloth, clouds and lamps all burnt to one white, clouds in hard steps,
   orange dirt made more orange), and lay under a veil. This curve is steep where the dirt lies (black at black, the floor at 0.20, its lit crumbs at 0.45) and long and soft above it: white cloth stands at 0.6 to 0.8 with its folds,
   only a lamp is white. The colour follows the brightness (two thirds) and each channel (one third): no channel burns out alone. raceRGB below is the same curve on the processor's side */
float rcv(float l){ float g=log2(max(l,1e-6)); return exp2(1.70*g)/(exp2(1.564*g)*1.17+0.098); }
vec3 raceFilm(vec3 c){
  c=max(c,vec3(0.0))*toneMappingExposure*uRace.x; float l=max(dot(c,vec3(0.3,0.6,0.1)),1e-6), y=min(rcv(l),1.0);
  vec3 o=mix(mix(vec3(y),c*(y/l),uRace.y),vec3(rcv(c.r),rcv(c.g),rcv(c.b)),0.35); float m=max(o.r,max(o.g,o.b)); if(m>1.0) o=mix(o,vec3(y),clamp((m-1.0)/max(m-y,1e-4),0.0,1.0));
  o=clamp(mix(o,vec3(y),smoothstep(0.55,1.0,y)*0.55),0.0,1.0);
  return o*mix(vec3(0.95,0.985,1.06),vec3(1.0),smoothstep(0.02,0.30,y))*mix(vec3(1.0),vec3(1.03,1.006,0.955),smoothstep(0.05,0.55,y)); }
/* detail in stops: small steps are carried whole, a big one (the outline of a rider before the stands) hardly: no bright or dark line round an edge */
float rll(vec3 c){ return log2(max(dot(min(max(c,vec3(0.0)),vec3(8.0)),vec3(0.3,0.6,0.1)),1e-4)); }
float rdet(float d,float s){ d/=s; return s*d/(1.0+d*d); }
float lm(vec3 c){ return dot(c,vec3(0.299,0.587,0.114)); }
float pl(vec3 c){ float l=lm(c); return l/(1.0+l); }
vec3 cmp(vec3 x){ x=min(max(x,vec3(0.0)),vec3(64.0)); return x/(1.0+x); }
vec3 unc(vec3 t){ return t/(1.0-min(t,vec3(0.9995))); }
vec3 enc(vec3 c){ c=clamp(c,0.0,1.0); return mix(c*12.92,1.055*pow(c,vec3(1.0/2.4))-0.055,step(0.0031308,c)); }
/* THE PUNCH (2026-12-28: the owner called the film's draft "absolutely perfect"; its colours were measured shot by shot against the race film): the finished picture's own curve: black stays black, the dirt, the cloth and the
   sky come up into the light, white stays white. uPunch = how much of it (0.55 in a race: the seven PS5 pictures' darkest and brightest twentieth lie where this puts ours) */
uniform float uPunch; float pcv(float v){ return (1.0-pow(max(1.0-v,0.0),1.9))*(1.0-exp(-pow(max(v,0.0)/0.16,1.4))); }
vec3 punch(vec3 x){ float l=dot(x,vec3(0.3,0.59,0.11)); vec3 r=x*(pcv(l)/max(l,1e-3)); float m=max(r.r,max(r.g,r.b)); if(m>1.0) r/=m; return mix(x,mix(vec3(pcv(x.r),pcv(x.g),pcv(x.b)),r,0.6),uPunch); }   /* (six tenths by the brightness: brown dirt gets light, not orange) */
float coc(float z){ float d=(z-uDof.y)/max(z,0.05); return d>0.0?clamp((d-0.08)*1.6,0.0,1.0):clamp((-d-0.12)*1.6,0.0,1.0)*uDof.z; }
void main(){
  vec4 s0=texture2D(tScene,vUv); vec3 c=min(max(s0.rgb,vec3(0.0)),vec3(64.0));
  if(uMix.w>0.5){ /* FXAA in the HDR frame, in a tone-compressed space; only on edges */
    vec2 t=uTexel;
    vec3 NW=min(max(texture2D(tScene,vUv+vec2(-1.0,-1.0)*t).rgb,vec3(0.0)),vec3(64.0)), NE=min(max(texture2D(tScene,vUv+vec2(1.0,-1.0)*t).rgb,vec3(0.0)),vec3(64.0)), SW=min(max(texture2D(tScene,vUv+vec2(-1.0,1.0)*t).rgb,vec3(0.0)),vec3(64.0)), SE=min(max(texture2D(tScene,vUv+vec2(1.0,1.0)*t).rgb,vec3(0.0)),vec3(64.0));
    float lM=pl(c), lNW=pl(NW), lNE=pl(NE), lSW=pl(SW), lSE=pl(SE);
    float lMin=min(lM,min(min(lNW,lNE),min(lSW,lSE))), lMax=max(lM,max(max(lNW,lNE),max(lSW,lSE)));
    if(lMax-lMin>max(0.04,lMax*0.12)){   /* (the lead's chain's thresholds, r3d-lead-post.js) */
      vec2 dir=vec2(-((lNW+lNE)-(lSW+lSE)),((lNW+lSW)-(lNE+lSE)));
      float red=max((lNW+lNE+lSW+lSE)*0.03125,0.0078125), rcp=1.0/(min(abs(dir.x),abs(dir.y))+red);
      dir=clamp(dir*rcp,vec2(-8.0),vec2(8.0))*t;
      vec3 A=0.5*(cmp(texture2D(tScene,vUv+dir*(1.0/3.0-0.5)).rgb)+cmp(texture2D(tScene,vUv+dir*(2.0/3.0-0.5)).rgb));
      vec3 B=A*0.5+0.25*(cmp(texture2D(tScene,vUv+dir*-0.5).rgb)+cmp(texture2D(tScene,vUv+dir*0.5).rgb));
      float lB=lm(unc(B)); lB=lB/(1.0+lB);
      c=unc((lB<lMin||lB>lMax)?A:B);
    }
  }
  float dep=texture2D(tDepth,vUv).x, z=dep>=0.9999999?uFar:-perspectiveDepthToViewZ(dep,uNear,uFar);
  /* the half-size layers (the lens, the contact shadows and the occlusion) are put in from the four half-size texels round this pixel, each by how near its depth is to this pixel's own:
     no halo along an outline (a blurred background never takes the sharp rider's colour in front of it, a shadow never crosses onto him) */
  vec4 hw4=vec4(0.0); vec2 hb=vec2(0.0); float hz=1.0, kLens=0.0;
  if(uOn.x>0.5||uOn.y>0.5){ vec2 hp=vUv*uHSize-0.5, f=hp-floor(hp); hb=floor(hp);
    float l0=lm(c); hz=0.0;
    for(int j=0;j<4;j++){ vec2 o=vec2(float(j-2*(j/2)),float(j/2)); vec4 hh=textureLod(tHalf,(hb+o+0.5)/uHSize,0.0); float zh=abs(hh.a), lt=lm(hh.rgb), dl=abs(lt-l0)/(max(lt,l0)+0.02);
      float bl=(o.x>0.5?f.x:1.0-f.x)*(o.y>0.5?f.y:1.0-f.y), dm=max(0.0,1.0-abs(zh-z)/(0.05*z+0.03)); hz+=bl*dm;
      hw4[j]=bl*max(0.002,dm)*max(0.02,exp(-dl*dl*3.0)); }   /* (by the depth and by the colour: no shade crosses onto a lit crumb) */
    hw4/=max(hw4.x+hw4.y+hw4.z+hw4.w,1e-6); }
  if(uOn.y>0.5){ vec4 fx=vec4(0.0); for(int j=0;j<4;j++){ vec2 o=vec2(float(j-2*(j/2)),float(j/2)); fx+=textureLod(tFx,(hb+o+0.5)/uHSize,0.0)*hw4[j]; }
    float kd=uDof.x>0.002?smoothstep(0.03,0.45,coc(z)*uDof.x):0.0, k=max(kd,fx.a*step(0.5,s0.a))*smoothstep(0.05,0.4,hz); if(k>0.001) c=mix(c,fx.rgb,k); kLens=k; }   /* (a pixel none of whose four half-size texels lies at its own depth, a thin edge of the background between a rider's arm and his body, stays sharp: it would take the rider's colour) */
  if(uOn.x>0.5&&dep<0.9999999){
    vec2 a=vec2(0.0); for(int j=0;j<4;j++){ vec2 o=vec2(float(j-2*(j/2)),float(j/2)); a+=textureLod(tAo,(hb+o+0.5)/uHSize,0.0).rg*hw4[j]; }
    if(uDbg>0.5&&uDbg<1.5){ gl_FragColor=vec4(a.r,a.g,min(a.r,a.g),1.0); return; }
    float keep=1.0-smoothstep(1.4,4.5,lm(c));   /* (a lamp or a hot highlight keeps its glow) */
    c*=mix(1.0,a.r,uMix.x*keep)*mix(1.0,a.g,uMix.y*keep);
  }
  if(uDbg>1.5){ gl_FragColor=vec4(uDbg>2.5?vec3(log2(max(z,0.01))/16.0+0.42):(log2(max(c,vec3(1e-4)))+12.0)/18.0,1.0); return; }   /* (a test's own picture: the scene's light before the film, in stops; the depth) */
  /* the dust in the air: warm near the ground, cool higher up (added light: the lamps scatter in it) */
  if(uOn.w>0.5){
    if(dep<0.9999999){
      vec4 wp=uInvVP*vec4(vUv*2.0-1.0,dep*2.0-1.0,1.0); wp.xyz/=wp.w;
      float t=length(wp.xyz-uCamPos), y0=max(min(uCamPos.y,wp.y),0.0), y1=max(max(uCamPos.y,wp.y),0.0);
      float avg=(y1-y0)<0.01?exp(-uHazeK*y0):(exp(-uHazeK*y0)-exp(-uHazeK*y1))/(uHazeK*(y1-y0));
      float fa=1.0-exp(-uHaze*t*avg);
      c+=mix(vec3(0.045,0.058,0.10),vec3(0.17,0.10,0.05),exp(-max(wp.y,0.0)*0.45))*fa*uHazeI;
    } else {
      vec4 wp=uInvVP*vec4(vUv*2.0-1.0,1.0,1.0); vec3 dir=normalize(wp.xyz/wp.w-uCamPos);
      c+=vec3(0.020,0.026,0.062)*exp(-max(dir.y,0.0)*7.0)*uHazeI;
    }
  }
  if(uTone.x>1.5&&dep<0.9999999&&kLens<0.98&&uRace.z+uRace.w>0.001){ /* (the race film's detail: the crumbs, folds and ruts against their neighbours and against what lies round them; the sky stays soft) */
    vec2 t=uTexel*2.0; float l0=rll(texture2D(tScene,vUv).rgb), k=0.0;
    if(uRace.z>0.001) k+=uRace.z*rdet(l0-0.25*(rll(texture2D(tScene,vUv+vec2(t.x,0.0)).rgb)+rll(texture2D(tScene,vUv-vec2(t.x,0.0)).rgb)+rll(texture2D(tScene,vUv+vec2(0.0,t.y)).rgb)+rll(texture2D(tScene,vUv-vec2(0.0,t.y)).rgb)),0.7);
    if(uRace.w>0.001) k+=uRace.w*rdet(l0-textureLod(tMean,vUv,0.0).r,0.9);
    c*=exp2(k*(1.0-kLens)); }
  if(uClar>0.001&&uTone.x>0.5&&uTone.x<1.5&&kLens<0.98){ /* CLARITY (r3d-lead-post.js, the same lines): the crumbs, folds and ruts keep their fine contrast through the grade; the detail is the scene's own
       (the pixel as drawn against its neighbours as drawn: the dust and the shade put in above are no detail, and lifted the whole picture), none where the lens has softened the pixel */
    vec2 t=uTexel*2.0; vec3 cc=cmp(texture2D(tScene,vUv).rgb);
    vec3 nb=0.25*(cmp(texture2D(tScene,vUv+vec2(t.x,0.0)).rgb)+cmp(texture2D(tScene,vUv-vec2(t.x,0.0)).rgb)+cmp(texture2D(tScene,vUv+vec2(0.0,t.y)).rgb)+cmp(texture2D(tScene,vUv-vec2(0.0,t.y)).rgb));
    vec3 d=clamp(cc-nb,vec3(-0.12),vec3(0.12)); float k=uClar*(1.0-smoothstep(0.55,0.85,lm(cc)))*(1.0-kLens);
    c+=unc(min(max(cc+d*k,vec3(0.0)),vec3(0.99)))-unc(min(cc,vec3(0.99))); }
  if(uOn.z>0.5) c+=texture2D(tGlow,vUv).rgb*uMix.z;
  /* THE FILM: the Fire TV's own curve (r3d-look.js FILM_FS), then the glass of the TV picture: the lamps' veil, the vignette, a breath of grain */
  if(uTone.x>1.5&&dep<0.9999999) c+=uAirF.rgb*(uAirF.w+(1.0-uAirF.w)*(1.0-exp(-min(z,500.0)*0.010)));   /* (the lens never sees a perfect black: a breath of the place's own dark near by, twice to three times as much through 100 m of air: a tyre keeps its blocks, a dark roof its steel) */
  c=uTone.x>1.5?raceFilm(c):CustomToneMapping(c);
  if(uTone.x>0.5&&uTone.x<1.5){ float lum=dot(c,vec3(0.2126,0.7152,0.0722));   /* (the lead's grade over the film, r3d-lead-post.js, the same numbers: a breath of cool shade and warm light, an S-curve) */
    c*=mix(vec3(1.0),vec3(0.94,0.985,1.07),(1.0-smoothstep(0.0,0.28,lum))*0.75*uTone.y); c*=mix(vec3(1.0),vec3(1.02,1.004,0.975),smoothstep(0.22,0.85,lum)*0.60*uTone.y);
    lum=dot(c,vec3(0.2126,0.7152,0.0722)); c=mix(vec3(lum),c,1.0+(uTone.z-1.0)*uTone.y);
    vec3 g=pow(max(c,0.0),vec3(1.0/2.2)); g=mix(g,g*g*(3.0-2.0*g),uTone.w*uTone.y); c=pow(g,vec3(2.2)); }
  if(uTone.x>0.5){ /* the lead's vignette and grain (r3d-lead-post.js) */
    vec2 q=(vUv-0.5)*vec2(uTexel.y/uTexel.x,1.0); c*=1.0-uGlass.x*smoothstep(0.30,1.05,length(q)*1.18);
    vec3 o=enc(c); if(uPunch>0.001) o=punch(o); float lum=dot(c,vec3(0.2126,0.7152,0.0722)), n=ign(gl_FragCoord.xy+uGlass.zw)-0.5;
    gl_FragColor=vec4(o+n*(uGlass.y*(1.0-0.6*lum)+0.0035),1.0); return; }
  vec3 o=enc(c);
  vec2 vP=vUv*2.0-1.0; float r=dot(vP,vP*vec2(0.62,0.5)), v=uGlass.x*r*r;
  vec2 gc=floor(gl_FragCoord.xy*0.5)+uGlass.zw; vec3 q=fract(vec3(gc.xyx)*0.1031); q+=dot(q,q.yzx+33.33); float n=fract((q.x+q.y)*q.z);
  o=uVeil.rgb*(1.0+uVeil.w*vP.y)+vec3(n*uGlass.y)+o*(1.0-min(v+uGlass.y*0.55,1.0));
  gl_FragColor=vec4(o,1.0);
}`;

/* the race film for one colour on the processor's side (r3d-look.js: the sky, the air and the outdoor ground answer it); e = the exposure times the film's gain; o = the finished colour, 0..1 as the eye sees it */
export const RACE_SAT=(night,face)=>face?(night?0.80:0.92):(night?0.94:1.0);   /* (the new dark soil is a dull brown of its own: the film leaves it its colour; it took a fifth away while the floor was orange. A face that fills the picture keeps the calmer skin) */
const rcvJ=l=>{ const g=Math.max(l,1e-6), a=Math.pow(g,1.70); return a/(Math.pow(g,1.564)*1.17+0.098); }, sm9=(a,b,x)=>{ x=Math.min(1,Math.max(0,(x-a)/(b-a))); return x*x*(3-2*x); }, sr9=x=>x<=0.0031308?x*12.92:1.055*Math.pow(x,1/2.4)-0.055;
export function raceRGB(r,g,b,e,o,sat){
  const c=[Math.max(0,r)*e,Math.max(0,g)*e,Math.max(0,b)*e], l=Math.max(0.3*c[0]+0.6*c[1]+0.1*c[2],1e-6), y=Math.min(1,rcvJ(l)), s=sat!=null?sat:1.0, q=c.map(x=>(y+(x*y/l-y)*s)*0.65+rcvJ(x)*0.35), m=Math.max(q[0],q[1],q[2]), k=m>1?Math.min(1,(m-1)/Math.max(m-y,1e-4)):0, h=sm9(0.55,1,y)*0.55, a=sm9(0.02,0.30,y), w=sm9(0.05,0.55,y), A=[0.95,0.985,1.06], B=[1.03,1.006,0.955];
  o=o||[0,0,0]; for(let i=0;i<3;i++){ let x=q[i]+(y-q[i])*k; x=Math.min(1,Math.max(0,x+(y-x)*h)); o[i]=sr9(Math.min(1,x*(A[i]+(1-A[i])*a)*(1+(B[i]-1)*w))); } return o;
}

const AIRN=[0.0080,0.0086,0.0105,0.36], AIRD=[0.0046,0.0050,0.0060,0.62];   /* (the light the lens and the air put over a black: at 200 m, and its share close by; night, day) */
export function createPhonePost(renderer,f0){
  const F0=Object.assign({motionBlur:0,haze:0,hazeI:1,bloom:1,bloomThreshold:2.2,bloomKnee:0.6,glowK:0.3,dof:true,aa:"fxaa",vignette:0.3,grain:0.03,exposure:null,tone:"race",raceGain:null,raceSat:null,detail:0.8,struct:0.6,grade:1,sat:1.0,contrast:0.30,clarity:0.45,ao:1,aoR:0.6,aoR2:0.14,aoFar:36,aoK:1.55,cs:1,csLen:0.50,csThick:0.32,csK:0.72,night:true,aoDebug:false},f0||{});
  const KEY=F0.key||new THREE.Vector3(0.5,0.8,0.3);
  const P={flags:F0,dead:false,phone:true,dbg:null}, PS=createPhoneShadow();
  const fsGeo=new THREE.BufferGeometry(); fsGeo.setAttribute("position",new THREE.Float32BufferAttribute([-1,3,0,-1,-1,0,3,-1,0],3)); fsGeo.setAttribute("uv",new THREE.Float32BufferAttribute([0,2,0,0,2,0],2));
  const fsMesh=new THREE.Mesh(fsGeo,null); fsMesh.frustumCulled=false; const fsScene=new THREE.Scene(); fsScene.add(fsMesh); const fsCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const mk=(frag,uni,extra)=>new THREE.ShaderMaterial(Object.assign({uniforms:uni,vertexShader:VERT,fragmentShader:frag,depthTest:false,depthWrite:false,toneMapped:false,fog:false},extra||{}));
  const U={tScene:{value:null},tDepth:{value:null},tHalf:{value:null},tAo:{value:null},tFx:{value:null},tGlow:{value:null},tSrc:{value:null},
    uTexel:{value:new THREE.Vector2()},uHTexel:{value:new THREE.Vector2()},uHSize:{value:new THREE.Vector2()},uNear:{value:0.5},uFar:{value:4200},uProjInv:{value:new THREE.Vector2(1,1)},uProjS:{value:new THREE.Vector2()},uKeyV:{value:new THREE.Vector3(0,1,0)},
    uAo:{value:new THREE.Vector4(0.6,0.14,36,1)},uCs:{value:new THREE.Vector4(0.45,0.32,0.55,1)},uStep:{value:new THREE.Vector2()},
    uThresh:{value:1.35},uKnee:{value:0.45},uGain:{value:1},
    uDof:{value:new THREE.Vector4(0,8,0,12)},uMB:{value:0},uPrevVP:{value:new THREE.Matrix4()},uCamWorld:{value:new THREE.Matrix4()},
    uOn:{value:new THREE.Vector4()},uMix:{value:new THREE.Vector4(1,0.55,0.6,1)},uInvVP:{value:new THREE.Matrix4()},uCamPos:{value:new THREE.Vector3()},uHaze:{value:0},uHazeI:{value:1},uHazeK:{value:0.22},
    uVeil:{value:new THREE.Vector4()},uGlass:{value:new THREE.Vector4(0.2,0.028,0,0)},uDbg:{value:0},uClar:{value:0},uPunch:{value:0},uTone:{value:new THREE.Vector4(0,1,1.02,0.62)},toneMappingExposure:{value:1},uRace:{value:new THREE.Vector4(1,1,0,0)},uAirF:{value:new THREE.Vector4()},tMean:{value:null}};
  /* every pass its own uniforms object over the shared values (a pass that sets tSrc does not change another's) */
  const own=names=>{ const o={}; names.forEach(n=>{ o[n]=U[n]; }); return o; };
  const mPack=mk(PACK_FRAG,own(["tScene","tDepth","uTexel","uNear","uFar"]));
  U.uUpV={value:new THREE.Vector3(0,1,0)}; U.tShadow={value:null}; U.uShadowM={value:new THREE.Matrix4()}; U.uShadowT={value:new THREE.Vector2(1/1024,1/1024)}; U.uShOn={value:0};
  const mContact=mk(CONTACT_FRAG,own(["tHalf","uHTexel","uProjInv","uProjS","uKeyV","uAo","uCs","tShadow","uShadowM","uCamWorld","uShadowT","uShOn","uUpV","tDepth","uNear","uFar"]));
  const eU1=own(["tHalf"]); eU1.tAo={value:null}; eU1.uStep={value:new THREE.Vector2()};
  const mEdgeX=mk(EDGE_FRAG,eU1);
  const mGPre=mk(GPRE_FRAG,{tSrc:{value:null},uTexel:{value:new THREE.Vector2()},uThresh:U.uThresh,uKnee:U.uKnee});
  const mGDown=mk(GDOWN_FRAG,{tSrc:{value:null},uTexel:{value:new THREE.Vector2()}});
  const mGUp=mk(GUP_FRAG,{tSrc:{value:null},uTexel:{value:new THREE.Vector2()},uGain:{value:1}},{transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendEquation:THREE.AddEquation});
  const lU=own(["tHalf","uDof","uMB","uPrevVP","uCamWorld","uProjInv","uProjS","uFar"]); lU.uTexel={value:new THREE.Vector2()};
  const mLens=mk(LENS_FRAG,lU);
  const mMean=mk(MEAN_FRAG,{tSrc:{value:null},uTexel:{value:new THREE.Vector2()}}), mMeanB=mk(MEANB_FRAG,{tSrc:{value:null},uTexel:{value:new THREE.Vector2()}});
  const mFinal=mk(FINAL_FRAG,own(["uRace","uAirF","tMean","tScene","tDepth","tHalf","tAo","tFx","tGlow","uTexel","uHSize","uNear","uFar","uOn","uMix","uDof","uInvVP","uCamPos","uHaze","uHazeI","uHazeK","uVeil","uGlass","uDbg","uClar","uTone","toneMappingExposure"]));
  const sizeV=new THREE.Vector2(), prevVP=new THREE.Matrix4(), V3=new THREE.Vector3();
  let W=0,H=0, rtScene=null, depthTex=null, rtHalf=null, rtAo=null, rtAo2=null, rtFx=null, rtMean=null, rtMean2=null, glow=[], mbAmt=0, dofAmt=0, dofFocus=8, lensD=0, bandFar=0, aoWant=true, faceOn=false, lastPasses=0, nPic=0, dofNow=0, focusNow=8;
  const rt=(w,h,o)=>new THREE.WebGLRenderTarget(Math.max(1,w),Math.max(1,h),Object.assign({type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,stencilBuffer:false,generateMipmaps:false},o||{}));
  function free(){ [rtScene,rtHalf,rtAo,rtAo2,rtFx,rtMean,rtMean2].forEach(t=>{ if(t) t.dispose(); }); if(depthTex) depthTex.dispose(); glow.forEach(t=>t.dispose()); glow=[]; rtScene=rtHalf=rtAo=rtAo2=rtFx=rtMean=rtMean2=depthTex=null; }
  function build(){
    renderer.getDrawingBufferSize(sizeV); const w=Math.max(2,Math.round(sizeV.x)), h=Math.max(2,Math.round(sizeV.y));
    if(w===W&&h===H&&rtScene) return;
    free(); W=w; H=h; const hw=Math.ceil(W/2), hh=Math.ceil(H/2);
    depthTex=new THREE.DepthTexture(W,H,THREE.UnsignedIntType);
    rtScene=rt(W,H,{depthBuffer:true,depthTexture:depthTex});
    rtHalf=rt(hw,hh); rtFx=rt(hw,hh); rtMean=rt(Math.ceil(hw/4),Math.ceil(hh/4)); rtMean2=rt(rtMean.width,rtMean.height);
    rtAo=rt(hw,hh,{type:THREE.UnsignedByteType}); rtAo2=rt(hw,hh,{type:THREE.UnsignedByteType});
    let gw=hw, gh=hh; for(let k=0;k<2;k++){ glow.push(rt(gw,gh)); gw=Math.max(2,Math.ceil(gw/2)); gh=Math.max(2,Math.ceil(gh/2)); }   /* (half and quarter: the glow's step down and back) */
  }
  function pass(mat,target){ fsMesh.material=mat; renderer.setRenderTarget(target); renderer.render(fsScene,fsCam); }
  function src(mat,tex,w,h){ mat.uniforms.tSrc.value=tex; mat.uniforms.uTexel.value.set(1/w,1/h); }
  const DEG=Math.PI/180;
  P.render=function(scene,cam,tw){
    build(); nPic++; const F=P.dbg?Object.assign({},F0,P.dbg):F0;   /* (P.dbg: a test's own flags over the game's, for pictures side by side; the game never sets it) */
    const ac=renderer.autoClear;
    if(F.pcss!==false) PS.frame(scene,F.night,true); else { PS.off(); PS.frame(scene,F.night,true); PS.off(); }   /* the soft shadows (r3d-phone-shadow.js): the key light's radius for this frame */
    renderer.autoClear=true; renderer.setRenderTarget(rtScene); renderer.render(scene,cam); renderer.autoClear=false;
    const hw=rtHalf.width, hh=rtHalf.height, pe=cam.projectionMatrix.elements;
    U.uTexel.value.set(1/W,1/H); U.uHTexel.value.set(1/hw,1/hh); U.uHSize.value.set(hw,hh); U.uNear.value=cam.near; U.uFar.value=cam.far; U.uProjInv.value.set(1/pe[0],1/pe[5]); U.uProjS.value.set(pe[8],pe[9]);
    U.tScene.value=rtScene.texture; U.tDepth.value=depthTex;
    cam.updateMatrixWorld(); U.uCamWorld.value.copy(cam.matrixWorld); U.uInvVP.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse); U.uCamPos.value.setFromMatrixPosition(cam.matrixWorld);
    /* the lens this frame: a long lens (30 degrees and less) blurs what lies behind the subject; the shows and replays keep the amount r3d-look.js gives (their near field too) */
    const fov=cam.fov||50, longK=1-Math.min(1,Math.max(0,(fov-16)/(32-16))), longAmt=F.dof&&lensD>0?longK*longK*(3-2*longK):0;
    /* (the focus: the farthest rider in the view (race3d.js subjectDist, P.setBand) and a little more: every rider sharp, what lies behind them soft) */
    const sub=lensD>0?lensD:dofFocus, far=bandFar>0?Math.min(Math.max(bandFar,sub),sub*1.6+6):sub, amt=longAmt, near=0, foc=far*1.04+2.5; bandFar=0;   /* (the owner's brief: depth of field only when the camera is long; the close chase stays sharp. The riders round the subject (up to 1.6 times as far) are sharp too) */
    dofNow+=(amt-dofNow)*0.35; focusNow=foc;
    const tq=Math.tan(Math.max(1,fov)*Math.PI/360), rInf=Math.min(2.2,0.0007*hh/(tq*tq*Math.max(8,sub)));   /* (the blur at infinity of a real lens on a television camera that holds the rider the same size: a long lens, a far subject. In half-size pixels, at most 2.2: the crowd soft, never a smear) */
    U.uDof.value.set(dofNow>0.004&&rInf>0.35?dofNow:0,focusNow,near,rInf);
    U.uMB.value=F.motionBlur>0?Math.min(1,F.motionBlur)*mbAmt*0.55:0; U.uPrevVP.value.copy(prevVP);
    const aoOn=F.ao>0&&aoWant, lensOn=U.uDof.value.x>0.002||U.uMB.value>0.001, glowOn=F.bloom>0, hazeOn=F.haze>0;
    let n=1;
    pass(mPack,rtHalf); U.tHalf.value=rtHalf.texture; n++;
    if(aoOn){
      const kl0=PS.light(); if(kl0&&kl0.target){ V3.subVectors(kl0.position,kl0.target.position); if(V3.lengthSq()<1e-6) V3.copy(KEY); } else V3.copy(KEY);   /* (the key light's own direction this frame) */
      V3.normalize().transformDirection(cam.matrixWorldInverse); U.uKeyV.value.copy(V3); U.uUpV.value.set(0,1,0).transformDirection(cam.matrixWorldInverse);
      U.uAo.value.set(F.aoR,F.aoR2,F.aoFar*Math.min(4.5,Math.max(1,0.466/tq)),F.aoK);   /* (a long lens magnifies: the shade under a bike 80 m away is as large in the picture as under one at 18 m through a 50-degree lens) */ U.uCs.value.set(F.csLen,F.csThick,F.csK,F.cs>0?1:0);
      const kl=PS.light(), sm=kl&&kl.shadow&&kl.shadow.map; U.uShOn.value=sm&&F.aoLit!==false&&renderer.shadowMap.enabled?1:0;
      if(U.uShOn.value){ U.tShadow.value=sm.texture; U.uShadowM.value.copy(kl.shadow.matrix); U.uShadowT.value.set(1/sm.width,1/sm.height); } else U.tShadow.value=null;
      pass(mContact,rtAo);
      eU1.tAo.value=rtAo.texture; eU1.uStep.value.set(1/hw,1/hh); pass(mEdgeX,rtAo2); U.tAo.value=rtAo2.texture; n+=2;
    }
    if(glowOn){
      U.uThresh.value=F.bloomThreshold; U.uKnee.value=F.bloomKnee;
      src(mGPre,rtHalf.texture,hw,hh); pass(mGPre,glow[0]);
      src(mGDown,glow[0].texture,glow[0].width,glow[0].height); pass(mGDown,glow[1]);
      src(mGUp,glow[1].texture,glow[1].width,glow[1].height); mGUp.uniforms.uGain.value=1.0; pass(mGUp,glow[0]);   /* (two levels: a tight halo round a lamp, never a blown blob) */
      U.tGlow.value=glow[0].texture; n+=3;
    }
    const race=F.tone==="race", lp=renderer.__mxLive&&renderer.__mxLive.pieces, stOn=race&&F.struct>0&&!(lp&&lp.struct===false);   /* (its own piece on the ladder: "struct", r3d-quality.js) */
    if(stOn){ src(mMean,rtHalf.texture,hw,hh); pass(mMean,rtMean2); src(mMeanB,rtMean2.texture,rtMean2.width,rtMean2.height); pass(mMeanB,rtMean); U.tMean.value=rtMean.texture; n+=2; }
    U.uRace.value.set(F.raceGain!=null?F.raceGain:faceOn?1.0:P.raceGain(F.night),F.raceSat!=null?F.raceSat:RACE_SAT(F.night,faceOn),race?F.detail||0:0,stOn?F.struct:0);
    { const a=F.airF||(F.night?AIRN:AIRD); U.uAirF.value.set(a[0],a[1],a[2],a[3]); }
    if(lensOn){ lU.uTexel.value.set(1/hw,1/hh); pass(mLens,rtFx); U.tFx.value=rtFx.texture; n++; }
    U.uOn.value.set(aoOn?1:0,lensOn?1:0,glowOn?1:0,hazeOn?1:0);
    U.uMix.value.set(Math.min(1,F.ao),F.cs>0?Math.min(1,F.cs)*F.csK:0,F.glowK*F.bloom,F.aa==="none"?0:1); U.uClar.value=F.clarity||0;
    U.uHaze.value=F.haze; U.uHazeI.value=F.hazeI; U.uDbg.value=+F.aoDebug||0; U.uPunch.value=race?(F.punch!=null?F.punch:faceOn?0.30:0.55):0; U.uTone.value.set(race?2:F.tone==="lead"?1:0,F.grade!=null?F.grade:1,F.sat!=null?F.sat:1.02,F.contrast!=null?F.contrast:0.62);
    U.toneMappingExposure.value=F.exposure!=null?F.exposure:renderer.toneMappingExposure;
    /* the glass of the plain frame (r3d-look.js glassMesh), the same numbers */
    const up=Math.min(0.6,Math.max(0,-cam.matrixWorld.elements[9]+0.15));
    if(F.night) U.uVeil.value.set(0.013+0.030*up,0.014+0.032*up,0.017+0.036*up,0.7); else U.uVeil.value.set(0.007,0.008,0.010,0.5);
    if(F.tone!=="film") U.uGlass.value.set(F.vignette!=null?F.vignette:0.34,F.grain!=null?F.grain:0.035,(nPic*37)%251,(nPic*91)%239);
    else U.uGlass.value.set(F.night?0.20:0.14,F.night?0.028:0.012,(nPic*37)%251,(nPic*91)%239);   /* (THE FILM: the TV glass' own numbers) */
    pass(mFinal,null); n++;
    lastPasses=n; renderer.setRenderTarget(null); renderer.autoClear=ac;
  };
  P.raceGain=night=>night?0.75:0.70;   /* (how much of the tier's exposure the race film takes: r3d-look.js hands the same number to the sky, the air and the ground. An interview fills the picture with a face lit for the old film: there it takes all of it, the skin stands where it stood) */
  P.resize=function(){ /* the targets follow the drawing buffer: build() looks at it every frame */ };
  P.setFlags=function(f){ Object.assign(F0,f||{}); };
  P.setDof=function(amount,focus){ dofAmt=amount||0; dofFocus=Math.max(0.5,focus||8); };
  P.setLens=function(d){ lensD=d>0?d:0; };   /* the distance to the rider the picture is about (0 = none): the focus of a long lens */
  P.setBand=function(far){ bandFar=far>0?far:0; };   /* the farthest rider in a long lens' view this frame (race3d.js subjectDist): the far end of what stays sharp */
  P.setAo=function(on,face){ aoWant=!face; faceOn=!!face; };   /* (face: the reporter's interview fills the picture with a face: the grainy taps and the short ray toward the key laid brown blotches on her neck. Otherwise: r3d-look.js asks for the lead's contact shadows only when a subject is near; the phone's picture keeps its own on every shot: the ladder's cut is flags.ao = 0) */
  P.setMotion=function(prev,_,dt){ prevVP.copy(prev); mbAmt=dt>0?Math.min(1,0.017/dt):1; };   /* (the shutter stays the same whatever the frame rate: a phone that draws 25 pictures a second smeared the track more than twice as far as one that draws 60; a cut passes the camera's own matrix: no motion. The phone's pan blur is the whole frame's, the chased rider masked) */
  P.info=function(){ const F=F0; return {w:W,h:H,passes:lastPasses,targets:rtScene?6+glow.length:0,dof:true,depth:true,aa:F.aa,msaa:0,bloom:F.bloom>0,half:true,ao:F.ao>0,fmt:"rgba16f",ldr:false,phone:true,lens:+dofNow.toFixed(2),focus:+focusNow.toFixed(1),pcss:PS.info()}; };
  P.dispose=function(){ P.dead=true; PS.off(); free(); [mPack,mContact,mEdgeX,mMean,mMeanB,mGPre,mGDown,mGUp,mLens,mFinal].forEach(m=>m.dispose()); fsGeo.dispose(); };
  return P;
}
