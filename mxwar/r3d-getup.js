/* MOTOCROSS WAR 3D — THE GET-UP (number 8; the CEO, 2026-12-23: "If its a small normal fall most of the time riders will get up using real life body physics and get back on the bike.."). Pure numbers: no THREE, no DOM.
   What a rider does from the moment he lies still (crashsim.js) until he stands beside the bike he has picked up. Everything rests on CONTACTS: a hand, a knee or a boot that carries him is a fixed point of the dirt and stays there until it is lifted and set
   down somewhere else; the hips and the chest are led over those points, arms and legs reach them by two-bone IK (real lengths, a knee and an elbow that bend one way). So no foot slides and nothing jumps: the first picture of the get-up is the last one of the
   fall. On his back or his side he rolls over (the free arm and the knee on top cross over first, the hips follow), both hands down, up on hands and knees, one boot forward between the hands, up through that leg, the other boot beside it; then he walks (steps
   planned along the way: one boot down while the other swings, heel off, toe off), stands to the bike, bends knees and hips, takes the grip and the tail, and lifts: slowly at first, his own weight against it.
   All of it in the world's own frame; the angles of a part of the body: [heading, how far it leans forward (0 upright, 90 degrees lying), the turn round its own long axis (0 face down when it lies, +-180 degrees on his back)]. J = the drawn joints (crashsim.js).
   planRise(P, fw) once, when he lies still: the way up; planWalk(P, L) once, when the times are known; lieAt, riseAt, walkAt, liftAt(..., t, J) every frame (nothing is allocated). */
import {NJ,BALLS,HEA,CHE,PEL,mixJ} from "./crashsim.js";
const PI=Math.PI, D=PI/180;
const clamp=(x,a,b)=>x<a?a:x>b?b:x, sst=(a,b,x)=>{ const t=clamp((x-a)/((b-a)||1e-9),0,1); return t*t*(3-2*t); }, lerp=(a,b,t)=>a+(b-a)*t;
const angW=a=>{ a=(a+PI)%(2*PI); if(a<0) a+=2*PI; return a-PI; };
/* ---------------- tracks: values at keys; flow = goes through them without stopping (monotone cubic), else it stops at every key (a planted point) ---------------- */
function track(n,keys,flow){ const ks=keys.filter((k,i)=>i===0||k[0]>keys[i-1][0]+1e-6), m=ks.length, U=new Float64Array(m), V=new Float64Array(m*n), T=new Float64Array(m*n), H=new Float64Array(m);
  ks.forEach((k,i)=>{ U[i]=k[0]; for(let j=0;j<n;j++) V[i*n+j]=k[1][j]; H[i]=k[2]||0; });
  if(flow) for(let i=1;i<m-1;i++) for(let j=0;j<n;j++){ const a=(V[i*n+j]-V[(i-1)*n+j])/(U[i]-U[i-1]), b=(V[(i+1)*n+j]-V[i*n+j])/(U[i+1]-U[i]); T[i*n+j]=a*b<=0?0:2*a*b/(a+b); }
  return {n:n,m:m,U:U,V:V,T:T,H:H,flow:!!flow}; }
function at(K,u,o,k){ const n=K.n, m=K.m, U=K.U, V=K.V, T=K.T; if(u<=U[0]||m<2){ for(let j=0;j<n;j++) o[k+j]=V[j]; return; } if(u>=U[m-1]){ for(let j=0;j<n;j++) o[k+j]=V[(m-1)*n+j]; return; }
  let i=0; while(i<m-2&&u>U[i+1]) i++; const h=U[i+1]-U[i], w=(u-U[i])/h, a=i*n, b=a+n, w2=w*w, w3=w2*w;
  if(K.flow){ const h00=2*w3-3*w2+1, h10=w3-2*w2+w, h01=-2*w3+3*w2, h11=w3-w2; for(let j=0;j<n;j++) o[k+j]=h00*V[a+j]+h10*h*T[a+j]+h01*V[b+j]+h11*h*T[b+j]; }
  else { const e=3*w2-2*w3; for(let j=0;j<n;j++) o[k+j]=V[a+j]+(V[b+j]-V[a+j])*e; if(K.H[i+1]) o[k+1]+=K.H[i+1]*Math.sin(PI*Math.min(1,w*1.02)); } }
/* ---------------- turns ---------------- */
/* [heading, lean, own turn] -> a turn (x y z w): Ry(-heading) * Rz(-lean) * Ry(own turn) */
function turnOf(o,k,ps,th,ph){ const a=-ps/2, b=-th/2, c=ph/2, sa=Math.sin(a), ca=Math.cos(a), sb=Math.sin(b), cb=Math.cos(b), sc=Math.sin(c), cc=Math.cos(c);
  /* Ry(a) Rz(b) = (sa sb, sa cb, ca sb, ca cb) */ const x=sa*sb, y=sa*cb, z=ca*sb, w=ca*cb; o[k]=x*cc-z*sc; o[k+1]=w*sc+y*cc; o[k+2]=z*cc+x*sc; o[k+3]=w*cc-y*sc; }
function anglesOf(q,k,fallback){ const x=q[k], y=q[k+1], z=q[k+2], w=q[k+3], yx=2*(x*y-w*z), yy=1-2*(x*x+z*z), yz=2*(y*z+w*x), xx=1-2*(y*y+z*z), xz=2*(x*z-w*y), zx=2*(x*z+w*y), zz=1-2*(x*x+y*y), th=Math.acos(clamp(yy,-1,1)), ps=Math.sin(th)>0.2?Math.atan2(yz,yx):Math.abs(xx)+Math.abs(xz)>0.2?Math.atan2(xz,xx):fallback;
  /* the front and the right hand of the part, seen in the plane square to its long axis: x at own turn 0 = the lean's front */
  const c=Math.cos(ps), s=Math.sin(ps), fz0=-xx*s+xz*c, rz0=-zx*s+zz*c; /* right-hand axis R(ps, th) z = (-s, 0, c): x = x0 cos - z0 sin, z = z0 cos + x0 sin */ return [ps,th,Math.atan2(-fz0,rz0)]; }
const QA=new Float64Array(16);
function slerp(o,k,A,a,B,b,u){ const s=A[a]*B[b]+A[a+1]*B[b+1]+A[a+2]*B[b+2]+A[a+3]*B[b+3]<0?-1:1; let l=0; for(let j=0;j<4;j++){ const v=A[a+j]*(1-u)+B[b+j]*u*s; QA[12+j]=v; l+=v*v; } l=1/(Math.sqrt(l)||1); for(let j=0;j<4;j++) o[k+j]=QA[12+j]*l; }
function rot(q,k,x,y,z,o,n){ const a=q[k], b=q[k+1], c=q[k+2], w=q[k+3], tx=2*(b*z-c*y), ty=2*(c*x-a*z), tz=2*(a*y-b*x); o[n]=x+w*tx+b*tz-c*ty; o[n+1]=y+w*ty+c*tx-a*tz; o[n+2]=z+w*tz+a*ty-b*tx; }
/* ---------------- a body from its channels ---------------- */
/* C: 0..2 the pelvis, 3..5 its angles, 6..8 the chest's angles, 9..11 the head's angles, 12..14 / 15..17 the wrists, 18..20 / 21..23 the elbows' ways, 24..26 / 27..29 the hands' ways, 30..32 / 33..35 the ankles, 36..38 / 39..41 the knees' ways, 42, 43 / 44, 45 the boots' heading and how far the toe is down */
const C=new Float64Array(48), V=new Float64Array(24), HB=BALLS.filter(b=>b[0]===HEA||b[0]===CHE||b[0]===PEL);
const L1=0.29, L2=0.27, T1=0.43, T2=0.45;
/* THE WAY AN ELBOW OR A KNEE POINTS has weight: from picture to picture it swings round the line of its limb (critically damped, OMX rad a second at most) towards what the plan asks for: nothing twitches, nothing flips. The dirt under it is taken as a plane there: the lowest part of the joint's
   circle lies in it between two edges. A way that has to come out on the other side goes through when it dips in by 3 cm at most, waits at its own edge while the body is still coming up (to 10 cm), and goes over the top when it is deeper (a man who rolls over) */
