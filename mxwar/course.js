/* MOTOCROSS WAR 3D — the COURSE: a track layout turned into numbers (pure, no DOM, no three.js). Node: module.exports = MXWar.Course;
   browser: window.MXWar.Course. The 3D view (race3d.js) draws it and rides on it; tests check it in node.
   A LAYOUT (layouts.js) is a description, never a copied map: a closed centre-line (turtle segments: ["S", metres] straight,
   ["L"|"R", radius, degrees] a left / right arc; or spline points [x, z, y]) with a width, the start path from the gate to where it joins the
   loop, and FEATURES placed along the loop in metres from the finish line: whoops (a row of mounds), rhythm (mounds jumped in doubles and
   triples), jump (a face, a lip, a gap or a table, a landing), step (step-up / step-down), sand, rollers, hill (outdoor elevation is in the
   spline's y). Units are metres and seconds; y is up; the heading th runs from +x toward +z, so th growing is a RIGHT turn (seen from above
   with y up, +z is the rider's right when he rides +x).
   build(layout) -> C:
     C.L (lap length), C.n samples every C.ds metres: x z (centre-line), y (base elevation), th (heading), k (curvature, + = right turn),
     hw (half width), bank (berm height at the outside edge), F (feature height on the centre-line), sand (0..1);
     C.ground(s, lat) the dirt's height at loop distance s and lateral offset lat (+ = right); C.air(s) the jump arc {y, dy} or null;
     C.v / C.t the speed profile of a flying lap (m/s) and the time to each sample; C.Tlap;
     the start: C.S (the start path samples, same fields), C.join (loop s where the start path meets the loop), C.gateW, the lap-1 times;
     race distance D (gate = 0): C.atD(D, out) -> {onStart, s, lap} and C.tOfD / C.dOfT (the leader's clock), C.lapStartD(n).
   The speed profile is a lap-time simulation (corner speed from the radius and the berm, accelerate and brake limits, the exact take-off
   speed every jump needs to land where its landing is: ballistic, g = 9.81), so a stadium lap is about 50-60 s, an outdoor lap about 2 min.
   */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Course) return;
var PI=Math.PI, TAU=PI*2, G=9.81;
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function lerp(a,b,t){ return a+(b-a)*t; }
function sstep(a,b,x){ var t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); }
function hash(s){ var h=2166136261>>>0; s=String(s||""); for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; }
function rng(seed){ var t=seed>>>0; return function(){ t=(t+0x6D2B79F5)>>>0; var x=Math.imul(t^(t>>>15),t|1); x^=x+Math.imul(x^(x>>>7),x|61); return ((x^(x>>>14))>>>0)/4294967296; }; }

/* ---------------- a polyline from turtle segments or spline points ---------------- */
function turtle(x,z,th,path,step){
  var P=[[x,z,0]]; step=step||0.25;
  path.forEach(function(sg){
    var t=sg[0];
    if(t==="S"){ var n=Math.max(1,Math.ceil(sg[1]/step)), dx=Math.cos(th), dz=Math.sin(th); for(var i=1;i<=n;i++) P.push([x+dx*sg[1]*i/n,z+dz*sg[1]*i/n,0]); x+=dx*sg[1]; z+=dz*sg[1]; }
    else { var r=sg[1], a=sg[2]*PI/180, sgn=t==="R"?1:-1, cx=x+r*(-Math.sin(th))*sgn, cz=z+r*Math.cos(th)*sgn, n2=Math.max(2,Math.ceil(a*r/step));
      /* the centre is to the right (R) or left (L); the point turns about it */
      var a0=Math.atan2(z-cz,x-cx);
      for(var j=1;j<=n2;j++){ var aa=a0+sgn*a*j/n2; P.push([cx+r*Math.cos(aa),cz+r*Math.sin(aa),0]); }
      x=P[P.length-1][0]; z=P[P.length-1][1]; th+=sgn*a; }
  });
  return {P:P,x:x,z:z,th:th};
}
/* centripetal Catmull-Rom through closed (or open) control points [x, z, y] */
function spline(pts,closed,step){
  var out=[], n=pts.length, segs=closed?n:n-1;
  function pt(i){ if(closed) return pts[(i%n+n)%n]; return pts[clamp(i,0,n-1)]; }
  for(var i=0;i<segs;i++){
    var p0=pt(i-1), p1=pt(i), p2=pt(i+1), p3=pt(i+2);
    var d=Math.hypot(p2[0]-p1[0],p2[1]-p1[1]), m=Math.max(4,Math.ceil(d/(step||0.25)));
    for(var j=(i===0?0:1);j<=m;j++){ out.push(cr(p0,p1,p2,p3,j/m)); }
  }
  if(closed) out.pop();
  return out;
}
function cr(p0,p1,p2,p3,t){
  /* centripetal parameterisation (alpha 0.5): no cusps or loops in tight corners */
  function tj(ti,a,b){ var d=Math.hypot(b[0]-a[0],b[1]-a[1]); return ti+Math.sqrt(Math.max(1e-6,d)); }
  var t0=0, t1=tj(t0,p0,p1), t2=tj(t1,p1,p2), t3=tj(t2,p2,p3), u=lerp(t1,t2,t), r=[];
  for(var k=0;k<3;k++){
    var a0=p0[k]||0, a1=p1[k]||0, a2=p2[k]||0, a3=p3[k]||0;
    var A1=(t1-u)/(t1-t0)*a0+(u-t0)/(t1-t0)*a1, A2=(t2-u)/(t2-t1)*a1+(u-t1)/(t2-t1)*a2, A3=(t3-u)/(t3-t2)*a2+(u-t2)/(t3-t2)*a3;
    var B1=(t2-u)/(t2-t0)*A1+(u-t0)/(t2-t0)*A2, B2=(t3-u)/(t3-t1)*A2+(u-t1)/(t3-t1)*A3;
    r.push((t2-u)/(t2-t1)*B1+(u-t1)/(t2-t1)*B2);
  }
  return r;
}
/* resample a polyline every ds metres (closed: wraps), with the heading and a smoothed curvature */
function resample(P,closed,ds){
  var cum=[0], i;
  for(i=1;i<P.length;i++) cum.push(cum[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));
  var Ltot=cum[cum.length-1]+(closed?Math.hypot(P[0][0]-P[P.length-1][0],P[0][1]-P[P.length-1][1]):0);
  var n=Math.max(2,Math.round(Ltot/ds)), dsr=Ltot/n, X=new Float64Array(closed?n:n+1), Z=new Float64Array(X.length), Y=new Float64Array(X.length), j=0;
  var pts=closed?P.concat([P[0]]):P, cc=closed?cum.concat([Ltot]):cum;
  for(i=0;i<X.length;i++){
    var s=i*dsr; while(j<cc.length-2&&cc[j+1]<s) j++;
    var f=(s-cc[j])/Math.max(1e-9,cc[j+1]-cc[j]); f=clamp(f,0,1);
    X[i]=lerp(pts[j][0],pts[j+1][0],f); Z[i]=lerp(pts[j][1],pts[j+1][1],f); Y[i]=lerp(pts[j][2]||0,pts[j+1][2]||0,f);
  }
  var N=X.length, TH=new Float64Array(N), K=new Float64Array(N);
  for(i=0;i<N;i++){
    var a=closed?(i-1+N)%N:Math.max(0,i-1), b=closed?(i+1)%N:Math.min(N-1,i+1);
    TH[i]=Math.atan2(Z[b]-Z[a],X[b]-X[a]);
  }
  /* curvature from the heading change over +-2 m, then smoothed over +-3 m (berms and leans ease in and out) */
  var w=Math.max(1,Math.round(2/dsr));
  for(i=0;i<N;i++){
    var a2=closed?(i-w+N)%N:Math.max(0,i-w), b2=closed?(i+w)%N:Math.min(N-1,i+w), span=(closed?2*w:(b2-a2))*dsr;
    var d=TH[b2]-TH[a2]; while(d>PI) d-=TAU; while(d<-PI) d+=TAU; K[i]=span>0?d/span:0;
  }
  K=smooth(K,Math.max(1,Math.round(3/dsr)),closed);
  return {n:N,ds:dsr,L:closed?Ltot:Ltot,x:X,z:Z,y:Y,th:TH,k:K,closed:closed};
}
function smooth(A,w,closed){
  var N=A.length, out=new Float64Array(N), i, j;
  for(i=0;i<N;i++){ var s=0, c=0; for(j=-w;j<=w;j++){ var k=i+j; if(closed) k=(k%N+N)%N; else if(k<0||k>=N) continue; var wt=1-Math.abs(j)/(w+1); s+=A[k]*wt; c+=wt; } out[i]=s/c; }
  return out;
}

/* ---------------- features: the dirt's shape along the centre-line, and the arcs over it ---------------- */
/* a mound: up face from a to the top, a short flat top, the back down to b; h metres tall */
function mound(F,ds,s0,top0,top1,s1,h,shape){
  for(var s=s0;s<=s1;s+=ds*0.5){
    var y;
    if(s<top0) y=h*Math.pow(sstep(s0,top0,s),shape||1);      /* the face */
    else if(s<=top1) y=h;
    else y=h*sstep(s1,top1,s);                                   /* the back */
    put(F,ds,s,y);
  }
}
function put(F,ds,s,y){ var i=Math.round(s/ds); if(i>=0&&i<F.length&&y>F[i]) F[i]=y; }
/* a row of whoops at s: crest j at cr[j] = [s, h]; between two crests a raised cosine down to the trough half way and up again (each half its own crest's height), to the power
   0.85 (the round tops a little broader than the troughs); before the first crest it rises from the stretch's start a, after the last it comes down to its end b */
function whoopY(cr,a,b,s){
  var n=cr.length; if(!n||s<a||s>b) return 0;
  if(s<=cr[0][0]){ var u=(cr[0][0]-s)/Math.max(0.5,cr[0][0]-a); return cr[0][1]*Math.pow(0.5*(1+Math.cos(PI*Math.min(1,u))),0.85); }
  if(s>=cr[n-1][0]){ var u2=(s-cr[n-1][0])/Math.max(0.5,b-cr[n-1][0]); return cr[n-1][1]*Math.pow(0.5*(1+Math.cos(PI*Math.min(1,u2))),0.85); }
  var lo=0, hi=n-1; while(hi-lo>1){ var m=(lo+hi)>>1; if(cr[m][0]<=s) lo=m; else hi=m; }
  var u3=(s-cr[lo][0])/(cr[hi][0]-cr[lo][0]);
  return (u3<0.5?cr[lo][1]:cr[hi][1])*Math.pow(0.5*(1+Math.cos(TAU*u3)),0.85);
}
/* a face that ends in a lip (a ramp, concave: steeper near the lip) and a landing (a short up face, the peak, a long down ramp) */
function ramp(u){ return 0.3*u+0.7*u*u; }   /* a concave face: about 30-35 degrees at the lip of a 2 m jump with a 6 m face */
function face(F,ds,s0,lip,h){ for(var s=s0;s<=lip;s+=ds*0.5){ var u=(s-s0)/(lip-s0); put(F,ds,s,h*ramp(u)); } for(s=lip;s<=lip+1.6;s+=ds*0.5) put(F,ds,s,h*(1-sstep(lip,lip+1.6,s))); }
function landing(F,ds,up0,peak,s1,h){ for(var s=up0;s<=s1;s+=ds*0.5){ var y=s<peak?h*sstep(up0,peak,s):h*(1-Math.pow((s-peak)/(s1-peak),1.15)); put(F,ds,s,Math.max(0,y)); } }
function table(F,ds,s0,lip,end,s1,h){ for(var s=s0;s<=s1;s+=ds*0.5){ var y; if(s<lip){ var u=(s-s0)/(lip-s0); y=h*ramp(u); } else if(s<=end) y=h; else y=h*(1-Math.pow((s-end)/(s1-end),1.1)); put(F,ds,s,y); } }

