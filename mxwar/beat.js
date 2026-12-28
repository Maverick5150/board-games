/* MOTOCROSS WAR — THE BEAT (MXWar.Beat; the time model v4: "a battle every 10 seconds"). Pure, no DOM. Node: module.exports = MXWar.Beat;
   browser: window.MXWar.Beat (load race.js first; time.js dispatches to this file for a race whose G.tm.v is 4).
   The CEO (2026-10-19): "Every 10 seconds, there needs to be a card flip ... I don't want one card flip per lap. That's too slow." Every 10 s of race
   clock every rider still racing turns a card; his battle (a table of the riders right around him, or a chase of the rider just ahead) sets his pace for
   the next 10 s (the momentum); laps, lap times, gaps, lapped riders and the finish come out of the beats (BG_audit/sprint/mxact/ACTION-PLAN-v3.md,
   v3.1, sections 2-5). This file is the reference v3/beat.js + v3/adopt4.js (v3.1) written in the engine's ES5 style: the arithmetic and the order of
   operations are the reference's, line for line, so a Fire TV, a phone and a laptop give the same bits (Party sync); the class values are the tuned
   ones of the plan's section 9.2 (v3/out/tuned4-<class>.json). No random number, no hash, never touches G.rs; + - * / sqrt only (round / floor /
   min / max). State G.tm (v:4) is plain JSON: per rider the advance in every beat window (integer 1e-5 laps), the interior knots (turn 1, a crash
   hold, a crash-out stop, his finish line), the line times T (integer ms), the holds; the yellow sections.
   THE CLOCK GRID: beat b (b = 1, 2, ...) rides the clock window [(b-1)*D, b*D), D = 10000 ms; its cards turn 1 s before the window (the LOCK; beat 1 =
   the gate drop at 0). War calls beat(G) once per battle (race.js endBattle) and it writes window b.
   The CEO's addendum (2026-10-19 ~13:20): the gate-drop battle's riders holding the lowest card of the deck go down in the bunch (race.js marks them:
   a crash with pile = 1) and get back up: here a remount at the first-turn funnel (just before turn 1, by 9 s at the latest) with the lightest hold
   of a lost double war.
   API: init tables chases beat complete standings result tower progressAt timeAt stateAt walker leaderLine clockLimit winAt packet adopt4 knotsOf
        holdWindow yellowWindows lapStats you facts eventLine */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Beat) return;
function RC(){ return MX.Race||(typeof require==="function"?require("./race.js"):null); }
function TM(){ return MX.Time||(typeof require==="function"?require("./time.js"):null); }
var D=10000, U=100000;   /* beat ms of the LEGACY beat (a race built or saved before the fast hands: its G.tm.D is 10000, or absent); position unit = 1e-5 lap */
/* THE FAST HANDS (the CEO, 2026-12-20, after playing mxwar-v30: "I want card flips very fast. Very fast, not every 10 seconds."). A new beat race turns a hand every
   HAND_MS ms of race clock (G.tm.D; ONE named constant, the lead asked for about 1 to 1.5 s). The first window (the gate drop's hand: the start straight, the funnel,
   turn 1, the lowest-card pile-up) stays START_MS long, as it always was. The cards turn LOCK_MS before their window starts (the decision runs ahead of the race
   clock by that much plus the hand, so a slow screen's lock work never stops the bikes: Party TV under a x6 CPU throttle, race clock against the wall, 1.00 = on time:
   0.83 with a 2.5 s lead, 0.93 with 4 s; the clock eases down only when the room left is under 30% of the lead, track.js easeMs). PACE: the race's lap times are PACE x the researched real lap (the CEO:
   "the riders are going real slow, they should go at a natural speed, like on TV": the researched laps are real but the layouts' lengths make 36 km/h on a stadium
   and 53 km/h outdoors). A race made before this keeps every old rule: all of it hangs on tm.D / tm.w1 / tm.lk / tm.P.hv and the P values built in init(). */
/* brief 91: THE GATE START (the CEO, 2026-12-23: "all riders should be lined up equally on the gate, as soon as that gate drops the riders go quick! There should be no delay"; Menu row "Fast gate start", race.js o.fg,
   new races only: tm.fg = 1, tm.lc = the launch). Before, a rider's place in the start order was a slower ride from the gate to turn 1 on the lap simulation's gentle drive: the back of the field left at a walk, seconds
   after the front. Now EVERYBODY rides the same hard launch from the same instant (tm.lc, course.js launch(): the front rider's real ride to turn 1 on this start), and a rider further back in the start order
   loses his time to turn 1 (FG_DT ms a place) a little at a time on the way there (lcU: nothing at the drop, growing over the first seventh of the way, then evenly): nobody waits, nobody leaps, the speed only climbs until the
   brakes for turn 1, and two riders from the gate never cross. The rest of the start's stagger is carried through lap 1 as before (R.sg): the gaps at the line are the same. FG_K1: a race whose course is not known
   (no scripts): the old line from the gate, with a small stagger */
var FG_K1=0.15, FG_DT={ sx:110, smx:90, mx:80 }, LCX=0.15;   /* (a stadium's start is narrower: the pack needs a little more length) */
function lcU(T,R,t){ var x=t/R, c=1/(1-LCX/2), s=x<LCX?c*x*x/(2*LCX):c*(x-LCX/2); return t-(R-T)*s; }   /* a rider who reaches turn 1 at R ms (the front rider: T) is at time t where the front rider was at this time */
/* the launch of version 2 (lc.v = 2, a race made from now on: course.js launch nv; the gate team, 2026-12-27: "shoulder to shoulder to the first turn"): the time a rider loses to turn 1 comes in as (t / R)^p, little in the first
   seconds and most of it where the start narrows and brakes for turn 1, p = 0.55 R / (R - T) within 1 .. 2.2 (u stays monotone in t and in R: two riders from the gate never cross, and the last one still rides into turn 1 at about half
   the front rider's speed there, never at a crawl). Anaheim, 20 riders: the field 1.5 m deep after 1.5 s and 3 m after 2 s (it was 2.6 and 5 m) */
function lcU2(T,R,t){ var x=t/R, p=Math.max(1,Math.min(2.2,0.55*R/Math.max(1,R-T))); return t-(R-T)*Math.pow(x<0?0:x,p); }
function lcF(lc,R,f){ if(f<=0) return 0; if(f>=1) return 1; var m=lc.q.length-1, g=(lc.v===2?lcU2:lcU)(lc.T,R,f*R)/lc.T*m, i=Math.floor(g); return i<0?0:i>=m?1:(lc.q[i]+(lc.q[i+1]-lc.q[i])*(g-i))/10000; }
function sgAt(tm,x){ var y=(x/U-tm.t1)/Math.max(0.05,1-tm.t1); return SGF*(y<=0?SGA:y<SGB?SGA+(1-SGA)*y/SGB:1); }   /* the stagger of lap 1 comes in over the first quarter of the ride after turn 1 (mean 1 over the lap: the gaps at the line are the same): the pack leaves turn 1 at its own pace and strings out, nobody brakes where the start joins the lap; a rider's own slower pace comes in over the same stretch */
var SGA=0.2, SGB=0.25, SGF=1/(1-(1-SGA)*SGB/2);
function lcStep(t){ return t<1000?125:t<3000?200:300; }   /* ms between the knots of the launch */
var HAND_MS=1250, START_MS=10000, LOCK_MS=4000, PACE=0.85;   /* (HAND_MS 1250: a hand about every 1.25 s; LOCK_MS 4000: the cards turn 4 s before their window; PACE 0.85: laps 15% quicker than researched = the pace of mxwar-v31..v39, the reference the lap counts are kept to) */
/* THE SECOND LIFT (the CEO, 2026-12-21, "Riders are moving way too slow", the second time; brief 60): a stadium (Supercross, the SMX stadium nights) lap is PACE_SX x the researched lap, an outdoor lap PACE_MX x.
   Measured (BG_audit/games/mxwar/fix16): at 0.85 the stadium average was 35-50 km/h (peaks 55-71) and the outdoor 55-83 (the researched laps are real, the layouts are short: Anaheim 658 m, not 0.9-1.2 km).
   THE RACE KEEPS ITS LENGTH IN REAL MINUTES: a timed race ("20 min + 1 lap") runs the same minutes and so more laps by itself; a race of a lap COUNT gets PACE / its pace x the laps (tm.L and o.len; 20 laps at
   0.85 -> 24 at 0.72, the same 16 minutes). A race made before (no tm.pace in its state, or tm.p0 / tm.pace saved by v39 = 0.85) keeps its own numbers: all of it is read from G.tm. info.pace (tests) sets one pace for
   every class; info.keepLen (a lap count the player or a test chose) is never scaled. */
var PACE_SX=0.72, PACE_MX=0.80;
function paceOf(ser,rl){ return rl?1:ser==="mx"?PACE_MX:PACE_SX; }   /* (audit: rl = a race made with real lap times, tm.rl: the researched lap is the lap) */
function dOf(tm){ return tm&&tm.D>0?tm.D:D; }                      /* a hand's window (ms) */
function w1Of(tm){ return tm&&tm.w1>0?tm.w1:dOf(tm); }             /* the first window (the gate's hand) */
function lkOf(tm){ return tm&&tm.lk>0?tm.lk:1000; }               /* ms before its window that a hand's cards turn */
function fastOf(tm){ return dOf(tm)<5000; }                         /* a race of fast hands (the cards turn by themselves: no Flip, no shot clock) */
function handWord(tm){ var s=dOf(tm)/1000; return s>=2?"every "+Math.round(s)+" seconds":"every "+String(+s.toFixed(2))+" seconds"; }   /* ("every 1.25 seconds") */
function winLen(tm,b){ return b===(tm.k0|0)+1?w1Of(tm):dOf(tm); } /* the length of beat b's window */
/* a stable 0..1 from the race's own numbers (never Math.random, never G.rs: the TV, the phones and a replay agree) */
function hu(a,b,c,d){ var h=2166136261>>>0, v=[a|0,b|0,c|0,d|0], i; for(i=0;i<4;i++){ h^=v[i]&255; h=Math.imul(h,16777619)>>>0; h^=(v[i]>>>8)&255; h=Math.imul(h,16777619)>>>0; h^=(v[i]>>>16)&255; h=Math.imul(h,16777619)>>>0; h^=(v[i]>>>24)&255; h=Math.imul(h,16777619)>>>0; } h^=h>>>15; h=Math.imul(h,0x2c1b3c6d)>>>0; h^=h>>>12; return (h>>>0)/4294967296; }

var BASE={
  W1:0.40, WW:0.30, WL:0.35, LB:0.40,             /* z of a battle: table won (pot) / per war level won / war lost / a lost table battle (shared by the losers) */
  YP:0.30, YW:0.50, YL:0.30, YB:0.30,             /* the same results as they enter the form */
  N0:6,                                           /* form prior in LAPS (x beats per lap) */
  KQ:0.06, KS:0.05, SCAP:2.5,
  FIRE:0.30, FIREL:3,                             /* after a remount: FIRE z for FIREL laps' worth of beats, fading */
  ZL:-1.6, ZH:2.6,
  ZETA:0.05, YLF:0.02, YLAPS:1.0,                 /* yellow section half width (lap), time everyone loses crossing it (x p), how long it flies (typical laps) */
  CS:0.045, CR:0.30, CRS:0.35, CSS:0.55,
  CG0:0.55, CG1:1.10,
  P1:0.50, T1:0.12,
  K1:0.50,                                        /* fix19: the share of the field's start stagger (S1) that is already at turn 1; the rest is carried through lap 1 (R.sg, rho1): the pack bunches into turn 1 and stretches along the first lap, the lap-1 line times are the same */
  BL:0.006,
  PT:0.30,                                        /* seconds gained on the rider ahead in one beat that free a pass without winning the card duel */
  PC:3, PCL:1,                                    /* the card duel: he passes the one ahead at his table if he won the table or his card is PC ranks higher (+PCL in the top 3) */
  REACH:1.0,                                      /* seconds: riders within REACH of each other on the tower fight one table */
  CRD:1500,                                       /* ms into the window per war level: the loser of a double / triple war goes down then (the board shows the war first) */
  LLL:1,                                          /* the last LLL laps count the card more (LLW) */
  WC:0.20, YC:0.15,                               /* THE CHASE: a rider with nobody within REACH plays his card against the rider directly ahead of him (z +-WC, form +-YC; a tie: even) */
  TMAX:4,                                         /* at most 4 riders at a table (a longer chain within REACH is cut at its widest gaps) */
  RKD:0.10, RKF:2, RKM:1,                         /* RANK BY CARDS (o.rank "cards"): the most a rider may gain / lose on the track in one beat to reach his card place (laps), x RKF in the last
                                                     lap and after the flag; RKM 1: nobody ends a beat ahead of a rider the cards put in front of him (see rankPlace) */
  PVU:0.15, PVN:0.06, PVS:0.02, PNEAR:1.5,      /* ONE TRUTH (o.rank "pace"): the finish caps (in place of RKV / RKW / RKT: a rider's speed stays within a few per cent of his own pace to the line) and the reach (s) inside which a rider may not ride past a rider the cards put in front of him */
  RKU:0.06, RKN:0.02, RKS:0.012, SLC:0.06, RKH:2, RKV:3, RKW:0.4, RKT:0.8, RPT:7000        /* GRADUAL PASSES (the CEO, 2026-12-20: "it should be constant ... there needs to be a gradual pass"; fast hands only, P.sm 1): the most a rider's speed may be above / below
                                                     his own free pace to reach his card place, as a share of his advance in the hand, and the most that share may change from one hand to the next (see rankPlace) */
};
/* per class: the plan's section 9.2 (v3/out/tuned4-<class>.json over the reference's starting values; tune4.js on the tuning seeds) */
var CLS={
  sxMain:{ WS:0.93, F1:0.32976, s:0.069, a:0.041, kap:1.489, rmax:1.251, Z0:0.45, A:0.32, Rl:0.912, G:2.5600000000000005, HS:0.0512, LLW:1, S1:0.0075, C:0.29, CB:0.12, GC:2.01, GAP:0.24880000000000002, CS:0.04256, CR:0.216, P1:0.506, WC:0.2, YC:0.15, REACH:1.3, PT:0.6, W1:0.3, LB:0.15, PC:3.5999999999999996, PCL:3.5999999999999996, BL:0.006, YLF:0.02 },
  sxHeat:{ WS:1.05, F1:0.31967999999999996, s:0.126, a:0.082, kap:0.4752, rmax:1.12, Z0:0.536, A:0.48, Rl:0.908, G:4.41, HS:0.098496, LLW:1.3932, S1:0.008, C:0.3456, CB:0.08, GC:1.5296000000000003, GAP:0.42839999999999995, CS:0.0472032, CR:0.289872, P1:0.554, WC:0.2, YC:0.14850000000000002, REACH:1.3, PT:0.864, W1:0.36, LB:0.096, PC:3, PCL:3, BL:0.004608, YLF:0.02 },
  sxLcq:{ WS:0.98, F1:0.3168, s:0.095, a:0.051, kap:0.4704, rmax:1.12, Z0:0.54, A:0.336, Rl:0.9215, G:3.04, HS:0.04012800000000001, LLW:1.1550000000000002, S1:0.0078, C:0.35519999999999996, CB:0.054, GC:1.87, GAP:0.2724, CS:0.03075264, CR:0.5984999999999999, P1:0.5, WC:0.2, YC:0.14850000000000002, REACH:1.3, PT:0.9072, W1:0.3, LB:0.189, PC:3, PCL:3, BL:0.003900441600000001, YLF:0.02 },
  smxMoto:{ WS:0.8, F1:0.11359999999999999, s:0.059, a:0.049, kap:1.156, rmax:1.12, Z0:0.588, A:0.32000000000000006, Rl:0.97, G:6.48, HS:0.08063999999999999, LLW:2, S1:0.0065, C:0.29491199999999995, CB:0.03648, GC:1.536, GAP:0.44000000000000006, CS:0.029160000000000005, CR:0.23232000000000005, P1:0.468, WC:0.2, YC:0.15, REACH:1, PT:0.8, W1:0.3, LB:0.25, PC:3, PCL:3.5999999999999996, BL:0.004320000000000001, YLF:0.018000000000000002 },
  mxMoto:{ WS:0.48, F1:0.096, s:0.112, a:0.048, kap:0.905, rmax:1.344, Z0:0.392, A:0.17600000000000002, Rl:0.93, G:7.6000000000000005, HS:0.2, LLW:1.2, S1:0.006, C:0.3312, CB:0.02, GC:4.572, GAP:0.96, CS:0.062208, CR:0.288, P1:0.517, WC:0.24, YC:0.15, REACH:0.7200000000000001, PT:0.96, W1:0.2, LB:0.25, PC:2.88, PCL:3.5999999999999996, BL:0.0045, YLF:0.012 }
};
/* FEW FALLS, AND EVERY FALL COSTS (brief 110; the CEO, 2026-12-24: "Way too many crashes. None of it makes sense. Larry Ward got first place, but he crashed. Greg Albertine didn't crash. Doug Henry
   didn't crash. How?"). Measured before (BG_audit/games/mxwar/fix51/falls51.js): 28 falls in an outdoor moto of 40 riders, 8-12 in a stadium main, half of them cost nothing by the flag (the fallen rider rode
   up to 10% quicker than he can until he was back on his card place), the whole field of 40 within a minute and a half and nobody lapped. A race made from now on (tm.P.few = 1):
   (1) HOW MANY: the falls are planned when the race is built (tm.fp, from the race's own seed): rate = falls per rider and minute (a heat about 1, a stadium main 2 to 3, a moto of 40 about 4 or 5), a share
       of them ends his race; a bunch goes down in the first turn only in some races (pile, two to four riders).
   (2) WHO: riders in the pack and at the back more than the ones in front, a weaker rider more than a star, hardly ever the same man twice (race.js fewWeight).
   (3) WHAT IT COSTS: down for quick / normal / hard seconds (FH), shaken for a lap or so, a little slower for the rest of the race, and he is never pulled back to a place: he gets back only what his own pace gives him.
   (4) THE FIELD STRINGS OUT as a real one does: a rider's pace goes with his place in the race's hidden order (SPR: share of a lap slower than the first man, by place 0..1), about three quarters of the real gaps
       (2025 Ironman and Pala 450 moto 1: 10th at 1:30, 18th to 21st a lap down; Detroit and Seattle mains: 8th at 45 s, 10th a lap down).
   A race saved before has no P.few and rides exactly as it did; G.o.falls "old" (tests) builds one like that. */
