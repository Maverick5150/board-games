/* MOTOCROSS WAR - THE RIDER INTERVIEWS ON SCREEN (MXWar.InterviewUI; number 15, 2026-12-26). ES5, one file for the solo page and the Party TV.
   play(G, o) -> {ms, who:[names], skip()} or null (nothing to show). o = {V: the 3D view (race3d.js), host: the element the lower third lives in, has: fn(role, unit) (the booth), done: fn({shown, skipped, ms}), speak: fn(role, units, text, cb) (optional: the booth), limit}.
   The camera, the riders and the speaking are this file's while it plays: the view shows ONE man on the stage (V.interview), the caption and the lower third are drawn here, a rider's answer is his voice's recording ("V<n>|sentence") when the booth has it, else the caption runs for the length of the words.
   Skip (Enter, Space, Escape, a tap on the caption) cuts to the end at once. Nothing here touches the model, the save, G.rs or the race.
   E3 (2026-12-27): a real TV interview. The caption of a sentence appears when its sound really begins (BoothClips.play(line, done, started)); the next line is loaded while this one is spoken (BoothClips.warm); the loudness of the recorded voice (its own samples) drives his hands and head; where
   the answer tells a moment of the race the picture goes to that moment for 2.5 to 5 s with his voice going on and his name small in a corner (V.clip), then back to him. The place and the race of the lower third are the KEPT race's. The note "made up by the game" is in the Settings help only. */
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
".mxiv-cap{position:absolute;left:0;right:0;bottom:0;min-height:4.5rem;box-sizing:border-box;display:flex;align-items:center;justify-content:flex-start;gap:.5rem;padding:.45rem 8rem .45rem 1.2rem;background:linear-gradient(180deg,rgba(26,18,11,.97),rgba(14,10,7,.99));box-shadow:inset 0 1px 0 rgba(231,202,144,.26);color:#fff;font-size:var(--fs-sm,1.1rem);line-height:1.28;overflow:hidden}@media (max-width:560px){.mxiv-cap{padding-right:5.6rem}}.mxiv-cap em{font-style:normal;color:#e7ca90;font-size:var(--fs-micro,.8rem);letter-spacing:.12em;text-transform:uppercase;white-space:nowrap}"+
".mxiv-note{position:absolute;left:2%;top:.6rem;font-size:max(15px,.95rem);color:#aab4cf;text-shadow:0 1px 3px #000}.mxiv-sk{position:absolute;right:2%;bottom:1.2rem;font-size:max(15px,.85rem);opacity:.85;color:#fff;background:rgba(0,0,0,.45);padding:.2rem .6rem;pointer-events:auto;cursor:pointer}"+
"body.mx-iv .mx-tower,body.mx-iv .mx-yc,body.mx-iv #acts,body.mx-iv #camBtn,body.mx-iv .mx-rhead,body.mx-iv .mx-banner,body.mx-iv #capBand,body.mx-iv #rivChip,body.mx-iv .mx-stat,body.mx-iv .mx-ychip,body.mx-iv .mx-rp{visibility:hidden!important}body.mx-iv .bg-topbar{display:none!important}body.mx-iv .mxp-chips,body.mx-iv #mxpBanner,body.mx-iv #mxpTower,body.mx-iv #mxpCtl,body.mx-iv #mxpPip,body.mx-iv #mxpBig,body.mx-iv #mxpCap,body.mx-iv #mxpCam,body.mx-iv #mxpDuel,body.mx-iv #mxpRpLive,body.mx-iv #mxpRound,body.mx-iv #mxpWar,body.mx-iv .mx-chip,body.mx-iv .mx-chips{visibility:hidden!important}body.mx-iv .mx-hints>span+span{display:none}body.mx-iv .mx-v3{position:fixed!important;left:0!important;top:0!important;right:0!important;width:100vw!important;height:100vh!important;z-index:40!important}body.mx-iv .mx-hints{display:none!important}"+
".mxiv-clip{position:absolute;left:3.5%;top:6%;background:rgba(8,12,22,.78);color:#fff;padding:.2rem .7rem;font-size:max(15px,.95rem);letter-spacing:.04em;border-left:.3rem solid var(--acc,#d8ff3d);opacity:0;transition:opacity .25s}.mxiv-clip.on{opacity:1}"+
".mxiv-dof{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;-webkit-backdrop-filter:blur(2.5px);backdrop-filter:blur(2.5px);-webkit-mask-image:radial-gradient(ellipse var(--fw,56%) var(--fh,80%) at var(--fx,50%) var(--fy,46%),transparent 62%,#000 100%);mask-image:radial-gradient(ellipse var(--fw,56%) var(--fh,80%) at var(--fx,50%) var(--fy,46%),transparent 62%,#000 100%)}.mxiv-dof.off{display:none}";
function css(){ if(!doc||doc.getElementById("mxivCss")) return; var s=doc.createElement("style"); s.id="mxivCss"; s.textContent=CSS; doc.head.appendChild(s); }
var CAPS=["Adam","Eric"];
function who(role,p){ return role==="C"?"Adam":role==="A"?"Eric":role==="L"?(MX.Interviews&&MX.Interviews.ladyName?MX.Interviews.ladyName():"Victoria"):(p&&p.name||""); }
function kept(){ try{ return MX.Interviews&&MX.Interviews.last&&MX.Interviews.last(); }catch(e){ return null; } }
function eventTitle(G){ var kd=kept(), nm=kd&&kd.city||"", kind=kd&&kd.kind==="main"?"Main Event":kd&&kd.kind==="moto"?"Moto":"", lab=kd&&kd.label||"", dc=""; try{ if(MX.Day&&G&&MX.Day.small(G)) dc=MX.Day.nick(G).cls+" "; }catch(e){} return (nm||"")+(kind?" - "+dc+kind:(lab&&nm?" - "+dc+lab:""))||lab||"The race"; }   /* (the smaller class says its class: "Race winner, 125 West Main Event, Los Angeles") */
function eventSub(G){ var kd=kept(), sn=kd&&kd.sname||G.seriesName||"", L={sx:"AMA Supercross",mx:"AMA Pro Motocross",smx:"SuperMotocross Playoffs"}; if(L[sn]) sn=L[sn];   /* (the small class's season files name the series "sx": the card read "2026 sx - Round 1") */
  if(kd&&kd.one) return (kd.year||G.year||"")+" "+sn+" - single race"; return (kd&&kd.year||G.year||"")+" "+sn+(kd&&kd.rn!=null&&kd.rounds?" - Round "+kd.rn:""); }
