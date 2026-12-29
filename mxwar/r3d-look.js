/* MOTOCROSS WAR 3D — THE LOOK (owner: lead): how the night stadium is LIT and how the frame is finished.
   The cover is the target: hard cool-white floodlights from the banks (the key, the only light that casts real shadows), a low warm bounce from the dirt, a warm rim
   light that cuts the riders out of the dark (it follows the camera), a soft cool fill so the jersey numbers stay readable, deep blue-black air with a little haze, an
   environment map (a procedural night stadium, r3d-lead-env.js) so every physically based material reflects the light banks, and a post chain (r3d-lead-post.js: HDR scene,
   bloom, depth of field on the chase camera, ACES filmic tone mapping, a colour grade toward the cover, vignette, film grain, SMAA).
   createLook(renderer, {shadows, lo, tv, weak, host}) -> L
     L.scene, L.hemi, L.sun (the KEY), L.fill, L.rim, L.kick, L.bounce, L.amb, L.SUN (the key's direction, a Vector3 updated per venue), L.shadows (are real shadows on), L.shHalf,
     L.setShadows(on), L.apply(C, look, world, env {lo, tv}) (a new race: venue lights, exposure, sun disc, fog, environment map, tier), L.frame(cam, target, dt, tw) (every frame: the camera-relative
     lights, the focus of the depth of field), L.fitShadow(cam, target), L.blobOp(x, y, z), L.render(scene, cam, tw) (the frame), L.resize(W, H, pr), L.dispose(),
     L.post (THE POST SLOT: null = the plain frame; the lead's chain sets it, a test may set {render(scene, cam), resize(W, H, pr)} itself),
     L.upgrade(root) (physically based stand-ins for the Phong materials under root, high / medium tiers), L.receive(root) (every instanced body part receives the key's shadow),
     L.tier, L.setTier(name), L.flags, L.setFlags({...}), L.tiers (the table), L.info() (what is on).
   THE FLAGS (quality tiers switch them; CONTRACT.md section 11): see TIERS below. A tier is a named set of flags: "high", "medium", "low", "stick" (the names of CONTRACT.md 9.4).
   Nobody has to call setTier: apply() picks one from Reduce effects / the TV flag / the weak-GPU test; the performance engineer's V.setQuality(name) may call L.setTier(name). */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {MX_MASK,LENS,clamp,sstep,setKitTier,pbrFromPhong} from "./r3d-util.js";
import {makeEnvironment,captureEnvironment} from "./r3d-lead-env.js";
import {createPost,postSupported} from "./r3d-lead-post.js";
import {createPhonePost,raceRGB} from "./r3d-phone-post.js";   /* (number 33: the phone's own finish for HIGH / ULTRA when flags.phone: r3d-phone-post.js) */
import {createShade} from "./r3d-shade.js";
import {moodOf} from "./r3d-mood.js";
import * as KEY from "./r3d-key.js";
import {frameCull} from "./r3d-cull.js";   /* the Fire TV budget: what the lens does not see is not drawn */
import {soilOf} from "./r3d-track.js";   /* (L9: the dirt on the riders is the venue's soil) */
import {groundLight} from "./r3d-dirt-light.js";   /* dirt team: the outdoor ground's brightness follows the light and the film */
import {createFeet} from "./r3d-feet.js";   /* the spectators' shadows (light and shadow team) */   /* the one key light of a place and its shade (light and shadow team) */   /* the round's hour and weather (light and air team) */

/* THE FILM (number 30 C): the curve of a TV camera for every picture drawn straight to the canvas (the Fire TV; the post chain keeps its own). three.js' ACES crushes the darks and turns bright orange dirt into glowing amber; a broadcast
   camera's knee is soft at both ends: the darks keep their drawing, a lamp and a white jersey run out slowly and lose their colour. One small fraction a pixel: cheaper than the two matrices it replaces.
   It takes the place of three.js' empty "custom" curve, so every material and every shader of ours (they all end with <tonemapping_fragment>) has it */
export const FILM_FS=`vec3 CustomToneMapping( vec3 color ) {
	color = max( color, vec3( 0.0 ) ) * toneMappingExposure;
	float l = dot( color, vec3( 0.3, 0.6, 0.1 ) );
	color = mix( vec3( l ), color, 1.0 - 0.02 - 0.45 * l / ( l + 2.6 ) );
	color *= pow( max( l, 1e-4 ) / 0.04, 0.55 );   /* (the lead, 133: the owner's PS5 pictures measured: black at 0 to 2, middle grey the same, sunlit ground and white cloth twice as bright as before: a day looks like a day; fitted, r3d-look.js filmRGB is the same curve) */
	color = saturate( color * ( 2.35 * color + 0.21 ) / ( color * ( 2.25 * color + 0.86 ) + 0.25 ) );
	float g = dot( color, vec3( 0.3, 0.6, 0.1 ) );   /* (number 30 E: the camera's contrast: shade goes deeper and the lights keep their punch, by the luminance so no colour turns) */
	color = saturate( color * mix( 1.0, smoothstep( 0.0, 1.0, g ) / max( g, 0.002 ), 0.40 ) );
	return color * mix( vec3( 0.95, 0.985, 1.06 ), vec3( 1.045, 1.008, 0.93 ), smoothstep( 0.10, 0.60, g ) );   /* (cool shade against warm light) */
}`;
{ const K=THREE.ShaderChunk, a="vec3 CustomToneMapping( vec3 color ) { return color; }"; if(K.tonemapping_pars_fragment.indexOf(a)>=0) K.tonemapping_pars_fragment=K.tonemapping_pars_fragment.replace(a,FILM_FS); }
/* THE AIR (number 30 C): three.js' linear fog runs from nothing to a solid wall of its colour: far land went white in front of hills that are not fogged. Real air grows evenly and never hides everything: half of it after about a quarter of
   the way, at the most 65 parts in 100 (r3d-crowd.js has the same line for the stands) */
{ const K=THREE.ShaderChunk, a="float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );"; if(K.fog_fragment.indexOf(a)>=0) K.fog_fragment=K.fog_fragment.replace(a,"float fogFactor = 0.65 - 0.65 * exp( min( fogNear - vFogDepth, 0.0 ) * 2.5 / fogFar );"); }
/* (sky team, the air of every place: three.js' fog is one colour all round; real haze is lit by the sun: brighter and warmer toward it, as the sky's own foot is (r3d-sky.js), cooler and a little
   darker away from it. And over the busiest corner (turn 1, r3d-world.js ctx.dust) the dust of the pack hangs as a soft low cloud, warm against the sun, grey away from it. Both inside the fog that
   every material already has: no draw call, no pass. One shared set of uniforms, given to every fogged material when it is built (Material.onBuild, unused anywhere else); a shader built
   without them keeps the plain fog: their values are 0 there and the term does nothing) */
