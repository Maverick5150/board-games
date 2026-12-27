/* MOTOCROSS WAR 3D - THE PLAN OF A FIGHT (N4, 2026-12-27; the CEO: "Fights have to be more aggressive than that. They should be able to take off their helmets and start beating each other up, showing blood").
   Pure numbers: no THREE, no DOM, no clock, never Math.random: the same seed gives the same fight on every screen. VIEW ONLY: who fights, whether at all and where is fights.js / race3d.js; nothing here reads or changes the race.
   A plan is the script of one fight in the scene's own seconds (T = 0 is the moment both men have stepped off their bikes and stand where they got off):
     P.ta      they stand chest to chest (they walk up from 1.2 s)
     P.shove   [[t, who]]: a hard two-handed shove, the other man staggers back two steps
     P.helm    [{who, k: "off" | "swing" | "pulled", t0, t1, by}]: the helmet comes off (off: his own two hands at the chin strap, pulled over the head and thrown; swing: the same, swung once through the air and dropped, never used to hit
               with; pulled: the other man (by) grabs it, yanks twice and pulls it off)
     P.blows   [{t, who, hand (0 left 1 right), kind (hook | straight | body | over), land (0 miss | 1 lands on the head | 2 lands on the body | 3 blocked), tired}]: the moment the glove arrives
     P.hold    [{who, hand, t0, t1}]: a fist full of the other man's jersey (the other hand punches)
     P.point   [[t0, t1]]: both point and shout (before it starts, after security has them)
     P.ground  null | { t0, t1 (he is down), top (who is on top), roll [r0, r1] | null, up (the man on top stands), t2 (both up), hits [t] }
     P.bleed   [{who, t, src (nose | lip | brow), side}]: the first punch to the bare head that lands makes it bleed
     P.knee    [{who, t}]: the knees give (he drops to one knee and gets up again)
     P.tSep    security has them; P.tEnd the scene's end (25 to 40 s in all); P.win the man who gets the better of it
   Everything is a plain fight like in ice hockey: nobody is knocked out, nobody is hurt badly, no weapon, the helmet is never used to hit. Six courses, chosen by the seed; their times differ by the seed too.
   API: makePlan(seed, opts {course, place}) -> P; COURSES; rng(seed). */
const clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t;
export const COURSES=["both","pulled","swing","clinch","takedown","short"];
export function rng(seed){ let a=(Math.floor((+seed||0)*1000+0.5)*2654435761+0x9E3779B9)>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return((t^t>>>14)>>>0)/4294967296; }; }

/* the blows between t0 and t1: the man who gets the better of it throws more and lands more; nobody throws with a hand that is busy; tired arms slow it towards the end */
function brawl(P,r,t0,t1,o){
  /* (N4, 2026-12-27, the art director: real punches) BURSTS: one man throws three to five blows in 1.2 to 1.8 s, hands alternating, the other keeps his guard and steps back; then a breath, a grab or a shove, and again (often the other man) */
  o=o||{}; const win=P.win, ph=P.ph, out=[]; let t=t0, prev=-1;
  while(t<t1-0.6){
    const tiredK=clamp((t-t0)/Math.max(1,(t1-t0)),0,1);
    let who=r()<(o.share!=null?o.share:0.60)?win:1-win; if(prev>=0&&who===prev&&r()<0.45) who=1-who; prev=who;
    const n=3+Math.floor(r()*3), held=P.hold.find(h=>h.who===who&&t>h.t0-0.3&&t<h.t1), gap=held?0.55:clamp(1.55/n,0.33,0.46)*(0.94+0.12*r());
    let hand=held?1-held.hand:ph[who], lastT=-9;
    for(let i=0;i<n;i++){ const tt=t+i*gap; if(tt>=t1) break;
      const hh=P.hold.find(h=>h.who===who&&tt>h.t0&&tt<h.t1); if(hh&&hh.hand===hand) hand=1-hand; if(hh&&hh.hand===hand) continue;
      const k=r(), kind=k<0.42?"hook":k<0.70?"straight":k<0.84?"body":k<0.92?"over":"straight", winner=who===win;
      const p=winner?(o.landW!=null?o.landW:0.66):(o.landL!=null?o.landL:0.36), q=r();
      let land=q<p?(kind==="body"?2:1):(r()<0.45?3:0); if(kind==="body"&&land===1) land=2; if(kind!=="body"&&land===2) land=1;
      out.push({t:+tt.toFixed(3),who,hand,kind,land,tired:+tiredK.toFixed(2)}); lastT=tt; hand=held?hand:1-hand; }
    t=Math.max(t+0.5,lastT)+lerp(o.fast?0.9:1.1,o.fast?1.5:2.3,tiredK)*(0.8+0.4*r()); }
  return out; }

