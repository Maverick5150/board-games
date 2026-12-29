/* MOTOCROSS WAR 3D - THE LAND AROUND AN OUTDOOR TRACK (the far country as one painted ring, the soft patchwork of the fields, what stands in the middle distance).
   A fan should know the place at first sight: Hangtown lies in golden hills with old oaks and green slopes, Washougal in dark firs, Thunder Valley under the Front Range, Glen Helen under bare brown mountains,
   Southwick on sand between pines, RedBud in Michigan farm woods. venues.js has the numbers of every place (the kind of land, the trees, the dirt, the grass, the horizon); LAND below says what is
   special there (the table in the notes: hills or flat, woods, the grass in the race month, buildings, water, camps, famous hills). Everything is drawn by our own code from a seed that is the place's name:
   nothing is copied from a map or a photograph, nothing allocated per frame.
   paintPano(V, key, opt) -> a canvas (the ring of far hills, 360 degrees, sRGB: a band for every layer of hills, far to near); panoMesh(...) -> the one mesh that carries it, one draw call
   (replaces the stepped grey bands of ridges(); its shader draws the crests crisp and the crowns of the woods on them: see "the far country" below);
   patch(x, z, key, V) -> [r, g, b] multiplier for the land's vertex colours: big soft patches of dry and green grass, never a repeating pattern;
   archOf(V, key) -> the kind of land. Plain data + canvas; r3d-outdoor.js calls into it in a few lines. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {lin,clamp,sstep,vnoise,fbm,canvas,rngf,pnoise,pfbm,hash2} from "./r3d-util.js";
const THREE=THREE_NS, PI=Math.PI, TAU=PI*2;
const hashS=s=>{ let h=2166136261>>>0; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; };
/* colours in sRGB 0..255 arrays */
const hx=h=>{ const n=parseInt(h.slice(1),16); return [n>>16&255,n>>8&255,n&255]; }, mx=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t], sc=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const css=(c,a)=>"rgba("+(clamp(c[0],0,255)|0)+","+(clamp(c[1],0,255)|0)+","+(clamp(c[2],0,255)|0)+","+(a==null?1:a)+")", sat=(c,k)=>{ const l=c[0]*0.3+c[1]*0.59+c[2]*0.11; return [l+(c[0]-l)*k,l+(c[1]-l)*k,l+(c[2]-l)*k]; };
const fromLin=c=>[Math.pow(clamp(c[0],0,1),1/2.2)*255,Math.pow(clamp(c[1],0,1),1/2.2)*255,Math.pow(clamp(c[2],0,1),1/2.2)*255];

/* ---------------- what is typical of each place ----------------
   arch: the kind of country on the horizon (golden | chaparral | range | desert | fir | hardwood | farm | pineflat | texas | southern)
   x: what is added on the far hills (oak: old oaks in dots; green: irrigated green slopes; camp: rows of parked cars and motorhomes on a hill; mound: heaps of old dredge stones; grove: orchards or groves in rows;
      barn: barns and silos; snow: snow still on the tops; rock: bare rock faces; mist: low cloud in the valleys; stack: a mill or a water tower; lake: water showing between the hills)
   g: how green the grass is in the race month (0 = straw, 1 = lush); k: how tall the far hills stand (multiplies venues.js); sure: 1 = from what I know, 0 = estimated from the state */
const LAND={
 hangtown:{arch:"golden",x:["oak","green","camp","mound"],g:0.18,k:1.5,sure:1},
 pala:{arch:"chaparral",x:["grove","oak","green"],g:0.30,k:1.2,sure:1},
 glenhelen:{arch:"chaparral",x:["rock","snow","stack"],g:0.12,k:1.15,sure:1},
 saddleback:{arch:"chaparral",x:["oak","rock"],g:0.25,k:1.1,sure:1},
 carlsbad:{arch:"golden",x:["oak","grove"],g:0.3,k:0.8,sure:0},
 thunder:{arch:"range",x:["snow","oak","stack"],g:0.35,k:1.2,sure:1},
 miller:{arch:"desert",x:["snow","rock"],g:0.05,k:1.1,sure:1},
 washougal:{arch:"fir",x:["mist","green"],g:0.9,k:1.4,sure:1},
 springcreek:{arch:"hardwood",x:["barn","green","mist"],g:0.75,k:1.6,sure:1},
 highpoint:{arch:"hardwood",x:["barn","green"],g:0.7,k:1.7,sure:1},
 budds:{arch:"farm",x:["barn","green","stack"],g:0.72,k:1,sure:1},
 broome:{arch:"hardwood",x:["barn","green","mist"],g:0.72,k:1.3,sure:1},
 redbud:{arch:"farm",x:["barn","camp"],g:0.75,k:1,sure:1},
 steelcity:{arch:"hardwood",x:["barn","green","stack"],g:0.7,k:1.2,sure:1},
 unadilla:{arch:"hardwood",x:["barn","green","mist"],g:0.75,k:1.7,sure:1},
 southwick:{arch:"pineflat",x:["lake"],g:0.5,k:1,sure:1},
 ironman:{arch:"farm",x:["barn","stack"],g:0.78,k:1,sure:1},
 kenworthy:{arch:"farm",x:["barn"],g:0.7,k:1,sure:0},
 gatorback:{arch:"pineflat",x:["lake"],g:0.6,k:1,sure:0},
 sunshine:{arch:"pineflat",x:["lake"],g:0.55,k:0.8,sure:0},
 freestone:{arch:"texas",x:["barn","lake"],g:0.35,k:1,sure:0},
 muddycreek:{arch:"southern",x:["mist","barn"],g:0.8,k:1.3,sure:0},
 roadatlanta:{arch:"southern",x:["stack"],g:0.7,k:1,sure:1},
 lakewhitney:{arch:"texas",x:["lake"],g:0.3,k:1,sure:0},
 e0:{arch:"pineflat",x:[],g:0.7,k:1,sure:0}, sugartree:{arch:"southern",x:["mist"],g:0.75,k:1.2,sure:0},
 e1:{arch:"texas",x:[],g:0.35,k:1,sure:0}, e2:{arch:"hardwood",x:["mist","barn"],g:0.75,k:1.2,sure:0}, e3:{arch:"farm",x:["barn"],g:0.72,k:1,sure:0}, e4:{arch:"southern",x:[],g:0.7,k:1,sure:0},
 e5:{arch:"golden",x:["oak"],g:0.2,k:1.2,sure:0}, e6:{arch:"pineflat",x:[],g:0.6,k:1,sure:0}, e7:{arch:"desert",x:["rock"],g:0.05,k:1,sure:0}, e8:{arch:"fir",x:["mist"],g:0.9,k:1.2,sure:0},
 e9:{arch:"golden",x:["oak","green"],g:0.25,k:1.2,sure:0}, e10:{arch:"range",x:["snow"],g:0.3,k:1.1,sure:0}, e11:{arch:"chaparral",x:["rock"],g:0.2,k:1.1,sure:0}, ww:{arch:"pineflat",x:["lake"],g:0.65,k:1,sure:0},
 e12:{arch:"southern",x:["barn","mist"],g:0.8,k:1.2,sure:0}, e13:{arch:"range",x:["snow"],g:0.3,k:1.1,sure:0}, e14:{arch:"pineflat",x:[],g:0.6,k:1,sure:0}, e15:{arch:"hardwood",x:["barn"],g:0.7,k:1.1,sure:0},
 e16:{arch:"farm",x:[],g:0.7,k:1,sure:0}, e17:{arch:"golden",x:["oak"],g:0.2,k:1.2,sure:0}
};
/* the grass in the race month: the dry West is green in the winter and spring and straw from June; the East is lush in summer and thin in the cold months (deltas to the place's own g, which is its May-June colour) */
const DM={dry:[0.7,0.7,0.6,0.35,0,-0.12,-0.16,-0.17,-0.15,-0.1,0.2,0.55],wet:[-0.45,-0.45,-0.35,-0.15,0,0.05,0.08,0.06,-0.05,-0.2,-0.4,-0.45]};
let MONTH=6; export function setDay(date){ const m=+(String(date||"").slice(5,7)); MONTH=m>=1&&m<=12?m:6; }
export function landOf(V,key){ let r=LAND[key]; if(!r){ const h=V.h[2]; r={arch:h==="peaks"||h==="sierra"?"range":h==="fir"?"fir":h==="dry"?"golden":h==="ridge"?"hardwood":"farm",x:[],g:V.y?0.2:0.7,k:1,sure:0}; LAND[key]=r; }
  if(r._m!==MONTH){ const dry=r.arch==="golden"||r.arch==="chaparral"||r.arch==="texas"||r.arch==="desert", d=DM[dry?"dry":"wet"][MONTH-1]*(r.arch==="desert"?0.2:r.arch==="texas"?0.6:1); r._g0=r._g0==null?r.g:r._g0; r.g=clamp(r._g0+d,0,1); r._m=MONTH; } return r; }
