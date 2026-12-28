/* MOTOCROSS WAR — WHY A RIDER GOES DOWN (MXWar.Causes; brief 98). Pure, no DOM. Node: module.exports = MXWar.Causes; browser: window.MXWar.Causes (after course.js, before a race is made).
   The CEO, 2026-12-23: "For a rider to crash there had to be a reason, landing the jump wrong, over gasing a jump and landing hard, hitting the whoops wrong, crashing into another rider (possible on turns or [if they are]
   bunched up, could take out multiple riders) hitting a bad rut".
   ONE LIST for the model (race.js: a planned fall waits for a rider who is at such a place), the picture (race3d.js: the seconds before the fall show the mistake, r3d-crash.js the matching fall) and the words (announce.js, the race's log).
     over     too much gas up the face: higher and further than the jump was made for, past the down slope, down hard on the flat
     short    came up short: the rear wheel hits the edge of the landing, the back kicks up
     nose     the front drops in the air: down on the front wheel and over the bars
     crook    kicked sideways off the lip: crossed up in the air, lands sideways
     whoops   the front wheel drops into a hole between two whoops
     swap     the back end swaps from side to side in the whoops, wider every time, until it spits him off
     rut      a bad rut in a turn: the front wheel drops in and the bars snap
     hot      into the turn too fast: the front pushes wide and lets go, or the back comes round
     contact  into another rider who really is beside him (a turn, its braking zone, the bunch of the first turn)
   places(C, t1) reads the built course (Course.build) and says where each can happen: [[mask, a, b, c, d, a1, b1, c1, d1], ...]: mask = the causes this place can have (bit i = LIST[i]), a..b = where the fall can start and c..d = where the
   bike can come to rest, as shares of a flying lap's TIME (what the beat model counts in: beat.js) in 1/100000; a1..d1 = the same place on lap 1 (its own shares, race3d.js tauPr; -1: lap 1 does not pass it at racing speed). The race keeps
   the list (G.tm.hz): it is what its falls are chosen from, so the TV, a phone and a picked-up race agree. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Causes) return;
var LIST=["over","short","nose","crook","whoops","swap","rut","hot","contact"], IX={}, U=100000, G=9.81; LIST.forEach(function(k,i){ IX[k]=i; });
function CO(){ return MX.Course||(typeof require==="function"?require("./course.js"):null); }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function sst(a,b,x){ var t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); }
/* the road a falling bike slides before it lies still, for the speed v: the shortest and the longest the picture can show (race3d.js livePlanOf brakes it by 3.2 to 8.5 m/s2) */
function slide(v){ return [Math.max(3.4,v*v/15),clamp(v*v/7.4,4.4,38)]; }
function places(C,t1){
  var Co=CO(); if(!Co||!C||!(C.Tlap>0)) return null;
  var L=C.L, T=C.Tlap, ds=C.ds, N=C.N, out=[], i, T1=C.T1, th=clamp(Co.tOfD(C,C.hsD),0.05*T1,0.6*T1), t=t1>0&&t1<0.62?t1:0.12, s2=(T1-th)/(1-t);
  function wr(s){ return Co.wrap(C,s); }
  function ph(s){ var k=Math.floor(s/L); return k+Co.tAt(C,s-k*L)/T; }
  function vs(s){ return Co.vAt(C,wr(s)); }
  function g0(s){ var f=wr(s)/ds, a=Math.floor(f), t=f-a, b=(a+1)%N; a%=N; return (C.y[a]+C.F[a])*(1-t)+(C.y[b]+C.F[b])*t; }   /* (the middle of the lane, from the course's own numbers: the 3D page's ground() has the ruts in it) */
  function ph1(D){ var x=Co.tOfD(C,D); return Math.round((x<=T1?t+(x-th)/s2:1+(x-T1)/T)*U); }   /* (race distance -> the model's progress on lap 1) */
  function add(ks,a,b){ var va=slide(vs(a))[0], vb=slide(vs(b))[1], m=0, D=Co.dInLap(C,1,a), e; ks.forEach(function(k){ m|=1<<IX[k]; });
    e=[m,Math.round(ph(a)*U),Math.round(ph(b)*U),Math.round(ph(a+va)*U),Math.round(ph(b+vb)*U),-1,-1,-1,-1];
    if(D!=null){ var p=ph1(D); if(p>(t+0.05)*U&&Co.vOfD(C,D)>0.75*vs(a)){ e[5]=p; e[6]=ph1(D+b-a); e[7]=ph1(D+va); e[8]=ph1(D+b-a+vb); } }
    out.push(e); }
  /* ---- the jumps ---- */
  var fly=[];
  (C.arcs||[]).forEach(function(A){ var D=A.b-A.a; fly.push([A.a-1.5,A.b+1.5]);
    if(D<8.5||A.kind==="drop"||!(A.vx>5)) return;
    var v=A.vx, sl=(g0(A.b+0.9)-g0(A.b-0.9))/1.8, air=D/v;
    /* over: the furthest hard landing he can reach with a take-off a rider could still make: down on the flat, or low on the slope */
    if(A.kind!=="stepup"&&air>0.6){ var lim=Math.min(0.92,Math.max(A.tan*1.55+0.10,0.5)), base=v*(sl-A.land), best=null, x, d, e;
      for(e=Math.max(3.2,0.15*D);e<=Math.min(13,0.45*D+1);e+=0.5){ d=D+e; var dy=g0(A.a+d)-A.ya, tn=dy/d+G*d/(2*v*v); if(tn>lim) break;
        var ok=true; for(x=2;x<d-1.4;x+=1) if(A.ya+x*tn-G*x*x/(2*v*v)<g0(A.a+x)+0.05){ ok=false; break; } if(!ok) break;
        var s2=(g0(A.a+d+0.9)-g0(A.a+d-0.9))/1.8, hit=v*(s2-(tn-G*d/(v*v))); if(s2>0.22) break;
        if(hit>base+2.2&&hit>5&&tn>A.tan+0.08&&(!best||hit>best[1]+0.15)) best=[A.a+d,hit]; }
      if(best) add(["over"],best[0],best[0]); }
    /* short: the edge the landing slope starts from (the last high point before the touch); a step-up: the edge of its top */
    var k0=null, gm=-1e9, s; for(s=Math.max(A.a+3.5,A.b-6);s<=A.b+0.6;s+=0.25) gm=Math.max(gm,g0(s));
    if(A.kind==="stepup"){ for(s=A.a+2;s<=A.b+0.6;s+=0.25) if(g0(s)>=gm-0.08){ k0=s; break; } if(k0!=null) k0=Math.min(k0,A.b-0.9); }
    else if(sl<-0.07){ for(s=A.b+0.6;s>=Math.max(A.a+3.5,A.b-6);s-=0.25) if(g0(s)>=gm-0.05){ k0=s-0.3; break; } }
    if(k0!=null&&A.b-k0>=0.7&&k0-A.a>=4.5) add(["short"],k0,k0);
    if(air>0.62) add(air>0.8?["nose","crook"]:["nose"],A.b,A.b); });
  function inAir(s){ s=wr(s); for(var q=0;q<fly.length;q++){ var x=wr(s-fly[q][0]); if(x<=fly[q][1]-fly[q][0]) return fly[q][1]-fly[q][0]-x; } return -1; }   /* (metres left of the flight he is in here, -1: on the ground) */
  /* ---- the whoops ---- */
  var wh=[];
  (C.feats||[]).forEach(function(f){ if(f.k!=="whoops") return; wh.push([f.from,f.to]); var c=f.crests||[], n=c.length; if(n<5||(f.h||0)<0.3||vs(c[2][0])<6.5) return; add(["whoops","swap"],c[n>=7?3:2][0],c[n-2][0]); });
  function inWh(s){ s=wr(s); for(var q=0;q<wh.length;q++) if(wr(s-wh[q][0]+1)<=wh[q][1]-wh[q][0]+2) return true; return false; }
  /* ---- the turns: every stretch tighter than 34 m that turns the bike by 30 degrees and more ---- */
  var on=new Array(N), st=-1; for(i=0;i<N;i++) on[i]=Math.abs(C.k[i])>=1/34; for(i=0;i<N;i++) if(!on[i]){ st=i; break; }
  if(st>=0) for(i=0;i<N;){ var a=(st+i)%N; if(!on[a]){ i++; continue; }
    var sg=C.k[a]>0?1:-1, m=0, ang=0, km=0, ka=0; while(m<N&&(on[(a+m)%N]&&(C.k[(a+m)%N]>0?1:-1)===sg)){ var kk=Math.abs(C.k[(a+m)%N]); ang+=kk*ds; if(kk>km*1.02){ km=kk; ka=m; } m++; }
    i+=m; if(ang<0.52) continue;
    var c0=a*ds, ca=c0+Math.min(ka*ds,14), c1=c0+m*ds;
    var cut=function(p,q){ var r=p, e2; for(var z=0;z<4;z++){ e2=inAir(r); if(e2<0) break; r+=e2+0.8; } if(r>=q) return null; for(var y=q;y>r;y-=0.5) if(inAir(y)<0&&!inWh(y)) break; for(var w=r;w<=y;w+=1) if(inWh(w)||(w>r+1&&inAir(w)>=0)){ y=w-1; break; } return y-r>=1?[r,y]:null; };   /* (the piece of p..q that is on the ground and not in the whoops) */
    var h=cut(c0+1,Math.min(ca+4,c1)), co=cut(c0-9,Math.min(ca+4,c1));
    if(h){ var ks=[]; if(vs(h[0])>6.5) ks.push("hot"); if(km>=1/22) ks.push("rut"); if(ks.length) add(ks,h[0],h[1]); } if(co) add(["contact"],co[0],co[1]); }
  if(!out.length) return null;
  out.sort(function(x,y){ return x[1]-y[1]||x[0]-y[0]; });
  return out;
}
/* a number of a place (j = 1..4: a, b, c, d) as the model's position (units, laps x U) on lap n (1, 2, ...); null: not on lap 1 */
function xOf(e,j,n){ if(n<=1) return e[5]<0?null:e[j+4]; return (n-1)*U+e[j]; }
/* the race's log and the pages: what he did. o = the other rider's name (contact) */
var TOLD={over:"gives the jump too much gas and lands on the flat",short:"comes up short on the jump",nose:"lets the front drop and lands on the nose",crook:"gets crossed up in the air",whoops:"drops the front wheel in the whoops",swap:"swaps out in the whoops",
  rut:"catches a bad rut",hot:"goes into the turn too fast",contact:"tangles with another rider",pile:"runs into a bike on the ground"};   /* (pile: pileup.js; not in LIST: no place on the course has it) */
