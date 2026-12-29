/* MOTOCROSS WAR — the booth: the page's side of the announcers. It puts the commentator (mxwar/announce.js, MXWar.Announce) on the air through
   the shared voice (ui/voice.js, window.BGVoice: speech, captions, the duck hooks) and keeps the settings, the pause, the save and the
   start procedure. ONE booth for the phone / TV game page (mxwar/game.js) and for the Party TV host (firestick/games/mxwar.js): both make the
   same calls, so what one says the other says (the CEO's Party parity rule). No game rules in here, no DOM of its own (the caption strips are
   BGVoice's, the page mounts them). It never breaks the game: every call is guarded, a failing commentator or voice means a silent booth.

     var booth = MXWar.Booth.create({ speed: fn -> "slow"|"medium"|"fast", ctx: fn -> {hold, quiet}, onStory, sayNames: fn -> {typed name: respelling},
                                       clock: fn -> {t, rate} (the race clock the picture is at), estimate: fn(line) -> ms, voice, announce, now, timer:false (tests),
                                       career: fn(name) -> the person's earlier seasons on this device (mxann4: MXWar.Journal.career) });
     booth.feed(G, events)            the SAME event array the page plays (startRace, step / apply, simRace); skipped while the announcers are Off
     booth.shown(kind, info)          the race view's moments: "crash" {s}, "holeshot", "checkered" (2D); "pass" {s}, "lapped" {s, by} (3D, later)
     booth.shot(shot) / booth.setTrack({layout, sectionAt}) / booth.setLapMs(ms)    the camera director / the track / a compressed lap, for the 3D view
     booth.flight({site, kind, ms, venue}, year) / booth.flightEnd(cut)   (brief 118) the lens flies over the place before the first race of a round: two or three true lines about it, the crowd under them; the commentator waits meanwhile
     booth.gate({G, key, people, drop(), stage(name)})   the start procedure (the opening, the 30-second board, sideways, the drop); .go() = a tap
     booth.state() / booth.restore(st) / booth.newSeason(st)         what a save keeps (the variety memory) / a fresh commentator
     booth.phase("quali" | "picks", {G}) / booth.phase("showend", {keep})   (fix61) the qualifying screen and the picks screen are up / gone: the announcers talk about today's times, then each
                                     names his favorite (announce.js show61); keep = they may finish (the TV's line-up), without it what is not said yet is dropped
     booth.settings() / booth.set(key, value)   mode "voice" | "captions" | "off", chatter "less" | "normal" | "more", vol 0.2..1, a / b (voice names)
     booth.voiceStatus() / booth.testVoice()   (fix46b) the plain sentence "Voice: ON, male English voice X" / "Voice: OFF because ..." and the Test voice button
     booth.hearList() / booth.hearNames({onName(i, entry, n), done(count, cut)}) / booth.stopHear()   (fix10) "Hear the rider names": the announcer's voice says 8 hard names one after another, the page shows each as it is spoken
     booth.settings() also has energy "calm" | "lively" | "fired" (brief 71, the CEO 2026-12-22 "the announcers should show enthusiasm in their voice when anything major happens"; default "fired", "Fired up"):
       how far a BIG / HUGE line is shouted (ui/voice.js THE SHOUT: contour, short breathless phrases, a shout opener first, rate and pitch up, the level steps with the call) and whether the crowd answers it
       (MXWar.Engine.roar: the crowd swells under the line's start and falls after). "calm" = the voice exactly as it was before this setting, no swell.
     booth.bigMoment() / MX.Booth.bigMoment(cb)   "Hear a big moment": a crash call and a win call said at HUGE in the chosen energy, the crowd swelling under each (the Party lobby has no booth: the MX.Booth one reads the stored setting)
     booth.voices() / booth.sample(who, queue, lv)   the pickers' list (every English voice the device has, best quality first, each with its tier: natural / good / standard / basic; level = the tier of the voice in use; la / lb = friendly names, why / info = why there is only captions and what the device has) / a test line in a voice (at level lv)
     MX.Booth.voiceLabel(v)                  (v48) the one text for a voice in a picker: "Guy Online (Natural) · natural quality · en-US" (solo Menu and Party TV lobby show the same words)
   A line's intensity (line.lv: 0 calm, 1 lively, 2 BIG, 3 HUGE, decided in announce.js by intensity.js) reaches the voice as its tier "T"+lv: the
   device voice lifts its rate and pitch a little by level and the caption marks a BIG or HUGE line; a HUGE line is an interrupt that nothing cuts.
     booth.attach(hosts)              mounts the caption strips: {band: element, top: element}
   ctx() is asked on every tick (150 ms): hold = the game is paused (the Menu): the commentator is paused too and the voice stops; quiet = a sheet
   that must stay silent is open (the battle board, the race times ...): the voice stops and the lines meant for that time are dropped. Time is
   the page's own clock (performance.now). Node: module.exports = MXWar.Booth. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Booth) return;
var KEY="bg_mxwar_ann", SAYKEY="bg_mxwar_say";
var MODES=["voice","captions","off"], CHAT=["less","normal","more"], ENERGY=["calm","lively","fired"], ROARK={fired:1,lively:0.7};
function lsGet(k){ try{ return JSON.parse(g.localStorage.getItem(k)||"null"); }catch(e){ return null; } }
function lsSet(k,v){ try{ g.localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
/* number 28: the recorded announcers (boothclips.js) are the voices while their index is there and the switch is on: the device voice never speaks then */
function recOn(){ var BC=MX.BoothClips; try{ return !!(BC&&BC.on&&BC.on()); }catch(e){ return false; } }
function str(s,n){ return String(s==null?"":s).slice(0,n||80); }
function cleanSettings(x){
  var d={mode:"voice",chatter:"normal",vol:1,a:"",b:"",energy:"fired"};
  if(x&&typeof x==="object"){
    if(MODES.indexOf(x.mode)>=0) d.mode=x.mode;
    if(ENERGY.indexOf(x.energy)>=0) d.energy=x.energy;
    if(CHAT.indexOf(x.chatter)>=0) d.chatter=x.chatter;
    if(+x.vol>0) d.vol=clamp(+x.vol,0.2,1);
    d.a=str(x.a); d.b=str(x.b);
  }
  return d;
}

/* ---- the music ducks under a line: Sound.duck(on) (sound.js; a page without it ignores this). The hooks go on the shared voice ONCE; a line
        that follows another within half a second keeps the music down (no pumping between two lines) ---- */
var duckOn=false, duckT=0, duckLv=0;
/* a HUGE shout (Announcer energy on) tells the mixer its level: the race bus (the crowd) is held back 3 dB instead of 5 under it (sound.js DUCK.raceHuge), so the swell comes through while the music stays down */
function callDuck(on,lv){ try{ var S=g.Sound; if(!S) return; if(lv>=3&&S.mix&&typeof S.mix.duck==="function") S.mix.duck(on,{lv:lv}); else if(typeof S.duck==="function") S.duck(on); }catch(e){} }
function duck(on,lv){
  clearTimeout(duckT); lv=lv|0;
  if(on){ if(!duckOn){ duckOn=true; duckLv=lv; callDuck(true,lv); } else if((lv>=3)!==(duckLv>=3)){ duckLv=lv; callDuck(true,lv); } return; }
  duckT=setTimeout(function(){ if(duckOn){ duckOn=false; duckLv=0; callDuck(false,0); } },500);
}
function lvOfItem(it){ return it&&it.energy&&it.tier==="T3"?3:it&&it.energy&&it.tier==="T2"?2:0; }
function hookVoice(V){
  if(!V||V.__mxBooth||typeof V.onStart!=="function") return;
  try{ V.__mxBooth=true; V.onStart(function(it){ duck(true,lvOfItem(it)); }); V.onEnd(function(){ duck(false); }); }catch(e){}
}
/* the crowd answers a BIG / HUGE call, timed to the line's start (mxsound.js MXWar.Engine.roar); not at Calm */
function roar(energy,tier,est){
  try{ var EN=MX.Engine; if(!energy||energy==="calm"||(tier!=="T3"&&tier!=="T2")||!EN||typeof EN.roar!=="function") return ""; return EN.roar(tier==="T3"?3:2,est,ROARK[energy]||1); }catch(e){ return ""; }
}