/* the colours of a country (sRGB): [far hill, near hill, tree dark, tree light, the field's straw, the field's green] */
function palette(V,L){ const g0=hx(V.g[0]), g1=hx(V.g[1]), gr=L.g;
  const straw=mx(hx("#b79a58"),g0,0.25), lush=sat(mx(hx("#4f7a34"),g0,0.4),1.0), grass=mx(straw,lush,gr), dark=mx(hx("#243019"),hx("#3a4a22"),gr);
  return {grass,straw,lush,dark,lite:mx(grass,hx("#e8dca0"),0.25),hill:mx(grass,g1,0.35),rock:hx("#76624c"),fir:hx("#1d2e22"),firL:hx("#2f4a30"),leaf:mx(hx("#3b5a28"),g0,0.3),leafL:mx(hx("#5f8438"),g0,0.2)}; }

/* ---------------- the ring ---------------- */
/* a ridge: a closed curve over 360 degrees from sines of whole turns (it meets itself), 0..1 */
function profile(W,rnd,jag,pw){ const K=jag>5?70:jag>3?54:40, ph=[], am=[]; for(let k=1;k<=K;k++){ ph.push(rnd()*TAU); am.push(Math.pow(k,-pw)*(0.6+0.8*rnd())); }
  const y=new Float32Array(W); let lo=1e9, hi=-1e9; for(let i=0;i<W;i++){ const a=i/W*TAU; let v=0; for(let k=1;k<=K;k++) v+=am[k-1]*Math.sin(k*a+ph[k-1]); y[i]=v; if(v<lo) lo=v; if(v>hi) hi=v; } for(let i=0;i<W;i++) y[i]=(y[i]-lo)/(hi-lo); return y; }
const smooth=(y,n)=>{ const W=y.length, o=new Float32Array(W); for(let i=0;i<W;i++){ let s=0; for(let k=-n;k<=n;k++) s+=y[(i+k+W)%W]; o[i]=s/(2*n+1); } return o; };

/* what each country is made of: layers far to near. h: height of the hills (fraction of the venue's hill height), hz: how much haze lies on it (0 none, 1 gone), tex: how it is covered */
const ARCH={
 golden:[{h:1.0,hz:0.62,tex:"blue",p:1.5,pw:1.7},{h:0.62,hz:0.40,tex:"gold",p:1.3,pw:1.9},{h:0.36,hz:0.22,tex:"gold",p:1.1,pw:2.1}],
 chaparral:[{h:1.0,hz:0.26,tex:"rockdry",p:1.9,pw:1.2},{h:0.7,hz:0.24,tex:"scrub",p:1.5,pw:1.5},{h:0.4,hz:0.14,tex:"scrub",p:1.2,pw:1.9}],
 range:[{h:1.0,hz:0.45,tex:"alpine",p:2.4,pw:1.05},{h:0.55,hz:0.34,tex:"pines",p:1.6,pw:1.4},{h:0.28,hz:0.2,tex:"scrubpine",p:1.2,pw:1.9}],
 desert:[{h:1.0,hz:0.5,tex:"rockdry",p:2.2,pw:1.1},{h:0.55,hz:0.32,tex:"rockdry",p:1.8,pw:1.4},{h:0.2,hz:0.18,tex:"sage",p:1.1,pw:2.0}],
 fir:[{h:1.0,hz:0.55,tex:"fir",p:1.3,pw:1.7},{h:0.7,hz:0.38,tex:"fir",p:1.2,pw:1.9},{h:0.45,hz:0.2,tex:"fir",p:1.1,pw:2.1}],
 hardwood:[{h:1.0,hz:0.50,tex:"leaf",p:1.1,pw:1.8},{h:0.72,hz:0.38,tex:"leaf",p:1.0,pw:2.0},{h:0.45,hz:0.2,tex:"leaf",p:1.0,pw:2.2}],
 farm:[{h:0.8,hz:0.5,tex:"treeline",p:0.9,pw:2.2},{h:0.5,hz:0.32,tex:"fields",p:0.9,pw:2.4},{h:0.3,hz:0.18,tex:"treeline",p:0.9,pw:2.6}],
 pineflat:[{h:0.8,hz:0.45,tex:"pinewall",p:0.8,pw:2.4},{h:0.55,hz:0.3,tex:"pinewall",p:0.8,pw:2.6}],
 texas:[{h:0.9,hz:0.48,tex:"gold",p:0.9,pw:2.2},{h:0.55,hz:0.3,tex:"postoak",p:0.9,pw:2.5}],
 southern:[{h:1.0,hz:0.55,tex:"mixed",p:1.2,pw:1.8},{h:0.7,hz:0.36,tex:"mixed",p:1.1,pw:2.0},{h:0.4,hz:0.2,tex:"pinewall",p:1.0,pw:2.2}]
};

/* ---------------- the far country (review 3, horizon team, number 11: "blurred teal woods", "trees like green balls") ----------------
   Every layer of hills is a ring of its own, all in one mesh and one draw call (far to near, in that order), each painted in a band of one picture, one band above the other.
   The band's alpha is how far a texel lies under its crest (0.5 on it, 0 and 1 at PANO.ramp metres above and below): the shader draws the edge crisp at any zoom, one pixel wide.
   Over it the shader lays a small picture of crowns that repeats round the ring (crownTex: one crown about every 8 m, each +-15 % lighter or darker than the next, lit on top,
   dark between; firs as spires) and lifts them over the crest where the woods are: the top of the woods is uneven, crown by crown, on every ridge, near and far.
   A cover map a quarter of the size says where: R = broad-leaved crowns, G = firs (how strong their light is: less in the haze), B = how many of the trees are firs,
   A = how far the crowns stand up over the crest. The old ellipses with a highlight (the "balls") and the 1-texel light and shade streaks are gone; r3d-world.js keepFar no
   longer smooths the picture (that was the blur). */
const PANO={ramp:16,pad:4};
/* what covers each kind of layer: wood = how much of it is woods (the rest is open land: pasture, grass, scrub), fir = how many of the trees are firs or pines, low = the open
   land lies on the lower slopes (1) or anywhere (0), oak = clumps of oaks on open grass, shrub = chaparral, lift = how far the crowns stand up over the crest (the shader),
   sz = the size of the crowns (1 = broad-leaved trees, about 8 m) */
const TEXK={
 leaf:{wood:0.80,fir:0.06,low:1,lift:0.42,sz:1},
 mixed:{wood:0.86,fir:0.35,low:0.6,lift:0.48,sz:1},
 treeline:{wood:0.55,fir:0.08,low:1.4,lift:0.42,sz:1},
 postoak:{wood:0.50,fir:0,low:0.5,lift:0.34,sz:0.8},
 pinewall:{wood:0.93,fir:0.62,low:0.3,lift:0.55,sz:0.95},
 fir:{wood:0.95,fir:1,low:0.4,lift:0.62,sz:0.9},
 pines:{wood:0.82,fir:0.95,low:0.6,lift:0.55,sz:0.8},
 scrubpine:{wood:0.42,fir:0.7,low:0.5,lift:0.42,sz:0.7},
 alpine:{wood:0.4,fir:1,low:0,lift:0.5,sz:0.7},
 gold:{oak:0.14,lift:0.36,sz:0.9},
 blue:{oak:0.08,lift:0.30,sz:0.9},
 fields:{wood:0.18,fir:0.05,low:1,lift:0.38,sz:0.9},
 scrub:{shrub:0.75,lift:0.22,sz:0.45},
 sage:{shrub:0.5,lift:0.14,sz:0.35},
 rockdry:{shrub:0.32,lift:0.14,sz:0.5}
};
/* noise on a coarse grid (one value every 4 texels, wrapped round the ring): smooth patches at a sixteenth of the cost. P = cells round the ring, cy = texels per cell upward */
function grid(W,H,P,cy,seed,oct){ const gw=(W>>2)+1, gh=(H>>2)+3, g=new Float32Array(gw*gh), z0=(seed%997)*1.37+0.5;
  for(let j=0;j<gh;j++) for(let i=0;i<gw;i++) g[j*gw+i]=pfbm((i%(W>>2))/(W>>2)*P,z0+j*4/cy,P,oct);
  return (x,y)=>{ const fx=x*0.25, fy=y*0.25, i=fx|0, j=fy|0, u=fx-i, v=fy-j, o=j*gw+i, a=g[o], b=g[o+1], c=g[o+gw], d=g[o+gw+1]; return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v; }; }

/* paints the whole ring: W wide, x = the direction round (0 = east, running to the south: the course's own angle); a band per layer, y = metres above the foot (base).
   Returns a canvas (opaque; above each crest the colour carries on) with userData {W, TH, base, mpp, bands:[{y0, H, ymax, top, tex, li}], cov, CW, CH, foot} */
