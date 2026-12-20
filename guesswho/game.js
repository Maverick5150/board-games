/* GUESS WHO - the page controller: setup, picking a secret person, asking / guessing / flipping, the computer's turns, the pass-the-device screens, the series gate, saves, TV and Victory.
   The rules live in engine.js (pure: no DOM, no clock), the computers in brain.js, the faces in faces.js, the words and the input machine in board.js; this file drives and shows them.
   - HIDDEN INFORMATION. Everything on screen is drawn from board.js viewOf(E.snapshot(G, seat)) (the seat's own secret person and flips, the public log) and from D, the PUBLIC display
     state that is replayed from the engine's events one step at a time (so a question and its answer appear in order, with a pause). G.sec / G.fl / G.sd / G.rs are never read here.
     A pass-the-device screen has NO face and NO secret in its DOM (clearPlay empties them); the other seat's secret is never put in the DOM before the game is over.
   - One person against a computer: the computer picks at once, silently; the person's screen stays up all game (no pass screen). Two people: a pass screen comes before each pick and
     each turn. Two computers: a watch-only demo (Skip / Fast).
   - act(m) applies a move to the engine, saves, plays the engine's events one by one onto D, checks D equals the engine's public state, repaints and drives on. In a Championship the
     engine deals the NEXT game inside the same apply that ends one: the page holds the finished game's result (both secrets) until Next game is pressed. */
