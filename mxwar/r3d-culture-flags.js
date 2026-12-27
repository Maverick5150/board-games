/* MOTOCROSS WAR 3D - THE STATES' FLAGS (the CEO 2026-12-27: "Every track has its own culture": the state's colours). Each place flies its own state's flag beside the stars and stripes: on tall poles at the
   start, over the fans' camps (r3d-camp.js) and in the stadiums' stands (r3d-culture.js). The flags are drawn here from their public designs, simplified so that they read from 30 m: the fields, the
   stripes, the shapes and the colours of each; no seal is drawn in detail (a seal is a small round picture on the flag, as it looks from the stands). No company, no logo, no person's face.
   stateOf(key) -> "CA" | ... | null (a key of venues.js); stateFlag(x, st, r, yr) paints the flag of st into r = [x0, y0, x1, y1] on a 2D context (design units; yr: Minnesota and Utah changed theirs in 2024). */
const PI=Math.PI;
/* where each real place is (venues.js keys; the stadiums are r3d-culture.js's own) */
const ST={pala:"CA",hangtown:"CA",glenhelen:"CA",saddleback:"CA",carlsbad:"CA",thunder:"CO",highpoint:"PA",steelcity:"PA",redbud:"MI",southwick:"MA",springcreek:"MN",washougal:"WA",unadilla:"NY",broome:"NY",
  budds:"MD",ironman:"IN",muddycreek:"TN",kenworthy:"OH",gatorback:"FL",sunshine:"FL",freestone:"TX",lakewhitney:"TX",roadatlanta:"GA",miller:"UT"};
