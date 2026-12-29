/* MOTOCROSS WAR - THE SHOW SCREEN (MXWar.ShowUI; number 14, helper B): what the viewer sees of a show (show.js): real race TV, big and readable on a Fire TV (960x540: every size is in
   vh, so it follows the picture), a bug ("HIGHLIGHTS"), titles, a lower third for every clip (number, name, what happened, how close), a slim ticker with the order, one hint.
   ONE press ends the whole show: any key of the remote (OK / Back), a tap, a click. The press is eaten (it never reaches the results behind it).
   Both pages call the same thing:   MXWar.ShowUI.run("pre" | "post", G, api) -> Promise("end" | "skip" | "none")
     api = { V: view or null (V.clip / V.clipStop / V.seen when helper A's r3d-show.js is there), fast: bool (Game speed Fast: half as many clips), tv: bool,
             seg(seg, i, n): the page's hook for every segment that goes on (announcers, phones), end(why): the page's hook when it is over, race: the race (pre) }
   Without V.clip (or when it cannot play a moment) a clip is a STILL: the number and name big, the facts, and for a finish the gap between the two riders drawn to scale.
   Nothing here touches the race: the live state, the results and the saves are exactly as before. No playing cards: the words here never speak of cards. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.ShowUI) return;
var doc=g.document, root=null, st=null, CSSID="mxShowCss";
var CSS=[
".mxs{position:fixed;left:0;top:0;right:0;bottom:0;z-index:9500;color:#fff;font-family:'MXW Barlow Condensed','Barlow Condensed','Arial Narrow',Arial,sans-serif;overflow:hidden;cursor:pointer;-webkit-user-select:none;user-select:none;touch-action:manipulation}",
".mxs *{box-sizing:border-box}",
".mxs-bg{position:absolute;left:0;top:0;right:0;bottom:0;background:radial-gradient(120% 90% at 30% 35%,#1e2a44 0%,#0a0e18 60%,#05070c 100%);transition:opacity .35s}",
".mxs.is-still .mxs-bg{background:radial-gradient(120% 90% at 30% 35%,#26334d 0%,#0c111c 60%,#05070c 100%)}",
".mxs.is-clip:not(.is-still) .mxs-bg{background:linear-gradient(180deg,rgba(0,0,0,0) 62%,rgba(0,0,0,.62) 100%)}",
".mxs-top{position:absolute;left:3vh;top:2.6vh;display:flex;align-items:stretch;height:6vh;transition:opacity .3s}",
".mxs-bug{display:flex;align-items:center;padding:0 2.2vh;background:#d4111c;color:#fff;font-weight:800;font-size:3.6vh;letter-spacing:.12em;text-transform:uppercase}",
".mxs-where{display:flex;align-items:center;padding:0 2.2vh;background:rgba(10,13,22,.9);font-weight:600;font-size:3.2vh;letter-spacing:.04em}",
".mxs-tag{position:absolute;right:3vh;top:2.6vh;height:6vh;display:flex;align-items:center;padding:0 2.2vh;background:rgba(10,13,22,.9);border-bottom:.5vh solid #ffb300;font-weight:700;font-size:3.2vh;letter-spacing:.1em;text-transform:uppercase}",
".mxs-main{position:absolute;left:6vh;right:6vh;top:22vh;transition:opacity .35s,transform .35s}",
".mxs-eye{font-weight:700;font-size:3.4vh;letter-spacing:.14em;text-transform:uppercase;color:#ffb300;margin-bottom:1.2vh}",
".mxs-big{font-weight:800;font-size:11vh;line-height:1.02;text-transform:uppercase;text-shadow:0 .5vh 2vh rgba(0,0,0,.6)}",
".mxs-big.is-mid{font-size:8.6vh}",
".mxs-small{margin-top:2.2vh;font-weight:600;font-size:4vh;line-height:1.25;color:#e8ecf5;max-width:84vw}",
".mxs-pl{display:inline-flex;align-items:center;justify-content:center;min-width:8vh;height:6.4vh;padding:0 1.4vh;margin-right:2vh;border-radius:.8vh;font-weight:800;font-size:4.4vh;vertical-align:middle;box-shadow:0 .3vh 1vh rgba(0,0,0,.5)}",
".mxs-lt{position:absolute;left:0;bottom:11.5vh;max-width:92vw;display:flex;flex-direction:column;transform:translateX(-102%);transition:transform .38s cubic-bezier(.2,.8,.2,1)}",
".mxs-lt.is-on{transform:none}",
".mxs-lt1{display:flex;align-items:center;padding:1.2vh 3vh 1vh 3vh;background:rgba(255,255,255,.96);color:#0b1020;font-weight:800;font-size:6.2vh;text-transform:uppercase;line-height:1.05;white-space:nowrap}",
".mxs-lt1 .mxs-pl{height:6vh;font-size:4.2vh;margin-right:2vh}",
".mxs-lt2{padding:1vh 3vh 1.1vh;background:#d4111c;color:#fff;font-weight:700;font-size:4vh;letter-spacing:.02em;white-space:nowrap}",
".mxs-still{position:absolute;left:6vh;right:6vh;top:17vh;bottom:30vh;display:none;align-items:center;justify-content:center;flex-direction:column}",
".mxs.is-still .mxs-still{display:flex}",
".mxs-sbig{font-weight:800;font-size:14vh;line-height:1;text-transform:uppercase;text-shadow:0 .6vh 2.4vh rgba(0,0,0,.7);text-align:center}",
".mxs-sk{margin-top:1.6vh;font-weight:700;font-size:4.4vh;letter-spacing:.18em;text-transform:uppercase;color:#ffb300}",
".mxs-gap{position:relative;width:100%;height:15vh;margin-top:3vh}",
".mxs-gap i{position:absolute;top:0;bottom:0;width:.7vh;background:repeating-linear-gradient(180deg,#fff 0 1.6vh,#111 1.6vh 3.2vh)}",
".mxs-gap b{position:absolute;top:50%;margin-top:-4vh}",
".mxs-gap s{position:absolute;top:100%;font-style:normal;text-decoration:none;font-weight:800;font-size:4.6vh;color:#ffb300;margin-top:.6vh}",
".mxs-tick{position:absolute;left:0;right:0;bottom:0;height:7.6vh;display:flex;align-items:center;gap:3vh;padding:0 3vh;background:rgba(8,11,19,.94);border-top:.5vh solid #d4111c;font-weight:700;font-size:3.3vh;white-space:nowrap;overflow:hidden}",
".mxs-tick u{text-decoration:none;color:#ffb300;font-weight:800;letter-spacing:.1em;margin-right:.6vh}",
".mxs-hint{position:absolute;right:3vh;bottom:9.2vh;font-weight:600;font-size:3.1vh;color:#cfd6e6;background:rgba(8,11,19,.7);padding:.5vh 1.6vh;border-radius:.8vh}",
".mxs-prog{position:absolute;left:0;right:0;top:0;height:.9vh;display:flex;gap:.5vh}",
".mxs-prog i{flex:1;background:rgba(255,255,255,.22)}",
".mxs-prog i.is-on{background:#d4111c}.mxs-prog i.is-done{background:rgba(255,255,255,.8)}",
".mxs-rows{margin-top:2.6vh;display:flex;flex-direction:column;gap:1vh}",
".mxs-row{display:flex;align-items:center;font-weight:700;font-size:4.6vh;background:rgba(10,13,22,.82);padding:.5vh 2vh;max-width:78vw}",
".mxs-row .mxs-pl{width:11vh;margin-right:2.4vh;height:5.4vh;font-size:3.8vh}",
".mxs-main.is-pts{top:14vh}",
".mxs-main.is-pts .mxs-rows{margin-top:1.4vh;gap:.6vh}",
".mxs-row span{margin-left:auto;padding-left:4vh;color:#ffb300}",
".mxs-row em{font-style:normal;width:6vh;color:#9fb0cf}",
".mxs.is-photo .mxs-still{display:block;left:0;right:0;top:0;bottom:0}",
".mxs-ph{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;transform-origin:60% 55%;animation:mxsPush 5s linear forwards}",
"@keyframes mxsPush{from{transform:scale(1)}to{transform:scale(1.09)}}",
".mxs.is-photo .mxs-bg{background:#05070c}",
".mxs.is-quiet .mxs-main,.mxs.is-quiet .mxs-top{opacity:0}",
".mxs.is-quiet .mxs-lt{transform:translateX(-102%)}",
".mxs-wipe{position:absolute;left:-12%;top:0;width:124%;height:100%;pointer-events:none;opacity:0;background:linear-gradient(90deg,#0a0e18 0%,#0a0e18 88%,#fff 88%,#fff 91%,#d4111c 91%,#d4111c 100%);z-index:5}",
".mxs-wipe.is-go{animation:mxsWipe .24s cubic-bezier(.45,0,.55,1) forwards}",
".mxs-wipe.is-dip{left:0;width:100%;background:#0a0e18;animation:mxsDip .26s linear forwards}",
".mxs-wipe.is-soft{left:0;width:100%;background:#04060b;transform:none;animation:mxsSoft .42s ease-in-out forwards}.mxs-wipe.is-soft b{display:none}",
"@keyframes mxsSoft{0%{opacity:0}38%{opacity:.92}100%{opacity:0}}",
"@keyframes mxsWipe{0%{opacity:1;transform:translateX(-100%) skewX(-12deg)}37%{opacity:1;transform:translateX(0) skewX(-12deg)}100%{opacity:1;transform:translateX(100%) skewX(-12deg)}}",
"@keyframes mxsDip{0%{opacity:0}45%{opacity:.75}100%{opacity:0}}",
".mxs.is-reduced *{transition:none!important}.mxs.is-reduced .mxs-wipe{display:none}",
"body.mx-showing .bg-topbar,body.mx-showing #youBox,body.mx-showing #tower,body.mx-showing #towerHead,body.mx-showing #towerSub,body.mx-showing #camBtn,body.mx-showing #banner,body.mx-showing #flipBtn,body.mx-showing .mx-fly,body.mx-showing #mxpTower,body.mx-showing #mxpHead,body.mx-showing #mxpFly,body.mx-showing #v3hold,body.mx-showing .mx-rhead,body.mx-showing .mx-acts,body.mx-showing .mx-stat,body.mx-showing #capBand,body.mx-showing #mxpCap,body.mx-showing .bg-hintbar,body.mx-showing .mx-gate,body.mx-showing #gate,body.mx-showing #rivChip,body.mx-showing #lapChip,body.mx-showing #stdBtn,body.mx-showing #skipBtn,body.mx-showing #autoBtn,body.mx-showing .mx-tower,body.mx-showing .mx-chip,body.mx-showing .mx-dust,body.mx-showing .mxp-chip,body.mx-showing .mxp-fam,body.mx-showing #mxpPip,body.mx-showing #mxpClock,body.mx-showing .mxp-bar{visibility:hidden!important}",
"html body.mx-showing.mx-3d .mx-arena{position:fixed!important;left:0!important;top:0!important;right:0!important;bottom:0!important;width:auto!important;height:auto!important;max-height:none!important;margin:0!important;border-radius:0!important;z-index:9400!important}",
"body.mx-showing.mx-3d .mx-v3{height:100%!important}",
".mxs-cols{margin-top:2vh;display:grid;grid-template-columns:repeat(3,auto);justify-content:start;gap:.8vh 5vh;font-weight:800;font-size:5.2vh;text-transform:uppercase;text-shadow:0 .4vh 1.6vh rgba(0,0,0,.8)}",
".mxs-cols span{display:flex;align-items:baseline}",
".mxs-cols em{font-style:normal;width:5vh;color:#ffb300;font-size:3.6vh}",
".mxs.is-clip .mxs-main{text-shadow:0 .4vh 2vh rgba(0,0,0,.9)}",
".mxs-cap{position:absolute;left:3vh;bottom:2.2vh;max-width:78vw;font-weight:600;font-size:3.2vh;line-height:1.2;color:#e8ecf5;background:rgba(8,11,19,.78);padding:.5vh 1.6vh;border-left:.6vh solid #ffb300;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
".mxs-cap:empty{display:none}",
".mxs-main.is-ovl{top:6.5vh;left:4vh;right:auto;max-width:58vw;pointer-events:none}",
".mxs-main.is-ovl .mxs-big{font-size:7.6vh;line-height:1.02}",
".mxs-main.is-ovl .mxs-small{margin-top:.8vh;font-size:3.6vh;text-shadow:0 .4vh 1.4vh rgba(0,0,0,.9)}",
".mxs-main.is-gone{opacity:0;transform:translateY(-1.2vh)}",
".mxs-slo{position:absolute;right:3vh;top:10.6vh;padding:.4vh 1.6vh;background:rgba(10,13,22,.82);border-left:.5vh solid #ffb300;font-weight:700;font-size:2.8vh;letter-spacing:.12em;opacity:0;transition:opacity .25s}",
".mxs-slo.is-on{opacity:1}",
".mxs.has-tick .mxs-cap{bottom:8.8vh}",
".mxs.has-tick .mxs-lt{bottom:19vh}",
"@media (max-aspect-ratio:1/1){",
".mxs-top{left:2vw;top:1.6vw;height:9vw}.mxs-bug{font-size:4.6vw;padding:0 2.4vw}.mxs-where{font-size:4vw;padding:0 2.4vw}",
".mxs-top .mxs-where{max-width:46vw;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}",
".mxs-tag{right:2vw;top:12.5vw;height:8vw;font-size:4vw;padding:0 2.4vw}",
".mxs-main{left:5vw;right:5vw;top:28vw}.mxs-eye{font-size:4.6vw}",
".mxs-big{font-size:13vw;overflow-wrap:anywhere}.mxs-big.is-mid{font-size:10vw;overflow-wrap:anywhere}",
".mxs-sbig{font-size:15vw;overflow-wrap:anywhere}.mxs-sk{font-size:5vw}",
".mxs-still{left:5vw;right:5vw;top:30vw;bottom:70vw}",
".mxs-lt{max-width:100vw;bottom:34vw}.mxs.has-tick .mxs-lt{bottom:42vw}",
".mxs-lt1{font-size:6.4vw;padding:2vw 3vw;white-space:normal;max-width:96vw}.mxs-lt1 .mxs-pl{height:8vw;font-size:5vw;margin-right:2.4vw;flex:none}",
".mxs-lt2{font-size:4.6vw;padding:1.6vw 3vw;white-space:normal;max-width:96vw}",
".mxs-row{font-size:5vw;max-width:90vw;padding:1vw 2.4vw}.mxs-row .mxs-pl{height:6.4vw;width:11vw;font-size:4.4vw}.mxs-row em{width:7vw}",
".mxs-cols{font-size:6vw;gap:1.6vw 4vw}.mxs-cols em{width:5vw;font-size:4vw}.mxs-small{font-size:5vw;max-width:90vw}",
".mxs-cap{left:2vw;bottom:2vw;max-width:96vw;font-size:4vw;padding:1vw 2vw;white-space:normal}",
".mxs-hint{font-size:3.6vw;bottom:26vw;right:2vw;padding:.8vw 2vw}",
".mxs-tick{height:11vw;font-size:4.4vw;gap:3vw;padding:0 3vw}.mxs.has-tick .mxs-cap{bottom:12vw}",
"}"
].join("\n");

function css(){ if(!doc||doc.getElementById(CSSID)) return; var s=doc.createElement("style"); s.id=CSSID; s.textContent=CSS+"\n"+(MX.ShowPics&&MX.ShowPics.css||""); doc.head.appendChild(s); }
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function onTV(){ try{ return doc.documentElement.hasAttribute("data-tv"); }catch(e){ return false; } }
function reduced(){ try{ return !!(g.matchMedia&&g.matchMedia("(prefers-reduced-motion: reduce)").matches); }catch(e){ return false; } }
function chip(G,id){
  var R=G&&G.riders&&G.riders[id]; if(!R) return "";
  var bg="#f2f4f8", fg="#183a8c", A=MX.Art; try{ var c=A&&A.mk?A.mk(R.bike):null; if(c&&c[0]){ bg=c[0]; fg=bg==="#f2f4f8"?"#183a8c":"#f2f2f6"; } }catch(e){}
  return '<span class="mxs-pl" style="background:'+bg+";color:"+fg+'">'+esc(R.plate)+"</span>";
}

/* ---------------- the show in progress ---------------- */
function mount(kind,api){
  css(); unmount();
  root=doc.createElement("div"); root.id="mxShow"; root.className="mxs"+(reduced()?" is-reduced":""); root.setAttribute("data-show",kind); root.setAttribute("role","status"); root.setAttribute("aria-live","polite");
  root.innerHTML='<div class="mxs-bg"></div><div class="mxs-still" id="mxsStill"></div><div class="mxs-top" id="mxsTop"></div><div class="mxs-tag" id="mxsTag" hidden></div><div class="mxs-main" id="mxsMain"></div>'+
    '<div class="mxs-lt" id="mxsLt"></div><div class="mxs-tick" id="mxsTick" hidden></div><div class="mxs-slo" id="mxsSlo">SLOW MOTION</div><div class="mxs-cap" id="mxsCap"></div><div class="mxs-hint" id="mxsHint">'+(api.tv||onTV()?"OK: skip":"Tap to skip")+'</div><div class="mxs-prog" id="mxsProg"></div><div class="mxs-wipe" id="mxsWipe"><b>MXW</b></div>';
  if(kind==="pre"&&api&&api.V&&api.V.pre&&MX.ShowPics) root.className+=" is-3d";   /* (the programme: the live picture from the first frame, never the dark card first; show-pics.js decides per segment) */
  doc.body.appendChild(root); try{ doc.body.classList.add("mx-showing"); }catch(e){}
  return root;
}
function unmount(){ if(root&&root.parentNode) root.parentNode.removeChild(root); root=null; try{ doc.body.classList.remove("mx-showing"); }catch(e){} }
function $(id){ return doc.getElementById(id); }