export function makePlan(seed,opts){
  opts=opts||{}; const r=rng(seed), P={seed:seed, place:opts.place||"exit"};
  P.course=opts.course!=null?clamp(opts.course|0,0,COURSES.length-1):Math.min(COURSES.length-1,Math.floor(r()*COURSES.length)); P.name=COURSES[P.course]; r(); r();
  P.ta=2.75+0.7*r(); const ta=P.ta;
  P.win=r()<0.5?0:1; P.ph=[r()<0.86?1:0,r()<0.86?1:0];            /* who gets the better of it; each man's punching hand (the other hand takes the jersey) */
  P.shove=[]; P.helm=[]; P.hold=[]; P.point=[[1.0,ta+0.2]]; P.ground=null; P.bleed=[]; P.knee=[]; P.blows=[]; P.keys=[];   /* P.keys: [t, extra gap between them (m, both men), circling (rad)] */
  const hold2=(t0,t1)=>{ const w=1-P.win; P.hold.push({who:w,hand:1-P.ph[w],t0:t0,t1:Math.min(t1,t0+1.5)}); };   /* (the one who is losing grabs a fistful of the other's jersey for a moment, one hand; never both men holding each other like dancers) */
  let tb0=ta+4.5, tb1=tb0+10, fast=false;
  switch(P.course){
    case 0:   /* both helmets off together, then trade punches and a clinch */
      P.shove=[[ta+0.3,0],[ta+1.0,1]];
      P.helm=[{who:0,k:"off",t0:ta+1.9,t1:ta+3.4},{who:1,k:"off",t0:ta+2.2,t1:ta+3.8}];
      tb0=ta+4.7; tb1=tb0+9.5+3*r(); hold2(tb0+2.0,tb0+5.2); hold2(tb1-3.2,tb1-0.6); break;
    case 1:   /* the starter keeps his helmet on: the other man pulls it off him, he tears the other man's off in the clinch */
      P.shove=[[ta+0.3,0],[ta+1.0,1]];
      P.helm=[{who:0,k:"pulled",by:1,t0:ta+1.7,t1:ta+3.5}];
      tb0=ta+4.1; tb1=tb0+11+2*r(); hold2(tb0+1.2,tb0+3.6);
      { const tp=tb0+4.1; P.helm.push({who:1,k:"pulled",by:0,t0:tp,t1:tp+1.8}); P.hold=P.hold.filter(h=>!(h.t1>tp-0.3&&h.t0<tp+2.1)); hold2(tp+2.7,tp+5.2); } break;
    case 2:   /* the starter rips his helmet off, swings it once and drops it; the other man takes his off; then the other man takes him down */
      P.shove=[[ta+2.9,1]];
      P.helm=[{who:0,k:"swing",t0:ta+0.4,t1:ta+1.5},{who:1,k:"off",t0:ta+1.3,t1:ta+2.6}];
      tb0=ta+3.6; tb1=tb0+3.4; hold2(tb0+0.6,tb0+2.6);
      P.ground={t0:tb1+0.2,top:1,down:0,hits:[]}; break;
    case 3:   /* one helmet off, the other stays on until it is pulled off in a long jersey clinch of short hooks and body shots; the loser's knees give at the end */
      P.shove=[[ta+0.3,0],[ta+1.0,1]];
      P.helm=[{who:0,k:"off",t0:ta+1.8,t1:ta+3.2}];
      tb0=ta+3.9; tb1=tb0+12+2*r(); hold2(tb0+0.6,tb0+4.2);
      { const tp=tb0+4.6; P.helm.push({who:1,k:"pulled",by:0,t0:tp,t1:tp+1.8}); P.hold=P.hold.filter(h=>!(h.t1>tp-0.3&&h.t0<tp+2.1)); hold2(tp+2.6,tb1-0.4); } break;
    case 4:   /* both helmets off fast, a shove, a clinch, and one is taken down: punches from on top, a roll in the dirt, both up */
      P.shove=[[ta+2.2,1]];
      P.helm=[{who:0,k:"off",t0:ta+0.4,t1:ta+1.7},{who:1,k:"off",t0:ta+0.7,t1:ta+2.0}];
      tb0=ta+2.9; tb1=tb0+1.8; hold2(tb0,tb1+0.4);
      P.ground={t0:tb1+0.3,top:P.win===0?0:1,down:P.win===0?1:0,hits:[]}; break;
    default:  /* short and vicious: the helmets are torn off, a flurry, the loser's knees give, the other stands over him */
      P.shove=[[ta+0.25,0]];
      P.helm=[{who:0,k:"off",t0:ta+0.5,t1:ta+1.7},{who:1,k:"off",t0:ta+0.7,t1:ta+1.9}];
      tb0=ta+2.3; tb1=tb0+5.6; fast=true; P.knee=[{who:1-P.win,t:tb1+0.8}];
  }
  if(!P.ground&&P.course!==5) P.ground={t0:tb1+0.3,top:P.win,down:1-P.win,hits:[]};   /* (every fight but the short one ends with a takedown) */
  for(const h of P.helm) h.tr=+(h.t0+(h.k==="swing"?0.92:h.k==="pulled"?0.80:0.76)*(h.t1-h.t0)).toFixed(3);   /* tr: the helmet leaves his hand (thrown or dropped) */
  P.helmT=[9e9,9e9]; for(const h of P.helm) P.helmT[h.who]=Math.min(P.helmT[h.who],h.t0+0.46*(h.t1-h.t0));   /* (the moment the helmet is off the head) */   /* (the moment the helmet leaves the head) */
  P.tb0=tb0; P.tb1=tb1;
  /* the blows */
  const Pr={win:P.win,ph:P.ph,hold:P.hold}, bl=brawl(Pr,r,tb0,tb1,{fast,landW:fast?0.78:0.66,landL:fast?0.30:0.36,share:fast?0.70:0.60});
  /* a man whose helmet is being worked on throws nothing; a pulled helmet's two men have both hands busy */
  P.blows=bl.filter(b=>!P.helm.some(h=>(h.who===b.who||h.by===b.who)&&b.t>h.t0-0.4&&b.t<h.t1+0.5));
  /* the ground fight takes the standing blows after its start away */
  if(P.ground){ const g=P.ground, T0=g.t0;
    g.t1=T0+1.4;                                   /* he is down */
    const nh=2+Math.floor(r()*2); g.hits=[]; for(let i=0;i<nh;i++) g.hits.push(+(g.t1+0.45+i*0.52+0.08*r()).toFixed(3));
    g.roll=null;      /* (one on his back, the other astride him: no roll) */
    g.up=g.hits[nh-1]+0.9; g.t2=g.up+2.2;
    P.blows=P.blows.filter(b=>b.t<T0-0.4); for(const t of g.hits) P.blows.push({t:t,who:g.top,hand:P.ph[g.top],kind:"down",land:1,tired:0.7}); P.hold=P.hold.filter(h=>h.t0<T0); P.hold.forEach(h=>{ if(h.t1>T0) h.t1=T0; }); }
  /* the bleeding: the first punch to a BARE head that lands */
  for(const who of [0,1]){ const b=P.blows.find(x=>x.who!==who&&x.land===1&&x.t>P.helmT[who]+0.1); let t=b?b.t+0.12:-1;
    if(t>0){ const s=r(); P.bleed.push({who:who,t:+t.toFixed(3),src:s<0.5?"nose":s<0.8?"lip":"brow",side:r()<0.5?-1:1}); } else r(); }
  /* the man who loses surely bleeds; the other only now and then */
  const lose=1-P.win; if(!P.bleed.some(b=>b.who===lose)){ const b0=P.blows.find(x=>x.who===P.win&&x.land===1)||P.blows[0]; const t=b0?b0.t+0.12:tb0+2; P.bleed.push({who:lose,t:Math.max(t,P.helmT[lose]+0.5),src:"nose",side:1}); }
  P.bleed=P.bleed.filter(b=>b.who===lose||r()<0.6);
  P.bleed.sort((a,b)=>a.t-b.t);
  /* when security has them, and when it is over */
  const endFight=P.ground?P.ground.t2:Math.max(tb1+0.8,P.knee.length?P.knee[0].t+2.0:0);
  P.tSep=endFight+(fast?0.6:0.9); P.tEnd=Math.max(P.tSep+12.5,26+2*r()); P.tEnd=Math.min(P.tEnd,40);
  P.point.push([P.tSep+1.0,P.tSep+9]);
  /* the distance between them (the extra gap, in m, over their usual chest to chest 1.04) and their circling: keys, smooth between them */
  const K=P.keys; K.push([0,0,0]); K.push([ta,0,0]);
  const wide=[]; for(const h of P.helm){ if(h.k==="pulled") continue; wide.push([h.t0-0.35,h.t1+0.55]); }
  wide.sort((a,b)=>a[0]-b[0]); let ph=0;
  const phi=(t,v)=>{ ph=v; K.push([t,K[K.length-1][1],ph]); };
  K.push([ta+0.9,0.0,0.0]); for(const w of wide){ K.push([w[0],0.0,ph]); K.push([w[0]+0.6,0.55,ph]); K.push([w[1]-0.4,0.55,ph]); K.push([w[1]+0.5,0.0,ph]); }
  K.sort((a,b)=>a[0]-b[0]);
  /* circling through the whole fight: a man pulls and turns the other round; more in a long one */
  const turn=(0.9+0.8*r())*(r()<0.5?-1:1), tcA=P.ta+0.8, tcB=P.ground?P.ground.t0:tb1+0.6;
  for(const k of K){ k[2]=turn*clamp((k[0]-tcA)/Math.max(1,(tcB-tcA)),0,1); }
  P.turnEnd=turn; P.tc0=tcA; P.tc1=tcB;
  /* the shots of the camera: a cut on every landed punch that is a good while after the last cut, and at the great moments; 3 to 5 in all (the camera module reads these) */
  const cutsAt=[0]; const want=[]; for(const h of P.helm) want.push(h.t0+0.2); for(const b of P.bleed) want.push(b.t); if(P.ground) want.push(P.ground.t0,P.ground.t1+0.3); want.push(P.tSep-0.2);
  for(const b of P.blows) if(b.land===1) want.push(b.t-0.05);
  want.sort((a,b)=>a-b); const gapMin=Math.max(4.2,(P.tEnd-3)/5.2);
  for(const t of want){ if(t>cutsAt[cutsAt.length-1]+gapMin&&t<P.tEnd-3&&cutsAt.length<5) cutsAt.push(+t.toFixed(2)); }
  { let g=0; while(cutsAt.length<3&&g++<6){ const n=cutsAt.length; let best=-1,bd=0; for(let t=2;t<P.tEnd-3;t+=0.5){ let d=9e9; for(const c of cutsAt) d=Math.min(d,Math.abs(c-t)); if(d>bd){ bd=d; best=t; } } if(best<0) break; cutsAt.push(+best.toFixed(2)); cutsAt.sort((a,b)=>a-b); if(cutsAt.length===n) break; } }
  P.cuts=cutsAt;
  return P; }