let MEM=null, VM=null, MI=0, MK=0, MD=0;   /* the ways of this rider's last picture (elbows, knees), how fast they turn and which are on their way over the top; is there a last picture, how long ago */
let RU=-1;   /* (how far the way up is, 0 .. 1; -1: he does something else) */
const Q=new Float64Array(3), OMX=11, WF=15, wrp=a=>a>PI?a-2*PI:a<-PI?a+2*PI:a;   /* Q: the way the middle joint points now, square to the limb's line (dx, dy, dz) */
const edgeOf=(dep,r)=>{ if(dep<=0) return 0; const x=dep/r, x0=Math.min(0.5,0.03/r); return x<x0?x/x0*Math.acos(1-x0):Math.acos(1-Math.min(2,x)); };   /* (half of the angle that lies in the dirt; the first 3 cm softly: no snap as it comes free) */
function swing(k,gy,lo,cx,cy,cz,h,dx,dy,dz){ const g0=gy(cx,cz), sx=(gy(cx+0.15,cz)-g0)/0.15, sz=(gy(cx,cz+0.15)-g0)/0.15, j=k*3; let ux=Q[0], uy=Q[1], uz=Q[2], th=0, om=0, old=false, st=0, long=0;
  if(MK){ let x=MEM[j], y=MEM[j+1], z=MEM[j+2]; const w=x*dx+y*dy+z*dz; x-=w*dx; y-=w*dy; z-=w*dz; const l=Math.sqrt(x*x+y*y+z*z); if(l>0.05){ old=true; ux=x/l; uy=y/l; uz=z/l; om=VM[k*2]; long=VM[k*2+1]; } }
  const vx=dy*uz-dz*uy, vy=dz*ux-dx*uz, vz=dx*uy-dy*ux; if(old) th=Math.atan2(Q[0]*vx+Q[1]*vy+Q[2]*vz,Q[0]*ux+Q[1]*uy+Q[2]*uz);
  const nu=uy-sx*ux-sz*uz, nv=vy-sx*vx-sz*vz, r=Math.max(0.02,Math.sqrt(nu*nu+nv*nv)*h), e=Math.atan2(-nv,-nu), dep=g0+lo*Math.sqrt(1+sx*sx+sz*sz)-cy+r, b=edgeOf(dep,r); { const d=wrp(th-e); if(Math.abs(d)<b) th=wrp(e+(d<0?-b:b)); }
  if(!old){ st=th; om=0; long=0; } else if(MD>0){ const by=th>0?e>0&&e<th:e<0&&e>th, m=OMX*MD; let thru=false; if(!by||b<=0) long=0; else if(long||dep>0.10){ long=1; th-=th>0?2*PI:-2*PI; } else if(dep>0.03) th=th>0?e-b:e+b; else thru=true;
    const E=Math.exp(-WF*MD), q=(om-WF*th)*MD; st=th+(q-th)*E; om=(om-WF*q)*E; if(st>m||st<-m){ st=st>0?m:-m; om=st/MD; } if(!thru&&b>0){ const d=wrp(st-e); if(Math.abs(d)<b){ st=clamp(wrp(e+(d<0?-b:b)),-1.5*m,1.5*m); om=clamp(st/MD,-OMX,OMX); } } }
  const c=Math.cos(st), n=Math.sin(st); Q[0]=ux*c+vx*n; Q[1]=uy*c+vy*n; Q[2]=uz*c+vz*n; if(MEM){ MEM[j]=Q[0]; MEM[j+1]=Q[1]; MEM[j+2]=Q[2]; VM[k*2]=om; VM[k*2+1]=long; } }
function ik(J,m,e,sx,sy,sz,tx,ty,tz,a,b,px,py,pz,gy,lo){   /* root s, target t, lengths a, b, the way the middle joint points: J[m..] the middle joint, J[e..] the end (as far as the limb reaches) */
  let dx=tx-sx, dy=ty-sy, dz=tz-sz, d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6; const mx=a+b-0.004, mn=Math.abs(a-b)+0.07; const dd=d>mx?mx:d<mn?mn:d; dx/=d; dy/=d; dz/=d; const x=(a*a-b*b+dd*dd)/(2*dd), h=Math.sqrt(Math.max(0,a*a-x*x)), q=px*dx+py*dy+pz*dz; let nx=px-q*dx, ny=py-q*dy, nz=pz-q*dz, l=Math.sqrt(nx*nx+ny*ny+nz*nz);
  if(l<1e-5){ nx=-dx*dy; ny=1-dy*dy; nz=-dz*dy; l=Math.sqrt(nx*nx+ny*ny+nz*nz)||1; } Q[0]=nx/l; Q[1]=ny/l; Q[2]=nz/l; const cx=sx+dx*x, cy=sy+dy*x, cz=sz+dz*x;
  if(gy&&h>0.01) swing(MI,gy,lo,cx,cy,cz,h,dx,dy,dz); MI++;
  J[m]=cx+Q[0]*h; J[m+1]=cy+Q[1]*h; J[m+2]=cz+Q[2]*h; J[e]=sx+dx*dd; J[e+1]=sy+dy*dd; J[e+2]=sz+dz*dd; return d-dd; }
