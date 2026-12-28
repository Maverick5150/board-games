/* MOTOCROSS WAR 3D - THE STADIUM'S BAKED PICTURES (package 11, owner: stadium): the pictures that are drawn ONCE in code and put on the simple shapes of the bowl (r3d-stadium-bowl.js):
   wallTex     - the wall round the floor (package 13, the art director's verdicts 3 and 5): one strip of 8 panels of 2.94 m side by side, 2048 px (87 px a metre, on every tier: the Fire TV keeps it
                 whole, userData.fullSize, r3d-quality.js fitTextures), four rows the bowl lays each on its own quads in its own seeded order: the boards (1.1 m), dark cloths (1.0 m), a dark parapet with a
                 steel cap (1.1 m; panel WALL.open has an opening), and above the wall THE PEOPLE ON THE RAIL: upper bodies of the people studio's folk (r3d-folk-sets.js), their forearms on the rail,
                 cut out against the stands behind them (they were eggs on coloured rectangles, drawn half size on the TV);
   paintBoards - the boards: real board layouts with the round's own words (the city, the round, three riders of the night in their team colours, HOLESHOT, WHOOPS, MAIN EVENT, the date), the letters
                 Barlow Condensed (assets/fonts, its licence beside it); the old seasons painted on planks;
   suiteTex    - the glass of the suites: dark glass, every third box warm, never two neighbours alike (48 m per repeat);
   glowBake    - the sprite sheet of the lamps: a wide soft glow, a six-pointed star, a beam of haze (three tiles, 256 px each).
   Original art, no logo, no brand, no company, nothing of war. Pure canvas drawing, nothing per frame: the wall is drawn again ONCE when the folk's sheets and the font have come. ES module. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {canvas,tex,rngf,getAniso,sstep} from "./r3d-util.js";
import {crispMark} from "./r3d-crisp.js";   /* (crystal clear surfaces: the wall's picture filtered for flat viewing angles) */
import {FOLK} from "./r3d-folk-sets.js";
const THREE=THREE_NS, GL=typeof window!=="undefined"?window:globalThis;
const FONT="'Arial Black', Impact, 'Helvetica Neue', Arial, system-ui, sans-serif";
const BF="'MXW Board', 'MXW Barlow Condensed', 'Arial Narrow', 'Roboto Condensed', Arial, sans-serif";

/* the wall strip: rows from the dirt up (metres: m; pixels: px), in the canvas from the top: the people 0-80 (the rail RAIL px down; under it a band of the parapet's dark that is never seen: it keeps
   the small mipmaps of the parapet whole), the parapet 80-120, the cloths 120-168, the boards 168-264. v: the rows' edges in the texture (0 = the boards' foot); peo: the people's quad, from 3.09 to 4.0 m,
   inset: it stands that far behind the wall's face (the wall hides them below the rail); light: their light in the bowl (vertex colour: the first rows of the stands' level, measured on the TV's frame);
   lightB: the boards' light at their foot and top (on the TV's film: a ground of 0.6 shows at 0.3, white at 0.7); foot: the boards reach that far down into the dirt (no lit seam at their foot) */
const PXM=2048/23.5, RAIL=70, PH0=80, PH1=96, PH2=87, PH3=96, WH=PH0+PH1+PH2+PH3;
export const WALL={m:[1.1,1.0,1.1],top:3.2,rep:23.5,panels:8,open:5,px:[PH3,PH2,PH1,PH0],v:[0,PH3/WH,(PH3+PH2)/WH,(PH3+PH2+PH1)/WH,1],peo:[3.2-(PH0-RAIL)/PXM,3.2+RAIL/PXM],inset:0.1,light:0.19,lightB:[0.15,0.175],lightU:0.8,foot:0.2};

/* ---------------- the letters and the sheets: fetched once a page (the font), once a build (the folk: 10 MB decoded, let go when the wall is drawn) ---------------- */
let FONTP=null;
function boardFont(){ if(FONTP) return FONTP; FONTP=Promise.resolve(false);
  try{ if(GL.FontFace&&GL.document&&GL.document.fonts){ const f=new GL.FontFace("MXW Board","url("+new URL("./assets/fonts/barlowcondensed-700-latin.woff2",import.meta.url).href+") format('woff2')",{weight:"700"});
    FONTP=f.load().then(ff=>{ GL.document.fonts.add(ff); return true; },()=>false); } }catch(e){}
  return FONTP; }
if(GL.document) boardFont();
function image(file){ return new Promise(res=>{ if(!GL.Image){ res(null); return; } const im=new GL.Image(); let n=0; const go=()=>{ im.src=new URL("./"+file,import.meta.url).href; };
  im.onload=()=>{ (im.decode?im.decode():Promise.resolve()).then(()=>res(im),()=>res(im)); }; im.onerror=()=>{ if(n<3) setTimeout(go,[1500,4000,9000][n++]); else res(null); }; go(); }); }

/* ---------------- what the boards say ---------------- */
/* the round's own words (never the venue: its name is often a company's): the city, the round's number, three riders of the night (the best of the season among the entry: their names, numbers and team
   colours, MXWar.Art), the class, the date; from the season's data on the page (window.MXWarData), else the plain words of the sport */