var FEW={
  QF:{sx:0.9,smx:0.65,mx:0.6}, DFQ:{sx:0.8,smx:0.55,mx:0.5}, WRQ:1.15,   /* fix49, a round with qualifying (by series): QF the share of a rider's luck of the day that is his form of the round (quali.js form), the same in every race of it; DFQ = DFW there; WRQ the real strength counts this much more there, so the best three of the real year win as often as without it. Tuned with fix49\meas49.js so that the fastest qualifier wins about 3 finals in 10 and is on the podium in about 6: a stadium Main needs a strong day for that, two motos of 40 riders average the luck out by themselves */
  /* audit (a race with real lap times, tm.rl; measured over 24 seasons, 450 races, BG notes): the best riders of the real year won too few races (the top three of the standings took half of the rounds, a real season gives them about three in four,
     the champion a third): the day's form follows his real strength more (DFR, WRQ), and a leader who is clear eases later (CS, the share of a lap), so a winner is not always within a second */
  RL:{ DFR:{ light:0.4, real:0.78, strong:0.92 }, WRQ:1.3, P:{ sxMain:{ CS:0.09 }, sxHeat:{ CS:0.09 }, sxLcq:{}, smxMoto:{ CS:0.09 }, mxMoto:{ CS:0.14 } } },
  rate:{ sxMain:0.0062, sxHeat:0.0062, sxLcq:0.0095, smxMoto:0.0060, mxMoto:0.0031 },
  out:{ sxMain:0.20, sxHeat:0.10, sxLcq:0.12, smxMoto:0.20, mxMoto:0.24 },
  pile:{ sxMain:0.10, sxHeat:0.07, sxLcq:0.12, smxMoto:0.10, mxMoto:0.15 },
  hold:{ sx:[7.5,10.5,17,27], mx:[10,16,27,45] },          /* s down: the quickest get-up, the end of the quick ones, of the normal ones, of the hard ones */
  shQ:0.55, shN:0.88,                                       /* 55% quick, 33% normal, 12% hard */
  /* brief 98, EVERY FALL HAS A REASON (causes.js; a race made with its course's places, tm.hz): why = how often each reason of a rider's own is wanted where the course has it (contact comes from the falls in a fight: two riders really
     side by side); vk = how much more or less often in a quick fall / in the hardest one; WT = hands the wanted reason waits for its place before any other will do; CT = the share of the falls in a fight that are a touch (the rest: he asked too much of himself); NA / NB = how far ahead / behind the other rider may be (ms) for the two to
     touch; TWO = how often he goes down too; ARM = hands ahead a fall is armed */
  why:{ over:0.16, short:0.13, nose:0.09, crook:0.07, whoops:0.19, swap:0.19, rut:0.21, hot:0.22 }, vk:{ over:[0.6,1.7], short:[0.7,1.5], nose:[1.1,1.0], crook:[0.5,1.8], whoops:[1.1,0.9], swap:[0.9,1.3], rut:[1.35,0.5], hot:[1.25,0.6] }, WT:8, ARM:2, CT:0.6, NA:300, NB:430, TWO:0.3,
  L1:0.18, solo:0.6, two:0.16, CW:20,                       /* a share of the falls comes on lap 1; a rider alone / in a fight with the ones around him; now and then his rival goes down too; hands a fight's fall waits for its fight */
  HRT:0.012, SHK:0.02, SPL:0.7, DFW:0.5, DFR:{ light:0.3, real:0.55, strong:0.8 }, CBK:0.5, GV:[0.45,1.0], HLD:0.03, ATK:0.035, ATS:0.012, ATN:30, ATC:8, QA:[0.010,5,0.001,0.6], ZSM:0.15, /* after a fall: slower for good / shaken, fading over 1.5 laps; laps his place takes to show in his pace; DFW: how much of it is the form of the day (fixed at the gate: his rating DFR and his luck) and not the hands; the tow of the rider ahead halved; the gap a follower keeps, GV x GAP: every rider his own, changing every two laps (it was the same 1.1 s for a queue of twenty); a follower eases by HLD at most, an attack rides ATK over his own pace (ATS a hand more or less), ATN hands at most, ATC hands apart; QA: the chance a hand that he goes for it (at equal pace, more per share he is quicker, least, most); ZSM: his hand shows in his pace over some seconds (a surge), not as a jolt every 1.25 s */
  spr:{ mxMoto:[[0,0],[0.1,0.012],[0.23,0.030],[0.49,0.052],[0.74,0.074],[1,0.108]], sxMain:[[0,0],[0.19,0.012],[0.43,0.027],[0.67,0.047],[1,0.075]], smxMoto:[[0,0],[0.19,0.012],[0.43,0.027],[0.67,0.047],[1,0.075]],
    sxHeat:[[0,0],[0.21,0.018],[0.47,0.038],[1,0.085]], sxLcq:[[0,0],[0.19,0.014],[0.43,0.030],[1,0.072]] }
};
/* e^-m with * and - only (every device the same bits), and a count drawn from it */
function eNeg(m){ var x=1-m/4096, i; for(i=0;i<12;i++) x*=x; return x; }
function pois(m,u){ var p=eNeg(m), s=p, k=0; while(u>s&&k<60){ k++; p*=m/k; s+=p; } return k; }
function lin(T,u){ if(u<=T[0][0]) return T[0][1]; for(var i=1;i<T.length;i++) if(u<=T[i][0]) return T[i-1][1]+(T[i][1]-T[i-1][1])*(u-T[i-1][0])/(T[i][0]-T[i-1][0]); return T[T.length-1][1]; }
function fewInit(G,cls,ser,form){
  var tm=G.tm, P=tm.P, F=FEW, H=F.hold[ser==="mx"?"mx":"sx"], base=P.C*tm.p*Math.sqrt(tm.E), n=G.n, hand=dOf(tm)/1000, w1=w1Of(tm)/1000, i;
  P.few=1; P.FH=H.slice(); P.CG0=H[0]/base; P.CG1=(H[3]-H[0])/base;   /* (r3d-crash.js sevFromHold reads how hard a fall was back from these two: the picture stays the model's) */
  P.HRT=F.HRT; P.SHK=F.SHK; P.SPL=F.SPL; P.SPR=F.spr[cls].map(function(q){ return q.slice(); }); P.DFW=F.DFW; P.CB*=F.CBK; P.GV=F.GV.slice(); ["HLD","ATK","ATS","ATN","ATC","ZSM"].forEach(function(k){ P[k]=F[k]; }); P.QA=F.QA.slice();
  var wr=G.o.real?((tm.rl?F.RL.DFR:F.DFR)[G.o.real]||0):0, sc=[], q0=G.r.map(function(p,s){ return s; }).sort(function(a,b2){ return ((G.r[b2].rt||0)-(G.r[a].rt||0))||(a-b2); });   /* the form of the day: wr x the place of his rating at this gate + (1 - wr) x his luck, ranked 0 (the best man today) .. 1 */
  var sq=ser==="mx"||ser==="smx"?ser:"sx", QF=form&&form.length===n?F.QF[sq]:0, lk=[]; for(i=0;i<n;i++) lk[i]=hu(G.cs,i,7,316);
  if(QF){ /* fix49, a round with qualifying: QF of a rider's luck of the day is the form his qualifying time showed, the rest is this race's own; ranked over the gate again, so the luck is spread as it is without
     qualifying and the real strength weighs what it always did; and the day counts for more than the hands (DFQ): who is quick today is quick in the race */
    P.DFW=F.DFQ[sq]; wr=Math.min(0.95,wr*(tm.rl?F.RL.WRQ:F.WRQ)); for(i=0;i<n;i++) lk[i]=QF*form[i]+(1-QF)*lk[i];
    G.r.map(function(p,s){ return s; }).sort(function(a,b2){ return (lk[a]-lk[b2])||(a-b2); }).map(function(s,k){ return [s,k/Math.max(1,n-1)]; }).forEach(function(x){ lk[x[0]]=x[1]; }); }
  q0.forEach(function(s,k){ sc[s]=wr*k/Math.max(1,n-1)+(1-wr)*lk[s]; }); q0.slice().sort(function(a,b2){ return (sc[a]-sc[b2])||(a-b2); }).forEach(function(s,k){ tm.r[s].df=r5(k/Math.max(1,n-1)); });
  var secs=tm.fmt?tm.fmt.min*60+(tm.fmt.plus+0.6)*tm.p:tm.L*tm.p, hands=Math.max(8,Math.floor((secs-w1)/hand)), l1=Math.max(2,Math.min(hands-4,Math.ceil((tm.fl-w1)/hand)));
  var mean=F.rate[cls]*n*secs/60, N=Math.min(pois(mean,hu(G.cs,1,0,301)),Math.ceil(mean*2.2)+1);
  tm.fp=[];
  for(i=0;i<N;i++){ var u=hu(G.cs,i,1,302), b=u<F.L1?3+Math.floor(u/F.L1*l1):3+l1+Math.floor((u-F.L1)/(1-F.L1)*(hands-l1-3));
    tm.fp.push([b,hu(G.cs,i,2,303)<F.out[cls]?1:0,r3(hu(G.cs,i,3,304)),hu(G.cs,i,4,305)<F.solo?1:0,0]); }   /* [the hand from which it is due, 1 = out of the race, how hard 0..1, 1 = a rider's own mistake, the hand it happened (0 = not yet)] */
  tm.fp.sort(function(a,c){ return a[0]-c[0]; });
  tm.pu=n>=8&&hu(G.cs,2,0,306)<F.pile[cls]?2+Math.floor(3*hu(G.cs,3,0,307)):0;   /* (the riders who go down in the first turn's bunch: none in most races) */
}
/* brief 98: THE FIRST-TURN BUNCH OUTDOORS. Forty riders leave the gate strung out: when it went down (9 s after the drop) its riders, the last ones, were 3 m from the gate, alone, metres apart. In a race with reasons these falls (as many, as hard) wait for
   two riders who really are side by side in the first corners (e[6] = 1: contact, and both go down). The stadiums, where the field gets to the first turn together, keep the bunch */
function firstTurns(G){ var tm=G.tm, m=tm.pu|0; if(!m) return; tm.pu=0; for(var i=0;i<m;i++) tm.fp.push([3,0,r3(0.9*hu(G.cs,i,11,304)),0,0,"",1]); tm.fp.sort(function(a,c){ return a[0]-c[0]; }); }
function fallDue(G,b){ var fp=G.tm&&G.tm.fp; if(fp) for(var i=0;i<fp.length&&fp[i][0]<=b;i++) if(!fp[i][4]) return fp[i]; return null; }
function holdFew(P,v){ var H=P.FH, a=FEW.shQ, c=FEW.shN; return v<a?H[0]+(H[1]-H[0])*v/a:v<c?H[1]+(H[2]-H[1])*(v-a)/(c-a):H[2]+(H[3]-H[2])*(v-c)/(1-c); }
function assign(t){ for(var i=1;i<arguments.length;i++){ var s=arguments[i]; if(s) for(var k in s) if(Object.prototype.hasOwnProperty.call(s,k)) t[k]=s[k]; } return t; }
function classOf(series,kind){
  if(series==="mx") return "mxMoto";
  if(series==="smx") return kind==="lcq"?"sxLcq":kind==="heat"||kind==="semi"||kind==="qual"?"sxHeat":"smxMoto";
  return kind==="heat"||kind==="semi"||kind==="qual"?"sxHeat":kind==="lcq"?"sxLcq":"sxMain";
}
function era(series,year){ year=year|0||2026; if(series==="mx") return year>=2021?0.95:year>=2010?1.10:year>=2003?1.40:1.10; return year>=2017?1.0:year>=2010?1.15:year>=2003?1.45:year>=1990?1.10:1.30; }
function ratio(P,u){ if(u>=0){ var r=1+P.s*u*(1+P.kap*u*0.5); return r>P.rmax?P.rmax:r; } var v=P.s*u; return 1+v/(1-v/P.a); }
function cval(G,c){ if(c==null) return 8; var v=RC().val(G,c); return v>=100?15:v; }
function xOf(G,c){ if(c==null) return 0; var v=cval(G,c); return v>=15?1.25:(v-8)/6; }
function handQ(G,s){ var pk=G.r[s].pk; if(!pk.length) return 0; var sum=0; for(var i=0;i<pk.length;i++) sum+=cval(G,pk[i]); var q=(sum/pk.length-8)/(3.74/Math.sqrt(pk.length)); return Math.round((q>2.5?2.5:q<-2.5?-2.5:q)*1000)/1000; }
function r3(x){ return Math.round(x*1000)/1000; }
function r1(x){ return Math.round(x*10)/10; }
function r2(x){ return Math.round(x*100)/100; }
function r5(x){ return Math.round(x*1e5)/1e5; }
function lastUp(L0,s){ var w=L0.w&&L0.w[s]; if(w) for(var i=w.length-1;i>=0;i--) if(w[i][1]!=null) return w[i][1]; return L0.c?L0.c[s]:null; }
function maxOf(a){ var m=-Infinity; for(var i=0;i<a.length;i++) if(a[i]>m) m=a[i]; return m; }

/* cards per rider for a beat race (plan section 4): 52 in every beat race, whatever the House "Cards per rider" row says */
function cardsFor(){ return 52; }
/* the race's format: "M min + K laps" = a timed race (the clock runs M minutes, then the leader's next crossing starts the last K laps; Half length:
   M x 0.5); "N laps" (or no rule) = N laps. info.fmt = {min, plus} (season.js: the race's own researched rule, else the era's) or info.u = the rule string
   (the research's "20 min + 1 lap"; the reference's input); info.fmt === "laps" = a lap count */
function fmtOf(info){
  if(info.fmt==="laps") return null;
  if(info.fmt&&typeof info.fmt==="object"){ var mn=+info.fmt.min, pl=info.fmt.plus|0; return mn>0?{ min:mn, plus:pl }:null; }
  var mm=/^(\d+(?:\.\d+)?)\s*min\s*\+\s*(\d+)\s*lap/i.exec(String(info.u||""));
  return mm?{ min:+mm[1]*(info.half?0.5:1), plus:+mm[2] }:null;
}

function init(G,info){
  var ser=info.series==="mx"||info.series==="smx"?info.series:"sx", kind=info.kind||"main", cls=classOf(ser,kind);
  var E=era(ser,info.year), P=assign({},BASE,CLS[cls]);
  if(info.rl&&info.pace===1) assign(P,FEW.RL.P[cls]);   /* (audit: the race of real lap times) */
  P.s*=E; P.a*=Math.sqrt(E);
  var p=+info.p||55;
  if(+info.b>0&&info.b<p) P.a=Math.max(0.03,Math.min(0.09,(1-info.b/p)*1.12));
  var fl=+info.fl>0?+info.fl:p, bb=+info.b>0?+info.b:0;
  var hand=+info.hand>0?+info.hand:HAND_MS, fast=hand<D, pace=fast?(+info.pace>0?+info.pace:paceOf(ser,info.rl)):1;
  var p0=p;
  if(fast){   /* the fast hands: every per-hand constant that was a share of a 10 s beat becomes the same share of this hand (a rate per second stays the same) */
    var kD=hand/D;
    P.RKD=P.RKD*kD;                                   /* the most a rider gains / loses on the track in one hand to reach his card place (lap): the same speed limit per second */
    P.sm=1;                                           /* smooth riding (v36): gradual passes (RKU / RKN / RKS in rankPlace); a race made before has no P.sm and keeps the old rank rules */
    P.CRD=Math.round(0.2*hand);                       /* a lost war's fall comes after its show (about a fifth of a hand per war level, never past the hand) */
    P.hv=1;                                           /* every fall its own length and its own get-up (holdFast) */
    P.crq=Math.min(1,kD);                             /* the share of lost double / triple wars that end in a fall: a hand is a tenth of the old beat, so a lost war falls about one time in eight (the old falls per race) */
    P.BN=Math.max(1,Math.round(D/hand));              /* hands per old beat (the battle counts of the stories) */
    P.gapMin=1500;                                    /* two riders are never back on their bikes within this (ms) */
    if(G.o&&G.o.rank==="pace"){ P.RKU=0.10; P.RKH=3; }   /* ONE TRUTH (brief 70): the cards steer by pace alone, a little stronger (up to 10% over his own pace to reach his place, the last 3 laps a little more): fix22 tune22.js, the card leader wins about 4 races in 5 */
    p=p*pace; fl=fl*pace; if(bb>0) bb=bb*pace;
  }
  var fmt=fmtOf(info), L0=Math.max(1,G.o.len|0||info.L|0);
  if(fast&&!info.keepLen&&pace<PACE){ L0=Math.max(2,Math.round(L0*PACE/pace)); G.o.len=L0; }   /* the lap count follows the quicker laps: the race stays as long in minutes (see PACE_SX); a timed race's count is its estimate only (the clock decides) */
  /* fix19 (the CEO, 2026-12-22: the first lap at real pace on every layout): info.t1 is the share of lap 1 that is the run from the gate to turn 1 as the COURSE has it (Season.firstLap, from
     Layouts.startInfo: the gate-to-turn-1 road over the lap's road), and info.fl the researched first lap moved to the pace of lap 2 on that road; a race saved before has neither and keeps P.T1. All of it
     comes from the passed info (a pure function of the season and the round), so the TV, the phones and a replay build the same tm.
     (number 5: the limit is 0.62, it was 0.45. On a real track whose first time over the line is lap 1 the run to turn 1 is half of that short lap: Seattle 2026 0.47, Columbus 0.49 to 0.52. They were refused and got P.T1, 0.12:
     the field was at turn 1, 123 m away, after 3 s. Season.firstLap never gives more than 0.612: startInfo caps the run at 0.6 of the lap's road time) */
  G.tm={ v:4, D:hand, ser:ser, yr:info.year|0, kind:kind, cls:cls, E:r3(E), L:L0, Lr:L0, fmt:fmt, Lf:null, p:p, fl:fl, b:bb, t1:(+info.t1>0.015&&+info.t1<0.62?+info.t1:P.T1), P:P,
    k:0, flag:null, done:false, win:-1, hs:-1, lead:-1, best:null, bt:{}, lapped:{}, start:null, yz:[], ev:[], white:null, two:null,
    r:G.r.map(function(p2,s){ return { x:[0], ik:[], T:[], f:0, n:0, q:handQ(G,s), h:p2.pk.length, fire:0, cr:0, held:0, hold:[], fin:null, dnf:null, pend:null, xs:0, t1:0, g:[] }; }) };
  if(fast){ G.tm.w1=START_MS; G.tm.lk=LOCK_MS; G.tm.p0=p0; G.tm.pace=pace; if(info.rl&&pace===1) G.tm.rl=1; if(ser==="mx") G.tm.fq=1; }   /* (fq, brief 75: the race's own flag for the turn-1 funnel that ends at the rider's lap pace and the first window's spacing hold; a race saved before has none and rides as it did. Outdoor nationals only: the stadium's funnel steps were small (after / before turn 1 at most 1.26, smoothed by the view) and the curve there queued the back rows into the narrowing start lanes (the view's setbacks hit their limit, 46 jolts over 25 m/s^2 on the Anaheim start in the lab)) */
  if(fast&&paceOn(G)&&G.o.falls!=="old"){ fewInit(G,cls,ser,info.form); if(info.hz&&info.hz.length&&G.o.falls!=="plain"){ G.tm.hz=info.hz; if(info.wr) G.tm.wr=info.wr.slice(); if(ser==="mx") firstTurns(G); } }   /* (brief 98: the places of this round's course where a rider can go down, and how worn it is (the share of the round's program at this race's start and end); a race without them (saved before, no course scripts, tests "plain") falls as it did) */   /* (brief 110; info.form: fix49, the riders' form of the round by seat) */
  if(G.tm.P.few&&info.ro&&MX.Rough) MX.Rough.init(G,info.ro);   /* (number 10: rough stuff: the mark tm.ro and the planned take-out, rough.js; a race made without it, or saved before, has no key and rides as it did) */
  if(G.tm.P.few&&info.dmg) G.tm.dmg=1;   /* (number 9: bike damage: a fall may break the bike, the hold is longer by what it costs, and the picture shows exactly that: a race made without it, or saved before, has no key and rides as it did) */
  if(G.tm.P.few&&info.pv&&MX.Pile) G.tm.pv=1;   /* (2026-12-27: a fall costs the men behind it time, pileup.js; a race made without it, or saved before, has no key and rides as it did) */
  if(G.tm.P.few&&info.rv) G.tm.rv=info.rv;   /* (brief 95 B: the rivals on this gate, [[seat, seat, heat 0..1] ...]; a race made without the rivalries, or saved before, has no key and rides as it did) */
  if(G.tm.P.few&&info.rc&&MX.Craft&&G.o.craft!=="off") MX.Craft.init(G,info.rc);   /* (number 39: racecraft and the form of the day, racecraft.js: tm.rc; a race made without it, or saved before, has no key and rides as it did) */
  if(fast&&G.o&&G.o.fg==="on"){ G.tm.fg=1; var lc=info.lc; if(lc&&lc.T>1000&&lc.q&&lc.q.length>4){ G.tm.lc={ T:lc.T, q:lc.q.slice() }; if(lc.v===2) G.tm.lc.v=2; } else P.K1=FG_K1; }   /* (brief 91: THE GATE START, above; a race saved before has no tm.fg and rides as it did) */
  return G.tm;
}

