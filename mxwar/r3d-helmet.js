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
import {OLD} from "./r3d-olddays.js";   /* the season: the first full-face helmets (1978-89) have a shape of their own */
const MARK=0.25;
let E80=false;   /* (set at each build, addModernHelmet: a 1980s season's helmet: rounder, a short plain peak, a short round chin bar, smaller goggles) */
export const HELM_MARK=MARK;

/* ---- the shell, in the shell's own frame (x forward, y up, z right, metres from HC) ---- */
const RIM=(a)=>{ const t1=sstp(2.5,1.7,a), t2=sstp(1.5,0.9,a); return mix(mix(-0.116,-0.100,t1),-0.078,t2)+0.020*sstp(2.75,3.14,a); };   /* the lower edge: low at the neck, sloping up to the cheek */
function shellBase(th,ph){
  const c=Math.cos(th), s=Math.sin(th), cp=Math.cos(ph), sp=Math.sin(ph);
  let rf=Math.pow(Math.max(c,0),0.85); if(th<0) rf+=(1-rf)*0.30*sstp(0,-0.9,th);   /* a boxy section and a wide lower rim */
  const pw=E80?0.80:0.70, cx=sgn(cp)*Math.pow(Math.abs(cp),pw), cz=sgn(sp)*Math.pow(Math.abs(sp),pw);   /* (a squarer section: flat sides, the corners turned) */
  let x=(cp>0?0.150:0.142)*rf*cx, z=0.123*rf*cz, y=s>0?(E80?0.131*s:0.122*Math.pow(s,0.66)):0.145*s;   /* (a flat top, the crown's shoulders squared: from the side a straight line back from the brow, not a dome) */
  /* the face of a crown that is long, not round: the top flattens toward the back */
  if(s>0) y*=1-0.05*sstp(0,-0.9,cp)*s;
  /* the back drawn out (the owner's photographs: a long shell, not a ball): one long slope from the crown down and back to a point over the neck, tucked in under it */
  if(cp<0&&!E80) x-=0.034*Math.pow(-cp,2.4)*sstp(1.25,-0.38,th)*(1-sstp(-0.38,-0.72,th));
  return [x,y,z];
}
/* the shapes cut into it: [point, darkness 0..1 (the vertex colour: the rubber and the vents), vent amount] */
function shellMods(b){
  let x=b[0], y=b[1], z=b[2]; const az=Math.abs(z);
  /* the eye port: recessed, the lip dark */
  const pz=1-sstp(0.092,0.104,az), py=sstp(0.070,0.056,y), px=sstp(0.00,0.05,x), pm=pz*py*px;
  x-=0.042*pm;
  /* the raised spine from the brow back over the crown, the tail kicked up and out at the back with the slots under it */
  const sp=gau(z,0,0.024)*sstp(-0.150,-0.05,x)*sstp(0.12,0.06,x)*sstp(0.02,0.07,y)*sstp(0.1318,0.123,y)*0.0075; y+=sp;
  const tb=sstp(-0.08,-0.125,x)*gau(y,-0.065,0.034);
  x-=(E80?0.018:0.012)*tb; y+=0.011*tb*sstp(-0.06,-0.04,y);   /* (the tail's lip; the long back above does the rest) */
  /* the temple: the shell steps in a little under the visor's wings, the side crease runs from the screw back and down */
  const cr=gau(y-(-0.22*(x-0.03)),0.06,0.016)*sstp(-0.13,0.02,x)*sstp(0.12,0.03,x)*sstp(0.06,0.11,az); z*=1-0.011*cr;
  /* the rear flare of the lower edge */
  if(x<0&&y<-0.04) z*=1+0.040*sstp(0,-0.12,x)*sstp(-0.04,-0.11,y);
  return {p:[x,y,z],dark:clamp(pm*1.25-0.15,0,1)};
}
function shellPoint(th,ph){ return shellMods(shellBase(th,ph)).p; }

/* ---- the chin bar: u across (0 = the left ear, 1 = the right ear), v from the top edge down and under ---- */
const CHX=[-0.005,0.232], CHZ=0.128;
function chinPlan(s){ const a=Math.abs(s), x1=E80?0.176:CHX[1]; return [CHX[0]+(x1-CHX[0])*(1-Math.pow(a,E80?2.5:1.55))+(E80?0:0.020)*(1-sstp(0,0.30,a)), CHZ*s]; }   /* (the owner's photographs: the muzzle comes to a point, a ridge down its middle) */
function chinK(v){ const K=[[0,0.84],[0.16,0.89],[0.38,0.95],[0.62,1.0],[0.80,0.95],[0.92,0.78],[1,0.50]];   /* (the muzzle's point low and forward, the top edge set back under the lens) */ for(let i=1;i<K.length;i++) if(v<=K[i][0]){ const a=K[i-1], b=K[i], t=(v-a[0])/(b[0]-a[0]); return mix(a[1],b[1],t*t*(3-2*t)); } return K[K.length-1][1]; }
function chinKz(v){ const K=[[0,0.86],[0.12,0.92],[0.30,0.98],[0.52,1.0],[0.74,0.94],[0.90,0.78],[1,0.50]]; for(let i=1;i<K.length;i++) if(v<=K[i][0]){ const a=K[i-1], b=K[i], t=(v-a[0])/(b[0]-a[0]); return mix(a[1],b[1],t*t*(3-2*t)); } return K[K.length-1][1]; }   /* (across: the width it had; the longer profile's width put its lower corners out through the cheeks) */
function chinPoint(u,v){
  const s=clamp(2*u-1,-1,1), a=Math.abs(s), pl=chinPlan(s), k=chinK(v), kz=chinKz(v), ytop=-0.040+0.032*Math.pow(a,1.6), ybot=-0.125+0.041*Math.pow(a,1.6);
  const y=ytop+(ybot-ytop)*Math.pow(v,0.92);   /* (the plan shrinks toward the ears' line going down and under: a similar curve, so the pointed middle never folds over itself) */
  let z=pl[1]*kz; if(a>0.80){ const zs=0.955*shellPoint(Math.asin(clamp(y/0.145,-0.95,0.95)),Math.PI/2)[2]; if(Math.abs(z)>zs) z=sgn(z)*mix(Math.abs(z),zs,sstp(0.80,0.93,a)); }   /* (its rear end inside the shell at the ear: it stood a centimetre out of the shell's side, a fin) */
  return [pl[0]*k,y,z];
}