/* ---- brief 84: A FALL IS ALWAYS A SHOUT (the CEO, 2026-12-23: "When the riders fall, the announcers voice should be amplifier and the focus should continue on the race itself like the holeshot, then cut to
   the crash") ----
     The caller's call of a fall is BIG whoever goes down, and HUGE when it is one of the first three, a person's rider, more than one rider, or somebody thrown over the high side: the full volume, the shout's pitch and
     pace. Under it the bikes are at about 40 % (the mixer's duck and mxsound.js E.fallDuck together) and come back slowly; the crowd gasps as he goes down and swells under the call. Announcer energy scales it as it
     scales every shout; at Calm a fall is still said a level above the talk, with the bikes further down.
     And it comes AT the fall. The picture shows a fall up to 1.7 s before the engine's own event reaches the commentator, so the view's word ("he is down now") found no call to pull, and the call of a rider who was not
     on the leader's lap then waited half a lap (measured: 20 and 44 s after the fall). B.feed says it again once the event is in. Nothing here makes or changes a line: which words, about whom, is announce.js. */
var FALLEV={crash_remount:1,crash_out:1,crash_pile:1,multi_crash:1}, FALLK={3:0.60,2:0.75};
/* the engine's word of a fall that happens now (beat.js bridge.down: a crash with no cards in the same breath); a whole lap's events, a race skipped to its end: null */
function fallNow(evs){ var c=[], i, e; for(i=0;i<evs.length;i++){ e=evs[i]; if(!e) continue; if(e.e==="reveal"||e.e==="race"||e.e==="gate"||e.e==="raceDone"||e.e==="roundDone") return null; if(e.e==="crash"||e.e==="pileup") c.push(e); } return c.length?c:null; }
/* what the opening of a race is made of (announce.js: the round's show open, the race intro, the engines): the start procedure waits for these */
var OPENING={show_open:1,party_welcome:1,smx_playoff:1,triple_crown:1,championship_math:1,race_intro_heat:1,race_intro_semi:1,race_intro_lcq:1,race_intro_qual:1,race_intro_main:1,race_intro_moto:1,engines:1,
  season_story:1,career_note:1,analyst_pick:1,rival_gate:1};   /* mxann4: the storylines coming in, the person's earlier seasons, the pick */
OPENING.quali_open=OPENING.quali_story=OPENING.wes_pick=OPENING.talk_place=1;   /* fix61: today's qualifying, Wes's favorite, a fact about the place */
var T={openMin:1800,openMax:32000,openTail:600,lineupAfter:1500,stageMin:900,noLine:900,boardHold:1800,boardCap:11000,sideHoldLo:2600,sideHoldHi:4200,sideCap:14000,rev:2200,after:800};   /* rev: the engines' rev before the drop (brief 91); after: the booth stays quiet this long after the drop (2026-12-28: under the start's call, announce.js 0.9 s) */
/* Game speed Fast: the same show, about a third shorter (the opening is let run to 14 s, the holds are half as long: the gate drops after about 24 s instead of 37-40 s); Medium and Slow keep the full procedure */
var TFAST={openMin:1500,openMax:14000,openTail:400,lineupAfter:1200,stageMin:700,noLine:600,boardHold:900,boardCap:6000,sideHoldLo:1400,sideHoldHi:2400,sideCap:8000,rev:1800,after:700};