/* a row of numbers spread evenly over a closed lap or an open path, read at the fraction u (brief 119) */
function lerpA(a,u,closed){ var n=a.length, x=u*(closed?n:n-1), i=Math.floor(x), f=x-i, p=a[closed?i%n:clamp(i,0,n-1)], q=a[closed?(i+1)%n:clamp(i+1,0,n-1)]; return p+(q-p)*f; }
/* ---------------- THE FINISH-LINE JUMP IS JUMPED (v134, the CEO, 2026-12-27: "you don't get to see the full bike trick at the finish line") ----------------
   The official maps put a mound or a table under the finish line on 127 of the 156 real stadium tracks, but for 59 of them the tracing named no flight: the whole field rolled over the finish-line jump, lap after lap, and the
   winner had no air for his trick. In a real Supercross main it is jumped every lap, and it is a table: from its lip over its own top (up to 17 m long); a mound that has the floor to itself behind it gets the table's top and the way down that the
   map's little drawing leaves out (10 to 12 m from the lip to the touch: nobody lands on the flat); else the riders jump onto the next obstacle when it is one jump away (a table's top, the back of a mound). Lip, height and place stay the map's */
function finishFlight(C,f,ar,VW){
  var o=f.o, n=o.length, L=C.L, i, j, q=null, w=function(s){ s=((s%L)+L)%L; return s>L/2?s-L:s; };
  for(i=0;i<n&&!q;i++) if(!o[i][5]&&o[i][4]>=1.2&&w(o[i][0])<=1.5&&w(o[i][0])>-24&&w(o[i][0])+(o[i][3]-o[i][0])>=-1.5) { q=o[i]; j=i; }
  if(!q||(f.fl||[]).some(function(x){ return x[0]===j||x[1]===j; })) return;
  var nx=o[(j+1)%n], sh=0; while(nx[0]+sh<q[1]) sh+=L; while(nx[0]+sh-L>q[1]) sh-=L;
  var lip=q[1], top=q[2]-q[1], b, kind="double", on=nx[1]+sh, end=nx[2]+sh, foot=nx[0]+sh;
  if(top>=4){ if(top>17) return; b=q[2]+Math.min(2.6,(q[3]-q[2])*0.5); kind="table"; }
  else if(foot-lip>=17){ var D=foot-lip>=20.5?12:10, e=lip+D-1.8, s1=Math.max(q[3],e+5.2), h=q[4], x, y, k; b=lip+D; kind="table";
    for(x=q[2];x<=s1+1e-6;x+=C.ds*0.5){ y=x<=e?h:h*(1-Math.pow(Math.min(1,(x-e)/(s1-e)),1.15)); k=((Math.round(x/C.ds)%C.N)+C.N)%C.N; if(y>C.F[k]) C.F[k]=y; } }
  else if(on-lip>=6&&on-lip<=16.5&&!nx[5]&&nx[4]<=q[4]+0.7) b=end-on>=2.5?on+1.1:end+0.7;
  else { b=foot-3; if(b-lip<6.5) return; }
  /* what took off inside this flight does not any more (he lands on that obstacle and rolls off it) */
  for(i=ar.length-1;i>=0;i--){ var a0=ar[i].a; while(a0<lip-0.5) a0+=L; while(a0-L>=lip-0.5) a0-=L; if(a0<b+1.5) ar.splice(i,1); }
  var a=lip; if(a>=L){ a-=L; b-=L; } if(a<0){ a+=L; b+=L; }
  C.finJump={a:a,b:b}; ar.push({a:a,b:b,kind:b-a>=16.5?"triple":kind,vw:VW,fin:1});
}
/* ---------------- a REAL Supercross track (brief 119, the CEO 2026-12-24: "I told you I wanted the real tracks. All the jumps, all the whoops, the same") ----------------
   f.o = every obstacle of the official map in driving order, [foot, top, end of the top, far foot, height, 1 = a rounded roller], metres from the finish line (one may lie over the line);
   f.fl = the flights the riders take, [from obstacle, to obstacle, metres past its top where they touch]; f.g = what a stretch is, [kind, first, last, name, big] for the cameras and the booth */
