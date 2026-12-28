/* MOTOCROSS WAR 3D - THE ORDER OF A FIST FIGHT, second version (2026-12-27; the CEO: "Fights have to be more aggressive than that. They should be able to take off their helmets and start beating each other up, showing blood").
   Pure numbers: no THREE, no DOM, no clock, never Math.random: the same seed gives the same fight on every screen. VIEW ONLY: who fights, whether at all and where is fights.js / race3d.js; nothing here reads or changes the race.
   A plan is the script of one fight in the scene's own seconds (T = 0: both men step off their bikes). The parts come in an order the seed chooses (never the same order twice in a row of seeds), 25 to 40 s in all:
     they step off and walk up to each other, jaw and point; a shove (or two), or a chest bump; the helmets come off (his own: two hands under the chin bar, up over the head, thrown down; or ripped off him by the other man, or
     slammed down into the dirt); they square up (fists up, the lead foot forward); BURSTS of three to five punches (jab, cross, hook, overhand, uppercut, a body shot), some land (the head snaps, he staggers a step), some
     miss (he slips them or they are short), some hit the arms he covers with; a counter; a TAKEDOWN (he ducks in, drives the other back and down on his back, kneels astride him and punches down two or three times, the man
     below bucks and throws him off, both get up); more punches, tired and wild; then the SECURITY, three men one after the other, each from behind: the first wraps up one man while he still swings, the second the other,
     the third steps between them; they are dragged apart, still swinging and shouting, and led off. Blood (r3d-brawl-look.js): a nose, a lip or a brow after the first punch that lands on a bare head, more after each one.
   Nobody is knocked out, nobody is badly hurt, both walk away; no kicking, no weapon, the helmet is never used to hit.
   ROLES: 0 = the man who starts it, 1 = the other. A blow: {t (the fist arrives), t0 (it starts), who, hand (0 left, 1 right), kind (jab | cross | hook | over | upper | body | down | air), land (0 misses, 1 the head, 2 the body,
   3 the arms he covers with), pw (0.5 .. 1)}. API: makePlan(seed, {place, course}) -> P; rng(seed); PUNCH (the times of the kinds). */
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
export function rng(seed){ let a=(Math.floor((+seed||0)*100000+0.5)*2654435761+0x9E3779B9)>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return((t^t>>>14)>>>0)/4294967296; }; }
/* the times of a punch: pre = from its start (the arm cocks, the hips load) to the fist's arrival; post = back to the guard */
export const PUNCH={jab:{pre:0.15,post:0.20},cross:{pre:0.24,post:0.28},hook:{pre:0.27,post:0.30},over:{pre:0.34,post:0.32},upper:{pre:0.27,post:0.28},body:{pre:0.27,post:0.30},down:{pre:0.40,post:0.30},air:{pre:0.30,post:0.30}};
export const COURSES=["shove","late-down","bump-rip","slam","shove-rip","early-down"];   /* (how it opens and when the takedown comes; the order of the rest is the seed's) */

