/* MOTOCROSS WAR 3D - WHAT THE TRACK CREW DO WHILE THEY WAIT (2026-12-27, the owner: "everybody does something (leans, films with a phone, points, claps, walks)"). VIEW ONLY: nothing here is read
   by the model. r3d-crew.js live() asks act(p, tw, dt, st, d) every frame for a man or a woman who stands about (the marshals, security, the medics, the team people at the gate; not the flaggers,
   the photographers or anybody at work, walking or helping): null, he stands as before (his own way of standing about, r3d-crew.js pv); else the pose of his arms, his lean and his crouch for this
   frame (one object, reused), and what he holds (p.item: 14 a phone, 15 a radio, r3d-crew-body.js). st: the nearest rider (r3d-crew.js), d: how far he is.
   F: where the crew's far pictures begin (r3d-crew.js FAR: 20 m, 25 m on the better screens). A man who has a picture of himself (p.cd) does nothing from 3 m before it on, so that he can turn
   into it as before: an act seen from further away would keep him a whole figure there, and the TV pays for every one of those.
   Each one has an act of his own (p.ac), chosen once from his kind and his way of standing about, so that two neighbours (who never stand alike) never act alike either:
     1 film: the phone up, its screen to his eyes, while a rider is within 32 m (his chest turns with the rider); between the riders he looks down at it, then puts it away a while;
     2 point: a rider coming within 30 m: his arm out at him for two and a half seconds, the other hand on his hip;
     3 clap: a rider by within 16 m: two seconds of clapping;
     4 radio: every 11 to 18 s three and a half seconds of talk into the radio at his mouth; between, it hangs in his hand;
     5 knees: a rider coming within 40 m: bent forward, the hands on the knees, watching him come, then up again.
   Nothing allocated per frame; no Math.random (a hash of the place he was put). */
const PI=Math.PI, TAU=PI*2;
const clamp=(x,a,b)=>x<a?a:x>b?b:x, wrap=a=>{ a=(a+PI)%TAU; if(a<0) a+=TAU; return a-PI; }, E=(a,b,k)=>a+(b-a)*Math.min(1,k);
const O={aP:0,aA:0,aE:0,aT:0,bP:0,bA:0,bE:0,bT:0,lean:0,cr:0};
const ACTS={crew:[1,2,3,5,4,1],sec:[4,2,4,5,2,4],med:[4,3,5,2,4,3],usher:[4,2,1,5,3,4],team:[1,3,2,5,1,3]};
const PHONE=14, RADIO=15;
function set(aP,aA,aE,aT,bP,bA,bE,bT,lean,cr){ O.aP=aP; O.aA=aA; O.aE=aE; O.aT=aT; O.bP=bP; O.bA=bA; O.bE=bE; O.bT=bT; O.lean=lean; O.cr=cr; return O; }
function init(p){ const L=ACTS[p.fc?"team":p.k]; p.ac=L&&(p.item|0)===0?L[(p.pv|0)%L.length]:0; const h=Math.sin((p.x0||p.x||0)*12.9898+(p.z0||p.z||0)*78.233)*43758.5453; p.acH=h-Math.floor(h); p.acT=-99; p.acA=0; }
export function act(p,tw,dt,st,d,F){
  if(p.ac===undefined) init(p);
  const k=p.ac; if(!k) return null;
  if(p.cd>=0&&F&&(p.dh||0)>F-3){ if(p.item===PHONE) p.item=0; return null; }
  const rider=!!(st&&!st.crash&&st.visible!==false), seen=rider?wrap(Math.atan2(st.z-p.z,st.x-p.x)-p.th):0, mov=rider&&(st.v||0)>3;
  if(k===1){ p.item=PHONE;
    if(rider&&d<32){ p.tw=E(p.tw,clamp(seen*0.75,-0.85,0.85),dt*4); const s=0.02*Math.sin(tw*1.7+p.acH*9);   /* (filming: the phone up before his eyes, a little unsteady) */
      return set(1.15+s,-0.40,1.17,0.0, 0.10,0.10,0.35,0.0, 0.02,0); }
    const u=((tw+p.acH*26)%26)/26; if(u<0.62){ p.hp=E(p.hp,-0.48,dt*3); p.hy=E(p.hy,0.10,dt*3); return set(0.42,-0.22,1.50,0.15, 0.10,0.10,0.35,0.0, 0.05,0); }   /* (between the riders: he looks down at it) */
    p.item=0; return null; }
  if(k===2||k===3){ const near=k===2?30:16, on=mov&&d<near, dur=k===2?2.6:2.2;
    if(on&&p.acA!==1&&tw-p.acT>6){ p.acA=1; p.acT=tw; } if(!on) p.acA=0;
    const t=tw-p.acT; if(t<0||t>dur) return null;
    if(k===2){ p.tw=E(p.tw,clamp(seen*0.8,-0.9,0.9),dt*5); return set(1.42,0.18,0.12,0.0, -0.10,0.62,1.55,1.57, 0.03,0); }   /* (his arm out at the rider, the other hand on his hip) */
    const c=Math.max(0,Math.sin(tw*12.5+p.acH*20)); return set(0.70,-0.18+0.20*c,1.0,0.6, 0.70,-0.18+0.20*c,1.0,0.6, 0.02,0); }   /* (clapping) */
  if(k===4){ p.item=RADIO; const per=11+7*p.acH, u=(tw+p.acH*40)%per; if(u>3.5) return null;
    p.hp=E(p.hp,-0.12,dt*4); p.hy=E(p.hy,0.22,dt*4); return set(0.55,-0.38,2.30,0.30, 0.10,0.10,0.35,0.0, 0.03,0); }   /* (the radio at his mouth, his head a little down and toward it) */
  if(k===5){ const cm=mov&&d<40&&(-(st.x-p.x)*Math.cos(st.th)-(st.z-p.z)*Math.sin(st.th))>0;   /* (he comes: the rider's heading points at him) */
    if(cm){ if(p.acA!==1){ p.acA=1; p.acT=tw; } } else if(p.acA===1&&tw-p.acT>1.5) p.acA=0;
    if(p.acA!==1) return null; p.hp=E(p.hp,0.78,dt*3); return set(0.50,-0.08,0.12,0.0, 0.50,-0.08,0.12,0.0, 0.70,0.30); }   /* (bent forward, the hands on the knees, the head up to watch him) */
  return null; }
