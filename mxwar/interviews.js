/* MOTOCROSS WAR - THE RIDER INTERVIEWS (MXWar.Interviews; number 15, 2026-12-26). Pure, no DOM, no random draw (G.rs is never touched), ES5 (the Fire TV WebView).
   After a Main event or the last moto a rider is asked about his race and answers from what REALLY happened to him: the model's own record (R.tm: every rider's knots on the race clock, his falls with their reasons, the order at the line).
   Nothing is invented and nothing is real: the answers are the twelve voices' own words (words-15.js: no name, no number, no place, no lap, no real quote), chosen by facts of this race that this file computes from the record.
     Interviews.keep(G, R, rdef)   season.js endRace calls it in a try, once, before G.race is cleared: the finished race stays for the interview (a reference, nothing written)
     Interviews.wanted(G)          true when the kept race gets interviews (a Main event / the last moto, not a heat, and not a race that was only simulated)
     Interviews.plan(G, o)         [{seat, id, name, num, team, voice, why, lt:{name, num, team, tag}, steps:[...]}] 1 or 2 interviews (the winner; maybe one with a story, a person at home first); o.has = fn(role, unit) -> a unit that can be said (null: captions only)
     a step = {who: "C" | "A" | "V<n>", text, units, key, ev: null | a clip {k, t0, t1, tm, a, d, place, gap, why}, cap (caption of a clip), ms (estimated length)}
     Interviews.memory(G, seat)    what the rider remembers: the facts and the beat candidates (the tests)
     Interviews.voiceOf(id)        his voice 0..11, the same for the same rider id on every device
   What a key may claim (also words-15.js's list): see BG_audit/games/mxwar/n15/words/riders-src.js. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Interviews) return;
function req(p){ try{ return typeof require==="function"?require(p):null; }catch(e){ return null; } }
function TM(){ return MX.Time||req("./time.js"); }
function BT(){ return MX.Beat||req("./beat.js"); }
function SN(){ return MX.Season||req("./season.js"); }
function WD(){ return MX.InterviewWords||req("./words-15.js"); }
function hashS(s){ var h=2166136261; s=String(s); for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return (h>>>0); }
function pickBy(a,seed){ return a[hashS(seed)%a.length]; }
function ord(n){ var v=n%100, s=["th","st","nd","rd"]; return n+(s[(v-20)%10]||s[v]||s[0]); }

var K={ step:1000, samples:900, sliceMs:6, msPerChar:68, rider:{cps:13.5,pause:420}, host:{cps:15.5,pause:260}, minGap:900 };

/* ---------------- the kept race ---------------- */
var KEPT=null;
function keep(G,R,rdef){
  if(MX.Day&&MX.Day.cur&&MX.Day.quiet) return null;   /* (a race simulated quietly for the other class of the day) */
  KEPT=null;
  try{ if(!G||!R||!R.tm||R.tm.v!==4||!TM()||!TM().progressAt) return null;
    var rd=rdef||null, RG=G.round;
    var cal=G.cal&&G.cal[G.ri]||{};
    KEPT={ R:R, ri:G.ri, key:rd?rd.key:"", label:rd?rd.label:"", kind:rd?rd.kind:"", one:!!G.one, fin:!!(rd&&rd.st<0), roundDone:!!(RG&&RG.done), year:G.year, n:R.n|0, mem:{}, plans:null, err:null,
      city:String(cal.city||cal.venue||cal.name||""), venue:String(cal.venue||""), rn:(cal.n!=null?cal.n:(G.ri|0)+1), ctitle:String(cal.title||""), sname:String(G.seriesName||""), G:G, rounds:G.cal?G.cal.length:0, outdoor:!(G.series==="sx"||G.series==="smx") };   /* (E3: the place and the round are the RACE's: season.js moves G.ri on before the interview is shown) */
  }catch(e){ KEPT=null; }
  if(KEPT){ try{ var RV0=RVm(); if(RV0&&RV0.load) RV0.load(); }catch(e){} }   /* (voices28: the regional answers and the riders' home regions are fetched now, not at page start) */
  return KEPT;
}
function last(){ return KEPT; }
function forget(){ if(PART&&PART.more&&KEPT){ PART.more=false; return; } KEPT=null; }   /* (2026-12-28: between the two interview parts of a long post-game the race is kept) */
/* the long post-game asks its interviews in two parts (race-show.js, show-ui.js): part 0 the winner, part 1 the other men; null = all of them at once */
var PART=null;
function part(p){ PART=p&&p.i!=null?{ i:p.i|0, more:!!p.more }:null; }
function isBig(){ var Kp=KEPT; return !!Kp&&(Kp.kind==="main"||!!Kp.fin||!!Kp.roundDone); }
function humanSeat(G){ var Kp=KEPT, hum={}, i; if(!Kp||!Kp.R) return -1; ((G&&G.humans)||[]).forEach(function(h){ hum[h]=1; }); for(i=0;i<Kp.R.n;i++) if(hum[Kp.R.r[i].id]) return i; return -1; }
function wanted(G){
  var Kp=KEPT; if(!Kp) return false; if(Kp.G&&G&&Kp.G.sid!==G.sid) G=Kp.G;
  if(Kp.kind==="qual") return false;
  /* (N5, 2026-12-27: an interview is three questions and three answers; the pools of words last a season only when the heats and last chances without a person at home go without: the post-race show tells them) */
  if(isBig()) return true;
  var hs=humanSeat(G); if(hs<0) return false;
  /* the person at home in a heat or an early moto: only when his race has a story (the pools of words are one voice's, and he is in every race) */
  try{ var m=memory(G,hs); return !!m&&(m.place<=3||m.falls.length>0||m.net>=6||!!m.lp||!!m.held||!!m.battle||m.dnf); }catch(e){ return true; }
}

/* ---------------- the voice of a rider ---------------- */
/* (the CEO, 2026-12-27: "all the players that are playing are American") the recorded voices by their accent: American 0 1 2 3 4 7 8 (9), Australian 5, British 10 11, in between 6. A person who plays at home always
   speaks American, so does every American rider; Australian and New Zealand riders get voice 5, British ones 10 or 11 (by the rider's own hash). Taken over from BG_party's interviews.js. */
var V_HOME=[0,1,2,4,7,3], V_US=[0,1,2,3,4,7,8], V_AU=[5], V_UK=[10,11], V_ELSE=[6,9,2,7];
function voicesFor(id,G){ var W=WD(), n=W&&W.voices?W.voices.length:12, R=G&&G.riders&&G.riders[id], c=R&&R.country?String(R.country):"", nm=R&&R.name?String(R.name):"";
  if(n<12){ var a=[], i; for(i=0;i<n;i++) a.push(i); return a; }
  if((R&&(R.kind==="human"||R.human))||/^h\d+$/.test(String(id))) return V_HOME;
  if(c==="Australia"||c==="New Zealand"||/Lawrence$/.test(nm)&&c==="") return V_AU;
  if(c==="United Kingdom"||c==="England"||c==="Great Britain") return V_UK;
  if(c===""||c==="United States"||c==="USA"||c==="US"||c==="Canada") return V_US;
  return V_ELSE; }
function voiceOf(id,G){ var L=voicesFor(id,G); return L[hashS("iv|"+id)%L.length]; }
/* his own playback speed, 0.96 to 1.04, the same every time */
function rateOf(id){ return Math.round((0.96+(hashS("iv|rate|"+id)%81)/1000)*1000)/1000; }

/* THE REPORTER (the lead, 2026-12-27: a woman, her own voice): speaker "L", her clips are "L|the sentence". LADY_NAME is the name in the caption. While her clips are not in the index every question is Adam's or Eric's (a switch per interview, never mixed inside one):
   Adam and Eric then only hand over to her and take back. */