export function paintPano(V,key,opt){ const L=landOf(V,key), P=palette(V,L), lo=!!opt.lo, R=opt.R||2000, W=lo?2048:4096, hor=opt.hor, base=-24, hh=Math.max(0.03,V.h[0]*L.k), mpp=TAU*R/W;
  const rnd=rngf(hashS(key+"|pano")), rp=rngf(hashS(key+"|paint")), side=(V.a[3]||-90)*PI/180, kind=V.h[2], sd=hashS(key)%9973;
  const dirW=kind==="peaks"||kind==="sierra"||V.f==="mount"||V.f==="slope"||V.f==="basin", hazeC=lo?hor:(g=>mx(hor,[g,g,g],0.40).map(v=>v*0.90))(0.3*hor[0]+0.59*hor[1]+0.11*hor[2]), HK=lo?1:0.74, layers=ARCH[L.arch]||ARCH.farm, N=layers.length, RA=PANO.ramp, PD=PANO.pad, oaks=L.x.indexOf("oak")>=0;
  /* 1. the crests (the hills of before), each band as tall as its hills (a multiple of 4 rows). A mountain or a slope has its hills on one side (am: a fifth as high on the other);
     a basin all round, 0.7 as high on its open side (review 3, round 1: from Pala's gate a flat plain met the sky, the hills of the valley's south side were gone) */
  const lay=[]; let y0=PD;
  for(let li=0;li<N;li++){ const ly=layers[li], pr=profile(W,rnd,ly.p*2.2,ly.pw), top=new Float32Array(W), hl=R*hh*ly.h; let tm=0;
    for(let i=0;i<W;i++){ const a=i/W*TAU, cs=Math.cos(a-side), am=V.f==="basin"?0.7+0.3*sstep(-0.7,0.7,cs):dirW?0.2+0.8*sstep(-0.4,0.65,cs):0.7+0.3*cs; let v=Math.max(0,pr[i]); v=kind==="peaks"||ly.tex==="alpine"?Math.pow(v,1.25):Math.pow(v,0.9); top[i]=hl*am*(0.06+0.94*v); }
    const sm=smooth(top,ly.tex==="alpine"||ly.tex==="rockdry"?1:3), K=TEXK[ly.tex]||TEXK.leaf, A=K.wood?14:K.oak?5:4, P1=Math.round(TAU*R/45), P2=Math.round(TAU*R/130), P3=Math.round(TAU*R/360), z1=li*7.3+(sd%97);
    for(let i=0;i<W;i++){ const u=i/W, cl=0.5*pnoise(u*P1,z1,P1)+0.3*pnoise(u*P2,z1+3.1,P2)+0.2*pnoise(u*P3,z1+5.7,P3); top[i]=Math.max(3+li*2,sm[i]+A*(cl-0.5)*2); if(top[i]>tm) tm=top[i]; }   /* (the top rises and falls by groves, 45 to 360 m) */
    const H=(Math.ceil((tm+RA+14-base)/mpp)+3)&~3, nr=N-1-li;   /* (a multiple of 4 rows) */ lay.push({ly,top,hl,li,H,y0,tex:ly.tex,k:ly.hz*[0.5,0.8,1.1,1.1][nr]*HK,kf:[0.5,0.75,1,1][nr],kv:[0.12,0.2,0.26,0.26][nr]*HK}); y0+=H+PD; }   /* (nr: 0 = the nearest layer; the far air of r3d-world.js comes on top of what is painted here) */
  const TH=y0, cv=canvas(W,TH), c=cv.getContext("2d"), img=c.createImageData(W,TH), d=img.data, CW=W>>1, CH=TH>>1, cov=new Uint8ClampedArray(CW*CH*4);   /* (review 3, round 1: the cover map at half the picture's size; at a quarter the edge of a wood was an airbrush 50 m wide) */
  const hf=R*hh*0.30, foot=h=>{ const x=h/hf; return x<=0?0.92:x<0.35?0.92-0.47*x/0.35:x<1?0.45*(1-(x-0.35)/0.65):0; };   /* (the air at the foot: the land's far edge melts into the horizon's colour) */
  const wd=lo?mx(P.leaf,P.dark,0.62):mx(P.leaf,P.dark,0.80).map(v=>v*0.92), wl=lo?mx(P.leaf,P.leafL,0.30):mx(P.leaf,P.dark,0.25),   /* (HK, wd, wl: the phone's tiers: the woods on the hills dark and dull, a third less haze painted over them, and that haze grey, not teal) */
     cd=P.fir, cl=mx(P.firL,P.fir,0.35), ok=mx(P.dark,P.leaf,0.3), shr=mx(P.dark,hx("#646c50"),0.45);
  /* 2. every texel: the land's colour (woods, firs, open land), the light on the faces, the haze; and the cover map */
  for(const b of lay){ const {top,hl,li,H,tex,k}=b, kF=b.kf, kV=b.kv, dV=0.55*hl+20, K=TEXK[tex]||TEXK.leaf, r0=b.y0, nS=Math.max(2,Math.round(40/mpp)), sl=new Float32Array(W);
    for(let i=0;i<W;i++) sl[i]=clamp((top[(i+nS)%W]-top[(i-nS+W)%W])/(2*nS*mpp)*0.9,-0.5,0.5);   /* (the faces, from the slope over 80 m: broad, no streaks) */
    const nG=Math.max(2,Math.round(75/mpp)), rl0=new Float32Array(W), rel=new Float32Array(W); for(let i=0;i<W;i++) rl0[i]=clamp(((top[(i+nG)%W]+top[(i-nG+W)%W])*0.5-top[i])/10,-1,1);
    for(let i=0;i<W;i++){ let q=0; for(let k2=-2;k2<=2;k2++) q+=rl0[(i+k2*(nG>>1)+W)%W]; rel[i]=q/5; }   /* (review 3, round 1: a saddle in the crest has a gully below it, a knoll a spur: the slopes were felt) */
    const n4=grid(W,H,120,420/mpp,sd+li*31+19,2), nF=Math.max(8,Math.round(TAU*R/(130+30*li))), FW=TAU*R/nF, FH=30+8*li, sF=sd+li*977, kl=(K.low||0)*(tex==="fields"?1:[1,0.5,0.3,0.3][N-1-li]);   /* (kl: the farther wooded layers have less open land: their farms lie in valleys behind the nearer ridges) */   /* (n4: streaks down the slopes; the fields: about 150 m by 35 m, the farther layers larger) */
    const n1=grid(W,H,64,60/mpp,sd+li*31,3), n2=grid(W,H,40,90/mpp,sd+li*31+7,3), n3=grid(W,H,150,30/mpp,sd+li*31+13,2);
    let c0, c1; switch(tex){ case"blue": c0=mx(P.hill,hx("#8c93a0"),0.5); c1=mx(c0,P.straw,0.3); break; case"gold": c0=mx(P.grass,P.lite,0.18); c1=mx(P.grass,P.dark,0.25); break; case"rockdry": c0=mx(P.rock,P.straw,0.25); c1=mx(c0,P.dark,0.3); break;
      case"scrub": case"scrubpine": c0=mx(P.straw,P.leaf,0.4); c1=mx(c0,P.dark,0.45); break; case"alpine": c0=mx(hx("#7f8a9a"),P.rock,0.35); c1=mx(c0,P.fir,0.3); break; case"sage": c0=mx(P.straw,hx("#7a8060"),0.5); c1=mx(c0,P.dark,0.2); break;
      default: c0=mx(P.grass,P.lite,0.10); c1=mx(P.grass,P.dark,0.18); }   /* (woods: the colour of the open land between them, pasture in the race month) */
    const th=0.5+((K.wood||0)-0.5)*0.42, oa=(K.oak||0)*(oaks?1.6:1), tho=0.72-oa*0.6, fc=[mx(P.lush,P.grass,0.35),mx(P.straw,P.grass,0.35),mx(P.grass,P.lite,0.35),mx(mx(P.dark,P.straw,0.45),[118,96,72],0.4),mx(P.grass,P.dark,0.2),mx(P.lush,P.dark,0.15)];
    for(let r=0;r<H;r++){ const h=base+(H-r-0.5)*mpp, p0=(r0+r)*W, cr=(r&1)===1;
      for(let i=0;i<W;i++){ const t0=top[i], hc=h<t0+RA?h:t0+RA, f=hc<=0?0:hc>=hl?1:hc/hl, a1=n1(i,r), a2=n2(i,r), a3=n3(i,r), dc=clamp((t0-hc)/(0.75*Math.max(0,t0)+20),0,1), gu=rel[i]*Math.exp(-Math.max(0,t0-hc)/(0.7*hl+30)), sh=1-0.17*gu+0.16*(n4(i,r)-0.5);
        let col=mx(c1,c0,Math.pow(f,0.8)), wB=0, wC=0, fs=0, lift=0;
        if(K.wood){ fs=K.fir>0&&K.fir<1?clamp(K.fir+(a3-0.5)*4.4*K.fir*(1-K.fir),0,1):K.fir;
          /* (review 3, round 1: the crest is wooded, the open land lies low: on the slopes' foot and the valley floors, as the farms of Pennsylvania and Ohio do; a ridge half bald up to its top read as fog) */
          let w=tex==="alpine"?sstep(0.62,0.30,f)*sstep(0.30,0.55,a2+0.15):1-sstep(th-0.008,th+0.008,a2+kl*(0.30*(dc-0.45)+0.12*(0.45-f))-(K.low-kl)*0.25); const tone=clamp(0.30+0.9*(a1-0.5)+0.22*f,0,1);
          if(w<1&&kl&&tex!=="alpine"){ /* the open land as fields: each its own crop (pasture, hay, cut hay, ploughed, meadow), its edges wandering a little; some edges a belt of trees 10 to 16 m wide */
            const fy=(hc+14*(a3-0.5))/FH, cyF=Math.floor(fy), fx=(i*mpp+40*(a1-0.5)+hc*(hash2(cyF+sF,3)-0.5)*1.6)/FW+hash2(cyF+sF,11), cxF=Math.floor(fx), ux=(fx-cxF)*FW, uy=(fy-cyF)*FH, hf0=hash2((cxF%nF+nF)%nF+sF,cyF+7);   /* (the rows of fields offset, their sides slanting with the slope) */
            const fi=Math.min(5,(hf0*6)|0), fcol=mx(fc[fi],P.dark,0.12).map(v=>v*[1.0,1.14,1.22,0.78,0.94,0.86][fi]), bt=hash2((cxF%nF+nF)%nF+sF,cyF+101)<0.5&&uy<12+8*hash2(cxF+3,cyF), bl=hash2((cxF%nF+nF)%nF+sF+5,cyF+59)<0.42&&ux<14+8*hash2(cxF,cyF+9);   /* (each field its own brightness too: after the haze only that is left of its crop) */
            col=mx(mx(col,fcol,0.9),P.straw,clamp((0.55-L.g)*0.5+0.3*(a1-0.5),0,0.35)); if(bt||bl) w=Math.max(w,0.92); }
          else if(tex!=="alpine") col=mx(mx(col,P.lush,0.25*a3),P.straw,clamp((0.55-L.g)*0.8+0.6*(a1-0.5),0,0.6));   /* (pasture: green or straw by the month and the place) */
          col=mx(col,mx(mx(wd,wl,tone),mx(cd,cl,tone*0.8),fs).map(v=>v*sh),w); wB=w*(1-fs); wC=w*fs; lift=w*K.lift; }
        else if(oa){ const q=sstep(tho,tho+0.04,a3+0.12*(0.5-f)); col=mx(mx(col,mx(col,P.lush,0.5),clamp((a2-0.45)*2.2,0,0.6)),ok,q*0.85); wB=q; lift=q*K.lift; }   /* (golden grass: green swales, clumps of oaks) */
        else if(K.shrub){ const s=clamp(K.shrub*(0.6+1.4*(a3-0.5)),0,1); col=mx(col,shr,s*0.55); wB=s; lift=s*K.lift; }   /* (chaparral: dark shrubs on the dry slopes) */
        const fl=1+sl[i]*0.40*(1-k*0.55)*Math.exp(-Math.max(0,t0-hc)/(0.8*hl+20)), kk=Math.min(0.95,k+0.10*(1-f)+kV*sstep(0,dV,t0-hc)), kf=foot(hc/kF), p=(p0+i)*4;
        let R0=col[0]*fl, G0=col[1]*fl, B0=col[2]*fl; R0+=(hazeC[0]-R0)*kk; G0+=(hazeC[1]-G0)*kk; B0+=(hazeC[2]-B0)*kk; R0+=(hor[0]-R0)*kf; G0+=(hor[1]-G0)*kf; B0+=(hor[2]-B0)*kf;
        d[p]=R0; d[p+1]=G0; d[p+2]=B0; d[p+3]=255;
        if(cr&&(i&1)===1){ const v1=(1-kk*0.7)*(1-kf*0.8)*1.25, q=(((r0+r)>>1)*CW+(i>>1))*4; cov[q]=wB*v1*255; cov[q+1]=wC*v1*255; cov[q+2]=fs*255; cov[q+3]=lift*255; } } }
    /* the rows between the bands: the colour of the band's edge (alpha in panoAlpha) */
    for(let r=1;r<=2;r++){ d.copyWithin((r0-r)*W*4,r0*W*4,(r0+1)*W*4); d.copyWithin((r0+H-1+r)*W*4,(r0+H-1)*W*4,(r0+H)*W*4); }
    const cb=r0>>1, ce=(r0+H)>>1; cov.copyWithin((cb-1)*CW*4,cb*CW*4,(cb+1)*CW*4); if(li===N-1) cov.copyWithin(ce*CW*4,(ce-1)*CW*4,ce*CW*4); }
  c.putImageData(img,0,0);
  /* 3. what is drawn with the brush: rock spurs and gullies, snow, field strips, fences; what is special on the two nearest layers */
  for(const b of lay){ const {top,li,H,tex,k,hl}=b, Yp=y=>H-(y-base)/mpp, haze=col=>mx(col,hazeC,k); c.save(); c.translate(0,b.y0); c.beginPath(); c.moveTo(0,H); for(let i=0;i<W;i++) c.lineTo(i,Yp(top[i])); c.lineTo(W,H); c.closePath(); c.clip();
    strokes(c,tex,{W,H,top,Yp,mpp,rnd:rp,P,k,li,hl,lo,dark:haze(P.dark),lite:haze(P.lite),straw:haze(P.straw),grass:haze(P.grass),lush:haze(P.lush)});
    if(li===N-1||li===N-2) extras(c,L.x,{W,H,top,Yp,mpp,rnd:rp,P,k,li,N,hazeC,key,lo,dir:side});
    c.restore(); }
  cv.userData={W,TH,base,mpp,bands:lay.map(b=>({y0:b.y0,H:b.H,ymax:base+b.H*mpp,top:b.top,tex:b.tex,li:b.li})),cov,CW,CH,foot:mx(P.hill,hor,0.5)}; return cv; }