function realObs(C,f,ar){
  var F=C.F, ds=C.ds, N=C.N, L=C.L, o=f.o, VW=clamp(1.2*(C.layout.vavg||11),12.5,18);   /* (VW: the speed over the jumps goes with the lap's pace: a quick lap is ridden with low, quick jumps, not with slow jumps and mad turns) */
  o.forEach(function(q){ var a=q[0], b=q[1], c=q[2], d=q[3], h=q[4], s, y, i;
    for(s=a;s<=d+1e-6;s+=ds*0.5){ y=q[5]?h*(s<b?sstep(a,b,s):s<=c?1:sstep(d,c,s)):s<b?h*ramp((s-a)/(b-a)):s<=c?h:h*(1-Math.pow(Math.min(1,(s-c)/(d-c)),1.15)); i=((Math.round(s/ds)%N)+N)%N; if(y>F[i]) F[i]=y; }
    C.mounds.push({s:(b+c)/2,h:h,w:d-a}); });
  (f.fl||[]).forEach(function(w){ var A=o[w[0]], B=o[w[1]], a=A[1], b=B[2]+w[2]; if(b<a) b+=L; if(a>=L){ a-=L; b-=L; } ar.push({a:a,b:b,kind:w[0]===w[1]?"table":b-a>=16.5?"triple":"double",vw:VW}); });
  finishFlight(C,f,ar,VW);
  (f.g||[]).forEach(function(w){ var A=o[w[1]], B=o[w[2]], from=((A[0]%L)+L)%L, to=B[3]; while(to<from) to+=L; var hm=0, n=w[2]-w[1]+1; for(var i=w[1];i<=w[2];i++) hm=Math.max(hm,o[i][4]);
    if(w[0]==="rhythm") C.feats.push({k:"rhythm",from:from,to:to,n:n,combo:[2],h:hm,name:w[3]||"The rhythm lane"});
    else C.feats.push({k:w[0]==="step"?"step":"jump",from:from,to:to,lip:A[1],h:hm,table:n===1&&A[2]-A[1]>2,big:!!w[4],name:w[3]||(w[0]==="step"?"The step-up":n===1&&A[2]-A[1]>2?"The tabletop":n>2?"The triple":"The double")});
    tagWrap(C,from,to,w[0]==="rhythm"?"rhythm":w[4]?"bigjump":"jump"); });
}
function build(layout){
  var Lo=layout, ds=Lo.ds||0.5, i, j;
  /* the loop */
  var raw;
  if(Lo.path){ var tt=turtle(Lo.x0||0,Lo.z0||0,(Lo.th0||0)*PI/180,Lo.path); raw=tt.P; if(Math.hypot(tt.x-raw[0][0],tt.z-raw[0][1])>0.6) throw new Error("layout "+Lo.id+": the loop doesn't close ("+tt.x.toFixed(2)+","+tt.z.toFixed(2)+")"); raw.pop(); }
  else raw=spline(Lo.pts,true,0.25);
  var C=resample(raw,true,ds); ds=C.ds; var N=C.n, L=C.L;
  C.N=N;   /* (2026-10-19: set before the features, so tagRange() tags their stretches: until now C.N was undefined there and every C.tag stayed empty) */
  C.id=Lo.id; C.kind=Lo.kind||"stadium"; C.name=Lo.name||""; C.layout=Lo;
  C.hw=new Float64Array(N); C.bank=new Float64Array(N); C.F=new Float64Array(N); C.sand=new Float64Array(N); C.rough=new Float64Array(N); C.tag=new Array(N);
  var w0=(Lo.width||7.5)/2;
  for(i=0;i<N;i++) C.hw[i]=w0;
  if(Lo.hwA) for(i=0;i<N;i++) C.hw[i]=lerpA(Lo.hwA,i/N,true);   /* (brief 119: a real stadium's lanes, narrower where two of them run close by) */
  /* smooth the base elevation (outdoor hills) so faces and landings sit on it cleanly */
  if(Lo.prof) realDirt(C,Lo.prof,L);   /* (brief 117: a real venue: every height, berm and width as measured) */
  else {
  if(Lo.pts){ C.y=smooth(C.y,Math.round(6/ds),true); }
  /* berms: the outside edge of every turn tighter than ~26 m is raised (more for a hairpin); a "flat" feature cancels it */
  for(i=0;i<N;i++){ var R=1/Math.max(1e-4,Math.abs(C.k[i])); C.bank[i]=R<26?clamp((26-R)/26*(Lo.berm||1.5),0,Lo.berm||1.5):0; }
  C.bank=smooth(C.bank,Math.round(3/ds),true);
  }
  /* the features */
  C.feats=[]; C.arcs=[]; C.mounds=[];
  var ar=[];   /* arcs: {a: lip s, b: touch s, ya, yb, tan: take-off slope, vx} */
  (Lo.features||[]).map(function(f){ return metres(f,L); }).forEach(function(f){
    var F=C.F, k=f.k;
    if(k==="whoops"){
      /* (2026-10-19, the CEO: "the whoop section is massive ... too high and too deep, it doesn't go proportionate with the bike") A ROW OF REAL WHOOPS: n crests over the
         stretch (n from the layout, or the stretch over the layout's spacing sp), each whoop its own height (the section's h, +-6%; the first one 10% lower) and its own crest
         (+-5% of the spacing), seeded by the course and the stretch (hand-built, worn unevenly: never a row of clones); round tops a little broader than the troughs the tyres
         carve. Crest to trough = the whoop's height. The crests are in the feature (crests: [[s, h], ...]): the riders' skim line (race3d.js) and the dirt's relief read them. */
      var n=f.n||(f.sp?Math.max(3,Math.round((f.to-f.from)/f.sp)):14), sp=(f.to-f.from)/n, h=f.h||0.75, Rw=rng(hash((Lo.id||"")+"|whoops|"+Math.round(f.from*10))), cr=[];
      for(j=0;j<n;j++){ var cj=f.from+sp*(j+0.5)+(j>0&&j<n-1?(Rw()-0.5)*0.1*sp:0), hj=h*(1+(Rw()-0.5)*0.12)*(j===0?0.9:1); cr.push([cj,hj]); C.mounds.push({s:cj,h:hj,w:sp}); }
      for(var s=f.from;s<=f.to;s+=ds*0.5) put(F,ds,s,whoopY(cr,f.from,f.to,s));
      C.feats.push({k:"whoops",from:f.from,to:f.to,n:n,h:h,sp:sp,crests:cr,name:f.name||"The whoops"});
      tagRange(C,f.from,f.to,"whoops");
    } else if(k==="rhythm"){
      /* n mounds every sp metres; the combo says how they are jumped: 2 = a double (land on the back of the next), 3 = a triple, 1 = rolled */
      var hm=f.h||1.35, spm=f.sp||5.6, combo=f.combo||[2,3,2], tot=combo.reduce(function(a,b){ return a+b; },0), c0=f.from+2.6, cs=[];
      for(j=0;j<tot;j++){ cs.push(c0+j*spm); face(F,ds,cs[j]-3.0,cs[j]-0.2,hm); for(var sb=cs[j]-0.2;sb<=cs[j]+2.6;sb+=ds*0.5) put(F,ds,sb,hm*(1-sstep(cs[j]-0.2,cs[j]+2.6,sb))); C.mounds.push({s:cs[j],h:hm,w:5.6}); }
      var m=0; combo.forEach(function(cn){ if(cn>=2){ ar.push({a:cs[m]-0.2,b:cs[m+cn-1]+0.9,kind:"rhythm",lt:hm*1.7/2.8}); } m+=cn; });
      C.feats.push({k:"rhythm",from:f.from,to:cs[tot-1]+2.6,n:tot,combo:combo,h:hm,name:f.name||"The rhythm lane"});
      tagRange(C,f.from,cs[tot-1]+2.6,"rhythm");
    } else if(k==="jump"){
      /* face from s0 to the lip (h), landing: up face from up0 to the peak (hl), the down ramp to s1; a table fills the gap */
      var hL=f.h||2.0, hl=f.hl!=null?f.hl:hL*1.05;
      var lt=hL*1.7/Math.max(1,f.lip-f.s0);   /* the face's slope at the lip (ramp'(1) = 1.7) */
      if(f.table){ table(F,ds,f.s0,f.lip,f.end,f.s1,hL); ar.push({a:f.lip,b:f.touch||(f.end+(f.s1-f.end)*0.3),kind:"table",lt:lt}); }
      else { face(F,ds,f.s0,f.lip,hL); if(f.mid) mound(F,ds,f.lip+2.2,f.lip+3.6,f.peak-3.6,f.peak-2.2,f.mid,1); landing(F,ds,f.peak-(f.up||2.4),f.peak,f.s1,hl); ar.push({a:f.lip,b:f.touch||(f.peak+1.4),kind:f.mid?"triple":"double",lt:lt,lr0:f.peak-(f.up||2.4),lr1:f.s1}); }   /* (lr0..lr1: the landing mound, brief 75) */
      C.feats.push({k:"jump",from:f.s0,to:f.s1,lip:f.lip,h:hL,table:!!f.table,big:!!f.big,name:f.name||(f.table?"The tabletop":f.mid?"The triple":"The double")});
      tagRange(C,f.s0,f.s1,f.big?"bigjump":"jump");
    } else if(k==="obs"){ realObs(C,f,ar);   /* (brief 119: every obstacle of a real Supercross track) */
    } else if(k==="step"){
      /* a step-up: a small face, the jump up onto a high top (h2), the top, then (down) a drop off its far edge to a landing */
      var h1=f.h1||1.1, h2=f.h2||2.1;
      face(F,ds,f.s0,f.lip,h1);
      for(var s2=f.top0-1.6;s2<=f.top1;s2+=ds*0.5) put(F,ds,s2,s2<f.top0?h2*sstep(f.top0-1.6,f.top0,s2):h2);
      for(s2=f.top1;s2<=f.s1;s2+=ds*0.5){ var u2=(s2-f.top1)/(f.s1-f.top1); put(F,ds,s2,Math.max(0,h2*(1-sstep(0,1,u2)*1.0)-0.0)); }
      ar.push({a:f.lip,b:f.top0+1.2,kind:"stepup",lt:h1*1.7/Math.max(1,f.lip-f.s0)});
      if(f.drop) ar.push({a:f.top1-0.2,b:f.top1+(f.s1-f.top1)*0.55,kind:"drop"});
      C.feats.push({k:"step",from:f.s0,to:f.s1,lip:f.lip,h:h2,name:f.name||"The step-up"});
      tagRange(C,f.s0,f.s1,"jump");
    } else if(k==="rollers"){
      var nr=f.n||5, spr=(f.to-f.from)/nr, hr=f.h||0.8;
      for(j=0;j<nr;j++){ var cc=f.from+spr*(j+0.5); for(var s3=cc-spr/2;s3<=cc+spr/2;s3+=ds*0.5) put(F,ds,s3,hr*0.5*(1+Math.cos(TAU*(s3-cc)/spr))); }
      C.feats.push({k:"rollers",from:f.from,to:f.to,n:nr,h:hr,sp:spr,name:f.name||"The rollers"}); tagRange(C,f.from,f.to,"rollers");
    } else if(k==="sand"){
      for(var s4=f.from-4;s4<=f.to+4;s4+=ds){ var ii=Math.round(s4/ds); if(ii>=0&&ii<N) C.sand[ii]=Math.max(C.sand[ii],sstep(f.from-4,f.from+2,s4)*(1-sstep(f.to-2,f.to+4,s4))); }
      C.feats.push({k:"sand",from:f.from,to:f.to,name:f.name||"The sand"}); tagRange(C,f.from,f.to,"sand");
    } else if(k==="flat"){
      for(var s5=f.from;s5<=f.to;s5+=ds){ var i5=Math.round(s5/ds); if(i5>=0&&i5<N) C.bank[i5]*=f.keep||0; }
    } else if(k==="width"){
      for(var s6=f.from-6;s6<=f.to+6;s6+=ds){ var i6=Math.round(s6/ds); if(i6>=0&&i6<N) C.hw[i6]=Math.max(C.hw[i6],lerp(w0,f.w/2,sstep(f.from-6,f.from,s6)*(1-sstep(f.to,f.to+6,s6)))); }
    } else if(k==="rough"){
      for(var s7=f.from;s7<=f.to;s7+=ds){ var i7=Math.round(s7/ds); if(i7>=0&&i7<N) C.rough[i7]=f.r||1; }
    }
  });
  C.feats.sort(function(a,b){ return a.from-b.from; });
  /* soften the dirt profile a touch so no face has a kink (keeps lips and peaks crisp: a 1-sample blur) */
  /* the arcs: take-off slope from the face just before the lip, ballistic flight to the touch point */
  ar.forEach(function(A){
    var ia=Math.round(A.a/ds)%N, ib=Math.round(A.b/ds)%N;   /* (a flight over the finish line ends in the next lap: brief 119) */
    A.ya=C.F[ia]+C.y[ia]; A.yb=C.F[ib]+C.y[ib];
    var i0=Math.max(0,ia-Math.round(2/ds)), slope=(A.lt!=null?A.lt:0)+(C.y[ia]-C.y[i0])/((ia-i0)*ds||1);   /* + the hill's own slope */
    A.tan=clamp(slope,0.2,A.kind==="rhythm"?0.45:A.kind==="stepup"?0.8:(C.kind==="outdoor"&&Lo.shared?0.5:0.72)); if(A.kind==="drop") A.tan=0.08+(C.y[ia]-C.y[i0])/((ia-i0)*ds||1);
    var d=A.b-A.a, den;
    if(A.vw){ var dy0=A.yb-A.ya, lo=clamp(0.14+dy0/d,-0.05,0.14), xx; for(xx=A.kind==="table"?2:1;xx<d-1.4;xx+=0.5) lo=Math.max(lo,(C.F[Math.round((A.a+xx)/ds)%N]+(A.kind==="table"?0.02:0.12)-C.F[ia]-dy0*xx*xx/(d*d))/(xx*(1-xx/d))); A.lo=Math.min(0.7,lo); A.tan=clamp(dy0/d+G*d/(2*A.vw*A.vw),A.lo,Math.max(A.lo,0.62)); }   /* (brief 119: as riders do, a low take-off where the gap is short and a high one where it is long, at the speed vw, always over what lies between) */
    den=d*A.tan-(A.yb-A.ya);
    if(den<0.05){ A.tan=(A.yb-A.ya)/d+0.35; den=d*A.tan-(A.yb-A.ya); }
    A.vx=Math.sqrt(G*d*d/(2*den));
    A.peak=A.ya+A.vx*A.vx*A.tan*A.tan/(2*G);
    A.land=A.tan-G*d/(A.vx*A.vx);   /* the arc's slope at the touch */
    C.arcs.push(A);
  });
  C.arcs.sort(function(a,b){ return a.a-b.a; });
  C.L=L; C.ds=ds; C.N=N;
  /* the finish line is s = 0 (the layout starts the loop there); the flagger stands on the side given (or the inside) */
  C.finSide=Lo.finSide||-1; C.level=!!Lo.real;
  if(Lo.prof) realArcs(C,Lo); else fitArcs(C,Lo);
  if(Lo.real) evenArcs(C);
  speedProfile(C,Lo);
  startPath(C,Lo);
  clearStart(C);
  cameraSpots(C);
  if(Lo.deck) decks(C,Lo.deck);
  if(Lo.real){ C.layout=Object.create(Lo); C.layout.prof=1; }   /* (brief 119: the TV's one dirt mesh gives a measured course a row only where the dirt really bends, under 3 cm off elsewhere (r3d-track.js reads layout.prof): a real lap is up to half as long again as the template's and full of jumps, 70 to 150 rows less. Set after the build: a build itself never sees it) */
  return C;
}
/* brief 119: a real over-under bridge. The upper lane climbs a dirt ramp (a table in C.F, so its sides run down to the floor); over the lane below the same height is the deck: the base is lifted, so the dirt there is a slab
   with nothing under it and the lower lane runs through. deck = [[from, to, height], ...]. Last of all: the speeds, the flights and the start are made on the plain heights (the sum is the same) */
function decks(C,D){
  D.forEach(function(w){ var h=w[2]-0.45; for(var s=w[0];s<=w[1];s+=C.ds){ var i=((Math.round(s/C.ds)%C.N)+C.N)%C.N; if(C.F[i]>=h&&!(C.y[i]>h*0.5)){ C.y[i]+=h; C.F[i]-=h; } } });
  C.deck=D;
}
/* fix11 (the CEO, 2026-12-20: "the riders are riding through the dirt"): the start path leaves the gate beside lane A, turns and merges into the loop; where it runs over the loop's outer berm
   (the stadium's first hairpin: a 1 m bank lying across the start's turn, every race, lap 1) the riders on the start rode through the berm. The berm is taken away over the rows the start's
   footprint covers (and eased back over 6 m each side), after the speed profile (the lap and the speeds are as they were; only the dirt's height changes) */
