/* MOTOCROSS WAR 3D - THE CULTURE OF THE STADIUMS (number 29): what makes a real stadium itself, drawn as ONE small unlit mesh into the stadium's root (r3d-stadium-bowl.js calls culture() at the end of stadium(); nothing else
   changes). Only what is published (sources: n29/places-sources.md, two sources each):
     Salt Lake City 2020 (Rice-Eccles Stadium): the last seven rounds of the 2020 season were run there in three weeks with nobody in the stands (the state allowed 900 people in all, riders and crews) -> empty seats and no crowd noise;
     Los Angeles Memorial Coliseum: the peristyle at the east end, a centre arch with arches either side and 24 columns, the Olympic cauldron above it (it stands for the wall of arches over the end of the bowl);
     San Diego's PETCO Park: the Western Metal Supply Co. building (1909, four storeys of brick) in the left-field corner.
   Our own plain shapes, no logo. The cost: a few hundred triangles (the stands of an empty house are cheaper than the people they replace); one extra draw call, none per frame.
   culture(THREE, root, E) with E = {look, ring (pts: x, z, nx, nz = outward), cx, cz, segs, lo, crowd (the crowd's meshes), PR (the bowl's profile)} -> {kind, tris} | null.
   THE FANS (2026-12-27, "Every track has its own culture"): in every stadium with people in it, in the stands behind the start gate (what the riders' introductions and the gate shots have behind them),
   fans hold up hand-painted cardboard signs with the names and numbers of this race's riders (the riders from the state first, the players' own numbers, then the lowest numbers) and wave the state's flag
   (r3d-culture-flags.js), the stars and stripes, the chequered flag, and the flags of the home countries of the riders from abroad (riderlore.js: Australia, Germany, France, the Netherlands, South Africa).
   They are on the same ONE mesh and material as the shapes above (one canvas 512 x 256, painted when the stadium is built and again for each race: fansSet(look, list, home) from r3d-home.js set()).
   The flags swing and some signs pump in the vertex shader (one time uniform set in onBeforeRender: nothing is allocated per frame). Cost: about 220 triangles, one draw call in every stadium.
   E also carries C (the course: the gate), gone (the cut window), EX (the tunnel), LV and light (the bowl's level curves and the crowd's light, so the signs are as bright as the people holding them). */
