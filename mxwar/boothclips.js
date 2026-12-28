/* Motocross War: the recorded announcers (number 28 of the list: "Adam and Eric", recorded once, shipped as files).  MXWar.BoothClips

   A line the commentator speaks is a chain of UNITS (line.units, e.g. ["Tomac!","Takes the lead!"]): whole phrases and single names, each recorded by the
   man who says the line (Adam = Wes Calloway, who "a", C; Eric = Hutch Bramlett, who "b", A). This player puts the units one after the other with the
   breath a caller takes between them, on the page's WebAudio clock (sample-exact joints, no overlap), and tells ui/voice.js when the line is over.

     audio/booth/index.json   {ver, rate, mark:{at,ms}, packs:[{f,ms,hot?:1|"sx"|"mx"}], clips:{"C|Tomac!":[pack, startMs, ms, gainDb, kind(1 = a name), f0Start Hz, f0End Hz, source], ...},
                              alts?:{"C|Takes the lead!":[[take 2 as above],...]}  (a unit recorded twice: the take that fits the joints better is used), hear?:[[key,...],...]}
     audio/booth/pNNNN-<hash>.mp3  mono MP3 packs of 3 to 16 s (a pack is fetched whole: what every race says lies together, everything about one rider lies together, the rarer a phrase the shorter its pack: fix63\layout.js). Each starts with a 40 ms 3 kHz marker at 60 ms: the player finds it in
                                   the decoded sound and aligns every offset to it, so a decoder that adds or strips MP3 padding changes nothing.

     BoothClips.init(url[, o])   load the index and, with it, the recorded words (announce-rec.js) (o: {ctx:fn, fetch:fn, tv:bool, memBytes, noHot, bank:url, noBank}); the promise says true / false. Without the file: nothing changes anywhere.
     BoothClips.ready() / available() / on() / setOn(bool)   the switch "Adam and Eric (recorded)" / "this device's voice" (kept on this device; default recorded when the index is there, but whoever had picked a voice of
                                 this device by name before the recording came keeps that voice until he presses the switch)
     BoothClips.has(who, unit)   BoothClips.hasLine(line)   BoothClips.warm(keys | lines | line)   load ahead (the packs these units sit in)
     BoothClips.warmAhead({names, people, places, keys, lines, series})   load ahead what a race will need (the running order's names in every way of saying, what every race of this series ("sx" / "mx") says, the units that name the
                                 place, the lines about to be said), within the memory budget
     BoothClips.play(line, done) true = the line is taken (spoken, or shown as a caption only when a unit or a pack is missing: the device voice NEVER speaks in recorded mode)
     BoothClips.stop()           the sound is gone within 15 ms (a 12 ms fade), no callback
     BoothClips.hear(cb)         two recorded lines through the voice queue (the Menu's "Hear them"); BoothClips.stats() / memory() / plan(units, who, seed)
   Memory: decoded packs are kept as 16-bit PCM at 22.05 kHz, at most 8 MB on a Fire TV, 16 MB elsewhere (least recently used out); a clip becomes a small AudioBuffer only while it plays. */