function body(P,J,t){   /* C -> J: the trunk first, never into the dirt, then the arms and the legs */
  const gy=P.world.gy; MEM=P.mem||(P.mem=new Float64Array(12)); VM=P.mev||(P.mev=new Float64Array(8)); MI=0; { const d=t-(P.memT!=null?P.memT:-9); MK=d>=0&&d<0.16?1:0; MD=MK?d:0; P.memT=t; } J[0]=C[0]; J[1]=C[1]; J[2]=C[2]; turnOf(J,3,C[3],C[4],C[5]); turnOf(J,10,C[6],C[7],C[8]); turnOf(J,14,C[9],C[10],C[11]);
  if(P.G&&P.G.w0>0){ const G=P.G, w=G.w0; slerp(J,3,J,3,G.q0,0,w); slerp(J,10,J,10,G.q0,4,w); } if(P.G&&P.G.wh>0) slerp(J,14,J,14,P.G.q0,8,P.G.wh);
  chest(J); let up=0; for(let i=0;i<HB.length;i++){ const b=HB[i], k=b[0]===PEL?0:7, q=b[0]===PEL?3:b[0]===CHE?10:14; if(b[0]===HEA){ rot(J,10,0.008,0.27,0,V,0); rot(J,14,b[1]+0.002,b[2]+0.08,b[3],V,3); V[0]+=V[3]; V[1]+=V[4]; V[2]+=V[5]; } else rot(J,q,b[1],b[2],b[3],V,0);
    const x=J[k]+V[0], z=J[k+2]+V[2], y=J[k+1]+V[1]-b[4]*0.97; const g=gy(x,z)-y; if(g>up) up=g; } if(up>0){ J[1]+=up; J[8]+=up; }
  for(let s=0;s<2;s++){ const sg=s?1:-1; rot(J,10,0,0.23,0.215*sg,V,0); const sx=J[7]+V[0], sy=J[8]+V[1], sz=J[9]+V[2], w=12+s*3, p=18+s*3, h=24+s*3, k=18+s*9; let wx=C[w], wy=C[w+1], wz=C[w+2]; const A=RU>=0?P.G.arc[s]:null; if(A&&RU>A[0]&&RU<A[1]){   /* (the arm swings round the shoulder, a wide swing in front of him and on the outside; the hand never goes into the dirt) */
      const q=sst(A[0],A[1],RU), l=armWay(sx,sy,sz,A,q); wx=sx+AR[9]*l; wz=sz+AR[11]*l; const n=Math.sin(PI*q), a=sy+AR[10]*l+0.06*n, b=gy(wx,wz)+0.05+0.03*n; wy=0.5*(a+b+Math.sqrt((a-b)*(a-b)+0.012*n*n)); }   /* (it touches down softly) */ ik(J,k,k+3,sx,sy,sz,wx,wy,wz,L1,L2,C[p],C[p+1],C[p+2],gy,0.048);
    const l=1/(Math.sqrt(C[h]*C[h]+C[h+1]*C[h+1]+C[h+2]*C[h+2])||1); J[k+6]=C[h]*l; J[k+7]=C[h+1]*l; J[k+8]=C[h+2]*l; }
  for(let s=0;s<2;s++){ const sg=s?1:-1; rot(J,3,0,-0.03,0.095*sg,V,0); const sx=J[0]+V[0], sy=J[1]+V[1], sz=J[2]+V[2], w=30+s*3, p=36+s*3, f=42+s*2, k=36+s*10; ik(J,k,k+3,sx,sy,sz,C[w],C[w+1],C[w+2],T1,T2,C[p],C[p+1],C[p+2],gy,0.070);
    turnOf(J,k+6,C[f],C[f+1],0); if(P.G&&P.G.wf>0) slerp(J,k+6,J,k+6,P.G.q0,12+s*4,P.G.wf); }
  return J;
}
/* the swing of an arm from A[2..4] to A[5..7] (points in the world) round the shoulder s, by way of A[8..10] (a direction) the wider the swing is: q 0..1 -> the direction in AR[9..11], returns how far the hand is from the shoulder; AR[12] = the length of the whole way */
const AR=new Float64Array(16);
const dirS=(k,a,b,q)=>{ const c=clamp(AR[a]*AR[b]+AR[a+1]*AR[b+1]+AR[a+2]*AR[b+2],-1,1), th=Math.acos(c), n=Math.sin(th); let p=1-q, w=q; if(n>0.02){ p=Math.sin((1-q)*th)/n; w=Math.sin(q*th)/n; } const x=AR[a]*p+AR[b]*w, y=AR[a+1]*p+AR[b+1]*w, z=AR[a+2]*p+AR[b+2]*w, l=1/(Math.sqrt(x*x+y*y+z*z)||1); AR[k]=x*l; AR[k+1]=y*l; AR[k+2]=z*l; return th; };
function armWay(sx,sy,sz,A,q){ let l=0, m=0; { const x=A[2]-sx, y=A[3]-sy, z=A[4]-sz; l=Math.sqrt(x*x+y*y+z*z)||1; AR[0]=x/l; AR[1]=y/l; AR[2]=z/l; } { const x=A[5]-sx, y=A[6]-sy, z=A[7]-sz; m=Math.sqrt(x*x+y*y+z*z)||1; AR[6]=x/m; AR[7]=y/m; AR[8]=z/m; }
  const w=1.7*sst(0.6,2.6,Math.acos(clamp(AR[0]*AR[6]+AR[1]*AR[7]+AR[2]*AR[8],-1,1))), x=AR[0]+AR[6]+A[8]*w, y=AR[1]+AR[7]+A[9]*w, z=AR[2]+AR[8]+A[10]*w, n=1/(Math.sqrt(x*x+y*y+z*z)||1); AR[3]=x*n; AR[4]=y*n; AR[5]=z*n;
  const a=dirS(9,0,3,q), b=dirS(12,3,6,q); dirS(9,9,12,q); AR[12]=(a+b)*0.5*(l+m)+Math.abs(l-m)*0.5; return l*(1-q)+m*q; }
/* the chest's joint from the pelvis: over the lower spine, half way between the two turns (as it is drawn) */
function chest(J){ slerp(QA,0,J,3,J,10,0.5); rot(J,3,0,0.10,0,V,0); rot(QA,0,0,0.16,0,V,3); J[7]=J[0]+V[0]+V[3]; J[8]=J[1]+V[1]+V[4]; J[9]=J[2]+V[2]+V[5]; }

