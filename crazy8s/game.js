/* CRAZY 8s - the page controller: setup, the felt table, the private hand tray, the computers' turns, the round-over reveal, saves, TV and Victory.
   The rules live in engine.js (pure: no DOM, no clock), the computers in brain.js, the card art in cards.js and the table's words and geometry in board.js;
   this file drives and shows them.
   - The TABLE is always public: a ring of seat plates (a fan of card BACKS and a count for every seat), the discard pile, the stock, the suit in force.
     A computer's cards are never drawn face up during a round (only the round-over screen turns every hand up).
   - The TRAY under the table is the one private place: the hand of the person at the device. One person: always theirs. Two or more share the device:
     a hand-off sheet hides everything until the next person confirms, and between turns nobody's hand is in the page at all.
   - act(m): apply the move to the engine, save, then play the engine's events one by one (the table shows the steps, board.js stepsFor), check the shown
     table equals the engine's public state (verify), redraw, drive(). The person's Play during an animation is queued and played when the table is free.
   - The computers think on the main thread (like Mancala): Hard ~6-12 ms and Expert ~150-290 ms per move on a 4-core laptop; calibrate() scales Expert's
     budget on a slower device. */
(function(){
"use strict";
var C8=window.Crazy8s, E=C8.Engine, C=C8.Cards, BR=C8.Brain, PB=C8.Board;
var $=function(id){ return document.getElementById(id); };
var GAME="crazy8s";
function turbo(){ var t=+window.__czTurbo; return t>0?t:1; }                 // tests only: scales every animation and pause
function speedFactor(){ return (({slow:1.75,fast:0.5})[window.bgGameSpeed]||1)*turbo(); }
function sp(ms){ return Math.max(turbo()<1?16:120,Math.round(ms*speedFactor())); }   // an animation: never under 120 ms (a test turbo may go under)
function dl(ms){ return Math.round(ms*speedFactor()); }                       // a pause
function sleep(ms){ return new Promise(function(r){ setTimeout(r,Math.max(0,ms)); }); }
function normSpeed(v){ return v==="slow"||v==="fast"?v:"medium"; }
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function BG(){ return window.BGUI||null; }
function luxe(){ var B=BG(); return !!(B&&B.sheet&&B.effects&&document.documentElement.classList.contains("cz-luxe")); }
function onTV(){ return document.documentElement.hasAttribute("data-tv"); }
function icon(n){ var B=BG(); return B&&B.icon?B.icon(n):""; }
function reduced(){ var B=BG(); return document.documentElement.getAttribute("data-motion")==="reduce"||document.documentElement.getAttribute("data-effects")==="reduced"||!!(B&&B.reducedMotion&&B.reducedMotion())||!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches); }
function remPx(){ return parseFloat(getComputedStyle(document.documentElement).fontSize)||16; }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function plural(n,w){ return n+" "+w+(n===1?"":"s"); }
function now(){ return (window.performance&&performance.now)?performance.now():Date.now(); }
function initials(name){ var t=String(name||"").trim(); return t?t.charAt(0).toUpperCase():"?"; }
var SN=PB.SN;

/* ================= registration: the new-game hooks ================= */
var GLYPHS={
  crazy8sfan:'<path d="M9.96 4.6L2.65 7.84L7.53 18.8L11.6 17"/><path d="M14.04 4.6L21.35 7.84L16.47 18.8L12.4 17"/><rect x="8" y="5" width="8" height="12" rx="1.6"/><circle cx="12" cy="9" r="1.35"/><circle cx="12" cy="12.6" r="1.75"/>',
  c8eight:'<circle cx="12" cy="7.5" r="3.6"/><circle cx="12" cy="16.2" r="4.6"/>',
  c8diamond:'<path d="M12 3L19 12L12 21L5 12Z"/><circle cx="12" cy="9.4" r="1.3"/><circle cx="12" cy="13.4" r="1.7"/>'
};
var registered=false;
function register(){
  var B=BG(); if(!B||registered) return; registered=true;
  if(B.icon&&B.icon.add){ Object.keys(GLYPHS).forEach(function(k){ B.icon.add(k,GLYPHS[k]); }); if(B.icon.seal&&B.icon.seal.set) B.icon.seal.set(GAME,"crazy8sfan"); }
  if(B.stage&&B.stage.register) B.stage.register(GAME,{motifs:["crazy8sfan","c8eight","c8diamond","cards"]});
}
/* the music: this game's own style is in music.js (one copy for this page and the Party TV) */

/* ================= state ================= */
var ROLES=["you","friend","cpu"], SKILLS=["easy","medium","hard","expert"], SKILLNAME={easy:"Easy",medium:"Medium",hard:"Hard",expert:"Expert"};
var cfg={version:"classic",over:{},n:3,roles:["you","cpu","cpu","cpu","cpu","cpu","cpu","cpu"],skills:["medium","medium","medium","medium","medium","medium","medium","medium"],dealer:"draw",speed:"medium"};
var G=null, gen=0, timer=null, busy=false, intent=null, cpuTok=0, cpuKey="", handoffOk=-1;
var ui={rulesOpen:false,result:false,winShown:-1,finished:-1,cont:false,fpClosedAt:0,hoKey:"",needSync:false,say:null};
var stats={ms:0}, clock0=0;
var T={sel:-1,sx:-1,armed:"",armT:0,fresh:[],lastPT:"mouse"};
var PAD={think:{n:0,max:0,ms:[]}};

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
function drawVersions(){
  var vs=$("versions");
  if(!vs.querySelector(".bg-version")){
    vs.innerHTML=E.VERSIONS.map(function(v){ return '<button type="button" class="bg-version" role="radio" data-value="'+v.id+'" data-v="'+v.id+'" aria-checked="false"><span class="bg-version__title">'+esc(v.id==="power"?"Power cards":"Classic")+'</span><span class="bg-version__meta">'+esc(v.tag)+'</span></button>'; }).join("");
    vs.querySelectorAll(".bg-version").forEach(function(d){ d.addEventListener("click",function(){ if(cfg.version!==d.dataset.v){ cfg.version=d.dataset.v; var t=cfg.over.target; cfg.over={}; if(t!=null) cfg.over.target=t; } drawSetup(); }); });
  }
  vs.querySelectorAll(".bg-version[data-v]").forEach(function(d){ var on=cfg.version===d.dataset.v; d.classList.toggle("on",on); d.setAttribute("aria-checked",String(on)); });
  var v=versionOf(cfg.version);
  $("versionDesc").innerHTML="<b>"+esc(v.name)+".</b> "+esc(v.id==="power"?"Classic plus three power cards: a Queen skips the next player, an Ace reverses the direction, a Two makes the next player draw (or stack another Two).":"The standard game: match the suit or the rank of the top card, and an 8 is wild. If you cannot play you draw.");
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
      return '<li class="cz-srow" data-i="'+i+'"><span class="bg-token" data-seat="'+(i+1)+'" aria-hidden="true">'+esc(initials(lab))+'</span><span class="cz-slab">Seat '+(i+1)+"<small>"+esc(cpu?"Computer · "+SKILLNAME[cfg.skills[i]]:lab+(r==="friend"?" · a friend on this "+(tv?"TV":"device"):""))+"</small></span>"+
        '<div class="bg-seg bg-seg--text" role="group" aria-label="Seat '+(i+1)+' is">'+ROLES.map(function(x){ var on=r===x; return '<button type="button" data-r="'+x+'" data-fk="r'+i+x+'" class="'+(on?"on":"")+'" aria-pressed="'+on+'">'+(x==="you"?"You":x==="friend"?"Friend":"Computer")+"</button>"; }).join("")+"</div>"+
        '<label class="cz-skill"'+(cpu?"":" hidden")+"><span>Skill</span><select class=\"bg-select\" data-fk=\"s"+i+'" data-s="'+i+'" aria-label="Seat '+(i+1)+' computer skill">'+SKILLS.map(function(k){ return '<option value="'+k+'"'+(cfg.skills[i]===k?" selected":"")+">"+SKILLNAME[k]+"</option>"; }).join("")+"</select></label></li>";
    }).join("");
    list.querySelectorAll(".cz-srow").forEach(function(li){
      var i=+li.dataset.i;
      li.querySelectorAll("button[data-r]").forEach(function(b){ b.addEventListener("click",function(){ cfg.roles[i]=b.dataset.r; drawSetup(); }); });
      var sel=li.querySelector("select"); if(sel) sel.addEventListener("change",function(){ cfg.skills[i]=sel.value; drawSetup(); });
    });
  });
  $("seatTokens").innerHTML=labels.map(function(x,i){ return '<span class="bg-token" data-seat="'+(i+1)+'" aria-hidden="true">'+esc(initials(x))+"</span>"; }).join("");
  var o=curOpts();
  $("seatHead").textContent=n+" at the table"+(nh===0?" · watch mode":nh>1?" · "+nh+" share this "+(tv?"TV":"device"):"");
  $("seatNote").textContent=E.dealCount(o,n)+" cards each · "+plural(E.deckCount(o,n),"deck")+(nh>1?" · a hand-off screen hides the cards between turns":"");
  $("seatDesc").textContent="2 to 8 players. Each seat is you, a friend on this "+(tv?"TV":"device")+", or a computer. 0 people = watch the computers play.";
  drawDealSel();
  syncStart();
}
var TLAB={round:"1 round",100:"100",200:"200"};
function drawMatch(){
  var o=curOpts(), n=cfg.n, seg=$("targetSeg"), row=E.HOUSE.filter(function(h){ return h[0]==="target"; })[0], ch=row?row[3]:[];
  seg.innerHTML=ch.map(function(c){ var v=c[0], on=String(o.target)===String(v), full=v==="round"?"One round":(v==="50n"?50*n:v)+" points"; return '<button type="button" data-t="'+esc(v)+'" class="'+(on?"on":"")+'" aria-pressed="'+on+'" aria-label="'+esc(full)+'">'+esc(v==="50n"?String(50*n):TLAB[v]||c[1])+"</button>"; }).join("");
  seg.querySelectorAll("button").forEach(function(b){ b.addEventListener("click",function(){ var m=ch.filter(function(c){ return String(c[0])===b.dataset.t; })[0]; cfg.over.target=m?m[0]:"50n"; drawSetup(); }); });
  var T2=E.targetOf(o,n), pen=o.scoring==="penalty";
  $("targetDesc").textContent=o.target==="round"?"A single round: whoever goes out wins the match.":(pen?"The match ends when somebody reaches "+T2+" points; the lowest total wins.":"First to "+T2+" points wins the match (50 a player: "+(50*n)+" with "+n+" players).");
}
function drawDealSel(){
  var sel=$("dealSel"), labels=seatLabels(), cur=cfg.dealer, i, h='<option value="draw">Draw a card (the lowest card deals)</option>';
  if(cur!=="draw"&&(+cur<0||+cur>=cfg.n)){ cur="draw"; cfg.dealer="draw"; }
  for(i=0;i<cfg.n;i++) h+='<option value="'+i+'">Seat '+(i+1)+': '+esc(labels[i])+' deals first</option>';
  sel.innerHTML=h; sel.value=String(cur);
  if(!sel._w){ sel._w=1; sel.addEventListener("change",function(){ cfg.dealer=sel.value; syncStart(); }); }
}
/* the rows on show: the engine's houseRows without the rows normalize() would undo, and without "Play to" (it is under Match) */
function noopRow(h,o,n){
  if(h[2]!=="bool") return false;
  var key=h[0], a=JSON.parse(JSON.stringify(o)), b=JSON.parse(JSON.stringify(o));
  a[key]=true; b[key]=false; E.normalize(a,n); E.normalize(b,n);
  return a[key]===b[key];
}
function houseList(o,n){ return E.houseRows(o.version,n,o).filter(function(h){ return h[0]!=="target"&&!noopRow(h,o,n); }); }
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
  var o=curOpts(), n=cfg.n, per=E.dealCount(o,n), power=o.version==="power", L=[];
  L.push("<b>Deal:</b> "+per+" cards each; the top card of the pile starts the game. The player after the dealer goes first.");
  L.push("<b>Play</b> a card of the <b>same suit or the same rank</b> as the top card of the pile.");
  L.push("<b>An 8 is wild:</b> play it any time"+(o.eightOut?"":" (but not as your last card)")+" and <b>name the next suit</b>.");
  if(power){
    L.push("<b>Queen:</b> the next player misses a turn. <b>Ace:</b> the direction reverses"+(n>2?"":" (no effect with two players)")+".");
    L.push(o.stack?"<b>Two:</b> the next player plays another Two or draws two for each Two in the run (Twos stack).":"<b>Two:</b> the next player draws two cards and misses a turn.");
  }
  L.push({until:"<b>Cannot play?</b> Draw cards until you can play one.",one:"<b>Cannot play?</b> Draw one card, then play it or pass.",three:"<b>Cannot play?</b> Draw up to three cards, then play or pass.",five:"<b>Cannot play?</b> Draw up to five cards, then play or pass."}[o.draw]);
  L.push("<b>Going out:</b> the first player with no cards wins the round and "+(o.scoring==="penalty"?"the others add the points left in their own hand (lowest total wins).":"scores the points left in the other hands.")+" 8 = 50, K Q J 10 = 10, Ace = 1, the rest their number.");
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
function subParts(parts){ return parts.map(function(s,i){ return '<span class="cz-nw">'+esc(s)+(i<parts.length-1?" ·":"")+"</span>"; }).join(" "); }
function syncStart(){
  var rb=$("resumeBtn"), sb=$("startBtn"), resumable=rb.style.display!=="none";
  $("startLabel").textContent=resumable?"New game":"Start Crazy 8s";
  var parts=[cfg.n+" players",cfg.version==="power"?"Power":"Classic"];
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
  $("resumeLabel").textContent="See the result"; $("resumeSub").textContent=G.winner>=0?nm(G.winner)+(nm(G.winner)==="You"?" win":" wins"):"A tie";
  saveBar.refresh(); syncStart(); barTitle();
}
function showSetup(on,resume){
  var s=$("setup"), b=document.body, se=document.scrollingElement||document.documentElement, y=se.scrollTop;
  if(on){ clockOff(); if(G&&nHumans()>1) handoffOk=-1; }   // sharing a device: the cards are hidden again behind the Menu
  s.style.display=on?"":"none";
  b.classList.toggle("cz-in-setup",on); b.classList.toggle("bg-app--scene",on); b.classList.toggle("bg-app--felt",!on);
  $("menuBtn").hidden=on;
  if(on){ closeSheets(); closeWin(); syncStart(); }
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
  var t=paused()?"Paused":setupShown()?(liveGame()?"Game in progress":(ui.result?"Game over":"New game")):(!G?"New game":G.over?"Game over":dealing?"The deal":"Round "+G.round);
  if(e.textContent!==t) e.textContent=t;
}
/* the game screen is a fixed-height grid under the top bar: tell the CSS how tall the bar is */
function measureBar(){ var bar=document.querySelector(".bg-topbar"); if(!bar) return; var h=Math.ceil(bar.getBoundingClientRect().height); if(h>0) document.documentElement.style.setProperty("--cz-bar",h+"px"); }