function create(o){
  o=o||{};
  var AN=o.announce||MX.Announce, V=("voice" in o)?o.voice:g.BGVoice;
  var now=o.now||function(){ return g.performance&&g.performance.now?g.performance.now():Date.now(); };
  var storeKey=o.store===false?null:(o.storeKey||KEY);
  var S=cleanSettings(storeKey?lsGet(storeKey):null);
  var hushT=0;   /* brief 91: the booth says nothing from the start of the engines' rev until a moment after the drop (0 = off; Infinity = the rev is on; else the wall time it ends) */
  var ann=null, inflight=0, held=false, quiet=false, fed={}, strips=[], gate=null, timer=0;
  var B={_inflight:function(){ return inflight; }};

  function speedNow(){ var s=typeof o.speed==="function"?o.speed():o.speed; return s==="slow"||s==="fast"?s:"medium"; }
  function sayMap(){ var m=null; try{ m=typeof o.sayNames==="function"?o.sayNames():o.sayNames; }catch(e){ m=null; } return m&&typeof m==="object"?m:{}; }
  function on(){ return S.mode!=="off"; }

  /* ---------------- the commentator ---------------- */
  /* brief 84: the falls the picture has just shown ({s, at, info}: 8 s of them), and the line on the air */
  var falls=[], onAir=null, segLast=null, segWait=null;   /* (2026-12-28: the last line of a show's picture heard, the one on its way: picture and words change together) */
  function fallOf(s){ for(var i=falls.length-1;i>=0;i--) if(falls[i].s===s&&now()-falls[i].at<8000) return falls[i].info; return null; }
  function bigFall(i){ return !!i&&((i.rank!=null&&i.rank>=0&&i.rank<3)||!!i.me||(i.ck==="highside"&&(i.sev>0.6||i.kind==="out"))); }
  /* the level of the call of a fall: 0 = this line is not one */
  function fallLv(line){ if(!FALLEV[line.ev]||line.who!=="a"||line.follow) return 0; var f=line.facts||{}, L=f.crash||[], p=f.place|0; return (line.lv|0)>=3||L.length>1||(p>0&&p<=3)||L.some(function(x){ return bigFall(fallOf(x.s)); })?3:2; }
  function fallDuck(lv,est){ try{ var EN=MX.Engine; if(EN&&typeof EN.fallDuck==="function") EN.fallDuck(S.energy==="calm"?0.75:FALLK[lv],est+250); }catch(e){} }
  function say(line){
    var A=ann, id=line.id, done=false, fl=fallLv(line), tier=fl?"T"+fl:line.tier, ln=line;
    if(fl){ ln={}; for(var k in line) ln[k]=line[k]; ln.lv=fl; ln.tier=tier; }   /* (the commentator's own record of the line stays as it was) */
    function told(){ try{ if(A) A.lineDone(id,now()); }catch(e){} }
    function fin(){ if(done) return; done=true; if(onAir===line) onAir=null; if(segWait===line) segWait=null; inflight=Math.max(0,inflight-1); if(fly) fly.wait.push(told); else told(); }   /* (during the flight the commentator is told afterwards: his next line waits) */
    inflight++;
    if(hushT&&(hushT===Infinity||now()<hushT)){ setTimeout(fin,0); return; }   /* brief 91: the engines rev, the gate drops: nothing is said over them */
    if(!on()||held||quiet||(g.document&&g.document.hidden)){ setTimeout(fin,0); return; }   /* nothing is said over a menu, with the announcers Off or on a hidden page */
    if(!V){ setTimeout(fin,Math.max(300,line.est||1500)); return; }
    var got=null;
    if(line.units&&recOn()) try{ MX.BoothClips.warm(line); }catch(e){}   /* number 28: the packs of this line are loaded while it waits in the queue */
    if(line.seg!=null){ segWait=line; line.segT=now(); }
    var w0=now(), wmax=line.pri>0?600:Math.min(2600,Math.max(600,(line.est||1500)*2.4)); function go(){ if(done) return;   /* E1 (v131): the picture leads: a line that is not an interruption waits (0.6 s at most) until the camera has gone to what it is about (E2: a TV shot runs 3.5 s, r3d-cams.js MIN_SHOT: a talk line, which is news of no second, up to 2.6 s; a call of what happens now no longer than before) */
      var shw=!!(MX.RaceShow&&MX.RaceShow.on&&MX.RaceShow.on()&&MX.RaceShow.lineReady); if(shw) wmax=2400;   /* (2026-12-28: a line of a show waits for the man it names to be in the picture: race-show.js) */
      if(!line.interrupt&&(shw||typeof o.cutReady==="function")&&now()-w0<wmax){ var ok=true; try{ ok=shw?MX.RaceShow.lineReady(line):o.cutReady(line.id); }catch(e){ ok=true; } if(ok==="drop"){ setTimeout(fin,0); return; } if(!ok){ setTimeout(go,40); return; } }
      if(typeof line.still==="function"){ var st=true; try{ st=line.still()!==false; }catch(e){} if(!st){ setTimeout(fin,0); return; } }   /* (2026-12-28) a line that waited for the camera is still true (announce.js line.still) */
    try{
      got=V.speak(line.text,{who:line.who,say:line.say,tier:tier,interrupt:line.interrupt,priority:line.pri,ttl:line.ttl,line:ln,energy:S.energy==="calm"?null:S.energy,
        onStart:function(){ onAir=line; if(line.seg!=null) segLast=line; if(segWait===line) segWait=null; try{ if(typeof o.onVoice==="function") o.onVoice(line.id); }catch(e){} try{ if(A) A.lineStart(id,now()); }catch(e){} try{ if(MX.RaceShow&&MX.RaceShow.line) MX.RaceShow.line(line); }catch(e){} if(fl) fallDuck(fl,line.est||1800); roar(S.energy,tier,line.est); },
        onEnd:function(){ fin(); }});
    }catch(e){ got=null; }
    if(got==null) setTimeout(fin,0);
    }
    go();
  }
  /* number 28: while Adam and Eric are the voices the commentator speaks from the recorded bank (announce-rec.js), and only lines whose every unit the recording has; with the device's voice, or captions only, the live bank
     as always. Asked before every feed and at every tick, so the switch works in the middle of a race */
  function syncRec(){ if(!ann||!ann.set) return; var r=S.mode==="voice"&&recOn(); if(!!ann.__rec===r) return; ann.__rec=r;
    try{ ann.set("recHas",r?function(who,unit){ return MX.BoothClips.has(who,unit); }:null); ann.set("recPair",r&&MX.BoothClips.pairOk?function(who,a,b){ return MX.BoothClips.pairOk(who,a,b); }:null); ann.set("rec",r); }catch(e){} }
  /* how long a recorded line really is (its clips and the breaths between them): the next line is planned from that */
  function estOf(line){ if(line&&line.units&&recOn()) try{ var p=MX.BoothClips.plan(line.units,line.who,String(line.id||line.text||"")); if(p) return Math.round(p.total*1000)+60; }catch(e){} return typeof o.estimate==="function"?o.estimate(line):0; }
  /* E1 (v131): when each rider the line names is heard (seconds from the voice's start), from the clips' own plan: the picture cuts to him as his name comes */
  function nameTimes(s){ if(!s||!s.names||!s.names.length||!s.units||!s.units.length||!recOn()) return; try{ var p=MX.BoothClips.plan(s.units,s.who,String(s.lineId||"")); if(p&&p.items&&p.items.length===s.units.length) s.names.forEach(function(n){ var it=p.items[n.u]; n.at=it?it.at:0; }); }catch(e){} }
  function makeAnn(prev){
    if(!AN||!AN.create) return null;
    var st=null; try{ st=prev&&prev.state?prev.state():null; }catch(e){ st=null; }
    var a=null;
    try{ a=AN.create({say:say,onStory:function(s){ try{ nameTimes(s); if(typeof o.onStory==="function") o.onStory(s); }catch(e){} },speed:speedNow(),chatter:S.chatter,sayNames:sayMap(),seed:o.seed,picture:o.picture||null,estimate:estOf,clock:o.clock,career:o.career}); }   /* estimate: a clip pack's real length of a line (INTENSITY.md 5.2); clock: the race clock the picture is at; career (mxann4): the person's earlier seasons on this device */
    catch(e){ try{ if(g.console&&g.console.warn) g.console.warn("booth: no commentator:",e&&e.message); }catch(x){} return null; }
    if(st){ delete st.sit; try{ a.restore(st,now()); }catch(e){} }   /* the variety memory goes on; the sitting's flags start again */
    return a;
  }
  ann=makeAnn(null); syncRec();
  B.available=function(){ return !!ann; };

  /* ---------------- settings ---------------- */
  function applyVoice(){
    if(!V) return;
    try{ V.mode(S.mode); V.volume(S.vol); if(typeof V.setVoice==="function"){ V.setVoice("a",S.a||null); V.setVoice("b",S.b||null); } }catch(e){}
  }
  function save(){ if(storeKey) lsSet(storeKey,S); }
  B.settings=function(){ return {mode:S.mode,chatter:S.chatter,vol:S.vol,a:S.a,b:S.b,energy:S.energy}; };
  B.callsRace=function(){ return !!ann&&on(); };
  B.set=function(k,v){
    var was=S.mode;
    if(k==="mode"&&MODES.indexOf(v)>=0) S.mode=v;
    else if(k==="chatter"&&CHAT.indexOf(v)>=0){ S.chatter=v; if(ann) ann.set("chatter",v); }
    else if(k==="vol"&&+v>0) S.vol=clamp(+v,0.2,1);
    else if(k==="energy"&&ENERGY.indexOf(v)>=0) S.energy=v;
    else if(k==="a"||k==="b") S[k]=str(v);
    else if(k==="speed"){ if(ann) ann.set("speed",v==="slow"||v==="fast"?v:"medium"); return; }
    else return;
    save(); applyVoice();
    if(S.mode==="off"&&was!=="off"){ if(gate) gate.cancel(); if(V) try{ V.stop(); }catch(e){} }
    if(S.mode!=="off"&&was==="off"&&V) try{ V.ready(); }catch(e){}   /* the engines start only once the announcers are on */
    if(typeof o.onChange==="function") try{ o.onChange(B.settings()); }catch(e){}
  };
  B.setSpeed=function(s){ if(ann) ann.set("speed",s==="slow"||s==="fast"?s:"medium"); };
  /* a view that paces a lap shorter than the real lap (not the 2D view: it rides the real lap time) tells the commentator the lap's length on screen, in ms; 0 = real */
  B.setLapMs=function(ms){ if(ann) ann.set("lapMs",+ms>0?+ms:0); };
  /* number 33: the recorded names a person is called by: [the last name (or the first), the first name] */
  function peopleNames(name){ var S=MX.SayNames; if(!S) return []; var m=sayMap(), p=m[name], v=S.voice(p&&typeof p==="object"?p:S.split(name)); return v.call?[v.call,v.last&&v.first?v.first:null]:[]; }
  /* the people's own names, said as they asked ("How should the announcers say your name?"): re-read before a feed when it changed */
  var namesSig="";
  if(MX.NameBank) MX.NameBank.onNew(function(){ namesSig=""; try{ syncNames(); }catch(e){} });   /* number 40 */
  function syncNames(){ if(!ann) return; var m=sayMap(), sig=JSON.stringify(m); if(sig!==namesSig){ namesSig=sig; ann.set("sayNames",m); } }
  B.voices=function(){
    var r=null, v=null; try{ r=V?V.ready():null; v=V?V.voices():null; }catch(e){}
    var list=v&&v.list?v.list:[];
    return {ready:!!(r&&r.ready),engine:r?r.engine:"captions",native:!!(r&&r.engine==="native"),list:list,a:v&&v.a?v.a.name:"",b:v&&v.b?v.b.name:"",la:v&&v.a?(v.a.label||v.a.name):"",lb:v&&v.b?(v.b.label||v.b.name):"",same:!!(v&&v.same),canPick:!!(v&&v.canPick),why:r&&r.why?r.why:"",info:r&&r.info?r.info:"",picks:{a:S.a,b:S.b},level:r&&r.level?r.level:"",lower:false,
      tierA:v&&v.a?(v.a.tier||""):"",tierB:v&&v.b?(v.b.tier||""):"",ta:v&&v.a?voiceLabel(v.a):"",tb:v&&v.b?voiceLabel(v.b):""};
  };
  /* fix46b: THE PLAIN STATEMENT of the voice for a Menu: {text, short, ok, why, reason, level, engine, voiceA, voiceB, last, lastText, ...}
     ("Voice: ON, male English voice Alex." / "Voice: OFF because this TV has no English speech voice installed. Captions only.");
     it follows this booth's mode (On / Captions only / Off). Safe without the voice module. */
  B.voiceStatus=function(){ return voiceStatus(V,S.mode); };
  /* fix46b: the Test voice button: the caller, then the analyst, each in his own voice (captions too); returns {queued, said, status}.
     Captions only: the two captions show (the status says why nothing is heard). Off: nothing, the status says so. */
  B.testVoice=function(){
    if(!V||typeof V.test!=="function"||!on()) return {queued:0,said:"",status:voiceStatus(V,S.mode)};
    if(recOn()&&S.mode==="voice"){ var h=MX.BoothClips.hear(); return {queued:h.queued,said:h.said,status:voiceStatus(V,S.mode)}; }
    var r=null; try{ r=V.test(); }catch(e){ r=null; }
    return {queued:r?r.queued:0,said:"Adam here. This is a test of the announcers, and I'm glad you could join us. Can you hear me?",status:voiceStatus(V,S.mode)};
  };
  /* a test line in a voice (the settings' "Hear the announcers"): returns the text said, or "" when the announcers are Off; queue = after the line playing.
     With lv (0 calm, 1 lively, 2 BIG, 3 HUGE; Hutch tops out at BIG) it is a REAL line of the phrase bank with no slot, said at that level (the
     intensity design's ladder, INTENSITY.md 5.3), so a recorded pack has a take of it; without lv each announcer says who he is. */
  var LADDER={a:[["lapped","The leaders are into lapped traffic."],["board_30","Thirty seconds. Here we go."],["board_sideways","Board's sideways."],["gate_drop","And the gate drops!"]],
    b:[["race_intro_heat","Heat races are short. Get a bad start and you're scrambling the whole way."],["race_intro_main","This is the race they came for. Everything before it was just getting here."],["lead_change","That's a statement pass. Now, can he hold it?"]]}, sampleN=0;
  function tplOf(ev,text){ var BK=MX.AnnounceLines, E=BK&&BK.events&&BK.events[ev]; if(!E) return null; for(var i=0;i<E.L.length;i++) if(E.L[i].split("|").slice(2).join("|")===text) return ev+"#"+i; return null; }
  B.sample=function(who,queue,lv){
    if(!V||!on()) return "";
    who=who==="b"?"b":"a";
    if(recOn()&&S.mode==="voice"){ if(who==="b") return ""; return MX.BoothClips.hear().said; }   /* number 28: "Hear them": two recorded lines, once */
    var text, line=null, tier="T1", pri=1;
    if(lv==null){ text=who==="a"?"Adam here, and the gate is about to drop!":"Eric with you. Watch the first corner."; }
    else { var L=LADDER[who], i=clamp(lv|0,0,L.length-1), pk=L[i]; text=pk[1]; tier="T"+i; pri=i>=3?3:1;
      line={id:"smp"+(++sampleN),who:who,tpl:tplOf(pk[0],pk[1]),ev:pk[0],lv:i,E:i,tier:tier,text:text,say:text,pri:pri,parts:[{t:"lit",c:text,s:text}]}; }
    try{ return V.speak(text,{who:who,say:text,tier:tier,interrupt:!queue,priority:pri,ttl:8000,line:line})!=null?text:""; }catch(e){ return ""; }
  };

  /* "Hear a big moment" (brief 71): a crash call and a win call at HUGE, in this booth's Announcer energy (the shared code is at the end of this file) */
  B.bigMoment=function(cb){ return bigMoment(V,AN,S.mode,S.energy,cb); };

  /* (fix10) "Hear the rider names" (the shared code is at the end of this file: the Party lobby has no booth and uses MXWar.Booth.hearNames) */
  B.hearList=function(){ return hearList(AN); };
  B.stopHear=function(){ stopHear(V); };
  B.hearNames=function(cb){ return hearNames(V,AN,S.mode,cb); };

  /* ---------------- the captions ---------------- */
  B.attach=function(hosts){
    if(!V||typeof V.captions!=="function") return null;
    hosts=hosts||{};
    var out={};
    ["band","top"].forEach(function(k){
      if(!hosts[k]) return;
      try{ var st=V.captions(hosts[k],{names:{a:"Adam",b:"Eric"},tail:200}); if(st){ strips.push(st); out[k]=st; } }catch(e){}
    });
    return out;
  };

  /* ---------------- the feed, the clock, the pause ---------------- */
  function raceKey(Gs){ return Gs?(Gs.sid+"|"+Gs.ri+"|"+Gs.rkey):""; }
  function sync(c){ syncRec(); if(!c){ try{ c=typeof o.ctx==="function"?o.ctx():null; }catch(e){ c=null; } } if(c){ setHold(!!c.hold); setQuiet(!!c.quiet); } return c; }
  /* number 28, load ahead: the recorded booth's packs for the running order's names and the place are fetched as soon as the page knows the race (the quali / picks screens, the lineup, the first feed),
     so the opening call is not a caption waiting for a download; the same call serves the solo page and the Party TV (both feed this booth) */
  var warmedFor="";
  function lastOf(raw){
    var t=String(raw||"").replace(/\s*\([^)]*\)/g," ").replace(/\s*"[^"]*"\s*/g," ").replace(/\s+/g," ").trim();
    t=t.replace(/,?\s+(Jr\.?|Sr\.?|II|III|IV)$/i,"").trim(); var p=t.split(" "); return p[p.length-1]||"";
  }
  function warmAheadFor(Gs){
    if(!Gs||S.mode!=="voice"||!recOn()) return;   /* (captions only: no sound is loaded) */
    var k=raceKey(Gs); if(k===warmedFor) return; warmedFor=k;
    try{
      var top=function(id){ var r=Gs.riders&&Gs.riders[id]; return r&&r.pos>0?+r.pos:999; }, full=[], ids=(Gs.rmap&&Gs.rmap.length?Gs.rmap:(Gs.humans||[]).concat((Gs.roster||[]).slice().sort(function(a,b){ return top(a)-top(b); }).slice(0,14))), names=[], people=[], seenN={};   /* (before the race is known, over the qualifying and the picks: the people and the season's best; a whole season's names were 3.8 MB, most of them of riders who are not in this race) */
      var WH=(MX.AnnounceRec&&MX.AnnounceRec.RecWhole)||{};   /* (always said by the whole name: Jett Lawrence) */
      for(var i=0;i<ids.length;i++){ var R=Gs.riders&&Gs.riders[ids[i]]; if(!R) continue; var me=R.kind==="human"; if(!me) full.push(String(R.name||"")); var pn=me?peopleNames(R.name):null, n=me?pn[0]||String(R.name||"").trim().split(/\s+/)[0]:WH[R.name]?String(R.name):lastOf(R.name); if(n&&!seenN[n]){ seenN[n]=1; if(me){ names.unshift(n); people.push(n); } else names.push(n); } if(pn&&pn[1]&&!seenN[pn[1]]){ seenN[pn[1]]=1; names.push(pn[1]); } }   /* (the people at home first) */
      var cal=Gs.cal&&Gs.cal[Gs.ri], places=cal?[cal.city,cal.venue].filter(Boolean):[];
      var go=function(){ MX.BoothClips.warmAhead({names:names,people:people,places:places,series:/^mx/.test(String(Gs.sid||""))?"mx":"sx"}); };
      if(MX.NameBank&&MX.NameBank.riders) MX.NameBank.riders(full).then(go,go); else go();   /* (first the names of this race's men that only the big bank has, then everything is loaded ahead) */
    }catch(e){}
  }
  B.warmAhead=function(Gs){ warmAheadFor(Gs||null); };
  B.feed=function(Gs,evs){
    if(!ann||!on()||!Gs) return;
    if(MX.Day&&MX.Day.quiet) return;   /* (a race simulated quietly for the other class of the day is neither announced nor remembered) */
    sync(); syncNames(); warmAheadFor(Gs);
    evs=evs||[];
    for(var i=0;i<evs.length;i++) if(evs[i]&&evs[i].e==="race") fed[Gs.sid+"|"+evs[i].ri+"|"+evs[i].key]=true;
    var fin=evs.some(function(e){ return e&&e.e==="raceDone"; });
    if(fin&&V&&ann.liveLine&&ann.liveLine()) try{ V.stop(); }catch(e){}   /* brief 106: the race is over: a call from inside it stops at once (Skip to the finish) */
    try{ ann.feed(Gs,evs,now()); }catch(e){}
    var dn=fallNow(evs); if(dn) fallHere(dn);
  };
  /* a fall that is happening now is in the commentator's hands: he says it at once (his queue had it for later), and a HUGE one does not wait for the end of a BIG line about something else */
  function fallHere(dn){
    var big=false; if(held||quiet) return;
    dn.forEach(function(e){ if(e.e==="pileup"){ big=true; return; } var i=fallOf(e.s); if(bigFall(i)) big=true; try{ ann.shown("crash",i||{s:e.s},now()); }catch(x){} });
    if(big&&V&&onAir&&(onAir.lv|0)===2&&!FALLEV[onAir.ev]) try{ V.stop(); }catch(x){}
  }
  B.shown=function(kind,info){ sync(); if(!ann||!on()||held) return; info=info||{};
    if(kind==="crash"&&info.s!=null){ var t=now(); falls=falls.filter(function(x){ return t-x.at<8000; }); falls.push({s:info.s,at:t,info:info}); if(!quiet) roar(S.energy,bigFall(info)?"T3":"T2",900); }   /* (the crowd sees it before anybody has said a word) */
    try{ ann.shown(kind,info,now()); }catch(e){} };
  B.shot=function(s){ if(ann) try{ ann.shot(s); }catch(e){} };
  B.setTrack=function(t){ if(ann) try{ ann.setTrack(t); }catch(e){} };
  B.phase=function(kind,info){ sync(); if(ann&&on()&&!held){ if(info&&info.G) warmAheadFor(info.G); try{ ann.phase(kind,info||null,now()); }catch(e){} } };
  /* ---------------- number 14: the pre-race and post-race shows (mxwar/show.js builds the segments, show-ui.js draws them; both pages call showSeg for every segment that goes on and showEnd when the show is over) ----------------
     Adam and Eric speak to the segment on (announce.js ann.show: the facts of the segment only); the old chain (the opening, the winner talk) is silent while the show speaks (ann.showBegin); the bikes sit low under a
     clip (MXWar.Engine.showBed); a press that skips the show cuts the voice. Nothing here touches the race. */
  function showOrd(s){ var m=/(\d+)(?:st|nd|rd|th)/.exec(String(s||"")); return m?+m[1]:0; }
  function showNext(txt){ txt=String(txt||""); if(/last chance|lcq/i.test(txt)) return "lcq"; if(/semi/i.test(txt)) return "semi"; if(/heat/i.test(txt)) return "heat"; if(/moto/i.test(txt)) return "moto"; if(/main/i.test(txt)) return "main"; return "none"; }
  function showSpec(seg,n,kind,tNow){ return MX.ShowTalk&&MX.ShowTalk.spec?MX.ShowTalk.spec(seg,n,kind,tNow):null; }   /* (N5: the mapping lives in show-talk.js, shared by the solo page, the Party TV and the node tool) */
  function segOnWay(){ var n=segNow(); return !!(segWait&&n!=null&&segWait.seg===n&&now()-(segWait.segT||0)<6000); }   /* (a line of the picture on the screen was handed to the voice and is loading; the picture waits for it 3 s at most, r3d-show.js, show-ui.js) */
  B.showIdle=function(){ try{ return B.queue().length===0&&!(V&&V.speaking&&V.speaking())&&!segOnWay(); }catch(e){ return true; } };   /* N5: the talk of a long show is over (nothing waits, nobody speaks): show-ui.js moves to the next picture */
  B.showQuiet=function(ms){ try{ if(V&&V.speaking&&V.speaking()||segOnWay()) return false; try{ if(ann.segDue&&ann.segDue(5200)) return false; }catch(e){} var t=now();   /* (a line of this picture is planned at its moment, the race's own call: the play is not one nobody talks over) */ return !B.queue().some(function(x){ return x&&!x.extra&&(x.due==null||x.due>=t-300)&&(x.due==null||x.due<=t+(ms|0))&&(x.exp==null||x.exp>t); }); }catch(e){ return true; } };   /* (2026-12-28: nobody speaks and nobody will within ms: show-ui.js ends a silent play on its next cut) */
  function segNow(){ try{ return ann&&ann.segNo?ann.segNo():null; }catch(e){ return null; } }
  B.showTalking=function(){ var n=segNow(); if(n==null) return 0; if(onAir&&onAir.seg===n) return 2; if(segOnWay()) return 1; try{ return ann.segDue&&ann.segDue(700)?1:0; }catch(e){ return 0; } };   /* (the picture runs on while its own words are said (2) or about to come (1): r3d-show.js, show-ui.js) */
  B.showCapOK=function(){ var L=onAir||segLast, n=segNow(); return !(L&&L.seg!=null&&n!=null&&L.seg!==n); };   /* (show-ui.js: the caption of a line of the picture before is not shown over this one) */
  /* (2026-12-29) a show never cuts a sentence of the live call ("Here are the points ..." was cut after half a second): nothing new is begun, the line on the air or on its way is said to its end (ms at most), then the show starts (show-ui.js) */
  B.lineOut=function(ms){ var t0=Date.now(); ms=+ms||6000; try{ if(ann&&ann.showHold&&on()&&!held&&!quiet) ann.showHold(now(),ms); }catch(e){}
    return new Promise(function(ok){ (function w(){ var busy=false; try{ busy=!!V&&on()&&!held&&!quiet&&(!!onAir||inflight>0); }catch(e){ busy=false; } if(!busy||Date.now()-t0>=ms) ok(); else setTimeout(w,80); })(); }); };
  try{ MX.boothLineOut=B.lineOut; }catch(e){}
  B.showSeg=function(seg,i,n,kind){
    try{ if(MX.ShowTalk){ MX.ShowTalk.idle=B.showIdle; MX.ShowTalk.quiet=B.showQuiet; MX.ShowTalk.talking=B.showTalking; MX.ShowTalk.capOK=B.showCapOK; } }catch(e){}
    try{ if(MX.Engine&&MX.Engine.showBed) MX.Engine.showBed(seg&&seg.k==="clip"?0.3:1); }catch(e){}
    sync(); if(!ann||!on()||held||quiet||!seg) return true;
    var t=now(); try{ if(i===0&&ann.showNew) ann.showNew(t); }catch(e){}   /* (N5: the first picture of a show: the shows' memory moves on one show) */
    try{ if(ann.showCut&&i>0&&B.showLastK==="clip") ann.showCut(t); }catch(e){} B.showLastK=seg.k;   /* (2026-12-28: the lines still waiting for the play before are not said over this one) */
    try{ if(ann.showBegin(t,seg.ms)&&V) V.stop(); }catch(e){}
    try{ var sn=segNow(); if(V&&onAir&&onAir.seg!=null&&sn!=null&&onAir.seg!==sn) V.stop(); }catch(e){}   /* (the owner: picture and words change together: the words of the play before end with it) */
    var sp=null; try{ sp=showSpec(seg,n,kind,t); }catch(e){ sp=null; }
    var q0=0; try{ q0=B.queue().length; }catch(e){}
    if(sp){ try{ if(sp.first) ann.show(sp.first); ann.show(sp); if(seg.endGame) ann.show({ ph:"pre", k:"game_close", ms:seg.ms, now:t }); }catch(e){} }
    try{ return B.queue().length>q0||sp&&V&&V.speaking&&V.speaking(); }catch(e){ return true; }   /* (false: nothing will be said over this segment: the show cuts it to 3 s, no silence over 3 s) */
  };
  B.showEnd=function(why,kind){
    try{ if(MX.Engine&&MX.Engine.showBed) MX.Engine.showBed(1); }catch(e){}
    if(!ann) return; var t=now();
    try{ if(why==="skip"){ if(ann.showStop(t)&&V) V.stop(); } else ann.showOff(t); }catch(e){}
  };
  B.story=function(){ try{ return ann?ann.story():null; }catch(e){ return null; } };
  function setHold(h){
    if(h===held) return;
    held=h;
    if(!ann) return;
    if(h){ try{ ann.pause(); }catch(e){} if(V) try{ V.stop(); }catch(x){} }
    else { try{ ann.resume(now()); }catch(e){} }
  }
  function setQuiet(q){
    if(q===quiet) return;
    quiet=q;
    if(q&&V) try{ V.stop(); }catch(e){}
  }
  B.hold=function(h){ setHold(!!h); };
  B.tick=function(c){
    var t=now();
    sync(c||null);
    if(held||!ann||!on()) return;
    if(fly) return;   /* brief 118: the flight's own lines first */
    try{ ann.tick(t); }catch(e){}
    if(gate&&!quiet) gate.step(t);   /* a sheet that is not the show is open: the start procedure waits for it (its calls would be dropped) */
  };
  if(o.timer!==false&&g.setInterval){ timer=g.setInterval(function(){ try{ B.tick(); }catch(e){} },150); }
  B.destroy=function(){ if(timer){ g.clearInterval(timer); timer=0; } if(gate) gate.cancel(); strips.forEach(function(s){ try{ s.destroy(); }catch(e){} }); strips=[]; try{ if(V) V.stop(); }catch(e){} };
  B.state=function(){ try{ return ann?ann.state():null; }catch(e){ return null; } };
  B.restore=function(st){ if(ann&&st) try{ ann.restore(st,now()); }catch(e){} };
  /* a new season, or a save loaded: a fresh commentator (the variety memory kept, or the saved one), the voice stopped, nothing carried over */
  B.newSeason=function(st){
    if(gate) gate.cancel();
    if(V) try{ V.stop(); }catch(e){}
    fed={}; namesSig=""; falls=[]; onAir=null; segLast=null; segWait=null;
    ann=makeAnn(st?null:{state:function(){ return B.state(); }}); syncRec();
    if(ann&&st) try{ ann.restore(st,now()); }catch(e){}
  };
  /* the race is over and the page has moved on (brief 106): the voice stops, the caption goes, nothing about that race is said any more */
  B.leave=function(keep){ var cut=true; if(ann&&ann.leave) try{ cut=ann.leave(keep||"",now())!==false; }catch(e){} if(cut&&V) try{ V.stop(); }catch(e){} };   /* keep: "round" = the podium is up, "season" = the champion is up (their lines go on) */
  B.reset=function(){ if(gate) gate.cancel(); if(V) try{ V.stop(); }catch(e){} if(ann) try{ ann.reset(); }catch(e){} fed={}; };
  B.queue=function(){ try{ return ann?ann.queue():[]; }catch(e){ return []; } };
  B.history=function(){ try{ return ann?ann.history():[]; }catch(e){ return []; } };
  B._ann=function(){ return ann; };

  /* ---------------- brief 118: THE FLIGHT over the place before the race: its lines (announce-lines.js FLIGHT), one after another, the last one as the lens comes to the gate; the crowd under them.
     The commentator's own opening waits in his queue and goes on at the gate; a skip stops a line of the flight at once ---------------- */
  var fly=null;
  B.flight=function(info,year){
    B.flightEnd(false); if(!info) return 0;
    try{ var EN=MX.Engine; if(EN&&typeof EN.roar==="function"&&info.kind==="camp") EN.roar(3,Math.min(9000,info.ms*0.7),0.75); }catch(e){}
    if(!ann||!on()||!V||held) return 0;
    var rec=S.mode==="voice"&&recOn()&&MX.AnnounceRec&&MX.AnnounceRec.flight&&AN&&AN.rec, BK=rec?MX.AnnounceRec:MX.AnnounceLines, F=BK&&BK.flight, sets=F?(F[info.site]||F.other):null; if(!sets) return 0;
    var me={wait:[],tm:0,out:0,L:[]};
    sets.forEach(function(alts){ var ok=alts.map(function(x){ var p=String(x).split("|"); return {who:p[0]==="A"?"b":"a",from:+p[1]||0,t:p.slice(2).join("|").replace("{venue}",info.venue||"the track")}; }).filter(function(x){ return !(year>0)||x.from<=year; }), new1=ok.filter(function(x){ return x.from>0; }); if(new1.length&&Math.random()<0.6) ok=new1; if(ok.length) me.L.push(ok[Math.floor(Math.random()*ok.length)]); });
    if(info.still) me.L=me.L.slice(0,1);
    fly=me;
    function put(k,ttl){ var l=me.L[k], got=null, ln; if(!l) return; me.out++;
      if(rec){ var u=AN.rec.fill(l.t,{}); if(u){ l={who:l.who,t:u.c}; ln={id:"fl"+k,who:l.who,text:u.c,say:u.s,tier:"T1",units:u.units.map(function(x){ return x.c; })}; } }   /* number 28: the flight's lines are recorded too */
      try{ got=V.speak(l.t,{who:l.who,say:AN&&AN.sayify?AN.sayify(l.t):l.t,line:ln,tier:"T1",priority:2,ttl:Math.max(1200,ttl),energy:S.energy==="calm"?null:S.energy,onEnd:function(){ me.out--; }}); }catch(e){ got=null; }
      if(got==null) me.out--; }
    var n=me.L.length; put(0,info.ms-1200); if(n>2) put(1,info.ms*0.5);   /* (the first two go in one behind the other, before anything the opening still has waiting; the second is dropped when half the flight is over before its turn comes) */
    if(n>1) me.tm=setTimeout(function(){ if(fly===me&&!held&&!quiet&&!(g.document&&g.document.hidden)) put(n-1,info.ms*0.4-1200); },info.ms*0.6);   /* (the last one is about the gate: as the lens comes to it; not over a Menu or a sheet) */
    return n;
  };
  B.flightEnd=function(cut){ var me=fly; if(!me) return; fly=null; clearTimeout(me.tm); if(cut&&me.out>0&&V) try{ V.stop(); }catch(e){} me.wait.forEach(function(f){ f(); }); };
  B.flying=function(){ return !!fly; };

  /* ---------------- the start procedure (AMA: the show opens, the 30-second board, the board turns sideways, the gate drops 5-10 s later) ----------------
     The opening is what the commentator says when the race is set up (the welcome, the intros, the engines): it is let finish, up to 32 s (14 s at Game speed Fast, where every hold is half as long too).
     A person on the gate decides when to go: their tap (Drop the gate) runs the board and the drop; a tap while the opening still plays skips
     it (straight to "sideways"); a tap during the board or the sideways call drops the gate at once. Watching, or Auto: the whole procedure runs by
     itself. A stage whose line was never made (a race picked up after a reload) skips its wait. B.gate() is null when the announcers are Off, so
     a game with them off is never slowed. */
  function pending(set){ var q=B.queue(); for(var i=0;i<q.length;i++) if(set[q[i].ev]) return true; return false; }
  function quietNow(set){ return inflight===0&&!pending(set); }
  function lineMade(ev,since){ var h=B.history(); for(var i=h.length-1;i>=0;i--){ if(h[i].at<since-50) break; if(h[i].ev===ev) return true; } return false; }
  B.gate=function(op){
    op=op||{};
    if(!ann||!on()) return null;
    if(gate) gate.cancel();
    var t0=now(), Tk=speedNow()==="fast"?TFAST:T;   /* the timing table of this show (Game speed Fast: about a third shorter) */
    var st={stage:"open",t0:t0,stageAt:t0,last:t0,people:!!op.people,openDone:false,openAt:0,lineupAt:0,phased:false,since:0,qs:0,holdMs:0,done:false,cancelled:false};
    /* a race the commentator did not see set up (a reload on the gate): set it up now, so the opening, the board and the drop are called */
    if(op.G&&op.G.race&&op.G.race.phase==="gate"&&!fed[raceKey(op.G)]){
      var rc=op.G.race;
      B.feed(op.G,[{e:"race",ri:op.G.ri,key:op.G.rkey,label:op.label||"",kind:rc.kind,n:rc.n,len:rc.o?rc.o.len:0,riders:(op.G.rmap||[]).slice()}]);
    }
    function enter(stage){ st.stage=stage; st.stageAt=st.last; st.phased=false; st.qs=0; try{ if(typeof op.stage==="function") op.stage(stage); }catch(e){} }
    /* brief 91: THE REV. The engines rev for Tk.rev before every drop: op.rev(ms) starts it (the view and its sound); the booth is silent from then on. In the sideways stage it starts that long before the hold ends, so the drop time
       (the wait the stage already had) does not move; a tap that drops the gate at once, or a drop with no stage left, gets the same revs first and the drop follows when they are up */
    function startRev(){
      if(st.revd) return;
      var r=false; try{ r=typeof op.rev==="function"?op.rev(Tk.rev):false; }catch(e){ r=false; }
      /* "wait" = a 3D picture is wanted but still loading (round 1: it used to count as "no 3D view" and the gate dropped in silence): asked again at every tick, for 20 s at most */
      if(r==="wait"){ if(!st.revWait) st.revWait=st.last; if(st.last-st.revWait<20000){ st.stage="rev"; return; } r=false; }
      st.revd=true; st.revAt=st.last; st.stage="rev"; hushT=Infinity; if(V) try{ V.stop(); }catch(e){}
      if(r===false){ st.revAt=st.last-Tk.rev; hushT=0; }   /* (false = no 3D view to rev: no wait) */
    }
    function dropNow(){
      if(st.done||st.cancelled) return;
      if(typeof op.rev==="function"){ if(!st.revd) startRev(); if(!st.revd||st.last-st.revAt<Tk.rev) return; }
      st.stage="drop";
      var ok=true; try{ ok=typeof op.drop==="function"?op.drop()!==false:true; }catch(e){ ok=true; }
      if(ok){ st.done=true; hushT=now()+Tk.after; if(gate===G2) gate=null; }   /* not ok = the page is busy (a battle plays): asked again at the next tick */
    }
    /* one stage of the call: its commentator phase once, then the line made and spoken, then a hold, then the next stage */
    function callStage(ev,phase,holdLo,holdHi,cap,next,withRev){
      var sa=st.last-st.stageAt;
      if(!st.phased){ st.phased=true; st.since=st.last; st.holdMs=holdLo+Math.random()*(holdHi-holdLo); B.phase(phase); }
      var set={}; set[ev]=1; set.lineup_gate=1;
      if(quietNow(set)){ if(!st.qs) st.qs=st.last; } else st.qs=0;
      var made=lineMade(ev,st.since), hold=made?st.holdMs:Tk.noLine;
      if(withRev&&typeof op.rev==="function"){ hold=Math.max(hold,Tk.rev+200); if(sa>=Tk.stageMin&&((st.qs&&st.last-st.qs>=hold-Tk.rev)||sa>=cap-Tk.rev)){ startRev(); return; } }   /* (the revs start the last Tk.rev of the hold) */
      if(sa>=cap||(sa>=Tk.stageMin&&st.qs&&st.last-st.qs>=hold)) next();
    }
    var G2={
      state:function(){ return {stage:st.stage,openDone:st.openDone,done:st.done,cancelled:st.cancelled,people:st.people}; },
      people:function(p){ st.people=!!p; },
      cancel:function(){ st.cancelled=true; st.done=true; if(hushT===Infinity) hushT=0; if(gate===G2) gate=null; },
      /* a tap: the opening still playing = skip it (to the sideways call); the opening over = run the board; during the board = drop now. A double tap
         (two taps within 0.8 s) counts as one: it must not skip the whole show by accident */
      go:function(){
        if(st.done||st.cancelled) return;
        var t=now(); if(st.tapAt&&t-st.tapAt<800) return; st.tapAt=t;
        if(st.stage==="open") enter(st.openDone?"board":"side");
        else dropNow();
      },
      step:function(t){
        if(st.done||st.cancelled) return;
        var dt=t-st.last; if(dt<0) dt=0; if(dt>1500) dt=1500;   /* a gap between ticks (a hidden page, a Menu) is not time spent waiting */
        st.last+=dt;
        if(st.stage==="drop"||st.stage==="rev"){ dropNow(); return; }
        if(!st.people&&st.last-st.t0>100000){ dropNow(); return; }   /* a safety net: Auto / watching never waits longer than the longest procedure (about 60 s) plus a margin */
        if(st.stage==="open"){
          var el=st.last-st.t0;
          if(!st.openDone){ if((el>=Tk.openMin&&quietNow(OPENING))||el>=Tk.openMax){ st.openDone=true; st.openAt=st.last; } }
          else {
            var wait=st.last-st.openAt;
            if(!st.people){ if(wait>=Tk.openTail) enter("board"); }
            else if(!st.lineupAt&&wait>=Tk.lineupAfter){ st.lineupAt=st.last; B.phase("lineup"); }   /* the gate-pick talk fills the wait for the person's tap */
          }
        } else if(st.stage==="board") callStage("board_30","board30",Tk.boardHold,Tk.boardHold,Tk.boardCap,function(){ enter("side"); });
        else if(st.stage==="side") callStage("board_sideways","sideways",Tk.sideHoldLo,Tk.sideHoldHi,Tk.sideCap,dropNow,true);
      }
    };
    gate=G2;
    return G2;
  };
  B.gateState=function(){ return gate?gate.state():null; };

  /* ---------------- start ---------------- */
  if(V){ hookVoice(V); applyVoice(); if(on()) try{ V.ready(); }catch(e){} }   /* the voice engines start now, so the first race is not waiting for them */
  return B;
}

