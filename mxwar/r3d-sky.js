/* MOTOCROSS WAR 3D - THE DAY SKY (number 30 E). A plain blue gradient is what a game's sky looks like; a TV camera's sky has a pale hazy foot, light round the sun, thin high streaks and, on most days,
   a few low flat-bottomed clouds that drift very slowly. One patch of the sky dome's own material (no new draw call, no new texture): the gradient stays, the pixel shader lays over it
   (1) the sun's own light, wide and warm, (2) a hazy foot, (3) cirrus: long thin streaks high up, (4) cumulus: low, lit from the sun's side, dark and flat underneath, fading into the haze at the horizon.
   The sprite clouds of r3d-outdoor.js (venues with clouds 1..3) stay in front of it. Fragment shader only, 4 hashed noise reads a layer, no derivatives; nothing is allocated per frame. Reduced motion: it stands still. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
function stillWorld(){ try{ const d=document.documentElement, B=(typeof window!=="undefined")&&window.BGUI; return d.getAttribute("data-effects")==="reduced"||d.getAttribute("data-motion")==="reduce"||!!(B&&B.reducedMotion&&B.reducedMotion()); }catch(e){ return false; } }

/* THE PANORAMA (light and air team): the clouds of a round are one picture, made in the studio from a slice through a lit 3D noise volume (bright torn edges, dark bellies, thin streaks):
   art/sky-<kind>-lo.webp (1024x256, the TV) or -hi.webp (2048x512, a phone drawing for the TV). Columns = the turn from the sun (the middle is the sun), rows = (the elevation / 90 degrees)^0.6, the zenith on top;
   straight alpha. Until it has arrived (or if it never does) the sky keeps the procedural clouds below. One texture a kind, kept for every world. */
const PANOS={};
/* the pictures made by the sky team's ray march (alpha = the cloud's own opacity): [how much screen-scale detail tears their edges] */
const LINEAR={torn:[0.60,15.0,0.68,0.60],heap:[0.55,16.0,0.76,0]};   /* ([fine detail, its scale, the bellies' light (review 3: "the belly only light grey": the shade of a bank 0.45 to 0.55), high wisps above the banks (review 3: "a plain gradient above")]) */
/* (sky team, review 3: "the golden evening has no gold away from the sun": a low sun lights the faces of the clouds opposite it, warm, their shade goes blue-grey, and the sky there is a clear
   blue-grey down to the horizon: the amber belongs to the sun's side. Per picture: [horizon away from the sun (linear), its share, the clouds' lit tint r, g, b, its share]) */
const ANTI={eve:[0.30,0.38,0.56,0.70,1.32,1.06,0.82,0.75,0.65,1.0],dusk:[0.20,0.24,0.46,0.75,0.95,0.92,1.06,0.70,0,0]};   /* (+ [8] review 4: a low sun behind the lens lights the clouds opposite it from the front: warm faces and soft blue-grey shade, brighter than the sky behind them, never dark streaks; [9] the sky half way up on that side a deeper blue-grey, not pale lilac) */   /* (dusk over a stadium: away from the sun the low sky turns deep blue and the clouds blue-grey; the afterglow stays on the sun side) */
/* THE DECKS (sky team, second round: "heavy torn clouds with bright edges and dark bellies"): a day's clouds are one picture made by a ray march through a field of real 3D cloud: the sun's light marched
   through the cloud to every point (lit tops and sides, shaded bellies), the sky's light dimmed by the cloud above it, the bright forward glow at the thin edges in front of the sun, the air fading the far ones.
   art/sky-<kind>-lo.webp 2048x512 (the TV), -hi.webp 4096x1024 (a phone drawing for the TV); columns = the turn from the sun (the sun in the middle), rows = (the sine of the height)^0.6, the zenith on top.
   A mood names its picture in .deck (r3d-mood.js); its .pano stays the old picture's name, which the puddles and the meadow still read. The picture carries its own gain: the mood's tint and cov are for the old ones.
   Per picture: [fine tearing of the edges at the screen's scale, the horizon's veil, the sun's glow in the clear air (0 under a shut sky), the deck's height in km, the wind in m/s (the drift), the gain r, g, b, a veil over all] */
