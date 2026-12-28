/* GOLF - the page controller: setup, the felt table, the person's grid and controls, the computers' turns, the hole-over scores, saves, TV and Victory.
   The rules live in engine.js (pure: no DOM, no clock), the computers in brain.js, the card art in cards.js (+ ../crazy8s/cards.js) and the table's words and geometry in board.js;
   this file drives and shows them.
   - The TABLE is public: every grid is drawn card by card (face-down cards are backs, the engine's hidden cards never reach the page's display state), the stock and the discard pile
     in the middle, the card in hand between them. A card drawn from the stock is turned face up in the middle for everybody (it is public the moment it is swapped in or
     discarded, and the shared screen has no secrets: hot-seat players just take turns, there is no "pass the device" screen).
   - The person at the device (the first person among the seats) has the big grid at the bottom; the other seats are smaller plates round the sides and the top (board.js layout).
     Every card that can be tapped has a transparent button over it (#gfHits), so touch, mouse, keyboard and the TV's D-pad all use the same controls.
   - act(m): apply the move to the engine, save, then play the engine's events one by one (the table shows the steps, board.js stepsFor), check the shown table equals the
     engine's public state (verify), redraw, drive(). A tap during an animation is queued and played when the table is free.
   - The computers think on the main thread: calibrate() scales Expert's budget on a slow device. */
(function(){
"use strict";
var GF=window.Golf, E=GF.Engine, C=GF.Cards, BR=GF.Brain, PB=GF.Board;
/* the engine logs a Joker as "Jo" ("swaps the Jo for ...", "(Jo)"); everything the page shows says Joker. Only after "the" or in brackets, so a player called Jo keeps the name */
C=(function(c){ var o={}, k; for(k in c) o[k]=c[k]; o.pipText=function(h){ return c.pipText(String(h).replace(/\bthe Jo\b/g,"the Joker").replace(/\(Jo\)/g,"(Joker)")); }; return o; })(C);
var $=function(id){ return document.getElementById(id); };
var GAME="golf";
function turbo(){ var t=+window.__golfTurbo; return t>0?t:1; }                 // tests only: scales every animation and pause
function speedFactor(){ return (({slow:1.75,fast:0.5})[window.bgGameSpeed]||1)*turbo(); }
function sp(ms){ return Math.max(turbo()<1?16:120,Math.round(ms*speedFactor())); }   // an animation: never under 120 ms (a test turbo may go under)
function dl(ms){ return Math.round(ms*speedFactor()); }                       // a pause
function sleep(ms){ return new Promise(function(r){ setTimeout(r,Math.max(0,ms)); }); }
function normSpeed(v){ return v==="slow"||v==="fast"?v:"medium"; }
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function BG(){ return window.BGUI||null; }
function luxe(){ var B=BG(); return !!(B&&B.sheet&&B.effects&&document.documentElement.classList.contains("gf-luxe")); }
function onTV(){ return document.documentElement.hasAttribute("data-tv"); }
function icon(n){ var B=BG(); return B&&B.icon?B.icon(n):""; }
function reduced(){ var B=BG(); return document.documentElement.getAttribute("data-motion")==="reduce"||document.documentElement.getAttribute("data-effects")==="reduced"||!!(B&&B.reducedMotion&&B.reducedMotion())||!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches); }
function remPx(){ return parseFloat(getComputedStyle(document.documentElement).fontSize)||16; }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function plural(n,w){ return n+" "+w+(n===1?"":"s"); }
function now(){ return (window.performance&&performance.now)?performance.now():Date.now(); }
function initials(name){ var t=String(name||"").trim(); return t?t.charAt(0).toUpperCase():"?"; }
var num=PB.num, cellWords=PB.cellWords, sn=function(id){ return E.isJoker(id)?"Joker":E.shortName(id); };

/* ================= registration: the new-game hooks ================= */
var GLYPHS={
  golfflag:'<path d="M10 2.4v9.4"/><path d="M10 2.4l7.2 2.7-7.2 2.7"/><ellipse cx="10" cy="12" rx="3.4" ry="1"/><rect x="3.5" y="14.4" width="17" height="7.4" rx="1.4"/><path d="M9.17 14.4v7.4M14.83 14.4v7.4M3.5 18.1h17"/>'
};
var registered=false;
function register(){
  var B=BG(); if(!B||registered) return; registered=true;
  if(B.icon&&B.icon.add){ Object.keys(GLYPHS).forEach(function(k){ B.icon.add(k,GLYPHS[k]); }); if(B.icon.seal&&B.icon.seal.set) B.icon.seal.set(GAME,"golfflag"); }
  if(B.stage&&B.stage.register) B.stage.register(GAME,{motifs:["golfflag","cardfan","cards"]});
}
/* the music: this game's own style is in music.js (one copy for this page and the Party TV) */

/* ================= state ================= */
var ROLES=["you","friend","cpu"], SKILLS=["easy","medium","hard","expert"], SKILLNAME={easy:"Easy",medium:"Medium",hard:"Hard",expert:"Expert"};
var cfg={version:"six",over:{},n:2,roles:["you","cpu","cpu","cpu","cpu","cpu","cpu","cpu"],skills:["medium","medium","medium","medium","medium","medium","medium","medium"],dealer:"draw",speed:"medium"};
var G=null, gen=0, timer=null, busy=false, intent=null, cpuTok=0, cpuKey="";
var ui={rulesOpen:false,result:false,winShown:-1,finished:-1,cont:false,fpClosedAt:0,needSync:false,say:null};
var stats={ms:0}, clock0=0;
var T={sel:-1,armed:"",lastPT:"mouse",note:null,fkey:""};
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
function holes(){ return G?G.o.holes:9; }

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
var VDESC={six:"Six cards each in two rows of three, two turned up to start. A pair of equal cards in a column scores 0. Lowest total after the holes wins.",
  nine:"Nine cards each in three rows of three, three turned up to start, two decks. A column of three equal cards scores 0. Lowest total after the holes wins."};
function drawVersions(){
  var vs=$("versions");
  if(!vs.querySelector(".bg-version")){
    vs.innerHTML=E.VERSIONS.map(function(v){ return '<button type="button" class="bg-version" role="radio" data-value="'+v.id+'" data-v="'+v.id+'" aria-checked="false"><span class="bg-version__title">'+esc(v.name)+'</span><span class="bg-version__meta">'+esc(v.id==="six"?"2 rows of 3":"3 rows of 3 · two decks")+'</span></button>'; }).join("");
    vs.querySelectorAll(".bg-version").forEach(function(d){ d.addEventListener("click",function(){ if(cfg.version!==d.dataset.v){ cfg.version=d.dataset.v; var t=cfg.over.holes; cfg.over={}; if(t!=null) cfg.over.holes=t; } drawSetup(); }); });
  }
  vs.querySelectorAll(".bg-version[data-v]").forEach(function(d){ var on=cfg.version===d.dataset.v; d.classList.toggle("on",on); d.setAttribute("aria-checked",String(on)); });
  var v=versionOf(cfg.version);
  $("versionDesc").innerHTML="<b>"+esc(v.name)+".</b> "+esc(VDESC[v.id]||"");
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
  var mx=E.MAXP||8, mn=E.MINP||2, n=cfg.n, hs=humanSeatsCfg(), nh=hs.length, tv=onTV();
  stepper($("seatSeg"),"players at the table",function(){ return cfg.n; },function(v){ cfg.n=clamp(v,mn,mx); },mn,mx);
  if(nameUI) nameUI.count(Math.max(1,nh));
  $("namesSec").hidden=nh===0;
  var labels=seatLabels(), list=$("seatList");
  keepFocus(list,"data-fk",function(){
    list.innerHTML=labels.map(function(lab,i){
      var r=cfg.roles[i], cpu=r==="cpu";
      return '<li class="gf-srow" data-i="'+i+'"><span class="bg-token" data-seat="'+(i+1)+'" aria-hidden="true">'+esc(initials(lab))+'</span><span class="gf-slab">Seat '+(i+1)+"<small>"+esc(cpu?"Computer · "+SKILLNAME[cfg.skills[i]]:lab+(r==="friend"?" · a friend on this "+(tv?"TV":"device"):""))+"</small></span>"+
        '<div class="bg-seg bg-seg--text" role="group" aria-label="Seat '+(i+1)+' is">'+ROLES.map(function(x){ var on=r===x; return '<button type="button" data-r="'+x+'" data-fk="r'+i+x+'" class="'+(on?"on":"")+'" aria-pressed="'+on+'">'+(x==="you"?"You":x==="friend"?"Friend":"Computer")+"</button>"; }).join("")+"</div>"+
        '<label class="gf-skill"'+(cpu?"":" hidden")+"><span>Skill</span><select class=\"bg-select\" data-fk=\"s"+i+'" data-s="'+i+'" aria-label="Seat '+(i+1)+' computer skill">'+SKILLS.map(function(k){ return '<option value="'+k+'"'+(cfg.skills[i]===k?" selected":"")+">"+SKILLNAME[k]+"</option>"; }).join("")+"</select></label></li>";
    }).join("");
    list.querySelectorAll(".gf-srow").forEach(function(li){
      var i=+li.dataset.i;
      li.querySelectorAll("button[data-r]").forEach(function(b){ b.addEventListener("click",function(){ cfg.roles[i]=b.dataset.r; drawSetup(); }); });
      var sel=li.querySelector("select"); if(sel) sel.addEventListener("change",function(){ cfg.skills[i]=sel.value; drawSetup(); });
    });
  });
  $("seatTokens").innerHTML=labels.map(function(x,i){ return '<span class="bg-token" data-seat="'+(i+1)+'" aria-hidden="true">'+esc(initials(x))+"</span>"; }).join("");
  var o=curOpts(), dm=E.dimsOf(o);
  $("seatHead").textContent=n+" at the table"+(nh===0?" · watch mode":nh>1?" · "+nh+" share this "+(tv?"TV":"device"):"");
  $("seatNote").textContent=dm.cells+" cards each · "+plural(E.deckCount(o,n),"deck")+(nh>1?" · everyone sees the same screen, so just take turns":"");
  $("seatDesc").textContent="2 to 8 players. Each seat is you, a friend on this "+(tv?"TV":"device")+", or a computer. 0 people = watch the computers play.";
  drawDealSel();
  syncStart();
}
function drawMatch(){
  var o=curOpts(), seg=$("holesSeg"), row=E.HOUSE.filter(function(h){ return h[0]==="holes"; })[0], ch=row?row[3].slice().sort(function(a,b){ return a[0]-b[0]; }):[];
  seg.innerHTML=ch.map(function(c){ var v=c[0], on=String(o.holes)===String(v); return '<button type="button" data-t="'+esc(v)+'" class="'+(on?"on":"")+'" aria-pressed="'+on+'" aria-label="'+esc(v===1?"One hole":v+" holes")+'">'+esc(String(v))+"</button>"; }).join("");
  seg.querySelectorAll("button").forEach(function(b){ b.addEventListener("click",function(){ var m=ch.filter(function(c){ return String(c[0])===b.dataset.t; })[0]; cfg.over.holes=m?m[0]:9; drawSetup(); }); });
  $("holesDesc").textContent=o.holes===1?"A single hole: the lowest score wins.":o.holes+" holes, the lowest total wins ("+(o.holes===9?"nine is the standard game":o.holes===18?"eighteen is a long game":"a shorter game")+").";
}
function drawDealSel(){
  var sel=$("dealSel"), labels=seatLabels(), cur=cfg.dealer, i, h='<option value="draw">Draw a card (the lowest card deals)</option>';
  if(cur!=="draw"&&(+cur<0||+cur>=cfg.n)){ cur="draw"; cfg.dealer="draw"; }
  for(i=0;i<cfg.n;i++) h+='<option value="'+i+'">Seat '+(i+1)+': '+esc(labels[i])+' deals first</option>';
  sel.innerHTML=h; sel.value=String(cur);
  if(!sel._w){ sel._w=1; sel.addEventListener("change",function(){ cfg.dealer=sel.value; syncStart(); }); }
}
/* the rows on show: the engine's houseRows without the rows normalize() would undo, and without "Holes" (it is under Match) */
function noopRow(h,o,n){
  if(h[2]!=="bool") return false;
  var key=h[0], a=JSON.parse(JSON.stringify(o)), b=JSON.parse(JSON.stringify(o));
  a[key]=true; b[key]=false; E.normalize(a,n); E.normalize(b,n);
  return a[key]===b[key];
}
function houseList(o,n){ return E.houseRows(o.version,n,o).filter(function(h){ return h[0]!=="holes"&&!noopRow(h,o,n); }); }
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
  var o=curOpts(), n=cfg.n, dm=E.dimsOf(o), pk=E.peekCount(o), nine=o.version==="nine", L=[];
  L.push("<b>Deal:</b> "+dm.cells+" cards each in "+dm.rows+" rows of "+dm.cols+(pk>0?", "+pk+" of them turned up. Look at them: they are yours to plan with.":", all face down."));
  L.push("<b>Your turn:</b> draw the top card of the <b>stock</b> or the top of the <b>discard pile</b>, then <b>swap</b> it for any card in your grid. The old card goes face up on the discard pile.");
  L.push(o.discard==="plain"?"A card from the stock may be <b>discarded</b> instead. A card taken from the discard pile must be swapped in.":o.discard==="flip"?"A stock card may be discarded if you turn one of your face-down cards up. A card from the discard pile must be swapped in.":"A stock card may be discarded, and then you may turn a face-down card up. A card from the discard pile must be swapped in.");
  L.push("<b>Scores:</b> Ace 1, Two −2 (a Two is good), 3 to 10 their number, Jack and Queen 10, King 0. "+(nine?"A column of three equal cards counts 0.":o.pairs==="anywhere"?"Two equal cards anywhere in your grid count 0.":o.pairs==="none"?"Pairs do not cancel.":"Two equal cards in a column count 0.")+" Lowest score wins.");
  L.push(o.lastTurn==="one"?"<b>The hole ends</b> when somebody has every card face up: everyone else plays one more turn, then all cards are turned over and scored.":"<b>The hole ends</b> the moment somebody has every card face up, and all cards are turned over and scored.");
  L.push("<b>The game</b> is "+(o.holes===1?"one hole":o.holes+" holes")+": add up your hole scores, the lowest total wins.");
  $("howList").innerHTML=L.map(function(t){ return "<li>"+t+"</li>"; }).join("");
}
function skillNote(){ $("skillNote").textContent=BR&&BR.NOTE?BR.NOTE:"Easy plays quickly and makes mistakes; Expert imagines hundreds of deals before it moves."; }
function drawSetup(){ fixRoles(); drawVersions(); drawSeats(); drawMatch(); drawHouse(); drawHow(); skillNote(); syncStart(); }
$("rulesToggle").addEventListener("click",function(){ ui.rulesOpen=!ui.rulesOpen; syncRules(); });
function setSpeedSeg(){ cfg.speed=normSpeed(cfg.speed); window.bgGameSpeed=cfg.speed; $("speedSeg").querySelectorAll("button").forEach(function(x){ var on=x.dataset.s===cfg.speed; x.classList.toggle("on",on); x.setAttribute("aria-pressed",String(on)); }); }
$("speedSeg").querySelectorAll("button").forEach(function(b){ b.addEventListener("click",function(){ cfg.speed=b.dataset.s; setSpeedSeg(); save(); }); });
setSpeedSeg();
function deviceCopy(){
  var tv=onTV();
  $("namesNote").textContent="Your name is kept on this "+(tv?"TV":"device")+" for every game. Friends sharing this "+(tv?"TV":"device")+" get their own names; the computers get theirs.";
  drawSeats();
}
function subParts(parts){ return parts.map(function(s,i){ return '<span class="gf-nw">'+esc(s)+(i<parts.length-1?" ·":"")+"</span>"; }).join(" "); }
function whoText(){
  var nh=humanSeatsCfg().length, nc=cfg.n-nh;
  return (nh===0?"computers only":nh===1?"1 person":nh+" people")+(nh>0&&nc>0?" + "+(nc===1?"1 computer":nc+" computers"):"");
}
function syncStart(){
  var rb=$("resumeBtn"), sb=$("startBtn"), resumable=rb.style.display!=="none", o=curOpts();
  $("startLabel").textContent=resumable?"New game":"Start "+versionOf(cfg.version).name;
  var parts=[whoText(),o.holes===1?"1 hole":o.holes+" holes"];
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
  if(G&&!G.over) s="Hole "+G.hole+" of "+G.o.holes+" · "+G.n+" players";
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
  b.classList.toggle("gf-in-setup",on); b.classList.toggle("bg-app--scene",on); b.classList.toggle("bg-app--felt",!on);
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
  var t=paused()?"Paused":setupShown()?(liveGame()?"Game in progress":(ui.result?"Game over":"New game")):(!G?"New game":G.over?"Game over":dealing?"The deal":"Hole "+G.hole+" of "+G.o.holes);
  if(e.textContent!==t) e.textContent=t;
}
/* the game screen is a fixed-height grid under the top bar: tell the CSS how tall the bar is */
function measureBar(){ var bar=document.querySelector(".bg-topbar"); if(!bar) return; var h=Math.ceil(bar.getBoundingClientRect().height); if(h>0) document.documentElement.style.setProperty("--gf-bar",h+"px"); }