const MON=["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
function boardInfo(look,year){
  const I={city:"",round:0,riders:[],cls:"",date:"",series:"sx",year:(look&&look.year||year)|0};
  if(!look) return I;
  I.city=String(look.city||"").toUpperCase(); const dm=/^(\d{4})-(\d\d)-(\d\d)/.exec(look.date||""); if(dm) I.date=MON[(+dm[2]+11)%12]+" "+(+dm[3]);
  const D=GL.MXWarData; if(D) for(const k in D){ const S=D[k]; if(!S||S.year!==I.year||S.series==="mx"||!S.rounds) continue;
    const r=S.rounds.filter(r=>r&&r.date===look.date&&String(r.city||"")===String(look.city||""))[0]; if(!r) continue;
    I.round=r.n|0; I.cls=String(S.cls||""); I.series=S.series||"sx"; const rs=(r.entry||[]).map(i=>S.riders&&S.riders[i]).filter(x=>x&&x.name); rs.sort((a,b)=>(a.pos||999)-(b.pos||999)); I.riders=rs.slice(0,7); break; }
  return I; }
/* the round's own number for the wall's dice (the city, the date, the year): every venue lays its boards and its people in its own order */
export function wallSeed(look){ let h=2166136261>>>0; const t=look?[look.city||"",look.date||"",look.year||"",look.venue?String(look.venue).length:0].join("|"):""; for(let i=0;i<t.length;i++){ h^=t.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; }
/* a word on a board: fitted to maxW (squeezed a little first, then smaller), centred on its capitals, a slight lean (o: font, wt, sp letter spacing, skew, align, stroke [colour, width]) */
function word(x,txt,cx,cy,size,fill,maxW,o){ o=o||{}; const f=o.font||BF, wt=o.wt||"700"; x.save(); x.font=wt+" "+size+"px "+f; if(o.sp) try{ x.letterSpacing=o.sp+"px"; }catch(e){}
  let w=x.measureText(txt).width, sx=1; if(maxW&&w>maxW){ sx=Math.max(0.84,maxW/w); if(w*sx>maxW){ size*=maxW/(w*sx); x.font=wt+" "+size+"px "+f; } }
  x.translate(cx,cy+size*0.355); x.transform(sx,0,-(o.skew||0),1,0,0); x.textAlign=o.align||"center"; x.textBaseline="alphabetic";
  if(o.stroke){ x.lineJoin="round"; x.lineWidth=o.stroke[1]; x.strokeStyle=o.stroke[0]; x.strokeText(txt,0,0); } x.fillStyle=fill; x.fillText(txt,0,0); x.restore(); }
const grad=(x,a,b)=>{ const g=x.createLinearGradient(0,0,0,96); g.addColorStop(0,a); g.addColorStop(1,b); x.fillStyle=g; x.fillRect(0,0,256,96); };
const checker=(x,y,s,a,b)=>{ for(let i=0;i<256/s;i++){ x.fillStyle=i%2?a:b; x.fillRect(i*s,y,s,s); } };
const mkCol=bike=>{ const A=GL.MXWar&&GL.MXWar.Art, c=A&&A.mk?A.mk(bike):null; return c&&c[0]?c:["#4a4d57","#f0f1f3"]; };
/* a team's colour as a board's ground: the deep ones (a Yamaha's blue, a GasGas's red) brought up to a light of 0.16 in their own hue, the colour as strong as it was, then a little white if that is not enough
   (on the board wall they were holes of 0.07 on the TV among grounds of 0.3) */
const lift=(hex,mL)=>{ let h=String(hex||"").replace("#",""); if(h.length===3) h=h[0]+h[0]+h[1]+h[1]+h[2]+h[2]; if(h.length!==6) return hex;
  const c=[0,2,4].map(i=>{ const v=parseInt(h.substr(i,2),16)/255; return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4); }), L=0.2126*c[0]+0.7152*c[1]+0.0722*c[2]; if(!(L<mL)) return hex;
  const k=Math.min(mL/Math.max(L,1e-4),1/Math.max(c[0],c[1],c[2],1e-4)); let d=c.map(v=>v*k); const L2=L*k; if(L2<mL){ const t=(mL-L2)/(1-L2); d=d.map(v=>v+t*(1-v)); }
  return "#"+d.map(v=>{ const s=v<=0.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-0.055; return ("0"+Math.round(Math.max(0,Math.min(1,s))*255).toString(16)).slice(-2); }).join(""); };
const split=nm=>{ const s=String(nm||"").trim().split(/\s+/); return s.length>1?[s[0],s.slice(1).join(" ")]:["",s[0]||""]; };
const sport=I=>I.series==="smx"?"SUPERMOTOCROSS":"SUPERCROSS";
/* today's boards (each panel 256 x 96 = 2.94 x 1.10 m; a half board 128 x 96): light grounds and white letters, or dark letters on white and gold; a rider's board in his team's own colour. The boards'
   light in the bowl is low (the TV's film lifts the middle tones to the double): a ground of 0.6 here shows at 0.3 there, the white letters at 0.7, as the broadcast's blue wall of boards (0.21 / 0.32 / 0.63).
   Their white is a little under paper white (the brightest of the TV's frame stays near 0.7) */
const INK="#e6e6e3";
const inkOf=c=>c&&!/^#f{6}$/i.test(c)&&!/^#fff$/i.test(c)?c:INK;
function riderHalf(x,r,k){
  if(!r){ const w=[["TRIPLES","#232428","#efc95e"],["RHYTHM",INK,"#5b8be4"],["FINISH","#1d1e22","#dddcd6"],["BERMS",INK,"#4f9a58"],["SAND","#232428","#e2b46a"],["STEP-UP",INK,"#7a62c4"],["RUTS",INK,"#c0563c"]][k%7];
    x.fillStyle=w[2]; x.fillRect(0,0,128,96); word(x,w[0],64,46,40,w[1],112,{skew:0.12}); x.fillStyle=w[1]; x.fillRect(14,76,100,3); return; }
  const c0=mkCol(r.bike), cg=lift(c0[0],0.16), ink=inkOf(c0[1]), nm=split(r.name), num=r.num!=null&&r.num!==""?String(r.num):"", lt=c0[0]==="#f2f4f8"||c0[0]==="#e6dcc0";
  x.fillStyle=cg; x.fillRect(0,0,128,96); x.fillStyle="rgba(0,0,0,0.10)"; x.fillRect(0,64,128,32);
  x.fillStyle=lt?lift(ink,0.16):"#ebeae6"; x.beginPath(); x.moveTo(0,0); x.lineTo(46,0); x.lineTo(36,96); x.lineTo(0,96); x.fill();   /* (a white team: the number block in its second colour; near black read as a gap between two boards) */
  if(num) word(x,num,21,48,num.length>2?22:num.length>1?32:40,lt?INK:cg,34,{skew:0.12});
  if(nm[0]) word(x,nm[0].toUpperCase(),84,24,15,ink,76,{skew:0.12,sp:1});
  word(x,nm[1].toUpperCase(),84,57,30,ink,80,{skew:0.12}); }
function cityBoard(x,I){ grad(x,"#6d9cf0","#5b88dc");
  if(I.round){ x.fillStyle="#efc962"; x.fillRect(12,14,62,68); word(x,"ROUND",43,28,16,"#2a210c",54,{sp:1}); word(x,String(I.round),43,59,44,"#2a210c",56); }
  const cx=I.round?165:128, mw=I.round?166:228; word(x,I.city||sport(I),cx,42,(I.city||"").length>9?42:54,INK,mw,{skew:0.1}); if(I.city) word(x,sport(I),cx,79,15,"#dfe7fb",mw,{sp:3}); }
function holeshotBoard(x){ grad(x,"#dcdcd8","#cfcec8"); checker(x,0,12,"#1d1e22","#dcdcd8"); checker(x,84,12,"#dcdcd8","#1d1e22"); word(x,"HOLESHOT",128,48,56,"#1d1e22",226,{skew:0.12}); }
function whoopsBoard(x){ grad(x,"#ec5a52","#d8443e"); x.fillStyle="#b8322e"; x.beginPath(); x.moveTo(0,96); for(let i=0;i<8;i++) x.quadraticCurveTo(i*32+16,70,i*32+32,96); x.fill(); word(x,"WHOOPS",128,40,56,INK,222,{skew:0.12}); }
function mainBoard(x,I){ grad(x,"#f0c560","#e2b14a"); x.strokeStyle="#2a2210"; x.lineWidth=3; x.strokeRect(7,7,242,82); if(I.cls) word(x,I.cls,128,23,14,"#2a2210",120,{sp:3}); word(x,"MAIN EVENT",128,56,44,"#1d1e22",222,{skew:0.1}); }
function dateHalf(x,I){ x.fillStyle="#5d8de6"; x.fillRect(0,0,128,96); if(I.date){ word(x,I.date,64,40,40,INK,110,{skew:0.12}); if(I.year) word(x,String(I.year),64,78,14,"#dfe7fb",80,{sp:3}); } else word(x,"RACE DAY",64,48,30,INK,112,{skew:0.12}); }
const half=(a,b)=>x=>{ x.save(); a(x); x.restore(); x.save(); x.translate(128,0); b(x); x.restore(); };
/* the old seasons (before 1998): plywood planks with painted words, no lean, a heavier letter */
function plank(x,bg,R){ x.fillStyle=bg; x.fillRect(0,0,256,96); for(let j=1;j<4;j++){ x.fillStyle="rgba(0,0,0,0.22)"; x.fillRect(0,j*24-1,256,1.5); x.fillStyle="rgba(255,255,255,0.06)"; x.fillRect(0,j*24+0.5,256,1); }
  for(let i=0;i<24;i++){ x.fillStyle="rgba(0,0,0,"+(0.03+R()*0.05).toFixed(3)+")"; x.fillRect(R()*256,R()*96,8+R()*40,1); } }
const OW={font:FONT,wt:"900"};
function oldRider(x,r,k,R){ const bg=["#e2b53e","#ebe6d8","#2d2d33"][k%3], ink=k%3===2?"#e7c04a":"#17171b"; plank(x,bg,R);
  if(!r){ word(x,["TABLETOP","STADIUM","FINISH"][k%3],128,48,40,ink,224,OW); return; }
  const c=mkCol(r.bike), nm=split(r.name), num=r.num!=null&&r.num!==""?String(r.num):""; x.fillStyle=c[0]; x.fillRect(0,80,256,10);
  if(num){ x.fillStyle=ink; x.beginPath(); x.arc(42,42,30,0,7); x.fill(); word(x,num,42,42,num.length>2?24:34,bg,50,OW); }
  word(x,nm[1].toUpperCase(),num?160:128,40,34,ink,num?172:228,OW); if(nm[0]) word(x,nm[0].toUpperCase(),num?160:128,68,15,ink,150,{font:FONT,wt:"900",sp:2}); }
/* paint the 8 panels (PW x PH each, the speedway's strip too: r3d-stadium-art.js boardsTex): today four whole boards (the city and the round, HOLESHOT, WHOOPS, MAIN EVENT) and four pairs of half
   boards (seven riders of the night and the date), the old seasons eight planks; in the round's own order (wallSeed). Each board: a dark top edge (the frame: the row above never shows through it),
   its joints, the roost on it and the dirt caked on its foot */
export function paintBoards(x,PW,PH,year,look,R,I){
  I=I||boardInfo(look,year); R=R||rngf(515); const rd=I.riders, old=!!year&&year<1998, RS=rngf(1+(wallSeed(look)%99991));
  const mix=A=>{ for(let i=A.length-1;i>0;i--){ const j=(RS()*(i+1))|0, t=A[i]; A[i]=A[j]; A[j]=t; } return A; };
  let P, cut;
  if(old){ const W=[c=>{ plank(c,"#e6dfcc",R); if(I.round) word(c,"ROUND "+I.round,128,20,15,"#17171b",160,{font:FONT,wt:"900",sp:2}); word(c,I.city||sport(I),128,55,40,"#b3271f",228,OW); },
      c=>{ plank(c,"#2d4c8f",R); word(c,sport(I),128,48,36,"#f2efe6",228,OW); },c=>{ plank(c,"#ece8dc",R); word(c,"HOLESHOT",128,44,40,"#17171b",224,OW); c.fillStyle="#b3271f"; c.fillRect(30,70,196,6); },
      c=>{ plank(c,"#b32b23",R); word(c,"WHOOPS",128,48,44,"#f2efe6",224,OW); },c=>{ plank(c,"#e6dfcc",R); word(c,"MAIN EVENT",128,48,38,"#24427e",228,OW); }];
    P=mix(W.concat([0,1,2].map(k=>c=>oldRider(c,rd[k],k,R)))); cut=[]; }
  else { const F=mix([c=>cityBoard(c,I),c=>holeshotBoard(c),c=>whoopsBoard(c),c=>mainBoard(c,I)]);
    const H=[0,1,2,3,4,5,6].map(k=>c=>riderHalf(c,rd[k],k)); H.push(c=>dateHalf(c,I)); const HP=mix([0,1,2,3]).map(k=>half(H[k*2],H[k*2+1]));
    P=[]; for(let k=0;k<4;k++){ P.push(F[k]); P.push(HP[k]); } cut=[1,3,5,7]; }
  for(let k=0;k<8;k++){ x.save(); x.beginPath(); x.rect(k*PW,0,PW,PH); x.clip(); x.translate(k*PW,0); x.scale(PW/256,PH/96); P[k](x); x.restore(); }
  /* the dirt: specks thrown up (most of them low), a crust on the bottom 20 to 30 cm, darkest at the foot */
  const sx=PW/256, sy=PH/96;
  x.fillStyle=old?"#2a1d12":"#17120d"; for(let i=0,n=old?170:110;i<n;i++){ const s=0.6+R()*R()*2.4; x.globalAlpha=0.2+R()*0.45; x.fillRect(R()*PW*8,PH*(1-R()*R()),s*(1+R()*2)*sx,s*sy); } x.globalAlpha=1;
  { const ph=[R()*6.3,R()*6.3,R()*6.3], hx=i=>{ const u=i/sx; return (15+5*Math.sin(u*0.019+ph[0])+3.5*Math.sin(u*0.061+ph[1])+2*Math.sin(u*0.17+ph[2]))*sy; };   /* (a crust, its top edge wandering smoothly) */
    x.beginPath(); x.moveTo(0,PH); for(let i=0;i<=PW*8;i+=2) x.lineTo(i,PH-hx(i)); x.lineTo(PW*8,PH); x.closePath();
    const g=x.createLinearGradient(0,PH-27*sy,0,PH); g.addColorStop(0,"rgba(62,44,29,0.22)"); g.addColorStop(0.45,"rgba(56,40,26,0.62)"); g.addColorStop(1,"rgba(30,21,14,0.96)"); x.fillStyle=g; x.fill();
    for(let i=0;i<220;i++){ const cx=R()*PW*8, cy=PH-hx(cx)-(R()*R()*14-3)*sy, rx=(1+R()*3.2)*sx, ry=rx*(0.5+R()*0.5); x.fillStyle="rgba("+(R()<0.5?"70,50,32":"34,24,15")+","+(0.3+R()*0.5).toFixed(2)+")"; x.beginPath(); x.ellipse(cx,cy,rx,ry,0,0,7); x.fill(); } }   /* (clods flung on it, most of them at its edge) */
  x.fillStyle="#1a140e"; x.fillRect(0,PH-2*sy,PW*8,2*sy);
  /* the frame along the top, the joints (a dark gap, a lit edge), between the half boards too */
  x.fillStyle="#141519"; x.fillRect(0,0,PW*8,Math.max(2,3*sy));
  for(let k=0;k<8;k++){ const jx=k*PW; x.fillStyle="rgba(8,8,10,0.85)"; x.fillRect(jx,0,Math.max(1.5,3*sx),PH); x.fillStyle="rgba(255,255,255,0.10)"; x.fillRect(jx+Math.max(1.5,3*sx),0,Math.max(1,sx),PH); }
  for(const k of cut){ const jx=k*PW+PW/2; x.fillStyle="rgba(8,8,10,0.8)"; x.fillRect(jx-sx,0,Math.max(1.5,2.5*sx),PH); } }

/* ---------------- the rows above the boards ---------------- */
/* the tarps (drawn on 88 units, the row is 48 px for 1.0 m): black tarps tied on the wall, 1.2-2.6 m each, their folds and ties; two of the eight panels carry a printed one, the city and the sport,
   its letters as light as the boards' are in the bowl (this row is lit at 0.8, the boards at 0.17: a letter of 0.39 here is a board's white). No pale words: they read as ghosts */
function cloths(x,R,I){
  const base=["#15171d","#121419","#17161a","#111519","#16181c"], splits=[[256],[128,128],[100,156],[156,100],[88,168],[168,88],[120,136],[136,120]];
  for(let pn=0;pn<8;pn++){ let px=pn*256; const pr=pn===1||pn===6;
    if(pr){ x.fillStyle="#101216"; x.fillRect(px,0,256,88); x.fillStyle="#172440"; x.fillRect(px+10,14,236,60);
      word(x,pn===1?(I.city||sport(I)):sport(I),px+128,40,34,"#4d5057",212,{skew:0.1}); x.fillStyle="#33405a"; x.fillRect(px+22,62,212,2);
      x.fillStyle="#050608"; for(const gx of [px+14,px+128,px+242]){ x.beginPath(); x.arc(gx,11,2,0,7); x.fill(); } x.fillStyle="rgba(0,0,0,0.45)"; x.fillRect(px+254,0,2,88); continue; }
    for(const w of splits[(pn*5+3)%8]){ const col=base[(R()*base.length)|0], g=x.createLinearGradient(0,0,0,88); g.addColorStop(0,col); g.addColorStop(1,"#0a0b0e");
      x.fillStyle=g; x.fillRect(px,0,w-3,88);
      for(let f=0;f<5;f++){ const fx=px+w*(0.1+0.2*f)+R()*8; x.fillStyle="rgba(255,255,255,"+(0.02+R()*0.025).toFixed(3)+")"; x.fillRect(fx,0,3+R()*5,88); x.fillStyle="rgba(0,0,0,0.22)"; x.fillRect(fx+5,0,4+R()*6,88); }   /* the folds */
      x.fillStyle="#050608"; for(const gx of [px+7,px+w-12]){ x.beginPath(); x.arc(gx,5,2.2,0,7); x.fill(); }   /* the ties */
      x.fillStyle="rgba(0,0,0,0.5)"; x.fillRect(px+w-3,0,3,88); px+=w; } }
  x.fillStyle="#0b0c0f"; x.fillRect(0,80,2048,8); }   /* (the tarps' foot: dark, over the boards' frame) */
/* the parapet (drawn on 96 units, the row is 40 px for 1.1 m): painted concrete, lighter under the cap where the lamps reach, its joints with their bolts, stains running down, a kick of dark paint at
   its foot, the steel cap on top (the rail the people lean on). The aisles (where nobody stands, the bowl leaves them free) are wall like the rest: a hole there read as missing geometry */
function parapet(x,R){
  let g=x.createLinearGradient(0,0,0,96); g.addColorStop(0,"#272a32"); g.addColorStop(0.5,"#1d2027"); g.addColorStop(1,"#15161b"); x.fillStyle=g; x.fillRect(0,0,2048,96);
  for(let i=0;i<900;i++){ x.fillStyle=R()<0.5?"rgba(255,255,255,0.025)":"rgba(0,0,0,0.07)"; x.fillRect(R()*2048,10+R()*86,1+R()*3,1+R()*2); }   /* the grain of the paint */
  for(let i=0;i<40;i++){ const sx=R()*2048, sw=3+R()*10, sh=14+R()*50; const sg=x.createLinearGradient(0,10,0,10+sh); sg.addColorStop(0,"rgba(0,0,0,0.16)"); sg.addColorStop(1,"rgba(0,0,0,0)"); x.fillStyle=sg; x.fillRect(sx,10,sw,sh); }   /* stains */
  for(let b=0;b<2048;b+=128){ x.fillStyle="rgba(0,0,0,0.42)"; x.fillRect(b,10,2,86); x.fillStyle="rgba(255,255,255,0.05)"; x.fillRect(b+2,10,1,86); x.fillStyle="rgba(0,0,0,0.5)"; for(const by of [24,74]){ x.fillRect(b-5,by,3,3); x.fillRect(b+4,by,3,3); } }
  x.fillStyle="#121317"; x.fillRect(0,84,2048,12);   /* the kick at its foot */
  for(let k=0;k<2;k++){ const px=k*1024+300+((R()*400)|0); x.globalAlpha=0.55; word(x,"NO CLIMBING",px,46,13,"#5d616b",120,{sp:2}); x.globalAlpha=1; }   /* (a faded stencil twice in 23.5 m: a number would read the same all round) */
  x.fillStyle="#30343e"; x.fillRect(0,0,2048,7); x.fillStyle="rgba(205,212,230,0.30)"; x.fillRect(0,0,2048,1.6); x.fillStyle="rgba(0,0,0,0.45)"; x.fillRect(0,7,2048,3); }

/* ---------------- the people on the rail ---------------- */
/* who stands where: per panel [who (the folk's id), metres from the panel's left edge, the pose (0 idle, 1 film, 2 react: the folk's slots from the front), his forearms on the rail ("b": both,
   "l"/"r": one, painted), a child (stands on the bottom rail), the pose before 2008 (nobody holds a phone up: -1 = not there), its forearms]. 23 people, each once: knots of two to four, a few alone,
   empty stretches; four lean on both arms, three on one (seven in a row with clasped hands read as a jury box); no straight pointing arms, no stick arms in the air (the review's stiff ones) */
const RAILP=[
  [["ron",0.55,0,"b"],["kim",1.10,1,"",0,-1],["walt",2.35,0,""]],
  [["earl",0.45,0,"l"],["rosa",0.98,1,""],["max",1.45,0,"",1],["marcus",2.45,0,""]],
  [["jess",0.60,0,""],["dan",1.16,1,"",0,0,""],["gus",2.30,0,"b"]],
  [["shane",0.70,0,""],["carl",1.80,0,"r"]],
  [["barb",0.50,0,""],["nina",1.03,0,"b"],["ava",1.48,0,"",1],["ken",1.96,0,""]],
  [["cody",1.25,0,""],["lena",2.30,1,"",0,0,""]],
  [["tyler",0.55,0,"",0,-1],["mia",1.06,1,"",0,-1],["jay",2.30,1,"",0,0,"l"]],
  [["vince",0.80,0,""],["frank",1.42,0,"b"]]];
/* the cloth's colours (r3d-people.js PAL_TOP, PAL_BOT, linear: dull, washed): tops in three classes of 8, trousers in three of 5 */
const PT=[[0.050,0.064,0.102],[0.15,0.15,0.145],[0.085,0.090,0.050],[0.038,0.038,0.041],[0.15,0.065,0.045],[0.19,0.14,0.055],[0.065,0.110,0.115],[0.22,0.205,0.18],
  [0.055,0.056,0.060],[0.040,0.052,0.092],[0.052,0.082,0.052],[0.13,0.13,0.13],[0.080,0.050,0.030],[0.095,0.060,0.040],[0.18,0.135,0.085],[0.030,0.030,0.033],
  [0.032,0.044,0.080],[0.070,0.080,0.045],[0.028,0.028,0.031],[0.060,0.062,0.066],[0.040,0.066,0.058],[0.17,0.075,0.032],[0.055,0.075,0.120],[0.085,0.060,0.042]];
const PB=[[0.075,0.105,0.17],[0.038,0.048,0.078],[0.032,0.032,0.035],[0.11,0.14,0.19],[0.10,0.10,0.105],[0.17,0.14,0.095],[0.19,0.175,0.145],[0.090,0.090,0.055],[0.044,0.053,0.084],[0.050,0.050,0.052],
  [0.030,0.030,0.032],[0.050,0.050,0.054],[0.036,0.046,0.075],[0.11,0.11,0.11],[0.050,0.055,0.035]];
const S2L=new Float32Array(256); for(let i=0;i<256;i++){ const c=i/255; S2L[i]=c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4); }
const L2S=new Uint8Array(4097); for(let i=0;i<=4096;i++){ const c=i/4096; L2S[i]=Math.round(255*(c<=0.0031308?c*12.92:1.055*Math.pow(c,1/2.4)-0.055)); }
const enc=v=>L2S[v<=0?0:v>=1?4096:(v*4096+0.5)|0], css=(c,k)=>"rgb("+enc(c[0]*k)+","+enc(c[1]*k)+","+enc(c[2]*k)+")";
const rrect=(a,x,y,w,h,r)=>{ a.beginPath(); a.moveTo(x+r,y); a.lineTo(x+w-r,y); a.quadraticCurveTo(x+w,y,x+w,y+r); a.lineTo(x+w,y+h-r); a.quadraticCurveTo(x+w,y+h,x+w-r,y+h); a.lineTo(x+r,y+h); a.quadraticCurveTo(x,y+h,x,y+h-r); a.lineTo(x,y+r); a.quadraticCurveTo(x,y,x+r,y); };
/* one of the folk on the rail: figure f of the near sheet from the top of his head down to 6 cm under the rail (the rail a fraction rf of his height h above his feet: his hips, a little higher for one
   who leans on it, a child's chest), the cloth dyed by the
   folk's own rule (r3d-people.js: the shading of the white cloth times the colour, tops and trousers apart), at 87 px a metre, centred at cx, mirrored or not. arms "b": his forearms lie on the rail,
   painted from the elbows in (the sleeve as it is just above the rail, or the bare arm), the hands near the middle, their shade on his chest */
