/* EGYPTIAN WAR (Egyptian Ratscrew) — the page controller: setup, the table, the pace of every card, the real-time slaps, sheets, saves, the Menu,
   TV and the Victory screen. The rules live in engine.js (pure and turn-based: no DOM, no clock) and the computers' reflexes in brain.js; this
   file drives and shows them. REAL TIME LIVES HERE: a slap is a move {t:"slap",s,ms} (ms since the top card landed on screen). A person's
   slap is stamped when it is made; a computer's slap is planned from Brain.react() / Brain.pre() and fires at the same clock. The page
   collects every slap of one ~120 ms window and sends them together as {t:"slaps",v:[{s,ms}..]}: the engine sorts them (earliest valid
   slap wins, exact ties go clockwise from the card's player, a hand landing on the winner's hand is "late" and costs nothing). A slap
   window is always flushed before the next card is played, so a slap is judged on the card its maker saw.
   - act(move): plan from the state before the move, apply it, save, play the engine's events in order, redraw the whole table from G
     (sync()), then drive(). A reload or Continue draws the same table. Counts follow the cards (disp[]), not the settled state.
   - The person's Play is queued at once and played the moment the table is free; a slap during an animation is stamped at once and
     judged when the table is free. A refused computer move falls back to E.defaultMove.
   - Every table event (a slap won, a false slap, a challenge, a collected pile, being out) shows a banner under the pile. Nothing is
     announced with a toast over the table. */
(function(){
"use strict";
var EG=window.Egyptian, E=EG.Engine, C=EG.Cards, BR=EG.Brain;
var $=function(id){ return document.getElementById(id); };
var GAME="egyptian";
var ARB=120;                 // ms: one arbitration window of slaps (RULES.md 7 "Engine contract")
var CARD_MS=900;             // ms between cards (x the computer's own think factor x Game speed)
var COLLECT_MS=900;          // a won challenge: a short slap window before the pile is collected
function speedFactor(){ return ({slow:1.75, fast:0.5})[window.bgGameSpeed] || 1 }
function sp(ms){ return Math.max(120,Math.round(ms*speedFactor())); }   // an animation: never under 120 ms
function dl(ms){ return Math.round(ms*speedFactor()); }                 // a pause between cards
function sleep(ms){ return new Promise(function(r){ setTimeout(r,Math.max(0,ms)); }); }
function normSpeed(v){ return v==="slow"||v==="fast"?v:"medium"; }
function normSkill(v){ return v==="easy"||v==="hard"?v:"normal"; }
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function BG(){ return window.BGUI||null; }
function luxe(){ var B=BG(); return !!(B&&B.sheet&&B.effects&&document.documentElement.classList.contains("eg-luxe")); }
function onTV(){ return document.documentElement.hasAttribute("data-tv"); }
function icon(n){ var B=BG(); return B&&B.icon?B.icon(n):""; }
function reduced(){ var B=BG(); return document.documentElement.getAttribute("data-motion")==="reduce"||!!(B&&B.reducedMotion&&B.reducedMotion()); }
function coarse(){ try{ return !!(window.matchMedia&&matchMedia("(pointer: coarse)").matches); }catch(e){ return false; } }
function remPx(){ return parseFloat(getComputedStyle(document.documentElement).fontSize)||16; }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function initials(name){ var m=/^(You|Player|CPU|Computer)\s*(\d*)$/.exec(String(name)); return m?(m[1]==="You"?"Y":m[1].charAt(0)+m[2]):String(name).charAt(0).toUpperCase(); }
function listNames(a){ return a.length<=2?a.join(" and "):a.slice(0,-1).join(", ")+" and "+a[a.length-1]; }
function plural(n,w){ return n+" "+w+(n===1?"":"s"); }
function seatNo(s){ return s+1; }
function now(){ return (window.performance&&performance.now)?performance.now():Date.now(); }
var RW={11:"Jack",12:"Queen",13:"King",14:"Ace",15:"Joker"};
function faceWord(id){ return RW[E.rank(id)]||String(E.rank(id)); }

/* ================= registration: the new-game hooks ================= */
var GLYPHS={
  hand:'<path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11M11 11V4a1.5 1.5 0 0 1 3 0v7M14 11V5.5a1.5 1.5 0 0 1 3 0V12M17 10.5a1.5 1.5 0 0 1 3 0V15c0 3.5-2.5 6-6 6h-1.5c-2.2 0-3.6-.9-4.9-2.5L4 14.5a1.5 1.5 0 0 1 2.3-1.9L8 14.5"/>',
  pyramid:'<path d="M12 3.5L21 19.5H3z"/><path d="M12 3.5v16M7.5 11.5h9"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>'
};
var registered=false;
function register(){
  var B=BG(); if(!B||registered) return; registered=true;
  if(B.icon&&B.icon.add){ Object.keys(GLYPHS).forEach(function(k){ B.icon.add(k,GLYPHS[k]); }); if(B.icon.seal&&B.icon.seal.set) B.icon.seal.set(GAME,"hand"); }
  if(B.stage&&B.stage.register) B.stage.register(GAME,{motifs:["hand","pyramid","sun","cards"]});
}
/* the music: a dry minor-and-dorian style with its own 10 original song titles (Sound.addStyle, sound.js) */
if(window.Sound&&Sound.addStyle&&!(Sound.hasStyle&&Sound.hasStyle(GAME))){
  Sound.addStyle(GAME,{ scales:["minor","dorian","minor","mixo"], bpm:[104,132], swing:0.08, sev:false, leadVol:0.08, waves:["triangle","square","triangle"], bassKind:"walk",
    progs:[[0,5,6,4],[0,3,4,0],[0,6,5,4],[0,4,5,3],[0,2,6,4],[0,5,3,4],[0,6,3,4],[0,3,6,4]],
    bridge:[[5,6,4,4],[3,4,0,0],[2,3,4,4],[6,5,4,0]],
    rhythms:[[1,0,1,1,1,0,1,1],[1,1,0,1,1,0,1,0],[1,0,0,1,1,0,1,1],[1,0,1,0,1,1,0,1]],
    chordSteps:[0,2,4],
    drums:[{kick:[1,0,0,0,1,0,0,0],snare:[0,0,1,0,0,0,1,0],sv:0.07,hat:[1,0,1,0,1,0,1,0],hv:0.035},{kick:[1,0,0,1,0,0,1,0],snare:[0,0,1,0,0,1,0,0],sv:0.07,hat:[1,1,1,1,1,1,1,1],hv:0.03},{kick:[1,0,1,0,1,0,0,1],snare:[0,1,0,0,0,1,0,1],sv:0.06,hat:[0,1,0,1,0,1,0,1],hv:0.035}],
    titles:["Slap the Sphinx","Double Trouble on the Nile","Sandwich of Pharaohs","Burn One, Lose One","The Queen's Two Chances","Hands Like Scarabs","Tomb Raider Tempo","Sand in the Deck","Under the Pyramid Moon","Fast Hands, Slow Camel"] },
    {wave:"triangle",reg:-1});
}

/* ================= state ================= */
var cfg={version:E.VERSIONS[0].id,over:{},humans:1,cpus:2,speed:"medium",skill:"normal",sk:[],auto:onTV()};
var G=null, gen=0, timer=null, busy=false, intent=[];
var ui={dealing:false,dealSkip:false,winShown:-1,result:false,rulesOpen:false,finished:-1,takeKey:"",needSync:false,lastTurn:-1,landAt:0,pre:null,ans:null,cont:false,fpClosedAt:0,say:null};
var stats={ms:0}, clock0=0, clockSent=0;
var seatEls=[], standEls=[], disp=[], GEO=null, pm={live:[],dead:[],hid:0,liveN:0,deadN:0}, zTop=40, cpuT=[], sw={list:[],t:0}, bannerTok=0;
var SHORT={standard:"Standard",pagat:"Pagat",bicycle:"Bicycle",corse:"Corse",beggar:"Beggar"};
var SLAPCODES=["Space","KeyL","KeyA","KeyP","KeyZ","KeyM","KeyQ","KeyO"], SLAPNAMES=["Space","L","A","P","Z","M","Q","O"];

function nPlayers(){ return cfg.humans+cfg.cpus; }
function rawOpts(){ var x={}; for(var k in cfg.over) x[k]=cfg.over[k]; return E.versionOpts(cfg.version,x); }
/* the options the table is played with: the engine's normalize() plus the one agreement it does not cover (Last chance does nothing when
   nobody may slap back in, so the row is hidden then and the option is off) */
function curOpts(){ var o=E.normalize(rawOpts(),nPlayers()); if(o.noSlapIn) o.lastChance=false; return o; }
function versionOf(id){ return E.VERSIONS.filter(function(v){ return v.id===id; })[0]||E.VERSIONS[0]; }
function isHuman(s){ return !!(G&&G.players[s]&&G.players[s].human); }
function humanSeats(){ return G?G.players.map(function(p,s){ return p.human?s:-1; }).filter(function(s){ return s>=0; }):[]; }
function nHumans(){ return humanSeats().length; }
function liveGame(){ return !!(G&&!G.over); }
function setupShown(){ return $("setup").style.display!=="none"; }
function paused(){ return liveGame()&&setupShown(); }
function nm(s){ return G.players[s].name; }
function liveCount(){ return G?G.pile.length-G.pd:0; }

/* the play clock (Victory's time, and the House Time limit's clock): it runs while the table is on screen */
function clockOn(){ clock0=(liveGame()&&!document.hidden&&!setupShown()&&!ui.dealing)?Date.now():0; }
function clockOff(){ if(clock0){ stats.ms+=Math.max(0,Date.now()-clock0); clock0=0; } }
function playMs(){ return stats.ms+(clock0?Math.max(0,Date.now()-clock0):0); }
function fmtTime(ms){ var s=Math.max(0,Math.round(ms/1000)), h=Math.floor(s/3600), m=Math.floor(s/60)%60, x=s%60; return (h?h+":"+String(m).padStart(2,"0"):String(m))+":"+String(x).padStart(2,"0"); }

function toast(m,o){
  var t=$("toast"); t.textContent=m; var B=BG();
  if(luxe()&&B.toast){ B.toast(m,Object.assign({icon:"info",ms:2600},o||{})); return; }
  t.classList.add("show"); clearTimeout(toast._t); toast._t=setTimeout(function(){ t.classList.remove("show"); },2200);
}
function focusIn(el){ var B=BG(); if(!el) return; if(B&&B.focus&&B.focus.enabled) B.focus.set(el); else { try{ el.focus({preventScroll:true}); }catch(e){ el.focus(); } } }
function focusTV(el){ var B=BG(); if(el&&B&&B.focus&&B.focus.enabled&&onTV()) setTimeout(function(){ if(el.isConnected&&!el.hidden&&el.getClientRects().length&&!el.disabled) B.focus.set(el); },0); }
function armBack(){ var B=BG(); if(B&&B.back&&B.back.arm) B.back.arm(); }
function hubHref(){ var B=BG(); return B&&B.back&&B.back.hub?B.back.hub():"../index.html"; }

/* ================= names ================= */
var nameUI=null;
function humanNames(n){ var B=BG(); if(!n) return []; return nameUI&&B&&B.names?B.names.list(n,nameUI.values()):null; }
function mountNames(){ var B=BG(); if(!B||!B.names||nameUI) return; nameUI=B.names.mount("#nameCard",{count:Math.max(1,cfg.humans),seat:function(i){ return seatNo(i); },onChange:function(){ drawSeats(); }}); }
function cpuNames(n,human){ var a=[]; try{ if(window.Names&&n>0) a=window.Names.pick(n,(human||[]).concat(["You"]))||[]; }catch(e){} while(a.length<n) a.push("Computer "+(a.length+1)); return a; }
function seatNames(){
  var hn=humanNames(cfg.humans), out=[], i;
  for(i=0;i<cfg.humans;i++) out.push(hn?hn[i]:cfg.humans===1?"You":"Player "+(i+1));
  for(i=0;i<cfg.cpus;i++) out.push("Computer "+(i+1));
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
    vs.innerHTML=E.VERSIONS.map(function(v){ return '<button type="button" class="bg-version" role="radio" data-value="'+v.id+'" data-v="'+v.id+'" aria-checked="false"><span class="bg-version__title">'+esc(v.name)+'</span><span class="bg-version__meta">'+esc(v.tag)+'</span></button>'; }).join("");
    vs.querySelectorAll(".bg-version").forEach(function(d){ d.addEventListener("click",function(){ if(cfg.version!==d.dataset.v){ cfg.version=d.dataset.v; cfg.over={}; } drawSetup(); }); });
  }
  vs.querySelectorAll(".bg-version[data-v]").forEach(function(d){ var on=cfg.version===d.dataset.v; d.classList.toggle("on",on); d.setAttribute("aria-checked",String(on)); });
  var v=versionOf(cfg.version);
  $("versionDesc").innerHTML="<b>"+esc(v.name)+".</b> "+esc(v.desc);
}
/* 2 to 8 players (E.MINP..E.MAXP): people and computers are counted apart, each on its own stepper (- value +) */
function clampSeats(){
  var mx=E.MAXP||8, mn=E.MINP||2;
  cfg.humans=clamp(cfg.humans|0,0,mx); cfg.cpus=clamp(cfg.cpus|0,0,mx);
  if(cfg.humans+cfg.cpus<mn) cfg.cpus=mn-cfg.humans;
  if(cfg.humans+cfg.cpus>mx) cfg.cpus=mx-cfg.humans;
}
function stepper(box,label,get,set,lo,hi){
  if(!box.querySelector(".bg-stepper__btn")){
    box.innerHTML='<button type="button" class="bg-stepper__btn" data-step="-1" aria-label="Fewer '+esc(label)+'">'+(icon("minus")||"&minus;")+'</button><output class="bg-stepper__val" aria-live="polite"></output><button type="button" class="bg-stepper__btn" data-step="1" aria-label="More '+esc(label)+'">'+(icon("plus")||"+")+"</button>";
    box.querySelectorAll(".bg-stepper__btn").forEach(function(b){ b.addEventListener("click",function(){ if(b.disabled) return; set(get()+(+b.dataset.step)); clampSeats(); drawSetup(); }); });
  }
  var v=get(), bs=box.querySelectorAll(".bg-stepper__btn"), a=document.activeElement;
  if(!bs[0].querySelector("svg")&&icon("minus")){ bs[0].innerHTML=icon("minus"); bs[1].innerHTML=icon("plus"); }   // the icons arrive with ui.js (deferred)
  box.querySelector("output").textContent=String(v);
  bs[0].disabled=v<=lo; bs[1].disabled=v>=hi;
  bs[0].setAttribute("aria-label","Fewer "+label+" ("+v+")"); bs[1].setAttribute("aria-label","More "+label+" ("+v+")");
  if(a&&a.disabled&&box.contains(a)) focusIn(a===bs[0]?bs[1]:bs[0]);   // never leave the focus on a disabled button
}
function drawSeats(){
  clampSeats();
  var mx=E.MAXP||8, mn=E.MINP||2;
  stepper($("humanSeg"),onTV()?"players on this TV":"players on this phone",function(){ return cfg.humans; },function(v){ cfg.humans=v; },0,mx);
  stepper($("cpuSeg"),"computer players",function(){ return cfg.cpus; },function(v){ cfg.cpus=v; },Math.max(0,mn-cfg.humans),mx-cfg.humans);
  if(nameUI) nameUI.count(Math.max(0,cfg.humans));
  $("nameCard").closest("section").hidden=cfg.humans===0;
  var o=curOpts(), n=nPlayers(), names=seatNames(), dk=E.deckCount(o,n), tot=E.totalCards(o,n), per=Math.floor(tot/n), left=tot-per*n;
  $("seatTokens").innerHTML=names.map(function(x,i){ return '<span class="bg-token" data-seat="'+seatNo(i)+'" aria-hidden="true">'+esc(initials(x))+"</span>"; }).join("");
  $("seatHead").textContent=n+" at the table"+(cfg.humans===0?" · watch mode":cfg.humans>1?" · "+cfg.humans+" share this "+(onTV()?"TV":"phone"):"");
  $("deckLine").textContent=(dk===1?"1 deck":"2 decks")+" · "+tot+" cards"+(E.jokersIn(o)?" (with jokers)":"");
  $("seatNote").textContent=per+" each"+(left?", "+left+" get one more":"");
  $("lenNote").textContent=E.lengthNote(o,n);
  $("autoRow").setAttribute("aria-checked",String(!!cfg.auto)); $("autoRow").hidden=cfg.humans===0;
  syncStart();
}
/* the rows on show: the engine's houseRows (already filtered for the Version, the player count and what a row needs), without the rows
   normalize() would undo (a row whose switch cannot change the options: it would flip back by itself) and the one it does not cover */
function noopRow(h,o,n){
  if(h[2]!=="bool") return false;
  var key=h[0], a, b;
  if(key==="lastChance"&&o.noSlapIn) return true;
  a=JSON.parse(JSON.stringify(o)); b=JSON.parse(JSON.stringify(o)); a[key]=true; b[key]=false; E.normalize(a,n); E.normalize(b,n);
  return a[key]===b[key];
}
function houseList(o,n){ return E.houseRows(o.version,n,o).filter(function(h){ return !noopRow(h,o,n); }); }
function choiceLabel(key,c,n){
  if(key==="timeLimit") return c?c+" min":"No limit";
  if(key==="decks"){ if(!c){ var a=E.deckCount({version:cfg.version,decks:0},n); return "Auto ("+a+(a===1?" deck)":" decks)"); } return c+(c===1?" deck":" decks"); }
  return String(c);
}
function drawHouse(){
  var o=curOpts(), n=nPlayers(), box=$("houseRules");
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
          h[3].map(function(c){ return '<option value="'+esc(c)+'"'+(String(o[key])===String(c)?" selected":"")+">"+esc(choiceLabel(key,c,n))+"</option>"; }).join("")+"</select>";
        row.querySelector("select").addEventListener("change",function(e){ var m=h[3].filter(function(c){ return String(c)===e.target.value; })[0]; cfg.over[key]=m!==undefined?m:e.target.value; drawSetup(); });
      }
      box.appendChild(row);
    });
  });
  syncRules();
}
function changedRules(){ var n=nPlayers(), base=E.normalize(E.versionOpts(cfg.version,{}),n), o=curOpts(); return houseList(o,n).filter(function(h){ return String(o[h[0]])!==String(base[h[0]]); }).length; }
function syncRules(){
  var n=changedRules(), v=versionOf(cfg.version), open=ui.rulesOpen;
  $("rulesDesc").textContent=n?n+(n===1?" rule":" rules")+" changed from "+v.name:"As in "+v.name+". Open it to change any rule.";
  $("rulesToggle").setAttribute("aria-expanded",String(open)); $("houseRules").hidden=!open; $("rulesLegend").hidden=!open;
}
function skillNote(){ $("skillNote").textContent=BR&&BR.NOTE?BR.NOTE:"Skill sets how fast the computers slap and how often they miss."; }
function drawSetup(){ clampSeats(); drawVersions(); drawSeats(); drawHouse(); skillNote(); syncStart(); }
$("rulesToggle").addEventListener("click",function(){ ui.rulesOpen=!ui.rulesOpen; syncRules(); });
function setSpeedSeg(){ cfg.speed=normSpeed(cfg.speed); window.bgGameSpeed=cfg.speed; $("speedSeg").querySelectorAll("button").forEach(function(x){ var on=x.dataset.s===cfg.speed; x.classList.toggle("on",on); x.setAttribute("aria-pressed",String(on)); }); }
$("speedSeg").querySelectorAll("button").forEach(function(b){ b.addEventListener("click",function(){ cfg.speed=b.dataset.s; setSpeedSeg(); save(); }); });
/* brief 124: EACH COMPUTER ITS OWN SKILL. cfg.sk = ["", "hard", ...] for the 1st, 2nd ... computer ("" = the Computer skill row, "all the same"). The buttons under that row are BGUI.eachSkill (ui/ui.js); Party Mode has the same on its seat cards */
function skList(a){ return (Array.isArray(a)?a:[]).slice(0,16).map(function(v){ return v?normSkill(v):""; }); }
function skIn(g){ var k=0, a=cfg.sk||[]; g.players.forEach(function(p){ if(p.human||p.neutral) return; p.skill=a[k++]||cfg.skill; }); }   // every brain reads the player's own skill first
function skEach(){ var B=BG(); if(!B||!B.eachSkill) return;
  B.eachSkill({seg:"#skillSeg",n:cfg.cpus,all:cfg.skill,list:cfg.sk,names:G&&!G.over?G.players.filter(function(p){ return !p.human&&!p.neutral; }).map(function(p){ return p.name; }):null,
    on:function(l,a){ cfg.sk=l; cfg.skill=a; setSkillSeg(); save(); }}); }
