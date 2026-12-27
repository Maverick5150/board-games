/* MOTOCROSS WAR - THE RIDER CARD AS A BROADCAST GRAPHIC (number 19, round 3). One look for the solo page, the Party TV and the phones: a picture of the man on his bike in his gear (r3d-portrait.js, the game's own 3D rider: his name, number, colours and his own posture),
   his number and name in a team-colour band, five bars, one sentence about how he rides, his form, and a place for his duels (the caller fills it). The picture fills in later (a placeholder with his number and colours shows at once; if the device cannot draw it the placeholder stays: no empty field).
   MXWar.RCard.html(c) -> the card's html; MXWar.RCard.mount(el, c) -> sets it and asks for the picture (returns the element); c = {name, num, color, accent, bike, year, dev, sub (one line: place, points), form: {w: "Good form", t: "Last: 3rd, 1st"}, duelsHtml (optional html)}.
   The words are styles.js's (Styles.card); nothing here is spoken or recorded. Plain ES5, one style element of its own (id mxc-css). */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.RCard) return;
var SRC=(function(){ try{ return document.currentScript&&document.currentScript.src||""; }catch(e){ return ""; } })();
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
var CSS=[
 ".mxc{--tc:#d8231f;--ta:#f2f2f6;position:relative;display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);grid-template-areas:'pic bars' 'pic form';gap:.15rem .9rem;align-items:stretch;margin:.1rem 0 .55rem;color:var(--text,#f3f5fa);font-family:var(--font-ui,system-ui,sans-serif)}",
 ".mxc__pic{grid-area:pic;position:relative;min-height:10.5rem;border-radius:.55rem;overflow:hidden;background:radial-gradient(120% 90% at 30% 85%,color-mix(in srgb,var(--tc) 55%,#10131c) 0,#141824 62%,#0c0e15 100%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)}",
 ".mxc__pic::before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(115deg,rgba(255,255,255,.035) 0 2px,transparent 2px 14px);pointer-events:none}",
 ".mxc__pic::after{content:'';position:absolute;left:0;right:0;bottom:0;height:34%;background:linear-gradient(180deg,transparent,rgba(8,9,13,.78));pointer-events:none}",
 ".mxc__img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 62%;opacity:0;transition:opacity .35s}.mxc__img.is-on{opacity:1}",
 ".mxc__ph{position:absolute;left:0;right:0;top:22%;text-align:center;font:italic 800 4.6rem/1 var(--font-ui,system-ui);color:rgba(255,255,255,.14);letter-spacing:-.02em;transition:opacity .35s}.mxc__pic.has-img .mxc__ph{opacity:0}",
 ".mxc__id{position:absolute;left:0;right:0;bottom:0;z-index:2;display:flex;align-items:stretch;gap:.5rem;padding:0 .55rem .5rem 0}",
 ".mxc__no{flex:none;display:grid;place-items:center;min-width:2.9rem;padding:.12rem .5rem .12rem .6rem;background:var(--tc);color:var(--ta);font:italic 800 1.55rem/1.1 var(--font-ui,system-ui);clip-path:polygon(0 0,100% 0,calc(100% - .5rem) 100%,0 100%);text-shadow:0 1px 0 rgba(0,0,0,.35)}",
 ".mxc__nm{min-width:0;display:grid;align-content:center;line-height:1.05;text-shadow:0 1px 3px rgba(0,0,0,.7)}.mxc__nm span{font:600 .78rem/1.1 var(--font-ui,system-ui);letter-spacing:.14em;text-transform:uppercase;color:#dfe5f3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mxc__nm b{font:italic 800 1.5rem/1.05 var(--font-ui,system-ui);letter-spacing:.01em;text-transform:uppercase;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
 ".mxc__bar{position:absolute;left:0;right:0;top:0;height:.28rem;background:linear-gradient(90deg,var(--tc) 0 62%,var(--ta) 62% 70%,transparent 70%);z-index:2}",
 ".mxc__bars{grid-area:bars;list-style:none;margin:0;padding:0;display:grid;gap:.34rem;align-content:start}.mxc__bars li{display:grid;grid-template-columns:4.6rem 1fr 1.9rem;gap:.45rem;align-items:center;font:700 .74rem/1 var(--font-ui,system-ui);letter-spacing:.09em;text-transform:uppercase;color:#cfd6e6}.mxc__bars b{font:800 .95rem/1 var(--font-ui,system-ui);letter-spacing:0;text-align:right;color:#fff;font-variant-numeric:tabular-nums}",
 ".mxc__t{position:relative;height:.5rem;border-radius:.1rem;background:rgba(255,255,255,.11);overflow:hidden;transform:skewX(-18deg)}.mxc__t i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,var(--tc),color-mix(in srgb,var(--tc) 55%,#fff))}",
 ".mxc__form{grid-area:form;display:grid;gap:.25rem;align-content:end}.mxc__line{margin:0;padding:.35rem .5rem;border-left:.22rem solid var(--tc);background:rgba(255,255,255,.06);font:500 .84rem/1.3 var(--font-ui,system-ui);color:#e9edf7}",
 ".mxc__chip{display:flex;flex-wrap:wrap;gap:.1rem .5rem;align-items:baseline;font:600 .76rem/1.25 var(--font-ui,system-ui);color:#cfd6e6}.mxc__chip b{padding:.04rem .45rem;background:var(--tc);color:var(--ta);font:800 .72rem/1.3 var(--font-ui,system-ui);letter-spacing:.1em;text-transform:uppercase;transform:skewX(-12deg)}.mxc__chip b span{display:inline-block;transform:skewX(12deg)}",
 ".mxc__duels{grid-column:1/-1;margin-top:.1rem}.mxc__duels h4{margin:0 0 .25rem;font:800 .74rem/1.2 var(--font-ui,system-ui);letter-spacing:.14em;text-transform:uppercase;color:#aab3c8}.mxc__duels ul{list-style:none;margin:0;padding:0;display:grid;gap:.25rem}.mxc__duels li{padding:.3rem .5rem;border-left:.22rem solid var(--ta);background:rgba(255,255,255,.05);font:500 .8rem/1.3 var(--font-ui,system-ui);color:#e3e8f4}",
 ".mxc__sub{grid-column:1/-1;margin:.05rem 0 0;font:500 .8rem/1.3 var(--font-ui,system-ui);color:#aab3c8}",
 ".mxc-ov{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:.7rem;overflow:auto;background:rgba(6,8,13,.975)}.mxc-ov__in{width:min(100%,36rem)}.mxc-ov__x{display:block;width:100%;min-height:3rem;margin-top:.4rem;border:0;border-radius:.7rem;background:#e7ca90;color:#1a1306;font:800 1.05rem/1 var(--font-ui,system-ui);cursor:pointer}",
 "@media (max-width:560px) and (orientation:portrait){.mxc{grid-template-columns:minmax(0,1fr);grid-template-areas:'pic' 'bars' 'form';gap:.55rem}.mxc__pic{min-height:0;aspect-ratio:16/10}.mxc__ph{font-size:5.2rem}}",
 "@media (max-height:430px) and (orientation:landscape){.mxc__pic{min-height:8.2rem}.mxc__bars{gap:.22rem}.mxc__bars li{font-size:.68rem}.mxc__line{font-size:.76rem;padding:.25rem .45rem}.mxc__nm b{font-size:1.25rem}.mxc__no{font-size:1.3rem}.mxc{margin-bottom:.3rem}}",
 "html[data-tv] .mxc{grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);gap:.2rem 1.4rem;margin:0}html[data-tv] .mxc__pic{min-height:0;align-self:stretch}html[data-tv] .mxp-rcw,html[data-tv] .mxp-rcw .mxc{height:100%}html[data-tv] #mxpPanel[data-kind=rcard] .mxp-pbody{overflow:hidden}html[data-tv] .mxc__bars li{font-size:1.05rem;grid-template-columns:7rem 1fr 3rem}html[data-tv] .mxc__bars b{font-size:1.3rem}html[data-tv] .mxc__t{height:.7rem}html[data-tv] .mxc__line{font-size:1.15rem}html[data-tv] .mxc__chip{font-size:1.05rem}html[data-tv] .mxc__chip b{font-size:1rem}html[data-tv] .mxc__nm b{font-size:2.2rem}html[data-tv] .mxc__nm span{font-size:1.05rem}html[data-tv] .mxc__no{font-size:2.2rem;min-width:4.2rem}"
].join("\n");
function css(){ if(document.getElementById("mxc-css")) return; var s=document.createElement("style"); s.id="mxc-css"; s.textContent=CSS; (document.head||document.documentElement).appendChild(s); }
function split(n){ n=String(n||""); var i=n.indexOf(" "); return i<0?["",n]:[n.slice(0,i),n.slice(i+1)]; }
function html(c){
  var Y=MX.Styles, k=Y?Y.card(c.name,c.dev||null,c.year):{bars:[],line:""}, nm=split(c.name), f=c.form||null;
  return '<div class="mxc" style="--tc:'+esc(c.color||"#d8231f")+';--ta:'+esc(c.accent||"#f2f2f6")+'" data-name="'+esc(c.name)+'">'+
    '<div class="mxc__pic"><span class="mxc__bar"></span><span class="mxc__ph" aria-hidden="true">'+esc(c.num)+'</span><img class="mxc__img" alt="'+esc(c.name)+' on his bike" hidden>'+
      '<div class="mxc__id"><span class="mxc__no">'+esc(c.num)+'</span><span class="mxc__nm"><span>'+esc(nm[0])+(c.bike?" · "+esc(c.bike):"")+'</span><b>'+esc(nm[1])+'</b></span></div></div>'+
    '<ul class="mxc__bars">'+k.bars.map(function(b){ return '<li><span>'+esc(b[0])+'</span><span class="mxc__t" role="img" aria-label="'+esc(b[0])+' '+b[1]+' of 100"><i style="width:'+Math.max(4,b[1])+'%"></i></span><b>'+b[1]+'</b></li>'; }).join("")+'</ul>'+
    '<div class="mxc__form"><p class="mxc__line">'+esc(k.line)+'</p>'+(f?'<p class="mxc__chip"><b><span>'+esc(f.w)+'</span></b>'+(f.t?'<span>'+esc(f.t)+'</span>':'')+'</p>':'')+'</div>'+
    (c.duels&&c.duels.length?'<div class="mxc__duels"><h4>The duels</h4><ul>'+c.duels.map(function(d){ return '<li>'+esc(d)+'</li>'; }).join("")+'</ul></div>':'')+
    (c.sub?'<p class="mxc__sub">'+esc(c.sub)+'</p>':'')+'</div>';
}
var IMP=null;
function loadPortrait(){
  if(IMP) return IMP;
  IMP=new Promise(function(res,rej){
    try{ var u=SRC?new URL("r3d-portrait.js",SRC).href:new URL("r3d-portrait.js",document.baseURI).href, im=new Function("u","return import(u)"); im(u).then(res,rej); }catch(e){ rej(e); }
  });
  return IMP;
}
/* the picture: asked once the card is on screen; a card closed before it is ready simply never shows it (el.isConnected) */
function mount(el,c,o){
  css(); el.innerHTML=html(c); var root=el.querySelector(".mxc"), pic=el.querySelector(".mxc__pic"), im=el.querySelector(".mxc__img"); o=o||{};
  var tv=document.documentElement.hasAttribute("data-tv"), w=o.w||(g.innerWidth<600?640:800), h=Math.round(w*0.625);
  try{ var bw=pic.clientWidth, bh=pic.clientHeight; if(bw>40&&bh>40) h=Math.round(w*Math.max(0.38,Math.min(0.75,bh/bw))); }catch(e){}   /* (the picture is drawn as tall as its box is: nothing is cropped) */
  if(o.noPic||(g.location&&/[?&]gl=0(&|$)/.test(g.location.search))) return root;
  loadPortrait().then(function(m){
    if(!m||!m.supported||!m.supported()||!root.isConnected) return null;
    return m.portrait({name:c.name,num:c.num,color:c.color,accent:c.accent,year:c.year,dev:c.dev||null},w,h,{pose:o.pose||"turn"}).then(function(cv){
      if(!cv||!root.isConnected) return; try{ im.src=cv.toDataURL("image/webp",0.9); }catch(e){ return; } im.hidden=false; im.onload=function(){ im.classList.add("is-on"); pic.classList.add("has-img"); }; if(im.complete){ im.classList.add("is-on"); pic.classList.add("has-img"); } });
  }).then(null,function(){});
  return root;
}
/* his form today from what the season (memory.js) has seen: Memory.form's share of the winner's points, smoothed over the rounds so far -> a word and the last results */
function ordn(n){ var t=n%100; return n+((t>=11&&t<=13)?"th":(["th","st","nd","rd"][n%10]||"th")); }
function formOf(G,id){
  var M=MX.Memory, f=null; try{ f=M&&M.form?M.form(G,id,G.ri,null):null; }catch(e){ f=null; }
  if(!f||!f.n) return {w:"Fresh start",t:"No round ridden yet"}; if(!f.list.some(function(x){ return x>0; })) return {w:"Steady",t:"Has not finished a round yet"};
  var w=f.r>=0.72?"On fire":f.r>=0.52?"Good form":f.r>=0.34?"Steady":"Searching", L=f.list.filter(function(x){ return x>0; }).slice(-3).map(ordn);
  return {w:w,t:L.length?"Last: "+L.join(", "):""};
}
/* the colours of a make as the race view takes them: [team, ink] -> the second colour of the picture (the same line as the solo page's race) */
function accent(m){ return m[0]==="#f2f4f8"?"#183a8c":(m[1]==="#0b0a12"?"#16161c":"#f2f2f6"); }
/* the card over everything (the phones: a tap on a rider's name): its picture, bars, sentence and form, and a Close button (also Escape, also a tap outside) */
function overlay(c,o){
  css(); var old=document.getElementById("mxc-ov"); if(old&&old.parentNode) old.parentNode.removeChild(old);
  var d=document.createElement("div"); d.id="mxc-ov"; d.className="mxc-ov"; d.setAttribute("role","dialog"); d.setAttribute("aria-modal","true"); d.setAttribute("aria-label",c.name+" rider card");
  d.innerHTML='<div class="mxc-ov__in"><div class="mxc-ov__m"></div><button type="button" class="mxc-ov__x">Close</button></div>'; document.body.appendChild(d);
  mount(d.querySelector(".mxc-ov__m"),c,o);
  function shut(){ document.removeEventListener("keydown",key,true); if(d.parentNode) d.parentNode.removeChild(d); }
  function key(e){ if(e.key==="Escape"||e.keyCode===27){ e.preventDefault(); shut(); } }
  d.querySelector(".mxc-ov__x").addEventListener("click",shut); d.addEventListener("click",function(e){ if(e.target===d) shut(); }); document.addEventListener("keydown",key,true);
  setTimeout(function(){ var b=d.querySelector(".mxc-ov__x"); if(b&&b.focus) try{ b.focus(); }catch(e){} },30); return d;
}
MX.RCard={html:html,mount:mount,css:css,formOf:formOf,accent:accent,overlay:overlay};
})(typeof window!=="undefined"?window:globalThis);
