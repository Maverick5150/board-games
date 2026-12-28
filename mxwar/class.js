/* Motocross War: THE CLASSES (the CEO, 2026-12-27: "add the 250 class for every year ... the 125 stopped ... make everything accurate").
   One place that knows which classes a year has, in which order they are offered, which season follows which, and where a smaller-class round gets its track from.
   Shared by the solo page (game.js), the Party TV (firestick/games/mxwar.js), season.js (the next season) and the track code (layouts.js, trackpick.js). Plain script (ES5), no DOM.
   A season entry of the index: the premier class has no `tier`; a smaller class has tier 2, k = "s" (the small class: 125 / Lites / 250, outdoors and SMX), "e" / "w" (supercross East / West),
   "m" (250 outdoors beside the 500, 1972-1993), region "E" | "W" | null, cc, base = the premier season of the same series and year. A round carries bn = the premier round of the same event (or null),
   tv = "year:round" of the same venue's round in the nearest year (outdoors, when there is no twin).
     Class.key(entry) -> "p" | "s" | "e" | "w" | "m"          Class.options(IDX, series, year) -> [{k, id, cls}] biggest first
     Class.pick(IDX, series, year, k) -> the entry of that year's class k, else the nearest class   Class.years(IDX, series, k) -> entries of that class, newest first
     Class.next(IDX, entry) -> {next, last}: the same class of the next year that has data (West stays West, 125cc 2005 -> Lites 2006, 250cc outdoors 1993 -> the premier 1994)
     Class.baseId(sidOrEntry) -> the premier season id        Class.trackRef(sid, i) -> {sid, i} the premier season and round index (0-based) whose track the round i rides, or null
     Class.cal(cal) -> {round, year} what the track code asks the researched layouts for (round 0 = no twin)  */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Class) return;
var ORDER=["p","m","s","w","e"];
var FB={p:["p"],m:["m","p","s","w","e"],s:["s","w","e","m","p"],w:["w","e","s","m","p"],e:["e","w","s","m","p"]};
function key(s){ return s&&s.tier?(s.k||"s"):"p"; }
function seasons(IDX){ return (IDX&&IDX.seasons)||[]; }
function find(IDX,id){ var L=seasons(IDX), i; for(i=0;i<L.length;i++) if(L[i].id===id) return L[i]; return null; }
function ofYear(IDX,series,year){ return seasons(IDX).filter(function(s){ return s.series===series&&s.year===year; }); }
function options(IDX,series,year){
  return ofYear(IDX,series,year).sort(function(a,b){ return ORDER.indexOf(key(a))-ORDER.indexOf(key(b)); }).map(function(s){ return {k:key(s),id:s.id,cls:s.cls}; });
}
function pick(IDX,series,year,k){
  var L=ofYear(IDX,series,year), fb=FB[k]||FB.p, i, j;
  for(i=0;i<fb.length;i++) for(j=0;j<L.length;j++) if(key(L[j])===fb[i]) return L[j];
  return L[0]||null;
}
function years(IDX,series,k){ return seasons(IDX).filter(function(s){ return s.series===series&&key(s)===k; }).sort(function(a,b){ return b.year-a.year; }); }
function next(IDX,e){
  if(!e) return {next:null,last:false};
  var k=key(e), ys={}, list=[], i;
  seasons(IDX).forEach(function(s){ if(s.series===e.series&&!ys[s.year]){ ys[s.year]=1; list.push(s.year); } });
  list.sort(function(a,b){ return a-b; });
  for(i=0;i<list.length;i++) if(list[i]>e.year){ var n=pick(IDX,e.series,list[i],k); if(n) return {next:n,last:false}; }
  var f=pick(IDX,e.series,list[0],k);
  return {next:f,last:!!f};
}
function baseId(x){ if(!x) return null; if(typeof x==="string"){ var e=find(g.MXWarIndex,x); return e&&e.base?e.base:x; } return x.base||x.id; }
/* the round i (0-based) of a season: the premier round of the same event, from the season's data when it is loaded, else from the small map (data/bnmap.js) */
function bnOf(sid,i){
  var D=g.MXWarData&&g.MXWarData[sid], r=D&&D.rounds&&D.rounds[i];
  if(r) return {bn:r.bn!=null?r.bn:null,tv:r.tv||null};
  var m=g.MXWarBn&&g.MXWarBn[sid]; if(m==null) return null;
  var t=String(m&&m.b!=null?m.b:m).split(",")[i]; if(t==null||t==="") return {bn:null,tv:null};
  return t.indexOf(":")>0?{bn:null,tv:t}:{bn:+t,tv:null};
}
function trackRef(sid,i){
  var e=find(g.MXWarIndex,sid); if(!e||!e.tier) return {sid:sid,i:i};
  var b=bnOf(sid,i); if(!b) return null;
  if(b.bn>0) return {sid:e.base,i:b.bn-1};
  if(b.tv){ var p=b.tv.split(":"); return {sid:e.series+"-"+p[0],i:(+p[1])-1,venue:1}; }
  return null;
}
/* what the track code asks the researched layouts for: a premier round has its own number; a smaller-class round uses its twin's number (or the same venue's, outdoors); 0 = no twin */
function cal(c,roundN,year){
  if(!c||c.bn===undefined) return {round:roundN,year:year};
  if(c.bn>0) return {round:c.bn,year:year};
  if(c.tv){ var p=String(c.tv).split(":"); return {round:+p[1]||0,year:+p[0]||year}; }
  return {round:0,year:year};
}
/* the small map of a smaller-class season: where it opens, its best five (name, number, make): for the year chooser before the season file is loaded */
function meta(sid){ var m=g.MXWarBn&&g.MXWarBn[sid]; return m?{o:m.o||"",t:m.t||[]}:null; }
MX.Class={meta:meta,key:key,options:options,pick:pick,years:years,next:next,baseId:baseId,trackRef:trackRef,cal:cal,find:find,ORDER:ORDER};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Class;
})(typeof window!=="undefined"?window:globalThis);