export function makePlan(seed,opts){
  opts=opts||{}; const r=rng(seed), pick=a=>a[Math.floor(r()*a.length)%a.length], P={seed:seed,place:opts.place||"exit",v:2};
  P.course=opts.course!=null?clamp(opts.course|0,0,COURSES.length-1):Math.floor(r()*COURSES.length)%COURSES.length; P.name=COURSES[P.course];
  P.win=r()<0.5?0:1;                                   /* the man who gets the better of it */
  P.st=[r()<0.84?1:-1,r()<0.84?1:-1];                  /* +1: left foot and left hand forward (the right hand is the big one); -1 the other way round */
  P.lead=[P.st[0]>0?0:1,P.st[1]>0?0:1];                /* the lead hand of each */
  P.blows=[]; P.shove=[]; P.helm=[]; P.point=[]; P.hold=[]; P.cover=[]; P.keys=[]; P.down=null; P.sec=[]; P.bleed=[]; P.bump=[];
  const K=P.keys, key=(t,gap,shift,phi)=>K.push([+t.toFixed(3),gap,shift,phi]);
  let phi=0, shift=0; const turn=()=>{ phi+=(0.25+0.35*r())*(r()<0.5?-1:1); return phi; };
  /* 1: off the bikes (0 .. 1.3), they walk up to each other (gap 2.4 -> 1.3), point and shout */
  /* (where they strode over from their bikes (the walk-in before 0, r3d-brawl.js), they keep coming: no stop 2.4 m apart; in the pits they still get off first) */
  const wi=P.place!=="pits"&&P.place!=="infield", t0=wi?0.15:1.15;
  P.ta=(wi?1.0:1.85)+0.4*r(); let t=P.ta;
  key(0,2.4,0,0); key(t0,2.4,0,0); key(P.ta,1.25,0,0);
  P.point.push({who:0,t0:wi?0.2:1.1,t1:P.ta+0.2}); if(r()<0.7) P.point.push({who:1,t0:(wi?0.4:1.5)+0.4*r(),t1:P.ta+0.1});
  const course=P.course;
  /* 2: the first contact */
  const shoveFirst=course===0||course===4||(course===5&&r()<0.5), bump=course===2;
  if(bump){ P.bump.push({t0:t,t1:t+1.1}); key(t+0.3,0.62,0,0); key(t+1.1,0.62,0,0); t+=1.2; P.shove.push({t:t,who:1}); key(t+0.05,0.62,0,0); key(t+0.6,1.45,0.30,0); t+=0.9; }
  else if(shoveFirst){ P.shove.push({t:t+0.25,who:0}); key(t+0.25,1.0,0,0); key(t+0.85,1.75,0.35,0); t+=1.25; if(r()<0.65){ P.shove.push({t:t+0.2,who:1}); key(t+0.1,1.05,0.10,0); key(t+0.85,1.65,-0.10,0); t+=1.15; } }
  else { key(t+0.2,1.35,0,0); t+=0.3; }
  /* 3: the helmets */
  const H=P.helm, a0=r()<0.5?0:1;   /* (whose helmet comes off first) */
  const own=(who,t0,k)=>{ const d=k==="slam"?1.15+0.2*r():1.05+0.25*r(); H.push({who:who,k:k,by:who,t0:t0,t1:t0+d,tr:t0+d*(k==="slam"?0.80:0.84),dir:(r()<0.5?-1:1)*(0.9+0.9*r()),sp:k==="slam"?1.2:2.4+1.6*r()}); return t0+d; };
  const yank=(who,t0)=>{ const d=1.35+0.3*r(); H.push({who:who,k:"yank",by:1-who,t0:t0,t1:t0+d,tr:t0+d*0.86,dir:(r()<0.5?-1:1)*(1.2+0.8*r()),sp:3.0+1.4*r()}); return t0+d; };
  let tH;
  if(course===2||course===4){ /* (a helmet is pulled at arm's length: the stagger of the last shove is over, they are 0.8 m apart) */
    const ls=P.shove.length?P.shove[P.shove.length-1].t:-9; t=Math.max(t,ls+1.45); key(t,0.80,0,0); const e1=yank(a0,t+0.15); key(e1-0.3,0.82,0,0); key(e1,1.0,0,0);
    let e2; if(r()<0.5){ key(e1+0.3,0.80,0,0); e2=yank(1-a0,e1+0.45); key(e2-0.3,0.82,0,0); } else e2=own(1-a0,e1+0.25,"own"); key(e2+0.1,1.45,0,turn()); tH=e2; }
  else if(course===3){ key(t,1.7,0,0); const e1=own(a0,t+0.1,"slam"), e2=own(1-a0,t+0.55+0.35*r(),"own"); tH=Math.max(e1,e2); key(tH+0.2,1.45,0,turn()); }
  else { key(t,1.75,0,0); const e1=own(a0,t+0.1,r()<0.3?"slam":"own"), e2=own(1-a0,t+0.35+0.6*r(),"own"); tH=Math.max(e1,e2); key(tH+0.2,1.45,0,turn()); }
  P.helmT=[9e9,9e9]; for(const h of H) P.helmT[h.who]=Math.min(P.helmT[h.who],h.t0+(h.k==="yank"?0.62:0.52)*(h.t1-h.t0));   /* (the moment it leaves his head) */
  t=tH+0.35;
  /* 4: square up: fists up, a step round */
  P.tGuard=t-0.2; key(t+0.4,1.05,0,turn()); t+=0.45+0.35*r();
  /* 5: the fight itself: bursts, a takedown, a clinch, a trade, in the course's order */
  /* (the lead, 2026-12-28: a wild swing that lands, quick ones to the ribs in the clinch with a fistful of jersey, a headlock, both go down, the man on top punches down, the one below bucks him off, both get up, one more exchange) */
  const lose=1-P.win, segs=course===5?["B:w","H","D","C","T"]:course===1?["B:w","B:l","C","H","D"]:r()<0.4?["B:w","B:l","C","H","D","T"]:["B:w","C","H","D","T"];
  P.segs=segs.slice(); P.lock=[];
  const tFight0=t; let tired=0;
  for(let si=0;si<segs.length;si++){ const s=segs[si]; tired=clamp((t-tFight0)/14,0,1);
    if(s==="B:w"||s==="B:l"){ const who=s==="B:w"?P.win:lose; t=burst(P,r,who,t,tired); key(t,1.05+0.25*r(),(who===0?1:-1)*0.25*r(),turn()); t+=0.45+0.5*r()+0.3*tired; }
    else if(s==="T"){ t=trade(P,r,t,tired); key(t,1.1,0,turn()); t+=0.5+0.4*r(); }
    else if(s==="C"){ t=clinch(P,r,t,tired,(tt,g,sh)=>key(tt,g,sh,phi)); key(t+0.3,1.2,0,turn()); t+=0.6+0.3*r(); }
    else if(s==="H"){ const p0=phi, p1=(phi>=0?1:-1)*0.80; t=headlock(P,r,t,(tt,g,sh,u)=>key(tt,g,sh,p0+(p1-p0)*(u||0))); phi=p1; }   /* (the man who has the headlock wrestles the other round, 46 degrees off the line of the bikes: they go down in the open) */
    else if(s==="D"){ t=takedown(P,r,t,(tt,g,sh)=>key(tt,g,sh,phi)); key(t,1.25,0,phi); t+=0.5+0.3*r(); } }
  /* 6: the security: three men, one after the other, from behind; they still swing while they are dragged apart */
  const first=r()<0.6?P.win:lose, tS=Math.max(t-0.9-0.4*r(),P.down?P.down.tUp1+0.6:0); t=Math.max(t,tS+0.2);
  const air=(who,ta)=>{ const kd=r()<0.6?"over":"hook", hd=kd==="over"?1-P.lead[who]:(r()<0.5?0:1); P.blows.push({t:+ta.toFixed(3),t0:+(ta-PUNCH[kd].pre).toFixed(3),who:who,hand:hd,kind:kd,land:0,pw:0.8,air:1}); };
  P.sec.push({t:+(tS).toFixed(3),who:first,k:"wrap"}); P.sec.push({t:+(tS+1.0+0.5*r()).toFixed(3),who:1-first,k:"wrap"}); P.sec.push({t:+(tS+2.0+0.7*r()).toFixed(3),who:-1,k:"block"});
  P.tSep=P.sec[1].t; P.tDrag0=P.sec[1].t+0.35; P.tDrag1=P.tDrag0+3.0+0.6*r();
  /* they still swing: the free man goes on at the held one, then both at the air while they are pulled apart */
  { let ta=tS+0.35; while(ta<P.sec[1].t-0.2){ if(r()<0.8){ const kd=r()<0.5?"over":"hook", w=1-first, q=r(); P.blows.push({t:+(ta+PUNCH[kd].pre).toFixed(3),t0:+ta.toFixed(3),who:w,hand:kd==="over"?1-P.lead[w]:(r()<0.5?0:1),kind:kd,land:q<0.45?1:q<0.75?2:3,pw:0.8}); } ta+=0.42+0.2*r(); }   /* (the free man goes on at the held one, and lands) */ ta=P.tDrag0+0.15; let n=0; while(ta<P.tDrag1-0.4&&n<1){ air(1-first,ta); ta+=0.55+0.35*r(); n++; } }
  key(P.tDrag0,1.2,0,phi); key(P.tDrag1,4.2+0.8*r(),0,phi);
  P.point.push({who:0,t0:P.tDrag1-0.6,t1:P.tDrag1+5}); P.point.push({who:1,t0:P.tDrag1-0.2,t1:P.tDrag1+3.5});
  P.tWalk=P.tDrag1+0.8+0.6*r(); P.tEnd=clamp(Math.max(P.tWalk+5.5,25+3*r()),25,40);
  /* a man whose helmet comes off or who has the other man's helmet in his hands throws nothing */
  P.blows=P.blows.filter(b=>!H.some(h=>(h.who===b.who||h.by===b.who)&&b.t>h.t0-0.3&&b.t<h.t1+0.3)).sort((a,b)=>a.t-b.t);
  /* the blood: the first punch that lands on his bare head opens a nose, a lip or a brow; every one after it makes it worse (r3d-brawl-look.js). The man who loses surely bleeds */
  for(const who of [0,1]){ const L=P.blows.filter(x=>x.who!==who&&(x.land===1||x.kind==="down"&&x.land!==3)&&x.t>P.helmT[who]+0.05), sd=r()<0.5?-1:1;
    if(L.length>=2) P.bleed.push({who:who,t:+(L[1].t+0.05).toFixed(3),src:who===P.win&&r()<0.5?"lip":"nose",side:sd});
    if(L.length>=4) P.bleed.push({who:who,t:+(L[3].t+0.05).toFixed(3),src:"brow",side:-sd}); }
  if(!P.bleed.some(b=>b.who===lose)){ const L=P.blows.filter(x=>x.who===P.win&&(x.land===1||x.kind==="down")&&x.t>P.helmT[lose]+0.05), t1=L.length?L[0].t+0.05:Math.max(P.helmT[lose]+0.8,tFight0+1); P.bleed.push({who:lose,t:+t1.toFixed(3),src:"nose",side:1}); }
  P.bleed.sort((a,b)=>a.t-b.t);
  K.sort((a,b)=>a[0]-b[0]);
  /* the camera's cuts (the other camera reads them; r3d-brawl-cam.js is one calm hand-held shot) */
  P.cuts=[0]; for(const c of [tH+0.6,P.down?P.down.t0-0.3:0,P.tSep-0.4]) if(c>P.cuts[P.cuts.length-1]+4) P.cuts.push(+c.toFixed(2));
  return P; }

