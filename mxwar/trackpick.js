/* Motocross War: THE TRACK CHOOSER (the owner: "When you're selecting the year or the supercross or motocross, the picture of the track should be incredible").
   EVERY ROUND OF EVERY YEAR HAS ITS OWN PICTURE (the owner, 2026-12-27: "Why does the Anaheim track look different in 2026 than in the other years?" and "it's like 2025 Anaheim picture and
   all the other older years show the same picture"): the course the game builds for that very round (its traced course where one exists, else the game's own layout for the place), at
   its own hour and weather, with its own riders at the gate, photographed with the game's own engine (trackshot.js: an outdoor place from the air, a stadium from its stands, a speedway
   from a crane over its infield). A traced course is called the real one; any other
   is captioned "<place>, the track as the game builds it." Pictures: art/tracks/s/<season>-<nn>.webp (480 x 270, every round), art/tracks/b/<season>-<nn>.webp (960 x 540, the
   openers); a round with no sharp picture shows its small one and the page draws the sharp one itself once the chooser rests on it, and keeps it (trackshot.js sharp). The index
   art/tracks/index.json is fetched only when a chooser opens, so the first load of the game does not grow. Shared by the solo page (game.js) and the Party TV (firestick/games/mxwar.js); plain script, ES5.
     MXWar.TrackPick.rounds({D, chosen, onPick(n), onClose, refocus})  the race chooser of a season   -> Promise(true when it opened; false = the caller shows its old list)
     MXWar.TrackPick.years({list, chosen, long, onPick(id), onClose, refocus})  the year chooser, the opening round's picture and the year's best riders  -> Promise(bool)
     MXWar.TrackPick.info(sid, i)  -> {id, kind, src, small, facts, cap} of the i-th round (0-based) of a season (the season screens use it)   MXWar.TrackPick.ready() -> Promise(index | null)
   Keys: left / right (the D-pad, the arrows) the next one, up / down five on, OK = choose, Back / Escape = close. A thumb: swipe, or the arrows, or a tap on a neighbour. Rule 1: real names only; the picture is the game's own. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{}, doc=g.document;
var BASE=(function(){ try{ var s=doc&&doc.currentScript&&doc.currentScript.src; return s?s.replace(/[^\/]*$/,""):""; }catch(e){ return ""; } })();
var DIR=BASE+"art/tracks/", IDX=null, pend=null, MON="Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function ready(){
  if(IDX) return Promise.resolve(IDX); if(pend) return pend;
  pend=(g.fetch?g.fetch(DIR+"index.json").then(function(r){ if(!r.ok) throw new Error("no index"); return r.json(); }):Promise.reject(new Error("no fetch"))).then(function(j){ IDX=j; return j; },function(){ pend=null; return null; });
  return pend;
}
var CK={o:"Outdoor national",s:"Stadium",d:"Domed stadium",h:"Speedway infield"};
var XA="0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_!$%&()*+,.:;<=>?@[]^`{|}~";   /* (the index's x: one letter a round, its lens variant 0 to 88) */
function mmss(t){ t=Math.round(t); return t>0?Math.floor(t/60)+":"+("0"+(t%60)).slice(-2):""; }
function dist(m){ return m>=1000?(m/1000).toFixed(2).replace(/0$/,"")+" km":m+" m"; }
function keyOf(sid,i){ return sid+"-"+("0"+(i+1)).slice(-2); }
/* the i-th round of a season (index v2: per season t = lap seconds, L = metres, k = the place's kind, f = its key section, n = the place, r = "1" where the course is a traced real one,
   b = "1" where the sharp picture comes with the game, x = the round's variant of the lens, a digit, where not all 0: trackshot.js aim): its picture and three facts */
/* class2: a smaller-class round shows its premier twin's track (or the same venue's). Before its season's file has come (the year chooser), the small map is read here: its entry is
   {b: "twin round numbers, or year:round", o, t}, which class.js's bnOf reads as a plain string (and so finds no twin) */