var SAD=/^(fall|dnf|s_bad|back|passed|l_lost|l_held|t_ruts|t_whoops|t_rough)/, GLAD=/^(win|took_lead|c_win|p2|pass$|l_pass|climb)/, MOVE=/^(pass|battle|l_push|l_out|t_in|t_out|s_hole|alone)/;
var HARD=/(q_dnf|q_fall|q_back|f_fall)/, HARDW=/tough one|better luck|wasn't the day/i, NICE=/(q_win|q_p2|q_p3|q_climb|f_pass|f_fast)/, NICEW=/congratulations|celebrate|enjoy the moment|great stuff/i;   /* (her own lines: serious about a fall or a lost race, bright about a win: r3d-lady-b.js moves and looks that way) */
function toneOf(s,p){ if(s.who==="L"){ var q=(s.key||"")+" "+(s.ks||[]).join(" "), w=s.text||""; return HARD.test(q)||HARDW.test(w)?2:NICE.test(q)||NICEW.test(w)?1:0; } var ks=s.ks||[], k=ks.length?String(ks[0]):""; if(SAD.test(k)) return 2; if(MOVE.test(k)) return 3; if(GLAD.test(k)||p.why==="win") return 1; return 0; }
function lowerEvent(G){ var kd=kept(), t=eventTitle(G).split(" - "); return t.length>1?t[1]+", "+t[0]:t[0]; }
var lastSetup=-1;
function specOf(G,p,k){
  var h=hash(p.id), cl=null, kd=kept(); try{ cl=kd&&kd.R&&kd.R.r[p.seat]&&kd.R.r[p.seat].color; }catch(e){}
  var col=cl&&/^#/.test(cl)?parseInt(cl.slice(1),16):0xd8ff3d, n=0; try{ n=MX.Interviews.store().n|0; }catch(e){}
  var su=(hash(p.id+"|"+(kd&&kd.key||""))+n*3)%8; if(su===lastSetup) su=(su+1)%8; lastSetup=su;
  return { seat:p.seat, title:eventTitle(G), sub:eventSub(G), accent:"#d8ff3d", cap:col, skin:h%6, seed:hash(p.id+"|"+(kd&&kd.key||"")+"|"+n), id:String(p.id), voice:p.voice, len:Math.max(14,Math.round(p.ms/1000)), shot:"wide", setup:su, lady:!!p.lady };
}
/* the loudness of a recorded line (the clip's own samples: BoothClips._D.packs), 20 values a second, 0..1 */
function envOf(B){
  try{ var D=B&&B._D, me=D&&D.cur; if(!me||!me.plan||!me.cx||!me.plan.items) return null; var items=me.plan.items, tot=me.plan.total, n=Math.ceil(tot*20)+3, env=new Float32Array(n), any=false, i, k, j;
    for(i=0;i<items.length;i++){ var it=items[i], pk=D.packs[it.piece||it.pack]; if(!pk||pk.state!=="ready"||!pk.pcm) continue; var rate=pk.rate, s0=Math.round(it.off/1000*rate)+(pk.shift||0), w=Math.max(8,Math.round(rate/20));
      for(k=0;k*0.05<it.dur;k++){ var a=s0+Math.round(k*0.05*rate), sum=0, c=0; for(j=0;j<w&&a+j<pk.pcm.length;j+=4){ if(a+j<0) continue; var v=pk.pcm[a+j]/32768; sum+=v*v; c++; } var ix=Math.round((it.at+k*0.05)*20); if(ix>=0&&ix<n){ env[ix]=c?Math.sqrt(sum/c):0; any=true; } } }
    if(!any) return null; var srt=Array.prototype.slice.call(env).sort(function(x,y){ return x-y; }), q=srt[Math.floor(srt.length*0.95)]||0.05; if(q<0.02) q=0.02; for(i=0;i<n;i++) env[i]=Math.min(1,env[i]/q);
    return { env:env, t0:me.t, cx:me.cx, total:tot }; }catch(e){ return null; }
}
function isRider(w){ return /^(V\d|R_)/.test(String(w)); }   /* (a rider's own voice: one of the twelve, V<n>, or a regional one, R_<voice>) */
function lineOf(s,p){ return {who:s.who,units:s.units,text:s.text,rate:isRider(s.who)&&p&&p.rate?p.rate:1}; }
function play(G,o){
  o=o||{}; var IV=MX.Interviews; if(!IV||!doc||!o.V||!on()) return null; if(!IV.wanted(G)) return null;
  var B0=MX.BoothClips, has=o.has||(B0&&B0.on&&B0.on()&&B0.has?function(r,u){ return B0.has(r,u); }:undefined);   /* (the recorded booth: only what can be said is planned; with her own clips Victoria asks) */
  var lim0=o.limit||IV.limitNext||0; IV.limitNext=0; var plans=IV.plan(G,{has:has,limit:lim0,brief:lim0>0&&lim0<=30000}); if(!plans||!plans.length) return null; IV.heard(plans);
  try{ if(o.V&&o.V.interviewWoman&&plans.some(function(p){ return !!p.lady; })) o.V.interviewWoman(true); }catch(e){}   /* (her figure is made while the show begins) */
  css(); var host=o.host||doc.body, root=doc.createElement("div"); root.className="mxiv"; root.setAttribute("aria-live","polite");
  var soft=false;   /* (the CEO, 2026-12-27: "crystal clear": no blur in the interview either; the soft edge of the picture also fell on the rider's face when the two stood side by side) */
  root.innerHTML='<div class="mxiv-dof'+(soft?'':' off')+'"></div><div class="mxiv-bug">Interview</div><div class="mxiv-lt"><b></b><i></i></div><div class="mxiv-clip"></div><div class="mxiv-cap"></div><div class="mxiv-sk">OK: skip</div>';
  host.appendChild(root); try{ doc.body.classList.add("mx-iv"); var hk=doc.getElementById("hintOk"); if(hk){ o.hk0=hk.textContent; hk.textContent="Skip"; } try{ g.dispatchEvent(new g.Event("resize")); }catch(e){} }catch(e){} var elLt=root.querySelector(".mxiv-lt"), elN=elLt.querySelector("b"), elT=elLt.querySelector("i"), elCap=root.querySelector(".mxiv-cap"), elSk=root.querySelector(".mxiv-sk"), elClip=root.querySelector(".mxiv-clip"), elDof=root.querySelector(".mxiv-dof");
  NOW.skip=function(){ finish(true); }; var st={ pi:0, si:0, dead:false, timer:0, tick:0, t0:0, shown:0, skipped:false, step:null, tone:0, key:"", env:null, wall0:0, rider:false, tm:[], ex:0 }, total=0; plans.forEach(function(p){ total+=p.ms; });
  var B=MX.BoothClips;
  function say(level,talking,tone,ask,key){ try{ if(o.V.interviewSay) o.V.interviewSay(level,talking,tone,ask,key); }catch(e){} }
  function mic(x){ try{ if(o.V.interviewMic) o.V.interviewMic(!!(x&&isRider(x.who))); }catch(e){} }   /* (the microphone goes to whoever speaks next while the last words before are still being said: it is there when he begins) */
  function lips(s,dur){ try{ var P=MX.Lips; if(P&&o.V.interviewLips) o.V.interviewLips(s?P.live(B)||P.silent(s.text,dur,s.who):null); }catch(e){} }   /* (lips.js: which sound of the sentence is heard when: her mouth speaks the words, she nods where he takes a breath) */
  function later(f,ms){ var h=setTimeout(function(){ if(!st.dead) f(); },ms); st.tm.push(h); return h; }
  function clearAll(){ st.tm.forEach(clearTimeout); st.tm.length=0; clearTimeout(st.timer); }
  function finish(skipped){ if(st.dead) return; st.dead=true; NOW.cur=null; NOW.skip=null; try{ if(o.onStep) o.onStep(null); }catch(e){} st.skipped=!!skipped; clearAll(); clearInterval(st.tick); say(0,false); lips(null); try{ if(B&&B.stop) B.stop(); }catch(e){} try{ if(o.V.clipStop) o.V.clipStop(); }catch(e){} try{ o.V.interviewStop(); }catch(e){} doc.removeEventListener("keydown",onKey,true); if(root.parentNode) root.parentNode.removeChild(root); try{ doc.body.classList.remove("mx-iv"); var hk2=doc.getElementById("hintOk"); if(hk2&&o.hk0!=null) hk2.textContent=o.hk0; try{ g.dispatchEvent(new g.Event("resize")); }catch(e){} }catch(e){} if(o.done) try{ o.done({shown:st.shown,skipped:!!skipped,ms:Date.now()-st.t0}); }catch(e){} }
  function onKey(e){ var k=e.key; if(k==="Enter"||k===" "||k==="Escape"||k==="OK"||k==="Select"||e.keyCode===13||e.keyCode===27||e.keyCode===32){ try{ e.preventDefault(); e.stopPropagation(); }catch(x){} finish(true); } }
  doc.addEventListener("keydown",onKey,true); elSk.addEventListener("click",function(){ finish(true); }); elCap.addEventListener("click",function(){ finish(true); });
  function shot(n){ try{ if(o.V.interviewShot) o.V.interviewShot(n); }catch(e){} if(elDof){ var tall=n!=="wide"&&g.innerHeight>g.innerWidth*1.2, f=tall?["52%","48%"]:n==="close"||n==="react"||n==="lady"?["50%","44%"]:["50%","50%"]; elDof.style.setProperty("--fx",f[0]); elDof.style.setProperty("--fy",f[1]); elDof.style.setProperty("--fw",tall&&n!=="two"?"40%":"56%"); elDof.style.setProperty("--fh",tall?"72%":"80%"); } }   /* (both people are sharp, only the edges of the picture are soft; the tester: on a phone held upright he stands in the middle, head to boots) */
  function nextPlan(){
    if(st.dead) return; if(st.pi>=plans.length){ finish(false); return; }
    var p=plans[st.pi]; st.si=0; st.shown++; st.ex=0; elN.textContent=(p.num!==""&&p.num!=null?"#"+p.num+"  ":"")+(p.name||""); elT.textContent=(p.team?p.team+"\n":"")+p.tag+", "+lowerEvent(G)+"\n"+eventSub(G); elLt.style.opacity=0; elCap.innerHTML="";
    try{ if(B&&B.warm){ for(var wi=0;wi<p.steps.length;wi++) if(isRider(p.steps[wi].who)){ B.warm(lineOf(p.steps[wi],p)); break; } } if(MX.Lips) for(var wl=0;wl<2&&wl<p.steps.length;wl++) MX.Lips.ahead(B,lineOf(p.steps[wl])); }catch(e){}   /* (the first answer, a whole story, is loaded while the set is made) */
    var spec=specOf(G,p,st.pi); root.style.setProperty("--acc",spec.accent); try{ if(o.V.interviewWoman) o.V.interviewWoman(!!p.lady); }catch(e){} var up=o.V.interview(spec); st.t0=st.t0||Date.now();
    var go=function(){ if(st.dead) return; shot("wide"); later(function(){ elLt.style.opacity=1; },900); later(function(){ elLt.style.opacity=0; },5600);
      st.timer=setTimeout(nextStep,2300); };   /* (the camera settles on the set: a wide look, then in) */
    /* the first sentence waits for the stage (her figure is made the first time): nobody speaks over an empty picture */
    if(up===true) go(); else { var w0=Date.now(), wait=function(){ if(st.dead) return; var ok=false; try{ ok=!!(o.V.interviewState&&o.V.interviewState().on); }catch(e){} if(ok||Date.now()-w0>9000) go(); else st.timer=setTimeout(wait,150); }; wait(); }
  }
  /* what the picture is while a line is on: the reporter asks: his listening face (the second angle) or the shoulder shot; he answers: the shoulder shot, the second angle for a moment, the set now and then; a moment of the race under his words */
  function cutsFor(p,s,rider,dur){
    var lady=false; try{ lady=!!(o.V.interviewLady&&o.V.interviewLady()); }catch(e){}
    /* she asks: the two-shot (waist up, both in three-quarter profile, he bigger); one short close shot of her for a single question; with no woman on the stage the picture stays on him, listening */
    if(!rider){ st.ex2=0; var ask=s.who==="L"||lady;
      if(!lady&&s.who==="L"){ shot("two"); later(function(){ shot("two"); },1300); later(function(){ shot("two"); },2800); return; }   /* (she is still being made: the picture stays on him and goes over to her as soon as she is there) */
      if(lady){ if(s.key==="open"||s.key==="handover"){ shot("two"); } else if(dur<3600&&(st.ex%2===0)){ shot("lady"); later(function(){ shot("two"); },Math.min(2300,dur*0.7)); } else shot("two"); return; }
      if(s.key==="open"){ shot("wide"); later(function(){ shot("close"); },Math.min(2200,dur*0.6)); } else { shot(dur>3400?"react":"close"); if(dur>3400) later(function(){ shot("close"); },dur*0.55); } void ask; return; }
    st.ex++; shot("close"); var cut=[];
    if(s.ev&&o.V.clip){ var at=Math.max(1700,Math.min(dur*0.30,dur-4000)), len=Math.min(4800,Math.max(2500,dur-at-500)); if(dur>=4600){ later(function(){ runClip(s,len); },at); return; } }
    if(dur>5200){ later(function(){ shot(lady?"two":"react"); },dur*0.42); later(function(){ shot("close"); },dur*0.42+2300); }
    if(st.ex%3===0&&dur>7000) { later(function(){ shot("wide"); },dur*0.72); later(function(){ shot("close"); },dur*0.72+2200); }
  }
  function runClip(s,len){
    if(st.dead||!st.rider) return; var ev=s.ev, ok=false; elClip.textContent=(plans[st.pi].name||"")+(s.cap?"  \u00b7  "+s.cap:""); 
    try{ var pr=o.V.clip({k:ev.k,t0:ev.t0,t1:ev.t1,tm:ev.tm,a:ev.a,d:ev.d,slow:0.6,why:"interview"}); elClip.className="mxiv-clip on"; var ct=later(function(){ elClip.className="mxiv-clip"; try{ o.V.clipStop(); }catch(e){} },len); if(pr&&pr.then) pr.then(function(){ clearTimeout(ct); elClip.className="mxiv-clip"; }); ok=true;   /* (the promise comes home when the moment is OVER, or at once when it cannot be shown) */ }catch(e){ ok=false; }
    void ok; }
  function levelTick(){ if(st.dead||!st.step) return; var s=st.step;
    if(!st.rider&&!st.on) return;   /* (her question: her lips follow her own voice, from its first sound on) */
    var v=-1; if(st.env){ var e=st.env, t=(e.cx&&e.cx.currentTime!=null?e.cx.currentTime-e.t0:(Date.now()-st.wall0)/1000), ix=Math.floor(t*20); if(ix>=0&&ix<e.env.length) v=Math.max(e.env[ix],e.env[Math.min(e.env.length-1,ix+1)]); else v=0; }
    if(v<0){ var tt=(Date.now()-st.wall0)/1000; v=0.5+0.5*Math.sin(tt*9.3)*Math.sin(tt*5.1)+0.25*Math.sin(tt*17.0); }
    say(Math.max(0,Math.min(1,v)),st.rider,st.tone,st.ask,st.key); }
  function nextStep(){
    if(st.dead) return; var p=plans[st.pi], s=p.steps[st.si]; if(!s){ st.pi++; elCap.innerHTML=""; say(0,false); try{ o.V.clipStop(); }catch(e){} st.timer=setTimeout(nextPlan,700); return; }
    st.si++; st.step=s; st.env=null; st.on=false; st.wall0=Date.now(); var rider=isRider(s.who); st.rider=rider; st.ask=!rider&&(s.who==="L"||!p.lady); st.tone=toneOf(s,p); st.key=(s.ks&&s.ks[0])||s.key||""; if(!rider&&/^I'm (down |right )?here with|is with me now/.test(s.text||"")) st.key="lens"; else if(!rider&&!st.ask) st.key="booth";   /* (her words for the people at home: she says them into the lens; while the booth speaks to her she listens) */
    /* the next line is loaded while this one is spoken (the sound begins at once when its turn comes) */
    try{ if(B&&B.warm){ var n1=p.steps[st.si], n2=p.steps[st.si+1]; if(n1) B.warm(lineOf(n1)); if(n2&&n2.units) B.warm(lineOf(n2)); if(MX.Lips){ if(n1) MX.Lips.ahead(B,lineOf(n1)); if(n2) MX.Lips.ahead(B,lineOf(n2)); } } }catch(e){}
    mic(s); var over=false, shown=false, adv=function(){ if(over||st.dead) return; over=true; mic(p.steps[st.si]); clearTimeout(st.timer); st.timer=setTimeout(nextStep,rider?400:150); };   /* (after his last word a breath's pause: her arm draws the microphone back, then she speaks) */
    var showIt=function(){ if(shown||st.dead) return; shown=true; st.on=true; st.wall0=Date.now(); st.env=envOf(B); var dur=st.env?st.env.total*1000:Math.max(900,s.ms); lips(s,dur);
      elCap.innerHTML="<em>"+esc(who(s.who,p))+"</em>"+esc(s.text); NOW.cur={who:who(s.who,p),text:s.text}; try{ if(o.onStep) o.onStep(NOW.cur); }catch(e){}
      if(!rider) say(0,false,st.tone,st.ask,st.key); else say(0.4,true,st.tone,false,st.key); cutsFor(p,s,rider,dur); if(!rider) later(function(){ if(st.step===s) mic(p.steps[st.si]); },Math.max(400,dur-300)); };
    var md="voice", ok=false, V=g.BGVoice; try{ md=MX.Booth.stored().mode; }catch(e){}
    if(md==="captions"){ showIt(); st.timer=setTimeout(adv,Math.max(900,s.ms)); return; }
    try{ if(B&&B.on&&B.on()){ ok=!!(s.units&&s.units.every(function(u){ return B.has(s.who,u); }))&&B.play(lineOf(s,p),adv,showIt); } else if(V&&V.speak) ok=V.speak(s.text,{who:rider?"b":"a",ttl:6000,onStart:showIt,onEnd:adv})!=null; }catch(e){ ok=false; }
    if(!ok){ adv(); return; }   /* (a sentence that cannot be heard is not shown) */
    clearTimeout(st.timer); if(!over) st.timer=setTimeout(adv,s.ms+7000);   /* (a clip that never ends does not hold the show) */
  }
  st.tick=setInterval(levelTick,50);
  nextPlan();
  return { ms:total, who:plans.map(function(p){ return p.name; }), skip:function(){ finish(true); } };
}
var NOW={cur:null,skip:null}; MX.InterviewUI={ NOW:NOW, css:css, play:play, on:on, setOn:setOn, HELP:"After a Main event, the winner and a rider with a story are interviewed beside the track, in his own words, with the race's own moments under them. Made up by the game from the race results." };
if(typeof module!=="undefined"&&module.exports) module.exports=MX.InterviewUI;
})(typeof window!=="undefined"?window:globalThis);