import {stateFlag,worldFlag,HAS,folds} from "./r3d-culture-flags.js";
const PI=Math.PI, TAU=PI*2;
const NAMES={california:"CA",colorado:"CO",pennsylvania:"PA",michigan:"MI",massachusetts:"MA",minnesota:"MN",washington:"WA","new york":"NY",maryland:"MD",indiana:"IN",tennessee:"TN",texas:"TX",arizona:"AZ",florida:"FL",utah:"UT",georgia:"GA",missouri:"MO"};
function stOf(look){ const s=String((look&&(look.state||look.st))||"").trim(); return s.length===2?s.toUpperCase():(NAMES[s.toLowerCase()]||""); }
const LAND={australia:"AU",germany:"DE",france:"FR",netherlands:"NL","south africa":"ZA"};
function landOf(home){ const h=String(home||"").toLowerCase(); for(const k in LAND) if(h.indexOf(k)>=0) return LAND[k]; return ""; }
function lastName(n){ const p=String(n||"").replace(/\bJr\.?$/i,"").trim().split(/\s+/); return (p[p.length-1]||"").toUpperCase(); }
const FAN={cv:null,tx:null,look:null,list:null,home:[],blook:null,pts:[]};   /* (pts: where each sign and flag is, for the test cameras: window.__mxfans) */
if(typeof window!=="undefined") window.__mxfans=FAN;
const FL=k=>[2+(k%5)*102,12+((k/5)|0)*62,98+(k%5)*102,70+((k/5)|0)*62], SG=k=>[2+(k%5)*102,138+((k/5)|0)*59,98+(k%5)*102,194+((k/5)|0)*59];   /* (the atlas: 10 flags, 10 signs; 0-8 x 0-8 white for the shapes, 8-16 the sticks) */
export function fansSet(look,list,home){ FAN.look=look||null; FAN.list=list||null; FAN.home=home||[]; if(FAN.cv) try{ paintFans(); }catch(e){} }
function paintFans(){ const x=FAN.cv.getContext("2d"), look=FAN.look||FAN.blook, list=FAN.list||[], st=stOf(look), yr=(look&&look.year)|0;
  x.setTransform(1,0,0,1,0,0); x.fillStyle="#808080"; x.fillRect(0,0,512,256); x.fillStyle="#ffffff"; x.fillRect(0,0,8,8); x.fillStyle="#3a3a40"; x.fillRect(8,0,8,8);
  const LORE=(typeof window!=="undefined"&&window.MXWarRiderLore)||{}, by={}; for(const k in LORE){ const r=LORE[k]; if(r&&r.name) by[r.name.toLowerCase()]=r; }
  const lands=[]; for(const r of list){ const L=by[String(r.name||"").toLowerCase()], c=L&&landOf(L.home); if(c&&lands.indexOf(c)<0) lands.push(c); }
  const S0=HAS[st]?st:"US", want=[S0,"US",lands[0]||S0,"CHK",S0,"US",lands[1]||"CHK",lands[0]||"US",S0,"US"];
  want.forEach((c,k)=>{ const r=FL(k); if(!(HAS[c]&&stateFlag(x,c,r,yr))) worldFlag(x,c,r); folds(x,r,41+k*7); });
  const txt=[], seen={}, add=t=>{ if(t&&!seen[t]&&txt.length<10){ seen[t]=1; txt.push(t); } };
  for(const i of FAN.home||[]){ const r=list[i]; if(r&&!r.me) add(lastName(r.name)); }   /* (the riders at home first: their own state's crowd) */
  for(const r of list) if(r.me&&r.num!=null) add(String(r.num));   /* (the players' own numbers: never a player's typed name) */
  list.filter(r=>!r.me&&r.num!=null&&r.name).slice().sort((a,b)=>(parseInt(a.num,10)||999)-(parseInt(b.num,10)||999)).forEach((r,k)=>add(k%3===1?String(r.num):lastName(r.name)));
  while(txt.length<10) txt.push(txt.length%2?"GO!":"GO GO GO");
  const cols=[["#f6f2e6","#1a1a1e"],["#ffd84a","#c01820"],["#f3a7c4","#1c2a6a"],["#f6f2e6","#c01820"],["#9bd0f0","#1a1a1e"],["#f6f2e6","#1c4aa0"],["#c8e89a","#1a1a1e"],["#fbfbf6","#2a2a2a"]];
  txt.forEach((t,k)=>{ const r=SG(k), w=r[2]-r[0], h=r[3]-r[1], c=cols[(k*3)%cols.length]; x.save(); x.beginPath(); x.rect(r[0],r[1],w,h); x.clip(); x.fillStyle=c[0]; x.fillRect(r[0],r[1],w,h);
    x.translate(r[0]+w/2,r[1]+h/2); x.rotate((((k*37)%11)-5)*0.012); x.strokeStyle="rgba(60,40,20,.4)"; x.lineWidth=2; x.strokeRect(-w/2+3,-h/2+3,w-6,h-6);   /* (cardboard, a marker, written by hand: never quite straight) */
    let fs=t.length>7?22:t.length>5?28:t.length>3?34:46; x.font="900 "+fs+"px 'Arial Black',Arial,sans-serif"; while(x.measureText(t).width>w-12&&fs>10){ fs-=2; x.font="900 "+fs+"px 'Arial Black',Arial,sans-serif"; }
    x.textAlign="center"; x.textBaseline="middle"; x.fillStyle=c[1]; x.fillText(t,0,2+((k*5)%3-1)); x.restore(); });
  if(FAN.tx) FAN.tx.needsUpdate=true; }
export function cultureKind(look){ const v=((look&&look.venue)||"")+" "+((look&&look.city)||""), y=(look&&look.year)|0;
  if(/rice-eccles|rice eccles/i.test(v)&&y===2020) return "slc2020"; if(/los angeles memorial coliseum/i.test(v)) return "coliseum"; if(/petco/i.test(v)) return "petco"; return null; }