function railFolk(x,im,nm,T,f,cx,h,rf,arms,mir,top,bot){
  const o=f*16, W=im.width, H=im.height, sx0=T[o]*W, sx1=T[o+2]*W, syT=T[o+3]*H, syF=T[o+1]*H, x0=T[o+8], x1=T[o+9], y0=T[o+10], y1=T[o+11], spm=(syF-syT)/(y1-y0);
  const railM=rf*h, cutM=railM-0.06, sCut=syF-(cutM-y0)*spm, fw=(x1-x0)*PXM, fh=(y1-cutM)*PXM, dw=Math.ceil(fw)+1, dh=Math.ceil(fh)+1; if(dw<4||dh<4) return;
  const c1=canvas(dw,dh), a=c1.getContext("2d"), kn=nm.width/W, c2=canvas(dw,dh), b=c2.getContext("2d"); a.imageSmoothingQuality=b.imageSmoothingQuality="high";
  a.drawImage(im,sx0,syT,sx1-sx0,sCut-syT,0,0,fw,fh); b.drawImage(nm,sx0*kn,syT*kn,(sx1-sx0)*kn,(sCut-syT)*kn,0,0,fw,fh);
  const A=a.getImageData(0,0,dw,dh), d=A.data, nd=b.getImageData(0,0,dw,dh).data, sk=[];
  for(let i=0;i<d.length;i+=4){ if(!d[i+3]) continue; let r=S2L[d[i]], g=S2L[d[i+1]], bl=S2L[d[i+2]]; const cw=nd[i+3]/255;
    if(cw>0.004){ const s=sstep(0.3,0.7,nd[i+2]/255), k=(0.2126*r+0.7152*g+0.0722*bl)*2; r+=((top[0]+(bot[0]-top[0])*s)*k-r)*cw; g+=((top[1]+(bot[1]-top[1])*s)*k-g)*cw; bl+=((top[2]+(bot[2]-top[2])*s)*k-bl)*cw; }
    else if(d[i+3]>200&&r>g&&g>bl&&r>0.02&&(r-bl)>0.25*r) sk.push(r,g,bl);   /* (the bare skin and the hair: the hands take the lighter half) */
    d[i]=enc(r); d[i+1]=enc(g); d[i+2]=enc(bl); }
  a.putImageData(A,0,0);
  const yR=(y1-railM)*PXM;
  if(arms){ const row=Math.round(yR-3); let xl=-1, xr=-1; if(row>=0&&row<dh) for(let i=0;i<dw;i++) if(d[(row*dw+i)*4+3]>140){ if(xl<0) xl=i; xr=i; }
    if(xl>=0&&xr-xl>0.2*PXM){ const n=sk.length/3, L=[]; for(let i=0;i<n;i++) L.push(sk[i*3]*0.2126+sk[i*3+1]*0.7152+sk[i*3+2]*0.0722); const md=L.slice().sort((p,q)=>p-q)[n>>1]||0; let sr=0,sg=0,sb=0,sn=0;
      for(let i=0;i<n;i++) if(L[i]>=md){ sr+=sk[i*3]; sg+=sk[i*3+1]; sb+=sk[i*3+2]; sn++; } const skin=sn?[sr/sn,sg/sn,sb/sn]:[0.30,0.20,0.14];
      const t=0.047*h*PXM, hw=0.05*h*PXM, mid=(xl+xr)/2;
      const arm=(ex,dir)=>{ const len=Math.max(hw,Math.abs(mid-ex)+1); let ar=0, ag=0, ab=0, an=0; for(let yy=Math.round(yR-0.1*PXM);yy<=row;yy++) for(let dx=2;dx<=6;dx++){ const px=Math.round(ex+dir*dx); if(yy<0||px<0||px>=dw) continue; const q=(yy*dw+px)*4; if(d[q+3]>200){ ar+=S2L[d[q]]; ag+=S2L[d[q+1]]; ab+=S2L[d[q+2]]; an++; } }
        const cl=an?[ar/an,ag/an,ab/an]:skin, fx=dir>0?ex:ex-len, y=yR-t;   /* (the sleeve or the bare arm: as he is just above the rail) */
        a.fillStyle="rgba(0,0,0,0.16)"; a.fillRect(fx+(dir>0?2:0),y-1.5,len-2,1.5);
        let g=a.createLinearGradient(0,y,0,yR); g.addColorStop(0,css(cl,1.55)); g.addColorStop(0.35,css(cl,1.05)); g.addColorStop(1,css(cl,0.5)); a.fillStyle=g; rrect(a,fx,y,len,t,t*0.45); a.fill();
        const hx=dir>0?mid-hw+1:mid-1; g=a.createLinearGradient(0,y,0,yR); g.addColorStop(0,css(skin,1.35)); g.addColorStop(1,css(skin,0.62)); a.fillStyle=g; rrect(a,hx,y-0.4,hw,t+0.2,t*0.45); a.fill(); };   /* (the hands clasped in the middle) */
      if(arms!=="r") arm(xl+1,1); if(arms!=="l") arm(xr-1,-1); } }
  x.save(); x.translate(cx,RAIL-yR); if(mir) x.scale(-1,1); x.drawImage(c1,x0*PXM,0); x.restore(); }