/* ---------------- the plan of the way up: P.Jw = how he lies (world joints), fw = the way he wants to go ---------------- */
export function planRise(P,fw,h01,dur){
  const J=P.Jw, gy=P.world.gy, gx=(x,z,y)=>[x,gy(x,z)+y,z], q0=new Float64Array(20); for(let k=0;k<4;k++){ q0[k]=J[3+k]; q0[4+k]=J[10+k]; q0[8+k]=J[14+k]; q0[12+k]=J[42+k]; q0[16+k]=J[52+k]; }
  let ax=J[7]-J[0], az=J[9]-J[2], al=Math.hypot(ax,az); const pa=anglesOf(J,3,fw), ca=anglesOf(J,10,pa[0]); if(al<0.07){ ax=Math.cos(pa[0]); az=Math.sin(pa[0]); al=1; } const ps0=Math.atan2(az,ax);
  /* his own turn as he lies: 0 on his front, + the right side down, +-PI on his back; from his back he goes over the side his way is on */
  let ph=ca[2]; const dl=angW(fw-ps0); if(Math.abs(ph)>2.5&&Math.abs(Math.sin(dl))>0.35){ const s=Math.sin(dl)>0?-1:1; if(ph*s<0) ph+=2*PI*s; } const php=ph+angW(pa[2]-ph), psp=ps0+angW(pa[0]-ps0), psc=ps0+angW(ca[0]-ps0), lying=Math.abs(ph)/PI;
  const t1=clamp(dl,-0.6,0.6), t2=t1+clamp(dl-t1,-0.7,0.7), t3=t2+clamp(dl-t2,-0.8,0.8), p1=ps0+t1, p2=ps0+t2, p3=ps0+t3, hv=a=>[Math.cos(a),Math.sin(a)], rv=a=>[-Math.sin(a),Math.cos(a)], h0=hv(ps0), r0=rv(ps0), h1=hv(p1), r1=rv(p1), h2=hv(p2), r2=rv(p2), h3=hv(p3), r3=rv(p3);
  const sx=J[0]-r0[0]*0.155*ph, sz=J[2]-r0[1]*0.155*ph, X1=[sx-h1[0]*0.06+(P.wo?P.wo[0]:0),sz-h1[1]*0.06+(P.wo?P.wo[1]:0)];   /* (he rolls over his own width; P.wo: away from a stadium's wall he lies against, r3d-crash.js) */
  const free=Math.abs(ph)>0.5?(ph>0?0:1):(h01<0.5?0:1), oth=1-free, sf=free?1:-1, so=-sf;   /* the arm and the leg on top: they go first; 0 left, 1 right */
  const at2=(X,h,r,f,s,y)=>gx(X[0]+h[0]*f+r[0]*s,X[1]+h[1]*f+r[1]*s,y);
  const HP=[at2(X1,h1,r1,0.50,-0.23,0.10),at2(X1,h1,r1,0.50,0.23,0.10)], AP=[at2(X1,h1,r1,-0.465,-0.12,0.150),at2(X1,h1,r1,-0.465,0.12,0.150)], FL=at2(X1,h2,r2,0.36,0.13*sf,0.09), FT=at2([FL[0],FL[2]],h3,r3,-0.03,0.25*so,0.09), X5=[(FL[0]+FT[0])/2-h3[0]*0.03,(FL[2]+FT[2])/2-h3[1]*0.03], g5=gy(X5[0],X5[1]);
  const wr=s=>[J[21+s*9],J[22+s*9],J[23+s*9]], an=s=>[J[39+s*10],J[40+s*10],J[41+s*10]], W0=[wr(0),wr(1)], A0=[an(0),an(1)];
  /* (the first part, onto his front: longer the further he has to roll, and never faster than a tired man moves his arms and legs: 2.3 m/s in the middle of it; dur = about how long the whole way up will take, s) */
  const AL=at2(X1,h1,r1,-0.22,0.15*sf,0.12), gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]), n0=a=>{ const l=Math.hypot(a[0],a[1],a[2])||1; return [a[0]/l,a[1]/l,a[2]/l]; }, arc=s=>[0,1,...W0[s],...HP[s],...(s===free?n0([h1[0]*0.55,0.85,h1[1]*0.55]):n0([h1[0]+r1[0]*0.45*(s?1:-1),0.22,h1[1]+r1[1]*0.45*(s?1:-1)]))], AC=[arc(0),arc(1)], long=s=>{ rot(J,10,0,0.23,0.215*(s?1:-1),V,0); armWay(J[7]+V[0],J[8]+V[1],J[9]+V[2],AC[s],0.5); return AR[12]; }, D1=dur||1.9,
    sA=Math.max(gap(A0[free],AL)/0.85,long(free)/0.80,(long(oth)/2.3-0.105*D1)/0.38*2.3,gap(A0[oth],AP[oth])/1.6)/2.3, uA=clamp(sA/D1,0.10+0.25*Math.min(1,lying),0.36), uB=uA+0.21, uC=uB+0.19, uM=uC+0.45*(1-uC); P.rx=clamp(sA/uA-D1,0,0.9);   /* (P.rx: he lies so that his first move takes longer: the whole way up does) */
  /* where the elbow and the knee point as he lies: from the middle of the limb's line to the joint */
  const pole=(a,m,b,dx,dy,dz)=>{ let x=m[0]-(a[0]+b[0])/2, y=m[1]-(a[1]+b[1])/2, z=m[2]-(a[2]+b[2])/2, l=Math.hypot(x,y,z); if(l<0.03){ x=dx; y=dy; z=dz; l=Math.hypot(x,y,z)||1; } return [x/l,y/l,z/l]; }, sh=s=>{ rot(J,10,0,0.23,0.215*(s?1:-1),V,0); return [J[7]+V[0],J[8]+V[1],J[9]+V[2]]; }, hi=s=>{ rot(J,3,0,-0.03,0.095*(s?1:-1),V,0); return [J[0]+V[0],J[1]+V[1],J[2]+V[2]]; };
  const EP=[0,1].map(s=>pole(sh(s),[J[18+s*9],J[19+s*9],J[20+s*9]],W0[s],-h0[0],0.3,-h0[1])), KP=[0,1].map(s=>pole(hi(s),[J[36+s*10],J[37+s*10],J[38+s*10]],A0[s],h0[0],0.3,h0[1]));
  const pl=lerp(p2,p3,0.55);   /* (the way the leading boot stands) */
  const n3=a=>{ const l=Math.hypot(a[0],a[1],a[2])||1; return [a[0]/l,a[1]/l,a[2]/l]; }, ev=(h,r,s,b,o,u)=>n3([-h[0]*b+r[0]*s*o,u,-h[1]*b+r[1]*s*o]), hang=(s)=>[X5[0]+r3[0]*0.275*(s?1:-1)+h3[0]*0.05,g5+0.905,X5[1]+r3[1]*0.275*(s?1:-1)+h3[1]*0.05];
  const kneeTop=[FL[0]-h2[0]*0.02,FL[1]+0.44,FL[2]-h2[1]*0.02];
  const G={h01:h01,ph:ph,uA:uA,uB:uB,uC:uC,q0:q0,w0:0,wh:0,wf:0,free:free,st:[X5[0],X5[1],p3],feet:[free?FT:FL,free?FL:FT],fh:free?[p3-0.10,pl+0.10]:[pl-0.10,p3+0.10],fe:[p3-0.10,p3+0.10],
    p:track(3,[[0,[J[0],J[1],J[2]]],[uA*0.55,gx(lerp(J[0],sx,0.55),lerp(J[2],sz,0.55),lying>0.35?0.185:0.165)],[uA,gx(lerp(sx,X1[0],0.5),lerp(sz,X1[1],0.5),0.27)],[uB,gx(X1[0],X1[1],0.512)],[uC,gx(X1[0]+h2[0]*0.09,X1[1]+h2[1]*0.09,0.512)],[uM,gx(lerp(X1[0],X5[0],0.86),lerp(X1[1],X5[1],0.86),0.755)],[1,[X5[0],g5+0.955,X5[1]]]],true),
    pa:track(3,[[0,[psp,pa[1],php]],[uA*0.55,[lerp(psp,ps0,0.6),lerp(pa[1],86*D,0.7),php*0.60]],[uA,[lerp(ps0,p1,0.4),80*D,php*0.13]],[uB,[p1,76*D,0]],[uC,[lerp(p1,p2,0.6),44*D,0]],[uM,[lerp(p2,p3,0.4),36*D,0]],[1,[p3,3*D,0]]],true),
    ca:track(3,[[0,[psc,ca[1],ph]],[uA*0.45,[lerp(psc,ps0,0.6),lerp(ca[1],82*D,0.7),ph*0.52]],[uA*0.9,[lerp(ps0,p1,0.4),76*D,ph*0.06]],[uB,[p1,87*D,0]],[uC,[lerp(p1,p2,0.8),56*D,0]],[uM,[lerp(p2,p3,0.6),47*D,0]],[1,[p3,5*D,0]]],true),
    ha:track(3,[[0,[ps0,60*D,0]],[uA,[lerp(ps0,p1,0.6),50*D,0]],[uB,[lerp(p1,p2,0.5),46*D,0]],[uC,[p2,26*D,0]],[uM,[p3,20*D,0]],[1,[p3+clamp(dl-t3,-0.7,0.7),8*D,0]]],true), w:[null,null], arc:[null,null], ep:[null,null], hd:[null,null], a:[null,null], kp:[null,null], ff:[null,null]};
  for(let s=0;s<2;s++){ const f=s===free, ss=s?1:-1, lead=s===free, H=HP[s], hd0=[J[24+s*9],J[25+s*9],J[26+s*9]], dn=n3([h1[0]*0.75,-0.66,h1[1]*0.75]), hg=n3([h3[0]*0.18,-0.98,h3[1]*0.18]);
    G.arc[s]=AC[s]; AC[s][0]=lead?(lying>0.16?0.02:0.01):lying>0.16?uA*0.62:uA*0.10; AC[s][1]=lead?uA*0.80:uA+0.50*(uB-uA);
    G.w[s]=track(3,lead?[[0,W0[s]],[lying>0.16?0.02:0.01,W0[s]],[uA*0.80,H,0.10],[uB+0.35*(uC-uB),H],[uC,kneeTop,0.05],[uM,[kneeTop[0]+h3[0]*0.05,kneeTop[1]+0.05,kneeTop[2]+h3[1]*0.05]],[1,hang(s)]]
      :[[0,W0[s]],[lying>0.16?uA*0.62:uA*0.10,W0[s]],[uA+0.50*(uB-uA),H,0.05],[uC-0.02,H],[uM+0.02,[X5[0]+r3[0]*0.30*ss+h3[0]*0.18,g5+0.62,X5[1]+r3[1]*0.30*ss+h3[1]*0.18]],[1,hang(s)]],false);
    G.ep[s]=track(3,[[0,EP[s]],[uA*0.8,ev(h1,r1,ss,0.35,0.75,0.45)],[uB,ev(h1,r1,ss,0.45,0.60,0.10)],[uC,ev(h2,r2,ss,0.5,0.75,0.05)],[1,ev(h3,r3,ss,0.92,0.30,-0.1)]],true);
    G.hd[s]=track(3,[[0,hd0],[uA*0.8,dn],[uC-0.02,dn],[1,hg]],true);
    G.a[s]=track(3,lead?[[0,A0[s]],[uA*0.85,AL,0.07],[uB,AP[s],0.02],[uB+0.03,AP[s]],[uC-0.01,FL,0.13],[1,FL]]:[[0,A0[s]],[uA*0.35,A0[s]],[uB,AP[s],0.03],[uC+0.24*(1-uC),AP[s]],[uC+0.86*(1-uC),FT,0.10],[1,FT]],false);
    G.kp[s]=track(3,lead?[[0,KP[s]],[uA*0.85,n3([h1[0]*0.8+r1[0]*ss*0.25,-0.5,h1[1]*0.8+r1[1]*ss*0.25])],[uB,n3([h1[0]*0.35+r1[0]*ss*0.12,-1,h1[1]*0.35+r1[1]*ss*0.12])],[uC-0.06,n3([h2[0]+r2[0]*ss*0.15,0.25,h2[1]+r2[1]*ss*0.15])],[1,n3([h3[0]+r3[0]*ss*0.12,0,h3[1]+r3[1]*ss*0.12])]]
      :[[0,KP[s]],[uB,n3([h1[0]*0.35+r1[0]*ss*0.12,-1,h1[1]*0.35+r1[1]*ss*0.12])],[uC+0.10*(1-uC),n3([h2[0]*0.5+r2[0]*ss*0.12,-0.85,h2[1]*0.5+r2[1]*ss*0.12])],[uM,n3([h3[0]+r3[0]*ss*0.12,-0.2,h3[1]+r3[1]*ss*0.12])],[1,n3([h3[0]+r3[0]*ss*0.12,0,h3[1]+r3[1]*ss*0.12])]],true);
    G.ff[s]=track(2,lead?[[0,[p1,68*D]],[uB,[p1,68*D]],[uB+0.5*(uC-uB),[p2,30*D]],[uC-0.01,[pl+0.10*ss,0]],[1,[pl+0.10*ss,0]]]:[[0,[p1,68*D]],[uC+0.24*(1-uC),[p1,60*D]],[uC+0.5*(1-uC),[p2,36*D]],[uC+0.86*(1-uC),[p3+0.10*ss,0]],[1,[p3+0.10*ss,0]]],false); }
  P.G=G; return G;
}
/* the way up at u = 0 .. 1 */
export function riseAt(P,u,J,t){ const G=P.G; at(G.p,u,C,0); at(G.pa,u,C,3); at(G.ca,u,C,6); at(G.ha,u,C,9); for(let s=0;s<2;s++){ at(G.w[s],u,C,12+s*3); at(G.ep[s],u,C,18+s*3); at(G.hd[s],u,C,24+s*3); at(G.a[s],u,C,30+s*3); at(G.kp[s],u,C,36+s*3); at(G.ff[s],u,C,42+s*2); }
  G.w0=1-sst(0,0.16,u); G.wh=1-sst(G.uA*0.35,G.uB*0.95,u); G.wf=1-sst(G.uA*0.3,G.uB,u); RU=u; body(P,J,t); RU=-1; if(u<0.06) mixJ(P.Jw,0,J,0,sst(0,0.06,u),J); return J; }