/* ================= saving ================= */
function pack(){ if(!G) return null; return {G:JSON.parse(JSON.stringify(G)),cfg:JSON.parse(JSON.stringify(cfg)),stats:{ms:Math.round(playMs())}}; }
function save(){ if(!G) return; if(G.over){ Saves.del(GAME,"auto"); return; } var pk=pack(); if(pk) Saves.auto(GAME,pk); }
function loadSaved(d){
  if(!d||!d.G||d.G.id!=="golf"||d.G.v!==E.VER) throw new Error("not a Golf save");
  var bad=E.check(d.G); if(bad.length) throw new Error("save fails its check: "+bad[0]);
  gen++; clearTimeout(timer); clearCpu(); busy=false; intent=null;
  G=d.G; var c=d.cfg||{}; applyCfg(c);
  stats={ms:Math.max(0,+((d.stats||{}).ms)||0)}; clock0=0;
  ui.winShown=-1; ui.result=false; ui.finished=-1; ui.rid=G.over?"":recId(); T.sel=-1; fpShow=false; dealing=false;
  closeWin();
  startUI(true); resumeScore(); showSetup(false); drawSetup(); clockOn(); armBack(); repaintTable(); if(scored&&G.rd) showHoleOver(true); calibrate(); drive();
}
function applyCfg(s){
  s=s||{}; cfg.version=versionOf(s.version).id; cfg.over=(s.over&&typeof s.over==="object")?s.over:{}; cfg.n=clamp((s.n|0)||2,E.MINP||2,E.MAXP||8);
  cfg.roles=Array.isArray(s.roles)?s.roles.slice(0,8):["you","cpu","cpu","cpu","cpu","cpu","cpu","cpu"]; while(cfg.roles.length<8) cfg.roles.push("cpu");
  cfg.skills=Array.isArray(s.skills)?s.skills.slice(0,8):[]; while(cfg.skills.length<8) cfg.skills.push("medium");
  cfg.dealer=(s.dealer!=null&&s.dealer!=="draw"&&+s.dealer>=0&&+s.dealer<cfg.n)?String(s.dealer):"draw"; cfg.speed=normSpeed(s.speed);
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
  var d=a&&a.data; if(!d||!d.G||d.G.over||d.G.id!=="golf") return false;
  ui.cont=true; $("resumeBtn").style.display="block"; $("resumeLabel").textContent="Continue";
  $("resumeSub").textContent="Hole "+(+d.G.hole||1)+" of "+((d.G.o&&d.G.o.holes)||9)+" · "+d.G.n+" players"+(Saves.when&&a.ts?" · "+Saves.when(a.ts):"");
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
  if(!prev&&cfg.dealer!=="draw"&&+cfg.dealer>=0&&+cfg.dealer<n) prev={dealer:(+cfg.dealer-1+n)%n};
  G=E.newGame(curOpts(),players,null,prev||null);
  stats={ms:0}; clock0=0; ui.winShown=-1; ui.result=false; ui.finished=-1; ui.rid=recId(); ui.say=null; T.sel=-1; T.armed="";
  fpShow=false; dealing=true; scored=false; ovShown=false; lastMsg=null; logShown=[];
  startUI(false); save();
}
function startUI(live){
  Sound.music(GAME);
  C.injectCSS();
  buildTable(!!live);
}
/* a saved game that stands between holes (or at its end): the table shows the scored hole */
function resumeScore(){
  var rd=G&&G.rd; if(!rd||!(G.ph==="between"||G.over)) return;
  scored=true; HOLEOVER={hole:rd.hole,why:rd.why,out:rd.out,scores:rd.scores.slice(),raw:rd.raw.slice(),tot:rd.tot.slice(),winners:rd.winners.slice()}; DT=G.tot.slice();
}