/* ================= saving ================= */
function pack(){ if(!G) return null; return {G:JSON.parse(JSON.stringify(G)),cfg:JSON.parse(JSON.stringify(cfg)),stats:{ms:Math.round(playMs())}}; }
function save(){ if(!G) return; if(G.over){ Saves.del(GAME,"auto"); return; } var pk=pack(); if(pk) Saves.auto(GAME,pk); }
function loadSaved(d){
  if(!d||!d.G||d.G.id!=="crazy8s"||d.G.v!==E.VER) throw new Error("not a Crazy 8s save");
  var bad=E.check(d.G); if(bad.length) throw new Error("save fails its check: "+bad[0]);
  gen++; clearTimeout(timer); clearCpu(); busy=false; intent=null; handoffOk=-1;
  G=d.G; var c=d.cfg||{}; applyCfg(c);
  stats={ms:Math.max(0,+((d.stats||{}).ms)||0)}; clock0=0;
  ui.winShown=-1; ui.result=false; ui.finished=-1; ui.rid=G.over?"":recId(); ui.hoKey=""; T.sel=-1; T.sx=-1; T.fresh=[]; fpShow=false; dealing=false;
  closeSheets(); closeWin();
  startUI(); showSetup(false); drawSetup(); clockOn(); armBack(); repaintTable(); sync(); if(G.ph==="between"||(G.over&&G.rd)) showRoundOver(true); calibrate(); drive();
}
function applyCfg(s){
  s=s||{}; cfg.version=versionOf(s.version).id; cfg.over=(s.over&&typeof s.over==="object")?s.over:{}; cfg.n=clamp((s.n|0)||3,E.MINP||2,E.MAXP||8);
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
  var d=a&&a.data; if(!d||!d.G||d.G.over||d.G.id!=="crazy8s") return false;
  ui.cont=true; $("resumeBtn").style.display="block"; $("resumeLabel").textContent="Continue";
  $("resumeSub").textContent="Round "+(+d.G.round||1)+" · "+d.G.n+" players"+(Saves.when&&a.ts?" · "+Saves.when(a.ts):"");
  syncStart(); return true;
}
$("startBtn").addEventListener("click",function(){ Sound.skip(); closeSheets(); closeWin(); startGame(null); showSetup(false); armBack(); intro(gen); });

/* ================= a new game ================= */
function startGame(prev){
  gen++; clearTimeout(timer); clearCpu(); fixRoles(); busy=false; intent=null; handoffOk=-1;
  var n=cfg.n, hs=humanSeatsCfg(), hn=(humanNames(hs.length)||[]).slice(), i, players=[], cn;
  for(i=hn.length;i<hs.length;i++) hn.push(hs.length===1?"You":"Player "+(i+1));
  cn=cpuNames(n-hs.length,hn);
  var hk=0, ck=0;
  for(i=0;i<n;i++){ var h=cfg.roles[i]!=="cpu"; players.push({name:h?hn[hk++]:cn[ck++],human:h,skill:h?null:cfg.skills[i],color:i+1}); }
  if(!prev&&cfg.dealer!=="draw"&&+cfg.dealer>=0&&+cfg.dealer<n) prev={dealer:(+cfg.dealer-1+n)%n};
  G=E.newGame(curOpts(),players,null,prev||null);
  stats={ms:0}; clock0=0; ui.winShown=-1; ui.result=false; ui.finished=-1; ui.rid=recId(); ui.hoKey=""; ui.say=null; T.sel=-1; T.sx=-1; T.fresh=[]; T.armed="";
  fpShow=false; dealing=true; ROUND=null; lastMsg=null; logShown=[];
  startUI(); save();
}
function startUI(){
  Sound.music(GAME);
  C.injectCSS();
  buildTable();
}

/* ================= the table: seats, geometry, cards ================= */
var seatEls=[], railEls=[], pile=[], stockEl=null, stockUnder=[], stockNEl=null, zTop=40, bannerTok=0, GEO=null, flyEls=[], base=0;
var DB=null, DT=[], tags={}, tagT={}, say=null, sayT=0, thinking=-1, dots=0, dotsT=0, holdChip=false, fpShow=false, dealing=false, ROUND=null, lastMsg=null, logShown=[];
var skipDeal=false, dealTok=0, lastTurn=-2, calibrated=false, mism={n:0,log:[]};
var ZERO={x:0,y:0,r:0,k:1}, UNDER=[{dx:0,dy:0,r:0},{dx:-.08,dy:.035,r:-7},{dx:.07,dy:.06,r:6}];   // the discard pile: the top card and two under it (all public)
function calm(){ return reduced()||!Element.prototype.animate; }
function wait(ms){ return sleep(reduced()?Math.round(Math.min(ms,500)*.5*speedFactor()):dl(ms)); }

function T2(p){ return "translate("+p.x.toFixed(1)+"px,"+p.y.toFixed(1)+"px) rotate("+(p.r||0)+"deg) scale("+(p.k==null?1:p.k)+")"; }
function place(el,p){ el._p=p; el.style.transform=T2(p); }
function move(el,p,ms,o){
  o=o||{}; var from=el._p||p; place(el,p);
  if(o.front) el.style.zIndex=++zTop;
  if(calm()||!el.animate||!ms) return Promise.resolve();
  var kf=[{transform:T2(from)},{transform:T2(p)}];
  if(o.lift){ var m={x:(from.x+p.x)/2,y:(from.y+p.y)/2-(GEO?GEO.ch*.14:10),r:p.r,k:(p.k==null?1:p.k)*1.08}; kf=[{transform:T2(from)},{transform:T2(m),offset:.5},{transform:T2(p)}]; }
  try{ return el.animate(kf,{duration:ms,delay:o.delay||0,easing:"cubic-bezier(.22,.7,.2,1)",fill:"backwards"}).finished.then(function(){},function(){}); }catch(e){ return Promise.resolve(); }
}
function flipUp(el,id,ms){
  if(id!=null) C.setFace(el,id);
  el.classList.add("is-up");
  if(calm()||!el.animate) return Promise.resolve();
  try{ return el.firstElementChild.animate([{transform:"rotateY(180deg)"},{transform:"rotateY(0deg)"}],{duration:ms,easing:"cubic-bezier(.3,.6,.25,1)"}).finished.then(function(){},function(){}); }catch(e){ return Promise.resolve(); }
}
function flipDown(el,ms){
  el.classList.remove("is-up");
  if(calm()||!el.animate) return Promise.resolve();
  try{ return el.firstElementChild.animate([{transform:"rotateY(0deg)"},{transform:"rotateY(180deg)"}],{duration:ms,easing:"ease-in-out"}).finished.then(function(){},function(){}); }catch(e){ return Promise.resolve(); }
}
function newCard(id,up,pose){ var el=C.tableCard(id,up); el.style.zIndex=++zTop; $("czCards").appendChild(el); place(el,pose); return el; }
function pos(s){ return (s-base+G.n)%G.n; }
function seatPose(s){   // where a card leaves a hand / arrives: the middle of that seat's fan of backs
  if(!GEO||!seatEls[s]) return ZERO;
  var fan=seatEls[s].querySelector(".cz-fan"), r=fan.getBoundingClientRect(), tr=$("czTable").getBoundingClientRect(), k=r.height/GEO.ch;
  return {x:r.left-tr.left+r.width/2-GEO.cw/2,y:r.top-tr.top+r.height/2-GEO.ch/2,r:0,k:k};
}
function topPose(i){ var u=UNDER[i||0], p=GEO?GEO.pTop:ZERO; return {x:p.x+u.dx*(GEO?GEO.cw:0),y:p.y+u.dy*(GEO?GEO.cw:0),r:u.r,k:1}; }

function buildTable(){
  var box=$("czSeats"); box.innerHTML=""; seatEls=[]; $("czCards").innerHTML=""; pile=[]; stockEl=null; stockUnder=[]; stockNEl=null; flyEls=[]; zTop=40; GEO=null;
  var hs=humanSeats(); base=hs.length===1?hs[0]:0;
  G.players.forEach(function(p,s){
    var el=document.createElement("div"); el.className="cz-seat"; el.setAttribute("data-s",s); el.setAttribute("data-seat",String(s+1));
    el.innerHTML='<span class="cz-fan" aria-hidden="true" style="--k:1"></span><span class="cz-who"><span class="cz-nm"><span class="cz-name"></span><span class="cz-cpu"></span></span><span class="cz-sub"></span></span><span class="bg-token cz-tkm" data-seat="'+(s+1)+'" aria-hidden="true"></span>';
    box.appendChild(el); seatEls.push(el);
  });
  var rail=$("czRail"); rail.innerHTML='<li class="cz-rt" id="czRt" aria-hidden="true"></li>'; railEls=[];
  G.players.forEach(function(p,s){
    var li=document.createElement("li"); li.setAttribute("data-s",s); li.setAttribute("data-seat",String(s+1));
    li.innerHTML='<span class="cz-rk"></span><span class="bg-token" data-seat="'+(s+1)+'" aria-hidden="true"></span><span class="cz-rnm"></span><span class="cz-rv"></span><span class="cz-bar" aria-hidden="true"><i></i></span>';
    rail.appendChild(li); railEls.push(li);
  });
  var v=versionOf(G.o.version), tg=E.targetOf(G.o,G.n);
  $("czVer").textContent=v.id==="power"?"Power cards":"Classic";
  $("czTgt").textContent=tg?"Play to "+tg:"One round";
  $("czRt").textContent=tg?"To "+tg:"One round";
  $("czMe").hidden=nHumans()===0;
  DB=PB.publicOf(G); DT=G.tot.slice(); tags={}; say=null; thinking=-1; holdChip=false; ROUND=null;
  names();
  $("hintOk").textContent="Select"; $("hintBack").textContent="Menu";
}