export function stateOf(key){ return ST[key]||null; }
export const HAS={CA:1,CO:1,PA:1,MI:1,MA:1,MN:1,WA:1,NY:1,MD:1,IN:1,TN:1,TX:1,AZ:1,FL:1,UT:1,GA:1,MO:1};
export function stateFlag(x,st,r,yr){ if(!HAS[st]) return false; const x0=r[0], y0=r[1], w=r[2]-r[0], h=r[3]-r[1], cx=x0+w/2, cy=y0+h/2;
  const R=(c,a,b,ww,hh)=>{ x.fillStyle=c; x.fillRect(a,b,ww,hh); }, E=(c,a,b,rx,ry)=>{ x.fillStyle=c; x.beginPath(); x.ellipse(a,b,Math.max(0.3,rx),Math.max(0.3,ry),0,0,7); x.fill(); },
    star=(c,a,b,ro,n,ri)=>{ n=n||5; ri=ri||ro*0.42; x.fillStyle=c; x.beginPath(); for(let i=0;i<n*2;i++){ const t=-PI/2+i*PI/n, q=i%2?ri:ro; i?x.lineTo(a+Math.cos(t)*q,b+Math.sin(t)*q):x.moveTo(a+Math.cos(t)*q,b+Math.sin(t)*q); } x.closePath(); x.fill(); },
    T=(t,a,b,s,c)=>{ x.font="900 "+s+"px Arial,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillStyle=c; x.fillText(t,a,b,w*0.92); },
    poly=(c,P)=>{ x.fillStyle=c; x.beginPath(); P.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1])); x.closePath(); x.fill(); },
    /* a coat of arms as it reads from afar: a shield, two supporters, a bird on top, a ribbon */
    arms=(sh,sup,top,rib)=>{ const s=h*0.5; if(sup){ E(sup,cx-s*0.52,cy+s*0.02,s*0.15,s*0.36); E(sup,cx+s*0.52,cy+s*0.02,s*0.15,s*0.36); E(sup,cx-s*0.5,cy-s*0.38,s*0.09,s*0.1); E(sup,cx+s*0.5,cy-s*0.38,s*0.09,s*0.1); }
      poly(sh[0],[[cx-s*0.3,cy-s*0.32],[cx+s*0.3,cy-s*0.32],[cx+s*0.3,cy+s*0.08],[cx,cy+s*0.4],[cx-s*0.3,cy+s*0.08]]); R(sh[1],cx-s*0.3,cy-s*0.06,s*0.6,s*0.12); E(sh[2]||sh[1],cx,cy-s*0.14,s*0.1,s*0.08);
      if(top){ E(top,cx,cy-s*0.5,s*0.11,s*0.09); poly(top,[[cx-s*0.36,cy-s*0.58],[cx,cy-s*0.46],[cx+s*0.36,cy-s*0.58],[cx+s*0.1,cy-s*0.42],[cx-s*0.1,cy-s*0.42]]); }
      if(rib){ R(rib,cx-s*0.62,cy+s*0.5,s*1.24,s*0.13); } };
  x.save(); x.beginPath(); x.rect(x0,y0,w,h); x.clip();
  switch(st){
  case "CA": R("#f3f1ea",x0,y0,w,h); R("#b3191f",x0,y0+h*0.83,w,h*0.17); star("#b3191f",x0+w*0.1,y0+h*0.15,h*0.08); E("#4a7a32",cx,y0+h*0.62,w*0.3,h*0.035);
    { const b="#4b2d1a", bx=cx+w*0.02, by=y0+h*0.45; E(b,bx,by,w*0.17,h*0.1); E(b,bx-w*0.06,by-h*0.055,w*0.085,h*0.075); E(b,bx-w*0.19,by+h*0.005,h*0.07,h*0.058); E(b,bx-w*0.245,by+h*0.02,h*0.042,h*0.03); E(b,bx-w*0.175,by-h*0.06,h*0.022,h*0.022); E(b,bx+w*0.165,by-h*0.03,h*0.025,h*0.02);   /* (the grizzly walks toward the pole: the hump of its shoulders, its head low) */
      for(const a of [-0.13,-0.07,0.07,0.125]) R(b,bx+w*a-h*0.03,by+h*0.03,h*0.06,h*0.15); }
    T("CALIFORNIA REPUBLIC",cx,y0+h*0.74,h*0.1,"#3a2616"); break;
  case "CO": R("#1d3f8f",x0,y0,w,h); R("#f2f2ee",x0,y0+h/3,w,h/3); x.strokeStyle="#c8202c"; x.lineWidth=h*0.17; x.beginPath(); x.arc(x0+w*0.42,cy,h*0.27,PI*0.22,PI*1.78); x.stroke(); E("#f2c230",x0+w*0.42,cy,h*0.165,h*0.165); break;
  case "NY": R("#1d2d6a",x0,y0,w,h); arms(["#8ab4d8","#e8c560","#f1c232"],"#d8c8a2","#6b4a2a","#efe9da"); break;
  case "PA": R("#1d3a82",x0,y0,w,h); arms(["#e2c76a","#3e6fae","#e2c76a"],"#17171a","#6b4a2a","#e8d9b0"); break;
  case "MI": R("#1d3478",x0,y0,w,h); arms(["#7fb0dc","#3d6a3a","#f1c232"],"#7a5232","#6b4a2a","#b8262c"); break;
  case "MA": R("#f3f1ea",x0,y0,w,h); { const s=h*0.5; poly("#1f3b7a",[[cx-s*0.36,cy-s*0.42],[cx+s*0.36,cy-s*0.42],[cx+s*0.36,cy+s*0.12],[cx,cy+s*0.5],[cx-s*0.36,cy+s*0.12]]); E("#e2b43a",cx,cy-s*0.12,s*0.07,s*0.07); R("#e2b43a",cx-s*0.06,cy-s*0.05,s*0.12,s*0.34); star("#f3f1ea",cx-s*0.22,cy-s*0.28,s*0.08); R("#1f3b7a",cx-s*0.06,cy-s*0.82,s*0.1,s*0.36); R("#1f3b7a",cx-s*0.66,cy+s*0.6,s*1.32,s*0.14); } break;
  case "MN": if((yr||2026)>=2024){ R("#56b6e0",x0,y0,w,h); poly("#0b2a59",[[x0,y0],[x0+w*0.28,y0],[x0+w*0.44,cy],[x0+w*0.28,y0+h],[x0,y0+h]]); star("#f3f1ea",x0+w*0.17,cy,h*0.16,8,h*0.07); }
    else { R("#2a3f9a",x0,y0,w,h); E("#f3f1ea",cx,cy,h*0.3,h*0.3); E("#c8a24a",cx,cy,h*0.24,h*0.24); E("#6a9a4a",cx,cy+h*0.04,h*0.2,h*0.15); E("#d8c8a2",cx,cy-h*0.05,h*0.12,h*0.09); for(let i=0;i<10;i++){ const t=i/10*PI*2; E(i%2?"#c8202c":"#f1c232",cx+Math.cos(t)*h*0.3,cy+Math.sin(t)*h*0.3,h*0.035,h*0.035); } } break;
  case "WA": R("#0b5a3a",x0,y0,w,h); E("#d9b440",cx,cy,h*0.34,h*0.34); E("#efe3b8",cx,cy,h*0.26,h*0.26); E("#3a4a3a",cx,cy+h*0.02,h*0.12,h*0.17); E("#d8c8a8",cx,cy-h*0.06,h*0.065,h*0.08); break;
  case "MD": { const q=(a,b,cal)=>{ const qx=x0+a*w/2, qy=y0+b*h/2, qw=w/2, qh=h/2; if(cal){ for(let i=0;i<6;i++) R(i%2?"#17171a":"#e6a822",qx+i*qw/6,qy,qw/6+0.3,qh); x.save(); x.beginPath(); x.moveTo(qx,qy); x.lineTo(qx+qw*0.26,qy); x.lineTo(qx+qw,qy+qh*0.74); x.lineTo(qx+qw,qy+qh); x.lineTo(qx+qw*0.74,qy+qh); x.lineTo(qx,qy+qh*0.26); x.closePath(); x.clip(); for(let i=0;i<6;i++) R(i%2?"#e6a822":"#17171a",qx+i*qw/6,qy,qw/6+0.3,qh); x.restore(); }
      else { const hw=qw/2, hh=qh/2; for(let j=0;j<2;j++) for(let i=0;i<2;i++){ const red=(i+j)%2===1; R(red?"#c11d2c":"#f3f1ea",qx+i*hw,qy+j*hh,hw+0.3,hh+0.3); R(red?"#f3f1ea":"#c11d2c",qx+i*hw+(i?0:hw*0.8),qy+j*hh,hw*0.2,hh+0.3); R(red?"#f3f1ea":"#c11d2c",qx+i*hw,qy+j*hh+(j?0:hh*0.8),hw+0.3,hh*0.2); } } };
    q(0,0,true); q(1,0,false); q(0,1,false); q(1,1,true); } break;
  case "IN": R("#1d3478",x0,y0,w,h); { const tx=cx, ty=cy+h*0.06; R("#e8b723",tx-h*0.025,ty-h*0.08,h*0.05,h*0.3); poly("#e8b723",[[tx-h*0.07,ty-h*0.1],[tx+h*0.07,ty-h*0.1],[tx+h*0.02,ty-h*0.02],[tx-h*0.02,ty-h*0.02]]); poly("#e8b723",[[tx,ty-h*0.26],[tx+h*0.05,ty-h*0.12],[tx-h*0.05,ty-h*0.12]]);
      for(let i=0;i<13;i++){ const t=PI*1.05+i/12*PI*0.9; star("#e8b723",tx+Math.cos(t)*h*0.34,ty+Math.sin(t)*h*0.3+h*0.02,h*0.035); } for(let i=0;i<5;i++){ const t=PI*1.2+i/4*PI*0.6; star("#e8b723",tx+Math.cos(t)*h*0.2,ty+Math.sin(t)*h*0.17,h*0.033); } star("#e8b723",tx,ty-h*0.33,h*0.06); T("INDIANA",tx,y0+h*0.1,h*0.1,"#e8b723"); } break;
  case "TN": R("#c8202c",x0,y0,w,h); R("#f3f1ea",x0+w*0.88,y0,w*0.02,h); R("#1d3478",x0+w*0.9,y0,w*0.1,h); E("#f3f1ea",cx-w*0.04,cy,h*0.27,h*0.27); E("#1d3478",cx-w*0.04,cy,h*0.24,h*0.24); for(let i=0;i<3;i++){ const t=-PI/2+i*PI*2/3; star("#f3f1ea",cx-w*0.04+Math.cos(t)*h*0.12,cy+Math.sin(t)*h*0.12,h*0.07); } break;
  case "TX": R("#f3f1ea",x0,y0,w,h); R("#bf1f35",x0,cy,w,h/2); R("#1d3478",x0,y0,w/3,h); star("#f3f1ea",x0+w/6,cy,h*0.2); break;
  case "AZ": R("#1d3478",x0,y0,w,h); for(let i=0;i<13;i++){ const a0=PI+i/13*PI, a1=PI+(i+1)/13*PI; x.fillStyle=i%2?"#e8b723":"#c8202c"; x.beginPath(); x.moveTo(cx,cy); x.arc(cx,cy,w,a0,a1); x.closePath(); x.fill(); } star("#c8642c",cx,cy,h*0.2); break;
  case "FL": R("#f3f1ea",x0,y0,w,h); x.strokeStyle="#c8202c"; x.lineWidth=h*0.16; x.beginPath(); x.moveTo(x0,y0); x.lineTo(x0+w,y0+h); x.moveTo(x0+w,y0); x.lineTo(x0,y0+h); x.stroke(); E("#e8d9a0",cx,cy,h*0.17,h*0.17); E("#4a7aa8",cx,cy+h*0.04,h*0.12,h*0.08); break;
  case "UT": if((yr||2026)>=2024){ R("#1d2d5a",x0,y0,w,h*0.42); R("#f3f1ea",x0,y0+h*0.42,w,h*0.3); R("#b8402c",x0,y0+h*0.72,w,h*0.28); poly("#f3f1ea",[[x0,y0+h*0.44],[x0+w*0.18,y0+h*0.3],[x0+w*0.3,y0+h*0.4],[x0+w*0.5,y0+h*0.24],[x0+w*0.7,y0+h*0.4],[x0+w*0.82,y0+h*0.3],[x0+w,y0+h*0.44]]);
      const hx=h*0.2; poly("#1d2d5a",[0,1,2,3,4,5].map(i=>[cx+Math.cos(i*PI/3)*hx,cy+Math.sin(i*PI/3)*hx])); E("#e8b723",cx,cy+h*0.03,h*0.08,h*0.1); star("#e8b723",cx,cy-h*0.1,h*0.05); }
    else { R("#1d3478",x0,y0,w,h); E("#e8c560",cx,cy,h*0.3,h*0.3); E("#3a5a8a",cx,cy,h*0.24,h*0.24); E("#e8b723",cx,cy+h*0.04,h*0.1,h*0.1); E("#6b4a2a",cx,cy-h*0.2,h*0.12,h*0.06); } break;
  case "GA": R("#c8202c",x0,y0,w,h/3); R("#f3f1ea",x0,y0+h/3,w,h/3); R("#c8202c",x0,y0+2*h/3,w,h/3); R("#1d3478",x0,y0,h*0.66,h*0.66); E("#e8c560",x0+h*0.33,y0+h*0.33,h*0.16,h*0.16); for(let i=0;i<13;i++){ const t=i/13*PI*2; E("#f3f1ea",x0+h*0.33+Math.cos(t)*h*0.24,y0+h*0.33+Math.sin(t)*h*0.24,h*0.025,h*0.025); } break;
  case "MO": R("#c8202c",x0,y0,w,h/3); R("#f3f1ea",x0,y0+h/3,w,h/3); R("#1d3478",x0,y0+2*h/3,w,h/3); E("#1d3478",cx,cy,h*0.22,h*0.22); E("#e8c560",cx,cy,h*0.17,h*0.17); E("#7a5232",cx-h*0.24,cy,h*0.06,h*0.13); E("#7a5232",cx+h*0.24,cy,h*0.06,h*0.13); break;
  }
  x.restore(); return true; }