/* ================= the table: seats, geometry, cards ================= */
var seatEls=[], railEls=[], cellEls=[], pile=[], stockEl=null, stockUnder=[], stockNEl=null, holdEl=null, zTop=40, bannerTok=0, GEO=null, base=0, badges={}, hitMap={}, holdSeen=-1;
var DB=null, DT=[], tags={}, tagT={}, say=null, sayT=0, thinking=-1, dots=0, dotsT=0, fpShow=false, dealing=false, scored=false, ovShown=false, lastMsg=null, logShown=[], HOLEOVER=null, dealPressed=false;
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
/* change the size of a card element without moving it on the screen (a flight between the middle and a grid changes the card's size) */
function retarget(el,cwTo){
  var cw0=el._cw||cwTo; if(Math.abs(cw0-cwTo)<.5) return;
  var p=el._p||ZERO, k0=p.k==null?1:p.k, cx=p.x+cw0/2, cy=p.y+cw0*.71;
  setCw(el,cwTo); place(el,{x:cx-cwTo/2,y:cy-cwTo*.71,r:p.r||0,k:k0*cw0/cwTo});
}
function flipUp(el,id,ms,delay){
  if(!el) return Promise.resolve();
  if(id!=null&&id>=0) C.setFace(el,id);
  var was=el.classList.contains("is-up"); el.classList.add("is-up");
  if(was||calm()||!el.animate||!ms) return Promise.resolve();
  try{ return el.firstElementChild.animate([{transform:"rotateY(180deg)"},{transform:"rotateY(0deg)"}],{duration:ms,delay:delay||0,fill:"backwards",easing:"cubic-bezier(.3,.6,.25,1)"}).finished.then(function(){},function(){}); }catch(e){ return Promise.resolve(); }
}
function newCard(id,up,pose,cw){ var el=C.tableCard(id,up,true); setCw(el,cw||(GEO?GEO.cwc:60)); el.style.zIndex=++zTop; $("gfCards").appendChild(el); place(el,pose); return el; }
function pos(s){ return (s-base+G.n)%G.n; }
function cwOf(s){ return GEO.seats[pos(s)].d.cwg; }
function pp(p){ return {x:p.x,y:p.y,r:0,k:1}; }
function cellPose(s,i){ var p=PB.cellPos(GEO,pos(s),i); return {x:p.x,y:p.y,r:0,k:1}; }
function topPose(depth){ var u=UNDER[depth||0]||UNDER[2], p=GEO?GEO.pDisc:ZERO, c=GEO?GEO.cwc:0; return {x:p.x+u.dx*c,y:p.y+u.dy*c,r:u.r,k:1}; }
function tok(s){ return esc(initials(G.players[s].name)); }

function buildTable(live){
  $("gfSeats").innerHTML=""; $("gfCards").innerHTML=""; $("gfHits").innerHTML=""; $("gfSlots").innerHTML="";
  seatEls=[]; cellEls=[]; pile=[]; stockEl=null; stockUnder=[]; stockNEl=null; holdEl=null; badges={}; hitMap={}; zTop=40; GEO=null; holdSeen=-1;
  var hs=humanSeats(); base=hs.length?hs[0]:0;
  G.players.forEach(function(p,s){
    var el=document.createElement("div"); el.className="gf-seat"; el.setAttribute("data-s",s); el.setAttribute("data-seat",String(s+1));
    el.innerHTML='<div class="gf-hd"><span class="bg-token" data-seat="'+(s+1)+'" aria-hidden="true"></span><span class="gf-name"></span><span class="gf-cpu"></span><b class="gf-tot">0</b></div><div class="gf-gd"></div><div class="gf-ft"><span class="gf-sub"></span><span class="gf-cols"></span></div>';
    $("gfSeats").appendChild(el); seatEls.push(el);
  });
  var rail=$("gfRail"); rail.innerHTML='<li class="gf-rt" id="gfRt" aria-hidden="true"></li>'; railEls=[];
  G.players.forEach(function(p,s){
    var li=document.createElement("li"); li.setAttribute("data-s",s); li.setAttribute("data-seat",String(s+1));
    li.innerHTML='<span class="gf-rk"></span><span class="bg-token" data-seat="'+(s+1)+'" aria-hidden="true"></span><span class="gf-rnm"></span><span class="gf-rv"></span>';
    rail.appendChild(li); railEls.push(li);
  });
  $("gfVer").textContent=versionOf(G.o.version).name;
  $("gfMe").hidden=nHumans()===0;
  $("gfOver").classList.remove("is-on"); ovShown=false; HOLEOVER=null; scored=false; dealPressed=false;
  DB=live?PB.publicOf(G):PB.emptyPub(G,G.stock.length+G.n*G.cells+(G.o.start==="turn"?1:0)); DT=G.tot.slice(); tags={}; say=null; thinking=-1;
  names();
  $("hintOk").textContent="Select"; $("hintBack").textContent="Menu";
}

/* ---------- the geometry (board.js): the person at the device at the bottom, the others round the sides and the top, the stock / hand / discard in the middle ---------- */
function layoutTable(){
  var t=$("gfTable"), W=t.clientWidth, H=t.clientHeight;
  if(!G||!W||!H||!seatEls.length) return false;
  var rem=remPx(), n=G.n; GEO=PB.layout(n,W,H,rem,{rows:G.rows,cols:G.cols,tv:onTV()});
  seatEls.forEach(function(el,s){
    var rc=GEO.seats[pos(s)], d=rc.d;
    el.style.left=rc.x+"px"; el.style.top=rc.y+"px"; el.style.width=rc.w+"px"; el.style.height=rc.h+"px";
    el.style.setProperty("--cwg",d.cwg+"px"); el.style.setProperty("--gap",d.gap+"px"); el.style.setProperty("--hd",d.hd+"px"); el.style.setProperty("--ft",d.ft+"px");
    el.classList.toggle("is-me",!!rc.me); el.classList.toggle("is-narrow",!!d.narrow); el.classList.toggle("is-tiny",!!d.tiny); el.classList.remove("is-cramped");
  });
  var cramped=seatEls.some(function(el){ var nm=el.querySelector(".gf-name"); return nm&&!el.classList.contains("is-me")&&nm.scrollWidth>nm.clientWidth+1; });
  if(cramped) seatEls.forEach(function(el){ if(!el.classList.contains("is-me")) el.classList.add("is-cramped"); });   // names that do not fit get the room of the totals (the scores list shows them)
  $("gfCards").style.setProperty("--cw",GEO.cwc+"px");
  var ls=$("gfLblS"), lh=$("gfLblH"), ld=$("gfLblD"), bn=$("gfBanner"), sl=$("gfSlots"), cwc=GEO.cwc, chc=GEO.chc;
  ls.style.left=Math.round(GEO.pStock.x+cwc/2)+"px"; ls.style.top=Math.round(GEO.lblY)+"px";
  lh.style.left=Math.round(GEO.pHold.x+cwc/2)+"px"; lh.style.top=Math.round(GEO.lblY)+"px";
  ld.style.left=Math.round(GEO.pDisc.x+cwc/2)+"px"; ld.style.top=Math.round(GEO.lblY)+"px";
  t.classList.toggle("is-nolbl",cwc<rem*2.3||GEO.lblH<rem*.9);
  sl.innerHTML=[GEO.pStock,GEO.pHold,GEO.pDisc].map(function(p,i){ return '<span class="gf-slot'+(i===1?" is-hold":"")+'" data-k="'+(i===1?"hold":i?"disc":"stock")+'" style="left:'+Math.round(p.x)+"px;top:"+Math.round(p.y)+"px;width:"+cwc+"px;height:"+chc+'px"></span>'; }).join("");
  var bw=Math.round(Math.max(rem*9,Math.min(GEO.region.x1-GEO.region.x0-rem,rem*26)));
  bn.style.left=GEO.cx+"px"; bn.style.top=Math.round(GEO.banY)+"px"; bn.style.maxWidth=bw+"px"; bn.style.setProperty("--bw",bw+"px");
  sizeRail();
  return true;
}
/* the rail's rows share what the chips, the status line and the log leave of the side column (8 players still fit) */
function sizeRail(){
  var rail=$("gfRail"); if(!rail||!rail.parentNode) return;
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
    if(el){ el.querySelectorAll(".bg-token").forEach(function(t){ t.innerHTML=tok(s); }); el.querySelector(".gf-name").textContent=p.name; el.querySelector(".gf-cpu").innerHTML=cpu&&B&&B.icon?B.icon("cpu"):""; }
    if(li){ li.querySelector(".bg-token").innerHTML=tok(s); li.querySelector(".gf-rnm").innerHTML=esc(p.name)+(cpu&&B&&B.icon?B.icon("cpu"):""); }
  });
}
function peeking(){ return !!DB&&DB.pk.some(function(k){ return k>0; }); }
/* who the table is waiting for: the seats still turning up cards, the next dealer between holes, else the seat to move */
function needSeats(){
  if(!G||G.over||dealing||fpShow) return [];
  if(peeking()){ var a=[]; DB.pk.forEach(function(k,s){ if(k>0) a.push(s); }); return a; }
  if(scored||HOLEOVER) return G.ph==="between"&&!busy?[G.nx]:[];
  return DB.cur>=0?[DB.cur]:[];
}
function subText(s){
  var n=G.n;
  if(G.over||fpShow) return "";
  if(tags[s]) return tags[s];
  if(say&&say.s===s) return "“"+say.text+"”";
  if(dealing) return s===G.dealer?"Dealer":"";
  if(scored) return "";
  if(peeking()){ var k=DB.pk[s]; return k>0?(thinking===s?"Thinking"+"...".slice(0,dots%4):"Turn up "+k+" more"):"Ready"; }
  if(DB.out===s) return "OUT!";
  var cur=DB.cur, ln=PB.leftOf(DB,n);
  if(DB.out>=0&&s!==DB.out&&ln>0&&((s-cur+n)%n)<ln) return cur===s?"Last turn":"";
  if(cur===s){
    if(thinking===s) return "Thinking"+"...".slice(0,dots%4);
    if(DB.hold&&DB.hold.s===s){ var hc=DB.hold.card>=0?DB.hold.card:holdSeen; return hc>=0?"Holds the "+sn(hc):"Holds a card"; }
    return isHuman(s)&&youish(s)?"Your turn":"Plays next";
  }
  return s===G.dealer?"Dealer":"";
}
function renderSeats(){
  if(!G||!seatEls.length||!DB) return;
  var need=needSeats(), ln=PB.leftOf(DB,G.n);
  G.players.forEach(function(p,s){
    var el=seatEls[s]; if(!el) return;
    var sub=subText(s), win=!!(HOLEOVER&&HOLEOVER.winners.indexOf(s)>=0&&scored)||!!(G.over&&scored&&G.winners.indexOf(s)>=0);
    el.querySelector(".gf-sub").innerHTML=C.pipText(esc(sub));
    var tt=el.querySelector(".gf-tot"), v=num(DT[s]); if(tt.textContent!==v) tt.textContent=v;
    tt.setAttribute("aria-label","total "+v);
    el.classList.toggle("is-turn",need.indexOf(s)>=0&&!win);
    el.classList.toggle("is-out",DB.out===s&&!scored);
    el.classList.toggle("is-win",win);
    el.classList.toggle("is-dealer",s===G.dealer&&!G.over&&!fpShow);
    el.classList.toggle("is-scored",scored);
    el.setAttribute("aria-label",p.name+", total "+v+(sub?", "+sub:""));
  });
  var oc=$("gfOutChip"); if(oc) oc.textContent=DB.out>=0&&!scored?"Out: "+nm(DB.out)+(ln>0?" · "+plural(ln,"turn")+" left":""):"";
}
function tag(s,text,ms,my){ tags[s]=text; clearTimeout(tagT[s]); tagT[s]=setTimeout(function(){ if(tags[s]===text){ delete tags[s]; if(G&&(!my||my===gen)) renderSeats(); } },dl(ms||1800)); renderSeats(); }
function clearTags(){ tags={}; Object.keys(tagT).forEach(function(k){ clearTimeout(tagT[k]); }); tagT={}; }

