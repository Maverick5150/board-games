/* MOTOCROSS WAR - pileup.js: WHAT A FALL COSTS THE MEN BEHIND IT (2026-12-27; the CEO: "when there's a big pile up, the riders, they can't keep going fast ... they need to slow down, maneuver their way around on the ground ...
   Now if they hit another bike, they're gonna crash ... It's gonna slow them down."). THE MODEL'S HALF (the picture's is r3d-pile.js). Until now the men behind a fall lost nothing but the yellow flag's wink.
   (1) THE QUEUE. Who comes to a place where men and bikes lie on the road rides up at his pace, then rolls slowly past it, one behind the other: about a second and a half lost at one man, two and a half at four, and nobody is past the last of them sooner than
       the gap allows (0.1 to 0.5 s behind the one before him: the more men lie there and the fuller the field, the longer), so the last ones of a first turn wait for all the others. Less: a cool head, the good side, a fall that happens right before his wheels (he is by it before it lies
       across the road) or that he has seen for seconds. He creeps from the end of the column (1.5 m a man) at one slow speed to the far side of the last body and is there at his turn: the picture can do exactly that, so it and the tower stay together.
       R.ps: [[from, to (ms), speed (units a ms), the place, its first fall], ...] (beat.js cuts it out of his riding, r3d-pile.js knows from it whose turn is first), tm.pq: the places [[where (units), first fall (ms), the last turn given (ms), first body, last body], ...].
   (2) ONE MORE DOWN. Now and then a man who comes first to a fall does not get it stopped and goes down over the bikes that lie there (why "pile", with the man whose bike it is). He is the next fall the race has planned (tm.fp, never one that ends a race), so
       a race has as many falls as before.
   Decided once for each man and fall from the race's own seed (Beat.hu: the TV, the phones, a replay agree); a race made without it, or saved before, has no tm.pv and rides as it did; a season saved before has no key (o.piles) = off. ES5. */