export function culture(THREE,root,E){
  const kind=cultureKind(E.look); if(typeof window!=="undefined") window.__mxEmpty=kind==="slc2020";
  const P=[], C=[], UV=[], AW=[], WU=4/512, WV=1-4/256, nrm=(a,b,c)=>{ const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2], vx=c[0]-a[0], vy=c[1]-a[1], vz=c[2]-a[2], x=uy*vz-uz*vy, y=uz*vx-ux*vz, z=ux*vy-uy*vx, l=Math.hypot(x,y,z)||1; return [x/l,y/l,z/l]; };
  const shade=(n)=>0.62+0.38*Math.max(0,n[1]*0.55+n[0]*0.45+n[2]*0.3);   /* a fixed soft light from above and one side: the faces of a box differ, nothing is lit per pixel */
  const tri=(a,b,c,col,k)=>{ const s=(k||1)*shade(nrm(a,b,c)); for(const p of [a,b,c]){ P.push(p[0],p[1],p[2]); C.push(col[0]*s,col[1]*s,col[2]*s); UV.push(WU,WV); AW.push(0,0,0,0); } };
  const quad=(a,b,c,d,col,k)=>{ tri(a,b,c,col,k); tri(a,c,d,col,k); };
  const hex=h=>[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255].map(v=>Math.pow(v,2.2));
  const ring=E.ring, n=ring.n||ring.pts.length, at=(i,d,a,y)=>{ const p=ring.pts[((i%n)+n)%n], tx=-p.nz, tz=p.nx; return [p.x+p.nx*d+tx*a,y,p.z+p.nz*d+tz*a]; };
  const box=(i,d,a,y,w,h,t,col,k)=>{ /* a box on the level curve: w along, t deep (outward), h high */ const A=[at(i,d-t/2,a-w/2,y),at(i,d-t/2,a+w/2,y),at(i,d+t/2,a+w/2,y),at(i,d+t/2,a-w/2,y)], B=A.map(q=>[q[0],q[1]+h,q[2]]);
    quad(B[0],B[1],B[2],B[3],col,k); for(let j=0;j<4;j++){ const j2=(j+1)%4; quad(A[j],A[j2],B[j2],B[j],col,k); } };
  if(kind==="slc2020"){
    /* the stands with nobody in them: the crowd's meshes are hidden, the seats are plain rows (a dark seat, a lighter step) on the same three slopes */
    for(const o of E.crowd||[]) o.visible=false;
    const seat=hex("#6e1c28"), step=hex("#8f3140"), aisle=hex("#8a7a78"), PR=E.PR, bands=[[PR.low1,E.lo?5:9],[PR.low2,E.lo?5:9],[PR.up,E.lo?6:12]], N=Math.min(n,E.segs||n);
    for(const [pr,rows] of bands) for(let r=0;r<rows;r++){ const t0=r/rows, t1=(r+0.62)/rows, t2=(r+1)/rows, pt=t=>[pr[0]+(pr[2]-pr[0])*t,pr[1]+(pr[3]-pr[1])*t];
      for(let i=0;i<N;i++){ const col=(i%16===0)?aisle:seat, a=pt(t0), b=pt(t1), c=pt(t2); quad(at(i,a[0],0,a[1]),at(i+1,a[0],0,a[1]),at(i+1,b[0],0,b[1]),at(i,b[0],0,b[1]),col,1.15); quad(at(i,b[0],0,b[1]),at(i+1,b[0],0,b[1]),at(i+1,c[0],0,c[1]),at(i,c[0],0,c[1]),i%16===0?aisle:step,1.0); } }
  } else if(kind==="coliseum"){
    /* the peristyle: a row of 24 pale columns with a tall centre arch and an arch between each pair, an entablature, the cauldron above; over the rim at one end of the bowl */
    const i0=0, d=65.5, y0=44, stone=hex("#cfc4a8"), dark=hex("#171a22"), W=104, nc=24, gap=W/(nc-1), H=17;
    box(i0,d+1.2,0,y0,W+8,H+3.2,1.2,stone,0.92);   /* the wall behind: the entablature and the arches are cut into it */
    for(let c=0;c<nc;c++){ const a=-W/2+c*gap; box(i0,d-0.6,a,y0,1.7,H,1.7,stone,1.0); box(i0,d-0.6,a,y0,2.3,0.8,2.3,stone,1.05); }
    for(let c=0;c<nc-1;c++){ const a0=-W/2+c*gap+1.05, a1=-W/2+(c+1)*gap-1.05, big=c===Math.floor((nc-1)/2), r=(a1-a0)/2, am=(a0+a1)/2, hh=big?H*0.86:H*0.7, seg=big?9:6;   /* (the arch opening: the dark of the passage behind) */
      const base=y0+0.2, top=base+hh-r; quad(at(i0,d-0.2,a0,base),at(i0,d-0.2,a1,base),at(i0,d-0.2,a1,top),at(i0,d-0.2,a0,top),dark,1);
      for(let s=0;s<seg;s++){ const t0=PI*s/seg, t1=PI*(s+1)/seg; tri(at(i0,d-0.2,am,top),at(i0,d-0.2,am+Math.cos(t0)*-r,top+Math.sin(t0)*r),at(i0,d-0.2,am+Math.cos(t1)*-r,top+Math.sin(t1)*r),dark,1); } }
    box(i0,d-0.2,0,y0+H,W+2,1.6,2.4,stone,1.05); box(i0,d-0.2,0,y0+H+1.6,W+2,0.5,2.7,stone,0.9);   /* the entablature and its cornice */
    box(i0,d-0.2,0,y0+H+2.1,3.4,2.2,3.4,stone,1.0); { const f=hex("#ff9a3a"); tri(at(i0,d-0.2,-1.0,y0+H+4.3),at(i0,d-0.2,1.0,y0+H+4.3),at(i0,d-0.2,0,y0+H+7.4),f,2.4); tri(at(i0,d-0.2,0,y0+H+4.3),at(i0,d-0.2,0,y0+H+4.3),at(i0,d-0.2,0,y0+H+4.3),f,1); }   /* (the cauldron and its flame) */
  } else if(kind==="petco"){
    /* the Western Metal Supply Co. building: red brick, four storeys, rows of tall windows, a plain cornice; in the corner of the bowl, its face to the floor */
    const i0=Math.round(n*0.125), d=44, y0=27, brick=hex("#8f4b37"), trim=hex("#c9b99a"), glass=hex("#25201c"), lit=hex("#d9a95a"), Wd=38, Dp=18, Hh=19, rows=4, cols=9;
    box(i0,d,0,y0,Wd,Hh,Dp,brick,1.0); box(i0,d,0,y0+Hh,Wd+1.4,1.2,Dp+1.4,trim,1.05); box(i0,d,0,y0,Wd+0.6,1.4,Dp+0.6,trim,0.95);
    for(let r=0;r<rows;r++) for(let c=0;c<cols;c++){ const a=-Wd/2+2.4+c*(Wd-4.8)/(cols-1), yy=y0+2.2+r*4.2, k=((r*7+c*3)%5===0)?lit:glass; quad(at(i0,d-Dp/2-0.1,a-0.9,yy),at(i0,d-Dp/2-0.1,a+0.9,yy),at(i0,d-Dp/2-0.1,a+0.9,yy+2.6),at(i0,d-Dp/2-0.1,a-0.9,yy+2.6),k,1.0); }
  }
  const nShape=P.length/9;
  if(kind!=="slc2020"&&E.C) try{ fans(E,ring,n,at,P,C,UV,AW); }catch(e){ P.length=nShape*9; C.length=nShape*9; UV.length=nShape*6; AW.length=nShape*12; }
  if(!P.length) return null;
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(C,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(UV,2)); g.setAttribute("aw",new THREE.Float32BufferAttribute(AW,4));
  const cv=document.createElement("canvas"); cv.width=512; cv.height=256; const tx=new THREE.CanvasTexture(cv); tx.colorSpace=THREE.SRGBColorSpace; tx.anisotropy=2;
  FAN.cv=cv; FAN.tx=tx; FAN.blook=E.look; paintFans();
  const U={value:0}, mat=new THREE.MeshBasicMaterial({map:tx,vertexColors:true,side:THREE.DoubleSide,fog:true});
  mat.onBeforeCompile=sh=>{ sh.uniforms.uFT=U; sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nattribute vec4 aw; uniform float uFT;").replace("#include <begin_vertex>","#include <begin_vertex>\ntransformed+=aw.xyz*sin(uFT*5.2+aw.w);"); };
  mat.customProgramCacheKey=()=>"mx-culture-fans";
  const m=new THREE.Mesh(g,mat); m.name="mx-culture-"+(kind||"fans"); m.frustumCulled=false; m.onBeforeRender=()=>{ U.value=(performance.now()*0.001)%1208.305; };   /* (a whole number of swings: the wrap does not jump) */
  root.add(m); return {kind:kind||"fans",tris:P.length/9};
}
/* the fans behind the start gate: the ring point the gate looks away from, then signs and flags along the stands either side of it, in the first rows of the lower tier and a few in the middle one */
function fans(E,ring,n,at,P,C,UV,AW){
  const Co=((typeof window!=="undefined"?window:globalThis).MXWar||{}).Course, Cc=E.C; if(!Co||!Cc||!Cc.S||!Cc.S.n) return;
  const g=Co.startFrame(Cc,Cc.gateAt||2,{}); if(!g) return; const bx=-Math.cos(g.th), bz=-Math.sin(g.th); let ib=-1, bs=1e9;
  for(let i=0;i<n;i++){ const p=ring.pts[i], vx=p.x-g.x, vz=p.z-g.z, al=vx*bx+vz*bz; if(al<=1) continue; const pe=Math.abs(vx*bz-vz*bx)/al; if(pe<bs){ bs=pe; ib=i; } }
  if(ib<0) return; FAN.pts.length=0;
  const pt=i=>ring.pts[((i%n)+n)%n], segL=i=>{ const a=pt(i), b=pt(i+1); return Math.hypot(b.x-a.x,b.z-a.z)||0.01; }, p0=pt(ib), p1=pt(ib+1), sg=((p1.x-p0.x)*(-p0.nz)+(p1.z-p0.z)*p0.nx)>=0?1:-1;
  const walk=s=>{ let i=ib, r=s; if(r>=0){ while(r>segL(i)&&i-ib<n){ r-=segL(i); i++; } } else { while(-r>segL(i-1)&&ib-i<n){ r+=segL(i-1); i--; } } return [i,r*sg]; };
  let sd=7; for(const ch of String((E.look&&E.look.venue)||"")+((E.look&&E.look.year)|0)) sd=(Math.imul(sd,31)+ch.charCodeAt(0))>>>0;
  const rnd=()=>{ sd=(Math.imul(sd,1664525)+1013904223)>>>0; return sd/4294967296; };
  const PR=E.PR, SU=12/512, SV=1-4/256, NI=30;
  const V=(p,k,u,v,a)=>{ P.push(p[0],p[1],p[2]); C.push(k,k,k); UV.push(u,v); AW.push(a[0],a[1],a[2],a[3]); }, Q=(A,B,Cq,D,k,uv,wa)=>{ V(A,k,uv[0],uv[1],wa[0]); V(B,k,uv[2],uv[3],wa[1]); V(Cq,k,uv[4],uv[5],wa[2]); V(A,k,uv[0],uv[1],wa[0]); V(Cq,k,uv[4],uv[5],wa[2]); V(D,k,uv[6],uv[7],wa[3]); };
  const step=96/NI, okAt=s=>{ const w=walk(s), ii=((w[0]%n)+n)%n; if(E.gone&&E.gone(ii/n)) return false; const pr=PR.low1, B=at(w[0],(pr[0]+pr[2])/2,w[1],(pr[1]+pr[3])/2); return !(E.EX&&E.EX.gate&&Math.hypot(B[0]-E.EX.gate.x,B[2]-E.EX.gate.z)<15); }, cand=[];
  for(let j=0;cand.length<NI&&j<NI*3;j++) for(const sgn of [1,-1]){ const s=sgn*(j+0.5)*step; if(cand.length<NI&&okAt(s)) cand.push(s); }   /* (nearest the gate first: past a cut window or the tunnel, the next stands) */
  cand.sort((a,b)=>a-b);
  for(let q=0;q<cand.length;q++){
    const flag=q%2===0, slot=(q>>1)%10, s=cand[q]+(rnd()-0.5)*2.4, band=(q%6===3&&PR.low2)?1:0, pr=band?PR.low2:PR.low1, t=band?0.06+rnd()*0.2:0.03+rnd()*rnd()*0.55;   /* (most in the first rows, just over the wall: behind the riders' heads at the gate) */
    const d=pr[0]+(pr[2]-pr[0])*t, y=pr[1]+(pr[3]-pr[1])*t, w=walk(s), ii=((w[0]%n)+n)%n, rp=pt(ii);
    if(E.gone&&E.gone(ii/n)) continue; const B=at(w[0],d,w[1],y); if(E.EX&&E.EX.gate&&Math.hypot(B[0]-E.EX.gate.x,B[2]-E.EX.gate.z)<15) continue;
    let k=0.8; if(E.light&&E.LV) try{ k=E.light(band,t,ii/n,E.LV(d).len)[0]; }catch(e){} k=Math.max(0.42,Math.min(1.05,k))*0.8;
    FAN.pts.push({k:flag?"flag":"sign",x:+B[0].toFixed(2),y:+B[1].toFixed(2),z:+B[2].toFixed(2),nx:-rp.nx,nz:-rp.nz});
    const yaw=(rnd()-0.5)*0.6, cn=Math.cos(yaw), sn=Math.sin(yaw), fx=-(rp.nx*cn-rp.nz*sn), fz=-(rp.nx*sn+rp.nz*cn), rx=fz, rz=-fx, ph=rnd()*TAU;   /* (F: toward the floor; R: the viewer's right) */
    if(!flag){ const r=SG(slot), big=q%3===1, wd=big?2.0:1.0+rnd()*0.2, ht=big?0.95:0.58,   /* (one in three a bed sheet held up by two) */ tl=0.12+rnd()*0.12, cy=B[1]+1.95+rnd()*0.25, ux=-fx*Math.sin(tl), uy=Math.cos(tl), uz=-fz*Math.sin(tl);
      const c=(a,b)=>[B[0]+rx*a+ux*b,cy+uy*b,B[2]+rz*a+uz*b], pump=rnd()<0.6, wl=pump?[0,0.07,0,ph]:[0,0,0,0], wr=pump?[0,0.025,0,ph]:[0,0,0,0];
      Q(c(-wd/2,-ht/2),c(wd/2,-ht/2),c(wd/2,ht/2),c(-wd/2,ht/2),k,[r[0]/512,1-r[3]/256,r[2]/512,1-r[3]/256,r[2]/512,1-r[1]/256,r[0]/512,1-r[1]/256],[wl,wr,wr,wl]);
      for(const [a,wa] of [[-wd/2+0.16,wl],[wd/2-0.16,wr]]){ const t0=c(a-0.04,-ht/2+0.05), t1=c(a+0.04,-ht/2+0.05), dn=(p,o)=>[p[0]+fx*0.06+rx*o,p[1]-0.52,p[2]+fz*0.06+rz*o], z0=[0,0,0,0];   /* (the arms that hold it up: the fresh eyes saw it float) */
        Q(dn(t0,a<0?0.05:-0.05),dn(t1,a<0?0.05:-0.05),t1,t0,k*0.55,[SU,SV,SU,SV,SU,SV,SU,SV],[z0,z0,wa,wa]); } }
    else { const r=FL(slot), side=1, hy=B[1]+1.55, sl=1.75, fw=1.35, fh=0.82, amp=0.26+rnd()*0.14, ex=rx*side, ez=rz*side, sw=h=>[ex*h*amp,0,ez*h*amp,ph];
      const sx=B[0], sz=B[2], st=(h,o)=>[sx+rx*o,hy+h,sz+rz*o];   /* the stick, from the fan's hands up */
      Q(st(0,-0.025),st(0,0.025),st(sl,0.025),st(sl,-0.025),k*0.9,[SU,SV,SU,SV,SU,SV,SU,SV],[sw(0),sw(0),sw(sl),sw(sl)]);
      const fp=(u,h)=>[sx+ex*u*fw,hy+h,sz+ez*u*fw], fa=(u,h)=>[ex*h*amp+fx*u*0.3,0,ez*h*amp+fz*u*0.3,ph-0.9*u], u0=r[0]/512, u1=r[2]/512;   /* (every flag flies to the viewer's right: its hoist at the stick, its front to the floor) */
      for(let c=0;c<3;c++){ const a=c/3, b=(c+1)/3, ua=u0+(u1-u0)*a, ub=u0+(u1-u0)*b, top=sl, bot=sl-fh, vt=1-r[1]/256, vb=1-r[3]/256;
        Q(fp(a,bot),fp(b,bot),fp(b,top),fp(a,top),k,[ua,vb,ub,vb,ub,vt,ua,vt],[fa(a,bot),fa(b,bot),fa(b,top),fa(a,top)]); } }
  }
}
