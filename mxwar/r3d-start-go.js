/* MOTOCROSS WAR 3D - OFF THE GATE (the gate team, 2026-12-27; the owner: "everybody moves within 0.1 s, rear wheels dig, front wheels light, bikes snake a little, shoulder to shoulder to the first turn").
   VIEW ONLY: nothing here moves a rider along the track or changes a time; the race model rides the launch (course.js launch, beat.js lcF) and the view draws it. This is what the bikes themselves do in the first seconds:
   snake(i, t, v) -> the rear tyre's slip angle (rad) that rider i's back end is pushed toward, t s after the drop at v m/s: the rear tyre spins up on the loose dirt of the start and the bike weaves a little, each rider his own
   (1 to 2.6 degrees, 1.4 to 2.2 swings a second, his own phase), coming in over the first half second and gone by about 2.8 s as the tyre hooks up. race3d.js feeds it to the back end's own spring, and the bars catch it as they
   catch every slide (brief 115); 2.6 degrees swing a bike's ends by 3 cm, so two riders a metre apart never touch for it. The front wheel's lift and the roost of the rear wheel are race3d.js's and r3d-fx.js's.
   Pure: nothing allocated, no random (the numbers come from the rider's place in the list: every screen draws the same weave). ES module. */
const h=(i,k)=>{ const x=Math.sin((i+1)*12.9898+k*78.233)*43758.5453; return x-Math.floor(x); };
const sst=(a,b,x)=>{ const t=x<=a?0:x>=b?1:(x-a)/(b-a); return t*t*(3-2*t); };
export function snake(i,t,v){
  if(!(t>0)||t>3) return 0;
  const A=0.018+0.028*h(i,1), f=1.4+0.8*h(i,2), ph=6.2832*h(i,3), env=sst(0.08,0.5,t)*(1-sst(1.1,2.8,t))*sst(0.4,2.5,v);
  return A*env*Math.sin(6.2832*f*t+ph); }
