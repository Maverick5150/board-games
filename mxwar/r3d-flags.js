/* MOTOCROSS WAR 3D - THE CLOTH OF A FLAG (round 12, the owner: "flags as corrugated card"; the look: three soft folds, the middle of a flag at 0.50 or under).
   Every flag is drawn by the mesh it stands in (the fences' and the marks' flags: r3d-out-fence.js flag(); the camp's: r3d-camp.js flagP(); the stadium's feather flags: r3d-world.js), and all of
   them fold here: the cloth is cut in enough strips along its fly to carry three soft folds that run out from the pole, a fold moves the cloth across its own face (never along it), the light
   on it follows the slope of the fold, and the cloth is dimmed so that it is a coloured cloth in the light, not a pale card. No three.js here: strings and numbers.
   FOLD (GLSL for a vertex shader, after the wind's uniforms): vec3 mxFold(u, t, sd, g) -> (how far across its face, in lengths of the flag; how far up, the same; the light on it, about 1)
     u: how far from the pole to the fly (0 .. 1), t: the clock (s), sd: the flag's own phase, g: the gust where it stands (0 .. 1.5).
   strips(big, lo, far) -> how many strips a flag is cut in along its fly.  cloth(c) -> a plain colour (linear) as a flag lit by the sun: the lighter it reads on the screen, the
   more it is held down (red and blue keep DIM, green about half of that, yellow and white a quarter: in the sun they read 0.50 or under, as the ground's light parts do).  DIM_TEX: the
   factor on a printed flag (white cloth with its print) on the fences; DIM_CAMP: the same in the camp (its cloth takes the sun on both faces).  DIM_UNLIT: the same for a flag with its
   shading in its colours.  TONE (GLSL for a fragment shader,
   after color_fragment): an unlit cloth's light parts are held down more than its dark ones (a yellow sheet is not a lamp; a red one keeps its red). */
export const FOLD="vec3 mxFold(float u,float t,float sd,float g){ float ph=9.4248*u-t*(4.6+2.2*g)+sd, gr=0.8+0.3*g, e=min(1.0,u*4.0), a=(0.030+0.060*u)*gr*e, sl=9.4248*a*cos(ph)+0.060*gr*e*sin(ph);\n"+
  "  return vec3(a*sin(ph)+0.022*u*sin(t*1.3+sd*0.7),0.010*u*sin(ph*0.5+sd),clamp(1.0-0.75*sl,0.50,1.30)); }\n";   /* (one and a half waves along the fly: three folds, from a hand off the pole; the hoist is held; the whole cloth breathes slowly; a fold's far side in its own shade) */
/* (6 strips carry the folds: a quarter wave each; 8 above the TV; a small flag far out on the TV keeps 2) */
export function strips(big,lo,far){ return big?(lo?8:10):far?2:lo?6:8; }
export const DIM=0.62, DIM_TEX=0.22, DIM_CAMP=0.12, DIM_UNLIT=0.60;
export function cloth(c){ const y=0.2126*Math.pow(c[0],0.4545)+0.7152*Math.pow(c[1],0.4545)+0.0722*Math.pow(c[2],0.4545), k=Math.min(DIM,Math.max(0.15,Math.pow(0.27/Math.max(y,0.01),2.2))); return [c[0]*k,c[1]*k,c[2]*k]; }
export const TONE="diffuseColor.rgb/=1.0+7.0*dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722));";
