/* Motocross War — the broadcast's sound, on top of ../sound.js (mxshow W3). Loaded after sound.js by the game page and by the Party TV (the TV
   plays every sound; the phones load none of this and stay silent). Presentation only: nothing here touches a race, a result or the points.

   S1, the replay sounds (synthesized, on the effects bus: they follow the Effects volume and mute):
     Sound.sfx("mxReplayIn")   a band-passed noise sweep 400 -> 2400 Hz in 0.32 s, then a 120 ms two-note saw stab a fifth apart (E4 + B4: the
                               theme's key) through a low-pass; 0.46 s in all
     Sound.sfx("mxReplayOut")  the falling sweep 2400 -> 400 Hz, then a 40 ms tick; 0.37 s
     MXWar.Sfx.replay("in" | "out")   the package's whooshIn / whooshOut when they are decoded, else the synthesized pair
     MXWar.Sfx.cue("checkered" | "podium" | "war" | "menu")   the package's cue, else today's sound ("win", "win", "cannon", the playlist)

   S2, the show music (MUSIC-PLAN 11.2; the package is mxwar/audio/<pkg>/pkg.json, cut from the CEO's picks by our own tool):
     Sound.show.load(pkg = "base", {cues}) -> Promise       the manifest, and the stings decoded (cues: which; default the show's stings)
     Sound.show.cue(name, {at: "now" | "beat" | "bar", gain, bus}) -> Promise<t>   a one-shot; t = the AudioContext time its downbeat lands
                               (open, theme, hit, podium, outro, whooshIn, whooshOut, checkered, war, bumper)
     Sound.show.bed(name | null, {fade: ms, end, bar, gain}) -> Promise<t>   a looping bed (preA, recapB, next: sample-exact loops entering on
                               the next bar of what plays, at a random bar of the loop), or a streamed one (menu: the theme first, then the
                               rotation; finale); null = fade out, {end: true} = the bed's own 2-bar ending from the next bar
     Sound.show.nextBar() -> t   the next bar line of the bed (or of a long sting) playing now; now when nothing plays
     Sound.show.stop({fade: 250}) -> t   Skip: silent within the fade; then every decoded buffer is released (but the 4 race cues: {all: true})
     Sound.show.has(name) -> bool;  Sound.show.credits() -> [{cue, title, by, licence, url, changes, source}]
     Sound.show.stakes({ri, n, gap, racePts} | 1 | 2) -> 1 | 2   the stakes ladder: variant 2 (preA2 / recapB2) in the last 3 rounds or when
                               the title gap is under one race's points; preA / recapB resolve to the current variant
     Sound.show.ready(name) -> bool (decoded now);  Sound.show.mem() -> {bytes, peak, files}
   Levels (MUSIC-PLAN 4.1, through Sound.mix's broadcast profile): stings -18 LUFS on the show bus, whooshes -20, beds -22 (-30 under a line),
   podium / bumper / finale -20, menu -18. Decoded audio stays under 28 MB: cues not playing are released, oldest first.
   Late and refused audio (review fixes, 2026-10-19):
     - a cue or a bed still loading when stop() comes (the race) never plays: its promise rejects with {stale: true}, and a file that lands after a
       stop that nobody asked for since is released at once (the race cues stay);
     - the streams reuse up to 3 media elements, and every tap or key loads the idle ones inside the gesture: a browser that wants a gesture for
       each element (iOS Safari, a WebView left at its default) then lets them play later without one;
     - a stream the browser still refuses (NotAllowedError) or cannot fetch (offline, never cached) plays today's synthesized playlist in its
       place; the next tap or key plays the refused stream, and the stand-in stops when a stream, a bed or stop() takes over. */