/* a burst of three to five punches by who, from t; the other man covers, slips or takes them. Returns the time after it */
function burst(P,r,who,t,tired){
  const lead=P.lead[who], rear=1-lead, win=who===P.win, n=3+Math.floor(r()*(win?3:2.4));
  const pats=[["jab","cross","hook"],["over","hook","over"],["jab","jab","cross","hook"],["hook","over","hook","upper"],["body","hook","over"],["cross","hook","cross","over","hook"],["upper","hook","over","hook"],["jab","over","over","hook","cross"]];
  const pat=pats[Math.floor(r()*pats.length)%pats.length]; let lastHand=-1, cover=false; const wild=win&&!P.blows.some(x=>x.land===1);   /* (the first punch of the fight that lands: a wild overhand) */
  const covers=r()<0.45;   /* (the other man covers up for most of it: the punches hit his arms) */
  if(covers) P.cover.push({who:1-who,t0:+(t+0.1).toFixed(3),t1:+(t+0.35*n+0.4).toFixed(3)});
  for(let i=0;i<n;i++){ const kind=pat[i%pat.length]; let hand=kind==="jab"?lead:kind==="cross"||kind==="over"?rear:(lastHand<0?(r()<0.6?lead:rear):1-lastHand);
    if(kind==="upper"&&r()<0.6) hand=rear; const pre=PUNCH[kind].pre*(1+0.25*tired); t+=i===0?pre:(kind==="jab"?0.20:0.30)+0.14*r()+0.12*tired;
    const p=win?0.62:0.40, q=r(); let land=q<p?(kind==="body"?2:1):(covers&&r()<0.75?3:r()<0.65?0:3); if(covers&&land===1&&r()<0.55) land=3; if(kind==="body"&&land===1) land=2;
    if(wild&&i===0){ P.blows.push({t:+(t+0.12).toFixed(3),t0:+(t+0.12-PUNCH.over.pre*1.2).toFixed(3),who:who,hand:rear,kind:"over",land:1,pw:1.0}); t+=0.62; lastHand=rear; continue; }
    P.blows.push({t:+t.toFixed(3),t0:+(t-pre).toFixed(3),who:who,hand:hand,kind:kind,land:land,pw:+(0.65+0.35*r()).toFixed(2)}); lastHand=hand; cover=cover||land===3; }
  return t+0.35; }
