/* Board Games: "PUT THIS GAME ON YOUR PHONE" (the CEO, 2026-12-26: "this game can be downloaded on any Android or iPhone cell phone"; "Put this game on your phone and then select Android or iPhone, and then ...
   that's when QR code comes up for the game").
   1. BGGet.open({name, page}) : a sheet for every device, the TV too: iPhone or Android, then the QR code that opens the game's page on that phone with the way to install it. On the phone itself the same sheet
      also gives the way for this phone.   page: the game's page from the site's root ("mxwar/index.html").
   2. a phone that opened a game's page with ?get=1 (from that QR code) sees one card at the bottom: Android the real Install button (the browser's own question), an iPhone the taps it needs.
   <script src="../ui/getapp.js" data-name="Motocross War" data-page="mxwar/index.html"></script> */
(function(){
  "use strict";
  var me=document.currentScript, name=(me&&me.getAttribute("data-name"))||"the game", page0=(me&&me.getAttribute("data-page"))||"index.html", ROOT="", ua=navigator.userAgent||"";
  try{ ROOT=new URL("../",me.src).href; }catch(e){ ROOT="../"; }
  var ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1), and=/Android/.test(ua), tv=/AFT[A-Z0-9]*[ ;)]|Fire ?TV/i.test(ua)||document.documentElement.hasAttribute("data-tv"), inApp=false;
  try{ inApp=matchMedia("(display-mode: standalone)").matches||matchMedia("(display-mode: fullscreen)").matches||navigator.standalone===true; }catch(e){}
  var ask=null, box=null, say=null, go=null, sheet=null, os="";
  window.addEventListener("beforeinstallprompt",function(e){ e.preventDefault(); ask=e; paint(); if(sheet&&os) step2(os); });
  window.addEventListener("appinstalled",function(){ ask=null; if(say) say.textContent="Installed. Look for the icon on your home screen."; if(go) go.style.display="none"; setTimeout(close,6000); });
  function esc(t){ return String(t).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
  function B(){ return window.BGUI||window.BG||null; }
  function css(){ if(document.getElementById("bgGetCss")) return; var st=document.createElement("style"); st.id="bgGetCss";
    st.textContent=".ga{display:grid;gap:1rem;justify-items:center;text-align:center;padding:.25rem 0 .5rem}.ga__two{display:grid;grid-template-columns:1fr 1fr;gap:.9rem;width:100%;max-width:26rem}.ga__b{display:grid;justify-items:center;gap:.4rem;min-height:6.2rem;padding:1rem .5rem;border:0;border-radius:var(--r-lg,16px);cursor:pointer;color:#fff;background:#1c2a57;box-shadow:inset 0 0 0 2px rgba(141,188,255,.35);font:var(--fw-ui-strong,800) var(--fs-lg,1.3rem)/1.1 var(--font-ui,system-ui,sans-serif)}"+
      ".ga__b[aria-pressed=true]{background:#2b7be0;box-shadow:inset 0 0 0 2px #cfe3ff}.ga__b svg{width:2.2rem;height:2.2rem}.ga__qr{background:#fff;border-radius:14px;padding:.6rem;width:min(15rem,60vw)}.ga__qr svg{display:block;width:100%;height:auto}html[data-tv] .ga__qr,.ga--tv .ga__qr{width:13.5rem}.ga p{margin:0;max-width:30rem;font:var(--fw-body,500) var(--fs-md,1.05rem)/1.4 var(--font-ui,system-ui,sans-serif);color:var(--text-1,#eef2ff)}.ga .ga__s{color:var(--text-2,#b4c1e6)}"+
      ".ga__here{width:100%;max-width:26rem;border-radius:var(--r-lg,16px);padding:.9rem 1rem;background:rgba(39,167,88,.16);box-shadow:inset 0 0 0 1px rgba(126,226,160,.45);display:grid;gap:.6rem}.ga__go{min-height:3.4rem;border:0;border-radius:14px;background:#27a758;color:#fff;font:800 1.15rem system-ui,sans-serif;cursor:pointer}";
    document.head.appendChild(st); }
  function link(k){ return ROOT+page0+"?get=1&os="+k; }
  function getPage(){ return ROOT+"get/"+(/^mxwar\//.test(page0)?"?app=mx":""); }
  function qr(k,cb){ var f=function(){ var s=""; try{ s=window.QR.svg(link(k),{margin:2}); }catch(e){ s=""; } cb(s); }; if(window.QR&&window.QR.svg) return f(); var x=document.createElement("script"); x.src=ROOT+"firestick/qr.js"; x.onload=f; x.onerror=function(){ cb(""); }; document.head.appendChild(x); }
  var ICO={ios:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="6.5" y="2" width="11" height="20" rx="2.6"/><path d="M10.5 4.4h3" stroke-linecap="round"/></svg>',and:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="6.5" y="2" width="11" height="20" rx="1.4"/><circle cx="12" cy="4.6" r=".7" fill="currentColor"/><path d="M9 19.4h6" stroke-linecap="round"/></svg>'};
  function step2(k){
    os=k; var w=sheet&&sheet.querySelector("#gaStep"); if(!w) return;
    [].forEach.call(sheet.querySelectorAll(".ga__b"),function(b){ b.setAttribute("aria-pressed",String(b.getAttribute("data-os")===k)); });
    var here=!tv&&((k==="ios"&&ios)||(k==="and"&&and)), ph=k==="ios"?"iPhone":"Android phone", then=k==="ios"?"Then tap <b>Share</b> and <b>Add to Home Screen</b>.":"Then tap <b>Install</b>.";
    qr(k,function(s){ if(!w.isConnected) return;
      w.innerHTML=(here?'<div class="ga__here"><p><b>On this phone</b></p>'+(k==="and"&&ask?'<button type="button" class="ga__go" id="gaGo">Install</button>':'<p>'+(inApp?"Open the game in your browser first. ":"")+(k==="ios"?"Tap <b>Share</b> in your browser, then <b>Add to Home Screen</b>, then <b>Add</b>.":"Tap the three dots <b>\u22ee</b> in your browser, then <b>Install app</b> or <b>Add to Home screen</b>.")+'</p>')+'</div><p class="ga__s">For another '+ph+':</p>':"")+
        (s?'<div class="ga__qr" role="img" aria-label="QR code for the game">'+s+'</div>':'')+'<p><b>Scan this with the '+ph+'\u2019s camera</b>, or open this link on it:<br><b style="word-break:break-all">'+esc(getPage().replace(/^https?:\/\//,""))+'</b></p><p class="ga__s">'+then+'</p>';
      var g=document.getElementById("gaGo"); if(g) g.onclick=function(){ if(!ask) return; var a=ask; ask=null; a.prompt(); a.userChoice.then(function(){ step2(k); }); }; });
  }
  function open(o){
    o=o||{}; if(o.name) name=o.name; if(o.page) page0=o.page;
    if(!tv&&!o.tv&&(ios||and)){ location.href=getPage(); return; }   /* a phone cannot scan its own screen: it goes to the one download page (the CEO, 2026-12-26: "It should be click this link or scan the QR code") */
    css(); os=""; var U=B(), old=document.getElementById("bgGet"); if(old&&old.parentNode) old.parentNode.removeChild(old);
    sheet=document.createElement("section"); sheet.id="bgGet"; sheet.className="bg-sheet"+(document.documentElement.hasAttribute("data-tv")||o.tv?" ps-rj":""); sheet.setAttribute("aria-labelledby","gaT");
    sheet.innerHTML='<div class="bg-sheet__grip" aria-hidden="true"></div><div class="bg-sheet__head"><div><h2 class="bg-sheet__title" id="gaT">Get '+esc(name)+' on a phone</h2><p class="bg-sheet__sub">Which phone is it?</p></div></div>'+
      '<div class="ga'+(o.tv?" ga--tv":"")+'"><div class="ga__two" role="group" aria-label="Which phone"><button type="button" class="ga__b bg-focus" id="gaIos" data-os="ios" aria-pressed="false">'+ICO.ios+'iPhone</button><button type="button" class="ga__b bg-focus" id="gaAnd" data-os="and" aria-pressed="false">'+ICO.and+'Android</button></div><div class="ga" id="gaStep" style="padding:0;width:100%"></div>'+
      '<button type="button" class="bg-btn bg-btn--secondary bg-btn--lg" id="gaX">Close</button></div>';
    document.body.appendChild(sheet);
    [].forEach.call(sheet.querySelectorAll(".ga__b"),function(b){ b.onclick=function(){ step2(b.getAttribute("data-os")); }; });
    var shut=function(){ var U2=B(); try{ if(U2&&U2.sheet&&U2.sheet.isOpen(sheet)) return U2.sheet.close(sheet); }catch(e){} if(sheet&&sheet.parentNode) sheet.parentNode.removeChild(sheet); };
    document.getElementById("gaX").onclick=shut;
    if(U&&U.sheet&&U.sheet.open) U.sheet.open(sheet,{dismissible:true,focus:"#gaIos",onClose:function(){ var s=sheet; setTimeout(function(){ if(s&&s.parentNode) s.parentNode.removeChild(s); if(o.back){ try{ o.back(); }catch(e){} } },0); }});
  }
  window.BGGet={open:open};
  /* ---- the card on a phone that came from the QR code ---- */
  function close(){ if(box&&box.parentNode) box.parentNode.removeChild(box); box=null; }
  function paint(){
    if(!box) return;
    if(ios){ say.innerHTML="Tap <b>Share</b> in your browser, then <b>Add to Home Screen</b>, then <b>Add</b>."; go.style.display="none"; }
    else if(ask){ say.textContent="It gets its own icon, like any other app."; go.style.display=""; }
    else { say.innerHTML="Tap the three dots <b>\u22ee</b> at the top right, then <b>Install app</b> or <b>Add to Home screen</b>."; go.style.display="none"; }
  }
  function show(){
    box=document.createElement("div"); box.setAttribute("role","dialog"); box.setAttribute("aria-label","Put "+name+" on your phone");
    box.style.cssText="position:fixed;left:10px;right:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:2147483000;background:#131b36;color:#eef2ff;border:2px solid #8dbcff;border-radius:18px;padding:14px 16px;box-shadow:0 12px 40px rgba(0,0,0,.6);font:500 17px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto";
    var h=document.createElement("b"); h.style.cssText="display:block;font-size:20px;margin:0 44px 4px 0"; h.textContent="Put "+name+" on your phone";
    say=document.createElement("div"); go=document.createElement("button"); go.type="button"; go.textContent="Install"; go.style.cssText="display:none;width:100%;margin-top:12px;min-height:54px;border:0;border-radius:14px;background:#27a758;color:#fff;font:800 19px system-ui,sans-serif";
    go.onclick=function(){ if(!ask) return; var a=ask; ask=null; a.prompt(); a.userChoice.then(function(){ paint(); }); };
    var x=document.createElement("button"); x.type="button"; x.setAttribute("aria-label","Close"); x.textContent="\u00d7"; x.style.cssText="position:absolute;right:8px;top:8px;width:44px;height:44px;border:0;border-radius:50%;background:#24305c;color:#fff;font:700 24px/1 system-ui,sans-serif"; x.onclick=close;
    box.appendChild(h); box.appendChild(say); box.appendChild(go); box.appendChild(x); document.body.appendChild(box); paint();
    try{ history.replaceState(history.state,"",location.pathname+location.search.replace(/([?&])get=1(&|$)/,"$1").replace(/[?&]$/,"")+location.hash); }catch(e){}   /* shown once: a reload does not ask again */
  }
  if(!/[?&]get=1(&|$)/.test(location.search)||tv||inApp||!(ios||and)) return;
  if(document.body) show(); else document.addEventListener("DOMContentLoaded",show);
})();