/* ---------- the geometry: a ring of seat plates (the person at the device at the bottom), the biggest middle that fits ---------- */
function layoutTable(){
  var t=$("czTable"), Wd=t.clientWidth, Ht=t.clientHeight;
  if(!G||!Wd||!Ht||!seatEls.length) return false;
  var rem=remPx(), n=G.n; GEO=PB.layout(n,Wd,Ht,rem,onTV()?{hi:8.6,good:5.6}:{hi:7.4,good:4.8});   // the piles as big as the table allows
  seatEls.forEach(function(el,s){
    var r=GEO.rects[pos(s)]; el.style.left=Math.round(r.x)+"px"; el.style.top=Math.round(r.y)+"px"; el.style.width=r.w+"px"; el.style.height=r.h+"px";
    el.style.setProperty("--sw",((r.h-rem*.6)/1.42).toFixed(1)+"px"); el.classList.toggle("is-mini",GEO.mini);
    var fan=el.querySelector(".cz-fan"); if(fan) fan._c=-1; el._kfit=0;
  });
  $("czCards").style.setProperty("--cw",GEO.cw+"px");
  var ls=$("czLblS"), ld=$("czLblD"), ch=$("czChips"), bn=$("czBanner");
  ls.style.left=Math.round(GEO.pStock.x+GEO.cw/2)+"px"; ls.style.top=Math.round(GEO.y0)+"px";
  ld.style.left=Math.round(GEO.pTop.x+GEO.cw/2)+"px"; ld.style.top=Math.round(GEO.y0)+"px";
  ch.style.left=Math.round(GEO.cx)+"px"; ch.style.top=Math.round(GEO.chipY)+"px"; ch.style.maxWidth=Math.round(GEO.chipW||GEO.W-8)+"px"; t.classList.toggle("is-tight",!!GEO.tight); t.classList.toggle("is-nolbl",GEO.tight===2||!GEO.ok);
  bn.style.left=Math.round(GEO.cx)+"px"; bn.style.top=Math.round(GEO.banY)+"px"; bn.style.maxWidth=GEO.banW+"px"; bn.style.setProperty("--bw",GEO.banW+"px");
  sizeRail();
  return true;
}
/* the rail's rows share what the chips, the status line and the log leave of the side column (8 players still fit) */
function sizeRail(){
  var rail=$("czRail"); if(!rail||!rail.parentNode) return;
  if(getComputedStyle(rail).flexDirection!=="column"){ rail.style.removeProperty("--rh"); return; }
  var rem=remPx(), side=rail.parentNode, A=side.getBoundingClientRect(), others=0, k=0, n=G?G.n:2;
  [].forEach.call(side.children,function(ch){ k++; if(ch!==rail) others+=ch.getBoundingClientRect().height; });
  var room=(A.height-others-(k-1)*rem*.75-rem*1.1-(n-1)*rem*.2)/n, v=Math.floor(clamp(room,rem*1.7,rem*2.8))+"px";
  if(rail.style.getPropertyValue("--rh")!==v) rail.style.setProperty("--rh",v);
}

/* ---------- the seats: a fan of card BACKS and a count (a hand is never drawn on the table) ---------- */
function tok(s){ return esc(initials(G.players[s].name)); }
function names(){
  var B=BG();
  G.players.forEach(function(p,s){
    var el=seatEls[s], li=railEls[s], cpu=!p.human;
    if(el){ el.querySelectorAll(".bg-token").forEach(function(t){ t.innerHTML=tok(s); }); el.querySelector(".cz-name").textContent=p.name; el.querySelector(".cz-cpu").innerHTML=cpu&&B&&B.icon?B.icon("cpu"):""; }
    if(li){ li.querySelector(".bg-token").innerHTML=tok(s); li.querySelector(".cz-rnm").innerHTML=esc(p.name)+(cpu&&B&&B.icon?B.icon("cpu"):""); }
  });
}
function turnSeat(){ if(!G||G.over||dealing||fpShow||G.ph==="between") return -1; return busy?DB.cur:E.turnOf(G); }
function youish(s){ return nm(s)==="You"; }
function poss(s){ return youish(s)?"Your turn":nm(s)+"\u2019s turn"; }
function V(s,one,many){ return PB.vb(nm(s),one,many); }
function subText(s){
  if(G.over||fpShow) return "";
  if(tags[s]) return tags[s];
  if(say&&say.s===s) return "“"+say.text+"”";
  if(dealing) return s===G.dealer?"Dealer":"";
  if(!busy&&G.ph==="between") return s===G.nx?"Deals next":"";
  if(DB.cnt[s]===1) return "Last card!";
  var cur=turnSeat();
  if(cur===s&&!busy){
    if(thinking===s) return "Thinking"+".....".slice(0,dots%4);
    if(G.ph==="name") return "Names the suit";
    if(DB.pend>0) return "Draw "+DB.pend+" or a Two";
    return isHuman(s)&&youish(s)?"Your turn":"Plays next";
  }
  return s===G.dealer&&G.turns===0?"Dealer":"";
}
function paintFan(s,raw){
  var el=seatEls[s]; if(!el) return;
  var fan=el.querySelector(".cz-fan"), cnt=DB.cnt[s], kmax=GEO?GEO.kmax:4, k=Math.max(1,Math.min(cnt,kmax,el._kfit||99));
  if(fan._c===cnt&&fan._k===k) return; fan._c=cnt; fan._k=k;
  var h="", i; for(i=0;i<k;i++) h+=C.backHTML({attrs:'style="--i:'+i+'"'});
  fan.style.setProperty("--k",k); fan.classList.toggle("is-empty",cnt===0); fan.classList.toggle("is-pre",cnt===0&&(dealing||fpShow));
  fan.innerHTML=h+'<b class="cz-n" data-n="'+cnt+'">'+cnt+"</b>";
  if(!raw) fitSeat(s);   // also while the cards are dealt: the name stays whole
}
/* the whole name on a seat plate (never "Sa..."): fewer backs in its fan until the name and the line under it fit (the badge still counts the cards) */
function fitSeat(s){
  var el=seatEls[s], fan=el&&el.querySelector(".cz-fan"); if(!fan) return;
  var over=function(){ return [].some.call(el.querySelectorAll(".cz-name,.cz-sub"),function(t){ return t.textContent&&t.clientWidth>0&&t.scrollWidth>t.clientWidth+1; }); };
  if(!el.clientWidth) return;   // not laid out yet (the deal can start before the table is drawn)
  el.classList.remove("is-long");
  while(fan._k>1&&over()){ el._kfit=fan._k-1; fan._c=-1; paintFan(s,1); }
  var nm=el.querySelector(".cz-name"); if(nm.clientWidth>0&&nm.scrollWidth>nm.clientWidth+1) el.classList.add("is-long");   // a long name ("Elizabeth"): the robot mark makes room (the scores beside the table still show it)
}
function bumpCount(s){ var el=seatEls[s]&&seatEls[s].querySelector(".cz-n"); if(!el||calm()||!el.animate) return; try{ el.animate([{transform:"scale(1)"},{transform:"scale(1.35)",offset:.4},{transform:"scale(1)"}],{duration:sp(300),easing:"ease-out"}); }catch(e){} }
function renderSeats(){
  var cur=turnSeat();
  G.players.forEach(function(p,s){
    var el=seatEls[s]; if(!el) return;
    paintFan(s);
    var sub=subText(s); el.querySelector(".cz-sub").textContent=sub; fitSeat(s);
    var winner=!!(ROUND&&ROUND.on&&ROUND.winners.indexOf(s)>=0), last=DB.cnt[s]===1&&!G.over&&!dealing&&!fpShow&&!winner&&!(ROUND&&ROUND.on);
    el.classList.toggle("is-turn",cur===s&&!(ROUND&&ROUND.on));
    el.classList.toggle("is-last",last);
    el.classList.toggle("is-win",winner||!!(G.over&&G.winners.indexOf(s)>=0&&ROUND&&ROUND.on));
    el.classList.toggle("is-bad",!!tags[s]&&/^Draws|^Misses|^Skipped|^Draw /.test(tags[s]));
    el.classList.toggle("is-dealer",s===G.dealer&&!G.over&&!fpShow);
    el.setAttribute("aria-label",p.name+", "+plural(DB.cnt[s],"card")+(sub?", "+sub:""));
  });
}
function tag(s,text,ms,my){ tags[s]=text; clearTimeout(tagT[s]); tagT[s]=setTimeout(function(){ if(tags[s]===text){ delete tags[s]; if(G&&(!my||my===gen)) renderSeats(); } },dl(ms||1800)); renderSeats(); }
function clearTags(){ tags={}; Object.keys(tagT).forEach(function(k){ clearTimeout(tagT[k]); }); tagT={}; }
/* ---------- the match score rail ---------- */
function railRows(){
  var win=G.o.scoring==="winner", rows=G.players.map(function(p,s){ return {s:s,t:DT[s]}; });
  rows.sort(function(a,b){ return (win?b.t-a.t:a.t-b.t)||a.s-b.s; });
  rows.forEach(function(r,i){ r.place=(i>0&&rows[i-1].t===r.t)?rows[i-1].place:i+1; });
  return rows;
}
function renderRail(){
  if(!G||!railEls.length) return;
  var rows=railRows(), ul=$("czRail"), B=BG(), before=railEls.map(function(li){ return li.getBoundingClientRect(); }), moved=false, cur=turnSeat(), tg=E.targetOf(G.o,G.n), top=Math.max.apply(null,DT.concat([1]));
  rows.forEach(function(r,i){
    var li=railEls[r.s];
    li.querySelector(".cz-rk").textContent=String(r.place);
    li.querySelector(".cz-rv").textContent=String(r.t);
    li.querySelector(".cz-bar > i").style.transform="scaleX("+Math.min(1,r.t/(tg||top)).toFixed(3)+")";
    li.classList.toggle("is-turn",cur===r.s);
    li.setAttribute("aria-label",r.place+": "+G.players[r.s].name+", "+plural(r.t,"point"));
    if(ul.children[i+1]!==li){ ul.insertBefore(li,ul.children[i+1]||null); moved=true; }
  });
  if(moved&&B&&B.flip&&!calm()) railEls.forEach(function(li,s){ try{ B.flip(li,before[s],{ms:sp(320)}); }catch(e){} });
}
function renderLog(){ var l=$("czLog"); if(l) l.innerHTML=logShown.slice(-3).map(function(t){ return "<li>"+C.pipText(esc(t))+"</li>"; }).join(""); }
var DIRSVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
function chips(){
  $("czRnd").textContent="Round "+G.round;
  var ch=$("czChips"), named=!!(DB.top!=null&&DB.top>=0&&E.rank(DB.top)===8&&!fpShow), html="", power=G.o.version==="power";
  if(!busy&&!dealing&&!fpShow&&G.ph==="name") html+='<span class="cz-sc is-named" id="czSuitC">The 8: the dealer names the suit</span>';
  else if(!dealing&&!fpShow&&!holdChip&&DB.top!=null&&DB.top>=0&&DB.pn>0) html+='<span class="cz-sc'+(named?" is-named":"")+'" id="czSuitC">'+(named?"A wild 8 · ":"Suit · ")+C.suitHTML(DB.sx)+"</span>";
  if(DB.pend>0&&!dealing) html+='<span class="cz-sc is-bad" id="czPendC">Draw '+DB.pend+" or a Two</span>";
  if(power&&G.n>2&&!dealing&&!fpShow){ var clock=DB.dir>0; html+='<span class="cz-sc is-dir" id="czDirC">'+DIRSVG+(clock?"":' style="transform:scaleX(-1)"')+'><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4.2h-4.2"/></svg>'+(clock?"Clockwise":"Counter-clockwise")+"</span>"; }
  if(ch._h!==html){ ch._h=html; ch.innerHTML=html; }
}
function paintStock(){
  if(!stockEl) return;
  var e0=DB.sn<=0;
  stockEl.style.opacity=e0?".28":"1"; stockUnder.forEach(function(u,i){ u.style.opacity=(e0||DB.sn<(i+2)*3)?"0":"1"; });
  if(stockNEl){ var t=String(Math.max(0,DB.sn)); if(stockNEl.textContent!==t) stockNEl.textContent=t; }
}
function buildStock(){
  stockUnder.forEach(function(u){ u.remove(); }); if(stockEl) stockEl.remove(); if(stockNEl) stockNEl.remove(); stockUnder=[]; stockEl=null; stockNEl=null;
  if(!GEO) return;
  var p=GEO.pStock; [2,1].forEach(function(k){ var u=newCard(null,false,{x:p.x+GEO.cw*.028*k,y:p.y+GEO.cw*.03*k,r:0,k:1}); u.style.zIndex=5-k; stockUnder.push(u); });
  stockEl=newCard(null,false,p); stockEl.style.zIndex=9;
  stockNEl=document.createElement("b"); stockNEl.className="cz-stock-n"; stockNEl.style.left=Math.round(p.x+GEO.cw/2)+"px"; stockNEl.style.top=Math.round(p.y+GEO.ch/2)+"px"; stockNEl.style.zIndex=30; $("czCards").appendChild(stockNEl);
  paintStock();
}
function clearPile(){ pile.forEach(function(x){ x.el.remove(); }); pile=[]; }
function renderPile(){
  clearPile(); if(!G||!GEO) return;
  var ids=G.pile.slice(-3), m=ids.length, j;
  for(j=0;j<m;j++){ var depth=m-1-j, el=newCard(ids[j],true,topPose(depth)); el.style.zIndex=10+j; pile.push({el:el,id:ids[j]}); }
}
function repaintTable(){
  if(!G||!seatEls.length) return;
  measureBar();
  if(!layoutTable()) return;
  buildStock(); renderPile();
  if(!busy&&!dealing&&!fpShow){ DB=PB.publicOf(G); DT=G.tot.slice(); }
  G.players.forEach(function(p,s){ paintFan(s); }); paintStock();
}

