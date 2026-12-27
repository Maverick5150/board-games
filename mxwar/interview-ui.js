/* MOTOCROSS WAR - THE RIDER INTERVIEWS ON SCREEN (MXWar.InterviewUI; number 15, 2026-12-26). ES5, one file for the solo page and the Party TV.
   play(G, o) -> {ms, who:[names], skip()} or null (nothing to show). o = {V: the 3D view (race3d.js), host: the element the lower third lives in, has: fn(role, unit) (the booth), done: fn({shown, skipped, ms}), speak: fn(role, units, text, cb) (optional: the booth), limit}.
   The camera, the riders and the speaking are this file's while it plays: the view shows ONE man on the stage (V.interview), the caption and the lower third are drawn here, a rider's answer is his voice's recording ("V<n>|sentence") when the booth has it, else the caption runs for the length of the words.
   Skip (Enter, Space, Escape, a tap on the caption) cuts to the end at once. Nothing here touches the model, the save, G.rs or the race.
   The words say it: "Made up by the game from the race results" stands under every interview. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{}; if(MX.InterviewUI) return;
var doc=g.document, KEY="bg_mxwar_iv_on";
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]; }); }
function on(){ try{ return g.localStorage.getItem(KEY)!=="0"; }catch(e){ return true; } }
function setOn(v){ try{ g.localStorage.setItem(KEY,v?"1":"0"); }catch(e){} }
function hash(s){ var h=2166136261; s=String(s); for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
var CSS=".mxiv{position:absolute;left:0;right:0;bottom:0;top:0;pointer-events:none;font-family:inherit;z-index:30}"+
".mxiv-lt{position:absolute;left:3%;bottom:6rem;max-width:50%;background:linear-gradient(90deg,rgba(8,12,22,.92),rgba(8,12,22,.70));border-left:.5rem solid var(--acc,#d8ff3d);padding:.5rem 1.1rem .5rem .9rem;color:#fff;transition:transform .45s,opacity .45s}"+
".mxiv-lt b{display:block;font-size:1.45rem;line-height:1.05;letter-spacing:.02em;text-transform:uppercase}.mxiv-lt i{display:block;white-space:pre-line;font-style:normal;font-size:max(15px,.95rem);color:#cdd7ee;margin-top:.1rem}"+
".mxiv-bug{position:absolute;right:3.5%;top:5%;background:var(--acc,#d8ff3d);color:#0b0f1a;font-weight:900;letter-spacing:.14em;font-size:max(15px,1.1rem);padding:.25rem .8rem;text-transform:uppercase}"+
".mxiv-cap{position:absolute;left:0;right:0;bottom:0;height:4.5rem;display:flex;align-items:center;justify-content:flex-start;gap:.5rem;padding:0 8rem 0 1.2rem;background:linear-gradient(180deg,rgba(26,18,11,.97),rgba(14,10,7,.99));box-shadow:inset 0 1px 0 rgba(231,202,144,.26);color:#fff;font-size:var(--fs-sm,1.1rem);line-height:1.28;overflow:hidden}.mxiv-cap em{font-style:normal;color:#e7ca90;font-size:var(--fs-micro,.8rem);letter-spacing:.12em;text-transform:uppercase;white-space:nowrap}"+
".mxiv-note{position:absolute;left:2%;top:.6rem;font-size:max(15px,.95rem);color:#aab4cf;text-shadow:0 1px 3px #000}.mxiv-sk{position:absolute;right:2%;bottom:1.2rem;font-size:max(15px,.85rem);opacity:.85;color:#fff;background:rgba(0,0,0,.45);padding:.2rem .6rem;pointer-events:auto;cursor:pointer}"+
"body.mx-iv .mx-tower,body.mx-iv .mx-yc,body.mx-iv #acts,body.mx-iv #camBtn,body.mx-iv .mx-rhead,body.mx-iv .mx-banner,body.mx-iv #capBand,body.mx-iv #rivChip,body.mx-iv .mx-stat,body.mx-iv .mx-ychip,body.mx-iv .mx-rp{visibility:hidden!important}body.mx-iv .bg-topbar{display:none!important}body.mx-iv .mxp-chips,body.mx-iv #mxpBanner,body.mx-iv #mxpTower,body.mx-iv #mxpCtl,body.mx-iv #mxpPip,body.mx-iv #mxpBig,body.mx-iv #mxpCap,body.mx-iv #mxpCam,body.mx-iv #mxpDuel,body.mx-iv #mxpRpLive,body.mx-iv #mxpRound,body.mx-iv #mxpWar,body.mx-iv .mx-chip,body.mx-iv .mx-chips{visibility:hidden!important}body.mx-iv .mx-hints>span+span{display:none}body.mx-iv .mx-v3{position:fixed!important;left:0!important;top:0!important;right:0!important;width:100vw!important;height:100vh!important;z-index:40!important}body.mx-iv .mx-hints{display:none!important}"+
".mxiv-clip{position:absolute;left:4%;top:5%;background:rgba(8,12,22,.85);color:#fff;padding:.3rem .9rem;font-size:1.2rem;border-left:.4rem solid var(--acc,#d8ff3d)}";
function tall(){ try{ return g.innerHeight>g.innerWidth*1.05; }catch(e){ return false; } }
function css(){ if(!doc||doc.getElementById("mxivCss")) return; var s=doc.createElement("style"); s.id="mxivCss"; s.textContent=CSS; doc.head.appendChild(s); }
var CAPS=["Adam","Eric"];
function who(role,p){ return role==="C"?"Adam":role==="A"?"Eric":(p&&p.name||""); }
function eventTitle(G){ var c=G&&G.cal&&G.cal[G.ri]||{}, nm=c.city||c.venue||c.name||"", K=G&&G.race&&G.race.kind; var kd=MX.Interviews&&MX.Interviews.last&&MX.Interviews.last(); var kind=kd&&kd.kind==="main"?"Main Event":kd&&kd.kind==="moto"?"Moto":""; var lab=kd&&kd.label||""; return (nm?nm:"")+(kind?" - "+kind:"")||lab||"The race"; }
function eventSub(G){ var c=G&&G.cal&&G.cal[G.ri]||{}, kd=MX.Interviews&&MX.Interviews.last&&MX.Interviews.last(); if(kd&&kd.one) return (G.year||"")+" "+(G.seriesName||"")+" - single race"; return (G.year||"")+" "+(G.seriesName||"")+(G.cal?" - Round "+((G.ri|0)+1):""); }
var SAD=/^(fall|dnf|s_bad|back|passed|l_lost|l_held|t_ruts|t_whoops|t_rough)/, GLAD=/^(win|took_lead|c_win|p2|pass$|l_pass|climb)/, MOVE=/^(pass|battle|l_push|l_out|t_in|t_out|s_hole|alone)/;
function toneOf(s,p){ var ks=s.ks||[], k=ks.length?String(ks[0]):""; if(SAD.test(k)) return 2; if(MOVE.test(k)) return 3; if(GLAD.test(k)||p.why==="win") return 1; return 0; }
function lowerEvent(G){ var t=eventTitle(G).split(" - "); return t.length>1?t[1]+", "+t[0]:t[0]; }
function specOf(G,p,k){
  var h=hash(p.id), cl=null; try{ var kd=MX.Interviews.last(); cl=kd&&kd.R&&kd.R.r[p.seat]&&kd.R.r[p.seat].color; }catch(e){}
  var col=cl&&/^#/.test(cl)?parseInt(cl.slice(1),16):0xd8ff3d;
  return { seat:p.seat, num:p.num, name:p.name, col:cl&&/^#/.test(cl)?cl:null, title:eventTitle(G), sub:eventSub(G), accent:cl&&/^#/.test(cl)?cl:"#e3262e", cap:col, skin:h%6, seed:h>>>8, id:String(p.id), dirt:p.why==="dnf"?0.5:0.35+0.5*((h>>>4)%100)/100, sweat:0.4+0.5*((h>>>12)%100)/100, voice:p.voice, brow:((h>>>3)%7)-3, len:Math.max(14,Math.round(p.ms/1000)), shot:"close" };
}
function play(G,o){
  o=o||{}; var IV=MX.Interviews; if(!IV||!doc||!o.V||!on()) return null; if(!IV.wanted(G)) return null;
  var plans=IV.plan(G,{has:o.has,limit:o.limit}); if(!plans||!plans.length) return null; IV.heard(plans);
  css(); var host=o.host||doc.body, root=doc.createElement("div"); root.className="mxiv"; root.id="mxIv"; root.setAttribute("aria-live","polite");
  root.innerHTML='<div class="mxiv-bug">Interview</div><div class="mxiv-lt"><b></b><i></i></div><div class="mxiv-cap"></div><div class="mxiv-note">Made up by the game from the race results</div><div class="mxiv-sk">OK: skip</div>';
  host.appendChild(root); try{ doc.body.classList.add("mx-iv"); var hk=doc.getElementById("hintOk"); if(hk){ o.hk0=hk.textContent; hk.textContent="Skip"; } try{ g.dispatchEvent(new g.Event("resize")); }catch(e){} }catch(e){} var elLt=root.querySelector(".mxiv-lt"), elN=elLt.querySelector("b"), elT=elLt.querySelector("i"), elCap=root.querySelector(".mxiv-cap"), elSk=root.querySelector(".mxiv-sk");
  NOW.skip=function(){ finish(true); }; var st={ pi:0, si:0, dead:false, timer:0, tick:0, t0:0, shown:0, skipped:false, step:null, tEnd:0, lvlSeed:0 }, total=0; plans.forEach(function(p){ total+=p.ms; });
  function say(level,talking,tone,ask){ try{ if(o.V.interviewSay) o.V.interviewSay(level,talking,tone,ask); }catch(e){} }
  function finish(skipped){ if(st.dead) return; st.dead=true; NOW.cur=null; NOW.skip=null; try{ if(o.onStep) o.onStep(null); }catch(e){} st.skipped=!!skipped; clearTimeout(st.timer); clearInterval(st.tick); say(0,false); try{ if(MX.BoothClips&&MX.BoothClips.stop) MX.BoothClips.stop(); }catch(e){} try{ o.V.interviewStop(); }catch(e){} doc.removeEventListener("keydown",onKey,true); if(root.parentNode) root.parentNode.removeChild(root); try{ doc.body.classList.remove("mx-iv"); var hk2=doc.getElementById("hintOk"); if(hk2&&o.hk0!=null) hk2.textContent=o.hk0; try{ g.dispatchEvent(new g.Event("resize")); }catch(e){} }catch(e){} if(o.done) try{ o.done({shown:st.shown,skipped:!!skipped,ms:Date.now()-st.t0}); }catch(e){} }
  function onKey(e){ var k=e.key; if(k==="Enter"||k===" "||k==="Escape"||k==="OK"||k==="Select"||e.keyCode===13||e.keyCode===27||e.keyCode===32){ try{ e.preventDefault(); e.stopPropagation(); }catch(x){} finish(true); } }
  doc.addEventListener("keydown",onKey,true); elSk.addEventListener("click",function(){ finish(true); }); elCap.addEventListener("click",function(){ finish(true); });
  function nextPlan(){
    if(st.dead) return; if(st.pi>=plans.length){ finish(false); return; }
    var p=plans[st.pi]; st.si=0; st.shown++; elN.textContent=(p.num!==""&&p.num!=null?"#"+p.num+"  ":"")+(p.name||""); elT.textContent=(p.team?p.team+"\n":"")+p.tag+", "+lowerEvent(G); elLt.style.opacity=1; setTimeout(function(){ elLt.style.opacity=0; },4200); elCap.innerHTML="";
    var spec=specOf(G,p,st.pi); root.style.setProperty("--acc",spec.accent); o.V.interview(spec); st.t0=st.t0||Date.now();
    st.timer=setTimeout(nextStep,900);   /* (the camera settles on him: a beat of quiet) */
  }
  function levelTick(){ if(st.dead||!st.step||st.step.who.charAt(0)!=="V"){ return; } var t=(Date.now()-st.t0s)/1000; var v=0.5+0.5*Math.sin(t*9.3+st.lvlSeed)*Math.sin(t*5.1)+0.25*Math.sin(t*17.0); say(Math.max(0,Math.min(1,v)),true,st.tone,false); }
  function nextStep(){
    if(st.dead) return; var p=plans[st.pi], s=p.steps[st.si]; if(!s){ st.pi++; elCap.innerHTML=""; say(0,false); st.timer=setTimeout(nextPlan,700); return; }
    st.si++; st.step=s; st.t0s=Date.now(); st.lvlSeed=hash(s.text)%100;
    var rider=s.who.charAt(0)==="V", over=false; st.tone=toneOf(s,p); if(!rider) say(0,false,st.tone,true); else say(0.4,true,st.tone,false);
    try{ if(o.V.interviewShot) o.V.interviewShot(rider&&!tall()?"close":"wide"); }catch(e){}   /* (the programme: the question over the wide shot, his answer in the close one with the microphone at his chin, as on television; a phone held upright keeps the wide one: the close one has him at its right edge) */
    if(s.ev&&o.V.clip&&rider){ try{ o.V.clip({t0:s.ev.t0,t1:s.ev.t1,tm:s.ev.tm,a:s.ev.a,d:s.ev.d,k:s.ev.k}); }catch(e){} }
    var adv=function(){ if(over||st.dead) return; over=true; clearTimeout(st.timer); st.timer=setTimeout(nextStep,rider?260:200); };
    /* the words with the voice (2026-12-27): they stand from the moment he is heard; a sentence that cannot be heard is left out */
    var words=function(){ if(over||st.dead) return; elCap.innerHTML="<em>"+esc(who(s.who,p))+"</em>"+esc(s.text); NOW.cur={who:who(s.who,p),text:s.text}; try{ if(o.onStep) o.onStep(NOW.cur); }catch(e){} };
    var B=MX.BoothClips, V=g.BGVoice, line={who:s.who,units:s.units,text:s.text}, ok=false, md="voice"; try{ md=MX.Booth.stored().mode; }catch(e){}
    if(md==="captions"){ words(); st.timer=setTimeout(adv,Math.max(900,s.ms)); return; }
    try{ if(B&&B.on&&B.on()) ok=!!(s.units&&s.units.every(function(u){ return B.has(s.who,u); }))&&B.play(line,adv,words); else if(V&&V.speak) ok=V.speak(s.text,{who:rider?"b":"a",ttl:6000,onStart:words,onEnd:adv})!=null; }catch(e){ ok=false; }
    if(!ok){ adv(); return; }
    var nx=p.steps[st.si]||plans[st.pi+1]&&plans[st.pi+1].steps[0]; if(nx&&nx.units&&B&&B.warm) try{ B.warm({who:nx.who,units:nx.units,text:nx.text}); }catch(e){}
    clearTimeout(st.timer); if(!over) st.timer=setTimeout(adv,s.ms+7000);   /* (a clip that never ends does not hold the show) */
  }
  st.tick=setInterval(levelTick,50);
  nextPlan();
  return { ms:total, who:plans.map(function(p){ return p.name; }), skip:function(){ finish(true); } };
}
var NOW={cur:null,skip:null}; MX.InterviewUI={ NOW:NOW, css:css, play:play, on:on, setOn:setOn, HELP:"After a Main event, the winner and a rider with a story are interviewed on a stage, in his own words. Made up by the game from the race results." };
if(typeof module!=="undefined"&&module.exports) module.exports=MX.InterviewUI;
})(typeof window!=="undefined"?window:globalThis);