function setSkillSeg(){
  cfg.skill=normSkill(cfg.skill);
  if(G) skIn(G);
  $("skillSeg").querySelectorAll("button").forEach(function(x){ var on=x.dataset.k===cfg.skill; x.classList.toggle("on",on); x.setAttribute("aria-pressed",String(on)); });
  skEach();
}
$("skillSeg").querySelectorAll("button").forEach(function(b){ b.addEventListener("click",function(){ cfg.skill=b.dataset.k; cfg.sk=[]; setSkillSeg(); save(); }); });
function setAuto(on){ cfg.auto=!!on; $("autoRow").setAttribute("aria-checked",String(cfg.auto)); $("autoBtn").setAttribute("aria-checked",String(cfg.auto)); }
$("autoRow").addEventListener("click",function(){ setAuto(!cfg.auto); save(); });
$("autoBtn").addEventListener("click",function(){ setAuto(!cfg.auto); save(); syncControls(); drive(); });   // the switch and the status line show it (a toast would cover the table)
setSpeedSeg();
function deviceCopy(){
  var tv=onTV(), t=tv?"Players on this TV":"Players on this phone";
  $("humansTitle").textContent=t; $("humanSeg").setAttribute("aria-label",t);
  $("humansDesc").textContent="0 = watch the computers play. Two or more share the "+(tv?"remote":"phone")+", each with a Slap button.";
  var hb=$("humanSeg").querySelectorAll(".bg-stepper__btn"); if(hb.length) drawSeats();   // the stepper's labels name the device too
  syncControls();
}
function subParts(parts){ return parts.map(function(s,i){ return '<span class="eg-nw">'+esc(s)+(i<parts.length-1?" ·":"")+"</span>"; }).join(" "); }
function syncStart(){
  skEach();
  var rb=$("resumeBtn"), sb=$("startBtn"), resumable=rb.style.display!=="none";
  $("startLabel").textContent=resumable?"New game":"Start Egyptian War";
  var parts=[nPlayers()+" players",SHORT[cfg.version]||"Standard"];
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
  if(G&&!G.over) s="Card "+G.plays+" · "+G.n+" players";
  $("resumeLabel").textContent="Resume"; $("resumeSub").textContent=s;
}
function menuResult(){
  if(!resultDue()) return;
  ui.result=true; $("resumeBtn").style.display="block";
  $("resumeLabel").textContent="See the result"; $("resumeSub").textContent=G.winner>=0?nm(G.winner)+(nm(G.winner)==="You"?" win":" wins"):"A draw";
  saveBar.refresh(); syncStart(); barTitle();
}
function showSetup(on,resume){
  var s=$("setup"), b=document.body, se=document.scrollingElement||document.documentElement, y=se.scrollTop;
  if(on){ clockOff(); clearCpu(); clearSlaps(); }
  s.style.display=on?"":"none";
  b.classList.toggle("eg-in-setup",on); b.classList.toggle("bg-app--scene",on); b.classList.toggle("bg-app--felt",!on);
  $("menuBtn").hidden=on;
  if(on){ closeSheets(); closeWin(); syncStart(); }
  if(y) se.scrollTop=0;
  if(!on&&G){
    if(!busy&&!ui.dealing) sync(); else ui.needSync=true;
    clockOn();
    if(resume){
      if(ui.result){ ui.result=false; setTimeout(function(){ if(G&&G.over&&!setupShown()) openWin(); },250); }
      else { ui.landAt=now(); planCpu(); drive(); }   // the computers' reflexes start again from the card on the table
    }
    armBack();
    focusTV(mainControl());
  }
  barTitle();
  var B=BG(); if(luxe()&&B.toast&&B.toast.place) B.toast.place();
}
function barTitle(){
  var e=$("barEyebrow"); if(!e) return;
  var t=paused()?"Paused":setupShown()?(liveGame()?"Game in progress":(ui.result?"Game over":"New game")):(!G?"New game":G.over?"Game over":ui.dealing?"The deal":"Card "+G.plays);
  if(e.textContent!==t) e.textContent=t;
}