/* he lies: breathing; the last moment before he moves his head comes up */
const JL=new Float64Array(NJ);
export function lieAt(P,t,t0,t1,J){ const w=P.Jw; for(let k=0;k<NJ;k++) J[k]=w[k]; const b=sst(t0,t0+0.6,t)*(0.5+0.5*Math.sin((t-t0)*3.1-1.2)), y=0.010*b; J[8]+=y; for(const k of [19,22,28,31]) J[k]+=y*0.5; return J; }
export {C as _C,body as _body,turnOf,anglesOf,slerp as _slerp,rot as _rot,ik as _ik,track as _track,at as _at};

/* ---------------- the walk: boots set down along the way ----------------
   pts = the way in the world [[x, z], ...] from where he stands; end = {f: [[x, z] the left, the right boot at the end], h: which way he stands then}; o = {t0, t1, step (m), jog 0..1, hurt: {arm: -1 | 0 | 1, leg: -1 | 0 | 1}}. Every swing: [boot, x, y, z, heading, from, to]; the hips
   are where the two boots carry them (each boot's place, a little smeared in time), so he starts, turns and stops with his feet. */
export function planWalk(P,pts,end,o){
  const gy=P.world.gy, G=P.G, S=[[pts[0][0],pts[0][1]]]; for(let i=1;i<pts.length;i++){ const a=pts[i-1], b=pts[i], n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/0.1)); for(let k=1;k<=n;k++) S.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]); }
  const R=S.map((p,i)=>{ const w=Math.min(5,i,S.length-1-i); let x=0,z=0,c=0; for(let k=-w;k<=w;k++){ x+=S[i+k][0]; z+=S[i+k][1]; c++; } return [x/c,z/c]; }), cum=[0]; for(let i=1;i<R.length;i++) cum.push(cum[i-1]+Math.hypot(R[i][0]-R[i-1][0],R[i][1]-R[i-1][1])); const len=cum[cum.length-1];
  const on=s=>{ let i=1; while(i<R.length-1&&s>cum[i]) i++; const a=R[i-1], b=R[i]||a, l=(cum[i]-cum[i-1])||1e-6, w=clamp((s-cum[i-1])/l,0,1); return [a[0]+(b[0]-a[0])*w,a[1]+(b[1]-a[1])*w,Math.atan2(b[1]-a[1],b[0]-a[0])]; };
  const h0=G.st[2], hs=len>0.05?on(Math.min(len,0.35))[2]:end.h, dt=angW(hs-h0), T=o.t1-o.t0, W={sw:[],t0:o.t0,t1:o.t1,o:o,len:len,gy:gy}; const F=G.feet, f0=[[F[0][0],F[0][1],F[0][2],G.fh[0],G.fe[0]],[F[1][0],F[1][1],F[1][2],G.fh[1],G.fe[1]]]; W.f0=f0;
  let N=Math.max(1,Math.round(len/o.step)); const M=N+1, tau=T/M; let f=Math.abs(dt)>0.5?(dt>0?1:0):((F[0][0]-F[1][0])*Math.cos(h0)+(F[0][2]-F[1][2])*Math.sin(h0)<0?0:1); if(((M-2)&1)===0&&end.last!=null&&len>1.2){ /* (which boot comes last at the bike) */ if((f+M-1)%2!==end.last&&Math.abs(dt)<=0.5) f=1-f; }
  W.tau=tau; W.M=M; let hp=h0; for(let k=1;k<=M;k++){ const lm=o.hurt.leg&&(f?1:-1)===o.hurt.leg?0.82:1; let x,z,h; if(k>=M-1){ x=end.f[f][0]; z=end.f[f][1]; h=end.h; } else { const p=on(len*k/N), s=f?1:-1, w=0.105-0.03*(o.jog||0); x=p[0]-Math.sin(p[2])*s*w; z=p[1]+Math.cos(p[2])*s*w; h=p[2]; } h=hp+angW(h-hp); hp=h; const ta=o.t0+(k-1)*tau; W.sw.push([f,x,gy(x,z)+0.09,z,h+(f?0.09:-0.09),ta+(k>1?0.06-0.5*(o.jog||0):0.26)*tau,ta+tau*(0.98*lm+0.06*(1-lm)),0.32*tau,(k>1?0.32:0.26)*tau]); f=1-f; }
  P.W=W; return W;
}
/* a boot now: K[k..]: x, y, z of the ankle, heading, how far the toe is down; and E[e..]: where it carries the hips: x, z, heading */
const K=new Float64Array(12), E=new Float64Array(8);
function boot(W,f,t){ let px=W.f0[f][0], py=W.f0[f][1], pz=W.f0[f][2], ph=W.f0[f][3], pe=W.f0[f][4], n=null, last=null; for(let i=0;i<W.sw.length;i++){ const s=W.sw[i]; if(s[0]!==f) continue; if(t>=s[6]){ px=s[1]; py=s[2]; pz=s[3]; ph=pe=s[4]; last=s; } else { n=s; break; } }
  const k=f*6, e=f*4, tau=W.tau, jog=W.o.jog||0; let ex=px, ez=pz, eh=pe; if(last){ const w=sst(last[5]-last[8],last[6]+last[7],t); if(w<1&&last.p){ ex=last.p[0]+(px-last.p[0])*w; ez=last.p[1]+(pz-last.p[1])*w; eh=last.p[2]+(pe-last.p[2])*w; } }
  K[k]=px; K[k+1]=py; K[k+2]=pz; K[k+3]=ph; K[k+4]=0;
  if(n){ n.p=n.p||[px,pz,pe]; const w=sst(n[5]-n[8],n[6]+n[7],t); if(w>0){ ex+=(n[1]-n.p[0])*w; ez+=(n[3]-n.p[1])*w; eh+=(n[4]-n.p[2])*w; }
    const go=Math.hypot(n[1]-px,n[3]-pz), big=clamp(go/0.5,0.15,1), a1=(24+16*jog)*D*big; if(t<n[5]){ const lead=Math.min(0.30*tau,n[8]), w2=clamp((t-n[5]+lead)/lead,0,1); if(w2>0) toe(k,px,py,pz,ph,a1*w2*w2*(3-2*w2)); }
    else { const w3=clamp((t-n[5])/(n[6]-n[5]),0,1), q=w3*w3*(3-2*w3); toe(k,px,py,pz,ph,a1); const x0=K[k], y0=K[k+1], z0=K[k+2]; K[k]=x0+(n[1]-x0)*q; K[k+2]=z0+(n[3]-z0)*q; K[k+1]=y0+(n[2]-y0)*q+(0.085+0.10*jog)*big*sst(0,0.42,w3)*(1-sst(0.42,1,w3)); if(W.gy){ const gq=W.gy(K[k],K[k+2])+0.09+0.05*big*Math.sin(PI*w3); if(K[k+1]<gq) K[k+1]=gq; }   /* (the boot in the air goes OVER the dirt between two steps, not through a bump on a straight line) */ K[k+3]=ph+(n[4]-ph)*q; K[k+4]=a1*(1-sst(0.12,0.66,w3))+a1*0.35*sst(0,0.22,w3)*(1-sst(0.22,0.55,w3))-9*D*big*sst(0.55,0.80,w3)*(1-sst(0.80,1,w3)); } }
  E[e]=ex; E[e+1]=ez; E[e+2]=eh; }