/* the brush on a layer (clipped to it): rock, snow, fields, fences. Lines only: no round dabs (at a zoomed camera a dab of two texels was a ball) */
function strokes(c,tex,o){ const {W,H,top,Yp,rnd}=o, sc0=W/4096;
  const each=(count,fn)=>{ for(let n=0;n<count;n++){ const x=rnd()*W, i=x|0, t0=Yp(top[i]), d=rnd(); fn(x,t0+d*d*(H-t0)*0.9,d,t0); } };
  switch(tex){
  case"blue": case"gold": { each(Math.round(200*sc0),(x,y)=>{ c.strokeStyle=css(o.dark,0.14+0.12*rnd()); c.lineWidth=1; c.beginPath(); const l=(5+rnd()*18)*sc0; c.moveTo(x,y); c.lineTo(x+l,y+(rnd()-0.5)*1.5); c.stroke(); }); break; }   /* (fences and gullies) */
  case"rockdry": case"alpine": { /* spurs and gullies run down from the crest, slanting away from it; the sunlit side of each is lit, the other dark */
    for(let n=0;n<Math.round(3400*sc0*(o.lo?1:1.5));n++){ const x=rnd()*W, i=x|0, t0=Yp(top[i]), sl=top[(i+4)%W]-top[(i-4+W)%W], dep=H-t0; if(dep<4) continue; const y=t0+rnd()*rnd()*dep*0.9, len=(4+rnd()*Math.min(40,dep*0.8)), dx=(sl>0?-1:1)*(0.12+0.5*rnd())*len*(1+vnoise(x*0.02,o.li)), lit=(sl<0)===(o.li%2===0);
      c.strokeStyle=lit?css(o.lite,0.18+0.18*rnd()):css(o.dark,0.24+0.26*rnd()); c.lineWidth=(1.2+rnd()*3.0)*sc0; c.beginPath(); c.moveTo(x,y); c.lineTo(x+dx,y+len); c.stroke(); }
    if(tex==="alpine") for(let x=0;x<W;x++){ const t0=Yp(top[x]), hgt=(H-t0), sn=sstep(0.55,0.7,vnoise(x*0.011+o.li,5.5)+(top[x]/o.hl-0.5)*0.6); if(sn>0&&hgt>8){ c.fillStyle="rgba(236,238,246,"+(0.8*sn*(1-o.k*0.5))+")"; c.fillRect(x,t0-1,1,hgt*0.18*sn*(0.4+vnoise(x*0.09,1.7))+1); } }
    break; }
  case"fields": { /* strips of crops and pasture lying on a gentle land, hedgerows between */
    for(let n=0;n<Math.round(260*sc0);n++){ const x=rnd()*W, i=x|0, t0=Yp(top[i]), y=t0+rnd()*(H-t0)*0.95, w=(14+rnd()*60)*sc0, hh2=1+rnd()*3.2, k=rnd(), col=k<0.3?o.lush:k<0.55?o.straw:k<0.75?mx(o.grass,o.lite,0.4):mx(o.lush,o.dark,0.25); c.fillStyle=css(col,0.5+0.3*rnd()); c.fillRect(x,y,w,hh2); if(rnd()<0.3){ c.fillStyle=css(o.dark,0.5); c.fillRect(x,y+hh2,w,0.8); } }
    break; }
  } }
function blob(c,x,y,w,h,col,lcol){ c.fillStyle=css(col); c.beginPath(); c.ellipse(x,y,w,h,0,0,TAU); c.fill(); if(lcol){ c.fillStyle=css(lcol,0.6); c.beginPath(); c.ellipse(x-w*0.22,y-h*0.3,w*0.6,h*0.55,0,0,TAU); c.fill(); } }

