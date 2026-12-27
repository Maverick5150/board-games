/* MOTOCROSS WAR 3D — THE HELMET WITH GOGGLES (team H1: the owner's five photographs of real motocross helmets, 2026-12-27: "This is what the helmet and goggles should look like").
   Pure geometry for the skinned rider (r3d-rider-model.js calls addModernHelmet; every vertex is on the head bone, same place and size as the old helmet: HC is the shell's centre).
   What is built (all of it code, no picture, no sculpture file):
     - THE SHELL: not a ball but an egg pulled long to the back with a flat crown, a raised spine, a kicked-up tail with slots under it, the lower edge sloping UP to the front, a deep EYE PORT in front (recessed, dark rubber lip).
     - THE CHIN BAR: long, angular, pointed: two flat-ish faces that meet in a rounded edge, a muzzle 9 cm in front of the lens, an open gap between lens and muzzle for nose and mouth.
     - THE VISOR: 26 cm wide, 13 cm out, a raised centre with ribs, side wings that fold down and run back to a screw, a drooping rounded front edge, a dark underside and a real gap to the brow.
     - THE GOGGLES: ONE big lens, a piece of a cylinder (straight from top to bottom, curved side to side), 17 x 8 cm, a thin strong-coloured frame with a nose cut, side arms to the strap, two tear-off posts, a wide strap
       round the shell. The lens is painted as a coloured mirror in the shader (r3d-rider-apparel.js), not here.
   Every vertex carries an explicit normal (hard edges between separate patches) and the PART number + 0.25: the fractional marker tells the apparel shader "the new helmet" (the open-face helmet of the old seasons keeps
   the old paint). Tiers: 2 = near rider, phone / PC (about 3,300 triangles), 1 = near rider, Fire TV (about 1,500), 0 = the far pack inside the body mesh (about 260). */
const clamp=(x,a,b)=>x<a?a:(x>b?b:x);
const sgn=x=>x<0?-1:1;
const gau=(x,c,w)=>Math.exp(-((x-c)/w)*((x-c)/w));
const sstp=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
const mix=(a,b,t)=>a+(b-a)*t;
const MARK=0.25;
export const HELM_MARK=MARK;

/* ---- the shell, in the shell's own frame (x forward, y up, z right, metres from HC) ---- */
const RIM=(a)=>{ const t1=sstp(2.5,1.7,a), t2=sstp(1.5,0.9,a); return mix(mix(-0.116,-0.100,t1),-0.078,t2)+0.020*sstp(2.75,3.14,a); };   /* the lower edge: low at the neck, sloping up to the cheek */
function shellBase(th,ph){
  const c=Math.cos(th), s=Math.sin(th), cp=Math.cos(ph), sp=Math.sin(ph);
  let rf=Math.pow(Math.max(c,0),0.85); if(th<0) rf+=(1-rf)*0.30*sstp(0,-0.9,th);   /* a boxy section and a wide lower rim */
  const cx=sgn(cp)*Math.pow(Math.abs(cp),0.85), cz=sgn(sp)*Math.pow(Math.abs(sp),0.85);
  let x=(cp>0?0.150:0.172)*rf*cx, z=0.126*rf*cz, y=(s>0?0.132:0.145)*s;
  /* the face of a crown that is long, not round: the top flattens toward the back */
  if(s>0) y*=1-0.05*sstp(0,-0.9,cp)*s;
  return [x,y,z];
}
/* the shapes cut into it: [point, darkness 0..1 (the vertex colour: the rubber and the vents), vent amount] */
function shellMods(b){
  let x=b[0], y=b[1], z=b[2]; const az=Math.abs(z);
  /* the eye port: recessed, the lip dark */
  const pz=1-sstp(0.092,0.104,az), py=sstp(0.070,0.056,y), px=sstp(0.00,0.05,x), pm=pz*py*px;
  x-=0.042*pm;
  /* the raised spine from the brow back over the crown, the tail kicked up and out at the back with the slots under it */
  const sp=gau(z,0,0.024)*sstp(-0.150,-0.05,x)*sstp(0.12,0.06,x)*sstp(0.02,0.07,y)*0.0075; y+=sp;
  const tb=sstp(-0.10,-0.15,x)*gau(y,-0.065,0.034);
  x-=0.030*tb; y+=0.011*tb*sstp(-0.06,-0.04,y);
  /* the temple: the shell steps in a little under the visor's wings, the side crease runs from the screw back and down */
  const cr=gau(y-(-0.22*(x-0.03)),0.06,0.016)*sstp(-0.13,0.02,x)*sstp(0.12,0.03,x)*sstp(0.06,0.11,az); z*=1-0.011*cr;
  /* the rear flare of the lower edge */
  if(x<0&&y<-0.04) z*=1+0.040*sstp(0,-0.12,x)*sstp(-0.04,-0.11,y);
  return {p:[x,y,z],dark:clamp(pm*1.25-0.15,0,1)};
}
function shellPoint(th,ph){ return shellMods(shellBase(th,ph)).p; }

