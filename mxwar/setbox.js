/* Motocross War: the start screen's one "Settings" drop-down (the CEO, 2026-12-26: "There's too many settings on there ... organized in like maybe a drop-down screen or something"). The controls themselves are the old ones
   (same ids, same code in game.js): this file only opens and closes the groups (one at a time) and writes the short line under each. In a season the same page is the Menu: the list of groups is open there at once. */
(function(){
  "use strict";
  var $=function(i){ return document.getElementById(i); }, box=$("setBox"); if(!box) return;
  var top=$("setToggle"), body=$("setBody"), heads=[].slice.call(box.querySelectorAll(".mx-g__h:not(.mx-g__link)")), was=null;
  function on(seg){ var e=$(seg), b=e&&e.querySelector('[aria-pressed="true"],.on'); return b?b.textContent.trim():""; }
  function set(id,t){ var e=$(id); if(e&&e.textContent!==t) e.textContent=t; }
  function sums(){
    var n=$("humanSeg"), nv=n?(n.textContent.match(/\d+/)||[""])[0]:"", ann=on("annSeg"), rec=on("annRecSeg"), race=[nv?(nv==="1"?"1 rider":nv==="0"?"Watching":nv+" riders"):"",on("lengthSeg")].filter(Boolean).join(" \u00b7 ");
    var pic=[on("gfxSeg"),on("rpSeg")?"Replays "+on("rpSeg").toLowerCase():""].filter(Boolean).join(" \u00b7 "), voice=ann==="On"?(/Adam/.test(rec)?"Adam and Eric":"On"):ann;
    set("gs-race",race); set("gs-ann",voice); set("gs-pic",pic); set("setSum",[on("lengthSeg"),voice,pic.split(" \u00b7 ")[0]?"Picture "+pic.split(" \u00b7 ")[0]:""].filter(Boolean).join(" \u00b7 "));
  }
  function open(b,yes){ var p=$(b.getAttribute("aria-controls")); b.setAttribute("aria-expanded",String(yes)); if(p) p.hidden=!yes; }
  function all(yes){ open(top,yes); if(!yes) heads.forEach(function(h){ open(h,false); }); }
  top.addEventListener("click",function(){ all(top.getAttribute("aria-expanded")!=="true"); sums(); });
  heads.forEach(function(h){ h.addEventListener("click",function(){ var y=h.getAttribute("aria-expanded")!=="true"; heads.forEach(function(x){ if(x!==h) open(x,false); }); open(h,y); sums();
    if(y) setTimeout(function(){ try{ var r=h.getBoundingClientRect(); if(r.top<70||r.top>innerHeight*0.6) h.scrollIntoView({block:"start",behavior:"smooth"}); }catch(e){} },30); }); });
  $("setup").addEventListener("click",function(){ setTimeout(sums,60); });
  /* the Menu of a running season: the groups are what he came for; back at the start screen they are shut again */
  function menu(){ var r=$("resumeBtn"), m=!!(r&&r.style.display!=="none"); if(m!==was){ was=m; all(m); } sums(); }
  if(window.MutationObserver){ var o=new MutationObserver(menu), r0=$("resumeBtn"); if(r0) o.observe(r0,{attributes:true,attributeFilter:["style"]}); }
  menu(); setTimeout(sums,900); setTimeout(sums,3000);
  /* "Get this game on a phone": a row of the Settings, the one place in the game that offers it (not in the installed app); a phone goes to the download page, a TV or a computer shows the code and the link (ui/getapp.js) */
  var rb=$("mxRecBtn"); if(rb) rb.addEventListener("click",function(){ try{ if(window.Records) window.Records.open({game:"mxwar"}); }catch(e){} });   /* the second look: the record book on the solo page too */
  var g=$("getGame"); try{ if(g&&(matchMedia("(display-mode: standalone)").matches||navigator.standalone===true)) g.hidden=true; }catch(e){} if(g) g.addEventListener("click",function(){ if(window.BGGet) window.BGGet.open({back:function(){ try{ g.focus(); }catch(e){} }}); });
  window.MXWar=window.MXWar||{}; window.MXWar.SetBox={open:function(k){ all(true); var h=$("gh-"+k); if(h&&h.getAttribute("aria-expanded")!=="true") h.click(); },sums:sums};
})();