function clearStart(C){
  var S=C.S; if(!S||!S.n||!C.bank) return;
  var N=C.N, ds=C.ds, st=Math.max(1,Math.round(1/ds)), lim=Math.max(0,S.n-1-Math.round(2/ds)), hit=new Uint8Array(N), n=0, lats=[0.7,1.0,1.4], i, j, q;
  for(i=0;i<N;i++){
    if(!(C.bank[i]>0.03)) continue;
    var th=C.th[i], hw=C.hw[i], nx=-Math.sin(th), nz=Math.cos(th), sg=C.k[i]>0?-1:1;   /* (the berm lies on the outside of the turn) */
    for(q=0;q<3&&!hit[i];q++){ var lt=sg*hw*lats[q], px=C.x[i]+nx*lt, pz=C.z[i]+nz*lt;
      for(j=0;j<=lim;j+=st){ var dx=px-S.x[j], dz=pz-S.z[j], r=S.hw[j]+0.6; if(dx*dx+dz*dz<r*r){ hit[i]=1; n++; break; } } }
  }
  if(!n) return;
  var dd=new Float64Array(N), pass, k;
  for(i=0;i<N;i++) dd[i]=hit[i]?0:1e9;
  for(pass=0;pass<2;pass++){ for(i=0;i<N;i++){ k=(i+1)%N; if(dd[i]+ds<dd[k]) dd[k]=dd[i]+ds; } for(i=N-1;i>=0;i--){ k=(i-1+N)%N; if(dd[i]+ds<dd[k]) dd[k]=dd[i]+ds; } }
  for(i=0;i<N;i++){ var w=1-sstep(0,6,dd[i]); if(w>0) C.bank[i]*=1-w; }
}
/* ---------------- a REAL venue (brief 117, the CEO 2026-12-24: "All the jumps, all the whoops, the same") ----------------
   P = the measured course (site.js course()): y = the height of the dirt every metre, b4 = the hill under it every 4 m, bank / tilt / hw every 2 m, E = the edges where the dirt breaks downward
   {s, up, dn: the slope before and after, h: how high it stands over the hill, hill: the hill's own slope}, W = the whoops. Nothing here is a standard jump: the shape is the ground's. */
function cub(a,per,m,s){ var n=a.length, f=((s%m)+m)%m/per, i=Math.floor(f), t=f-i, p0=a[(i-1+n)%n], p1=a[i%n], p2=a[(i+1)%n], p3=a[(i+2)%n]; return p1+0.5*t*(p2-p0+t*(2*p0-5*p1+4*p2-p3+t*(3*(p1-p2)+p3-p0))); }
function realDirt(C,P,L){
  var N=C.N, q=P.m/L, i; C.tilt=new Float64Array(N);
  for(i=0;i<N;i++){ var s=i*C.ds*q, t=cub(P.y,1,P.m,s), b=Math.min(cub(P.b4,4,P.m,s),t); C.y[i]=b; C.F[i]=t-b; C.bank[i]=Math.max(0,cub(P.bank,2,P.m,s)); C.tilt[i]=cub(P.tilt,2,P.m,s); C.hw[i]=cub(P.hw,2,P.m,s); }
}
/* where the riders fly on a real course: from every lip the farthest landing slope they can reach at the speed the road gives them, with a take-off a rider can make from that face (a flatter
   one by scrubbing it, a steeper one by the pop of the lip); what is too far is jumped short: they land where the ground meets the arc. True ballistic flights over the measured dirt. */
function realArcs(C,Lo){
  var P=Lo.prof, q=C.L/P.m, L=C.L, ds=C.ds, N=C.N, E=P.E.map(function(e){ return {s:e.s*q,up:e.up,dn:e.dn,h:e.h,hill:e.hill}; }), n=E.length, i, j, last=-1e9, first=null, names=P.jumps||[];
  C.arcs=[]; speedProfile(C,Lo); var vf=C.v, out=[];
  function g(s){ var f=((s%L)+L)%L/ds, a=Math.floor(f), t=f-a, b=(a+1)%N; a%=N; return (C.y[a]+C.F[a])*(1-t)+(C.y[b]+C.F[b])*t; }
  function v(s){ return vf[Math.round(((s%L)+L)%L/ds)%N]; }
  function clears(a,d,tan,vx,ya){ for(var x=1;x<d-1.2;x+=0.5) if(ya+x*tan-G*x*x/(2*vx*vx)<g(a+x)-0.04) return false; return true; }
  for(i=0;i<n;i++){
    var e=E[i], a=e.s; if(a<last+1.5||(first!=null&&a+0.5>first+L)) continue;
    if(e.up-e.dn<0.17||e.h<0.4||(e.up<0.05&&e.dn>-0.24)) continue;
    var ya=g(a), vr=v(a), su=Math.max(e.up,(g(a)-g(a-1.5))/1.5), tmax=clamp(su*1.3+0.06,0.3,0.66), tmin=Math.max(e.up>0?0.6*su:e.up,-0.2), reach=e.h<0.9?15:e.h<1.5?24:36, best=null;
    for(j=Math.min(n+i-1,i+12);j>=i&&!best;j--){
      var f=E[j%n], b0=f.s+(j>=n?L:0); if(b0-a>reach||f.dn>f.hill-0.08&&f.dn>-0.1) continue;
      var touch=b0+Math.min(3.2,1.2+0.06*(b0-a)), d=touch-a; if(d<3.4) continue;
      var dy=g(touch)-ya, vt=Math.min(1.06*vr,1.25*v(touch+2)), tan=dy/d+G*d/(2*vt*vt);
      if(tan>tmax) continue;
      if(tan<tmin){ if(tmin-dy/d<0.02) continue; vt=Math.sqrt(G*d/(2*(tmin-dy/d))); if(vt<0.78*vr) continue; tan=tmin; }
      for(var it=0;it<4&&!best;it++){ var tt=tan+(tmax-tan)*it/3, den=2*(tt-dy/d); if(den<=0.02) continue; var vx=Math.sqrt(G*d/den); if(vx<0.78*vr) break; if(clears(a,d,tt,vx,ya)) best={a:a,b:touch,tan:tt,vx:vx}; }
    }
    if(e.h>=0.55&&(su>=0.12||e.dn<-0.2)){   /* the flight the face and the speed give, down to where the ground is: when no landing is in reach, or when it goes farther and meets a slope that falls away (Henry Hill) */
      var cliff=e.dn<-0.3&&e.h>1.2, tn=clamp(cliff?Math.max(su,0.22):su,-0.05,tmax), vx2=(best?1.03:0.97)*vr, x, fall, hit, lim=cliff?9.6:best?6.6:8.2, t0=Math.max(-0.05,0.5*su);
      for(;;){ for(x=1;x<60;x+=0.25) if(x>1.5&&ya+x*tn-G*x*x/(2*vx2*vx2)<=g(a+x)) break; fall=(g(a+x+1.5)-g(a+x-0.5))/2; hit=vx2*(fall-(tn-G*x/(vx2*vx2))); if(x>44&&tn-0.04<t0&&vx2>0.72*vr){ vx2*=0.96; continue; } if((hit<lim&&x<=44)||tn-0.04<t0) break; tn-=0.04; }   /* (never farther than about 44 m: a rider scrubs the lip, then shuts the gas) */   /* (hit: how fast the wheels come down onto the slope, m/s: a flatter take-off until it can be ridden) */
      if(x>=3.4&&x<60&&(!best||(x>best.b-best.a+1.5&&hit<lim&&fall<-0.12))) best={a:a,b:a+x,tan:tn,vx:vx2,short:best||hit<lim?0:1};
    }
    if(!best) continue;
    var A=best, D=A.b-A.a, k=0, lo=0; for(x=1;x<D-1;x+=0.5){ k++; if(g(A.a+x)>ya+(g(A.b)-ya)*x/D-0.55) lo++; }
    A.ya=ya; A.yb=g(A.b); A.kind=A.yb-ya>1.1?"stepup":lo>0.6*k?"table":D>=22?"triple":"double"; A.h=e.h; A.peak=ya+A.vx*A.vx*A.tan*Math.abs(A.tan)/(2*G); A.land=A.tan-G*D/(A.vx*A.vx); A.real=1;
    out.push(A); if(first==null) first=a; last=A.b;
  }
  C.arcs=out;
  /* the features for the cameras, the riders and the booth: every flight with its face and its landing, the whoops, the big breaks that are not jumped; names from the venue's own */
  function name(s,def){ var bn=null, bd=22; names.forEach(function(x){ var d=Math.abs(x[0]*q-s); d=Math.min(d,L-d); if(d<bd){ bd=d; bn=x[1]; } }); return bn||def; }
  out.forEach(function(A){ var fr=A.a-clamp(A.h*2.4,3,10), D=A.b-A.a, to=A.b+4, big=D>=19||A.h>=2.4;
    C.feats.push({k:"jump",from:fr<0?fr+L:fr,to:fr<0?to+L:to,lip:A.a,h:Math.max(0.8,A.h),table:A.kind==="table",big:big,name:name(A.a,A.kind==="table"?"The tabletop":A.kind==="stepup"?"The step-up":big?"The big jump":"The double")});
    tagWrap(C,fr,to,big?"bigjump":"jump"); });
  (P.W||[]).forEach(function(w){ var c=w.map(function(x){ return [x[0]*q,x[1]]; }), m=c.length, sp=(c[m-1][0]-c[0][0])/(m-1), h=0; c.forEach(function(x){ h+=x[1]/m; C.mounds.push({s:x[0],h:x[1],w:sp}); });
    C.feats.push({k:"whoops",from:c[0][0]-sp/2,to:c[m-1][0]+sp/2,n:m,h:h,sp:sp,crests:c,name:name(c[0][0],"The whoops")}); tagWrap(C,c[0][0]-sp/2,c[m-1][0]+sp/2,"whoops"); });
  C.feats.sort(function(x,y){ return x.from-y.from; });
}
function tagWrap(C,a,b,t){ for(var s=a;s<=b;s+=C.ds){ var i=((Math.round(s/C.ds)%C.N)+C.N)%C.N; if(!C.tag[i]) C.tag[i]=t; } }
function tagRange(C,a,b,t){ for(var s=a;s<=b;s+=C.ds){ var i=Math.round(s/C.ds); if(i>=0&&i<C.N&&!C.tag[i]) C.tag[i]=t; } }
/* a feature given by lap fraction (f = where it starts, f0..f1 = a range) and relative sizes (face, gap, top, down) -> metres */
function metres(f,L){
  var o={}, k; for(k in f) o[k]=f[k];
  if(o.f0!=null){ o.from=o.f0*L; o.to=(o.f1!=null?o.f1:o.f0)*L; }
  if(o.f!=null){
    var s0=o.f*L;
    if(o.k==="jump"){ o.s0=s0; o.lip=s0+(o.face||5); if(o.table){ o.end=o.lip+(o.top||10); o.s1=o.end+(o.down||7); } else { o.peak=o.lip+(o.gap||14); o.touch=o.peak+1.4; o.s1=o.peak+(o.down||8); } }
    else if(o.k==="step"){ o.s0=s0; o.lip=s0+(o.face||4); o.top0=o.lip+3.5; o.top1=o.top0+(o.top||8); o.s1=o.top1+(o.down||7); o.drop=true; }
    else o.from=s0;
  }
  return o;
}