function tickHTML(G,order){
  if(!order||!order.length) return "";
  var six=order.slice(0,6), last=function(id){ var R=G.riders[id]; return R?(R.name||"").split(" ").slice(-1)[0]:""; }, cnt={};
  six.forEach(function(id){ var k=last(id).toUpperCase(); cnt[k]=(cnt[k]|0)+1; });   /* (two of one family name in the six: the first name's letter stands before it) */
  return '<u>'+(order.label||"RESULT")+'</u>'+six.map(function(id,i){ var R=G.riders[id], n=last(id); if(!R) return ""; if(cnt[n.toUpperCase()]>1&&R.name) n=R.name.charAt(0)+". "+n; return (i+1)+" "+esc(n.toUpperCase()); }).join("&nbsp;&nbsp;");
}

function stillHTML(G,seg){
  var m=seg.m, lt=seg.lt, h="", R=G.riders;
  var k=m.k, word={finish:"The finish",near:"Photo finish",lead:"For the lead",pass:"The pass",fall:"Down",holeshot:"The start",win:"The winner",battle:"The battle",lastlap:"Last lap",form:"The winner"}[k]||"";
  h+='<div class="mxs-sbig">'+chip(G,lt.id)+esc(R[lt.id]?R[lt.id].name.split(" ").slice(-1)[0]:"")+"</div><div class=\"mxs-sk\">"+esc(word)+"</div>";
  if((k==="finish"||k==="near")&&m.gap!=null&&lt.id2){
    var pct=Math.min(34,Math.max(5,m.gap*34/Math.max(0.35,Math.min(1.4,m.gap*1.6))));   /* the gap, to scale up to a second and a bit */
    h+='<div class="mxs-gap"><i style="left:88%"></i><b style="left:'+(88-2.5)+'%;transform:translateX(-100%)">'+chip(G,lt.id)+'</b><b style="left:'+(88-pct)+'%;transform:translateX(-100%)">'+chip(G,lt.id2)+'</b><s style="left:'+(88-pct/2)+'%;transform:translateX(-50%)">'+esc(window.MXWar.Show.fmtGap(m.gap))+"</s></div>";
  }
  return h;
}

