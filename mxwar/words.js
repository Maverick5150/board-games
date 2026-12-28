/* MOTOCROSS WAR - words.js: the one door for new announcer lines. A words file (words-9.js, words-10.js ...) hands in its events with MXWar.Words.add(events, meta), whenever it is loaded:
   they go into the live bank (announce-lines.js, without the "~") and into the recorded bank (announce-rec.js, which the page loads later: it calls flush() at its end).
   events = {event: ["ROLE|tags|text", ...]}; meta = the fields of a new event {p, t, w, ttl, story}, one object for all of them or one per event name. An event that exists already gets the lines it does not have yet.
   (2026-12-28) meta {recOnly:1}: lines that wait for their recording go into the recorded bank only, never to the computer voice. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.Words) return;
var Q=[], DEF={p:"N",t:"T2",w:[1,1],ttl:8};
function put(B,E,M,live){
  if(!B||!B.events) return;
  Object.keys(E).forEach(function(k){
    var L=E[k], e=B.events[k], have={}, m, f; if(!Array.isArray(L)) return;
    if(!e){ e=B.events[k]={L:[]}; m=M&&M[k]&&typeof M[k]==="object"?M[k]:(M&&M.p?M:DEF); for(f in DEF) e[f]=DEF[f]; for(f in m) e[f]=m[f]; }
    e.L.forEach(function(s){ have[s]=1; });
    L.forEach(function(s){ if(live) s=s.replace(/(\},\s*)~(Is|Has|In|Leads|Can't|Can|Needs|Knows|Isn't|Was|Wants|Holds|Won't|Wins|Takes|Rides|Keeps|Gets|Found|Crosses|Would|Must|Made|Got|Brings|Are|Across|Started|Smells|Sits|Set|Sets|Owns|Out|Makes|Just|Hangs|Had|Gives|Finds|Doesn't|Carries|Came|Won|Will|Wears|Topped|Sweeps|Still|Stays|Seems|Runs|Rode|Races|Put|Picked|Lost|Locked|Goes|Follows|Finally|Feels|Earned|Drops|Could|Comes|Chases|Hasn't|Should|On|At|That's|The|A|Your|What|Well|Those|Every|All|After|Close|Tight|Level|Same|Right|Left|One|Three|Fourth|Fifth|Somebody|Settling|Both|And)\b/g,function(m,a,w){ return a+"~"+w.charAt(0).toLowerCase()+w.slice(1); }).replace(/\s*~/g," ").replace(/ {2,}/g," "); if(!have[s]){ have[s]=1; e.L.push(s); } });
  });
}
function flush(){ Q.forEach(function(q){ if(!q.l&&MX.AnnounceLines){ q.l=1; if(!(q.M&&q.M.recOnly)) put(MX.AnnounceLines,q.E,q.M,true); } if(!q.r&&MX.AnnounceRec){ q.r=1; put(MX.AnnounceRec,q.E,q.M,false); } }); }
MX.Words={ add:function(E,M){ if(!E||Q.some(function(q){ return q.E===E; })) return; Q.push({E:E,M:M,l:0,r:0}); flush(); }, flush:flush, list:Q };
if(typeof module!=="undefined"&&module.exports) module.exports=MX.Words;
})(typeof window!=="undefined"?window:globalThis);