/* ---------- the score rail (places by the running total, lowest first) ---------- */
function railRows(){
  var rows=G.players.map(function(p,s){ return {s:s,t:DT[s]}; });
  rows.sort(function(a,b){ return a.t-b.t||a.s-b.s; });
  rows.forEach(function(r,i){ r.place=(i>0&&rows[i-1].t===r.t)?rows[i-1].place:i+1; });
  return rows;
}
function renderRail(){
  if(!G||!railEls.length||!DB) return;
  var rows=railRows(), ul=$("gfRail"), B=BG(), before=railEls.map(function(li){ return li.getBoundingClientRect(); }), moved=false, need=needSeats(), turnLi=null;
  rows.forEach(function(r,i){
    var li=railEls[r.s];
    li.querySelector(".gf-rk").textContent=String(r.place);
    li.querySelector(".gf-rv").textContent=num(r.t);
    li.classList.toggle("is-turn",need.indexOf(r.s)>=0); if(need.indexOf(r.s)>=0&&!turnLi) turnLi=li;
    li.setAttribute("aria-label",r.place+": "+G.players[r.s].name+", total "+num(r.t));
    if(ul.children[i+1]!==li){ ul.insertBefore(li,ul.children[i+1]||null); moved=true; }
  });
  if(moved&&B&&B.flip&&!calm()) railEls.forEach(function(li,s){ try{ B.flip(li,before[s],{ms:sp(320)}); }catch(e){} });
  if(turnLi&&ul.scrollWidth>ul.clientWidth+2&&getComputedStyle(ul).flexDirection==="row"){ var l=turnLi.offsetLeft-ul.offsetLeft; if(l<ul.scrollLeft||l+turnLi.offsetWidth>ul.scrollLeft+ul.clientWidth) ul.scrollLeft=Math.max(0,l-ul.clientWidth/2+turnLi.offsetWidth/2); }
}
function renderLog(){ var l=$("gfLog"); if(l) l.innerHTML=logShown.slice(G&&G.n>=7?-1:G&&G.n>=5?-2:-3).map(function(t){ return "<li>"+C.pipText(esc(t))+"</li>"; }).join(""); }
function chips(){
  var h=Math.max(1,G.hole);
  $("gfHoleChip").textContent="Hole "+h+" of "+G.o.holes; var rt=$("gfRt"); if(rt) rt.textContent="Hole "+h+"/"+G.o.holes;
}
function holdLabel(){ var el=$("gfLblH"); if(!el||!DB) return; var t=DB.hold?(youish(DB.hold.s)?"You hold":nm(DB.hold.s)+" holds"):(peeking()||dealing?"":"In hand"); if(el.textContent!==t) el.textContent=t; fitHold(el); }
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
  stockNEl=document.createElement("b"); stockNEl.className="gf-stock-n"; stockNEl.style.left=Math.round(p.x+GEO.cwc/2)+"px"; stockNEl.style.top=Math.round(p.y+GEO.chc/2)+"px"; $("gfCards").appendChild(stockNEl);
  paintStock();
}

/* ---------- the grids, the discard pile and the card in hand (all drawn from the display state) ---------- */
function clearBadges(){ Object.keys(badges).forEach(function(k){ if(badges[k].el) badges[k].el.remove(); }); badges={}; cellEls.forEach(function(a){ (a||[]).forEach(function(el){ if(el) el.classList.remove("is-pair"); }); }); }
function clearCells(){ clearBadges(); cellEls.forEach(function(a){ (a||[]).forEach(function(el){ if(el) el.remove(); }); }); cellEls=[]; }
function buildCells(){
  clearCells(); if(!GEO||!DB) return;
  G.players.forEach(function(p,s){
    cellEls[s]=[];
    for(var i=0;i<G.cells;i++){ var id=DB.g[s][i]; cellEls[s][i]=newCard(id>=0?id:null,id>=0,cellPose(s,i),cwOf(s)); }
  });
  G.players.forEach(function(p,s){ syncPairs(s,false,scored&&G.rd?groupsOf(s):null); });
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
  var id=DB.hold.card>=0?DB.hold.card:(G.ph==="place"?G.drawn:-1);
  if(id>=0) holdSeen=id;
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
  if(!layoutTable()) return;
  if(!busy&&!dealing&&!fpShow){ DB=PB.publicOf(G); DT=(scored&&HOLEOVER)?HOLEOVER.tot.slice():G.tot.slice(); }
  buildStock();
  if(!fpShow&&!dealing){ buildCells(); renderPile(); renderHold(); G.players.forEach(function(p,s){ renderScoredCols(s); }); }
  paintStock(); sync();
}

/* ---------- pairs: equal cards that cancel. A cue while the hole is played (a gold frame and a 0 on the pair), the engine's own groups at the end ---------- */
function groupsOf(s){ return G.rd?G.rd.cancels[s].map(function(x){ return {cells:x.cells,col:x.col,rank:x.rank}; }):[]; }
function badgeKey(s,cells){ return s+":"+cells.join(","); }
function syncPairs(s,announce,groups){
  if(!GEO||!cellEls[s]) return 0;
  var gr=groups||PB.pairsOf(G.o,DB.g[s]), keep={}, fresh=0, d=GEO.seats[pos(s)].d, rem=GEO.rem;
  gr.forEach(function(x){
    var k=badgeKey(s,x.cells); keep[k]=1;
    if(!badges[k]){
      var px=0, py=0; x.cells.forEach(function(ci){ var p=cellPose(s,ci); px+=p.x+d.cwg/2; py+=p.y+d.cwg*.71; }); px/=x.cells.length; py/=x.cells.length;
      var b=document.createElement("span"), sz=Math.round(Math.max(rem*1.5,Math.min(rem*2.2,d.cwg*.62)));
      b.className="gf-zero"; b.textContent="0"; b.style.left=Math.round(px-sz/2)+"px"; b.style.top=Math.round(py-sz/2)+"px"; b.style.width=sz+"px"; b.style.height=sz+"px"; b.style.fontSize=Math.round(Math.max(rem*.875,sz*.55))+"px"; b.setAttribute("aria-hidden","true"); $("gfCards").appendChild(b);
      badges[k]={el:b,s:s,cells:x.cells.slice()}; fresh++;
      x.cells.forEach(function(ci){ if(cellEls[s][ci]) cellEls[s][ci].classList.add("is-pair"); });
      if(announce&&!calm()&&b.animate){ try{ b.animate([{transform:"scale(0)"},{transform:"scale(1.5)",offset:.5},{transform:"scale(1)"}],{duration:sp(520),easing:"ease-out"}); }catch(e){} }
    }
  });
  Object.keys(badges).forEach(function(k){
    var bg=badges[k]; if(bg.s!==s||keep[k]) return;
    bg.el.remove(); bg.cells.forEach(function(ci){ if(cellEls[s][ci]) cellEls[s][ci].classList.remove("is-pair"); }); delete badges[k];
  });
  if(fresh&&announce){ PAD.pairs=(PAD.pairs||0)+fresh; if(!scored){ Sound.sfx("coin"); tag(s,"Pair: 0",1800,gen); } }
  return fresh;
}
/* the column scores in a plate's footer (hole over) */
function renderScoredCols(s){
  var el=seatEls[s]; if(!el) return; var box=el.querySelector(".gf-cols");
  if(!scored||!G.rd){ box.innerHTML=""; return; }
  var cs=PB.colScores(G.o,G.rd.grids[s],G.rd.cancels[s],G.cols), html="", gone={};
  G.rd.cancels[s].forEach(function(x){ x.cells.forEach(function(ci){ gone[ci%G.cols]=1; }); });
  cs.forEach(function(v,c){
    var cancelled=!!gone[c]&&v===0;
    html+='<i class="'+(cancelled?"is-zero ":"")+(v<0?"is-neg":"")+'" aria-label="column '+(c+1)+': '+num(v)+'">'+num(v)+"</i>";
  });
  box.innerHTML=html;
}

/* ---------- banners and effects (never a toast over the table) ---------- */
/* kind: "" (gold), "bad", "calm" (a plain notice). A newer banner replaces the one on screen. */
async function banner(title,sub,ms,kind){
  var b=$("gfBanner"); if(!b) return; var tk=++bannerTok;
  if(b._a){ try{ b._a.cancel(); }catch(e){} b._a=null; }
  $("gfBannerT").innerHTML=C.pipText(esc(title)); $("gfBannerS").textContent=sub||"";
  b.className="gf-banner is-on"+(kind?" is-"+kind:""); { var bt=$("gfBannerT"), over; bt.style.fontSize=""; over=bt.scrollWidth-bt.clientWidth; if(over>1) bt.style.fontSize=Math.max(11,Math.floor(parseFloat(getComputedStyle(bt).fontSize)*bt.clientWidth/(bt.clientWidth+2*over)*0.97))+"px"; }   /* the whole title: it was cut at both ends ("d 1: Megan plays") */
  if(!calm()&&b.animate){
    try{ var a=b.animate([{opacity:0,transform:"translate(-50%,-50%) scale(.6)"},{opacity:1,transform:"translate(-50%,-50%) scale(1.06)",offset:.16},{opacity:1,transform:"translate(-50%,-50%) scale(1)",offset:.26},{opacity:1,transform:"translate(-50%,-50%) scale(1)",offset:.84},{opacity:0,transform:"translate(-50%,-50%) scale(.96)"}],{duration:Math.max(60,ms),easing:"ease-out"}); b._a=a; await a.finished; }
    catch(e){ if(tk!==bannerTok) return; await sleep(Math.min(ms,1200)); }
  } else await sleep(Math.min(ms,1200));
  if(tk===bannerTok){ b.classList.remove("is-on"); b._a=null; }
}
function bannerNB(title,sub,ms,kind){ banner(title,sub,ms,kind); }
function flash(){ var fl=$("gfFlash"); if(calm()||!fl.animate) return; try{ fl.animate([{opacity:0},{opacity:1,offset:.25},{opacity:0}],{duration:sp(700),easing:"ease-out"}); }catch(e){} }
function statusLine(){
  if(!G) return "";
  if(fpShow) return "Deciding who deals…";
  if(dealing) return V(G.dealer,"deals","deal")+" "+plural(G.cells,"card")+" each";
  if(G.over) return G.winners.length>1?"A tie at the top":nm(G.winner)+(youish(G.winner)?" win":" wins")+" the game!";
  if(G.ph==="between"&&!busy) return "Hole "+(G.rd?G.rd.hole:G.hole)+" is over: "+nm(G.nx)+" "+V(G.nx,"deals","deal")+" next";
  if(lastMsg&&lastMsg.t) return lastMsg.t+(lastMsg.s?" · "+lastMsg.s:"");
  if(peeking()) return "Everyone turns up "+plural(E.peekCount(G.o),"card");
  var s=DB&&DB.cur>=0?DB.cur:E.turnOf(G);
  return s<0?"":(isHuman(s)?poss(s):nm(s)+" is thinking");
}
function setStatus(){ var st=statusLine(), el=$("gfStat"), h=C.pipText(esc(st)); if(el.innerHTML!==h){ el.innerHTML=h; el.title=st.replace(/\s+/g," "); } sizeRail(); }
function sync(){
  if(!G||!GEO||!DB) return;
  renderSeats(); renderRail(); renderLog(); chips(); paintStock(); holdLabel(); setStatus(); paintControls(); paintHits(); barTitle();
}
function startDots(s){ thinking=s; dots=0; clearInterval(dotsT); dotsT=setInterval(function(){ if(thinking<0||!G){ clearInterval(dotsT); return; } dots++; renderSeats(); },380); renderSeats(); }
function stopDots(){ thinking=-1; clearInterval(dotsT); dotsT=0; }