/* the flags fans wave in the stadiums (r3d-culture.js) besides their state's: the stars and stripes, the chequered flag of racing, and the flags of the home countries of the riders of the race who come from abroad
   (riderlore.js homes: Australia, Germany, France, the Netherlands, South Africa). worldFlag(x, code, r) paints "US" | "CHK" | "AU" | "DE" | "FR" | "NL" | "ZA" into r = [x0, y0, x1, y1]; false for another code. */
export function worldFlag(x,code,r){ const x0=r[0], y0=r[1], w=r[2]-r[0], h=r[3]-r[1];
  const R=(c,a,b,ww,hh)=>{ x.fillStyle=c; x.fillRect(a,b,ww,hh); }, P=(c,pts)=>{ x.fillStyle=c; x.beginPath(); pts.forEach((p,i)=>i?x.lineTo(x0+p[0]*w,y0+p[1]*h):x.moveTo(x0+p[0]*w,y0+p[1]*h)); x.closePath(); x.fill(); },
    star=(c,a,b,ro,n)=>{ const ri=ro*(n===7?0.5:0.42); x.fillStyle=c; x.beginPath(); for(let i=0;i<n*2;i++){ const t=-PI/2+i*PI/n, q=i%2?ri:ro; i?x.lineTo(a+Math.cos(t)*q,b+Math.sin(t)*q):x.moveTo(a+Math.cos(t)*q,b+Math.sin(t)*q); } x.closePath(); x.fill(); };
  x.save(); x.beginPath(); x.rect(x0,y0,w,h); x.clip();
  switch(code){
  case "US": for(let i=0;i<13;i++) R(i%2?"#f4f2ee":"#b8202e",x0,y0+i*h/13,w,h/13+0.5); R("#23305e",x0,y0,w*0.42,h*7/13); for(let j=0;j<5;j++) for(let i=0;i<6;i++) R("#f4f2ee",x0+w*0.03+i*w*0.066,y0+h*0.04+j*h*0.1,Math.max(1,w*0.02),Math.max(1,w*0.02)); break;
  case "CHK": { const nx=8, ny=5; for(let j=0;j<ny;j++) for(let i=0;i<nx;i++) R((i+j)%2?"#f4f2ee":"#141416",x0+i*w/nx,y0+j*h/ny,w/nx+0.5,h/ny+0.5); } break;
  case "DE": R("#141416",x0,y0,w,h/3+0.5); R("#d8141c",x0,y0+h/3,w,h/3+0.5); R("#f6c814",x0,y0+2*h/3,w,h/3); break;
  case "FR": R("#1a4aa0",x0,y0,w/3+0.5,h); R("#f4f2ee",x0+w/3,y0,w/3+0.5,h); R("#e23a3a",x0+2*w/3,y0,w/3,h); break;
  case "NL": R("#ae1c28",x0,y0,w,h/3+0.5); R("#f4f2ee",x0,y0+h/3,w,h/3+0.5); R("#21468b",x0,y0+2*h/3,w,h/3); break;
  case "AU": { R("#14286e",x0,y0,w,h); const cw=w*0.5, ch=h*0.5;   /* the Union Jack in the canton, the Commonwealth star under it, the Southern Cross in the fly */
    x.save(); x.beginPath(); x.rect(x0,y0,cw,ch); x.clip(); x.lineCap="butt";
    const ln=(c,lw,a,b,cc,d)=>{ x.strokeStyle=c; x.lineWidth=lw; x.beginPath(); x.moveTo(a,b); x.lineTo(cc,d); x.stroke(); };
    ln("#f4f2ee",ch*0.2,x0,y0,x0+cw,y0+ch); ln("#f4f2ee",ch*0.2,x0+cw,y0,x0,y0+ch); ln("#cc1b2b",ch*0.07,x0,y0,x0+cw,y0+ch); ln("#cc1b2b",ch*0.07,x0+cw,y0,x0,y0+ch);
    R("#f4f2ee",x0,y0+ch*0.4,cw,ch*0.2); R("#f4f2ee",x0+cw*0.43,y0,cw*0.14,ch); R("#cc1b2b",x0,y0+ch*0.44,cw,ch*0.12); R("#cc1b2b",x0+cw*0.46,y0,cw*0.08,ch); x.restore();
    star("#f4f2ee",x0+w*0.25,y0+h*0.75,h*0.13,7); star("#f4f2ee",x0+w*0.75,y0+h*0.84,h*0.08,7); star("#f4f2ee",x0+w*0.62,y0+h*0.45,h*0.08,7); star("#f4f2ee",x0+w*0.75,y0+h*0.17,h*0.08,7); star("#f4f2ee",x0+w*0.87,y0+h*0.39,h*0.08,7); star("#f4f2ee",x0+w*0.81,y0+h*0.55,h*0.045,5); } break;
  case "ZA": R("#e03c31",x0,y0,w,h/2); R("#1c2f8c",x0,y0+h/2,w,h/2);   /* red over blue, the green Y bordered white, the black triangle bordered gold */
    P("#f4f2ee",[[0,0],[0.18,0],[0.5,0.33],[1,0.33],[1,0.67],[0.5,0.67],[0.18,1],[0,1]]); P("#0a7a4a",[[0,0.07],[0.11,0],[0.46,0.4],[1,0.4],[1,0.6],[0.46,0.6],[0.11,1],[0,0.93]]);
    P("#f2b51c",[[0,0.14],[0.38,0.5],[0,0.86]]); P("#141416",[[0,0.22],[0.3,0.5],[0,0.78]]); break;
  default: x.restore(); return false; }
  x.restore(); return true; }
const RNGf=a=>()=>{ a=(Math.imul(a,1664525)+1013904223)>>>0; return a/4294967296; };
/* cloth, not a sheet of tin: the folds of a flag in the wind, soft light and dark bands across it (the fresh eyes: "flat stickers, no shading in folds") */
export function folds(x,r,seed){ const w=r[2]-r[0], h=r[3]-r[1], q=RNGf(seed||5), f=2.6+q()*1.4, ph=q()*6.3; x.save(); x.beginPath(); x.rect(r[0],r[1],w,h); x.clip();
  for(let i=0;i<w;i+=1){ const u=i/w, a=Math.sin((u*f+ph)*6.2832)*(0.3+0.7*u), sl=h*0.18*Math.sin(u*3+ph); x.fillStyle=a<0?"rgba(0,0,0,"+(-a*0.2).toFixed(3)+")":"rgba(255,255,255,"+(a*0.1).toFixed(3)+")"; x.beginPath(); x.moveTo(r[0]+i,r[1]); x.lineTo(r[0]+i+1.2,r[1]); x.lineTo(r[0]+i+1.2+sl,r[3]); x.lineTo(r[0]+i+sl,r[3]); x.fill(); }
  x.restore(); }
