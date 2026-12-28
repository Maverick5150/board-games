/* TRASH - the page controller: setup, the felt table, the person's layout and controls, the computers' turns, the round-over panel, saves, TV and Victory.
   The rules live in engine.js (pure: no DOM, no clock), the computers in brain.js, the card art in ../golf/cards.js (+ ../crazy8s/cards.js) and the table's words and geometry in board.js;
   this file drives and shows them.
   - The TABLE is public: every layout is drawn card by card (face-down cards are backs, the engine's hidden cards never reach the page's display state), the stock and the discard pile
     in the middle, the card in hand between them. A card drawn from the stock is turned face up in the middle for everybody (it is public the moment it is placed or discarded, and the
     shared screen has no secrets: hot-seat players just take turns, there is no "pass the device" screen).
   - The person at the device (the first person among the seats) has the big layout at the bottom; the other seats are smaller plates round the sides and the top (board.js layout).
     Every card that can be tapped has a transparent button over it (#trHits), so touch, mouse, keyboard and the TV's D-pad all use the same controls.
   - A forced step (a number card that has only one slot, the last face-down slot for a wild card, a card that fits nowhere) is played for the person after a short pause, with the words
     for it on the screen; only "stock or discard pile" and "which slot for the wild card" are asked.
   - act(m): apply the move to the engine, save, then play the engine's events one by one (the table shows the steps, board.js stepsFor), check the shown table equals the
     engine's public state (verify), redraw, drive(). A tap during an animation is queued and played when the table is free.
   - The computers think on the main thread: calibrate() scales Expert's budget on a slow device. */
