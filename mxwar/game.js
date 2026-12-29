/* MOTOCROSS WAR — the page controller: setup (series, the YEAR picker with a big preview, riders with name, number and team, race length,
   War's rules, Game speed, Continue), the SEASON screen (calendar done / next, championship and team standings 1..N, Save), the RACE screen
   (the starting gate, the holeshot, every battle a War flip, the live timing tower, the lap counter, the checkered flag), results with who
   advances and the points, the round podium, the season champion (Victory). The rules live in race.js / round.js / season.js (pure, no
   DOM), the riders' character in brain.js, the art in art.js; this file only drives and shows them.
   - War has no first player (everyone turns a card at once): the opening show of every race is the starting gate (race.js firstPlayer:
     rule "none", show "gate"). There is no track of spaces either (so no hops): v2 draws the round's real-looking loop (track.js) and every
     rider rides it continuously at a gap from the standings; a pass is a smooth ride-up. One battle = one lap ("Lap 7 of 30", the white
     flag on the last lap, the checkered flag). v2 also: the red plate (the points leader), the battle board, the heat line-up (balanced
     by team), free numbers only (a taken one is refused with who holds it).
   - Every batch of engine events is played in order (the gate, the reveal, a war's 3 down + the 4th, the win, the holeshot, the flag), then
     the race is drawn again from G. The person's Flip is queued while a battle plays, so a tap is never lost; Auto-flip turns for them.
   - Saves after every action (Saves.auto "mxwar"); the season is plain JSON, so Continue resumes it exactly, mid-race too.
   - mxtime (the CEO, 2026-10-17: "the cards decide REAL lap times"): every battle is one lap with real seconds (time.js). The track rides the race clock
     (track.js model mode), the timing tower lists every rider live with the gap in seconds, the last lap and the laps down, and the YOU readout tells the
     person after each lap what it was worth: seconds against a typical lap, the places, the reason (the card, the war, a fall, a rider in the way).
   - THE 3D RACE (mxlive, 2026-10-18; the view is race3d.js + r3d-*.js from the development branch mxvis, mxwar/CONTRACT.md): wherever WebGL2 works, phone
     and TV alike, the race is drawn in 3D. It rides THE SAME race clock (track.js model mode keeps the clock and fires the events even while its canvas
     rests; the view asks it every frame: V3.setModel), so the 3D riders are where the time model says, in the tower's order, crashing, remounting and
     slowing under the yellow flag where it says; the cards, the tower, the YOU readout, the results and the announcers work exactly as with the 2D track.
     The 2D track is the fallback: no WebGL2, ?gl=0, the Menu's Graphics = Classic 2D, a lost GPU, a device too slow at the lowest quality. The Menu's
     Graphics row picks the quality (Auto / Fire TV / Balanced / High / Ultra) or Classic 2D, kept on this device; the camera button (and C or Play/Pause on
     a remote) cycles the view's camera presets. Over the 3D picture the tower and the YOU card sit at the edges, clear of the hero camera's rider.
     A NEW 3D RACE NEVER BLOCKS THE PAGE LONG (mxlive review fix, 2026-10-19): its world is built over short tasks (V3.prepareWorld; the next race's world is
     built while the season screen shows), then its riders, then the view compiles its shaders in parallel and first-uses them while nothing draws (race3d.js,
     the warm hold); meanwhile the race HOLDS (hold3D): the gate does not drop, the race clock does not run and no lap's cards turn, with a card over the
     picture ("The riders roll up to the gate"). A race picked up again (Continue) waits the same way, from exactly where its clock was. */
(function(){
"use strict";
var MX=window.MXWar, S=MX.Season, RC=MX.Race, RD=MX.Round, BR=MX.Brain, A=MX.Art, IDX=window.MXWarIndex;
var DATA=window.MXWarData=window.MXWarData||{};
var $=function(id){ return document.getElementById(id); };
var GAME="mxwar";
/* Game speed (SPEED-TASK.md): every computer delay and every animation x speedFactor(); animations never under 120 ms */
function speedFactor(){ return ({slow:1.75, fast:0.5})[window.bgGameSpeed] || 1 }
function sp(ms){ return Math.max(120,Math.round(ms*speedFactor())); }
function dl(ms){ return Math.round(ms*speedFactor()); }
function sleep(ms){ return new Promise(function(r){ setTimeout(r,Math.max(0,ms)); }); }
function normSpeed(v){ return v==="slow"||v==="fast"?v:"medium"; }
function normSkill(v){ return v==="easy"||v==="hard"?v:"normal"; }
function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function BG(){ return window.BGUI||null; }
function luxe(){ var B=BG(); return !!(B&&B.sheet&&B.effects&&document.documentElement.classList.contains("mx-luxe")); }
function onTV(){ return document.documentElement.hasAttribute("data-tv"); }
function icon(n){ var B=BG(); return B&&B.icon?B.icon(n):""; }
function reduced(){ var B=BG(); return document.documentElement.getAttribute("data-motion")==="reduce"||document.documentElement.getAttribute("data-effects")==="reduced"||!!(B&&B.reducedMotion&&B.reducedMotion()); }
function remPx(){ return parseFloat(getComputedStyle(document.documentElement).fontSize)||16; }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function plural(n,w){ return n+" "+w+(n===1?"":"s"); }
function ord(n){ var t=n%100; return n+((t>=11&&t<=13)?"th":(["th","st","nd","rd"][n%10]||"th")); }
function listNames(a){ return a.length<=2?a.join(" and "):a.slice(0,-1).join(", ")+" and "+a[a.length-1]; }
function subParts(parts){ return parts.map(function(s,i){ return '<span class="mx-nw">'+esc(s)+(i<parts.length-1?" ·":"")+"</span>"; }).join(" "); }
var RNAME={11:"Jack",12:"Queen",13:"King",14:"Ace",15:"Joker"};
function rankWord(r){ return RNAME[r]||String(r); }
function rankPlural(r){ return r===15?"Jokers":r===6?"6s":RNAME[r]?RNAME[r]+"s":r+"s"; }
function fmtDate(s){ try{ var d=new Date(s+"T12:00:00"); if(isNaN(d)) return s||""; return d.toLocaleDateString([], {month:"short",day:"numeric"}); }catch(e){ return s||""; } }

/* ================= registration: the new-game hooks (commit ae99bbe) ================= */
var GLYPHS={
  helmet:'<path d="M4 14a8 8 0 0 1 16-1.5V15h-6.5L12 18H6.5A2.5 2.5 0 0 1 4 15.5z"/><path d="M13.5 12.5H20"/><path d="M8 8.5l3 1"/>',
  wheel:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.2"/><path d="M12 4v5.8M12 14.2V20M4 12h5.8M14.2 12H20"/>',
  checkflag:'<path d="M5 21V4"/><path d="M5 4h13l-2.5 4L18 12H5"/><path d="M9 4v8M13 4v8M5 8h11"/>',
  board:'<path d="M4.5 6h2.5M10 6h9.5M4.5 12h2.5M10 12h9.5M4.5 18h2.5M10 18h9.5"/>',
  camera:'<rect x="3" y="7" width="12.5" height="10" rx="2"/><path d="M15.5 10.6l5-3.1v9l-5-3.1"/><circle cx="7.2" cy="10.4" r="1"/>'   /* the 3D race's camera button (original line art) */
};
var registered=false;
function register(){
  var B=BG(); if(!B||registered) return; registered=true;
  if(B.icon&&B.icon.add){ Object.keys(GLYPHS).forEach(function(k){ B.icon.add(k,GLYPHS[k]); }); if(B.icon.seal&&B.icon.seal.set) B.icon.seal.set(GAME,"helmet"); }
  if(B.stage&&B.stage.register) B.stage.register(GAME,{motifs:["helmet","checkflag","helmet","checkflag"]});
}
/* the music: a driving rock style with its own 10 original song titles (Sound.addStyle, sound.js) */
if(window.Sound&&Sound.addStyle&&!(Sound.hasStyle&&Sound.hasStyle(GAME))){
  Sound.addStyle(GAME,{ scales:["mixo","minor","dorian"], bpm:[132,156], swing:0, sev:true, leadVol:0.08, waves:["sawtooth","square","square"], bassKind:"pulse",
    progs:[[0,6,3,4],[0,3,4,4],[0,5,6,4],[0,4,6,5],[0,3,6,4],[0,6,4,3],[0,4,3,0],[0,5,3,4]],
    bridge:[[3,4,5,5],[6,5,4,4],[3,6,4,4],[5,4,3,4]],
    rhythms:[[1,1,0,1,1,0,1,1],[1,0,1,1,0,1,1,0],[1,1,1,0,1,1,0,1],[1,0,1,0,1,1,1,1]],
    chordSteps:[0,4,7],
    drums:[{kick:[1,0,0,1,1,0,0,0],snare:[0,0,1,0,0,0,1,0],sv:0.09,hat:[1,1,1,1,1,1,1,1],hv:0.035},{kick:[1,0,1,0,1,0,1,0],snare:[0,0,1,0,0,1,1,0],sv:0.08,hat:[1,0,1,0,1,0,1,0],hv:0.04},{kick:[1,1,0,0,1,0,1,0],snare:[0,0,1,1,0,0,1,1],sv:0.07,hat:[0,1,0,1,0,1,0,1],hv:0.04}],
    titles:["Gate Drop","Holeshot Highway","Whoop Section","Last Chance Qualifier","Main Event Lights","Berm Burner","Thirty Seconds to Gate","Checkered at Midnight","Two-Stroke Thunder","Podium Spray"] },
    {wave:"sawtooth",reg:-1});
}

/* ================= state ================= */
/* the rules a new season starts with: the CEO's FIVE changes from Three-card War (his War rules screen, 2026-12-20): out of cards in a war = you lose, Jokers shuffled in
   and wild, Deuces wild, Aces wild (Decks by player count is the beat model's own: 52 cards a rider whatever the "cards" row says). STD_WAR is Three-card War as
   published, only the reference the lobby counts the changes against; a saved season keeps the rules it was made with (season.js stores them) */
var STD_WAR={version:"three",onlyTied:true,outLoses:false,noDown:false,deucesWild:false,acesWild:false,jokersWild:false,wildAs:"top",form:false,real:"real",fg:"on",cards:"auto"};
var DEF_WAR={version:"three",onlyTied:true,outLoses:true,noDown:false,deucesWild:true,acesWild:true,jokersWild:true,wildAs:"top",form:false,real:"real",fg:"on",cards:"auto"};   /* (real: "Real riders' strength", brief 65/77: Realistic for a new season; STD_WAR has it too, so it is not counted as a changed War rule) */
var cfg={series:"sx",sid:null,one:false,oneN:null,humans:1,length:"real",speed:"medium",skill:"normal",auto:false,others:"ask",fill:"full",nonTitle:true,quali:"on",fantasy:"on",rivals:"on",rough:"on",injuries:"on",ruts:"on",war:{}};
var G=null, gen=0, timer=null, busy=false, intent=0, skipQ=false;   /* skipQ: "Skip to the finish" confirmed while a battle plays (never lost) */
var ui={view:"season",rc:null,finished:-1,winShown:-1,result:false,rulesOpen:false,cont:false,order:[],lap:0,lastCards:{},bikes:{},sayN:0,
  pendRound:null,pendSeason:null,lastDone:null,showAll:false,shown:false,sheetGo:null,log:[],flipBusy:false,newOk:false};
var disp=null;   // the counts on show while a battle plays (they follow the cards, not the engine)
var LONG={sx:"AMA Supercross",mx:"AMA Pro Motocross",smx:"SuperMotocross Playoffs"};
var SHORTS={sx:"Supercross",mx:"Motocross",smx:"SMX Playoffs"};
var LEN_NAME={real:"Real length",half:"Half length"};

function seasonsOf(series,k){ var CL=MX.Class; if(CL) return CL.years(IDX,series,k||"p"); return IDX.seasons.filter(function(s){ return s.series===series; }).sort(function(a,b){ return b.year-a.year; }); }
function classOf(id){ var si=seasonInfo(id); return MX.Class&&si?MX.Class.key(si):"p"; }   /* the class of a season: p premier, s the small class, e / w East / West, m the 250 beside the 500 (class.js) */
function seasonInfo(id){ return IDX.seasons.filter(function(s){ return s.id===id; })[0]||null; }
function fixSeason(){
  if(!LONG[cfg.series]) cfg.series="sx";
  var si=seasonInfo(cfg.sid);
  if(!si||si.series!==cfg.series){ var list=seasonsOf(cfg.series); cfg.sid=list.length?list[0].id:null; }
  else if(si.tier&&MX.Class){ cfg.sid=MX.Class.baseId(si.id); }   /* both classes every race day: no Class row; an old setting that names a smaller class goes to the premier of that year */
}
function warOpts(){ var o={}, k, w=cfg.war||{}; for(k in DEF_WAR) o[k]=DEF_WAR[k]; for(k in w) if(DEF_WAR.hasOwnProperty(k)) o[k]=w[k];
  /* Real riders' strength: a setting saved before the row (it has the old "Real form" switch and no strength) keeps its meaning: form off = Off, form on = the old edges */
  if(w.real===undefined&&w.form!==undefined) o.real=w.form?"form":"off"; o.form=o.real==="form";
  return o; }
function seasonOpts(){ return {one:cfg.one?cfg.oneN:null,length:cfg.length,war:warOpts(),fill:cfg.fill,nonTitle:cfg.nonTitle,skill:cfg.skill,quali:cfg.quali,fantasy:cfg.fantasy,rivals:cfg.rivals,rough:cfg.rough,injuries:cfg.injuries,ruts:cfg.ruts}; }
function liveGame(){ return !!(G&&!G.over); }
function setupShown(){ return $("setup").style.display!=="none"; }
function paused(){ return !!G&&setupShown(); }
function rider(id){ return G.riders[id]; }
function isHumanId(id){ var r=G&&G.riders[id]; return !!(r&&r.kind==="human"); }
function seatId(s){ return ui.rmap?ui.rmap[s]:(G&&G.rmap?G.rmap[s]:null); }

function toast(m,o){
  m=tvWords(m); var t=$("toast"); t.textContent=m; var B=BG();
  if(luxe()&&B.toast){ B.toast(m,Object.assign({icon:"info",ms:2600},o||{})); return; }
  t.classList.add("show"); clearTimeout(toast._t); toast._t=setTimeout(function(){ t.classList.remove("show"); },2200);
}
function focusIn(el){ var B=BG(); if(!el) return; if(B&&B.focus&&B.focus.enabled) B.focus.set(el); else { try{ el.focus({preventScroll:true}); }catch(e){ el.focus(); } } }
function focusTV(el){ var B=BG(); if(el&&B&&B.focus&&B.focus.enabled&&onTV()&&el.isConnected&&!el.hidden&&el.getClientRects().length&&!el.disabled) B.focus.set(el); }
function armBack(){ var B=BG(); if(B&&B.back&&B.back.arm) B.back.arm(); }
function hubHref(){ var B=BG(); return B&&B.back&&B.back.hub?B.back.hub():"../index.html"; }

/* ================= the announcers (mxwar/booth.js = MXWar.Booth; mxwar/announce.js is the commentator, ui/voice.js the voice) =================
   The booth is fed the SAME event arrays this page plays (startRace, step / apply, simRace) and says what the commentator decides, one line at a time,
   with captions in the band under the track (on top, over a sheet or the season). The Menu (setup) pauses it; the battle board and the other
   sheets that are not part of the show silence it; a save keeps its memory. The race view tells it what is on screen through ONE function,
   annShown: the 2D view calls it for the crash, the holeshot and the flag, the 3D view will call it for a pass and a lapped rider too.
   Settings (On / Captions only / Off, Chatter, volume, the two voices) are kept on this device; Off adds nothing to the page and slows nothing. */
var BOOTH=null, QUIET_BOXES=["boardBox","fullBox","newBox","lineBox","skipBox","timesBox","qualBox","pickBox","fanBox","rivBox"], capEls=null;
function annOn(){ return !!(BOOTH&&BOOTH.callsRace()); }
function annFeed(ev){ if(BOOTH&&G) try{ BOOTH.feed(G,ev); }catch(e){} }
function annShown(kind,info){ if(BOOTH) try{ BOOTH.shown(kind,info); }catch(e){} }
/* the camera goes where the announcers talk: the booth tells the 3D director what each line is about (the story: kind, the riders' seats, how long) the moment the line starts (r3d-cams.js focus) */
/* E1: what the picture can show (the announcer begins no filler about a rider the camera cannot show, and is quiet in an instant replay) */
var annPicture={ reach:function(seats){ if(!(V3&&V3.canSeat&&race3D())) return 1; var all=2; for(var i=0;i<seats.length;i++){ var c=V3.canSeat(seats[i]); if(c<0) return 0; if(!c) return 0; if(!V3.see(seats[i])) all=1; } return all; }, replaying:function(){ try{ return !!(V3&&V3.replaying&&race3D()&&V3.replaying()); }catch(e){ return false; } }, age:function(){ try{ return V3&&V3.shotAge&&race3D()?V3.shotAge():99; }catch(e){ return 99; } }, crash:function(){ try{ return !!(V3&&V3.crashOn&&race3D()&&V3.crashOn()); }catch(e){ return false; } }, tear:function(){ try{ return V3&&V3.tearNow&&race3D()?V3.tearNow():null; }catch(e){ return null; } } };
function annCut(id){ if(!(V3&&V3.storyReady&&race3D())) return true; try{ return V3.storyReady(id); }catch(e){ return true; } }
function annVoice(id){ if(V3&&V3.voiceStart&&race3D()) try{ V3.voiceStart(id); }catch(e){} }
function annStory(st){ if(V3&&V3.focus&&race3D()) try{ V3.focus(st); }catch(e){} }
/* the race clock the picture is at (the view riding the time model): the commentator reads its gaps, places and lap times at that moment */
function annClock(){ var T=TRK; if(!T||!T.model||!T.model()||!ui.rc||!ui.rc.tm||ui.view!=="race") return null; return {t:T.clock(),rate:T.rate>0?T.rate:1}; }
function annNew(st){ annShow(""); if(ui.gate){ try{ ui.gate.d.cancel(); }catch(e){} ui.gate=null; } if(BOOTH) try{ BOOTH.newSeason(st||null); }catch(e){} }
function annLeave(keep){ if(BOOTH&&BOOTH.leave) try{ BOOTH.leave(keep||""); }catch(e){} }   /* brief 106: the race is over and its screen is gone: the announcers stop at once (keep: "round" the podium, "season" the champion) */
function annTrack(layout,sectionAt){ if(BOOTH) try{ BOOTH.setTrack({layout:layout||null,sectionAt:sectionAt||null}); }catch(e){} }
function sheetIsOpen(id){ var B=BG(), el=$(id); if(!el) return false; if(luxe()&&B.sheet.isOpen) return B.sheet.isOpen(el); return el.classList.contains("show"); }
function quietUp(){ for(var i=0;i<QUIET_BOXES.length;i++) if(sheetIsOpen(QUIET_BOXES[i])&&!(ui.annShow&&(QUIET_BOXES[i]==="qualBox"||QUIET_BOXES[i]==="pickBox"))) return true; return false; }   /* fix61: before a round the qualifying sheet and the picks are part of the show */
/* fix61 (brief 121): the announcers talk over the qualifying sheet and the picks of the round to come (announce.js show61): kind "quali" | "picks"; "" = that is over (the line-up, the season screen) */
function annShow(kind){ if(!kind&&!ui.annShow) return; ui.annShow=!!kind; ui.capFor=""; document.body.classList.toggle("mx-annshow",!!kind); if(BOOTH&&BOOTH.phase&&G) try{ BOOTH.phase(kind||"showend",{G:G}); }catch(e){} }
/* these two sheets fill the screen (above them is no room for a caption): the words have a strip of their own in the sheet, above its buttons (shown only while the announcers are on and talk there) */
var CAPSTRIP='<div class="mx-showcap" aria-hidden="true"><span class="mx-capidle">Adam and Eric on the call</span></div>';
/* the strip costs the riders' list about 5 rem. A low phone does not have them (a Galaxy in Chrome, an iPhone in Safari: no whole row of the picks was left to tap): there the strip gives way, the list keeps all its
   room and the words lie over the sheet's head (title and subtitle) while they are spoken. Measured when a sheet of the show opens and when the window changes: with the strip the picks have to keep two whole rows,
   the qualifying list what the same phone needs for that (its sheet has about 10 rem more room for the list, so both sheets of a phone go the same way). A sheet that scrolls as a whole (a phone on its side) has no
   place for a strip either. The TV always keeps its strip */
function capRoom(st,sc){
  var k=st.id+"|"+window.innerWidth+"x"+window.innerHeight, l=st.querySelector(".mx-ql,.mx-pk__l"), acts=st.querySelector(".mx-sacts"), rem, h; if(k===ui.capFor||!l||!acts) return; ui.capFor=k;
  if(sc.nextSibling!==acts) acts.parentNode.insertBefore(sc,acts); if(onTV()) return;
  rem=parseFloat(getComputedStyle(document.documentElement).fontSize)||16; h=l.clientHeight;
  if(st.scrollHeight>st.clientHeight+2||(l.scrollHeight>h+2&&h<(st.id==="qualBox"?16.4:6)*rem)) st.querySelector(".mx-shd").appendChild(sc);
}
function showCap(el,st){   /* where the caption goes: {b, l, w} from the strip of the open sheet, or null; away = there is no room for it now (a low phone: the head is scrolled out of sight) */
  var sc=ui.annShow&&st&&st.querySelector?st.querySelector(".mx-showcap"):null, q, h=el.offsetHeight, away, on; if(!sc) return null; capRoom(st,sc); q=sc.getBoundingClientRect(); if(q.height<8) return null;
  away=sc.parentNode.className==="mx-shd"&&(q.top<st.getBoundingClientRect().top||h>q.height); on=!away&&el.classList.contains("is-on"); if(sc.classList.contains("is-talk")!==on) sc.classList.toggle("is-talk",on);
  return {b:Math.round(window.innerHeight-(q.top+q.bottom+h)/2),l:Math.round(q.left+8),w:Math.round(q.width-16),away:away};
}
/* asked on every tick: the Menu pauses the booth, a sheet that is not the show silences it; and where the captions show: in the band under the
   track while the race is on screen, on top (just above the open sheet, or under the top bar) otherwise */
function annCtx(){
  var hold=!!G&&setupShown(), quiet=!hold&&quietUp(), B=BG();
  var top=!setupShown()&&(ui.view!=="race"||sheetUp());   /* never over the Menu (its "Hear the announcers" shows its line in the page itself) */
  if(top!==ui.capTop){ ui.capTop=top; document.body.classList.toggle("mx-capfix-on",top); }
  if(top&&capEls&&capEls.top){
    var st=B&&B.sheet&&B.sheet.top?B.sheet.top():null, r=st?st.getBoundingClientRect():null, off=r&&r.top>0?Math.round(window.innerHeight-r.top+8):"";
    var el=capEls.top.el, sc=showCap(el,st), sw=sc?sc.l+"|"+sc.w+(sc.away?"|away":""):""; if(sc) off=sc.b;
    var tight=!sc&&r&&r.top<Math.max(120,el.offsetHeight+60); if(tight) sw="tight";   /* a sheet that fills the screen leaves no room above it: no caption over its title */
    if(sw!==(ui.capIn||"")){ ui.capIn=sw; el.classList.toggle("is-in-sheet",!!sc); el.classList.toggle("is-away",!!(sc&&sc.away)||tight); if(sc){ el.style.setProperty("--cap-left",sc.l+"px"); el.style.setProperty("--cap-w",sc.w+"px"); } }
    if(el.getAttribute("data-b")!==String(off)){ el.setAttribute("data-b",String(off)); if(off!=="") el.style.setProperty("--cap-bot",off+"px"); else el.style.removeProperty("--cap-bot"); }
    if(st!==ui.capSheet){ ui.capSheet=st; el.classList.toggle("is-over-sheet",!!st); }
  }
  return {hold:hold,quiet:quiet};
}
function annSync(){ if(BOOTH) try{ BOOTH.tick(annCtx()); }catch(e){} }
/* the page's mode: html[data-ann] adds the caption band under the track (Off leaves the page exactly as it was) */
function annMode(){
  var on=annOn(), h=document.documentElement;
  if(on!==h.hasAttribute("data-ann")){ if(on) h.setAttribute("data-ann",""); else h.removeAttribute("data-ann"); if(G&&!setupShown()&&ui.view==="race"&&ui.rc) setTimeout(function(){ layoutArena(); if(!busy) renderRace(); },0); }
}
/* the people's own spelling of how to say their name: typed in the rider card, kept by name on this device */
function annNames(){ var m={}, a=MX.Booth?MX.Booth.say.all():{}; for(var k in a) m[k]=a[k]; return m; }
/* the start procedure at the gate (booth.js): a person's tap runs it, watching or Auto lets it run by itself; null = the announcers are Off */
function annGate(rc,hs){
  if(!annOn()) { if(ui.gate){ try{ ui.gate.d.cancel(); }catch(e){} ui.gate=null; } return false; }
  var key=gk()+"|"+G.rkey, people=hs.length>0&&!cfg.auto, my=gen;
  if(!ui.gate||ui.gate.key!==key||ui.gate.d.state().cancelled){
    var d=BOOTH.gate({G:G,label:ui.label,people:people,
      drop:function(){ if(my!==gen||!G||ui.rc!==rc||rc.phase!=="gate"||rc.over) return true; if(busy||setupShown()||ui.view!=="race"||hold3D()||gateWait3D()>0) return false; var ok=act({t:"drop"}); if(ok) ui.gate=null; return !!ok; },   /* (hold3D: the 3D picture is not ready yet, or has shown the gate only a moment: asked again at the booth's next tick) */
      rev:function(ms){ return my===gen?gateRev(ms):false; },   /* brief 91: the engines rev for ms before the drop (the 3D view and its sound; false = nothing to rev: the drop does not wait) */
      stage:function(name){ if(my!==gen) return; try{ if(V3&&V3.gateBoard) V3.gateBoard(name); }catch(e){}   /* (the 3D gate's own 30-second board: r3d-gatesteel.js) */
        if(name==="board") banner("30-second board","The riders are on the gate",dl(1700),"is-calm");
        else if(name==="side") banner("Board sideways","The gate drops any moment",dl(1500),"is-calm");
        syncControls(); }});
    if(!d) return false;
    ui.gate={d:d,key:key};
  }
  ui.gate.d.people(people);
  if(intent){ intent=0; ui.gate.d.go(); }
  else if(people) focusTV($("flipBtn"));
  syncControls();
  return true;
}
/* brief 91: THE REV before every drop (3D): the engines go up to the limiter for REVMS, then the gate drops with the boom. The booth asks for it through its own stages; with the announcers Off gateRevDrop() does the same for the plain drop */
var REVMS=2200; var revT=0;
function gateRev(ms){ if(!race3D()) return hold3D()?"wait":false; return V3&&V3.revUp&&V3.revUp(ms||REVMS)?true:"wait"; }   /* ("wait": the 3D picture is wanted but still loading: the booth asks again) */
function gateRevDrop(my,fn){   /* true = the drop waits for the revs and fn runs after them; false = no revs (2D): drop now. A 3D picture still loading is waited for (20 s at most), never dropped in silence (round 1) */
  if(!race3D()&&!hold3D()) return false;
  if(ui.revWait===my) return true;
  var rc=ui.rc, tries=0, away=false; ui.revWait=my; syncControls();
  /* a timer of their own: the turn's timer (later) is cleared by drive() at every touch (a second tap, the Auto switch, the Menu opened and closed, back from another app), and then nobody dropped the gate any more */
  function at(f,ms){ clearTimeout(revT); revT=setTimeout(function tick(){
    if(my!==gen) return;
    if(!G||ui.rc!==rc||rc.phase!=="gate"||rc.over){ ui.revWait=0; return; }   /* (skipped to the finish meanwhile) */
    if(paused()||busy||(typeof document!=="undefined"&&document.hidden)){ away=true; revT=setTimeout(tick,200); return; }   /* the Menu or another app is in front: the gate waits */
    if(away){ away=false; revT=setTimeout(tick,400); return; }   /* (back: the picture and the engines are there a moment, then it drops) */
    f(); },ms); }
  function go(){ var r=gateRev(REVMS); if(r===true) at(drop,REVMS+40); else if(r==="wait"&&++tries<80) at(go,250); else drop(); }   /* (false: the 3D view is gone, nothing revs: it drops now) */
  function drop(){ if((hold3D()||race3D()&&V3.revState&&!V3.revState().on)&&++tries<80){ go(); return; } ui.revWait=0; fn(); }   /* (a 3D picture built anew meanwhile (Graphics in the Menu) is still getting ready, or has not revved yet) */
  go();
  return true;
}
/* the TV has a remote, not fingers: "tap" becomes "press OK" in every line the page writes for the screen */
function tvWords(t){ if(!onTV()||!t) return t; return String(t).replace(/tap Start now to/g,"press OK to").replace(/\bTap to\b/g,"Press OK to").replace(/\btap to\b/g,"press OK to").replace(/\bTap again\b/g,"Press OK again").replace(/\btap (the|a|your|one) /g,"pick $1 ").replace(/\bTap\b/g,"Press OK").replace(/\btap\b/g,"press OK").replace(/\btapped\b/g,"pressed"); }
function annGateText(gs,people,watch){   /* the status line at the gate: it says what the button does (people: a person decides; watch: nobody of this phone races; else Auto) */
  if(gs&&gs.stage==="board") return "The board is up. Tap again to drop now.";
  if(gs&&gs.stage==="side") return "The board is sideways: the gate drops any moment.";
  if(gs&&gs.stage==="rev") return "The engines are revving: the gate drops!";
  if(gs&&gs.stage==="drop") return "The gate drops!";
  return people?"Riders ready.":watch?"The show is on: tap Start now to skip.":"The show is on: tap Start now to skip.";
}
function annGateStage(){ var g0=ui.gate&&ui.gate.d?ui.gate.d.state():null; return g0&&!g0.done&&!g0.cancelled?g0:null; }

/* ================= the season files (one per year, loaded on demand; sw.js caches each on first use) ================= */
var loading={};
/* brief 119 (the CEO, 2026-12-24: "I told you I wanted the real tracks"): the season's own Supercross tracks (data/tracks-<season>.js, layouts.js trackFile) come with the season's file. A season that has none, a file
   that does not load or takes too long: the round rides the template, never an error. The same rule on the Party TV (firestick/games/mxwar.js). */
var trkLoad={};
function loadTracks(id){
  if(MX.Class) id=MX.Class.baseId(id)||id;   /* a smaller-class season rides its premier twin's tracks */
  var f=null; try{ f=MX.Layouts&&MX.Layouts.trackFile?MX.Layouts.trackFile(id):null; }catch(e){ f=null; }
  if(!f||(window.MXWarTracksSX&&window.MXWarTracksSX[id])) return Promise.resolve();
  if(!trkLoad[id]) trkLoad[id]=new Promise(function(res){
    var s=document.createElement("script"), t=setTimeout(res,6000); s.src=f; s.async=true;
    s.onload=function(){ clearTimeout(t); res(); }; s.onerror=function(){ clearTimeout(t); delete trkLoad[id]; s.remove(); res(); };
    document.head.appendChild(s);
  });
  return trkLoad[id];
}
function loadSeason(id){
  var tr=loadTracks(id), withTracks=function(D){ return tr.then(function(){ return D; }); };
  if(DATA[id]) return withTracks(DATA[id]);
  return seasonFile(id).then(withTracks);
}
/* brief 119: the tag of a round whose course is the real one (traced on the official map, or measured); nothing on a round whose course is made up, nor where the race is drawn in the classic 2D picture (it draws no real course).
   The season screen is often there before the course scripts and the tracks' file (load3D comes 0.7 s after it): the tag waits hidden, realTags() shows it when they have come */
function realOn(i){ var c=G&&G.cal[i]; if(!c||!want3D()||v3state==="failed") return false; try{ return !!(MX.Layouts&&MX.Layouts.realTrack(G.series,G.year,c.n||(i+1),c)); }catch(e){ return false; } }
function realTag(i){ return ""; }   /* (the "Real track" tag is gone: it pushed the dates off the calendar) */
function realTags(){ var L=document.querySelectorAll("[data-real]"), i; for(i=0;i<L.length;i++) L[i].hidden=!realOn(+L[i].getAttribute("data-real")); }
function seasonFile(id){
  if(loading[id]) return loading[id];
  loading[id]=new Promise(function(res,rej){
    var s=document.createElement("script"); s.src="data/"+id+".js"; s.async=true;
    s.onload=function(){ if(DATA[id]) res(DATA[id]); else { delete loading[id]; rej(new Error("no data")); } };
    s.onerror=function(){ delete loading[id]; s.remove(); rej(new Error("load")); };
    document.head.appendChild(s);
  });
  return loading[id];
}

/* ================= the riders on this device: name (BGUI.names), number and team (make), remembered here ================= */
var RKEY="bg_mxwar_riders", rxs=[];
function readRiders(){ try{ var a=JSON.parse(localStorage.getItem(RKEY)||"[]"); rxs=Array.isArray(a)?a:[]; }catch(e){ rxs=[]; } }
function writeRiders(){ try{ localStorage.setItem(RKEY,JSON.stringify(rxs.slice(0,8))); }catch(e){} }
var DEF_BIKES=["Honda","Yamaha","Kawasaki","Suzuki","KTM","Husqvarna","GasGas","Honda"];
function rx(i){ var r=rxs[i]; if(!r||typeof r!=="object") r=rxs[i]={}; if(!r.bike) r.bike=DEF_BIKES[i%8]; if(r.num==null) r.num=""; return r; }
function cleanNum(v){ return String(v==null?"":v).replace(/\D/g,"").slice(0,3); }
var nameUI=null;
function humanNames(n){ var B=BG(); if(!n) return []; if(nameUI&&B&&B.names) return B.names.list(n,nameUI.values()); var a=[]; for(var i=0;i<n;i++) a.push(n===1?"You":"Player "+(i+1)); return a; }
function bikeOptions(cur){
  var list=A.MODERN.slice(), si=seasonInfo(cfg.sid), D=si&&DATA[si.id];
  if(D) list=list.filter(function(m){ return D.riders.some(function(r){ return r.bike===m; }); });   /* (facts audit: only makes that raced that season: no GasGas in 1980) */
  if(D) D.riders.forEach(function(r){ if(r.bike&&list.indexOf(r.bike)<0) list.push(r.bike); });
  if(cur&&list.indexOf(cur)<0) list.push(cur);
  return list.map(function(b){ return '<option value="'+esc(b)+'"'+(b===cur?" selected":"")+">"+esc(b)+"</option>"; }).join("");
}
/* number 33 (the CEO, 2026-12-26: "you can ask ... how to say your first and last name, like how to pronounce it. You can type it in there"): first name, last name and how each is said; the line under them says what Adam and
   Eric (or this device's voice) will call the person, and "Hear it" says it. Kept on this device by the typed name (MX.Booth.say.prof) */
function sayName(i){ return humanNames(cfg.humans)[i]||""; }
function sayProf(i){ var nm=sayName(i), S=MX.SayNames; if(!S||!nm) return {f:"",l:"",sf:"",sl:""}; var p=MX.Booth&&MX.Booth.say.prof?MX.Booth.say.prof(nm):null; if(p) return p; if(/^(you|player \d+)$/i.test(nm)) return {f:"",l:"",sf:"",sl:""}; var old=MX.Booth?MX.Booth.say.get(nm):"", s=S.split(nm); return {f:s.f,l:s.l,sf:s.l?"":old,sl:""}; }
function sayBlock(i){ if(!MX.SayNames) return ""; var p=sayProf(i), inp=function(k,lab,ph){ return '<label>'+lab+'<input class="bg-input" type="text" maxlength="60" autocomplete="off" autocapitalize="words" spellcheck="false" data-sy="'+k+'" data-i="'+i+'" value="'+esc(p[k]||"")+'" placeholder="'+ph+'"></label>'; };
  return '<div class="mx-sayb" data-sayb="'+i+'"><button type="button" class="mx-sayb__t bg-focus" data-syt="'+i+'" aria-expanded="false"><span><b>How do you say your name?</b><small data-sys="'+i+'">'+esc(sayShort(p,i))+'</small></span><span class="mx-chev" data-icon="chevron" aria-hidden="true"></span></button>'+
    '<div class="mx-sayb__b" hidden><div class="mx-rx">'+inp("f","First name","First")+inp("l","Last name","Last")+'</div><div class="mx-rx">'+inp("sf","First sounds like","MAV-er-ick")+inp("sl","Last sounds like","COO-per")+'</div><p data-syn="'+i+'" aria-live="polite">'+esc(sayNote(p,i))+'</p>'+(MX.SayClose?MX.SayClose.html("solo",i):'<button type="button" class="bg-btn bg-btn--secondary bg-btn--block" data-syh="'+i+'">Hear it</button>')+'</div></div>'; }
/* number 40: the names of the people at home out of the big bank (namebank.js): asked for when the page opens, when a race day starts and when a saved one comes back */
function bankNames(){ if(!MX.NameBank) return; var L=G&&!setupShown()?G.humans.map(function(id){ return G.riders[id].name; }):humanNames(cfg.humans); MX.NameBank.ensure(L.map(function(n){ return (MX.Booth&&MX.Booth.say.prof?MX.Booth.say.prof(n):null)||n; })); }
if(MX.NameBank) MX.NameBank.onNew(function(){ for(var i=0;i<cfg.humans;i++) try{ sayPaint(i); }catch(e){} });
/* Hear it and Save, and the closest recorded names for a name nobody recorded (sayclose.js, the same row as on the phones of Party Mode); with this device's own voice Hear it says the name as before */
if(MX.SayClose) MX.SayClose.host("solo",{old:function(i){ if(recVoice()) return false; sayHear(i); return true; },save:function(p,cb,i){ var nm=sayName(i); if(nm&&MX.Booth&&MX.Booth.say.setProf) MX.Booth.say.setProf(nm,p); sayPaint(i,p); cb("Saved in the game. "+sayShort(p,i)+"."); }});
function recVoice(){ var C=MX.BoothClips; try{ return !!(C&&C.on&&C.on()); }catch(e){ return false; } }
function sayNote(p,i){ var S=MX.SayNames, c=S.clean(p); if(!c) return "The announcers use last names, and now and then first and last."; if(recVoice()) return S.note(c,rx(i).bike); return "This device\u2019s voice will call you "+(c.l||c.f)+(c.f&&c.l?", and now and then "+c.f+" "+c.l:"")+"."; }
function sayShort(p,i){ var S=MX.SayNames, c=S.clean(p); if(!c) return "Tell the announcers"; if(!recVoice()) return "They call you "+(c.l||c.f); var v=S.voice(c); return "They call you "+(v.last?S.spoken(c):v.first?c.f:"the "+(rx(i).bike||"home")+" rider"); }
function sayRead(i){ var o={}; document.querySelectorAll('#nameCard [data-sy][data-i="'+i+'"]').forEach(function(e){ o[e.getAttribute("data-sy")]=e.value; }); return o; }
function sayPaint(i,p){ var n=document.querySelector('#nameCard [data-syn="'+i+'"]'), s=document.querySelector('#nameCard [data-sys="'+i+'"]'); p=p||sayProf(i); if(n) n.textContent=sayNote(p,i); if(s) s.textContent=sayShort(p,i); }
function sayHear(i){ var S=MX.SayNames, c=S.clean(sayRead(i)), C=MX.BoothClips; if(!c) return; /* first AND last name (the CEO, 2026-12-26: "The Hear It option only says my first name"): both from the recording when it has both; when it lacks one, this device's voice says the whole name the way it was typed */
  if(recVoice()){ var v=S.voice(c), all=(!c.l||v.last)&&(!c.f||v.first)&&v.call; if(all){ var two=v.last&&v.first, ok2=two&&C.pairOk&&C.pairOk("a",v.first+",",v.last+"!"); C.sayUnits(two?[v.first+","+(ok2?"\u2060":""),v.last+"!"]:[v.call+"!"],two?c.f+" "+c.l:(v.last?c.l:c.f)); return; } }
  try{ var V=window.BGVoice; if(V&&V.speak){ var w=function(a,b){ return b?String(b).toLowerCase():a; }; V.stop(); V.speak([c.f?w(c.f,c.sf):"",c.l?w(c.l,c.sl):""].join(" ").trim(),{who:"a",interrupt:true,priority:2,ttl:15000,tier:"T1"}); } }catch(e){} }
function mountNames(){
  var B=BG(); if(!B||!B.names||nameUI) return;
  nameUI=B.names.mount("#nameCard",{count:Math.max(1,cfg.humans),seat:function(i){ return i+1; },onChange:function(){ syncStart(); syncSay(); },
    label:function(i,n){ return n>1?"Rider "+(i+1)+" name":"Your name"; },
    extra:function(i){ var r=rx(i); return '<div class="mx-rx"><label>Team<select class="bg-select" data-rx="bike" data-i="'+i+'">'+bikeOptions(r.bike)+"</select></label>"+
      '<label>Number<input class="bg-input" type="text" inputmode="numeric" maxlength="3" autocomplete="off" data-rx="num" data-i="'+i+'" value="'+esc(r.num)+'" placeholder="Any"></label></div>'+
      '<p class="mx-numst" data-rx="st" data-i="'+i+'" aria-live="polite"></p><div class="mx-free" data-rx="free" data-i="'+i+'"></div>'+
      sayBlock(i); }});
  var nc=$("nameCard");
  nc.addEventListener("input",function(e){ var t=e.target; if(!t.getAttribute||t.getAttribute("data-rx")!=="num") return; var v=cleanNum(t.value); if(v!==t.value) t.value=v; rx(+t.getAttribute("data-i")).num=v; writeRiders(); syncNums(); });
  nc.addEventListener("change",function(e){ var t=e.target, k=t.getAttribute&&t.getAttribute("data-rx"); if(!k||k==="st"||k==="free") return;
    if(k==="say"){ var nm=humanNames(cfg.humans)[+t.getAttribute("data-i")]; if(nm&&MX.Booth){ MX.Booth.say.set(nm,t.value); t.value=MX.Booth.say.get(nm); } return; }   /* the announcers' spelling of the name, kept by name */
    var r=rx(+t.getAttribute("data-i")); if(k==="bike") r.bike=t.value; else r.num=cleanNum(t.value); writeRiders(); syncNums(); });
  nc.addEventListener("input",function(e){ var t=e.target; if(!t.getAttribute||!t.getAttribute("data-sy")) return; var i=+t.getAttribute("data-i"), o=sayRead(i); if(MX.Booth&&MX.Booth.say.setProf) MX.Booth.say.setProf(sayName(i),o); sayPaint(i,o); });
  nc.addEventListener("change",function(e){ var t=e.target; if(t.getAttribute&&t.getAttribute("data-rx")==="bike") setTimeout(function(){ sayPaint(+t.getAttribute("data-i")); },0); });
  nc.addEventListener("click",function(e){ var q=e.target.closest?e.target.closest("[data-syt],[data-syh]"):null; if(!q) return; if(q.hasAttribute("data-syh")){ sayHear(+q.getAttribute("data-syh")); return; } var y=q.getAttribute("aria-expanded")!=="true"; q.setAttribute("aria-expanded",String(y)); q.nextElementSibling.hidden=!y; });
  setTimeout(function(){ try{ bankNames(); }catch(e){} },1500);
  nc.addEventListener("click",function(e){ var b=e.target.closest&&e.target.closest("button[data-free]"); if(!b) return; var i=+b.getAttribute("data-i"), n=b.getAttribute("data-free"); rx(i).num=n; writeRiders();
    var inp=nc.querySelector('input[data-rx="num"][data-i="'+i+'"]'); if(inp) inp.value=n; syncNums(); focusIn(inp); });
}
/* v2 numbers (the CEO ~18:25): "you should be able to choose your own number or a number available for the season ... you can't have the same
   number as another rider for that year". Every rider of the season holds their own number (real, or assigned where no source gives one);
   a taken number is refused with who holds it, and the nearest free numbers are offered. */
function numState(i){
  var r=rx(i), v=r.num, si=seasonInfo(cfg.sid), D=si&&DATA[si.id];
  if(v===""||v==null) return {ok:true,t:"Any free number: one is picked for you."};
  var n=+v;
  for(var j=0;j<i;j++){ var o=rx(j); if(o.num!==""&&+o.num===n) return {ok:false,t:"#"+n+" is already "+(cfg.humans>1?"Rider "+(j+1)+"'s":"taken")+" number.",n:n}; }
  if(!D) return {ok:true,t:"Checking the "+(si?si.year:"")+" numbers...",wait:true};
  var h=D.riders.filter(function(x){ return x.num===n&&x.ns!=="a"; })[0];   /* an assigned number (no source gives it) is yours to take */
  if(h) return {ok:false,t:"#"+n+" is taken in "+D.year+": "+h.name+(h.bike?" ("+h.bike+")":"")+" rides it"+(h.ns==="a"?" (a number assigned for the game)":"")+".",n:n};
  return {ok:true,t:"#"+n+" is free in "+D.year+"."};
}
function freeNear(n,k){
  var si=seasonInfo(cfg.sid), D=si&&DATA[si.id], used={}, out=[];
  if(D) D.riders.forEach(function(x){ if(x.num!=null&&x.ns!=="a") used[x.num]=1; });
  for(var j=0;j<cfg.humans;j++){ var o=rx(j); if(o.num!=="") used[+o.num]=1; }
  for(var d=1;d<1000&&out.length<k;d++){ if(n-d>=1&&!used[n-d]) out.push(n-d); if(out.length<k&&n+d<=999&&!used[n+d]) out.push(n+d); }
  return out.sort(function(a,b){ return a-b; });
}
function syncNums(){
  var nc=$("nameCard"); if(!nc) return;
  for(var i=0;i<cfg.humans;i++){
    var st=nc.querySelector('[data-rx="st"][data-i="'+i+'"]'), fr=nc.querySelector('[data-rx="free"][data-i="'+i+'"]'), inp=nc.querySelector('input[data-rx="num"][data-i="'+i+'"]'); if(!st) continue;
    var x=numState(i); st.textContent=x.t; st.classList.toggle("is-bad",!x.ok); st.classList.toggle("is-ok",x.ok&&!x.wait&&rx(i).num!==""); if(inp) inp.setAttribute("aria-invalid",String(!x.ok));
    var want=!x.ok?freeNear(x.n,onTV()?5:4):[], have=fr?[].map.call(fr.querySelectorAll("button"),function(b){ return +b.getAttribute("data-free"); }):[];
    if(fr&&want.join()!==have.join()) fr.innerHTML=want.length?'<span class="mx-free__l">Free:</span>'+want.map(function(n){ return '<button type="button" class="bg-btn bg-btn--secondary mx-free__b" data-free="'+n+'" data-i="'+i+'" aria-label="Take number '+n+'">'+n+"</button>"; }).join(""):"";
  }
}
function numsBad(){ for(var i=0;i<cfg.humans;i++){ if(!numState(i).ok) return i; } return -1; }
function refreshBikeSelects(){ document.querySelectorAll('#nameCard select[data-rx="bike"]').forEach(function(s){ var i=+s.getAttribute("data-i"); s.innerHTML=bikeOptions(rx(i).bike); }); }
function humanList(){ var n=cfg.humans, nm=humanNames(n), out=[]; for(var i=0;i<n;i++){ var r=rx(i); out.push({name:nm[i],num:r.num===""?undefined:+r.num,bike:r.bike}); } return out; }

/* ================= setup page (also the in-game Menu) ================= */
function keepFocus(box,attr,fn){
  var a=document.activeElement, k=(a&&a!==document.body&&box.contains(a))?a.getAttribute(attr):null;
  fn();
  if(k===null) return;
  focusIn(box.querySelector("["+attr+'="'+k+'"]:not([disabled])')||box.querySelector("button.on:not([disabled])")||box.querySelector("button:not([disabled]), select, input"));
}
function segHTML(items,cur,attr){ return items.map(function(it){ var on=String(it[0])===String(cur); return '<button type="button" '+attr+'="'+esc(it[0])+'" class="'+(on?"on":"")+'" aria-pressed="'+on+'"'+(it[2]?" disabled":"")+'>'+esc(it[1])+'</button>'; }).join(""); }
function drawSeries(){
  var box=$("seriesSeg");
  keepFocus(box,"data-sr",function(){
    box.innerHTML=segHTML([["sx","Supercross"],["mx","Motocross"],["smx","SMX Playoffs"]],cfg.series,"data-sr");
    box.querySelectorAll("button").forEach(function(b){ b.addEventListener("click",function(){ if(cfg.series===b.dataset.sr) return; var y=(seasonInfo(cfg.sid)||{}).year; cfg.series=b.dataset.sr;
      var same=seasonsOf(cfg.series).filter(function(s){ return s.year===y; })[0]; cfg.sid=same?same.id:null; drawSetup(); }); });
  });
}
/* the program of a format in words ("2 heats of 20, the top 9 of each to the Main; LCQ of 22, the top 4; a 22-rider Main Event") */
/* tonight in a few words: "2 heats · last chance · Main Event" (the long version is progWords, for the Race times sheet) */
function nightWords(F){
  if(!F) return "";
  var p=[]; if(F.direct) p.push("top "+F.direct+" seeded");
  F.qual.forEach(function(s){ var l=s.label==="LCQ"?"last chance":s.label.toLowerCase(); p.push(s.races>1?s.races+" "+l+(/s$/.test(l)?"":"s"):l); });
  var f=F.finals; p.push(f.kind==="moto"?(f.races>1?f.races+" motos":"one moto"):(f.races>1?f.races+" "+f.label.toLowerCase()+"s":f.label));
  return p.join(" · ");
}
function progWords(F){
  if(!F) return "";
  var parts=[];
  if(F.direct) parts.push("the top "+F.direct+" seeds straight to the motos");
  F.qual.forEach(function(s){
    var t=(s.races>1?s.races+" "+s.label.toLowerCase()+(/s$/.test(s.label)?"":"s")+" of "+s.size:(s.label==="LCQ"?"an LCQ of "+s.size:"a "+s.label.toLowerCase()+" of "+s.size));
    if(s.toMain) t+=", the top "+s.toMain+(s.races>1?" of each":"")+" to the "+(F.finals.kind==="moto"?"motos":F.finals.label);
    parts.push(t);
  });
  var f=F.finals;
  parts.push(f.kind==="moto"?(f.races>1?f.races+" motos with a "+f.size+"-rider gate":"one moto with a "+f.size+"-rider gate"):(f.races>1?f.races+" "+f.label.toLowerCase()+"s of "+f.size:"a "+f.size+"-rider "+f.label));
  return parts.join("; ");
}
function drawSeasonCard(){
  fixSeason();
  var si=seasonInfo(cfg.sid), c=$("seasonCard");
  if(!si){ c.innerHTML='<span class="mx-scard__n">No season for this series</span>'; $("seasonDesc").textContent=""; return; }
  var F=IDX.formats[si.format];
  c.innerHTML='<span class="mx-scard__y">'+si.year+'</span><span class="mx-scard__n">'+esc(LONG[si.series])+" · "+esc(si.cls)+'</span>'+
    '<span class="mx-scard__go">'+icon("chevron")+"Change year</span>"+
    '<span class="mx-scard__m">'+esc(plural(si.rounds,"round")+" · "+si.riders+" real riders")+"</span>";
  c.setAttribute("aria-label","Season "+si.year+" "+LONG[si.series]+". Change the year");
  if(MX.TrackPick&&MX.TrackPick.ready) MX.TrackPick.ready().then(function(ix){ var q=ix&&MX.TrackPick.info(cfg.sid,0); if(q&&c.isConnected&&!c.__ph) { c.style.backgroundImage="linear-gradient(90deg,rgba(8,10,21,.94) 0,rgba(8,10,21,.72) 55%,rgba(8,10,21,.35) 100%),url("+q.small+")"; c.style.backgroundSize="cover"; c.style.backgroundPosition="center"; } },function(){});   /* (the second look: the card shows a photograph of the opening round's track) */
  var both=""; try{ var oo=MX.Class?MX.Class.options(IDX,si.series,si.year).filter(function(o){ return o.k!=="p"; }):[]; if(oo.length){ var sm=[]; oo.forEach(function(o){ var m=MX.Day.nick({cls:o.cls,series:si.series}).many; if(sm.indexOf(m)<0) sm.push(m); }); both="<b>"+esc(sm.join(" and ")+" first, then the "+MX.Day.nick(si).many+".")+"</b> "; } }catch(e){ both=""; }   /* both classes every race day */
  $("seasonDesc").innerHTML=both+"<b>A night"+(si.series==="mx"?" outdoors":" in the stadium")+":</b> "+esc(progWords(F))+". "+esc(pointsWords(F));
  loadSeason(si.id).then(function(){ if(cfg.sid===si.id){ refreshBikeSelects(); drawRiders(); drawLength(); } },function(){});
  drawOne();
}
/* number 36 (the CEO, 2026-12-26: "exhibition or just a single race"): the whole season or one race of it, picked by its track (onerace.js, the same on the Party TV) */
function drawOne(){
  var w=$("oneSeg"), c=$("roundCard"), O=MX.OneRace, id=cfg.sid; if(!w||!O) return;
  Array.prototype.forEach.call(w.children,function(b){ b.setAttribute("aria-pressed",String((b.getAttribute("data-one")==="1")===!!cfg.one)); });
  c.hidden=!cfg.one; if(c.parentNode&&c.parentNode.parentNode) c.parentNode.parentNode.classList.toggle("is-one",!!cfg.one); if(!cfg.one){ syncStart(); return; }
  loadSeason(id).then(function(D){ if(cfg.sid!==id||!cfg.one) return; var r=O.find(D,cfg.oneN); if(!r) return; cfg.oneN=r.n; var x=O.words(D,r); cfg.oneW=x.name;
    c.innerHTML='<span class="mx-scard__y">'+r.n+'</span><span class="mx-scard__n">'+esc(x.name)+'</span><span class="mx-scard__go">'+icon("chevron")+'Change race</span><span class="mx-scard__m">'+esc(x.sub)+"</span>"; c.setAttribute("aria-label","Race: "+x.name+". Change the race"); syncStart(); },function(){});
}
function openRoundPicker(){
  var B=BG(), O=MX.OneRace, id=cfg.sid; if(!B||!B.picker||!O){ toast("The race list needs the page to finish loading."); return; }
  loadSeason(id).then(function(D){ var r=O.find(D,cfg.oneN);
    var old=function(){ B.picker.open({eyebrow:"Choose the race",title:D.year+" "+LONG[D.series],sub:"One race of that season, with the real riders of that year.",groups:[{head:plural(D.rounds.length,"race"),items:O.items(D)}],chosen:String(r.n),aspect:4/3,
      render:function(n){ return O.pic(D,n); },pickLabel:"Race here",keepLabel:"Keep this race",refocus:"#roundCard",onPick:function(n){ cfg.oneN=+n; drawOne(); }}); };
    if(MX.TrackPick) MX.TrackPick.rounds({D:D,chosen:r.n,long:LONG,onPick:function(n){ cfg.oneN=+n; drawOne(); },refocus:"#roundCard"}).then(function(ok){ if(!ok) old(); },old); else old(); },function(){ toast("Couldn't load that season (offline?)."); });
}
function pointsWords(F){
  if(!F||!F.table) return "";
  var t=F.table, n=t.filter(function(x){ return x>0; }).length;
  return "Points "+t.slice(0,3).join("-")+"... down to the "+ord(n)+(F.pointsOn==="overall"?" (paid on the night's overall)":F.finals.kind==="moto"?" (in every moto)":"")+".";
}
function openYearPicker(){
  var B=BG(); fixSeason();
  if(!B||!B.picker){ toast("The year list needs the page to finish loading."); return; }
  var list=seasonsOf(cfg.series), groups=[], byDec={};
  list.forEach(function(s){ var d=Math.floor(s.year/10)*10; if(!byDec[d]){ byDec[d]={head:d+"s",items:[]}; groups.push(byDec[d]); }
    byDec[d].items.push({id:s.id,name:String(s.year),meta:s.cls+" · "+plural(s.rounds,"round"),desc:"The real calendar and riders",detail:s.riders+" riders"}); });
  var oldY=function(){ B.picker.open({eyebrow:"Choose the year",title:LONG[cfg.series],sub:"Every season from "+list[list.length-1].year+" to "+list[0].year+": the real calendar and the real "+(list[0].cls||"premier")+" riders of that year.",
    groups:groups,chosen:cfg.sid,aspect:4/3,render:function(id){ return preview(id); },fit:function(pic,id,o){ pic._fit=o; var bg=pic.closest?pic.closest(".bg-pk__big"):null; if(bg) bg.classList.add("mx-pvbig"); fitPreview(pic,o); },
    pickLabel:"Race this season",keepLabel:"Keep this season",refocus:"#seasonCard",
    onPick:function(id){ cfg.sid=id; drawSetup(); }}); };
  if(MX.TrackPick) MX.TrackPick.years({list:list,chosen:cfg.sid,long:LONG,onPick:function(id){ cfg.sid=id; drawSetup(); },refocus:"#seasonCard"}).then(function(ok){ if(!ok) oldY(); },oldY); else oldY();
}
var pvSeq=0;
function preview(id){
  var si=seasonInfo(id), el=document.createElement("div"); el.className="mx-pv";
  if(!si) return el;
  var F=IDX.formats[si.format];
  el.innerHTML='<div class="mx-pv__band"><div class="mx-pv__art">'+A.track(si.series==="mx"?"outdoor":"stadium","pv"+(++pvSeq))+'</div><span class="mx-pv__y">'+si.year+'</span>'+
    '<span class="mx-pv__h"><span class="mx-pv__s">'+esc(LONG[si.series]+" · "+si.cls)+'</span><span class="mx-pv__c">'+esc(plural(si.rounds,"round")+" · "+(F&&F.finals.kind==="moto"?"motos and overall":F&&F.qual.length?F.qual.map(function(q){ return q.label; }).join(", ")+", "+F.finals.label:"Main"))+'</span></span></div>'+
    '<div class="mx-pv__body"><span class="mx-pv__load">Loading the season...</span></div>';
  loadSeason(id).then(function(D){ fillPreview(el,D); },function(){ var l=el.querySelector(".mx-pv__load"); if(l) l.textContent="Offline: this season loads when you are online."; });
  return el;
}
function fillPreview(el,D){
  var body=el.querySelector(".mx-pv__body"); if(!body) return;
  var top=D.riders.filter(function(r){ return r.pos!=null; }).sort(function(a,b){ return a.pos-b.pos; }).slice(0,8);
  var tsn=A.shortNames?A.shortNames(top.map(function(r){ return r.name; })):top.map(function(r){ return r.name.split(" ").pop(); });   /* (the riders' last names: one rule, art.js shortNames) */
  body.innerHTML='<div class="mx-pv__col"><span class="mx-pv__lab">'+(D.series==="mx"?"Tracks":"Cities")+'</span><div class="mx-pv__cities">'+
    D.rounds.map(function(r){ return '<span class="mx-pv__city"><b>'+r.n+"</b> "+esc(r.city||r.venue)+"</span>"; }).join("")+'</div></div>'+
    '<div class="mx-pv__col"><span class="mx-pv__lab">Top riders</span><ol class="mx-pv__riders">'+
    top.map(function(r,ti){ return '<li><span class="mx-pv__rk">'+r.pos+'</span><span class="mx-pl'+(r.ns==="a"?" is-gen":"")+'" style="'+A.mkStyle(r.bike)+'">'+(r.num!=null?r.num:"-")+'</span><span class="mx-pv__nm">'+esc(tsn[ti])+'</span>'+(r.bike?'<span class="mx-mk" style="'+A.mkStyle(r.bike)+'">'+esc(r.bike)+"</span>":"")+"</li>"; }).join("")+"</ol></div>";
  if(el._fit) fitPreview(el,el._fit); else { var p=el.closest&&el.parentNode; if(p&&p._fit) fitPreview(el,p._fit); }
}
function fitPreview(pic,o){
  var el=pic.classList&&pic.classList.contains("mx-pv")?pic:pic.querySelector(".mx-pv"); if(!el||!o) return;
  el._fit=o;
  el.classList.toggle("is-narrow",o.width<520);
  var fl=Math.max(o.floor||12,onTV()?15:0), fs=Math.max(fl,Math.min(o.width/26,onTV()?fl*1.1:16));   /* (the TV: never under 15 px) */
  el.style.setProperty("--pv-fs",fs.toFixed(1)+"px");
  /* the cities and riders that don't fit are counted, not squeezed under the floor */
  var box=el.querySelector(".mx-pv__cities");
  if(box){
    var chips=[].slice.call(box.querySelectorAll(".mx-pv__city")), more=box.querySelector(".mx-pv__more");
    chips.forEach(function(c){ c.hidden=false; }); if(more) more.remove();
    var n=chips.length;
    while(n>1&&box.scrollHeight>box.clientHeight+1){ n--; chips[n].hidden=true; if(!more){ more=document.createElement("span"); more.className="mx-pv__more"; box.appendChild(more); } more.textContent="+"+(chips.length-n)+" more"; }
    while(n>1&&more&&box.scrollHeight>box.clientHeight+1){ n--; chips[n].hidden=true; more.textContent="+"+(chips.length-n)+" more"; }
  }
  var ol=el.querySelector(".mx-pv__riders");
  if(ol){ var li=[].slice.call(ol.children); li.forEach(function(x){ x.hidden=false; }); var m=li.length; while(m>1&&ol.scrollHeight>ol.clientHeight+1){ m--; li[m].hidden=true; } }
}
/* riders: people on this device (0..8; 0 = watch the season) */
function stepper(box,label,get,set,lo,hi){
  if(!box.querySelector(".bg-stepper__btn")){
    box.innerHTML='<button type="button" class="bg-stepper__btn" data-step="-1" aria-label="Fewer '+esc(label)+'">'+(icon("minus")||"&minus;")+'</button><output class="bg-stepper__val" aria-live="polite"></output><button type="button" class="bg-stepper__btn" data-step="1" aria-label="More '+esc(label)+'">'+(icon("plus")||"+")+"</button>";
    box.querySelectorAll(".bg-stepper__btn").forEach(function(b){ b.addEventListener("click",function(){ if(b.disabled) return; set(get()+(+b.dataset.step)); drawSetup(); }); });
  }
  var v=get(), bs=box.querySelectorAll(".bg-stepper__btn"), a=document.activeElement;
  if(!bs[0].querySelector("svg")&&icon("minus")){ bs[0].innerHTML=icon("minus"); bs[1].innerHTML=icon("plus"); }
  box.querySelector("output").textContent=String(v);
  bs[0].disabled=v<=lo; bs[1].disabled=v>=hi;
  bs[0].setAttribute("aria-label","Fewer "+label+" ("+v+")"); bs[1].setAttribute("aria-label","More "+label+" ("+v+")");
  if(a&&a.disabled&&box.contains(a)) focusIn(a===bs[0]?bs[1]:bs[0]);
}
function drawRiders(){
  cfg.humans=clamp(cfg.humans|0,0,S.MAXH||8);
  stepper($("humanSeg"),onTV()?"riders on this TV":"riders on this phone",function(){ return cfg.humans; },function(v){ cfg.humans=clamp(v,0,S.MAXH||8); },0,S.MAXH||8);
  if(nameUI) nameUI.count(Math.max(1,cfg.humans));
  syncNums(); syncSay();
  $("nameCard").closest("section").hidden=cfg.humans===0;
  var si=seasonInfo(cfg.sid), F=si&&IDX.formats[si.format], field=F?RD.fieldSize(F):0;
  $("fieldDesc").textContent=si?(cfg.humans?(cfg.humans===1?"You race":"Your "+cfg.humans+" riders race")+" every round of "+si.year+" against the real riders of that season ("+si.riders+" in the research); a night needs "+field+" riders"+(si.riders+cfg.humans<field?", so labelled privateers fill the gate.":"."):
    "Watch mode: the "+si.riders+" real riders of "+si.year+" race the season; you can watch or sim each race."):"";
  $("autoRow").setAttribute("aria-checked",String(!!cfg.auto)); $("autoRow").hidden=cfg.humans===0;
  syncStart();
}
function drawLength(){
  var box=$("lengthSeg");
  cfg.length=RD.MODE_OF[cfg.length]||"real";
  keepFocus(box,"data-l",function(){
    box.innerHTML=segHTML([["real","Real length"],["half","Half length"]],cfg.length,"data-l");
    box.querySelectorAll("button").forEach(function(b){ b.addEventListener("click",function(){ cfg.length=b.dataset.l; drawSetup(); }); });
  });
  var si=seasonInfo(cfg.sid), E=estimate(si);
  if(!E){ $("lengthDesc").textContent="Every race runs in real time: a lap takes as long as a real lap."; return; }
  if(E.real) $("lengthDesc").innerHTML="<b>Real time:</b> every race takes its real lap time ("+esc(E.range)+" in "+esc(String(si.year))+"). "+
    (cfg.length==="half"?"<b>Half length:</b> half of each race's real laps, still at real lap speed. ":"<b>Real length:</b> every round races the laps its real races ran. ")+
    esc("Researched for "+E.withT+" of "+E.n+" rounds"+(E.withT<E.n?" (the rest: the "+si.year+" rules)":"")+".")+(E.first&&E.races.length?" <b>"+esc((E.first.city||E.first.venue)+": "+E.races.join(" · "))+".</b>":"")+" "+BEAT_WORDS+"<br>"+
    "<b>Time:</b> a round about "+E.all+" min if you watch every race"+(E.mine<E.all-2?" (about "+E.mine+" min when you sim the races you're not in)":"")+"; the "+si.rounds+"-round "+si.year+" season about "+E.season+", over several sittings: it saves after every race.";
  else $("lengthDesc").innerHTML="<b>Real time:</b> a lap takes as long as a real "+(E.mx?"outdoor":"stadium")+" lap, about "+E.lapW+" ("+E.range+" by track). "+
    (cfg.length==="half"?"<b>Half length:</b> half the race time, still at real lap speed. ":"<b>Real length:</b> the "+esc(String(si.year))+" format. ")+
    "<b>"+E.races.map(esc).join(" · ")+".</b> "+BEAT_WORDS+"<br>"+
    "<b>Time:</b> a round about "+E.all+" min if you watch every race"+(E.mine<E.all-2?" (about "+E.mine+" min when you sim the races you're not in)":"")+"; the "+si.rounds+"-round "+si.year+" season about "+E.season+", over several sittings: it saves after every race.";
}
/* mxlaps (the CEO, 2026-10-16 ~21:10, "Fix it", with a search answer: "An average lap takes roughly 1 to 2 minutes in an outdoor motocross
   race and about 50 seconds to 1 minute in a stadium Supercross race"; at 20:06: "riders are moving so fucking fast"): a lap on the track
   takes the round's REAL lap time (round.js lapTime: Supercross 53-59 s by venue, outdoor 1:45-2:15 by track; season.js lapOf), whatever
   the Game speed (which now paces only the cards, banners and results). A lap's cards turn as the leader starts it, the field rides the
   result round the lap, the passes spread over it (track.js). Reduced motion (no riding): the same real lap on a plain clock. The races
   have their real length (round.js REAL: "Real length", or "Half length"); to save time a race you are not in can be simmed, and any race
   skipped to the finish (with a confirm). */
var RACE_EXTRA_S=75;
/* mxbeat: what a race is now (ACTION-PLAN-v3.md): a War flip every 10 seconds */
var BEAT_WORDS="Every race runs on the real clock, and the places when the flag falls are the result.";   /* (fix19: no cards in the words) */   /* a race's line-up, gate, banners and results sheet: about a minute and a quarter */
function lapSec(){ if(G){ try{ return S.lapOf(G); }catch(e){} } return 55; }
function lapMs(){ return lapSec()*1000; }
/* mxtimewire: the race's real first lap (ms; 0 = none researched) and a lap time in words (a stadium lap "54.8 s", an outdoor "2:26.5") */
function firstMs(){ if(G){ try{ var f=S.firstLapOf(G); return f>0?Math.round(f*1000):0; }catch(e){} } return 0; }
function lapWords(sec){ sec=+sec||0; if(sec<60) return (Math.round(sec*10)/10).toFixed(1)+" s"; var m=Math.floor(sec/60), r=Math.round((sec-m*60)*10)/10; if(r>=60){ m++; r=0; } return m+":"+(r<10?"0":"")+r.toFixed(1); }
function raceTime(t){ return String(t||"").replace(/\.\d+$/,""); }
function mmss(sec){ sec=Math.round(sec); var m=Math.floor(sec/60), r=sec%60; return m?m+":"+(r<10?"0":"")+r:sec+" s"; }
function specWords(sp){ return sp.laps?plural(sp.laps,"lap"):sp.min+" min + "+plural(sp.plus,"lap"); }
/* mxtimewire: one race of the night, the game's length next to the real race ("Main Event in real life: 22 laps, 54.8 s a lap, won in
   20:41 by ..."); a race with no research says so (the era's rule, and where its lap time comes from) */
/* where a lap time comes from, in words (plain text): the night's real lap, the era's typical lap (the years of lap charts it came from), or
   the track estimate */
function lapFrom(src,sec,c){
  var tm=c&&c.tm;
  if(src==="night") return "the night's real lap, "+lapWords(sec);
  if(src==="era") return "the era's typical lap, "+lapWords(sec)+(tm&&tm.epy?" (the "+tm.epy+" lap charts)":"");
  if(src==="venue") return "a lap about "+lapWords(sec)+" (estimated)";
  return lapWords(sec)+" a lap";
}
/* mxtimewire review (2026-10-17): what happened to a race (pack.js ev / us / rf / ts): "shortened from 20 min + 1 lap", "stopped early",
   "red-flagged and restarted"; a printed race time that runs through a stoppage says so; a race whose average lap was set aside
   (round.js lapOff: px) says what it rides instead */
function evWords(R){ if(!R||!R.ev) return ""; return R.ev==="e"?"stopped early":R.ev==="s"?(R.us?"shortened from "+R.us:"shortened"):R.ev==="r"?"red-flagged and restarted"+(R.rf>1?" "+R.rf+" times":""):""; }
function wonIn(R){ return R&&R.t?"won in "+raceTime(R.t)+(R.ts?" (the clock ran through the stoppage)":""):""; }
function pxWords(x,c){ return x&&x.px>0?"its laps average "+lapWords(x.px)+", far off the night's other races (a stoppage or a timing fault): it rides "+lapFrom(x.lsrc,x.lapS>0?x.lapS:x.lap,c):""; }
function realLine(x){   /* one short line: what the real race was ("Real race: 7 laps, won by Roczen in 7:14") */
  var R=x.real; if(!R||!(x.src==="real"||x.src==="time"||x.src==="min")) return "";
  var t=[]; if(R.l) t.push(plural(R.l,"lap")); if(R.t) t.push("won in "+raceTime(R.t)); else if(R.u||R.m) t.push(R.u||R.m+" min");
  var ev=evWords(R); if(ev) t.push(ev);
  return esc("Real race: "+t.join(", "));
}
function progMins(pm){ var h=Math.floor(pm/60), m=Math.round(pm-h*60); return h?h+" h"+(m?" "+m+" min":""):m+" min"; }
/* the Race times sheet: every race of the round on now, the game's laps and lap time, and that night's research */
function openTimes(){
  if(!G||G.over) return;
  var c=G.cal[G.ri], list=S.roundRaces(G), half=G.o.length==="half";
  var rows=list.map(function(x){
    var top="<b>"+esc(x.label)+"</b> · "+esc(plural(x.len,"lap"))+" · "+esc(lapWords(x.lap))+" a lap"+(x.done?" · raced":x.live?" · on now":"");
    var sub=realLine(x).replace(/<[^>]*>/g,"")||"Raced by the "+G.year+" rules";   /* (realLine is escaped: plain text again) */
    return '<li class="mx-tt'+(x.live?" is-me":"")+(onTV()?" bg-focus":"")+'"'+(onTV()?' data-focus tabindex="-1"':"")+'><span class="mx-tt__t">'+top+'</span><span class="mx-tt__s">'+sub+"</span></li>";
  }).join("");
  $("timesSheet").innerHTML='<div class="bg-sheet__grip" aria-hidden="true"></div><div class="mx-shd"><span class="bg-eyebrow">'+esc("Round "+(G.ri+1)+" · "+(c.city||c.venue)+(c.date?" · "+fmtDate(c.date):""))+'</span><h2 class="bg-sheet__title" id="timesTitle">Race times</h2>'+(half?'<p class="bg-sheet__sub">Half length: half of the real laps.</p>':"")+"</div>"+
    '<ol class="mx-res mx-ttl">'+rows+"</ol>"+
    '<div class="mx-sacts"><button class="bg-btn bg-btn--primary bg-btn--lg" id="timesClose" type="button">Close</button></div>';
  sheetOpen($("timesBox"),{focus:"#timesClose",onClose:function(){ setTimeout(function(){ if(onTV()&&!sheetUp()) focusTV($("timesBtn")); },60); }});
  $("timesClose").addEventListener("click",function(){ sheetClose($("timesBox")); });
}
$("timesBtn").addEventListener("click",openTimes);
/* the honest time of the selected season's usual round (its format, a typical lap of 56 s / 2:00) */
function estimate(si){
  var F=si&&IDX.formats[si.format]; if(!F) return null;
  var D=DATA[si.id]; if(D&&D.rounds&&D.rounds.some(function(r){ return r.tm; })){ try{ var E=estimateReal(si,D); if(E) return E; }catch(e){} }
  var mx=si.series==="mx", lap=mx?120:56, o={length:cfg.length}, all=0, mine=0, names=[];
  F.qual.forEach(function(st,k){ var n=RD.raceLen(F,st.kind,0,o,lap,si.year), sec=n*lap+RACE_EXTRA_S;
    names.push(st.label+(st.races>1?"s":"")+" "+n+" laps"+(cfg.length==="half"?"":" ("+specWords(RD.realSpec(F,st.kind,0,si.year))+")"));
    all+=st.races*sec; mine+=k===0?sec:sec*0.5; });
  var fl=F.finals, fin=0; for(var i=0;i<fl.races;i++){ var n=RD.raceLen(F,fl.kind,i,o,lap,si.year); fin+=n*lap+RACE_EXTRA_S; if(i===0) names.push((fl.races>1?fl.races+" "+fl.label+(fl.kind==="moto"?"s":"s")+" of ":fl.label+" ")+n+" laps"+(cfg.length==="half"?"":" ("+specWords(RD.realSpec(F,fl.kind,0,si.year))+")")); }
  all+=fin; mine+=fin;
  var ss=all*si.rounds/3600;
  return {mx:mx,lapW:mx?"2 min":"55 s",range:mx?"1:45-2:15":"53-59 s",races:names,all:Math.round(all/60),mine:Math.round(mine/60),season:ss<1.6?Math.round(ss*60)+" min":Math.round(ss)+" hours"};
}
/* mxtimewire: the season's own rounds (the season file loaded): every round's races at their real laps and lap times */
function estimateReal(si,D){
  var mx=si.series==="mx", o={length:cfg.length}, all=0, mine=0, n=0, lo=1e9, hi=0, withT=0, names=null, first=null;
  D.rounds.forEach(function(r){
    if(!r.title&&!cfg.nonTitle) return;
    var F=RD.formatFor(IDX,D.format,r), lapS=RD.nightLap(r)||RD.lapTime(si.series,si.year,r), a=0, m=0, nm=[];
    n++; if(r.tm) withT++;
    function one(label,kind,i){ var inf=RD.raceInfo(F,kind,i,o,lapS,si.year,r); if(inf.lsrc!=="night"&&inf.lsrc!=="venue"&&inf.lsrc!=="era"){ lo=Math.min(lo,inf.lap); hi=Math.max(hi,inf.lap); } nm.push(label+" "+inf.len+" laps"); return inf.len*inf.lap+RACE_EXTRA_S; }
    F.qual.forEach(function(st,k){ for(var i=0;i<st.races;i++){ var sec=one(st.label+(st.races>1?" "+(i+1):""),st.kind,i); a+=sec; if(i===0) m+=k===0?sec:sec*0.5; } });
    var f=F.finals; for(var i=0;i<f.races;i++){ var sec=one(f.races===1&&f.kind!=="moto"?f.label:(F.isTC?"Main "+(i+1):f.label+" "+(i+1)),f.kind,i); a+=sec; m+=sec; }
    all+=a; mine+=m; if(!names&&r.tm){ names=nm; first=r; }
  });
  if(!n) return null;
  if(!names){ names=[]; }
  var ss=all/3600, rng=hi>0?(lo===hi?lapWords(lo):lapWords(lo)+" to "+lapWords(hi)):(mx?"1:45-2:15":"53-59 s");
  return {mx:mx,real:true,withT:withT,n:n,first:first,lapW:rng,range:rng,races:names,all:Math.round(all/n/60),mine:Math.round(mine/n/60),season:ss<1.6?Math.round(ss*60)+" min":Math.round(ss)+" hours"};
}
/* War's rules for every race (race.js VERSIONS + HOUSE), the year's program, and the races you're not in */
var HDESC={
  onlyTied:"On (the usual way): only the riders tied for the top card go to war, and the winner takes every card on the table. Off: everyone joins the war (Pagat).",
  outLoses:"Official (off): your last card plays for the whole war. On: too few cards for a war and you are out of the race.",
  noDown:"A tie is decided at once by the next face-up cards.",
  deucesWild:"Every 2 is wild.", acesWild:"Every Ace is wild (the CEO's house rule).", jokersWild:"Two jokers join every deck and they are wild.",
  wildAs:"A wild card beats every card that isn't wild, or counts as an Ace.",
  fg:"On (the standard): the gate drops and everybody goes at the same moment, full gas, like a real start; the pack goes into turn 1 together and strings out on the first lap. Off: the old start, the back of the field leaves slowly. A race already under way keeps its start.",
  real:"Realistic (the standard): the riders who finished best that real year usually fight for the wins, and the back of the field rarely wins. It is still War: luck decides every race, anyone can crash, and every player rides at the level of a good top-10 rider of that year, so anybody can win. Light: half as much. Strong: the stars win more often. Off: every rider equal.",
  cards:"Auto (the standard): a stadium race of more than 16 laps deals a full deck each (52), every other race half a deck (26). Or pick 13, 26 or 52 for every race. The decks scale with the gate (a 40-rider moto deals 20 decks)."
};
function ruleRow(key,label,type,choices,house,val,desc,onCh){
  var tag=house===null?"":house?'<span class="bg-tag bg-tag--house">house</span>':'<span class="bg-tag bg-tag--official">official</span>', row;
  if(type==="bool"){
    row=document.createElement("label"); row.className="bg-row";
    row.innerHTML='<span class="bg-row__main"><span class="bg-row__title">'+esc(label)+" "+tag+'</span>'+(desc?'<span class="bg-row__desc">'+esc(desc)+"</span>":"")+'</span><input type="checkbox" class="bg-toggle" data-k="'+key+'"'+(val?" checked":"")+">";
    row.querySelector("input").addEventListener("change",function(e){ onCh(e.target.checked); });
  } else {
    row=document.createElement("div"); row.className="bg-row bg-row--static";
    row.innerHTML='<span class="bg-row__main"><span class="bg-row__title">'+esc(label)+" "+tag+'</span>'+(desc?'<span class="bg-row__desc">'+esc(desc)+"</span>":"")+'</span><select class="bg-select" data-k="'+key+'" aria-label="'+esc(label)+'">'+
      choices.map(function(c){ return '<option value="'+esc(c[0])+'"'+(String(val)===String(c[0])?" selected":"")+">"+esc(c[1])+"</option>"; }).join("")+"</select>";
    row.querySelector("select").addEventListener("change",function(e){ var m=choices.filter(function(c){ return String(c[0])===e.target.value; })[0]; onCh(m?m[0]:e.target.value); });
  }
  return row;
}
function drawRules(){
  var box=$("houseRules"), o=warOpts();
  keepFocus(box,"data-k",function(){
    box.innerHTML="";
    box.appendChild(ruleRow("version","War version","choice",RC.VERSIONS.map(function(v){ return [v.id,v.name+" ("+v.tag+")"]; }),0,o.version,"Three-card War is the CEO's War: 3 face down, the 4th decides. Falls are few, as in a real race: about one in a heat, two or three in a main, about five in an outdoor moto of forty. Every fall has a reason you can see: too much gas on a jump, a bad landing, the whoops, a bad rut, too fast into a turn, or contact with another rider. A rider who falls loses real time and places, and a hard one ends his race. Every fall brings out the yellow flag.",function(v){ cfg.war.version=v; drawSetup(); }));
    RC.HOUSE.forEach(function(h){
      var key=h[0]; if(key==="wildAs"&&!(o.deucesWild||o.acesWild||o.jokersWild)) return;
      var ch=key==="real"&&o.real==="form"?h[3].concat([["form","The old Real form"]]):h[3];   /* (a setting saved with the old switch on shows it until another strength is picked) */
      box.appendChild(ruleRow(key,h[1],h[2],ch,!!h[4],o[key],HDESC[key]||"",function(v){ cfg.war[key]=v; if(key==="real"&&v!=="form") cfg.war.form=false; drawSetup(); }));
    });
    box.appendChild(ruleRow("fill","Fill the gate","choice",[["full","The year's full program"],["roster","Real riders only (smaller races)"]],0,cfg.fill,"When the research lists fewer riders than the night needs, labelled privateers (made-up names) fill the gate; or race with the real riders only.",function(v){ cfg.fill=v; drawSetup(); }));
    box.appendChild(ruleRow("nonTitle","Rounds that paid no points","bool",null,0,cfg.nonTitle,"A few early nights were exhibitions (no championship points). On: race them too.",function(v){ cfg.nonTitle=!!v; drawSetup(); }));
    if(MX.Quali) box.appendChild(ruleRow("quali","Qualifying laps","bool",null,null,cfg.quali!=="off","Before every round all the riders do two timed sessions on that track. You see how everybody did, and the races follow it: a rider who is quick today is quick in the race too.",function(v){ cfg.quali=v?"on":"off"; drawSetup(); }));   /* fix49 */
    if(MX.Fantasy&&cfg.quali!=="off") box.appendChild(ruleRow("fantasy","Fantasy top five","bool",null,null,cfg.fantasy!=="off","After qualifying you pick who finishes 1st to 5th, and who takes the bonus place. Points for every round, against the two announcers.",function(v){ cfg.fantasy=v?"on":"off"; drawSetup(); }));
    if(MX.Injury) box.appendChild(ruleRow("injuries","Injuries","bool",null,null,cfg.injuries!=="off",MX.Injury.HELP,function(v){ cfg.injuries=v?"on":"off"; drawSetup(); }));   /* number 9 */
    if(MX.Rivals) box.appendChild(ruleRow("rivals","Rivalries","bool",null,null,cfg.rivals!=="off",MX.Rivals.HELP,function(v){ cfg.rivals=v?"on":"off"; drawSetup(); }));   /* brief 95 B */
    if(MX.InterviewUI) box.appendChild(ruleRow("interviews","Rider interviews","bool",null,null,MX.InterviewUI.on(),MX.InterviewUI.HELP,function(v){ MX.InterviewUI.setOn(v); drawSetup(); }));   /* number 15: the key is the interviews' own (bg_mxwar_iv_on): the season and its save are untouched */
    box.appendChild(ruleRow("ruts","Ruts remember the riders","bool",null,null,cfg.ruts!=="off","The dirt is smooth at the first gate. Every bike digs where it really rides, so after a few laps the corners are cut up on the lines most riders took, and the Main's track is not the heat's. Off: the old fixed ruts. Only how the track looks and where riders choose their line; no lap time or result changes.",function(v){ cfg.ruts=v?"on":"off"; drawSetup(); }));   /* number 20, brief 81 */
    box.appendChild(ruleRow("others","Races without you","choice",[["ask","Ask: watch or sim"],["sim","Always sim to results"]],null,cfg.others,"The other heat, or the LCQ when you went straight to the Main. The Main is always shown.",function(v){ cfg.others=v; drawSetup(); }));
  });
  syncRules();
}
function changedRules(){ var o=warOpts(), n=0, k; for(k in STD_WAR) if(k!=="cards"&&String(o[k])!==String(STD_WAR[k])) n++; if(o.jokersWild&&!STD_WAR.jokersWild) n++;   /* (his War screen counts "Jokers: shuffled in" and "Jokers are wild" as two changes; here one row does both: 5 as on his screen) */
  if(cfg.fill!=="full") n++; if(!cfg.nonTitle) n++; if(cfg.quali==="off"||cfg.fantasy==="off") n++; if(cfg.rivals==="off") n++; if(cfg.injuries==="off") n++; if(cfg.ruts==="off") n++; if(MX.InterviewUI&&!MX.InterviewUI.on()) n++; return n; }
function syncRules(){
  var n=changedRules(), open=ui.rulesOpen;
  $("rulesDesc").textContent=n?n+(n===1?" rule":" rules")+" changed from Three-card War":"Three-card War, the year's real program. Open it to change any rule.";
  $("rulesToggle").setAttribute("aria-expanded",String(open)); $("houseRules").hidden=!open; $("rulesLegend").hidden=!open;
}
$("rulesToggle").addEventListener("click",function(){ ui.rulesOpen=!ui.rulesOpen; syncRules(); });
function drawSetup(){ fixSeason(); drawSeries(); drawSeasonCard(); drawRiders(); drawLength(); drawRules(); drawAnn(); drawBike(); drawGfx(); $("skillNote").textContent=BR.skillNote; syncStart(); }
function setSpeedSeg(){ cfg.speed=normSpeed(cfg.speed); window.bgGameSpeed=cfg.speed; if(BOOTH) BOOTH.setSpeed(cfg.speed); $("speedSeg").querySelectorAll("button").forEach(function(x){ var on=x.dataset.s===cfg.speed; x.classList.toggle("on",on); x.setAttribute("aria-pressed",String(on)); }); }
$("speedSeg").querySelectorAll("button").forEach(function(b){ b.addEventListener("click",function(){ cfg.speed=b.dataset.s; setSpeedSeg(); save(); drawLength(); }); });
function setSkillSeg(){ cfg.skill=normSkill(cfg.skill); if(G&&G.o) G.o.skill=cfg.skill; $("skillSeg").querySelectorAll("button").forEach(function(x){ var on=x.dataset.k===cfg.skill; x.classList.toggle("on",on); x.setAttribute("aria-pressed",String(on)); }); }
$("skillSeg").querySelectorAll("button").forEach(function(b){ b.addEventListener("click",function(){ cfg.skill=b.dataset.k; setSkillSeg(); save(); }); });
function setAuto(on){ cfg.auto=!!on; $("autoRow").setAttribute("aria-checked",String(cfg.auto)); $("autoBtn").setAttribute("aria-checked",String(cfg.auto)); }
$("autoRow").addEventListener("click",function(){ setAuto(!cfg.auto); save(); });
$("autoBtn").addEventListener("click",function(){ setAuto(!cfg.auto); save(); syncControls(); drive(); });
$("seasonCard").addEventListener("click",openYearPicker);
if($("roundCard")){ $("roundCard").addEventListener("click",openRoundPicker); $("oneSeg").addEventListener("click",function(e){ var b=e.target.closest?e.target.closest("[data-one]"):null; if(!b) return; cfg.one=b.getAttribute("data-one")==="1"; drawOne(); }); }
setSpeedSeg();
/* ================= the announcers' settings (the setup page, also the in-game Menu) =================
   Announcers: On (voices and captions) / Captions only / Off; Chatter: Less / Normal / More; Volume: Soft / Medium / Loud; the two voices when
   this device has several to choose from; "Hear the announcers". All kept on this device (booth.js). */
function annSeg(boxId,attr,items,cur,onPick){
  var box=$(boxId); if(!box) return;
  keepFocus(box,attr,function(){
    box.innerHTML=segHTML(items,cur,attr);
    box.querySelectorAll("button").forEach(function(b){ b.addEventListener("click",function(){ onPick(b.getAttribute(attr)); }); });
  });
}
/* the bikes' engines (mxsound.js MXWar.Engine, brief 59): the Menu's "Bike sounds" On / Off, kept on this device like the other options (default On). The Party TV's lobby has the same row. */
function drawBike(){
  var sec=$("bikeSec"), EN=window.MXWar&&MXWar.Engine; if(!sec) return;
  if(!EN||!EN.set){ sec.hidden=true; return; }
  sec.hidden=false;
  var on=EN.enabled();
  annSeg("bikeSeg","data-bk",[["on","On"],["off","Off"]],on?"on":"off",function(x){ EN.set(x==="on"); drawBike(); });
  $("bikeNote").textContent=on?"The bikes' engines, in the 3D race: your rider's and the nearest few, the pack's roar, the gate drop, the jumps and the slow-motion replays. Effects volume sets the level.":"No engine sounds. The flags and the crash sounds stay.";
}
function annVoiceSelect(id,list,cur,def){
  var el=$(id); if(!el) return;
  var names=list.map(function(v){ return v.name; }), pick=cur&&names.indexOf(cur)>=0?cur:"";
  /* (v48) every English voice the device has, best quality first, each with its quality in words ("natural quality" ... "basic, robotic quality"); Automatic = the best one */
  el.innerHTML='<option value="">Automatic'+(def?" ("+esc(def)+")":"")+"</option>"+list.map(function(v){ return '<option value="'+esc(v.name)+'"'+(v.name===pick?" selected":"")+">"+esc(MX.Booth.voiceLabel(v))+"</option>"; }).join("");
}
/* fix46b: the Menu's plain voice statement is BGVoice.status().text, through the booth ("Voice: ON, male English voice X." / "Voice: OFF because ... Captions only."):
   the old annNoVoice() wording (a man's voice or nothing) is gone, the ladder in ui/voice.js says what is used and why */
/* (brief 71) the Announcer energy row and the "Hear a big moment" button are made here, in the Announcers section (the page's HTML is not touched): once, then kept */
function annExtras(){
  if($("annEn")) return;
  var vol=$("annVol"), volBox=vol&&vol.parentNode, more=$("annMore"), hear=$("annHearNote"); if(!more||!volBox||!hear) return;
  var head=document.createElement("div"); head.className="bg-section mx-subhead"; head.innerHTML='<h2 class="bg-eyebrow" id="enHead" data-stage-text>Announcer energy</h2>';
  var seg=document.createElement("div"); seg.className="bg-seg bg-seg--text"; seg.id="annEn"; seg.setAttribute("role","group"); seg.setAttribute("aria-labelledby","enHead");
  var note=document.createElement("p"); note.className="mx-legend"; note.id="annEnNote"; note.setAttribute("data-stage-text",""); note.setAttribute("aria-live","polite");
  more.insertBefore(head,volBox); more.insertBefore(seg,volBox); more.insertBefore(note,volBox);
  var btn=document.createElement("button"); btn.className="bg-btn bg-btn--secondary bg-btn--block"; btn.id="annBig"; btn.type="button"; btn.setAttribute("data-icon","play"); btn.style.marginTop=".75rem"; btn.textContent="Hear a big moment";
  var bn=document.createElement("p"); bn.className="mx-legend"; bn.id="annBigNote"; bn.setAttribute("data-stage-text",""); bn.setAttribute("aria-live","polite");
  more.insertBefore(btn,hear.nextSibling); more.insertBefore(bn,btn.nextSibling);
}
/* number 28 (the list of 27 + 1): the recorded announcers. The row exists only when audio/booth/index.json is there (MXWar.BoothClips); with it, Adam and Eric are the voices
   (the device voice never speaks), or "this device's voice" brings back what was there before. The Party TV's lobby has the same row. */
function annRec(s,off){
  var BC=window.MXWar&&MXWar.BoothClips, more=$("annMore"), wrap=$("annRecWrap");
  if(!BC||!BC.available()||!more){ if(wrap) wrap.hidden=true; return; }
  if(!wrap){
    wrap=document.createElement("div"); wrap.id="annRecWrap";
    wrap.innerHTML='<div class="bg-section mx-subhead"><h2 class="bg-eyebrow" id="recHead" data-stage-text>Announcers\' voices</h2></div><div class="bg-seg bg-seg--text" id="annRecSeg" role="group" aria-labelledby="recHead"></div><p class="mx-legend" id="annRecNote" data-stage-text aria-live="polite"></p>';
    more.insertBefore(wrap,more.firstChild);
  }
  wrap.hidden=off||s.mode!=="voice";
  var rec=BC.on();
  annSeg("annRecSeg","data-rc",[["rec","Adam and Eric"],["device","This device's voice"]],rec?"rec":"device",function(x){ BC.setOn(x==="rec"); drawAnn(); });
  $("annRecNote").textContent=rec?"Recorded once, the same on every device. The first call of a race may show as a caption while its sound loads.":"The announcers use this device's own speech voice.";
  var useRec=rec&&s.mode==="voice";
  if(useRec){ $("annVoices").hidden=true; $("annNames").hidden=true; $("annNamesNote").textContent=""; }
  $("annHear").textContent=useRec?"Hear Adam and Eric":"Test voice: hear the announcers";
  var noHear=useRec&&!(BC.canHear&&BC.canHear());   /* no hear list in the index = nothing sensible to play: the button is hidden */
  $("annHear").hidden=off||noHear; if(noHear) $("annHearNote").textContent="";
}
function drawAnn(){
  var sec=$("annSec"); if(!sec) return;
  annExtras();
  if(!BOOTH||!BOOTH.available()){ sec.hidden=true; return; }
  sec.hidden=false;
  var s=BOOTH.settings(), v=BOOTH.voices(), off=s.mode==="off";
  annSeg("annSeg","data-an",[["voice","On"],["captions","Captions only"],["off","Off"]],s.mode,function(x){ BOOTH.set("mode",x); annMode(); drawAnn(); });
  $("annMore").hidden=off;
  annSeg("annChat","data-ch",[["less","Less"],["normal","Normal"],["more","More"]],s.chatter,function(x){ BOOTH.set("chatter",x); drawAnn(); });
  /* brief 71 (the CEO 2026-12-22): how far a BIG / HUGE call is shouted, and whether the crowd answers it; the Party TV lobby has the same row */
  annSeg("annEn","data-en",[["calm","Calm"],["lively","Lively"],["fired","Fired up"]],s.energy,function(x){ BOOTH.set("energy",x); drawAnn(); });
  $("annEnNote").textContent={calm:"Every call in the same even voice, no crowd swell.",lively:"Big moments get a quicker, higher, louder call, and the crowd lifts a little.",fired:"Big moments are shouted: quick, rising, loud calls, and the crowd roars with them."}[s.energy]||"";
  var vol=[0.45,0.75,1].reduce(function(b,x){ return Math.abs(x-s.vol)<Math.abs(b-s.vol)?x:b; },1);
  annSeg("annVol","data-vo",[["0.45","Soft"],["0.75","Medium"],["1","Loud"]],String(vol),function(x){ BOOTH.set("vol",+x); drawAnn(); });
  var pick=(v.engine==="speech"||(v.engine==="native"&&v.canPick))&&v.list.length>1&&s.mode==="voice";
  $("annVoices").hidden=!pick||off;
  if(pick){ annVoiceSelect("annVa",v.list,s.a,v.la||v.a); annVoiceSelect("annVb",v.list,s.b,v.lb||v.b); }
  $("annVol").parentNode.hidden=s.mode!=="voice";
  $("annHear").hidden=off; $("annNames").hidden=off; if($("annBig")) $("annBig").hidden=off; if(off){ $("annNamesNote").textContent=""; if($("annBigNote")) $("annBigNote").textContent=""; }
  if($("annBigNote")) $("annBigNote").style.display=$("annBigNote").textContent?"":"none";
  annRec(s,off);   /* number 28: Adam and Eric (recorded) / this device's voice */
  var st=BOOTH.voiceStatus(), note=st.text;
  var recNow=!!(window.MXWar&&MXWar.BoothClips&&MXWar.BoothClips.on&&MXWar.BoothClips.on());   /* recorded mode: Adam and Eric are the two names everywhere on this screen (the same words on the Party TV) */
  if(!off&&s.mode==="voice"&&st.ok&&recNow) note+=" Adam calls the race and Eric adds the colour, out loud and in captions.";
  else if(!off&&s.mode==="voice"&&st.ok) note+=" Adam calls the race and Eric adds the colour, out loud and in captions."+(v.engine==="native"&&!v.canPick?" This app is older and picks the voice itself, so there is no voice list to choose from here: install the newer app.":v.engine==="speech"&&v.list.length===1?" This device has only one English voice to choose from.":"");
  else if(!off&&s.mode==="voice"&&v.ready) note+=" Adam and Eric show as captions.";
  else if(!off&&s.mode==="captions"&&recNow) note+=" Adam and Eric show as captions.";
  $("annNote").textContent=note;
}
if(!drawAnn.bound){
  drawAnn.bound=true;
  $("annVa").addEventListener("change",function(e){ if(BOOTH){ BOOTH.set("a",e.target.value); drawAnn(); } });
  $("annVb").addEventListener("change",function(e){ if(BOOTH){ BOOTH.set("b",e.target.value); drawAnn(); } });
  $("annHear").textContent="Test voice: hear the announcers";   /* (fix46b) */
  $("annHear").addEventListener("click",function(){
    if(!BOOTH) return;
    var a=BOOTH.sample("a"), b=BOOTH.sample("b",true), said=(a||"")+(b?" "+b:"");
    $("annHearNote").textContent=said||BOOTH.voiceStatus().text;
    /* a moment later: did the engine start the line? (and the whole plain statement when nothing can be heard) */
    setTimeout(function(){ var st=BOOTH.voiceStatus(); $("annHearNote").textContent=(said?said+" ":"")+(st.lastText?st.lastText+" ":"")+(st.ok?"":st.text); drawAnn(); },1800);
  });
  /* (brief 71) Hear a big moment: a crash call, the analyst's answer and a win call at HUGE, in the chosen Announcer energy, the crowd swelling under each; the note shows the line being said */
  annExtras(); if($("annBig")) $("annBig").addEventListener("click",function(){
    if(!BOOTH) return;
    var out=$("annBigNote"), r;
    out.textContent="Playing: a crash call, then a win call."; out.style.display="";
    r=BOOTH.bigMoment({
      onLine:function(i,text,n){ out.textContent="Now: "+text; out.style.display=""; },
      done:function(n,cut){ if(!cut){ out.textContent="Done. Change Announcer energy above to hear the difference."; out.style.display=""; } }
    });
    if(!r.queued){ out.textContent=r.status&&r.status.text?r.status.text:"The announcers are off."; out.style.display=""; }
  });
  /* (fix10) Hear the rider names: Wes says 8 hard names one after another in the chosen voice; the note shows each name as it is spoken, with the spelling the voice is given */
  $("annNames").addEventListener("click",function(){
    if(!BOOTH) return;
    var out=$("annNamesNote"), r=BOOTH.hearNames({
      onName:function(i,e,n){ out.textContent="Name "+(i+1)+" of "+n+": "+e.name+" (said as: "+e.say+")"; },
      done:function(n,cut){ if(!cut) out.textContent="Done: "+n+" names. Did one sound wrong? Tell us which name and how it should sound."; }
    });
    if(!r.queued) out.textContent=r.status&&r.status.text?r.status.text:"The announcers are off.";
  });
}
/* number 28: the recorded announcers' index is fetched once; when it is there the Menu's Announcers section gets its row (no file = nothing changes) */
if(window.MXWar&&MXWar.BoothClips) MXWar.BoothClips.init().then(function(ok){ if(ok) try{ drawAnn(); }catch(e){} });
function annSay(i){ var nm=humanNames(cfg.humans)[i]; return nm&&MX.Booth?MX.Booth.say.get(nm):""; }
function syncSay(){ if(!MX.SayNames) return; document.querySelectorAll('#nameCard [data-sayb]').forEach(function(b){ var i=+b.getAttribute("data-sayb"), p=sayProf(i); b.querySelectorAll("[data-sy]").forEach(function(inp){ var v=p[inp.getAttribute("data-sy")]||""; if(document.activeElement!==inp&&inp.value!==v) inp.value=v; }); sayPaint(i,p); }); }
function deviceCopy(){
  var tv=onTV(), t=tv?"Riders on this TV":"Riders on this phone";
  $("humansTitle").textContent=t; $("humanSeg").setAttribute("aria-label",t);
  $("humansDesc").textContent="0 = watch the pros race the season. Two or more share the "+(tv?"remote":"phone")+".";
  if($("humanSeg").querySelector(".bg-stepper__btn")) drawRiders();
  syncControls();
}
function syncStart(){
  var rb=$("resumeBtn"), sb=$("startBtn"), resumable=rb.style.display!=="none", si=seasonInfo(cfg.sid);
  $("startLabel").textContent=cfg.one?(resumable?"New race":"Start the race"):resumable?"New season":"Start the season";
  var parts=[]; if(si){ parts.push(si.year+" "+SHORTS[si.series]+(si.tier?" "+si.cls:"")); parts.push(cfg.one?(cfg.oneW||"one race"):plural(si.rounds,"round")); }
  if(!resumable){ parts.push(LEN_NAME[RD.MODE_OF[cfg.length]||"real"]); }
  $("startSub").innerHTML=subParts(parts);
  $("startDock").classList.toggle("has-resume",resumable);
  sb.classList.toggle("bg-btn--primary",!resumable); sb.classList.toggle("bg-btn--secondary",resumable);
  rb.classList.toggle("bg-btn--primary",resumable); rb.classList.toggle("bg-btn--secondary",!resumable);
}
function seasonWords(g){ return g.year+" "+SHORTS[g.series]+(g.tier?" "+g.cls:""); }
function resumeText(){
  if(ui.result) return;
  var s="Back to the season";
  if(G&&!G.over){ var c=G.cal[G.ri]; s=G.year+" "+SHORTS[G.series]+(G.tier?" · "+G.cls:"")+" · round "+(G.ri+1)+" of "+G.cal.length+(G.race?" · "+(c.city||c.venue):""); }   /* (the class its own part: "2025 Supercross 250SX West" in one piece ran out of the button on both sides) */
  $("resumeLabel").textContent="Resume"; $("resumeSub").innerHTML=subParts(s.split(" · "));
}
function resultDue(){ var B=BG(); return !!(G&&G.over&&ui.finished===gen&&B&&B.win&&luxe()); }   /* (brief 107: also after the screen has been seen: a finished season that is not continued stays one press away in the Menu) */
function menuResult(){
  if(!resultDue()) return;
  ui.result=true; $("resumeBtn").style.display="block";
  var L=S.standings(G);
  var nc=S.nextChoices(G,IDX), nw=S.nextWords(nc);
  if(ui.winShown===gen){ $("resumeLabel").textContent="Back to the champion"; $("resumeSub").textContent=nc.next?nw.main:L[0].name+" is the champion"; }
  else { $("resumeLabel").textContent="See the result"; $("resumeSub").textContent=L[0].name+" is the champion"; }
  saveBar.refresh(); syncStart(); barTitle();
}
function showSetup(on,resume){
  var s=$("setup"), b=document.body, se=document.scrollingElement||document.documentElement;
  s.style.display=on?"":"none";
  b.classList.toggle("mx-in-setup",on);
  $("menuBtn").hidden=on;
  if(on){ closeSheets(); closeWin(); syncStart(); se.scrollTop=0; setView(ui.view,true); }
  if(!on&&G){
    if(!G.race&&ui.view==="race") ui.view="season";
    if(ui.view==="race"){ try{ se.scrollTop=0; window.scrollTo(0,0); }catch(e){} }   /* back to the race: from its top (the Menu's own scroll left the Flip button under the top bar) */
    setView(ui.view);
    if(resume&&ui.result){ ui.result=false; setTimeout(function(){ if(G&&G.over&&!setupShown()) openWin(); },250); }
    else if(ui.pendRound){ setTimeout(function(){ if(G&&ui.pendRound&&!busy&&!ui.lastDone&&!setupShown()&&!sheetUp()) openPodium(); },250); }   /* the Menu shut the results sheet: the podium is still due */
    armBack();
    if(!busy) drive();
    if(onTV()) setTimeout(function(){ var a=document.activeElement; if(G&&!setupShown()&&!sheetUp()&&(!a||a===document.body)) focusTV(ui.view==="race"?mainControl():$("goBtn")); },140);   /* back from the Menu: the D-pad's mark returns (audit: it was nowhere) */
  }
  barTitle(); trackShow(); annSync();
  var B=BG(); if(luxe()&&B.toast&&B.toast.place) B.toast.place();
}
function setView(v,keepBody){
  var was=ui.view; ui.view=v; var b=document.body; if(was==="race"&&v==="season"&&!ui.pendRound) annLeave(G&&G.over?"season":"");
  /* [bcast] */ bcSync(); /* [/bcast] */
  b.classList.toggle("mx-v-season",v==="season"); b.classList.toggle("mx-v-race",v==="race");
  var setup=setupShown();
  b.classList.toggle("bg-app--scene",setup||v==="season"); b.classList.toggle("bg-app--felt",!setup&&v==="race");
  if(keepBody) return;
  if(v==="season"){ renderSeason(); if(was==="race"&&annOn()){ try{ window.scrollTo(0,0); }catch(e){} } }   /* back from a race with the announcers on: the season opens at its top, so the caption on top (the post-race talk) never sits over "Watch" / "To the gate" */
  else { layoutArena(); renderRace(); }
  trackShow();
  barTitle();
}
function barTitle(){
  var e=$("barEyebrow"); if(!e) return;
  var t;
  if(setupShown()) t=liveGame()?"Paused":ui.result?(G&&G.one?"Race over":"Season over"):cfg.one?"One race":"New season";
  else if(!G) t="New season";
  else if(G.over&&ui.finished===gen) t=G.one?"Race over":"Season over";
  else if(ui.view==="race"&&ui.rc){ var c=rcCal(); t=(dayCls()&&innerWidth<520?"":(c.city||c.venue)+" · ")+dayCls()+(ui.label||""); }   /* (a phone: the class and the race; the city is in the race's own head) */
  else t=G.year+" · round "+Math.min(G.ri+1,G.cal.length)+" of "+G.cal.length;
  if(e.textContent!==t) e.textContent=t;
}

/* ================= saving ================= */
function pack(){ if(!G) return null; var pk={G:JSON.parse(JSON.stringify(ui.home||G)),cfg:JSON.parse(JSON.stringify(cfg)),view:ui.view}; if(DAY&&DAY.comps.length&&!(ui.home||G).tier){ try{ var dk=DAY.pack(); if(dk) pk.day=dk; }catch(e){} }   /* both classes every race day: the smaller class beside the home season (what a small race on screen is in the middle of is in day.now) */ pk.rms=Math.round(recPlayMs());   /* rms: the play time so far, for the record book (a save without it counts from 0) */ var as=BOOTH?BOOTH.state():null; if(as) pk.ann=as; if(G.over) pk.recd=ui.recGen===gen; return pk; }   /* ann: the announcers' variety memory (plain JSON; a save without it loads as before) */
/* mxann4: the people's seasons on this device (the career book the announcers read: years before the season only), kept with every save */
function keepCareer(){ try{ if(MX.Journal&&G) MX.Journal.keep(G); }catch(e){} }
function annCareer(n){ try{ return MX.Journal?MX.Journal.career(null,n):[]; }catch(e){ return []; } }
function save(){ if(!G) return; if(!ui.home) keepCareer(); var pk=pack(); if(pk) Saves.auto(GAME,pk); }   /* brief 107: a season that is over and not yet continued is kept too (leave on the champion's screen, come back: the same screen with the same buttons) */
function loadSaved(d){
  if(!d||!d.G||d.G.id!=="mxwar"||d.G.v!==S.VER) throw new Error("not a Motocross War save");
  S.upgrade(d.G);   /* mxlaps: a save made with the battle lengths races on at the real lengths (short -> Half length) */
  var bad=S.check(d.G); if(bad.length) throw new Error("save fails its check: "+bad[0]);
  gen++; clearTimeout(timer); busy=false; intent=0; skipQ=false;
  G=d.G; setTimeout(function(){ try{ bankNames(); }catch(e){} },600); var c=d.cfg||{}; for(var k in c) if(Object.prototype.hasOwnProperty.call(cfg,k)) cfg[k]=c[k];
  annNew(d.ann&&d.ann.v===1?d.ann:null);   /* the announcers: a fresh commentator with the memory this save kept (an older save has none) */
  cfg.length=RD.MODE_OF[cfg.length]||"real";
  cfg.speed=normSpeed(cfg.speed); setSpeedSeg(); cfg.skill=normSkill((G.o&&G.o.skill)||cfg.skill); setSkillSeg(); setAuto(cfg.auto);
  loadTracks(G.sid);   /* (brief 119: the season picked up again rides its real tracks) */
  resetUI();
  ui.rid=G.over?(d.recd===false&&G.jr&&G.jr.id?"mxwar-"+G.jr.id:""):recId(); recMs=+d.rms>0?+d.rms:0; recOn(); if(G.over&&d.recd!==false) ui.recGen=gen;   /* the record book: a loaded season is a new game (fresh id); one that is already over records nothing */
  ui.view=G.race?"race":"season"; ui.rc=G.race; ui.lap=0; ui.rmap=G.rmap?G.rmap.slice():null; ui.label=G.race?raceLabel():"";
  closeSheets(); closeWin();
  /* [bcast] */ if(!BCM) Sound.music(GAME); /* [/bcast] */
  showSetup(false); drawSetup(); armBack(); dayAttach(d.day||null);
  if(G.over){ ui.finished=gen; if(ui.rid) recordSeason(); /* a finished season that was left before its entry was made: recorded once, now (its id is the season's own, so a second load adds nothing) */ setView("season"); setTimeout(function(){ if(G&&G.over&&!setupShown()) openWin(); },300); }
  /* mxtimewire: a save from before the per-round timing: attach it from the season file (mxsave: the race under way then takes its researched length) */
  if(!(G.tmv>=2)){ var g0=G, my=gen; loadSeason(G.sid).then(function(Dd){ if(G!==g0||my!==gen) return; var r0=G.race, l0=r0?r0.o.len+"|"+r0.lapS:""; var n=S.attachTiming(G,Dd); save(); if(n&&ui.view==="season"&&!setupShown()) renderSeason(); if(r0&&r0===G.race&&l0!==r0.o.len+"|"+r0.lapS) lenSync(); lenNotice(my); },function(){ lenNotice(my); }); }
  else lenNotice(gen);
}
/* mxsave: an old save's race under way now runs its real length (season.js realLive): say so ONCE (G.lenNote is cleared and saved at
   once, so a later load of this save says nothing), after the "loaded" toast */
function lenWords(n){
  var len=n.half?"half its real length":"its real length";
  if(n.done>=n.real) return "This race now runs "+len+": "+plural(n.real,"lap")+". "+n.done+" are done, so the checkered flag falls this lap.";
  return "This race now runs "+len+": "+plural(n.len,"lap")+(n.done>0?" ("+n.done+" done)":"")+".";
}
/* the season file's research came after the race was drawn (a save from before the per-round timing): the race on screen takes its
   researched laps and lap time (the lap chip, the track's lap count, pace and flag) */
function lenSync(){
  var rc=ui.rc, T=track(); if(!rc||!G||rc!==G.race) return;
  if(T){ T.setPace(lapGuess()); if(T.setFirst) T.setFirst(firstMs()); if(rc.phase!=="gate") T.setLaps(rc.battle,rc.o.len); T.setFlag(rc.over?"checkered":(beatRace()?bFlagNow(rc):rc.phase!=="gate"&&rc.battle+1===rc.o.len?"white":null)); }
  if(race3D()&&!busy){ ui.trk3=null; riders3D(); }   /* 3D: the race set again with its laps, placed where the clock is */
  ui.white=rc.phase!=="gate"&&rc.battle+1>=rc.o.len?gk()+"|"+G.rkey:null;
  if(rc.phase!=="gate"&&!rc.over){ $("midBig").textContent="Lap "+Math.min(ui.lap,rc.o.len); $("midSmall").textContent="of "+rc.o.len; }   /* as drawDuel */
  chips();
}
/* mxsave review: the MANUAL "Save game" slot keeps the old save until it is saved over, so loading it again would say it again: the
   notices said are remembered per race (season, round, race, the season's dice, the lengths; the last 12, guarded) and said once */
var LENK="bg_mxwar_lensaid";
function lenNotice(my){
  if(my!==gen||!G||!G.lenNote) return;
  var n=G.lenNote, id=[G.sid,G.ri,G.rkey,G.rs,n.was,n.len,n.done].join("|"); delete G.lenNote; save();
  var said=[]; try{ said=JSON.parse(localStorage.getItem(LENK)||"[]"); if(!Array.isArray(said)) said=[]; }catch(e){ said=[]; }
  if(said.indexOf(id)>=0) return;
  setTimeout(function(){ if(my!==gen) return; toast(lenWords(n),{ms:5200}); said.unshift(id); try{ localStorage.setItem(LENK,JSON.stringify(said.slice(0,12))); }catch(e){} },2600);
}
function resetUI(){ ui.winShown=-1; ui.result=false; ui.finished=-1; ui.order=[]; ui.lastCards={}; ui.bikes={}; ui.pendRound=null; ui.pendSeason=null; ui.log=[]; ui.rc=null; ui.facts={}; ui.you={}; ui.factK=0; ui.twMark=null; TW.key=""; ui.rmap=null; ui.hs=null; ui.trkKey=null; ui.trk3=null; v3wait={}; v3prep=null; disp=null; trackShow(); renderLog(); }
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
  s=s||{}; cfg.series=LONG[s.series]?s.series:"sx"; cfg.sid=s.sid||null; cfg.humans=s.humans!=null?clamp(+s.humans|0,0,8):1; cfg.length=RD.MODE_OF[s.length]||"real";
  cfg.one=!!s.one; cfg.oneN=+s.oneN||null; cfg.speed=normSpeed(s.speed); cfg.skill=normSkill(s.skill); cfg.auto=!!s.auto; cfg.others=s.others==="sim"?"sim":"ask"; cfg.fill=s.fill==="roster"?"roster":"full";
  cfg.nonTitle=s.nonTitle!==false; cfg.quali=s.quali==="off"?"off":"on"; cfg.fantasy=s.fantasy==="off"?"off":"on"; cfg.rivals=s.rivals==="off"?"off":"on"; cfg.rough=s.rough==="off"?"off":"on"; cfg.injuries=s.injuries==="off"?"off":"on"; cfg.ruts=s.ruts==="off"?"off":"on"; cfg.war=(s.war&&typeof s.war==="object")?JSON.parse(JSON.stringify(s.war)):{};
  setSpeedSeg(); setSkillSeg(); setAuto(cfg.auto); drawSetup();
}
var saveBar=Saves.bar({game:GAME,el:$("svbar"),version:1,snapNote:"exactly as it is now",saveToast:"Season saved",
  getSettings:function(){ return JSON.parse(JSON.stringify(cfg)); },
  applySettings:applySettings,
  standard:function(){ applySettings({series:cfg.series,sid:cfg.sid,humans:cfg.humans}); },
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
  var d=a&&a.data; if(!d||!d.G||d.G.id!=="mxwar") return false;
  ui.cont=true; $("resumeBtn").style.display="block"; $("resumeLabel").textContent="Continue";
  $("resumeSub").innerHTML=subParts([d.G.year+" "+(SHORTS[d.G.series]||"")+(d.G.tier?" "+d.G.cls:""),d.G.over?(d.G.one?"race over":"season over"):"round "+(d.G.ri+1)+" of "+d.G.cal.length].concat(Saves.when&&a.ts?[Saves.when(a.ts)]:[]));
  syncStart(); return true;
}
$("startBtn").addEventListener("click",function(){
  var bad=numsBad();
  if(bad>=0){ syncNums(); toast(numState(bad).t+" Pick a free number."); var inp=$("nameCard").querySelector('input[data-rx="num"][data-i="'+bad+'"]'); if(inp){ try{ inp.scrollIntoView({block:"center"}); }catch(e){} focusIn(inp); } return; }
  if(liveGame()&&!ui.newOk){ confirmNew(); return; }
  ui.newOk=false; Sound.skip(); closeSheets(); closeWin(); armBack(); startSeason();
});
function confirmNew(){
  var c=G.cal[Math.min(G.ri,G.cal.length-1)];
  $("newSheet").innerHTML='<div class="bg-sheet__grip" aria-hidden="true"></div><div class="mx-shd"><span class="bg-eyebrow">New season</span><h2 class="bg-sheet__title" id="newTitle">Start a new season?</h2>'+
    '<p class="bg-sheet__sub">Your '+esc(seasonWords(G))+" season (round "+(G.ri+1)+" of "+G.cal.length+", "+esc(c.city||c.venue)+") ends. Save it first with Save game if you want to come back to it.</p></div>"+
    '<div class="mx-sacts"><button class="bg-btn bg-btn--secondary bg-btn--lg" id="newYes" type="button">Start the new season</button><button class="bg-btn bg-btn--primary bg-btn--lg" id="newNo" type="button" data-autofocus>Keep racing</button></div>';
  sheetOpen($("newBox"),{focus:"#newNo"});
  $("newYes").addEventListener("click",function(){ sheetClose($("newBox")); ui.newOk=true; $("startBtn").click(); });
  $("newNo").addEventListener("click",function(){ sheetClose($("newBox")); $("resumeBtn").click(); });
}
function startSeason(){
  fixSeason();
  var id=cfg.sid, my=++gen; clearTimeout(timer); busy=false; intent=0; skipQ=false;
  if(!id){ toast("Pick a season first."); return; }
  var d=DATA[id];
  if(!d) toast("Loading the "+seasonInfo(id).year+" season...",{ms:1600});
  loadSeason(id).then(function(D){
    if(my!==gen) return;
    var B=BG(); if(B&&B.toast&&B.toast.hide) B.toast.hide();
    try{ G=S.newSeason(D,IDX,seasonOpts(),humanList()); }catch(e){ toast("This season can't be raced: "+e.message); return; }
    try{ bankNames(); }catch(e){} resetUI(); ui.rid=recId(); recMs=0; recOn(); ui.view="season"; annNew(null); dayAttach(null);
    /* [bcast] */ if(!BCM) Sound.music(GAME); /* [/bcast] */
    save(); showSetup(false); setView("season"); armBack();
    focusTV($("goBtn"));
  },function(){ if(my===gen) toast("Couldn't load that season (offline?). Try another year or go online once."); });
}

/* ================= the season screen ================= */
function myId(){ return G&&G.humans.length?G.humans[0]:null; }
/* a plate: white with the team colour down its edge; the championship points leader's is RED (the CEO v2); an assigned number (no source
   gives the rider's real one) is set in italics and says so */
function plateHTML(R){ var red=R.id===redId(), gen=R.plateGen&&R.kind!=="human"; /* review fix: a person's number is theirs (picked, or picked for them), never "assigned" */
  return '<span class="mx-pl'+(gen?" is-gen":"")+(red?" is-red":"")+'" style="'+A.mkStyle(R.bike)+'" title="'+(red?"Red plate: the points leader. ":"")+(gen?"Number assigned for the game (no source gives it)":"")+'">'+(R.plate!=null?R.plate:"-")+"</span>"; }
function nameHTML(R){ return esc(R.name)+(R.kind==="privateer"?' <span class="mx-priv">(privateer)</span>':""); }
/* number 9: a rider who is out for the next round (the season sheet and the gate list say so, and when he is due back) */
function outTag(id){ var I=MX.Injury, o=I&&G&&I.on(G)?I.outOf(G,id):null; return o?'<span class="mx-out">'+esc(I.outText(o))+"</span>":""; }
function outStrip(){ var I=MX.Injury, L=I&&G&&I.on(G)?I.outList(G):[]; if(!L.length) return ""; return '<p class="mx-inj mx-inj--out">Out: '+L.slice(0,6).map(function(o){ var R=G.riders[o.id]; return esc(R.name)+" ("+(o.back?"back at round "+o.back:"out for the season")+")"; }).join(", ")+(L.length>6?" and "+(L.length-6)+" more":"")+".</p>"; }
function suspTag(id){ var b=MX.Rough&&MX.Rough.back?MX.Rough.back(G,id):0; return b?'<span class="mx-tag mx-tag--dnf">suspended, back at round '+b+"</span>":""; }   /* number 10 */
function lastNames(L){ var m={}, a=L.map(function(r){ return String(rider(r.id).name||""); }), s=A.shortNames?A.shortNames(a):a.map(function(x){ return x.split(" ").pop(); }); L.forEach(function(r,i){ m[r.id]=s[i]; }); return m; }   /* (lists: the surname, one rule: art.js shortNames) */
function stRow(r,meIds,top,sn){
  var R=rider(r.id), me=meIds.indexOf(r.id)>=0;
  return '<li class="'+(me?"is-me":"")+'"'+rvAttr(r.id)+'><span class="mx-st__p">'+r.place+"</span>"+plateHTML(R)+'<span class="mx-st__n">'+(sn&&sn[r.id]&&R.kind!=="human"?esc(sn[r.id])+(R.kind==="privateer"?' <span class="mx-priv">(privateer)</span>':""):nameHTML(R))+"</span>"+rvTag(r.id)+suspTag(r.id)+outTag(r.id)+(me&&!(G.humans.length===1&&/^you$/i.test(R.name))?'<span class="mx-you">'+(G.humans.length>1?"P"+(R.seat+1):"You")+"</span>":"")+
    '<span class="mx-st__v">'+r.pts+'</span><span class="mx-st__g">'+(r.place===1?(r.wins?plural(r.wins,"win"):"leader"):"-"+(top-r.pts))+"</span></li>";
}
function standRows(L,max){
  var meIds=G.humans, out=[], top=L.length?L[0].pts:0, shown={}, sn=onTV()||window.innerWidth<520?lastNames(L):null;
  L.slice(0,max).forEach(function(r){ out.push(stRow(r,meIds,top,sn)); shown[r.id]=1; });
  var oi={}; try{ if(MX.Injury&&MX.Injury.on(G)) MX.Injury.outList(G).forEach(function(o){ oi[o.id]=1; }); }catch(e){}   /* number 9: a man who is out is on the sheet wherever he stands */
  var rest=L.filter(function(r){ return (meIds.indexOf(r.id)>=0||oi[r.id])&&!shown[r.id]; });
  if(rest.length){ out.push('<li class="is-gap" aria-hidden="true">...</li>'); rest.forEach(function(r){ out.push(stRow(r,meIds,top,sn)); }); }
  return out.join("");
}
/* the TV's standings panel is one screen: the top of the table gives way (a row at a time) until the rider's own row and the hurt riders' rows all stand inside it (audit: they were cut off at the bottom) */
function fitStand(L,n){
  var el=$("standList"), box=el&&el.closest?el.closest("section,.bg-card,.bg-panel"):null; if(!box||box.id==="seasonView") return;
  var k=0; while(n>3&&k++<16&&box.scrollHeight>box.clientHeight+1){ n--; el.innerHTML=standRows(L,n); }
  return n;
}
function teamTable(){
  var t={}, rows=[];
  G.results.forEach(function(res){
    var seen={};
    res.cls.forEach(function(id,p){ var R=G.riders[id], b=R&&R.bike; if(!b||b==="Privateer"||seen[b]) return; seen[b]=1;
      var e=t[b]||(t[b]={make:b,pts:0,wins:0,best:99}); e.pts+=res.pts[id]||0; if(p===0) e.wins++; if(p<e.best) e.best=p; });
  });
  for(var k in t) rows.push(t[k]);
  rows.sort(function(a,b){ return b.pts-a.pts||b.wins-a.wins||a.best-b.best||(a.make<b.make?-1:1); });
  rows.forEach(function(r,i){ r.place=i+1; });
  return rows;
}
function renderSeason(){
  if(!G) return;
  if(DAY&&!ui.home&&!ui.dayWait&&DAY.comps.length&&!DAY.syncing){ var gS=G; DAY.sync(); if(DAY.syncing) DAY.syncing.then(function(){ if(G===gS&&!ui.home&&ui.view==="season"&&!setupShown()) renderSeason(); }); }   /* (rounds of the smaller class that lie before this one are raced quietly; then the screen says what comes) */
  if(v3state==="off"&&want3D()&&!G.over) setTimeout(function(){ if(v3state==="off"&&want3D()) load3D(); },700);   /* the 3D race loads while the season shows, so the first race opens in 3D */
  else if(use3D()&&!G.over) prepareNext3D();   /* (and its next world is built meanwhile) */
  var si=seasonInfo(G.sid), n=G.cal.length, L=S.standings(G), me=myId(), mine=me?L.filter(function(r){ return r.id===me; })[0]:null;
  $("seEyebrow").textContent=LONG[G.series]+" · "+G.cls;
  var one=G.one?oneName():"";   /* (number 36: one race) */
  $("seTitle").textContent=one?one+" "+G.year:G.year+" season";
  $("seSub").textContent=G.over?"Season over · "+L[0].name+" is the champion"+(mine?" · you finished "+ord(mine.place)+" with "+plural(mine.pts,"point"):""):
    "Round "+(G.ri+1)+" of "+n+(mine&&G.results.length?" · "+(G.humans.length>1?mine.name+" is ":"you are ")+ord(mine.place)+" with "+plural(mine.pts,"point"):" · "+G.roster.length+" real riders"+(G.humans.length?" and "+(G.humans.length>1?G.humans.length+" of you":"you"):""));
  if(one) $("seSub").textContent=G.over?G.riders[G.results.length?G.results[G.results.length-1].winner:L[0].id].name+" wins"+(mine?" · you finished "+ord(mine.place):""):"One race · "+G.roster.length+" real riders"+(G.humans.length?" and "+(G.humans.length>1?G.humans.length+" of you":"you"):"");
  $("seProg").style.transform="scaleX("+(n?G.ri/n:0).toFixed(3)+")";
  /* the next race */
  var go=$("goBtn"), sim=$("simBtn");
  if(G.over){
    $("nextPic").hidden=true; $("nextEyebrow").textContent=one?"Race over":"Season over"; $("nextTitle").textContent=one?G.riders[oneWinner()].name+" wins "+one:L[0].name+" is the "+G.year+" champion";
    $("nextSub").innerHTML=one?"":esc(plural(G.cal.length,"round")+" raced.");
    setBtn(go,one?"The winner":"The champion","trophy"); sim.hidden=true; $("timesBtn").hidden=true;
  } else {
    var nx=S.next(G), c=nx.round, F=S.calFormat(G,c);
    $("nextEyebrow").textContent="Round "+(G.ri+1)+" of "+n+(c.title?"":" · no points (exhibition)")+(c.mult>1?" · points x"+c.mult:"");
    var dd=dayDueNow();   /* both classes every race day: the smaller class races first, so the card is about its race (the big class's night is told again after it) */
    $("nextTitle").textContent=(c.city||c.venue)+" · "+(dd?dayRace(dd):nx.label);
    if(MX.TrackPick&&!one) MX.TrackPick.fill($("nextPic"),G.sid,G.ri,!document.documentElement.hasAttribute("data-tv"),G.cal.length);
    var L1=[], L2=[], ex=[];   /* one short line per fact: where and when, how long, what tonight is */
    if(c.venue&&c.city) L1.push(esc(c.venue)); else if(c.venue||c.city) L1.push(esc(c.venue||c.city)); if(c.date) L1.push(esc(fmtDate(c.date)));
    if(nx.n) L2.push(nx.n+" riders"); L2.push(esc(plural(nx.len,"lap"))+(nx.lapS?" · about "+Math.max(1,Math.round(nx.len*nx.lapS/60))+" min":""));
    if(nx.newRound) ex.push((G.series==="mx"?"Today: ":"Tonight: ")+esc(nightWords(F)));
    if(!nx.humanIn&&G.humans.length) ex.push("You are not in this race");
    if(dd){ L2=[]; ex=[esc(dayLine(dd))]; }   /* (what comes tonight: the small race, then the big class; not the big heat's laps) */
    $("nextSub").innerHTML=[L1.join(" · "),L2.join(" · ")].concat(ex).filter(Boolean).map(function(t){ return '<span class="mx-ln">'+t+"</span>"; }).join("");
    $("timesBtn").hidden=!!dd;   /* (the big class's race times come back with its night: three buttons do not fit the card) */
    var cw=G.carry&&!G.results.length?S.carryWords(G):null;   /* (with a small race first the card is about it: last season's words come with the big class's night) */   /* brief 107: the first round of a season handed on: the plate and every person's career, one line each */
    if(cw&&!dd&&(cw.plate||cw.swap.length||cw.lines.length)) $("nextSub").innerHTML+="<br><b>Last season:</b> "+esc([cw.plate].concat(cw.swap,cw.lines.slice(0,3)).filter(Boolean).join(" "));
    var final=nx.kind==="main"||nx.kind==="moto";
    ui.goSim=!nx.humanIn&&!final&&cfg.others==="sim"&&G.humans.length>0;
    setBtn(go,ui.goSim?"Sim to results":nx.humanIn||final?"To the gate":"Watch",ui.goSim?"":"play");
    sim.textContent="Sim to results"; sim.hidden=nx.humanIn||ui.goSim;   /* mxlaps: any race you are not in (the Main too) can be simmed */
    if(qlDue()){ setBtn(go,"To qualifying","play"); sim.hidden=true; }   /* fix49: a new round begins with its qualifying */
    if(dd){ ui.goSim=false; setBtn(go,dayMorning(dd)?"To qualifying":"To the gate","play"); sim.textContent="Go to the "+MX.Day.nick(G).many; sim.hidden=false; }   /* the smaller class races first: To the gate = its race on the screen, the second button = its race at once */
    else if(ui.home){ sim.hidden=true; }
  }
  fanSeason();   /* fix49: today's fastest, the two buttons, the fantasy table */
  rivSeason(); if(rvOn()) fitCond($("standList"));   /* brief 95 B: the rivalries (a name beside the word "rival" takes the condensed face before it is cut) */
  ["standList","teamList"].forEach(function(k){ var e=$(k), c=e&&e.closest?e.closest("section,.bg-card,.bg-panel"):null; if(c&&c.id!=="seasonView") c.hidden=!!one; }); setBtn($("saveBtn"),one?"Save this race":"Save the season","save");   /* (number 36: one race has no table) */
  /* the calendar */
  $("calList").innerHTML=G.cal.map(function(c,i){
    if(one&&i!==G.ri-(G.over?1:0)) return "";   /* (one race: only its own line) */
    var done=i<G.ri, nxt=i===G.ri&&!G.over, res=G.results.filter(function(r){ return r.ri===i; })[0], w=res?G.riders[res.winner]:null;
    return '<li class="'+(done?"is-done":"")+(nxt?" is-next":"")+'"><span class="mx-cal__n">'+(i+1)+'</span><span class="mx-cal__c"><b>'+esc(c.city||c.venue)+"</b><span>"+realTag(i)+(c.venue&&c.city?'<em class="mx-cal__v">'+esc(c.venue)+(c.date?" · ":"")+"</em>":"")+esc(c.date?fmtDate(c.date):"")+"</span></span>"+
      '<span class="mx-cal__w">'+(w?esc(A.shortName?A.shortName(w.name):w.name):nxt?"Next":c.title?"":"exhibition")+"</span></li>";
  }).join("");
  if(onTV()) [].forEach.call($("calList").querySelectorAll("li.is-done"),function(li){ var c=li.querySelector(".mx-cal__c"); if(c&&c.scrollWidth>c.clientWidth+1) li.classList.add("is-short"); });   /* (a round that is over: its date gives way to its winner, else "Rancho Cordova May 22" ran under "Carmichael") */
  var none=!G.results.length;
  $("standHead").textContent=none?"Real "+G.year+" top riders":"Championship standings";
  $("standList").innerHTML=none?realOrder(onTV()?9:10):standRows(L,onTV()?(fanAny()?9:20):10);
  $("fullBtn").hidden=none||L.length<=(onTV()&&!fanAny()?20:10);
  if(!none&&onTV()&&fitStand(L,fanAny()?9:20)<L.length&&$("fullBtn").hidden){ $("fullBtn").hidden=false; fitStand(L,fanAny()?9:20); }   /* (the button stands in the panel: it is shown before the rows are fitted, else it came after and was cut by the TV's bottom edge) */
  var T=teamTable();
  $("teamList").innerHTML=T.length?T.slice(0,onTV()?10:8).map(function(r){ return '<li><span class="mx-st__p">'+r.place+'</span><span class="mx-mk" style="'+A.mkStyle(r.make)+'">'+esc(r.make)+'</span><span class="mx-st__n"></span><span class="mx-st__v">'+r.pts+'</span><span class="mx-st__g">'+(r.wins?plural(r.wins,"win"):"")+"</span></li>"; }).join(""):
    '';
  var tp=$("teamList").closest("section"); if(tp) tp.hidden=!T.length||!!one;   /* (before round 1 there is no table: no empty box) */
  rivCal();   /* (brief 95 B: on the TV the calendar rolls to the next round) */
  barTitle();
  fitNext(); setTimeout(fitNext,150); setTimeout(fitNext,1200);
}
function fitNext(){ try{ var pic=$("nextPic"), nc=pic.parentNode; if(!nc.offsetParent) return; if(!pic._fit){ pic._fit=1; pic.addEventListener("load",function(){ fitNext(); }); } nc.classList.remove("is-tight","is-tighter"); if(onTV()&&nc.scrollHeight>nc.clientHeight+2){ nc.classList.add("is-tight"); if(nc.scrollHeight>nc.clientHeight+2) nc.classList.add("is-tighter"); } }catch(e){} }   /* (more words than room on the TV card, e.g. "Los Angeles · 125 West Main Event" on two lines: the picture gets smaller, or goes, and the buttons stay inside) */
/* number 36: the one race's name and its winner */
function oneRound(){ return G.cal[Math.max(0,Math.min(G.cal.length-1,G.ri-(G.over?1:0)))]; }
function oneName(){ var c=oneRound(); return MX.OneRace?MX.OneRace.name({series:G.series,rounds:G.cal},c):(c.city||c.venue||""); }
function oneWinner(){ return G.results.length?G.results[G.results.length-1].winner:S.standings(G)[0].id; }
function realOrder(k){   /* before round 1: the real order of that year, as rows (last names) */
  var L=G.roster.map(function(id){ return G.riders[id]; }).filter(function(R){ return R.pos!=null; }).sort(function(a,b){ return a.pos-b.pos; }).slice(0,k), me=G.humans;
  var sn=A.shortNames?A.shortNames(L.map(function(R){ return R.name; })):L.map(function(R){ return R.name.split(" ").pop(); });
  return L.map(function(R,i){ return '<li><span class="mx-st__p">'+R.pos+"</span>"+plateHTML(R)+'<span class="mx-st__n">'+esc(sn[i])+"</span></li>"; }).join("")+'<li class="is-gap">'+(one0()?"One race, no championship.":"The points start after round 1.")+"</li>";
}
function one0(){ return !!(G&&G.one); }
function realTop(k){ return G.roster.map(function(id){ return G.riders[id]; }).filter(function(R){ return R.pos!=null; }).sort(function(a,b){ return a.pos-b.pos; }).slice(0,k).map(function(R){ return R.name; }).join(", "); }
function setBtn(b,text,ic){ b.innerHTML=(ic?icon(ic):"")+esc(text); }
/* ================= both classes every race day (raceday.js, MXWar.Day): the CEO, 2026-12-28 ("the 125s going first and the 250s going second, just like in TV back in the 90s") =================
   The person rides the premier class. Beside the season runs the smaller class's season (D.comps: no people in it). Before the big class's race the smaller class's race comes: on the screen (To the gate) or at once (Go to the 250s).
   While a small race is on the screen G is the small season and ui.home is the person's season; dayBack() puts it back. A save keeps the person's season as G and the smaller classes as day (D.pack()). */
var DAY=null;
function gk(){ return ui.home?gen+"c"+G.sid:gen; }   /* (the key of what is on screen: the same round number of two seasons never meets) */
function dayAttach(saved){
  ui.home=null; ui.dayOff=false; var my=gen, g0=G;
  if(!DAY&&MX.Day) { try{ DAY=MX.Day.create(IDX,loadSeason); }catch(e){ DAY=null; } }
  if(!DAY||!g0){ ui.dayWait=false; return Promise.resolve(false); }
  ui.dayWait=true;
  return DAY.attach(g0,saved).then(function(ok){ return ok; },function(){ return false; }).then(function(ok){
    if(my!==gen||G!==g0) return ok;
    ui.dayWait=false;
    if(ok&&saved&&saved.now) dayResume(saved.now); else { if(DAY) DAY.now=null; if(ui.view==="season"&&!setupShown()) renderSeason(); }
    return ok; });
}
function dayDueNow(){ if(!DAY||ui.home||ui.dayOff||!G||G.over||G.tier||!DAY.ready) return null; try{ return DAY.due(); }catch(e){ return null; } }
function dayLine(d){ var b=MX.Day.nick(G), mo=dayMorning(d); return (d.first?(G.series==="mx"?"Today: ":"Tonight: "):"Next: ")+(mo?(G.year<2007?"timed practice":"qualifying")+", ":"")+"the "+dayRace(d)+", then the "+b.many+"."; }   /* ("Today: qualifying, the 250 Moto 1, then the 450s.": a new race day begins with the big class's qualifying) */
function dayRace(d){ return dayClsOf(d)+" "+d.label; }
function dayClsOf(d){ return d.cls+(d.sd&&d.k==="w"?" and East":""); }   /* "125 West", "125 West and East" (the showdown, raced by the West season) */   /* "125 West Main Event" */
function dayCls(){ return ui.home&&ui.dayCls?ui.dayCls+" ":""; }   /* (a small race on the screen: its class before the race's name, "125 West Main Event results") */
function cmpReset(){ ui.rc=null; ui.rmap=null; ui.hs=null; ui.facts={}; ui.you={}; ui.factK=0; ui.twMark=null; TW.key=""; ui.trkKey=null; ui.trk3=null; v3wait={}; v3prep=null; disp=null; ui.order=[]; ui.lastCards={}; ui.bikes={}; ui.pendRound=null; ui.pendSeason=null; ui.lap=0; ui.label=""; ui.lastDone=null; ui.showBusy=false; busy=false; intent=0; skipQ=false; }
function dayEnter(d){ var Gc=DAY.open(d); if(!Gc) throw new Error("no small race"); ui.home=G; G=Gc; cmpReset(); ui.dayCls=dayClsOf(d); }   /* (the class words of the race on the screen: "125 West", "125 West and East" at the showdown) */
function dayGo(d){
  var my=gen, g0=G; ui.dayWait=true; syncControls();
  DAY.prep(d).then(function(){
    if(my!==gen||G!==g0){ return; }
    ui.dayWait=false;
    try{ dayEnter(d); }catch(e){ ui.dayOff=true; renderSeason(); return; }
    enterRace();
  },function(){ if(my!==gen) return; ui.dayWait=false; ui.dayOff=true; toast("The "+d.cls+" race can't be set up. On to the "+MX.Day.nick(G).many+"."); renderSeason(); });
}
function daySkip(d){
  var my=gen, g0=G, said=[]; ui.dayWait=true; syncControls();
  (function next(x){
    DAY.skip(x).then(function(){
      var Gx=x.G, r=Gx.results[Gx.results.length-1]; if(r&&r.ri===Gx.ri-1&&Gx.riders[r.winner]) said=[Gx.riders[r.winner].name+" won the "+x.cls+" "+x.label+"."];
      var n=null; try{ n=DAY.due(); }catch(e){ n=null; }
      if(n&&my===gen&&G===g0) return next(n);
      if(my!==gen||G!==g0) return;
      ui.dayWait=false; save(); if(said[0]) toast(said[0],{ms:3200}); renderSeason(); goClick();
    },function(){ if(my!==gen) return; ui.dayWait=false; ui.dayOff=true; renderSeason(); });
  })(d);
}
function dayBack(){
  if(!ui.home) return;
  try{ if(MX.ShowUI&&MX.ShowUI.active()) MX.ShowUI.skip(); }catch(e){}   /* (a show of the small race never outlives it) */
  var H=DAY.close(); ui.home=null; G=H; cmpReset(); ui.rc=null; save(); var my=gen;
  setView("season");
  setTimeout(function(){ if(my===gen&&G===H&&!setupShown()&&!sheetUp()) goClick(); },80);
}
function dayResume(now){
  var c=DAY.comps.filter(function(x){ return x.k===now.k; })[0];
  if(!c||!c.G.race){ DAY.now=null; if(ui.view==="season"&&!setupShown()) renderSeason(); return; }   /* (nothing of it under way: the person's season goes on) */
  ui.home=G; G=c.G; DAY.now={k:c.k,f:now.f|0}; cmpReset(); var cc0=G.cal[G.ri]; ui.dayCls=MX.Day.nick(G).cls+(cc0&&cc0.sd&&c.k==="w"?" and East":"");
  ui.view="race"; ui.rc=G.race; ui.rmap=G.rmap?G.rmap.slice():null; ui.lap=0; ui.label=raceLabel();
  setView("race"); setTimeout(function(){ if(ui.home&&G===c.G) drive(); },60);
}
function dayChampLine(){ if(!DAY||ui.home||!G||!G.over) return ""; var c=[]; try{ c=G.one?dayWinners():DAY.champs(); }catch(e){ c=[]; } return c.length?c.map(function(x){ return x.cls+(G.one?" winner: ":" champion: ")+x.name; }).join(" · ")+".":""; }
function dayWinners(){ return DAY.comps.map(function(x){ var r=x.G.results[x.G.results.length-1], R=r&&x.G.riders[r.winner]; return R?{cls:MX.Day.nick(x.G).cls,name:R.name}:null; }).filter(Boolean); }   /* (one race: the winner of the smaller class's race of that day) */

function goClick(){
  if(!G||busy||ui.dayWait) return;
  if(DAY&&DAY.syncing&&!ui.home){ var gp=G; DAY.syncing.then(function(){ if(G===gp&&!ui.dayWait) goClick(); }); return; }   /* (the smaller class's rounds are being raced quietly: a moment) */
  try{ if(MX.GateHold&&MX.GateHold.warm&&!ui.goSim&&want3D()){ var wc=G.cal[Math.min(G.ri,G.cal.length-1)]; MX.GateHold.warm(wc,{series:G.series,year:G.year,round:wc.n||(G.ri+1)}); } }catch(e){}   /* (the round's loading picture is chosen and fetched while the line-up card is still up) */
  if(G.over){ openWin(); return; }
  if(ui.home){ enterRace(); return; }
  var dd=dayDueNow(); if(dd){ if(dayMorning(dd)){ preMorning(goClick); return; } dayGo(dd,false); return; }   /* the smaller class races before the big class's line-up; on a new race day its qualifying and the picks come first, in the morning */
  if(lineupDue()){ var t=$("goBtn").textContent.trim(); if(qlOn()) t=goWord(); preRound(ui.goSim?simNow:enterRace,t||"To the gate"); return; }
  if(ui.goSim){ simNow(); return; }
  enterRace();
}
$("goBtn").addEventListener("click",goClick);
$("simBtn").addEventListener("click",function(){ if(!G||busy||ui.dayWait||G.over||ui.home) return; var dd=dayDueNow(); if(dd){ if(dayMorning(dd)){ preMorning(function(){ var d2=dayDueNow(); if(d2) daySkip(d2); else goClick(); },true); return; } daySkip(dd); return; } if(lineupDue()){ preRound(simNow,"Sim to results"); return; } simNow(); });   /* (a new race day: the qualifying first, then the small race at once) */
$("saveBtn").addEventListener("click",function(){ if(!G||G.over) return; var ok=Saves.put(GAME,"save",pack()); toast(ok?"Season saved: Load saved game brings it back":"Couldn't save (storage blocked?)",{icon:"save"}); saveBar.refresh(); });
$("fullBtn").addEventListener("click",function(){
  var L=S.standings(G), top=L.length?L[0].pts:0;
  $("fullSheet").innerHTML='<div class="bg-sheet__grip" aria-hidden="true"></div><div class="mx-shd"><span class="bg-eyebrow">'+esc(G.year+" "+LONG[G.series])+'</span><h2 class="bg-sheet__title" id="fullTitle">All riders</h2></div>'+
    '<ol class="mx-res">'+L.map(function(r){ var R=rider(r.id), me=G.humans.indexOf(r.id)>=0; return '<li class="'+(me?"is-me":"")+(onTV()?" bg-focus":"")+'"'+(onTV()?' data-focus tabindex="-1"':"")+rvAttr(r.id)+'><span class="mx-res__p">'+r.place+"</span>"+plateHTML(R)+'<span class="mx-res__n">'+nameHTML(R)+(R.plateGen&&R.kind!=="human"?' <span class="mx-asg">assigned no.</span>':"")+"</span>"+rvTag(r.id)+'<span class="mx-res__x">'+r.pts+" pts"+(r.place>1?" · -"+(top-r.pts):"")+"</span></li>"; }).join("")+"</ol>"+
    '<p class="mx-note">The <span class="mx-pl is-red" style="'+A.mkStyle("")+'">red</span> plate is the points leader. Numbers in <i>italics</i> marked "assigned no." are given by the game: no source for '+G.year+' gives that rider&rsquo;s number.</p>'+
    '<div class="mx-sacts"><button class="bg-btn bg-btn--primary bg-btn--lg" id="fullClose" type="button">Close</button></div>';
  sheetOpen($("fullBox"),{focus:"#fullClose"});
  $("fullClose").addEventListener("click",function(){ sheetClose($("fullBox")); });
});

/* ================= the race: build, lay out, draw ================= */
function raceLabel(){ if(!G||!G.round) return ""; var k=G.rkey; var r=G.round.races.filter(function(x){ return x.key===k; })[0]; return r?r.label:""; }
function enterRace(){
  if(!G||G.over) return;
  if(!ui.home){ var dd=dayDueNow(); if(dd){ dayGo(dd,false); return; } }   /* (a small race comes between the big class's races too: Moto 2) */
  flyEnd(ui.fly,"new"); var fresh=!G.race;
  if(!G.race){ var ev0=S.startRace(G); annFeed(ev0); }   /* the race event opens the show: the welcome, the intros, the engines */
  ui.fly=fresh&&G.race&&G.round&&(MX.Show&&MX.Show.firstOfDay?MX.Show.firstOfDay(G):G.round.cur===0)&&!G.round.done?{s:"due",rc:G.race}:null;   /* brief 118: once a round, before its first gate */
  ui.pre=fresh&&G.race&&MX.Show&&MX.ShowUI?{s:"due",rc:G.race}:null;   /* number 14: the show before the gate (a race picked up again has none) */
  if(ui.gate){ try{ ui.gate.d.cancel(); }catch(e){} ui.gate=null; }
  skipQ=false; ui.rc=G.race; ui.rmap=G.rmap.slice(); ui.label=raceLabel(); ui.hs=null; ui.lap=0; ui.lastWin=null; pipReset(); disp=null; ui.lastCards={}; ui.bikes={}; ui.order=[]; ui.flagged=false; ui.trkKey=null; ui.lapAt=0; ui.facts={}; ui.you={}; ui.factK=G.race.tm?G.race.tm.k:0; ui.twMark=null; TW.key=""; ui.trk3=null; v3wait={}; v3prep=null;
  save();
  setView("race");
  logLine((G.cal[G.ri].city||G.cal[G.ri].venue)+" "+ui.label+": "+ui.rc.n+" riders behind the gate.");
  drive();
}
function raceHumans(){ var rc=ui.rc; if(!rc) return []; var a=[]; rc.r.forEach(function(p,s){ if(p.human) a.push(s); }); return a; }
function humansAlive(){ var rc=ui.rc; return raceHumans().filter(function(s){ return !rc.r[s].out&&rc.r[s].pk.length>0; }); }
var GEO=null;
/* v2: the arena's top part is the TRACK (track.js: the round's loop, every rider riding it in team colours, passes as ride-ups); the cards of
   the battle under it */
var TRK=null;
/* the 2D track draws the race when the 3D race is not on, and for a race with a time model it keeps THE race clock (model mode: the clock, its limit at the
   next line, the events of the race in clock order) also while its canvas rests under the 3D picture: the 3D view rides that clock (riders3D) */
function track(){ if(!TRK&&MX.Track){ try{ TRK=MX.Track.create($("lane")); window.__mxtrk=TRK; TRK.setPace(lapMs()); TRK.onLap=leaderLap; TRK.onYellow=function(){ chips(); }; TRK.onEvent=onTrackEvent; }catch(e){ TRK=null; } } return TRK; }

/* ================= the 3D race (race3d.js, an ES module on the vendored three.js r160; mxwar/CONTRACT.md) =================
   Loaded once, the first time a season or a race is shown, by a dynamic import made at run time (an old engine can't fail to parse this file); the classic
   scripts it rides on (course.js, layouts.js, data/tracks.js) come just before it. V3 = the view: game.js drives it, the view only draws (V3.setModel: it
   places every rider on the race clock of the time model). */
var V3=null, v3state="off", v3gl=null, v3wait={};
var GFX=[["auto","Auto"],["firetv","Fire TV"],["balanced","Balanced"],["high","High"],["ultra","Ultra"],["2d","Classic 2D"]], GFXK="bg_mxwar_gfx", CAMK="bg_mxwar_cam", SLOWK="bg_mxwar_gfx_slow2";   /* (2: marks from before 2026-12-26 are dropped: every device tries the 3D race again) */
function lsGet(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
function lsSet(k,v){ try{ if(v==null) localStorage.removeItem(k); else localStorage.setItem(k,String(v)); }catch(e){} }
/* the remembered camera (fix 7, 2026-12-20): the Director (TV style, follows the action) is the default. Before this version every stop of the camera button was saved, so a camera pressed by accident (Chase: the person's rider)
   stayed for ever. A save with no version marker is from before: it is dropped once and the Director is back; a camera chosen after this version carries the marker and is kept. (Party TV: tvCam in firestick/games/mxwar.js, the same rule.) */
function camSaved(){ var cm=lsGet(CAMK); if(lsGet(CAMK+"_v")!=="2"){ lsSet(CAMK+"_v","2"); if(cm){ lsSet(CAMK,null); cm=null; } } return cm; }
/* the Graphics choice on this device: "auto" | a quality tier | "2d" */
function gfx(){ var v=lsGet(GFXK); return v==="2d"||v==="firetv"||v==="balanced"||v==="high"||v==="ultra"?v:"auto"; }
/* a TV or the Android TV app's WebView: its Auto quality is the FIRE TV tier (the Fire TV Stick class) */
function tvLike(){ return onTV()||/;\s*wv\)|\bAFT[A-Z0-9]/.test((navigator&&navigator.userAgent)||""); }
/* the 3D race needs WebGL2; ?gl=0 in the address forces the 2D track. No context is made here (a probe context costs the page a long task while the GPU
   process starts: 1.6-5.4 s in a test browser): the engine says whether it has WebGL2 at all, and the view's own check (race3d.js supported(), when it
   loads) decides; a device that fails it is remembered for this visit (v3gl = false: the classic 2D view) */
function webgl(){ if(v3gl!=null) return v3gl; try{ if(/[?&]gl=0(&|$)/.test(location.search)) return (v3gl=false); return !!window.WebGL2RenderingContext; }catch(e){ return false; } }
function slowMarked(){ return !!lsGet(SLOWK); }
function want3D(){ var g=gfx(); return g!=="2d"&&!(g==="auto"&&slowMarked())&&webgl(); }
function use3D(){ return v3state==="on"&&!!V3&&!V3.lost&&want3D(); }
/* the race on screen is drawn in 3D: the view is on and the race has a time model (its clock places the 3D riders; a race without one stays on the 2D track) */
/* brief 91 round 1: the part of the 3D picture the panels leave free (the TV layout lays the timing table over the picture's left and the rider's card over its top right): {l, r, t, b} as fractions of the picture,
   read by the start shot (r3d-cams.js rigStart) so the front of the pack is never framed under a panel. null = the whole picture (the phone layout has its panels beside the picture) */
function safeRect(){
  var h=document.documentElement; if(!h.hasAttribute("data-tv")||!document.body.classList.contains("mx-3d")) return null;
  var c=$("v3"); if(!c) return null; var b=c.getBoundingClientRect(); if(!(b.width>300&&b.height>200)) return null;
  var r={l:0.03,r:0.985,t:0.12,b:0.88}, tw=$("tower"), yb=$("youBox");
  if(tw){ var q=tw.getBoundingClientRect(); if(q.width>20&&q.height>20) r.l=Math.max(r.l,Math.min(0.42,(q.right+10-b.left)/b.width)); }
  if(yb&&!yb.hidden){ var q2=yb.getBoundingClientRect(); if(q2.width>20&&q2.height>20) r.t=Math.max(r.t,Math.min(0.4,(q2.bottom+8-b.top)/b.height)); }
  var cb=$("camBtn"); if(cb&&!cb.hidden){ var q3=cb.getBoundingClientRect(); if(q3.width>20&&q3.height>10&&q3.top>b.top+b.height*0.5) r.b=Math.min(r.b,Math.max(0.55,(q3.top-8-b.top)/b.height)); }   /* the camera button at the picture's right edge is BELOW the row (round 2: the row uses the width up to the picture's right edge) */
  var bn=$("banner"); if(bn&&bn.classList.contains("is-on")){ var q4=bn.getBoundingClientRect(); if(q4.width>20&&q4.height>10) r.t=Math.max(r.t,Math.min(0.45,(q4.bottom+6-b.top)/b.height)); }   /* a banner (a flag, the first lap) over the top of the picture */
  return r;
}
function race3D(){ return use3D()&&!!(ui.rc&&ui.rc.tm&&MX.Time&&MX.Time.walker); }
/* the quality the view starts at (r3d-quality.js reads html[data-quality] when the view is made): the Menu's tier, or Auto (a TV: FIRE TV) */
function qualityAttr(){ var g=gfx(), h=document.documentElement, q=g!=="auto"&&g!=="2d"?g:(tvLike()?(lostN>0?"lite":"firetv"):null); if(lostN>0&&g==="auto") q="lite";   /* (a lost graphics context: made again at FIRE TV LITE) */ if(q) h.setAttribute("data-quality",q); else h.removeAttribute("data-quality"); }
function loadScript(src){ return new Promise(function(res,rej){ var s=document.createElement("script"); s.src=src; s.async=false; s.onload=function(){ res(); }; s.onerror=function(){ s.remove(); rej(new Error("load "+src)); }; document.head.appendChild(s); }); }
function load3D(){
  if(v3state!=="off"||!want3D()) return;
  var imp=null; try{ imp=new Function("u","return import(u)"); }catch(e){ imp=null; }
  if(!imp){ v3state="failed"; return; }
  v3state="loading"; v3loadT=Date.now(); qualityAttr();
  setTimeout(function(){ if(v3state==="loading") released3D(); },V3LOADMAX+50);   /* a load that hangs (a stalled network) holds the race no longer: the 2D track rides on until the view comes */
  var pre=MX.Course&&MX.Layouts&&MX.Site&&window.MXWarTracks?Promise.resolve():Promise.all(["course.js","layouts.js","data/tracks.js","data/real.js","data/ground.js","site.js"].map(loadScript));
  pre.then(function(){ if(G) loadTracks(G.sid).then(realTags); return imp(new URL("race3d.js",location.href).href); }).then(function(m){
    if(!m||!m.supported||!m.supported()){ v3state="failed"; v3gl=false; mode3D(); drawGfx(); released3D(); return; }   /* (no WebGL2 here after all: the classic 2D view for this visit) */
    try{ V3=m.create($("v3"),{onLap:function(){},onFinish:function(){},fight:function(t){ logLine(t); },fightEv:function(ev,a,b){ if(BOOTH&&BOOTH.phase&&G) try{ BOOTH.phase("fight",{ev:ev,a:a,b:b}); }catch(x){} },lost:lost3D,shown:shown3D,slow:slow3D,finShot:function(n){ document.body.classList.toggle("mx-cross",n==="finish"); }}); window.__mxv3=V3; v3state="on"; if(MX.Causes) MX.Causes.eyes=function(){ return race3D()?V3:null; };   /* (number 8: the words of a fall follow the picture) */ var cm=camSaved(); if(cm&&V3.camMode) V3.camMode(cm); rpApply(); if(V3.setSafeFn) V3.setSafeFn(safeRect); }
    catch(e){ v3state="failed"; V3=null; try{ console.warn("mxwar: no 3D view",e); }catch(x){} }
    mode3D(); drawGfx();
    if(ui.view==="race"&&ui.rc&&!setupShown()){ ui.trk3=null; layoutArena(); trackRiders(); trackShow(); }
    else if(ui.view==="season") prepareNext3D(400);   /* the next race's world is built while the season shows */
    released3D();   /* (a race on screen now warms its 3D picture and waits for it: riders3D; or it goes on in 2D) */
  }).catch(function(e){ v3state="failed"; V3=null; mode3D(); drawGfx(); try{ console.warn("mxwar: the 3D view didn't load",e); }catch(x){} if(ui.view==="race"&&ui.rc&&!setupShown()){ layoutArena(); trackShow(); } released3D(); });
}
/* THE WARM HOLD (race3d.js): a new 3D race draws nothing until V3.warm() has compiled its shaders in parallel (the page stays live meanwhile). The game holds
   with it: while the view loads (the first race of a visit, at most V3LOADMAX) or warms (every new race, a race picked up again, a Graphics change), the gate
   does not drop, the race clock (the 2D track's model clock) does not run and no lap's cards turn, so nothing happens that the picture has not shown;
   released3D() (the warm resolved, the load ended, a safety timeout) lets the race go on from exactly where it waited */
var v3loadT=0, V3LOADMAX=25000;
function race3DWanted(){ return want3D()&&!!(ui.rc&&ui.rc.tm&&MX.Time&&MX.Time.walker); }
function hold3D(){
  if(!ui.rc||ui.view!=="race") return false;
  if(v3prep&&race3D()) return true;   /* (riders3D: its world and riders are being built) */
  if(v3state==="loading") return race3DWanted()&&Date.now()-v3loadT<V3LOADMAX;
  return race3D()&&!!V3.warming&&V3.warming();
}
function released3D(){ v3relT=Date.now(); holdUI(); if(!G||!ui.rc||ui.view!=="race") return; trackShow(); syncControls(); driveSoon(); }
/* ================= brief 118: THE FLIGHT BEFORE THE RACE (the CEO, 2026-12-24: "For Unadilla, the cameras should, before the race, they should point to everybody who's camping out") =================
   At the first race of a round at a real outdoor place (r3d-flight.js: Unadilla and RedBud over their campground, the others over the track) the picture opens with one flight that ends in the gate's own
   picture; the start procedure (the 30-second board, the drop) waits for it. A tap, OK, any key or "Skip the flight" ends it at once. Never for Continue, a later race of the round, or the flat 2D view. The
   Party TV has the same (firestick/games/mxwar.js flyShow). */
function flyOn(){ return !!(ui.fly&&ui.fly.s==="on"); }
function flyWait(rc){   /* the gate waits (true) while a flight is due or on */
  var f=ui.fly; if(!f||f.rc!==rc) return preWait(rc);   /* number 14: one programme: first the place from the air (outdoors, once a round), then the show with the riders, then the gate */
  if(f.s==="on"){ if(intent){ intent=0; flySkip(); } return flyOn()||preWait(rc); }
  if(intent||!race3DWanted()||v3state==="failed"||v3state==="slow"){ ui.fly=null; return preWait(rc); }   /* (a tap while the picture still loads: the person wants to go on; no 3D: no flight) */
  if(hold3D()) return true;   /* (released3D drives on) */
  if(!race3D()||!V3.flight){ ui.fly=null; return preWait(rc); }
  var info=null; try{ info=V3.flight({done:function(why){ flyEnd(f,why); }}); }catch(e){ info=null; }
  if(!info){ ui.fly=null; return preWait(rc); }
  ui.flown=rc; f.s="on"; f.at=Date.now(); f.info=info; f.t=setTimeout(function(){ flyEnd(f,"late"); },info.ms+8000);   /* (never stuck: a view that stopped drawing) */
  flyCap(info); if(BOOTH&&BOOTH.flight) try{ BOOTH.flight(Object.assign({venue:flyPlace().venue||flyPlace().city},info),G.year); }catch(e){}
  syncControls(); if(onTV()) focusTV($("flipBtn")); return true;
}
function flyEnd(f,why){
  if(!f||ui.fly!==f) return; ui.fly=null; clearTimeout(f.t); if(f.s!=="on") return;
  if(why==="late"&&V3&&V3.flightStop) try{ V3.flightStop("late"); }catch(e){}
  flyCap(null); if(BOOTH&&BOOTH.flightEnd) try{ BOOTH.flightEnd(why!=="end"); }catch(e){}
  if(why==="skip"){ var p=ui.pre; if(p&&p.rc===f.rc&&p.s!=="on") ui.pre=null; try{ if(MX.Show) MX.Show.skipGate=true; }catch(e){} intent=1; }   /* (one press before the race: straight to the gate, not to the next part of the programme) */
  v3relT=Date.now(); syncControls(); driveSoon();
}
function flySkip(){ var f=ui.fly; if(!f||f.s!=="on") return false; if(Date.now()-f.at<350) return true; try{ V3.flightStop("skip"); }catch(e){} flyEnd(f,"skip"); return true; }   /* (a tap the same moment it starts is not a skip) */
function flyPlace(){ return G.cal[Math.min(G.ri,G.cal.length-1)]||{}; }
/* the line of text: the place, small, in the lower left corner */
function flyCap(info){
  var el=$("flyCap"); if(!el){ if(!info) return; el=document.createElement("div"); el.id="flyCap"; el.className="mx-fly"; $("arena").appendChild(el); }
  document.body.classList.toggle("mx-flying",!!info); if(!info){ el.classList.remove("is-on"); return; }
  var c=flyPlace(); el.innerHTML="<b>"+esc(c.venue||c.city)+"</b><span>"+esc([c.city,c.state].filter(Boolean).join(", ")+(info.kind==="camp"?" · The campground":""))+"</span><i>"+(onTV()?"OK: skip":"Tap to skip")+"</i>"; el.classList.add("is-on");
}
document.addEventListener("keydown",function(e){ if(!flyOn()||e.repeat||sheetUp()||setupShown()||/^(Shift|Control|Alt|Meta|Tab)$/.test(e.key)) return; if(flySkip()){ e.preventDefault(); e.stopPropagation(); } },true);
/* the riders stand at the gate a moment once the picture shows them (GATE3D ms after the hold), so the drop is seen, and the picture's first frames (the
   stadium's captured light, the first draws) are behind it before the race moves */
var v3relT=0, GATE3D=1500;
function gateWait3D(){ return race3D()?Math.max(0,v3relT+GATE3D-Date.now()):0; }
/* the card over the 3D picture while it gets ready (index.html .mx-v3hold: its light bar is moved by the compositor, so it keeps moving while the page builds) */
var lostCard=false;   /* (L8: the browser took the 3D window away: the game's own "getting ready" card stands over the race window until the picture is back, never the browser's white box with a sad face) */
function holdUI(){
  if(lostCard&&(v3state==="failed"||v3state==="slow"||(v3state==="on"&&race3D()&&!hold3D()&&!(V3.fresh&&V3.fresh())))) lostCard=false; if(lostCard){ clearTimeout(holdUI.t2); holdUI.t2=setTimeout(holdUI,400); }
  var fr=!!(!hold3D()&&race3D()&&V3.fresh&&V3.fresh()), on=!!(G&&ui.rc&&ui.view==="race"&&!setupShown()&&(hold3D()||fr||lostCard)); if(fr){ clearTimeout(holdUI.t); holdUI.t=setTimeout(holdUI,90); }   /* (fr: the first pictures are still being drawn) */
  if(on!==document.body.classList.contains("mx-3dhold")) document.body.classList.toggle("mx-3dhold",on);
  if(on){ var t=$("v3holdT"), w=ui.rc.phase==="gate"?"The riders roll up to the gate":"The 3D race is getting ready"; if(t&&t.textContent!==w) t.textContent=w; if(window.MXWar&&MXWar.GateHold){ var cl=G.cal&&G.cal[Math.min(G.ri,G.cal.length-1)]||{}; MXWar.GateHold.cal($("v3hold"),cl,G.series==="mx",{series:G.series,year:G.year,round:cl.n||(G.ri+1)}); } }
}
function driveSoon(){ var my=gen; setTimeout(function(){ if(my===gen&&G&&!busy&&!setupShown()&&ui.view==="race") drive(); },0); }   /* (after the current task: never inside a render) */
/* the GPU went away (a lost WebGL context) or the device is too slow at the lowest quality: the race goes on on the 2D track, from where the clock is */
function to2D(){ if(V3) try{ V3.show(false); }catch(e){} mode3D(); drawGfx(); if(ui.view==="race"&&ui.rc){ layoutArena(); trackRiders(); trackShow(); if(!busy) renderRace(); driveSoon(); } }
var lostN=0;
/* 2026-12-27 (the Fire Stick): a lost graphics context no longer ends the 3D for the visit. The view is let go and made again once or twice at FIRE TV LITE (the smaller picture, fewer spectators: mxwar/r3d-guard.js); the race rides on in 2D meanwhile and comes back to 3D by itself (load3D) */
function lost3D(){
  lostCard=true; try{ holdUI(); }catch(e){}   /* (at once, before the page does anything else) */
  if(lostN++>=2||!want3D()||!window.__mxwar){ var d=V3; v3state="failed"; to2D(); if(d){ V3=null; if(window.__mxv3===d) window.__mxv3=null; try{ if(d.dispose) d.dispose(); }catch(e){} } return; }   /* (the dead view goes too: its canvas, world and textures) */
  var v=V3; V3=null; v3state="off"; if(window.__mxv3===v) window.__mxv3=null; try{ if(v&&v.dispose) v.dispose(); }catch(e){}
  try{ document.documentElement.setAttribute("data-quality","lite"); }catch(e){}
  to2D(); setTimeout(function(){ if(v3state==="off"&&want3D()) load3D(); },400);
}
function slow3D(info){
  if(v3state!=="on") return;
  /* the 3D race stays: a TV always (its lightest setting is the floor, as on the Party TV), a phone or a computer unless it shows fewer than about six pictures a second */
  if(tvLike()||!(info&&info.ms>=160)){ try{ console.warn("mxwar: the 3D race runs slowly at its lightest setting",info&&info.why); }catch(e){} return; }
  try{ console.warn("mxwar: the 3D race is too slow on this device: the 2D view",info&&info.why); }catch(e){}
  if(gfx()==="auto") lsSet(SLOWK,Date.now());
  v3state="slow"; to2D();
  toast("The 3D race was too slow here: the race goes on in the classic 2D view (Menu, Settings, Picture and replays, to try 3D again).",{ms:5200});
}
/* the page's mode: body.mx-3d shows the 3D picture in the lane's place (index.html) and the camera button */
function mode3D(){ var on=race3D(); document.body.classList.toggle("mx-3d",on); var b=$("camBtn"); if(b) b.hidden=!on; if(on) camLabel(); if(!on&&ui.std){ ui.std=false; document.body.classList.remove("mx-std"); } syncRest(); }
/* the camera presets (the view's own list: Director, Chase, Broadcast, ...): the button over the picture, C or Play/Pause on a remote */
function camName(){ if(!V3||!V3.camModes) return ""; var id=V3.camMode(), l=V3.camModes().filter(function(x){ return x.id===id; })[0]; return l?l.name:""; }
function camLabel(){ var b=$("camBtn"), n=camName(); if(!b||!n) return; $("camName").textContent=n; b.setAttribute("aria-label","Camera: "+n+". Change the camera"); if(b.offsetWidth) $("arena").style.setProperty("--cam-w",b.offsetWidth+"px"); }   /* (mxfix1: the cards chip takes the rest of the row) */
function camNext(){ if(!race3D()||!V3.camNext) return; var id=V3.camNext(); lsSet(CAMK,id); lsSet(CAMK+"_v","2"); camLabel(); toast("Camera: "+camName(),{icon:"info",ms:1400}); }
/* the moments the 3D picture shows (hooks.shown: the holeshot into turn 1, a crash, a pass into the top 10, a lapped rider, the checkered flag): the
   announcers call them as they show, and the page's own holeshot banner waits for it (seen3D) */
function shown3D(kind,info){ if(kind==="replay"||kind==="replayEnd") rpShown(kind,info); if(!race3D()) return; annShown(kind,info); if(kind==="holeshot") v3wait.hsSeen=true; var w=v3wait[kind]; if(w){ v3wait[kind]=null; w.forEach(function(f){ try{ f(); }catch(e){} }); } }
/* ================= brief 72: INSTANT REPLAYS (the CEO 2026-12-22: "There should be occasional instant replays") =================
   The 3D view (r3d-cams.js) picks the moments itself from what the picture really showed (a crash of the leader, a top-five rider or yours, a pass for the
   lead, a pass for the podium late on, a big jump on Often, the winner's flag) and plays them in slow motion, at most one every 45 s of race (3 a race,
   5 in a long one; Often 30 s, 5 / 8), never in the first 20 s, never from the white flag on, never while you are asked to flip (rpAsked). The page:
   the setting (Menu, Graphics: Instant replays Off / Sometimes / Often, kept on this device), the INSTANT REPLAY badge and the LIVE ribbon (the live
   leader and his gap: the race clock never stops), any key or tap skips it, R (or Rewind on a remote, or the Menu's button) replays the last big moment.
   The Party TV (firestick/games/mxwar.js) has the same. No replay in the classic 2D view. */
var RPK="bg_mxwar_replay", RP={on:false,info:null,t:0,want:0};
function rpSet(){ var v=lsGet(RPK); return v==="off"||v==="often"?v:"some"; }
function rpApply(){ if(V3&&V3.replaySet){ try{ V3.replaySet(rpSet()); V3.replayGate(rpGate); }catch(e){} } }
function rpAsked(){ var rc=ui.rc; if(!rc||rc.over||rc.phase==="gate"||!RC.need) return false; var need=RC.need(rc); return raceHumans().some(function(s){ return need.indexOf(s)>=0&&!(rc.pick&&rc.pick[s])&&!autoOf(s); }); }
function rpGate(){ return !!G&&race3D()&&ui.view==="race"&&!setupShown()&&!sheetUp()&&!resultsOpen()&&!document.hidden&&!rpAsked(); }
function rpCss(){
  if($("mxRpCss")) return;
  var st=document.createElement("style"); st.id="mxRpCss";
  /* (brief 113, the CEO 2026-12-24: "don't have the words instant replay in the center of the screen because you can't see what's going on. Maybe have it up top or out of the way": one small word at the very top edge, in the place of the race clock while it plays; nothing else over the picture) */
  st.textContent=".mx-rp{position:absolute;top:.35rem;left:50%;z-index:8;pointer-events:none;opacity:0;transform:translateX(-50%);transition:opacity .22s ease}"+
    ".mx-rp.is-on{opacity:1}.is-rpon #lapChip,.is-rpon #yelChip{visibility:hidden}"+
    ".mx-rp__b{font:800 .75rem/1 system-ui,'Segoe UI',sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#fff;background:rgba(200,0,24,.88);padding:.3rem .6rem;border-radius:.25rem;display:flex;align-items:center;gap:.4rem}"+
    ".mx-rp__b i{display:inline-block;width:0;height:0;border-style:solid;border-width:.36em 0 .36em .55em;border-color:transparent transparent transparent #fff;transform:scaleX(-1)}"+
    ".mx-rp__l{font:700 .78rem/1 system-ui,'Segoe UI',sans-serif;color:#fff;background:rgba(8,10,14,.84);padding:.32rem .55rem;border-radius:3px;display:flex;gap:.4rem;align-items:center;white-space:nowrap;max-width:70vw;overflow:hidden;text-overflow:ellipsis}"+
    ".mx-rp__l b{color:#ff3b3b;letter-spacing:.08em}"+
    ".mx-rp__d{width:.5rem;height:.5rem;border-radius:50%;background:#ff2a2a;flex:none;animation:mxRpBl 1s steps(2,start) infinite}"+
    ".mx-rp__s{font:600 .7rem/1 system-ui,sans-serif;color:rgba(255,255,255,.82);background:rgba(8,10,14,.6);padding:.25rem .5rem;border-radius:3px}"+
    ".mx-rp.is-tv{top:.9rem}.mx-rp.is-tv .mx-rp__b{font-size:1.25rem;padding:.3rem .8rem}"+
    "@keyframes mxRpBl{to{visibility:hidden}}@media (prefers-reduced-motion:reduce){.mx-rp{transition:none}.mx-rp__d{animation:none}}";
  document.head.appendChild(st);
}
function rpEl(){
  var el=$("mxRp"); if(el) return el;
  var ar=$("arena"); if(!ar) return null; rpCss();
  el=document.createElement("div"); el.id="mxRp"; el.className="mx-rp"; el.setAttribute("aria-hidden","true");
  el.innerHTML='<div class="mx-rp__b"><i></i>Replay</div><span id="mxRpLive" hidden></span><span id="mxRpSkip" hidden></span>';
  ar.appendChild(el); return el;
}
/* the LIVE ribbon: the leader now, from the tower's own rows (the live order), and his lead over the second */
function rpLive(){
  var t=$("mxRpLive"); if(!t) return;
  var rows=null; try{ rows=liveRows(); }catch(e){ rows=null; }
  var w="";
  if(rows&&rows.length&&G){ var R=G.riders[seatId(rows[0].s)], c2=rows[1]?MX.Time.towerCells(rows[1]):null, g=c2&&c2.gap?String(c2.gap).replace(/^\+/,""):"";
    w=(R?"#"+R.plate+" "+R.name+" leads":"")+(g&&/^[0-9.:]+$/.test(g)?" by "+g+(g.indexOf(":")<0?"s":""):""); }
  if(t.textContent!==w) t.textContent=w;
}
function rpShown(kind,info){
  var el=rpEl(); if(!el) return;
  if(kind==="replay"){
    RP.on=true; RP.info=info||{}; RP.t=Date.now();
    el.classList.toggle("is-tv",onTV()); $("mxRpSkip").textContent=onTV()?"OK to skip":"Tap to skip";
    rpLive(); el.classList.add("is-on"); document.body.classList.add("is-rpon");
    clearInterval(RP.iv); RP.iv=setInterval(function(){ if(!RP.on){ clearInterval(RP.iv); return; } rpLive(); if(rpAsked()&&V3&&V3.replayStop) V3.replayStop(); },500);   /* (you are asked to flip: back to live at once) */
  } else { RP.on=false; clearInterval(RP.iv); el.classList.remove("is-on"); document.body.classList.remove("is-rpon"); }
}
function rpSkip(){ if(!RP.on||!V3||!V3.replayStop) return false; if(Date.now()-RP.t<350) return true; V3.replayStop(); return true; }   /* (a tap the same moment the replay starts is not a skip) */
/* the last big moment, on demand (R, Rewind, the Menu's button): from the Menu the race is shown again first */
function rpNow(){
  if(!race3D()||!V3||!V3.camReplay) return false; if(RP.on){ rpSkip(); return true; }
  if(rpSet()==="off"){ toast("Instant replays are Off (Menu, Settings, Picture and replays).",{icon:"info",ms:1800}); return false; }
  var ok=false; try{ ok=V3.camReplay(); }catch(e){ ok=false; } if(!ok) toast("Nothing to replay just yet.",{icon:"info",ms:1400}); return ok; }
function rpFromMenu(){
  if(!G||G.over||!race3D()) return;
  if(setupShown()) $("resumeBtn").click();
  var t0=Date.now(); (function wait(){ if(Date.now()-t0>3000) return; if(!setupShown()&&!sheetUp()){ setTimeout(rpNow,450); return; } setTimeout(wait,120); })();   /* (the view starts again with the race: a few frames, then the replay) */
}
/* the Menu row (in Graphics, made here: the page's HTML is not touched) */
function rpExtras(){
  if($("rpSeg")) return;
  var note=$("gfxNote"); if(!note||!note.parentNode) return;
  var par=note.parentNode, nx=note.nextSibling;
  var head=document.createElement("div"); head.className="bg-section mx-subhead"; head.innerHTML='<h2 class="bg-eyebrow" id="rpHead" data-stage-text>Instant replays</h2>';
  var seg=document.createElement("div"); seg.className="bg-seg bg-seg--text"; seg.id="rpSeg"; seg.setAttribute("role","group"); seg.setAttribute("aria-labelledby","rpHead");
  var rn=document.createElement("p"); rn.className="mx-legend"; rn.id="rpNote"; rn.setAttribute("data-stage-text",""); rn.setAttribute("aria-live","polite");
  var btn=document.createElement("button"); btn.className="bg-btn bg-btn--secondary bg-btn--block"; btn.id="rpBtn"; btn.type="button"; btn.setAttribute("data-icon","play"); btn.style.marginTop=".75rem"; btn.textContent="Replay the last big moment";
  [head,seg,rn,btn].forEach(function(x){ par.insertBefore(x,nx); });
  btn.addEventListener("click",rpFromMenu);
}
/* number 10: THE ONE SWITCH, "Rough stuff", On / Off, in the Settings drop-down only (Players and race): nothing on the start screens. Off: no gestures, no take-outs on purpose, no fights (number 11 reads the same G.o.rough). A race under way keeps what it was made with; the next one follows the switch. */
function roughExtras(){
  if($("roughSeg")) return;
  var ls=$("lengthSeg"); if(!ls||!ls.parentNode) return;
  var par=ls.parentNode, nx=ls.nextSibling;
  var head=document.createElement("div"); head.className="bg-section mx-subhead"; head.innerHTML='<h2 class="bg-eyebrow" id="roughHead" data-stage-text>Rough stuff</h2>';
  var seg=document.createElement("div"); seg.className="bg-seg bg-seg--text"; seg.id="roughSeg"; seg.setAttribute("role","group"); seg.setAttribute("aria-labelledby","roughHead");
  var rn=document.createElement("p"); rn.className="mx-legend"; rn.id="roughNote"; rn.setAttribute("data-stage-text",""); rn.setAttribute("aria-live","polite");
  [head,seg,rn].forEach(function(x){ par.insertBefore(x,nx); });
}
function drawRough(){
  if(!MX.Rough) return; roughExtras(); if(!$("roughSeg")) return;
  var cur=cfg.rough==="off"?"off":"on";
  annSeg("roughSeg","data-rg",[["on","On"],["off","Off"]],cur,function(x){ cfg.rough=x; if(G&&G.o) G.o.rough=x; save(); drawRough(); });
  $("roughNote").textContent=cur==="on"?"Riders get rough with each other, and the officials rule on it. The game makes it all up from what happens in the race.":"A clean race: no rough riding on purpose, no gestures, no fights.";
}
function drawRp(){
  rpExtras(); var box=$("rpSeg"); if(!box) return;
  var cur=rpSet();
  annSeg("rpSeg","data-rp",[["off","Off"],["some","Sometimes"],["often","Often"]],cur,function(x){ lsSet(RPK,x); rpApply(); drawRp(); });
  $("rpNote").textContent={off:"No replays. The race stays live.",some:"Now and then a big moment (a crash up front, a pass for the lead, the finish) is shown again in slow motion while the race clock runs on.",often:"More replays, big jumps too, at most one every 30 seconds of race."}[cur]+(race3D()||want3D()?"":" (In the 3D view only.)");
  var b=$("rpBtn"); if(b) b.hidden=!(G&&!G.over&&race3D()&&ui.rc&&!ui.rc.over);
}
function seen3D(kind,ms){ return new Promise(function(res){ if(kind==="holeshot"&&v3wait.hsSeen){ res(); return; } var done=false, f=function(){ if(!done){ done=true; res(); } }; (v3wait[kind]=v3wait[kind]||[]).push(f); setTimeout(f,ms); }); }
/* the Menu's Graphics row: Auto (this device's own choice; FIRE TV on a TV) / Fire TV / Balanced / High / Ultra / Classic 2D, kept on this device */
function drawGfx(){
  var box=$("gfxSeg"); if(!box) return;
  var cur=gfx();
  keepFocus(box,"data-gx",function(){
    box.innerHTML=segHTML(GFX,cur,"data-gx");
    box.querySelectorAll("button").forEach(function(b){ b.addEventListener("click",function(){ setGfx(b.getAttribute("data-gx")); }); });
  });
  $("gfxNote").textContent=gfxNote(cur);
  drawRp();   /* brief 72 */
  drawRough();   /* number 10 */
}
function gfxNote(cur){
  var dev=onTV()?"TV":"device";
  if(cur==="2d") return "Classic 2D: the race on the flat track drawing. Pick a quality to watch it in 3D.";
  if(!webgl()) return "This "+dev+" has no WebGL2, so the race uses the classic 2D view.";
  if(cur==="auto"&&slowMarked()) return "The 3D race was too slow on this "+dev+", so Auto uses the classic 2D view. Pick a quality (or Auto again) to try 3D.";
  if(v3state==="failed") return "The 3D view could not start here, so the race uses the classic 2D view.";
  var q=null; try{ q=V3&&V3.quality?V3.quality():null; }catch(e){ q=null; }
  var lab=q?(q.label||(V3.qualityLabel&&q.tier?V3.qualityLabel(q.tier):"")):"", ch=cur==="auto"?(lab?"Auto: "+lab+" on this "+dev+".":"Auto: the quality is chosen for this "+dev+" when the race starts."):
    ({firetv:"Fire TV: the lightest 3D, made for TV sticks (30 frames a second).",balanced:"Balanced: real shadows and the glow of the lights, for most phones.",high:"High: the full look, for new phones and good laptops.",ultra:"Ultra: everything at the highest detail, for strong graphics cards."})[cur];
  return ch+" The resolution adapts by itself to keep the race smooth. The camera button over the race changes the camera.";
}
function setGfx(v){
  if(v!=="auto"&&v!=="2d"&&!/^(firetv|balanced|high|ultra)$/.test(v)) v="auto";
  lsSet(GFXK,v==="auto"?null:v); lsSet(SLOWK,null);
  if(v3state==="slow") v3state=V3&&!V3.lost?"on":"off";
  qualityAttr();
  if(v!=="2d"){
    if(v3state==="off") load3D();
    else if(V3&&V3.setQuality&&!V3.lost){ try{ V3.setQuality(v==="auto"?(tvLike()?"firetv":"auto"):v); }catch(e){} }
  }
  ui.trk3=null; mode3D(); drawGfx();
  if(ui.view==="race"&&ui.rc){ layoutArena(); trackRiders(); trackShow(); }
}
/* the track with a riding clock (null: reduced motion, no track, not on the race): its laps set the pace of the cards */
function timedT(){ var T=track(); return T&&ui.rc&&ui.view==="race"&&T.ready()>=0?T:null; }
/* the leader starts lap k: the lap counter, and the white flag as the last lap begins */
function leaderLap(k){
  var rc=ui.rc; if(!rc||!G) return;
  if(beatRace()){ beatLap(k); return; }   /* mxbeat: the white flag is the model's own board (lastlap) */
  var lp=Math.min(k,rc.o.len); if(lp>ui.lap||rc.over) ui.lap=lp;
  chips();
  if(!rc.over&&k===rc.o.len&&rc.o.len>1&&ui.white!==gk()+"|"+G.rkey){ ui.white=gk()+"|"+G.rkey; var T=track(); if(T) T.setFlag("white"); Sound.sfx("bell"); logLine("White flag: last lap!"); banner("White flag","Last lap · "+k+" of "+rc.o.len,dl(1100),"is-calm is-white",false,true); }
}
/* mxcrash (the CEO, 20:06): "wars will be in a tiny box window, no one will wanna see it. Put it in a corner." The track fills the arena;
   the card flip and the wars play in a small window in the bottom-right corner (#table.is-pip), a tap / OK makes it bigger (.is-big) and
   smaller again. The course keeps clear of the small window (track.js setHole). */
function pipBig(){ return $("table").classList.contains("is-big"); }
function pipSize(W,H){
  var rem=remPx(), tv=onTV(), land=!tv&&W>H*1.25;
  if(restable()){   /* mxfix1: over the 3D picture on a phone the open window is about a tenth of the picture (by area: 390 x 844 and the CEO's 360 px phone alike), never smaller than its cards need */
    var h3=clamp(Math.round(Math.sqrt(W*H*0.105/1.3)),Math.round(rem*5.6),Math.round(rem*7.4));
    return {w:clamp(Math.round(W*H*0.105/h3),Math.round(rem*7.4),Math.round(rem*11)),h:h3};
  }
  var w=tv?Math.round(rem*14):land?clamp(Math.round(W*0.3),Math.round(rem*8.5),Math.round(rem*12)):clamp(Math.round(W*0.4),Math.round(rem*9.5),Math.round(rem*13));
  var h=tv?Math.round(rem*8.4):Math.round(Math.max(rem*7.4,Math.min(w*0.78,H*0.36)));
  return {w:w,h:h};
}
/* mxfix1 (the CEO, 2026-10-19: "the card box is way too big and blocking the screen"): over the 3D picture on a phone the cards window RESTS as a slim chip
   (index.html .mx-table.is-rest) in line with the camera button, with the last lap's result; it opens to the small window for a lap's reveal (ui.pipUp,
   then rests a moment after the cards have turned) and for a war (until its winner is known), to the big one on a tap or OK, and rests again. It keeps
   off the person's rider (pipAvoid). The TV and the 2D track keep the window as it was. */
var pipT=0;
function restable(){ return !onTV()&&race3D(); }
function syncRest(){
  var tb=$("table"), on=restable()&&!pipBig()&&!ui.pipUp, was=tb.classList.contains("is-rest");
  if(!restable()) tb.classList.remove("is-left");
  if(on!==was){ morphTable(function(){ tb.classList.toggle("is-rest",on); if(on) drawChip(); }); pipAvoid(); }
  $("arena").style.setProperty("--tbl-w",!document.body.classList.contains("mx-3d")&&restable()&&!on&&!pipBig()&&!tb.classList.contains("is-left")?(tb.offsetWidth+Math.round(remPx()*1.25))+"px":"0px");
}
function pipReset(){ handResReset(); clearTimeout(pipT); pipT=0; ui.pipUp=false; var tb=$("table"); tb.classList.remove("is-one","is-left","is-war","is-shy"); $("topSlot").hidden=false; }   /* a new race: the window rests on the right */
function pipOpen(){ clearTimeout(pipT); pipT=0; if(ui.pipUp) return; ui.pipUp=true; syncRest(); }
function pipRestSoon(ms){ clearTimeout(pipT); var my=gen; pipT=setTimeout(function(){ pipT=0; if(my!==gen) return; ui.pipUp=false; syncRest(); },Math.max(0,ms)); }
/* a one-shot grow / shrink from the window's corner (transform only) around a change of its size */
function morphTable(fn){
  var tb=$("table"), r0=tb.getBoundingClientRect(); fn(); var r1=tb.getBoundingClientRect();
  if(r0.width!==r1.width||r0.height!==r1.height) morphRect(tb,r0,r1);
}
/* review fix: the grow / shrink itself. A scale per axis stretched the words and cards for 220 ms where the two shapes differ (the slim chip and the open
   window, the chip and the big window, a phone over the 3D race): there, one scale for both axes, from a little smaller or larger than the new size.
   Shapes alike, and the TV and the 2D track always: the scale per axis, as before */
function morphRect(tb,r0,r1){
  if(reduced()||!tb.animate||!r0.width||!r0.height||!r1.width||!r1.height) return;
  var sx=r0.width/r1.width, sy=r0.height/r1.height, k=sx/sy, from=!restable()||(k>.87&&k<1.15)?"scale("+sx.toFixed(3)+","+sy.toFixed(3)+")":"scale("+clamp(Math.sqrt(sx*sy),.86,1.08).toFixed(3)+")";
  try{ tb.animate([{transform:from},{transform:"none"}],{duration:sp(220),easing:"cubic-bezier(.2,.8,.3,1)"}); }catch(e){}
}
/* the chip's words: your card (or the leader's), the top card and whose; one card when they are the same rider's */
function shortOf(s){ var rc=ui.rc; if(!rc) return ""; var k=raceId(rc); if(ui.snK!==k){ ui.snK=k; ui.sn=shortNamesOf(rc); } return ui.sn[s]||""; }
function drawChip(){
  var el=$("tChip"), rc=ui.rc; if(!el||!rc||!G) return;
  if(bChipDraw(el)) return;   /* mxbeat: a beat race's chip (the person's battle every 10 s) */
  var h=focusHuman(), lc=ui.lastCards, left=h>=0?h:(ui.order.length?ui.order[0]:-1), w=ui.lastWin, html;
  function mini(id,cls){ return id!=null?'<span class="mx-tw__c'+(A.chipRed(id)?" is-red":"")+(cls?" "+cls:"")+'">'+A.chip(id)+"</span>":'<span class="mx-tw__c is-none"></span>'; }
  var ll=h>=0?(G.humans.length>1?"Card":"You"):"Leader";
  if(rc.phase==="gate"||(left<0||lc[left]==null)&&w==null) html='<span class="mx-tchip__l">Cards</span><span class="mx-tchip__n">turn every lap</span>';
  else if(w!=null&&w===left&&lc[w]!=null) html='<span class="mx-tchip__l">'+ll+'</span>'+mini(lc[w],"is-top")+'<span class="mx-tchip__w">Top card</span>';
  else html='<span class="mx-tchip__l">'+ll+'</span>'+mini(left>=0?lc[left]:null)+'<span class="mx-tchip__sep" aria-hidden="true"></span><span class="mx-tchip__l">Top</span>'+(w!=null&&lc[w]!=null?mini(lc[w],"is-top")+'<span class="mx-tchip__n">'+esc(shortOf(w))+"</span>":mini(null));
  el.innerHTML=html;
  var b=$("pipBtn"); if(b&&!pipBig()) b.setAttribute("aria-label","Cards: "+el.textContent.replace(/\s+/g," ").trim()+". Show the cards bigger");
}
/* the person's rider on the picture: a box round the rider and the bike from the view's projection of his hip and the camera's field of view (about 1 m to each
   side and above, 1.15 m below); null when he is out of the picture or the camera rides on him */
function riderBox(s){
  if(!V3||!V3.proj||s<0) return null; var p=null; try{ p=V3.proj(s); }catch(e){ p=null; } if(!p||!p.in||p.d<3) return null;
  var cv=$("v3").querySelector("canvas")||$("v3"), r=cv.getBoundingClientRect(); if(!r.width||!r.height) return null;   /* (the picture itself: the projection maps to the canvas, which can lag its box by a resize) */
  var fov=50; try{ var ci=V3.camInfo?V3.camInfo():null; if(ci&&ci.fov>0) fov=ci.fov; }catch(e){}
  var m=r.height/(2*p.d*Math.tan(fov*Math.PI/360)), x=r.left+(p.x+1)/2*r.width, y=r.top+(1-p.y)/2*r.height;
  return {l:x-m,r:x+m,t:y-m,b:y+m*1.15};
}
/* the window keeps off the person's rider: when his box is under it, it takes the other top corner (under the camera button); when both corners are on him (a
   close shot), it fades out of his way until he is clear. Checked 8 times a second, and at once when the window changes size (a reveal opens it), against the
   window's place as laid out (where a grow / shrink is going, not its animated frame), with a small margin round the rider so it moves before he gets there */
var avoidT=0, avoidIn=false;
function pipAvoid(){
  var tb=$("table"); if(avoidIn) return; if(!restable()||pipBig()||document.hidden){ tb.classList.remove("is-shy"); return; }
  var box=riderBox(focusHuman()), op=tb.offsetParent; if(!box||!op){ tb.classList.remove("is-shy"); return; }
  var pr=op.getBoundingClientRect(), W=tb.offsetWidth, H=tb.offsetHeight, x0=pr.left+op.clientLeft+tb.offsetLeft, y0=pr.top+op.clientTop+tb.offsetTop;
  var left=tb.classList.contains("is-left"), rem=remPx(), r=$("v3").getBoundingClientRect(), mg=rem*.75;
  function hit(a){ return Math.min(box.r+mg,a.r)-Math.max(box.l-mg,a.l)>0&&Math.min(box.b+mg,a.b)-Math.max(box.t-mg,a.t)>0; }
  var here={l:x0,r:x0+W,t:y0,b:y0+H}, ox=left?r.right-rem*.5-W:r.left+rem*.5, oy=left?r.top+rem*.5:r.top+rem*3.65, there={l:ox,r:ox+W,t:oy,b:oy+H};
  if(!hit(here)){ tb.classList.remove("is-shy"); return; }
  if(!hit(there)&&Date.now()-avoidT>1200){ avoidT=Date.now(); tb.classList.remove("is-shy"); morphTable(function(){ tb.classList.toggle("is-left",!left); }); avoidIn=true; try{ syncRest(); }finally{ avoidIn=false; } return; }
  tb.classList.add("is-shy");
}
function capBandH(){ var el=$("capBand"); return el&&document.documentElement.hasAttribute("data-ann")?el.offsetHeight:0; }
function layoutArena(){
  var ar=$("arena"), capH=capBandH(), W=ar.clientWidth, H=ar.clientHeight-capH; if(!W||H<=0) return false;   /* the announcers' caption band is under the lane (the lane and the cards window sit above it) */
  var rem=remPx(), tv=onTV(), big=pipBig(), tb=$("table");
  ar.style.setProperty("--lane-h",H+"px");
  var small=pipSize(W,H), edge=Math.round(rem*(tv?1:.75));
  var bw=big?Math.round(Math.min(W-edge*2,tv?rem*44:W)):small.w, bh=big?Math.round(Math.min(H-edge*2-rem*(tv?3.2:2.6),Math.max(H*0.62,rem*13))):small.h;
  if(big&&restable()) bh=Math.min(bh,Math.round(H-rem*3.65-edge));   /* mxfix1: on a phone over the 3D race the big window sits under the camera button's row (index.html) */
  tb.style.setProperty("--pip-w",bw+"px"); tb.style.setProperty("--pip-h",bh+"px"); tb.style.setProperty("--pip-e",edge+"px");
  var ww=!big&&restable()?Math.round(clamp(W*H*0.13/small.h,small.w,rem*13.5)):bw; tb.style.setProperty("--pip-ww",ww+"px");   /* mxfix1: a war's window on a phone over the 3D race: wider (three fighters' plates), about an eighth of the picture */
  var lab=big?rem*(tv?1.05:1):rem*(tv?0.95:0.85), who=big?rem*(tv?1.3:1.35):rem*(tv?1.15:1.1);
  var cw=Math.round(Math.min((bh-lab-who-rem*.8)/1.4,bw*(big?0.2:0.27),rem*(tv?7.5:7)));
  cw=Math.max(cw,tv?Math.round(2.6*rem):big?34:26);
  tb.style.setProperty("--cw",cw+"px");
  var you=$("youSlot"), top=$("topSlot"), mid=$("midNote");
  you.style.top=top.style.top=Math.round(rem*(big?.35:.25))+"px";
  if(big){ you.style.left=tb.classList.contains("is-one")?"50%":"24%"; top.style.left="76%"; you.style.width=top.style.width=Math.round(bw*.4)+"px"; }
  GEO={W:W,H:H,laneH:H,cw:cw,tw:bw,th:bh,ww:ww,midY:Math.round(rem*(big?.35:.25)+lab+rem*.3+cw*.7)};
  placeMid();
  relabel();
  var T=track(); if(T){ T.setHole(null);   /* fix19: no cards window, so the 2D course keeps the whole lane */ T.resize(); placeGate(); }
  if(race3D()){ try{ V3.resize(); }catch(e){} }   /* the 3D picture fills the lane's place (#v3, index.html); its cameras frame the race themselves */
  syncRest();
  return true;
}
/* the big window's lap note ("Lap 3 of 9"): on a phone at the cards' height between the two cards, clear of the names under them (it sat on them);
   with one card (mxfix1: the person's card is the top card) beside it, never on it. The TV keeps its place between the two slots. */
function placeMid(){
  var mid=$("midNote"), big=pipBig(), one=$("table").classList.contains("is-one"); mid.hidden=!big||$("youSlot").hidden; if(!GEO||mid.hidden) return;   /* (a war shows its columns: no note) */
  mid.style.left=big&&one?"76%":"";
  mid.style.top=Math.round(onTV()&&!one?GEO.th*.48:GEO.midY)+"px";
  if(big&&!one&&!onTV()){   /* centred in the gap between the two cards (at 360 px it touched the left one); where the gap is too narrow for it, left out: the race's lap chip says the same */
    var ys=$("youSlot"), ts=$("topSlot"), yc=$("youCard"), tc=$("topCard");   /* layout values (a slot is centred on its left by translateX(-50%); a flip's transform does not count) */
    var l=ys.offsetLeft-ys.offsetWidth/2+yc.offsetLeft+yc.offsetWidth, r=ts.offsetLeft-ts.offsetWidth/2+tc.offsetLeft;
    mid.style.left=Math.round((l+r)/2)+"px"; if(r-l<mid.offsetWidth+12) mid.hidden=true;
  }
  else if(big&&one&&!onTV()){   /* review fix: one card: the note in the room LEFT of the card (at 76% "Lap 4" sat on the card's edge at 360 px, and the right is the shrink button's), left out where it is too narrow */
    var ys1=$("youSlot"), yc1=$("youCard"), l1=remPx()*.5, r1=ys1.offsetLeft-ys1.offsetWidth/2+yc1.offsetLeft;
    mid.style.left=Math.round((l1+r1)/2)+"px"; if(r1-l1<mid.offsetWidth+12) mid.hidden=true;
  }
}
/* the slot labels: full words in the big window, short ones in the small corner window */
function lab(el,long,short){ el.setAttribute("data-l",long); el.setAttribute("data-s",short||long); el.textContent=pipBig()?long:(short||long); placeSlots(); if(pipBig()) placeMid(); }
function relabel(){ ["youLab","topLab"].forEach(function(id){ var el=$(id); if(el.hasAttribute("data-l")) el.textContent=pipBig()?el.getAttribute("data-l"):el.getAttribute("data-s"); }); placeSlots(); placeMid(); }
/* review fix (task2): in the small window the two slots sit from their labels' real widths: the top slot's label and card stay left of the
   expand icon in the top-right corner (.mx-pipbtn__ic: phone right .25rem + 1.3rem, TV .4rem + 2.4rem; "TOP" ran under it and read "TO"),
   the left slot as far right as 26% but never into the top slot ("LEADER" next to "TOP"); the cards keep their size */
function placeSlots(){
  if(!GEO||pipBig()) return;
  var rem=remPx(), tv=onTV(), bw=GEO.tw, cw=GEO.cw, you=$("youSlot"), top=$("topSlot");
  var wl=Math.max(cw,$("youLab").offsetWidth||0), wr=Math.max(cw,$("topLab").offsetWidth||0), iz=rem*(tv?2.9:1.65), pad=rem*.35, gap=rem*.3;
  if(top.hidden&&$("table").classList.contains("is-one")){ you.style.left=Math.round(Math.max(pad+wl/2,(bw-iz)/2+rem*.15))+"px"; you.style.width=Math.round(Math.max(wl,rem*3.2))+"px"; return; }   /* mxfix1: one card in the middle */
  var tx=Math.round(Math.min(bw*.74,bw-iz-wr/2-rem*.1)), yx=Math.round(Math.max(pad+wl/2,Math.min(bw*.26,tx-wr/2-gap-wl/2)));
  you.style.left=yx+"px"; top.style.left=tx+"px";
  you.style.width=Math.round(Math.max(wl,rem*3.2))+"px"; top.style.width=Math.round(Math.max(wr,rem*3.2))+"px";
}
function setPip(big,focus){
  var tb=$("table"), was=pipBig(); if(!!big===was) return;
  var r0=tb.getBoundingClientRect();
  tb.classList.toggle("is-big",!!big); tb.classList.toggle("is-pip",!big);
  tb.classList.toggle("is-rest",!big&&restable()&&!ui.pipUp);   /* mxfix1: a tap on the resting chip opens the big window; closing it rests it again (unless a reveal or a war is on) */
  var b=$("pipBtn"); b.setAttribute("aria-expanded",String(!!big)); b.setAttribute("aria-label",big?"Make the cards small again":"Show the cards bigger");
  $("pipIc").innerHTML=big?A.pipIcon(false):A.pipIcon(true);
  if(tb.classList.contains("is-rest")) drawChip();
  layoutArena();
  var row=$("warRow"); if(row.firstChild) row.style.setProperty("--cw",warCw(row.querySelectorAll(".mx-fight").length,moreW(row))+"px");
  /* a one-shot grow / shrink from the corner (transform only; review fix: one scale for both axes where the shapes differ, morphRect) */
  morphRect(tb,r0,tb.getBoundingClientRect());
  if(focus&&onTV()) focusTV(b);
}
/* the steel gate (#gate, its drop animation and the dust) stands across the track's start straight */
function placeGate(){
  var T=track(), gt=$("gate"), du=$("dust"); if(!gt.firstChild) gt.innerHTML=A.gate();
  var r=T&&T.gateRect(); if(!r) return;
  gt.style.left=Math.round(r.x-r.w/2)+"px"; gt.style.top=Math.round(r.y)+"px"; gt.style.height=Math.round(r.h)+"px"; gt.style.width=Math.round(r.w)+"px";
  du.style.left=Math.round(r.x-r.h*0.2)+"px"; du.style.top=Math.round(r.y-r.h*0.2)+"px"; du.style.height=Math.round(r.h*1.4)+"px"; du.style.width=Math.round(r.h*3)+"px";
}
function redId(){ if(!G) return null; var k=gk()+"|"+G.results.length+"|"+G.ri; if(ui.redK!==k){ ui.redK=k; ui.red=S.redPlate(G); } return ui.red; }
/* the night's wear for the 3D race (race3d.js V.setRace night, mxvis-scale 2026-10-19, the CEO: "for the heat races ... the track should be perfect, but the ruts get
   deeper and deeper as the night goes on"): this race's place in the round's program and every race's laps, from the round (the same on every screen: Party Mode's
   TV passes the same, firestick/games/mxwar.js). The view digs the ruts from it: the first heat on a groomed track, the Main the deepest, lap by lap inside a race */
function night3D(){ var RG=G&&G.round; if(!RG||!RG.races||!RG.races.length) return null; var key=G.rkey||(G.last&&G.last.ri===G.ri?G.last.key:null), k=-1;   /* (G.rkey; a 3D view that loads in a race's last lap, after season.js endRace cleared it: that race, G.last) */
  RG.races.forEach(function(r,i){ if(r.key===key) k=i; }); if(k<0) k=Math.min(RG.cur||0,RG.races.length-1); return {k:k,lens:RG.races.map(function(r){ return r.len||0; })}; }
/* which race is on show: an id per race OBJECT (ui.rc), so a race is set up once on the track and the 3D view however often trackRiders runs. Not G.rkey:
   season.js endRace clears it while the last lap still plays, and a second setup then (a late 3D load, a fallback to 2D) put the race clock straight
   on the checkered flag (resumeClock) */
var raceIds=typeof WeakMap==="function"?new WeakMap():null, raceSeq=0;
function raceId(rc){ if(!rc) return 0; if(!raceIds){ if(!rc.__mxid) try{ Object.defineProperty(rc,"__mxid",{value:++raceSeq,enumerable:false}); }catch(e){ return G.ri+"|"+G.rkey; } return rc.__mxid; } var id=raceIds.get(rc); if(!id){ id=++raceSeq; raceIds.set(rc,id); } return id; }
/* the track's riders for this race (team colours, plates, the red plate, the people) */
function trackRiders(){
  var T=track(), rc=ui.rc; if(!T||!rc) return;
  var key=gk()+"|"+raceId(rc); if(ui.trkKey===key){ riders3D(); return; }   /* (the 3D race may come later than the 2D track: the view loaded, the Menu's Graphics) */
  ui.trkKey=key;
  var c=G.cal[Math.min(G.ri,G.cal.length-1)], red=redId();
  T.setLayout(G.series==="mx"?"outdoor":"stadium",(c.venue||"")+"|"+(c.city||"")+"|"+G.year);
  annTrack(T.layout&&T.layout.features?T.layout:null,typeof T.sectionAt==="function"?T.sectionAt:null);   /* the round's sections for "crash in the whoops": the 2D track has none, the 3D track hands its layout over here */
  T.setRiders(rc.r.map(function(p,s){ var R=G.riders[seatId(s)], m=A.mk(R.bike); return {s:s,color:m[0],accent:m[0]==="#f2f4f8"?"#183a8c":"#f2f2f6",plate:R.plate,red:R.id===red,me:R.kind==="human"}; }));
  T.setPace(lapGuess()); if(T.setFirst) T.setFirst(firstMs());
  var mm=!!(rc.tm&&T.setModel);   /* mxtime: the clock of the time model rides the field; a race without a model rides as before */
  if(rc.phase==="gate"){ T.gate(true); if(mm) T.setModel(rc); }
  else if(mm){ T.gate(false); T.setModel(rc); }
  else { T.gate(false); trackSync(false); T.setLaps(rc.battle,rc.o.len);
    /* crashes (CRASH-CONTRACT.md) picked up again: a rider out by a crash stays off the track where it happened; the yellow flies on */
    rc.r.forEach(function(p,s){ if(p.dnf&&p.dnf.why==="crash") T.park(s,p.dnf.sector); });
    if(rc.yellow&&rc.yellow.lap>=rc.battle+1){ T.setYellow(rc.yellow.lap,rc.yellow.s&&rc.yellow.s.length?rc.yellow.s[0]:null,rc.yellow.sector); } }
  if(mm) T.setRate(modelRate(rc));
  ui.white=rc.phase!=="gate"&&rc.battle+1>=rc.o.len?gk()+"|"+G.rkey:null;
  T.setFlag(rc.over?"checkered":(beatRace()?bFlagNow(rc):rc.phase!=="gate"&&rc.battle+1===rc.o.len?"white":null));
  riders3D();
}
/* the 3D race for this race: the round's course (layouts.js) at the model's typical lap, the riders in team colours with their plates and names, the red
   plate, the people, placed on THE race clock (the 2D track's, model mode: V3.setModel); a race picked up again mid-way is placed where its clock is */
function riders3D(){
  var rc=ui.rc; if(!rc||!G||!race3D()) return;
  var key=gk()+"|"+raceId(rc)+"|"+rc.o.len; if(ui.trk3===key) return;
  ui.trk3=key;
  var c=G.cal[Math.min(G.ri,G.cal.length-1)], red=redId();
  try{ if(MX.GateHold&&MX.GateHold.warm) MX.GateHold.warm(c,{series:G.series,year:G.year,round:c.n||(G.ri+1)}); }catch(e){}   /* (the loading picture of this round, chosen and fetched before the 3D build keeps the thread busy: gatehold.js) */
  var o={series:G.series,year:G.year,round:c.n||(G.ri+1),cal:c,len:rc.o.len,lapT:rc.tm.p||realLap(),rl:rc.tm.rl?1:0,night:night3D(),ruts:G.o&&G.o.ruts==='on'?undefined:'off',season:function(){ return G; },
    riders:rc.r.map(function(p,s){ var R=G.riders[seatId(s)], m=A.mk(R.bike); return {s:s,color:m[0],accent:m[0]==="#f2f4f8"?"#183a8c":(m[1]==="#0b0a12"?"#16161c":"#f2f2f6"),num:R.plate,name:R.name,dev:MX.Season.styDev(G,R.name),red:R.id===red,me:R.kind==="human"}; })};
  if(TRK&&!(beatRace()&&rc.phase!=="gate"&&ui.bRan===rc)) TRK.setLive(false);   /* (mxbeat: once its clock has run on screen after the drop a beat race never waits) the view's build takes a few tasks and its warm a few seconds: the race clock waits (trackShow starts it again once the picture is ready) */
  /* the world first, over several short tasks (V3.prepareWorld: the course, the stadium, the track; nothing when this layout is built already), then the riders in one task */
  var my=gen, tok=v3prep={k:key};
  loadTracks(G.sid).then(function(){ if(v3prep!==tok) return null; try{ return V3.prepareWorld?V3.prepareWorld(o):null; }catch(e){ return null; } }).then(null,function(){}).then(function(){ return new Promise(function(r){ setTimeout(r,0); }); }).then(function(){   /* (the riders in a task of their own: not inside the tap that entered the race) */
    if(v3prep!==tok) return; v3prep=null;
    if(my!==gen||ui.rc!==rc||ui.trk3!==key||!race3D()){ released3D(); return; }
    try{ V3.setRace(o); V3.setModel(rc,{clock:clock3D}); V3.injOf=function(k){ var I=MX.Injury; return I&&G&&ui.rc?I.seat(G,ui.rc,k):null; }; }catch(e){ fail3D(e); return; }   /* number 9: who of this race is hurt in his fall (the picture shows it) */
    /* every shader of the new race compiled now, in parallel, IN THIS TASK (the view's warm hold needs the call right after setRace): the picture, the gate and the clock wait for it (hold3D) */
    var done=false, fin=function(){ if(done) return; done=true; if(my!==gen||ui.rc!==rc) return; released3D(); };
    if(V3.warm){ try{ var w=V3.warm(); if(w&&w.then) w.then(fin,fin); else setTimeout(fin,0); }catch(e){ setTimeout(fin,0); } } else setTimeout(fin,0);
    setTimeout(function chk(){ if(done) return; if(my===gen&&ui.rc===rc&&V3&&V3.warming&&V3.warming()){ setTimeout(chk,1000); return; } fin(); },32000);   /* (a safety: the view ends its hold after 30 s, later only while its shaders still compile: race3d.js [hook:live] V.warm) */
    V3.setFlag(rc.over?"checkered":(beatRace()?bFlagNow(rc):rc.phase!=="gate"&&rc.battle+1===rc.o.len?"white":null));
    camLabel(); syncControls();
  });
  syncControls();
}
var v3prep=null;   /* the 3D race being built (its world over several tasks, then its riders): the race holds (hold3D) */
/* the next race's world (the course, the stadium, the track: the biggest part of a 3D race) is built while the season screen shows, over short tasks, so
   "To the gate" only adds the riders; nothing happens when that world is built already (the same layout and lap) */
var v3nextT=0;
function prepareNext3D(ms){
  clearTimeout(v3nextT);
  v3nextT=setTimeout(function(){
    if(!use3D()||!V3.prepareWorld||!G||G.over||ui.view!=="season"||setupShown()||sheetUp()) return;
    var nx=null; try{ nx=S.next(G); }catch(e){ nx=null; } if(!nx||nx.t!=="race") return;
    var c=G.cal[Math.min(G.ri,G.cal.length-1)], o={series:G.series,year:G.year,round:c.n||(G.ri+1),cal:c,lapT:nx.lapS||realLap(),rl:S.rlOf(G)};
    loadTracks(G.sid).then(function(){ realTags(); if(!use3D()||ui.view!=="season") return; try{ if(V3.worldReady&&V3.worldReady(o)) return; V3.prepareWorld(o); }catch(e){} });
  },ms==null?1200:ms);
}
function fail3D(e){ try{ console.warn("mxwar: 3D race",e); }catch(x){} v3state="failed"; ui.trk3=null; to2D(); }
/* the race clock for the 3D view: the 2D track's model clock brought up to now (it runs while the race is on screen; the Menu pauses it) */
function clock3D(){ var T=TRK; return T&&T.tick?T.tick():0; }
/* the race's real lap (season.js: the night's researched lap, the era's, or the track's estimate) */
function realLap(){ if(G){ try{ return S.lapOf(G); }catch(e){} } return 0; }
/* the race clock runs at real speed (1); a test that shortens the lap (Season.lapOf) runs it faster by the same factor */
function modelRate(rc){ return Math.max(0.05,(rc.tm.p0||rc.tm.p||55)/Math.max(0.5,lapSec())); }   /* (p0: the researched lap, before the race's pace: the race clock runs at one second a second) */
function modelOn(){ var T=TRK; return !!(T&&T.model&&T.model()&&ui.rc&&ui.rc.tm&&MX.Time); }
/* a first guess at a lap's length on screen (the track learns the real one from the laps it sees) */
/* review fix: the first guess is the MEASURED lap time at this Game speed (LAP_S, the setup's estimate; a race without you is watched
   about 1.5 times slower), so the field doesn't reach the line early and wait there on the first laps */
function lapGuess(){ return lapMs(); }
/* reduced motion / no track: ms until the next lap's cards (the last lap's cards turned at ui.lapAt) */
function clockWait(){ var rc=ui.rc; if(!rc||rc.phase!=="flip"||!ui.lapAt||timedT()) return 0; var f=rc.battle<=1?firstMs():0; return Math.max(0,Math.round(ui.lapAt+(f>0?f:lapMs())-Date.now())); }
function lapWait(T){ return T?T.ready():clockWait(); }
/* the standings on the track: every rider at their gap behind the leader (the cards on show while a battle plays) */
function trackSync(atGate){
  var T=track(), rc=ui.rc; if(!T||!rc) return;
  if(atGate){ T.gate(true); return; }
  if(T.model&&T.model()) return;   /* the clock places the riders */
  var counts=disp?disp.cnt:rc.r.map(function(p){ return p.pk.length; }), outs={};
  rc.r.forEach(function(p,s){ if(p.out&&(!disp||disp.cnt[s]===0)) outs[s]=1; });   /* parked once the show has reached their last card */
  var order=ui.order.length?ui.order:rc.r.map(function(p,s){ return s; });
  T.update(order,counts,outs);
}
function trackShow(){
  var T=track(), on=!!(G&&ui.rc&&ui.view==="race"&&!setupShown());
  holdUI();
  /* 3D: the 2D track keeps the clock running (live) without drawing; the 3D view draws while the race is on screen or only covered by the battle board, and
     rests under the results; while the view is still loading (the first race of a visit) the flat track is not shown, so it does not flash before the 3D race */
  if(race3D()||v3state==="loading"&&want3D()&&(hold3D()||!ui.rc)){ if(T){ T.setLive(on&&bLive()); T.show(false); bRanNow(T); } if(V3&&race3D()&&!(on&&resultsOpen()&&V3.rolling&&V3.rolling())) V3.show(on&&!resultsOpen()); return; }   /* (hold3D: the clock waits for the picture: the view loading or warming) */
  if(V3) V3.show(false);
  if(!T) return; T.setLive(on&&(!beatRace()||!document.hidden)); T.show(on&&!boardOpen()); bRanNow(T);
}
function resultsOpen(){ var el=$("resBox"), B=BG(); return !!el&&(el.classList.contains("show")||!!(B&&B.sheet&&B.sheet.isOpen&&B.sheet.isOpen(el))); }
function setCard(el,id,up){
  var top=el.classList.contains("is-top");
  el.className="mx-card"+(up&&id!=null?" is-up":"")+(id==null&&!up?" is-empty":"")+(top?" is-top":"");
  el.innerHTML=A.cardInner(id);
  if(up&&id!=null&&ui.rc&&RC.isWild(ui.rc,id)) el.classList.add("is-wild");
}
function flipCard(el,id,ms,zoom){
  setCard(el,id,true);
  if(reduced()||!el.animate) return Promise.resolve();
  var inn=el.firstElementChild, ps=[];
  try{ ps.push(inn.animate([{transform:"rotateY(180deg)"},{transform:"rotateY(0deg)"}],{duration:ms,easing:"cubic-bezier(.3,.6,.25,1)"}).finished); }catch(e){}
  if(zoom){ try{ ps.push(el.animate([{transform:"scale(1)"},{transform:"scale(1.18)",offset:.5},{transform:"scale(1)"}],{duration:Math.round(ms*1.4),easing:"ease-in-out"}).finished); }catch(e){} }
  return Promise.all(ps).then(function(){},function(){});
}
function whoHTML(s){ var id=seatId(s), R=G.riders[id]; return plateHTML(R)+'<span class="mx-sn">'+esc(R.name)+"</span>"+(R.kind==="human"&&G.humans.length===1&&!/^you$/i.test(R.name)?' <span class="mx-you">You</span>':""); }
function focusHuman(){ var hs=raceHumans(); if(!hs.length) return -1; var rc=ui.rc, need=RC.need(rc); if(need.length) return need[0]; var al=hs.filter(function(s){ return !rc.r[s].out; }); return al.length?al[0]:hs[0]; }
function rcCal(){ var ri=ui.rc&&ui.rc.over&&G.last&&G.last.ri!=null?G.last.ri:Math.min(G.ri,G.cal.length-1); return G.cal[ri]||G.cal[G.cal.length-1]; }   /* (a season is already at its next round when the last race of a round is over: the city of the race on the screen, both classes; "SEATTLE" stood over Glendale's podium) */
function renderRace(){
  var rc=ui.rc; if(!rc||!G) return;
  var c=rcCal(), series=G.series;
  if(!$("trackArt").firstChild||$("trackArt").getAttribute("data-k")!==series){ $("trackArt").innerHTML=A.track(series==="mx"?"outdoor":"stadium","r"); $("trackArt").setAttribute("data-k",series); }
  $("raceTitle").textContent=(c.city||c.venue)+" · "+dayCls()+ui.label;
  if(!disp) disp={cnt:rc.r.map(function(p){ return p.pk.length; })};
  ui.order=RC.standings(rc).map(function(r){ return r.s; });
  if(!ui.lap) ui.lap=rc.battle+1;
  chips();
  var gate=rc.phase==="gate";
  if(v3state==="off"&&want3D()) load3D();   /* the 3D race (the first race of a visit loads it, if the season screen did not) */
  mode3D();
  var gt=$("gate"); if(gt.getAnimations) gt.getAnimations().forEach(function(a){ a.cancel(); }); gt.style.display=gate&&!race3D()?"":"none"; gt.style.transform="";
  layoutArena(); trackRiders(); trackSync(gate);
  /* the cards on the table now (a war in progress is drawn as a war, the window open; else the last battle) */
  if(rc.phase==="war"&&rc.part&&rc.part.length){ if(restable()) pipOpen(); drawWar(rc.part,rc.tb,false); }   /* (review fix: open first, so the war's "+n more" is measured laid out) */
  else if(!bRedraw()){ $("warRow").innerHTML=""; pipNote(null); drawDuel(); }   /* (mxbeat: a beat race draws its last beat) */
  renderTower(null);
  syncControls();
  barTitle();
}
function leftLab(h){ if(h>=0) lab($("youLab"),G.humans.length>1?"Card of":"Your card",G.humans.length>1?"Card":"You"); else lab($("youLab"),"Race leader","Leader"); }
/* mxfix1: the left slot's rider (the person, or the race leader when nobody of this device rides) holds the top card: ONE card, marked as the top card,
   never the same card twice (the CEO's podium screenshot showed A♥ 68 beside A♥ 68) */
function warWin(on){ var tb=$("table"); if(on===tb.classList.contains("is-war")) return; morphTable(function(){ tb.classList.toggle("is-war",!!on); }); pipAvoid(); }   /* mxfix1: the war's wider window (phone, 3D; CSS), off again with the next lap's cards */
function setOne(on){ var tb=$("table"); tb.classList.toggle("is-one",!!on); $("topSlot").hidden=!!on; if(pipBig()) $("youSlot").style.left=on?"50%":"24%"; else placeSlots(); placeMid(); }
function oneCard(h){
  setOne(true); $("youCard").classList.add("is-win");
  if(h>=0) lab($("youLab"),G.humans.length>1?"Top card":"Top card: yours",G.humans.length>1?"Top":"You · top"); else lab($("youLab"),"Leader: top card","Leader · top");
}
function drawDuel(winS){
  $("youSlot").hidden=false; $("topSlot").hidden=false; $("midNote").hidden=false; warWin(false);
  var rc=ui.rc, h=focusHuman(), lc=ui.lastCards;
  var left=h>=0?h:(ui.order.length?ui.order[0]:0);
  leftLab(h);
  var lcId=lc[left]; setCard($("youCard"),lcId!=null?lcId:null,lcId!=null);
  $("youWho").innerHTML=whoHTML(left);
  var w=winS!=null?winS:ui.lastWin;
  if(w!=null&&w===left&&lc[w]!=null){ oneCard(h); setCard($("topCard"),lc[w],true); }
  else if(w!=null&&lc[w]!=null){ setOne(false); setCard($("topCard"),lc[w],true); $("topWho").innerHTML=whoHTML(w); lab($("topLab"),"Top card","Top"); $("topCard").classList.add("is-win"); }
  else { setOne(false); setCard($("topCard"),null,false); $("topWho").innerHTML=""; lab($("topLab"),"Top card","Top"); }
  var rcp=rc.phase==="gate";
  $("midBig").textContent=rcp?"Gate":rc.over?"Flag":"Lap "+Math.min(ui.lap,rc.o.len);
  $("midSmall").textContent=rcp?"30 seconds":rc.over?"":"of "+rc.o.len;
  drawChip();
}
function chips(){
  var rc=ui.rc; if(!rc) return;
  if(beatChips()) return;   /* mxbeat: the race clock head */
  var lp=Math.min(ui.lap,rc.o.len), last=rc.phase!=="gate"&&!rc.over&&lp===rc.o.len&&rc.o.len>1;
  $("lapChip").innerHTML=rc.phase==="gate"?"On the gate":rc.over?A.flag()+"Checkered flag":(last?A.wflag():"")+"Lap "+lp+" of "+rc.o.len+(last?" · last lap":"");
  $("lapChip").classList.toggle("is-white",last);
  $("hsChip").innerHTML=ui.hs!=null?"Holeshot: "+esc(G.riders[seatId(ui.hs)].name):"";
  var T=track(), yon=!rc.over&&rc.phase!=="gate"&&(T&&T.live&&T.ready()>=0?T.yellowOn():!!rc.yellow);   /* review fix: never on the gate (a stale chip from a race skipped under a yellow) */
  $("yelChip").innerHTML=yon?A.yflag()+"Yellow flag":""; $("yelChip").classList.toggle("is-yellow",!!yon);
  $("fieldChip").textContent=fieldWords();
}
function fieldWords(){
  var rc=ui.rc; if(!rc||!G.round) return rc?plural(rc.n,"rider"):"";
  var RG=G.round, r=RG.races.filter(function(x){ return x.key===G.rkey; })[0]||RD.current(RG), st=r&&r.st>=0?RG.st[r.st]:null, t=rc.n+" riders";
  if(st){ if(st.toMain) t+=" · top "+st.toMain+" to the "+(RG.F.finals.kind==="moto"?"motos":RG.F.finals.label); else if(st.toNext&&st.toNext!=="rest") t+=" · top "+st.toNext+" move on"; }
  else if(r&&r.st<0){ var tb=RG.F.table||[]; t+=" · points to the top "+tb.filter(function(x){ return x>0; }).length; }
  return t;
}
/* mxtime: the TIMING TOWER. Every rider of the gate, in the order of the race clock (the view's walker: where each one is NOW), with the gap in seconds to the
   leader ("+3.412", "+1 Lap", "DNF", "DOWN" while he lies at his crash site), the last lap, and the card he turned this lap. 40 riders show at once: two columns on the
   TV and, on a phone, a compact row (place, plate, short name, gap). The rows are made once per race and patched four times a second; the order is the DOM order. */
var TW={key:"",els:{},ord:"",cells:{},t:0};
function nameOfSeat(s){ var R=G&&G.riders[seatId(s)]; return R?"#"+R.plate+" "+R.name:"#"+(s+1); }
function liveRows(){
  var rc=ui.rc, T=track(); if(!rc||!rc.tm||!MX.Time||!T||!T.model||!T.model()||!T.rows) return null;
  return T.rows();
}
/* mxfix1: the short names of this race's riders, one rule everywhere (art.js shortNames: the surname, "Katin Jr.", "J. Evans" / "T. Evans" when two share it) */
function shortNamesOf(rc){ var a=[], s; for(s=0;s<rc.n;s++) a.push(String(G.riders[seatId(s)].name||"")); return A.shortNames?A.shortNames(a):a.map(function(x){ return x.split(" ").pop(); }); }
function twBuild(rc){
  var html=[], s, sn=shortNamesOf(rc);
  for(s=0;s<rc.n;s++){ var R=G.riders[seatId(s)], me=R.kind==="human";
    html.push('<li data-s="'+s+'" class="'+(me?"is-me":"")+'"><span class="mx-tw__p"></span>'+plateHTML(R)+'<span class="mx-tw__n"><span class="mx-tw__f">'+esc(R.name)+'</span><span class="mx-tw__s">'+esc(sn[s])+'</span></span><span class="mx-tw__c"></span><span class="mx-tw__l"></span><span class="mx-tw__g"></span></li>'); }
  var tw=$("tower"); tw.innerHTML=html.join(""); TW.els={}; TW.cells={}; TW.ord="";
  [].forEach.call(tw.children,function(li){ TW.els[+li.getAttribute("data-s")]={li:li,p:li.querySelector(".mx-tw__p"),c:li.querySelector(".mx-tw__c"),l:li.querySelector(".mx-tw__l"),g:li.querySelector(".mx-tw__g")}; });
}
function renderTower(mark){
  if(mark) ui.twMark={win:mark.win,fight:mark.fight,until:Date.now()+1800};
  drawTower();
}
/* THE CUT LINE (brief-47 F1): where the race's advance line falls in the live order (season.js cuts(G): the stage's own toMain / toNext, never typed here): "Top 9 advance
   to the Main", a second line for a second path; the rows below it are outside; none in a Main / moto; none when the field is no bigger than the cut */
function cutNow(){
  if(!G||!ui.rc||!G.round||!S.cuts) return null;
  var k=gk()+"|"+G.ri+"|"+G.round.cur+"|"+G.results.length+"|"+(ui.rc.n|0);
  if(ui.cutK!==k){ ui.cutK=k; try{ ui.cut=S.cuts(G); }catch(e){ ui.cut=null; } }
  return ui.cut;
}
function cutMap(){ var c=cutNow(), m={}; if(c&&c.lines) c.lines.forEach(function(l){ m[l.at]=l; }); return m; }
/* package 14: the small board of the 3D race on a TV shows the leader, the two in front of each person, the person, the one behind: the rest is the Standings button's */
function hudRows(rows,hud){
  var keep={}, i, hs=raceHumans(); if(hud){ keep[0]=1; rows.forEach(function(r,k){ if(hs.indexOf(r.s)>=0){ for(i=k-2;i<=k+1;i++) if(i>=0&&i<rows.length) keep[i]=1; } }); if(Object.keys(keep).length<2) for(i=1;i<5&&i<rows.length;i++) keep[i]=1; }   /* (nobody of the family in this race: the top five) */
  rows.forEach(function(r,k){ var e=TW.els[r.s]; if(e&&e.li) e.li.classList.toggle("is-sh",!!keep[k]); });
}
function hudHeadSet(head,yon){ ui.hudHead=head; var h=document.querySelector(".mx-tower__h"); if(h) h.classList.toggle("is-yel",!!yon); }
function drawTower(){
  var rc=ui.rc, tw=$("tower"); if(!rc||!tw||ui.view!=="race"||!G) return;
  if(tw.parentNode.style.visibility) tw.parentNode.style.visibility="";
  var rows=liveRows(); if(!rows){ legacyTower(ui.twMark); return; }
  var tv=onTV(), n=rows.length, key=gk()+"|"+G.rkey+"|"+n;
  if(TW.key!==key){ TW.key=key; twBuild(rc); }
  var hud=tv&&race3D()&&!ui.std;   /* the 3D race on a TV: a small panel at the picture's left edge (CSS shows the top 8 and you); the Standings button: every rider, two columns */
  var two=!hud&&(tv?n>20:n>24), compact=two&&!tv, cols=2;
  if(tv&&ui.std&&!hud){ two=n>10; cols=n>24?3:2; }   /* the big standings on the TV: two columns (three for a 40-rider moto), rows with room between them */
  tw.classList.toggle("is-two",two); tw.classList.toggle("is-compact",compact); tw.classList.toggle("is-hud",hud);
  if(two){ tw.style.setProperty("--tw-rows",String(Math.ceil(n/cols))); tw.style.setProperty("--tw-cols",String(cols)); } else { tw.style.removeProperty("--tw-rows"); tw.style.removeProperty("--tw-cols"); }
  $("race").style.setProperty("--tw-col",tv?(two?"42rem":"30rem"):"");
  tw.style.removeProperty("--tw-row"); tw.classList.toggle("is-tight",tv&&!hud&&!ui.std&&(two?Math.ceil(n/2):n)>15);   /* 16 or more rows in a column (a 20-rider heat, a 40-rider moto): shorter rows, so the tower and the YOU card at its foot fit one 1080p screen */
  var fitK=key+"|"+hud+"|"+two+"|"+compact+"|"+window.innerWidth+"|"+window.innerHeight; if(TW.fitK!==fitK){ TW.fitK=fitK; fitNames(tw,!compact&&!hud); }
  var mark=ui.twMark&&ui.twMark.until>Date.now()?ui.twMark:null, T=MX.Time, i, r, e, c, sig=[], pre=rc.phase==="gate"||rc.tm.k===0, cm=cutMap(), rvM=rivRace();
  for(i=0;i<n;i++) sig.push(rows[i].s);
  sig=sig.join(",");
  if(sig!==TW.ord){ TW.ord=sig; for(i=0;i<n;i++) tw.appendChild(TW.els[rows[i].s].li); }
  for(i=0;i<n;i++){
    r=rows[i]; e=TW.els[r.s]; c=T.towerCells(r); if(pre){ c.gap=""; c.short=""; c.last=""; }
    var gt=compact&&c.short!=null?c.short:c.gap;   /* mxfix1: the phone's two-column board writes its gaps short ("+2.09", "+1:10.3") */
    var card=ui.lastCards[r.s], chip=(card!=null&&c.tag!=="out"&&c.tag!=="pits")?A.chip(card):"", cls=(r.status==="down"?" is-down":"")+(c.tag==="out"||c.tag==="pits"?" is-out":"")+(c.tag==="fight"?" is-fight is-fighting":"")+(r.fl&&r.lastK===r.bestK?" is-fl":"")+(mark&&mark.win===r.s?" is-win":"")+(mark&&mark.fight&&mark.fight.indexOf(r.s)>=0?" is-fight":"")+(G.riders[seatId(r.s)].kind==="human"?" is-me":"")+(TW.short&&TW.short[r.s]?" is-short":"")+(rvM&&rvM.mark[r.s]?" is-rival":"");   /* (brief 95 B: a person's rival) */
    var cl=cm[i+1]; if(cl) cls+=" is-cut"+(cl.to==="next"?" is-cut2":"");   /* (the line falls under the row at the cut: the live order moves it with the riders) */
    var v=r.place+"|"+gt+"|"+c.last+"|"+cls+"|"+(card==null?"":card)+"|"+(r.fl&&r.lastK===r.bestK?1:0)+"|"+(cl?cl.text:""), old=TW.cells[r.s];
    if(old===v) continue;
    TW.cells[r.s]=v;
    e.p.textContent=r.place; e.g.textContent=gt; e.l.textContent=c.last; e.li.className=cls.trim(); if(cl) e.li.setAttribute("data-cut",cl.text); else e.li.removeAttribute("data-cut");
    e.c.innerHTML=chip; e.c.className="mx-tw__c"+(A.chipRed(card)?" is-red":"");
  }
  rivChip(rows,rvM);   /* brief 95 B: two rivals side by side */
  var fl=null; rows.forEach(function(x){ if(x.fl) fl=x; });
  $("towerSub").textContent=pre?n+" riders · on the gate":hud?(n>8?"top 8 of "+n+" · live gaps":n+" riders · live gaps"):n+" riders · live gaps"+(fl?" · fastest lap #"+G.riders[seatId(fl.s)].plate+" "+T.fmtLap(fl.best):"");
  var ct0=cutNow(), cr=$("cutRule"); if(cr){ var rt=ct0&&ct0.rule?ct0.rule:""; if(tv&&rt) rt=rt.split(" \u00b7 ")[0]; if(cr.textContent!==rt) cr.textContent=rt; cr.hidden=!rt; }   /* the advance rule in one line under the tower's head (none in a Main / moto) */
  drawYou(rows);
  beatTower(rows); beatYou(rows); youFinal(rows);
  { var th=$("towerHead"), tt=pre?"Gate picks":"Timing"; if(th&&th.textContent!==tt) th.textContent=tt; }   /* (on the gate the list is the gate picks, in the order they stand on the gate) */
  if(tv&&race3D()){ var tsE=$("towerSub"), tsT=(dayCls()?dayCls().trim()+" · ":"")+(hud&&!pre&&ui.hudHead?ui.hudHead:n+" riders"+(pre?" · "+lenWords():""));   /* (a race of the smaller class says its class over the timing: "125 West · Lap 3 of 8") */
    if(tsE.getAttribute("data-t")!==tsT){ tsE.textContent=tsT; var tsW=tsE.clientWidth; tsE.setAttribute("data-v",pre&&dayCls()&&tsW&&tsE.scrollWidth>tsW+1?dayCls().trim()+" · "+lenWords():tsT); if(tsW) tsE.setAttribute("data-t",tsT); }
    tsE.textContent=tsE.getAttribute("data-v"); }   /* (on the gate the race's length outranks the count: "125 · 40 riders · 15 min + 2 ..." was cut; measured only when the words change) */
  hudRows(rows,hud);   /* (the clock is the chip over the picture: not twice) */   /* mxbeat: the clock head, the chase, the beat line, the AUTO chip */
}
/* mxfix1: a tower that shows the whole name (one column on a phone: a Supercross race; the TV's standings) shows the short name on a row where the whole name
   would be cut (the CEO's phone is 360 px wide: half the whole names of a one-column tower were cut there) */
function fitNames(tw,on){
  TW.short={}; TW.cells={};
  if(!on) return;
  var lis=[].slice.call(tw.children);
  lis.forEach(function(li){ li.classList.remove("is-short"); });
  lis.forEach(function(li){ var f=li.querySelector(".mx-tw__f"); if(f&&(A.cut?A.cut(f):f.clientWidth>0&&f.scrollWidth>f.clientWidth+0.5)) TW.short[li.getAttribute("data-s")]=1; });   /* (A.cut: a name a fraction of a pixel too wide is cut too) */
}
/* the old tower (a race without a model): the order of the cards */
function legacyTower(mark){
  var rc=ui.rc; if(!rc) return;
  var tv=onTV(), order=ui.order.length?ui.order:rc.r.map(function(p,s){ return s; }), n=order.length, hs=raceHumans();
  var counts=disp?disp.cnt:rc.r.map(function(p){ return p.pk.length; }), lead=counts[order[0]]||0;
  var rows=[], shown={};
  var max=tv?40:10;
  function row(s,i){
    var id=seatId(s), R=G.riders[id], me=R.kind==="human", out=rc.r[s].out, c=ui.lastCards[s], cls=(me?" is-me":"")+(out?" is-out":"")+(mark&&mark.win===s?" is-win":"")+(mark&&mark.fight&&mark.fight.indexOf(s)>=0?" is-fight":"");
    shown[s]=1;
    return '<li class="'+cls.trim()+'"><span class="mx-tw__p">'+(i+1)+"</span>"+plateHTML(R)+'<span class="mx-tw__n">'+esc(R.name)+'</span>'+
      '<span class="mx-tw__c"></span><span class="mx-tw__l">'+(out?(rc.r[s].dnf&&rc.r[s].dnf.why==="crash"?"DNF":"out"):"")+'</span><span class="mx-tw__g"></span></li>';   /* (fix19: no card, no cards held, no card gap) */
  }
  order.slice(0,max).forEach(function(s,i){ rows.push(row(s,i)); });
  var miss=hs.filter(function(s){ return !shown[s]; });
  if(miss.length){ rows.push('<li class="is-sep" aria-hidden="true"></li>'); miss.forEach(function(s){ rows.push(row(s,order.indexOf(s))); }); }
  var tw=$("tower"); TW.key=""; tw.innerHTML=rows.join("");
  var two=tv&&rows.length>20; tw.classList.toggle("is-two",two); tw.classList.remove("is-compact"); $("race").style.setProperty("--tw-col",two?"42rem":"30rem"); if(two) tw.style.setProperty("--tw-rows",String(Math.ceil(rows.length/2))); else tw.style.removeProperty("--tw-rows");
  $("towerSub").textContent=tv||n<=10?n+" riders":"top 10"+(miss.length?" + you":"")+" of "+n;
  $("youBox").hidden=true;
}
setInterval(function(){ if(G&&ui.rc&&ui.view==="race"&&!setupShown()&&!document.hidden&&ui.rc.tm) try{ drawTower(); }catch(e){} },250);
/* number 10: THE PERSON'S CHOICE: a strip with three big buttons for a few seconds (in the action area, nothing over the race); no answer = ride clean. The model takes the answer at its next beat (rough.js pick). */
function roughStrip(){   /* (the strip itself: rough-ui.js) */
  var rc=ui.rc, q=null, s;
  if(G&&rc&&rc.tm&&ui.view==="race"&&!setupShown()&&!document.hidden&&MX.Rough&&MX.Rough.ask&&rc.tm.ro&&rc.tm.ro.of){ var ct=bClock(); for(s=0;s<rc.r.length&&!q;s++) if(rc.r[s].human){ var a=MX.Rough.ask(rc,s,ct); if(a) q=a; } }
  if(MX.RoughUI) MX.RoughUI.strip(q,function(id,l){ MX.Rough.pick(ui.rc,id,l); });
}
setInterval(function(){ try{ roughStrip(); }catch(e){} },250);
setInterval(function(){ if(G&&ui.rc&&ui.view==="race"&&!setupShown()&&!document.hidden&&restable()) try{ pipAvoid(); }catch(e){} },125);   /* mxfix1: the cards window keeps off the person's rider */

/* mxtime: what each person's cards were worth, kept right after the battle (the battle's data is gone by the time the rider ends the lap) */
function captureFacts(){
  var rc=ui.rc; if(!rc||!rc.tm||!MX.Time||rc.tm.k<=(ui.factK|0)) return;
  ui.factK=rc.tm.k;
  raceHumans().forEach(function(s){ var f=MX.Time.facts(rc,s); if(f){ (ui.facts[s]=ui.facts[s]||{})[f.k]=f; } });
}
/* a person ends a lap: what it was worth (the YOU readout card, the log) */
function youLap(s,k){
  var rc=ui.rc; if(!rc||!rc.tm||!MX.Time) return;
  var f=ui.facts[s]&&ui.facts[s][k]||null, y;
  try{ y=MX.Time.you(rc,s,k,f,nameOfSeat); }catch(x){ return; }
  ui.you[s]=y; ui.youAt=Date.now();
  logLine(y.line);
  if(!reduced()){ var yb=$("youBox"); if(yb&&yb.animate&&!yb.hidden) try{ yb.animate([{boxShadow:"0 0 0 0 rgba(240,212,138,.9)"},{boxShadow:"0 0 0 .5rem rgba(240,212,138,0)"}],{duration:sp(700),easing:"ease-out"}); }catch(e){} }
  /* (brief 59, the CEO 2026-12-21: the cards go quiet; the lap tick is gone) */
  drawTower();
}
/* the YOU card: the person's place and gap NOW, the last and best lap, and what the lap just ridden was worth */
function drawYou(rows){
  var box=$("youBox"), rc=ui.rc, hs=raceHumans(), T=MX.Time;
  if(!box||!rc||!rc.tm||!T||!hs.length||ui.view!=="race"){ if(box) box.hidden=true; return; }
  var s=focusHuman(); if(hs.indexOf(s)<0) s=hs[0];
  var row=null, i; for(i=0;i<rows.length;i++) if(rows[i].s===s){ row=rows[i]; break; }
  if(!row){ box.hidden=true; return; }
  box.hidden=false;
  var R=G.riders[seatId(s)], n=rows.length, y=ui.you[s], c=T.towerCells(row), who=hs.length>1?R.name:"You", tv=onTV();
  var pre=rc.phase==="gate"||rc.tm.k===0;
  var pos=pre?"On the gate":c.tag==="out"?"DNF":c.tag==="pits"?"out":c.tag==="fight"?"Fighting":T.ordText(row.place)+" of "+n;   /* (N4: a man who fights has no running clock) */
  var gap=pre?"the gate drops on your tap":c.tag==="fight"?"fighting: his clock is stopped":c.tag==="down"?"down: getting going again":c.tag==="out"?"crashed out of the race":c.tag==="pits"?"pulled off":c.fin?"finished: "+(row.place===1?"the winner":c.gap):row.place===1?"leading the race":c.gap+(tv?" leader":" to the leader")+(row.int!=null?" · "+T.secText(row.int,1)+(tv?" ahead":" to the rider ahead"):"");
  var rid=redId(), RR=rid?G.riders[rid]:null;
  var rpW=(G.year||2012)>=2012?"Red plate":"Points leader", redT=RR?plateHTML(RR)+" "+rpW+": "+esc(RR.name)+(rid===seatId(s)?" (you)":""):rpW+": nobody yet", rvY=rivYou(s,rows,pre);   /* (the points leader: season.js redPlate; the first race has none) */
  $("youRed").classList.toggle("has-rv",!!rvY); $("youRed").innerHTML=rvY?"<span>"+redT+"</span>"+rvY:redT;   /* brief 95 B: your rival and where he is, beside the red plate, or under it where the card is narrow */
  $("youTag").innerHTML=plateHTML(R)+" "+esc(who); $("youPos").textContent=pos; $("youGap").textContent=gap; $("youLaps").hidden=pre;   /* no laps to show on the gate */
  $("youLast").textContent="Previous lap "+(row.last!=null?T.fmtLap(row.last):"-");   /* (brief 70: the time of the lap just ridden; "Last lap" read as the final lap) */ $("youBest").textContent="Best "+(row.best!=null?T.fmtLap(row.best):"-")+(row.fl?" · fastest of the race":"");
  box.classList.toggle("is-down",c.tag==="down"); box.classList.toggle("is-out",c.tag==="out"||c.tag==="pits"); box.classList.toggle("is-fight",c.tag==="fight");
  var recap=y&&y.s===s?y:null;
  var ctY=cutNow(); $("youLine").textContent=noCards(recap?recap.line:pre?(ctY&&ctY.rule?ctY.rule+". ":"")+T.RULES:"Your lap time and what it was worth show here after every lap.");
  $("youWhy").innerHTML=recap?recap.reasons.filter(function(r){ return !!noCards(r.text); }).slice(0,4).map(function(r){ var sec=Math.abs(r.sec)>=0.05?(r.sec>0?"+":"-")+T.secText(r.sec):""; return '<li class="'+(r.sec>0.04?"is-up":r.sec<-0.04?"is-dn":"")+'"><span>'+esc(noCards(r.text))+'</span>'+(sec?"<b>"+esc(sec)+"</b>":"")+"</li>"; }).join(""):"";
}
/* the audit: the rider's box is ONE small box (place, the gap to the rider ahead with his name, the last lap); nothing empty is shown, no red plate, no "losing ground" jumble.
   What the lap just ridden was worth stays for a few seconds after the line, as one line. */
function youFinal(rows){
  var box=$("youBox"), rc=ui.rc, T=MX.Time; if(!box||box.hidden||!rc||!T) return;
  var hs=raceHumans(), s=focusHuman(); if(hs.indexOf(s)<0) s=hs[0];
  var i, row=null; for(i=0;i<rows.length;i++) if(rows[i].s===s){ row=rows[i]; break; } if(!row) return;
  var c=T.towerCells(row), pre=rc.phase==="gate"||rc.tm.k===0, gap="", fin=function(x){ return x!=null&&isFinite(x)&&x>=0; }, nmOf=function(r){ var R=G.riders[seatId(r.s)]; return R?(A.shortName?A.shortName(R.name):R.name):""; };
  if(pre) gap="";
  else if(c.tag==="fight") gap="Fighting: his clock is stopped";
  else if(c.tag==="down") gap="Down: getting going again";
  else if(c.tag==="out") gap="Crashed out of the race";
  else if(c.tag==="pits") gap="Pulled off";
  else if(c.fin) gap=i===0?"Finished first":"Finished "+T.ordText(row.place)+", "+c.gap;
  else if(i===0) gap=rows[1]&&fin(rows[1].int)?"Leading by "+T.secText(rows[1].int,1):"Leading the race";
  else gap=(fin(row.int)?(row.int<0.05?"Right behind ":T.secText(row.int,1)+" behind "):"Behind ")+nmOf(rows[i-1]);   /* (the tester: "0.0 s behind Mosiman") */
  $("youGap").textContent=gap; $("youGap").hidden=!gap;
  var last=!pre&&row.last!=null?"Last lap "+T.fmtLap(row.last):"", best=!pre&&row.fl?"Fastest lap of the race":"";
  var y=ui.you[s], fresh=y&&y.s===s&&ui.youAt&&Date.now()-ui.youAt<8000*speedFactor();
  var ln=fresh&&!pre?noCards(y.line):"";
  if(/^Lap \d+: \d/.test(ln)) last="";   /* (audit: "Last lap 1:06.7" and "Lap 2: 1:06.7, ..." said the same time twice) */
  $("youLast").textContent=last; $("youBest").textContent=best; $("youLaps").hidden=!last&&!best; if($("youLine").textContent!==ln) $("youLine").textContent=ln;
  $("youWhy").innerHTML=""; $("youRed").innerHTML=""; $("youRed").hidden=true;
  var ac=$("youAuto"); if(ac) ac.hidden=true;
}
/* the events of the race clock, in order: a lap ended, a bike goes down, gets up, the yellow flag, a pass, a lapped rider, the fastest lap */
function onTrackEvent(e){
  var rc=ui.rc; if(!rc||!G||!rc.tm||!MX.Time) return;
  beatTrackEvent(e);   /* mxbeat: the timed race's boards, the flags, the gate-drop pile-up, the announcers fed with the picture */
  var me=function(s){ return isHumanId(seatId(s)); }, T=MX.Time;
  switch(e.e){
    case "line": if(me(e.s)) youLap(e.s,e.k); break;
    case "down": {
      if(!race3D()) annShown("crash",{s:e.s}); Sound.sfx(e.kind==="out"?"lose":"bump");   /* (3D: the view calls it as the bike goes down: shown3D) */
      logLine(T.eventLine(rc,e,nameOfSeat,me)); ui.twMark={fight:[e.s],until:Date.now()+2500}; drawTower(); break; }
    case "up": logLine(T.eventLine(rc,e,nameOfSeat,me)); drawTower(); break;
    case "yellowOn": {
      chips();
      var by=(e.by||[]).filter(function(x){ return rc.r[x]; }), outN=by.filter(function(x){ return rc.tm.r[x].dnf&&rc.tm.r[x].dnf.why==="crash"; }).length;
      var who=by.map(function(x){ var R=G.riders[seatId(x)]; return "#"+R.plate+" "+R.name; }), plur=who.length>1||(by.length===1&&/^you$/i.test(G.riders[seatId(by[0])].name));
      var yw=MX.Causes&&MX.Causes.flagWhy?MX.Causes.flagWhy(rc,by,e.t,nameOfSeat):"";   /* (brief 98: why he is down, in the flag's own line; the Party TV's is the same) */
      var sub=(who.length>2?who.length+" riders":listNames(who))+(yw?(plur?" are ":" is ")+(outN?"out of the race: ":"down: ")+yw:(outN?(plur?" are":" is")+" out of the race":(plur?" go down and remount":" goes down and remounts"))+(beatRace()?" · no passing there":" · no passing there next lap"));
      logLine(T.eventLine(rc,e,nameOfSeat,me)); banner("Yellow flag",sub,dl(1500),"is-yellow"); break; }
    case "pass": if(e.pos<=10&&!e.crash&&!race3D()) annShown("pass",{s:e.a,d:e.d,pos:e.pos}); { var pl=T.eventLine(rc,e,nameOfSeat,me); if(pl) logLine(pl); } break;
    case "lapped": if(!race3D()) annShown("lapped",{s:e.s,by:e.by}); if(me(e.s)||me(e.by)) logLine(T.eventLine(rc,e,nameOfSeat,me)); break;
    case "fastest": if(e.k>=3) logLine(T.eventLine(rc,e,nameOfSeat,me)); break;
  }
}
/* "You" is the person when they raced without a name: "You win", never "You wins" */
function youVerb(t){ t=String(t); if(MX.Causes&&MX.Causes.toYou) t=MX.Causes.toYou(t); return t.replace(/\bYou (wins|takes|moves|gets|grabs|turns|leads|holds|keeps|pulls|snaps|runs|flips)\b/g,function(m,v){ return "You "+v.slice(0,-1); }).replace(/\bYou has\b/g,"You have").replace(/\bYou is\b/g,"You are").replace(/\bYou's\b/g,"Your"); }
/* fix19 (the CEO, 2026-12-22: "I don't want the cards shown"): no card word ever reaches the screen. noCards() drops the parts of a line that talk about cards, decks, flips, kitties
   or wars (a parenthesis, a " \u00B7 " part, a sentence) and keeps the rest, so a crash or a penalty is still told, without the cards behind it ("" when nothing is left). */
var CARDRE=/\b(?:cards?|decks?|flip(?:s|ped|ping)?|dealt|shuffl\w*|kitty|wars?|jokers?)\b|[\u2660-\u2667]/i;
function noCards(t){
  if(t==null||t==="") return "";
  t=String(t); if(!CARDRE.test(t)) return t;
  t=t.replace(/\s*\([^)]*\)/g,function(m){ return CARDRE.test(m)?"":m; });
  var parts=t.split(" \u00B7 "), keep=[];
  parts.forEach(function(p){
    if(!CARDRE.test(p)){ keep.push(p); return; }
    var s=p.match(/[^.!?:;]+[.!?:;]*\s*/g)||[], ks=s.filter(function(x){ return !CARDRE.test(x); }).join("").replace(/[:;]\s*$/,"").trim();
    if(ks) keep.push(ks);
  });
  return keep.join(" \u00B7 ").replace(/\s{2,}/g," ").trim();
}
function logLine(t){ if(!t) return; t=noCards(youVerb(t)); if(!t) return; ui.log.push(t); if(ui.log.length>12) ui.log.shift(); renderLog(); }
function renderLog(){ $("log").innerHTML=ui.log.slice(-6).map(function(t){ return "<li>"+esc(t)+"</li>"; }).join(""); }
function say(e){ try{ var t=BR.react(G,e); if(t) logLine(t); }catch(x){} }

/* ================= controls ================= */
function mainControl(){
  if(!G) return null;
  if(ui.view==="season") return $("goBtn");
  var f=$("flipBtn"); if(!f.hidden&&!f.disabled) return f;
  var cb=$("camBtn"); if(onTV()&&race3D()&&cb&&!cb.hidden&&cb.getClientRects().length&&!(raceHumans().length&&!humansAlive().length)) return cb;   /* (audit: a watching TV rests on the camera, never on "Skip to the finish": a second OK there asked again and again) */
  var k=$("skipBtn"); if(!k.hidden) return k;
  return f;
}
function okSkip(){ return mainControl()===$("camBtn")?"Change the camera":"Skip to the finish"; }
function syncControls(){
  var rc=ui.rc, f=$("flipBtn"), auto=$("autoBtn"), skip=$("skipBtn"), stat=$("stat");
  holdUI();
  if(!G||ui.view!=="race"||!rc){ return; }
  if(beatControls()) return;   /* mxbeat: after the drop a beat race says what a tap does now (Flip, Your card is in, Auto, Down) */
  var hs=raceHumans(), alive=humansAlive(), need=rc.over?[]:RC.need(rc);
  var gate=rc.phase==="gate", proc=gate&&annOn(), gs=proc?annGateStage():null, peo=hs.length>0&&!cfg.auto;   /* proc: the announcers run the start procedure (booth.js); peo: a person decides when the show goes on */
  var fl=gate&&flyOn();   /* brief 118: the lens flies over the place: a tap ends that */
  var rv=gate&&!fl&&!hold3D()&&(ui.revWait===gen||!!gs&&gs.stage==="rev");   /* brief 91: the engines rev, the drop is timed: a tap changes nothing */
  f.hidden=!fl&&((!hs.length&&!proc)||rc.over||(!gate&&!alive.length));
  auto.hidden=!hs.length||rc.over;
  skip.hidden=!!rc.over;   /* mxlaps: Skip to the finish on every race (it asks first) */
  var lbl="Flip", sub="";
  if(gate){ lbl="Drop the gate"; sub="";   /* (the tester: "then every rider turns a card" stood under it with two riders on the phone: a card word, and new races turn the hands by themselves) */
    if(proc){   /* the button always says what a tap does now (and the status line below says the same): the board is up = drop at once; the show playing by itself (watching, Auto) = skip ahead */
      if(gs&&gs.stage!=="open"){ lbl="Drop now"; sub=""; }
      else if(!peo){ lbl="Start now"; sub="skip the introduction"; } }
    if(fl){ lbl="Skip the flight"; sub=""; }
    if(rv){ lbl="Engines revving"; sub=""; } }
  else if(rc.phase==="war"&&need.length){ lbl="War: 3 down, flip the 4th"; }
  if(need.length&&(G.humans.length>1)){ var R=G.riders[seatId(need[0])]; sub=R.name+" · #"+R.plate; }
  $("flipLabel").textContent=lbl; $("flipSub").textContent=sub; $("flipSub").hidden=!sub;
  f.disabled=false;
  var t="";
  if(skipQ&&!rc.over) t="Skipping to the finish...";
  else if(rc.over) t="Checkered flag.";
  else if(fl) t=ui.fly.info.kind==="camp"?"Over the campground, then to the gate. "+(onTV()?"Press OK to skip.":"Tap to skip.")+"":"Over the track, to the gate. "+(onTV()?"Press OK to skip.":"Tap to skip.");
  else if(hold3D()&&!(gs&&gs.stage!=="open")) t=gate?"The riders roll up to the gate...":"The 3D race is getting ready: it goes on in a moment.";   /* (the 3D view loads or warms its shaders: the gate and the clock wait) */
  else if(rv) t=annGateText({stage:"rev"});
  else if(!hs.length) t=proc?annGateText(gs,false,true):watchWords();
  else if(gate) t=proc?annGateText(gs,peo):cfg.auto?"The gate drops by itself (Auto).":"Riders ready.";
  else if(!alive.length) t=hs.some(function(s){ return rc.r[s].dnf&&rc.r[s].dnf.why==="crash"; })?"Crashed out: the race runs on without you. Skip to the finish?":"Out of the race: the race runs on without you. Skip to the finish?";
  else if(need.length&&intent&&ui.queued) t=(G.humans.length>1?G.riders[seatId(need[0])].name+"'s card is in":"Your card is in")+": it turns as the leader starts lap "+Math.min(rc.battle+1,rc.o.len)+".";
  else if(busy) t=need.length?"Next: "+(G.humans.length>1?G.riders[seatId(need[0])].name+" flips":"your flip"):"";
  else if(!need.length&&rc.phase==="war") t="War between "+whoList(rc.part||[])+": their cards turn"+(intent?" (your flip is queued)":"")+".";
  else if(!need.length) t=intent?"Your flip is queued for the next lap.":"";
  else if(need.length) t=cfg.auto?"Auto: your card turns by itself.":(rc.phase==="war"?"War! Lay 3 down and turn the 4th.":(G.humans.length>1?G.riders[seatId(need[0])].name+": turn your card.":"Turn your card."));
  if(gate&&onTV()) t=t.replace(/^The riders roll up to the gate\.\.\.$/,"The riders roll up.").replace(/, (then )?to the gate\./,".").replace(/[:.] .*$/,".");   /* (the TV's bar: the hint beside it says what OK does; the long line was cut) */
  stat.textContent=tvWords(noCards(t));
  $("hintOk").textContent=fl?"Skip the flight":gate&&(hs.length||proc)?lbl:need.length?"Flip":f.hidden&&!skip.hidden?okSkip():"Flip";
  if(onTV()&&!busy){ var mc=mainControl(), a=document.activeElement; if(gate&&ui.gfRc!==rc&&!sheetUp()){ ui.gfRc=rc; if(mc&&!mc.hidden&&a!==mc) { focusTV(mc); a=document.activeElement; } }   /* (audit: the next race's gate started with the ring left on the camera button of the last one) */
    if(mc&&!mc.hidden&&(a===document.body||!a||(a.disabled)||a.hidden||!$("race").contains(a))&&!sheetUp()) focusTV(mc); }
}
/* a race the person is not in: one short line, and where their own race is */
function watchWords(){
  if(!G.humans.length) return "Watching the pros.";
  var me=G.humans[0], RG=G.round, mine="";
  try{ (RG.races||[]).forEach(function(r){ if(!mine&&r.ent&&r.ent.indexOf(me)>=0&&r.key!==G.rkey) mine=r.label; }); if(!mine&&RG.fin&&RG.fin.indexOf(me)>=0&&G.rkey!==(RG.races[RG.races.length-1]||{}).key) mine="the "+RG.F.finals.label; }catch(e){}
  return mine?"Watching · you ride "+mine:"Watching this race";
}
function sheetUp(){ var B=BG(); return !!(B&&B.sheet&&B.sheet.top&&B.sheet.top())||!!(B&&B.win&&B.win.isOpen&&B.win.isOpen()); }
$("flipBtn").addEventListener("click",function(){
  if(!G||!ui.rc||ui.rc.over||ui.view!=="race") return;
  if(beatTap()) return;   /* mxbeat: the tap locks the card for the beat (Auto: off, then the lock) */
  intent=1;
  if(!busy) drive(); else syncControls();
});
$("skipBtn").addEventListener("click",function(){ if(!G||!ui.rc||ui.rc.over) return; confirmSkip(); });
/* mxlaps: "Skip to the finish" asks first (a real-length race is long; one tap shouldn't throw it away) */
/* what is left of the race, in the words of the clock on the screen (not a lap count that disagrees with it) */
function skipWords(rc,left){
  if(rc.phase==="gate") return "The whole race: "+lenWords()+".";
  if(beatRace()){ var h=""; try{ h=MX.Beat.clockHead(rc,bClock()); }catch(e){ h=""; } if(h) return /^Last lap/.test(h)?"The last lap to go.":/^Time's up/.test(h)?h+".":/^Lap \d+ of \d+$/.test(h)?h+": "+plural(left,"lap")+" to go.":h+" to go."; }   /* ("Lap 2 of 8 to go." is no sentence: "Lap 2 of 8: 7 laps to go.") */
  return plural(left,"lap")+" to go.";
}
function confirmSkip(){
  var rc=ui.rc, c=G.cal[Math.min(G.ri,G.cal.length-1)], left=Math.max(0,rc.o.len-rc.battle), mine=raceHumans().length>0;
  if(beatRace()) left=rc.phase==="gate"?rc.tm.L:Math.max(1,rc.tm.L-Math.max(0,(ui.lap|0)-1));   /* mxbeat: the laps the leader has left (a timed race: its estimate until the clock runs out) */
  var tg=null; if(beatRace()&&MX.Beat.togo){ try{ tg=MX.Beat.togo(rc,rc.phase==="gate"?0:bClock()); left=tg.laps; }catch(e){ tg=null; } }   /* (audit: the laps and the minutes from the race's own clock and lap) */
  $("skipSheet").innerHTML='<div class="bg-sheet__grip" aria-hidden="true"></div><div class="mx-shd"><span class="bg-eyebrow">'+esc((c.city||c.venue)+" · "+(rc&&G.race?raceLabel():ui.label))+'</span><h2 class="bg-sheet__title" id="skipTitle">Skip to the finish?</h2>'+
    '<p class="bg-sheet__sub">'+skipWords(rc,left)+" The result comes at once"+(mine?", your ride too":"")+".</p></div>"+
    '<div class="mx-sacts"><button class="bg-btn bg-btn--secondary bg-btn--lg" id="skipYes" type="button">Skip to the finish</button><button class="bg-btn bg-btn--primary bg-btn--lg" id="skipNo" type="button" data-autofocus>Keep watching</button></div>';
  sheetOpen($("skipBox"),{focus:"#skipNo"});
  $("skipYes").addEventListener("click",function(){ sheetClose($("skipBox")); if(!G||!ui.rc||ui.rc.over) return; if(race3D()) try{ V3.skip(); }catch(e){} if(busy){ skipQ=true; syncControls(); return; } simNow(); });
  $("skipNo").addEventListener("click",function(){ sheetClose($("skipBox")); setTimeout(function(){ focusTV(mainControl()); },60); });
}
$("pipIc").innerHTML=A.pipIcon(true);
$("pipBtn").addEventListener("click",function(ev){ ev.stopPropagation(); setPip(!pipBig(),true); });
/* the 3D race on a TV: the Standings button lays every rider of the gate over the picture (two columns, the live rows), and takes them away again */
function setStd(on){ ui.std=!!on&&race3D(); document.body.classList.toggle("mx-std",ui.std); var b=$("stdBtn"); if(b){ b.setAttribute("aria-pressed",String(ui.std)); $("stdLab").textContent=ui.std?"Small tower":"Standings"; } TW.cells={}; drawTower(); }
$("stdBtn").addEventListener("click",function(){ setStd(!ui.std); });
/* the 3D race's camera: the button over the picture (tap, or OK on the remote's ring), C on a keyboard, Play/Pause on a TV remote */
$("camBtn").addEventListener("click",function(ev){ ev.stopPropagation(); camNext(); });
document.addEventListener("keydown",function(e){
  if(!race3D()||!G||ui.view!=="race"||setupShown()||sheetUp()) return;
  var t=e.target, typing=t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable);
  if(!typing&&(e.key==="c"||e.key==="C"||e.key==="MediaPlayPause"||e.keyCode===179)){ e.preventDefault(); camNext(); }
  else if(!typing&&(e.key==="r"||e.key==="R"||e.key==="MediaRewind"||e.keyCode===227||e.keyCode===412)){ e.preventDefault(); rpNow(); }   /* brief 72: the last big moment again (R; Rewind on a remote) */
});
/* brief 72: any control skips a replay (OK, Back, an arrow, a tap): the key or tap does only that */
document.addEventListener("keydown",function(e){ if(!RP.on||e.repeat) return; if(e.key==="Shift"||e.key==="Control"||e.key==="Alt"||e.key==="Meta"||e.key==="r"||e.key==="R"||e.key==="MediaRewind"||e.keyCode===227||e.keyCode===412) return; if(rpSkip()){ e.preventDefault(); e.stopPropagation(); } },true);
document.addEventListener("pointerdown",function(e){ if(!RP.on) return; var a=$("arena"), btn=e.target&&e.target.closest&&e.target.closest("button");
  if(btn){ rpSkip(); return; }   /* (a button still does its job: the replay just ends with it) */
  if(a&&e.target&&a.contains(e.target)&&rpSkip()){ ui.rpTap=Date.now(); } },true);
document.addEventListener("click",function(e){ if(ui.rpTap&&Date.now()-ui.rpTap<600){ ui.rpTap=0; e.preventDefault(); e.stopPropagation(); } },true);   /* (the tap that skipped is not also a flip) */
$("arena").addEventListener("click",function(ev){ if(flyOn()&&!(ev.target&&ev.target.closest&&ev.target.closest("button"))){ flySkip(); return; } if(ev.target&&ev.target.closest&&ev.target.closest("#table")) return; if(bOn()&&ui.rc.phase!=="gate"){ if(raceHumans().length&&!ui.rc.over) beatTap(); return; } if(ui.rc&&!ui.rc.over&&raceHumans().length&&!busy&&(ui.rc.phase==="gate"||RC.need(ui.rc).length)){ intent=1; drive(); } else if(ui.rc&&ui.rc.phase==="gate"&&!ui.rc.over&&!busy&&annGateStage()){ intent=1; drive(); } });

/* ================= mxbeat: THE BEAT (ACTION-PLAN-v3.md step 4; the CEO, 2026-10-19: "Every 10 seconds, there needs to be a card flip. If the user
   has auto flip off and the 10 seconds hits, then auto flip gets turned on.") =================
   A beat race (G.race.tm.v 4): the race clock never waits; every 10 s of it (the LOCK, 1 s before each window) every card turns at once and the battle is
   fought (S.step). A person's tap LOCKS his card for the beat (it turns face up at once: "Your card is in"); Auto flips at the lock. A person with Auto
   off has a 10-second SHOT CLOCK on the race clock (a ring drains on his Flip button, 3-2-1 ticks): at 0 with no flip his card turns with everyone's AND
   HIS Auto turns on (a toast, the AUTO chip) until he taps "Auto · tap to flip yourself". No shot clock while he is down in a crash. Each person on this
   device has his own Auto (G.race.autoS, saved with the race); the Auto switch sets everyone's. The clock runs only while the race is on screen (not
   under the Menu, not in the background) and, once the gate has dropped, never waits for the 3D picture (the CEO's addendum: the riders leave as the
   gate drops). The beat's show on the card window is cut by the next beat (ui.bshow), never awaited by it. */
var btimer=0, bringRaf=0, bringT=0;
function beatRace(){ var rc=ui.rc; return !!(rc&&rc.tm&&rc.tm.v===4&&MX.Beat); }
function bOn(){ return !!G&&ui.view==="race"&&beatRace(); }
function fastB(){ var rc=ui.rc; return !!(rc&&rc.tm&&MX.Beat&&MX.Beat.fast&&MX.Beat.fast(rc.tm)); }   /* fast hands: the cards turn by themselves (no Flip, no shot clock) */
function handWord(){ var rc=ui.rc; return rc&&rc.tm&&MX.Beat&&MX.Beat.handWord?MX.Beat.handWord(rc.tm):"every 10 seconds"; }
function flipMs(){ return Math.max(250,Math.min(400,sp(320))); }   /* the card's flip on the card window in fast hands: 0.25 to 0.4 s */
function autoOf(s){ var rc=ui.rc; return !!(rc&&((rc.autoS&&rc.autoS[s])||fastB())); }
function setAutoS(s,on){ var rc=ui.rc; if(!rc) return; if(!rc.autoS) rc.autoS={}; rc.autoS[s]=!!on; }
function bInit(){
  var rc=ui.rc; if(!rc) return;
  if(!rc.autoS){ rc.autoS={}; raceHumans().forEach(function(s){ rc.autoS[s]=!!cfg.auto; }); }   /* each person's Auto: the device's switch for a new race */
  if(!ui.bb||ui.bbRc!==rc){ ui.bb=MX.Beat.bridge(); ui.bbRc=rc; }
  if(raceHumans().length>3&&ui.bMany!==rc){ ui.bMany=rc; toast("More than 3 riders on one device: Party Mode puts each of you on your own phone.",{ms:4200}); }
}
function bClock(){ var T=track(); return T?(T.tick?T.tick():T.clock()):0; }
function bWalk(s,ct){ var w=null; try{ w=MX.Beat.walker(ui.rc); w.at(s,ct); }catch(e){ w=null; } return w; }
function bDown(s,ct){ var w=bWalk(s,ct); return !!(w&&w.state==="down"); }
function bDownLeft(s,ct){ var w=bWalk(s,ct); return w&&w.state==="down"?Math.max(1,Math.ceil((w.h1-ct)/1000)):0; }
function bLeft(ct){ var rc=ui.rc, lk=rc&&rc.tm?MX.Beat.nextLock(rc):Infinity; return isFinite(lk)?Math.max(0,lk-ct):0; }
function bCard(c){ return c==null?"":RC.shortName(c)+(RC.isWild(ui.rc,c)?" (wild)":""); }
/* the scheduler: the next lock on the race clock (track.js V.ready: ms to it, 0 = now, -1 = the clock is stopped); re-checked at least every second */
function beatDrive(){
  clearTimeout(btimer); btimer=0;
  if(!bOn()) return false;
  var rc=ui.rc; if(rc.phase==="gate") return false;
  bInit(); bRing();
  if(rc.over||setupShown()||ui.simming) return true;   /* (Skip: the race runs to the flag in slices) */
  var T=track(); if(!T) return true;
  var ms=T.ready();
  if(ms<0) return true;   /* the Menu, the background: the resume paths drive again */
  if(ms>0){ var my=gen; btimer=setTimeout(function(){ btimer=0; if(my===gen) beatDrive(); },Math.max(16,Math.min(ms,1000))); return true; }
  beatNow(); return true;
}
/* THE LOCK: every card turns at once (the CEO's rule for every person who has not flipped, is not on Auto and is not down), the battle, its show */
function beatNow(){
  var rc=ui.rc, T=track(); if(!bOn()||!rc||rc.over||rc.phase==="gate"||!T) return;
  if(T.ready()!==0||T.clock()<MX.Beat.nextLock(rc)-1){ beatDrive(); return; }   /* (a hold or a pause that began after the timer was set; never a lock before its time) */
  bInit();
  ui.bshow=(ui.bshow|0)+1;
  var ct=T.clock(), clock=[], pre=rc.r.map(function(p){ return p.pk.length; });
  RC.need(rc).forEach(function(s){ if(autoOf(s)||bDown(s,ct)) return; clock.push(s); });
  clock.forEach(function(s){ setAutoS(s,true); });
  var ev=S.step(G,{clock:clock});
  ui.lapPre=pre; disp=null;   /* (the battle board: the cards each rider won or lost this beat) */
  if(clock.length) bAutoToast(clock);
  try{ BR.observe(G,ev); }catch(e){}
  captureFacts();
  var fin=ev.some(function(e){ return e.e==="raceDone"; });
  annFeed(ui.bb?(fin?ui.bb.end(rc,ev):ui.bb.beat(rc,ev)):ev);
  if(rc.battle%(fastB()?10:3)===0||fin||ev.some(function(e){ return e.e==="crash"||e.e==="flag"||(!fastB()&&e.e==="war"&&e.seats.some(function(x){ return isHumanId(seatId(x)); })); })) save();   /* (fast hands: a save about every 12 s of race, not at every war) */
  playBeat(ev).then(null,function(e){ try{ console.warn("mxwar: beat show",e); }catch(x){} });
  beatDrive();
}
function bAutoToast(seats){
  var one=G.humans.length===1, who=seats.map(function(s){ return G.riders[seatId(s)].name; });
  toast(one?"Auto flip is on: your card flips every 10 s. Tap Flip to play your own cards.":"Auto flip is on for "+listNames(who)+": "+(who.length>1?"their cards flip":"the card flips")+" every 10 s. Tap the name to play your own cards.",{ms:4200});
  logLine(one?"Your 10 seconds ran out: Auto flip is on.":listNames(who)+": Auto flip is on.");
}
/* a person's tap: his card is LOCKED for the coming beat (turned face up at once); on Auto the tap turns his Auto off and flips */
function beatTap(s){
  if(!bOn()) return false; var rc=ui.rc; if(rc.phase==="gate") return false;
  if(rc.over) return true;
  bInit();
  var hs=raceHumans(), need=RC.need(rc);
  if(s==null){ var c0=hs.filter(function(x){ return need.indexOf(x)>=0; }); s=c0.length?c0[0]:(hs.length?hs[0]:-1); }
  if(s<0) return true;
  if(autoOf(s)) setAutoS(s,false);
  if(need.indexOf(s)>=0&&!rc.pick[s]){ var r=S.apply(G,{t:"flip",s:s}); if(r&&r.ok){ Sound.sfx("click"); bLocked(s); } }
  save(); syncControls(); bRing(); return true;
}
function bLocked(s){
  var rc=ui.rc, c=rc.r[s].pk[0]; if(c==null) return;
  if(!ui.bChip||ui.bChip.rc!==rc) ui.bChip={rc:rc,me:s}; ui.bChip.locked=c; ui.bChip.lockS=s; drawChip();
  if(focusHuman()===s||raceHumans().length===1){ $("youSlot").hidden=false; $("warRow").innerHTML=""; lab($("youLab"),G.humans.length>1?"Card in":"Your card is in","In"); $("youWho").innerHTML=whoHTML(s); flipCard($("youCard"),c,sp(260)); }
  logLine((G.humans.length>1?G.riders[seatId(s)].name+"'s card is in: ":"Your card is in: ")+bCard(c)+".");
}
/* every person's Auto at once (the Auto switch / the Menu's) */
function beatAutoAll(on){ if(!bOn()) return; bInit(); raceHumans().forEach(function(s){ setAutoS(s,on); }); save(); syncControls(); bRing(); }
/* the controls of a beat race (syncControls hands over after the gate): the main button says what a tap does now */
function beatControls(){
  if(!bOn()||ui.rc.phase==="gate"){ $("flipBtn").classList.remove("is-stack"); return false; }
  var rc=ui.rc;
  bInit(); bShotEl($("flipBtn"));
  var f=$("flipBtn"), auto=$("autoBtn"), skip=$("skipBtn"), stat=$("stat"), hs=raceHumans(), ct=bClock(), sec=Math.ceil(bLeft(ct)/1000), multi=hs.length>1;
  auto.hidden=!hs.length||rc.over; skip.hidden=!!rc.over;
  auto.setAttribute("aria-checked",String(hs.length?hs.every(autoOf):!!cfg.auto));
  bChips(multi&&!rc.over);
  var lbl="Flip", sub="", t="", fast=fastB();
  if(fast){ auto.hidden=true; f.hidden=true; bChips(false); }   /* fast hands: no Flip, no Auto, no shot clock: the cards turn by themselves */
  if(!multi&&hs.length&&!fast){
    var s=hs[0], R=rc.r[s], M=rc.tm.r[s], dl=bDownLeft(s,ct);
    if(M.fin){ lbl="Finished"; sub=M.fin.laps===rc.tm.L?"at the line":"a lap down"; }
    else if(M.dnf||R.out){ lbl=M.dnf&&M.dnf.why==="cards"||(!M.dnf&&R.out&&R.dnf&&R.dnf.why==="cards")?"Out":"Crashed out"; sub="the race goes on"; }
    else if(R.fin){ lbl="Riding to the line"; sub="the checkered flag is out"; }
    else if(dl>0){ lbl="Down"; sub="back on the bike in "+dl+" s"; }
    else if(autoOf(s)){ lbl="Auto · tap to flip yourself"; sub="your card flips on the beat"+(sec>0?" · battle in "+sec+" s":""); }
    else if(rc.pick[s]){ lbl="Your card is in"; sub=bCard(R.pk[0])+" · battle in "+sec+" s"; }
    else { lbl="Flip"; sub=""; f.setAttribute("aria-label","Flip: "+plural(sec,"second")+" left, then Auto flip takes over"); }   /* (the shot clock's seconds are in its ring) */
    if(lbl!=="Flip") f.removeAttribute("aria-label");
    f.hidden=rc.over||!!M.fin||!!M.dnf;
  } else f.hidden=true;
  if(fast) f.hidden=true;
  $("flipLabel").textContent=lbl; $("flipSub").textContent=sub; $("flipSub").hidden=!sub; f.classList.toggle("is-stack",!!sub&&lbl.length>12);
  f.disabled=false;
  if(skipQ&&!rc.over) t="Skipping to the finish...";
  else if(rc.over) t="Checkered flag.";
  else if(!hs.length) t=watchWords();
  else if(fast) t=hs.length===1&&rc.tm.r[hs[0]].fin?"You're in. The others ride to the line.":"The riders are on the clock.";
  else if(multi) t="Each of you: tap your name to flip. Miss your 10 seconds and your Auto flip takes over.";
  else { var s1=hs[0]; t=rc.tm.r[s1].fin?"You're in. The others ride to the line.":bDownLeft(s1,ct)>0?"Down: your card turns by itself, no shot clock while you're down.":autoOf(s1)?"Auto: your card flips every 10 seconds. Tap to play your own cards.":"Flip every 10 seconds. Miss one and Auto flip takes over (one tap turns it off)."; }
  t=tvWords(noCards(t)); if(stat.textContent!==t) stat.textContent=t;
  $("hintOk").textContent=f.hidden?(skip.hidden?(fast?"Watch":"Flip"):okSkip()):(hs.length&&autoOf(hs[0])?"Flip yourself":"Flip");
  if(onTV()&&!busy){ var mc=multi?document.querySelector("#bChips button"):mainControl(), a=document.activeElement; if(mc&&!mc.hidden&&(a===document.body||!a||(a.disabled)||a.hidden||!$("race").contains(a))&&!sheetUp()) focusTV(mc); }
  return true;
}
/* the shot-clock ring on a button (made once): its seconds inside, the ring drains on the race clock (bRingDraw) */
function bShotEl(b){ if(!b||b.querySelector(".mx-shot")) return; var sb=document.createElement("span"); sb.className="mx-shot"; sb.setAttribute("aria-hidden","true"); sb.innerHTML="<b></b>"; b.insertBefore(sb,b.firstChild); }
/* hot seat: one Flip chip per person (each his own shot clock and Auto) */
function bChips(on){
  var box=$("bChips");
  if(!on){ if(box) box.hidden=true; return; }
  var rc=ui.rc, hs=raceHumans(), ct=bClock(), sec=Math.ceil(bLeft(ct)/1000);
  if(!box){ box=document.createElement("div"); box.id="bChips"; box.className="mx-bchips"; $("acts").insertBefore(box,$("acts").firstChild); }
  box.hidden=false;
  var sig=hs.join(",");
  if(box.getAttribute("data-s")!==sig){ box.setAttribute("data-s",sig); box.innerHTML=hs.map(function(s){ return '<button type="button" class="bg-btn bg-btn--primary mx-bchip" data-s="'+s+'"><span class="mx-shot" aria-hidden="true"><b></b></span><span class="mx-bchip__w"><span class="mx-bchip__n"></span><span class="mx-bchip__t"></span></span></button>'; }).join("");
    box.querySelectorAll("button").forEach(function(b){ b.addEventListener("click",function(ev){ ev.stopPropagation(); beatTap(+b.getAttribute("data-s")); }); }); }
  box.querySelectorAll("button").forEach(function(b){ var s=+b.getAttribute("data-s"), R=rc.r[s], M=rc.tm.r[s], dl=bDownLeft(s,ct), nm=G.riders[seatId(s)].name, tx;
    if(M.fin) tx="finished"; else if(M.dnf||R.out) tx="out"; else if(dl>0) tx="down · "+dl+" s"; else if(autoOf(s)) tx="Auto · tap to flip"; else if(rc.pick[s]) tx="in: "+bCard(R.pk[0]); else tx="Flip";
    b.disabled=!!(M.fin||M.dnf||R.out); var n=b.querySelector(".mx-bchip__n"), t2=b.querySelector(".mx-bchip__t"); if(n.textContent!==nm) n.textContent=nm; if(t2.textContent!==tx) t2.textContent=tx; b.classList.toggle("is-auto",autoOf(s)); });
}
/* the shot-clock ring: drawn from the race clock (it freezes with it: the Menu, the background), on the person's Flip button or his chip */
function bRing(){
  if(bringRaf||bringT) return;
  var tick=function(){ bringRaf=0; bringT=0; if(!bOn()||document.hidden){ bRingDraw(true); return; } if(setupShown()){ bRingDraw(false); return; } bRingDraw(false); if(reduced()) bringT=setTimeout(tick,250); else bringRaf=requestAnimationFrame(tick); };
  tick();
}
function bRingDraw(off){
  var rc=ui.rc, els=[], hs=raceHumans();
  var box=$("bChips"), multi=hs.length>1&&box&&!box.hidden;
  if(multi) box.querySelectorAll("button").forEach(function(b){ els.push([b,+b.getAttribute("data-s")]); }); else if(hs.length) els.push([$("flipBtn"),hs[0]]);
  var ct=off||!rc?0:(setupShown()?track().clock():bClock()), left=rc?bLeft(ct):0, sec=Math.ceil(left/1000), frac=Math.max(0,Math.min(1,left/(MX.Beat&&rc&&rc.tm?MX.Beat.dOf(rc.tm):10000)));
  var shown=false;
  els.forEach(function(x){ var b=x[0], s=x[1], on=!off&&!!rc&&!rc.over&&rc.phase!=="gate"&&RC.need(rc).indexOf(s)>=0&&!rc.pick[s]&&!autoOf(s)&&!bDown(s,ct);
    b.classList.toggle("mx-ring",on); if(on){ shown=true; b.style.setProperty("--ring",frac.toFixed(3)); b.classList.toggle("is-low",sec<=3); var nb=b.querySelector(".mx-shot b"), tx=String(Math.max(0,sec)); if(nb&&nb.textContent!==tx) nb.textContent=tx; } else { b.classList.remove("is-low"); } });
  if(shown&&sec>0&&sec<=3&&!setupShown()){ var key=rc.battle+"|"+sec; if(ui.bTick!==key){ ui.bTick=key; els.forEach(function(x){ var b=x[0]; if(!b.classList.contains("mx-ring")||reduced()||!b.animate) return; try{ b.animate([{transform:"scale(1.05)"},{transform:"scale(1)"}],{duration:420,easing:"ease-out"}); }catch(e){} }); } }
  if(rc&&!off){ var dk=sec+"|"+rc.battle+"|"+hs.map(function(s){ return bDownLeft(s,ct); }).join(","); if(ui.bSec!==dk){ ui.bSec=dk; syncControls(); } }
}
/* the card window and the tower for one beat (not awaited by the scheduler; the next beat cuts it): the person's battle (his table's cards or his
   chase), a war at his table played out (about 1.2 s a level at Medium), the rest on the tower; the results once the last rider is in */
async function playBeat(ev){
  var my=gen, sg=ui.bshow, rc=ui.rc, rev=null, done=null;
  function stale(){ return my!==gen||ui.bshow!==sg||ui.rc!==rc; }
  ev.forEach(function(e){ if(e.e==="reveal"&&e.w===0) rev=e; if(e.e==="raceDone") done=e; if(e.e==="roundDone") ui.pendRound=e; if(e.e==="seasonOver") ui.pendSeason=e;
    if(e.e==="out"){ logLine(whoList(e.seats)+(e.seats.length>1?" are":" is")+" out of cards."); }
    if(e.e==="crash"&&e.kind==="out"){ ui.twMark={fight:[e.s],until:Date.now()+2500}; } });
  if(rev) rev.cards.forEach(function(x){ ui.lastCards[x.s]=x.c; });
  /* fix19: no war lines in the log (no card talk) */
  ui.order=RC.standings(rc).map(function(r){ return r.s; });
  drawTower(); chips(); syncControls();
  if(rev&&!stale()) await bBoard(rev,ev,stale);
  if(done){
    ui.lastDone=done; try{ if(MX.Show&&MX.Show.prepare) MX.Show.prepare(G); if(MX.ShowUI&&MX.ShowUI.warm) MX.ShowUI.warm(G,race3D()?V3:null); }catch(x){}   /* number 14: the scan for the highlights runs while the riders come in */
    var lastIn=0; rc.tm.r.forEach(function(R){ var t=R.fin?R.fin.t:R.dnf?R.dnf.t:0; if(t>lastIn) lastIn=t; });
    for(var i=0;i<2400;i++){ if(my!==gen) return; if(skipQ) break; var T=track(); if(!T) break; var c=T.tick?T.tick():T.clock(); if(c>=lastIn+600) break; await sleep(Math.min(250,Math.max(30,lastIn+600-c))); }
    if(my!==gen) return;
    for(var k=0;k<640&&race3D()&&V3&&V3.fightBusy&&V3.fightBusy()&&!skipQ;k++){ await sleep(250); if(my!==gen) return; }   /* (number 11: a fight after the flag is seen whole before the ruling and the show) */
    if(MX.RoughUI&&!skipQ&&done.rough){ try{ await MX.RoughUI.rulings(done,G,banner); }catch(x){} if(my!==gen) return; }   /* (number 10: the officials' ruling in the race's graphics) */
    afterBatch(); drive();
  }
}
/* the person's battle of the last beat, as the card window and the chip show it: me (the person, or the race leader when nobody of this device rides),
   his card c; other = the table's winner when he lost it, the best card he beat when he won it, the rider he chased; kind: table | war | chase | lead | alone | dead */
function bBattle(){
  var rc=ui.rc, L0=rc.lastLap||{}, C=L0.c||{}, h=focusHuman(), has=function(s){ return s!=null&&s>=0&&C[s]!=null; };
  var me=has(h)?h:(ui.order.length&&has(ui.order[0])?ui.order[0]:-1); if(me<0) for(var k in C){ me=+k; break; }
  var tab=null, ti=-1; (L0.tabs||[]).forEach(function(t,i){ if(t.s.indexOf(me)>=0){ tab=t; ti=i; } });
  var ch=L0.ch?L0.ch[me]:null, x={rc:rc,b:L0.b,me:me,c:has(me)?C[me]:null,other:null,oc:null,lab:"",slab:"",won:false,even:false,kind:"alone",tab:tab,ti:ti};
  if(tab&&!tab.alone){
    if(tab.win===me){ var bo=-1; tab.s.forEach(function(y){ if(y!==me&&has(y)&&(bo<0||RC.val(rc,C[y])>RC.val(rc,C[bo]))) bo=y; }); x.other=bo>=0?bo:null; x.lab="Beaten"; x.slab="Beat"; x.won=true; x.kind="table"; }
    else if(tab.win>=0){ x.other=tab.win; x.lab="Takes the table"; x.slab="Top"; x.kind="table"; }
    else x.kind="dead";
    if(tab.war>0) x.kind="war";
  } else if(ch!=null&&has(ch)){ x.other=ch; x.lab="Chasing"; x.slab="Chase"; x.kind="chase"; var dv=RC.val(rc,x.c)-RC.val(rc,C[ch]); x.won=dv>0; x.even=dv===0; }
  else x.kind=me===ui.order[0]?"lead":"alone";
  if(x.other!=null) x.oc=C[x.other];
  return x;
}
/* the card window's two slots for a beat's battle (anim: the cards flip; a promise) */
function bSlots(x,anim){
  var h=focusHuman(), me=x.me, ps=[];
  warWin(false); setOne(false);
  $("warRow").innerHTML=""; pipNote(null); $("youSlot").hidden=false; $("topSlot").hidden=false;
  if(h>=0&&me===h) lab($("youLab"),G.humans.length>1?"Card of":"Your card",G.humans.length>1?"Card":"You"); else lab($("youLab"),"Race leader","Leader");
  $("youWho").innerHTML=me>=0?whoHTML(me):""; $("youCard").classList.remove("is-win"); $("topCard").classList.remove("is-win");
  var fm=fastB()?flipMs():sp(300);   /* (fast hands: the flip is 0.25 to 0.4 s, whatever the Game speed) */
  if(anim) ps.push(flipCard($("youCard"),x.c,fm)); else setCard($("youCard"),x.c,x.c!=null);
  if(x.other!=null){ lab($("topLab"),x.lab,x.slab); $("topWho").innerHTML=whoHTML(x.other); if(anim) ps.push(flipCard($("topCard"),x.oc,fm)); else setCard($("topCard"),x.oc,x.oc!=null); }
  else { setCard($("topCard"),null,false); $("topWho").innerHTML=""; lab($("topLab"),x.kind==="lead"?"Leading":x.kind==="dead"?"Dead heat":"On his own",x.kind==="lead"?"Lead":x.kind==="dead"?"Tie":"Alone"); }
  $("midBig").textContent=x.b===1?"Gate":"Beat"; $("midSmall").textContent=x.b===1?"the drop":String(x.b);
  placeMid();
  return Promise.all(ps);
}
function bMarks(x){ if(x.won) $("youCard").classList.add("is-win"); else if(x.other!=null&&!x.even&&x.kind!=="dead") $("topCard").classList.add("is-win"); bHandMid(x); }
/* YOU vs the TOP CARD (brief-47 D, the same words as the Party phone: race.js handView): the card window's middle says WIN / LOSE / WAR (tied for the top card) and
   the stack before -> after; it stays until the next hand; a war elsewhere is one line under it */
function bHandWords(hv){
  if(hv&&hv.none){ var why=hv.why==="flag"?"the flag has fallen: the stacks are final, most cards wins":hv.why==="finished"?"you have taken the flag: no more cards":hv.why==="crash"?"you crashed out: no more cards":hv.why==="cards"?"you are out of cards":hv.why==="down"?"you are down: no card this hand, back on the bike soon":"no card this hand"; return {big:"NO CARD",small:why}; }   /* (a hand with no card still says why) */
  if(!hv) return null;
  var d=hv.after-hv.before, st=hv.before+" \u2192 "+hv.after+(d?" ("+(d>0?"+":"")+d+")":"");
  if(hv.war>0) return {big:"WAR",small:(hv.tied?"tied \u2192 war: ":"war: ")+(hv.res==="win"?"you won it, ":"you lost it, ")+st};
  if(hv.res==="win") return {big:"WIN",small:"you beat the top card \u00B7 "+st};
  if(hv.res==="lose") return {big:"LOSE",small:"the top card takes it \u00B7 "+st};
  if(hv.res==="tie") return {big:"DEAD HEAT",small:"nobody takes the pot \u00B7 "+st};
  return {big:"ALONE",small:"your card goes back \u00B7 "+st};
}
/* [handres] THE HAND-RESULT CARD (the CEO, 2026-12-21: "Also show my card vs the top card every time and say win or loss or if I'm part of a war."): a compact
   card at a fixed place over the race (bottom-left: the hero chase keeps the rider in the right third, the camera button is top-left and the cards window
   top-right or, on the TV, bottom-left beside it) with the PERSON'S card, the TOP card, ONE big word (WIN green, LOSE red, WAR amber; DEAD HEAT / ALONE / NO CARD
   as before) and his stack before -> after. Drawn for EVERY hand from race.js handView (the same words and numbers as the Party phone and TV); it stays until
   the next hand, a slow hand hides it while the cards turn (never last hand's cards beside this hand's result), a war says WAR while it is fought and who won it
   after, a war between others is one line, and it makes no sound. It is about the person (the rider of this device), the race leader only where nobody rides. */
function handResSeat(x){ var h=focusHuman(); return h>=0?h:(x&&x.me!=null&&x.me>=0?x.me:-1); }
function handResHide(){ var el=$("handRes"); if(!el) return; el.hidden=true; ui.hres=null; }
function handResReset(){ var el=$("handRes"); if(!el) return; el.hidden=true; el.innerHTML=""; el.className="mx-hres"; el.removeAttribute("data-b"); ui.hres=null; }
function handResCardName(id){ if(id==null) return ""; var c=A.info(id); return c.r===15?"a Joker":A.rankLabel(c.r).replace("A","Ace").replace("K","King").replace("Q","Queen").replace(/^J$/,"Jack")+" of "+({S:"spades",H:"hearts",D:"diamonds",C:"clubs"}[c.s]||""); }
function handResWarName(n){ return n>1?(n===2?"Double war":n===3?"Triple war":"War x"+n):"War"; }
function handResShow(x,live){
  var el=$("handRes"), rc=(x&&x.rc)||ui.rc; if(!el||!rc||!G||!RC.handView||rc.phase==="gate") return;
  var s=handResSeat(x); if(s==null||s<0){ handResHide(); return; }
  var hv=null; try{ hv=RC.handView(rc,s); }catch(e){ hv=null; } if(!hv){ handResHide(); return; }
  var w=bHandWords(hv); if(!w){ handResHide(); return; }
  function mini(id,cls,lab){ return id!=null?'<span class="mx-tw__c mx-hres__c '+(A.chipRed(id)?"is-red ":"")+cls+'" aria-label="'+esc(lab)+'">'+A.chip(id)+"</span>":'<span class="mx-tw__c mx-hres__c is-none '+cls+'" aria-hidden="true"></span>'; }
  var multi=G.humans.length>1, you=multi?(shortOf(s)||"Card"):"You";
  var kind=hv.none?"none":hv.war>0?"war":hv.res==="win"?"win":hv.res==="lose"?"lose":hv.res==="tie"?"tie":"alone";
  var d=hv.after-hv.before, stack=hv.before+" \u2192 "+hv.after+(d?" ("+(d>0?"+":"")+d+")":""), big=w.big, n1="", e1="", top="Top";
  if(kind==="none") n1=w.small;
  else if(kind==="war"){ big="WAR"; n1=live?handResWarName(hv.war)+": tied for the top card":(hv.res==="win"?"You won the war":"You lost the war")+" \u00B7 "+stack; if(multi) n1=n1.replace(/^You (won|lost)/,function(m,v){ return you+" "+v; }); }
  else if(kind==="win") n1="You beat the top card \u00B7 "+stack;
  else if(kind==="lose") n1="The top card takes it \u00B7 "+stack;
  else if(kind==="tie") n1="Nobody takes the pot \u00B7 "+stack;
  else n1="On your own: your card goes back \u00B7 "+stack;
  if(multi&&(kind==="win"||kind==="lose")) n1=n1.replace(/^You beat/,you+" beat");
  if(hv.topS!=null&&hv.topS>=0&&hv.top!=null&&kind!=="alone") top="Top \u00B7 "+(shortOf(hv.topS)||"");
  if(hv.elsewhere&&!(hv.war>0)) e1="War at the front: "+hv.elsewhere.seats.map(nm).join(" vs ");
  if(multi){ var o=[]; raceHumans().forEach(function(q){ if(q===s) return; var hq=null; try{ hq=RC.handView(rc,q); }catch(e){} var wq=hq?bHandWords(hq):null; if(wq) o.push((shortOf(q)||"Card")+" "+wq.big); }); if(o.length) e1=(e1?e1+" \u00B7 ":"")+o.join(" \u00B7 "); }
  var html='<span class="mx-hres__l mx-hres__l--y">'+esc(you)+'</span><span class="mx-hres__l mx-hres__l--t">'+esc(top)+"</span>"+
    mini(hv.c,"mx-hres__c--y"+(kind==="win"?" is-top":""),"Your card")+'<b class="mx-hres__w'+(big.length>5?" is-long":"")+'">'+esc(big)+"</b>"+mini(kind==="alone"||kind==="none"?null:hv.top,"mx-hres__c--t"+(kind==="lose"?" is-top":""),"The top card")+
    '<span class="mx-hres__n">'+esc(n1)+"</span>"+(e1?'<span class="mx-hres__e">'+esc(e1)+"</span>":"");
  var aria=(kind==="none"?big+": "+n1:big+". Your card "+handResCardName(hv.c)+(hv.top!=null&&kind!=="alone"?", the top card "+handResCardName(hv.top):"")+". "+n1)+(e1?". "+e1:"");
  var isNew=!ui.hres||ui.hres.b!==hv.b||ui.hres.s!==s;
  if(el.innerHTML!==html) el.innerHTML=html;
  el.className="mx-hres is-"+kind+(live?" is-live":""); el.hidden=false; el.setAttribute("data-b",String(hv.b)); el.setAttribute("aria-label",aria);
  ui.hres={b:hv.b,s:s,kind:kind,big:big,c:hv.c,top:kind==="alone"||kind==="none"?null:hv.top,before:hv.before,after:hv.after,live:!!live,n:n1,e:e1,text:el.textContent.replace(/\s+/g," ").trim()};
  if(isNew&&!fastB()&&!reduced()&&el.animate) try{ el.animate([{transform:"scale(.94)",opacity:.6},{transform:"scale(1)",opacity:1}],{duration:sp(180),easing:"ease-out"}); }catch(e){}
}
function bHandMid(x){
  if(x&&x.rc&&RC.handView) handResShow(x,false);   /* [handres] the hand-result card, the person's own hand (not the race leader's) */
  if(!x||x.me==null||x.me<0||!x.rc||!RC.handView) return;
  var hv=RC.handView(x.rc,x.me), w=bHandWords(hv); if(!w) return;
  $("midBig").textContent=w.big; $("midSmall").textContent=w.small+(hv.elsewhere&&!hv.war?" \u00B7 war at the front: "+hv.elsewhere.seats.map(nm).join(" vs "):"");
  ui.bHand={b:hv.b,me:x.me,big:w.big,small:$("midSmall").textContent};   /* (what is on show: the tests read it) */
}
/* the last beat drawn again as it stands (renderRace: a resize, the board closing, the drop's show ending): false when there is none yet */
function bRedraw(){ if(!beatRace()||ui.rc.phase==="gate") return false; var x=ui.bChip&&ui.bChip.rc===ui.rc&&ui.bChip.b!=null?ui.bChip:null; if(!x) return false; bSlots(x,false); bMarks(x); drawChip(); return true; }
/* the resting cards chip of a beat race (a phone over the 3D race; drawChip): at the gate "Cards · every 10 seconds"; then the person's battle of the last
   beat (his card and the card that beat him, that he beat, or that he chased: the winning card ringed), or his card once it is in for the coming beat */
function bChipDraw(el){
  if(!beatRace()) return false;
  var rc=ui.rc, x=ui.bChip&&ui.bChip.rc===rc?ui.bChip:null, html;
  function mini(id,cls){ return id!=null?'<span class="mx-tw__c'+(A.chipRed(id)?" is-red":"")+(cls?" "+cls:"")+'">'+A.chip(id)+"</span>":'<span class="mx-tw__c is-none"></span>'; }
  var who=function(s){ return s>=0&&isHumanId(seatId(s))?(G.humans.length>1?esc(shortOf(s)):"You"):"Leader"; };
  if(rc.phase==="gate"||!x||x.me==null||x.me<0) html='<span class="mx-tchip__l">Cards</span><span class="mx-tchip__n">'+handWord()+'</span>';
  else if(x.locked!=null) html='<span class="mx-tchip__l">'+who(x.lockS)+'</span>'+mini(x.locked)+'<span class="mx-tchip__w">Card in</span>';
  else if(x.other==null) html='<span class="mx-tchip__l">'+who(x.me)+'</span>'+mini(x.c,x.kind==="lead"?"is-top":"")+'<span class="mx-tchip__w">'+(x.kind==="lead"?"Leading":x.kind==="dead"?"Dead heat":"Alone")+"</span>";
  else html='<span class="mx-tchip__l">'+who(x.me)+'</span>'+mini(x.c,x.won?"is-top":"")+'<span class="mx-tchip__sep" aria-hidden="true"></span><span class="mx-tchip__l">'+esc(x.kind==="war"?"War":x.slab)+'</span>'+mini(x.oc,!x.won&&!x.even?"is-top":"")+'<span class="mx-tchip__n">'+esc(shortOf(x.other))+"</span>"+(function(){ var hw=MX.Beat&&RC.handView?bHandWords(RC.handView(rc,x.me)):null; return hw?'<span class="mx-tchip__w">'+esc(hw.big)+"</span>":""; })();
  if(el.innerHTML!==html) el.innerHTML=html;
  var b=$("pipBtn"); if(b&&!pipBig()) b.setAttribute("aria-label","Cards: "+el.textContent.replace(/\s+/g," ").trim()+". Show the cards bigger");
  return true;
}
async function bBoard(rev,ev,stale){
  var x=bBattle(), tab=x.tab, ti=x.ti; ui.bChip=x;
  drawChip();
  /* (quiet: no card sound every hand) */
  var sl=bSlots(x,true); if(fastB()) bHandMid(x); else handResHide();   /* [handres] a slow hand: last hand's result goes while the cards turn */   /* (fast hands: the words are up as the cards turn: the next hand may come before the flip is over) */
  await sl; if(stale()) return;
  if(fastB()&&x.kind==="war"&&tab){   /* fast hands: a war is one line in the middle of the window (WAR, who won, the stack) and a cannon; no staged war (the next hand is 1.25 s away) */
    if(Date.now()-(ui.wSfxT|0)>2500){ ui.wSfxT=Date.now(); Sound.sfx("cannon"); }
    ev.forEach(function(e){ if(e.e==="crash"&&e.tab===ti){ var Rc=G.riders[seatId(e.s)]; logLine("Crash! #"+Rc.plate+" "+Rc.name+(e.kind==="out"?" is out of the race.":" goes down and remounts.")); } });
    bMarks(x);
  } else if(x.kind==="war"&&tab){
    if(restable()) pipOpen();   /* a war at the person's table (or the leader's): the resting chip opens to the window for it */
    handResShow(x,true);   /* [handres] WAR while it is fought (then the result below) */
    var wev=ev.filter(function(e){ return e.tab===ti&&(e.e==="war"||(e.e==="reveal"&&e.w>0)||e.e==="win"||e.e==="crash"); });
    for(var i=0;i<wev.length;i++){ var e=wev[i]; if(stale()) return;
      if(e.e==="war"){ if(race3D()) V3.hold({war:e.seats}); Sound.sfx("cannon"); flash(); drawWar(e.seats,null,true); renderTower({fight:e.seats}); await pipNote(e.n===1?"War!":e.n===2?"Double war!|the loser crashes and remounts":e.n===3?"Triple war!|the loser crashes out":warWordP(e.n)+"!|the loser crashes out",dl(e.n>1?520:420),e.n>1); }
      else if(e.e==="reveal"){ var cols=$("warRow").querySelectorAll(".mx-fight");
        for(var d=0;d<3;d++){ var any=false; e.cards.forEach(function(x){ var col=colOf(cols,x.s); if(col&&d<x.down){ addBack(col,d); any=true; } }); if(any){ await sleep(sp(110)); if(stale()) return; } }
        var steps=[]; e.cards.forEach(function(x){ ui.lastCards[x.s]=x.c; var col=colOf(cols,x.s); if(col&&!x.held) steps.push(flipTop(col,x.c,sp(360))); }); await Promise.all(steps); }
      else if(e.e==="win"){ var col=colOf($("warRow").querySelectorAll(".mx-fight"),e.s); if(col) col.classList.add("is-win"); var bl=null; try{ bl=BR.react(G,e); }catch(x){} logLine(bl||nm(e.s)+" wins the war and "+plural(e.n,"card")+"."); }
      else if(e.e==="crash"){ var Rc=G.riders[seatId(e.s)]; logLine("Crash! #"+Rc.plate+" "+Rc.name+(e.kind==="out"?" is out of the race.":" goes down and remounts.")); }
    }
    if(race3D()) V3.hold(null);
    if(restable()) pipRestSoon(dl(2200));
    drawChip(); bHandMid(x);
  } else { bMarks(x); }
}
/* the flag on show for a beat race picked up again: the model's own white / checkered flag at the race clock */
function bFlagNow(rc){ var T=track(), ct=T?T.clock():0, tm=rc.tm; return tm.flag!=null&&ct>=tm.flag?"checkered":tm.white!=null&&ct>=tm.white?"white":null; }
/* the results: "You flipped 64 of 71 cards yourself" (a beat race; the gate's card turns with the drop and is not counted) */
function bFlipsChip(L,simmed){ return ""; /* fix19: no "you flipped N of M cards" chip */
  if(simmed||!L||!L.flips||(ui.rc&&ui.rc.tm&&MX.Beat.fast(ui.rc.tm))) return ""; var me=G.humans, out=[]; me.forEach(function(id){ var f=L.flips[id]; if(!f) return; var tot=(f.own|0)+(f.auto|0); if(!tot) return; out.push(me.length>1?G.riders[id].name+" flipped "+f.own+" of "+tot+" cards":"You flipped "+f.own+" of "+tot+" cards yourself"); }); return out.map(function(t){ return '<span class="mx-chip">'+esc(t)+"</span>"; }).join(""); }
/* the battle board's line for a beat: its tables, chases, wars and crashes */
function bBoardLine(L){ if(!L) return ""; var nt=L.tabs?L.tabs.filter(function(t){ return !t.alone; }).length:(L.t|0), nw=L.tabs?L.tabs.filter(function(t){ return t.war>0; }).length:(L.w|0), nc=Array.isArray(L.cr)?L.cr.length:(L.cr|0), nch=L.ch&&typeof L.ch==="object"?Object.keys(L.ch).length:(L.ch|0);
  return "Battle "+L.b+" · "+plural(nt,"table")+(nch?" · "+plural(nch,"chase"):"")+(nw?" · "+plural(nw,"war"):"")+(nc?" · "+(nc>1?nc+" crashes":"a crash")+", yellow flag":""); }
/* the race clock's own moments of a beat race (track.js): the timed race's boards, the white and checkered flags at the leader's / winner's line, the
   gate-drop pile-up as the bikes go down, and the announcers fed as the picture shows it (the bridge) */
function beatTrackEvent(e){
  var rc=ui.rc; if(!beatRace()) return;
  bInit();
  var T=MX.Time, me=function(s){ return isHumanId(seatId(s)); }, T2=track();
  switch(e.e){
    case "timeup": logLine(T.eventLine(rc,e,nameOfSeat,me)); var tmBn=MX.Beat&&MX.Beat.timeBanner?MX.Beat.timeBanner(rc,e):["Time's up!",""]; banner(tmBn[0],tmBn[1],dl(1300),"is-calm"); chips(); break;
    case "twotogo": logLine(T.eventLine(rc,e,nameOfSeat,me)); banner("2 laps to go","",dl(1100),"is-calm"); chips(); break;
    case "lastlap": if(T2) T2.setFlag("white"); if(race3D()) try{ V3.setFlag("white"); }catch(x){} Sound.sfx("bell"); logLine("White flag: last lap!"); banner("White flag","Last lap",dl(1100),"is-calm is-white",false,true); chips(); break;
    case "flagfall": {
      if(T2) T2.setFlag("checkered"); if(race3D()){ try{ V3.setFlag("checkered"); }catch(x){} } else annShown("checkered",{s:e.s});   /* (3D: the view calls it as the winner crosses the line) */
      annFeed(ui.bb.flag(rc,e.t));
      var w=e.s, hw=w>=0&&me(w); bcFlag(hw?"win":"conquer"); logLine(T.eventLine(rc,e,nameOfSeat,me)); ui.flagged=true;   /* ([bcast] the checkered fanfare on a Main or the round's last race) */
      if(w>=0) banner("Checkered flag",youVerb(MX.Beat.flagText(rc,w,nm(w))),dl(1500),"is-flag",true); chips(); renderTower({win:w}); syncControls(); break; }
    case "down": {
      annFeed(ui.bb.down(rc,e.s));
      if(rc.pile&&rc.pile.indexOf(e.s)>=0&&e.k===1&&e.t<MX.Beat.w1Of(rc.tm)){ var R=G.riders[seatId(e.s)]; if(!ui.pileSaid||ui.pileSaid!==rc){ ui.pileSaid=rc; var all=rc.pile.map(function(x){ var Rx=G.riders[seatId(x)]; return "#"+Rx.plate+" "+Rx.name; });
        banner("Trouble in turn one!",(all.length>2?all.length+" riders":listNames(all))+(all.length>1?" are":" is")+" down in the pack",dl(1500),"is-yellow"); logLine("Trouble in turn one: "+listNames(all)+" down in the pack."); } }
      break; }
    case "pass": if(e.pos===1&&!e.crash) annFeed(ui.bb.lead(rc,e.a,e.d)); break;
  }
}
/* the leader starts lap k (track.js "lap"): the lap counter, and the announcers hear a new lap (the white flag comes from the model's own board) */
function beatLap(k){ var rc=ui.rc; if(!rc) return; bInit(); if(k>ui.lap||rc.over) ui.lap=k; chips(); annFeed(ui.bb.lap(rc,k)); }
/* the chips over the track: the race clock head ("12:40 + 1 lap", "Time's up · 1 lap to go", "Last lap"), the holeshot, the yellow flag, the field */
function lenWords(){ var rc=ui.rc; if(!rc) return ""; return rc.tm&&rc.tm.fmt?rc.tm.fmt.min+" min + "+plural(rc.tm.fmt.plus,"lap"):plural(rc.o.len,"lap"); }
function beatChips(){
  if(!beatRace()) return false; var rc=ui.rc, T=track(), ct=T?T.clock():0;
  var head=rc.phase==="gate"?"On the gate · "+(rc.tm.fmt?rc.tm.fmt.min+" min + "+plural(rc.tm.fmt.plus,"lap"):plural(rc.tm.L,"lap")):rc.over&&!ui.flagged?"Checkered flag":MX.Beat.clockHead(rc,ct), last=/^Last lap/.test(head), ck=/^Checkered/.test(head);
  var html=(ck?A.flag():last?A.wflag():"")+esc(head);
  hudHeadSet(head,!rc.over&&rc.phase!=="gate"&&!!(T&&T.yellowOn&&T.yellowOn()));
  if($("lapChip").getAttribute("data-h")!==head){ $("lapChip").setAttribute("data-h",head); $("lapChip").innerHTML=html; }
  $("lapChip").classList.toggle("is-white",last);
  $("hsChip").innerHTML=ui.hs!=null?"Holeshot: "+esc(G.riders[seatId(ui.hs)].name):"";
  var yon=!rc.over&&rc.phase!=="gate"&&!!(T&&T.yellowOn&&T.yellowOn());
  $("yelChip").innerHTML=yon?A.yflag()+"Yellow flag":""; $("yelChip").classList.toggle("is-yellow",!!yon);
  $("fieldChip").textContent=fieldWords();
  return true;
}
/* the tower of a beat race: the clock head, the rider the person chases outlined (his chase this beat) */
function beatTower(rows){
  if(!beatRace()) return; var rc=ui.rc, h=focusHuman(), L0=rc.lastLap, tgt=h>=0&&L0&&L0.ch?L0.ch[h]:null;
  Object.keys(TW.els).forEach(function(k){ var e=TW.els[k]; if(e&&e.li) e.li.classList.toggle("is-chase",+k===tgt); });
  var T=track(), head=rc.phase==="gate"?"on the gate":MX.Beat.clockHead(rc,T?T.clock():0);
  var sub=rows.length+" riders · "+head;
  if($("towerSub").textContent!==sub) $("towerSub").textContent=sub;
  beatChips();
}
/* the YOU card of a beat race: the beat line (what his last battle was worth), the AUTO chip, the gate's rule */
function beatYou(rows){
  if(!beatRace()) return; var rc=ui.rc, hs=raceHumans(); if(!hs.length) return;
  var s=focusHuman(); if(hs.indexOf(s)<0) s=hs[0];
  var tagEl=$("youTag"), chip=$("youAuto");
  if(!chip&&tagEl){ chip=document.createElement("span"); chip.id="youAuto"; chip.className="mx-autochip"; chip.textContent="AUTO"; tagEl.parentNode.insertBefore(chip,tagEl.nextSibling); }
  if(chip) chip.hidden=!autoOf(s)||rc.over;
  var pre=rc.phase==="gate"||rc.tm.k===0, line=null;
  if(pre){ var ctB=cutNow(); line=(ctB&&ctB.rule?ctB.rule+". ":"")+(MX.Time.rulesBeat?MX.Time.rulesBeat(rc.tm):MX.Time.RULES_BEAT); }   /* (brief-47 F1: the advance rule in one line at the gate) */
  else if(ui.you[s]&&ui.you[s].s===s&&ui.youAt&&Date.now()-ui.youAt<6000*speedFactor()) line=null;   /* (his lap just ended: the lap's own line for a few seconds, then the beat line again) */
  else { var bl=MX.Beat.beatLine(rc,s,nameOfSeat), ct=bClock(), dl=bDownLeft(s,ct);
    if(dl>0&&!(rc.pile&&rc.pile.indexOf(s)>=0&&rc.tm.r[s].hold.length===1&&rc.tm.r[s].hold[0][0]<MX.Beat.w1Of(rc.tm))) { var wn=MX.Causes&&MX.Beat.whyNow?MX.Causes.now(rc,s,ct):null, wb=wn?MX.Causes.brief(wn.why,wn.o>=0?nameOfSeat(wn.o):""):""; line="Down: "+(wb?wb+". Back":"back")+" on the bike in "+dl+" s"; }
    else if(dl>0) line="Down in the pack off the gate · back on the bike in "+dl+" s";
    else if(bl&&(bl.kind==="D"||bl.kind==="P")) line="Back on the bike: race on";
    else if(bl) line=bl.text; }
  if(pre) $("youGap").textContent=cfg.auto?"Auto: the gate drops by itself":"the gate drops on your tap";
  if(line!=null){ line=noCards(line); if($("youLine").textContent!==line) $("youLine").textContent=line; }
}
function beatCss(){
  if($("mxbeat-css")) return;
  var st=document.createElement("style"); st.id="mxbeat-css";
  st.textContent=[".mx-shot{display:none;position:relative;place-items:center;flex:none;width:2.15em;height:2.15em;margin-right:.1em}",
    ".mx-ring>.mx-shot{display:inline-grid}",
    ".mx-shot::before{content:'';position:absolute;inset:0;border-radius:50%;background:conic-gradient(var(--shot-c,#2b2010) calc(var(--ring,1) * 1turn),rgba(43,32,16,.2) 0);-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - .24em),#000 calc(100% - .23em));mask:radial-gradient(farthest-side,transparent calc(100% - .24em),#000 calc(100% - .23em))}",
    ".mx-shot b{position:relative;font:800 .82em/1 var(--font-ui);font-variant-numeric:tabular-nums;color:var(--shot-c,#2b2010)}",
    ".mx-ring.is-low>.mx-shot{--shot-c:#a3200f}",
    "#flipBtn.is-stack{flex-direction:column;gap:.12rem;padding-block:.35rem;white-space:normal}#flipBtn.is-stack .bg-btn__label{font-size:var(--fs-md)}",
    ".mx-bchips{display:flex;flex-wrap:wrap;gap:.5rem;flex:1 1 100%}",
    ".mx-bchip{flex:1 1 9rem;min-height:3.25rem;gap:.45rem;white-space:normal}.mx-bchip__w{display:flex;flex-direction:column;gap:.1rem;min-width:0}.mx-bchip__n{font-size:var(--fs-sm)}.mx-bchip__t{font-size:var(--fs-xs);opacity:.9}",
    ".mx-bchip.is-auto{background:var(--ink-3);color:var(--text-1);box-shadow:inset 0 0 0 1.5px var(--gold-300)}",
    ".mx-autochip{display:inline-flex;align-items:center;margin-left:.4rem;padding:.05rem .45rem;border-radius:999px;font:800 var(--fs-micro)/1.3 var(--font-ui);letter-spacing:.08em;color:#1d1a24;background:#f0d48a}",
    ".mx-tw li.is-chase{box-shadow:inset 0 0 0 2px rgba(240,212,138,.6)}"].join("\n");
  document.head.appendChild(st);
}
beatCss();
(function(){ var d=$("autoRow")&&$("autoRow").querySelector(".bg-row__desc"); if(d) d.textContent=MX.Beat&&MX.Beat.HAND_MS<5000?"The gate drops by itself, so you only watch. Switch it off to drop the gate yourself.":"Your turn plays by itself every 10 seconds. Off: you tap every 10 seconds, and a missed tap turns Auto back on."; })();
document.addEventListener("visibilitychange",function(){ if(!beatRace()) return; trackShow(); if(!document.hidden) beatDrive(); else { clearTimeout(btimer); btimer=0; } });
/* the Auto switch in a beat race sets every person's Auto from what they have now (one person on Auto by his shot clock: the tap turns it off) */
["autoBtn","autoRow"].forEach(function(id){ $(id).addEventListener("click",function(){ if(bOn()){ var hs=raceHumans(); if(hs.length) cfg.auto=hs.every(autoOf); } },true); $(id).addEventListener("click",function(){ beatAutoAll(cfg.auto); }); });
/* a batch for the booth: a beat race's events through the bridge (lap-shaped until the announcers learn the beats) */
function bFeed(ev){ if(!beatRace()) return ev; bInit(); return ui.bb.beat(ui.rc,ev); }
/* the race clock of a beat race runs while it is on screen and, once the gate has dropped, never waits for the 3D picture (the CEO's addendum) */
/* the race clock has run on screen after the drop (this page): from now on the race never waits for a 3D picture */
function bRanNow(T){ if(T&&T.live&&beatRace()&&ui.rc.phase!=="gate"&&!hold3D()) ui.bRan=ui.rc; }
function bLive(){ if(!beatRace()) return !hold3D(); if(document.hidden) return false; return !hold3D()||(ui.rc.phase!=="gate"&&ui.bRan===ui.rc); }   /* (a race picked up again waits for its picture once, until its clock has run on screen; then never) */

/* ================= the turn: queue the person's flip, pace the field ================= */
function later(my,fn,ms){
  clearTimeout(timer);
  timer=setTimeout(function tick(){
    if(my!==gen||!G) return;
    if(paused()){ timer=setTimeout(tick,250); return; }
    if(busy){ timer=setTimeout(tick,60); return; }
    fn();
  },Math.max(0,ms));
}
/* (2026-12-28) a race picked up again in the middle (Continue): the booth gets an empty batch once, as soon as the picture shows the race, and goes on calling it at once (before: silence until the next lap, up to a minute) */
function annPick(){ var rc=ui.rc, k=G.sid+"|"+G.ri+"|"+G.rkey; if(!rc||rc.over||rc.phase==="gate"||ui.annKey===k||hold3D()) return; ui.annKey=k; annFeed([]); }
function drive(){
  clearTimeout(timer);
  if(G&&ui.view==="race"&&beatRace()&&ui.rc.phase!=="gate"&&!ui.rc.over){ if(!paused()){ annPick(); beatDrive(); } else syncControls(); return; }   /* mxbeat: a beat race after the drop: the beat scheduler (it never waits for a show) */
  if(!G||busy) return;
  if(paused()){ return; }
  if(G.over&&ui.finished!==gen&&!G.race){ if(ui.view==="season") renderSeason(); return; }
  if(ui.view!=="race"){ var mc=mainControl(); if(onTV()&&mc&&!sheetUp()&&(!document.activeElement||document.activeElement===document.body)) focusTV(mc); return; }
  var rc=ui.rc; if(!rc||rc.over){ syncControls(); return; }
  var my=gen, hs=raceHumans();
  syncControls();
  if(rc.phase==="gate"){
    if(flyWait(rc)) return;   /* brief 118: the flight over the place first (it drives on when it is over) */
    if(ui.revWait===my){ intent=0; return; }   /* (brief 91: the engines are revving: the drop is timed (gateRevDrop) and comes once, whatever is touched now) */
    if(annGate(rc,hs)) return;   /* the announcers are on: the booth runs the start procedure (the opening, the 30-second board, sideways) and drops the gate */
    if(race3D()&&V3.revState&&V3.revState().on) intent=1;   /* (the announcers were switched Off in the middle of the booth's own revs: the drop had been asked for) */
    if(hold3D()) return;   /* the 3D picture loads or warms: the gate waits for it (released3D drives on; a tap meanwhile is kept: intent) */
    var gw=gateWait3D(); if(gw>0&&(intent||!hs.length||cfg.auto)){ later(my,drive,gw+20); return; }   /* (the riders seen at the gate a moment first) */
    if(hs.length&&!cfg.auto){ if(intent){ intent=0; if(!gateRevDrop(my,function(){ act({t:"drop"}); })) act({t:"drop"}); } else focusTV($("flipBtn")); return; }
    later(my,function(){ if(hold3D()||gateWait3D()>0){ drive(); return; } if(!gateRevDrop(my,function(){ act({t:"drop"}); })) act({t:"drop"}); },dl(hs.length?900:1300)); return;
  }
  if(hold3D()) return;   /* a race picked up again or a new 3D picture mid-race: no lap's cards turn until the picture shows the race (released3D drives on) */
  /* mxcrash: riding, a lap's cards turn as the leader STARTS that lap (T.ready), and the field rides the result round it; a person's flip
     pressed early waits for the line ("your card is in"); a war plays on in the same lap. Reduced motion: v2's pace. */
  var need=RC.need(rc), T=rc.phase==="flip"?timedT():null, mm=!!(T&&T.model&&T.model()), rdy=lapWait(T), clk=!T&&rdy>0, lead=T?Math.round(Math.min(lapMs()*0.03,1500)):0;
  /* mxtime: the next lap's cards turn a moment BEFORE the leader's line, so the race clock never has to wait for them; a person we are waiting for holds it (it eases to a stop).
     The 3D race: a few seconds before the line (a war's cards take that long to play), and the clock always eases into a wait (the bikes never stop dead) */
  var LEAD=mm&&race3D()?Math.max(1500,dl(6000)):350;
  if(mm){ lead=0; if(rdy>0) rdy=Math.max(0,rdy-LEAD); }
  if(T&&T.setWait) T.setWait(mm&&(race3D()||need.length>0&&!intent&&!cfg.auto));
  function lapWaitE(){ var r=lapWait(T); return mm&&r>0?Math.max(0,r-LEAD):r; }
  if(need.length){
    if(intent){
      if((T||clk)&&need.length===1&&rdy>0){ ui.queued=true; syncControls(); later(my,drive,rdy+lead); return; }
      ui.queued=false; intent=0; act({t:"flip",s:need[0]}); return;
    }
    if(cfg.auto){ later(my,function(){ var r=lapWaitE(); if(r>0){ drive(); return; } act({t:"flipAll"}); },(T||clk)?Math.max(rdy+lead,dl(200)):dl(rc.phase==="war"?380:520)); return; }
    focusTV($("flipBtn"));
    return;
  }
  var wait=rc.phase==="war"?dl(420):Math.max(200,Math.round(BR.pace(G,cfg.speed)*(hs.length?0.6:1)));
  if(T||clk) wait=Math.max(rdy+lead,dl(200));
  later(my,function(){ var r=lapWaitE(); if(r>0){ drive(); return; } act({t:"step"}); },wait);
}
/* one move (or the field's step): apply it, save, then play its events in order; the next move waits for the table */
function act(m){
  if(!G||busy||!ui.rc||ui.rc.over) return false;
  var rc=ui.rc, ev=[], pre=rc.r.map(function(p){ return p.pk.length; });
  ui.lap=rc.battle+1;
  if(m.t==="step"){ ev=S.step(G); }
  else if(m.t==="flipAll"){ RC.need(rc).slice().forEach(function(s){ var r=S.apply(G,{t:"flip",s:s}); if(r.ok) ev=ev.concat(r.ev); }); }
  else { var r=S.apply(G,m); if(!r.ok){ syncControls(); setTimeout(drive,0); return false; } ev=r.ev; }
  try{ BR.observe(G,ev); }catch(e){}
  captureFacts();   /* mxtime: this lap's cards, for the YOU readout */
  annFeed(bFeed(ev));   /* the booth hears the SAME events the page now plays (the commentator reads G after the batch) */
  save();
  var cut=null;
  if(beatRace()){ var Tg=track(), sg=ui.bshow|0; if(m.t==="drop"){ ui.bRan=rc; if(Tg&&Tg.phase==="gate"){ Tg.gate(false); Tg.lap(0,rc.o.len); } cut=function(){ return (ui.bshow|0)!==sg; }; } beatDrive(); }   /* mxbeat: the riders leave AS the gate drops and the shot clock runs from the drop (the scheduler never waits for the drop's show; the first beat's show cuts it) */
  var my=gen; busy=true; disp={cnt:pre}; syncControls();
  playBatch(my,ev,cut).then(null,function(e){ try{ console.warn("mxwar: animation",e); }catch(x){} }).then(function(){
    if(my!==gen) return;
    busy=false;
    if(skipQ){ skipQ=false; if(ui.rc&&!ui.rc.over&&!G.over){ disp=null; simNow(); return; } }
    if(ui.rc&&!ui.rc.over){ disp=null; if(cut&&cut()){ renderTower(null); syncControls(); } else renderRace(); }
    afterBatch();
    drive();
  });
  return true;
}
/* while the Menu is open the show holds (between events and inside a war) */
async function hold(my){ while(my===gen&&setupShown()) await sleep(200); }
async function playBatch(my,evs,cut){
  for(var i=0;i<evs.length;i++){ if(my!==gen) return; if(cut&&cut()) return; await hold(my); await animEvent(my,evs[i]); }   /* (cut: a beat race's drop show ends where the first beat's show begins) */
}
function nm(s){ return G.riders[seatId(s)].name; }
function whoList(seats){ return seats.length<=3?listNames(seats.map(nm)):seats.length+" riders"; }
async function animEvent(my,e){
  var rc=ui.rc;
  if(!rc) return;   /* the race was simmed under the show: nothing left to draw */
  switch(e.e){
    case "gate": {
      if(race3D()){ Sound.sfx("jail"); logLine("The gate drops!"); $("gate").style.display="none"; ui.lap=1; chips(); var T7=track(); if(T7){ T7.gate(false); T7.lap(0,rc.o.len); } try{ await V3.drop(); }catch(x){} return; }   /* 3D: the pads fall (the 2D track keeps the clock) */
      Sound.sfx("jail"); logLine("The gate drops!");
      var gt=$("gate"), du=$("dust");
      if(beatRace()){ var Tb=track(); if(Tb){ Tb.gate(false); Tb.lap(0,rc.o.len); } }   /* mxbeat: the riders leave as the gate drops (the CEO's addendum) */
      if(!reduced()&&gt.animate){
        try{ gt.animate([{transform:"rotate(0deg)"},{transform:"rotate(-84deg)"}],{duration:sp(320),easing:"cubic-bezier(.55,0,.85,.35)",fill:"forwards"}); }catch(x){}
        try{ du.animate([{opacity:0,transform:"translateX(0)"},{opacity:.95,offset:.3},{opacity:0,transform:"translateX(30%)"}],{duration:sp(900),easing:"ease-out"}); }catch(x){}
        await sleep(sp(340));
      }
      gt.style.display="none";
      ui.lap=1; chips(); var T0=track(); if(T0){ T0.gate(false); T0.lap(0,rc.o.len); }
      await sleep(dl(250));
      return;
    }
    case "acted": { return; }
    case "reveal": {
      if(e.w===0&&race3D()) V3.hold(null);   /* 3D: a new lap's cards (the director's war shot is over) */
      if(e.w===0){
        ui.lapAt=Date.now();   /* mxlaps: this lap's cards turn as it starts (the plain clock under reduced motion counts from here) */
        ui.lapPre=disp.cnt.slice(); ui.lastWin=null; $("warRow").innerHTML=""; pipNote(null); $("youSlot").hidden=false; $("topSlot").hidden=false; $("midNote").hidden=false;
        e.cards.forEach(function(x){ ui.lastCards[x.s]=x.c; disp.cnt[x.s]=Math.max(0,disp.cnt[x.s]-1); });
        /* (quiet) */
        if(restable()) pipOpen();   /* mxfix1: the resting chip opens for the lap's reveal (it rests again a moment after the cards have turned) */
        setOne(false); warWin(false);
        var h=focusHuman(), left=h>=0&&ui.lastCards[h]!=null?h:null, ls;
        $("midBig").textContent="Lap "+Math.min(ui.lap,rc.o.len); $("midSmall").textContent="of "+rc.o.len;
        var best=bestOf(e.cards), ps=[];
        if(left!=null){ ls=left; $("youWho").innerHTML=whoHTML(left); leftLab(h); ps.push(flipCard($("youCard"),ui.lastCards[left],sp(360))); }
        else { var L0=ui.order.length?ui.order[0]:e.cards[0].s; ls=L0; lab($("youLab"),"Race leader","Leader"); $("youWho").innerHTML=whoHTML(L0); ps.push(flipCard($("youCard"),ui.lastCards[L0]!=null?ui.lastCards[L0]:null,sp(360))); }
        $("topCard").classList.remove("is-win");
        renderTower(null);
        await Promise.all(ps);
        if(best.length===1&&best[0]===ls&&ui.lastCards[ls]!=null){   /* mxfix1: that card IS the top card: one card, marked, never the same card twice */
          oneCard(left!=null?h:-1); setCard($("topCard"),ui.lastCards[ls],true); $("topWho").innerHTML="";
          var yc=$("youCard"); if(!reduced()&&yc.animate) try{ await yc.animate([{transform:"scale(1)"},{transform:"scale(1.16)",offset:.5},{transform:"scale(1)"}],{duration:sp(420),easing:"ease-in-out"}).finished; }catch(x){}
        }
        else if(best.length===1){ lab($("topLab"),"Top card","Top"); $("topWho").innerHTML=whoHTML(best[0]); await flipCard($("topCard"),ui.lastCards[best[0]],sp(300)); }
        else { lab($("topLab"),"Tie for the top","Tie"); $("topWho").innerHTML='<span class="mx-sn">'+esc(whoList(best))+"</span>"; await flipCard($("topCard"),ui.lastCards[best[0]],sp(300)); }
        await sleep(dl(best.length>1?260:200));
        if(restable()) pipRestSoon(dl(1800));   /* (a war that follows opens it again at once) */
      } else {
        /* a war: each fighter lays its face-down cards, then the 4th turns (the CEO's war: 3 down, the 4th decides) */
        e.cards.forEach(function(x){ disp.cnt[x.s]=Math.max(0,disp.cnt[x.s]-(x.down+(x.held?0:1))); ui.lastCards[x.s]=x.c; });
        var cols=$("warRow").querySelectorAll(".mx-fight"), steps=[];
        for(var d=0;d<3;d++){
          var any=false;
          e.cards.forEach(function(x){ var col=colOf(cols,x.s); if(col&&d<x.down){ addBack(col,d); any=true; } });
          if(any){ await sleep(sp(150)); }
        }
        renderTower({fight:e.cards.map(function(x){ return x.s; })});
        await sleep(dl(220)); await hold(my);
        e.cards.forEach(function(x){ var col=colOf(cols,x.s); if(col&&!x.held) steps.push(flipTop(col,x.c,sp(420))); });
        /* (quiet) */
        await Promise.all(steps);
        await sleep(dl(260));
      }
      return;
    }
    case "war": {
      if(race3D()) V3.hold({war:e.seats});   /* 3D: the director looks at the war's riders while the cards turn */
      if(restable()) pipOpen();   /* mxfix1: the war opens the cards window until its winner is known */
      Sound.sfx("cannon"); flash();
      var tiedR=rc.cur&&e.tied.length?A.info(ui.lastCards[e.tied[0]]).r:0;
      drawWar(e.seats,null,true);
      renderTower({fight:e.seats});
      /* the CEO (20:06): the wars stay in the corner window: its name there (a double war loses = a crash, a triple war = out) */
      if(race3D()) banner(e.n===1?"War!":e.n===2?"Double war!":e.n===3?"Triple war!":warWordP(e.n)+"!",warWorth(e.n),dl(1300),"is-war");
      await pipNote(e.n===1?"War!":e.n===2?"Double war!|the loser crashes and remounts":e.n===3?"Triple war!|the loser crashes out":warWordP(e.n)+"!|the loser crashes out",dl(e.n>1?900:850),e.n>1);
      return;
    }
    case "kitty": { logLine(nm(e.s)+" also takes "+plural(e.n,"left-over card")+"."); return; }
    /* CRASH-CONTRACT.md: a lost double war = down and remount, a lost triple war (or deeper) = out; the yellow flag comes out */
    case "crash": {
      var Rc=G.riders[seatId(e.s)], T5=track();
      if(e.kind==="out") disp.cnt[e.s]=0;
      ui.crashQ=(ui.crashQ||[]).concat([{s:e.s,kind:e.kind,depth:e.depth}]);
      if(modelOn()){ renderTower({fight:[e.s]}); return; }   /* mxtime: the bike goes down on the clock, where the rider is when the lap gets him there (onTrackEvent) */
      if(T5) T5.crash(e.s,e.kind);
      annShown("crash",{s:e.s});   /* the bike is down on screen: the call lands with the picture */
      Sound.sfx(e.kind==="out"?"lose":"bump");
      var you=Rc.kind==="human"&&/^you$/i.test(Rc.name);
      logLine("Crash! #"+Rc.plate+" "+Rc.name+(e.kind==="out"?(you?" are out of the race.":" is out of the race."):(you?" go down and remount.":" goes down and remounts.")));
      renderTower({fight:[e.s]}); trackSync(false);
      return;
    }
    case "crashCards": { disp.cnt[e.s]+=e.n; logLine(nm(e.s)+" takes the "+plural(e.n,"card")+" the crashed rider"+(ui.crashQ&&ui.crashQ.length>1?"s":"")+" held."); renderTower(null); trackSync(false); return; }
    case "yellow": {
      var q=ui.crashQ||[]; ui.crashQ=[];
      if(modelOn()){ chips(); return; }   /* mxtime: the flag comes out on the clock (onTrackEvent) */
      var T6=track(); if(T6) T6.setYellow(e.lap,e.s,e.sector);
      chips();
      if(!q.length) return;   /* one banner for every rider who went down in that war */
      var outN=q.filter(function(x){ return x.kind==="out"; }).length, who=q.map(function(x){ var R=G.riders[seatId(x.s)]; return "#"+R.plate+" "+R.name; });
      var plur=who.length>1||(q.length===1&&/^you$/i.test(G.riders[seatId(q[0].s)].name));
      var sub=(who.length>2?who.length+" riders":listNames(who))+(outN?(plur?" are":" is")+" out of the race":(plur?" go down and remount":" goes down and remounts"))+" · no passing there";
      logLine("Yellow flag: no passing there until the end of lap "+e.lap+".");
      await banner("Yellow flag",sub,dl(1500),"is-yellow");
      return;
    }
    case "dnf": { if(e.why==="crash") renderTower(null); return; }
    case "short": { e.seats.forEach(function(s){ disp.cnt[s]=0; }); logLine(whoList(e.seats)+(e.seats.length>1?" don't":" doesn't")+" have enough cards for the war."); return; }
    case "deadlock": { var T2=track(); if(T2) T2.lap(ui.lap,rc.o.len); refreshBoard(); logLine(whoList(e.seats)+" tie with their last cards: "+plural(e.n,"card")+" set aside."); await banner("Dead heat",plural(e.n,"card")+" set aside",dl(800),"is-calm"); return; }
    case "win": {
      disp.cnt[e.s]+=e.n; ui.lastWin=e.s;
      var me=isHumanId(seatId(e.s));
      if(e.war){
        var col=colOf($("warRow").querySelectorAll(".mx-fight"),e.s); if(col) col.classList.add("is-win");
        var bl=null; try{ bl=BR.react(G,e); }catch(x){} logLine(bl||nm(e.s)+" wins the war and "+plural(e.n,"card")+".");
      } else {
        $("topCard").classList.add("is-win");
        if(me&&!e.war) logLine((G.humans.length>1?nm(e.s):"You")+" win"+(G.humans.length>1?"s":"")+" lap "+Math.min(ui.lap,rc.o.len)+" with "+rankWord(A.info(e.c).r)+" (+"+(e.n-1)+").");
      }
      /* (quiet: no coin, slide or tick on a battle's result) */
      ui.order=RC.standings(rc).map(function(r){ return r.s; });
      renderTower({win:e.s}); trackSync(false); var T1=track(); if(T1) T1.lap(ui.lap,rc.o.len); refreshBoard();
      drawChip(); if(e.war&&restable()) pipRestSoon(dl(2200));   /* mxfix1: the chip says who took the lap; after a war the window rests a moment later */
      if(!beatRace()) handResShow({rc:rc,me:-1},false);   /* [handres] (an older lap race: the lap's hand, same words) */
      await sleep(dl(e.war?520:300));
      return;
    }
    case "holeshot": {
      var hl=null; try{ hl=BR.react(G,e); }catch(x){}
      var R=G.riders[seatId(e.s)];
      if(race3D()){ var hs3=e.s, rc3=rc; seen3D("holeshot",12000).then(function(){ if(my!==gen||ui.rc!==rc3||skipQ) return; ui.hs=hs3; chips(); Sound.sfx("bell"); logLine(hl||"Holeshot: "+nm(hs3)+"!"); banner("Holeshot!","#"+R.plate+" "+R.name+(R.bike?" · "+R.bike:""),dl(1100),"is-calm"); }); return; }   /* (the announcers' call comes from the view: shown3D) */
      ui.hs=e.s; chips(); Sound.sfx("bell"); annShown("holeshot",{s:e.s});
      logLine(hl||"Holeshot: "+nm(e.s)+"!");
      await banner("Holeshot!","#"+R.plate+" "+R.name+(R.bike?" · "+R.bike:""),dl(1100),"is-calm");
      return;
    }
    case "out": { e.seats.forEach(function(s){ disp.cnt[s]=0; }); logLine(whoList(e.seats)+(e.seats.length>1?" are":" is")+" out of cards."); if(e.seats.length===1) say(e); renderTower(null); trackSync(false); return; }
    case "lead": { say(e); return; }
    case "next": {
      if(timedT()) return;   /* riding: the leader's own lap moves the counter and brings the white flag (leaderLap) */
      ui.lap=e.b; chips();
      /* the white flag: the last lap (the CEO v2: "Lap 7 of 30", the white flag on the last lap, the checkered flag at the end) */
      if(e.b===rc.o.len&&rc.o.len>1){ var T3=track(); if(T3) T3.setFlag("white"); Sound.sfx("bell"); logLine("White flag: last lap!"); await banner("White flag","Last lap · "+e.b+" of "+rc.o.len,dl(900),"is-calm is-white",false,true); }
      return;
    }
    case "flag": {
      /* the last lap's cards are turned as it starts: the field rides it out and the flag falls as the leader crosses the line */
      var Tf=timedT();
      if(Tf||hold3D()){ $("stat").textContent="Last lap: the riders ride to the flag."; for(var gi=0;gi<4800;gi++){ await hold(my); if(my!==gen) return; if(skipQ) break; if(hold3D()){ await sleep(250); continue; } Tf=timedT(); if(!Tf) break; var ms=Tf.untilLine(e.b); if(ms<=0) break; await sleep(Math.min(ms,250)); } }   /* (hold3D: the 3D picture is getting ready and the clock waits with it) */
      else if(ui.lapAt&&!skipQ){ $("stat").textContent="Last lap: the riders ride to the flag."; for(var gj=0;gj<2400;gj++){ await hold(my); if(my!==gen) return; if(skipQ) break; var mc=ui.lapAt+lapMs()-Date.now(); if(mc<=0) break; await sleep(Math.min(mc,250)); } }
      ui.lap=Math.min(e.b,rc.o.len); chips();
      var T4=track(); if(T4){ T4.lap(e.b,rc.o.len); T4.setFlag("checkered"); }
      if(race3D()){ try{ V3.setFlag("checkered"); }catch(x){} } else annShown("checkered",{s:e.order[0]});   /* (3D: the view calls it as the winner crosses the line) */
      var w=e.order[0], hw=isHumanId(seatId(w));
      ui.order=e.order.slice(); renderTower({win:w});
      /* [bcast] the checkered fanfare (MX War Theme) on a Main or the round's last race; a heat keeps today's effect */ bcFlag(hw?"win":"conquer"); /* [/bcast] */
      $("midBig").textContent="Flag"; $("midSmall").textContent="";
      await banner("Checkered flag",youVerb(nm(w)+" wins")+(e.why==="all"?": every card":e.why==="deadlock"?"":""),dl(1500),"is-flag",true);
      return;
    }
    case "raceDone": { ui.lastDone=e; var rl=null; try{ rl=BR.react(G,e); }catch(x){} logLine(rl?rl+" ("+e.label+")":nm0(e.order[0])+" wins "+e.label+"."); return; }
    case "roundDone": { ui.pendRound=e; return; }
    case "seasonOver": { ui.pendSeason=e; return; }
  }
}
function nm0(id){ return G.riders[id]?G.riders[id].name:""; }
/* what a war of this depth is worth (the 3D race's war flash): the winner's seconds against a typical lap (the time model, a neutral rider), the loser's fate */
function warWorth(n){
  var rc=ui.rc, T=MX.Time, w=null;
  if(n===1&&rc&&rc.tm&&T&&T.worth){ try{ w=T.worth(rc,{c:null,win:true,war:1,fought:true,crash:null,wl:1}); }catch(e){ w=null; } }
  if(!onTV()){   /* review fix: a phone's flash in a few words (at 360 px the whole line wrapped to 4 lines beside the war's window) */
    if(n===1) return w&&w.res<0?"Winner gains "+T.secText(-w.res,1):"Winner gains time";
    return n===2?"Loser crashes, remounts":"Loser crashes out";
  }
  if(n===1) return w&&w.res<0?"Card event · the winner gains "+T.secText(-w.res,1)+" · the losers lose time":"Card event · the winner gains time";
  return n===2?"The loser crashes and remounts":"The loser crashes out";
}
function bestOf(cards){
  var rc=ui.rc, best=-1, out=[];
  cards.forEach(function(x){ var v=RC.val(rc,x.c); if(v>best){ best=v; out=[x.s]; } else if(v===best) out.push(x.s); });
  return out;
}
function colOf(cols,s){ for(var i=0;i<cols.length;i++) if(+cols[i].getAttribute("data-s")===s) return cols[i]; return null; }
/* the war on the table: one column per fighter (the people first, up to 4; "+n more" beyond), the tied card, then 3 down + the 4th */
/* the war's cards in the card window: up to 3 fighters in the small window on a phone (4 on TV), 4 / 5 in the big one; "+n more" */
function warCw(cols,more){
  var rem=remPx(), W=GEO?(GEO.ww&&!pipBig()&&$("table").classList.contains("is-war")?GEO.ww:GEO.tw):300, H=GEO?GEO.th:160, big=pipBig(), tv=onTV();   /* (mxfix1: a war on a phone over the 3D race has a wider window: GEO.ww) */
  /* review fix: "+4 more" keeps its own room (more = its measured width; true = the old estimate, 0.7 of a column): at 360 px the third fighter's card
     covered its "+" */
  var colW=typeof more==="number"&&more>0?(W-rem*.6-more-rem*.4)/cols-rem*.4:(W-rem*.6)/(cols+(more?0.7:0))-rem*.4;
  /* review fix (task2): a column fits the window's height: the war's insets (index.html .mx-war: small .3rem / TV .5rem at the bottom, below
     the expand icon at the top; big 2rem + .5rem / TV 3rem + .75rem), the plate row (+ the "tied with" row in the big window) and the pile
     (1.4 cw, the face-down cards lean a little lower): the cards hung out of the window's bottom on TV */
  var ins=big?(tv?3.75:2.5):(tv?3.3:2.3), rows=big?2.7:1.4, hcw=(H-rem*(ins+rows))/1.49;
  return Math.round(Math.max(tv?2.4*rem:big?30:22,Math.min(colW*(big?.62:.6),hcw,GEO?GEO.cw:70)));
}
function drawWar(seats,tb,fresh){
  $("youSlot").hidden=true; $("topSlot").hidden=true; $("midNote").hidden=true; warWin(true);
  var hs=seats.filter(function(s){ return isHumanId(seatId(s)); }), rest=seats.filter(function(s){ return hs.indexOf(s)<0; });
  var big=pipBig(), vis=hs.concat(rest).slice(0,onTV()?(big?5:4):(big?4:3)), more=seats.length-vis.length;
  var row=$("warRow");
  ui.warSeats=seats.slice();
  row.style.setProperty("--cw",warCw(vis.length,more>0)+"px");
  row.innerHTML=vis.map(function(s){ var c=ui.lastCards[s]; return '<div class="mx-fight" data-s="'+s+'"><span class="mx-fight__who">'+whoHTML(s)+'</span><div class="mx-fight__pile"><div class="mx-card is-up is-top">'+A.cardInner(c)+'</div></div><span class="mx-fight__tie">tied with '+(c!=null?'<span class="mx-tw__c'+(A.chipRed(c)?" is-red":"")+'">'+A.chip(c)+"</span>":"")+"</span></div>"; }).join("")+
    (more?'<span class="mx-fight__more">+'+more+" more</span>":"");
  if(more) row.style.setProperty("--cw",warCw(vis.length,moreW(row))+"px");   /* review fix: sized again with the label's real width */
  if(tb&&!fresh){ /* a reload in a war: show the face-down cards already laid */
    row.querySelectorAll(".mx-fight").forEach(function(col){ var s=+col.getAttribute("data-s"), n=tb.filter(function(t){ return t.s===s&&!t.up; }).length; for(var d=0;d<Math.min(3,n);d++) addBack(col,d); });
  }
}
/* review fix: the "+n more" label's width in a phone's war row (0: none; true: the TV, or not laid out: warCw keeps its old estimate) */
function moreW(row){ var m=row&&row.querySelector(".mx-fight__more"); return !m?0:onTV()?true:(m.offsetWidth||true); }
function addBack(col,d){
  var pile=col.querySelector(".mx-fight__pile"), top=pile.querySelector(".is-top"), b=document.createElement("div");
  b.className="mx-card"; b.innerHTML=A.cardInner(null);
  var cw=parseFloat(getComputedStyle(pile).width)||40;
  b.style.transform="translate("+Math.round(-cw*.16*(3-d))+"px,"+Math.round(cw*.03*(3-d))+"px) rotate("+(d%2?3:-3)+"deg)";
  pile.insertBefore(b,top);
  if(!reduced()&&b.animate) try{ b.animate([{opacity:0,transform:"translate(0,-40%) rotate(0deg)"},{opacity:1,transform:b.style.transform}],{duration:sp(220),easing:"ease-out"}); }catch(e){}
}
function flipTop(col,c,ms){ var top=col.querySelector(".mx-fight__pile .is-top"); if(!top) return Promise.resolve(); return flipCard(top,c,ms,true); }
function flash(){ var f=$("flash"); if(reduced()||!f.animate) return; try{ f.animate([{opacity:0},{opacity:1,offset:.25},{opacity:0}],{duration:sp(700),easing:"ease-out"}); }catch(e){} }
/* never two banners at once: they queue (the leader's white flag can come while a lap's show plays) */
var bannerQ=Promise.resolve();
function banner(t,s,ms,cls,flagIcon,white){ t=noCards(t); s=noCards(s); if(!t) return Promise.resolve(); if(race3D()&&onTV()&&(white||/is-white/.test(cls||"")||/^\d laps? to go/i.test(t))) return Promise.resolve();   /* (package 14: the board's head already says the last lap and the laps to go) */ var p=bannerQ.then(function(){ return banner1(t,s,ms,cls,flagIcon,white); }); bannerQ=p.then(null,function(){}); return p; }   /* (fix19: a banner about a war or a card is not shown) */
/* the war's name in the card window (the CEO: wars in the corner); hot = a double war or more (crash ahead) */
function pipNote(t,ms,hot){
  var el=$("pipNote"); if(!t){ el.className="mx-pipnote"; el.textContent=""; return Promise.resolve(); }
  var parts=String(t).split("|"); el.innerHTML="<b>"+esc(parts[0])+"</b>"+(parts[1]?"<span> · "+esc(parts[1])+"</span>":""); el.className="mx-pipnote is-on"+(hot?" is-hot":"");
  if(!reduced()&&el.animate) try{ el.animate([{transform:"translateX(-50%) scale(.8)",opacity:0},{transform:"translateX(-50%) scale(1)",opacity:1}],{duration:sp(200),easing:"cubic-bezier(.2,.8,.3,1.2)"}); }catch(e){}
  return sleep(ms||0);
}
/* package 14: on a TV one message at a time, 4 seconds at most, in the corner of the picture where no rider the camera follows is (the view tells where the riders are) */
function slimNames(t){ if(!t||!G||!A.shortName) return t; t=String(t).replace(/#\d+ /g,""); Object.keys(G.riders).forEach(function(k){ var R=G.riders[k]; if(R&&R.name&&R.name.indexOf(" ")>0&&t.indexOf(R.name)>=0) t=t.split(R.name).join(A.shortName(R.name)); }); return t; }
function bannerSlot(){
  var P=null, sub=-1, n=0, top=0, bot=0; try{ P=V3&&V3.screenPts?V3.screenPts():null; var st=V3.state(); if(st&&st.shot&&st.shot.subj!=null&&st.riders&&st.riders[st.shot.subj]) sub=st.riders[st.shot.subj].s; }catch(e){}
  if(!P||!P.length) return "top";
  P.forEach(function(p){ var w=p[0]===sub?6:1, x=p[1], y=p[2]; if(x>.2&&x<.8&&y<.16) top+=w; if(x>.42&&x<1&&y>.84) bot+=w; });
  return bot<top?"bot":"top";
}
function banner1(t,s,ms,cls,flagIcon,white){
  var b=$("banner"), slim=race3D()&&onTV()&&!/is-flag/.test(cls||""), slot="top";
  if(slim){ ms=Math.min(ms,4000); s=slimNames(s); slot=bannerSlot(); }
  $("bannerT").innerHTML=(flagIcon?A.flag()+"<br>":white?A.wflag()+"<br>":/is-yellow/.test(cls||"")?A.yflag()+"<br>":"")+esc(t); $("bannerS").textContent=s||"";
  b.className="mx-banner is-on"+(cls?" "+cls:"")+(slim&&slot==="bot"?" is-bot":"");
  var p=Promise.resolve(), px=race3D()&&onTV()&&/is-flag/.test(cls||"")||slim&&slot==="bot"?"0":"-50%";   /* (number 12: the flag's line stands at the left foot of the TV picture: index.html .is-flag) */
  if(!reduced()&&b.animate){ try{ p=b.animate([{opacity:0,transform:"translate("+px+",0) scale(.85)"},{opacity:1,transform:"translate("+px+",0) scale(1)"}],{duration:sp(220),easing:"cubic-bezier(.2,.8,.3,1.2)"}).finished.then(function(){},function(){}); }catch(e){} }
  return p.then(function(){ return sleep(ms); }).then(function(){ b.className="mx-banner"; });
}

/* ================= after a race: results with who advances and the points; after a round: the podium; the season's champion ================= */
function afterBatch(){
  var e=ui.lastDone; if(!e) return;
  if(e.key&&G&&G.rkey&&e.key!==G.rkey&&ui.rc&&!ui.rc.over){ ui.lastDone=null; return; }   /* (announcers audit) a finished race's show and results are never opened over the race that began after it */
  ui.lastDone=null; save();
  if(showDue(e)){   /* number 14: the show after the flag: the highlights of this race, then the results (one press ends it) */
    var my=gen, again=function(why){ ui.showBusy=false; if(why==="skip") ui.noIv=true; if(my===gen&&G) openResults(e,false); };   /* (a press on the show goes straight to the results) */
    ui.showBusy=true; ui.showDone=gk()+"|"+G.sid+"|"+e.key; postShow().then(again,again); return;
  }
  openResults(e,false);
}
/* ---- number 14: the shows (mxwar/show.js builds them, show-ui.js draws them; the same on the Party TV) ---- */
function showDue(e){ var K=MX.Show&&MX.Show.last?MX.Show.last():null; return !!(MX.ShowUI&&K&&K.key===e.key&&K.ri===e.ri&&ui.showDone!==gk()+"|"+G.sid+"|"+e.key&&!ui.showBusy&&!setupShown()); }
function showSeg(kind){ return function(seg,i,n){ if(BOOTH&&BOOTH.showSeg) try{ return BOOTH.showSeg(seg,i,n,kind); }catch(e){} return true; }; }
function showEnd(kind){ return function(why){ if(BOOTH&&BOOTH.showEnd) try{ BOOTH.showEnd(why,kind); }catch(e){} }; }
/* N5: the interview slot of the long post-game show: the page's own interview call (number 15) runs INSIDE the show, between the result and the points; once it has run, openResults does not run it again (ui.showOwnsInterviews) */
function showSlot(seg,done){
  if(!(V3&&race3D()&&V3.interview&&MX.InterviewUI&&MX.Interviews&&MX.Interviews.wanted&&MX.Interviews.wanted(G))) return false;
  var cv=document.querySelector(".mx-v3__cv"), host=cv&&cv.parentNode, st=null;
  try{ st=MX.InterviewUI.play(G,{V:V3,host:host,done:function(){ try{ MX.Interviews.forget(); }catch(x){} done(); }}); }catch(x){ st=null; }
  if(st){ ui.showOwnsInterviews=true; return true; } return false;
}
function postShow(){ ui.showOwnsInterviews=false; return MX.ShowUI.run("post",G,{V:race3D()?V3:null,fast:cfg.speed==="fast",tv:onTV(),seg:showSeg("post"),end:showEnd("post"),slot:showSlot}); }
function preWait(rc){   /* the gate waits (true) while the show before the race is due or on */
  var p=ui.pre; if(!p||p.rc!==rc) return false;
  if(p.s==="on") return true;
  if(setupShown()||sheetUp()){ p.tries=(p.tries|0)+1; if(p.tries>16){ ui.pre=null; return false; } setTimeout(function(){ if(ui.pre===p) driveSoon(); },250); return true; }   /* (a sheet is still closing: wait for it, 4 s at most) */
  if(v3state==="loading"&&race3DWanted()&&Date.now()-v3loadT<V3LOADMAX){ setTimeout(function(){ if(ui.pre===p) driveSoon(); },250); return true; }   /* (the 3D picture is still loading: the show waits for it, it is never played on a black card) */
  p.s="on";
  var done=function(){ if(ui.pre!==p) return; ui.pre=null; v3relT=Date.now(); syncControls(); driveSoon(); };
  MX.ShowUI.run("pre",G,{V:race3D()?V3:null,ready:function(){ return !race3D()||(!hold3D()&&!!(V3.mode==="gate"&&V3.rs&&V3.rs.length&&V3.gate)); },fast:cfg.speed==="fast",tv:onTV(),race:rc,flown:ui.flown===rc,seg:showSeg("pre"),end:showEnd("pre")}).then(function(why){ if(why==="skip"){ try{ if(MX.Show) MX.Show.skipGate=true; }catch(e){} intent=1; } done(); },done);   /* (one press of Skip: straight to the drop, no flight, no opening, no introductions) */
  return ui.pre===p;
}
function simNow(){
  if(!G||G.over||busy) return;
  if(S.simRaceAsync&&!(G.race&&G.race.tm&&G.race.tm.v!==4)){   /* mxbeat: a race run in short slices (a Fire TV Stick stays live), then the same as below */
    var wl=!!G.race, my=gen; busy=true; ui.simming=true; clearTimeout(btimer); btimer=0; syncControls();
    S.simRaceAsync(G).then(function(evA){ ui.simming=false; if(my!==gen) return; busy=false; simDone(wl,evA); },function(e){ ui.simming=false; busy=false; try{ console.warn("mxwar: sim",e); }catch(x){} });
    return;
  }
  simDone(!!G.race,S.simRace(G));
}
function simDone(wasLive,ev){
  try{ BR.observe(G,ev); }catch(x){}
  if(ui.gate){ try{ ui.gate.d.cancel(); }catch(e){} ui.gate=null; }
  annFeed(ev);   /* a race run at once is told in a few lines ("Quick look at ..." / "Fast forward to the flag") */
  var done=null; ev.forEach(function(e){ if(e.e==="raceDone") done=e; if(e.e==="roundDone") ui.pendRound=e; if(e.e==="seasonOver") ui.pendSeason=e; });
  save();
  if(ui.view==="race"&&ui.rc){ ui.rc=null; var tw0=$("tower").parentNode; if(tw0) tw0.style.visibility="hidden"; }   /* (the tester: after a skip the tower, its clock and the YOU box behind the results showed the moment of the skip: "1st of 22" under a podium that says 2nd) */
  if(done) openResults(done,true);
  if(!wasLive&&ui.view==="season") renderSeason();
}
/* the finals of the round this race belonged to (1976 Anaheim ran heats and a Main in a season of three motos) */
function roundFinals(e){ try{ return S.calFormat(G,G.cal[e.ri]).finals.kind; }catch(x){ return G.formats[G.fmt].finals.kind; } }
function resultTags(e,id,p){
  var t="";   /* (fix19: no cards held / card count tag any more) */
  if(e.toMain&&e.toMain.indexOf(id)>=0) t+='<span class="mx-tag mx-tag--main">'+(e.kind==="lcq"||e.kind==="heat"||e.kind==="semi"||e.kind==="qual"?(onTV()?"":"to the ")+(roundFinals(e)==="moto"?"motos":"Main"):"Main")+"</span>";
  else if(e.toNext&&e.toNext.indexOf(id)>=0) t+='<span class="mx-tag mx-tag--next">'+(onTV()?"":"to the ")+esc(nextStageName(e))+"</span>";
  else if(e.out&&e.out.indexOf(id)>=0) t+='<span class="mx-tag mx-tag--out">out</span>';
  if(e.dnf&&e.dnf[id]&&e.dnf[id].why==="crash") t+='<span class="mx-tag mx-tag--dnf">crash, lap '+e.dnf[id].lap+"</span>";
  else if(e.crashes&&e.crashes[id]) t+='<span class="mx-tag mx-tag--cr">'+(e.crashes[id]>1?e.crashes[id]+" crashes":"crashed")+"</span>";
  var pts=racePoints(e,p); if(pts) t+='<span class="mx-tag mx-tag--pts">+'+pts+"</span>";
  if(e.fight&&e.fight.l){ var fq=e.fight.l.filter(function(x){ return x.id===id&&x.txt; })[0]; if(fq) t+='<span class="mx-tag mx-tag--dnf">'+esc(fq.txt)+"</span>"; }   /* number 11: the officials' ruling after a fight */
  if(e.rough){ var rq=e.rough.filter(function(x){ return x.id===id&&x.txt; })[0]; if(rq&&MX.RoughUI) t+='<span class="mx-tag mx-tag--dnf">'+esc(MX.RoughUI.tag(rq))+"</span>"; }   /* number 10: the officials' ruling, in plain words (rough.js) */
  return t;
}
function nextStageName(e){
  var res=G.results[G.results.length-1], RG=G.round;
  var F=RG?RG.F:(res?S.calFormat(G,G.cal[res.ri]):G.formats[G.fmt]), qi=-1;
  F.qual.forEach(function(s,i){ if(s.kind===e.kind) qi=i; });
  var nx=F.qual[qi+1]; return nx?nx.label:"next race";
}
function racePoints(e,p){
  if(e.kind!=="main"&&e.kind!=="moto") return 0;
  var c=G.cal[e.ri]; if(!c||!c.title) return 0;
  var F=S.calFormat(G,c); if(F.pointsOn!=="race") return 0;
  return ((F.table||[])[p]||0)*(c.mult||1);
}
/* how the 3D race really ran on this device (race3d.js V.perfRaces(): the view's passive per-race record, the last 6 races): one quiet chip on the results of a race shown in 3D,
   so a Fire TV reports its real frame rate just by being played (the view's perf REQUEST 3) */
function perfChip(simmed){ try{ if(!/[?&]dbg=1/.test(location.search)||simmed||!use3D()||!V3.perfRaces) return ""; var a=V3.perfRaces(), r=a&&a[a.length-1]; if(!r||!(r.fpsAvg>0)||Date.now()-r.when>45*60000) return "";
  var lbl=(V3.qualityLabel&&V3.qualityLabel(r.tier))||String(r.tier||"").toUpperCase(); return '<span class="mx-chip" title="How the 3D race ran on this device">3D: '+Math.round(r.fpsAvg)+" fps, 1% low "+Math.round(r.fps1Low)+", "+esc(String(r.canvas||""))+", "+esc(lbl)+"</span>"; }catch(x){ return ""; } }
/* mxfix1 (a results screenshot: "<the player's own name> wins · you finished 1st"): the results line says a win like a win ("You win Moto 2, <name>!"),
   a podium like a podium ("You finished 2nd in Moto 2: on the podium!"); other places as before. hot: the line is the person's moment (gold) */
function resultWords(e,order,me){
  var r=resultWords0(e,order,me);
   /* (fix19: no "most cards" in the results line) */
  return r;
}
function resultWords0(e,order,me){
  var win=G.riders[order[0]], fin=e.kind==="main"||e.kind==="moto", L=!e.label||/\d$/.test(e.label)?e.label||"":"the "+e.label, mine=[];   /* ("You win the Main Event!", "You win Heat 1!": the article was missing) */
  order.forEach(function(id,i){ if(me.indexOf(id)>=0) mine.push({R:G.riders[id],p:i+1}); });
  if(!mine.length) return {t:win.name+" wins",hot:false};
  if(me.length===1){
    var m=mine[0], named=!/^you$/i.test(m.R.name);
    if(m.p===1) return {t:"You win "+L+(named?", "+m.R.name:"")+"!",hot:true};
    if(m.p<=3&&fin) return {t:"You finished "+ord(m.p)+" in "+L+": on the podium! "+win.name+" wins.",hot:true};
    return {t:win.name+" wins · you finished "+ord(m.p),hot:false};
  }
  var lead=mine[0].p===1, rest=mine.slice(lead?1:0).map(function(x){ return x.R.name+" "+ord(x.p)+(x.p<=3&&fin?" (podium)":""); });
  if(lead) return {t:mine[0].R.name+" wins "+L+"!"+(rest.length?" · "+rest.join(" · "):""),hot:true};
  return {t:win.name+" wins · "+rest.join(" · "),hot:fin&&mine[0].p<=3};
}
/* mxfix1: a name its row would cut (the results at 360 px: "Anthony Amara...", "Anthony Pocor...") takes the board's condensed face first (index.html
   .is-cond), then the first name as an initial ("A. Pocorobba Jr.": art.js initialName; the whole name stays in the title); one that still does not fit keeps
   its ellipsis. Measured as the sheet opens and again on the next frame. */
function iniText(full){ var k=full.indexOf(" ("), head=k>=0?full.slice(0,k):full.replace(/\s+$/,""), tail=full.slice(head.length); return (A.initialName?A.initialName(head):head)+tail; }
/* the TV's sheets are one screen: when a long list (22 riders, two injuries) is taller than it, the rows get tighter, then the chips (never a title scrolled out of sight) */
function fitTV(box){
  if(!box||!onTV()) return;
  function go(){ box.classList.remove("is-t1","is-t2","is-t3"); var k=0; while(box.scrollHeight>box.clientHeight+1&&k<3){ k++; box.classList.add("is-t"+k); } }   /* (is-t3: the whole TV, index.html) */
  go(); if(window.requestAnimationFrame) requestAnimationFrame(go);
}
function fitCond(root){
  if(!root) return;
  function cut(n){ return A.cut?A.cut(n):n.clientWidth>0&&n.scrollWidth>n.clientWidth+0.5; }   /* (art.js cut: a name a fraction of a pixel too wide was drawn "Jeremy McGra..." and counted as whole) */
  function go(){ [].forEach.call(root.querySelectorAll(".mx-res__n, .mx-st__n"),function(n){
    var t=n.firstChild; if(t&&t.nodeType===3&&n.hasAttribute("data-full")){ t.nodeValue=n.getAttribute("data-full"); n.removeAttribute("data-full"); n.removeAttribute("title"); }
    n.classList.remove("is-cond"); n.classList.remove("is-tight"); if(!cut(n)) return;
    n.classList.add("is-cond"); if(!cut(n)||!t||t.nodeType!==3) return;
    var full=t.nodeValue, ini=iniText(full); if(ini!==full){ n.setAttribute("data-full",full); n.setAttribute("title",full.trim()); t.nodeValue=ini; }
    if(cut(n)) n.classList.add("is-tight");   /* (still cut: "J. Lawre..." beside a gap and a tag on the TV, three points short; index.html: a little smaller, never under 14px) */
  }); }
  go(); if(window.requestAnimationFrame) requestAnimationFrame(go);
  condReady(function(){ if(root.isConnected) go(); });   /* review fix: measured again once the condensed face has loaded (a fallback face measured first can take an initial for nothing) */
}
/* review fix: the condensed face (index.html "MXW Barlow Condensed", shipped in assets/fonts/): fn runs once it has loaded, if it was still loading */
var COND=['600 1em "MXW Barlow Condensed"','700 1em "MXW Barlow Condensed"'];
function condReady(fn){ try{ var F=document.fonts; if(!F||!F.load) return; var need=COND.filter(function(c){ return !F.check(c); }); if(need.length) Promise.all(need.map(function(c){ return F.load(c); })).then(function(){ fn(); },function(){}); }catch(e){} }
/* number 15: the rider interviews stand between the flag and the results (a Main event / the last moto; never a heat; never a simmed race; Skip cuts to the results). The post-race show of number 14 will call MXWar.InterviewUI.play itself and this wrapper then finds nothing to do. */
var ivDone=null;
function openResults(e,simmed){
  var noIv=ui.noIv; ui.noIv=false;
  if(!simmed&&!ivDone&&!noIv&&V3&&race3D()&&V3.interview&&MX.InterviewUI&&MX.Interviews&&MX.Interviews.wanted&&!ui.showOwnsInterviews){
    var cv=document.querySelector(".mx-v3__cv"), host=cv&&cv.parentNode, started=null;
    try{ started=MX.InterviewUI.play(G,{V:V3,host:host,done:function(){ ivDone=null; try{ MX.Interviews.forget(); }catch(x){} openResults0(e,simmed); }}); }catch(x){ started=null; }
    if(started){ ivDone=started; return; }
  }
  openResults0(e,simmed);
}
function openResults0(e,simmed){
  var T=track(); if(T) T.show(false);
  if(V3&&!(!simmed&&race3D()&&V3.rollOut&&V3.rollOut(25))) V3.show(false);   /* the 3D race rests under the results (number 13: once the last riders have left the track) */
  if(boardOpen()) sheetClose($("boardBox"),"go");
  var c=G.cal[e.ri], me=G.humans, order=e.order, rcStats=G.last||{}, rw=resultWords(e,order,me);
  var head='<div class="bg-sheet__grip" aria-hidden="true"></div><div class="mx-shd"><span class="bg-eyebrow">Round '+(e.ri+1)+" · "+esc(c.city||c.venue)+(simmed?" · skipped to the finish":"")+'</span>'+
    '<h2 class="bg-sheet__title" id="resTitle">'+esc(dayCls()+e.label)+" results</h2>"+
    '<p class="bg-sheet__sub'+(rw.hot?" mx-winline":"")+'">'+esc(rw.t)+"</p></div>";
  var TX=e.tm||(rcStats&&rcStats.tm)||null, Tt=MX.Time, tmap={}, topT=null;
  if(TX&&Tt){ TX.rows.forEach(function(r){ tmap[r[0]]={laps:r[1],t:r[2],dnf:!!r[3]}; if(topT==null&&!r[3]) topT=r; }); }
  function timeCell(id,i){
    var x=tmap[id]; if(!x||!topT) return "";
    if(x.dnf) return "DNF";
    if(i===0) return Tt.fmtRace(x.t);
    var dl=topT[1]-x.laps; return dl>0?"+"+dl+(dl>1?" Laps":" Lap"):Tt.fmtGap((x.t-topT[2])/1000);
  }
  var fastTxt=TX&&TX.best?(onTV()?"Fastest lap: #"+G.riders[TX.best.id].plate+" "+(A.shortName?A.shortName(G.riders[TX.best.id].name):G.riders[TX.best.id].name)+" "+Tt.fmtLap(TX.best.t):"Fastest lap: #"+G.riders[TX.best.id].plate+" "+G.riders[TX.best.id].name+" "+Tt.fmtLap(TX.best.t)+" (lap "+TX.best.k+")"):"";   /* (audit: on a TV the chips ran onto a second row and pushed the sheet's title out of the screen) */
  function injResult(){ var t=MX.Injury?MX.Injury.after(G):""; if(t&&onTV()) t=t.replace(" Injuries are made up by the game from the falls of its own races."," (Made up by the game.)"); return t?'<p class="mx-inj">'+esc(t)+"</p>":""; }   /* number 9: who was hurt in this race (made up by the game) */
  var sum='<div class="mx-sum"><span class="mx-chip is-hot">Holeshot: '+esc(e.hs!=null?G.riders[e.hs].name:"none")+'</span>'+(TX&&topT?"":'<span class="mx-chip">'+plural(rcStats.battles||0,"lap")+"</span>")+(TX&&topT?'<span class="mx-chip">Race time '+esc(Tt.fmtRace(topT[2]))+"</span>":"")+(fastTxt?'<span class="mx-chip">'+esc(fastTxt)+"</span>":"")+perfChip(simmed)+bFlipsChip(rcStats,simmed)+"</div>"+(MX.RoughUI&&e.rough?MX.RoughUI.sheet(e,G,"mx-rule"):"")+rivResult()+injResult()+fightResult();   /* brief 95 B: what the race did between two rivals */
  var rsn=(onTV()||innerWidth<520)&&order.length>10?lastNames(order.map(function(id){ return {id:id}; })):null;
  var list='<ol class="mx-res" style="--res-rows:'+Math.ceil(order.length/2)+'">'+order.map(function(id,i){ var R=G.riders[id], tc=timeCell(id,i); return '<li class="'+(me.indexOf(id)>=0?"is-me":"")+'"><span class="mx-res__p">'+(i+1)+"</span>"+plateHTML(R)+'<span class="mx-res__n">'+(rsn?esc(rsn[id])+(R.kind==="privateer"?' <span class="mx-priv">(privateer)</span>':""):nameHTML(R))+"</span>"+(tc?'<span class="mx-res__t">'+esc(tc)+"</span>":"")+resultTags(e,id,i)+"</li>"; }).join("")+"</ol>";
  var acts='<div class="mx-sacts" id="resActs"></div>';
  $("resSheet").innerHTML=head+sum+list+acts;
  var box=$("resActs");
  if(ui.home&&!ui.pendRound){ box.innerHTML='<button class="bg-btn bg-btn--primary bg-btn--lg" id="resNext" type="button">'+esc("Now the "+MX.Day.nick(ui.home).many)+"</button>"; }
  else if(ui.pendRound){ box.innerHTML='<button class="bg-btn bg-btn--primary bg-btn--lg" id="resNext" type="button" data-icon="trophy">The podium</button>'; }
  else if(!G.over){
    var nx=S.next(G), final=nx.kind==="main"||nx.kind==="moto", dd0=dayDueNow();
    if(dd0) box.innerHTML='<button class="bg-btn bg-btn--primary bg-btn--lg" id="resNext" type="button">'+esc("Next: the "+dayRace(dd0))+'</button><button class="bg-btn bg-btn--secondary bg-btn--lg" id="resSim" type="button">'+esc("Go to the "+MX.Day.nick(G).many)+"</button>";   /* both classes every race day: the smaller class's race comes next (Moto 2), on the screen or at once, as on the season screen */
    else if(nx.humanIn||final||cfg.others!=="sim") box.innerHTML='<button class="bg-btn bg-btn--primary bg-btn--lg" id="resNext" type="button">'+esc((nx.humanIn||(final&&!G.humans.length)?"Next: ":"Watch ")+nx.label)+"</button>"+(!nx.humanIn?'<button class="bg-btn bg-btn--secondary bg-btn--lg" id="resSim" type="button">Sim '+esc(nx.label)+"</button>":"");
    else box.innerHTML='<button class="bg-btn bg-btn--primary bg-btn--lg" id="resSim" type="button">Sim '+esc(nx.label)+'</button>';
    box.insertAdjacentHTML("beforeend",'<button class="bg-btn bg-btn--ghost bg-btn--lg" id="resSeason" type="button">Season</button>');
  }
  var B=BG(); if(B&&B.icon) box.querySelectorAll("[data-icon]").forEach(function(el){ el.insertAdjacentHTML("afterbegin",B.icon(el.getAttribute("data-icon"))); });
  sheetOpen($("resBox"),{focus:"#resNext, #resSim",onClose:function(reason){ if(reason!=="go"){ ui.rc=null; if(!ui.pendRound) annLeave();
    /* closed with Back (or the scrim) after the round's last race: the podium still comes (the CEO's podium after every Main / overall) */
    if(ui.pendRound&&!setupShown()){ setView("season"); setTimeout(function(){ if(ui.pendRound&&!setupShown()&&!sheetUp()) openPodium(); },60); return; }
    ui.pendRound=null; if(!setupShown()){ if(ui.home){ dayBack(); return; } setView("season"); drive(); } } }});
  fitCond($("resSheet")); fitTV($("resBox"));
  if(simmed&&!reduced()) $("resSheet").querySelectorAll(".mx-res li").forEach(function(li,i){ if(li.animate) try{ li.animate([{opacity:0,transform:"translateX(1.5rem)"},{opacity:1,transform:"none"}],{duration:sp(260),delay:dl(Math.min(i,14)*55),easing:"ease-out",fill:"backwards"}); }catch(x){} });   /* (the tester: rows 15 and on stood there at once while 7 to 14 were still coming: a table with a hole; now the last ones come in together after the 14th) */
  function go(fn){ return function(){ sheetClose($("resBox"),"go"); if(!ui.pendRound) annLeave(); fn(); }; }   /* (the results are closed: that race is not talked about any more) */
  var n1=$("resNext"), s1=$("resSim"), se=$("resSeason");
  if(n1) n1.addEventListener("click",go(function(){ if(ui.pendRound) openPodium(); else if(ui.home) dayBack(); else enterRace(); }));
  if(s1) s1.addEventListener("click",go(function(){ ui.rc=null; var d1=dayDueNow(); if(d1){ setView("season"); daySkip(d1); return; } simNow(); }));
  if(se) se.addEventListener("click",go(function(){ ui.rc=null; setView("season"); drive(); }));
}
function bikeBox(R){ var c=A.mk(R.bike); return '<span class="mx-pod__bike">'+A.bike(c[0],c[0]==="#f2f4f8"?"#183a8c":"#f2f2f6")+"</span>"; }
function podiumHTML(ids,sub){
  var order=[1,0,2], pn=onTV()?lastNames([0,1,2].filter(function(k){ return ids[k]; }).map(function(k){ return {id:ids[k]}; })):{};
  return order.map(function(k){ var id=ids[k]; if(!id) return '<div class="mx-pod__c"></div>'; var R=G.riders[id];
    return '<div class="mx-pod__c'+(R.kind==="human"?" is-me":"")+'" data-p="'+(k+1)+'" style="'+A.mkStyle(R.bike)+'">'+bikeBox(R)+plateHTML(R)+'<span class="mx-pod__nm">'+esc(pn[id]||R.name)+'</span><span class="mx-pod__x">'+esc(sub(id,k))+'</span><span class="mx-pod__step">'+(k+1)+"</span></div>"; }).join("");
}
function openPodium(){
  var e=ui.pendRound; ui.pendRound=null; annLeave("round");
  var res=G.results[G.results.length-1]; if(!res){ setView("season"); return; }
  var p3=ui.view==="race"&&MX.Pod3D?MX.Pod3D.show(G,res):0; if(p3>0){ var shown=false, show=function(){ if(shown||!G) return; if(sheetUp()||setupShown()) return void setTimeout(show,400); shown=true; MX.Pod3D.skip(null); podSheet(res); }; MX.Pod3D.skip(show); setTimeout(show,reduced()?Math.min(p3,2500):p3); return; }   /* (Skip: a key or a touch, r3d-finish.js) */   /* (2026-12-27: the 3D podium first: r3d-podium.js) */
  podSheet(res); }
function podSheet(res){
  var c=G.cal[res.ri], L=S.standings(G), me=G.humans, top=L.length?L[0].pts:0;
  var mine=me.map(function(h){ var p=res.cls.indexOf(h); return p>=0?(me.length>1?G.riders[h].name+" ":"")+ord(p+1)+(me.length>1?"":" place")+(res.pts[h]?", +"+plural(res.pts[h],"pt"):""):null; }).filter(Boolean);   /* (the tester: "you finished 2nd, +22 points" left "points" alone on a line on the TV: "2nd place, +22 pts", as the podium beside it writes it) */
  var psn=onTV()?lastNames(L.slice(0,5)):{};
  $("podSheet").innerHTML='<div class="bg-sheet__grip" aria-hidden="true"></div><div class="mx-shd"><span class="bg-eyebrow">Round '+(res.ri+1)+" of "+G.cal.length+" · "+esc(c.venue||c.city)+'</span><h2 class="bg-sheet__title" id="podTitle">'+esc((c.city||c.venue)+" "+dayCls()+"podium")+"</h2></div>"+
    '<div class="mx-pod">'+podiumHTML(res.cls,function(id){ return res.pts[id]?"+"+res.pts[id]+" pts":(c.title?"":"exhibition"); })+"</div>"+
    (mine.length?'<p class="mx-line"><b>'+(me.length>1?"Your riders":G.series==="mx"?"Your day":"Your night")+":</b> "+esc(mine.join(" · "))+"</p>":"")+
    '<ol class="mx-tops"><li class="mx-tops__h" aria-hidden="true">'+esc(ui.home?MX.Day.nick(G).cls+" championship":"Championship")+'</li>'+L.slice(0,5).map(function(r){   /* (the tester: "you finished 3rd" beside "4 You 35": the list is the season's, its ties broken by the motos; now it says so) */ var R=G.riders[r.id]; return '<li class="'+(me.indexOf(r.id)>=0?"is-me":"")+'"><span class="mx-st__p">'+r.place+"</span>"+plateHTML(R)+'<span class="mx-st__n">'+esc(psn[r.id]||R.name)+'</span><span class="mx-st__v">'+r.pts+'</span><span class="mx-st__g">'+(r.place>1?"-"+(top-r.pts):"")+"</span></li>"; }).join("")+"</ol>"+
    (ui.home&&G.over&&L.length?'<p class="mx-line"><b>'+esc(MX.Day.nick(G).cls+" champion")+':</b> '+esc(G.riders[L[0].id].name)+"</p>":"")+'<div class="mx-sacts"><button class="bg-btn bg-btn--primary bg-btn--lg" id="podGo" type="button">'+(ui.home?"Now the "+esc(MX.Day.nick(ui.home).many):G.over?"The champion":"Season standings")+"</button></div>";
  /* [bcast] the podium's music (Megasong's finish) plays instead of the old fanfare when the package is on */ if(!(BCM&&BCM.plays())&&!reduced()) Sound.sfx("win"); /* [/bcast] */
  if(!ui.home&&fanDue()) $("podGo").textContent="Fantasy points";   /* fix49 */
  sheetOpen($("podBox"),{focus:"#podGo",onClose:function(reason){ if(reason!=="go") afterPodium(); }});
  fitCond($("podSheet"));
  $("podGo").addEventListener("click",function(){ sheetClose($("podBox"),"go"); afterPodium(); });
}
/* the podium is closed: the round's fantasy points (fix49), then the season (or its champion) */
function afterPodium(){
  if(MX.Pod3D) MX.Pod3D.hide(); if(ui.home){ annLeave(""); dayBack(); return; } annLeave(G.over?"season":""); setView("season");
  if(fanDue()){ setTimeout(function(){ if(!G) return; if(setupShown()||sheetUp()) afterFan(); else openFan(afterFan); },60); return; }
  afterFan();
}
function afterFan(){ if(!G) return; if(G.over) finishSeason(); else drive(); }
/* ---- the record book (records.js): ONE entry when a season is over (never on Quit / Menu / New season). The rows are the RIDERS of the final standings (every place its own
   number, as the Victory list shows them): every person who raced, then the best of the pros, 16 at most (the record book's limit); each person is a human, every pro a computer.
   The play clock counts only while the page is on screen, and is kept in a save (rms). ---- */
var recMs=0, rc0=0;
function recOn(){ rc0=document.hidden?0:Date.now(); }
function recOff(){ if(rc0){ recMs+=Date.now()-rc0; rc0=0; } }
function recPlayMs(){ return recMs+(rc0?Date.now()-rc0:0); }
document.addEventListener("visibilitychange",function(){ if(document.hidden) recOff(); else if(G&&!G.over&&!rc0) recOn(); });
function recId(){ return "mxwar-"+Date.now()+"-"+Math.random().toString(36).slice(2,6); }
function recordSeason(){
  try{
    if(!window.Records||!G||!G.over||!ui.rid||ui.recGen===gen) return;
    ui.recGen=gen;
    var L=S.standings(G), take=[], o=G.o||{}, war=o.war||{};
    L.forEach(function(r){ if(r.human) take.push(r); });
    L.forEach(function(r){ if(!r.human&&take.length<16) take.push(r); });
    take.sort(function(a,b){ return a.place-b.place; });
    var bits=[(G.one?oneName()+" ":"")+G.year+" "+SHORTS[G.series]+(G.tier?" "+G.cls:""), o.length==="half"?"Half length":"Real length"];
    if(war.version&&war.version!=="three") bits.push("Classic War");
    Records.add({game:GAME, ver:String(war.version||"three"), vname:bits.join(" \u00b7 "), mode:G.humans.length>1?"hot":"solo", gid:ui.rid, mins:Math.round(recPlayMs()/60000),
      players:take.map(function(r){ return {name:G.riders[r.id].name, cpu:!r.human, skill:r.human?null:normSkill(o.skill), place:Math.min(99,r.place), score:r.pts, text:plural(r.pts,"pt")+(r.human?fanText(r.id):"")}; })});
  }catch(e){}
}
function finishSeason(){
  if(ui.finished===gen){ openWin(); return; }
  ui.finished=gen; ui.pendSeason=null; recOff(); recordSeason();
  try{ BR.learn(G); }catch(e){}
  save();
  renderSeason();
  openWin();
}
function openWin(){
  var B=BG(); if(!B||!B.win||!G||!G.over||!luxe()) return;
  if(ui.finished!==gen){ finishSeason(); return; }
  ui.winShown=gen; ui.result=false;
  var L=S.standings(G), ch=L[0], R=G.riders[ch.id], me=G.humans, single=me.length===1, T=teamTable();
  $("winEyebrow").textContent=G.year+" "+LONG[G.series]+" · "+G.cls;
  $("winTitle").textContent=me.indexOf(ch.id)>=0?"Champion!":G.year+" champion";
  var mine=me.map(function(h){ var r=L.filter(function(x){ return x.id===h; })[0]; return r?(me.length>1?r.name+" ":"You: ")+ord(r.place)+", "+plural(r.pts,"point"):""; }).filter(Boolean);
  $("winSub").textContent=R.name+" (#"+R.plate+(R.bike?", "+R.bike:"")+") "+(R.name==="You"?"win":"wins")+" the title with "+plural(ch.pts,"point")+" and "+plural(ch.wins,"win")+"."+(mine.length?" "+mine.join(" · ")+".":"")+(T.length?" Top bike make: "+T[0].make+".":"");
  $("winPod").innerHTML=podiumHTML(L.slice(0,3).map(function(r){ return r.id; }),function(id){ var r=L.filter(function(x){ return x.id===id; })[0]; return plural(r.pts,"pt"); });
  var wsn=onTV()?lastNames(L):null;
  $("winList").innerHTML=L.map(function(r){ var Rr=G.riders[r.id]; return '<li class="'+(me.indexOf(r.id)>=0?"is-me":"")+'"><span class="mx-res__p">'+r.place+"</span>"+plateHTML(Rr)+'<span class="mx-res__n">'+(wsn?esc(wsn[r.id]):nameHTML(Rr))+'</span><span class="mx-res__x">'+r.pts+"</span></li>"; }).join("");
  var my=me.length?L.filter(function(x){ return x.id===me[0]; })[0]:null, st=my?G.st[my.id]||{}:{};
  var nR=G.one?1:G.cal.length, one1=function(n,w){ return n===1?w:w+"s"; }, mF=null; try{ mF=S.calFormat(G,G.cal[G.one?G.ri:0]); }catch(e){}
  var mWin=mF&&mF.pointsOn==="race"&&mF.finals&&mF.finals.kind==="moto"?"moto win":"win";   /* (the tester: "Hunter Lawrence wins", "6th, your place" and "1 win": the win was a moto's (round.js counts each moto won)) */   /* (the tester: one race said "11 rounds" and "1 holeshots"; as on the Party TV) */
  $("winStats").innerHTML='<li class="bg-stat"><b>'+nR+'</b><span>'+one1(nR,"round")+'</span></li>'+(my?'<li class="bg-stat"><b>'+ord(my.place)+'</b><span>'+(single?"your place":esc(my.name))+'</span></li><li class="bg-stat"><b>'+(my.wins||0)+'</b><span>'+one1(my.wins||0,mWin)+'</span></li><li class="bg-stat"><b>'+(st.hsAll||0)+"</b><span>"+one1(st.hsAll||0,"holeshot")+"</span></li>":
    '<li class="bg-stat"><b>'+ch.wins+'</b><span>champion\'s wins</span></li>');
  var ch=S.nextChoices(G,IDX), NW=S.nextWords(ch), bN=$("winNext"), bO=$("winOther");   /* brief 107: Next season is the main button (same series, the next year that has data), then the same year's other series */
  bN.hidden=!ch.next; if(ch.next) setBtn(bN,NW.main,"play"); bO.hidden=!ch.other; if(ch.other) bO.textContent=NW.other;
  var fw=fanChampion(); if(fw) $("winSub").textContent+=" Fantasy top five: "+fw.name+(isYou(fw.name)?" win":" wins")+" with "+plural(fw.pts,"point")+".";   /* fix49 */
  if(NW.note) $("winSub").textContent+=" "+NW.note;
  var dcl=dayChampLine(); if(dcl) $("winSub").textContent+=" "+dcl; else if(DAY&&DAY.syncing){ var gW=G; DAY.syncing.then(function(){ var t=dayChampLine(); if(t&&G===gW&&gW.over&&!ui.home) $("winSub").textContent+=" "+t; }); }   /* the smaller class's champions, one line */
  if(G.one){ var w1=G.riders[oneWinner()], on1=oneName();   /* number 36: one race: the winner, then the same race again or another one */
    $("winEyebrow").textContent="One race · "+G.year+" "+LONG[G.series]; $("winTitle").textContent=me.indexOf(w1.id)>=0?"You win "+on1+"!":w1.name+" wins"; $("winSub").textContent=on1+", "+G.year+": "+w1.name+" (#"+w1.plate+(w1.bike?", "+w1.bike:"")+")"+(isYou(w1.name)?" win.":" wins.")+(mine.length?" "+mine.join(" · ")+".":"")+(fw?" Fantasy top five: "+fw.name+" with "+plural(fw.pts,"point")+".":"")+(dcl?" "+dcl:"");   /* (the smaller class's race of that day: "250 West winner: ...") */
    bN.hidden=false; setBtn(bN,"Race again","play"); bO.hidden=false; bO.textContent="Pick another race"; $("winAgain").hidden=true; } else $("winAgain").hidden=false;
  closeSheets();
  B.win.open($("winBox"),{focus:ch.next||G.one?"#winNext":"#winAgain"});
  try{ var wl=$("winList"), wm=wl.querySelector(".is-me"), w0=wl.firstElementChild; if(wm&&w0&&wm.offsetTop-w0.offsetTop+wm.offsetHeight>wl.clientHeight+1) wl.scrollTop=Math.max(0,wm.offsetTop-w0.offsetTop-Math.round((wl.clientHeight-wm.offsetHeight)/2)); }catch(e){}   /* (the tester: the phone's list shows four rows; his own 5th place was under them) */
  if(B.celebrate) B.celebrate();
  Sound.sfx("win");
  barTitle();
}
function closeWin(){ var B=BG(); if(B&&B.win&&B.win.isOpen()) B.win.close($("winBox")); }
$("winAgain").addEventListener("click",function(){ closeWin(); ui.newOk=true; $("startBtn").click(); });
/* brief 107: the season is over: go on to the next one with the same people, settings and rules (S.nextSeason is the one hand-over, the Party TV uses it too) */
function goNextSeason(which){
  if(G&&G.one&&G.over){ if(which==="other"){ $("winMenu").click(); setTimeout(function(){ var c=$("roundCard"); if(c&&!c.hidden) focusIn(c); },400); } else { cfg.sid=G.sid; cfg.one=true; cfg.oneN=G.o.one; closeWin(); ui.newOk=true; $("startBtn").click(); } return; }   /* number 36 */
  if(!G||!G.over||busy||ui.nexting) return;
  var ch=S.nextChoices(G,IDX), t=which==="other"?ch.other:ch.next, old=G; if(!t) return;
  ui.nexting=true;
  if(!DATA[t.id]) toast("Loading the "+t.year+" season...",{ms:1600});
  loadSeason(t.id).then(function(D2){
    ui.nexting=false; if(G!==old||!G.over) return;
    var B=BG(); if(B&&B.toast&&B.toast.hide) B.toast.hide();
    var G2; try{ G2=S.nextSeason(old,D2,IDX,seasonOpts()); }catch(e){ toast("The next season can't be raced: "+e.message); return; }
    gen++; clearTimeout(timer); busy=false; intent=0; skipQ=false; closeWin(); closeSheets();
    G=G2; cfg.sid=t.id; cfg.series=t.series; cfg.humans=Math.min(8,G.humans.length);
    resetUI(); ui.rid=recId(); recMs=0; recOn(); ui.view="season"; annNew(null); dayAttach(null);
    /* [bcast] */ if(!BCM) Sound.music(GAME); /* [/bcast] */
    save(); drawSetup(); showSetup(false); setView("season"); armBack(); window.scrollTo(0,0);
    focusTV($("goBtn"));
  },function(){ ui.nexting=false; toast("Couldn't load that season (offline?). Try again, or pick a year in the Menu."); });
}
$("winNext").addEventListener("click",function(){ goNextSeason("next"); });
$("winOther").addEventListener("click",function(){ goNextSeason("other"); });
$("winMenu").addEventListener("click",function(){ closeWin(); $("menuBtn").click(); });
document.addEventListener("keydown",function(e){
  var B=BG(); if(!B||!B.win||!B.win.isOpen()) return;
  if(e.key==="Escape"||e.key==="GoBack"||e.key==="BrowserBack"||e.keyCode===27||e.keyCode===4){ e.preventDefault(); closeWin(); }
});

/* ================= v2: the battle board (the CEO: "show everybody's place and what cards were dealt that round") ================= */
function boardOpen(){ var B=BG(), el=$("boardBox"); return el.classList.contains("show")||!!(B&&B.sheet&&B.sheet.isOpen&&B.sheet.isOpen(el)); }
function refreshBoard(){ if(boardOpen()) renderBoard(true); }
function cardChip(c){ return c==null?"":'<span class="mx-tw__c'+(A.chipRed(c)?" is-red":"")+'">'+A.chip(c)+"</span>"; }
function warWordP(n){ return n===2?"Double war":n===3?"Triple war":"War x"+n; }
function lapLine(L){
  var rc=ui.rc; if(!L) return "";
  var head="Lap "+L.b+(rc?" of "+rc.o.len:"")+" · ";
  if(L.win<0) return head+(L.aside?"dead heat: "+plural(L.aside,"card")+" set aside":"no winner");
  var R=G.riders[seatId(L.win)]; if(!R) return head;
  var nc=Array.isArray(L.cr)?L.cr.length:(L.cr|0);
  return head+(L.war?(L.war>1?warWordP(L.war)+": ":"War: "):"")+"#"+R.plate+" "+R.name+" wins with "+(typeof L.c==="number"?A.short(L.c):typeof L.wc==="number"?A.short(L.wc):"the top card")+" (+"+Math.max(0,(L.n|0)-1)+")"+(nc?" · "+plural(nc,"crash").replace("crashs","crashes")+", yellow flag":"");
}
function renderBoard(keep){
  var rc=ui.rc, box=$("boardSheet"); if(!rc||!G) return;
  var lap=rc.lastLap||null, order=ui.order.length?ui.order:RC.standings(rc).map(function(r){ return r.s; });
  var counts=disp?disp.cnt:rc.r.map(function(p){ return p.pk.length; }), pre=ui.lapPre||null, c=G.cal[Math.min(G.ri,G.cal.length-1)];
  var rows=order.map(function(s,i){
    var R=G.riders[seatId(s)], p=rc.r[s], card=lap&&lap.c?lap.c[s]:null, war=lap&&lap.w?lap.w[s]:null, d=pre&&!p.out?counts[s]-pre[s]:null;
    var warH=war?war.map(function(w){ return '<span class="mx-bd__war">'+(w[0]?w[0]+" down ":"")+(w[1]!=null?cardChip(w[1]):"")+"</span>"; }).join(""):"";
    var win=lap&&lap.win===s, crk=lap&&lap.cr?lap.cr.filter(function(x){ return x.s===s; })[0]:null;
    return '<li class="'+(R.kind==="human"?"is-me ":"")+(win?"is-win ":"")+(p.out?"is-out":"")+'"><span class="mx-bd__p">'+(i+1)+"</span>"+plateHTML(R)+'<span class="mx-bd__n">'+esc(R.name)+'</span><span class="mx-mk mx-bd__mk" style="'+A.mkStyle(R.bike)+'">'+esc(R.bike||"")+"</span>"+
      '<span class="mx-bd__c">'+(card!=null?cardChip(card):p.out?'<span class="mx-bd__x">'+(p.dnf&&p.dnf.why==="crash"?"DNF":"out")+'</span>':"")+warH+(crk?'<span class="mx-bd__x mx-bd__cr">'+(crk.kind==="out"?"crash: out":"crash")+"</span>":"")+'</span><span class="mx-bd__k">'+(p.out?"0":counts[s])+'</span><span class="mx-bd__d'+(d>0?" is-up":d<0?" is-dn":"")+'">'+(d==null||d===0?"":(d>0?"+":"")+d)+"</span></li>";
  }).join("");
  var laps=(rc.laps||[]).slice(-8).reverse().map(function(L){ return "<li>"+esc((beatRace()?bBoardLine:lapLine)(L))+"</li>"; }).join("")||(beatRace()?"<li>The first battle comes with the gate drop.</li>":"<li>The first lap is still to come.</li>");
  var eye=(c.city||c.venue)+" · "+ui.label+" · "+(rc.phase==="gate"?"on the gate":"lap "+Math.min(lap?lap.b:0,rc.o.len)+" of "+rc.o.len), sub=lap?lapLine(lap):"The gate hasn't dropped yet: the cards turn on lap 1.";
  if(beatRace()){ var Tbd=track(); eye=(c.city||c.venue)+" · "+ui.label+" · "+(rc.phase==="gate"?"on the gate":"battle "+rc.battle+" · "+MX.Beat.clockHead(rc,Tbd?Tbd.clock():0)); sub=lap?bBoardLine(lap):"The gate hasn't dropped yet: every card turns with it."; }   /* mxbeat: a battle every 10 s, on tables */
  /* a refresh while it is open changes the contents only: the button (and the remote's ring on it) stays */
  var list=box.querySelector(".mx-bd");
  if(!keep||!list){
    box.innerHTML='<div class="bg-sheet__grip" aria-hidden="true"></div><div class="mx-shd"><span class="bg-eyebrow" id="boardEye"></span>'+
      '<h2 class="bg-sheet__title" id="boardTitle">Battle board</h2><p class="bg-sheet__sub" id="boardSub"></p></div>'+
      '<div class="mx-bdw"><div class="mx-bdw__main"><p class="mx-bd__h">Place · rider · the card turned this '+(beatRace()?"beat":"lap")+' (and the war cards) · cards held · won or lost this '+(beatRace()?"beat":"lap")+'</p>'+
      '<ol class="mx-bd"></ol></div><div class="mx-bdw__log"><h3 class="bg-eyebrow mx-bd__lh">'+(beatRace()?"Battle log":"Lap log")+'</h3><ol class="mx-lapl"></ol><p class="mx-note mx-bdreal"></p></div></div>'+
      '<div class="mx-sacts"><button class="bg-btn bg-btn--primary bg-btn--lg" id="boardClose" type="button">Back to the race</button></div>';
    $("boardClose").addEventListener("click",function(){ sheetClose($("boardBox"),"go"); });
    list=box.querySelector(".mx-bd");
  }
  var st=list.scrollTop;
  $("boardEye").textContent=eye; $("boardSub").textContent=sub;
  list.innerHTML=rows; list.style.setProperty("--bd-rows",String(Math.max(1,Math.ceil(order.length/2)))); list.scrollTop=st;
  box.querySelector(".mx-lapl").innerHTML=laps;
  var rl=box.querySelector(".mx-bdreal"); if(rl){ var nx=S.next(G); rl.innerHTML=nx&&nx.t==="race"?realLine(nx):""; }
}
/* the board covers the track (a sheet on the phone, big on TV): the track rests while it is open and rides on when it closes */
$("boardBtn").addEventListener("click",function(){ if(!G||!ui.rc) return; renderBoard(false); sheetOpen($("boardBox"),{focus:"#boardClose",onClose:function(){ $("boardBox").classList.remove("show"); setTimeout(function(){ trackShow(); if(onTV()&&!sheetUp()) focusTV($("boardBtn")); },60); }}); trackShow(); });

/* ================= v2: the heat line-up before the gate (the CEO ~18:25: "at the start of the heat races, there has to be an equal amount
   of teams"): tonight's heats, balanced by team, each with its riders and its team counts; outdoors the gate of the first moto ================= */
function lineupDue(){ if(!G||G.over||G.race) return false; var RG=G.round; if(RG&&(RG.cur>0||RG.races.some(function(r){ return r.res; }))) return false; return ui.lineSeen!==gk()+"|"+G.ri; }
function openLineup(go,label){
  if(!G.round){ S.startRound(G); save(); }
  ui.lineSeen=gk()+"|"+G.ri;
  var RG=G.round, c=G.cal[G.ri], F=RG.F, heats=RG.races.filter(function(r){ return r.st===0&&r.ent; }), cols=[];
  if(heats.length){ var sp=RD.teamSplit(RG,0); heats.forEach(function(r,i){ cols.push({label:r.label,ids:r.ent,teams:(sp[i]||{}).teams||{},rule:RG.st[0].toMain?"top "+RG.st[0].toMain+" to the "+(F.finals.kind==="moto"?"motos":F.finals.label):RG.st[0].toNext&&RG.st[0].toNext!=="rest"?"top "+RG.st[0].toNext+" move on":""}); }); }
  else { var t={}; (RG.fin||[]).forEach(function(id){ var m=G.riders[id].bike||"Privateer"; t[m]=(t[m]||0)+1; }); cols.push({label:(RG.races[0]||{}).label||"The gate",ids:RG.fin||[],teams:t,rule:F.finals.kind==="moto"?"the motos, the overall by points":""}); }
  var me=G.humans;
  var html=cols.map(function(col){
    var sn=lastNames(col.ids.map(function(id){ return {id:id}; })), four=onTV()&&cols.length===1&&col.ids.length>24;   /* (40 riders outdoors: four columns on the TV, else the sheet ran off the screen with its title, where the remote cannot reach) */
    return '<section class="mx-lu__col"><h3 class="mx-lu__h">'+esc(col.label)+' <span>'+plural(col.ids.length,"rider")+(col.rule?" · "+esc(col.rule):"")+"</span></h3>"+
      '<ol class="mx-lu__l'+(col.ids.length>(onTV()?10:20)?" is-wide":"")+(four?" is-four":"")+'" style="--lu-rows:'+Math.ceil(col.ids.length/(four?4:2))+'">'+col.ids.map(function(id,k){ var R=G.riders[id]; return '<li class="'+(me.indexOf(id)>=0?"is-me":"")+'"><span class="mx-lu__g">'+(k+1)+"</span>"+plateHTML(R)+'<span class="mx-lu__n">'+(onTV()&&R.kind!=="human"?esc(sn[id]):nameHTML(R))+'</span><span class="mx-mk mx-lu__mk" style="'+A.mkStyle(R.bike)+'">'+esc(R.bike||"")+"</span></li>"; }).join("")+"</ol></section>";
  }).join("");
  var mine=me.map(function(h){ var col=cols.filter(function(x){ return x.ids.indexOf(h)>=0; })[0]; return col?(me.length>1?G.riders[h].name+": ":"You ride ")+col.label:null; }).filter(Boolean);
  var rvs=rivStrip(cols), rvt=!!rvs&&onTV(); $("lineSheet").classList.toggle("has-rv",rvt);   /* brief 95 B: the rivals on this gate; on the TV they take the line that explains the heats */
  $("lineSheet").innerHTML='<div class="bg-sheet__grip" aria-hidden="true"></div><div class="mx-shd"><span class="bg-eyebrow">Round '+(G.ri+1)+" of "+G.cal.length+" · "+esc(c.city||c.venue)+'</span>'+
    '<h2 class="bg-sheet__title" id="lineTitle">'+(heats.length>1?(G.series==="mx"?"Today's":"Tonight's")+" heats":heats.length?(G.series==="mx"?"Today's ":"Tonight's ")+esc(heats[0].label):"The gate")+" "+realTag(G.ri)+"</h2>"+
    '<p class="bg-sheet__sub">'+(mine.length?"<b>"+esc(mine.join(" · "))+".</b>":"")+"</p></div>"+
    rvs+outStrip()+
    '<div class="mx-lu'+(cols.length>1?" is-multi":"")+'" style="--lu-cols:'+cols.length+'">'+html+"</div>"+
    '<div class="mx-sacts"><button class="bg-btn bg-btn--primary bg-btn--lg" id="lineGo" type="button" data-icon="play">'+esc(label)+'</button><button class="bg-btn bg-btn--ghost bg-btn--lg" id="lineSeason" type="button">Season</button></div>';
  var B=BG(); if(B&&B.icon) $("lineSheet").querySelectorAll("[data-icon]").forEach(function(el){ el.insertAdjacentHTML("afterbegin",B.icon(el.getAttribute("data-icon"))); });
  sheetOpen($("lineBox"),{focus:"#lineGo",onClose:function(reason){ if(reason!=="go"){ renderSeason(); setTimeout(function(){ if(onTV()&&!sheetUp()) focusTV($("goBtn")); },60); } }}); if(rvt) rivFit();
  $("lineGo").addEventListener("click",function(){ sheetClose($("lineBox"),"go"); go(); });
  $("lineSeason").addEventListener("click",function(){ sheetClose($("lineBox")); renderSeason(); });
}

/* ================= fix49: qualifying and the fantasy top five (quali.js, fantasy.js: the model; briefs 108 A, 109) =================
   The CEO (2026-12-24): "the fantasy motocross, where everybody picks their top 5 riders ... where they show you the qualifying laps and how everybody did". A new round of a season that has them
   (G.o.quali / G.o.fantasy "on"): "To qualifying" -> the qualifying sheet -> everybody's six picks, one person after the other -> the line-up -> the gate. After the round's podium: the points. The
   season screen keeps the round's times and the picks one press away and shows the fantasy table. A season saved before has neither key: qlOn() and faOn() are false and the page is what it was. */
var QL=MX.Quali||null, FA=MX.Fantasy||null;
function roundKey(){ return gk()+"|"+G.ri; }
function qlOn(){ return !!(QL&&G&&!ui.home&&!G.over&&QL.on(G)); }
function qlNow(){ var q=qlOn()&&G.ql?G.ql[G.ri]:null; return q&&q.rows?q:null; }   /* this round's times, once they are ridden */
function qlDue(){ return qlOn()&&lineupDue()&&ui.qualSeen!==roundKey(); }
function faOn(){ return !!(FA&&G&&FA.on(G)); }
function faNow(){ return faOn()&&G.fan&&G.fan.rounds?G.fan.rounds[G.ri]||null:null; }
function faPeople(F){ return Object.keys(F.sheets).filter(function(k){ return F.sheets[k].kind==="human"; }); }
function rowRider(r){ return G.riders[r.id]||{id:r.id,name:r.name,plate:r.plate,bike:r.bike,kind:"local"}; }
function isYou(n){ return /^you$/i.test(String(n||"")); }
function goWord(){ var nx=S.next(G); return ui.goSim?"Sim to results":nx.humanIn||nx.kind==="main"||nx.kind==="moto"?"To the gate":"Watch"; }
/* the next person who has not said his top five yet (asked once a round); null = nobody */
function pickNext(){
  if(!faOn()||G.over) return null; var F=FA.ensure(G); if(!F||F.locked) return null;
  if(!ui.asked||ui.asked.k!==roundKey()) ui.asked={k:roundKey(),s:{}};
  return faPeople(F).filter(function(k){ return !ui.asked.s[k]&&!FA.done(G,k); })[0]||null;
}
/* (2026-12-28, the owner: "in real life both classes practise in the morning": on a race day made from now on, raceday.js D.morning, the big class's qualifying and the picks come before the
   day's first race of the smaller class, not after it; the line-up stays right before the big class's gate) */
function dayMorning(dd){ try{ return !!(dd&&DAY&&DAY.morning&&DAY.morning(dd)&&qlDue()); }catch(e){ return false; } }   /* (nothing is worked out here: the season card must not know the times before the sheet) */
function preMorning(go,sim){
  var dd=dayDueNow(); ui.dayMo=dd&&!sim?dayRace(dd):"";   /* (the sheets' last button names the small race that comes next, not the big class's line-up; sim: that race is decided at once, the line-up is next) */
  if(qlDue()){ var q=QL.ensure(G); ui.qualSeen=roundKey(); if(q){ if(faOn()) FA.ensure(G); save(); openQuali(function(){ preMorning(go,sim); }); annShow("quali"); return; } }
  var k=pickNext(); if(k){ openPicks(k,function(){ preMorning(go,sim); }); annShow("picks"); return; }
  ui.dayMo=""; annShow(""); go();
}
/* before the first race of a round: what is still to come, one sheet after the other */
function preRound(go,label){
  if(qlDue()){ var q=QL.ensure(G); ui.qualSeen=roundKey(); if(q){ if(faOn()) FA.ensure(G); save(); openQuali(function(){ preRound(go,label); }); annShow("quali"); return; } }
  var k=pickNext(); if(k){ openPicks(k,function(){ preRound(go,label); }); annShow("picks"); return; }
  annShow(""); openLineup(go,label);
}
function sheetHead(eye,id,title,sub){ return '<div class="bg-sheet__grip" aria-hidden="true"></div><div class="mx-shd"><span class="bg-eyebrow">'+esc(eye)+'</span><h2 class="bg-sheet__title" id="'+id+'">'+esc(title)+"</h2>"+(sub?'<p class="bg-sheet__sub">'+esc(sub)+"</p>":"")+"</div>"; }
function backToSeason(){ annShow(""); if(!G||setupShown()) return; save(); if(ui.view==="season") renderSeason(); setTimeout(function(){ if(onTV()&&!sheetUp()) focusTV($("goBtn")); },60); }

/* ---- the qualifying sheet: go = what comes next (null: opened from the season screen) ---- */
function openQuali(go){
  var q=qlNow(); if(!q) return;
  var c=G.cal[q.ri], sh=/practice/i.test(q.ses[0])?["P1","P2"]:["Q1","Q2"], me=G.humans, top=q.rows[0], tv=onTV(), last=-1, out=q.rows.some(function(r){ return r.extra; });
  q.rows.forEach(function(r,i){ if(r.in) last=i; });
  function lap(i,t){ return sh[i]+"\u00a0"+(t==null?"crashed":QL.fmt(t)); }
  var tight=!tv&&top.best>=60000;   /* a phone and laps of a minute and more: the two laps have their line for themselves, the bike goes down to the next one */
  var rows=q.rows.map(function(r,i){ var st=r.extra?"":QL.story(G,r.id), mine=me.indexOf(r.id)>=0, low=[tight?r.bike:"",r.town?"from "+r.town:""].filter(Boolean).join(" \u00b7 ");
    return '<li class="'+(mine?"is-me":r.extra?"is-home":"")+(tv?" bg-focus":"")+'"'+(tv?' data-focus tabindex="-1"':"")+'><span class="mx-ql__p">'+r.place+"</span>"+plateHTML(rowRider(r))+'<span class="mx-ql__n">'+nameHTML(rowRider(r))+'</span><b class="mx-ql__t">'+esc(QL.fmt(r.best))+"</b>"+
      '<span class="mx-ql__s"><span>'+esc([tight?"":r.bike,lap(0,r.t1),lap(1,r.t2)].filter(Boolean).join(" \u00b7 "))+'</span><span class="mx-ql__g">'+(r.place===1?"fastest":"+"+(r.gap/1000).toFixed(3))+"</span></span>"+
      (low||st?'<span class="mx-ql__h">'+(low?"<i>"+esc(low)+"</i>":"")+(low&&st?" \u00b7 ":"")+esc(st)+"</span>":"")+(r.prov?'<span class="mx-ql__h">'+(isYou(r.name)?"You race anyway: a provisional start":"Races anyway: a provisional start")+"</span>":"")+"</li>"+
      (i===last&&out?'<li class="is-cut">The cut: '+esc(QL.fmt(q.bubble))+". The "+q.cut+" above race today, the riders below go home.</li>":""); }).join("");
  var own=me.map(function(h){ var r=QL.rowOf(q,h); return r?(me.length>1?r.name+" ":"")+ord(r.place)+", "+QL.fmt(r.best)+(r.note?" ("+r.note+")":""):null; }).filter(Boolean), k=go?pickNext():null;
  $("qualSheet").innerHTML=sheetHead("Round "+(q.ri+1)+" of "+G.cal.length+" · "+(c.venue||c.city),"qualTitle",q.title+" · "+q.city,"Two sessions, "+sh[0]+" and "+sh[1]+", and the best lap counts: this is how everybody did on this track today.")+
    '<div class="mx-qw"><p class="is-hot"><b>Fastest today:</b> #'+top.plate+" "+esc(top.name)+", "+esc(QL.fmt(top.best))+"</p><p><b>The track:</b> "+esc(q.kind)+"</p>"+(own.length?'<p class="is-hot"><b>'+(me.length>1?"Your riders":"You")+":</b> "+esc(own.join(" · "))+"</p>":"")+"</div>"+
    '<ol class="mx-ql">'+rows+"</ol>"+CAPSTRIP+
    '<div class="mx-sacts"><button class="bg-btn bg-btn--primary bg-btn--lg" id="qualGo" type="button">'+(!go?"Close":k?"Pick the top five":ui.dayMo?"Next: the "+ui.dayMo:"The line-up")+"</button>"+(go?'<button class="bg-btn bg-btn--ghost bg-btn--lg" id="qualSeason" type="button">Season</button>':"")+"</div>";
  sheetOpen($("qualBox"),{focus:"#qualGo",onClose:function(reason){ if(reason!=="go") backToSeason(); }});
  $("qualGo").addEventListener("click",function(){ if(!go){ sheetClose($("qualBox")); return; } sheetClose($("qualBox"),"go"); go(); });
  if($("qualSeason")) $("qualSeason").addEventListener("click",function(){ sheetClose($("qualBox")); });
}

/* ---- the picks: six places, the riders by today's time; tap a place, tap a rider (a place tapped again gives its rider back) ---- */
function finalWords(ri){ var F=S.calFormat(G,G.cal[ri]).finals; return F.races>1?"the overall of the "+(F.races===2?"two ":F.races===3?"three ":"")+(F.kind==="moto"?"motos":"Mains"):F.kind==="moto"?"the moto":"the "+(F.label||"Main Event"); }
function openPicks(key,go){
  var F=FA.ensure(G), q=qlNow(), s=F&&F.sheets[key]; if(!s||!q||F.locked){ if(go) go(); return; }
  var many=faPeople(F).length>1, n=F.bonus?6:5, slot=0, slots=[], i, box=$("pickSheet");
  function all(){ return s.p.concat(F.bonus?[s.b]:[]); }
  function lab(j){ return FA.slotName(F,j); }
  function hop(){ var a=all(), k, j, s0=slot<0?0:slot; for(k=0;k<n;k++){ j=(s0+k)%n; if(!a[j]){ slot=j; return; } } slot=-1; }   /* the next empty place, from the one just filled on; -1 = all are filled */
  hop();
  for(i=0;i<n;i++) slots.push('<button type="button" data-sl="'+i+'"></button>');
  box.innerHTML=sheetHead("Fantasy top five · round "+(F.ri+1)+" · "+q.city,"pickTitle",many?s.name+", pick your top five":"Pick your top five","Who finishes 1st to 5th in "+finalWords(F.ri)+"?"+(F.bonus?" And who finishes exactly "+FA.slotName(F,5)+"?":""))+
    '<div class="mx-pk"><div class="mx-pk__s" role="group" aria-label="Your picks">'+slots.join("")+"</div>"+
    '<ol class="mx-pk__l" aria-label="The riders, the fastest today first">'+QL.racers(q).map(function(r){ var st=[r.note,QL.story(G,r.id)].filter(Boolean).join(" · "); return '<li><button type="button" data-rd="'+esc(r.id)+'"><span class="mx-ql__p">'+r.place+"</span>"+plateHTML(rowRider(r))+'<span class="mx-ql__n">'+nameHTML(rowRider(r))+'<span class="mx-pk__tag"></span></span><b class="mx-ql__t">'+esc(QL.fmt(r.best))+"</b>"+
      (st?'<span class="mx-ql__h">'+esc(st)+"</span>":"")+"</button></li>"; }).join("")+"</ol></div>"+
    '<p class="mx-pk__rule">The exact place scores up to 25 · one place off 10 · in the top five 5'+(F.bonus?" · exactly "+esc(FA.slotName(F,5))+" 25":"")+"</p>"+CAPSTRIP+
    '<div class="mx-sacts"><button class="bg-btn bg-btn--primary bg-btn--lg" id="pickDone" type="button">Done</button><button class="bg-btn bg-btn--secondary bg-btn--lg" id="pickAuto" type="button">Fill in for me</button><button class="bg-btn bg-btn--ghost mx-pk__no" id="pickSkip" type="button">No picks today</button></div>';
  function sync(){
    var a=all(), left=a.filter(function(x){ return !x; }).length, d=$("pickDone");
    box.querySelectorAll("[data-sl]").forEach(function(b){ var j=+b.getAttribute("data-sl"), r=a[j]?QL.rowOf(q,a[j]):null, on=j===slot; b.classList.toggle("is-on",on); b.setAttribute("aria-pressed",String(on));
      b.innerHTML='<span class="mx-pk__sl">'+esc(lab(j))+"</span>"+(r?plateHTML(rowRider(r))+'<span class="mx-pk__sn mx-res__n">'+esc(A.shortName?A.shortName(r.name):r.name)+"</span>":(on?'<span class="mx-pk__sn is-none">pick</span>':"")); b.classList.toggle("is-e",!r&&on); });
    box.querySelectorAll("[data-rd]").forEach(function(b){ var j=a.indexOf(b.getAttribute("data-rd")); b.classList.toggle("is-used",j>=0); b.querySelector(".mx-pk__tag").textContent=j>=0?FA.slotName(F,j):""; });
    d.disabled=left>0; d.textContent=left?left+" more to pick":"Done"; $("pickAuto").disabled=!left;
    fitCond(box);
  }
  function placed(){ save(); sync(); if(!$("pickDone").disabled) focusTV($("pickDone")); }
  box.onclick=function(e){
    var b=e.target.closest?e.target.closest("[data-sl],[data-rd]"):null, a=all(); if(!b||F.locked) return;
    if(b.hasAttribute("data-sl")){ var j=+b.getAttribute("data-sl"); if(a[j]&&j===slot){ FA.pick(G,key,j,null); save(); } slot=j; sync(); return; }
    var id=b.getAttribute("data-rd"), at=a.indexOf(id);
    if(at>=0&&(at===slot||slot<0)){ FA.pick(G,key,at,null); slot=at; save(); sync(); return; }   /* a rider tapped again leaves the sheet */
    if(slot<0){ toast("Every place is filled: tap the place you want to change first."); return; }
    FA.pick(G,key,slot,id); hop(); placed();
  };
  function leave(){ if(!ui.asked||ui.asked.k!==roundKey()) ui.asked={k:roundKey(),s:{}}; ui.asked.s[key]=1; save(); sheetClose($("pickBox"),"go"); if(go) go(); else backToSeason(); }
  $("pickDone").addEventListener("click",leave);
  $("pickAuto").addEventListener("click",function(){ FA.auto(G,key); hop(); placed(); });
  $("pickSkip").addEventListener("click",function(){ FA.skip(G,key); leave(); });
  sync();
  sheetOpen($("pickBox"),{focus:onTV()?".mx-pk__l button":".mx-pk__s button",onClose:function(reason){ if(reason!=="go") backToSeason(); }});
  fitCond(box);
}

/* ---- the points: a person's six picks, everybody's points of the round and of the season ---- */
function fanShown(){ if(!faOn()||!G.fan) return null; var F=G.over?null:faNow(); if(F&&F.locked&&!F.old) return F; var r=G.results[G.results.length-1], L=r?FA.at(G,r.ri):null; return L&&!L.old&&L.locked?L:null; }   /* the round under way once its picks are closed, else the last one */
function fanDue(){ if(ui.home||!faOn()||!G.results.length) return false; var r=G.results[G.results.length-1], F=FA.at(G,r.ri); return !!(F&&F.res&&!F.old&&ui.fanSeen!==gk()+"|"+r.ri); }
function fanChampion(){ if(!G||!G.over||!faOn()) return null; var T=FA.standings(G); return T.length&&T[0].pts>0?T[0]:null; }
function fanText(id){ if(!faOn()) return ""; var r=FA.standings(G).filter(function(x){ return x.key===id; })[0]; return r&&r.rounds?", fantasy "+ord(r.place)+" ("+r.pts+")":""; }   /* (the record book: "312 pts, fantasy 2nd (640)") */
function fanRows(F){   /* the season's table; F: with the points of that round */
  return FA.standings(G).map(function(r){ var by=F&&F.res?F.res.byKey[r.key]:null; return '<li class="'+(r.kind==="human"?"is-me":"")+'"><span class="mx-st__p">'+r.place+'</span><span class="mx-st__n">'+esc(r.name)+(!F&&onTV()?"":r.kind==="fan"?' <span class="mx-st__x">a fan</span>':r.kind==="booth"?' <span class="mx-st__x">announcer</span>':"")+'</span><span class="mx-st__g">'+(F&&F.res?by?"+"+by.pts+" today":"":r.best?"best "+r.best:"")+'</span><span class="mx-st__v">'+r.pts+"</span></li>"; }).join("");
}
function openFan(go){
  var F=fanShown(); if(!F){ if(go) go(); return; }
  var c=G.cal[F.ri], res=F.res, ppl=faPeople(F), T=FA.standings(G), nr=T.reduce(function(m,r){ return Math.max(m,r.rounds); },0), fin=S.calFormat(G,c).finals, miss=fin.kind==="moto"?"not in the motos":fin.races>1?"not in the Mains":"not in the "+(fin.label||"Main Event");
  var HOW={"exact":"exact!","one off":"one place off","in the five":"in the top five"};
  if(res) ui.fanSeen=gk()+"|"+F.ri;
  var blocks=ppl.map(function(k){ var s=F.sheets[k], by=res?res.byKey[k]:null, head="<h3><span>"+esc(ppl.length>1||!isYou(s.name)?s.name:"Your top five")+"</span>"+(by?"<span>"+plural(by.pts,"point")+"</span>":"")+"</h3>";
    if(s.skip||!s.p) return '<section class="mx-fn">'+head+'<p class="mx-line">No picks this round.</p></section>';
    return '<section class="mx-fn">'+head+'<ol class="mx-fn__l">'+s.p.concat(F.bonus?[s.b]:[]).map(function(id,j){ var R=id?G.riders[id]:null, w=by?by.rows[j]:null;
      return '<li class="'+(w&&w.how==="exact"?"is-exact":w&&!w.pts?"is-zero":"")+'"><span class="mx-fn__s">'+(j<5?FA.slotName(F,j):"Bonus "+FA.slotName(F,5))+"</span>"+(R?plateHTML(R):"<span></span>")+'<span class="mx-fn__n mx-res__n">'+esc(R?R.name:"Nobody")+'</span><span class="mx-fn__h">'+(w&&R?esc((w.place?"finished "+ord(w.place):miss)+(w.how?" · "+HOW[w.how]:"")):"")+'</span><span class="mx-fn__v">'+(w?(w.pts?"+"+w.pts:"0"):"")+"</span></li>"; }).join("")+"</ol></section>"; }).join("");
  var one=ppl.length===1&&res?res.byKey[ppl[0]]:null, bk=res&&res.best, b=bk?F.sheets[bk]:null, bp=b?res.byKey[bk].pts:0;
  var bw=b?[bk].concat(Object.keys(res.byKey).filter(function(k){ return k!==bk&&F.sheets[k]&&res.byKey[k].pts===bp; })).map(function(k){ var nm=F.sheets[k].name; return isYou(nm)?"you":nm; }):[];   /* (a tie names them all, as on the Party TV: "you and Adam, with 48 points each") */
  $("fanSheet").innerHTML=sheetHead("Fantasy top five · round "+(F.ri+1)+" · "+(c.city||c.venue),"fanTitle",!res?"The picks are in":one?(one.pts>=127?"127 points: a perfect round!":plural(one.pts,"point")):"The points of the round",
      !res?"The points come after "+finalWords(F.ri)+".":b&&bp>0?"Best of the round: "+listNames(bw)+", with "+plural(bp,"point")+(bw.length>1?" each.":"."):"")+
    '<div class="mx-fnw'+(nr?"":" is-one")+'"><div>'+blocks+"</div>"+(nr?'<section class="mx-fn"><h3><span>The season</span><span>'+plural(nr,"round")+'</span></h3><ol class="mx-st mx-ft">'+fanRows(F)+"</ol></section>":"")+"</div>"+
    '<div class="mx-sacts"><button class="bg-btn bg-btn--primary bg-btn--lg" id="fanGo" type="button">'+(go?(G.over?"The champion":"Season standings"):"Close")+"</button></div>";
  sheetOpen($("fanBox"),{focus:"#fanGo",onClose:function(reason){ if(reason==="go") return; if(go) go(); else setTimeout(function(){ if(onTV()&&!sheetUp()) focusTV($("goBtn")); },60); }});
  fitCond($("fanSheet"));
  $("fanGo").addEventListener("click",function(){ if(!go){ sheetClose($("fanBox")); return; } sheetClose($("fanBox"),"go"); go(); });
}

/* ---- the season screen: today's fastest, the two buttons, the fantasy table ---- */
function fanAny(){ return faOn()&&FA.standings(G).some(function(r){ return r.rounds>0; }); }   /* there is a table to show */
function fanSeason(){
  var q=qlNow(), F=G.over?null:faNow(), me=G.humans, any=fanAny();
  $("qualBtn").hidden=!q; $("pickBtn").hidden=!(F&&!F.res); $("nextTwo").hidden=$("qualBtn").hidden&&$("pickBtn").hidden;
  if(F) $("pickBtn").lastChild.nodeValue=faPeople(F).length>1?"The top fives":"My top five";
  if(q){ var own=me.length===1?QL.rowOf(q,me[0]):null; $("nextSub").innerHTML+="<br><b>Fastest today:</b> "+esc(q.rows[0].name+" "+QL.fmt(q.rows[0].best)+(own&&own.place>1?" · "+(isYou(own.name)?"you were":own.name)+" "+ord(own.place):"")); }
  $("fanPanel").hidden=!any; document.body.classList.toggle("mx-fan-on",any); $("fanBtn").hidden=!fanShown()||onTV();
  if(any) $("fanList").innerHTML=fanRows(null);
}
$("qualBtn").addEventListener("click",function(){ if(!G||busy||sheetUp()) return; openQuali(null); });
$("pickBtn").addEventListener("click",function(){ if(!G||busy||sheetUp()) return; var F=faNow(); if(!F) return; if(F.locked){ openFan(null); return; }
  var L=faPeople(F), i=0; (function next(){ var k=L[i++]; if(k) openPicks(k,i<L.length?next:null); })(); });
$("fanBtn").addEventListener("click",function(){ if(!G||busy||sheetUp()) return; openFan(null); });
["qualBox","pickBox"].forEach(function(id){ $(id).addEventListener("scroll",function(){ if(ui.annShow) annCtx(); },{passive:true}); });   /* fix61: a phone on its side: the words over the sheet's head go when it scrolls away, not a tick later */

/* ================= brief 95 B: THE RIVALRIES (rivals.js: the book and every word; the Party TV and the phones say the same) =================
   The CEO (2026-12-23): "real competition between any 2 riders ... bad blood could exist between them for years. But all depends on what happens in a race". On the season screen: the hottest ones, a
   person's own first; tap one for all of them, tap a rider in the standings for his card. On the line-up: the rivals on this gate. In the race: a person's rival is marked in the timing, and a chip says when
   two rivals are wheel to wheel. After the race: what it did between them. A season saved before has no key: rvOn() is false and the page is what it was. */
var RV=MX.Rivals||null;
function rvOn(){ return !!(RV&&G&&RV.on(G)); }
function rvHas(id){ return rvOn()?RV.of(G,id,1)[0]||null:null; }
function rvAttr(id){ return rvOn()?' data-rider="'+esc(id)+'"':""; }   /* (number 19: every rider has a card now, with or without a rival) */
/* a person's biggest rival, marked in the standings as he is in the timing of a race */
function rvTag(id){ if(!rvOn()||isHumanId(id)) return ""; return G.humans.some(function(h){ var P=RV.of(G,h,1)[0]; return !!P&&(P.a===id||P.b===id); })?'<span class="mx-rvt">'+(onTV()||G.humans.length>1?"rival":"your rival")+"</span>":""; }
/* the pairs a screen shows: the people's own first, then the hottest */
function rvList(n,o){ if(!rvOn()) return []; var L=RV.top(G,0,o), mine=L.filter(function(P){ return isHumanId(P.a)||isHumanId(P.b); }), out=mine.slice(0,Math.max(1,G.humans.length>1?2:1)); L.forEach(function(P){ if(out.indexOf(P)<0) out.push(P); }); return n?out.slice(0,n):out; }
function rvRow(P,o){
  o=o||{}; var me=o.id!=null?o.id:isHumanId(P.b)&&!isHumanId(P.a)?P.b:P.a, v=RV.view(G,P,me), mine=isHumanId(P.a)||isHumanId(P.b), tag=o.btn?"button":"div", sc=o.brief?v.brief[0]:v.score;
  return "<li><"+tag+(o.btn?' type="button" data-rv="1"':"")+(o.foc?' data-focus tabindex="-1"':"")+' class="mx-rv__b'+(o.foc?" bg-focus":"")+(mine?" is-me":"")+(v.kind==="blood"?" is-blood":"")+'"><span class="mx-rv__who"><span class="mx-rv__m">'+plateHTML(G.riders[v.a])+"<span>"+esc(v.A)+'</span></span><i>and</i><span class="mx-rv__m">'+plateHTML(G.riders[v.b])+"<span>"+esc(v.B.replace(/^you$/,"You"))+"</span></span></span>"+
    '<span class="mx-rv__w">'+esc(o.word||v.word)+'</span><span class="mx-rv__h" role="img" aria-label="Heat '+v.h+' of 100"><i style="width:'+Math.max(4,v.h)+'%"></i></span>'+(v.why?'<span class="mx-rv__y">'+esc(v.why)+"</span>":"")+
    '<span class="mx-rv__s">'+(sc?"<b>"+esc(sc)+"</b> · ":"")+"<span>"+esc(o.brief?v.brief[1]:v.since)+"</span></span>"+(o.all&&v.all.length>1?'<ul class="mx-rv__all">'+v.all.filter(function(t){ return t!==v.why; }).map(function(t){ return "<li>"+esc(t)+"</li>"; }).join("")+"</ul>":"")+"</"+tag+"></li>";
}
function rivSeason(){
  var L=rvList(onTV()?2:3), any=L.length>0; $("rivPanel").hidden=!any; $("standHint").hidden=!any||onTV(); document.body.classList.toggle("mx-riv-on",any); if(!any) return;
  $("rivList").innerHTML=L.map(function(P){ return rvRow(P,{btn:true,brief:onTV()}); }).join("");
  var n=RV.top(G,0).length; $("rivBtn").hidden=onTV(); $("rivBtn").textContent=n>L.length?"All "+n+" rivalries":"The whole story";
}
/* the TV: the calendar is shorter with the rivalries under it: it rolls so that the next round stands in sight, with the one before and the ones after it */
function rivCal(){ var c=$("calList"), rl=$("rivList"); if(!c) return; if(!onTV()||!document.body.classList.contains("mx-riv-on")){ c.style.maxHeight=""; c.scrollTop=0; return; } var k=Math.min(G.ri,G.cal.length-1), nx=c.children[k]; if(!nx) return; c.style.maxHeight="";
  function fit(){ var g=c.children.length>1?c.children[1].offsetTop-c.children[0].offsetTop:nx.offsetHeight; return g>0?Math.max(1,Math.floor((c.clientHeight+g-nx.offsetHeight+1)/g)):1; }
  var n=fit(); while(n<Math.min(5,c.children.length)&&rl&&rl.children.length>1){ rl.removeChild(rl.lastElementChild); n=fit(); }   /* (five rounds stay in sight: one rivalry less when there is no room; its card opens all of them) */
  var f=Math.max(0,Math.min(k-Math.floor((n-1)/2),c.children.length-n)); var g1=c.children.length>1?c.children[1].offsetTop-c.children[0].offsetTop:0; if(g1>0) c.style.maxHeight=(n*g1)+"px";   /* (whole rows only) */ c.scrollTop=Math.max(0,c.children[f].offsetTop-c.children[0].offsetTop); }
/* number 19: how he rides (styles.js): five bars and one sentence; the same words on the Party TV and the phones */
function styCard(R){
  var Y=MX.Styles; if(!Y) return ""; var c=Y.card(R.name,MX.Season.styDev(G,R.name),G.year);
  return '<div class="mx-sty"><ul class="mx-sty__b">'+c.bars.map(function(b){ return '<li><span>'+esc(b[0])+'</span><span class="mx-sty__t" role="img" aria-label="'+esc(b[0])+' '+b[1]+' of 100"><i style="width:'+Math.max(4,b[1])+'%"></i></span></li>'; }).join("")+'</ul><p class="mx-line">'+esc(c.line)+'</p></div>';
}
/* every rivalry, or one rider's card (his place, his points and his rivals) */
function openRivals(id){
  if(!rvOn()) return; var R=id?G.riders[id]:null, L=id?RV.of(G,id):rvList(0), tv=onTV();   /* (all of them, as many as the button says) */
  var st=R?S.standings(G).filter(function(x){ return x.id===id; })[0]:null, sub=R?[R.bike,st?ord(st.place)+" with "+plural(st.pts,"point"):"",st&&st.wins?plural(st.wins,"win"):""].filter(Boolean).join(" · "):"Two riders who keep meeting on the track. The game makes it all up from what happened in its own races.";
  $("rivSheet").innerHTML=(R&&MX.RCard?'<div class="bg-sheet__grip" aria-hidden="true"></div><h2 class="bg-sheet__title" id="rivTitle" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">#'+esc(R.plate)+" "+esc(R.name)+"</h2>":sheetHead(G.year+" "+LONG[G.series]+(R?" · rider card":""),"rivTitle",R?"#"+R.plate+" "+R.name:"Rivalries",sub))+
    (R?'<div id="rcMount"></div>':"")+(R&&L.length?'<h3 class="mx-duels">The duels</h3>':"")+
    (L.length?'<ol class="mx-rv'+(L.length===1?" is-one":"")+'">'+L.map(function(P){ return rvRow(P,{all:true,id:id,foc:tv}); }).join("")+"</ol>":(R&&MX.RCard?"":'<p class="mx-line">No rival yet.</p>'))+
    '<div class="mx-sacts"><button class="bg-btn bg-btn--primary bg-btn--lg" id="rivClose" type="button">Close</button></div>';
  sheetOpen($("rivBox"),{focus:"#rivClose"});
  if(R&&MX.RCard&&$("rcMount")){ var cm=A.mk(R.bike); MX.RCard.mount($("rcMount"),{name:R.name,num:R.plate,color:cm[0],accent:cm[0]==="#f2f4f8"?"#183a8c":(cm[1]==="#0b0a12"?"#16161c":"#f2f2f6"),bike:R.bike,year:G.year,dev:MX.Season.styDev(G,R.name),sub:sub.replace(R.bike,"").replace(/^[\s·]+/,""),form:MX.RCard.formOf(G,R.id)}); }   /* number 19: his picture, five bars, a sentence, his form */
  $("rivClose").addEventListener("click",function(){ sheetClose($("rivBox")); });
}
$("rivBtn").addEventListener("click",function(){ if(!G||busy||sheetUp()) return; openRivals(null); });
$("rivList").addEventListener("click",function(e){ if(!G||busy||sheetUp()||!(e.target.closest&&e.target.closest("[data-rv]"))) return; openRivals(null); });
function rvTap(e){ var li=e.target.closest?e.target.closest("[data-rider]"):null; if(!li||!G) return; var id=li.getAttribute("data-rider"); if(sheetUp()){ sheetClose($("fullBox"),"go"); setTimeout(function(){ openRivals(id); },80); } else openRivals(id); }
$("standList").addEventListener("click",rvTap); $("fullSheet").addEventListener("click",rvTap);
/* the line-up: the rivals who race tonight, and where they meet */
function rivStrip(cols){
  if(!rvOn()) return ""; var tv=onTV(), ids=[], at={}; cols.forEach(function(c,i){ c.ids.forEach(function(x){ ids.push(x); at[x]=i; }); }); var L=rvList(2,{ids:ids}); if(!L.length) return "";
  function word(P){ return cols.length<2?"":at[P.a]===at[P.b]?(tv?"Rivals, both in ":"Both in ")+cols[at[P.a]].label:tv?"Rivals, in different heats":"Different heats"; }
  return '<section class="mx-rvst">'+(tv?"":"<h3>Rivals "+(G.series==="mx"?"today":"tonight")+"</h3>")+'<ol class="mx-rv" style="--n:'+L.length+'">'+L.map(function(P){ return rvRow(P,{word:word(P),brief:tv}); }).join("")+"</ol></section>";
}
/* the TV: the line-up with the rivals stands on one screen: a name, a sentence or a row of team counts that does not fit its line takes the condensed face (more makes than that: a second row) */
function rivFit(){
  function cut(n){ return A.cut?A.cut(n):n.clientWidth>0&&n.scrollWidth>n.clientWidth+0.5; }   /* (art.js cut: a name a fraction of a pixel too wide was drawn "Jeremy McGra..." and counted as whole) */
  function set(L,sel){ L=[].slice.call(L); L.forEach(function(n){ n.classList.remove("is-cond","is-two"); }); if(L.some(cut)) L.forEach(function(n){ n.classList.add("is-cond"); }); if(sel&&L.some(cut)) L.forEach(function(n){ n.classList.add(sel); }); }
  function go(){ var el=$("lineSheet"); set(el.querySelectorAll(".mx-lu__tm"),"is-two"); [].forEach.call(el.querySelectorAll(".mx-rv__b"),function(b){ set(b.querySelectorAll(".mx-rv__m > span:last-child")); set(b.querySelectorAll(".mx-rv__y")); }); }
  go(); if(window.requestAnimationFrame) requestAnimationFrame(go); condReady(go);
}
/* number 11: the fight after the flag and the officials' ruling (fights.js), one plain sentence on the results */
function fightResult(){ var F=MX.Fights, t=F&&F.sheet&&G?F.sheet(G):null; return t&&t.text?'<p class="mx-line"><b>Fight:</b> '+esc(t.text)+"</p>":""; }
function rivResult(){ var t=rvOn()?RV.after(G):""; return t?'<p class="mx-line"><b>Rivals:</b> '+esc(t)+"</p>":""; }
/* the race on now: { mark: { seat of a person's rival }, L: [[seat, seat, heat]] } (tm.rv: the pairs on this gate) */
function rivRace(){
  var rc=ui.rc; if(!rvOn()||!rc||!rc.tm||!rc.tm.rv||!rc.tm.rv.length) return null; if(ui.rvR===rc) return ui.rvK;
  var m={}, my={}; rc.tm.rv.forEach(function(x){ [[x[0],x[1]],[x[1],x[0]]].forEach(function(q){ if(isHumanId(seatId(q[0]))&&my[q[0]]==null){ my[q[0]]=q[1]; m[q[1]]=1; } }); }); ui.rvR=rc; ui.rvK={mark:m,my:my,L:rc.tm.rv}; return ui.rvK;
}
function rivYou(s,rows,pre){
  var K=rivRace(), o=K&&K.my[s]!=null?K.my[s]:null; if(o==null) return ""; var R=G.riders[seatId(o)], a=null, b=null; rows.forEach(function(r){ if(r.s===s) a=r; if(r.s===o) b=r; }); if(!a||!b||a.dnf||a.status==="out") return "";
  var t=pre?"is on this gate":b.dnf||b.status==="out"?"is out of the race":a.gs!=null&&b.gs!=null?(Math.abs(b.gs-a.gs)<0.05?"right beside you":MX.Time.secText(Math.abs(b.gs-a.gs),1)+(b.place<a.place?" ahead":" behind")):b.place<a.place?"ahead":"behind";
  return "<span><b>Your rival "+esc(RV.nameOf(G,R.id))+"</b> "+t+"</span>";
}
/* two rivals within a second of each other: a small line over the picture says who, for as long as it lasts (a person's own rival always; the others when it is worth it: in the top ten) */
function rivChip(rows,K){
  var el=$("rivChip"), Tk=track(); if(!el) return; var t="", at={}; if(K&&ui.rc&&ui.rc.phase!=="gate"&&!ui.rc.over&&Tk&&Tk.clock&&Tk.clock()>=RV.K.open){ rows.forEach(function(r,i){ at[r.s]=i; });
    for(var i=0;i<K.L.length&&!t;i++){ var x=K.L[i], p=at[x[0]], q=at[x[1]]; if(p==null||q==null||Math.abs(p-q)!==1||(K.my[x[0]]==null&&K.my[x[1]]==null&&(x[2]<RV.K.tell||Math.min(p,q)>9))) continue; var f=rows[Math.max(p,q)], a=rows[Math.min(p,q)]; if(f.status!=="run"||a.status!=="run"||!(f.int!=null&&f.int<=1)) continue; t="Rivals: "+RV.nameOf(G,seatId(a.s))+" and "+RV.nameOf(G,seatId(f.s))+", "+ord(a.place)+" and "+ord(f.place); } }
  if(t){ ui.rvT=Date.now(); if(el.textContent!==t) el.textContent=t; } else if(el.textContent&&Date.now()-(ui.rvT||0)>1500) el.textContent="";
}

/* ================= sheets ================= */
function sheetOpen(el,o){ var B=BG(); if(el.id==="resBox"||el.id==="podBox") ["skipBox","boardBox"].forEach(function(id){ var q=$(id); if(q&&q!==el&&(q.classList.contains("show")||(B&&B.sheet&&B.sheet.isOpen(q)))) sheetClose(q); });   /* the race ended while "Skip to the finish?" or the board was open: they do not stay stacked under the result (audit) */
  el.classList.add("show"); if(luxe()&&!B.sheet.isOpen(el)) B.sheet.open(el,o); else if(!luxe()){ var f=el.querySelector((o&&o.focus)||"button"); if(f) try{ f.focus(); }catch(e){} } }
function sheetClose(el,reason){ var B=BG(); el.classList.remove("show"); if(B&&B.sheet&&B.sheet.isOpen(el)) B.sheet.close(el,reason); }
function closeSheets(){ ["resBox","podBox","fullBox","newBox","boardBox","lineBox","skipBox","timesBox","qualBox","pickBox","fanBox","rivBox"].forEach(function(id){ var el=$(id); if(el.classList.contains("show")||(BG()&&BG().sheet&&BG().sheet.isOpen(el))) sheetClose(el,"go"); }); }
function hintSync(){
  var B=BG();
  if(luxe()) ["resBox","podBox","fullBox","newBox","boardBox","lineBox","skipBox","timesBox","qualBox","pickBox","fanBox","rivBox"].forEach(function(id){ var el=$(id); if(el&&el.classList.contains("show")&&!B.sheet.isOpen(el)) el.classList.remove("show"); });
  /* a sheet closed by Back on the TV (the podium, All riders): the ring goes back to the main action, never left on the page body */
  if(!onTV()) return;
  var tries=0;
  (function again(){
    if(tries++>6) return;
    setTimeout(function(){
      if(!G||setupShown()) return;
      if(sheetUp()||busy) return again();   /* a sheet still closing, or the next one opening: look again */
      var a=document.activeElement, shut=a&&a.closest&&a.closest("#resBox,#podBox,#fullBox,#newBox,#winBox,#boardBox,#lineBox,#skipBox,#timesBox,#qualBox,#pickBox,#fanBox,#rivBox");
      var fine=a&&a!==document.body&&a.isConnected&&!a.hidden&&!shut&&a.getClientRects().length&&(!a.checkVisibility||a.checkVisibility({visibilityProperty:true}));
      if(!fine) focusTV(mainControl());
    },tries===1?260:180);
  })();
}
document.addEventListener("bgui:sheet",hintSync); document.addEventListener("bgui:win",function(e){ if(e.detail&&!e.detail.open) hintSync(); });

/* [bcast] ================= the broadcast's music (mxshow S0: the CEO's picks on today's screens) =================
   mxwar/mxmusic.js decides what plays (the same director as the Party TV's, so both play the same music at the same moments); this page only tells it what
   the screen shows (bcSync, after the task, so a sheet that closes and the next that opens count once): the Menu, the season screen (a round that comes up:
   its open, once), a race's results (the round's last race: the post-race music), the podium, the race (no music from the gate to the flag), the flag (the
   checkered fanfare on a Main or the round's last race), the season's end. The broadcast mixer (Sound.mix "broadcast") ducks the music under every booth
   line. The Menu's Music credits sheet lists every track with its licence (the CC BY lines in full). Without mxmusic.js / mxsound.js: today's playlist. */
var BCM=null, bcT=0;
function bcNew(){ if(!G||G.over||G.race) return null; var RG=G.round; if(RG&&RG.races.some(function(r){ return r.res; })) return null; return gk()+"|"+G.sid+"|"+G.ri; }
function bcMoment(){
  if(!G||setupShown()) return ["menu"];
  if(sheetIsOpen("podBox")){ var rs=G.results[G.results.length-1]; return ["podium",{round:gk()+"|"+G.sid+"|"+(rs?rs.ri:G.ri)}]; }
  if(sheetIsOpen("resBox")) return ["results",{last:!!ui.pendRound,G:G}];
  if(G.over) return ["over"];
  if(ui.view==="race"&&ui.rc) return [ui.rc.over?"flag":"race"];
  return ["season",{round:bcNew()}];
}
function bcSync(){ if(!BCM||bcT) return; bcT=setTimeout(function(){ bcT=0; try{ var m=bcMoment(); BCM.at(m[0],m[1]); }catch(e){} },0); }
function bcFlag(fx){
  if(!BCM){ Sound.sfx(fx); return; }
  var rc=ui.rc, fin=!!rc&&(rc.kind==="main"||!G.round);   /* a Main, or the race that ended the round (season.js endRound clears G.round) */
  BCM.at("flag"); BCM.flag(fin,fx);
}
function bcCredits(){
  if(!BCM) return;
  BCM.credits().then(function(list){
    var sh=$("credSheet"); if(!sh) return;
    sh.innerHTML='<div class="bg-sheet__grip" aria-hidden="true"></div><div class="mx-shd"><span class="bg-eyebrow">Music</span><h2 class="bg-sheet__title" id="credTitle">Music credits</h2>'+
      '<p class="bg-sheet__sub">Every track you hear in Motocross War, by its author and under its licence.</p></div>'+MX.Music.creditsHTML(list,{tv:onTV()})+
      '<div class="mx-sacts"><button class="bg-btn bg-btn--primary bg-btn--lg" id="credClose" type="button">Close</button></div>';
    sheetOpen($("credBox"),{focus:"#credClose"});
    $("credClose").addEventListener("click",function(){ sheetClose($("credBox")); });
  });
}
if(MX.Music&&window.Sound&&Sound.mix&&Sound.show){
  try{ Sound.mix.profile("broadcast"); BCM=MX.Music.create({pkg:"base",game:GAME}); }catch(e){ BCM=null; try{ console.warn("mxwar: the music director is off:",e&&e.message); }catch(x){} }
}
if(BCM){
  document.addEventListener("bgui:sheet",bcSync); document.addEventListener("bgui:win",bcSync);
  if($("musicSec")){ $("musicSec").hidden=false; $("credBtn").addEventListener("click",bcCredits); }
}
/* [/bcast] */

/* ================= keys, the remote's Back ================= */
function backStep(){
  if(!setupShown()&&G&&ui.view==="race"&&pipBig()){ setPip(false,true); return "cards"; }
  if(!setupShown()&&G&&ui.view==="race"&&ui.std){ setStd(false); focusTV($("stdBtn")); return "standings"; }
  if(!setupShown()&&G){ $("menuBtn").click(); return "menu"; }
  if(G&&$("resumeBtn").style.display!=="none"&&!ui.cont){ $("resumeBtn").click(); return "resume"; }
  return false;
}
document.addEventListener("visibilitychange",function(){ if(!document.hidden&&G&&!busy) drive(); });
/* the caption band is measured from the arena's height: when the arena changes size by itself (the TV's log fills up, a sheet's scrollbar) the lane follows;
   only with the announcers on (Off leaves the page's own layout exactly as it was) */
if(window.ResizeObserver){ try{ var roT=0, roH=-1; new ResizeObserver(function(){ var a=$("arena"), h=a?a.clientHeight:0; if(h===roH) return; roH=h; if(!G||setupShown()||ui.view!=="race"||!ui.rc||!capBandH()) return; cancelAnimationFrame(roT); roT=requestAnimationFrame(function(){ if(capBandH()) layoutArena(); }); }).observe($("arena")); }catch(e){} }
var rsz=0;
window.addEventListener("resize",function(){ clearTimeout(rsz); rsz=setTimeout(function(){ if(!G||setupShown()) return; if(ui.view==="race"&&ui.rc){ layoutArena(); if(!busy) renderRace(); else trackSync(ui.rc.phase==="gate"); } else if(ui.view==="season") renderSeason(); },140); });

document.addEventListener("DOMContentLoaded",function(){
  try{ if(document.fonts&&document.fonts.load) COND.forEach(function(c){ document.fonts.load(c).catch(function(){}); }); }catch(e){}   /* review fix: the condensed face loads early (44 KB), ready for the board and the results */
  register();
  mountNames(); drawRiders();
  var B=BG();
  if(B&&B.stage) B.stage(GAME,{frames:"#arena"}); else Skins.apply(GAME);
  if(B&&B.back) B.back.on(backStep);
  else window.__tvBack=function(){
    if(window.Sound&&Sound.panelOpen&&Sound.panelOpen()){ Sound.closePanel(); return "panel"; }
    var r=backStep(); if(r) return r;
    location.href=$("homeBtn").getAttribute("href"); return "hub";
  };
  if(!B||!B.effects) return;
  document.documentElement.classList.add("mx-luxe");
  if(B.icon) document.querySelectorAll("[data-icon]").forEach(function(el){ if(!el.querySelector("svg")) el.insertAdjacentHTML("afterbegin",B.icon(el.getAttribute("data-icon"))); });
  var hub=hubHref(); ["homeBtn","backHub","winHome"].forEach(function(id){ var a=$(id); if(a) a.setAttribute("href",hub); });
  saveBar.refresh(); deviceCopy(); drawSetup();
  if(ui.cont&&!G) focusTV($("resumeBtn")); else if(!G) focusTV($("startBtn"));   /* a TV page opens with the Start button marked */
  document.addEventListener("bgui:tv",function(){ deviceCopy(); syncStart(); if(G&&!setupShown()&&!busy) setView(ui.view); });
});

/* ================= the TV race fills the screen =================
   The audit: "a bar above and a bar below take a fifth of the picture all race long". Once the gate has dropped, the top bar, the bottom bar (buttons, status, hint) and the camera button fade
   away after 4 seconds; any key (or the pointer) brings them back for 4 seconds, and that first key only wakes them. The timing list, the clock and the captions stay. At the gate, over a sheet,
   at the flag and on every other screen the bars stay on. */
var HUD={last:Date.now(),off:false,hold:1000};   /* (package 14: the bars go 1 s after the gate; a key press brings them back for 4 s) */
function hudWanted(){ var rc=ui.rc; return onTV()&&ui.view==="race"&&!!rc&&rc.phase!=="gate"&&(!rc.over||!!(V3&&V3.fightBusy&&race3D()&&V3.fightBusy()))&&race3D()&&!setupShown()&&!sheetUp()&&!resultsOpen()&&!ui.std&&!hold3D()&&!flyOn(); }
function hudSet(off){ if(off===HUD.off) return; HUD.off=off; document.body.classList.toggle("mx-hud-off",off); }
function hudPoke(){ HUD.last=Date.now(); if(HUD.off||hudWanted()) HUD.hold=4000; if(HUD.off){ hudSet(false); return true; } return false; }
function hudTick(){
  var rc=ui.rc; document.body.classList.toggle("mx-atgate",ui.view==="race"&&!!rc&&rc.phase==="gate");
  if(!hudWanted()){ hudSet(false); HUD.last=Date.now(); HUD.hold=1000; return; }
  if(Date.now()-HUD.last>HUD.hold) hudSet(true);
}
if(onTV()){
  setInterval(hudTick,250);
  window.addEventListener("keydown",function(e){ var back=e.key==="Escape"||e.key==="Backspace"||e.key==="GoBack"||e.keyCode===4; if(HUD.off&&hudWanted()&&!back){ e.preventDefault(); e.stopPropagation(); } hudPoke(); },true);
  ["mousemove","pointerdown","touchstart"].forEach(function(n){ window.addEventListener(n,hudPoke,true); });
  document.addEventListener("focusin",function(e){ var t=e.target, h=$("hintOk"); if(h&&t&&t.closest&&t.closest("#acts")&&t.id!=="flipBtn"){ var l=t.textContent.replace(/\s+/g," ").trim(); if(l) h.textContent=l; } });   /* (the OK hint names the button the focus is on) */
}
readRiders();
(function(){ var st=null; try{ st=Saves.get?Saves.get(GAME,"settings"):null; }catch(e){} if(st&&st.data) try{ applySettings(st.data); }catch(e){} })();
/* the announcers: the booth, its captions (the band under the track; one on top for the sheets and the season) and its mode on the page */
if(MX.Booth&&MX.Announce&&window.BGVoice){
  try{
    BOOTH=MX.Booth.create({speed:function(){ return cfg.speed; },ctx:annCtx,sayNames:annNames,onChange:annMode,onStory:annStory,picture:annPicture,cutReady:annCut,onVoice:annVoice,clock:annClock,career:annCareer});
    capEls=BOOTH.attach({band:$("capBand"),top:document.body})||null;
    if(capEls&&capEls.top) capEls.top.el.classList.add("mx-capfix");
    if(capEls&&capEls.band){ var idle=document.createElement("span"); idle.className="mx-capidle"; idle.textContent="Adam and Eric on the call"; $("capBand").appendChild(idle); }
    window.BGVoice.onReady(function(){ drawAnn(); });
    annMode();
  }catch(e){ BOOTH=null; try{ console.warn("mxwar: announcers off:",e&&e.message); }catch(x){} }
}
Sound.mountButton();
/* [bcast] the CEO's picks when the package is on (mxmusic.js), else today's synthesized playlist */ if(BCM) bcSync(); else Sound.music(GAME); /* [/bcast] */
deviceCopy(); drawSetup(); saveBar.refresh(); showSetup(true); contOffer();
if("serviceWorker" in navigator){ navigator.serviceWorker.register("sw.js").catch(function(){}); }
window.__mxwar={card:function(id){ openRivals(id); },get G(){ return G; },get day(){ return DAY; },goClick:goClick,get booth(){ return BOOTH; },get v3(){ return V3; },get v3state(){ return v3state; },use3D:function(){ return use3D(); },race3D:function(){ return race3D(); },hold3D:function(){ return hold3D(); },gfx:gfx,setGfx:setGfx,camNext:camNext,rows:function(){ return liveRows(); },drawTower:drawTower,toSeason:function(){ ui.rc=null; setView("season"); drive(); },cfg:cfg,ui:ui,drive:drive,act:act,simNow:simNow,enterRace:enterRace,startSeason:startSeason,loadSeason:loadSeason,
  handRes:function(x,live){ handResShow(x||{rc:ui.rc,me:-1},!!live); },handResHide:handResHide,
  state:function(){ return {busy:busy,gen:gen,view:ui.view,intent:intent,phase:ui.rc?ui.rc.phase:null,battle:ui.rc?ui.rc.battle:null,over:G?G.over:null,finished:ui.finished,winShown:ui.winShown}; }};
})();