/* the crowns (the shader's small picture, repeated round the ring): DT.w x DT.h metres. R = the light of broad-leaved crowns (0.5 = as painted), G = the same for firs
   (round 1: how far they stand up over the crest is skyTex now). Rows of crowns 3 to 4 m apart overlap as the trees up a far slope do (the nearer row in front); one crown about every 8 m, each +-15 %
   lighter or darker than its neighbour, lit on top, darker below, dark between; firs are spires 3.4 to 5.6 m wide, lit on one side, their branches in tiers */
const DT={w:204.8,h:102.4};
function crownTex(lo,seed){ const W=lo?256:512, H=W>>1, sx=W/DT.w, sy=H/DT.h, R=rngf(seed), n=W*H, Lb=new Float32Array(n).fill(0.62), Gb=new Float32Array(n), Db=new Float32Array(n).fill(-1e9), Lc=new Float32Array(n).fill(0.62), Gc=new Float32Array(n), Dc=new Float32Array(n).fill(-1e9);
  const c1=R()*6.3, c2=R()*6.3, clump=(u,v)=>1+0.07*Math.sin(TAU*(3*u+v)+c1)+0.05*Math.sin(TAU*(5*u-2*v)+c2);   /* (review 3, round 1: lighter and darker clumps of 30 to 70 m: the slope was one even stipple) */
  const pw=Math.round(DT.w*1.7), ph=Math.round(DT.h*1.7), lf=(x,y)=>0.92+0.16*hash2(((Math.floor(x*1.7)%pw)+pw)%pw,((Math.floor(y*1.7)%ph)+ph)%ph);   /* (clusters of leaves, about 0.6 m; they repeat with the picture) */
  const put=(Ls,Gs,Ds,cy,x0,x1,ya,yb,fn)=>{ for(let k=-1;k<=1;k++){ const oy=k*DT.h, py0=Math.max(0,Math.floor((ya+oy)*sy)), py1=Math.min(H-1,Math.ceil((yb+oy)*sy)); if(py0>py1) continue;
      for(let py=py0;py<=py1;py++){ const my=(py+0.5)/sy-oy; for(let px=Math.floor(x0*sx);px<=Math.ceil(x1*sx);px++){ const q=py*W+((px%W)+W)%W; if(cy+oy<=Ds[q]) continue; const r=fn((px+0.5)/sx,my); if(!r) continue; Ls[q]=r[0]; Gs[q]=r[1]; Ds[q]=cy+oy; } } } };
  /* (the rows and the crowns in a row are spaced to close on themselves: the picture repeats with no seam) */
  const nyb=Math.round(DT.h/3.5), nxb=Math.round(DT.w/8);
  for(let k=0;k<nyb;k++){ const y=(k+0.5)*DT.h/nyb+(R()-0.5)*1.0, x0=R()*DT.w;   /* broad-leaved: oaks, maples; one about every 8 m */
    for(let j=0;j<nxb;j++){ const sp=DT.w/nxb, r=sp*0.5*(0.72+R()*0.8), rv=r*(0.58+R()*0.22), lum=(1+(R()*2-1)*0.15)*clump(j/nxb,k/nyb), cx=x0+(j+0.5)*sp+(R()-0.5)*sp*0.3, cy=y+(R()-0.5)*0.9, lob=[[0,0,1]], nl=2+(R()*3|0);
      for(let q=0;q<nl;q++){ const a=(R()-0.5)*2.6, s=0.42+R()*0.26; lob.push([Math.sin(a)*r*(1-s)*0.95,-Math.cos(a)*rv*(1-s)*0.75,s]); }
      put(Lb,Gb,Db,cy,cx-r*1.3,cx+r*1.3,cy-rv*1.35,cy+rv*1.05,(px,py)=>{ let qm=9; for(const l of lob){ const dx=(px-cx-l[0])/(r*l[2]), dy=(py-cy-l[1])/(rv*l[2]), q=dx*dx+dy*dy; if(q<qm) qm=q; }
        if(qm>=1) return null; const dm=Math.sqrt(1-qm), t=clamp((py-(cy-rv*1.2))/(2.2*rv),0,1); return [lum*(1.20-0.42*t)*(0.86+0.14*dm)*lf(px,py),dm]; }); } }
  const nyc=Math.round(DT.h/2.9), nxc=Math.round(DT.w/5.2);
  for(let k=0;k<nyc;k++){ const y=(k+0.5)*DT.h/nyc+(R()-0.5)*0.9, x0=R()*DT.w;   /* firs and pines, about every 5 m */
    for(let j=0;j<nxc;j++){ const sp=DT.w/nxc, hw=sp*0.5*(0.85+R()*0.35), ht=hw*(3.2+R()*1.8), lum=1+(R()*2-1)*0.15, cx=x0+(j+0.5)*sp+(R()-0.5)*sp*0.3, cy=y+(R()-0.5)*0.9, ay=cy-ht, ph=R()*6.3;
      put(Lc,Gc,Dc,cy,cx-hw-0.3,cx+hw+0.3,ay,cy+0.8,(px,py)=>{ const t=(py-ay)/ht; if(t<0||t>1.12) return null; const w=hw*Math.min(1,t)*(0.9+0.1*Math.sin(py*5.0+ph))+0.12, dx=(px-cx)/w; if(dx<=-1||dx>=1) return null;
        const tier=0.88+0.12*Math.cos((py-ay)*4.4+Math.abs(dx)*2.2+ph); return [lum*(dx<0?1.10:0.84)*(1.10-0.28*t)*tier*lf(px,py),(1-Math.abs(dx))*(1-0.25*t)]; }); } }
  let mb=0, mc=0; for(let i=0;i<n;i++){ mb+=Lb[i]; mc+=Lc[i]; } mb=n/mb; mc=n/mc;   /* (on average as painted) */
  const d=new Uint8Array(n*2); for(let i=0;i<n;i++){ d[i*2]=clamp(Lb[i]*mb*0.5,0,1)*255; d[i*2+1]=clamp(Lc[i]*mc*0.5,0,1)*255; }   /* (R: the broad-leaved crowns' light, G: the firs'; the crest's edge has its own profile: skyTex) */
  const t=new THREE.DataTexture(d,W,H,THREE.RGFormat); t.colorSpace=THREE.NoColorSpace; t.wrapS=t.wrapT=THREE.RepeatWrapping; t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.anisotropy=4; t.flipY=false; t.name="pano-crowns"; t.needsUpdate=true; return t; }

/* the skyline of a wood (review 3, round 1): how far above the painted crest the crowns stand, as a function of the way round only, 2 x DT.w metres before it repeats; R broad-leaved:
   crowns 5 to 14 m wide (now and then an old one of 18), each a dome, in clumps that rise and fall over 60 to 140 m, a gap now and then, an emergent crown above the rest;
   G firs: spires 3 to 7 m apart, steep, of many heights. A profile can not leave a crown hanging in the sky or a hole of sky under one, as the old picture's crowns did,
   and it is finer than they were (0.4 m a texel on the TV, 0.2 m above): the crest was a fence of square stamps at a fixed spacing */
function skyTex(lo,seed){ const PW=lo?1024:2048, PP=2*DT.w, R=rngf(seed), pB=new Float32Array(PW), pC=new Float32Array(PW), m=PW/PP, ph1=R()*6.3, ph2=R()*6.3, ph3=R()*6.3;
  const clump=x=>0.5+0.5*(0.55*Math.sin(TAU*3*x/PP+ph1)+0.3*Math.sin(TAU*7*x/PP+ph2)+0.15*Math.sin(TAU*13*x/PP+ph3));
  const lay=(arr,list,shape)=>{ for(const q of list){ const x0=Math.floor((q.c-q.r*1.6)*m), x1=Math.ceil((q.c+q.r*1.6)*m); for(let px=x0;px<=x1;px++){ const x=(px+0.5)/m, v=shape(q,x); if(v<=0) continue; const k=((px%PW)+PW)%PW; if(v>arr[k]) arr[k]=v; } } };
  const fit=list=>{ const end=list.length?list[list.length-1].e:PP, f=PP/end; for(const q of list){ q.c*=f; q.r*=f; } return list; };   /* (stretched to close on itself) */
  { const L=[]; let x=0; while(x<PP*0.995){ if(R()<0.07){ x+=3+R()*6; continue; } const big=R()<0.06, w=big?14+R()*4:5+9*Math.pow(R(),1.3), c=x+w*0.5, em=R()<0.07?0.22:0, h=Math.min(1,0.5+0.34*clump(c)+0.14*(R()-0.5)+em);
      L.push({c,r:w*0.5,h,e:x+w*0.78}); x+=w*0.78; }
    lay(pB,fit(L),(q,xx)=>{ const t=(xx-q.c)/q.r; return t*t<1?q.h-0.36*(1-Math.sqrt(1-t*t)):0; }); }
  { const L=[]; let x=0; while(x<PP*0.995){ const s=3+4*Math.pow(R(),1.2), c=x+s*0.5, hw=1.5+s*0.32+R()*0.6, em=R()<0.08?0.2:0, h=Math.min(1,0.48+0.36*clump(c+40)+0.18*(R()-0.5)+em);
      L.push({c,r:hw,h,e:x+s}); x+=s; }
    lay(pC,fit(L),(q,xx)=>{ const t=Math.abs(xx-q.c)/q.r; return t<1.6?q.h-0.62*Math.pow(t,0.85):0; }); }
  const d=new Uint8Array(PW*2); for(let i=0;i<PW;i++){ d[i*2]=clamp(pB[i],0,1)*255; d[i*2+1]=clamp(pC[i],0,1)*255; }
  const t=new THREE.DataTexture(d,PW,1,THREE.RGFormat); t.colorSpace=THREE.NoColorSpace; t.wrapS=THREE.RepeatWrapping; t.wrapT=THREE.ClampToEdgeWrapping; t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.flipY=false; t.name="pano-sky"; t.needsUpdate=true; return t; }