/* the row of them (the people's row of the strip, above the band): each panel clipped to itself, so the bowl can lay the panels in any order */
function railRow(x,im,nm,F,year,R,ws){
  const T=F.T, by={}, noPh=!!year&&year<2008; F.P.forEach(p=>{ by[p.id]=p; }); let lt=-1, lb=-1;
  const RS=rngf(31+(ws||0)%7919), PO=[0,1,2,3,4,5,6,7]; for(let i=7;i>0;i--){ const j=(RS()*(i+1))|0, t=PO[i]; PO[i]=PO[j]; PO[j]=t; }   /* (each venue its own order of the eight knots, and its own shirts) */
  for(let pn=0;pn<8;pn++){ x.save(); x.beginPath(); x.rect(pn*256,0,256,RAIL+3); x.clip();
    for(const q of RAILP[PO[pn]]){ const p=by[q[0]]; if(!p||p.umb||p.sit) continue; let arms=q[3], f=p.slots[q[2]];
      if(noPh&&T[f*16+14]>0.5){ if(q[5]==null||q[5]<0) continue; arms=q[6]||""; f=p.slots[q[5]]; if(T[f*16+14]>0.5) continue; }
      let tt=0, bb=0; for(let k=0;k<6;k++){ tt=(R()*8)|0; if(tt!==lt) break; } for(let k=0;k<6;k++){ bb=(R()*5)|0; if(bb!==lb) break; } lt=tt; lb=bb;
      railFolk(x,im,nm,T,f,pn*256+q[1]*PXM,p.h||1.75,q[4]?0.62:arms?0.65:0.6,arms,R()<0.35,PT[Math.min(2,p.tc|0)*8+tt],PB[Math.min(2,p.bc|0)*5+bb]); }
    x.restore(); } }

