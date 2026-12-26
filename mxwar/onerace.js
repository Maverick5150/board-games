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
/* the course of that round seen from above: the way, the jumps (light), the finish line */
function map(D,r){
  var L=MX.Layouts, Co=MX.Course, si=null; if(!L||!L.startInfo||!Co) return ""; try{ si=L.startInfo(D.series,D.year,r.n,{venue:r.venue,city:r.city},D.series==="mx"?110:48); }catch(e){ si=null; } var C=si&&si.C; if(!C||!C.x) return "";
  var n=C.n, x0=1e9,x1=-1e9,y0=1e9,y1=-1e9, i, st=Math.max(1,Math.floor(n/420)), P=[]; for(i=0;i<n;i++){ x0=Math.min(x0,C.x[i]); x1=Math.max(x1,C.x[i]); y0=Math.min(y0,C.z[i]); y1=Math.max(y1,C.z[i]); }
  var W=400,H=300,M=26, k=Math.min((W-2*M)/(x1-x0||1),(H-2*M)/(y1-y0||1)), ox=(W-k*(x1-x0))/2-k*x0, oy=(H-k*(y1-y0))/2-k*y0, X=function(j){ return (ox+k*C.x[j]).toFixed(1); }, Y=function(j){ return (oy+k*C.z[j]).toFixed(1); };
  for(i=0;i<n;i+=st) P.push(X(i)+" "+Y(i)); var way="M"+P.join("L")+"Z", ds=C.L/n, J="", F=0; (C.arcs||[]).forEach(function(A){ var a=Math.floor(A.a/ds), b=Math.ceil(A.b/ds), q=[]; for(var j=a;j<=b;j+=Math.max(1,Math.floor((b-a)/6))) q.push(X(((j%n)+n)%n)+" "+Y(((j%n)+n)%n)); if(q.length>1) J+="M"+q.join("L"); });
  var a0=0, b0=Math.min(n-1,3), dx=C.x[b0]-C.x[a0], dy=C.z[b0]-C.z[a0], d=Math.hypot(dx,dy)||1, ux=-dy/d*9, uy=dx/d*9, fx=ox+k*C.x[0], fy=oy+k*C.z[0], out=D.series==="mx";
  return '<svg viewBox="0 0 '+W+' '+H+'" width="100%" height="100%" role="img" aria-label="The map of the track" preserveAspectRatio="xMidYMid meet"><rect width="'+W+'" height="'+H+'" rx="14" fill="'+(out?"#2f4a24":"#2a2230")+'"/><rect x="10" y="10" width="'+(W-20)+'" height="'+(H-20)+'" rx="10" fill="'+(out?"#38592b":"#5b3d26")+'"/>'+
    '<path d="'+way+'" fill="none" stroke="#2a1a0e" stroke-opacity=".55" stroke-width="'+(out?11:13)+'" stroke-linejoin="round"/><path d="'+way+'" fill="none" stroke="#a9743f" stroke-width="'+(out?8:10)+'" stroke-linejoin="round"/>'+(J?'<path d="'+J+'" fill="none" stroke="#f0cf96" stroke-width="'+(out?8:10)+'"/>':"")+
    '<path d="M'+(fx-ux).toFixed(1)+" "+(fy-uy).toFixed(1)+"L"+(fx+ux).toFixed(1)+" "+(fy+uy).toFixed(1)+'" stroke="#fff" stroke-width="5"/><path d="M'+(fx-ux).toFixed(1)+" "+(fy-uy).toFixed(1)+"L"+(fx+ux).toFixed(1)+" "+(fy+uy).toFixed(1)+'" stroke="#111" stroke-width="5" stroke-dasharray="3 3"/></svg>'; }
function pic(D,n){ var e=g.document.createElement("div"), r=find(D,n); e.style.cssText="width:100%;height:100%;display:grid;position:relative"; var PP=MX.PlacePic, ph=PP&&PP.img(D.series,r,(r.venue||r.city||"")+" in the game");   /* number 35: the picture of the place, the map of the way in its corner */
  var put=function(){ var m=map(D,r)||'<p style="place-self:center;margin:0">No map of this track yet</p>'; if(ph){ e.innerHTML='<div style="position:absolute;right:.6rem;bottom:.6rem;width:34%;aspect-ratio:4/3;border-radius:.6rem;overflow:hidden;box-shadow:0 0 0 1px rgba(231,202,144,.5),0 4px 14px rgba(0,0,0,.5);background:#1c1410;display:grid">'+m+'</div>'; e.insertBefore(ph,e.firstChild); } else e.innerHTML=m; }; put();
  var L=MX.Layouts, sid=D.id||D.series+"-"+D.year, f=L&&L.trackFile?L.trackFile(sid):null; if(f&&!OK[f]){ OK[f]=1; var s=g.document.createElement("script"), b=BASE; s.src=b+f; s.onload=function(){ OK[f]=2; put(); }; g.document.head.appendChild(s); } else if(f&&OK[f]===1) setTimeout(put,900); return e; }
var OK={}, BASE=(function(){ try{ var s=g.document&&document.currentScript&&document.currentScript.src; return s?s.replace(/[^\/]*$/,""):""; }catch(e){ return ""; } })();
MX.OneRace={find:find,words:words,items:items,pic:pic,map:map,name:name};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.OneRace;
})(typeof window!=="undefined"?window:globalThis);