const AIRU={mxAirS:{value:new THREE.Vector4(0,1,0,0)},mxAirW:{value:new THREE.Vector3(1,1,1)},mxAirC:{value:new THREE.Vector3(1,1,1)},mxDustP:{value:new THREE.Vector4(0,0,0,0)},mxDustR:{value:new THREE.Vector4(1,1,1,0)},mxDustW:{value:new THREE.Vector3(1,1,1)},mxDustC:{value:new THREE.Vector3(1,1,1)}};
const AIR_FS=`uniform vec4 mxAirS; uniform vec3 mxAirW; uniform vec3 mxAirC; uniform vec4 mxDustP; uniform vec4 mxDustR; uniform vec3 mxDustW; uniform vec3 mxDustC;
	void mxAir( inout vec3 c, vec3 v, vec3 fc, float ff ) {
		if( mxAirS.w + mxDustR.w <= 0.0 ) return;
		vec3 rd = ( vec4( v, 0.0 ) * viewMatrix ).xyz; float L = length( rd ); vec3 d = rd / max( L, 1e-4 ); float mu = dot( d, mxAirS.xyz ), t = 0.5 + 0.5 * mu;
		vec3 k = mix( mxAirC, mxAirW, t * t * ( 3.0 - 2.0 * t ) ) + mxAirW * 0.30 * pow( max( mu, 0.0 ), 8.0 );
		c += ( fc * k - fc ) * ff * mxAirS.w;
		if( mxDustR.w > 0.0 ) { vec3 o = ( cameraPosition - mxDustP.xyz ) / mxDustR.xyz, e = rd / mxDustR.xyz; float a = dot( e, e ), b = dot( o, e ), q = dot( o, o ) - 1.0, D = b * b - a * q;
			if( D > 0.0 ) { float s = sqrt( D ), t0 = max( ( - b - s ) / a, 0.0 ), t1 = min( ( - b + s ) / a, 1.0 );
				if( t1 > t0 ) { float I = - ( a * ( t1 * t1 * t1 - t0 * t0 * t0 ) / 3.0 + b * ( t1 * t1 - t0 * t0 ) + q * ( t1 - t0 ) );
					vec3 dc = mix( mxDustC, mxDustW, smoothstep( - 0.4, 1.0, mu ) ) * ( 1.0 + 0.45 * pow( max( mu, 0.0 ), 6.0 ) );
					c = mix( c, dc, ( 1.0 - exp( - mxDustP.w * I * L ) ) * mxDustR.w ); } } }
	}`;
{ const K=THREE.ShaderChunk, v="varying float vFogDepth;", w="vFogDepth = - mvPosition.z;", m="gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );";
  if(K.fog_pars_vertex.indexOf(v)>=0&&K.fog_vertex.indexOf(w)>=0&&K.fog_pars_fragment.indexOf(v)>=0&&K.fog_fragment.indexOf(m)>=0){
    K.fog_pars_vertex=K.fog_pars_vertex.replace(v,v+"\n\tvarying vec3 vFogV;"); K.fog_vertex=K.fog_vertex.replace(w,w+"\n\tvFogV = mvPosition.xyz;");
    K.fog_pars_fragment=K.fog_pars_fragment.replace(v,v+"\n\tvarying vec3 vFogV;\n\t"+AIR_FS);
    K.fog_fragment=K.fog_fragment.replace(m,m+"\n\tmxAir( gl_FragColor.rgb, vFogV, fogColor, fogFactor );");   /* (the line itself is kept: r3d-stadium-bowl.js edits it) */
    const ob=THREE.Material.prototype.onBuild;
    THREE.Material.prototype.onBuild=function(o,p,r){ if(p&&p.uniforms&&p.fog&&p.useFog) for(const k in AIRU) p.uniforms[k]=AIRU[k]; return ob.call(this,o,p,r); }; } }
export const AIR_FOG="mxAir( gl_FragColor.rgb, vFogV, fogColor, ";   /* (for a shader with its own fog: r3d-world.js puts the same air into the trees' own fog line) */
const DUSTL=[0.5,0.45,0.4,0.3,0.3,0.32], DUSTD=[0.5,0.45,0.4,0.3,0.3,0.32];
function dustPic(fin,k){ const D=fin?DUSTD:DUSTL; k=k||1; AIRU.mxDustW.value.set(D[0]*k,D[1]*k,D[2]*k); AIRU.mxDustC.value.set(D[3]*k,D[4]*k,D[5]*k); }
const srgbOf=x=>x<=0.0031308?x*12.92:1.055*Math.pow(x,1/2.4)-0.055, FO=[0,0,0];
/* the same curve for one colour on the processor's side (the air's colour is mixed in after the curve: it has to be the finished one) */
function filmRGB(r,g,b,e,o){
  o=o||FO; r=Math.max(0,r)*e; g=Math.max(0,g)*e; b=Math.max(0,b)*e; const l=0.3*r+0.6*g+0.1*b, k=1-0.02-0.45*l/(l+2.6), q=Math.pow(Math.max(l,1e-4)/0.04,0.55), f=x=>{ x=(l+(x-l)*k)*q; return Math.min(1,Math.max(0,x*(2.35*x+0.21)/(x*(2.25*x+0.86)+0.25))); };
  r=f(r); g=f(g); b=f(b); const y=0.3*r+0.6*g+0.1*b, m=0.6+0.4*(y*y*(3-2*y))/Math.max(y,0.002), w0=Math.min(1,Math.max(0,(y-0.10)/0.50)), w=w0*w0*(3-2*w0), t=(x,a,c)=>srgbOf(Math.min(1,x*m)*(a+(c-a)*w));
  o[0]=t(r,0.95,1.045); o[1]=t(g,0.985,1.008); o[2]=t(b,1.06,0.93); return o;
}

/* THE GLASS (number 30 C): one triangle over the finished picture on the tiers without the post chain: a little light of the lamps lying on the whole picture (more toward them), corners a touch darker, a breath of grain that never stands
   still. No read of the picture, no second target: a plain blend in the same pass */
/* (sky team, 7 e: the air of a lit bowl, #2a3240 at a quarter: the upper half of a stadium 0.04 to 0.06 paler, as air, on the tier without the chain) */
const AIR=[0.165*0.27,0.196*0.27,0.251*0.27];
/* (sky team, after the lead's 133 film: its curve answers a luminance l with 5.88 l^1.55 where it was 1.29 l^1.15, so the day's sky went to 0.85, white all over, and its gradient stretched.
   The sky alone is handed to the curve as c l^g with g = 1.15 / 1.55 and c^1.55 5.88 = 1.29: it comes out as it was measured before (middle 0.53 to 0.61, bellies 0.45 to 0.5), the world keeps the new curve.
   r3d-sky.js does it on the luminance, so no colour turns; [c, g]) */
const SKY_FILM=[Math.pow(1.2934/5.877,1/1.55),1.15/1.55];
/* (the lead: the air is the sky seen through: its colour answers the curve as the sky does. It went through the world's curve and came out at 0.83 to 0.98 under a sky of 0.5 to 0.8: white woods in the rain, milk over the far hills) */
const skyQ=(c,e)=>SKY_FILM[0]*Math.pow(Math.max((0.3*c.r+0.6*c.g+0.1*c.b)*e,1e-5),SKY_FILM[1]-1);
/* THE RACE FILM's sky (L9: the phone's chain, r3d-phone-post.js raceFilm): the same form, [c, g] by day and at night: a grey or a blue sky comes out at 0.25 to 0.44 with its clouds drawn soft, never white all over; the air and the far woods answer as the sky does */
const SKY_RACE={day:[0.385,0.68],night:[0.20,0.80]}, DUST_RACE=0.36;
const skyR=(c,e,n)=>{ const S=n?SKY_RACE.night:SKY_RACE.day; return S[0]*Math.pow(Math.max((0.3*c.r+0.6*c.g+0.1*c.b)*e,1e-5),S[1]-1); };
function glassMesh(){
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const m=new THREE.ShaderMaterial({uniforms:{uV:{value:new THREE.Vector4(0,0,0,0)},uK:{value:new THREE.Vector4(0.2,0.03,0,0)},uA:{value:new THREE.Vector4(0,0,0,0)},uF:{value:new THREE.Vector3(0,0,-1)},uRt:{value:new THREE.Vector3(1,0,0)},uUp:{value:new THREE.Vector3(0,1,0)},uS:{value:new THREE.Vector4(0,1,0,0)},uSw:{value:new THREE.Vector3(1,0.9,0.75)},uSc:{value:new THREE.Vector3(0.5,0.6,0.75)}},depthTest:false,depthWrite:false,transparent:true,fog:false,toneMapped:false,
    blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
    vertexShader:"varying vec2 vP; void main(){ vP=position.xy; gl_Position=vec4(position.xy,0.0,1.0); }",
    fragmentShader:`uniform vec4 uV; uniform vec4 uK; uniform vec4 uA; uniform vec3 uF; uniform vec3 uRt; uniform vec3 uUp; uniform vec4 uS; uniform vec3 uSw; uniform vec3 uSc; varying vec2 vP;   /* uV: the veil's colour, how much more of it at the top; uK: vignette, grain, the grain's place;
   uA: the air of a lit bowl (rgb) over what the lens sees above its own level (sky team, 7 e: the upper stands and the roof a little paler and bluer, the floor as it was); uF, uRt, uUp: the lens's axes (times the half field) */
void main(){ float r=dot(vP,vP*vec2(0.62,0.5)), v=uK.x*r*r; vec2 c=floor(gl_FragCoord.xy*0.5)+uK.zw; vec3 q=fract(vec3(c.xyx)*0.1031); q+=dot(q,q.yzx+33.33); float n=fract((q.x+q.y)*q.z);
  vec3 d=normalize(uF+vP.x*uRt+vP.y*uUp); float el=d.y;
  /* (sky team: by day the long low air glows warm toward the sun and stays a cool blue away from it: strongest along the horizon, nothing straight down or high in the sky; uS: the sun, uS.w how much) */
  float mu=max(dot(d,uS.xyz),0.0), low=1.0-smoothstep(0.0,0.26,abs(el-0.02)); vec3 sa=(uSw*(0.62*pow(mu,5.0)+0.38*pow(mu,24.0))+uSc*0.22*(1.0-mu))*low*uS.w;
  gl_FragColor=vec4(uV.rgb*(1.0+uV.w*vP.y)+uA.rgb*smoothstep(-0.10,0.14,el)+sa+vec3(n*uK.y),min(v+uK.y*0.55,1.0)); }`});
  const me=new THREE.Mesh(g,m); me.name="mx-glass"; me.frustumCulled=false; me.matrixAutoUpdate=false; me.renderOrder=1000; return me;
}