/* ---------------- run ---------------- */
var hold=null;   /* a show that waits for the end of the last live sentence */
function run(kind,G,api){
  api=api||{};
  var SH=MX.Show;
  return new Promise(function(resolve){
    if(!doc||!SH||!G){ resolve("none"); return; }
    if(st||hold){ resolve("none"); return; }
    var V=api.V||null;
    function go(segs){
      if(!segs||!segs.length){ resolve("none"); return; }
      var LO=MX.boothLineOut; if(typeof LO!=="function"){ start(kind,G,api,segs,resolve); return; }
      /* (2026-12-29) the last sentence of the live call is said to its end before the show begins, 6 s at most; a press meanwhile ends the show as always */
      var h={done:false}; hold=h; h.end=function(why){ if(h.done) return; h.done=true; clearTimeout(h.to); if(hold===h) hold=null; if(why||st) resolve(why||"none"); else start(kind,G,api,segs,resolve); };
      h.to=setTimeout(function(){ h.end(); },7000); try{ LO(6000).then(function(){ h.end(); },function(){ h.end(); }); }catch(e){ h.end(); }
    }
    if(kind==="pre"){ var t0=Date.now(), mv=!!(V&&V.clip&&V.clipTake&&V.mode==="gate"), W=function(){ var ok=true, dayOk=true, wm=false; try{ ok=!api.ready||api.ready(); }catch(e){ ok=true; } try{ wm=!!(V&&V.warming&&V.warming()); }catch(e){} mv=!!(V&&V.clip&&V.clipTake&&V.mode==="gate"); try{ dayOk=!SH.prepDay||SH.prepDay(G); if(ok&&mv&&SH.ride) SH.ride(G); }catch(e){ dayOk=true; } if(ok&&!wm&&(dayOk||Date.now()-t0>7000)||Date.now()-t0>(wm||(V&&V.clipTake&&!ok)?90000:14000)) go(SH.pre(G,G.ri,api.race||G.race,{fast:!!api.fast,flown:!!api.flown,mv:mv})); else setTimeout(W,150); }; W(); return; }   /* (the first picture of the 3D view stands before the show starts: never a dark empty screen; a place that is still being built is waited for, 90 s at most, under the page's own card of the track: a show without its moving pictures is no show, 2026-12-27) */
    /* post: the scan of the finished race (started when the flag fell) may still be running: wait for it a few seconds at most, never longer */
    var done=false, to=setTimeout(function(){ if(done) return; done=true; resolve("none"); },5000);
    SH.prepare(G,false);
    SH.ready(function(ms0){
      if(done) return; done=true; clearTimeout(to);
      if(ms0==null){ resolve("none"); return; }
      var seen=null; try{ seen=V&&V.seen?V.seen():null; }catch(e){ seen=null; }
      var ms=SH.moments(G,seen);
      go(SH.post(G,ms||[],{fast:!!api.fast}));
    });
  });
}

