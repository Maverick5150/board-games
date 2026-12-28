/* Board Games — the voice (window.BGVoice): speech and captions for any game's commentators. Shared, no dependencies.
   First user: the Motocross War announcers (mxwar/announce.js), two voices: "a" (the lead caller) and "b" (the analyst).
     BGVoice.speak(text, {who:"a"|"b", say, tier:"T0".."T3", priority:0..3, interrupt, ttl, line, onStart, onEnd})   -> id (null when Off)
     BGVoice.stop()                         stop the line playing and clear the queue
     BGVoice.mode("voice"|"captions"|"off") / BGVoice.on() / BGVoice.off() / BGVoice.volume(0..1)
     BGVoice.onCaption(fn)                  fn({id, text, who, name, state:"start"|"end", lv}) for the page's own caption UI (lv: the line's level 0..3, or null)
     BGVoice.captions(host, {names})        or the built-in caption strip (ui/voice.css, loaded on demand)
     BGVoice.onStart(fn) / BGVoice.onEnd(fn) the duck hook: lower the game's music while a line plays
     BGVoice.ready() / BGVoice.onReady(fn)  {ready, engine:"native"|"speech"|"captions"|"clips", voices (how many it can use), unlocked, why, info (what was found when there is no voice), level (the quality tier of the voice used), lower (always false now)}
     BGVoice.status([{mode}])               THE PLAIN STATEMENT of the voice for a Menu: {text: "Voice: ON, English voice Guy Online (Natural) [natural quality]." | "Voice: OFF because ..., captions only.", short, ok, level, engine, voiceA, voiceB, why, reason, found, bridge, last}
     BGVoice.test()                         two test lines (the caller, then the analyst) said at once; returns {queued, status}
     BGVoice.unlock()                       from a user tap (done automatically on the first tap or key: iOS needs it)
     BGVoice.voices() / BGVoice.setVoice(who, name) / BGVoice.configure({rate:{a,b}, pitch:{a,b}, names:{a,b}})   voices(): the English voices the device has, best first, each {name, label, lang, tier, tierLabel, q, male, local, net}; setVoice(who, "") = Auto
     BGVoice.useClips(fn)                   optional: fn(line) -> URL of a pre-recorded clip of that exact line (played first), or null
     BGVoice.useEngine({play(line,done,started)->true if it took the line, stop(), withVoice: true = started() is called when its sound begins and the words wait for it})   optional: a recorded-voice player (stitched clips); tried first,
                                            the device voices are the fallback for a line it declines
   Engines, in order: the Board Games app's bridge (window.AndroidTV on the Fire TV app, window.BoardGamesApp on the phone app: speak / stop /
   voices / ttsReady / ttsStatus / ttsChosen, Android's own text to speech), else the browser's Web Speech API (iPhone Safari, Android Chrome, desktop
   Edge and Chrome), else captions only.
   HOW IT SOUNDS (v48, the CEO 2026-12-20: "the announcers sound so robotic. I want them to sound normal, like human beings talking"): a stock device
   voice sounds robotic when it is pitched down, slowed down and made to read one long sentence in one breath, so none of that is done any more.
     (2026-12-21, the CEO: "There should be no woman announcers at all. There needs to be 2 male announcers": the order below now applies INSIDE the class of men: a known
       man (quality 40 or better) first, then a voice of unknown gender, then a woman's voice last, pitched low and said plainly in the Menu; see gclass(), lowOf() and nativeAuto().)
     1 THE VOICE: among the men the best English voice wins, by QUALITY (natural / neural / online natural voices first, then Siri, premium, enhanced,
       Google's own voices, plain standard voices, and last the old robots: eSpeak, Pico, old desktop SAPI, compact). A man's voice is only a tie-break
       between voices of the same quality (the old men-only rule is gone: a good natural voice of anyone beats a robotic man). Two announcers get two
       different voices when the device has a second voice nearly as good, else one voice with a few percent of pitch and speed apart. The player may
       pick the voice himself (BGVoice.setVoice, the Menu's and the lobby's "Announcer voice"; Auto = this ranking).
     2 THE DELIVERY: natural pitch and speed (about 0.95-1.07 and 1.0-1.2, lifted a little by the line's level, never pitched down), a few percent of
       variation per line, the lines cut into short phrases at the commas and sentence ends and spoken one phrase at a time with a breath between
       (120-300 ms: the punctuation drives the pause, the rise of a question and the fall of a full stop), the first phrase a little higher and the last
       a little lower and slower, a crash's "Oh no" slower and lower, an excited "Whoa!" higher and quicker.
     3 THE TEXT: nothing is read as letters or symbols: ALL-CAPS words, digits, # & % ... and dashes are put into the words a broadcaster says.
   4 THE SHOUT (brief 71, the CEO 2026-12-22: "the announcers should show enthusiasm in their voice when anything major happens"; OPT-IN: a game passes speak(..., {energy:"lively"|"fired"}),
     a call without it is delivered exactly as above, bit for bit): a BIG (T2) or HUGE (T3) line gets a CONTOUR instead of a flat lift: a shout opener ("Oh!", "Down he goes!") first, at the
     highest pitch, then SHORT phrases with short breaths (60-130 ms, breathless, not read) whose pitch RISES across the line and ends up, never down; the phrase with the rider's name (the
     stressed one) is a touch higher and slower; rate 1.2-1.4 (HUGE) with pitch 1.17-1.38 (the ceilings are 1.48 and 1.42: Android's engine clamps to 0.5-2 and a stock voice stays clear
     below those; nothing is ever pitched DOWN). Loudness steps with the level (calm 0.80 of the master, lively 0.88, BIG 0.95, HUGE the master; never above it). energy "lively" lifts 55 % as far.
   A voice that fails twice before it ever spoke (an online voice with no internet) is dropped for the next best one.
   One line at a time; an interrupt cuts a lower line; a line that waited past its ttl is dropped (a late line is a wrong fact); the page hidden
   = stop and clear. Every engine call is guarded: a failing engine falls back to captions, never to an error. */