/* the tier table: every effect is one flag. post: "full" (HDR scene + bloom + DOF + SMAA + grade) | "lite" (HDR scene + bloom + grade, MSAA) | "off" (the renderer's own frame: nothing extra) */
export const TIERS={
  high:  {rig:"full",shadowRes:1024,softShadow:false,env:true, pbr:true, fog:"exp",post:"full",bloom:1.0,bloomDiv:4,dof:true, motionBlur:1.0,haze:0,hazeI:1.0,aa:"fxaa",msaa:0,grade:1,vignette:0.24,grain:0.035,exposure:1.42,cssVig:false,half:true,ao:1.0,clarity:0.45,detail:0.65,envCap:true},   /* (polish: 1024 and a plain filter, as the quality table says: a 2048 soft map was 4x the texels and 9 taps) */
  ultra: {rig:"full",shadowRes:2048,softShadow:true, env:true, pbr:true, fog:"exp",post:"full",bloom:1.0,bloomDiv:2,dof:true, motionBlur:1.0,haze:0,hazeI:1.0,aa:"fxaa",msaa:0,grade:1,vignette:0.24,grain:0.035,exposure:1.42,cssVig:false,half:true,ao:1.0,clarity:0.6,detail:0.8,envCap:true},
  medium:{motionBlur:0,haze:0,hazeI:1,rig:"full",shadowRes:1024,softShadow:false,env:true, pbr:true, fog:"exp",post:"lite",bloom:0.75,bloomDiv:4,dof:false,aa:"fxaa",msaa:0,grade:1,vignette:0.22,grain:0.0, exposure:1.42,cssVig:false,half:true,ao:0,envCap:true,fmt:"r11"},   /* (m2: an R11F_G11F_B10F scene target: half the bytes of RGBA16F; measured -2.9 ms of 50.4 at 1080p on the laptop's iGPU) */
  low:   {motionBlur:0,haze:0,hazeI:1,rig:"lite",shadowRes:1024,softShadow:false,env:false,pbr:false,fog:"lin",post:"off", bloom:0,   dof:false,aa:"none",msaa:0,grade:0,vignette:0,   grain:0.0, exposure:1.0,cssVig:false,half:false,ao:0,envCap:false,tvaa:false,tvGlow:0},
  stick: {motionBlur:0,haze:0,hazeI:1,rig:"lite",shadowRes:1024,softShadow:false,env:false,pbr:false,fog:"lin",post:"off", bloom:0,   dof:false,aa:"none",msaa:0,grade:0,vignette:0,   grain:0.0, exposure:1.0,cssVig:false,half:false,ao:0,envCap:false,tvaa:false,tvGlow:0}
};
const SUN_DIR=new THREE.Vector3(), V1=new THREE.Vector3(), V2=new THREE.Vector3(), V3=new THREE.Vector3(), UP=new THREE.Vector3(0,1,0);
const DEG=Math.PI/180, V1C=new THREE.Color();