(function(g){
"use strict";
var S=g.Sound, MXW=g.MXWar=g.MXWar||{};
if(!S||typeof S.addSfx!=="function"||!S.mix){   // an older or missing sound.js: MXWar.Sfx plays today's sounds, there is no Sound.show
  MXW.Sfx={replay:function(){ return "off"; },cue:function(n){ var o={checkered:"win",podium:"win",war:"cannon"}[n]; try{ if(o&&S&&S.sfx) S.sfx(o); else if(n==="menu"&&S&&S.music) S.music("mxwar"); }catch(e){} return "synth"; }};
  return;
}
var PKGS={base:"30c0ddf7"};   // each manifest's content hash (cutpkg.js): a new manifest is a new URL, so no cache can serve an old one
var BASE=(function(){ try{ var s=g.document&&g.document.currentScript&&g.document.currentScript.src; if(s) return s.replace(/[^\/]*$/,"")+"audio/"; }catch(e){} return "audio/"; })();
function dbl(d){ return Math.pow(10,(d||0)/20); }
function hidden(){ try{ return !!(g.document&&g.document.hidden); }catch(e){ return false; } }

/* ---------- S1: the synthesized replay sounds ---------- */
var A_SW=0.794, A_ST=0.170, A_TK=0.302;   // about -22 LUFS momentary on the broadcast effects bus, like the game effects (w3/out/audio-tests.json)
function sweep(C,nb,t,out,up){
  var s=C.createBufferSource(); s.buffer=nb;
  var f=C.createBiquadFilter(); f.type="bandpass"; f.Q.value=1.6;
  f.frequency.setValueAtTime(up?400:2400,t); f.frequency.exponentialRampToValueAtTime(up?2400:400,t+0.32);
  var gn=C.createGain(); gn.gain.setValueAtTime(0.0001,t);
  if(up){ gn.gain.exponentialRampToValueAtTime(A_SW,t+0.27); gn.gain.exponentialRampToValueAtTime(0.0001,t+0.34); }
  else { gn.gain.exponentialRampToValueAtTime(A_SW,t+0.02); gn.gain.exponentialRampToValueAtTime(0.0001,t+0.33); }
  s.connect(f); f.connect(gn); gn.connect(out); s.start(t,Math.random()*0.5); s.stop(t+0.36);
}
S.addSfx("mxReplayIn",function(t,out,C,nb){
  sweep(C,nb,t,out,true);
  var t2=t+0.32, lp=C.createBiquadFilter(), gn=C.createGain();
  lp.type="lowpass"; lp.Q.value=0.9; lp.frequency.setValueAtTime(2600,t2); lp.frequency.exponentialRampToValueAtTime(900,t2+0.12);
  gn.gain.setValueAtTime(0.0001,t2); gn.gain.exponentialRampToValueAtTime(A_ST,t2+0.006); gn.gain.exponentialRampToValueAtTime(0.0001,t2+0.12);
  [329.63,493.88].forEach(function(f){ var o=C.createOscillator(); o.type="sawtooth"; o.frequency.value=f; o.connect(lp); o.start(t2); o.stop(t2+0.13); });
  lp.connect(gn); gn.connect(out);
},{pri:6,solo:true});
S.addSfx("mxReplayOut",function(t,out,C,nb){
  sweep(C,nb,t,out,false);
  var t2=t+0.32, o=C.createOscillator(), gn=C.createGain();
  o.type="triangle"; o.frequency.value=1760;
  gn.gain.setValueAtTime(0.0001,t2); gn.gain.exponentialRampToValueAtTime(A_TK,t2+0.002); gn.gain.exponentialRampToValueAtTime(0.0001,t2+0.04);
  o.connect(gn); gn.connect(out); o.start(t2); o.stop(t2+0.05);
},{pri:6,solo:true});

/* number 12 (the finish line): the fire: gas out of a nozzle: a thump, a deep roar that jumps up in 40 ms, flutters while it burns and sinks away. mxFire = the winner's, mxFireS = a rider's behind him */
function flame(C,nb,t,out,A,hold,top){
  var s=C.createBufferSource(), lp=C.createBiquadFilter(), hp=C.createBiquadFilter(), gn=C.createGain(), o=C.createOscillator(), og=C.createGain(), e=t+hold, i;
  s.buffer=nb; s.loop=true; hp.type="highpass"; hp.frequency.value=70; lp.type="lowpass"; lp.Q.value=0.5;
  lp.frequency.setValueAtTime(320,t); lp.frequency.exponentialRampToValueAtTime(top,t+0.07); lp.frequency.exponentialRampToValueAtTime(top*0.62,e); lp.frequency.exponentialRampToValueAtTime(150,e+0.75);
  gn.gain.setValueAtTime(0.0001,t); gn.gain.exponentialRampToValueAtTime(A,t+0.045); for(i=1;t+0.045+i*0.11<e;i++) gn.gain.linearRampToValueAtTime(A*(i%2?0.72:0.95),t+0.045+i*0.11);
  gn.gain.setTargetAtTime(0.0001,e,0.17); s.connect(hp); hp.connect(lp); lp.connect(gn); gn.connect(out); s.start(t,Math.random()*0.5); s.stop(e+0.95);
  o.type="sine"; o.frequency.setValueAtTime(96,t); o.frequency.exponentialRampToValueAtTime(38,t+0.2); og.gain.setValueAtTime(0.0001,t); og.gain.exponentialRampToValueAtTime(A*0.62,t+0.012); og.gain.exponentialRampToValueAtTime(0.0001,t+0.26); o.connect(og); og.connect(out); o.start(t); o.stop(t+0.28);
}
S.addSfx("mxFire",function(t,out,C,nb){ flame(C,nb,t,out,0.62,1.35,1500); },{pri:5});
S.addSfx("mxFireS",function(t,out,C,nb){ flame(C,nb,t,out,0.30,0.38,1100); },{pri:3});

/* ---------- S2: Sound.show ---------- */
var BUDGET=(function(){ try{ var m=g.navigator&&g.navigator.deviceMemory, ua=(g.navigator&&g.navigator.userAgent)||""; return (m&&m<=1)||/AFT[A-Z0-9]*[ ;)]|Fire ?TV/i.test(ua)?14e6:28e6; }catch(e){ return 28e6; } })()   /* (2026-12-27: a Fire TV Stick has 2 GB for everything: the TV decodes half as much sound ahead of time, as a 1 GB device does) */, RACE_SET=["whooshIn","whooshOut","checkered","war"], SHOW_SET=["open","theme","hit","outro","whooshIn","whooshOut"];
var WHOOSH_SFX=0.307;  // a package whoosh in a live replay rides the effects bus at the synthesized pair's level (-22 LUFS momentary)
var P={id:null,man:null,ready:null,files:{},bytes:0,pend:0,peak:0,delay:null,stakes:1,rot:null,lastBar:{},drawn:{},titleDone:false,gen:0,synth:false,blocked:null};
var BED=null, GRID=null, LIVE=[], STREAMS=[];   // LIVE: every source scheduled on a decoded cue, with its scheduled end
function ac(){ return S.ctx(); }
function busOf(c,o){ var n=(o&&o.bus)||(c&&c.bus)||"music"; return S.mix.bus(n)||S.mix.bus("music"); }
function fetchBuf(u){ return fetch(u).then(function(r){ if(!r.ok) throw new Error(r.status+" "+u); return r.arrayBuffer(); }); }
function fetchJSON(u){ return fetch(u).then(function(r){ if(!r.ok) throw new Error(r.status+" "+u); return r.json(); }); }
function decodeBuf(C,ab){ return new Promise(function(res,rej){ var p; try{ p=C.decodeAudioData(ab,res,rej); }catch(e){ rej(e); return; } if(p&&p.then) p.then(res,rej); }); }
/* the decoder's delay: the first sample over -40 dBFS against where the packager put it (pkg.json "on") */
function firstOver(buf){ var n=Math.min(buf.length,Math.round(buf.sampleRate*0.6)), ch=[], c, i; for(c=0;c<buf.numberOfChannels;c++) ch.push(buf.getChannelData(c)); for(i=0;i<n;i++) for(c=0;c<ch.length;c++) if(ch[c][i]>0.01||ch[c][i]<-0.01) return i/buf.sampleRate; return null; }

function rotGet(){ if(P.rot===null){ try{ P.rot=g.localStorage.getItem("bg_mxwar_rot")||""; }catch(e){ P.rot=""; } } return P.rot; }
function rotSet(v){ P.rot=v; try{ g.localStorage.setItem("bg_mxwar_rot",v); }catch(e){} }
/* a name -> {name, c}: preA / recapB follow the stakes ladder; a group (menu, finale, next, bumper) draws one of the rotation's tracks, never the
   track drawn last (anywhere: the draw is shared and kept on the device), unless it was drawn ahead by load() */
function resolve(name,keep){
  var m=P.man; if(!m) return null;
  if(name==="preA"||name==="recapB") name=name+(P.stakes===2&&m.cues[name+"2"]?2:1);
  var gr=m.groups&&m.groups[name];
  if(gr){
    var pick=P.drawn[name];
    if(!pick){
      var alts=(gr.alts||[]).filter(function(a){ return m.cues[a]; }), last=rotGet(), pool=alts.filter(function(a){ return m.cues[a].src!==last; });
      if(!pool.length) pool=alts; if(!pool.length) return null;
      pick=pool[Math.floor(Math.random()*pool.length)]; rotSet(m.cues[pick].src);
    }
    if(keep) P.drawn[name]=pick; else delete P.drawn[name];
    return {name:pick,c:m.cues[pick]};
  }
  return m.cues[name]?{name:name,c:m.cues[name]}:null;
}
function man(){ return P.man?Promise.resolve(P.man):load(P.id||"base",{cues:[]}); }
function load(id,o){
  id=id||"base"; o=o||{};
  if(P.id!==id||!P.ready){
    if(P.id&&P.id!==id) release(true);
    P.id=id; P.man=null;
    var pr=P.ready=fetchJSON(BASE+id+"/pkg.json"+(PKGS[id]?"?h="+PKGS[id]:"")).then(function(m){ if(!m||!m.cues) throw new Error("no cues in "+id); if(P.ready===pr) P.man=m; return m; });
    pr.catch(function(){ if(P.ready===pr){ P.ready=null; P.id=null; } });
  }
  var want=(o.cues||SHOW_SET).slice(), gen0=P.gen;   // a stop() during the chain ends it (but for the race cues)
  // one decode after another (a burst of decodes would stall a slow device), and only what fits the budget now: the rest decodes when it is
  // first used, when the cues that have finished can be released
  function next(){
    var nm=want.shift(); if(nm==null) return P.man;
    if(!has(nm)||(P.gen!==gen0&&RACE_SET.indexOf(nm)<0)) return next();
    var C=ac(), r=resolve(nm,true), est=r&&C?Math.ceil((r.c.len||10)*C.sampleRate)*8:0;
    if(!r||r.c.kind==="stream"||!C||(P.bytes+P.pend+est>BUDGET&&!(P.files[r.c.file]&&P.files[r.c.file].buf))) return next();
    return decode(r.name,r.c,gen0).then(next,next);
  }
  return P.ready.then(next);
}
/* a decoded cue is in use while a source scheduled on it has not reached its end (its scheduled end, not onended, which can come late) */
function inUse(e){ var C=ac(), t=C?C.currentTime:0; for(var i=0;i<LIVE.length;i++){ var x=LIVE[i]; if(x.e===e&&x.end>t-0.05) return true; } return false; }
function room(est){   // est: the bytes about to be decoded; decodes still in flight count with their estimates (P.pend)
  if(P.bytes+P.pend+est<=BUDGET) return;
  var C=ac(), t=C?C.currentTime:0; LIVE=LIVE.filter(function(x){ return x.end>t-0.5; });
  var list=Object.keys(P.files).map(function(k){ return P.files[k]; }).filter(function(e){ return e.buf&&!inUse(e); });
  list.sort(function(a,b){ return ((RACE_SET.indexOf(a.name)>=0)-(RACE_SET.indexOf(b.name)>=0))||(a.last-b.last); });
  while(P.bytes+P.pend+est>BUDGET&&list.length) drop(list.shift());
}
function drop(e){ if(P.files[e.f]!==e) return; if(e.buf) P.bytes-=e.bytes; delete P.files[e.f]; e.buf=null; }
function decode(name,c,gen){
  var f=c.file, e=P.files[f], C=ac(); if(gen==null) gen=P.gen;   // gen: the stop() count when it was asked for (cue / bed / load pass theirs)
  if(e&&e.buf){ e.last=Date.now(); return Promise.resolve(e); }
  if(e&&e.p){ e.gen=Math.max(e.gen,gen); return e.p; }
  if(!C) return Promise.reject(new Error("audio not started"));
  e=P.files[f]={f:f,name:name,c:c,last:Date.now(),buf:null,bytes:0,dl:0,gen:gen};   // e.gen: the latest request's stop() count
  var est=Math.ceil((c.len||10)*C.sampleRate)*8; room(est); P.pend+=est;
  e.p=fetchBuf(BASE+P.id+"/"+f).then(function(ab){ return decodeBuf(C,ab); }).then(function(buf){
    e.p=null; P.pend=Math.max(0,P.pend-est); if(P.files[f]!==e) return e;
    e.buf=buf; e.bytes=buf.length*buf.numberOfChannels*4; P.bytes+=e.bytes; if(P.bytes>P.peak) P.peak=P.bytes;
    var on=firstOver(buf), ok=on!=null&&c.on!=null&&Math.abs(on-c.on)<0.2;
    e.dl=ok?on-c.on:(P.delay!=null?P.delay:0);
    if(ok&&c.on<=0.06) P.delay=e.dl;
    if(e.gen!==P.gen&&RACE_SET.indexOf(e.name)<0) drop(e);   // a stop() came while it loaded and nobody asked for it since: released, as the stop released the rest
    return e;
  },function(err){ P.pend=Math.max(0,P.pend-est); if(P.files[f]===e) delete P.files[f]; throw err; });
  return e.p;
}
function need(name,keep,gen){
  return man().then(function(){
    var r=resolve(name,keep); if(!r) throw new Error("no cue "+name);
    if(r.c.kind==="stream") return r;
    return decode(r.name,r.c,gen).then(function(e){ r.e=e; return r; });
  });
}
function grid(){ var C=ac(), t=C?C.currentTime:0; if(BED&&BED.grid) return BED.grid; if(GRID&&GRID.until>t) return GRID; return null; }
function nextOn(G,isBar,after){ var u=isBar?G.bar:G.bar/4, k=Math.ceil((after-G.t0)/u-1e-6); return G.t0+k*u; }
function nextBar(){ var C=ac(); if(!C) return 0; var t=C.currentTime+0.05, G=grid(); return G?nextOn(G,true,t):t; }
/* every source: src -> its level (and fade-in) -> [a bed's duck under a sting] -> its fader (one fade-out) -> the bus. Each fade starts from a
   value computed here: Web Audio's cancelAndHoldAtTime adds no anchor when it cancels nothing, and a ramp scheduled later would then start at
   the last event (a 50 ms fade 12 s on became a 12 s fade). */
function chainOf(C,src,lvl,bus,duck){ var gn=C.createGain(), fd=C.createGain(), dk=duck?C.createGain():null; gn.gain.value=lvl; src.connect(gn); if(dk){ gn.connect(dk); dk.connect(fd); } else gn.connect(fd); fd.connect(bus); return {gn:gn,dk:dk,fd:fd}; }
function track(src,v,e,name,end){
  var x={src:src,g:v.gn,fd:v.fd,e:e,name:name,end:end,fo:null}; LIVE.push(x);
  src.onended=function(){ if(e) e.last=Date.now(); var i=LIVE.indexOf(x); if(i>=0) LIVE.splice(i,1); try{ v.gn.disconnect(); v.fd.disconnect(); if(v.dk) v.dk.disconnect(); }catch(err){} };
  return x;
}
function fadeOut(x,t0,t1){
  if(!x||!x.fd) return; var p=x.fd.gain, v0=1;
  if(x.fo){ if(t0>=x.fo[1]) return; if(t0>x.fo[0]) v0=Math.max(0,1-(t0-x.fo[0])/(x.fo[1]-x.fo[0])); t1=Math.min(t1,x.fo[1]); try{ p.cancelScheduledValues(t0); }catch(e){} }
  t1=Math.max(t0+0.005,t1);
  try{ p.setValueAtTime(v0,t0); p.linearRampToValueAtTime(0,t1); }catch(e){}
  x.fo=[t0,t1]; x.end=Math.min(x.end,t1+0.05);
  if(x.src){ try{ x.src.stop(t1+0.02); }catch(e){} }
}
/* a sting over a bed: the bed down 6 dB from t0 (in 30 ms) to t1 (back in 100 ms), from the duck's value at t0 */
function dkAt(b,t){ var ev=b.dkEv, v=1; for(var i=0;i<ev.length;i++){ var e=ev[i]; if(e[0]<=t){ v=e[1]; continue; } if(e[2]&&i>0){ var q=ev[i-1]; return q[1]+(e[1]-q[1])*(t-q[0])/(e[0]-q[0]); } break; } return v; }
function duckBed(b,t0,t1){
  var p=b.dk.gain, v0=dkAt(b,t0); try{ p.cancelScheduledValues(t0); }catch(e){}
  b.dkEv=b.dkEv.filter(function(e){ return e[0]<t0; });
  var ev=[[t0,v0,0],[t0+0.03,0.5,1],[Math.max(t0+0.03,t1-0.2),0.5,0],[Math.max(t0+0.13,t1+0.1),1,1]];
  try{ ev.forEach(function(e){ if(e[2]) p.linearRampToValueAtTime(e[1],e[0]); else p.setValueAtTime(e[1],e[0]); }); }catch(e){}
  b.dkEv=b.dkEv.concat(ev);
}
/* a one-shot: at "now" it starts at once (its pick-up included); at "beat" / "bar" its downbeat lands on the grid of what plays */
function play(r,o){
  var C=ac(), c=r.c, e=r.e, t=C.currentTime+0.03, at=(o&&o.at)||"now";
  var on=c.on||0.05, pre=Math.max(0,(c.beat0!=null?c.beat0:on)-on), when, start;
  var G=at==="now"?null:grid();
  if(G){ when=nextOn(G,at==="bar",t+pre); start=when-pre; } else { start=t; when=t+pre; }
  var src=C.createBufferSource(); src.buffer=e.buf;
  var v=chainOf(C,src,dbl(c.gainDb)*(o&&o.gain!=null?o.gain:1),busOf(c,o),false), len=c.len-on;
  track(src,v,e,r.name,start+len);
  src.start(start,on+e.dl);
  if(BED&&BED.dk&&((o&&o.bus)||c.bus)==="show"&&!BED.fading) duckBed(BED,when,start+len);   // a sting over a bed ducks the bed 6 dB for its length
  if(c.bpm&&c.bar&&len>3) GRID={t0:when,bar:c.bar,until:start+len};
  return when;
}
/* a cue or a bed asked for before the last stop() (the race) is stale when its file lands: it never plays */
function stale(name){ var e=new Error(name+": Sound.show.stop() came first"); e.stale=true; return e; }
function cue(name,o){ var gen=P.gen; return need(name,false,gen).then(function(r){ if(P.gen!==gen) throw stale(name); if(!ac()) throw new Error("audio not started"); if(r.c.kind==="stream") throw new Error(name+" is streamed: bed()"); return play(r,o||{}); }); }
function ready(name){ var m=P.man; if(!m) return false; var c=m.cues[name]||(m.groups&&m.groups[name]&&P.drawn[name]&&m.cues[P.drawn[name]]); var e=c&&P.files[c.file]; return !!(e&&e.buf); }
function readyNow(name){ var m=P.man, c=m&&m.cues[name], e=c&&P.files[c.file]; return e&&e.buf?{name:name,c:c,e:e}:null; }

function fadeBed(b,when,ms){
  var C=ac(), t=C.currentTime, f=ms!=null?ms/1000:b.grid.bar, t0=Math.max(t,when-f), t1=Math.max(t0+0.01,when-(b.c.pre||0));
  b.fading=true; fadeOut(b.x,t0,t1);
}
function pickBar(name,n){ var k=Math.floor(Math.random()*n); if(n>1&&k===P.lastBar[name]) k=(k+1)%n; P.lastBar[name]=k; return k; }
function bed(name,o){
  o=o||{};
  if(name==null) return Promise.resolve(bedOff(o));
  var gen=P.gen;
  return man().then(function(m){
    if(P.gen!==gen) throw stale(name);
    var gr=m.groups&&m.groups[name], first=gr?m.cues[(gr.alts||[])[0]]:null;
    if((gr&&first&&first.kind==="stream")||(m.cues[name]&&m.cues[name].kind==="stream")) return stream(name,o);
    return need(name,false,gen).then(function(r){
      var C=ac(); if(!C) throw new Error("audio not started");
      if(P.gen!==gen) throw stale(name);
      var c=r.c, e=r.e; if(c.kind!=="bed") throw new Error(r.name+" is not a bed");
      synthOff();   // a decoded bed takes over from a refused stream's stand-in
      var pre=c.pre||0, t=C.currentTime, G=grid(), when=G?nextOn(G,true,t+pre+0.015):t+0.06;
      var n=c.bars||1, k=o.bar!=null?((o.bar%n)+n)%n:pickBar(r.name,n), off=c.beat0+e.dl+k*c.bar;
      var src=C.createBufferSource(), lvl=dbl(c.gainDb)*(o.gain!=null?o.gain:1);
      src.buffer=e.buf; src.loop=true; src.loopStart=c.loop[0]+e.dl; src.loopEnd=c.loop[1]+e.dl;
      var v=chainOf(C,src,0,busOf(c,o),true);
      v.gn.gain.setValueAtTime(0,when-pre); v.gn.gain.linearRampToValueAtTime(lvl,when);
      var old=BED;
      BED={name:r.name,c:c,e:e,src:src,g:v.gn,dk:v.dk,dkEv:[],lvl:lvl,grid:{t0:when,bar:c.bar},fading:false};
      BED.x=track(src,v,e,r.name,Infinity);
      src.start(when-pre,off-pre);
      if(old) fadeBed(old,when,o.fade);
      killStreams(when,o.fade);
      return when;
    });
  });
}
function bedOff(o){
  var b=BED, C=ac(); BED=null; killStreams(null,o.fade); synthOff();
  if(!b||!C) return C?C.currentTime:0;
  if(o.end&&b.c.end){
    var pre=b.c.endPre!=null?b.c.endPre:(b.c.pre||0), when=nextOn(b.grid,true,C.currentTime+pre+0.015), e=b.e;
    var s2=C.createBufferSource(); s2.buffer=e.buf; var v=chainOf(C,s2,0,busOf(b.c),false);
    v.gn.gain.setValueAtTime(0,when-pre); v.gn.gain.linearRampToValueAtTime(b.lvl,when-pre*0.3);
    track(s2,v,e,b.name+":end",when+(b.c.end[1]-b.c.end[0]));
    s2.start(when-pre,b.c.end[0]+e.dl);
    b.fading=true; fadeOut(b.x,when-pre,when-pre*0.3);
    return when;
  }
  var f=(o.fade!=null?o.fade:400)/1000, t=C.currentTime; b.fading=true; fadeOut(b.x,t,t+f);
  return t;
}
/* streamed beds: a media element into the music bus (the menu: the theme once a visit, then the rotation, one track after another; the finale) */
function stream(name,o){
  var C=ac(); if(!C) return Promise.reject(new Error("audio not started"));
  var t=C.currentTime;
  if(BED){ var b=BED; BED=null; fadeBed(b,t+((o.fade!=null?o.fade:600)/1000),o.fade!=null?o.fade:600); }
  killStreams(null,o.fade);
  var first=name==="menu"&&!P.titleDone&&P.man.groups.menu&&P.man.groups.menu.first;
  var r=first?{name:first,c:P.man.cues[first]}:resolve(name);
  if(!r) return Promise.reject(new Error("no cue "+name));
  if(first) P.titleDone=true;
  startStream(r,name==="menu",o);
  return Promise.resolve(t);
}
/* the streams' media elements: kept and reused (up to 3, each with its one MediaElementSource); a browser that wants a gesture for each element lets
   one that was loaded inside a tap or a key play later without one (bless(), from the gesture listener below) */
var POOL=P.pool=[];   // (on Sound.show._p for the tests)
function mediaEl(){
  for(var i=0;i<POOL.length;i++) if(!POOL[i].busy) return POOL[i];
  var x={a:new g.Audio(),node:null,busy:false}; if(POOL.length<3) POOL.push(x); return x;   // (all 3 busy, in a cross-fade: a one-off element)
}
function bless(){ while(POOL.length<3) POOL.push({a:new g.Audio(),node:null,busy:false}); POOL.forEach(function(x){ if(!x.busy){ try{ x.a.load(); }catch(e){} } }); }
/* the stand-in for a stream that cannot play (refused without a gesture, or offline and never cached): today's synthesized playlist */
function synthOn(){ if(P.synth) return; P.synth=true; try{ S.music("mxwar"); }catch(e){} }
function synthOff(){ if(!P.synth) return; P.synth=false; try{ S.stop(); }catch(e){} }
function playSt(st){
  var p; try{ p=st.a.play(); }catch(e){ return; }
  if(p&&p.then) p.then(function(){ if(STREAMS.indexOf(st)<0) return; if(P.blocked===st) P.blocked=null; synthOff(); },
    function(err){ if(err&&err.name==="NotAllowedError"&&STREAMS.indexOf(st)>=0){ P.blocked=st; synthOn(); } });   // (an AbortError: a pause or a new source came first)
}
function startStream(r,isMenu,o){
  var C=ac(), x, a, node, lvl=dbl(r.c.gainDb)*(o&&o.gain!=null?o.gain:1);
  try{ x=mediaEl(); a=x.a; a.preload="auto"; a.src=BASE+P.id+"/"+r.c.file; if(!x.node) x.node=C.createMediaElementSource(a); node=x.node; }catch(e){ return null; }
  x.busy=true;
  var gn=C.createGain(), fd=C.createGain(); node.connect(gn); gn.connect(fd); fd.connect(busOf(r.c,o));
  var st={x:x,a:a,node:node,g:gn,fd:fd,fo:null,end:Infinity,name:r.name,lvl:lvl,menu:isMenu,done:false};
  STREAMS.push(st);
  var t=C.currentTime; gn.gain.setValueAtTime(0,t); gn.gain.linearRampToValueAtTime(lvl,t+0.08);
  a.onended=function(){ var live=STREAMS.indexOf(st)>=0; endStream(st); if(live&&isMenu&&!STREAMS.length){ var nx=resolve("menu"); if(nx) startStream(nx,true,o); } };
  a.onerror=function(){ var live=STREAMS.indexOf(st)>=0; endStream(st); if(live&&!STREAMS.length) synthOn(); };   // offline and not cached: the playlist of today
  if(!hidden()) playSt(st);
  return st;
}
/* once per stream (a cross-fade's timer can come after its 'ended'): the element goes back to the pool silent and empty */
function endStream(st){
  var i=STREAMS.indexOf(st); if(i>=0) STREAMS.splice(i,1); if(P.blocked===st) P.blocked=null;
  if(st.done) return; st.done=true;
  var a=st.a; a.onended=null; a.onerror=null;
  try{ a.pause(); }catch(e){} try{ st.node.disconnect(); st.g.disconnect(); st.fd.disconnect(); }catch(e){} try{ a.removeAttribute("src"); a.load(); }catch(e){}
  if(st.x) st.x.busy=false;
}
function killStreams(when,ms){
  var C=ac(); if(!C) return; var t=C.currentTime, f=Math.max(0.02,(ms!=null?ms:600)/1000), t1=when!=null?Math.max(t+0.02,when):t+f, t0=Math.max(t,t1-f);
  STREAMS.slice().forEach(function(st){ STREAMS.splice(STREAMS.indexOf(st),1); fadeOut(st,t0,t1); setTimeout(function(){ endStream(st); },Math.max(0,(t1-t)*1000+60)); });
}
if(g.document){
  g.document.addEventListener("visibilitychange",function(){ STREAMS.forEach(function(st){ try{ if(hidden()) st.a.pause(); else playSt(st); }catch(e){} }); });
  /* a tap or a key while Motocross War is up (the broadcast profile): the idle elements are blessed inside the gesture, and a refused stream plays now
     (its stand-in stops when it starts). Only the events that carry the user's activation (a touch's start does not). */
  ["keydown","mousedown","pointerup","touchend","click"].forEach(function(ev){ g.document.addEventListener(ev,function(e){
    if(ev==="pointerup"&&e.pointerType==="mouse") return;
    if(!S.mix.get||S.mix.get()!=="broadcast") return;
    bless();
    var st=P.blocked, C=ac();
    if(st&&STREAMS.indexOf(st)>=0&&C&&!hidden()){ P.blocked=null; try{ var t=C.currentTime; st.g.gain.cancelScheduledValues(t); st.g.gain.setValueAtTime(0,t); st.g.gain.linearRampToValueAtTime(st.lvl,t+0.3); }catch(x){} playSt(st); }
  },true); });
}

function stop(o){
  o=o||{}; var C=ac(), f=Math.max(0.03,((o.fade!=null?o.fade:250)/1000)*0.8), t=C?C.currentTime:0;
  if(C){
    var all=LIVE.slice(); LIVE.length=0; BED=null; GRID=null;
    all.forEach(function(x){ fadeOut(x,t,t+f); });
    killStreams(t+f,f*1000);
  }
  var gen=++P.gen; P.drawn={}; P.blocked=null; synthOff();   // (a refused stream's stand-in stops too)
  setTimeout(function(){ if(P.gen===gen) release(!!o.all); },Math.round((f+0.1)*1000));
  return t+f;
}
function release(all){ Object.keys(P.files).forEach(function(k){ var e=P.files[k]; if(!all&&RACE_SET.indexOf(e.name)>=0) return; if(e.p) return; drop(e); }); if(all) P.files={}; }
function has(name){ var m=P.man; if(!m) return false; if(name==="preA"||name==="recapB") return !!m.cues[name+"1"]; return !!(m.cues[name]||(m.groups&&m.groups[name])); }
function credits(){ return ((P.man&&P.man.credits)||[]).map(function(x){ return {cue:x.cue,title:x.title,by:x.by,licence:x.licence,url:x.url,changes:x.changes,source:x.source}; }); }
function stakes(o){
  if(o===1||o===2) P.stakes=o;
  else if(o&&typeof o==="object") P.stakes=((o.n&&o.ri!=null&&o.ri>=o.n-3)||(o.gap!=null&&o.racePts!=null&&o.gap<o.racePts))?2:1;
  return P.stakes;
}
S.show={load:load,cue:cue,bed:bed,nextBar:nextBar,stop:stop,has:has,credits:credits,stakes:stakes,ready:ready,
  mem:function(){ return {bytes:P.bytes,peak:P.peak,files:Object.keys(P.files).filter(function(k){ return P.files[k].buf; }).length,budget:BUDGET}; },
  _p:P};

/* ---------- MXWar.Sfx: the replay wipe's sound and the race's big moments ---------- */
MXW.Sfx={
  replay:function(dir){
    var st=S.state||{}; if(st.sm||hidden()) return "off";
    try{ if(MXW.Engine&&MXW.Engine.dip) MXW.Engine.dip(0.4,0.45); }catch(e){}   /* (the wipe's whoosh over the engines: they step back for half a second) */
    var r=readyNow(dir==="out"?"whooshOut":"whooshIn"), C=ac();
    if(r&&C){ try{ play(r,{bus:"sfx",gain:WHOOSH_SFX/dbl(r.c.gainDb)}); return "pkg"; }catch(e){} }
    S.sfx(dir==="out"?"mxReplayOut":"mxReplayIn"); return "synth";
  },
  fire:function(big){ var st=S.state||{}; if(st.sm||hidden()) return "off"; S.sfx(big?"mxFire":"mxFireS"); return "synth"; },   /* number 12: the jets at the finish line (r3d-finish.js) */
  cue:function(name){
    if(name==="menu"){ if(P.man){ bed("menu").catch(function(e){ if(!(e&&e.stale)) synthOn(); }); return "pkg"; } S.music("mxwar"); return "synth"; }
    var old={checkered:"win",podium:"win",war:"cannon"}[name]; if(!old) return "none";
    if(readyNow(name)||(P.man&&name==="podium")){ cue(name).catch(function(e){ if(!(e&&e.stale)) S.sfx(old); }); return "pkg"; }
    S.sfx(old); if(P.man) need(name,true).catch(function(){}); return "synth";
  }
};
})(window);
/* ---------- S3: the bikes' engines (brief 59, the CEO 2026-12-21: "I wanna hear the dirt bike sounds!!"; rebuilt in brief 67, 2026-12-22: "bike sounds like you would hear on TV") ----------
   MXWar.Engine, synthesized with Web Audio (no audio files, no AudioWorklet: plain nodes only, so the Fire TV's old WebView plays it the same). Loaded where mxsound.js is: the game page
   and the Party TV (the phones load none of it). The 3D race view (race3d.js, one call at the end of every step, the same on both) hands it the riders' state; nothing here touches a race.
     MXWar.Engine.frame(I)   once a frame (I: {st: per-rider state, n, cam, mode: "gate" | "race" | "idle", finished, replay, clock (race seconds advanced this frame), subj (the rider
                             the camera follows, or -1), tier, dt, year (the season), venue ("stadium" | "outdoor")}); silent and free when the option is off
     MXWar.Engine.stop()     the view stopped (the Menu, results, hidden): the engines fade at once and the nodes are released a moment later
     MXWar.Engine.enabled() / .set(bool)   the "Bike sounds" option (this device: localStorage bg_mxwar_bike = "off"; default On)
   WHAT IT SOUNDS LIKE. A small TV speaker plays almost nothing under 150 Hz and a single's firing rate is only 16 Hz (idle) to 110 Hz (redline), so the old model (one low-pass over the
   pulses) put 50-95 percent of its energy where a TV cannot play it. Now every voice is a pulse train with a sharp attack and fast decay (one combustion pulse per firing: f = rpm / 120
   for a 4-stroke 250F, rpm / 60 for a 2-stroke) pushed through the exhaust's own resonances (three peaking filters at FIXED frequencies, 230 / 680 / 1750 Hz for the four-stroke "bark",
   300 / 950 / 2150 Hz with a high ringing pipe for the two-stroke), so the harmonics at 150 Hz to 3 kHz carry the note and the ear hears the pitch without the fundamental. On top: a
   crackle (noise opened by every firing pulse), a small random jitter of the pitch (a single is lumpy, most at idle and on a bog), a metallic band of noise, tyre / dirt hiss, the ignition
   cut of the limiter or a rattle in the whoops (a square tremolo), the throttle blips, the upshift flick, the decel burble (3 to 7 pops over about half a second when the throttle shuts at speed) and the
   landing knock. Two-strokes (season 2001 and before; 2002-2003 half and half by rider) ring higher, ragged under the powerband and hit as they come on the pipe.
   WHO IS HEARD. A handful of FULL voices (the rider the camera follows loudest, then the nearest: 5 on a strong tier, 4 balanced, 3 FIRE TV, 2 FIRE TV LITE or Reduce effects), then
   a few light PACK voices (a pulse each, through one shared set of exhaust resonances: 9 / 7 / 5 / 3) for the next riders, then one shared noise roar for the rest. The pitch is each
   rider's speed through FIVE GEARS; a jump lifts the throttle and revs in the air, a landing knocks and bogs, a crash cuts the engine and a remount kick-starts it, the gate idles
   (more blips and holds as the wait goes on) and the drop is the loudest moment (every engine on the limiter, the crowd swells). The level and the darkness follow the distance to the
   camera (close = loud, a helicopter shot = a far roar), a small Doppler and a swoosh as a bike passes the lens, stereo pan from where it is.
   THE ROOM. A faint crowd roar under the engines that swells on the drop, a close pass, a big landing and the flag; in a stadium a short P.A. slap and a small comb reverb (the bowl),
   outdoors only wind (more with the camera's speed). The announcers: the race bus of the broadcast mixer (sound.js) already ducks 5 dB (3 dB for a HUGE line) with a 2.5 kHz pocket while
   the booth speaks, so the lines stay clear; this module never touches that.
   AUDIT 2026-12-27 (measured offline: the real engine code through a copy of the broadcast race chain, recorded to files; before -> after, the same scenes):
     - a slow-motion replay was SILENT (digital zero for the whole replay, crowd too). Now r3d-cams.js liteApply feeds the ring's riders (E.rpFeed) and the engines play THEM at the replay's rate (pitch x 0.7, then x 0.4, darker);
     - the bikes are louder: +3.7 dB near the lens, +8.4 dB in a wide shot (the microphone is wider: gdOf, a bike 30 m away is heard); a low shelf at 170 Hz in the exhaust chain (a TV cannot play a single's 50 to 95 Hz firing
       note and it ate the headroom): the sound moves into the 250 Hz to 2 kHz range a TV speaker plays; the crowd bed was 22 dB under the bikes and a flat hiss: now 9 dB under, with slow waves;
     - under a spoken line the bikes step back a further 7.5 dB on top of the mixer's 5 dB (Sound.duck / Sound.mix.duck are wrapped here): the words stand 6.8 to 7.8 dB over everything else at the lens;
     - the gate: the idling is heard from the far camera (it was 39 dB under the race), the boom is its own level past the bikes and the bikes dip 11 dB for 0.3 s under it, so it stands 8 dB over the revving;
     - the class (125 / 250 / 450 / 500, ENG.cls) sets the pitch: a 125 two-stroke screams (160 Hz firing note), a 500 two-stroke is deeper (100 Hz), a 250 four-stroke revs higher (93 Hz) than a 450 (77 Hz);
     - the game's board-game effects are answered by track sounds while the broadcast mix is on (mxCrash / mxCrashBig for a fall, the engine's boom or mxGate for the gate): no square-wave buzz for the gate, no four falling notes for a fall;
     - the audio is asked to resume while the page is up (after a call or a sleep it stayed suspended), the watchdog gives a half-second hitch of the picture 1.1 s, one-shots at once are capped (5, 7 with the boom and the kick-start).
   Levels: the race bus times the Effects volume and mute (sound.js state); the master limiter catches the sum. No allocation per frame (typed arrays); one control update every 45 ms; the audio
   context is the shared one (made after the first gesture). Every gain moves with a ramp (setTargetAtTime): no clicks at a start, a stop, a hand-over of a voice or a hidden page. */
