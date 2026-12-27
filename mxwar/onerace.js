/* Motocross War: ONE RACE (number 36 of his list; the CEO, 2026-12-26: "exhibition or just a single race"): one round of any season, picked by its track, raced alone with that round's real riders, laps and track.   MXWar.OneRace
   Shared by the solo page (game.js) and the Party TV (firestick/games/mxwar.js). The season is made as always with opts.one = the round's number (season.js): it starts at that round and is over after it: no title, no next round.
     OneRace.find(D, n) -> the round (the first one when n is not there)     OneRace.words(D, r) -> {name, sub, place}     OneRace.items(D) -> the list for BGUI.picker     OneRace.pic(D, n) -> the map of its track as an element */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
var MON="Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
function day(s){ var m=/^(\d{4})-(\d\d)-(\d\d)/.exec(String(s||"")); return m?MON[+m[2]-1]+" "+(+m[3])+", "+m[1]:String(s||""); }
function find(D,n){ var L=D&&D.rounds||[]; for(var i=0;i<L.length;i++) if(L[i].n===+n) return L[i]; return L[0]||null; }
function name(D,r){ var mx=D.series==="mx", f=function(x){ return mx?(x.venue||x.city||x.name||""):(x.city||x.venue||x.name||""); }, t=f(r), k=0, q=0; (D.rounds||[]).forEach(function(x){ if(f(x)===t){ k++; if(x.n<=r.n) q++; } }); return k>1?t+" "+q:t; }   /* Anaheim 1, Anaheim 2 */
function words(D,r){ var at=D.series==="mx"?[r.city,r.state].filter(Boolean).join(", "):r.venue||""; return {name:name(D,r),place:at,sub:["Round "+r.n+" of "+D.rounds.length,at,day(r.date)].filter(Boolean).join(" \u00b7 ")}; }
function items(D){ return D.rounds.map(function(r){ var w=words(D,r); return {id:String(r.n),name:w.name,meta:"Round "+r.n+(r.date?" \u00b7 "+day(r.date):""),desc:w.place||"",detail:r.winner?"Real winner: "+r.winner:""}; }); }
/* the course of that round seen from above, drawn as a picture of the place (the audit: "a flat brown drawing instead of a picture of the track"): a stadium floor under the lights with the stands round it, or a field with its tree line;
   the track as groomed dirt with dark berms, the jumps lit on their faces, the way of the race marked, the start gate and the finish. Plain SVG (gradients and patterns, no filters): cheap to paint on a Fire TV. */