(function(g){
"use strict";
if(g.BGVoice) return;
var doc=g.document||null;
var NOW=function(){ return (g.performance&&g.performance.now)?g.performance.now():Date.now(); };
var SRC=(function(){ try{ var c=doc&&doc.currentScript; return c&&c.src?c.src:""; }catch(e){ return ""; } })();

var S={mode:"voice",vol:1,engine:null,ready:false,unlocked:false,q:[],cur:null,seq:0,bridge:null,list:[],pick:{a:null,b:null},chosen:{a:null,b:null},
  names:{a:"Caller",b:"Analyst"},rate:{a:1,b:0.97},pitch:{a:1,b:1},same:false,clips:null,caps:[],starts:[],ends:[],readyFns:[],strips:[],native:{},
  hidden:!!(doc&&doc.visibilityState==="hidden"),waitT:null,initDone:false,spoke:false,fails:0,cleared:false,why:"",info:"",told:"",nat:null,
  /* level = the quality tier of the voice that speaks ("natural" | "good" | "standard" | "basic"), or "oldapp" (an old app's own voice), "blind" (the engine's default voice,
     none listed), "" none; lower is kept for the old callers and is always false (nothing is pitched down any more); bk = the app's bridge
     ("none" no app, "nospeech" an app with no speech at all, "old" no ttsChosen(), "new"); bst / binfo = what the app said (ttsStatus / ttsInfo);
     found = what the browser's voice list held; last = the last line sent to an engine; silent = lines in a row that an engine never started;
     bad = voices dropped after failing before they ever spoke; vf = their failure counts; okv = voices that did speak */
  level:"",lower:false,bk:"none",bst:"",binfo:"",found:null,last:null,silent:0,sent:0,started:0,blind:false,bad:{},vf:{},okv:{}};
function call(fns,arg){ for(var i=0;i<fns.length;i++){ try{ fns[i](arg); }catch(e){} } }
function words(t){ var m=String(t||"").match(/[A-Za-z0-9'’-]+/g); return m?m.length:0; }
function clampN(x,a,b){ return Math.max(a,Math.min(b,x)); }

/* ---------------- THE DELIVERY ----------------
   [rate, pitch] by the line's level (T0 calm, T1 lively, T2 BIG, T3 HUGE: the commentator's intensity). 1 is the voice's own natural speed and pitch. */
var DEL={T0:[1.00,0.98],T1:[1.06,1.00],T2:[1.13,1.04],T3:[1.20,1.07]};
var CRASHEV={crash_remount:1,crash_out:1,crash_pile:1,multi_crash:1}, BADCRASH={crash_out:1,multi_crash:1};
function levelKey(it){ return DEL[it.tier]?it.tier:"T1"; }
function rateOf(it){ return clampN((S.rate[it.who]||1)*DEL[levelKey(it)][0],0.5,2); }          /* the line's base speed (the estimate and the guard use it) */
function pitchFor(it){ return clampN(pitchOf(it.who)*DEL[levelKey(it)][1],0.5,2); }
var PAUSE={",":120,".":240,"!":190,"?":260,"…":300};
function estMs(it){
  var w=words(it.say||it.text), r=rateOf(it), n=it.dl?it.dl.chunks.length:(1+Math.floor(w/9)), p=0;
  if(it.dl) it.dl.chunks.forEach(function(c,i){ if(i<n-1) p+=c.pause; }); else p=(n-1)*170;
  return Math.round(w/(2.6*r)*1000+400+p);
}
function readMs(it){ return Math.max(1600,words(it.text)*340+600); }

/* text a speech engine reads the way a broadcaster talks: numbers as words, ALL-CAPS never shouted or spelled, symbols never read out */
var NW1=["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];
var NW10=["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
function nw(n){ n=Math.floor(+n||0); if(n<0) return "minus "+nw(-n); if(n<20) return NW1[n]; if(n<100) return NW10[(n/10)|0]+(n%10?"-"+NW1[n%10]:""); if(n<1000) return NW1[(n/100)|0]+" hundred"+(n%100?" "+nw(n%100):""); if(n<1000000) return nw((n/1000)|0)+" thousand"+(n%1000?" "+nw(n%1000):""); return String(n); }
function nord(n){ var w=nw(n), m=/^(.*?)([a-z]+)$/.exec(w), pre=m?m[1]:"", last=m?m[2]:w, X={one:"first",two:"second",three:"third",five:"fifth",eight:"eighth",nine:"ninth",twelve:"twelfth"}; if(X[last]) return pre+X[last]; if(/y$/.test(last)) return pre+last.slice(0,-1)+"ieth"; return pre+last+"th"; }
function yw(y){ var r=y%100; if(y>=2000&&y<=2009) return y===2000?"two thousand":"two thousand "+nw(r); if(y>=1910&&y<2000) return "nineteen "+(r<10?"oh "+nw(r):nw(r)); if(y>=2010&&y<2100) return "twenty "+nw(r); return nw(y); }
var SPELLED=setOf("USA TV UK AMA GP DJ MC PR MVP USGP FIM SVRA AMA");   /* a known abbreviation read as its letters */
var CAPSWORD=setOf("WOW YES THE AND BIG WAR WIN NOW OH NO ALL OUT ONE TWO TEN TOP GOT HIT RUN FAST LAST LEAD DOWN HOLD BACK WHAT THIS THAT HERE THEY WILL WHEN FROM WITH JUST OVER INTO LOOK GONE DONE NICE GOOD HARD WHOA OOPS OUCH STOP HUGE GO GOES LAP LAPS RACE DROP GATE WHOOPS FLAG FINAL MAIN");   /* a word that happens to be in capitals */
function humanize(t){
  t=String(t==null?"":t);
  t=t.replace(/[‘’]/g,"'").replace(/[“”"]/g,"").replace(/…/g,"...");
  t=t.replace(/\bvs\.?(?=\s)/gi,"versus").replace(/&/g," and ").replace(/%/g," percent").replace(/#\s*(\d+)/g,function(m,d){ return "number "+nw(+d); });
  t=t.replace(/(\d+)\.(\d+)/g,function(m,a,b){ return nw(+a)+" point "+b.split("").map(function(d){ return NW1[+d]; }).join(" "); });
  t=t.replace(/\b(\d+)(st|nd|rd|th)\b/g,function(m,d){ return nord(+d); });
  t=t.replace(/\b(\d+)\b/g,function(m,d){ var v=+d; return d.length===4&&v>=1900&&v<2100?yw(v):nw(v); });
  t=t.replace(/\b[A-Z]{2,}\b/g,function(w){ if(w==="OK") return "okay"; var nv=(w.match(/[AEIOUY]/g)||[]).length; if(!CAPSWORD[w]&&(SPELLED[w]||nv===0||w.length<=2||(w.length<=4&&nv<=1))) return w.split("").join(" "); return w.charAt(0)+w.slice(1).toLowerCase(); });   /* a word in capitals is never shouted: "HUGE" is "Huge", "LCQ" is "L C Q" */
  t=t.replace(/\s*[—–]\s*|\s+-\s+/g,", ").replace(/[:;]/g,",").replace(/[()\[\]{}]/g," ").replace(/[#@*_~^|<>=+\\\/]/g," ");
  t=t.replace(/\s*\.{2,}\s*/g,"… ").replace(/\s+/g," ").replace(/\s+([.,!?…])/g,"$1").replace(/,\s*,/g,",").replace(/([.!?…]),/g,"$1").replace(/,\s*([.!?…])/g,"$1");
  return t.trim();
}
var INTER=/^(oh|ooh|ohh|whoa|woah|wow|ouch|no|yes|hey|man|boy|well|look|uh oh|oh no|oh my|goodness|gosh|yikes|whew|phew|and there|there it is|here we go|here he comes|and away)\b/i;
function nwords(s){ var m=String(s).match(/[A-Za-z0-9'’-]+/g); return m?m.length:0; }
/* a line cut into the phrases a person says in one breath: [{t, end, inter, pause}]. Sentence ends and commas make the cuts; a short sentence stays whole
   (an interjection "Oh," apart); a long one is cut at its commas into phrases of 3 words or more, and a long phrase with no comma at an "and / but / with". */
function chunkify(text){
  text=String(text||"").replace(/\s+/g," ").trim(); if(!text) return [];
  var sents=text.match(/[^.!?…]+(?:[.!?…]+|$)/g)||[text], out=[];
  sents.forEach(function(s){
    s=s.trim(); if(!s) return;
    var em=/[.!?…]+$/.exec(s), endc=em?em[0].charAt(em[0].length-1):"", body=(em?s.slice(0,s.length-em[0].length):s).trim(), pieces, i;
    if(!body) return;
    if(nwords(body)<=7){
      pieces=[body];
      var im=/^([^,]{2,16}),\s+(.+)$/.exec(body);   /* "Oh, Smith goes down hard": the interjection is its own phrase */
      if(im&&nwords(im[1])<=2&&INTER.test(im[1])) pieces=[im[1]+",",im[2]];
    } else {
      var raw=body.split(/,\s*/).filter(Boolean); pieces=[];
      raw.forEach(function(p,k){ pieces.push(k<raw.length-1?p+",":p); });
      /* a phrase under 3 words joins the next one (an opening interjection of 1-2 words stays alone) */
      for(i=0;i<pieces.length-1;i++){ if(nwords(pieces[i])<3&&!(i===0&&INTER.test(pieces[i]))){ pieces[i+1]=pieces[i]+" "+pieces[i+1]; pieces.splice(i,1); i--; } }
      if(pieces.length>1&&nwords(pieces[pieces.length-1])<3){ var l2=pieces.pop(); pieces[pieces.length-1]=pieces[pieces.length-1]+" "+l2; }
      /* a long phrase with no comma: breathe at the "and / but / while / with / because" nearest its middle */
      for(i=0;i<pieces.length;i++){
        var wsx=pieces[i].split(" "); if(wsx.length<13) continue;
        var best=-1, bd=99, k2;
        for(k2=4;k2<wsx.length-3;k2++) if(/^(and|but|while|with|because|as|before|after)$/i.test(wsx[k2])&&Math.abs(k2-wsx.length/2)<bd){ best=k2; bd=Math.abs(k2-wsx.length/2); }
        if(best>0){ pieces.splice(i,1,wsx.slice(0,best).join(" ")+",",wsx.slice(best).join(" ")); i++; }
      }
    }
    pieces.forEach(function(p,k){
      var last=k===pieces.length-1, e=last?(endc==="."&&/\.{2,}|…/.test(em[0])?"…":endc||"."):",", txt=p.replace(/[,.!?…]+$/,"").trim();
      if(!txt) return;
      var inter=k===0&&nwords(txt)<=3&&INTER.test(txt)&&(pieces.length>1||e==="!"||e==="…"||sents.length>1);
      out.push({t:txt+(e==="…"?".":e),end:e,inter:inter,pause:inter?(e==="!"?190:150):PAUSE[e]||240});
    });
  });
  /* never more than 5 phrases: the smallest neighbours join */
  while(out.length>5){ var mi=0, ms=1e9; for(var j=0;j<out.length-1;j++){ var sz=nwords(out[j].t)+nwords(out[j+1].t); if(sz<ms){ ms=sz; mi=j; } } var a=out[mi], b=out[mi+1]; out.splice(mi,2,{t:a.t.replace(/[,.!?]+$/,"")+", "+b.t,end:b.end,inter:false,pause:b.pause}); }
  return out;
}
function hash(s){ var h=2166136261; s=String(s); for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; }
/* a line as the engine gets it: its phrases, each with its own speed, pitch and the breath after it. Human, not flat: a little different line to line (the same
   words always the same), a lift on the first phrase and a settling on the last, a question rising, an excited "Whoa!" up and quick, a crash call slower and lower. */
function deliver(it){
  if(it.energy&&(it.tier==="T2"||it.tier==="T3")) return deliverX(it);   /* the opt-in shout for a BIG / HUGE line */
  var ev=(it.line&&it.line.ev)||it.ev||"", crash=!!CRASHEV[ev], bad=!!BADCRASH[ev];
  var B=DEL[crash?"T2":levelKey(it)], lv=+((crash?"T2":levelKey(it)).charAt(1));
  var parts=chunkify(humanize(it.say)); if(!parts.length) parts=[{t:String(it.say||it.text||""),end:".",inter:false,pause:240}];
  var n=parts.length, h=hash(it.say), jr=((h%9)-4)*0.005, jp=(((h>>>4)%9)-4)*0.006, wr=S.rate[it.who]||1, wp=pitchOf(it.who);
  var chunks=parts.map(function(c,i){
    var r=B[0]*wr*(1+jr), p=B[1]*wp*(1+jp), first=i===0, last=i===n-1;
    if(n>1) p*=1+0.03*(1-2*i/(n-1));                       /* phrase by phrase the voice settles: the first a little higher, the last a little lower */
    var ooh=crash&&first&&c.inter;                          /* a crash's "Oh no": slower and lower, not lifted by its "!" */
    if(!ooh){ if(c.end==="?"){ p*=1.04; r*=0.98; } else if(c.end==="!"){ p*=1.03; r*=1.02; } else if(c.end==="…"){ r*=0.94; } }
    if(last&&n>1) r*=0.97;                                  /* the last phrase slows a touch */
    if(crash){ if(ooh){ r*=bad?0.80:0.84; p*=bad?0.87:0.91; } else { r*=bad?0.93:0.98; p*=bad?0.96:0.99; } }
    else if(first&&c.inter&&lv>=2){ p*=1.04; r*=1.03; }     /* an excited "Whoa!": higher and quicker */
    return {t:c.t,r:+clampN(r,0.75,1.28).toFixed(3),p:+clampN(p,0.5,1.13).toFixed(3),pause:c.pause,inter:c.inter,end:c.end};
  });
  return {chunks:chunks,ev:ev};
}

/* ---------------- THE SHOUT (opt-in, see the header) ----------------
   Per tier: p0 = the pitch lift where the phrase starts, p1 = the peak (the opener, and where the phrase ends: the line ends up), rb = the rate lift of the body, ro = the rate lift
   of the shout opener, pause = the breath after a phrase. All lifts are multiplied by the energy (fired 1, lively 0.55) and every value is clamped (PMAX, RMAX): nothing is pitched down. */
var SHOUT={T2:{p0:0.09,p1:0.22,rb:0.21,ro:0.30,pause:[80,150]},T3:{p0:0.17,p1:0.38,rb:0.35,ro:0.45,pause:[60,130]}};
var ENERGY={fired:1,lively:0.55}, PMAX=1.42, RMAX=1.48;
var VOLSTEP={fired:{T0:0.80,T1:0.88,T2:0.95,T3:1},lively:{T0:0.86,T1:0.92,T2:0.97,T3:1}};
/* the loudness of a line: the master times the step of its level (a game that did not opt in: the master, as before); never above the master */
function volOf(it){ var st=it&&it.energy&&VOLSTEP[it.energy]; return clampN(S.vol*(st?(st[levelKey(it)]||1):1),0,1); }
var SPLITW=/^(and|but|with|into|from|as|on|at|in|by|for|past|around|over|through|before|after|while|to)$/i;
/* the phrases of a shout: short ones. [{t, end, opener, name}] ; a sentence of up to 4 words stays whole, a longer one is cut at its commas, a long one without commas after a leading name
   or at a joining word near its middle; at most 6 phrases */
function splitX(body){
  var n=nwords(body), im=/^([^,]{2,16}),\s+(.+)$/.exec(body), pieces, i, r;
  if(im&&nwords(im[1])<=3&&INTER.test(im[1])){ r=splitX(im[2]); r.unshift(im[1]); r.kind="comma"; return r; }   /* "Oh, Smith goes down hard": the interjection is its own phrase */
  if(n<=4){ r=[body]; r.kind="whole"; return r; }
  pieces=body.split(/,\s*/).filter(Boolean);
  if(pieces.length>1){
    for(i=0;i<pieces.length-1;i++){ if(nwords(pieces[i])<2&&!(i===0&&INTER.test(pieces[i]))){ pieces[i+1]=pieces[i]+" "+pieces[i+1]; pieces.splice(i,1); i--; } }
    if(pieces.length>1&&nwords(pieces[pieces.length-1])<2){ var l=pieces.pop(); pieces[pieces.length-1]+=" "+l; }
    pieces.kind="comma"; return pieces;
  }
  var w=body.split(/\s+/), k=0;
  while(k<w.length&&k<3&&((/^[A-Z][A-Za-z'’.-]*$/.test(w[k])&&!SENTST.test(w[k]))||(k>0&&/^[A-Za-z]+(?:-[A-Za-z]+)+[,.!?]?$/.test(w[k])))) k++;   /* a leading name run: "Fredrik Noren | takes the win" (a respelled hard name, "Aaron pless-in-jer", is one name) */
  if(k>=1&&w.length-k>=2){ r=[w.slice(0,k).join(" "),w.slice(k).join(" ")]; r.kind="name"; return r; }
  var best=-1, bd=99, j;
  for(j=2;j<=w.length-2;j++) if(SPLITW.test(w[j])&&Math.abs(j-w.length/2)<bd){ best=j; bd=Math.abs(j-w.length/2); }
  if(best>0){ r=[w.slice(0,best).join(" "),w.slice(best).join(" ")]; r.kind="conj"; return r; }
  r=[body]; r.kind="whole"; return r;
}
var SENTST=/^(?:He|She|It|The|A|An|And|But|Or|That|This|There|These|Those|What|Here|Look|Oh|Wow|Whoa|No|Yes|Yeah|His|Her|Their|My|Our|Your|They|We|You|I|Now|So|Then|Down|Up|Out|Off|On|In|At|By|To|For|From|With|After|Before|Over|Under|Through|Into|All|Every|Each|Both|Some|Any|Only|Even|Still|Already|Again|Never|Always|Back|Away|Right|Left|Just|Not|One|Two|Three|Four|Five|First|Second|Third|Fourth|Fifth|Last|Next|Lap|Laps|Okay|Well|Great|Good|Big|Huge|Is|Are|Was|Were|Do|Does|Did|Can|Will|Would|Could|Should|How|Who|When|Where|Why|Go|Come|Get|Give|Let|Make|Take|Watch|See|Hold|Hang|Wait|Almost|Nobody|Everybody|Someone|Nothing|Something)(?:['\u2019](?:s|re|ll|ve|d|m|t))?$/;
function chunkifyX(text){
  text=String(text||"").replace(/\s+/g," ").trim(); if(!text) return [];
  var sents=text.match(/[^.!?…]+(?:[.!?…]+|$)/g)||[text], out=[];
  sents.forEach(function(s,si){
    s=s.trim(); if(!s) return;
    var em=/[.!?…]+$/.exec(s), endc=em?em[0].charAt(em[0].length-1):"", body=(em?s.slice(0,s.length-em[0].length):s).trim(); if(!body) return;
    var pieces=splitX(body), whole=pieces.kind==="whole"&&nwords(body)<=4&&si===0&&sents.length>1;
    pieces.forEach(function(p,k){
      var last=k===pieces.length-1, e=last?(endc==="…"?".":endc||"."):",";
      /* the shout opener: the first short phrase when more follows it ("Oh," / "Down goes Smith," / "He's through!"): spoken first, highest, as a call */
      var op=out.length===0&&((pieces.kind==="comma"&&pieces.length>1&&k===0&&nwords(p)<=3)||(whole&&(e==="!"||INTER.test(p))));
      out.push({t:p+(op?"!":e),end:op?"!":e,opener:!!op,sf:k===0});
    });
  });
  while(out.length>6){ var mi=-1, ms=1e9, j; for(j=1;j<out.length-1;j++){ if(out[j].opener||out[j+1].opener) continue; var sz=nwords(out[j].t)+nwords(out[j+1].t); if(sz<ms){ ms=sz; mi=j; } } if(mi<0) break; out.splice(mi,2,{t:out[mi].t.replace(/[,.!?]+$/,"")+", "+out[mi+1].t,end:out[mi+1].end,opener:false,sf:out[mi].sf}); }
  return out;
}
/* which phrase carries the stress: the first that holds a rider's name (a slot of the line's template), else the first capitalised word that does not open a sentence, else the last */
function stressOf(chunks,spoken){
  var names=[], i, k;
  try{ var ps=spoken&&spoken.parts; if(ps) ps.forEach(function(x){ if(x&&x.t==="slot"&&x.s&&(x.rid!=null||/^(rider|last|num|you|by|other|otherLast|p[1-5]|last[1-5]|a|b|c|cutRider|bubble|star|riders|others|lapper|champion|champ|next|old|first|second|third)$/.test(x.k))) names.push(humanize(String(x.s)).toLowerCase()); }); }catch(e){}
  for(i=0;i<chunks.length;i++){ if(chunks[i].opener) continue; var lt=chunks[i].t.toLowerCase(); for(k=0;k<names.length;k++) if(names[k]&&lt.indexOf(names[k])>=0) return i; }
  for(i=0;i<chunks.length;i++){ if(chunks[i].opener) continue; var ws=chunks[i].t.replace(/[,.!?…]+$/,"").split(" "); for(k=chunks[i].sf?1:0;k<ws.length;k++) if(/^[A-Z][a-z]/.test(ws[k])&&!SENTST.test(ws[k])) return i; }
  return chunks.length-1;
}
/* a BIG / HUGE line as the engine gets it: the opener shouted, then short phrases whose pitch climbs to the peak and stays there. Same words, same numbers: a line is always delivered the same way (a few thousandths of variation by the words). */
function deliverX(it){
  var tier=it.tier==="T3"?"T3":"T2", B=SHOUT[tier], Kl=ENERGY[it.energy]||1, who=it.who, old=DEL[tier];
  var parts=chunkifyX(humanize(it.say)); if(!parts.length) parts=[{t:String(it.say||it.text||""),end:".",opener:false}];
  var n=parts.length, h=hash(it.say), jr=((h%7)-3)*0.004, jp=(((h>>>4)%7)-3)*0.004, wr=S.rate[who]||1, wp=pitchOf(who), si=stressOf(parts,it.line);
  var hasOp=parts[0].opener, m=n-(hasOp?1:0), j=0, pOld=old[1]*wp, rOld=old[0]*wr, pTop=1+B.p1, pBody=hasOp?pTop:PMAX;   /* the opener is the highest phrase of a line that has one */
  var chunks=parts.map(function(c,i){
    var last=i===n-1, p, r, pause;
    if(c.opener){ p=pTop+0.02; r=1+B.ro; pause=Math.round(B.pause[0]*(tier==="T3"?0.9:1)); }
    else{
      var frac=m>1?j/(m-1):1; j++;
      p=1+B.p0+(B.p1-B.p0)*frac; r=1+B.rb;
      if(i===si){ p+=0.03*(0.6+0.4*frac); r*=0.96; }                    /* the stressed phrase: a touch higher and slower */
      if(last&&n>1) r*=0.98;                                           /* the last phrase holds a little, and does not fall */
      p=Math.min(p,pBody);
      pause=c.end==="!"?B.pause[0]:c.end==="?"?B.pause[1]:c.end==="."?Math.round((B.pause[0]+B.pause[1])/2):B.pause[0]-10;
    }
    p=p*wp*(1+jp); r=r*wr*(1+jr);
    if(Kl<1){ p=pOld+Kl*(p-pOld); r=rOld+Kl*(r-rOld); }                /* Lively: part of the way from the ordinary BIG / HUGE delivery to the full shout (never below it) */
    p=clampN(p,wp*0.98,PMAX); r=clampN(r,0.9,RMAX);
    return {t:c.t,r:+r.toFixed(3),p:+p.toFixed(3),pause:last?0:pause,inter:!!c.opener,end:c.end,shout:true,stress:i===si};
  });
  return {chunks:chunks,ev:(it.line&&it.line.ev)||it.ev||"",shout:true};
}

/* ---------------- engines ---------------- */
function bridgeOf(){
  try{ var b=g.AndroidTV||g.BoardGamesApp||null; if(b&&typeof b.speak==="function"&&typeof b.ttsReady==="function") return b; }catch(e){}
  return null;
}
function hasSpeech(){ try{ return !!(g.speechSynthesis&&g.SpeechSynthesisUtterance); }catch(e){ return false; } }
function offline(){ try{ return !!(g.navigator&&g.navigator.onLine===false); }catch(e){ return false; } }
/* ---------------- which voice: the best QUALITY wins ----------------
   Quality tiers (q): natural 100 (Microsoft Edge "Online (Natural)", neural, Google natural), Siri 96, premium 94, enhanced 84, Google's own Android voices
   (en-us-x-xxx) 82 / 76 as network, Alex 80, Google (Chrome) 78, standard named voices 58, Samsung 40, desktop Windows 46 / old SAPI 28, Apple compact 35,
   the robots (eSpeak, Flite, Pico, Android default) 12. The tier is natural >= 90, good >= 75, standard >= 50, else basic. Among voices of about one quality the
   accent counts a little (US 6, UK 4, other English 2), a man's voice 8 (a tie-break: never more than one tier), a voice that needs the network -4.
   Gender facts (names of men's voices, Google's voice codes) come from Google's voice manifest and the Readium speech voice list; they only break ties. */
function setOf(s){ var o=Object.create(null); s.split(" ").forEach(function(w){ if(w) o[w]=1; }); return o; }
var MALE_NAMES=setOf("aaron alex aman arthur daniel evan gordon jamie lee nathan oliver rishi tom "+   /* Apple */
  "david mark george james richard ravi sean "+                                                       /* Windows */
  "joey matthew stephen gregory russell geraint brian eric "+                                         /* Amazon / Polly style names */
  "andrew guy steffan christopher roger ryan thomas william liam prabhat connor luke chilemba mitchell abeo wayne elimu davis jason tony jacob john jim");   /* Edge "Online (Natural)" */
var FEMALE_NAMES=setOf("samantha victoria vicki karen moira tessa fiona veena kate serena susan allison ava nicky zoe joelle noelle stephanie martha matilda catherine isha tara sangeeta kathy agnes "+
  "zira hazel linda heera eva "+
  "aria jenny michelle ana emma sonia libby maisie natasha hayley clara heather neerja emily leah yan asilia molly ezinne rosa luna imani nancy sara jane "+
  "amy nicole olivia salli joanna kendra kimberly ivy raveena aditi niamh gwyneth ayanda lisa bixby "+
  "female woman girl");
var MALE_CODES=setOf("en-us-x-iom en-us-x-iol en-us-x-tpd en-gb-x-rjs en-gb-x-gbb en-gb-x-gbd en-au-x-aub en-au-x-aud en-in-x-end en-in-x-ene");
var FEMALE_CODES=setOf("en-us-x-tpc en-us-x-iob en-us-x-iog en-us-x-tpf en-us-x-sfg en-gb-x-fis en-gb-x-gba en-gb-x-gbc en-gb-x-gbg en-au-x-aua en-au-x-auc en-in-x-ena en-in-x-enc en-in-x-ahp");
var CODE_NAME={"en-us-x-iom":"US man 1","en-us-x-iol":"US man 2","en-us-x-tpd":"US man 3","en-gb-x-rjs":"UK man 1","en-gb-x-gbb":"UK man 2","en-gb-x-gbd":"UK man 3",
  "en-au-x-aub":"Australian man 1","en-au-x-aud":"Australian man 2","en-in-x-end":"Indian man 1","en-in-x-ene":"Indian man 2"};
var NAT_MALE=/\b(?:google|chrome os) (?:us english (?:3|4|6)|uk english (?:1|3|5)|australian english (?:2|4|5))\b/;
var NAT_FEMALE=/\b(?:google|chrome os) (?:us english (?:1|2|5|7|8)|uk english (?:2|4|6|7)|australian english (?:1|3))\b/;
/* Apple's novelty voices (Zarvox, Bells ...) and its old Eloquence voices are never used; the eSpeak / Flite / Pico robots are used only when nothing better exists */
var NOVELTY=/\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical|junior|ralph|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley|fred|jacques|kathy|bruce|eloquence)\b/i;
var ROBOT=/espeak|e-speak|flite|festival|\bpico\b|svox|mbrola|robot|android default/;
var STOPW=setOf("microsoft google apple amazon chrome os us uk english male female online natural neural premium enhanced compact network local desktop mobile voice united states kingdom australia canada india ireland south africa new zealand en");
function vlang(v){ return String(v.lang||"").replace("_","-").toLowerCase(); }
function genderOf(n){
  var r={g:"",person:""}, m, i, tok, man=false, c=/\b([a-z]{2,3}-[a-z]{2,4})-x-([a-z]{3})\b/.exec(n), code=c?c[1]+"-x-"+c[2]:"";
  m=/(?:([a-z]{2,3}-[a-z]{2,4}-x-[a-z]{3}))?#(fe)?male_?(\d*)/.exec(n);
  if(m){ r.g=m[2]?"f":"m"; r.person=(m[1]||"")+"#"+(m[2]||"")+"male"+m[3]; return r; }
  if((code&&FEMALE_CODES[code])||NAT_FEMALE.test(n)){ r.g="f"; return r; }
  var toks=n.split(/[^a-z0-9À-ɏ]+/);
  for(i=0;i<toks.length;i++){ tok=toks[i]; if(FEMALE_NAMES[tok]||/^smtf\d/.test(tok)){ r.g="f"; return r; } }
  if(code&&MALE_CODES[code]){ r.g="m"; r.person=code; return r; }
  if((m=NAT_MALE.exec(n))){ r.g="m"; r.person=m[0]; return r; }
  for(i=0;i<toks.length;i++){
    tok=toks[i];
    if(MALE_NAMES[tok]){ r.g="m"; r.person=tok; return r; }
    if(tok==="male"||/^smtm\d/.test(tok)) man=true;
  }
  if(man){ r.g="m"; r.person=n.replace(/\([^)]*\)/g,"").replace(/[^a-z0-9]+/g," ").trim(); }
  return r;
}
/* who the voice is (two quality levels of one person are one person): the voice code, else the first word of the name that is not a label */
function personOf(n){
  var c=/\b([a-z]{2,3}-[a-z]{2,4})-x-([a-z]{3})\b/.exec(n); if(c) return c[1]+"-x-"+c[2];
  var t=n.split(/[^a-z0-9]+/); for(var i=0;i<t.length;i++) if(t[i]&&!STOPW[t[i]]&&!/^\d+$/.test(t[i])) return t[i];
  return n;
}
/* a friendlier name for the Menu: Google's codes are not for people; Microsoft's long names are cut to the voice's own name ("Guy Online (Natural)") */
function labelOf(name){
  name=String(name||""); var c=/\b([a-z]{2,3}-[a-z]{2,4})-x-([a-z]{3})\b/.exec(name.toLowerCase()); if(c&&CODE_NAME[c[1]+"-x-"+c[2]]) return CODE_NAME[c[1]+"-x-"+c[2]];
  return name.replace(/^Microsoft\s+/i,"").replace(/\s+-\s+English.*$/i,"").replace(/^Google\s+/i,"Google ").trim()||name;
}
function qualityOf(n){
  if(ROBOT.test(n)) return 12;
  if(/natural|neural|multilingual|wavenet|journey|chirp|studio/.test(n)) return 100;
  if(/\bsiri\b/.test(n)) return 96;
  if(/premium/.test(n)) return 94;
  if(/enhanced/.test(n)) return 84;
  if(/\b[a-z]{2,3}-[a-z]{2,4}-x-[a-z]{3}\b/.test(n)) return /network/.test(n)?76:82;
  if(/\balex\b/.test(n)) return 80;
  if(/\bgoogle\b|chrome os/.test(n)) return 78;
  if(/compact/.test(n)) return 35;
  if(/microsoft/.test(n)) return /desktop/.test(n)?28:46;
  if(/\bsmt[mf]\d|samsung/.test(n)) return 40;
  return 58;
}
function tierOf(q){ return q>=90?"natural":q>=75?"good":q>=50?"standard":"basic"; }
var TIERW={natural:"natural quality",good:"good quality",standard:"standard quality",basic:"basic, robotic quality"};
var CLS=Object.create(null);
function classify(v){
  var key=[v.name,v.voiceURI,v.lang,v.localService===false?"n":"l",v.default?"d":""].join("|");
  return CLS[key]||(CLS[key]=classify1(v));
}
function classify1(v){
  var name=String(v.name||""), n=(name+" "+String(v.voiceURI||"")).toLowerCase(), l=vlang(v), r={ok:false,why:"",g:"",person:"",label:name,q:0,tier:"",s:-1,net:false};
  if(!/^en(-|$)/.test(l)){ r.why="lang"; return r; }
  if(NOVELTY.test(n)){ r.why="novelty"; return r; }
  var gd=genderOf(n); r.g=gd.g; r.person=gd.person||personOf(n); r.label=labelOf(name);
  r.net=v.localService===false||/(^|[^a-z])(network|online)([^a-z]|$)/.test(n);
  r.q=qualityOf(n); r.tier=tierOf(r.q); r.gc=gclass(gd.g,r.q);
  /* the gender class comes BEFORE quality (r.gc * 1000): a man's voice always speaks before a voice of unknown gender, a woman's only when nothing else exists */
  r.s=r.q+(l==="en-us"?6:l==="en-gb"?4:/^en-(au|ca|ie|nz)/.test(l)?2:0)+(v.default?1:0)-(r.net?4:0)+r.gc*1000;
  r.ok=true; return r;
}
/* THE ANNOUNCERS ARE MEN (the CEO, 2026-10-18 "I need men announcers", and again 2026-12-21 after the best-quality-of-anyone rule of v48 gave him a woman on his Fire Stick:
   "there should be no woman announcers at all, there needs to be 2 male announcers"). GENDER CLASS: 2 = a man's voice (named as one) that is not a robot, 1 = a voice not
   known to be anyone's (or a robotic man), 0 = a woman's voice. Class first, then quality. A device with a man's voice gets two men (two different men when it has them,
   else one man told apart by a few percent of pitch). A device with no man's voice speaks with the best voice not known to be a woman's, and failing that with a
   woman's voice pitched LOW (lowOf), and the Menu says so: the fix then is a man's voice installed on the device. */
function gclass(g,q){ return g==="f"?0:(g==="m"&&q>=40)?2:1; }
/* how far a voice is pitched down: a man's voice not at all, an unknown voice a little, a woman's voice a lot (the analyst, the deeper of the two, a little more) */
function lowOf(who){
  var c=null;
  try{
    if(S.engine==="native"){ var n=S.nat, v=n&&(who==="b"?(n.b||n.a):n.a); if(v&&v.name) c=classify({name:v.name,lang:v.lang||"en-US",localService:true}); }
    else if(S.engine==="speech"){ var w=S.chosen&&(who==="b"?(S.chosen.b||S.chosen.a):S.chosen.a); if(w) c=classify(w); }
  }catch(e){ c=null; }
  if(!c||!c.ok) return 1;
  return c.gc===0?(who==="b"?0.66:0.74):c.gc===1?(who==="b"?0.86:0.90):1;
}
function score(v){ return classify(v).s; }
/* the voices that may speak, best first: English, not a novelty voice, not an online voice when the device is offline, not one dropped for failing */
function usable(list){
  var off=offline();
  return list.map(function(v){ return {v:v,c:classify(v)}; }).filter(function(x){ return x.c.ok&&!(x.c.net&&(off||S.netBad))&&!S.bad[x.v.name]; })
    .sort(function(a,b){ return b.c.s-a.c.s||(a.v.name<b.v.name?-1:a.v.name>b.v.name?1:0); });
}
function uniqueBy(arr){ var seen=Object.create(null); return arr.filter(function(x){ if(seen[x.v.name]) return false; seen[x.v.name]=true; return true; }); }
function voiceList(list){ return uniqueBy(usable(list)).map(function(x){ return x.v; }); }
/* two voices: the best for the caller (or the one picked); for the analyst the best other PERSON nearly as good (within 12 quality points of the caller's or of the best
   there is), else the same voice told apart by a few percent of pitch and speed. null = no voice the engine can use. */
function chooseVoices(list){
  var all=usable(list); if(!all.length) return null;
  var a=S.pick.a&&all.filter(function(x){ return x.v.name===S.pick.a; })[0]||all[0];
  var b=S.pick.b&&all.filter(function(x){ return x.v.name===S.pick.b; })[0]||null;
  if(!b){ var floor=Math.min(a.c.q,all[0].c.q)-30; b=all.filter(function(x){ return x.c.person!==a.c.person&&x.v.name!==a.v.name&&x.c.gc>=a.c.gc&&x.c.q>=floor; })[0]||null; }   /* the analyst: another person of the same class (a man for a man), not a much poorer voice */
  S.same=!b; if(!b) b=a;
  return {a:a.v,b:b.v,level:a.c.tier};
}
function info(v){ if(!v) return null; var c=classify(v); return {name:v.name,lang:v.lang||"",local:v.localService!==false&&!c.net,net:!!c.net,male:c.g==="m",female:c.g==="f",man:c.gc===2,label:c.label||v.name,tier:c.tier,tierLabel:TIERW[c.tier]||"",q:c.q}; }
function natInfo(o){
  if(!o||!o.name) return null; var c=classify({name:o.name,lang:o.lang||"en-US",localService:true});
  return {name:o.name,lang:o.lang||"",local:true,net:false,male:c.g==="m",female:c.g==="f",man:c.ok&&c.gc===2,label:labelOf(o.name),tier:c.ok?c.tier:"standard",tierLabel:TIERW[c.ok?c.tier:"standard"]||"",q:c.ok?c.q:58};
}
/* the pitch of an announcer: with one voice for both, the analyst sits a few percent lower and the caller a few higher (told apart without sounding like another man);
   a voice that is not a man's is pitched down (lowOf) */
function pitchOf(who){ return (S.same?(who==="a"?1.02:0.96):(S.pitch[who]||1))*lowOf(who); }

function setReady(engine){
  var key=S.why+"|"+S.info+"|"+S.level+"|"+S.bk+"|"+(S.chosen&&S.chosen.a?S.chosen.a.name:"")+"|"+(S.chosen&&S.chosen.b?S.chosen.b.name:""), was=S.ready&&S.engine===engine&&S.told===key;
  S.engine=engine; S.ready=true; S.told=key;
  if(!was) call(S.readyFns,api.ready());
  pump();
}
function init(){
  if(S.initDone) return; S.initDone=true;
  var br=bridgeOf();
  if(br){
    /* An app from before ttsChosen() picks its own voice and a page cannot tell which: it is used anyway, the status says so and asks for the app update. */
    S.bk=typeof br.ttsChosen==="function"?"new":"old";
    S.bridge=br;
    var t0=NOW(), fell=false;
    (function poll(){
      var ok=false, st=""; try{ ok=!!br.ttsReady(); }catch(e){ ok=false; } try{ st=typeof br.ttsStatus==="function"?String(br.ttsStatus()||""):""; }catch(e){ st=""; }
      if(ok){ useNative(br); return; }
      /* the app has finished looking and says there is no voice it may use (or no English voice, or no speech engine): nothing to wait for; the browser's
         own speech engine is the next rung (a WebView normally has none: then captions, and the status says what the app reported) */
      if(st==="no-male-voice"||st==="no-english"||st==="failed"){ S.bridge=null; S.bst=st; S.binfo=nativeNote(br); webSpeechOrCaptions(st==="no-male-voice"?"no-male-voice":"no-voice"); return; }
      var waited=NOW()-t0;
      /* the app's speech engine starts asynchronously. After 6 s (by the clock, so a slow device does not wait longer) the page goes on with
         captions, and keeps asking for a minute and a half: a slow Fire TV may bring its voice up late (review) */
      if(!fell&&waited>=6000){ fell=true; S.bridge=null; webSpeechOrCaptions("starting"); }
      if(waited<90000) S.waitT=setTimeout(poll,fell?1500:250);
      else if(S.engine==="captions"&&S.why==="starting"){ S.why="no-voice"; call(S.readyFns,api.ready()); }
    })();
    return;
  }
  /* an app object WITHOUT a speech bridge (the Fire TV app from before the voices: window.AndroidTV has exit / retry / isTV only) is told apart
     from "no voice on this TV": the fix is the app update, not a speech setting */
  var app=null; try{ app=g.AndroidTV||g.BoardGamesApp||null; }catch(e){ app=null; }
  if(app){ S.bk="nospeech"; webSpeechOrCaptions("app-no-speech"); }
  else webSpeechOrCaptions();
}
function nativeNote(br){ try{ return typeof br.ttsInfo==="function"?String(br.ttsInfo()||"").slice(0,300):""; }catch(e){ return ""; } }
/* the app is ready: the voices it lists and the two it chose (ttsChosen) */
function useNative(br){
  var list=[], ch=null;
  try{ list=JSON.parse(br.voices()||"[]")||[]; }catch(e){ list=[]; }
  if(S.bk==="old"){
    var f0=list[0]&&list[0].name?list[0]:{name:"",lang:""};
    S.list=list; S.nat={a:{name:f0.name,lang:f0.lang||""},b:null}; S.same=true; S.level="oldapp"; S.lower=false; S.bridge=br; S.unlocked=true; S.why=""; S.info=""; setReady("native"); return;
  }
  try{ ch=JSON.parse(br.ttsChosen()||"null"); }catch(e){ ch=null; }
  if(!ch||!ch.a||!ch.a.name){ S.bridge=null; S.bst="no-male-voice"; S.binfo=nativeNote(br); webSpeechOrCaptions("no-male-voice"); return; }   /* it says it can speak but names no voice: not used */
  var ca=classify({name:ch.a.name,lang:ch.a.lang||"en-US",localService:true});
  S.list=list; S.nat=ch; S.same=!ch.b||ch.same===true||ch.b.name===ch.a.name; S.level=ca.ok?ca.tier:"standard"; S.lower=false; S.bridge=br; S.unlocked=true; S.why=""; S.info="";
  /* the voices are handed to the app now that it is ready: the one picked earlier (kept on this device), else the best MEN's voices of its list (the app's own
     Auto picks the most human voice of anyone, which on a Fire Stick with no man named in its list was a woman's: the CEO, 2026-12-21) */
  nativePick("a"); nativePick("b");
  setReady("native");
}
/* the app's voices as the page ranks them (men first, then quality): the app lists every English voice it has, best by ITS grade first */
function nativeRows(){
  return (S.list||[]).map(function(o){ if(!o||!o.name) return null; return {o:o,c:classify({name:o.name,lang:o.lang||"en-US",localService:true})}; })
    .filter(function(x){ return x&&x.c.ok; }).sort(function(x,y){ return y.c.s-x.c.s||(x.o.name<y.o.name?-1:x.o.name>y.o.name?1:0); });
}
/* the voice Auto means for "a" / "b" here: the caller the best man, the analyst another man (a different person within 30 quality points), else the caller's voice again
   (the two are then told apart by pitch); "" when the app listed nothing */
function nativeAuto(who){
  var rows=nativeRows(); if(!rows.length) return "";
  var pa=S.pick.a&&rows.filter(function(x){ return x.o.name===S.pick.a; })[0], a=pa||rows[0];
  if(who!=="b") return a.o.name;
  var b=rows.filter(function(x){ return x.c.person!==a.c.person&&x.o.name!==a.o.name&&x.c.gc>=a.c.gc&&x.c.q>=a.c.q-30; })[0];
  return (b||a).o.name;
}
/* the app (2026-12-20 and later: bridge.setVoice) speaks with the voice the person picked for who ("a" / "b"; "" = Auto) and says what it uses now (ttsChosen's shape). An older app has no
   setVoice: it keeps its own two voices. Returns true when the app took the pick. */
function nativePick(who){
  var br=S.bridge; if(!br||typeof br.setVoice!=="function") return false;
  try{
    var r=JSON.parse(br.setVoice(who,S.pick[who]||nativeAuto(who)||"")||"null");
    if(r&&r.a&&r.a.name){ S.nat=r; S.same=!r.b||r.same===true||r.b.name===r.a.name; var c=classify({name:r.a.name,lang:r.a.lang||"en-US",localService:true}); S.level=c.ok?c.tier:"standard"; return true; }
  }catch(e){}
  return false;
}
/* why = the reason to give when there is no speech at all (default: found from the voice list; "starting" while the app's own engine is still coming up) */
function webSpeechOrCaptions(why){
  if(!hasSpeech()){ S.why=why||"no-voice"; setReady("captions"); return; }
  var done=false;
  function voicesNow(){ var list=[]; try{ list=g.speechSynthesis.getVoices()||[]; }catch(e){ list=[]; } return list; }
  /* what the voice list holds (the Menu's "found"): English voices, local ones, online ones, men; the first names */
  function look(list){
    var f={total:list.length,en:0,local:0,net:0,men:0,names:[]}, seen=Object.create(null);
    list.forEach(function(v){
      if(!/^en(-|$)/.test(vlang(v))) return;
      f.en++;
      var c=classify(v);
      if(c.why==="novelty") return;
      if(c.net){ f.net++; if(offline()) return; } else f.local++;
      if(c.g==="m") f.men++;
      if(!seen[v.name]&&f.names.length<8){ seen[v.name]=1; f.names.push(v.name); }
    });
    S.found=f; return f;
  }
  function none(list){   /* no usable voice: why (S.info: which English voices there are) */
    var f=look(list); S.info=f.names.join(", ");
    if(why) return why;
    if(!f.total) return "no-voice-listed";
    if(f.local) return "no-voice";
    if(f.net) return "net-only";
    return "no-english";
  }
  function take(){
    if(S.engine==="native"&&S.bridge) return false;   /* the app's own voice is speaking: the browser's list does not take it over */
    var list=voicesNow(); look(list);
    var c=chooseVoices(list);
    if(!c){ var w=none(list); if(S.ready&&S.engine==="captions"){ S.why=w; setReady("captions"); } return false; }   /* a list that grew but still has no voice: only the reason / what was found may change */
    S.list=list; S.chosen=c; S.why=""; S.info=""; S.level=c.level; S.lower=false; S.blind=false;
    setReady("speech"); return true;
  }
  var got=take();
  /* the list may still grow (Edge brings its natural voices a moment after the page loads): the best voice is chosen again when it does */
  var onVC=function(){ take(); };
  try{ g.speechSynthesis.addEventListener("voiceschanged",onVC); }catch(e){ try{ g.speechSynthesis.onvoiceschanged=onVC; }catch(x){} }
  if(got){ setTimeout(function(){ take(); },3000); return; }
  /* no voice after 2.5 s: an engine that lists NO voice at all is tried blind (its default voice; given up after three lines that never
     start: speech-silent); otherwise captions only (a voices list that arrives later still switches the voice on) */
  setTimeout(function(){
    if(S.ready) return;
    var list=voicesNow(), w=none(list);
    if(!list.length&&!S.blindGaveUp){ S.blind=true; S.level="blind"; S.lower=false; S.chosen={a:null,b:null,level:"blind"}; S.list=[]; S.same=true; S.why=""; S.info=""; setReady("speech"); return; }
    S.why=w; setReady("captions");
  },2500);
  setTimeout(function(){ take(); },6000);
}

/* ---------------- the queue: one line at a time ---------------- */
function prio(o){ var p=o&&o.priority; if(p==="interrupt") return 3; if(p==="high") return 2; if(p==="normal") return 1; if(p==="filler") return 0; p=+p; return p>=0&&p<=3?p:1; }
function speak(text,o){
  init(); o=o||{};
  if(S.mode==="off"||text==null||!String(text).trim()) return null;
  var it={id:o.id||("v"+(++S.seq)),text:String(text),say:String(o.say||text),who:o.who==="b"?"b":"a",pri:o.interrupt?3:prio(o),
    exp:NOW()+(o.ttl>0?o.ttl:8000),onStart:o.onStart||null,onEnd:o.onEnd||null,line:o.line||null,tier:/^T[0-3]$/.test(o.tier)?o.tier:null,
    energy:o.energy==="fired"||o.energy==="lively"?o.energy:null};   /* energy: the opt-in shout (see THE SHOUT); null = the delivery of every other game, unchanged */
  if(it.pri===3&&S.cur&&S.cur.pri<3){ var c=S.cur; c.soft=1; finish(c,true); }   /* (soft: a player may end what it says at its next natural stop, mxwar/exchanges.js; tail = the ms it still sounds) */
  /* waiting lines: interrupts first (in their order), then the rest by priority, first come first served */
  var k=S.q.length; while(k>0&&S.q[k-1].pri<it.pri) k--; S.q.splice(k,0,it);
  if(S.q.length>6){ var low=0; for(var i=1;i<S.q.length;i++) if(S.q[i].pri<S.q[low].pri) low=i; drop(S.q.splice(low,1)[0]); }
  pump();
  return it.id;
}
/* a line that never started (it waited past its ttl, was pushed out of a full queue, or was cleared): the page is told, or the commentator
   would think the booth is still busy with it (review). Told a moment later, never from inside pump() / speak() / stop(). */
function drop(x){ if(!x||x.done) return; x.done=true; clearTimeout(x.guard); if(x.onEnd) setTimeout(function(){ try{ x.onEnd(x,true); }catch(e){} },0); }
function pump(){
  if(S.cur||!S.ready||S.hidden) return;
  if(S.mode==="off"){ var gone=S.q; S.q=[]; gone.forEach(drop); return; }
  var t=NOW(), it=null;
  /* some engines drop a line spoken in the same breath as a cancel(): the next line waits a moment after a cut */
  if(S.cutAt&&t-S.cutAt<70){ clearTimeout(S.cutT); S.cutT=setTimeout(pump,75-(t-S.cutAt)); return; }
  while(S.q.length){ var x=S.q.shift(); if(x.exp>t){ it=x; break; } drop(x); }
  if(!it) return;
  S.cur=it; it.t0=t;
  var eng=S.mode==="captions"?"captions":S.engine, silent=S.mode==="captions";   /* a recorded-voice player works on a device that has no speech engine too */
  /* THE WORDS COME WITH THE VOICE (the user, 2026-12-27: "I was reading their subtitles and it was coming up without them actually saying anything"): a player that says withVoice tells the moment its sound begins; the caption,
     the page's onStart and the duck wait for it. A line that never sounds is never shown: it ends (cut) and the next one comes */
  if(!silent&&S.custom&&S.custom.withVoice&&playCustom(it)) return;
  begun(it);
  if(!silent&&S.custom&&!S.custom.withVoice&&playCustom(it)) return;
  if(!silent&&S.clips&&playClip(it)) return;
  run(it,eng);
}
function begun(it){ if(it.begun||it.done) return; it.begun=true; it.t0=NOW(); caption(it,"start"); if(it.onStart) try{ it.onStart(it); }catch(e){} call(S.starts,it); }
function arm(it,ms){ clearTimeout(it.guard); it.guard=setTimeout(function(){ if(S.cur===it) finish(it,false); },ms); }
function chunkMs(c){ return Math.round(words(c.t)/(2.6*c.r)*1000+350); }
function run(it,eng){
  if(!it.dl){ try{ it.dl=deliver(it); }catch(e){ it.dl={chunks:[{t:it.say,r:rateOf(it),p:pitchFor(it),pause:240,end:"."}],ev:""}; } }
  it.ci=0;
  if(eng==="native"&&S.bridge){ if(nativeChunk(it,0)) return; eng="captions"; }
  if(eng==="speech"&&hasSpeech()&&S.chosen&&(S.chosen.a||S.blind)){ try{ speechChunk(it,0); return; }catch(e){} eng="captions"; }
  /* captions only: the line stays up for its reading time */
  arm(it,readMs(it));
}
/* the app's speech engine: one phrase at a time (QUEUE_ADD, the next phrase after the app says the last one is done and the breath is over) */
function nativeChunk(it,i){
  var ch=it.dl.chunks[i];
  try{
    var ev0=volOf(it); if(typeof S.bridge.ttsVolume==="function"&&S.nvol!==ev0){ try{ S.bridge.ttsVolume(ev0); S.nvol=ev0; }catch(e){} }
    var id=S.bridge.speak(ch.t,it.who,ch.r,ch.p,false);
    if(id){ id=String(id); it.nid=id; it.ci=i; S.native[id]=it; S.sent++; var nv=S.nat&&(S.nat[it.who==="b"?"b":"a"]||S.nat.a);
      S.last={id:it.id,engine:"native",text:it.say,voice:nv&&nv.name?nv.name:"the app's own voice",who:it.who,pitch:ch.p,rate:ch.r,started:i>0,done:false,at:NOW(),chunks:it.dl.chunks.length,chunk:i};
      arm(it,chunkMs(ch)*2.2+2500); return true; }
  }catch(e){}
  return false;
}
/* the browser's speech engine: one phrase at a time, a breath between */
function speechChunk(it,i){
  var ch=it.dl.chunks[i], n=it.dl.chunks.length, last=i>=n-1;
  var u=new g.SpeechSynthesisUtterance(ch.t), v=(it.who==="b"?S.chosen.b:S.chosen.a)||S.chosen.a;
  if(v) u.voice=v; u.lang=(v&&v.lang)||"en-US";   /* (a blind engine: no voice, English) */
  u.rate=ch.r; u.pitch=ch.p; u.volume=volOf(it);
  it.ci=i; S.sent++;
  S.last={id:it.id,engine:"speech",text:it.say,voice:v?v.name:"the engine's default voice",who:it.who,pitch:u.pitch,rate:u.rate,started:i>0,at:NOW(),chunks:n,chunk:i};
  u.onstart=function(){ it.started=true; it.alive=true; S.spoke=true; S.fails=0; S.silent=0; S.started++; if(v) S.okv[v.name]=true; if(S.last&&S.last.id===it.id) S.last.started=true; };
  u.onend=function(){
    it.alive=true; if(S.cur!==it) return;
    if(last){ finish(it,false); return; }
    clearTimeout(it.pt); it.ci=i+1;
    arm(it,ch.pause+chunkMs(it.dl.chunks[i+1])*2.2+2500);
    it.pt=setTimeout(function(){ if(S.cur===it&&!it.done){ try{ speechChunk(it,i+1); }catch(e){ finish(it,false); } } },ch.pause);
  };
  u.onerror=function(ev){
    if(S.cur!==it) return;
    var why=ev&&ev.error; if(why==="interrupted"||why==="canceled") return;
    if(S.last&&S.last.id===it.id) S.last.error=String(why||"error");
    if(it.started){ finish(it,false); return; }                 /* it had begun to speak: the line is over */
    /* the engine refused the line (not-allowed before the first tap, synthesis-failed ...): the caption stays up for its reading time,
       it does not flash by and take the next lines with it; a voice that fails twice before it ever spoke (an online voice with no internet)
       is dropped for the next best one; an engine that keeps failing is given up for captions only */
    if(why!=="not-allowed"&&v&&!S.okv[v.name]){
      S.vf[v.name]=(S.vf[v.name]||0)+1;
      if(S.vf[v.name]>=2){
        /* an online voice that fails is the network's doing: every online voice is dropped at once and the local ones are tried; a local voice that fails is dropped alone */
        var isNet=classify(v).net; if(isNet) S.netBad=true; else S.bad[v.name]=true;
        var c2=chooseVoices(S.list);
        if(c2&&c2.a&&c2.a.name!==v.name){ S.chosen=c2; S.level=c2.level; if(isNet) S.fails=0; setReady("speech"); arm(it,readMs(it)); return; }
      }
    }
    S.fails++;
    if(why!=="not-allowed"&&S.fails>=3){ S.why="speech-refused"; S.info=String(why||"error"); setReady("captions"); }
    arm(it,readMs(it));
  };
  it.u=u;
  var ss=g.speechSynthesis; try{ if(ss.paused) ss.resume(); }catch(e){}
  ss.speak(u); arm(it,chunkMs(ch)*2.2+2500);
}
function playClip(it){
  var url=null; try{ url=S.clips(it.line||{text:it.text,who:it.who}); }catch(e){ url=null; }
  if(!url||typeof g.Audio!=="function") return false;
  try{
    var a=new g.Audio(url); a.volume=volOf(it); it.audio=a;
    a.onended=function(){ if(S.cur===it) finish(it,false); };
    a.onerror=function(){ if(S.cur===it&&!it.fell){ it.fell=true; it.audio=null; run(it,S.engine); } };
    var p=a.play(); if(p&&p.catch) p.catch(function(){ if(S.cur===it&&!it.fell){ it.fell=true; it.audio=null; run(it,S.engine); } });
    arm(it,estMs(it)*3+4000);
    return true;
  }catch(e){ return false; }
}
/* a custom engine (the recorded-voice player): it takes the line or declines it */
function playCustom(it){
  var E=S.custom; if(!E||typeof E.play!=="function") return false;
  var line=it.line||{text:it.text,say:it.say,who:it.who,tier:it.tier}, took=false;
  try{ took=!!E.play(line,function(){ if(S.cur===it) finish(it,!!E.withVoice&&!it.begun); },function(){ if(S.cur===it) begun(it); }); }catch(e){ took=false; }
  if(took){ it.custom=true; arm(it,estMs(it)*3+6000); }
  return took;
}
function halt(it){
  if(!it) return;
  S.cutAt=NOW(); clearTimeout(it.pt);
  if(it.custom&&S.custom&&typeof S.custom.stop==="function"){ try{ it.tail=+S.custom.stop(it.soft?"soft":undefined)||0; }catch(e){} }
  if(it.audio){ try{ it.audio.pause(); }catch(e){} it.audio=null; }
  if(it.u&&hasSpeech()){ try{ it.u.onend=null; it.u.onerror=null; g.speechSynthesis.cancel(); }catch(e){} }
  if(it.nid&&S.bridge){ try{ S.bridge.stop(); }catch(e){} delete S.native[it.nid]; }
}
function finish(it,cut){
  if(!it||it.done) return; it.done=true; clearTimeout(it.guard); clearTimeout(it.pt);
  /* a speech line that ended with the engine never having started it (no onstart, no onend): three in a row on an engine tried blind = it is silent */
  if(!cut&&it.u&&!it.alive&&!it.started){ S.silent++; if(S.blind&&S.silent>=3){ S.blind=false; S.blindGaveUp=true; S.level=""; S.lower=false; S.why="speech-silent"; setReady("captions"); } }
  if(cut) halt(it); else if(it.nid) delete S.native[it.nid];
  if(S.cur===it) S.cur=null;
  if(it.begun) caption(it,"end",cut&&!(it.tail>0));
  if(it.onEnd) try{ it.onEnd(it,!!cut); }catch(e){} if(it.begun) call(S.ends,it);
  if(!cut||!it.begun) setTimeout(pump,0);
}
function stop(){
  var c=S.cur, gone=S.q; S.q=[]; clearTimeout(S.cutT);
  if(c) finish(c,true);
  gone.forEach(drop);
  if(hasSpeech()) try{ g.speechSynthesis.cancel(); }catch(e){}
  if(S.bridge) try{ S.bridge.stop(); }catch(e){}
  if(S.custom&&typeof S.custom.stop==="function") try{ S.custom.stop(); }catch(e){}
}
/* the app reports the end of a native phrase: window.__bgTts("start"|"done"|"error"|"stop", id); a line of several phrases goes on to its next phrase after the breath */
g.__bgTts=function(ev,id){
  id=String(id); var it=S.native[id]; if(!it) return;
  if(S.last&&S.last.id===it.id){ if(ev==="start") S.last.started=true; else if(ev==="done"){ S.last.started=true; S.last.done=it.dl?it.ci>=it.dl.chunks.length-1:true; } else if(ev==="error") S.last.error="error"; }
  if(ev==="done"&&S.cur===it&&it.dl&&it.ci<it.dl.chunks.length-1&&!it.done){
    var ch=it.dl.chunks[it.ci], nxt=it.ci+1; delete S.native[id]; clearTimeout(it.pt);
    arm(it,ch.pause+chunkMs(it.dl.chunks[nxt])*2.2+2500);
    it.pt=setTimeout(function(){ if(S.cur===it&&!it.done&&!nativeChunk(it,nxt)) finish(it,false); },ch.pause);
    return;
  }
  if(ev==="done"||ev==="error"||ev==="stop"){ if(S.cur===it) finish(it,false); }
};

/* ---------------- unlocking (iOS and Chrome speak only after the page has had a tap) ---------------- */
function unlock(){
  init();
  if(S.spoke||S.engine==="native"){ S.unlocked=true; return true; }
  if(hasSpeech()){
    var c=S.cur;
    try{
      /* a line spoken before the first tap can sit blocked in the browser's own queue (iOS): clear it now, or it would be heard late (a
         line that is really playing - it has started - is left alone; one issued a moment ago may just not have reported its start yet) */
      if(c&&c.u&&!c.started&&S.engine==="speech"&&NOW()-c.t0>600) finish(c,true);
      else if(!c&&!S.cleared) g.speechSynthesis.cancel();
      S.cleared=true;
    }catch(e){}
    try{ var u=new g.SpeechSynthesisUtterance(" "); u.volume=0; u.rate=1; g.speechSynthesis.speak(u); }catch(e){}
  }
  var was=S.unlocked; S.unlocked=true; pump();
  if(!was&&S.ready) setTimeout(function(){ call(S.readyFns,api.ready()); },0);   /* a Menu's status line ("press a button once") follows the first press (after the press itself, never inside it) */
  return true;
}
/* The first speak() must run inside a user gesture that the browser counts: touchend, click, keydown (iOS Safari does not count a
   pointerdown or a touchstart; Chrome counts pointerdown only for a mouse). So the unlock hangs on those, not on the first event that
   comes, and it tries again on the next taps until a line has really started to speak (review). */
if(doc&&doc.addEventListener){
  var GEST=["touchend","pointerup","mouseup","click","keydown"], nGest=0;
  var unhook=function(){ GEST.forEach(function(t){ try{ doc.removeEventListener(t,once,true); }catch(e){} }); };
  var once=function(){ unlock(); if(++nGest>=60||S.spoke||S.engine==="native") unhook(); };   /* 60, not 12: a TV's D-pad presses in the menus must not use up the unlock before the first line */
  GEST.forEach(function(t){ try{ doc.addEventListener(t,once,{capture:true,passive:true}); }catch(e){ doc.addEventListener(t,once,true); } });
  doc.addEventListener("visibilitychange",function(){ S.hidden=doc.visibilityState==="hidden"; if(S.hidden) stop(); else pump(); });
  g.addEventListener&&g.addEventListener("pagehide",function(){ S.hidden=true; stop(); });
  g.addEventListener&&g.addEventListener("pageshow",function(){ S.hidden=false; });
}

/* ---------------- captions ---------------- */
function caption(it,state,cut){
  var lv=it.line&&it.line.lv!=null?Math.max(0,Math.min(3,it.line.lv|0)):null;   /* the line's level (0 calm .. 3 HUGE, the commentator's intensity): the strip marks BIG and HUGE quietly */
  var ev={id:it.id,text:it.text,who:it.who,name:S.names[it.who]||"",state:state,cut:!!cut,lv:lv};
  call(S.caps,ev);
  S.strips.forEach(function(st){ try{ st.update(ev); }catch(e){} });
}
function ensureCss(){
  if(!doc||doc.getElementById("bgv-css")) return;
  var has=false; try{ for(var i=0;i<doc.styleSheets.length;i++){ var h=doc.styleSheets[i].href||""; if(/voice\.css/.test(h)) has=true; } }catch(e){}
  if(has) return;
  var l=doc.createElement("link"); l.id="bgv-css"; l.rel="stylesheet"; l.href=SRC?SRC.replace(/voice\.js(\?.*)?$/,"voice.css"):"../ui/voice.css";
  (doc.head||doc.documentElement).appendChild(l);
}
function captions(host,o){
  if(!doc) return null; o=o||{}; ensureCss();
  if(o.names) configure({names:o.names});
  host=host||doc.body;
  var el=doc.createElement("div"); el.className="bgv-cap"+(host===doc.body?" bgv-cap--fixed":""); el.setAttribute("role","status"); el.setAttribute("aria-live","polite");
  el.innerHTML='<span class="bgv-cap__who" aria-hidden="true"></span><span class="bgv-cap__text"></span>';
  host.appendChild(el);
  var whoEl=el.firstChild, txtEl=el.lastChild, hideT=null, curId=null;
  var st={el:el,update:function(ev){
    if(ev.state==="start"){ clearTimeout(hideT); curId=ev.id; whoEl.textContent=ev.name||""; txtEl.textContent=ev.text; el.setAttribute("data-who",ev.who); el.setAttribute("data-lv",ev.lv!=null?String(ev.lv):""); el.classList.add("is-on"); }
    else if(ev.id===curId){ clearTimeout(hideT); hideT=setTimeout(function(){ if(curId===ev.id) el.classList.remove("is-on"); },ev.cut?150:1300); }
  },hide:function(){ el.classList.remove("is-on"); },destroy:function(){ S.strips=S.strips.filter(function(x){ return x!==st; }); if(el.parentNode) el.parentNode.removeChild(el); }};
  S.strips.push(st);
  return st;
}

/* ---------------- settings ---------------- */
function mode(m){ if(m===undefined) return S.mode; m=m==="captions"||m==="off"?m:"voice"; S.mode=m; if(m==="off") stop(); return S.mode; }
function volume(v){ if(v===undefined) return S.vol; S.vol=Math.max(0,Math.min(1,+v||0)); return S.vol; }
function configure(c){
  c=c||{};
  ["a","b"].forEach(function(w){ if(c.rate&&c.rate[w]>0) S.rate[w]=Math.max(0.5,Math.min(2,+c.rate[w])); if(c.pitch&&c.pitch[w]>0) S.pitch[w]=Math.max(0.5,Math.min(2,+c.pitch[w])); if(c.names&&c.names[w]) S.names[w]=String(c.names[w]); });
}
/* the announcer's voice by name ("" = Auto: the best quality); the speech engine chooses again at once (the status and the next line follow) */
function setVoice(who,name){
  who=who==="b"?"b":"a"; var was=S.pick[who]; S.pick[who]=name||null;
  if(S.engine==="speech"&&was!==S.pick[who]){ var c=chooseVoices(S.list); if(c){ S.chosen=c; S.level=c.level; S.told=""; setReady("speech"); } }
  else if(S.engine==="native"&&S.bridge&&was!==S.pick[who]){ var took=nativePick(who); if(took&&who==="a"&&!S.pick.b) nativePick("b"); if(took){ S.told=""; setReady("native"); } }   /* (the analyst follows the caller's new voice: another man, not a copy) */
  return api.voices();
}

/* ---------------- THE PLAIN STATEMENT of the voice (what the Menus show) ----------------
   status() answers in words a person can act on: "Voice: ON, English voice Guy Online (Natural) [natural quality]." or "Voice: OFF because this TV has no English speech
   voice installed. Captions only." with the real values the device reported (the engine, the voices it listed, what the app said). Nothing here speaks. */
function isTV(){ try{ if(g.AndroidTV) return true; var de=doc&&doc.documentElement; if(de&&de.hasAttribute&&de.hasAttribute("data-tv")) return true; return /[?&]tv=1(&|$)/.test(String((g.location&&g.location.search)||"")); }catch(e){ return false; } }
function vname(o){ return o?(o.label||o.name||""):""; }
function vbits(o){ return o?vname(o)+" ["+(TIERW[o.tier]||"standard quality")+"]":""; }
var SHORTWHY={"no-male-voice":"no usable voice","no-voice":"no speech voice","no-english":"no English voice","no-voice-listed":"no voices listed","net-only":"online voices only, no internet","app-no-speech":"app too old to speak","speech-silent":"speech engine silent","speech-refused":"speech engine refused","starting":"voice starting","old-app":"app too old"};
/* the reason there is only captions, as the end of "Voice: OFF because ...": noun = "this TV" / "this device" */
function reasonText(noun,why,info,bst,binfo){
  var found=info?" Voices found: "+info+".":"", app=binfo?" The app's speech engine listed: "+binfo+".":found;
  switch(why){
    case "no-male-voice": return noun+"'s speech engine has no English voice that the Board Games app may use."+app+" The app needs an update to speak with another English voice.";
    case "no-voice": return noun+" has no English speech voice installed."+(bst==="failed"?" The app's speech engine did not start.":"")+app;
    case "no-english": return noun+"'s speech engine has no English voice."+app;
    case "no-voice-listed": return "the speech engine on "+noun+" lists no voices at all.";
    case "net-only": return "the only English voices on "+noun+" are online voices, and there is no internet to reach them."+found;
    case "app-no-speech": return "the Board Games app on "+noun+" is too old to speak (it has no speech support). Install the newer app.";
    case "old-app": return "the Board Games app on "+noun+" is too old to choose a voice. Install the newer app.";
    case "speech-refused": return "the speech engine on "+noun+" refused the lines (error: "+(info||"unknown")+"). Check the "+noun.replace("this ","")+"'s speech settings and volume.";
    case "speech-silent": return "the speech engine on "+noun+" took the lines but never started speaking.";
    case "starting": return "the app's speech engine on "+noun+" is still starting.";
    default: return "no speech voice is available on "+noun+"."+found;
  }
}
function lastText(){
  var L=S.last; if(!L) return "";
  if(L.error) return "The last line was refused by the speech engine ("+L.error+").";
  if(L.engine==="native") return L.done?"The app's speech engine said the last line.":"The last line was sent to the app's speech engine (the app cannot say more).";
  return L.started?"The speech engine started the last line (voice: "+L.voice+").":"The last line was sent to the speech engine; it has not started speaking.";
}
function status(o){
  init(); o=o||{};
  var mode=o.mode||S.mode, noun=isTV()?"this TV":"this device", v=api.voices(), a=vname(v.a), b=vname(v.b), two=a&&b&&b!==a?vbits(v.a)+" and "+vbits(v.b):vbits(v.a);
  var st={mode:mode,engine:S.engine,level:S.engine==="captions"?"":S.level,lower:false,ready:S.ready,ok:false,voiceA:a,voiceB:b,why:S.engine==="captions"?S.why:"",reason:"",text:"",short:"",
    found:S.found,bridge:{kind:S.bk,status:S.bst,info:S.binfo},last:S.last,lastText:lastText(),unlocked:S.unlocked,spoke:S.spoke,volume:S.vol,sent:S.sent,started:S.started,silent:S.silent,tierA:v.a?v.a.tier:"",tierB:v.b?v.b.tier:"",pick:{a:S.pick.a||"",b:S.pick.b||""}};
  var on="", can=false, off="";
  if(!S.ready){ on="Voice: starting. Looking for a speech voice on "+noun+"."; st.reason="starting"; }
  else if(S.engine==="captions"){ st.reason=S.why||"no-voice"; off=reasonText(noun,st.reason,S.info,S.bst,S.binfo); on="Voice: OFF because "+off+" Captions only."; }
  else if(S.vol<=0.001){ st.reason="volume"; off="the announcer volume is 0. Raise the volume."; on="Voice: OFF because "+off; }
  else {
    can=true;
    if(S.level==="oldapp") on="Voice: ON, the app's own voice. This copy of the Board Games app is older and cannot say which voice it uses or let you choose one. Install the newer app.";
    else if(S.level==="blind") on="Voice: ON, the speech engine's own voice. The engine lists no voices, so it could not be checked or chosen.";
    else if(S.level) on="Voice: ON, English voice "+two+(S.pick.a?" (your choice).":".");
    else on="Voice: ON.";
    if(v.a&&S.level!=="oldapp"&&S.level!=="blind"&&!v.a.man){
      st.lower=true;
      on+=v.a.female?" "+noun.charAt(0).toUpperCase()+noun.slice(1)+" has no man's voice, so the announcers use a woman's voice pitched low. A man's English voice installed in the device's speech settings replaces it."
        :" This voice is not known to be a man's, so it is pitched a little low. A man's English voice installed in the device's speech settings would replace it.";
    }
    if(S.level==="basic") on+=" This voice sounds robotic."+(v.list&&v.list.length>1?" If a better one is listed, choose it under Announcer voice.":" Install a better English voice in the device's speech settings.");
    if(S.engine==="speech"&&!S.unlocked&&!S.spoke) on+=" Browsers stay silent until a button is pressed once: press OK or tap the screen.";
    if(S.engine==="speech"&&!S.spoke&&S.silent>=2) on+=" The speech engine has been given lines but has not started speaking yet.";
  }
  if(mode==="off"){ st.reason="mode"; st.text="Voice: OFF because the announcers are switched off. Nothing is said and no captions show."; st.short="Announcers off"; return st; }
  if(mode==="captions"){
    st.reason="mode"; st.ok=false;
    st.text="Voice: OFF because the announcers are set to Captions only."+(can?" Switch them to On to hear "+(two||"the app's voice")+".":S.ready&&S.engine==="captions"?" Even with On there would be only captions: "+off:"");
    st.short="Voice OFF: Captions only"; return st;
  }
  st.ok=can; st.text=on;
  st.short=can?"Voice ON · "+(a||"the app's voice")+(v.a&&v.a.tier?" ("+v.a.tier+")":""):S.ready?"Voice OFF · "+(SHORTWHY[st.reason]||"no voice")+" · captions only":"Voice starting";
  return st;
}
/* the Test voice button: the caller, then the analyst (each in his own voice); the lines carry captions too. Returns {queued, status}. */
function test(){
  init();
  var a=speak("Adam here. This is a test of the announcers, and I'm glad you could join us. Can you hear me?",{who:"a",interrupt:true,ttl:20000,tier:"T1"});
  var b=speak("And Eric. If you can hear this, the second voice works too.",{who:"b",ttl:20000,tier:"T1"});
  return {queued:(a?1:0)+(b?1:0),status:status()};
}

var api={
  speak:speak,stop:stop,unlock:unlock,mode:mode,volume:volume,configure:configure,setVoice:setVoice,captions:captions,
  on:function(){ return mode("voice"); },off:function(){ return mode("off"); },
  enabled:function(v){ if(v===undefined) return S.mode!=="off"; return mode(v?"voice":"off")!=="off"; },
  onCaption:function(fn){ if(typeof fn==="function") S.caps.push(fn); },
  onStart:function(fn){ if(typeof fn==="function") S.starts.push(fn); },
  onEnd:function(fn){ if(typeof fn==="function") S.ends.push(fn); },
  onReady:function(fn){ if(typeof fn!=="function") return; S.readyFns.push(fn); if(S.ready) try{ fn(api.ready()); }catch(e){} },
  ready:function(){ init(); return {ready:S.ready,engine:S.engine,voices:S.engine==="speech"?voiceList(S.list).length:S.engine==="native"?S.list.length:0,unlocked:S.unlocked,mode:S.mode,why:S.engine==="captions"?S.why:"",info:S.engine==="captions"?S.info:"",level:S.engine==="captions"?"":S.level,lower:false}; },
  voices:function(){
    init();
    var picks={a:S.pick.a||"",b:S.pick.b||""};
    if(S.engine==="speech") return {a:info(S.chosen&&S.chosen.a),b:info(S.chosen&&S.chosen.b),same:S.same,list:voiceList(S.list).map(info),level:S.level,lower:false,picks:picks,engine:"speech",canPick:true};
    if(S.engine==="native"){ var n=S.nat||{}; return {a:natInfo(n.a),b:natInfo(n.b||n.a),same:S.same,list:nativeRows().map(function(x){ return natInfo(x.o); }).filter(Boolean),level:S.level,lower:false,picks:picks,engine:"native",canPick:!!(S.bridge&&typeof S.bridge.setVoice==="function")}; }
    return {a:null,b:null,same:false,list:[],why:S.why,picks:picks,engine:S.engine||"captions"};
  },
  status:status,test:test,
  speaking:function(){ return !!S.cur; },
  queued:function(){ return S.q.length; },
  useClips:function(fn){ S.clips=typeof fn==="function"?fn:null; },
  useEngine:function(e){ S.custom=e&&typeof e.play==="function"?e:null; },
  /* a line of two voices (mxwar/exchanges.js): the caption of the line now speaking changes speaker and words, at once */
  turn:function(who,text){ var it=S.cur; if(!it||!it.begun||it.done) return false; it.who=who==="b"?"b":"a"; it.text=String(text); caption(it,"start"); return true; },
  /* the line on air ends now (soft: at the player's next natural stop); the lines waiting stay, the next follows a moment later (mxwar/callflow.js: a bigger call takes the floor) */
  cutCur:function(soft){ var it=S.cur; if(!it||it.done) return false; it.soft=soft?1:0; finish(it,true); clearTimeout(S.cutT); S.cutT=setTimeout(pump,0); return true; },
  /* the delivery, for tests and previews: what the engine would be given for a line (no speech) */
  plan:function(text,o){ o=o||{}; var it={say:String(text),text:String(text),who:o.who==="b"?"b":"a",tier:/^T[0-3]$/.test(o.tier)?o.tier:null,line:o.line||(o.ev?{ev:o.ev}:null),energy:o.energy==="fired"||o.energy==="lively"?o.energy:null}; return deliver(it).chunks; },
  /* the loudness (0..1) a line would be spoken at: plan's partner for tests */
  volumeFor:function(tier,energy){ return volOf({tier:/^T[0-3]$/.test(tier)?tier:null,energy:energy==="fired"||energy==="lively"?energy:null}); },
  humanize:humanize,
  _S:S,_score:score,_classify:classify,_lists:{maleNames:MALE_NAMES,femaleNames:FEMALE_NAMES,maleCodes:MALE_CODES,femaleCodes:FEMALE_CODES}
};
g.BGVoice=api;
})(typeof window!=="undefined"?window:globalThis);