export const DECK={cumulus:[0.22,0.55,1.00,2.6,4, 0.93,0.93,0.945,0], towers:[0.20,0.55,1.00,3.2,5, 1.02,1.02,1.03,0], golden:[0.20,0.50,0.50,2.8,4, 1,1,1,0], humid:[0.15,0.80,0.90,1.9,3, 1,1,1,0.12],
  deck:[0.15,0.60,0.15,1.4,6, 0.92,0.92,0.93,0], nimbus:[0.12,0.70,0.00,1.6,9, 0.82,0.82,0.84,0], break:[0.20,0.50,0.50,3.0,7, 0.95,0.95,0.96,0], afterglow:[0.18,0.45,0.30,3.5,3, 1,1,1,0], citynight:[0.24,0.45,0.00,1.6,3, 0.104,0.104,0.116,0]};
/* (sky team, third round: no two places under the same sky: each place sees its picture mirrored or not (the light stays right: it is the same either side of the sun) and turned by up to this many degrees; not at all where the sun stands in a gap of its own) */
/* [the most degrees it turns, 1: only away from the sun (the light near the sun stays where the picture has it: the gap round a low sun stays on the sun), the most the drift starts ahead (radians of its slow swing; 0 where the sun must start in its gap)] */
const DECK_TURN={cumulus:[45,1,0.3],towers:[45,1,0.3],golden:[45,1,0],humid:[45,1,0.3],deck:[180,0,0.3],nimbus:[180,0,0.25],break:[45,1,0],afterglow:[45,1,0.3],citynight:[180,0,0.3]};
function deckTurn(kind,seed){ let h=Math.imul((seed|0)^0x5bd1e995,0x9E3779B1); h^=h>>>15; h=Math.imul(h,0x85ebca6b); h^=h>>>13; const T=DECK_TURN[kind]||[0,0,0], r=(h>>>8)/16777216, r2=((h>>>3)&1023)/1023; return [(h&1)?-1:1,T[0]/360*(2*r-1),T[1],T[2]*(2*r2-1)]; }
ANTI.golden=ANTI.break=ANTI.eve; ANTI.afterglow=ANTI.dusk;   /* (the evening's sky away from the sun, as for the old pictures) */
const SKY_G="?g=191";   /* (the pictures are kept by the devices for good: a changed picture needs a new address) */
export function panoTex(kind,hi,onLoad){
  const f="art/sky-"+kind+(hi?"-hi":"-lo")+".webp"; let t=PANOS[f];
  if(!t){ t=PANOS[f]=new THREE.Texture(); t.name=f; t.flipY=false; t.colorSpace=THREE.SRGBColorSpace; t.wrapS=THREE.RepeatWrapping; t.wrapT=THREE.ClampToEdgeWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearFilter; t.generateMipmaps=false; t.premultiplyAlpha=false;   /* (no mipmaps: the picture is always enlarged on a screen, and the seam where the turn wraps would show a line) */
    const D=t.userData={cb:[],ok:false}, lo=hi?new URL("./art/sky-"+kind+"-lo.webp"+SKY_G,import.meta.url).href:null; let n=0, url=new URL("./"+f+SKY_G,import.meta.url).href;
    const get=()=>{ const im=new Image(); im.onload=()=>{ t.image=im; t.needsUpdate=true; D.ok=true; D.cb.splice(0).forEach(g=>{ try{ g(); }catch(e){} }); }; im.onerror=()=>{ if(lo&&url!==lo){ url=lo; get(); } else if(n<3) setTimeout(get,[1500,5000,15000][n++]); }; im.src=url; }; get(); }   /* (a phone's picture that is not there: the TV's, at once) */
  if(t.userData.ok) Promise.resolve().then(()=>{ try{ onLoad(); }catch(e){} }); else t.userData.cb.push(onLoad);   /* (a picture that is already there answers a moment later: the caller has its texture in hand by then) */
  return t;
}
const NOISE=`float h2(vec2 p){ p=fract(p*vec2(0.1031,0.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1.0,0.0)),f.x),mix(h2(i+vec2(0.0,1.0)),h2(i+vec2(1.0,1.0)),f.x),f.y); }
float fb4(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }`;