/* ---------------- positions: a rider's knots = the beat lines (b*D, sum of x[0..b]) merged with his interior knots ----------------
   The knot cache lives on the rider record as a NON-enumerable property (never in a save, no WeakMap on an old Fire TV browser); finishAt drops it
   (it edits the knots with their counts unchanged) */
function setCache(R,c){ try{ Object.defineProperty(R,"__kc",{ value:c, writable:true, configurable:true, enumerable:false }); }catch(e){} return c; }
function knotsOf(R,tm){
  var c=R.__kc;
  if(c&&c.n===R.x.length&&c.ni===R.ik.length) return c;
  var t=[], x=[], g0=R.g0|0, acc=0, j=0, b, dd=dOf(tm), w1=w1Of(tm);
  for(b=0;b<R.x.length;b++){
    var tb=b===0?g0:g0+w1+(b-1)*dd; acc+=R.x[b];
    while(j<R.ik.length&&R.ik[j][0]<tb){ t.push(R.ik[j][0]); x.push(R.ik[j][1]); j++; }
    t.push(tb); x.push(acc);
  }
  while(j<R.ik.length){ t.push(R.ik[j][0]); x.push(R.ik[j][1]); j++; }
  if(t[0]>0){ t.unshift(0); x.unshift(0); }   /* (a race carried over from the per-lap model: its knots start at the gate) */
  return setCache(R,{ n:R.x.length, ni:R.ik.length, t:t, x:x, X:acc });
}
function xAbs(R,tm){ return knotsOf(R,tm).X; }   /* position (units) at the last beat line written */
/* progress (laps) of rider s at clock t (ms): monotone; a crashed-out rider stays where he fell; out of cards: at the line he pulled off */
function progressAt(G,s,t){
  var R=G.tm.r[s];
  if(t<=0) return 0;
  if(R.dnf&&t>=R.dnf.t) return R.dnf.x/U;
  var K=knotsOf(R,G.tm), kt=K.t, kx=K.x, m=kt.length;
  if(t>=kt[m-1]) return kx[m-1]/U;
  var lo=0, hi=m-1; while(hi-lo>1){ var mid=(lo+hi)>>1; if(kt[mid]<=t) lo=mid; else hi=mid; }
  var t0=kt[lo], t1=kt[hi]; if(t1<=t0) return kx[hi]/U;
  return (kx[lo]+(kx[hi]-kx[lo])*(t-t0)/(t1-t0))/U;
}
/* the clock time (ms) rider s reached progress pr (laps); null when he has not (in what is decided) */
function timeAt(G,s,pr){
  var R=G.tm.r[s], K=knotsOf(R,G.tm), kt=K.t, kx=K.x, m=kt.length, X=pr*U;
  if(pr<=0) return 0;
  if(X>kx[m-1]+1e-6) return null;
  if(kx[0]>=X) return kt[0];
  var lo=0, hi=m-1; while(hi-lo>1){ var mid=(lo+hi)>>1; if(kx[mid]<X) lo=mid; else hi=mid; }
  var x0=kx[lo], x1=kx[hi]; if(x1<=x0) return kt[hi];
  return kt[lo]+(kt[hi]-kt[lo])*(X-x0)/(x1-x0);
}
/* brief 98: the place a rider is at t (units, laps x U) and his speed over the last 0.6 s (units / ms): what a fall's place is chosen by */
function xAt(G,s,t){ return progressAt(G,s,t)*U; }
function holdAt(R,t){ for(var i=R.hold.length-1;i>=0;i--){ var h=R.hold[i]; if(t>=h[0]&&t<h[1]) return h; } return null; }
function stateAt(G,s,t){   /* run | down | out | pits | fin */
  var R=G.tm.r[s];
  if(R.dnf&&t>=R.dnf.t) return R.dnf.why==="crash"?"out":"pits";
  if(R.fin&&t>=R.fin.t) return "fin";
  return holdAt(R,t)?"down":"run";
}
/* the tower's interval: how long ago the rider ahead (a) was where f is now (ms); Infinity a lap or more apart */
function intervalAt(G,a,f,t){
  var pa=progressAt(G,a,t), pf=progressAt(G,f,t); if(pa-pf>=1||pa<pf) return Infinity;
  var ta=timeAt(G,a,pf); return ta==null?Infinity:t-ta;
}
function finT(R,t){ return R.fin&&t>=R.fin.t?R.fin.t:Infinity; }   /* a finished rider's line time (riders in at the same lap: the earlier first) */
/* ---------------- RANK BY CARDS (the CEO, 2026-12-20: "it's the highest card wins"; a race built with o.rank === "cards"; absent = the old way) ----------------
   The order of the race is the order of the stacks: riders still racing by cards held (more = ahead; equal: the higher card in the last hand, then in the hand
   before, then the gate); riders who are OUT (crashed out, out of cards) behind every racer, the one who went out LAST ahead of the earlier ones (the same
   hand: more cards held going into it, then the gate). Every rider has his own place. */
function rankOn(G){ return !!(G&&G.o&&G.o.rank==="cards"); }
/* ONE TRUTH (brief 70, the CEO 2026-12-22: "The announcers should be announcing what's actually happened on the track ... The seconds need to be accurate to what's happening
   on the track"): a race made from now on has o.rank "pace". THE TRACK IS THE TRUTH: the tower, the standings, the result, the winner and every readout are the order and the seconds
   of the bikes (the old way's code: rankOn() is false). THE CARDS STILL DECIDE THE RACE, through pace only: the stacks set a target order the bikes ride toward (rankPlace, a few per
   cent of speed), so the rider with the most cards usually gets to the front, but nobody is ever put ahead on the tower, nobody slows for a rider who is far behind, and a rider who
   went down gets back only by riding faster. A race saved with "cards" keeps its own rule (rankOn) and shows what it showed. */
function paceOn(G){ return !!(G&&G.o&&G.o.rank==="pace"); }
function steerOn(G){ return rankOn(G)||paceOn(G); }
function cmpRank(G,a,b){
  var A=G.r[a], B=G.r[b], d;
  if(!!A.out!==!!B.out) return A.out?1:-1;
  if(!A.out){
    d=B.pk.length-A.pk.length; if(d) return d;
    d=(B.lc|0)-(A.lc|0); if(d) return d;
    d=(B.lc2|0)-(A.lc2|0); if(d) return d;
    return a-b;
  }
  d=(B.outAt|0)-(A.outAt|0); if(d) return d;
  d=(B.outN|0)-(A.outN|0); if(d) return d;
  return a-b;
}
function rankOrder(G,seats){ var a=seats||[], i; if(!seats){ a=[]; for(i=0;i<G.n;i++) a.push(i); } return a.slice().sort(function(x,y){ return cmpRank(G,x,y); }); }
function orderAt(G,t,seats){
  var tm=G.tm, pr={}; seats.forEach(function(s){ pr[s]=progressAt(G,s,t); });
  var oi={}; if(tm.start) tm.start.ord.forEach(function(s,i){ oi[s]=i; });
  return seats.slice().sort(function(a,b){ return (pr[b]-pr[a])||((finT(tm.r[a],t)-finT(tm.r[b],t))||0)||((oi[a]!=null?oi[a]:99)-(oi[b]!=null?oi[b]:99))||(a-b); });
}
/* ---------------- the tables of the next battle: the packs on the tower at the start of its window ---------------- */
function tables(G,live){
  var tm=G.tm, t=winAt(tm,tm.k+1), R=tm.P.REACH*1000, ord=orderAt(G,t,live), out=[], TMAX=tm.P.TMAX||4;
  var cur=[], gaps=[];
  /* a table is at most TMAX riders (the riders right around you): a longer chain within REACH (a bunched field, the first laps) is cut at its widest
     gaps until every piece fits; a piece of one rider is a lone rider (he chases) */
  function cut(seg,gp){ if(seg.length<=TMAX){ out.push(seg); return; } var k=0; for(var i=1;i<gp.length;i++) if(gp[i]>gp[k]) k=i; cut(seg.slice(0,k+1),gp.slice(0,k)); cut(seg.slice(k+1),gp.slice(k+1)); }
  for(var i=0;i<ord.length;i++){
    var s=ord[i];
    if(!cur.length){ cur=[s]; gaps=[]; continue; }
    var a=cur[cur.length-1];
    var iv=stateAt(G,s,t)==="run"&&stateAt(G,a,t)==="run"?intervalAt(G,a,s,t):Infinity;
    if(iv<=R){ cur.push(s); gaps.push(iv); } else { cut(cur,gaps); cur=[s]; gaps=[]; }
  }
  if(cur.length) cut(cur,gaps);
  return out;
}
/* THE CHASE: every rider alone at his table (nobody within REACH) and riding (not down) plays his card against the rider directly ahead of him on the
   tower at the window's start (the nearest one riding): {chaser: target}. The race leader alone has nobody to chase (the rider behind chases him). A
   chase moves no cards (the target's card is in his own table's pot; the chaser's goes back under his own pile): it moves TIME. */
function chases(G,live,tabs){
  var tm=G.tm, t=winAt(tm,tm.k+1), ord=orderAt(G,t,live), out={}, lone={}, run={};
  tabs.forEach(function(tb){ if(tb.length===1) lone[tb[0]]=1; });
  ord.forEach(function(s){ run[s]=stateAt(G,s,t)==="run"; });
  for(var i=1;i<ord.length;i++){ var s=ord[i]; if(!lone[s]||!run[s]) continue; for(var j=i-1;j>=0;j--) if(run[ord[j]]){ out[s]=ord[j]; break; } }
  return out;
}

/* ---------------- the motion inside a window ---------------- */
/* advance by riding time tau (ms) from x (units) at pace rho (rho1 on lap 1 after turn 1): lap 1 = the first lap's time F, then the typical lap p */
function advance(tm,x,tau,rho,rho1){
  if(tau<=0) return x;
  var pM=tm.p*1000;
  if(x<U){
    var F=tm.fl*1000, TF=F*tm.t1, v1=(1-tm.t1)*U/((F-TF)*rho1), need=(U-x)/v1;
    if(tau<=need) return x+v1*tau;
    return U+U/(pM*rho)*(tau-need);
  }
  return x+U/(pM*rho)*tau;
}
function speed(tm,x,rho,rho1){ return (advance(tm,x,1000,rho,rho1)-x)/1000; }   /* units per ms */
/* BRIEF 75 (fix25, the CEO 2026-12-22: "the riders physics needs to be better"; a race with tm.fq only): THE TURN-1 FUNNEL ENDS AT THE RIDER'S LAP PACE. The funnel used to be a straight
   line from the gate to turn 1 (R.t1, the share t1 of lap 1): a rider placed later at turn 1 by the start stagger rode it slower than the lap 1 he rides after it, so his speed stepped up by
   up to 26% at turn 1 (more on a short start). Now it is the curve x = t1u g(t / R.t1), g(f) = (2 - r) f + (r - 1) f^2 (g(0) = 0, g(1) = 1, g'(1) = r): the same turn-1 moment and place,
   his speed at turn 1 IS his lap-1 pace (r = that pace over the funnel's average, R.fr, set at the gate's window), the stagger is in how he leaves the gate. The riders are given in gate
   order a launch speed never above the rider's ahead, so two funnels from the gate never cross. Written as knots every FQ_MS (progressAt stays piecewise linear). */
var FQ_MS=300, GP_MIN=0.25;
function fG(r,f){ return f<=0?0:f>=1?1:(r>0&&r!==1?(2-r)*f+(r-1)*f*f:f); }
function fS(q,f){ return q.lc?lcF(q.lc,q.T,f):fG(q.r,f); }   /* the shape of his ride to turn 1 (brief 91: the launch) */
function funF(pl,t){ var q=pl.fq, T=q.T, rs=pl.rideStart, a=fS(q,pl.S/T), b=fS(q,rs/T); if(!(b>a+1e-9)) return (t-pl.S)/Math.max(1,rs-pl.S); return (fS(q,Math.min(t,rs)/T)-a)/(b-a); }   /* the share of his window's funnel ridden by t */
/* the plan of rider s over [S, E): the start funnel, the riding pieces (minus holds and a crash), the free end */
function planOf(G,tm,s,S,E,rho,rho1,cr){
  var R=tm.r[s], x0=xAbs(R,tm), t1u=Math.round(tm.t1*U);
  var pl={ s:s, S:S, E:E, x0:x0, rho:rho, rho1:rho1, cr:cr, slow:0, funnel:null, rideStart:S, xRide0:x0, pieces:null, riding:0, xFree:x0, xEnd:x0, v:0 };
  var cw=tm.pv&&R.ps?MX.Pile.parts(R,S,cr?Math.min(E,cr.tc):E):null, dX=0;   /* (pileup.js: where he rolls slowly past a pile-up in this hand: [[from, to, units a ms], ...]) */
  /* the start funnel: from the gate (0, 0) to turn 1 (R.t1, t1u) in a straight line; the beat pace rides from turn 1 */
  if(R.t1>S&&x0<t1u){
    /* a crash while he is still in his turn-1 funnel ends the funnel there: he goes down on his funnel line, and after the hold he rides at his normal
       pace (the funnel line never moved a rider who was down); writeWindow then sets R.t1 = the crash moment */
    var fe=cr&&cr.tc>=S&&cr.tc<R.t1&&cr.tc<E?cr.tc:R.t1; if(cw&&cw[0][0]<fe) pl.fc=fe=cw[0][0];   /* (so does the end of a queue) */
    var fr=tm.lc?1:tm.fq&&R.fr>0?R.fr:0;
    if(fr) pl.fq={ r:fr, T:R.t1, lc:tm.lc||null };
    var lineAt=fr?function(t){ var T=R.t1, g0=S===0?0:fS(pl.fq,S/T); return S===0?Math.round(t1u*fS(pl.fq,t/T)):Math.round(x0+(t1u-x0)*(fS(pl.fq,t/T)-g0)/Math.max(1e-9,1-g0)); }   /* (brief 75: his funnel curve, from where he is) */
      :function(t){ return S===0?Math.round(t1u*t/R.t1):Math.round(x0+(t1u-x0)*(t-S)/(R.t1-S)); };   /* (from where he is; the gate's line when never held) */
    if(fe>=E){ pl.funnel={ end:R.t1, xe:lineAt(E) }; pl.rideStart=E; pl.xRide0=pl.funnel.xe; }
    else { var xe=fe===R.t1?t1u:lineAt(fe); pl.funnel={ end:fe, xe:xe }; pl.rideStart=fe; pl.xRide0=xe; }
  }
  var pieces=pl.rideStart<E?[[pl.rideStart,E]]:[];
  var cut=function(a,b){ var out=[]; pieces.forEach(function(q){ var p0=q[0], p1=q[1]; if(b<=p0||a>=p1){ out.push([p0,p1]); return; } if(a>p0) out.push([p0,a]); if(b<p1) out.push([b,p1]); }); pieces=out; };
  R.hold.forEach(function(h){ if(h[1]>S&&h[0]<E) cut(h[0],h[1]); });
  if(cr){ if(cr.kind==="out") cut(cr.tc,E); else cut(cr.tc,cr.tc+cr.H); }
  if(cw){ cw.forEach(function(q){ cut(q[0],q[1]); dX+=q[2]*(q[1]-q[0]); }); pl.cw=cw; pl.dX=dX; }
  pl.pieces=pieces; pl.riding=pieces.reduce(function(a,q){ return a+(q[1]-q[0]); },0);
  if(tm.P.sm===1&&tm.P.RPT>0){   /* SMOOTH RIDING (v36): a rider back on his bike rides away from a stop, his speed rising evenly over RPT ms to his pace (the time the ramp costs him: rloss); he lost no more than that and is never asked to catch it up */
    var rp=tm.P.RPT, ends=R.hold.map(function(h){ return h[1]; }); if(cr&&cr.kind==="remount") ends.push(cr.tc+cr.H);
    var rl=0; pieces.forEach(function(q){ ends.forEach(function(te){ if(q[1]<=te||q[0]>=te+rp) return; var a0=Math.max(q[0],te)-te, b0=Math.min(q[1],te+rp)-te; rl+=(b0-a0)-(b0*b0-a0*a0)/(2*rp); }); });
    pl.rloss=Math.round(rl); }
  pl.v=speed(tm,Math.max(pl.xRide0,U),rho,rho1); if(pl.xRide0<U) pl.v=speed(tm,pl.xRide0,rho,rho1);
  pl.fw=!!(pl.funnel&&pl.rideStart>=E); if(pl.fw) pl.v=Math.max(1e-9,(pl.xRide0-x0)/(E-S));   /* the whole window on his turn-1 funnel line (his speed is the funnel's) */
  pl.shape={ fw:pl.fw, rideStart:pl.rideStart, pieces:pieces, riding:pl.riding, v:pl.v };
  pl.xFree=advance(tm,pl.xRide0,pl.riding,rho,rho1)+dX; pl.xEnd=pl.xFree;
  return pl;
}
function freeEnd(tm,pl){ var eff=Math.max(pl.riding*0.5,pl.riding-pl.slow); if(pl.rloss) eff=Math.max(0,eff-pl.rloss); pl.xFree=advance(tm,pl.xRide0,eff,pl.rho,pl.rho1)+(pl.dX||0); pl.xEnd=pl.xFree; }
/* his path as decided: the turn-1 funnel line (a whole window on it: to the end decided), then linear in riding time to the end decided */
function planX(pl,t){
  if(t<=pl.S) return pl.x0;
  if(pl.funnel&&t<=pl.rideStart){ var f=pl.fq?funF(pl,t):(t-pl.S)/Math.max(1,pl.rideStart-pl.S); return pl.x0+((pl.fw?pl.xEnd:pl.xRide0)-pl.x0)*f; }
  var done=0; for(var i=0;i<pl.pieces.length;i++){ var p0=pl.pieces[i][0], p1=pl.pieces[i][1]; if(t<=p0) break; done+=Math.min(t,p1)-p0; }
  if(pl.cw){ var c=pl.xRide0; pl.cw.forEach(function(q){ if(t>q[0]) c+=q[2]*(Math.min(t,q[1])-q[0]); }); return pl.riding>0?c+(pl.xEnd-pl.dX-pl.xRide0)*done/pl.riding:c; }   /* (the metres he creeps are not ridden) */
  return pl.riding>0?pl.xRide0+(pl.xEnd-pl.xRide0)*done/pl.riding:pl.xRide0;
}
function doneFrac(pl,t){
  if(pl.fw) return t<=pl.S?0:Math.min(1,pl.fq&&pl.funnel?funF(pl,t):(t-pl.S)/(pl.E-pl.S));
  if(pl.riding<=0||t<=pl.rideStart) return 0;
  var done=0; for(var i=0;i<pl.pieces.length;i++){ var p0=pl.pieces[i][0], p1=pl.pieces[i][1]; if(t<=p0) break; done+=Math.min(t,p1)-p0; }
  return done/pl.riding;
}   /* planX(t) = start + (xEnd - start) * doneFrac(t) after the funnel (start: xRide0; a whole-window funnel: x0) */
function inSection(xu,y){ var ph=xu/U-Math.floor(xu/U); return Math.abs(ph-y.c)<=y.z||Math.abs(ph-y.c-1)<=y.z||Math.abs(ph-y.c+1)<=y.z; }
function crossesSection(x0,x1,y){ if(x1<=x0) return false; for(var L=Math.floor(x0/U);L<=Math.floor(x1/U);L++){ var cx=(L+y.c)*U; if(cx>=x0&&cx<=x1) return true; } return false; }

/* RANK BY CARDS: the pace model's plan of the window says where every rider would be at its end (xFree: his card results, the cruise, the yellow flag, the
   blue flags). The places of the riders who move in this window are then given out by the cards: the rider first in the order of the stacks takes the most advanced
   of those positions, the second the next one, and so on (the set of positions is the pace model's, the order is the cards'). A rider gains or loses at most
   RKD laps in a beat (RKF times that in the last lap and after the flag): a big change of the stacks (the cards of a crashed-out rider) is a charge of a few beats,
   never a jump. RKM: nobody ends the beat ahead of a rider the cards put in front of him (he is held at the following gap, as the pass rules did). */