(function(){
"use strict";
var TR=window.Trash, E=TR.Engine, C=window.Golf.Cards, BR=TR.Brain, PB=TR.Board;
/* the engine logs a Joker as "Jo" ("puts the Jo ..."); everything the page shows says Joker. Only after "the" or in brackets, so a player called Jo keeps the name */
C=(function(c){ var o={}, k; for(k in c) o[k]=c[k]; o.pipText=function(h){ return c.pipText(String(h).replace(/\bthe Jo\b/g,"the Joker").replace(/\(Jo\)/g,"(Joker)")); }; return o; })(C);
var $=function(id){ return document.getElementById(id); };
var GAME="trash";
function turbo(){ var t=+window.__trashTurbo; return t>0?t:1; }                 // tests only: scales every animation and pause
function speedFactor(){ return (({slow:1.75,fast:0.5})[window.bgGameSpeed]||1)*turbo(); }
function sp(ms){ return Math.max(turbo()<1?16:120,Math.round(ms*speedFactor())); }   // an animation: never under 120 ms (a test turbo may go under)
function dl(ms){ return Math.round(ms*speedFactor()); }                       // a pause
function sleep(ms){ return new Promise(function(r){ setTimeout(r,Math.max(0,ms)); }); }
function normSpeed(v){ return v==="slow"||v==="fast"?v:"medium"; }
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function BG(){ return window.BGUI||null; }
function luxe(){ var B=BG(); return !!(B&&B.sheet&&B.effects&&document.documentElement.classList.contains("tr-luxe")); }
function onTV(){ return document.documentElement.hasAttribute("data-tv"); }
function icon(n){ var B=BG(); return B&&B.icon?B.icon(n):""; }
function reduced(){ var B=BG(); return document.documentElement.getAttribute("data-motion")==="reduce"||document.documentElement.getAttribute("data-effects")==="reduced"||!!(B&&B.reducedMotion&&B.reducedMotion())||!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches); }
function remPx(){ return parseFloat(getComputedStyle(document.documentElement).fontSize)||16; }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function plural(n,w){ return n+" "+w+(n===1?"":"s"); }
function now(){ return (window.performance&&performance.now)?performance.now():Date.now(); }
function initials(name){ var t=String(name||"").trim(); return t?t.charAt(0).toUpperCase():"?"; }
function cap1(t){ t=String(t||""); return t.charAt(0).toUpperCase()+t.slice(1); }
var sn=PB.sn;

/* ================= registration: the new-game hooks ================= */
var GLYPHS={
  cardbin:'<g transform="rotate(-12 10.5 14)"><path d="M6.2 9.4V4.6a.9.9 0 0 1 .9-.9h2.6a.9.9 0 0 1 .9.9v4.8"/><path d="M11.2 9.4V3.2a.9.9 0 0 1 .9-.9h2.6a.9.9 0 0 1 .9.9v6.2"/><path d="M4.5 9.4h12.2"/><path d="M5.7 9.4l1.2 8.4a1 1 0 0 0 1 .8h5.4a1 1 0 0 0 1-.8l1.2-8.4"/></g><path d="M2.4 20.2h3.4v2.6H2.4zM7.1 20.2h3.4v2.6H7.1zM11.8 20.2h3.4v2.6h-3.4zM16.5 20.2h3.4v2.6h-3.4z"/>'
};
var registered=false;
function register(){
  var B=BG(); if(!B||registered) return; registered=true;
  if(B.icon&&B.icon.add){ Object.keys(GLYPHS).forEach(function(k){ B.icon.add(k,GLYPHS[k]); }); if(B.icon.seal&&B.icon.seal.set) B.icon.seal.set(GAME,"cardbin"); }
  if(B.stage&&B.stage.register) B.stage.register(GAME,{motifs:["cardbin","cardfan","cards"]});
}
/* the music: this game's own style is in music.js (one copy for this page and the Party TV) */

/* ================= state ================= */
var ROLES=["you","friend","cpu"], SKILLS=["easy","medium","hard","expert"], SKILLSHOWN=["easy","medium","hard"], SKILLNAME={easy:"Easy",medium:"Medium",hard:"Hard",expert:"Expert (same as Hard)"};
var cfg={version:"classic",over:{},n:3,roles:["you","cpu","cpu","cpu","cpu","cpu","cpu","cpu"],skills:["medium","medium","medium","medium","medium","medium","medium","medium"],speed:"medium"};
var G=null, gen=0, timer=null, busy=false, intent=null, cpuTok=0, cpuKey="";
var ui={rulesOpen:false,result:false,winShown:-1,finished:-1,cont:false,fpClosedAt:0,needSync:false,say:null};
var stats={ms:0}, clock0=0;
var T={sel:-1,lastPT:"mouse",fkey:"",fw:null};
var PAD={think:{n:0,max:0,ms:[]},stall:0};

function nPlayers(){ return cfg.n; }
function rawOpts(){ var x={}; for(var k in cfg.over) x[k]=cfg.over[k]; return E.versionOpts(cfg.version,x); }
function curOpts(){ return E.normalize(rawOpts(),nPlayers()); }
function versionOf(id){ return E.VERSIONS.filter(function(v){ return v.id===id; })[0]||E.VERSIONS[0]; }
function isHuman(s){ return !!(G&&G.players[s]&&G.players[s].human); }
function humanSeats(){ return G?G.players.map(function(p,s){ return p.human?s:-1; }).filter(function(s){ return s>=0; }):[]; }
function nHumans(){ return humanSeats().length; }
function liveGame(){ return !!(G&&!G.over); }
function setupShown(){ return $("setup").style.display!=="none"; }
function paused(){ return liveGame()&&setupShown(); }
function nm(s){ return G.players[s].name; }
function alive(my){ return my===gen&&!!G; }
function youish(s){ return nm(s)==="You"; }
function poss(s){ return youish(s)?"Your turn":nm(s)+"’s turn"; }
function V(s,one,many){ return youish(s)?many:one; }

/* the play clock (Victory's time): it runs while the table is on screen */
function clockOn(){ clock0=(liveGame()&&!document.hidden&&!setupShown())?Date.now():0; }
function clockOff(){ if(clock0){ stats.ms+=Math.max(0,Date.now()-clock0); clock0=0; } }
function playMs(){ return stats.ms+(clock0?Math.max(0,Date.now()-clock0):0); }
function fmtTime(ms){ var s=Math.max(0,Math.round(ms/1000)), h=Math.floor(s/3600), m=Math.floor(s/60)%60, x=s%60; return (h?h+":"+String(m).padStart(2,"0"):String(m))+":"+String(x).padStart(2,"0"); }

function toast(m,o){
  var t=$("toast"); t.textContent=m; var B=BG();
  if(luxe()&&B.toast){ B.toast(m,Object.assign({icon:"info",ms:2600},o||{})); return; }
  t.classList.add("show"); clearTimeout(toast._t); toast._t=setTimeout(function(){ t.classList.remove("show"); },2200);
}
function focusIn(el){ var B=BG(); if(!el) return; if(B&&B.focus&&B.focus.enabled) B.focus.set(el); else { try{ el.focus({preventScroll:true}); }catch(e){ el.focus(); } } }
function focusTV(el){ var B=BG(); if(el&&B&&B.focus&&B.focus.enabled&&onTV()) setTimeout(function(){ if(el.isConnected&&!el.hidden&&el.getClientRects().length&&!el.disabled&&el.getAttribute("aria-disabled")!=="true") B.focus.set(el); },0); }
function armBack(){ var B=BG(); if(B&&B.back&&B.back.arm) B.back.arm(); }
function hubHref(){ var B=BG(); return B&&B.back&&B.back.hub?B.back.hub():"../index.html"; }

/* ================= names and seats (setup) ================= */
var nameUI=null;
function fixRoles(){
  cfg.n=clamp(cfg.n|0,E.MINP||2,E.MAXP||8);
  var seenYou=false, i;
  for(i=0;i<8;i++){
    if(ROLES.indexOf(cfg.roles[i])<0) cfg.roles[i]="cpu";
    if(SKILLS.indexOf(cfg.skills[i])<0) cfg.skills[i]="medium";
    if(i<cfg.n&&cfg.roles[i]==="you"){ if(seenYou) cfg.roles[i]="friend"; seenYou=true; }
  }
}
function humanSeatsCfg(){ var a=[], i; for(i=0;i<cfg.n;i++) if(cfg.roles[i]!=="cpu") a.push(i); return a; }
function humanNames(n){ var B=BG(); if(!n) return []; return nameUI&&B&&B.names?B.names.list(n,nameUI.values()):null; }
function mountNames(){ var B=BG(); if(!B||!B.names||nameUI) return; nameUI=B.names.mount("#nameCard",{count:Math.max(1,humanSeatsCfg().length),seat:function(i){ var h=humanSeatsCfg(); return (h[i]!=null?h[i]:i)+1; },onChange:function(){ drawSeats(); }}); }
function cpuNames(n,human){ var a=[]; try{ if(window.Names&&n>0) a=window.Names.pick(n,(human||[]).concat(["You"]))||[]; }catch(e){} while(a.length<n) a.push("Computer "+(a.length+1)); return a; }
/* the names of the seats as the setup page shows them (the computers get theirs when the game starts) */
function seatLabels(){
  var hs=humanSeatsCfg(), hn=humanNames(hs.length)||hs.map(function(x,k){ return hs.length===1?"You":"Player "+(k+1); }), out=[], i;
  for(i=0;i<cfg.n;i++){ var k=hs.indexOf(i); out.push(k>=0?hn[k]:"Computer"); }
  return out;
}

/* ================= setup page (also the in-game Menu) ================= */
function keepFocus(box,attr,fn){
  var a=document.activeElement, k=(a&&a!==document.body&&box.contains(a))?a.getAttribute(attr):null;
  fn();
  if(k===null) return;
  focusIn(box.querySelector("["+attr+'="'+k+'"]:not([disabled])')||box.querySelector("button.on:not([disabled])")||box.querySelector("button:not([disabled]), select, input"));
}
var VDESC={classic:"Ten cards each, face down in two rows of five, Ace to Ten. Draw a card and put it face up in its own slot; the card that was there is yours to play next. Jacks are wild. Queens and Kings end your turn.",
  kings:"The same game with Kings wild instead of Jacks: a King fits any face-down slot, while Jacks and Queens end your turn."};
var VMETA={classic:"Jacks wild",kings:"Kings wild"};
function drawVersions(){
  var vs=$("versions");
  if(!vs.querySelector(".bg-version")){
    vs.innerHTML=E.VERSIONS.map(function(v){ return '<button type="button" class="bg-version" role="radio" data-value="'+v.id+'" data-v="'+v.id+'" aria-checked="false"><span class="bg-version__title">'+esc(v.name)+'</span><span class="bg-version__meta">'+esc(VMETA[v.id]||v.tag)+'</span></button>'; }).join("");
    vs.querySelectorAll(".bg-version").forEach(function(d){ d.addEventListener("click",function(){ if(cfg.version!==d.dataset.v){ cfg.version=d.dataset.v; var t=cfg.over.length; cfg.over={}; if(t!=null) cfg.over.length=t; } drawSetup(); }); });
  }
  vs.querySelectorAll(".bg-version[data-v]").forEach(function(d){ var on=cfg.version===d.dataset.v; d.classList.toggle("on",on); d.setAttribute("aria-checked",String(on)); });
  var v=versionOf(cfg.version);
  $("versionDesc").innerHTML="<b>"+esc(v.name)+".</b> "+esc(VDESC[v.id]||v.tag);
}
function stepper(box,label,get,set,lo,hi){
  if(!box.querySelector(".bg-stepper__btn")){
    box.innerHTML='<button type="button" class="bg-stepper__btn" data-step="-1" aria-label="Fewer '+esc(label)+'">'+(icon("minus")||"&minus;")+'</button><output class="bg-stepper__val" aria-live="polite"></output><button type="button" class="bg-stepper__btn" data-step="1" aria-label="More '+esc(label)+'">'+(icon("plus")||"+")+"</button>";
    box.querySelectorAll(".bg-stepper__btn").forEach(function(b){ b.addEventListener("click",function(){ if(b.disabled) return; set(get()+(+b.dataset.step)); drawSetup(); }); });
  }
  var v=get(), bs=box.querySelectorAll(".bg-stepper__btn"), a=document.activeElement;
  if(!bs[0].querySelector("svg")&&icon("minus")){ bs[0].innerHTML=icon("minus"); bs[1].innerHTML=icon("plus"); }   // the icons arrive with ui.js (deferred)
  box.querySelector("output").textContent=String(v);
  bs[0].disabled=v<=lo; bs[1].disabled=v>=hi;
  bs[0].setAttribute("aria-label","Fewer "+label+" ("+v+")"); bs[1].setAttribute("aria-label","More "+label+" ("+v+")");
  if(a&&a.disabled&&box.contains(a)) focusIn(a===bs[0]?bs[1]:bs[0]);   // never leave the focus on a disabled button
}
function drawSeats(){
  fixRoles();
  var mx=E.MAXP||6, mn=E.MINP||2, n=cfg.n, hs=humanSeatsCfg(), nh=hs.length, tv=onTV();
  stepper($("seatSeg"),"players at the table",function(){ return cfg.n; },function(v){ cfg.n=clamp(v,mn,mx); },mn,mx);
  if(nameUI) nameUI.count(Math.max(1,nh));
  $("namesSec").hidden=nh===0;
  var labels=seatLabels(), list=$("seatList");
  keepFocus(list,"data-fk",function(){
    list.innerHTML=labels.map(function(lab,i){
      var r=cfg.roles[i], cpu=r==="cpu", sk=SKILLSHOWN.slice(); if(cfg.skills[i]==="expert") sk.push("expert");
      return '<li class="tr-srow" data-i="'+i+'"><span class="bg-token" data-seat="'+(i+1)+'" aria-hidden="true">'+esc(initials(lab))+'</span><span class="tr-slab">Seat '+(i+1)+"<small>"+esc(cpu?"Computer · "+SKILLNAME[cfg.skills[i]]:lab+(r==="friend"?" · a friend on this "+(tv?"TV":"device"):""))+"</small></span>"+
        '<div class="bg-seg bg-seg--text" role="group" aria-label="Seat '+(i+1)+' is">'+ROLES.map(function(x){ var on=r===x; return '<button type="button" data-r="'+x+'" data-fk="r'+i+x+'" class="'+(on?"on":"")+'" aria-pressed="'+on+'">'+(x==="you"?"You":x==="friend"?"Friend":"Computer")+"</button>"; }).join("")+"</div>"+
        '<label class="tr-skill"'+(cpu?"":" hidden")+"><span>Skill</span><select class=\"bg-select\" data-fk=\"s"+i+'" data-s="'+i+'" aria-label="Seat '+(i+1)+' computer skill">'+sk.map(function(k){ return '<option value="'+k+'"'+(cfg.skills[i]===k?" selected":"")+">"+SKILLNAME[k]+"</option>"; }).join("")+"</select></label></li>";
    }).join("");
    list.querySelectorAll(".tr-srow").forEach(function(li){
      var i=+li.dataset.i;
      li.querySelectorAll("button[data-r]").forEach(function(b){ b.addEventListener("click",function(){ cfg.roles[i]=b.dataset.r; drawSetup(); }); });
      var sel=li.querySelector("select"); if(sel) sel.addEventListener("change",function(){ cfg.skills[i]=sel.value; drawSetup(); });
    });
  });
  $("seatTokens").innerHTML=labels.map(function(x,i){ return '<span class="bg-token" data-seat="'+(i+1)+'" aria-hidden="true">'+esc(initials(x))+"</span>"; }).join("");
  var o=curOpts();
  $("seatHead").textContent=n+" at the table"+(nh===0?" · watch mode":nh>1?" · "+nh+" share this "+(tv?"TV":"device"):"");
  $("seatNote").textContent="10 cards each · "+plural(E.deckCount(o,n),"deck")+(nh>1?" · everyone sees the same screen, so just take turns":"");
  $("seatDesc").textContent="2 to 6 players. Each seat is you, a friend on this "+(tv?"TV":"device")+", or a computer. 0 people = watch the computers play.";
  syncStart();
}
/* the rows on show: the engine's houseRows without the rows normalize() would undo, and without "Holes" (it is under Match) */
function noopRow(h,o,n){
  if(h[2]!=="bool") return false;
  var key=h[0], a=JSON.parse(JSON.stringify(o)), b=JSON.parse(JSON.stringify(o));
  a[key]=true; b[key]=false; E.normalize(a,n); E.normalize(b,n);
  return a[key]===b[key];
}
function houseList(o,n){ return E.houseRows(o.version,n,o).filter(function(h){ return !noopRow(h,o,n); }); }
function choiceLabel(key,c){ return String(c[1]); }
function drawHouse(){
  var o=curOpts(), n=cfg.n, box=$("houseRules");
  keepFocus(box,"data-k",function(){
    box.innerHTML="";
    houseList(o,n).forEach(function(h){
      var key=h[0], tag=h[4]?'<span class="bg-tag bg-tag--house">house</span>':'<span class="bg-tag bg-tag--official">official</span>', row, ds=E.HDESC[key]||"";
      if(h[2]==="bool"){
        row=document.createElement("label"); row.className="bg-row";
        row.innerHTML='<span class="bg-row__main"><span class="bg-row__title">'+esc(h[1])+" "+tag+'</span>'+(ds?'<span class="bg-row__desc">'+esc(ds)+"</span>":"")+'</span><input type="checkbox" class="bg-toggle" data-k="'+key+'"'+(o[key]?" checked":"")+">";
        row.querySelector("input").addEventListener("change",function(e){ cfg.over[key]=e.target.checked; drawSetup(); });
      } else {
        row=document.createElement("div"); row.className="bg-row bg-row--static";
        row.innerHTML='<span class="bg-row__main"><span class="bg-row__title">'+esc(h[1])+" "+tag+'</span>'+(ds?'<span class="bg-row__desc">'+esc(ds)+"</span>":"")+'</span><select class="bg-select" data-k="'+key+'" aria-label="'+esc(h[1])+'">'+
          h[3].map(function(c){ return '<option value="'+esc(c[0])+'"'+(String(o[key])===String(c[0])?" selected":"")+">"+esc(choiceLabel(key,c))+"</option>"; }).join("")+"</select>";
        row.querySelector("select").addEventListener("change",function(e){ var m=h[3].filter(function(c){ return String(c[0])===e.target.value; })[0]; cfg.over[key]=m?m[0]:e.target.value; drawSetup(); });
      }
      box.appendChild(row);
    });
  });
  syncRules();
}
function changedRules(){ var n=cfg.n, base=E.normalize(E.versionOpts(cfg.version,{}),n), o=curOpts(); return houseList(o,n).filter(function(h){ return String(o[h[0]])!==String(base[h[0]]); }).length; }
function syncRules(){
  var n=changedRules(), v=versionOf(cfg.version), open=ui.rulesOpen;
  $("rulesDesc").textContent=n?plural(n,"rule")+" changed from "+v.name:"As in "+v.name+". Open it to change any rule.";
  $("rulesToggle").setAttribute("aria-expanded",String(open)); $("houseRules").hidden=!open; $("rulesLegend").hidden=!open;
}
/* a short rules reminder, from the options in force */
function drawHow(){
  var o=curOpts(), n=cfg.n, wn=E.wildName(o), L=[], ender;
  L.push("<b>Deal:</b> everyone gets 10 cards face down in two rows of five. The top left is the Ace slot, then 2 to 10 along the rows. Nobody looks at them.");
  L.push("<b>Your turn:</b> draw the top card of the <b>stock</b>"+(o.take==="on"?" or of the <b>discard pile</b>":"")+". An Ace to Ten goes <b>face up in its own slot</b>; the face-down card that was there comes to your hand and you play it the same way. Keep going while you can.");
  L.push("<b>Wild:</b> "+(o.wild==="face"?"Jacks, Queens and Kings are":wn+" is")+(o.jokers==="on"?" (and the Jokers are)":"")+" wild: it fits any face-down slot. A wild card in a slot goes back to your hand when its right card arrives.");
  ender=o.wild==="face"?"a number that is already face up in its slot, or one beyond your layout":(o.version==="kings"?"a Jack or a Queen":"a Queen or a King")+(o.jokers==="on"?"":"")+", a number already face up in its slot, or one beyond your layout";
  L.push("<b>Your turn ends</b> when you hold a card that fits nowhere: "+ender+". It goes on the discard pile.");
  L.push("<b>The round ends</b> when "+(o.lastTurn==="one"?"somebody has every slot face up: everyone else plays one more turn.":o.lastTurn==="three"?"somebody has every slot face up: everyone else plays three more turns.":"somebody turns their last card up."));
  L.push(o.shrink==="losers"?"<b>The next round:</b> everybody except the winner plays with one card fewer. The winner of a round on one card wins the game.":"<b>The next round:</b> the winner plays with one card fewer, and plays first. Whoever wins a round with just the Ace slot left wins the game.");
  if(o.length!=="full") L.push("<b>The game</b> is "+(o.length==="six"?"over when somebody reduces to six cards.":PB.roundsOf(o)+" rounds long: the fewest cards wins."));
  $("howList").innerHTML=L.map(function(t){ return "<li>"+t+"</li>"; }).join("");
}
function skillNote(){ $("skillNote").textContent=(BR&&BR.NOTE?String(BR.NOTE).replace(/\s*Expert plays[^.]*\./,""):"Trash is mostly luck.")+" Medium beats Easy in about 6 games out of 10; Hard is only a little ahead of Medium."; }
function drawSetup(){ fixRoles(); drawVersions(); drawSeats(); drawHouse(); drawHow(); skillNote(); syncStart(); }
$("rulesToggle").addEventListener("click",function(){ ui.rulesOpen=!ui.rulesOpen; syncRules(); });
function setSpeedSeg(){ cfg.speed=normSpeed(cfg.speed); window.bgGameSpeed=cfg.speed; $("speedSeg").querySelectorAll("button").forEach(function(x){ var on=x.dataset.s===cfg.speed; x.classList.toggle("on",on); x.setAttribute("aria-pressed",String(on)); }); }
$("speedSeg").querySelectorAll("button").forEach(function(b){ b.addEventListener("click",function(){ cfg.speed=b.dataset.s; setSpeedSeg(); save(); }); });
setSpeedSeg();
function deviceCopy(){
  var tv=onTV();
  $("namesNote").textContent="Your name is kept on this "+(tv?"TV":"device")+" for every game. Friends sharing this "+(tv?"TV":"device")+" get their own names; the computers get theirs.";
  drawSeats();
}
function subParts(parts){ return parts.map(function(s,i){ return '<span class="tr-nw">'+esc(s)+(i<parts.length-1?" ·":"")+"</span>"; }).join(" "); }
function whoText(){
  var nh=humanSeatsCfg().length, nc=cfg.n-nh;
  return (nh===0?"computers only":nh===1?"1 person":nh+" people")+(nh>0&&nc>0?" + "+(nc===1?"1 computer":nc+" computers"):"");
}
function lengthText(o){ return o.length==="full"?"to one card":o.length==="six"?"to six cards":PB.roundsOf(o)+" rounds"; }
function syncStart(){
  var rb=$("resumeBtn"), sb=$("startBtn"), resumable=rb.style.display!=="none", o=curOpts();
  $("startLabel").textContent=resumable?"New game":"Start "+versionOf(cfg.version).name;
  var parts=[whoText(),lengthText(o)];
  if(!resumable&&changedRules()) parts.push("custom rules");
  $("startSub").innerHTML=subParts(parts);
  $("startDock").classList.toggle("has-resume",resumable);
  sb.classList.toggle("bg-btn--primary",!resumable); sb.classList.toggle("bg-btn--secondary",resumable);
  rb.classList.toggle("bg-btn--primary",resumable); rb.classList.toggle("bg-btn--secondary",!resumable);
}
function resultDue(){ var B=BG(); return !!(G&&G.over&&ui.winShown!==gen&&B&&B.win&&luxe()); }
function resumeText(){
  if(ui.result) return;
  var s="Back to the game";
  if(G&&!G.over) s="Round "+G.round+" · "+G.n+" players";
  $("resumeLabel").textContent="Resume"; $("resumeSub").textContent=s;
}
function menuResult(){
  if(!resultDue()) return;
  ui.result=true; $("resumeBtn").style.display="block";
  $("resumeLabel").textContent="See the result"; $("resumeSub").textContent=G.winners.length>1?"A tie":nm(G.winner)+(nm(G.winner)==="You"?" win":" wins");
  saveBar.refresh(); syncStart(); barTitle();
}
function showSetup(on,resume){
  var s=$("setup"), b=document.body, se=document.scrollingElement||document.documentElement, y=se.scrollTop;
  if(on) clockOff();
  s.style.display=on?"":"none";
  b.classList.toggle("tr-in-setup",on); b.classList.toggle("bg-app--scene",on); b.classList.toggle("bg-app--felt",!on);
  $("menuBtn").hidden=on;
  if(on){ closeWin(); syncStart(); }
  if(y) se.scrollTop=0;
  if(!on&&G){
    measureBar();
    if(!busy&&!dealing) { repaintTable(); sync(); } else ui.needSync=true;
    clockOn();
    if(resume){
      if(ui.result){ ui.result=false; setTimeout(function(){ if(G&&G.over&&!setupShown()) openWin(); },250); }
      else drive();
    }
    armBack();
    focusTV(mainControl());
  }
  barTitle();
  var B=BG(); if(luxe()&&B.toast&&B.toast.place) B.toast.place();
}
function barTitle(){
  var e=$("barEyebrow"); if(!e) return;
  var t=paused()?"Paused":setupShown()?(liveGame()?"Game in progress":(ui.result?"Game over":"New game")):(!G?"New game":G.over?"Game over":dealing?"The deal":"Round "+G.round+(PB.roundsOf(G.o)?" of "+PB.roundsOf(G.o):""));
  if(e.textContent!==t) e.textContent=t;
}
/* the game screen is a fixed-height grid under the top bar: tell the CSS how tall the bar is */
function measureBar(){ var bar=document.querySelector(".bg-topbar"); if(!bar) return; var h=Math.ceil(bar.getBoundingClientRect().height); if(h>0) document.documentElement.style.setProperty("--tr-bar",h+"px"); }

/* ================= saving ================= */
function pack(){ if(!G) return null; return {G:JSON.parse(JSON.stringify(G)),cfg:JSON.parse(JSON.stringify(cfg)),stats:{ms:Math.round(playMs())}}; }
function save(){ if(!G) return; if(G.over){ Saves.del(GAME,"auto"); return; } var pk=pack(); if(pk) Saves.auto(GAME,pk); }
function loadSaved(d){
  if(!d||!d.G||d.G.id!=="trash"||d.G.v!==E.VER) throw new Error("not a Trash save");
  var bad=E.check(d.G); if(bad.length) throw new Error("save fails its check: "+bad[0]);
  gen++; clearTimeout(timer); clearCpu(); busy=false; intent=null;
  G=d.G; var c=d.cfg||{}; applyCfg(c);
  stats={ms:Math.max(0,+((d.stats||{}).ms)||0)}; clock0=0;
  ui.winShown=-1; ui.result=false; ui.finished=-1; ui.rid=G.over?"":recId(); T.sel=-1; fpShow=false; dealing=false;
  closeWin();
  startUI(true); resumeRound(); showSetup(false); drawSetup(); clockOn(); armBack(); repaintTable(); if(overRound&&G.rd) showRoundOver(true); calibrate(); drive();
}
function applyCfg(s){
  s=s||{}; cfg.version=versionOf(s.version).id; cfg.over=(s.over&&typeof s.over==="object")?s.over:{}; cfg.n=clamp((s.n|0)||3,E.MINP||2,E.MAXP||6);
  cfg.roles=Array.isArray(s.roles)?s.roles.slice(0,8):["you","cpu","cpu","cpu","cpu","cpu","cpu","cpu"]; while(cfg.roles.length<8) cfg.roles.push("cpu");
  cfg.skills=Array.isArray(s.skills)?s.skills.slice(0,8):[]; while(cfg.skills.length<8) cfg.skills.push("medium");
  cfg.speed=normSpeed(s.speed);
  fixRoles(); setSpeedSeg();
}
function dressSaveBar(){
  var B=BG(), IC={ss:"save",ls:"load",std:"reset",sg:"save",lg:"load",au:"resume"};
  document.querySelectorAll("#svbar button[data-a]").forEach(function(b){
    if(b.getAttribute("data-lux")) return; b.setAttribute("data-lux","1");
    var t=b.firstChild; if(t&&t.nodeType===3) t.nodeValue=t.nodeValue.replace(/^[^A-Za-z]+/,"");
    b.classList.add("bg-btn","bg-btn--secondary");
    if(B&&B.icon) b.insertAdjacentHTML("afterbegin",B.icon(IC[b.getAttribute("data-a")]||"save"));
  });
}
if(window.MutationObserver){
  new MutationObserver(dressSaveBar).observe($("svbar"),{childList:true});
  new MutationObserver(function(){ var B=BG(), m=$("svtoast").textContent; if(luxe()&&B.toast&&m) B.toast(m,{icon:"save",ms:2400}); }).observe($("svtoast"),{childList:true,characterData:true,subtree:true});
}
function applySettings(s){ applyCfg(s); drawSetup(); }
var saveBar=Saves.bar({game:GAME,el:$("svbar"),version:1,snapNote:"exactly as it is now",saveToast:"Game saved",
  getSettings:function(){ return JSON.parse(JSON.stringify(cfg)); },
  applySettings:applySettings,
  standard:function(){ applySettings({}); },
  getSnapshot:function(){ return (G&&!G.over)?pack():null; },loadSnapshot:loadSaved});

/* ================= Menu, Resume, Start ================= */
$("menuBtn").addEventListener("click",function(){
  var result=resultDue();
  saveBar.refresh(); $("resumeBtn").style.display=((G&&!G.over)||result)?"block":"none";
  ui.result=false; resumeText();
  drawSetup(); showSetup(true);
  if(result) menuResult();
  focusTV($("resumeBtn").style.display!=="none"?$("resumeBtn"):$("startBtn"));
});
$("resumeBtn").addEventListener("click",function(){
  if(!G&&ui.cont){   // a fresh page: Continue the last game (the same path as "Continue last game" under Save and load)
    var au=document.querySelector("#svbar button[data-a=au]"); if(au&&!au.disabled) au.click();
    if(!G){ ui.cont=false; $("resumeBtn").style.display="none"; syncStart(); }
    return;
  }
  showSetup(false,true);
});
/* a fresh page with an unfinished game saved: the dock offers Continue next to New game */
function contOffer(){
  ui.cont=false; if(G) return false;
  var a=null; try{ a=Saves.get?Saves.get(GAME,"auto"):null; }catch(e){ a=null; }
  var d=a&&a.data; if(!d||!d.G||d.G.over||d.G.id!=="trash") return false;
  ui.cont=true; $("resumeBtn").style.display="block"; $("resumeLabel").textContent="Continue";
  $("resumeSub").textContent="Round "+(+d.G.round||1)+" · "+d.G.n+" players"+(Saves.when&&a.ts?" · "+Saves.when(a.ts):"");
  syncStart(); return true;
}
$("startBtn").addEventListener("click",function(){ Sound.skip(); closeWin(); startGame(null); showSetup(false); armBack(); intro(gen); });

/* ================= a new game ================= */
function startGame(prev){
  gen++; clearTimeout(timer); clearCpu(); fixRoles(); busy=false; intent=null;
  var n=cfg.n, hs=humanSeatsCfg(), hn=(humanNames(hs.length)||[]).slice(), i, players=[], cn;
  for(i=hn.length;i<hs.length;i++) hn.push(hs.length===1?"You":"Player "+(i+1));
  cn=cpuNames(n-hs.length,hn);
  var hk=0, ck=0;
  for(i=0;i<n;i++){ var h=cfg.roles[i]!=="cpu"; players.push({name:h?hn[hk++]:cn[ck++],human:h,skill:h?null:cfg.skills[i],color:i+1}); }
  G=E.newGame(curOpts(),players,null,prev||null);
  stats={ms:0}; clock0=0; ui.winShown=-1; ui.result=false; ui.finished=-1; ui.rid=recId(); ui.say=null; T.sel=-1; T.fw=null;
  fpShow=false; dealing=true; overRound=false; RO=null; ovShown=false; lastMsg=null; logShown=[];
  startUI(false); save();
}
function startUI(live){
  Sound.music(GAME);
  C.injectCSS();
  buildTable(!!live);
}
/* a saved game that stands between rounds (or at its end): the table shows the finished round */
function resumeRound(){
  var rd=G&&G.rd; if(!rd||!(G.ph==="between"||G.over)) return;
  overRound=true; RO=rd;
}

/* ================= the table: seats, geometry, cards ================= */
var seatEls=[], railEls=[], cellEls=[], lblEls=[], pile=[], stockEl=null, stockUnder=[], stockNEl=null, holdEl=null, zTop=40, bannerTok=0, GEO=null, base=0, hitMap={}, holdSeen=-1;
var DB=null, SZ=[], tags={}, tagT={}, say=null, sayT=0, thinking=-1, dots=0, dotsT=0, fpShow=false, dealing=false, overRound=false, ovShown=false, lastMsg=null, logShown=[], RO=null, dealPressed=false;
var skipDeal=false, calibrated=false, mism={n:0,log:[]}, rsz=0;
var ZERO={x:0,y:0,r:0,k:1}, UNDER=[{dx:0,dy:0,r:0},{dx:-.07,dy:.035,r:-6},{dx:.06,dy:.06,r:5}];   // the discard pile: the top card and two under it (all public)
function calm(){ return reduced()||!Element.prototype.animate; }
function wait(ms){ return sleep(reduced()?Math.round(Math.min(ms,500)*.5*speedFactor()):dl(ms)); }

function T2(p){ return "translate("+p.x.toFixed(1)+"px,"+p.y.toFixed(1)+"px) rotate("+(p.r||0)+"deg) scale("+(p.k==null?1:+p.k.toFixed(4))+")"; }
function place(el,p){ el._p=p; el.style.transform=T2(p); }
function setCw(el,cw){ el._cw=cw; el.style.setProperty("--cw",cw.toFixed(1)+"px"); }
function move(el,p,ms,o){
  o=o||{}; var from=el._p||p; place(el,p);
  if(o.front) el.style.zIndex=++zTop;
  if(calm()||!el.animate||!ms) return Promise.resolve();
  var kf=[{transform:T2(from)},{transform:T2(p)}];
  if(o.lift&&GEO){ var m={x:(from.x+p.x)/2,y:(from.y+p.y)/2-GEO.cwc*.22,r:p.r,k:Math.max(from.k==null?1:from.k,p.k==null?1:p.k)*1.1}; kf=[{transform:T2(from)},{transform:T2(m),offset:.5},{transform:T2(p)}]; }
  try{ return el.animate(kf,{duration:ms,delay:o.delay||0,easing:"cubic-bezier(.22,.7,.2,1)",fill:"backwards"}).finished.then(function(){},function(){}); }catch(e){ return Promise.resolve(); }
}
/* change the size of a card element without moving it on the screen (a flight between the middle and a layout changes the card's size) */
function retarget(el,cwTo){
  var cw0=el._cw||cwTo; if(Math.abs(cw0-cwTo)<.5) return;
  var p=el._p||ZERO, k0=p.k==null?1:p.k, cx=p.x+cw0/2, cy=p.y+cw0*.71;
  setCw(el,cwTo); place(el,{x:cx-cwTo/2,y:cy-cwTo*.71,r:p.r||0,k:k0*cw0/cwTo});
}
/* a wild card wears a gold ring, a ribbon with the word WILD and a star (all inside the face, so they turn with it) */
function tagWild(el,id){
  if(!el||!G||id==null||id<0) return;
  var f=el.querySelector(".gfc-face"), w=E.isWild(G.o,id);
  el.classList.toggle("is-wild",w);
  if(!f) return;
  [].forEach.call(f.querySelectorAll(".tr-wild,.tr-star"),function(x){ x.remove(); });
  if(w){ f.insertAdjacentHTML("beforeend",'<span class="tr-wild">WILD</span><i class="tr-star" aria-hidden="true"></i>'); f.setAttribute("aria-label",E.cardName(id)+", wild"); }
}
function flipUp(el,id,ms,delay){
  if(!el) return Promise.resolve();
  if(id!=null&&id>=0){ C.setFace(el,id); tagWild(el,id); }
  var was=el.classList.contains("is-up"); el.classList.add("is-up");
  if(was||calm()||!el.animate||!ms) return Promise.resolve();
  try{ return el.firstElementChild.animate([{transform:"rotateY(180deg)"},{transform:"rotateY(0deg)"}],{duration:ms,delay:delay||0,fill:"backwards",easing:"cubic-bezier(.3,.6,.25,1)"}).finished.then(function(){},function(){}); }catch(e){ return Promise.resolve(); }
}
/* a card of a layout carries its slot's label on the back (shown when the cards are too small for the label row under them) */
function newCard(id,up,pose,cw,slot){
  var el=C.tableCard(id,up,true); setCw(el,cw||(GEO?GEO.cwc:60)); el.style.zIndex=++zTop;
  if(slot!=null){ el._slot=slot; var bk=el.querySelector(".gfc-bk"); if(bk) bk.insertAdjacentHTML("beforeend",'<i class="tr-bl" aria-hidden="true">'+PB.slotLabel(slot)+"</i>"); }
  if(id!=null&&up) tagWild(el,id);
  $("trCards").appendChild(el); place(el,pose); return el;
}
function pos(s){ return (s-base+G.n)%G.n; }
function cwOf(s){ return GEO.seats[pos(s)].d.cwg; }
function backLbl(s){ return GEO&&GEO.seats[pos(s)].d.lbl===0; }
function pp(p){ return {x:p.x,y:p.y,r:0,k:1}; }
function cellPose(s,i){ var p=PB.cellPos(GEO,pos(s),i,SZ[s]); return {x:p.x,y:p.y,r:0,k:1}; }
function topPose(depth){ var u=UNDER[depth||0]||UNDER[2], p=GEO?GEO.pDisc:ZERO, c=GEO?GEO.cwc:0; return {x:p.x+u.dx*c,y:p.y+u.dy*c,r:u.r,k:1}; }
function tok(s){ return esc(initials(G.players[s].name)); }
function downOf(s){ var a=DB&&DB.g[s]||[], c=0, i; for(i=0;i<a.length;i++) if(a[i]<0) c++; return c; }
function sizesNow(){ return overRound&&RO?RO.nsz:SZ; }

function buildTable(live){
  $("trSeats").innerHTML=""; $("trCards").innerHTML=""; $("trHits").innerHTML=""; $("trSlots").innerHTML="";
  seatEls=[]; cellEls=[]; lblEls=[]; pile=[]; stockEl=null; stockUnder=[]; stockNEl=null; holdEl=null; hitMap={}; zTop=40; GEO=null; holdSeen=-1;
  var hs=humanSeats(); base=hs.length?hs[0]:0;
  G.players.forEach(function(p,s){
    var el=document.createElement("div"); el.className="tr-seat"; el.setAttribute("data-s",s); el.setAttribute("data-seat",String(s+1));
    el.innerHTML='<div class="tr-hd"><span class="bg-token" data-seat="'+(s+1)+'" aria-hidden="true"></span><span class="tr-name"></span><span class="tr-cpu"></span><b class="tr-tot">0</b></div><div class="tr-gd"></div><div class="tr-ft"><span class="tr-sub"></span></div>';
    $("trSeats").appendChild(el); seatEls.push(el);
  });
  var rail=$("trRail"); rail.innerHTML='<li class="tr-rt" id="trRt" aria-hidden="true"></li>'; railEls=[];
  G.players.forEach(function(p,s){
    var li=document.createElement("li"); li.setAttribute("data-s",s); li.setAttribute("data-seat",String(s+1));
    li.innerHTML='<span class="tr-rk"></span><span class="bg-token" data-seat="'+(s+1)+'" aria-hidden="true"></span><span class="tr-rnm"></span><span class="tr-rv"></span>';
    rail.appendChild(li); railEls.push(li);
  });
  $("trVer").textContent=versionOf(G.o.version).name;
  $("trMe").hidden=nHumans()===0;
  $("trOver").classList.remove("is-on"); ovShown=false; RO=null; overRound=false; dealPressed=false;
  SZ=G.grid.map(function(a){ return a.length; });
  DB=live?PB.publicOf(G):PB.emptyPub(G,G.stock.length+SZ.reduce(function(a,b){ return a+b; },0)+(G.o.start==="turn"?1:0));
  tags={}; say=null; thinking=-1;
  names();
  $("hintOk").textContent="Select"; $("hintBack").textContent="Menu";
}

/* ---------- the geometry (board.js): the person at the device at the bottom, the others round the sides and the top, the stock / hand / discard in the middle ---------- */
function layoutTable(){
  var t=$("trTable"), W=t.clientWidth, H=t.clientHeight;
  if(!G||!W||!H||!seatEls.length) return false;
  var rem=remPx(), n=G.n, mx=Math.max.apply(null,SZ);
  GEO=PB.layout(n,W,H,rem,{rows:Math.ceil(mx/PB.COLS),cols:Math.min(PB.COLS,mx),tv:onTV()});
  seatEls.forEach(function(el,s){
    var rc=GEO.seats[pos(s)], d=rc.d;
    el.style.left=rc.x+"px"; el.style.top=rc.y+"px"; el.style.width=rc.w+"px"; el.style.height=rc.h+"px";
    el.style.setProperty("--cwg",d.cwg+"px"); el.style.setProperty("--gap",d.gap+"px"); el.style.setProperty("--hd",d.hd+"px"); el.style.setProperty("--ft",d.ft+"px");
    el.classList.toggle("is-me",!!rc.me); el.classList.toggle("is-narrow",!!d.narrow); el.classList.toggle("is-tiny",!!d.tiny); el.classList.remove("is-cramped");
  });
  var cramped=seatEls.some(function(el){ var nm=el.querySelector(".tr-name"); return nm&&!el.classList.contains("is-me")&&nm.scrollWidth>nm.clientWidth+1; });
  if(cramped) seatEls.forEach(function(el){ if(!el.classList.contains("is-me")) el.classList.add("is-cramped"); });   // names that do not fit get the robot badge's room (the scores list shows it)
  $("trCards").style.setProperty("--cw",GEO.cwc+"px");
  var ls=$("trLblS"), lh=$("trLblH"), ld=$("trLblD"), bn=$("trBanner"), sl=$("trSlots"), cwc=GEO.cwc, chc=GEO.chc;
  ls.style.left=Math.round(GEO.pStock.x+cwc/2)+"px"; ls.style.top=Math.round(GEO.lblY)+"px";
  lh.style.left=Math.round(GEO.pHold.x+cwc/2)+"px"; lh.style.top=Math.round(GEO.lblY)+"px";
  ld.style.left=Math.round(GEO.pDisc.x+cwc/2)+"px"; ld.style.top=Math.round(GEO.lblY)+"px";
  t.classList.toggle("is-nolbl",cwc<rem*2.3||GEO.lblH<rem*.9);
  sl.innerHTML=[GEO.pStock,GEO.pHold,GEO.pDisc].map(function(p,i){ return '<span class="tr-slot'+(i===1?" is-hold":"")+'" data-k="'+(i===1?"hold":i?"disc":"stock")+'" style="left:'+Math.round(p.x)+"px;top:"+Math.round(p.y)+"px;width:"+cwc+"px;height:"+chc+'px"></span>'; }).join("");
  var bw=Math.round(Math.max(rem*9,Math.min(GEO.region.x1-GEO.region.x0-rem,rem*26)));
  bn.style.left=GEO.cx+"px"; bn.style.top=Math.round(GEO.banY)+"px"; bn.style.maxWidth=bw+"px"; bn.style.setProperty("--bw",bw+"px");
  buildLabels(); sizeRail();
  return true;
}
/* the slot labels (A, 2 ... 10) in a row under each card, when the cards are big enough; smaller cards carry theirs on the back */
function buildLabels(){
  var box=$("trSlots"); [].forEach.call(box.querySelectorAll(".tr-sl"),function(x){ x.remove(); }); lblEls=[];
  if(!GEO||!G) return;
  G.players.forEach(function(p,s){
    lblEls[s]=[]; var d=GEO.seats[pos(s)].d; if(!d.lbl) return;
    for(var i=0;i<SZ[s];i++){
      var cp=PB.cellPos(GEO,pos(s),i,SZ[s]), e=document.createElement("i"); e.className="tr-sl"; e.textContent=PB.slotLabel(i);
      e.style.left=Math.round(cp.x)+"px"; e.style.top=Math.round(cp.y+d.ch+1)+"px"; e.style.width=d.cwg+"px"; e.style.height=d.lbl+"px"; e.style.lineHeight=d.lbl+"px"; e.style.fontSize=Math.min(onTV()?16:15,d.lbl)+"px"; box.appendChild(e); lblEls[s][i]=e;
    }
  });
  syncLabels();
}
function syncLabels(){ if(!DB) return; lblEls.forEach(function(a,s){ (a||[]).forEach(function(e,i){ if(e) e.classList.toggle("is-up",!!(DB.g[s]&&DB.g[s][i]>=0)); }); }); }
/* the rail's rows share what the chips, the status line and the log leave of the side column (6 players still fit) */
function sizeRail(){
  var rail=$("trRail"); if(!rail||!rail.parentNode) return;
  if(getComputedStyle(rail).flexDirection!=="column"){ rail.style.removeProperty("--rh"); return; }
  var rem=remPx(), side=rail.parentNode, A=side.getBoundingClientRect(), others=0, k=0, n=G?G.n:2;
  [].forEach.call(side.children,function(ch){ k++; if(ch!==rail&&getComputedStyle(ch).display!=="none") others+=ch.getBoundingClientRect().height; });
  var room=(A.height-others-(k-1)*rem*.75-rem*1.1-n*rem*.2)/(n+1), v=Math.floor(clamp(room,rem*1.7,rem*2.8))+"px";
  if(rail.style.getPropertyValue("--rh")!==v) rail.style.setProperty("--rh",v);
}

/* ---------- the seat plates ---------- */
function names(){
  var B=BG();
  G.players.forEach(function(p,s){
    var el=seatEls[s], li=railEls[s], cpu=!p.human;
    if(el){ el.querySelectorAll(".bg-token").forEach(function(t){ t.innerHTML=tok(s); }); el.querySelector(".tr-name").textContent=p.name; el.querySelector(".tr-cpu").innerHTML=cpu&&B&&B.icon?B.icon("cpu"):""; }
    if(li){ li.querySelector(".bg-token").innerHTML=tok(s); li.querySelector(".tr-rnm").innerHTML=esc(p.name)+(cpu&&B&&B.icon?B.icon("cpu"):""); }
  });
}
/* who the table is waiting for: the next player between rounds, else the seat to move */
function needSeats(){
  if(!G||G.over||dealing||fpShow) return [];
  if(overRound||RO) return G.ph==="between"&&!busy?[G.nx]:[];
  return DB.cur>=0?[DB.cur]:[];
}
function sizeText(s){ var z=sizesNow()[s]; return plural(z,"card")+(G.wins[s]?" · "+G.wins[s]+" won":""); }
function subText(s){
  if(G.over&&!overRound) return "";
  if(fpShow) return "";
  if(tags[s]) return tags[s];
  if(say&&say.s===s) return "“"+say.text+"”";
  if(dealing) return s===G.first?"Plays first":sizeText(s);
  if(overRound&&RO) return RO.win.indexOf(s)>=0?"Wins the round":sizeText(s);
  if(DB.out===s) return "OUT!";
  var cur=DB.cur;
  if(DB.out>=0&&G.xl&&G.xl[s]>0) return cur===s&&G.xl[s]===1?"Last turn":plural(G.xl[s],"turn")+" left";
  if(cur===s){
    if(thinking===s) return "Thinking"+"...".slice(0,dots%4);
    if(DB.hold&&DB.hold.s===s){ var hc=DB.hold.card>=0?DB.hold.card:holdSeen; return hc>=0?"Holds the "+sn(hc):"Holds a card"; }
    return youish(s)?"Your turn":"Their turn";
  }
  return sizeText(s);
}
function renderSeats(){
  if(!G||!seatEls.length||!DB) return;
  var need=needSeats();
  G.players.forEach(function(p,s){
    var el=seatEls[s]; if(!el) return;
    var sub=subText(s), win=!!(overRound&&RO&&RO.win.indexOf(s)>=0), left=downOf(s), d=GEO?GEO.seats[pos(s)].d:null, short=!!(d&&(d.narrow||d.tiny));
    el.querySelector(".tr-sub").innerHTML=C.pipText(esc(sub));
    var tt=el.querySelector(".tr-tot"), v=short?String(left):left+" left"; if(tt.textContent!==v) tt.textContent=v;
    tt.setAttribute("aria-label",plural(left,"card")+" left to turn up");
    el.classList.toggle("is-turn",need.indexOf(s)>=0&&!win);
    el.classList.toggle("is-out",DB.out===s&&!overRound);
    el.classList.toggle("is-win",win);
    el.classList.toggle("is-first",dealing&&!fpShow&&s===G.first);
    el.setAttribute("aria-label",p.name+", "+plural(left,"card")+" left to turn up, "+plural(G.wins[s],"round")+" won"+(sub?", "+sub:""));
  });
  var oc=$("trOutChip"); if(oc) oc.textContent=DB.out>=0&&!overRound?"Out: "+nm(DB.out)+(G.xl&&E.sumXl(G)>0?" · "+plural(E.sumXl(G),"turn")+" left":""):"";
}
function tag(s,text,ms,my){ tags[s]=text; clearTimeout(tagT[s]); tagT[s]=setTimeout(function(){ if(tags[s]===text){ delete tags[s]; if(G&&(!my||my===gen)) renderSeats(); } },dl(ms||1800)); renderSeats(); }
function clearTags(){ tags={}; Object.keys(tagT).forEach(function(k){ clearTimeout(tagT[k]); }); tagT={}; }

/* ---------- the rail (smallest layout first) ---------- */
function railRows(){
  var z=sizesNow(), rows=G.players.map(function(p,s){ return {s:s,z:z[s],w:G.wins[s]}; });
  rows.sort(function(a,b){ return a.z-b.z||b.w-a.w||a.s-b.s; });
  rows.forEach(function(r,i){ r.place=(i>0&&rows[i-1].z===r.z&&rows[i-1].w===r.w)?rows[i-1].place:i+1; });
  return rows;
}
function renderRail(){
  if(!G||!railEls.length||!DB) return;
  var rows=railRows(), ul=$("trRail"), B=BG(), before=railEls.map(function(li){ return li.getBoundingClientRect(); }), moved=false, need=needSeats(), turnLi=null;
  rows.forEach(function(r,i){
    var li=railEls[r.s];
    li.querySelector(".tr-rk").textContent=String(r.place);
    li.querySelector(".tr-rv").textContent=plural(r.z,"card")+(r.w?" · "+r.w+" won":"");
    li.classList.toggle("is-turn",need.indexOf(r.s)>=0); if(need.indexOf(r.s)>=0&&!turnLi) turnLi=li;
    li.setAttribute("aria-label",r.place+": "+G.players[r.s].name+", "+plural(r.z,"card")+", "+plural(r.w,"round")+" won");
    if(ul.children[i+1]!==li){ ul.insertBefore(li,ul.children[i+1]||null); moved=true; }
  });
  if(moved&&B&&B.flip&&!calm()) railEls.forEach(function(li,s){ try{ B.flip(li,before[s],{ms:sp(320)}); }catch(e){} });
  if(turnLi&&ul.scrollWidth>ul.clientWidth+2&&getComputedStyle(ul).flexDirection==="row"){ var l=turnLi.offsetLeft-ul.offsetLeft; if(l<ul.scrollLeft||l+turnLi.offsetWidth>ul.scrollLeft+ul.clientWidth) ul.scrollLeft=Math.max(0,l-ul.clientWidth/2+turnLi.offsetWidth/2); }
}
function renderLog(){ var l=$("trLog"); if(l) l.innerHTML=logShown.slice(G&&G.n>=5?-2:-3).map(function(t){ return "<li>"+C.pipText(esc(t))+"</li>"; }).join(""); }
function chips(){
  var r=Math.max(1,G.round), pr=PB.roundsOf(G.o);
  $("trRoundChip").textContent="Round "+r+(pr?" of "+pr:""); var rt=$("trRt"); if(rt) rt.textContent="Round "+r+(pr?"/"+pr:"");
  var wn=E.wildName(G.o), jk=G.o.jokers==="on", wt=wn+(jk?(wn.indexOf(" and ")>=0?", Joker":" and Joker"):"")+" wild", wc=$("trWildChip"); wc.textContent=wt; wc.style.display=(!jk&&($("trVer").textContent||"").toLowerCase().indexOf(String(wn).toLowerCase().replace(/s$/,""))===0)?"none":"";   /* the Version chip already says "Kings wild" (unless Jokers are wild too) */
}
function holdLabel(){ var el=$("trLblH"); if(!el||!DB) return; var t=DB.hold?(youish(DB.hold.s)?"You hold":nm(DB.hold.s)+" holds"):(dealing?"":"In hand"); if(el.textContent!==t) el.textContent=t; fitHold(el); }
/* the label may not be wider than the space between the piles (the words are at the 15 px floor on the TV): a long name gives "Holds" */
function fitHold(el){ var mw=GEO&&GEO.pitch?GEO.pitch-8:0; if(!mw||!DB||!DB.hold) return; el.style.maxWidth=mw+"px"; if(el.scrollWidth>mw+1) el.textContent=youish(DB.hold.s)?"You hold":"Holds"; }
function paintStock(){
  if(!stockEl||!DB) return;
  var e0=DB.sn<=0;
  stockEl.style.opacity=e0?".28":"1"; stockUnder.forEach(function(u,i){ u.style.opacity=(e0||DB.sn<(i+2)*3)?"0":"1"; });
  if(stockNEl){ var t=String(Math.max(0,DB.sn)); if(stockNEl.textContent!==t) stockNEl.textContent=t; }
}
function buildStock(){
  stockUnder.forEach(function(u){ u.remove(); }); if(stockEl) stockEl.remove(); if(stockNEl) stockNEl.remove(); stockUnder=[]; stockEl=null; stockNEl=null;
  if(!GEO) return;
  var p=pp(GEO.pStock); [2,1].forEach(function(k){ var u=newCard(null,false,{x:p.x+GEO.cwc*.03*k,y:p.y+GEO.cwc*.032*k,r:0,k:1}); u.style.zIndex=5-k; stockUnder.push(u); });
  stockEl=newCard(null,false,p); stockEl.style.zIndex=9;
  stockNEl=document.createElement("b"); stockNEl.className="tr-stock-n"; stockNEl.style.left=Math.round(p.x+GEO.cwc/2)+"px"; stockNEl.style.top=Math.round(p.y+GEO.chc/2)+"px"; $("trCards").appendChild(stockNEl);
  paintStock();
}

/* ---------- the layouts, the discard pile and the card in hand (all drawn from the display state) ---------- */
function clearCells(){ cellEls.forEach(function(a){ (a||[]).forEach(function(el){ if(el) el.remove(); }); }); cellEls=[]; }
function buildCells(){
  clearCells(); if(!GEO||!DB) return;
  G.players.forEach(function(p,s){
    cellEls[s]=[];
    for(var i=0;i<SZ[s];i++){ var id=DB.g[s][i], el=newCard(id>=0?id:null,id>=0,cellPose(s,i),cwOf(s),i); if(backLbl(s)) el.setAttribute("data-lbl","back"); cellEls[s][i]=el; }
  });
}
function clearPile(){ pile.forEach(function(x){ x.el.remove(); }); pile=[]; }
function renderPile(){
  clearPile(); if(!GEO||!DB) return;
  var ids=DB.pile.slice(-3), m=ids.length, j;
  for(j=0;j<m;j++){ var el=newCard(ids[j],true,topPose(m-1-j)); el.style.zIndex=10+j; pile.push({el:el,id:ids[j]}); }
}
function renderHold(){
  if(holdEl){ holdEl.remove(); holdEl=null; }
  if(!GEO||!DB||!DB.hold) return;
  var id=DB.hold.card; if(id>=0) holdSeen=id;
  holdEl=newCard(id>=0?id:null,id>=0,pp(GEO.pHold)); holdEl.style.zIndex=25;
}
/* keep the pile's elements in step with the display state's pile (up to three cards: the ones under the top are public too) */
function fixPile(ms){
  var want=DB.pile.slice(-3);
  while(pile.length>want.length) pile.shift().el.remove();
  while(pile.length<want.length){ var idx=want.length-pile.length-1, el=newCard(want[idx],true,topPose(want.length-1-idx)); pile.unshift({el:el,id:want[idx]}); }
  pile.forEach(function(x,i){ x.el.style.zIndex=10+i; move(x.el,topPose(pile.length-1-i),ms||0); });
}
function repaintTable(){
  if(!G||!seatEls.length) return;
  measureBar();
  if(!busy&&!dealing&&!fpShow){ DB=PB.publicOf(G); SZ=DB.g.map(function(a){ return a.length; }); }
  if(!layoutTable()) return;
  buildStock();
  if(!fpShow&&!dealing){ buildCells(); renderPile(); renderHold(); }
  paintStock(); sync();
}

/* ---------- banners and effects (never a toast over the table) ---------- */
/* kind: "" (gold), "bad", "calm" (a plain notice). A newer banner replaces the one on screen. */
async function banner(title,sub,ms,kind){
  var b=$("trBanner"); if(!b) return; var tk=++bannerTok;
  if(b._a){ try{ b._a.cancel(); }catch(e){} b._a=null; }
  $("trBannerT").innerHTML=C.pipText(esc(title)); $("trBannerS").textContent=sub||"";
  b.className="tr-banner is-on"+(kind?" is-"+kind:""); { var bt=$("trBannerT"), over; bt.style.fontSize=""; over=bt.scrollWidth-bt.clientWidth; if(over>1) bt.style.fontSize=Math.max(11,Math.floor(parseFloat(getComputedStyle(bt).fontSize)*bt.clientWidth/(bt.clientWidth+2*over)*0.97))+"px"; }   /* the whole title: it was cut at both ends ("d 1: Megan plays") */
  if(!calm()&&b.animate){
    try{ var a=b.animate([{opacity:0,transform:"translate(-50%,-50%) scale(.6)"},{opacity:1,transform:"translate(-50%,-50%) scale(1.06)",offset:.16},{opacity:1,transform:"translate(-50%,-50%) scale(1)",offset:.26},{opacity:1,transform:"translate(-50%,-50%) scale(1)",offset:.84},{opacity:0,transform:"translate(-50%,-50%) scale(.96)"}],{duration:Math.max(60,ms),easing:"ease-out"}); b._a=a; await a.finished; }
    catch(e){ if(tk!==bannerTok) return; await sleep(Math.min(ms,1200)); }
  } else await sleep(Math.min(ms,1200));
  if(tk===bannerTok){ b.classList.remove("is-on"); b._a=null; }
}
function bannerNB(title,sub,ms,kind){ banner(title,sub,ms,kind); }
function flash(){ var fl=$("trFlash"); if(calm()||!fl.animate) return; try{ fl.animate([{opacity:0},{opacity:1,offset:.25},{opacity:0}],{duration:sp(700),easing:"ease-out"}); }catch(e){} }
function winnersText(){ return G.winners.length>1?G.winners.map(nm).join(" and ")+" win together":nm(G.winner)+(youish(G.winner)?" win":" wins")+" the game"; }
function statusLine(){
  if(!G) return "";
  if(fpShow) return "Deciding who plays first…";
  if(dealing) return "Round "+G.round+": "+nm(G.first)+" "+V(G.first,"plays","play")+" first";
  if(G.over) return winnersText()+"!";
  if(G.ph==="between"&&!busy) return (G.rd&&G.rd.win.length?PB.joinNames(G.rd.win.map(nm))+" "+(G.rd.win.length>1||youish(G.rd.win[0])?"win":"wins")+" the round":PB.roundLine(G.rd||{win:[]},nm,G.o).full)+" · "+nm(G.nx)+" "+V(G.nx,"plays","play")+" first next";
  if(T.fw) return cap1(T.fw);
  if(lastMsg&&lastMsg.t) return lastMsg.t+(lastMsg.s?" · "+lastMsg.s:"");
  var s=DB&&DB.cur>=0?DB.cur:E.turnOf(G);
  return s<0?"":(isHuman(s)?poss(s):nm(s)+" is thinking");
}
function setStatus(){ var st=statusLine(), el=$("trStat"), h=C.pipText(esc(st)); if(el.innerHTML!==h){ el.innerHTML=h; el.title=st.replace(/\s+/g," "); } sizeRail(); }
function sync(){
  if(!G||!GEO||!DB) return;
  renderSeats(); renderRail(); renderLog(); chips(); paintStock(); holdLabel(); syncLabels(); setStatus(); paintControls(); paintHits(); barTitle();
}
function startDots(s){ thinking=s; dots=0; clearInterval(dotsT); dotsT=setInterval(function(){ if(thinking<0||!G){ clearInterval(dotsT); return; } dots++; renderSeats(); },380); renderSeats(); }
function stopDots(){ thinking=-1; clearInterval(dotsT); dotsT=0; }

/* ================= showing the moves: every step of a move is replayed on the display state and checked against the engine ================= */
function verify(tagName,ev){
  var keep=!(G.ph==="between"||G.over), d=PB.pubDiff(DB,PB.publicOf(G),keep);
  if(!d.length) return true;
  mism.n++; mism.log.push({tag:tagName,diff:d.slice(0,6),ev:(ev||[]).map(function(e){ return e.k; }).join(">")}); if(mism.log.length>20) mism.log.shift();
  DB=PB.publicOf(G); SZ=DB.g.map(function(a){ return a.length; }); if(GEO) repaintTable();
  return false;
}
async function doStep(st){
  var s=st.s, old, hold, extra, k, ms;
  switch(st.k){
    case "draw":
      if(st.from==="stock"){
        PB.applyStep(DB,st); paintStock(); Sound.sfx("draw"); holdSeen=st.card;
        holdEl=newCard(null,false,pp(GEO.pStock),GEO.cwc); holdEl.style.zIndex=26;
        renderSeats(); holdLabel();
        await Promise.all([move(holdEl,pp(GEO.pHold),sp(380),{lift:true}),flipUp(holdEl,st.card,sp(380),sp(120))]);
      } else {
        var top=pile.pop(); PB.applyStep(DB,st); Sound.sfx("draw"); holdSeen=st.card;
        if(!top) top={el:newCard(st.card,true,pp(GEO.pDisc)),id:st.card};
        holdEl=top.el; holdEl.style.zIndex=26; renderSeats(); holdLabel(); fixPile(sp(260));
        await move(holdEl,pp(GEO.pHold),sp(380),{lift:true});
      }
      break;
    case "reshuffle":
      PB.applyStep(DB,st); Sound.sfx("deal"); fixPile(sp(300)); paintStock();
      bannerNB("The stock ran out","The discards were shuffled into a new stock",dl(1700),"calm");
      await wait(1100);
      break;
    case "place":
      old=cellEls[s][st.slot]; hold=holdEl; holdEl=null;
      if(!hold) hold=newCard(st.card,true,pp(GEO.pHold),GEO.cwc);
      PB.applyStep(DB,st); Sound.sfx("place"); holdSeen=st.revealed; PAD.places=(PAD.places||0)+1; if(E.isWild(G.o,st.card)) PAD.wilds=(PAD.wilds||0)+1;
      ms=sp(420);
      retarget(hold,cwOf(s)); retarget(old,GEO.cwc);
      cellEls[s][st.slot]=hold; hold.style.zIndex=++zTop; old.style.zIndex=++zTop; holdEl=old;
      tagWild(hold,st.card);
      var fl=[move(hold,cellPose(s,st.slot),ms,{lift:true}),move(old,pp(GEO.pHold),ms,{lift:true})];
      if(st.was==="down") fl.push(flipUp(old,st.revealed,ms));
      await Promise.all(fl);
      syncLabels(); renderSeats(); holdLabel(); setStatus();
      break;
    case "discard":
      hold=holdEl; holdEl=null; PB.applyStep(DB,st); Sound.sfx("place"); holdSeen=-1; PAD.discards=(PAD.discards||0)+1;
      if(!hold) hold=newCard(st.card,true,pp(GEO.pHold),GEO.cwc);
      hold.style.zIndex=++zTop; pile.push({el:hold,id:st.card}); extra=pile.length>3?pile.shift():null;
      ms=sp(400);
      var fl2=[move(hold,topPose(0),ms,{lift:true}),flipUp(hold,st.card,ms)];
      pile.forEach(function(x,ix){ if(x.el!==hold){ x.el.style.zIndex=10+ix; move(x.el,topPose(pile.length-1-ix),ms); } });
      await Promise.all(fl2);
      hold.style.zIndex=10+pile.length-1; if(extra) extra.el.remove();
      renderSeats(); holdLabel(); setStatus();
      break;
    case "out":
      PB.applyStep(DB,st); Sound.sfx("bell"); flash(); renderSeats(); renderRail(); setStatus(); PAD.outs=(PAD.outs||0)+1;
      bannerNB("OUT!",nm(s)+(youish(s)?" have":" has")+" every slot face up"+(G.o.lastTurn==="one"?": everyone else has one more turn":G.o.lastTurn==="three"?": everyone else has three more turns":""),dl(2300),"bad");
      await wait(G.o.lastTurn==="none"?1100:700);
      break;
    case "done":
      Sound.sfx("coin"); tag(s,"All face up",1800,gen); await wait(300);
      break;
    case "reveal":
      PB.applyStep(DB,st); k=0;
      st.cards.forEach(function(c){ if(cellEls[s]&&cellEls[s][c.i]) flipUp(cellEls[s][c.i],c.card,sp(320),k++*sp(55)); });
      Sound.sfx("card"); syncLabels(); await wait(Math.min(480,200+55*st.cards.length));
      if(st.correct) tag(s,"All in the right slots",1800,gen);
      break;
    case "roundover":
      PAD.rounds=(PAD.rounds||0)+1; overRound=true; RO=G.rd; tags={}; stopDots();
      Sound.sfx(st.win.length?"win":"coin"); renderSeats(); renderRail(); setStatus();
      await wait(G.over?900:700);
      break;
    case "over": break;
    case "turn":
      PB.applyStep(DB,st); renderSeats(); renderRail(); setStatus();
      break;
  }
}
/* the deal: the cards fly from the stock to every layout, one at a time from the first player (a tap or OK skips it), then the first card is turned up onto the discard pile when the options say so */
async function roundStart(ev,my){
  var stEv=ev.filter(function(e){ return e.k==="start"; })[0], n=G.n, k, i, flights=[], cnt=[];
  dealing=true; skipDeal=false; overRound=false; RO=null; ovShown=false; dealPressed=false; clearTags(); lastMsg=null; T.sel=-1; T.fw=null;
  $("trOver").classList.remove("is-on");
  clearCells(); clearPile(); if(holdEl){ holdEl.remove(); holdEl=null; } holdSeen=-1;
  SZ=G.sz.slice();
  var total=SZ.reduce(function(a,b){ return a+b; },0), sn0=G.stock.length+total+(stEv?1:0);
  DB=PB.emptyPub(G,sn0); layoutTable(); buildStock(); chips(); renderSeats(); renderRail(); setStatus(); paintControls(); paintHits(); Sound.sfx("deal"); PAD.deals=(PAD.deals||0)+1;
  var ln=PB.lineFor(ev,nm,G.o); if(ln) bannerNB(ln.t,ln.s,dl(2600),"calm");
  var seq=E.dealSeq(G);
  cellEls=[]; for(i=0;i<n;i++){ cellEls[i]=[]; cnt[i]=0; }
  for(k=0;k<seq.length;k++){
    var sd=seq[k], ix=cnt[sd]++, cel=newCard(null,false,pp(GEO.pStock),GEO.cwc,ix);
    cel.style.zIndex=12+k; retarget(cel,cwOf(sd)); if(backLbl(sd)) cel.setAttribute("data-lbl","back"); cellEls[sd][ix]=cel; DB.g[sd].push(-1); DB.sn--;
    flights.push(move(cel,cellPose(sd,ix),skipDeal?0:sp(430),{lift:false}));
    if(k%4===0){ paintStock(); renderSeats(); if(!skipDeal) Sound.sfx("card"); }
    if(!skipDeal&&!calm()) await sleep(Math.round(clamp(2200/seq.length,16,95)*speedFactor()));
    if(my!==gen) return;
  }
  paintStock();
  await Promise.all(flights);
  if(my!==gen) return;
  if(stEv){
    var se=newCard(null,false,pp(GEO.pStock),GEO.cwc); se.style.zIndex=30; DB.sn--; paintStock();
    pile.push({el:se,id:stEv.card}); DB.pile=[stEv.card]; Sound.sfx("place");
    await Promise.all([move(se,topPose(0),sp(420),{lift:true}),flipUp(se,stEv.card,sp(420))]);
    se.style.zIndex=10;
  }
  DB.cur=G.cur;
  verify("deal",ev);
  renderSeats(); renderRail(); syncLabels(); setStatus();
}

/* ================= the person's controls: tap the stock or the discard pile, or (for a wild card) a face-down slot, then the big button ================= */
function legalHas(m){ return E.legal(G,m.s).some(function(x){ return x.t===m.t&&x.slot===m.slot&&x.from===m.from; }); }
/* the person who can act now: the person whose turn it is, when it is a person's turn and the table is free */
function actor(){
  if(!G||G.over||setupShown()||dealing||fpShow||G.ph==="between") return -1;
  var s=E.turnOf(G); return (s>=0&&isHuman(s))?s:-1;
}
function cellLabel(s,i){
  var g=G.grid[s][i], w=cap1(PB.slotWords(i));
  return g.up?w+": the "+E.cardName(g.card)+(E.isWild(G.o,g.card)?" (wild)":""):w+": face down";
}
function rectOf(p,w,h){ return {x:Math.round(p.x),y:Math.round(p.y),w:Math.round(w),h:Math.round(h)}; }
/* a pile is a small card: its tap area grows around it (never less than 44 px each way) so a thumb finds it; the piles have empty table all round */
function fatRect(r){ var w=Math.max(r.w,44), h=Math.max(r.h,44); return {x:r.x-Math.round((w-r.w)/2),y:r.y-Math.round((h-r.h)/2),w:w,h:h}; }
function setHit(key,r,label,cls,pressed){
  var box=$("trHits"), b=hitMap[key];
  if(!b){ b=document.createElement("button"); b.type="button"; b.className="tr-hit"; b.setAttribute("data-k",key); box.appendChild(b); hitMap[key]=b; }
  b.style.left=r.x+"px"; b.style.top=r.y+"px"; b.style.width=r.w+"px"; b.style.height=r.h+"px";
  /* the tap area can be wider than the card (an invisible strip each side, drawn by ::before): a card on a small screen is narrower than a thumb */
  b.style.setProperty("--ex",(r.ex||0)+"px"); b.style.setProperty("--ey",(r.ey||0)+"px");
  var c="tr-hit "+cls+(key==="stock"||key==="disc"?" tr-hit--pile":"")+(b.classList.contains("is-focus")?" is-focus":"");
  if(b.className!==c) b.className=c;
  if(b.getAttribute("aria-label")!==label) b.setAttribute("aria-label",label);
  if(pressed!=null) b.setAttribute("aria-pressed",String(pressed)); else b.removeAttribute("aria-pressed");
  return b;
}
function paintHits(){
  var want={}, a=actor(), box=$("trHits"), i;
  if(a>=0&&GEO&&G&&!G.over&&!T.fw){
    if(G.ph==="draw"){
      var ps=pp(GEO.pStock), pd=pp(GEO.pDisc);
      if(legalHas({t:"draw",s:a,from:"stock"})) want.stock=[fatRect(rectOf(ps,GEO.cwc,GEO.chc)),"The stock: draw the top card","is-ok"];
      if(legalHas({t:"draw",s:a,from:"discard"})){ var top=E.topOf(G); want.disc=[fatRect(rectOf(pd,GEO.cwc,GEO.chc)),"The discard pile: take the "+E.cardName(top),"is-ok"]; }
    } else if(G.ph==="place"){
      var sl=E.placeSlots(G,a,G.held);
      if(sl.length>1){
        var rs=sl.map(function(i){ var pc=cellPose(a,i), cw2=cwOf(a); return {i:i,r:rectOf(pc,cw2,Math.round(cw2*1.42))}; });
        rs.forEach(function(o){
          var r=o.r, need=Math.max(0,44-r.w)/2, needY=Math.max(0,44-r.h)/2, lo=need, hi=need;
          /* never into the tap area of the slot beside it: the two share the gap between them */
          rs.forEach(function(q){ if(q===o||Math.abs(q.r.y-r.y)>r.h/2) return; if(q.r.x<r.x) lo=Math.min(lo,Math.max(0,(r.x-(q.r.x+q.r.w))/2)); else hi=Math.min(hi,Math.max(0,(q.r.x-(r.x+r.w))/2)); });
          r.ex=Math.min(lo,hi); r.ey=needY;
        });
        rs.forEach(function(o){ var i=o.i; want["c"+i]=[o.r,cellLabel(a,i)+(T.sel===i?" (selected)":" (tap to pick)"),"is-ok"+(T.sel===i?" is-sel":""),T.sel===i]; });
      }
    }
  }
  var lost=null;
  Object.keys(hitMap).forEach(function(k){ if(!want[k]){ var b=hitMap[k]; if(b===document.activeElement){ T.hadFocus=true; lost=b.getBoundingClientRect(); } b.remove(); delete hitMap[k]; } });
  Object.keys(want).forEach(function(k){ var w=want[k]; setHit(k,w[0],w[1],w[2],w[3]); });
  /* TV: the card that had the focus is gone: the focus goes to the nearest control that is left at once, not into nothing while the move plays */
  if(lost&&onTV()){
    var bx=lost.left+lost.width/2, by=lost.top+lost.height/2, near=null, nd=1e9;
    Object.keys(hitMap).forEach(function(k){ var r=hitMap[k].getBoundingClientRect(), d=Math.hypot(r.left+r.width/2-bx,r.top+r.height/2-by); if(d<nd){ nd=d; near=hitMap[k]; } });
    if(near) focusTV(near);
  }
  box.classList.toggle("is-on",Object.keys(want).length>0);
}
/* the words of the box above the big button (what is happening / what to do) and the button */
function paintControls(){
  var me=$("trMe"); if(!G||!me||me.hidden||!DB) return;
  var a=actor(), evT="", evS="", goL="Wait", goC="", goOn=false, cls="", pileOn=false, pileL="", pileC="", cnOn=false, row2=false, hOk="Select", w;
  if(G.over){ evT="Game over"; evS=winnersText(); goL="See the result"; goOn=!busy; hOk="Result"; }
  else if(dealing||fpShow){ evT=fpShow?"Who plays first?":"Round "+G.round+": "+nm(G.first)+" "+V(G.first,"plays","play")+" first"; evS=fpShow?"The highest card plays first":PB.sizesLine(G.sz,nm); goL="Wait"; goC="The cards are being dealt"; }
  else if(G.ph==="between"){
    var rl=G.rd?PB.roundLine(G.rd,nm,G.o):{t:"",s:""};
    evT="Round "+(G.rd?G.rd.round:G.round)+" is over"; evS=rl.t+" "+rl.s;
    goL="Deal round "+(G.round+1); goC=nm(G.nx)+" "+V(G.nx,"plays","play")+" first"; goOn=!busy; hOk="Deal";
  }
  else if(a>=0){
    var who=nHumans()>1?nm(a)+": ":"", held=G.held, disc=G.from==="discard", top=E.topOf(G);
    if(G.ph==="draw"){
      var cs=legalHas({t:"draw",s:a,from:"stock"}), cd=legalHas({t:"draw",s:a,from:"discard"});
      evT=nHumans()>1?poss(a):"Your turn";
      evS=cs?"Draw the top card of the stock"+(cd?", or take the "+sn(top)+" from the discard pile":"")+".":"The stock is empty: take the "+sn(top)+" from the discard pile.";
      goL=cs?"Draw from the stock":"Take the "+sn(top); goC=cs?(cd?"or tap the discard pile":""):"from the discard pile"; goOn=!busy&&(cs||cd); hOk="Draw";
      row2=true; pileOn=cs&&cd; pileL="Take the "+sn(top)+" from the pile"; pileC=PB.pileWords(G,a);
    } else {
      var you=youish(a), nmz=you?"You":nm(a);
      evT=nmz+" "+(G.chain>0?(you?"turned up":"turned up"):(disc?"took":"drew"))+" the "+sn(held);
      var fm=E.forced(G,a), fwd=T.fw||(fm?PB.forcedWords(G,fm):null);
      if(fwd){ evS=cap1(fwd)+"."; goL="Playing..."; goC=""; goOn=false; }
      else if(T.sel>=0){ w=PB.placeWords(G,a,T.sel); evT=who+w.label+"?"; evS=w.cap; cls="is-pick"; goL=w.label; goC=w.cap; goOn=!busy; hOk="Put"; }
      else { evS=cap1(PB.cardWord(held))+" is wild: tap a face-down card to choose its slot."; goL="Pick a slot"; goC="Tap one of your face-down cards"; hOk="Pick"; }
      row2=true; cnOn=T.sel>=0;
    }
  }
  else {
    var cs2=E.turnOf(G); evT=cs2>=0?(thinking===cs2?nm(cs2)+" is thinking":nm(cs2)+"’s turn"):""; evS=lastMsg?lastMsg.t:""; goL="Wait"; goC="Computers are playing"; if(youish(cs2)) evT="Your turn";
    if(busy&&lastMsg){ evT=lastMsg.t; evS=lastMsg.s||""; }
  }
  var evEl=$("trEv"); evEl.className="tr-ev"+(cls?" "+cls:"")+(G.over?" is-win":"");
  var h1=C.pipText(esc(evT)), h2=C.pipText(esc(evS)); if($("trEvT").innerHTML!==h1) $("trEvT").innerHTML=h1; if($("trEvS").innerHTML!==h2) $("trEvS").innerHTML=h2;
  var go=$("trGo"), gh='<span class="tr-gl">'+C.pipText(esc(goL))+"</span>"+(goC?"<small>"+C.pipText(esc(goC))+"</small>":"");
  if(go._h!==gh){ go._h=gh; go.innerHTML=gh; } go.disabled=!goOn; go.classList.toggle("bg-btn--primary",true);
  var row=$("trRow2"), pl=$("trPile"), cn=$("trCancel");
  row.classList.toggle("is-idle",!row2);
  var ph='<span>'+C.pipText(esc(pileL||"Take from the pile"))+"</span>"+(pileC?"<small>"+esc(pileC)+"</small>":""); if(pl._h!==ph){ pl._h=ph; pl.innerHTML=ph; }
  pl.hidden=!(row2&&pileOn); cn.hidden=!(row2&&G.ph==="place"); cn.disabled=!cnOn; cn.textContent="Cancel";
  row.style.setProperty("--k",String([pl,cn].filter(function(x){ return !x.hidden; }).length||1));
  var tight=innerWidth<=420&&innerHeight<=700; me.classList.toggle("is-tight",tight); $("game").classList.toggle("tr-tight",tight);
  $("hintOk").textContent=hOk; $("hintBack").textContent=T.sel>=0?"Deselect":"Menu";
}
/* a person's move: played at once when the table is free, queued (and played the moment it is free) while an animation runs */
function submit(m){
  if(!G||G.over||setupShown()||fpShow||dealing) return false;
  T.sel=-1;
  if(!legalHas(m)){ sync(); return false; }
  if(busy){ intent=m; sync(); return true; }
  act(m); return true;
}
function selectCell(i){
  var a=actor(); if(a<0||G.ph!=="place") return;
  T.sel=T.sel===i?-1:i; Sound.sfx("click"); paintControls(); paintHits();
  var b=hitMap["c"+i]; if(b&&onTV()) focusTV(b);
}
function confirmSel(){ var a=actor(); if(a<0||G.ph!=="place"||T.sel<0) return; submit({t:"place",s:a,slot:T.sel}); }
function hitClick(k,detail){
  if(!G||G.over||setupShown()||fpShow||dealing) return;
  var a=actor(); if(a<0) return;
  if(k==="stock"||k==="disc"){ submit({t:"draw",s:a,from:k==="stock"?"stock":"discard"}); return; }
  var i=+k.slice(1); if(!(i>=0)) return;
  if(G.ph==="place"){
    if(T.sel===i){ if(detail===0||onTV()){ confirmSel(); } else { T.sel=-1; Sound.sfx("click"); paintControls(); paintHits(); } }
    else selectCell(i);
  }
}
$("trHits").addEventListener("pointerdown",function(e){ T.lastPT=e.pointerType||"mouse"; },true);
$("trHits").addEventListener("click",function(e){ var b=e.target.closest?e.target.closest(".tr-hit"):null; if(!b) return; hitClick(b.getAttribute("data-k"),e.detail); });
$("trGo").addEventListener("click",function(){
  if(!G||$("trGo").disabled) return;
  if(G.over||G.ph==="between"){ pressDeal(); return; }
  var a=actor(); if(a<0) return;
  if(G.ph==="draw") submit({t:"draw",s:a,from:legalHas({t:"draw",s:a,from:"stock"})?"stock":"discard"});
  else if(G.ph==="place"&&T.sel>=0) confirmSel();
});
$("trPile").addEventListener("click",function(){ var a=actor(); if(a>=0&&G.ph==="draw") submit({t:"draw",s:a,from:"discard"}); });
$("trCancel").addEventListener("click",function(){ var i=T.sel; T.sel=-1; paintControls(); paintHits(); Sound.sfx("click"); if(i>=0&&hitMap["c"+i]) focusTV(hitMap["c"+i]); });
function mainControl(){
  var a=actor();
  if(a>=0){
    if(G.ph==="draw") return hitMap.stock||hitMap.disc||$("menuBtn");
    if(G.ph==="place"){ if(T.sel>=0&&hitMap["c"+T.sel]) return hitMap["c"+T.sel]; var f=null, k; for(k in hitMap) if(/^c/.test(k)){ f=hitMap[k]; break; } return f||$("menuBtn"); }
  }
  if(G&&(G.ph==="between"||G.over)&&!busy){ if(ovShown&&!$("trDeal").hidden) return $("trDeal"); if(!$("trGo").disabled) return $("trGo"); }
  return $("menuBtn");
}
/* TV: the focus follows the turn (the stock, the first slot to pick, the Deal button) unless the person is somewhere else */
function tvRefocus(){
  if(!onTV()||!G||setupShown()||modalOpen()) return;
  var a=E.turnOf(G), key=gen+"|"+G.round+"|"+G.turns+"|"+a+"|"+G.ph+"|"+G.discard.length+"|"+G.chain;
  var fresh=T.fkey!==key; T.fkey=key;
  var af=document.activeElement, live=!!(af&&af!==document.body&&af.isConnected&&af.getAttribute("aria-disabled")!=="true"&&!af.disabled&&af.getClientRects().length);
  if(live&&!(fresh&&(af.id==="menuBtn"||af.id==="homeBtn"||$("trMe").contains(af)||(af.classList&&af.classList.contains("tr-hit"))))) return;
  focusTV(mainControl());
}

/* ================= the round-over panel ================= */
function closeOver(){ var el=$("trOver"); if(el) el.classList.remove("is-on"); ovShown=false; dealPressed=false; }
function showRoundOver(instant){
  var rd=G.rd; if(!rd) return;
  var el=$("trOver"), final=G.over, rows="", st=E.standings(G), rl=PB.roundLine(rd,nm,G.o);
  st.forEach(function(r){
    var sd=r.s, isW=rd.win.indexOf(sd)>=0, down=rd.grids[sd].filter(function(c){ return !c.up; }).length, note=isW?(rd.out===sd?"went out":"finished"):(rd.out===sd?"went out":"");
    rows+='<li class="tr-or'+(isW?" is-win":"")+'" data-seat="'+(sd+1)+'" data-s="'+sd+'" aria-label="'+esc(nm(sd)+": "+plural(down,"card")+" still face down, next layout "+plural(rd.nsz[sd],"card"))+'"><span class="tr-ok">'+r.place+'</span><span class="tr-on"><span class="bg-token" data-seat="'+(sd+1)+'" aria-hidden="true">'+tok(sd)+"</span><span>"+esc(nm(sd))+(note?"<small>"+note+"</small>":"")+'</span></span><span class="tr-ov">'+down+"<small>face down</small></span>"+'<span class="tr-ov'+(isW?" is-low":"")+'">'+rd.nsz[sd]+"<small>next</small></span></li>";
  });
  $("trOverL").innerHTML=rows;
  $("trOverT").textContent="Round "+rd.round+" is over";
  $("trOverS").textContent=rl.full;
  var btn=$("trDeal"), msg;
  if(final){ msg=winnersText(); btn.hidden=false; btn.textContent="See the result"; }
  else { msg="Next: "+nm(G.nx)+" "+V(G.nx,"plays","play")+" first"; btn.hidden=false; btn.textContent="Deal round "+(G.round+1); }
  $("trOverM").textContent=msg;
  el.classList.add("is-on"); ovShown=true; dealPressed=false;
  renderRail(); renderSeats(); setStatus(); paintControls();
  Sound.sfx(final?"win":"coin");
  if(!instant){ try{ btn.focus({preventScroll:true}); }catch(e){} focusTV(btn); }
}
function pressDeal(){
  if(!G||busy||setupShown()||dealPressed) return false;
  if(G.over){ dealPressed=true; closeOver(); if(!setupShown()) openWin(); else menuResult(); return true; }
  if(G.ph!=="between") return false;
  dealPressed=true; closeOver(); act({t:"deal",s:G.nx});
  return true;
}
$("trDeal").addEventListener("click",function(){ pressDeal(); });
$("trLook").addEventListener("click",function(){ closeOver(); paintControls(); focusTV(mainControl()); });

/* ================= the computers' turns and the drive ================= */
function clearCpu(){ cpuTok++; cpuKey=""; stopDots(); }
function pickCpu(s){
  var m=null;
  try{ if(BR&&BR.decide) m=BR.decide(G,s); }catch(e){ m=null; }
  if(!m||!m.t||!legalHas(m)) m=E.defaultMove(G,s,{plain:true})||E.legal(G,s)[0];
  return m;
}
async function whilePaused(my,tk){ while(alive(my)&&tk===cpuTok&&setupShown()) await sleep(200); }
async function cpuTurn(my,s){
  var key=gen+":"+G.round+":"+G.turns+":"+s+":"+G.ph+":"+G.from+":"+G.discard.length+":"+G.stock.length+":"+G.chain;
  if(cpuKey===key) return; cpuKey=key; var tk=++cpuTok;
  var f=speedFactor(), tf=1, drawing=G.ph==="draw"; try{ if(BR&&BR.think) tf=BR.think(G,s)||1; }catch(e){ tf=1; }
  startDots(s); sync();
  await sleep(Math.round(200*f));
  if(tk!==cpuTok||!alive(my)) return;
  await whilePaused(my,tk); if(tk!==cpuTok||!alive(my)) return;
  var t0=now(), m=pickCpu(s), dt=now()-t0;
  PAD.think.n++; PAD.think.max=Math.max(PAD.think.max,dt); PAD.think.ms.push(Math.round(dt)); if(PAD.think.ms.length>400) PAD.think.ms.shift();
  await sleep(Math.round((drawing?520:380)*tf*f)-dt-Math.round(200*f));
  await whilePaused(my,tk);
  if(tk!==cpuTok||!alive(my)) return;
  stopDots(); cpuKey="";
  act(m);
}
/* a forced step of a person (one slot, the last face-down slot for a wild card, a card that fits nowhere): said in words, then played after a short pause */
async function autoPlay(my,s,m){
  var key="fp:"+gen+":"+G.round+":"+G.turns+":"+G.chain+":"+s+":"+G.held;
  if(cpuKey===key) return; cpuKey=key; var tk=++cpuTok;
  T.fw=PB.forcedWords(G,m); sync(); PAD.forced=(PAD.forced||0)+1;
  await sleep(dl(700));
  if(tk!==cpuTok||!alive(my)) return;
  await whilePaused(my,tk);
  if(tk!==cpuTok||!alive(my)) return;
  cpuKey=""; T.fw=null;
  act(m);
}
function drive(){
  clearTimeout(timer);
  if(!G||busy||dealing||fpShow){ if(G) paintControls(); return; }
  var my=gen;
  if(G.over){ finishGame(); return; }
  if(setupShown()){ timer=setTimeout(function(){ if(my===gen) drive(); },300); barTitle(); return; }
  var s;
  if(G.ph==="between"){
    paintControls(); paintHits();
    if(nHumans()===0) timer=setTimeout(function(){ if(my===gen&&!busy&&!setupShown()&&G&&G.ph==="between") act({t:"deal",s:G.nx}); },dl(3200));
    else tvRefocus();
    return;
  }
  s=E.turnOf(G); if(s<0) return;
  if(isHuman(s)){
    if(intent&&intent.s===s&&legalHas(intent)){ var m=intent; intent=null; act(m); return; }
    intent=null;
    var f=G.ph==="place"?E.forced(G,s):null;
    if(f){ autoPlay(my,s,f); return; }
    sync(); tvRefocus();
    return;   // the person plays (the controls say so)
  }
  intent=null; cpuTurn(my,s);
}
async function act(m){
  if(!G||busy||G.over) return false;
  var my=gen, human=isHuman(m.s), i;
  busy=true; clearTimeout(timer); clearCpu(); intent=null;
  var r=E.apply(G,m);
  if(!r.ok){
    busy=false;
    if(!human){ var d=E.defaultMove(G,m.s,{plain:true}); if(d&&JSON.stringify(d)!==JSON.stringify(m)) return act(d); }
    drive(); return false;
  }
  var ev=r.ev, ln=PB.lineFor(ev,nm,G.o), line=null;
  try{ if(BR&&BR.react) line=BR.react(G,ev); }catch(x){ line=null; }
  T.sel=-1; T.fw=null; say=null; clearTimeout(sayT); clearTags();
  save();
  paintControls(); paintHits();
  try{
    if(m.t==="deal") await roundStart(ev,my);
    else {
      var steps=PB.stepsFor(DB,ev);
      for(i=0;i<steps.length;i++){ if(my!==gen) return true; await doStep(steps[i]); }
      verify("move",ev);
    }
  }catch(err){ try{ console.error(err); }catch(x){} }
  if(my!==gen) return true;
  dealing=false;
  if(ln&&m.t!=="deal") lastMsg=ln;
  if(ln){ logShown.push(ln.t+(ln.s?" · "+ln.s:"")); if(logShown.length>6) logShown.shift(); }
  busy=false;
  if(line&&line.text){ say=line; sayT=setTimeout(function(){ if(say===line){ say=null; if(G&&GEO) renderSeats(); } },dl(3800)); }
  if(G.ph==="between"||(G.over&&G.rd&&overRound)) showRoundOver(false);
  sync(); if(ui.needSync) relayoutSoon(false); drive();
  return true;
}

/* ================= the first turn: who plays first (the first-player show), then the cards ================= */
function fpOpen(){ var B=BG(); return !!(B&&B.firstPlayer&&B.firstPlayer.isOpen&&B.firstPlayer.isOpen()); }
document.addEventListener("bgui:firstplayer",function(e){ if(e.detail&&e.detail.open===false) ui.fpClosedAt=Date.now(); });
document.addEventListener("click",function(e){   // the OK / tap that closes the show must not also press the control that gets the focus under it
  if(!ui.fpClosedAt||Date.now()-ui.fpClosedAt>450) return;
  var t=e.target&&e.target.closest?e.target.closest("#menuBtn, #homeBtn, #trGo, #trPile, #trCancel, #trDeal, .tr-hit"):null;
  if(t){ e.preventDefault(); e.stopPropagation(); }
},true);
function firstShow(f){
  var B=BG();
  return B.firstPlayer({mode:"card",eyebrow:"Who plays first?",title:f.title,
    players:G.players.map(function(p,s){ return {name:p.name,seat:s+1,token:initials(p.name)}; }),
    rounds:f.rounds,winner:f.winner,
    face:function(v){ return C.faceHTML(v); },back:C.backHTML(),
    label:function(v){ return E.cardName(v); },
    result:function(){ return f.result; }
  });
}
/* the first round of a game: the table is laid out, who plays first is shown (a draw of cards), then the deal */
async function intro(my){
  await sleep(30);
  if(!alive(my)) return;
  dealing=true; fpShow=false; skipDeal=false; measureBar(); SZ=G.sz.slice(); DB=PB.emptyPub(G,G.stock.length+SZ.reduce(function(a,b){ return a+b; },0)+(G.o.start==="turn"?1:0));
  layoutTable(); clearPile(); clearCells(); buildStock(); sync(); calibrate();
  var B=BG(), f=E.firstPlayer(G);
  if(f.mode==="card"&&B&&B.firstPlayer&&luxe()){ fpShow=true; renderSeats(); setStatus(); paintControls(); try{ await firstShow(f); }catch(e){} fpShow=false; if(!alive(my)) return; }
  await roundStart(PB.inferStart(G),my);
  if(!alive(my)) return;
  dealing=false; var l0=PB.lineFor(PB.inferStart(G),nm,G.o); logShown=l0?[l0.t+(l0.s?" · "+l0.s:"")]:[];
  sync(); if(ui.needSync) relayoutSoon(false); clockOn(); save(); drive();
}
/* the device: scale the Brain's budgets once so Expert / Hard never freeze a slow phone */
function calibrate(){
  if(calibrated||!G) return 1; if(!BR||!BR.decide||!BR.setScale) return 1;
  if(!G.players.some(function(p){ return !p.human&&(p.skill==="hard"||p.skill==="expert"); })) return 1;
  calibrated=true;
  try{
    var G0=E.newGame(E.normalize(E.versionOpts("classic",{}),3),[{name:"a",skill:"expert"},{name:"b",skill:"expert"},{name:"c",skill:"expert"}],11), mv;
    mv=E.defaultMove(G0,null,{plain:true}); if(mv&&G0.ph==="draw") E.apply(G0,mv);
    var t0=now(); BR.decide(G0,E.turnOf(G0)); var ms=now()-t0;
    PAD.benchMs=Math.round(ms*10)/10;
    var sc=ms<=400?1:clamp(400/ms,.15,1);   // an Expert decision takes 150 to 300 ms on the 4-core laptop; 400 ms is the line
    BR.setScale(sc); PAD.scale=sc; return sc;
  }catch(e){ return 1; }
}

/* ================= the end: Victory with real numbers and the places ================= */
/* ================= the record book (records.js): ONE row when a game ends; never on Quit / New game / Menu ================= */
/* gid = ui.rid: a new id when a game starts or a saved game is loaded (a finished game is never loaded, and the finish guard runs once per game), so one game never records twice */
function recId(){ return GAME+"-"+Date.now()+"-"+Math.random().toString(36).slice(2,6); }
function recordGame(){
  try{
    if(!window.Records||!G||!G.over||!ui.rid) return;
    var rows=E.standings(G), hum=0;
    var pl=function(n,w){ return n+" "+w+(n===1?"":"s"); };
    G.players.forEach(function(p){ if(p.human) hum++; });
    var win=function(r){ return r.win; };
    Records.add({game:GAME, ver:G.o.version, vname:versionOf(G.o.version).name+(cfg.over&&Object.keys(cfg.over).length?" \u00b7 custom rules":""), mode:hum>1?"hot":"solo", gid:ui.rid, mins:Math.round(playMs()/60000),
      players:rows.map(function(r,i){ var p=G.players[r.s], k=p.human?null:(p.skill||G.skill||"normal");
        return {name:r.name, cpu:!p.human, skill:k==="medium"?"normal":k, place:win(r)?1:i+1, text:pl(r.size,"card")+" \u00b7 "+pl(r.wins,"round")+" won"}; })});
  }catch(e){}
}
function finishGame(){
  if(ui.finished===gen) return; ui.finished=gen; recordGame();
  try{ if(BR&&BR.finish) BR.finish(G); }catch(e){}
  Saves.del(GAME,"auto"); clockOff(); clearCpu();
  var hw=G.winner>=0&&isHuman(G.winner);
  Sound.sfx(hw||!nHumans()?"win":"lose");
  sync();
  if(!nHumans()){ var my=gen; setTimeout(function(){ if(my!==gen) return; if(setupShown()){ menuResult(); return; } closeOver(); openWin(); },dl(4500)); }
}
function whyText(){
  var w=G.winner, who=G.winners.length>1?G.winners.map(nm).join(" and "):nm(w), you=youish(w)&&G.winners.length===1, rl=plural(G.hist.length,"round"), cs=plural(G.sz[w],"card");
  if(G.why==="full") return who+(G.winners.length>1?" win a round on one card together":(you?" win":" wins")+" a round on one card")+", after "+rl+".";
  if(G.o.length==="six") return who+(G.winners.length>1?" reach":(you?" reach":" reaches"))+" six cards first, after "+rl+".";
  if(G.why==="cap") return "The game was stopped after "+rl+": "+who+(G.winners.length>1?" have":(you?" have":" has"))+" the smallest layout, "+cs+".";
  return "After "+rl+", "+who+(G.winners.length>1?" have":(you?" have":" has"))+" the smallest layout: "+cs+".";
}
function openWin(){
  var B=BG(); if(!B||!B.win||!G||!G.over||!luxe()) return;
  ui.winShown=gen; ui.result=false; clockOff();
  var w=G.winner, ms=playMs(), min=Math.round(ms/60000), single=nHumans()===1, rows=E.standings(G), wilds=0, longest=0;
  G.players.forEach(function(p){ wilds+=p.st.wilds|0; longest=Math.max(longest,p.st.longest|0); });
  $("winEyebrow").textContent="Game over · "+(min<1?"under a minute":min===1?"1 minute":min+" minutes");
  $("winTitle").textContent=G.winners.length>1?"A tie at the top":(isHuman(w)&&single)?"Victory":nm(w)+(youish(w)?" win":" wins");
  $("winSub").textContent=whyText();
  var many=rows.length>5;
  $("winList").innerHTML=rows.map(function(r){
    var won=[]; G.hist.forEach(function(h,hi){ if(h.indexOf(r.s)>=0) won.push(hi+1); });
    return '<li class="'+(r.place===1?"is-lead":"")+'"><span class="tr-fk">'+r.place+'</span><span class="bg-token" data-seat="'+(r.s+1)+'" aria-hidden="true">'+esc(initials(r.name))+'</span><span class="tr-fn">'+esc(r.name)+'</span><span class="tr-fc">'+plural(r.size,"card")+" left</span>"+
      '<span class="tr-fh" aria-label="Rounds won">'+(won.length?"won "+(won.length===1?"round ":"rounds ")+won.join(", "):"no rounds won")+"</span></li>";
  }).join("");
  $("winFacts").innerHTML=PB.factsFor(G).map(function(t){ return "<li>"+esc(t)+"</li>"; }).join("");
  $("winStats").innerHTML='<li class="bg-stat"><b>'+G.hist.length+"</b><span>"+(G.hist.length===1?"round":"rounds")+'</span></li><li class="bg-stat"><b>'+Math.min.apply(null,G.sz)+"</b><span>fewest cards</span></li>"+
    '<li class="bg-stat"><b>'+wilds+"</b><span>"+(wilds===1?"wild card":"wild cards")+' played</span></li><li class="bg-stat"><b>'+fmtTime(ms)+"</b><span>time</span></li>";
  $("winBox").classList.toggle("tr-many",many);
  B.win.open($("winBox"),{focus:"#winAgain"}); fitWin(); setTimeout(fitWin,120);
  if(B.celebrate&&(isHuman(w)||!nHumans())) B.celebrate();
  barTitle();
}
/* the Victory card is never taller than the screen: if the list of places would have to scroll, the extras go one by one (stat tiles, facts, a smaller medal, no medal) */
function fitWin(){
  var box=$("winBox"), list=$("winList"), card=box&&box.querySelector(".bg-win__card"), i, st=["tr-t1","tr-t2","tr-t3","tr-t4","tr-t5","tr-t6"];
  if(!box||!list||!card) return;
  st.forEach(function(c){ box.classList.remove(c); });
  function over(){ return list.scrollHeight>list.clientHeight+1||card.scrollHeight>card.clientHeight+1; }
  for(i=0;i<st.length&&over();i++) box.classList.add(st[i]);
}
function closeWin(){ var B=BG(); if(B&&B.win&&B.win.isOpen&&B.win.isOpen()) B.win.close($("winBox")); }
$("winAgain").addEventListener("click",function(){   // Play again: the first turn passes to the left (no draw), the same setup
  closeWin(); Sound.skip();
  var prev=G?{first:G.first}:null;
  startGame(prev); showSetup(false); armBack(); intro(gen);
});
$("winMenu").addEventListener("click",function(){ closeWin(); $("menuBtn").click(); });

/* ================= keys, the remote's Back, the clock ================= */
function modalOpen(){
  var B=BG(); if(fpOpen()) return true;
  if(B&&B.win&&B.win.isOpen&&B.win.isOpen()) return true;
  if(B&&B.sheet&&B.sheet.top&&B.sheet.top()) return true;
  if(window.Sound&&Sound.panelOpen&&Sound.panelOpen()) return true;
  return false;
}
// the deal takes OK / Enter / Space / Back (one press skips it)
window.addEventListener("keydown",function(e){
  if(!dealing||setupShown()||fpOpen()||modalOpen()) return;
  var k=e.key;
  if(k==="Enter"||k===" "||k==="Escape"||k==="GoBack"||k==="BrowserBack"||e.keyCode===13||e.keyCode===32||e.keyCode===27||e.keyCode===4||e.keyCode===23){ e.preventDefault(); e.stopPropagation(); skipDeal=true; }
},true);
/* a window with a keyboard: the arrow keys move between the cards that can be tapped; Enter on the picked card plays it (clicks with no pointer: detail 0); Escape puts the pick down */
window.addEventListener("keydown",function(e){
  if(!G||setupShown()||dealing||modalOpen()||e.ctrlKey||e.metaKey||e.altKey||onTV()) return;
  var t=document.activeElement, isHit=!!(t&&t.classList&&t.classList.contains("tr-hit"));
  if(e.key==="Escape"&&T.sel>=0){ var i=T.sel; T.sel=-1; paintControls(); paintHits(); if(hitMap["c"+i]) hitMap["c"+i].focus(); return; }
  if(isHit&&(e.key==="ArrowRight"||e.key==="ArrowLeft"||e.key==="ArrowUp"||e.key==="ArrowDown")){
    var list=[].slice.call($("trHits").querySelectorAll(".tr-hit")), r0=t.getBoundingClientRect(), best=null, bd=1e9, dx=e.key==="ArrowRight"?1:e.key==="ArrowLeft"?-1:0, dy=e.key==="ArrowDown"?1:e.key==="ArrowUp"?-1:0;
    list.forEach(function(b){
      if(b===t) return; var r=b.getBoundingClientRect(), ox=(r.left+r.width/2)-(r0.left+r0.width/2), oy=(r.top+r.height/2)-(r0.top+r0.height/2);
      var along=dx?ox*dx:oy*dy, across=dx?Math.abs(oy):Math.abs(ox);
      if(along<=2) return; var d=along+across*2; if(d<bd){ bd=d; best=b; }
    });
    if(best){ e.preventDefault(); best.focus(); }
  }
},true);
/* TV: Up from the buttons under the table goes back to the card that is picked (not to whatever card is above the button) */
window.addEventListener("keydown",function(e){
  if(!onTV()||e.key!=="ArrowUp"||!G||setupShown()||T.sel<0||modalOpen()) return;
  var f=document.activeElement, id=f&&f.id, back=hitMap["c"+T.sel];
  if(back&&(id==="trGo"||id==="trPile"||id==="trCancel")){ e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); focusTV(back); }
},true);
document.addEventListener("keydown",function(e){
  var B=BG(); if(!B||!B.win||!B.win.isOpen||!B.win.isOpen()) return;
  if(e.key==="Escape"||e.key==="GoBack"||e.key==="BrowserBack"||e.keyCode===27||e.keyCode===4){ e.preventDefault(); closeWin(); }
});
$("trTable").addEventListener("click",function(){ if(dealing) skipDeal=true; });
function backStep(){
  if(dealing&&!setupShown()&&!fpOpen()){ skipDeal=true; return "deal"; }
  if(!setupShown()){
    if(ovShown&&G&&!G.over){ $("trLook").click(); return "look"; }
    if(T.sel>=0){ var i=T.sel; T.sel=-1; paintControls(); paintHits(); focusTV(hitMap["c"+i]); return "deselect"; }
    $("menuBtn").click(); return "menu";
  }
  if(G&&$("resumeBtn").style.display!=="none"){ $("resumeBtn").click(); return "resume"; }
  return false;
}
var tk=0;
setInterval(function(){
  if(!G||G.over||setupShown()||dealing) return;
  tk++;
  if(tk%5===0&&!busy) save();
},1000);
document.addEventListener("visibilitychange",function(){ if(document.hidden) clockOff(); else clockOn(); });
/* the table is laid out for the size it has: when that size changes (a resize, the controls changing height, the bar wrapping) it is laid out again once the table is quiet */
function relayout(force){
  if(!G||setupShown()) return;
  if(busy||dealing||fpShow){ ui.needSync=true; return; }
  var t=$("trTable"); ui.needSync=false;
  if(!force&&GEO&&Math.abs(GEO.W-t.clientWidth)<1.5&&Math.abs(GEO.H-t.clientHeight)<1.5&&Math.abs(GEO.rem-remPx())<.2) return;
  repaintTable();
}
function relayoutSoon(force){ clearTimeout(rsz); rsz=setTimeout(function(){ relayout(force); },force?120:60); }
window.addEventListener("resize",function(){ relayoutSoon(true); var B=BG(); if(B&&B.win&&B.win.isOpen&&B.win.isOpen()) fitWin(); });
if(window.ResizeObserver){ var ro=new ResizeObserver(function(){ relayoutSoon(false); }); ro.observe($("trTable")); }