/* ---------------- what is special: drawn on the two nearest layers ---------------- */
function extras(c,list,o){ const {W,H,top,Yp,rnd,P,k,hazeC}=o, sc0=W/4096, hz=col=>mx(col,hazeC,k), at=(frac)=>{ const x=((frac%1)+1)%1*W; return [x,Yp(top[x|0])]; };
  for(const e of list){ const r2=rnd;
   if(e==="oak"){ /* (review 3: the old oaks are clumps of crowns now, in the cover map: paintPano) */ }
   else if(e==="green"){ for(let n=0;n<Math.round(26*sc0);n++){ const x=rnd()*W, i=x|0, t0=Yp(top[i]), y=t0+(0.15+0.6*rnd())*(H-t0), w=(20+rnd()*70)*sc0, h=2+rnd()*5; const gr=c.createLinearGradient(x,y,x+w,y); gr.addColorStop(0,css(hz(P.lush),0)); gr.addColorStop(0.2,css(hz(P.lush),0.6)); gr.addColorStop(0.8,css(hz(mx(P.lush,P.lite,0.2)),0.6)); gr.addColorStop(1,css(hz(P.lush),0)); c.fillStyle=gr; c.fillRect(x,y,w,h); } }
   else if(e==="camp"){ for(let n=0;n<3;n++){ const x0=rnd()*W, i0=x0|0, y0=Yp(top[i0])+(H-Yp(top[i0]))*(0.25+0.35*rnd()), len=Math.round((40+rnd()*60)*sc0); for(let m=0;m<len;m+=2.2*sc0){ const x=x0+m, j=(x|0)%W, yy=y0+ (rnd()-0.5)*3+ (n*5)%3*2; const col=rnd()<0.55?[236,236,232]:rnd()<0.5?[190,60,50]:[60,80,120]; c.fillStyle=css(hz(col),0.9); const w=(1.4+rnd()*1.6)*sc0; c.fillRect(x,yy,w,Math.max(1,w*0.7)); } } }
   else if(e==="mound"){ for(let n=0;n<5;n++){ const x=rnd()*W, i=x|0, y=Yp(top[i])+(H-Yp(top[i]))*(0.3+0.3*rnd()), w=(8+rnd()*18)*sc0; c.fillStyle=css(hz([128,120,108])); c.beginPath(); c.ellipse(x,y,w,w*0.24,0,PI,TAU); c.fill(); c.fillStyle=css(hz([170,160,142]),0.6); c.beginPath(); c.ellipse(x-w*0.25,y,w*0.5,w*0.14,0,PI,TAU); c.fill(); } }
   else if(e==="grove"){ for(let n=0;n<6;n++){ const x0=rnd()*W, i=x0|0, y0=Yp(top[i])+(H-Yp(top[i]))*(0.3+0.4*rnd()), rows=2+(rnd()*3|0), len=(14+rnd()*30)*sc0; for(let q=0;q<rows;q++) for(let m=0;m<len;m+=1.6*sc0) blob(c,x0+m,y0+q*1.8,1.1*sc0,0.9*sc0,hz(mx(P.lush,P.dark,0.45)),null); } }
   else if(e==="barn"){ for(let n=0;n<Math.round(16*sc0);n++){ const x=rnd()*W, i=x|0, y=Yp(top[i])+(H-Yp(top[i]))*(0.35+0.5*rnd()), w=(2+rnd()*2)*sc0, red=rnd()<0.55; c.fillStyle=css(hz(red?[150,48,40]:[222,220,212])); c.fillRect(x,y-w*0.8,w,w*0.8); c.fillStyle=css(hz([90,90,96])); c.beginPath(); c.moveTo(x-0.5,y-w*0.8); c.lineTo(x+w*0.5,y-w*1.3); c.lineTo(x+w+0.5,y-w*0.8); c.fill(); if(rnd()<0.5){ c.fillStyle=css(hz([196,200,206])); c.fillRect(x+w+1,y-w*2.2,w*0.5,w*2.2); } } }
   else if(e==="snow"){ /* only on the tallest layer: sits on its crest (painted by alpine); here a few patches on bare tops */ }
   else if(e==="rock"){ for(let n=0;n<Math.round(60*sc0);n++){ const x=rnd()*W, i=x|0, t0=Yp(top[i]), l=(H-t0)*(0.2+0.5*rnd()); c.fillStyle=css(hz(mx(P.rock,[210,190,160],0.25)),0.22); c.fillRect(x,t0+3,(2+rnd()*5)*sc0,l); } }
   else if(e==="mist"){ for(let n=0;n<Math.round(22*sc0);n++){ const x=rnd()*W, i=x|0, y=Yp(top[i])+(H-Yp(top[i]))*(0.55+0.4*rnd()), w=(40+rnd()*160)*sc0, g=c.createLinearGradient(0,y-5,0,y+5); g.addColorStop(0,css(hazeC,0)); g.addColorStop(0.5,css(hazeC,0.45)); g.addColorStop(1,css(hazeC,0)); c.fillStyle=g; c.fillRect(x,y-5,w,10); } }
   else if(e==="stack"){ const x=rnd()*W, i=x|0, y=Yp(top[i])+(H-Yp(top[i]))*0.6; c.fillStyle=css(hz([196,196,198])); c.fillRect(x,y-9*sc0,1.6*sc0,9*sc0); c.fillRect(x-2.2*sc0,y-12*sc0,6*sc0,3.2*sc0); }
   else if(e==="lake"){ for(let n=0;n<3;n++){ const x=rnd()*W, i=x|0, y=Yp(top[i])+(H-Yp(top[i]))*(0.55+0.3*rnd()), w=(16+rnd()*40)*sc0; c.fillStyle=css(mx(hz([110,140,166]),hazeC,0.3),0.7); c.fillRect(x,y,w,1.8); } }
  } }

/* ---------------- the mesh: a ring of 96 quads for every layer, far to near, one draw call ---------------- */
/* the colour data of the picture with the crest's distance in alpha (0.5 on the crest, PANO.ramp metres to 0 above it and 1 below); the rows between the bands are clear above and opaque below */
export function panoAlpha(cv){ const U=cv.userData, W=U.W, d=new Uint8Array(cv.getContext("2d").getImageData(0,0,W,U.TH).data.buffer), RA=PANO.ramp, k=255/(2*RA);
  for(const b of U.bands){ const top=b.top;
    for(let r=-PANO.pad;r<b.H+PANO.pad;r++){ const y=b.y0+r; if(y<0||y>=U.TH) continue; const h=U.base+(b.H-r-0.5)*U.mpp, o=y*W*4;
      if(r<0){ if(r>=-2) for(let i=0;i<W;i++) d[o+i*4+3]=0; continue; } if(r>=b.H){ if(r<b.H+2) for(let i=0;i<W;i++) d[o+i*4+3]=255; continue; }
      for(let i=0;i<W;i++){ const a=127.5+(top[i]-h)*k; d[o+i*4+3]=a<0?0:a>255?255:a; } } }
  return d; }
/* the shader (after the picture is read): the crowns' light on the woods, and the crest moved up over every crown and down in the gaps, then cut one pixel wide */
const PANO_FS="{ vec4 mxD=texture2D(uDet,vDUv.xy), mxC=texture2D(uCov,vMapUv), mxS=texture2D(uSky,vec2(vDUv.x*0.5,0.5));\n"+
 "  diffuseColor.rgb*=max(0.0,1.0+(mxD.r*2.0-1.0)*mxC.r+(mxD.g*2.0-1.0)*mxC.g);\n"+
 "  float mxE=diffuseColor.a+(mix(mxS.r,mxS.g,mxC.b)-0.45)*mxC.a*0.6;\n"+
 "  diffuseColor.a=clamp((mxE-0.5)/max(fwidth(mxE),1e-4)+0.5,0.0,1.0); }\nvec3 mxPre=diffuseColor.rgb;\n";
/* after the far air (r3d-world.js keepFar: the hue of the sky's foot, 45 to 67 %, at the land's own brightness): the nearer ridges keep some of their own green (vDUv.z: 0.62 the nearest,
   0.42 the next, 0.1 and 0 the far ones; round 1: the fields of the middle layer were grey blocks like banks of mist), so the haze grows with the distance instead of one teal wall (review 3) */