/* ---- the visor: u from the root (on the brow) to the front edge, v across (-1 .. 1, the wings at the ends) ---- */
function visorRoot(v){ const ph=v*1.22, th=0.68-0.34*Math.pow(Math.abs(v),1.6); return shellPoint(th,ph); }
function visorTip(v){ const a=Math.abs(v); return E80?[0.174-0.085*Math.pow(a,2.3), 0.088-0.028*Math.pow(a,2.0), 0.110*v]:[0.262-0.17*Math.pow(a,2.3), 0.099-0.056*Math.pow(a,2.2), 0.118*v*(1+0.02*a)]; }   /* (long and nearly flat: tipped up a little, not an open hatch) */
function visorPoint(u,v,top){
  const r=visorRoot(v), t=visorTip(v), a=Math.abs(v);
  const lift=0.004*(1-a*a)*(1-a*a);
  let x=mix(r[0],t[0],u), y=mix(r[1]+lift,t[1],u), z=mix(r[2],t[2],u);
  y+=0.006*Math.sin(Math.PI*Math.min(1,u*1.0))*(1-0.55*a*a);                  /* the arch */
  const rib=(0.0075*gau(a,0.30,0.040)+0.0060*gau(a,0.62,0.040)+0.0090*(1-sstp(0.20,0.34,a)))*sstp(0.10,0.40,u);   /* the raised middle and two ribs */
  y+=top&&!E80?rib:0;   /* (the 1980s peak: plain, no ribs) */
  y-=(top?0:0.004);
  return [x,y,z];
}

/* ---- the goggles ---- */
const GY=0.008;     /* the lens's centre, from HC (0.750 absolute) */
const LX=0.152;     /* the lens's front at the centre */
function lensX(z){ return LX-5.5*z*z; }
function lensY(z,v,sh){ const bot=GY-sh+0.019*gau(z,0,0.022)*(sh>0.04?1:0.5), top=GY+sh+0.001; return mix(bot,top,v); }

export function addModernHelmet(g,T,K){
  const {PART,BN,COL,HC}=K, H=BN.HEAD, SK=[H,H,1,0], K1=[1,1,1], DK=COL.dark, ER=OLD.cur(); E80=!!(ER&&ER.year>=1978&&ER.year<1990);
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
  const OUT=p=>[p[0]+0.0,p[1]-0.01,p[2]];

  /* ---- THE SHELL ---- */
  { const nlon=gridN(36,24,12), nlat=gridN(14,9,6);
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
  /* the visor's screws: a small dark metal dome on each wing, inside its edge, laid on the wing's own slope (1.1 cm silver heads at its very edge stood out as white pegs; a level one stood out
     sideways past the steep wing, a screw floating beside the helmet seen from the front) */
  if(full) for(let sd=-1;sd<=1;sd+=2){ const u0=0.5, v0=sd*0.80, P0=visorPoint(u0,v0,true), Pu=visorPoint(u0+0.01,v0,true), Pv=visorPoint(u0,v0+0.01,true);
    const tu=[Pu[0]-P0[0],Pu[1]-P0[1],Pu[2]-P0[2]], tv=[Pv[0]-P0[0],Pv[1]-P0[1],Pv[2]-P0[2]], lu=Math.hypot(tu[0],tu[1],tu[2])/0.01, lv=Math.hypot(tv[0],tv[1],tv[2])/0.01;
    let N=[tu[1]*tv[2]-tu[2]*tv[1],tu[2]*tv[0]-tu[0]*tv[2],tu[0]*tv[1]-tu[1]*tv[0]]; const ln=Math.hypot(N[0],N[1],N[2])||1; N=N.map(x=>x/ln*(N[1]<0?-1:1));
    patch(hi?8:6,hi?2:1,(a,b)=>{ const th=a*Math.PI*2, r=1-b, p=visorPoint(u0+0.0060/lu*r*Math.cos(th),v0+0.0060/lv*r*Math.sin(th),true), h=0.0009+0.0016*(1-r*r); return [p[0]+N[0]*h,p[1]+N[1]*h,p[2]+N[2]*h]; },
      {part:PART.GEAR,col:[0.16,0.165,0.18],slot:2,per:true,hint:N}); }

  /* ---- THE GOGGLES ---- */
  if(!full){ const SW=E80?0.086:0.095, SH=E80?0.042:0.050; patch(8,1,(u,v)=>{ const w=1-0.16*Math.pow(Math.abs(2*v-1),5), z=SW*(2*u-1)*w, y=lensY(z,v,SH); return [lensX(z)+0.003,y,z]; },{part:PART.LENS,col:[0.02,0.02,0.025],slot:2,hint:[1,0,0]}); }   /* (the far pack: the lens alone, a coloured flash at 15 m) */
  if(full){
    const SW=E80?0.086:0.095, SH=E80?0.042:0.050, FW=0.003, FH=0.003, N=hi?40:24;   /* (the 1980s goggles: smaller) */
    /* the outline of the lens (a rounded rectangle with the nose cut), traced by u 0..1 round the loop; sw, sh half width and half height, dx how far in front of / behind the lens's face */
    const LT=(()=>{ const M=720, L=[0]; let pz=0, py=0; for(let k=0;k<=M;k++){ const a=k/M*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a), z=SW*sgn(ca)*Math.pow(Math.abs(ca),0.4); let y=SH*sgn(sa)*Math.pow(Math.abs(sa),0.4); if(sa<0) y+=(SH*0.50)*gau(z,0,0.024)*(-sa); if(k) L.push(L[k-1]+Math.hypot(z-pz,y-py)); pz=z; py=y; } return L; })();
    const au=u=>{ const M=LT.length-1, t=clamp(u,0,1)*LT[M]; let lo=0, hi2=M; while(hi2-lo>1){ const m=(lo+hi2)>>1; if(LT[m]<t) lo=m; else hi2=m; } return (lo+(t-LT[lo])/Math.max(LT[hi2]-LT[lo],1e-9))/M*Math.PI*2; };   /* (the outline's points evenly along its length: by angle they stood 4.7 cm apart over the lens's top, and the lens showed through the sagging edges in steps) */
    const loop=(sw,sh,dx,u)=>{ const a=au(u), ca=Math.cos(a), sa=Math.sin(a), e=2/5;
      const z=sw*sgn(ca)*Math.pow(Math.abs(ca),e); let y=GY+sh*sgn(sa)*Math.pow(Math.abs(sa),e); if(sa<0) y+=(sh*0.50)*gau(z,0,0.024)*(-sa);
      return [lensX(z)+dx,y,z]; };
    /* the lens: a piece of a cylinder */
    patch(hi?24:16,hi?4:3,(u,v)=>{ const w=1-0.16*Math.pow(Math.abs(2*v-1),5), z=SW*(2*u-1)*w, y=lensY(z,v,SH); return [lensX(z)+0.003,y,z]; },{part:PART.LENS,col:[0.02,0.02,0.025],slot:2,hint:[1,0,0]});
    /* the nose guard: a soft dark flap from behind the lens's nose cut forward and down OVER the nose (the face's nose stands a centimetre in front of the lens, r3d-rider-model.js addFace: a flap behind it let the skin show) */
    patch(hi?6:4,hi?2:1,(u,v)=>{ const z=(2*u-1)*0.032*(1-0.18*v), top=lensY(z,0,SH)+0.004, y=mix(top,GY-SH-0.016,v); return [lensX(z)-0.002+0.027*v,y,z]; },{part:PART.FRAME,col:[0.03,0.03,0.034],slot:2,hint:[1,0,0]});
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
    }   /* (no tear-off posts: four silver rivets at the lens's corners made the goggles a bolted porthole) */
    /* the strap: 4.5 cm wide, laid on the shell at the goggles' height, from the arm on one side round the back to the arm on the other */
    { const ph0=1.02, nu=hi?36:24, y0=GY-0.0225, y1=GY+0.0225;
      patch(nu,hi?3:2,(u,v)=>{ const ph=ph0+(Math.PI*2-2*ph0)*u, hw=1-0.55*(1-sstp(0,0.075,Math.min(u,1-u))), y=GY+(mix(y0,y1,v)-GY)*hw, th=Math.asin(clamp(y/0.145,-0.95,0.95)), p=shellPoint(th,ph), l=Math.hypot(p[0],p[1],p[2])||1; return [p[0]+p[0]/l*0.0032,p[1]+p[1]/l*0.0032,p[2]+p[2]/l*0.0032]; },{part:PART.STRAP,col:K1,slot:1,hint:p=>[p[0],p[1],p[2]]});   /* (the ends taper to the arms' width: a square end stood off the shell) */
    }   /* (no buckle at the back: a white six-sided lump on the strap) */
  }
  /* the rear slots, the crown's vents and the tail's lip are painted (r3d-rider-apparel.js), a small spoiler lip at the back keeps the tail's edge */
  /* the kicked-up tail (spoiler) at the back, grown out of the shell (the owner's photographs: one long slope from the crown down to a point over the neck, cut back under it, the exhaust slots below):
     a closed lip, its top a long shallow slope, its underside short and steep, standing out most at the middle and running into the shell at its ends (a thin plate stood 4 cm out of the shell's
     sides: from the side a white fin); both sides start 1.5 mm inside the shell, so it leaves the shell along a clean line */
  if(!E80){ const PW=0.66, D=0.019, thT=0.02, thP=Math.asin(-0.046/0.145), thB=Math.asin(-0.070/0.145);
    const lip=top=>(u,v)=>{ const ph=Math.PI+(2*u-1)*PW, w=Math.pow(Math.max(0,1-(2*u-1)*(2*u-1)),1.6), th=top?mix(thT,thP,v):mix(thP,thB,v), p=shellPoint(th,ph), d=D*w*(top?v:1-v)-0.0015;
      return [p[0]+Math.cos(ph)*d,p[1]+0.10*d,p[2]+Math.sin(ph)*d]; };
    patch(hi?12:(T===1?6:4),hi?3:(T===1?2:1),lip(true),{part:PART.SHELL,hint:p=>[p[0],p[1]+0.04,p[2]],mud:0.1});
    patch(hi?12:(T===1?6:2),hi?2:1,lip(false),{part:PART.SHELL,hint:p=>[p[0],p[1]-0.10,p[2]],mud:0.1});
  }
}