/* ---------------- lookups on the loop ---------------- */
function wrap(C,s){ var L=C.L; s%=L; return s<0?s+L:s; }
function idx(C,s){ var f=wrap(C,s)/C.ds, i=Math.floor(f); return {i:i%C.N,j:(i+1)%C.N,f:f-i}; }
function sample(C,A,s){ var q=idx(C,s); return A[q.i]+(A[q.j]-A[q.i])*q.f; }
/* the arc over s, if s is in the air: {y, dy (slope), A} */
function airAt(C,s){
  s=wrap(C,s);
  for(var k=0;k<C.arcs.length;k++){ var A=C.arcs[k], x=s-A.a; if(x<0&&A.b>C.L) x+=C.L; if(x>=0&&x<=A.b-A.a){ return {y:A.ya+x*A.tan-G*x*x/(2*A.vx*A.vx),dy:A.tan-G*x/(A.vx*A.vx),A:A,u:x/(A.b-A.a)}; } }
  return null;
}
/* the dirt's height at (s, lateral offset): base + feature + the berm on the outside of a turn (lat + = right) */
function ground(C,s,lat){
  var q=idx(C,s), i=q.i, j=q.j, f=q.f;
  var y=C.y[i]+(C.y[j]-C.y[i])*f, F=C.F[i]+(C.F[j]-C.F[i])*f, k=C.k[i], hw=C.hw[i]+(C.hw[j]-C.hw[i])*f, b=C.bank[i]+(C.bank[j]-C.bank[i])*f;
  var out=k>0?-lat:lat;   /* a right turn (k > 0) raises the left side (the outside) */
  var bm=b>0?b*Math.pow(sstep(-0.1*hw,1.15*hw,out),1.6):0;
  /* the features fade toward the edges a little (rounded shoulders), so a jump isn't a box */
  var edge=1-0.25*sstep(0.75*hw,1.25*hw,Math.abs(lat)); if(C.level&&F>0.05){ if(F>1.2) edge=1-(1-edge)*1.2/F; var fs=wrap(C,s); fs=Math.min(fs,C.L-fs); if(fs<2.6) edge+=(1-edge)*(1-sstep(1.2,2.6,fs)); }   /* (brief 119: a bridge's high ramp keeps its width; the finish line lies on a jump's top that is level from edge to edge) */
  return y+F*edge+bm+(C.tilt?(C.tilt[i]+(C.tilt[j]-C.tilt[i])*f)*Math.max(-1.15*hw,Math.min(1.15*hw,lat)):0);   /* (tilt: a real lane that lies across a hillside, brief 117) */
}
function frame(C,s,o){
  var q=idx(C,s), i=q.i, j=q.j, f=q.f; o=o||{};
  o.x=C.x[i]+(C.x[j]-C.x[i])*f; o.z=C.z[i]+(C.z[j]-C.z[i])*f;
  var a=C.th[i], b=C.th[j], d=b-a; while(d>PI) d-=TAU; while(d<-PI) d+=TAU; o.th=a+d*f;
  if(C.e4){ var g=d*f*(1-f)/2; o.x+=g*(C.z[j]-C.z[i]); o.z-=g*(C.x[j]-C.x[i]); }   /* (N1, the picture's course only: between two points of the middle line lies an arc, not a straight piece: in a hairpin every rider turned 5 degrees at each point, fifteen times a second, and rode straight between them) */
  o.k=C.k[i]+(C.k[j]-C.k[i])*f; o.hw=C.hw[i]; o.sand=C.sand[i]; o.tag=C.tag[i]||""; o.y=C.y[i]+(C.y[j]-C.y[i])*f;
  return o;
}

/* ---------------- the speed profile (a lap-time simulation) ---------------- */
function accel(v,sand,f){ return Math.max(1.0,(6.2-0.19*v)*(1-0.35*sand)*(f||1)); }
var BRAKE=7.2;
/* brief 75 (fix25, the CEO 2026-12-22: "the riders physics needs to be better", "real pace"): a lap fitted to a quick race pace lifts the profile scale C.sc to 2-4 on the stadium and
   researched courses, and the acceleration with it: corner exits were drawn at 12-15 m/s^2 (1.3-1.5 g; real dirt 0.6-0.9 g). The loop's drive out of a corner is now held to ACAP
   (traction), the lap is still fitted to the same lap time (the corners and the rest of the lap carry it). The start from the gate is not scaled and stays below it (unchanged). */
var ACAP=7.5;
/* brief 75: the outdoor straights were drawn at 85-101 km/h p95 (max 110-120; a national's fastest straights 85-95): an outdoor course's straight-line top is lifted by C.sc to at most
   TOPCAP_OUT (the stadium keeps TOPCAP) */
var TOPCAP_OUT=1.08;
var TOPCAP=1.3;   /* (brief 60, 2026-12-21) how far the profile scale C.sc lifts the straight-line top speed (was 1.12): a lap re-fitted to the quicker race pace lifts the straights and the accelerations as well as the corners */
function grade(C,i){ var N=C.N, a=(i-2+N)%N, b=(i+2)%N; return (C.y[b]-C.y[a])/(4*C.ds); }   /* the hill's slope (rise over run) */
function vLimit(C,i,Lo){
  var R=Math.max(Lo.minR||5,1/Math.max(1e-4,Math.abs(C.k[i]))), b=Math.max(0,C.bank[i])/(Lo.berm||1.5), alat=(3.4+4.8*b)*(Lo.grip||1)*(C.sc||1), top=(Lo.vtop||(C.kind==="outdoor"?23:18))*(1-0.22*C.sand[i])*Math.min(C.kind==="outdoor"?TOPCAP_OUT:TOPCAP,C.sc||1);
  if(Lo.prof){ var br=clamp(Math.max(C.bank[i]/1.4,(32-R)/26),0,1); alat=(4.6+3.8*br)*(Lo.grip||1)*(C.sc||1); }   /* (a real course: the measured berm, and in a tight bend the rut the bikes dig: about 0.5 g in a flat sweeper, 0.85 g in a berm) */
  var v=Math.min(top,Math.sqrt(alat*R));
  /* (2026-10-19) no cap by section here: the section tags never reached this line until the C.N fix in build() (C.tag was empty), so every lap the game and its time model
     know was made without a whoops (14.5 m/s) or rollers (18 m/s) cap; they stay out, and the speed profile stays exactly what it was (when a rider reaches a point is the race's) */
  return Math.max(4.5,v);
}
function speedProfile(C,Lo){
  /* a researched layout gives its length: its lap time follows from it at a real average speed (the CEO, 21:10: "from the track's length
     where the layout gives it"): the profile is scaled until the lap is length / average speed (stadium about 36 km/h, outdoors about 56) */
  C.sc=1; speedPass(C,Lo);
  if(Lo.vavg||Lo.lapT){ for(var it=0;it<6;it++){ var want=Lo.vavg?C.L/Lo.vavg:Lo.lapT, f=C.Tlap/want; if(Math.abs(f-1)<0.015) break; C.sc*=Math.pow(f,0.9); speedPass(C,Lo); } }
}
function speedPass(C,Lo){
  var N=C.N, ds=C.ds, vmax=new Float64Array(N), fix=new Float64Array(N), i, k;
  for(i=0;i<N;i++){ vmax[i]=vLimit(C,i,Lo); fix[i]=0; }
  /* every arc sets its own speed: horizontal speed vx in the air, and vx at the lip */
  C.arcs.forEach(function(A){ var ia=Math.round(A.a/ds), ib=Math.round(A.b/ds); for(var q=ia;q<=ib;q++){ fix[q%N]=A.vx; } });
  var v=new Float64Array(N);
  for(i=0;i<N;i++) v[i]=fix[i]||vmax[i];
  /* forward (accelerate) and backward (brake) passes, around the loop three times so the lap is periodic */
  for(k=0;k<3;k++){
    for(i=1;i<=N;i++){ var a=i-1, b=i%N; var lim=fix[b]||vmax[b]; var ac=Math.max(0.4,Math.min(ACAP,accel(v[a],C.sand[a],(Lo.acc||1)*(C.sc||1)))-G*0.85*grade(C,a)); var acc=Math.sqrt(Math.max(0,v[a]*v[a]+2*ac*ds)); v[b]=fix[b]?fix[b]:Math.min(lim,acc); }
    for(i=N-1;i>=0;i--){ var b2=(i+1)%N; var lim2=fix[i]||vmax[i]; var br=Math.max(3,BRAKE+G*0.8*grade(C,i)); var dec=Math.sqrt(v[b2]*v[b2]+2*br*ds); v[i]=fix[i]?fix[i]:Math.min(lim2,dec,v[i]); }
  }
  if(Lo.real) for(i=2*N-1;i>=0;i--){ var i2=i%N, b3=(i2+1)%N; if(!fix[i2]) v[i2]=Math.min(v[i2],Math.sqrt(v[b3]*v[b3]+2*Math.max(3,BRAKE+G*0.8*grade(C,i2))*ds)); }   /* (brief 119: a jump just past the finish line is braked for before the line too) */
  C.v=v; C.vmax=vmax; C.fix=fix;
  var t=new Float64Array(N+1); t[0]=0;
  for(i=0;i<N;i++){ var j=(i+1)%N; t[i+1]=t[i]+ds/Math.max(0.5,(v[i]+v[j])/2); }
  C.t=t; C.Tlap=t[N];
}
/* brief 73 (fix25, the CEO 2026-12-22: "the riders physics needs to be better") NO SPEED STEP AT A JUMP. An arc's speed A.vx is the ballistic speed its geometry asks (the gap, the take-off
   slope, the landing's height) and the profile holds it over the flight: the approach was braked down to it, but never accelerated up to it, and after the touch the profile restarts
   from it. Measured over every course the game builds (fix25 prof25.js, 2221 courses, 15166 lips): 885 lips needed more than 8 m/s^2 in the last 1.5 m, 397 more than 15; the worst,
   Hangtown's uphill table: 84 km/h on the face, 157 km/h in the air, 48 km/h at the touch (+1372 / -1735 m/s^2 drawn). Now each arc flies no faster than the road can bring the bike
   to its lip (the profile without the jumps, 6% over it for the pop of the lip) and no faster than 1.2 x what the ground just past the touch allows (a jump into a corner is jumped
   slower, as riders do): the take-off slope is raised to keep the same landing (a steeper, slower arc, up to 45 deg), never the other way (an arc is never made faster), drops untouched.
   The flight stays ballistic (true gravity); the race's order, gaps and lap times are the model's, untouched (the profile is re-fitted to the same lap time). */