/* the light of the rows above the boards, baked into them: the bowl lays the boards, the tarps and the parapet as one quad (one scale, 87 px a metre), its light rising from the boards' foot to the cap
   (WALL.lightB, a straight line); the tarps and the parapet had their own quad at 0.8 (WALL.lightU), so their texels are raised by 0.8 over that line (in linear light, at load, once) */
function upperLight(x){
  const y0=PH0, n=PH1+PH2, id=x.getImageData(0,y0,2048,n), d=id.data, L=WALL.lightB, toL=new Float32Array(256), lut=new Uint8ClampedArray(256);
  for(let i=0;i<256;i++){ const c=i/255; toL[i]=c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4); }
  for(let r=0;r<n;r++){ const y=(WH-y0-r-0.5)/(PH1+PH2+PH3)*WALL.top, f=WALL.lightU/(L[0]+(L[1]-L[0])*y/WALL.m[0]);
    for(let i=0;i<256;i++){ const v=Math.min(1,toL[i]*f); lut[i]=255*(v<=0.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-0.055); }
    for(let o=r*2048*4,e=o+2048*4;o<e;o+=4){ d[o]=lut[d[o]]; d[o+1]=lut[d[o+1]]; d[o+2]=lut[d[o+2]]; } }
  x.putImageData(id,0,y0); }
