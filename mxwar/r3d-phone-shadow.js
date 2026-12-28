/* MOTOCROSS WAR 3D — THE PHONE'S SOFT SHADOWS (number 33, the phone's picture; owner: the phone's picture). A shadow is sharp where the thing touches the ground and grows soft
   the farther the ground lies below what throws it (a tyre's shadow is crisp at the tyre, the rider's helmet throws a soft one, the stands and the fences a wide one): the shadow map's
   soft branch (three.js' PCF soft, which only HIGH and ULTRA use) first looks for what lies between the ground and the light (12 taps), then filters over a disc as wide as that distance
   asks (16 taps, turned per pixel: noise, never a stair), with the depth of the ground's own plane followed across the disc (no acne on a slope).
   It is switched per light and per frame by the light's shadow radius: a NEGATIVE radius carries -K (the penumbra in texels per unit of shadow depth); any other radius is three.js' own
   soft filter, unchanged. The phone's chain (r3d-phone-post.js) sets it each frame and gives the old radius back when it goes. Nothing of it exists on the Fire TV (no shadow map there). */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;

const HEAD=`#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			if( shadowRadius < 0.0 ){ shadow = mxPcss( shadowMap, shadowMapSize, -shadowRadius, shadowCoord ); } else {`;
const PCSS=`
	float mxIgn( vec2 p ){ return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
	float mxPcss( sampler2D shadowMap, vec2 shadowMapSize, float K, vec4 sc ){
		vec2 tx = vec2( 1.0 ) / shadowMapSize;
		vec3 ddx = dFdx( sc.xyz ), ddy = dFdy( sc.xyz );
		float det = ddx.x * ddy.y - ddx.y * ddy.x;
		vec2 dz = abs( det ) > 1e-12 ? vec2( ddy.y * ddx.z - ddx.y * ddy.z, ddx.x * ddy.z - ddy.x * ddx.z ) / det : vec2( 0.0 );
		dz = clamp( dz, vec2( -1.0 ), vec2( 1.0 ) );
		float rot = mxIgn( gl_FragCoord.xy ) * 6.2831853, cr = cos( rot ), sr = sin( rot );
		float search = 9.0, zb = 0.0, nb = 0.0;
		for( int i = 0; i < 12; i ++ ){
			float fi = float( i ) + 0.5, r = sqrt( fi / 12.0 ) * search, a = fi * 2.39996323;
			vec2 o = vec2( cos( a ) * cr - sin( a ) * sr, sin( a ) * cr + cos( a ) * sr ) * r * tx;
			float d = unpackRGBAToDepth( texture2D( shadowMap, sc.xy + o ) ), zr = sc.z + dot( dz, o ) - 0.00006;
			if( d < zr ){ zb += d; nb += 1.0; }
		}
		if( nb < 0.5 ) return 1.0;
		zb /= nb;
		float pen = clamp( ( sc.z - zb ) * K, 1.1, 9.0 ), s = 0.0;
		for( int i = 0; i < 16; i ++ ){
			float fi = float( i ) + 0.5, r = sqrt( fi / 16.0 ) * pen, a = fi * 2.39996323 + 1.1;
			vec2 o = vec2( cos( a ) * cr - sin( a ) * sr, sin( a ) * cr + cos( a ) * sr ) * r * tx;
			s += step( sc.z + dot( dz, o ), unpackRGBAToDepth( texture2D( shadowMap, sc.xy + o ) ) );
		}
		return s / 16.0;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord ) {`;

let patched=false;
/* the patch, once (at import, before any program is compiled); false when this three.js has another shadow chunk (then the soft shadows are three.js' own) */
function patch(){
  if(patched) return true;
  const K=THREE.ShaderChunk, s=K.shadowmap_pars_fragment;
  const a="#elif defined( SHADOWMAP_TYPE_PCF_SOFT )", b="#elif defined( SHADOWMAP_TYPE_VSM )", g="float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord ) {";
  const i=s.indexOf(a), j=s.indexOf(b,i), k=s.indexOf(g);
  if(i<0||j<0||k<0||k>i||s.indexOf(g,k+1)>=0||s.indexOf(a,i+1)>=0) return false;
  K.shadowmap_pars_fragment=s.slice(0,k)+PCSS+s.slice(k+g.length,i)+HEAD+s.slice(i+a.length,j)+"\t\t\t}\n\t\t\t"+s.slice(j);
  patched=true; return true;
}
const OK=patch();

/* createPhoneShadow() -> S: S.frame(scene, night) every frame of the phone's picture (finds the key light once), S.off() gives the light its own radius back */
export function createPhoneShadow(){
  let sun=null, own=null, sceneOf=null;
  const S={ok:OK};
  S.frame=function(scene,night,find){
    if(!OK&&!find) return;
    if(sceneOf!==scene){ S.off(); sun=null; sceneOf=scene; scene.traverse(o=>{ if(!sun&&o.isDirectionalLight&&o.castShadow) sun=o; }); }
    if(!OK||!sun||!sun.castShadow) return;
    if(own===null) own=sun.shadow.radius>=0?sun.shadow.radius:1.5;
    const c=sun.shadow.camera, half=Math.max(1,(c.right-c.left)*0.5), tex=2*half/Math.max(64,sun.shadow.mapSize.x), range=Math.max(1,c.far-c.near);
    /* the light's size: the floodlights of a stadium are banks of lamps (wide), the sun through the air of the day smaller */
    const tanA=night?0.055:0.035;
    sun.shadow.radius=-(range*tanA/tex);
  };
  S.off=function(){ if(sun&&own!==null) sun.shadow.radius=own; own=null; };
  S.light=function(){ return sun; };   /* the key light that casts (r3d-phone-post.js: the occlusion takes sky light only where it falls) */
  S.info=function(){ return OK?(sun?+sun.shadow.radius.toFixed(2):"no light"):"no patch"; };
  return S;
}