/* ---- THE WORDS: eight of the game's own made-up sponsor names (the banners' words, r3d-props.js / r3d-era-looks.js), white on clear, two columns of four rows (512 x 256); the apparel shader inks them black or white.
   No "war" word, no slang before its time ("SEND IT" from 2012). Every second name is a logo: a slanted box with the letters cut out, or the name with a stroke under it ---- */
export function helmWords(THREE,year){
  const y=year|0, now=!(y>0)||y>=2012, old=y>0&&y<1990, WN=["HOLESHOT",now?"SEND IT":"FLAT OUT","BIG AIR","WHOOPS","ROOST",now?"TRIPLE":"GATE DROP","GRIPPED","WIDE OPEN"];
  const wc=document.createElement("canvas"); wc.width=512; wc.height=256; const wx=wc.getContext("2d"), F=s=>"italic 900 "+s+"px Arial Black, Impact, Roboto, sans-serif";
  wx.textAlign="left"; wx.textBaseline="middle";
  /* the letters one by one with a small gap: in a heavy slanted face two of them ran into each other (the W and the I of WIDE OPEN) */
  const gap=fs=>fs*0.07, wid=(w,fs)=>{ let t=0; for(const ch of w) t+=wx.measureText(ch).width; return t+gap(fs)*(w.length-1); };
  const put=(w,fs,yy)=>{ let x=-wid(w,fs)/2; for(const ch of w){ wx.fillText(ch,x,yy); x+=wx.measureText(ch).width+gap(fs); } };
  WN.forEach((w,i)=>{ const X=(i&1)*256, Y=(i>>1)*64, st=old?0:i%4; let fs=44; wx.font=F(fs); const maxW=st===1?200:228; while(wid(w,fs)>maxW&&fs>12){ fs-=2; wx.font=F(fs); }   /* (before 1990 the plain name: no logo boxes) */
    const tw=wid(w,fs); wx.save(); wx.translate(X+128,Y+33);
    if(st===1){ const hw=tw/2+14, hh=fs*0.50; wx.fillStyle="#fff"; wx.beginPath(); wx.moveTo(-hw+8,-hh); wx.lineTo(hw+8,-hh); wx.lineTo(hw-8,hh); wx.lineTo(-hw-8,hh); wx.closePath(); wx.fill(); wx.globalCompositeOperation="destination-out"; put(w,fs,1); }   /* (the box, the letters cut out of it) */
    else { wx.fillStyle="#fff"; put(w,fs,-2); if(st===3){ wx.beginPath(); wx.moveTo(-tw/2-4,fs*0.40); wx.lineTo(tw/2+10,fs*0.40-4); wx.lineTo(tw/2+6,fs*0.40+3); wx.lineTo(-tw/2-8,fs*0.40+5); wx.closePath(); wx.fill(); } }   /* (a stroke under the name) */
    wx.restore(); });
  const wt=new THREE.CanvasTexture(wc); wt.anisotropy=4; wt.needsUpdate=true; return wt;
}

/* ---- THE PAINT: GLSL for r3d-rider-apparel.js (the helmet team's own, called from there in two lines). HELM_FS_DECL goes with the apparel's declarations (after apBand), HELM_FS_PAINT is the body of
   "if(the new helmet's part){ ... }" in its colour pass: P, vc, part, sty, hel, C1..C3, HA..HC, dk, mpp, vApI, vApN and the apparel's outputs (c, apGl, apGp, apRm, apMr) are the apparel's.
   Everything a rider wears on his head is chosen from his gear style and his colours (r3d-gear.js gearSet: who he is and the season), never from his place in this race's list: the same man has the
   same helmet in the heat and in the main. ---- */