var UID=0;
function map(D,r){
  var L=MX.Layouts, Co=MX.Course, si=null; if(!L||!L.startInfo||!Co) return ""; try{ si=L.startInfo(D.series,D.year,r.n,{venue:r.venue,city:r.city},D.series==="mx"?110:48); }catch(e){ si=null; } var C=si&&si.C; if(!C||!C.x) return "";
  var n=C.n, x0=1e9,x1=-1e9,y0=1e9,y1=-1e9, i, st=Math.max(1,Math.floor(n/420)), P=[]; for(i=0;i<n;i++){ x0=Math.min(x0,C.x[i]); x1=Math.max(x1,C.x[i]); y0=Math.min(y0,C.z[i]); y1=Math.max(y1,C.z[i]); }
  var out=D.series==="mx", W=400,H=300, MX_=out?40:52, MY=out?34:46, k=Math.min((W-2*MX_)/(x1-x0||1),(H-2*MY)/(y1-y0||1)), ox=(W-k*(x1-x0))/2-k*x0, oy=(H-k*(y1-y0))/2-k*y0, X=function(j){ return (ox+k*C.x[j]).toFixed(1); }, Y=function(j){ return (oy+k*C.z[j]).toFixed(1); };
  for(i=0;i<n;i+=st) P.push(X(i)+" "+Y(i)); var way="M"+P.join("L")+"Z", ds=C.L/n, J="", J2="";
  (C.arcs||[]).forEach(function(A){ var a=Math.floor(A.a/ds), b=Math.ceil(A.b/ds), q=[], q2=[]; for(var j=a;j<=b;j+=Math.max(1,Math.floor((b-a)/6))){ var jj=((j%n)+n)%n; q.push(X(jj)+" "+Y(jj)); q2.push((+X(jj)+1.6).toFixed(1)+" "+(+Y(jj)+2.2).toFixed(1)); } if(q.length>1){ J+="M"+q.join("L"); J2+="M"+q2.join("L"); } });
  var b0=Math.min(n-1,3), dx=C.x[b0]-C.x[0], dy=C.z[b0]-C.z[0], d=Math.hypot(dx,dy)||1, ux=-dy/d*10, uy=dx/d*10, fx=ox+k*C.x[0], fy=oy+k*C.z[0];
  var id="mxm"+(++UID), sd=((n*131+Math.round(C.L||0))|0)||7, rnd=function(){ sd=(sd*1103515245+12345)&0x7fffffff; return sd/0x7fffffff; }, o="";
  var wayW=out?9:11;
  if(out){
    var trees="", e, t, px, py, col=["#1b3616","#26491e","#16300f","#2f5a25"];
    for(i=0;i<120;i++){ t=i/120*4; var side=Math.floor(t), f=t-side, rx=0, ry=0; if(side===0){ rx=8+f*(W-16); ry=7+rnd()*14; } else if(side===1){ rx=W-7-rnd()*14; ry=8+f*(H-16); } else if(side===2){ rx=W-8-f*(W-16); ry=H-7-rnd()*14; } else { rx=7+rnd()*14; ry=H-8-f*(H-16); }
      trees+='<circle cx="'+rx.toFixed(1)+'" cy="'+(ry+2).toFixed(1)+'" r="'+(5+rnd()*5).toFixed(1)+'" fill="#0c1a08" opacity=".5"/><circle cx="'+rx.toFixed(1)+'" cy="'+ry.toFixed(1)+'" r="'+(4.5+rnd()*5).toFixed(1)+'" fill="'+col[Math.floor(rnd()*4)]+'"/>'; }
    o='<defs><radialGradient id="'+id+'g" cx="50%" cy="48%" r="75%"><stop offset="0" stop-color="#5d8f45"/><stop offset=".6" stop-color="#477a35"/><stop offset="1" stop-color="#2d5424"/></radialGradient>'+
      '<pattern id="'+id+'s" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><rect width="8" height="16" fill="#fff" opacity=".06"/></pattern>'+
      '<radialGradient id="'+id+'v" cx="50%" cy="50%" r="72%"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient></defs>'+
      '<rect width="'+W+'" height="'+H+'" rx="14" fill="url(#'+id+'g)"/><rect width="'+W+'" height="'+H+'" rx="14" fill="url(#'+id+'s)"/>'+
      '<ellipse cx="'+(W*.3)+'" cy="'+(H*.35)+'" rx="70" ry="38" fill="#7aa95a" opacity=".22"/><ellipse cx="'+(W*.72)+'" cy="'+(H*.66)+'" rx="84" ry="42" fill="#1f4318" opacity=".28"/>'+trees;
  } else {
    var crowd="";
    o='<defs><radialGradient id="'+id+'f" cx="50%" cy="50%" r="72%"><stop offset="0" stop-color="#9a714a"/><stop offset=".62" stop-color="#7a5636"/><stop offset="1" stop-color="#4f3521"/></radialGradient>'+
      '<pattern id="'+id+'c" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="1.8" cy="2" r="1.3" fill="#d9483b"/><circle cx="5.2" cy="2.4" r="1.2" fill="#e8c547"/><circle cx="3.2" cy="5.4" r="1.3" fill="#4a7bc4"/><circle cx="6" cy="6" r="1" fill="#eee"/></pattern>'+
      '<pattern id="'+id+'k" width="9" height="9" patternUnits="userSpaceOnUse"><rect x="1" y="2" width="1.4" height="1.2" fill="#000" opacity=".22"/><rect x="5.5" y="6" width="1.6" height="1.2" fill="#ffe7c2" opacity=".1"/><rect x="6" y="1" width="1.2" height="1.2" fill="#000" opacity=".16"/></pattern>'+
      '<radialGradient id="'+id+'l" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff6d8" stop-opacity=".6"/><stop offset="1" stop-color="#fff6d8" stop-opacity="0"/></radialGradient>'+
      '<radialGradient id="'+id+'v" cx="50%" cy="50%" r="72%"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient></defs>'+
      '<rect width="'+W+'" height="'+H+'" rx="14" fill="#0b0d15"/><rect x="3" y="3" width="'+(W-6)+'" height="'+(H-6)+'" rx="16" fill="url(#'+id+'c)" opacity=".72"/><rect x="3" y="3" width="'+(W-6)+'" height="'+(H-6)+'" rx="16" fill="#0b0d15" opacity=".42"/>'+
      '<rect x="27" y="26" width="'+(W-54)+'" height="'+(H-52)+'" rx="12" fill="#1b1c26"/><rect x="31" y="30" width="'+(W-62)+'" height="'+(H-60)+'" rx="9" fill="url(#'+id+'f)"/><rect x="31" y="30" width="'+(W-62)+'" height="'+(H-60)+'" rx="9" fill="url(#'+id+'k)"/>'+
      '<rect x="31" y="30" width="'+(W-62)+'" height="'+(H-60)+'" rx="9" fill="none" stroke="#e9e1cf" stroke-opacity=".28" stroke-width="1.5"/>'+
      '<circle cx="18" cy="16" r="26" fill="url(#'+id+'l)"/><circle cx="'+(W-18)+'" cy="16" r="26" fill="url(#'+id+'l)"/><circle cx="18" cy="'+(H-16)+'" r="26" fill="url(#'+id+'l)"/><circle cx="'+(W-18)+'" cy="'+(H-16)+'" r="26" fill="url(#'+id+'l)"/>';
  }
  var tan=out?"#b99163":"#b98550", edge=out?"#5b4126":"#4a2d17", sh=out?"#1a2b12":"#25140a";
  var arrows="", ar=Math.max(8,Math.floor(n/9)), q;
  for(q=ar;q<n;q+=ar){ var ax=ox+k*C.x[q], ay=oy+k*C.z[q], bx=ox+k*C.x[(q+3)%n], by=oy+k*C.z[(q+3)%n], dd=Math.hypot(bx-ax,by-ay)||1, tx=(bx-ax)/dd, ty=(by-ay)/dd;
    arrows+='<path d="M'+(ax+tx*4).toFixed(1)+" "+(ay+ty*4).toFixed(1)+"L"+(ax-tx*3-ty*3).toFixed(1)+" "+(ay-ty*3+tx*3).toFixed(1)+"L"+(ax-tx*3+ty*3).toFixed(1)+" "+(ay-ty*3-tx*3).toFixed(1)+'Z" fill="#fff" fill-opacity=".5"/>'; }
  var line='M'+(fx-ux).toFixed(1)+" "+(fy-uy).toFixed(1)+"L"+(fx+ux).toFixed(1)+" "+(fy+uy).toFixed(1);
  return '<svg viewBox="0 0 '+W+' '+H+'" width="100%" height="100%" role="img" aria-label="The track seen from above" preserveAspectRatio="xMidYMid meet">'+o+
    '<path d="'+way+'" transform="translate(1.5 2.5)" fill="none" stroke="'+sh+'" stroke-opacity=".55" stroke-width="'+(wayW+7)+'" stroke-linejoin="round"/>'+
    '<path d="'+way+'" fill="none" stroke="'+edge+'" stroke-width="'+(wayW+5)+'" stroke-linejoin="round"/>'+
    '<path d="'+way+'" fill="none" stroke="'+tan+'" stroke-width="'+wayW+'" stroke-linejoin="round"/>'+
    '<path d="'+way+'" fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="'+(wayW*.35).toFixed(1)+'" stroke-linejoin="round" stroke-dasharray="1 5"/>'+
    (J?'<path d="'+J2+'" fill="none" stroke="#000" stroke-opacity=".38" stroke-width="'+(wayW-1)+'"/><path d="'+J+'" fill="none" stroke="#f3d6a4" stroke-width="'+(wayW-1)+'"/><path d="'+J+'" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="'+(wayW*.35).toFixed(1)+'" stroke-linecap="round"/>':"")+
    arrows+
    '<path d="'+line+'" stroke="#fff" stroke-width="5"/><path d="'+line+'" stroke="#111" stroke-width="5" stroke-dasharray="3 3"/>'+
    '<rect width="'+W+'" height="'+H+'" rx="14" fill="url(#'+id+'v)"/></svg>'; }
function pic(D,n){ var e=g.document.createElement("div"), r=find(D,n); e.style.cssText="width:100%;height:100%;display:grid"; var put=function(){ e.innerHTML=map(D,r)||'<p style="place-self:center;margin:0">No map of this track yet</p>'; }; put();
  var L=MX.Layouts, sid=D.id||D.series+"-"+D.year, f=L&&L.trackFile?L.trackFile(sid):null; if(f&&!OK[f]){ OK[f]=1; var s=g.document.createElement("script"), b=BASE; s.src=b+f; s.onload=function(){ OK[f]=2; put(); }; g.document.head.appendChild(s); } else if(f&&OK[f]===1) setTimeout(put,900); return e; }
var OK={}, BASE=(function(){ try{ var s=g.document&&document.currentScript&&document.currentScript.src; return s?s.replace(/[^\/]*$/,""):""; }catch(e){ return ""; } })();
MX.OneRace={find:find,words:words,items:items,pic:pic,map:map,name:name};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.OneRace;
})(typeof window!=="undefined"?window:globalThis);