var LADY_NAME="VICTORIA MYERS";
var LADYQ={"iv_open": ["L|w|I'm here with ~{last}~. Take a breath. Congratulations!", "L||~{last},~ over here! You must be exhausted. How are you feeling?", "L||{last} is with me now. Thanks for stopping, I know you just got off the bike.", "L||Okay, ~{last}~, catch your breath, then tell me everything.", "L|n|~{last},~ I know it's been a tough one. Can we talk for a moment?", "L||~{last},~ thanks for coming over. What a race that was.", "L|w|I'm here with the rider. Take a breath. Congratulations!", "L||Over here! You must be exhausted. How are you feeling?", "L||Okay, catch your breath, then tell me everything.", "L|n|I know it's been a tough one. Can we talk for a moment?", "L||Thanks for coming over. What a race that was."], "iv_q_win": ["L||You won! What was going through your head on that last lap?", "L||When did you know that this one was yours?", "L||Walk me through that race from where you were sitting.", "L||What do you say to the crowd right now? They are going wild.", "L||What won you this race?"], "iv_q_win_close": ["L||That was close! Could you hear him behind you?", "L||You held on by a whisker. What was that last lap like?"], "iv_q_win_wire": ["L||You led from start to finish. Did it feel as easy as it looked?", "L||Out front all race. How hard was it to stay there?"], "iv_q_win_back": ["L||You started way back and you won! How did you do it?", "L||From the back to the front. When did you start to believe?"], "iv_q_p2": ["L||Second place. Are you happy, or do you want more?", "L||So close to the win. Where did you lose it, or did you?"], "iv_q_p3": ["L||A podium finish! How does it feel to be up there?", "L||Third today. What was the highlight for you?"], "iv_q_p45": ["L||Just off the podium. What was missing today?", "L||So near, yet so far. How do you feel about it?"], "iv_q_mid": ["L||A tough one in the middle of the pack. What happened out there?", "L||It wasn't the day you wanted. What will you take from it?"], "iv_q_back": ["L||That was a hard day. What went wrong?", "L||Take your time. Tell me what happened out there."], "iv_q_dnf": ["L||I'm sorry about your race. What happened?", "L||That must be hard to take. Tell me what went wrong."], "iv_q_climb": ["L||You came through the field like it was nothing! How did you do that?", "L||You passed so many riders. Was there a plan?"], "iv_q_fall": ["L||I saw you go down. Are you okay?", "L||That looked like a hard fall. What happened?", "L||You got back up and kept going. What was in your head?"], "iv_q_battle": ["L||You and him went at it for so long. What was that like?", "L||That was quite a fight. Did you trust him in the corners?"], "iv_f_start": ["L||Tell me about your start. What did you see when the gate dropped?", "L||How was that first turn?", "L||How did you get off the line?"], "iv_f_pass": ["L||That pass! What were you thinking?", "L||Tell me about that move. Was it planned?", "L||You went up the inside there. Where did that come from?"], "iv_f_fall": ["L||Talk me through that crash. What did you feel?", "L||What went wrong in that corner?"], "iv_f_battle": ["L||You two swapped places so many times. Who was faster?"], "iv_f_last": ["L||Tell me about the last lap. How hard did you push?", "L||The last few laps were intense. What was going through your mind?"], "iv_f_fast": ["L||You set the fastest lap! Did you feel it?"], "iv_f_points": ["L||The points are important this year. How do you see the table?"], "iv_f_what": ["L||If you could change one thing about today, what would it be?", "L||What are you most proud of today?"], "iv_close": ["L|w|~{last},~ thank you. Go and celebrate with your crew.", "L|w|Thanks, ~{last}~. Get some rest, you earned it.", "L|n|~{last},~ thank you for talking to us. Better luck next time.", "L|w|~{last},~ thanks for your time. Enjoy the moment.", "L||All the best for the next round, ~{last}~.", "L||Take care of yourself, ~{last}~. Thank you.", "L|w|Thank you. Go and celebrate with your crew.", "L|w|Thanks. Get some rest, you earned it.", "L|n|Thank you for talking to us. Better luck next time.", "L|w|Thanks for your time. Enjoy the moment.", "L||All the best for the next round.", "L||Take care of yourself. Thank you."], "iv_go": ["L||Let's take a look at that moment.", "L||Let's go back and watch it.", "L||Here it is again."], "iv_back": ["L||Great stuff.", "L||And there's the moment."], "iv_out": ["L||Back to you in the booth.", "L||That's the word from the pits. Back to you."]}, LADYH={"handover": [["C", "Let's go down to Victoria in the pits. Victoria, who have you got?"], ["C", "Victoria is down there with the winner. Victoria, over to you."], ["A", "Victoria has been waiting by the fence. Victoria, what's the word?"], ["A", "We go down to the pits now, where Victoria has a rider with her."], ["C", "Victoria, it looks like you've caught somebody. Go ahead."], ["A", "Let's see who Victoria has found. Victoria?"]], "takeback": [["C", "Thank you, Victoria. Great stuff."], ["A", "Thanks, Victoria. Back to the booth."], ["C", "Well done, Victoria. That's the story from down there."], ["A", "Thank you, Victoria. We'll be right back."]]}, LADYR=["I bet!", "Oh, I can imagine.", "Tell me about it.", "I can only imagine.", "Wow!", "That sounds tough.", "That's great to hear.", "Really?", "I don't blame you.", "I'm sorry to hear that.", "Well, you earned it.", "That's incredible."];
/*N5-ladyq*/
var LADYQ2={"iv_open":["L|w|I'm down here with the winner. Take a breath. Congratulations!","L||Over here! You must be exhausted. How are you feeling?","L|n|I know it's been a tough one. Can we talk for a moment?","L||Thanks for coming over. What a race that was."],"iv_close":["L|w|Thank you. Go and celebrate with your crew.","L|w|Thanks. Get some rest, you earned it.","L|n|Thank you for talking to us. Better luck next time.","L|w|Thanks for your time. Enjoy the moment."],"iv_q_win":["L||Take me through that race, from the gate to the flag.","L||Walk me through what won you this race.","L||Tell me what it took to win this one.","L||What was the key to this win?","L||Tell me about the moment you knew it was yours.","L||Tell me how the race came together for you.","L||Walk me through the plan you had for this one.","L||Talk me through the race, lap by lap.","L||Take me through where this race was won.","L||Walk me through how you rode the first half of the race.","L||Tell me what this win means to you.","L||Walk me through the final laps of that win.","L||Tell me about the part of the race that decided it.","L||Walk me through how you rode the middle laps.","L||Tell me what you did best out there.","L||Tell me what you were thinking when you took the flag.","L||Talk me through how you paced yourself.","L||Take me through how you saved your energy.","L||Tell me what you were thinking in the middle of the race.","L||What was it like when you saw the flag?"],"iv_q_win_close":["L||That was close! Tell me about those last few corners.","L||Walk me through that finish. What was going on in your head?","L||You held on by a hair. Take me through the run to the flag.","L||What was going through your mind at the flag?","L||Walk me through the last few corners with him behind you.","L||Tell me what was going through your head at the flag."],"iv_q_win_wire":["L||You led every single lap. Talk me through it.","L||What was it like out front all race?","L||Tell me what you were thinking, leading from start to finish.","L||Walk me through that race from the front.","L||What was it like running alone at the front?","L||Tell me how you kept it up out front."],"iv_q_win_back":["L||You were back in the pack early, and you won. Tell me how you did it.","L||From the pack to the front. Walk me through it.","L||What turned it around for you out there?","L||Walk me through the climb to the lead.","L||Tell me about that first lap and how you fought back from there.","L||Tell me how you got to the front."],"iv_q_p2":["L||Second place. Take me through your race.","L||Second in a field like this. Tell me how it went.","L||What decided it between you and the winner?","L||Walk me through the last laps behind the winner.","L||Take me through the fight for the win.","L||Tell me where the win got away."],"iv_q_p3":["L||A podium finish! Tell me about your race.","L||Third place. Walk me through how you got there.","L||Third. Tell me what it took to get on that podium.","L||Walk me through your race. How did you end up on the podium?","L||Walk me through how the race went for you.","L||Tell me what the podium means to you."],"iv_q_p45":["L||Just off the podium. Tell me about your race.","L||So close to the top three. What was your race like?","L||Walk me through where the podium got away.","L||Tell me how the race went for you up there.","L||Talk me through where you lost touch with the podium.","L||Take me through your race."],"iv_q_p6":["L||You were up in the front pack all race. Tell me about your race.","L||You fought hard near the front. Walk me through your race.","L||Talk me through the fight for places up near the front.","L||Tell me about the race you had near the front."],"iv_q_mid":["L||You were right in the middle of that pack. Tell me about your race.","L||You fought in the pack all race. What was it like?","L||Take me through the traffic you had to ride in.","L||What happened out there in the middle?"],"iv_q_back":["L||That looked like a hard race. Tell me what happened.","L||Take me through your race. What went wrong?","L||Tell me about your race. What went wrong?","L||Walk me through what happened from the start.","L||Take me through what went wrong."],"iv_q_dnf":["L||Tell me what happened out there.","L||Take me through the moment it ended.","L||Walk me through what happened out there.","L||What happened right before it ended?"],"iv_q_climb":["L||You came through the field! Tell me how you did that.","L||You kept moving forward all race. Walk me through it.","L||Tell me about the climb. How did you come through the field?","L||Walk me through how you moved up so far.","L||What was it like coming through the field?"],"iv_q_fall":["L||I saw you go down and get back up. Tell me what happened.","L||Take me through the fall. What did you see?","L||Tell me about that crash. What happened?","L||Tell me about the moment you hit the ground.","L||Take me through how you got back on.","L||Walk me through the crash and the restart."],"iv_q_battle":["L||You and another rider went at it for laps. Tell me about that fight.","L||Tell me what that fight was like from the inside.","L||Tell me about the rider you fought with.","L||What was it like racing so close together?","L||Walk me through that fight."],"iv_f_start":["L||Tell me about your start.","L||Walk me through that first turn.","L||What happened off the gate?","L||Tell me how your start went.","L||Talk me through the first few corners.","L||What was going through your head at the gate?","L||Tell me about the first lap. What did you see?","L||Take me through the start, from the gate to the first corner.","L||Tell me what the gate drop felt like.","L||Walk me through the first minute of the race.","L||Tell me what your start was like.","L||Tell me what you saw at the start.","L||Tell me how you got off the line.","L||What was it like in that first turn, with everybody around you?","L||Talk me through your start.","L||Take me through that first lap.","L||Walk me through the gate drop.","L||Tell me about the first corner.","L||Walk me through your first two laps.","L||Take me through the opening laps."],"iv_f_pass":["L||Tell me about that pass.","L||Talk me through that move.","L||What were you thinking on that pass?","L||Walk me through that pass.","L||Tell me about the moment you went for it.","L||Walk me through how you lined up that move.","L||Talk me through the corner where you got by.","L||Take me through how you set up the pass, from a few corners before.","L||Take me through the move.","L||Tell me what you did differently on that lap.","L||Walk me through the line you chose.","L||Talk me through how long you waited for that gap.","L||Tell me what it took to make that pass stick.","L||Talk me through what you saw before you made the move.","L||What was going through your head on that pass?","L||Tell me how you set up that pass.","L||Take me through the moment you committed.","L||What was it like going by him?","L||Tell me how you got the drive out of the corner before.","L||Walk me through the exit that set it up."],"iv_f_fall":["L||Talk me through that crash.","L||Tell me what happened when you went down.","L||Walk me through that fall.","L||Take me through the fall.","L||Tell me what you felt just before you went down."],"iv_f_battle":["L||Tell me about that battle.","L||Walk me through those laps together.","L||Talk me through that fight.","L||Take me through those laps with him.","L||Tell me what that battle was like."],"iv_f_last":["L||Tell me about the last lap.","L||Walk me through those final corners.","L||What happened on the last lap?","L||Talk me through the last lap.","L||Tell me about the final lap. What was it like with the flag coming?","L||Walk me through the last corner.","L||Talk me through the final straight.","L||Tell me what you were doing in those last few corners.","L||Take me through the last time around the track.","L||What was going through your head on the last lap?","L||Take me through the final two laps.","L||What was it like coming to the flag?","L||Walk me through the last jump and the run to the line.","L||Walk me through the final stretch.","L||Tell me how the last lap went.","L||Take me through the last lap.","L||Take me through how you rode the final laps.","L||Tell me about the closing laps. What did you see?","L||What was it like in those closing laps?","L||Talk me through the last few minutes of the race."],"iv_f_fast":["L||You had the fastest lap. What did you do right?","L||Tell me about your fastest lap.","L||Tell me how you found that fast lap.","L||Walk me through your fastest lap."],"iv_f_points":["L||You lead the points. How much did the points matter out there?","L||Tell me what the points mean to you.","L||What was it like racing with the points lead?"],"iv_f_what":["L||Talk me through that moment.","L||What happened right there?","L||Tell me about that moment.","L||Take me through that moment."]};
(function(){ for(var k in LADYQ2){ var A=LADYQ[k]||(LADYQ[k]=[]); LADYQ2[k].forEach(function(l){ if(A.indexOf(l)<0) A.push(l); }); } })();
var LADYQ3={"iv_q_win":["L||Walk me through how this win came together for you.","L||Tell me what you felt the moment you crossed the line.","L||Talk me through what went right for you today."],"iv_q_win_close":["L||Walk me through the final stretch with him so close."],"iv_q_win_wire":["L||Tell me how you stayed in control out front for the whole race."],"iv_q_win_back":["L||Take me through how you worked your way up to the front."],"iv_q_p2":["L||Take me through your race and how you ended up second.","L||Talk me through your day from the gate to the flag.","L||Tell me what second place means to you after that."],"iv_q_p3":["L||Take me through how you earned a spot on that podium.","L||Talk me through what put you on the podium today."],"iv_q_p45":["L||Walk me through your race and how close it got.","L||Take me through the race you had up near the podium.","L||Talk me through how your race went from the start."],"iv_q_p6":["L||Take me through the race you had in the front half.","L||Walk me through the moments that mattered for you."],"iv_q_mid":["L||Talk me through the race you had in the pack.","L||Take me through how your day went out there.","L||Walk me through the race from the middle of the field."],"iv_q_dnf":["L||Tell me what you remember of the moment it ended.","L||Take me through the last thing you remember of the race.","L||Walk me through your race up to the moment it stopped."],"iv_f_pass":["L||Tell me how that pass came together.","L||Walk me through the corner where you made it happen."],"iv_f_start":["L||Tell me what the first few seconds looked like from your bike.","L||Talk me through how the pack went into that first corner."],"iv_f_last":["L||Tell me what you were working on in the closing laps.","L||Walk me through how you rode the end of the race."],"iv_f_fall":["L||Tell me what you remember about the moment you went down.","L||Take me through how you got back going after that.","L||Talk me through the fall and what went through your head."],"iv_close":["L||Thanks for your time. Get some rest and some water.","L||Thanks for talking to us. That was a great conversation.","L|w|Thank you. That was a race to remember. Congratulations!","L||Thank you for your time. We'll see you at the next one.","L|n|Thank you. You gave it everything today, and we saw it."]};
(function(){ for(var k in LADYQ3){ var A=LADYQ[k]||(LADYQ[k]=[]); LADYQ3[k].forEach(function(l){ if(A.indexOf(l)<0) A.push(l); }); } })();   /* (voices28: 36 more questions for Victoria; none has a recording yet, so none is ever chosen until its clip is in the booth index: question() asks okHas for every unit) */
/*N5-ladyq-end*/
function ladyHand(kind,o,seed,skip){ var A=LADYH[kind]||[], best=null; A.forEach(function(r){ if(!okHas(o&&o.has,r[0],r[1])||(skip&&skip(r[1]))) return; var h=hashS(seed+"|"+r[1]), age=ageQ(r[1]); if(!best||age>best.age||(age===best.age&&h<best.h)) best={r:r,age:age,h:h}; }); if(!best||best.age<1e9) return null;   /* (N5: a hand-over or a take-back is never said twice) */ if(KEPT){ (KEPT.asked||(KEPT.asked={}))[best.r[1]]=1; } return { who:best.r[0], text:best.r[1], units:[best.r[1]], key:kind, ev:null, ms:estMs(best.r[0],best.r[1]) }; }
function ladyInstall(){ var W=WD(); if(!W||!W.q||W.q.iv_open_L) return; W.q.iv_open_L=1; for(var k in LADYQ){ var A=W.q[k]||(W.q[k]=[]); LADYQ[k].forEach(function(l){ if(A.indexOf(l)<0) A.push(l); }); } }
function ladyOn(o){ ladyInstall(); if(!o||typeof o.has!=="function") return false; var n=0; for(var k in LADYQ){ if(!/^iv_(q_|f_|open|close)/.test(k)) continue; LADYQ[k].forEach(function(l){ var q=parseQ(l); if(!/\{last\}/.test(q.text)&&q.units.every(function(u){ return okHas(o.has,"L",u); })) n++; }); } return n>=24; }