/* the view through the drifting deck: where a view meets the deck (uDrift.y km up), moved back by the wind (uDrift.xz km); unchanged at the horizon, so the far clouds hardly move and nothing tears there */
const DECK_FS=`float deckU(vec3 d,vec3 sn){ float a=atan(d.x,d.z)-atan(sn.x,sn.z); a=mod(a+3.14159265,6.2831853)-3.14159265; return fract(uMir.x*a*0.15915494+0.5+uMir.y*(uMir.z>0.5?clamp((abs(a)-0.52)/2.09,0.0,1.0):1.0)); }
vec3 deckDir(vec3 d){ if(uDrift.y<=0.0||d.y<0.02) return d; float k=smoothstep(0.02,0.10,d.y); vec2 p=d.xz*(uDrift.y/d.y)-uDrift.xz*k; return normalize(vec3(p.x,uDrift.y,p.y)); }`;
/* sky: the dome mesh (MeshBasicMaterial with vertex colours); o: {sun: [x,y,z] (any length), cloud: 0..3 (the venue's clouds), haze: 0..1, hor: [r,g,b] linear (the horizon's colour), seed, still} */
export function skyShade(sky,o){
  const m=sky.material, s=o.sun, l=Math.hypot(s[0],s[1],s[2])||1, c=o.cloud|0, hz=o.haze==null?0.4:o.haze, hor=o.hor||[0.7,0.78,0.85];
  const PA=o.pano||null, EMPTY=new THREE.DataTexture(new Uint8Array([0,0,0,0]),1,1); EMPTY.needsUpdate=true;
  const LIN=PA&&LINEAR[PA.kind], DK=PA&&DECK[PA.kind]||null;   /* (sky team: a picture whose alpha is already the cloud's real opacity, made by a ray march: no hard edge laid on it) */
  const U={uPano:{value:EMPTY},uPanoOn:{value:0},uPanoCov:{value:DK?1:PA?PA.cov:1},uPanoTint:{value:new THREE.Vector3().fromArray(DK?DK.slice(5,8):PA&&PA.tint||[1,1,1])},uPanoDet:{value:PA&&PA.tint&&PA.tint[4]!=null?PA.tint[4]:PA&&(PA.kind==="grey"||PA.kind==="storm")?0.12:LIN?LIN[0]:0.32},uPanoLin:{value:LIN?1:0},uPanoQ:{value:LIN&&LIN[1]||9.0},uK:{value:1},uFilm:{value:new THREE.Vector3(1,1,1)},uHorA:{value:new THREE.Vector4().fromArray(ANTI[PA&&PA.kind]||[0,0,0,0])},uPanoVeil:{value:DK?DK[8]:PA&&PA.tint&&PA.tint[3]||0},uCloF:{value:(ANTI[PA&&PA.kind]||[])[8]||0},uSkyA:{value:(ANTI[PA&&PA.kind]||[])[9]||0},uPanoBel:{value:LIN&&LIN[2]!=null?LIN[2]:1},uPanoWisp:{value:LIN&&LIN[3]||0},uCloA:{value:new THREE.Vector4().fromArray((ANTI[PA&&PA.kind]||[0,0,0,0,1,1,1,0]).slice(4))},uSun:{value:new THREE.Vector3(s[0]/l,s[1]/l,s[2]/l)},uT:{value:0},uCu:{value:[0.30,0.42,0.58,0.78][Math.max(0,Math.min(3,c))]},uCi:{value:0.62},uHz:{value:hz},uHor:{value:new THREE.Vector3(hor[0],hor[1],hor[2])},uSd:{value:(o.seed||1)*7.31%53.0},
    uDeck:{value:new THREE.Vector4(DK?1:0,DK?DK[0]:0,DK?DK[1]:0,DK?DK[2]:1)},uDrift:{value:new THREE.Vector3(0,DK?DK[3]:0,0)},uMir:{value:new THREE.Vector3().fromArray(DK?deckTurn(PA.kind,o.seed||1):[1,0,0])}};
  if(PA){ let T=null; const on=()=>{ if(T&&T.userData.ok){ U.uPano.value=T; U.uPanoOn.value=1; } }; T=panoTex(PA.kind,!!PA.hi,on); on(); }   /* (audit: a picture already loaded called back before T existed: "Cannot access T before initialization" threw the second race on the same sky into the flat view) */
  m.onBeforeCompile=sh=>{ Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vSd;").replace("#include <begin_vertex>","#include <begin_vertex>\nvSd=position;");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>",`#include <common>
varying vec3 vSd; uniform vec3 uSun; uniform float uT; uniform float uCu; uniform float uCi; uniform float uHz; uniform vec3 uHor; uniform float uSd; uniform sampler2D uPano; uniform float uPanoOn; uniform float uPanoCov; uniform vec3 uPanoTint; uniform float uPanoDet; uniform float uPanoLin; uniform float uPanoQ; uniform float uK; uniform vec3 uFilm; uniform vec4 uHorA; uniform vec4 uCloA; uniform float uPanoVeil; uniform float uPanoBel; uniform float uPanoWisp; uniform float uCloF; uniform float uSkyA; uniform vec4 uDeck; uniform vec3 uDrift; uniform vec3 uMir;
${NOISE}
${DECK_FS}`).replace("#include <color_fragment>",`#include <color_fragment>
{ vec3 d=normalize(vSd); float el=max(d.y,0.0), sd=max(dot(d,uSun),0.0);
  vec3 base=diffuseColor.rgb;
  /* the foot: the air is thicker and paler along the ground, more so toward the sun */
  float mu0=dot(d,uSun), wA=smoothstep(0.30,-0.80,mu0);
  float foot=exp(-el*5.5); base=mix(base,mix(uHor,uHorA.rgb,wA*uHorA.w*uDeck.x)*(1.0+0.35*pow(sd,3.0)),clamp(foot*(0.30+0.55*uHz),0.0,0.85));   /* (second round: away from a low sun the air along the ground is the evening's blue, not the sun side's amber: no lilac all round) */
  base=mix(base,uHorA.rgb,wA*uHorA.w*exp(-el*3.0));   /* (ANTI: away from the sun) */
  vec3 base0=base;
  /* the sun's light on the air round it: wide and warm, a hot core */
  base+=(vec3(1.0,0.80,0.52)*(0.10*pow(sd,5.0)+0.34*pow(sd,40.0))*(1.0-0.5*el)+vec3(1.0,0.93,0.80)*0.9*pow(sd,400.0))*(uDeck.x>0.5?uDeck.w:1.0);   /* (second round: no hot glow round a sun that a shut grey sky hides) */
  vec2 w=vec2(uT*0.0035,uT*0.0012);
  /* cirrus: long thin streaks, high up, stretched along the wind */
  if(uPanoOn>0.5&&uPanoWisp>0.0&&el>0.05){ vec2 p=d.xz/(el+0.30), q=p*3.2+w*2.0+uSd; q+=0.60*vec2(vn(q*0.7+3.1),vn(q*0.7-1.7));   /* (high wisps over a picture's banks: curved and broken, never a fan of straight streaks) */
    float ci=fb4(q*vec2(1.0,1.7))*smoothstep(0.18,0.55,vn(q*0.30+9.0)); ci=smoothstep(0.15,0.44,ci)*uPanoWisp*smoothstep(0.18,0.55,el);
    base=mix(base,vec3(1.04,1.03,1.00)*(0.90+0.45*pow(sd,4.0)),ci*0.50); }
  if(uPanoOn<0.5&&el>0.03&&uCi!=0.0){ vec2 p=d.xz/(el+0.22); float ci=fb4(vec2(p.x*0.55+w.x*1.6,p.y*2.3)+uSd); if(ci*0.9375>0.22){ ci*=fb4(vec2(p.x*0.9-w.x,p.y*3.1+7.0)+uSd); ci=smoothstep(0.22,0.50,ci)*uCi*smoothstep(0.03,0.30,el);
    base=mix(base,vec3(1.05,1.03,1.00)*(0.92+0.5*pow(sd,4.0)),ci*0.42); } }   /* (render speed: fb4 < 0.9375, so a first factor under 0.2347 keeps the product under 0.22: no streak there) */
  /* cumulus: low and lit from the sun's side, flat and grey-blue underneath, going to haze at the horizon */
  if(uPanoOn<0.5&&uCu>0.01&&el>0.015){ vec2 p=d.xz/(el+0.10)*0.62+w+uSd*0.3; float n=fb4(p*vec2(1.0,1.45)), th=1.0-uCu*0.62, cov=smoothstep(th,th+0.13,n)*smoothstep(0.015,0.12,el);
    if(cov>0.0){ float n2=fb4(p*vec2(1.0,1.45)+vec2(0.11,0.07)*vec2(uSun.x,uSun.z)*3.0);   /* (render speed: the cloud's light only where there is a cloud) */
    float lit=clamp(0.55+(n-n2)*5.5,0.0,1.0), top=clamp((n-th)*4.0,0.0,1.0);
    vec3 shade=vec3(0.50,0.57,0.68)*(0.78+0.3*uHz), sunl=vec3(1.18,1.14,1.06);
    vec3 cc=mix(shade,sunl,clamp(lit*0.85+top*0.25,0.0,1.0)); cc=mix(cc,uHor*1.05,clamp(foot*0.9,0.0,0.85));
    base=mix(base,cc,cov*0.92); } }
  if(uPanoOn>0.5&&uDeck.x>0.5&&el>0.0){ vec3 dp=deckDir(d);
    float u=deckU(dp,uSun), v=pow(clamp(dp.y,0.0,1.0),0.6);
    vec4 pc=texture2D(uPano,vec2(u,1.0-v));
    /* the picture is two to six times enlarged on a screen: its thin edges get crumbs and tears from a fast noise at the screen's own scale, moving with the deck; the thick bodies stay as drawn */
    vec2 q=dp.xz/(dp.y+0.12)*uPanoQ+uSd; float nz=fb4(q), ed=4.0*pc.a*(1.0-pc.a);
    float a=clamp(pc.a+(nz-0.5)*uDeck.y*ed,0.0,1.0)*uPanoCov;
    vec3 cc=pc.rgb*uPanoTint*(1.0+uDeck.y*0.5*(nz-0.5)*ed);
    cc=mix(cc,base,clamp(foot*uDeck.z,0.0,0.9));   /* (the far ones go into the air behind them, the sun's glow included: never dark specks on a bright horizon; the picture has its own air already) */
    cc=mix(cc,mix(uHor,base,0.45)*1.06,uPanoVeil); a*=1.0-0.35*uPanoVeil;
    base=mix(base,cc,a); }
  if(uPanoOn>0.5&&uDeck.x<0.5&&el>0.0){
    float u=fract((atan(d.x,d.z)-atan(uSun.x,uSun.z))*0.15915494+0.5), v=pow(min(el*0.63661977,1.0),0.6);
    vec4 pc=texture2D(uPano,vec2(u,1.0-v)); if(pc.a>0.0){   /* (render speed: where the picture is clear sky, its alpha 0 keeps the sky as it is) */
    /* the picture is soft: a seven times enlargement gets its torn edges and its crumbs from a fast noise at the screen's own scale */
    vec2 q=d.xz/(el+0.12)*uPanoQ+uSd; float nz=fb4(q), nz2=vn(q*3.1+4.0);
    float ae=pc.a+(nz-0.5)*0.34*uPanoDet/0.32*(1.0-abs(2.0*pc.a-1.0));
    float a=mix(smoothstep(0.16+0.34*(1.0-uPanoCov),0.74+0.2*(1.0-uPanoCov),ae),smoothstep(0.0,1.0,clamp(ae*1.06-0.02,0.0,1.0))*uPanoCov,uPanoLin);
    float dk=uPanoDet*(1.0-0.65*uPanoLin); vec3 cc=pc.rgb*uPanoTint*(1.0+dk*(nz2-0.5)*0.8)*(1.0+dk*0.5*(smoothstep(0.1,0.6,nz)-0.5));
    { float lc=dot(cc,vec3(0.2126,0.7152,0.0722)); cc*=mix(vec3(1.0),mix(vec3(0.84,0.92,1.10),uCloA.rgb,smoothstep(0.08,0.32,lc)),wA*uCloA.w); cc*=mix(uPanoBel,1.0,smoothstep(0.28,0.72,lc));
      if(uCloF>0.0){ vec3 fl=base0*mix(vec3(0.62,0.68,0.84),uCloA.rgb*1.16,smoothstep(0.05,0.32,lc)); cc=mix(cc,fl,wA*uCloF); } }
    cc=mix(cc,mix(uHor,uHorA.rgb,wA*uHorA.w)*1.05,clamp(foot*0.85,0.0,0.9));
    cc=mix(cc,mix(uHor,base,0.45)*1.06,uPanoVeil); a*=1.0-0.35*uPanoVeil;   /* (a hazy day: the whole field of clouds, veiled by the haze: no lone thick puff left over) */
    base=mix(base,cc,a*(1.0-0.55*clamp(foot,0.0,1.0)*0.0)); } }
  if(uSkyA>0.0){ float wS=smoothstep(-0.25,0.85,mu0); base*=mix(vec3(1.0),mix(vec3(0.84,0.94,1.20),vec3(1.10,1.00,0.86),wS),uSkyA*mix(smoothstep(0.02,0.30,el),1.0,wS)); }   /* (an evening sky: warm toward the low sun, a cool clean blue to the sides and away, at the same brightness: it was a neutral pale grey there) */
  vec3 sk=base*uK; float L=max(dot(sk*uFilm.z,vec3(0.3,0.6,0.1)),1e-5); diffuseColor.rgb=sk*uFilm.x*pow(L,uFilm.y-1.0); }`);   /* (r3d-look.js SKY_FILM: the sky as the film before the lead's 133 showed it) */
  };
  m.customProgramCacheKey=()=>"mx-sky32"+(PA?"p":"")+"l"; m.needsUpdate=true; m.userData.skyU=U;   /* (uK: r3d-look.js keeps the sky as bright on a tier with a stronger exposure as on the TV's) */
  if(!(o.still!=null?o.still:stillWorld())){ let t0=-1; const wa=((o.seed||1)*2.399)%(Math.PI*2), wd=DK?DK[4]*0.001*14400/(Math.PI*2):0, ph0=DK?deckTurn(PA.kind,o.seed||1)[3]:0;
    sky.onBeforeRender=()=>{ const t=performance.now()*0.001; if(t0<0) t0=t; U.uT.value=(t-t0)%3000; if(wd){ const s=wd*Math.sin(ph0+(t-t0)*Math.PI*2/14400); U.uDrift.value.x=Math.cos(wa)*s; U.uDrift.value.z=Math.sin(wa)*s; } }; }   /* (the deck drifts with the wind: its speed at the start, slowing over hours, never more than a few km: overhead it moves, at the horizon hardly) */
}

/* THE SKY OVER A STADIUM OR A SPEEDWAY (light and air team): at dusk the sky above the stands still glows (deep blue overhead, an afterglow low in the west) and carries real clouds, lit from below; at night it stays
   the dark it was (a dome's roof is shut). The dome mesh the venue built is recoloured in place (its vertex colours) and given the same cloud shader. M = the round's mood (r3d-mood.js), hi = a phone's picture. */
export function moodSky(ctx,M,hi){
  const sky=ctx&&ctx.skyMesh, NT=!!(M&&M.name==="night"&&M.skyTop); if(!sky||!M||!(M.dusk||NT)) return;   /* (weather team: a night over an open stadium is deep blue-grey with a glow above the lamps, not black) */
  const g=sky.geometry, P=g.attributes.position, C=g.attributes.color, top=new THREE.Color(NT?M.skyTop:M.top), hor=new THREE.Color(NT?M.skyHor:M.hor), mid=top.clone().lerp(hor,NT?0.42:0.30), col=new THREE.Color(), R=2600, Y1=NT?0.40:0.25;
  const az=Math.atan2(36,-78)+(M.azDeg||0)*Math.PI/180, el=(M.elDeg||3)*Math.PI/180, hl=[hor.r,hor.g,hor.b], sx=Math.cos(az), sz=Math.sin(az);
  /* (sky team, review 3: at dusk the afterglow stands on the sun's side only; round the rest of the bowl the sky is deep blue to the rim, a little violet low down, instead of mauve all round) */
  const horB=new THREE.Color(0x2a3260), midB=top.clone().lerp(horB,0.30), cB=new THREE.Color();
  const gP=new THREE.Color(0xe0b47c), gW=new THREE.Color(0xa7b5b4), gS=new THREE.Color(0x3b78ae), dk=NT&&M.deck?0.62:1, SD=7+Math.round(((M.azDeg||0)+30)*997);   /* (sky team, second round: the twilight goes orange, pale gold, slate blue, night blue: orange mixed straight into night blue was rose all over the sun's side; third round: through a pale clear band to a clean blue: gold into blue straight was lilac; the blues lean to cyan, as the tone curve turns a deep blue violet) */
  for(let i=0;i<P.count;i++){ const y=P.getY(i)/R, t=y>Y1?Math.min(1,(y-Y1)/0.6):0;
    if(NT){ if(y>Y1) col.copy(mid).lerp(top,t); else col.copy(hor).lerp(mid,Math.min(1,Math.max(0,y/Y1+0.15))); col.multiplyScalar(1-(1-dk)*Math.min(1,Math.max(0,(y-0.12)/0.3))); }   /* (under its clouds the night's gaps a little deeper) */
    else { const f=Math.min(1,Math.max(0,y/Y1+0.15)); if(y>Y1) col.copy(gS).lerp(top,t); else if(f<0.35) col.copy(hor).lerp(gP,f/0.35); else if(f<0.62) col.copy(gP).lerp(gW,(f-0.35)/0.27); else col.copy(gW).lerp(gS,(f-0.62)/0.38); }
    if(!NT){ const hx=P.getX(i), hz=P.getZ(i), hn=Math.hypot(hx,hz)||1, mu=(hx*sx+hz*sz)/hn, w=Math.min(1,Math.max(0,(0.35-mu)/1.15)), ws=w*w*(3-2*w);
      if(y>Y1) cB.copy(midB).lerp(top,t); else cB.copy(horB).lerp(midB,Math.min(1,Math.max(0,y/Y1+0.15))); col.lerp(cB,0.85*ws); }
    C.setXYZ(i,col.r,col.g,col.b); }
  C.needsUpdate=true;
  if(NT){ if(M.deck) skyShade(sky,{sun:[Math.cos(1.4)*sx,Math.sin(1.4),Math.cos(1.4)*sz],cloud:0,haze:M.haze,hor:hl,seed:SD,pano:{kind:M.deck,hi:!!hi}}); return; }   /* (sky team, second round: a night over an open stadium has its clouds, lit from below by the town: no plain gradient) */
  { const v=sky.parent&&sky.parent.getObjectByName("mx-view"), n=v&&v.geometry.userData.night; if(n) v.geometry.setDrawRange(n,Infinity); }   /* (under a sky that still glows the night band behind the city stood as a black panel with upright ends) */
  skyShade(sky,{sun:[Math.cos(el)*Math.cos(az),Math.sin(el),Math.cos(el)*Math.sin(az)],cloud:0,haze:M.haze,hor:hl,seed:SD,pano:{kind:M.deck||M.pano,hi:!!hi,cov:M.cov,tint:M.tint}});
}

/* THE SUN (light and air team): the sun's own mesh (r3d-world.js ctx.sky makes it: one camera-facing plane far out, additive) gets a shader of its own instead of the soft glow picture: a small hot disc, a corona, and, where the sun is low
   (gold, after the rain), long soft shafts that fan out round it and breathe slowly: the light through the clouds. M.rays 0..1 is how strong. No new mesh, no new draw call. */
export function sunRays(ctx,M){
  const sm=ctx&&ctx.sunMesh; if(!sm||!M) return;
  /* (sky team: the disc stands where the dome's own sun is, seen from the lens: it was fixed 2300 m from the middle of the place and showed a second, false sun beside the dome's when the lens was
     far from the middle; and the clouds of the dome's picture cover it: behind a thick cloud no disc, only a little glow; at a thin edge it shines through) */
  const su=ctx.skyMesh&&ctx.skyMesh.material&&ctx.skyMesh.material.userData.skyU;
  const U={uC:{value:new THREE.Color(0xfff3d0)},uRay:{value:M.rays||0},uT:{value:0},uSd:{value:(M.azDeg||0)*0.1+3.0},
    uPano:su?su.uPano:{value:null},uPanoOn:su?su.uPanoOn:{value:0},uPanoCov:su?su.uPanoCov:{value:1},uPanoLin:su?su.uPanoLin:{value:0},uSunD:su?su.uSun:{value:new THREE.Vector3(0,1,0)},
    uDeck:su&&su.uDeck?su.uDeck:{value:new THREE.Vector4(0,0,0,1)},uDrift:su&&su.uDrift?su.uDrift:{value:new THREE.Vector3(0,0,0)},uMir:su&&su.uMir?su.uMir:{value:new THREE.Vector3(1,0,0)}};
  const m=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending,
    vertexShader:"varying vec2 vUv; varying vec3 vD; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vD=w.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*w; }",
    fragmentShader:`varying vec2 vUv; varying vec3 vD; uniform vec3 uC; uniform float uRay; uniform float uT; uniform float uSd; uniform sampler2D uPano; uniform float uPanoOn; uniform float uPanoCov; uniform float uPanoLin; uniform vec3 uSunD; uniform vec4 uDeck; uniform vec3 uDrift; uniform vec3 uMir;
${NOISE}
${DECK_FS}
void main(){ vec2 p=vUv-0.5; float r=length(p)*2.0, a=atan(p.y,p.x);
  float disc=smoothstep(0.020,0.011,r)*2.2, cor=0.55*exp(-r*30.0)+0.16*exp(-r*7.0);
  float s=0.62*vn(vec2(a*6.0+uSd,uT*0.008))+0.38*vn(vec2(a*17.0+uSd*2.0,uT*0.011+5.0));
  float ray=uRay*pow(clamp(s*1.35-0.18,0.0,1.0),2.6)*exp(-r*2.9)*smoothstep(0.012,0.12,r)*0.75;
  float see=1.0; if(uPanoOn>0.5&&uDeck.x>0.5){ vec3 d=deckDir(normalize(vD)); float u=deckU(d,uSunD), v=pow(clamp(d.y,0.0,1.0),0.6); see=1.0-clamp(texture2D(uPano,vec2(u,1.0-v)).a*uPanoCov*1.15,0.0,1.0); }
  else if(uPanoOn>0.5){ vec3 d=normalize(vD); float el=max(d.y,0.0), u=fract((atan(d.x,d.z)-atan(uSunD.x,uSunD.z))*0.15915494+0.5), v=pow(min(el*0.63661977,1.0),0.6);
    float ae=texture2D(uPano,vec2(u,1.0-v)).a; see=1.0-mix(smoothstep(0.16+0.34*(1.0-uPanoCov),0.74+0.2*(1.0-uPanoCov),ae),smoothstep(0.0,1.0,clamp(ae*1.06-0.02,0.0,1.0))*uPanoCov,uPanoLin); }
  vec3 c=uC*(disc*see*see*see+cor*mix(0.22+0.78*see*see,see*see,uDeck.x)+ray*mix(0.45+0.55*see,see*see,uDeck.x));   /* (second round: the shafts are the light in the air where the sun gets through, not spikes drawn over a thick cloud) */
  gl_FragColor=vec4(c,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`});
  sm.material=m; sm.scale.set(1800,1800,1); sm.frustumCulled=false;
  const still=stillWorld(), D=new THREE.Vector3(); let t0=-1;
  sm.onBeforeRender=(r,sc,cam)=>{ if(!still){ const t=performance.now()*0.001; if(t0<0) t0=t; U.uT.value=(t-t0)%3000; }
    D.copy(U.uSunD.value).normalize(); sm.position.copy(cam.position).addScaledVector(D,2300); sm.lookAt(cam.position); sm.updateMatrixWorld(); };
}