/* the wall strip (look: the round, for its words, its year and its people; lo: kept for the callers, every tier draws the same) */
export function wallTex(lo,look,year){
  year=(look&&look.year||year)|0; const I=boardInfo(look,year), c=canvas(2048,WH), x=c.getContext("2d");
  const F=look&&(look.rain||(look.wet||0)>=0.6||look.weather==="rain")&&FOLK.rain?FOLK.rain:FOLK.modern;   /* (the same rule as the folk of the outdoor tracks, r3d-people.js setFor) */
  const WS=wallSeed(look), draw=ppl=>{ x.clearRect(0,0,2048,WH); const R=rngf(9137);
    x.save(); x.translate(0,WH-PH3); paintBoards(x,256,PH3,year,look,rngf(515),I); x.restore();
    x.save(); x.translate(0,PH0+PH1); x.beginPath(); x.rect(0,0,2048,PH2); x.clip(); x.scale(1,PH2/88); cloths(x,R,I); x.restore();
    x.save(); x.translate(0,PH0); x.beginPath(); x.rect(0,0,2048,PH1); x.clip(); x.scale(1,PH1/96); parapet(x,R); x.restore();
    upperLight(x);
    x.fillStyle="#131418"; x.fillRect(0,RAIL+3,2048,PH0-RAIL-3);
    if(ppl) railRow(x,ppl[0],ppl[1],F,year,rngf(7717+WS%997),WS); };
  draw(null);
  const t=tex(c,true); t.anisotropy=getAniso(); t.wrapS=THREE.RepeatWrapping; t.wrapT=THREE.ClampToEdgeWrapping; t.userData.fullSize=true;   /* (the TV keeps it whole: the people and the letters at their size) */ crispMark(t);
  let dead=false; t.addEventListener("dispose",()=>{ dead=true; });
  Promise.all([boardFont(),image(F.near),image(F.nearN)]).then(r=>{ if(dead) return; try{ draw(r[1]&&r[2]?[r[1],r[2]]:null); t.needsUpdate=true; }catch(e){} });   /* (the wall again, once: the letters and the people) */
  return t;
}