function rankPlace(G,tm,P,act,ord,PL,X0,E,crash,heldBy){
  var top=0, M=[];
  act.forEach(function(a){ if(X0[a]>top) top=X0[a]; });
  var known=!tm.fmt||tm.Lf!=null, fin=tm.flag!=null||(known&&top/U>=tm.L-1);
  var dm=Math.round((P.RKD||0.10)*U*(fin?(P.RKF||3):1));
  act.forEach(function(a){ var pa=PL[a], c=crash[a]; pa.xEnd=Math.round(pa.xFree); heldBy[a]=null; if(pa.riding>0&&!(c&&c.kind==="out")) M.push(a); });
  var by=rankOrder(G,M), F=M.map(function(a){ return Math.round(PL[a].xFree); }).sort(function(x,y){ return y-x; }), prev=-1, yp=0, sm=P.sm===1, pm=paceOn(G);
  act.forEach(function(a){ if(sm&&M.indexOf(a)<0) tm.r[a].dl=0; });   /* (smooth riding: a rider who does not ride this hand starts again from his own pace) */
  by.forEach(function(a,i){
    var pa=PL[a], xf=Math.round(pa.xFree), st0=Math.round(pa.fw?pa.x0:pa.xRide0), y=F[i], lo, hi, adv=Math.max(0,xf-st0);
    if(sm){
      /* GRADUAL PASSES (v36). The cards' place is a target the bike REACHES, it is never jumped to: in one hand a rider may ride at most RKU above and RKN below his own free pace (a share of
         his advance in the hand), and that share changes by at most RKS from one hand to the next (R.dl: the share of the hand before). So no rider's speed moves more than a few per cent, a
         pass takes several seconds of riding side by side at a speed difference of a few per cent, and the rider being passed is not asked to give way (RKN, small). In the last RKH laps the caps grow (RKV, RKW, RKT) so the places are the cards' by the line. */
      var qf=0, hl=known&&adv>0?Math.max(0,tm.L*U-X0[a])/U:1e9;   /* (hl: the laps this rider has left to the line) */
      if(known&&hl<P.RKH){ qf=1-hl/P.RKH; qf=qf*qf; }   /* the last RKH laps before the line: the caps grow (slowly at first, then fast) up to RKV above / RKW below his pace and RKT a beat at the line: a finish sprint, so the places are the cards' by the line */
      var vU=pm?P.PVU:P.RKV, vN=pm?P.PVN:P.RKW, vS=pm?P.PVS:P.RKT;   /* (one truth: the finish caps stay a few per cent: no rider flies or stops to make the cards' order) */
      var d0=tm.r[a].dl||0, cU=P.RKU+(vU-P.RKU)*qf, cN=P.RKN+(vN-P.RKN)*qf, cS=P.RKS+(vS-P.RKS)*qf, dHi=Math.min(cU,d0+cS), dLo=Math.max(-cN,d0-cS);
      if(dLo>dHi){ dLo=dHi=(dLo+dHi)/2; }
      lo=xf+Math.round(dLo*adv); hi=xf+Math.round(dHi*adv);
    } else { lo=xf-Math.min(dm,Math.round(adv*0.5)); hi=xf+dm; }   /* (never loses more than half his own advance in a beat: nobody stops on the track for the cards) */
    if(y<lo) y=lo; else if(y>hi) y=hi;
    /* one truth: the rider the cards put in front holds him back only when he is right in front of him on the track (within PNEAR s at the hand's start): a rider who is ahead
       stays ahead until a faster one rides past, and nobody waits for a rider far behind (a crashed rider, a back-marker) */
    var near=!pm||(prev>=0&&X0[a]<=X0[prev]&&X0[prev]-X0[a]<=P.PNEAR*1000*Math.max(1e-9,pa.v));
    var rkm=false;
    if(prev>=0&&P.RKM!==0&&near){ var g=Math.round(P.GAP*1000*Math.max(1e-9,pa.v)); if(y>yp-g){ y=Math.max(lo,yp-g); rkm=true; } }   /* (held behind him, but never more than a beat's reach below his own pace) */
    if(prev>=0&&y<xf-0.5&&(!pm||rkm)) heldBy[a]=prev;
    if(sm) tm.r[a].dl=adv>0?Math.round((y-xf)/adv*10000)/10000:0;
    pa.xEnd=y; prev=a; yp=y;
  });
  /* the line: riders who cross the last line in this window do it in the cards' order: a rider the cards put behind a rider who crosses in the same window (a photo
     finish, up to RKL s) is held on his last stretch until just after him */
  if(known&&P.RKL!==0&&!pm){   /* (one truth: no hold at the line: the order at the flag is the order the bikes cross it) */
    var xl=tm.L*U, S=E-winLen(tm,tm.k+1), tPrev=-1, step=(P.RKL||3)*1000;
    by.forEach(function(a){
      var pa=PL[a]; if(pa.xEnd<xl||pa.riding<=0) return;
      var lo2=S, hi2=E, q; for(q=0;q<22;q++){ var mid=(lo2+hi2)/2; if(planX(pa,mid)>=xl) hi2=mid; else lo2=mid; }
      var ta=hi2;
      if(tPrev>=0&&ta<tPrev+60){
        var tt=tPrev+60, dn=tt<E?doneFrac(pa,tt):0;
        if(tt<E&&dn>0&&tt-ta<=step){ pa.xEnd=Math.round(pa.xRide0+(xl-pa.xRide0)/dn); ta=tt; }
      }
      if(ta>tPrev) tPrev=ta;
    });
  }
}
/* ---------------- THE RIDE OF A RACE WITH FEW FALLS (brief 110) ----------------
   No places are given out any more: every rider rides his own pace (his strength of the day, his hand, his fall) and the order is what comes of it. What is left is traffic. A rider who catches the one ahead
   follows him at his own following gap (he eases a little, HLD at most) until he goes for it: the quicker he is than the man ahead, the sooner (QA; two equals fight for a minute or two). An attack is ridden:
   ATK over his own pace, side by side for some seconds, given up after ATN hands. A rider who is down is ridden past, nobody passes in a yellow section, a lapped rider is no rival (his blue flag is in the
   pace, BL). After the flag it is the same ride home (the old pass rules spread a group out to a second each on its last lap: the "1.1 s between every two places" of the results). Stable hashes only. */
var RVS={ q:2.2, g:0.45, k:0.3, n:0.6, c:0.5, t:0.0035 };
function fewRide(G,tm,P,act,ord,PL,X0,S,E,crash,heldBy,fF,ys,b){
  act.forEach(function(a){ PL[a].xEnd=Math.round(PL[a].xFree); heldBy[a]=null; });
  /* RIVALS (brief 95 B, tm.rv): two men with a history go for it sooner (RV.q), follow closer (RV.g), the one ahead gives way later (the attack takes longer, RV.k, and is not given up as soon, RV.n) and it
     begins again sooner (RV.c). What the one gains the other loses; while they really fight it costs both of them a little (RV.t of their ride: about 0.2 s a lap). Nothing of it when there is no rival near */
  var rvM=null, prs=null; if(tm.rv&&tm.rv.length){ rvM={}; prs={}; tm.rv.forEach(function(x){ rvM[x[0]*64+x[1]]=rvM[x[1]*64+x[0]]=x[2]; });
    act.forEach(function(a){ var t0=tm.r[a].at, h0=t0&&b<=t0[1]?rvM[a*64+t0[0]]||0:0; if(h0>(prs[t0?t0[0]:-1]||0)) prs[t0[0]]=h0; }); }
  function hot(a,d){ return rvM?rvM[a*64+d]||0:0; }
  var runs={}; act.forEach(function(a){ runs[a]=!crash[a]&&!PL[a].cw&&stateAt(G,a,S)==="run"&&stateAt(G,a,E-1)==="run"; });   /* (cw: he creeps past a pile-up: no traffic, he has his turn, pileup.js) */
  for(var i=0;i<ord.length;i++){
    var a=ord[i], pa=PL[a], R=tm.r[a], d0=R.dl||0; if(!(pa.riding>0||pa.fw)||crash[a]){ R.dl=0; R.at=null; continue; }
    var st0=Math.round(pa.fw?pa.x0:pa.xRide0), xf=Math.round(pa.xFree), adv=Math.max(0,xf-st0-(pa.dX||0)), v=Math.max(1e-9,pa.v), ms=1000*v, at=R.at, by=-1, lim=Infinity;
    if(at&&(b>at[1]||!runs[at[0]]||X0[a]-X0[at[0]]>0.12*ms)){ var h1=hot(a,at[0]); R.at=at=null; R.ac=b+(h1>0?Math.round(P.ATC*(1-RVS.c*h1)):P.ATC); }   /* (done, given up, or the man ahead is gone) */
    var g=P.GAP*(P.GV[0]+P.GV[1]*hu(G.cs,a,Math.floor(X0[a]/U/2),317))*ms, ga=at?Math.min(g,0.15*ms):g;
    for(var j=i-1;j>=0&&j>=i-6;j--){ var d=ord[j], pd=PL[d], sep=X0[d]-X0[a]; if(sep>3*ms) break; if(!runs[d]||pa.cw) continue;
      if(!at&&b>=(R.ac|0)&&sep<1.5*g){ var df=fF[d]/fF[a]-1, q=P.QA[0]+(df>0?P.QA[1]*df:df); q=q<P.QA[2]?P.QA[2]:q>P.QA[3]?P.QA[3]:q; var h2=hot(a,d); if(h2>0) q=Math.min(P.QA[3],q*(1+RVS.q*h2));
        if(hu(G.cs,b,a*64+d,318)<q&&!ys.some(function(y){ return inSection(X0[d],y); })){ R.at=at=[d,b+(h2>0?Math.round(P.ATN*(1+RVS.n*h2)):P.ATN)]; ga=Math.min(g,0.15*ms); if(by>=0){ lim=Infinity; by=-1; j=i; continue; } } }
      if(at&&at[0]===d) continue;
      var h3=at?0:hot(a,d), cap=pd.xEnd-(h3>0?ga*(1-RVS.g*h3):ga); if(cap<lim){ lim=cap; by=d; } }
    var h4=at?hot(a,at[0]):0, want=at?(h4>0?P.ATK*(1-RVS.k*h4)-RVS.t*h4:P.ATK):0; if(prs&&prs[a]>0) want-=RVS.t*prs[a]; if(at&&ys.some(function(y){ return inSection(X0[a],y); })) want=0;
    if(xf+want*adv>lim) want=adv>0?Math.max(-P.HLD,(lim-xf)/adv):0; else by=-1;
    var dl=want>d0+P.ATS?d0+P.ATS:want<d0-2*P.ATS?d0-2*P.ATS:want; dl=Math.round(dl*1e4)/1e4; R.dl=dl;
    pa.xEnd=Math.max(st0,xf+Math.round(dl*adv)); if(by>=0&&dl<0) heldBy[a]=by; }
}
/* ---------------- THE FALLS OF THE FAST HANDS (the CEO, 2026-12-20: "each rider's crash should be different circumstances; they shouldn't all get back on at the same time") ----------------
   One fall's lying time (s of hold: the fall, the lie, the get-up, the walk, the bike, the kick, the mount all happen inside it; the view lays them out on this clock). Before: every
   rider of a gate pile-up had the same hold (no card gap = the lightest fall) and every loser of one war a hold from his last card alone. Now it follows (1) how hard: the card gap of a
   lost war (a pile-up has none: the bunch decides), (2) the rider's own luck (a stable hash of the race, the hand and his seat: the TV, a phone and a replay agree) and (3) the
   circumstances: a war lost deeper falls harder, a gate pile-up in the first corner is a tangle (no deeper than a normal fall). The range is 0.5 to about 1.95 of the base fall
   (the base fall is the old hold of a mid-card gap: C x lap x era). base = C*p*sE (s). */