/* ---------------- what he remembers ---------------- */
function nm(G,id){ var R=G&&G.riders&&G.riders[id]; return R?R.name:""; }
function orderAt(R,t,o){ var T=TM(), n=R.n, i, p=o.p||(o.p=[]), q=o.o||(o.o=[]); q.length=0; for(i=0;i<n;i++){ p[i]=T.progressAt(R,i,t); q.push(i); } q.sort(function(a,b){ return (p[b]-p[a])||(a-b); }); return q; }
function stateOf(R,s,t){ var B=BT(); try{ return B&&B.stateAt?B.stateAt(R,s,t):"run"; }catch(e){ return "run"; } }
function rankIn(o,s){ for(var i=0;i<o.length;i++) if(o[i]===s) return i+1; return o.length; }
/* THE GRID: every rider's progress once a second (once for the whole race, in slices of a few ms so a Fire TV never stalls: prepare()); the memories read it */
function gridOf(Kp){ if(Kp.grid&&Kp.grid.done) return Kp.grid; buildGrid(Kp,true); return Kp.grid; }
function buildGrid(Kp,sync,cb){
  var R=Kp.R, T=TM(), n=R.n, rows=T.standings(R), W0=rows[0], end=W0.t, step=K.step; if(end/step>K.samples) step=Math.ceil(end/K.samples/100)*100;
  var gr=Kp.grid||(Kp.grid={ step:step, n:n, ts:[], P:[], done:false, end:end, next:step, cbs:[] }); if(cb) gr.cbs.push(cb); if(gr.done){ if(cb) cb(gr); return; } if(gr.running&&!sync) return; gr.running=true;
  function slice(){
    var t0=Date.now(), lim=sync?1e9:K.sliceMs;
    while(gr.next<end-300&&Date.now()-t0<lim){ var t=gr.next, a=new Float32Array(n), i; for(i=0;i<n;i++) a[i]=T.progressAt(R,i,t); gr.ts.push(t); gr.P.push(a); gr.next+=gr.step; }
    if(gr.next<end-300){ if(sync) slice(); else setTimeout(slice,0); return; }
    gr.done=true; gr.running=false; var c=gr.cbs.splice(0); c.forEach(function(f){ try{ f(gr); }catch(e){} });
  }
  slice();
}
function prepare(G,cb){ var Kp=KEPT; if(!Kp){ if(cb) cb(null); return null; } try{ buildGrid(Kp,false,cb); }catch(e){ Kp.err=String(e&&e.message||e); if(cb) cb(null); } return Kp; }
function rankAt(P,s,n){ var r=1, ps=P[s], i; for(i=0;i<n;i++){ if(i===s) continue; if(P[i]>ps||(P[i]===ps&&i<s)) r++; } return r; }
/* a fall's cause group: the picture's own words are in the answers' keys */
var FALLKEY={over:"fall_jump",short:"fall_jump",nose:"fall_jump",crook:"fall_jump",whoops:"fall_whoops",swap:"fall_whoops",rut:"fall_rut",hot:"fall_turn",contact:"fall_contact"};

function memory(G,seat){
  var Kp=KEPT; if(!Kp||Kp.R==null) return null; if(Kp.G&&G&&Kp.G.sid!==G.sid) G=Kp.G; if(Kp.mem[seat]) return Kp.mem[seat];
  var R=Kp.R, T=TM(), tm=R.tm, n=R.n, rows=T.standings(R), i, j, k, m={ s:seat, id:R.r[seat].id, n:n, ok:false };
  var row=null, place=0; for(i=0;i<rows.length;i++) if(rows[i].s===seat){ row=rows[i]; place=i+1; break; }
  if(!row) return null;
  var W0=rows[0], p0=(tm.p||90), L=W0.laps||tm.L||0;
  m.place=place; m.dnf=!!row.dnf; m.laps=L; m.lapS=p0; m.end=W0.t;
  /* the margin to the man behind (same laps) and the man ahead */
  var nx=rows[place], pv=rows[place-2]; m.behind=nx&&!nx.dnf&&nx.laps===row.laps?(nx.t-row.t)/1000:null; m.ahead=pv&&pv.laps===row.laps?(row.t-pv.t)/1000:null;
  m.marg=place===1?m.behind:null;
  /* lap 1: his place when the first rider has done the first lap, and the holeshot */
  var t1=[], best=1e12; for(i=0;i<n;i++){ var x=T.timeAt(R,i,1); t1.push(x); }
  var cnt=1, mine=t1[seat]; if(mine==null) m.lap1=n; else { for(i=0;i<n;i++) if(i!==seat&&t1[i]!=null&&(t1[i]<mine||(t1[i]===mine&&i<seat))) cnt++; m.lap1=cnt; }
  m.hs=tm.hs===seat; m.hsT=tm.r[seat].t1>0?tm.r[seat].t1:4500;
  /* the laps he led at their ends */
  var ledN=0, first1=0; for(k=1;k<=L;k++){ var tb=1e12, who=-1; for(i=0;i<n;i++){ var tx=T.timeAt(R,i,k); if(tx!=null&&tx<tb){ tb=tx; who=i; } } if(who===seat){ ledN++; if(k===1) first1=1; } }
  m.led=ledN; m.wire=ledN===L&&L>0&&!m.dnf;
  m.fast=!!(tm.best&&tm.best.s===seat);
  /* the places once a second, from the gate to his own end (the grid) */
  var GR=gridOf(Kp), tEnd=row.dnf?(R.tm.r[seat].dnf?R.tm.r[seat].dnf.t:W0.t):row.t, buf={ p:[], o:[] }, ev=[], t, gi, step=GR.step;
  var lapT=T.timeAt(R,seat,Math.max(0,L-1)); if(lapT==null) lapT=Math.max(0,tEnd-p0*1000);
  m.lastLapT=lapT; m.tEnd=tEnd;
  var run=0, runWith=-1, bestRun=0, bestRunWith=-1, bestRunAt=0, alone=0, tot=0, prevP=null;
  for(gi=0;gi<GR.ts.length;gi++){
    t=GR.ts[gi]; if(t>=tEnd-300) break; var P=GR.P[gi];
    if(prevP){ var ps0=prevP[seat], ps1=P[seat];
      for(j=0;j<n;j++){ if(j===seat) continue; var wasAhead=prevP[j]>ps0||(prevP[j]===ps0&&j<seat), isAhead=P[j]>ps1||(P[j]===ps1&&j<seat);
        if(wasAhead&&!isAhead) ev.push({k:"pass",a:seat,d:j,t0:t-step,t1:t});
        else if(!wasAhead&&isAhead) ev.push({k:"passed",a:j,d:seat,t0:t-step,t1:t}); } }
    prevP=P;
    var ps=P[seat], close=-1, cd=1e9; for(i=0;i<n;i++){ if(i===seat) continue; var dd=Math.abs(P[i]-ps)*p0; if(dd<cd){ cd=dd; close=i; } }
    tot++;
    if(cd<1.2&&stateOf(R,seat,t)==="run"&&stateOf(R,close,t)==="run"){ if(close===runWith) run+=step; else { run=step; runWith=close; } if(run>bestRun){ bestRun=run; bestRunWith=close; bestRunAt=t; } } else { run=0; runWith=-1; }
    if(cd>3.0) alone++;
  }
  /* a pass is only a pass when both ran (a man who stopped on the track is not passed) and the swap is found to the millisecond */
  m.passes=[]; m.passedBy=[];
  ev.forEach(function(q){
    var a=q.a, d=q.d, lo=q.t0, hi=q.t1, kk, ok=true; for(kk=0;kk<12;kk++){ var mid=(lo+hi)/2; if(T.progressAt(R,a,mid)>T.progressAt(R,d,mid)) hi=mid; else lo=mid; }
    var tp=Math.round(hi); if(stateOf(R,a,tp)!=="run"||stateOf(R,d,tp)!=="run") return;
    var o2=orderAt(R,tp+30,buf), pa=rankIn(o2,a), rec={ a:a, d:d, tm:tp, place:pa, t0:tp-3800, t1:tp+2400 };
    if(q.k==="pass") m.passes.push(rec); else m.passedBy.push(rec); });
  /* falls: the holds of the record (their reasons are the model's) */
  m.falls=[]; var Rm=tm.r[seat]; (Rm.hold||[]).forEach(function(h){ var t0=h[0], o3=orderAt(R,t0,buf), pa=rankIn(o3,seat), why=h[3]||""; m.falls.push({ tm:t0, t1:h[1], why:why, o:(h[5]!=null&&h[5]>=0)?h[5]:-1, place:pa, lap:Math.floor(T.progressAt(R,seat,t0))+1, out:!!(Rm.dnf&&Rm.dnf.why==="crash"&&Rm.dnf.t<=h[1]+50) }); });
  /* the closing lap: a pass he made, a place he lost, the places he gained in the last third */
  m.lp=null; m.ll=null; m.push=0; var lateStart=tEnd*0.66;
  m.passes.forEach(function(q){ if(q.tm>=lapT-200&&(!m.lp||q.place<m.lp.place)) m.lp=q; if(q.tm>=lateStart) m.push++; });
  m.passedBy.forEach(function(q){ if(q.tm>=lapT-200&&(!m.ll||q.place>m.ll.place)) m.ll=q; if(q.tm>=lateStart) m.push--; });
  /* the lead he took by a pass before the last lap */
  m.took=null; m.passes.forEach(function(q){ if(q.place===1&&q.tm<lapT-200&&!m.took) m.took=q; });
  /* the pass he remembers: the best place gained before the last lap */
  m.bigPass=null; m.passes.forEach(function(q){ if(q.tm>=lapT-200) return; if(q.place<=5&&(!m.bigPass||q.place<m.bigPass.place||(q.place===m.bigPass.place&&q.tm>m.bigPass.tm))) m.bigPass=q; });
  m.lostPass=null; m.passedBy.forEach(function(q){ if(q.tm>=lapT-200) return; if(q.place<=6&&(!m.lostPass||q.place<m.lostPass.place)) m.lostPass=q; });
  m.net=m.lap1-place;   /* places gained from the first lap to the line */
  m.battle=bestRun>=2.5*p0*1000?{ w:bestRunWith, ms:bestRun, laps:Math.round(bestRun/(p0*1000)), tm:bestRunAt }:null;
  m.alone=tot>12&&alone/tot>0.7&&place<=6;
  /* held off a man who was close behind him at the line */
  m.held=m.behind!=null&&m.behind<1.0&&!m.dnf&&place<=10?{ d:nx.s, gap:m.behind }:null;
  /* the standing facts the lines may use */
  /* number 15B: what the sentences about the track and the way a pass was made may claim, and the man he was closing in on */
  m.stadium=!!(G&&(G.series==="sx"||G.series==="smx")); m.anyRut=false; m.anyWhoops=false; m.rough=false;
  tm.r.forEach(function(Q){ (Q.hold||[]).forEach(function(h){ var w=h[3]||""; if(w==="rut") m.anyRut=true; if(w==="whoops"||w==="swap") m.anyWhoops=true; if(w==="rut"||w==="whoops"||w==="swap"||w==="hot") m.rough=true; }); });
  m.rem=m.falls.some(function(f){ return !f.out; })&&!m.dnf;
  m.tries={ inside:{}, wide:{} }; try{ var RC=tm.rc; if(RC&&RC.L) RC.L.forEach(function(o){ if(o[1]!==seat||o[4]!==1) return; if(o[3]===3) m.tries.inside[o[2]]=1; else if(o[3]===5) m.tries.wide[o[2]]=1; }); }catch(e){}
  m.outBy=null; if(!m.dnf&&place>1&&pv&&pv.laps===row.laps&&!m.lp){ var gS=(row.t-pv.t)/1000, tA=lapT, gA=(T.progressAt(R,pv.s,tA)-T.progressAt(R,seat,tA))*p0;
    if(gS>0.15&&gS<1.5&&gA-gS>=1.0&&stateOf(R,pv.s,tA)==="run") m.outBy=pv.s; }
  m.red=false; m.next=false;
  try{ var S0=SN(); if(S0&&!Kp.one&&G){ var L2=S0.standings(G); m.red=!!(L2&&L2[0]===m.id&&(G.pts&&G.pts[m.id]>0)); m.next=!G.over&&!Kp.one&&!Kp.roundDone; } }catch(e){}
  var hum={}; (G.humans||[]).forEach(function(h){ hum[h]=1; }); m.human=!!hum[m.id];
  m.ok=true; Kp.mem[seat]=m; return m;
}