/* ---------- banners and effects (never a toast over the table) ---------- */
/* kind: "" (gold), "bad" (a penalty), "calm" (a plain notice). A newer banner replaces the one on screen. */
async function banner(title,sub,ms,kind){
  var b=$("czBanner"); if(!b) return; var tk=++bannerTok;
  if(b._a){ try{ b._a.cancel(); }catch(e){} b._a=null; }
  $("czBannerT").innerHTML=C.pipText(esc(title)); $("czBannerS").textContent=sub||"";
  b.className="cz-banner is-on"+(kind?" is-"+kind:""); { var bt=$("czBannerT"), over; bt.style.fontSize=""; over=bt.scrollWidth-bt.clientWidth; if(over>1) bt.style.fontSize=Math.max(11,Math.floor(parseFloat(getComputedStyle(bt).fontSize)*bt.clientWidth/(bt.clientWidth+2*over)*0.97))+"px"; }   /* the whole title: it was cut at both ends ("d 1: Megan plays") */
  if(!calm()&&b.animate){
    try{ var a=b.animate([{opacity:0,transform:"translate(-50%,-50%) scale(.6)"},{opacity:1,transform:"translate(-50%,-50%) scale(1.06)",offset:.16},{opacity:1,transform:"translate(-50%,-50%) scale(1)",offset:.26},{opacity:1,transform:"translate(-50%,-50%) scale(1)",offset:.84},{opacity:0,transform:"translate(-50%,-50%) scale(.96)"}],{duration:ms,easing:"ease-out"}); b._a=a; await a.finished; }
    catch(e){ if(tk!==bannerTok) return; await sleep(ms); }
  } else await sleep(Math.min(ms,1200));
  if(tk===bannerTok){ b.classList.remove("is-on"); b._a=null; }
}
function bannerNB(title,sub,ms,kind){ banner(title,sub,ms,kind); }
function flash(){ var fl=$("czFlash"); if(calm()||!fl.animate) return; try{ fl.animate([{opacity:0},{opacity:1,offset:.25},{opacity:0}],{duration:sp(700),easing:"ease-out"}); }catch(e){} }
function pulseEl(el){ if(!el||calm()||!el.animate) return; try{ el.animate([{transform:"scale(1)"},{transform:"scale(1.06)",offset:.4},{transform:"scale(1)"}],{duration:sp(360),easing:"ease-out"}); }catch(e){} }
function statusLine(){
  if(!G) return "";
  if(fpShow) return "Deciding who deals…";
  if(dealing) return V(G.dealer,"deals","deal")+" "+plural(G.per,"card")+" each";
  if(G.over) return G.winners.length>1?"A tie at the top":nm(G.winner)+(youish(G.winner)?" win":" wins")+" the match!";
  if(G.ph==="between") return "Round "+G.round+" is over";
  var s=E.turnOf(G);
  if(busy) return lastMsg?lastMsg.t:(DB.cur>=0?nm(DB.cur)+" is playing":"");
  if(lastMsg&&lastMsg.t) return lastMsg.t+(lastMsg.s?" · "+lastMsg.s:"");
  return isHuman(s)?poss(s):nm(s)+" is thinking";
}
function setStatus(){ var st=statusLine(), el=$("czStat"); if(el.innerHTML!==C.pipText(esc(st))) el.innerHTML=C.pipText(esc(st)); sizeRail(); }
function sync(){
  if(!G||!GEO) return;
  renderSeats(); renderRail(); renderLog(); chips(); paintStock(); setStatus(); paintTray(); barTitle();
}
function startDots(s){ thinking=s; dots=0; clearInterval(dotsT); dotsT=setInterval(function(){ if(thinking<0||!G){ clearInterval(dotsT); return; } dots++; renderSeats(); },380); renderSeats(); }
function stopDots(){ thinking=-1; clearInterval(dotsT); dotsT=0; }
function killFlyers(){ flyEls.forEach(function(el){ el.remove(); }); flyEls=[]; }
/* a card BACK from the stock to a seat's fan (a draw, a penalty, the deal): never a face */
function flyBack(s,ms,delay){
  if(!GEO) return Promise.resolve();
  var el=newCard(null,false,GEO.pStock); el.style.zIndex=++zTop; flyEls.push(el);
  var p=seatPose(s);
  return move(el,p,ms,{lift:true,front:true,delay:delay||0}).then(function(){ el.remove(); var k=flyEls.indexOf(el); if(k>=0) flyEls.splice(k,1); });
}
function bump(s){ var el=seatEls[s]; if(el) pulseEl(el); }

/* ---------- one step of the engine's events on the table ---------- */
var trayVis=-1;
async function doStep(st,nx,pv,my){
  var s=st.s, who=s!=null&&s>=0&&G.players[s]?nm(s):"", a=trayActor();
  switch(st.k){
    case "play": {
      var eight=E.rank(st.c)===8; if(eight) holdChip=true;
      zTop=40;
      var el=newCard(st.c,false,seatPose(s)), old=pile.slice();
      PB.applyStep(DB,st); if(s===a) T.fresh=[]; paintFan(s); bumpCount(s); renderSeats(); chips(); paintTray();
      Sound.sfx(eight?"place":"card");
      old.forEach(function(x,i){ var depth=old.length-i; if(depth>2) x.el.style.opacity="0"; else move(x.el,topPose(depth),sp(420)); });
      var ms=sp(560);
      await Promise.all([move(el,topPose(0),ms,{lift:true,front:true}),flipUp(el,null,ms)]);
      if(!alive(my)) return;
      old.forEach(function(x,i){ if(old.length-i>2) x.el.remove(); });
      pile=old.filter(function(x,i){ return old.length-i<=2; }); pile.push({el:el,id:st.c});
      pile.forEach(function(x,i){ x.el.style.zIndex=10+i; });
      return;
    }
    case "suit": {
      PB.applyStep(DB,st); holdChip=false; chips(); pulseEl($("czSuitC")); Sound.sfx("coin");
      bannerNB(PB.GL[st.x]+" "+SN[st.x],V(s,"names","name")+" the suit",sp(1500),"");
      await wait(950); return;
    }
    case "reshuffle": {
      Sound.sfx("slide");
      var under=pile.slice(0,-1);
      bannerNB("The stock is shuffled","the discards are the new stock",sp(1700),"calm");
      await Promise.all(under.map(function(x,k){ return Promise.all([move(x.el,GEO.pStock,sp(520),{delay:k*sp(90)}),flipDown(x.el,sp(520))]).then(function(){ x.el.remove(); }); }));
      if(!alive(my)) return;
      pile=pile.slice(-1);
      PB.applyStep(DB,st); paintStock(); pulseEl(stockNEl); renderSeats();
      await wait(380); return;
    }
    case "draw": {
      Sound.sfx("draw");
      await flyBack(s,sp(520));
      if(!alive(my)) return;
      PB.applyStep(DB,st); if(s===a) T.fresh=G.h[s].slice(Math.max(0,DB.cnt[s]-1),DB.cnt[s]); paintFan(s); bumpCount(s); paintStock(); renderSeats(); paintTray();
      await wait(160); return;
    }
    case "penalty": {
      Sound.sfx("draw");
      var k=Math.min(st.n,8), fl=[], q;
      for(q=0;q<k;q++) fl.push(flyBack(s,sp(460),q*sp(110)));
      bannerNB(V(s,"draws","draw")+" "+plural(st.n,"card"),(st.n<st.asked?"all there were":"")||(nx&&nx.k==="skip"?(youish(s)?"and miss":"and misses")+" a turn":""),sp(1700),"bad");
      await Promise.all(fl);
      if(!alive(my)) return;
      PB.applyStep(DB,st); if(s===a) T.fresh=G.h[s].slice(Math.max(0,DB.cnt[s]-st.n),DB.cnt[s]); paintFan(s); bumpCount(s); paintStock(); chips(); paintTray();
      tag(s,"Draws "+st.n,1800,my);
      await wait(560); return;
    }
    case "pend": {
      PB.applyStep(DB,st); chips(); pulseEl($("czPendC")); Sound.sfx("bell");
      bannerNB(who+" must draw "+st.n+" or play a Two","the Twos stack up",sp(1700),"bad");
      tag(s,"Draw "+st.n+" or a Two",2000,my);
      await wait(900); return;
    }
    case "skip": {
      tag(s,"Misses a turn",1800,my); Sound.sfx("tick");
      if(!(pv&&pv.k==="penalty")){ bannerNB(V(s,"misses","miss")+" a turn","skipped by "+nm(st.by),sp(1500),"bad"); await wait(800); }
      else await wait(200);
      return;
    }
    case "reverse": {
      PB.applyStep(DB,st); chips(); Sound.sfx("slide"); pulseEl($("czDirC"));
      bannerNB(st.none?"A reverse, but two play":"Direction reversed",st.none?"it does nothing with two players":(DB.dir>0?"now clockwise":"now counter-clockwise"),sp(1500),st.none?"calm":"");
      await wait(850); return;
    }
    case "last": {
      Sound.sfx("bell"); renderSeats(); bump(s);
      bannerNB("Last card!",V(s,"has","have")+" one card left",sp(1300),"");
      await wait(nx&&/^(reverse|skip|pend|penalty)$/.test(nx.k)?650:950); return;
    }
    case "pass": { tag(s,"Passes",1500,my); bannerNB(V(s,"passes","pass"),"nothing to play or draw",sp(1300),"calm"); await wait(750); return; }
    case "blocked": { bannerNB("Blocked!","nobody can play and nothing is left to draw",sp(1700),"calm"); await wait(1100); return; }
    case "name": { tag(s,"Names the suit",2500,my); bannerNB("The first card is an 8",V(s,"names","name")+" the suit",sp(1700),""); await wait(900); return; }
    case "roundover": { PB.applyStep(DB,st); return; }
    case "turn": {
      PB.applyStep(DB,st); renderSeats(); renderRail();
      if(st.s!==lastTurn&&isHuman(st.s)) Sound.sfx("turn");
      lastTurn=st.s; return;
    }
    default: return;
  }
}
/* the table shown must equal the engine's public state: the counts, the top card, the suit in force, the direction, the cards owed */
function verify(label,ev){
  var diff=PB.pubDiff(DB,PB.publicOf(G),G.ph==="play");
  if(diff.length){ mism.n++; mism.log.push({at:label,ev:ev?ev.map(function(e){ return e.k; }).join(">"):"",diff:diff}); DB=PB.publicOf(G); renderPile(); buildStock(); G.players.forEach(function(p,s2){ paintFan(s2); }); }
  return !diff.length;
}