var ARC_LIP=1.06, ARC_LAND=1.2, ARC_TAN=0.75, LAND_DROP=0.6;
function fitArcs(C,Lo){
  if(!C.arcs.length) return;
  var arcs=C.arcs, N=C.N, ds=C.ds; C.arcs=[]; speedProfile(C,Lo); C.arcs=arcs;   /* the free profile: every jump ridden as ground */
  var vf=C.v, tq=Math.round(2/ds);
  arcs.forEach(function(A){
    if(A.kind==="drop") return;
    var ia=Math.round(A.a/ds), ib=Math.round(A.b/ds), d=A.b-A.a, dy=A.yb-A.ya, vL=1e9, q;
    for(q=1;q<=tq;q++) vL=Math.min(vL,vf[(ib+q)%N]);
    var want=Math.min(A.vx,ARC_LIP*vf[ia%N],ARC_LAND*vL);
    if(!(want<A.vx-0.01)) return;
    if(A.kind==="table"){
      /* a table is filled: slower, the bike lands ON its top, short of the design touch (the take-off slope is the face's): the first point where the arc meets the dirt */
      var x=Math.max(2,0.35*d), y, gx;
      for(;x<d;x+=ds){ y=A.ya+x*A.tan-G*x*x/(2*want*want); q=Math.round((A.a+x)/ds)%N; gx=C.F[q]+C.y[q]; if(y<=gx+0.02) break; }
      if(x>=d){ want=A.vx; return; }
      A.vx=want; A.b=A.a+x; A.yb=C.F[q]+C.y[q];
    } else {
      var den1=d*ARC_TAN-dy;
      /* brief 75 (defect 8): a gap the run-up cannot clear even at ARC_TAN (it asked for more speed than the road brings: 110 lips over 15 m/s^2, the big outdoor doubles) has its landing
         LOWERED at build (the landing mound scaled down, at most LAND_DROP of its height at the touch) until the road's speed clears it; only what is still missing is asked of the lip */
      if(A.lr0!=null&&den1>0.05&&G*d*d/(2*den1)>want*want){ var ibq=ib%N, hT=C.F[ibq], need=dy-(d*ARC_TAN-G*d*d/(2*want*want)), dd=Math.min(need,LAND_DROP*hT);
        if(hT>0.1&&dd>0.02){ var fk=(hT-dd)/hT, q0=Math.round(A.lr0/ds), q1=Math.round(A.lr1/ds); for(q=q0;q<=q1;q++) C.F[((q%N)+N)%N]*=fk; A.yb-=dd; dy-=dd; den1=d*ARC_TAN-dy; A.low=+dd.toFixed(2); } }
      if(den1>0.05) want=Math.max(want,Math.sqrt(G*d*d/(2*den1)));   /* (a gap must be cleared: never steeper than ARC_TAN; the rest is the lip's pop) */
      if(!(want<A.vx-0.01)) return;
      A.vx=want; A.tan=dy/d+G*d/(2*want*want);
    }
    A.peak=A.ya+A.vx*A.vx*A.tan*A.tan/(2*G); A.land=A.tan-G*(A.b-A.a)/(A.vx*A.vx); A.fit=1;
  });
}
/* brief 119: a real track's lanes are jump after jump: a flight is never quicker than the bike can get from the last landing to this lip (ACAP), nor so quick that it could not be slowed for the next one (BRAKE):
   the take-off gets steeper and the flight slower, down to the same landing (as fitArcs) */
function evenArcs(C){
  var A=C.arcs, n=A.length, L=C.L, it, i; if(n<2) return;
  function slow(q,v){ if(q.vx<=v+0.02||q.kind==="drop") return; var d=q.b-q.a, dy=q.yb-q.ya, vmin=Math.sqrt(G*d*d/(2*Math.max(0.05,d*ARC_TAN-dy))); v=Math.max(v,vmin); if(q.vx<=v+0.02) return; q.vx=v; q.tan=dy/d+G*d/(2*v*v); q.peak=q.ya+v*v*q.tan*Math.abs(q.tan)/(2*G); q.land=q.tan-G*d/(v*v); q.fit=1; }
  A.forEach(function(q){ var ib=Math.round(q.b/C.ds), vL=1e9; for(i=1;i<=6;i++) vL=Math.min(vL,C.v[(ib+i)%C.N]); slow(q,1.03*vL); });   /* (C.v: still the free profile of fitArcs: a jump into a corner lands no quicker than the corner's braking allows) */
  for(it=0;it<3;it++){
    for(i=0;i<n*2;i++){ var p=A[i%n], q=A[(i+1)%n], g=((q.a-p.b)%L+L)%L; if(g<L*0.5) slow(q,Math.sqrt(p.vx*p.vx+2*ACAP*0.8*Math.max(0.5,g))); }
    for(i=n*2;i>0;i--){ var p2=A[(i-1)%n], q2=A[i%n], g2=((q2.a-p2.b)%L+L)%L; if(g2<L*0.5) slow(p2,Math.sqrt(q2.vx*q2.vx+2*BRAKE*0.9*Math.max(0.5,g2))); }
  }
}
/* time from the finish line to loop distance s on a flying lap, and its inverse */
/* E4 (2026-12-27, "smooth as silk"): the leader's clock between the table's nodes is a monotone cubic (Fritsch-Carlson tangents), not a straight line: a straight line made the SPEED a staircase (it stepped at
   every node: -0.28 m/s every 0.9 m while braking at 18 m/s, a 20 Hz spike of acceleration the bike's springs and the rider's body felt as a buzz). The times AT the nodes are exactly the table's: the same race, the
   same lap times; between them the clock bends by millimetres. tAt and sAt are exact inverses (Newton on the cell). */
function hSl(A,i,ds,n,per,T){ var a=i>0?A[i-1]:(per?A[n-1]-T:A[0]-(A[1]-A[0])), b=A[i], c=i+1<=n?A[i+1]:(per?T+A[1]:A[n]+(A[n]-A[n-1])), s0=(b-a)/ds, s1=(c-b)/ds; if(!(s0>0&&s1>0)) return 0; var m=(s0+s1)/2, lim=3*Math.min(s0,s1); return m>lim?lim:m; }
function hCell(A,i,u,ds,n,per,T){ var m0=hSl(A,i,ds,n,per,T), m1=hSl(A,i+1,ds,n,per,T), u2=u*u, u3=u2*u; return (2*u3-3*u2+1)*A[i]+(u3-2*u2+u)*ds*m0+(-2*u3+3*u2)*A[i+1]+(u3-u2)*ds*m1; }
function hInv(A,i,t,ds,n,per,T){ var a=A[i], b=A[i+1], u=(t-a)/Math.max(1e-9,b-a), lo=0, hi=1, k, v; if(u<0) u=0; if(u>1) u=1; for(k=0;k<7;k++){ v=hCell(A,i,u,ds,n,per,T)-t; if(v>0) hi=u; else lo=u; var e=1e-4, d=(hCell(A,i,Math.min(1,u+e),ds,n,per,T)-hCell(A,i,Math.max(0,u-e),ds,n,per,T))/(Math.min(1,u+e)-Math.max(0,u-e)), nu=d>1e-9?u-v/d:(lo+hi)/2; if(!(nu>lo&&nu<hi)) nu=(lo+hi)/2; if(Math.abs(nu-u)<1e-7){ u=nu; break; } u=nu; } return u; }
/* (release check 2026-12-27: the cubic only on the view's own course, C.e4 = 1 (race3d.js courseOf). The model's course (Layouts.startInfo: the start's time to turn 1, causes.js's places, racecraft.js's
   turns) reads the clock BETWEEN the nodes too, so it keeps the straight line: with the cubic everywhere 24 of 24 test seasons rode differently from the live game) */
function tAt(C,s){ s=wrap(C,s); var f=s/C.ds, i=Math.floor(f); if(i>=C.N) return C.Tlap; return C.e4?hCell(C.t,i,f-i,C.ds,C.N,true,C.Tlap):C.t[i]+(C.t[i+1]-C.t[i])*(f-i); }
function sAt(C,t){ t=((t%C.Tlap)+C.Tlap)%C.Tlap; var T=C.t, lo=0, hi=C.N; while(hi-lo>1){ var m=(lo+hi)>>1; if(T[m]<=t) lo=m; else hi=m; } return (lo+(C.e4?hInv(T,lo,t,C.ds,C.N,true,C.Tlap):(t-T[lo])/Math.max(1e-9,T[lo+1]-T[lo])))*C.ds; }

function vAt(C,s){ return sample(C,C.v,s); }

