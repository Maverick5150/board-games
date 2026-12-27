/* MOTOCROSS WAR - words-10.js: what Adam ("C", shouted) and Eric ("A", level) say about rough riding, the gestures and the officials' rulings (number 10, rough.js).
   Every unit is a whole phrase; a rider's name stands alone ("{last},") and a line is all shouted or all level (announce-rec.js RULES OF A UNIT). The events are hooked in announce.js in one marked block (rough10);
   until the lead has recorded these units, recHas keeps a line out that has a missing unit. Truth only: what the model did (rough.js tm.ro: incidents, gestures, rulings). The officials' word is the only word that calls a take-out deliberate. Clean words: no swearing.
   The line format is the booth's: "ROLE|tags|text". tags: sec5 sec10 pl3 s1 s2 (the ruling's size), fing (the middle finger), arm fist helm head pnt (the other gestures). */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
var E={
  rough_mild:[
    "C||Door shut right there!",
    "C||Elbows out!",
    "C||That is hard racing!",
    "C||Right across his front wheel!",
    "C||He just leaned on him!",
    "A||That's a hard block. Legal, but only just.",
    "A||They've got history, and you can see it.",
    "A||He took his line away, and he meant to.",
    "A||Nothing dirty in that, but he is leaning on him.",
    "A||Bad blood between those two. Every inch counts."
  ],
  rough_review:[
    "C||The officials are looking at that!",
    "C||That one is going to be reviewed!",
    "A||They will want to see that again.",
    "A||Somebody has some explaining to do."
  ],
  rule_warn:[
    "C||A warning from the officials!",
    "A||{last}, ~gets a warning for that. ~He is on notice."
  ],
  rule_time:[
    "C|sec5|Five seconds added for that!",
    "A|sec5|Five seconds. That could cost him a place.",
    "C|sec10|Ten seconds added for that!",
    "A|sec10|Ten seconds is a lot of time. He knew what he was doing."
  ],
  rule_places:[
    "C||Three places lost for that!",
    "A||Dropped three places. The officials do not like it."
  ],
  rule_dsq:[
    "C||He is thrown out of the race!",
    "A||Thrown out. That is as serious as it gets in a race."
  ],
  rule_eject:[
    "C||Thrown out for the night!",
    "A||No more racing for him tonight."
  ],
  rule_susp:[
    "C||A suspension!",
    "A|s1|He will miss the next round. That will hurt.",
    "A|s2|He will miss the next two rounds. That will really hurt."
  ],
  gesture:[
    "C|arm helm head|He's let him know how he feels about that!",
    "C|arm fist|Hands up. What was that?",
    "C|fist pnt|He is not happy, and he is showing it!",
    "A|arm head|Can't blame him for that.",
    "A|fist pnt|He wanted everybody to see that.",
    "A|head helm|Shaking his head. He thinks it was on purpose."
  ],
  gesture_fing:[
    "C|fing|That is the one-finger salute, folks!",
    "C|fing|He sends a message back there!",
    "A|fing|Not the way to win a friend, but you can see why.",
    "A|fing|That is what he thinks of that."
  ]
};
MX.Words10=E;
if(MX.Words){ var E2={}; Object.keys(E).forEach(function(k){ E2["rough10_"+k]=E[k]; }); MX.Words.add(E2,{p:"I",t:"T3",rank:6,w:[1,0],ttl:7,story:"rough"}); }   /* the one door (words.js): the lines go into the live and the recorded bank */
if(typeof module!=="undefined"&&module.exports) module.exports=E;
})(typeof window!=="undefined"?window:globalThis);
