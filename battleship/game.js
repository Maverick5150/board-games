/* BATTLESHIP - the page controller: setup, hiding a fleet, aiming, the computer's turns, the pass-the-device screens, the fleets' reveal, saves, TV and Victory.
   The rules live in engine.js (pure: no DOM, no clock), the computers in brain.js, the words, the two input machines and the chart drawing in board.js; this file drives and shows them.
   - HIDDEN INFORMATION. Everything on screen is drawn from board.js viewOf(E.snapshot(G, seat)) (the seat's own ships and the public results) and from D, the PUBLIC display state that is
     replayed from the engine's events one shot at a time (so the shots appear in order, with a pause). G.fleet / G.sd / G.rs are never read here. A pass-the-device screen has NO chart and
     NO ship in its DOM (clearPlay empties them), and the hidden side's fleet is never put in the DOM before the game is over.
   - One person against a computer: the computer hides its fleet at once, silently; the person's screen stays up all game (no pass screen). Two people: a pass screen comes before each
     placement and each turn, and after a shot is answered the shooter sees the answer, taps End turn, and only then does the pass screen come. Two computers: a watch-only demo.
   - act(m) applies a move to the engine, saves, plays the engine's events one by one onto D, checks D equals the engine's public state, repaints and drives on. */
(function(){
"use strict";
var BS=window.Battleship, E=BS.Engine, BR=BS.Brain, PB=BS.Board;
var $=function(id){ return document.getElementById(id); };
var GAME="battleship", SEATCOL=["#eec21b","#a65bd6"];
function turbo(){ var t=+window.__bsTurbo; return t>0?t:1; }                      // tests only: scales every animation and pause
function speedFactor(){ var f=({slow:1.75,fast:0.5})[window.bgGameSpeed]||1; if(ui.skip) f*=0.02; else if(ui.fast) f*=0.35; return f*turbo(); }
function dl(ms){ return Math.round(ms*speedFactor()); }                          // a pause
function sleep(ms){ return new Promise(function(r){ setTimeout(r,Math.max(0,ms)); }); }
function normSpeed(v){ return v==="slow"||v==="fast"?v:"medium"; }
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function BG(){ return window.BGUI||null; }
function luxe(){ var B=BG(); return !!(B&&B.sheet&&B.effects&&document.documentElement.classList.contains("bs-luxe")); }
function onTV(){ return document.documentElement.hasAttribute("data-tv"); }
/* words for the TV: the same sentences say "press OK" instead of "tap" */
var TVW=[["Tap when ready","Press OK when ready"],["tap a square to aim","choose a square to aim"],["Tap a square on the chart","Move to a square, press OK"],["Tap another square.","Move to another square."],["Tap to place it.","Press OK to place it."],["Tap a square for the","Move to a square for the"],["or tap a ship to move it","or press OK on a ship to move it"],["Tap a chosen square to take it back.","Press OK on a chosen square to take it back."]];
function W(s){ if(!s||!onTV()) return s; for(var i=0;i<TVW.length;i++) s=s.split(TVW[i][0]).join(TVW[i][1]); return s; }
function icon(n){ var B=BG(); return B&&B.icon?B.icon(n):""; }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function plural(n,w){ return n+" "+w+(n===1?"":"s"); }
function now(){ return (window.performance&&performance.now)?performance.now():Date.now(); }
function initials(name){ var t=String(name||"").trim(); return t?t.charAt(0).toUpperCase():"?"; }
var cn=PB.cn;

/* ================= registration: the seal glyph and the music ================= */
var GLYPHS={
  navyship:'<path d="M2.5 14.5h19l-2.8 4.2H5.3z"/><path d="M7.5 14.5v-3.7h5.2v3.7"/><path d="M10 10.8V7.2h1.8"/><path d="M16.2 14.5v-1.7h2.2"/><path d="M18.4 12.8l2.7-1.3"/><path d="M2.5 21.3c1.6-1.3 3.2-1.3 4.75 0s3.2 1.3 4.75 0 3.2-1.3 4.75 0 3.2 1.3 4.75 0"/>'
};
var registered=false;
function register(){
  var B=BG(); if(!B||registered) return; registered=true;
  if(B.icon&&B.icon.add){ Object.keys(GLYPHS).forEach(function(k){ B.icon.add(k,GLYPHS[k]); }); if(B.icon.seal&&B.icon.seal.set) B.icon.seal.set(GAME,"navyship"); }
  if(B.stage&&B.stage.register) B.stage.register(GAME,{motifs:["navyship","flag","star"]});
}
/* the music: a calm, low sea style with its own 10 original song titles (Sound.addStyle, sound.js) */
if(window.Sound&&Sound.addStyle&&!(Sound.hasStyle&&Sound.hasStyle(GAME))){
  Sound.addStyle(GAME,{ scales:["minor","dorian","minor","mixo"], bpm:[76,100], swing:0, sev:false, leadVol:0.085, waves:["sine","triangle","sine"], bassKind:"pulse",
    progs:[[0,5,3,4],[0,3,4,0],[0,4,5,3],[0,2,5,4],[0,5,2,4],[0,3,0,4],[0,6,3,4],[0,4,3,0]],
    bridge:[[3,4,0,0],[5,3,4,4],[2,5,3,4],[3,2,4,0]],
    rhythms:[[1,0,0,1,1,0,1,0],[1,0,1,0,1,0,0,1],[1,1,0,0,1,0,1,0],[1,0,0,1,0,1,1,0]],
    chordSteps:[0,2,4],
    drums:[{kick:[1,0,0,0,0,0,1,0],snare:[0,0,0,0,1,0,0,0],sv:0.05,hat:[0,0,1,0,0,0,1,0],hv:0.025},{kick:[1,0,0,1,0,0,0,0],snare:[0,0,1,0,0,0,1,0],sv:0.05,hat:[1,0,1,0,1,0,1,0],hv:0.02}],
    titles:["Fog on the Grid","Call the Shot","Silent Running","Row C, Column Seven","Depth Charge Waltz","Sonar Sweep","Hit and Sink","Harbor Lights at Dusk","Salvo at Dawn","Calm Water"] },
    {wave:"sine",reg:-1});
}

/* ================= state ================= */
var ROLES=["person","cpu"], SKILLS=["easy","medium","hard","expert"], SKILLNAME={easy:"Easy",medium:"Medium",hard:"Hard",expert:"Expert"};
var cfg={version:"classic",over:{},roles:["person","cpu"],skills:["medium","medium"],speed:"medium"};
var G=null, D=null, SC=null, gen=0, timer=null, busy=false, cpuTok=0, cpuKey="", P=null, F=null, viewC={k:"",gen:-1,v:null};
var ui={mode:"none",seat:-1,passSeat:-1,passWhy:"",hold:false,live:false,say:null,rulesOpen:false,cont:false,result:false,winShown:-1,finished:-1,intro:false,introDone:-1,
  skip:false,fast:false,thinking:-1,lastCells:[[],[]],lastShots:[],log:[],fpClosedAt:0,big:0,small:-1,fireKey:"",placeSeat:-1,pop:null,needFit:false,why:""};
var stats={ms:0}, clock0=0, mism={n:0,log:[]}, PAD={think:{n:0,max:0,ms:[]},stall:0,frames:0}, calibrated=false;

function cleanOver(){ var o={}, k; for(k in cfg.over) o[k]=cfg.over[k]; return E.versionOpts(cfg.version,o); }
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

/* ================= names and seats (setup) ================= */
var nameUI=null;
function fixRoles(){ var i; for(i=0;i<2;i++){ if(ROLES.indexOf(cfg.roles[i])<0) cfg.roles[i]=i?"cpu":"person"; if(SKILLS.indexOf(cfg.skills[i])<0) cfg.skills[i]="medium"; } }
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
var VDESC={classic:"One shot a turn. Each answer is miss, hit, or a sinking. The first to sink the whole enemy fleet wins.",
  salvo:"A volley each turn: as many shots as you have ships afloat, all answered at once. Every ship you lose costs you a shot."};
function drawVersions(){
  var vs=$("versions");
  if(!vs.querySelector(".bg-version")){
    vs.innerHTML=E.VERSIONS.map(function(v){ return '<button type="button" class="bg-version" role="radio" data-value="'+v.id+'" data-v="'+v.id+'" aria-checked="false"><span class="bg-version__title">'+esc(v.name)+'</span><span class="bg-version__meta">'+esc(v.id==="classic"?"one shot a turn":"a volley a turn")+'</span></button>'; }).join("");
    vs.querySelectorAll(".bg-version").forEach(function(d){ d.addEventListener("click",function(){ if(cfg.version!==d.dataset.v){ cfg.version=d.dataset.v; cfg.over={}; } drawSetup(); }); });
  }
  vs.querySelectorAll(".bg-version[data-v]").forEach(function(d){ var on=cfg.version===d.dataset.v; d.classList.toggle("on",on); d.setAttribute("aria-checked",String(on)); });
  var v=versionOf(cfg.version);
  $("versionDesc").innerHTML="<b>"+esc(v.name)+".</b> "+esc(VDESC[v.id]||"");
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
      return '<li class="bs-srow" data-i="'+i+'"><span class="bg-token" data-seat="'+(i+1)+'" aria-hidden="true">'+esc(initials(lab))+'</span><span class="bs-slab">Seat '+(i+1)+"<small>"+esc(cpu?"Computer · "+SKILLNAME[cfg.skills[i]]:lab)+"</small></span>"+
        '<div class="bg-seg bg-seg--text" role="group" aria-label="Seat '+(i+1)+' is">'+ROLES.map(function(x){ var on=r===x; return '<button type="button" data-r="'+x+'" data-fk="r'+i+x+'" class="'+(on?"on":"")+'" aria-pressed="'+on+'">'+(x==="person"?"Person":"Computer")+"</button>"; }).join("")+"</div>"+
        '<label class="bs-skill"'+(cpu?"":" hidden")+"><span>Skill</span><select class=\"bg-select\" data-fk=\"s"+i+'" data-s="'+i+'" aria-label="Seat '+(i+1)+' computer skill">'+SKILLS.map(function(k){ return '<option value="'+k+'"'+(cfg.skills[i]===k?" selected":"")+">"+SKILLNAME[k]+"</option>"; }).join("")+"</select></label></li>";
    }).join("");
    list.querySelectorAll(".bs-srow").forEach(function(li){
      var i=+li.dataset.i;
      li.querySelectorAll("button[data-r]").forEach(function(b){ b.addEventListener("click",function(){ cfg.roles[i]=b.dataset.r; drawSetup(); }); });
      var sel=li.querySelector("select"); if(sel) sel.addEventListener("change",function(){ cfg.skills[i]=sel.value; drawSetup(); });
    });
  });
  $("seatTokens").innerHTML=labels.map(function(x,i){ return '<span class="bg-token" data-seat="'+(i+1)+'" aria-hidden="true">'+esc(initials(x))+"</span>"; }).join("");
  $("seatHead").textContent=nh===0?"Two computers · watch mode":nh===1?"One person against a computer":"Two people share this "+(tv?"TV":"device");
  $("seatNote").textContent=nh===0?"You watch a whole game. Skip or Fast are on the screen.":nh===1?"You hide your fleet on this screen; the computer hides its own at once.":"A pass-the-device screen comes before every placement and every turn, so neither player sees the other's fleet.";
  $("seatDesc").textContent="Two seats. Each is a person or a computer. Two people share this "+(tv?"TV":"device")+" and pass it. Two computers: you watch.";
  syncStart();
}
/* the rows on show: the engine's houseRows without the rows normalize() would undo */
function noopRow(h,o,n){
  if(h[2]!=="bool") return false;
  var key=h[0], a=JSON.parse(JSON.stringify(o)), b=JSON.parse(JSON.stringify(o));
  a[key]=true; b[key]=false; E.normalize(a,n); E.normalize(b,n);
  return a[key]===b[key];
}
function houseList(o){ return E.houseRows(o.version,2,o).filter(function(h){ return !noopRow(h,o,2); }); }
function drawHouse(){
  var o=curOpts(), box=$("houseRules");
  keepFocus(box,"data-k",function(){
    box.innerHTML="";
    houseList(o).forEach(function(h){
      var key=h[0], tag=h[4]?'<span class="bg-tag bg-tag--house">house</span>':'<span class="bg-tag bg-tag--official">official</span>', row, ds=E.HDESC[key]||"";
      if(h[2]==="bool"){
        row=document.createElement("label"); row.className="bg-row";
        row.innerHTML='<span class="bg-row__main"><span class="bg-row__title">'+esc(h[1])+" "+tag+'</span>'+(ds?'<span class="bg-row__desc">'+esc(ds)+"</span>":"")+'</span><input type="checkbox" class="bg-toggle" data-k="'+key+'"'+(o[key]?" checked":"")+">";
        row.querySelector("input").addEventListener("change",function(e){ cfg.over[key]=e.target.checked; drawSetup(); });
      } else {
        row=document.createElement("div"); row.className="bg-row bg-row--static";
        row.innerHTML='<span class="bg-row__main"><span class="bg-row__title">'+esc(h[1])+" "+tag+'</span>'+(ds?'<span class="bg-row__desc">'+esc(ds)+"</span>":"")+'</span><select class="bg-select" data-k="'+key+'" aria-label="'+esc(h[1])+'">'+
          h[3].map(function(c){ return '<option value="'+esc(c[0])+'"'+(String(o[key])===String(c[0])?" selected":"")+">"+esc(String(c[1]))+"</option>"; }).join("")+"</select>";
        row.querySelector("select").addEventListener("change",function(e){ var m=h[3].filter(function(c){ return String(c[0])===e.target.value; })[0]; cfg.over[key]=m?m[0]:e.target.value; drawSetup(); });
      }
      box.appendChild(row);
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
  var o=curOpts(), L=[], salvo=o.version==="salvo", defs=E.shipDefs(o), fl=defs.map(function(d){ return d.name+" "+d.len; }).join(", ");
  L.push("<b>Hide your fleet:</b> on a secret "+o.size+" x "+o.size+" grid place "+defs.length+" ships, each in a straight line ("+fl+")."+(o.touch==="no"?" Ships may not touch.":""));
  L.push(salvo?"<b>Your turn:</b> pick as many squares on the enemy grid as you have ships afloat, then fire the whole volley."+(o.volley==="fixed"?" Here the volley stays the size it started.":" Lose a ship and your volleys get one shot smaller."):"<b>Your turn:</b> pick one square on the enemy grid, then press Fire."+(o.again?" A hit gives you another shot.":""));
  L.push(o.announce==="plain"?"<b>The answer:</b> only hit or miss. A sinking is not announced, so you have to work it out.":o.announce==="named"?"<b>The answer:</b> miss, or hit with the name of the ship you hit. A sinking is announced.":"<b>The answer:</b> miss, hit, or hit and sunk with the ship's name.");
  L.push("<b>To win:</b> sink every ship of the enemy fleet before yours is sunk.");
  $("howList").innerHTML=L.map(function(t){ return "<li>"+t+"</li>"; }).join("");
}
var EXPERT_NOTE="What was measured over thousands of computer games: Easy beats a random shooter, Medium beats Easy about 3 games in 4, Hard beats Medium about 7 in 10. Expert is not measurably stronger than Hard when both hide their ships the same way (about 51% in Classic, 52% in Salvo); its edge in Salvo comes from where it hides its fleet.";
function skillNote(){ $("skillNote").textContent=EXPERT_NOTE; }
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
function subParts(parts){ return parts.map(function(s,i){ return '<span class="bs-nw">'+esc(s)+(i<parts.length-1?" ·":"")+"</span>"; }).join(" "); }
function whoText(){ var nh=humanSeatsCfg().length; return nh===0?"2 computers (watch)":nh===1?"1 person + 1 computer":"2 people, one device"; }
function syncStart(){
  var rb=$("resumeBtn"), sb=$("startBtn"), resumable=rb.style.display!=="none";
  $("startLabel").textContent=resumable?"New game":"Start "+versionOf(cfg.version).name+" Battleship";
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
  if(G&&!G.over) s=(G.ph==="place"?"Hiding the fleets":"Turn "+(G.turns+1))+" · "+versionOf(G.o.version).name;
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
  b.classList.toggle("bs-in-setup",on); b.classList.toggle("bg-app--scene",on); b.classList.toggle("bg-app--felt",!on);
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
  var t=setupShown()?(liveGame()?"Game in progress":(ui.result?"Game over":"New game")):!G?"New game":G.over?"Game over":G.ph==="place"?"Hide your fleet":"Battle · turn "+(G.turns+1);
  if(e.textContent!==t) e.textContent=t;
}
function measureBar(){ var bar=document.querySelector(".bg-topbar"); if(!bar) return; var h=Math.ceil(bar.getBoundingClientRect().height); if(h>0) document.documentElement.style.setProperty("--bs-bar",h+"px"); }

/* ================= saving ================= */
function pack(){ if(!G) return null; return {G:JSON.parse(JSON.stringify(G)),cfg:JSON.parse(JSON.stringify(cfg)),stats:{ms:Math.round(playMs())}}; }
function save(){ if(!G) return; if(G.over){ Saves.del(GAME,"auto"); return; } var pk=pack(); if(pk) Saves.auto(GAME,pk); }
function loadSaved(d){
  if(!d||!d.G||d.G.id!=="battleship"||d.G.v!==E.VER) throw new Error("not a Battleship save");
  var bad=E.check(d.G); if(bad.length) throw new Error("save fails its check: "+bad[0]);
  gen++; clearTimeout(timer); clearCpu(); busy=false;
  G=d.G; applyCfg(d.cfg||{});
  stats={ms:Math.max(0,+((d.stats||{}).ms)||0)}; clock0=0;
  ui.winShown=-1; ui.result=false; ui.finished=-1; ui.rid=G.over?"":recId(); ui.intro=false; ui.say=null; ui.skip=false; ui.fast=false; ui.log=[]; ui.lastCells=[[],[]]; ui.lastShots=[];
  boot(true);
  showSetup(false); drawSetup(); clockOn(); armBack(); calibrate(); drive();
}
function applyCfg(s){
  s=s||{}; cfg.version=versionOf(s.version).id; cfg.over=(s.over&&typeof s.over==="object")?s.over:{};
  cfg.roles=Array.isArray(s.roles)?s.roles.slice(0,2):["person","cpu"]; while(cfg.roles.length<2) cfg.roles.push("cpu");
  cfg.skills=Array.isArray(s.skills)?s.skills.slice(0,2):[]; while(cfg.skills.length<2) cfg.skills.push("medium");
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
  if(G&&!G.over&&nHumans()===2&&ui.mode!=="pass"&&ui.mode!=="none"){   // two people: the board leaves the screen with the menu
    if(ui.hold){ ui.hold=false; ui.seat=-1; ui.mode="none"; clearPlay(); } else toPass(ui.seat,ui.mode==="place"?"place":"fire");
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
  var d=a&&a.data; if(!d||!d.G||d.G.over||d.G.id!=="battleship") return false;
  ui.cont=true; $("resumeBtn").style.display="block"; $("resumeLabel").textContent="Continue";
  $("resumeSub").textContent=(d.G.ph==="place"?"Hiding the fleets":"Turn "+((+d.G.turns||0)+1))+" · "+((d.G.o&&d.G.o.version==="salvo")?"Salvo":"Classic")+(Saves.when&&a.ts?" · "+Saves.when(a.ts):"");
  syncStart(); return true;
}
$("startBtn").addEventListener("click",function(){ Sound.skip(); closeWin(); startGame(null); showSetup(false); armBack(); drive(); });

/* ================= a new game ================= */
function startGame(prev){
  gen++; clearTimeout(timer); clearCpu(); fixRoles(); busy=false;
  var hs=humanSeatsCfg(), hn=(humanNames(hs.length)||[]).slice(), i, players=[], cnm;
  for(i=hn.length;i<hs.length;i++) hn.push(hs.length===1?"You":"Player "+(i+1));
  cnm=cpuNames(2-hs.length,hn);
  var hk=0, ck=0;
  for(i=0;i<2;i++){ var h=cfg.roles[i]==="person"; players.push({name:h?hn[hk++]:cnm[ck++],human:h,skill:h?null:cfg.skills[i],color:i+1}); }
  G=E.newGame(curOpts(),players,null,prev||null);
  stats={ms:0}; clock0=0; ui.winShown=-1; ui.result=false; ui.finished=-1; ui.rid=recId(); ui.intro=false; ui.introDone=-1; ui.say=null; ui.skip=false; ui.fast=false; ui.log=[]; ui.lastCells=[[],[]]; ui.lastShots=[];
  mism={n:0,log:[]}; boot(false); save();
}
/* a game is set: the public display state, the words' context, no screen yet */
function boot(live){
  SC=PB.ctxOf(G.o); D=PB.publicOf(E.snapshot(G,-1)); viewC={k:"",gen:-1,v:null}; P=null; F=null;
  ui.mode="none"; ui.seat=-1; ui.hold=false; ui.live=false; ui.thinking=-1; ui.fireKey=""; ui.placeSeat=-1; ui.big=0; ui.small=-1; clearPlay(); ui.why=G.why||"";
  Sound.music(GAME);
  if(live&&G.ph==="fire"&&ui.introDone!==gen) ui.introDone=gen;   // a loaded game is already past the coin toss
}

/* ================= the views: only what a seat may see ================= */
function viewNow(seat){
  var key=G.ply+"|"+seat+"|"+G.ph+"|"+E.need(G).join(",")+"|"+(G.over?1:0);
  if(viewC.k!==key||viewC.gen!==gen) viewC={k:key,gen:gen,v:PB.viewOf(E.snapshot(G,seat)),};
  return viewC.v;
}
function ownShips(){   // the viewer's own fleet, with its sunk flag from the shots shown so far
  var me=viewer(), v=me>=0?viewNow(me):null, n=SC.size; if(!v||!v.mine||!v.mine.ships) return [];
  return v.mine.ships.map(function(sh){ return {id:sh.id,name:sh.name,len:sh.len,cells:sh.cells,sunkNow:sh.cells.every(function(q){ return D.grids[me][q[0]*n+q[1]]>=2; }),hit:sh.cells.filter(function(q){ return D.grids[me][q[0]*n+q[1]]>=2; }).length}; });
}
function sunkHulls(t){ return D.sunk[t].map(function(x){ return {id:x.ship,cells:x.cells,sunkNow:true}; }); }
function revealShips(t){
  var v=viewNow(-1), n=SC.size; if(!v.fleets) return [];
  return v.fleets[t].map(function(sh){ var hit=sh.cells.filter(function(q){ return D.grids[t][q[0]*n+q[1]]>=2; }).length; return {id:sh.id,name:sh.name,len:sh.len,cells:sh.cells,sunkNow:hit===sh.cells.length,hit:hit}; });
}
function pShips(){
  return P.defs.filter(function(d){ return P.pos[d.id]; }).map(function(d){ var p=P.pos[d.id]; return {id:d.id,cells:E.shipCells(P.size,d.len,p.r,p.c,p.dir).map(function(i){ return [Math.floor(i/P.size),i%P.size]; })}; });
}
function afloatD(t){ return PB.pubAfloat(G.o,SC.ids.length-D.sunk[t].length); }   // -1 = not announced

/* ================= the screens ================= */
function clearPlay(){   // nothing of a board stays in the page while the pass screen (or no screen) is up
  ["bsBoardBox","bsOwnBox","bsFleets","bsLog","bsTray"].forEach(function(id){ var el=$(id); if(el){ el.innerHTML=""; el._k=""; } });
  ["bsBoardBox","bsOwnBox"].forEach(function(id){ var el=$(id); if(el) el._ck=""; });
  $("bsAnsT").textContent=""; $("bsAnsS").textContent=""; $("bsMsg").textContent=""; $("bsRead").textContent=""; $("bsFMsg").textContent=""; $("bsBoardT").textContent=""; $("bsOwnT").textContent=""; $("bsTurnT").textContent="";
}
function toPass(seat,why){   // the pass screen for a seat: the board is cleared out of the page first
  ui.mode="pass"; ui.passSeat=seat; ui.passWhy=why; ui.seat=-1; ui.hold=false; ui.live=false; P=null; F=null; ui.fireKey=""; ui.placeSeat=-1;
  clearPlay(); paintPass(); sync(); barTitle();
}
function paintPass(){
  if(!G||ui.passSeat<0) return;
  var s=ui.passSeat, who=nm(s), place=ui.passWhy==="place";
  $("bsPass").hidden=false; $("bsPlay").hidden=true;
  $("bsPassTok").setAttribute("data-seat",String(s+1)); $("bsPassTok").textContent=initials(who);
  $("bsPassE").textContent=place?"Hide your fleet":"Your turn to fire";
  $("bsPassT").textContent="Pass the device to "+who;
  $("bsPassS").textContent=W(place?who+" hides a fleet next. Nobody else should look at the screen. Tap when ready.":who+" fires next. The device may only be shown to "+who+". Tap when ready.");
  $("bsPassGo").textContent=W(place?"Tap when ready: hide my fleet":"Tap when ready: show my board");
}
$("bsPassGo").addEventListener("click",function(){
  if(!G||ui.mode!=="pass") return;
  var s=ui.passSeat; sfx("turn");
  if(ui.passWhy==="place") enterPlace(s); else enterFire(s);
  paintAll(); focusTV(mainControl());
});
function enterPlace(s){
  ui.mode="place"; ui.seat=s; ui.placeSeat=s; ui.hold=false; ui.live=true; ui.say=null; P=PB.newPlace(viewNow(s)); F=null; ui.fireKey=""; ui.thinking=-1;
  $("bsPass").hidden=true; $("bsPlay").hidden=false; ui.needFit=true;
}
function enterFire(s){
  ui.mode="fire"; ui.seat=s; ui.hold=false; ui.live=true; P=null; F=PB.newFire(viewNow(s)); ui.fireKey=G.ply+":"+s; ui.thinking=-1;
  $("bsPass").hidden=true; $("bsPlay").hidden=false; ui.needFit=true;
}
function mainControl(){
  if(ui.mode==="pass") return $("bsPassGo");
  if(ui.mode==="place") return document.querySelector("#bsTray .bs-ship:not(.is-placed)")||$("bsGo");
  if(ui.mode==="fire"&&ui.live&&F){ var r=F.cur?F.cur.r:Math.floor(SC.size/2), c=F.cur?F.cur.c:Math.floor(SC.size/2); return document.querySelector('#bsBoardBox .bs-c[data-r="'+r+'"][data-c="'+c+'"]')||$("bsGo"); }
  return $("bsGo");
}

/* ----- painting ----- */
function seatsShown(){
  var m=ui.mode, me=viewer(), nh=nHumans();
  if(m==="place") return {big:me,small:-1};
  if(m==="fire") return {big:1-me,small:me};
  if(m==="over") return nh===1?{big:1-me,small:me}:{big:0,small:1};
  return {big:0,small:1};
}
function ensureChart(box,key,o){
  if(box._ck===key) return box.firstChild;
  box.innerHTML=PB.chartHTML(o); box._ck=key; return box.firstChild;
}
function specFor(t){
  var n=SC.size, m=ui.mode, me=viewer(), sp={n:n,grid:D.grids[t],ships:null,tags:[],picks:null,cur:null,prev:null,last:ui.lastCells[t],interactive:false};
  if(m==="place"){ var pv=PB.preview(P); sp.grid=null; sp.ships=pShips(); if(pv) sp.prev={cells:pv.cells,ok:pv.ok}; sp.interactive=true; sp.last=null; }
  else if(m==="fire"){
    if(t===me) sp.ships=ownShips();
    else { sp.ships=sunkHulls(t); sp.tags=D.sunk[t]; sp.picks=F?F.picks:null; sp.cur=F?F.cur:null; sp.interactive=!!(ui.live&&!ui.hold&&F); }
  }
  else if(m==="over") sp.ships=revealShips(t);
  else { sp.ships=sunkHulls(t); sp.tags=D.sunk[t]; }
  return sp;
}
function capFor(t,big){
  var m=ui.mode, me=viewer(), w=nm(t), pos=function(x){ return x==="You"?"Your":x+"'s"; };
  if(m==="place") return {h:nHumans()===1?"Your fleet":w+": your fleet",s:""};
  if(m==="fire"){ if(t===me) return {h:me>=0&&nHumans()===1?"Your fleet":w+"'s fleet",s:"the shots fired at you"}; return {h:pos(w)==="Your"?"Your waters":pos(w)+" waters",s:ui.live&&!ui.hold?"tap a square to aim":""}; }
  if(m==="over") return {h:pos(w)+" fleet",s:"every ship shown"};
  return {h:pos(w)+" waters",s:"public shots only"};
}
function paintBoards(){
  var sh=seatsShown(), n=SC.size, big=$("bsBoardBox"), own=$("bsOwnBox"), tv=onTV(), btn=(ui.mode==="place"||(ui.mode==="fire"&&ui.live&&!ui.hold))?"button":"div";
  var cb=ensureChart(big,"b"+n+btn+(ui.mode==="place"?"p":"f")+sh.big,{n:n,id:"bsBig",cells:btn,aria:ui.mode==="place"?"Your grid: tap a square to place the ship":"Chart of "+nm(sh.big)+"'s waters"});
  cb.style.setProperty("--seat",SEATCOL[sh.big]); cb.classList.toggle("is-target",ui.mode==="fire"&&ui.live&&!ui.hold);
  PB.paintChart(cb,specFor(sh.big));
  var cap=capFor(sh.big,true); $("bsBoardT").innerHTML=esc(cap.h)+(cap.s?"<small>"+esc(W(cap.s))+"</small>":"");
  $("bsOwnSec").hidden=sh.small<0;
  if(sh.small>=0){
    var co=ensureChart(own,"s"+n+sh.small,{n:n,id:"bsSmall",cells:"div",mini:true,cls:"bs-chart--mini",aria:"Chart of "+nm(sh.small)+"'s fleet and the shots at it"});
    co.style.setProperty("--seat",SEATCOL[sh.small]); PB.paintChart(co,specFor(sh.small));
    var c2=capFor(sh.small,false); $("bsOwnT").innerHTML=esc(c2.h)+(c2.s?"<small>"+esc(c2.s)+"</small>":"");
  } else { own.innerHTML=""; own._ck=""; }
  if(ui.pop){ var pc=ui.pop; ui.pop=null; var ch=(pc[0]===sh.big?cb:own.firstChild); var cell=ch&&ch._cells&&ch._cells[pc[1]*n+pc[2]]; if(cell&&!reduced()){ cell.classList.add("is-new"); setTimeout(function(){ cell.classList.remove("is-new"); },700); } }
}
function reduced(){ var B=BG(); return document.documentElement.getAttribute("data-motion")==="reduce"||document.documentElement.getAttribute("data-effects")==="reduced"||!!(B&&B.reducedMotion&&B.reducedMotion()); }
function chipHTML(name,cls,pips,len){
  var p="";
  if(pips!=null){ for(var i=0;i<len;i++) p+="<i"+(i<pips?' class="is-hit"':"")+"></i>"; }
  return '<li class="'+cls+'"><b>'+esc(name)+"</b>"+(p?'<span class="bs-len" aria-hidden="true">'+p+"</span>":"")+"</li>";
}
function card(title,count,chips,note){ return '<section class="bs-fg"><h3>'+esc(title)+"</h3><p>"+esc(count)+"</p>"+(chips?"<ul>"+chips+"</ul>":"")+(note?"<p>"+esc(note)+"</p>":"")+"</section>"; }
function ownCard(){
  var ships=ownShips(), n=ships.length, af=ships.filter(function(s){ return !s.sunkNow; }).length;
  return card(nHumans()===1?"Your fleet":poss(viewer())+" fleet",af+" of "+n+" afloat",ships.map(function(s){ return chipHTML(s.name,s.sunkNow?"is-sunk":"",s.hit,s.len); }).join(""));
}
function publicCard(t,title){   // what the rules make public about seat t's fleet
  var o=G.o, af=afloatD(t), N=SC.ids.length, chips="", note="";
  if(o.announce==="plain"&&af<0) return card(title,"Ships afloat: not announced","","The answers only say hit or miss.");
  SC.ids.forEach(function(id,i){
    var sunk=D.sunk[t].some(function(x){ return x.at===i; }), hit=null;
    if(sunk) hit=SC.defs[id].len;
    else if(o.announce==="named"){ hit=0; D.named[t].forEach(function(v,ix){ if(v===i+1&&D.grids[t][ix]===2) hit++; }); }
    chips+=chipHTML(SC.defs[id].name,sunk?"is-sunk":"",hit,SC.defs[id].len);
  });
  if(o.version==="salvo") note="Volley next turn: "+plural(o.volley==="fixed"?N:af,"shot");
  return card(title,af+" of "+N+" afloat",chips,note);
}
function overCard(t){
  var ships=revealShips(t), af=ships.filter(function(s){ return !s.sunkNow; }).length;
  return card(poss(t)+" fleet",af+" of "+ships.length+" afloat",ships.map(function(s){ return chipHTML(s.name,s.sunkNow?"is-sunk":"",s.hit,s.len); }).join(""));
}
function paintFleets(){
  var m=ui.mode, me=viewer(), h="", box=$("bsFleets");
  if(m==="fire"){ h=ownCard()+publicCard(1-me,poss(1-me)+" fleet"); }
  else if(m==="watch") h=publicCard(0,poss(0)+" fleet")+publicCard(1,poss(1)+" fleet");
  else if(m==="over") h=overCard(0)+overCard(1);
  if(box._k!==h){ box._k=h; box.innerHTML=h; }
  $("bsSide").classList.toggle("is-solo",$("bsOwnSec").hidden);
}
function defaultSay(){
  var m=ui.mode, me=viewer();
  if(m==="fire"&&ui.live&&!ui.hold){ var foe=nm(1-me); return {head:ui.fireKey&&G.turns===0?(nm(G.cur)+" fires first"):"Your turn",sub:(G.o.version==="salvo"?"Pick "+plural(F.k,"square")+" on "+(foe==="You"?"your":foe+"'s")+" chart, then fire the volley.":"Pick a square on "+foe+"'s chart, then press Fire."),k:"info"}; }
  if(m==="fire") return {head:nm(G.cur)+(ui.thinking>=0?" is aiming":"")+"...",sub:"",k:"info"};
  if(m==="watch") return {head:nm(G.cur)+" is aiming...",sub:"Two computers play. Skip or Fast are below.",k:"info"};
  return {head:"",sub:"",k:"info"};
}
function paintAns(){
  var box=$("bsAns"), a=ui.say||defaultSay(), pl=ui.mode==="place";
  box.hidden=pl;
  $("bsAnsT").textContent=a.head||""; $("bsAnsS").textContent=a.sub||"";
  box.className="bs-ans"+(a.k==="hit"?" is-hit":a.k==="sunk"?" is-sunk":a.k==="miss"?" is-miss":a.k==="win"?" is-win":"");
}
function paintTurn(){
  var m=ui.mode, me=viewer(), t="", seat=ui.seat;
  if(m==="place"){ seat=me; t=nHumans()===1?"Hide your fleet":nm(me)+": hide your fleet"; }
  else if(m==="fire"){ seat=ui.thinking>=0?ui.thinking:me; t=ui.hold?"Shot answered":ui.live?(nHumans()===1?"Your turn to fire":nm(me)+"'s turn to fire"):(ui.thinking>=0?nm(ui.thinking)+" is aiming":"The shots land"); seat=ui.live?me:(G.cur>=0?G.cur:me); }
  else if(m==="watch"){ t=nm(0)+" and "+nm(1); seat=G.cur>=0?G.cur:0; }
  else if(m==="over"){ t="Game over"; seat=G.winner>=0?G.winner:0; }
  $("bsTurnT").textContent=t; $("bsSw").style.setProperty("--sw",SEATCOL[seat>=0?seat:0]);
}
function paintCtl(){
  var pl=ui.mode==="place"; $("bsCtl").hidden=!pl;
  if(!pl||!P) return;
  var w=PB.placeWords(P); $("bsMsg").textContent=W(w.msg); $("bsMsg").className="bs-msg"+(w.kind==="ok"?" is-ok":w.kind==="bad"?" is-bad":"");
  var tray=$("bsTray");
  if(tray._k!=="t"+P.defs.length){ tray._k="t"+P.defs.length; tray.style.setProperty("--tc",P.defs.length>3?3:P.defs.length);
    tray.innerHTML=P.defs.map(function(d){ var p=""; for(var i=0;i<d.len;i++) p+="<i></i>"; return '<button type="button" class="bs-ship" data-ship="'+d.id+'" aria-pressed="false"><b>'+esc(d.name)+'</b><span class="bs-len" aria-hidden="true">'+p+"</span></button>"; }).join(""); }
  Array.prototype.forEach.call(tray.children,function(b){ var id=b.getAttribute("data-ship"), sel=P.sel===id, pc=!!P.pos[id]; b.classList.toggle("is-sel",sel); b.classList.toggle("is-placed",pc); b.setAttribute("aria-pressed",String(sel));
    b.setAttribute("aria-label",P.defs.filter(function(d){ return d.id===id; })[0].name+", "+(pc?"placed: tap to lift it":sel?"chosen":"tap to choose")); });
  var n=PB.placedCount(P);
  $("bsRot").disabled=false; $("bsRot").textContent="Rotate"+(P.dir==="v"?" (up-down)":" (across)"); $("bsUndo").disabled=!P.hist.length; $("bsClear").disabled=!n; $("bsRnd").disabled=false;
}
function setGo(label,sub,disabled,primary){
  var b=$("bsGo"); b.innerHTML=esc(label)+(sub?"<small>"+esc(sub)+"</small>":""); b.disabled=!!disabled; b.setAttribute("aria-disabled",String(!!disabled));
  b.classList.toggle("bg-btn--primary",primary!==false); b.classList.toggle("bg-btn--secondary",primary===false);
}
function paintDock(){
  var m=ui.mode, aim=$("bsAim"), g2=$("bsGo2");
  aim.hidden=m!=="fire"||ui.hold; g2.hidden=true; $("bsBtns").classList.remove("has2");
  if(m==="place"){
    var cp=P?PB.complete(P):{ok:false}, nn=P?PB.placedCount(P):0;
    setGo("Ready",cp.ok?"Hide the fleet and begin":"Place all "+(P?P.defs.length:5)+" ships first ("+nn+" of "+(P?P.defs.length:5)+")",!cp.ok);
  } else if(m==="fire"){
    if(ui.hold){ var nx=G.cur>=0?G.cur:0; setGo("End turn","Pass the device to "+nm(nx),false); }
    else if(!ui.live||!F){ $("bsRead").textContent=ui.thinking>=0?nm(ui.thinking)+" is aiming":"Waiting"; $("bsFMsg").textContent=""; $("bsAim2").hidden=true; ["bsL","bsU","bsD","bsR"].forEach(function(i){ $(i).disabled=true; }); setGo(ui.thinking>=0?nm(ui.thinking)+" is aiming":"Wait","The shots are being answered",true); }
    else {
      var w=PB.fireWords(F);
      $("bsRead").textContent=w.read; $("bsFMsg").textContent=W(w.msg||""); $("bsAim2").hidden=!F.salvo; ["bsL","bsU","bsD","bsR"].forEach(function(i){ $(i).disabled=false; });
      $("bsMark").disabled=!F.cur; $("bsClr").disabled=!F.picks.length;
      setGo(w.btn,W(w.sub),!w.can);
    }
  } else if(m==="watch"){ setGo("Skip to the end","",false); g2.hidden=false; g2.textContent="Fast: "+(ui.fast?"on":"off"); $("bsBtns").classList.add("has2"); }
  else if(m==="over"){ setGo("Play again","",false); g2.hidden=false; g2.textContent="Menu"; $("bsBtns").classList.add("has2"); }
  var ok=$("hintOk"); if(ok) ok.textContent=m==="place"?"Place / choose":m==="fire"?(ui.live?(F&&F.salvo?"Pick / unpick":"Select, again to fire"):"Wait"):"Choose";
  var hb=$("hintBack"); if(hb) hb.textContent=m==="place"?"Undo":m==="fire"?"Clear pick":"Menu";
}
function paintLog(){
  var h=ui.log.slice(onTV()?-4:-6).map(function(t){ return "<li>"+esc(t)+"</li>"; }).join(""), el=$("bsLog");
  if(el._k!==h){ el._k=h; el.innerHTML=h; }
}
function paintAll(){
  if(!G||setupShown()) return;
  var m=ui.mode;
  if(m==="pass"){ paintPass(); return; }
  if(m==="none"){ $("bsPlay").hidden=true; return; }
  $("bsPass").hidden=true; $("bsPlay").hidden=false;
  paintTurn(); paintAns(); paintBoards(); paintFleets(); paintCtl(); paintDock(); paintLog(); fit(); barTitle();
}
function sync(){ paintAll(); }
/* the board's size: cells as big as the screen allows (portrait: the width, then the height that is left; landscape: the height) */
function fit(){
  var play=$("bsPlay"); if(play.hidden||!G||!SC) return;
  var n=SC.size, vw=document.documentElement.clientWidth, vh=window.innerHeight, tv=onTV(), land=vw>vh, pw=play.clientWidth, rem=parseFloat(getComputedStyle(document.documentElement).fontSize)||16;
  var top=(document.querySelector(".bg-topbar")||{getBoundingClientRect:function(){ return {height:56}; }}).getBoundingClientRect().height, cs, cs2, small=!$("bsOwnSec").hidden, m=ui.mode;
  if(!land){
    cs2=clamp(Math.floor(pw*.36/n),10,18);
    var bar=play.querySelector(".bs-bar").getBoundingClientRect().height, cap=$("bsBoardT").getBoundingClientRect().height+4, dock=$("bsDock").getBoundingClientRect().height, ctl=$("bsCtl").hidden?0:$("bsCtl").getBoundingClientRect().height;
    var side=small?n*cs2+30:0, gaps=6*rem*.5+16;
    cs=Math.floor(pw/(n+.7));
    var ch=Math.floor((vh-top-bar-cap-dock-ctl-side-gaps)/(n+.7));
    cs=clamp(Math.min(cs,ch),m==="place"?26:28,56);
  } else {
    var ptop=play.getBoundingClientRect().top+(window.pageYOffset||0), cap2=$("bsBoardT").getBoundingClientRect().height+12, avail=vh-ptop-cap2-(tv?40:16);
    cs=Math.floor(avail/(n+.7)); cs=Math.min(cs,Math.floor(pw*(tv?.5:.56)/(n+.7)));
    cs=clamp(cs,20,tv?96:80); cs2=clamp(Math.floor(cs*(tv?.42:.46)),11,tv?34:30);
  }
  play.style.setProperty("--cs",cs+"px"); play.style.setProperty("--cs2",cs2+"px");
  ui.cs=cs; ui.cs2=cs2;
  if(tv){   /* the TV never scrolls: if the right column is taller than the screen, drop the history lines first, then shrink the small chart */
    var de=document.documentElement; play.classList.remove("is-tight");
    if(de.scrollHeight>window.innerHeight+1){ play.classList.add("is-tight"); if(de.scrollHeight>window.innerHeight+1){ cs2=Math.max(10,Math.floor(cs2*.7)); play.style.setProperty("--cs2",cs2+"px"); ui.cs2=cs2; } }
  }
}

/* ================= input ================= */
function cellOf(t){ var c=t&&t.closest?t.closest(".bs-c"):null; return c?{r:+c.getAttribute("data-r"),c:+c.getAttribute("data-c"),el:c}:null; }
function onCell(r,c,how){
  if(!G||busy||setupShown()) return;
  var m=ui.mode;
  if(m==="place"&&P){
    if(how==="hover"){ if(PB.hover(P,r,c)) { paintBoards(); paintCtl(); } return; }
    var res=PB.tapCell(P,r,c);
    sfx(res==="placed"?"place":res==="bad"?"bump":"tick");
    paintAll(); if(onTV()) focusTV(document.querySelector('#bsBoardBox .bs-c[data-r="'+r+'"][data-c="'+c+'"]'));
    return;
  }
  if(m==="fire"&&F&&ui.live&&!ui.hold){
    var was=!F.salvo&&F.picks.length===1&&F.picks[0][0]===r&&F.picks[0][1]===c, res2=PB.tapFire(F,r,c);
    sfx(res2==="shot"||res2==="full"?"bump":"tick");
    paintAll();
    if(onTV()){ if(was&&res2==="pick") { fireNow(); return; } if(F.salvo&&PB.fireReady(F)) focusTV($("bsGo")); else focusTV(document.querySelector('#bsBoardBox .bs-c[data-r="'+r+'"][data-c="'+c+'"]')); }
  }
}
$("bsBoardBox").addEventListener("click",function(e){ var c=cellOf(e.target); if(c) onCell(c.r,c.c,"tap"); });
$("bsBoardBox").addEventListener("mouseover",function(e){ if(e.pointerType==="touch") return; var c=cellOf(e.target); if(c&&ui.mode==="place") onCell(c.r,c.c,"hover"); });
$("bsBoardBox").addEventListener("mouseleave",function(){ if(ui.mode==="place"&&P&&P.cur&&!P.last){ P.cur=null; paintBoards(); paintCtl(); } });
$("bsBoardBox").addEventListener("focusin",function(e){ var c=cellOf(e.target); if(c&&ui.mode==="place"&&P&&onTV()) onCell(c.r,c.c,"hover"); });
$("bsTray").addEventListener("click",function(e){
  var b=e.target.closest?e.target.closest(".bs-ship"):null; if(!b||ui.mode!=="place"||!P) return;
  PB.tapShip(P,b.getAttribute("data-ship")); sfx("tick"); paintAll(); focusTV(b);
});
$("bsRot").addEventListener("click",function(){ if(ui.mode!=="place"||!P) return; PB.rotate(P); sfx("click"); paintAll(); });
$("bsUndo").addEventListener("click",function(){ if(ui.mode!=="place"||!P) return; PB.undo(P); sfx("click"); paintAll(); });
$("bsClear").addEventListener("click",function(){ if(ui.mode!=="place"||!P) return; PB.clear(P); sfx("click"); paintAll(); });
$("bsRnd").addEventListener("click",function(){ if(ui.mode!=="place"||!P) return; PB.randomize(P); sfx("place"); paintAll(); });
function nudgeBy(dr,dc){ if(ui.mode!=="fire"||!F||!ui.live||ui.hold) return; PB.nudge(F,dr,dc); sfx("tick"); paintAll(); }
$("bsL").addEventListener("click",function(){ nudgeBy(0,-1); });
$("bsR").addEventListener("click",function(){ nudgeBy(0,1); });
$("bsU").addEventListener("click",function(){ nudgeBy(-1,0); });
$("bsD").addEventListener("click",function(){ nudgeBy(1,0); });
$("bsMark").addEventListener("click",function(){ if(ui.mode!=="fire"||!F||!ui.live) return; PB.markCur(F); sfx("tick"); paintAll(); });
$("bsClr").addEventListener("click",function(){ if(ui.mode!=="fire"||!F||!ui.live) return; PB.clearPicks(F); paintAll(); });
function fireNow(){
  if(!G||busy||ui.mode!=="fire"||!F||!ui.live||ui.hold) return;
  var m=PB.fireMove(F,ui.seat); if(!m) return;
  act(m);
}
function readyNow(){
  if(!G||busy||ui.mode!=="place"||!P) return;
  var c=PB.complete(P); if(!c.ok){ toast(c.msg||"Place every ship first"); sfx("bump"); return; }
  var s=ui.seat; act({t:"place",s:s,fleet:c.fleet});
}
function endTurn(){
  if(!G||ui.mode!=="fire"||!ui.hold||busy) return;
  ui.hold=false; ui.seat=-1; clearPlay(); drive();
}
$("bsGo").addEventListener("click",function(){
  if(setupShown()) return;
  var m=ui.mode;
  if(m==="place") readyNow();
  else if(m==="fire"){ if(ui.hold) endTurn(); else fireNow(); }
  else if(m==="watch"){ ui.skip=true; sfx("click"); }
  else if(m==="over") $("winAgain").click();
});
$("bsGo2").addEventListener("click",function(){
  var m=ui.mode;
  if(m==="watch"){ ui.fast=!ui.fast; sfx("click"); paintDock(); }
  else if(m==="over"){ $("menuBtn").click(); }
});
/* a window with a keyboard: arrows move the cursor, Enter acts, R turns the ship, Space marks a Salvo square, Escape steps back */
window.addEventListener("keydown",function(e){
  if(!G||setupShown()||modalOpen()||e.ctrlKey||e.metaKey||e.altKey||onTV()) return;
  var t=document.activeElement, tag=t&&t.tagName, onCellBtn=!!(t&&t.classList&&t.classList.contains("bs-c")), free=!t||t===document.body||onCellBtn;
  if(tag==="INPUT"||tag==="SELECT"||tag==="TEXTAREA") return;
  var k=e.key, m=ui.mode;
  if(k==="Escape"){ if(m==="place"||m==="fire"){ e.preventDefault(); if(!stepBackLocal()) { /* nothing to undo */ } } return; }
  var dr=k==="ArrowDown"?1:k==="ArrowUp"?-1:0, dc=k==="ArrowRight"?1:k==="ArrowLeft"?-1:0;
  /* arrows and R also work while a button (a tray ship, Rotate, Fire...) has the focus: they do nothing there natively. Enter and Space stay with that button. */
  if(!free&&!(tag==="BUTTON"&&(dr||dc||k==="r"||k==="R"))) return;
  if(m==="place"&&P){
    if(dr||dc){ e.preventDefault(); var cur=P.cur||{r:Math.floor(SC.size/2),c:Math.floor(SC.size/2)}; if(P.cur){ cur={r:clamp(cur.r+dr,0,SC.size-1),c:clamp(cur.c+dc,0,SC.size-1)}; } P.cur=cur; P.last=""; paintAll(); var el=document.querySelector('#bsBoardBox .bs-c[data-r="'+cur.r+'"][data-c="'+cur.c+'"]'); if(el) el.focus({preventScroll:true}); return; }
    if(k==="r"||k==="R"){ e.preventDefault(); PB.rotate(P); paintAll(); return; }
    if(k==="Enter"||k===" "){ if(free&&P.cur){ e.preventDefault(); onCell(P.cur.r,P.cur.c,"tap"); } return; }
  }
  if(m==="fire"&&F&&ui.live&&!ui.hold){
    if(dr||dc){ e.preventDefault(); PB.nudge(F,dr,dc); paintAll(); if(F.cur){ var el2=document.querySelector('#bsBoardBox .bs-c[data-r="'+F.cur.r+'"][data-c="'+F.cur.c+'"]'); if(el2) el2.focus({preventScroll:true}); } return; }
    if(k===" "&&F.salvo&&free){ e.preventDefault(); PB.markCur(F); paintAll(); return; }
    if(k==="Enter"&&free){ if(PB.fireReady(F)){ e.preventDefault(); fireNow(); } else if(F.salvo&&F.cur){ e.preventDefault(); PB.markCur(F); paintAll(); } return; }
  }
  if(m==="fire"&&ui.hold&&k==="Enter"&&free&&!onCellBtn){ e.preventDefault(); endTurn(); }
},true);
function stepBackLocal(){
  if(ui.mode==="place"&&P){ if(P.hist.length){ PB.undo(P); sfx("click"); paintAll(); return "undo"; } if(P.cur){ P.cur=null; P.last=""; paintAll(); return "deselect"; } }
  if(ui.mode==="fire"&&F&&ui.live&&!ui.hold&&(F.picks.length||F.cur)){ PB.clearPicks(F); sfx("click"); paintAll(); return "deselect"; }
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
  var t=e.target&&e.target.closest?e.target.closest("#menuBtn, #homeBtn, #bsGo, #bsGo2, #bsPassGo, .bs-c, .bs-ship"):null;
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
  ui.thinking=s; ui.live=false; if(ui.mode==="none") ui.mode=nHumans()?"fire":"watch"; sync();
  await sleep(Math.round(220*f));
  if(tok!==cpuTok||!alive(my)) return;
  await whilePaused(my,tok); if(tok!==cpuTok||!alive(my)) return;
  var t0=now(), m=pickCpu(s), dt=now()-t0;
  PAD.think.n++; PAD.think.max=Math.max(PAD.think.max,dt); PAD.think.ms.push(Math.round(dt)); if(PAD.think.ms.length>400) PAD.think.ms.shift();
  await sleep(Math.round(620*tf*f)-dt-Math.round(220*f));
  await whilePaused(my,tok);
  if(tok!==cpuTok||!alive(my)) return;
  ui.thinking=-1; cpuKey="";
  act(m);
}
function calibrate(){
  if(calibrated||!G) return 1; if(!BR||!BR.decide||!BR.setScale) return 1;
  if(!G.players.some(function(p){ return !p.human&&(p.skill==="hard"||p.skill==="expert"); })) return 1;
  calibrated=true;
  try{
    var G0=E.newGame({version:"classic"},[{name:"a",skill:"expert"},{name:"b",skill:"expert"}],11), q, mv;
    for(q=0;q<2;q++){ mv=E.defaultMove(G0,q,{plain:true}); if(mv) E.apply(G0,mv); }
    for(q=0;q<12&&!G0.over;q++){ mv=E.defaultMove(G0,G0.cur,{plain:true}); if(!mv||!E.apply(G0,mv).ok) break; }
    var t0=now(); BR.decide(G0,G0.cur); var ms=now()-t0;
    PAD.benchMs=Math.round(ms*10)/10;
    var sc=ms<=400?1:clamp(400/ms,.15,1);   // an Expert shot takes tens of ms on the 4-core laptop; 400 ms is the line
    BR.setScale(sc); PAD.scale=sc; return sc;
  }catch(e){ return 1; }
}

/* ================= the drive ================= */
function drive(){
  clearTimeout(timer);
  if(!G||busy||ui.intro||fpOpen()){ if(G&&!busy&&!ui.intro) paintAll(); return; }
  var my=gen;
  if(G.over){ finishGame(); return; }
  if(setupShown()){ timer=setTimeout(function(){ if(my===gen) drive(); },300); barTitle(); return; }
  if(!calibrated) calibrate();
  if(G.ph==="place"){ drivePlace(my); return; }
  if(ui.introDone!==gen){ intro(my); return; }
  var s=E.turnOf(G); if(s<0) return;
  if(nHumans()===0){ ui.mode="watch"; ui.live=false; cpuTurn(my,s); return; }
  if(isHuman(s)){
    if(nHumans()===2&&ui.seat!==s){ toPass(s,"fire"); focusTV($("bsPassGo")); return; }
    var key=G.ply+":"+s;
    if(!(ui.mode==="fire"&&ui.fireKey===key&&ui.live)) enterFire(s);
    paintAll(); focusTV(mainControl()); return;
  }
  cpuTurn(my,s);
}
async function drivePlace(my){
  var need=E.need(G), cpus=need.filter(function(s){ return !isHuman(s); }), hs=need.filter(isHuman);
  if(cpus.length){
    busy=true;
    try{
      if(nHumans()===0){ ui.mode="watch"; ui.live=false; sync(); await sleep(dl(500)); }
      for(var i=0;i<cpus.length;i++){ if(!alive(my)) return; var m=pickCpu(cpus[i]), r=E.apply(G,m); if(!r.ok) continue; PB.stepsFor(r.ev,SC).forEach(function(st){ PB.applyStep(D,st,SC.size); }); }
    }catch(e){ try{ console.error(e); }catch(x){} }
    if(!alive(my)) return;
    busy=false; save(); verify("cpu-place"); drive(); return;
  }
  if(!hs.length){ drive(); return; }
  var s=hs[0];
  if(nHumans()===1){ if(!(ui.mode==="place"&&ui.placeSeat===s)) enterPlace(s); paintAll(); focusTV(mainControl()); return; }
  if(ui.mode==="place"&&ui.placeSeat===s){ paintAll(); return; }
  if(ui.seat===s&&ui.mode==="none"){ enterPlace(s); paintAll(); return; }
  toPass(s,"place"); focusTV($("bsPassGo"));
}
function coinShow(f){
  var B=BG();
  var rounds=f.rounds.map(function(r){ var vals={}; r.who.forEach(function(x,i){ vals[x]=r.vals[i]; }); return {who:r.who.slice(),vals:vals,top:r.who.filter(function(x,i){ return r.vals[i]===r.top; })}; });
  return B.firstPlayer({mode:"flip",layout:"peek",eyebrow:"Who fires first?",title:"Flip a coin for the first shot",
    players:G.players.map(function(p,s){ return {name:p.name,seat:s+1,token:initials(p.name)}; }),rounds:rounds,winner:f.winner,
    face:function(v){ return '<span class="bs-coin">'+(v===2?"Heads":"Tails")+"</span>"; },label:function(v){ return v===2?"Heads fires first":"Tails"; },
    result:function(w){ return {title:nm(w)+V(w," fire first"," fires first"),sub:f.why}; }});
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
  ui.say={head:nm(G.cur)+V(G.cur," fire first"," fires first"),sub:f.why,k:"info"};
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
function viewerWords(){   // what the viewer's own side says of a shot
  var me=viewer(), n=SC.size, v=me>=0?viewNow(me):null, ships=v&&v.mine&&v.mine.ships?v.mine.ships:[];
  return { own:function(r,c){ for(var i=0;i<ships.length;i++) for(var j=0;j<ships[i].cells.length;j++) if(ships[i].cells[j][0]===r&&ships[i].cells[j][1]===c) return ships[i]; return null; },
    ownSunk:function(sp){ return sp.cells.every(function(q){ return D.grids[me][q[0]*n+q[1]]>=2; }); }, me:me };
}
async function playSteps(steps,my,m,line){
  var shots=steps.filter(function(x){ return x.k==="shot"; }), i, st, W;
  if(shots.length){ ui.lastCells=[[],[]]; ui.lastShots=shots; }
  for(i=0;i<steps.length;i++){
    if(my!==gen) return;
    st=steps[i];
    if(st.k==="placed"){ PB.applyStep(D,st,SC.size); }
    else if(st.k==="call"){ ui.say={head:nm(st.s)+" fires "+plural(st.n,"shot"),sub:"",k:"info"}; sfx("cannon"); sync(); await sleep(dl(420)); }
    else if(st.k==="shot"){
      PB.applyStep(D,st,SC.size); ui.lastCells[st.t].push([st.r,st.c]); ui.pop=[st.t,st.r,st.c];
      W=viewerWords();
      if(shots.length===1) ui.say=PB.shotWords(st,W.me,nm,SC,W.own,W.ownSunk);
      else if(i===steps.lastIndexOf(shots[shots.length-1])||st===shots[shots.length-1]) ui.say=PB.moveWords(shots,W.me,nm,SC,W.own,W.ownSunk);
      else ui.say={head:nm(st.s)+" fires "+plural(shots.length,"shot")+": "+(st.i+1)+" of "+shots.length+" answered",sub:"",k:"info"};
      if(shots.length===1||st.i===0) sfx("cannon");
      sync();
      await sleep(dl(shots.length>1?300:560));
      sfx(st.res==="miss"?"tick":st.res==="hit"?"bump":"bell");
    }
    else if(st.k==="sunk"){ PB.applyStep(D,st,SC.size); sfx("bell"); sync(); await sleep(dl(420)); }
    else if(st.k==="again"){ sync(); await sleep(dl(250)); }
  }
}
async function act(m){
  if(!G||busy||G.over) return false;
  var my=gen, human=isHuman(m.s), t0=now();
  busy=true; clearTimeout(timer); clearCpu();
  var r=E.apply(G,m);
  if(!r.ok){
    busy=false;
    if(!human){ var d=E.defaultMove(G,m.s,{plain:true}); if(d&&JSON.stringify(d)!==JSON.stringify(m)) return act(d); }
    else { toast(r.msg||"That is not allowed"); sfx("bump"); }
    drive(); return false;
  }
  var ev=r.ev, ln=PB.lineFor(ev,nm,SC), steps=PB.stepsFor(ev,SC);
  if(m.t==="place"&&human){ ui.live=false; ui.thinking=-1; P=null; ui.placeSeat=-1; ui.mode="none"; clearPlay(); }
  else if(m.t==="fire"){ ui.live=false; F=null; }
  save();
  try{ await playSteps(steps,my,m,ln); }catch(err){ try{ console.error(err); }catch(x){} }
  if(my!==gen) return true;
  verify(m.t);
  if(ln) ui.log.push(ln.t); if(ui.log.length>40) ui.log.splice(0,ui.log.length-40);
  viewC.k="";
  busy=false;
  PAD.lastAct=Math.round(now()-t0);
  if(G.over){ sync(); finishGame(); return true; }
  if(m.t==="fire"&&human){
    var nx=G.cur;
    if(nHumans()===2&&nx!==m.s){ ui.hold=true; ui.live=false; sync(); focusTV($("bsGo")); return true; }   // the shooter reads the answer, then End turn
    await sleep(dl(nHumans()===1?900:300)); if(my!==gen) return true;
  }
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
    var pl=function(n,w){ return n+" "+w+(n===1?"":"s"); };
    G.players.forEach(function(p){ if(p.human) hum++; });
    var win=function(r){ return r.win; };
    Records.add({game:GAME, ver:G.o.version, vname:versionOf(G.o.version).name+(cfg.over&&Object.keys(cfg.over).length?" \u00b7 custom rules":"")+(G.players.some(function(p){ return !p.human&&p.skill==="expert"; })?" \u00b7 Expert computer":""), mode:hum>1?"hot":"solo", gid:ui.rid, mins:Math.round(playMs()/60000),
      players:rows.map(function(r,i){ var p=G.players[r.s], k=p.human?null:(p.skill||G.skill||"normal");
        return {name:r.name, cpu:!p.human, skill:k==="medium"?"normal":k, place:win(r)?1:i+1, text:(r.win?"Wins":"Fleet sunk")+" \u00b7 "+r.hits+" of "+r.shots+" hit \u00b7 "+pl(r.afloat,"ship")+" left"}; })});
  }catch(e){}
}
function finishGame(){
  if(ui.finished===gen) return; ui.finished=gen; recordGame();
  try{ if(BR&&BR.finish) BR.finish(G); }catch(e){}
  Saves.del(GAME,"auto"); clockOff(); clearCpu();
  var hw=G.winner>=0&&isHuman(G.winner), nh=nHumans();
  ui.mode="over"; ui.hold=false; ui.live=false; P=null; F=null;
  var w=G.winner;
  ui.say={head:nm(w)+V(w," win the game"," wins the game"),sub:"Every ship of the enemy fleet is sunk. Both fleets are shown.",k:"win"};
  sfx(hw||!nh?"win":"lose");
  paintAll(); $("bsPass").hidden=true;
  var my=gen; setTimeout(function(){ if(my!==gen||!G||!G.over) return; if(setupShown()){ menuResult(); return; } openWin(); },dl(1300));
}
function openWin(){
  var B=BG(); if(!B||!B.win||!G||!G.over||!luxe()) return;
  ui.winShown=gen; ui.result=false; clockOff();
  var w=G.winner, ms=playMs(), min=Math.round(ms/60000), single=nHumans()===1, rows=E.standings(G), N=SC.ids.length, win=rows.filter(function(r){ return r.win; })[0]||rows[0];
  $("winEyebrow").textContent="Game over · "+(min<1?"under a minute":min===1?"1 minute":min+" minutes");
  $("winTitle").textContent=(isHuman(w)&&single)?"Victory":nm(w)+(youish(w)?" win":" wins");
  $("winSub").textContent=nm(w)+(youish(w)?" sink":" sinks")+" the whole enemy fleet in "+plural(win.turns,"turn")+".";
  $("winList").innerHTML=rows.slice().sort(function(a,b){ return a.place-b.place; }).map(function(r){
    return '<li class="'+(r.place===1?"is-lead":"")+'"><span class="bs-fk">'+r.place+'</span><span class="bg-token" data-seat="'+(r.s+1)+'" aria-hidden="true">'+esc(initials(r.name))+'</span><span class="bs-fn">'+esc(r.name)+'</span><span class="bs-fc">'+r.sunk+" of "+N+" sunk</span>"+
      '<span class="bs-fh">'+plural(r.shots,"shot")+" · "+plural(r.hits,"hit")+" · "+PB.pct(r.acc)+" accuracy</span></li>";
  }).join("");
  $("winFacts").innerHTML="<li>Both fleets are shown on the charts behind this card.</li>";
  $("winStats").innerHTML='<li class="bg-stat"><b>'+win.shots+"</b><span>shots</span></li><li class=\"bg-stat\"><b>"+win.hits+"</b><span>hits</span></li><li class=\"bg-stat\"><b>"+PB.pct(win.acc)+"</b><span>accuracy</span></li>";
  B.win.open($("winBox"),{focus:"#winAgain"}); fitWin(); setTimeout(fitWin,120);
  if(B.celebrate&&(isHuman(w)||!nHumans())) B.celebrate();
  barTitle();
}
function fitWin(){
  var box=$("winBox"), list=$("winList"), card=box&&box.querySelector(".bg-win__card"), i, st=["bs-t1","bs-t2","bs-t3","bs-t4","bs-t5","bs-t6"];
  if(!box||!list||!card) return;
  st.forEach(function(c){ box.classList.remove(c); });
  function over(){ return list.scrollHeight>list.clientHeight+1||card.scrollHeight>card.clientHeight+1; }
  for(i=0;i<st.length&&over();i++) box.classList.add(st[i]);
}
function closeWin(){ var B=BG(); if(B&&B.win&&B.win.isOpen&&B.win.isOpen()) B.win.close($("winBox")); }
$("winLook").addEventListener("click",function(){ closeWin(); paintAll(); focusTV($("bsGo")); });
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
if(window.ResizeObserver){ new ResizeObserver(function(){ if(G&&!setupShown()&&!$("bsPlay").hidden) { clearTimeout(rsz); rsz=setTimeout(function(){ fit(); },60); } }).observe($("bsPlay")); }

document.addEventListener("DOMContentLoaded",function(){
  register();
  mountNames(); drawSeats();
  var B=BG();
  if(B&&B.stage) B.stage(GAME,{frames:"#bsBoard"}); else Skins.apply(GAME);
  if(B&&B.back) B.back.on(backStep);
  else window.__tvBack=function(){
    if(window.Sound&&Sound.panelOpen&&Sound.panelOpen()){ Sound.closePanel(); return "panel"; }
    var r=backStep(); if(r) return r;
    location.href=$("homeBtn").getAttribute("href"); return "hub";
  };
  measureBar();
  if(!B||!B.effects) return;
  document.documentElement.classList.add("bs-luxe");
  if(B.icon) document.querySelectorAll("[data-icon]").forEach(function(el){ if(!el.querySelector("svg")) el.insertAdjacentHTML("afterbegin",B.icon(el.getAttribute("data-icon"))); });
  var hub=hubHref(); ["homeBtn","backHub","winHome"].forEach(function(id){ var a=$(id); if(a) a.setAttribute("href",hub); });
  saveBar.refresh(); deviceCopy();
  if(ui.cont&&!G) focusTV($("resumeBtn"));
  document.addEventListener("bgui:tv",function(){ deviceCopy(); syncStart(); if(G&&!setupShown()&&!busy) paintAll(); });
});

Sound.mountButton(); Sound.music(GAME);
deviceCopy(); drawSetup(); saveBar.refresh(); showSetup(true); contOffer();
if("serviceWorker" in navigator){ navigator.serviceWorker.register("sw.js").catch(function(){}); }
/* tests only: the page's own state and a way to set up positions (the engine's _setFleets keeps its invariants) */
window.__battleship={get G(){ return G; },get D(){ return D; },cfg:cfg,act:act,drive:drive,startGame:startGame,
  sync:function(){ if(!busy) sync(); },
  rig:function(f0,f1,o){ if(!G||busy) return false; try{ E._setFleets(G,[f0,f1],o||{}); }catch(e){ PAD.rigError=String(e&&e.message||e); return false; } viewC.k=""; D=PB.publicOf(E.snapshot(G,-1)); sync(); return true; },
  mismatches:function(){ return mism.n; },mismatchLog:function(){ return mism.log; },think:PAD.think,pad:PAD,
  view:function(seat){ return PB.viewOf(E.snapshot(G,seat)); },
  P:function(){ return P; },F:function(){ return F; },
  state:function(){ return {mode:ui.mode,seat:ui.seat,viewer:viewer(),busy:busy,intro:ui.intro,gen:gen,hold:ui.hold,live:ui.live,thinking:ui.thinking,winShown:ui.winShown,finished:ui.finished,ph:G?G.ph:"",over:G?G.over:false,cur:G?G.cur:-1,ply:G?G.ply:0,turns:G?G.turns:0,
    cs:ui.cs,cs2:ui.cs2,fast:ui.fast,skip:ui.skip,say:ui.say,picks:F?F.picks:null,fcur:F?F.cur:null,k:F?F.k:0,placed:P?PB.placedCount(P):0,sel:P?P.sel:null,dir:P?P.dir:null}; }};
})();