/* the ankle of a boot that stands on its toe, the heel up by the angle a */
function toe(k,x,y,z,h,a){ const c=Math.cos(h), s=Math.sin(h), ca=Math.cos(a), sa=Math.sin(a), f=0.165*(1-ca)-0.07*0-0.0+0.07*sa, u=0.165*sa-0.07*(1-ca); K[k]=x+c*f; K[k+1]=y+u; K[k+2]=z+s*f; K[k+3]=h; K[k+4]=a; }
/* how high the hips can be over the two boots */
function hipY(x,z,h,want){ const s=-Math.sin(h), c=Math.cos(h); let y=want; for(let f=0;f<2;f++){ const sg=f?1:-1, dx=K[f*6]-(x+s*0.095*sg), dz=K[f*6+2]-(z+c*0.095*sg), d2=dx*dx+dz*dz, m=K[f*6+1]+0.03+Math.sqrt(Math.max(0.05,0.868*0.868-d2)); const q=(m-y)/0.012; y=q>30?y:q<-30?m:y-0.012*Math.log(1+Math.exp(-q)); } return y; }
/* the legs and the boots into the channels */
function legs(h){ for(let f=0;f<2;f++){ const s=f?1:-1, k=f*6; C[30+f*3]=K[k]; C[31+f*3]=K[k+1]; C[32+f*3]=K[k+2]; const a=lerp(h,K[k+3],0.5); C[36+f*3]=Math.cos(a)-Math.sin(a)*s*0.10; C[37+f*3]=0.02; C[38+f*3]=Math.sin(a)+Math.cos(a)*s*0.10; C[42+f*2]=K[k+3]; C[43+f*2]=K[k+4]; } }
/* he holds a hurt arm: the other hand across to it */
function holdArm(J0,x,y,z,h,side,w){ if(!(w>0)) return; const g=side>0?0:1, k=12+g*3, c=Math.cos(h), s=Math.sin(h), sg=side; const tx=x+c*0.17-s*0.12*sg, tz=z+s*0.17+c*0.12*sg, ty=y+0.33; C[k]+=(tx-C[k])*w; C[k+1]+=(ty-C[k+1])*w; C[k+2]+=(tz-C[k+2])*w; const e=24+g*3; C[e]+=(-s*sg*0.9+c*0.3-C[e])*w; C[e+1]+=(0.35-C[e+1])*w; C[e+2]+=(c*sg*0.9+s*0.3-C[e+2])*w;
  /* the hurt one hangs bent in front of the belly */ const m=g?0:1, q=12+m*3; const ux=x+c*0.22-s*0.13*sg, uz=z+s*0.22+c*0.13*sg, uy=y+0.17; C[q]+=(ux-C[q])*w; C[q+1]+=(uy-C[q+1])*w; C[q+2]+=(uz-C[q+2])*w; }