/* (v48) a voice's one line in a picker: its own name, its quality ("natural quality", "good quality", "standard quality", "basic, robotic quality"), where it is from; the same on the solo Menu and the Party TV lobby */
var TIERTXT={natural:"natural quality",good:"good quality",standard:"standard quality",basic:"basic, robotic quality"};
function voiceLabel(v){
  if(!v) return "";
  var bits=[v.label||v.name]; if(v.tier&&TIERTXT[v.tier]) bits.push(TIERTXT[v.tier]); if(v.net) bits.push("online"); if(v.lang) bits.push(v.lang);
  return bits.join(" \u00b7 ");
}
/* fix46b: the voice statement without a booth (the Party lobby's Announcers row asks before any race exists); mode = the stored mode (voice | captions | off) */
function voiceStatus(V,mode){
  V=V||g.BGVoice;
  if(mode==="voice"&&recOn()) return {mode:mode,ok:true,engine:"recorded",level:"natural",lower:false,why:"",reason:"",voiceA:"Adam",voiceB:"Eric",text:"Voice: ON, Adam and Eric (recorded).",short:"Adam and Eric",lastText:"",last:null};
  if(V&&typeof V.status==="function"){ try{ return V.status({mode:mode}); }catch(e){} }
  var off=mode==="off";
  return {mode:mode,ok:false,engine:"captions",level:"",lower:false,why:"no-voice",reason:off?"mode":"module",voiceA:"",voiceB:"",
    text:off?"Voice: OFF because the announcers are switched off. Nothing is said and no captions show.":"Voice: OFF because the voice module did not load. Captions only.",
    short:off?"Announcers off":"Voice OFF: captions only",lastText:"",last:null};
}
/* (fix10) "Hear the rider names": a short list of names the voices find hard, said one after another in the announcer's voice (Wes). What is said is exactly what the
   commentator says in a race: the table row (announce-lines.js), else the rules (MXWar.Announce.sayName with the rider's country). One name is one line and the next
   starts when that one ends (the voice queue keeps six lines at most, so they are not all queued at once); cb.onName(i, entry, n) fires when a name STARTS, so the page
   can show it; cb.done(count, cut) at the end (cut = something else took the voice). Captions only: the names run at the pace of the captions and are not heard. Off: nothing.
   Used by the solo Menu (booth.hearNames) and by the Party TV lobby (MXWar.Booth.hearNames: no booth exists there, the stored mode is used). */