const PANO_KEEP="{ float mxLa=dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722)), mxLp=max(dot(mxPre,vec3(0.2126,0.7152,0.0722)),1e-4); diffuseColor.rgb=mix(diffuseColor.rgb,mxPre*(mxLa/mxLp),vDUv.z); }\n#include <color_fragment>";
function panoLook(sh,m){ sh.uniforms.uDet={value:m.mxDet}; sh.uniforms.uCov={value:m.mxCov}; sh.uniforms.uSky={value:m.mxSky};
  sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nattribute vec3 dUv;\nvarying vec3 vDUv;").replace("#include <uv_vertex>","#include <uv_vertex>\nvDUv=dUv;");
  sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform sampler2D uDet; uniform sampler2D uCov; uniform sampler2D uSky; varying vec3 vDUv;").replace("#include <map_fragment>","#include <map_fragment>\n"+PANO_FS).replace("#include <color_fragment>",PANO_KEEP); }
export function panoMesh(G,V,key,hor,opt){ const R=2000, cv=paintPano(V,key,Object.assign({R,hor:fromLin(hor)},opt)), U=cv.userData, W=U.W, TH=U.TH, N=96, P=[], T=[], D=[], I=[], nb=U.bands.length;
  /* the picture's x runs with the angle a = 0..2PI round the course (east, then south): the mesh's vertices follow it. dUv: the crowns, in metres (smaller on the farther layers) */
  U.bands.forEach((b,j)=>{ const o=P.length/3, s=[1,1.7,2.6,3.4][nb-1-j], sz=(TEXK[b.tex]||TEXK.leaf).sz||1, nu=Math.max(1,Math.round(TAU*R/DT.w*s/sz)), sv=(b.ymax-U.base)/DT.h*s/sz, of=(j*0.383)%1, kp=[0.62,0.42,0.1,0][nb-1-j];
    for(let i=0;i<=N;i++){ const a=i/N*TAU, x=G.cx+Math.cos(a)*R, z=G.cz+Math.sin(a)*R; P.push(x,U.base,z,x,b.ymax,z); T.push(i/N,(b.y0+b.H)/TH,i/N,b.y0/TH); D.push(i/N*nu+of,0,kp,i/N*nu+of,-sv,kp); if(i<N){ const q=o+i*2; I.push(q,q+2,q+1,q+1,q+2,q+3); } } });
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(T,2)); g.setAttribute("dUv",new THREE.Float32BufferAttribute(D,3)); g.setIndex(I);
  /* (r3d-out-meadow: the painting goes to the GPU as data, not as a canvas: the quality code shrinks every canvas to the tier's size. 2048 wide on the TV, 4096 elsewhere) */
  const d=panoAlpha(cv), t=new THREE.DataTexture(d,W,TH,THREE.RGBAFormat); t.colorSpace=THREE.SRGBColorSpace; t.wrapS=THREE.RepeatWrapping; t.wrapT=THREE.ClampToEdgeWrapping; t.flipY=false; t.generateMipmaps=false; t.minFilter=THREE.LinearFilter; t.magFilter=THREE.LinearFilter; t.name="pano"; t.premultiplyAlpha=false; t.userData.mxOwn=1; t.needsUpdate=true;
  const ct=new THREE.DataTexture(new Uint8Array(U.cov.buffer),U.CW,U.CH,THREE.RGBAFormat); ct.colorSpace=THREE.NoColorSpace; ct.wrapS=THREE.RepeatWrapping; ct.wrapT=THREE.ClampToEdgeWrapping; ct.flipY=false; ct.generateMipmaps=false; ct.minFilter=THREE.LinearFilter; ct.magFilter=THREE.LinearFilter; ct.name="pano-cover"; ct.needsUpdate=true;
  /* (no mipmaps for these two: 2048 texels round the whole ring (4096 above) are always drawn larger than they are, three screen pixels or more to a texel even at the widest lens; a third less memory. The crowns repeat and do shrink: they keep theirs) */
  cv.width=cv.height=1;
  const mat=new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false}); mat.mxDet=crownTex(!!opt.lo,hashS(key+"|crowns")); mat.mxCov=ct; mat.mxSky=skyTex(!!opt.lo,hashS(key+"|sky"));   /* (as the material's own: r3d-mem.js disposeTree gives them back with it) */
  mat.onBeforeCompile=sh=>panoLook(sh,mat); mat.customProgramCacheKey=()=>"mx-pano4";
  const m=new THREE.Mesh(g,mat); m.name="ridges"; m.frustumCulled=false; m.renderOrder=-4; m.userData.foot=[0,1,2].map(i=>Math.pow(U.foot[i]/255,2.2)); m.userData.mxFar=sh=>panoLook(sh,mat); return m; }   /* (r3d-world.js keepFar puts the far air on it and calls mxFar for the rest) */

/* ---------------- the patchwork of the fields: big soft patches, never a pattern ----------------
   returns the vertex colour multiplier (r, g, b around 1) at (x, z); far = how far out (0 near the track .. 1 beyond 100 m) */
export function patch(x,z,key,V,far){ const L=landOf(V,key), g=L.g, s=hashS(key)%97*3.7;
  const a=fbm(x/310+s,z/310+3,4), b=fbm(x/115+s*0.5,z/115+11,4), c=fbm(x/46+7,z/46+s,3), t=vnoise(x/21+s,z/21+5);
  /* dry <-> green: large soft drifts (irrigated lots, north slopes and low ground stay green; ridges and south slopes go to straw) */
  const dry=clamp((0.55-g)*1.2+(a-0.5)*3.4+(b-0.5)*1.7,-0.7,0.7), kd=sstep(-0.3,0.65,dry), kg=sstep(0.3,-0.65,dry);
  const tan=[1.13,1.02,0.84], grn=[0.90,1.06,0.90], dk=[0.80,0.78,0.74];
  let r=1,gg=1,bb=1; const w=far;
  r+= (tan[0]-1)*kd*w+(grn[0]-1)*kg*w; gg+= (tan[1]-1)*kd*w+(grn[1]-1)*kg*w; bb+= (tan[2]-1)*kd*w+(grn[2]-1)*kg*w;
  const m=(0.88+0.24*c)*(0.95+0.10*t); const dd=sstep(0.62,0.80,vnoise(x/64+s*2,z/64))*0.22*w;   /* (darker lots: shade of a wood, wet low ground) */
  return [r*m*(1-dd*(1-dk[0])),gg*m*(1-dd*(1-dk[1])),bb*m*(1-dd*(1-dk[2]))]; }

/* ---------------- the far shape of the land: hills the cameras see across the plain (only beyond ~90 m of the dirt: what stands near the lap is untouched) ----------------
   extra height in metres at (x, z), d = distance to the nearest dirt, cs = cosine of the angle to the side where the hills stand */
const RELIEF={golden:46,chaparral:30,range:22,desert:14,fir:70,hardwood:52,farm:9,pineflat:3,texas:14,southern:40};
export function relief(x,z,d,key,V,cs){ if(d<90) return 0; const L=landOf(V,key), A=(RELIEF[L.arch]||8)*(0.6+0.4*(L.k||1)), s=hashS(key)%97*3.1;
  const e=sstep(90,430,d), dir=0.42+0.58*sstep(-0.35,0.55,cs);
  const a=fbm(x/540+s,z/540+4,3), b=fbm(x/230+s*0.7,z/230+9,3), r=1-Math.abs(2*fbm(x/330+3,z/330+s,3)-1);
  const h=(a-0.45)*1.6+(b-0.45)*0.55+(L.arch==="fir"||L.arch==="hardwood"?r*0.35:0);
  return A*e*dir*Math.max(-0.25,h)-A*0.04*e; }

/* ---------------- groves and tree lines: trees stand together, in the hollows, along the draws and fences, not one by one ----------------
   o = {add(kind,x,z,h,far), free(x,z), G, L, V, wet, rnd, key, lo, hi, SI, mask}; a generator (short steps) */
const GROVE={golden:[0.0016,[0.35,7,16]],chaparral:[0.0008,[0.3,5,13]],range:[0.0010,[0.3,6,16]],desert:[0.0002,[0.2,3,8]],fir:[0.0013,[0.5,10,26]],hardwood:[0.0018,[0.5,8,22]],farm:[0.0016,[0.4,6,20]],pineflat:[0.0014,[0.6,8,24]],texas:[0.0011,[0.3,5,12]],southern:[0.0016,[0.5,8,22]]};
/* tufts of grass and weeds, 2.5 to 22 m from the dirt: straw where the land is dry, green where it is not (r3d-out-meadow, GRASS: drawn no more as tree cards, see below) */
function* tufts(o){ const {add,free,G,L,V,wet,rnd,key,lo,hi}=o, la=landOf(V,key), n=Math.round((hi?5600:lo?1700:2600)*(1-0.55*clamp(V.w,0,1))), x0=G.x0-30, x1=G.x1+30, z0=G.z0-30, z1=G.z1+30, s=hashS(key)%97*3.7; let k=0, tries=0;
  while(k<n&&tries<n*60){ tries++; const x=x0+rnd()*(x1-x0), z=z0+rnd()*(z1-z0), d=L.df(x,z); if(d<2.6||d>22||wet(x,z)>0.15||!free(x,z)) continue; const f=1-sstep(2.6,22,d);
    if(rnd()>0.25+0.75*f) continue; const dry=clamp((0.55-la.g)*1.2+(fbm(x/310+s,z/310+3,4)-0.5)*3.4,-0.7,0.7), straw=rnd()<sstep(-0.15,0.5,dry)*0.9+0.08;
    add(straw?"tuft-straw":"tuft-green",x,z,0.11+0.14*rnd()*rnd()+0.05*rnd()+0.07*f*rnd(),false,true);   /* (r3d-out-meadow, GRASS: a ghost: it takes its random numbers, so every tree, bush and person after it stands where it stood, but no card: the grass by the lens of r3d-out-meadow.js is the real blades now, and these triangles pay for it) */ if(++k%160===0) yield "trees:tufts"; } }
