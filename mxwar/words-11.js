/* number 11 (fights and security): the announcers' words for a fight after the flag. Clean words only; nobody is hurt, nothing is said that is not on the screen. Adam (C) calls it, Eric (A) puts it in words.
   Names: {aLast} the one who started it, {bLast} the other. fight_memory: only when the rivalry book says they had one before (the page passes {ev:"memory"}). The lead's MXWar.AnnounceRec.add(events, meta) takes them in; until it exists this file does nothing.
   Events: fight_start (the walk up, 1 line), fight_swing (during the swings, at most 2), fight_security (security runs in), fight_apart (they are pulled apart), fight_after (they walk away; the officials look at it), fight_memory and fight_eric (the analyst, once, after). */
(function(root){ "use strict"; var MX=root.MXWar||(root.MXWar={}); var EVENTS={
 "fight_start": [
  "C|tag:blood|Hold on! ~{aLast}! ~{bLast}! ~They're going at it!",
  "C||Wait a minute! ~{aLast}! ~{bLast}! ~Something's happening!",
  "C||Look at this! ~{aLast}! ~{bLast}! ~Down there!",
  "C||Tempers are boiling over! ~{aLast}! ~{bLast}!"
 ],
 "fight_swing": [
  "C||Somebody get in there!",
  "C||Pushing and shoving!"
 ],
 "fight_security": [
  "C||Here comes security!",
  "C||Security is running in!",
  "C||Security is on the way!"
 ],
 "fight_apart": [
  "C||They're pulling them apart!",
  "C||Security has them!",
  "C||That's the end of it!"
 ],
 "fight_after": [
  "C||Both riders are walking away.",
  "C||That is over. ~The officials will look at it."
 ],
 "fight_memory": [
  "A||Don't forget, ~these two went at it after the last race.",
  "C||These two have a history. ~They had words after the last race.",
  "A||Security had to step in between these two last time."
 ],
 "fight_eric": [
  "A|blood|These two have not liked each other for a while.",
  "A||Nobody wins one of these. ~The officials will deal with it.",
  "A||Racers carry a lot of adrenaline. ~It spills over sometimes.",
  "A||Good work by security. ~That could have gone on.",
  "A||Tempers run hot after a race like that."
 ]
}, META={"fight_start": {"p": "N", "t": "T1", "ttl": 6, "story": "fight"}, "fight_swing": {"p": "N", "t": "T1", "ttl": 4, "story": "fight"}, "fight_security": {"p": "N", "t": "T1", "ttl": 5, "story": "fight"}, "fight_apart": {"p": "N", "t": "T1", "ttl": 6, "story": "fight"}, "fight_after": {"p": "N", "t": "T1", "ttl": 8, "story": "fight"}, "fight_memory": {"p": "N", "t": "T1", "ttl": 14, "story": "fight"}, "fight_eric": {"p": "N", "t": "T1", "ttl": 10, "story": "fight"}};
  MX.Words11={events:EVENTS,meta:META};
  if(MX.AnnounceRec&&typeof MX.AnnounceRec.add==="function") MX.AnnounceRec.add(EVENTS,META);
  else if(MX.Words&&typeof MX.Words.add==="function") MX.Words.add(EVENTS,META);
  else if(root.document&&root.document.readyState==="loading"&&root.document.addEventListener) root.document.addEventListener("DOMContentLoaded",function(){ if(MX.Words&&typeof MX.Words.add==="function") MX.Words.add(EVENTS,META); });   /* (this file loads before words.js on both pages: the lines go in once the page's scripts are all there) */
  else if(typeof module!=="undefined"&&module.exports){ try{ var R=require("./announce-rec.js"); if(R&&typeof R.add==="function") R.add(EVENTS,META); }catch(e){} }
  if(typeof module!=="undefined"&&module.exports) module.exports=MX.Words11;
})(typeof window!=="undefined"?window:globalThis);