function holdFast(G,base,s,b,c,dv){
  var uR=hu(G.cs,b,s,1), uC=hu(G.cs,b,s,2), fac;
  if(c.pile) fac=0.45+0.95*(0.35*uC+0.65*uR);                          /* a tangle in the bunch: down 0.45 to 1.4 of the base, every rider his own */
  else { var sev=0.40*Math.min(1,dv/12)+0.60*uR; if(c.depth>=3) sev=Math.min(1,sev+0.15); fac=0.42+1.25*Math.pow(sev,1.1); }   /* a lost war: 0.42 to 1.67 */
  return Math.max(6.5,base*fac);
}
/* after a hand's falls are laid out: the moment each rider is back on his bike is at least gapMin from every other rider's (this hand's, and the holds still running) */
function spreadHolds(G,tm,P,act,crash,S,base){
  var gap=P.gapMin||1500, taken=[], ids=[], hmax=Math.round(base*2.2*1000), hmin=6500, st=100;
  tm.r.forEach(function(R,s){ R.hold.forEach(function(h){ if(h[1]>=S-gap) taken.push(h[1]); }); });
  act.forEach(function(s){ var c=crash[s]; if(c&&c.kind==="remount") ids.push(s); });
  ids.sort(function(a,b2){ return ((crash[a].tc+crash[a].H)-(crash[b2].tc+crash[b2].H))||(a-b2); });   /* (the soonest back on first: the others move round him) */
  function free(u){ for(var i=0;i<taken.length;i++) if(Math.abs(u-taken[i])<gap) return false; return true; }
  ids.forEach(function(s){
    var c=crash[s], H=c.H, k, best=null;
    if(free(c.tc+H)) best=H;
    else for(k=1;k<=Math.ceil((hmax-hmin)/st)&&best==null;k++){   /* the nearest free moment, the longer lie first on a tie of distance (a hard fall stays hard) */
      var up=H+k*st, dn=H-k*st;
      if(up<=hmax&&free(c.tc+up)) best=up; else if(dn>=hmin&&free(c.tc+dn)) best=dn; }
    if(best==null){ var u2=taken.reduce(function(m,x){ return Math.max(m,x); },c.tc+H); best=u2+gap-c.tc; }   /* (no gap inside the range: after the last one) */
    c.H=Math.round(best); taken.push(c.tc+c.H);
  });
}
/* ---------------- one beat ---------------- */
function racingAt(R,S){ return !R.gone&&!(R.dnf&&R.dnf.t<=S)&&!(R.fin&&R.fin.t<=S); }   /* (gone: out of the race in a save carried over from the per-lap model) */
function beat(G){
  var tm=G.tm; if(!tm||tm.done) return [];
  var L0=G.lastLap; if(!L0||L0.b!==tm.k+1) return [];
  var P=tm.P, n=G.n, b=tm.k+1, S=winAt(tm,b), E=S+winLen(tm,b), p=tm.p, pM=p*1000, sE=Math.sqrt(tm.E), ev=[], dH=dOf(tm);
  var TF=tm.fl*1000*tm.t1, mB=p/(dH/1000);
  var lastLap=function(k){ return tm.fmt?(tm.Lf!=null&&k>tm.Lf-tm.fmt.plus):k>=tm.L-P.LLL+1; };   /* the last lap(s): LLW (a timed race: its K laps after the clock) */
  /* ---- each rider's battle: his table, won / lost / a war ---- */
  var res={};
  (L0.tabs||[]).forEach(function(tab,ti){
    var g2=tab.s.length;
    tab.s.forEach(function(s){
      var fought=!!(L0.w&&L0.w[s]);
      var r={ ti:ti, g:g2, alone:!!tab.alone, win:tab.win===s&&!tab.alone, war:tab.war|0, fought:fought, lostWar:fought&&tab.win!==s, lost:!tab.alone&&tab.win!==s&&!tab.dead };
      var up=lastUp(L0,s); r.cv=(L0.c[s]!=null?cval(G,L0.c[s]):0)+(fought&&up!=null?cval(G,up)/100:0);
      res[s]=r;
    });
  });
  /* the chases: a lone rider's card against the card of the rider directly ahead of him (cd: +1 won, -1 lost, 0 even; cdv: the ranks) */
  var CH=L0.ch||{};
  Object.keys(CH).forEach(function(k){ var s=+k, d=CH[k], r=res[s]; if(!r||L0.c[s]==null||L0.c[d]==null) return; var dv=cval(G,L0.c[s])-cval(G,L0.c[d]); r.ct=d; r.cd=dv>0?1:dv<0?-1:0; r.cdv=dv; });
  var crashed={}; (L0.cr||[]).forEach(function(c){ crashed[c.s]=c; });
  var act=[], s0; for(s0=0;s0<n;s0++) if(racingAt(tm.r[s0],S)) act.push(s0);
  var X0={}; act.forEach(function(s){ X0[s]=xAbs(tm.r[s],tm); });
  /* ---- the start (battle 1): the holeshot first into turn 1, then the higher first card, war fighters first, the stronger hand, the gate ---- */
  if(b===1){
    var hs=L0.tabs&&L0.tabs[0]?L0.tabs[0].win:-1, cv=function(s){ return L0.c[s]!=null?cval(G,L0.c[s]):0; }, fw=function(s){ return L0.w&&L0.w[s]?1:0; };
    var so=rankOn(G)?rankOrder(G,act):act.slice().sort(function(a,c){ return (c===hs)-(a===hs)||(cv(c)-cv(a))||(fw(c)-fw(a))||(tm.r[c].q-tm.r[a].q)||(a-c); });   /* (rank by cards: the order of the stacks after the gate's hand) */
    if(tm.rc&&tm.rc.r2&&MX.Craft&&!rankOn(G)){ var o2=MX.Craft.startOrder(G,act,G.hs>=0?G.hs:hs); if(o2&&o2.length){ so=o2; hs=G.hs>=0?G.hs:o2[0]; } }   /* (race realism, second pass: who is first into turn 1 is the form of the day, the gate and the start as much as the card; racecraft.js; a race without tm.rc.r2 keeps the card's order) */
    tm.start={ ph:tm.t1, ord:so.slice(), t:[] }; tm.hs=hs; if(hs>=0) ev.push({ e:"holeshot", s:hs, t:0 });
    if(tm.lc) so.forEach(function(s,j){ var sp1=P.S1*p*sE*(j+0.02*j*j)*1000, d1=Math.min(sp1,(FG_DT[tm.ser]||90)*j); tm.r[s].t1=tm.r[s].t10=Math.round(tm.lc.T+d1); tm.r[s].sg=Math.round(sp1-d1); tm.start.t.push(tm.r[s].t1); });   /* (brief 91: FG_DT ms a place at turn 1, the rest of the stagger through lap 1) */
    else so.forEach(function(s,j){ var sp=P.S1*p*sE*(j+0.02*j*j), k1=P.K1!=null?P.K1:1; tm.r[s].t1=Math.round(TF+sp*k1*1000); tm.r[s].t10=tm.r[s].t1; tm.r[s].sg=k1<1?Math.round(sp*(1-k1)*1000):0; tm.start.t.push(tm.r[s].t1); });   /* (fix19: a race made before has no P.K1 and keeps the whole stagger at turn 1; R.sg = the stagger carried through lap 1) */
  }
  var ord=orderAt(G,S,act);
  var gapAhead={}, i; for(i=1;i<ord.length;i++) gapAhead[ord[i]]=intervalAt(G,ord[i-1],ord[i],S)/1000;
  var hmean=act.reduce(function(a,s){ return a+G.r[s].pk.length; },0)/Math.max(1,act.length), nin=Math.max(1,act.length);
  /* ---- the pace of every rider for this window ---- */
  var fF=null;
  if(P.few){ fF={};   /* brief 110: his place in the hidden order sets how strong he rides today (smoothed over SPL laps); a fall leaves its mark */
    var kc={}; rankOrder(G,act).forEach(function(s,i){ kc[s]=(1-P.DFW)*i/Math.max(1,n-1)+P.DFW*(tm.r[s].df||0); });
    act.slice().sort(function(a,c){ return (kc[a]-kc[c])||(a-c); }).forEach(function(s,i){ var R=tm.r[s], u=i/Math.max(1,n-1); R.pl=R.pl==null?r5(u):r5(R.pl+(u-R.pl)/Math.max(1,P.SPL*mB)); fF[s]=(1+lin(P.SPR,R.pl))*(R.cr>0?1+P.HRT+P.SHK*Math.max(0,1-(b-(R.fb|0))/(1.5*mB)):1); if(tm.rc){ fF[s]*=1+tm.rc.day[s]/1e5; if(tm.rc.v===2&&MX.Craft) fF[s]*=MX.Craft.pace(G,tm,s,X0[s],U*(E-S)/(tm.p*1000)); } }); }   /* (number 16: the lines through the turns, racecraft.js: tm.rc.v 2 = a race made with them) */   /* (tm.rc.day, number 39: the form of the day) */
  var z={}, rho={}, rho1={}, xv={};
  act.forEach(function(s){
    var R=tm.r[s], c=L0.c?L0.c[s]:null, x=xOf(G,c), r=res[s]||{ alone:true };
    var wl=lastLap(Math.floor(X0[s]/U)+1)?P.LLW:1;
    var zb=0, y=x; xv[s]=x;
    if(c!=null){
      if(r.win){ if(r.war>0){ zb+=P.WS*P.WW*r.war; y+=P.WS*P.YW*r.war; } else { zb+=P.W1; y+=P.YP; } }
      else if(r.lostWar&&!crashed[s]){ zb-=P.WS*P.WL; y-=P.WS*P.YL; }
      else if(r.lost){ zb-=P.LB/Math.max(1,r.g-1); y-=P.YB/Math.max(1,r.g-1); }
      else if(r.ct!=null){ zb+=P.WC*r.cd; y+=P.YC*r.cd; }   /* the chase */
      R.n++; R.xs+=x;
      if(b===1) R.f=P.F1*x+(s===tm.hs?P.HS:0);
      else R.f+=(y-R.f)*Math.max(1/(R.n+P.N0*mB),(1-P.Rl)/mB);
    }
    var su=(G.r[s].pk.length-hmean)/nin, stack=su/(1+(su<0?-su:su)/P.SCAP);
    var zz=P.A*wl*x+P.G*R.f+zb*wl+P.KQ*R.q+P.KS*stack;
    if(R.fire>0){ zz+=P.FIRE*R.fire/Math.max(1,P.FIREL*mB); R.fire--; }
    var ga=gapAhead[s]; if(b>1&&ga!=null&&isFinite(ga)&&ga<P.GC) zz+=P.CB*(1-ga/P.GC);
    zz=zz<P.ZL?P.ZL:zz>P.ZH?P.ZH:zz; z[s]=zz;
    if(fF){ zz=R.zs==null?zz:R.zs+(zz-R.zs)*P.ZSM; R.zs=r5(zz); }
    rho[s]=fF?ratio(P,P.Z0-zz)*fF[s]:ratio(P,P.Z0-zz); var sa=tm.lc?sgAt(tm,X0[s]):1; rho1[s]=(1+P.P1*(rho[s]-1)*(sa<1?sa:1))*(1+(R.sg>0?R.sg/Math.max(1000,tm.fl*1000-TF)*sa:0));   /* (fix19: his lap 1 after turn 1 takes R.sg longer: the line time stays what the stagger made it) */
  });
  /* brief 75 (tm.fq): each rider's funnel shape at the gate's window: r = his lap-1 pace at turn 1 over his funnel's average (0.6 .. 2), in gate order with a launch speed (2 - r) t1u / R.t1
     never above the rider's ahead (two funnels from the gate never cross) */
  if(b===1&&tm.fq&&!tm.lc&&tm.start){ var t1q=Math.round(tm.t1*U), aPrev=Infinity;
    tm.start.ord.forEach(function(s){ var R=tm.r[s]; if(!(R.t1>0)||rho[s]==null){ return; } var avg=t1q/R.t1, r=speed(tm,t1q,rho[s],rho1[s])/avg; r=r<0.6?0.6:r>2?2:r;
      if((2-r)*avg>aPrev) r=Math.min(2,2-aPrev/avg); R.fr=Math.min(2,Math.ceil(r*1000-1e-6)/1000); aPrev=Math.min(aPrev,(2-R.fr)*avg); }); }
  /* ---- crashes of this battle: when (the board shows the war first), how long (the card gap: a worse card falls harder) ----
     the gate-drop pile-up (the CEO's addendum; race.js marks it pile = 1): down in the bunch on his turn-1 funnel (just before turn 1, between 3 s and
     9 s from the drop), the lightest hold of a lost double war (no card gap) */
  var crash={};
  act.forEach(function(s){
    var c=crashed[s]; if(!c) return;
    var tc=c.pile?Math.max(S+P.CRD*2,Math.min(tm.r[s].t1-400,S+9000)):S+P.CRD*Math.min(3,P.few?Math.max(1,c.depth):c.depth);
    if(P.hv&&!c.pile) tc=Math.min(E-60,tc+Math.round(0.3*dH*hu(G.cs,b,s,3)));   /* (fast hands: the fall's own moment inside its hand) */
    if(c.xs!=null) tc=Math.max(S+60,Math.min(E-60,S+Math.round((c.xs-X0[s])/Math.max(1e-9,speed(tm,X0[s],rho[s],rho1[s])))));   /* (brief 98: the moment he gets to the place the race chose for it) */
    if(c.kind==="remount"){ var wc=L0.tabs[c.tab]?L0.tabs[c.tab].wc:null, dv=c.pile?0:Math.max(0,Math.min(12,cval(G,wc)-cval(G,lastUp(L0,s)))); var H=P.C*p*sE*(P.CG0+P.CG1*dv/12);
      if(P.few){ H=holdFew(P,c.v!=null?c.v:0.9*hu(G.cs,b,s,308)); dv=Math.max(0,Math.min(12,Math.round(12*(H-P.FH[0])/(P.FH[3]-P.FH[0])))); }   /* (brief 110) */
      else if(P.hv) H=holdFast(G,P.C*p*sE,s,b,c,dv);
      var dmg=0; if(tm.dmg&&P.few&&!c.pile){ var hh=Math.max(0,Math.min(1,(H-P.FH[0])/(P.FH[3]-P.FH[0]))), ud=hu(G.cs,b,s,311), vd=hu(G.cs,b,s,313), q0=0.10+0.55*hh+(c.why==="whoops"||c.why==="short"||c.why==="over"?0.08:0); if(ud<q0){ dmg=vd<0.28?1:vd<0.58?2:vd<0.74?3:vd<0.86?4:5; H+=([0,0,3.5,2,6,0][dmg])*(0.7+0.6*hh); } }   /* (number 9: 1 torn plastics, 2 bent bars (+3.5 s), 3 a broken lever (+2 s), 4 a flat (+6 s), 5 smoke: all in the hold) */
      crash[s]={ kind:"remount", tc:tc, H:Math.round(H*1000), dv:dv }; if(dmg) crash[s].dm=dmg; if(c.pile) crash[s].pile=1; }
    else crash[s]={ kind:"out", tc:tc };
    if(c.pile&&c.why==="contact"&&!(c.o>=0)&&tm.start){ var so2=tm.start.ord, i2=so2.indexOf(s), bd2=1e9; so2.forEach(function(x,j){ if(x!==s&&crashed[x]&&crashed[x].pile){ var d2=Math.abs(j-i2)*2+(j>i2?1:0); if(d2<bd2){ bd2=d2; c.o=x; } } }); }   /* (the bunch of the first turn: the one next to him in the order into it) */
    if(c.why){ crash[s].why=c.why; crash[s].xf=c.xf; crash[s].o=c.o; }
  });
  if(P.hv) spreadHolds(G,tm,P,act,crash,S,p*sE*P.C);   /* (fast hands: two riders are never back on their bikes within gapMin of each other) */
  /* ---- the plans; the cruise, the yellow flag and the blue flag take time off the riding ---- */
  var PL={}; act.forEach(function(s){ PL[s]=planOf(G,tm,s,S,E,rho[s],rho1[s],crash[s]); });
  if(tm.pv&&MX.Pile) MX.Pile.queue(G,act,PL,X0,S,E,crash,planX,function(s){ PL[s]=planOf(G,tm,s,S,E,rho[s],rho1[s],crash[s]); });   /* (pileup.js: who gets to a place where men and bikes lie in this hand has his turn there) */
  if(b>1&&ord.length>1){
    var l1=ord[0], gp=gapAhead[ord[1]], small=n>=22?0:1-n/22, cs=P.CS*(1-P.CSS*small)*p;
    if(gp!=null&&isFinite(gp)&&gp>cs&&!crash[l1]&&!lastLap(Math.floor(X0[l1]/U)+1)){ var cutT=(P.CR+P.CRS*small)*(gp-cs)*(dH/1000)/p; PL[l1].slow+=cutT*1000; ev.push({ e:"cruise", s:l1, t:S, gap:r1(gp), eased:r2(cutT) }); }
  }
  var ys=tm.yz.filter(function(y){ return y.t0<E&&y.t1>S; });
  if(ys.length) act.forEach(function(s){ var pl=PL[s]; ys.forEach(function(y){ if(crossesSection(pl.x0,pl.xFree,y)) pl.slow+=P.YLF*pM; }); });
  act.forEach(function(a){ var cnt=0; act.forEach(function(c){ if(c===a) return; var d0=X0[a]-X0[c], d1=PL[a].xFree-PL[c].xFree; if(d1>=U&&Math.floor(d1/U)>Math.floor(d0/U)) cnt++; }); if(cnt){ PL[a].slow+=P.BL*pM*cnt; ev.push({ e:"lapping", s:a, t:S, n:cnt, cost:r2(P.BL*p*cnt) }); } });
  act.forEach(function(s){
    var pl=PL[s], R=tm.r[s];
    if(P.sm===1){   /* SMOOTH RIDING (v36): the time a rider loses (the yellow flag, a lapper, the leader's cruise) is taken over several beats (at most SLC of his riding in a beat, R.ow: what he still owes), never in one beat (up to half his speed for a beat: the CEO saw riders slow down) */
      var tot=pl.slow+(R.ow||0), cap=Math.round(P.SLC*pl.riding), use=tot>cap?cap:tot; R.ow=Math.round(tot-use); pl.slow=use; }
    freeEnd(tm,pl);
  });
  /* the sections this battle's crashes will raise fly from the crash on: no passing in them from that moment (exactly the section that will be stored:
     the crash spot on the rounded path, its phase rounded as the stored one). A rider going down attacks like anyone until his crash (he can be held
     too), so his crash spot is where his RESOLVED path is at tc: the sections and the get-up spots are rebuilt from the previous sweep's paths. */
  var ys2=ys.slice();
  var crashers=act.filter(function(s){ return crash[s]; });
  var spotOf=function(s,xEnd){ var pl=PL[s], keep=pl.xEnd; pl.xEnd=xEnd; var xc=Math.round(planX(pl,crash[s].tc)); pl.xEnd=keep; return xc; };
  /* ---- passing = War on track. From the front: a rider who would come within GAP of the rider ahead gets by only if that rider is down, or he beat
     that rider's card in this battle (the same table) or in his chase, or he gained more than PT s on him in this beat; else he is HELD at the
     following gap (every rider ahead at the window's start is checked: riders ahead can end the window in another order; he ends behind every one he
     may not pass). A rider who gets up from a crash inside this window rejoins BEHIND the riders who passed him while he was down (he attacks them from
     the next battle): sweeps until no new such constraint appears. ---- */
  var heldBy={}, extra={}, prevEnd={}, holdEnd={};
  act.forEach(function(s){ var R=tm.r[s]; var h=R.hold.filter(function(q){ return q[1]>S&&q[1]<E; })[0]; if(h) holdEnd[s]=h; });
  /* the sections of this battle's crashes are centred on the crash spots of the FREE paths, once (a rider going down can be held a little, and
     re-centring the section on his held spot made the sweeps oscillate); the stored section is that one (crash.xs); his hold sits where his resolved
     path is at the crash moment, and the get-up spots of the rejoin rule follow the resolved paths sweep by sweep */
  var spotsFree={}; crashers.forEach(function(s){ var c=crash[s], xc=spotOf(s,Math.round(PL[s].xFree)); spotsFree[s]=xc; c.xs=xc; ys2.push({ c:r3(xc/U-Math.floor(xc/U)), z:P.ZETA, t0:c.tc, t1:c.tc+Math.max((c.H||0)+2000,Math.round(P.YLAPS*pM)) }); });
  function getUps(endOf){ var spots={}; crashers.forEach(function(s){ var c=crash[s], xc=spotOf(s,endOf(s)); spots[s]=xc; if(c.kind==="remount"&&c.tc+c.H<E) holdEnd[s]=[c.tc,c.tc+c.H,xc]; }); return spots; }
  function resolve(){
    ord.forEach(function(s){ var p2=PL[s]; if(p2.shape){ p2.fw=p2.shape.fw; p2.rideStart=p2.shape.rideStart; p2.pieces=p2.shape.pieces; p2.riding=p2.shape.riding; p2.v=p2.shape.v; } p2.xEnd=Math.round(p2.xFree); heldBy[s]=null; });   /* (decided on the stored, rounded positions: the crossing checked is the one written) */
    for(var ii=1;ii<ord.length;ii++){
      var a=ord[ii], pa=PL[a]; if(!pa.fw&&pa.riding<=0) continue;   /* (a rider on his turn-1 funnel line attacks too: a rider back on his bike ahead of him can be slower) */
      var vA=Math.max(1e-9,pa.v), gapU=P.GAP*1000*vA, xF=pa.xFree, st0=pa.fw?pa.x0:pa.xRide0;
      var xe=Math.round(xF), by=-1;
      for(var it=0;it<8;it++){            /* a hold behind one rider moves his crossing with another (a yellow section): until it is stable */
        var lim=Infinity; pa.xEnd=xe;
        for(var j=ii-1;j>=0;j--){
          var d=ord[j], pd=PL[d]; if(X0[d]-X0[a]>=U/2) break;
          /* brief 75 (tm.fq, the gate's window only): two riders out of the gate are held apart by no more than the time between them at turn 1 (the start's own spacing, at least
             GP_MIN 0.25 s: a bike length at turn-1 speed; the stadium's own gap, so a stadium race is held as before), not the full following gap: the field leaves turn 1 as it went in and strings out from there (it used to be held 0.6-1.2 s apart at the window's end, outdoors,
             with turn 1 inside the window: the riders behind the leader all but stopped after turn 1) */
          var GP=tm.fq&&b===1&&tm.r[a].t10>0&&tm.r[d].t10>0?Math.max(GP_MIN,Math.min(P.GAP,(tm.r[a].t10-tm.r[d].t10)/1000)):P.GAP, gapU=GP*1000*vA;
          if(pa.fw&&pd.fw&&tm.r[a].t1===tm.r[a].t10&&tm.r[d].t1===tm.r[d].t10&&pd.xEnd>=Math.round(pd.xFree)) continue;   /* (two turn-1 funnel lines from the gate never cross; a line that was ever held or paused can) */
          var ca=crash[a], atEnd=xe>=pd.xEnd-gapU, beforeDown=!!ca&&planX(pa,ca.tc)>=planX(pd,ca.tc)-gapU;
          var kd=pd.funnel&&pd.rideStart>S&&pd.rideStart<E?pd.rideStart:null, beforeKink=kd!=null&&planX(pa,kd)>=planX(pd,kd)-gapU;   /* d's turn-1 funnel ends in this window: his path bends there (slow, then his pace) */
          if(!atEnd&&!beforeDown&&!beforeKink) continue;         /* he does not catch d (nor before his own crash, nor before d's bend) */
          var hd=holdEnd[d], dc=crash[d], downD=(!!dc&&planX(pa,dc.tc)<=planX(pd,dc.tc))||stateAt(G,d,E-1)!=="run"||(!!hd&&planX(pa,hd[1])>=hd[2]);   /* down when he reaches the spot: passed freely (a rider who goes down in this window only from his crash moment on) */
          var ra=res[a], rd=res[d], duel=!!(ra&&rd&&ra.ti===rd.ti&&!ra.alone&&(ra.win||ra.cv-rd.cv>=P.PC)&&(j>=3||ra.cv-rd.cv>=P.PC+P.PCL));   /* he won the table or his card beat the card ahead by PC ranks; a top-3 rider only to a card PC + PCL ranks higher */
          var chaseWin=!!(ra&&ra.ct===d&&ra.cd>0&&(j>=3||ra.cdv>=P.PC+P.PCL));   /* he beat the card of the rider he chased */
          var edge=((xF-X0[a])-(pd.xEnd-X0[d]))/vA/1000;
          var ok=downD||duel||chaseWin||edge>P.PT;
          var tX=xe>pd.xEnd?E:beforeDown&&planX(pa,ca.tc)>planX(pd,ca.tc)?ca.tc:kd!=null&&planX(pa,kd)>planX(pd,kd)?kd:-1;   /* (a pass that is undone later in the window: before his own crash, or before d's bend) */
          if(ok&&!downD&&ys2.length&&tX>0){ /* no passing inside a flying yellow section (this battle's new ones too): where do the paths cross? */
            var lo=S, hi=tX; for(var q=0;q<22;q++){ var mid=(lo+hi)/2; if(planX(pa,mid)>planX(pd,mid)) hi=mid; else lo=mid; }
            var xc=planX(pa,hi), hiT=hi; if(ys2.some(function(y){ return hiT>=y.t0&&hiT<y.t1&&inSection(xc,y); })) ok=false; }
          if(!ok){
            var sep=(pd.xEnd-xF)/vA/1000, pr=Math.max(0,Math.min(1,(GP-sep)/(2*GP))), hg=GP*(1.25-0.65*pr)*1000*vA;
            var cap=Infinity, f;
            if(atEnd){ cap=pd.xEnd-hg; if(dc){ f=doneFrac(pa,dc.tc); if(f>0) cap=Math.max(cap,st0+(planX(pd,dc.tc)-hg-st0)/f); } }   /* d goes down at tc: held behind him only until then */
            if(beforeDown){ f=doneFrac(pa,ca.tc); if(f>0) cap=Math.min(cap,st0+(planX(pd,ca.tc)-hg-st0)/f); }   /* he goes down at his tc: behind d until then */
            if(beforeKink){ f=doneFrac(pa,kd); if(f>0) cap=Math.min(cap,st0+(planX(pd,kd)-hg-st0)/f); }   /* behind d at d's bend too */
            if(cap<lim){ lim=cap; by=d; }
          }
        }
        if(extra[a]) Object.keys(extra[a]).forEach(function(k){ var d2=+k, pd2=PL[d2], xd=prevEnd[d2]!=null?Math.min(prevEnd[d2],pd2.xEnd):pd2.xEnd; var cap2=xd-P.GAP*1000*vA;
          var kd2=pd2.funnel&&pd2.rideStart>S&&pd2.rideStart<E?pd2.rideStart:null; if(kd2!=null){ var f2=doneFrac(pa,kd2); if(f2>0) cap2=Math.min(cap2,st0+(planX(pd2,kd2)-P.GAP*1000*vA-st0)/f2); }   /* behind him at his funnel bend too */
          if(cap2<lim){ lim=cap2; by=d2; } });
        if(lim<xe-0.5){
          if(pa.funnel&&!pa.fw&&!crash[a]&&lim<pa.xRide0){ pa.fw=true; pa.rideStart=E; pa.pieces=[]; pa.riding=0; pa.v=Math.max(1e-9,(pa.xRide0-pa.x0)/Math.max(1,pa.funnel.end-S)); st0=pa.x0; continue; }   /* held on the start straight itself: the whole window becomes his funnel line (re-evaluated) */
          xe=Math.max(st0,Math.floor(lim)); } else break;
      }
      pa.xEnd=xe; heldBy[a]=xe<xF?by:null;
    }
  }
  if(tm.lc&&b===1){   /* brief 91: the launch: nobody is held in the first window. Two riders from the gate never cross on the way to turn 1, and the traffic rule (fewRide) takes over gently with the next hand; the old holds put a whole gap into the tenths
       that were left of the window after turn 1 (Ironman: the last ten riders from 17 to 2 m/s on the open straight) */
    act.forEach(function(s){ PL[s].xEnd=Math.round(PL[s].xFree); heldBy[s]=null; }); crashers.forEach(function(s){ crash[s].xs=spotOf(s,PL[s].xEnd); }); }
  else if(P.few&&b>1){ if(tm.ro&&MX.Rough) MX.Rough.ride(G,tm,act,ord,PL,X0,b,S,E,ev); if(tm.rc&&MX.Craft) MX.Craft.ride(G,tm,P,act,ord,PL,X0,S,E,crash,heldBy,fF,ys,b,ev,stateAt,inSection); else fewRide(G,tm,P,act,ord,PL,X0,S,E,crash,heldBy,fF,ys,b); crashers.forEach(function(s){ crash[s].xs=spotOf(s,PL[s].xEnd); }); }   /* (brief 110) */
  else if((rankOn(G)||(paceOn(G)&&tm.flag==null))&&b>1){   /* (one truth, o.rank "pace": the same steering, the bikes' order stays the truth; after the flag every rider rides home at his own pace) RANK BY CARDS: the track order is the card order (no pass rules: the cards decide who is ahead), every rider within his reach of one beat */
    rankPlace(G,tm,P,act,ord,PL,X0,E,crash,heldBy);
    crashers.forEach(function(s){ crash[s].xs=spotOf(s,PL[s].xEnd); });
  } else
  for(var sweep=0;sweep<6;sweep++){
    var spots0=getUps(function(s){ return sweep===0?Math.round(PL[s].xFree):prevEnd[s]; });
    resolve();
    var added=false;
    act.forEach(function(a){ var h=holdEnd[a]; if(!h) return;
      act.forEach(function(d){ if(d===a||X0[d]>=X0[a]||(extra[a]&&extra[a][d])) return; if(planX(PL[d],h[1])>=h[2]){ (extra[a]=extra[a]||{})[d]=1; added=true; } }); });
    ord.forEach(function(s){ prevEnd[s]=PL[s].xEnd; });
    var moved=crashers.some(function(s){ return spotOf(s,PL[s].xEnd)!==spots0[s]; });
    if(!added&&!moved) break;
  }
  ord.forEach(function(a){ var pa=PL[a]; if(pa.xEnd<pa.xFree-0.5){ tm.r[a].held++; var lost=(pa.xFree-pa.xEnd)/Math.max(1e-9,pa.v)/1000; if(lost>0.05) ev.push({ e:"held", s:a, by:heldBy[a], t:E, lost:r2(lost) }); } });
  /* ---- write the window ---- */
  var prevFlag=tm.flag;
  act.forEach(function(s){ writeWindow(G,tm,s,PL[s],ev); });
  /* a timed race: the clock ran out at tEnd; the rider leading the race then (by distance) starts the last K laps at his next crossing (the board: white flag / 2 to go) */
  if(tm.fmt&&tm.Lf==null&&E>=tm.fmt.min*60000){ var tEnd=tm.fmt.min*60000;
    if(tm.tl==null||tm.r[tm.tl].dnf){ var best=-1, s1; for(s1=0;s1<n;s1++){ var R1=tm.r[s1]; if(R1.dnf&&R1.dnf.t<=tEnd) continue; if(R1.dnf) continue; var pr1=progressAt(G,s1,tEnd); if(tm.tl==null||pr1>best){ best=pr1; tm.tl=s1; } } }
    var lr=tm.r[tm.tl], k2=0; while(k2<lr.T.length&&lr.T[k2]<tEnd) k2++;
    if(k2<lr.T.length||P.hv){ tm.Lf=k2+1+tm.fmt.plus; tm.L=tm.Lf; ev.push({ e:"timeup", t:tEnd, board:k2<lr.T.length?lr.T[k2]:null, s:tm.tl, lap:k2+1, plus:tm.fmt.plus, L:tm.Lf }); } }   /* (fast hands: the laps are known at the clock's end: the leader's next line is not decided yet, and "Time! This lap, then one last round" must show from the clock's zero, not three seconds before that line) */
  if(tm.flag==null&&(!tm.fmt||tm.Lf!=null)){ var fl=null, w=-1; act.forEach(function(s){ var T=tm.r[s].T; if(T.length>=tm.L&&(fl==null||T[tm.L-1]<fl)){ fl=T[tm.L-1]; w=s; } }); if(fl!=null){ tm.flag=fl; tm.win=rankOn(G)?rankOrder(G)[0]:w; } }   /* (rank by cards: the winner is the rider with the most cards when the flag falls) */
  /* the finish: every rider still in takes the flag at his first line after it and STOPS THERE in the model (progress = his laps from that moment: the
     views roll him on at cool-down pace, as with the per-lap model); a crash of this window after his line is void (he had finished) */
  if(tm.flag!=null) act.forEach(function(s){ var R=tm.r[s]; if(R.fin||(R.dnf&&(R.dnf.why!=="crash"||R.dnf.t<S))) return;
    var k3=0; while(k3<R.T.length&&R.T[k3]<tm.flag) k3++;
    if(k3<R.T.length) finishAt(G,tm,s,k3,X0[s],S,E,ev,crash); });
  /* out of cards: he rides on to his next line and pulls off there (DNF "cards", no yellow) */
  act.forEach(function(s){ var R=tm.r[s], p2=G.r[s]; if(p2.out&&p2.dnf&&p2.dnf.why==="cards"&&!R.dnf&&!R.pend&&!R.fin) R.pend={ why:"cards", from:Math.floor(PL[s].x0/U) }; });
  act.forEach(function(s){ var R=tm.r[s]; if(!R.pend||R.dnf||R.fin) return; var k4=R.pend.from+1; if(R.T.length>=k4){ var tl=R.T[k4-1]; R.T=R.T.slice(0,k4); R.dnf={ why:"cards", lap:k4, at:1, t:tl, x:k4*U }; ev.push({ e:"dnf", s:s, why:"cards", t:tl }); } });
  for(var s2=0;s2<n;s2++) tm.r[s2].h=G.r[s2].pk.length;
  /* the yellow flags this battle raised: a section around the crash, from the crash for a typical lap (at least the hold + 2 s) */
  act.forEach(function(s){ var c=crash[s]; if(!c) return; var xs=c.xs!=null?c.xs:c.x, ph=xs/U-Math.floor(xs/U), t1=c.tc+Math.max((c.H||0)+2000,Math.round(P.YLAPS*pM));
    var same=tm.yz.filter(function(q){ return q.t0===c.tc&&Math.abs(q.c-ph)<0.02; })[0];
    if(same){ if(same.by.indexOf(s)<0) same.by.push(s); } else { tm.yz.push({ c:r3(ph), z:P.ZETA, t0:c.tc, t1:t1, by:[s], lap:Math.floor(xs/U)+1 }); ev.push({ e:"yellow", t:c.tc, c:r3(ph), until:t1, by:[s] }); } });
  (L0.tabs||[]).forEach(function(tab,ti){ if(tab.war>0){ var losers=tab.s.filter(function(s){ return L0.w&&L0.w[s]&&s!==tab.win; }); ev.push({ e:"war", k:b, t:S, depth:tab.war, win:tab.win, losers:losers, tab:ti, flash:tab.war<2 }); } });
  /* the YOU readout per beat: what this battle was worth.
     R.g = the last 12 beats: [beat, s gained on the rider directly ahead at the window's start (+ = closed in), s gained on the leader (+ = closed in), that rider ahead (seat | -1), kind, chase target] */
  { var runAt=function(t){ return act.filter(function(s){ return !(tm.r[s].dnf&&tm.r[s].dnf.t<=t); }); }, ord1=orderAt(G,E,runAt(E)), ld0=ord[0], ld1=ord1[0];
    var gapTo=function(a,f,t){ var iv=intervalAt(G,a,f,t); return isFinite(iv)?iv/1000:null; };
    act.forEach(function(s){ var R=tm.r[s], i0=ord.indexOf(s), ah=i0>0?ord[i0-1]:-1;
      var a0=ah>=0?gapTo(ah,s,S):null, a1=ah>=0?gapTo(ah,s,E):null, l0=s!==ld0?gapTo(ld0,s,S):0, l1=s!==ld1?(ld1!=null?gapTo(ld1,s,E):null):0;   /* (ld1 == null: every rider out by the window's end, the reference's crash) */
      var r=res[s]||{ alone:true }, kind=!r.alone?(r.war>0&&r.fought?(r.win?"W":"w"):r.win?"T":"t"):r.ct!=null?(r.cd>0?"C":r.cd<0?"c":"e"):stateAt(G,s,S)==="down"?"D":"A";   /* his battle: war won/lost, table won/lost, chase won/lost/even, alone, down */
      R.g.push([b,a0!=null&&a1!=null?r2(a0-a1):null,l0!=null&&l1!=null&&b>1?r2(l0-l1):null,ah,kind,r.ct!=null?r.ct:-1]); if(R.g.length>12) R.g.shift(); }); }
  tm.k=b;
  stories(G,b,S,E,ev,act,X0,prevFlag,ord);
  tm.ev.push({ k:b, ev:ev }); if(tm.ev.length>Math.max(8,Math.ceil(80000/dH))) tm.ev.shift();   /* (the last 80 s of windows: 8 beats before, 64 hands of 1.25 s) */
  var left=0; for(var s3=0;s3<n;s3++){ var R3=tm.r[s3]; if(!R3.fin&&!R3.dnf) left++; }
  if(left===0) tm.done=true;
  return ev;
}
/* write rider s's window: the funnel knot, the hold / stop knots, the end position, the line crossings */
function writeWindow(G,tm,s,pl,ev){
  var R=tm.r[s], S=pl.S, E=pl.E;
  pl.xEnd=Math.round(Math.max(pl.fw?pl.x0:pl.xRide0+(pl.dX||0),pl.xEnd));
  var kn=[];
  if(pl.funnel&&!pl.fw&&pl.funnel.end<E) kn.push([pl.funnel.end,pl.xRide0]);
  if(pl.fq&&pl.funnel){ var te=pl.fw?E:Math.min(pl.rideStart,E); for(var tq=S+(pl.fq.lc?lcStep(S):FQ_MS);tq<te-(pl.fq.lc?lcStep(tq):FQ_MS)*0.5;tq+=pl.fq.lc?lcStep(tq):FQ_MS) kn.push([tq,Math.round(planX(pl,tq))]); }   /* (brief 75: his funnel curve as knots) */
  if(pl.funnel&&pl.cr&&pl.cr.tc===pl.funnel.end) R.t1=pl.cr.tc;   /* his funnel ended at his crash */
  else if(pl.fc!=null) R.t1=pl.fc;   /* (or at the end of a queue: pileup.js) */
  else if(pl.fw&&pl.funnel&&pl.fq){ var xu=pl.funnel.xe, fe1=Math.min(1,E/pl.fq.T), vq=pl.fq.lc?Math.round(tm.t1*U)*Math.max(0.05,(fS(pl.fq,fe1)-fS(pl.fq,fe1-0.02))/0.02)/pl.fq.T:Math.round(tm.t1*U)*Math.max(0.05,(2-pl.fq.r)+2*(pl.fq.r-1)*fe1)/pl.fq.T;   /* (brief 75: held on the start straight = behind his own funnel curve at the window's end: turn 1 later by that much at the curve's speed there) */
    if(pl.xEnd<xu-0.5&&R.t10>0){ var t1m=R.t1+(xu-pl.xEnd)/vq; if(R.t1<=E) t1m=Math.max(t1m,E+(Math.round(tm.t1*U)-pl.xEnd)/vq); t1m=Math.round(t1m); if(t1m>R.t1) R.t1=t1m; } }   /* (held before his turn 1 inside the window: turn 1 after the window) */
  else if(pl.fw&&pl.funnel){ var t1u=Math.round(tm.t1*U); if(pl.xEnd<t1u&&R.t10>0){ var t1n=Math.round(E+(t1u-pl.xEnd)*R.t10/t1u); if(t1n>R.t1) R.t1=t1n; } }   /* held on the start straight: turn 1 later, at his funnel speed */
  pl.pieces.forEach(function(q){ var p0=q[0], p1=q[1]; if(p0>S) kn.push([p0,Math.round(planX(pl,p0))]); if(p1<E) kn.push([p1,Math.round(planX(pl,p1))]); });
  if(pl.cw){ pl.cw.forEach(function(q){ for(var i=0;i<2;i++) if(q[i]>S&&q[i]<E) kn.push([q[i],Math.round(planX(pl,q[i]))]); }); if(pl.cr) MX.Pile.end(R,pl.cr.tc); }
  kn.sort(function(a,c){ return a[0]-c[0]; });
  var last=-1; kn.forEach(function(k){ var t=k[0], x=k[1]; if(t>S&&t<E&&t!==last){ R.ik.push([Math.round(t),x]); last=t; } });
  R.ik.sort(function(a,c){ return a[0]-c[0]; });
  R.x.push(pl.xEnd-xAbs(R,tm));
  /* brief 98: a fall with a reason keeps it: the hold [t0, t1, x, why, where the fall starts (units), the other rider's seat (contact) or -1]; a crash-out: dnf.cz = the same last three */
  var cw=pl.cr&&pl.cr.why?[pl.cr.why,pl.cr.xf!=null?Math.round(pl.cr.xf):-1,pl.cr.o!=null?pl.cr.o:-1]:null;
  if(pl.cr&&pl.cr.kind==="remount"){ var xc=Math.round(planX(pl,pl.cr.tc)); pl.cr.x=xc; R.hold.push([pl.cr.tc,pl.cr.tc+pl.cr.H,xc].concat(cw||[]).concat(cw&&pl.cr.dm?[pl.cr.dm]:[])); R.cr++; if(tm.P.few){ R.fire=0; R.fb=tm.k+1; } else R.fire=Math.round(tm.P.FIREL*tm.p/(dOf(tm)/1000));
    var ce={ e:"crash", s:s, kind:"remount", t:pl.cr.tc, up:pl.cr.tc+pl.cr.H, at:r3(xc/U-Math.floor(xc/U)), lap:Math.floor(xc/U)+1, loss:r1(pl.cr.H/1000), dv:pl.cr.dv }; if(pl.cr.pile) ce.pile=1; if(cw){ ce.why=cw[0]; ce.o=cw[2]; } ev.push(ce); }
  if(pl.cr&&pl.cr.kind==="out"){ var xc2=pl.xEnd; pl.cr.x=xc2; R.dnf={ why:"crash", lap:Math.floor(xc2/U)+1, at:r3(xc2/U-Math.floor(xc2/U)), t:pl.cr.tc, x:xc2 }; if(cw) R.dnf.cz=cw; var co={ e:"crash", s:s, kind:"out", t:pl.cr.tc, at:R.dnf.at, lap:R.dnf.lap }; if(cw){ co.why=cw[0]; co.o=cw[2]; } ev.push(co); }
  var L0=Math.floor(pl.x0/U), L1=Math.floor(pl.xEnd/U);
  for(var L=L0+1;L<=L1;L++){ var t=timeAt(G,s,L); if(t!=null&&(!R.dnf||t<=R.dnf.t)) R.T.push(Math.round(t)); }
}
/* rider s took the flag at his line i+1 (time T[i], in window [S, E)): he is in, and his knots stop at the line (no riding past it in the model);
   a crash of this window after that moment never happened (no hold, no crash-out, no yellow) */