function refOf(sid,i){
  var C=MX.Class, r=C?C.trackRef(sid,i):{sid:sid,i:i}; if(r||!C) return r;
  var e=C.find(g.MXWarIndex,sid), m=g.MXWarBn&&g.MXWarBn[sid], t=e&&e.tier&&m&&m.b!=null?String(m.b).split(",")[i]:"", p;
  if(!t) return null; if(t.indexOf(":")>0){ p=t.split(":"); return {sid:e.series+"-"+p[0],i:(+p[1])-1,venue:1}; } return +t>0?{sid:e.base,i:(+t)-1}:null;
}
/* a smaller-class round with no twin rides a course of its own (layouts.js builds it), whose picture does not come with the game: the choosers have the page draw it and keep it
   (pic(); info() itself stays null for it, as the season screens put its src in a background) */
function own(sid,i){
  var e=MX.Class&&MX.Class.find(g.MXWarIndex,sid), D=g.MXWarData&&g.MXWarData[sid], r=D&&D.rounds&&D.rounds[i], place=r?String(r.venue||r.city||""):""; if(!e||!e.tier||i<0||i>=(e.rounds|0)) return null;
  return {id:keyOf(sid,i),sid:sid,i:i,x:0,real:false,own:true,place:place,kind:"Track",src:"",small:"",sharp:false,facts:place?[["Place",place]]:[],cap:(place?place+", t":"T")+"he track as the game builds it."};
}
/* a smaller-class round with a picture of its own (index v2 c, per class season: x = one letter a round, its lens (XA), or "#" where the round rides its premier twin's course on
   the same day and shows that picture; L, f, n, r as in s): the rounds raced on a day of their own (a year:round entry: the place in another year, whose course the game may
   build otherwise) and those with no twin. Their own course, their own day's light, their own lens; a page draws the sharp one itself (trackshot.js) */