var HEARNAMES=[["Adam Cianciarulo","USA"],["Ken Roczen","Germany"],["Marvin Musquin","France"],["Jorge Prado","Spain"],["Dylan Ferrandis","France"],["Aaron Plessinger","USA"],["Jeffrey Herlings","The Netherlands"],["Tim Gajser","Slovenia"]];
var hearRun=null;
function hearList(AN){
  AN=AN||MX.Announce;
  return HEARNAMES.map(function(x){ var s=null; try{ s=AN&&AN.sayName?AN.sayName(x[0],x[1]):null; }catch(e){ s=null; }
    return {name:x[0],country:x[1],say:s?s.say:x[0],source:s?(s.table?"table":s.rules?"rules":"as written"):"as written"}; });
}
function stopHear(V){ if(hearRun){ hearRun.stopped=true; hearRun=null; V=V||g.BGVoice; if(V) try{ V.stop(); }catch(e){} } }
function hearNames(V,AN,mode,cb){
  V=V||g.BGVoice; AN=AN||MX.Announce; cb=cb||{};
  var list=hearList(AN), st=voiceStatus(V,mode);
  if(!V||mode==="off"||typeof V.speak!=="function") return {queued:0,names:list,status:st};
  stopHear(V);
  var run={i:0,stopped:false}; hearRun=run;
  function fire(f,a,b,c){ if(typeof cb[f]==="function") try{ cb[f](a,b,c); }catch(e){} }
  function next(){
    if(run.stopped) return;
    if(run.i>=list.length){ if(hearRun===run) hearRun=null; fire("done",list.length,false); return; }
    var k=run.i++, e=list[k], got=null;
    try{
      got=V.speak(e.name+".",{who:"a",say:e.say+".",tier:"T1",interrupt:k===0,priority:1,ttl:30000,
        onStart:function(){ if(!run.stopped) fire("onName",k,e,list.length); },
        onEnd:function(it,cut){ if(run.stopped) return; if(cut){ run.stopped=true; if(hearRun===run) hearRun=null; fire("done",k+1,true); return; } setTimeout(next,300); }});
    }catch(x){ got=null; }
    if(got==null){ run.stopped=true; if(hearRun===run) hearRun=null; fire("done",k,true); }
  }
  next();
  return {queued:list.length,names:list,status:st};
}
/* "Hear a big moment" (brief 71): what the energy does, on the two calls that matter most. The caller shouts a crash (HUGE), the analyst answers it (BIG), then the caller calls a win (HUGE); each is said
   exactly as a race line of that level is (the same delivery, the same room swell, the same ducking), in the chosen Announcer energy: Calm plays them the old way, so the three settings can be compared.
   cb.onLine(i, text, n) fires as each line STARTS; cb.done(n, cut) at the end. Captions only: the lines show and are not heard. Off: nothing. */