function finishAt(G,tm,s,i,x0,S,E,ev,crash){
  var R=tm.r[s], laps=i+1, tf=R.T[i], xl=laps*U;
  R.fin={ laps:laps, t:tf }; R.T=R.T.slice(0,laps); G.r[s].fin=true;
  var voided=[];
  if(R.dnf&&R.dnf.why==="crash"&&R.dnf.t>tf){ voided.push(R.dnf.t); R.dnf=null; G.r[s].dnf=null; }
  R.hold=R.hold.filter(function(h){ if(h[0]>=tf){ R.cr--; voided.push(h[0]); return false; } return true; });
  if(voided.length){ for(var q=ev.length-1;q>=0;q--) if(ev[q].e==="crash"&&ev[q].s===s&&ev[q].t>=tf) ev.splice(q,1); if(crash) crash[s]=null; R.fire=0; }
  R.ik=R.ik.filter(function(k){ return k[0]<tf; });
  if(tf>S&&tf<E) R.ik.push([tf,xl]);
  R.x[R.x.length-1]=xl-x0;
  setCache(R,null);   /* (the knots changed with their counts unchanged: the cache must go; never an enumerable field in a save) */
}
/* ---------------- stories: passes (the exact crossing), lead changes, lapped, fastest, white flag, finish, battles ---------------- */
function stories(G,b,S,E,ev,act,X0,prevFlag,ord0){
  var tm=G.tm;
  var xe={}; act.forEach(function(s){ xe[s]=tm.r[s].dnf&&tm.r[s].dnf.t<E?tm.r[s].dnf.x:xAbs(tm.r[s],tm); });
  var o0=ord0, pos0={}; o0.forEach(function(s,i){ pos0[s]=i; });
  var o1=act.slice().sort(function(a,c){ return (xe[c]-xe[a])||((finT(tm.r[a],E)-finT(tm.r[c],E))||0)||(a-c); }), pos1={}; o1.forEach(function(s,i){ pos1[s]=i; });
  for(var i=0;i<o1.length;i++){ var a=o1[i]; for(var j=i+1;j<o1.length;j++){ var d=o1[j]; if(!(pos0[d]<pos0[a])) continue; if(X0[d]-X0[a]>=U/2) continue;
    var lo=S, hi=E; for(var q=0;q<16;q++){ var mid=(lo+hi)/2; if(progressAt(G,a,mid)>progressAt(G,d,mid)) hi=mid; else lo=mid; }
    var pr=progressAt(G,a,hi), downD=stateAt(G,d,hi)!=="run";
    ev.push({ e:"pass", k:b, a:a, d:d, t:Math.round(hi), at:r3(pr-Math.floor(pr)), lap:Math.floor(pr)+1, pos:pos1[a]+1, crash:downD?1:0 }); } }
  var running=o1.filter(function(s){ return !(tm.r[s].dnf&&tm.r[s].dnf.t<E); }), lead=running.length?running[0]:-1;
  if(lead>=0&&tm.lead>=0&&lead!==tm.lead) ev.push({ e:"lead", s:lead, from:tm.lead, t:E });
  if(lead>=0) tm.lead=lead;
  act.forEach(function(s){ var R=tm.r[s], n0=Math.floor(X0[s]/U); for(var k=Math.max(2,n0+1);k<=R.T.length;k++){ var lt=(R.T[k-1]-R.T[k-2])/1000;
    if(!R.hold.some(function(h){ return h[0]>=R.T[k-2]&&h[0]<R.T[k-1]; })&&(!tm.best||lt<tm.best.t-0.05)){ tm.best={ s:s, k:k, t:r3(lt) }; if(k>=3) ev.push({ e:"fastest", s:s, k:k, t:R.T[k-1], time:r3(lt) }); } } });
  var ldr=lead>=0?tm.r[lead]:null;
  var lapsKnown=!tm.fmt||tm.Lf!=null;   /* a timed race knows its laps only once the clock has run out */
  var firstLine=function(k){ var b0=null; for(var q2=0;q2<tm.r.length;q2++){ var T2=tm.r[q2].T; if(T2.length>=k&&(b0==null||T2[k-1]<b0)) b0=T2[k-1]; } return b0; };   /* (the white flag waves when the first rider reaches the line: the leader at that moment, even if he is passed later in the same hand) */
  if(ldr&&lapsKnown&&tm.white==null&&ldr.T.length>=tm.L-1&&tm.L>1){ tm.white=firstLine(tm.L-1); ev.push({ e:"lastlap", t:tm.white, p1:running[0], p2:running[1], gap:running.length>1?r2(intervalAt(G,running[0],running[1],E)/1000):null }); }
  if(ldr&&lapsKnown&&tm.two==null&&tm.L>2&&(tm.fmt?tm.fmt.plus>=2:tm.ser!=="sx")&&ldr.T.length>=tm.L-2){ tm.two=firstLine(tm.L-2); ev.push({ e:"twotogo", t:tm.two }); }
  if(lead>=0) act.forEach(function(s){ if(s===lead||tm.lapped[s]||tm.r[s].dnf) return; if(xe[lead]-xe[s]>=U){ tm.lapped[s]=b; ev.push({ e:"lapped", s:s, by:lead, t:E }); } });
  if(prevFlag==null&&tm.flag!=null) ev.push({ e:"flagfall", s:tm.win, t:tm.flag });
  if(tm.flag!=null&&!tm.fin2){ var st=standings(G); if(st.length>1&&st[1].dnf) tm.fin2=1; else if(st.length>1&&tm.r[st[1].s].fin){ tm.fin2=1; if(st[1].laps===st[0].laps){ var m=(st[1].t-st[0].t)/1000; ev.push({ e:"finish", win:st[0].s, second:st[1].s, margin:r3(m), photo:m<0.3, t:tm.r[st[1].s].fin.t }); } } }
  var seen={}, bn=(tm.P&&tm.P.BN)||1;   /* (fast hands: the same 30 s / 60 s of a duel, counted in hands) */
  for(var i2=1;i2<running.length&&i2<12;i2++){ var a2=running[i2], d2=running[i2-1], iv=intervalAt(G,d2,a2,E)/1000; if(iv<1.0){ var key=a2+">"+d2, c=(tm.bt[key]||0)+1; seen[key]=c; if(c===3*bn||c%(6*bn)===0) ev.push({ e:"battle", a:a2, d:d2, pos:i2, gap:r2(iv), beats:c, t:E }); } }
  tm.bt=seen;
}
/* War ended before the flag (every other rider out): the survivors ride on alone to the flag */
function complete(G){
  var tm=G.tm, guard=0;
  while(tm&&!tm.done&&guard++<3000){ var tabs=[]; G.r.forEach(function(p,s){ if(!p.out&&!p.fin) tabs.push({ s:[s], win:s, alone:1, war:0 }); }); G.lastLap={ b:tm.k+1, c:{}, w:{}, tabs:tabs, cr:[] }; beat(G); }
}
/* ---------------- the classification, the tower ---------------- */
function standings(G){
  var tm=G.tm, n=G.n, rows=[];
  for(var s=0;s<n;s++){ var R=tm.r[s], T=R.T; rows.push({ s:s, laps:R.fin?R.fin.laps:T.length, t:R.fin?R.fin.t:(T.length?T[T.length-1]:0), dnf:R.dnf, crashes:R.cr, outN:G.r[s].outN|0, lc:G.r[s].lc|0 }); }
  var rk=rankOn(G);   /* RANK BY CARDS: the order is the stacks' (cmpRank), the laps and times are the readouts of the line */
  if(rk) rows.sort(function(a,b){ return cmpRank(G,a.s,b.s); });
  else rows.sort(function(a,b){ return (!!a.dnf-!!b.dnf)||(a.dnf&&b.dnf?((b.dnf.x-a.dnf.x)||(b.dnf.t-a.dnf.t)||(b.outN-a.outN)||(a.s-b.s)):(b.laps-a.laps)||(a.t-b.t)||(b.lc-a.lc)||(a.s-b.s)); });
  var top=rows[0];
  rows.forEach(function(r,i){ r.place=i+1; if(r.dnf||(rk&&G.r[r.s].out)){ r.gap="DNF"; return; } var dl=top.laps-r.laps; r.gs=Math.round(r.t-top.t)/1000; if(rk&&r.gs<0) r.gs=0; r.gap=i===0?"Leader":dl>0?"+"+dl+(dl>1?" Laps":" Lap"):"+"+r.gs.toFixed(3);
    r.int=i===0||rows[i-1].dnf||rows[i-1].laps!==r.laps?null:Math.max(rk?0:-1e9,Math.round(r.t-rows[i-1].t)/1000); });   /* (int: the readouts' interval, never used by the order) */
  return rows;
}
/* what Round.record needs: order = rider ids (place 1 first), dnf = {id: {lap, why}}, hs = the holeshot rider's id; margin (the readouts) */
function result(G){
  var st=standings(G), dnf={}; st.forEach(function(r){ if(r.dnf) dnf[G.r[r.s].id]={ lap:r.dnf.lap, why:r.dnf.why }; });
  var ord=st.map(function(r){ return G.r[r.s].id; }); if(G.tm.ro&&MX.Rough&&G.tm.done) ord=MX.Rough.order(G,ord,st);   /* (number 10: the officials' rulings are in the order: tm.ro.raw is how the bikes finished) */
  return { order:ord, dnf:dnf, hs:G.tm.hs>=0?G.r[G.tm.hs].id:null, margin:st.length>1&&!st[1].dnf&&st[1].laps===st[0].laps&&G.tm.r[st[1].s].fin?(st[1].t-st[0].t)/1000:null };
}
/* the live tower at clock t (finish-aware). By distance; a rider who has taken the flag stands on his line (progress = his laps), and riders in at the
   same lap are in the order they crossed it (earlier first), ahead of anyone still riding to that line; DNFs last, as in standings(). After the last rider
   is in, the tower IS the classification (a test checks it). A finished rider's gap is the classification's (line to line). */
