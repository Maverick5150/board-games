/* Board Games — the voice (window.BGVoice): speech and captions for any game's commentators. Shared, no dependencies.
   First user: the Motocross War announcers (mxwar/announce.js), two voices: "a" (the lead caller) and "b" (the analyst).
     BGVoice.speak(text, {who:"a"|"b", say, tier:"T0".."T3", priority:0..3, interrupt, ttl, line, onStart, onEnd})   -> id (null when Off)
     BGVoice.stop()                         stop the line playing and clear the queue
     BGVoice.mode("voice"|"captions"|"off") / BGVoice.on() / BGVoice.off() / BGVoice.volume(0..1)
     BGVoice.onCaption(fn)                  fn({id, text, who, name, state:"start"|"end", lv}) for the page's own caption UI (lv: the line's level 0..3, or null)
     BGVoice.captions(host, {names})        or the built-in caption strip (ui/voice.css, loaded on demand)
     BGVoice.onStart(fn) / BGVoice.onEnd(fn) the duck hook: lower the game's music while a line plays
     BGVoice.ready() / BGVoice.onReady(fn)  {ready, engine:"native"|"speech"|"captions"|"clips", voices (the voices it can use), unlocked, why, info (what was found when there is no voice), level, lower}
     BGVoice.status([{mode}])               (fix46b) THE PLAIN STATEMENT of the voice for a Menu: {text: "Voice: ON, male English voice Alex." | "Voice: OFF because ..., captions only.", short, ok, level, engine, voiceA, voiceB, why, reason, found, bridge, last}
     BGVoice.test()                         (fix46b) two test lines (the caller, then the analyst) said at once; returns {queued, status}
     BGVoice.unlock()                       from a user tap (done automatically on the first tap or key: iOS needs it)
     BGVoice.voices() / BGVoice.setVoice(who, name) / BGVoice.configure({rate:{a,b}, pitch:{a,b}, names:{a,b}})   voices() lists only the men's voices
     BGVoice.useClips(fn)                   optional: fn(line) -> URL of a pre-recorded clip of that exact line (played first), or null
     BGVoice.useEngine({play(line,done)->true if it took the line, stop()})   optional: a recorded-voice player (stitched clips); tried first,
                                            the device voices are the fallback for a line it declines
   Engines, in order: the Board Games app's bridge (window.AndroidTV on the Fire TV app, window.BoardGamesApp on the phone app: speak / stop /
   voices / ttsReady / ttsStatus / ttsChosen, Android's own text to speech), else the browser's Web Speech API when it has on-device English
   voices (iPhone Safari, Android Chrome, desktop), else captions only. No network, no cloud voices, no keys: a voice that says it needs the
   network (localService false) is never used.
   THE ANNOUNCERS ARE MEN (the CEO, 2026-10-18): a voice KNOWN to be a man's (an explicit list of names and Google voice codes, see "which
   voices may speak") is always the first choice, and the two announcers get two different men when the device has them.
   THE LADDER (fix46b, the CEO 2026-12-19: "I just need to hear the broadcasters. They're not actually talking"): silence is the last rung, not the
   second. 1 a man's voice (the app's bridge or the browser's own list); 2 no man on the device = the best English voice that is on the device
   (never a network voice, never a robot voice) with a LOWER pitch and a slightly lower rate, so it still sounds like a man, and the status says
   so; 3 an app from before the men's-voices rule (a bridge without ttsChosen()) = its own voice, pitch lowered, the status says so; 4 a speech
   engine that lists no voice at all = its default voice, pitch lowered, given up after three lines that never started; 5 captions only.
   ready().why / status().reason say why there is only captions ("no-male-voice" and "no-english" and "no-voice" and "no-voice-listed" and
   "net-only" and "app-no-speech" and "speech-silent" and "starting"). status().text is the one plain sentence the Menus show.
   One line at a time; an interrupt cuts a lower line; a line that waited past its ttl is dropped (a late line is a wrong fact); the page hidden
   = stop and clear. Every engine call is guarded: a failing engine falls back to captions, never to an error. */