(function(g){
"use strict";
var MX=g.MXWar=g.MXWar||{};
if(MX.BoothClips) return;
var KEY="mxw_booth_rec", doc=g.document;
var D={idx:null,p:null,url:"",base:"",opt:{},on:true,packs:{},q:[],active:0,seq:0,cur:null,own:null,attached:false,tick:0,busy:0,
  st:{played:0,captionOnly:0,dropped:0,why:{},missing:0,missingKeys:[],late:0,unloaded:0,fetchedBytes:0,fetches:0,decoded:0,evicted:0,firstMs:[],lines:0}};
var ENGINE={withVoice:true,play:function(l,d,b){ return play(l,d,b); },stop:function(m){ return stop(m); }};

function now(){ return g.performance&&performance.now?performance.now():Date.now(); }
function lsGet(){ try{ return g.localStorage.getItem(KEY); }catch(e){ return null; } }
function lsSet(v){ try{ g.localStorage.setItem(KEY,v); }catch(e){} }
/* a voice of this device picked by name in the Menu (booth.js keeps it): the choice of somebody who chose; it stays until he presses "Adam and Eric" */
function pickedVoice(){ try{ var s=JSON.parse(g.localStorage.getItem("bg_mxwar_ann")||"null"); return !!(s&&(s.a||s.b)); }catch(e){ return false; } }
function isTV(){
  if(D.opt.tv!=null) return !!D.opt.tv;
  try{ var ua=(g.navigator&&navigator.userAgent)||"", p=(g.location&&location.pathname)||""; return /AFT[A-Z0-9]*[ ;)]|Fire ?TV|AmazonWebAppPlatform/i.test(ua)||/\/firestick\//i.test(p); }catch(e){ return false; }
}
function budgetAll(){ return D.opt.memBytes||(isTV()?8*1048576:16*1048576); }
function budget(){ return sliced()?budgetAll()*0.5:budgetAll(); }   /* the decoded sound; the other half holds the packs as they came (MP3) when clips are decoded one by one */
function W(w){ if(typeof w==="string"&&/^(V\d+|R_[a-z0-9]+)$/.test(w)) return w;   /* (voices28: a rider of a region speaks as "R_<voice>", clips "R_ca1|the whole answer") */ if(w==="L"||w==="D") return w;   /* (D: Adam and Eric together, a whole exchange in one clip, exchanges.js) */   /* (E3: the reporter, speaker L, her clips are "L|the sentence") */ return w==="b"||w==="A"?"A":"C"; }   /* (number 15: a rider's own voice, "V3|the sentence", is a clip of its own role) */
function hash(s){ var h=5381; s=String(s); for(var i=0;i<s.length;i++) h=((h<<5)+h+s.charCodeAt(i))|0; return Math.abs(h); }
function clips(){ return D.idx&&D.idx.clips||{}; }

/* ---------------- the index ---------------- */
function scriptBase(){
  try{ var s=doc&&doc.currentScript&&doc.currentScript.src; if(s) return s.replace(/[^\/]*$/,""); }catch(e){}
  return "";
}
var SCRIPT_BASE=scriptBase();
function fetchOf(){ return D.opt.fetch||(g.fetch?g.fetch.bind(g):null); }
/* the words that were recorded (announce-rec.js, MXWar.AnnounceRec: the lines as units, the names the recording has) come with the index: a page without the recording loads nothing more.
   Without them the recording is not there either (the commentator would speak lines nobody recorded) */
function loadBank(){
  if(MX.AnnounceRec||D.opt.noBank||!doc||!doc.createElement) return Promise.resolve(true);
  return new Promise(function(res,rej){
    var s=doc.createElement("script"); s.async=true; s.src=(D.opt.bank||SCRIPT_BASE+"announce-rec.js");
    s.onload=function(){ if(MX.AnnounceRec) res(true); else rej(new Error("no bank")); }; s.onerror=function(){ rej(new Error("no bank")); };
    (doc.head||doc.documentElement).appendChild(s);
  });
}
/* (2026-12-27) while the list is on its way, and Adam and Eric are the voices wanted, the queue's lines are let go: no words without a voice. A list that did not come is asked for again (0.7, 2, 5 s, then every 15 s);
   after the third time a device with a voice of its own speaks until it comes */
var WAITING={withVoice:true,play:function(l,d){ D.st.dropped++; D.st.why.list=(D.st.why.list||0)+1; setTimeout(function(){ try{ d(); }catch(e){} },0); return true; },stop:function(){}};
function wanted(){ var v=lsGet(); return v==="rec"||(v!=="device"&&!pickedVoice()); }
function hold(){ var V=g.BGVoice; if(D.idx||D.opt.noBank||!V||typeof V.useEngine!=="function"||!wanted()) return; V.useEngine(WAITING); D.waiting=true; }
function unhold(){ var V=g.BGVoice; if(!D.waiting) return; D.waiting=false; if(V&&typeof V.useEngine==="function") V.useEngine(null); }
function ownVoice(){ try{ var r=g.BGVoice.ready(); return !!r&&(r.engine==="speech"||r.engine==="native"); }catch(e){ return false; } }
function init(url,o){
  if(D.p) return D.p;
  D.opt=o||{}; D.url=url||(SCRIPT_BASE+"audio/booth/index.json"); D.base=D.url.replace(/[?#].*$/,"").replace(/[^\/]*$/,"");
  var f=fetchOf(); if(!f){ D.p=Promise.resolve(false); return D.p; }
  hold(); var n=0;
  D.p=new Promise(function(res){
    (function go(){ list(f).then(function(ok){
      if(ok){ res(true); return; }
      n++; if(n===3){ if(ownVoice()) unhold(); res(false); }
      if(!D.opt.noRetry) setTimeout(go,n===1?700:n===2?2000:n===3?5000:15000); else if(n<3){ unhold(); res(false); }
    }); })();
  });
  return D.p;
}
function list(f){
  return Promise.resolve().then(function(){ return f(D.url,{cache:"no-cache"}); }).then(function(r){ if(!r||!r.ok) throw new Error("no index"); return r.json(); }).then(function(j){
    if(!j||typeof j!=="object"||!j.packs||!j.clips) throw new Error("bad index");
    return loadBank().then(function(){ return j; });
  }).then(function(j){
    D.idx=j; var v=lsGet(); D.on=v==="rec"?true:v==="device"?false:!pickedVoice();
    return D.on?calib():false;
  }).then(function(){
    sync(); hookGestures();
    if(!D.opt.noHot) setTimeout(warmHot,1200);
    return true;
  }).catch(function(e){ D.idx=null; D.lastFail=String(e&&e.message||e).slice(0,80); return false; });
}
function ready(){ return !!D.idx; }
function available(){ return !!D.idx; }
function on(){ return !!D.idx&&D.on; }
function setOn(v){
  var was=D.on; D.on=!!v; lsSet(D.on?"rec":"device"); if(D.on) calib();
  /* the line that is playing belongs to the old voice: BGVoice ends it (and the queue behind it) now, or it would hold the queue until its guard (about 23 s) */
  if(was!==D.on){ var V=g.BGVoice; if(V&&typeof V.stop==="function") try{ V.stop(); }catch(e){} }
  stop(); sync(); return D.on;
}
function sync(){
  var V=g.BGVoice; if(!V||typeof V.useEngine!=="function") return;
  if(on()){ V.useEngine(ENGINE); D.attached=true; D.waiting=false; } else if(D.attached){ V.useEngine(null); D.attached=false; } else unhold();
}
/* number 33: a first name ends in "\u2060": it runs straight into the last name (no breath between them); the clip is the plain unit's */
var TIGHT=/\u2060/g;
function U(u){ return String(u).replace(TIGHT,""); }
/* the recorded first name (a) and last name (b) go together when the voice does not jump between them (4 semitones; unknown pitch: no) */
function pairOk(who,a,b){ var c=clips(), x=c[W(who)+"|"+a], y=c[W(who)+"|"+b]; if(!x||!y||!(x[6]>0)||!(y[5]>0)) return false; return Math.abs(12*Math.log(y[5]/x[6])/Math.LN2)<=4; }
function has(who,unit){ return !!clips()[W(who)+"|"+U(unit)]; }
function hasLine(line){
  var us=line&&line.units; if(!us||!us.length||!D.idx) return false; var w=W(line.who);
  for(var i=0;i<us.length;i++) if(!clips()[w+"|"+U(us[i])]) return false;
  return true;
}

/* ---------------- audio context ---------------- */
function ctx(){
  if(D.opt.ctx) return D.opt.ctx();
  var S=g.Sound, c=null; try{ c=S&&typeof S.ctx==="function"?S.ctx():null; }catch(e){ c=null; }
  if(c) return c;
  if(!D.own){ var AC=g.AudioContext||g.webkitAudioContext; if(!AC) return null; try{ D.own=new AC(); }catch(e){ return null; } }
  return D.own;
}
var gestHooked=false;
function hookGestures(){
  if(gestHooked||!doc||!doc.addEventListener) return; gestHooked=true;
  var go=function(){ try{ var c=ctx(); if(c&&c.state!=="running"&&c.state!=="closed"&&c.resume) c.resume(); }catch(e){} };
  ["touchend","pointerup","click","keydown"].forEach(function(t){ try{ doc.addEventListener(t,go,{capture:true,passive:true}); }catch(e){} });
  try{ doc.addEventListener("visibilitychange",function(){ if(doc.visibilityState==="hidden") stop(); else go(); }); }catch(e){}
  try{ g.addEventListener("pagehide",function(){ stop(); }); }catch(e){}
}

/* ---------------- packs: fetch, decode, keep as 16-bit PCM ---------------- */
function enqueue(job){
  return new Promise(function(res,rej){ D.q.push({job:job,res:res,rej:rej}); pump(); });
}
function pump(){
  var max=isTV()?1:2;
  while(D.active<max&&D.q.length){
    var x=D.q.shift(); D.active++;
    (function(x){ var pr; try{ pr=x.job(); }catch(e){ pr=Promise.reject(e); }
      pr.then(function(v){ D.active--; x.res(v); pump(); },function(e){ D.active--; x.rej(e); pump(); }); })(x);
  }
}
function decodeCtx(rate){   /* (rate: the riders' own answers are 44.1 kHz packs, everything else 22.05) */
  var OAC=g.OfflineAudioContext||g.webkitOfflineAudioContext; rate=rate||(D.idx&&D.idx.rate)||22050;
  if(OAC){ try{ return new OAC(1,1,rate); }catch(e){} }
  return ctx();
}
function rateOf(i){ var m=D.idx&&D.idx.packs&&D.idx.packs[i]; return (m&&m.r)||0; }   /* "r":44100 in the index: a full-range pack (the riders' answers recorded since 2026-12-28) */
function decode(ab,rate){
  var c=decodeCtx(rate); if(!c) return Promise.reject(new Error("no audio"));
  return new Promise(function(res,rej){ var p; try{ p=c.decodeAudioData(ab,res,rej); }catch(e){ rej(e); return; } if(p&&p.then) p.then(res,rej); });
}
function toPCM(buf){
  var x=buf.getChannelData(0), n=x.length, o=new Int16Array(n);
  for(var i=0;i<n;i++){ var v=x[i]; o[i]=v>=1?32767:v<=-1?-32768:(v*32767)|0; }
  var rate=buf.sampleRate, mk=D.idx.mark||{at:60,ms:40}, lim=Math.min(n,Math.round(rate*0.45)), at=Math.round(mk.at*rate/1000), shift=0, th=Math.round(0.12*32767);
  for(var j=0;j<lim;j++){ if(o[j]>th||o[j]<-th){ shift=j-at; break; } }
  return {pcm:o,rate:rate,shift:shift,bytes:o.length*2};
}
/* ONE CLIP AT A TIME (number 28, part C). A line needs two or three clips out of two or three packs of 28 s: decoding whole packs for that was 45 s of MP3 for every line of a race (measured on simulated races with the whole
   bank: on the TV's 8 MB only 2 to 7 lines in 100 found their packs decoded), late calls and a busy Fire TV Stick. Where the index says its MP3 frames stand alone (slice: cut.py encodes without the bit reservoir) a pack stays
   in memory as MP3 (140 KB) and only the frames of the wanted clip are decoded: about 2 s a line.
   Every decoder has a delay of its own: it is measured once with the packs' marker (calib), on two slices that start one frame apart. If the marker does not move by exactly one frame, this device does not cut cleanly and the
   whole packs are used as before. A piece = "pack:start:length" in D.packs; without slicing the key is the pack's number. */
var FR=576/22050;
function sliced(){ return D.slice===true; }
function pieceOf(e){ return sliced()?e[0]+":"+e[1]+":"+e[2]:String(e[0]); }
function framesOf(u){   /* where the audio frames of the MP3 start (MPEG-2 Layer III at 22.05 kHz, or MPEG-1 Layer III at 44.1: a frame is the same 26 ms and has the same length for its bit rate; mono; the Info frame in front carries no sound); the last entry is the end */
  var BR=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160], B1=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320], SR=[22050,24000,16000], n=u.length, o=0, out=[];
  if(n>10&&u[0]===73&&u[1]===68&&u[2]===51) o=10+((u[6]&127)<<21|(u[7]&127)<<14|(u[8]&127)<<7|(u[9]&127));
  while(o+4<=n){
    var v1=(u[o+1]&254)===250, br=(v1?B1:BR)[u[o+2]>>4], sr=SR[(u[o+2]>>2)&3], q=o+(v1?21:13);
    if(u[o]!==255||!(v1||(u[o+1]&254)===242)||!br||sr!==22050){ if(out.length) break; o++; continue; }
    if(!(u[q]===73&&u[q+1]===110&&u[q+2]===102&&u[q+3]===111)&&!(u[q]===88&&u[q+1]===105&&u[q+2]===110&&u[q+3]===103)) out.push(o);
    o+=Math.floor(72000*br/sr)+((u[o+2]>>1)&1);
  }
  out.push(Math.min(o,n)); return out;
}
function usedRaw(){ var b=0; for(var k in D.raw){ var r=D.raw[k]; if(r&&r.state==="ready") b+=r.bytes; } return b; }
function loadRaw(i){
  D.raw=D.raw||{}; var r=D.raw[i];
  if(r&&r.state==="ready"){ r.used=now(); return Promise.resolve(r); }
  if(r&&r.state==="loading") return r.p;
  if(r&&r.state==="fail"&&now()-r.failAt<250) return Promise.reject(new Error("pack failed"));
  var meta=D.idx.packs[i]; if(!meta) return Promise.reject(new Error("no pack"));
  var again=!!r; r=D.raw[i]={state:"loading"}; var f=fetchOf(), url=D.base+meta.f;
  r.p=Promise.resolve().then(function(){ return f(url,{cache:again?"reload":"force-cache"}); }).then(function(x){ if(!x||!x.ok) throw new Error("http"); return x.arrayBuffer(); }).then(function(ab){
    D.st.fetches++; D.st.fetchedBytes+=ab.byteLength; r.u8=new Uint8Array(ab); r.f=framesOf(r.u8); if(r.f.length<12) throw new Error("no frames");
    r.bytes=ab.byteLength; r.used=now(); r.state="ready"; r.p=null;
    var lim=budgetAll()*0.5;
    while(usedRaw()>lim){ var old=-1,t=1e18; for(var k in D.raw){ var q=D.raw[k]; if(q&&q.state==="ready"&&q!==r&&q.used<t){ t=q.used; old=k; } } if(old<0) break; delete D.raw[old]; }
    return r;
  }).catch(function(e){ if(D.raw[i]===r){ r.state="fail"; r.failAt=now(); r.p=null; } throw e; });
  return r.p;
}
function cutFrames(r,a,b){ var n=r.f.length-1; a=Math.max(0,Math.min(n-1,a)); b=Math.max(a+1,Math.min(n,b)); return r.u8.slice(r.f[a],r.f[b]).buffer; }
function markIn(buf){ var x=buf.getChannelData(0), n=Math.min(x.length,Math.round(buf.sampleRate*0.24)); for(var i=0;i<n;i++) if(x[i]>0.12||x[i]<-0.12) return i/buf.sampleRate; return -1; }
function calib(){
  if(D.cal) return D.cal; if(!D.idx||!D.idx.slice||D.opt.noSlice) return Promise.resolve(false);
  var mk=(D.idx.mark&&D.idx.mark.at||60)/1000, a0;
  D.cal=new Promise(function(res){
    var end=function(ok){ if(D.slice==null) D.slice=!!ok; res(D.slice); }; alive(6000,function(){ end(false); });
    loadRaw(0).then(function(r){ return decode(cutFrames(r,0,10)).then(function(b){ a0=markIn(b); return decode(cutFrames(r,1,11)); }).then(function(b){
      var a1=markIn(b); if(a0<0||a1<0||Math.abs(a0-a1-FR)>0.0003) return end(false);
      if(D.slice==null) D.delay=a0-mk; end(true);
    }); }).catch(function(){ end(false); });
  });
  return D.cal;
}
function delayOf(i){   /* the delay of the decoder for this pack's kind: a 44.1 kHz pack has one of its own, measured once on the first that is wanted (its marker, two slices one frame apart, as in calib). -1: this device does not cut such packs cleanly, they are decoded whole */
  if(!rateOf(i)) return Promise.resolve(D.delay); if(D.delay2!=null) return Promise.resolve(D.delay2);
  if(!D.cal2) D.cal2=loadRaw(i).then(function(r){ var h=rateOf(i), mk=(D.idx.mark&&D.idx.mark.at||60)/1000, a0;
    return decode(cutFrames(r,0,10),h).then(function(b){ a0=markIn(b); return decode(cutFrames(r,1,11),h); }).then(function(b){ var a1=markIn(b); D.delay2=a0<0||a1<0||Math.abs(a0-a1-FR)>0.0003?-1:a0-mk; return D.delay2; },function(){ return D.delay2=-1; }); }).catch(function(e){ D.cal2=null; throw e; });
  return D.cal2;
}
function loadPiece(k){
  var p=D.packs[k]; if(p&&p.state==="ready"){ p.used=now(); return Promise.resolve(p); } if(p&&p.state==="loading") return p.p; if(p&&p.state==="fail"&&now()-p.failAt<250) return Promise.reject(new Error("pack failed"));
  var q=k.split(":"), i=+q[0], hi=rateOf(i), dl=0, s=0, x=0, y=0;   /* four frames before the clip: the decoder's own start, and what a frame needs of the one before it */
  p=D.packs[k]={state:"loading"};
  p.p=loadRaw(i).then(function(r){ return delayOf(i).then(function(d){ dl=d; if(d<0){ x=0; y=r.f.length-1; } else { s=q[1]/1000+d; x=Math.max(0,Math.floor(s/FR)-4); y=Math.ceil((s+q[2]/1000)/FR)+3; } return enqueue(function(){ return decode(cutFrames(r,x,y),hi); }); }); }).then(function(buf){
    var r=toPCM(buf); p.pcm=r.pcm; p.rate=r.rate; p.shift=dl<0?r.shift:Math.round((dl-x*FR)*r.rate); p.bytes=r.bytes; p.used=now(); p.state="ready"; p.p=null; D.st.decoded++; D.st.decodedMs=(D.st.decodedMs||0)+r.pcm.length/r.rate*1000;
    var pin={}; pin[k]=1; if(D.cur&&D.cur.packs) for(var c in D.cur.packs) pin[c]=1; evict(pin); return p;
  }).catch(function(e){ if(D.packs[k]===p){ p.state="fail"; p.failAt=now(); p.p=null; } throw e; });
  return p.p;
}
function used(){ var b=0; for(var k in D.packs){ var p=D.packs[k]; if(p&&p.state==="ready") b+=p.bytes; } return b; }
function evict(pin){
  var lim=budget();
  while(used()>lim){
    var oldest=-1,t=1e18;
    for(var k in D.packs){ var p=D.packs[k]; if(p&&p.state==="ready"&&!(pin&&pin[k])&&p.used<t){ t=p.used; oldest=k; } }
    if(oldest<0) break;
    delete D.packs[oldest]; D.st.evicted++;
  }
}
function loadPack(i){
  if(String(i).indexOf(":")>0) return loadPiece(String(i));
  var p=D.packs[i];
  if(p&&p.state==="ready"){ p.used=now(); return Promise.resolve(p); }
  if(p&&p.state==="loading") return p.p;
  if(p&&p.state==="fail"&&now()-p.failAt<250) return Promise.reject(new Error("pack failed"));
  var meta=D.idx.packs[i]; if(!meta) return Promise.reject(new Error("no pack"));
  p=D.packs[i]={state:"loading"};
  var url=D.base+meta.f, f=fetchOf();
  p.p=enqueue(function(){
    return Promise.resolve().then(function(){ return f(url); }).then(function(r){ if(!r||!r.ok) throw new Error("http"); return r.arrayBuffer(); }).then(function(ab){
      D.st.fetches++; D.st.fetchedBytes+=ab.byteLength; return decode(ab,rateOf(i));
    }).then(function(buf){
      var r=toPCM(buf); p.pcm=r.pcm; p.rate=r.rate; p.shift=r.shift; p.bytes=r.bytes; p.used=now(); p.state="ready"; D.st.decoded++; D.st.decodedMs=(D.st.decodedMs||0)+r.pcm.length/r.rate*1000;
      var pin={}; pin[i]=1; if(D.cur&&D.cur.packs) for(var k in D.cur.packs) pin[k]=1; evict(pin);
      return p;
    });
  }).catch(function(e){ if(D.packs[i]===p){ p.state="fail"; p.failAt=now(); p.p=null; } throw e; });
  return p.p;
}
function packsOf(keys){
  var o={},c=clips(); for(var i=0;i<keys.length;i++){ var e=c[keys[i]]; if(e) o[pieceOf(e)]=1; } return o;
}
/* the packs a line really needs: the take pickTakes chooses for each unit (packs of the other take are not fetched for a line that is about to play) */
function packsOfPlan(keys,seed){
  var pick=pickTakes(keys,seed,false), o={}; if(!pick) return packsOf(keys);
  for(var i=0;i<keys.length;i++){ var e=takesOf(keys[i])[pick[i]]; o[pieceOf(e)]=1; } return o;
}
function warm(x){
  if(!D.idx||!on()) return Promise.resolve(0);
  var keys=[];
  (function add(v){
    if(v==null) return;
    if(typeof v==="string"){ keys.push(v); return; }
    if(Array.isArray(v)){ v.forEach(add); return; }
    if(v.units&&v.units.length){ var w=W(v.who); v.units.forEach(function(u){ keys.push(w+"|"+U(u)); }); return; }
    if(v.who&&v.unit) keys.push(W(v.who)+"|"+v.unit);
  })(x);
  var need=packsOf(keys), jobs=[];
  if(x&&!Array.isArray(x)&&typeof x==="object"&&x.units&&x.units.length){ var ks=x.units.map(function(u){ return W(x.who)+"|"+U(u); }); if(ks.every(function(k){ return clips()[k]; })) need=packsOfPlan(ks,String(x.id||x.text||ks.join("|"))); }
  for(var i in need){ if(!(D.packs[i]&&D.packs[i].state==="ready")) jobs.push(loadPack(i).catch(function(){})); else D.packs[i].used=now(); }
  return Promise.all(jobs).then(function(){ return jobs.length; });
}
/* captions only, or no announcers at all: nothing is loaded ahead (a voice switched on later loads what it needs) */
function heard(){ try{ var s=MX.Booth&&MX.Booth.stored?MX.Booth.stored():null; return !s||s.mode==="voice"; }catch(e){ return true; } }
function warmHot(){
  if(!D.idx||!on()||!heard()) return;
  var sl=sliced(), per=sl?5:44, lim=budget()*0.4, tot=0, jobs=[];   /* 22.05 kHz 16-bit = 44 bytes per ms; as MP3 (40 kbit/s) 5 */
  D.idx.packs.forEach(function(pk,i){ if(pk.hot===1&&tot+pk.ms*per<lim){ tot+=pk.ms*per; jobs.push(i); } });
  (function nxt(){ if(!jobs.length) return; (sl?loadRaw:loadPack)(jobs.shift()).then(nxt,nxt); })();
}
/* load ahead what a race will say (the contract: the running order's names, the places, the phrases of the coming events). Names are written as the booth was recorded
   (opt.spell: real name -> the spelling that was recorded, MXWar.RecSpell the same); every way of saying (!  ,  .) by both men; the units that name the place; the lines about to be said.
   The packs are fetched in that order, one after the other, and only while the decoded packs stay within 85% of the memory budget (the hot packs and the line that is playing are never pushed out). */
var KI=null;
function keyIndex(){
  if(KI&&KI.idx===D.idx) return KI;
  var names={},texts=[],c=clips();
  for(var k in c){
    var e=c[k], t=k.slice(k.indexOf("|")+1), bare=t.replace(/[!,.?]+$/,"").toLowerCase();
    if(e[4]===1){ (names[bare]=names[bare]||[]).push(k); } else texts.push([" "+t.toLowerCase().replace(/[^a-z0-9' ]+/g," ")+" ",k]);
  }
  KI={idx:D.idx,names:names,texts:texts}; return KI;
}
/* one clip of every pack that is marked for a series: asking for it loads the pack */
/* number 40: a name of the big bank (namebank.js): its pack and its clips, known from now on like every other recording. ways = [[start, length, pitch at the start, at the end], ...] in the order Adam shouts, Eric, Adam level (a rare name has only the
   first: his level one is then the shout, a little softer, and Eric does not say it) */
function addName(label,file,ways){
  if(!D.idx){ LATE.push([label,file,ways]); return; } var P=D.idx.packs, i=-1, k, C=clips(); for(k=P.length-1;k>=0&&k>P.length-400;k--) if(P[k].f===file){ i=k; break; } if(i<0){ i=P.length; P.push({f:file,ms:18000}); }
  ["C|"+label+"!","A|"+label+",","C|"+label+","].forEach(function(u,q){ var w=ways[q], g0=0; if(!w&&q===2){ w=ways[0]; g0=-3; } if(w&&!C[u]) C[u]=[i,w[0],w[1],g0,1,w[2]||180,w[3]||130]; }); KI=null;
}
var LATE=[];
function seriesKeys(s){ var c=clips(), out=[], seen={}; for(var k in c){ var i=c[k][0]; if(!seen[i]&&D.idx.packs[i]&&D.idx.packs[i].hot===s){ seen[i]=1; out.push(k); } } return out; }
function spellOf(n){
  var m=(D.opt.spell)||(MX.RecSpell)||null, v=m&&m[n]; if(v&&typeof v==="object") v=v.say; return v&&typeof v==="string"?v:"";
}
function warmAhead(spec){
  if(!D.idx||!on()||!spec) return Promise.resolve(0);
  var ki=keyIndex(), order=[], seen={};
  function addKeys(ks){ for(var i=0;i<ks.length;i++){ if(!seen[ks[i]]){ seen[ks[i]]=1; order.push(ks[i]); } } }
  var names=(spec.names||[]).map(String), eight=names.slice(0,8), rest=names.slice(8);
  function nameKeys(n,who){
    var out=[], opts=[n.toLowerCase()], sp=spellOf(n); if(sp) opts.unshift(sp.toLowerCase());
    opts.forEach(function(o){ (ki.names[o]||[]).forEach(function(k){ if(!who||k.charAt(0)===who) out.push(k); }); });
    return out;
  }
  eight.forEach(function(n){ addKeys(nameKeys(n,"C")); addKeys(nameKeys(n,"A")); });   /* the front of the order, both men, first */
  if(spec.series&&sliced()) addKeys(seriesKeys(spec.series));   /* what every race of this series says */
  /* the people at home: their names in one breath with what is said about them most ("Maverick takes the lead!"): five more packs (a rider's packs lie in the order of use; a pro's first pack holds his names and his biggest calls) */
  (spec.people||[]).forEach(function(n){ var p=" "+String(n).toLowerCase()+" ", at={}, c=clips(); ki.texts.forEach(function(x){ if(x[0].indexOf(p)===0&&!at[c[x[1]][0]]) at[c[x[1]][0]]=x[1]; }); addKeys(Object.keys(at).map(Number).sort(function(a,b){ return a-b; }).slice(0,5).map(function(i){ return at[i]; })); });
  (spec.keys||[]).forEach(function(k){ if(clips()[k]) addKeys([k]); });
  (spec.lines||[]).forEach(function(l){ if(l&&l.units&&l.units.length){ var w=W(l.who); addKeys(l.units.map(function(u){ return w+"|"+U(u); }).filter(function(k){ return clips()[k]; })); } });
  (spec.places||[]).forEach(function(pl){
    var p=" "+String(pl||"").toLowerCase().replace(/[^a-z0-9' ]+/g," ").trim()+" "; if(p.length<4) return;
    var n=0; for(var i=0;i<ki.texts.length&&n<24;i++) if(ki.texts[i][0].indexOf(p)>=0){ addKeys([ki.texts[i][1]]); n++; }
  });
  rest.forEach(function(n){ addKeys(nameKeys(n,"C")); });
  rest.forEach(function(n){ addKeys(nameKeys(n,"A")); });
  if(sliced()) return aheadRaw(order);
  var lim=budget()*0.85, tot=used(), jobs=[], seenP={}, ks=order;
  for(var i=0;i<ks.length;i++){
    var tk=takesOf(ks[i]); if(!tk) continue; var pi=tk[0][0];
    if(seenP[pi]) continue; seenP[pi]=1;
    var p=D.packs[pi]; if(p&&(p.state==="ready"||p.state==="loading")){ if(p.state==="ready") p.used=now(); continue; }
    var need=(D.idx.packs[pi].ms||0)*44; if(tot+need>lim) continue;   /* a pack that would not fit is left (a later one may still fit) */
    tot+=need; jobs.push(pi);
  }
  D.st.ahead=(D.st.ahead||0)+jobs.length;
  return jobs.reduce(function(pr,pi){ return pr.then(function(){ return loadPack(pi).catch(function(){}); }); },Promise.resolve()).then(function(){ return jobs.length; });
}

/* the same with the packs as MP3: the packs of all these keys, in that order, as far as 85% of their half of the memory goes; then the clips of the first names (the front of the order, both men) are decoded too */
function aheadRaw(ks){
  var lim=budgetAll()*0.5*0.85, tot=usedRaw(), jobs=[], seen={}, first=[];
  for(var i=0;i<ks.length;i++){
    var tk=takesOf(ks[i]); if(!tk) continue; if(first.length<24&&tk[0][4]===1) first.push(pieceOf(tk[0])); var pi=tk[0][0]; if(seen[pi]) continue; seen[pi]=1;
    var r=D.raw&&D.raw[pi]; if(r&&(r.state==="ready"||r.state==="loading")){ if(r.state==="ready") r.used=now(); continue; }
    var need=(D.idx.packs[pi].ms||0)*5; if(tot+need>lim) continue; tot+=need; jobs.push(pi);
  }
  D.st.ahead=(D.st.ahead||0)+jobs.length;
  return jobs.reduce(function(pr,pi){ return pr.then(function(){ return loadRaw(pi).catch(function(){}); }); },Promise.resolve()).then(function(){
    return first.reduce(function(pr,k){ return pr.then(function(){ return loadPiece(k).catch(function(){}); }); },Promise.resolve()); }).then(function(){ return jobs.length; });
}

/* ---------------- the plan: where every unit starts ---------------- */
var GAPS={"!":[120,220],",":[30,70],".":[150,280],"?":[120,240],"":[60,140],"name":[80,150]};   /* ms, by the end of the piece before; name = after a shouted name (heard on the pilot recording: 40 to 90 ms between two shouts sounded rushed) */
function gapMs(unitText,kind,seed,i){
  var last=String(unitText).slice(-1), r=GAPS[last]||GAPS[""];
  if(kind&&last==="!") r=GAPS.name;
  return r[0]+(hash(seed+"|"+i)%1000)/1000*(r[1]-r[0]);
}
/* the takes of a unit: its clip and its alternatives (the commonest phrases are recorded twice) */
function takesOf(key){
  var e=clips()[key]; if(!e) return null; var a=D.idx.alts&&D.idx.alts[key];
  return a&&a.length?[e].concat(a):[e];
}
function semis(f1,f2){ return f1>0&&f2>0?Math.abs(12*Math.log(f2/f1)/Math.LN2):0; }
/* one take for every unit of the line: the chain whose joints are the smoothest (the pitch at the end of a clip against the pitch at the start of the next; the contract asks for about 4 semitones at most);
   a take whose pack is already in memory is preferred, and the choice among equals varies with the line's seed */
function pickTakes(keys,seed,strict){
  var n=keys.length, T=[], any=false;
  for(var i=0;i<n;i++){ T[i]=takesOf(keys[i]); if(!T[i]) return null; if(T[i].length>1) any=true; }
  if(!any){ return T.map(function(t){ return 0; }); }
  var cost=[],from=[];
  for(var i2=0;i2<n;i2++){
    cost[i2]=[]; from[i2]=[];
    for(var a=0;a<T[i2].length;a++){
      var e=T[i2][a], pk=D.packs[pieceOf(e)], own=(pk&&pk.state==="ready"?0:(strict?1e6:2.5))+(hash(seed+"|"+i2+"|"+a)%100)/100*0.4;
      if(i2===0){ cost[i2][a]=own; from[i2][a]=-1; continue; }
      var best=1e9,bf=0;
      for(var b=0;b<T[i2-1].length;b++){ var c=cost[i2-1][b]+Math.min(40,semis(T[i2-1][b][6],e[5])); if(c<best){ best=c; bf=b; } }
      cost[i2][a]=best+own; from[i2][a]=bf;
    }
  }
  var bi=0,bc=1e9; for(var k=0;k<T[n-1].length;k++) if(cost[n-1][k]<bc){ bc=cost[n-1][k]; bi=k; }
  var out=[]; for(var j=n-1;j>=0;j--){ out[j]=bi; bi=from[j][bi]; }
  return out;
}
function plan(units,who,seed,sr,strict){
  var w=W(who), keys=units.map(function(u){ return w+"|"+U(u); }), pick=pickTakes(keys,seed||"",strict); if(!pick) return null;
  var t=0, out=[], a=sr||0;
  for(var i=0;i<units.length;i++){
    var tk=takesOf(keys[i]), e=tk[pick[i]];
    var dur=e[2]/1000, at=t; if(a){ at=Math.round(at*a)/a; dur=Math.round(dur*a)/a; }
    out.push({key:keys[i],unit:units[i],pack:e[0],piece:pieceOf(e),off:e[1],dur:dur,at:at,gain:e[3]||0,kind:e[4]||0,take:pick[i],f0:[e[5]||0,e[6]||0]});
    if(i<units.length-1) t=at+dur+(/\u2060$/.test(units[i])?0:gapMs(units[i],e[4],seed,i)/1000);
    else t=at+dur;
  }
  return {items:out,total:t};
}
/* schedule a plan on a context (live or offline): one source and one envelope per unit, all into one master gain */
function schedule(c,dest,items,t0,vol){
  var master=c.createGain(); master.gain.value=vol; master.connect(dest); var nodes=[],last=null;
  for(var k=0;k<items.length;k++){
    var it=items[k], p=D.packs[it.piece||it.pack]; if(!p||p.state!=="ready") throw new Error("pack not ready");
    var rate=p.rate, pr=it.pr||1, n=Math.max(1,Math.round(it.dur*rate)), s0=Math.round(it.off/1000*rate)+p.shift, b=c.createBuffer(1,n,rate), ch=b.getChannelData(0), pcm=p.pcm;
    for(var j=0;j<n;j++){ var q=s0+j; ch[j]=q>=0&&q<pcm.length?pcm[q]/32768:0; }
    var src=c.createBufferSource(); src.buffer=b; if(pr!==1) src.playbackRate.value=pr; var dd=it.dur/pr, gn=c.createGain(), w=t0+it.at/pr, amp=Math.pow(10,(it.gain||0)/20), fi=0.006, fo=Math.min(0.012,dd/3);
    gn.gain.setValueAtTime(0,w); gn.gain.linearRampToValueAtTime(amp,w+fi); gn.gain.setValueAtTime(amp,w+dd-fo); gn.gain.linearRampToValueAtTime(0,w+dd);
    src.connect(gn); gn.connect(master); src.start(w); src.stop(w+dd+0.02); nodes.push(src,gn); last=src;
  }
  nodes.push(master); return {master:master,nodes:nodes,last:last};
}

/* ---------------- play / stop ---------------- */
function readMs(line){ var n=String((line&&(line.text||line.say))||"").length; return Math.max(1500,600+n*62); }
function level(line){
  var V=g.BGVoice, en=null; try{ var s=MX.Booth&&MX.Booth.stored?MX.Booth.stored():null; en=s&&s.energy&&s.energy!=="calm"?s.energy:null; }catch(e){}
  try{ if(V&&typeof V.volumeFor==="function") return V.volumeFor(line&&line.tier,en); }catch(e){}
  return 1;
}
function miss(line,unit){
  D.st.missing++; if(D.st.missingKeys.length<40) D.st.missingKeys.push(W(line&&line.who)+"|"+unit);
}
function finish(me){
  if(!me||me.fin) return; me.fin=true; me.timers.forEach(clearTimeout); if(D.cur===me) D.cur=null;
  if(me.snd){ try{ me.snd.nodes.forEach(function(n){ try{ n.disconnect(); }catch(e){} }); }catch(e){} }
  var d=me.done; me.done=null; if(d) try{ d(); }catch(e){}
}
/* A LINE THAT CANNOT BE HEARD IS NOT SHOWN (the user, 2026-12-27): it is let go, the next one comes. why: "unit" (not recorded), "late" (its clips did not come in time), "pack" (a file that failed), "asleep" (the audio did not wake up) */
function letGo(me,why){ if(!me||me.fin||me.started) return; D.st.dropped++; D.st.why[why]=(D.st.why[why]||0)+1; me.timers.forEach(clearTimeout); me.timers=[setTimeout(function(){ finish(me); },0)]; me.started=true; }
function lost(line,done,why){ stop(); var me={fin:false,timers:[],done:done}; D.cur=me; letGo(me,why); return true; }
function play(line,done,begins){
  if(!on()) return false;
  D.st.lines++;
  var t0=now(), us=line&&line.units, w=W(line&&line.who);
  if(!Array.isArray(us)||!us.length){ miss(line,""); return lost(line,done,"unit"); }
  var c=clips(), keys=[];
  for(var i=0;i<us.length;i++){ var k=w+"|"+U(us[i]); if(!c[k]){ miss(line,us[i]); return lost(line,done,"unit"); } keys.push(k); }
  var cx=ctx(); if(!cx) return lost(line,done,"asleep");
  stop();
  var seed=String(line.id||line.text||keys.join("|"));
  var me={fin:false,timers:[],done:done,begins:begins,line:line,keys:keys,packs:packsOfPlan(keys,seed),sl:sliced(),started:false,t0:t0,seed:seed,why:"late"};
  D.cur=me;
  /* how long the voice may take to come: a call of the moment (the gate, a lead change, a fall) 1.6 s, everything else 3 s; the words wait with it */
  alive(line.tier==="T3"||line.pri>=3?1600:3000,function(){ if(D.cur===me&&!me.started&&!me.fin){ if(me.why==="late") D.st.late++; letGo(me,me.why); } },me);
  var need=[]; for(var pk in me.packs){ var pp=D.packs[pk]; if(pp&&pp.state==="ready") pp.used=now(); else need.push(pk); }
  if(!need.length) begin(me,cx); else fetchFor(me,cx,need,0);
  return true;
}
/* a file that failed is asked for once more while there is time; then the line is let go */
function fetchFor(me,cx,need,n){
  Promise.all(need.map(loadPack)).then(function(){ if(D.cur===me&&!me.fin&&!me.started) begin(me,cx); },function(){ if(D.cur!==me||me.fin||me.started) return; if(n<2) me.timers.push(setTimeout(function(){ if(D.cur===me&&!me.fin&&!me.started) fetchFor(me,cx,need,n+1); },180+n*320)); else { D.st.unloaded++; letGo(me,"pack"); } });
}
/* A timer that counts only the time the page was alive. While a race is being built the page stands still for seconds; afterwards every timer is due at once, and the one that gives up came before the sound that was a moment
   away: a line only written, not heard (measured: every line asked for in such a moment) */
function alive(ms,f,me){ var left=Math.ceil(ms/250); (function w(){ var t=setTimeout(function(){ if(--left>0) w(); else f(); },250); if(me) me.timers.push(t); })(); }
/* E3 (the lead, 2026-12-27): a rider's or the reporter's words sound like a live hand microphone in a full stadium: high-pass 120 Hz, a presence lift at 3 kHz, a compressor, a touch of saturation, low-pass 9 kHz, a short stadium slap echo at about -24 dB, and under it the crowd bed and a far bike now and then
   at about -26 dB, ducked while they talk. Everything is disconnected with the line. A rider's playback rate is his own (0.96 to 1.04 by his id: line.rate). */
var noiseBuf=null;
function crowdNoise(cx){ if(noiseBuf&&noiseBuf.sampleRate===cx.sampleRate) return noiseBuf; var n=Math.round(cx.sampleRate*2), b=cx.createBuffer(1,n,cx.sampleRate), d=b.getChannelData(0), y=0, z=0; for(var i=0;i<n;i++){ var r=Math.random()*2-1; y+=0.06*(r-y); z+=0.02*(y-z); d[i]=z*6; } noiseBuf=b; return b; }
function handMic(cx,line){
  var N=[], node=function(n){ N.push(n); return n; }, inp=node(cx.createGain()), hp=node(cx.createBiquadFilter()), pk=node(cx.createBiquadFilter()), cp=node(cx.createDynamicsCompressor()), ws=node(cx.createWaveShaper()), lp=node(cx.createBiquadFilter()), dry=node(cx.createGain()), sum=node(cx.createGain());
  hp.type="highpass"; hp.frequency.value=120; pk.type="peaking"; pk.frequency.value=3000; pk.Q.value=0.9; pk.gain.value=3.5;
  cp.threshold.value=-22; cp.knee.value=12; cp.ratio.value=3.2; cp.attack.value=0.004; cp.release.value=0.14;
  var cv=new Float32Array(257); for(var i=0;i<257;i++){ var x=i/128-1; cv[i]=Math.tanh(x*1.6)/Math.tanh(1.6); } ws.curve=cv;
  lp.type="lowpass"; lp.frequency.value=9000; dry.gain.value=1;
  inp.connect(hp); hp.connect(pk); pk.connect(cp); cp.connect(ws); ws.connect(lp); lp.connect(dry); dry.connect(sum);
  var dl=node(cx.createDelay(0.5)), dg=node(cx.createGain()), dlp=node(cx.createBiquadFilter()); dl.delayTime.value=0.13; dg.gain.value=Math.pow(10,-24/20); dlp.type="lowpass"; dlp.frequency.value=3200; lp.connect(dl); dl.connect(dlp); dlp.connect(dg); dg.connect(sum);
  var bed=node(cx.createBufferSource()), bg=node(cx.createGain()), bl=node(cx.createBiquadFilter()); bed.buffer=crowdNoise(cx); bed.loop=true; bl.type="lowpass"; bl.frequency.value=1500; bg.gain.value=0; bed.connect(bl); bl.connect(bg); bg.connect(sum);
  var bike=node(cx.createOscillator()), bkg=node(cx.createGain()), bkl=node(cx.createBiquadFilter()); bike.type="sawtooth"; bike.frequency.value=70; bkl.type="lowpass"; bkl.frequency.value=420; bkg.gain.value=0; bike.connect(bkl); bkl.connect(bkg); bkg.connect(sum);
  var master=node(cx.createGain()); sum.connect(master); master.connect(cx.destination);
  var rt=Number(line&&line.rate)||1; rt=Math.max(0.96,Math.min(1.04,rt));
  return { input:inp, nodes:N, rate:rt, start:function(t,total){
    var lv=Math.pow(10,-26/20), g0=bg.gain, g1=bkg.gain; try{ g0.setValueAtTime(lv*1.6,t); g0.linearRampToValueAtTime(lv*0.35,t+0.08); g0.setValueAtTime(lv*0.35,t+Math.max(0.1,total-0.1)); g0.linearRampToValueAtTime(lv*1.6,t+total+0.5); g0.linearRampToValueAtTime(0,t+total+0.9);
      var at=t+0.4+Math.random()*Math.max(0.2,total-1.2); g1.setValueAtTime(0,t); g1.setValueAtTime(0,at); g1.linearRampToValueAtTime(lv*0.5,at+0.5); g1.linearRampToValueAtTime(0,at+1.4); bike.frequency.setValueAtTime(70,at); bike.frequency.linearRampToValueAtTime(110,at+1.2);
      bed.start(t); bed.stop(t+total+1); bike.start(t); bike.stop(t+total+1.6); }catch(e){} } };
}
function begin(me,cx){
  if(cx.state!=="running"){   /* (asleep: woken and looked at again until the line's time is up) */
    me.why="asleep"; try{ cx.resume&&cx.resume(); }catch(e){}
    me.timers.push(setTimeout(function(){ if(D.cur===me&&!me.started&&!me.fin) begin(me,cx); },160));
    return;
  }
  if(me.sl!==sliced()){ me.sl=sliced(); me.packs=packsOfPlan(me.keys,me.seed); fetchFor(me,cx,Object.keys(me.packs),1); return; }   /* (the decoder was measured while this line was loading) */
  if(me.line&&typeof me.line.still==="function"){ var st=true; try{ st=me.line.still()!==false; }catch(e){} if(!st){ letGo(me,"stale"); return; } }   /* (2026-12-28) what the line says is still true as its sound begins (a leader passed while it loaded is not called the leader: announce.js line.still) */
  me.started=true;
  var pl=plan(me.line.units,me.line.who,me.seed,cx.sampleRate,true);   /* only takes whose packs are in memory (the ones play() loaded) */
  if(!pl){ me.started=false; letGo(me,"pack"); return; }
  if(MX.Joins) try{ MX.Joins.fit(pl,me.line,D); }catch(e){}   /* (2026-12-28) the joins inside a sentence as the owner asked: 30 to 90 ms of silence heard, no step over 2 dB (joins.js) */
  var t=Math.max(cx.currentTime+0.02,D.busy||0);   /* on the AUDIO clock: never before the previous line has really ended (a slow device's clock may run behind the wall clock) */
  try{
    var mic=/^(V\d+|R_[a-z0-9]+|L)$/.test(W(me.line.who))?handMic(cx,me.line):null, pr=mic?mic.rate:1; if(pr!==1){ pl.items.forEach(function(x){ x.pr=pr; }); pl.total/=pr; }
    me.plan=pl; me.t=t; me.snd=schedule(cx,mic?mic.input:cx.destination,pl.items,t,level(me.line)); me.cx=cx; if(mic){ me.snd.nodes.push.apply(me.snd.nodes,mic.nodes); mic.start(t,pl.total); }
    D.st.played++; var first=now()-me.t0; D.st.firstMs.push(Math.round(first)); if(D.st.firstMs.length>200) D.st.firstMs.shift();
    D.last={units:me.line.units.slice(),plan:pl.items.map(function(x){ return {unit:x.unit,at:x.at,dur:x.dur,take:x.take}; }),t0:t,total:pl.total,who:W(me.line.who)};
    D.busy=t+pl.total+0.03; me.wall=now()+(pl.total+1.5)*2000;
    var w8=(t-cx.currentTime)*1000, b=me.begins; me.begins=null; if(b){ if(w8<60) b(); else me.timers.push(setTimeout(function(){ if(D.cur===me&&!me.fin) b(); },w8-20)); }   /* the words, now */
    poll(me,t+pl.total+0.04);
  }catch(e){ D.st.unloaded++; me.started=false; letGo(me,"pack"); }
}
/* the end of a line is when the audio clock says so (the wall clock only as a watchdog if the audio clock stands still) */
function poll(me,endCtx){
  if(D.cur!==me||me.fin) return;
  var left=endCtx-me.cx.currentTime;
  if(left<=0||now()>me.wall){ finish(me); return; }
  me.timers.push(setTimeout(function(){ poll(me,endCtx); },Math.max(8,Math.min(60,left*1000))));
}
function stop(how){
  var me=D.cur; if(!me) return 0; D.cur=null; me.fin=true; me.timers.forEach(clearTimeout); me.done=null;
  if(me.snd&&me.cx){
    var cx=me.cx, t=cx.currentTime, m=me.snd.master, at=t, fo=0.012, X=null;
    if(how==="soft"&&me.line&&me.line.xch&&MX.Exchanges){ try{ X=MX.Exchanges.cutAt(me.line,me.t,t); }catch(e){ X=null; } if(X&&X.at>=t&&X.at<t+1.5){ at=X.at; fo=X.fade; } }   /* (an exchange ends with the turn now speaking, or fades: exchanges.js) */
    D.busy=Math.min(D.busy,at+fo+0.008);
    try{ m.gain.cancelScheduledValues(at); m.gain.setValueAtTime(m.gain.value,at); m.gain.linearRampToValueAtTime(0,at+fo); }catch(e){}
    me.snd.nodes.forEach(function(n){ try{ if(n.stop) n.stop(at+fo+0.004); }catch(e){} });
    setTimeout(function(){ me.snd.nodes.forEach(function(n){ try{ n.disconnect(); }catch(e){} }); },Math.round((at+fo-t)*1000)+80);
    return Math.round((at-t)*1000);
  }
  return 0;
}

/* ---------------- "Hear them": two recorded lines through the voice queue (captions, ducking, roar as in a race) ---------------- */
function hearLines(){
  var h=D.idx&&D.idx.hear, out=[], c=clips();
  function mk(keys){ var us=keys.map(function(k){ return k.slice(2); }); return {who:keys[0].charAt(0)==="A"?"b":"a",units:us,text:us.join(" "),say:us.join(" ")}; }
  /* only the list made at cut time (index.hear) is used: a line built from whatever clips come first is nonsense text */
  if(h&&h.length) h.forEach(function(ks){ if(ks&&ks.length&&ks.every(function(k){ return c[k]; })) out.push(mk(ks)); });
  return out;
}
function canHear(){ return on()&&hearLines().length>0; }
function hear(cb){
  cb=cb||{}; var V=g.BGVoice; if(!V||!on()) return {queued:0,said:""};
  var ls=hearLines(), q=0, said=[];
  ls.slice(0,2).forEach(function(l,i){
    l.tier=i?"T1":"T2"; l.id="hear"+i; said.push(l.text);
    warm(l);
    var got=null; try{ got=V.speak(l.text,{who:l.who,say:l.text,tier:l.tier,interrupt:i===0,priority:2,ttl:30000,line:l,
      onStart:function(){ if(cb.onLine) try{ cb.onLine(i,l.text,ls.length); }catch(e){} },
      onEnd:function(it,cut){ if(i===Math.min(ls.length,2)-1&&cb.done) try{ cb.done(ls.length,!!cut); }catch(e){} }}); }catch(e){ got=null; }
    if(got!=null) q++;
  });
  return {queued:q,said:said.join(" ")};
}

/* the page's "Hear it": a name as they will say it (the units of one line, Adam's voice), through the voice queue */
function sayUnits(units,text,cb){ var V=g.BGVoice; if(!V||!on()||!units||!units.length) return false; var l={id:"say"+Date.now(),who:"a",text:text,say:text,units:units,tier:"T1"}; if(!hasLine(l)) return false; warm(l); try{ V.stop(); return V.speak(text,{who:"a",say:text,tier:"T1",interrupt:true,priority:2,ttl:15000,line:l,onEnd:cb||null})!=null; }catch(e){ return false; } }

MX.BoothClips={addName:addName,init:init,ready:ready,available:available,on:on,setOn:setOn,has:has,pairOk:pairOk,sayUnits:sayUnits,hasLine:hasLine,warm:warm,warmAhead:warmAhead,play:play,stop:stop,hear:hear,canHear:canHear,plan:plan,
  stats:function(){ var s=D.st; return {played:s.played,captionOnly:s.captionOnly,dropped:s.dropped,why:s.why,missing:s.missing,missingKeys:s.missingKeys.slice(),late:s.late,unloaded:s.unloaded,fetches:s.fetches,ahead:s.ahead||0,
      fetchedBytes:s.fetchedBytes,decoded:s.decoded,decodedMs:Math.round(s.decodedMs||0),evicted:s.evicted,firstMs:s.firstMs.slice(),lines:s.lines}; },
  memory:function(){ var n=0; for(var k in D.packs) if(D.packs[k].state==="ready") n++; return {bytes:used()+usedRaw(),packs:n,budget:budgetAll(),sliced:sliced(),mp3:usedRaw()}; },
  last:function(){ return D.last||null; },
  _schedule:schedule,_loadPack:loadPack,_D:D,_gap:gapMs,_ctx:ctx};
/* the page asks for the booth on its own: no index.json = nothing changes anywhere (a test sets window.__boothNoAuto first and calls init itself) */
if(typeof window!=="undefined"&&!window.__boothNoAuto) setTimeout(function(){ try{ MX.BoothClips.init(); }catch(e){} },0);
})(typeof window!=="undefined"?window:globalThis);
