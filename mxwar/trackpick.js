/* Motocross War: THE TRACK CHOOSER (the owner: "When you're selecting the year or the supercross or motocross, the picture of the track should be incredible").
   A photograph of the REAL 3D track of a round, taken from the air with the game's own engine; where no traced course exists, a photograph of the course the game builds for that very round
   (g-<season>-r<nn>-<place>, captioned "<place>, the track as the game builds it.": never called the real one) (mxwar/art/tracks/<course>.webp, <course>-s.webp; the index art/tracks/index.json is fetched only when a chooser opens,
   so the first load of the game does not grow). Shared by the solo page (game.js) and the Party TV (firestick/games/mxwar.js); plain script, ES5.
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
var KIND={"k-stadium-open":"Stadium","k-stadium-dome":"Domed stadium","k-speedway":"Speedway infield","k-outdoor":"Outdoor national"}, ERA={old:" from the early days",mid:" of the 1990s and 2000s",modern:""}, CK={o:"Outdoor national",s:"Stadium",d:"Domed stadium",h:"Speedway infield"};
function mmss(t){ t=Math.round(t); return t>0?Math.floor(t/60)+":"+("0"+(t%60)).slice(-2):""; }
function dist(m){ return m>=1000?(m/1000).toFixed(2).replace(/0$/,"")+" km":m+" m"; }
/* "g-<season>-r<nn>-<place>": the course the game builds for that very round (its own layout, place, era and day), photographed from the air in the game; c.r = its course is traced (a real one),
   c.sm = only the small picture was made (shown enlarged). "k-...": the old stand-in, a picture of that kind of place. Anything else: a traced course's own photograph. */