document.addEventListener("DOMContentLoaded",function(){
  register();
  mountNames(); drawSeats();
  var B=BG();
  if(B&&B.stage) B.stage(GAME,{frames:"#trTable"}); else Skins.apply(GAME);
  if(B&&B.back) B.back.on(backStep);
  else window.__tvBack=function(){
    if(window.Sound&&Sound.panelOpen&&Sound.panelOpen()){ Sound.closePanel(); return "panel"; }
    var r=backStep(); if(r) return r;
    location.href=$("homeBtn").getAttribute("href"); return "hub";
  };
  measureBar();
  if(!B||!B.effects) return;
  document.documentElement.classList.add("tr-luxe");
  if(B.icon) document.querySelectorAll("[data-icon]").forEach(function(el){ if(!el.querySelector("svg")) el.insertAdjacentHTML("afterbegin",B.icon(el.getAttribute("data-icon"))); });
  var hub=hubHref(); ["homeBtn","backHub","winHome"].forEach(function(id){ var a=$(id); if(a) a.setAttribute("href",hub); });
  saveBar.refresh(); deviceCopy();
  if(ui.cont&&!G) focusTV($("resumeBtn"));   // TV: a saved game waits on Continue
  document.addEventListener("bgui:tv",function(){ deviceCopy(); syncStart(); if(G&&!setupShown()&&!busy&&!dealing){ repaintTable(); } });
});