function told(why,o){ return why==="contact"&&o?"tangles with "+o:TOLD[why]||""; }
/* the same for a person who raced without a name ("You"): "You give the jump too much gas and land on the flat", never "You gives" */
var YOU={over:"give the jump too much gas and land on the flat",short:"come up short on the jump",nose:"let the front drop and land on the nose",crook:"get crossed up in the air",whoops:"drop the front wheel in the whoops",swap:"swap out in the whoops",
  rut:"catch a bad rut",hot:"go into the turn too fast",contact:"tangle with another rider",pile:"run into a bike on the ground"};
function toYou(t){ t=String(t); if(!/\bYou\b/.test(t)) return t; LIST.concat("pile").forEach(function(k){ t=t.split("You "+TOLD[k]).join("You "+YOU[k]); }); return t.replace(/\bYou tangles with\b/g,"You tangle with"); }
/* the same in a few words, for the rider's own line ("Down: a bad rut. Back on the bike in 6 s") */
var BRIEF={over:"too much gas on the jump",short:"came up short on the jump",nose:"landed on the front wheel",crook:"crossed up in the air",whoops:"lost the front in the whoops",swap:"swapped out in the whoops",rut:"a bad rut",hot:"too fast into the turn",contact:"contact with another rider",pile:"hit a bike on the ground"};
function brief(why,o){ return why==="contact"&&o?"contact with "+o:BRIEF[why]||""; }
/* number 8: THE WORDS SAY WHAT WAS SEEN. A planned touch can come out as a fall of his own in the 3D picture (the other rider was out of reach at that moment: race3d.js beginCrash): then the flag's line, the log, his own line and the phones say
   that, not "contact with #X". The page hands over its view once (MX.Causes.eyes = function(){ return the view or null }); seen(seat, t, back): the last fall of that seat the picture drew, from back ms before the race clock t to 1.5 s after it, when it has
   a reason: {why, o}, else null (no 3D picture, a fall that was not drawn: the model's word stands). now(G, seat, t) = beat.js whyNow with the picture's word over it */
