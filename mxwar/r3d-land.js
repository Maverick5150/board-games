/* MOTOCROSS WAR 3D - THE LAND AROUND AN OUTDOOR TRACK (the far country as one painted ring, the soft patchwork of the fields, what stands in the middle distance).
   A fan should know the place at first sight: Hangtown lies in golden hills with old oaks and green slopes, Washougal in dark firs, Thunder Valley under the Front Range, Glen Helen under bare brown mountains,
   Southwick on sand between pines, RedBud in Michigan farm woods. venues.js has the numbers of every place (the kind of land, the trees, the dirt, the grass, the horizon); LAND below says what is
   special there (the table in the notes: hills or flat, woods, the grass in the race month, buildings, water, camps, famous hills). Everything is drawn by our own code from a seed that is the place's name:
   nothing is copied from a map or a photograph, nothing allocated per frame.
   paintPano(V, key, opt) -> a canvas (the ring of far hills, 360 degrees, sRGB, alpha above the ridge); panoMesh(...) -> the one mesh that carries it (replaces the stepped grey bands of ridges());
   patch(x, z, key, V) -> [r, g, b] multiplier for the land's vertex colours: big soft patches of dry and green grass, never a repeating pattern;
   archOf(V, key) -> the kind of land. Plain data + canvas; r3d-outdoor.js calls into it in a few lines. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {lin,clamp,sstep,vnoise,fbm,canvas,rngf} from "./r3d-util.js";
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

/* paints the whole ring: W x H, x = the direction round (0 = east, running to the south: the course's own angle), y = metres above the foot (base) */
export function paintPano(V,key,opt){ const L=landOf(V,key), P=palette(V,L), lo=!!opt.lo, hi=!!opt.hi, R=opt.R||2000, W=lo?2048:4096, hor=opt.hor, base=-24, hh=Math.max(0.03,V.h[0]*L.k);
  const rnd=rngf(hashS(key+"|pano")), ymax=R*(hh*1.25+0.004), mpp=TAU*R/W, H=Math.max(48,Math.ceil((ymax-base)/mpp)), cv=canvas(W,H), c=cv.getContext("2d"), side=(V.a[3]||-90)*PI/180, kind=V.h[2];
  const dirW=kind==="peaks"||kind==="sierra"||V.f==="mount"||V.f==="slope"||V.f==="basin"; c.clearRect(0,0,W,H);
  const Yp=y=>H-(y-base)/mpp;   /* canvas row of a height */
  const layers=ARCH[L.arch]||ARCH.farm, N=layers.length, hazeC=hor, haze=(col,k)=>mx(col,hazeC,k);
  for(let li=0;li<N;li++){ const ly=layers[li], pr=profile(W,rnd,ly.p*2.2,ly.pw), top=new Float32Array(W), fr=li/(N-1||1); const hl=R*hh*ly.h*(li===0?1:1);
    for(let i=0;i<W;i++){ const a=i/W*TAU, cs=Math.cos(a-side), am=dirW?0.2+0.8*sstep(-0.4,0.65,cs):0.7+0.3*cs; let v=Math.max(0,pr[i]); v=kind==="peaks"||ly.tex==="alpine"?Math.pow(v,1.25):Math.pow(v,0.9); top[i]=hl*am*(0.06+0.94*v)*(0.45+0.55*(li===0?1:1)); }
    const sm=smooth(top,ly.tex==="alpine"||ly.tex==="rockdry"?1:3); for(let i=0;i<W;i++) top[i]=Math.max(3+li*2,sm[i]);
    let c0, c1;   /* crest and foot colours of this layer, before the air */
    switch(ly.tex){ case"blue": c0=mx(P.hill,hx("#8c93a0"),0.5); c1=mx(c0,P.straw,0.3); break; case"gold": c0=mx(P.grass,P.lite,0.18); c1=mx(P.grass,P.dark,0.25); break; case"rockdry": c0=mx(P.rock,P.straw,0.25); c1=mx(c0,P.dark,0.3); break; case"scrub": case"scrubpine": c0=mx(P.straw,P.leaf,0.4); c1=mx(c0,P.dark,0.45); break; case"alpine": c0=mx(hx("#7f8a9a"),P.rock,0.35); c1=mx(c0,P.fir,0.3); break; case"pines": c0=mx(P.fir,P.firL,0.5); c1=P.fir; break; case"fir": c0=P.firL; c1=P.fir; break; case"leaf": c0=P.leafL; c1=mx(P.leaf,P.dark,0.4); break; case"sage": c0=mx(P.straw,hx("#7a8060"),0.5); c1=mx(c0,P.dark,0.2); break; default: c0=mx(P.leaf,P.grass,0.3); c1=mx(P.leaf,P.dark,0.45); }
    const k=ly.hz, cc0=haze(c0,k), cc1=haze(c1,Math.min(0.95,k+0.18)); let top0=1e9; for(let i=0;i<W;i++) if(top[i]<top0) top0=top[i];
    const gr=c.createLinearGradient(0,Yp(hl*1.0),0,Yp(0)); gr.addColorStop(0,css(cc0)); gr.addColorStop(1,css(cc1));
    c.fillStyle=gr; c.beginPath(); c.moveTo(0,H); for(let i=0;i<W;i++) c.lineTo(i,Yp(top[i])); c.lineTo(W-1,H); c.closePath(); c.fill();
    /* the faces: the slope that looks to the sun is lit, the other is in shade (low sun from the south-west) */
    const sunA=opt.sunAz!=null?opt.sunAz:-2.2; for(let i=0;i<W;i+=1){ const d=(top[(i+3)%W]-top[(i-3+W)%W])/(6*mpp), a=i/W*TAU, f=-d*(Math.cos(a-sunA)>0?-1:1)*0, tk=Yp(top[i]), dep=Math.min(H-tk,(top[i]-0)/mpp), sl=clamp(d*0.9,-0.5,0.5), lit=sl>0?1:0; if(Math.abs(sl)<0.02) continue; c.fillStyle=lit?"rgba(255,246,220,"+(Math.abs(sl)*0.30*(1-k*0.6))+")":"rgba(20,24,40,"+(Math.abs(sl)*0.32*(1-k*0.6))+")"; c.fillRect(i,tk,1,Math.min(dep,H*0.9)); }
    c.save(); c.beginPath(); c.moveTo(0,H); for(let i=0;i<W;i++) c.lineTo(i,Yp(top[i])); c.lineTo(W-1,H); c.closePath(); c.clip();
    texture(c,ly.tex,{W,H,top,Yp,mpp,rnd,P,k,li,N,hl,dark:haze(P.dark,k),mid:haze(mx(P.dark,c0,0.5),k),lite:haze(P.lite,k),straw:haze(P.straw,k),grass:haze(P.grass,k),lush:haze(P.lush,k),fir:haze(P.fir,k),firL:haze(P.firL,k),leaf:haze(P.leaf,k),leafL:haze(P.leafL,k),rock:haze(P.rock,k),c0,hazeC,lo});
    if(li===N-1||li===N-2) extras(c,L.x,{W,H,top,Yp,mpp,rnd,P,k,li,N,hazeC,key,lo,dir:side,sunAz:sunA});
    c.restore(); }
  /* the air at the foot: the land's far edge melts into the horizon's colour */
  const g2=c.createLinearGradient(0,H,0,Yp(R*hh*0.30)); g2.addColorStop(0,css(hazeC,0.92)); g2.addColorStop(0.35,css(hazeC,0.45)); g2.addColorStop(1,css(hazeC,0)); c.fillStyle=g2; c.fillRect(0,Yp(R*hh*0.30),W,H);
  cv.userData={H,W,ymax:base+H*mpp,base,foot:mx(P.hill,hazeC,0.5)}; return cv; }   /* (r3d-out-meadow: the ring spans exactly the rows painted, so a hill stands as high as it was drawn) */

