/* MOTOCROSS WAR 3D - WHAT THE PEOPLE BESIDE THE TRACK DO (2026-12-28; the owner: "everybody does something: leans, films with a phone, points, claps, walks"). VIEW ONLY: nothing here reaches the race.
   The officials (track crew without a tool, security, medics, ushers and the team people among them) who are not one of the eight men of the photo cards (r3d-crew-cards.js: those stand as on
   their card) each have a thing of their own, from the way he stands (pv, never the same as the man beside him: r3d-crew.js posts()) and his kind, so two neighbours never do the same:
     0 films the riders with his phone as they come, the arm up, the phone at his eye; between them it hangs in his hand
     1 points at the rider who comes, the other hand on the hip; between them he talks with one hand now and then
     2 claps them by
     3 leans forward to see them, his hands on his thighs
     4 walks a few steps along his place and back while nobody comes, and stops to watch when they come
     5 reads his phone while nobody comes; looks up as they come and holds it up for a picture as they pass
   (the track crew have no phone: r3d-crew.js takes an item of 12 and over in their hand for a rake or a shovel; theirs are 2 and 3 instead)
   crewAct(p, tw, st, d, ok) -> false: he stands as r3d-crew.js has him; true: ACT holds his arms (aP aA aE aT the right, the hand with the phone; bP bA bE bT the left, used if ACT.both), his lean, cr (the knees) and
   where he looks (hp; 9: as he was). It sets p.item to PHONE for the two who have one, and p.tx, p.tz for the one who walks, where ok(x, z) allows it (off the track, not steep). One object for
   all of them, nothing allocated in a frame. ES module. */
export const PHONE=14;
export const ACT={aP:0,aA:0,aE:0,aT:0,bP:0,bA:0,bE:0,bT:0,both:0,lean:0,cr:0,hp:9,hx:0};   /* (hx, 2026-12-28: what his hands do, for r3d-crew-hands.js: 2 clap, 4 point, 5 talk, 6 on the thighs, 8 the phone read) */
const KO={crew:0,sec:1,med:2,usher:3}, HALF=Math.PI/2;
function set(a,b,c,e,t){ const A=ACT; if(a){ A.aP=b; A.aA=c; A.aE=e; A.aT=t; } else { A.bP=b; A.bA=c; A.bE=e; A.bT=t; } }
/* the phone up in front of his face in the right hand, the forearm turned in to it; the left hand down (to film; also for the picture). (Both hands on it crossed the arms) */
function film(idle){ set(1,1.20+0.03*idle,-0.05,1.80,1.00); set(0,0.08,0.05,0.34,0); ACT.both=1; ACT.lean=0.04; ACT.hp=0.04; }
export function crewAct(p,tw,st,d,ok){
  const k=KO[p.k]; if(k==null) return false;
  const A=ACT, a0=(p.pv+k)%6, ac=k===0&&(a0===0||a0===5)?(a0?3:2):a0, live=!!(st&&!st.crash&&st.v>3), idle=Math.sin(tw*0.43*p.w+p.ph);
  A.both=0; A.hp=9; A.cr=0; A.hx=0; A.lean=-0.02+0.03*idle;
  if(ac===0||ac===5){ if(p.item!==PHONE) p.item=PHONE; }
  if(ac===0){ if(live&&d<38){ film(idle); return true; }
    set(1,0.10+0.04*idle,0.05,0.34,0); return true; }   /* (between the riders the phone hangs in his hand; the other arm as he stands) */
  if(ac===1){ if(live&&d<28){ set(1,1.38+0.04*idle,0.32,0.10,0); set(0,-0.18,0.90,1.68,1.40); A.both=1; A.lean=0.03; A.hx=4; return true; }
    if(Math.sin(tw*0.21*p.w+p.ph*1.7)>0.25){ set(1,0.28+0.10*Math.sin(tw*2.3+p.ph),0.10,1.35+0.25*Math.sin(tw*3.1+p.ph),0.40); A.hx=5; return true; }   /* (he says something to the man beside him) */
    return false; }
  if(ac===2){ if(live&&d<22){ const c=Math.max(0,Math.sin(tw*12.5+p.ph*3)), o=1-c; set(1,0.55+0.03*idle,0.35-0.08*o,1.75,1.15-0.30*o); set(0,0.55-0.03*idle,0.35-0.08*o,1.75,1.15-0.30*o);   /* (the hands meet before his chest, the elbows out, and part a hand's width: lower, at the belt, it read as arms crossed) */ A.both=1; A.lean=0.02; A.hx=2; return true; }
    return false; }
  if(ac===3){ if(live&&d<32){ set(1,0.70,0.12,0.20,0); set(0,0.70,0.12,0.20,0); A.both=1; A.lean=0.45; A.cr=0.26; A.hp=0.35; A.hx=6; return true; }   /* (bent forward over his knees, the arms down to his thighs, the head up to the riders: the arms go with the chest, so forward 0.70 of it is down and a little ahead) */
    return false; }
  if(ac===4){ if(p.hop>0) return false;
    if(live&&d<45){ p.tx=p.x; p.tz=p.z; return false; }   /* (he stops where he is and watches them) */
    const u=(tw*0.042*p.w+p.ph*0.37)%1, s=(p.i&1?1:-1)*(1.4+0.6*((p.i>>1)&1)), gx=p.x0+Math.cos(p.th0+HALF)*s, gz=p.z0+Math.sin(p.th0+HALF)*s;
    if(u>0.40&&u<0.82&&ok(gx,gz)){ p.tx=gx; p.tz=gz; } else { p.tx=p.x0; p.tz=p.z0; }
    return false; }
  /* 5: reads his phone; looks up as they come, holds it up as they pass */
  if(live&&d<18){ film(idle); return true; }
  set(1,0.12,0.10,1.95,0.35); set(0,0.10,0.08,1.60,0.85); A.both=1; A.lean=0.06; A.hx=8; A.hp=live&&d<34?9:-0.55; return true; }