/* ---------- the deal of a round: card by card, the starter turned up, then the starter's effect ---------- */
async function roundStart(ev,my){
  dealing=true; skipDeal=false; closeOver(); clearTags(); holdChip=false; lastMsg=null; var dtok=++dealTok, dctx={live:true};   // dctx: a flight that lands after the deal's own tally must not count again
  var plan=PB.startPlan(G,ev), startId=G.pile[0], D0=plan.D0, i;
  DB=PB.emptyPub(G); lastTurn=-2; clearPile(); buildStock(); G.players.forEach(function(p,s){ paintFan(s); }); chips(); renderRail(); setStatus(); renderSeats(); paintTray();
  bannerNB("Round "+G.round,V(G.dealer,"deals","deal")+" "+plural(G.per,"card")+" to each player",sp(2000),"calm");
  await wait(550);
  var seq=E.dealSeq(G);
  for(i=0;i<seq.length&&!skipDeal;i++){
    if(!alive(my)||dtok!==dealTok) return;
    (function(sd){ DB.sn--; paintStock(); flyBack(sd,sp(380)).then(function(){ if(dtok!==dealTok||skipDeal||!dctx.live) return; DB.cnt[sd]++; paintFan(sd); paintTray(); }); })(seq[i]);
    if(i%3===0) Sound.sfx("deal");
    await sleep(Math.max(8,sp(62)*(seq.length>60?.4:1)));
  }
  if(!skipDeal) await wait(430);
  if(!alive(my)||dtok!==dealTok) return;
  dctx.live=false; killFlyers();
  DB=PB.copyPub(D0); DB.top=-1; DB.pn=0; DB.sn=D0.sn+1; DB.cur=-1; G.players.forEach(function(p,s){ paintFan(s); }); paintStock(); paintTray();
  if(G.bur>0){ bannerNB("A wild or power card turned up first","it is buried in the stock and another is turned",sp(1900),"calm"); await wait(700); }
  var el=newCard(startId,false,GEO.pStock); el.style.zIndex=++zTop; DB.sn--; paintStock(); Sound.sfx("card");
  await Promise.all([move(el,topPose(0),sp(620),{lift:true,front:true}),flipUp(el,null,sp(620))]);
  if(!alive(my)||dtok!==dealTok) return;
  el.style.zIndex=10; pile=[{el:el,id:startId}];
  DB=PB.copyPub(D0); paintStock(); chips(); dealing=false; renderSeats();
  var pv=null;
  for(i=0;i<plan.steps.length;i++){ if(!alive(my)) return; await doStep(plan.steps[i],plan.steps[i+1],pv,my); pv=plan.steps[i]; }
  DB.cur=G.cur; dealing=false; lastTurn=-2;
  verify("deal",ev);
}