/* ================= saving ================= */
function pack(){ if(!G) return null; return {G:JSON.parse(JSON.stringify(G)),cfg:JSON.parse(JSON.stringify(cfg)),stats:{ms:Math.round(playMs())}}; }
function save(){ if(!G) return; if(G.over){ Saves.del(GAME,"auto"); return; } var pk=pack(); if(pk) Saves.auto(GAME,pk); }
function loadSaved(d){
  if(!d||!d.G||d.G.id!=="egyptian"||d.G.v!==E.VER) throw new Error("not an Egyptian War save");
  var bad=E.check(d.G); if(bad.length) throw new Error("save fails its check: "+bad[0]);
  gen++; clearTimeout(timer); clearCpu(); clearSlaps(); busy=false; intent=[];
  G=d.G; var c=d.cfg||{}; for(var k in c) if(Object.prototype.hasOwnProperty.call(cfg,k)) cfg[k]=c[k];
  cfg.version=versionOf(cfg.version).id; cfg.speed=normSpeed(cfg.speed); setSpeedSeg(); cfg.skill=normSkill(c.skill); cfg.sk=skList(c.sk); setSkillSeg(); setAuto(cfg.auto);
  stats={ms:Math.max(0,+((d.stats||{}).ms)||0)}; clock0=0; clockSent=stats.ms;
  ui.winShown=-1; ui.result=false; ui.finished=-1; ui.rid=G.over?"":recId(); ui.dealing=false; ui.takeKey=""; ui.landAt=now(); ui.pre=null;
  closeSheets(); closeWin();
  startUI(); showSetup(false); drawSetup(); clockOn(); armBack(); planCpu(); drive();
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
function applySettings(s){
  s=s||{}; cfg.version=versionOf(s.version).id; cfg.over=s.over||{}; cfg.humans=s.humans!=null?s.humans:1; cfg.cpus=s.cpus!=null?s.cpus:2;
  cfg.speed=normSpeed(s.speed); cfg.skill=normSkill(s.skill); cfg.sk=skList(s.sk); cfg.auto=s.auto!=null?!!s.auto:onTV();
  setSpeedSeg(); setSkillSeg(); setAuto(cfg.auto); drawSetup();
}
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
/* a fresh page with an unfinished game saved: the dock offers Continue (gold) next to New game, so it is on screen without scrolling */
function contOffer(){
  ui.cont=false; if(G) return false;
  var a=null; try{ a=Saves.get?Saves.get(GAME,"auto"):null; }catch(e){ a=null; }
  var d=a&&a.data; if(!d||!d.G||d.G.over||d.G.id!=="egyptian") return false;
  ui.cont=true; $("resumeBtn").style.display="block"; $("resumeLabel").textContent="Continue";
  $("resumeSub").textContent="Card "+(+d.G.plays||0)+" · "+d.G.n+" players"+(Saves.when&&a.ts?" · "+Saves.when(a.ts):"");
  syncStart(); return true;
}
// the new game is dealt before the table shows, so the old game never flashes back
$("startBtn").addEventListener("click",function(){ Sound.skip(); closeSheets(); closeWin(); startGame(null); showSetup(false); armBack(); intro(gen); });

/* ================= a new game ================= */
function startGame(prev){
  gen++; clearTimeout(timer); clearCpu(); clearSlaps(); clampSeats(); busy=false; intent=[];
  var n=nPlayers(), hn=humanNames(cfg.humans)||[], i;
  for(i=hn.length;i<cfg.humans;i++) hn.push(cfg.humans===1?"You":"Player "+(i+1));
  var cn=cpuNames(cfg.cpus,hn), players=[];
  for(i=0;i<n;i++){ var h=i<cfg.humans; players.push({name:h?hn[i]:cn[i-cfg.humans],human:h,skill:h?null:(cfg.sk&&cfg.sk[i-cfg.humans])||normSkill(cfg.skill)}); }
  G=E.newGame(curOpts(),players,null,prev||null);
  stats={ms:0}; clock0=0; clockSent=0; ui.winShown=-1; ui.result=false; ui.finished=-1; ui.rid=recId(); ui.takeKey=""; ui.lastTurn=-1; ui.landAt=0; ui.pre=null; ui.ans=null; ui.say=null;
  ui.dealing=true; ui.dealSkip=false;
  startUI(); save();
}
function startUI(){
  Sound.music(GAME);
  C.injectCSS();
  buildTable();
}

/* ================= the table: seats, geometry, cards ================= */
var SIZES=[[11,4.3,0],[9.8,4,0],[8.8,3.7,0],[7.6,3.4,0],[6.4,3.1,0],[5.2,2.9,0],[3.4,2.9,1],[2.8,2.5,1]];   // plate width, height (rem), mini (no name)
var SIZES_TV=[[12,5.6,0],[11,5.3,0]].concat(SIZES);   // the TV: a plate first tall enough for the name and two lines under it (the second line spilled out of the plate)
function buildTable(){
  var t=$("etable"), cards=$("ecards");
  seatEls.forEach(function(el){ el.remove(); }); seatEls=[]; cards.innerHTML=""; pm={live:[],dead:[],hid:0,liveN:0,deadN:0}; zTop=40;
  disp=G.players.map(function(){ return 0; });
  G.players.forEach(function(p,s){
    var el=document.createElement("div"); el.className="eg-seat"; el.setAttribute("data-s",s); el.setAttribute("data-seat",seatNo(s));
    el.innerHTML='<span class="eg-stk" aria-hidden="true">'+C.backHTML()+'<b class="eg-n">0</b></span><span class="eg-who"><span class="eg-nm"><span class="bg-token" data-seat="'+seatNo(s)+'" aria-hidden="true">'+esc(initials(p.name))+'</span><span class="eg-name">'+esc(p.name)+"</span>"+
      (p.human?"":'<span class="eg-cpu" title="Computer">'+icon("cpu")+"</span>")+'</span><span class="eg-sub"></span></span><span class="bg-token eg-tkm" data-seat="'+seatNo(s)+'" aria-hidden="true">'+esc(initials(p.name))+"</span>";
    el.addEventListener("click",function(){ tapSeat(s); });
    t.insertBefore(el,cards); seatEls.push(el);
  });
  $("game").classList.toggle("is-multi",G.n>2); $("game").classList.toggle("is-big",G.n>=5);
  buildStand(); buildPads();
}
function ring(n,W,H,pw,ph,pad){
  var rx=(W-pw)/2-pad, ry=(H-ph)/2-pad, out=[], i;
  var sq=function(v){ return (v<0?-1:1)*Math.sqrt(Math.abs(v)); };   // a squarer ring: the plates stand nearer the corners, the middle stays free for a big pile
  for(i=0;i<n;i++){ var a=Math.PI+i*2*Math.PI/n, x=W/2+rx*sq(Math.sin(a)), y=H/2-ry*sq(Math.cos(a)); out.push({x:x-pw/2,y:y-ph/2,w:pw,h:ph}); }   // seat 0 at the bottom, then clockwise (to its left)
  return out;
}
function hits(a,b,g){ return a.x<b.x+b.w+g&&b.x<a.x+a.w+g&&a.y<b.y+b.h+g&&b.y<a.y+a.h+g; }
function platesOk(rects,g,W,H){
  for(var i=0;i<rects.length;i++){ var r=rects[i]; if(r.x<-1||r.y<-1||r.x+r.w>W+1||r.y+r.h>H+1) return false; for(var j=i+1;j<rects.length;j++) if(hits(r,rects[j],g)) return false; }
  return true;
}
/* the biggest pile (a fan of F cards, the challenge chip above, the pile line and the banner below) that fits in the middle of the plates */
function fitPile(rects,W,H,rem,tv,F,chalH,infoH,banH,dy){
  var cx=W/2, cy=H/2+(dy||0), gap=rem*.25, hi=Math.floor(rem*(tv?8:clamp(W*.36/rem,4.8,9))), lo=Math.floor(rem*2), cw, r;   // big cards (the CEO, 2026-12-27: "They should be bigger")
  for(cw=hi;cw>=lo;cw-=2){
    var ch=cw*1.42, fw=cw*(1+(F-1)*.34), fh=ch*1.16, rw=Math.max(fw*.8,rem*(tv?10.5:10)), total=chalH+fh+infoH+banH, y0=cy-total/2;
    var bw=Math.max(rw,Math.min(W*.94,rem*(tv?14:11)));   // the banner's band is kept free this wide
    var A={x:cx-fw/2-cw*.2,y:y0+chalH,w:fw+cw*.34,h:fh}, B1={x:cx-rw/2,y:y0,w:rw,h:chalH}, B2={x:cx-bw/2,y:y0+chalH+fh,w:bw,h:infoH+banH}, ok=true;
    if(A.x<0||A.x+A.w>W||y0<0||y0+total>H) ok=false;
    for(r=0;ok&&r<rects.length;r++) if(hits(A,rects[r],gap)||hits(B1,rects[r],gap)||hits(B2,rects[r],gap)) ok=false;
    if(ok) return {cw:cw,ch:ch,fw:fw,fh:fh,rw:rw,total:total,y0:y0,ok:true};
  }
  cw=lo; var c2=cw*1.42, f2=cw*(1+(F-1)*.34), h2=c2*1.16, t2=chalH+h2+infoH+banH;
  return {cw:cw,ch:c2,fw:f2,fh:h2,rw:Math.max(f2*.8,rem*8),total:t2,y0:cy-t2/2,ok:false};
}
/* the pile may sit a little above or below the middle when that lets a bigger pile (or bigger plates) fit between the seats */
var DYS=[0,.05,-.05,.1,-.1,.15,-.15,.2,-.2];
function bestPile(rects,W,H,rem,tv,F,chalH,infoH,banH){
  var f=null, q;
  for(q=0;q<DYS.length;q++){ var g=fitPile(rects,W,H,rem,tv,F,chalH,infoH,banH,Math.round(DYS[q]*H)); if(!f||(g.ok&&!f.ok)||(g.ok===f.ok&&g.cw>f.cw+1)) f=g; }
  return f;
}
function layout(){
  var t=$("etable"), W=t.clientWidth, H=t.clientHeight;
  if(!G||!W||!H) return false;
  var rem=remPx(), tv=onTV(), n=G.n, pad=Math.round(rem*.35), F=5, chalH=rem*1.7, infoH=rem*(tv?1.75:1.25), banH=rem*(tv?7.5:5), good=rem*(tv?6:4.8), best=null, pick=null, k, SZ=tv?SIZES_TV:SIZES;   // F: the last five cards of the pile, fanned (a double or a sandwich needs three)
  for(k=0;k<SZ.length;k++){
    var sz=SZ[k], pw=Math.round(rem*sz[0]), ph=Math.round(rem*sz[1]), rects=ring(n,W,H,pw,ph,pad);
    if(!platesOk(rects,rem*.2,W,H)) continue;
    var f=bestPile(rects,W,H,rem,tv,F,chalH,infoH,banH), cand={pw:pw,ph:ph,mini:!!sz[2],rects:rects,f:f};
    if(!best||(f.ok&&!best.f.ok)||(f.ok===best.f.ok&&f.cw>best.f.cw)) best=cand;
    if(f.ok&&f.cw>=good){ pick=cand; break; }
  }
  var L=pick||best;
  if(!L){ var z=SZ[SZ.length-1], pw2=Math.round(rem*z[0]), ph2=Math.round(rem*z[1]), r2=ring(n,W,H,pw2,ph2,pad); L={pw:pw2,ph:ph2,mini:true,rects:r2,f:bestPile(r2,W,H,rem,tv,F,chalH,infoH,banH)}; }
  var f2=L.f, cx=W/2;
  GEO={W:W,H:H,rem:rem,tv:tv,F:F,pw:L.pw,ph:L.ph,mini:L.mini,cw:f2.cw,ch:f2.ch,step:f2.cw*.34,cx:cx,fw:f2.fw,rw:f2.rw,
    chalTop:f2.y0,fanTop:f2.y0+chalH+(f2.fh-f2.ch)/2,infoTop:f2.y0+chalH+f2.fh,banY:f2.y0+chalH+f2.fh+infoH+banH/2,rects:L.rects};
  seatEls.forEach(function(el,s){
    var r=L.rects[s]; el.style.left=Math.round(r.x)+"px"; el.style.top=Math.round(r.y)+"px"; el.style.width=r.w+"px"; el.style.height=r.h+"px";
    el.style.setProperty("--sw",((r.h-rem*.6)/1.42).toFixed(1)+"px"); el.classList.toggle("is-mini",L.mini);
  });
  $("ecards").style.setProperty("--cw",GEO.cw+"px");
  var ch=$("echal"), pi=$("epinfo"), hit=$("ehit"), bn=$("ebanner"), hw=Math.max(f2.fw,f2.rw);
  ch.style.left=Math.round(cx)+"px"; ch.style.top=Math.round(GEO.chalTop)+"px"; ch.style.maxWidth=Math.round(f2.rw)+"px";
  pi.style.left=Math.round(cx)+"px"; pi.style.top=Math.round(GEO.infoTop)+"px";
  hit.style.left=Math.round(cx-hw/2)+"px"; hit.style.top=Math.round(GEO.chalTop+chalH)+"px"; hit.style.width=Math.round(hw)+"px"; hit.style.height=Math.round(f2.fh+infoH)+"px";
  var bt=GEO.banY-banH/2, bb=GEO.banY+banH/2, lo2=0, hi2=W;   // the banner is as wide as the free gap between the plates beside it (at most 16 rem)
  L.rects.forEach(function(r){ if(r.y<bb+2&&r.y+r.h>bt-2){ if(r.x+r.w/2<cx) lo2=Math.max(lo2,r.x+r.w+rem*.25); else hi2=Math.min(hi2,r.x-rem*.25); } });
  var bwid=Math.round(Math.max(rem*9,Math.min(W*.94,rem*(tv?27:16),2*Math.min(cx-lo2,hi2-cx))));   // the TV: wide enough that the line under the title stays on one line
  bn.style.left=Math.round(cx)+"px"; bn.style.top=Math.round(bt)+"px"; bn.style.maxWidth=bwid+"px"; bn.style.setProperty("--bw",bwid+"px");   // the banner hangs from the top of its band: a second line grows down, never over the pile line
  return true;
}
function T(p){ return "translate("+p.x.toFixed(1)+"px,"+p.y.toFixed(1)+"px) rotate("+(p.r||0)+"deg) scale("+(p.k==null?1:p.k)+")"; }
function place(el,p){ el._p=p; el.style.transform=T(p); }
function move(el,p,ms,o){
  o=o||{}; var from=el._p||p; place(el,p);
  if(o.front) el.style.zIndex=++zTop;
  if(reduced()||!el.animate||!ms) return Promise.resolve();
  var kf=[{transform:T(from)},{transform:T(p)}];
  if(o.lift){ var m={x:(from.x+p.x)/2,y:(from.y+p.y)/2-(GEO?GEO.ch*.12:10),r:p.r,k:(p.k==null?1:p.k)*1.06}; kf=[{transform:T(from)},{transform:T(m),offset:.5},{transform:T(p)}]; }
  try{ var a=el.animate(kf,{duration:ms,delay:o.delay||0,easing:o.ease||"cubic-bezier(.22,.7,.2,1)",fill:"backwards"}); return a.finished.then(function(){},function(){}); }catch(e){ return Promise.resolve(); }
}
function markWild(el,id){ if(el) el.classList.toggle("is-wild",id!=null&&!!(G&&E.isWild(G.o,id))); }
function flipUp(el,id,ms){
  if(id!=null){ C.setFace(el,id); markWild(el,id); }
  el.classList.add("is-up");
  if(reduced()||!el.animate) return Promise.resolve();
  try{ return el.firstElementChild.animate([{transform:"rotateY(180deg)"},{transform:"rotateY(0deg)"}],{duration:ms,easing:"cubic-bezier(.3,.6,.25,1)"}).finished.then(function(){},function(){}); }catch(e){ return Promise.resolve(); }
}
function newCard(id,up,pose){ var el=C.tableCard(id,up); if(up) markWild(el,id); el.style.zIndex=++zTop; $("ecards").appendChild(el); place(el,pose); return el; }
function stackPose(s){
  var stk=seatEls[s].querySelector(".eg-stk"), r=stk.getBoundingClientRect(), tr=$("etable").getBoundingClientRect(), k=r.width/GEO.cw;
  return {x:r.left-tr.left+r.width/2-GEO.cw/2,y:r.top-tr.top+r.height/2-GEO.ch/2,r:0,k:k};
}
function midPose(){ return {x:GEO.cx-GEO.cw/2,y:GEO.fanTop,r:0,k:1}; }
function fanPose(i,m){ return {x:GEO.cx-GEO.cw/2+(i-(m-1)/2)*GEO.step,y:GEO.fanTop,r:((i*7+3)%5-2)*1.6,k:1}; }
function deadPose(j,m){ return {x:GEO.cx-GEO.cw/2-(Math.max(1,m)-1)*GEO.step/2-GEO.cw*.14+j*2.5,y:GEO.fanTop+GEO.cw*.1-j*2.5,r:-5-j*2,k:1}; }

/* ---------- the pile: only the live cards are fanned face up; burned cards lie face down under them ---------- */
function clearPile(){ pm.live.forEach(function(x){ x.el.remove(); }); pm.dead.forEach(function(el){ el.remove(); }); pm={live:[],dead:[],hid:0,liveN:0,deadN:0}; }
function renderPile(){
  clearPile(); if(!G||!GEO) return;
  var L=E.live(G), shown=L.slice(Math.max(0,L.length-GEO.F)), j;
  pm.liveN=L.length; pm.hid=L.length-shown.length; pm.deadN=G.pd;
  shown.forEach(function(id){ pm.live.push({el:newCard(id,true,{x:0,y:0,r:0,k:1}),id:id}); });
  for(j=0;j<Math.min(3,G.pd);j++) pm.dead.push(newCard(null,false,{x:0,y:0,r:0,k:1}));
  layoutPile(0);
}
function layoutPile(ms){
  var m=pm.live.length;
  pm.dead.forEach(function(el,j){ el.style.zIndex=10+j; if(ms) move(el,deadPose(j,m),ms); else place(el,deadPose(j,m)); });
  pm.live.forEach(function(x,i){ x.el.style.zIndex=20+i; if(ms) move(x.el,fanPose(i,m),ms); else place(x.el,fanPose(i,m)); });
  pinfo();
}
function pinfo(){
  var t=pm.liveN+pm.deadN;
  $("epinfo").textContent=t?plural(t,"card")+(pm.deadN?" · "+pm.deadN+" burned":""):"";
}
function hitCards(idx,on){
  pm.live.forEach(function(x,i){ var li=i+pm.hid; x.el.classList.toggle("is-hit",!!on&&idx&&idx.indexOf(li)>=0); });
}

/* a seat count on screen. A won pile counts up (tweenNumber) */
function putCount(el,v){
  if(el._tw){ if(el._tw.to===v&&el._tw.end>Date.now()) return; el._tw=null; var B=BG(); if(B&&B.tweenNumber){ B.tweenNumber(el,v,v,0); return; } }
  if(el.textContent!==String(v)) el.textContent=String(v);
}
function setCount(s,v,tween){
  var el=seatEls[s]&&seatEls[s].querySelector(".eg-n"); if(!el) return;
  var from=disp[s]; disp[s]=v;
  var B=BG();
  if(tween&&B&&B.tweenNumber&&!reduced()&&from!==v){ var ms=sp(420); el._tw={to:v,end:Date.now()+ms+120}; B.tweenNumber(el,from,v,ms); } else putCount(el,v);
}
/* a line a computer says (Brain.talk) shows in place of its status for a moment */
function say(s,t){ if(!t) return; ui.say={s:s,t:t,until:Date.now()+2600}; setTimeout(function(){ if(G&&!ui.dealing) updateSeats(); },2700); }
function subText(s){
  var p=G.players[s];
  if(ui.say&&ui.say.s===s&&ui.say.until>Date.now()) return ui.say.t;
  if(p.out) return "Out";
  if(ui.dealing) return s===G.fp.dealer?"Dealer":"";
  if(G.over) return G.winners.indexOf(s)>=0?"Winner":"";
  var need=E.need(G)[0];
  if(need===s){
    if(G.phase==="play") return (G.chal&&G.chal.s!==s)?G.chal.left+(G.chal.left===1?" chance":" chances"):"Plays now";   // short: one line on the plate beside its stack
    return G.phase==="collect"?"Collects the pile":"Take over?";
  }
  if(G.chal&&G.chal.s===s) return "Challenger";
  if(!G.h[s].length) return E.canSlap(G,s)?"Slaps back in":"No cards";
  return "";
}
function updateSeats(){
  if(!G) return;
  var need=(!G.over&&!ui.dealing)?E.need(G)[0]:-1, hs=humanSeats();
  G.players.forEach(function(p,s){
    var el=seatEls[s]; if(!el) return;
    if(!ui.dealing&&!busy) disp[s]=G.h[s].length;
    putCount(el.querySelector(".eg-n"),disp[s]);
    el.querySelector(".eg-sub").textContent=subText(s);
    el.classList.toggle("is-turn",need===s&&!p.out);
    el.classList.toggle("is-answer",need===s&&G.phase==="play"&&!!G.chal&&G.chal.s!==s);
    el.classList.toggle("is-owner",!G.over&&!!G.chal&&G.chal.s===s&&need!==s);
    el.classList.toggle("is-out",!!p.out);
    el.classList.toggle("is-win",!!(G.over&&G.winners.indexOf(s)>=0));
    el.classList.toggle("is-me",!!p.human&&hs.length>0);
    el.setAttribute("aria-label",p.name+", "+disp[s]+(disp[s]===1?" card":" cards")+(el.querySelector(".eg-sub").textContent?", "+el.querySelector(".eg-sub").textContent:""));
  });
  chalChip();
}
function chalChip(){
  var c=$("echal"), t="";
  if(G&&!G.over&&!ui.dealing){
    if(G.phase==="collect"&&G.col&&G.col.why==="challenge") t=nm(G.col.s)+" wins the challenge";
    else if(G.chal) t=nm(G.chal.s)+"'s "+faceWord(G.chal.id)+" · "+G.chal.left+" left";
  }
  t=youFix(t); if(c.textContent!==t) c.textContent=t;
  if(t&&c.scrollWidth>c.clientWidth+1){   // a narrow chip: the short words (the Challenger tag on the plate says who), never cut short with dots
    var t2=youFix(G.phase==="collect"&&G.col&&G.col.why==="challenge"?nm(G.col.s)+" wins":G.chal?faceWord(G.chal.id)+" \u00b7 "+G.chal.left+" left":t);
    if(c.textContent!==t2) c.textContent=t2;
  }
}

/* ---------- the standings rail (TV, sideways phone, tablet): always sorted, leader first ---------- */
function buildStand(){
  var ul=$("estand"); ul.innerHTML=""; standEls=[];
  G.players.forEach(function(p,s){
    var li=document.createElement("li"); li.className="bg-player"; li.setAttribute("data-seat",seatNo(s)); li.setAttribute("data-s",s);
    li.innerHTML='<span class="eg-rk"></span><span class="bg-token" aria-hidden="true">'+esc(initials(p.name))+"</span>"+(p.human?"":'<span class="bg-player__cpu" title="Computer">'+icon("cpu")+"</span>")+
      '<span class="bg-player__txt"><span class="bg-player__name">'+esc(p.name)+'</span><span class="bg-player__meta"></span></span><span class="eg-bar" aria-hidden="true"><i></i></span>';
    ul.appendChild(li); standEls.push(li);
  });
}
function renderStand(){
  if(!G||!standEls.length) return;
  var rows, all=Math.max(1,G.total);
  if(!busy&&!ui.dealing) rows=E.standings(G);
  else {   // mid-animation: the counts on screen, places 1..N, never shared
    rows=G.players.map(function(p,s){ return {s:s,cards:disp[s],out:p.out}; });
    rows.sort(function(a,b){ return (a.out!==b.out?(a.out?1:-1):0)||(b.cards-a.cards)||(a.s-b.s); });
    rows.forEach(function(r,i){ r.place=i+1; });
  }
  var ul=$("estand"), B=BG(), before=standEls.map(function(li){ return li.getBoundingClientRect(); }), moved=false;
  rows.forEach(function(r,i){
    var li=standEls[r.s], c=(!busy&&!ui.dealing)?r.cards:disp[r.s];
    li.querySelector(".eg-rk").textContent=String(r.place);
    li.querySelector(".bg-player__meta").textContent=G.players[r.s].out?"Out":(onTV()&&G.n>=5)||(!onTV()&&G.n>2)?String(c):c+(c===1?" card":" cards");
    li.querySelector(".eg-bar > i").style.transform="scaleX("+Math.min(1,c/all).toFixed(3)+")";
    li.classList.toggle("is-out",!!G.players[r.s].out);
    if(ul.children[i]!==li){ ul.insertBefore(li,ul.children[i]||null); moved=true; }
  });
  if(moved&&B&&B.flip&&!reduced()) standEls.forEach(function(li,s){ B.flip(li,before[s],{ms:sp(320)}); });
  var turn=(!G.over&&!ui.dealing)?E.need(G)[0]:-1;
  if(B&&B.setTurn&&turn>=0){ B.setTurn(standEls[turn],{pulse:turn!==ui.lastTurn&&!setupShown()&&!document.hidden}); ui.lastTurn=turn; }
  else if(turn<0) standEls.forEach(function(li){ li.classList.remove("is-turn"); });
}

/* ---------- the log (suit symbols drawn as the cards' own pips) ---------- */
function youFix(t){
  var V={slaps:"slap",burns:"burn",takes:"take",wins:"win",deals:"deal",plays:"play",has:"have",is:"are",lets:"let",keeps:"keep",turns:"turn",answers:"answer",challenges:"challenge",collects:"collect",picks:"pick",made:"made",slapped:"slapped",'doesn\'t':"don't"};
  return String(t).replace(/(^|[.!?:] )You's/g,"$1Your").replace(/You's/g,"your").replace(/ (from|to|by|lets) You\b/g," $1 you")
    .replace(/(\bYou\b[^.!:]*?) and (burns|is|takes|wins|keeps)\b/g,function(m,a,v){ return a+" and "+V[v]; })
    .replace(/\bYou (slaps|burns|takes|wins|deals|plays|has|is|lets|keeps|turns|answers|challenges|collects|picks)\b/g,function(m,v){ return "You "+V[v]; })
    .replace(/\bYou (has) /g,"You have ");
}
function renderLog(){
  var ul=$("elog"); if(!G){ ul.innerHTML=""; return; }
  ul.innerHTML=G.log.slice(-6).map(function(e){ return "<li>"+C.pipText(esc(youFix(e.t)))+"</li>"; }).join("");
}

/* ---------- status line, the Slap / Play controls, chips ---------- */
function slapLine(o){
  if(!o.slaps) return "No slapping in this Version";
  var names=E.PATS.filter(function(k){ return k==="joker"?o.jokers:o[k]; }).map(function(k){ return E.PNAME[k]; });
  var wild=[]; if(o.wild2) wild.push("2s"); if(o.wildA) wild.push("Aces"); if(o.wildJ) wild.push("Jokers");
  var s="Slap: "+(names.length>4?names.slice(0,3).join(", ")+" +"+(names.length-3)+" more":names.join(", "));
  return s+(wild.length?" · "+wild.join(", ")+" wild":"");
}
function mainControl(){
  var sb=$("slapBtn"); if(!sb.hidden) return sb;
  var pad=$("epads").querySelector(".eg-pad"); if(pad&&!$("epads").hidden) return pad;
  var pb=$("playBtn"); if(!pb.hidden) return pb;
  if(!$("autoBtn").hidden) return $("autoBtn");
  return $("menuBtn");
}
function slapReady(s){ return !!G&&!G.over&&!ui.dealing&&G.o.slaps&&liveCount()>0&&E.canSlapNow(G,s)&&!sw.list.some(function(x){ return x.s===s; }); }
function updateSlapUI(){
  if(!G) return;
  var hs=humanSeats(), one=hs.length===1, tvk=onTV();
  var sb=$("slapBtn"), ready=one&&slapReady(hs[0]), spent=one&&G.o.slaps&&liveCount()>0&&!ready&&!G.over;
  sb.classList.toggle("is-idle",one&&!ready&&!spent); sb.classList.toggle("is-spent",!!spent);
  $("slapLabel").innerHTML=spent?"Slapped":'Slap<small>'+(tvk?"Press OK":coarse()?"or tap the pile":"or tap the pile · Space")+"</small>";
  $("ehit").classList.toggle("is-off",!(one&&G.o.slaps));
  $("epads").querySelectorAll(".eg-pad").forEach(function(b){
    var s=+b.dataset.s, r=slapReady(s), sp0=G.o.slaps&&liveCount()>0&&!r&&!G.over;
    b.classList.toggle("is-idle",!r&&!sp0); b.classList.toggle("is-spent",!!sp0);
  });
}
function buildPads(){
  var box=$("epads"); box.innerHTML="";
  var hs=humanSeats();
  hs.forEach(function(s,i){
    var b=document.createElement("button"); b.type="button"; b.className="eg-pad"; b.setAttribute("data-s",s); b.setAttribute("data-seat",seatNo(s));
    b.innerHTML="<b>Slap</b><span>"+esc(nm(s))+"</span>"+(onTV()?"":"<small>"+esc(SLAPNAMES[i]||"")+"</small>");
    if(i===0) b.setAttribute("data-focus-first","");
    b.addEventListener("click",function(){ humanSlap(s); });
    box.appendChild(b);
  });
}
function syncControls(){
  if(!G) return;
  var hs=humanSeats(), nh=hs.length, tvk=onTV(), need=(!G.over&&!ui.dealing)?E.need(G)[0]:-1, slapsOn=G.o.slaps;
  $("slapBtn").hidden=!(slapsOn&&nh===1); $("epads").hidden=!(slapsOn&&nh>1);
  var pb=$("playBtn"), mine=need>=0&&isHuman(need)&&G.phase==="play";
  pb.hidden=!nh||G.over||cfg.auto;
  pb.classList.toggle("is-idle",!mine);
  $("playLabel").textContent=ui.dealing?"Dealing":(nh>1&&mine?"Play a card · "+nm(need):"Play a card");
  $("autoBtn").hidden=!nh||G.over;
  var st="", hint="Slap";
  if(ui.dealing) st=nm(G.fp.dealer)+" deals "+G.total+" cards, one at a time. "+nm(G.fp.first)+" plays first.";
  else if(G.over) st=G.winner>=0?nm(G.winner)+(nm(G.winner)==="You"?" win":" wins")+"!":"The game is over.";
  else {
    var who=nm(need);
    if(G.phase==="play"){
      if(isHuman(need)) st=cfg.auto?(nh>1?who+": your card is coming":"Your card is coming"):(nh>1?who+": ":"")+(tvk?(nh>1?"move to Play and press OK":"Move to Play and press OK"):(nh>1?"tap Play, or your own stack":"Tap Play, or your own stack"));
      else st=who+" plays next";
      if(G.chal) st+=" · "+nm(G.chal.s)+"'s "+faceWord(G.chal.id)+": "+G.chal.left+(G.chal.left===1?" chance":" chances")+" left";
    } else if(G.phase==="collect") st=nm(G.col.s)+(G.col.why==="challenge"?" wins the challenge":" takes the pile");
    else st="Take over?";
    if(slapsOn&&nh===1) st+=" · "+(tvk?"OK slaps":"slap fast, but only for a real pattern");
    if(!nh) st="Watching "+G.n+" computers";
  }
  var allOut=nh>0&&hs.every(function(s){ return G.players[s].out; });
  if(allOut&&!G.over&&!ui.dealing) st=(nh>1?"Every player here is out":"You are out")+": the computers play on. The Menu starts a new game.";
  if(ui.dealing) hint="Skip the deal"; else if(!nh||G.over||allOut||!slapsOn) hint=(mine&&!cfg.auto)?"Play":"Open the Menu";
  $("estat").textContent=youFix(st); $("hintOk").textContent=hint;
  if(tvk&&!setupShown()){ var ae=document.activeElement; if(!ae||ae===document.body||(ae.classList&&ae.classList.contains("bg-app"))) focusTV(mainControl()); }
  updateSlapUI(); chips(); updateSeats(); barTitle();
}
function chips(){
  if(!G) return;
  var c=$("eclock"), t="", o=G.o;
  if(o.timeLimit){ var left=Math.max(0,o.timeLimit*60000-G.ms-(clock0||playMs()?Math.max(0,playMs()-clockSent):0)); t="Time left "+fmtTime(left); c.classList.toggle("is-hot",left<60000); }
  if(c.textContent!==t) c.textContent=t;
  var n=(busy||ui.dealing)?pm.liveN+pm.deadN:G.pile.length, d=(busy||ui.dealing)?pm.deadN:G.pd;
  var p=n?"Pile "+n+(d?" · "+d+" burned":""):"Pile empty";
  if($("epile").textContent!==p) $("epile").textContent=p;
  var r=slapLine(o); if($("erules").textContent!==r) $("erules").textContent=r;
}
function sync(){
  if(!G) return;
  if(!layout()) return;
  renderPile(); updateSeats(); renderStand(); renderLog(); syncControls();
}

/* ================= banners and effects (never a toast over the table) ================= */
/* kind: "" (gold), "bad" (a false slap), "calm" (a plain notice). A newer banner replaces the one on screen. */
async function banner(title,sub,ms,kind){
  var b=$("ebanner"), tok=++bannerTok;
  if(b._a){ try{ b._a.cancel(); }catch(e){} b._a=null; }
  $("ebannerT").textContent=youFix(title); $("ebannerS").textContent=sub?youFix(sub):"";
  b.className="eg-banner is-on"+(kind?" is-"+kind:"");
  if(!reduced()&&b.animate){
    try{ var a=b.animate([{opacity:0,transform:"translate(-50%,0) scale(.6)"},{opacity:1,transform:"translate(-50%,0) scale(1.06)",offset:.16},{opacity:1,transform:"translate(-50%,0) scale(1)",offset:.26},{opacity:1,transform:"translate(-50%,0) scale(1)",offset:.84},{opacity:0,transform:"translate(-50%,0) scale(.96)"}],{duration:ms,easing:"ease-out"}); b._a=a; await a.finished; }
    catch(e){ if(tok!==bannerTok) return; await sleep(ms); }
  } else await sleep(ms);
  if(tok===bannerTok){ b.classList.remove("is-on"); b._a=null; }
}
function bannerNB(title,sub,ms,kind){ banner(title,sub,ms,kind); }
function flash(){ var f=$("eflash"); if(reduced()||!f.animate) return; try{ f.animate([{opacity:0},{opacity:1,offset:.25},{opacity:0}],{duration:sp(700),easing:"ease-out"}); }catch(e){} }
function ripple(){ var r=$("erip"); if(reduced()||!r.animate) return; try{ r.animate([{opacity:.9,transform:"scale(.3)"},{opacity:0,transform:"scale(1.5)"}],{duration:380,easing:"ease-out"}); }catch(e){} }

/* ================= the turn: queue the person's card, pace the computers, real-time slaps ================= */
function queue(m){
  if(!G||G.over||ui.dealing) return;
  if(intent.some(function(x){ return x.s===m.s&&x.t===m.t; })) return;
  intent.push(m);
  if(!busy) drive(); else syncControls();
}
function playHuman(s){
  if(!G||G.over||ui.dealing||paused()||!isHuman(s)||G.phase!=="play"||E.need(G)[0]!==s) return false;
  queue({t:"play",s:s}); return true;
}
$("playBtn").addEventListener("click",function(){ if(!G||G.over||ui.dealing) return; var need=E.need(G)[0]; if(!playHuman(need)) { /* not your turn: nothing */ } });
function tapSeat(s){
  if(ui.dealing){ skipDeal(); return; }
  if(!G||G.over||!isHuman(s)) return;
  playHuman(s);
}
function later(my,fn,ms){
  clearTimeout(timer);
  timer=setTimeout(function tick(){
    if(my!==gen||!G||G.over) return;
    if(paused()){ barTitle(); timer=setTimeout(tick,250); return; }
    if(busy){ timer=setTimeout(tick,60); return; }
    if(sw.list.length&&flushSlaps()) return;   // a slap window is always judged BEFORE the next card (on the card its maker saw)
    fn();
  },Math.max(0,ms));
}
function thinkOf(s){ var k=1; try{ if(BR&&BR.think) k=BR.think(G,s); }catch(e){} return k||1; }
function cpuMove(s){ var m=null; try{ if(BR&&BR.decide) m=BR.decide(G,s); }catch(e){ m=null; } return m||E.defaultMove(G,s); }
function drive(){
  clearTimeout(timer);
  if(!G||busy||ui.dealing){ if(G) syncControls(); return; }
  if(G.over){ syncControls(); finishGame(); return; }
  var my=gen;
  if(paused()){ timer=setTimeout(function(){ if(my===gen) drive(); },300); return; }
  syncControls();
  var s=E.need(G)[0], ph=G.phase;
  intent=intent.filter(function(m){ return m.s===s&&m.t==="play"&&ph==="play"; });
  if(ph==="play"){
    if(isHuman(s)){
      if(intent.length){ var m=intent.shift(); act({t:"play",s:m.s}); return; }
      if(cfg.auto){ later(my,function(){ act({t:"play",s:s}); },dl(CARD_MS)); return; }
      return;   // the person plays (the status line says so)
    }
    later(my,function(){ act(cpuMove(s)); },dl(CARD_MS*thinkOf(s)));
  } else if(ph==="collect"){
    later(my,function(){ act({t:"collect",s:s}); },dl(COLLECT_MS));
  } else if(ph==="takeover"){
    if(isHuman(s)){ openTake(s); return; }
    later(my,function(){ act(cpuMove(s)); },dl(CARD_MS));
  }
}
/* the committed (before the card lands) slaps of the computers: Brain.pre() on the state before the card is played */
function computePre(){
  var o={}; if(!BR||!BR.pre||!G.o.slaps) return o;
  G.players.forEach(function(p,s){ if(p.human) return; var r=null; try{ r=BR.pre(G,s); }catch(e){ r=null; } if(r&&r.ms!=null) o[s]=r.ms; });
  return o;
}
async function act(m){
  if(!G||busy||G.over) return false;
  var my=gen;
  busy=true; clearTimeout(timer);
  if(m.t==="play"){ clearCpu(); ui.landAt=0; ui.pre=computePre(); }
  else if(m.t==="collect"||m.t==="takeover") clearCpu();
  var r=E.apply(G,m);
  if(!r.ok){
    busy=false;
    if(m.t!=="slaps"&&m.s!=null&&!isHuman(m.s)){ var d=E.defaultMove(G,m.s); if(d&&JSON.stringify(d)!==JSON.stringify(m)) return act(d); }
    drive(); return false;
  }
  r.ev.forEach(function(e){
    var t=null; try{ t=BR&&BR.talk?BR.talk(G,e):null; }catch(x){ t=null; }
    if(t&&t.t) say(t.s,t.t);
    if((e.k==="slap"||e.k==="false")&&e.s!=null&&!isHuman(e.s)){ try{ if(BR&&BR.riskResult) BR.riskResult(G,e.s,e.k==="slap",e.n||0); }catch(x){} }
  });
  save();
  try{ for(var i=0;i<r.ev.length;i++){ if(my!==gen) return true; await animEvent(my,r.ev[i]); } }
  catch(err){ try{ console.error(err); }catch(x){} }
  if(my!==gen) return true;
  busy=false;
  sync();
  if(sw.list.length&&!sw.t) sw.t=setTimeout(flushSlaps,0);
  drive();
  return true;
}

/* ---------- slaps: stamped, windowed, judged ---------- */
function clearCpu(){ cpuT.forEach(clearTimeout); cpuT=[]; }
function clearSlaps(){ clearTimeout(sw.t); sw.t=0; sw.list=[]; }
/* the window is over: every valid slap goes to the engine at once (it sorts them; the earliest valid slap wins) */
function flushSlaps(){
  clearTimeout(sw.t); sw.t=0;
  var list=sw.list; sw.list=[];
  if(!list.length||!G||G.over||ui.dealing||paused()) return false;
  if(busy){ sw.list=list; sw.t=setTimeout(flushSlaps,40); return false; }
  var seen={};
  list=list.filter(function(x){ if(x.ck!==G.ck||seen[x.s]||liveCount()===0||!E.canSlapNow(G,x.s)) return false; seen[x.s]=1; return true; });
  if(!list.length){ updateSlapUI(); return false; }
  act({t:"slaps",v:list.map(function(x){ return {s:x.s,ms:x.ms}; })});
  return true;
}
function addSlap(s,ms){
  if(!G||G.over||ui.dealing||paused()||!G.o.slaps||liveCount()===0||!E.canSlapNow(G,s)) return false;
  if(sw.list.some(function(x){ return x.s===s; })) return false;
  sw.list.push({s:s,ms:Math.max(0,Math.round(ms)),ck:G.ck});
  if(!sw.t) sw.t=setTimeout(flushSlaps,ARB);
  updateSlapUI();
  return true;
}
/* a person's slap: ms since the top card landed on the table (a slap before it lands counts as 0 ms) */
function humanSlap(s,msOverride){
  if(!G||!isHuman(s)) return false;
  var ms=msOverride!=null?msOverride:(ui.landAt?now()-ui.landAt:0);
  var ok=addSlap(s,ms);
  if(ok){ ripple(); Sound.sfx("click"); }
  return ok;
}
function primaryHuman(){ var hs=humanSeats(), i; for(i=0;i<hs.length;i++) if(slapReady(hs[i])) return hs[i]; return hs.length?hs[0]:-1; }
/* the computers' slaps for the card that just landed: each reaction time from Brain.react() (or the committed Brain.pre() slap), counted from the landing */
function planCpu(){
  clearCpu();
  if(!G||G.over||ui.dealing||!G.o.slaps||liveCount()===0||!BR) return;
  G.players.forEach(function(p,s){
    if(p.human||!E.canSlapNow(G,s)) return;
    var ms=null, pre=ui.pre&&ui.pre[s];
    if(pre!=null) ms=pre; else { var r=null; try{ r=BR.react(G,s); }catch(e){ r=null; } if(r&&r.ms!=null) ms=r.ms; }
    if(ms==null) return;
    var my=gen, due=ui.landAt+ms-now();
    cpuT.push(setTimeout(function(){ if(my!==gen) return; addSlap(s,ms); },Math.max(0,due)));
  });
  ui.pre=null;
}
function landed(){ ui.landAt=now(); planCpu(); updateSlapUI(); }
$("slapBtn").addEventListener("click",function(){ var hs=humanSeats(); if(hs.length===1) humanSlap(hs[0]); });
$("ehit").addEventListener("click",function(){ var hs=humanSeats(); if(hs.length===1&&G&&G.o.slaps) humanSlap(hs[0]); });

/* ================= the events, in order (what the engine did, as the table shows it) ================= */
function pushLive(el,id){
  pm.live.push({el:el,id:id}); pm.liveN++;
  if(pm.live.length>GEO.F){ var old=pm.live.shift(); pm.hid++; old.el.style.zIndex=9; setTimeout(function(){ old.el.remove(); },sp(300)); }
}
async function burnFlight(s,ids){
  var shown=Math.min(ids.length,6), ps=[], i;
  for(i=0;i<shown;i++){
    var el=newCard(null,false,stackPose(s)), j=Math.min(2,pm.dead.length);
    pm.dead.push(el);
    if(pm.dead.length>3){ var gone=pm.dead.shift(); setTimeout(function(g){ g.remove(); }.bind(null,gone),sp(360)); }
    ps.push(move(el,deadPose(j,pm.live.length),sp(320),{delay:i*Math.min(70,sp(220)/shown),lift:true}));
  }
  pm.deadN+=ids.length;
  setCount(s,Math.max(0,disp[s]-ids.length));
  Sound.sfx("discard");
  await Promise.all(ps);
  layoutPile(sp(140)); renderStand();
}
async function sweep(to,n){
  var els=pm.live.map(function(x){ return x.el; }).concat(pm.dead), ps=[], pose=stackPose(to);
  var st=Math.max(6,Math.min(30,Math.round(dl(420)/Math.max(1,els.length))));
  els.forEach(function(el,i){ el.style.zIndex=++zTop; ps.push(move(el,{x:pose.x,y:pose.y,r:0,k:pose.k},sp(380),{delay:i*st}).then(function(){ el.remove(); })); });
  pm.live=[]; pm.dead=[]; pm.hid=0; pm.liveN=0; pm.deadN=0; pinfo(); chips();
  Sound.sfx("meld");
  await Promise.all(ps);
  setCount(to,disp[to]+n,true); renderStand();
}
function nPhrase(n){ return n+(n===1?" card":" cards"); }
async function animEvent(my,e){
  var s, el, i;
  switch(e.k){
    case "play":{
      s=e.s; setCount(s,Math.max(0,disp[s]-1)); renderStand();
      Sound.sfx("card");
      el=newCard(e.id,false,stackPose(s)); pushLive(el,e.id);
      var m=pm.live.length, idx=pm.live.length-1;
      pm.live.forEach(function(x,j){ if(x.el!==el){ x.el.style.zIndex=20+j; move(x.el,fanPose(j,m),sp(200)); } });
      el.style.zIndex=20+idx;
      await Promise.all([move(el,fanPose(idx,m),sp(300),{lift:true}),flipUp(el,e.id,sp(300))]);
      pm.dead.forEach(function(d,j){ move(d,deadPose(j,m),sp(140)); });
      pinfo(); chips();
      landed();
      return;
    }
    case "answered": ui.ans=e; return;
    case "challenge":{
      var pre=ui.ans?nm(ui.ans.s)+" answers "+nm(ui.ans.by)+". ":""; ui.ans=null;
      chalChip(); updateSeats();
      Sound.sfx("turn");
      bannerNB(faceWord(e.id)+"!",pre+nm(e.s)+" challenges "+nm(e.to)+": "+plural(e.n,"chance"),sp(1500));
      return;
    }
    case "chance": chalChip(); bannerNB(e.left+(e.left===1?" chance left":" chances left"),nm(e.s)+" plays a number card",sp(900),"calm"); return;
    case "failed":
      chalChip();
      bannerNB("Challenge won",nm(e.s)+(e.ranOut?" wins the pile: "+nm(e.by)+" ran out of cards":" wins the pile: nobody answered"),sp(1300));
      return;
    case "stop": bannerNB("Stopped!",nm(e.s)+"'s 10 stops "+nm(e.by)+"'s Jack",sp(1200),"calm"); return;
    case "reverse": bannerNB("Order reversed","A joker turns the order of play around",sp(1200),"calm"); return;
    case "empty": updateSeats(); return;
    case "void": bannerNB("Challenge void",nm(e.s)+" is out, so the challenge ends",sp(1200),"calm"); return;
    case "ask": bannerNB("Take over?",nm(e.s)+" may finish "+nm(e.by)+"'s challenge ("+plural(e.left,"chance")+" left)",sp(1200),"calm"); return;
    case "takeover": bannerNB(e.yes?"Taking over":"Passed",e.yes?nm(e.s)+" takes over the challenge":nm(e.s)+" lets "+nm(G.chal?G.chal.s:e.s)+" have the pile",sp(1100),"calm"); return;
    case "lastChance": Sound.sfx("bell"); bannerNB("Last chance!",nm(e.s)+" turns "+e.n+" more cards: slap to get back in",sp(1500)); return;
    case "nocards": bannerNB("No cards left",nm(e.s)+" takes the pile",sp(1100),"calm"); return;
    case "slap":{
      hitCards(e.pat&&e.pat.idx,true);
      Sound.sfx(e.pat&&e.pat.k==="triple"?"conquer":"bump"); flash();
      await banner(E.patText(e.pat)+"!",nm(e.s)+" slaps in "+e.ms+" ms and takes "+nPhrase(e.n)+(e.back?" · back in the game!":""),sp(1050));
      return;
    }
    case "late": bannerNB("Too late",nm(e.s)+"'s hand landed on the winner's (no penalty)",sp(1000),"calm"); return;
    case "false":{
      if(e.ignored){ bannerNB("Slap ignored",nm(e.s)+" has no cards, so nothing happens",sp(1100),"calm"); return; }
      if(e.strike){ Sound.sfx("pay"); bannerNB("Strike "+e.strike,nm(e.s)+" slapped with no cards",sp(1200),"bad"); return; }
      if(e.to!=null){ Sound.sfx("pay"); seatEls[e.s].classList.add("is-bad"); bannerNB("False slap!",nm(e.s)+" slaps wrongly: "+nm(e.to)+" picks up the pile",sp(1300),"bad"); setTimeout(function(){ if(seatEls[e.s]) seatEls[e.s].classList.remove("is-bad"); },sp(1300)); return; }
      if(e.ids&&e.ids.length){
        Sound.sfx("pay"); seatEls[e.s].classList.add("is-bad");
        bannerNB("False slap!",nm(e.s)+" burns "+nPhrase(e.ids.length)+" under the pile",sp(1300),"bad");
        await burnFlight(e.s,e.ids);
        seatEls[e.s].classList.remove("is-bad");
      }
      return;
    }
    case "take":{
      hitCards(null,false);
      if(e.why==="challenge") bannerNB(nm(e.s)+" collects",nm(e.s)+" wins the challenge and takes "+nPhrase(e.n),sp(1300));
      else if(e.why==="penalty"){ /* the false-slap banner just before this already says who picks the pile up */ }
      else if(e.why!=="slap") bannerNB(nm(e.s)+" takes the pile",nPhrase(e.n),sp(1100),"calm");
      seatEls.forEach(function(se,q){ se.classList.toggle("is-win",q===e.s); });
      await sweep(e.s,e.n);
      seatEls.forEach(function(se){ se.classList.remove("is-win"); });
      chalChip();
      return;
    }
    case "out":{
      Sound.sfx("lose"); seatEls[e.s].classList.add("is-out");
      var why=({false:"slapped with no cards",strikes:"has 3 strikes",five:"slapped wrongly on too many cards in a row",three:"made a third wrong slap"})[e.why]||"is out";
      bannerNB(nm(e.s)+" is out",nm(e.s)+" "+why,sp(1400),"bad");
      if(e.ids&&e.ids.length) await burnFlight(e.s,e.ids);
      setCount(e.s,0); renderStand();
      return;
    }
    case "over": return;
    default: return;
  }
}

/* ================= the deal: who deals (the first-player show), then the cards one at a time ================= */
function skipDeal(){ if(ui.dealing) ui.dealSkip=true; }
function fpOpen(){ var B=BG(); return !!(B&&B.firstPlayer&&B.firstPlayer.isOpen&&B.firstPlayer.isOpen()); }
document.addEventListener("bgui:firstplayer",function(e){ if(e.detail&&e.detail.open===false) ui.fpClosedAt=Date.now(); });
document.addEventListener("click",function(e){   // the OK / tap that closes the show must not also press the control that gets the focus under it
  if(!ui.fpClosedAt||Date.now()-ui.fpClosedAt>450) return;
  var t=e.target&&e.target.closest?e.target.closest("#menuBtn, #homeBtn, #slapBtn, #playBtn, .eg-pad"):null;
  if(t){ e.preventDefault(); e.stopPropagation(); }
},true);
function firstShow(my,f){
  var B=BG();
  return B.firstPlayer({mode:"card",eyebrow:f.rule==="straws"?"Who starts?":"Who deals?",title:f.title,
    players:G.players.map(function(p,s){ return {name:p.name,seat:seatNo(s),token:initials(p.name)}; }),
    rounds:f.rounds,winner:f.winner,
    face:function(v){ return C.faceHTML(v); },back:C.backHTML(),
    label:function(v){ return E.cardName(v); },
    result:function(){ return f.result; }
  });
}
async function intro(my){
  await sleep(30);
  if(my!==gen||!G) return;
  ui.dealing=true; ui.dealSkip=false;
  layout(); renderPile(); disp=G.players.map(function(){ return 0; }); updateSeats(); renderStand(); syncControls();
  var B=BG(), f=E.firstPlayer(G);
  if(f.mode==="card"&&B&&B.firstPlayer&&luxe()){ try{ await firstShow(my,f); }catch(e){} if(my!==gen||!G) return; }
  await dealAnim(my);
}
async function dealAnim(my){
  var seq=E.dealSeq(G), flights=[], len=seq.length, deck=newCard(null,false,midPose()), left=len, i;
  if(!reduced()){
    for(i=0;i<len;i++){
      if(my!==gen) return;
      if(ui.dealSkip) break;
      var s=seq[i], el=newCard(null,false,midPose());
      (function(el,s){ flights.push(move(el,stackPose(s),sp(300)).then(function(){ el.remove(); if(!ui.dealSkip&&my===gen) setCount(s,disp[s]+1); })); })(el,s);
      left--; if(left===0) deck.remove();
      if(i%(len>60?8:4)===0) Sound.sfx("deal");
      await sleep(dl(len>60?Math.max(8,Math.round(2400/len)):len>40?40:60));   // more decks: the whole deal still takes about 2.5 s
    }
    await Promise.all(flights);
  } else await sleep(dl(700));
  if(my!==gen) return;
  if(deck.parentNode) deck.remove();
  $("ecards").querySelectorAll(".ecard").forEach(function(x){ x.remove(); });
  ui.dealing=false; ui.dealSkip=false;
  sync(); clockOn(); save(); ui.landAt=0;
  focusTV(mainControl());
  drive();
}

/* ================= sheets: the takeover choice ================= */
function sheetOpen(el,o){ var B=BG(); el.classList.add("show"); if(luxe()&&!B.sheet.isOpen(el)) B.sheet.open(el,o); }
function sheetClose(el){ var B=BG(); el.classList.remove("show"); if(B&&B.sheet&&B.sheet.isOpen(el)) B.sheet.close(el); }
function closeSheets(){ sheetClose($("takeBox")); }
function optHTML(id,label,desc,best){ return '<button type="button" class="bg-sheet__option'+(best?" is-best":"")+'" data-o="'+esc(id)+'"><span class="bg-sheet__text"><span class="bg-sheet__label">'+label+'</span>'+(desc?'<span class="bg-sheet__desc">'+desc+"</span>":"")+'</span>'+icon("chevron")+"</button>"; }
function openTake(s){
  if(!G||G.phase!=="takeover") return;
  var key=gen+":"+G.plays+":"+s;
  if(ui.takeKey===key&&$("takeBox").classList.contains("show")) return;
  ui.takeKey=key;
  var by=G.chal?G.chal.s:-1, left=G.chal?G.chal.left:0, multi=nHumans()>1;
  $("takeSheet").innerHTML='<div class="bg-sheet__grip" aria-hidden="true"></div><div class="eg-shead"><span class="bg-eyebrow bg-eyebrow--accent">Next player takes over · house rule</span><h2 class="bg-sheet__title" id="takeTitle">'+(multi?esc(nm(s))+": take":"Take")+
    ' over the challenge?</h2><p class="bg-sheet__sub">'+esc(by>=0?nm(by):"The challenger")+"'s "+esc(G.chal?faceWord(G.chal.id):"")+": the player to answer ran out of cards with "+plural(left,"chance")+" left. Finish the chances yourself, or let "+esc(by>=0?nm(by):"them")+' have the pile.</p></div><div class="bg-sheet__options">'+
    optHTML("yes","Take over","Turn up to "+plural(left,"card")+": a face card makes your own challenge",false)+optHTML("no","Let "+esc(by>=0?nm(by):"them")+" have the pile","The challenger collects "+nPhrase(G.pile.length),true)+"</div>";
  sheetOpen($("takeBox"),{dismissible:false,focus:".bg-sheet__option"});
  $("takeBox").querySelectorAll(".bg-sheet__option").forEach(function(b){ b.addEventListener("click",function(){
    var yes=b.getAttribute("data-o")==="yes"; sheetClose($("takeBox")); ui.takeKey=""; act({t:"takeover",s:s,yes:yes});
  }); });
}

/* ================= the end: Victory with real numbers and the sorted standings ================= */
/* ================= the record book (records.js): ONE row when a game ends; never on Quit / New game / Menu ================= */
/* gid = ui.rid: a new id when a game starts or a saved game is loaded (a finished game is never loaded, and the finish guard runs once per game), so one game never records twice */
function recId(){ return GAME+"-"+Date.now()+"-"+Math.random().toString(36).slice(2,6); }
function recordGame(){
  try{
    if(!window.Records||!G||!G.over||!ui.rid) return;
    var rows=E.standings(G), hum=0;
    G.players.forEach(function(p){ if(p.human) hum++; });
    var win=function(r){ return r.win; };
    Records.add({game:GAME, ver:G.o.version, vname:versionOf(G.o.version).name+(cfg.over&&Object.keys(cfg.over).length?" \u00b7 custom rules":""), mode:hum>1?"hot":"solo", gid:ui.rid, mins:Math.round(playMs()/60000),
      players:rows.map(function(r,i){ var p=G.players[r.s], k=p.human?null:(p.skill||G.skill||"normal");
        return {name:r.name, cpu:!p.human, skill:k==="medium"?"normal":k, place:win(r)?1:i+1, text:r.out?"Out":r.cards+(r.cards===1?" card":" cards")}; })});
  }catch(e){}
}
function finishGame(){
  if(ui.finished===gen) return; ui.finished=gen; recordGame();
  try{ if(BR&&BR.finish) BR.finish(G); }catch(e){}
  Saves.del(GAME,"auto"); clockOff(); clearCpu(); clearSlaps();
  var hw=G.winner>=0&&isHuman(G.winner);
  Sound.sfx(hw||!nHumans()?"win":"lose");
  syncControls(); renderStand();
  var my=gen;
  setTimeout(function(){ if(my!==gen) return; if(setupShown()){ menuResult(); return; } openWin(); },dl(900));
}
function whyText(){
  var w=G.winner, c=w>=0?G.h[w].length:0, who=nm(w), you=who==="You", v=you?"":"s", mid=you?"you":who;
  if(G.why==="all") return who+" win"+v+" every card ("+G.total+").";
  if(G.why==="triple") return who+" slapped a triple and win"+v+" the game.";
  if(G.why==="time") return "At the bell, "+mid+" "+(you?"have":"has")+" the most cards ("+c+").";
  if(G.why==="cap") return "The table calls it: "+mid+" "+(you?"have":"has")+" the most cards ("+c+").";
  return who+" win"+v+".";
}
function openWin(){
  var B=BG(); if(!B||!B.win||!G||!G.over||!luxe()) return;
  ui.winShown=gen; ui.result=false; clockOff();
  var w=G.winner, ms=playMs(), min=Math.round(ms/60000), single=nHumans()===1, fast=null;
  G.players.forEach(function(p,s){ if(p.st.fastest&&(!fast||p.st.fastest<fast.ms)) fast={s:s,ms:p.st.fastest}; });
  $("winEyebrow").textContent="Game over · "+(min<1?"under a minute":min===1?"1 minute":min+" minutes");
  $("winTitle").textContent=w<0?"Game over":(isHuman(w)&&single)?"Victory":nm(w)+(nm(w)==="You"?" win":" wins");
  $("winSub").textContent=youFix(whyText()+(fast?" Fastest slap: "+nm(fast.s)+", "+fast.ms+" ms.":""));
  var rows=E.standings(G);
  $("winList").innerHTML=rows.map(function(r){ return '<li class="'+(r.place===1&&w>=0?"is-lead":"")+'"><span class="eg-fr">'+r.place+'</span><span class="bg-token" data-seat="'+seatNo(r.s)+'" aria-hidden="true">'+esc(initials(r.name))+'</span><span class="eg-fn">'+esc(r.name)+(r.out?" · out":"")+'</span><span class="eg-fc">'+r.cards+(r.cards===1?" card":" cards")+"</span></li>"; }).join("");
  $("winStats").innerHTML='<li class="bg-stat"><b>'+G.stats.plays+'</b><span>'+(G.stats.plays===1?"card played":"cards played")+'</span></li><li class="bg-stat"><b>'+G.stats.slaps+"</b><span>"+(G.stats.slaps===1?"slap won":"slaps won")+"</span></li>"+
    '<li class="bg-stat"><b>'+G.stats.biggest+'</b><span>biggest pile</span></li><li class="bg-stat"><b>'+fmtTime(ms)+"</b><span>time</span></li>";
  $("winList").classList.toggle("is-grid",rows.length>2); $("winList").classList.toggle("is-many",rows.length>6); $("winBox").classList.toggle("eg-many",rows.length>6);
  closeSheets();
  B.win.open($("winBox"),{focus:"#winAgain"});
  if(B.celebrate&&(w<0||isHuman(w)||!nHumans())) B.celebrate();
  barTitle();
}
function closeWin(){ var B=BG(); if(B&&B.win&&B.win.isOpen()) B.win.close($("winBox")); }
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
  if($("takeBox").classList.contains("show")) return true;
  if(window.Sound&&Sound.panelOpen&&Sound.panelOpen()) return true;
  return false;
}
function isOk(e){ var k=e.key; return k==="Enter"||k==="Select"||e.keyCode===13||e.keyCode===23||e.keyCode===66; }
function ctlUnder(){ var a=document.activeElement; return (a&&a!==document.body&&a.closest)?a.closest("button,a,input,select,textarea,summary,[role=button],[role=switch],[role=radio]"):null; }
// the deal show takes OK / Enter / Space / Back (one press skips it); a tap on the table does the same
window.addEventListener("keydown",function(e){
  if(!ui.dealing||setupShown()||fpOpen()) return;
  var k=e.key;
  if(k==="Enter"||k===" "||k==="Escape"||k==="GoBack"||k==="BrowserBack"||e.keyCode===13||e.keyCode===32||e.keyCode===27||e.keyCode===4||e.keyCode===23){ e.preventDefault(); e.stopPropagation(); skipDeal(); }
},true);
/* the slap keys: Space (and L, A, P, Z, M, Q, O for the other people sharing a keyboard); Enter plays a card. TV: OK slaps (the Slap button, a pad
   or the table itself); a focused Play / Auto / Menu control keeps OK for itself; the Play / Pause key plays a card. */