function realId(id){ var c=IDX&&IDX.c&&IDX.c[id]; return id.slice(0,2)==="g-"?!!(c&&c.r):id.slice(0,2)!=="k-"; }
/* the i-th round of a season: its picture and three facts. A round whose course is not traced shows the course the game builds there, and says so. */
function info(sid,i){
  var S=IDX&&IDX.s&&IDX.s[sid]; if(!S||S.p[i]==null) return null;
  var id=IDX.ids[S.p[i]], own=id.slice(0,2)==="g-", real=realId(id), kd=real||own?"":id.replace(/-(old|mid|modern)$/,""), c=real||own?IDX.c[id]:null, lap=mmss(S.t[i]), f=[];
  if((real||own)&&c){ if(c.L) f.push(["Length",dist(c.L)]); if(lap) f.push(["Lap",lap]); f.push(c.f?["Key section",c.f]:["Place",CK[c.k]||"Track"]); }
  else { if(lap) f.push(["Lap",lap]); f.push(["Place",KIND[kd]||"Track"]); }
  var pic=(!real&&!own&&/^k-stadium-dome-(old|mid)$/.test(id))?id.replace("dome","open"):id; if(pic!==id) kd=pic.replace(/-(old|mid|modern)$/,"");   /* (a domed stadium of the early days has no photograph of its own: the open stadium of that era is shown) */
  var small=DIR+pic+"-s.webp";
  return {id:id,real:real,own:own,place:own&&c?c.n:"",kind:(real||own)&&c?CK[c.k]:KIND[kd],src:own&&c&&c.sm?small:DIR+pic+".webp",small:small,facts:f,
    cap:real?"A photograph of the real course, taken from the air in the game.":own?(c&&c.n?c.n+", the track as the game builds it.":"The track as the game builds it."):"The course is the game's own layout for this place: no traced map of it yet. The picture shows a "+String(KIND[kd]||"track").toLowerCase()+ERA[id.replace(/^.*-/,"")]+"."};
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
  var items=o.items, cur=Math.max(0,o.start||0), el=doc.createElement("div"), back=doc.activeElement, layer=0, drift=0, done=false;
  el.className="mxtp"+(calm()?" is-calm":""); el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true"); el.setAttribute("aria-label",o.eyebrow);
  el.innerHTML='<div class="mxtp__stage"><img class="mxtp__img" alt=""><img class="mxtp__img" alt=""></div><div class="mxtp__shade"></div>'+
    '<div class="mxtp__top"><span class="mxtp__eye">'+esc(o.eyebrow)+'</span><span class="mxtp__cnt"></span><button type="button" class="mxtp__x">Close</button></div>'+
    '<button type="button" class="mxtp__arr mxtp__arr--l" aria-label="Previous">&#8249;</button><button type="button" class="mxtp__arr mxtp__arr--r" aria-label="Next">&#8250;</button>'+
    '<div class="mxtp__main"><div class="mxtp__info"><h2 class="mxtp__t"></h2><p class="mxtp__sub"></p><ul class="mxtp__facts"></ul><p class="mxtp__cap"></p></div><ul class="mxtp__rd" hidden></ul></div>'+
    '<div class="mxtp__bot"><div class="mxtp__strip"></div><span class="mxtp__hint">&#9664; &#9654; change &middot; OK choose</span><button type="button" class="mxtp__go"></button></div>';
  var $=function(s){ return el.querySelector(s); }, imgs=el.querySelectorAll(".mxtp__img"), strip=$(".mxtp__strip"), go=$(".mxtp__go");
  go.textContent=o.pickLabel||"Race here";
  function show(k,instant){
    k=Math.max(0,Math.min(items.length-1,k)); cur=k; var it=items[k], p=it.pic(), n=items.length, win=g.innerWidth/g.innerHeight<1?5:7, a=Math.max(0,Math.min(n-win,k-(win>>1))), h="", j;
    layer^=1; drift^=1; var nx=imgs[layer], ov=imgs[layer^1];
    nx.className="mxtp__img d"+drift; nx.onerror=function(){ nx.classList.remove('on'); }; nx.src=p.src||""; nx.alt=it.title;
    var fin=function(){ nx.classList.add("on"); ov.classList.remove("on"); }; if(instant) fin(); else if(nx.complete&&nx.naturalWidth) fin(); else { nx.onload=fin; setTimeout(fin,1500); }
    $(".mxtp__cnt").textContent=(k+1)+" / "+n; $(".mxtp__t").textContent=it.title; $(".mxtp__sub").textContent=it.sub||"";
    $(".mxtp__facts").innerHTML=(p.facts||[]).map(function(f){ return "<li><b>"+esc(f[0])+"</b><span>"+esc(f[1])+"</span></li>"; }).join("");
    $(".mxtp__cap").textContent=p.cap||"";
    var rd=$(".mxtp__rd"); if(p.rd&&p.rd.length){ rd.hidden=false; rd.innerHTML='<li class="mxtp__rdh">Best riders</li>'+p.rd.map(function(r,q){ return "<li><i>"+(q+1)+"</i>"+esc(r[0])+(r[1]!==""?"<em>#"+esc(r[1])+"</em>":"")+"</li>"; }).join(""); } else { rd.hidden=true; rd.innerHTML=""; }
    for(j=a;j<Math.min(n,a+win);j++){ var q=items[j].pic(); h+='<button type="button" class="mxtp__th'+(j===k?" on":"")+'" data-i="'+j+'" aria-label="'+esc(items[j].title)+'"><img alt="" src="'+esc(q.small||q.src||"")+'"><span>'+esc(items[j].mark||"")+"</span></button>"; }
    strip.innerHTML=h;
    go.setAttribute("aria-label",(o.pickLabel||"Race here")+": "+it.title);
    [k-1,k+1].forEach(function(x){ if(items[x]){ var q=items[x].pic(); if(q.src){ var im=new g.Image(); im.src=q.src; } } });
  }
  function step(d){ var k=Math.max(0,Math.min(items.length-1,cur+d)); if(k!==cur) show(k); }
  function close(quiet){ if(done) return; done=true; doc.removeEventListener("keydown",key,true); el.classList.remove("is-in"); OPEN=null; setTimeout(function(){ if(el.parentNode) el.parentNode.removeChild(el); },240);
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
  ready().then(function(){ var S=IDX&&IDX.s&&IDX.s[sid]; if(!S||(len&&S.p.length!==len)) return; var r=info(sid,i); if(!r) return; el.onload=function(){ el.hidden=false; }; el.onerror=function(){ el.hidden=true; }; el.alt=""; el.src=small?r.small:r.src; });
}
function rounds(o){
  var D=o.D, O=MX.OneRace; if(!D||!D.rounds||!O) return Promise.resolve(false);
  return ready().then(function(ix){
    var sid=D.id||D.series+"-"+D.year; if(!ix||!ix.s||!ix.s[sid]) return false; var start=0;
    var items=D.rounds.map(function(r,i){ var w=O.words(D,r); if(r.n===+o.chosen) start=i;
      return {id:String(r.n),title:w.name,sub:w.sub,mark:String(r.n),pic:function(){ var q=info(sid,i); return q?q:{src:"",facts:[],cap:""}; }}; });
    open({items:items,start:start,eyebrow:o.eyebrow||(D.year+" \u00b7 Choose the race"),pickLabel:o.pickLabel||"Race here",onPick:o.onPick,onClose:o.onClose,refocus:o.refocus}); return true; });
}
/* the year chooser: the year's own real course (the opening round's, or the first round of that year whose course is traced: the CEO, 2026-12-27: "all the other older years show the same picture"), the year's best riders */
function ownRound(sid){ var S=IDX&&IDX.s&&IDX.s[sid], i; if(!S) return -1; for(i=0;i<S.p.length;i++) if(S.p[i]!=null&&realId(IDX.ids[S.p[i]])) return i; return -1; }
/* "sx-2023-r02-san-diego" -> "San Diego"; an outdoor course has its name in the index */
function placeOf(id){ var c=IDX&&IDX.c&&IDX.c[id]; if(c&&c.n&&/^(real|g)-/.test(id)) return c.n; return String(id).replace(/^[a-z]+-\d{4}-r\d+-/,"").replace(/([a-z])(\d)$/,"$1-$2").split("-").map(function(w){ return w==="st"?"St.":w==="stlouis"?"St. Louis":w==="sandiego"?"San Diego":w.charAt(0).toUpperCase()+w.slice(1); }).join(" "); }
function years(o){
  var L=o.list||[]; if(!L.length) return Promise.resolve(false);
  return ready().then(function(ix){
    if(!ix||!ix.y) return false; var start=0, memo=[], pickK=[], nL=L.length, fwd=nL<2||L[0].year>=L[nL-1].year, q0, j;
    /* the round each year shows: its first traced one, then a drawn one; a place many years opened at has one traced course and one picture, so a year whose first is one of the three
       shown for the years after it takes its next round with a picture of its own (neighbours never alike, the newest year keeps its opener; the caption names the place and the round) */
    for(q0=0;q0<nL;q0++){ j=fwd?q0:nL-1-q0; pickK[j]=(function(s){ var y=ix.s[s.id], i, id, all=[], drawn=[], k=-1; if(!y) return -1;
      for(i=0;i<y.p.length;i++){ id=y.p[i]!=null?ix.ids[y.p[i]]:null; if(id&&id.slice(0,2)!=="k-") (realId(id)?all:drawn).push(i); }
      all=all.concat(drawn); for(i=0;i<all.length&&k<0;i++) if(memo.indexOf(ix.ids[y.p[all[i]]])<0) k=all[i];
      for(i=0;i<all.length&&k<0;i++) if(ix.ids[y.p[all[i]]]!==memo[memo.length-1]) k=all[i];
      if(k<0) k=ownRound(s.id); memo.push(k>=0?ix.ids[y.p[k]]:null); if(memo.length>3) memo.shift(); return k; })(L[j]); }
    var items=L.map(function(s,i){ if(s.id===o.chosen) start=i; var X=ix.y[s.id]||{t:[],o:""}, y=ix.s[s.id];
      return {id:s.id,title:String(s.year),sub:(o.long?o.long[s.series]+" \u00b7 ":"")+s.cls+" \u00b7 "+s.rounds+(s.rounds===1?" round":" rounds"),mark:String(s.year).slice(2),
        pic:function(){ var k=y?pickK[i]:-1, q=y?info(s.id,k<0?0:k):null; if(!q) return {src:"",facts:[],cap:"",rd:X.t}; var f=[["Opens at",X.o||"\u2014"],["Rounds",String(s.rounds)],["Champion",s.champion||"\u2014"]];
          return {src:q.src,small:q.small,facts:f,rd:X.t,cap:q.own&&!q.real?q.cap:!q.real?"No map of this year's tracks yet: a "+String(q.kind||"track").toLowerCase()+" of that time, in the game.":/^real-/.test(q.id)?"The real "+placeOf(q.id)+" track"+(k>0?", round "+(k+1)+" of "+s.year:"")+", photographed from the air in the game.":k===0?"The real "+(X.o||"opening")+" track of "+s.year+", photographed from the air in the game.":"The real "+placeOf(q.id)+" track of "+s.year+" (round "+(k+1)+"), photographed from the air in the game."}; }}; });
    open({items:items,start:start,eyebrow:o.eyebrow||"Choose the year",pickLabel:o.pickLabel||"Race this season",onPick:o.onPick,onClose:o.onClose,refocus:o.refocus}); return true; });
}
MX.TrackPick={fill:fill,ready:ready,info:info,rounds:rounds,years:years,close:function(){ if(OPEN) OPEN.close(true); },isOpen:function(){ return !!OPEN; },dir:DIR};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.TrackPick;
})(typeof window!=="undefined"?window:globalThis);