export const HELM_FS_DECL=`
/* the helmet team (r3d-helmet.js): the mirror lens's light (emissive), helpers */
uniform float uHelmY;   /* the season's year (0 = now): the first full-face helmets (1978-89) wear the paint of their time */
vec3 apMr=vec3(0.0), apSt=vec3(1.0); float apHt=0.0;   /* (apHt: the helmet's relief in metres out of the surface, creases and sunk slots; its slope bends the normal, HELM_FS_BUMP) */
float hmSat(vec3 c){ float mx=max(max(c.r,c.g),c.b); return mx>1e-4?(mx-min(min(c.r,c.g),c.b))/mx:0.0; }
float hmTent(float d,float w){ float t=max(0.0,1.0-abs(d)/w); return t*t; } float hmSoft(float d,float w){ return smoothstep(-3.0*w,3.0*w,d); }   /* (hmSoft: a sunk edge's slope over some six pixels: the light's derivatives come in 2 x 2 pixel steps, a step one pixel wide showed them as a stair-stepped bright line) */   /* (a ridge: sharp on its line, flattening out to the sides: two planes meeting) */   /* (apSt: the colour of what a surface mirrors, 1 = as it was; the lens: its coating's) */
float hmS(float d,float fq){ return smoothstep(-fq,fq,d); }   /* inside (d > 0), the edge a pixel wide */
float hmTri(float x){ return abs(fract(x)-0.5)*2.0; }
vec3 hmLoud(float r){ int k=int(r*5.0); return k==0?vec3(1.0,0.80,0.02):(k==1?vec3(0.20,1.0,0.10):(k==2?vec3(1.0,0.30,0.01):(k==3?vec3(0.05,0.70,1.0):vec3(1.0,0.06,0.40)))); }   /* a loud accent: fluo yellow, green, orange, cyan, pink */
/* THE LENS'S COATINGS (linear, made for the film curve of r3d-look.js: a deep colour comes out strong, a pale one goes white): the top, the middle, the deep part of each */
const vec3 hmLT[21]=vec3[21](
  vec3(0.50,0.21,0.004),vec3(0.56,0.085,0.002),vec3(0.30,0.016,0.004),   /* gold to orange */
  vec3(0.004,0.17,0.56),vec3(0.004,0.050,0.47),vec3(0.035,0.010,0.21),   /* ice blue */
  vec3(0.56,0.035,0.018),vec3(0.42,0.015,0.25),vec3(0.13,0.008,0.28),    /* red to violet */
  vec3(0.22,0.030,0.56),vec3(0.05,0.020,0.48),vec3(0.02,0.008,0.19),     /* violet to blue */
  vec3(0.52,0.25,0.005),vec3(0.58,0.04,0.012),vec3(0.24,0.008,0.06),     /* fire: gold to red */
  vec3(0.30,0.17,0.001),vec3(0.006,0.25,0.003),vec3(0.010,0.05,0.21),    /* green-gold to blue */
  vec3(0.010,0.28,0.33),vec3(0.015,0.11,0.40),vec3(0.06,0.01,0.20));    /* teal to indigo */
/* which coating: one rider in two wears one that goes with the team's main colour, the other one of them all, gold and fire the most (the paddock's own favourites) */
const int hmLA[10]=int[10](0,0,4,4,1,2,3,5,6,0);
int hmLens(vec3 c,float r){ float mx=max(max(c.r,c.g),c.b), mn=min(min(c.r,c.g),c.b), d=mx-mn; int any=hmLA[int(fract(r*3.71+0.19)*10.0)]; if(d<0.06||mx<0.02||r<0.5) return any;
  float h=mx==c.r?mod((c.g-c.b)/d,6.0):(mx==c.g?(c.b-c.r)/d+2.0:(c.r-c.g)/d+4.0); h/=6.0; bool b=fract(r*9.7)<0.5;
  return h<0.04||h>0.94?(b?2:4):(h<0.17?(b?0:4):(h<0.45?5:(h<0.58?(b?6:1):(h<0.75?(b?1:3):(b?2:3))))); }
vec3 apVentEdge(vec3 c,float d,float fq){ /* a vent seen with depth: a light lip on the outside, a dark inner wall right behind it */
  float lip=smoothstep(-0.0042-fq,-0.0042+fq,d)*(1.0-smoothstep(-0.0012-fq,-0.0012+fq,d)); float wall=smoothstep(-fq,fq,d)*(1.0-smoothstep(0.0022,0.0022+fq*2.0,d));
  c=mix(c,c*0.35+vec3(0.20),lip*0.65); return mix(c,vec3(0.004),wall*0.8); }
`;
export const HELM_FS_BUMP=`
{ vec3 bsp=-vViewPosition, bsx=dFdx(bsp), bsy=dFdy(bsp), br1=cross(bsy,normal), br2=cross(normal,bsx); float bdt=dot(bsx,br1); vec2 bdh=vec2(dFdx(apHt),dFdy(apHt));
  if(abs(bdt)>1e-16){ vec3 bg=sign(bdt)*(bdh.x*br1+bdh.y*br2); normal=normalize(abs(bdt)*normal-bg); nonPerturbedNormal=normal; } }   /* the helmet's relief: the slope of apHt bends the normal (the surface gradient from the screen's derivatives: no map, no triangles; zero relief leaves it as it was); the clear coat follows it, its reflections break at the creases (three.js r160: the coat's normal and the highlights' softening are taken from nonPerturbedNormal) */
`;
export const HELM_FS_PAINT=`
   vec3 lp=P-vec3(0.020,0.742,0.0); float lx=lp.x, ly=lp.y, lz=abs(lp.z), fq=clamp(fwidth(ly)*1.4,0.0007,0.02); int bd=hel&3, ac=(hel>>2)&3;
   bool e80=uHelmY>1977.5&&uHelmY<1990.0, fluo=!(uHelmY>0.5)||uHelmY>1985.5;   /* (the 1980s: stripes and halves, no fluo before 1986, tinted glass and plain straps; the mirror lens and the loud strap came in the nineties) */
   float hr=apH(vec3(float(sty&4095),floor(C1.r*255.0)+256.0*floor(C1.g*255.0),floor(C2.b*255.0)+256.0*floor(C3.r*255.0))), hr2=fract(hr*7.31+0.13), hr3=fract(hr*13.7+0.41), hr4=fract(hr*3.17+0.77), hr5=fract(hr*5.83+0.29);
   if(part<5.6){ c=vc; apGl=0.9; apGp=80.0; }   /* screws, posts, the buckle: bare metal */
   else if(part<6.6){
    /* THE SHELL: one of six designs, big and sharp, in his team's colours (main, second, third), black or white against them, now and then a loud accent */
    vec3 K=dot(HA,vec3(0.3,0.6,0.1))>0.30?vec3(0.012):vec3(0.86), LC=(hr2<0.40||!fluo)?HC:hmLoud(hr5); int dsn=e80?(hr<0.45?5:(hr<0.75?3:0)):int(hr*6.0); if(!e80&&dsn==5) dsn=int(hr3*5.0);   /* (halves are the 1980s' paint: a modern helmet takes one of the five sharp designs) */
    c=HA;
    if(dsn==0){   /* the shard: a wedge from the chin side to a point at the back, a pinstripe over it, the lower edge dark with an accent line, two stripes over the crown */
      float e1=(0.36*lx+0.044)-ly, e2=ly-(-0.06*lx-0.004); c=mix(c,HB,hmS(min(e1,e2),fq)); c=mix(c,K,hmS(0.0032-abs(e1+0.0085),fq)*hmS(lx+0.100,fq));
      float e3=(-0.10*lx-0.050)-ly; c=mix(c,K,hmS(e3,fq)); c=mix(c,LC,hmS(0.0035-abs(e3+0.0095),fq));
      c=mix(c,HC,hmS(min(0.0060-abs(lz-0.020),ly-0.080),fq)); }
    else if(dsn==1){   /* the split: two fields cut by a row of teeth, a contrast line along them, the bottom dark */
      float b=ly-(0.012+0.22*lx+0.011*(hmTri(lx*26.0)-0.5)); c=mix(HB,HA,hmS(b,fq)); c=mix(c,K,hmS(0.0030-abs(b-0.0070),fq));
      c=mix(c,K,hmS(-(ly+0.060-0.10*lx),fq)); c=mix(c,LC,hmS(min(0.0050-abs(lz-0.030),ly-0.095),fq)); }
    else if(dsn==2){   /* blocks: a band of tilted blocks along the side, the crown in the second colour edged */
      vec2 q=mat2(0.866,0.5,-0.5,0.866)*vec2(lx,ly), ce=floor(q/0.026), f=fract(q/0.026); float h=apH(vec3(ce+vec2(31.0,17.0),float(sty&255)));
      float gap=hmS(min(min(f.x,1.0-f.x),min(f.y,1.0-f.y))*0.026-0.0020,fq), zone=hmS(0.036-abs(ly+0.012+0.12*lx),fq);
      vec3 bc=h<0.34?HB:(h<0.62?K:(h<0.80?LC:HA)), bm=mix(HA,HA*0.42+HB*0.12+K*0.28+LC*0.18,0.72); float bf=smoothstep(0.0045,0.0090,mpp); c=mix(HA,mix(bc,bm,bf),zone*mix(gap*step(0.22,h),1.0,bf));   /* (blocks under about three pixels melt into their mean: at race distance they broke into dark speckle) */
      float cr=ly-0.070+0.10*lx; c=mix(c,HB,hmS(cr,fq)); c=mix(c,K,hmS(0.0030-abs(cr+0.006),fq)); }
    else if(dsn==3){   /* the swoosh: a wide curved band, a thin line above and below it */
      float cs=ly+0.40*lx-0.015+0.012*sin(lx*28.0+1.7); c=mix(HA,HB,hmS(0.040-abs(cs),fq)); c=mix(c,LC,hmS(0.0055-abs(cs-0.052),fq)); c=mix(c,K,hmS(0.0055-abs(cs+0.052),fq));
      c=mix(c,K,hmS(-(ly+0.066),fq)); }
    else if(dsn==4){   /* chevrons pointing forward along the side, the band edged, a stripe over the crown */
      float yy=ly+0.006, zone=hmS(min(0.032-abs(yy),lx+0.105),fq), ch=fract((lx+0.85*abs(yy))/0.036); c=mix(c,HB,zone*mix(hmS(0.25-abs(ch-0.5),fq*28.0),0.5,smoothstep(0.006,0.012,mpp)));   /* (the same for the chevrons) */
      c=mix(c,K,hmS(0.0032-abs(abs(yy)-0.0345),fq)*hmS(lx+0.105,fq)); c=mix(c,K,hmS(-(ly+0.064-0.10*lx),fq)); c=mix(c,LC,hmS(min(0.0085-lz,ly-0.075),fq)); }
    else {   /* halves: the top in the second colour over a stepped line, a pinstripe each side of it */
      float y0=0.024-0.044*clamp((lx+0.025)/0.050,0.0,1.0), b=ly-y0; c=mix(HA,HB,hmS(b,fq)); c=mix(c,K,hmS(0.0030-abs(b+0.0065),fq)); c=mix(c,LC,hmS(0.0030-abs(b-0.0060),fq)*hmS(0.02-lx,fq));
      c=mix(c,K,hmS(-(ly+0.062),fq)); }
    float pnl=min(0.0525-abs(lx-0.027),0.0115-abs(lz-0.040))*smoothstep(0.042,0.058,ly), pfr=min(0.0590-abs(lx-0.027),0.0180-abs(lz-0.040));
    if(!e80){ c=mix(c,vec3(0.022),hmS(pnl,fq)); c=mix(c,c*0.45,hmS(0.0012-abs(pfr),fq)*smoothstep(0.042,0.058,ly)); }   /* each vent's black plastic scoop and the crease framing it (one flat black panel read as a sticker; none in the 1980s) */
    { float ep=(1.0-smoothstep(0.090,0.104,lz))*smoothstep(0.078,0.068,ly)*smoothstep(0.050,0.090,lx)*smoothstep(-0.075,-0.060,ly); c=mix(c,vec3(0.010),ep); }   /* the eye port: its inside black rubber, up over the recess's edge (its slope showed the triangles as a saw edge) */
    float cr=1.0-smoothstep(0.0016,0.0016+fq*2.0,abs(ly+0.22*(lx-0.03)-0.052)); float cl=1.0-smoothstep(0.0016,0.0016+fq*2.0,abs(ly+0.22*(lx-0.03)-0.0615)); c=mix(c,c*0.5+vec3(0.28),cl*0.55*smoothstep(0.085,0.10,lz)*smoothstep(-0.12,-0.06,lx)*(1.0-smoothstep(0.05,0.09,lx))); c=mix(c,c*0.30,cr*smoothstep(0.085,0.10,lz)*smoothstep(-0.12,-0.06,lx)*(1.0-smoothstep(0.05,0.09,lx)));   /* the crease from the screw back and down */
    float sl=min(0.0475-abs(lx-0.027),0.0065-abs(lz-0.040)); float sd2=min(sl,ly-0.052); float sv=e80?0.0:smoothstep(-fq,fq,sd2)*smoothstep(0.050,0.075,ly); if(!e80){ float mh=0.5+0.5*sin(lx*1100.0)*sin(ly*1100.0+lz*300.0); c=apVentEdge(c,sd2,fq); c=mix(c,vec3(0.006)+vec3(0.020)*mh,sv); }   /* the scooped vents beside the spine: dark mesh */
    float rs=min(0.030-abs(lz-0.040),0.0070-abs(ly+0.083)); float rsm=smoothstep(-0.115,-0.135,lx); c=apVentEdge(c,rs-1.0*(1.0-rsm),fq); c=mix(c,vec3(0.012),smoothstep(-fq,fq,rs)*rsm);   /* the two slots under the tail */
    { float hs=-0.0022*hmSoft(rs,fq)*rsm, hc=0.0;   /* THE RELIEF (the owner's photographs: an angular shell): the rear slots sunk, */
      if(!e80){ hc+=0.0055*hmTent(ly+0.22*(lx-0.03)-0.057,0.020)*smoothstep(0.070,0.092,lz)*smoothstep(-0.160,-0.110,lx)*(1.0-smoothstep(0.050,0.090,lx));   /* the side crease from the screw back to the tail: two planes meeting, */
       hc+=0.0045*hmTent(ly+0.028-0.13*lx,0.018)*smoothstep(0.060,0.086,lz)*smoothstep(-0.175,-0.125,lx)*(1.0-smoothstep(-0.015,0.020,lx));   /* the jaw line from the chin bar back to the tail's point, */
       hc+=0.0020*(1.0-smoothstep(0.0240,0.0300,lz))*smoothstep(0.070,0.090,ly)*smoothstep(-0.140,-0.100,lx)*(1.0-smoothstep(0.080,0.105,lx));   /* the spine's edges over the crown, */
       hs+=0.0007*hmSoft(pnl,fq)-0.0028*hmSoft(sd2,fq)*smoothstep(0.050,0.075,ly); }   /* each vent's scoop raised and its slot sunk; */
      apHt=hc*(1.0-smoothstep(0.0035,0.0075,mpp))+hs*(1.0-smoothstep(0.0011,0.0028,mpp)); }   /* (each gone where its width gets under about two pixels: no crawling at race distance) */
    { int wr=int(hr2*8.0)&7; vec3 ink=dot(c,vec3(0.33))>0.5?vec3(0.02):vec3(1.0);
      if(lz>0.072){ vec2 wq=vec2(0.5+sign(lp.z)*(lx+0.065)/0.106,(ly+0.068)/0.028);   /* (behind the chin bar's end, both sides read from the front) */ if(wq.x>0.0&&wq.x<1.0&&wq.y>0.0&&wq.y<1.0){ vec4 wt=textureLod(uWords,vec2((float(wr&1)+wq.x)*0.5,1.0-(float(wr>>1)+1.0-wq.y)*0.25),log2(max(mpp*2000.0,1.0))); c=mix(c,ink,wt.a*0.95); } }   /* one of the game's own sponsor names, on both sides under the strap */
      { vec2 n=vec2(0.5+lp.z/0.115,0.03+0.72*(ly-0.034)/0.060); if(lx<-0.045&&ly>0.034&&n.x>0.01&&n.x<0.99&&n.y>0.01&&n.y<0.76){ vec4 t=textureLod(uNum,vec2((vApN.x+n.x)*uNumG.x,1.0-(vApN.y+1.0-n.y)*uNumG.y),log2(max(mpp*uNumG.z/0.115,1.0))); c=mix(c,t.rgb,t.a); } }   /* the race number on the back, the whole of it above the strap (the cell's name over it) */
      if(lz>0.095){ vec2 n=vec2(0.5+sign(lp.z)*(lx-0.060)/0.040,0.03+0.71*(ly+0.050)/0.034); if(lx>0.040&&lx<0.080&&ly>-0.050&&ly<-0.016&&n.x>0.01&&n.x<0.99&&n.y>0.01&&n.y<0.99){ vec4 t=textureLod(uNum,vec2((vApN.x+n.x)*uNumG.x,1.0-(vApN.y+1.0-n.y)*uNumG.y),log2(max(mpp*uNumG.z/0.040,1.0))); float lt=dot(c,vec3(0.33)), ln=dot(t.rgb,vec3(0.33)); c=mix(c,abs(ln-lt)<0.35?(lt>0.5?vec3(0.015):vec3(0.95)):t.rgb,t.a); } } }   /* and small on each side, under the strap, the whole number, read from the front on both sides (it was cut at its foot, and missing on the left) */
    { float fr=pow(1.0-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.0,1.0),3.0); apMr+=vec3(0.55,0.65,0.85)*fr*0.20; }   /* edge light */
    c=mix(c,vc,dk); apGl=0.95; apGp=120.0; apRo=0.34; apCc=0.45; apSt=vec3(0.85); }   /* (apRo, apCc: the physically based tier's roughness and clear coat: glossy paint with small highlights; the full coat mirrored the stadium like glass) */
   else if(part<7.6){
    /* THE VISOR: the main colour, the second from the front or the middle, a contrast stripe, the ribs' edges, a sponsor name across it, three dark slots at its root */
    float fz=clamp(fwidth(lz)*1.4,0.0007,0.02);
    vec3 VA=HA, VB=HB, LV=(hr2<0.40||!fluo)?HC:hmLoud(hr5); if(hmSat(HA)<0.22){ if(max(hmSat(HB),hmSat(HC))>0.25){ VA=hmSat(HB)>=hmSat(HC)?HB:HC; VB=HA; } else if(hmSat(LV)>0.30){ VA=LV; VB=HA; } }   /* (all three pale: the shell's loud accent; a white visor read as bare metal) */   /* (a white or grey main colour: the visor takes the team's colour; white, it read as a bare silver plate) */
    vec3 KV=dot(VA,vec3(0.3,0.6,0.1))>0.30?vec3(0.012):vec3(0.86); c=VA;
    if(bd==0){ c=mix(c,VB,hmS(0.0215-lz,fz)); c=mix(c,KV,hmS(0.0022-abs(lz-0.0235),fz)); }   /* the raised middle in the second colour, edged, */
    else if(bd==1){ float ar=(lx-0.168)-0.95*lz; c=mix(c,VB,hmS(ar,fq)); c=mix(c,KV,hmS(0.0028-abs(ar+0.0060),fq)); }   /* or an arrow to the front, a contrast line behind it, */
    else if(bd==2){ float sl2=(lx-0.150)-0.40*lz; c=mix(c,VB,hmS(min(0.0215-lz,sl2),fz)); c=mix(c,KV,hmS(0.0030-abs(sl2+0.0045),fq)*hmS(0.066-lz,fz)); }   /* or the middle from a slanted line forward, */
    else { c=mix(c,KV,hmS(0.0040-abs(lz-0.045),fz)); c=mix(c,VB,hmS(0.0018-abs(lz-0.045),fz)); }   /* or twin contrast stripes along the ribs; */
    c=mix(c,((ac&1)==1&&hmSat(HC)>0.35&&dot(HC,vec3(0.3,0.6,0.1))<0.55)?HC:vec3(0.016),hmS(lz-0.071,fz));   /* the wings dark or in the third colour when it is a strong one (a pale one made a cream wing), */
    c=mix(c,HC,apBand(lx,0.236,0.243,fq)*step(0.5,float(ac>>1))*(1.0-hmS(lz-0.071,fz)));   /* now and then a stripe across near the front edge */
    if(!e80){ c*=1.0-0.45*(apBand(lz,0.0285,0.0315,fz)+apBand(lz,0.0605,0.0635,fz));   /* the two ribs' edges */
    c*=1.0+0.35*(apBand(lz,0.0255,0.0285,fz)+apBand(lz,0.0575,0.0605,fz)); }
    { vec2 wq=vec2((0.050-lp.z)/0.100,0.5-(lx-0.205)/0.032); int wr2=(int(hr2*8.0)+4+int(hr4*3.0))&7; if(wq.x>0.0&&wq.x<1.0&&wq.y>0.0&&wq.y<1.0&&dk<0.25){   /* (the middle of the peak: whole, clear of the slots and the edge; only on its top) */ vec4 wt=textureLod(uWords,vec2((float(wr2&1)+wq.x)*0.5,1.0-(float(wr2>>1)+1.0-wq.y)*0.25),log2(max(mpp*2000.0,1.0))); c=mix(c,dot(c,vec3(0.33))>0.5?vec3(0.02):vec3(1.0),wt.a*0.9); } }   /* a sponsor name across the visor */
    if(!e80){ float q=lx-0.30*lz, dsl=min(abs(lz-0.037),abs(lz-0.048)), sd3=min(0.0032-dsl,0.022-abs(q-0.165)); c=apVentEdge(c,sd3,fq); c=mix(c,vec3(0.006),smoothstep(-fq,fq,sd3)); apHt=-0.0025*hmSoft(sd3,fq)*(1.0-smoothstep(0.0011,0.0028,mpp)); }   /* two dark slots each side of the raised middle, sunk (at its root the brow hid them) */
    { float fr=pow(1.0-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.0,1.0),3.0); apMr+=vec3(0.55,0.65,0.85)*fr*0.08; }
    c=mix(c,VA*0.20+vec3(0.012),smoothstep(0.25,0.55,dk)); apGl=0.35; apGp=44.0; apRo=0.62; apCc=0.0; apSt=vec3(0.30); }   /* (its underside the same plastic in shade: a grey one read as a metal spoon) */   /* (satin, and half the mirror at a low angle: seen from under it, the sky's sheen made a painted visor a bare silver plate) */   /* (the underside and the front edge plain dark: a third of the top's paint, its letters in pieces, showed under it) */
   else if(part<8.6){
    /* THE STRAP: 4.5 cm of woven elastic in one of eight big two-colour patterns, a light patch with an emblem at each side */
    float ang=atan(lp.z,lx), us=ang*0.08, vs=(ly-0.008)/0.0225; int sp=e80?(hr4<0.6?4:7):int(hr4*8.0);
    float fpu=0.08*length(vec2(fwidth(lx),fwidth(lp.z)))/0.145, fpv=fwidth(vs);   /* (the pattern's step on screen, free of the angle's seam at the back) */
    vec3 SB=vec3(0.030,0.030,0.036), SA=HB; float lA=dot(HA,vec3(0.3,0.6,0.1)), lB=dot(HB,vec3(0.3,0.6,0.1)), lC=dot(HC,vec3(0.3,0.6,0.1));
    if(lB<0.10) SA=lC>=lA?(lC>0.10?HC:vec3(0.55)):(lA>0.10?HA:vec3(0.55)); vec3 SC=dot(SA-HC,SA-HC)<0.02?HA:HC; vec3 s=SB;   /* (the pattern's light colour the team's that stands out from the dark: one strap was black on dark grey) */
    if(sp==0){ float mA=apBand(fract(us/0.018),0.0,0.5,0.03), mB=apBand(fract(vs*1.5+0.25),0.0,0.38,0.04); s=mix(SB,SA,mA*0.8); s=mix(s,SC,mB*0.65); s=mix(s,SA*1.15,mA*mB); }
    else if(sp==1){ float w=sin(us*220.0+3.0*sin(vs*2.2+us*40.0)); s=mix(SB,SA,smoothstep(-0.15,0.15,w)); }
    else if(sp==2){ s=mix(SB,SA,mod(floor(us/0.012)+floor(vs*1.9+10.0),2.0)); }
    else if(sp==3){ s=mix(SB,SA,smoothstep(0.46,0.54,fract(us/0.020+vs*0.5))); }
    else if(sp==4){ s=SA; s=mix(s,SB,apBand(abs(vs),0.0,0.30,0.04)); s=mix(s,SC,apBand(abs(vs),0.74,0.88,0.04)); }
    else if(sp==5){ float cl=floor(us/0.014), h=fract(sin(cl*12.9898)*43758.5); s=mix(SB,SA,step(0.30,h)*step(abs(vs)-0.15-0.7*h,0.0)); s=mix(s,SC,step(0.82,h)*step(abs(vs),0.9)); }
    else if(sp==6){ float f=fract(us/0.030+vs*0.6); s=f<0.42?SA:(f<0.56?SC:SB); }
    else { s=mix(SB,SA,apBand(abs(vs),0.12,0.62,0.04)); s=mix(s,SC,apBand(abs(vs),0.70,0.84,0.04)); }
    if(sp!=4&&sp!=7) s=mix(s,mix(SA,SB,0.5),smoothstep(0.30,0.85,max(fpu/0.013,fpv*1.6)));   /* (checks, stripes and waves finer than about two pixels melt into their mean: at race distance they broke into black and white speckle) */
    { float da=abs(ang)-1.50, pa=apBand(da,-0.33,0.33,0.01)*step(abs(vs),0.86); s=mix(s,SB,e80?0.0:pa);   /* (the 1980s: the name straight on the plain strap, no dark band) */   /* at each side the maker's name on a dark band (one of the game's own words) */
      vec2 wq=vec2(0.5-sign(ang)*da/0.62,vs/0.92+0.5); int wr3=(int(hr2*8.0)+1+int(hr3*3.0))&7;   /* (side, visor and strap: three different names on one helmet) */
      if(pa>0.0&&wq.x>0.0&&wq.x<1.0&&wq.y>0.0&&wq.y<1.0){ vec4 wt=textureLod(uWords,vec2((float(wr3&1)+wq.x)*0.5,1.0-(float(wr3>>1)+1.0-wq.y)*0.25),log2(max(mpp*2600.0,1.0))); s=mix(s,e80?(dot(s,vec3(0.33))>0.45?vec3(0.02):vec3(0.92)):(dot(SA,vec3(0.33))>0.12?SA:vec3(0.85)),wt.a*pa); } }   /* (the 1980s: inked against the strap under it; against the light colour it was black on the black band) */
    s*=1.0-0.35*smoothstep(0.82,1.0,abs(vs)); c=s*0.92; apGl=0.12; apGp=20.0; }
   else if(part<9.6){
    /* THE LENS: ONE mirror, a strong colour: bright above, black in its lower third (it mirrors the ground there), darker at its ends and under the frame's top, a white streak of light across
       its upper half and a thin twin under it, the key light's spark. All of it emissive: the film curve leaves a deep colour strong (a pale one went white) */
    float u=clamp(lp.z/0.095,-1.0,1.0), ua=abs(u), gy=clamp((ly+0.042)/0.100,0.0,1.0);
    vec3 vv=normalize(vViewPosition), nn=normalize(vNormal), rv=reflect(-vv,nn), rw=(vec4(rv,0.0)*viewMatrix).xyz; vec3 Lk=vec3(0.0,1.0,0.0);
    #if NUM_DIR_LIGHTS > 0
     Lk=directionalLights[0].direction;
    #endif
    int pal=hmLens(C1,hr5); vec3 cT=hmLT[pal*3], cM=hmLT[pal*3+1], cD=hmLT[pal*3+2];
    float t=gy+0.14*clamp(rw.y,-1.0,1.0);
    vec3 mc=mix(cD,cM,smoothstep(0.30,0.58,t)); mc=mix(mc,cT,smoothstep(0.62,0.97,t));
    #ifndef MX_APPAREL_HI
     mc=max(mix(vec3(dot(mc,vec3(0.3,0.6,0.1))),mc,1.18),0.0);   /* (the plain tier, the Fire TV: the film curve takes some colour out of what is bright: the coating a little deeper there keeps it) */
    #endif
    float lum=(0.03+0.97*smoothstep(0.24,0.50,t))*(1.0-0.42*smoothstep(0.78,1.0,ua))*(1.0-0.50*smoothstep(0.88,1.0,gy));
    float s0=0.30*rw.x+0.18*rw.z-0.10, sd=(gy-0.80)+0.34*(u-s0);
    float sw=smoothstep(0.40,0.62,gy)*(1.0-0.75*ua), stA=(1.0-smoothstep(0.003,0.010,abs(sd)))*sw, stH=(1.0-smoothstep(0.010,0.050,abs(sd)))*sw, stB=(1.0-smoothstep(0.002,0.008,abs(sd+0.085)))*smoothstep(0.45,0.66,gy)*(1.0-0.85*ua);
    float hl=pow(max(dot(rv,Lk),0.0),420.0);   /* (the key light's glint: a hard small spark; a soft wide one laid a pale blot over the colour) */
    apMr=(mc*lum*0.70*(1.0+1.3*stH)+vec3(1.0,0.98,0.94)*(stA*0.34+hl*0.9)+mix(vec3(1.0),mc*2.2,0.5)*stB*0.16)*(1.0-0.75*smoothstep(0.030,0.0,abs(lp.z))*(1.0-smoothstep(0.15,0.38,gy)));   /* (the nose cut stays dark; the streak: a thin white core in a glow of the coating's own colour, not a wide white band) */
    apSt=cM*(0.50/max(max(cM.r,cM.g),max(cM.b,1e-3)));
    if(e80){ int tn=int(hr5*3.0); vec3 tc=tn==0?vec3(0.030,0.025,0.020):(tn==1?vec3(0.22,0.085,0.008):vec3(0.25,0.20,0.015));   /* tinted glass of the time: smoke, amber, yellow; what it mirrors is the sky's streak, not a coating */
      apMr=(tc*lum*0.55+vec3(1.0,0.98,0.94)*(stH*0.10+hl*0.6))*(1.0-0.75*smoothstep(0.030,0.0,abs(lp.z))*(1.0-smoothstep(0.15,0.38,gy))); apSt=vec3(1.0); }   /* (what the coating mirrors: the venue's lights in its colour, softer than bare glass would: a floodlight at full strength burnt a white blot into it) */
    c=vec3(0.0); apGl=0.0; apGp=40.0; apRm=0.0; }   /* (black glass: the film curve lifts any grey on it, a key light's 0.02 on the glass took a third of the colour away; the glint is the spark above) */
   else if(part<10.6){
    /* THE CHIN BAR: the main colour, the second down its sides, the third at its lower edge, the middle vent and a slanted vent each side with dark mesh */
    vec3 CA=HA, CB=HB; if(dot(HA,vec3(0.3,0.6,0.1))<0.05){ vec3 bb=dot(HB,vec3(0.3,0.6,0.1))>=dot(HC,vec3(0.3,0.6,0.1))?HB:HC; if(dot(bb,vec3(0.3,0.6,0.1))>0.10){ CA=bb; CB=HA; } }   /* (a black main colour: the chin bar in the team's bright one; black, it melted into the neck) */
    float vz=e80?0.040:0.046+0.55*(ly+0.058); vec3 KC=dot(CA,vec3(0.3,0.6,0.1))>0.30?vec3(0.012):vec3(0.86);   /* (the owner's photographs: a pointed muzzle; from the front a flat mask with a square window: the main colour now a V down the middle, the sides in the second) */
    c=CA; c=mix(c,CB,smoothstep(-fq,fq,lz-vz)*smoothstep(-0.050,-0.058,ly)); if(!e80) c=mix(c,KC,hmS(0.0016-abs(lz-vz),fq)*smoothstep(-0.052,-0.060,ly)*step(0.10,lx)); c=mix(c,HC,smoothstep(-0.140,-0.146,ly));
    float fw2=e80?0.0195:0.0105+0.0105*clamp((ly+0.102)/0.044,0.0,1.0), fv=min(fw2-abs(lz),min(-0.058-ly,ly+0.102)), cvv=smoothstep(-fq,fq,fv)*step(0.15,lx);   /* the vent in the muzzle's front: dark net, narrowing downward */
    float sq=ly+0.8*(lz-0.056), ssl=min(0.0018-min(min(abs(sq+0.066),abs(sq+0.078)),abs(sq+0.090)),0.0120-abs(lz-0.056)), svv=e80?0.0:smoothstep(-fq,fq,ssl)*step(0.10,lx);   /* three slanted slots each side, the side itself painted (a net over all of it read as checked cloth) */
    if(e80){ float s8=min(0.016-abs(lz),0.0028-min(abs(ly+0.070),abs(ly+0.082))); cvv=smoothstep(-fq,fq,s8)*step(0.15,lx); }   /* (the 1980s: two plain slots in the muzzle, no framed vents) */
    else c=apVentEdge(c,fv*step(0.15,lx)-(1.0-step(0.15,lx)),fq);   /* (the side slots: no light lip, their sunk relief gives the edge; lipped, they read as chrome bars) */
    if(cvv>0.0){ vec2 hc=vec2(lz*1000.0,ly*1000.0); float dt=e80?0.0:mix(0.5,0.5+0.5*sin(hc.x*3.1)*sin(hc.y*3.4+hc.x*1.3),1.0-smoothstep(0.0004,0.0010,mpp)); c=mix(c,vec3(0.008)+vec3(0.030)*dt,cvv); }   /* (the net: fine and dark, its mean beyond arm's length) */
    c=mix(c,vec3(0.004),svv); apHt=-0.0030*(e80?hmSoft(min(0.016-abs(lz),0.0028-min(abs(ly+0.070),abs(ly+0.082))),fq):max(hmSoft(fv,fq),hmSoft(ssl,fq)))*step(0.10,lx)*(1.0-smoothstep(0.0011,0.0028,mpp));   /* the vents sunk */
    if(!e80){ float rg=1.0-smoothstep(0.0012,0.0012+fq*2.0,lz); c=mix(c,c*0.55+vec3(0.20),rg*0.55*smoothstep(-0.050,-0.060,ly)*smoothstep(-0.118,-0.108,ly)*(1.0-cvv)); }   /* the ridge down the muzzle's middle */
    c=mix(c,vc,dk); apGl=0.45; apGp=60.0; apRo=0.36; apCc=0.40; }
   else { c=(e80&&vc.r>0.5)?HB*0.80+vec3(0.02):vec3(0.007)+HC*0.025; c=mix(c,vc,dk*0.5); apGl=dk>0.5?0.05:0.26; apGp=40.0; apRm=dk>0.5?0.0:0.15; }   /* (the foam and the nose guard matte, no rim: seen edge on, the flap was a white spike under the lens) */   /* (the 1980s: the frame in a colour of the team's; the foam and the nose guard stay dark) */   /* the goggles' frame: a thin dark rim (apRm: the plain tier's grey rim kept off it: it turned the frame light grey) */
`;