function mine(sid,i){
  var c=IDX&&IDX.v>=2&&IDX.c&&IDX.c[sid], ch=c&&c.x?c.x.charAt(i):""; if(!ch||ch==="#") return null;
  var key=keyOf(sid,i), small=DIR+"s/"+key+".webp", real=!!c.r&&c.r.charAt(i)==="1", place=c.n&&c.n[i]||"", f=[];
  if(c.L&&c.L[i]) f.push(["Length",dist(c.L[i])]); f.push(c.f&&c.f[i]?["Key section",c.f[i]]:["Place",place||CK.o]);
  return {id:key,sid:sid,i:i,x:Math.max(0,XA.indexOf(ch)),real:real,own:!real,place:place,kind:CK.o,src:small,small:small,sharp:false,facts:f,
    cap:real?"A photograph of the real course, taken from the air in the game.":place?place+", the track as the game builds it.":"The track as the game builds it."};
}
function pic(sid,i){ return info(sid,i)||own(sid,i); }
function info(sid,i){
  var m=mine(sid,i); if(m) return m;
  var ref=refOf(sid,i); if(!ref) return null; sid=ref.sid; i=ref.i;
  var S=IDX&&IDX.v>=2&&IDX.s&&IDX.s[sid]; if(!S||!S.L||i<0||i>=S.L.length) return null;
  var key=keyOf(sid,i), pv=S.p?S.p.charAt(i):"", qv=pv&&pv!=="0"?"?p="+pv:"", small=DIR+"s/"+key+".webp"+qv, big=S.b&&S.b.charAt(i)==="1"?DIR+"b/"+key+".webp"+qv:"", real=!!S.r&&S.r.charAt(i)==="1", kc=S.k?S.k.charAt(i):"", place=S.n&&S.n[i]||"", lap=mmss(S.t&&S.t[i]), f=[];   /* (p: the picture's own version where it changed under its old name, a digit: a new address, so no kept old copy is shown) */
  if(S.L[i]) f.push(["Length",dist(S.L[i])]); if(lap) f.push(["Lap",lap]); f.push(S.f&&S.f[i]?["Key section",S.f[i]]:["Place",CK[kc]||"Track"]);
  return {id:key,sid:sid,i:i,x:S.x?Math.max(0,XA.indexOf(S.x.charAt(i))):0,real:real,own:!real,place:place,kind:CK[kc]||"Track",src:big||small,small:small,sharp:!!big,facts:f,
    cap:real?"A photograph of the real course, taken "+(kc==="s"||kc==="d"?"from the stands":kc==="h"?"from the infield":"from the air")+" in the game.":place?place+", the track as the game builds it.":"The track as the game builds it."};
}
var CSS=".mxtp{position:fixed;inset:0;z-index:2147483000;background:#05060d;color:#f6f1e7;font-family:var(--font-ui,system-ui,sans-serif);overflow:hidden;display:grid;grid-template-rows:auto 1fr auto;opacity:0;transition:opacity .22s ease}"+
".mxtp.is-in{opacity:1}"+
".mxtp__stage{position:absolute;inset:0;overflow:hidden;background:#05060d}"+
".mxtp__img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .6s ease;transform-origin:50% 55%;will-change:transform,opacity}"+
".mxtp__img.on{opacity:1}"+
".mxtp__img.d0{animation:mxtpd0 26s ease-in-out infinite alternate}.mxtp__img.d1{animation:mxtpd1 26s ease-in-out infinite alternate}"+
"@keyframes mxtpd0{from{transform:scale(1.02) translate3d(0,0,0)}to{transform:scale(1.06) translate3d(-1%,-.6%,0)}}"+
"@keyframes mxtpd1{from{transform:scale(1.06) translate3d(.9%,-.4%,0)}to{transform:scale(1.02) translate3d(0,0,0)}}"+
".mxtp.is-calm .mxtp__img{animation:none!important}"+
".mxtp__shade{position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(3,4,10,.62) 0,rgba(3,4,10,0) 20%,rgba(3,4,10,0) 44%,rgba(3,4,10,.82) 82%,rgba(3,4,10,.94) 100%)}"+
".mxtp__top{position:relative;display:flex;align-items:center;gap:.8rem;padding:max(10px,2vmin) max(14px,3vmin);z-index:2}"+
".mxtp__eye{font-size:max(12px,2.3vmin);letter-spacing:.18em;text-transform:uppercase;font-weight:800;color:#e7ca90}"+
".mxtp__cnt{margin-left:auto;font-size:max(12px,2.3vmin);font-weight:700;color:#e9e3d6;font-variant-numeric:tabular-nums}"+
".mxtp__x{appearance:none;border:1px solid rgba(255,255,255,.3);background:rgba(8,10,21,.55);color:#f6f1e7;border-radius:999px;font:inherit;font-weight:700;font-size:max(12px,2.3vmin);padding:.35em 1em;min-height:2.4em;cursor:pointer}"+
".mxtp__arr{position:absolute;top:42%;transform:translateY(-50%);z-index:3;width:max(44px,9vmin);height:max(44px,9vmin);border-radius:50%;border:1px solid rgba(255,255,255,.35);background:rgba(8,10,21,.5);color:#fff;font-size:max(26px,6vmin);line-height:1;cursor:pointer;display:grid;place-items:center;padding:0;appearance:none}"+
".mxtp__arr--l{left:max(8px,2vmin)}.mxtp__arr--r{right:max(8px,2vmin)}"+
".mxtp__main{position:relative;z-index:2;align-self:end;display:flex;gap:3vmin;align-items:flex-end;justify-content:space-between;padding:0 max(14px,5vmin) max(6px,1.2vmin)}"+
".mxtp__info{min-width:0;flex:1 1 auto}"+
".mxtp__t{margin:0;font-family:var(--font-display,Georgia,serif);font-weight:400;font-size:max(26px,8vmin);line-height:1.04;text-shadow:0 2px 14px rgba(0,0,0,.7);overflow-wrap:anywhere}"+
".mxtp__sub{margin:.35em 0 0;font-size:max(13px,2.7vmin);font-weight:600;color:#ece4d3;text-shadow:0 1px 8px rgba(0,0,0,.8)}"+
".mxtp__facts{list-style:none;margin:max(8px,1.8vmin) 0 0;padding:0;display:flex;flex-wrap:wrap;gap:max(8px,1.6vmin) max(14px,3vmin)}"+
".mxtp__facts li{display:flex;flex-direction:column;gap:.1em;border-left:2px solid #e7ca90;padding-left:.7em}"+
".mxtp__facts b{font-size:max(12px,1.8vmin);letter-spacing:.16em;text-transform:uppercase;font-weight:800;color:#e7ca90}"+
".mxtp__facts span{font-size:max(16px,3.7vmin);font-weight:700;text-shadow:0 1px 8px rgba(0,0,0,.8)}"+
".mxtp__cap{margin:max(6px,1.4vmin) 0 0;font-size:max(12px,2vmin);font-weight:500;color:#cfc8b8;max-width:62ch}"+
".mxtp__rd{flex:0 0 auto;margin:0;padding:max(8px,1.6vmin) max(10px,2vmin);list-style:none;background:rgba(5,6,13,.62);border:1px solid rgba(255,255,255,.16);border-radius:12px;min-width:30vmin}"+
".mxtp__rd li{display:flex;align-items:center;gap:.6em;font-size:max(12px,2.6vmin);font-weight:700;padding:.18em 0}"+
".mxtp__rd i{font-style:normal;color:#e7ca90;font-weight:800;width:1.1em;text-align:center}.mxtp__rd em{font-style:normal;color:#b9b2a2;font-weight:600;font-size:.85em;margin-left:auto}"+
".mxtp__rdh{font-size:max(12px,1.8vmin);letter-spacing:.16em;text-transform:uppercase;font-weight:800;color:#e7ca90;margin:0 0 .3em;list-style:none}"+
".mxtp__bot{position:relative;z-index:2;display:flex;align-items:center;gap:2vmin;padding:max(6px,1.2vmin) max(14px,3vmin) max(10px,2.4vmin)}"+
".mxtp__strip{display:flex;gap:max(5px,1vmin);flex:1 1 auto;min-width:0;justify-content:center;overflow:hidden}"+
".mxtp__th{flex:0 0 auto;width:max(48px,13vmin);aspect-ratio:16/9;border-radius:6px;overflow:hidden;border:2px solid transparent;padding:0;background:#10121f;cursor:pointer;opacity:.62;position:relative;appearance:none}"+
".mxtp__th img{width:100%;height:100%;object-fit:cover;display:block}"+
".mxtp__th span{position:absolute;left:3px;bottom:2px;font-size:max(12px,1.6vmin);font-weight:800;color:#fff;text-shadow:0 1px 3px #000}"+
".mxtp__th.on{opacity:1;border-color:#f4e3b8;box-shadow:0 0 0 2px rgba(5,6,13,.8),0 0 14px rgba(244,227,184,.5)}"+
".mxtp__go{appearance:none;border:0;border-radius:999px;background:linear-gradient(180deg,#f9ebc6 0%,#e9cd93 45%,#c99f5e 100%);color:#1c1407;font:inherit;font-weight:800;font-size:max(14px,3vmin);padding:.55em 1.4em;min-height:2.6em;cursor:pointer;flex:0 0 auto}"+
".mxtp button:focus-visible{outline:none;box-shadow:0 0 0 3px #080a15,0 0 0 6px #fff3d1,0 0 22px 6px rgba(255,228,160,.5)}"+
".mxtp__hint{font-size:max(12px,1.8vmin);color:#a9a291;font-weight:600;flex:0 0 auto}"+
"@media (max-aspect-ratio:1/1){.mxtp{display:flex;flex-direction:column;overflow-y:auto;overflow-x:hidden}.mxtp__stage{position:relative;inset:auto;flex:0 0 auto;width:100%;aspect-ratio:16/9;order:1}.mxtp__top{position:absolute;left:0;right:0;top:0;order:0}.mxtp__shade{inset:0 0 auto 0;height:calc(100vw*.5625);background:linear-gradient(180deg,rgba(3,4,10,.55) 0,rgba(3,4,10,0) 24%,rgba(3,4,10,0) 80%,#05060d 100%)}"+
".mxtp__arr{top:calc(100vw*.5625*.55);width:40px;height:40px;font-size:26px}.mxtp__main{order:2;flex-direction:column;align-items:stretch;gap:10px;padding:6px 16px}.mxtp__hint{display:none}.mxtp__rd{min-width:0}.mxtp__t{font-size:max(30px,9vw)}.mxtp__sub{font-size:max(13px,3.7vw)}.mxtp__facts span{font-size:max(17px,5.2vw)}.mxtp__rd li{font-size:max(14px,3.9vw)}.mxtp__cap{font-size:max(11px,3.1vw)}"+
".mxtp__bot{order:3;margin-top:auto;flex-direction:column;align-items:stretch;gap:10px;padding:8px 16px 18px}.mxtp__strip{order:1}.mxtp__go{order:2;width:100%;font-size:max(16px,4.6vw)}.mxtp__th{width:max(52px,17vw)}.mxtp__eye{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:max(12px,3.2vw)}.mxtp__cnt,.mxtp__x{white-space:nowrap;font-size:max(12px,3.2vw)}}";
CSS+="html[data-tv] .mxtp__facts b,html[data-tv] .mxtp__cap,html[data-tv] .mxtp__rdh,html[data-tv] .mxtp__hint{font-size:15px}html[data-tv] .mxtp__facts b,html[data-tv] .mxtp__rdh{letter-spacing:.1em}html[data-tv] .mxtp__eye,html[data-tv] .mxtp__cnt,html[data-tv] .mxtp__x{font-size:16px}html[data-tv] .mxtp__rd li:not(.mxtp__rdh){font-size:16px}html[data-tv] .mxtp__rd em{font-size:15px}html[data-tv] .mxtp__th{width:73px}html[data-tv] .mxtp__th span{font-size:15px;left:4px;bottom:1px}html[data-tv] .mxtp__cap{max-width:none}html[data-tv] .mxtp__sub{font-size:16px}html[data-tv] .mxtp__bot{gap:12px}html[data-tv] .mxtp__strip{gap:6px}";   /* (the TV page is 960 x 540: letters of 15 px and more) */
function css(){ if(doc.getElementById("mxtp-css")) return; var s=doc.createElement("style"); s.id="mxtp-css"; s.textContent=CSS; doc.head.appendChild(s); }
var OPEN=null;
function calm(){ try{ return !!(g.matchMedia&&g.matchMedia("(prefers-reduced-motion: reduce)").matches); }catch(e){ return false; } }
/* the chooser itself: items = [{id, title, sub, pic(): {src, small, facts, cap, rd}, mark}] */
function open(o){
  css(); if(OPEN) OPEN.close(true);
  var items=o.items, cur=Math.max(0,o.start||0), el=doc.createElement("div"), back=doc.activeElement, layer=0, drift=0, done=false, tok=0;
  el.className="mxtp"+(calm()?" is-calm":""); el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true"); el.setAttribute("aria-label",o.eyebrow);
  el.innerHTML='<div class="mxtp__stage"><img class="mxtp__img" alt=""><img class="mxtp__img" alt=""></div><div class="mxtp__shade"></div>'+
    '<div class="mxtp__top"><span class="mxtp__eye">'+esc(o.eyebrow)+'</span><span class="mxtp__cnt"></span><button type="button" class="mxtp__x">Close</button></div>'+
    '<button type="button" class="mxtp__arr mxtp__arr--l" aria-label="Previous">&#8249;</button><button type="button" class="mxtp__arr mxtp__arr--r" aria-label="Next">&#8250;</button>'+
    '<div class="mxtp__main"><div class="mxtp__info"><h2 class="mxtp__t"></h2><p class="mxtp__sub"></p><ul class="mxtp__facts"></ul><p class="mxtp__cap"></p></div><ul class="mxtp__rd" hidden></ul></div>'+
    '<div class="mxtp__bot"><div class="mxtp__strip"></div><span class="mxtp__hint">&#9664; &#9654; change &middot; OK choose</span><button type="button" class="mxtp__go"></button></div>';
  var $=function(s){ return el.querySelector(s); }, imgs=el.querySelectorAll(".mxtp__img"), strip=$(".mxtp__strip"), go=$(".mxtp__go");
  go.textContent=o.pickLabel||"Race here";
  function thumb(j,u){ var b=strip.querySelector('[data-i="'+j+'"]'); if(!b||done||b.querySelector("img")) return; var m=doc.createElement("img"); m.alt=""; m.src=u; b.insertBefore(m,b.firstChild); }
  function show(k,instant){
    k=Math.max(0,Math.min(items.length-1,k)); cur=k; var it=items[k], p=it.pic(), n=items.length, win=g.innerWidth/g.innerHeight<1?5:7, a=Math.max(0,Math.min(n-win,k-(win>>1))), h="", j;
    layer^=1; drift^=1; var nx=imgs[layer], ov=imgs[layer^1];
    nx.className="mxtp__img d"+drift; nx.onerror=function(){ nx.classList.remove('on'); }; if(p.src) nx.src=p.src; else nx.removeAttribute("src"); nx.alt=it.title;
    var fin=function(){ nx.classList.add("on"); ov.classList.remove("on"); }; if(!p.src) ov.classList.remove("on"); else if(instant) fin(); else if(nx.complete&&nx.naturalWidth) fin(); else { nx.onload=fin; setTimeout(fin,1500); }   /* (no picture with the game: the stage stays dark until this device's own one comes) */
    /* a round whose sharp picture does not come with the game: the one this device drew before, or (once the chooser has rested on it 1.2 s) drawn now and kept (trackshot.js) */
    var my=++tok, T=MX.TrackShot; if(!p.sharp&&p.sid&&T&&T.sharp){ var up=function(u){ if(!u||my!==tok||done) return; var im=new g.Image(); im.onload=function(){ if(my===tok&&!done){ nx.src=u; fin(); thumb(k,u); } }; im.src=u; };
      T.kept(p.sid,p.i,p.x).then(function(u){ if(u){ up(u); return; } setTimeout(function(){ if(my!==tok||done) return; T.sharp(p.sid,p.i,function(){ return my===tok&&!done; },p.x).then(up,function(){}); },2500); },function(){}); }   /* (only once the eye rests on it: the drawing holds the page a few seconds) */
    $(".mxtp__cnt").textContent=(k+1)+" / "+n; $(".mxtp__t").textContent=it.title; $(".mxtp__sub").textContent=it.sub||"";
    $(".mxtp__facts").innerHTML=(p.facts||[]).map(function(f){ return "<li><b>"+esc(f[0])+"</b><span>"+esc(f[1])+"</span></li>"; }).join("");
    $(".mxtp__cap").textContent=p.cap||"";
    var rd=$(".mxtp__rd"); if(p.rd&&p.rd.length){ rd.hidden=false; rd.innerHTML='<li class="mxtp__rdh">Best riders</li>'+p.rd.map(function(r,q){ return "<li><i>"+(q+1)+"</i>"+esc(r[0])+(r[1]!=null&&r[1]!==""?"<em>#"+esc(r[1])+"</em>":"")+"</li>"; }).join(""); } else { rd.hidden=true; rd.innerHTML=""; }
    for(j=a;j<Math.min(n,a+win);j++){ var q=items[j].pic(), s1=q.small||q.src||""; h+='<button type="button" class="mxtp__th'+(j===k?" on":"")+'" data-i="'+j+'" aria-label="'+esc(items[j].title)+'">'+(s1?'<img alt="" src="'+esc(s1)+'">':"")+"<span>"+esc(items[j].mark||"")+"</span></button>"; }
    strip.innerHTML=h;
    if(T&&T.kept) for(j=a;j<Math.min(n,a+win);j++) (function(j){ var q=items[j].pic(); if(q.small||q.src||!q.sid) return; T.kept(q.sid,q.i,q.x).then(function(u){ if(u) thumb(j,u); },function(){}); })(j);   /* (a round with no picture with the game: the one this device drew, if it has) */
    go.setAttribute("aria-label",(o.pickLabel||"Race here")+": "+it.title);
    [k-1,k+1].forEach(function(x){ if(items[x]){ var q=items[x].pic(); if(q.src){ var im=new g.Image(); im.src=q.src; } } });
  }
  function step(d){ var k=Math.max(0,Math.min(items.length-1,cur+d)); if(k!==cur) show(k); }
  function close(quiet){ if(done) return; done=true; doc.removeEventListener("keydown",key,true); el.classList.remove("is-in"); OPEN=null; setTimeout(function(){ if(el.parentNode) el.parentNode.removeChild(el); },240);
    setTimeout(function(){ var T=MX.TrackShot; if(!OPEN&&T&&T.release) T.release(); },300);   /* (the hidden 3D view of the sharp pictures goes with the chooser) */
    var r=o.refocus&&doc.querySelector(o.refocus); try{ if(r&&r.focus) r.focus(); else if(back&&back.focus) back.focus(); }catch(e){} if(!quiet&&o.onClose) o.onClose(); }
  function pick(){ var it=items[cur]; close(true); var r=o.refocus&&doc.querySelector(o.refocus); try{ if(r&&r.focus) r.focus(); }catch(e){} if(o.onPick) o.onPick(it.id); }
  function key(e){
    var k=e.key, t=e.target&&e.target.closest?e.target.closest("button"):null;
    if(k==="ArrowLeft"||k==="Left"){ step(-1); }
    else if(k==="ArrowRight"||k==="Right"){ step(1); }
    else if(k==="ArrowUp"||k==="Up"||k==="PageUp"){ step(-5); }
    else if(k==="ArrowDown"||k==="Down"||k==="PageDown"){ step(5); }
    else if(k==="Home"){ show(0); } else if(k==="End"){ show(items.length-1); }
    else if(k==="Escape"||k==="GoBack"||k==="BrowserBack"){ close(); }
    else if((k==="Enter"||k===" "||k==="Select")&&!t){ pick(); } else return;
    if(!((k==="Enter"||k===" ")&&t)){ e.preventDefault(); e.stopPropagation(); }
  }
  doc.addEventListener("keydown",key,true);
  el.addEventListener("click",function(e){ var b=e.target.closest&&e.target.closest("button"); if(!b) return;
    if(b.classList.contains("mxtp__arr--l")) step(-1); else if(b.classList.contains("mxtp__arr--r")) step(1); else if(b.classList.contains("mxtp__x")) close(); else if(b===go) pick(); else if(b.hasAttribute("data-i")) show(+b.getAttribute("data-i")); });
  var sx=null, sy=0; el.addEventListener("touchstart",function(e){ var t=e.touches[0]; sx=t.clientX; sy=t.clientY; },{passive:true});
  el.addEventListener("touchend",function(e){ if(sx==null) return; var t=e.changedTouches[0], dx=t.clientX-sx, dy=t.clientY-sy; sx=null; if(Math.abs(dx)>46&&Math.abs(dx)>Math.abs(dy)*1.3) step(dx<0?1:-1); },{passive:true});
  doc.body.appendChild(el); show(cur,true); g.requestAnimationFrame(function(){ el.classList.add("is-in"); try{ go.focus(); }catch(e){} });
  OPEN={close:close,el:el}; return OPEN;
}
function dayOf(s){ var m=/^(\d{4})-(\d\d)-(\d\d)/.exec(String(s||"")); return m?MON[+m[2]-1]+" "+(+m[3])+", "+m[1]:String(s||""); }
/* the race chooser: every round of the season, one after the other */
/* the season screen's picture of the next round: fills <img> el (small = the phone's little one). Quietly does nothing if the art is not there. */
function fill(el,sid,i,small,len){
  if(!el) return; el.hidden=true;
  ready().then(function(){ var e2=MX.Class&&MX.Class.find(g.MXWarIndex,sid), tw=!!(e2&&e2.tier), S=IDX&&IDX.v>=2&&IDX.s&&IDX.s[tw?e2.base:sid]; if(!S||!S.L||(len&&!tw&&S.L.length!==len)) return; var r=pic(sid,i); if(!r) return; el.onload=function(){ el.hidden=false; }; el.onerror=function(){ el.hidden=true; }; el.alt=""; if(r.src) el.src=small?r.small:r.src;   /* (a round drawn by the page alone: only the kept picture, below) */
    var T=MX.TrackShot; if(!small&&!r.sharp&&T&&T.kept) T.kept(r.sid,r.i,r.x).then(function(u){ if(u&&el.isConnected) el.src=u; },function(){}); });   /* (a sharp picture this device drew in a chooser before: nothing is drawn here, the season screen builds the race) */
}
function rounds(o){
  var D=o.D, O=MX.OneRace; if(!D||!D.rounds||!O) return Promise.resolve(false);
  return ready().then(function(ix){
    var sid=D.id||D.series+"-"+D.year, e2=MX.Class&&MX.Class.find(g.MXWarIndex,sid), tw=!!(e2&&e2.tier), S=ix&&ix.s&&ix.s[tw?e2.base:sid];
    if(!ix||!(ix.v>=2)||!S||(!tw&&S.L.length!==D.rounds.length)) return false; var start=0;   /* (class2: a smaller class's rounds are its premier twins') */
    var items=D.rounds.map(function(r,i){ var w=O.words(D,r); if(r.n===+o.chosen) start=i;
      return {id:String(r.n),title:w.name,sub:w.sub,mark:String(r.n),pic:function(){ var q=pic(sid,i); return q?q:{src:"",facts:[],cap:""}; }}; });
    open({items:items,start:start,eyebrow:o.eyebrow||(D.year+" \u00b7 Choose the race"),pickLabel:o.pickLabel||"Race here",onPick:o.onPick,onClose:o.onClose,refocus:o.refocus}); return true; });
}
/* the year chooser: the year's own opening round (its own track, at its own hour: no two years the same picture), the year's best riders */
function years(o){
  var L=o.list||[]; if(!L.length) return Promise.resolve(false);
  return ready().then(function(ix){
    if(!ix||!(ix.v>=2)||!ix.y) return false; var start=0;
    var items=L.map(function(s,i){ if(s.id===o.chosen) start=i; var tw=s.tier&&MX.Class?MX.Class.meta(s.id):null, X=tw||ix.y[s.id]||{t:[],o:""};
      return {id:s.id,title:String(s.year),sub:(o.long?o.long[s.series]+" \u00b7 ":"")+s.cls+" \u00b7 "+s.rounds+(s.rounds===1?" round":" rounds"),mark:String(s.year).slice(2),
        pic:function(){ var q=null, kq=0, k, q1, n=tw?s.rounds:1, f=[["Opens at",X.o||"\u2014"],["Rounds",String(s.rounds)],["Champion",s.champion||"\u2014"]];
          for(k=0;k<n;k++){ q1=pic(s.id,k); if(!q1) continue; if(!q||(!q.src&&q1.src)){ q=q1; kq=k; } if(q1.real){ q=q1; kq=k; break; } }   /* (class2: a smaller class's first round whose twin's course is traced, else its first with a twin) */
          if(!q) return {src:"",facts:f,cap:"",rd:X.t}; var rw=kq?"round "+(kq+1):"the opening round";
          return {src:q.src,small:q.small,sharp:q.sharp,sid:q.sid,i:q.i,x:q.x,facts:f,rd:X.t,cap:q.real?"The real "+(q.place||X.o||"opening")+" track of "+s.year+", "+rw+", photographed "+(q.kind===CK.s||q.kind===CK.d?"from the stands":q.kind===CK.h?"from the infield":"from the air")+" in the game.":(q.place||X.o||"The opening round")+", "+s.year+": "+rw+"'s track as the game builds it."}; }}; });
    open({items:items,start:start,eyebrow:o.eyebrow||"Choose the year",pickLabel:o.pickLabel||"Race this season",onPick:o.onPick,onClose:o.onClose,refocus:o.refocus}); return true; });
}
MX.TrackPick={fill:fill,ready:ready,info:info,rounds:rounds,years:years,close:function(){ if(OPEN) OPEN.close(true); },isOpen:function(){ return !!OPEN; },dir:DIR};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.TrackPick;
})(typeof window!=="undefined"?window:globalThis);
