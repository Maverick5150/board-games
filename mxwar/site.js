/* MOTOCROSS WAR 3D - the REAL outdoor venues (brief 117, the CEO 2026-12-24: "I told you I wanted the real tracks. All the jumps, all the whoops, the same."). Pure, no DOM. Node: module.exports = MXWar.Site.
   Facts measured on the public laser ground map (USGS, one point per metre) and traced on air photographs, in our own numbers: the line of the lap, the height of the dirt every metre (every
   jump, table, roller, berm where it really is), the start from its real gate, and the ground of the whole venue with its woods, water and buildings. data/real.js (the courses) and
   data/ground.js (the ground) hold them in a short form (packed by BG_audit/games/mxwar/fix57/packreal.js); this file unpacks them.
   Coordinates: the venue's metres (x east, z south), heights over the lowest point of the lap; a real course is drawn in these coordinates.
   Site.forVenue(name, city, year) -> id | null; Site.course(id) -> the measured course; Site.layout(id) -> a layout for course.js; Site.ground(id) -> {height(x, z), woods, trees, water, build, road, park, crowd, camp, campcam} | null */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Site) return;
/* one character = one number: codes 35..126 without 92 (91 steps) */
function num(s,i){ var c=s.charCodeAt(i)-35; return c>57?c-1:c; }
/* a running sum of small steps (st per step), first value v0 */
function runs(s,v0,st){ var n=s.length, o=new Float64Array(n+1), v=Math.round(v0/st), i; o[0]=v*st; for(i=0;i<n;i++){ v+=num(s,i)-45; o[i+1]=v*st; } return o; }
function plain(s,st,off){ var n=s.length, o=new Float64Array(n), i; for(i=0;i<n;i++) o[i]=(num(s,i)-(off||0))*st; return o; }
var courses={}, grounds={};
function raw(){ return g.MXWarReal||null; }
function norm(s){ return String(s||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim(); }
/* the venue's name in the season files -> the real course (one course per place; "years": where the packer knows that another one was ridden) */
function forVenue(venue,city,year){
  var D=raw(); if(!D) return null; var v=norm(venue), k, r;
  for(k in D.venues){ if(v===k){ r=D.venues[k]; return D.courses[r]?r:null; } }
  return null;
}
function course(id){
  if(courses[id]) return courses[id]; var D=raw(), q=D&&D.courses[id]; if(!q) return null;
  var xs=runs(q.x,q.x0,0.1), zs=runs(q.z,q.z0,0.1), c={id:id,site:q.s||id,name:q.n,L:q.L,m:q.m,w:q.w,years:q.yr,jumps:q.j||[],pts:[],y:runs(q.y,q.y0,q.ys||0.02),b4:runs(q.b,q.b0,0.05),bank:plain(q.bk,0.03),tilt:plain(q.tl,0.004,45),hw:plain(q.hw,0.1),E:[],W:q.W||[],start:null}, i, e;
  for(i=0;i<xs.length;i++) c.pts.push([xs[i],zs[i],0]);
  for(i=0;i+4<q.E.length;i+=5) c.E.push({s:q.E[i],up:q.E[i+1]/100,dn:q.E[i+2]/100,h:q.E[i+3]/100,hill:q.E[i+4]/100});
  if(q.st){ e=q.st; var sx=runs(e.x,e.x0,0.1), sz=runs(e.z,e.z0,0.1), sy=runs(e.y,e.y0,0.05); c.start={pts:[],join:e.j,w:e.w}; for(i=0;i<sx.length;i++) c.start.pts.push([sx[i],sz[i],sy[i]]); }
  return courses[id]=c;
}
/* the measured numbers between the metres: a = one value per "per" metres round the lap of m metres (closed), s in metres */
function at(a,per,m,s){ var n=a.length, f=((s%m)+m)%m/per, i=Math.floor(f), t=f-i; i%=n; return a[i]+(a[(i+1)%n]-a[i])*t; }
function layout(id){
  var c=course(id); if(!c) return null;
  var st=c.start, L={id:"real-"+id,site:c.site,name:c.name,kind:"outdoor",width:c.w,berm:1.8,vtop:23.5,acc:0.95,grip:0.95,minR:5,shared:true,status:"REAL",around:"hills-trees",pts:c.pts,prof:c,features:[],vavg:13.8,ds:0.5,finSide:1};
  if(st) L.start={pts:st.pts,asis:true,joinF:st.join/c.m,gateW:Math.max(30,Math.min(44,st.w)),narrow0:14,narrow1:Math.max(60,(st.pts.length-1)*3*0.86),gateAt:2};
  return L;
}
function ground(id){
  if(grounds[id]) return grounds[id]; var D=g.MXWarGround, q=D&&D[id]; if(!q) return null;
  var nx=q.nx, nz=q.nz, H=new Float32Array(nx*nz), i, j, v=0, r=0;
  for(j=0;j<nz;j++) for(i=0;i<nx;i++){ var d=num(q.h,j*nx+i)-45; if(i===0){ r+=d; v=r; } else v+=d; H[j*nx+i]=v*(q.st||0.1)+q.h0; }
  var o={id:id,x0:q.x0,z0:q.z0,cell:q.c,nx:nx,nz:nz,h:H,woods:q.woods||[],trees:q.trees||[],water:q.water||[],build:q.build||[],road:q.road||[],park:q.park||[],crowd:q.crowd||[],camp:q.camp||[],campcam:q.campcam||[],lat:q.lat,lon:q.lon};
  o.height=function(x,z){ var fx=(x-o.x0)/o.cell, fz=(z-o.z0)/o.cell; fx=fx<0?0:fx>nx-1.001?nx-1.001:fx; fz=fz<0?0:fz>nz-1.001?nz-1.001:fz; var a=Math.floor(fx), b=Math.floor(fz), u=fx-a, w=fz-b, k=b*nx+a; return (H[k]*(1-u)+H[k+1]*u)*(1-w)+(H[k+nx]*(1-u)+H[k+nx+1]*u)*w; };
  o.box=[o.x0,o.x0+(nx-1)*o.cell,o.z0,o.z0+(nz-1)*o.cell];
  return grounds[id]=o;
}
/* is (x, z) inside the polygon p = [[x, z], ...] */
function inside(p,x,z){ var c=false, i, j; for(i=0,j=p.length-1;i<p.length;j=i++){ if((p[i][1]>z)!==(p[j][1]>z)&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0]) c=!c; } return c; }
MX.Site={forVenue:forVenue,course:course,layout:layout,ground:ground,at:at,inside:inside,list:function(){ var D=raw(); return D?Object.keys(D.courses):[]; }};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Site;
})(typeof window!=="undefined"?window:globalThis);