/* ---------------- the start: from the gate to where it joins the loop ---------------- */
function startPath(C,Lo){
  var S=Lo.start, P=null, o={};
  if(!S){ S={join:Lo.gateS||0,gateW:Lo.gateW||(C.kind==="stadium"?17:36),gateAt:0}; }
  if(S.path){ var tt=turtle(S.x0,S.z0,(S.th0||0)*PI/180,S.path); P=tt.P; }
  else if(S.pts){
    /* a spline start that MERGES into the loop: its last point is the loop's point at joinF, the one before it 18 m back along the loop's
       heading (so it joins tangentially) */
    var js=(S.joinF||0)*C.L; frame(C,js,o);
    var pts=S.pts.slice(0,-1).concat([[o.x-Math.cos(o.th)*18,o.z-Math.sin(o.th)*18,o.y],[o.x,o.z,o.y]]);
    P=spline(S.asis?S.pts.slice(0,-1).concat([[o.x,o.z,o.y+sample(C,C.F,js)]]):pts,false,0.25); S.join=js;   /* (asis: a real start already runs into the lap, brief 117) */
  }
  var St={n:0,L:0};
  if(P){
    St=resample(P,false,C.ds);
    if(S.fwd>0){ var fw=Math.min(St.n-40,Math.round(S.fwd/St.ds)); if(fw>0){ ["x","z","y","th","k"].forEach(function(q){ St[q]=St[q].slice(fw); }); St.n-=fw; } }   /* (brief 91: the gate a few metres further on: layouts.js GATE_FWD) */
    St.L=(St.n-1)*St.ds;
    /* the start's width: the gate's width at the gate, easing to the loop's width by the first turn */
    var gw=S.gateW||24, nw=St.n; St.hw=new Float64Array(nw);
    for(var i=0;i<nw;i++){ var s=i*St.ds; St.hw[i]=S.hwA?lerpA(S.hwA,i/Math.max(1,nw-1),false):lerp(gw/2,(Lo.width||7.5)/2,sstep(S.narrow0||10,S.narrow1||(St.L*0.75),s)); }
    oneRow(St,C.kind==="outdoor"?ROW_MX:ROW_SX);
  } else if(Lo.startLen){
    /* the gate on the loop (the shared format): the start straight is the loop itself, widened for the gate */
    var g0=S.join||0;
    for(var s2=g0-6;s2<=g0+Lo.startLen+6;s2+=C.ds){ var i2=Math.round(wrap(C,s2)/C.ds)%C.N; C.hw[i2]=Math.max(C.hw[i2],lerp((S.gateW||24)/2,C.hw[i2],sstep(g0+8,g0+Lo.startLen,s2))); }
  }
  C.S=St; C.join=S.join||0; C.gateW=S.gateW||24; C.gateAt=S.gateAt!=null?S.gateAt:2;   /* the gate stands gateAt metres along the start */
  C.startLen=St.n?0:(Lo.startLen||0); C.hsD=St.n?(St.n-1)*C.ds+(Lo.startHs||0):Math.max(40,C.startLen||80);   /* the run to turn 1 (the holeshot) ends here */
  var join=C.join, m=St.n?St.n-1:0;
  C.Ls=m*C.ds; C.m1=m;
  /* lap 1 = the start path, then the loop from join to the finish line; with the gate ON the loop just before the line, the first crossing
     doesn't count (the race starts behind the line): lap 1 runs on round to the line once more */
  var d0=wrap(C,-join); if((!St.n||Lo.prof||(Lo.real&&!Lo.line1))&&d0<0.35*C.L) d0+=C.L;   /* (line1, brief 119: this round's real first lap shows that the first time over the line was lap 1) */
  var nl=Math.round(d0/C.ds), tot=m+nl, v=new Float64Array(tot+1), vm=new Float64Array(tot+1), fx=new Float64Array(tot+1), k, ji=Math.round(join/C.ds);
  for(k=0;k<=tot;k++){
    if(k<m){ var R=1/Math.max(1e-4,Math.abs(St.k[k])); vm[k]=Math.min(Lo.vtop||(C.kind==="outdoor"?23:18),Math.sqrt((4.0+4)*R)); fx[k]=0; }
    else { var li=((ji+(k-m))%C.N+C.N)%C.N; vm[k]=C.vmax[li]; fx[k]=C.fix[li]; }
  }
  function prof(){
    v[0]=0;
    for(k=1;k<=tot;k++){ var a=k-1; var acc=Math.sqrt(v[a]*v[a]+2*accel(v[a],0,Lo.acc)*C.ds*(a<m?1.15:1)); v[k]=fx[k]?fx[k]:Math.min(vm[k],acc); }
    for(k=tot-1;k>=1;k--){ var dec=Math.sqrt(v[k+1]*v[k+1]+2*BRAKE*C.ds); v[k]=fx[k]?fx[k]:Math.min(v[k],dec,vm[k]); }
    /* the end of lap 1 meets the flying lap at the line */
    v[tot]=C.v[0];
    var t=new Float64Array(tot+1); t[0]=0;
    for(k=0;k<tot;k++) t[k+1]=t[k]+C.ds/Math.max(0.6,(v[k]+v[k+1])/2);
    return {v:v,t:t,T:t[tot]};
  }
  C.n1=St.n; C.D1=tot*C.ds; C.asis=!!(S.asis&&St.n); C.traced=prof(); C.ridden=null; road(C,false);
  if(C.asis){ evenStart(St); vm=vm.slice(); v=new Float64Array(tot+1); for(k=0;k<m;k++) vm[k]=Math.min(Lo.vtop||(C.kind==="outdoor"?23:18),Math.sqrt(8/Math.max(1e-4,Math.abs(St.k[k])))); C.ridden=prof(); }
  C.vm1=vm; C.acc1=Lo.acc||1;   /* (vm1, acc1: the road's own limits on lap 1, for the launch below) */
  /* brief 76 (fix25, the outdoor slip frame): lap 1's loop part is nl samples long (rounded) but the road from the join to the line is d0, up to half a sample (0.25 m) more or less, so at
     the line a bike was drawn 0.24 m BACK along the loop in one frame (Southwick: s 0.19 -> 0.05; a stall drawn up to 164 deg off the path, every rider, every lap 1 -> 2). The loop
     position on lap 1 is stretched by k1 (0.9999 .. 1.0001) so it reaches the line exactly at D1. Drawing only: D1, T1, the profile and the lap times are as before */
  C.k1=nl>0&&C.kind==="outdoor"?d0/(nl*C.ds):1;   /* (outdoor courses for now: the stadium lab stays as it was, brief 76; the same seam is there, queued) */
}
/* brief 91: which times lap 1 goes by (v1, t1, T1). A measured or traced start road has small kinks; as traced each of them is a slow spot (one "allowed" 13 km/h where the road that is ridden allows 34). C.traced = with them: every
   race made before the gate start, and every race with the row Off, is timed and drawn by it as ever. C.ridden = the evened road: only a race with the gate start goes by it (its launch and its drawing, race3d.js setModel) */
function road(C,ridden){ var R=ridden&&C.ridden?C.ridden:C.traced; if(R){ C.v1=R.v; C.t1=R.t; C.T1=R.T; } return C; }
/* brief 91: ONE EQUAL ROW (the CEO: "all riders lined up equally on the gate"): the start is at least this wide (half, in metres) at the gate: 22 riders in a stadium, 40 outdoors, about 1 m each. A traced start that is narrower
   (it stands on the lap's own lane, or a lane runs beside it: 9 of 175, the ground there is flat) is as wide at the gate and closes in to its own width over the first 45 m (outdoors 14) */
var ROW_SX=10.04, ROW_MX=19.4;
function oneRow(St,need){ var a=Math.min(St.n-1,Math.round(2/St.ds)), i, w; if(St.hw[a]>=0.93*need) return; var to=need===ROW_MX?14:Math.min(45,0.6*St.L); for(i=0;i<St.n;i++){ w=lerp(need,St.hw[i],sstep(4,to,i*St.ds)); if(w>St.hw[i]) St.hw[i]=w; } }
/* the rows on the gate (race3d.js gridBuild: the riders, r3d-world.js gateBuild: the pads): hw = the start's half width there. ONE row, about 1 m between neighbours; only where the field is far too big for the gate (the 40 riders
   of a Triple Crown night's qualifying race on a stadium's 20 m) two rows, one behind the other, a bike's length apart */
function gateRows(n,hw){ var use=Math.max(1.5,hw-0.55), one=n<=11||2*use/Math.max(1,n-1)>=0.86, rows=one?1:Math.ceil(n/(Math.floor(2*use/0.9)+1)), per=Math.ceil(n/rows); return {use:use,rows:rows,per:per,P:Math.min(n>11?1.0:2.0,2*use/Math.max(1,per-1)),back:2.35}; }
/* brief 91: a measured start road has small kinks (a few centimetres every 3 m: the points are rounded to 10 cm). On a line 4 m wide nobody sees them; on a gate 40 m wide a rider 15 m from the middle swings like the
   end of a lever: his speed over the ground jumped by half and more, again and again, in the first 30 m. The line is evened out over about 7 m (its two ends stay where they are), for the road that is drawn and ridden;
   the times as traced (C.traced) stay as they are */
function evenStart(St){
  var n=St.n, W=Math.round(7/St.ds), q, i, j, A=[St.x,St.z];
  if(n<4*W) W=Math.floor(n/4); if(W<2) return;
  for(q=0;q<2;q++) for(var pass=0;pass<3;pass++){ var a=A[q], b=new Float64Array(n);
    for(i=0;i<n;i++){ var wi=Math.floor(W*Math.min(1,(n-1-i)*St.ds/25)), s=0; for(j=-wi;j<=wi;j++) s+=i+j<0?2*a[0]-a[-i-j]:a[i+j]; b[i]=s/(2*wi+1); }   /* (less and less over the last 25 m: the bend into the lap stays) */
    for(i=0;i<n;i++) a[i]=b[i]; }
  for(i=0;i<n;i++){ var p0=Math.max(0,i-1), p1=Math.min(n-1,i+1); St.th[i]=Math.atan2(St.z[p1]-St.z[p0],St.x[p1]-St.x[p0]); }
  var w=Math.max(1,Math.round(2/St.ds)), K=new Float64Array(n); for(i=0;i<n;i++){ var u=Math.max(0,i-w), v=Math.min(n-1,i+w), d=St.th[v]-St.th[u]; while(d>PI) d-=TAU; while(d<-PI) d+=TAU; K[i]=d/((v-u)*St.ds); }
  St.k=smooth(K,Math.max(1,Math.round(3/St.ds)),false);
}
/* ---------------- brief 91: THE LAUNCH (the CEO, 2026-12-23: "as soon as that gate drops the riders go quick! There should be no delay") ----------------
   The standing start above is the gentle drive of a lap simulation (0 to 50 km/h in 3.7 s). This is how a race bike leaves the gate: full gas at once (LA0 m/s^2, less by LA1 for every m/s: 0 to 50 km/h in about
   2.2 s), up to the road's own speed limit, off the gas only for turn 1. rate = course seconds per race second (the race's pace); th = the course time of turn 1 (as race3d.js tauPr and layouts.js startInfo have it).
   -> {T: ms from the drop to turn 1, q: the share (of 10000) of the road's time to turn 1 that is ridden after every T / (q.length - 1) ms}. It is the SHAPE of the front rider's start in the race model (beat.js lcF);
   the view turns the share back into metres with dOfT, so what is drawn, timed and called is this one ride. The road's profile (v1, t1) is not touched: races saved before ride and look as they did */
var LA0=7.6, LA1=0.17;
/* THE LAUNCH, version 2 (the gate team, 2026-12-27: "0 to 50 km/h in about 1.5 s", a race made from now on: nv = 2, the result carries v = 2 and beat.js lcF reads it): the clutch is let out over LR2 s, then LA2 m/s^2 less LB2 for every
   m/s (0 to 50 km/h in 1.55 s, about 10.5 m from the gate at 1.5 s, 80 km/h at 3 s where the road allows it). A race made before keeps the launch it was made with (its tm.lc), and the view's lanes read the old one (race3d.js slInit) */