/* ---------------- what covers a layer ---------------- */
function blob(c,x,y,w,h,col,lcol){ c.fillStyle=css(col); c.beginPath(); c.ellipse(x,y,w,h,0,0,TAU); c.fill(); if(lcol){ c.fillStyle=css(lcol,0.6); c.beginPath(); c.ellipse(x-w*0.22,y-h*0.3,w*0.6,h*0.55,0,0,TAU); c.fill(); } }
function texture(c,tex,o){ const {W,H,top,Yp,mpp,rnd}=o, nCol=W, per=o.lo?1:1.5, area=()=>0;
  const each=(count,fn)=>{ for(let n=0;n<count;n++){ const x=rnd()*W, i=x|0, t0=Yp(top[i]), d=rnd(); fn(x,t0+d*d*(H-t0)*0.9,d,t0); } };
  const crest=(step,fn)=>{ for(let x=0;x<W;x+=step){ const i=x|0, t0=Yp(top[i]); fn(x,t0,i); } };
  const sc0=W/4096;
  switch(tex){
  case"blue": case"gold": { /* soft hills of grass: patches of straw and green, a few thin dark lines of fences and gullies; oaks come with "oak" */
    each(Math.round(900*sc0*per),(x,y,d)=>{ const w=(6+rnd()*26)*sc0*(0.5+d), hh2=w*0.12*(1+d); c.fillStyle=css(rnd()<0.5?o.lite:o.mid,0.16+0.12*rnd()); c.beginPath(); c.ellipse(x,y,w,hh2,0,0,TAU); c.fill(); });
    each(Math.round(260*sc0*per),(x,y,d)=>{ c.strokeStyle=css(o.dark,0.18+0.14*rnd()); c.lineWidth=1; c.beginPath(); const l=(5+rnd()*18)*sc0; c.moveTo(x,y); c.lineTo(x+l,y+(rnd()-0.5)*1.5); c.stroke(); });
    break; }
  case"rockdry": case"alpine": { /* spurs and gullies run down from the crest, slanting away from it; the sunlit side of each is lit, the other dark */
    for(let n=0;n<Math.round(4200*sc0*per);n++){ const x=rnd()*W, i=x|0, t0=Yp(top[i]), sl=top[(i+4)%W]-top[(i-4+W)%W], dep=H-t0; if(dep<4) continue; const y=t0+rnd()*rnd()*dep*0.9, len=(4+rnd()*Math.min(40,dep*0.8)), dx=(sl>0?-1:1)*(0.12+0.5*rnd())*len*(1+vnoise(x*0.02,o.li)), lit=(sl<0)===(o.li%2===0);
      c.strokeStyle=lit?css(o.lite,0.22+0.22*rnd()):css(o.dark,0.28+0.30*rnd()); c.lineWidth=(1.2+rnd()*3.6)*sc0; c.beginPath(); c.moveTo(x,y); c.lineTo(x+dx,y+len); c.stroke(); }
    each(Math.round(700*sc0),(x,y,d)=>{ blob(c,x,y,(1.4+rnd()*4)*sc0,(0.7+rnd()*1.8)*sc0,rnd()<0.5?o.leaf:o.dark); });
    if(tex==="alpine"){ crest(1,(x,t0,i)=>{ const hgt=(H-t0), sn=sstep(0.55,0.7,vnoise(x*0.011+o.li,5.5)+(top[i]/o.hl-0.5)*0.6); if(sn>0&&hgt>8){ c.fillStyle="rgba(236,238,246,"+(0.8*sn*(1-o.k*0.5))+")"; c.fillRect(x,t0,1,hgt*0.18*sn*(0.4+vnoise(x*0.09,1.7))); } }); }
    break; }
  case"scrub": case"scrubpine": case"sage": {
    each(Math.round(1100*sc0*per),(x,y,d)=>{ const w=(2+rnd()*6)*sc0*(0.5+d); blob(c,x,y,w,w*0.5,rnd()<0.6?o.mid:o.leaf,rnd()<0.4?o.lite:null); });
    if(tex==="scrubpine") crest(3,(x,t0)=>{ if(rnd()<0.3) pine(c,x,t0+2,(5+rnd()*9)*sc0,o.fir,o.firL); });
    break; }
  case"pines": case"fir": {
    const dense=tex==="fir"?1:0.7;
    each(Math.round(2200*sc0*per*dense),(x,y,d)=>{ pine(c,x,y+4*sc0,(5+rnd()*10)*sc0*(0.6+d*0.6),rnd()<0.5?o.fir:o.mid,rnd()<0.5?o.firL:o.fir); });
    crest(1.4,(x,t0)=>{ if(rnd()<0.55) pine(c,x,t0+3,(5+rnd()*13)*sc0,o.fir,o.firL); });
    break; }
  case"leaf": case"mixed": {
    const tones=[o.leaf,mx(o.leaf,o.dark,0.5),mx(o.leaf,o.lite,0.28),mx(o.leaf,[70,100,110],0.3)];
    each(Math.round(2600*sc0*per),(x,y,d)=>{ const r=(3+rnd()*8)*sc0*(0.6+d*0.6), col=tones[(rnd()*4)|0]; blob(c,x,y,r,r*0.85,col,rnd()<0.6?o.leafL:null); });
    for(let n=0;n<Math.round(46*sc0);n++){ const x=rnd()*W, i=x|0, t0=Yp(top[i]), y=t0+(0.25+0.6*rnd())*(H-t0), w=(14+rnd()*60)*sc0, h=2+rnd()*5; c.fillStyle=css(rnd()<0.6?o.lush:o.straw,0.5+0.25*rnd()); c.fillRect(x,y,w,h); c.fillStyle=css(o.dark,0.45); c.fillRect(x,y+h,w,1); }
    crest(2,(x,t0)=>{ if(rnd()<0.85){ const r=(2.5+rnd()*5.5)*sc0; blob(c,x,t0+r*0.25,r,r*0.9,rnd()<0.4?o.dark:tones[(rnd()*4)|0],o.leafL); } });
    if(tex==="mixed") each(Math.round(260*sc0),(x,y)=>pine(c,x,y+4,(6+rnd()*8)*sc0,o.fir,o.firL));
    break; }
  case"treeline": case"pinewall": case"postoak": {
    crest(1.6,(x,t0)=>{ const r=(2.5+rnd()*5.5)*sc0; if(tex==="pinewall"&&rnd()<0.6) pine(c,x,t0+4,(8+rnd()*10)*sc0,o.fir,o.firL); else blob(c,x,t0+r*0.35,r,r*(0.8+0.3*rnd()),rnd()<0.45?o.dark:o.leaf,o.leafL); });
    each(Math.round(900*sc0*per),(x,y,d)=>{ const r=(2+rnd()*5)*sc0; blob(c,x,y,r,r*0.8,rnd()<0.5?o.dark:o.leaf,o.leafL); });
    if(tex==="postoak") each(Math.round(380*sc0),(x,y,d)=>{ const r=(2+rnd()*3.5)*sc0; blob(c,x,y,r,r*0.7,o.dark,o.leaf); });
    break; }
  case"fields": { /* strips of crops and pasture lying on a gentle land, hedgerows between */
    for(let n=0;n<Math.round(260*sc0);n++){ const x=rnd()*W, i=x|0, t0=Yp(top[i]), y=t0+rnd()*(H-t0)*0.95, w=(14+rnd()*60)*sc0, hh2=1+rnd()*3.2, k=rnd(), col=k<0.3?o.lush:k<0.55?o.straw:k<0.75?mx(o.grass,o.lite,0.4):mx(o.lush,o.dark,0.25); c.fillStyle=css(col,0.5+0.3*rnd()); c.fillRect(x,y,w,hh2); if(rnd()<0.3){ c.fillStyle=css(o.dark,0.5); c.fillRect(x,y+hh2,w,0.8); } }
    crest(2,(x,t0)=>{ if(rnd()<0.5){ const r=(2+rnd()*4)*sc0; blob(c,x,t0+r*0.3,r,r*0.8,o.leaf,o.leafL); } });
    break; }
  }
}
function pine(c,x,y,h,col,lcol){ const w=h*0.34; c.fillStyle=css(col); c.beginPath(); c.moveTo(x,y-h); c.lineTo(x+w,y); c.lineTo(x-w,y); c.closePath(); c.fill(); c.fillStyle=css(lcol,0.35); c.beginPath(); c.moveTo(x,y-h); c.lineTo(x+w*0.7,y-h*0.1); c.lineTo(x+w*0.05,y-h*0.1); c.closePath(); c.fill(); }