/* the glass of the suites: 12 boxes in 48 m (4 m each; the Fire TV 6 boxes in 24 m, so that its 512 px keep a person's head and shoulders in every lit box: the tier shrinks a bigger picture to 512, r3d-quality.js fitTextures).
   Dark glass #12161c, every third box warm #ffcf8f at about 40 %, never two neighbours with the same light. userData.rep: the metres of one repeat */
/* the suites' strip: 18 boxes of 4 m in six groups of three; the bowl lays the groups in a seeded order (never the same twice in a row) */
export const SUITES={bays:18,groups:6,bay:4};
export function suiteTex(lo){
  const nB=SUITES.bays, W=lo?512:2048, H=lo?64:128, c=canvas(W,H), x=c.getContext("2d"), R=rngf(6107); x.scale(W/2048,H/128);   /* (review 2: the TV's 6 boxes in 24 m lined up as a string of lamps: 12 boxes in 48 m on every tier, drawn at the TV's own 512 px) */
  const bw=2048/nB, y0=18, y1=108;
  x.fillStyle="#0a0c10"; x.fillRect(0,0,2048,128);
  /* package 11, reviews 3 and 4: six groups of three boxes (12 m each), laid round the bowl in a seeded order (r3d-stadium-bowl.js), one box in three lit and every lit room its own:
     the old 48 m strip with its four lit boxes came round again and again, a string of beads. 0 and 5 dark glass (the reflection one way or the other), 4 blinds with a screen's glow,
     1 a lit room: its brightness, its light, a screen, how many people (ROOM) */
  const plan=[1,0,5, 0,1,4, 5,0,1, 0,4,5, 1,0,1, 4,1,0], ROOM=[{k:0.52,t:[255,200,128],sc:0,np:3},{k:0.30,t:[255,196,124],sc:1,np:2},{k:0.48,t:[255,214,150],sc:0,np:2},
    {k:0.40,t:[236,232,220],sc:0,np:3},{k:0.22,t:[255,190,118],sc:0,np:1},{k:0.42,t:[250,206,150],sc:2,np:4}]; let room=0;   /* (review 2: the lit ones at gaps of 3, 2, 2 and 1 box, not one every third box like a string of lamps) */   /* every third box warm (1 warm, 3 a little dimmer), between them two kinds of dark glass that take turns, so no two neighbours are alike: 0 dark glass #12161c with a reflection, 4 dark glass with drawn blinds and a faint screen */
  for(let b=0;b<nB;b++){ const bx=b*bw, kind=plan[b], wx=bx+9, ww=bw-18;
    if(kind===0||kind===5){ const g=x.createLinearGradient(0,y0,0,y1); g.addColorStop(0,"#161b24"); g.addColorStop(0.45,"#12161c"); g.addColorStop(1,"#0b0e13"); x.fillStyle=g; x.fillRect(wx,y0,ww,y1-y0);
      x.fillStyle="rgba(120,150,200,"+(kind===5?0.07:0.10)+")"; x.beginPath(); if(kind===0){ x.moveTo(wx,y0); x.lineTo(wx+ww*0.38,y0); x.lineTo(wx+ww*0.1,y1); x.lineTo(wx,y1); } else { x.moveTo(wx+ww,y0); x.lineTo(wx+ww*0.55,y0); x.lineTo(wx+ww*0.8,y1); x.lineTo(wx+ww,y1); } x.fill();   /* a faint reflection in the glass */
      x.fillStyle="#1d222c"; for(let m=1;m<4;m++) x.fillRect(wx+ww*m/4-1,y0,2.5,y1-y0); x.fillRect(wx,y0+(y1-y0)*0.62,ww,2); }   /* the mullions and the rail inside: the glass is never one flat colour */
    else if(kind===4){ x.fillStyle="#0e1116"; x.fillRect(wx,y0,ww,y1-y0); x.fillStyle="rgba(60,70,90,0.35)"; for(let s=y0+4;s<y1;s+=7) x.fillRect(wx,s,ww,2);   /* blinds */
      const sx=wx+ww*(0.15+R()*0.5); x.fillStyle="rgba(90,130,190,0.22)"; x.fillRect(sx,y0+30,ww*0.22,16); }   /* the cold light of a screen through them */
    else { const RM=ROOM[room++%ROOM.length], k=RM.k*(0.94+R()*0.12), tone=RM.t, C=(f,al)=>"rgba("+(tone[0]*k*f|0)+","+(tone[1]*k*f|0)+","+(tone[2]*k*f|0)+","+(al==null?1:al)+")";
      /* a lit box is a room: the back wall lit from the ceiling, three spots, maybe a screen, people at the front over the counter, a sheen on the glass and a mullion (it was a blank cream card in the long lenses) */
      const g=x.createLinearGradient(0,y0,0,y1); g.addColorStop(0,C(1.3)); g.addColorStop(0.35,C(1.0)); g.addColorStop(0.75,C(0.62)); g.addColorStop(1,C(0.35)); x.fillStyle=g; x.fillRect(wx,y0,ww,y1-y0);
      for(let q=0;q<3;q++){ const sx=wx+ww*(0.18+0.32*q)+(R()-0.5)*8, gg=x.createRadialGradient(sx,y0+3,0,sx,y0+3,26); gg.addColorStop(0,"rgba(255,226,178,"+(0.38+0.2*k).toFixed(2)+")"); gg.addColorStop(1,"rgba(255,222,170,0)"); x.fillStyle=gg; x.fillRect(sx-26,y0,52,30); }
      if(RM.sc){ const sw2=ww*(RM.sc===2?0.42:0.2), sx=wx+ww*(0.12+R()*(0.8-sw2/ww)); x.fillStyle="rgba(20,22,30,0.9)"; x.fillRect(sx-1,y0+15,sw2+2,RM.sc===2?22:15); x.fillStyle="rgba(110,160,225,"+(RM.sc===2?0.75:0.6)+")"; x.fillRect(sx,y0+16,sw2,RM.sc===2?20:13); }
      for(let p=0,np=RM.np;p<np;p++){ const px=wx+ww*(0.08+R()*0.84), h=40+R()*12, top=y1-26-h*0.42+R()*4; x.fillStyle="rgba(16,12,14,0.92)"; x.beginPath(); x.ellipse(px,top,h*0.1,h*0.12,0,0,7); x.fill(); x.beginPath(); x.ellipse(px,top+h*0.3,h*0.2,h*0.2,0,Math.PI,0); x.fill(); x.fillRect(px-h*0.2,top+h*0.3,h*0.4,h*0.3); }
      x.fillStyle="#120f10"; x.fillRect(wx,y1-26,ww,26); x.fillStyle=C(0.9,0.5); x.fillRect(wx,y1-27,ww,1.5);
      x.fillStyle="rgba(255,255,255,0.05)"; x.beginPath(); x.moveTo(wx+ww*0.55,y0); x.lineTo(wx+ww*0.8,y0); x.lineTo(wx+ww*0.5,y1); x.lineTo(wx+ww*0.25,y1); x.fill();
      x.fillStyle="rgba(14,16,21,0.9)"; x.fillRect(wx+ww*0.5-1.5,y0,3,y1-y0); }
    x.fillStyle="#0e1015"; x.fillRect(bx-4,y0-3,8,y1-y0+6); }   /* the posts */
  x.fillStyle="#1b1d24"; x.fillRect(0,y1,2048,128-y1); x.fillStyle="rgba(150,158,180,0.22)"; x.fillRect(0,y1,2048,2); x.fillStyle="#0f1116"; x.fillRect(0,0,2048,y0-3);
  const t=tex(c,true); t.anisotropy=getAniso(); t.wrapS=THREE.RepeatWrapping; t.wrapT=THREE.ClampToEdgeWrapping; t.userData.rep=nB*SUITES.bay; return t;
}