var bigRun=null;
function bigMoment(V,AN,mode,energy,cb){
  V=V||g.BGVoice; AN=AN||MX.Announce; cb=cb||{};
  var st=voiceStatus(V,mode);
  if(!V||mode==="off"||typeof V.speak!=="function") return {queued:0,said:"",status:st};
  if(mode==="voice"&&recOn()){ var rh=MX.BoothClips.hear({onLine:cb.onLine,done:cb.done}); return {queued:rh.queued,said:rh.said,status:st,energy:energy}; }   /* number 28: two recorded lines */
  if(bigRun){ bigRun.stopped=true; bigRun=null; }
  var hl=hearList(AN), pl=hl[5], rz=hl[1];   /* Aaron Plessinger, Ken Roczen: names the rules say right */
  var say=function(e){ return e&&e.say?e.say:e.name; };
  var L=[{who:"a",tier:"T3",text:"Oh no, "+pl.name+" is down in the first turn!",say:"Oh no, "+say(pl)+" is down in the first turn!"},
         {who:"b",tier:"T2",text:"That is a hard one. Let's see if he gets up.",say:"That is a hard one. Let's see if he gets up."},
         {who:"a",tier:"T3",text:rz.name+" takes the win! What a ride!",say:say(rz)+" takes the win! What a ride!"}];
  var run={stopped:false}; bigRun=run;
  var en=energy==="calm"||energy==="lively"||energy==="fired"?energy:"fired", got=0;
  function fire(f,a,b,c){ if(typeof cb[f]==="function") try{ cb[f](a,b,c); }catch(e){} }
  L.forEach(function(l,i){
    var r=null;
    try{
      r=V.speak(l.text,{who:l.who,say:l.say,tier:l.tier,interrupt:i===0,priority:2,ttl:30000,energy:en==="calm"?null:en,
        onStart:function(){ if(run.stopped) return; fire("onLine",i,l.text,L.length); roar(en,l.tier,2200); },
        onEnd:function(it,cut){ if(run.stopped) return; if(cut){ run.stopped=true; if(bigRun===run) bigRun=null; fire("done",i+1,true); } else if(i===L.length-1){ if(bigRun===run) bigRun=null; fire("done",L.length,false); } }});
    }catch(e){ r=null; }
    if(r!=null) got++;
  });
  return {queued:got,said:L.map(function(l){ return l.text; }).join(" "),status:st,energy:en};
}
/* the settings kept on this device, read and written without a booth (the Party lobby's Announcers row) */
function stored(){ return cleanSettings(lsGet(KEY)); }
function store(patch){ var c=cleanSettings(Object.assign(stored(),patch||{})); lsSet(KEY,c); return c; }
MX.Booth={create:create,KEY:KEY,SAYKEY:SAYKEY,clean:cleanSettings,stored:stored,store:store,voiceLabel:voiceLabel,voiceStatus:function(mode){ return voiceStatus(null,mode||stored().mode); },
  hearList:function(){ return hearList(); },stopHear:function(){ stopHear(); },hearNames:function(cb){ return hearNames(g.BGVoice,MX.Announce,stored().mode,cb); },
  bigMoment:function(cb){ var s=stored(); return bigMoment(g.BGVoice,MX.Announce,s.mode,s.energy,cb); },ENERGY:ENERGY,
  /* the typed name -> how to say it, kept on this device (the setup's "How should the announcers say your name?") */
  say:{all:function(){ var m=lsGet(SAYKEY); return m&&typeof m==="object"?m:{}; },
    get:function(name){ var m=lsGet(SAYKEY); return m&&name&&typeof m[name]==="string"?m[name]:""; },
    set:function(name,txt){ if(!name) return; var m=lsGet(SAYKEY); if(!m||typeof m!=="object") m={}; txt=String(txt==null?"":txt).replace(/[^A-Za-z0-9' .-]/g,"").replace(/\s+/g," ").trim().slice(0,30); if(txt) m[String(name).slice(0,40)]=txt; else delete m[name]; lsSet(SAYKEY,m); },
    /* number 33: first name, last name and how each is said (saynames.js clean), kept by the typed name */
    prof:function(name){ var m=lsGet(SAYKEY), p=m&&name?m[name]:null; return p&&typeof p==="object"&&MX.SayNames?MX.SayNames.clean(p):null; },
    setProf:function(name,p){ if(!name) return; var m=lsGet(SAYKEY); if(!m||typeof m!=="object") m={}; p=MX.SayNames?MX.SayNames.clean(p):null; if(p) m[String(name).slice(0,40)]=p; else delete m[name]; lsSet(SAYKEY,m); }}};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Booth;
})(typeof window!=="undefined"?window:globalThis);