/* both throw at once: two or three each, the winner lands more */
function trade(P,r,t,tired){ let a=t, b=t+0.18+0.12*r(); const n=2+Math.floor(r()*2), add=(who,tt,i)=>{ const kd=i===0?"hook":r()<0.5?"over":"hook", hd=kd==="over"?1-P.lead[who]:(i&1?P.lead[who]:1-P.lead[who]), w=who===P.win; P.blows.push({t:+(tt+PUNCH[kd].pre).toFixed(3),t0:+tt.toFixed(3),who:who,hand:hd,kind:kd,land:r()<(w?0.6:0.42)?1:r()<0.5?0:3,pw:+(0.7+0.3*r()).toFixed(2)}); };
  for(let i=0;i<n;i++){ add(0,a,i); add(1,b,i); a+=0.55+0.15*r()+0.1*tired; b+=0.55+0.15*r()+0.1*tired; }
  return Math.max(a,b)+0.3; }
/* a clinch: the winner holds the other man's jersey at the shoulder with his lead hand and throws short uppercuts and hooks with the other */
function clinch(P,r,t,tired,key){ const w=P.win, lead=P.lead[w], rear=1-lead, n=3+Math.floor(r()*2); P.hold.push({who:w,hand:lead,t0:+t.toFixed(3),t1:+(t+0.55+n*0.45).toFixed(3)}); key(t+0.3,0.66,0);
  let tt=t+0.5; for(let i=0;i<n;i++){ const last=i===n-1, kd=last?"upper":"body"; P.blows.push({t:+(tt+0.22).toFixed(3),t0:+tt.toFixed(3),who:w,hand:rear,kind:kd,land:last?(r()<0.7?1:3):2,pw:0.75}); tt+=(last?0.42:0.30)+0.06*r()+0.06*tired; }
  return tt+0.3; }