function tower(G,t){
  var tm=G.tm, rows=[];
  for(var s=0;s<G.n;s++){ var R=tm.r[s]; rows.push({ s:s, pr:progressAt(G,s,t), dnf:R.dnf&&t>=R.dnf.t?R.dnf:null, ft:R.fin&&t>=R.fin.t?R.fin.t:null }); }
  var lc=function(x){ return G.r[x].lc|0; }, on=function(x){ return G.r[x].outN|0; };
  /* RANK BY CARDS: the tower IS the order of the cards held (the CEO: "the race updates for every hand"): from the window of the last hand on (the cards turn at
     its lock, 1 s before it) the rows are in the cards' order whatever the bikes' order on the track is (the track follows within a beat or two: rankPlace);
     earlier clock times (a replay of a past window) keep the track's order, and so does the old way */
  var rk=rankOn(G), home=rk&&(tm.k<1||t>=winAt(tm,tm.k)-lkOf(tm));
  rows.sort(function(a,b){ if(home) return cmpRank(G,a.s,b.s); return (!!a.dnf-!!b.dnf)||(b.pr-a.pr)
    ||(a.dnf&&b.dnf?(rk?cmpRank(G,a.s,b.s):(b.dnf.t-a.dnf.t)||(on(b.s)-on(a.s))):0)
    ||((a.ft==null)-(b.ft==null))||(a.ft!=null&&b.ft!=null?(a.ft-b.ft)||(lc(b.s)-lc(a.s)):0)
    ||(a.s-b.s); });
  var ld=rows[0];
  rows.forEach(function(r,i){ r.place=i+1; r.lap=r.ft!=null?tm.r[r.s].fin.laps:Math.floor(r.pr)+1; if(rk&&G.r[r.s].out) r.out=true; if(r.dnf||(rk&&home&&G.r[r.s].out)){ r.gap="DNF"; return; } if(i===0){ r.gap="Leader"; r.gs=0; return; }
    var ah=rows[i-1];
    if(r.ft!=null&&ld.ft!=null){   /* both in: the classification's gap (line to line); a lapped finisher: laps down */
      var dl=tm.r[ld.s].fin.laps-tm.r[r.s].fin.laps; r.gs=dl>0?null:Math.round(r.ft-ld.ft)/1000; if(rk&&r.gs!=null&&r.gs<0) r.gs=0; r.gap=dl>0?"+"+dl+(dl>1?" Laps":" Lap"):"+"+r.gs.toFixed(3);
      r.int=ah.ft!=null&&tm.r[ah.s].fin.laps===tm.r[r.s].fin.laps?Math.max(rk?0:-1e9,Math.round(r.ft-ah.ft)/1000):null; return; }
    var tl=timeAt(G,ld.s,r.pr); r.gs=tl==null?(rk?0:null):Math.round(t-tl)/1000; var ta=ah.dnf?null:timeAt(G,ah.s,r.pr); r.int=ta==null?(rk&&!ah.dnf?0:null):Math.round(t-ta)/1000;   /* (rank by cards: a rider the cards put ahead of a bike that is still ahead of him on the track: 0.0 for now) */
    if(!rk&&r.gs!=null&&r.int!=null&&ah.gs!=null&&ah.ft==null&&!/Lap/.test(ah.gap||"")) r.int=Math.max(0,Math.round((r.gs-ah.gs)*1000)/1000);   /* (one truth: the interval is the gap minus the gap of the rider ahead, as a timing screen shows it: never more than the gap to the leader, the two always add up; the time since the rider ahead was here can be longer when he passed the leader's line ahead of him) */
    var dl2=Math.floor(ld.pr)-Math.floor(r.pr)-(ld.pr-Math.floor(ld.pr)<r.pr-Math.floor(r.pr)?1:0); if(dl2>0){ r.gap="+"+dl2+(dl2>1?" Laps":" Lap"); r.int=null; } });   /* (the readouts: a rider a lap or more down shows the laps, as the per-lap tower) */
  return rows;
}
function leaderLine(G,k){ if(k<1) return 0; var best=null; for(var i=0;i<G.n;i++){ var T=G.tm.r[i].T; if(T.length>=k&&(best==null||T[k-1]<best)) best=T[k-1]; } return best; }
function winAt(tm,b){ var d=dOf(tm), w1=w1Of(tm), k0=tm.k0|0; return (tm.g0|0)+(b>=k0+2?w1+(b-2-k0)*d:(b-1-k0)*w1); }   /* the start of beat b's window (the first window is w1 long, the others a hand: the legacy race has both = 10000) */
/* audit: WHAT IS LEFT of a race at clock t (ms), for the "Skip to the finish?" sheet and the lap counter: laps = the laps the leader still rides (the one he is on counts), sec = the seconds to his flag.
   Before the clock of a timed race has run out the laps are an estimate (the clock decides); the minutes come from the race's own lap (tm.p), so a race with real laps and one saved with quicker laps both read right. */
function togo(G,t){
  var tm=G.tm, p=tm.p>0?tm.p:55, lead=0, s, pr;
  for(s=0;s<G.n;s++){ pr=progressAt(G,s,t); if(pr>lead) lead=pr; }
  var L=tm.L, sec, laps;
  if(tm.fmt&&tm.Lf==null){ var rem=Math.max(0,tm.fmt.min*60-t/1000); sec=rem+(tm.fmt.plus+(rem>0?0.5:Math.max(0,1-(lead-Math.floor(lead)))))*p; laps=Math.max(1,Math.ceil(sec/p-0.05)); }
  else { sec=Math.max(0,(L-lead)*p); laps=Math.max(1,Math.ceil(L-lead-1e-6)); if(tm.flag!=null) sec=Math.max(0,(tm.flag-t)/1000); }
  return { laps:laps, sec:Math.round(sec), min:Math.max(1,Math.round(sec/60)) };
}
function clockLimit(G){ var tm=G.tm; return tm.done?Infinity:winAt(tm,tm.k+1); }   /* the safety net: the end of the last window decided */
/* the next lock (ms of race clock): the moment beat k+1's cards turn (1 s before its window); Infinity when the race is decided */
function nextLock(G){ var tm=G.tm; return tm.done?Infinity:winAt(tm,tm.k+1)-lkOf(tm); }
/* the clock window [t0, t1] (ms) in which rider s lies at his crash site in lap k (a remount's hold); null when he does not; a crash-out: [crash time, Infinity] */
function holdWindow(G,s,k){
  var R=G.tm.r[s], d=R.dnf;
  if(d&&d.why==="crash"&&d.lap===k) return [d.t,Infinity];
  for(var i=0;i<R.hold.length;i++){ var h=R.hold[i]; if(Math.floor(h[2]/U)+1===k) return [h[0],h[1]]; }
  return null;
}
/* the phase of lap k where rider s goes down (a hold, or a crash-out): [phase, kind] or null (the 3D view plans its crash script on it) */
function crashOn(G,s,k){
  var R=G.tm.r[s], d=R.dnf;
  if(d&&d.why==="crash"&&d.lap===k) return [d.at,"out"];
  for(var i=0;i<R.hold.length;i++){ var h=R.hold[i]; if(Math.floor(h[2]/U)+1===k) return [h[2]/U-(k-1),"remount"]; }
  return null;
}
/* brief 98: why rider s goes down on lap k: {why, xf (where the fall starts, units; -1 unknown), o (the other rider, -1), kind, t} or null (a race without reasons, no fall there) */
/* the reason of the fall rider s is down with at clock t (or that ended his race), or null: {why, o} */
function whyNow(G,s,t){ var R=G.tm&&G.tm.r[s]; if(!R) return null; if(R.dnf&&R.dnf.why==="crash"&&t>=R.dnf.t) return R.dnf.cz?{ why:R.dnf.cz[0], o:R.dnf.cz[2] }:null; var h=holdAt(R,t); return h&&h[3]?{ why:h[3], o:h[4]<0?-1:h[5] }:null; }   /* (the bunch of the first turn, no place of its own: no name) */
/* the fall that is armed for rider s and has not happened yet (race.js whyFall, tm.pf), or null: {why, xs, xf, o, out, v} */
function armed(G,s){ var L=G.tm&&G.tm.pf; if(L) for(var i=0;i<L.length;i++){ var p=L[i]; if(p[0]===s) return { why:p[1], xs:p[2], xf:p[3], o:p[4], out:!!p[5], v:p[6] }; } return null; }
function whyOf(G,s,k){
  var R=G.tm&&G.tm.r[s], d=R&&R.dnf; if(!R) return null;
  if(d&&d.why==="crash"&&d.lap===k) return d.cz?{ why:d.cz[0], xf:d.cz[1], o:d.cz[2], kind:"out", t:d.t }:null;
  for(var i=0;i<R.hold.length;i++){ var h=R.hold[i]; if(Math.floor(h[2]/U)+1===k) return h[3]?{ why:h[3], xf:h[4], o:h[5], kind:"remount", t:h[0] }:null; }
  return null;
}
/* the yellow flags of the race in the per-lap model's shape: [{lap, c, z, t0, from, to, by}] (from the crash, flying until t1) */
function yellowWindows(G){ return G.tm.yz.map(function(y){ return { lap:y.lap, c:y.c, z:y.z, t0:y.t0, from:y.t0, to:y.t1, by:(y.by||[]).slice() }; }); }
/* the last completed lap (at clock t in ms; null = all) and the best clean lap of rider s (not lap 1, not a lap with a crash hold) */
function lapStats(G,s,t){
  var R=G.tm.r[s], T=R.T, last=null, lastK=0, best=null, bestK=0, i;
  for(i=0;i<T.length;i++){
    if(t!=null&&T[i]>t) break;
    var v=(T[i]-(i?T[i-1]:0))/1000; last=v; lastK=i+1;
    if(i>0&&!hasHold(R,T[i-1],T[i])&&(best==null||v<best)){ best=v; bestK=i+1; }
  }
  return { last:last, lastK:lastK, best:best, bestK:bestK };
}
function hasHold(R,a,b){ for(var i=0;i<R.hold.length;i++) if(R.hold[i][0]>=a&&R.hold[i][0]<b) return true; return false; }
/* where is everyone on the clock: w.at(s, t) = progressAt and w.state (run | down (w.h0, w.h1 = the hold's clock window) | out | pits | fin); w.rows(t) = the
   finish-aware tower at every t (never standings(): in a beat race the race is done only when the last rider is in) with the walker's cells (status,
   last / best lap; r.fl = the race's fastest lap so far is his) */
function walker(G){
  var w={ state:"run", h0:0, h1:0, G:G };
  w.at=function(s,t){ w.state=stateAt(G,s,t); if(w.state==="down"){ var h=holdAt(G.tm.r[s],t); w.h0=h[0]; w.h1=h[1]; } return progressAt(G,s,t); };
  w.rows=function(t){
    var rows=tower(G,t), fast=null, tm=G.tm;
    rows.forEach(function(r){
      var st=lapStats(G,r.s,t); r.last=st.last; r.best=st.best; r.bestK=st.bestK; r.lastK=st.lastK;
      if(st.best!=null&&(fast==null||st.best<fast.t)) fast={ s:r.s, t:st.best, k:st.bestK };
      w.at(r.s,t); r.status=w.state; if(w.state==="out"||w.state==="pits") r.dnf=r.dnf||tm.r[r.s].dnf;
    });
    rows.forEach(function(r){ r.fl=!!(fast&&fast.s===r.s); });
    return rows;
  };
  return w;
}
/* the per-beat packet (Party, the view): what window b added */
function packet(G,b){
  var tm=G.tm, lo=winAt(tm,b), hi=lo+winLen(tm,b), e=tm.ev.filter(function(x){ return x.k===b; })[0];
  return { k:b, x:tm.r.map(function(R){ return R.x[b]!=null?R.x[b]:null; }), ik:tm.r.map(function(R){ return R.ik.filter(function(q){ return q[0]>lo&&q[0]<hi; }); }), T:tm.r.map(function(R){ return R.T.filter(function(t){ return t>=lo&&t<hi; }); }), hold:tm.r.map(function(R){ return R.hold.filter(function(h){ return h[0]>=lo&&h[0]<hi; }); }),
    dnf:tm.r.map(function(R){ return R.dnf&&R.dnf.t>=lo&&R.dnf.t<hi+60000?R.dnf:null; }), fin:tm.r.map(function(R){ return R.fin&&R.fin.t>=lo&&R.fin.t<hi?R.fin:null; }), yz:tm.yz.filter(function(y){ return y.t0>=lo&&y.t0<hi; }), flag:tm.flag, ev:e?e.ev:[] };
}
/* the events of beat b (the model's: passes, holds, crashes, yellows, the flags ...), or [] when they are gone (tm.ev keeps the last 8 beats) */
function events(G,b){ var e=G.tm.ev.filter(function(x){ return x.k===b; })[0]; return e?e.ev:[]; }

/* ================= OLD SAVES: a race saved under the per-lap model (time.js v3: one battle a lap) goes on under the beats =================
   adopt4(G, info) -> the same race as a beat race, from the per-lap model's clock limit g0 (the leader's line of the last lap decided): everything before
   g0 is kept EXACTLY (every rider's knots, line times, crash holds, crash-outs, out of cards, the holeshot, the start), the beat grid starts at g0, and every
   lap after that is ridden in beats. A war the save was in the middle of is finished first by the per-lap engine (War has no decisions). The War state
   (piles, kitty, aside, crashes, the holeshot) carries over as it is (its own deck: an old 26-card save keeps 26). A carried-over race keeps its saved
   lap count (no timed format: the clock of a race saved late can have run out long before). The race object G is changed IN PLACE (a save's G.race). */