/* ---- the chin bar: u across (0 = the left ear, 1 = the right ear), v from the top edge down and under ---- */
const CHX=[0.0,0.252], CHZ=0.108;
function chinPlan(s){ const a=Math.abs(s); return [CHX[0]+(CHX[1]-CHX[0])*(1-Math.pow(a,1.3)), CHZ*s]; }
function chinK(v){ const K=[[0,0.86],[0.12,0.92],[0.30,0.98],[0.52,1.0],[0.74,0.94],[0.90,0.78],[1,0.50]]; for(let i=1;i<K.length;i++) if(v<=K[i][0]){ const a=K[i-1], b=K[i], t=(v-a[0])/(b[0]-a[0]); return mix(a[1],b[1],t*t*(3-2*t)); } return K[K.length-1][1]; }
function chinPoint(u,v){
  const s=clamp(2*u-1,-1,1), a=Math.abs(s), pl=chinPlan(s), k=chinK(v), ytop=-0.062+0.050*Math.pow(a,1.6), ybot=-0.160+0.076*Math.pow(a,1.6);
  const y=ytop+(ybot-ytop)*Math.pow(v,0.92);   /* (the plan shrinks toward the ears' line going down and under: a similar curve, so the pointed middle never folds over itself) */
  return [pl[0]*k,y,pl[1]*k];
}

/* ---- the visor: u from the root (on the brow) to the front edge, v across (-1 .. 1, the wings at the ends) ---- */
function visorRoot(v){ const ph=v*1.22, th=0.42; return shellPoint(th,ph); }
function visorTip(v){ const a=Math.abs(v); return [0.276-0.20*Math.pow(a,2.3), 0.082-0.062*Math.pow(a,2.6)-0.008*a, 0.130*v*(1+0.02*a)]; }
function visorPoint(u,v,top){
  const r=visorRoot(v), t=visorTip(v), a=Math.abs(v);
  const lift=0.014*(1-a*a)*(1-a*a);
  let x=mix(r[0],t[0],u), y=mix(r[1]+lift,t[1],u), z=mix(r[2],t[2],u);
  y+=0.012*Math.sin(Math.PI*Math.min(1,u*1.0))*(1-0.55*a*a);                  /* the arch */
  const rib=(0.0075*gau(a,0.30,0.040)+0.0060*gau(a,0.62,0.040)+0.0090*(1-sstp(0.20,0.34,a)))*sstp(0.10,0.40,u);   /* the raised middle and two ribs */
  y+=top?rib:0;
  y-=(top?0:0.0075);
  return [x,y,z];
}

/* ---- the goggles ---- */
const GY=0.008;     /* the lens's centre, from HC (0.750 absolute) */
const LX=0.148;     /* the lens's front at the centre */
function lensX(z){ return LX-1.55*z*z; }
function lensY(z,v,sh){ const bot=GY-sh+0.019*gau(z,0,0.022)*(sh>0.04?1:0.5), top=GY+sh+0.001; return mix(bot,top,v); }