(function(g){
"use strict";
if(g.BGVoice) return;
var doc=g.document||null;
var NOW=function(){ return (g.performance&&g.performance.now)?g.performance.now():Date.now(); };
var SRC=(function(){ try{ var c=doc&&doc.currentScript; return c&&c.src?c.src:""; }catch(e){ return ""; } })();

var S={mode:"voice",vol:1,engine:null,ready:false,unlocked:false,q:[],cur:null,seq:0,bridge:null,list:[],pick:{a:null,b:null},chosen:{a:null,b:null},
  names:{a:"Caller",b:"Analyst"},rate:{a:1.08,b:0.96},pitch:{a:1.0,b:0.9},same:false,clips:null,caps:[],starts:[],ends:[],readyFns:[],strips:[],native:{},
  hidden:!!(doc&&doc.visibilityState==="hidden"),waitT:null,initDone:false,spoke:false,fails:0,cleared:false,why:"",info:"",told:"",nat:null,
  /* fix46b: level = which rung of the ladder speaks ("male" a man's voice, "fallback" the best other English voice, "oldapp" an old app's own voice,
     "blind" the engine's default voice, "" none); lower = the voice is not known to be a man's, so the pitch is lowered; bk = the app's bridge
     ("none" no app, "nospeech" an app with no speech at all, "old" no ttsChosen(), "new"); bst / binfo = what the app said (ttsStatus / ttsInfo);
     found = what the browser's voice list held; last = the last line sent to an engine; silent = lines in a row that an engine never started */
  level:"",lower:false,bk:"none",bst:"",binfo:"",found:null,last:null,silent:0,sent:0,started:0,blind:false};
function call(fns,arg){ for(var i=0;i<fns.length;i++){ try{ fns[i](arg); }catch(e){} } }
function words(t){ var m=String(t||"").match(/[A-Za-z0-9'’-]+/g); return m?m.length:0; }
/* the delivery energy of a line (T0 calm ... T3 peak, from the commentator): the voice speeds up and lifts a little as the action rises */
var TIERK={T0:[0.96,0.98],T1:[1,1],T2:[1.05,1.03],T3:[1.1,1.07]};
function clampN(x,a,b){ return Math.max(a,Math.min(b,x)); }
function rateOf(it){ return clampN((S.rate[it.who]||1)*(S.lower?SLOW:1)*(TIERK[it.tier]||TIERK.T1)[0],0.5,2); }
function pitchFor(it){ return clampN(pitchOf(it.who)*(TIERK[it.tier]||TIERK.T1)[1],0.5,2); }
function estMs(it){ var w=words(it.say||it.text), r=rateOf(it); return Math.round(w/(2.6*r)*1000+400); }
function readMs(it){ return Math.max(1600,words(it.text)*340+600); }

/* ---------------- engines ---------------- */
function bridgeOf(){
  try{ var b=g.AndroidTV||g.BoardGamesApp||null; if(b&&typeof b.speak==="function"&&typeof b.ttsReady==="function") return b; }catch(e){}
  return null;
}
function hasSpeech(){ try{ return !!(g.speechSynthesis&&g.SpeechSynthesisUtterance); }catch(e){ return false; } }
/* ---------------- which voices may speak: MEN only ----------------
   The CEO's rule (2026-10-18): "I need men announcers" - both announcers are men, on every device. A voice is used only when it is KNOWN to be a
   man's voice: an explicit list of first names and Google voice codes below, never a guess by pitch or by how deep it sounds. Every voice that is
   not on the list (a woman's, or one nobody can tell) is left out, and a voice on the women's list is left out even when its name also matches a
   man's. No man's voice on the device = captions only (ready().why is "no-male-voice" and the Menu says so): a woman's voice is never the
   fallback and nothing is pitch-shifted to pass for a man. Where the gender facts come from: Google's own voice manifest
   (dl.google.com/android/tts/v3/voices-list-r3.proto: en-gb-x-rjs male, en-gb-x-fis and en-us-x-sfg female), the Readium speech voice list
   (github.com/readium/speech, json/en.json) for the newer Google codes and the Apple and Microsoft voice names.
   The Fire TV / phone app has the same rule in Kotlin (android-tv/.../MenVoices.kt): keep the two lists the same. */
function setOf(s){ var o=Object.create(null); s.split(" ").forEach(function(w){ if(w) o[w]=1; }); return o; }
/* men's first names: a voice is a man's only when its name (or its voiceURI) has one of these as a whole word, or it is a known Google code below */
var MALE_NAMES=setOf("aaron alex aman arthur daniel evan gordon jamie lee nathan oliver rishi tom "+   /* Apple: iPhone, iPad, Mac */
  "david mark george james richard ravi sean "+                                                       /* Windows: the voices installed on the PC */
  "joey matthew stephen gregory russell geraint brian eric "+                                         /* Amazon / Polly style names (a Fire OS speech engine) */
  "andrew guy steffan christopher roger ryan thomas william liam prabhat connor luke chilemba mitchell abeo wayne elimu");   /* Edge "Online (Natural)": network voices, left out below; listed for the day one of them is local */
/* women's names: a voice with one of these is left out for good, even when it also matches a man's name */
var FEMALE_NAMES=setOf("samantha victoria vicki karen moira tessa fiona veena kate serena susan allison ava nicky zoe joelle noelle stephanie martha matilda catherine isha tara sangeeta kathy agnes "+
  "zira hazel linda heera eva "+
  "aria jenny michelle ana emma sonia libby maisie natasha hayley clara heather neerja emily leah yan asilia molly ezinne rosa luna imani "+
  "amy nicole olivia salli joanna kendra kimberly ivy raveena aditi niamh gwyneth ayanda lisa bixby "+
  "female woman girl");
/* Google's on-device voices (Android, Chrome on Android, Chrome OS): the three letters after "-x-" are the voice */
var MALE_CODES=setOf("en-us-x-iom en-us-x-iol en-us-x-tpd en-gb-x-rjs en-gb-x-gbb en-gb-x-gbd en-au-x-aub en-au-x-aud en-in-x-end en-in-x-ene");
var FEMALE_CODES=setOf("en-us-x-tpc en-us-x-iob en-us-x-iog en-us-x-tpf en-us-x-sfg en-gb-x-fis en-gb-x-gba en-gb-x-gbc en-gb-x-gbg en-au-x-aua en-au-x-auc en-in-x-ena en-in-x-enc en-in-x-ahp");
var CODE_NAME={"en-us-x-iom":"US man 1","en-us-x-iol":"US man 2","en-us-x-tpd":"US man 3","en-gb-x-rjs":"UK man 1","en-gb-x-gbb":"UK man 2","en-gb-x-gbd":"UK man 3",
  "en-au-x-aub":"Australian man 1","en-au-x-aud":"Australian man 2","en-in-x-end":"Indian man 1","en-in-x-ene":"Indian man 2"};
/* Chrome OS (and newer Chrome) call the same Google voices "Google US English 4 (Natural)": the number is the voice */
var NAT_MALE=/\b(?:google|chrome os) (?:us english (?:3|4|6)|uk english (?:1|3|5)|australian english (?:2|4|5))\b/;
var NAT_FEMALE=/\b(?:google|chrome os) (?:us english (?:1|2|5|7|8)|uk english (?:2|4|6|7)|australian english (?:1|3))\b/;
/* Apple's novelty and Eloquence voices, the old Mac robots, eSpeak and Flite: "super old models of AI" (Readium's novelty and very-low-quality lists) */
var NOVELTY=/\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical|junior|ralph|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley|fred|jacques|kathy|bruce|espeak|flite|eloquence)\b/i;
var SIRI_MEN=setOf("aaron arthur gordon");   /* Apple's compact versions of its newer (Siri) voices: a little better than the older compact ones */
function vlang(v){ return String(v.lang||"").replace("_","-").toLowerCase(); }
/* what a voice's name says about its speaker: n = name + " " + voiceURI, lower case -> {g:"m"|"f"|"" (unknown), person (who: two voices of one person are one man), bonus (ranking)} */
function genderOf(n){
  var r={g:"",person:"",bonus:0}, m, i, tok, man=false, c=/\b([a-z]{2,3}-[a-z]{2,4})-x-([a-z]{3})\b/.exec(n), code=c?c[1]+"-x-"+c[2]:"";
  /* Google's own variant label ("en-us-x-sfg#male_1" = a male variant of a base voice, whatever the base voice is) says it outright; the oldest, plainest kind */
  m=/(?:([a-z]{2,3}-[a-z]{2,4}-x-[a-z]{3}))?#(fe)?male_?(\d*)/.exec(n);
  if(m){ r.g=m[2]?"f":"m"; r.person=(m[1]||"")+"#"+(m[2]||"")+"male"+m[3]; r.bonus=-30; return r; }
  /* women first: any sign of a woman's voice leaves it out for good */
  if((code&&FEMALE_CODES[code])||NAT_FEMALE.test(n)){ r.g="f"; return r; }
  var toks=n.split(/[^a-z0-9\u00c0-\u024f]+/);
  for(i=0;i<toks.length;i++){ tok=toks[i]; if(FEMALE_NAMES[tok]||/^smtf\d/.test(tok)){ r.g="f"; return r; } }
  if(code&&MALE_CODES[code]){ r.g="m"; r.person=code; r.bonus=12+(code==="en-us-x-iom"?5:code==="en-us-x-iol"?4:0); return r; }
  if((m=NAT_MALE.exec(n))){ r.g="m"; r.person=m[0]; r.bonus=/us english 4/.test(m[0])?5:/us english 3/.test(m[0])?4:0; return r; }   /* 4 = iom, 3 = iol */
  for(i=0;i<toks.length;i++){
    tok=toks[i];
    if(MALE_NAMES[tok]){ r.g="m"; r.person=tok; r.bonus=tok==="alex"?20:SIRI_MEN[tok]?4:0; return r; }   /* Alex is the Mac's best voice */
    if(tok==="male"||/^smtm\d/.test(tok)) man=true;   /* "Google UK English Male", Samsung's SMTm voices */
  }
  if(man){ r.g="m"; r.person=n.replace(/\([^)]*\)/g,"").replace(/[^a-z0-9]+/g," ").trim(); }
  return r;
}
/* a friendlier name for the Menu: Google's codes are not for people */
function labelOf(name){ var c=/\b([a-z]{2,3}-[a-z]{2,4})-x-([a-z]{3})\b/.exec(String(name||"").toLowerCase()); return (c&&CODE_NAME[c[1]+"-x-"+c[2]])||String(name||""); }
var CLS=Object.create(null);
function classify(v){
  var key=[v.name,v.voiceURI,v.lang,v.localService===false?"n":"l",v.default?"d":""].join("|");
  return CLS[key]||(CLS[key]=classify1(v));
}
function classify1(v){
  var name=String(v.name||""), n=(name+" "+String(v.voiceURI||"")).toLowerCase(), l=vlang(v), r={ok:false,why:"",g:"",person:"",label:name,s:-1,fb:false,fs:-1};
  if(!/^en(-|$)/.test(l)){ r.why="lang"; return r; }
  if(v.localService===false||/(^|[^a-z])(network|online)([^a-z]|$)/.test(n)){ r.why="network"; return r; }   /* a network voice: never (no cloud voices) */
  if(NOVELTY.test(n)){ r.why="novelty"; return r; }
  var g=genderOf(n); r.g=g.g; r.person=g.person; r.label=labelOf(name);
  /* ranking among the men: the accent (the CEO and the sport are American), then the quality (premium > enhanced / natural > standard > compact) */
  var s=100+(l==="en-us"?30:l==="en-gb"?26:/^en-(au|ca|ie|nz)/.test(l)?18:10);
  if(/premium/.test(n)) s+=40; else if(/enhanced|natural|neural|studio/.test(n)) s+=25;
  if(/compact/.test(n)) s-=20;
  if(g.g!=="m"){
    /* fix46b: not a man's voice we know of: it is no man (ok stays false), but it is the fallback rung of the ladder: the best English voice on the
       device, spoken at a lower pitch, rather than silence. A voice nobody can tell (no gender in its name) goes before a known woman's. */
    r.why=g.g==="f"?"woman":"unknown"; r.fb=true; r.fs=s+(g.g===""?8:0)+(v.default?2:0); return r;
  }
  s+=g.bonus; if(v.default) s+=2;
  r.ok=true; r.s=s; return r;
}
function score(v){ return classify(v).s; }          /* -1 = not a man's voice we can use */
/* the men's voices of a list, best first */
function menOf(list){
  return list.map(function(v){ return {v:v,c:classify(v)}; }).filter(function(x){ return x.c.ok; })
    .sort(function(a,b){ return b.c.s-a.c.s||(a.v.name<b.v.name?-1:a.v.name>b.v.name?1:0); });
}
function menList(list){ var seen=Object.create(null); return menOf(list).filter(function(x){ if(seen[x.v.name]) return false; seen[x.v.name]=true; return true; }).map(function(x){ return x.v; }); }
/* two different men: the best for the caller; for the analyst the best other PERSON (two quality levels of one name are one man); one man only =
   the same voice for both, told apart by pitch. null = the device has no man's voice. */
/* fix46b: the fallback rung: the English voices on the device that are no known man's (best first), unique by name */
function fbOf(list){
  return list.map(function(v){ return {v:v,c:classify(v)}; }).filter(function(x){ return x.c.fb; })
    .sort(function(a,b){ return b.c.fs-a.c.fs||(a.v.name<b.v.name?-1:a.v.name>b.v.name?1:0); });
}
function fbList(list){ var seen=Object.create(null); return fbOf(list).filter(function(x){ if(seen[x.v.name]) return false; seen[x.v.name]=true; return true; }).map(function(x){ return x.v; }); }
function chooseVoices(list){
  var ok=menOf(list);
  if(!ok.length){
    /* no man on the device: the best other English voice for the caller, the next different one for the analyst (a lower pitch makes them sound like men) */
    var fb=fbOf(list); if(!fb.length) return null;
    var fa=S.pick.a&&fb.filter(function(x){ return x.v.name===S.pick.a; })[0]||fb[0];
    var fz=S.pick.b&&fb.filter(function(x){ return x.v.name===S.pick.b; })[0]||fb.filter(function(x){ return x.v.name!==fa.v.name; })[0]||null;
    S.same=!fz; if(!fz) fz=fa;
    return {a:fa.v,b:fz.v,level:"fallback"};
  }
  var a=S.pick.a&&ok.filter(function(x){ return x.v.name===S.pick.a; })[0]||ok[0];
  var b=S.pick.b&&ok.filter(function(x){ return x.v.name===S.pick.b; })[0]||null;
  if(!b) b=ok.filter(function(x){ return x.c.person!==a.c.person; })[0]||null;
  S.same=!b; if(!b) b=a;
  return {a:a.v,b:b.v,level:"male"};
}
function info(v){ if(!v) return null; var c=classify(v); return {name:v.name,lang:v.lang||"",local:v.localService!==false,male:c.ok,label:c.label||v.name}; }
function natInfo(o,male){ return o&&o.name?{name:o.name,lang:o.lang||"",local:true,male:male!==false,label:labelOf(o.name)}:null; }
/* fix46b: a voice that is not known to be a man's (the fallback rung, an old app's own voice, the engine's default voice) is lowered (LOW) and slowed a little (SLOW) */
var LOW=0.8, SLOW=0.96;
function pitchOf(who){ var p=S.same?(who==="a"?1.05:0.85):(S.pitch[who]||1); return S.lower?p*LOW:p; }

function setReady(engine){
  var key=S.why+"|"+S.info+"|"+S.level+"|"+S.bk, was=S.ready&&S.engine===engine&&S.told===key;
  S.engine=engine; S.ready=true; S.told=key;
  if(!was) call(S.readyFns,api.ready());
  pump();
}
function init(){
  if(S.initDone) return; S.initDone=true;
  var br=bridgeOf();
  if(br){
    /* An app from before the men's-voices rule has no ttsChosen(): it picks its own voice, which may be a woman's, and a page cannot tell it
       otherwise (fix46b: it is used anyway, at a lower pitch, rather than silence; the status says so and asks for the app update). */
    S.bk=typeof br.ttsChosen==="function"?"new":"old";
    S.bridge=br;
    var t0=NOW(), fell=false;
    (function poll(){
      var ok=false, st=""; try{ ok=!!br.ttsReady(); }catch(e){ ok=false; } try{ st=typeof br.ttsStatus==="function"?String(br.ttsStatus()||""):""; }catch(e){ st=""; }
      if(ok){ useNative(br); return; }
      /* the app has finished looking and says there is no man's voice (or no English voice, or no speech engine): nothing to wait for; the browser's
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
  /* fix46b: an app object WITHOUT a speech bridge (the Fire TV app from before the voices: window.AndroidTV has exit / retry / isTV only) is told apart
     from "no voice on this TV": the fix is the app update, not a speech setting */
  var app=null; try{ app=g.AndroidTV||g.BoardGamesApp||null; }catch(e){ app=null; }
  if(app){ S.bk="nospeech"; webSpeechOrCaptions("app-no-speech"); }
  else webSpeechOrCaptions();
}
/* what the app found (its speech engine and the English voices it listed): shown in the Menu when there is no man's voice */
function nativeNote(br){ try{ return typeof br.ttsInfo==="function"?String(br.ttsInfo()||"").slice(0,300):""; }catch(e){ return ""; } }
/* the app is ready: the men's voices it lists and the two it chose (ttsChosen) */
function useNative(br){
  var list=[], ch=null;
  try{ list=JSON.parse(br.voices()||"[]")||[]; }catch(e){ list=[]; }
  if(S.bk==="old"){
    /* the old app speaks with a voice of its own choosing (maybe a woman's, nobody can tell): the first voice it lists, or "its own voice"; lower pitch */
    var f0=list[0]&&list[0].name?list[0]:{name:"",lang:""};
    S.list=list; S.nat={a:{name:f0.name,lang:f0.lang||""},b:null}; S.same=true; S.level="oldapp"; S.lower=true; S.bridge=br; S.unlocked=true; S.why=""; S.info=""; setReady("native"); return;
  }
  try{ ch=JSON.parse(br.ttsChosen()||"null"); }catch(e){ ch=null; }
  if(!ch||!ch.a||!ch.a.name){ S.bridge=null; S.bst="no-male-voice"; S.binfo=nativeNote(br); webSpeechOrCaptions("no-male-voice"); return; }   /* it says it can speak but names no voice: not used */
  /* a newer app may name a voice it did not check as a man's ("male":false): spoken at a lower pitch, the status says so */
  var male=ch.male!==false;
  S.list=list; S.nat=ch; S.same=!ch.b||ch.same===true; S.level=male?"male":"fallback"; S.lower=!male; S.bridge=br; S.unlocked=true; S.why=""; S.info=""; setReady("native");
}
/* why = the reason to give when there is no speech at all (default: found from the voice list; "starting" while the app's own engine is still coming up) */
function webSpeechOrCaptions(why){
  if(!hasSpeech()){ S.why=why||"no-voice"; setReady("captions"); return; }
  var done=false;
  function voicesNow(){ var list=[]; try{ list=g.speechSynthesis.getVoices()||[]; }catch(e){ list=[]; } return list; }
  /* what the voice list holds (the Menu's "found"): all voices, English ones, local ones, men, online ones; the first names */
  function look(list){
    var f={total:list.length,en:0,local:0,net:0,men:0,names:[]}, seen=Object.create(null);
    list.forEach(function(v){
      if(!/^en(-|$)/.test(vlang(v))) return;
      f.en++;
      var c=classify(v);
      if(c.why==="network"){ f.net++; return; }
      if(c.why==="novelty") return;
      f.local++; if(c.ok) f.men++;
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
    S.list=list; S.chosen=c; S.why=""; S.info=""; S.level=c.level; S.lower=c.level!=="male"; S.blind=false;
    done=c.level==="male";   /* a man ends the search; any other voice keeps listening for a man (the list may still grow) */
    setReady("speech"); return true;
  }
  var got=take();
  if(done) return;   /* a man's voice: the search is over */
  /* no voice yet, or only the fallback rung: keep listening, a man's voice (or any voice) may still arrive */
  var onVC=function(){ if(!done) take(); };
  try{ g.speechSynthesis.addEventListener("voiceschanged",onVC); }catch(e){ try{ g.speechSynthesis.onvoiceschanged=onVC; }catch(x){} }
  if(got) return;
  /* no voice after 2.5 s: an engine that lists NO voice at all is tried blind (its default voice, lowered; given up after three lines that never
     start: speech-silent); otherwise captions only (a voices list that arrives later still switches the voice on) */
  setTimeout(function(){
    if(done||S.ready) return;
    var list=voicesNow(), w=none(list);
    if(!list.length&&!S.blindGaveUp){ S.blind=true; S.level="blind"; S.lower=true; S.chosen={a:null,b:null,level:"blind"}; S.list=[]; S.same=true; S.why=""; S.info=""; setReady("speech"); return; }
    S.why=w; setReady("captions");
  },2500);
  setTimeout(function(){ if(!done) take(); },6000);
}

/* ---------------- the queue: one line at a time ---------------- */
function prio(o){ var p=o&&o.priority; if(p==="interrupt") return 3; if(p==="high") return 2; if(p==="normal") return 1; if(p==="filler") return 0; p=+p; return p>=0&&p<=3?p:1; }
function speak(text,o){
  init(); o=o||{};
  if(S.mode==="off"||text==null||!String(text).trim()) return null;
  var it={id:o.id||("v"+(++S.seq)),text:String(text),say:String(o.say||text),who:o.who==="b"?"b":"a",pri:o.interrupt?3:prio(o),
    exp:NOW()+(o.ttl>0?o.ttl:8000),onStart:o.onStart||null,onEnd:o.onEnd||null,line:o.line||null,tier:/^T[0-3]$/.test(o.tier)?o.tier:null};
  if(it.pri===3&&S.cur&&S.cur.pri<3){ var c=S.cur; finish(c,true); }
  /* waiting lines: interrupts first (in their order), then the rest by priority, first come first served */
  var k=S.q.length; while(k>0&&S.q[k-1].pri<it.pri) k--; S.q.splice(k,0,it);
  if(S.q.length>6){ var low=0; for(var i=1;i<S.q.length;i++) if(S.q[i].pri<S.q[low].pri) low=i; drop(S.q.splice(low,1)[0]); }
  pump();
  return it.id;
}
/* a line that never started (it waited past its ttl, was pushed out of a full queue, or was cleared): the page is told, or the commentator
   would think the booth is still busy with it (review). Told a moment later, never from inside pump() / speak() / stop(): the page's
   answer may hand a new line to speak() at once, and that must not happen in the middle of choosing the next line. */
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
  caption(it,"start"); if(it.onStart) try{ it.onStart(it); }catch(e){} call(S.starts,it);
  var eng=S.mode==="captions"?"captions":S.engine, silent=S.mode==="captions";   /* a recorded-voice player works on a device that has no speech engine too */
  if(!silent&&S.custom&&playCustom(it)) return;
  if(!silent&&S.clips&&playClip(it)) return;
  run(it,eng);
}
function run(it,eng){
  var guard=function(ms){ clearTimeout(it.guard); it.guard=setTimeout(function(){ if(S.cur===it) finish(it,false); },ms); };
  if(eng==="native"&&S.bridge){
    try{
      if(typeof S.bridge.ttsVolume==="function"&&S.nvol!==S.vol){ try{ S.bridge.ttsVolume(S.vol); S.nvol=S.vol; }catch(e){} }
      var pn=pitchFor(it), id=S.bridge.speak(it.say,it.who,rateOf(it),pn,false);
      if(id){ it.nid=String(id); S.native[it.nid]=it; S.sent++; var nv=S.nat&&(S.nat[it.who==="b"?"b":"a"]||S.nat.a); S.last={id:it.id,engine:"native",text:it.say,voice:nv&&nv.name?nv.name:"the app's own voice",who:it.who,pitch:pn,started:false,done:false,at:NOW()}; guard(estMs(it)*2.2+2500); return; }
    }catch(e){}
    eng="captions";
  }
  if(eng==="speech"&&hasSpeech()&&S.chosen&&(S.chosen.a||S.blind)){
    try{
      var u=new g.SpeechSynthesisUtterance(it.say), v=(it.who==="b"?S.chosen.b:S.chosen.a)||S.chosen.a;
      if(v) u.voice=v; u.lang=(v&&v.lang)||"en-US";   /* (a blind engine: no voice, English) */
      u.rate=rateOf(it); u.pitch=pitchFor(it); u.volume=Math.max(0,Math.min(1,S.vol));
      S.sent++; S.last={id:it.id,engine:"speech",text:it.say,voice:v?v.name:"the engine's default voice",who:it.who,pitch:u.pitch,rate:u.rate,started:false,at:NOW()};
      u.onstart=function(){ it.started=true; it.alive=true; S.spoke=true; S.fails=0; S.silent=0; S.started++; if(S.last&&S.last.id===it.id) S.last.started=true; };
      u.onend=function(){ it.alive=true; if(S.cur===it) finish(it,false); };
      u.onerror=function(ev){
        if(S.cur!==it) return;
        var why=ev&&ev.error; if(why==="interrupted"||why==="canceled") return;
        if(S.last&&S.last.id===it.id) S.last.error=String(why||"error");
        if(it.started){ finish(it,false); return; }                 /* it had begun to speak: the line is over */
        /* the engine refused the line (not-allowed before the first tap, synthesis-failed ...): the caption stays up for its reading time,
           it does not flash by and take the next lines with it; an engine that keeps failing is given up for captions only (review) */
        S.fails++;
        if(why!=="not-allowed"&&S.fails>=3){ S.why="speech-refused"; S.info=String(why||"error"); setReady("captions"); }   /* (fix46b: the Menu says the engine refused, not "no voice installed") */
        guard(readMs(it));
      };
      it.u=u;
      var ss=g.speechSynthesis; try{ if(ss.paused) ss.resume(); }catch(e){}
      ss.speak(u); guard(estMs(it)*2.2+2500); return;
    }catch(e){}
    eng="captions";
  }
  /* captions only: the line stays up for its reading time */
  guard(readMs(it));
}
function playClip(it){
  var url=null; try{ url=S.clips(it.line||{text:it.text,who:it.who}); }catch(e){ url=null; }
  if(!url||typeof g.Audio!=="function") return false;
  try{
    var a=new g.Audio(url); a.volume=Math.max(0,Math.min(1,S.vol)); it.audio=a;
    a.onended=function(){ if(S.cur===it) finish(it,false); };
    a.onerror=function(){ if(S.cur===it&&!it.fell){ it.fell=true; it.audio=null; run(it,S.engine); } };
    var p=a.play(); if(p&&p.catch) p.catch(function(){ if(S.cur===it&&!it.fell){ it.fell=true; it.audio=null; run(it,S.engine); } });
    clearTimeout(it.guard); it.guard=setTimeout(function(){ if(S.cur===it) finish(it,false); },estMs(it)*3+4000);
    return true;
  }catch(e){ return false; }
}
/* a custom engine (the recorded-voice player): it takes the line or declines it */
function playCustom(it){
  var E=S.custom; if(!E||typeof E.play!=="function") return false;
  var line=it.line||{text:it.text,say:it.say,who:it.who,tier:it.tier}, took=false;
  try{ took=!!E.play(line,function(){ if(S.cur===it) finish(it,false); }); }catch(e){ took=false; }
  if(took){ it.custom=true; clearTimeout(it.guard); it.guard=setTimeout(function(){ if(S.cur===it) finish(it,false); },estMs(it)*3+6000); }
  return took;
}
function halt(it){
  if(!it) return;
  S.cutAt=NOW();
  if(it.custom&&S.custom&&typeof S.custom.stop==="function"){ try{ S.custom.stop(); }catch(e){} }
  if(it.audio){ try{ it.audio.pause(); }catch(e){} it.audio=null; }
  if(it.u&&hasSpeech()){ try{ it.u.onend=null; it.u.onerror=null; g.speechSynthesis.cancel(); }catch(e){} }
  if(it.nid&&S.bridge){ try{ S.bridge.stop(); }catch(e){} delete S.native[it.nid]; }
}
function finish(it,cut){
  if(!it||it.done) return; it.done=true; clearTimeout(it.guard);
  /* fix46b: a speech line that ended with the engine never having started it (no onstart, no onend): three in a row on an engine tried blind = it is silent */
  if(!cut&&it.u&&!it.alive&&!it.started){ S.silent++; if(S.blind&&S.silent>=3){ S.blind=false; S.blindGaveUp=true; S.level=""; S.lower=false; S.why="speech-silent"; setReady("captions"); } }
  if(cut) halt(it); else if(it.nid) delete S.native[it.nid];
  if(S.cur===it) S.cur=null;
  caption(it,"end",cut);
  if(it.onEnd) try{ it.onEnd(it,!!cut); }catch(e){} call(S.ends,it);
  if(!cut) setTimeout(pump,0);
}
function stop(){
  var c=S.cur, gone=S.q; S.q=[]; clearTimeout(S.cutT);
  if(c) finish(c,true);
  gone.forEach(drop);
  if(hasSpeech()) try{ g.speechSynthesis.cancel(); }catch(e){}
  if(S.bridge) try{ S.bridge.stop(); }catch(e){}
  if(S.custom&&typeof S.custom.stop==="function") try{ S.custom.stop(); }catch(e){}
}
/* the app reports the end of a native line: window.__bgTts("start"|"done"|"error"|"stop", id) */
g.__bgTts=function(ev,id){ var it=S.native[String(id)]; if(!it) return; if(S.last&&S.last.id===it.id){ if(ev==="start") S.last.started=true; else if(ev==="done"){ S.last.started=true; S.last.done=true; } else if(ev==="error") S.last.error="error"; } if(ev==="done"||ev==="error"||ev==="stop"){ if(S.cur===it) finish(it,false); } };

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
  if(!was&&S.ready) setTimeout(function(){ call(S.readyFns,api.ready()); },0);   /* fix46b: a Menu's status line ("press a button once") follows the first press (after the press itself, never inside it) */
  return true;
}
/* The first speak() must run inside a user gesture that the browser counts: touchend, click, keydown (iOS Safari does not count a
   pointerdown or a touchstart; Chrome counts pointerdown only for a mouse). So the unlock hangs on those, not on the first event that
   comes, and it tries again on the next taps until a line has really started to speak (review). */
if(doc&&doc.addEventListener){
  var GEST=["touchend","pointerup","mouseup","click","keydown"], nGest=0;
  var unhook=function(){ GEST.forEach(function(t){ try{ doc.removeEventListener(t,once,true); }catch(e){} }); };
  var once=function(){ unlock(); if(++nGest>=60||S.spoke||S.engine==="native") unhook(); };   /* (fix46b: 60, not 12: a TV's D-pad presses in the menus must not use up the unlock before the first line) */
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
function setVoice(who,name){ who=who==="b"?"b":"a"; S.pick[who]=name||null; if(S.engine==="speech"){ var c=chooseVoices(S.list); if(c) S.chosen=c; } return api.voices(); }

/* ---------------- fix46b: THE PLAIN STATEMENT of the voice (what the Menus show) ----------------
   status() answers in words a person can act on: "Voice: ON, male English voice Alex." or "Voice: OFF because this TV has no English speech voice
   installed. Captions only." with the real values the device reported (the engine, the voices it listed, what the app said). Nothing here speaks. */
function isTV(){ try{ if(g.AndroidTV) return true; var de=doc&&doc.documentElement; if(de&&de.hasAttribute&&de.hasAttribute("data-tv")) return true; return /[?&]tv=1(&|$)/.test(String((g.location&&g.location.search)||"")); }catch(e){ return false; } }
function vname(o){ return o?(o.label||o.name||""):""; }
var SHORTWHY={"no-male-voice":"no male voice","no-voice":"no speech voice","no-english":"no English voice","no-voice-listed":"no voices listed","net-only":"online voices only","app-no-speech":"app too old to speak","speech-silent":"speech engine silent","speech-refused":"speech engine refused","starting":"voice starting","old-app":"app too old"};
/* the reason there is only captions, as the end of "Voice: OFF because ...": noun = "this TV" / "this device" */
function reasonText(noun,why,info,bst,binfo){
  var found=info?" Voices found: "+info+".":"", app=binfo?" The app's speech engine listed: "+binfo+".":found;
  switch(why){
    case "no-male-voice": return noun+"'s speech engine has no male English voice that the Board Games app may use."+app+" The app needs an update to speak with another English voice.";
    case "no-voice": return noun+" has no English speech voice installed."+(bst==="failed"?" The app's speech engine did not start.":"")+app;
    case "no-english": return noun+"'s speech engine has no English voice."+app;
    case "no-voice-listed": return "the speech engine on "+noun+" lists no voices at all.";
    case "net-only": return "the only English voices on "+noun+" are online voices, which need the internet and are not used by the game."+found;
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
  var mode=o.mode||S.mode, noun=isTV()?"this TV":"this device", v=api.voices(), a=vname(v.a), b=vname(v.b), two=a&&b&&b!==a?a+" and "+b:a;
  var st={mode:mode,engine:S.engine,level:S.engine==="captions"?"":S.level,lower:S.engine==="captions"?false:S.lower,ready:S.ready,ok:false,voiceA:a,voiceB:b,why:S.engine==="captions"?S.why:"",reason:"",text:"",short:"",
    found:S.found,bridge:{kind:S.bk,status:S.bst,info:S.binfo},last:S.last,lastText:lastText(),unlocked:S.unlocked,spoke:S.spoke,volume:S.vol,sent:S.sent,started:S.started,silent:S.silent};
  var on="", can=false, off="";
  if(!S.ready){ on="Voice: starting. Looking for a speech voice on "+noun+"."; st.reason="starting"; }
  else if(S.engine==="captions"){ st.reason=S.why||"no-voice"; off=reasonText(noun,st.reason,S.info,S.bst,S.binfo); on="Voice: OFF because "+off+" Captions only."; }
  else if(S.vol<=0.001){ st.reason="volume"; off="the announcer volume is 0. Raise the volume."; on="Voice: OFF because "+off; }
  else {
    can=true;
    if(S.level==="male") on="Voice: ON, male English voice"+(two!==a?"s ":" ")+(two||"(chosen by the app)")+".";
    else if(S.level==="fallback") on="Voice: ON, English voice "+(two||"(chosen by the app)")+" at a lower pitch, because "+noun+" has no male English voice installed.";
    else if(S.level==="oldapp") on="Voice: ON, the app's own voice at a lower pitch. This copy of the Board Games app is older and cannot say which voice it uses, so it may not be a man's. Install the newer app for a man's voice.";
    else if(S.level==="blind") on="Voice: ON, the speech engine's own voice at a lower pitch. The engine lists no voices, so it could not be checked.";
    else on="Voice: ON.";
    if(S.engine==="speech"&&!S.unlocked&&!S.spoke) on+=" Browsers stay silent until a button is pressed once: press OK or tap the screen.";
    if(S.engine==="speech"&&!S.spoke&&S.silent>=2) on+=" The speech engine has been given lines but has not started speaking yet.";
  }
  if(mode==="off"){ st.reason="mode"; st.text="Voice: OFF because the announcers are switched off. Nothing is said and no captions show."; st.short="Announcers off"; return st; }
  if(mode==="captions"){
    st.reason="mode"; st.ok=false;
    st.text="Voice: OFF because the announcers are set to Captions only."+(can?" Switch them to On to hear "+(two||"the app's voice")+(S.lower?" (lower pitch)":"")+".":S.ready&&S.engine==="captions"?" Even with On there would be only captions: "+off:"");
    st.short="Voice OFF: Captions only"; return st;
  }
  st.ok=can; st.text=on;
  st.short=can?"Voice ON · "+(a||"the app's voice")+(S.lower?" (lower pitch)":""):S.ready?"Voice OFF · "+(SHORTWHY[st.reason]||"no voice")+" · captions only":"Voice starting";
  return st;
}
/* the Test voice button: the caller, then the analyst (each in his own voice); the lines carry captions too. Returns {queued, status}. */
function test(){
  init();
  var a=speak("Wes Calloway here. This is a test of the announcers. Can you hear me?",{who:"a",interrupt:true,ttl:20000,tier:"T1"});
  var b=speak("And Hutch Bramlett. If you can hear this, the second voice works too.",{who:"b",ttl:20000,tier:"T1"});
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
  ready:function(){ init(); return {ready:S.ready,engine:S.engine,voices:S.engine==="speech"?(S.level==="male"?S.list.filter(function(v){ return score(v)>=0; }).length:fbList(S.list).length):S.engine==="native"?S.list.length:0,unlocked:S.unlocked,mode:S.mode,why:S.engine==="captions"?S.why:"",info:S.engine==="captions"?S.info:"",level:S.engine==="captions"?"":S.level,lower:S.engine==="captions"?false:S.lower}; },
  voices:function(){
    if(S.engine==="speech") return {a:info(S.chosen&&S.chosen.a),b:info(S.chosen&&S.chosen.b),same:S.same,list:(S.level==="male"?menList(S.list):fbList(S.list)).map(info),level:S.level,lower:S.lower};
    if(S.engine==="native"){ var n=S.nat||{}, m=S.level==="male"; return {a:natInfo(n.a,m),b:natInfo(n.b||n.a,m),same:S.same,list:S.list.map(function(o){ return natInfo(o,m); }).filter(Boolean),level:S.level,lower:S.lower}; }
    return {a:null,b:null,same:false,list:[],why:S.why};
  },
  status:status,test:test,
  speaking:function(){ return !!S.cur; },
  queued:function(){ return S.q.length; },
  useClips:function(fn){ S.clips=typeof fn==="function"?fn:null; },
  useEngine:function(e){ S.custom=e&&typeof e.play==="function"?e:null; },
  _S:S,_score:score,_classify:classify,_lists:{maleNames:MALE_NAMES,femaleNames:FEMALE_NAMES,maleCodes:MALE_CODES,femaleCodes:FEMALE_CODES}
};
g.BGVoice=api;
})(typeof window!=="undefined"?window:globalThis);