/* ================= the private tray: what a lifted card does, the hand, the buttons ================= */
function actorSeat(){ return G&&(G.ph==="play"||G.ph==="name")&&!G.over?E.turnOf(G):-1; }
/* the seat whose hand the tray shows (-1 = nobody's: the tray holds no card at all) */
function trayActor(){
  if(!G) return -1;
  var hs=humanSeats(); if(!hs.length) return -1;
  if(hs.length===1) return hs[0];
  var a=actorSeat();
  return (a>=0&&isHuman(a)&&handoffOk===a&&!dealing&&!fpShow)?a:-1;
}
function trayHand(a){ var h=G.h[a], k=(busy||dealing||fpShow)&&DB?Math.min(h.length,DB.cnt[a]):h.length; return h.slice(0,k); }
function legalHas(m){ return !!m&&E.legal(G,m.s).some(function(x){ return x.t===m.t&&x.c===m.c&&x.x===m.x; }); }
function info(a){
  var my=actorSeat()===a&&!dealing&&!fpShow, L=my?E.legal(G,a):[], inf={my:my,plays:{},nplay:0,draw:false,pass:false,name:my&&G.ph==="name",L:L};
  L.forEach(function(m){ if(m.t==="play"){ if(!inf.plays[m.c]){ inf.plays[m.c]=1; inf.nplay++; } } else if(m.t==="draw") inf.draw=true; else if(m.t==="pass") inf.pass=true; });
  return inf;
}
function pipName(id){ return C.pipText(esc(E.shortName(id))); }
function clearArm(){ T.armed=""; clearTimeout(T.armT); }
function sideName(s){ return nm(s); }
function topName(){ var top=E.topOf(G); return E.rank(top)===8?"named suit, "+SN[G.sx]:E.cardName(top); }
function idleHint(a,inf){
  if(inf.name) return "The first card is an 8: name the suit";
  if(G.pend>0) return inf.nplay?"Play a Two on it, or draw "+G.pend+" cards":"No Two to answer with: draw "+G.pend+" cards";
  if(inf.nplay) return E.rank(E.topOf(G))===8?"Match the named suit ("+SN[G.sx]+") or play an 8":"Match the "+E.cardName(E.topOf(G))+" by suit or rank, or play an 8";
  if(inf.draw) return "Nothing matches: draw until you can play";
  if(inf.pass) return "Nothing to play and nothing to draw: pass";
  return "";
}
function waitText(){
  if(!G) return "";
  if(G.over) return "The match is over";
  if(G.ph==="between") return "Round over";
  if(dealing||fpShow) return "The cards are being dealt";
  var s=E.turnOf(G); return busy?"Wait a moment":(isHuman(s)?poss(s):nm(s)+" is thinking");
}
function goState(a,inf){
  if(!inf.my) return {l:"Play",c:waitText(),on:false,k:"wait"};
  if(inf.name) return {l:"Name the suit",c:T.sx<0?"Pick a suit first":"Names "+SN[T.sx],on:T.sx>=0,k:"name"};
  if(inf.nplay){
    if(T.sel<0) return {l:"Play",c:"Pick a card first",on:false,k:"play"};
    var r=E.rank(T.sel);
    if(r===8){ if(T.sx<0) return {l:"Play 8",c:"Pick a suit first",on:false,k:"play"}; return {l:"Play 8 · "+SN[T.sx],c:"The next suit is "+SN[T.sx],on:true,k:"play"}; }
    var fx=PB.previewText(G,a,T.sel,-1);
    return {l:"Play "+pipName(T.sel),c:esc(fx.s),on:true,k:"play",html:true};
  }
  if(inf.draw) return {l:G.pend>0?"Draw "+plural(G.pend,"card"):"Draw a card",c:G.pend>0?"No Two to answer with":"Nothing to play: you must draw",on:true,k:"draw"};
  if(inf.pass) return {l:"Pass",c:"Nothing to play or draw",on:true,k:"pass"};
  return {l:"Play",c:"No move",on:false,k:"none"};
}
function secState(inf,go){
  if(!inf.my||inf.name||go.k==="pass"||go.k==="wait") return null;
  if(go.k==="draw") return inf.pass?{k:"pass",l:"Pass"}:null;
  if(inf.draw) return {k:"draw",l:G.pend>0?"Draw "+G.pend:"Draw a card"};
  if(inf.pass) return {k:"pass",l:"Pass"};
  return null;
}
var picker=null;
function buildPicker(){
  var p=$("czPick"); if(p.children.length) return;
  p.innerHTML=[0,1,2,3].map(function(x){ return '<button type="button" class="cz-sb" data-x="'+x+'" aria-pressed="false" aria-label="'+SN[x]+' ('+PB.LET[x]+')">'+C.suitHTML(x)+"<small>"+PB.LET[x]+"</small></button>"; }).join("");
  p.querySelectorAll(".cz-sb").forEach(function(b){ b.addEventListener("click",function(){ pickSuit(+b.dataset.x); }); });
}
function pickSuit(x){
  var a=trayActor(); if(a<0) return; var inf=info(a); if(!inf.my) return;
  if(!inf.name&&!(T.sel>=0&&E.rank(T.sel)===8)) return;
  T.sx=x; clearArm(); Sound.sfx("click"); paintTray();
  if(onTV()) focusTV($("czGo")); else if(!inf.name){ /* the Play button is now ready */ }
}
function veilText(){
  if(!G) return "";
  if(!nHumans()) return "Watching the computers play";
  if(G.over||G.ph==="between") return "Round over: every hand is on the table";
  if(dealing||fpShow) return "The cards are being dealt";
  var a=actorSeat();
  if(a>=0&&isHuman(a)) return "Pass the "+(onTV()?"remote":"phone")+" to "+nm(a);
  return a>=0?nm(a)+" is playing":"";
}
function paintVeil(){
  var hand=$("czHand"), sig="veil:"+veilText();
  if(hand.getAttribute("data-sig")!==sig){ hand.innerHTML='<div class="cz-veil"><b>Cards hidden</b><span>'+esc(veilText())+"</span></div>"; hand.setAttribute("data-sig",sig); hand.classList.remove("is-few"); }
  $("czEvT").textContent=veilText(); $("czEvS").textContent=""; $("czEv").className="cz-ev"; $("czEv").setAttribute("data-mode",""); $("czPick").hidden=true;
  var go=$("czGo"); go.disabled=true; go.innerHTML='Play<small>Cards are hidden</small>'; go.removeAttribute("data-k");
  $("czSec").hidden=true; $("czCtl").classList.add("is-solo");
  sizeHand();
}
function sizeHand(){
  /* the card width depends on the screen only, never on how many cards are held: the tray keeps one height, so the table above it never moves */
  var hand=$("czHand"), n=hand.querySelectorAll(".cz-c").length, rem=remPx(), tv=onTV(), wrap=getComputedStyle(hand).flexWrap==="wrap";
  var W=hand.clientWidth-Math.round(.4*rem)-2, gap=.25*rem, cw;
  if(wrap) cw=clamp(Math.floor((W-3*gap)/4),2.75*rem,3.1*rem);
  else cw=clamp(Math.floor((W-4*gap)/5),2.75*rem,(tv?6.2:5.25)*rem);   // big cards (the CEO: "they should be bigger"): five across, a longer hand overlaps
  if(!(cw>0)) cw=3.3*rem;
  var v=cw.toFixed(1)+"px"; if(hand.style.getPropertyValue("--cw")!==v) hand.style.setProperty("--cw",v);
  var few=!wrap&&n>0&&n*cw+(n-1)*gap<=W, ov=!wrap&&n>1&&!few, step=ov?Math.max(cw*.56,(W-cw)/(n-1)):0;   // overlapping: every card keeps its corner (rank and suit) and a strip to tap
  hand.classList.toggle("is-few",few); hand.classList.toggle("is-ov",ov); if(ov) hand.style.setProperty("--ov",(step-cw).toFixed(1)+"px");
}
function keepVisible(){
  var hand=$("czHand"), el=hand.querySelector(".cz-c.is-sel"); if(!el||hand.scrollWidth<=hand.clientWidth+1) return;
  var want=el.offsetLeft-(hand.clientWidth-el.offsetWidth)/2; hand.scrollLeft=clamp(want,0,hand.scrollWidth-hand.clientWidth);
}
function paintTray(){
  if(!G||!$("czHand")) return;
  var me=$("czMe"); me.hidden=nHumans()===0; if(me.hidden) return;
  var a=trayActor();
  if(a<0){ T.sel=-1; T.sx=-1; paintVeil(); return; }
  var hand=$("czHand"), inf=info(a), hnd=PB.sortHand(trayHand(a)), go, sec, ev=$("czEv"), pick=$("czPick");
  if(T.sel>=0&&!(inf.plays[T.sel]&&hnd.indexOf(T.sel)>=0)){ T.sel=-1; T.sx=-1; }
  if(!inf.name&&!(T.sel>=0&&E.rank(T.sel)===8)) T.sx=-1;
  var sig=a+"|"+hnd.join(",");
  if(hand.getAttribute("data-sig")!==sig){
    var fo=document.activeElement, fid=(fo&&hand.contains(fo)&&fo.getAttribute&&fo.getAttribute("data-id"))||null;
    hand.innerHTML=hnd.length?hnd.map(function(id){ return '<button type="button" class="cz-c" data-id="'+id+'">'+C.faceHTML(id)+"</button>"; }).join(""):'<p class="cz-none">'+(G.h[a].length||dealing?"The cards are coming":"No cards left")+"</p>";
    hand.setAttribute("data-sig",sig); sizeHand();
    if(fid!=null){ var nb=hand.querySelector('.cz-c[data-id="'+fid+'"]'); if(nb) focusIn(nb); }
  }
  hand.querySelectorAll(".cz-c").forEach(function(b){
    var id=+b.dataset.id, can=!!(inf.my&&inf.plays[id]), sl=id===T.sel, nw=T.fresh.indexOf(id)>=0;
    b.classList.toggle("is-ok",can); b.classList.toggle("is-dim",!can); b.classList.toggle("is-sel",sl); b.classList.toggle("is-new",nw&&inf.my);
    b.setAttribute("aria-disabled",can?"false":"true"); b.setAttribute("aria-pressed",sl?"true":"false");
    b.setAttribute("aria-label",E.cardName(id)+(can?(sl?", lifted, tap again to put it back":", playable"):", cannot be played now")+(nw?", new":""));
  });
  buildPicker();
  var pickMode=inf.name||(T.sel>=0&&E.rank(T.sel)===8);
  ev.setAttribute("data-mode",pickMode?"pick":""); pick.hidden=!pickMode;
  pick.querySelectorAll(".cz-sb").forEach(function(b){ var on=+b.dataset.x===T.sx; b.classList.toggle("is-on",on); b.setAttribute("aria-pressed",on?"true":"false"); });
  var t, s, kind="";
  if(T.note&&T.note.until>Date.now()){ t=T.note.t; s=T.note.s; kind="is-bad"; }
  else if(T.sel>=0&&inf.my){ var pv=PB.previewText(G,a,T.sel,T.sx); t=pv.t; s=pv.s; kind="is-pick"; }
  else if(inf.my){ t=(isHuman(a)&&youish(a)?"Your turn":nm(a)+"'s turn"); s=idleHint(a,inf); }
  else if(G.over){ t=statusLine(); s=""; }
  else { t=waitText(); s=lastMsg&&lastMsg.t?lastMsg.t:""; }
  $("czEvT").innerHTML=C.pipText(esc(t)); $("czEvS").innerHTML=C.pipText(esc(s)); ev.className="cz-ev"+(kind?" "+kind:"");
  go=goState(a,inf); sec=secState(inf,go);
  var gb=$("czGo"), gh='<span class="cz-gl">'+(go.html?go.l:esc(go.l))+"</span><small>"+(go.html?go.c:esc(go.c))+"</small>";
  if(gb._h!==gh){ gb._h=gh; gb.innerHTML=gh; }
  gb.disabled=!go.on; gb.setAttribute("data-k",go.k); gb.classList.toggle("bg-btn--primary",true);
  var sb=$("czSec"); $("czCtl").classList.toggle("is-solo",!sec);
  if(sec){
    if(T.armed&&T.armed!==sec.k) clearArm();
    var armed=T.armed===sec.k;
    sb.hidden=false; sb.setAttribute("data-k",sec.k); sb.classList.toggle("is-armed",armed);
    var sh=esc(armed?(sec.k==="pass"?"Pass: tap again":"Draw: tap again"):sec.l)+"<small>"+(armed?"to confirm":"tap twice")+"</small>"; if(sb._h!==sh){ sb._h=sh; sb.innerHTML=sh; }
  } else { sb.hidden=true; clearArm(); }
  sizeHand(); keepVisible();
  var hint=$("hintOk"); if(hint) hint.textContent=T.sel>=0?(pickMode&&T.sx<0?"Pick a suit":"Play it"):(inf.my?(go.k==="draw"?"Draw":go.k==="pass"?"Pass":"Lift a card"):"Select");
  var hb=$("hintBack"); if(hb) hb.textContent=T.sx>=0?"Change suit":T.sel>=0?"Put back":"Menu";
}
function note(t,s){ T.note={t:t,s:s,until:Date.now()+2600}; paintTray(); setTimeout(function(){ if(T.note&&T.note.until<=Date.now()){ T.note=null; paintTray(); } },2700); }
function cardTap(id){
  var a=trayActor(); if(a<0) return; var inf=info(a);
  if(!inf.my){ note(waitText(),"Your cards unlock when it is your turn"); return; }
  if(!inf.plays[id]){
    var top=E.topOf(G), why=G.pend>0?"Answer with a Two, or draw "+G.pend+".":E.rank(top)===8?"It must be a "+SN[G.sx]+" or an 8.":"It must match the "+E.cardName(top)+" by suit or rank, or be an 8.";
    if(G.dn>0&&G.o.draw==="one"&&G.dc!==id) why="After drawing one card, only that card may be played.";
    note(E.cardName(id)+" cannot be played now",why); return;
  }
  if(T.sel===id){
    if(onTV()){ confirmSel(); return; }
    T.sel=-1; T.sx=-1;   // put it back
  } else { T.sel=id; T.sx=-1; Sound.sfx("click"); }
  clearArm(); T.note=null; paintTray();
  if(onTV()&&T.sel===id&&E.rank(id)===8) focusTV($("czPick").querySelector(".cz-sb"));   // an 8 lifted: the suit buttons are next
}
function cardDbl(id){
  var a=trayActor(); if(a<0) return; var inf=info(a); if(!inf.my||!inf.plays[id]) return;
  if(T.sel!==id){ T.sel=id; T.sx=-1; T.note=null; paintTray(); }
  confirmSel();
}
function confirmSel(){
  var a=trayActor(); if(a<0) return; var inf=info(a); if(!inf.my) return;
  if(inf.name){ if(T.sx<0){ focusIn($("czPick").querySelector(".cz-sb")); return; } submit({t:"name",s:a,x:T.sx}); return; }
  if(T.sel<0||!inf.plays[T.sel]) return;
  var m={t:"play",s:a,c:T.sel};
  if(E.rank(T.sel)===8){ if(T.sx<0){ focusIn($("czPick").querySelector(".cz-sb")); return; } m.x=T.sx; }
  submit(m);
}
function goClick(){
  var a=trayActor(); if(a<0) return; var inf=info(a); if(!inf.my) return;
  var go=goState(a,inf); if(!go.on) return;
  if(go.k==="play"||go.k==="name") confirmSel();
  else if(go.k==="draw") submit({t:"draw",s:a});
  else if(go.k==="pass") submit({t:"pass",s:a});
}
function secClick(){
  var a=trayActor(); if(a<0) return; var inf=info(a); if(!inf.my) return;
  var sec=secState(inf,goState(a,inf)); if(!sec) return;
  if(T.armed===sec.k){ clearArm(); submit({t:sec.k,s:a}); return; }
  T.armed=sec.k; clearTimeout(T.armT); T.armT=setTimeout(function(){ T.armed=""; paintTray(); },4000); Sound.sfx("click"); paintTray();
}
/* a person's move: played at once when the table is free, queued (and played the moment it is free) while an animation runs */
function submit(m){
  if(!G||G.over||setupShown()||fpShow||dealing) return false;
  T.sel=-1; T.sx=-1; clearArm(); T.note=null;
  if(!legalHas(m)){ paintTray(); return false; }
  if(busy){ intent=m; paintTray(); return true; }
  act(m); return true;
}
$("czGo").addEventListener("click",goClick);
$("czSec").addEventListener("click",secClick);
$("czHand").addEventListener("pointerdown",function(e){ T.lastPT=e.pointerType||"mouse"; },true);
$("czHand").addEventListener("click",function(e){
  var b=e.target.closest?e.target.closest(".cz-c"):null; if(!b) return;
  if(T.lastPT==="mouse"&&e.detail>1) return;   // the second click of a double click: dblclick plays
  cardTap(+b.dataset.id);
});
$("czHand").addEventListener("dblclick",function(e){ var b=e.target.closest?e.target.closest(".cz-c"):null; if(b&&T.lastPT==="mouse") cardDbl(+b.dataset.id); });
function mainControl(){
  var a=trayActor();
  if(a>=0){ var inf=info(a); if(inf.my){ var c=$("czHand").querySelector(".cz-c.is-sel")||$("czHand").querySelector('.cz-c[aria-disabled="false"]'); if(c&&inf.nplay) return c; if(!$("czGo").disabled) return $("czGo"); } }
  if(ROUND&&ROUND.on&&!$("czDeal").hidden) return $("czDeal");
  return $("menuBtn");
}
/* TV: the focus follows the turn (the lifted card, the first playable card or the Draw button) unless the person is somewhere else */
function tvRefocus(){
  if(!onTV()||!G||setupShown()||modalOpen()) return;
  var a=E.turnOf(G), key=gen+"|"+G.round+"|"+G.turns+"|"+a+"|"+G.dn+"|"+(G.h[a]?G.h[a].length:0)+"|"+G.pile.length+"|"+G.pile[G.pile.length-1];
  var fresh=T.fkey!==key; T.fkey=key;
  var af=document.activeElement, live=!!(af&&af!==document.body&&af.isConnected&&af.getAttribute("aria-disabled")!=="true"&&!af.disabled&&af.getClientRects().length);
  // a live focus stays; a new move pulls it from the bar (parked on Menu while the computers played) or from the tray to the move's main control
  if(live&&!(fresh&&(af.id==="menuBtn"||af.id==="homeBtn"||$("czMe").contains(af)))) return;
  focusTV(mainControl());
}

/* ================= the hand-off sheet: two or more people on one device ================= */
function sheetOpen(el,o){ var B=BG(); el.classList.add("show"); if(luxe()&&!B.sheet.isOpen(el)) B.sheet.open(el,o); }
function sheetClose(el){ var B=BG(); el.classList.remove("show"); if(B&&B.sheet&&B.sheet.isOpen(el)) B.sheet.close(el); }
function closeSheets(){ sheetClose($("handoff")); }
function showHandoff(a){
  var key=gen+":"+G.round+":"+G.turns+":"+a+":"+G.ph+":"+G.dn;
  if(ui.hoKey===key&&$("handoff").classList.contains("show")) return;
  ui.hoKey=key;
  var tv=onTV();
  $("handoffSheet").innerHTML='<div class="bg-sheet__grip" aria-hidden="true"></div><div class="cz-ho"><span class="bg-eyebrow bg-eyebrow--accent">Round '+G.round+' · hot seat</span>'+
    '<h2 class="bg-sheet__title" id="hoTitle">Pass the '+(tv?"remote":"phone")+'</h2>'+
    '<p class="bg-sheet__sub">Nobody else should look: your cards are hidden until you say it is you.</p>'+
    '<p class="cz-ho__to"><span class="bg-token" data-seat="'+(a+1)+'" aria-hidden="true">'+esc(initials(nm(a)))+'</span><span>to <b>'+esc(nm(a))+"</b></span></p>"+
    '<button class="bg-btn bg-btn--primary bg-btn--lg bg-btn--block" id="hoBtn" type="button" data-autofocus>I\'m '+esc(nm(a))+" — show my cards</button></div>";
  sheetOpen($("handoff"),{dismissible:false,focus:"#hoBtn"});
  if(onTV()) focusTV($("hoBtn")); else { try{ $("hoBtn").focus({preventScroll:true}); }catch(e){} }   // the sheet may already be open (its button was rebuilt): the focus goes to the new button
  $("hoBtn").addEventListener("click",function(){ handoffOk=a; sheetClose($("handoff")); sync(); drive(); focusTV(mainControl()); });
}