/* the sprite sheet of the lamps, six tiles of 256 px side by side: 0 the wide glow of a bank (and of a bulb), 1 a six-pointed star, 2 a cone of haze (the bank at the bottom, v 0), 3 a puff of smoke and dust,
   4 a broad even veil (the air under the roof), 5 a line of twelve step lights up an aisle (only its middle 8 px column is read: a thin sprite keeps its dots in the small mipmaps). White: the instance colour tints it. userData.lin: the sprites' shader writes the colour as it is and the blending multiplies it by the alpha once, so a tile's
   alpha IS the share of the light it gives at that place (r3d-stadium-bowl.js glowSprites). Made once a page, pixel by pixel; every tile is 0 along its border (no bleeding into the next one in the small mipmaps). */
let SHEET=null;
export function glowBake(){
  if(SHEET) return SHEET;
  const S=256, N=7, c=canvas(S*N,S), x=c.getContext("2d"), id=x.createImageData(S*N,S), d=id.data, R=rngf(4049);
  const put=(tile,i,j,a)=>{ const p=(j*S*N+tile*S+i)*4; d[p]=255; d[p+1]=255; d[p+2]=255; d[p+3]=Math.max(0,Math.min(255,Math.round(a*255))); };
  /* a value noise for the smoke (tiles round its own 256 px) */
  const G=32, gv=new Float32Array(G*G); for(let k=0;k<G*G;k++) gv[k]=R();
  const vn=(u,v,f)=>{ const X=u*f, Y=v*f, i0=Math.floor(X), j0=Math.floor(Y), fx=X-i0, fy=Y-j0, sx=fx*fx*(3-2*fx), sy=fy*fy*(3-2*fy), m=n=>((n%f)+f)%f, g=(i,j)=>gv[(m(j)%G)*G+(m(i)%G)];
    const a=g(i0,j0)+(g(i0+1,j0)-g(i0,j0))*sx, b=g(i0,j0+1)+(g(i0+1,j0+1)-g(i0,j0+1))*sx; return a+(b-a)*sy; };
  for(let j=0;j<S;j++) for(let i=0;i<S;i++){
    const u=(i+0.5)/S, v=1-(j+0.5)/S, px=u*2-1, py=v*2-1, r=Math.hypot(px,py);
    /* 0: the glow as a lens sees it in haze: a sharp hot core, a bloom about twice the bank's size and a thin veil that runs out at the edge (the veil was half of it: many of them lifted the whole sky to grey) */
    put(0,i,j,r>=1?0:(0.38*Math.exp(-r/0.045)+0.30*Math.exp(-r/0.2)+0.32*Math.pow(1-r,1.5))*(1-sstep(0.88,1,r)));   /* (package 11, review 3: more of the glow out at three to six times the bank, so it reads as a soft glow many times the lamp) */
    /* 1: the star: three thin rays through the middle at 60 degrees (a six-pointed star) with a faint wider sheen, fading to the edge, and a small hot core */
    { let s=0; for(let k=0;k<3;k++){ const an=k*Math.PI/3+0.12, ca=Math.cos(an), sa=Math.sin(an), along=Math.abs(px*ca+py*sa), across=Math.abs(-px*sa+py*ca)*S/2, len=k===0?1.0:0.86;
        if(along<len) s=Math.max(s,(Math.exp(-across*across/(2*2.4*2.4))+0.25*Math.exp(-across*across/(2*8*8)))*Math.pow(1-along/len,2.4)); }   /* (short rays: long spikes looked like a filter) */
      const core=r<0.14?Math.pow(1-r/0.14,2):0; put(1,i,j,Math.min(1,s*0.85+core)); }
    /* 2: the cone of haze: soft across (u), brightest just below the bank (v 0) and gone at the far end; a soft start so it never begins with an edge */
    { const ac=Math.exp(-(px/0.45)*(px/0.45))*Math.max(0,1-px*px), t=Math.min(1,v/0.08), al=Math.pow(1-v,1.6)*t*t*(3-2*t); put(2,i,j,ac*al*1.25); }   /* (review 2: the cones read as hard grey slabs where their far end cut into the stands: softer at the sides, little left at the far end) */
    /* 3: a puff of smoke and dust: soft round, its inside gently torn by the noise */
    { const n=0.55*vn(u,v,4)+0.30*vn(u+0.37,v+0.61,8)+0.15*vn(u+0.11,v+0.83,16), m=r>=1?0:Math.pow(1-r*r,2.0), k=Math.min(1,Math.max(0,(n-0.25)/0.5)); put(3,i,j,m*(0.25+0.75*k*k*(3-2*k))); }
    /* 4: the veil: broad and even, soft to its edge */
    put(4,i,j,r>=1?0:Math.pow(1-r*r,1.5));
    /* 5: the step lights: twelve small dots up the middle column (8 px wide, soft across), none at the ends */
    { const dx=i+0.5-S/2; let s=0; if(Math.abs(dx)<4.5) for(let k=0;k<12;k++){ const dv=(v-(k+0.5)/12)*S; s=Math.max(s,Math.exp(-dv*dv/(2*2.4*2.4))); } put(5,i,j,s*Math.exp(-dx*dx/4)); }
    /* 6: the halo of a bank in the haze (package 11, review 5): one smooth slope from the middle to the edge, no core. The TV's film curve is applied to every sprite on its own
       and presses faint light down (about as its 1.55th power), so the slope is flatter here than the halo is to be seen: through the curve it reads as a glow 10 times the bank */
    put(6,i,j,r>=1?0:Math.pow(1-r,1.7)*(1-sstep(0.9,1,r)));
  }
  x.putImageData(id,0,0);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.userData.tiles=N; t.userData.lin=true; SHEET=t; return t;
}
