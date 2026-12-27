/* MOTOCROSS WAR - THE CLOCK OF MEN WHO ARE NOT RACING (N4, 2026-12-27; the CEO: "when two people fight, if they're not racing, it should say that their time shouldn't be going").
   VIEW ONLY. Which seats are fighting right now is told by the 3D view (race3d.js V.fightFx -> FightClock.set([seatA, seatB]) and [] when the fight is over). Everything that prints a time or a gap for a
   rider (the timing tower of the solo page, the Party TV's tower, the phones' boards, the YOU box) goes through MXWar.Time.towerCells(row); this file wraps that one function:
     a man who is fighting has no running time: his gap reads "FIGHT" (tag "fight") for as long as the fight lasts; then the model's own word comes back ("DOWN", "DNF", "OUT", or his final gap).
     a man who has taken the flag keeps his FINAL gap (the classification's, line to line, which the model froze): it is marked c.fin = 1 so the boxes can say "finished", never a clock that still runs.
   The race, its places, its times and its results are the MODEL's and are never read for writing or changed here: this only changes which words are printed while a fight is on.
   Party Mode: when the phone draws the picture, the phone's view cannot call this on the TV, so it sends the two seats as one number in the engine state (code(): (seatA+1)*256+(seatB+1), 0 = none) and the TV calls setCode().
   API: set(list) setCode(n) code() has(seat) list() words(cells) wrap() on(fn). ES5, no DOM, no Math.random. Node: module.exports = MXWar.FightClock; browser: window.MXWar.FightClock (load after time.js). */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.FightClock) return;
var seats=[], hooks=[];
function same(a,b){ if(a.length!==b.length) return false; for(var i=0;i<a.length;i++) if(a[i]!==b[i]) return false; return true; }
/* the seats that fight now: [] or null = none */
function set(list){
  var l=[]; if(list) for(var i=0;i<list.length;i++){ var s=list[i]|0; if(list[i]!=null&&s>=0&&l.indexOf(s)<0) l.push(s); }
  if(same(l,seats)) return seats.length>0;
  seats=l; for(var k=0;k<hooks.length;k++){ try{ hooks[k](seats.slice()); }catch(e){} }
  return seats.length>0; }
/* the two seats as one number for the Party link (a seat is 0..63 here) */
function code(){ return seats.length>=2?(seats[0]+1)*256+(seats[1]+1):seats.length===1?(seats[0]+1)*256:0; }
function setCode(n){ n=n|0; if(n<=0) return set([]); var a=(n>>8)-1, b=(n&255)-1, l=[]; if(a>=0) l.push(a); if(b>=0) l.push(b); return set(l); }
function has(s){ return seats.length>0&&seats.indexOf(s|0)>=0; }
function list(){ return seats.slice(); }
function on(fn){ if(typeof fn==="function") hooks.push(fn); }
/* the words for a boxed readout (the YOU box and the phones' box): what a stopped clock says in place of "+3.412 to the leader" */
function words(c){
  if(!c) return "";
  if(c.tag==="fight") return "fighting: his clock is stopped";
  return ""; }
/* MXWar.Time.towerCells wrapped once: a fighting seat prints FIGHT and no clock; a finished man is marked */
function wrap(){
  var T=MX.Time; if(!T||T.__fightclock||typeof T.towerCells!=="function") return false;
  var orig=T.towerCells;
  T.towerCells=function(r){
    var c=orig(r); if(!c||!r) return c;
    if(seats.length&&seats.indexOf(r.s)>=0){ c.gap="FIGHT"; c.short="FIGHT"; c.last=""; c.was=c.tag; c.tag="fight"; }
    else if(c.tag==="fin") c.fin=1;
    return c; };
  T.__fightclock=1; return true; }
MX.FightClock={set:set,setCode:setCode,code:code,has:has,list:list,words:words,wrap:wrap,on:on};
wrap();
if(typeof module!=="undefined"&&module.exports) module.exports=MX.FightClock;
})(typeof window!=="undefined"?window:globalThis);