/* ================= the computers' turns and the drive ================= */
function clearCpu(){ cpuTok++; cpuKey=""; stopDots(); }
function pickCpu(s){
  var m=null;
  try{ if(BR&&BR.decide) m=BR.decide(G,s); }catch(e){ m=null; }
  if(!m||!legalHas(m)) m=E.defaultMove(G,s,{plain:true})||E.legal(G,s)[0];
  return m;
}
async function whilePaused(my,tok){ while(alive(my)&&tok===cpuTok&&setupShown()) await sleep(200); }
async function cpuTurn(my,s){
  var key=gen+":"+G.round+":"+G.turns+":"+s+":"+G.dn+":"+G.ph+":"+G.pend+":"+G.pile.length;
  if(cpuKey===key) return; cpuKey=key; var tok=++cpuTok;
  var f=speedFactor(), tf=1; try{ if(BR&&BR.think) tf=BR.think(G,s)||1; }catch(e){ tf=1; }
  startDots(s); sync();
  await sleep(Math.round(260*f));
  if(tok!==cpuTok||!alive(my)) return;
  await whilePaused(my,tok); if(tok!==cpuTok||!alive(my)) return;
  var t0=now(), m=pickCpu(s), dt=now()-t0;
  PAD.think.n++; PAD.think.max=Math.max(PAD.think.max,dt); PAD.think.ms.push(Math.round(dt)); if(PAD.think.ms.length>400) PAD.think.ms.shift();
  await sleep(Math.round(780*tf*f)-dt-Math.round(260*f));
  await whilePaused(my,tok);
  if(tok!==cpuTok||!alive(my)) return;
  stopDots(); cpuKey="";
  act(m);
}
function drive(){
  clearTimeout(timer);
  if(!G||busy||dealing||fpShow){ if(G) paintTray(); return; }
  var my=gen;
  if(G.over){ finishGame(); return; }
  if(setupShown()){ timer=setTimeout(function(){ if(my===gen) drive(); },300); barTitle(); return; }
  var s=E.turnOf(G);
  if(G.ph==="between"){
    if(!ROUND) showRoundOver(true);
    paintTray();
    if(nHumans()===0) timer=setTimeout(function(){ if(my===gen&&!busy&&!setupShown()&&G&&G.ph==="between") act({t:"deal",s:G.nx}); },dl(4200));
    else focusTV($("czDeal"));
    return;
  }
  if(s<0) return;
  if(isHuman(s)){
    if(nHumans()>1&&handoffOk!==s){ paintTray(); showHandoff(s); return; }
    if(intent&&intent.s===s&&legalHas(intent)){ var m=intent; intent=null; act(m); return; }
    intent=null; sync(); tvRefocus();
    return;   // the person plays (the tray says so)
  }
  intent=null; cpuTurn(my,s);
}
async function act(m){
  if(!G||busy||G.over) return false;
  var my=gen, human=isHuman(m.s);
  busy=true; clearTimeout(timer); clearCpu(); intent=null;
  var r=E.apply(G,m);
  if(!r.ok){
    busy=false;
    if(!human){ var d=E.defaultMove(G,m.s,{plain:true}); if(d&&JSON.stringify(d)!==JSON.stringify(m)) return act(d); }
    drive(); return false;
  }
  var ev=r.ev, ln=PB.lineFor(ev,nm), line=null, i;
  try{ if(BR&&BR.react) line=BR.react(G,ev); }catch(x){ line=null; }
  if(nHumans()>1&&(G.over||G.ph==="between"||E.turnOf(G)!==m.s)) handoffOk=-1;   // the next person confirms before their cards show
  T.sel=-1; T.sx=-1; clearArm(); T.note=null; say=null; clearTimeout(sayT); clearTags();
  save();
  paintTray();
  try{
    if(m.t==="deal") await roundStart(ev,my);
    else {
      var steps=PB.stepsFor(DB,ev), pv=null;
      for(i=0;i<steps.length;i++){ if(my!==gen) return true; await doStep(steps[i],steps[i+1],pv,my); pv=steps[i]; }
      verify("move",ev);
    }
  } catch(err){ try{ console.error(err); }catch(x){} }
  if(my!==gen) return true;
  holdChip=false; if(ln) lastMsg=ln; logShown=G.log.slice(-6).map(function(e){ return e.t; });
  busy=false;
  if(line&&line.text){ say=line; sayT=setTimeout(function(){ if(say===line){ say=null; if(G&&GEO) renderSeats(); } },dl(3800)); }
  if(G.ph==="between"||(G.over&&G.rd&&G.rd.hands)) showRoundOver(false);
  sync(); if(ui.needSync) relayoutSoon(false); drive();
  return true;
}

/* ================= the deal: who deals (the first-player show), then the cards ================= */
function fpOpen(){ var B=BG(); return !!(B&&B.firstPlayer&&B.firstPlayer.isOpen&&B.firstPlayer.isOpen()); }
document.addEventListener("bgui:firstplayer",function(e){ if(e.detail&&e.detail.open===false) ui.fpClosedAt=Date.now(); });
document.addEventListener("click",function(e){   // the OK / tap that closes the show must not also press the control that gets the focus under it
  if(!ui.fpClosedAt||Date.now()-ui.fpClosedAt>450) return;
  var t=e.target&&e.target.closest?e.target.closest("#menuBtn, #homeBtn, #czGo, #czSec, #czDeal, .cz-c, .cz-sb"):null;
  if(t){ e.preventDefault(); e.stopPropagation(); }
},true);
function firstShow(f){
  var B=BG();
  return B.firstPlayer({mode:"card",eyebrow:"Who deals?",title:f.title,
    players:G.players.map(function(p,s){ return {name:p.name,seat:s+1,token:initials(p.name)}; }),
    rounds:f.rounds,winner:f.winner,
    face:function(v){ return C.faceHTML(v); },back:C.backHTML(),
    label:function(v){ return E.cardName(v); },
    result:function(){ return f.result; }
  });
}
/* the first round of a game: the table is laid out, who deals is shown (a draw of cards), then the deal */
async function intro(my){
  await sleep(30);
  if(!alive(my)) return;
  dealing=true; fpShow=false; skipDeal=false; measureBar(); layoutTable(); clearPile();
  DB=PB.emptyPub(G); G.players.forEach(function(p,s){ paintFan(s); }); sync(); layoutTable(); buildStock(); G.players.forEach(function(p,s){ paintFan(s); }); calibrate();
  var B=BG(), f=E.firstPlayer(G);
  if(f.mode==="card"&&B&&B.firstPlayer&&luxe()){ fpShow=true; renderSeats(); setStatus(); try{ await firstShow(f); }catch(e){} fpShow=false; if(!alive(my)) return; }
  await roundStart(PB.inferStart(G),my);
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
    var G0=E.newGame({},[{name:"a",skill:"expert"},{name:"b",skill:"expert"},{name:"c",skill:"expert"}],11), q;
    for(q=0;q<6;q++){ var mv=E.defaultMove(G0,null,{plain:true}); if(!mv||!E.apply(G0,mv).ok) break; }
    var t0=now(); BR.decide(G0,E.turnOf(G0)); var ms=now()-t0;
    PAD.benchMs=Math.round(ms*10)/10;
    var sc=ms<=400?1:clamp(400/ms,.15,1);   // an Expert decision takes 150 to 300 ms on the 4-core laptop; 400 ms is the line
    BR.setScale(sc); PAD.scale=sc; return sc;
  }catch(e){ return 1; }
}

/* ================= the round-over screen: every hand face up (the one place hands are shown), the points ================= */
var dealPressed=false;
function closeOver(){ var el=$("czOver"); if(el) el.classList.remove("is-on"); ROUND=null; dealPressed=false; }
function fitOver(){
  var ol=$("czOverL"); if(!ol||!ol.children.length) return;
  var rem=remPx(), h=ol.children[0].getBoundingClientRect().height, cw=Math.max(rem*1.5,Math.min(rem*3.3,(h-8)/1.42));
  ol.style.setProperty("--cw",cw.toFixed(1)+"px");
  [].forEach.call(ol.children,function(li){
    var oc=li.querySelector(".cz-oc"), k=oc?oc.querySelectorAll(".c8f").length:0; if(k<2) return;
    var avail=oc.clientWidth, step=Math.min(cw*1.06,(avail-cw)/(k-1)); step=Math.max(step,cw*.5);
    li.style.setProperty("--ov",(-(cw-step)).toFixed(1)+"px");
  });
}
function showRoundOver(instant){
  var rd=G.rd; if(!rd||!rd.hands) return;
  var el=$("czOver"), win=rd.winners, final=G.over, order=[], s, rows="", k=0, n=G.n, f=speedFactor();
  for(s=0;s<n;s++) order.push(s);
  order.sort(function(a,b){ var wa=win.indexOf(a)>=0, wb=win.indexOf(b)>=0; if(wa!==wb) return wa?-1:1; return rd.vals[a]-rd.vals[b]||a-b; });
  order.forEach(function(sd){
    var hand=PB.sortHand(rd.hands[sd]), isW=win.indexOf(sd)>=0, gain=rd.pts[sd], faces="";
    hand.forEach(function(id,j){ faces+=C.faceHTML(id,{cls:"is-sm"+(instant||calm()?"":" is-in"),attrs:'style="--d:'+Math.round((k*5+j)*38*f)+'"'}); });
    if(!hand.length) faces='<span class="cz-out">Out of cards!</span>';
    rows+='<li class="cz-or'+(isW?" is-win":"")+'" data-seat="'+(sd+1)+'" data-s="'+sd+'" aria-label="'+esc(nm(sd)+": "+plural(hand.length,"card")+", "+rd.vals[sd]+" points in hand, "+(gain?"adds "+gain:"adds nothing"))+'">'+
      '<span class="cz-on"><span class="bg-token" data-seat="'+(sd+1)+'" aria-hidden="true">'+tok(sd)+"</span><span>"+esc(nm(sd))+'</span></span><span class="cz-oc">'+faces+'</span><span class="cz-ov">'+rd.vals[sd]+"<small>in hand</small></span>"+
      '<span class="cz-ov'+(gain?" is-gain":"")+'">'+(gain?"+"+gain:"0")+"<small>total "+rd.tot[sd]+"</small></span></li>";
    k++;
  });
  $("czOverL").innerHTML=rows;
  $("czOverT").textContent=rd.why==="out"?nm(rd.winner)+(youish(rd.winner)?" go out!":" goes out!"):rd.why==="blocked"?"Blocked: nobody can play":"The round is called";
  $("czOverS").textContent="Round "+rd.round+" · "+(G.o.scoring==="winner"?"the winner collects the points left in the other hands":"everyone adds the points in their own hand");
  var btn=$("czDeal"), msg;
  if(final){ msg=(G.winners.length>1?G.winners.map(nm).join(" and ")+" tie for the match at ":nm(G.winner)+(youish(G.winner)?" win the match with ":" wins the match with ")+"")+G.tot[G.winner]+" points"; btn.hidden=false; btn.textContent="See the result"; }
  else { msg="Next: "+V(G.nx,"deals","deal")+" round "+(G.round+1); btn.hidden=false; btn.textContent="Deal round "+(G.round+1); }
  $("czOverM").textContent=msg;
  el.classList.add("is-on"); ROUND={on:true,winners:win.slice(),final:final}; dealPressed=false;
  fitOver();
  DT=G.tot.slice(); renderRail(); renderSeats(); setStatus();
  Sound.sfx(final?"win":"coin");
  if(!instant){ try{ btn.focus({preventScroll:true}); }catch(e){} focusTV(btn); }
}
function pressDeal(){
  if(!ROUND||!ROUND.on||dealPressed||busy) return false;
  if(ROUND.final||G.over){ dealPressed=true; closeOver(); if(!setupShown()) openWin(); else menuResult(); return true; }
  if(G.ph!=="between") return false;
  dealPressed=true; closeOver(); act({t:"deal",s:G.nx});
  return true;
}
$("czDeal").addEventListener("click",function(){ pressDeal(); });