(function(root){
"use strict";
var MX=root.MXWar=root.MXWar||{}, U=100000;
function req(p){ try{ return typeof require==="function"?require(p):null; }catch(e){ return null; } }
function BT(){ return MX.Beat||req("./beat.js"); }
var K={
  c:[1.4,1.7,2.1,2.5], luck:0.25, max:14000, min:200,                                 /* s lost by whoever comes first to one, two, three, four men on the ground; so much of it more or less by the side he picks; ms: the most, the least */
  h:[0.10,0.16,0.32,0.42,0.48], hf:[0.10,0.12,0.22,0.38,0.50],                        /* s from one man to the next past none, one, ... four of them; the same in a full field of 40: they stand in each other's way */
  m:78, lead:[10,4.5,6,7.5], past:[5,3.5,4,4.5], row:1.5,                             /* ms of riding a metre; m: he shuts the gas so far before the first of them (one, two, three, four and more), rolls so far past the last; a man in the column */
  rad:1700, tog:12000, out:30000, up:1700, late:100,                                  /* ms: falls this near one another, and within so long, are one place; a bike whose rider is out lies this long; the last of a hold he is off the road already; a man goes down where he comes to rest: whoever gets there this long after him was behind him */
  men:30,                                                                               /* the model's half counts in a field of up to so many (the stadium's 22; the 40 outdoors: not yet) */
  hit:0.05, one:2, tail:260, short:170 };                                             /* the chance to run into it (a man, one fall, seen for two seconds, an average head); at most so many at one place; ms to the man on whose wheel he sits; ms: he comes to rest this far before the bike he runs into (2 m) */
function on(G,n){ return !!(G&&G.o&&G.o.piles==="on"&&!(n>K.men)); }
function tune(o){ for(var k in o) K[k]=o[k]; }
function skill(G,s){ var C=G.tm.rc, b=C&&C.b&&C.b[s], rt=G.r[s].rt; return b?(b[2]+b[3])/200:rt!=null?0.3+0.5*rt:0.5; }   /* 0..1 */
function ph(d){ return d-U*Math.round(d/U); }
/* the falls that lie on the road between S and E: [[x (units), from, to, seat, why], ...]; crash: the falls of this very hand (beat.js), at(s): where that man goes down */
function falls(G,S,E,crash,at){ var tm=G.tm, L=[], s, i;
  for(s=0;s<G.n;s++){ var R=tm.r[s]; for(i=R.hold.length-1;i>=0&&i>=R.hold.length-3;i--){ var h=R.hold[i]; if(h[1]-K.up>S-1500&&h[0]<E) L.push([h[2],h[0],h[1]-K.up,s,h[3]||""]); }
    if(R.dnf&&R.dnf.why==="crash"&&R.dnf.x!=null&&R.dnf.t+K.out>S-1500&&R.dnf.t<E) L.push([R.dnf.x,R.dnf.t,R.dnf.t+K.out,s,R.dnf.cz?R.dnf.cz[0]:""]);
    if(crash&&crash[s]){ var c=crash[s]; L.push([at(s),c.tc,c.kind==="out"?c.tc+K.out:c.tc+c.H-K.up,s,c.why||""]); } }
  return L.sort(function(a,b){ return a[1]-b[1]||a[3]-b[3]; }); }
/* ---- the turns at one place ----
   q the place, M the men who come to it, in the order they would be past it: {s, k: his head 0..1, n: how many he meets, t0: level with the first of them, f0: that one's fall (ms), tn: the last fall before he is there, t: past the last of them as he rides now (ms), o: the place on his own road,
   lo, hi: the first and the last of them there, x(t): where he is (S <= t <= E)}, B the falls there (falls()), H: s from one man to the next (K.h, K.hf), u: units a metre, w: the end of the column (x at t with speed v, until t1; from the place) or null, give(m, ta, p, v): from ta until p he rolls at v
   (v 0: he loses nothing worth it). Stops at the first who does not get to the column in this hand: he and the ones after him are asked in the next. */
function lead(n,a){ return a[Math.min(a.length,Math.max(1,n))-1]; }
function lie(B,t){ var n=0; B.forEach(function(f){ if(f[1]<=t&&f[2]>t) n++; }); return n; }
function turns(cs,q,M,B,H,u,S,E,w,give){ var id=Math.round(q[1]/10)&65535, i, z;
  for(i=0;i<M.length;i++){ var m=M[i], n=Math.min(4,m.n), c=0, p, ta, L1=m.lo-u*lead(n,K.lead), last=q[2];
    var before=function(t){ var y=L1; if(w&&t<w.t1) y=Math.min(y,m.o+w.x+w.v*(t-w.t)-u*K.row); return m.x(t)-y; };
    if(before(S)>=0) ta=S; else { if(before(E)<0) return; var a=S, b=E; for(z=0;z<24;z++){ var h=(a+b)/2; if(before(h)<0) a=h; else b=h; } ta=b; }
    ta=Math.ceil(Math.max(ta,m.f0)); if(ta>=E) return;
    var g=(1-K.luck+2*K.luck*BT().hu(cs,m.s,id,342))*(1.15-0.3*m.k);
    if(n){ c=1000*lead(n,K.c)*g; if(m.t0-m.tn<600) c*=0.5; else if(m.t0-m.tn>6000) c*=0.8; }
    var xa=m.x(ta), xb=m.hi+u*lead(n,K.past); p=m.t+c;
    if(last>0) p=Math.max(p,last+1000*H[Math.min(4,lie(B,Math.max(last,m.t)))]); p=Math.min(p,m.t+K.max); if(last>0) p=Math.max(p,last+80); p=Math.round(p); q[2]=p;
    if(p-m.t<K.min||p<ta+100){ give(m,ta,p,0); continue; }
    var v=Math.round(1e6*(xb-xa)/(p-ta))/1e6; give(m,ta,p,v); w={x:xa-m.o,v:v,t:ta,t1:p}; } }
/* ---- one hand of the model (beat.js, as soon as everybody has his plan): plan(s): his plan again, now with his turn in it ---- */
function queue(G,act,PL,X0,S,E,crash,planX,plan){ var tm=G.tm, u=K.m*U/(tm.p*1000), rad=K.rad*U/(tm.p*1000), i, P=tm.pq||(tm.pq=[]);
  var L=falls(G,S,E,crash,function(s){ return planX(PL[s],crash[s].tc); });
  L.forEach(function(f){ var q=null; for(i=P.length-1;i>=0&&!q;i--) if(Math.abs(ph(P[i][0]-f[0]))<rad&&f[1]-P[i][1]<K.tog&&f[1]>=P[i][1]) q=P[i]; if(!q) P.push(q=[Math.round(f[0]-U*Math.floor(f[0]/U)),f[1],0,0,0]);
    var d=Math.round(ph(f[0]-q[0])); if(d<q[3]) q[3]=d; if(d>q[4]) q[4]=d; f[5]=q; });
  tm.pq=P=P.filter(function(q){ return q[2]>S||L.some(function(f){ return f[5]===q; }); });
  P.forEach(function(q){ var B=L.filter(function(f){ return f[5]===q; }), M=[], w=null, wt=0, again={};
    /* somebody goes down in this hand before men who have their turn already: they are asked again */
    B.forEach(function(f){ if(f[1]<S||f[1]>=q[2]) return; var top=0; act.forEach(function(s){ var R=tm.r[s], l=R.ps&&R.ps[R.ps.length-1]; if(!l||l[3]!==q[0]||l[4]!==q[1]||crash[s]) return; if(l[1]<=f[1]||ph(planX(PL[s],Math.min(E,f[1]))-f[0])>0){ if(l[1]>top) top=l[1]; return; } if(l[0]>=S) R.ps.pop(); else l[1]=S; again[s]=1; plan(s); }); if(top<q[2]) q[2]=Math.max(top,1); });
    act.forEach(function(s){ var R=tm.r[s], pl=PL[s], x0=X0[s], o=x0+ph(q[0]-x0), xE=planX(pl,E), v=(xE-planX(pl,E-200))/200, l=R.ps&&R.ps[R.ps.length-1]; if(!(v>1e-9)) v=Math.max(1e-9,pl.v);
      if(l&&l[3]===q[0]&&l[4]===q[1]&&!again[s]){ if(l[1]>S&&l[1]>wt){ wt=l[1]; w={x:x0-o,v:l[2],t:S,t1:l[1]}; } return; }   /* (he has had his turn) */
      if(crash[s]||R.fin||!(pl.riding>0||pl.fw)||l&&l[1]>=E||R.pb&&R.pb[0]===q[0]&&R.pb[1]===q[1]) return; if(o+q[4]<=x0||o+q[3]-x0>v*(E-S+4000)) return;
      if(R.hold.some(function(h){ return h[1]>S-15000&&Math.abs(ph(h[2]-q[0]))<rad; })) return;   /* (he lay there himself) */
      var at=function(X){ if(X>=xE) return E+(X-xE)/v; var a=S, b=E, z; for(z=0;z<24;z++){ var h=(a+b)/2; if(planX(pl,h)<X) a=h; else b=h; } return b; };
      var m={ s:s, k:skill(G,s), n:0, t0:1e12, f0:1e12, tn:0, t:0, o:o, lo:1e12, hi:-1e12, x:function(t){ return planX(pl,t); } };
      B.forEach(function(f){ var X=x0+ph(f[0]-x0); if(X<x0) return; var t=at(X); if(t<=f[1]+K.late||t>=f[2]) return; m.n++; if(t<m.t0) m.t0=t; if(f[1]<m.f0) m.f0=f[1]; if(X<m.lo) m.lo=X; if(X>m.hi) m.hi=X; });
      if(m.n){ B.forEach(function(f){ if(f[1]<=m.t0&&f[1]>m.tn) m.tn=f[1]; }); m.t=at(m.hi+u*lead(m.n,K.past)); }
      else { m.lo=o+q[3]; m.hi=o+q[4]; m.t0=m.t=at(m.hi+u*lead(1,K.past)); m.f0=S; if(!(q[2]>m.t)) return; }   /* (nobody lies there any more, but they still wait) */
      M.push(m); });
    if(!M.length) return; M.sort(function(a,b){ return a.t-b.t||a.s-b.s; });
    turns(G.cs,q,M,B,G.n>30?K.hf:K.h,u,S,E,w,function(m,ta,p,v){ var R=tm.r[m.s], l=R.ps&&R.ps[R.ps.length-1]; if(v>0&&l&&l[1]>ta) ta=l[1];
      if(!(v>0)||ta>=p){ R.pb=[q[0],q[1]]; return; } (R.ps||(R.ps=[])).push([ta,p,v,q[0],q[1]]); if(R.ps.length>3) R.ps.shift(); plan(m.s); }); }); }
/* the parts of [S, E) in which he creeps: [[from, to, units a ms], ...] or null */
function parts(R,S,E){ var o=null, i; for(i=0;i<R.ps.length;i++){ var q=R.ps[i], a=Math.max(S,q[0]), b=Math.min(E,q[1]); if(b>a) (o||(o=[])).push([a,b,q[2]]); } return o; }
/* he goes down himself while he creeps: it ends there */
function end(R,t){ for(var i=R.ps.length-1;i>=0;i--){ if(R.ps[i][0]>=t) R.ps.splice(i,1); else if(R.ps[i][1]>t) R.ps[i][1]=t; } }
function slow(R,t){ var l=R.ps&&R.ps[R.ps.length-1]; return !!(l&&l[0]<=t&&l[1]>t-1000); }
/* ---- one more down (race.js, before the hand is laid) ---- */
function hit(G,ev,fallNow){ var B=BT(), tm=G.tm, b=G.battle+1, S=B.winAt(tm,tm.k+1), E=S+B.winLen(tm,b), s, i, e=null, rad=K.rad*U/(tm.p*1000); if(b<2||tm.flag!=null||!tm.fp) return;
  for(i=0;i<tm.fp.length;i++) if(!tm.fp[i][4]&&!tm.fp[i][1]&&!tm.fp[i][6]){ e=tm.fp[i]; break; } if(!e) return;
  var L=falls(G,S,E,null); if(!L.length) return; var pf=tm.pf||[], run=[];
  for(s=0;s<G.n;s++) if(!G.r[s].out&&!G.r[s].fin&&!G.r[s].crashes&&B.stateAt(G,s,S)==="run"&&!slow(tm.r[s],S)&&!G.lap.cr.some(function(c){ return c.s===s; })&&!pf.some(function(p){ return p[0]===s||p[4]===s; })) run.push(s);
  for(i=0;i<run.length;i++){ s=run[i]; var x=B.xAt(G,s,S), v=(x-B.xAt(G,s,S-800))/800, f=null, t=0, n=0; if(!(v>1e-9)) continue;
    L.forEach(function(g){ var d=ph(g[0]-x), tg=S+d/v; if(d<0||tg<S+120||tg>=E-60||tg<g[1]+K.late||tg>=g[2]) return; n++; if(!f||tg<t){ f=g; t=tg; } }); if(!f) continue;
    if(tm.pq&&tm.pq.some(function(q){ return q[2]>t-K.tail&&Math.abs(ph(q[0]-f[0]))<rad; })) continue;   /* (the others stand before it: he rolls up behind them) */
    var last=L.reduce(function(a,g){ return Math.abs(ph(g[0]-f[0]))<rad&&g[1]<=t?Math.max(a,g[1]):a; },0), age=(t-last)/1000, id=Math.round(f[1]/10)&65535, wheel=run.some(function(o){ if(o===s) return false; var d=ph(B.xAt(G,o,S)-x)/v; return d>0&&d<K.tail; });
    if(age<0.45||L.filter(function(g){ return Math.abs(ph(g[0]-f[0]))<rad&&tm.ph&&tm.ph.some(function(q){ return q[0]===g[3]&&q[1]>b-12; }); }).length>=(n>2?K.one:1)) continue;
    var q=K.hit*(n>2?1.6:n>1?1.25:1)*(age<1.6?2.4:age<3.5?1.2:0.45)*(1.7-1.4*skill(G,s))*(wheel?1.5:1); if(B.hu(G.cs,s,id,343)>=q) continue;
    e[4]=b; e[5]="pile"; (tm.ph=tm.ph||[]).push([s,b]); fallNow(G,s,"remount",0,-1,-1,Math.min(0.6,e[2]),ev,{why:"pile",o:f[3],xs:Math.max(Math.round(x+v*60),Math.round(x+v*(t-S-K.short))),xf:null,dl:0}); return; } }   /* (one man a hand; a reason of its own, causes.js: he runs into a bike on the ground: nobody touched him, no bad blood, rivals.js; xf null: no place of its own) */
MX.Pile={K:K,tune:tune,on:on,falls:falls,turns:turns,queue:queue,parts:parts,end:end,slow:slow,hit:hit};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Pile;
})(typeof window!=="undefined"?window:globalThis);