window.addEventListener("keydown",function(e){
  if(!G||setupShown()||ui.dealing||modalOpen()||e.ctrlKey||e.metaKey||e.altKey) return;
  var hs=humanSeats(); if(!hs.length) return;
  if(e.key==="MediaPlayPause"||e.keyCode===179||e.keyCode===85){ e.preventDefault(); e.stopPropagation(); playHuman(E.need(G)[0]); return; }
  if(onTV()){
    if(!isOk(e)||e.repeat) return;
    var t=ctlUnder();
    if(!t){ e.preventDefault(); e.stopPropagation(); var p=primaryHuman(); if(p>=0) humanSlap(p); }   // nothing focused: OK slaps
    return;
  }
  var ix=SLAPCODES.indexOf(e.code);
  if(ix>=0&&ix<hs.length&&!(ix>0&&hs.length===1)){ if(!e.repeat){ e.preventDefault(); humanSlap(hs[ix]); } else e.preventDefault(); return; }
  if(e.key==="Enter"&&!e.repeat&&!ctlUnder()){ e.preventDefault(); playHuman(E.need(G)[0]); }
},true);
window.addEventListener("keyup",function(e){ if(e.code==="Space"&&G&&!setupShown()&&!modalOpen()&&!onTV()&&humanSeats().length&&!ctlUnder()) e.preventDefault(); },true);
$("etable").addEventListener("click",function(){ if(ui.dealing) skipDeal(); });
document.addEventListener("keydown",function(e){
  var B=BG(); if(!B||!B.win||!B.win.isOpen()) return;
  if(e.key==="Escape"||e.key==="GoBack"||e.key==="BrowserBack"||e.keyCode===27||e.keyCode===4){ e.preventDefault(); closeWin(); }
});
function backStep(){
  if(ui.dealing&&!setupShown()&&!fpOpen()){ skipDeal(); return "deal"; }
  if(!setupShown()){ $("menuBtn").click(); return "menu"; }
  if(G&&$("resumeBtn").style.display!=="none"){ $("resumeBtn").click(); return "resume"; }
  return false;
}
var tk=0;
function tick(){
  if(!G||G.over||setupShown()||ui.dealing) return;
  chips();
  tk++;
  if(G.o.timeLimit&&!busy){   // the House Time limit's clock: the engine adds the play time and ends the game at the bell
    var ms=Math.floor(playMs()-clockSent);
    if(ms>=1000){ clockSent+=ms; var r=E.apply(G,{t:"clock",ms:Math.min(ms,600000)}); if(r.ok&&G.over){ save(); sync(); drive(); return; } }
  }
  if(tk%5===0) save();
}
setInterval(tick,1000);
document.addEventListener("visibilitychange",function(){ if(document.hidden) clockOff(); else clockOn(); });
var rsz=0;
window.addEventListener("resize",function(){ clearTimeout(rsz); rsz=setTimeout(function(){ if(!G||setupShown()) return; if(busy||ui.dealing) ui.needSync=true; else sync(); },120); });