/* (2026-12-28) the show's caption follows the voice at once: one listener for the page, it calls the show that is on (after the booth has marked the line: a microtask) */
var capFn=null, capOn=false;
function capHook(){ if(capOn) return; var V=g.BGVoice; if(!V||!V.onCaption) return; capOn=true; V.onCaption(function(){ var f=capFn; if(f) Promise.resolve().then(function(){ try{ f(); }catch(e){} }); }); }

function start(kind,G,api,segs,resolve){
  var el=mount(kind,api), V=api.V||null, i=-1, T=0, born=Date.now(), over=false, kp=MX.Show.last(), slotOn=false;
  var order=null; try{ var lr=G.last; if(kind==="post"&&lr&&lr.order){ order=lr.order.slice(0,6); order.label="FINAL"; } }catch(e){}
  var prog=$("mxsProg"); prog.innerHTML=segs.map(function(){ return "<i></i>"; }).join("");
  var where=""; try{ var pst=kind==="post"&&kp; var c=G.cal[pst&&kp.ri!=null?kp.ri:G.ri]||{}, dc=MX.Day&&MX.Day.small(G)?MX.Day.nick(G).cls+" ":""; where=(c.city||c.venue||"")+" · "+dc+(pst?kp.label:(segs.raceLabel||"")); where=where.replace(/ · $/,""); }catch(e){}   /* (a race of the smaller class says its class: "Los Angeles · 125 West Main Event") */
  if(kind==="post"&&MX.Photos){ try{ var cc=G.cal[kp&&kp.ri!=null?kp.ri:G.ri]||{}; MX.Photos.begin({key:(kp&&kp.key)||"",venue:cc.venue||cc.city||"",label:kp&&kp.label||"",year:G.year}); }catch(e){} }   /* number 14-pre: this race's stills for the next place's look back */
  $("mxsTop").innerHTML='<b class="mxs-bug">'+(kind==="pre"?"Coming up":"Highlights")+'</b><span class="mxs-where" id="mxsWhere">'+esc(where)+"</span>";
  if(order&&order.length){ $("mxsTick").innerHTML=tickHTML(G,order); $("mxsTick").hidden=false; el.classList.add("has-tick"); }
  st={ kind:kind, el:el, segs:segs, i:-1, end:end, V:V };

  /* the clips' lenses are searched while the clip before plays (V.clipPrep), and a clip takes over from the one before without a gap on the screen (r3d-show.js): the wipe covers the cut */
  /* K: the race a moment belongs to (show.js): the one that has just been run plays as it is; another race of today is played with its own riders (cast), a qualifying ride with one man alone on the track (only) */
  function raceOf(K,m,sp){ if(K&&K.R&&!(kind==="post"&&K===MX.Show.last())){ sp.G=K.R; if(K.ride) sp.only=[m.a]; else { try{ sp.cast=MX.Show.cast(G,K); }catch(e){} } } return sp; }
  function specOf(seg){ return raceOf(seg.K,seg.m,specOf0(seg)); }
  function specOf0(seg){ return { t0:seg.m.t0, t1:seg.m.t1, tm:seg.m.tm, a:seg.m.a, d:seg.m.d, k:seg.m.k, two:seg.m.k==='finish'||(seg.m.k==='near'&&seg.m.gap!=null&&seg.m.gap<0.2), slow:seg.slow?0:1, rec:seg.rec||null, back:seg.back?1:0, one:seg.one?1:0, cold:seg.cold?1:0, hero:seg.hero?1:0, hi:seg.hi?1:0, brief:seg.brief?1:0 }; }
  function keyOfSeg(seg){ var m=seg.m; try{ if(V&&V.clipKey) return V.clipKey(specOf(seg)); }catch(e){} return (m.k||"")+"|"+(m.tm|0)+"|"+m.a+"|"+m.d; }
  function prepFrom(j){ if(!V||!V.clipPrep) return; var s1=segs[j]; if(s1&&reelOK(s1)){ reelPick(s1); if(RL.q) try{ V.clipPrep(reelSpec(RL.q)); }catch(e){} return; } for(var q=j;q<segs.length;q++){ var sg=segs[q]; if(sg.k==="clip"&&sg.m){ try{ V.clipPrep(specOf(sg)); }catch(e){} return; } } }
  /* THE REEL (the CEO, 2026-12-27: "the announcer should be talking about it, and you should be watching at the same time ... right now it's just still shots of a bike"): under every card that is talked over, before and after the race, riders are riding: the men of the card in
     their own plays of today, one clip after the other until the card is over (show.js reel). Only the first look at the place from the air and the riders at the gate just before the start are the live picture. */
  var RL={ q:null, seg:null, used:{}, bad:0, on:false };
  /* 2026-12-28 ("never a repeat"): the footage under a card is never a play this show shows as its own (or keeps in reserve): the reel takes other plays of the race or the man riding */
  try{ var SHq=MX.Show, K0q=SHq&&SHq.last?SHq.last():null; if(SHq&&SHq.reelKey) segs.concat(segs.spare||[]).forEach(function(s){ if(s&&s.k==="clip"&&s.m){ var Kx=s.K||K0q; if(Kx&&Kx.key) RL.used[SHq.reelKey(Kx,s.m)]=1; } }); }catch(e){}
  function live1(seg){ if(seg.ride&&seg.sec&&V&&V.clipTake) return false; return !!(seg.venue||seg.tag==="THE PLACE"||seg.tag==="THE TRACK"||seg.tag==="THE CROWD"||seg.tag==="AT THE GATE"); }   /* (ride: a stop of the lap has a man riding through it from the first frame, never the empty track) */
  function reelOK(seg){ return !!(V&&V.clip&&V.clipTake&&MX.Show.reel&&RL.bad<4&&seg&&seg.k!=="clip"&&seg.k!=="slot"&&!(seg.k==="next"&&seg.m)&&!live1(seg)); }
  function reelPick(seg){ if(RL.q&&RL.seg===seg) return RL.q; var q=null, gq=seg&&seg.G||G; try{ q=(MX.RaceShow&&MX.RaceShow.reel&&MX.RaceShow.reel(gq,kind,seg,RL.used))||MX.Show.reel(gq,kind,seg,RL.used); if(q) MX.Show.reelTake(q,RL.used); }catch(e){ q=null; } RL.q=q; RL.seg=seg; return q; }   /* (seg.G: a segment of the other class of the evening takes its pictures from that class's races) */
  function reelSpec(q){ var m=q.m; return raceOf(q.K,m,{ t0:m.t0, t1:m.t1, tm:m.tm, a:m.a, d:m.d, k:m.k, two:false, slow:1, rec:null, back:0, one:1, cold:m.cold?1:0, hurry:1 }); }
  /* spec -> a promise of the clip: the picture that is on goes on until the new lens is found (1.4 s at most), then the clip takes over in one cut */
  function takeClip(sp,still,then){ return new Promise(function(res){ var t0=Date.now(); sp.hurry=1; try{ V.clipPrep(sp); }catch(e){} (function w(){ if(over||still&&!still()){ res(false); return; } var ok=true, busy=false; try{ ok=!V.clipReady||V.clipReady(sp); }catch(e){} try{ busy=!!V.clipInfo(); }catch(e){}
      if(!busy||ok||Date.now()-t0>1400){ var p=null; try{ p=V.clipTake?V.clipTake(sp):V.clip(sp); }catch(e){ p=null; } if(then){ var tk=Date.now(), ky=null; try{ ky=V.clipKey?V.clipKey(sp):null; }catch(e){} (function on(){ if(over||still&&!still()) return; var ci=null; try{ ci=V.clipInfo(); }catch(e){} if(ci&&ci.phase==="play"&&(!ky||ci.key===ky)){ then(); return; } if(Date.now()-tk<16000) setTimeout(on,40); })(); }   /* (the lens of the one after is searched from now on: there is one place for it) */ if(p&&p.then) p.then(function(x){ res(!!x); },function(){ res(false); }); else res(false); return; } setTimeout(w,45); })(); }); }
  function reelRun(seg){ if(over||segs[i]!==seg||!reelOK(seg)) return false; var q=reelPick(seg); RL.q=null; if(!q) return false; var gen=RL.gen=(RL.gen|0)+1;
    if(kind==="pre") try{ if(V.preStop) V.preStop(); }catch(e){} try{ if(MX.RaceShow&&MX.RaceShow.reelOn) MX.RaceShow.reelOn(seg,q); }catch(e){}
    el.classList.add("is-3d"); el.classList.remove("is-pits"); RL.on=true; tagOf(q); setTimeout(function(){ try{ if(!over&&RL.on&&MX.Engine&&MX.Engine.showBed) MX.Engine.showBed(0.22); }catch(e){} },30); STAT.reel.push({ i:i, tag:seg.tag||seg.k, race:q.K.label||"", k:q.m.k, a:q.m.a, tm:q.m.tm });
    var mine=function(){ return !over&&segs[i]===seg; };
    takeClip(reelSpec(q),function(){ return mine()&&gen===RL.gen; },function(){ if(!RL.q){ var q2=reelPick(seg); if(q2) try{ V.clipPrep(reelSpec(q2)); }catch(e){} } }).then(function(ok){ if(!mine()||gen!==RL.gen) return; if(!ok) RL.bad++; if(!reelRun(seg)) RL.on=false; });
    return true; }
  /* the reel goes to the man a line names now (race-show.js lineReady: the line waits for him) */
  st.reelNow=function(){ var seg=segs[i]; if(over||!seg||!RL.on||!reelOK(seg)) return false; RL.q=null; RL.seg=null; return reelRun(seg); };
  function tagOf(q){ var t=$("mxsWhere"), s=whereOf(q.K); if(t) t.textContent=s; }
  function whereOf(K){ var c={}, g0=K&&K.G||G, dc=""; try{ c=g0.cal[K.ri]||{}; if(MX.Day&&MX.Day.small(g0)) dc=MX.Day.nick(g0).cls+" "; }catch(e){} return (c.city||c.venue||"")+(K.label?" \u00b7 "+dc+K.label:""); }   /* (a record of the other class: its own calendar and its class, "Los Angeles · 125 West Main Event") */
  var STAT=MX.ShowUI&&MX.ShowUI.stat||{ reel:[] };
  function wipe(cls){ var w=$("mxsWipe"); if(!w||reduced()) return; w.className="mxs-wipe"; void w.offsetWidth; w.className="mxs-wipe "+cls; }
  var QC=null;
  function onCut(ev){ var d=ev&&ev.detail||{}, nx=segs[i+1], i0=i; if(QC&&segs[i]&&segs[i].k==="clip"){ QC(); if(i!==i0||over){ if(!over) wipe("is-soft"); return; } } if(segs[i]&&segs[i].k!=="clip"){ if(RL.on&&!(d.pass+1<d.of)) wipe("is-soft"); return; } wipe(d.pass+1<d.of||!(nx&&nx.k==="clip")?"is-cut":"is-soft"); }   /* (2026-12-28: a hard cut between two shots of a play, a soft dip of 0.4 s between two plays, under a card too) */
  doc.addEventListener("mxclipcut",onCut);
  function end(why){
    if(over) return; over=true; clearTimeout(T); clearInterval(capT); if(capFn===myCap) capFn=null; st=null;
    try{ if(V&&V.clipStop) V.clipStop(); }catch(e){} try{ if(V&&V.showOver) V.showOver(); }catch(e){}
    if(slotOn){ try{ var nwi=MX.InterviewUI&&MX.InterviewUI.NOW; if(nwi&&nwi.skip) nwi.skip(); }catch(e){} slotOn=false; }   /* (N5: Skip during the interview slot ends the interview too) */
    try{ if(MX.RaceShow) MX.RaceShow.off(V); }catch(e){}
    if(MX.ShowPics) MX.ShowPics.off(V);
    g.removeEventListener("keydown",onKey,true); el.removeEventListener("click",onTap,true); doc.removeEventListener("mxclipcut",onCut);
    eatLater();
    unmount();
    try{ MX.Show.noteEnd(G,why,kind); }catch(e){}
    try{ if(MX.Show.memEnd) MX.Show.memEnd(); }catch(e){}   /* (E2: this show's cameras are remembered) */
    if(api.end) try{ api.end(why,kind); }catch(e){}
    resolve(why);
  }
  function onKey(e){ if(over) return; if(/^(Shift|Control|Alt|Meta|Tab)$/.test(e.key)) return; e.preventDefault(); e.stopPropagation(); if(e.repeat) return; if(Date.now()-born<280) return; end("skip"); }
  function onTap(e){ e.preventDefault(); e.stopPropagation(); if(Date.now()-born<280) return; end("skip"); }
  g.addEventListener("keydown",onKey,true); el.addEventListener("click",onTap,true);
  el.addEventListener("touchend",function(e){ e.preventDefault(); onTap(e); },{passive:false});

  var inGame=false, capT=setInterval(capNow,250);   /* (and at once on every caption and every new picture: picture and words change together) */
  capHook(); var myCap=function(){ if(!over) capNow(); }; capFn=myCap;
  function capNow(){ try{ var sl=$("mxsSlo"); if(sl&&V&&V.clipInfo){ var ci1=V.clipInfo(); sl.classList.toggle("is-on",!!(ci1&&ci1.phase==="play"&&ci1.rate<0.8&&segs[i]&&segs[i].k==="clip")); } }catch(e){} try{ var cp=$("mxsCap"); if(!cp) return; var b=doc.querySelector("#capBand .bgv-cap.is-on, #mxpCap .bgv-cap.is-on"), w=b&&b.querySelector(".bgv-cap__who"), t=b&&b.querySelector(".bgv-cap__text"), v=t?((w?w.textContent+": ":"")+t.textContent).replace(/\s+/g," ").trim():""; try{ var TKc=MX.ShowTalk; if(v&&TKc&&TKc.capOK&&!TKc.capOK()) v=""; }catch(e){} if(cp.textContent!==v) cp.textContent=v; }catch(e){} }   /* (the owner: the caption of a line of the picture before is never shown over this one, booth.js) */
  function show(seg){
    if(seg.ph==="game") inGame=true; else if(seg.ph==="back"||seg.ph==="fwd"||seg.ph==="race") inGame=false;
    var main=$("mxsMain"), lt=$("mxsLt"), still=$("mxsStill"), tag=$("mxsTag");
    el.classList.remove("is-clip","is-still","is-quiet","is-photo"); lt.classList.remove("is-on"); still.innerHTML="";
    try{ var bg=el.querySelector(".mxs-bug"); if(bg) bg.textContent=kind==="post"?"Highlights":seg.back||seg.ph==="back"?"Look back":seg.ph==="game"||seg.ph==="picks"||inGame?"Pre-game":"Coming up"; }catch(e){}
    tag.hidden=!seg.tag||seg.k==="title"||seg.k==="spot"||seg.k==="next"||seg.k==="points"; if(!tag.hidden) tag.textContent=seg.tag;
    var h="";
    if(seg.k==="title"){ h=(seg.eyebrow?'<div class="mxs-eye">'+esc(seg.eyebrow)+"</div>":"")+'<div class="mxs-big">'+esc(seg.big)+'</div><div class="mxs-small">'+esc(seg.small)+"</div>"; }
    else if(seg.k==="spot"){ h='<div class="mxs-eye">'+esc(seg.eyebrow||seg.tag)+'</div><div class="mxs-big is-mid">'+(seg.plate&&seg.ids&&seg.ids[0]?chip(G,seg.ids[0]):"")+esc(seg.big)+'</div><div class="mxs-small">'+esc(seg.small)+"</div>"; }
    else if(seg.k==="points"){ h='<div class="mxs-eye">'+esc(seg.tag)+'</div><div class="mxs-big is-mid">'+esc(seg.big)+'</div><div class="mxs-rows">'+seg.rows.map(function(r){ return '<div class="mxs-row"><em>'+r.p+"</em>"+chip(G,r.id)+'<b class="mxs-nm">'+esc(r.n)+"</b><span>"+r.pts+'</span><i class="mxs-gap">'+(r.d?"\u2212"+r.d:"")+"</i></div>"; }).join("")+"</div>"; }
    else if(seg.k==="next"){ h='<div class="mxs-eye">'+esc(seg.tag)+'</div><div class="mxs-big is-mid">'+esc(seg.big)+"</div>"+(seg.names&&seg.names.length?'<div class="mxs-cols">'+seg.names.map(function(n,q){ return "<span><em>"+(q+1)+"</em>"+esc(n)+"</span>"; }).join("")+"</div>":""); }
    var ovl=seg.k==="clip"&&seg.title; if(ovl) h='<div class="mxs-big">'+esc(seg.title.big)+'</div><div class="mxs-small">'+esc(seg.title.small)+"</div>";
    main.innerHTML=h; main.style.display=seg.k==="clip"&&!ovl?"none":""; main.className="mxs-main"+(seg.k==="points"?" is-pts"+(G&&G.over?" is-champ":""):"")+(ovl?" is-ovl":"");
    if(ovl) setTimeout(function(){ if(!over&&segs[i]===seg) main.className="mxs-main is-ovl is-gone"; },2000);   /* (E2: a title is big, short, and gone after 2 s) */
    if(seg.k==="title"&&kind==="pre") $("mxsTop").style.opacity="0"; else $("mxsTop").style.opacity="";
    if(seg.k==="clip"||(seg.k==="next"&&seg.m)){ el.classList.add("is-clip"); }
    el.classList.remove("is-3d"); { var ww=$("mxsWhere"); if(ww&&seg.k==="clip") ww.textContent=seg.where||(seg.K?whereOf(seg.K):where); else if(ww&&!RL.on) ww.textContent=where; }
    var rl=reelOK(seg)&&reelRun(seg); if(!rl) RL.on=false;
    var mine=false; try{ mine=!!(MX.RaceShow&&MX.RaceShow.seg(V,G,api,seg,el,kind,rl)); }catch(e){ mine=false; }   /* (2026-12-28, the long shows, race-show.js: its own picture of a card the reel leaves alone: the place, a stop of the lap, the fans, the gate) */
    if(rl&&seg.k!=="points"){ if(kind==="pre") setTimeout(function(){ if(!over&&segs[i]===seg) main.className=main.className+" is-gone"; },2600); }
    else if(!rl&&kind==="pre"&&MX.ShowPics&&seg.k!=="clip"){ if(!mine) MX.ShowPics.seg(V,G,api,seg,el); if(live1(seg)&&seg.tag!=="AT THE GATE"&&seg.talk) setTimeout(function(){ if(!over&&segs[i]===seg){ if(MX.Show.reel&&V&&V.clipTake){ seg.venue=false; seg.tag=""; reelRun(seg); } } },Math.min(6500,seg.ms||6500));   /* (the look over the place is one flight long: then riders ride under the talk) */ if(el.classList.contains("is-3d")&&seg.k!=="points"){ setTimeout(function(){ if(!over&&segs[i]===seg){ main.className=main.className+" is-gone"; } },2400); } }   /* number 14-pre: the live 3D picture behind the words (E2: the words go after 2.4 s, the picture stays) */
    if(kind==="post"&&!rl&&!(V&&V.clipTake)&&MX.ShowPics&&MX.ShowPics.post) MX.ShowPics.post(V,G,api,seg,el);   /* (the programme: the winner at his pit behind a table after the race; show-pics.js) */
    if(seg.k==="photo"){ main.style.display="none"; el.classList.add("is-photo"); still.innerHTML='<img class="mxs-ph" alt="" src="'+String(seg.u).replace(/"/g,"")+'">'; }
  }
  function showLower(seg){
    var lt=$("mxsLt"); lt.innerHTML='<div class="mxs-lt1">'+chip(seg.G||G,seg.lt.id)+esc(seg.lt.name)+'</div><div class="mxs-lt2">'+esc(seg.lt.l2)+"</div>";
    void lt.offsetWidth; lt.classList.add("is-on");
  }
  function mark(){ var a=prog.children; for(var k=0;k<a.length;k++) a[k].className=k<i?"is-done":k===i?"is-on":""; }
  /* 2026-12-28, THE LENGTH (the owner: "They're too short"): a show has its length (segs.len: the long ones 4:30 to 5:30, the ones between two races 60 to 120 s). Short of it at its
     spare point (before the result, before the stakes), the spare plays of this race come in (each once); over it, a card that may go (opt) goes. The interview counts as it really was. */
  var LEN=segs.len||null, SPARE=(segs.spare||[]).slice(), SPAT=segs.spareAt||null, LOST=0;
  function estOf(s){ if(!s) return 0; if(s.k==="slot") return api.slot&&kind==="post"?45000:0; if(s.k==="clip") return s.ms||8000; if(s.talk) return Math.max(s.min||0,Math.min(s.max||30000,1400+(s.talk.length||1)*1800)); return s.ms||4000; }
  function restEst(j,all){ var t=0; for(var q=j;q<segs.length;q++) if(all||!segs[q].opt||segs[q].spare) t+=estOf(segs[q]); return t; }
  function lenFit(){ if(!LEN||i>=segs.length) return; var el=Date.now()-born;
    if(SPARE.length&&SPAT&&(segs[i]===SPAT||i===segs.length-1&&segs.indexOf(SPAT)<i&&el+estOf(segs[i])<LEN.min-4000)){   /* (at its place, or before the last card when the show came out short all the same) */ var need=LEN.min-(el+restEst(i,true)), add=[]; while(need>0&&SPARE.length){ var sp=SPARE.shift(); add.push(sp); need-=estOf(sp); } if(add.length){ Array.prototype.splice.apply(segs,[i,0].concat(add)); prog.innerHTML=segs.map(function(){ return "<i></i>"; }).join(""); STAT.spare=(STAT.spare|0)+add.length; } }
    while(i<segs.length-1&&segs[i].opt&&!segs[i].spare&&el+estOf(segs[i])+restEst(i+1)>LEN.max){ STAT.cut=(STAT.cut|0)+1; i++; } }
  /* A PLAY (the CEO, 2026-12-27: "the announcer should be talking about it, and you should be watching at the same time"): the picture comes first; its title, its name plate and its words start with the first frame of the ride, never over the picture before it */
  function playSeg(seg,took){
    QC=null; var on=false, done=false, mine=function(){ return !over&&segs[i]===seg; }, fwd=function(){ if(done||!mine()) return; done=true; clearTimeout(T); next(); };
    if(LOST>=2){ STAT.lost=(STAT.lost||0)+1; T=setTimeout(fwd,0); return; }   /* (two plays in a row never came: the picture is gone, the show goes on with its cards, never a frozen picture) */
    T=setTimeout(function(){ if(!on){ STAT.lost=(STAT.lost||0)+1; LOST++; fwd(); } },LOST?6000:16500);   /* (its riders never came: on to the next card) */
    takeClip(specOf(seg),mine,function(){ if(on||!mine()) return; on=true; LOST=0; clearTimeout(T);
      T=setTimeout(function(){ try{ if(mine()&&V.clipStop) V.clipStop(); }catch(x){} fwd(); },(seg.ms||4000)+14000);   /* (a clip that never ends) */
      mark(); show(seg); if(!took&&i>0&&segs[i-1].k!=="clip") wipe("is-soft");
      if(api.seg) try{ api.seg(seg,i,segs.length); }catch(e){} capNow();
      /* (2026-12-28: when nobody has spoken for a while and nobody will in the next moment, the play ends on its next cut: never a silence over 4 s) */
      var TK=MX.ShowTalk; if(TK&&TK.quiet){ var lastSpk=Date.now(), pq=-1, myQC=null, qt=function(ms){ try{ return TK.quiet(ms); }catch(e){ return true; } },
          cutQ=function(force){ if(done||!mine()){ if(QC===myQC) QC=null; return; } if(!qt(1600)){ lastSpk=Date.now(); return; } if(Date.now()-lastSpk<(force?2600:1300)) return; if(QC===myQC) QC=null; STAT.mute=(STAT.mute|0)+1; try{ if(V.clipStop) V.clipStop(); }catch(x){} fwd(); },
          iv=setInterval(function(){ if(done||!mine()){ clearInterval(iv); return; } if(!qt(0)) lastSpk=Date.now(); var ci=null; try{ ci=V.clipInfo?V.clipInfo():null; }catch(e){} if(ci&&ci.pass!==pq){ if(pq>=0&&QC===myQC) QC(); pq=ci.pass; } },250);
        myQC=function(){ if(Date.now()-born>9000) cutQ(false); }; QC=myQC; setTimeout(function(){ if(QC===myQC&&Date.now()-born>9000) cutQ(true); },3600); }   /* (never the show's first play: the voice may still be loading) */
      prepFrom(i+1);
      if(seg.lt) setTimeout(function(){ if(mine()){ showLower(seg); setTimeout(function(){ if(mine()) $("mxsLt").classList.remove("is-on"); },4200); } },seg.title?2100:350);
    }).then(fwd,fwd);
  }
  function next(){
    if(over) return; clearTimeout(T);
    var nsg=segs[i+1], took=false; try{ var ci0=V&&V.clipInfo?V.clipInfo():null; took=!!(nsg&&nsg.k==="clip"&&nsg.m&&ci0&&ci0.key===keyOfSeg(nsg)&&ci0.phase==="play"&&ci0.pass===0&&ci0.t<1.5); }catch(e){ took=false; }
    if(!took&&!(nsg&&V&&V.clipTake&&(nsg.k==="clip"||reelOK(nsg)))) try{ if(V&&V.clipStop) V.clipStop(); }catch(e){}
    i++; st&&(st.i=i);
    lenFit();
    if(i>=segs.length){ end("end"); return; }
    var seg=segs[i]; if(kind==="post"&&seg.k==="clip"&&seg.m) try{ MX.Show.noteShown(seg.m,seg.K||null); }catch(e){} else if(seg.k==="clip"&&seg.m&&seg.K) try{ MX.Show.noteShown(seg.m,seg.K); }catch(e){}
    if(seg.k==="slot"){   /* N5: a place in the running order for the rider interviews (the page's own interview call; nothing there = no time lost) */
      mark(); try{ if(MX.RaceShow) MX.RaceShow.seg(V,G,api,seg,el,kind); if(MX.Interviews&&MX.Interviews.part) MX.Interviews.part(seg.part!=null?{ i:seg.part, more:!!seg.more }:null); }catch(e){}   /* (2026-12-28: the winner's interview between the highlights and the talk, the other men's later) */
      var sd=false, fin=function(){ if(sd||over||segs[i]!==seg) return; sd=true; slotOn=false; clearTimeout(T); try{ el.style.visibility=""; }catch(e){} next(); };
      var ok=false; try{ if(seg.limit&&MX.Interviews) MX.Interviews.limitNext=seg.limit; }catch(e){} if(api.slot){ try{ el.style.visibility="hidden"; slotOn=true; ok=!!api.slot(seg,fin); }catch(e){ ok=false; } }
      if(!ok){ slotOn=false; try{ el.style.visibility=""; }catch(e){} sd=true; next(); return; }
      T=setTimeout(fin,seg.max||240000); return; }
    if(seg.k==="clip"&&V&&V.clip&&V.clipTake){ playSeg(seg,took); return; }
    var said=true, saidDone=false;
    if(seg.act&&seg.talk&&api.seg){ try{ said=api.seg(seg,i,segs.length); }catch(e){} saidDone=true; if(said===false){ mark(); T=setTimeout(next,0); return; } }   /* N5: a card of the conversation with nothing true to say is never shown (no dead card) */
    if(!$("mxsLt")){ end("gone"); return; }   /* (the programme's screen was taken away under it: it ends, never a dead timer) */
    mark(); show(seg); if(seg.k==="clip"?!(V&&V.clipTake):!RL.on) prepFrom(seg.k==='clip'?i+1:i);
    if(!took&&seg.k==='clip'&&i>0&&segs[i-1].k!=='clip') wipe('is-go');
    if(!saidDone&&api.seg) try{ said=api.seg(seg,i,segs.length); }catch(e){} capNow();
    var hold=seg.ms||4000;
    if(said===false&&hold>3000&&seg.k!=="photo"&&seg.k!=="clip"){ hold=RL.on?4500:3000; }   /* (nobody says a word over it: at most 3 s, never a silence longer) */
    if(seg.k==="photo"){ setTimeout(function(){ if(!over&&i>=0&&segs[i]===seg) showLower(seg); },350); T=setTimeout(nextTalk,hold); return; }
    if(seg.k==="clip"||(seg.k==="next"&&seg.m&&V&&V.clip)){
      var played=false, settled=false, tgo=null;
      var fallback=function(){ if(settled||over||segs[i]!==seg) return; settled=true; if(!seg.lt){ T=setTimeout(nextTalk,hold); return; } el.classList.add("is-still"); $("mxsStill").innerHTML=stillHTML(seg.G||G,seg); if(seg.lt) showLower(seg); T=setTimeout(nextTalk,hold); };
      if(V&&V.clip){
        var p=null; try{ p=V.clipTake?takeClip(specOf(seg),function(){ return !over&&segs[i]===seg; },function(){ prepFrom(i+1); }):V.clip(specOf(seg)); }catch(e){ p=null; }
        if(p&&p.then&&kind==="post"&&!V.clipTake&&!seg.back&&MX.Photos&&V.photo&&V.clipInfo){ var shot=false, iv=setInterval(function(){ if(over||settled||shot||i<0||segs[i]!==seg){ clearInterval(iv); return; } var ci=null; try{ ci=V.clipInfo(); }catch(e){} if(ci&&ci.phase==="play"&&ci.vis&&ci.ct>=seg.m.tm-80&&ci.ct<=seg.m.tm+2600){ shot=true; clearInterval(iv); MX.Photos.grab(V,{who:seg.lt&&seg.lt.name,k:seg.m.k,cap:seg.lt&&seg.lt.l2}); } },100); }   /* (number 14-pre: a still of the clip at its best moment) */
        if(p&&p.then){ T=setTimeout(function(){ if(settled||over) return; settled=true; try{ V.clipStop&&V.clipStop(); }catch(x){} next(); },hold+(V.clipTake?7000:2500));   /* (a clip that never ends; the riders of another race may take a second or two to come) */
          p.then(function(ok){ if(settled||over||segs[i]!==seg) return; if(ok){ settled=true; clearTimeout(T); next(); } else fallback(); },function(){ fallback(); });
          if(seg.lt){ var dl=seg.title?2100:450; setTimeout(function(){ if(!over&&i>=0&&segs[i]===seg){ showLower(seg); setTimeout(function(){ if(!over&&segs[i]===seg) $("mxsLt").classList.remove("is-on"); },4200); } },dl); }          return; }
      }
      fallback(); return;
    }
    /* N5: a segment that carries a conversation (seg.talk) lasts until the turns are said: at least seg.min, at most seg.max (show-talk.js hold), then the next picture; Skip ends it at any moment */
    var idleFn=MX.ShowTalk&&MX.ShowTalk.idle;
    if(seg.talk&&said!==false&&idleFn&&MX.ShowTalk.hold){ var hd=MX.ShowTalk.hold(seg), t0=Date.now();
      (function poll(){ if(over||segs[i]!==seg) return; var el0=Date.now()-t0, idle=true; try{ idle=idleFn(); }catch(e){ idle=true; } if(el0>=hd.max||(el0>=hd.min&&idle)) nextTalk(el0>=hd.max); else T=setTimeout(poll,250); })(); return; }
    T=setTimeout(nextTalk,hold);
  }
  /* (the owner: picture and words change together: a card stays while its own line is said (6 s at most) or about to come (3 s)) */
  function nextTalk(air){ var t0=Date.now(), tW=0, tA=0, tL=t0, sg0=segs[i]; (function w(){ if(over||segs[i]!==sg0) return; var tk=0, t=Date.now(); try{ tk=MX.ShowTalk&&MX.ShowTalk.talking?+MX.ShowTalk.talking()||0:0; }catch(e){} if(tk>1) tA+=t-tL; else if(tk) tW+=t-tL; tL=t; if(tk>1?tA<6000:tk&&!air&&tW<3000){ T=setTimeout(w,150); return; } next(); })(); }   /* (air: only a line already being said is waited for) */
  /* the first segment: a beat after the overlay is on */
  var s0=null; for(var q0=0;q0<segs.length;q0++){ if(segs[q0].k==="clip"&&segs[q0].m){ s0=segs[q0]; break; } if(segs[q0].k!=="title") break; }
  if(s0&&V&&V.clipPrep&&V.clipReady&&segs[0]===s0){ el.classList.add("is-clip"); var w0=Date.now();   /* (the picture of the finish stays on the screen while the first clip's lens is searched: never an empty dark card) */ try{ V.clipPrep(specOf(s0)); }catch(e){} (function wt(){ if(over) return; var ok=true; try{ ok=V.clipReady(specOf(s0)); }catch(e){} if(ok||Date.now()-w0>900) next(); else T=setTimeout(wt,40); })(); }
  else T=setTimeout(next,30);
}

/* a press that ended a show must not also press the button behind it: for a moment the keys, taps and clicks that follow are eaten */
function eatLater(){
  var until=Date.now()+420;
  function eat(e){ if(Date.now()>until){ cleanup(); return; } e.preventDefault(); e.stopPropagation(); }
  var evs=["keydown","keyup","keypress","click","touchend","pointerup","mouseup"];
  function cleanup(){ evs.forEach(function(n){ g.removeEventListener(n,eat,true); }); }
  evs.forEach(function(n){ g.addEventListener(n,eat,true); }); setTimeout(cleanup,460);
}

/* ShowUI.warm(G, V): the race is over (the page calls it with the scan): the winner's lens is searched while the riders come in, so the show opens on him with no wait */
function warm(G,V){ try{ var SH=MX.Show; if(!SH||!V||!V.clipPrep) return; var h=SH.head&&SH.head(G); if(h) V.clipPrep({ t0:h.t0, t1:h.t1, tm:h.tm, a:h.a, d:h.d, k:h.k, slow:0, two:true, rec:null, back:0 }); }catch(e){} }
function active(){ return !!st||!!hold; }
function skip(){ if(hold){ hold.end("skip"); return true; } if(st) { st.end("skip"); return true; } return false; }
function reelNow(){ try{ return !!(st&&st.reelNow&&st.reelNow()); }catch(e){ return false; } }
function now(){ return st?{ kind:st.kind, fmt:st.segs&&st.segs.fmt||"", name:st.segs&&st.segs.fmt&&MX.ShowFormats&&MX.ShowFormats.name?MX.ShowFormats.name(st.segs.fmt):"", i:st.i, n:st.segs?st.segs.length:0 }:null; }   /* (what is on: the phones say it) */
MX.ShowUI={ stat:{ reel:[] }, warm:warm, run:run, active:active, skip:skip, reelNow:reelNow, now:now, css:CSS };
})(typeof window!=="undefined"?window:this);
