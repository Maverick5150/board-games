/* MOTOCROSS WAR 3D - THE PEOPLE'S OWN LIGHT (owner: people, 2026-12-27). ES module: two numbers and a piece of shader text, nothing allocated, nothing per frame.
   The scene's light (r3d-key.js) is made for the riders and the land: outdoors no fill and no ambient, the sky a hemisphere at a share of the sun. A flat roof gets that sky; a man standing gets
   half of it, so a crowd or a marshal with the sun behind him was a black cut-out against the lit land (the art director: 0.03 / 0.10 / 0.33 where a photograph has 0.05 / 0.15 / 0.40).
   For people only (the spectators: r3d-people.js; the crew: r3d-crew-body.js, r3d-crew-cards.js), the land and the riders keep their light:
   - the sky's share on them is 1.6 times the scene's (a man has the whole sky round him, and the bright land under it), but no part of him gets more than the whole sky: the top of a head, a cap or a
     shoulder keeps what it had (1.6 times on them frosted heads and shoulders white on the high setting);
   - the sunlit ground sends a warm bounce of 12 % of the sun up at them: all of it on a front turned sideways, half as much again under a chin or a cap's brim, none on the top of a cap; a third of it
     where the ground round him is in a tree's shade (the spectators know it, the crew stand in the open); none with the sun below the land, all of it with the sun above 17 degrees.
   - with the sun behind them the edges of the figure (hair, shoulders, arms) catch it twice as strongly as before: a crowd against the light reads as lit from behind, not as flat shade.
   The shadow a person throws on the ground is the ground's own and stays as dark as it is.
   PL = [the sky's share, the bounce, the sun's rim on the edges of a figure with the sun behind it (the folk)]; lambertPeople(shader): the same light in a three.js Lambert material (call it at the end of its onBeforeCompile). */
export const PL=[1.6,0.12,2];
const LAMBERT=`#if defined( RE_IndirectDiffuse ) && NUM_HEMI_LIGHTS > 0
{ vec3 plU=hemisphereLights[0].direction; float plW=0.5*dot(geometryNormal,plU)+0.5; irradiance+=hemisphereLights[0].skyColor*(min(plW*${PL[0].toFixed(3)},1.0)-plW);
#if NUM_DIR_LIGHTS > 0
  vec3 plC=vec3(0.0), plD=plU; float plB=-1.0;
  for(int i=0;i<NUM_DIR_LIGHTS;i++){ float b=dot(directionalLights[i].color,vec3(1.0)); if(b>plB){ plB=b; plC=directionalLights[i].color; plD=directionalLights[i].direction; } }
  irradiance+=plC*(${PL[1].toFixed(3)}*smoothstep(0.0,0.30,dot(plD,plU))*clamp(1.0-dot(geometryNormal,plU),0.0,1.5))*vec3(1.12,0.96,0.78);
#endif
}
#endif
`;
export function lambertPeople(sh){ sh.fragmentShader=sh.fragmentShader.replace("#include <lights_fragment_end>",LAMBERT+"#include <lights_fragment_end>"); return sh; }