document.addEventListener("DOMContentLoaded",function(){
  register();
  mountNames(); drawSeats();
  var B=BG();
  if(B&&B.stage) B.stage(GAME,{frames:"#etable"}); else Skins.apply(GAME);
  if(B&&B.back) B.back.on(backStep);
  else window.__tvBack=function(){
    if(window.Sound&&Sound.panelOpen&&Sound.panelOpen()){ Sound.closePanel(); return "panel"; }
    var r=backStep(); if(r) return r;
    location.href=$("homeBtn").getAttribute("href"); return "hub";
  };
  if(!B||!B.effects) return;
  document.documentElement.classList.add("eg-luxe");
  if(B.icon) document.querySelectorAll("[data-icon]").forEach(function(el){ if(!el.querySelector("svg")) el.insertAdjacentHTML("afterbegin",B.icon(el.getAttribute("data-icon"))); });
  var hub=hubHref(); ["homeBtn","backHub","winHome"].forEach(function(id){ var a=$(id); if(a) a.setAttribute("href",hub); });
  saveBar.refresh(); deviceCopy();
  if(ui.cont&&!G) focusTV($("resumeBtn"));   // TV: a saved game waits on Continue
  document.addEventListener("bgui:tv",function(){ deviceCopy(); syncStart(); if(G&&!setupShown()&&!busy&&!ui.dealing){ buildPads(); sync(); } });
});

C.injectCSS();
Sound.mountButton(); Sound.music(GAME);
deviceCopy(); drawSetup(); saveBar.refresh(); showSetup(true); contOffer();
if("serviceWorker" in navigator){ navigator.serviceWorker.register("sw.js").catch(function(){}); }
window.__egyptian={get G(){ return G; },cfg:cfg,act:act,drive:drive,startGame:startGame,skipDeal:skipDeal,queue:queue,play:playHuman,slap:humanSlap,
  sync:function(){ if(!busy&&!ui.dealing) sync(); },
  addMs:function(ms){ stats.ms+=+ms||0; },   // tests: move the play clock on (the House Time limit)
  state:function(){ return {busy:busy,dealing:ui.dealing,intent:intent.length,gen:gen,ms:playMs(),winShown:ui.winShown,finished:ui.finished,win:sw.list.length,cpu:cpuT.length,landAt:ui.landAt,geo:GEO}; }};
})();