/* ---------------- what is special: drawn on the two nearest layers ---------------- */
function extras(c,list,o){ const {W,H,top,Yp,rnd,P,k,hazeC}=o, sc0=W/4096, hz=col=>mx(col,hazeC,k), at=(frac)=>{ const x=((frac%1)+1)%1*W; return [x,Yp(top[x|0])]; };
  for(const e of list){ const r2=rnd;
   if(e==="oak"){ for(let n=0;n<Math.round(520*sc0);n++){ const x=rnd()*W, i=x|0, t0=Yp(top[i]), y=t0+rnd()*(H-t0)*0.8, w=(1.6+rnd()*3.2)*sc0; c.fillStyle=css(hz(P.dark)); c.beginPath(); c.ellipse(x,y,w,w*0.62,0,0,TAU); c.fill(); c.fillStyle=css(hz(mx(P.leaf,P.dark,0.3)),0.8); c.beginPath(); c.ellipse(x-w*0.2,y-w*0.25,w*0.6,w*0.34,0,0,TAU); c.fill(); } }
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

/* ---------------- the mesh: a ring of 96 quads, one draw call ---------------- */
export function panoMesh(G,V,key,hor,opt){ const R=2000, cv=paintPano(V,key,Object.assign({R,hor:fromLin(hor)},opt)), U=cv.userData, N=96, P=[], T=[], I=[];
  /* the picture's x runs with the angle a = 0..2PI round the course (east, then south): the mesh's vertices follow it */
  for(let i=0;i<=N;i++){ const a=i/N*TAU, x=G.cx+Math.cos(a)*R, z=G.cz+Math.sin(a)*R; P.push(x,U.base,z,x,U.ymax,z); T.push(i/N,1,i/N,0); if(i<N){ const b=i*2; I.push(b,b+2,b+1,b+1,b+2,b+3); } }
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(T,2)); g.setIndex(I);
  /* (r3d-out-meadow: the painting goes to the GPU as data, not as a canvas: the quality code shrinks every canvas to the tier's size, and on the TV that left the far country 512 x 8 pixels round the whole
     horizon, a smear. 2048 wide on the TV (0.4 MB), 4096 elsewhere. Above the ridge the clear texels take the colour below them, so the ridge has no dark seam in the small mip levels) */
  const W=U.W, H=U.H, d=new Uint8Array(cv.getContext("2d").getImageData(0,0,W,H).data.buffer); for(let i=0;i<W;i++){ let l=-1; for(let j=H-1;j>=0;j--){ const k=(j*W+i)*4; if(d[k+3]>24) l=k; else if(l>=0){ d[k]=d[l]; d[k+1]=d[l+1]; d[k+2]=d[l+2]; } } }
  const t=new THREE.DataTexture(d,W,H,THREE.RGBAFormat); t.colorSpace=THREE.SRGBColorSpace; t.wrapS=THREE.RepeatWrapping; t.wrapT=THREE.ClampToEdgeWrapping; t.flipY=false; t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.anisotropy=4; t.name="pano"; t.premultiplyAlpha=false; t.needsUpdate=true; cv.width=cv.height=1;
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false})); m.name="ridges"; m.frustumCulled=false; m.renderOrder=-4; m.userData.foot=[0,1,2].map(i=>Math.pow(U.foot[i]/255,2.2)); return m; }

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
        const sx=p[0]-s*17, sz=p[1]+c*17; S.piece(sx,sz,L.hf(sx,sz)+12,2.4); S.post(sx,y0(sx,sz),sz,11+rnd()*2,2.0,lin("#c4c8cc")); const hx=p[0]+s*20,hz=p[1]-c*20; house(S,L,[hx,hz,10,8,th*180/PI+90,3.4,"#5a4a42","house"]); } }
    else if(e==="camp"){ const n=lo?2:3; for(let i=0;i<n;i++){ const p=find(80,300,30,6.5,240); if(!p) continue; const th=th0(), c=Math.cos(th), s=Math.sin(th), rows=2+(rnd()*2|0), len=10+(rnd()*(lo?10:16)|0);
        for(let r=0;r<rows;r++) for(let k=0;k<len;k++){ if(rnd()<0.16) continue; const a=(k-len/2)*3.5, b=r*8.2, x=p[0]+c*a-s*b, z=p[1]+s*a+c*b; if(L.inn(x,z)||wet(x,z)>0.1||L.df(x,z)<60) continue; const q=rnd(); car(S,x,y0(x,z),z,th+PI/2+(rnd()-0.5)*0.12,q<0.42?"home":q<0.62?"van":q<0.82?"pickup":"car",rnd,yr); } } }
    else if(e==="mound"){ const n=lo?2:3; for(let i=0;i<n;i++){ const p=find(100,340,22,4.5); if(!p) continue; const m=3+(rnd()*3|0), a0=th0(); for(let k=0;k<m;k++){ const r=9+rnd()*14, x=p[0]+Math.cos(a0)*(k-m/2)*20+(rnd()-0.5)*9, z=p[1]+Math.sin(a0)*(k-m/2)*20+(rnd()-0.5)*9; if(wet(x,z)>0.1||L.inn(x,z)||L.df(x,z)<60) continue; S.piece(x,z,L.hf(x,z)+r*0.5,r); dome(S,x,L.hf(x,z)-0.4,z,r,r*(0.32+0.2*rnd()),mx3(lin("#8a8274"),lin("#a49a86"),rnd())); } } }
    else if(e==="bale"){ const n=lo?14:26; const p=find(60,260,30,3.5,200); if(p){ const th=th0(), c=Math.cos(th), s=Math.sin(th), rows=3+(rnd()*3|0); for(let r=0;r<rows;r++) for(let k=0;k<n/rows;k++){ const a=(k-n/rows/2)*9+(rnd()-0.5)*2, b=r*18+(rnd()-0.5)*2, x=p[0]+c*a-s*b, z=p[1]+s*a+c*b; if(wet(x,z)>0.1||L.inn(x,z)||L.df(x,z)<40||mask(x,z)>0.3) continue; S.piece(x,z,L.hf(x,z)+1.4,1.4,true); S.box(x,y0(x,z),z,th+rnd()*0.4,1.5,1.35,1.5,mx3(lin("#b09a5a"),lin("#c8b46c"),rnd()),null,null,0.12); } } }
  }
  S.far=was; }
const mx3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
