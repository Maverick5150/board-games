/* MOTOCROSS WAR — THE STRIP OF THE PERSON'S CHOICE (number 10; plain script, ES5, DOM). The question "Ride clean / Lean on him / Take him out" for about seven seconds, drawn for the solo page
   (game.js roughStrip hands in the offer): in a landscape page (a TV) a small panel on the right under the "YOU" card (never over the running order on the left, never over his own bike in the middle), with the
   three buttons one under the other so the remote's Up / Down walk them; in a portrait page the same box in the action area under the picture. The first button (Ride clean) takes the focus while it is up, so OK alone is the
   safe answer, and the focus goes back to where it was when it leaves. A choice is answered with one short line for a moment ("You lean on Chisholm."). No answer = ride clean (the model's own rule).
   MXWar.RoughUI.strip(offer|null, pick(id, level)) once a quarter of a second. offer = {id, name, why:"hit"|"ahead", left ms}. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.RoughUI) return;
var box=null, shown=0, done=0, back=null, css=0, hideT=0;
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function last(n){ n=String(n||""); try{ if(MX.Rivals&&MX.Rivals.lastOf) return MX.Rivals.lastOf(n); }catch(e){} var p=n.split(" "); return p[p.length-1]||n; }
function style(){
  if(css||!document.head) return; css=1; var s=document.createElement("style");
  s.textContent=".mx-rough{display:flex;flex-direction:column;gap:.4rem;padding:.5rem .6rem;border-radius:.7rem;background:rgba(20,18,24,.94);box-shadow:inset 0 0 0 2px #ecb967;width:100%;position:relative}"
  +".mx-rough[hidden]{display:none}.mx-rough__q{margin:0;font-weight:700;text-align:center}.mx-rough__b{display:flex;gap:.4rem}.mx-rough__b .bg-btn{flex:1;min-height:3.2rem}"
  +".mx-rough__t{position:absolute;left:.7rem;right:.7rem;bottom:.22rem;height:3px;border-radius:2px;background:#ecb967;transform-origin:left;transform:scaleX(1)}"
  +".mx-rough__ok{margin:0;text-align:center;font-weight:700;padding:.3rem 0}"
  +"@media (orientation:landscape) and (min-width:700px){.mx-rough.is-fly{position:fixed;z-index:60;width:var(--rw,15rem);right:var(--rr,3rem);top:var(--rt,9rem);left:auto;gap:.5rem;padding:.55rem .6rem .8rem;background:rgba(14,12,18,.9);animation:mxRoughIn .18s ease-out}"
  +".mx-rough.is-fly .mx-rough__q{font-size:.95rem;line-height:1.15}.mx-rough.is-fly .mx-rough__b{flex-direction:column;gap:.45rem}.mx-rough.is-fly .mx-rough__b .bg-btn{min-height:2.3rem;padding:.2rem .5rem;font-size:.95rem}}"
  +"@keyframes mxRoughIn{from{opacity:0;transform:translateX(.6rem)}to{opacity:1;transform:none}}";
  document.head.appendChild(s);
}
function place(){
  var yb=document.getElementById("youBox"), r=yb&&!yb.hidden?yb.getBoundingClientRect():null, w=g.innerWidth||960, h=g.innerHeight||540;
  var rw=r&&r.width>150?r.width:Math.max(210,Math.min(260,0.24*w)); box.style.setProperty("--rw",Math.round(rw)+"px");
  box.style.setProperty("--rr",Math.round(r?Math.max(8,w-r.right):0.044*w)+"px"); box.style.setProperty("--rt",Math.round((r?r.bottom:0.2*h)+Math.max(6,0.018*h))+"px");
}
function hide(){ if(box&&!box.hidden){ box.hidden=true; if(back&&back.focus&&document.contains(back)&&box.contains(document.activeElement)){ try{ back.focus(); }catch(e){} } } back=null; }
function build(q,pick){
  style(); var ac=document.getElementById("acts"); if(!box){ if(!ac) return; box=document.createElement("div"); box.id="roughAsk"; box.className="mx-rough is-fly"; box.setAttribute("role","group"); box.setAttribute("aria-label","What do you do?"); ac.insertBefore(box,ac.firstChild); }
  var who=last(q.name); box.setAttribute("data-id",String(q.id)); box.hidden=false; done=0; clearTimeout(hideT);
  box.innerHTML='<p class="mx-rough__q">'+esc(q.why==="hit"?who+" hit you.":who+" is just ahead.")+'</p><div class="mx-rough__b"><button type="button" class="bg-btn bg-btn--secondary bg-btn--lg" data-l="0">Ride clean</button><button type="button" class="bg-btn bg-btn--secondary bg-btn--lg" data-l="1">Lean on him</button><button type="button" class="bg-btn bg-btn--secondary bg-btn--lg" data-l="2">Take him out</button></div><i class="mx-rough__t"></i>';
  var bar=box.querySelector(".mx-rough__t"); if(bar){ bar.style.transition="none"; bar.style.transform="scaleX("+Math.max(0,Math.min(1,q.left/7000))+")"; void bar.offsetWidth; bar.style.transition="transform "+Math.round(q.left)+"ms linear"; bar.style.transform="scaleX(0)"; }
  Array.prototype.forEach.call(box.querySelectorAll("button"),function(b){ b.addEventListener("click",function(){
    var l=+b.getAttribute("data-l"); pick(q.id,l); done=q.id; var t=box;
    t.innerHTML='<p class="mx-rough__ok">'+(l===2?"You go for "+esc(who)+".":l===1?"You lean on "+esc(who)+".":"You ride clean.")+"</p>"; if(t.contains(document.activeElement)||document.activeElement===document.body) { var bk=back; back=null; if(bk&&bk.focus&&document.contains(bk)){ try{ bk.focus(); }catch(e){} } }
    clearTimeout(hideT); hideT=setTimeout(function(){ if(box) box.hidden=true; },1400); }); });
  var ae=document.activeElement; back=ae&&ae!==document.body?ae:null; var f=box.querySelector("button"); if(f&&!(ae&&/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName))) try{ f.focus({preventScroll:true}); }catch(e){}
}
function strip(q,pick){
  if(!q){ if(box&&!box.hidden&&!done) hide(); return; }
  if(done===q.id) return;   /* (answered: the line stays its moment, then it is gone) */
  if(!box||box.getAttribute("data-id")!==String(q.id)||box.hidden) build(q,pick);
  if(box.classList.contains("is-fly")) place();
}
MX.RoughUI={strip:strip};
})(typeof window!=="undefined"?window:globalThis);