export function createLook(renderer,opts){
  opts=opts||{};
  let SHADOWS=!!opts.shadows, LO=!!opts.lo, TV=!!opts.tv, WEAK=!!opts.weak, forced=null, tierName="high";
  const F=Object.assign({},TIERS.high);   /* the live flags */
  /* the colour pipeline, the shadow map, the clear colour */
  renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.CustomToneMapping; renderer.toneMappingExposure=1.1;   /* (FILM_FS above; the post chain has its own curve) */
  renderer.shadowMap.enabled=SHADOWS; renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.setClearColor(0x03040a,1);
  /* the scene and its lights */
  const scene=new THREE.Scene(); frameCull(scene);   /* (the Fire TV budget, r3d-cull.js: boxes tested once a picture) */
  const hemi=new THREE.HemisphereLight(0x4f68b0,0x8a5a34,0.9); scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xeef3ff,4.4); sun.position.set(-78,50,36); scene.add(sun); scene.add(sun.target);
  sun.castShadow=SHADOWS; sun.shadow.mapSize.set(1024,1024); sun.shadow.bias=-0.0004; sun.shadow.normalBias=0.025;
  sun.shadow.camera.near=60; sun.shadow.camera.far=270; sun.shadow.radius=1.5; let shHalf=0;
  sun.shadow.camera.layers.enable(1);   /* (milestone 2 polish: layer 1 = the shadow proxies of the riders and bikes: cheap casters only the shadow map sees) */
  /* L9: THE RIDERS AND THEIR BIKES THROW SHADOWS AGAIN. In its shadow pass three.js asks the VIEW's camera which layers it sees, not the light's: the thin stand-ins on layer 1 never came into the shadow map, so since
     milestone 2 no near rider and no near bike threw a shadow on the good picture levels. While the shadow map is drawn the view's camera sees layer 1 too (its own list of things to draw is made before that) */
  { const SM=renderer.shadowMap, r0=SM.render; if(r0&&!SM.mxProx){ SM.mxProx=true; SM.render=function(ls,sc,cm){ const m=cm.layers.mask; cm.layers.enable(1); try{ r0.call(SM,ls,sc,cm); } finally{ cm.layers.mask=m; } }; } }
  const fill=new THREE.DirectionalLight(0x8fa6ff,0.42); fill.position.set(80,40,-60); scene.add(fill);
  const rim=new THREE.DirectionalLight(0xffe0bc,2.2); rim.position.set(0,30,100); scene.add(rim);          /* the warm rim: ahead of the camera, it lights the edges of whatever faces it */
  const kick=new THREE.DirectionalLight(0xa9bcff,0.5); kick.position.set(0,40,-100); scene.add(kick);       /* a soft cool fill from behind the camera: the jersey numbers stay readable */
  const bounce=new THREE.DirectionalLight(0xd88a46,0.8); bounce.position.set(0.15,-1,0.1); scene.add(bounce); /* the warm bounce off the dirt: underside of fenders, helmets, arms */
  const amb=new THREE.AmbientLight(0xffffff,0.0); scene.add(amb);
  const shade=createShade(96); scene.add(shade.mesh); const feet=createFeet(scene); const glass=glassMesh(); scene.add(glass); let RD=null, LC=null, viewH=720, nPic=0;   /* the shadows under the bikes (r3d-shade.js) and the glass, for the tiers without a shadow map / without the chain */
  const SUN=new THREE.Vector3(0.5,0.8,0.3);
  const base={key:4.4,hemi:0.9,fill:0.42,rim:2.2,kick:0.5,bounce:0.8,amb:0.0};   /* the venue's intensities (the flags scale / switch them) */
  const lastCam=new THREE.Vector3(1e6,0,0); let focusD=8, venueExp=1.1, envRT=null, envKind="", envWant="night", capRT=null, capWorld=null, post=null, canPost=false, upRoots=[], fogKind="exp", fogCol=0x0b1226, fogDen=0.0042, cssVig=null, venueNight=true, curDof=0;
  const L={scene:scene,hemi:hemi,sun:sun,fill:fill,rim:rim,kick:kick,bounce:bounce,amb:amb,SUN:SUN,post:null,flags:F,tiers:TIERS};
  Object.defineProperty(L,"shadows",{get:()=>SHADOWS}); Object.defineProperty(L,"shHalf",{get:()=>shHalf}); Object.defineProperty(L,"tier",{get:()=>tierName});

  /* L9: THE LAMPS AND THE AIR OF THE PHONE'S PICTURE: light in the air only where a lamp is. The glow sheet's kinds (r3d-stadium-bowl.js): bulbs, twinkles, light cones, smoke, the big veils over the bowl, step lights,
     halos, mirrored lamps. The race film presses faint light down and keeps a lamp's: the veils that lay over the whole picture are gone, the cones under each bank of lamps and its halo are seen. The cones are the ladder's
     piece "shafts" (state 1: without them, not drawn at all); 0 = as they were made (the Fire TV) */
  const LAMPK=[null,[1.1,1,0,0.6,0,1,1.4,1],[1.1,1,4,0.6,0,1,1.4,1]];
  function lampsOf(gm,st){ const g=gm&&gm.geometry, A=g&&g.attributes.aAmp, K=g&&g.attributes.aKind, D=gm&&gm.userData; if(!A||!K||(D.lampSt|0)===st) return;
    if(!D.amp0) D.amp0=A.array.slice(); const a0=D.amp0, k=LAMPK[st]; for(let i=0;i<a0.length;i++) A.array[i]=k&&a0[i]>0?a0[i]*k[Math.round(K.array[i])&7]:a0[i]; A.needsUpdate=true; D.lampSt=st; const U=gm.material&&gm.material.uniforms; if(U&&U.uPk) U.uPk.value=st>0?1:0; }
  const raceOn=()=>!!(L.post&&L.post.phone&&L.post.flags&&L.post.flags.tone==="race");   /* (the phone's picture goes through the race film: the sky, the air and the outdoor ground are handed to that curve) */
  function setShadows(on){ SHADOWS=!!on; renderer.shadowMap.enabled=SHADOWS; sun.castShadow=SHADOWS; }
  /* the venue's lights (a stadium at night, a floodlit outdoor night, a day) */
  function lights(C,look,world){
    const night=look.night||C.kind==="stadium"; venueNight=night;
    if(C.kind==="stadium"){
      hemi.color.set(0x5a76c8); hemi.groundColor.set(0x8a5a34); sun.color.set(0xfff2e2); sun.position.set(-78,50,36); fill.color.set(0x8fa6ff);
      Object.assign(base,{key:6.8,hemi:0.8,fill:0.5,rim:1.8,kick:0.55,bounce:0.9,amb:0.0}); venueExp=1.12; fogCol=0x0b1226; fogDen=0.0042;
      /* (number 30 C, the plain tiers: forty banks of white light from all round: high, even, neutral; what the lamps do not reach is lit by the bright floor itself: no black side anywhere) */
      if(F.rig!=="full"){ hemi.color.set(0xb9c4dc); hemi.groundColor.set(0x9a7a5c); sun.color.set(0xfffaf2); fill.color.set(0xdfe8ff); sun.position.set(-78,82,36); Object.assign(base,{key:6.6,hemi:1.25,fill:0.8}); venueExp=1.0; }   /* (light and air team: the owner's pictures have deep blacks: less light from all round, more from the lamps) */
    } else if(night){
      hemi.color.set(0x4a5a94); hemi.groundColor.set(0x7a5030); sun.color.set(0xf0f2ff); sun.position.set(-70,56,50); fill.color.set(0x8fa6ff);
      Object.assign(base,{key:4.0,hemi:0.9,fill:0.45,rim:1.9,kick:0.45,bounce:0.7,amb:0.04}); venueExp=1.1; fogCol=0x0a0f1c; fogDen=0.0030;
    } else {
      hemi.color.set(0xcfe0ff); hemi.groundColor.set(0x6a5034); sun.color.set(0xfff4e0); sun.position.set(-160,150,90); fill.color.set(0x9fb4ff);
      Object.assign(base,{key:3.2,hemi:1.5,fill:0.4,rim:0.5,kick:0.3,bounce:0.5,amb:0.12}); venueExp=1.0; fogCol=0xc6d4e2; fogDen=0.0;
      const D=world.ctx.day; if(D){ sun.position.set(D.sun[0],D.sun[1],D.sun[2]); sun.color.set(D.sunC); hemi.color.set(D.sky); hemi.groundColor.set(D.ground); base.key=D.key; base.hemi=D.hemi; venueExp*=D.exp||1; }
      if(F.rig!=="full"){ base.key*=1.42; base.hemi*=0.80; sun.color.lerp(V1C.set(0xffdfb0),0.35); }   /* (number 30 C: the plain tiers: a summer sun is warm and four times the sky; the film curve holds the lights) */   /* (brief 112: a national's own day, r3d-outdoor.js) */
    }
    if(night){ const MS=moodOf(look); if(MS.stadium){   /* the round's hour and weather over a stadium: dusk (the sky still glows, the air is lighter and bluer) or night; rain thickens the air */
      if(MS.dusk){ hemi.color.set(MS.hemiC); base.hemi*=MS.hemi; base.key*=MS.key; sun.color.lerp(V1C.set(MS.sunC),0.4); venueExp*=MS.exp; }
      fogCol=parseInt(MS.fogC.slice(1),16); fogDen*=MS.fogD*(1+0.35*MS.wet); } }
    keyPlan=KEY.planOf(look,C,moodOf(look)); if(F.rig==="full") KEY.racePlan(keyPlan);   /* (L9: one light, long shadows: every tier but the Fire TV's) */
    { const w=Math.min(1,Math.max(0,moodOf(look).wet||0)), S=soilOf(look), b=S[1], m=S[2], g=Math.max(1e-4,0.2126*b[0]+0.7152*b[1]+0.0722*b[2]), h=Math.max(1e-4,0.2126*m[0]+0.7152*m[1]+0.0722*m[2]), k=0.35+0.5*w;   /* (L9: the dirt on men and bikes is this place's own soil, wet on a wet day) */
      KEY.GEAR.dirtC.value.set(b[0]/g*(1-k)+m[0]/h*k,b[1]/g*(1-k)+m[1]/h*k,b[2]/g*(1-k)+m[2]/h*k).multiplyScalar(0.052); KEY.GEAR.dirt.value.set(1+0.45*w,w,night?0.80:0.38,0); }
    if(keyPlan.stadium) KEY.stadiumSun(keyPlan,sun.position);   /* (the key light of this place: its height, its colour, its shade; r3d-key.js) */
    rim.color.set(night?0xffe0bc:0xfff1dc); kick.color.set(night?0xa9bcff:0xdfe8ff); bounce.color.set(night?0xd88a46:0xb88a5a);
    if(world.ctx.sunMesh){ const sm=world.ctx.sunMesh; sm.position.copy(sun.position).normalize().multiplyScalar(2300); sm.lookAt(0,0,0); const dk=world.ctx.day&&world.ctx.day.disc!=null?world.ctx.day.disc:1; sm.visible=dk>0.02; if(sm.material.uniforms&&sm.material.uniforms.uC) sm.material.uniforms.uC.value.copy(sun.color).lerp(V1C.set(0xffffff),0.35).multiplyScalar(dk); else sm.material.color.set(0xfff3d0).multiplyScalar(dk); }   /* (the sun's disc: none under a grey sky, half in haze) */
    rigWas=F.rig; SUN.copy(sun.position).normalize();
    { const MD=!night?moodOf(look):null, dk=world.ctx.day&&world.ctx.day.disc!=null?world.ctx.day.disc:1, u=glass.material.uniforms;   /* (sky team: the sun's air on the TV's frame: more in haze and with a low sun, none under a grey sky) */
      airDay=MD&&dk>0.02?Math.min(0.055,0.014+0.05*(MD.haze||0.3))*Math.min(1,dk)*(1.15-0.45*sstep(0.35,0.75,SUN.y)):0;
      u.uSw.value.set(sun.color.r,sun.color.g,sun.color.b); u.uSc.value.set(0.50,0.60,0.78);
      const aw=MD&&dk>0.02?(MD.airK!=null?MD.airK:1):0, sc=sun.color, sl=Math.max(sc.r,sc.g,sc.b)||1;   /* (the air of every place: toward the sun the haze takes the sun's colour, away from it the sky's blue) */
      AIRU.mxAirS.value.set(SUN.x,SUN.y,SUN.z,aw); if(world.ctx.farAir) world.ctx.farAir.value.set(aw,MD&&dk>0.02?(MD.farCs!=null?MD.farCs:0.36)*Math.min(1,dk):0,MD?(MD.rain?0.52:(MD.wet||0)>0.2&&dk<0.1?0.26:0):0,0);   /* (the far ring and the haze at its foot have no fog: r3d-world.js gives them the same air) */ AIRU.mxAirW.value.set(0.82+0.40*sc.r/sl,0.82+0.34*sc.g/sl,0.82+0.24*sc.b/sl); AIRU.mxAirC.value.set(0.80,0.87,0.98);
      const DU=world.ctx.dust, dw=DU&&MD?(MD.dust!=null?MD.dust:1)*(1-Math.min(1,(MD.wet||0)*1.6)):0;
      if(DU&&dw>0.01){ AIRU.mxDustP.value.set(DU[0],DU[1],DU[2],0.0075*dw); AIRU.mxDustR.value.set(DU[3],DU[4],DU[3],1); const fc=world.ctx.fogC?new THREE.Color(world.ctx.fogC[0]):new THREE.Color(0xc8c0b0), dc=DU[5]||[0.62,0.52,0.40];
        DUSTL[0]=(dc[0]*0.55+0.45*fc.r)*sc.r*1.25; DUSTL[1]=(dc[1]*0.55+0.45*fc.g)*sc.g*1.25; DUSTL[2]=(dc[2]*0.55+0.45*fc.b)*sc.b*1.25; DUSTL[3]=(dc[0]*0.5+0.5*fc.r)*0.62; DUSTL[4]=(dc[1]*0.5+0.5*fc.g)*0.62; DUSTL[5]=(dc[2]*0.5+0.5*fc.b)*0.66;
        filmRGB(DUSTL[0],DUSTL[1],DUSTL[2],renderer.toneMappingExposure); DUSTD[0]=FO[0]; DUSTD[1]=FO[1]; DUSTD[2]=FO[2]; filmRGB(DUSTL[3],DUSTL[4],DUSTL[5],renderer.toneMappingExposure); DUSTD[3]=FO[0]; DUSTD[4]=FO[1]; DUSTD[5]=FO[2]; dustPic(true); }
      else AIRU.mxDustR.value.w=0; }
    if(night){ AIRU.mxDustR.value.w=0; const MS=moodOf(look), k=MS.stadium?(MS.lampAir!=null?MS.lampAir:0.9):0;   /* (a stadium: the air glows toward the key bank of lamps, r3d-key.js: their light in the haze) */
      AIRU.mxAirS.value.set(SUN.x,SUN.y,SUN.z,k); AIRU.mxAirW.value.set(1.55,1.45,1.28); AIRU.mxAirC.value.set(0.86,0.90,1.0); }
    /* who throws the shadows under the bikes: the sun and the sky by day; at night the sky's place is taken by all the banks together, and the three nearest each throw a faint one of their own */
    /* (the key light and its neighbours: r3d-key.js. A stadium: the nearest corner 100 %, the opposite one 60 %, a faint third; by day the sun, and under every wheel, boot and block the sky's contact shadow: 60 % in the middle) */
    if(night){ const B=KEY.backDir(SUN,V1), ox=B.x, oz=B.z, oy=B.y;
      shade.lamps(keyPlan&&keyPlan.stadium?[{down:true,patch:true,s:0.6}]:[{down:true,s:0.66},{x:SUN.x,y:SUN.y,z:SUN.z,s:0.72,w:0.04,far:true},{x:ox,y:oy,z:oz,s:0.42,w:0.06,far:true}],[0.96,1.0,1.02]); }   /* (sky team: a stadium's ring of floodlights leaves one soft patch under a bike, not three black spiders: r3d-shade.js) */
    else { const k=KEY.share(keyPlan,SUN.y), q=Math.max(0.25,Math.min(1.15,k/0.66));   /* (a grey day: the shadows of the sun are paler and softer) */
      shade.lamps([{x:SUN.x,y:Math.max(0.25,SUN.y),z:SUN.z,s:0.64*q,w:0.012+0.05*(1-Math.min(1,q)),far:true},{down:true,s:0.66}],[1.0,0.95,0.86]); keyQ=q; }
    feet.lamp(SUN,night&&keyPlan&&keyPlan.stadium?0.0:keyQ);   /* (the spectators' shadows: by day only; a stadium's floor has crew, drawn with the bikes' shadows) */
    LENS.rim.value=night?0.85:0.30;
    applyIntensities();
  }
  let rigWas="", LOOKC=null, keyPlan=null, keyQ=1, airDay=0;
  function applyIntensities(){
    if(LC&&LOOKC&&L._world&&rigWas&&(rigWas==="full")!==(F.rig==="full")){ rigWas=F.rig; lights(LC,LOOKC,L._world); return; }   /* (the tier changed after the venue was lit: the stadium's light is another one with the light rig) */
    const full=F.rig==="full", e=F.exposure!=null?F.exposure:1;
    sun.intensity=base.key; hemi.intensity=base.hemi*(full?1:1.5); fill.intensity=base.fill*(full?1:1.3); amb.intensity=base.amb+(full?0:0.16);
    rim.intensity=full?base.rim:0; kick.intensity=full?base.kick:0; bounce.intensity=full?base.bounce:0; rim.visible=kick.visible=bounce.visible=full;
    KEY.apply(L,keyPlan,full); if(LOOKC&&!venueNight) groundLight(LOOKC,L,raceOn()?raceRGB:filmRGB,venueExp*e*(raceOn()?L.post.raceGain(false):1),full);   /* (the key's make-up over the flat ground's own light: r3d-key.js) */
    renderer.toneMappingExposure=venueExp*e;
    { const sk=L._world&&L._world.ctx&&L._world.ctx.skyMesh, u=sk&&sk.material&&sk.material.userData.skyU; if(u) u.uK.value=Math.pow(Math.max(0.5,e),-0.55); }   /* (the lead, 133: the film lifts the lights to the double: the sky keeps its place and gains depth between its clouds; sky team: done per picture by SKY_FILM in lensFrame, exact on the film and none under the phone's ACES grade, which the new film never reached: a flat 0.66 here as well made the TV's sky 0.36 to 0.43 and the phone's 0.35 to 0.41) */   /* (sky team: a tier whose exposure lifts the lit world to the TV's sunlight lifts the sky with it: the sky is brought back to what the TV shows, measured: the post chain's own grade takes the rest) */
  }
  /* ---- tiers and flags ---- */
  /* the tier nobody asked for: Reduce effects, a weak GPU or ANY TV (the Fire TV Stick model is not measured yet: design for the weakest) = no post chain at all (low / stick); a touch phone = the
     light chain (medium); everything else (a laptop, a desktop) = high. The performance engineer's V.setQuality(name) may call L.setTier(name) to override this once a device is measured. */
  const MOBILE=(()=>{ try{ return (navigator.maxTouchPoints||0)>0&&!TV; }catch(e){ return false; } })();
  function autoTier(){ return TV?"stick":(LO||WEAK)?"low":MOBILE?"medium":"high"; }
  function setFlags(f){
    const was=Object.assign({},F); Object.assign(F,f||{});
    if(!L.softBg){ F.dof=false; F.motionBlur=0; F.grain=0; }   /* (N3, 2026-12-27, the CEO: "things are getting a little blurry at times... crystal clear"): no depth of field, no motion blur and no film grain on anything a viewer looks at; L.softBg=true is for a portrait that wants a soft background */
    /* the shadow map: its size and its filter */
    if(sun.shadow.mapSize.x!==F.shadowRes){ sun.shadow.mapSize.set(F.shadowRes,F.shadowRes); if(sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map=null; } shHalf=0; }
    const st=F.softShadow?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;
    if(renderer.shadowMap.type!==st){ renderer.shadowMap.type=st; renderer.shadowMap.needsUpdate=true; scene.traverse(o=>{ const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[]; ms.forEach(m=>{ m.needsUpdate=true; }); }); }
    /* the environment map and the physically based stand-ins */
    if(F.env&&!envRT&&L._world) ensureEnv();
    if(!L._applying&&F.env&&F.envCap&&L._stadium&&envRT&&capWorld!==L._world) captureWorldEnv();   /* (a tier that wants it, raised mid-race: the capture is made now) */
    scene.environment=(F.env&&envRT)?((F.envCap&&capRT&&capWorld===L._world)?capRT.texture:envRT.texture):null;
    setKitTier(F.pbr?(F.post==="full"?"high":"mid"):"low");
    upRoots.forEach(r=>swapPBR(r,F.pbr));
    /* the post chain */
    const wantPost=F.post!=="off"&&canPost;
    /* (milestone 2) the TV tiers' anti-aliasing: one FXAA pass over the frame as the screen would get it (r3d-lead-post.js ldr), only where the canvas itself has no MSAA and never with
       Reduce effects (the contract: no antialiasing there) */
    /* (measured, milestone 2: the classic FXAA at 960x540 softens the small riders and the text: OFF by default; the glow alone is an option. Both are off on every tier until the
       Stick is measured; the perf engineer's 4x MSAA canvas is the TV tier's anti-aliasing) */
    const wantTvaa=!wantPost&&(!!F.tvaa||F.tvGlow>0)&&!LO&&canvasAA()===false&&!!renderer.capabilities.isWebGL2;
    if(wantPost||wantTvaa){
      const wantPhone=!!F.phone&&wantPost&&!wantTvaa; if(post&&!!post.phone!==wantPhone){ post.dispose(); post=null; }   /* (number 33: the phone's picture has its own chain) */
      if(!post){ post=wantPhone?createPhonePost(renderer,{key:SUN}):createPost(renderer,{}); }
      if(wantTvaa) post.setFlags({ldr:true,tvFxaa:!!F.tvaa,tvGlow:F.tvGlow||0});
      else post.setFlags({ldr:false,bloom:F.bloom,bloomDiv:F.bloomDiv||2,dof:F.post==="full"&&F.dof,motionBlur:F.post==="full"?F.motionBlur:0,haze:F.post==="full"?F.haze:0,hazeI:F.hazeI*(venueNight?1:0.22),aa:F.aa,grade:F.grade,vignette:F.vignette,grain:F.grain,exposure:null,
        half:!!F.half,clarity:F.post==="full"?(F.clarity||0):0,detail:F.detail!=null?F.detail:0.8,ao:F.post==="full"?(F.ao||0):0,aoDebug:!!F.aoDebug,fmt:(F.fmt==="r11"&&floatRT())?"r11":"rgba16f",night:venueNight});
      L.post=post; L._mine=post;
    } else if(L.post&&L.post===L._mine){ L.post=null; L._mine=null; }
    /* the stadium's glow sprites are written in HDR units: 2.5x when the chain's bloom is on (the floodlights bloom and star), 1x on the plain frame (no clipped white blobs on the TV tier) */
    { const gm=L._world&&L._world.ctx&&L._world.ctx.glowMesh; if(gm&&gm.material&&gm.material.uniforms&&gm.material.uniforms.uHdr) gm.material.uniforms.uHdr.value=(wantPost&&F.bloom>0)?2.5:1.8; if(gm) gm.userData.cutOn=!L.post; }   /* (the Fire TV budget, r3d-cull.js glowFrame: straight into the screen, a glow is drawn only where it adds a level) */   /* (polish, D7: with no bloom chain the halos carry the glow: 1.8x, additive, clipped by the frame) */
    { const lv=renderer.__mxLive; lampsOf(L._world&&L._world.ctx&&L._world.ctx.glowMesh,raceOn()?(lv&&lv.pieces&&lv.pieces.shafts===false?1:2):0); }
    /* the fog */
    if(scene.fog&&L._fogOn) applyFog();
    cssVigOn(!!F.cssVig&&!L.post&&opts.host);
    applyIntensities();
    return F;
  }
  /* the environment map is built the first time a tier that wants it runs on a venue (a race starts as a stick, the performance engineer later raises it: it is made then) */
  function ensureEnv(){
    if(envRT||!envWant) return;
    try{ envRT=makeEnvironment(renderer,{kind:envWant,key:SUN,seed:11}).rt; envKind=envWant; L._envError=""; }catch(e){ envRT=null; L._envError=String(e&&e.stack||e).slice(0,400); }
  }
  /* is the canvas itself multisampled (the perf engineer's choice for the TV tier on a tiled GPU: then FXAA is not needed) */
  /* R11F_G11F_B10F is colour-renderable only with EXT_color_buffer_float (a GPU with only the half-float extension keeps RGBA16F) */
  function floatRT(){ try{ return !!renderer.extensions.has("EXT_color_buffer_float"); }catch(e){ return false; } }
  function canvasAA(){ try{ const a=renderer.getContext().getContextAttributes(); return !!(a&&a.antialias); }catch(e){ return false; } }
  /* (milestone 2) THE ENVIRONMENT IS THE REAL STADIUM: once per world, a 256 px cube is rendered from the middle of the floor (the world only: no riders, no particles), with the key light
     dimmed so the lit floor does not swamp the light banks, and prefiltered (PMREM). Every physically based material then reflects the venue's own floodlight banks, crowd and boards:
     the highlights on a helmet are the lights the frame shows. The procedural map stays as the fallback (and is what the capture itself is lit by: the same programs, no recompiles). */
  function captureWorldEnv(){
    const world=L._world; if(!world||!F.env||!F.envCap||!envRT||capWorld===world) return;
    const bl0=LENS.blur.value; LENS.blur.value=0;
    if(capRT){ capRT.dispose(); capRT=null; } capWorld=world;
    try{
      const info=world.info||{}, cx=info.cx||0, cz=info.cz||0, y=F.envY!=null?F.envY:3.5;   /* the middle of the floor, a rider's helmet height over the jumps */
      /* the lit surfaces in the capture are dimmed (the key to a third, the fills to a half, the glow halos to 0.6) so the environment adds little flat ambient light (the cover is
         high-contrast) and keeps its hot spots: the floodlight bulbs themselves are unlit discs and stay at their full HDR level (key x0.5, fills x0.75, halos x0.8) */
      const ek=F.envKey!=null?F.envKey:0.5, ef=F.envFill!=null?F.envFill:0.75, gm=world.ctx&&world.ctx.glowMesh, gu=gm&&gm.material&&gm.material.uniforms&&gm.material.uniforms.uHdr, gh=gu?gu.value:0;
      if(gu) gu.value=gh*(F.envGlow!=null?F.envGlow:0.8);   /* (measured on B1: key x0.33 / fills x0.5 put the foreground dirt's median luma at 53, the cover's is 57, the procedural map's 63) */
      /* the key's shadow box over the middle of the floor for the capture (a fixed box: the map never depends on where the last camera looked; the next frame fits it again) */
      if(SHADOWS){ const pc={position:new THREE.Vector3(cx,y+40,cz+60)}; fitShadow(pc,new THREE.Vector3(cx,0,cz)); }
      let r;
      try{ r=captureEnvironment(renderer,scene,{pos:new THREE.Vector3(cx,y,cz),keep:[world.root],size:256,dim:[{light:sun,k:ek},{light:hemi,k:ef},{light:fill,k:ef},{light:bounce,k:ef},{light:amb,k:ef},{light:rim,k:0},{light:kick,k:0}]}); }
      finally { if(gu) gu.value=gh; LENS.blur.value=bl0; }
      capRT=r.rt; L._envCapMs=r.ms; L._envError="";
    }catch(e){ capRT=null; L._envError="capture: "+String(e&&e.stack||e).slice(0,400); }
  }
  function setTier(name){ if(!TIERS[name]) return false; forced=name; tierName=name; setFlags(TIERS[name]); return true; }
  L.setFlags=setFlags; L.setTier=setTier; try{ if(typeof window!=="undefined") window.__mxLook=L; }catch(e){}   /* (the test bench reaches the look from the page) */
  function cssVigOn(on){
    if(!opts.host) return;
    if(on&&!cssVig){ cssVig=document.createElement("div"); cssVig.className="mx-v3__vig"; cssVig.setAttribute("aria-hidden","true");
      cssVig.style.cssText="position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 48%,rgba(0,0,0,0) 52%,rgba(2,3,8,0.42) 100%);"; opts.host.appendChild(cssVig); }
    else if(!on&&cssVig){ cssVig.remove(); cssVig=null; }
  }

  /* ---- the shadow box: round what the camera looks at (pulled a little toward the lens), its size from how far the camera is, snapped to whole texels in the light's view ---- */
  const shR=new THREE.Vector3(), shU=new THREE.Vector3(), shF=new THREE.Vector3(), shC=new THREE.Vector3(), YUP=new THREE.Vector3(0,1,0);
  function fitShadow(cam,cTarget){
    const sc=sun.shadow.camera, half=clamp(Math.round(cam.position.distanceTo(cTarget)*0.95/4)*4,16,52);
    if(half!==shHalf){ shHalf=half; sc.left=-half; sc.right=half; sc.top=half; sc.bottom=-half; sc.updateProjectionMatrix(); }
    shC.copy(cTarget).lerp(cam.position,0.2);
    shF.copy(SUN).negate(); shR.crossVectors(YUP,SUN).normalize(); shU.crossVectors(SUN,shR);
    const tx=2*half/sun.shadow.mapSize.x, a=shC.dot(shR), b=shC.dot(shU);
    shC.addScaledVector(shR,Math.round(a/tx)*tx-a).addScaledVector(shU,Math.round(b/tx)*tx-b);
    sun.target.position.copy(shC); sun.position.copy(shC).addScaledVector(SUN,160); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
  }
  /* how much of a blob shadow to keep at (x, z): faint inside the real shadows' box, whole outside it (and with no real shadows) */
  function blobOp(x,y,z){
    if(!SHADOWS||!shHalf) return 1;
    const dx=x-shC.x, dy=y-shC.y, dz=z-shC.z, a=Math.abs(dx*shR.x+dy*shR.y+dz*shR.z), b=Math.abs(dx*shU.x+dy*shU.y+dz*shU.z);
    const k=F.rig==="full"?0.70:0.42;   /* (L9: the phone's picture: a dark soft patch where the tyres stand, under the key's own shadow) */
    return k+(1-k)*sstep(0.72*shHalf,0.94*shHalf,Math.max(a,b));
  }
  L.setShadows=setShadows; L.fitShadow=fitShadow; L.blobOp=blobOp;

  /* ---- the camera-relative lights and the depth of field's focus (every frame, after the camera is placed) ---- */
  const camF=new THREE.Vector3(), curVP=new THREE.Matrix4(), lastVP=new THREE.Matrix4();
  L.frame=function(cam,target,dt,tw,subjD){
    cam.getWorldDirection(camF); camF.y=0; if(camF.lengthSq()<1e-6) camF.set(1,0,0); camF.normalize();
    if(F.rig==="full"){
      /* the rim: ahead of the camera, 26 degrees up, turned 28 degrees to the camera's right; the kick: behind the camera, 40 degrees up, turned 35 degrees to the left */
      let a=Math.atan2(camF.z,camF.x);
      V1.set(Math.cos(a+28*DEG)*Math.cos(26*DEG),Math.sin(26*DEG),Math.sin(a+28*DEG)*Math.cos(26*DEG)); rim.position.copy(V1).multiplyScalar(100);
      V2.set(Math.cos(a+Math.PI-35*DEG)*Math.cos(40*DEG),Math.sin(40*DEG),Math.sin(a+Math.PI-35*DEG)*Math.cos(40*DEG)); kick.position.copy(V2).multiplyScalar(100);
    }
    lensD=subjD>0?subjD:cam.position.distanceTo(target)*0.8;
    /* depth of field and the foreground motion blur: only a close camera (the chase, the crash, the jump close-ups); the focus sits on the subject */
    cam.updateMatrixWorld(); curVP.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    if(post&&L.post===post&&post.phone&&post.setAo) post.setAo(!L.face,!!L.face);   /* (also when the ladder has cut the lens below: else the reporter's face got the race's darker film and brown smudges) */
    if(post&&L.post===post&&F.post==="full"&&(F.dof||F.motionBlur>0||F.haze>0)){
      /* subjD = the distance to the rider the picture is about (0 = none in view: a wide shot, no blur) */
      const cut=cam.position.distanceTo(lastCam)>2.0||!(dt>0); lastCam.copy(cam.position);   /* a cut (a new shot, a seek): the focus is already there */
      const has=subjD!=null?subjD>0:true, d=subjD>0?subjD:cam.position.distanceTo(target)*0.62, amt=has?(1-0.5*sstep(5,16,d))*(1-sstep(18,36,d)):0, k=Math.min(1,(dt||0.016)*5);
      curDof+=(amt-curDof)*(cut?1:k); if(subjD>0) focusD+=(d-focusD)*(cut?1:Math.min(1,dt*6)); else focusD=d;
      post.setDof(F.dof?curDof:0,clamp(focusD,2.6,40));
      if(post.setAo) post.setAo(!L.face&&subjD>0&&subjD<(F.aoFar||30),!!L.face);   /* (L.face: a face fills the picture (the reporter's interview): the grainy taps would lay smudges on her skin; the phone's chain listens to the second word only) */ if(post.setLens) post.setLens(subjD);   /* (number 33: the phone's chain focuses a long lens on the subject) */
      post.setMotion(cut?curVP:lastVP,cut?0:curDof,dt);
    }
    lastVP.copy(curVP);
  };

  /* ---- a new race: the venue's lights and exposure, the sun disc, the environment map, then the fog and the tier ---- */
  L.apply=function(C,look,world,env){
    env=env||{}; if(env.lo!=null) LO=!!env.lo; if(env.tv!=null) TV=!!env.tv;
    canPost=postSupported(renderer);
    lights(C,look,world);
    LC=C; LOOKC=look;
    /* the environment map for this venue (a night stadium, or a day sky), built once per venue kind (and only when a tier wants it) */
    envWant=(C.kind==="stadium"||look.night)?"night":"day"; if(env.rebuildEnv&&envRT){ envRT.dispose(); envRT=null; }
    if(envRT&&envKind!==envWant){ envRT.dispose(); envRT=null; }
    /* the fog: the venue's own for a day, a cool exponential haze in the stadium air at night */
    L._fogOn=true;
    /* the stadium's light-bank glows are drawn at 1.0 or less: below the bloom's threshold. Lights that are not HDR-aware yet (their colour is at most 1.05) are made 2x brighter so the bloom
       makes them glow; a module that already outputs more than 1 (or sets userData.hdr) is left alone */
    const gm=world.ctx&&world.ctx.glowMesh; if(gm&&gm.material&&gm.material.uniforms&&gm.material.uniforms.col&&!gm.material.userData.hdr){ const c=gm.material.uniforms.col.value; if(Math.max(c.r,c.g,c.b)<=1.05){ c.multiplyScalar(2.0); gm.material.userData.hdr=true; } }
    L._world=world; L._stadium=C.kind==="stadium"; tierName=forced||autoTier(); L._applying=true; try{ setFlags(TIERS[tierName]); } finally { L._applying=false; } applyFog(world);
    if(F.env&&F.envCap&&L._stadium){ if(!env.deferEnv) captureWorldEnv(); scene.environment=(capRT&&capWorld===world)?capRT.texture:(envRT?envRT.texture:null); }   /* (a stadium: the bowl is the venue; an outdoor track keeps the procedural sky) */
    /* (milestone 2 merge, the view's warm hold: env.deferEnv = the capture waits until the warm has compiled the world's programs in parallel (race3d.js calls L.envCapture() then);
       until then the procedural map lights the scene: the same PMREM size, so no program differs) */
  };
  /* the stadium capture now, if this world still owes it (the view's warm hold calls it once the shaders are ready; any setFlags() would also make it) -> its time in ms */
  L.envCapture=function(){ if(!L._world||capWorld===L._world||!(F.env&&F.envCap&&L._stadium)) return 0; captureWorldEnv(); setFlags({}); return L._envCapMs||0; };
  function applyFog(world){
    world=world||L._world; if(!world) return;
    const race=raceOn();
    if(F.fog==="exp"&&venueNight&&fogDen>0){ scene.fog=new THREE.FogExp2(fogCol,fogDen); }
    else { scene.fog=world.ctx.fogC?new THREE.Fog(world.ctx.fogC[0],world.ctx.fogC[1],world.ctx.fogC[2]):null;
      /* (number 30 C: three.js mixes the fog in AFTER the film curve: on the plain frame its colour has to be the finished one, else a pale horizon fogs the far hills dark) */
      if(scene.fog&&!(L.post&&!(L.post.flags&&L.post.flags.ldr))){ const c=scene.fog.color, e=renderer.toneMappingExposure; if(venueNight) c.setRGB(srgbOf(c.r),srgbOf(c.g),srgbOf(c.b),THREE.LinearSRGBColorSpace); else { const q=skyQ(c,e), cap=world.ctx.fogC[3]; filmRGB(c.r*q,c.g*q,c.b*q,e); const y=0.2126*FO[0]+0.7152*FO[1]+0.0722*FO[2], k=cap>0&&y>cap?cap/y:1; c.setRGB(FO[0]*k,FO[1]*k,FO[2]*k,THREE.LinearSRGBColorSpace); } }
      else if(scene.fog&&!venueNight&&L.post&&L.post.phone&&L.post.flags&&L.post.flags.tone!=="lead"){ const c=scene.fog.color, e=L.post.flags.exposure!=null?L.post.flags.exposure:renderer.toneMappingExposure, q=race?skyR(c,e,false):skyQ(c,e), cap=world.ctx.fogC[3]; c.multiplyScalar(q);   /* (the phone's chain mixes the air before its curve: the same answer, in scene light) */
        if(cap>0&&race){ const eR=e*L.post.raceGain(false), yOf=k=>{ raceRGB(c.r*k,c.g*k,c.b*k,eR,FO); return 0.2126*FO[0]+0.7152*FO[1]+0.0722*FO[2]; }; if(yOf(1)>cap){ let a=0.05, b=1; for(let n=0;n<18;n++){ const m=(a+b)/2; if(yOf(m)>cap) b=m; else a=m; } c.multiplyScalar(a); } }
        else if(cap>0){ filmRGB(c.r,c.g,c.b,e); const lin=x=>x<=0.04045?x/12.92:Math.pow((x+0.055)/1.055,2.4), y=0.2126*FO[0]+0.7152*FO[1]+0.0722*FO[2]; if(y>cap) c.multiplyScalar(Math.pow(lin(cap)/lin(y),1/1.55)); } } }
  }

  /* ---- the physically based stand-ins: a Phong material (the base bike, the helmets) gets a Physical one that reflects the environment; the originals are kept for the low tiers ---- */
  function swapPBR(root,on){
    root.traverse(m=>{ if(!m.isMesh||!m.userData||!m.userData.mxPhong) return; const u=m.userData; if(on){ if(!u.mxPbr) u.mxPbr=pbrFromPhong(u.mxPhong,F.post==="full"?"high":"mid"); m.material=u.mxPbr; } else m.material=u.mxPhong; });
    /* (milestone 2) the bikes' CLEAR COAT on the high tiers is the bike's own since the milestone 2 merge: r3d-bike.js builds its material from the kit (MAT.gloss, MeshPhysicalMaterial)
       when the kit tier is "high" (this file's setKitTier: HIGH / ULTRA), keeps the coat on the painted plastics only and reflects scene.environment, the captured stadium, at 1.25.
       The run-time stand-in this file made from the old "mxbike-std" material (the lead's milestone 2 bridge, "bikeCC") is retired, as the lead asked. */
  }
  L.upgrade=function(root){
    RD=root.userData.R||null; if(RD) root.children.forEach(m=>{ if(!m.renderOrder) m.renderOrder=0.6; });   /* (the bikes and the riders after the shadows that lie under them) */
    /* only plain Phong materials: one with its own onBeforeCompile patch (a specialist's skin, number atlas ...) keeps its own look */
    root.traverse(m=>{ if(m.isMesh&&m.material&&m.material.isMeshPhongMaterial&&!m.userData.mxPhong&&m.material.onBeforeCompile===THREE.Material.prototype.onBeforeCompile){ m.userData.mxPhong=m.material; } });
    upRoots=[root]; swapPBR(root,F.pbr);
  };
  /* every part of the bike and the rider receives the key's shadow (the helmet's on the shoulders, the rider's on the tank): instanced body parts only */
  L.receive=function(root,names){ root.traverse(m=>{ if(m.isMesh&&m.isInstancedMesh&&m.castShadow) m.receiveShadow=true; }); };

  /* ---- the frame ---- */
  function lensFrame(cam){
    const plain=!(L.post&&L.post.render), on=!SHADOWS&&RD&&RD.M&&L._world&&LC; nPic++;
    dustPic(plain||!!(L.post&&L.post.flags&&L.post.flags.ldr),raceOn()?DUST_RACE:1);   /* (sky team: the dust veil's colours as the fog's: finished on a plain frame, scene light on the phone's chain, which mixes the fog before its curve: it was a milky bank there) */
    { const sk=L._world&&L._world.ctx&&L._world.ctx.skyMesh, u=sk&&sk.material&&sk.material.userData.skyU, P=L.post;   /* (sky team: SKY_FILM only where the picture goes through THE FILM: the plain frame, or a phone chain on the film; the lead's ACES grade keeps the sky as it was) */
      if(u&&u.uFilm){ if(!plain&&raceOn()){ const S=venueNight?SKY_RACE.night:SKY_RACE.day; u.uFilm.value.set(S[0],S[1],renderer.toneMappingExposure); } else if(plain||(P&&P.phone&&P.flags&&P.flags.tone!=="lead")) u.uFilm.value.set(SKY_FILM[0],SKY_FILM[1],!plain&&P.flags.exposure!=null?P.flags.exposure:renderer.toneMappingExposure); else u.uFilm.value.set(1,1,1); } }
    feet.sync(L._world); feet.show(true); feet.update(cam);
    if(on){ shade.world(L._world,LC,0.7); const b=shade.things(L._world); if(b) scene.add(b); shade.update(RD,cam,viewH,L._world.crew); shade.floor(plain?0:renderer.toneMappingExposure||1); shade.show(true); } else shade.show(false);
    if(RD&&RD.M&&RD.M.shadow) RD.M.shadow.visible=!on;
    glass.visible=plain; if(plain){ const v=glass.material.uniforms, up=clamp(cam.matrixWorld.elements[9]*-1+0.15,0,0.6); if(venueNight) v.uV.value.set(0.013+0.030*up,0.014+0.032*up,0.017+0.036*up,0.7); else v.uV.value.set(0.007,0.008,0.010,0.5); v.uK.value.set(venueNight?0.20:0.14,L.softBg?(venueNight?0.028:0.012):0,(nPic*37)%251,(nPic*91)%239);
      { const e=cam.matrixWorld.elements, ty=Math.tan((cam.fov||50)*Math.PI/360), tx=ty*(cam.aspect||1.78); v.uF.value.set(-e[8],-e[9],-e[10]); v.uRt.value.set(e[0]*tx,e[1]*tx,e[2]*tx); v.uUp.value.set(e[4]*ty,e[5]*ty,e[6]*ty); }
      if(L._stadium) v.uA.value.set(AIR[0],AIR[1],AIR[2],0); else v.uA.value.set(0,0,0,0);
      v.uS.value.set(SUN.x,SUN.y,SUN.z,venueNight?0:airDay); }
    /* out of focus: a real lens of this length, focused on the riders, on a camera's sensor: how many points of the picture a far light is wide */
    const f=12/Math.tan(cam.fov*Math.PI/360), d=clamp(lensD,6,60); const bl=Math.log2(0.55+f*f/(2.8*d*1000)/24*viewH*2.0); LENS.blur.value=(L.softBg&&bl>0)?Math.min(2,bl):0;   /* (never a number that is none: it would go into the stadium's own picture that lights the bikes on the higher tiers) */
  }
  let lensD=20;
  L.render=function(sc,cam,tw){
    lensFrame(cam);
    renderer.info.autoReset=false; renderer.info.reset();
    MX_MASK.value=(L.post&&L.post.render&&L.flags&&L.flags.motionBlur>0)?L.post.phone?2:1:0;   /* (2: on the phone's chain no rider and no bike is ever smeared: the lens moves because it follows riders, and the blur knows only the lens' own way: it drew a man who rides beside it as a streak) */   /* (polish: the chase subject's motion-blur mask only where the chain reads it; never on a frame drawn straight to the canvas) */
    const UPS=renderer.__mxUp; if(L.post&&L.post.render) L.post.render(sc,cam,tw); else if(UPS&&UPS.frame) UPS.frame(sc,cam); else renderer.render(sc,cam);   /* (N3: the plain frame goes through the sharp upscale when the picture is smaller than the screen) */
  };
  L.shade=shade;
  L.resize=function(W,H,pr){ viewH=H*(pr||1); if(L.post&&L.post.resize) L.post.resize(W,H,pr); };
  /* tests: make the capture again now (-> its time in ms, the real clock) */
  L.envRecapture=function(){ capWorld=null; captureWorldEnv(); setFlags({}); return L._envCapMs||0; };
  L.dispose=function(){ shade.dispose(); feet.dispose(); glass.geometry.dispose(); glass.material.dispose();  if(post) post.dispose(); post=null; if(envRT) envRT.dispose(); envRT=null; if(capRT) capRT.dispose(); capRT=null; capWorld=null; cssVigOn(false); try{ if(typeof window!=="undefined"&&window.__mxLook===L) window.__mxLook=null; }catch(e){} };
  L.info=function(){ return {tier:tierName,post:!!(L.post&&L.post===post),postInfo:post?post.info():null,env:!!envRT&&!!scene.environment,envCap:!!capRT&&scene.environment===capRT.texture,envCapMs:L._envCapMs||0,tvaa:!!(post&&L.post===post&&post.flags.ldr),rig:F.rig,pbr:F.pbr,shadowRes:sun.shadow.mapSize.x,fog:scene.fog?(scene.fog.isFogExp2?"exp2 "+scene.fog.density:"linear"):"none",exposure:renderer.toneMappingExposure,envError:L._envError||""}; };
  setFlags(TIERS[autoTierInit()]);
  function autoTierInit(){ tierName=autoTier(); return tierName; }
  return L;
}