(function(){
"use strict";
var GW=window.GuessWho, E=GW.Engine, BR=GW.Brain, PB=GW.Board, FC=GW.Faces;
var $=function(id){ return document.getElementById(id); };
var GAME="guesswho", SEATCOL=["#19b5b0","#f08a24"];
function turbo(){ var t=+window.__gwTurbo; return t>0?t:1; }                      // tests only: scales every animation and pause
function speedFactor(){ var f=({slow:1.75,fast:0.5})[window.bgGameSpeed]||1; if(ui.skip) f*=0.02; else if(ui.fast) f*=0.35; return f*turbo(); }
function dl(ms){ return Math.round(ms*speedFactor()); }                          // a pause
function sleep(ms){ return new Promise(function(r){ setTimeout(r,Math.max(0,ms)); }); }
function normSpeed(v){ return v==="slow"||v==="fast"?v:"medium"; }
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function BG(){ return window.BGUI||null; }
function luxe(){ var B=BG(); return !!(B&&B.sheet&&B.effects&&document.documentElement.classList.contains("gw-luxe")); }
function onTV(){ return document.documentElement.hasAttribute("data-tv"); }
/* words for the TV: the same sentences say "press OK" instead of "tap" */
var TVW=[["Tap when ready","Press OK when ready"],["Tap a face to guess","Move to a face, press OK"],["Tap a face first","Move to a face first"],["Tap one below","Choose one below"],["Tap the first question","Choose the first question"],
  ["Tap faces to flip them down first","Press OK on faces to flip them down first"],["Tap a face to see what it looks like.","Press OK on a face to see what it looks like."],["Tap the face you want to be your secret person.","Press OK on the face you want as your secret person."],
  ["Tap the face you think is","Press OK on the face you think is"],["Tap a face","Press OK on a face"]];
function W(s){ if(!s||!onTV()) return s; for(var i=0;i<TVW.length;i++) s=s.split(TVW[i][0]).join(TVW[i][1]); return s; }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function plural(n,w){ return n+" "+w+(n===1?"":"s"); }
function now(){ return (window.performance&&performance.now)?performance.now():Date.now(); }
function initials(name){ var t=String(name||"").trim(); return t?t.charAt(0).toUpperCase():"?"; }
function face(id,o){ return FC?FC.svg(id,Object.assign({title:false},o||{})):""; }
var nameOf=PB.nameOf, cap=PB.cap, ord=PB.ord;

/* ================= registration: the seal glyph and the music ================= */
var GLYPHS={
  facelens:'<ellipse cx="10" cy="10.5" rx="6.2" ry="7.6"/><circle cx="7.8" cy="9" r=".8"/><circle cx="12.2" cy="9" r=".8"/><path d="M7.7 13.2c1.3 1.2 3.3 1.2 4.6 0"/><circle cx="16" cy="16" r="3.6"/><path d="M18.7 18.7l2.6 2.6"/>'
};
var registered=false;
function register(){
  var B=BG(); if(!B||registered) return; registered=true;
  if(B.icon&&B.icon.add){ Object.keys(GLYPHS).forEach(function(k){ B.icon.add(k,GLYPHS[k]); }); if(B.icon.seal&&B.icon.seal.set) B.icon.seal.set(GAME,"facelens"); }
  if(B.stage&&B.stage.register) B.stage.register(GAME,{motifs:["facelens","cards","star"]});
}
/* the music: a light, curious style with its own 10 original song titles (Sound.addStyle, sound.js) */
if(window.Sound&&Sound.addStyle&&!(Sound.hasStyle&&Sound.hasStyle(GAME))){
  Sound.addStyle(GAME,{ scales:["major","mixo","dorian","major"], bpm:[80,104], swing:0.14, sev:false, leadVol:0.085, waves:["triangle","sine","triangle"], bassKind:"pulse",
    progs:[[0,3,4,0],[0,5,3,4],[0,4,5,3],[0,2,3,4],[0,3,5,4],[0,5,2,4],[0,4,3,0],[0,6,4,3]],
    bridge:[[3,4,0,0],[5,3,4,4],[2,5,3,4],[3,2,4,0]],
    rhythms:[[1,0,1,0,1,1,0,1],[1,1,0,1,0,1,0,0],[1,0,0,1,1,0,1,0],[1,0,1,1,0,0,1,0]],
    chordSteps:[0,2,4],
    drums:[{kick:[1,0,0,0,0,0,1,0],snare:[0,0,0,0,1,0,0,0],sv:0.045,hat:[1,0,1,0,1,0,1,0],hv:0.02},{kick:[1,0,0,1,0,0,0,0],snare:[0,0,1,0,0,0,1,0],sv:0.045,hat:[0,1,0,1,0,1,0,1],hv:0.022}],
    titles:["Glasses, Yes or No","Fold Down the Faces","A Hat and a Moustache","Quiet Table, Quick Guess","One Face Left","Freckles at Noon","Curls and Questions","The Last Candidate","Turn the Card Over","Is It Rosa?"] },
    {wave:"sine",reg:0});
}

/* ================= state ================= */
var ROLES=["person","cpu"], SKILLS=["easy","medium","hard"], SKILLNAME={easy:"Easy",medium:"Medium",hard:"Hard"};
var cfg={version:"classic",over:{},roles:["person","cpu"],skills:["medium","medium"],speed:"medium",young:0};
var G=null, D=null, SC=null, S=null, gen=0, timer=null, busy=false, cpuTok=0, cpuKey="", viewC={k:"",gen:-1,v:null};
var ui={hover:null,mode:"none",seat:-1,passSeat:-1,passWhy:"",hold:false,live:false,say:null,rulesOpen:false,cont:false,result:false,winShown:-1,finished:-1,intro:false,introDone:-1,
  skip:false,fast:false,thinking:-1,fpClosedAt:0,turnKey:"",look:null,btw:null,nextRes:null,lastGuess:-1,needFit:false};
var stats={ms:0}, clock0=0, mism={n:0,log:[]}, PAD={think:{n:0,max:0,ms:[]},frames:0,stall:0}, faceSig={};

function cleanOver(){ var o={}, k; for(k in cfg.over) o[k]=cfg.over[k]; if(o.first==="youngest") o.youngest=youngestSeat(); return E.versionOpts(cfg.version,o); }
function curOpts(){ return E.normalize(cleanOver(),2); }
function versionOf(id){ return E.VERSIONS.filter(function(v){ return v.id===id; })[0]||E.VERSIONS[0]; }
function isHuman(s){ return !!(G&&G.players[s]&&G.players[s].human); }
function humanSeats(){ return G?G.players.map(function(p,s){ return p.human?s:-1; }).filter(function(s){ return s>=0; }):[]; }
function nHumans(){ return humanSeats().length; }
function liveGame(){ return !!(G&&!G.over); }
function setupShown(){ return $("setup").style.display!=="none"; }
function nm(s){ return G.players[s].name; }
function alive(my){ return my===gen&&!!G; }
function youish(s){ return nm(s)==="You"; }
function V(s,you,other){ return youish(s)?you:other; }   // the verb ending for a seat: "You win" / "Sam wins"
function poss(s){ return youish(s)?"Your":nm(s)+"’s"; }
function viewer(){ if(!G) return -1; var hs=humanSeats(); return hs.length===1?hs[0]:hs.length===2?ui.seat:-1; }
function youngestSeat(){ var hs=humanSeatsCfg(); return hs.length===1?hs[0]:hs.length===2?(cfg.young===1?1:0):0; }

/* the play clock (Victory's time): it runs while a game is on screen */
function clockOn(){ clock0=(liveGame()&&!document.hidden&&!setupShown())?Date.now():0; }
function clockOff(){ if(clock0){ stats.ms+=Math.max(0,Date.now()-clock0); clock0=0; } }
function playMs(){ return stats.ms+(clock0?Math.max(0,Date.now()-clock0):0); }

function toast(m,o){
  var t=$("toast"); t.textContent=m; var B=BG();
  if(luxe()&&B.toast){ B.toast(m,Object.assign({icon:"info",ms:2600},o||{})); return; }
  t.classList.add("show"); clearTimeout(toast._t); toast._t=setTimeout(function(){ t.classList.remove("show"); },2200);
}
function focusIn(el){ var B=BG(); if(!el) return; if(B&&B.focus&&B.focus.enabled) B.focus.set(el); else { try{ el.focus({preventScroll:true}); }catch(e){ el.focus(); } } }
function focusTV(el){ var B=BG(); if(el&&B&&B.focus&&B.focus.enabled&&onTV()) setTimeout(function(){ if(el.isConnected&&!el.hidden&&el.getClientRects().length&&!el.disabled&&el.getAttribute("aria-disabled")!=="true") B.focus.set(el); },0); }
function armBack(){ var B=BG(); if(B&&B.back&&B.back.arm) B.back.arm(); }
function hubHref(){ var B=BG(); return B&&B.back&&B.back.hub?B.back.hub():"../index.html"; }
function sfx(n){ try{ if(window.Sound&&Sound.sfx) Sound.sfx(n); }catch(e){} }
function reduced(){ var B=BG(); return document.documentElement.getAttribute("data-motion")==="reduce"||document.documentElement.getAttribute("data-effects")==="reduced"||!!(B&&B.reducedMotion&&B.reducedMotion()); }

/* ================= names and seats (setup) ================= */
var nameUI=null;
function fixRoles(){ var i; for(i=0;i<2;i++){ if(ROLES.indexOf(cfg.roles[i])<0) cfg.roles[i]=i?"cpu":"person"; if(cfg.skills[i]==="expert") cfg.skills[i]="hard"; if(SKILLS.indexOf(cfg.skills[i])<0) cfg.skills[i]="medium"; } cfg.young=cfg.young===1?1:0; }
function humanSeatsCfg(){ var a=[], i; for(i=0;i<2;i++) if(cfg.roles[i]==="person") a.push(i); return a; }
function humanNames(n){ var B=BG(); if(!n) return []; return nameUI&&B&&B.names?B.names.list(n,nameUI.values()):null; }
function mountNames(){ var B=BG(); if(!B||!B.names||nameUI) return; nameUI=B.names.mount("#nameCard",{count:Math.max(1,humanSeatsCfg().length),seat:function(i){ var h=humanSeatsCfg(); return (h[i]!=null?h[i]:i)+1; },onChange:function(){ drawSeats(); }}); }
function cpuNames(n,human){ var a=[]; try{ if(window.Names&&n>0) a=window.Names.pick(n,(human||[]).concat(["You"]))||[]; }catch(e){} while(a.length<n) a.push("Computer "+(a.length+1)); return a; }
function seatLabels(){
  var hs=humanSeatsCfg(), hn=humanNames(hs.length)||hs.map(function(x,k){ return hs.length===1?"You":"Player "+(k+1); }), out=[], i;
  for(i=0;i<2;i++){ var k=hs.indexOf(i); out.push(k>=0?hn[k]:"Computer"); }
  return out;
}

/* ================= setup page (also the in-game Menu) ================= */
function keepFocus(box,attr,fn){
  var a=document.activeElement, k=(a&&a!==document.body&&box.contains(a))?a.getAttribute(attr):null;
  fn();
  if(k===null) return;
  focusIn(box.querySelector("["+attr+'="'+k+'"]:not([disabled])')||box.querySelector("button.on:not([disabled])")||box.querySelector("button:not([disabled]), select, input"));
}
var VDESC={classic:"One game. Take turns: ask a yes or no question about the other player's secret face (the answer is always true) and flip down the faces it rules out, or guess who it is. A right guess wins, a wrong guess loses.",
  championship:"The same game again and again: every game you win is a point, and the first to win {n} is the champion. The player who did not start the last game starts the next."};
function drawVersions(){
  var vs=$("versions");
  if(!vs.querySelector(".bg-version")){
    vs.innerHTML=E.VERSIONS.map(function(v){ return '<button type="button" class="bg-version" role="radio" data-value="'+v.id+'" data-v="'+v.id+'" aria-checked="false"><span class="bg-version__title">'+esc(v.name)+'</span><span class="bg-version__meta">'+esc(v.id==="classic"?"one game":"first to win five")+'</span></button>'; }).join("");
    vs.querySelectorAll(".bg-version").forEach(function(d){ d.addEventListener("click",function(){ if(cfg.version!==d.dataset.v){ cfg.version=d.dataset.v; cfg.over={}; } drawSetup(); }); });
  }
  vs.querySelectorAll(".bg-version[data-v]").forEach(function(d){ var on=cfg.version===d.dataset.v; d.classList.toggle("on",on); d.setAttribute("aria-checked",String(on)); });
  var v=versionOf(cfg.version), o=curOpts();
  $("versionDesc").innerHTML="<b>"+esc(v.name)+".</b> "+esc(v.id==="championship"?VDESC.championship.replace("{n}",plural(o.target,"game")):VDESC[v.id]||"");
}
function drawSeats(){
  fixRoles();
  var hs=humanSeatsCfg(), nh=hs.length, tv=onTV();
  if(nameUI) nameUI.count(Math.max(1,nh));
  $("namesSec").hidden=nh===0;
  var labels=seatLabels(), list=$("seatList");
  keepFocus(list,"data-fk",function(){
    list.innerHTML=labels.map(function(lab,i){
      var r=cfg.roles[i], cpu=r==="cpu";
      return '<li class="gw-srow" data-i="'+i+'"><span class="bg-token" data-seat="'+(i+1)+'" aria-hidden="true">'+esc(initials(lab))+'</span><span class="gw-slab">Seat '+(i+1)+"<small>"+esc(cpu?"Computer · "+SKILLNAME[cfg.skills[i]]:lab)+"</small></span>"+
        '<div class="bg-seg bg-seg--text" role="group" aria-label="Seat '+(i+1)+' is">'+ROLES.map(function(x){ var on=r===x; return '<button type="button" data-r="'+x+'" data-fk="r'+i+x+'" class="'+(on?"on":"")+'" aria-pressed="'+on+'">'+(x==="person"?"Person":"Computer")+"</button>"; }).join("")+"</div>"+
        '<label class="gw-skill"'+(cpu?"":" hidden")+"><span>Skill</span><select class=\"bg-select\" data-fk=\"s"+i+'" data-s="'+i+'" aria-label="Seat '+(i+1)+' computer skill">'+SKILLS.map(function(k){ return '<option value="'+k+'"'+(cfg.skills[i]===k?" selected":"")+">"+SKILLNAME[k]+"</option>"; }).join("")+"</select></label></li>";
    }).join("");
    list.querySelectorAll(".gw-srow").forEach(function(li){
      var i=+li.dataset.i;
      li.querySelectorAll("button[data-r]").forEach(function(b){ b.addEventListener("click",function(){ cfg.roles[i]=b.dataset.r; drawSetup(); }); });
      var sel=li.querySelector("select"); if(sel) sel.addEventListener("change",function(){ cfg.skills[i]=sel.value; drawSetup(); });
    });
  });
  $("seatTokens").innerHTML=labels.map(function(x,i){ return '<span class="bg-token" data-seat="'+(i+1)+'" aria-hidden="true">'+esc(initials(x))+"</span>"; }).join("");
  $("seatHead").textContent=nh===0?"Two computers · watch mode":nh===1?"One person against a computer":"Two people share this "+(tv?"TV":"device");
  $("seatNote").textContent=nh===0?"You watch a whole game. Skip or Fast are on the screen.":nh===1?"You see your own secret person on this screen; the computer chooses its own at once.":"A pass-the-device screen comes before every turn, so neither player sees the other's secret person.";
  $("seatDesc").textContent="Two seats. Each is a person or a computer. Two people share this "+(tv?"TV":"device")+" and pass it. Two computers: you watch.";
  syncStart();
}
/* the rows on show: the engine's houseRows, plus (when two people share the screen and the youngest starts) who is the youngest */
function houseList(o){ return E.houseRows(o.version,2,o); }
function drawHouse(){
  var o=curOpts(), box=$("houseRules");
  keepFocus(box,"data-k",function(){
    box.innerHTML="";
    houseList(o).forEach(function(h){
      var key=h[0], tag=h[4]?'<span class="bg-tag bg-tag--house">house</span>':'<span class="bg-tag bg-tag--official">official</span>', row, ds=E.HDESC[key]||"";
      row=document.createElement("div"); row.className="bg-row bg-row--static";
      row.innerHTML='<span class="bg-row__main"><span class="bg-row__title">'+esc(h[1])+" "+tag+'</span>'+(ds?'<span class="bg-row__desc">'+esc(ds)+"</span>":"")+'</span><select class="bg-select" data-k="'+key+'" aria-label="'+esc(h[1])+'">'+
        h[3].map(function(c){ return '<option value="'+esc(c[0])+'"'+(String(o[key])===String(c[0])?" selected":"")+">"+esc(String(c[1]))+"</option>"; }).join("")+"</select>";
      row.querySelector("select").addEventListener("change",function(e){ var m=h[3].filter(function(c){ return String(c[0])===e.target.value; })[0]; cfg.over[key]=m?m[0]:e.target.value; drawSetup(); });
      box.appendChild(row);
      if(key==="first"&&o.first==="youngest"&&humanSeatsCfg().length===2){
        var lab=seatLabels(), yr=document.createElement("div"); yr.className="bg-row bg-row--static";
        yr.innerHTML='<span class="bg-row__main"><span class="bg-row__title">Who is the youngest?</span><span class="bg-row__desc">The youngest player asks first.</span></span><select class="bg-select" data-k="young" aria-label="Who is the youngest">'+
          lab.map(function(x,i){ return '<option value="'+i+'"'+(cfg.young===i?" selected":"")+">"+esc(x)+"</option>"; }).join("")+"</select>";
        yr.querySelector("select").addEventListener("change",function(e){ cfg.young=+e.target.value===1?1:0; drawSetup(); });
        box.appendChild(yr);
      }
    });
  });
  syncRules();
}
function changedRules(){ var base=E.normalize(E.versionOpts(cfg.version,{}),2), o=curOpts(); return houseList(o).filter(function(h){ return String(o[h[0]])!==String(base[h[0]]); }).length; }
function syncRules(){
  var n=changedRules(), v=versionOf(cfg.version), open=ui.rulesOpen;
  $("rulesDesc").textContent=n?plural(n,"rule")+" changed from "+v.name:"As in "+v.name+". Open it to change any rule.";
  $("rulesToggle").setAttribute("aria-expanded",String(open)); $("houseRules").hidden=!open; $("rulesLegend").hidden=!open;
}
/* a short rules reminder, from the options in force */
function drawHow(){
  var o=curOpts(), L=[];
  L.push("<b>The secret:</b> each player has one secret face from a board of "+o.cast+" faces ("+(o.pick==="choose"?"each of you chooses in secret":"dealt at random: never the same face twice")+").");
  L.push("<b>Your turn:</b> ask one yes or no question about the other player's face"+(o.ask==="pair"?" (or join two questions with and / or)":"")+", from a menu. The answer is always true."+(o.limit?" You may ask "+o.limit+" questions, then you must guess.":"")+(o.gender==="third"?" No question about man or woman before your third turn.":""));
  L.push(o.flips==="auto"?"<b>Flip:</b> the game flips down the faces the answer rules out, for you.":"<b>Flip:</b> after the answer, flip down the faces it rules out (any you like: it is your own board).");
  L.push("<b>Or guess:</b> instead of asking, name the other player's face. "+(o.wrong==="skip"?"A right guess wins; a wrong guess costs your next turn.":"A right guess wins; a wrong guess loses the game."));
  if(o.version==="championship") L.push("<b>The series:</b> every game won is a point; first to "+o.target+" wins. The player who did not start the last game starts the next.");
  $("howList").innerHTML=L.map(function(t){ return "<li>"+t+"</li>"; }).join("");
}
var SKILL_NOTE="What was measured over thousands of computer games: Easy beats a random asker about 19 games in 20, Medium beats Easy about 4 in 5, Hard beats Medium about 3 in 5. A fourth level, Expert, was not measurably stronger than Hard, so it is not offered.";
function skillNote(){ $("skillNote").textContent=SKILL_NOTE; }
function drawSetup(){ fixRoles(); drawVersions(); drawSeats(); drawHouse(); drawHow(); skillNote(); syncStart(); }
$("rulesToggle").addEventListener("click",function(){ ui.rulesOpen=!ui.rulesOpen; syncRules(); });
function setSpeedSeg(){ cfg.speed=normSpeed(cfg.speed); window.bgGameSpeed=cfg.speed; $("speedSeg").querySelectorAll("button").forEach(function(x){ var on=x.dataset.s===cfg.speed; x.classList.toggle("on",on); x.setAttribute("aria-pressed",String(on)); }); }
$("speedSeg").querySelectorAll("button").forEach(function(b){ b.addEventListener("click",function(){ cfg.speed=b.dataset.s; setSpeedSeg(); save(); }); });
setSpeedSeg();
function deviceCopy(){
  var tv=onTV();
  $("namesNote").textContent="Your name is kept on this "+(tv?"TV":"device")+" for every game. Two people sharing this "+(tv?"TV":"device")+" get their own names; the computer gets its own.";
  drawSeats();
}
function subParts(parts){ return parts.map(function(s,i){ return '<span class="gw-nw">'+esc(s)+(i<parts.length-1?" ·":"")+"</span>"; }).join(" "); }
function whoText(){ var nh=humanSeatsCfg().length; return nh===0?"2 computers (watch)":nh===1?"1 person + 1 computer":"2 people, one device"; }
function syncStart(){
  var rb=$("resumeBtn"), sb=$("startBtn"), resumable=rb.style.display!=="none";
  $("startLabel").textContent=resumable?"New game":"Start "+versionOf(cfg.version).name+" Guess Who";
  var parts=[whoText()];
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
  if(G&&!G.over) s=(G.ph==="pick"?"Choosing secret persons":"Turn "+(G.turns+1))+" · "+versionOf(G.o.version).name+(G.o.version==="championship"?" · game "+G.gn:"");
  $("resumeLabel").textContent="Resume"; $("resumeSub").textContent=s;
}
function menuResult(){
  if(!resultDue()) return;
  ui.result=true; $("resumeBtn").style.display="block";
  $("resumeLabel").textContent="See the result"; $("resumeSub").textContent=nm(G.winner)+(youish(G.winner)?" win":" wins");
  saveBar.refresh(); syncStart(); barTitle();
}
function showSetup(on,resume){
  var s=$("setup"), b=document.body, se=document.scrollingElement||document.documentElement, y=se.scrollTop;
  if(on) clockOff();
  s.style.display=on?"":"none";
  b.classList.toggle("gw-in-setup",on); b.classList.toggle("bg-app--scene",on); b.classList.toggle("bg-app--felt",!on);
  $("menuBtn").hidden=on;
  if(on){ closeWin(); syncStart(); }
  if(y) se.scrollTop=0;
  if(!on&&G){
    measureBar(); clockOn();
    if(!busy&&!ui.intro) paintAll(); else ui.needFit=true;
    if(resume){
      if(ui.result){ ui.result=false; setTimeout(function(){ if(G&&G.over&&!setupShown()) openWin(); },250); }
      else drive();
    }
    armBack();
  }
  barTitle();
  var B=BG(); if(luxe()&&B.toast&&B.toast.place) B.toast.place();
}
function barTitle(){
  var e=$("barEyebrow"); if(!e) return;
  var t=setupShown()?(liveGame()?"Game in progress":(ui.result?"Game over":"New game")):!G?"New game":G.over?"Game over":G.ph==="pick"?"Choose your person":(G.o.version==="championship"?"Game "+G.gn+" · ":"")+"Turn "+(G.turns+1);
  if(e.textContent!==t) e.textContent=t;
}
function measureBar(){ var bar=document.querySelector(".bg-topbar"); if(!bar) return; var h=Math.ceil(bar.getBoundingClientRect().height); if(h>0) document.documentElement.style.setProperty("--gw-bar",h+"px"); }

/* ================= saving ================= */
function pack(){ if(!G) return null; return {G:JSON.parse(JSON.stringify(G)),cfg:JSON.parse(JSON.stringify(cfg)),stats:{ms:Math.round(playMs())}}; }
function save(){ if(!G) return; if(G.over){ Saves.del(GAME,"auto"); return; } var pk=pack(); if(pk) Saves.auto(GAME,pk); }
function loadSaved(d){
  if(!d||!d.G||d.G.id!=="guesswho"||d.G.v!==E.VER) throw new Error("not a Guess Who save");
  var bad=E.check(d.G); if(bad.length) throw new Error("save fails its check: "+bad[0]);
  releaseNext(); gen++; clearTimeout(timer); clearCpu(); busy=false;
  G=d.G; applyCfg(d.cfg||{});
  stats={ms:Math.max(0,+((d.stats||{}).ms)||0)}; clock0=0;
  ui.winShown=-1; ui.result=false; ui.finished=-1; ui.rid=G.over?"":recId(); ui.intro=false; ui.say=null; ui.skip=false; ui.fast=false; ui.btw=null; ui.lastGuess=-1;
  boot(true);
  showSetup(false); drawSetup(); clockOn(); armBack(); drive();
}
function applyCfg(s){
  s=s||{}; cfg.version=versionOf(s.version).id; cfg.over=(s.over&&typeof s.over==="object")?s.over:{};
  cfg.roles=Array.isArray(s.roles)?s.roles.slice(0,2):["person","cpu"]; while(cfg.roles.length<2) cfg.roles.push("cpu");
  cfg.skills=Array.isArray(s.skills)?s.skills.slice(0,2):[]; while(cfg.skills.length<2) cfg.skills.push("medium");
  cfg.young=s.young===1?1:0;
  cfg.speed=normSpeed(s.speed); fixRoles(); setSpeedSeg();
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
  if(G&&!G.over&&nHumans()===2&&ui.mode!=="pass"&&ui.mode!=="none"&&ui.mode!=="between"&&ui.mode!=="over"){   // two people: the faces leave the screen with the menu
    ui.seat=-1; ui.mode="none"; ui.hold=false; ui.live=false; S=null; clearPlay();
  }
  saveBar.refresh(); $("resumeBtn").style.display=((G&&!G.over)||result)?"block":"none";
  ui.result=false; resumeText();
  drawSetup(); showSetup(true);
  if(result) menuResult();
  focusTV($("resumeBtn").style.display!=="none"?$("resumeBtn"):$("startBtn"));
});
$("resumeBtn").addEventListener("click",function(){
  if(!G&&ui.cont){
    var au=document.querySelector("#svbar button[data-a=au]"); if(au&&!au.disabled) au.click();
    if(!G){ ui.cont=false; $("resumeBtn").style.display="none"; syncStart(); }
    return;
  }
  showSetup(false,true);
});
function contOffer(){
  ui.cont=false; if(G) return false;
  var a=null; try{ a=Saves.get?Saves.get(GAME,"auto"):null; }catch(e){ a=null; }
  var d=a&&a.data; if(!d||!d.G||d.G.over||d.G.id!=="guesswho") return false;
  ui.cont=true; $("resumeBtn").style.display="block"; $("resumeLabel").textContent="Continue";
  $("resumeSub").textContent=(d.G.ph==="pick"?"Choosing secret persons":"Turn "+((+d.G.turns||0)+1))+" · "+((d.G.o&&d.G.o.version==="championship")?"Championship":"Classic")+(Saves.when&&a.ts?" · "+Saves.when(a.ts):"");
  syncStart(); return true;
}
$("startBtn").addEventListener("click",function(){ Sound.skip(); closeWin(); startGame(null); showSetup(false); armBack(); drive(); });

/* ================= a new game ================= */
function releaseNext(){ var r=ui.nextRes; ui.nextRes=null; if(r) r(); }
function startGame(prev){
  releaseNext(); gen++; clearTimeout(timer); clearCpu(); fixRoles(); busy=false;
  var hs=humanSeatsCfg(), hn=(humanNames(hs.length)||[]).slice(), i, players=[], cnm;
  for(i=hn.length;i<hs.length;i++) hn.push(hs.length===1?"You":"Player "+(i+1));
  cnm=cpuNames(2-hs.length,hn);
  var hk=0, ck=0;
  for(i=0;i<2;i++){ var h=cfg.roles[i]==="person"; players.push({name:h?hn[hk++]:cnm[ck++],human:h,skill:h?null:cfg.skills[i],color:i+1}); }
  G=E.newGame(curOpts(),players,window.__gwSeed!=null?+window.__gwSeed:null,prev||null);
  stats={ms:0}; clock0=0; ui.winShown=-1; ui.result=false; ui.finished=-1; ui.rid=recId(); ui.intro=false; ui.introDone=-1; ui.say=null; ui.skip=false; ui.fast=false; ui.btw=null; ui.lastGuess=-1;
  mism={n:0,log:[]}; boot(false); save();
}
/* a game is set: the public display state, the words' context, no screen yet */
function boot(live){
  SC=PB.ctxOf(G); D=PB.publicOf(E.snapshot(G,-1)); viewC={k:"",gen:-1,v:null}; S=null;
  ui.mode="none"; ui.seat=-1; ui.hold=false; ui.live=false; ui.thinking=-1; ui.turnKey=""; ui.look=null; clearPlay(); $("winList").innerHTML="";
  Sound.music(GAME);
  if(live&&ui.introDone!==gen) ui.introDone=gen;   // a loaded game is already past the coin toss
}

/* ================= the views: only what a seat may see ================= */
function viewNow(seat){
  var key=G.ply+"|"+seat+"|"+G.ph+"|"+(G.over?1:0)+"|"+G.gn;
  if(viewC.k!==key||viewC.gen!==gen) viewC={k:key,gen:gen,v:PB.viewOf(E.snapshot(G,seat))};
  return viewC.v;
}

/* ================= the screens ================= */
function clearPlay(){   // no face and no secret stays in the page while the pass screen (or no screen) is up
  var f=$("gwFaces"); f.innerHTML=""; f._k=""; f._els=null; faceSig={};
  ["gwLog","gwOver","gwMeCard"].forEach(function(id){ var el=$(id); if(el){ el.innerHTML=""; el._k=""; } });
  ["gwAnsT","gwAnsS","gwMsg","gwLook","gwCap","gwTurnT","gwMeN","gwFoot","gwCnt"].forEach(function(id){ var el=$(id); if(el) el.textContent=""; });
  $("gwMe").hidden=true;
}
function toPass(seat,why){   // the pass screen for a seat: the faces are cleared out of the page first
  ui.mode="pass"; ui.passSeat=seat; ui.passWhy=why; ui.seat=-1; ui.hold=false; ui.live=false; S=null; ui.turnKey="";
  clearPlay(); paintPass(); sync(); barTitle();
}
function paintPass(){
  if(!G||ui.passSeat<0) return;
  var s=ui.passSeat, who=nm(s), pick=ui.passWhy==="pick";
  $("gwPass").hidden=false; $("gwPlay").hidden=true;
  $("gwPassTok").setAttribute("data-seat",String(s+1)); $("gwPassTok").textContent=initials(who);
  $("gwPassE").textContent=pick?"Choose a secret person":"Your turn";
  $("gwPassT").textContent="Pass the device to "+who;
  $("gwPassS").textContent=W(pick?who+" chooses a secret person next. Nobody else should look at the screen. Tap when ready.":who+" plays next. The device may only be shown to "+who+". Tap when ready.");
  $("gwPassGo").textContent=W(pick?"Tap when ready: choose my person":"Tap when ready: show my board");
}
$("gwPassGo").addEventListener("click",function(){
  if(!G||ui.mode!=="pass") return;
  var s=ui.passSeat; sfx("turn");
  enterTurn(s); paintAll(); focusTV(mainControl());
});
function enterTurn(s){
  ui.mode="play"; ui.seat=s; ui.hold=false; ui.live=true; ui.say=null; ui.thinking=-1; ui.look=null; ui.turnKey=G.ply+":"+s+":"+G.ph;
  S=PB.newInput(viewNow(s));
  $("gwPass").hidden=true; $("gwPlay").hidden=false; ui.needFit=true;
}
function mainControl(){
  if(ui.mode==="pass") return $("gwPassGo");
  if(ui.mode==="play"&&ui.live&&S){
    if(S.mode==="pick"||(S.mode==="ask"&&S.sub==="guess")) return document.querySelector('#gwFaces .gw-c[data-id="'+(S.pick!=null?S.pick:S.guess!=null?S.guess:SC.cast[0])+'"]')||$("gwGo");
    if(S.mode==="flip") return $("gwSug");
    return document.querySelector("#gwMenu .gw-opt:not(:disabled)")||$("gwGo");
  }
  return $("gwGo");
}

/* ----- painting ----- */
function turnSeat(){ return ui.thinking>=0?ui.thinking:(G.cur>=0?G.cur:0); }
function paintTurn(){
  var m=ui.mode, me=viewer(), t="", seat=me>=0?me:0, nh=nHumans();
  if(m==="play"){
    if(ui.live&&S){ seat=me; t=S.mode==="pick"?"Choose your person":S.mode==="flip"?"Flip faces":(nh===1?"Your turn":nm(me)+"'s turn"); }
    else if(ui.hold){ seat=me; t="Answer given"; }
    else { seat=turnSeat(); t=seat===me&&ui.thinking<0?"One moment":nm(seat)+(ui.thinking>=0?" is thinking":"'s turn"); }
  } else if(m==="watch"){ seat=turnSeat(); t=nm(seat)+" is asking"; }
  else if(m==="between"){ seat=ui.btw?ui.btw.winner:0; t="Game "+(ui.btw?ui.btw.n:G.gn)+" is over"; }
  else if(m==="over"){ seat=G.winner>=0?G.winner:0; t="Game over"; }
  $("gwTurnT").textContent=t; $("gwSw").style.setProperty("--sw",SEATCOL[seat>=0?seat:0]);
}
function paintMe(){
  var m=ui.mode, me=viewer(), box=$("gwMe");
  if(m!=="play"||me<0){ box.hidden=true; $("gwPlay").classList.remove("has-me"); return; }
  $("gwPlay").classList.add("has-me");
  var v=viewNow(me), sec=v.mine?v.mine.secret:null, nh=nHumans(), ph=S&&ui.live&&S.mode==="pick";
  box.hidden=false; box.style.setProperty("--seat",SEATCOL[me]);
  var sh=sec!=null?"s"+sec:"b", c=$("gwMeCard");
  if(c._k!==sh){ c._k=sh; c.innerHTML=sec!=null?face(sec):face(0,{down:true}); }
  $("gwMeL").textContent=nh===1?"Your person":nm(me)+"'s person";
  $("gwMeN").textContent=sec!=null?nameOf(sec):(ph?"choose below":"not chosen");
  box.setAttribute("aria-label",(nh===1?"Your person":nm(me)+"'s person")+": "+(sec!=null?nameOf(sec):"not chosen yet"));
}
function paintCount(){
  var m=ui.mode, me=viewer(), n, lab, box=$("gwCntBox");
  box.hidden=(m==="between"||m==="over"||(m==="play"&&G.ph==="pick"&&ui.live));
  if(m==="watch"){ n=D.left[0]+" · "+D.left[1]; lab="faces left"; }
  else if(me>=0){ n=D.left[me]; lab=D.left[me]===1?"face left":"faces left"; }
  else { n=""; lab=""; }
  $("gwCnt").textContent=String(n); $("gwCntL").textContent=lab;
}
function defaultSay(){
  var m=ui.mode, me=viewer(), v=me>=0?viewNow(me):null, nh=nHumans();
  if(m==="play"&&v){
    var L=v.last, foe=nm(1-me);
    if(ui.live&&S){
      if(S.mode==="pick") return {head:"Choose your secret person",sub:W("Tap the face you want to be your secret person. Nobody else sees it."),k:"info"};
      if(S.mode==="flip"&&L&&L.t==="ask") return {head:PB.answerWords(L.q,L.ans),sub:W("Your question: "+L.text+" Flip down the faces the answer rules out, then press Done."),k:L.ans?"yes":"no"};
      if(L&&L.t==="ask"&&L.s!==me) return {head:nm(L.s)+" asked: "+L.text,sub:(nh===1?"You answered ":"The answer was ")+(L.ans?"YES":"NO")+". Your turn.",k:L.ans?"yes":"no"};
      if(L&&L.t==="guess"&&L.s!==me) return {head:nm(L.s)+" guessed "+nameOf(L.id)+": wrong.",sub:"Your turn.",k:"no"};
      if(!L||G.turns===0) return {head:G.turns===0?(G.cur===me?"You ask first":nm(G.cur)+" asks first"):"Your turn",sub:S.sub==="guess"?W("Tap the face you think is "+foe+"'s person."):"Ask a question about "+foe+"'s person, or guess who it is.",k:"info"};
      return {head:"Your turn",sub:"Ask a question about "+foe+"'s person, or guess who it is.",k:"info"};
    }
    if(ui.hold&&L&&L.t==="ask") return {head:PB.answerWords(L.q,L.ans),sub:"Your question: "+L.text,k:L.ans?"yes":"no"};
    return {head:nm(turnSeat())+(turnSeat()===me?"":" is thinking")+"…",sub:"",k:"info"};
  }
  if(m==="watch") return {head:nm(turnSeat())+" is thinking…",sub:"Two computers play. Skip or Fast are below.",k:"info"};
  return {head:"",sub:"",k:"info"};
}
function paintAns(){
  var box=$("gwAns"), a=ui.say||defaultSay(), m=ui.mode;
  if(m==="between"||m==="over"){ a=ui.say||{head:"",sub:"",k:"info"}; }
  box.hidden=!(a.head||a.sub);
  var sig=a.head+"|"+a.sub+"|"+a.k;
  if(box._s!==sig){ box._s=sig; $("gwAnsT").textContent=a.head||""; $("gwAnsS").textContent=a.sub||""; box.className="gw-ans"+(a.k==="yes"?" is-yes":a.k==="no"?" is-no":a.k==="win"?" is-win":"")+(a.fresh?" is-new":""); }
}
function ensureFaces(box){
  var key=SC.cast.join(",");
  if(box._k===key&&box._els) return;
  box._k=key; box._els={}; faceSig={};
  box.innerHTML=SC.cast.map(function(id){ return '<button type="button" class="gw-c" data-id="'+id+'">'+face(id)+'<span class="gw-n">'+esc(nameOf(id))+"</span></button>"; }).join("");
  Array.prototype.forEach.call(box.children,function(b){ box._els[+b.getAttribute("data-id")]=b; b._kind="up"; });
}
function paintBoard(){
  var m=ui.mode, me=viewer(), v=me>=0?viewNow(me):null, box=$("gwFaces"), show=!(m==="between"||m==="over");
  $("gwBoard").hidden=!show; if(!show) return;
  ensureFaces(box);
  var down={}, pend={}, dim={}, sel=null, interactive=false, ask=false;
  if(m==="play"&&v&&v.mine){
    v.mine.down.forEach(function(id){ down[id]=1; });
    if(ui.live&&S){ S.flips.forEach(function(id){ pend[id]=1; }); sel=S.mode==="pick"?S.pick:(S.mode==="ask"&&S.sub==="guess")?S.guess:null; interactive=S.mode==="pick"||S.mode==="flip"||(S.mode==="ask"&&S.sub==="guess"); ask=S.mode==="ask"; }
  } else if(m==="watch"){ var cur=G.cur>=0?G.cur:0, cm=D.cm[cur]; SC.cast.forEach(function(id){ if(!((cm>>>id)&1)) dim[id]=1; }); }
  SC.cast.forEach(function(id){
    var el=box._els[id], kind=down[id]?"down":(pend[id]||dim[id])?"dim":"up";
    var st=kind+(sel===id?"S":"")+(ui.look===id?"L":"")+(interactive?"I":"")+(pend[id]?"P":"");
    if(el._st===st) return; el._st=st;
    if(el._kind!==kind){ el._kind=kind; var old=el.querySelector("svg"); if(old) old.outerHTML=kind==="down"?face(id,{down:true}):kind==="dim"?face(id,{dim:true}):face(id); }
    el.className="gw-c"+(kind==="down"?" is-down":"")+(sel===id?" is-sel":"")+(ui.look===id&&sel!==id?" is-look":"")+(interactive?"":" is-off");
    var lab=nameOf(id)+(down[id]?", flipped down":pend[id]?", will flip down":dim[id]?", ruled out":"")+(sel===id?", selected":"");
    el.setAttribute("aria-label",lab); if(sel===id||pend[id]) el.setAttribute("aria-pressed","true"); else el.removeAttribute("aria-pressed");
  });
  var cp=$("gwCap");
  if(m==="watch") cp.innerHTML=esc(nm(G.cur>=0?G.cur:0)+"'s view: faces that are still possible")+"<small>the answers so far rule out the faded faces</small>";
  else if(m==="play"&&v&&S&&ui.live&&S.mode==="flip") cp.innerHTML="Flip faces"+"<small>"+esc(W("tap the faces the answer rules out"))+"</small>";
  else if(m==="play"&&v) cp.innerHTML=esc(nHumans()===1?"The faces":nm(me)+"'s board")+"<small>"+esc(down&&Object.keys(down).length?plural(Object.keys(down).length,"face")+" flipped down":"every face is still up")+"</small>";
  else cp.textContent="";
  if(G.o.version==="championship"){ var csm=cp.querySelector("small:last-child"); if(csm){ var sp=document.createElement("span"); sp.className="gw-ser"; sp.textContent=" · "+nm(0)+" "+D.tot[0]+" - "+D.tot[1]+" "+nm(1)+" · first to "+G.o.target; csm.appendChild(sp); } }   /* the game number is in the page's top bar */
  var lk=ui.hover!=null?ui.hover:ui.look;
  var look=lk!=null?nameOf(lk)+": "+(FC?FC.describe(lk):""):(m==="play"&&ui.live&&ask?W("Tap a face to see what it looks like."):"");
  $("gwLook").textContent=look;
}
/* the question menu: built once (21 buttons in 5 groups), painted in place (focus is never lost) */
function buildMenu(){
  var h="";
  h+='<div id="gwPairTabs" hidden class="gw-tabs"><button type="button" class="gw-tab" data-mode="one" aria-pressed="true">One question</button><button type="button" class="gw-tab" data-mode="pair" aria-pressed="false">Two joined</button></div>';
  h+='<div id="gwPairBox" hidden class="gw-pair"><button type="button" class="gw-slot" data-slot="a" data-ph="First question"></button><div class="gw-ops"><button type="button" class="gw-btn" data-op="and" aria-pressed="true">AND</button><button type="button" class="gw-btn" data-op="or" aria-pressed="false">OR</button></div><button type="button" class="gw-slot" data-slot="b" data-ph="Second question"></button></div>';
  h+='<div class="gw-gtabs" id="gwGTabs" role="group" aria-label="Question topics">'+PB.GROUPS.map(function(gr){ return '<button type="button" class="gw-tab" data-grp="'+gr.id+'" aria-pressed="false">'+esc(gr.title)+"</button>"; }).join("")+"</div>";
  PB.GROUPS.forEach(function(gr){
    var opts=E.QUESTIONS.filter(function(q){ return gr.attrs.indexOf(q.attr)>=0; });
    if(!opts.length) return;
    h+='<div class="gw-g" data-g="'+gr.id+'"><p class="gw-grp">'+esc(gr.title)+'</p><div class="gw-opts">'+opts.map(function(q){
      return '<button type="button" class="gw-opt" data-attr="'+esc(q.attr)+'" data-val="'+esc(String(q.val))+'" data-k="'+q.k+'" aria-pressed="false">'+esc(cap(PB.shortOf(q.attr,q.val)))+"<small></small></button>"; }).join("")+"</div></div>";
  });
  $("gwMenu").innerHTML=h;
}
function paintMenu(){
  var live=ui.mode==="play"&&ui.live&&S&&S.mode==="ask", show=live&&S.sub==="ask", menu=$("gwMenu");
  menu.hidden=!show; if(!show) return;
  var ok=PB.askable(S), asked=PB.askedMap(S.view), pairOk=PB.canPair(S), P=S.pair, tabs=$("gwPlay").hasAttribute("data-tabs");
  $("gwPairTabs").hidden=!pairOk; $("gwPairBox").hidden=!(pairOk&&S.pairMode);
  menu.querySelectorAll("#gwPairTabs .gw-tab").forEach(function(b){ b.setAttribute("aria-pressed",String((b.getAttribute("data-mode")==="pair")===S.pairMode)); });
  menu.querySelectorAll("#gwPairBox [data-op]").forEach(function(b){ b.setAttribute("aria-pressed",String(P.op===b.getAttribute("data-op"))); });
  var lab=function(q){ return q?cap(PB.shortOf(q.attr,q.val)):""; };
  menu.querySelector('[data-slot="a"]').textContent=lab(P.a); menu.querySelector('[data-slot="b"]').textContent=lab(P.b);
  menu.querySelectorAll("#gwGTabs .gw-tab").forEach(function(b){ b.setAttribute("aria-pressed",String(b.getAttribute("data-grp")===S.grp)); });
  menu.querySelectorAll(".gw-g").forEach(function(g){ g.classList.toggle("is-on",g.getAttribute("data-g")===S.grp); });
  menu.querySelectorAll(".gw-opt").forEach(function(b){
    var attr=b.getAttribute("data-attr"), vs=b.getAttribute("data-val"), val=vs==="true"?true:vs==="false"?false:vs, k=PB.askedMap(S.view)[b.getAttribute("data-k")], was=k!=null, on=!!ok[attr+"|"+val];
    var pressed=S.pairMode?((P.a&&P.a.attr===attr&&P.a.val===val)||(P.b&&P.b.attr===attr&&P.b.val===val)):(S.q&&S.q.attr===attr&&S.q.val===val);
    var dis=!on||(was&&!S.pairMode), note=was?"Asked: "+(k?"YES":"NO"):!on&&attr==="gender"?"Not before turn 3":"";
    b.disabled=!!dis; b.setAttribute("aria-pressed",String(!!pressed)); b.className="gw-opt"+(was?(k?" is-yes":" is-no"):"");
    var sm=b.querySelector("small"); if(sm.textContent!==note) sm.textContent=note;
    b.setAttribute("aria-label",cap(PB.shortOf(attr,val))+(note?", "+note:""));
  });
  void tabs;
}
function paintCtl(){
  var live=ui.mode==="play"&&ui.live&&S, ask=live&&S.mode==="ask", flip=live&&S.mode==="flip", m=ui.mode;
  $("gwTabs").hidden=!ask;
  if(ask){ $("gwTabAsk").setAttribute("aria-pressed",String(S.sub==="ask")); $("gwTabGuess").setAttribute("aria-pressed",String(S.sub==="guess")); $("gwTabAsk").disabled=S.view.asksLeft===0;
    var lim=S.view.o.limit, mine=S.view.asked?S.view.asked[S.me]:0, left=lim?Math.max(0,lim-(mine||0)):-1, tl="Ask a question"+(left>=0?" ("+left+" left)":"");
    if($("gwTabAsk").textContent!==tl) $("gwTabAsk").textContent=tl; }
  $("gwFlipT").hidden=!flip; if(flip){ $("gwClr").disabled=!S.flips.length; }
  paintMenu();
  var msg=live?(S.msg||(ask&&S.view.asksLeft===0?"You have used all your questions. Guess who!":"")):"";
  if(live&&G&&!G.over&&G.skip[viewer()]&&!msg) msg="You lose your next turn.";
  $("gwMsg").textContent=W(msg);
  var ov=$("gwOver"); ov.hidden=!(m==="between"||m==="over"); if(!ov.hidden) paintOver();
}
function paintOver(){
  var ov=$("gwOver"), b=ui.btw, m=ui.mode, sec, win, why, gid=-1, tot, n, v;
  if(m==="between"&&b){ sec=b.secrets; win=b.winner; why=b.why; gid=ui.lastGuess; tot=b.tot; n=b.n; }
  else { v=viewNow(-1); if(!v.reveal) return; sec=v.reveal.secrets; win=v.winner; var h=v.hist[v.hist.length-1]; why=h?h.why:v.why; gid=v.last&&v.last.t==="guess"?v.last.id:-1; tot=v.tot; n=v.hist.length; }
  var line=PB.whyLine(nm,win,why==="series"?"guess":why,gid,sec), sig=JSON.stringify([sec,win,why,gid,tot,n,m]);
  if(ov._k===sig) return; ov._k=sig;
  var h2='<div class="gw-ovr">'+[0,1].map(function(s){ return '<figure class="gw-sp'+(s===win?" is-win":"")+'" style="--seat:'+SEATCOL[s]+'"><figcaption>'+esc(poss(s)+" person")+'</figcaption><div class="gw-big">'+face(sec[s])+"</div><b>"+esc(nameOf(sec[s]))+"</b></figure>"; }).join("")+"</div>";
  var series=G.o.version==="championship"?" Series: "+nm(0)+" "+tot[0]+", "+nm(1)+" "+tot[1]+(m==="between"?" (first to "+G.o.target+").":"."):"";
  ov.innerHTML=h2+'<p class="gw-ovr-t"><b>'+esc(nm(win)+(youish(win)?" win":" wins")+(G.o.version==="championship"?" game "+n:" the game"))+".</b> "+esc(line+"."+series)+"</p>";
}
function setGo(label,sub,disabled,primary){
  var b=$("gwGo"); var sg=label+"|"+sub+"|"+disabled+"|"+primary;
  if(b._s!==sg){ b._s=sg; b.innerHTML='<span class="gw-gl">'+esc(label)+"</span>"+(sub?"<small>"+esc(sub)+"</small>":""); b.classList.toggle("is-long",label.length>30); }
  b.disabled=!!disabled; b.setAttribute("aria-disabled",String(!!disabled));
  b.classList.toggle("bg-btn--primary",primary!==false); b.classList.toggle("bg-btn--secondary",primary===false);
}
function paintDock(){
  var m=ui.mode, g2=$("gwGo2"), alt=$("gwAlt"), me=viewer();
  g2.hidden=true; $("gwBtns").classList.remove("has2"); alt.hidden=true;
  if(m==="play"){
    if(ui.hold){ var nx=G.cur>=0?G.cur:0; setGo("End turn","Pass the device to "+nm(nx),false); }
    else if(ui.live&&S){
      var w=PB.primary(S);
      setGo(W(w.label),W(w.sub),!w.on);
      alt.hidden=!(S.mode==="ask"&&S.sub==="guess"&&S.confirm); alt.textContent="No, go back";
    } else setGo(ui.thinking>=0?nm(ui.thinking)+" is thinking":"Wait","Wait for your turn",true);
  } else if(m==="watch"){ setGo("Skip to the end","",false); g2.hidden=false; g2.textContent="Fast: "+(ui.fast?"on":"off"); $("gwBtns").classList.add("has2"); }
  else if(m==="between"){ setGo("Next game","Game "+(G.gn)+" is next",false); g2.hidden=false; g2.textContent="Menu"; $("gwBtns").classList.add("has2"); }
  else if(m==="over"){ setGo("Play again","",false); g2.hidden=false; g2.textContent="Menu"; $("gwBtns").classList.add("has2"); }
  var ok=$("hintOk"), hb=$("hintBack");
  if(ok) ok.textContent=m==="play"&&ui.live&&S?(S.mode==="flip"?"Flip a face":S.mode==="pick"?"Choose":"Select"):"Continue";
  if(hb) hb.textContent=m==="play"&&ui.live&&S&&PB.hasChoice(S)?"Undo choice":"Menu";
  void me;
}
function paintLog(){
  var items=[], me=viewer();
  D.qlog.slice().reverse().forEach(function(e){ items.push('<li class="is-'+(e.a?"yes":"no")+'" style="--seat:'+SEATCOL[e.s]+'"><em>'+esc(poss(e.s)+" "+ord(e.n)+" question")+"</em><b>"+(e.a?"YES":"NO")+"</b><span>"+esc(e.t)+"</span></li>"); });
  [0,1].forEach(function(s){ D.wrong[s].forEach(function(id){ items.unshift('<li class="is-no" style="--seat:'+SEATCOL[s]+'"><em>'+esc(poss(s)+" guess")+"</em><b>WRONG</b><span>"+esc("Is it "+nameOf(id)+"?")+"</span></li>"); }); });
  var h=items.join(""), el=$("gwLog");
  if(el._k!==h){ el._k=h; el.innerHTML=h; }
  var n=D.qlog.length; $("gwLogH").textContent="Questions so far ("+n+")"+(G.o.limit?" · limit "+G.o.limit+" each":"");
  var o=G.o;
  var ft=(o.version==="championship"?"Championship · game "+D.gn+" · "+nm(0)+" "+D.tot[0]+" - "+D.tot[1]+" "+nm(1)+" (first to "+o.target+")":"Classic")+" · "+o.cast+" faces"+(o.limit?" · "+o.limit+" questions each":"")+(o.wrong==="skip"?" · a wrong guess costs a turn":"")+(o.flips==="auto"?" · faces flip by themselves":"");
  $("gwFoot").textContent=ft; void me;
}
function paintAll(){
  if(!G||setupShown()) return;
  var m=ui.mode;
  if(m==="pass"){ paintPass(); return; }
  if(m==="none"){ $("gwPlay").hidden=true; return; }
  $("gwPass").hidden=true; $("gwPlay").hidden=false;
  paintTurn(); paintMe(); paintCount(); paintAns(); paintBoard(); paintCtl(); paintDock(); paintLog(); fit(); barTitle();
}
function sync(){ paintAll(); }
/* the faces' size: as big as the screen allows (portrait: the width; landscape: the height, the rest to the controls) */
function fit(){
  var play=$("gwPlay"); if(play.hidden||!G||!SC) return;
  var n=SC.size, vw=document.documentElement.clientWidth, vh=window.innerHeight, tv=onTV(), land=vw>vh, rem=parseFloat(getComputedStyle(document.documentElement).fontSize)||16;
  if(land) play.setAttribute("data-tabs",""); else play.removeAttribute("data-tabs");
  if($("gwBoard").hidden) return;
  var gap=tv?8:4, nameH=tv?Math.round(rem*.875*1.25)+2:16, cols, rows, fw, pad=tv?16:8;
  if(!land){
    cols=n/4; rows=4;
    var pw=play.clientWidth; fw=Math.floor((pw-pad-(cols-1)*gap)/cols);
    fw=clamp(fw,30,96);
  } else {
    cols=n===24?8:n===20?5:4; rows=n/cols;
    var top=(document.querySelector(".bg-topbar")||{getBoundingClientRect:function(){ return {height:56}; }}).getBoundingClientRect().height;
    var cs=getComputedStyle($("gwPlay").parentNode), padX=(parseFloat(cs.paddingLeft)||0)+(parseFloat(cs.paddingRight)||0), padY=(parseFloat(cs.paddingTop)||0)+(parseFloat(cs.paddingBottom)||0);
    var capH=$("gwCap").getBoundingClientRect().height+6, lookH=$("gwLook").offsetParent?($("gwLook").getBoundingClientRect().height+6):0, hh=document.querySelector(".gw-hints"), hintH=(hh&&hh.offsetParent)?hh.getBoundingClientRect().height+Math.round(rem*.4)+6:0;
    var side=tv?Math.round(rem*25):(vh<=500?228:372), availW=vw-padX-side-Math.round(rem), availH=vh-top-padY-capH-lookH-hintH-(tv?8:10);
    var byW=Math.floor((availW-pad-(cols-1)*gap)/cols), byH=Math.floor((((availH-pad)/rows)-nameH-gap)/1.2);
    fw=clamp(Math.min(byW,byH),tv?60:52,tv?200:140);
  }
  play.style.setProperty("--fw",fw+"px"); play.style.setProperty("--fg",gap+"px"); play.style.setProperty("--cols",String(cols));
  ui.fw=fw; ui.cols=cols;
  if(tv){   /* the TV never scrolls: if the right column is taller than the screen, drop the history first, then the key hints */
    var de=document.documentElement; play.classList.remove("is-tight"); play.classList.remove("is-tight2");
    if(de.scrollHeight>window.innerHeight+1){ play.classList.add("is-tight"); if(de.scrollHeight>window.innerHeight+1) play.classList.add("is-tight2"); }
  }
}

/* ================= input ================= */
function afterPick(focusGo){ sync(); if(onTV()&&focusGo) focusTV($("gwGo")); }
function onFace(id){
  if(!G||setupShown()||busy&&!ui.live) { }
  if(!G||setupShown()) return;
  if(ui.mode==="play"&&ui.live&&S&&!busy){
    var was=S.pick, wasG=S.guess, ok=PB.tapFace(S,id); ui.look=id;
    sfx(ok?"tick":"bump"); sync();
    if(onTV()&&ok&&(S.mode==="pick"||(S.mode==="ask"&&S.sub==="guess"))&&(S.pick!==was||S.guess!==wasG)) focusTV($("gwGo"));
    return;
  }
  ui.look=id; sfx("tick"); sync();
}
/* a mouse: hovering a face reads out what it looks like (and the face lifts, see the CSS) */
$("gwFaces").addEventListener("mouseover",function(e){ var b=e.target&&e.target.closest?e.target.closest(".gw-c"):null; if(!b||!G||setupShown()) return; var id=+b.getAttribute("data-id"); if(ui.hover===id) return; ui.hover=id; var l=$("gwLook"); if(l&&FC) l.textContent=nameOf(id)+": "+FC.describe(id); });
$("gwFaces").addEventListener("mouseleave",function(){ if(ui.hover==null) return; ui.hover=null; if(G&&!setupShown()&&!busy) sync(); });
$("gwFaces").addEventListener("click",function(e){ var b=e.target&&e.target.closest?e.target.closest(".gw-c"):null; if(b) onFace(+b.getAttribute("data-id")); });
function liveS(){ return ui.mode==="play"&&ui.live&&S&&!busy&&!setupShown(); }
$("gwTabAsk").addEventListener("click",function(){ if(!liveS()) return; PB.setSub(S,"ask"); sfx("tick"); sync(); });
$("gwTabGuess").addEventListener("click",function(){ if(!liveS()) return; PB.setSub(S,"guess"); sfx("tick"); sync(); });
$("gwMenu").addEventListener("click",function(e){
  if(!liveS()) return;
  var t=e.target, b;
  if((b=t.closest(".gw-opt[data-attr]"))){
    var vs=b.getAttribute("data-val"), val=vs==="true"?true:vs==="false"?false:vs, ok=PB.chooseQ(S,b.getAttribute("data-attr"),val);
    sfx(ok?"tick":"bump"); sync();
    if(onTV()&&ok&&PB.questionOf(S)) focusTV($("gwGo"));
    return;
  }
  if((b=t.closest("[data-grp]"))){ PB.setGroup(S,b.getAttribute("data-grp")); sfx("tick"); sync(); return; }
  if((b=t.closest("[data-mode]"))){ PB.setPairMode(S,b.getAttribute("data-mode")==="pair"); sfx("tick"); sync(); return; }
  if((b=t.closest("[data-op]"))){ PB.setOp(S,b.getAttribute("data-op")); sfx("tick"); sync(); return; }
  if((b=t.closest("[data-slot]"))){ PB.clearSlot(S,b.getAttribute("data-slot")); sfx("tick"); sync(); return; }
});
$("gwSug").addEventListener("click",function(){ if(!liveS()) return; PB.suggest(S); sfx("tick"); sync(); focusTV($("gwGo")); });
$("gwClr").addEventListener("click",function(){ if(!liveS()) return; PB.clearFlips(S); sfx("click"); sync(); });
$("gwAlt").addEventListener("click",function(){ if(!liveS()) return; S.confirm=false; sfx("click"); sync(); });
function endTurn(){
  if(!G||ui.mode!=="play"||!ui.hold||busy) return;
  ui.hold=false; ui.seat=-1; ui.mode="none"; S=null; clearPlay(); drive();
}
function nextGame(){ var r=ui.nextRes; if(!r) return; ui.nextRes=null; sfx("turn"); r(); }
$("gwGo").addEventListener("click",function(){
  if(setupShown()) return;
  var m=ui.mode;
  if(m==="play"){
    if(ui.hold){ endTurn(); return; }
    if(!liveS()) return;
    var mv=PB.press(S);
    if(mv){ mv.s=ui.seat; act(mv); }
    else { sfx("tick"); sync(); focusTV($("gwGo")); }
  }
  else if(m==="watch"){ ui.skip=true; sfx("click"); }
  else if(m==="between") nextGame();
  else if(m==="over") $("winAgain").click();
});
$("gwGo2").addEventListener("click",function(){
  var m=ui.mode;
  if(m==="watch"){ ui.fast=!ui.fast; sfx("click"); paintDock(); }
  else if(m==="between"||m==="over") $("menuBtn").click();
});
/* a window with a keyboard: arrows move between the faces, Escape steps back; Enter and Space press the focused button */
window.addEventListener("keydown",function(e){
  if(!G||setupShown()||modalOpen()||e.ctrlKey||e.metaKey||e.altKey||onTV()) return;
  var t=document.activeElement, tag=t&&t.tagName;
  if(tag==="INPUT"||tag==="SELECT"||tag==="TEXTAREA") return;
  var k=e.key;
  if(k==="Escape"){ if(ui.mode==="play"&&ui.live&&S&&PB.hasChoice(S)){ e.preventDefault(); stepBackLocal(); } return; }
  var dr=k==="ArrowDown"?1:k==="ArrowUp"?-1:0, dc=k==="ArrowRight"?1:k==="ArrowLeft"?-1:0;
  if((dr||dc)&&t&&t.classList&&t.classList.contains("gw-c")){
    var ids=SC.cast, i=ids.indexOf(+t.getAttribute("data-id")), cols=ui.cols||6, j=i+dc+dr*cols;
    if(j>=0&&j<ids.length){ e.preventDefault(); var el=$("gwFaces")._els&&$("gwFaces")._els[ids[j]]; if(el) el.focus({preventScroll:false}); }
  }
},true);
function stepBackLocal(){
  if(ui.mode==="play"&&ui.live&&S&&PB.hasChoice(S)){ var r=PB.stepBack(S); if(r){ sfx("click"); sync(); return r; } }
  return false;
}
function backStep(){
  if(!setupShown()){
    if(modalOpen()) return false;
    var r=stepBackLocal(); if(r) return r;
    $("menuBtn").click(); return "menu";
  }
  if(G&&$("resumeBtn").style.display!=="none"){ $("resumeBtn").click(); return "resume"; }
  return false;
}
function fpOpen(){ var B=BG(); return !!(B&&B.firstPlayer&&B.firstPlayer.isOpen&&B.firstPlayer.isOpen()); }
function modalOpen(){
  var B=BG(); if(fpOpen()) return true;
  if(B&&B.win&&B.win.isOpen&&B.win.isOpen()) return true;
  if(B&&B.sheet&&B.sheet.top&&B.sheet.top()) return true;
  if(window.Sound&&Sound.panelOpen&&Sound.panelOpen()) return true;
  return false;
}
document.addEventListener("bgui:firstplayer",function(e){ if(e.detail&&e.detail.open===false) ui.fpClosedAt=Date.now(); });
document.addEventListener("click",function(e){   // the OK / tap that closes a show must not also press the control that gets the focus under it
  if(!ui.fpClosedAt||Date.now()-ui.fpClosedAt>450) return;
  var t=e.target&&e.target.closest?e.target.closest("#menuBtn, #homeBtn, #gwGo, #gwGo2, #gwPassGo, .gw-c, .gw-opt"):null;
  if(t){ e.preventDefault(); e.stopPropagation(); }
},true);
document.addEventListener("keydown",function(e){
  var B=BG(); if(!B||!B.win||!B.win.isOpen||!B.win.isOpen()) return;
  if(e.key==="Escape"||e.key==="GoBack"||e.key==="BrowserBack"||e.keyCode===27||e.keyCode===4){ e.preventDefault(); closeWin(); }
});

/* ================= the computers ================= */
function clearCpu(){ cpuTok++; cpuKey=""; ui.thinking=-1; }
function pickCpu(s){
  var m=null;
  try{ if(BR&&BR.decide) m=BR.decide(G,s); }catch(e){ m=null; }
  if(!m||!m.t||!E.moveOk(G,m)) m=E.defaultMove(G,s,{plain:true});
  return m;
}
async function whilePaused(my,tok){ while(alive(my)&&tok===cpuTok&&setupShown()) await sleep(200); }
async function cpuTurn(my,s){
  var key=gen+":"+G.ply+":"+s;
  if(cpuKey===key) return; cpuKey=key; var tok=++cpuTok;
  var f=speedFactor(), tf=1; try{ if(BR&&BR.think) tf=BR.think(G,s)||1; }catch(e){ tf=1; }
  ui.thinking=s; ui.live=false; ui.hold=false; S=null; ui.say=null;
  var nh=nHumans(); if(nh===1){ ui.seat=humanSeats()[0]; ui.mode="play"; } else ui.mode="watch";
  $("gwPass").hidden=true; sync();
  await sleep(Math.round(220*f));
  if(tok!==cpuTok||!alive(my)) return;
  await whilePaused(my,tok); if(tok!==cpuTok||!alive(my)) return;
  var t0=now(), m=pickCpu(s), dt=now()-t0;
  PAD.think.n++; PAD.think.max=Math.max(PAD.think.max,dt); PAD.think.ms.push(Math.round(dt)); if(PAD.think.ms.length>400) PAD.think.ms.shift();
  await sleep(Math.round(700*tf*f)-dt-Math.round(220*f));
  await whilePaused(my,tok);
  if(tok!==cpuTok||!alive(my)) return;
  ui.thinking=-1; cpuKey="";
  act(m);
}

/* ================= the drive ================= */
function drive(){
  clearTimeout(timer);
  if(!G||busy||ui.intro||fpOpen()){ if(G&&!busy&&!ui.intro) paintAll(); return; }
  var my=gen;
  if(G.over){ finishGame(); return; }
  if(setupShown()){ timer=setTimeout(function(){ if(my===gen) drive(); },300); barTitle(); return; }
  if(ui.introDone!==gen){ intro(my); return; }
  var nh=nHumans();
  if(G.ph==="pick"){ var cp=E.need(G).filter(function(x){ return !isHuman(x); }); if(cp.length){ driveCpuPick(my,cp); return; } }
  var s=E.turnOf(G); if(s<0) return;
  if(nh===0){ ui.mode="watch"; ui.live=false; cpuTurn(my,s); return; }
  if(isHuman(s)){
    if(nh===2&&ui.seat!==s){ toPass(s,G.ph==="pick"?"pick":"turn"); focusTV($("gwPassGo")); return; }
    if(nh===1) ui.seat=s;
    var key=G.ply+":"+s+":"+G.ph;
    if(!(ui.mode==="play"&&ui.turnKey===key&&ui.live)) enterTurn(s);
    paintAll(); focusTV(mainControl()); return;
  }
  cpuTurn(my,s);
}
async function driveCpuPick(my,cpus){
  busy=true;
  try{
    if(nHumans()===0){ ui.mode="watch"; ui.live=false; sync(); await sleep(dl(500)); }
    for(var i=0;i<cpus.length;i++){ if(!alive(my)) return; var m=pickCpu(cpus[i]), r=E.apply(G,m); if(!r.ok) continue; PB.stepsFor(r.ev,SC).forEach(function(st){ PB.applyStep(D,st,SC); }); }
  }catch(e){ try{ console.error(e); }catch(x){} }
  if(!alive(my)) return;
  viewC.k=""; busy=false; save(); verify("cpu-pick"); drive();
}
function coinShow(f){
  var B=BG();
  var rounds=f.rounds.map(function(r){ var vals={}; r.who.forEach(function(x,i){ vals[x]=r.vals[i]; }); return {who:r.who.slice(),vals:vals,top:r.who.filter(function(x,i){ return r.vals[i]===r.top; })}; });
  return B.firstPlayer({mode:"flip",layout:"peek",eyebrow:"Who asks first?",title:"Flip a coin for the first question",
    players:G.players.map(function(p,s){ return {name:p.name,seat:s+1,token:initials(p.name)}; }),rounds:rounds,winner:f.winner,
    face:function(v){ return '<span class="gw-coin">'+(v===2?"Heads":"Tails")+"</span>"; },label:function(v){ return v===2?"Heads asks first":"Tails"; },
    result:function(w){ return {title:nm(w)+V(w," ask first"," asks first"),sub:f.why}; }});
}
async function intro(my){
  ui.intro=true; await sleep(30);
  if(!alive(my)) return;
  var f=E.firstPlayer(G), B=BG();
  if(f.mode==="coin"&&B&&B.firstPlayer&&luxe()){
    if(nHumans()===2&&ui.mode!=="pass"){ clearPlay(); }
    try{ await coinShow(f); }catch(e){}
    if(!alive(my)) return;
  }
  ui.intro=false; ui.introDone=gen;
  sync(); drive();
}

/* ================= a move: the engine, then the steps one by one ================= */
function verify(tag){
  try{
    var diff=PB.pubDiff(D,PB.publicOf(E.snapshot(G,-1))), bad=E.check(G);
    if(diff.length||bad.length){ mism.n++; if(mism.log.length<12) mism.log.push(tag+": "+(diff[0]||bad[0])); }
  }catch(e){ mism.n++; mism.log.push(tag+": "+e.message); }
}
function waitNext(my){
  return new Promise(function(res){
    ui.nextRes=res;
    if(nHumans()===0) setTimeout(function(){ if(ui.nextRes===res&&alive(my)){ ui.nextRes=null; res(); } },dl(2400));
    else if(ui.skip) setTimeout(function(){ if(ui.nextRes===res){ ui.nextRes=null; res(); } },30);
  });
}
async function playSteps(steps,my,m,cpuLine){
  var me=viewer(), nh=nHumans(), hasNew=steps.some(function(x){ return x.k==="newgame"; }), i, st, yes, line;
  for(i=0;i<steps.length;i++){
    if(my!==gen) return;
    st=steps[i];
    if(st.k==="picked"){ PB.applyStep(D,st,SC); }
    else if(st.k==="ask"){
      yes=!!st.a;
      var mine=nh===2||(nh===1&&st.s===me), tag=cpuLine&&cpuLine.s===st.s&&cpuLine.text?"“"+cpuLine.text+"”":"";
      if(mine){
        PB.applyStep(D,st,SC);
        ui.say={head:PB.answerWords(st.q,yes),sub:"Your question: "+st.t,k:yes?"yes":"no",fresh:1}; sfx(yes?"bell":"bump"); sync(); await sleep(dl(nh===2?150:300));
      } else if(nh===0){
        ui.say={head:nm(st.s)+" asks: "+st.t,sub:"",k:"info"}; sync(); await sleep(dl(650));
        PB.applyStep(D,st,SC);
        ui.say={head:"Answer: "+(yes?"YES":"NO"),sub:nm(st.s)+" asked: "+st.t+(tag?" "+tag:""),k:yes?"yes":"no",fresh:1}; sfx(yes?"bell":"bump"); sync(); await sleep(dl(800));
      } else {
        ui.say={head:nm(st.s)+" asks: "+st.t,sub:"You answer…",k:"info"}; sync(); await sleep(dl(800));
        PB.applyStep(D,st,SC);
        ui.say={head:"You answer: "+(yes?"YES":"NO"),sub:nm(st.s)+" asked: "+st.t+(tag?" "+tag:""),k:yes?"yes":"no",fresh:1}; sfx(yes?"bell":"bump"); sync(); await sleep(dl(1000));
      }
    }
    else if(st.k==="flip"){
      if(st.auto){ ui.say={head:(nh===1&&st.s===me?"The faces it rules out flip down":nm(st.s)+"'s faces flip down"),sub:"",k:"info"}; sfx("tick"); sync(); await sleep(dl(nh===0?250:450)); }
      else if(!isHuman(st.s)){ ui.say={head:nm(st.s)+" flips down some faces",sub:"",k:"info"}; sync(); await sleep(dl(nh===0?250:500)); }
    }
    else if(st.k==="guess"){
      ui.lastGuess=st.id;
      var gh=youish(st.s)?"You guess ":nm(st.s)+" guesses ";
      ui.say={head:gh+nameOf(st.id)+"…",sub:"",k:"info"}; sync(); await sleep(dl(900));
      ui.say={head:(youish(st.s)?"You guessed ":nm(st.s)+" guessed ")+nameOf(st.id)+": "+(st.ok?"right!":"wrong."),sub:"",k:st.ok?"yes":"no",fresh:1}; sfx(st.ok?"win":"bump"); sync(); await sleep(dl(700));
    }
    else if(st.k==="wrong"){ PB.applyStep(D,st,SC); sync(); }
    else if(st.k==="skip"){
      PB.applyStep(D,st,SC); ui.say={head:nm(st.s)+(youish(st.s)?" miss":" misses")+" a turn",sub:"",k:"info"}; sync(); await sleep(dl(700));
    }
    else if(st.k==="game"){
      PB.applyStep(D,st,SC);
      if(hasNew){
        ui.btw={n:st.n,winner:st.winner,why:st.why,secrets:st.secrets.slice(),tot:st.tot.slice()};
        ui.mode="between"; ui.live=false; ui.hold=false; S=null; ui.say=null;
        sfx(isHuman(st.winner)||nh===0?"win":"lose"); sync(); focusTV($("gwGo"));
        await waitNext(my);
        if(my!==gen) return;
        ui.btw=null;
      }
    }
    else if(st.k==="newgame"){ PB.applyStep(D,st,SC); ui.mode="none"; ui.seat=nh===2?-1:ui.seat; ui.say=null; clearPlay(); }
    else if(st.k==="over"){ PB.applyStep(D,st,SC); }
    else if(st.k==="turn"){ /* the next screen is chosen by drive() */ }
  }
  line=null; void line;
}
async function act(m){
  if(!G||busy||G.over) return false;
  var my=gen, human=isHuman(m.s), nh=nHumans(), t0=now();
  busy=true; clearTimeout(timer); clearCpu();
  var r=E.apply(G,m);
  if(!r.ok){
    busy=false;
    if(!human){ var d=E.defaultMove(G,m.s,{plain:true}); if(d&&JSON.stringify(d)!==JSON.stringify(m)) return act(d); }
    else { toast(r.msg||"That is not allowed"); sfx("bump"); }
    drive(); return false;
  }
  var ev=r.ev, steps=PB.stepsFor(ev,SC), cpuLine=null;
  try{ cpuLine=BR&&BR.react?BR.react(G,ev):null; }catch(e){ cpuLine=null; }
  if(human){ ui.live=false; S=null; }
  save();
  try{ await playSteps(steps,my,m,cpuLine); }catch(err){ try{ console.error(err); }catch(x){} }
  if(my!==gen) return true;
  verify(m.t);
  viewC.k="";
  busy=false;
  PAD.lastAct=Math.round(now()-t0);
  if(G.over){ sync(); finishGame(); return true; }
  if(human&&nh===2){
    var nx=E.turnOf(G);
    if(m.t==="pick"){ ui.seat=-1; ui.mode="none"; clearPlay(); }
    else if(m.t==="flip"){ if(nx!==m.s){ ui.seat=-1; ui.mode="none"; clearPlay(); } }
    else if(nx!==m.s&&ui.mode==="play"){ ui.hold=true; ui.live=false; sync(); focusTV($("gwGo")); return true; }   // the asker reads the answer, then End turn
  } else if(human&&nh===1){
    if(m.t==="ask"&&G.ph!=="flip"){ await sleep(dl(900)); if(my!==gen) return true; }
    else if(m.t==="guess"){ await sleep(dl(700)); if(my!==gen) return true; }
  } else if(!human){ await sleep(dl(nh===0?220:400)); if(my!==gen) return true; }
  sync(); if(ui.needFit) fit(); drive(); return true;
}

/* ================= the end: Victory with real numbers ================= */
/* ================= the record book (records.js): ONE row when a game ends; never on Quit / New game / Menu ================= */
/* gid = ui.rid: a new id when a game starts or a saved game is loaded (a finished game is never loaded, and the finish guard runs once per game), so one game never records twice */
function recId(){ return GAME+"-"+Date.now()+"-"+Math.random().toString(36).slice(2,6); }
function recordGame(){
  try{
    if(!window.Records||!G||!G.over||!ui.rid) return;
    var rows=E.standings(G), hum=0;
    var pl=function(n,w){ return n+" "+w+(n===1?"":"s"); }, ser=G.o.version==="championship";
    G.players.forEach(function(p){ if(p.human) hum++; });
    var win=function(r){ return r.win; };
    Records.add({game:GAME, ver:G.o.version, vname:versionOf(G.o.version).name+(cfg.over&&Object.keys(cfg.over).length?" \u00b7 custom rules":""), mode:hum>1?"hot":"solo", gid:ui.rid, mins:Math.round(playMs()/60000),
      players:rows.map(function(r,i){ var p=G.players[r.s], k=p.human?null:(p.skill||G.skill||"normal");
        return {name:r.name, cpu:!p.human, skill:k==="medium"?"normal":k, place:win(r)?1:i+1, text:(r.win?"Wins":"Did not find it")+(ser?" \u00b7 "+r.wins+" games":"")+" \u00b7 "+pl(r.asked,"question")}; })});
  }catch(e){}
}
function finishGame(){
  if(ui.finished===gen) return; ui.finished=gen; recordGame();
  try{ if(BR&&BR.finish) BR.finish(G); }catch(e){}
  Saves.del(GAME,"auto"); clockOff(); clearCpu(); releaseNext();
  var hw=G.winner>=0&&isHuman(G.winner), nh=nHumans(), w=G.winner;
  ui.mode="over"; ui.hold=false; ui.live=false; S=null; ui.btw=null;
  ui.say={head:nm(w)+V(w," win"," wins")+(G.o.version==="championship"?" the series":" the game"),sub:"Both secret persons are shown.",k:"win"};
  sfx(hw||!nh?"win":"lose");
  $("gwPass").hidden=true; paintAll();
  var my=gen; setTimeout(function(){ if(my!==gen||!G||!G.over) return; if(setupShown()){ menuResult(); return; } openWin(); },dl(1300));
}
function openWin(){
  var B=BG(); if(!B||!B.win||!G||!G.over||!luxe()) return;
  ui.winShown=gen; ui.result=false; clockOff();
  var v=viewNow(-1), w=G.winner, ms=playMs(), min=Math.round(ms/60000), single=nHumans()===1, rows=E.standings(G), sec=v.reveal.secrets, champ=G.o.version==="championship";
  var h=v.hist[v.hist.length-1], why=h?h.why:v.why, gid=v.last&&v.last.t==="guess"?v.last.id:-1;
  $("winEyebrow").textContent=(champ?"Series over":"Game over")+" · "+(min<1?"under a minute":min===1?"1 minute":min+" minutes");
  $("winTitle").textContent=(isHuman(w)&&single)?"Victory":nm(w)+(youish(w)?" win":" wins");
  $("winSub").textContent=(champ?nm(w)+(youish(w)?" win":" wins")+" the series "+Math.max(v.tot[0],v.tot[1])+" to "+Math.min(v.tot[0],v.tot[1])+". ":"")+PB.whyLine(nm,w,why,gid,sec)+".";
  $("winList").innerHTML=[0,1].map(function(s){
    return '<li class="'+(s===w?"is-lead":"")+'" style="--seat:'+SEATCOL[s]+'"><span class="gw-fc">'+esc(poss(s)+" person")+'</span><span class="gw-fb">'+face(sec[s])+'</span><span class="gw-fn">'+esc(nameOf(sec[s]))+"</span></li>"; }).join("");
  $("winFacts").innerHTML="<li>"+esc(nm(0)+" asked "+plural(rows.filter(function(r){ return r.s===0; })[0].asked,"question")+"; "+nm(1)+" asked "+plural(rows.filter(function(r){ return r.s===1; })[0].asked,"question")+".")+"</li>"+(champ?"<li>"+esc(plural(v.hist.length,"game")+" played in the series.")+"</li>":"");
  var wr=rows.filter(function(r){ return r.win; })[0]||rows[0], lr=rows.filter(function(r){ return !r.win; })[0]||rows[1];
  $("winStats").innerHTML='<li class="bg-stat"><b>'+wr.asked+"</b><span>questions "+esc(youish(wr.s)?"you":nm(wr.s))+" asked</span></li><li class=\"bg-stat\"><b>"+lr.asked+"</b><span>questions "+esc(youish(lr.s)?"you":nm(lr.s))+" asked</span></li><li class=\"bg-stat\"><b>"+wr.left+"</b><span>faces left for the winner</span></li>";
  B.win.open($("winBox"),{focus:"#winAgain"}); fitWin(); setTimeout(fitWin,120);
  if(B.celebrate&&(isHuman(w)||!nHumans())) B.celebrate();
  barTitle();
}
function fitWin(){
  var box=$("winBox"), list=$("winList"), card=box&&box.querySelector(".bg-win__card"), i, st=["gw-t1","gw-t2","gw-t3","gw-t4","gw-t5","gw-t6"];
  if(!box||!list||!card) return;
  st.forEach(function(c){ box.classList.remove(c); });
  function over(){ return card.scrollHeight>card.clientHeight+1; }
  for(i=0;i<st.length&&over();i++) box.classList.add(st[i]);
}
function closeWin(){ var B=BG(); if(B&&B.win&&B.win.isOpen&&B.win.isOpen()) B.win.close($("winBox")); }
$("winLook").addEventListener("click",function(){ closeWin(); paintAll(); focusTV($("gwGo")); });
$("winAgain").addEventListener("click",function(){
  closeWin(); Sound.skip();
  var prev=G?{first:G.first,winner:G.winner}:null;
  startGame(prev); showSetup(false); armBack(); drive();
});
$("winMenu").addEventListener("click",function(){ closeWin(); $("menuBtn").click(); });

/* ================= the clock, resize, boot ================= */
setInterval(function(){ if(!G||G.over||setupShown()||busy) return; if((++PAD.frames)%5===0) save(); },1000);
document.addEventListener("visibilitychange",function(){ if(document.hidden) clockOff(); else clockOn(); });
var rsz=0;
function relayoutSoon(){ clearTimeout(rsz); rsz=setTimeout(function(){ if(G&&!setupShown()&&!busy) paintAll(); else ui.needFit=true; var B=BG(); if(B&&B.win&&B.win.isOpen&&B.win.isOpen()) fitWin(); },80); }
window.addEventListener("resize",relayoutSoon);
if(window.ResizeObserver){ new ResizeObserver(function(){ if(G&&!setupShown()&&!$("gwPlay").hidden){ clearTimeout(rsz); rsz=setTimeout(function(){ fit(); },60); } }).observe($("gwPlay")); }

document.addEventListener("DOMContentLoaded",function(){
  register();
  mountNames(); drawSeats();
  var B=BG();
  if(B&&B.stage) B.stage(GAME,{frames:"#gwFaces"}); else Skins.apply(GAME);
  if(B&&B.back) B.back.on(backStep);
  else window.__tvBack=function(){
    if(window.Sound&&Sound.panelOpen&&Sound.panelOpen()){ Sound.closePanel(); return "panel"; }
    var r=backStep(); if(r) return r;
    location.href=$("homeBtn").getAttribute("href"); return "hub";
  };
  measureBar();
  if(!B||!B.effects) return;
  document.documentElement.classList.add("gw-luxe");
  if(B.icon) document.querySelectorAll("[data-icon]").forEach(function(el){ if(!el.querySelector("svg")) el.insertAdjacentHTML("afterbegin",B.icon(el.getAttribute("data-icon"))); });
  var hub=hubHref(); ["homeBtn","backHub","winHome"].forEach(function(id){ var a=$(id); if(a) a.setAttribute("href",hub); });
  saveBar.refresh(); deviceCopy();
  if(ui.cont&&!G) focusTV($("resumeBtn"));
  document.addEventListener("bgui:tv",function(){ deviceCopy(); syncStart(); if(G&&!setupShown()&&!busy) paintAll(); });
});

buildMenu();
Sound.mountButton(); Sound.music(GAME);
deviceCopy(); drawSetup(); saveBar.refresh(); showSetup(true); contOffer();
if("serviceWorker" in navigator){ navigator.serviceWorker.register("sw.js").catch(function(){}); }
/* tests only: the page's own state and a way to set up positions (the engine's _setSecrets keeps its invariants) */
window.__guesswho={get G(){ return G; },get D(){ return D; },get S(){ return S; },cfg:cfg,act:act,drive:drive,startGame:startGame,
  sync:function(){ if(!busy) sync(); },
  rig:function(a,b,o){ if(!G||busy) return false; try{ E._setSecrets(G,[a,b],o||{}); }catch(e){ PAD.rigError=String(e&&e.message||e); return false; } viewC.k=""; D=PB.publicOf(E.snapshot(G,-1)); sync(); return true; },
  reenter:function(){ var s=viewer(); if(!G||s<0||ui.mode!=="play"||busy) return false; viewC.k=""; enterTurn(s); paintAll(); return true; },
  mismatches:function(){ return mism.n; },mismatchLog:function(){ return mism.log; },think:PAD.think,pad:PAD,
  view:function(seat){ return PB.viewOf(E.snapshot(G,seat)); },
  state:function(){ return {mode:ui.mode,seat:ui.seat,viewer:viewer(),busy:busy,intro:ui.intro,gen:gen,hold:ui.hold,live:ui.live,thinking:ui.thinking,winShown:ui.winShown,finished:ui.finished,ph:G?G.ph:"",over:G?G.over:false,cur:G?G.cur:-1,ply:G?G.ply:0,turns:G?G.turns:0,gn:G?G.gn:0,
    fw:ui.fw,cols:ui.cols,fast:ui.fast,skip:ui.skip,say:ui.say,btw:ui.btw,pending:!!ui.nextRes,
    sm:S?S.mode:"",sub:S?S.sub:"",pick:S?S.pick:null,guess:S?S.guess:null,confirm:S?S.confirm:false,flips:S?S.flips.slice():null,q:S?PB.questionOf(S):null,grp:S?S.grp:""}; }};
})();