var LA2=11.5, LB2=0.32, LR2=0.05;
function launch(C,rate,th,ek,nv){
  var was=C.t1; road(C,true); if(C.ridden) th=Math.max(0.05*C.T1,Math.min(0.6*C.T1,tOfD(C,C.hsD)));   /* (the share of the road that is ridden: race3d.js draws a race with the gate start by it) */
  try{ var L=launch1(C,rate,th,ek>0?ek:1,nv>=2); if(L&&nv>=2) L.v=2; return L; } finally { road(C,was!==C.traced.t); }
}
function launch1(C,rate,th,ek,v2){   /* (ek: the bike of the year, 1 = today's: a bike of 1985 leaves the gate at 0.84 of the push; layouts.js eraK, a race made from now on) */
  var ds=C.ds, t1=C.t1, kh=1, k, q=rate>0?rate:1, h=0.005, A0=v2?LA2:LA0, A1=v2?LB2:LA1; while(kh<t1.length-1&&t1[kh]<th) kh++;
  var cap=new Float64Array(kh+1); cap[kh]=C.v1[kh]; for(k=kh-1;k>=0;k--) cap[k]=Math.min(C.vm1[k],Math.sqrt(cap[k+1]*cap[k+1]+2*BRAKE*ds));
  function capAt(D){ var f=D/ds, i=Math.floor(f); return i>=kh?cap[kh]:cap[i]+(cap[i+1]-cap[i])*(f-i); }
  var v, D, tau, off, n, T, vm, e, cor=1e9;   /* (cor: the first real corner: a bend that takes more than a fifth of his speed) */
  function ride(first){ v=0; D=0; tau=[0]; off=false; n=0; T=0; vm=0; e=0;
    while(n<12000){ var a=off?q*q*accel(v/q,0,C.acc1)*1.15:Math.max(1.5*ek,ek*(A0-A1*v))*(v2?Math.min(1,(n+0.5)*h/LR2):1), w=v+a*h, c=q*capAt(D+v*h); if(w>c){ if(c<v-1e-9) off=true; w=c; }   /* (off: he is on the brakes for turn 1: from there the lap's own drive) */
      D+=(v+w)/2*h; v=w; n++; if(D<cor){ if(v>vm) vm=v; if(v>=0.985*vm) e=D; else if(first&&v<0.8*vm) cor=D; } var x=tOfD(C,D); tau.push(x); if(x>=th){ T=(n-1+(th-tau[n-1])/Math.max(1e-9,x-tau[n-1]))*h; break; } } }
  ride(true);
  /* THE SPEED ONLY CLIMBS up to the brakes for turn 1, or for a real corner before it (e): a mild bend in the start road before them (Ironman: one long right-hander, 20 m/s allowed at its start, 17.7 in its middle, 21 behind it) is ridden at the speed of its
     tightest spot from the first metre he has it, never braked for (he braked at up to 9 m/s^2 for it in the middle of the start) */
  if(T>0){ for(k=Math.min(kh,Math.floor(e/ds))-1;k>=0;k--) if(cap[k]>cap[k+1]) cap[k]=cap[k+1]; ride(false); }
  if(!(T>0)) return null;
  T=Math.round(T*100)*10; var m=Math.max(4,Math.round(T/100)), out=[0]; for(k=1;k<m;k++){ var g=k*T/m/1000/h, j=Math.min(tau.length-2,Math.floor(g)); out.push(Math.round(Math.min(1,(tau[j]+(tau[j+1]-tau[j])*(g-j))/th)*10000)); } out.push(10000);
  return {T:T,q:out,e:Math.round(e*10)/10};   /* (e: the metres from the gate where the open straight ends: the brakes for the first corner) */
}
/* race distance D (the gate = 0; lap 1 ends at D1, then every lap is L) -> where the rider is */
function atD(C,D,o){
  o=o||{};
  if(D<0) D=0;
  if(D<C.D1){
    o.lap=1;
    if(C.S.n&&D<C.Ls){ o.onStart=true; o.d=D; o.s=-1; return o; }
    o.onStart=false; o.s=wrap(C,C.join+(D-C.Ls)*(C.k1||1)); o.d=D; return o;
  }
  var x=D-C.D1, n=Math.floor(x/C.L); o.lap=2+n; o.onStart=false; o.s=x-n*C.L; o.d=D; return o;
}
/* the speed at race distance D on the leader's schedule (lap 1 from the standing start) */
function vOfD(C,D){
  if(D<C.D1){ var f=Math.max(0,D)/C.ds, i=Math.floor(f), j=Math.min(i+1,C.v1.length-1); return C.v1[i]+(C.v1[j]-C.v1[i])*(f-i); }
  var x=D-C.D1, n=Math.floor(x/C.L); return vAt(C,x-n*C.L);
}
/* the leader's clock: time since the gate drop at race distance D, and the inverse. (GCELL, brief 91: in the first 40 m from the gate a bike gathers speed evenly INSIDE each half metre of the road; it used to ride
   every half metre at one speed: 1 m/s, then 3, then 4: a stair in the first second off the gate. The times at the half metres are as they were) */
var GCELL=80;
function tOfD(C,D){
  if(D<=0) return 0;
  if(D<C.D1){ var f=D/C.ds, i=Math.floor(f), u=f-i; if(i<GCELL){ var a=C.v1[i], b=C.v1[i+1]; u=u*(a+b)/Math.max(1e-9,a+Math.sqrt(a*a+(b*b-a*a)*u)); } if(C.e4&&i>=GCELL&&i+1<C.t1.length) return hCell(C.t1,i,u,C.ds,C.t1.length-1,false,0); return C.t1[i]+(C.t1[Math.min(i+1,C.t1.length-1)]-C.t1[i])*u; }
  var x=D-C.D1, n=Math.floor(x/C.L); return C.T1+n*C.Tlap+tAt(C,x-n*C.L);
}
function dOfT(C,T){
  if(T<=0) return 0;
  if(T<C.T1){ var A=C.t1, lo=0, hi=A.length-1; while(hi-lo>1){ var m=(lo+hi)>>1; if(A[m]<=T) lo=m; else hi=m; } var u=(T-A[lo])/Math.max(1e-9,A[lo+1]-A[lo]); if(lo<GCELL){ var a=C.v1[lo], b=C.v1[lo+1]; u=u*(2*a+(b-a)*u)/Math.max(1e-9,a+b); } if(C.e4&&lo>=GCELL&&lo+2<A.length) u=hInv(A,lo,T,C.ds,A.length-1,false,0); return (lo+u)*C.ds; }
  var x=T-C.T1, n=Math.floor(x/C.Tlap); return C.D1+n*C.L+sAt(C,x-n*C.Tlap);
}
/* lap n (1-based) starts at race distance: 0 for lap 1 (the gate), D1 + (n - 2) L after */
function lapStartD(C,n){ return n<=1?0:C.D1+(n-2)*C.L; }
/* the race distance in lap n where the loop distance is s (null if lap 1 doesn't pass there) */
function dInLap(C,n,s){
  s=wrap(C,s);
  if(n<=1){ var d=C.Ls+wrap(C,s-C.join)/(C.k1||1); return d<=C.D1?d:null; }
  return C.D1+(n-2)*C.L+s;
}
/* the start path's point at distance d */
function startFrame(C,d,o){
  var S=C.S; o=o||{}; var f=clamp(d/S.ds,0,S.n-1), i=Math.floor(f), j=Math.min(S.n-1,i+1); f-=i;
  o.x=S.x[i]+(S.x[j]-S.x[i])*f; o.z=S.z[i]+(S.z[j]-S.z[i])*f; o.y=S.y[i]+(S.y[j]-S.y[i])*f;
  var a=S.th[i], b=S.th[j], dd=b-a; while(dd>PI) dd-=TAU; while(dd<-PI) dd+=TAU; o.th=a+dd*f; if(C.e4){ var g=dd*f*(1-f)/2; o.x+=g*(S.z[j]-S.z[i]); o.z-=g*(S.x[j]-S.x[i]); } o.k=S.k[i]; o.hw=S.hw[i]; o.sand=0; o.tag="start";
  return o;
}

/* ---------------- camera spots: where a TV camera stands for each section (the side with room, off the track) ---------------- */
function nearest(C,x,z,skipS,skipW){
  var best=1e9, i, st=Math.max(1,Math.round(2/C.ds));
  for(i=0;i<C.N;i+=st){ var s=i*C.ds; if(skipS!=null){ var dd=Math.abs(s-skipS); dd=Math.min(dd,C.L-dd); if(dd<skipW) continue; } var d=Math.hypot(C.x[i]-x,C.z[i]-z)-C.hw[i]; if(d<best) best=d; }
  if(C.S&&C.S.n){ for(i=0;i<C.S.n;i+=st){ var d2=Math.hypot(C.S.x[i]-x,C.S.z[i]-z)-C.S.hw[i]; if(d2<best) best=d2; } }
  return best;
}
function cameraSpots(C){
  var spots=[], o={};
  C.feats.forEach(function(f){
    var mid=(f.from+f.to)/2; frame(C,mid,o);
    var best=null;
    [1,-1].forEach(function(side){
      for(var dist=9;dist<=22;dist+=3.5){
        var nx=-Math.sin(o.th)*side, nz=Math.cos(o.th)*side, x=o.x+nx*(o.hw+dist), z=o.z+nz*(o.hw+dist);
        var room=nearest(C,x,z,mid,(f.to-f.from)/2+25);
        var sc=Math.min(room,8)+(side===C.finSide?0:0.5)-dist*0.08;
        if(room>1.2&&(!best||sc>best.sc)) best={x:x,z:z,side:side,dist:dist,sc:sc};
      }
    });
    if(best) spots.push({k:f.k,name:f.name,from:f.from,to:f.to,mid:mid,x:best.x,z:best.z,side:best.side,y:o.y,big:f.big});
  });
  C.spots=spots;
}

/* ---------------- the pack: gaps (seconds behind the leader's clock) from the running order and the cards ---------------- */
/* order = seats by place (riders still in); cnt = cards held. The gap to the rider ahead grows with the card gap; the whole field is
   scaled to stay inside a fraction of the lap (no lapping in a race of cards). */
function gaps(order,cnt,lapT,o){
  o=o||{};
  var base=o.base!=null?o.base:0.48, extra=o.extra!=null?o.extra:1.5, g={}, acc=0, prev=null;
  order.forEach(function(s,i){
    if(i===0){ g[s]=0; prev=s; return; }
    var d=Math.max(0,(cnt[prev]||0)-(cnt[s]||0));
    acc+=base+extra*Math.min(1,d/24)+(o.jit?((s*7919)%13)/13*0.12:0);
    g[s]=acc; prev=s;
  });
  var lim=(o.frac||0.42)*lapT;
  if(acc>lim){ var sc=lim/acc; for(var k in g) g[k]*=sc; }
  return g;
}

MX.Course={build:build,ground:ground,frame:frame,airAt:airAt,wrap:wrap,sample:sample,tAt:tAt,sAt:sAt,vAt:vAt,vOfD:vOfD,atD:atD,tOfD:tOfD,dOfT:dOfT,launch:launch,road:road,gateRows:gateRows,
  lapStartD:lapStartD,dInLap:dInLap,startFrame:startFrame,gaps:gaps,hash:hash,rng:rng,turtle:turtle,spline:spline,G:G};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Course;
})(typeof window!=="undefined"?window:globalThis);