/* a headlock: one man has the other's head under his arm (the lead arm round the neck), the other bent over, his arms round the first man's waist; two short uppercuts into the face, a punch back to the ribs; then the man held drives through and both go down */
function headlock(P,r,t,key){ const w=r()<0.6?P.win:1-P.win, o=1-w, lead=P.lead[w], d=1.9+0.5*r(); P.lock.push({who:w,hand:lead,t0:+t.toFixed(3),t1:+(t+d).toFixed(3)}); key(t+0.35,0.52,0,0); key(t+d-0.25,0.52,0,1);
  let tt=t+0.75; for(let i=0;i<2;i++){ P.blows.push({t:+(tt+0.24).toFixed(3),t0:+tt.toFixed(3),who:w,hand:1-lead,kind:"upper",land:1,pw:0.85}); tt+=0.55+0.1*r(); }
  P.blows.push({t:+(t+1.0+0.3*r()).toFixed(3),t0:+(t+0.75).toFixed(3),who:o,hand:r()<0.5?0:1,kind:"body",land:2,pw:0.6}); P.lockNext=o;
  return t+d-0.15; }
/* the takedown: who ducks in (more often the winner), the other goes down on his back; astride him, two or three punches down; the man below bucks and throws him off to one side; both get up */
function takedown(P,r,t,key){
  const top=P.lockNext!=null?P.lockNext:r()<0.7?P.win:1-P.win, bot=1-top, D={top:top,bot:bot,t0:+t.toFixed(3)}; P.lockNext=null;
  D.tFall=+(t+0.95).toFixed(3); D.tMount=+(t+1.55).toFixed(3); D.hits=[]; let tt=D.tMount+0.15; const n=3+Math.floor(r()*2);
  for(let i=0;i<n;i++){ tt+=PUNCH.down.pre+0.10*r(); D.hits.push(+tt.toFixed(3)); P.blows.push({t:+tt.toFixed(3),t0:+(tt-PUNCH.down.pre).toFixed(3),who:top,hand:1-P.lead[top],kind:"down",land:i===1&&r()<0.4?3:1,pw:0.9}); tt+=0.14; }
  D.tOff=+(tt+0.35).toFixed(3); D.tOff1=+(D.tOff+0.75).toFixed(3); D.side=r()<0.5?-1:1;
  D.tUp0=+(D.tOff1+0.25).toFixed(3); D.dur=[1.9+0.3*r(),1.8+0.4*r()]; D.tUp1=+(D.tUp0+Math.max(D.dur[0],D.dur[1])+0.3).toFixed(3);
  P.down=D; key(t,1.0,0); key(t+0.15,0.85,0);
  return D.tUp1; }