(function(g){
"use strict";
var S=g.Sound, MXW=g.MXWar=g.MXWar||{};
var KEY="bg_mxwar_bike";
function nothing(){}
if(!S||typeof S.ctx!=="function"||!S.mix||typeof S.mix.bus!=="function"){
  MXW.Engine={frame:nothing,stop:nothing,enabled:function(){ return false; },set:nothing,state:function(){ return {off:true}; }};
  return;
}
var on=true; try{ on=g.localStorage.getItem(KEY)!=="off"; }catch(e){}
var E={}, TEST=null;   // the tests' override: {ctx, bus, time(), wall()}
var CTRL=0.045, ASSIGN=0.30, MAXN=64, MAXSEL=16;
var GIDLE=1.1, IDLE=1900, REDL=11600, GV=[6.5,11.5,17.0,23.5,999];   // gears 1-5 top out at these speeds (m/s)
var AMP={voice:0.21,noise:0.09,mic:0.10,roar:0.08,thump:0.62,hiss:0.05,pop:0.55,swoosh:0.30,crowd:0.065,wind:0.05,rev:0.30,master:2.6};
var TIERS={lite:{K:2,M:2,R:0},firetv:{K:3,M:4,R:2},balanced:{K:4,M:6,R:3},high:{K:5,M:8,R:4},ultra:{K:5,M:8,R:4}};
var SHP_D=1.8, SHP_G=0.45;   /* soft-clip: drive and the pre-gain */
/* ---- THE SIX ENGINES (2026-12-27, the CEO: "the 125s sound like 125s, the 250s like 250s, the 450s like 450s"). Every rider has his own: race3d.js hands the list (I.eng[i] = "125-2", "250-2", "500-2", "250-4", "400-4" / "426-4", "450-4";
   mxwar/engines.js says who rides what) and the sound follows it: the REAL firing note (rpm / 60 of a two-stroke, rpm / 120 of a four-stroke: a single fires once a turn, or once every second turn), the rev range and gears of that bike, how its revs rise and fall,
   the pulse's edge, the exhaust's resonances, the crackle. Sources (BG_audit/games/mxwar/class2/sounds.json): 125 two-stroke peaks about 11,500 rpm, the power valve opens at 9,500 and the rider shifts all the time in a narrow band; 250 two-stroke peaks about 8,500 (works 6,000 to 9,000);
   250 four-stroke revs to 13,000 and over (CRF250R 2004: "in excess of 13,000"); the YZ400F / 426F stops at about 11,000; the 450 peaks at 9,000. NOT found in any source and so INFERRED: idle rpm (1,800 to 2,000 for every bike), the 500's range (about 5,200 to 7,900), the gear counts and the 450's limiter (about 10,700).
   idle / g1 / lo / hi / red: idle rpm, first gear's rpm span, the rpm window of the other gears (the shift drops it from hi to lo), the over-rev; pipe / pw: where a two-stroke comes "on the pipe" (the hit); GV: the speed each gear tops out at (m/s);
   rise / fall: the revs' time constants (a four-stroke's heavy flywheel falls slower); cut: the power cut of a shift; airUp: the revs added in the air; popRpm / popN / pa: the decel burble; lv: level; br: brightness; nz: crackle; bo: the crackle band's lift; rg: roughness; off: how much body is left with the throttle shut (engine braking);
   a: the pulse wave's sharpness (smaller = more edge); F: the three exhaust resonances (a low shelf, two peaks). */
var TY={
  "125-2":{id:0,two:1,idle:2100,g1:[7800,11200],lo:9300,hi:12300,red:12900,pipe:9300,pw:900,GV:[5.4,9.2,13.2,17.2,21.4,999],rise:0.06,fall:0.085,cut:0.08,airUp:3300,popRpm:9500,popN:3,pa:0.9,lv:0.72,br:1.5,nz:1.55,bo:900,rg:0.6,off:0.30,a:1.0,F:{f:[300,1150,2600],g:[-8,5,12],q:[1.5,2.2,5.0]}},
  "250-2":{id:1,two:1,idle:1900,g1:[4800,9300],lo:6600,hi:9700,red:10300,pipe:6600,pw:1300,GV:[6.5,11.5,17.0,23.5,999],rise:0.07,fall:0.12,cut:0.10,airUp:2600,popRpm:6500,popN:4,pa:1.0,lv:0.72,br:1.2,nz:1.4,bo:600,rg:0.9,off:0.33,a:1.4,F:{f:[240,900,2000],g:[-4,7,10.5],q:[1.5,2.0,4.2]}},
  "500-2":{id:2,two:1,idle:1800,g1:[3800,7600],lo:5200,hi:7900,red:8500,pipe:5000,pw:1400,GV:[7.0,12.5,18.0,24.5,999],rise:0.08,fall:0.14,cut:0.12,airUp:2000,popRpm:5200,popN:4,pa:1.15,lv:0.50,br:1.0,nz:1.25,bo:300,rg:1.0,off:0.35,a:1.9,F:{f:[170,620,1500],g:[0,8,7],q:[1.4,2.0,3.0]}},
  "250-4":{id:3,two:0,idle:1900,g1:[6300,12200],lo:9000,hi:12600,red:13000,pipe:0,pw:1,GV:[6.5,11.5,17.0,23.5,999],rise:0.07,fall:0.17,cut:0.12,airUp:2200,popRpm:9000,popN:3,pa:1.0,lv:1.0,br:1.12,nz:1.0,bo:200,rg:0,off:0.38,a:1.5,F:{f:[190,760,1900],g:[-6,8,8],q:[1.4,2.2,3.0]}},
  "400-4":{id:4,two:0,idle:1900,g1:[4800,10200],lo:6900,hi:10300,red:11000,pipe:0,pw:1,GV:[6.5,11.5,17.0,23.5,999],rise:0.07,fall:0.20,cut:0.12,airUp:1800,popRpm:6800,popN:4,pa:1.15,lv:0.93,br:1.0,nz:1.0,bo:0,rg:0,off:0.42,a:2.0,F:{f:[170,690,1650],g:[-4,9,6],q:[1.4,2.2,2.2]}},
  "450-4":{id:5,two:0,idle:1900,g1:[4600,9600],lo:6800,hi:9900,red:10700,pipe:0,pw:1,GV:[6.5,11.5,17.0,23.5,999],rise:0.07,fall:0.22,cut:0.12,airUp:1700,popRpm:6500,popN:5,pa:1.3,lv:0.88,br:0.95,nz:0.9,bo:-100,rg:0,off:0.40,a:2.3,F:{f:[160,640,1500],g:[-2,9.5,5.5],q:[1.4,2.2,2.0]}}
};
var TYL=[TY["125-2"],TY["250-2"],TY["500-2"],TY["250-4"],TY["400-4"],TY["450-4"]], FAMC={};
function famOf(c){   // any "cc-strokes" code -> its family (an old size is the nearest family: a 400-2 is a 250, a 350-4 a 400)
  var f=FAMC[c], m, cc, k; if(f!==undefined) return f;
  m=/^(\d{2,3})-([24])$/.exec(c); if(!m) return FAMC[c]=null;
  cc=+m[1]; k=m[2]==="2"?(cc<=150?"125-2":(cc<=330?"250-2":"500-2")):(cc<=330?"250-4":(cc<=435?"400-4":"450-4"));
  return FAMC[c]=TY[k];
}
var FORM4={f:[170,680,1650],g:[-7,9,5.5],q:[1.4,2.2,2.2]}, FORM2={f:[260,950,2150],g:[-5,6,11],q:[1.5,2.0,4.5]};   /* (the first one is a low shelf, not a peak: a TV does not play the firing note of a single, 50 to 95 Hz, and it ate the headroom the bark and the crack need) */
var COMB=[0.0297,0.0371,0.0411,0.0437];
var RES=null;                       // per context: the noise buffers and the pulse waves
var dip=null, built=false, active=false, K=0, M=0, RV=0, NODES=0, BAD=0, master=null, outHP=null, bus=null, busName="", voices=[], mics=[], pk=null, amb=null, rev=null, dispT=0, wd=0;
var lastWall=0, acc=0, ctrlN=0, tick=0, lastRef=null, lastN=-1, lastTier="", lastMode="", lastSubj=-2, assignT=0, gateT=0, launchT=99, finT=0, stallT=0, mfLast=-1, baseNodes=0, evDone=0, swell=0, lastVenue=-1, camSp=0, camX=0, camY=0, camZ=0, camSet=0, lastMix="";
var spAt=0, lastRep=0, lastCls=null, ccN=0, lastResume=-9999, rpBeat=0, bmEnd=0, spV=1, spT=1;   /* class (125 / 250 / 450 / 500), the last resume() try, the replay's feed, the boom's dip, the speech duck */
var ROARW=1.8, roarK=0, roarEnd=0, roarV=0, flatRoars=[];   /* THE ROAR (brief 71): how loud the crowd answers a big call (0..1), until when (wall ms), where it is now; the flat view's one-shot chains */
var bdK=1, bdV=1;   /* number 14: the show bed (E.showBed(k)): the bikes stay at k of their level while a clip of the pre / post show plays, until E.showBed(1) */
var fdK=1, fdEnd=0, fdV=1;   /* brief 84: how far the bikes step back under the call of a fall, until when (wall ms), where that is now */
var evEnd=new Float64Array(7), evN=new Int8Array(7);   /* one-shots at once: 5 ordinary (landings, pops, passes), 7 with the gate's boom and the kick-start: at most about 40 audio sources with the voices (audit 2026-12-27) */
var dist=new Float32Array(MAXN), score=new Float32Array(MAXN), vOf=new Int8Array(MAXN), mOf=new Int8Array(MAXN), crashed=new Uint8Array(MAXN), taken=new Uint8Array(MAXN), sel=new Int16Array(MAXSEL+2);
var RS=[], i0;
for(i0=0;i0<MAXN;i0++) RS.push({seen:0,g:0,rpm:IDLE,cut:0,rev:0,bog:0,air:0,land:0,blip:3,thr:0,thrS:0,pops:0,popT:0,popCool:0,prevD:-1,pdd:0,dop:1,pm:1,lpm:1,two:0,ty:null,tyS:"",gasp:0,load:0.3,lim:0,hit:0,sp:0,flick:0,jt:0});
var C0={x:0,y:0,z:0,rx:1,ry:0,rz:0,fx:0,fy:0,fz:-1};   // the camera: where it is and its right and forward vectors
var gLat=0, gFwd=0;
function wall(){ return TEST&&TEST.wall?TEST.wall():Date.now(); }
function ctxOf(){ return TEST&&TEST.ctx?TEST.ctx:S.ctx(); }
function now(C){ return TEST&&TEST.time?TEST.time():C.currentTime; }
function nd(n){ NODES++; return n; }
function kr(p){ try{ p.automationRate="k-rate"; }catch(e){} return p; }   // (one update per 128 samples is plenty for a control-rate glide, and a much cheaper filter or oscillator: older WebViews keep a-rate, only dearer)
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function sstep(x){ x=clamp(x,0,1); return x*x*(3-2*x); }
function volOf(){ var st=S.state; if(!st) return 1; if(st.sm) return 0; var v=+st.sfx; if(!(v>=0)) v=0.8; return Math.min(1.25,v/0.8); }
function evLive(){ var C=built?ctxOf():null, t=C?now(C):0, n=0, i; for(i=0;i<evEnd.length;i++) if(evEnd[i]>t) n++; return n; }
function evNodes(){ var C=built?ctxOf():null, t=C?now(C):0, n=0, i; for(i=0;i<evEnd.length;i++) if(evEnd[i]>t) n+=evN[i]; return n; }
function setP(p,h,k,val,tc,t,eps){
  if(!(val===val)||val===Infinity||val===-Infinity){ BAD++; return; }
  if(Math.abs(val-h[k])>eps){ h[k]=val; try{ p.setTargetAtTime(val,t,tc); }catch(e){} }
}
function twoOf(i,P2){ return (((i*0.7548776662+0.2)%1)<P2)?1:0; }   // which riders have a 2-stroke in the seasons that mix them (stable per rider)
function tyLegacy(i,P2){ var tw=twoOf(i,P2); return tw?(ccN>0&&ccN<=125?"125-2":(ccN>=500?"500-2":"250-2")):(ccN>0&&ccN<=250?"250-4":"450-4"); }   // no list of engines from the caller: the year's and the class's usual engine (as before)
function tyBind(i,I,P2){   // the rider's engine family, from the caller's list (race3d.js, mxwar/engines.js)
  var r=RS[i], c=I.eng&&I.eng[i], T=typeof c==="string"?famOf(c):null;
  if(!T) T=TY[tyLegacy(i,P2)];
  if(r.ty!==T){ r.ty=T; r.tyS=T===TY["125-2"]?"125-2":T===TY["250-2"]?"250-2":T===TY["500-2"]?"500-2":T===TY["250-4"]?"250-4":T===TY["400-4"]?"400-4":"450-4"; r.two=T.two; if(r.g>T.GV.length-1) r.g=T.GV.length-1; }
}
function applyForm(v,T){   // a voice's exhaust resonances and pulse wave, set once when it takes a rider (the voice is silent then): fixed frequencies, never swept
  var F=T.F; v.tw=T.two; v.o1.setPeriodicWave(RES.wT[T.id]);
  v.pk1.frequency.value=F.f[0]; v.pk1.Q.value=F.q[0]; v.pk1.gain.value=F.g[0]; v.pk2.frequency.value=F.f[1]; v.pk2.Q.value=F.q[1]; v.pk2.gain.value=F.g[1]; v.pk3.frequency.value=F.f[2]; v.pk3.Q.value=F.q[2]; v.pk3.gain.value=F.g[2];
}
function gdOf(d){ return 1.15/(1+Math.pow(d/13,1.25)); }   // the level against the distance to the camera: 1.05 at 2 m, 0.74 at 8 m, 0.50 at 16 m, 0.28 at 32 m, 0.14 at 64 m (a TV's microphones are wide: a bike 30 m down the track is still heard; audit 2026-12-27: it was 0.12 at 32 m and the crowd covered it)

/* ---- the shared pieces: noise (a mono and a stereo buffer) and three pulse waves ---- */
function mkExp(C,a,H){   // one combustion pulse per turn: e^(-a x) over the cycle (a saw with a hard attack and a fast fall); its cosine / sine series
  var re=new Float32Array(H+1), im=new Float32Array(H+1), n, k=(1-Math.exp(-2*Math.PI*a))/Math.PI, q;
  for(n=1;n<=H;n++){ q=a*a+n*n; re[n]=k*a/q; im[n]=k*n/q; }
  return C.createPeriodicWave(re,im);
}
function mkRound(C,d,H){ var re=new Float32Array(H+1), im=new Float32Array(H+1), n; for(n=1;n<=H;n++) re[n]=2*Math.sin(n*Math.PI*d)/(n*Math.PI); return C.createPeriodicWave(re,im); }
function mkNoise(C,ch,sec){ var n=Math.round(C.sampleRate*sec), b=C.createBuffer(ch,n,C.sampleRate), c, d, i, p, w; for(c=0;c<ch;c++){ d=b.getChannelData(c); p=0; for(i=0;i<n;i++){ w=Math.random()*2-1; p=0.55*w+0.45*p; d[i]=p*1.3; } } return b; }
function mkShape(d,g0){ var n=2049, c=new Float32Array(n), i, x; for(i=0;i<n;i++){ x=i/(n-1)*2-1; c[i]=Math.tanh(d*x)/(d*g0); } return c; }   // the signal comes in scaled by g0 (so its big pulses reach the curve's bend); slope 1/g0 at zero = unity overall, the ceiling 1/(d g0) rounds only the peaks
function res(C){ if(!RES||RES.C!==C) RES={C:C,noise:mkNoise(C,1,2),noiseS:mkNoise(C,2,3),wA:mkExp(C,1.7,100),wB:mkRound(C,0.30,40),wT:TYL.map(function(T){ return mkExp(C,T.a,100); }),shp:mkShape(SHP_D,SHP_G)}; return RES; }
function mkPeak(C,f,q,gdb){ var p=nd(C.createBiquadFilter()); p.type="peaking"; p.frequency.value=f; p.Q.value=q; p.gain.value=gdb; return p; }
function mkFilt(C,type,f,q){ var p=nd(C.createBiquadFilter()); p.type=type; p.frequency.value=f; p.Q.value=q; return p; }
function mkGain(C,v){ var p=nd(C.createGain()); p.gain.value=v; return p; }
function mkLoop(C,buf,off){ var s=nd(C.createBufferSource()); s.buffer=buf; s.loop=true; s.start(now(C),off); return s; }
function mkPan(C){ return typeof C.createStereoPanner==="function"?nd(C.createStereoPanner()):null; }

/* ---- a FULL voice: pulse A (the bark) + pulse B (the round body, a hair detuned) -> three exhaust resonances -> low-pass -> level;
   noise -> band-pass -> opened by every firing pulse (the crackle) -> level; jitter (low-passed noise on both pitches); tyre / dirt hiss; the limiter / rattle tremolo;
   all -> event envelope (a restart's coughs) -> pan -> master ---- */
function mkVoice(C,R,k){
  var v={k:k,ri:-1,rel:0,age:0,crank:0,fr:0,lp:0,bpf:0,gn:0,en:0,pn:0,ch:0,hs:0,am:0,tw:-1,
    o1:null,o2:null,gB:null,gm:null,pk1:null,pk2:null,pk3:null,lpN:null,sh:null,envN:null,ns:null,bpN:null,gAM:null,dAM:null,gnN:null,bpH:null,gH:null,lfo:null,dL:null,evN:null,pan:null,out:null};
  v.o1=nd(C.createOscillator()); v.o2=nd(C.createOscillator()); v.o1.setPeriodicWave(R.wA); v.o2.setPeriodicWave(R.wB); v.o1.frequency.value=20; v.o2.frequency.value=20.1; kr(v.o1.frequency); kr(v.o2.frequency);
  v.gB=mkGain(C,0.55); v.gm=mkGain(C,SHP_G);
  v.pk1=mkPeak(C,FORM4.f[0],FORM4.q[0],FORM4.g[0]); v.pk1.type="lowshelf"; v.pk2=mkPeak(C,FORM4.f[1],FORM4.q[1],FORM4.g[1]); v.pk3=mkPeak(C,FORM4.f[2],FORM4.q[2],FORM4.g[2]);
  v.lpN=mkFilt(C,"lowpass",2500,0.8); kr(v.lpN.frequency); v.sh=nd(C.createWaveShaper()); v.sh.curve=R.shp; v.envN=mkGain(C,0);
  v.ns=mkLoop(C,R.noise,Math.random()*1.5);
  v.bpN=mkFilt(C,"bandpass",1500,0.9); kr(v.bpN.frequency); v.gAM=mkGain(C,0.28); v.dAM=mkGain(C,0.75); v.gnN=mkGain(C,0);
  v.bpH=mkFilt(C,"bandpass",3200,0.55); v.gH=mkGain(C,0);
  v.lfo=nd(C.createOscillator()); v.lfo.type="square"; v.lfo.frequency.value=16+Math.random()*7; v.dL=mkGain(C,0);
  v.evN=mkGain(C,1);
  v.o1.connect(v.gm); v.o2.connect(v.gB); v.gB.connect(v.gm); v.gm.connect(v.pk1); v.pk1.connect(v.pk2); v.pk2.connect(v.pk3); v.pk3.connect(v.lpN); v.lpN.connect(v.sh); v.sh.connect(v.envN);
  v.o1.connect(v.dAM); v.dAM.connect(v.gAM.gain); v.ns.connect(v.bpN); v.bpN.connect(v.gAM); v.gAM.connect(v.gnN); v.gnN.connect(v.envN);
  v.ns.connect(v.bpH); v.bpH.connect(v.gH); v.gH.connect(v.evN);
  v.lfo.connect(v.dL); v.dL.connect(v.envN.gain);
  v.envN.connect(v.evN);
  v.pan=mkPan(C); if(v.pan){ kr(v.pan.pan); v.evN.connect(v.pan); v.pan.connect(master); v.out=v.pan; } else { v.evN.connect(master); v.out=v.evN; }
  var t=now(C); v.o1.start(t); v.o2.start(t); v.lfo.start(t);
  return v;
}
/* ---- a PACK voice: one pulse -> its level -> pan -> the pack's shared resonances ---- */
function mkMic(C,R,j,inp){
  var m={j:j,ri:-1,rel:0,age:0,fr:0,en:0,pn:0,o:null,gn:null,pan:null};
  m.o=nd(C.createOscillator()); m.o.setPeriodicWave((j&1)?R.wB:R.wA); m.o.frequency.value=30+j; kr(m.o.frequency);
  m.gn=mkGain(C,0); m.o.connect(m.gn); m.pan=mkPan(C); if(m.pan) kr(m.pan.pan);
  if(m.pan){ m.gn.connect(m.pan); m.pan.connect(inp); } else m.gn.connect(inp);
  m.o.start(now(C));
  return m;
}
function mkPack(C,R){
  var p={inp:null,p1:null,p2:null,p3:null,lp:null,out:null,rs:null,bpR:null,gR:null,lpv:0,gn:0,rf:0,rv:0,f1:0};
  p.inp=mkGain(C,1); p.p1=mkPeak(C,FORM4.f[0],FORM4.q[0],FORM4.g[0]); p.p1.type="lowshelf"; p.p2=mkPeak(C,FORM4.f[1],FORM4.q[1],FORM4.g[1]); p.p3=mkPeak(C,FORM4.f[2],FORM4.q[2],FORM4.g[2]);
  p.lp=mkFilt(C,"lowpass",3200,0.8); kr(p.lp.frequency); p.out=mkGain(C,1);
  p.inp.connect(p.p1); p.p1.connect(p.p2); p.p2.connect(p.p3); p.p3.connect(p.lp); p.lp.connect(p.out); p.out.connect(master);
  p.rs=mkLoop(C,R.noiseS,Math.random()*2); p.bpR=mkFilt(C,"bandpass",620,0.55); kr(p.bpR.frequency); p.gR=mkGain(C,0); p.rs.connect(p.bpR); p.bpR.connect(p.gR); p.gR.connect(p.out);
  return p;
}
/* ---- the room: a crowd roar, wind, and (stadium) the P.A. slap and a comb reverb ---- */
function mkAmb(C,R){
  var a={cs:null,bpC:null,gC:null,lpW:null,gW:null,cg:0,wg:0,cf:0};
  a.cs=mkLoop(C,R.noiseS,Math.random()*2); a.bpC=mkFilt(C,"bandpass",760,0.45); kr(a.bpC.frequency); a.gC=mkGain(C,0); a.lpW=mkFilt(C,"lowpass",300,0.5); a.gW=mkGain(C,0);
  a.cs.connect(a.bpC); a.bpC.connect(a.gC); a.gC.connect(master); a.cs.connect(a.lpW); a.lpW.connect(a.gW); a.gW.connect(master);
  return a;
}
function mkRev(C,n){
  var r={send:null,out:null,dS:null,lS:null,gS:null,combs:[],sd:0,fb:0,og:0},i,d,dm,fb,pn;
  r.send=mkGain(C,0.5); master.connect(r.send); r.out=mkGain(C,0); r.out.connect(outHP||bus);
  r.dS=nd(C.createDelay(0.5)); r.dS.delayTime.value=0.142; r.lS=mkFilt(C,"lowpass",2300,0.5); r.gS=mkGain(C,0.5);
  r.send.connect(r.dS); r.dS.connect(r.lS); r.lS.connect(r.gS); r.gS.connect(r.out);
  for(i=0;i<n;i++){
    d=nd(C.createDelay(0.2)); d.delayTime.value=COMB[i]; dm=mkFilt(C,"lowpass",2800-300*i,-3); fb=mkGain(C,0.7); pn=mkPan(C);   /* (Q -3 dB: a resonant low-pass in a feedback loop runs away: 0.84 with Q 0.5 grew 15x in 30 s in tests; 0.80 with Q -3 holds flat) */
    r.send.connect(d); d.connect(dm); dm.connect(fb); fb.connect(d);
    if(pn){ pn.pan.value=(i&1)?0.6:-0.6; dm.connect(pn); pn.connect(r.out); } else dm.connect(r.out);
    r.combs.push({d:d,dm:dm,fb:fb});
  }
  return r;
}
function tierOf(I){
  var t=TIERS[I.tier]||TIERS.balanced, h=g.document&&g.document.documentElement;
  if(I.lo||(h&&h.getAttribute("data-effects")==="reduced")) t=TIERS.lite;
  return t;
}
function build(I){
  var C=ctxOf(); if(!C) return false;
  var b=TEST&&TEST.bus?TEST.bus:(S.mix.bus("race")||S.mix.bus("sfx")); if(!b) return false;
  busName=TEST&&TEST.bus?"test":(S.mix.bus("race")?"race":"sfx");
  var R=res(C), k, T=tierOf(I);
  bus=b; NODES=0; K=T.K; M=T.M; RV=T.R; lastTier=I.tier||"";
  outHP=mkFilt(C,"highpass",70,0.7); outHP.connect(bus);   // the soft clip is lopsided (the pulses are): this takes out the small DC it leaves, below any note a TV plays
  master=nd(C.createGain()); master.gain.value=0; dip=mkGain(C,1); master.connect(dip); dip.connect(outHP);   /* (dip: the bikes step back for a moment at the gate's boom, fast; it is set by the boom alone) */
  voices=[]; for(k=0;k<K;k++) voices.push(mkVoice(C,R,k));
  pk=mkPack(C,R); mics=[]; for(k=0;k<M;k++) mics.push(mkMic(C,R,k,pk.inp));
  amb=mkAmb(C,R); rev=mkRev(C,RV);
  for(k=0;k<MAXN;k++){ vOf[k]=-1; mOf[k]=-1; crashed[k]=0; RS[k].seen=0; }
  built=true; mfLast=-1; baseNodes=NODES; evEnd.fill(0); lastVenue=-1; lastMix=""; swell=0; roarV=0; roarK=0; roarEnd=0; camSet=0; return true;
}
function killNodes(){
  var i, v, p=pk, m, list;
  for(i=0;i<voices.length;i++){ v=voices[i]; try{ v.o1.stop(); v.o2.stop(); v.ns.stop(); v.lfo.stop(); }catch(e){}
    [v.o1,v.o2,v.gB,v.gm,v.pk1,v.pk2,v.pk3,v.lpN,v.sh,v.envN,v.ns,v.bpN,v.gAM,v.dAM,v.gnN,v.bpH,v.gH,v.lfo,v.dL,v.evN,v.pan].forEach(function(n){ if(n){ try{ n.disconnect(); }catch(e){} } }); }
  for(i=0;i<mics.length;i++){ m=mics[i]; try{ m.o.stop(); }catch(e){} [m.o,m.gn,m.pan].forEach(function(n){ if(n){ try{ n.disconnect(); }catch(e){} } }); }
  if(p){ try{ p.rs.stop(); }catch(e){} [p.inp,p.p1,p.p2,p.p3,p.lp,p.out,p.rs,p.bpR,p.gR].forEach(function(n){ if(n){ try{ n.disconnect(); }catch(e){} } }); }
  if(amb){ try{ amb.cs.stop(); }catch(e){} [amb.cs,amb.bpC,amb.gC,amb.lpW,amb.gW].forEach(function(n){ if(n){ try{ n.disconnect(); }catch(e){} } }); }
  if(rev){ list=[rev.send,rev.out,rev.dS,rev.lS,rev.gS]; rev.combs.forEach(function(c){ list.push(c.d,c.dm,c.fb); }); list.forEach(function(n){ if(n){ try{ n.disconnect(); }catch(e){} } }); }
  if(master){ try{ master.disconnect(); }catch(e){} }
  if(dip){ try{ dip.disconnect(); }catch(e){} dip=null; }
  if(outHP){ try{ outHP.disconnect(); }catch(e){} outHP=null; }
  voices=[]; mics=[]; pk=null; amb=null; rev=null; master=null; built=false; active=false; NODES=0; baseNodes=0; evEnd.fill(0);
}
function dispose(){ if(dispT){ clearTimeout(dispT); dispT=0; } if(wd){ clearInterval(wd); wd=0; } killNodes(); lastRef=null; lastMode=""; lastN=-1; }
function stopNow(ms){
  if(!built) return;
  var C=ctxOf(), t=C?now(C):0;
  if(active&&C&&master){ try{ master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(0,t,0.05); if(rev){ rev.out.gain.cancelScheduledValues(t); rev.out.gain.setTargetAtTime(0,t,0.08); } }catch(e){} }
  active=false; mfLast=0; roarK=0; roarEnd=0; fdEnd=0; fdV=1; bdK=1; bdV=1;
  if(dispT){ clearTimeout(dispT); dispT=0; }
  if(!TEST||TEST.realtime) dispT=setTimeout(function(){ dispT=0; if(!active) dispose(); },ms||900);
}
function wake(I){
  var C=ctxOf(); if(!C) return false;
  if(!TEST&&C.state&&C.state!=="running") return false;
  if(volOf()<0.02) return false;
  var T=tierOf(I);
  if(built&&(lastTier!==(I.tier||"")||K!==T.K||M!==T.M)) dispose();
  if(dispT){ clearTimeout(dispT); dispT=0; }
  if(!built&&!build(I)) return false;
  active=true; acc=CTRL; assignT=0; lastMode=""; lastSubj=-2; mfLast=-1; launchT=99; gateT=0; finT=0; stallT=0; camSet=0; lastVenue=-1; lastMix="";
  if(!wd) wd=setInterval(function(){ if(active&&wall()-lastWall>1100) stopNow(); },300);   /* (a hitch of half a second in the picture does not take the engines away) */
  return true;
}

/* ---- the pitch: the speed through five gears. Up-shift: the revs fall, the power cuts for a moment and a flick; down-shift: a blip. ---- */
function gearRpm(r,sp,T){
  var G=T.GV, n=G.length-1, g=r.g>n?n:r.g, lo, hi, fr;
  while(g<n&&sp>G[g]+0.15){ g++; r.cut=T.cut; r.flick=1; }
  while(g>0&&sp<G[g-1]-1.5){ g--; r.rev=Math.max(r.rev,0.16); }
  r.g=g; lo=g?G[g-1]-1.5:0; hi=G[g]; fr=clamp((sp-lo)/(Math.min(hi,34)-lo),0,1);
  if(g===0) return sp<0.35?T.idle:T.g1[0]+(T.g1[1]-T.g1[0])*clamp(sp/G[0],0,1);
  return T.lo+(T.hi-T.lo)*fr;
}

/* ---- the one-shot sounds: made on the spot from a few nodes, counted against a cap, freed when they end ---- */
function evSlot(t,dur,hi){ var i, n=hi?evEnd.length:5; for(i=0;i<n;i++){ if(evEnd[i]<=t){ evEnd[i]=t+dur; return i; } } return -1; }
function evDest(C,lat,d,v){
  if(v&&v.out) return v.out;
  var p=typeof C.createStereoPanner==="function"?C.createStereoPanner():null; if(!p) return master;
  p.pan.value=clamp(lat/Math.max(4,d)*1.15,-0.9,0.9); p.connect(master); return p;
}
function evFree(list){ evDone++; list.forEach(function(n){ try{ n.disconnect(); }catch(e){} }); }
/* a landing: a falling triangle and a soft burst of low noise (the thump), a short mid knock (the suspension), through the voice's pan */
function thump(C,t,amp,lat,d,v){
  var slot, own=!(v&&v.out);
  if(amp<0.02) return; slot=evSlot(t,0.55); if(slot<0) return;
  var o=C.createOscillator(), og=C.createGain(), s=C.createBufferSource(), f=C.createBiquadFilter(), sg=C.createGain(), s2=C.createBufferSource(), f2=C.createBiquadFilter(), g2=C.createGain(), R=RES, dest=evDest(C,lat,d,v);
  o.type="triangle"; o.frequency.setValueAtTime(115,t); o.frequency.exponentialRampToValueAtTime(40,t+0.3);
  og.gain.setValueAtTime(0.0001,t); og.gain.linearRampToValueAtTime(amp,t+0.01); og.gain.setTargetAtTime(0,t+0.012,0.085);
  f.type="lowpass"; f.frequency.value=420; f.Q.value=0.7; s.buffer=R.noise;
  sg.gain.setValueAtTime(0.0001,t); sg.gain.linearRampToValueAtTime(amp*1.1,t+0.006); sg.gain.setTargetAtTime(0,t+0.008,0.05);
  f2.type="bandpass"; f2.frequency.value=1500; f2.Q.value=1.1; s2.buffer=R.noise;
  g2.gain.setValueAtTime(0.0001,t); g2.gain.linearRampToValueAtTime(amp*0.5,t+0.004); g2.gain.setTargetAtTime(0,t+0.006,0.028);
  o.connect(og); og.connect(dest); s.connect(f); f.connect(sg); sg.connect(dest); s2.connect(f2); f2.connect(g2); g2.connect(dest);
  var list=[o,og,s,f,sg,s2,f2,g2]; evN[slot]=list.length+(own&&dest!==master?1:0); if(own&&dest!==master) list.push(dest);
  o.start(t); o.stop(t+0.55); s.start(t,Math.random()*1.5); s.stop(t+0.4); s2.start(t,Math.random()*1.5); s2.stop(t+0.2);
  o.onended=function(){ evEnd[slot]=0; evFree(list); };
}
/* one backfire / decel pop: a short crack of noise (band-passed) and a low thud */
function pop(C,t,amp,lat,d,v,two){
  var slot, own=!(v&&v.out);
  if(amp<0.015) return; slot=evSlot(t,0.2); if(slot<0) return;
  var o=C.createOscillator(), og=C.createGain(), s=C.createBufferSource(), f=C.createBiquadFilter(), sg=C.createGain(), dest=evDest(C,lat,d,v), fc=(two?1500:900)*(0.75+0.5*Math.random());
  o.type="sine"; o.frequency.setValueAtTime(95,t); o.frequency.exponentialRampToValueAtTime(42,t+0.07);
  og.gain.setValueAtTime(0.0001,t); og.gain.linearRampToValueAtTime(amp*0.7,t+0.003); og.gain.setTargetAtTime(0,t+0.004,0.022);
  f.type="bandpass"; f.frequency.value=fc; f.Q.value=1.3; s.buffer=RES.noise;
  sg.gain.setValueAtTime(0.0001,t); sg.gain.linearRampToValueAtTime(amp,t+0.002); sg.gain.setTargetAtTime(0,t+0.003,0.014);
  o.connect(og); og.connect(dest); s.connect(f); f.connect(sg); sg.connect(dest);
  var list=[o,og,s,f,sg]; evN[slot]=list.length+(own&&dest!==master?1:0); if(own&&dest!==master) list.push(dest);
  o.start(t); o.stop(t+0.18); s.start(t,Math.random()*1.5); s.stop(t+0.15);
  o.onended=function(){ evEnd[slot]=0; evFree(list); };
}
/* a bike passing the lens: a band of noise that falls in pitch as it goes by */
function swoosh(C,t,amp,lat,d){
  var slot, own;
  if(amp<0.02) return; slot=evSlot(t,0.7); if(slot<0) return;
  var s=C.createBufferSource(), f=C.createBiquadFilter(), sg=C.createGain(), dest=evDest(C,lat,Math.max(d,4),null);
  s.buffer=RES.noise; f.type="bandpass"; f.Q.value=1.2; f.frequency.setValueAtTime(2600,t); f.frequency.exponentialRampToValueAtTime(650,t+0.55);
  sg.gain.setValueAtTime(0.0001,t); sg.gain.linearRampToValueAtTime(amp,t+0.07); sg.gain.setTargetAtTime(0,t+0.1,0.16);
  s.connect(f); f.connect(sg); sg.connect(dest);
  var list=[s,f,sg]; evN[slot]=list.length+(dest!==master?1:0); if(dest!==master) list.push(dest);
  s.start(t,Math.random()*1.5); s.stop(t+0.7);
  s.onended=function(){ evEnd[slot]=0; evFree(list); };
}
/* brief 100: THE KICK-START, in step with the picture. r3d-crash.js lays the strokes out on the hold's clock (st.crash.kick: tb[j] the lever's bottom, td[j] the drive's start, tf the engine fires, post how long the settling lasts; st.crash.t the clock now);
   every control update the events that fall in the next 0.15 s are scheduled on the audio clock at t + (event - now), so a clunk is heard the moment the boot hits the bottom. A stroke that does not catch: a heavy clunk and the engine turning over
   without firing (a dull chug); the last: the clunk, a bang, a stumble, an idle burble, two blips (then the voice's own idle takes over). The 2-stroke is higher and snappier, the 4-stroke deeper. */
var KSS=[], KLA=0.15;
function ksOf(i){ return KSS[i]||(KSS[i]={k:null,m:0,heard:0}); }
function kickHit(C,t,amp,lat,d,two,fire){
  var slot, own=true;
  if(amp<0.02) return false; slot=evSlot(t,0.5,1); if(slot<0) return false;
  var o=C.createOscillator(), og=C.createGain(), s=C.createBufferSource(), f=C.createBiquadFilter(), sg=C.createGain(), o2=C.createOscillator(), g2=C.createGain(), dest=evDest(C,lat,d,null);
  o.type="triangle"; o.frequency.setValueAtTime(two?170:135,t); o.frequency.exponentialRampToValueAtTime(52,t+0.07);
  og.gain.setValueAtTime(0.0001,t); og.gain.linearRampToValueAtTime(amp,t+0.004); og.gain.setTargetAtTime(0,t+0.006,0.04);
  f.type="bandpass"; f.frequency.value=two?2600:1900; f.Q.value=1.4; s.buffer=RES.noise; sg.gain.setValueAtTime(0.0001,t); sg.gain.linearRampToValueAtTime(amp*0.8,t+0.002); sg.gain.setTargetAtTime(0,t+0.003,0.012);
  o2.type="sine"; o2.frequency.setValueAtTime(two?96:68,t+0.02); o2.frequency.exponentialRampToValueAtTime(two?58:40,t+0.2); g2.gain.setValueAtTime(0.0001,t+0.02); g2.gain.linearRampToValueAtTime(amp*(fire?0.2:0.65),t+0.05); g2.gain.setTargetAtTime(0,t+0.07,0.05);
  o.connect(og); og.connect(dest); s.connect(f); f.connect(sg); sg.connect(dest); o2.connect(g2); g2.connect(dest);
  var list=[o,og,s,f,sg,o2,g2]; evN[slot]=list.length+(dest!==master?1:0); if(dest!==master) list.push(dest);
  o.start(t); o.stop(t+0.4); s.start(t,Math.random()*1.5); s.stop(t+0.2); o2.start(t+0.02); o2.stop(t+0.45);
  o.onended=function(){ evEnd[slot]=0; evFree(list); };
  return true;
}
/* a short rev of the engine (a blip of the throttle): a buzzing saw through a low-pass that rises and falls, the 2-stroke higher */
function kickBlip(C,t,amp,lat,d,two){
  var slot;
  if(amp<0.02) return false; slot=evSlot(t,0.3,1); if(slot<0) return false;
  var o=C.createOscillator(), og=C.createGain(), f=C.createBiquadFilter(), dest=evDest(C,lat,d,null), b=two?118:78;
  o.type="sawtooth"; o.frequency.setValueAtTime(b*0.7,t); o.frequency.linearRampToValueAtTime(b*2.1,t+0.07); o.frequency.linearRampToValueAtTime(b*0.8,t+0.2);
  f.type="lowpass"; f.frequency.setValueAtTime(500,t); f.frequency.linearRampToValueAtTime(two?2400:1500,t+0.07); f.frequency.linearRampToValueAtTime(450,t+0.2); f.Q.value=0.8;
  og.gain.setValueAtTime(0.0001,t); og.gain.linearRampToValueAtTime(amp,t+0.03); og.gain.linearRampToValueAtTime(amp*0.7,t+0.09); og.gain.setTargetAtTime(0,t+0.12,0.045);
  o.connect(f); f.connect(og); og.connect(dest);
  var list=[o,f,og]; evN[slot]=list.length+(dest!==master?1:0); if(dest!==master) list.push(dest);
  o.start(t); o.stop(t+0.3); o.onended=function(){ evEnd[slot]=0; evFree(list); };
  return true;
}
/* the idle after the catch (brief 100, fix round 1): the engine does not go quiet between the blips and the ride away. A low pulse train at the idle's firing rate (a four-stroke single about 11 a second, a two-stroke about 27) through a low-pass, a second voice an octave up,
   fading in over 0.15 s, held until the ride away (the rider's own voice takes over 0.3 to 0.5 s after the hold ends) and fading out over its last 0.45 s: no gap, no step. */
function kickIdle(C,t,dur,amp,lat,d,two){
  var slot;
  if(amp<0.015||dur<0.3) return false; slot=evSlot(t,dur+0.1,1); if(slot<0) return false;
  var o=C.createOscillator(), o2=C.createOscillator(), f=C.createBiquadFilter(), og=C.createGain(), g2=C.createGain(), dest=evDest(C,lat,d,null), fr=two?27:11.4, lf=C.createOscillator(), lg=C.createGain();
  o.type="sawtooth"; o.frequency.setValueAtTime(fr,t); o2.type="square"; o2.frequency.setValueAtTime(fr*2.02,t); g2.gain.value=0.35;
  lf.type="sine"; lf.frequency.value=3.1; lg.gain.value=fr*0.035; lf.connect(lg); lg.connect(o.frequency);   /* (the lumpy single: the pitch wanders a little) */
  f.type="lowpass"; f.frequency.setValueAtTime(two?1100:560,t); f.Q.value=0.9;
  og.gain.setValueAtTime(0.0001,t); og.gain.linearRampToValueAtTime(amp,t+0.15); og.gain.setValueAtTime(amp,t+Math.max(0.16,dur-0.45)); og.gain.linearRampToValueAtTime(0.0001,t+dur);
  o.connect(f); o2.connect(g2); g2.connect(f); f.connect(og); og.connect(dest);
  var list=[o,o2,f,og,g2,lf,lg]; evN[slot]=list.length+(dest!==master?1:0); if(dest!==master) list.push(dest);
  o.start(t); o.stop(t+dur+0.05); o2.start(t); o2.stop(t+dur+0.05); lf.start(t); lf.stop(t+dur+0.05); o.onended=function(){ evEnd[slot]=0; evFree(list); };
  return true;
}
function kickSound(C,t,i,s,d,lat,eK,subj,P2){
  var K=ksOf(i), c=s.crash, kk=c.kick, ct=c.t, n=kk.n, j, two=RS[i].two, g=Math.min(1,gdOf(d)*(i===subj?1.5:1))*eK, pp=Math.max(0.2,(kk.post||0.5)-0.03), ta, e, hit=false;
  if(K.k!==kk){ K.k=kk; K.m=0; }
  if(g<0.03) return;
  for(j=0;j<n;j++){
    e=kk.tb[j]; if(!(K.m&(1<<j))&&e<=ct+KLA){ K.m|=1<<j; if(e>ct-0.06){ ta=t+Math.max(0,e-ct); hit=kickHit(C,ta,AMP.thump*1.05*g,lat,d,two,j===n-1)||hit; if(TEST&&TEST.klog) TEST.klog({i:i,ev:"stroke"+j,e:e,ct:ct,ta:ta,t:t}); } }
  }
  e=kk.tf;
  if(!(K.m&(1<<4))&&e<=ct+KLA){ K.m|=1<<4; if(e>ct-0.06){ ta=t+Math.max(0,e-ct); pop(C,ta,AMP.pop*1.1*g,lat,d,null,two); hit=true; if(TEST&&TEST.klog) TEST.klog({i:i,ev:"fire",e:e,ct:ct,ta:ta,t:t}); } }
  e=kk.tf+0.09; if(!(K.m&(1<<5))&&e<=ct+KLA){ K.m|=1<<5; if(e>ct-0.06){ pop(C,t+Math.max(0,e-ct),AMP.pop*0.6*g,lat,d,null,two); hit=true; } }   // the stumble
  e=kk.tf+0.12; if(!(K.m&(1<<6))&&e<=ct+KLA){ K.m|=1<<6; if(e>ct-0.06) pop(C,t+Math.max(0,e-ct),AMP.pop*0.3*g,lat,d,null,two); }   // the lever springs back
  e=kk.tf+0.19; if(!(K.m&(1<<7))&&e<=ct+KLA){ K.m|=1<<7; if(e>ct-0.06){ pop(C,t+Math.max(0,e-ct),AMP.pop*0.4*g,lat,d,null,two); hit=true; } }
  e=kk.tf+0.16*pp; if(!(K.m&(1<<8))&&e<=ct+KLA){ K.m|=1<<8; if(e>ct-0.06){ ta=t+Math.max(0,e-ct); hit=kickBlip(C,ta,AMP.thump*0.55*g,lat,d,two)||hit; if(TEST&&TEST.klog) TEST.klog({i:i,ev:"blip1",e:e,ct:ct,ta:ta,t:t}); } }
  e=kk.tf+0.34*pp; if(!(K.m&(1<<9))&&e<=ct+KLA){ K.m|=1<<9; if(e>ct-0.06){ ta=t+Math.max(0,e-ct); hit=kickBlip(C,ta,AMP.thump*0.65*g,lat,d,two)||hit; if(TEST&&TEST.klog) TEST.klog({i:i,ev:"blip2",e:e,ct:ct,ta:ta,t:t}); } }
  e=kk.tf+0.2; if(!(K.m&(1<<10))&&e<=ct+KLA&&kk.end){ K.m|=1<<10; ta=t+Math.max(0,e-ct); var dI=Math.max(0.4,kk.end-e)+0.5; if(e>ct-0.06) hit=kickIdle(C,ta,dI,AMP.thump*0.30*g,lat,d,two)||hit; else if(kk.end+0.3>ct){ dI=Math.max(0.4,kk.end-ct)+0.5; hit=kickIdle(C,t,dI,AMP.thump*0.30*g,lat,d,two)||hit; } if(TEST&&TEST.klog) TEST.klog({i:i,ev:"idle",e:e,ct:ct,ta:ta,t:t}); }   // the idle: from 0.2 s after the catch to the ride away (and a little over: the rider's own voice takes over)
  if(hit) K.heard=1;
}
/* a kick-start: three coughs, then it catches (the event envelope on the voice) */
function crankUp(v,t){
  var p=v.evN.gain; try{ p.cancelScheduledValues(t); p.setValueAtTime(0,t); p.linearRampToValueAtTime(0.9,t+0.04); p.linearRampToValueAtTime(0.1,t+0.12); p.linearRampToValueAtTime(0.85,t+0.2);
    p.linearRampToValueAtTime(0.15,t+0.29); p.linearRampToValueAtTime(0.95,t+0.38); p.linearRampToValueAtTime(1,t+0.55); }catch(e){}
  v.crank=0.55; RS[v.ri].rpm=900;
}

/* ---- one rider's engine state, every control update: the revs, the load, the shifts, the blips, the pops, the pass ---- */
function riderStep(i,s,d,dtc,t,F){
  var r=RS[i], T=r.ty, gate=F.gate, air=!!s.air&&!gate, thr=s.throttle||0, acc2=s.acc||0, sp, load, rpmT, C=F.C, dd, dop;
  if(!r.seen){ r.seen=1; r.g=0; r.rpm=T.idle; r.cut=0; r.rev=0; r.bog=0; r.air=0; r.blip=2+Math.random()*7; r.thr=thr; r.thrS=thr; r.pops=0; r.popT=0; r.popCool=0; r.prevD=-1; r.pdd=0; r.dop=1; r.gasp=0; r.flick=0;
    r.pm=0.95+0.1*((i*0.6180339)%1); r.lpm=0.9+0.2*((i*0.4142+0.3)%1); }
  r.two=T.two;
  sp=F.stalled?0:((s.gate||gate)?0:s.v);
  load=clamp(0.3+0.7*thr-0.07*Math.max(0,-acc2),0.08,1);
  r.thrS+=(thr-r.thrS)*(1-Math.exp(-dtc/0.30));
  if(r.gasp>0) r.gasp-=dtc;
  if(gate){
    rpmT=T.idle+120*Math.sin(t*2.3+i)+70*Math.sin(t*5.1+i*2); load=0.18; r.blip-=dtc;
    if(F.rev>0){   /* brief 91: THE REV: every engine goes up to the limiter and holds there to the drop, each rider starting within 0.3 s of the others (the same stagger and shape as the drawn crouch, race3d.js revK) */
      var tt=F.revSec-((i*0.6180339+0.37)%1)*0.3, xr=tt<=0?0:sstep(tt/(0.62*F.revL)); r.rv=xr; r.rev=0; r.blip=3; r.gasp=0;
      rpmT=T.idle+(T.red+300-T.idle)*xr+150*xr*Math.sin(t*37+i*3); load=0.18+0.8*xr; }
    else r.rv=0;
    if(F.rev<=0&&r.blip<=0){ r.rev=0.35+(0.3+0.9*F.tens)*Math.random(); r.blip=(4+Math.random()*8)*(1-F.tens)+(0.7+Math.random()*1.8)*F.tens; r.gasp=0.2; }
    if(F.rev<=0&&r.rev>0){ rpmT=T.lo*0.85+F.tens*0.83*(T.hi-T.lo)*Math.min(1,r.rev/0.5)+0.37*(T.hi-T.lo)*Math.sin(t*9+i); load=0.8; }
  } else { r.rv=0; rpmT=gearRpm(r,sp,T); if(sp<0.35&&!air){ load=0.2; rpmT=T.idle+110*Math.sin(t*2.1+i); }
    if(s.home&&!air){ rpmT=T.idle-100+290*Math.min(sp,14)+900*clamp(acc2/2.2,0,1)+90*Math.sin(t*2.6+i*1.9); load=0.15+0.20*thr+0.16*clamp(acc2/2.2,0,1); r.cut=0; r.flick=0; r.blip-=dtc; if(r.blip<=0){ r.blip=3.5+Math.random()*8; r.rev=0.22+0.16*Math.random(); } } }   // number 13: he rolls home: the gas nearly shut, low revs, a short blip now and then
  if(!gate) rpmT*=1+0.012*Math.sin(t*3.1+i*1.7)+0.008*Math.sin(t*7.3+i*0.9);
  if(F.launch){ rpmT=Math.max(rpmT,T.hi*(0.91-0.026*launchT)); load=1; }
  if(air){ r.air+=dtc; if(r.air<0.14){ load=0.04; rpmT=rpmT*0.84; } else { rpmT=Math.min(T.red+300,rpmT+T.airUp); load=0.9; } } else r.air=0;
  if(s.slip>0.3&&!air&&!gate) rpmT+=600*(s.slip-0.3);   // wheelspin: the revs flare
  if(r.land>1.4){
    r.bog=0.34; r.rpm*=0.7;
    var gd0=gdOf(d); if(d<150) thump(C,t,AMP.thump*clamp((r.land-1.2)/7,0,1)*Math.max(gd0,i===F.subj?0.4:0)*F.eK,gLat,d,vOf[i]>=0?voices[vOf[i]]:null);
    if(gd0>0.08&&r.land>3) swell=Math.min(1,swell+0.1*clamp(r.land/8,0,1)*(gd0+0.3));
  }
  r.land=0;
  if(r.bog>0){ r.bog-=dtc; rpmT*=0.6+0.4*(1-r.bog/0.34); load=Math.max(load,0.8); }
  if(s.sand>0.3&&!air&&!gate&&sp>2){ rpmT*=1-0.1*s.sand; load=Math.max(load,0.85); }   // deep sand: the engine lugs
  if(r.rev>0){ r.rev-=dtc; rpmT+=1500*Math.min(1,r.rev/0.1); }
  r.lim=0; if(rpmT>T.red-200&&(air||F.launch||gate)){ rpmT=T.red-200+(((tick+i)&1)?600:-200); r.lim=1;   /* (each rider's limiter bounces on its own beat: not every bike in step) */ }
  if(F.fin&&!F.home) rpmT=Math.max(T.idle,rpmT*0.7);
  r.rpm+=(rpmT-r.rpm)*(1-Math.exp(-dtc/(rpmT>r.rpm?T.rise:T.fall)));
  r.load=load; r.sp=sp; if(r.cut>0) r.cut-=dtc;
  /* the decel burble: the throttle shuts at speed with the revs up (a corner entry): three to seven pops; the 2-stroke cracks higher */
  if(r.popCool>0) r.popCool-=dtc;
  if(!gate&&!air&&(!F.fin||F.home&&!s.home)&&r.pops<=0&&r.popCool<=0&&r.thrS>0.55&&thr<0.18&&r.rpm>T.popRpm&&sp>7){ r.pops=T.popN+((Math.random()*4)|0); r.popT=0.03+Math.random()*0.05; r.popCool=1.3; }
  if(r.pops>0){ r.popT-=dtc;
    if(r.popT<=0){ var gdp=gdOf(d)*(i===F.subj?1.5:1); if(gdp>0.1) pop(C,t,AMP.pop*T.pa*Math.min(1,gdp)*(0.55+0.45*Math.random())*F.eK,gLat,d,vOf[i]>=0?voices[vOf[i]]:null,r.two); r.pops--; r.popT=0.06+Math.random()*0.14; } }
  /* the upshift flick: a small crack on the hard shifts */
  if(r.flick>0){ r.flick=0; if(load>0.7&&!gate&&r.rpm>T.lo){ var gdf=gdOf(d)*(i===F.subj?1.4:1); if(gdf>0.14) pop(C,t,AMP.pop*0.35*Math.min(1,gdf)*F.eK,gLat,d,vOf[i]>=0?voices[vOf[i]]:null,r.two); } }
  /* Doppler from the distance's rate of change; a swoosh at the closest point of a bike that rushes by */
  dd=r.prevD>=0?(d-r.prevD)/dtc:0; r.prevD=d; if(dd>70||dd<-70) dd=0;
  dop=clamp(343/(343+clamp(dd,-34,34)),0.91,1.09); r.dop+=(dop-r.dop)*0.55;
  if(r.pdd<-5&&dd>-1&&d<10&&!gate){ swoosh(C,t,AMP.swoosh*clamp(-r.pdd/26,0.15,1)*clamp(1.25-d/8,0.1,1)*F.eK,gLat,d); swell=Math.min(1,swell+0.12*clamp(1.2-d/10,0,1)); }
  r.pdd=dd;
}

/* ---- the replay's riders (r3d-cams.js liteApply calls E.rpFeed once per rider and frame): in a slow-motion replay the picture shows the ring's riders, not the live ones, so the engines play THEM
   (where the replay's riders are, how fast they went, in the air or not), slowed down with the picture: the pitch falls with the playback rate (0.7, then 0.4 for the decisive second), the sound is darker ---- */
var RP={fed:0,rate:1,n:0,st:[]};
for(i0=0;i0<MAXN;i0++) RP.st.push({visible:false,x:0,y:0,z:0,v:0,acc:0,throttle:0.8,slip:0,roost:0,sand:0,gate:false,air:false,landed:false,impact:0,whoop:0,crash:null,home:false,t:-1e9,fa:false});
E.rpFeed=function(i,x,y,z,v,air,down,rate){
  var s, w, dt, a;
  if(i<0||i>=MAXN) return;
  s=RP.st[i]; w=wall(); dt=(w-s.t)/1000;
  if(down){ s.visible=false; s.t=w; s.fa=false; return; }
  if(dt>0.012&&dt<0.4){ a=clamp((v-s.v)/dt,-9,9); s.acc+=(a-s.acc)*0.4; } else s.acc=0;
  s.v=dt<0.4?s.v+(v-s.v)*0.6:v; s.x=x; s.y=y; s.z=z; s.air=!!air; s.landed=s.fa&&!air; s.impact=s.landed?4:0; s.fa=!!air;
  s.throttle=s.acc<-1.2?0.08:(s.acc>0.6?1:0.78); s.whoop=0; s.slip=s.acc>2.5?0.45:0; s.roost=s.slip;
  s.t=w; s.visible=true; RP.fed=w; RP.rate=rate>0?rate:0.7; if(i>=RP.n) RP.n=i+1;
};

/* ---- the control update, every 45 ms ---- */
function ctrl(I,dtc){
  var C=ctxOf(), t=now(C), N=Math.min(I.n|0,MAXN), st=I.st, cam=I.cam, i, k, j, v, m, s, r, d, dx, dy, dz, q=cam.quaternion, p=cam.position;
  var rep=!!I.replay&&wall()-RP.fed<600;   /* a slow-motion replay whose riders r3d-cams.js feeds: the engines play the replay's riders */
  lastRep=rep?1:0;
  if(rep){ st=RP.st; N=RP.n; for(i=0;i<N;i++) RP.st[i].visible=RP.st[i].visible&&wall()-RP.st[i].t<300; }
  var qx=q.x,qy=q.y,qz=q.z,qw=q.w;
  C0.x=p.x; C0.y=p.y; C0.z=p.z; C0.rx=1-2*(qy*qy+qz*qz); C0.ry=2*(qx*qy+qw*qz); C0.rz=2*(qx*qz-qw*qy); C0.fx=-2*(qx*qz+qw*qy); C0.fy=-2*(qy*qz-qw*qx); C0.fz=-(1-2*(qx*qx+qy*qy));
  var mode=I.mode, gate=mode==="gate"&&!rep, fin=!!I.finished&&!rep, subj=I.subj, yr=I.year|0, stad=I.venue!=="outdoor";
  var P2=yr>0?(yr<=2001?1:yr<=2003?0.5:0):0;
  if(I.cls!==lastCls){ lastCls=I.cls; ccN=parseInt(lastCls,10)||0; }   /* the class: a 125 is a two-stroke up to 2008, screams higher; a 500 two-stroke is deeper; a 250 four-stroke revs higher than a 450 */
  if(ccN>0&&ccN<=125&&yr>0&&yr<=2008) P2=1;
  /* the moment of the drop and of the flag; the camera's own speed (wind) */
  if(gate){ if(lastMode!=="gate") gateT=0; gateT+=dtc; launchT=99; finT=0; stallT=0; }
  else { if(lastMode==="gate") launchT=0; else if(launchT<90) launchT+=dtc; }
  lastMode=mode;
  if(fin) finT+=dtc; else finT=0;
  if(!gate&&!fin){ if(I.clock>0.0004||rep) stallT=0; else stallT+=dtc; }
  var launch=launchT<2.1&&!fin, stalled=stallT>0.6, eK=fin?clamp(1-(finT-0.6)/3.4,I.home?0.6:0,1):1, tens=gate?clamp((gateT-2.5)/9,0,1):0;
  /* brief 84 (the CEO: "When the riders fall, the announcers voice should be amplifier"): under the call of a fall the engines step back (E.fallDuck: 0.1 s down, 0.7 s back up), on top of the mixer's own duck;
     the crowd does not: its gasp and its swell come through. Every engine level is a multiple of eK, so nothing else has to know. */
  { if(spT<1&&wall()-spAt>15000) spT=1;   /* (a duck that never got its end: 15 s at most) */
    var fdT=wall()<fdEnd?fdK:1; fdV+=(fdT-fdV)*(1-Math.exp(-dtc/(fdT<fdV?0.10:0.70))); if(fdT===1&&fdV>0.995) fdV=1; spV+=(spT-spV)*(1-Math.exp(-dtc/(spT<spV?0.12:0.55))); if(spT===1&&spV>0.995) spV=1; eK*=Math.min(fdV,spV); bdV+=(bdK-bdV)*(1-Math.exp(-dtc/0.35)); if(bdK===1&&bdV>0.995) bdV=1; eK*=bdV; }   /* (the call of a fall and a spoken line step the bikes back: the deeper of the two, not both) */
  if(camSet){ dx=p.x-camX; dy=p.y-camY; dz=p.z-camZ; camSp+=(Math.sqrt(dx*dx+dy*dy+dz*dz)/dtc-camSp)*0.2; if(camSp>60) camSp=60; } else { camSp=0; camSet=1; }
  camX=p.x; camY=p.y; camZ=p.z;
  /* what the whole mix does: the Effects volume, the gate's long wait, a paused clock, a replay */
  var mf=volOf()*(I.replay&&!rep?0:1)*(rep?0.9:1)*(stalled?0:1)*(gate&&!(I.rev>0)?(gateT<8?1:Math.max(0.4,1-(gateT-8)/14)):1);
  if(Math.abs(mf-mfLast)>0.01){ mfLast=mf; try{ master.gain.setTargetAtTime(AMP.master*mf,t,0.14); }catch(e){} }
  if(launchT<dtc*1.2&&launch) swell=1;
  if(fin&&finT<dtc*1.2) swell=1;
  swell*=Math.exp(-dtc/2.4);
  /* the roar: the crowd answers a BIG / HUGE call (E.roar). It rises under the shout (0.15 s), holds for the line, and falls away after (0.8 s); the crowd's own gain glides with it (setTargetAtTime), so nothing steps. No node is added: it only moves the crowd's level and band. */
  var rt=(roarK>0&&wall()<roarEnd)?roarK:0;
  roarV+=(rt-roarV)*(1-Math.exp(-dtc/(rt>roarV?0.15:0.8))); if(rt===0&&roarV<0.003) roarV=0;
  var F=I._F||(I._F={});   // (the frame's flags, one object kept on the caller's: nothing allocated per update)
  F.C=C; F.gate=gate; F.launch=launch&&!rep; F.fin=fin; F.home=!!I.home; F.stalled=stalled; F.replay=rep; F.rt=rep?Math.pow(RP.rate>0.2?RP.rate:0.7,0.6):1;   /* (the pitch falls with the picture's slowing, but less than the picture: x 0.8 at 0.7 speed, x 0.58 at 0.4: a growl, still a note a TV plays) */ F.c2=ccN>0&&ccN<=125?1.3:(ccN>=500?0.8:1); F.c4=ccN>0&&ccN<=250?1.2:1; F.P2=P2; F.tens=tens; F.eK=eK; F.rev=gate?(I.rev||0):0; F.revSec=I.revSec||0; F.revL=I.revLen||2.2; F.subj=subj;
  /* riders: distance to the camera, crashes, the pack */
  var near=0, vsum=0, any=0, ri;
  for(i=0;i<N;i++){
    tyBind(i,I,P2); s=st[i]; if(!s||!s.visible){ score[i]=1e9; dist[i]=1e9; if(crashed[i]) crashed[i]=0; RS[i].seen=0; continue; }
    dx=s.x-C0.x; dy=s.y-C0.y; dz=s.z-C0.z; d=Math.sqrt(dx*dx+dy*dy+dz*dz); dist[i]=d;
    if(s.crash){ crashed[i]=1; score[i]=1e9; RS[i].seen=0; if(s.crash.kick&&!gate&&!I.replay&&dist[i]<150){ dx=s.x-C0.x; dy=s.y-C0.y; dz=s.z-C0.z; kickSound(C,t,i,s,dist[i],dx*C0.rx+dy*C0.ry+dz*C0.rz,eK,subj,P2); } continue; }
    score[i]=i===subj?d-1000:((vOf[i]>=0||mOf[i]>=0)?d*0.7:d); any++;
  }
  /* who has a voice (every 0.3 s, or when the one the camera follows changes): the nearest K a full voice, the next M a pack voice */
  assignT+=dtc;
  var assigned=false;
  if(assignT>=ASSIGN||subj!==lastSubj||st!==lastRef||N!==lastN){ assigned=true;
    if(st!==lastRef){ for(i=0;i<MAXN;i++){ RS[i].seen=0; vOf[i]=-1; mOf[i]=-1; } for(k=0;k<K;k++){ if(voices[k].ri>=0){ voices[k].ri=-1; voices[k].rel=0.22; } } for(k=0;k<M;k++){ if(mics[k].ri>=0){ mics[k].ri=-1; mics[k].rel=0.22; } } }
    assignT=0; lastSubj=subj; lastRef=st; lastN=N;   /* (second look: a voice just let go is taken again in the same pass, and a new one starts at 0.16 s of its ramp: after every camera cut all three full voices used to wait for the next pass, 0.3 s of no bike at all, even with a rider 3 m from the lens) */
    for(i=0;i<N;i++) taken[i]=0;
    var ns=0, best, bi, want=K+M;
    for(k=0;k<want;k++){ bi=-1; best=150; for(i=0;i<N;i++){ if(taken[i]) continue; var sc=score[i]; if(sc<best&&dist[i]<150){ best=sc; bi=i; } } if(bi<0) break; taken[bi]=1; sel[ns++]=bi; }
    for(i=0;i<N;i++) taken[i]=0;
    for(k=0;k<ns;k++) taken[sel[k]]=k<K?1:2;
    for(k=0;k<K;k++){ v=voices[k]; if(v.ri>=0&&taken[v.ri]!==1){ vOf[v.ri]=-1; v.ri=-1; v.rel=0.22; } }
    for(k=0;k<M;k++){ m=mics[k]; if(m.ri>=0&&taken[m.ri]!==2){ mOf[m.ri]=-1; m.ri=-1; m.rel=0.22; } }
    for(j=0;j<ns;j++){ i=sel[j];
      if(j<K){ if(vOf[i]>=0) continue; if(mOf[i]>=0){ mics[mOf[i]].ri=-1; mics[mOf[i]].rel=0.22; mOf[i]=-1; }
        for(k=0;k<K;k++){ v=voices[k]; if(v.ri<0){ v.ri=i; vOf[i]=k; v.age=0.16; v.crank=0; applyForm(v,RS[i].ty);
          try{ v.evN.gain.cancelScheduledValues(t); v.evN.gain.setValueAtTime(1,t); }catch(e){} break; } } }
      else { if(mOf[i]>=0||vOf[i]>=0) continue;
        for(k=0;k<M;k++){ m=mics[k]; if(m.ri<0){ m.ri=i; mOf[i]=k; m.age=0.16; crashed[i]=0; try{ m.o.setPeriodicWave((k&1)?RES.wB:RES.wT[RS[i].ty.id]); }catch(e){} break; } } }
    }
  }
  /* each rider's engine state (the ones near enough to count) */
  for(i=0;i<N;i++){
    if(score[i]>=1e8||dist[i]>=150) continue; s=st[i]; d=dist[i];
    dx=s.x-C0.x; dy=s.y-C0.y; dz=s.z-C0.z; gLat=dx*C0.rx+dy*C0.ry+dz*C0.rz; gFwd=dx*C0.fx+dy*C0.fy+dz*C0.fz;
    riderStep(i,s,d,dtc,t,F);
  }
  /* the venue and the era (rare changes): the room and the exhaust resonances */
  if(lastVenue!==(stad?1:0)){ lastVenue=stad?1:0; setRoom(stad,t); }
  if(assigned) setPackForm(t);
  /* the full voices */
  var tk=(tick++)&1, sumA=0, farS=0, farW=0;
  for(k=0;k<K;k++){
    v=voices[k];
    if(v.rel>0) v.rel-=dtc;
    if(v.ri<0){ if(v.en>0.0005){ setP(v.envN.gain,v,"en",0,0.07,t,0.0004); setP(v.gnN.gain,v,"gn",0,0.07,t,0.0004); setP(v.gH.gain,v,"hs",0,0.07,t,0.0003); setP(v.dL.gain,v,"ch",0,0.07,t,0.0003); } continue; }
    s=st[v.ri]; r=RS[v.ri];
    if(!s||!s.visible||s.crash||!r.seen){   // a crash or a rider gone: the engine cuts (it winds down and goes), the voice is let go next time round
      r.rpm*=0.55; setP(v.envN.gain,v,"en",0,0.05,t,0.0004); setP(v.gnN.gain,v,"gn",0,0.05,t,0.0004); setP(v.gH.gain,v,"hs",0,0.05,t,0.0003); setP(v.dL.gain,v,"ch",0,0.05,t,0.0003);
      var f0=Math.max(8,r.rpm/120*r.pm); setP(v.o1.frequency,v,"fr",f0,0.05,t,f0*0.01); v.o2.frequency.setTargetAtTime(f0*1.006,t,0.05);
      continue; }
    if(crashed[v.ri]){ crashed[v.ri]=0; if(ksOf(v.ri).heard){ ksOf(v.ri).heard=0; v.crank=0; RS[v.ri].rpm=1000; v.age=Math.max(v.age,0.3); try{ v.evN.gain.cancelScheduledValues(t); v.evN.gain.setValueAtTime(1,t); }catch(e){} } else { crankUp(v,t); v.age=Math.max(v.age,0.3); } }   /* (brief 100: a kick-start that was heard already ran the engine up: no second three coughs) */
    d=dist[v.ri]; dx=s.x-C0.x; dy=s.y-C0.y; dz=s.z-C0.z;
    var lat=dx*C0.rx+dy*C0.ry+dz*C0.rz, fwd=dx*C0.fx+dy*C0.fy+dz*C0.fz, isS=v.ri===subj, load=r.load, air=!!s.air&&!gate;
    var gd=gdOf(d); if(isS) gd=Math.max(gd,0.5/(1+(d/28)*(d/28))); if(gate) gd=Math.max(gd,0.3);   /* (at the gate the camera is far from the line-up: the idling still reaches the ear) */
    v.age+=dtc; var ramp=clamp(v.age/0.28,0,1); if(v.crank>0) v.crank-=dtc;
    var T=r.ty, two=T.two, rpmE=r.rpm, rn=clamp((rpmE-T.idle)/(T.red-T.idle),0,1.1), hit=two?sstep((rpmE-T.pipe)/T.pw):0;
    var far=1-0.7*clamp(d/150,0,1), behind=fwd<0?0.8:1, sc=0.86+0.34*rn;
    var f=Math.max(8,rpmE/(two?60:120)*r.pm*r.dop*F.rt);   /* (the real firing note: a two-stroke fires once a turn, a four-stroke once in two) */
    var envT=AMP.voice*gd*(T.off+(1-T.off)*load)*(r.cut>0?0.45:1)*(r.bog>0?0.75:1)*ramp*(v.crank>0.3?0.9:1)*(launch?2.0:1)*(gate&&!(F.rev>0)?GIDLE:1)*(1+0.6*(r.rv||0))*(1+0.25*hit)*T.lv*eK;
    var lpf=(1900+5000*Math.pow(rn,1.2))*(0.55+0.45*load)*far*behind*r.lpm*T.br*(0.55+0.45*F.rt);
    var bpf=1100+2500*rn+T.bo, gnT=AMP.noise*load*gd*ramp*(0.5+rn)*(r.gasp>0?2.1:1)*T.nz*(gate&&!(F.rev>0)?GIDLE:1)*eK;
    var rough=clamp(0.2+0.55*(1-rn)*(1-0.5*load)+(r.bog>0?0.35:0)+(two?T.rg*(1-hit):0),0,1.4);
    r.jt=r.jt*0.6+(Math.random()*2-1)*rough*0.02; f*=1+r.jt;   // the lumpy single: the pitch wanders a little (a random walk about 5 Hz wide, up to 1.5 percent)
    var lim=r.lim?0.5:((s.whoop>0.3&&!air)?0.22:(r.bog>0?0.14:0));
    var hsT=AMP.hiss*gd*clamp(r.sp/22,0,1)*(air?0.1:1)*(0.35+0.65*Math.max(s.slip||0,s.roost||0))*(gate?0:1)*eK;
    setP(v.o1.frequency,v,"fr",f,0.035,t,f*0.004); v.o2.frequency.setTargetAtTime(f*1.0045,t,0.035);
    setP(v.lpN.frequency,v,"lp",lpf,0.06,t,lpf*0.03); setP(v.bpN.frequency,v,"bpf",bpf,0.08,t,bpf*0.04);
    setP(v.gnN.gain,v,"gn",gnT,0.05,t,0.0006); setP(v.envN.gain,v,"en",envT,0.04,t,0.0005);
    setP(v.dL.gain,v,"ch",envT*lim,0.04,t,0.0005); setP(v.gH.gain,v,"hs",hsT,0.05,t,0.0003);
    setP(v.dAM.gain,v,"am",0.35+0.5*load,0.1,t,0.03);
    if(v.pan) setP(v.pan.pan,v,"pn",clamp(lat/Math.max(4,d)*1.15,-0.9,0.9),0.06,t,0.02);
    sumA+=envT;
  }
  /* the pack voices: one pulse each, level and pitch from the rider */
  var micA=0, micRn=0;
  for(j=0;j<M;j++){
    m=mics[j]; if(m.rel>0) m.rel-=dtc;
    if(m.ri<0){ if(m.en>0.0004) setP(m.gn.gain,m,"en",0,0.07,t,0.0003); continue; }
    s=st[m.ri]; r=RS[m.ri];
    if(!s||!s.visible||s.crash||!r.seen){ setP(m.gn.gain,m,"en",0,0.05,t,0.0003); continue; }
    d=dist[m.ri]; m.age+=dtc;
    var gm=gate?Math.max(gdOf(d),0.2):gdOf(d), rpmM=r.rpm, fm=Math.max(8,rpmM/(r.two?60:120)*r.pm*r.dop*F.rt);
    var lvm=AMP.mic*gm*(0.35+0.65*r.load)*(r.cut>0?0.5:1)*clamp(m.age/0.3,0,1)*(launch?1.9:1)*(gate&&!(F.rev>0)?GIDLE:1)*(1+0.6*(r.rv||0))*r.ty.lv*eK;
    setP(m.o.frequency,m,"fr",fm,0.05,t,fm*0.006); setP(m.gn.gain,m,"en",lvm,0.05,t,0.0003);
    if(m.pan&&(tick&1)===(j&1)){ dx=s.x-C0.x; dy=s.y-C0.y; dz=s.z-C0.z; setP(m.pan.pan,m,"pn",clamp((dx*C0.rx+dy*C0.ry+dz*C0.rz)/Math.max(4,d)*1.15,-0.9,0.9),0.08,t,0.03); }
    micA+=lvm; farS+=d*lvm; farW+=lvm; micRn+=clamp((rpmM-r.ty.idle)/(r.ty.red-r.ty.idle),0,1)*lvm;
  }
  /* the pack: the darkness of the voices follows how far they are; one shared noise roar for the other riders, the louder the more of them and the faster */
  if(pk){
    var dm=farW>0?farS/farW:100, rnm=farW>0?micRn/farW:0.5, plp=(2300+3000*rnm)*(1-0.72*clamp(dm/150,0,1));
    setP(pk.lp.frequency,pk,"lpv",plp,0.15,t,plp*0.04);
    near=0; vsum=0;
    for(i=0;i<N;i++){ if(vOf[i]>=0||mOf[i]>=0||score[i]>=1e8||dist[i]>115) continue; near++; vsum+=st[i].v||0; }
    var mv=near?vsum/near:0, rvA=gate&&F.rev>0?sstep(F.revSec/(0.62*F.revL)):0, lv=clamp(near/7,0,1)*(gate?0.5+0.5*rvA:(0.35+0.65*clamp(mv/17,0,1)));
    if(launch) lv=Math.max(lv,clamp(near/7,0,1)*Math.max(0.25,1-launchT/2.1));
    if(near===0) lv=0;
    pk.rv+=(lv-pk.rv)*0.35;
    var rf=420+500*clamp(mv/20,0,1)+(launch?500:0);
    setP(pk.bpR.frequency,pk,"rf",rf,0.2,t,rf*0.04);
    setP(pk.gR.gain,pk,"gn",AMP.roar*Math.pow(pk.rv,0.85)*(launch?1.6:1)*(1+0.8*rvA)*eK,0.12,t,0.0008);
  }
  /* the room: the crowd (a faint bed that swells on the drop, a close pass, a big landing and the flag), the wind outdoors, the reverb that grows with the distance */
  if(amb){
    var aK=fin?Math.max(clamp(1-(finT-5)/7,0,1),fightK):1, base=stad?0.55:0.22, cT=AMP.crowd*(base+0.95*swell+ROARW*roarV)*aK*(g.__mxEmpty?0.03:1)*(1+0.22*Math.sin(t*0.83)+0.16*Math.sin(t*2.1+1.3)+0.08*Math.sin(t*5.3+0.4)), wT=stad?0:AMP.wind*(0.4+0.6*clamp(camSp/22,0,1))*(0.8+0.2*Math.sin(t*0.37)*Math.sin(t*0.91))*aK, cf=640+620*swell+420*roarV+130*Math.sin(t*0.47+0.6);
    setP(amb.gC.gain,amb,"cg",cT,0.12,t,0.0004); setP(amb.gW.gain,amb,"wg",wT,0.4,t,0.0004); setP(amb.bpC.frequency,amb,"cf",cf,0.3,t,25);
  }
  if(rev){
    var dn=farW>0?farS/farW:40, wet=AMP.rev*(stad?1:0.1)*(0.8+0.9*clamp(dn/60,0,1))*(gate?1.15:1);
    setP(rev.out.gain,rev,"og",wet,0.2,t,0.003);
  }
  ctrlN++;
}
function setRoom(stad,t){
  var i, c;
  if(!rev) return;
  try{
    rev.send.gain.setTargetAtTime(stad?0.5:0.15,t,0.2); rev.gS.gain.setTargetAtTime(stad?0.5:0,t,0.2);
    for(i=0;i<rev.combs.length;i++){ c=rev.combs[i]; c.fb.gain.setTargetAtTime(stad?0.76:0.45,t,0.2); }
  }catch(e){}
}
function setPackForm(t){   // the pack's shared resonances: the average of its riders' families (every pack voice counts one), set when the mix changes
  var p=pk, n=0, w=[0,0,0,0,0,0], k, m, f0=0, f1=0, f2=0, g0=0, g1=0, g2=0, q2=0, sig, T, j;
  if(!p) return;
  for(k=0;k<M;k++){ m=mics[k]; if(m.ri>=0&&RS[m.ri].ty){ w[RS[m.ri].ty.id]++; n++; } }
  sig=w.join(","); if(sig===lastMix) return; lastMix=sig;
  if(!n){ w[3]=1; n=1; }
  for(j=0;j<6;j++){ if(!w[j]) continue; T=TYL[j]; q2=w[j]/n; f0+=q2*T.F.f[0]; f1+=q2*T.F.f[1]; f2+=q2*T.F.f[2]; g0+=q2*T.F.g[0]; g1+=q2*T.F.g[1]; g2+=q2*T.F.g[2]; }
  q2=0; for(j=0;j<6;j++) q2+=w[j]/n*TYL[j].F.q[2];
  try{ p.p1.frequency.value=f0; p.p2.frequency.value=f1; p.p3.frequency.value=f2; p.p1.gain.value=g0; p.p2.gain.value=g1; p.p3.gain.value=g2; p.p3.Q.value=q2; }catch(e){}
}
/* ---- the entry points ---- */
E.frame=function(I){
  if(!I||!I.st||!I.cam) return;
  if(!on||I.mode==="idle"||(g.document&&g.document.hidden)){ if(active) stopNow(); return; }
  if(!TEST&&!(g.document&&g.document.hidden)){ var C0r=S.ctx&&S.ctx(); if(C0r&&C0r.state&&C0r.state!=="running"&&C0r.resume&&wall()-lastResume>1500){ lastResume=wall(); try{ var pr=C0r.resume(); if(pr&&pr.catch) pr.catch(nothing); }catch(e){} } }   /* (after a call or a sleep the audio can stay suspended while the page is up: ask for it again, every 1.5 s) */
  if(!active){ if(!wake(I)) return; }
  lastWall=wall();
  if(volOf()<0.005){ stopNow(); return; }
  var n=Math.min(I.n|0,MAXN), q, ss;
  var src=(I.replay&&wall()-RP.fed<600)?RP.st:I.st; if(src===RP.st) n=RP.n;
  for(q=0;q<n;q++){ ss=src[q]; if(ss&&ss.landed&&ss.impact>RS[q].land) RS[q].land=ss.impact; }   /* (a landing lasts one frame: caught here, played at the next update) */
  acc+=I.dt>0?I.dt:0; if(acc<CTRL) return;
  var dtc=Math.min(acc,0.25); acc=0;
  ctrl(I,dtc);
};
/* E.roar(lv, ms, k): the crowd's answer to a call, timed to the line's start (booth.js). lv 2 = BIG (half the swell), 3 = HUGE (the full one); ms = how long the line runs (the swell holds that
   long, then falls away over about 1.5 s); k = the "Announcer energy" scale (Fired up 1, Lively 0.7). In the 3D race the crowd bed that is already running swells (no new nodes: the Fire TV tier's
   count does not change). With no engine running (the flat 2D view) a short one-shot of band-passed noise (3 nodes, gone 3 s after the line, at most 3 at once) plays on the race bus. Bike sounds Off, the
   Effects volume at zero and a hidden page: nothing. Returns what it did: "engine", "flat" or "". */
E.roar=function(lv,ms,k){
  lv=lv|0; if(lv<2||!on||(g.document&&g.document.hidden)) return "";
  if(volOf()<0.02||g.__mxEmpty) return "";
  k=(+k>0?Math.min(+k,1):1)*(lv>=3?1:0.5);
  ms=clamp(+ms>0?+ms:1800,700,9000);
  if(active&&built&&amb){ roarK=Math.max(k,roarV>0.05&&wall()<roarEnd?roarK:0); roarEnd=wall()+ms+250; return "engine"; }
  return flatRoar(k,ms)?"flat":"";
};
/* E.fallDuck(k, ms) (brief 84): the bikes at k (0.2 to 1) of their level for ms milliseconds: the call of a fall (booth.js) */
/* number 14: E.showBed(0.3) while a clip of the show plays (the announcers talk over it), E.showBed(1) when it ends or the show is skipped */
E.showBed=function(k){ bdK=clamp(+k>0?+k:1,0.1,1); return bdK; };
E.fallDuck=function(k,ms){ if(!on) return 0; fdK=clamp(+k>0?+k:0.6,0.2,1); fdEnd=wall()+clamp(+ms>0?+ms:1800,500,9000); return fdK; };
function flatRoar(k,ms){
  var C=ctxOf(); if(!C||(!TEST&&C.state&&C.state!=="running")) return false;
  var b=TEST&&TEST.bus?TEST.bus:(S.mix.bus("race")||S.mix.bus("sfx")); if(!b) return false;
  var t=now(C), i, hold=ms/1000+0.25, pkG=0.10*k*volOf(), R;
  for(i=flatRoars.length-1;i>=0;i--) if(flatRoars[i].end<=t) flatRoars.splice(i,1);
  if(flatRoars.length>=3) return false;
  try{
    R=res(C);   /* the engine's shared noise (made once per context; nd() counts are not touched here: a one-shot is not part of the engine's census) */
    var src=C.createBufferSource(), f=C.createBiquadFilter(), gn=C.createGain(), end=t+hold+3.0, ch={end:end,n:3};
    src.buffer=R.noiseS; src.loop=true; f.type="bandpass"; f.Q.value=0.45;
    f.frequency.setValueAtTime(700,t); f.frequency.linearRampToValueAtTime(1100,t+0.4); f.frequency.setTargetAtTime(760,t+hold,0.6);
    gn.gain.setValueAtTime(0.0001,t); gn.gain.linearRampToValueAtTime(pkG,t+0.28); gn.gain.setValueAtTime(pkG,t+hold); gn.gain.setTargetAtTime(0,t+hold,0.42);
    src.connect(f); f.connect(gn); gn.connect(b);
    src.start(t,Math.random()*1.5); src.stop(end);
    flatRoars.push(ch);
    var gone=function(){ if(ch.tm){ clearTimeout(ch.tm); ch.tm=0; } var j=flatRoars.indexOf(ch); if(j>=0) flatRoars.splice(j,1); [src,f,gn].forEach(function(n){ try{ n.disconnect(); }catch(e){} }); };
    src.onended=gone;
    if(!TEST) ch.tm=setTimeout(function(){ ch.tm=0; try{ src.stop(); }catch(e){} gone(); },Math.round((end-t)*1000)+2500);   /* (the page's own timer, in case the audio clock stalls: nothing is left behind) */
    return true;
  }catch(e){ return false; }
}
/* brief 91: THE BOOM. The steel gate falls flat on its stops: a low thump (a sine falling 78 to 32 Hz and a dull burst of low noise), the slam's crack, the ring of the steel (three resonant bands at 380, 910 and 1870 Hz that die over 0.15 to 0.3 s) and the rattle of the pads settling (a dozen small ticks over 0.7 s), all made from one noise source; the crowd's swell jumps with it. Called by race3d.js V.drop() on the frame the pads start to fall, so it lands with the picture; the engines' launch follows within one control update (45 ms). Off when the bikes' sound is Off. */
function gateBoom(C,t){
  var slot=evSlot(t,1.3,1), dest=C.createGain(), R=RES, k, tk, a;
  if(slot<0||!R) return;
  dest.gain.value=AMP.master*Math.max(0.2,mfLast); dest.connect(outHP); if(rev) dest.connect(rev.send);   /* (past the bikes' own level: the dip below does not touch it) */
  try{ dip.gain.cancelScheduledValues(t); dip.gain.setValueAtTime(1,t); dip.gain.linearRampToValueAtTime(0.28,t+0.02); dip.gain.setValueAtTime(0.28,t+0.28); dip.gain.linearRampToValueAtTime(1,t+0.75); }catch(e){}
  var o=C.createOscillator(), og=C.createGain(), s=C.createBufferSource(), fl=C.createBiquadFilter(), gl=C.createGain(), fc=C.createBiquadFilter(), gc=C.createGain(), fr=C.createBiquadFilter(), gr=C.createGain(), list, bands=[[380,0.30,0.34],[910,0.22,0.26],[1870,0.15,0.18]], bn=[];
  o.type="sine"; o.frequency.setValueAtTime(78,t); o.frequency.exponentialRampToValueAtTime(32,t+0.34);
  og.gain.setValueAtTime(0.0001,t); og.gain.linearRampToValueAtTime(0.62,t+0.004); og.gain.setTargetAtTime(0,t+0.01,0.16);
  s.buffer=R.noise; fl.type="lowpass"; fl.frequency.value=330; fl.Q.value=0.8;
  gl.gain.setValueAtTime(0.0001,t); gl.gain.linearRampToValueAtTime(0.5,t+0.004); gl.gain.setTargetAtTime(0,t+0.008,0.09);
  fc.type="bandpass"; fc.frequency.value=2600; fc.Q.value=0.8; gc.gain.setValueAtTime(0.0001,t); gc.gain.linearRampToValueAtTime(0.3,t+0.002); gc.gain.setTargetAtTime(0,t+0.004,0.022);
  fr.type="bandpass"; fr.frequency.value=3200; fr.Q.value=4; gr.gain.setValueAtTime(0.0001,t);
  for(k=0;k<12;k++){ tk=t+0.06+k*0.055+0.03*((k*0.7548776662)%1); a=0.07*Math.pow(0.8,k); gr.gain.setValueAtTime(a,tk); gr.gain.setTargetAtTime(0,tk+0.004,0.012); }
  o.connect(og); og.connect(dest); s.connect(fl); fl.connect(gl); gl.connect(dest); s.connect(fc); fc.connect(gc); gc.connect(dest); s.connect(fr); fr.connect(gr); gr.connect(dest);
  list=[o,og,s,fl,gl,fc,gc,fr,gr,dest];
  for(k=0;k<3;k++){ var bf=C.createBiquadFilter(), bg=C.createGain(); bf.type="bandpass"; bf.frequency.value=bands[k][0]; bf.Q.value=22; bg.gain.setValueAtTime(0.0001,t); bg.gain.linearRampToValueAtTime(bands[k][2],t+0.003); bg.gain.setTargetAtTime(0,t+0.006,bands[k][1]*0.35); s.connect(bf); bf.connect(bg); bg.connect(dest); list.push(bf,bg); }
  evN[slot]=list.length; o.start(t); o.stop(t+1.2); s.start(t,Math.random()*1.5); s.stop(t+1.2);
  o.onended=function(){ evEnd[slot]=0; evFree(list); };
  swell=1; lastBoom=t;
}
var lastBoom=-1;
E.boom=function(){
  if(!on||!built||!active||volOf()<0.005) return false;
  try{ var C=ctxOf(); res(C); gateBoom(C,now(C)+0.004); if(TEST&&TEST.klog) TEST.klog({i:-1,ev:"boom",e:now(C),ta:now(C)+0.004,t:now(C)}); return true; }catch(e){ return false; }
};
/* number 11: a fight in the 3D picture after the flag: the crowd bed stays up and swells while it lasts (0..1; 0 = off) */
var fightK=0; E.fight=function(k){ fightK=clamp(+k||0,0,1); if(fightK>0){ swell=Math.max(swell,0.55*fightK); roarK=Math.max(roarK,0.7*fightK); roarEnd=wall()+1200; } return fightK; };
/* E.dip(k, sec): the bikes at k of their level for sec seconds (0.03 s down, 0.25 s back): a wipe's whoosh, the gate's boom are heard over them */
E.dip=function(k,sec){ var C, t; if(!on||!built||!active||!dip) return false; C=ctxOf(); t=now(C); try{ dip.gain.cancelScheduledValues(t); dip.gain.setTargetAtTime(clamp(+k>0?+k:0.4,0.1,1),t,0.03); dip.gain.setTargetAtTime(1,t+clamp(+sec>0?+sec:0.4,0.1,2),0.25); }catch(e){ return false; } return true; };
E.stop=function(ms){ stopNow(ms); };
E.enabled=function(){ return on; };
E.set=function(v){ on=!!v; try{ g.localStorage.setItem(KEY,on?"on":"off"); }catch(e){} if(!on) stopNow(300); return on; };
E.state=function(){
  var vs=[], i, v; for(i=0;i<voices.length;i++){ v=voices[i]; vs.push({k:v.k,ri:v.ri,rpm:Math.round(v.ri>=0?RS[v.ri].rpm:0),gear:v.ri>=0?RS[v.ri].g+1:0,two:v.ri>=0?RS[v.ri].two:0,ty:v.ri>=0?RS[v.ri].tyS:"",env:+v.en.toFixed(4),freq:+v.fr.toFixed(2),lp:Math.round(v.lp),pan:+(v.pn||0).toFixed(2),noise:+v.gn.toFixed(4),hiss:+v.hs.toFixed(4)}); }
  var ms=[]; for(i=0;i<mics.length;i++) ms.push({ri:mics[i].ri,env:+mics[i].en.toFixed(4),freq:+mics[i].fr.toFixed(1)});
  return {on:on,built:built,active:active,replay:lastRep,sources:E.sources(),bus:busName,voices:K,mics:M,rev:RV,nodes:NODES+evNodes(),thumps:evLive(),thumpDone:evDone,ctrl:ctrlN,mode:lastMode,launch:launchT,gate:gateT,fin:finT,stall:stallT,pack:pk?+pk.rv.toFixed(3):0,
    master:+(mfLast).toFixed(3),swell:+swell.toFixed(3),roar:+roarV.toFixed(3),fall:+fdV.toFixed(3),flat:flatRoars.length,flatEnd:flatRoars.map(function(r){ return +r.end.toFixed(2); }),crowd:amb?+amb.cg.toFixed(4):0,wind:amb?+amb.wg.toFixed(4):0,wet:rev?+rev.og.toFixed(4):0,bad:BAD,v:vs,m:ms};
};
if(g.document&&g.document.addEventListener){ g.document.addEventListener("visibilitychange",function(){ if(g.document.hidden&&active) stopNow(); }); g.addEventListener("pagehide",function(){ if(active) stopNow(150); }); }
E.sources=function(){ var n=0, i, C=built?ctxOf():null, t=C?now(C):0; if(built) n=K*4+M+2; for(i=0;i<evEnd.length;i++) if(evEnd[i]>t) n+=evN[i]>7?3:2; return n; };   /* audio sources now (oscillators and noise loops of the voices, the pack and the room, and the live one-shots, counted at their larger size) */
E.nodes=function(){ var t=0, i, C=flatRoars.length?ctxOf():null, tt=C?now(C):0; for(i=0;i<flatRoars.length;i++) if(flatRoars[i].end>tt) t+=flatRoars[i].n; return NODES+evNodes()+t; };
E._test=function(o){ TEST=o||null; roarK=0; roarEnd=0; roarV=0; flatRoars.length=0; if(!o){ dispose(); } return !!TEST; };
E._dispose=dispose;
E._ctrl=ctrl;
/* ---------- the broadcast's own effects (audit, 2026-12-27) ----------
   While the broadcast mixer is on (Motocross War is up), the game's calls of the board-game effects are answered with sounds that belong on a track: the gate drop (the old "jail", a square-wave buzz) is the
   steel gate itself (the engine's boom when it runs, a synthesized gate when it does not), a fall (the old "bump" and "lose": a soft thump and four descending notes) is a crash: the body, the bike's plastic and metal,
   the dirt; the white flag's bell, the holeshot's and the fights' cannon keep their sounds but swell the crowd. Everything else is played as before. */
S.addSfx("mxCrash",function(t,out,C,nb){ crashFx(C,nb,t,out,1); },{pri:6,solo:true});
S.addSfx("mxCrashBig",function(t,out,C,nb){ crashFx(C,nb,t,out,1.45); },{pri:7,solo:true});
S.addSfx("mxGate",function(t,out,C,nb){ gateFx(C,nb,t,out); },{pri:6,solo:true});
function crashFx(C,nb,t,out,A){
  var o=C.createOscillator(), og=C.createGain(), s=C.createBufferSource(), f=C.createBiquadFilter(), sg=C.createGain(), k, tk, a, bf, bg, sl=C.createBufferSource(), sf=C.createBiquadFilter(), sd=C.createGain();
  o.type="sine"; o.frequency.setValueAtTime(130,t); o.frequency.exponentialRampToValueAtTime(42,t+0.22);   /* the body on the dirt */
  og.gain.setValueAtTime(0.0001,t); og.gain.linearRampToValueAtTime(0.55*A,t+0.006); og.gain.setTargetAtTime(0,t+0.012,0.07);
  s.buffer=nb; f.type="bandpass"; f.frequency.value=1500; f.Q.value=0.9;   /* plastic and metal tumbling: a few cracks, each at its own pitch */
  sg.gain.setValueAtTime(0.0001,t);
  for(k=0;k<6;k++){ tk=t+0.01+k*0.045+0.03*((k*0.7548776662)%1)*k; a=(0.5*A)*Math.pow(0.78,k); f.frequency.setValueAtTime(900+1700*((k*0.618)%1),tk); sg.gain.setValueAtTime(a,tk); sg.gain.setTargetAtTime(0,tk+0.003,0.016); }
  s.connect(f); f.connect(sg); sg.connect(out);
  [[780,0.2],[1930,0.13]].forEach(function(p){ bf=C.createBiquadFilter(); bg=C.createGain(); bf.type="bandpass"; bf.frequency.value=p[0]; bf.Q.value=16; bg.gain.setValueAtTime(0.0001,t+0.015); bg.gain.linearRampToValueAtTime(p[1]*A,t+0.019); bg.gain.setTargetAtTime(0,t+0.025,0.07); s.connect(bf); bf.connect(bg); bg.connect(out); });   /* the ring of the frame */
  sl.buffer=nb; sf.type="bandpass"; sf.Q.value=0.8; sf.frequency.setValueAtTime(2400,t+0.1); sf.frequency.exponentialRampToValueAtTime(600,t+0.1+0.55*A);   /* the slide across the dirt */
  sd.gain.setValueAtTime(0.0001,t+0.1); sd.gain.linearRampToValueAtTime(0.16*A,t+0.2); sd.gain.setTargetAtTime(0,t+0.25,0.14);
  sl.connect(sf); sf.connect(sd); sd.connect(out);
  o.connect(og); og.connect(out); o.start(t); o.stop(t+0.45); s.start(t,Math.random()*0.4); s.stop(t+0.5); sl.start(t+0.1,Math.random()*0.4); sl.stop(t+0.1+0.9);
}
function gateFx(C,nb,t,out){
  var o=C.createOscillator(), og=C.createGain(), s=C.createBufferSource(), fl=C.createBiquadFilter(), gl=C.createGain(), k, bf, bg, bands=[[380,0.30,0.34],[910,0.22,0.26],[1870,0.15,0.18]];
  o.type="sine"; o.frequency.setValueAtTime(78,t); o.frequency.exponentialRampToValueAtTime(32,t+0.34); og.gain.setValueAtTime(0.0001,t); og.gain.linearRampToValueAtTime(0.62,t+0.004); og.gain.setTargetAtTime(0,t+0.01,0.16);
  s.buffer=nb; fl.type="lowpass"; fl.frequency.value=330; gl.gain.setValueAtTime(0.0001,t); gl.gain.linearRampToValueAtTime(0.5,t+0.004); gl.gain.setTargetAtTime(0,t+0.008,0.09);
  o.connect(og); og.connect(out); s.connect(fl); fl.connect(gl); gl.connect(out);
  for(k=0;k<3;k++){ bf=C.createBiquadFilter(); bg=C.createGain(); bf.type="bandpass"; bf.frequency.value=bands[k][0]; bf.Q.value=22; bg.gain.setValueAtTime(0.0001,t); bg.gain.linearRampToValueAtTime(bands[k][2],t+0.003); bg.gain.setTargetAtTime(0,t+0.006,bands[k][1]*0.35); s.connect(bf); bf.connect(bg); bg.connect(out); }
  o.start(t); o.stop(t+1.2); s.start(t,Math.random()*0.4); s.stop(t+1.2);
}
(function(){
  var raw=S.sfx, CMAP={bump:"mxCrash",lose:"mxCrashBig"};
  if(typeof raw==="function"&&!raw.__mx){
    S.sfx=function(name){
      var bc=false; try{ bc=!!(S.mix&&S.mix.get&&S.mix.get()==="broadcast"); }catch(e){}
      if(bc){
        if(name==="jail"){ if(on&&built&&active) return; name="mxGate"; }   /* (the engine's boom is the gate when it runs) */
        else if(CMAP[name]) name=CMAP[name];
        if(active&&amb){ if(name==="mxCrash"||name==="mxCrashBig") swell=Math.max(swell,name==="mxCrash"?0.45:0.7); else if(name==="bell"||name==="cannon") swell=Math.max(swell,0.5); }   /* the crowd answers a fall, the last lap, a fight */
      }
      return raw.call(S,name);
    };
    S.sfx.__mx=1;
  }
  /* the bikes step back under a spoken line (the mixer's own duck is 5 dB: the words stand over the revving, by a further 4 dB on the engines) */
  var d0=S.duck, d1=S.mix&&S.mix.duck;
  if(typeof d0==="function"&&!d0.__mx){ S.duck=function(on){ spAt=wall(); spT=on?0.42:1; return d0.apply(S,arguments); }; S.duck.__mx=1; }
  if(typeof d1==="function"&&!d1.__mx){ S.mix.duck=function(on,o){ spAt=wall(); spT=on?(o&&(o.lv|0)>=3?0.36:0.42):1; return d1.apply(S.mix,arguments); }; S.mix.duck.__mx=1; }
})();
E._fx={crash:crashFx,gate:gateFx};
MXW.Engine=E;
})(window);