/* ---------------- which keys are true (the one place the answers' claims are decided) ---------------- */
function headline(m){
  if(m.dnf) return "dnf";
  if(m.place===1){ if(m.marg!=null&&m.marg<1.5) return "win_close"; if(m.wire&&!m.took) return "win_wire"; if(m.lap1>=8) return "win_back"; return "win"; }
  if(m.place===2) return "p2"; if(m.place===3) return "p3"; if(m.place<=5) return "p45"; var sh=m.place/Math.max(1,m.n||22); if(sh<0.35) return "p6"; if(sh<=0.66) return "mid"; return "back";   /* (N5: by the share of the field, not by fixed places: 6th of 40 is the front of the pack, 10th of 22 is the middle) */
}
/* the candidates: {key, t (race time ms: the order of the telling), score, clip (the moment to cut to) or null, grp (two of one group never together)} */
function candidates(m){
  var C=[], T1=0, clipOf=function(k,q,ms){ return q?{k:k,t0:q.t0!=null?q.t0:q.tm-(ms&&ms[0]||3800),t1:q.t1!=null?q.t1:q.tm+(ms&&ms[1]||2400),tm:q.tm,a:q.a,d:q.d!=null?q.d:-1,place:q.place||m.place,gap:null,why:""}:null; };
  var stClip=function(){ var t=Math.max(2200,Math.min(m.hsT||4500,9000)); return {k:"start",t0:Math.max(0,t-2400),t1:t+2000,tm:t,a:m.s,d:-1,place:m.lap1,gap:null,why:"",gen:1}; };
  var fin={k:"finish",t0:Math.max(0,m.tEnd-4500),t1:m.tEnd+1500,tm:m.tEnd,a:m.s,d:-1,place:m.place,gap:null,why:"",gen:1};
  var lateClip={k:"near",t0:m.tEnd-6000,t1:m.tEnd,tm:m.tEnd-2600,a:m.s,d:-1,place:m.place,gap:null,why:"",gen:1};
  var midP=m.passes&&m.passes.length?m.passes[Math.floor(m.passes.length/2)]:null;
  /* the start */
  if(m.hs&&m.lap1<=2) C.push({key:"s_hole",t:0,score:m.place<=3?72:44,clip:{k:"holeshot",t0:Math.max(0,(m.hsT||4500)-3500),t1:(m.hsT||4500)+1600,tm:m.hsT||4500,a:m.s,d:-1,place:1},grp:"start"});
  else if(m.lap1<=3) C.push({key:"s_top3",t:0,score:m.place<=5?30:22,clip:stClip(),grp:"start"});
  else if(m.lap1<=Math.round(0.66*(m.n||22))) C.push({key:"s_mid",t:0,score:m.net>=4?48:18,clip:stClip(),grp:"start"});
  else C.push({key:"s_bad",t:0,score:m.net>=5?70:36,clip:stClip(),grp:"start"});
  /* the race */
  if(m.took) C.push({key:"took_lead",t:m.took.tm,score:86,clip:clipOf("lead",m.took),grp:"pass"});
  else if(m.bigPass) C.push({key:"pass",t:m.bigPass.tm,score:50+(6-m.bigPass.place)*3,clip:clipOf("pass",m.bigPass),grp:"pass"});
  if(m.net>=5&&!m.took) C.push({key:"climb",t:m.tEnd*0.5,score:74+Math.min(10,m.net),clip:midP?clipOf("pass",midP):null,grp:"pass"});
  if(m.lostPass&&m.lostPass.place<=5) C.push({key:"passed",t:m.lostPass.tm,score:36,clip:clipOf("pass",{tm:m.lostPass.tm,a:m.lostPass.a,d:m.lostPass.d,place:m.lostPass.place,t0:m.lostPass.t0,t1:m.lostPass.t1}),grp:"passed"});
  if(m.battle) C.push({key:"battle",t:m.battle.tm,score:62+Math.min(10,m.battle.laps),clip:{k:"near",t0:m.battle.tm-5000,t1:m.battle.tm+1500,tm:m.battle.tm,a:m.s,d:m.battle.w,place:m.place,gap:null,why:"",gen:1},grp:"battle"});
  if(m.alone) C.push({key:"alone",t:m.tEnd*0.5,score:24,clip:null,grp:"alone"});
  /* the falls: the worst (the one that cost the most places) tells */
  if(m.falls.length){ var f=null; m.falls.forEach(function(q){ if(!f||q.place<f.place||(q.place===f.place&&q.tm>f.tm)) f=q; });
    var key=FALLKEY[f.why]; if(key&&!f.out) C.push({key:key,t:f.tm,score:90-(f.place>10?20:0),clip:{k:"fall",t0:f.tm-4200,t1:f.tm+3800,tm:f.tm,a:m.s,d:f.o,place:f.place,why:f.why,gap:null},grp:"fall"}); }
  /* the end */
  if(m.lp) C.push({key:"l_pass",t:m.lp.tm,score:96,clip:clipOf("pass",m.lp),grp:"late"});
  else if(m.ll&&!m.dnf) C.push({key:"l_lost",t:m.ll.tm,score:70,clip:clipOf("pass",{tm:m.ll.tm,a:m.ll.a,d:m.ll.d,place:m.ll.place,t0:m.ll.t0,t1:m.ll.t1}),grp:"late"});
  else if(m.held) C.push({key:"l_held",t:m.tEnd-1500,score:m.place===1?68:60,clip:{k:"near",t0:m.tEnd-5200,t1:m.tEnd+1800,tm:m.tEnd,a:m.s,d:m.held.d,place:m.place,gap:m.held.gap,why:""},grp:"late"});
  else if(m.push>=2&&!m.dnf) C.push({key:"l_push",t:m.tEnd-4000,score:52,clip:lateClip,grp:"late"});
  if(m.outBy!=null&&!m.lp&&!m.ll) C.push({key:"l_out",t:m.tEnd-2500,score:58,clip:{k:"near",t0:m.tEnd-6000,t1:m.tEnd+1500,tm:m.tEnd,a:m.s,d:m.outBy,place:m.place,gap:m.ahead,why:""},grp:"late"});
  if(m.fast) C.push({key:"x_fast",t:m.tEnd,score:40,clip:lateClip,grp:"fast"});
  C.fin=m.dnf?null:fin;
  return C;
}
/* the follow-up question for a beat key */
var FOLLOW={s_hole:"f_start",s_top3:"f_start",s_mid:"f_start",s_bad:"f_start",took_lead:"f_pass",pass:"f_pass",climb:"q_climb",passed:"f_what",battle:"f_battle",alone:"f_more",fall_jump:"f_fall",fall_whoops:"f_fall",fall_rut:"f_fall",fall_turn:"f_fall",fall_contact:"f_fall",l_pass:"f_last",l_held:"f_last",l_lost:"f_what",l_push:"f_last",l_out:"f_last",x_fast:"f_fast"};
function questionKey(m,head,beats){
  var hasFall=m.falls.length&&!m.falls.every(function(f){ return f.out; });
  if(head==="dnf") return "q_dnf";
  if(head==="win_close") return "q_win_close"; if(head==="win_wire") return "q_win_wire"; if(head==="win_back") return "q_win_back"; if(head==="win") return "q_win";
  if(hasFall&&m.place>3) return "q_fall";
  if(head==="p2") return "q_p2"; if(head==="p3") return "q_p3"; if(head==="p45") return "q_p45"; if(head==="p6") return m.net>=6?"q_climb":"q_p6";
  if(m.net>=6) return "q_climb";
  if(head==="mid") return m.battle?"q_battle":"q_mid"; return "q_back";
}