function side1(h,s,o,b,k){ C[k]=-Math.cos(h)*b-Math.sin(h)*s*o; C[k+1]=-0.10; C[k+2]=-Math.sin(h)*b+Math.cos(h)*s*o; }
export function walkAt(P,t,J,stand){
  const W=P.W, o=W.o; boot(W,0,t); boot(W,1,t); let h=(E[2]+E[6])/2; const x=(E[0]+E[4])/2, z=(E[1]+E[5])/2, gy=P.world.gy, g=gy(x,z), c=Math.cos(h), s=Math.sin(h), jog=o.jog||0, T=W.tau;
  const go=stand?0:sst(W.t0,W.t0+0.8*T,t)*(1-sst(W.t1-0.7*T,W.t1+0.1*T,t)), lead=clamp(((E[0]-E[4])*c+(E[1]-E[5])*s)/Math.max(0.3,o.step),-1,1);   /* (which boot is in front: the arms go against it) */
  const limp=o.hurt.leg?0.030*go*(0.5+0.5*o.hurt.leg*lead):0, idle=(stand||t<W.t0||t>W.t1)?0.008*Math.sin(t*1.1)*sst(0,0.6,stand?1:t<W.t0?W.t0-t:t-W.t1):0; C[0]=x+s*0.0+idle*s; C[2]=z-idle*c; C[1]=hipY(x,z,h,g+0.955-0.012*go-0.03*jog*go)-limp;
  const lean=(3+6*go+9*jog*go)*D+(o.bend||0)*((o.b0||0)+(1-(o.b0||0))*go), tw=0.17*lead*go; C[3]=h+tw*0.6; C[4]=lean*0.6; C[5]=0; C[6]=h-tw; C[7]=lean+2*D+(o.hurt.arm?6*D:0); C[8]=0; C[9]=h+(P.look?angW(P.look-h)*0.6:0); C[10]=(8-3*jog)*D; C[11]=0;
  for(let f=0;f<2;f++){ const sg=f?1:-1, sw=(f?lead:-lead)*go, b=0.05+0.27*sw*(0.8+0.4*jog)+0.10*jog*go, up=0.905-0.0+0.05*Math.abs(sw)+jog*go*0.16, k=12+f*3; C[k]=x+c*b-s*0.275*sg; C[k+1]=g+up+(C[1]-g-0.955); C[k+2]=z+s*b+c*0.275*sg; side1(h,sg,0.30,0.92,18+f*3); const e=24+f*3; C[e]=c*(0.18+0.5*jog*go); C[e+1]=-0.98+0.4*jog*go; C[e+2]=s*(0.18+0.5*jog*go); }
  if(o.hurt.arm) holdArm(J,x,C[1],z,h,o.hurt.arm,sst(W.t0,W.t0+0.7,t)*0.95);
  if(o.mod) o.mod(C,t,x,z,h,g);   /* (r3d-after.js: his hands on the bike he pushes, over the shoulders of two medics) */
  legs(h); if(P.G){ P.G.w0=P.G.wh=P.G.wf=0; } body(P,J,t); return J;
}

/* ---------------- he picks the bike up ----------------
   planLift(P, bikeM, t3, t4, zl): two more steps come behind the walk's (he goes in as the bike comes up). bikeM(t, m) = the bike's matrix (column-major 4 x 4) at t; zl = how far to its left he stands when it lies. */
const MB=new Float64Array(16);
const onBike=(m,x,z)=>{ let fx=m[0], fz=m[2]; const l=Math.hypot(fx,fz)||1; fx/=l; fz/=l; return [m[12]+fx*x-fz*z,m[14]+fz*x+fx*z]; };
export const STANCE={a:[[0.05,0.02],[-0.36,0.0]],b:[[0.02,-0.62],[-0.32,-0.54]]};   /* the boots: when he bends down (x along the bike, z more than zl to its left), when it stands (x, z) */
export function endStance(P,bikeM,t3,zl){ bikeM(t3,MB); const hB=Math.atan2(MB[2],MB[0]), A=STANCE.a; return {f:[onBike(MB,A[0][0],-zl+A[0][1]),onBike(MB,A[1][0],-zl+A[1][1])],h:hB+1.25,last:0}; }
export function planLift(P,bikeM,t3,t4,zl){ const W=P.W, gy=P.world.gy, d=t4-t3; let k=0; /* (a bike whose top lies away from him: first the left boot goes in between the wheels, or he could not reach the grip) */
  if(P.away>0.4){ bikeM(t3,MB); const hB=Math.atan2(MB[2],MB[0]), p=onBike(MB,0.14,-0.17), q=W.sw.filter(s=>s[0]===0).pop(); W.sw.push([0,p[0],gy(p[0],p[1])+0.09,p[1],q[4]+angW(hB+1.2-q[4]),t3+ofLift(0.02)*d,t3+ofLift(0.24)*d,0.08*d,0.02*d]); }
  /* (he walks in under it as it comes up: two steps, or four short ones when it lies with its bars to him: its wheels are far then) */
  bikeM(t3+ofLift(0.8)*d,MB); const far=[1,0].some(f=>{ const p=onBike(MB,STANCE.b[f][0],STANCE.b[f][1]), q=W.sw.filter(s=>s[0]===f).pop(); return Math.hypot(p[0]-q[1],p[1]-q[3])>0.62; });
  for(const [f,a,b,w,e] of far?[[1,0.36,0.47,0.55,0.05],[0,0.48,0.59,0.60,0.05],[1,0.60,0.71,1,0.06],[0,0.72,0.84,1,0.06]]:[[1,0.46,0.62,1,0.10],[0,0.64,0.80,1,0.10]]){ const tb=t3+ofLift(b)*d; bikeM(w<1?t3+ofLift(0.8)*d:tb,MB); const hB=Math.atan2(MB[2],MB[0]), p=onBike(MB,STANCE.b[f][0],STANCE.b[f][1]), q=W.sw.filter(s=>s[0]===f).pop(), h=q[4]+angW(hB+0.95-0.35*(k>1?1:k)-q[4])*(w<1?0.6:1), x=q[1]+(p[0]-q[1])*w, z=q[3]+(p[1]-q[3])*w; W.sw.push([f,x,gy(x,z)+0.09,z,h,t3+ofLift(a)*d,tb,e*d,e*d]); k++; } P.lift={t3:t3,t4:t4,tau:W.tau}; }
