/* MOTOCROSS WAR — WORDS OF NUMBER 9: INJURIES (the CEO, 2026-12-23: "Super rare occasions there could be a career ending injury or even death. Would have to be really bad."). Adam is "C", Eric is "A"; "~" cuts a line into units
   (announce-rec.js has the rules). EVERY line here is level and short: no shout, no joke, no rivalry, no guess, no detail, never a word about how it looked. What is said is only what the model says (injury.js: who is hurt, who misses the
   next round, who is back, who will not race again). A rider's name is a slot that stands alone. The people are made up by the game out of the race: nothing here claims that anything happened to a real man.
   Events: inj_after (just after the race: hurt in a fall), inj_miss (opening of a round he misses), inj_back (his first round back), inj_end (opening of the round after: he will not race again),
   inj_gone (the same, a made-up rider only), inj_stop (the very worst, in the race: it is stopped), inj_hosp (the very worst, the round after). Tags: "you" = a person's own rider ({you}). Lines the booth has not recorded are simply
   not chosen (announce.js recHas). */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
var E={
inj_after:[
  "C||{last}, ~was hurt in that fall. ~We'll hear more later.",
  "C||{last}, ~went down hard. ~The medical team has him.",
  "C|you|{you}, ~took a hard fall. ~Let's hope you're all right.",
  "A||Nobody wants to see a rider hurt. Let's hope it's not too bad.",
  "A||That one looked like it hurt. We wish him well.",
  "A|you|That was a hard one. Take care of yourself."],
inj_miss:[
  "C||{last}, ~is not here tonight. ~He's still recovering.",
  "C||{last}, ~is out for this round. ~He's still on the mend.",
  "C|you|{you}, ~is still getting over that fall. ~Take it easy.",
  "A||That's the part of racing nobody likes. We wish him a quick recovery.",
  "A||He'll be missed on this gate tonight.",
  "A||His spot is open tonight. We hope to see him soon."],
inj_back:[
  "C||{last}, ~is back after time away. ~Good to see him.",
  "C||{last}, ~returns tonight. ~Welcome back.",
  "C|you|{you}, ~is back on the gate. ~Welcome back.",
  "A||It takes a while to find the rhythm again. Give him a few rounds.",
  "A||He's not all the way back yet. That comes with time.",
  "A|you|Take your time. The rhythm comes back."],
inj_end:[
  "C||We have sad news. ~{last}, ~will not race again.",
  "C||{last}, ~will not race again. ~That's hard to say.",
  "A||He gave this sport everything. We wish him the very best.",
  "A||Every rider out here knows the risk. That doesn't make it easier.",
  "C||The riders will line up in silence for a moment."],
inj_gone:[
  "C||We have very sad news. ~{last}, ~has died after the crash at the last round.",
  "A||There are no words for a day like this. Our thoughts are with his family and friends.",
  "A||This is the hardest part of racing. We will remember him.",
  "C||Let us take a moment of silence."],
inj_stop:[
  "C||The race has been stopped.",
  "C||Red flags. ~The race is stopped. ~The medical team is on the way.",
  "C||{last}, ~is down. ~The medical team is with him.",
  "C||Please give them room to work.",
  "A||Everybody has stopped. That tells you how serious it is.",
  "A||Let's wait, and let the medical team do their job.",
  "A||Nothing else matters right now."],
inj_hosp:[
  "C||{last}, ~has been taken to the hospital. ~We'll bring you news when we have it.",
  "A||Our thoughts are with him tonight.",
  "A||We'll wait for word. That's all anyone can do."]
};
var META={p:"N",t:"T1",w:[1,1],ttl:60,story:"start"};
function strip(L){ return L.map(function(s){ return s.replace(/~/g,""); }); }
/* the lead's AnnounceRec.add when it exists; until then the events are put into the two banks here */
function add(){
  var R=MX.AnnounceRec, B=MX.AnnounceLines, k;
  if(R&&typeof R.add==="function"){ R.add(E,META); }
  else if(R&&R.events) for(k in E) if(!R.events[k]){ var e={L:E[k].slice()}, m; for(m in META) e[m]=META[m]; R.events[k]=e; }
  if(B&&B.events) for(k in E) if(!B.events[k]){ var b={L:strip(E[k])}, n; for(n in META) b[n]=META[n]; B.events[k]=b; }
}
add();
MX.Words9={events:E,meta:META,add:add};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Words9;
})(typeof window!=="undefined"?window:globalThis);