function adopt4(G,info){
  var Race=RC(), Time=TM();
  var guard=0; while(!G.over&&G.phase==="war"&&guard++<64) Race.step(G);
  if(G.over) return G;
  var told=G.tm, cl=Time.clockLimit(G), g0=cl===Infinity?told.flag:cl, n=G.n;
  /* (a save from the first builds, before the battle board kept each lap's cards, saved in a war: the war's lap has no cards to ride on, so the per-lap model
     decides it with nobody riding and its clock limit is 0. The carry-over point is then the last line the per-lap model did write: the history up to it
     is kept, and the beats ride on from there. Every other save: the per-lap clock limit, as the reference) */
  if(!(g0>0)&&told.k>=1){ for(var kk=told.k;kk>=1;kk--){ var ll=Time.leaderLine(G,kk); if(ll!=null&&ll>0){ g0=ll; break; } } }
  /* the War state, as a beat race keeps it */
  G.o.beat=10000; G.o.house=G.o.house!=null?G.o.house:G.o.cards;
  G.r.forEach(function(p){ p.fin=false; });
  G.cur={}; G.tb=[]; G.part=[]; G.bpart=[]; G.warN=0; G.down=0; G.need=[]; G.pick={}; G.phase="flip";
  var info2=assign({},info,{ fmt:"laps", hand:D });   /* (a per-lap save carried over keeps the old beat) */
  init(G,info2);
  var tm=G.tm, mB=tm.p/(D/1000);
  tm.fmt=null; tm.L=tm.Lr=Math.max(1,told.L|0||G.o.len|0);
  tm.g0=g0; tm.k0=G.battle; tm.k=G.battle; tm.hs=told.hs; tm.start=told.start; tm.lead=told.lead; tm.best=told.best; tm.from={ v:3, k:told.k, g0:g0 };
  for(var s=0;s<n;s++){
    var Ro=told.r[s], R=tm.r[s];
    R.g0=g0; R.f=Ro.f; R.n=Math.round(Ro.n*mB); R.q=Ro.q; R.cr=Ro.cr; R.fire=Math.round((Ro.fire||0)*mB); R.t1=Ro.t1||0; R.xs=Ro.xs*mB; R.held=Ro.held|0;
    /* the knots before g0 (and, for a rider already out of the race, up to where he stopped) */
    var gone=!!Ro.dnf, until=gone?Ro.dnf.t:g0, ik=[];
    var kmax=Ro.T.length+(Ro.dnf&&Ro.dnf.why==="crash"&&Ro.dnf.lap===Ro.T.length+1?1:0);
    for(var k=1;k<=kmax;k++){ var kn=Time.knots({ tm:told, n:n, r:G.r },s,k); if(!kn) break; (function(kk){ kn.forEach(function(q){ var ph=q[0], ms=q[1]; if(ms<until||(gone&&ms<=until)) ik.push([Math.round(ms),Math.round((kk-1+ph)*U)]); }); })(k); }
    /* keep strictly increasing times (a vertical step = two knots at the same phase: times differ; equal times only at a lap seam) */
    var ik2=[]; ik.forEach(function(q){ if(q[0]<=0) return; if(ik2.length&&q[0]<=ik2[ik2.length-1][0]){ ik2[ik2.length-1]=q; return; } ik2.push(q); });
    var x0=Math.round(Time.progressAt({ tm:told, n:n, r:G.r },s,Math.min(g0,until))*U);
    R.ik=ik2.filter(function(q){ return q[0]<g0||(gone&&q[0]>g0); });   /* (a knot AT g0 would double the beat grid's first knot: a rider out of cards at the line exactly at g0) */
    R.x=[x0];
    R.T=Ro.T.filter(function(t){ return t<=(gone?until:g0); });
    /* crash holds before g0 (a hold that runs past g0: the beats respect it) */
    Object.keys(Ro.hold||{}).forEach(function(kk){ var w=Time.holdWindow({ tm:told, n:n, r:G.r },s,+kk); if(w&&w[0]<g0&&isFinite(w[1])) R.hold.push([Math.round(w[0]),Math.round(w[1]),Math.round(Time.progressAt({ tm:told, n:n, r:G.r },s,w[0])*U)]); });
    if(gone){ var d=Ro.dnf; R.dnf={ why:d.why, lap:d.lap, at:d.at, t:d.t, x:Math.round((d.why==="crash"?d.lap-1+d.at:d.lap)*U) }; R.gone=true; }
  }
  /* the yellow flags still flying at g0 (or raised by the last lap's crashes) */
  Time.yellowWindows({ tm:told, n:n, r:G.r }).forEach(function(y){ var to=y.to!=null?y.to:(y.from!=null?y.from+tm.p*1000:null); if(y.from!=null&&to!=null&&to>g0) tm.yz.push({ c:y.c, z:y.z, t0:Math.round(y.from), t1:Math.round(to), by:y.by.slice(), lap:y.lap }); });
  return G;
}

/* ================= READOUTS (nothing below writes to G.tm) ================= */
var RWORD={ 11:"Jack", 12:"Queen", 13:"King", 14:"Ace", 15:"Joker" };
function cardWord(G,c){ if(c==null) return ""; var Rc=RC(); return Rc.isWild(G,c)?"wild "+Rc.shortName(c):Rc.shortName(c); }
function sx(x){ x=Math.abs(+x||0); return (x>=10?x.toFixed(1):x.toFixed(1))+" s"; }
/* the beat line of the YOU card (plan 6.3): what his last battle was and what it was worth. nameOf(seat) = "#12 Name". null before the first beat */
function beatLine(G,s,nameOf){
  var tm=G.tm, R=tm.r[s], nm=nameOf||function(x){ return "#"+(x+1); }, Rc=RC(); if(!R) return null;
  var t=null;
  if(R.fin) return { kind:"F", text:"Finished: "+(R.fin.laps===tm.L?"":"a lap down · ")+"the line at "+fmtRace(R.fin.t), sec:null };
  if(R.dnf) return { kind:"X", text:R.dnf.why==="crash"?"Crashed out on lap "+R.dnf.lap:"Out: pulled off on lap "+R.dnf.lap, sec:null };
  var gg=R.g[R.g.length-1]; if(!gg) return null;
  var b=gg[0], kind=gg[4], ahead=gg[3], dA=gg[1], tgt=gg[5], L0=G.lastLap&&G.lastLap.b===b?G.lastLap:null, my=L0&&L0.c?L0.c[s]:null;
  var pile=!!(G.pile&&G.pile.indexOf(s)>=0&&b===1);
  if(pile) return { kind:"P", text:"Down in the pack off the gate", sec:null };
  if(kind==="D") return { kind:"D", text:"Down: back on the bike soon", sec:null };
  /* fix19 (the CEO, 2026-12-22: "I don't want the cards shown"): the line tells the gain or the loss in seconds and who it is on, never the cards behind it */
  var sec=dA;
  if(kind==="T") t="Gaining on the pack";
  else if(kind==="t") t="Losing ground";
  else if(kind==="W") t="A big gain";
  else if(kind==="w") t="A big loss";
  else if(kind==="C") t="Chasing "+nm(tgt)+": gaining";
  else if(kind==="c") t="Chasing "+nm(tgt)+": losing ground";
  else if(kind==="e") t="Chasing "+nm(tgt)+": even";
  else if(kind==="A") t=ahead<0?"Leading":"Riding alone";
  if(t==null) return null;
  var chase=kind==="C"||kind==="c"||kind==="e", same=chase&&ahead===tgt;   /* (a chase line names the man already: "Chasing #33 Name: gaining · -0.1 s on #33 Name" said it twice, and a minus on "gaining") */
  if(chase&&sec!=null&&((kind==="C"&&sec<0)||(kind==="c"&&sec>0))) return { kind:kind, text:t, sec:sec, ahead:ahead, b:b };
  return { kind:kind, text:t+(sec!=null&&Math.abs(sec)>=0.05?" · "+(sec>0?"+":"-")+sx(sec)+(ahead>=0&&!same?" on "+nm(ahead):""):""), sec:sec, ahead:ahead, b:b };
}
function fmtRace(msv){ var T=TM(); return T&&T.fmtRace?T.fmtRace(msv):String(msv); }
/* the race clock head of the tower (plan 6.2): "12:40 + 1 lap" counting down a timed race, "TIME'S UP · last lap", "2 LAPS TO GO", "LAST LAP", "Lap 7 of 20" */
function clockHead(G,t){
  var tm=G.tm; if(!tm) return "";
  if(tm.flag!=null&&t>=tm.flag) return "Checkered flag";
  var lead=-1, best=-1; for(var s=0;s<G.n;s++){ var R=tm.r[s]; if(R.dnf&&t>=R.dnf.t) continue; var pr=progressAt(G,s,t); if(pr>best){ best=pr; lead=s; } }
  var lap=Math.max(1,Math.floor(best)+1);
  if(tm.white!=null&&t>=tm.white) return "Last lap";
  if(tm.two!=null&&t>=tm.two) return "2 laps to go";
  if(tm.fmt){
    var left=tm.fmt.min*60000-t;
    if(left>0){ var sec=Math.ceil(left/1000), m=Math.floor(sec/60), ss=sec-m*60; return m+":"+(ss<10?"0":"")+ss+" + "+tm.fmt.plus+(tm.fmt.plus>1?" laps":" lap"); }
    if(rankOn(G)&&tm.Lf!=null){ var nl=Math.max(1,tm.Lf-lap+1), pl=tm.fmt.plus|0; return nl===1?"Time! One last round":nl===pl+1&&pl===1?"Time! This lap, then one last round":"Time! "+nl+" laps to go"; }   /* (the CEO: "everybody plays one last round"; the real format's laps after the clock) */
    return "Time's up · "+(tm.Lf!=null?Math.max(0,tm.Lf-lap+1)+(tm.Lf-lap+1===1?" lap":" laps")+" to go":"the leader's next line");
  }
  return "Lap "+Math.min(lap,tm.L)+" of "+tm.L;
}
/* "X wins" / "X wins with 64 cards" for the checkered flag's banner (a race ranked by cards names the cards held: brief-47 E) */
function flagText(G,s,name){ return name+" wins"; }   /* (fix19: no cards held in the flag's words) */
/* the banner of the timed race's end (the page, the Party TV): [title, text] */
function timeBanner(G,e){
  if(rankOn(G)) return ["Time!",e.plus>1?e.plus+" more laps: the places at the flag are the result":"One last round: the places at the flag are the result"];
  return ["Time's up!",e.plus>1?e.plus+" more laps after the leader's next line":"One more lap: the white flag at the leader's next line"];
}
/* a model event as a log line (the page's track events): null = nothing worth a line */
function eventLine(G,e,nameOf,me){
  var nm=nameOf||function(x){ return "#"+(x+1); }, human=me||function(){ return false; };
  switch(e.e){
    case "timeup": if(rankOn(G)) return "Time! "+(e.plus>1?e.plus+" more laps":"One last round")+" after the leader's next line: the places when the flag falls are the result."; return "Time's up! "+(e.plus>1?e.plus+" more laps":"One more lap")+" after the leader's next line.";
    case "twotogo": return "Two laps to go.";
    case "lastlap": return "White flag: last lap!";
    case "flagfall": return e.s>=0?"Checkered flag! "+nm(e.s)+" wins.":"Checkered flag!";
    case "chase": return human(e.s)?nm(e.s)+" is reeling in "+nm(e.d)+".":null;
  }
  return null;
}

/* ================= THE ANNOUNCERS' BRIDGE (part 1 of the plan's push order: the booth is taught about beats in part 2) =================
   The commentator (announce.js) was written for one battle a lap: a lap starts with its cards ("reveal" w 0), its story is planned when the lap's result
   is in ("win" / "next" / "flag"), and it reads the per-lap record G.tm.laps. Until it learns the beats, a beat race is fed to it LAP-SHAPED, so it keeps
   talking and never says a wrong thing: the lap starts at the leader's own line on the race clock (bridge.lap), a crash is fed as the bike goes down
   (bridge.down), a pass for the lead as it happens (bridge.lead), the checkered flag at the winner's line (bridge.flag); each beat's war calls, outs and
   the start come with the beat (bridge.beat). The lap numbers it hears end exactly at its own count of laps (a timed race finds its laps on the clock:
   until it knows them, the lap it hears stops 2 short of its count, so the white flag and "2 to go" are never early). G.tm.laps is kept for it as a
   NON-enumerable record (never saved; rebuilt from the last beats after a reload): the passes of each lap. */
function lapsRec(G){
  var tm=G.tm; if(!tm) return [];
  if(!tm.laps){ try{ Object.defineProperty(tm,"laps",{ value:[], writable:true, configurable:true, enumerable:false }); Object.defineProperty(tm,"lapsK",{ value:0, writable:true, configurable:true, enumerable:false }); }catch(e){ return []; } }
  tm.ev.forEach(function(b){ if(b.k<=tm.lapsK) return; tm.lapsK=b.k;
    b.ev.forEach(function(e){ if(e.e!=="pass") return; var L=null; for(var i=0;i<tm.laps.length;i++) if(tm.laps[i].k===e.lap){ L=tm.laps[i]; break; }
      if(!L){ L={ k:e.lap, ev:[] }; tm.laps.push(L); tm.laps.sort(function(a,c){ return a.k-c.k; }); if(tm.laps.length>4) tm.laps.shift(); }
      L.ev.push({ e:"pass", k:e.lap, a:e.a, d:e.d, at:e.at, pos:e.pos, crash:e.crash||0 }); }); });
  return tm.laps;
}
function bridge(){
  var st={ b:0, held:{}, flagged:false };
  function synth(G,k){   /* the lap number the booth hears for the leader's lap k (its own count of laps = the race's o.len) */
    var tm=G.tm, len=Math.max(1,G.o.len|0), known=!tm.fmt||tm.Lf!=null;
    return known?k+(len-tm.L):Math.min(k,Math.max(1,len-2));
  }
  function cardsNow(G){ var L0=G.lastLap, out=[]; if(L0&&L0.c) Object.keys(L0.c).forEach(function(x){ out.push({ s:+x, c:L0.c[x] }); }); return out; }
  var KEEP={ race:1, gate:1, holeshot:1, war:1, kitty:1, out:1, short:1, deadlock:1, raceDone:1, roundDone:1, seasonOver:1, pileup:1 };
  return {
    /* a beat's events (the drop's included): what the booth hears now. The drop: lap 1 starts with the gate's cards and its story (the holeshot) is planned */
    beat:function(G,ev){
      var out=[], gate=false, R=G.race||G; if(!R||!R.tm) return ev;
      lapsRec(R);
      /* the fast hands (a hand is a tenth of the old beat): the booth hears what it heard before, not ten times as much: one hand's cards in BN, and a war only when it is a double war or the
         last war it heard was BN hands ago (a war and its cards, its table's cards, pass or stay together) */
      var fast=fastOf(R.tm), BN=fast?(R.tm.P.BN||8):1, pass={}, anyW=false, takeCards=true;
      if(fast){
        takeCards=ev.some(function(e){ return e.e==="reveal"&&e.w===0&&e.b===1; })||(st.sb==null||(R.battle-st.sb)>=BN);
        if(takeCards) st.sb=R.battle;
        (ev||[]).forEach(function(e){ if(e.e==="war"&&(e.n>=3||st.sw==null||(R.battle-st.sw)>=2*BN)){ pass[e.tab]=1; anyW=true; } });
        if(anyW) st.sw=R.battle;
      }
      (ev||[]).forEach(function(e){
        if(e.e==="gate") gate=true;
        if(e.e==="reveal"&&e.w===0){ if(e.b===1){ out.push(e); st.b=1; } else if(takeCards) out.push({ e:"reveal", w:1, cards:e.cards.map(function(x){ return { s:x.s, c:x.c, held:false }; }), beat:e.b }); return; }
        if(fast&&((e.e==="reveal"&&e.w>0)||e.e==="war")&&!pass[e.tab]) return;
        if(fast&&e.e==="kitty"&&!anyW) return;
        if(e.e==="reveal"&&e.w>0){ out.push(e); return; }
        if(e.e==="crash"){ if(e.pile) return; (st.held[e.s]=st.held[e.s]||[]).push(e); return; }   /* (fed as the bike goes down: bridge.down; the gate-drop pile-up is no war crash: its own event, below) */
        if(e.e==="pileup"){ st.pile=e; return; }   /* (the CEO's gate-drop pile-up: fed as its first bike goes down, bridge.down; the booth's own call for it comes with part 2) */
        if(e.e==="crashCards"){ st.gain=(st.gain|0)+e.n; return; }
        if(KEEP[e.e]) out.push(e);
      });
      if(gate) out.push({ e:"next", b:2 });   /* the start's story (the holeshot, the first order) */
      return out;
    },
    /* the leader starts lap k on the race clock */
    lap:function(G,k){ var R=G.race||G; if(!R||!R.tm||k<2||st.flagged) return []; lapsRec(R); var b=synth(R,k); if(b<=st.b) return []; st.b=b; return [{ e:"reveal", w:0, b:b, cards:cardsNow(R) },{ e:"next", b:b+1 }]; },
    /* rider s goes down (a remount or out) on the race clock: the crash call lands with the picture */
    down:function(G,s){ var R=G.race||G, q=st.held[s], pl=[]; if(!R||!R.tm) return []; if(st.pile&&st.pile.seats.indexOf(s)>=0){ pl.push(st.pile); st.pile=null; } if(!q||!q.length) return pl; st.held[s]=[]; var out=pl.concat(q); if(st.gain){ out.push({ e:"crashCards", s:-1, n:st.gain }); st.gain=0; } out.push({ e:"next", b:st.b+1 }); return out; },
    /* a pass for the lead on the race clock */
    lead:function(G,a,d){ var R=G.race||G; if(!R||!R.tm||st.flagged) return []; lapsRec(R);
      if(fastOf(R.tm)){ var BN=R.tm.P.BN||8; if(st.sl!=null&&R.battle-st.sl<2*BN) return []; st.sl=R.battle; }   /* (fast hands: the order at the top changes every few seconds; the booth hears of a change for the lead at most once in 2 x BN hands) */ return [{ e:"lead", s:a, from:d },{ e:"next", b:st.b+1 }]; },
    /* the checkered flag at the winner's line: the order on the tower now (the riders in, then the rest by distance) */
    flag:function(G,t){ var R=G.race||G; if(!R||!R.tm||st.flagged) return []; st.flagged=true; var rows=tower(R,t); return [{ e:"flag", why:"flag", b:R.tm.L, order:rows.map(function(r){ return r.s; }) }]; },
    /* the race's last batch (the last rider in): the result, never a second flag */
    end:function(G,ev){ return (ev||[]).filter(function(e){ return e.e!=="flag"&&e.e!=="win"&&e.e!=="reveal"&&e.e!=="acted"&&e.e!=="crash"&&e.e!=="crashCards"; }); },
    state:function(){ return st; }
  };
}

var MX_Beat={ togo:togo, FEW:FEW, RVS:RVS, fallDue:fallDue, xAt:xAt, whyOf:whyOf, whyNow:whyNow, armed:armed, orderAt:orderAt, paceOf:paceOf, hu:hu, fast:fastOf, handWord:handWord, D:D, U:U, HAND_MS:HAND_MS, START_MS:START_MS, LOCK_MS:LOCK_MS, PACE:PACE, dOf:dOf, w1Of:w1Of, lkOf:lkOf, winLen:winLen, BASE:BASE, CLS:CLS, bridge:bridge, lapsRec:lapsRec, classOf:classOf, era:era, ratio:ratio, cardsFor:cardsFor, fmtOf:fmtOf, handQ:handQ, init:init, tables:tables, chases:chases, beat:beat, complete:complete,
  standings:standings, result:result, tower:tower, progressAt:progressAt, timeAt:timeAt, stateAt:stateAt, intervalAt:intervalAt, walker:walker, leaderLine:leaderLine, clockLimit:clockLimit,
  nextLock:nextLock, winAt:winAt, packet:packet, events:events, knotsOf:knotsOf, advance:advance, adopt4:adopt4, holdWindow:holdWindow, crashOn:crashOn, yellowWindows:yellowWindows,
  lapStats:lapStats, beatLine:beatLine, clockHead:clockHead, eventLine:eventLine, timeBanner:timeBanner, flagText:flagText, rankOn:rankOn, cmpRank:cmpRank, rankOrder:rankOrder };
MX.Beat=MX_Beat;
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Beat;
})(typeof window!=="undefined"?window:globalThis);