export function addModernHelmet(g,T,K){
  const {PART,BN,COL,HC}=K, H=BN.HEAD, SK=[H,H,1,0], K1=[1,1,1], DK=COL.dark;
  g.NO=g.NO||[];
  const full=T>=1, hi=T>=2, n=hi?1:(T===1?0.7:0.4);
  const gridN=(hiN,tvN,farN)=>hi?hiN:(T===1?tvN:farN);
  /* a patch: a grid of (nu+1) x (nv+1) vertices from fn(u,v) -> [x,y,z] (local), explicit normals from differences, oriented by a hint */
  function patch(nu,nv,fn,o){
    const per=!!o.per, part=o.part+MARK, base=g.n, eu=per?0.0025:Math.min(0.01,0.4/nu), ev=Math.min(0.01,0.4/nv), P=[], Nn=[];
    for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const u=i/nu, v=j/nv, p=fn(u,v);
      const ua=fn(per?u-eu:clamp(u-eu,0,1),v), ub=fn(per?u+eu:clamp(u+eu,0,1),v), va=fn(u,clamp(v-ev,0,1)), vb=fn(u,clamp(v+ev,0,1));
      const du=[ub[0]-ua[0],ub[1]-ua[1],ub[2]-ua[2]], dv=[vb[0]-va[0],vb[1]-va[1],vb[2]-va[2]];
      P.push(p); Nn.push([du[1]*dv[2]-du[2]*dv[1],du[2]*dv[0]-du[0]*dv[2],du[0]*dv[1]-du[1]*dv[0]]); }
    let s=0; const hint=o.hint||(p=>[p[0],p[1]+0.01,p[2]]);
    for(let k=0;k<P.length;k++){ const h=typeof hint==="function"?hint(P[k]):hint, q=Nn[k]; s+=q[0]*h[0]+q[1]*h[1]+q[2]*h[2]; }
    s=s<0?-1:1; if(K.dbg) K.dbg(part,s);
    g.part=part;
    for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const k=j*(nu+1)+i, p=P[k], u=i/nu, v=j/nv;
      let q=Nn[k], sk=s; let l=Math.hypot(q[0],q[1],q[2]); if(l<1e-12){ const h=typeof hint==="function"?hint(p):hint; q=h; l=Math.hypot(h[0],h[1],h[2])||1; sk=1; }   /* (a degenerate corner, the crown's pole: the hint points outward) */
      if(o.pole&&v>0.84){ const h=typeof hint==="function"?hint(p):hint, hl=Math.hypot(h[0],h[1],h[2])||1, k=sstp(0.84,1,v), qq=[sk*q[0]/l*(1-k)+h[0]/hl*k,sk*q[1]/l*(1-k)+h[1]/hl*k,sk*q[2]/l*(1-k)+h[2]/hl*k]; q=qq; l=Math.hypot(q[0],q[1],q[2])||1; sk=1; }   /* (the crown's pole: the normals turn to the hint's, no pinch) */
      const col=typeof o.col==="function"?o.col(u,v,p):(o.col||K1), mud=typeof o.mud==="function"?o.mud(u,v,p):(o.mud||0), slot=typeof o.slot==="function"?o.slot(u,v,p):(o.slot||0);
      const id=g.vert([HC[0]+p[0],HC[1]+p[1],HC[2]+p[2]],col,SK,[slot,0,mud]); g.NO.push([id,sk*q[0]/l,sk*q[1]/l,sk*q[2]/l]); }
    for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=base+j*(nu+1)+i, b=a+1, c=a+nu+1, d=c+1;
      if(s>0) g.I.push(a,b,c,b,d,c); else g.I.push(a,c,b,b,c,d); }
    return base;
  }
  const blob=(c,r,nu,nv,o)=>patch(nu,nv,(u,v)=>{ const a=u*Math.PI*2, th=-Math.PI/2+v*Math.PI, ct=Math.cos(th); return [c[0]+r[0]*ct*Math.cos(a),c[1]+r[1]*Math.sin(th),c[2]+r[2]*ct*Math.sin(a)]; },Object.assign({per:true,hint:p=>[p[0]-c[0],p[1]-c[1],p[2]-c[2]]},o));
  const OUT=p=>[p[0]+0.0,p[1]-0.01,p[2]];

  /* ---- THE SHELL ---- */
  { const nlon=gridN(36,24,14), nlat=gridN(14,9,6);
    const fn=(u,v)=>{ const ph=(u-0.5)*Math.PI*2, a=Math.abs(ph), thm=Math.asin(RIM(a)/0.145), th=mix(thm,Math.PI/2,v); return shellPoint(th,ph); };
    const col=(u,v)=>{ const ph=(u-0.5)*Math.PI*2, a=Math.abs(ph), thm=Math.asin(RIM(a)/0.145), th=mix(thm,Math.PI/2,v), m=shellMods(shellBase(th,ph));
      const d=m.dark; return [mix(1,DK[0],d),mix(1,DK[1],d),mix(1,DK[2],d)]; };
    patch(nlon,nlat,fn,{part:PART.SHELL,per:true,pole:true,col:col,hint:p=>[p[0],p[1]+0.005,p[2]],mud:(u,v,p)=>0.38*sstp(0.25*0.15,0.9*0.15,p[0])*(p[1]<0.05?1:0.35)});
    /* the dark rim closing the shell over the neck */
    if(full){ const nl=gridN(36,24,14); patch(nl,2,(u,v)=>{ const ph=(u-0.5)*Math.PI*2, a=Math.abs(ph), thm=Math.asin(RIM(a)/0.145), p=shellPoint(thm,ph); return [mix(p[0],-0.012,v),mix(p[1],-0.120,v),mix(p[2],0,v)]; },{part:PART.SHELL,per:true,col:DK,slot:2,hint:[0,-1,0]}); } }

  /* ---- THE CHIN BAR ---- */
  { const nu=gridN(22,16,8), nv=gridN(9,7,3);
    patch(nu,nv,(u,v)=>chinPoint(u,v),{part:full?PART.CHIN:PART.SHELL,hint:p=>[p[0]-0.0,p[1]+0.02,p[2]],mud:0.45,
      col:(u,v)=>(v<0.06)?[0.05,0.05,0.055]:K1}); }

  /* ---- THE VISOR ---- */
  { const nu=gridN(4,3,1), nv=gridN(28,20,10);
    patch(nu,nv,(u,v)=>visorPoint(u,v*2-1,true),{part:PART.TRIM,hint:[0,1,0],slot:0});
    if(full) patch(hi?2:nu,nv,(u,v)=>visorPoint(u,v*2-1,false),{part:PART.TRIM,hint:[0,-1,0],col:[0.04,0.04,0.045],slot:2});
    /* the rounded front edge: a thin dark strip */
    if(full) patch(nv,1,(u,v)=>{ const p=visorPoint(1,u*2-1,v>0.5), q=visorPoint(1,u*2-1,false); return [mix(q[0],p[0],v)+0.003*(1-Math.abs(v-0.5)*2),mix(q[1],p[1],v),mix(q[2],p[2],v)]; },{part:PART.TRIM,col:[0.045,0.045,0.05],slot:2,hint:p=>[p[0]-0.12,0,p[2]*0.4]});
  }
  /* the visor's screws (a round silver head above the ear) */
  if(full) for(let sd=-1;sd<=1;sd+=2){ const c=shellPoint(0.38,sd*1.32), q=[c[0]-0.004,c[1]+0.008,c[2]+sd*0.006]; blob(q,[0.0105,0.0105,0.0055],hi?8:6,hi?4:3,{part:PART.GEAR,col:[0.55,0.56,0.58],slot:2}); }

  /* ---- THE GOGGLES ---- */
  if(!full){ const SW=0.085, SH=0.040; patch(8,1,(u,v)=>{ const w=1-0.16*Math.pow(Math.abs(2*v-1),5), z=SW*(2*u-1)*w, y=lensY(z,v,SH); return [lensX(z)+0.003,y,z]; },{part:PART.LENS,col:[0.02,0.02,0.025],slot:2,hint:[1,0,0]}); }   /* (the far pack: the lens alone, a coloured flash at 15 m) */
  if(full){
    const SW=0.085, SH=0.040, FW=0.0075, FH=0.0072, N=hi?36:24;
    /* the outline of the lens (a rounded rectangle with the nose cut), traced by u 0..1 round the loop; sw, sh half width and half height, dx how far in front of / behind the lens's face */
    const loop=(sw,sh,dx,u)=>{ const a=u*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a), e=2/5;
      const z=sw*sgn(ca)*Math.pow(Math.abs(ca),e); let y=GY+sh*sgn(sa)*Math.pow(Math.abs(sa),e); if(sa<0) y+=(sh*0.50)*gau(z,0,0.024)*(-sa);
      return [lensX(z)+dx,y,z]; };
    /* the lens: a piece of a cylinder */
    patch(hi?24:18,hi?4:3,(u,v)=>{ const w=1-0.16*Math.pow(Math.abs(2*v-1),5), z=SW*(2*u-1)*w, y=lensY(z,v,SH); return [lensX(z)+0.003,y,z]; },{part:PART.LENS,col:[0.02,0.02,0.025],slot:2,hint:[1,0,0]});
    const FR=PART.FRAME, FC=[0.9,0.9,0.9];
    /* the frame: its face, its outer wall (stands 8 mm off the lens's face toward the head) and the inner lip */
    const oF=u=>loop(SW+FW,SH+FH,0.0045,u), iF=u=>loop(SW-0.001,SH-0.001,0.0045,u), oB=u=>loop(SW+FW+0.002,SH+FH+0.002,-0.014,u), iB=u=>loop(SW-0.001,SH-0.001,-0.004,u);
    patch(N,1,(u,v)=>{ const a=oF(u), b=iF(u); return [mix(a[0],b[0],v),mix(a[1],b[1],v),mix(a[2],b[2],v)]; },{part:FR,per:true,col:FC,slot:1,hint:[1,0,0]});
    patch(N,1,(u,v)=>{ const a=oB(u), b=oF(u); return [mix(a[0],b[0],v),mix(a[1],b[1],v),mix(a[2],b[2],v)]; },{part:FR,per:true,col:FC,slot:1,hint:p=>[0,p[1]-GY,p[2]]});
    patch(N,1,(u,v)=>{ const a=iF(u), b=iB(u); return [mix(a[0],b[0],v),mix(a[1],b[1],v),mix(a[2],b[2],v)]; },{part:FR,per:true,col:DK,slot:2,hint:p=>[0,GY-p[1],-p[2]]});
    /* the foam: a soft dark edge behind the frame, against the face */
    const fB=u=>loop(SW+FW+0.012,SH+FH+0.010,-0.036,u);
    patch(N,1,(u,v)=>{ const a=fB(u), b=oB(u); return [mix(a[0],b[0],v),mix(a[1],b[1],v),mix(a[2],b[2],v)]; },{part:FR,per:true,col:[0.03,0.03,0.034],slot:2,hint:p=>[0,p[1]-GY,p[2]]});
    if(hi) patch(N,1,(u,v)=>{ const a=loop(SW-0.002,SH-0.002,-0.034,u), b=fB(u); return [mix(a[0],b[0],v),mix(a[1],b[1],v),mix(a[2],b[2],v)]; },{part:FR,per:true,col:[0.03,0.03,0.034],slot:2,hint:[-1,0,0]});
    /* the side arms (outriggers): from the frame's end back to the strap, and the two tear-off posts at the lens's ends */
    for(let sd=-1;sd<=1;sd+=2){
      const a=[lensX(SW+FW)-0.004,GY,sd*(SW+FW+0.003)], b=shellPoint(0.06,sd*1.02);
      patch(hi?4:2,2,(u,v)=>{ const k=u, yy=(v-0.5)*0.030*(1-0.35*k), zz=mix(a[2],sd*0.1085,k); return [mix(a[0],b[0]-0.002,k),GY+yy,zz]; },{part:FR,col:FC,slot:1,hint:p=>[0,0,sd]});
      blob([lensX(SW-0.003)+0.004,GY+SH-0.006,sd*(SW-0.002)],[0.0042,0.0042,0.0042],hi?6:5,3,{part:PART.GEAR,col:[0.62,0.63,0.65],slot:2});
      blob([lensX(SW-0.003)+0.004,GY-SH+0.010,sd*(SW-0.002)],[0.0042,0.0042,0.0042],hi?6:5,3,{part:PART.GEAR,col:[0.62,0.63,0.65],slot:2}); }
    /* the strap: 4.5 cm wide, laid on the shell at the goggles' height, from the arm on one side round the back to the arm on the other */
    { const ph0=1.02, nu=hi?36:24, y0=GY-0.0225, y1=GY+0.0225;
      patch(nu,hi?3:2,(u,v)=>{ const ph=ph0+(Math.PI*2-2*ph0)*u, y=mix(y0,y1,v), th=Math.asin(clamp(y/0.145,-0.95,0.95)), p=shellPoint(th,ph), l=Math.hypot(p[0],p[1],p[2])||1; return [p[0]+p[0]/l*0.0042,p[1]+p[1]/l*0.0042,p[2]+p[2]/l*0.0042]; },{part:PART.STRAP,col:K1,slot:1,hint:p=>[p[0],p[1],p[2]]});
      /* the slider buckle at the back */
      if(hi){ const p=shellPoint(0.06,Math.PI*0.995); blob([p[0]-0.003,p[1]+0.0,p[2]],[0.008,0.017,0.020],6,3,{part:PART.GEAR,col:[0.58,0.59,0.61],slot:2}); } }
  }
  /* the rear slots, the crown's vents and the tail's lip are painted (r3d-rider-apparel.js), a small spoiler lip at the back keeps the tail's edge */
  /* the kicked-up tail (spoiler) at the back: a thin plate leaving the shell above the two slots, its edge lifted */
  { const lipTop=(u,v)=>{ const z=(2*u-1)*(0.060-0.014*v), x=-0.150-0.052*v+0.010*(1-Math.abs(2*u-1)*Math.abs(2*u-1))*v, y=-0.034+0.024*v*v+0.004*v-0.004*(2*u-1)*(2*u-1)*v; return [x,y,z]; };
    patch(hi?10:6,hi?2:1,lipTop,{part:PART.SHELL,hint:[0,1,-0.2],mud:0.1});
    if(full) patch(hi?10:6,1,(u,v)=>{ const q=lipTop(u,v); return [q[0],q[1]-0.0045,q[2]]; },{part:PART.SHELL,hint:[0,-1,0.2],col:[0.03,0.03,0.035]}); }
}