function seen(s,t,back){ try{ var V=MX.Causes.eyes?MX.Causes.eyes():null, L=V&&V.crashes?V.crashes():null, i, f; if(!L) return null; for(i=L.length-1;i>=0;i--){ f=L[i]; if(f.s!==s) continue; var d=t-f.T*1000; return f.why&&d<(back||9500)&&d>-1500?{ why:f.why, o:f.o>=0?f.o:-1 }:null; } }catch(e){} return null; }
function now(G,s,t){ var w=MX.Beat&&MX.Beat.whyNow?MX.Beat.whyNow(G,s,t):null; return w?seen(s,t,48000)||w:null; }
/* the yellow flag's line, on the solo page and on the Party TV: why its riders are down, in a few words ("too fast into the turn"; several who went down against each other: "they touched"). by = their seats, t = the moment they went down (ms, the flag's own),
   nm(seat) = plate and name. "" = a race without reasons, or not one reason for all of them: the pages' own line then */
function flagWhy(G,by,t,nm){ var B=MX.Beat, tm=G&&G.tm, w=null, i, x; if(!B||!B.whyNow||!tm||tm.v!==4||!tm.hz||!by||!by.length) return "";
  for(i=0;i<by.length;i++){ x=now(G,by[i],t); if(!x||(w&&x.why!==w.why)) return ""; w=w||x; }
  return by.length>1&&w.why==="contact"?"they touched":brief(w.why,by.length<2&&w.o>=0&&nm?nm(w.o):""); }
/* the group a cause belongs to (the statistics, the cameras): landing | gas | whoops | rut | turn | contact */
var GROUP={over:"gas",short:"landing",nose:"landing",crook:"landing",whoops:"whoops",swap:"whoops",rut:"rut",hot:"turn",contact:"contact"};
/* how deep the ruts are for a share p of the round's program (0 = the first heat's gate .. 1 = the last flag): r3d-track.js nightLevels, the same curve without pow */
function wear(p){ p=clamp(p,0,1); return 0.12+1.08*p*(0.55+0.45*p); }
MX.Causes={LIST:LIST,IX:IX,U:U,places:places,xOf:xOf,told:told,TOLD:TOLD,toYou:toYou,brief:brief,BRIEF:BRIEF,flagWhy:flagWhy,seen:seen,now:now,eyes:null,GROUP:GROUP,wear:wear,slide:slide,sst:sst};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Causes;
})(typeof window!=="undefined"?window:globalThis);
