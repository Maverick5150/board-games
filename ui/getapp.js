/* Board Games: "put it on your phone" (the CEO, 2026-12-26: "this game can be downloaded on any Android or iPhone cell phone"). A phone that opened a game's page with ?get=1 (from get/index.html) sees one card at the
   bottom: Android gets the real Install button (the browser's own question), an iPhone gets the two taps it needs. Nothing on a TV, on a computer, in the installed app, or without ?get=1.
   <script src="../ui/getapp.js" data-name="Motocross War"></script> */
(function(){
  "use strict";
  var me=document.currentScript, name=(me&&me.getAttribute("data-name"))||"the game", ua=navigator.userAgent||"";
  var ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1), and=/Android/.test(ua), tv=/AFT[A-Z0-9]*[ ;)]|Fire ?TV/i.test(ua), inApp=false;
  try{ inApp=matchMedia("(display-mode: standalone)").matches||matchMedia("(display-mode: fullscreen)").matches||navigator.standalone===true; }catch(e){}
  if(!/[?&]get=1(&|$)/.test(location.search)||tv||inApp||!(ios||and)) return;
  var ask=null, box=null, say=null, go=null;
  window.addEventListener("beforeinstallprompt",function(e){ e.preventDefault(); ask=e; paint(); });
  window.addEventListener("appinstalled",function(){ if(say) say.textContent="Installed. Look for the icon on your home screen."; if(go) go.style.display="none"; setTimeout(close,6000); });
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
  }
  if(document.body) show(); else document.addEventListener("DOMContentLoaded",show);
})();