/* how the bike comes up: he takes hold (nothing moves), pulls (slow: the whole weight), then it goes; 0 lies .. 1 stands */
const LB=0.36, inLift=u=>u<LB?u/LB*0.28:0.28+(u-LB)/(1-LB)*0.72, ofLift=x=>x<0.28?x/0.28*LB:LB+(x-0.28)/0.72*(1-LB);   /* (the moments below are shares of the lift with 0.28 for the bending down and taking hold: it gets LB of the time: a man needs more than half a second for it) */
export function liftOf(u){ u=inLift(u); if(u<=0.28) return 0; if(u>=1) return 1; const w=(u-0.28)/0.72; return 0.45*w*w*(3-2*w)+0.55*Math.pow(w,2.4)*(3.4-2.4*w); }
const GRIP_L=[0.22,1.22,-0.36];   /* (P.gripL: where a bent bar has it) */
export function liftAt(P,t,m,J){
  const L=P.lift, W=P.W, u=inLift(clamp((t-L.t3)/(L.t4-L.t3),0,1)), tau=W.tau; boot(W,0,t); boot(W,1,t); const gy=P.world.gy, h=(E[2]+E[6])/2, c=Math.cos(h), s=Math.sin(h), dn=sst(0,0.27,u), up=sst(0.36,0.95,u), low=dn*(1-up);
  const back=0.20*low-0.02*up, x=(E[0]+E[4])/2-c*back, z=(E[1]+E[5])/2-s*back, g=gy(x,z), hB=Math.atan2(m[2],m[0]); C[0]=x; C[2]=z;
  const strain=-0.035*sst(0.24,0.34,u)*(1-sst(0.36,0.52,u));   /* (he sinks into it, then drives up) */ C[1]=hipY(x,z,h,g+0.955-0.335*low+strain);
  const hc=h+angW(hB+0.55-h)*sst(0.70,1,u); C[3]=lerp(h,hc,0.6); C[4]=(3+52*low)*D; C[5]=0; C[6]=hc; C[7]=(5+72*low+7*up)*D; C[8]=0; C[9]=h+angW(hB+0.9-h)*0.5; C[10]=(8+44*low+10*up)*D; C[11]=0;
  /* the hands: the left one on the left grip, the right one under the tail; they stay there */
  const P1=P.gripL||GRIP_L, P2=[-0.44,0.945,-0.05], hold=sst(0.04,0.27,u);
  for(let f=0;f<2;f++){ const q=f?P2:P1, sg=f?1:-1, gx=m[0]*q[0]+m[4]*q[1]+m[8]*q[2]+m[12], gyy=m[1]*q[0]+m[5]*q[1]+m[9]*q[2]+m[13], gz=m[2]*q[0]+m[6]*q[1]+m[10]*q[2]+m[14], k=12+f*3; HAN[f*3]=gx; HAN[f*3+1]=Math.max(gyy,gy(gx,gz)+0.05); HAN[f*3+2]=gz;
    C[k]=x+c*0.05-s*0.275*sg; C[k+1]=C[1]-0.05; C[k+2]=z+s*0.05+c*0.275*sg; side1(h,sg,lerp(0.30,0.90,hold),lerp(0.92,0.22,hold),18+f*3); C[19+f*3]=-0.10+0.42*hold; }   /* (reaching forward the elbows go out, not back) */
  if(W.o.hurt.arm) holdArm(J,x,C[1],z,h,W.o.hurt.arm,0.95*(1-sst(0,0.16,u)));
  legs(h); if(P.G) P.G.w0=P.G.wh=P.G.wf=0;
  /* the trunk comes to where both hands reach */
  for(let n=0;n<4;n++){ turnOf(J,3,C[3],C[4],C[5]); turnOf(J,10,C[6],C[7],C[8]); J[0]=C[0]; J[1]=C[1]; J[2]=C[2]; chest(J); let mx=0, my=0, mz=0;
    for(let f=0;f<2;f++){ rot(J,10,0,0.23,0.215*(f?1:-1),V,0); const sx=J[7]+V[0], sy=J[8]+V[1], sz=J[9]+V[2]; let dx=HAN[f*3]-sx, dy=HAN[f*3+1]-sy, dz=HAN[f*3+2]-sz; const d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1; const e=(d-0.60)*0.6; if(e>0){ mx+=dx/d*e; my+=dy/d*e; mz+=dz/d*e; } } C[0]+=mx*hold*0.8; C[1]+=my*hold; C[2]+=mz*hold*0.8; { const l=(mx*c+mz*s)*hold; C[7]+=clamp((Math.max(0,-my)*0.9+Math.max(0,l)*0.7)*hold,0,0.35); }
    for(let q=0;q<2;q++) for(let f=0;f<2;f++){ turnOf(J,3,C[3],C[4],C[5]); rot(J,3,0,-0.03,0.095*(f?1:-1),V,0); const k=f*6, dx=K[k]-C[0]-V[0], dy=K[k+1]-C[1]-V[1], dz=K[k+2]-C[2]-V[2], d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1, e=d-0.870; if(e>0){ C[0]+=dx/d*e; C[1]+=dy/d*e; C[2]+=dz/d*e; } } }
  for(let f=0;f<2;f++){ rot(J,10,0,0.23,0.215*(f?1:-1),V,0); const sx=J[7]+V[0], sy=J[8]+V[1], sz=J[9]+V[2]; let dx=HAN[f*3]-sx, dy=HAN[f*3+1]-sy, dz=HAN[f*3+2]-sz; const d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1, k=12+f*3, e=24+f*3; dx/=d; dy/=d; dz/=d;
    /* (the arm swings from the shoulder: hanging as he bends, then out to the bike; its hand never cuts through by the shoulder) */
    { const w=sst(0,0.5,low); let ax=lerp(C[k]-sx,c*0.10-s*0.04*(f?1:-1),w), ay=lerp(C[k+1]-sy,-0.50,w), az=lerp(C[k+2]-sz,s*0.10+c*0.04*(f?1:-1),w); const la=Math.sqrt(ax*ax+ay*ay+az*az)||1, lb=Math.max(0.05,d-0.075), q=clamp((ax*dx+ay*dy+az*dz)/la,-1,1), th=Math.acos(q), sn=Math.sin(th), l=lerp(la,lb,hold); let wa=1-hold, wb=hold; if(sn>0.05){ wa=Math.sin((1-hold)*th)/sn; wb=Math.sin(hold*th)/sn; } ax=ax/la*wa+dx*wb; ay=ay/la*wa+dy*wb; az=az/la*wa+dz*wb; const n=1/(Math.sqrt(ax*ax+ay*ay+az*az)||1); C[k]=sx+ax*n*l; C[k+1]=sy+ay*n*l; C[k+2]=sz+az*n*l; } C[e]=c*0.18*(1-hold)+dx*hold; C[e+1]=-0.98*(1-hold)+dy*hold; C[e+2]=s*0.18*(1-hold)+dz*hold; }
  body(P,J,t); return J;
}
const HAN=new Float64Array(6);

/* the owner: "physics is the #1 important thing". NOTHING PASSES THROUGH THE DIRT: after any pose of a man on the ground (falling, lying, getting up, walking, at the bike) his boots, knees, hands and elbows are kept on top of it (gy(x, z) = the dirt
   in the world; the sizes are the falling body's own balls, crashsim.js). A toe in the dirt: the boot tips up about its ankle; a heel in it: the boot is lifted (and the knee half as much); a hand: the wrist is lifted (the elbow half as much) */
const KA=[0,0,0];
function qv(q,k,x,y,z,o){ const a=q[k],b=q[k+1],c=q[k+2],w=q[k+3], tx=2*(b*z-c*y), ty=2*(c*x-a*z), tz=2*(a*y-b*x); o[0]=x+w*tx+b*tz-c*ty; o[1]=y+w*ty+c*tx-a*tz; o[2]=z+w*tz+a*ty-b*tx; return o; }
export function keepAbove(J,gy){
  for(let s=0;s<2;s++){ const k=36+s*10;
    qv(J,k+6,-0.055,-0.045,0,KA); let x=J[k+3]+KA[0], z=J[k+5]+KA[2], d=gy(x,z)-(J[k+4]+KA[1]-0.042); if(d>0.004){ J[k+4]+=d; J[k+1]+=d*0.5; }   /* (the heel) */
    qv(J,k+6,0.165,-0.05,0,KA); x=J[k+3]+KA[0]; z=J[k+5]+KA[2]; d=gy(x,z)-(J[k+4]+KA[1]-0.032);
    if(d>0.004){ const a=Math.asin(Math.min(1,d/0.172)), sn=Math.sin(a/2), cn=Math.cos(a/2), qa=J[k+6], qb=J[k+7], qc=J[k+8], qw=J[k+9]; J[k+6]=qa*cn+qb*sn; J[k+7]=qb*cn-qa*sn; J[k+8]=qc*cn+qw*sn; J[k+9]=qw*cn-qc*sn;   /* (q times a turn about its own z: the toe up) */
      qv(J,k+6,0.165,-0.05,0,KA); x=J[k+3]+KA[0]; z=J[k+5]+KA[2]; d=gy(x,z)-(J[k+4]+KA[1]-0.032); if(d>0.004){ J[k+4]+=d; J[k+1]+=d*0.5; } }
    d=gy(J[k],J[k+2])-(J[k+1]-0.08); if(d>0.004) J[k+1]+=d; }   /* (the knee) */
  for(let s=0;s<2;s++){ const k=18+s*9, l=Math.hypot(J[k+6],J[k+7],J[k+8])||1, hx=J[k+3]+J[k+6]/l*0.06, hy=J[k+4]+J[k+7]/l*0.06, hz=J[k+5]+J[k+8]/l*0.06; let d=gy(hx,hz)-(hy-0.046); if(d>0.004){ J[k+4]+=d; J[k+1]+=d*0.5; }
    d=gy(J[k],J[k+2])-(J[k+1]-0.054); if(d>0.004) J[k+1]+=d; }
  return J; }