/* ---------------- the words ---------------- */
function lastOf(raw){ var s=String(raw||"").replace(/\s*\([^)]*\)/g," ").replace(/\s+/g," ").trim(); s=s.replace(/,?\s+(Jr\.?|Sr\.?|II|III|IV)$/i,""); var p=s.split(" "); return p.length?p[p.length-1]:s; }
function nameUnit(G,id,has,whoRole){
  var R=G.riders&&G.riders[id]; if(!R||R.kind==="human"||R.human) return null;
  var AR=MX.AnnounceRec, raw=R.name, last=lastOf(raw);
  if(AR&&AR.RecSame&&AR.RecSame[last]) last=AR.RecSame[last];
  var whole=AR&&AR.RecWhole&&AR.RecWhole[raw]===1; if(whole) last=raw;
  var u=last+","; if(typeof has==="function"){ var ok=false; try{ ok=!!has(whoRole,u); }catch(e){ ok=false; } if(!ok) return null; }
  return u;
}
/* ---------------- the memory of the interviews (BRIEF-15B 4): its own small store beside the save, localStorage key bg_mxwar_iv, solo page and TV alike ----------------
   per voice (vn[v] = how many interviews that voice has given) which sentence was heard at which count; for the interviewer (n = interviews so far) which question; the second man of the last race.
   A sentence or question that was heard fewer than K.fresh interviews ago is not told again. */
var SK="bg_mxwar_iv", ST=null;
function store(){ if(ST) return ST; var s=null; try{ var raw=g.localStorage&&g.localStorage.getItem(SK); if(raw) s=JSON.parse(raw); }catch(e){ s=null; }
  if(!s||s.v!==1||!s.s||!s.q) s={ v:1, n:0, vn:{}, s:{}, q:{}, lq:"", sec:"" }; ST=s; return s; }