export function* groves(o){ const {add,free,G,L,V,wet,rnd,key,lo}=o, la=landOf(V,key), gv=GROVE[la.arch]||GROVE.farm, sp=V.t; yield* tufts(o); if(!sp.length||V.w>0.8) return;
  const tot=sp.reduce((s,t)=>s+t[1],0)||1, pick=()=>{ let u=rnd()*tot; for(const t of sp){ if(u<t[1]) return t; u-=t[1]; } return sp[0]; };
  const x0=G.x0-340, x1=G.x1+340, z0=G.z0-340, z1=G.z1+340, area=(x1-x0)*(z1-z0), want=Math.min(lo?150:240,Math.round(area*gv[0]*(lo?0.7:1))), s=hashS(key)%97*2.3; let n=0, tries=0, yy=0;
  while(n<want&&tries<want*40){ tries++; const x=x0+rnd()*(x1-x0), z=z0+rnd()*(z1-z0), d=L.df(x,z); if(d<34||d>330||wet(x,z)>0.15||!free(x,z)) continue;
    const cl=fbm(x/160+s,z/160+7,3); if(cl<0.40+0.08*rnd()) continue;   /* (the clumps lie where the land likes trees: the same slow noise as the patches) */
    const m=3+((rnd()*(gv[1][1]-3+1))|0), R=6+rnd()*gv[1][2], line=rnd()<0.3, ang=rnd()*PI, sp0=pick();
    for(let i=0;i<m;i++){ const u=(i+0.5)/m; let px,pz; if(line){ px=x+Math.cos(ang)*(u-0.5)*R*2.4+(rnd()-0.5)*4; pz=z+Math.sin(ang)*(u-0.5)*R*2.4+(rnd()-0.5)*4; } else { const r=R*Math.sqrt(rnd()), a=rnd()*TAU; px=x+Math.cos(a)*r; pz=z+Math.sin(a)*r*0.8; }
      const dd=L.df(px,pz); if(dd<30||wet(px,pz)>0.15||!free(px,pz)) continue; const t=rnd()<0.8?sp0:pick(); add(t[0],px,pz,t[3]*(0.55+0.6*rnd())*(i===0?1.15:1),dd>110); }
    n++; if(++yy%12===0) yield "trees:groves"; } }

/* ---------------- what stands in the middle distance: barns and silos, parked rows on the hill behind, heaps of old dredge stones, round bales ----------------
   Soup pieces (r3d-outdoor.js draws them with the fences and vans); o = {S,G,L,V,E,SI,wet,mask,lane,C,rnd,key,yr,lo,car,house,dome}; costs a few thousand triangles, no extra draw call */
export function things(o){ const {S,G,L,V,wet,mask,lane,C,rnd,key,yr,lo,car,house,dome}=o, la=landOf(V,key), X=la.x.slice(); if(!X.length&&la.arch!=="pineflat"&&la.arch!=="desert") return; if((la.arch==="farm"||la.arch==="hardwood"||la.arch==="texas")&&X.indexOf("bale")<0) X.push("bale");
  const flat=(x,z,r)=>{ let a=1e9,b=-1e9; for(let k=0;k<8;k++){ const y=L.hf(x+Math.cos(k*PI/4)*r,z+Math.sin(k*PI/4)*r); a=Math.min(a,y); b=Math.max(b,y); } return b-a; };
  const used=(S.sp=S.sp||[]); const free=(x,z,r)=>{ if(L.inn(x,z)||wet(x,z)>0.1||mask(x,z)>0.3||(lane&&lane.near(x,z)<60)||(C.exit&&(C.exit.near(x,z)<10||C.exit.yard(x,z)))) return false; for(const u of used) if(Math.hypot(u[0]-x,u[1]-z)<r+u[2]) return false; return true; };
  const find=(d0,d1,r,maxFlat,tries)=>{ for(let t=0;t<(tries||160);t++){ const a=rnd()*TAU, d=d0+rnd()*(d1-d0), x=G.cx+Math.cos(a)*(G.x1-G.x0)*0.5*(0.6+d/300)+Math.cos(a)*d*0.5, z=G.cz+Math.sin(a)*(G.z1-G.z0)*0.5*(0.6+d/300)+Math.sin(a)*d*0.5, dd=L.df(x,z); if(dd<d0||dd>d1||!free(x,z,r)) continue; if(flat(x,z,r)>maxFlat) continue; used.push([x,z,r]); return [x,z]; } return null; };
  const y0=(x,z)=>L.hf(x,z)-0.05, th0=()=>rnd()*PI, was=S.far; S.far=true;
  for(const e of X){
    if(e==="barn"){ const n=lo?2:3; for(let i=0;i<n;i++){ const p=find(110,360,16,3.2); if(!p) continue; const th=th0(), c=Math.cos(th), s=Math.sin(th), red=rnd()<0.6; house(S,L,[p[0],p[1],16+rnd()*6,9+rnd()*3,th*180/PI,6.5,red?"#7a2a24":"#8a8a8e","barn"]);
        const sx=p[0]-s*17, sz=p[1]+c*17; S.piece(sx,sz,L.hf(sx,sz)+12,2.4); { const sh=11+rnd()*2; if(o.silo) o.silo(S,sx,y0(sx,sz),sz,2.3,sh); else S.post(sx,y0(sx,sz),sz,sh,2.0,lin("#6e7478")); } const hx=p[0]+s*20,hz=p[1]-c*20; house(S,L,[hx,hz,10,8,th*180/PI+90,3.4,"#5a4a42","house"]); } }
    else if(e==="camp"){ const n=lo?2:3; for(let i=0;i<n;i++){ const p=find(80,300,30,6.5,240); if(!p) continue; const th=th0(), c=Math.cos(th), s=Math.sin(th), rows=2+(rnd()*2|0), len=10+(rnd()*(lo?10:16)|0);
        for(let r=0;r<rows;r++) for(let k=0;k<len;k++){ if(rnd()<0.16) continue; const a=(k-len/2)*3.5, b=r*8.2, x=p[0]+c*a-s*b, z=p[1]+s*a+c*b; if(L.inn(x,z)||wet(x,z)>0.1||L.df(x,z)<60) continue; const q=rnd(); car(S,x,y0(x,z),z,th+PI/2+(rnd()-0.5)*0.12,q<0.42?"home":q<0.62?"van":q<0.82?"pickup":"car",rnd,yr); } } }
    else if(e==="mound"){ const n=lo?2:3; for(let i=0;i<n;i++){ const p=find(100,340,22,4.5); if(!p) continue; const m=3+(rnd()*3|0), a0=th0(); for(let k=0;k<m;k++){ const r=9+rnd()*14, x=p[0]+Math.cos(a0)*(k-m/2)*20+(rnd()-0.5)*9, z=p[1]+Math.sin(a0)*(k-m/2)*20+(rnd()-0.5)*9; if(wet(x,z)>0.1||L.inn(x,z)||L.df(x,z)<60) continue; S.piece(x,z,L.hf(x,z)+r*0.5,r); dome(S,x,L.hf(x,z)-0.4,z,r,r*(0.32+0.2*rnd()),(c=>o.cap?o.cap(c,1):c)(mx3(lin("#8a8274"),lin("#a49a86"),rnd()))); } } }
    else if(e==="bale"){ const n=lo?14:26; const p=find(60,260,30,3.5,200); if(p){ const th=th0(), c=Math.cos(th), s=Math.sin(th), rows=3+(rnd()*3|0); for(let r=0;r<rows;r++) for(let k=0;k<n/rows;k++){ const a=(k-n/rows/2)*9+(rnd()-0.5)*2, b=r*18+(rnd()-0.5)*2, x=p[0]+c*a-s*b, z=p[1]+s*a+c*b; if(wet(x,z)>0.1||L.inn(x,z)||L.df(x,z)<40||mask(x,z)>0.3) continue; S.piece(x,z,L.hf(x,z)+1.4,1.4,true); { const q=th+rnd()*0.4, v=rnd(); if(o.roll) o.roll(S,x,y0(x,z),z,q); else S.box(x,y0(x,z),z,q,1.5,1.35,1.5,mx3(lin("#5c5130"),lin("#6a5f3a"),v),null,null,0.12); } } } }
  }
  S.far=was; }
const mx3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