/* ================= showing the moves: every step of a move is replayed on the display state and checked against the engine ================= */
function verify(tagName,ev){
  var keep=!(G.ph==="between"||G.over), d=PB.pubDiff(DB,PB.publicOf(G),keep);
  if(!d.length) return true;
  mism.n++; mism.log.push({tag:tagName,diff:d.slice(0,6),ev:(ev||[]).map(function(e){ return e.k; }).join(">")}); if(mism.log.length>20) mism.log.shift();
  DB=PB.publicOf(G); if(GEO) repaintTable();
  return false;
}
async function doStep(st){
  var s=st.s, el, hold, old, k, extra, my=gen;
  switch(st.k){
    case "peek":
      PB.applyStep(DB,st); el=cellEls[s][st.i]; Sound.sfx("card"); renderSeats(); renderRail();
      await flipUp(el,st.card,sp(320)); syncPairs(s,true); setStatus();
      break;
    case "draw":
      if(st.from==="stock"){
        PB.applyStep(DB,st); paintStock(); Sound.sfx("draw"); holdSeen=st.seen;
        holdEl=newCard(null,false,pp(GEO.pStock),GEO.cwc); holdEl.style.zIndex=26;
        renderSeats(); holdLabel();
        await Promise.all([move(holdEl,pp(GEO.pHold),sp(380),{lift:true}),flipUp(holdEl,st.seen,sp(380),sp(120))]);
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
    case "swap": {
      old=cellEls[s][st.i]; hold=holdEl; holdEl=null;
      if(!hold) hold=newCard(st.in,true,pp(GEO.pHold),GEO.cwc);
      PB.applyStep(DB,st); Sound.sfx("place"); holdSeen=-1;
      var wasDown=!old.classList.contains("is-up"), ms=sp(420);
      old.classList.remove("is-pair"); retarget(hold,cwOf(s)); retarget(old,GEO.cwc);
      cellEls[s][st.i]=hold; hold.style.zIndex=++zTop; old.style.zIndex=++zTop;
      pile.push({el:old,id:st.out}); extra=pile.length>3?pile.shift():null;
      var fl=[move(hold,cellPose(s,st.i),ms,{lift:true}),flipUp(hold,st["in"],ms),move(old,topPose(0),ms,{lift:true})];
      if(wasDown) fl.push(flipUp(old,st.out,ms));
      pile.forEach(function(x,ix){ if(x.el!==old){ x.el.style.zIndex=10+ix; move(x.el,topPose(pile.length-1-ix),ms); } });
      await Promise.all(fl);
      old.style.zIndex=10+pile.length-1; if(extra) extra.el.remove();
      renderSeats(); holdLabel(); syncPairs(s,true); setStatus();
      break;
    }
    case "discard": {
      hold=holdEl; holdEl=null; PB.applyStep(DB,st); Sound.sfx("place"); holdSeen=-1;
      if(!hold) hold=newCard(st.card,true,pp(GEO.pHold),GEO.cwc);
      hold.style.zIndex=++zTop; pile.push({el:hold,id:st.card}); extra=pile.length>3?pile.shift():null;
      var ms2=sp(400), fl2=[move(hold,topPose(0),ms2,{lift:true}),flipUp(hold,st.card,ms2)];
      pile.forEach(function(x,ix){ if(x.el!==hold){ x.el.style.zIndex=10+ix; move(x.el,topPose(pile.length-1-ix),ms2); } });
      await Promise.all(fl2);
      hold.style.zIndex=10+pile.length-1; if(extra) extra.el.remove();
      renderSeats(); holdLabel(); setStatus();
      break;
    }
    case "flip":
      PB.applyStep(DB,st); Sound.sfx("card"); el=cellEls[s][st.i];
      await flipUp(el,st.card,sp(360)); syncPairs(s,true); renderSeats();
      break;
    case "out":
      PB.applyStep(DB,st); Sound.sfx("bell"); flash(); renderSeats(); renderRail(); setStatus(); PAD.outs=(PAD.outs||0)+1;
      await banner("OUT!",nm(s)+(youish(s)?" have":" has")+" every card face up"+(G.o.lastTurn==="one"?": everyone else has one more turn":""),dl(2300),"bad");
      break;
    case "reveal":
      PB.applyStep(DB,st); k=0;
      st.cards.forEach(function(c){ if(cellEls[s]&&cellEls[s][c.i]) flipUp(cellEls[s][c.i],c.card,sp(320),k++*sp(55)); });
      Sound.sfx("card"); await wait(Math.min(420,160+55*st.cards.length));
      break;
    case "cancel": break;   // the pairs are shown together at the end of the hole (holeover)
    case "holeover":
      PAD.holes=(PAD.holes||0)+1; scored=true; HOLEOVER=st; DT=st.tot.slice(); tags={}; stopDots();
      await wait(380);
      G.players.forEach(function(p,q){ renderScoredCols(q); syncPairs(q,false,groupsOf(q)); });
      Sound.sfx(st.winners.length?"win":"coin"); renderSeats(); renderRail(); setStatus();
      await wait(G.over?2600:2200);
      break;
    case "over": break;
    case "turn":
      PB.applyStep(DB,st); renderSeats(); renderRail(); setStatus();
      break;
  }
}
/* the deal: the cards fly from the stock to every seat's grid (a tap or OK skips it), then the first card is turned up onto the discard pile */
async function holeStart(ev,my){
  var stEv=ev.filter(function(e){ return e.k==="start"; })[0], n=G.n, CELLS=G.cells;
  dealing=true; skipDeal=false; scored=false; HOLEOVER=null; ovShown=false; dealPressed=false; clearTags(); lastMsg=null;
  $("gfOver").classList.remove("is-on");
  clearCells(); clearPile(); if(holdEl){ holdEl.remove(); holdEl=null; } holdSeen=-1;
  var sn0=G.stock.length+n*CELLS+(stEv?1:0);
  DB=PB.emptyPub(G,sn0); DT=G.tot.slice(); if(GEO) buildStock(); chips(); renderSeats(); renderRail(); setStatus(); paintControls(); paintHits(); Sound.sfx("deal"); PAD.deals=(PAD.deals||0)+1;
  var ln=PB.lineFor(ev,nm,G.cols); if(ln) bannerNB(ln.t,ln.s,dl(2600),"calm");
  var total=n*CELLS, k=0, flights=[], i, j, s;
  cellEls=[]; G.players.forEach(function(p,q){ cellEls[q]=[]; });
  for(i=0;i<CELLS;i++) for(j=0;j<n;j++){
    s=(G.dealer+1+j)%n;
    var cel=newCard(null,false,pp(GEO.pStock),GEO.cwc); cel.style.zIndex=12+k; retarget(cel,cwOf(s)); cellEls[s][i]=cel; DB.sn--;
    flights.push(move(cel,cellPose(s,i),skipDeal?0:sp(430),{lift:false}));
    if(k%4===0){ paintStock(); if(!skipDeal) Sound.sfx("card"); }
    k++;
    if(!skipDeal&&!calm()) await sleep(Math.round(clamp(2200/total,16,95)*speedFactor()));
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
  DB.cur=G.cur; DB.pk=G.pk.slice();
  verify("deal",ev); G.players.forEach(function(p,q){ renderScoredCols(q); });
  renderSeats(); renderRail(); setStatus();
}

/* ================= the person's controls: tap a card (or the stock / the discard pile), then the big button ================= */
function legalHas(m){ return E.legal(G,m.s).some(function(x){ return x.t===m.t&&x.i===m.i&&x.from===m.from; }); }
/* the person who can act now: in the peek phase the first person (in seat order) who still has cards to turn up, else the person whose turn it is */
function actor(){
  if(!G||G.over||setupShown()||dealing||fpShow||G.ph==="between") return -1;
  var s;
  if(G.ph==="peek"){ for(s=0;s<G.n;s++) if(isHuman(s)&&G.pk[s]>0) return s; return -1; }
  s=E.turnOf(G); return (s>=0&&isHuman(s))?s:-1;
}
function cellLabel(s,i){
  var g=G.grid[s][i], w=cellWords(i,G.cols), c=w.charAt(0).toUpperCase()+w.slice(1);
  return g.up?c+": the "+E.cardName(g.card):c+": face down";
}
function rectOf(p,w,h){ return {x:Math.round(p.x),y:Math.round(p.y),w:Math.round(w),h:Math.round(h)}; }
/* a pile is a small card: its tap area grows around it (never less than 44 px each way) so a thumb finds it; the piles have empty table all round */
function fatRect(r){ var w=Math.max(r.w,44), h=Math.max(r.h,44); return {x:r.x-Math.round((w-r.w)/2),y:r.y-Math.round((h-r.h)/2),w:w,h:h}; }
function setHit(key,r,label,cls,pressed){
  var box=$("gfHits"), b=hitMap[key];
  if(!b){ b=document.createElement("button"); b.type="button"; b.className="gf-hit"; b.setAttribute("data-k",key); box.appendChild(b); hitMap[key]=b; }
  b.style.left=r.x+"px"; b.style.top=r.y+"px"; b.style.width=r.w+"px"; b.style.height=r.h+"px";
  var c="gf-hit "+cls+(key==="stock"||key==="disc"?" gf-hit--pile":"")+(b.classList.contains("is-focus")?" is-focus":"");
  if(b.className!==c) b.className=c;
  if(b.getAttribute("aria-label")!==label) b.setAttribute("aria-label",label);
  if(pressed!=null) b.setAttribute("aria-pressed",String(pressed)); else b.removeAttribute("aria-pressed");
  return b;
}
function paintHits(){
  var want={}, a=actor(), box=$("gfHits"), i;
  if(a>=0&&GEO&&G&&!G.over){
    if(G.ph==="peek"){
      for(i=0;i<G.cells;i++) if(!G.grid[a][i].up){ var pk=cellPose(a,i), cw=cwOf(a); want["c"+i]=[rectOf(pk,cw,Math.round(cw*1.42)),cellLabel(a,i)+" (tap to turn it up)","is-ok"]; }
    } else if(G.ph==="draw"){
      var ps=pp(GEO.pStock), pd=pp(GEO.pDisc);
      if(legalHas({t:"draw",s:a,from:"stock"})) want.stock=[fatRect(rectOf(ps,GEO.cwc,GEO.chc)),"The stock: draw the top card","is-ok"];
      if(legalHas({t:"draw",s:a,from:"discard"})){ var top=G.discard[G.discard.length-1]; want.disc=[fatRect(rectOf(pd,GEO.cwc,GEO.chc)),"The discard pile: take the "+E.cardName(top),"is-ok"]; }
    } else if(G.ph==="place"){
      for(i=0;i<G.cells;i++){ var pc=cellPose(a,i), cw2=cwOf(a); want["c"+i]=[rectOf(pc,cw2,Math.round(cw2*1.42)),cellLabel(a,i)+(T.sel===i?" (selected)":" (tap to pick)"),"is-ok"+(T.sel===i?" is-sel":""),T.sel===i]; }
    }
  }
  var lost=null;
  Object.keys(hitMap).forEach(function(k){ if(!want[k]){ var b=hitMap[k]; if(b===document.activeElement){ T.hadFocus=true; lost=b.getBoundingClientRect(); } b.remove(); delete hitMap[k]; } });
  Object.keys(want).forEach(function(k){ var w=want[k]; setHit(k,w[0],w[1],w[2],w[3]); });
  /* TV: the card that had the focus is gone (it was turned up / swapped): the focus goes to the nearest card that is left at once, not into nothing while the move plays */
  if(lost&&onTV()){
    var bx=lost.left+lost.width/2, by=lost.top+lost.height/2, near=null, nd=1e9;
    Object.keys(hitMap).forEach(function(k){ var r=hitMap[k].getBoundingClientRect(), d=Math.hypot(r.left+r.width/2-bx,r.top+r.height/2-by); if(d<nd){ nd=d; near=hitMap[k]; } });
    if(near) focusTV(near);
  }
  box.classList.toggle("is-on",Object.keys(want).length>0);
}
/* the words of the box above the big button (what is happening / what to do) and the button */
function paintControls(){
  var me=$("gfMe"); if(!G||!me||me.hidden||!DB) return;
  var a=actor(), evT="", evS="", goL="Wait", goC="", goOn=false, cls="", secOn=false, flOn=false, cnOn=false, secC="", flC="", row2=false, hOk="Select", hBack="Menu", i, w;
  function nmS(s){ return youish(s)?"You":nm(s); }
  if(G.over){ evT="Game over"; evS=G.winners.length>1?"A tie at the top":nm(G.winner)+(youish(G.winner)?" win":" wins"); goL="See the result"; goOn=!busy; hOk="Result"; }
  else if(dealing||fpShow){ evT=fpShow?"Who deals?":nm(G.dealer)+" "+V(G.dealer,"deals","deal"); evS=fpShow?"The lowest card deals":plural(G.cells,"card")+" each"; goL="Wait"; goC="The cards are being dealt"; }
  else if(G.ph==="between"){
    evT="Hole "+(G.rd?G.rd.hole:G.hole)+" is over"; evS=G.rd?(G.rd.winners.length>1?G.rd.winners.map(nm).join(" and ")+" tie for the lowest score":nm(G.rd.winners[0])+" "+(youish(G.rd.winners[0])?"have":"has")+" the lowest score")+" ("+num(G.rd.lowest)+")":"";
    goL="Deal hole "+(G.hole+1); goC=nm(G.nx)+" "+V(G.nx,"deals","deal")+" next"; goOn=!busy; hOk="Deal";
  }
  else if(a>=0){
    var who=nHumans()>1?nm(a)+": ":"", you=youish(a);
    if(G.ph==="peek"){
      var k=G.pk[a]; evT=who+"Turn up "+plural(k,"card"); evS="Tap "+(k===1?"a face-down card":k+" of your face-down cards")+". They stay face up for the whole hole."; goL="Turn up "+plural(k,"card"); goC="Tap them on the grid"; hOk="Turn up";
      if(nHumans()>1) evS="Tap "+(k===1?"a face-down card":k+" of "+(youish(a)?"your":nm(a)+"’s")+" face-down cards")+" to turn them up.";
    } else if(G.ph==="draw"){
      var tp=G.discard.length?G.discard[G.discard.length-1]:-1;
      evT=nHumans()>1?poss(a):"Your turn";
      evS="Draw the top card of the stock"+(tp>=0&&legalHas({t:"draw",s:a,from:"discard"})?", or take the "+sn(tp)+" from the discard pile":"")+".";
      goL="Draw a card"; goC="Tap the stock or the discard pile"; hOk="Draw";
    } else {
      var held=G.drawn, disc=G.from==="discard";
      if(T.sel>=0){
        w=PB.swapWords(G,a,T.sel); evT=who+"Swap the "+sn(held)+" in?"; evS=w.pair||w.cap; cls="is-pick"; goL=w.label; goC=w.pair?w.pair:w.cap; goOn=true; hOk="Swap";
      } else {
        evT=(you?"You ":nm(a)+" ")+(disc?"took":"drew")+" the "+sn(held);
        evS=disc?"Tap one of your cards to swap it in. A card from the pile must be swapped.":"Tap one of your cards to swap it in"+(legalHas({t:"discard",s:a})?", or discard it.":".");
        goL="Pick a card to swap"; goC="Tap one of the cards on your grid"; hOk="Pick";
      }
      row2=true;
      secOn=legalHas({t:"discard",s:a}); secC=secOn?"the "+sn(held)+" goes on the pile":"";
      if(T.sel>=0&&legalHas({t:"flip",s:a,i:T.sel})){ flOn=true; flC=cellWords(T.sel,G.cols); }
      cnOn=T.sel>=0;
    }
  }
  else {
    var cs=E.turnOf(G); evT=cs>=0?(thinking===cs?nm(cs)+" is thinking":nm(cs)+"’s turn"):""; evS=lastMsg?lastMsg.t:""; goL="Wait"; goC="Computers are playing"; if(youish(cs)) evT="Your turn";
    if(busy&&lastMsg){ evT=lastMsg.t; evS=lastMsg.s||""; }
  }
  var evEl=$("gfEv"); evEl.className="gf-ev"+(cls?" "+cls:"")+(G.over?" is-win":"");
  var h1=C.pipText(esc(evT)), h2=C.pipText(esc(evS)); if($("gfEvT").innerHTML!==h1) $("gfEvT").innerHTML=h1; if($("gfEvS").innerHTML!==h2) $("gfEvS").innerHTML=h2;
  var go=$("gfGo"), gh='<span class="gf-gl">'+C.pipText(esc(goL))+"</span>"+(goC?"<small>"+C.pipText(esc(goC))+"</small>":"");
  if(go._h!==gh){ go._h=gh; go.innerHTML=gh; } go.disabled=!goOn; go.classList.toggle("bg-btn--primary",true);
  var row=$("gfRow2"), sec=$("gfSec"), fl=$("gfFlip"), cn=$("gfCancel");
  row.classList.toggle("is-idle",!row2);
  var sh='Discard'+(secC?"<small>"+C.pipText(esc(secC))+"</small>":""); if(sec._h!==sh){ sec._h=sh; sec.innerHTML=sh; }
  var fh='Discard, turn up'+(flC?"<small>"+esc(flC)+"</small>":""); if(fl._h!==fh){ fl._h=fh; fl.innerHTML=fh; }
  sec.hidden=!(row2&&secOn); fl.hidden=!(row2&&flOn); cn.hidden=!row2; cn.disabled=!cnOn; cn.textContent="Cancel";
  row.style.setProperty("--k",String([sec,fl,cn].filter(function(x){ return !x.hidden; }).length||1));
  var tight=innerWidth<=420&&innerHeight<=700; me.classList.toggle("is-tight",tight); $("game").classList.toggle("gf-tight",tight);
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
function confirmSel(){ var a=actor(); if(a<0||G.ph!=="place"||T.sel<0) return; submit({t:"swap",s:a,i:T.sel}); }
function hitClick(k,detail){
  if(!G||G.over||setupShown()||fpShow||dealing) return;
  var a=actor(); if(a<0) return;
  if(k==="stock"||k==="disc"){ submit({t:"draw",s:a,from:k==="stock"?"stock":"discard"}); return; }
  var i=+k.slice(1); if(!(i>=0)) return;
  if(G.ph==="peek"){ submit({t:"peek",s:a,i:i}); return; }
  if(G.ph==="place"){
    if(T.sel===i){ if(detail===0||onTV()){ confirmSel(); } else { T.sel=-1; Sound.sfx("click"); paintControls(); paintHits(); } }
    else selectCell(i);
  }
}
$("gfHits").addEventListener("pointerdown",function(e){ T.lastPT=e.pointerType||"mouse"; },true);
$("gfHits").addEventListener("click",function(e){ var b=e.target.closest?e.target.closest(".gf-hit"):null; if(!b) return; hitClick(b.getAttribute("data-k"),e.detail); });
$("gfGo").addEventListener("click",function(){
  if(!G||$("gfGo").disabled) return;
  if(G.over){ pressDeal(); return; }
  if(G.ph==="between"){ pressDeal(); return; }
  if(G.ph==="place"&&T.sel>=0) confirmSel();
});
$("gfSec").addEventListener("click",function(){ var a=actor(); if(a>=0&&G.ph==="place") submit({t:"discard",s:a}); });
$("gfFlip").addEventListener("click",function(){ var a=actor(); if(a>=0&&G.ph==="place"&&T.sel>=0) submit({t:"flip",s:a,i:T.sel}); });
$("gfCancel").addEventListener("click",function(){ var i=T.sel; T.sel=-1; paintControls(); paintHits(); Sound.sfx("click"); if(i>=0&&hitMap["c"+i]) focusTV(hitMap["c"+i]); });
function mainControl(){
  var a=actor();
  if(a>=0){
    if(G.ph==="draw") return hitMap.stock||hitMap.disc||$("menuBtn");
    if(G.ph==="place"){ if(T.sel>=0&&hitMap["c"+T.sel]) return hitMap["c"+T.sel]; var f=null, k; for(k in hitMap) if(/^c/.test(k)){ f=hitMap[k]; break; } return f||$("menuBtn"); }
    if(G.ph==="peek"){ var f2=null, k2; for(k2 in hitMap) if(/^c/.test(k2)){ f2=hitMap[k2]; break; } return f2||$("menuBtn"); }
  }
  if(G&&(G.ph==="between"||G.over)&&!busy){ if(ovShown&&!$("gfDeal").hidden) return $("gfDeal"); if(!$("gfGo").disabled) return $("gfGo"); }
  return $("menuBtn");
}
/* TV: the focus follows the turn (the stock, the first card to pick, the Deal button) unless the person is somewhere else */
function tvRefocus(){
  if(!onTV()||!G||setupShown()||modalOpen()) return;
  var a=E.turnOf(G), key=gen+"|"+G.hole+"|"+G.turns+"|"+a+"|"+G.ph+"|"+G.discard.length+"|"+G.pk.join(",");
  var fresh=T.fkey!==key; T.fkey=key;
  var af=document.activeElement, live=!!(af&&af!==document.body&&af.isConnected&&af.getAttribute("aria-disabled")!=="true"&&!af.disabled&&af.getClientRects().length);
  if(live&&!(fresh&&(af.id==="menuBtn"||af.id==="homeBtn"||$("gfMe").contains(af)||(af.classList&&af.classList.contains("gf-hit"))))) return;
  focusTV(mainControl());
}

/* ================= the hole-over scores ================= */
function closeOver(){ var el=$("gfOver"); if(el) el.classList.remove("is-on"); ovShown=false; dealPressed=false; }
function showHoleOver(instant){
  var rd=G.rd; if(!rd) return;
  var el=$("gfOver"), win=rd.winners, final=G.over, order=[], s, rows="", n=G.n;
  for(s=0;s<n;s++) order.push(s);
  order.sort(function(a,b){ return rd.scores[a]-rd.scores[b]||a-b; });
  var place=0, last=null;
  order.forEach(function(sd,ix){
    if(rd.scores[sd]!==last){ place=ix+1; last=rd.scores[sd]; }
    var isW=win.indexOf(sd)>=0, raw=rd.raw[sd], sc=rd.scores[sd], wasTxt=sc!==raw?"was "+num(raw):"hole", out=rd.out===sd;
    rows+='<li class="gf-or'+(isW?" is-win":"")+'" data-seat="'+(sd+1)+'" data-s="'+sd+'" aria-label="'+esc(nm(sd)+": hole score "+num(sc)+(sc!==raw?" (was "+num(raw)+")":"")+", total "+num(rd.tot[sd]))+'"><span class="gf-ok">'+place+'</span><span class="gf-on"><span class="bg-token" data-seat="'+(sd+1)+'" aria-hidden="true">'+tok(sd)+"</span><span>"+esc(nm(sd))+(out?"<small>went out</small>":"")+'</span></span><span class="gf-ov'+(isW?" is-low":"")+'">'+num(sc)+"<small>"+wasTxt+'</small></span><span class="gf-ov">'+num(rd.tot[sd])+"<small>total</small></span></li>";
  });
  $("gfOverL").innerHTML=rows;
  var low=num(rd.lowest!=null?rd.lowest:Math.min.apply(null,rd.scores));
  $("gfOverT").textContent="Hole "+rd.hole+" of "+G.o.holes+" is over";
  var why=rd.why==="out"?nm(rd.out)+(youish(rd.out)?" went out":" went out"):rd.why==="cap"?"The hole ran too long and was stopped":"The stock ran out, so the hole ended";
  $("gfOverS").textContent=(win.length>1?win.map(nm).join(" and ")+" tie with "+low:nm(win[0])+" "+(youish(win[0])?"scored":"scored")+" the least: "+low)+" · "+why;
  var btn=$("gfDeal"), msg;
  if(final){ msg=(G.winners.length>1?G.winners.map(nm).join(" and ")+" tie for the win with "+num(G.tot[G.winners[0]]):nm(G.winner)+(youish(G.winner)?" win the game with ":" wins the game with ")+num(G.tot[G.winner])); btn.hidden=false; btn.textContent="See the result"; }
  else { msg="Next: "+nm(G.nx)+" "+V(G.nx,"deals","deal")+" hole "+(G.hole+1); btn.hidden=false; btn.textContent="Deal hole "+(G.hole+1); }
  $("gfOverM").textContent=msg;
  el.classList.add("is-on"); ovShown=true; dealPressed=false;
  DT=rd.tot.slice(); renderRail(); renderSeats(); setStatus(); paintControls();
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
$("gfDeal").addEventListener("click",function(){ pressDeal(); });
$("gfLook").addEventListener("click",function(){ closeOver(); paintControls(); focusTV(mainControl()); });

/* ================= the computers' turns and the drive ================= */
function clearCpu(){ cpuTok++; cpuKey=""; stopDots(); }
function pickCpu(s){
  var m=null;
  try{ if(BR&&BR.decide) m=BR.decide(G,s); }catch(e){ m=null; }
  if(!m||!m.t||!legalHas(m)) m=E.defaultMove(G,s,{plain:true})||E.legal(G,s)[0];
  return m;
}
async function whilePaused(my,tok){ while(alive(my)&&tok===cpuTok&&setupShown()) await sleep(200); }
async function cpuTurn(my,s){
  var key=gen+":"+G.hole+":"+G.turns+":"+s+":"+G.ph+":"+G.from+":"+G.discard.length+":"+G.stock.length;
  if(cpuKey===key) return; cpuKey=key; var tok=++cpuTok;
  var f=speedFactor(), tf=1, drawing=G.ph==="draw"; try{ if(BR&&BR.think) tf=BR.think(G,s)||1; }catch(e){ tf=1; }
  startDots(s); sync();
  await sleep(Math.round(200*f));
  if(tok!==cpuTok||!alive(my)) return;
  await whilePaused(my,tok); if(tok!==cpuTok||!alive(my)) return;
  var t0=now(), m=pickCpu(s), dt=now()-t0;
  PAD.think.n++; PAD.think.max=Math.max(PAD.think.max,dt); PAD.think.ms.push(Math.round(dt)); if(PAD.think.ms.length>400) PAD.think.ms.shift();
  await sleep(Math.round((drawing?520:380)*tf*f)-dt-Math.round(200*f));
  await whilePaused(my,tok);
  if(tok!==cpuTok||!alive(my)) return;
  stopDots(); cpuKey="";
  act(m);
}
/* the computers that still have cards to turn up do it all at once (their flips are staggered), then the people */
async function peekBatch(my,seats){
  if(busy||!G||G.ph!=="peek") return;
  busy=true; clearTimeout(timer); clearCpu(); intent=null;
  var ev=[], guard=0;
  seats.forEach(function(s){ while(G.ph==="peek"&&G.pk[s]>0&&guard++<60){ var m=pickCpu(s), r=m?E.apply(G,m):{ok:false}; if(!r.ok) break; ev=ev.concat(r.ev); } });
  save(); paintControls(); paintHits();
  try{
    var steps=PB.stepsFor(DB,ev), f=speedFactor();
    await Promise.all(steps.map(function(st,k){ return sleep(Math.round(k*(steps.length>10?50:110)*f)).then(function(){ return my===gen?doStep(st):0; }); }));
    if(my===gen) verify("peek",ev);
  }catch(err){ try{ console.error(err); }catch(x){} }
  if(my!==gen) return;
  busy=false; logShown=G.log.slice(-6).map(function(e){ return e.t; });
  sync(); if(ui.needSync) relayoutSoon(false); drive();
}
function drive(){
  clearTimeout(timer);
  if(!G||busy||dealing||fpShow){ if(G) paintControls(); return; }
  var my=gen;
  if(G.over){ finishGame(); return; }
  if(setupShown()){ timer=setTimeout(function(){ if(my===gen) drive(); },300); barTitle(); return; }
  var s, a;
  if(G.ph==="between"){
    paintControls(); paintHits();
    if(nHumans()===0) timer=setTimeout(function(){ if(my===gen&&!busy&&!setupShown()&&G&&G.ph==="between") act({t:"deal",s:G.nx}); },dl(3200));
    else tvRefocus();
    return;
  }
  if(G.ph==="peek"){
    var cp=E.need(G).filter(function(x){ return !isHuman(x); });
    if(cp.length){ peekBatch(my,cp); return; }
    a=actor();
    if(a>=0&&intent&&intent.s===a&&legalHas(intent)){ var mi=intent; intent=null; act(mi); return; }
    intent=null; sync(); tvRefocus(); return;
  }
  s=E.turnOf(G); if(s<0) return;
  if(isHuman(s)){
    if(intent&&intent.s===s&&legalHas(intent)){ var m=intent; intent=null; act(m); return; }
    intent=null; sync(); tvRefocus();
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
  var ev=r.ev, ln=PB.lineFor(ev,nm,G.cols), line=null;
  try{ if(BR&&BR.react) line=BR.react(G,ev); }catch(x){ line=null; }
  T.sel=-1; if(m.t!=="peek"){ say=null; clearTimeout(sayT); clearTags(); }
  save();
  paintControls(); paintHits();
  try{
    if(m.t==="deal") await holeStart(ev,my);
    else {
      var steps=PB.stepsFor(DB,ev);
      for(i=0;i<steps.length;i++){ if(my!==gen) return true; await doStep(steps[i]); }
      verify("move",ev);
    }
  }catch(err){ try{ console.error(err); }catch(x){} }
  if(my!==gen) return true;
  dealing=false;
  if(ln&&m.t!=="peek") lastMsg=ln; logShown=G.log.slice(-6).map(function(e){ return e.t; });
  busy=false;
  if(line&&line.text&&m.t!=="peek"){ say=line; sayT=setTimeout(function(){ if(say===line){ say=null; if(G&&GEO) renderSeats(); } },dl(3800)); }
  if(G.ph==="between"||(G.over&&G.rd&&scored)) showHoleOver(false);
  sync(); if(ui.needSync) relayoutSoon(false); drive();
  return true;
}

/* ================= the deal: who deals (the first-player show), then the cards ================= */
function fpOpen(){ var B=BG(); return !!(B&&B.firstPlayer&&B.firstPlayer.isOpen&&B.firstPlayer.isOpen()); }
document.addEventListener("bgui:firstplayer",function(e){ if(e.detail&&e.detail.open===false) ui.fpClosedAt=Date.now(); });
document.addEventListener("click",function(e){   // the OK / tap that closes the show must not also press the control that gets the focus under it
  if(!ui.fpClosedAt||Date.now()-ui.fpClosedAt>450) return;
  var t=e.target&&e.target.closest?e.target.closest("#menuBtn, #homeBtn, #gfGo, #gfSec, #gfFlip, #gfCancel, #gfDeal, .gf-hit"):null;
  if(t){ e.preventDefault(); e.stopPropagation(); }
},true);
function firstShow(f){
  var B=BG();
  return B.firstPlayer({mode:"card",eyebrow:"Who deals?",title:f.title,
    players:G.players.map(function(p,s){ return {name:p.name,seat:s+1,token:initials(p.name)}; }),
    rounds:f.rounds,winner:f.dealer,
    face:function(v){ return C.faceHTML(v); },back:C.backHTML(),
    label:function(v){ return E.cardName(v); },
    result:function(){ return f.result; }
  });
}
/* the first hole of a game: the table is laid out, who deals is shown (a draw of cards), then the deal */
async function intro(my){
  await sleep(30);
  if(!alive(my)) return;
  dealing=true; fpShow=false; skipDeal=false; measureBar(); layoutTable(); clearPile(); clearCells();
  DB=PB.emptyPub(G,G.stock.length+G.n*G.cells+(G.o.start==="turn"?1:0)); DT=G.tot.slice(); buildStock(); sync(); calibrate();
  var B=BG(), f=E.firstPlayer(G);
  if(f.mode==="card"&&B&&B.firstPlayer&&luxe()){ fpShow=true; renderSeats(); setStatus(); paintControls(); try{ await firstShow(f); }catch(e){} fpShow=false; if(!alive(my)) return; }
  await holeStart(PB.inferStart(G),my);
  if(!alive(my)) return;
  dealing=false; logShown=G.log.slice(-6).map(function(e){ return e.t; });
  sync(); if(ui.needSync) relayoutSoon(false); clockOn(); save(); drive();
}
/* the device: scale the Brain's budgets once so Expert / Hard never freeze a slow phone */
function calibrate(){
  if(calibrated||!G) return 1; if(!BR||!BR.decide||!BR.setScale) return 1;
  if(!G.players.some(function(p){ return !p.human&&(p.skill==="hard"||p.skill==="expert"); })) return 1;
  calibrated=true;
  try{
    var G0=E.newGame(E.normalize(E.versionOpts("nine",{}),3),[{name:"a",skill:"expert"},{name:"b",skill:"expert"},{name:"c",skill:"expert"}],11), q, mv;
    for(q=0;q<12&&G0.ph==="peek";q++){ mv=E.defaultMove(G0,null,{plain:true}); if(!mv||!E.apply(G0,mv).ok) break; }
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
    var ordn=function(n){ return n+(n%10===1&&n!==11?"st":n%10===2&&n!==12?"nd":n%10===3&&n!==13?"rd":"th"); };
    G.players.forEach(function(p){ if(p.human) hum++; });
    var win=function(r){ return r.win; };
    Records.add({game:GAME, ver:G.o.version, vname:versionOf(G.o.version).name+(cfg.over&&Object.keys(cfg.over).length?" \u00b7 custom rules":"")+(G.players.some(function(p){ return !p.human&&p.skill==="expert"; })?" \u00b7 Expert computer":""), mode:hum>1?"hot":"solo", gid:ui.rid, mins:Math.round(playMs()/60000),
      players:rows.map(function(r,i){ var p=G.players[r.s], k=p.human?null:(p.skill||G.skill||"normal");
        return {name:r.name, cpu:!p.human, skill:k==="medium"?"normal":k, place:win(r)?1:i+1, text:(r.score<0?"\u2212"+(-r.score):String(r.score))+(r.score===1||r.score===-1?" point":" points")+(rows.filter(function(x){ return x.place===r.place; }).length>1?" (tied "+ordn(r.place)+")":""), score:r.score}; })});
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
  var w=G.winner, who=nm(w), you=youish(w), lo=num(G.tot[w]), hs=G.hs.length, hl=hs===1?"the one hole":hs+" holes";
  if(G.winners.length>1) return G.winners.map(nm).join(" and ")+" finish level on "+lo+" after "+hl+".";
  return who+(you?" finish":" finishes")+" with the lowest total, "+lo+", after "+hl+".";
}
function openWin(){
  var B=BG(); if(!B||!B.win||!G||!G.over||!luxe()) return;
  ui.winShown=gen; ui.result=false; clockOff();
  var w=G.winner, ms=playMs(), min=Math.round(ms/60000), single=nHumans()===1, rows=E.standings(G), cancels=0, outs=0, best=null;
  G.players.forEach(function(p){ cancels+=p.st.cancels|0; outs+=p.st.outs|0; });
  G.hs.forEach(function(h,hi){ h.forEach(function(v){ if(best===null||v<best) best=v; }); });
  $("winEyebrow").textContent="Game over · "+(min<1?"under a minute":min===1?"1 minute":min+" minutes");
  $("winTitle").textContent=G.winners.length>1?"A tie at the top":(isHuman(w)&&single)?"Victory":nm(w)+(youish(w)?" win":" wins");
  $("winSub").textContent=whyText();
  var many=rows.length>6;
  $("winList").innerHTML=rows.map(function(r){
    var lo=Math.min.apply(null,r.hole);
    return '<li class="'+(r.place===1?"is-lead":"")+'"><span class="gf-fk">'+r.place+'</span><span class="bg-token" data-seat="'+(r.s+1)+'" aria-hidden="true">'+esc(initials(r.name))+'</span><span class="gf-fn">'+esc(r.name)+'</span><span class="gf-fc">'+num(r.score)+(Math.abs(r.score)===1?" point":" points")+'</span>'+
      '<span class="gf-fh" aria-label="Score of each hole">'+r.hole.map(function(v){ return '<i class="'+(v===lo?"is-best":"")+'">'+num(v)+"</i>"; }).join("")+"</span></li>";
  }).join("");
  $("winFacts").innerHTML=PB.factsFor(G).map(function(t){ return "<li>"+esc(t)+"</li>"; }).join("");
  $("winStats").innerHTML='<li class="bg-stat"><b>'+G.hs.length+"</b><span>"+(G.hs.length===1?"hole":"holes")+'</span></li><li class="bg-stat"><b>'+(best===null?"-":num(best))+"</b><span>lowest hole</span></li>"+
    '<li class="bg-stat"><b>'+cancels+"</b><span>"+(cancels===1?"pair":"pairs")+' made</span></li><li class="bg-stat"><b>'+fmtTime(ms)+"</b><span>time</span></li>";
  $("winBox").classList.toggle("gf-many",many);
  B.win.open($("winBox"),{focus:"#winAgain"}); fitWin(); setTimeout(fitWin,120);
  if(B.celebrate&&(isHuman(w)||!nHumans())) B.celebrate();
  barTitle();
}
/* the Victory card is never taller than the screen: if the list of places would have to scroll, the extras go one by one (stat tiles, facts, a smaller medal, no medal) */
function fitWin(){
  var box=$("winBox"), list=$("winList"), card=box&&box.querySelector(".bg-win__card"), i, st=["gf-t1","gf-t2","gf-t3","gf-t4","gf-t5","gf-t6"];
  if(!box||!list||!card) return;
  st.forEach(function(c){ box.classList.remove(c); });
  function over(){ return list.scrollHeight>list.clientHeight+1||card.scrollHeight>card.clientHeight+1; }
  for(i=0;i<st.length&&over();i++) box.classList.add(st[i]);
}
function closeWin(){ var B=BG(); if(B&&B.win&&B.win.isOpen&&B.win.isOpen()) B.win.close($("winBox")); }
$("winAgain").addEventListener("click",function(){   // Play again: the deal passes to the left (no draw), the same setup
  closeWin(); Sound.skip();
  var prev=G?{dealer:G.dealer}:null;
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
  var t=document.activeElement, isHit=!!(t&&t.classList&&t.classList.contains("gf-hit"));
  if(e.key==="Escape"&&T.sel>=0){ var i=T.sel; T.sel=-1; paintControls(); paintHits(); if(hitMap["c"+i]) hitMap["c"+i].focus(); return; }
  if(isHit&&(e.key==="ArrowRight"||e.key==="ArrowLeft"||e.key==="ArrowUp"||e.key==="ArrowDown")){
    var list=[].slice.call($("gfHits").querySelectorAll(".gf-hit")), r0=t.getBoundingClientRect(), best=null, bd=1e9, dx=e.key==="ArrowRight"?1:e.key==="ArrowLeft"?-1:0, dy=e.key==="ArrowDown"?1:e.key==="ArrowUp"?-1:0;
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
  if(back&&(id==="gfGo"||id==="gfSec"||id==="gfFlip"||id==="gfCancel")){ e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); focusTV(back); }
},true);
document.addEventListener("keydown",function(e){
  var B=BG(); if(!B||!B.win||!B.win.isOpen||!B.win.isOpen()) return;
  if(e.key==="Escape"||e.key==="GoBack"||e.key==="BrowserBack"||e.keyCode===27||e.keyCode===4){ e.preventDefault(); closeWin(); }
});
$("gfTable").addEventListener("click",function(){ if(dealing) skipDeal=true; });
function backStep(){
  if(dealing&&!setupShown()&&!fpOpen()){ skipDeal=true; return "deal"; }
  if(!setupShown()){
    if(ovShown&&G&&!G.over){ $("gfLook").click(); return "look"; }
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
  var t=$("gfTable"); ui.needSync=false;
  if(!force&&GEO&&Math.abs(GEO.W-t.clientWidth)<1.5&&Math.abs(GEO.H-t.clientHeight)<1.5&&Math.abs(GEO.rem-remPx())<.2) return;
  repaintTable();
}
function relayoutSoon(force){ clearTimeout(rsz); rsz=setTimeout(function(){ relayout(force); },force?120:60); }
window.addEventListener("resize",function(){ relayoutSoon(true); var B=BG(); if(B&&B.win&&B.win.isOpen&&B.win.isOpen()) fitWin(); });
if(window.ResizeObserver){ var ro=new ResizeObserver(function(){ relayoutSoon(false); }); ro.observe($("gfTable")); }

document.addEventListener("DOMContentLoaded",function(){
  register();
  mountNames(); drawSeats();
  var B=BG();
  if(B&&B.stage) B.stage(GAME,{frames:"#gfTable"}); else Skins.apply(GAME);
  if(B&&B.back) B.back.on(backStep);
  else window.__tvBack=function(){
    if(window.Sound&&Sound.panelOpen&&Sound.panelOpen()){ Sound.closePanel(); return "panel"; }
    var r=backStep(); if(r) return r;
    location.href=$("homeBtn").getAttribute("href"); return "hub";
  };
  measureBar();
  if(!B||!B.effects) return;
  document.documentElement.classList.add("gf-luxe");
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
window.__golf={get G(){ return G; },cfg:cfg,act:act,drive:drive,startGame:startGame,intro:intro,submit:submit,
  sync:function(){ if(!busy&&!dealing) sync(); },
  rig:function(r){
    if(busy||dealing||fpShow||!G||G.over||G.ph==="between") return false;
    try{ E._rig(G,r); }catch(e){ PAD.rigError=String(e&&e.message||e); return false; }
    clearTimeout(timer); clearCpu(); intent=null; T.sel=-1; holdSeen=-1; lastMsg=null; DB=PB.publicOf(G); DT=G.tot.slice(); repaintTable();
    drive(); return true;
  },
  pub:function(){ return {DB:DB,real:PB.publicOf(G)}; },mismatches:function(){ return mism.n; },mismatchLog:function(){ return mism.log; },
  think:PAD.think,pad:PAD,
  geo:function(){ return GEO?{W:GEO.W,H:GEO.H,rem:GEO.rem,n:GEO.n,tpl:GEO.tpl,bad:GEO.bad,flow:GEO.flow,cwm:GEO.cwm,cwo:GEO.cwo,cwc:GEO.cwc,seats:GEO.seats.map(function(r){ return {x:r.x,y:r.y,w:r.w,h:r.h,me:!!r.me,cw:r.d.cwg}; })}:null; },
  state:function(){ return {busy:busy,dealing:dealing,fpShow:fpShow,intent:intent,gen:gen,ms:playMs(),winShown:ui.winShown,finished:ui.finished,sel:T.sel,actor:G?actor():-1,scored:scored,ovShown:ovShown,ph:G?G.ph:"",over:G?G.over:false,hole:G?G.hole:0,cur:G?G.cur:-1,thinking:thinking,base:base,hits:Object.keys(hitMap)}; },
  pressDeal:pressDeal,skipDeal:function(){ skipDeal=true; }};
})();