function persist(){ try{ if(g.localStorage&&ST) g.localStorage.setItem(SK,JSON.stringify(ST)); }catch(e){} }
function resetStore(){ ST={ v:1, n:0, vn:{}, s:{}, q:{}, lq:"", sec:"" }; persist(); return ST; }
K.fresh=14; K.freshLong=200; K.freshQ=16; K.minAns=4500; K.fillTo=30000; K.minTalk=25000; K.want=3; K.limit=56000; K.limitR=50000; K.minTalkR=30000; K.minTalkP=26000; K.fillToR=38000;   /* (voices28: a talk of a regional voice is at most 50 s, then her close and his goodbye are on top) */ /* (N5) a short filler sentence is not told again inside 14 interviews of his voice (the pool of one voice and one key holds 1 to 3 of them), a long recorded answer not inside 200; a question never twice while the pool has one not yet heard, then the one heard longest ago if that was 40 interviews back */
function sid(t){ return hashS(t).toString(36); }
function strip(t){ return String(t).replace(/^\s*\[[^\]]+\]\s*/,""); }
function f3(t){ return strip(t).toLowerCase().replace(/[^a-z' ]/g," ").trim().split(/\s+/).slice(0,3).join(" "); }
function okHas(has,role,u){ if(typeof has!=="function") return true; try{ return !!has(role,u); }catch(e){ return false; } }
function ageS(v,t){ var S=store(), a=S.s[v], l=a&&a[sid(t)]; return l==null?1e9:(S.vn[v]|0)-l; }
function ageQ(t){ var S=store(), l=S.q[sid(t)]; return l==null?1e9:S.n-l; }
/* one sentence of a voice for a key and a role (1 = answers, 2 = adds): never one heard in the last K.fresh interviews of that voice, none twice in this round, no first three words twice in this round; the longest unheard first */
/* number 15 (the lead): no line says he is fine when he was hurt or carried off, and no "nothing hurt" after a hold of more than 12 s: a man who went out, or lay a long time, is never "fine" in his own words */
var FINE=/\b(nothing hurt|not hurt|unhurt|no pain|i'?m (fine|okay|ok|all good|alright|good)|everything'?s fine|i'?m like, okay, bike'?s fine|walked away)\b/i;
function hurtOf(m){ if(m.dnf) return true; var f=m.falls||[]; for(var i=0;i<f.length;i++) if(f[i].out||(f[i].t1-f[i].tm)>12000) return true; return false; }
function pickSent(ctx,v,key,r,seed){
  var W=WD(), V=W&&W.voices&&W.voices[v], A=V&&V.s&&V.s[key], list=A&&A[r-1]; if(!list||!list.length) return null;
  var best=null, role="V"+v; list.forEach(function(t){ if(ctx.used[t]||ctx.f3[f3(t)]||!okHas(ctx.has,role,t)||(ctx.hurt&&FINE.test(t))) return; var age=ageS(v,t); if(age<K.fresh) return; var h=hashS(seed+"|"+t); if(!best||age>best.age||(age===best.age&&h<best.h)) best={t:t,age:age,h:h}; });
  return best?best.t:null; }
function useSent(ctx,t){ ctx.used[t]=1; ctx.f3[f3(t)]=1; }
function hasFresh(ctx,v,key,r){ var W=WD(), V=W&&W.voices&&W.voices[v], A=V&&V.s&&V.s[key], list=A&&A[r-1]; if(!list) return false; for(var i=0;i<list.length;i++){ var t=list[i]; if(!ctx.used[t]&&!ctx.f3[f3(t)]&&okHas(ctx.has,"V"+v,t)&&!(ctx.hurt&&FINE.test(t))&&ageS(v,t)>=K.fresh) return true; } return false; }
/* an answer: 1 to 3 whole sentences of his voice, put one after the other: the one that answers (role 1), the one that adds (role 2), and what the add-ons give */
function answer(G,key,v,o,seed,ctx,more){
  ctx=ctx||newCtx(o); var s1=pickSent(ctx,v,key,1,seed); if(!s1) return null; useSent(ctx,s1); var out=[s1], ks=[key], extra=more||{};
  if(extra.two!==false){ var s2=pickSent(ctx,v,key,2,seed+"|2"); if(s2){ useSent(ctx,s2); out.push(s2); ks.push(key); } }
  (extra.add||[]).forEach(function(a){ if(out.length>=4) return; var t=pickSent(ctx,v,a[0],a[1],seed+"|"+a[0]); if(t){ useSent(ctx,t); out.push(t); ks.push(a[0]); } });
  var text=out.map(strip).join(" "), role="V"+v;
  return { who:role, text:text, units:out, ks:ks, key:key, ev:null, ms:estMs(role,text) };
}
/* N5: a LONG answer: one recorded answer of 8 to 15 s (words-15.js W.long[voice][key], recorded as "V<n>|text"; it slots in by itself once the clip is in the booth's index) that tells what happened to him: it names the thing, the way a key's fact is true */
var TRACKWORD=/\b(rough|ruts?|whoops|bumpy)\b/i;
function longList(ctx,v,key){ var W=WD(), L=W&&W.long&&W.long[v]&&W.long[v][key], out=[]; if(!L) return out; var role="V"+v;
  L.forEach(function(t){ if(ctx.used[t]||ctx.f3[f3(t)]||!okHas(ctx.has,role,t)||(ctx.hurt&&FINE.test(t))) return; if(typeof ctx.has!=="function") return; if(TRACKWORD.test(t)&&!(ctx.m&&(ctx.m.rough||ctx.m.anyRut||ctx.m.anyWhoops))) return;   /* (a recorded answer that talks about the track is told only when the race's record has a rut, whoops or rough ground) */ var age=ageS(v,t); if(age<K.freshLong) return; out.push({t:t,age:age}); }); return out; }
function longAnswer(G,key,v,o,seed,ctx){ var L=longList(ctx,v,key); if(!L.length) return null; var best=null; L.forEach(function(x){ var h=hashS(seed+"|"+x.t); if(!best||x.age>best.age||(x.age===best.age&&h<best.h)) best={t:x.t,age:x.age,h:h}; });
  useSent(ctx,best.t); var role="V"+v, text=strip(best.t); return { who:role, text:text, units:[best.t], ks:[key], key:key, ev:null, ms:estMs(role,text), long:true }; }
/* N5: once a recorded long answer exists for a voice and a key, the short fillers of that key are not used any more (they are the "Seemed like a decent time" answers the owner hated); the fact waits until a long one is unheard */
function hasLongRec(ctx,v,key){ var W=WD(), L=W&&W.long&&W.long[v]&&W.long[v][key]; if(!L||typeof ctx.has!=="function") return false; for(var i=0;i<L.length;i++) if(okHas(ctx.has,"V"+v,L[i])) return true; return false; }
function anyLongRec(ctx,v){ var W=WD(), L=W&&W.long&&W.long[v]; if(!L) return false; for(var k in L) if(hasLongRec(ctx,v,k)) return true; return false; }
function canAnswer(ctx,v,key){ if(longList(ctx,v,key).length) return true; if(hasLongRec(ctx,v,key)) return false; return hasFresh(ctx,v,key,1); }
/* ---------------- THE REGIONAL VOICES (voices28.js, words-28.js; 2026-12-28) ----------------
   A rider whose home region's voice is recorded ("R_<voice>|<text>" clips in the booth's index) tells whole recorded stories of THIS race: the result first, then what follows from it, and his goodbye last. A voice is used for a whole interview,
   never mixed with another; what is not recorded does not exist for the planner. An answer is never told again while a fitting one that was not heard is left; then the one heard longest ago, never in two interviews running (the same race day). */
function RVm(){ return MX.RiderVoices||req("./voices28.js"); }
function isRider(w){ return /^(V\d|R_)/.test(String(w)); }
function covOf(ctx,vid){ var c=ctx.rc||(ctx.rc={}); if(c[vid]) return c[vid]; var RV=RVm(); return (c[vid]=RV&&typeof ctx.has==="function"?RV.cover(vid,ctx.has):{keys:{},n:0}); }
function pickR(ctx,vid,rk,m,c,seed){
  var L=covOf(ctx,vid).keys[rk], RV=RVm(), best=null; if(!L||!RV) return null;
  L.forEach(function(t){ if(ctx.used[t]||!RV.fits(t,rk,m,c||{})||(ctx.hurt&&FINE.test(t))) return; var age=ageS(vid,t); if(age<1&&!ctx.rep) return; var h=hashS(seed+"|"+t); if(!best||age>best.age||(age===best.age&&h<best.h)) best={t:t,age:age,h:h}; });   /* (ctx.rep: a man with a pinned voice may tell the answer of his last interview again when it is all that is left: his voice stays his) */
  return best?best.t:null; }
function optR(ctx,vid,m,c,key){ var RV=RVm(), O=RV?RV.opts(key,m,c):[], i, fb=null; for(i=0;i<O.length;i++){ var t=pickR(ctx,vid,O[i][0],m,c,""); if(!t) continue; if(ageS(vid,t)>=1e9) return { rk:O[i][0], qk:O[i][1] }; if(!fb) fb={ rk:O[i][0], qk:O[i][1] }; } return fb; }   /* (the first option with an answer he has not told yet, else the first with any) */
function stepR(ctx,vid,f,m,seed){ var t=pickR(ctx,vid,f.opt.rk,m,f.c,seed); if(!t) return null; var role="R_"+vid; return { who:role, text:t, units:[t], ks:[f.key], key:f.key, rk:f.opt.rk, vid:vid, ev:null, ms:estMs(role,t), long:true }; }
function goodbyeR(ctx,vid,m,seed){ var RV=RVm(), L=RV.goodbye(m), i, pk=null, pt=null; for(i=0;i<L.length;i++){ var t=pickR(ctx,vid,L[i],m,{},seed+"|bye"); if(!t) continue; if(ageS(vid,t)>=1e9){ pk=L[i]; pt=t; break; } if(!pk){ pk=L[i]; pt=t; } }   /* (an unheard goodbye first, whichever key it is) */
  if(pk){ var role="R_"+vid; return { who:role, text:pt, units:[pt], ks:[pk], key:pk, rk:pk, vid:vid, ev:null, ms:estMs(role,pt), long:true, bye:true }; } return null; }
function copyOf(a){ var o={}, k; for(k in a) o[k]=a[k]; return o; }
function snap(ctx){ return { used:copyOf(ctx.used), f3:copyOf(ctx.f3), qlast:ctx.qlast, repeats:ctx.repeats, asked:KEPT&&KEPT.asked?copyOf(KEPT.asked):{} }; }
function restore(ctx,s){ ctx.used=s.used; ctx.f3=s.f3; ctx.qlast=s.qlast; ctx.repeats=s.repeats; if(KEPT) KEPT.asked=s.asked; }
/* the voice of a man for this interview. A man keeps ONE voice for a whole season (S.pin, set when his first regional interview is heard; a star's own voice is his from the start): with the pinned voice a talk is taken when it answers his result and is 26 s or more, and an answer
   may be told again when it is all that is left (his voice stays his; the repeat is the lesser fault). With no voice pinned yet each voice of his region is tried in turn on a copy of the talk and the first that tells nothing he has told before (30 s or more) is taken, else the one with the fewest repeats.
   Any exception here costs this man his regional voice for this one interview (he speaks in his old voice), never the whole show. */
function regionalTalk(G,m,usedV,o,ctx,resv){
  var sn0=snap(ctx);
  try{ return regionalTalk0(G,m,usedV,o,ctx,resv); }
  catch(e){ try{ restore(ctx,sn0); }catch(x){} ctx.rep=false; if(KEPT) KEPT.rerr=String(e&&e.message||e); return null; } }
function regionalTalk0(G,m,usedV,o,ctx,resv){
  var RV=RVm(); if(!RV||!RV.loaded()||!KEPT) return null; var P=G&&G.riders&&G.riders[m.id]; if(!P||!P.name) return null;
  var rider={ id:m.id, name:P.name, kind:m.human?"human":P.kind, human:!!m.human }, S=store(), sid=String(G.sid||""), pn=S.pin&&S.pin[sid], pinned=pn&&pn[P.name]||null, cand=RV.candidates(rider), own=!m.human&&P.kind==="pro"?RV.star(P.name):null, hadPin=!!(pinned&&cand.indexOf(pinned)>=0);
  if(!hadPin){ pinned=null; if(own&&cand.indexOf(own)>=0) pinned=own; }   /* (a star's own voice is his from the first interview) */
  var taken=copyOf(usedV), vk; for(vk in resv) if(resv[vk]!==m.s) taken[vk]=1;   /* (a star's voice is kept for the star, who may sit later in the show) */
  if(m.human){ try{ KEPT.R.r.forEach(function(r){ var q=G.riders[r.id], sv=q&&q.kind==="pro"?RV.star(q.name):null; if(sv) taken[sv]=1; }); }catch(e){} }   /* (the person at home never takes a voice that is some rider's own in this field) */
  var list=RV.pick(rider,{ has:o.has, taken:taken, pinned:pinned }), i, best=null, sn, t;
  if(pinned){
    if(list.indexOf(pinned)<0) return null;   /* (his voice is not ready or sits in this show already: the old voice this once; the pin stays) */
    sn=snap(ctx); ctx.rep=true; t=talk(G,m,pinned,o,ctx); ctx.rep=false;
    if(t.steps.length&&t.res&&t.ms>=K.minTalkP) return { v:pinned, t:t, pin:hadPin?null:{ sid:sid, name:P.name, vid:pinned } };
    restore(ctx,sn); return null; }
  for(i=0;i<list.length&&i<8;i++){ var vid=list[i]; sn=snap(ctx); t=talk(G,m,vid,o,ctx);
    if(t.steps.length&&t.res&&t.ms>=K.minTalkR){ var reps=0; t.steps.forEach(function(s){ if(isRider(s.who)&&ageS(vid,s.text)<1e9) reps++; });
      if(reps===0) return { v:vid, t:t, pin:{ sid:sid, name:P.name, vid:vid } };
      if(!best||reps<best.reps) best={ v:vid, reps:reps }; }
    restore(ctx,sn); }
  if(best){ t=talk(G,m,best.v,o,ctx); return { v:best.v, t:t, pin:{ sid:sid, name:P.name, vid:best.v } }; }
  return null; }
function newCtx(o){ return { used:{}, f3:{}, has:o&&o.has, qlast:store().lq||"", repeats:0, lady:ladyOn(o) }; }
function estMs(role,text){ var P=isRider(role)?K.rider:K.host; return Math.round(String(text).length/P.cps*1000+P.pause); }
/* an OPEN question: the last thing asked invites a story ("Talk about that pass." "Take us through it." "What happened out there?"), so any answer that tells what happened to him fits.
   "Where did you find that gap?" or "Did you know how close it was?" ask for one special thing that a recorded story does not give: such a question is not asked (N5, the CEO: "the riders have to answer like legit answers"). */
var OPEN_RE=/^(and )?(talk about|talk (me|us) through|tell (me|us)|take (me|us) through|walk (me|us) through|what happened|what was the key|what decided it|what was your race like|what was the plan|what was the story|what were you thinking|what did you see( right there)?|what was going (on|through)|what went wrong|what was it like|what got into you|what turned it around|what won you this race|what did you have today|what was different on|what did you do right|how was your race|how was that (last lap|first turn)|how did you (do it|get (this one|there|going again|off the line)|end up|come through|find a way|hold him off)|how much did the points matter|where was it won|where did it (turn|get away)|where did that come from|and the (start|fall|points|moment)|that was some fight|how hard did he make it|how did you do that|what's that like|how was that fight|how hard was that fight|how tough is it)/;
function isOpenQ(q){ var t=String(q.text||"").replace(/~/g," ").replace(/\s+/g," ").trim().toLowerCase().replace(/[.!?]+$/,""), last=t.split(/[.!?]\s+/).pop(); return OPEN_RE.test(last); }
function parseQ(line){ var p=line.split("|"), role=p[0], tags=p[1]?p[1].split(" "):[], text=p.slice(2).join("|"); return {role:role,tags:tags,text:text,units:text.split("~").map(function(u){ return u.trim(); })}; }
/* a question for the key: units with the rider's name ({last}) and the other man's ({other}) when they can be said; the one longest unheard; none of the type just asked */
function question(G,key,m,o,seed,wantRole,other,ctx){
  var W=WD(), L=W&&W.q&&W.q["iv_"+key]; if(!L) return null; ctx=ctx||newCtx(o); if(ctx.lady&&wantRole) wantRole="L"; var qrole=ctx.lady?"L":"C";
  var good=!m.dnf&&m.place<=3, isW=!m.dnf&&m.place===1, un=nameUnit(G,m.id,o&&o.has,qrole), ou=other!=null&&KEPT&&KEPT.R.r[other]?nameUnit(G,KEPT.R.r[other].id,o&&o.has,qrole):null, best=null;
  L.forEach(function(l){ var q=parseQ(l); if(wantRole&&q.role!==wantRole) return; if(!ctx.lady&&q.role==='L') return; if(ctx.lady&&!wantRole&&q.role!=='L') return; if(q.tags.indexOf("w")>=0&&!isW) return; if(q.tags.indexOf("n")>=0&&good) return; if(ctx.open&&/^(q_|f_)/.test(key)&&!isOpenQ(q)) return;   /* (N5: "w" = the winner only; a question that only a special answer fits is not asked) */
    var usesL=/\{last\}/.test(q.text), usesO=/\{other\}/.test(q.text); if(usesL&&!un||usesO&&!ou) return;
    var ln=String(un||"").replace(/[,!]$/,""), lo=String(ou||"").replace(/[,!]$/,""), units=q.units.map(function(u){ return /^\{last\}[,!]?$/.test(u)?un:/^\{other\}[,!?]?$/.test(u)?ou:u.replace(/\{last\}/g,ln).replace(/\{other\}/g,lo); }).filter(Boolean);   /* (the name in the middle of a sentence too: the caption never shows the bare mark) */
    if(!units.every(function(u){ return okHas(o&&o.has,q.role,u); })) return;
    var text=units.join(" ").replace(/,?\s+([.,!?])/g,"$1"); if(KEPT&&KEPT.asked&&KEPT.asked[text]) return; var age=ageQ(text), h=hashS(seed+"|"+text); if(!best||age>best.age||(age===best.age&&h<best.h)) best={q:q,units:units,text:text,age:age,h:h}; });
  if(!best) return null; if(best.age<1e9&&(best.age<K.freshQ||!/^(q_|f_)/.test(key))) return null;   /* (N5) the host's framing lines (open, close, out) are never told twice: with none fresh the interview goes without them */   /* never the same question again inside the window: the host asks something else, or nothing */   /* (only when the pool has no question that was not heard lately: counted, the proof shows how often) */ if(KEPT){ (KEPT.asked||(KEPT.asked={}))[best.text]=1; } return { who:best.q.role, text:best.text, units:best.units, key:key, ev:null, ms:estMs(best.q.role,best.text) };
}
/* what the add-on sentences are for a fact (all of them true by the memory's own tests) */
function addOns(m,key,tries){
  var a=[];
  if(/^fall_/.test(key)){ if(m.rem) a.push(["remount",2]); if(key==="fall_rut"&&m.anyRut) a.push(["t_ruts",1]); else if(key==="fall_whoops"&&m.stadium&&m.anyWhoops) a.push(["t_whoops",1]); else if(m.rough&&!m.stadium) a.push(["t_rough",1]); }
  else if(key==="took_lead"||key==="pass"||key==="l_pass"){ var q=key==="l_pass"?m.lp:key==="took_lead"?m.took:m.bigPass; if(q&&tries){ if(tries.inside[q.d]) a.push(["t_in",1]); else if(tries.wide[q.d]) a.push(["t_out",1]); } }
  else if(key==="battle"){ if(m.anyRut&&!m.stadium) a.push(["t_ruts",1]); else if(m.stadium&&m.anyWhoops) a.push(["t_whoops",1]); }
  return a;
}
/* the budget of a talk and who it is about */
var SCORE={ win:84, win_close:95, win_wire:90, win_back:92, p2:60, p3:56, p45:30, p6:24, mid:20, back:15, dnf:88 };
var QWIN={ win:"q_win", win_close:"q_win_close", win_wire:"q_win_wire", win_back:"q_win_back", dnf:"q_dnf", p2:"q_p2", p3:"q_p3", p45:"q_p45", p6:"q_p6", mid:"q_mid", back:"q_back" };
function otherOf(m,key,c){
  if(key==="took_lead"||key==="pass"||key==="l_pass") return c.clip?c.clip.d:null; if(key==="passed"||key==="l_lost") return c.clip?c.clip.a:null;
  if(key==="battle") return m.battle?m.battle.w:null; if(key==="l_held") return m.held?m.held.d:null; if(key==="l_out") return m.outBy; if(/^fall_contact$/.test(key)){ var f=null; m.falls.forEach(function(q){ if(q.o>=0&&!f) f=q; }); return f?f.o:null; } return null; }
/* what he is asked after what he has just said: the key of the answer just given -> the keys of facts that follow from it ("fall_*" = any key that starts so); the second question follows from the first answer (N5) */
var AFTER={ win_close:["l_held","l_pass","battle","l_push","x_fast"], win_wire:["s_hole","x_fast","alone","s_top3","l_push"], win_back:["s_bad","climb","took_lead","s_mid","battle"], win:["took_lead","pass","s_hole","s_top3","x_fast","l_pass","l_held"], p2:["l_lost","l_out","battle","passed","l_push"], p3:["battle","passed","climb","l_pass","l_held"], p45:["passed","l_lost","s_bad","l_out","battle"], p6:["passed","battle","l_lost","l_out","pass"], mid:["s_bad","passed","fall_*","battle"], back:["s_bad","fall_*","passed"], dnf:["fall_*","s_bad"],
  s_hole:["took_lead","alone","l_held","x_fast"], s_top3:["took_lead","pass","battle","l_pass"], s_mid:["climb","pass","battle","took_lead"], s_bad:["climb","took_lead","pass","fall_*","l_push"], took_lead:["l_held","x_fast","battle","alone","l_push"], pass:["l_pass","l_held","battle","x_fast"], climb:["took_lead","l_pass","pass","l_push"], passed:["l_lost","battle","l_pass"], battle:["l_pass","l_held","l_lost","l_out"], alone:["x_fast","l_push"],
  "fall_*":["s_bad","passed","l_lost","climb","l_push"], l_pass:["s_bad","s_mid","s_top3","x_fast","battle"], l_held:["s_hole","s_top3","s_bad","x_fast"], l_lost:["s_bad","s_mid","passed"], l_push:["s_bad","s_mid","s_top3","climb"], l_out:["s_bad","s_mid","passed"], x_fast:["s_hole","s_top3","l_push","alone"], x_points:["x_fast","l_push"] };
function afterRank(prev,key){ var L=AFTER[prev]||AFTER[String(prev).replace(/^(fall)_.*$/,"$1_*")]||[], i; for(i=0;i<L.length;i++){ var x=L[i]; if(x===key||(/\*$/.test(x)&&key.indexOf(x.slice(0,-1))===0)) return i; } return 99; }
function talk(G,m,voice,o,ctx){
  var RG=typeof voice==="string"; ctx=ctx||newCtx(o); ctx.hurt=hurtOf(m); ctx.open=true; ctx.m=m; var seed=(KEPT?KEPT.key:"")+"|"+m.id+"|"+(store().n|0), head=headline(m), Cs=candidates(m), tries=m.tries, win=!m.dnf&&m.place===1;
  if(m.red&&!m.dnf) Cs.push({key:"x_points",t:m.tEnd,score:32,clip:null,grp:"pts"});
  /* the facts of his race that his voice can answer (a long recorded answer, or whole sentences not heard lately) */
  var facts=[]; Cs.forEach(function(c){ var cl=c.clip; if(cl&&MX.Show&&MX.Show.wasShown&&MX.Show.wasShown(cl)){ if(cl.gen||PART) cl=null; else return; }   /* (the post-race show has played this moment: not told twice; a footage-only clip just goes)  (2026-12-28: in the long post-game, PART, he still tells it in his own words, without the clip again: the highlights showed most of a winner's race)*/ var op=RG?optR(ctx,voice,m,c,c.key):null; if(RG?op:canAnswer(ctx,voice,c.key)) facts.push({key:c.key,t:c.t,score:c.score,clip:cl,grp:c.grp,c:c,qk:FOLLOW[c.key]||(c.key==="x_points"?"f_points":"f_more"),other:otherOf(m,c.key,c),opt:op}); });
  var hf=null, hop=RG?optR(ctx,voice,m,{},head):null; if(RG?hop:canAnswer(ctx,voice,head)) hf={key:head,t:0.5,score:SCORE[head]||20,clip:Cs.fin||null,grp:"res",c:{},qk:null,other:null,res:true,opt:hop};
  facts.sort(function(a,b){ return b.score-a.score; });
  var steps=[], ms=0, prevQ=ctx.qlast, kept=[], used={}, LIM=o&&o.limit||K.limit, want=K.want, fillTo=K.fillTo, prevKey=null, tries2=0, dbg={ voice:voice, facts:facts.map(function(f){ return f.key; }), head:head, hf:!!hf, why:[] }; if(KEPT) KEPT.dbg=dbg;
  if(LIM>K.limit) LIM=K.limit;
  var RES=0, gb=null; if(RG){ want=2; fillTo=K.fillToR; if(LIM>K.limitR) LIM=K.limitR; gb=goodbyeR(ctx,voice,m,seed); RES=gb?gb.ms:0; }   /* (a regional voice: two stories, a third only under 30 s, and his goodbye last: 30 to 60 s with the questions) */
  function exchange(f){
    var qk=f.opt?f.opt.qk:f.res?(QWIN[head]||"q_win"):f.qk; if(!f.opt&&f.key==="climb") qk="q_climb"; if(qk===prevQ){ dbg.why.push('sameQ:'+qk); return false; }   /* (N5: after the question about the close finish, the last lap is not asked again in other words) */ if(qk==='f_last'&&prevQ==='q_win_close'){ dbg.why.push('nearQ:'+qk); return false; }   /* the same kind of question twice in a row: not told */
    var wr=((hashS(seed+"|who"+kept.length)&3)===0)?"A":"C", q=question(G,qk,m,o,seed+"|q"+kept.length,wr,f.other,ctx)||(wr==="A"?question(G,qk,m,o,seed+"|q"+kept.length,"C",f.other,ctx):null)||(f.other!=null?question(G,qk,m,o,seed+"|q"+kept.length+"x","C",null,ctx):null);
    if(!q){ dbg.why.push('noQ:'+qk); return false; }   /* no open question for this fact: it is not asked (an answer that does not answer is worse than none) */
    var ans=f.opt?stepR(ctx,voice,f,m,seed+"|a"+f.key):longAnswer(G,f.key,voice,o,seed+"|a"+f.key,ctx);
    if(!ans&&!f.opt&&!hasLongRec(ctx,voice,f.key)){ ans=answer(G,f.key,voice,o,seed+"|a"+f.key,ctx,{two:true,add:addOns(m,f.key,tries)}); if(ans&&ans.ms<K.minAns&&ans.units.length<2) ans=null; }
    if(!ans){ dbg.why.push('noAns:'+f.key); if(KEPT&&KEPT.asked) delete KEPT.asked[q.text]; return false; }
    if(ms+ans.ms+q.ms+RES>LIM&&kept.length){ if(RG&&KEPT&&KEPT.asked) delete KEPT.asked[q.text]; return false; }
    if(f.opt) ctx.used[ans.text]=1;
    steps.push(q); ms+=q.ms; prevQ=qk; if(f.clip){ ans.ev=f.clip; ans.cap=captionOf(G,m,f.c); } ans.beat=f.key; steps.push(ans); ms+=ans.ms; kept.push(f); used[f.grp]=1; prevKey=f.key; return true; }
  /* the first question is about the result; the next ones follow from what he has just said */
  if(hf) exchange(hf);
  while((kept.length<want||ms+RES<fillTo)&&kept.length<4&&tries2++<12){   /* (N5: under 30 s a third or fourth question is asked) */
    var cand=facts.filter(function(f){ return !used[f.grp]&&kept.indexOf(f)<0&&!f.tried; }); if(!cand.length) break;
    cand.sort(function(a,b){ var ra=afterRank(prevKey||head,a.key), rb=afterRank(prevKey||head,b.key); return (ra!==rb)?ra-rb:(b.score-a.score); });
    var f2=cand[0]; f2.tried=true; exchange(f2); }
  if(!steps.length) return { steps:[], head:head, beats:[], ms:0, empty:true, res:false };
  /* she listens too: once in a talk, before her next question, a word or two that fits what he just said (only words that are recorded; a sad story never gets a glad one) */
  if(ctx.lady){ for(var ri=1;ri<steps.length;ri++){ var sa=steps[ri-1], sq=steps[ri]; if(!isRider(sa.who)||isRider(sq.who)||sa.ms<4500||(hashS(seed+"|rx"+ri)&1)) continue;
    var k0=String((sa.ks&&sa.ks[0])||sa.beat||""), md=/^(fall|dnf|s_bad|back|passed|l_lost|l_held)/.test(k0)?2:/^(win|took_lead|c_win|p2|pass$|l_pass|climb|s_hole)/.test(k0)?1:0;
    var set=LADYR.filter(function(t){ var sad=/tough|sorry|blame/i.test(t), glad=/great|earned|incredible|Wow/i.test(t); return md===2?!glad:md===1?!sad:!sad&&!glad; });
    var rb=null; set.forEach(function(t){ if(!okHas(o&&o.has,"L",t)) return; var h=hashS(seed+"|"+t), age=ageQ(t); if(!rb||age>rb.age||(age===rb.age&&h<rb.h)) rb={t:t,h:h,age:age}; });
    if(rb){ var rs={ who:"L", text:rb.t, units:[rb.t], key:"react", ev:null, ms:estMs("L",rb.t) }; if(KEPT){ (KEPT.asked||(KEPT.asked={}))[rb.t]=1; } steps.splice(ri,0,rs); ms+=rs.ms; } break; } }
  var cl=question(G,"close",m,o,seed+"|close","C",null,ctx); if(cl&&ms+cl.ms<=LIM+3500){ steps.push(cl); prevQ="close"; ms+=cl.ms; }
  if(gb&&ms+gb.ms<=LIM+6000){ steps.push(gb); ms+=gb.ms; ctx.used[gb.text]=1; kept.bye=gb.key; }   /* (his own goodbye, last: the thanks of the reporter come before it) */
  ctx.qlast=prevQ;
  var op=question(G,"open",m,o,seed+"|open","C",null,ctx); if(op&&ms+op.ms<=LIM+(RG?8000:5000)){ steps.unshift(op); ms+=op.ms; }   /* (E3: a real show opens with the reporter: "the winner is with us, ...") */
  /* an opening that asks him something ("How are you feeling?") is his first question: the answer about his result follows it, the question about his result is not put on top of it */
  if(op&&steps[0]===op&&/\?\s*$/.test(op.text||"")&&!/\bCan we\b/i.test(op.text)&&hf&&kept[0]===hf&&steps.length>3&&!isRider(steps[1].who)&&isRider(steps[2].who)){ if(KEPT&&KEPT.asked) delete KEPT.asked[steps[1].text]; ms-=steps[1].ms; steps.splice(1,1); }
  return { steps:steps, head:head, beats:kept.map(function(f){ return f.key; }), ms:ms, res:!!(hf&&kept[0]===hf), rg:RG, bye:gb&&kept.bye?kept.bye:null };
}
function captionOf(G,m,c){
  var cl=c.clip; if(!cl) return ""; var o=cl.d>=0&&KEPT&&KEPT.R.r[cl.d]?nm(G,KEPT.R.r[cl.d].id):"", lap=KEPT?Math.floor(TM().progressAt(KEPT.R,m.s,cl.tm))+1:0;
  switch(c.key){ case "s_hole": return "The holeshot"; case "took_lead": return "Lap "+lap+": takes the lead"+(o?" from "+o:""); case "pass": return "Lap "+lap+": passes "+(o||"for "+ord(c.clip.place)); case "passed": return "Lap "+lap+": passed"+(o?" by "+nm(G,KEPT.R.r[cl.a].id):"");
    case "l_pass": return "The last lap: the pass"+(o?" on "+o:""); case "l_lost": return "The last lap: passed"+(o?" by "+nm(G,KEPT.R.r[cl.a].id):""); case "l_held": return "To the line"; default: return /^fall_/.test(c.key)?"Lap "+lap+": goes down":"Lap "+lap; }
}

/* ---------------- who is interviewed ---------------- */
function teamOf(G,id){ var R=G.riders&&G.riders[id]; return R?(R.bike||R.team||""):""; }
/* N5: the person at home takes, from the American voices, the one that has the most unheard answers for what happened to him (one man is in every race: a single voice would run dry in ten races) */
function freshVoice(m,VL,v0,ctx){
  var best=v0, bs=-1, head=headline(m), Cs=candidates(m); ctx.hurt=hurtOf(m); ctx.m=m;
  VL.forEach(function(v){ var n=0; Cs.forEach(function(c){ if(canAnswer(ctx,v,c.key)) n+=longList(ctx,v,c.key).length?3:1; }); if(canAnswer(ctx,v,head)) n+=longList(ctx,v,head).length?4:1; if(n>bs||(n===bs&&v===v0)){ bs=n; best=v; } });
  return best; }
function plan(G,o){
  o=o||{}; var Kp=KEPT; if(!Kp) return []; if(Kp.plans&&!o.fresh) return cut(Kp.plans); Kp.asked={}; if(Kp.G&&G&&Kp.G.sid!==G.sid) G=Kp.G;   /* (the race's own season: the other class of a two-class day has other men under the same ids) */
  var R=Kp.R, out=[], S=store(), ctx=newCtx(o);
  try{
    var T=TM(), rows=T.standings(R), winner=rows[0].s;
    var seats=[winner], pickScore=[];
    /* a rider with a story of THIS race: a person at home first of all, then the fall that was got up from, the great climb, the pass in the last lap, the close fight at the front; never the same second man two races in a row (but the person at home) */
    for(var i=0;i<rows.length&&i<R.n;i++){ var s=rows[i].s; if(s===winner) continue; var m=memory(G,s); if(!m) continue;
      var sc=0; if(m.human) sc+=100; if(m.falls.length&&!m.falls.every(function(f){ return f.out; })&&m.place<=12) sc+=40+(13-m.place); if(m.net>=7) sc+=45+m.net; if(m.place<=3) sc+=20; if(m.held&&m.place<=5) sc+=25; if(m.lp) sc+=30; if(m.outBy!=null) sc+=18; if(m.red) sc+=15; if(m.tries&&m.place<=8&&(Object.keys(m.tries.inside).length||Object.keys(m.tries.wide).length)) sc+=8;
      if(!m.human&&S.sec&&S.sec===m.id) sc-=500;
      pickScore.push({s:s,sc:sc}); }
    pickScore.sort(function(a,b){ return b.sc-a.sc; });
    var LG=!!PART&&isBig();   /* (2026-12-28: the long post-game, race-show.js, has room for three men: the second always, the third from the podium) */
    if(pickScore.length&&pickScore[0].sc>=(LG?20:50)) seats.push(pickScore[0].s);
    var third=pickScore.length>1&&pickScore[1].sc>=(LG?20:40)&&isBig()?pickScore[1].s:-1;   /* (N5: the third voice of a big night: the man who fell and got up, the man who lost it, the one who climbed; the person at home is always the first of them) */
    if(o.brief&&seats.length>1) seats.length=1;   /* (the small class's short show: the winner only) */
    if(!o.two&&!LG&&seats.length>1&&!(G.humans||[]).length&&(hashS((Kp.key||"")+"|two"+(S.n|0))&3)!==0) seats.pop();   /* the second interview is not every time: three races in four */
    if(third>=0&&seats.length>1&&seats.indexOf(third)<0) seats.push(third);
    if(!isBig()){ var hs=humanSeat(G); seats=[hs>=0?hs:winner]; }   /* a heat or an early moto: only the person at home is asked (N5: the pools of words last a season only so) */
    var usedV={}, resv={};   /* (the regional voices that belong to stars of this show) */
    try{ var RVp=RVm(); if(typeof o.has==="function"&&RVp&&RVp.loaded()) seats.forEach(function(s){ var mp=memory(G,s), Pp=mp&&G.riders[mp.id]; if(Pp&&Pp.kind==="pro"){ var sv=RVp.star(Pp.name); if(sv&&RVp.ready(sv,o.has)) resv[sv]=s; } }); }catch(e){}
    seats.forEach(function(s,si){
      var m=memory(G,s); if(!m) return; var W=WD(), rg=typeof o.has==="function"?regionalTalk(G,m,usedV,o,ctx,resv):null, v, t;   /* (voices28: with a recorded booth a man whose region's voice is recorded speaks in it; else the old twelve voices, exactly as before) */
      if(rg){ v=rg.v; t=rg.t; usedV[v]=1; } else { var VL=voicesFor(m.id,G), vq=0; v=voiceOf(m.id,G); if(m.human) v=freshVoice(m,VL,v,ctx);   /* (the person at home: the American voice with the most unheard words for his race) */ while(usedV[v]&&++vq<VL.length) v=VL[(VL.indexOf(v)+1)%VL.length]; usedV[v]=1;   /* (two men in one show: two voices, each inside his own accent) */
        t=talk(G,m,v,o,ctx); }
      if(!t.steps.length) return; if(!rg&&!m.human&&t.ms<K.minTalk&&anyLongRec(ctx,v)) return;   /* (N5: a talk that cannot reach 25 s is not held once long recorded answers exist for his voice; the person at home always gets his) */
      var tag=m.dnf?"Out of the race":m.place===1?(Kp.kind==="main"||Kp.fin?"Race winner":"Winner"):ord(m.place)+" place";
      if(m.falls.length&&!m.dnf&&m.place!==1) tag+=", fell and got back up";
      var rr=R.r[s], P=G.riders[rr.id];
      out.push({ seat:s, id:rr.id, name:P?P.name:rr.name, num:P&&P.plate!=null?P.plate:"", team:teamOf(G,rr.id), voice:v, rate:rateOf(m.id), voiceName:rg?RVm().name(v):(W&&W.voices?W.voices[v].n:""), pin:rg?rg.pin:null, why:t.head, beats:t.beats, tag:tag, human:!!m.human,
        lt:{ name:P?P.name:rr.name, num:P&&P.plate!=null?P.plate:"", team:teamOf(G,rr.id), tag:tag }, steps:t.steps, ms:t.ms, second:si>0, repeats:0 }); });
    var lp=out[out.length-1]; if(lp){ var lm=memory(G,lp.seat), so=lm?question(G,"out",lm,o,(Kp.key||"")+"|out",null,null,ctx):null; if(so){ lp.steps.push(so); lp.ms+=so.ms; } }
    if(ctx.lady&&out.length){ var hv=ladyHand("handover",o,(Kp.key||"")+"|hv"), tb=ladyHand("takeback",o,(Kp.key||"")+"|tb"); if(hv){ out[0].steps.unshift(hv); out[0].ms+=hv.ms; } if(tb){ lp.steps.push(tb); lp.ms+=tb.ms; } out.forEach(function(p){ p.lady=true; });   /* (E3: and signs off to the booth) */
      if(PART&&out.length>1){ var tb0=ladyHand("takeback",o,(Kp.key||"")+"|tb0",function(x){ return !!(tb&&x===tb.text); }), hv1=ladyHand("handover",o,(Kp.key||"")+"|hv1",function(x){ return /winner/i.test(x)||!!(hv&&x===hv.text); });   /* (2026-12-28: the long post-game asks in two parts, race-show.js: the winner's part ends with its own take-back, the other men's starts with its own hand-over) */
        if(tb0){ out[0].steps.push(tb0); out[0].ms+=tb0.ms; } if(hv1){ out[1].steps.unshift(hv1); out[1].ms+=hv1.ms; } } }
    out.repeats=ctx.repeats;
  }catch(e){ Kp.err=String(e&&e.message||e); out=[]; }
  Kp.plans=out; return cut(out);
}
function cut(out){ if(!PART||!out||!out.length) return out; var o=PART.i===0?out.slice(0,1):out.slice(1); o.repeats=out.repeats; o.part=PART.i; return o; }
/* the interviews were SHOWN (or begun): the sentences and questions are marked heard, once. The UI calls it when a plan starts; the next plan then avoids them (BRIEF-15B 4). */
function heard(plans){
  if(!plans||plans.heard) return; plans.heard=true; var S=store();
  plans.forEach(function(p){ var v=p.voice; S.vn[v]=(S.vn[v]|0)+1; var a=S.s[v]||(S.s[v]={}); S.n++;
    p.steps.forEach(function(st){ if(isRider(st.who)) st.units.forEach(function(u){ a[sid(u)]=S.vn[v]; }); else S.q[sid(st.text)]=S.n; });
    if(p.second) S.sec=p.id;
    if(p.pin){ var pn=S.pin||(S.pin={}); (pn[p.pin.sid]||(pn[p.pin.sid]={}))[p.pin.name]=p.pin.vid; var pk=Object.keys(pn); while(pk.length>3) delete pn[pk.shift()]; } });   /* (his regional voice of this season stays his) */
  var last=plans.length&&plans[plans.length-1].steps; if(last){ for(var i=last.length-1;i>=0;i--) if(last[i].key){ S.lq=last[i].key; break; } }
  /* the store stays small: the sentences and questions older than 400 interviews are forgotten */
  Object.keys(S.s).forEach(function(v){ var a=S.s[v], lim=(S.vn[v]|0)-400; Object.keys(a).forEach(function(k){ if(a[k]<lim) delete a[k]; }); }); Object.keys(S.q).forEach(function(k){ if(S.q[k]<S.n-100000) delete S.q[k]; });
  persist(); }

MX.Interviews={ isRider:isRider, voicesFor:voicesFor, ladyName:function(){ return LADY_NAME; }, rateOf:rateOf, ladyOn:ladyOn, ladyReact:function(o,seed){ var A=LADYR, b=null; A.forEach(function(t){ if(!okHas(o&&o.has,"L",t)) return; var h=hashS(seed+"|"+t); if(!b||h<b.h) b={t:t,h:h}; }); return b?b.t:null; }, heard:heard, part:part, resetStore:resetStore, store:store, prepare:prepare, keep:keep, last:last, forget:forget, wanted:wanted, plan:plan, memory:memory, talk:talk, voiceOf:voiceOf, headline:headline, candidates:candidates, question:question, answer:answer, K:K, hashS:hashS };
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Interviews;
})(typeof window!=="undefined"?window:globalThis);