/* ================= sheets, the end: Victory with real numbers and the sorted standings ================= */
/* ================= the record book (records.js): ONE row when a game ends; never on Quit / New game / Menu ================= */
/* gid = ui.rid: a new id when a game starts or a saved game is loaded (a finished game is never loaded, and the finish guard runs once per game), so one game never records twice */
function recId(){ return GAME+"-"+Date.now()+"-"+Math.random().toString(36).slice(2,6); }
function recordGame(){
  try{
    if(!window.Records||!G||!G.over||!ui.rid) return;
    var rows=E.standings(G), hum=0;
    G.players.forEach(function(p){ if(p.human) hum++; });
    var win=function(r){ return r.win; };
    Records.add({game:GAME, ver:G.o.version, vname:versionOf(G.o.version).name+(cfg.over&&Object.keys(cfg.over).length?" \u00b7 custom rules":"")+(G.players.some(function(p){ return !p.human&&p.skill==="expert"; })?" \u00b7 Expert computer":""), mode:hum>1?"hot":"solo", gid:ui.rid, mins:Math.round(playMs()/60000),
      players:rows.map(function(r,i){ var p=G.players[r.s], k=p.human?null:(p.skill||G.skill||"normal");
        return {name:r.name, cpu:!p.human, skill:k==="medium"?"normal":k, place:win(r)?1:i+1, text:r.score+(r.score===1?" point":" points"), score:r.score}; })});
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
  var w=G.winner, who=nm(w), you=who==="You", tg=E.targetOf(G.o,G.n), pen=G.o.scoring==="penalty";
  if(G.why==="round") return who+(you?" went":" goes")+" out first in the only round.";
  if(G.why==="cap") return "The table called the match after "+G.round+" rounds: "+who+(you?" lead":" leads")+" with "+G.tot[w]+" points.";
  if(pen) return (G.winners.length>1?"Tied":who)+(G.winners.length>1?" with":(you?" have":" has"))+" the lowest score ("+G.tot[w]+") when somebody reached "+tg+".";
  return who+" reached "+G.tot[w]+" points (the target was "+tg+").";
}
function openWin(){
  var B=BG(); if(!B||!B.win||!G||!G.over||!luxe()) return;
  ui.winShown=gen; ui.result=false; clockOff();
  var w=G.winner, ms=playMs(), min=Math.round(ms/60000), single=nHumans()===1, rows=E.standings(G), sum={plays:0,eights:0,drawn:0};
  G.players.forEach(function(p){ sum.plays+=p.st.plays|0; sum.eights+=p.st.eights|0; sum.drawn+=p.st.drawn|0; });
  $("winEyebrow").textContent="Game over · "+(min<1?"under a minute":min===1?"1 minute":min+" minutes");
  $("winTitle").textContent=G.winners.length>1?"A tie at the top":(isHuman(w)&&single)?"Victory":nm(w)+(youish(w)?" win":" wins");
  $("winSub").textContent=whyText();
  $("winList").innerHTML=rows.map(function(r){ return '<li class="'+(r.place===1?"is-lead":"")+'"><span class="cz-fr">'+r.place+'</span><span class="bg-token" data-seat="'+(r.s+1)+'" aria-hidden="true">'+esc(initials(r.name))+'</span><span class="cz-fn">'+esc(r.name)+'</span><span class="cz-fc">'+r.score+(r.score===1?" point":" points")+"</span></li>"; }).join("");
  $("winStats").innerHTML='<li class="bg-stat"><b>'+G.round+"</b><span>"+(G.round===1?"round":"rounds")+'</span></li><li class="bg-stat"><b>'+sum.plays+"</b><span>cards played</span></li>"+
    '<li class="bg-stat"><b>'+sum.eights+"</b><span>8s played</span></li><li class=\"bg-stat\"><b>"+fmtTime(ms)+"</b><span>time</span></li>";
  $("winList").classList.toggle("is-grid",rows.length>4); $("winBox").classList.toggle("cz-many",rows.length>6);
  closeSheets();
  B.win.open($("winBox"),{focus:"#winAgain"});
  if(B.celebrate&&(isHuman(w)||!nHumans())) B.celebrate();
  barTitle();
}
function closeWin(){ var B=BG(); if(B&&B.win&&B.win.isOpen&&B.win.isOpen()) B.win.close($("winBox")); }
$("winAgain").addEventListener("click",function(){   // Play again: the deal passes to the left (no draw), the same setup
  closeWin(); Sound.skip(); closeSheets();
  var prev=G?{dealer:G.fp.dealer}:null;
  startGame(prev); showSetup(false); armBack(); intro(gen);
});
$("winMenu").addEventListener("click",function(){ closeWin(); $("menuBtn").click(); });

/* ================= keys, the remote's Back, the clock ================= */
function modalOpen(){
  var B=BG(); if(fpOpen()) return true;
  if(B&&B.win&&B.win.isOpen&&B.win.isOpen()) return true;
  if(B&&B.sheet&&B.sheet.top&&B.sheet.top()) return true;
  if($("handoff").classList.contains("show")) return true;
  if(window.Sound&&Sound.panelOpen&&Sound.panelOpen()) return true;
  return false;
}
function ctlUnder(){ var a=document.activeElement; return (a&&a!==document.body&&a.closest)?a.closest("button,a,input,select,textarea,summary,[role=button],[role=switch],[role=radio]"):null; }
// the deal takes OK / Enter / Space / Back (one press skips it)
window.addEventListener("keydown",function(e){
  if(!dealing||setupShown()||fpOpen()||modalOpen()) return;
  var k=e.key;
  if(k==="Enter"||k===" "||k==="Escape"||k==="GoBack"||k==="BrowserBack"||e.keyCode===13||e.keyCode===32||e.keyCode===27||e.keyCode===4||e.keyCode===23){ e.preventDefault(); e.stopPropagation(); skipDeal=true; }
},true);
window.addEventListener("keydown",function(e){
  if(!G||setupShown()||dealing||modalOpen()||e.ctrlKey||e.metaKey||e.altKey||onTV()) return;
  var t=document.activeElement, isCard=!!(t&&t.classList&&t.classList.contains("cz-c"));
  if(e.key==="Enter"&&!e.repeat){
    if(isCard){ if(+t.dataset.id===T.sel){ e.preventDefault(); confirmSel(); } return; }
    if(!ctlUnder()&&T.sel>=0){ e.preventDefault(); confirmSel(); }
  } else if(e.key==="Escape"&&(T.sel>=0||T.sx>=0)){ T.sel=-1; T.sx=-1; paintTray(); }
  else if(isCard&&(e.key==="ArrowRight"||e.key==="ArrowLeft")){
    var list=[].slice.call($("czHand").querySelectorAll('.cz-c[aria-disabled="false"]')), i=list.indexOf(t), j=list.indexOf(t)+(e.key==="ArrowRight"?1:-1);
    if(i<0){ var all=[].slice.call($("czHand").querySelectorAll(".cz-c")), p=all.indexOf(t), q; for(q=p+(e.key==="ArrowRight"?1:-1);q>=0&&q<all.length;q+=(e.key==="ArrowRight"?1:-1)) if(all[q].getAttribute("aria-disabled")==="false"){ all[q].focus(); break; } e.preventDefault(); return; }
    if(list[j]){ e.preventDefault(); list[j].focus(); }
  }
},true);
// TV: Up from Play / Draw with a card lifted goes back to that card (not to whichever card is nearest), so OK, Down, Up, OK plays it
window.addEventListener("keydown",function(e){
  if(!onTV()||!G||setupShown()||dealing||modalOpen()||e.ctrlKey||e.metaKey||e.altKey||e.key!=="ArrowUp"||T.sel<0) return;
  var t=document.activeElement; if(!t||(t.id!=="czGo"&&t.id!=="czSec")) return;
  var c=$("czHand").querySelector('.cz-c[data-id="'+T.sel+'"]'); if(!c) return;
  e.preventDefault(); e.stopPropagation(); focusTV(c);
},true);
document.addEventListener("keydown",function(e){
  var B=BG(); if(!B||!B.win||!B.win.isOpen||!B.win.isOpen()) return;
  if(e.key==="Escape"||e.key==="GoBack"||e.key==="BrowserBack"||e.keyCode===27||e.keyCode===4){ e.preventDefault(); closeWin(); }
});
$("czTable").addEventListener("click",function(){ if(dealing) skipDeal=true; });
function backStep(){
  if(dealing&&!setupShown()&&!fpOpen()){ skipDeal=true; return "deal"; }
  if(!setupShown()){
    if(T.sx>=0){ T.sx=-1; paintTray(); focusTV($("czPick").querySelector(".cz-sb")); return "unpick"; }
    if(T.sel>=0){ var id=T.sel; T.sel=-1; T.sx=-1; paintTray(); focusTV($("czHand").querySelector('.cz-c[data-id="'+id+'"]')); return "deselect"; }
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
/* the table is laid out for the size it has: when that size changes (a resize, the tray growing, the bar wrapping) it is laid out again once the table is quiet */
var rsz=0;
function relayout(force){
  if(!G||setupShown()) return;
  if(busy||dealing||fpShow){ ui.needSync=true; return; }
  var t=$("czTable"); ui.needSync=false;
  if(!force&&GEO&&Math.abs(GEO.W-t.clientWidth)<1.5&&Math.abs(GEO.H-t.clientHeight)<1.5) return;
  repaintTable(); sync(); if(ROUND&&ROUND.on) fitOver(); sizeHand();
}
function relayoutSoon(force){ clearTimeout(rsz); rsz=setTimeout(function(){ relayout(force); },force?120:60); }
window.addEventListener("resize",function(){ relayoutSoon(true); });
if(window.ResizeObserver){ var ro=new ResizeObserver(function(){ relayoutSoon(false); }); ro.observe($("czTable")); }

document.addEventListener("DOMContentLoaded",function(){
  register();
  mountNames(); drawSeats();
  var B=BG();
  if(B&&B.stage) B.stage(GAME,{frames:"#czTable"}); else Skins.apply(GAME);
  if(B&&B.back) B.back.on(backStep);
  else window.__tvBack=function(){
    if(window.Sound&&Sound.panelOpen&&Sound.panelOpen()){ Sound.closePanel(); return "panel"; }
    var r=backStep(); if(r) return r;
    location.href=$("homeBtn").getAttribute("href"); return "hub";
  };
  measureBar();
  if(!B||!B.effects) return;
  document.documentElement.classList.add("cz-luxe");
  if(B.icon) document.querySelectorAll("[data-icon]").forEach(function(el){ if(!el.querySelector("svg")) el.insertAdjacentHTML("afterbegin",B.icon(el.getAttribute("data-icon"))); });
  var hub=hubHref(); ["homeBtn","backHub","winHome"].forEach(function(id){ var a=$(id); if(a) a.setAttribute("href",hub); });
  saveBar.refresh(); deviceCopy();
  if(ui.cont&&!G) focusTV($("resumeBtn"));   // TV: a saved game waits on Continue
  document.addEventListener("bgui:tv",function(){ deviceCopy(); syncStart(); if(G&&!setupShown()&&!busy&&!dealing){ repaintTable(); sync(); sizeHand(); } });
});

C.injectCSS();
Sound.mountButton(); Sound.music(GAME);
deviceCopy(); drawSetup(); saveBar.refresh(); showSetup(true); contOffer();
if("serviceWorker" in navigator){ navigator.serviceWorker.register("sw.js").catch(function(){}); }
/* tests only: the page's own state and a way to set up positions (the engine's _rig keeps its invariants) */
window.__crazy8s={get G(){ return G; },cfg:cfg,act:act,drive:drive,startGame:startGame,intro:intro,submit:submit,
  sync:function(){ if(!busy&&!dealing) sync(); },
  rig:function(r){
    if(busy||dealing||fpShow||!G||G.over||G.ph==="between") return false;
    try{ E._rig(G,r); }catch(e){ PAD.rigError=String(e&&e.message||e); return false; }
    clearTimeout(timer); clearCpu(); intent=null; T.sel=-1; T.sx=-1; T.fresh=[]; lastMsg=null; DB=PB.publicOf(G); clearPile(); renderPile(); buildStock(); G.players.forEach(function(p,s){ paintFan(s); });
    sync(); drive(); return true;
  },
  pub:function(){ return {DB:DB,real:PB.publicOf(G)}; },mismatches:function(){ return mism.n; },mismatchLog:function(){ return mism.log; },
  think:PAD.think,pad:PAD,setHandoff:function(v){ handoffOk=v; },
  state:function(){ return {busy:busy,dealing:dealing,fpShow:fpShow,intent:intent,gen:gen,ms:playMs(),winShown:ui.winShown,finished:ui.finished,sel:T.sel,sx:T.sx,armed:T.armed,round:ROUND?{on:ROUND.on,final:ROUND.final}:null,handoffOk:handoffOk,tray:trayActor(),thinking:thinking,geo:GEO?{cw:GEO.cw,pw:GEO.pw,ph:GEO.ph,mini:GEO.mini,kmax:GEO.kmax,W:GEO.W,H:GEO.H,ok:GEO.ok}:null}; },
  pressDeal:pressDeal,skipDeal:function(){ skipDeal=true; }};
})();