C.injectCSS();
Sound.mountButton(); Sound.music(GAME);
deviceCopy(); drawSetup(); saveBar.refresh(); showSetup(true); contOffer();
if("serviceWorker" in navigator){ navigator.serviceWorker.register("sw.js").catch(function(){}); }
/* tests only: the page's own state and a way to set up positions (the engine's _rig keeps its invariants) */
window.__trash={get G(){ return G; },cfg:cfg,act:act,drive:drive,startGame:startGame,intro:intro,submit:submit,
  sync:function(){ if(!busy&&!dealing) sync(); },
  rig:function(r){
    if(busy||dealing||fpShow||!G||G.over||G.ph==="between") return false;
    try{ E._rig(G,r); }catch(e){ PAD.rigError=String(e&&e.message||e); return false; }
    clearTimeout(timer); clearCpu(); intent=null; T.sel=-1; holdSeen=-1; lastMsg=null; DB=PB.publicOf(G); SZ=DB.g.map(function(a){ return a.length; }); repaintTable();
    drive(); return true;
  },
  pub:function(){ return {DB:DB,real:PB.publicOf(G)}; },mismatches:function(){ return mism.n; },mismatchLog:function(){ return mism.log; },
  think:PAD.think,pad:PAD,
  geo:function(){ return GEO?{W:GEO.W,H:GEO.H,rem:GEO.rem,n:GEO.n,tpl:GEO.tpl,bad:GEO.bad,flow:GEO.flow,cwm:GEO.cwm,cwo:GEO.cwo,cwc:GEO.cwc,seats:GEO.seats.map(function(r){ return {x:r.x,y:r.y,w:r.w,h:r.h,me:!!r.me,cw:r.d.cwg}; })}:null; },
  state:function(){ return {busy:busy,dealing:dealing,fpShow:fpShow,intent:intent,gen:gen,ms:playMs(),winShown:ui.winShown,finished:ui.finished,sel:T.sel,actor:G?actor():-1,overRound:overRound,ovShown:ovShown,ph:G?G.ph:"",over:G?G.over:false,round:G?G.round:0,cur:G?G.cur:-1,thinking:thinking,base:base,hits:Object.keys(hitMap)}; },
  pressDeal:pressDeal,skipDeal:function(){ skipDeal=true; }};
})();
