/* Motocross War: THE BIG NAME BANK (number 40; the CEO, 2026-12-26: "I want to be able to have Adam and Eric pronounce the names. Forever."): about 25,000 last names and 650 first names, really recorded by Adam and Eric before their voices
   were switched off (2026-12-31). Too many to load with the page: a name is looked up when a person types it, in a small file for its first two letters (audio/booth/n/<ab>.json), and only then its recording is known to the announcers
   (MXWar.BoothClips) and to the name list (MXWar.SayNames), exactly like the 967 names the page has from the start.   MXWar.NameBank
     NameBank.ensure([names or profiles]) -> promise(true when something new was learned)     NameBank.look(name) -> promise({key, label, file, ways} | {same: "Myers"} | null)     NameBank.near(name, say, n) -> promise(the closest recorded names of the whole bank)
     NameBank.onNew(fn)    built by BG_audit/games/mxwar/names40 (plan25k.py, cut25k.py, pack25k.py) */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{}; if(MX.NameBank) return;
var BASE=(function(){ try{ var s=g.document&&document.currentScript&&document.currentScript.src; return s?s.replace(/[^\/]*$/,""):"../mxwar/"; }catch(e){ return "../mxwar/"; } })(), DIR="audio/booth/n/", SH={}, NEW=[], ALL=null, done={};
function lo(t){ t=String(t||"").toLowerCase(); try{ t=t.normalize("NFD"); }catch(e){} return t.replace(/[^a-z]/g,""); }
function cap(k){ return /^mc./.test(k)&&k.length>4?"Mc"+k.charAt(2).toUpperCase()+k.slice(3):k.charAt(0).toUpperCase()+k.slice(1); }
function shard(two){ return SH[two]||(SH[two]=g.fetch(BASE+DIR+two+".json").then(function(r){ if(r.status===404) return {p:[],n:{}}; if(!r.ok) throw 0; return r.json(); }).catch(function(){ delete SH[two]; return null; })); }
function look(name){ var k=lo(name); if(k.length<2) return Promise.resolve(null); return shard(k.slice(0,2)).then(function(s){ var e=s&&s.n[k]; if(!e) return null; if(typeof e==="string") return {key:k,same:e}; return {key:k,label:cap(k),file:DIR.slice(12)+s.p[e[0]],ways:e.slice(1)}; }); }
function learn(name){
  var S=MX.SayNames, k=lo(name); if(!S||k.length<2||S.exact(name)) return Promise.resolve(false); if(done[k]) return done[k];
  return done[k]=look(name).then(function(e){
    if(!e){ delete done[k]; return false; }
    if(e.same){ return learn(e.same).then(function(){ var r=S.exact(e.same); if(!r) return false; S.learn(r,k); return true; }); }
    if(MX.BoothClips&&MX.BoothClips.addName) MX.BoothClips.addName(e.label,e.file,e.ways); S.learn(e.label); return true; }).catch(function(){ delete done[k]; return false; });
}
function ensure(list){
  var w=[]; (list||[]).forEach(function(x){ if(!x) return; if(typeof x==="object"){ [x.l,x.sl,x.f,x.sf].forEach(function(y){ if(y) w.push(y); }); } else { w.push(x); String(x).split(/\s+/).forEach(function(y){ if(y&&y!==x) w.push(y); }); } });
  return Promise.all(w.map(function(x){ return learn(x).catch(function(){ return false; }); })).then(function(r){ var n=r.some(Boolean); if(n) NEW.forEach(function(f){ try{ f(); }catch(e){} }); return n; });
}
/* the whole bank by its sounds (one file, only for a name that is not in it) */
function near(name,say,n){ var C=MX.SayClose; if(!C||!C.rank) return Promise.resolve([]); ALL=ALL||g.fetch(BASE+DIR+"all.txt").then(function(r){ if(!r.ok) throw 0; return r.text(); }).catch(function(){ ALL=null; return ""; }); return ALL.then(function(t){ return C.rank(name,say,n||5,t); }); }
MX.NameBank={ensure:ensure,look:look,near:near,onNew:function(f){ NEW.push(f); },_lo:lo};
if(typeof module!=="undefined"&&module.exports) module.exports=MX.NameBank;
})(typeof window!=="undefined"?window:globalThis);
